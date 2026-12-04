/**
 * `content schema` — o JSON Schema (2020-12) dos dois formatos editoriais, gerado dos mesmos combinadores que validam
 * (src/content/packages/shape.ts). Um teste confere que os arquivos publicados em docs/editorial/ são estes.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { packageShape } from '../../src/content/packages/validate.ts';
import { revisionShape } from '../../src/content/revisions/validate.ts';
import type { ContentIo } from './command.ts';

export const SCHEMA_DIR = 'docs/editorial';

export function schemas(): Record<string, string> {
  const document = (title: string, schema: Record<string, unknown>) =>
    `${JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', title, $comment: 'GERADO por `node cli/cerne.mjs content schema`. Só descreve a forma; o importador confere o resto.', ...schema }, null, 2)}\n`;
  return {
    'cerne-content-revision.schema.json': document('Cerne — revisão de aula (cerne-content-revision 1)', revisionShape.schema),
    'cerne-content-package.schema.json': document('Cerne — pacote de aula nova (cerne-content-package 1)', packageShape.schema),
  };
}

export async function contentSchema(out: string | undefined, root: string, io: ContentIo): Promise<number> {
  const dir = out ? resolve(out) : join(root, SCHEMA_DIR);
  await mkdir(dir, { recursive: true });
  for (const [name, text] of Object.entries(schemas())) {
    await writeFile(join(dir, name), text);
    io.out(`gravado em ${join(dir, name)}`);
  }
  return 0;
}
