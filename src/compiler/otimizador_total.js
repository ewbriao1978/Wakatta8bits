// =============================================================================
// Wakatta C — Otimizador completo (opcional: #pragma otimizar)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// O gerador de código é simples de propósito: cada operação deixa o resultado em
// A/X, mesmo que ninguém vá usar. Este passo, desligado por padrão (para o painel
// "C → Assembly" continuar didático), remove o que sobra. Três análises clássicas:
//
//  1. NUMERAÇÃO DE VALORES: dentro de um trecho sem desvios, anota que valor cada
//     registrador e cada posição guarda; carregar o que já está lá é inútil.
//  2. VIVACIDADE: de trás para a frente, descobre se um resultado ainda será lido;
//     se não for, a instrução está morta.
//  3. MOLDES: "empilha, calcula, desempilha, soma" vira soma direta, e
//     "Bxx perto / JMP longe / perto:" vira um único desvio invertido.
//
// O Assembly escrito pelo programador em asm("...") nunca é alterado.
// =============================================================================
const A = 1, X = 2, Y = 4, NZ = 8, C = 16, V = 32, T = (n) => 64 << n, TODOS_T = 0xFF << 6, TUDO = 63 | TODOS_T;
const INVERSO = { BEQ: 'BNE', BNE: 'BEQ', BCS: 'BCC', BCC: 'BCS', BMI: 'BPL', BPL: 'BMI', BVS: 'BVC', BVC: 'BVS' };
const DESVIO = { BEQ: NZ, BNE: NZ, BMI: NZ, BPL: NZ, BCS: C, BCC: C, BVS: V, BVC: V };
const REG = { A, X, Y };
const TRANSF = { TAX: ['A', 'X'], TAY: ['A', 'Y'], TXA: ['X', 'A'], TYA: ['Y', 'A'] };

const temp = (op) => { const m = /^__t([0-7])(?:\+(\d))?$/.exec(op); return m ? +m[1] + +(m[2] || 0) : -1; };
const num = (op) => { const m = /^#(?:\$([0-9A-Fa-f]+)|(\d+))$/.exec(op); return m ? (m[1] ? parseInt(m[1], 16) : +m[2]) & 255 : -1; };
/** Operando de leitura sem efeito colateral (nunca um registrador de E/S nem um ponteiro). */
const segura = (op) => /^#/.test(op) || /^\d+,S$/.test(op) || /^_[A-Za-z]\w*(\+\d+)?(,[XY])?$/.test(op) || temp(op) >= 0;

function analisar(texto) {
  const linhas = []; let congelado = false, escopo = '', interna = false;   // rotinas __x do runtime também ficam como estão
  for (const l of texto.split('\n')) {
    if (l.startsWith('; asm (')) congelado = true;
    if (l.startsWith('; fim do asm')) congelado = false;
    const semCom = l.replace(/;.*$/, ''), it = { txt: l, cong: congelado };
    const r = /^\s*([@A-Za-z_]\w*):\s*(.*)$/.exec(semCom); let resto = semCom.trim();
    if (r) { if (r[1][0] !== '@') { escopo = r[1]; if (/^_/.test(escopo)) interna = escopo.startsWith('__'); } it.rot = r[1][0] === '@' ? escopo + r[1] : r[1]; resto = r[2].trim(); }
    it.cong = congelado || interna;
    const m = /^([A-Z]{3})(?:\s+(.*))?$/.exec(resto);
    if (m) { it.m = m[1]; it.op = (m[2] || '').trim(); it.misto = !!r; if (it.op[0] === '@') it.op2 = escopo + it.op; }
    else if (/^\.(BYTE|WORD|ASCIIZ|TEXT|RES|ORG)/i.test(resto)) it.barreira = true;
    linhas.push(it);
  }
  return linhas;
}
/** [usa, define] em máscaras de bits. */
function efeito(i) {
  const { m, op } = i, t = temp(op); let usa = 0, def = 0;
  if (/,X\)?$/.test(op)) usa |= X; if (/,Y$/.test(op)) usa |= Y;
  if (/^\(?\$0?[0-7]\b/.test(op) || (/__t/.test(op) && t < 0)) usa |= TODOS_T;
  const le = t >= 0 ? T(t) : 0;
  switch (m) {
    case 'LDA': return [usa | le, A | NZ]; case 'LDX': return [usa | le, X | NZ]; case 'LDY': return [usa | le, Y | NZ];
    case 'STA': return [usa | A, le]; case 'STX': return [usa | X, le]; case 'STY': return [usa | Y, le]; case 'STZ': return [usa, le];
    case 'TAX': return [A, X | NZ]; case 'TAY': return [A, Y | NZ]; case 'TXA': return [X, A | NZ]; case 'TYA': return [Y, A | NZ];
    case 'TSX': return [0, X | NZ]; case 'TXS': return [X, 0];
    case 'PHA': return [A, 0]; case 'PHX': return [X, 0]; case 'PHY': return [Y, 0]; case 'PHP': return [NZ | C | V, 0];
    case 'PLA': return [0, A | NZ]; case 'PLX': return [0, X | NZ]; case 'PLY': return [0, Y | NZ]; case 'PLP': return [0, NZ | C | V];
    case 'ADC': case 'SBC': return [usa | le | A | C, A | NZ | C | V]; case 'ADD': case 'SUB': return [usa | le | A, A | NZ | C | V];
    case 'AND': case 'ORA': case 'EOR': return [usa | le | A, A | NZ];
    case 'CMP': return [usa | le | A, NZ | C]; case 'CPX': return [usa | le | X, NZ | C]; case 'CPY': return [usa | le | Y, NZ | C];
    case 'BIT': return [usa | le | A, NZ | V];
    case 'INX': case 'DEX': return [X, X | NZ]; case 'INY': case 'DEY': return [Y, Y | NZ];
    case 'INC': case 'DEC': return op === 'A' || !op ? [A, A | NZ] : [usa | le, NZ | le];
    case 'ASL': case 'LSR': return op === 'A' || !op ? [A, A | NZ | C] : [usa | le, NZ | C | le];
    case 'ROL': case 'ROR': return op === 'A' || !op ? [A | C, A | NZ | C] : [usa | le | C, NZ | C | le];
    case 'CLC': case 'SEC': return [0, C];
    case 'JSR': return /^__/.test(op) ? [TUDO, 0] : [0, TUDO];      // função C: parâmetros só na pilha
    case 'RTS': return [A | X, 0];
    case 'JMP': return op[0] === '(' ? [TUDO, 0] : [0, 0];
    case 'NOP': return [0, 0];
  }
  return DESVIO[m] ? [DESVIO[m], 0] : [TUDO, 0];
}
function vivacidade(L) {
  const onde = new Map(); L.forEach((i, k) => { if (i.rot) onde.set(i.rot, k); });
  const ent = new Int32Array(L.length + 1), sai = new Int32Array(L.length + 1); let mudou = true;
  const ef = L.map((i) => (i.m ? efeito(i) : null));
  while (mudou) {
    mudou = false;
    for (let k = L.length - 1; k >= 0; k--) {
      const i = L[k]; let s = ent[k + 1];
      if (i.barreira) s = TUDO;
      if (i.m) {
        const alvo = onde.get(i.op2 || i.op);
        if (i.m === 'JMP') s = alvo === undefined ? TUDO : ent[alvo]; else if (i.m === 'BRA') s = alvo === undefined ? TUDO : ent[alvo];
        else if (DESVIO[i.m]) s |= alvo === undefined ? TUDO : ent[alvo]; else if (i.m === 'RTS') s = 0;
      }
      const e = i.m ? ef[k][0] | (s & ~ef[k][1]) : s;
      if (s !== sai[k] || e !== ent[k]) { sai[k] = s; ent[k] = e; mudou = true; }
    }
  }
  return sai;
}
const PUROS = new Set(['LDA', 'LDX', 'LDY', 'TAX', 'TAY', 'TXA', 'TYA', 'TSX', 'ADC', 'SBC', 'ADD', 'SUB', 'AND', 'ORA', 'EOR', 'CMP', 'CPX', 'CPY', 'BIT', 'INX', 'DEX', 'INY', 'DEY', 'CLC', 'SEC']);
function matar(L) {
  const sai = vivacidade(L); let n = 0;
  const out = L.filter((i, k) => {
    if (!i.m || i.cong || i.misto) return true; const [, def] = efeito(i); if (def & sai[k]) return true;
    const morta = (PUROS.has(i.m) && (!i.op || segura(i.op))) || (/^ST[AXYZ]$/.test(i.m) && temp(i.op) >= 0) || (/^(ASL|LSR|ROL|ROR)$/.test(i.m) && (i.op === 'A' || temp(i.op) >= 0));
    if (morta) n++; return !morta;
  });
  return [out, n];
}
function numerar(L) {
  const sai = vivacidade(L), out = []; let n = 0, prox = 1, reg, mem, nz, prof;
  const novo = () => 'v' + prox++;
  const zera = () => { reg = { A: novo(), X: novo(), Y: novo() }; mem = new Map(); nz = null; prof = 0; }; zera();
  const chave = (op) => { if (temp(op) >= 0) return 't' + temp(op); let m = /^(\d+),S$/.exec(op); if (m) return 's' + (+m[1] - prof); return /^_[A-Za-z]\w*(\+\d+)?$/.test(op) ? op.replace(/\+0$/, '') : null; };
  const ler = (op) => { const k = num(op); if (k >= 0) return '#' + k; if (op[0] === '#') return op; const c = chave(op); if (!c) return novo(); if (!mem.has(c)) mem.set(c, novo()); return mem.get(c); };
  const troca = (i, m, op = '') => ({ ...i, m, op, txt: '        ' + m + (op ? ' ' + op : '') });
  for (let k = 0; k < L.length; k++) {
    let i = L[k];
    if (i.rot || i.cong || i.barreira || i.misto) { zera(); out.push(i); continue; }
    if (!i.m) { out.push(i); continue; }
    const livreNZ = !(sai[k] & NZ);
    if (i.m === 'AND' && num(i.op) === 0) i = troca(i, 'LDA', '#0');
    if (/^(AND|ORA|EOR)$/.test(i.m)) {
      const a = reg.A, b = segura(i.op) && !/,[XY]$/.test(i.op) ? ler(i.op) : novo();
      if (a[0] === '#' && b[0] === '#' && /^#\d+$/.test(a + '') && /^#\d+$/.test(b + '')) { const p = +a.slice(1), q = +b.slice(1); i = troca(i, 'LDA', '#' + (i.m === 'AND' ? p & q : i.m === 'ORA' ? p | q : p ^ q)); }
      else if (i.m !== 'AND' && b === '#0' && (livreNZ || nz === a)) { n++; continue; }
      else if (i.m === 'ORA' && a === '#0' && b[0] !== '#' && segura(i.op) && !/,[XY]$/.test(i.op)) i = troca(i, 'LDA', i.op);
    }
    const carga = /^LD([AXY])$/.exec(i.m), tr = TRANSF[i.m];
    if (carga || tr) {
      const d = carga ? carga[1] : tr[1], v = carga ? (segura(i.op) && !/,[XY]$/.test(i.op) ? ler(i.op) : novo()) : reg[tr[0]];
      if (reg[d] === v && (livreNZ || nz === v)) { n++; continue; }
      if (carga && d === 'A' && i.op[0] !== '(') { if (reg.X === v) i = troca(i, 'TXA'); else if (reg.Y === v) i = troca(i, 'TYA'); }
      else if (carga && d !== 'A' && reg.A === v) i = troca(i, d === 'X' ? 'TAX' : 'TAY');
      reg[d] = v; nz = v; out.push(i); continue;
    }
    const grava = /^ST([AXY])$/.exec(i.m);
    if (grava) {
      const c = chave(i.op);
      if (c) { if (mem.get(c) === reg[grava[1]]) { n++; continue; } mem.set(c, reg[grava[1]]); }
      else if (!/^\$60/.test(i.op)) for (const q of [...mem.keys()]) if (q[0] !== 't') mem.delete(q);
      out.push(i); continue;
    }
    out.push(i);
    if (/^PH[AXY]$/.test(i.m)) { prof++; mem.set('s' + (1 - prof), reg[i.m[2]]); continue; }
    if (/^PL[AXY]$/.test(i.m)) { const c = 's' + (1 - prof), v = mem.get(c) || novo(); mem.delete(c); prof--; reg[i.m[2]] = v; nz = v; continue; }
    if (i.m === 'JSR' || i.m === 'TXS' || i.m === 'JMP' || i.m === 'RTS' || i.m === 'BRA') { zera(); continue; }
    if (DESVIO[i.m]) continue;
    const [, def] = efeito(i);
    for (const r of 'AXY') if (def & REG[r]) reg[r] = novo();
    if (/^(INC|DEC|ASL|LSR|ROL|ROR)$/.test(i.m) && i.op && i.op !== 'A') { const c = chave(i.op); if (c) mem.delete(c); else for (const q of [...mem.keys()]) if (q[0] !== 't') mem.delete(q); }
    if (def & NZ) { nz = null; if (/^(AND|ORA|EOR|ADC|SBC|ADD|SUB)$/.test(i.m) || (/^(ASL|LSR|ROL|ROR)$/.test(i.m) && (!i.op || i.op === 'A'))) nz = reg.A; else if (i.m[2] === 'X' && i.m !== 'CPX') nz = reg.X; else if (i.m[2] === 'Y' && i.m !== 'CPY') nz = reg.Y; }
  }
  return [out, n];
}
/** Moldes de soma e subtração com operando direito simples, ou esquerdo constante. */
function moldes(L) {
  let n = 0; const out = []; const livre = (i) => i && i.m && !i.cong && !i.rot;
  const novoI = (m, op = '') => ({ m, op, txt: '        ' + m + (op ? ' ' + op : ''), cong: false });
  const util = (k) => { while (k < L.length && !L[k].m && !L[k].rot && !L[k].barreira) k++; return k; };
  for (let k = 0; k < L.length; k++) {
    const a = L[k], kb = util(k + 1), b = L[kb];
    if (livre(a) && livre(b) && a.m === 'PHX' && b.m === 'PHA') {
      // corre pelo cálculo do lado direito, sem pilha nem desvios
      const corpo = []; let q = util(kb + 1);
      while (livre(L[q]) && !/^(PH.|PL.|TSX|TXS|JSR|JMP|RTS|B..|WAI|HLT)$/.test(L[q].m) && !(L[q].m === 'STA' && L[q].op === '__t0')) { corpo.push(L[q]); q = util(q + 1); }
      const fim = []; let z = q; for (let j = 0; j < 7 && livre(L[z]); j++) { fim.push(L[z]); if (j < 6) z = util(z + 1); }
      const s = fim.map((i) => i.m + ' ' + i.op).join('|');
      const f = /^STA __t0\|STX __t1\|PLA \|(CLC|SEC) \|(ADC|SBC) __t0\|TAY \|PLA $/.exec(s); const alto = f && L[util(z + 1)];
      if (f && livre(alto) && alto.m === f[2] && alto.op === '__t1' && corpo.length) {
        const ok = corpo.every((i) => !/^\(?1,S|^2,S/.test(i.op)); const desce = (op) => op.replace(/^(\d+),S$/, (_, v) => `${v - 2},S`);
        // lado direito = só cargas: opera direto na memória
        let lo = null, hi = null, reg = {}, simples = ok;
        for (const i of corpo) { const op = desce(i.op); if (i.m === 'LDA' && segura(i.op) && !/,[XY]$/.test(i.op)) reg.A = op; else if (i.m === 'LDX' && segura(i.op) && !/,[XY]$/.test(i.op)) reg.X = op; else if (i.m === 'TAX' && reg.A) reg.X = reg.A; else if (i.m === 'TXA' && reg.X) reg.A = reg.X; else { simples = false; break; } }
        lo = reg.A; hi = reg.X;
        if (simples && lo && hi && temp(lo) < 0 && temp(hi) < 0) {
          out.push(novoI(f[1]), novoI(f[2], lo), novoI('TAY'), novoI('TXA'), novoI(f[2], hi)); k = util(z + 1); n++; continue;
        }
        // lado esquerdo constante e soma: a ordem não importa
        const ant = []; let p = out.length - 1; while (p >= 0 && ant.length < 2) { if (out[p].rot || out[p].barreira || out[p].cong) break; if (out[p].m) ant.push(p); p--; }
        if (ok && f[2] === 'ADC' && ant.length === 2 && out[ant[0]].m === 'LDX' && out[ant[1]].m === 'LDA' && out[ant[0]].op[0] === '#' && out[ant[1]].op[0] === '#') {
          const eh = out[ant[0]].op, el = out[ant[1]].op; out.splice(ant[0], 1); out.splice(ant[1], 1);
          for (const i of corpo) out.push(novoI(i.m, desce(i.op)));
          out.push(novoI('CLC'), novoI('ADC', el), novoI('TAY'), novoI('TXA'), novoI('ADC', eh)); k = util(z + 1); n++; continue;
        }
      }
    }
    out.push(a);
  }
  return [out, n];
}
const tamanho = (i) => { if (!i.m) return i.barreira ? 400 : 0; if (!i.op || i.op === 'A') return 1; if (/^#|,S$|^\(__|^__t|^__ptr|^\(\$/.test(i.op) || DESVIO[i.m] || i.m === 'BRA') return 2; return 3; };
function encurtar(L) {
  let n = 0; const pos = new Map(), ini = []; let p = 0; L.forEach((i, k) => { ini.push(p); if (i.rot) pos.set(i.rot, p); p += tamanho(i); });
  const out = [], util = (k) => { while (k < L.length && !L[k].m && !L[k].rot && !L[k].barreira) k++; return k; };
  for (let k = 0; k < L.length; k++) {
    const a = L[k], j = util(k + 1), b = L[j], r = b && L[util(j + 1)];
    if (a.m && !a.cong && !a.misto && INVERSO[a.m] && b && b.m === 'JMP' && !b.cong && !b.rot && r && r.rot === a.op && !r.m) {
      const d = pos.get(b.op); if (d !== undefined && Math.abs(d - ini[k]) < 118) { out.push({ ...a, m: INVERSO[a.m], op: b.op, txt: `        ${INVERSO[a.m]} ${b.op}` }); k = j; n++; continue; }
    }
    if (a.m === 'JMP' && !a.cong && !a.misto && !a.rot) { const d = pos.get(a.op); if (d !== undefined && Math.abs(d - ini[k]) < 118) { out.push({ ...a, m: 'BRA', txt: '        BRA ' + a.op }); n++; continue; } }
    out.push(a);
  }
  return [out, n];
}
/** Rótulos L123 que ninguém usa separam trechos à toa. */
function limparRotulos(L) { const usados = new Set(); for (const i of L) for (const m of (i.txt.replace(/;.*$/, '')).matchAll(/\bL\d+\b(?!:)/g)) usados.add(m[0]); return L.filter((i) => !(i.rot && /^L\d+$/.test(i.rot) && !i.m && !usados.has(i.rot))); }

export function otimizarTudo(asm) {
  let L = analisar(asm), total = 0;
  for (let volta = 0; volta < 12; volta++) { let s = 0; for (const f of [moldes, numerar, matar]) { const [o, n] = f(L); L = o; s += n; } L = limparRotulos(L); total += s; if (!s) break; }
  for (let v = 0; v < 3; v++) { const [o, n] = encurtar(L); L = limparRotulos(o); total += n; if (!n) break; }
  return L.map((i) => i.txt).join('\n') + `\n; otimizador completo: ${total} mudança(s)`;
}
