// =============================================================================
// Wakatta C — Analisador sintático (tokens → AST)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Etapa 2 do pipeline. Descida recursiva; precedência de operadores do C.
// Recursos não suportados (union, float, goto…) geram erro explicativo.
// struct, enum e typedef são resolvidos aqui (tipos); switch vira nó da AST.
// =============================================================================
import { ErroC } from './lexer.js';

// ------------------------------------------------------------------ tipos
export const T = {
  char: { k: 'char', uns: true },
  int: { k: 'int', uns: false },
  uint: { k: 'int', uns: true },
  void: { k: 'void' },
};
export const ptr = (to) => ({ k: 'ptr', to });
export const tamanho = (t) => t.k === 'char' ? 1 : (t.k === 'int' || t.k === 'ptr') ? 2 : t.k === 'array' ? t.n * tamanho(t.of) : t.k === 'struct' ? (t.tam ?? 0) : 0;
/** Tipo struct (único por etiqueta): campos e tamanho são preenchidos pela análise semântica. */
export const novoStruct = (tag, tok) => ({ k: 'struct', tag, tok, def: null, campos: null, tam: undefined });
export const ehInteiro = (t) => t.k === 'char' || t.k === 'int';
export const ehPonteiro = (t) => t.k === 'ptr' || t.k === 'array';
export const alvoDe = (t) => t.k === 'ptr' ? t.to : t.k === 'array' ? t.of : null;
export function nomeTipo(t) {
  if (!t) return '?';
  switch (t.k) {
    case 'char': return 'char';
    case 'int': return t.uns ? 'unsigned int' : 'int';
    case 'void': return 'void';
    case 'ptr': return nomeTipo(t.to) + '*';
    case 'array': return `${nomeTipo(t.of)}[${t.n}]`;
    case 'func': return `${nomeTipo(t.ret)}(…)`;
    case 'struct': return `struct ${t.tag}`;
  }
  return t.k;
}

const NAO_SUPORTADO = {
  union: 'union não é suportado nesta versão; use struct.',
  goto: 'goto não é suportado.',
  long: 'long não é suportado: int tem 16 bits e char 8 bits.',
  short: 'short não é suportado: use int (16 bits).',
  float: 'Ponto flutuante não existe na Wakatta8bits (CPU de inteiros de 8 bits).',
  double: 'Ponto flutuante não existe na Wakatta8bits (CPU de inteiros de 8 bits).',
  extern: 'extern não é suportado: todo o programa é compilado junto.',
};

const ESPECIFICADORES = new Set(['int', 'char', 'void', 'unsigned', 'signed', 'const', 'volatile', 'static', 'struct', 'enum', 'typedef']);

export function analisar(tokens) {
  let p = 0;
  const ver = (k = 0) => tokens[p + k];
  const prox = () => tokens[p++];
  const eh = (v, k = 0) => { const t = tokens[p + k]; return t && (t.k === 'op' || t.k === 'kw') && t.v === v; };
  const erro = (msg, t = ver()) => { throw new ErroC(msg, t); };
  const espera = (v) => {
    if (!eh(v)) {
      const t = ver();
      erro(`Esperado "${v}", encontrado ${t.k === 'eof' ? 'o fim do arquivo' : `"${t.v}"`}.`, t);
    }
    return prox();
  };
  const verificarSuportado = (t) => { if (t.k === 'kw' && NAO_SUPORTADO[t.v]) erro(NAO_SUPORTADO[t.v], t); };
  const typedefs = new Map();      // nome → tipo (typedef vale do ponto da declaração até o fim do arquivo)
  const structs = new Map();       // etiqueta → tipo struct (um único espaço de etiquetas, global)
  let anonimos = 0;
  const comecaTipo = (k = 0) => {
    const t = ver(k); verificarSuportado(t);
    return (t.k === 'kw' && ESPECIFICADORES.has(t.v)) || (t.k === 'id' && typedefs.has(t.v));
  };

  /** struct Etiqueta { campos }  |  struct Etiqueta  |  struct { campos } */
  function especificadorStruct(tk, defs) {
    let tag = null, tagTok = tk;
    if (ver().k === 'id') { tagTok = prox(); tag = tagTok.v; }
    if (!eh('{')) {
      if (!tag) erro('struct sem nome precisa da lista de campos entre { }.', ver());
      if (!structs.has(tag)) structs.set(tag, novoStruct(tag, tagTok));   // referência adiantada (ex.: ponteiro)
      return structs.get(tag);
    }
    let st = tag ? structs.get(tag) : null;
    if (st && st.def) erro(`struct ${tag} já foi definida.`, tagTok);
    if (!st) { st = novoStruct(tag || `(anônima ${++anonimos})`, tagTok); if (tag) structs.set(tag, st); }
    const ta = espera('{');
    const campos = [];
    while (!eh('}')) {
      if (ver().k === 'eof') erro('struct sem "}" de fechamento.', ta);
      const e = especificadores(defs);
      if (e.estatico || e.typedef) erro('Campo de struct não pode ser static nem typedef.', ver());
      do {
        const d = declarador(e.tipo);
        if (d.tipo.k === 'func') erro('Campo de struct não pode ser função (ponteiros para função não são suportados).', d.tok);
        campos.push({ nome: d.nome, tipo: d.tipo, tok: d.tok });
      } while (eh(',') && prox());
      espera(';');
    }
    espera('}');
    if (!campos.length) erro(`struct ${st.tag} precisa de pelo menos um campo.`, tagTok);
    st.def = { campos, tok: tagTok };
    defs.push({ n: 'structdef', tipo: st, tok: tagTok });
    return st;
  }

  /** enum Etiqueta { A, B = 5, C }  →  tipo int; as constantes vão para "defs". */
  function especificadorEnum(tk, defs) {
    if (ver().k === 'id') prox();                  // a etiqueta não cria tipo novo: enum é int
    if (!eh('{')) return T.int;
    const ta = prox(), itens = [];
    while (!eh('}')) {
      const nt = ver();
      if (nt.k !== 'id') erro(`Nome de constante esperado no enum, encontrado "${nt.v}".`, nt);
      prox();
      let e = null;
      if (eh('=')) { prox(); e = condicional(); }
      itens.push({ nome: nt.v, e, tok: nt });
      if (!eh('}')) espera(',');
    }
    espera('}');
    if (!itens.length) erro('enum precisa de pelo menos uma constante.', ta);
    defs.push({ n: 'enumdef', itens, tok: tk });
    return T.int;
  }

  /** Lê especificadores: retorna {tipo, constante, estatico, typedef, defs}. */
  function especificadores(defs = []) {
    const t0 = ver();
    let base = null, uns = null, constante = false, estatico = false, ehTypedef = false, tipoPronto = null;
    while (comecaTipo()) {
      if (ver().k === 'id' && (base || tipoPronto)) break;     // nome de typedef já usado como tipo: o resto é declarador
      const t = prox();
      if (t.k === 'id') { if (uns !== null) erro(`"${t.v}" é um typedef e não pode ser unsigned/signed.`, t); tipoPronto = typedefs.get(t.v); continue; }
      switch (t.v) {
        case 'const': constante = true; break;
        case 'volatile': break;                   // aceito e ignorado (todo acesso já é real)
        case 'static': estatico = true; break;
        case 'typedef': ehTypedef = true; break;
        case 'unsigned': uns = true; break;
        case 'signed': uns = false; break;
        case 'struct': if (base || tipoPronto) erro('Tipo duplicado: "struct".', t); tipoPronto = especificadorStruct(t, defs); break;
        case 'enum': if (base || tipoPronto) erro('Tipo duplicado: "enum".', t); tipoPronto = especificadorEnum(t, defs); break;
        default: if (base || tipoPronto) erro(`Tipo duplicado: "${t.v}".`, t); base = t.v;
      }
    }
    if (tipoPronto) {
      if (uns !== null) erro('struct, enum e typedef não podem ser unsigned/signed.', t0);
      return { tipo: tipoPronto, constante, estatico, typedef: ehTypedef, defs };
    }
    if (!base) { if (uns !== null) base = 'int'; else erro('Tipo esperado (int, char, void, struct…).', t0); }
    let tipo;
    if (base === 'char') { if (uns === false) erro('signed char não é suportado: char tem 8 bits sem sinal.', t0); tipo = T.char; }
    else if (base === 'int') tipo = uns ? T.uint : T.int;
    else { if (uns !== null) erro('void não pode ser unsigned/signed.', t0); tipo = T.void; }
    return { tipo, constante, estatico, typedef: ehTypedef, defs };
  }
  /** Registra os nomes de um "typedef …;" (sem gerar variáveis). */
  function registrarTypedef(e, d) {
    if (d.tipo.k === 'func') erro('typedef de função não é suportado (ponteiros para função não existem).', d.tok);
    if (typedefs.has(d.nome)) erro(`typedef "${d.nome}" já foi declarado.`, d.tok);
    typedefs.set(d.nome, d.tipo);
  }

  /** Declarador: ponteiros, nome, vetores ou parâmetros de função. */
  function declarador(tipoBase, abstrato = false) {
    let tipo = tipoBase;
    while (eh('*')) { prox(); tipo = ptr(tipo); while (eh('const') || eh('volatile')) prox(); }
    let nomeTok = null;
    if (ver().k === 'id') nomeTok = prox();
    else if (!abstrato) erro(`Nome esperado na declaração, encontrado "${ver().v}".`);
    if (eh('(') && !abstrato) {
      prox();
      const params = [];
      if (eh('void') && eh(')', 1)) { prox(); }
      else if (!eh(')')) {
        do {
          if (eh('...')) erro('Funções com número variável de argumentos não são suportadas.');
          const e = especificadores();
          const d = declarador(e.tipo);
          let pt = d.tipo;
          if (pt.k === 'array') pt = ptr(pt.of);     // vetor como parâmetro vira ponteiro
          if (pt.k === 'void') erro('Parâmetro não pode ser void.', d.tok);
          if (pt.k === 'struct') erro(`Parâmetro "${d.nome}" do tipo struct por valor não é suportado; passe um ponteiro (${nomeTipo(pt)} *${d.nome}).`, d.tok);
          if (e.defs.length) erro('Defina a struct/enum fora da lista de parâmetros.', d.tok);
          params.push({ nome: d.nome, tipo: pt, tok: d.tok });
        } while (eh(',') && prox());
      }
      espera(')');
      return { nome: nomeTok.v, tok: nomeTok, tipo: { k: 'func', ret: tipo, params } };
    }
    const dims = [];
    while (eh('[')) {
      const tk = prox();
      if (eh(']')) { prox(); dims.push(null); continue; }
      const e = expressao();
      espera(']');
      dims.push({ e, tok: tk });
    }
    for (let i = dims.length - 1; i >= 0; i--) tipo = { k: 'array', of: tipo, n: dims[i] ? dims[i].e : null, tokN: dims[i]?.tok };
    return { nome: nomeTok?.v, tok: nomeTok || ver(), tipo };
  }

  /** Inicializador: expressão ou { lista } ou "texto". */
  function inicializador() {
    if (eh('{')) {
      const t = prox(), itens = [];
      while (!eh('}')) {
        itens.push(inicializador());
        if (!eh('}')) espera(',');
      }
      espera('}');
      return { n: 'lista', itens, tok: t };
    }
    return atribuicao();
  }

  // ----------------------------------------------------------- expressões
  const BIN = [
    ['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%'],
  ];
  function expressao() {
    const e = atribuicao();
    if (eh(',')) erro('O operador vírgula não é suportado em expressões.');
    return e;
  }
  function atribuicao() {
    const a = condicional();
    const t = ver();
    if (t.k === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='].includes(t.v)) {
      prox();
      return { n: 'atr', op: t.v, a, b: atribuicao(), tok: t };
    }
    return a;
  }
  function condicional() {
    const c = binaria(0);
    if (eh('?')) {
      const t = prox(); const a = expressao(); espera(':'); const b = condicional();
      return { n: 'cond', c, a, b, tok: t };
    }
    return c;
  }
  function binaria(nivel) {
    if (nivel === BIN.length) return unaria();
    let a = binaria(nivel + 1);
    while (ver().k === 'op' && BIN[nivel].includes(ver().v)) {
      const t = prox();
      a = { n: 'bin', op: t.v, a, b: binaria(nivel + 1), tok: t };
    }
    return a;
  }
  function unaria() {
    const t = ver();
    if (t.k === 'op' && (t.v === '++' || t.v === '--')) { prox(); return { n: 'pre', op: t.v, e: unaria(), tok: t }; }
    if (t.k === 'op' && ['-', '+', '!', '~', '*', '&'].includes(t.v)) { prox(); return { n: 'un', op: t.v, e: unaria(), tok: t }; }
    if (t.k === 'kw' && t.v === 'sizeof') {
      prox();
      if (eh('(') && comecaTipo(1)) {
        prox(); const e = especificadores(); const d = declarador(e.tipo, true); espera(')');
        return { n: 'sizeof', t: d.tipo, tok: t };
      }
      return { n: 'sizeofe', e: unaria(), tok: t };
    }
    if (eh('(') && comecaTipo(1)) {
      prox(); const e = especificadores(); const d = declarador(e.tipo, true); espera(')');
      return { n: 'cast', t: d.tipo, e: unaria(), tok: t };
    }
    return posfixa();
  }
  function posfixa() {
    let e = primaria();
    for (;;) {
      const t = ver();
      if (eh('[')) { prox(); const i = expressao(); espera(']'); e = { n: 'idx', a: e, i, tok: t }; }
      else if (eh('(')) {
        if (e.n !== 'id') erro('Só é possível chamar funções pelo nome (ponteiros para função não são suportados).', t);
        prox();
        const args = [];
        if (!eh(')')) { do { args.push(atribuicao()); } while (eh(',') && prox()); }
        espera(')');
        e = { n: 'chamada', nome: e.nome, args, tok: e.tok };
      }
      else if (eh('++') || eh('--')) { prox(); e = { n: 'pos', op: t.v, e, tok: t }; }
      else if (eh('.') || eh('->')) {
        prox();
        const nt = ver();
        if (nt.k !== 'id') erro(`Nome de campo esperado depois de "${t.v}".`, nt);
        prox();
        e = { n: 'campo', a: e, nome: nt.v, seta: t.v === '->', tok: t };
      }
      else return e;
    }
  }
  function primaria() {
    const t = ver();
    if (t.k === 'num') { prox(); return { n: 'num', v: t.v, tok: t }; }
    if (t.k === 'str') { prox(); return { n: 'str', v: t.v, tok: t }; }
    if (t.k === 'id') { prox(); return { n: 'id', nome: t.v, tok: t }; }
    if (eh('(')) { prox(); const e = expressao(); espera(')'); return e; }
    verificarSuportado(t);
    erro(t.k === 'eof' ? 'Expressão incompleta no fim do arquivo.' : `Expressão esperada, encontrado "${t.v}".`, t);
  }

  // ----------------------------------------------------------- comandos
  function bloco() {
    const t = espera('{');
    const corpo = [];
    while (!eh('}')) { if (ver().k === 'eof') erro('Bloco sem "}" de fechamento.', t); corpo.push(comando()); }
    espera('}');
    return { n: 'bloco', corpo, tok: t };
  }
  function declaracaoLocal() {
    const t = ver();
    const e = especificadores();
    const decls = [];
    if (eh(';') && (e.defs.length || e.tipo.k === 'struct')) { prox(); return { n: 'decl', decls, defs: e.defs, tok: t }; }   // só define/declara struct ou enum
    if (e.typedef) {
      do registrarTypedef(e, declarador(e.tipo)); while (eh(',') && prox());
      espera(';');
      return { n: 'decl', decls, defs: e.defs, tok: t };
    }
    do {
      const d = declarador(e.tipo);
      if (d.tipo.k === 'func') erro('Funções não podem ser declaradas dentro de funções.', d.tok);
      let init = null;
      if (eh('=')) { prox(); init = inicializador(); }
      decls.push({ nome: d.nome, tipo: d.tipo, init, tok: d.tok, constante: e.constante, estatico: e.estatico });
    } while (eh(',') && prox());
    espera(';');
    return { n: 'decl', decls, defs: e.defs, tok: t };
  }
  function comando() {
    const t = ver();
    verificarSuportado(t);
    if (eh('{')) return bloco();
    if (comecaTipo()) return declaracaoLocal();
    if (eh(';')) { prox(); return { n: 'vazio', tok: t }; }
    if (eh('if')) {
      prox(); espera('('); const c = expressao(); espera(')');
      const entao = comando();
      let senao = null;
      if (eh('else')) { prox(); senao = comando(); }
      return { n: 'if', c, entao, senao, tok: t };
    }
    if (eh('while')) { prox(); espera('('); const c = expressao(); espera(')'); return { n: 'while', c, corpo: comando(), tok: t }; }
    if (eh('do')) {
      prox(); const corpo = comando(); espera('while'); espera('('); const c = expressao(); espera(')'); espera(';');
      return { n: 'do', c, corpo, tok: t };
    }
    if (eh('for')) {
      prox(); espera('(');
      let ini = null;
      if (comecaTipo()) ini = declaracaoLocal();
      else { if (!eh(';')) ini = { n: 'expr', e: expressao(), tok: ver() }; espera(';'); }
      const c = eh(';') ? null : expressao(); espera(';');
      const passo = eh(')') ? null : expressao(); espera(')');
      return { n: 'for', ini, c, passo, corpo: comando(), tok: t };
    }
    if (eh('switch')) { prox(); espera('('); const c = expressao(); espera(')'); return { n: 'switch', c, corpo: comando(), tok: t }; }
    if (eh('case')) { prox(); const e = condicional(); espera(':'); return { n: 'case', e, tok: t }; }
    if (eh('default')) { prox(); espera(':'); return { n: 'default', tok: t }; }
    if (eh('return')) { prox(); const e = eh(';') ? null : expressao(); espera(';'); return { n: 'return', e, tok: t }; }
    if (eh('break')) { prox(); espera(';'); return { n: 'break', tok: t }; }
    if (eh('continue')) { prox(); espera(';'); return { n: 'continue', tok: t }; }
    if (eh('asm')) {
      prox(); espera('(');
      const s = ver(); if (s.k !== 'str') erro('asm espera um texto entre aspas: asm("LDA #1");', s);
      prox(); espera(')'); espera(';');
      return { n: 'asm', texto: s.v, tok: t };
    }
    const e = expressao();
    espera(';');
    return { n: 'expr', e, tok: t };
  }

  // ----------------------------------------------------------- programa
  const externos = [];
  while (ver().k !== 'eof') {
    const t = ver();
    if (eh(';')) { prox(); continue; }
    if (!comecaTipo()) {
      verificarSuportado(t);
      erro(`Declaração esperada no nível global (tipo como int, char ou void), encontrado "${t.v}".`, t);
    }
    const e = especificadores();
    if (e.defs.length) externos.push({ n: 'defs', defs: e.defs, tok: t });
    if (eh(';') && (e.defs.length || e.tipo.k === 'struct')) { prox(); continue; }   // struct P { … };  struct P;  enum { … };
    if (e.typedef) {
      do registrarTypedef(e, declarador(e.tipo)); while (eh(',') && prox());
      espera(';');
      continue;
    }
    const d = declarador(e.tipo);
    if (d.tipo.k === 'func') {
      if (d.tipo.ret.k === 'struct') erro(`Função "${d.nome}" não pode retornar struct por valor; devolva um ponteiro ou preencha uma struct recebida por ponteiro.`, d.tok);
      if (eh('{')) { externos.push({ n: 'funcao', nome: d.nome, tipo: d.tipo, corpo: bloco(), tok: d.tok }); continue; }
      espera(';');
      externos.push({ n: 'prototipo', nome: d.nome, tipo: d.tipo, tok: d.tok });
      continue;
    }
    const decls = [];
    let dd = d;
    for (;;) {
      let init = null;
      if (eh('=')) { prox(); init = inicializador(); }
      decls.push({ nome: dd.nome, tipo: dd.tipo, init, tok: dd.tok, constante: e.constante });
      if (!eh(',')) break;
      prox(); dd = declarador(e.tipo);
    }
    espera(';');
    externos.push({ n: 'global', decls, tok: t });
  }
  return { n: 'programa', externos };
}
