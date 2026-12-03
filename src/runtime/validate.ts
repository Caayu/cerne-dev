/**
 * Validação de JSON vindo de fora (manifestos e relatórios). Acumula todos os
 * problemas, com o caminho do campo, e recusa campos desconhecidos: um campo
 * que a versão atual não entende nunca é ignorado em silêncio.
 */
export interface Issue {
  path: string;
  message: string;
}

export class InvalidDocument extends Error {
  override name = 'InvalidDocument';
  readonly issues: Issue[];
  constructor(what: string, issues: Issue[]) {
    super(`${what} — ${issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join('; ')}`);
    this.issues = issues;
  }
}

export const utf8Bytes = (text: string): number => new TextEncoder().encode(text).length;

const hasControl = (text: string): boolean => [...text].some((ch) => ch < ' ' || ch === '\u007f');

export class Checker {
  readonly issues: Issue[] = [];

  fail(path: string, message: string): void {
    this.issues.push({ path, message });
  }

  object(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      this.fail(path, 'deveria ser um objeto');
      return {};
    }
    for (const key of Object.keys(value)) {
      if (!keys.includes(key)) this.fail(path ? `${path}.${key}` : key, 'campo desconhecido');
    }
    return value as Record<string, unknown>;
  }

  array(value: unknown, path: string, min: number, max: number): unknown[] {
    if (!Array.isArray(value)) {
      this.fail(path, 'deveria ser uma lista');
      return [];
    }
    if (value.length < min || value.length > max) {
      this.fail(path, `deveria ter de ${min} a ${max} itens, tem ${value.length}`);
      return [];
    }
    return value;
  }

  /** Texto livre, limitado em bytes. */
  text(value: unknown, path: string, maxBytes: number): string {
    if (typeof value !== 'string') {
      this.fail(path, 'deveria ser texto');
      return '';
    }
    if (value.length > maxBytes || utf8Bytes(value) > maxBytes) this.fail(path, `passa do limite de ${maxBytes} bytes`);
    return value;
  }

  /** Texto de uma linha, não vazio e sem caracteres de controle. */
  line(value: unknown, path: string, maxBytes = 400): string {
    const text = this.text(value, path, maxBytes);
    if (typeof value === 'string' && (text.trim() === '' || hasControl(text))) this.fail(path, 'deveria ser uma linha de texto não vazia');
    return text;
  }

  int(value: unknown, path: string, min: number, max: number): number {
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) {
      this.fail(path, `deveria ser um inteiro de ${min} a ${max}`);
      return min;
    }
    return value;
  }

  bool(value: unknown, path: string): boolean {
    if (typeof value !== 'boolean') this.fail(path, 'deveria ser true ou false');
    return value === true;
  }

  oneOf<T extends string | number>(value: unknown, path: string, options: readonly T[]): T {
    if (!options.includes(value as T)) this.fail(path, `deveria ser ${options.map((o) => JSON.stringify(o)).join(' ou ')}`);
    return value as T;
  }

  /** Lança se algo falhou. */
  finish(what: string): void {
    if (this.issues.length) throw new InvalidDocument(what, this.issues);
  }
}

export function parseJson(text: string, what: string, maxBytes: number): unknown {
  if (text.length > maxBytes || utf8Bytes(text) > maxBytes) throw new InvalidDocument(what, [{ path: '', message: `o arquivo passa do limite de ${maxBytes} bytes` }]);
  try {
    return JSON.parse(text);
  } catch {
    throw new InvalidDocument(what, [{ path: '', message: 'o arquivo não é um JSON válido' }]);
  }
}
