// =============================================================================
// CURTO-CIRCUITO — monta games/10-curto-circuito.c a partir de modelo.c, das rotinas
// em Assembly (motor.mjs), dos desenhos (arte.mjs) e das fases (fases.mjs).
// Uso: node tools/curto-circuito/montar.mjs       Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// =============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import * as A from './arte.mjs';
import * as M from './motor.mjs';
import { gerarFases, codificar, MUNDOS, TRIOS } from './fases.mjs';
import { compilarC } from '../../src/compiler/compilador.js';

const t = M.tabela, D = [], fases = gerarFases();
const zip = (f, tams) => A.compactar(A.desenhos(f, tams));
const nomes = Object.keys(A.INIMIGOS);
D.push('/* desenhos dos inimigos (metade direita, 32 x 64 pixels), compactados */');
nomes.forEach((n) => D.push(t('D_' + n, 'char', zip(A.INIMIGOS[n], [[64, 64]]))));
D.push(`char* D_INIMIGO[8] = { ${nomes.map((n) => 'D_' + n).join(', ')} };`);
for (const [n, f] of Object.entries({ KIT: 'kit', PILHA: 'pilha', CARTAO: 'cartao', ESCUDO: 'escudo', PECA: 'arma' })) D.push(t('D_' + n, 'char', zip(A.ITENS[f], A.TAM_ITEM)));
D.push(t('D_TIRO', 'char', zip(A.EXTRAS.tiro, [[14, 16]])), t('D_MIRA', 'char', zip(A.EXTRAS.mira, [[16, 16]])));
for (const n of ['pulsador', 'dispersor', 'laser']) D.push(t('D_' + n, 'char', zip(A.ARMAS[n], [[32, 32]])));
D.push('char* D_ARMA[3] = { D_pulsador, D_dispersor, D_laser };', 'char* NOME_ARMA[3] = { "PULSADOR ", "DISPERSOR", "LASER    " };');
D.push('/* armas: energia por tiro e quadros entre tiros */', 'const char GASTO[3] = { 0, 3, 2 };', 'const char ESPERA[3] = { 16, 30, 11 };');
D.push('/* inimigos: parasita, faisca, verme, sentinela, muralha, eco e os chefes sobrecarga e laco */',
  'const char VIDA[8]   = { 4, 2, 6, 5, 8, 6, 40, 40 };', 'const char VELOC[8]  = { 6, 10, 4, 5, 3, 8, 4, 6 };',
  'const char DANO[8]   = { 8, 6, 10, 7, 9, 8, 10, 10 };', '/* 0 = encosta; 1 = um tiro; 2 = três tiros em leque */',
  'const char ATAQUE[8] = { 0, 0, 1, 1, 1, 1, 2, 2 };', 'const char PAUSA[8]  = { 40, 25, 80, 70, 90, 60, 45, 40 };',
  'const char VOA[8]    = { 0, 1, 0, 1, 0, 1, 0, 1 };', 'const char PONTOS[8] = { 10, 15, 20, 20, 50, 35, 250, 250 };',
  t('COR_INIMIGO', 'char', [0x6C, 0x67, 0x62, 0x4D, 0x38, 0x24, 0x1C, 0x17, 0x12, 0x9D, 0x97, 0x92, 0x2C, 0x26, 0x22, 0xDD, 0xD8, 0xD3, 0x3D, 0x17, 0x12, 0xEE, 0xE7, 0xC2]));
D.push('/* por mundo: 3 cores da parede, 3 do painel, teto e chão (o tom mais escuro) */',
  t('TEMA', 'char', [0xAA, 0xA7, 0xA3, 0x9A, 0x96, 0x92, 0xB1, 0x01, 0x7A, 0x76, 0x73, 0x5A, 0x56, 0x52, 0x81, 0x01, 0x39, 0x36, 0x33, 0x2A, 0x26, 0x22, 0x21, 0x01, 0xDB, 0xD8, 0xD4, 0xCB, 0xC7, 0xC3, 0xC1, 0x01,
    0x0C, 0x08, 0x04, 0xAA, 0xA6, 0xA2, 0x00, 0xB1, 0x2A, 0x25, 0x22, 0x0B, 0x07, 0x03, 0x11, 0x20, 0xFB, 0xF7, 0xF3, 0xDA, 0xD6, 0xD2, 0xE1, 0xC0, 0x1A, 0x16, 0x13, 0x4A, 0x45, 0x42, 0x10, 0x10]));
D.push(t('TRIO', 'char', TRIOS.flat()));
D.push(`char* NOME_MUNDO[8] = { ${MUNDOS.map((m, i) => `"MUNDO ${i + 1}: ${m}"`).join(', ')} };`);
D.push(`char* DICA[7] = { "ACHE A SAIDA VERDE", "PORTAS ABREM AO ENCOSTAR", "ENTER MOSTRA O MAPA", "SHIFT + SETAS: ANDA DE LADO", "PISCOU? ELE VAI ATACAR", "PAREDES GUARDAM SEGREDOS", "O CHEFE ESTA PERTO" };`);
D.push("const char SETA[4] = { '>', 'V', '<', '^' };");
// música original: linhas de baixo em tom menor; cada nota é um índice em NOTA
const N = { A2: 110, C3: 131, D3: 147, E3: 165, F3: 175, G3: 196, A3: 220, B3: 247, C4: 262, D4: 294, E4: 330, F4: 349, GS: 208, _: 0 };
const nn = Object.keys(N); D.push(t('NOTA', 'int', Object.values(N)), 'const char RITMO[4] = { 9, 8, 10, 6 };');
const mus = (s) => s.split(' ').map((n) => nn.indexOf(n));
[['A3 _ A3 C4 _ A3 E3 _ A3 _ D4 C4 _ A3 G3 _ F3 _ F3 A3 _ F3 C3 _ G3 _ G3 B3 _ D4 GS _', 9], ['E3 E3 _ G3 E3 _ B3 A3 E3 E3 _ G3 A3 G3 F3 _ D3 D3 _ F3 D3 _ A3 G3 E3 _ GS _ B3 _ E4 _', 8],
  ['A3 C4 E4 C4 A3 C4 E4 C4 F3 A3 C4 A3 F3 A3 C4 A3 D3 F3 A3 F3 D3 F3 A3 F3 E3 GS B3 GS E3 GS E4 B3', 10], ['A2 A3 A2 GS A2 G3 A2 F3 A2 A3 A2 C4 A2 B3 A2 GS D3 D4 D3 C4 D3 B3 D3 A3 E3 E4 E3 D4 E3 C4 E3 B3', 6]]
  .forEach(([s], i, l) => { const m = mus(s); if (m.length !== 32) throw new Error('música ' + i + ' com ' + m.length + ' notas'); (l.tudo ??= []).push(...m); if (i === 3) D.push(t('MUSICA', 'char', l.tudo)); });
D.push('/* fases: início, ângulo, paredes (1 bit por célula) e objetos (posição, tipo) */');
D.push(t('FASE', 'char', fases.flatMap(codificar)));

let c = readFileSync(new URL('modelo.c', import.meta.url), 'utf8');
const troca = { DADOS: D.join('\n'), LANCAR: M.LANCAR(), VARRER: M.VARRER(), COMPOR: M.COMPOR(), ESCALA: M.ESCALA() };
for (const [k, v] of Object.entries(troca)) { if (!c.includes(`/*@${k}@*/`)) throw new Error('falta ' + k); c = c.replace(`/*@${k}@*/`, () => v); }
writeFileSync(new URL('../../games/10-curto-circuito.c', import.meta.url), c);
try { const r = compilarC(c); console.log(`games/10-curto-circuito.c: ${r.programa.size} bytes de ROM (limite 32762), ${r.ramUsada} de RAM`); } catch (e) {
  const nl = +(/Linha (\d+)/.exec(e.message) || [])[1]; console.error(e.message.slice(0, 800)); if (nl && e.assembly) console.error(e.assembly.split('\n').slice(nl - 4, nl + 1).join('\n')); const l = +(/:(\d+):/.exec(e.message) || [])[1]; if (l) console.error(c.split('\n')[l - 1]); process.exit(1);
}
