// =============================================================================
// Wakatta8bits — Utilitários da interface: tema, fonte, armazenamento, realce
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// =============================================================================
import { MNEMONICOS, APELIDOS, REG } from '../core/isa.js';

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
export const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** localStorage protegido (pode falhar em janela anônima ou ser bloqueado). */
export const guardar = {
  ler(chave, padrao = null) { try { const v = localStorage.getItem(chave); return v === null ? padrao : JSON.parse(v); } catch (_) { return padrao; } },
  gravar(chave, valor) { try { localStorage.setItem(chave, JSON.stringify(valor)); return true; } catch (_) { return false; } },
};

// --------------------------------------------------------------- tema e fonte (ADR-010)
const ESCALAS = [0.8, 0.9, 1, 1.12, 1.25, 1.4, 1.6, 1.8];

export function aplicarPreferencias() {
  const tema = guardar.ler('wakatta.tema', 'claro');
  document.documentElement.dataset.tema = tema === 'escuro' ? 'escuro' : 'claro';
  const esc = guardar.ler('wakatta.escala', 1);
  document.documentElement.style.setProperty('--escala', ESCALAS.includes(esc) ? esc : 1);
}

/** Liga os botões de tema e de tamanho de fonte presentes na página. */
export function ligarAcessibilidade() {
  aplicarPreferencias();
  const btTema = $('#bt-tema');
  const atualizar = () => {
    const escuro = document.documentElement.dataset.tema === 'escuro';
    if (btTema) {
      btTema.textContent = escuro ? '☀ Claro' : '☾ Escuro';
      btTema.title = escuro ? 'Mudar para o tema claro' : 'Mudar para o tema escuro';
      btTema.setAttribute('aria-pressed', String(escuro));
    }
    const esc = Number(getComputedStyle(document.documentElement).getPropertyValue('--escala')) || 1;
    const rot = $('#rot-escala'); if (rot) rot.textContent = Math.round(esc * 100) + '%';
  };
  if (btTema) btTema.onclick = () => {
    const novo = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro';
    document.documentElement.dataset.tema = novo;
    guardar.gravar('wakatta.tema', novo);
    atualizar();
  };
  const mudarEscala = (d) => {
    const atual = Number(getComputedStyle(document.documentElement).getPropertyValue('--escala')) || 1;
    let i = ESCALAS.findIndex(x => Math.abs(x - atual) < 0.01); if (i < 0) i = 2;
    i = Math.max(0, Math.min(ESCALAS.length - 1, i + d));
    document.documentElement.style.setProperty('--escala', ESCALAS[i]);
    guardar.gravar('wakatta.escala', ESCALAS[i]);
    atualizar();
    window.dispatchEvent(new Event('resize'));
  };
  const menos = $('#bt-fonte-menos'), mais = $('#bt-fonte-mais');
  if (menos) menos.onclick = () => mudarEscala(-1);
  if (mais) mais.onclick = () => mudarEscala(1);
  atualizar();
}

/** Baixa um arquivo de texto. */
export function baixar(nome, texto) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
  a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// --------------------------------------------------------------- realce de sintaxe
const PAL_C_CHAVE = new Set(['if', 'else', 'while', 'do', 'for', 'return', 'break', 'continue', 'sizeof', 'asm', 'static', 'const', 'volatile', 'switch', 'case', 'default', 'typedef']);
const PAL_C_TIPO = new Set(['int', 'char', 'void', 'unsigned', 'signed', 'struct', 'enum']);
const MN = new Set([...Object.keys(MNEMONICOS), ...Object.keys(APELIDOS)]);

function span(cls, txt) { return `<span class="${cls}">${escHtml(txt)}</span>`; }

export function realcarAsm(texto) {
  return texto.split('\n').map((linha) => {
    let out = '', i = 0;
    const re = /(;.*|\/\/.*)|("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])')|(\$[0-9A-Fa-f]+|0[xX][0-9A-Fa-f]+|%[01]+|\b\d+\b)|(@?[A-Za-z_.][\w.@]*:?)|(\s+)|(.)/g;
    let m, primeiraPalavra = true;
    while ((m = re.exec(linha))) {
      const [t] = m;
      if (m[1]) out += span('tk-com', t);
      else if (m[2]) out += span('tk-str', t);
      else if (m[3]) out += span('tk-num', t);
      else if (m[4]) {
        if (t.endsWith(':')) out += span('tk-rot', t);
        else if (t[0] === '.') out += span('tk-dir', t);
        else if (primeiraPalavra && MN.has(t.toUpperCase())) out += span('tk-mn', t);
        else if (t in REG) out += span('tk-tipo', t);
        else out += escHtml(t);
        if (!t.endsWith(':')) primeiraPalavra = false;
      } else out += escHtml(t);
      i += t.length;
    }
    return out;
  }).join('\n');
}

export function realcarC(texto, funcoesLib = new Set()) {
  let out = '';
  const re = /(\/\*[\s\S]*?(?:\*\/|(?![\s\S]))|\/\/[^\n]*)|(^[ \t]*#[^\n]*)|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(\b0[xX][0-9a-fA-F]+\b|\b\d+\b)|([A-Za-z_]\w*)|([\s\S])/gm;
  let m;
  while ((m = re.exec(texto))) {
    const [t] = m;
    if (m[1]) out += span('tk-com', t);
    else if (m[2]) out += span('tk-pp', t);
    else if (m[3]) out += span('tk-str', t);
    else if (m[4]) out += span('tk-num', t);
    else if (m[5]) {
      if (PAL_C_TIPO.has(t)) out += span('tk-tipo', t);
      else if (PAL_C_CHAVE.has(t)) out += span('tk-chave', t);
      else if (funcoesLib.has(t)) out += span('tk-fun', t);
      else if (/^[A-Z][A-Z0-9_]+$/.test(t)) out += span('tk-num', t);
      else out += escHtml(t);
    } else out += escHtml(t);
  }
  return out;
}
