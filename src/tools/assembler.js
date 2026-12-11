// =============================================================================
// Wakatta8bits — Assembler (Wakatta Assembly → código de máquina)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Duas passagens sobre a MESMA representação de cada linha (corrige A-01/A-10):
//   1ª passagem: analisa as linhas, define rótulos e decide modo/tamanho;
//   2ª passagem: avalia expressões e emite bytes pela tabela única da ISA.
//
// Sintaxe resumida:
//   rotulo:            define rótulo (sensível a maiúsculas)
//   @laco:             rótulo local (válido até o próximo rótulo global)
//   NOME = expr        constante (também: .EQU NOME, expr)
//   LDA #<tabela+1     operandos com expressões: + - * / % & | ^ << >> ~ < > ( )
//   ; ou //            comentário
// Diretivas: .ORG .BYTE .WORD .TEXT .ASCIIZ .RES .ALIGN .EQU .LINE
// Literais: 42  $2A  0x2A  %101010  0b101010  'A'   ("textos" em .BYTE/.TEXT)
// =============================================================================
import { MODES, ENCODE, MNEMONICOS, APELIDOS, REG, hex } from '../core/isa.js';

export class ErroMontagem extends Error {
  constructor(erros) {
    super(erros.map(e => `Linha ${e.linha}, coluna ${e.coluna}: ${e.msg}`).join('\n'));
    this.name = 'ErroMontagem';
    this.erros = erros;
  }
}

// ------------------------------------------------------------------ lexer
const RE_TOKEN = /\s*(?:(\$[0-9A-Fa-f]+|0[xX][0-9A-Fa-f]+|%[01]+|0[bB][01]+|\d+)|('(?:\\.|[^'\\])')|("(?:\\.|[^"\\])*")|([A-Za-z_.@][\w.@]*)|(<<|>>|[-+*/%&|^~<>()#,:=\[\]]))/y;

function escapar(s) {
  return s.replace(/\\(n|t|0|\\|"|')/g, (_, c) => ({ n: '\n', t: '\t', 0: '\0', '\\': '\\', '"': '"', "'": "'" })[c]);
}

/** Divide uma linha em tokens; retorna {tokens, erro}. Comentários são removidos aqui. */
function tokenizar(linha) {
  const tokens = [];
  let p = 0;
  while (p < linha.length) {
    const resto = linha.slice(p);
    if (/^\s*$/.test(resto)) break;
    if (/^\s*(;|\/\/)/.test(resto)) break;
    RE_TOKEN.lastIndex = p;
    const m = RE_TOKEN.exec(linha);
    if (!m) {
      const col = p + resto.search(/\S/) + 1;
      return { tokens, erro: { coluna: col, msg: `Caractere inesperado: "${linha[col - 1]}"` } };
    }
    const col = m.index + m[0].search(/\S/) + 1;
    if (m[1] !== undefined) {
      let t = m[1], v;
      if (t[0] === '$') v = parseInt(t.slice(1), 16);
      else if (t[0] === '%') v = parseInt(t.slice(1), 2);
      else if (/^0[xX]/.test(t)) v = parseInt(t.slice(2), 16);
      else if (/^0[bB]/.test(t)) v = parseInt(t.slice(2), 2);
      else v = parseInt(t, 10);
      tokens.push({ k: 'num', v, col, txt: t });
    } else if (m[2] !== undefined) tokens.push({ k: 'num', v: escapar(m[2].slice(1, -1)).charCodeAt(0), col, txt: m[2] });
    else if (m[3] !== undefined) tokens.push({ k: 'str', v: escapar(m[3].slice(1, -1)), col });
    else if (m[4] !== undefined) tokens.push({ k: 'id', v: m[4], col });
    else tokens.push({ k: 'op', v: m[5], col });
    p = RE_TOKEN.lastIndex;
  }
  return { tokens };
}

// ------------------------------------------------------------------ expressões
class Indefinido extends Error { constructor(nome) { super(nome); this.nome = nome; } }

/**
 * Avaliador de expressões por descida recursiva.
 * prioridade (menor → maior): |  ^  &  << >>  + -  * / %  unários (- ~ < >)
 */
function avaliar(tokens, inicio, fim, ctx) {
  let p = inicio;
  const ver = () => (p < fim ? tokens[p] : null);
  const ehOp = (v) => { const t = ver(); return t && t.k === 'op' && t.v === v; };
  const erro = (msg, t = ver()) => { const e = new Error(msg); e.coluna = t ? t.col : (tokens[fim - 1]?.col ?? 1); throw e; };

  function primario() {
    const t = ver();
    if (!t) erro('Expressão incompleta.');
    if (t.k === 'num') { p++; return t.v; }
    if (t.k === 'id') { p++; return ctx.simbolo(t.v, t); }
    if (t.k === 'op') {
      if (t.v === '(' || t.v === '[') {
        p++; const v = ou(); const fecha = t.v === '(' ? ')' : ']';
        if (!ehOp(fecha)) erro(`Esperado "${fecha}".`);
        p++; return v;
      }
      if (t.v === '-') { p++; return -primario(); }
      if (t.v === '+') { p++; return primario(); }
      if (t.v === '~') { p++; return ~primario() & 0xFFFF; }
      if (t.v === '<') { p++; return primario() & 0xFF; }          // byte baixo
      if (t.v === '>') { p++; return (primario() >> 8) & 0xFF; }   // byte alto
      if (t.v === '*') { p++; return ctx.pc; }                     // endereço atual
    }
    if (t.k === 'str' && t.v.length === 1) { p++; return t.v.charCodeAt(0); }
    erro(`Operando inesperado: "${t.v}"`);
  }
  function mult() {
    let v = primario();
    while (ehOp('*') || ehOp('/') || ehOp('%')) {
      const o = tokens[p++].v, d = primario();
      if (o !== '*' && d === 0) erro('Divisão por zero na expressão.');
      v = o === '*' ? v * d : o === '/' ? Math.trunc(v / d) : v % d;
    }
    return v;
  }
  function soma() { let v = mult(); while (ehOp('+') || ehOp('-')) { const o = tokens[p++].v; const d = mult(); v = o === '+' ? v + d : v - d; } return v; }
  function desloc() { let v = soma(); while (ehOp('<<') || ehOp('>>')) { const o = tokens[p++].v; const d = soma(); v = o === '<<' ? v << d : v >> d; } return v; }
  function e_() { let v = desloc(); while (ehOp('&')) { p++; v &= desloc(); } return v; }
  function xou() { let v = e_(); while (ehOp('^')) { p++; v ^= e_(); } return v; }
  function ou() { let v = xou(); while (ehOp('|')) { p++; v |= xou(); } return v; }

  const v = ou();
  if (p !== fim) erro(`Símbolo inesperado na expressão: "${tokens[p].v}"`, tokens[p]);
  return v;
}

// ------------------------------------------------------------------ montagem
const RAMIFICACOES = new Set(['BEQ', 'BNE', 'BCS', 'BCC', 'BMI', 'BPL', 'BVS', 'BVC', 'BRA']);

/**
 * Monta um programa.
 * @param {string} fonte
 * @param {object} [op] { origem=$8000, predefinidos=REG }
 * @returns {{segments, symbols, lineMap, cLineMap, listing, entry, size}}
 * @throws {ErroMontagem} com a lista de todos os erros encontrados
 */
export function montar(fonte, op = {}) {
  const origem = op.origem ?? 0x8000;
  const predef = op.predefinidos ?? REG;
  const linhas = fonte.split(/\r?\n/);
  const erros = [];
  const simbolos = Object.create(null);       // definidos pelo programa
  const stmts = [];

  const registrarErro = (linha, coluna, msg) => erros.push({ linha, coluna: coluna || 1, msg });

  // ---------------- análise (uma única vez por linha)
  let escopo = '';
  linhas.forEach((texto, i) => {
    const nl = i + 1;
    const { tokens, erro } = tokenizar(texto);
    if (erro) { registrarErro(nl, erro.coluna, erro.msg); return; }
    let t = tokens, k = 0;
    const st = { linha: nl, texto, rotulos: [] };
    // rótulos "nome:"
    while (k + 1 < t.length && t[k].k === 'id' && t[k + 1].k === 'op' && t[k + 1].v === ':') {
      let nome = t[k].v;
      if (nome[0] === '@') nome = escopo + nome; else escopo = nome;
      st.rotulos.push({ nome, col: t[k].col });
      k += 2;
    }
    st.escopo = escopo;
    t = t.slice(k);
    if (!t.length) { stmts.push(st); return; }
    // constante "NOME = expr"
    if (t.length >= 2 && t[0].k === 'id' && t[1].k === 'op' && t[1].v === '=') {
      st.tipo = 'const'; st.nome = t[0].v; st.col = t[0].col; st.expr = t.slice(2);
      if (!st.expr.length) registrarErro(nl, t[1].col, 'Falta o valor da constante.');
      stmts.push(st); return;
    }
    const cab = t[0];
    if (cab.k !== 'id') { registrarErro(nl, cab.col, `Esperada instrução ou diretiva, encontrado "${cab.v}".`); return; }
    if (cab.v[0] === '.') {
      st.tipo = 'dir'; st.dir = cab.v.toUpperCase(); st.col = cab.col; st.args = t.slice(1);
      stmts.push(st); return;
    }
    let mn = cab.v.toUpperCase();
    if (APELIDOS[mn]) mn = APELIDOS[mn];
    if (!MNEMONICOS[mn]) { registrarErro(nl, cab.col, `Instrução desconhecida: "${cab.v}".`); return; }
    st.tipo = 'ins'; st.mn = mn; st.col = cab.col; st.ops = t.slice(1);
    stmts.push(st);
  });

  // ---------------- tabela de símbolos e resolução
  const procurar = (nome, escopoAtual) => {
    const n = nome[0] === '@' ? escopoAtual + nome : nome;
    if (n in simbolos) return simbolos[n];
    if (nome in predef) return predef[nome];
    return undefined;
  };
  const ctxDe = (st, pc, estrito) => ({
    pc,
    simbolo(nome, tok) {
      const v = procurar(nome, st.escopo);
      if (v === undefined) {
        if (!estrito) throw new Indefinido(nome);
        const e = new Error(`Rótulo ou constante não definido: "${nome}".`); e.coluna = tok.col; throw e;
      }
      return v;
    },
  });
  const tentar = (toks, st, pc) => {         // 1ª passagem: undefined se houver referência futura
    try { return avaliar(toks, 0, toks.length, ctxDe(st, pc, false)); }
    catch (e) { if (e instanceof Indefinido) return undefined; throw e; }
  };
  const valor = (toks, st, pc) => avaliar(toks, 0, toks.length, ctxDe(st, pc, true));

  /** Separa a lista de argumentos por vírgulas de nível 0. */
  function separar(toks) {
    const partes = []; let atual = [], prof = 0;
    for (const t of toks) {
      if (t.k === 'op' && (t.v === '(' || t.v === '[')) prof++;
      if (t.k === 'op' && (t.v === ')' || t.v === ']')) prof--;
      if (t.k === 'op' && t.v === ',' && prof === 0) { partes.push(atual); atual = []; } else atual.push(t);
    }
    if (atual.length || partes.length) partes.push(atual);
    return partes;
  }

  /** Classifica o operando: {modo, expr} (modo ainda pode ser 'mem' = zp ou abs). */
  function classificar(st) {
    const o = st.ops, ins = MNEMONICOS[st.mn], tem = m => ins.modes.includes(m);
    const fimEh = (a, b) => o.length >= 2 && o[o.length - 2].k === 'op' && o[o.length - 2].v === a &&
      o[o.length - 1].k === 'id' && o[o.length - 1].v.toUpperCase() === b;
    if (!o.length) {
      if (tem('imp')) return { modo: 'imp' };
      if (tem('acc')) return { modo: 'acc' };
      throw Object.assign(new Error(`${st.mn} exige operando.`), { coluna: st.col });
    }
    if (o.length === 1 && o[0].k === 'id' && o[0].v.toUpperCase() === 'A' && tem('acc')) return { modo: 'acc' };
    if (RAMIFICACOES.has(st.mn)) return { modo: 'rel', expr: o };
    if (o[0].k === 'op' && o[0].v === '#') return { modo: 'imm', expr: o.slice(1) };
    if (o[0].k === 'op' && o[0].v === '(') {
      // (expr,X)  (expr),Y  (expr)
      const ult = o[o.length - 1];
      if (ult.k === 'op' && ult.v === ')' && o.length >= 5 && o[o.length - 3].v === ',' && o[o.length - 2].k === 'id' && o[o.length - 2].v.toUpperCase() === 'X')
        return { modo: 'izx', expr: o.slice(1, -3) };
      if (fimEh(',', 'Y') && o[o.length - 3].k === 'op' && o[o.length - 3].v === ')')
        return { modo: 'izy', expr: o.slice(1, -3) };
      if (ult.k === 'op' && ult.v === ')' && parentesesExterno(o)) return { modo: 'ind', expr: o.slice(1, -1) };
    }
    if (fimEh(',', 'X')) return { modo: 'mx', expr: o.slice(0, -2) };
    if (fimEh(',', 'Y')) return { modo: 'my', expr: o.slice(0, -2) };
    if (fimEh(',', 'S')) return { modo: 'sr', expr: o.slice(0, -2) };
    return { modo: 'mem', expr: o };
  }
  function parentesesExterno(o) {
    let prof = 0;
    for (let i = 0; i < o.length; i++) {
      if (o[i].k === 'op' && o[i].v === '(') prof++;
      if (o[i].k === 'op' && o[i].v === ')') { prof--; if (prof === 0 && i !== o.length - 1) return false; }
    }
    return true;
  }

  // ---------------- 1ª passagem
  let pc = origem;
  for (const st of stmts) {
    st.pc = pc;
    for (const r of st.rotulos) {
      if (r.nome in simbolos) registrarErro(st.linha, r.col, `Rótulo duplicado: "${r.nome}".`);
      else simbolos[r.nome] = pc;
    }
    try {
      if (st.tipo === 'const') {
        if (st.nome in simbolos) registrarErro(st.linha, st.col, `Constante duplicada: "${st.nome}".`);
        const v = tentar(st.expr, st, pc);
        if (v === undefined) registrarErro(st.linha, st.col, `A constante "${st.nome}" usa símbolo ainda não definido (defina antes de usar).`);
        else simbolos[st.nome] = v;
      } else if (st.tipo === 'dir') {
        pc = primeiraPassagemDiretiva(st, pc);
      } else if (st.tipo === 'ins') {
        const c = classificar(st), ins = MNEMONICOS[st.mn], tem = m => ins.modes.includes(m);
        let modo = c.modo;
        if (modo === 'mem' || modo === 'mx' || modo === 'my') {
          const v = tentar(c.expr, st, pc);
          const zp = modo === 'mem' ? 'zp' : modo === 'mx' ? 'zpx' : 'zpy';
          const ab = modo === 'mem' ? 'abs' : modo === 'mx' ? 'absx' : 'absy';
          modo = (v !== undefined && v >= 0 && v <= 0xFF && tem(zp)) ? zp : (tem(ab) ? ab : zp);
        }
        if (!tem(modo)) {
          registrarErro(st.linha, st.col, `${st.mn} não aceita o modo ${MODES[modo]?.nome ?? modo} (${MODES[modo]?.sintaxe ?? ''}). Modos válidos: ${ins.modes.map(m => MODES[m].sintaxe || '(nenhum)').join('  ')}.`);
          st.tipo = 'ignorar';
        } else {
          st.modo = modo; st.expr = c.expr; pc += MODES[modo].size;
        }
      }
    } catch (e) {
      registrarErro(st.linha, e.coluna, e.message);
      st.tipo = 'ignorar';
    }
    if (pc > 0x10000) { registrarErro(st.linha, 1, 'O programa ultrapassou o fim da memória ($FFFF).'); break; }
  }

  function primeiraPassagemDiretiva(st, pc) {
    const a = separar(st.args);
    switch (st.dir) {
      case '.ORG': {
        const v = tentar(st.args, st, pc);
        if (v === undefined) throw Object.assign(new Error('.ORG não pode usar símbolo definido depois.'), { coluna: st.col });
        if (v < 0 || v > 0xFFFF) throw Object.assign(new Error('.ORG fora de $0000–$FFFF.'), { coluna: st.col });
        for (const r of st.rotulos) simbolos[r.nome] = v;
        st.org = v; return v;
      }
      case '.BYTE': case '.TEXT': case '.ASCIIZ': {
        let n = 0;
        for (const parte of a) n += (parte.length === 1 && parte[0].k === 'str') ? parte[0].v.length : 1;
        if (st.dir === '.ASCIIZ') n++;
        return pc + n;
      }
      case '.WORD': return pc + 2 * a.length;
      case '.RES': {
        const v = tentar(a[0] || [], st, pc);
        if (v === undefined || v < 0) throw Object.assign(new Error('.RES exige quantidade conhecida e não negativa.'), { coluna: st.col });
        st.n = v; return pc + v;
      }
      case '.ALIGN': {
        const v = tentar(st.args, st, pc);
        if (!v || v < 1) throw Object.assign(new Error('.ALIGN exige valor positivo.'), { coluna: st.col });
        st.n = (v - (pc % v)) % v; return pc + st.n;
      }
      case '.EQU': {
        if (a.length !== 2 || a[0].length !== 1 || a[0][0].k !== 'id') throw Object.assign(new Error('Uso: .EQU NOME, expressão'), { coluna: st.col });
        const v = tentar(a[1], st, pc);
        if (v === undefined) throw Object.assign(new Error('.EQU usa símbolo ainda não definido.'), { coluna: st.col });
        simbolos[a[0][0].v] = v; return pc;
      }
      case '.LINE': return pc;
      default: throw Object.assign(new Error(`Diretiva desconhecida: ${st.dir}.`), { coluna: st.col });
    }
  }

  // ---------------- 2ª passagem
  const segmentos = [];
  let seg = null;
  const lineMap = Object.create(null), cLineMap = Object.create(null), listing = [];
  let linhaC = 0;
  const novoSegmento = (o) => { seg = { origin: o, bytes: [] }; segmentos.push(seg); };
  novoSegmento(origem);

  for (const st of stmts) {
    const bytes = [];
    const emit = (v) => bytes.push(v & 0xFF);
    try {
      if (st.tipo === 'dir') {
        const a = separar(st.args);
        switch (st.dir) {
          case '.ORG': if (seg.bytes.length) novoSegmento(st.org); else seg.origin = st.org; break;
          case '.BYTE': case '.TEXT': case '.ASCIIZ':
            for (const parte of a) {
              if (parte.length === 1 && parte[0].k === 'str') { for (const ch of parte[0].v) emit(ch.charCodeAt(0)); continue; }
              const v = valor(parte, st, st.pc + bytes.length);
              if (v < -128 || v > 255) throw Object.assign(new Error(`Valor ${v} não cabe em um byte (−128..255).`), { coluna: parte[0]?.col });
              emit(v);
            }
            if (st.dir === '.ASCIIZ') emit(0);
            break;
          case '.WORD':
            for (const parte of a) {
              const v = valor(parte, st, st.pc + bytes.length);
              if (v < -32768 || v > 0xFFFF) throw Object.assign(new Error(`Valor ${v} não cabe em 16 bits.`), { coluna: parte[0]?.col });
              emit(v); emit(v >> 8);
            }
            break;
          case '.RES': { const f = a[1] ? valor(a[1], st, st.pc) : 0; for (let i = 0; i < st.n; i++) emit(f); break; }
          case '.ALIGN': for (let i = 0; i < st.n; i++) emit(0); break;
          case '.LINE': linhaC = st.args.length ? valor(st.args, st, st.pc) : 0; break;
        }
      } else if (st.tipo === 'ins') {
        emit(ENCODE[st.mn + ' ' + st.modo]);
        const md = st.modo;
        if (md === 'imm') {
          const v = valor(st.expr, st, st.pc);
          if (v < -128 || v > 255) throw Object.assign(new Error(`Imediato ${v} fora de −128..255. Use #<valor ou #>valor para bytes de 16 bits.`), { coluna: st.expr[0]?.col });
          emit(v);
        } else if (md === 'rel') {
          const alvo = valor(st.expr, st, st.pc), d = alvo - (st.pc + 2);
          if (d < -128 || d > 127) throw Object.assign(new Error(`Desvio para $${hex(alvo, 4)} fora do alcance (${d} bytes; limite −128..127). Use JMP.`), { coluna: st.expr[0]?.col });
          emit(d);
        } else if (MODES[md].size === 2 && md !== 'imp') {
          const v = valor(st.expr, st, st.pc);
          if (v < 0 || v > 255) throw Object.assign(new Error(`Endereço ${v < 0 ? v : '$' + hex(v, 4)} não cabe na página zero (modo ${MODES[md].sintaxe}).`), { coluna: st.expr[0]?.col });
          emit(v);
        } else if (MODES[md].size === 3) {
          const v = valor(st.expr, st, st.pc);
          if (v < 0 || v > 0xFFFF) throw Object.assign(new Error(`Endereço ${v} fora de $0000–$FFFF.`), { coluna: st.expr[0]?.col });
          emit(v); emit(v >> 8);
        }
        lineMap[st.pc] = st.linha;
        if (linhaC) cLineMap[st.pc] = linhaC;
      }
    } catch (e) {
      registrarErro(st.linha, e.coluna, e.message);
    }
    if (st.tipo === 'ins' || st.tipo === 'dir') {
      if (bytes.length) {
        // garante continuidade do segmento atual
        if (seg.origin + seg.bytes.length !== st.pc) novoSegmento(st.pc);
        seg.bytes.push(...bytes);
      }
      listing.push({ linha: st.linha, pc: st.pc, bytes, texto: st.texto });
    } else listing.push({ linha: st.linha, pc: st.pc, bytes: [], texto: st.texto });
  }

  const segments = segmentos.filter(s => s.bytes.length).map(s => ({ origin: s.origin, bytes: Uint8Array.from(s.bytes) }));
  // sobreposição de segmentos
  const ord = [...segments].sort((x, y) => x.origin - y.origin);
  for (let i = 1; i < ord.length; i++) {
    const a = ord[i - 1];
    if (a.origin + a.bytes.length > ord[i].origin) registrarErro(1, 1, `Segmentos sobrepostos: $${hex(a.origin, 4)}–$${hex(a.origin + a.bytes.length - 1, 4)} e $${hex(ord[i].origin, 4)}.`);
  }
  if (erros.length) throw new ErroMontagem(erros.sort((x, y) => x.linha - y.linha));

  const size = segments.reduce((s, x) => s + x.bytes.length, 0);
  const entry = simbolos.inicio ?? simbolos.__start ?? (segments.find(s => s.origin >= 0x8000)?.origin ?? origem);
  return { segments, symbols: { ...simbolos }, lineMap, cLineMap, listing, entry, size };
}

/** Texto da listagem: endereço, bytes e fonte. */
export function formatarListagem(listing) {
  return listing.map(l => {
    const b = l.bytes.slice(0, 6).map(x => hex(x)).join(' ') + (l.bytes.length > 6 ? ' …' : '');
    return `${String(l.linha).padStart(4)}  ${l.bytes.length ? '$' + hex(l.pc, 4) : '     '}  ${b.padEnd(20)} ${l.texto}`;
  }).join('\n');
}
