// =============================================================================
// CURTO-CIRCUITO — projeto das fases (rodado no computador, não no jogo)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// 8 mundos x 8 setores. Cada mundo tem uma ARQUITETURA própria; a semente fixa faz
// o resultado ser sempre o mesmo. Toda fase é conferida por resolver(): uma busca
// em largura com chaves e portas que prova que a saída é alcançável.
//
// Formato na ROM (por fase):
//   posição inicial (y*16+x), ângulo, 14 linhas x 2 bytes de paredes (1 = parede),
//   objetos (posição, tipo) e um 0 no fim. A borda do mapa é sempre parede.
// =============================================================================
export const OBJ = { INIMIGO: 1, KIT: 4, PILHA: 5, ESPECIAL: 6, CHAVE_A: 7, CHAVE_B: 8, PORTA: 9, PORTA_A: 10, PORTA_B: 11, SAIDA: 12, SEGREDO: 13, PAINEL: 14 };
export const MUNDOS = ['REGISTRADORES', 'ULA', 'CACHE', 'MEMORIA RAM', 'BARRAMENTO', 'ENTRADA E SAIDA', 'VIDEO', 'NUCLEO'];
export const TRIOS = [[0, 1, 3], [0, 3, 2], [1, 2, 3], [0, 5, 4], [1, 3, 4], [2, 5, 3], [5, 4, 1], [4, 5, 3]];
const DIRS = [1, 16, -1, -16];

function rng(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const P = (x, y) => y * 16 + x;

// ----------------------------------------------------------- arquiteturas (0 = livre, 1 = parede)
const cheio = () => new Uint8Array(256).fill(1);
const cava = (g, x0, y0, x1, y1) => { for (let y = Math.max(1, y0); y <= Math.min(14, y1); y++) for (let x = Math.max(1, x0); x <= Math.min(14, x1); x++) g[P(x, y)] = 0; };
const ARQ = [
  // 1. salas em grade, ligadas por passagens
  (r, n) => {
    const g = cheio(), cx = [1, 6, 11], larg = 4;
    const lig = new Set(), visto = new Set([0]); const pilha = [0];
    while (visto.size < 9) { const a = pilha[Math.floor(r() * pilha.length)], x = a % 3, y = (a / 3) | 0; const v = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([i, j]) => i >= 0 && j >= 0 && i < 3 && j < 3).map(([i, j]) => j * 3 + i).filter((b) => !visto.has(b)); if (!v.length) { pilha.splice(pilha.indexOf(a), 1); continue; } const b = v[Math.floor(r() * v.length)]; visto.add(b); pilha.push(b); lig.add(Math.min(a, b) * 9 + Math.max(a, b)); }
    if (n > 2) for (let k = 0; k < 2; k++) { const a = Math.floor(r() * 6); lig.add(a * 9 + a + 3); }
    for (let i = 0; i < 9; i++) { const x = cx[i % 3], y = cx[(i / 3) | 0]; cava(g, x, y, x + larg - 1, y + larg - 1); if (r() < .4) g[P(x + 1 + (r() * 2 | 0), y + 1 + (r() * 2 | 0))] = 1; }
    for (const l of lig) { const a = (l / 9) | 0, b = l % 9, ax = cx[a % 3], ay = cx[(a / 3) | 0], d = r() * 4 | 0; if (b === a + 1) g[P(ax + 4, ay + d)] = 0; else g[P(ax + d, ay + 4)] = 0; }
    return g;
  },
  // 2. divisão recursiva: salas de tamanhos variados
  (r) => {
    const g = cheio(); cava(g, 1, 1, 14, 14);
    const corta = (x0, y0, x1, y1, f) => {
      const w = x1 - x0 + 1, h = y1 - y0 + 1; if (f === 0 || (w < 6 && h < 6)) return;
      if (w > h || (w === h && r() < .5)) { const x = x0 + 2 + (r() * (w - 4) | 0); for (let y = y0; y <= y1; y++) g[P(x, y)] = 1; const v = y0 + (r() * h | 0); g[P(x, v)] = 0; if (g[P(x - 1, v)]) g[P(x - 1, v)] = 0; if (g[P(x + 1, v)] && x + 1 < 15) g[P(x + 1, v)] = 0; corta(x0, y0, x - 1, y1, f - 1); corta(x + 1, y0, x1, y1, f - 1); } else { const y = y0 + 2 + (r() * (h - 4) | 0); for (let x = x0; x <= x1; x++) g[P(x, y)] = 1; const v = x0 + (r() * w | 0); g[P(v, y)] = 0; corta(x0, y0, x1, y - 1, f - 1); corta(x0, y + 1, x1, y1, f - 1); }
    };
    corta(1, 1, 14, 14, 4); return g;
  },
  // 3. anéis concêntricos, como os níveis de uma cache
  (r) => {
    const g = cheio(); cava(g, 1, 1, 14, 14);
    for (const [a, n] of [[3, 3], [6, 1]]) { const b = 15 - a; for (let i = a; i <= b; i++) for (const p of [P(i, a), P(i, b), P(a, i), P(b, i)]) g[p] = 1; for (let k = 0; k < n; k++) { const i = a + 1 + (r() * (b - a - 1) | 0); g[[P(i, a), P(i, b), P(a, i), P(b, i)][(k + (r() * 4 | 0)) % 4]] = 0; } }
    for (let k = 0; k < 4; k++) { const i = 1 + (r() * 14 | 0); const l = [[P(i, 1), P(i, 2)], [P(i, 13), P(i, 14)], [P(1, i), P(2, i)], [P(13, i), P(14, i)]][k]; if (r() < .5) g[l[r() * 2 | 0]] = 1; }
    for (let k = 0; k < 3; k++) { const i = 5 + (r() * 6 | 0); g[[P(i, 4 + (r() * 2 | 0)), P(4 + (r() * 2 | 0), i), P(i, 10 + (r() * 2 | 0))][k]] = 1; }
    return g;
  },
  // 4. matriz de memória: fileiras de colunas, com paredões
  (r) => {
    const g = cheio(); cava(g, 1, 1, 14, 14);
    for (let y = 2; y < 14; y += 2) for (let x = 2; x < 14; x += 2) if (r() < .85) g[P(x, y)] = 1;
    for (let k = 0; k < 3; k++) { const v = 2 + 2 * (1 + (r() * 5 | 0)), a = r() * 13 | 0; for (let i = 1; i < 15; i++) g[k % 2 ? P(i, v) : P(v, i)] = 1; for (const q of [a, (a + 6) % 14]) g[k % 2 ? P(1 + (q | 1) % 14, v) : P(v, 1 + (q | 1) % 14)] = 0; }
    return g;
  },
  // 5. barramento: corredores longos e paralelos
  (r, n) => {
    const g = cheio(), deita = n % 2, Q = (a, b) => (deita ? P(b, a) : P(a, b));
    for (const y of [1, 4, 7, 10, 13]) for (let x = 1; x < 15; x++) { g[Q(x, y)] = 0; if (y < 14 && r() < .8) g[Q(x, y + 1)] = 0; }
    for (const y of [3, 6, 9, 12]) { const a = 1 + (r() * 6 | 0); g[Q(a, y)] = 0; if (r() < .7) g[Q(9 + (r() * 6 | 0), y)] = 0; }
    for (const y of [1, 4, 7, 10, 13]) if (r() < .6) { const x = 5 + (r() * 5 | 0); g[Q(x, y)] = 1; }
    return g;
  },
  // 6. entrada e saída: cavernas irregulares
  (r) => {
    const g = cheio(); let x = 7, y = 7, livres = 0;
    for (let t = 0; livres < 98 && t < 6000; t++) { if (g[P(x, y)]) { g[P(x, y)] = 0; livres++; } if (r() < .06) { x = 1 + (r() * 14 | 0); y = 1 + (r() * 14 | 0); while (g[P(x, y)]) { x = 1 + (r() * 14 | 0); y = 1 + (r() * 14 | 0); } } const d = r() * 4 | 0; const X = x + [1, 0, -1, 0][d], Y = y + [0, 1, 0, -1][d]; if (X > 0 && Y > 0 && X < 15 && Y < 15) { x = X; y = Y; } }
    return g;
  },
  // 7. vídeo: arenas simétricas, como uma imagem espelhada
  (r) => {
    const g = cheio(); cava(g, 1, 1, 14, 14);
    for (let k = 0; k < 7; k++) { const x = 1 + (r() * 6 | 0), y = 2 + (r() * 12 | 0), v = r() < .5, l = 2 + (r() * 3 | 0); for (let i = 0; i < l; i++) { const a = v ? x : x + i, b = v ? y + i : y; if (a > 7 || b > 13) continue; g[P(a, b)] = 1; g[P(15 - a, b)] = 1; } }
    const h = 5 + (r() * 5 | 0); for (let i = 1; i < 15; i++) g[P(i, h)] = 1; g[P(7, h)] = 0; g[P(8, h)] = r() < .5 ? 0 : 1; if (r() < .5) { g[P(2, h)] = 0; }
    return g;
  },
  // 8. núcleo: labirinto com salas abertas no meio
  (r) => {
    const g = cheio(), pilha = [P(1, 1)]; g[P(1, 1)] = 0;
    while (pilha.length) { const c = pilha.at(-1), x = c & 15, y = c >> 4; const o = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => x + a > 0 && y + b > 0 && x + a < 15 && y + b < 15 && g[P(x + a, y + b)]); if (!o.length) { pilha.pop(); continue; } const [a, b] = o[r() * o.length | 0]; g[P(x + a / 2, y + b / 2)] = 0; g[P(x + a, y + b)] = 0; pilha.push(P(x + a, y + b)); }
    for (let k = 0; k < 3; k++) { const x = 1 + 2 * (r() * 5 | 0), y = 1 + 2 * (r() * 5 | 0); cava(g, x, y, x + 2 + (r() * 2 | 0), y + 2); }
    for (let k = 0; k < 6; k++) { const p = P(2 + (r() * 11 | 0), 2 + (r() * 11 | 0)); g[p] = 0; }
    for (let i = 1; i < 15; i++) if (r() < .35) { g[P(14, i)] = 0; }
    return g;
  },
];
const arena = (r, w) => {
  const g = cheio(); cava(g, 1, 1, 14, 14);
  for (const [x, y] of [[4, 5], [11, 5], [4, 10], [11, 10]]) { g[P(x, y)] = 1; if (w % 3 === 1) g[P(x + (x < 8 ? 1 : -1), y)] = 1; if (w % 3 === 2) g[P(x, y + (y < 8 ? 1 : -1))] = 1; }
  if (w > 3) { g[P(7, 7)] = 1; g[P(8, 8)] = 1; } for (let i = 1; i < 15; i++) g[P(i, 12)] = 1; g[P(3 + (w % 4) * 3, 12)] = 0;
  return g;
};

// ----------------------------------------------------------- buscas
export function distancias(g, ini, bloq = () => false) { const d = new Int16Array(256).fill(-1); d[ini] = 0; const f = [ini]; for (let i = 0; i < f.length; i++) for (const k of DIRS) { const p = f[i] + k; if (d[p] < 0 && !g[p] && !bloq(p)) { d[p] = d[f[i]] + 1; f.push(p); } } return d; }

/** Prova que a fase tem solução. Devolve a ordem dos objetivos (chaves e saída) ou null. */
export function resolver(f) {
  const solido = new Map(f.obj.filter((o) => o[1] >= OBJ.PORTA).map(([p, t]) => [p, t])); let a = false, b = false; const passos = [];
  for (let volta = 0; volta < 4; volta++) {
    const d = distancias(f.g, f.ini, (p) => { const t = solido.get(p); return t === OBJ.SAIDA || t === OBJ.SEGREDO || t === OBJ.PAINEL || (t === OBJ.PORTA_A && !a) || (t === OBJ.PORTA_B && !b); });
    const s = f.obj.find((o) => o[1] === OBJ.SAIDA)[0]; if (DIRS.some((k) => d[s + k] >= 0)) { passos.push(s); return passos; }
    let achou = false; for (const [p, t] of f.obj) { if (t === OBJ.CHAVE_A && !a && d[p] >= 0) { a = achou = true; passos.push(p); } if (t === OBJ.CHAVE_B && !b && d[p] >= 0) { b = achou = true; passos.push(p); } }
    if (!achou) return null;
  }
  return null;
}

function tentar(w, n, semente) {
  const r = rng(semente), chefe = n === 7, idx = w * 8 + n, g = chefe ? arena(r, w) : ARQ[w](r, n);
  for (let i = 0; i < 16; i++) g[P(i, 0)] = g[P(i, 15)] = g[P(0, i)] = g[P(15, i)] = 1;
  // só a maior região livre continua aberta
  let melhor = null; for (let p = 0; p < 256; p++) if (!g[p] && !(melhor && melhor[p] >= 0)) { const d = distancias(g, p); if (!melhor || d.filter((v) => v >= 0).length > melhor.filter((v) => v >= 0).length) melhor = d; }
  for (let p = 0; p < 256; p++) if (melhor[p] < 0) g[p] = 1;
  const livres = [...g.keys()].filter((p) => !g[p]); if (livres.length < 58) return null;
  // entrada: a ponta do caminho mais longo; saída: uma parede vizinha à outra ponta
  const longe = (d) => livres.reduce((a, p) => (d[p] > d[a] ? p : a), livres[0]);
  let ini, fim; if (chefe) { const baixo = livres.filter((p) => p >> 4 >= 13); ini = baixo[r() * baixo.length | 0]; const cima = livres.filter((p) => p >> 4 === 1); fim = cima[r() * cima.length | 0]; } else { fim = longe(distancias(g, livres[r() * livres.length | 0])); ini = longe(distancias(g, fim)); }
  const paredes = DIRS.map((k) => fim + k).filter((p) => g[p]); if (!paredes.length) return null;
  const saida = paredes[r() * paredes.length | 0], obj = [], usado = new Set([ini, fim, saida]);
  const d0 = distancias(g, ini); if (!chefe && d0[fim] < 14) return null;
  const vao = (p) => !g[p] && !usado.has(p) && ((g[p + 1] && g[p - 1] && !g[p + 16] && !g[p - 16]) || (g[p + 16] && g[p - 16] && !g[p + 1] && !g[p - 1]));
  const livreD = (p) => ![...usado].some((u) => u === p);
  // portas com chave: precisam separar a entrada da saída
  const trancas = chefe ? 0 : idx < 2 ? 0 : idx < 12 ? 1 : n % 3 === 0 ? 1 : 2; let bloq = new Set();
  const cortes = livres.filter((p) => vao(p) && d0[p] > 2 && distancias(g, ini, (q) => q === p)[fim] < 0).sort((a, b) => d0[a] - d0[b]);
  if (cortes.length < trancas) return null;
  const esc = trancas === 1 ? [cortes[(cortes.length * (.4 + r() * .6)) | 0] ?? cortes.at(-1)] : trancas === 2 ? [cortes[0 + (r() * cortes.length / 2 | 0)], cortes[(cortes.length / 2 + r() * cortes.length / 2) | 0]] : [];
  if (trancas === 2 && (esc[0] === esc[1] || Math.abs(d0[esc[0]] - d0[esc[1]]) < 3)) return null;
  esc.forEach((p) => { bloq.add(p); usado.add(p); });
  const sorteia = (l, k = 1) => { const o = []; l = l.filter((p) => !usado.has(p)); while (o.length < k && l.length) { const p = l.splice(r() * l.length | 0, 1)[0]; o.push(p); usado.add(p); } return o; };
  for (let k = 0; k < trancas; k++) {
    const d = distancias(g, ini, (p) => esc.slice(k).includes(p)), antes = k ? distancias(g, ini, (p) => esc.slice(k - 1).includes(p)) : null;
    const reg = livres.filter((p) => d[p] > 3 && !usado.has(p) && !(antes && antes[p] >= 0)).sort((a, b) => d[b] - d[a]); if (!reg.length) return null;
    const c = reg[r() * Math.min(4, reg.length) | 0]; usado.add(c); obj.push([c, k ? OBJ.CHAVE_B : OBJ.CHAVE_A], [esc[k], k ? OBJ.PORTA_B : OBJ.PORTA_A]);
  }
  for (const p of livres.filter(vao).sort(() => r() - .5).slice(0, 1 + (idx % 4))) if (!DIRS.some((k) => usado.has(p + k))) { usado.add(p); obj.push([p, OBJ.PORTA]); }
  // passagem secreta: um nicho atrás de uma parede falsa
  if (n % 2 === 1 && !chefe) {
    const nicho = []; for (let p = 17; p < 239; p++) if (g[p] && !usado.has(p) && (p & 15) > 0 && (p & 15) < 15 && DIRS.every((k) => g[p + k])) for (const k of DIRS) { const q = p + 2 * k, m = p + k; if (q > 16 && q < 239 && !g[q] && !usado.has(q) && !usado.has(m) && DIRS.filter((j) => !g[m + j]).length === 1) nicho.push([p, m]); }
    if (nicho.length) { const [p, m] = nicho[r() * nicho.length | 0]; g[p] = 0; g[m] = 0; usado.add(p); usado.add(m); obj.push([m, OBJ.SEGREDO], [p, OBJ.ESPECIAL]); }
  }
  // inimigos longe da entrada; itens espalhados
  const portas = new Set(obj.filter((o) => o[1] >= OBJ.PORTA).map((o) => o[0]));
  const chao = livres.filter((p) => !portas.has(p)); const total = chefe ? 2 + (w >> 1) : Math.min(11, 3 + ((w * 8 + n * 3) >> 3) + (n >> 1));
  if (chefe) { const c = P(7 + (w > 3 ? 1 : 0), w > 3 ? 7 : 6); if (g[c]) return null; usado.add(c); obj.push([c, OBJ.INIMIGO]); }
  sorteia(chao.filter((p) => d0[p] >= 5), total).forEach((p, i) => { const t = chefe ? 1 + (i % 2) : idx === 0 ? 0 : (r() * Math.min(3, 1 + n)) | 0; obj.push([p, OBJ.INIMIGO + t]); });
  sorteia(chao, 2 + (total >> 2) + (chefe ? 2 : 0)).forEach((p) => obj.push([p, OBJ.KIT]));
  sorteia(chao, 2 + (total >> 2) + (chefe ? 2 : 0)).forEach((p) => obj.push([p, OBJ.PILHA]));
  if (n % 2 === 0) sorteia(chao.filter((p) => d0[p] > 3 && d0[p] < 16), 1).forEach((p) => obj.push([p, OBJ.ESPECIAL]));
  obj.push([saida, OBJ.SAIDA]);
  const cand = [...g.keys()].filter((p) => g[p] && !usado.has(p) && (p >> 4) > 0 && (p >> 4) < 15 && (p & 15) > 0 && (p & 15) < 15 && DIRS.some((k) => !g[p + k])).sort(() => r() - .5);
  cand.slice(0, 5).forEach((p) => obj.push([p, OBJ.PAINEL]));
  if (obj.length > 40) return null;
  const f = { mundo: w, setor: n, g, ini, obj, ang: 0, chefe };
  f.ang = [0, 64, 128, 192][[...DIRS.keys()].reduce((a, i) => { const alc = (k) => { let c = 0; for (let p = ini + DIRS[k]; !g[p] && !portas.has(p); p += DIRS[k]) c++; return c; }; return alc(i) > alc(a) ? i : a; }, 0)];
  f.passos = resolver(f); return f.passos ? f : null;
}
export function gerarFases() {
  const fases = [], iguais = new Set();
  for (let w = 0; w < 8; w++) for (let n = 0; n < 8; n++) { let f = null; for (let s = 1; !f && s < 4000; s++) { f = tentar(w, n, 1978 + w * 100003 + n * 7919 + s * 131); if (f && iguais.has(f.g.join(''))) f = null; } if (!f) throw new Error(`sem fase para ${w}-${n}`); iguais.add(f.g.join('')); fases.push(f); }
  return fases;
}
export function codificar(f) { const b = [f.ini, f.ang]; for (let y = 1; y < 15; y++) { let v = 0; for (let x = 0; x < 16; x++) v = (v << 1) | f.g[P(x, y)]; b.push(v >> 8, v & 255); } for (const [p, t] of f.obj) b.push(p, t); b.push(0); return b; }
export const desenhar = (f) => { const l = [...f.g].map((v) => (v ? '#' : '.')); const s = ' abckp*AB+12X?='; for (const [p, t] of f.obj) l[p] = s[t]; l[f.ini] = '@'; return Array.from({ length: 16 }, (_, y) => l.slice(y * 16, y * 16 + 16).join('')); };
if (process.argv[1].endsWith('fases.mjs')) {
  const F = gerarFases(); for (let w = 0; w < 8; w++) { console.log(`\n${w + 1} ${MUNDOS[w]}`); for (const b of [0, 4]) { const d = F.slice(w * 8 + b, w * 8 + b + 4).map(desenhar); for (let y = 0; y < 16; y++) console.log(d.map((l) => l[y]).join('  ')); console.log(); } }
  console.log('bytes', F.reduce((s, f) => s + codificar(f).length, 0), 'máx. objetos', Math.max(...F.map((f) => f.obj.length)));
}
