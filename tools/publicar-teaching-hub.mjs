#!/usr/bin/env node
// =============================================================================
// Wakatta8bits — Copia o site pronto para o Teaching Hub
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Copia apenas o que o navegador usa (páginas, dist/, styles/, assets/, LICENSE)
// para <teaching-hub>/docs/OC/wakatta8bits/ e acrescenta, só na cópia, um link
// "← Voltar" para a página da disciplina de Organização de Computadores.
// Rode `node tools/build.mjs` antes.
// Uso: node tools/publicar-teaching-hub.mjs [caminho-do-teaching-hub]
// =============================================================================
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const HUB = process.argv[2] || join(homedir(), 'teaching-hub');
const DESTINO = join(HUB, 'docs/OC/wakatta8bits');
if (!existsSync(join(HUB, 'data/disciplines.js'))) throw new Error(`Teaching Hub não encontrado em ${HUB}`);

rmSync(DESTINO, { recursive: true, force: true });
mkdirSync(DESTINO, { recursive: true });
for (const item of ['index.html', 'ide.html', 'docs.html', 'LICENSE', 'dist', 'styles', 'assets']) {
  cpSync(join(RAIZ, item), join(DESTINO, item), { recursive: true });
}

// Link "← Voltar" (volta à página anterior do portal; sem JS, abre a disciplina)
const VOLTAR = '<a class="botao" href="../../../disciplina.html?d=orgcomp" title="Voltar à disciplina de Organização de Computadores" ' +
  'onclick="try{if(new URL(document.referrer).origin===location.origin&&history.length>1){history.back();return false}}catch(e){}">← Voltar</a>';
const p = join(DESTINO, 'index.html');
const html = readFileSync(p, 'utf8');
const marca = '<nav><a class="botao" href="docs.html">';
if (!html.includes(marca)) throw new Error('index.html mudou: não achei onde pôr o link Voltar');
writeFileSync(p, html.replace(marca, '<nav>' + VOLTAR + '<a class="botao" href="docs.html">'));

console.log(`Wakatta8bits copiado para ${DESTINO}`);
