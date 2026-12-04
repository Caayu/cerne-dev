/**
 * Leitura do Assembly que o compilador emitiu. Nada aqui desmonta binário nem estima custo: separa funções, tira
 * diretivas, associa linhas e conta o que está escrito. Menos instruções não significa mais rápido.
 */
import type { AsmFunction, Inspection, Instruction, Remark } from './contract.ts';

/* ------------------------------------------------------------------ */
/* Nomes                                                               */
/* ------------------------------------------------------------------ */

/**
 * Nome legível do que é reconhecido sem erro: identificador simples ou aninhado do Itanium ABI (`_Z6kernelR5World`,
 * `_ZN6sweep3addEd`). O resto fica como o símbolo decorado: um demangler completo não cabe aqui, e errar seria pior.
 */
export function readableSymbol(symbol: string): string {
  const s = symbol.replace(/^_+Z/, 'Z');
  if (!s.startsWith('Z')) return symbol.replace(/^\?([A-Za-z_]\w*)@@Y.*$/, '$1');
  let rest = s.slice(1).replace(/^L/, '');
  const nested = rest.startsWith('N');
  if (nested) rest = rest.slice(1).replace(/^[KVr]*/, '');
  const parts: string[] = [];
  for (;;) {
    const m = /^L?(\d+)/.exec(rest);
    if (!m) break;
    const length = Number(m[1]);
    const name = rest.slice(m[0].length, m[0].length + length);
    if (name.length < length) return symbol;
    parts.push(name === '_GLOBAL__N_1' ? '(anônimo)' : name);
    rest = rest.slice(m[0].length + length);
    if (!nested) break;
  }
  return parts.length ? parts.join('::') : symbol;
}

/* ------------------------------------------------------------------ */
/* Separação em funções                                                */
/* ------------------------------------------------------------------ */

const VECTOR = {
  // A Apple escreve o arranjo no mnemônico (`fadd.4s v0, v1, v2`); os demais, no registrador (`v0.4s`).
  aarch64: /\b[vz]\d{1,2}\.\d*[bhsdq]\b|\bq\d{1,2}\b|^\w+\.(?:8b|16b|4h|8h|2s|4s|1d|2d|1q)\b/i,
  x86: /\b[xyz]mm\d{1,2}\b/i,
};
/** No x86-64, escalares de ponto flutuante também usam xmm: só instruções empacotadas contam como vetoriais. */
const X86_SCALAR = /^v?(?:mov|add|sub|mul|div|sqrt|min|max|comi|ucomi|cmp|cvt\w*2|fn?m(?:add|sub)\d+)s[sd]\b|^v?(?:cvt\w+|movd|movq)\b/i;
const BRANCH = { aarch64: /^(?:b|bl|blr|br|ret|cbz|cbnz|tbz|tbnz|b\.?(?:eq|ne|cs|hs|cc|lo|mi|pl|vs|vc|hi|ls|ge|lt|gt|le|al|nv))\b/i, x86: /^(?:j\w+|call|ret)\b/i };

const isVector = (text: string, arch: 'aarch64' | 'x86'): boolean => VECTOR[arch].test(text) && !(arch === 'x86' && X86_SCALAR.test(text));

/** Rótulo local do compilador (alvo de desvio dentro de uma função). */
const LOCAL = /^(?:\.?L[\w.$]+|\$LN?\w+(?:@\w+)?|\.LBB\w+|LBB\w+)$/;

export interface ParsedAssembly {
  functions: AsmFunction[];
  truncated: boolean;
}

function finish(symbol: string, body: AsmFunction['body'], arch: 'aarch64' | 'x86'): AsmFunction {
  // Rótulos que nenhuma instrução cita só separam blocos para o compilador.
  const used = new Set(body.filter((b) => !b.label).flatMap((b) => b.text.match(/[.$]?[\w.$@]+/g) ?? []));
  const kept = body.filter((b) => !b.label || used.has(b.text.replace(/:$/, '')));
  const code = kept.filter((b) => !b.label);
  return {
    symbol,
    name: readableSymbol(symbol),
    body: kept,
    instructions: code.length,
    vector: code.filter((b) => isVector(b.text, arch)).length,
    branches: code.filter((b) => BRANCH[arch].test(b.text)).length,
  };
}

/**
 * Assembly de GCC e Clang: Mach-O e ELF (AArch64 e x86-64) e COFF, o do Clang no Windows, que nomeia funções com o
 * símbolo decorado do MSVC entre aspas e dá as linhas por CodeView (`.cv_file`, `.cv_loc`) em vez de DWARF (`.file`,
 * `.loc`). Só as linhas de `variant.cpp` são associadas.
 */
export function parseGnu(text: string, arch: 'aarch64' | 'x86', source = 'variant.cpp', maxBytes = 192 * 1024): ParsedAssembly {
  const functions: AsmFunction[] = [];
  let truncated = false;
  let size = 0;
  let current: { symbol: string; body: AsmFunction['body'] } | null = null;
  let line: number | null = null;
  let code = true;
  const own = new Set<string>();
  const close = () => {
    if (current && current.body.some((b) => !b.label)) functions.push(finish(current.symbol, current.body, arch));
    current = null;
  };
  for (const raw of text.split(/\r?\n/)) {
    // `//` comenta no AArch64; `;` no Mach-O; `#` no x86 do GAS e do LLVM.
    const l = raw.replace(arch === 'aarch64' ? /(?:\s;|\s\/\/).*$|^;.*$/ : /\s*#(?![\w$]).*$|\s##.*$/, '').trimEnd();
    if (!l.trim()) continue;
    const file = /^\s*\.(?:cv_)?file\s+(\d+)\s+(.*)$/.exec(raw);
    if (file) {
      const names = [...file[2].matchAll(/"([^"]*)"/g)].map((m) => m[1]);
      if (names.some((n) => n.split(/[\\/]/).pop() === source)) own.add(file[1]);
      continue;
    }
    const section = /^\s*\.(section|text|data|bss|rodata|const|cstring|literal\w*)\b(.*)$/.exec(l);
    if (section) {
      code = section[1] === 'text' || (section[1] === 'section' && /__TEXT,\s*__text|^\s*\.?text|"?\.text/.test(section[2].trim()));
      // As seções de debug do fim encerram a última função.
      if (!code) close();
      continue;
    }
    // DWARF: `.loc arquivo linha`; CodeView: `.cv_loc função arquivo linha`.
    const loc = /^\s*\.(?:loc|cv_loc\s+\d+)\s+(\d+)\s+(\d+)/.exec(l);
    if (loc) {
      line = own.has(loc[1]) && Number(loc[2]) > 0 ? Number(loc[2]) : null;
      continue;
    }
    const label = /^(?:"([^"]+)"|([\w.$@?]+)):/.exec(l.trim());
    if (label && !/^\s+\S+\s/.test(l)) {
      const name = label[1] ?? label[2];
      if (!code) continue;
      if (LOCAL.test(name) || /^\.?L/.test(name) || /^l[a-zA-Z_]*tmp\d|^ltmp\d/.test(name) || /^Lfunc_|^Ltmp/.test(name)) {
        if (current && !/^(?:L|\.L)?(?:tmp|func_|Lfunc_|Ltmp|FB|FE|VL|LVL|LFB|LFE|\.LVL|\.LFB|\.LFE|LBB?E?\d*_?sec)/.test(name)) (current as { body: AsmFunction['body'] }).body.push({ text: `${name}:`, line: null, label: true });
        continue;
      }
      close();
      current = { symbol: name, body: [] };
      line = null;
      continue;
    }
    if (/^\s*\./.test(l)) {
      if (/^\s*\.(?:cfi_endproc|end_data_region)/.test(l) || /^\s*\.size\s/.test(l)) close();
      continue;
    }
    if (!current || !code) continue;
    const instruction: Instruction = { text: l.trim().replace(/\s+/g, ' '), line };
    size += instruction.text.length + 1;
    if (size > maxBytes) {
      truncated = true;
      break;
    }
    current.body.push(instruction);
  }
  close();
  return { functions, truncated };
}

/** Listagem do MSVC (`/FAs`): PROC … ENDP, com as linhas do fonte em comentários `; 12   : código`. */
export function parseMsvc(text: string, maxBytes = 192 * 1024): ParsedAssembly {
  const functions: AsmFunction[] = [];
  let truncated = false;
  let size = 0;
  let current: { symbol: string; body: AsmFunction['body'] } | null = null;
  let line: number | null = null;
  let ownFile = true;
  for (const raw of text.split(/\r?\n/)) {
    const file = /^;\s*File\s+(.*)$/.exec(raw);
    if (file) {
      ownFile = file[1].trim().split(/[\\/]/).pop()?.toLowerCase() === 'variant.cpp';
      continue;
    }
    const proc = /^(\S+)\s+PROC\b/.exec(raw);
    if (proc) {
      current = { symbol: proc[1], body: [] };
      line = null;
      continue;
    }
    if (/^\S+\s+ENDP\b/.test(raw)) {
      if (current) functions.push(finish(current.symbol, current.body, 'x86'));
      current = null;
      continue;
    }
    const at = /^;\s*(\d+)\s*:/.exec(raw);
    if (at) {
      line = ownFile ? Number(at[1]) : null;
      continue;
    }
    if (!current) continue;
    const l = raw.replace(/;.*$/, '').trimEnd();
    if (!l.trim()) continue;
    const label = /^(\$\S+):$/.exec(l.trim());
    if (label) {
      current.body.push({ text: `${label[1]}:`, line: null, label: true });
      continue;
    }
    if (/^\s*(?:npad|DB|DD|DQ|ALIGN)\b/.test(l) || /^\S+\s*=\s*\d+/.test(l)) continue;
    if (!/^\s/.test(l)) continue;
    const instruction: Instruction = { text: l.trim().replace(/\s+/g, ' '), line };
    size += instruction.text.length + 1;
    if (size > maxBytes) {
      truncated = true;
      break;
    }
    current.body.push(instruction);
  }
  if (truncated && current) functions.push(finish(current.symbol, current.body, 'x86'));
  return { functions, truncated };
}

/* ------------------------------------------------------------------ */
/* Relatórios de otimização                                            */
/* ------------------------------------------------------------------ */

/** Clang: `variant.cpp:12:5: remark: vectorized loop (…) [-Rpass=loop-vectorize]`. */
export function clangRemarks(stderr: string, limit = 200): Remark[] {
  const found: Remark[] = [];
  for (const m of stderr.matchAll(/^(?:.*[\\/])?([\w.-]+):(\d+):\d+: remark: (.*?)\s*\[-Rpass(-missed|-analysis)?=([\w-]+)\]/gm)) {
    if (m[1] !== 'variant.cpp') continue;
    found.push({ kind: m[4] === '-missed' ? 'missed' : m[4] === '-analysis' ? 'analysis' : 'applied', pass: m[5], message: m[3], line: Number(m[2]) });
  }
  return dedupe(found, limit);
}
/** GCC: `variant.cpp:12:5: optimized: loop vectorized using 16 byte vectors`. */
export function gccRemarks(text: string, limit = 200): Remark[] {
  const found: Remark[] = [];
  for (const m of text.matchAll(/^(?:.*[\\/])?([\w.-]+):(\d+):\d+: (optimized|missed|note): (.*)$/gm)) {
    if (m[1] !== 'variant.cpp') continue;
    found.push({ kind: m[3] === 'optimized' ? 'applied' : m[3] === 'missed' ? 'missed' : 'analysis', pass: 'gcc', message: m[4].trim(), line: Number(m[2]) });
  }
  return dedupe(found, limit);
}
/** MSVC `/Qvec-report:2`: `variant.cpp(12) : info C5001: loop vectorized` e C5002 com o código do motivo. */
export function msvcRemarks(text: string, limit = 200): Remark[] {
  const found: Remark[] = [];
  for (const m of text.matchAll(/^(?:.*[\\/])?([\w.-]+)\((\d+)\)\s*:\s*info (C500[12]):\s*(.*)$/gm)) {
    if (m[1] !== 'variant.cpp') continue;
    found.push({ kind: m[3] === 'C5001' ? 'applied' : 'missed', pass: 'vectorizer', message: m[4].trim(), line: Number(m[2]) });
  }
  return dedupe(found, limit);
}
function dedupe(list: Remark[], limit: number): Remark[] {
  const seen = new Set<string>();
  return list
    .filter((r) => {
      const key = `${r.kind}|${r.line}|${r.message}`;
      return seen.has(key) ? false : (seen.add(key), true);
    })
    .slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* Comparação                                                          */
/* ------------------------------------------------------------------ */

export const totals = (i: Pick<Inspection, 'functions'>): { functions: number; instructions: number; vector: number; branches: number } =>
  i.functions.reduce((t, f) => ({ functions: t.functions + 1, instructions: t.instructions + f.instructions, vector: t.vector + f.vector, branches: t.branches + f.branches }), { functions: 0, instructions: 0, vector: 0, branches: 0 });

/** O texto sem nomes de rótulos locais: duas variantes com o mesmo código gerado ficam iguais. */
export const normalized = (i: Pick<Inspection, 'functions'>): string =>
  i.functions
    .map((f) => {
      const names = new Map<string, string>();
      f.body.filter((b) => b.label).forEach((b, k) => names.set(b.text.replace(/:$/, ''), `@${k}`));
      return `${f.name}\n${f.body.map((b) => b.text.replace(/[.$]?[\w.$@]+/g, (w) => names.get(w) ?? w)).join('\n')}`;
    })
    .join('\n\n');
