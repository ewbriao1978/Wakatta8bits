#!/usr/bin/env node
// =============================================================================
// Wakatta8bits — Gera docs/05-referencia-isa.md a partir de src/core/isa.js
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// A referência é GERADA da mesma tabela que a CPU e o assembler usam, então
// nunca fica desatualizada. Uso: node tools/gerar-docs-isa.mjs
// =============================================================================
import { writeFileSync } from 'node:fs';
import { INSTRUCOES, MODES, OPCODES, ENCODE, MAPA, REG, TEMPO, APELIDOS, hex } from '../src/core/isa.js';

const L = [];
const p = (s = '') => L.push(s);
p('# 5. Referência do conjunto de instruções (ISA)');
p();
p('> Arquivo **gerado** por `node tools/gerar-docs-isa.mjs` a partir de `src/core/isa.js` — a mesma tabela usada pela CPU, pelo assembler e pelo desmontador. Não edite à mão.');
p();
const usados = OPCODES.filter(Boolean).length;
p(`A Wakatta8bits tem **${INSTRUCOES.length} instruções** e **${Object.keys(MODES).length} modos de endereçamento**, que combinados geram **${usados} opcodes** ($00–$${hex(usados - 1)}). Os opcodes são numerados em sequência, na ordem da tabela: \`$00\` é BRK, de propósito, para que saltar para memória vazia pare a máquina. Os opcodes de $${hex(usados)} a $FF são inválidos e a CPU para com uma mensagem de erro.`);
p();
p('## Regra de ciclos');
p();
p('Cada instrução custa:');
p();
p('- **1 ciclo por byte** da instrução (busca do opcode e dos operandos);');
p('- **+1 ciclo por byte de ponteiro** lido nos modos indiretos;');
p('- **+1 ciclo** por acesso ao dado na memória (**+2** em instruções que leem e escrevem, como INC e ASL);');
p('- ciclos extras fixos para acessos à pilha (PHA/PLA +1, JSR/RTS +2, RTI +3);');
p('- **desvio tomado: +1 ciclo**; entrada em interrupção (NMI/IRQ): **7 ciclos**; DMA da OAM: **512 ciclos**.');
p();
p(`Um quadro tem ${TEMPO.CICLOS_POR_LINHA} ciclos × ${TEMPO.LINHAS_POR_QUADRO} linhas = **${TEMPO.CICLOS_POR_QUADRO} ciclos**, ${TEMPO.QUADROS_POR_SEGUNDO} vezes por segundo (clock efetivo de ${TEMPO.CLOCK_HZ.toLocaleString('pt-BR')} Hz).`);
p();
p('## Modos de endereçamento');
p();
p('| Modo | Sintaxe | Bytes | Exemplo | Descrição |');
p('|---|---|---|---|---|');
const ex = { imp: 'INX', acc: 'ASL A', imm: 'LDA #$10', zp: 'LDA $10', zpx: 'LDA $10,X', zpy: 'LDX $10,Y', abs: 'LDA $3000', absx: 'LDA $3000,X', absy: 'LDA $3000,Y', ind: 'JMP ($0300)', izx: 'LDA ($20,X)', izy: 'LDA ($20),Y', rel: 'BNE laco', sr: 'LDA 3,S' };
const desc = {
  imp: 'O operando está implícito na instrução.', acc: 'Opera sobre o acumulador A.', imm: 'O operando é o próprio byte seguinte.',
  zp: 'Endereço de 8 bits ($00xx): instrução menor e mais rápida.', zpx: 'Endereço ($zp + X) & $FF — fica na página zero.', zpy: 'Endereço ($zp + Y) & $FF.',
  abs: 'Endereço completo de 16 bits.', absx: 'Endereço + X.', absy: 'Endereço + Y.', ind: 'Lê o destino (16 bits) no endereço dado.',
  izx: 'Ponteiro na página zero em ($zp + X); lê o dado no endereço apontado.', izy: 'Ponteiro na página zero em $zp; dado em (ponteiro + Y). Ideal para percorrer vetores.',
  rel: 'Deslocamento com sinal (−128..127) a partir da instrução seguinte.', sr: 'Endereço $0100 + SP + n: acessa parâmetros e variáveis locais na pilha (usado pelo compilador C). Não existe no 6502.',
};
for (const [k, md] of Object.entries(MODES)) p(`| ${md.nome} | ${md.sintaxe ? '`' + md.sintaxe + '`' : '(nenhuma)'} | ${md.size} | \`${ex[k]}\` | ${desc[k]} |`);
p();
p('## Flags (registrador P)');
p();
p('| Bit | Flag | Significado |');
p('|---|---|---|');
p('| 7 | N | Negativo: cópia do bit 7 do resultado |');
p('| 6 | V | Overflow: resultado com sinal não coube em 8 bits (ADD/ADC/SUB/SBC), ou bit 6 do operando (BIT) |');
p('| 2 | I | Interrupções IRQ mascaradas (1 = ignorar IRQ). A NMI não pode ser mascarada |');
p('| 1 | Z | Zero: o resultado foi zero |');
p('| 0 | C | Carry: "vai-um" na soma; "não houve empréstimo" na subtração e comparação; bit que saiu nos deslocamentos |');
p();
p('## Instruções por grupo');
const grupos = [...new Set(INSTRUCOES.map(i => i.g))];
for (const g of grupos) {
  p(); p(`### ${g}`); p();
  for (const i of INSTRUCOES.filter(x => x.g === g)) {
    p(`#### ${i.m}`); p();
    p(`${i.d}${i.flags ? ` — flags afetadas: **${i.flags.split('').join(' ')}**` : ' — não altera flags'}.`); p();
    p('| Modo | Sintaxe | Opcode | Bytes | Ciclos |');
    p('|---|---|---|---|---|');
    for (const mo of i.modes) {
      const op = ENCODE[`${i.m} ${mo}`], e = OPCODES[op];
      const sx = MODES[mo].sintaxe ? `${i.m} ${MODES[mo].sintaxe}` : i.m;
      p(`| ${MODES[mo].nome} | \`${sx}\` | $${hex(op)} | ${e.size} | ${e.cycles}${mo === 'rel' ? ' (+1 se desviar)' : ''} |`);
    }
    p();
  }
}
p('## Apelidos aceitos pelo assembler');
p();
p('Para compatibilidade com programas da v0.1: ' + Object.entries(APELIDOS).map(([a, b]) => `\`${a}\` = \`${b}\``).join(', ') + '.');
p();
p('## Tabela de opcodes (ordem numérica)');
p();
p('| Opcode | Instrução | Modo | Bytes | Ciclos |');
p('|---|---|---|---|---|');
for (const e of OPCODES) if (e) p(`| $${hex(e.op)} | ${e.m} | ${MODES[e.mode].nome} | ${e.size} | ${e.cycles} |`);
p();
p('## Registradores de E/S predefinidos no assembler');
p();
p('Todos estes nomes podem ser usados diretamente no Assembly (`STA CONSOLE_CHAR`).');
p();
p('| Nome | Endereço |');
p('|---|---|');
for (const [n, a] of Object.entries(REG)) p(`| \`${n}\` | $${hex(a, 4)} |`);
p();
p('## Mapa de memória');
p();
p('| Faixa | Região | Uso |');
p('|---|---|---|');
for (const r of MAPA) p(`| $${hex(r.de, 4)}–$${hex(r.ate, 4)} | ${r.nome} | ${r.d} |`);
writeFileSync(new URL('../docs/05-referencia-isa.md', import.meta.url), L.join('\n') + '\n');
console.log(`docs/05-referencia-isa.md gerado (${INSTRUCOES.length} instruções, ${usados} opcodes).`);
