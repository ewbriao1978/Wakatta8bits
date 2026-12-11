// =============================================================================
// Wakatta8bits — TABELA ÚNICA DA ISA (fonte da verdade, ADR-002)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Tudo o que diz respeito às instruções nasce aqui:
//   • a CPU (src/core/cpu.js) despacha pelos opcodes gerados nesta tabela;
//   • o assembler (src/tools/assembler.js) calcula tamanho e codificação daqui;
//   • o desmontador, a referência da ISA (docs) e os testes também.
// Nunca defina tamanho, ciclos ou opcode de instrução em outro arquivo.
// =============================================================================

/** Máscaras dos bits do registrador de estado P. */
export const FLAGS = { C: 0x01, Z: 0x02, I: 0x04, V: 0x40, N: 0x80 };

/**
 * Modos de endereçamento.
 *  size: bytes da instrução (opcode + operandos)
 *  ptr : leituras extras de ponteiro (indiretos) — cada uma custa 1 ciclo
 *  mem : true se a instrução acessa dado na memória (custa ciclos de dado)
 */
export const MODES = {
  imp:  { size: 1, ptr: 0, mem: false, sintaxe: '',        nome: 'Implícito' },
  acc:  { size: 1, ptr: 0, mem: false, sintaxe: 'A',       nome: 'Acumulador' },
  imm:  { size: 2, ptr: 0, mem: false, sintaxe: '#n',      nome: 'Imediato' },
  zp:   { size: 2, ptr: 0, mem: true,  sintaxe: 'zp',      nome: 'Página zero' },
  zpx:  { size: 2, ptr: 0, mem: true,  sintaxe: 'zp,X',    nome: 'Página zero indexado por X' },
  zpy:  { size: 2, ptr: 0, mem: true,  sintaxe: 'zp,Y',    nome: 'Página zero indexado por Y' },
  abs:  { size: 3, ptr: 0, mem: true,  sintaxe: 'end',     nome: 'Absoluto' },
  absx: { size: 3, ptr: 0, mem: true,  sintaxe: 'end,X',   nome: 'Absoluto indexado por X' },
  absy: { size: 3, ptr: 0, mem: true,  sintaxe: 'end,Y',   nome: 'Absoluto indexado por Y' },
  ind:  { size: 3, ptr: 2, mem: false, sintaxe: '(end)',   nome: 'Indireto (só JMP)' },
  izx:  { size: 2, ptr: 2, mem: true,  sintaxe: '(zp,X)',  nome: 'Indireto pré-indexado por X' },
  izy:  { size: 2, ptr: 2, mem: true,  sintaxe: '(zp),Y',  nome: 'Indireto pós-indexado por Y' },
  rel:  { size: 2, ptr: 0, mem: false, sintaxe: 'rótulo',  nome: 'Relativo (desvios)' },
  sr:   { size: 2, ptr: 0, mem: true,  sintaxe: 'n,S',     nome: 'Relativo à pilha (melhoria didática)' },
};

// Conjuntos de modos reutilizados
const M_ALU = ['imm', 'zp', 'zpx', 'abs', 'absx', 'absy', 'izx', 'izy', 'sr'];
const M_RMW = ['acc', 'zp', 'zpx', 'abs', 'absx'];

/**
 * Definição das instruções. A ORDEM desta lista define os opcodes:
 * cada par (instrução, modo) recebe o próximo número, a partir de $00.
 *  ac   : tipo de acesso ao dado — 'r' leitura, 'w' escrita, 'rw' leitura+escrita, '-' nenhum
 *  extra: ciclos extras fixos (acessos à pilha)
 *  flags: flags afetadas (documentação e testes)
 */
export const INSTRUCOES = [
  // ---- Controle ----
  { m: 'BRK', g: 'Controle', modes: ['imp'], ac: '-', flags: '', d: 'Ponto de parada: interrompe a execução para o depurador. Executar de novo continua após o BRK. O opcode $00 é BRK: saltar para memória vazia para a máquina.' },
  { m: 'NOP', g: 'Controle', modes: ['imp'], ac: '-', flags: '', d: 'Nenhuma operação.' },
  { m: 'HLT', g: 'Controle', modes: ['imp'], ac: '-', flags: '', d: 'Para a CPU definitivamente (fim do programa). Extra didático: não existe no 6502.' },
  { m: 'WAI', g: 'Controle', modes: ['imp'], ac: '-', flags: '', d: 'Espera: a CPU dorme até o início do próximo VBlank ou uma interrupção. Usada para sincronizar jogos a 60 quadros/s.' },
  // ---- Carga ----
  { m: 'LDA', g: 'Carga', modes: M_ALU, ac: 'r', flags: 'NZ', d: 'A ← M' },
  { m: 'LDX', g: 'Carga', modes: ['imm', 'zp', 'zpy', 'abs', 'absy'], ac: 'r', flags: 'NZ', d: 'X ← M' },
  { m: 'LDY', g: 'Carga', modes: ['imm', 'zp', 'zpx', 'abs', 'absx'], ac: 'r', flags: 'NZ', d: 'Y ← M' },
  // ---- Armazenamento ----
  { m: 'STA', g: 'Armazenamento', modes: ['zp', 'zpx', 'abs', 'absx', 'absy', 'izx', 'izy', 'sr'], ac: 'w', flags: '', d: 'M ← A' },
  { m: 'STX', g: 'Armazenamento', modes: ['zp', 'zpy', 'abs'], ac: 'w', flags: '', d: 'M ← X' },
  { m: 'STY', g: 'Armazenamento', modes: ['zp', 'zpx', 'abs'], ac: 'w', flags: '', d: 'M ← Y' },
  { m: 'STZ', g: 'Armazenamento', modes: ['zp', 'zpx', 'abs', 'absx'], ac: 'w', flags: '', d: 'M ← 0' },
  // ---- Transferência ----
  { m: 'TAX', g: 'Transferência', modes: ['imp'], ac: '-', flags: 'NZ', d: 'X ← A' },
  { m: 'TAY', g: 'Transferência', modes: ['imp'], ac: '-', flags: 'NZ', d: 'Y ← A' },
  { m: 'TXA', g: 'Transferência', modes: ['imp'], ac: '-', flags: 'NZ', d: 'A ← X' },
  { m: 'TYA', g: 'Transferência', modes: ['imp'], ac: '-', flags: 'NZ', d: 'A ← Y' },
  { m: 'TSX', g: 'Transferência', modes: ['imp'], ac: '-', flags: 'NZ', d: 'X ← SP' },
  { m: 'TXS', g: 'Transferência', modes: ['imp'], ac: '-', flags: '', d: 'SP ← X' },
  // ---- Pilha ----
  { m: 'PHA', g: 'Pilha', modes: ['imp'], ac: '-', extra: 1, flags: '', d: 'Empilha A: M[$0100+SP] ← A; SP ← SP−1' },
  { m: 'PHP', g: 'Pilha', modes: ['imp'], ac: '-', extra: 1, flags: '', d: 'Empilha P' },
  { m: 'PHX', g: 'Pilha', modes: ['imp'], ac: '-', extra: 1, flags: '', d: 'Empilha X' },
  { m: 'PHY', g: 'Pilha', modes: ['imp'], ac: '-', extra: 1, flags: '', d: 'Empilha Y' },
  { m: 'PLA', g: 'Pilha', modes: ['imp'], ac: '-', extra: 1, flags: 'NZ', d: 'Desempilha em A: SP ← SP+1; A ← M[$0100+SP]' },
  { m: 'PLP', g: 'Pilha', modes: ['imp'], ac: '-', extra: 1, flags: 'NVIZC', d: 'Desempilha em P' },
  { m: 'PLX', g: 'Pilha', modes: ['imp'], ac: '-', extra: 1, flags: 'NZ', d: 'Desempilha em X' },
  { m: 'PLY', g: 'Pilha', modes: ['imp'], ac: '-', extra: 1, flags: 'NZ', d: 'Desempilha em Y' },
  // ---- Aritmética ----
  { m: 'ADD', g: 'Aritmética', modes: M_ALU, ac: 'r', flags: 'NVZC', d: 'A ← A + M (ignora o carry de entrada). Extra didático.' },
  { m: 'ADC', g: 'Aritmética', modes: M_ALU, ac: 'r', flags: 'NVZC', d: 'A ← A + M + C' },
  { m: 'SUB', g: 'Aritmética', modes: M_ALU, ac: 'r', flags: 'NVZC', d: 'A ← A − M (ignora o empréstimo de entrada). C=1 se não houve empréstimo. Extra didático.' },
  { m: 'SBC', g: 'Aritmética', modes: M_ALU, ac: 'r', flags: 'NVZC', d: 'A ← A − M − (1−C)' },
  // ---- Lógica ----
  { m: 'AND', g: 'Lógica', modes: M_ALU, ac: 'r', flags: 'NZ', d: 'A ← A AND M' },
  { m: 'ORA', g: 'Lógica', modes: M_ALU, ac: 'r', flags: 'NZ', d: 'A ← A OR M' },
  { m: 'EOR', g: 'Lógica', modes: M_ALU, ac: 'r', flags: 'NZ', d: 'A ← A XOR M' },
  { m: 'BIT', g: 'Lógica', modes: ['imm', 'zp', 'abs'], ac: 'r', flags: 'NVZ', d: 'Z ← (A AND M)=0; N ← M7; V ← M6 (no modo imediato só Z muda)' },
  // ---- Comparação ----
  { m: 'CMP', g: 'Comparação', modes: M_ALU, ac: 'r', flags: 'NZC', d: 'Calcula A − M e ajusta flags (C=1 se A ≥ M sem sinal)' },
  { m: 'CPX', g: 'Comparação', modes: ['imm', 'zp', 'abs'], ac: 'r', flags: 'NZC', d: 'Calcula X − M e ajusta flags' },
  { m: 'CPY', g: 'Comparação', modes: ['imm', 'zp', 'abs'], ac: 'r', flags: 'NZC', d: 'Calcula Y − M e ajusta flags' },
  // ---- Incremento / decremento ----
  { m: 'INC', g: 'Incremento', modes: M_RMW, ac: 'rw', flags: 'NZ', d: 'M ← M + 1 (ou A, no modo acumulador)' },
  { m: 'DEC', g: 'Incremento', modes: M_RMW, ac: 'rw', flags: 'NZ', d: 'M ← M − 1 (ou A)' },
  { m: 'INX', g: 'Incremento', modes: ['imp'], ac: '-', flags: 'NZ', d: 'X ← X + 1' },
  { m: 'INY', g: 'Incremento', modes: ['imp'], ac: '-', flags: 'NZ', d: 'Y ← Y + 1' },
  { m: 'DEX', g: 'Incremento', modes: ['imp'], ac: '-', flags: 'NZ', d: 'X ← X − 1' },
  { m: 'DEY', g: 'Incremento', modes: ['imp'], ac: '-', flags: 'NZ', d: 'Y ← Y − 1' },
  // ---- Deslocamento ----
  { m: 'ASL', g: 'Deslocamento', modes: M_RMW, ac: 'rw', flags: 'NZC', d: 'C ← b7; M ← M << 1' },
  { m: 'LSR', g: 'Deslocamento', modes: M_RMW, ac: 'rw', flags: 'NZC', d: 'C ← b0; M ← M >> 1' },
  { m: 'ROL', g: 'Deslocamento', modes: M_RMW, ac: 'rw', flags: 'NZC', d: 'Rotação à esquerda através do carry' },
  { m: 'ROR', g: 'Deslocamento', modes: M_RMW, ac: 'rw', flags: 'NZC', d: 'Rotação à direita através do carry' },
  // ---- Desvio e subrotina ----
  { m: 'JMP', g: 'Desvio', modes: ['abs', 'ind'], ac: '-', flags: '', d: 'PC ← endereço' },
  { m: 'JSR', g: 'Subrotina', modes: ['abs'], ac: '-', extra: 2, flags: '', d: 'Empilha o endereço de retorno (byte alto, depois baixo) e salta. Retorno = endereço da instrução seguinte (o 6502 empilha retorno−1).' },
  { m: 'RTS', g: 'Subrotina', modes: ['imp'], ac: '-', extra: 2, flags: '', d: 'Desempilha o endereço de retorno (baixo, depois alto) e salta para ele.' },
  { m: 'RTI', g: 'Subrotina', modes: ['imp'], ac: '-', extra: 3, flags: 'NVIZC', d: 'Retorno de interrupção: desempilha P e depois PC.' },
  { m: 'BEQ', g: 'Desvio', modes: ['rel'], ac: '-', flags: '', d: 'Desvia se Z=1 (igual / zero)' },
  { m: 'BNE', g: 'Desvio', modes: ['rel'], ac: '-', flags: '', d: 'Desvia se Z=0 (diferente)' },
  { m: 'BCS', g: 'Desvio', modes: ['rel'], ac: '-', flags: '', d: 'Desvia se C=1 (≥ sem sinal)' },
  { m: 'BCC', g: 'Desvio', modes: ['rel'], ac: '-', flags: '', d: 'Desvia se C=0 (< sem sinal)' },
  { m: 'BMI', g: 'Desvio', modes: ['rel'], ac: '-', flags: '', d: 'Desvia se N=1 (negativo)' },
  { m: 'BPL', g: 'Desvio', modes: ['rel'], ac: '-', flags: '', d: 'Desvia se N=0 (positivo)' },
  { m: 'BVS', g: 'Desvio', modes: ['rel'], ac: '-', flags: '', d: 'Desvia se V=1 (overflow)' },
  { m: 'BVC', g: 'Desvio', modes: ['rel'], ac: '-', flags: '', d: 'Desvia se V=0' },
  { m: 'BRA', g: 'Desvio', modes: ['rel'], ac: '-', flags: '', d: 'Desvio relativo incondicional' },
  // ---- Flags ----
  { m: 'CLC', g: 'Flags', modes: ['imp'], ac: '-', flags: 'C', d: 'C ← 0' },
  { m: 'SEC', g: 'Flags', modes: ['imp'], ac: '-', flags: 'C', d: 'C ← 1' },
  { m: 'CLI', g: 'Flags', modes: ['imp'], ac: '-', flags: 'I', d: 'I ← 0 (habilita IRQ)' },
  { m: 'SEI', g: 'Flags', modes: ['imp'], ac: '-', flags: 'I', d: 'I ← 1 (mascara IRQ)' },
  { m: 'CLV', g: 'Flags', modes: ['imp'], ac: '-', flags: 'V', d: 'V ← 0' },
];

/** Desvio tomado custa +1 ciclo. Entrada em interrupção custa 7 ciclos. */
export const CICLOS_DESVIO_TOMADO = 1;
export const CICLOS_INTERRUPCAO = 7;

/**
 * Regra de ciclos (simples e explicável, ADR-003):
 *   1 ciclo por byte da instrução + 1 por leitura de ponteiro
 *   + 1 por acesso a dado (2 em leitura-modificação-escrita) + extras de pilha.
 */
function ciclosDe(instr, modo) {
  const md = MODES[modo];
  let c = md.size + md.ptr + (instr.extra || 0);
  if (md.mem) c += instr.ac === 'rw' ? 2 : instr.ac === '-' ? 0 : 1;
  return c;
}

/** OPCODES[op] → { op, m, mode, size, cycles, instr } (null se inválido). */
export const OPCODES = new Array(256).fill(null);
/** ENCODE['LDA imm'] → opcode */
export const ENCODE = Object.create(null);
/** MNEMONICOS['LDA'] → instrução (com lista de modos) */
export const MNEMONICOS = Object.create(null);

{
  let op = 0;
  for (const instr of INSTRUCOES) {
    MNEMONICOS[instr.m] = instr;
    for (const mode of instr.modes) {
      if (op > 255) throw new Error('ISA: mais de 256 opcodes');
      const e = { op, m: instr.m, mode, size: MODES[mode].size, cycles: ciclosDe(instr, mode), instr };
      OPCODES[op] = e;
      ENCODE[instr.m + ' ' + mode] = op;
      op++;
    }
  }
}

/** Apelidos aceitos pelo assembler (compatibilidade com a v0.1). */
export const APELIDOS = { PUSH: 'PHA', POP: 'PLA', JZ: 'BEQ', JNZ: 'BNE', JC: 'BCS', JNC: 'BCC' };

// =============================================================================
// Mapa de memória (ADR-005) e registradores de E/S
// =============================================================================
export const MAPA = [
  { de: 0x0000, ate: 0x00FF, nome: 'Página zero', d: 'Variáveis rápidas e ponteiros (modos zp, (zp),Y). O runtime C usa $00–$1F.' },
  { de: 0x0100, ate: 0x01FF, nome: 'Pilha', d: 'Pilha de hardware. SP aponta para a próxima posição livre ($0100+SP).' },
  { de: 0x0200, ate: 0x02FF, nome: 'Cópia da OAM', d: 'Convenção: 64 sprites × 4 bytes enviados à PPU por DMA (OAM_DMA ← $02).' },
  { de: 0x0300, ate: 0x5FFF, nome: 'RAM geral', d: 'Dados do programa. Variáveis globais do Wakatta C começam em $0300.' },
  { de: 0x6000, ate: 0x603F, nome: 'PPU', d: 'Registradores do hardware gráfico.' },
  { de: 0x6040, ate: 0x607F, nome: 'APU', d: 'Registradores do hardware sonoro.' },
  { de: 0x6080, ate: 0x608F, nome: 'Entrada', d: 'Controles e teclado.' },
  { de: 0x6090, ate: 0x60FF, nome: 'Sistema', d: 'Contador de quadros, gerador aleatório, console de depuração.' },
  { de: 0x6100, ate: 0x7FFF, nome: 'Reservado', d: 'Não mapeado: leitura devolve 0; escrita é ignorada e gera aviso.' },
  { de: 0x8000, ate: 0xFFF9, nome: 'ROM', d: 'Programa e dados constantes. Escritas são bloqueadas e geram aviso.' },
  { de: 0xFFFA, ate: 0xFFFF, nome: 'Vetores', d: '$FFFA NMI · $FFFC RESET · $FFFE IRQ (endereços de 16 bits).' },
];

/** Registradores de E/S. Predefinidos como constantes no assembler. */
export const REG = {
  // PPU
  PPU_CTRL: 0x6000, PPU_MASK: 0x6001, PPU_STATUS: 0x6002, OAM_ADDR: 0x6003, OAM_DATA: 0x6004,
  SCROLL_X: 0x6005, SCROLL_XH: 0x6006, SCROLL_Y: 0x6007, SCROLL_YH: 0x6008,
  VRAM_ADDR_HI: 0x6009, VRAM_ADDR_LO: 0x600A, VRAM_DATA: 0x600B, OAM_DMA: 0x600C, SPLIT_Y: 0x600D,
  COL_A: 0x600E, COL_B: 0x600F, BMP_X: 0x6010, BMP_Y: 0x6011, BMP_COLOR: 0x6012, BMP_FILL: 0x6013,
  VRAM_INC: 0x6014,
  // APU (canal n: base + 8n)
  APU_P1: 0x6040, APU_P2: 0x6048, APU_TRI: 0x6050, APU_NOISE: 0x6058,
  APU_ENABLE: 0x6060, APU_MASTER: 0x6061,
  // Entrada
  PAD1: 0x6080, PAD1_PRESS: 0x6081, PAD1_REL: 0x6082, PAD2: 0x6083, PAD2_PRESS: 0x6084, PAD2_REL: 0x6085,
  KEY_CHAR: 0x6086,
  // Sistema
  FRAME_LO: 0x6090, FRAME_HI: 0x6091, RNG: 0x6092, CONSOLE_CHAR: 0x6094, PRINT_U8: 0x6095,
  PRINT_LO: 0x6096, PRINT_HI: 0x6097,
  // Vetores
  VEC_NMI: 0xFFFA, VEC_RESET: 0xFFFC, VEC_IRQ: 0xFFFE,
};

/** Deslocamentos dos registradores de cada canal da APU. */
export const APU_CANAL = { CTRL: 0, FREQ_LO: 1, FREQ_HI: 2, LENGTH: 3, ENV_RATE: 4, SWEEP: 5, TRIGGER: 6, STATUS: 7 };

/** Bits dos botões (registradores PAD1/PAD2). */
export const BOTOES = { RIGHT: 0x01, LEFT: 0x02, DOWN: 0x04, UP: 0x08, START: 0x10, SELECT: 0x20, B: 0x40, A: 0x80 };

/** Temporização (ADR-004). */
export const TEMPO = {
  CICLOS_POR_LINHA: 114,
  LINHAS_POR_QUADRO: 262,
  LINHAS_VISIVEIS: 240,
  LINHA_VBLANK: 241,
  QUADROS_POR_SEGUNDO: 60,
};
TEMPO.CICLOS_POR_QUADRO = TEMPO.CICLOS_POR_LINHA * TEMPO.LINHAS_POR_QUADRO; // 29 868
TEMPO.CLOCK_HZ = TEMPO.CICLOS_POR_QUADRO * TEMPO.QUADROS_POR_SEGUNDO;      // 1 792 080

export const TELA = { LARGURA: 256, ALTURA: 240 };

/** Utilitário: hexadecimal com zeros à esquerda. */
export function hex(v, digitos = 2) {
  return (v >>> 0).toString(16).toUpperCase().padStart(digitos, '0');
}
