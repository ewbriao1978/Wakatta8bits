#!/usr/bin/env node
// =============================================================================
// CURTO-CIRCUITO — piloto automático: termina as fases usando só os botões
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Uso: node tools/verificar-curto-circuito.mjs [primeira] [última]     (1 a 64)
// Para começar em qualquer setor, grava o número dele na RAM antes de a fase abrir;
// daí em diante age apenas pelo controle, como um jogador: busca os cartões, luta e
// acha a saída. A RAM também é lida para decidir o que fazer.
// =============================================================================
import { readFileSync } from 'node:fs';
import { compilarC } from '../src/compiler/compilador.js';
import { Machine } from '../src/core/machine.js';

const B = { DIR: 1, ESQ: 2, BAIXO: 4, CIMA: 8, START: 16, SELECT: 32, B: 64, A: 128 };
let compilado; const programa = () => (compilado ??= compilarC(readFileSync(new URL('../games/10-curto-circuito.c', import.meta.url), 'utf8')).programa);

export function ligar(desenhar = false) {
  const p = programa(), m = new Machine(); m.carregar(p); m.aoAudio = null;
  if (!desenhar) m.ppu.renderLine = () => {};   // o piloto não olha a imagem: sem ela, o teste é bem mais rápido
  const e = (n) => p.symbols['_' + n], u8 = (n, i = 0) => m.mem[e(n) + i], u16 = (n, i = 0) => m.mem[e(n) + 2 * i] | (m.mem[e(n) + 2 * i + 1] << 8);
  const quadros = (n, b = 0) => { for (let i = 0; i < n; i++) { m.entrada.definir(0, b); const r = m.executarQuadro(); if (r.tipo !== 'quadro') throw new Error(JSON.stringify(r)); } };
  const ate = (cond, max, oque) => { for (let i = 0; i < max; i++) { if (cond()) return i; quadros(1); } throw new Error('tempo esgotado: ' + oque); };
  // uma decisão por imagem: avança até o jogo ter lido os controles de novo
  let imagens = 0; const alvo = e('inimigos'), passo = m.cpu.step.bind(m.cpu); m.cpu.step = () => { if (m.cpu.PC === alvo) imagens++; return passo(); };
  const umaImagem = (b) => { const antes = imagens; let n = 0; while (imagens === antes && n < 12) { quadros(1, b); n++; } return n; };
  return { m, e, u8, u16, quadros, ate, umaImagem };
}
/** Aperta ENTER no título e abre o setor n (0 a 63), com as armas que ele já teria. */
export function entrarNoSetor(j, n) {
  const { m, e, quadros, ate } = j; let abriu = false; const passo = m.cpu.step.bind(m.cpu);
  ate(() => m.ppu.mask === 6 && m.quadro > 100, 900, 'título'); quadros(20);
  m.cpu.step = () => { if (!abriu && m.cpu.PC === e('jogar_fase')) { abriu = true; m.mem[e('fase')] = n; m.mem[e('armas')] = n > 12 ? 7 : n > 2 ? 3 : 1; } return passo(); };
  quadros(4, B.START); ate(() => abriu, 60, 'jogo começar'); m.cpu.step = passo;
}
export function jogarFase(j, max = 60 * 480) {
  const { m, e, u8, u16, quadros, ate, umaImagem } = j;
  ate(() => m.ppu.splitY === 48, 900, 'início da fase'); const fase = u8('fase'), mapa = e('mapa');
  let q = 0, mortes = 0, parado = 0, ux = 0, uy = 0, desvio = 0, visita = 0, troca = 0;
  while (q < max) {
    if (u8('fase') !== fase) return { quadros: q, mortes, vida: u8('vida') };
    if (m.ppu.splitY !== 48) { if (!u8('vida')) { mortes++; quadros(60); quadros(4, B.START); q += 64; } quadros(4); q += 4; continue; }
    const x = u16('px'), y = u16('py'), ang = u8('ang'), cel = (y >> 8) * 16 + (x >> 8), chaves = u8('chaves');
    const obj = []; for (let i = 0; i < u8('nobj'); i++) if (u8('ot', i)) obj.push({ i, t: u8('ot', i), cel: u8('ocy', i) * 16 + u8('ocx', i), x: u8('ocx', i) * 256 + u8('ox', i), y: u8('ocy', i) * 256 + u8('oy', i), alt: u8('oalt', i) });
    // para onde ir: cartões, chefe, itens úteis próximos, saída
    const passa = (p) => { const t = m.mem[mapa + p]; return t === 0 || t === 3 || t === 4 || (t === 5 && chaves & 1) || (t === 6 && chaves & 2); };
    const d = new Int16Array(256).fill(-1), de = new Int16Array(256); d[cel] = 0; const f = [cel];
    for (let i = 0; i < f.length; i++) for (const k of [1, 16, -1, -16]) { const p = f[i] + k; if (d[p] < 0 && (passa(p) || m.mem[mapa + p] === 7)) { d[p] = d[f[i]] + 1; de[p] = f[i]; if (m.mem[mapa + p] !== 7) f.push(p); } }
    const chefe = u8('chefe'); let alvo = -1;
    const quer = (o) => (o.t === 4 && u8('vida') < 60) || (o.t === 5 && u8('energia') < 30) || (o.t === 6 && d[o.cel] < 8 && u8('escudo') < 60);
    const cand = obj.filter((o) => d[o.cel] >= 0 && (o.t > 6 || quer(o))).sort((a, b) => d[a.cel] - d[b.cel]);
    const saida = [...Array(256).keys()].find((p) => m.mem[mapa + p] === 7);
    if (cand.length) alvo = cand[0].cel; else if (chefe !== 255) { const c = obj.find((o) => o.i === chefe); alvo = c ? c.cel : cel; } else alvo = saida;
    const perto = obj.filter((o) => o.t < 4 && o.alt > 7).sort((a, b) => b.alt - a.alt)[0];
    const virar = (tx, ty) => { const a = Math.round(Math.atan2(ty - y, tx - x) * 128 / Math.PI) & 255; return ((a - ang + 384) & 255) - 128; };
    // perto do ângulo certo, gira aos toques: solta o botão quando o giro já ficou rápido
    const gira = (a) => (Math.abs(a) < 14 && u8('giro') > 2 ? 0 : a > 0 ? B.DIR : B.ESQ);
    let b = 0;
    if (perto) { const a = virar(perto.x, perto.y); if (Math.abs(a) > 3) b |= gira(a); if (Math.abs(a) < 12) b |= B.A; if (perto.alt > 34) b |= B.BAIXO; else if (Math.abs(a) <= 3 && u8('vida') < 101) { b |= B.SELECT | ((q >> 5) & 1 ? B.ESQ : B.DIR); } } else if (alvo >= 0 && d[alvo] >= 0) {
      let p = alvo; while (d[p] > 1) p = de[p]; const tx = (p & 15) * 256 + 128, ty = (p >> 4) * 256 + 128, a = virar(tx, ty);
      if (Math.abs(a) > 5) b |= gira(a); if (Math.abs(a) < 20) b |= B.CIMA;
    }
    if (desvio > 0) { desvio -= 3; b = visita & 1 ? B.BAIXO : B.SELECT | (visita & 2 ? B.DIR : B.ESQ); }
    const arma = u8('arma'), querArma = u8('energia') > 5 ? (u8('armas') & 4 ? 2 : u8('armas') & 2 ? 1 : 0) : 0;
    if (perto && arma !== querArma && (troca = (troca + 1) % 6) === 0) b |= B.B;
q += umaImagem(b);
    if (Math.abs(x - ux) + Math.abs(y - uy) > 40) { ux = x; uy = y; parado = 0; } else if ((parado += 3) > 150 && !perto) { parado = 0; desvio = 24; visita++; }
  }
  return null;
}
if (process.argv[1]?.endsWith('verificar-curto-circuito.mjs')) {
  const [de, ate] = [+(process.argv[2] || 1), +(process.argv[3] || 64)]; let falhas = 0;
  for (let n = de; n <= ate; n++) {
    let r = null, erro = ''; const j = ligar(); try { entrarNoSetor(j, n - 1); r = jogarFase(j); if (j.m.avisos.length) { erro = j.m.avisos[0]; r = null; } } catch (e) { erro = e.message; }
    if (!r) falhas++; console.log(`setor ${n}: ${r ? `completo em ${(r.quadros / 60).toFixed(0)} s, ${r.mortes} derrota(s), vida ${r.vida}` : 'FALHOU ' + erro}`);
  }
  process.exit(falhas ? 1 : 0);
}
