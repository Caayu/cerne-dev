/**
 * Template tag para blocos de código nas aulas.
 *
 * - Usa o texto CRU: `\n` dentro de uma string C++ continua sendo `\n`.
 * - Remove a indentação comum e as linhas vazias das pontas.
 *
 *   code`
 *     int main() {
 *       std::cout << "oi\n";
 *     }
 *   `
 *
 * Interpolações `${…}` são suportadas, mas raramente necessárias. Para um
 * literal `${` ou uma crase dentro do código, escape com barra invertida.
 */
export function code(strings: TemplateStringsArray, ...values: unknown[]): string {
  let raw = '';
  strings.raw.forEach((chunk, i) => {
    raw += chunk.replace(/\\`/g, '`').replace(/\\\$\{/g, '${');
    if (i < values.length) raw += String(values[i]);
  });
  return dedent(raw);
}

export function dedent(text: string): string {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  while (lines.length && lines[0].trim() === '') lines.shift();
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  const indents = lines.filter((l) => l.trim() !== '').map((l) => l.match(/^[ \t]*/)![0].length);
  const min = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(min).replace(/\s+$/, '')).join('\n');
}

/** Id global de uma questão/exercício/flashcard: único na plataforma. */
export function globalId(lessonId: string, localId: string): string {
  return `${lessonId}/${localId}`;
}
