// =============================================================================
// CURTO-CIRCUITO — arte original dos sprites, desenhada por fórmulas
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Cada desenho é uma função f(x, y): x = 0 no centro a 1 na borda (o outro lado é
// espelhado pelo hardware) e y = 0 no topo a 1 na base. Devolve a cor 0..3:
// 0 transparente, 1 clara, 2 principal, 3 escura.
// =============================================================================
const elipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
const caixa = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
/** Distância de (x, y) ao segmento (a, b)-(c, d). O eixo y vale o dobro de x, pois x é meia largura. */
const reta = (x, y, a, b, c, d) => {
  const X = x, Y = y * 2, B = b * 2, D = d * 2, t = Math.max(0, Math.min(1, ((X - a) * (c - a) + (Y - B) * (D - B)) / ((c - a) ** 2 + (D - B) ** 2)));
  return Math.hypot(X - a - t * (c - a), Y - B - t * (D - B));
};

export const INIMIGOS = {
  // besouro de lata com uma fenda luminosa no lugar dos olhos
  parasita: (x, y) => {
    const c = elipse(x, y, 0, .52, .62, .34);
    if (caixa(x, y, 0, .5, .4, .57) && c < 1) return 1;
    if (c < 1) return c > .8 ? 3 : x < .05 ? 3 : y < .36 ? 1 : 2;
    for (const [a, b, d, e, f] of [[.5, .5, .92, .42, .7], [.5, .62, .95, .7, .96], [.3, .75, .55, .88, 1]]) {
      if (reta(x, y, a, b, d, e) < .06 || reta(x, y, d, e, d - .05, f) < .06) return 3;
    }
    if (reta(x, y, .15, .25, .4, .04) < .05) return 1;
    return 0;
  },
  // descarga elétrica: estrela de pontas tortas com núcleo claro
  faisca: (x, y) => {
    const dx = x, dy = (y - .5) * 2, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const b = .5 + .42 * Math.abs(((a / Math.PI * 4 + 8.25) % 1) * 2 - 1);
    if (r < .2) return 3; if (r < .34) return 1;
    return r < b * .72 ? 2 : r < b ? 1 : 0;
  },
  // verme de anéis em pé, com boca de encaixe
  verme: (x, y) => {
    if (y < .34) { const c = elipse(x, y, 0, .2, .46, .17); if (c < .3) return 3; if (c < 1) return Math.floor(Math.atan2((y - .2) * 2, x) * 5 + 40) % 2 ? 1 : 2; }
    const l = .34 + .26 * y + .05 * Math.cos(y * 44);
    if (y > .3 && x < l) return Math.cos(y * 44) < -.45 ? 3 : x > l * .72 ? 2 : x < .12 ? 1 : 2;
    return 0;
  },
  // sentinela flutuante: câmera esférica com anel e antenas
  sentinela: (x, y) => {
    const c = elipse(x, y, 0, .5, .56, .29);
    const o = elipse(x, y, 0, .48, .28, .14);
    if (o < .22) return 1; if (o < .6) return 3; if (o < 1) return 1;
    if (caixa(x, y, .5, .46, .98, .56)) return y > .53 ? 3 : 2;
    if (c < 1) return c > .84 ? 3 : y < .34 ? 1 : 2;
    if (reta(x, y, 0, .22, 0, .04) < .05 || elipse(x, y, 0, .06, .1, .05) < 1) return 1;
    if (reta(x, y, .25, .74, .42, .94) < .07) return 3;
    return 0;
  },
  // muralha: robô de blocos empilhados, com visor
  muralha: (x, y) => {
    if (caixa(x, y, 0, .02, .4, .24)) return caixa(x, y, 0, .1, .3, .15) ? 1 : y < .05 || x > .36 ? 3 : 2;
    if (caixa(x, y, 0, .26, .78, .72)) {
      const f = Math.floor((y - .26) / .115), u = (x + (f % 2) * .17) % .34, v = (y - .26) % .115;
      return v < .02 || u < .05 ? 3 : v < .045 ? 1 : 2;
    }
    if (caixa(x, y, .82, .3, 1, .8)) return y > .7 ? 1 : x > .95 ? 3 : 2;
    if (caixa(x, y, .14, .74, .5, 1)) return y > .92 ? 3 : x < .2 ? 3 : 2;
    return 0;
  },
  // eco: silhueta de losango oco, feita de linhas de varredura
  eco: (x, y) => {
    const d = x * .95 + Math.abs(y - .45) * 1.9;
    if (d < .16) return 1; if (d < .3) return 3;
    if (d < .85) return Math.floor(y * 32) % 4 === 0 ? 3 : d > .68 ? 1 : 2;
    if (y > .6 && x < .7 && d < 1.25 && Math.floor(x * 9 + .5) % 3 === 0) return 2;
    return 0;
  },
  // chefe: transformador em sobrecarga, com bobinas e grade
  sobrecarga: (x, y) => {
    if (caixa(x, y, 0, .2, .56, .84)) {
      if (caixa(x, y, .1, .3, .44, .4)) return x > .2 && x < .34 ? 1 : 3;
      if (caixa(x, y, 0, .52, .4, .74)) return Math.floor(y * 40) % 3 === 0 ? 1 : 3;
      return y < .23 || x > .52 ? 1 : 2;
    }
    if (x > .6 && caixa(x, y, .6, .26, .94, .78)) return Math.floor(y * 32) % 3 === 0 ? 3 : x < .68 ? 1 : 2;
    if (caixa(x, y, .54, .46, .64, .54)) return 3;
    if (reta(x, y, .3, .2, .46, .02) < .05) return 1;
    if (caixa(x, y, .2, .84, .42, 1)) return 3;
    return 0;
  },
  // chefe final: anel sem fim girando em volta de um núcleo
  laco: (x, y) => {
    const dy = (y - .5) * 2, r = Math.hypot(x, dy), a = Math.atan2(dy, x);
    if (r < .13) return 3; if (r < .3) return 1; if (r < .38) return 3;
    if (r > .5 && r < .98) { const s = Math.floor(a / Math.PI * 7 + r * 3 + 20) % 3; return r > .92 || r < .56 ? 3 : s === 0 ? 1 : 2; }
    if (r >= .38 && r <= .5 && Math.abs(Math.sin(a * 3)) > .85) return 2;
    return 0;
  },
};
export const ITENS = {
  kit: (x, y) => { if (!caixa(x, y, 0, .2, .85, .95)) return caixa(x, y, .2, .08, .4, .2) ? 3 : 0; if (caixa(x, y, 0, .5, .5, .66) || caixa(x, y, 0, .34, .17, .82)) return 2; return x > .76 || y > .89 || y < .25 ? 3 : 1; },
  pilha: (x, y) => { if (caixa(x, y, 0, .05, .25, .16)) return 1; if (!caixa(x, y, 0, .16, .55, .97)) return 0; return x > .46 || y > .92 ? 3 : y < .4 ? 1 : Math.abs(x - (.62 - y) * .8) < .13 ? 1 : 2; },
  cartao: (x, y) => { if (!caixa(x, y, 0, .3, .95, .85)) return 0; if (caixa(x, y, 0, .4, .8, .5)) return 3; if (y > .6 && y < .74 && Math.floor(x * 10) % 2) return 3; return y < .35 || x > .88 ? 1 : 2; },
  escudo: (x, y) => { const l = y < .5 ? .8 : .8 * (1 - (y - .5) * 1.9); if (y < .08 || x > l) return 0; return x > l - .14 || y < .16 ? 1 : x < .12 ? 3 : 2; },
  arma: (x, y) => { if (caixa(x, y, 0, .4, .95, .62)) return y < .46 ? 1 : x > .85 ? 3 : 2; if (caixa(x, y, .3, .62, .5, .9)) return 3; return caixa(x, y, 0, .28, .3, .4) ? 3 : 0; },
};
export const ARMAS = {
  pulsador: (x, y) => { if (caixa(x, y, 0, .18, .16, .5)) return x < .05 ? 1 : 3; if (caixa(x, y, 0, .5, .34, 1)) return y < .56 ? 1 : x > .27 ? 3 : 2; return x < .6 && y > .78 && x > .34 ? 2 : 0; },
  dispersor: (x, y) => { if (caixa(x, y, .08, .2, .34, .6)) return x < .14 || x > .28 ? 3 : 1; if (caixa(x, y, 0, .55, .5, 1)) return y < .62 ? 3 : x < .1 ? 1 : 2; return x < .8 && y > .8 && x >= .5 ? 2 : 0; },
  laser: (x, y) => { if (caixa(x, y, 0, .1, .1, .6)) return 1; if (caixa(x, y, .18, .14, .3, .6)) return Math.floor(y * 16) % 2 ? 3 : 2; if (caixa(x, y, 0, .6, .56, 1)) return y < .66 ? 1 : x > .46 ? 3 : 2; return x < .85 && y > .85 && x >= .56 ? 2 : 0; },
};
export const EXTRAS = {
  tiro: (x, y) => { const r = Math.hypot(x, (y - .5) * 2); return r < .4 ? 1 : r < .75 ? 2 : r < .95 ? 3 : 0; },
  mira: (x, y) => { const X = x * 8, Y = Math.abs(y - .5) * 16; return (X < 1 && Y > 2 && Y < 5) || (Y < 1 && X > 2 && X < 5) ? 1 : 0; },
};

/** Desenha f com `tam` pixels, centrado numa caixa de `caixaPx`; devolve só a metade direita. */
export function amostrar(f, tam, caixaPx) {
  const meia = caixaPx / 2, m = tam / 2, topo = (caixaPx - tam) / 2, img = [];
  for (let y = 0; y < caixaPx; y++) {
    const l = [];
    for (let x = 0; x < meia; x++) {
      const v = [0, 0, 0, 0];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const X = (x + (i + .5) / 3) / m, Y = (y - topo + (j + .5) / 3) / tam;
        v[X > 1 || Y < 0 || Y > 1 ? 0 : f(X, Y)]++;
      }
      l.push(v[0] >= 5 ? 0 : 1 + [v[1] * 1.15, v[2], v[3] * 1.1].reduce((b, q, i, a) => (q > a[b] ? i : b), 0));
    }
    img.push(l);
  }
  return img;
}
/** Converte em tiles 8x16 (pares), coluna por coluna, do centro para a borda. */
export function tiles(img) {
  const out = [];
  for (let c = 0; c < img[0].length; c += 8) for (let l = 0; l < img.length; l += 8) {
    for (let p = 0; p < 2; p++) for (let y = 0; y < 8; y++) { let b = 0; for (let x = 0; x < 8; x++) if (img[l + y][c + x] >> p & 1) b |= 128 >> x; out.push(b); }
  }
  return out;
}
export const TAM = [[64, 64], [48, 48], [32, 32], [24, 32], [16, 16], [10, 16]];
export const TAM_ITEM = [[24, 32], [14, 16]];
export const TILES_INIMIGO = 68, TILES_ITEM = 10;
/** Compacta: para cada 8 bytes, uma máscara dos bytes diferentes de zero e só esses bytes. */
export function compactar(b) {
  const o = []; for (let i = 0; i < b.length; i += 8) { let m = 0; const v = []; for (let j = 0; j < 8; j++) if (b[i + j]) { m |= 128 >> j; v.push(b[i + j]); } o.push(m, ...v); } return o;
}
export const desenhos = (f, tams) => tams.flatMap(([t, c]) => tiles(amostrar(f, t, c)));
