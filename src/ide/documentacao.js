// =============================================================================
// Wakatta8bits — Visualizador da documentação (docs/*.md embutidos no pacote)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Conversor de Markdown mínimo (títulos, listas, tabelas, código, citações,
// ênfase, links) — suficiente para os capítulos do projeto, sem dependências.
// =============================================================================
import { DOCUMENTOS } from '../generated/assets.js';
import { $, escHtml } from './util.js';

function mdEmLinha(t) {
  return escHtml(t)
    .replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, url) => {
      const m = /^(?:\.\/)?(?:docs\/)?([\w-]+)\.md(?:#([\w-]+))?$/.exec(url);
      if (m) return `<a href="#${m[1]}${m[2] ? ':' + m[2] : ''}">${txt}</a>`;
      if (/^(https?:|#|ide\.html|index\.html|docs\.html)/.test(url)) return `<a href="${url}"${url.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${txt}</a>`;
      return txt;
    });
}

export function markdownParaHtml(md) {
  const linhas = md.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0;
  const ancora = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
  while (i < linhas.length) {
    const l = linhas[i];
    if (/^```/.test(l)) {
      const buf = []; i++;
      while (i < linhas.length && !/^```/.test(linhas[i])) buf.push(linhas[i++]);
      i++; out.push(`<pre><code>${escHtml(buf.join('\n'))}</code></pre>`); continue;
    }
    // bloco de código indentado (4 espaços ou tab), como no Markdown padrão
    if (/^( {4}|\t)/.test(l) && l.trim()) {
      const buf = [];
      while (i < linhas.length && (/^( {4}|\t)/.test(linhas[i]) || (!linhas[i].trim() && i + 1 < linhas.length && /^( {4}|\t)\S*/.test(linhas[i + 1]) && linhas[i + 1].trim()))) {
        buf.push(linhas[i++].replace(/^( {4}|\t)/, ''));
      }
      out.push(`<pre><code>${escHtml(buf.join('\n'))}</code></pre>`); continue;
    }
    let m;
    if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) {
      // "## Título {#id}" define a âncora explicitamente (usada pelo botão 📖 da IDE)
      const n = m[1].length, ex = /^(.*?)\s*\{#([\w-]+)\}\s*$/.exec(m[2]);
      const texto = ex ? ex[1] : m[2], id = ex ? ex[2] : ancora(m[2]);
      out.push(`<h${n} id="${id}">${mdEmLinha(texto)}</h${n}>`); i++; continue;
    }
    if (/^\s*\|/.test(l) && i + 1 < linhas.length && /^\s*\|?\s*:?-{2,}/.test(linhas[i + 1])) {
      const cel = (x) => x.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => mdEmLinha(c.trim().replace(/\\\|/g, '|')));
      let h = '<table><thead><tr>' + cel(l).map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>';
      i += 2;
      while (i < linhas.length && /^\s*\|/.test(linhas[i])) { h += '<tr>' + cel(linhas[i]).map(c => `<td>${c}</td>`).join('') + '</tr>'; i++; }
      out.push(h + '</tbody></table>'); continue;
    }
    if (/^>\s?/.test(l)) {
      const buf = [];
      while (i < linhas.length && /^>\s?/.test(linhas[i])) buf.push(linhas[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${markdownParaHtml(buf.join('\n'))}</blockquote>`); continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordenada = /^\s*\d+\./.test(l), itens = [];
      while (i < linhas.length && /^\s*([-*]|\d+\.)\s+/.test(linhas[i])) {
        let it = linhas[i++].replace(/^\s*([-*]|\d+\.)\s+/, '');
        while (i < linhas.length && /^\s{2,}\S/.test(linhas[i]) && !/^\s*([-*]|\d+\.)\s+/.test(linhas[i])) it += ' ' + linhas[i++].trim();
        itens.push(`<li>${mdEmLinha(it)}</li>`);
      }
      out.push(ordenada ? `<ol>${itens.join('')}</ol>` : `<ul>${itens.join('')}</ul>`); continue;
    }
    if (/^---+\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (!l.trim()) { i++; continue; }
    const buf = [];
    while (i < linhas.length && linhas[i].trim() && !/^(#{1,4}\s|```|>|\s*([-*]|\d+\.)\s|\s*\|)/.test(linhas[i])) buf.push(linhas[i++]);
    if (!buf.length) buf.push(linhas[i++]);       // garante progresso (ex.: linha "|" que não é tabela)
    out.push(`<p>${mdEmLinha(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

function iniciarDocs() {
  const area = $('#doc'), indice = $('#indice-docs');
  if (!area || !indice) return;
  const ids = DOCUMENTOS.map(d => d.caminho.replace(/^docs\//, '').replace(/\.md$/, '').replace(/\//g, '-'));
  const desenharIndice = (filtro = '') => {
    const f = filtro.toLowerCase();
    indice.innerHTML = DOCUMENTOS.map((d, k) => (!f || (d.titulo + d.texto).toLowerCase().includes(f))
      ? `<a href="#${ids[k]}" data-k="${k}">${escHtml(d.titulo)}</a>` : '').join('');
    marcar();
  };
  // O endereço é "#capitulo" ou "#capitulo:ancora" (seção dentro do capítulo).
  const docDoHash = () => decodeURIComponent(location.hash.slice(1)).split(':')[0];
  const marcar = () => { const id = docDoHash() || ids[0]; for (const a of indice.querySelectorAll('a')) a.classList.toggle('ativo', a.getAttribute('href') === '#' + id); };
  let atual = -1;
  const mostrar = () => {
    const [doc, sec] = decodeURIComponent(location.hash.slice(1)).split(':');
    let k = ids.indexOf(doc); if (k < 0) k = 0;
    if (!DOCUMENTOS.length) { area.innerHTML = '<p>Nenhum documento embutido. Rode <code>node tools/build.mjs</code>.</p>'; return; }
    if (k !== atual) {
      area.innerHTML = markdownParaHtml(DOCUMENTOS[k].texto);
      document.title = DOCUMENTOS[k].titulo + ' — Wakatta8bits';
      atual = k;
    }
    marcar();
    const alvo = sec && document.getElementById(sec);
    if (alvo) alvo.scrollIntoView(); else window.scrollTo(0, 0);
  };
  $('#busca-docs').addEventListener('input', (e) => desenharIndice(e.target.value));
  window.addEventListener('hashchange', mostrar);
  desenharIndice(); mostrar();
}
window.addEventListener('DOMContentLoaded', iniciarDocs);
