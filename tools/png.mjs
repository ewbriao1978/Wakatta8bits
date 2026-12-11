// =============================================================================
// Wakatta8bits — Exporta o quadro da PPU como PNG (Node, sem dependências)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Usado pelos testes e pela ferramenta de linha de comando tools/rodar.mjs.
// =============================================================================
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (const b of buf) c = TABELA_CRC[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function bloco(tipo, dados) {
  const t = Buffer.from(tipo, 'ascii');
  const len = Buffer.alloc(4); len.writeUInt32BE(dados.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, dados])));
  return Buffer.concat([len, t, dados, crc]);
}

/** Codifica RGBA (largura × altura) em PNG, ampliando por "escala". */
export function codificarPNG(rgba, largura, altura, escala = 2) {
  const L = largura * escala, A = altura * escala;
  const cru = Buffer.alloc((L * 3 + 1) * A);
  for (let y = 0; y < A; y++) {
    const ini = y * (L * 3 + 1);
    cru[ini] = 0;
    for (let x = 0; x < L; x++) {
      const k = ((y / escala | 0) * largura + (x / escala | 0)) * 4;
      cru[ini + 1 + x * 3] = rgba[k]; cru[ini + 2 + x * 3] = rgba[k + 1]; cru[ini + 3 + x * 3] = rgba[k + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(L, 0); ihdr.writeUInt32BE(A, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(cru)), bloco('IEND', Buffer.alloc(0))]);
}

export function salvarQuadro(ppu, caminho, escala = 2) {
  writeFileSync(caminho, codificarPNG(ppu.frame, 256, 240, escala));
}
