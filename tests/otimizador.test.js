// =============================================================================
// Wakatta8bits — Testes do otimizador completo (#pragma otimizar)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Cada exemplo C e cada jogo é compilado com e sem o otimizador. A cada
// wait_vblank, as variáveis e os sprites precisam ser idênticos nas duas versões.
// =============================================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { compilarC } from '../src/compiler/compilador.js';
import { Machine } from '../src/core/machine.js';

const ESPERAS = 250, botoes = (n) => (n === 40 || n === 90 ? 0x10 : n > 100 ? [1, 0x81, 9, 2, 0x84][(n >> 4) % 5] : 0);
function rodar(fonte, otimizarTudo) {
  const r = compilarC(fonte, { otimizarTudo }), m = new Machine(); m.carregar(r.programa); m.aoAudio = null; m.ppu.renderLine = () => {};
  const alvo = r.programa.symbols._wait_vblank, amostrar = m.entrada.amostrar.bind(m.entrada), fotos = []; m.entrada.amostrar = () => {};
  for (let i = 0; i < 3e7 && fotos.length < ESPERAS; i++) {
    if (m.cpu.PC === alvo && !m.cpu.waiting) { const n = fotos.length + 1; m.entrada.atual[0] = botoes(n); amostrar(); m.quadro = n; fotos.push(Buffer.from(m.mem.slice(0x200, 0x300 + r.ramUsada))); }
    const p = m.passo(); m.quadro = fotos.length; if (p.parada) break;
  }
  return { fotos, tamanho: r.programa.size, console: m.saidaConsole };
}

for (const pasta of ['examples/c', 'games']) for (const f of readdirSync(new URL(`../${pasta}/`, import.meta.url)).filter((x) => x.endsWith('.c'))) {
  const fonte = readFileSync(new URL(`../${pasta}/${f}`, import.meta.url), 'utf8');
  if (/^#pragma otimizar/m.test(fonte)) continue;                        // só cabe na ROM otimizado: tem teste próprio
  test(`${f}: mesmo resultado com e sem o otimizador, e menor`, () => {
    const a = rodar(fonte, false), b = rodar(fonte, true);
    assert.equal(b.console, a.console); assert.equal(b.fotos.length, a.fotos.length);
    a.fotos.forEach((x, i) => assert.ok(x.equals(b.fotos[i]), `diferença na espera ${i}`));
    assert.ok(b.tamanho < a.tamanho);
  });
}
