// =============================================================================
// Wakatta C — Analisador léxico e pré-processador simplificado
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Etapa 1 do pipeline: código-fonte → tokens.
// O pré-processador trata #include <wakatta.h>, #define NOME valor (macros sem
// parâmetros), #undef, #ifdef/#ifndef/#else/#endif. Linhas de diretiva viram
// linhas vazias, preservando a numeração para as mensagens de erro.
// =============================================================================

export class ErroC extends Error {
  constructor(msg, tok, arquivo) {
    const l = tok?.linha ?? 0, c = tok?.coluna ?? 0;
    super(`${arquivo || tok?.arq || 'programa.c'}:${l}:${c}: ${msg}`);
    this.name = 'ErroC';
    this.linha = l; this.coluna = c; this.arquivo = arquivo || tok?.arq || 'programa.c';
    this.msgCurta = msg;
  }
}

export const PALAVRAS_CHAVE = new Set([
  'int', 'char', 'void', 'unsigned', 'signed', 'const', 'volatile', 'static', 'if', 'else', 'while',
  'do', 'for', 'return', 'break', 'continue', 'sizeof', 'asm',
  // reconhecidas para dar mensagem clara de "não suportado":
  'struct', 'union', 'enum', 'switch', 'case', 'default', 'goto', 'typedef', 'long', 'short', 'float', 'double', 'extern',
]);

const OPERADORES = ['<<=', '>>=', '...', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=',
  '+', '-', '*', '/', '%', '&', '|', '^', '~', '!', '<', '>', '=', '?', ':', ';', ',', '.', '(', ')', '[', ']', '{', '}'];

function escape(ch, tok, arq) {
  const m = { n: 10, t: 9, r: 13, 0: 0, '\\': 92, "'": 39, '"': 34, a: 7, b: 8 };
  if (ch in m) return m[ch];
  throw new ErroC(`Sequência de escape desconhecida: \\${ch}`, tok, arq);
}

/** Converte texto em tokens: {k, v, linha, coluna, arq}. */
export function lex(fonte, arq = 'programa.c') {
  const toks = [];
  let i = 0, linha = 1, col = 1;
  const n = fonte.length;
  const avanca = (k) => { for (let j = 0; j < k; j++) { if (fonte[i] === '\n') { linha++; col = 1; } else col++; i++; } };
  while (i < n) {
    const c = fonte[i];
    if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { avanca(1); continue; }
    if (c === '/' && fonte[i + 1] === '/') { while (i < n && fonte[i] !== '\n') avanca(1); continue; }
    if (c === '/' && fonte[i + 1] === '*') {
      const ini = { linha, coluna: col };
      avanca(2);
      while (i < n && !(fonte[i] === '*' && fonte[i + 1] === '/')) avanca(1);
      if (i >= n) throw new ErroC('Comentário /* sem fechamento */.', ini, arq);
      avanca(2); continue;
    }
    const tok = { linha, coluna: col, arq };
    if (/[0-9]/.test(c)) {
      const m = /^(0[xX][0-9a-fA-F]+|0[bB][01]+|\d+)[uUlL]*/.exec(fonte.slice(i, i + 40));
      const t = m[1];
      const v = /^0[xX]/.test(t) ? parseInt(t.slice(2), 16) : /^0[bB]/.test(t) ? parseInt(t.slice(2), 2)
        : (t.length > 1 && t[0] === '0') ? parseInt(t, 8) : parseInt(t, 10);
      if (/[a-zA-Z_]/.test(fonte[i + m[0].length] || '')) throw new ErroC(`Número mal formado perto de "${fonte.slice(i, i + 8)}".`, tok, arq);
      toks.push({ ...tok, k: 'num', v, txt: m[0] });
      avanca(m[0].length); continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_]\w*/.exec(fonte.slice(i, i + 64));
      const w = m[0];
      toks.push({ ...tok, k: PALAVRAS_CHAVE.has(w) ? 'kw' : 'id', v: w });
      avanca(w.length); continue;
    }
    if (c === "'") {
      avanca(1);
      let v;
      if (fonte[i] === '\\') { avanca(1); v = escape(fonte[i], tok, arq); avanca(1); }
      else { v = fonte.charCodeAt(i); avanca(1); }
      if (fonte[i] !== "'") throw new ErroC('Caractere literal mal formado (use aspas simples com 1 caractere).', tok, arq);
      avanca(1);
      toks.push({ ...tok, k: 'num', v, txt: 'char' });
      continue;
    }
    if (c === '"') {
      avanca(1);
      let s = '';
      while (i < n && fonte[i] !== '"') {
        if (fonte[i] === '\n') throw new ErroC('Texto (string) sem aspas de fechamento.', tok, arq);
        if (fonte[i] === '\\') { avanca(1); s += String.fromCharCode(escape(fonte[i], tok, arq)); avanca(1); }
        else { s += fonte[i]; avanca(1); }
      }
      if (i >= n) throw new ErroC('Texto (string) sem aspas de fechamento.', tok, arq);
      avanca(1);
      // concatenação de literais adjacentes: "abc" "def"
      const ult = toks[toks.length - 1];
      if (ult && ult.k === 'str') ult.v += s; else toks.push({ ...tok, k: 'str', v: s });
      continue;
    }
    const op = OPERADORES.find(o => fonte.startsWith(o, i));
    if (!op) throw new ErroC(`Caractere inesperado: "${c}"`, tok, arq);
    toks.push({ ...tok, k: 'op', v: op });
    avanca(op.length);
  }
  toks.push({ k: 'eof', v: 'fim do arquivo', linha, coluna: col, arq });
  return toks;
}

/**
 * Pré-processa e tokeniza.
 * @param fonte  texto
 * @param arq    nome do arquivo (mensagens)
 * @param incluir função(nome) → {texto, arq} | null  (arquivos de cabeçalho)
 * @param macros Map compartilhado de macros
 */
export function preprocessar(fonte, arq, incluir, macros = new Map(), incluidos = new Set()) {
  const linhas = fonte.split(/\r?\n/);
  const saida = [];
  const pilha = [];               // condicionais: true = ativo
  const ativo = () => pilha.every(Boolean);
  const prefixo = [];             // tokens dos cabeçalhos incluídos
  linhas.forEach((l, idx) => {
    const m = /^\s*#\s*(\w+)\s*(.*)$/.exec(l);
    if (!m) { saida.push(ativo() ? l : ''); return; }
    saida.push('');
    const [, dir, resto] = m;
    const tok = { linha: idx + 1, coluna: 1, arq };
    if (dir === 'ifdef' || dir === 'ifndef') { const def = macros.has(resto.trim()); pilha.push(dir === 'ifdef' ? def : !def); return; }
    if (dir === 'else') { if (!pilha.length) throw new ErroC('#else sem #ifdef.', tok); pilha[pilha.length - 1] = !pilha[pilha.length - 1]; return; }
    if (dir === 'endif') { if (!pilha.length) throw new ErroC('#endif sem #ifdef.', tok); pilha.pop(); return; }
    if (!ativo()) return;
    if (dir === 'include') {
      const mm = /^[<"]([\w./-]+)[>"]/.exec(resto.trim());
      if (!mm) throw new ErroC('Uso: #include <arquivo.h>', tok);
      if (incluidos.has(mm[1])) return;             // proteção contra inclusão dupla
      incluidos.add(mm[1]);
      const inc = incluir(mm[1]);
      if (!inc) throw new ErroC(`Arquivo de cabeçalho não encontrado: ${mm[1]}`, tok);
      const r = preprocessar(inc.texto, inc.arq, incluir, macros, incluidos);
      prefixo.push(...r.tokens.slice(0, -1));
      return;
    }
    if (dir === 'define') {
      const md = /^([A-Za-z_]\w*)(\()?\s*(.*)$/.exec(resto);
      if (!md) throw new ErroC('Uso: #define NOME valor', tok);
      if (md[2]) throw new ErroC('Macros com parâmetros não são suportadas nesta versão (use uma função).', tok);
      const corpo = lex(md[3].replace(/\/\/.*$/, ''), arq).slice(0, -1).map(t => ({ ...t, linha: idx + 1 }));
      macros.set(md[1], corpo);
      return;
    }
    if (dir === 'undef') { macros.delete(resto.trim()); return; }
    if (dir === 'pragma') return;
    throw new ErroC(`Diretiva de pré-processador não suportada: #${dir}`, tok);
  });
  if (pilha.length) throw new ErroC('#ifdef sem #endif.', { linha: linhas.length, coluna: 1, arq });
  const toks = lex(saida.join('\n'), arq);
  return { tokens: [...prefixo, ...expandir(toks, macros)], macros };
}

/** Substitui identificadores que são macros (com proteção contra recursão). */
function expandir(toks, macros, emExpansao = new Set()) {
  const out = [];
  for (const t of toks) {
    if (t.k === 'id' && macros.has(t.v) && !emExpansao.has(t.v)) {
      emExpansao.add(t.v);
      const corpo = macros.get(t.v).map(x => ({ ...x, linha: t.linha, coluna: t.coluna, arq: t.arq }));
      out.push(...expandir(corpo, macros, emExpansao));
      emExpansao.delete(t.v);
    } else out.push(t);
  }
  return out;
}
