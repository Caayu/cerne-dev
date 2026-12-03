/** Validação dos pedidos do navegador ao serviço de debugging. Lista de permissão: campo desconhecido é recusa. */
import { CEILING, OPTIMIZATIONS, type SourceFile } from '../runtime/contract.ts';
import { checkSubject, isTranslationUnit, pathProblem } from '../runtime/manifest.ts';
import { Checker, utf8Bytes } from '../runtime/validate.ts';
import { ADDRESS, DEBUG_LIMITS, DEBUG_PROTOCOL, NODE_KEY, OPERATIONS, type BreakpointRequest, type CommandRequest, type LaunchRequest } from './contract.ts';

function checkBreakpoints(c: Checker, value: unknown, at: string, files?: ReadonlySet<string>): BreakpointRequest[] {
  const seen = new Set<string>();
  return c.array(value, at, 0, DEBUG_LIMITS.breakpoints).map((item, i) => {
    const o = c.object(item, `${at}[${i}]`, ['file', 'line']);
    const file = c.line(o.file, `${at}[${i}].file`, 200);
    const line = c.int(o.line, `${at}[${i}].line`, 1, 100_000);
    if (files ? !files.has(file) : pathProblem(file) !== null) c.fail(`${at}[${i}].file`, 'não é um arquivo da sessão');
    if (seen.has(`${file}:${line}`)) c.fail(`${at}[${i}]`, 'breakpoint repetido');
    seen.add(`${file}:${line}`);
    return { file, line };
  });
}

export function parseLaunch(value: unknown): LaunchRequest {
  const what = 'Pedido de sessão inválido';
  const c = new Checker();
  const o = c.object(value, '', ['protocol', 'subject', 'files', 'toolchain', 'optimization', 'stdin', 'breakpoints']);
  c.oneOf(o.protocol, 'protocol', [DEBUG_PROTOCOL]);
  c.finish(what);
  const s = c.object(o.subject, 'subject', ['id', 'title']);
  const subject = checkSubject(c, s.id, s.title, 'subject.');
  const seen = new Set<string>();
  const files = c.array(o.files, 'files', 1, CEILING.files).map((item, i): SourceFile => {
    const at = `files[${i}]`;
    const f = c.object(item, at, ['path', 'content']);
    const path = c.line(f.path, `${at}.path`);
    const problem = typeof f.path === 'string' ? pathProblem(path) : null;
    if (problem) c.fail(`${at}.path`, problem);
    if (seen.has(path.toLowerCase())) c.fail(`${at}.path`, 'arquivo repetido');
    seen.add(path.toLowerCase());
    return { path, content: c.text(f.content, `${at}.content`, CEILING.fileBytes) };
  });
  if (files.length && !files.some((f) => isTranslationUnit(f.path))) c.fail('files', 'nenhuma unidade de tradução (.cpp, .cc ou .cxx)');
  if (files.reduce((n, f) => n + utf8Bytes(f.content), 0) > CEILING.totalSourceBytes) c.fail('files', `as fontes passam de ${CEILING.totalSourceBytes} bytes`);
  const launch: LaunchRequest = {
    protocol: DEBUG_PROTOCOL,
    subject,
    files,
    toolchain: c.oneOf(o.toolchain, 'toolchain', ['gcc', 'clang'] as const),
    optimization: c.oneOf(o.optimization, 'optimization', OPTIMIZATIONS),
    stdin: c.text(o.stdin, 'stdin', DEBUG_LIMITS.stdinBytes),
    breakpoints: checkBreakpoints(c, o.breakpoints, 'breakpoints', new Set(files.map((f) => f.path))),
  };
  c.finish(what);
  return launch;
}

export function parseCommand(value: unknown): CommandRequest {
  const what = 'Comando inválido';
  const c = new Checker();
  const op = typeof value === 'object' && value !== null ? (value as { op?: unknown }).op : undefined;
  c.oneOf(op as string, 'op', OPERATIONS);
  c.finish(what);
  const kind = op as CommandRequest['op'];
  let command: CommandRequest;
  if (kind === 'setBreakpoints') {
    const o = c.object(value, '', ['op', 'breakpoints']);
    command = { op: kind, breakpoints: checkBreakpoints(c, o.breakpoints, 'breakpoints') };
  } else if (kind === 'selectFrame') {
    const o = c.object(value, '', ['op', 'level']);
    command = { op: kind, level: c.int(o.level, 'level', 0, DEBUG_LIMITS.frames - 1) };
  } else if (kind === 'expand') {
    const o = c.object(value, '', ['op', 'keys']);
    const keys = c.array(o.keys, 'keys', 0, DEBUG_LIMITS.expanded).map((k, i) => {
      const key = c.text(k, `keys[${i}]`, 300);
      if (!NODE_KEY.test(key)) c.fail(`keys[${i}]`, 'não é uma chave de variável');
      return key;
    });
    command = { op: kind, keys };
  } else if (kind === 'readMemory') {
    const o = c.object(value, '', ['op', 'range']);
    if (o.range === null) command = { op: kind, range: null };
    else {
      const r = c.object(o.range, 'range', ['address', 'count']);
      const address = c.text(r.address, 'range.address', 18);
      if (!ADDRESS.test(address)) c.fail('range.address', 'use um endereço hexadecimal de até 64 bits, como 0xffffc8c11350');
      command = { op: kind, range: { address, count: c.int(r.count, 'range.count', 1, DEBUG_LIMITS.memoryBytes) } };
    }
  } else {
    c.object(value, '', ['op']);
    command = { op: kind };
  }
  c.finish(what);
  return command;
}
