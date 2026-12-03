/**
 * Parser da saída da interface de máquina do GDB (GDB/MI).
 *
 * Implementa a gramática documentada em "GDB/MI Output Syntax": registros de
 * resultado (`12^done,…`), assíncronos (`*stopped`, `+…`, `=breakpoint-modified`)
 * e de fluxo (`~`, `@`, `&`). Uma linha que não a segue vira um registro
 * `unknown`: nunca é interpretada por aproximação.
 */
export type MiValue = string | MiTuple | MiValue[];
export interface MiTuple {
  [name: string]: MiValue;
}

export type MiRecord =
  | { kind: 'result'; token: number | null; class: string; results: MiTuple }
  | { kind: 'async'; channel: 'exec' | 'status' | 'notify'; class: string; results: MiTuple }
  | { kind: 'stream'; channel: 'console' | 'target' | 'log'; text: string }
  | { kind: 'prompt' }
  | { kind: 'unknown'; line: string };

const CHANNEL = { '*': 'exec', '+': 'status', '=': 'notify' } as const;
const STREAM = { '~': 'console', '@': 'target', '&': 'log' } as const;
const ESCAPES: Record<string, number> = { n: 10, t: 9, r: 13, b: 8, f: 12, a: 7, v: 11, e: 27, '\\': 92, '"': 34, "'": 39 };

class SyntaxProblem extends Error {}

class Reader {
  private readonly text: string;
  private at: number;
  constructor(text: string, at: number) {
    this.text = text;
    this.at = at;
  }

  get done(): boolean {
    return this.at >= this.text.length;
  }

  peek(): string {
    return this.text[this.at] ?? '';
  }

  expect(ch: string): void {
    if (this.text[this.at] !== ch) throw new SyntaxProblem(`esperado ${ch} na posição ${this.at}`);
    this.at++;
  }

  /** Nome de variável ou classe. */
  word(): string {
    const start = this.at;
    while (this.at < this.text.length && /[A-Za-z0-9_.-]/.test(this.text[this.at])) this.at++;
    if (this.at === start) throw new SyntaxProblem(`esperado um nome na posição ${start}`);
    return this.text.slice(start, this.at);
  }

  /** C-string. Escapes octais são bytes: a sequência inteira é decodificada como UTF-8. */
  string(): string {
    this.expect('"');
    const parts: Buffer[] = [];
    let plain = this.at;
    const flush = () => {
      if (this.at > plain) parts.push(Buffer.from(this.text.slice(plain, this.at)));
    };
    for (;;) {
      const ch = this.text[this.at];
      if (ch === undefined) throw new SyntaxProblem('string não terminada');
      if (ch === '"') {
        flush();
        this.at++;
        return Buffer.concat(parts).toString('utf8');
      }
      if (ch !== '\\') {
        this.at++;
        continue;
      }
      flush();
      const octal = /^[0-7]{1,3}/.exec(this.text.slice(this.at + 1, this.at + 4));
      if (octal) {
        parts.push(Buffer.from([parseInt(octal[0], 8) & 0xff]));
        this.at += 1 + octal[0].length;
      } else {
        const code = ESCAPES[this.text[this.at + 1]];
        if (code === undefined) throw new SyntaxProblem(`escape desconhecido na posição ${this.at}`);
        parts.push(Buffer.from([code]));
        this.at += 2;
      }
      plain = this.at;
    }
  }

  value(): MiValue {
    const ch = this.peek();
    if (ch === '"') return this.string();
    if (ch === '{') {
      this.expect('{');
      const tuple: MiTuple = {};
      if (this.peek() !== '}') this.results(tuple);
      this.expect('}');
      return tuple;
    }
    if (ch === '[') return this.list();
    throw new SyntaxProblem(`valor inesperado na posição ${this.at}`);
  }

  /** Lista de valores, ou de `nome=valor` — nesse caso os nomes são todos iguais e só os valores interessam. */
  private list(): MiValue[] {
    this.expect('[');
    const items: MiValue[] = [];
    while (this.peek() !== ']') {
      if (items.length) this.expect(',');
      if (!['"', '{', '['].includes(this.peek())) {
        this.word();
        this.expect('=');
      }
      items.push(this.value());
    }
    this.expect(']');
    return items;
  }

  /** `nome=valor(,nome=valor)*`. */
  results(into: MiTuple): void {
    for (;;) {
      const name = this.word();
      this.expect('=');
      into[name] = this.value();
      if (this.peek() !== ',') return;
      this.expect(',');
    }
  }

  /** `,nome=valor…` até o fim da linha. */
  tail(): MiTuple {
    const tuple: MiTuple = {};
    if (!this.done) {
      this.expect(',');
      this.results(tuple);
    }
    if (!this.done) throw new SyntaxProblem(`sobra na posição ${this.at}`);
    return tuple;
  }
}

export function parseMiLine(line: string): MiRecord {
  const text = line.replace(/\r$/, '');
  if (/^\(gdb\)\s*$/.test(text)) return { kind: 'prompt' };
  const head = /^(\d*)([\^*+=~@&])/.exec(text);
  if (!head) return { kind: 'unknown', line: text };
  const [, digits, sigil] = head;
  try {
    const reader = new Reader(text, head[0].length);
    if (sigil in STREAM) {
      const value = reader.string();
      if (!reader.done) throw new SyntaxProblem('sobra depois da string');
      return { kind: 'stream', channel: STREAM[sigil as keyof typeof STREAM], text: value };
    }
    const cls = reader.word();
    const results = reader.tail();
    if (sigil === '^') return { kind: 'result', token: digits ? Number(digits) : null, class: cls, results };
    return { kind: 'async', channel: CHANNEL[sigil as keyof typeof CHANNEL], class: cls, results };
  } catch (err) {
    if (!(err instanceof SyntaxProblem)) throw err;
    return { kind: 'unknown', line: text };
  }
}

/** Divide o fluxo em linhas sem cortar um caractere UTF-8 no meio. */
export class LineSplitter {
  private rest = Buffer.alloc(0);
  private readonly max: number;
  constructor(max = 16 << 20) {
    this.max = max;
  }

  push(chunk: Buffer): string[] {
    let data = this.rest.length ? Buffer.concat([this.rest, chunk]) : chunk;
    const lines: string[] = [];
    for (let i = data.indexOf(10); i >= 0; i = data.indexOf(10)) {
      lines.push(data.toString('utf8', 0, i));
      data = data.subarray(i + 1);
    }
    if (data.length > this.max) throw new Error('linha longa demais na saída do GDB');
    this.rest = Buffer.from(data);
    return lines;
  }
}

/* Acesso tipado aos resultados: um campo ausente ou de outro tipo é undefined, nunca um valor inventado. */
export const str = (v: MiValue | undefined): string | undefined => (typeof v === 'string' ? v : undefined);
export const num = (v: MiValue | undefined): number | undefined => (typeof v === 'string' && /^-?\d+$/.test(v) ? Number(v) : undefined);
export const tuple = (v: MiValue | undefined): MiTuple | undefined => (typeof v === 'object' && !Array.isArray(v) ? v : undefined);
export const list = (v: MiValue | undefined): MiValue[] => (Array.isArray(v) ? v : []);
export const tuples = (v: MiValue | undefined): MiTuple[] => list(v).filter((x): x is MiTuple => typeof x === 'object' && !Array.isArray(x));

/** Aspas de um argumento MI. */
export const quote = (text: string): string => `"${text.replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\n')}"`;
