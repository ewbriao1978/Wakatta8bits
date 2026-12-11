// =============================================================================
// Wakatta8bits — Desmontador (código de máquina → Wakatta Assembly)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Dirigido pela mesma tabela única da ISA usada pela CPU e pelo assembler.
// =============================================================================
import { OPCODES, hex } from '../core/isa.js';

/**
 * Desmonta uma instrução.
 * @param ler função(endereco) → byte (sem efeitos colaterais: use memória crua)
 * @returns {{end, size, bytes, texto, m, mode}}
 */
export function desmontar(ler, end, simbolos = null) {
  const op = ler(end & 0xFFFF), e = OPCODES[op];
  if (!e) return { end, size: 1, bytes: [op], texto: `.BYTE $${hex(op)}`, m: null, mode: null };
  const b = [op];
  for (let i = 1; i < e.size; i++) b.push(ler((end + i) & 0xFFFF));
  const w = b[1] | (b[2] << 8);
  const nome = (v, d) => (simbolos && simbolos[v]) ? simbolos[v] : '$' + hex(v, d);
  let o = '';
  switch (e.mode) {
    case 'imp': o = ''; break;
    case 'acc': o = 'A'; break;
    case 'imm': o = '#$' + hex(b[1]); break;
    case 'zp': o = nome(b[1], 2); break;
    case 'zpx': o = nome(b[1], 2) + ',X'; break;
    case 'zpy': o = nome(b[1], 2) + ',Y'; break;
    case 'abs': o = nome(w, 4); break;
    case 'absx': o = nome(w, 4) + ',X'; break;
    case 'absy': o = nome(w, 4) + ',Y'; break;
    case 'ind': o = '(' + nome(w, 4) + ')'; break;
    case 'izx': o = '(' + nome(b[1], 2) + ',X)'; break;
    case 'izy': o = '(' + nome(b[1], 2) + '),Y'; break;
    case 'rel': { const alvo = (end + 2 + (b[1] < 128 ? b[1] : b[1] - 256)) & 0xFFFF; o = nome(alvo, 4); break; }
    case 'sr': o = b[1] + ',S'; break;
  }
  return { end, size: e.size, bytes: b, texto: o ? `${e.m} ${o}` : e.m, m: e.m, mode: e.mode, ciclos: e.cycles };
}

/** Desmonta n instruções a partir de end. */
export function desmontarFaixa(ler, end, n, simbolos = null) {
  const out = [];
  for (let i = 0; i < n && end <= 0xFFFF; i++) { const d = desmontar(ler, end, simbolos); out.push(d); end += d.size; }
  return out;
}
