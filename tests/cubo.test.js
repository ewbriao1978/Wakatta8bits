// =============================================================================
// Wakatta8bits — Testes do exemplo C 14 (cubo 3D)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Confere a geometria com a matemática exata, os controles, o tempo de cada
// quadro e a ausência de cintilação no maior zoom.
// =============================================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compilarC } from '../src/compiler/compilador.js';
import { Machine } from '../src/core/machine.js';
import { TEMPO } from '../src/core/isa.js';

const r = compilarC(readFileSync(new URL('../examples/c/14-cubo-3d.c', import.meta.url), 'utf8')), S = r.programa.symbols;
const BT = { DIR: 1, ESQ: 2, BAIXO: 4, CIMA: 8, START: 16, SELECT: 32, B: 64, A: 128 };
function nova() {
  const m = new Machine(); m.carregar(r.programa); m.aoAudio = null;
  const quadros = (n, b = 0) => { for (let i = 0; i < n; i++) { m.entrada.definir(0, b); const p = m.executarQuadro(); assert.equal(p.tipo, 'quadro'); } };
  const u8 = (n, i = 0) => m.mem[S['_' + n] + i], por = (n, v) => { m.mem[S['_' + n]] = v; };
  quadros(12); return { m, quadros, u8, por };
}

test('cubo: os 8 cantos conferem com a rotação e a perspectiva exatas', () => {
  const { m, quadros, u8, por } = nova(); por('automatico', 0);
  let pior = 0;
  for (let k = 0; k < 150; k++) {
    const A = [(k * 37) & 255, (k * 91) & 255, (k * 53) & 255], zoom = 60 + (k * 26) % 111;
    ['ang_x', 'ang_y', 'ang_z'].forEach((n, i) => por(n, A[i])); por('zoom', zoom); quadros(6);
    const [ax, ay, az] = A.map((a) => a * Math.PI / 128);
    const dir = [[64, 0, 0], [0, 64, 0], [0, 0, 64]].map(([x, y, z]) => {
      [y, z] = [y * Math.cos(ax) - z * Math.sin(ax), y * Math.sin(ax) + z * Math.cos(ax)];
      [z, x] = [z * Math.cos(ay) - x * Math.sin(ay), z * Math.sin(ay) + x * Math.cos(ay)];
      [x, y] = [x * Math.cos(az) - y * Math.sin(az), x * Math.sin(az) + y * Math.cos(az)];
      return [x, y, z];
    });
    for (let i = 0; i < 8; i++) {
      const p = [0, 1, 2].map((c) => dir.reduce((s, d, j) => s + (i >> j & 1 ? d[c] : -d[c]), 0)), f = zoom / (256 + p[2]);
      const e = Math.hypot(u8('tela_x', i) - (128 + p[0] * f), u8('tela_y', i) - (112 + p[1] * f));
      pior = Math.max(pior, e);
      assert.ok(u8('tela_y', i) >= 16 && u8('tela_y', i) < 208, 'o cubo não invade os textos');
    }
  }
  assert.ok(pior < 3, `maior erro de um canto: ${pior.toFixed(2)} pixels`);
  assert.deepEqual(m.avisos, []);
});

test('cubo: cada controle muda só o que deve, e o zoom para nos limites', () => {
  const { quadros, u8, por } = nova(), nomes = ['ang_x', 'ang_y', 'ang_z', 'zoom'];
  const mudou = (b) => { por('automatico', 0); const a = nomes.map((n) => u8(n)); quadros(12, b); const d = nomes.map((n, i) => ((u8(n) - a[i] + 384) & 255) - 128); quadros(3); return d.map(Math.sign); };
  assert.deepEqual(mudou(BT.CIMA), [1, 0, 0, 0]); assert.deepEqual(mudou(BT.BAIXO), [-1, 0, 0, 0]);
  assert.deepEqual(mudou(BT.ESQ), [0, 1, 0, 0]); assert.deepEqual(mudou(BT.DIR), [0, -1, 0, 0]);
  assert.deepEqual(mudou(BT.SELECT | BT.DIR), [0, 0, 1, 0]); assert.deepEqual(mudou(BT.SELECT | BT.ESQ), [0, 0, -1, 0]);
  assert.deepEqual(mudou(BT.A), [0, 0, 0, 1]); assert.deepEqual(mudou(BT.B), [0, 0, 0, -1]); assert.deepEqual(mudou(0), [0, 0, 0, 0]);
  quadros(400, BT.A); assert.equal(u8('zoom'), 170); quadros(400, BT.B); assert.equal(u8('zoom'), 60);
  quadros(6, BT.START); quadros(6); assert.equal(u8('automatico'), 1, 'START liga');
  quadros(30, BT.START); quadros(6); assert.equal(u8('automatico'), 0, 'segurar START conta uma vez só');
  quadros(6, BT.START); quadros(6, BT.CIMA); assert.equal(u8('automatico'), 0, 'uma seta assume o controle');
});

// Percorre vários trajetos de giro. Conta QUALQUER pixel aceso, inclusive das arestas
// escuras, e exige uma só mudança de imagem a cada 3 quadros: um quadro com o desenho
// pela metade apareceria como mudança extra.
for (const zoom of [60, 150, 170]) test(`cubo: 20 imagens por segundo, sem cintilação e dentro do tempo (zoom ${zoom})`, () => {
  const { m, quadros, por } = nova(); por('zoom', zoom);
  const custo = {}, passo = m.cpu.step.bind(m.cpu), alvos = new Map([['ler_controles', 'A'], ['achar_cantos', 'B'], ['desenhar', 'C']].map(([n, q]) => [S['_' + n], q]));
  const fins = new Set([S._wait_vblank, S._esperar_fim_do_cubo]); let fase = '', soma = 0;
  m.cpu.step = () => {
    const pc = m.cpu.pc ?? m.cpu.PC;
    if (fins.has(pc)) { if (fase) custo[fase] = Math.max(custo[fase] || 0, soma); fase = ''; } else if (alvos.has(pc)) { fase = alvos.get(pc); soma = 0; }
    const c = m.cpu.cycles, x = passo(); soma += m.cpu.cycles - c; return x;
  };
  const faixa = () => new Uint32Array(m.ppu.frame.slice(17 * 1024, 207 * 1024).buffer);
  for (const [ax, ay, az] of [[0, 0, 0], [100, 30, 200], [50, 170, 90], [215, 85, 20], [140, 240, 150]]) {
    por('ang_x', ax); por('ang_y', ay); por('ang_z', az); quadros(9);
    const q = []; for (let i = 0; i < 150; i++) { quadros(1); q.push(faixa()); }
    const fundo = q[0][0]; let mudancas = 0;
    for (let a = 1; a < q.length; a++) if (q[a].some((v, i) => v !== q[a - 1][i])) mudancas++;
    assert.ok(q[0].some((v) => v !== fundo), 'há um cubo na tela');
    assert.ok(mudancas >= 45 && mudancas <= 51, `trajeto ${ax},${ay},${az}: ${mudancas} mudanças em 150 quadros`);
  }
  for (const f of 'ABC') assert.ok(custo[f] > 5000 && custo[f] < TEMPO.CICLOS_POR_QUADRO, `quadro ${f}: ${custo[f]} ciclos`);
  if (process.env.VER) console.log(zoom, custo);
});
