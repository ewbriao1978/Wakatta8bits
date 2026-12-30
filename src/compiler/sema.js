// =============================================================================
// Wakatta C — Análise semântica (AST → AST anotada)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Etapa 3 do pipeline:
//  • resolve nomes (escopos global, de função e de bloco);
//  • calcula o tipo de cada expressão (promoção para int, aritmética de ponteiros);
//  • avalia expressões constantes (dobra de constantes);
//  • calcula o leiaute das structs (deslocamento de cada campo, sem alinhamento);
//  • registra as constantes de enum e os rótulos case/default de cada switch;
//  • verifica l-values, const, número de argumentos, break/continue fora de laço;
//  • organiza o quadro de pilha de cada função (parâmetros e variáveis locais).
// =============================================================================
import { ErroC } from './lexer.js';
import { T, ptr, tamanho, ehInteiro, ehPonteiro, alvoDe, nomeTipo } from './parser.js';

/** Tipo do valor (vetor decai para ponteiro). */
export const decai = (t) => t.k === 'array' ? ptr(t.of) : t;
const promover = (t) => (t.k === 'char') ? T.int : t;

export function analisarSemantica(ast) {
  const globais = new Map();       // nome → símbolo
  const ordemGlobais = [];         // variáveis globais (inclui estáticos locais)
  const funcoes = new Map();       // nome → símbolo de função
  const strings = [];              // literais de texto
  const erro = (msg, tok) => { throw new ErroC(msg, tok); };

  // --------------------------------------------------------------- constantes
  function avaliarConst(e) { anotar(e, null); return e.const; }
  function exigirConst(e, oque) {
    const v = avaliarConst(e);
    if (v === undefined) erro(`${oque} precisa ser uma constante.`, e.tok);
    return v;
  }
  function resolverDims(t, tok) {
    if (t.k === 'array') {
      resolverDims(t.of, tok);
      if (t.n !== null && typeof t.n === 'object') {
        const v = exigirConst(t.n, 'O tamanho do vetor');
        if (v <= 0) erro('O tamanho do vetor deve ser positivo.', t.tokN || tok);
        t.n = v;
      }
    }
    return t;
  }

  // --------------------------------------------------------------- struct e enum
  /** Garante que t (ou o elemento do vetor t) não é uma struct só declarada. */
  function exigirCompleto(t, tok, oque = 'Esta operação') {
    let b = t;
    while (b.k === 'array') b = b.of;
    if (b.k === 'struct' && b.tam === undefined)
      erro(`${oque} exige a struct ${b.tag} completa, mas ela só foi declarada (falta "struct ${b.tag} { … };" antes deste ponto).`, tok);
  }
  function completarStruct(st) {
    let off = 0;
    const nomes = new Set();
    st.campos = [];
    for (const c of st.def.campos) {
      if (nomes.has(c.nome)) erro(`Campo "${c.nome}" repetido na struct ${st.tag}.`, c.tok);
      nomes.add(c.nome);
      if (c.tipo.k === 'void') erro(`Campo "${c.nome}" não pode ser void.`, c.tok);
      if (c.tipo === st || (c.tipo.k === 'array' && c.tipo.of === st))
        erro(`A struct ${st.tag} não pode conter a si mesma; use um ponteiro (struct ${st.tag} *${c.nome}).`, c.tok);
      resolverDims(c.tipo, c.tok);
      exigirCompleto(c.tipo, c.tok, `O campo "${c.nome}"`);
      for (let t = c.tipo; t.k === 'array'; t = t.of) if (t.n === null) erro(`O campo vetor "${c.nome}" precisa de tamanho.`, c.tok);
      st.campos.push({ nome: c.nome, tipo: c.tipo, off });
      off += tamanho(c.tipo);
    }
    if (off > 256) erro(`A struct ${st.tag} tem ${off} bytes; o limite é 256 bytes por struct.`, st.def.tok);
    st.tam = off;
  }
  /** Processa definições de struct e enum na ordem em que aparecem (escopo: Map local ou null = global). */
  function processarDefs(defs, escopo) {
    for (const d of defs || []) {
      if (d.n === 'structdef') { if (d.tipo.tam === undefined) completarStruct(d.tipo); continue; }
      let v = -1;
      for (const it of d.itens) {
        v = it.e ? exigirConst(it.e, `O valor de "${it.nome}"`) : (v + 1) & 0xFFFF;
        const sim = { cls: 'enumconst', nome: it.nome, t: T.int, valor: v & 0xFFFF, tok: it.tok };
        if (escopo) {
          if (escopo.has(it.nome)) erro(`"${it.nome}" já foi declarado neste bloco.`, it.tok);
          escopo.set(it.nome, sim);
        } else {
          if (globais.has(it.nome) || funcoes.has(it.nome)) erro(`"${it.nome}" já foi declarado.`, it.tok);
          globais.set(it.nome, sim);
        }
      }
    }
  }
  /** Anota um inicializador conforme o tipo de destino (vetores e structs aceitam chaves aninhadas). */
  function anotarInit(t, init, tok) {
    if (init.n === 'lista') {
      if (t.k === 'array') {
        if (t.n !== null && init.itens.length > t.n) erro(`Itens demais no inicializador (${init.itens.length} > ${t.n}).`, init.tok);
        init.itens.forEach(i => anotarInit(t.of, i, tok));
      } else if (t.k === 'struct') {
        exigirCompleto(t, tok, 'O inicializador');
        if (init.itens.length > t.campos.length) erro(`Itens demais no inicializador da struct ${t.tag} (${init.itens.length} > ${t.campos.length} campos).`, init.tok);
        init.itens.forEach((i, k) => anotarInit(t.campos[k].tipo, i, tok));
      } else erro('Chaves { } só inicializam vetores e structs.', init.tok);
      return;
    }
    if (init.n === 'str' && t.k === 'array' && t.of.k === 'char') return;
    if (t.k === 'array' || t.k === 'struct') erro(`Inicializador de ${nomeTipo(t)} precisa de chaves { } (uma chave para cada vetor ou struct interna).`, init.tok || tok);
    anotar(init, null);
  }

  // --------------------------------------------------------------- declarações globais
  function declararFuncao(f) {
    const ant = funcoes.get(f.nome) || (globais.has(f.nome) ? erro(`"${f.nome}" já foi declarado como variável.`, f.tok) : null);
    if (ant) {
      if (ant.t.params.length !== f.tipo.params.length) erro(`Declaração de "${f.nome}" incompatível com a anterior (número de parâmetros).`, f.tok);
      if (f.n === 'funcao') { if (ant.def) erro(`Função "${f.nome}" definida duas vezes.`, f.tok); ant.def = f; ant.t = f.tipo; }
      return ant;
    }
    const s = { cls: 'func', nome: f.nome, t: f.tipo, label: '_' + f.nome, def: f.n === 'funcao' ? f : null, tok: f.tok };
    funcoes.set(f.nome, s);
    return s;
  }
  function declararGlobal(d, label = '_' + d.nome) {
    if (globais.has(d.nome) || funcoes.has(d.nome)) erro(`"${d.nome}" já foi declarado.`, d.tok);
    if (d.tipo.k === 'void') erro(`Variável "${d.nome}" não pode ser void.`, d.tok);
    resolverDims(d.tipo, d.tok);
    exigirCompleto(d.tipo, d.tok, `A variável "${d.nome}"`);
    const s = { cls: 'global', nome: d.nome, t: d.tipo, label, constante: d.constante, init: d.init, tok: d.tok };
    inferirTamanho(s);
    globais.set(d.nome, s);
    ordemGlobais.push(s);
    return s;
  }
  function inferirTamanho(s) {
    if (s.t.k === 'array' && s.t.n === null) {
      if (!s.init) erro(`O vetor "${s.nome}" precisa de tamanho ou inicializador.`, s.tok);
      if (s.init.n === 'str') s.t.n = s.init.v.length + 1;
      else if (s.init.n === 'lista') s.t.n = s.init.itens.length;
      else erro(`Inicializador inválido para o vetor "${s.nome}".`, s.tok);
    }
  }

  let fn = null;            // função em análise
  let escopos = [];         // pilha de Map nome → símbolo
  let alvos = [];           // laços e switches abertos: {tipo: 'laco'|'switch', no}
  const dentroDeLaco = () => alvos.some(a => a.tipo === 'laco');

  const procurar = (nome) => {
    for (let i = escopos.length - 1; i >= 0; i--) if (escopos[i].has(nome)) return escopos[i].get(nome);
    return globais.get(nome) || funcoes.get(nome);
  };

  for (const x of ast.externos) {
    if (x.n === 'defs') processarDefs(x.defs, null);
    else if (x.n === 'funcao' || x.n === 'prototipo') declararFuncao(x);
    else for (const d of x.decls) declararGlobal(d);
  }

  // --------------------------------------------------------------- funções
  for (const s of funcoes.values()) {
    if (!s.def) continue;
    const f = s.def;
    fn = { sim: s, nome: s.nome, params: [], locais: 0, temChamadas: false };
    s.info = fn;
    escopos = [new Map()]; alvos = [];
    f.tipo.params.forEach((p, i) => {
      if (!p.nome) erro('Parâmetro sem nome na definição da função.', p.tok);
      if (escopos[0].has(p.nome)) erro(`Parâmetro "${p.nome}" repetido.`, p.tok);
      const ps = { cls: 'param', nome: p.nome, t: p.tipo, off: 2 * i };
      escopos[0].set(p.nome, ps); fn.params.push(ps);
    });
    comando(f.corpo, true);
    escopos = [];
  }

  function comando(c, corpoFuncao = false) {
    switch (c.n) {
      case 'bloco':
        if (!corpoFuncao) escopos.push(new Map());
        else escopos.push(new Map());
        for (const x of c.corpo) comando(x);
        escopos.pop();
        break;
      case 'decl':
        processarDefs(c.defs, escopos[escopos.length - 1]);
        for (const d of c.decls) declararLocal(d, c);
        break;
      case 'expr': anotar(c.e, fn); break;
      case 'if': cond(c.c); comando(c.entao); if (c.senao) comando(c.senao); break;
      case 'while': case 'do': cond(c.c); alvos.push({ tipo: 'laco' }); comando(c.corpo); alvos.pop(); break;
      case 'for':
        escopos.push(new Map());
        if (c.ini) comando(c.ini);
        if (c.c) cond(c.c);
        if (c.passo) anotar(c.passo, fn);
        alvos.push({ tipo: 'laco' }); comando(c.corpo); alvos.pop();
        escopos.pop();
        break;
      case 'return': {
        const ret = fn.sim.t.ret;
        if (c.e) {
          if (ret.k === 'void') erro(`A função "${fn.nome}" é void e não pode retornar valor.`, c.tok);
          anotar(c.e, fn);
          verificarAtribuivel(ret, c.e, c.tok);
        } else if (ret.k !== 'void') erro(`A função "${fn.nome}" deve retornar um valor (${nomeTipo(ret)}).`, c.tok);
        break;
      }
      case 'switch': {
        anotar(c.c, fn);
        const t = decai(c.c.t);
        if (!ehInteiro(t)) erro(`switch exige expressão inteira (int ou char), mas recebeu ${nomeTipo(t)}.`, c.c.tok || c.tok);
        c.casos = []; c.padrao = null;
        alvos.push({ tipo: 'switch', no: c }); comando(c.corpo); alvos.pop();
        break;
      }
      case 'case': case 'default': {
        let sw = null;
        for (let i = alvos.length - 1; i >= 0; i--) if (alvos[i].tipo === 'switch') { sw = alvos[i].no; break; }
        if (!sw) erro(`${c.n} fora de um switch.`, c.tok);
        if (c.n === 'default') {
          if (sw.padrao) erro('switch com dois rótulos default.', c.tok);
          sw.padrao = c;
        } else {
          c.valor = exigirConst(c.e, 'O valor do case');
          const rep = sw.casos.find(k => k.valor === c.valor);
          if (rep) erro(`case ${c.valor << 16 >> 16} repetido (já usado na linha ${rep.tok.linha}).`, c.tok);
          sw.casos.push(c);
        }
        break;
      }
      case 'break':
        if (!alvos.length) erro('break fora de um laço ou switch.', c.tok);
        break;
      case 'continue':
        if (!dentroDeLaco()) erro('continue fora de um laço.', c.tok);
        break;
      case 'asm': case 'vazio': break;
      default: erro(`Comando desconhecido (${c.n}).`, c.tok);
    }
  }
  function cond(e) {
    anotar(e, fn);
    const t = decai(e.t);
    if (!ehInteiro(t) && t.k !== 'ptr') erro('Condição deve ser inteira ou ponteiro.', e.tok);
  }

  function declararLocal(d, c) {
    const esc = escopos[escopos.length - 1];
    if (esc.has(d.nome)) erro(`"${d.nome}" já foi declarado neste bloco.`, d.tok);
    if (d.tipo.k === 'void') erro(`Variável "${d.nome}" não pode ser void.`, d.tok);
    resolverDims(d.tipo, d.tok);
    exigirCompleto(d.tipo, d.tok, `A variável "${d.nome}"`);
    if (d.tipo.k === 'array' || d.estatico) {
      // vetores locais e variáveis static ficam em memória estática (ver documentação)
      if (d.tipo.k === 'array' && d.init && !d.estatico)
        erro(`Vetor local "${d.nome}" com inicializador não é suportado: declare-o global, use "static" ou preencha com um laço.`, d.tok);
      const s = { cls: 'global', nome: d.nome, t: d.tipo, label: `_${fn.nome}__${d.nome}_${ordemGlobais.length}`, constante: d.constante, init: d.init, tok: d.tok, local: true };
      inferirTamanho(s);
      if (d.init) anotarInit(d.tipo, d.init, d.tok);
      ordemGlobais.push(s);
      esc.set(d.nome, s);
      d.sim = s; d.estaticoInit = true;
      return;
    }
    const s = { cls: 'local', nome: d.nome, t: d.tipo, off: fn.locais, constante: d.constante };
    fn.locais += tamanho(d.tipo);
    if (fn.locais > 200) erro('Variáveis locais demais para a pilha de 256 bytes (máx. ~200 bytes por função).', d.tok);
    if (d.init) {
      if (d.tipo.k === 'struct') erro(`struct local "${d.nome}" com inicializador não é suportada: use "static" ou atribua campo a campo.`, d.tok);
      if (d.init.n === 'lista') erro('Inicializador com chaves só é permitido para vetores e structs.', d.tok);
      anotar(d.init, fn);
      verificarAtribuivel(d.tipo, d.init, d.tok);
    }
    esc.set(d.nome, s);
    d.sim = s;
  }

  function verificarAtribuivel(destino, e, tok) {
    const o = decai(e.t);
    if (destino.k === 'array') erro('Não é possível atribuir a um vetor inteiro.', tok);
    if (destino.k === 'struct' || o.k === 'struct')
      erro('Uma struct inteira só pode ser copiada com "a = b" (mesmo tipo); para passar ou devolver structs use ponteiros (&s, struct P *p).', tok);
    if (o.k === 'void') erro('Expressão void não tem valor.', tok);
    if (ehInteiro(destino) && o.k === 'ptr' && e.const === undefined)
      erro(`Atribuição de ponteiro (${nomeTipo(o)}) a inteiro (${nomeTipo(destino)}) exige conversão explícita.`, tok);
  }

  // --------------------------------------------------------------- expressões
  function ehLvalue(e) {
    return (e.n === 'id' && e.sim && e.sim.cls !== 'func' && e.sim.cls !== 'enumconst') || (e.n === 'un' && e.op === '*') || e.n === 'idx' || e.n === 'campo';
  }
  function exigirLvalue(e, oque) {
    if (!ehLvalue(e)) erro(`${oque}: o operando precisa ser uma variável, elemento de vetor, campo de struct ou *ponteiro.`, e.tok);
    if (e.t.k === 'array') erro(`${oque}: vetores não podem ser modificados como um todo.`, e.tok);
    let r = e;                                    // a.b.c, v[2].x … : a raiz é const?
    while ((r.n === 'campo' && !r.seta) || (r.n === 'idx' && r.a.t.k === 'array')) r = r.a;
    if (r.n === 'id' && r.sim.constante) erro(`"${r.nome}" é const e não pode ser modificado.`, e.tok);
  }

  /** Anota e com tipo (e.t), símbolo (e.sim) e valor constante (e.const). */
  function anotar(e, f) {
    switch (e.n) {
      case 'num': e.t = e.v > 32767 ? T.uint : T.int; e.const = e.v & 0xFFFF; if (e.v > 0xFFFF) erro('Número maior que 65535 não cabe em 16 bits.', e.tok); break;
      case 'str': e.t = ptr(T.char); e.label = `__str${strings.length}`; strings.push(e); break;
      case 'id': {
        const s = procurar(e.nome);
        if (!s) erro(`"${e.nome}" não foi declarado.`, e.tok);
        if (s.cls === 'func') erro(`"${e.nome}" é uma função; para chamá-la use ${e.nome}(…).`, e.tok);
        if ((s.cls === 'local' || s.cls === 'param') && !f) erro(`"${e.nome}" não é constante.`, e.tok);
        e.sim = s; e.t = s.t;
        if (s.cls === 'enumconst') e.const = s.valor;
        break;
      }
      case 'un': {
        anotar(e.e, f);
        const t = decai(e.e.t);
        if (e.op === '*') {
          if (t.k !== 'ptr') erro(`Operador * exige ponteiro, mas o operando é ${nomeTipo(t)}.`, e.tok);
          if (t.to.k === 'void') erro('Não é possível acessar o conteúdo de um ponteiro void*.', e.tok);
          e.t = t.to;
        } else if (e.op === '&') {
          if (!ehLvalue(e.e)) erro('Operador & exige uma variável ou elemento de vetor.', e.tok);
          e.t = e.e.t.k === 'array' ? ptr(e.e.t.of) : ptr(e.e.t);
          if (e.e.n === 'id' && e.e.sim.cls === 'global') e.addrLabel = e.e.sim.label;
        } else {
          if (!ehInteiro(t) && !(e.op === '!' && t.k === 'ptr')) erro(`Operador ${e.op} exige operando inteiro.`, e.tok);
          e.t = e.op === '!' ? T.int : promover(t);
          const v = e.e.const;
          if (v !== undefined) e.const = (e.op === '-' ? -v : e.op === '~' ? ~v : e.op === '!' ? (v ? 0 : 1) : v) & 0xFFFF;
        }
        break;
      }
      case 'bin': {
        anotar(e.a, f); anotar(e.b, f);
        const ta = decai(e.a.t), tb = decai(e.b.t), op = e.op;
        if (ta.k === 'void' || tb.k === 'void') erro('Expressão void não tem valor.', e.tok);
        if (ta.k === 'struct' || tb.k === 'struct') erro(`Operador ${op} não se aplica a struct; use os campos (s.x).`, e.tok);
        if (op === '&&' || op === '||') { e.t = T.int; }
        else if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
          e.t = T.int;
          e.uns = ta.k === 'ptr' || tb.k === 'ptr' || (ta.k === 'int' && ta.uns) || (tb.k === 'int' && tb.uns);
        } else if (op === '+' || op === '-') {
          if (ta.k === 'ptr' && tb.k === 'ptr') {
            if (op === '+') erro('Não é possível somar dois ponteiros.', e.tok);
            e.t = T.int; e.difPtr = tamanho(ta.to);
          } else if (ta.k === 'ptr' || tb.k === 'ptr') {
            if (tb.k === 'ptr' && op === '-') erro('Inteiro − ponteiro não é válido.', e.tok);
            if (tb.k === 'ptr') { const x = e.a; e.a = e.b; e.b = x; }   // normaliza: ponteiro à esquerda
            const tp = decai(e.a.t);
            if (tp.to.k === 'void') erro('Aritmética com void* não é permitida.', e.tok);
            e.t = tp; e.escala = tamanho(tp.to);
          } else e.t = tipoAritmetico(ta, tb);
        } else {
          if (!ehInteiro(ta) || !ehInteiro(tb)) erro(`Operador ${op} exige operandos inteiros.`, e.tok);
          e.t = (op === '<<' || op === '>>') ? promover(ta) : tipoAritmetico(ta, tb);
        }
        dobrar(e);
        break;
      }
      case 'atr': {
        anotar(e.a, f); anotar(e.b, f);
        exigirLvalue(e.a, 'Atribuição');
        if (e.a.t.k === 'struct') {
          // cópia de struct inteira: a = b, do mesmo tipo, com b endereçável
          if (e.op !== '=') erro(`Operador ${e.op} não se aplica a struct.`, e.tok);
          if (e.b.t !== e.a.t) erro(`Cópia de struct exige o mesmo tipo dos dois lados (${nomeTipo(e.a.t)} = ${nomeTipo(decai(e.b.t))}).`, e.tok);
          if (!ehLvalue(e.b)) erro('Cópia de struct: o lado direito precisa ser uma variável, elemento ou campo (não uma expressão).', e.tok);
          e.t = e.a.t; e.copia = tamanho(e.a.t);
          break;
        }
        verificarAtribuivel(e.a.t, e.b, e.tok);
        if (e.op !== '=' && e.a.t.k === 'ptr' && !['+=', '-='].includes(e.op)) erro(`Operador ${e.op} não se aplica a ponteiros.`, e.tok);
        e.t = e.a.t;
        break;
      }
      case 'cond': {
        anotar(e.c, f); anotar(e.a, f); anotar(e.b, f);
        const ta = decai(e.a.t), tb = decai(e.b.t);
        if (ta.k === 'struct' || tb.k === 'struct') erro('O operador ?: não aceita structs; use ponteiros (cond ? &a : &b).', e.tok);
        e.t = ta.k === 'ptr' ? ta : tb.k === 'ptr' ? tb : tipoAritmetico(ta, tb);
        if (e.c.const !== undefined && e.a.const !== undefined && e.b.const !== undefined) e.const = e.c.const ? e.a.const : e.b.const;
        break;
      }
      case 'chamada': {
        const s = funcoes.get(e.nome);
        if (!s) erro(globais.has(e.nome) ? `"${e.nome}" é uma variável, não uma função.` : `Função "${e.nome}" não declarada. Faltou #include <wakatta.h> (ou <wakatta_math.h>) ou um protótipo?`, e.tok);
        if (!f) erro('Chamada de função não é constante.', e.tok);
        const ps = s.t.params;
        if (e.args.length !== ps.length) erro(`${e.nome} espera ${ps.length} argumento(s), mas recebeu ${e.args.length}.`, e.tok);
        e.args.forEach((a, i) => { anotar(a, f); verificarAtribuivel(ps[i].tipo, a, a.tok); });
        e.sim = s; e.t = s.t.ret;
        f.temChamadas = true;
        break;
      }
      case 'idx': {
        // a[i]  ≡  *(a + i)
        anotar(e.a, f); anotar(e.i, f);
        let ta = decai(e.a.t), ti = decai(e.i.t);
        if (ti.k === 'ptr' && ehInteiro(ta)) { const x = e.a; e.a = e.i; e.i = x; ta = ti; ti = decai(e.i.t); }
        if (ta.k !== 'ptr') erro('Indexação [] exige vetor ou ponteiro.', e.tok);
        if (!ehInteiro(ti)) erro('O índice deve ser inteiro.', e.i.tok);
        if (ta.to.k === 'void') erro('Não é possível indexar void*.', e.tok);
        exigirCompleto(ta.to, e.tok, 'A indexação');
        e.t = alvoDe(e.a.t) || ta.to;
        e.t = ta.to;
        e.escala = tamanho(ta.to);
        break;
      }
      case 'pre': case 'pos': {
        anotar(e.e, f);
        exigirLvalue(e.e, e.op === '++' ? 'Incremento' : 'Decremento');
        e.t = e.e.t;
        if (e.t.k === 'struct') erro(`${e.op} não se aplica a struct.`, e.tok);
        if (e.t.k === 'ptr') exigirCompleto(e.t.to, e.tok, `${e.op} em ponteiro`);
        if (e.t.k === 'ptr' && e.t.to.k === 'void') erro('++/-- em void* não é permitido.', e.tok);
        break;
      }
      case 'cast': {
        anotar(e.e, f);
        resolverDims(e.t, e.tok);
        if (e.t.k === 'array') erro('Conversão para vetor não é permitida.', e.tok);
        if (e.t.k === 'struct' || decai(e.e.t).k === 'struct') erro('Conversão de/para struct não é permitida (converta ponteiros: (struct P*)p).', e.tok);
        if (e.e.const !== undefined && e.t.k !== 'void') e.const = e.t.k === 'char' ? e.e.const & 0xFF : e.e.const;
        break;
      }
      case 'sizeof': resolverDims(e.t, e.tok); exigirCompleto(e.t, e.tok, 'sizeof'); e.const = tamanho(e.t); e.t = T.uint; break;
      case 'sizeofe': anotar(e.e, f); exigirCompleto(e.e.t, e.tok, 'sizeof'); e.const = tamanho(e.e.t); e.t = T.uint; break;
      case 'campo': {
        anotar(e.a, f);
        let st;
        if (e.seta) {
          const ta = decai(e.a.t);
          if (ta.k !== 'ptr' || ta.to.k !== 'struct')
            erro(ta.k === 'struct' ? `"->" exige ponteiro para struct; para uma variável struct use "." (${e.a.nome || 's'}.${e.nome}).` : `"->" exige ponteiro para struct, mas o operando é ${nomeTipo(ta)}.`, e.tok);
          st = ta.to;
        } else {
          if (e.a.t.k !== 'struct') {
            const ta = decai(e.a.t);
            erro(ta.k === 'ptr' && ta.to.k === 'struct' ? `"." exige uma struct, mas o operando é um ponteiro; use "->" (${e.a.nome || 'p'}->${e.nome}).` : `"." exige uma struct, mas o operando é ${nomeTipo(ta)}.`, e.tok);
          }
          st = e.a.t;
        }
        exigirCompleto(st, e.tok, `O acesso ao campo "${e.nome}"`);
        const c = st.campos.find(k => k.nome === e.nome);
        if (!c) erro(`A struct ${st.tag} não tem o campo "${e.nome}" (campos: ${st.campos.map(k => k.nome).join(', ')}).`, e.tok);
        e.t = c.tipo; e.off = c.off;
        break;
      }
      case 'lista': erro('Lista entre chaves só é permitida em inicializadores de vetor.', e.tok); break;
      default: erro(`Expressão desconhecida (${e.n}).`, e.tok);
    }
    return e;
  }
  function tipoAritmetico(a, b) {
    const pa = promover(a), pb = promover(b);
    return (pa.uns && pa.k === 'int') || (pb.uns && pb.k === 'int') ? T.uint : T.int;
  }
  /** Dobra de constantes em operações binárias. */
  function dobrar(e) {
    const a = e.a.const, b = e.b.const;
    if (a === undefined || b === undefined || e.escala || e.difPtr) return;
    const sa = (e.t.uns || e.uns) ? a : (a << 16 >> 16), sb = (e.t.uns || e.uns) ? b : (b << 16 >> 16);
    let v;
    switch (e.op) {
      case '+': v = sa + sb; break; case '-': v = sa - sb; break; case '*': v = sa * sb; break;
      case '/': if (!sb) erro('Divisão por zero em expressão constante.', e.tok); v = Math.trunc(sa / sb); break;
      case '%': if (!sb) erro('Divisão por zero em expressão constante.', e.tok); v = sa % sb; break;
      case '&': v = a & b; break; case '|': v = a | b; break; case '^': v = a ^ b; break;
      case '<<': v = a << b; break; case '>>': v = e.t.uns ? a >>> b : sa >> b; break;
      case '==': v = +(a === b); break; case '!=': v = +(a !== b); break;
      case '<': v = +(sa < sb); break; case '>': v = +(sa > sb); break;
      case '<=': v = +(sa <= sb); break; case '>=': v = +(sa >= sb); break;
      case '&&': v = +(a && b); break; case '||': v = +(a || b); break;
      default: return;
    }
    e.const = v & 0xFFFF;
  }

  // inicializadores globais
  for (const s of ordemGlobais) {
    if (!s.init || s.local) continue;
    anotarInit(s.t, s.init, s.tok);
  }

  const main = funcoes.get('main');
  if (!main || !main.def) erro('O programa precisa de uma função main().', { linha: 1, coluna: 1 });

  return { globais: ordemGlobais, funcoes, strings };
}
