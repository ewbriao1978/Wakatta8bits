// =============================================================================
// Wakatta8bits — Testes da documentação (renderizador Markdown e links)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Garante que todo capítulo renderiza (sem laço infinito), que as tabelas têm
// o mesmo número de colunas em todas as linhas e que os links internos existem.
// =============================================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

globalThis.window ??= { addEventListener() {} };   // o módulo registra um evento de página
const { markdownParaHtml } = await import('../src/ide/documentacao.js');

const DIR = new URL('../docs/', import.meta.url);
const arquivos = readdirSync(DIR).filter((f) => f.endsWith('.md'));

test('há os capítulos 00 a 23, FAQ e glossário', () => {
  for (let n = 0; n <= 23; n++) {
    const p = String(n).padStart(2, '0') + '-';
    assert.ok(arquivos.some((f) => f.startsWith(p)), `falta o capítulo ${p}`);
  }
  assert.ok(arquivos.includes('faq.md') && arquivos.includes('glossario.md'));
});

for (const f of arquivos) {
  test(`docs/${f}: renderiza, tabelas consistentes, links válidos`, () => {
    const md = readFileSync(new URL(f, DIR), 'utf8');
    const html = markdownParaHtml(md);
    assert.ok(html.length > 100);
    for (const t of html.match(/<table[\s\S]*?<\/table>/g) || []) {
      const linhas = t.match(/<tr>[\s\S]*?<\/tr>/g);
      const n = (linhas[0].match(/<t[hd]>/g) || []).length;
      for (const l of linhas) assert.equal((l.match(/<t[hd]>/g) || []).length, n, `tabela irregular: ${l.replace(/<[^>]+>/g, ' ').slice(0, 60)}`);
    }
    for (const [, alvo] of md.matchAll(/\]\(([^)#\s]+\.md)\)/g)) {
      assert.ok(existsSync(new URL(alvo, DIR)), `link quebrado para ${alvo}`);
    }
  });
}

test('bloco indentado com "|" não trava e vira código', () => {
  const html = markdownParaHtml('Texto.\n\n    | CPU |\n    +-----+\n\nFim.');
  assert.match(html, /<pre><code>\| CPU \|\n\+-----\+<\/code><\/pre>/);
});
