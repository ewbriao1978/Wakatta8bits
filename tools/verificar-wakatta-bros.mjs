#!/usr/bin/env node
// =============================================================================
// Wakatta8bits — Verificador da fase de WAKATTA BROS (não é jogado pela IDE)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Prova que a fase 1-1 pode ser completada: um "piloto" que, a cada 8 quadros,
// SALVA o estado inteiro da máquina, simula várias estratégias (correr, pular
// em diferentes momentos...) por 70 quadros, RESTAURA o estado e segue a melhor.
// Só lê a RAM do jogo e aperta botões — exatamente como um jogador.
// Uso: node tools/verificar-wakatta-bros.mjs   (leva cerca de 1 a 2 minutos)
// =============================================================================
import { readFileSync } from 'node:fs';
import { compilarC } from '../src/compiler/compilador.js';
import { Machine } from '../src/core/machine.js';
const r = compilarC(readFileSync(new URL('../games/09-wakatta-bros.c', import.meta.url), 'utf8'));
const m = new Machine(); m.carregar(r.programa);
const S = r.programa.symbols;
const s16 = (a) => { const v = m.mem[a] | (m.mem[a + 1] << 8); return v > 32767 ? v - 65536 : v; };
const g = (n) => s16(S['_' + n]);
// ---- salvar/restaurar estado (todas as propriedades "de dados" dos componentes)
const comps = () => [m, m.cpu, m.ppu, m.apu, m.entrada, m.sistema, ...m.apu.canais];
const copiar = (v) => ArrayBuffer.isView(v) ? v.slice() : Array.isArray(v) ? v.map(x => (ArrayBuffer.isView(x) || Array.isArray(x)) ? copiar(x) : x) : v;
function salvar() { return comps().map(o => { const e = {}; for (const [k, v] of Object.entries(o)) if (typeof v !== 'function' && (typeof v !== 'object' || v === null || ArrayBuffer.isView(v) || Array.isArray(v)) && k !== 'breakpoints') e[k] = copiar(v); return e; }); }
function restaurar(st) { comps().forEach((o, i) => { for (const [k, v] of Object.entries(st[i])) o[k] = copiar(v); }); }
m.aoAudio = null;
// ---- simulação de uma estratégia por n quadros: devolve progresso ou -1 se morrer
function simular(acoes, n) {
  const st = salvar(); const v0 = m.mem[S._vidas]; let x = 0, morreu = false;
  for (let i = 0; i < n; i++) {
    m.entrada.definir(0, acoes(i)); m.executarQuadro();
    const py = g('py16') >> 4;
    if (m.mem[S._vidas] < v0 || py > 228) { morreu = true; break; }
  }
  x = g('px2') >> 1;
  restaurar(st);
  return morreu ? -1 : x;
}
const R = 1 | 64, A = 128;
const estrategias = [
  ['correr', () => R],
  ...[4, 10, 18, 26].flatMap(h => [0, 4, 8].map(d => [`pular${h}@${d}`, (i) => R | (i >= d && i < d + h ? A : 0)])),
  ['andar', () => 1], ['parar', () => 0],
  ...[10, 26].map(h => [`pularparado${h}`, (i) => (i < h ? A : 0)]),
  ['voltar', () => 2 | 64],
];
let plano = null, passo = 0, vitoria = false, mortes = 0, vAnt = 0;
for (let q = 0; q < 12000; q++) {
  let b = 0;
  if (q === 60) b = 16;
  const jogando = q > 200 && m.mem[S._vidas] > 0;
  if (jogando) {
    if (!plano || passo >= 8) {
      let melhor = null, mx = -2;
      for (const [nome, f] of estrategias) { const x = simular(f, 70); if (x > mx) { mx = x; melhor = [nome, f]; } }
      plano = melhor; passo = 0;
    }
    b = plano[1](passo); passo++;
  }
  m.entrada.definir(0, b); m.executarQuadro();
  const v = m.mem[S._vidas]; if (v < vAnt) { mortes++; console.log('morte no quadro', q, 'x', g('px2') >> 1); } vAnt = v;
  if ([...m.ppu.vram.slice(0x2000, 0x2000 + 64 * 30)].map(c => String.fromCharCode(c)).join('').includes('FASE COMPLETA')) { console.log('FASE COMPLETA no quadro', q, '- pontos', m.mem[S._pontos] | (m.mem[S._pontos + 1] << 8)); vitoria = true; break; }
  if (q % 600 === 0) console.log(q, 'x', g('px2') >> 1, 'vidas', v);
}
console.log(vitoria ? 'OK: fase completada.' : 'FALHOU: o piloto não completou a fase.', 'Vidas perdidas:', mortes);
process.exit(vitoria ? 0 : 1);
