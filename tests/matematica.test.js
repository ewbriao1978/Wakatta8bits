// =============================================================================
// Wakatta8bits — Testes da biblioteca matemática (wakatta_math) e de draw_line
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// =============================================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compilarC } from '../src/compiler/compilador.js';
import { Machine } from '../src/core/machine.js';

const s16 = (v) => (v > 32767 ? v - 65536 : v);
function rodar(fonte) {
  const r = compilarC(fonte), m = new Machine(); m.carregar(r.programa);
  let p; for (let q = 0; q < 4000; q++) { p = m.executarQuadro(); if (p.tipo !== 'quadro') break; }
  assert.equal(p.tipo, 'hlt', JSON.stringify(p)); assert.deepEqual(m.avisos, []);
  const S = r.programa.symbols;
  return { m, r, int: (nome, i = 0) => { const a = S['_' + nome] + 2 * i; return s16(m.mem[a] | (m.mem[a + 1] << 8)); } };
}

test('sin8 e cos8: os 256 ângulos conferem com Math.sin e Math.cos', () => {
  const { int } = rodar(`#include <wakatta_math.h>
int s[256]; int c[256]; int g[256];
int main() { int i; for (i = 0; i < 256; i++) { s[i] = sin8(i); c[i] = cos8(i); g[i] = angle_to_degrees(i); } return 0; }`);
  for (let a = 0; a < 256; a++) {
    const rad = a * Math.PI / 128;
    assert.ok(Math.abs(int('s', a) - 128 * Math.sin(rad)) <= 0.501, `sin8(${a}) = ${int('s', a)}`);
    assert.ok(Math.abs(int('c', a) - 128 * Math.cos(rad)) <= 0.501, `cos8(${a}) = ${int('c', a)}`);
    assert.equal(int('g', a), Math.floor(a * 360 / 256));
  }
});

test('fix_mul: a*b/128 arredondado, com todos os sinais e nos limites', () => {
  const val = [-255, -254, -200, -129, -128, -127, -91, -64, -17, -1, 0, 1, 2, 3, 17, 63, 64, 65, 91, 127, 128, 129, 200, 254, 255];
  const n = val.length;
  const { int } = rodar(`#include <wakatta_math.h>
int v[${n}] = {${val}}; int r[${n * n}];
int main() { int i; int j; int k; k = 0; for (i = 0; i < ${n}; i++) for (j = 0; j < ${n}; j++) { r[k] = fix_mul(v[i], v[j]); k++; } return 0; }`);
  val.forEach((a, i) => val.forEach((b, j) => {
    const p = Math.abs(a * b), quer = Math.sign(a * b) * Math.floor((p + 64) / 128);
    assert.equal(int('r', i * n + j), quer + 0 || 0, `${a} * ${b}`);
  }));
});

test('as duas bibliotecas juntas, em qualquer ordem, ou só uma', () => {
  for (const inc of ['#include <wakatta.h>\n#include <wakatta_math.h>', '#include <wakatta_math.h>\n#include <wakatta.h>']) {
    const { m } = rodar(`${inc}\nint main() { print_int(sin8(ANGLE_90)); print_int(cos8(ANGLE_180)); return 0; }`);
    assert.equal(m.saidaConsole, '128-128');
  }
  assert.throws(() => compilarC('#include <wakatta.h>\nint main() { return sin8(3); }'), /sin8/);
  assert.throws(() => compilarC('#include <outra.h>\nint main() { return 0; }'), /outra\.h/);
});

test('draw_line: as pontas, a continuidade e a reta ideal em todas as direções', () => {
  const linhas = [];
  for (const [dx, dy] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60], [50, 50], [-50, 50], [50, -50], [-50, -50], [70, 23], [-70, 23], [70, -23], [-70, -23], [23, 70], [-23, 70], [23, -70], [-23, -70], [1, 80], [80, 1]]) linhas.push([128, 120, 128 + dx, 120 + dy]);
  linhas.push([0, 0, 255, 239], [255, 0, 0, 239], [0, 10, 255, 10], [255, 239, 255, 0]);
  for (const [x0, y0, x1, y1] of linhas) {
    const { m } = rodar(`#include <wakatta.h>\nint main() { draw_line(${x0}, ${y0}, ${x1}, ${y1}, 7); return 0; }`);
    const px = []; m.ppu.bitmap.forEach((c, i) => { if (c) px.push([i & 255, i >> 8]); });
    const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy)), nome = `(${x0},${y0})-(${x1},${y1})`;
    assert.equal(px.length, n + 1, nome);
    for (const [x, y] of [[x0, y0], [x1, y1]]) assert.ok(px.some((p) => p[0] === x && p[1] === y), `ponta de ${nome}`);
    for (const [x, y] of px) assert.ok(n === 0 || Math.abs((x - x0) * dy - (y - y0) * dx) / n <= 0.51, `pixel fora da reta ${nome}: ${x},${y}`);
  }
});
