import { StringDecoder } from 'node:string_decoder';
import type { ConsoleChunk } from '../../src/debug/contract.ts';

const READY = /^ready (\/dev\/pts\/\d{1,6}) (\/dev\/pts\/\d{1,6})$/;
const MAX_FRAME = 1 << 20;

/** Lê o protocolo de `relay.c`: a linha "ready" e depois quadros de tipo, tamanho e dados. */
export class RelayReader {
  onReady: (terminals: { stdout: string; stderr: string }) => void = () => {};
  onChunk: (chunk: ConsoleChunk) => void = () => {};
  private rest = Buffer.alloc(0);
  private ready = false;
  /** Um caractere UTF-8 pode vir partido entre dois quadros. */
  private readonly decoders = { O: new StringDecoder('utf8'), E: new StringDecoder('utf8') };

  push(chunk: Buffer): void {
    this.rest = this.rest.length ? Buffer.concat([this.rest, chunk]) : Buffer.from(chunk);
    if (!this.ready) {
      const end = this.rest.indexOf(10);
      if (end < 0) {
        if (this.rest.length > 200) throw new Error('resposta inesperada da ponte de entrada e saída');
        return;
      }
      const match = READY.exec(this.rest.toString('utf8', 0, end));
      if (!match) throw new Error('resposta inesperada da ponte de entrada e saída');
      this.rest = this.rest.subarray(end + 1);
      this.ready = true;
      this.onReady({ stdout: match[1], stderr: match[2] });
    }
    while (this.rest.length >= 5) {
      const kind = String.fromCharCode(this.rest[0]);
      const size = this.rest.readUInt32BE(1);
      if (!['O', 'E', 'T'].includes(kind) || size > MAX_FRAME) throw new Error('quadro inválido da ponte de entrada e saída');
      if (this.rest.length < 5 + size) return;
      const data = this.rest.subarray(5, 5 + size);
      this.rest = this.rest.subarray(5 + size);
      if (kind === 'T') this.onChunk({ stream: 'system', text: 'Limite de saída atingido: o restante do que o programa escrever neste início é descartado.\n' });
      else {
        const text = this.decoders[kind as 'O' | 'E'].write(data);
        if (text) this.onChunk({ stream: kind === 'O' ? 'stdout' : 'stderr', text });
      }
    }
  }
}
