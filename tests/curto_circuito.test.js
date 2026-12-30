// =============================================================================
// Wakatta8bits — Testes do jogo 10 (CURTO-CIRCUITO)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Fases solucionáveis, raios contra a conta exata, ritmo, troca de páginas,
// senha, derrota e final. O piloto completo das 64 fases é a ferramenta
// tools/verificar-curto-circuito.mjs (uns 6 minutos num processo só; em faixas paralelas, menos de 1).
// =============================================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarFases, resolver, codificar } from '../tools/curto-circuito/fases.mjs';
import { ligar, entrarPelaSenha, jogarFase, senha } from '../tools/verificar-curto-circuito.mjs';

const FONTE = readFileSync(new URL('../games/10-curto-circuito.c', import.meta.url), 'utf8');
const BT = { DIR: 1, ESQ: 2, BAIXO: 4, CIMA: 8, START: 16, SELECT: 32, B: 64, A: 128 };
const emJogo = (n, desenhar) => { const j = ligar(desenhar); entrarPelaSenha(j, n); j.ate(() => j.m.ppu.splitY === 48, 900, 'fase'); return j; };

test('64 fases diferentes, todas com solução, iguais às que estão no jogo', () => {
  const fases = gerarFases(); assert.equal(fases.length, 64);
  const bytes = fases.map(codificar); assert.equal(new Set(bytes.map(String)).size, 64);
  fases.forEach((f, i) => assert.ok(resolver(f), `setor ${i + 1} sem solução`));
  const noJogo = /const char FASE\[\d+\] = \{([^}]*)\}/.exec(FONTE)[1].split(',').map(Number);
  assert.deepEqual(noJogo, bytes.flat());
});

test('as 64 senhas são diferentes', () => assert.equal(new Set(Array.from({ length: 64 }, (_, i) => senha(i))).size, 64));

test('a altura das paredes confere com a conta exata em 60 posições', () => {
  const { m, e, u8, u16, umaImagem } = emJogo(9); let pior = 0, n = 0, fora = 0;
  for (let i = 0; i < u8('nobj'); i++) m.mem[e('ot') + i] = 0;           // sem inimigos nem itens
  const mapa = m.mem.slice(e('mapa'), e('mapa') + 256), livres = [...mapa.keys()].filter((p) => !mapa[p]);
  for (let k = 0; k < 60; k++) {
    const c = livres[(k * 17) % livres.length], x = (c & 15) * 256 + 80 + (k * 37) % 96, y = (c >> 4) * 256 + 80 + (k * 53) % 96, a = (k * 29) & 255;
    const por16 = (nome, v) => { m.mem[e(nome)] = v & 255; m.mem[e(nome) + 1] = v >> 8; };
    por16('px', x); por16('py', y); m.mem[e('ang')] = a; umaImagem(0); umaImagem(0);
    assert.equal(u16('px'), x); const cs = Math.cos(a * Math.PI / 128), sn = Math.sin(a * Math.PI / 128);
    for (let col = 0; col < 64; col += 2) {
      const t = (col - 31.5) / 32 * 77 / 128, dx = cs - sn * t, dy = sn + cs * t;
      let X = x / 256, Y = y / 256, d = 0; const passo = 1 / 512;
      while (!mapa[(Y | 0) * 16 + (X | 0)]) { X += dx * passo; Y += dy * passo; d += passo; }
      const exata = Math.min(100, 53 / d), jogo = Math.min(100, m.mem[e('alt') + col]), dif = Math.abs(exata - jogo);
      n++; if (dif > 2 + exata * 0.06) fora++; else pior = Math.max(pior, dif);
    }
  }
  assert.ok(fora / n < 0.02, `${fora} de ${n} colunas fora da tolerância (só cantos podem diferir)`);
});

test('ritmo: 15 imagens por segundo ou mais, e a página visível só muda no VBlank', () => {
  const { m, quadros, e } = emJogo(20); quadros(30);
  const tempos = []; let ult = 0, ruins = 0; const alvo = e('inimigos'), passo = m.cpu.step.bind(m.cpu);
  m.cpu.step = () => { if (m.cpu.PC === alvo) { if (ult) tempos.push(m.quadro - ult); ult = m.quadro; } return passo(); };
  const escreve = m.ppu.write.bind(m.ppu);
  m.ppu.write = (r, v) => {
    const a = m.ppu.vaddr & 0x3FFF, col = a & 63, lin = (a - 0x2000) >> 6;
    if (r === 0x0B && a >= 0x2000 && a < 0x3000 && lin >= 6 && lin < 30 && m.linha < 240 && (col >> 5) === (m.ppu.scrollX >> 8 & 1)) ruins++;
    return escreve(r, v);
  };
  assert.ok(m.ppu.scrollX !== undefined, 'nome do registrador de rolagem');
  for (let i = 0; i < 12; i++) quadros(30, [BT.CIMA, BT.DIR, BT.ESQ | BT.CIMA, BT.A][i & 3]);
  const media = tempos.reduce((a, b) => a + b, 0) / tempos.length;
  assert.ok(tempos.length > 60 && media <= 4 && Math.max(...tempos) <= 6, `média ${media.toFixed(2)}, pior ${Math.max(...tempos)}`);
  assert.equal(ruins, 0, 'a página que está na tela nunca é redesenhada');
});

for (const n of [1, 16, 64]) test(`piloto automático termina o setor ${n} só com os botões`, () => {
  const j = ligar(); entrarPelaSenha(j, n - 1); const r = jogarFase(j);
  assert.ok(r, 'não terminou'); assert.deepEqual(j.m.avisos, []); assert.equal(j.u8('fase'), n);
  if (n === 64) {                                                        // final e volta ao título
    let fim = 0, tit = 0; const p = j.m.cpu.step.bind(j.m.cpu); j.m.cpu.step = () => { if (j.m.cpu.PC === j.e('final')) fim++; if (j.m.cpu.PC === j.e('titulo')) tit++; return p(); };
    j.quadros(400); assert.equal(fim, 1, 'tela final'); assert.equal(tit, 0); j.quadros(4, BT.START); j.quadros(60); assert.equal(tit, 1, 'voltou ao título');
  }
});

test('derrota: recomeça o mesmo setor com a vida cheia; sem energia: volta ao pulsador', () => {
  const j = emJogo(12), { m, e, u8, quadros, ate } = j;
  m.mem[e('arma')] = 2; m.mem[e('energia')] = 1; quadros(20, BT.A); assert.equal(u8('arma'), 0);
  m.mem[e('vida')] = 0; quadros(120); quadros(4, BT.START); quadros(20);
  ate(() => m.ppu.splitY === 48, 900, 'recomeço'); assert.equal(u8('fase'), 12); assert.equal(u8('vida'), 100);
});

test('pausa: mostra o mapa e volta exatamente onde estava', () => {
  const { m, u8, u16, quadros } = emJogo(9); quadros(20); quadros(30, BT.CIMA); quadros(10);
  const antes = [u16('px'), u16('py'), u8('ang'), u8('vida')];
  quadros(4, BT.START); quadros(40); assert.equal(m.ppu.splitY, 0, 'mapa na tela');
  quadros(4, BT.START); quadros(40); assert.equal(m.ppu.splitY, 48, 'voltou ao jogo');
  assert.deepEqual([u16('px'), u16('py'), u8('ang'), u8('vida')], antes);
  quadros(20, BT.BAIXO); assert.notDeepEqual([u16('px'), u16('py')], antes.slice(0, 2), 'continua andando');
});

test('NOVO JOGO: do setor 1 ao 3 em sequência, pegando o dispersor', () => {
  const j = ligar(), { m, u8, quadros, ate } = j; ate(() => m.ppu.mask === 6 && m.quadro > 100, 900, 'título'); quadros(20); quadros(4, BT.START);
  for (let s = 1; s <= 3; s++) { assert.ok(jogarFase(j), `setor ${s}`); if (s < 3) ate(() => m.ppu.splitY !== 48, 60, 'saída'); }
  assert.equal(u8('armas'), 3); assert.equal(u8('fase'), 3); assert.deepEqual(m.avisos, []);
});

test('senha inválida volta ao título', () => {
  const j = ligar(); entrarPelaSenha(j, 200); j.quadros(200); assert.equal(j.u8('fase'), 255); assert.equal(j.m.ppu.splitY, 0);
});
