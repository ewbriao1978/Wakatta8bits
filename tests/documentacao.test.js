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

test('há os capítulos 00 a 29, FAQ e glossário', () => {
  for (let n = 0; n <= 29; n++) {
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
    for (const [, alvo] of md.matchAll(/\]\(([^)#\s]+\.md)(?:#[\w-]+)?\)/g)) {
      assert.ok(existsSync(new URL(alvo, DIR)), `link quebrado para ${alvo}`);
    }
  });
}

test('bloco indentado com "|" não trava e vira código', () => {
  const html = markdownParaHtml('Texto.\n\n    | CPU |\n    +-----+\n\nFim.');
  assert.match(html, /<pre><code>\| CPU \|\n\+-----\+<\/code><\/pre>/);
});

test('título com {#id} vira âncora; link "cap.md#id" vira "#cap:id"', () => {
  const html = markdownParaHtml('## 08 — Sprite {#c-08}\n\nVeja [aqui](25-exemplos-c-passo-a-passo.md#c-08) e [ali](24-sprites-tiles-e-paletas.md).');
  assert.match(html, /<h2 id="c-08">08 — Sprite<\/h2>/);
  assert.match(html, /href="#25-exemplos-c-passo-a-passo:c-08"/);
  assert.match(html, /href="#24-sprites-tiles-e-paletas"/);
});

// Todo exemplo C e todo jogo tem uma seção passo a passo ({#c-NN} / {#jogo-NN}),
// que o botão 📖 da IDE abre (campo "guia" gerado por tools/build.mjs).
test('cada exemplo (C e Assembly) e cada jogo tem sua seção passo a passo', () => {
  const ancoras = new Set();
  for (const f of arquivos) for (const m of readFileSync(new URL(f, DIR), 'utf8').matchAll(/\{#([\w-]+)\}\s*$/gm)) ancoras.add(m[1]);
  for (const [pasta, prefixo] of [['../examples/c/', 'c'], ['../examples/asm/', 'asm'], ['../games/', 'jogo']]) {
    for (const f of readdirSync(new URL(pasta, import.meta.url)).filter((x) => /\.(c|asm)$/.test(x))) {
      const chave = `${prefixo}-${f.slice(0, 2)}`;
      assert.ok(ancoras.has(chave), `falta a seção {#${chave}} para ${f}`);
    }
  }
});

// Os programas completos dos guias (blocos que começam com #include) precisam
// compilar e rodar: o capítulo 24 é usado para construir um sprite ao vivo em aula.
const { compilarC } = await import('../src/compiler/compilador.js');
const { Machine } = await import('../src/core/machine.js');
for (const f of arquivos.filter((x) => /^2[4-689]-/.test(x))) {
  const md = readFileSync(new URL(f, DIR), 'utf8');
  const programas = [...md.matchAll(/```c\n([\s\S]*?)```/g)].map((m) => m[1]).filter((c) => c.trimStart().startsWith('#include'));
  programas.forEach((fonte, k) => {
    test(`docs/${f}: programa ${k + 1} compila e executa`, () => {
      const r = compilarC(fonte);
      const m = new Machine(); m.carregar(r.programa);
      for (let q = 0; q < 30; q++) {
        m.entrada.definir(0, q > 10 ? 0x01 : 0);         /* segura → a partir do quadro 11 */
        const p = m.executarQuadro();
        assert.ok(p.tipo === 'quadro' || p.tipo === 'hlt', `parou com ${JSON.stringify(p)}`);
        if (p.tipo !== 'quadro') break;
      }
    });
  });
}
