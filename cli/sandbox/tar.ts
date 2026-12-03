/**
 * Mínimo de tar (ustar) para trocar arquivos com o container sem montar nada do
 * host: o Runtime escreve um tar e o entrega ao `tar -x` de dentro do container
 * (por stdin) e lê o tar que `tar -c` devolve. Só arquivos regulares e pastas.
 */

export interface TarEntry {
  /** Relativo, com `/`. */
  path: string;
  mode: number;
  /** Ausente em uma pasta. */
  content?: Buffer;
}

const BLOCK = 512;
const OWNER = 10001;
/** Fixo: o conteúdo do tar depende só das entradas. */
const MTIME = 1_700_000_000;

const octal = (value: number, width: number): string => `${value.toString(8).padStart(width - 1, '0')}\0`;

/** Divide um caminho longo em prefixo (até 155) e nome (até 100), como o ustar exige. */
function splitName(path: string): { name: string; prefix: string } {
  if (Buffer.byteLength(path) <= 100) return { name: path, prefix: '' };
  for (let i = path.length - 1; i > 0; i--) {
    if (path[i] !== '/') continue;
    const prefix = path.slice(0, i);
    const name = path.slice(i + 1);
    if (Buffer.byteLength(prefix) <= 155 && Buffer.byteLength(name) <= 100 && name) return { name, prefix };
  }
  throw new Error(`caminho longo demais para o tar: ${path}`);
}

function header(entry: TarEntry): Buffer {
  const directory = entry.content === undefined;
  const { name, prefix } = splitName(directory ? `${entry.path.replace(/\/$/, '')}/` : entry.path);
  const block = Buffer.alloc(BLOCK);
  block.write(name, 0, 100, 'utf8');
  block.write(octal(entry.mode, 8), 100, 8, 'ascii');
  block.write(octal(OWNER, 8), 108, 8, 'ascii');
  block.write(octal(OWNER, 8), 116, 8, 'ascii');
  block.write(octal(directory ? 0 : entry.content!.length, 12), 124, 12, 'ascii');
  block.write(octal(MTIME, 12), 136, 12, 'ascii');
  block.fill(0x20, 148, 156);
  block.write(directory ? '5' : '0', 156, 1, 'ascii');
  block.write('ustar\0', 257, 6, 'ascii');
  block.write('00', 263, 2, 'ascii');
  block.write(prefix, 345, 155, 'utf8');
  const sum = block.reduce((total, byte) => total + byte, 0);
  block.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');
  return block;
}

export function createTar(entries: TarEntry[]): Buffer {
  const parts: Buffer[] = [];
  for (const entry of entries) {
    parts.push(header(entry));
    if (entry.content?.length) {
      parts.push(entry.content, Buffer.alloc((BLOCK - (entry.content.length % BLOCK)) % BLOCK));
    }
  }
  parts.push(Buffer.alloc(BLOCK * 2));
  return Buffer.concat(parts);
}

export class TarError extends Error {
  override name = 'TarError';
}

function field(block: Buffer, start: number, length: number): string {
  const raw = block.subarray(start, start + length);
  const end = raw.indexOf(0);
  return raw.toString('utf8', 0, end < 0 ? length : end);
}

/**
 * Lê arquivos regulares de um tar vindo do container (conteúdo que o programa
 * produziu: não confiável). Só devolve os nomes pedidos, cada um com no máximo
 * `maxBytes`; qualquer outra coisa — links, nomes repetidos, tamanhos absurdos,
 * cabeçalho com soma errada — invalida o conjunto.
 */
export function readTar(archive: Buffer, wanted: readonly string[], maxBytes: number): Map<string, Buffer> {
  const found = new Map<string, Buffer>();
  let offset = 0;
  let ended = false;
  while (offset + BLOCK <= archive.length) {
    const block = archive.subarray(offset, offset + BLOCK);
    if (block.every((b) => b === 0)) {
      ended = true;
      break;
    }
    const stored = parseInt(field(block, 148, 8).trim() || '0', 8);
    const copy = Buffer.from(block);
    copy.fill(0x20, 148, 156);
    if (stored !== copy.reduce((total, byte) => total + byte, 0)) throw new TarError('cabeçalho de tar com soma de verificação inválida');
    const prefix = field(block, 345, 155);
    const name = `${prefix ? `${prefix}/` : ''}${field(block, 0, 100)}`;
    const type = String.fromCharCode(block[156] || 0x30);
    const sizeText = field(block, 124, 12).trim();
    if (!/^[0-7]*$/.test(sizeText)) throw new TarError('tamanho de tar em formato não suportado');
    const size = parseInt(sizeText || '0', 8);
    offset += BLOCK;
    if (type !== '0' && type !== '5') throw new TarError(`tipo de entrada não aceito no tar: ${JSON.stringify(type)}`);
    if (type === '5') continue;
    if (size > maxBytes) throw new TarError(`${name}: passa do limite de ${maxBytes} bytes`);
    if (offset + size > archive.length) throw new TarError('tar truncado');
    if (wanted.includes(name)) {
      if (found.has(name)) throw new TarError(`${name} aparece duas vezes`);
      found.set(name, Buffer.from(archive.subarray(offset, offset + size)));
    }
    offset += Math.ceil(size / BLOCK) * BLOCK;
  }
  // `tar -c` sempre termina com blocos zerados: sem eles, a saída foi cortada.
  if (!ended) throw new TarError('tar truncado: falta o marcador de fim');
  return found;
}
