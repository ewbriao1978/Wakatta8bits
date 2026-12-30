#!/usr/bin/env node
// =============================================================================
// Wakatta8bits — Build (sem dependências)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// 1) Gera src/generated/assets.js com a biblioteca C, os exemplos e a documentação.
// 2) Empacota os módulos ES de src/ em dist/wakatta8bits.js, um script clássico
//    que funciona até abrindo o HTML por duplo clique (file://), sem servidor.
//    O empacotador é propositalmente simples: remove import/export e verifica
//    que nenhum nome de nível superior se repete entre módulos.
// Uso: node tools/build.mjs
// =============================================================================
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, relative, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (p) => readFileSync(join(RAIZ, p), 'utf8');

function listar(dir, filtro) {
  const abs = join(RAIZ, dir);
  if (!existsSync(abs)) return [];
  const out = [];
  for (const n of readdirSync(abs).sort()) {
    const p = join(abs, n);
    if (statSync(p).isDirectory()) out.push(...listar(relative(RAIZ, p), filtro));
    else if (filtro(n)) out.push(relative(RAIZ, p).split('\\').join('/'));
  }
  return out;
}

// ------------------------------------------------------------------ 1) assets
/** Metadados no cabeçalho do exemplo: linhas "Título:", "Modo:", "Nível:". */
function metadados(texto, caminho) {
  const pega = (chave) => { const m = new RegExp(`(?:;|//|\\*)\\s*${chave}:\\s*(.+)`, 'i').exec(texto); return m ? m[1].trim() : null; };
  return {
    caminho,
    titulo: pega('Título') || basename(caminho),
    modo: pega('Modo') || (caminho.includes('/asm/') ? 'assembly' : caminho.includes('/jogos/') ? 'jogos' : 'c'),
    linguagem: extname(caminho) === '.asm' ? 'asm' : 'c',
    texto,
  };
}
const exemplos = [...listar('examples', n => /\.(asm|c)$/.test(n)), ...listar('games', n => /\.(asm|c)$/.test(n))]
  .map(c => metadados(ler(c), c));
const documentos = listar('docs', n => n.endsWith('.md')).map(c => {
  const t = ler(c);
  return { caminho: c, titulo: (/^#\s+(.+)$/m.exec(t) || [null, basename(c)])[1], texto: t };
});
// Guia passo a passo de cada exemplo: um título "## … {#c-08}" (examples/c/08-…),
// "{#jogo-01}" (games/01-…) ou "{#asm-05}" num capítulo vira o campo "guia" =
// "capitulo:ancora", que o botão 📖 Passo a passo da IDE abre em docs.html.
const ancoras = new Map();
for (const d of documentos) {
  const id = d.caminho.replace(/^docs\//, '').replace(/\.md$/, '').replace(/\//g, '-');
  for (const m of d.texto.matchAll(/^#{1,4}\s.*\{#([\w-]+)\}\s*$/gm)) ancoras.set(m[1], `${id}:${m[1]}`);
}
for (const e of exemplos) {
  const m = /^(examples\/(c|asm)|games)\/(\d+)-/.exec(e.caminho);
  const chave = m && `${m[1] === 'games' ? 'jogo' : m[2]}-${m[3]}`;
  if (chave && ancoras.has(chave)) e.guia = ancoras.get(chave);
}
const assets = `// ARQUIVO GERADO por tools/build.mjs — não edite à mão.
// Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
export const BIBLIOTECA = ${JSON.stringify(Object.fromEntries(listar('lib', n => /\.[ch]$/.test(n)).map(c => [basename(c), ler(c)])))};
export const EXEMPLOS = ${JSON.stringify(exemplos)};
export const DOCUMENTOS = ${JSON.stringify(documentos)};
`;
mkdirSync(join(RAIZ, 'src/generated'), { recursive: true });
writeFileSync(join(RAIZ, 'src/generated/assets.js'), assets);

// ------------------------------------------------------------------ 2) pacote
const MODULOS = [
  'src/core/isa.js', 'src/core/fonte.js', 'src/core/ppu.js', 'src/core/apu.js', 'src/core/cpu.js', 'src/core/machine.js',
  'src/tools/assembler.js', 'src/tools/disasm.js',
  'src/generated/assets.js',
  'src/compiler/lexer.js', 'src/compiler/parser.js', 'src/compiler/sema.js', 'src/compiler/codegen.js',
  'src/compiler/runtime.js', 'src/compiler/otimizador.js', 'src/compiler/otimizador_total.js', 'src/compiler/compilador.js',
  ...listar('src/platform', n => n.endsWith('.js')),
  ...listar('src/ide', n => n.endsWith('.js')).filter(p => !p.endsWith('/main.js')),
  ...listar('src/ide', n => n === 'main.js'),
];
// módulos com nomes internos curtos (A, X, REG...): ficam numa função própria e só o nome dado sai
const ISOLADOS = { 'src/compiler/otimizador_total.js': 'otimizarTudo' };
const nomes = new Map();
let corpo = '';
for (const m of MODULOS) {
  let t = ler(m);
  t = t.replace(/^import\s[^;]*;\s*$/gm, '')
    .replace(/^export\s*\{[^}]*\};?\s*$/gm, '')
    .replace(/^export\s+(const|let|function|class|async function)\s/gm, '$1 ');
  if (ISOLADOS[m]) t = `const ${ISOLADOS[m]} = (function () {\n${t}\nreturn ${ISOLADOS[m]};\n})();`;
  for (const mm of (ISOLADOS[m] ? t.split('\n')[0] : t).matchAll(/^(?:const|let|function|class|async function)\s+([A-Za-z_$][\w$]*)/gm)) {
    if (nomes.has(mm[1])) throw new Error(`Nome repetido no pacote: "${mm[1]}" em ${m} e ${nomes.get(mm[1])}`);
    nomes.set(mm[1], m);
  }
  corpo += `\n// ===== ${m} =====\n${t}\n`;
}
const exportar = ['Machine', 'montar', 'ErroMontagem', 'formatarListagem', 'desmontar', 'desmontarFaixa', 'compilarC', 'ErroC',
  'OPCODES', 'INSTRUCOES', 'MODES', 'MAPA', 'REG', 'TEMPO', 'PALETA_MESTRA', 'EXEMPLOS', 'DOCUMENTOS', 'BIBLIOTECA', 'hex']
  .filter(n => nomes.has(n));
const pacote = `/* Wakatta8bits — Laboratório de Arquitetura de Computadores e Desenvolvimento de Jogos
 * Desenvolvido por Prof. Dr. Eduardo Wenzel Brião. Licença MIT (ver LICENSE).
 * ARQUIVO GERADO por tools/build.mjs a partir de src/ — não edite à mão. */
(function () {
'use strict';
${corpo}
window.Wakatta = { ${exportar.join(', ')} };
})();
`;
mkdirSync(join(RAIZ, 'dist'), { recursive: true });
writeFileSync(join(RAIZ, 'dist/wakatta8bits.js'), pacote);
console.log(`assets: ${exemplos.length} exemplos (${exemplos.filter(e => e.guia).length} com guia passo a passo), ${documentos.length} documentos`);
console.log(`pacote: dist/wakatta8bits.js (${(pacote.length / 1024).toFixed(0)} KB, ${MODULOS.length} módulos)`);
