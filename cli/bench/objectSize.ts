/**
 * Bytes das seções executáveis de um objeto (Mach-O, ELF ou COFF de 64 bits). É tamanho de código, não de arquivo.
 * Leitura estrita: qualquer coisa fora do formato esperado devolve null, nunca um número duvidoso.
 */
export function codeBytes(data: Uint8Array): number | null {
  try {
    const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
    if (v.getUint32(0, true) === 0xfeedfacf) return machO(v);
    if (v.getUint32(0, false) === 0x7f454c46) return data[4] === 2 && data[5] === 1 ? elf(v) : null;
    return coff(v);
  } catch {
    return null;
  }
}

function machO(v: DataView): number | null {
  const commands = v.getUint32(16, true);
  let at = 32;
  let total = 0;
  for (let i = 0; i < commands; i++) {
    const [cmd, size] = [v.getUint32(at, true), v.getUint32(at + 4, true)];
    if (size < 8) return null;
    if (cmd === 0x19) {
      const sections = v.getUint32(at + 64, true);
      for (let s = 0; s < sections; s++) {
        const o = at + 72 + s * 80;
        const flags = v.getUint32(o + 64, true);
        // S_ATTR_PURE_INSTRUCTIONS
        if (flags & 0x80000000) total += Number(v.getBigUint64(o + 40, true));
      }
    }
    at += size;
  }
  return total;
}

function elf(v: DataView): number | null {
  const [shoff, shentsize, shnum] = [Number(v.getBigUint64(40, true)), v.getUint16(58, true), v.getUint16(60, true)];
  if (shentsize !== 64) return null;
  let total = 0;
  for (let i = 0; i < shnum; i++) {
    const o = shoff + i * 64;
    // SHF_EXECINSTR em SHT_PROGBITS
    if (v.getUint32(o + 4, true) === 1 && Number(v.getBigUint64(o + 8, true)) & 4) total += Number(v.getBigUint64(o + 32, true));
  }
  return total;
}

function coff(v: DataView): number | null {
  const machine = v.getUint16(0, true);
  if (machine !== 0x8664 && machine !== 0xaa64) return null;
  const [sections, optional] = [v.getUint16(2, true), v.getUint16(16, true)];
  let total = 0;
  for (let i = 0; i < sections; i++) {
    const o = 20 + optional + i * 40;
    // IMAGE_SCN_MEM_EXECUTE
    if (v.getUint32(o + 36, true) & 0x20000000) total += v.getUint32(o + 16, true);
  }
  return total;
}
