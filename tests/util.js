// Utilitários dos testes — Wakatta8bits (Prof. Dr. Eduardo Wenzel Brião)
import { createHash } from 'node:crypto';
import { montar } from '../src/tools/assembler.js';
import { Machine } from '../src/core/machine.js';
import { compilarC } from '../src/compiler/compilador.js';

/** Monta e carrega um programa Assembly numa máquina nova. */
export function maquinaAsm(fonte) {
  const m = new Machine();
  m.carregar(montar(fonte));
  return m;
}

/** Executa instruções até HLT/BRK/erro (ou limite). */
export function rodarAte(m, limite = 200000) {
  for (let i = 0; i < limite; i++) {
    const r = m.passo();
    if (r.parada) return r.parada;
  }
  return { tipo: 'limite' };
}

/** Monta, executa e devolve a máquina. */
export function asm(fonte, limite) {
  const m = maquinaAsm(fonte);
  m.ultimaParada = rodarAte(m, limite);
  return m;
}

/** Compila C, executa até HLT (máx. n quadros) e devolve {m, saida, parada, r}. */
export function rodarC(fonte, quadros = 600, aoQuadro = null) {
  const r = compilarC(fonte);
  const m = new Machine();
  m.carregar(r.programa);
  let parada = { tipo: 'quadro' };
  for (let i = 0; i < quadros; i++) {
    if (aoQuadro) aoQuadro(m, i);
    parada = m.executarQuadro();
    if (parada.tipo !== 'quadro') break;
  }
  return { m, saida: m.saidaConsole, parada, r };
}

/** Hash SHA-1 do quadro RGBA (testes de renderização). */
export function hashQuadro(ppu) {
  return createHash('sha1').update(ppu.frame).digest('hex');
}

/** Cor RGB do pixel (x, y) do quadro. */
export function pixel(ppu, x, y) {
  const k = (y * 256 + x) * 4;
  return [ppu.frame[k], ppu.frame[k + 1], ppu.frame[k + 2]];
}
