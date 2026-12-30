/* Wakatta8bits — Laboratório de Arquitetura de Computadores e Desenvolvimento de Jogos
 * Desenvolvido por Prof. Dr. Eduardo Wenzel Brião. Licença MIT (ver LICENSE).
 * ARQUIVO GERADO por tools/build.mjs a partir de src/ — não edite à mão. */
(function () {
'use strict';

// ===== src/core/isa.js =====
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
const FLAGS = { C: 0x01, Z: 0x02, I: 0x04, V: 0x40, N: 0x80 };

/**
 * Modos de endereçamento.
 *  size: bytes da instrução (opcode + operandos)
 *  ptr : leituras extras de ponteiro (indiretos) — cada uma custa 1 ciclo
 *  mem : true se a instrução acessa dado na memória (custa ciclos de dado)
 */
const MODES = {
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
const INSTRUCOES = [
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
const CICLOS_DESVIO_TOMADO = 1;
const CICLOS_INTERRUPCAO = 7;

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
const OPCODES = new Array(256).fill(null);
/** ENCODE['LDA imm'] → opcode */
const ENCODE = Object.create(null);
/** MNEMONICOS['LDA'] → instrução (com lista de modos) */
const MNEMONICOS = Object.create(null);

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
const APELIDOS = { PUSH: 'PHA', POP: 'PLA', JZ: 'BEQ', JNZ: 'BNE', JC: 'BCS', JNC: 'BCC' };

// =============================================================================
// Mapa de memória (ADR-005) e registradores de E/S
// =============================================================================
const MAPA = [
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
const REG = {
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
const APU_CANAL = { CTRL: 0, FREQ_LO: 1, FREQ_HI: 2, LENGTH: 3, ENV_RATE: 4, SWEEP: 5, TRIGGER: 6, STATUS: 7 };

/** Bits dos botões (registradores PAD1/PAD2). */
const BOTOES = { RIGHT: 0x01, LEFT: 0x02, DOWN: 0x04, UP: 0x08, START: 0x10, SELECT: 0x20, B: 0x40, A: 0x80 };

/** Temporização (ADR-004). */
const TEMPO = {
  CICLOS_POR_LINHA: 114,
  LINHAS_POR_QUADRO: 262,
  LINHAS_VISIVEIS: 240,
  LINHA_VBLANK: 241,
  QUADROS_POR_SEGUNDO: 60,
};
TEMPO.CICLOS_POR_QUADRO = TEMPO.CICLOS_POR_LINHA * TEMPO.LINHAS_POR_QUADRO; // 29 868
TEMPO.CLOCK_HZ = TEMPO.CICLOS_POR_QUADRO * TEMPO.QUADROS_POR_SEGUNDO;      // 1 792 080

const TELA = { LARGURA: 256, ALTURA: 240 };

/** Utilitário: hexadecimal com zeros à esquerda. */
function hex(v, digitos = 2) {
  return (v >>> 0).toString(16).toUpperCase().padStart(digitos, '0');
}


// ===== src/core/fonte.js =====
// =============================================================================
// Wakatta8bits — ROM de caracteres (fonte 5×7 original)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Ao ligar, a PPU copia estes glifos para a tabela de padrões do fundo:
// tile N = caractere ASCII N (32 a 95). Minúsculas (97–122) recebem os mesmos
// desenhos das maiúsculas. O tile 1 é um bloco sólido. Cada glifo ocupa as
// colunas 1–5 e as linhas 0–6 do tile 8×8, desenhado com a cor 1 da subpaleta.
// =============================================================================

// Cada glifo: 7 linhas de 5 colunas ('#' = pixel aceso).
const GLIFOS = {
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '#': ['.#.#.', '#####', '.#.#.', '.#.#.', '#####', '.#.#.', '.....'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '%': ['##..#', '##.#.', '..#..', '.#...', '#..##', '...##', '.....'],
  '&': ['.##..', '#..#.', '.##..', '#.#.#', '#..#.', '.##.#', '.....'],
  "'": ['..#..', '..#..', '.....', '.....', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  ',': ['.....', '.....', '.....', '.....', '..##.', '..#..', '.#...'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '..##.', '..##.'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ':': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.....'],
  ';': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.#...'],
  '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.'],
  'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  'J': ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  'N': ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '[': ['.###.', '.#...', '.#...', '.#...', '.#...', '.#...', '.###.'],
  '\\': ['#....', '#....', '.#...', '..#..', '...#.', '....#', '....#'],
  ']': ['.###.', '...#.', '...#.', '...#.', '...#.', '...#.', '.###.'],
  '^': ['..#..', '.#.#.', '#...#', '.....', '.....', '.....', '.....'],
  '_': ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
};

/** Converte um glifo em 8 bytes (plano 0 do tile). */
function glifoParaBytes(linhas) {
  const b = new Array(8).fill(0);
  for (let y = 0; y < 7; y++) {
    let v = 0;
    for (let x = 0; x < 5; x++) if (linhas[y][x] === '#') v |= 0x40 >> x; // colunas 1..5
    b[y] = v;
  }
  return b;
}

/**
 * Grava a fonte numa tabela de padrões 2 bpp (16 bytes por tile:
 * 8 bytes do plano 0 seguidos de 8 bytes do plano 1).
 */
function gravarFonte(vram, base = 0x0000) {
  for (const [ch, linhas] of Object.entries(GLIFOS)) {
    const bytes = glifoParaBytes(linhas);
    const codigos = [ch.charCodeAt(0)];
    if (ch >= 'A' && ch <= 'Z') codigos.push(ch.toLowerCase().charCodeAt(0));
    for (const t of codigos) {
      for (let i = 0; i < 8; i++) { vram[base + t * 16 + i] = bytes[i]; vram[base + t * 16 + 8 + i] = 0; }
    }
  }
  // Tile 1: bloco sólido na cor 1.
  for (let i = 0; i < 8; i++) { vram[base + 16 + i] = 0xFF; vram[base + 24 + i] = 0; }
}


// ===== src/core/ppu.js =====
// =============================================================================
// Wakatta8bits — Wakatta PPU (unidade de processamento de imagem)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Modelo inspirado no NES, com melhorias didáticas (ADR-006):
//  • VRAM própria (16 KB), fora do espaço da CPU, acessada por portas;
//  • paleta mestra fixa de 256 cores; paleta RAM de 32 entradas;
//  • tiles 8×8 de 2 bits por pixel; tilemap 64×60 (quatro telas); scroll X/Y;
//  • atributo por tile (subpaleta e espelhamento);
//  • 64 sprites 8×8 ou 8×16, até 16 por linha, prioridade, colisões em hardware;
//  • camada bitmap 256×240 (um índice de cor por pixel) para as primeiras aulas.
// A renderização é feita linha a linha (renderLine) para um buffer RGBA, sem DOM.
//
// Mapa da VRAM:
//   $0000–$0FFF  tabela de padrões 0 (fundo)  — 256 tiles × 16 bytes
//   $1000–$1FFF  tabela de padrões 1 (sprites) — 256 tiles × 16 bytes
//   $2000–$2EFF  tilemap: 64 colunas × 60 linhas (1 byte = nº do tile)
//   $3000–$3EFF  atributos: 1 byte por posição do tilemap
//                bits 0–1 subpaleta · bit 6 espelho H · bit 7 espelho V
//   $3F00–$3F0F  paleta RAM do fundo  (4 subpaletas × 4 cores; $3F00 = cor de fundo)
//   $3F10–$3F1F  paleta RAM dos sprites (4 subpaletas × 4 cores; cor 0 = transparente)
// =============================================================================

const VRAM = { PADROES_FUNDO: 0x0000, PADROES_SPRITE: 0x1000, TILEMAP: 0x2000, ATRIBUTOS: 0x3000, PALETA: 0x3F00 };
const TILEMAP_COLS = 64, TILEMAP_LINHAS = 60;
const MUNDO_L = TILEMAP_COLS * 8, MUNDO_A = TILEMAP_LINHAS * 8; // 512 × 480

/** Matizes (graus) das linhas 1–15 da paleta mestra. */
const MATIZES = [0, 25, 45, 58, 80, 110, 135, 165, 185, 205, 225, 250, 275, 300, 330];
const NOMES_MATIZES = ['cinzas', 'vermelho', 'laranja', 'âmbar', 'amarelo', 'lima', 'verde-claro', 'verde', 'verde-água',
  'ciano', 'celeste', 'azul', 'anil', 'violeta', 'magenta', 'rosa'];
/**
 * Paleta mestra de 256 cores: índice = matiz·16 + luminosidade.
 *  Linha 0 ($00–$0F): cinzas do preto ($00) ao branco ($0F).
 *  Linhas 1–15: 15 matizes (MATIZES), 16 luminosidades (escuro → claro).
 */
function gerarPaletaMestra() {
  const p = new Uint8Array(256 * 3);
  const hsl = (h, s, l) => {
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return [f(0), f(8), f(4)].map(v => Math.round(v * 255));
  };
  for (let i = 0; i < 256; i++) {
    const mat = i >> 4, lum = i & 15;
    let rgb;
    if (mat === 0) { const v = Math.round(lum * 255 / 15); rgb = [v, v, v]; }
    else rgb = hsl(MATIZES[mat - 1], 0.85, 0.06 + 0.88 * lum / 15);
    p.set(rgb, i * 3);
  }
  return p;
}
const PALETA_MESTRA = gerarPaletaMestra();

class PPU {
  constructor() {
    this.vram = new Uint8Array(0x4000);
    this.oam = new Uint8Array(256);
    this.bitmap = new Uint8Array(256 * 240);
    this.frame = new Uint8ClampedArray(256 * 240 * 4);   // saída RGBA
    this.reset();
  }

  /** Estado de ligar: limpa memórias e grava a ROM de caracteres e a paleta padrão. */
  reset() {
    this.vram.fill(0); this.oam.fill(0xFF); this.bitmap.fill(0);
    gravarFonte(this.vram, VRAM.PADROES_FUNDO);
    // Paleta padrão: fundo preto; texto branco; demais subpaletas variadas.
    const pad = [0x00, 0x0F, 0x08, 0x04,  0x00, 0x1A, 0x18, 0x15,  0x00, 0x6A, 0x68, 0x65,  0x00, 0xBA, 0xB8, 0xB5,
                 0x00, 0x0F, 0x18, 0x28,  0x00, 0x3B, 0x68, 0x24,  0x00, 0x9B, 0xB8, 0x0F,  0x00, 0xEA, 0xD8, 0x0F];
    this.vram.set(pad, VRAM.PALETA);
    this.ctrl = 0; this.mask = 0x07;          // bitmap + fundo + sprites ligados
    this.vblank = 0; this.sprite0 = 0; this.overflow = 0; this.colisao = 0;
    this.colA = 0xFF; this.colB = 0xFF;
    this.oamAddr = 0; this.vaddr = 0; this.vinc = 1;
    this.scrollX = 0; this.scrollY = 0; this.splitY = 0;
    this.bmpX = 0; this.bmpY = 0;
    this.frame.fill(255);
  }

  get nmiHabilitado() { return (this.ctrl & 0x80) !== 0; }
  get sprites8x16() { return (this.ctrl & 0x20) !== 0; }

  // ----------------------------------------------------------- registradores
  /** Leitura de registrador (deslocamento a partir de $6000). */
  read(r) {
    switch (r) {
      case 0x00: return this.ctrl;
      case 0x01: return this.mask;
      case 0x02: {
        const v = (this.vblank << 7) | (this.sprite0 << 6) | (this.overflow << 5) | (this.colisao << 4);
        this.vblank = 0;                       // ler o status limpa o VBlank (como no NES)
        return v;
      }
      case 0x03: return this.oamAddr;
      case 0x04: return this.oam[this.oamAddr];
      case 0x05: return this.scrollX & 0xFF;
      case 0x06: return this.scrollX >> 8;
      case 0x07: return this.scrollY & 0xFF;
      case 0x08: return this.scrollY >> 8;
      case 0x09: return this.vaddr >> 8;
      case 0x0A: return this.vaddr & 0xFF;
      case 0x0B: { const v = this.vram[this.vaddr & 0x3FFF]; this.vaddr = (this.vaddr + this.vinc) & 0x3FFF; return v; }
      case 0x0D: return this.splitY;
      case 0x0E: return this.colA;
      case 0x0F: return this.colB;
      case 0x10: return this.bmpX;
      case 0x11: return this.bmpY;
      case 0x12: return this.bmpY < 240 ? this.bitmap[this.bmpY * 256 + this.bmpX] : 0;
      case 0x14: return this.vinc;
    }
    return 0;
  }

  /** Escrita de registrador. Retorna {dma: página} quando é pedido DMA de OAM. */
  write(r, v) {
    switch (r) {
      case 0x00: this.ctrl = v; break;
      case 0x01: this.mask = v; break;
      case 0x03: this.oamAddr = v; break;
      case 0x04: this.oam[this.oamAddr] = v; this.oamAddr = (this.oamAddr + 1) & 0xFF; break;
      case 0x05: this.scrollX = (this.scrollX & 0x100) | v; break;
      case 0x06: this.scrollX = (this.scrollX & 0xFF) | ((v & 1) << 8); break;
      case 0x07: this.scrollY = (this.scrollY & 0x100) | v; break;
      case 0x08: this.scrollY = (this.scrollY & 0xFF) | ((v & 1) << 8); break;
      case 0x09: this.vaddr = ((v & 0x3F) << 8) | (this.vaddr & 0xFF); break;
      case 0x0A: this.vaddr = (this.vaddr & 0x3F00) | v; break;
      case 0x0B: this.vram[this.vaddr & 0x3FFF] = v; this.vaddr = (this.vaddr + this.vinc) & 0x3FFF; break;
      case 0x0C: return { dma: v };
      case 0x0D: this.splitY = v; break;
      case 0x10: this.bmpX = v; break;
      case 0x11: this.bmpY = v; break;
      case 0x12:                              // plota em (X,Y) e avança X
        if (this.bmpY < 240) this.bitmap[this.bmpY * 256 + this.bmpX] = v;
        this.bmpX = (this.bmpX + 1) & 0xFF;
        break;
      case 0x13: this.bitmap.fill(v); break;  // preenche o bitmap inteiro
      case 0x14: this.vinc = v || 1; break;
    }
    return null;
  }

  /** Copia 256 bytes para a OAM (DMA). */
  dma(bytes) { this.oam.set(bytes.subarray(0, 256)); }

  // ----------------------------------------------------------- quadro
  inicioVBlank() { this.vblank = 1; }
  /** Fim do quadro: limpa flags de VBlank, sprite 0, overflow e colisão. */
  fimQuadro() { this.vblank = 0; this.sprite0 = 0; this.overflow = 0; this.colisao = 0; this.colA = 0xFF; this.colB = 0xFF; }

  /** Cor (índice mestre) de um pixel do fundo em coordenadas do mundo. Retorna -1 se transparente. */
  pixelFundo(wx, wy) {
    const tx = wx >> 3, ty = wy >> 3, idx = ty * TILEMAP_COLS + tx;
    const tile = this.vram[VRAM.TILEMAP + idx], at = this.vram[VRAM.ATRIBUTOS + idx];
    let px = wx & 7, py = wy & 7;
    if (at & 0x40) px = 7 - px;
    if (at & 0x80) py = 7 - py;
    const pa = VRAM.PADROES_FUNDO + tile * 16 + py, bit = 7 - px;
    const c = ((this.vram[pa] >> bit) & 1) | (((this.vram[pa + 8] >> bit) & 1) << 1);
    return c ? this.vram[VRAM.PALETA + (at & 3) * 4 + c] : -1;
  }

  /** Desenha a linha y (0–239) no buffer RGBA. */
  renderLine(y) {
    const linha = this._linha || (this._linha = new Int16Array(256));
    const opacoFundo = this._opaco || (this._opaco = new Uint8Array(256));
    const dono = this._dono || (this._dono = new Int16Array(256));
    const fundo = this.vram[VRAM.PALETA];
    linha.fill(fundo); opacoFundo.fill(0);

    // 1) camada bitmap (índice 0 = transparente)
    if (this.mask & 0x01) {
      const base = y * 256;
      for (let x = 0; x < 256; x++) { const c = this.bitmap[base + x]; if (c) linha[x] = c; }
    }
    // 2) fundo de tiles com scroll (linhas acima de SPLIT_Y não rolam)
    if (this.mask & 0x02) {
      const fixo = this.splitY && y < this.splitY;
      const sx = fixo ? 0 : this.scrollX, sy = fixo ? 0 : this.scrollY;
      const wy = (y + sy) % MUNDO_A;
      for (let x = 0; x < 256; x++) {
        const c = this.pixelFundo((x + sx) % MUNDO_L, wy);
        if (c >= 0) { linha[x] = c; opacoFundo[x] = 1; }
      }
    }
    // 3) sprites: avaliação da linha (máx. 16), menor índice tem prioridade
    if (this.mask & 0x04) {
      const alt = this.sprites8x16 ? 16 : 8;
      dono.fill(-1);
      let n = 0;
      for (let s = 0; s < 64; s++) {
        const o = s * 4, sy = this.oam[o];
        if (sy >= 240 || y < sy || y >= sy + alt) continue;
        if (++n > 16) { this.overflow = 1; break; }
        const tile = this.oam[o + 1], at = this.oam[o + 2], sx = this.oam[o + 3];
        let py = y - sy;
        if (at & 0x80) py = alt - 1 - py;
        const t = alt === 16 ? (tile & 0xFE) + (py >> 3) : tile;
        const pa = VRAM.PADROES_SPRITE + t * 16 + (py & 7);
        const p0 = this.vram[pa], p1 = this.vram[pa + 8];
        for (let i = 0; i < 8; i++) {
          const x = sx + i;
          if (x > 255) break;
          const bit = (at & 0x40) ? i : 7 - i;
          const c = ((p0 >> bit) & 1) | (((p1 >> bit) & 1) << 1);
          if (!c) continue;
          if (dono[x] >= 0) {                  // dois sprites opacos no mesmo pixel
            if (!this.colisao) { this.colisao = 1; this.colA = dono[x]; this.colB = s; }
            continue;                          // o de menor índice permanece
          }
          dono[x] = s;
          if (s === 0 && opacoFundo[x]) this.sprite0 = 1;
          if ((at & 0x20) && opacoFundo[x]) continue;   // atrás do fundo
          linha[x] = this.vram[VRAM.PALETA + 0x10 + (at & 3) * 4 + c];
        }
      }
    }
    // 4) saída RGBA
    let k = y * 1024;
    for (let x = 0; x < 256; x++) {
      const c = linha[x] * 3;
      this.frame[k] = PALETA_MESTRA[c]; this.frame[k + 1] = PALETA_MESTRA[c + 1];
      this.frame[k + 2] = PALETA_MESTRA[c + 2]; this.frame[k + 3] = 255;
      k += 4;
    }
  }

  /** Redesenha o quadro inteiro com o estado atual (usado após HLT e no modo passo a passo). */
  renderFrame() {
    const salvo = [this.sprite0, this.overflow, this.colisao, this.colA, this.colB];
    for (let y = 0; y < 240; y++) this.renderLine(y);
    [this.sprite0, this.overflow, this.colisao, this.colA, this.colB] = salvo;
  }
}


// ===== src/core/apu.js =====
// =============================================================================
// Wakatta8bits — Wakatta APU (unidade de processamento de áudio)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Quatro canais inspirados no NES (ADR-007): Pulse 1, Pulse 2, Triangle, Noise.
// O núcleo GERA AMOSTRAS em JavaScript puro (determinístico e testável);
// o navegador apenas toca o buffer (src/platform/plataforma.js).
//
// Registradores de cada canal (base: P1=$6040, P2=$6048, TRI=$6050, NOISE=$6058):
//   +0 CTRL     bits 0–3 volume · bit 4 envelope (decai) · bit 5 ruído curto
//               bits 6–7 ciclo de trabalho do pulse (0=12,5% 1=25% 2=50% 3=75%)
//   +1 FREQ_LO  frequência em Hz (16 bits) — melhoria didática: o NES usa período
//   +2 FREQ_HI
//   +3 LENGTH   duração em quadros (0 = infinita)
//   +4 ENV_RATE quadros por degrau do envelope (0 trata como 1)
//   +5 SWEEP    variação de frequência por quadro, em Hz, com sinal (−128..127)
//   +6 TRIGGER  escrever qualquer valor inicia a nota
//   +7 STATUS   leitura: 1 se o canal está tocando
// $6060 ENABLE (bits 0–3 habilitam os canais) · $6061 MASTER (volume geral 0–15)
// =============================================================================

const NOMES_CANAIS = ['Pulse 1', 'Pulse 2', 'Triangle', 'Noise'];
const DUTY = [0.125, 0.25, 0.5, 0.75];

class Canal {
  constructor(tipo) { this.tipo = tipo; this.reset(); }
  reset() {
    this.ctrl = 0; this.freq = 0; this.length = 0; this.envRate = 0; this.sweep = 0;
    this.ativo = false; this.vol = 0; this.contLen = 0; this.contEnv = 0;
    this.fase = 0; this.lfsr = 1; this.acumRuido = 0;
  }
  disparar() {
    this.ativo = true;
    this.vol = this.ctrl & 0x0F;
    this.contLen = this.length;
    this.contEnv = this.envRate || 1;
    this.fase = 0;
  }
  /** Atualização de quadro (60 Hz): duração, envelope e sweep. */
  tickQuadro() {
    if (!this.ativo) return;
    if (this.length) { if (--this.contLen <= 0) { this.ativo = false; return; } }
    if (this.ctrl & 0x10) {
      if (--this.contEnv <= 0) { this.contEnv = this.envRate || 1; if (this.vol > 0) this.vol--; }
    }
    if (this.sweep && this.tipo !== 'noise') {
      const s = this.sweep < 128 ? this.sweep : this.sweep - 256;
      this.freq = Math.max(0, Math.min(65535, this.freq + s));
      if (this.freq < 20 || this.freq > 20000) this.ativo = false;
    }
  }
}

class APU {
  constructor(taxa = 44100) {
    this.taxa = taxa;
    this.canais = [new Canal('pulse'), new Canal('pulse'), new Canal('triangle'), new Canal('noise')];
    this.reset();
  }
  reset() { for (const c of this.canais) c.reset(); this.enable = 0x0F; this.master = 12; }

  read(r) {
    if (r === 0x20) return this.enable;
    if (r === 0x21) return this.master;
    const n = r >> 3, c = this.canais[n];
    if (!c) return 0;
    switch (r & 7) {
      case 0: return c.ctrl;
      case 1: return c.freq & 0xFF;
      case 2: return c.freq >> 8;
      case 3: return c.length;
      case 4: return c.envRate;
      case 5: return c.sweep;
      case 7: return c.ativo ? 1 : 0;
    }
    return 0;
  }

  write(r, v) {
    if (r === 0x20) { this.enable = v & 0x0F; return; }
    if (r === 0x21) { this.master = v & 0x0F; return; }
    const n = r >> 3, c = this.canais[n];
    if (!c) return;
    switch (r & 7) {
      case 0: c.ctrl = v; if (!(v & 0x10)) c.vol = v & 0x0F; break;
      case 1: c.freq = (c.freq & 0xFF00) | v; break;
      case 2: c.freq = (c.freq & 0x00FF) | (v << 8); break;
      case 3: c.length = v; break;
      case 4: c.envRate = v; break;
      case 5: c.sweep = v; break;
      case 6: c.disparar(); break;
    }
  }

  tickQuadro() { for (const c of this.canais) c.tickQuadro(); }

  /** Gera n amostras (−1..1) com o estado atual dos registradores. */
  gerar(n, saida = new Float32Array(n)) {
    const dt = 1 / this.taxa, ganhoGeral = (this.master / 15) * 0.22;
    for (let i = 0; i < n; i++) saida[i] = 0;
    this.canais.forEach((c, idx) => {
      if (!c.ativo || !(this.enable & (1 << idx)) || c.vol === 0 || c.freq < 20) return;
      const amp = (c.vol / 15) * ganhoGeral;
      if (c.tipo === 'pulse') {
        const duty = DUTY[c.ctrl >> 6];
        for (let i = 0; i < n; i++) {
          saida[i] += (c.fase < duty ? amp : -amp);
          c.fase += c.freq * dt; if (c.fase >= 1) c.fase -= Math.floor(c.fase);
        }
      } else if (c.tipo === 'triangle') {
        for (let i = 0; i < n; i++) {
          const t = c.fase < 0.5 ? c.fase * 4 - 1 : 3 - c.fase * 4;
          saida[i] += t * amp;
          c.fase += c.freq * dt; if (c.fase >= 1) c.fase -= Math.floor(c.fase);
        }
      } else {
        // Ruído: registrador de deslocamento (LFSR) de 15 bits relógio = freq Hz.
        const curto = (c.ctrl & 0x20) !== 0;
        for (let i = 0; i < n; i++) {
          c.acumRuido += c.freq * dt;
          while (c.acumRuido >= 1) {
            c.acumRuido -= 1;
            const b = (c.lfsr & 1) ^ ((c.lfsr >> (curto ? 6 : 1)) & 1);
            c.lfsr = (c.lfsr >> 1) | (b << 14);
          }
          saida[i] += (c.lfsr & 1) ? -amp : amp;
        }
      }
    });
    return saida;
  }
}


// ===== src/core/cpu.js =====
// =============================================================================
// Wakatta8bits — CPU de 8 bits
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Interpretador determinístico dirigido pela tabela única da ISA (isa.js).
// A CPU não conhece periféricos: lê e escreve apenas pelo barramento (bus),
// que é a Machine. Registradores: A, X, Y (8 bits), PC (16), SP (8), P (flags).
// =============================================================================

const FC = FLAGS.C, FZ = FLAGS.Z, FI = FLAGS.I, FV = FLAGS.V, FN = FLAGS.N;
const MASCARA_P = FN | FV | FI | FZ | FC;

class CPU {
  /** @param bus objeto com read(endereco) e write(endereco, valor) */
  constructor(bus) {
    this.bus = bus;
    this.cycles = 0;
    this.instructions = 0;
    this.reset();
  }

  /** Reinicia registradores e lê o vetor de RESET. Não apaga a memória (corrige C-03). */
  reset() {
    this.A = 0; this.X = 0; this.Y = 0;
    this.SP = 0xFF;
    this.P = FI;
    this.halted = false;
    this.waiting = false;
    this.nmiPending = false;
    this.irqLine = false;
    this.stop = null;          // motivo da última parada: {tipo, msg}
    this.cycles = 0;
    this.instructions = 0;
    this.PC = this.read16(0xFFFC);
  }

  // ---------------------------------------------------------------- memória
  read(a) { return this.bus.read(a & 0xFFFF); }
  write(a, v) { this.bus.write(a & 0xFFFF, v & 0xFF); }
  read16(a) { return this.read(a) | (this.read((a + 1) & 0xFFFF) << 8); }

  // ---------------------------------------------------------------- pilha
  push(v) {
    if (this.SP === 0x00) this.falha('Estouro de pilha: SP chegou a $00 e a próxima escrita sobrescreveria $01FF.');
    this.bus.write(0x0100 | this.SP, v & 0xFF);
    this.SP = (this.SP - 1) & 0xFF;
  }
  pull() {
    if (this.SP === 0xFF) { this.falha('Pilha vazia: desempilhamento com SP=$FF (RTS/PLA sem PHA/JSR correspondente?).'); return 0; }
    this.SP = (this.SP + 1) & 0xFF;
    return this.bus.read(0x0100 | this.SP);
  }

  // ---------------------------------------------------------------- flags
  flag(f) { return (this.P & f) !== 0 ? 1 : 0; }
  setFlag(f, on) { this.P = on ? (this.P | f) : (this.P & ~f); }
  setNZ(v) {
    this.P = (this.P & ~(FN | FZ)) | (v & 0x80) | (v === 0 ? FZ : 0);
    return v;
  }

  /** Erro de execução: para a CPU com mensagem didática. */
  falha(msg) {
    if (this.halted) return;
    this.halted = true;
    this.stop = { tipo: 'erro', msg };
  }

  /** Entrada em interrupção: empilha PC (alto, baixo) e P; I ← 1; salta pelo vetor. */
  interromper(vetor) {
    this.push(this.PC >> 8);
    this.push(this.PC & 0xFF);
    this.push(this.P & MASCARA_P);
    this.P |= FI;
    this.PC = this.read16(vetor);
    this.waiting = false;
    this.cycles += CICLOS_INTERRUPCAO;
    return CICLOS_INTERRUPCAO;
  }

  /** Calcula o endereço efetivo do operando. -1 = acumulador. */
  enderecoEfetivo(e, pc) {
    switch (e.mode) {
      case 'imp': return 0;
      case 'acc': return -1;
      case 'imm': return (pc + 1) & 0xFFFF;
      case 'zp': return this.read(pc + 1);
      case 'zpx': return (this.read(pc + 1) + this.X) & 0xFF;
      case 'zpy': return (this.read(pc + 1) + this.Y) & 0xFF;
      case 'abs': return this.read16(pc + 1);
      case 'absx': return (this.read16(pc + 1) + this.X) & 0xFFFF;
      case 'absy': return (this.read16(pc + 1) + this.Y) & 0xFFFF;
      case 'ind': return this.read16(this.read16(pc + 1));
      case 'izx': {
        const z = (this.read(pc + 1) + this.X) & 0xFF;
        return this.read(z) | (this.read((z + 1) & 0xFF) << 8);
      }
      case 'izy': {
        const z = this.read(pc + 1);
        return ((this.read(z) | (this.read((z + 1) & 0xFF) << 8)) + this.Y) & 0xFFFF;
      }
      case 'rel': {
        const d = this.read(pc + 1);
        return (pc + 2 + (d < 128 ? d : d - 256)) & 0xFFFF;
      }
      case 'sr': return 0x0100 | ((this.SP + this.read(pc + 1)) & 0xFF);
    }
    return 0;
  }

  /**
   * Executa uma instrução (ou atende uma interrupção pendente).
   * Retorna os ciclos gastos (0 se parada ou dormindo).
   */
  step() {
    if (this.halted) return 0;
    if (this.nmiPending) { this.nmiPending = false; return this.interromper(0xFFFA); }
    if (this.irqLine && !(this.P & FI)) return this.interromper(0xFFFE);
    if (this.waiting) return 0;

    const pc = this.PC;
    const op = this.read(pc);
    const e = OPCODES[op];
    if (!e) {
      this.falha(`Opcode inválido $${hex(op)} em $${hex(pc, 4)}.`);
      return 0;
    }
    const ea = this.enderecoEfetivo(e, pc);
    this.PC = (pc + e.size) & 0xFFFF;
    const extra = EXEC[e.m](this, ea, e.mode) || 0;
    const c = e.cycles + extra;
    this.cycles += c;
    this.instructions++;
    return c;
  }

  /** Estado resumido (para depurador e testes). */
  estado() {
    return { A: this.A, X: this.X, Y: this.Y, SP: this.SP, PC: this.PC, P: this.P,
      N: this.flag(FN), V: this.flag(FV), I: this.flag(FI), Z: this.flag(FZ), C: this.flag(FC),
      cycles: this.cycles, instructions: this.instructions, halted: this.halted, waiting: this.waiting };
  }
}

// ----------------------------------------------------------------- semântica
function lerOperando(c, ea) { return ea === -1 ? c.A : c.read(ea); }

function somar(c, m) {
  const a = c.A, r = a + m + (c.P & FC);
  c.setFlag(FC, r > 0xFF);
  c.setFlag(FV, (~(a ^ m) & (a ^ r) & 0x80) !== 0);
  c.A = c.setNZ(r & 0xFF);
}
function comparar(c, reg, m) {
  c.setFlag(FC, reg >= m);
  c.setNZ((reg - m) & 0xFF);
}
/** Leitura-modificação-escrita na memória ou no acumulador. */
function rmw(c, ea, f) {
  if (ea === -1) { c.A = c.setNZ(f(c.A) & 0xFF); return; }
  const v = c.setNZ(f(c.read(ea)) & 0xFF);
  c.write(ea, v);
}
function desviar(c, cond, ea) {
  if (!cond) return 0;
  c.PC = ea;
  return CICLOS_DESVIO_TOMADO;
}

/** Tabela de execução: uma função por mnemônico. Retorno = ciclos extras. */
const EXEC = {
  BRK(c) { c.stop = { tipo: 'brk', msg: `BRK em $${hex((c.PC - 1) & 0xFFFF, 4)}` }; },
  NOP() {},
  HLT(c) { c.halted = true; c.stop = { tipo: 'hlt', msg: 'Programa encerrado (HLT).' }; },
  WAI(c) { c.waiting = true; },

  LDA(c, ea) { c.A = c.setNZ(c.read(ea)); },
  LDX(c, ea) { c.X = c.setNZ(c.read(ea)); },
  LDY(c, ea) { c.Y = c.setNZ(c.read(ea)); },
  STA(c, ea) { c.write(ea, c.A); },
  STX(c, ea) { c.write(ea, c.X); },
  STY(c, ea) { c.write(ea, c.Y); },
  STZ(c, ea) { c.write(ea, 0); },

  TAX(c) { c.X = c.setNZ(c.A); },
  TAY(c) { c.Y = c.setNZ(c.A); },
  TXA(c) { c.A = c.setNZ(c.X); },
  TYA(c) { c.A = c.setNZ(c.Y); },
  TSX(c) { c.X = c.setNZ(c.SP); },
  TXS(c) { c.SP = c.X; },

  PHA(c) { c.push(c.A); },
  PHP(c) { c.push(c.P & MASCARA_P); },
  PHX(c) { c.push(c.X); },
  PHY(c) { c.push(c.Y); },
  PLA(c) { c.A = c.setNZ(c.pull()); },
  PLP(c) { c.P = c.pull() & MASCARA_P; },
  PLX(c) { c.X = c.setNZ(c.pull()); },
  PLY(c) { c.Y = c.setNZ(c.pull()); },

  ADD(c, ea) { c.P &= ~FC; somar(c, c.read(ea)); },
  ADC(c, ea) { somar(c, c.read(ea)); },
  SUB(c, ea) { c.P |= FC; somar(c, c.read(ea) ^ 0xFF); },
  SBC(c, ea) { somar(c, c.read(ea) ^ 0xFF); },

  AND(c, ea) { c.A = c.setNZ(c.A & c.read(ea)); },
  ORA(c, ea) { c.A = c.setNZ(c.A | c.read(ea)); },
  EOR(c, ea) { c.A = c.setNZ(c.A ^ c.read(ea)); },
  BIT(c, ea, mode) {
    const m = c.read(ea);
    c.setFlag(FZ, (c.A & m) === 0);
    if (mode !== 'imm') { c.setFlag(FN, m & 0x80); c.setFlag(FV, m & 0x40); }
  },

  CMP(c, ea) { comparar(c, c.A, c.read(ea)); },
  CPX(c, ea) { comparar(c, c.X, c.read(ea)); },
  CPY(c, ea) { comparar(c, c.Y, c.read(ea)); },

  INC(c, ea) { rmw(c, ea, v => v + 1); },
  DEC(c, ea) { rmw(c, ea, v => v - 1); },
  INX(c) { c.X = c.setNZ((c.X + 1) & 0xFF); },
  INY(c) { c.Y = c.setNZ((c.Y + 1) & 0xFF); },
  DEX(c) { c.X = c.setNZ((c.X - 1) & 0xFF); },
  DEY(c) { c.Y = c.setNZ((c.Y - 1) & 0xFF); },

  ASL(c, ea) { const v = lerOperando(c, ea); c.setFlag(FC, v & 0x80); rmw(c, ea, x => x << 1); },
  LSR(c, ea) { const v = lerOperando(c, ea); c.setFlag(FC, v & 0x01); rmw(c, ea, x => x >> 1); },
  ROL(c, ea) { const v = lerOperando(c, ea), ci = c.P & FC; c.setFlag(FC, v & 0x80); rmw(c, ea, x => (x << 1) | ci); },
  ROR(c, ea) { const v = lerOperando(c, ea), ci = c.P & FC; c.setFlag(FC, v & 0x01); rmw(c, ea, x => (x >> 1) | (ci << 7)); },

  JMP(c, ea) { c.PC = ea; },
  JSR(c, ea) { c.push(c.PC >> 8); c.push(c.PC & 0xFF); c.PC = ea; },
  RTS(c) { const lo = c.pull(), hi = c.pull(); if (!c.halted) c.PC = lo | (hi << 8); },
  RTI(c) { c.P = c.pull() & MASCARA_P; const lo = c.pull(), hi = c.pull(); if (!c.halted) c.PC = lo | (hi << 8); },

  BEQ(c, ea) { return desviar(c, c.P & FZ, ea); },
  BNE(c, ea) { return desviar(c, !(c.P & FZ), ea); },
  BCS(c, ea) { return desviar(c, c.P & FC, ea); },
  BCC(c, ea) { return desviar(c, !(c.P & FC), ea); },
  BMI(c, ea) { return desviar(c, c.P & FN, ea); },
  BPL(c, ea) { return desviar(c, !(c.P & FN), ea); },
  BVS(c, ea) { return desviar(c, c.P & FV, ea); },
  BVC(c, ea) { return desviar(c, !(c.P & FV), ea); },
  BRA(c, ea) { return desviar(c, true, ea); },

  CLC(c) { c.P &= ~FC; },
  SEC(c) { c.P |= FC; },
  CLI(c) { c.P &= ~FI; },
  SEI(c) { c.P |= FI; },
  CLV(c) { c.P &= ~FV; },
};


// ===== src/core/machine.js =====
// =============================================================================
// Wakatta8bits — Máquina: barramento, mapa de memória e temporização
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// A Machine é o BARRAMENTO da CPU: decodifica cada endereço (ADR-005) e o
// encaminha à RAM, à ROM ou ao registrador do dispositivo de E/S correto.
// Também orquestra o tempo (ADR-004): 262 linhas × 114 ciclos por quadro;
// linhas 0–239 visíveis, VBlank a partir da linha 241, 60 quadros/s.
// Tudo é determinístico: mesmas entradas → mesmos estados.
// =============================================================================




/** Dispositivo de entrada: dois controles + fila de caracteres do teclado. */
class Entrada {
  constructor() { this.reset(); }
  reset() {
    this.atual = [0, 0];      // estado que o hospedeiro informa a qualquer momento
    this.quadro = [0, 0];     // estado amostrado no início do quadro
    this.anterior = [0, 0];
    this.fila = [];
  }
  /** Hospedeiro (IDE/testes) define os botões pressionados do controle n. */
  definir(n, mascara) { this.atual[n] = mascara & 0xFF; }
  digitar(ch) { if (this.fila.length < 32) this.fila.push(ch & 0xFF); }
  /** Amostragem no início de cada quadro: calcula bordas pressionado/solto. */
  amostrar() { this.anterior = this.quadro.slice(); this.quadro = this.atual.slice(); }
  read(r) {
    const n = r >= 3 ? 1 : 0, k = r % 3;
    if (r === 6) return this.fila.length ? this.fila.shift() : 0;
    if (r > 6) return 0;
    if (k === 0) return this.quadro[n];
    if (k === 1) return this.quadro[n] & ~this.anterior[n] & 0xFF;
    return ~this.quadro[n] & this.anterior[n] & 0xFF;
  }
  write() {}
}

/** Dispositivo de sistema: contador de quadros, gerador aleatório e console. */
class Sistema {
  constructor(maq) { this.maq = maq; this.reset(); }
  reset() { this.rng = 0xACE1; this.printLo = 0; }
  proximoAleatorio() {
    for (let i = 0; i < 8; i++) { const b = this.rng & 1; this.rng >>= 1; if (b) this.rng ^= 0xB400; }
    return this.rng & 0xFF;
  }
  read(r) {
    switch (r) {
      case 0x00: return this.maq.quadro & 0xFF;
      case 0x01: return (this.maq.quadro >> 8) & 0xFF;
      case 0x02: return this.proximoAleatorio();
    }
    return 0;
  }
  write(r, v) {
    switch (r) {
      case 0x02: this.rng = (v << 8) | v | 1; break;
      case 0x04: this.maq.emitirConsole(String.fromCharCode(v)); break;
      case 0x05: this.maq.emitirConsole(String(v)); break;
      case 0x06: this.printLo = v; break;
      case 0x07: { let n = this.printLo | (v << 8); if (n > 32767) n -= 65536; this.maq.emitirConsole(String(n)); break; }
    }
  }
}

class Machine {
  constructor() {
    this.mem = new Uint8Array(65536);
    this.ppu = new PPU();
    this.apu = new APU();
    this.entrada = new Entrada();
    this.sistema = new Sistema(this);
    this.programa = null;          // imagem carregada (segmentos)
    this.breakpoints = new Set();
    this.historico = new Uint16Array(256); this.histPos = 0; this.histN = 0;
    this.saidaConsole = '';
    this.avisos = [];
    this.aoConsole = null;         // callback(texto)
    this.aoAudio = null;           // callback(Float32Array) por quadro
    this.rastrear = false;         // registra acessos ao barramento (modo passo)
    this.rastro = [];
    this.amostrasPorQuadro = Math.round(this.apu.taxa / TEMPO.QUADROS_POR_SEGUNDO);
    this.cpu = new CPU(this);
    this.reset();
  }

  // ------------------------------------------------------------- barramento
  read(a) {
    let v;
    if (a < 0x6000 || a >= 0x8000) v = this.mem[a];
    else if (a <= 0x60FF) v = this.lerES(a - 0x6000);
    else v = 0;
    if (this.rastrear) this.rastro.push({ a, v, w: false });
    return v;
  }
  write(a, v) {
    if (this.rastrear) this.rastro.push({ a, v, w: true });
    if (a < 0x6000) { this.mem[a] = v; return; }
    if (a <= 0x60FF) { this.escreverES(a - 0x6000, v); return; }
    if (a >= 0x8000) this.avisar(`Escrita em ROM ignorada: $${hex(a, 4)} ← $${hex(v)} (PC=$${hex(this.cpu.PC, 4)}).`);
    else this.avisar(`Escrita em região reservada ignorada: $${hex(a, 4)} (PC=$${hex(this.cpu.PC, 4)}).`);
  }
  lerES(r) {
    if (r < 0x40) return this.ppu.read(r);
    if (r < 0x80) return this.apu.read(r - 0x40);
    if (r < 0x90) return this.entrada.read(r - 0x80);
    return this.sistema.read(r - 0x90);
  }
  escreverES(r, v) {
    if (r < 0x40) {
      const pedido = this.ppu.write(r, v);
      if (pedido) {                                  // OAM DMA: copia uma página e rouba 512 ciclos
        const base = (pedido.dma & 0xFF) << 8;
        this.ppu.dma(this.mem.subarray(base, base + 256));
        this.cpu.cycles += 512;
      }
      return;
    }
    if (r < 0x80) return this.apu.write(r - 0x40, v);
    if (r < 0x90) return this.entrada.write(r - 0x80, v);
    return this.sistema.write(r - 0x90, v);
  }
  /**
   * Leitura SEM efeitos colaterais (para depurador e painéis): não limpa o
   * VBlank, não avança o gerador aleatório nem consome teclas.
   */
  espiar(a) {
    a &= 0xFFFF;
    if (a < 0x6000 || a >= 0x8000) return this.mem[a];
    if (a > 0x60FF) return 0;
    const r = a - 0x6000, p = this.ppu;
    if (r === 0x02) return (p.vblank << 7) | (p.sprite0 << 6) | (p.overflow << 5) | (p.colisao << 4);
    if (r === 0x0B) return p.vram[p.vaddr & 0x3FFF];
    if (r === 0x86) return this.entrada.fila[0] || 0;
    if (r === 0x92) return this.sistema.rng & 0xFF;
    return this.lerES(r);
  }
  avisar(msg) { if (this.avisos.length < 50) this.avisos.push(msg); }
  emitirConsole(txt) {
    this.saidaConsole += txt;
    if (this.saidaConsole.length > 20000) this.saidaConsole = this.saidaConsole.slice(-10000);
    if (this.aoConsole) this.aoConsole(txt);
  }

  // ------------------------------------------------------------- carga e reset
  /**
   * Carrega um programa montado: { segments: [{origin, bytes}], entry? }.
   * Se o programa não define o vetor de RESET, ele aponta para entry (ou $8000).
   */
  carregar(programa) {
    this.programa = programa;
    this.reset();
  }

  /** Reset: restaura a imagem do programa, reinicia dispositivos e CPU (o programa NÃO é apagado). */
  reset() {
    this.mem.fill(0);
    let temReset = false;
    if (this.programa) {
      for (const s of this.programa.segments) {
        this.mem.set(s.bytes, s.origin);
        if (s.origin <= 0xFFFC && s.origin + s.bytes.length >= 0xFFFE) temReset = true;
      }
      if (!temReset) {
        const e = this.programa.entry ?? 0x8000;
        this.mem[0xFFFC] = e & 0xFF; this.mem[0xFFFD] = e >> 8;
      }
    }
    this.ppu.reset(); this.apu.reset(); this.entrada.reset(); this.sistema.reset();
    this.quadro = 0; this.linha = 0;
    this.saidaConsole = ''; this.avisos = [];
    this.histPos = 0; this.histN = 0;
    this.cpu.reset();
    this.proximaLinha = TEMPO.CICLOS_POR_LINHA;
    this.pularBreakpoint = -1;
  }

  // ------------------------------------------------------------- tempo
  /** Fecha a linha atual: desenha, inicia VBlank ou encerra o quadro. Retorna true no fim do quadro. */
  fecharLinha() {
    const y = this.linha;
    if (y < TEMPO.LINHAS_VISIVEIS) this.ppu.renderLine(y);
    else if (y === TEMPO.LINHA_VBLANK) {
      this.ppu.inicioVBlank();
      if (this.ppu.nmiHabilitado) this.cpu.nmiPending = true;
      this.cpu.waiting = false;                      // WAI acorda no VBlank
    }
    this.linha++;
    this.proximaLinha += TEMPO.CICLOS_POR_LINHA;
    if (this.linha === TEMPO.LINHAS_POR_QUADRO) {
      this.linha = 0;
      this.ppu.fimQuadro();
      if (this.aoAudio) this.aoAudio(this.apu.gerar(this.amostrasPorQuadro));
      this.apu.tickQuadro();
      this.quadro++;
      this.entrada.amostrar();
      return true;
    }
    return false;
  }

  /**
   * Executa uma instrução (ou deixa o tempo passar se a CPU dorme em WAI).
   * Retorna {fimQuadro, parada} — parada: null | {tipo, msg}.
   */
  passo() {
    const cpu = this.cpu;
    if (cpu.halted) return { fimQuadro: false, parada: cpu.stop };
    cpu.stop = null;
    if (cpu.waiting && !cpu.nmiPending) cpu.cycles = Math.max(cpu.cycles, this.proximaLinha);
    else {
      if (!cpu.nmiPending) {
        this.historico[this.histPos] = cpu.PC;
        this.histPos = (this.histPos + 1) & 0xFF;
        if (this.histN < 256) this.histN++;
      }
      cpu.step();
    }
    let fim = false;
    while (cpu.cycles >= this.proximaLinha) if (this.fecharLinha()) fim = true;
    return { fimQuadro: fim, parada: cpu.stop };
  }

  /**
   * Executa até o fim do quadro atual ou até uma parada (HLT, BRK, erro, breakpoint).
   * Retorna {tipo: 'quadro'|'hlt'|'brk'|'erro'|'breakpoint', msg?}.
   */
  executarQuadro() {
    const cpu = this.cpu;
    for (;;) {
      if (cpu.halted) return cpu.stop || { tipo: 'hlt', msg: 'CPU parada.' };
      if (this.breakpoints.size && !cpu.waiting && this.breakpoints.has(cpu.PC) && this.pularBreakpoint !== cpu.PC) {
        this.pularBreakpoint = cpu.PC;
        return { tipo: 'breakpoint', msg: `Breakpoint em $${hex(cpu.PC, 4)}.` };
      }
      this.pularBreakpoint = -1;
      const r = this.passo();
      if (r.parada) return r.parada;
      if (r.fimQuadro) return { tipo: 'quadro' };
    }
  }

  /** Executa n quadros (testes e modo sem interface). Para em qualquer parada. */
  executarQuadros(n) {
    let r = { tipo: 'quadro' };
    for (let i = 0; i < n; i++) { r = this.executarQuadro(); if (r.tipo !== 'quadro') break; }
    return r;
  }

  /** Últimos endereços executados (mais antigo → mais recente). */
  ultimosPCs(n = 32) {
    const out = [], k = Math.min(n, this.histN);
    for (let i = k; i > 0; i--) out.push(this.historico[(this.histPos - i) & 0xFF]);
    return out;
  }
}


// ===== src/tools/assembler.js =====
// =============================================================================
// Wakatta8bits — Assembler (Wakatta Assembly → código de máquina)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Duas passagens sobre a MESMA representação de cada linha (corrige A-01/A-10):
//   1ª passagem: analisa as linhas, define rótulos e decide modo/tamanho;
//   2ª passagem: avalia expressões e emite bytes pela tabela única da ISA.
//
// Sintaxe resumida:
//   rotulo:            define rótulo (sensível a maiúsculas)
//   @laco:             rótulo local (válido até o próximo rótulo global)
//   NOME = expr        constante (também: .EQU NOME, expr)
//   LDA #<tabela+1     operandos com expressões: + - * / % & | ^ << >> ~ < > ( )
//   ; ou //            comentário
// Diretivas: .ORG .BYTE .WORD .TEXT .ASCIIZ .RES .ALIGN .EQU .LINE
// Literais: 42  $2A  0x2A  %101010  0b101010  'A'   ("textos" em .BYTE/.TEXT)
// =============================================================================

class ErroMontagem extends Error {
  constructor(erros) {
    super(erros.map(e => `Linha ${e.linha}, coluna ${e.coluna}: ${e.msg}`).join('\n'));
    this.name = 'ErroMontagem';
    this.erros = erros;
  }
}

// ------------------------------------------------------------------ lexer
const RE_TOKEN = /\s*(?:(\$[0-9A-Fa-f]+|0[xX][0-9A-Fa-f]+|%[01]+|0[bB][01]+|\d+)|('(?:\\.|[^'\\])')|("(?:\\.|[^"\\])*")|([A-Za-z_.@][\w.@]*)|(<<|>>|[-+*/%&|^~<>()#,:=\[\]]))/y;

function escapar(s) {
  return s.replace(/\\(n|t|0|\\|"|')/g, (_, c) => ({ n: '\n', t: '\t', 0: '\0', '\\': '\\', '"': '"', "'": "'" })[c]);
}

/** Divide uma linha em tokens; retorna {tokens, erro}. Comentários são removidos aqui. */
function tokenizar(linha) {
  const tokens = [];
  let p = 0;
  while (p < linha.length) {
    const resto = linha.slice(p);
    if (/^\s*$/.test(resto)) break;
    if (/^\s*(;|\/\/)/.test(resto)) break;
    RE_TOKEN.lastIndex = p;
    const m = RE_TOKEN.exec(linha);
    if (!m) {
      const col = p + resto.search(/\S/) + 1;
      return { tokens, erro: { coluna: col, msg: `Caractere inesperado: "${linha[col - 1]}"` } };
    }
    const col = m.index + m[0].search(/\S/) + 1;
    if (m[1] !== undefined) {
      let t = m[1], v;
      if (t[0] === '$') v = parseInt(t.slice(1), 16);
      else if (t[0] === '%') v = parseInt(t.slice(1), 2);
      else if (/^0[xX]/.test(t)) v = parseInt(t.slice(2), 16);
      else if (/^0[bB]/.test(t)) v = parseInt(t.slice(2), 2);
      else v = parseInt(t, 10);
      tokens.push({ k: 'num', v, col, txt: t });
    } else if (m[2] !== undefined) tokens.push({ k: 'num', v: escapar(m[2].slice(1, -1)).charCodeAt(0), col, txt: m[2] });
    else if (m[3] !== undefined) tokens.push({ k: 'str', v: escapar(m[3].slice(1, -1)), col });
    else if (m[4] !== undefined) tokens.push({ k: 'id', v: m[4], col });
    else tokens.push({ k: 'op', v: m[5], col });
    p = RE_TOKEN.lastIndex;
  }
  return { tokens };
}

// ------------------------------------------------------------------ expressões
class Indefinido extends Error { constructor(nome) { super(nome); this.nome = nome; } }

/**
 * Avaliador de expressões por descida recursiva.
 * prioridade (menor → maior): |  ^  &  << >>  + -  * / %  unários (- ~ < >)
 */
function avaliar(tokens, inicio, fim, ctx) {
  let p = inicio;
  const ver = () => (p < fim ? tokens[p] : null);
  const ehOp = (v) => { const t = ver(); return t && t.k === 'op' && t.v === v; };
  const erro = (msg, t = ver()) => { const e = new Error(msg); e.coluna = t ? t.col : (tokens[fim - 1]?.col ?? 1); throw e; };

  function primario() {
    const t = ver();
    if (!t) erro('Expressão incompleta.');
    if (t.k === 'num') { p++; return t.v; }
    if (t.k === 'id') { p++; return ctx.simbolo(t.v, t); }
    if (t.k === 'op') {
      if (t.v === '(' || t.v === '[') {
        p++; const v = ou(); const fecha = t.v === '(' ? ')' : ']';
        if (!ehOp(fecha)) erro(`Esperado "${fecha}".`);
        p++; return v;
      }
      if (t.v === '-') { p++; return -primario(); }
      if (t.v === '+') { p++; return primario(); }
      if (t.v === '~') { p++; return ~primario() & 0xFFFF; }
      if (t.v === '<') { p++; return primario() & 0xFF; }          // byte baixo
      if (t.v === '>') { p++; return (primario() >> 8) & 0xFF; }   // byte alto
      if (t.v === '*') { p++; return ctx.pc; }                     // endereço atual
    }
    if (t.k === 'str' && t.v.length === 1) { p++; return t.v.charCodeAt(0); }
    erro(`Operando inesperado: "${t.v}"`);
  }
  function mult() {
    let v = primario();
    while (ehOp('*') || ehOp('/') || ehOp('%')) {
      const o = tokens[p++].v, d = primario();
      if (o !== '*' && d === 0) erro('Divisão por zero na expressão.');
      v = o === '*' ? v * d : o === '/' ? Math.trunc(v / d) : v % d;
    }
    return v;
  }
  function soma() { let v = mult(); while (ehOp('+') || ehOp('-')) { const o = tokens[p++].v; const d = mult(); v = o === '+' ? v + d : v - d; } return v; }
  function desloc() { let v = soma(); while (ehOp('<<') || ehOp('>>')) { const o = tokens[p++].v; const d = soma(); v = o === '<<' ? v << d : v >> d; } return v; }
  function e_() { let v = desloc(); while (ehOp('&')) { p++; v &= desloc(); } return v; }
  function xou() { let v = e_(); while (ehOp('^')) { p++; v ^= e_(); } return v; }
  function ou() { let v = xou(); while (ehOp('|')) { p++; v |= xou(); } return v; }

  const v = ou();
  if (p !== fim) erro(`Símbolo inesperado na expressão: "${tokens[p].v}"`, tokens[p]);
  return v;
}

// ------------------------------------------------------------------ montagem
const RAMIFICACOES = new Set(['BEQ', 'BNE', 'BCS', 'BCC', 'BMI', 'BPL', 'BVS', 'BVC', 'BRA']);

/**
 * Monta um programa.
 * @param {string} fonte
 * @param {object} [op] { origem=$8000, predefinidos=REG }
 * @returns {{segments, symbols, lineMap, cLineMap, listing, entry, size}}
 * @throws {ErroMontagem} com a lista de todos os erros encontrados
 */
function montar(fonte, op = {}) {
  const origem = op.origem ?? 0x8000;
  const predef = op.predefinidos ?? REG;
  const linhas = fonte.split(/\r?\n/);
  const erros = [];
  const simbolos = Object.create(null);       // definidos pelo programa
  const stmts = [];

  const registrarErro = (linha, coluna, msg) => erros.push({ linha, coluna: coluna || 1, msg });

  // ---------------- análise (uma única vez por linha)
  let escopo = '';
  linhas.forEach((texto, i) => {
    const nl = i + 1;
    const { tokens, erro } = tokenizar(texto);
    if (erro) { registrarErro(nl, erro.coluna, erro.msg); return; }
    let t = tokens, k = 0;
    const st = { linha: nl, texto, rotulos: [] };
    // rótulos "nome:"
    while (k + 1 < t.length && t[k].k === 'id' && t[k + 1].k === 'op' && t[k + 1].v === ':') {
      let nome = t[k].v;
      if (nome[0] === '@') nome = escopo + nome; else escopo = nome;
      st.rotulos.push({ nome, col: t[k].col });
      k += 2;
    }
    st.escopo = escopo;
    t = t.slice(k);
    if (!t.length) { stmts.push(st); return; }
    // constante "NOME = expr"
    if (t.length >= 2 && t[0].k === 'id' && t[1].k === 'op' && t[1].v === '=') {
      st.tipo = 'const'; st.nome = t[0].v; st.col = t[0].col; st.expr = t.slice(2);
      if (!st.expr.length) registrarErro(nl, t[1].col, 'Falta o valor da constante.');
      stmts.push(st); return;
    }
    const cab = t[0];
    if (cab.k !== 'id') { registrarErro(nl, cab.col, `Esperada instrução ou diretiva, encontrado "${cab.v}".`); return; }
    if (cab.v[0] === '.') {
      st.tipo = 'dir'; st.dir = cab.v.toUpperCase(); st.col = cab.col; st.args = t.slice(1);
      stmts.push(st); return;
    }
    let mn = cab.v.toUpperCase();
    if (APELIDOS[mn]) mn = APELIDOS[mn];
    if (!MNEMONICOS[mn]) { registrarErro(nl, cab.col, `Instrução desconhecida: "${cab.v}".`); return; }
    st.tipo = 'ins'; st.mn = mn; st.col = cab.col; st.ops = t.slice(1);
    stmts.push(st);
  });

  // ---------------- tabela de símbolos e resolução
  const procurar = (nome, escopoAtual) => {
    const n = nome[0] === '@' ? escopoAtual + nome : nome;
    if (n in simbolos) return simbolos[n];
    if (nome in predef) return predef[nome];
    return undefined;
  };
  const ctxDe = (st, pc, estrito) => ({
    pc,
    simbolo(nome, tok) {
      const v = procurar(nome, st.escopo);
      if (v === undefined) {
        if (!estrito) throw new Indefinido(nome);
        const e = new Error(`Rótulo ou constante não definido: "${nome}".`); e.coluna = tok.col; throw e;
      }
      return v;
    },
  });
  const tentar = (toks, st, pc) => {         // 1ª passagem: undefined se houver referência futura
    try { return avaliar(toks, 0, toks.length, ctxDe(st, pc, false)); }
    catch (e) { if (e instanceof Indefinido) return undefined; throw e; }
  };
  const valor = (toks, st, pc) => avaliar(toks, 0, toks.length, ctxDe(st, pc, true));

  /** Separa a lista de argumentos por vírgulas de nível 0. */
  function separar(toks) {
    const partes = []; let atual = [], prof = 0;
    for (const t of toks) {
      if (t.k === 'op' && (t.v === '(' || t.v === '[')) prof++;
      if (t.k === 'op' && (t.v === ')' || t.v === ']')) prof--;
      if (t.k === 'op' && t.v === ',' && prof === 0) { partes.push(atual); atual = []; } else atual.push(t);
    }
    if (atual.length || partes.length) partes.push(atual);
    return partes;
  }

  /** Classifica o operando: {modo, expr} (modo ainda pode ser 'mem' = zp ou abs). */
  function classificar(st) {
    const o = st.ops, ins = MNEMONICOS[st.mn], tem = m => ins.modes.includes(m);
    const fimEh = (a, b) => o.length >= 2 && o[o.length - 2].k === 'op' && o[o.length - 2].v === a &&
      o[o.length - 1].k === 'id' && o[o.length - 1].v.toUpperCase() === b;
    if (!o.length) {
      if (tem('imp')) return { modo: 'imp' };
      if (tem('acc')) return { modo: 'acc' };
      throw Object.assign(new Error(`${st.mn} exige operando.`), { coluna: st.col });
    }
    if (o.length === 1 && o[0].k === 'id' && o[0].v.toUpperCase() === 'A' && tem('acc')) return { modo: 'acc' };
    if (RAMIFICACOES.has(st.mn)) return { modo: 'rel', expr: o };
    if (o[0].k === 'op' && o[0].v === '#') return { modo: 'imm', expr: o.slice(1) };
    if (o[0].k === 'op' && o[0].v === '(') {
      // (expr,X)  (expr),Y  (expr)
      const ult = o[o.length - 1];
      if (ult.k === 'op' && ult.v === ')' && o.length >= 5 && o[o.length - 3].v === ',' && o[o.length - 2].k === 'id' && o[o.length - 2].v.toUpperCase() === 'X')
        return { modo: 'izx', expr: o.slice(1, -3) };
      if (fimEh(',', 'Y') && o[o.length - 3].k === 'op' && o[o.length - 3].v === ')')
        return { modo: 'izy', expr: o.slice(1, -3) };
      if (ult.k === 'op' && ult.v === ')' && parentesesExterno(o)) return { modo: 'ind', expr: o.slice(1, -1) };
    }
    if (fimEh(',', 'X')) return { modo: 'mx', expr: o.slice(0, -2) };
    if (fimEh(',', 'Y')) return { modo: 'my', expr: o.slice(0, -2) };
    if (fimEh(',', 'S')) return { modo: 'sr', expr: o.slice(0, -2) };
    return { modo: 'mem', expr: o };
  }
  function parentesesExterno(o) {
    let prof = 0;
    for (let i = 0; i < o.length; i++) {
      if (o[i].k === 'op' && o[i].v === '(') prof++;
      if (o[i].k === 'op' && o[i].v === ')') { prof--; if (prof === 0 && i !== o.length - 1) return false; }
    }
    return true;
  }

  // ---------------- 1ª passagem
  let pc = origem;
  for (const st of stmts) {
    st.pc = pc;
    for (const r of st.rotulos) {
      if (r.nome in simbolos) registrarErro(st.linha, r.col, `Rótulo duplicado: "${r.nome}".`);
      else simbolos[r.nome] = pc;
    }
    try {
      if (st.tipo === 'const') {
        if (st.nome in simbolos) registrarErro(st.linha, st.col, `Constante duplicada: "${st.nome}".`);
        const v = tentar(st.expr, st, pc);
        if (v === undefined) registrarErro(st.linha, st.col, `A constante "${st.nome}" usa símbolo ainda não definido (defina antes de usar).`);
        else simbolos[st.nome] = v;
      } else if (st.tipo === 'dir') {
        pc = primeiraPassagemDiretiva(st, pc);
      } else if (st.tipo === 'ins') {
        const c = classificar(st), ins = MNEMONICOS[st.mn], tem = m => ins.modes.includes(m);
        let modo = c.modo;
        if (modo === 'mem' || modo === 'mx' || modo === 'my') {
          const v = tentar(c.expr, st, pc);
          const zp = modo === 'mem' ? 'zp' : modo === 'mx' ? 'zpx' : 'zpy';
          const ab = modo === 'mem' ? 'abs' : modo === 'mx' ? 'absx' : 'absy';
          modo = (v !== undefined && v >= 0 && v <= 0xFF && tem(zp)) ? zp : (tem(ab) ? ab : zp);
        }
        if (!tem(modo)) {
          registrarErro(st.linha, st.col, `${st.mn} não aceita o modo ${MODES[modo]?.nome ?? modo} (${MODES[modo]?.sintaxe ?? ''}). Modos válidos: ${ins.modes.map(m => MODES[m].sintaxe || '(nenhum)').join('  ')}.`);
          st.tipo = 'ignorar';
        } else {
          st.modo = modo; st.expr = c.expr; pc += MODES[modo].size;
        }
      }
    } catch (e) {
      registrarErro(st.linha, e.coluna, e.message);
      st.tipo = 'ignorar';
    }
    if (pc > 0x10000) { registrarErro(st.linha, 1, 'O programa ultrapassou o fim da memória ($FFFF).'); break; }
  }

  function primeiraPassagemDiretiva(st, pc) {
    const a = separar(st.args);
    switch (st.dir) {
      case '.ORG': {
        const v = tentar(st.args, st, pc);
        if (v === undefined) throw Object.assign(new Error('.ORG não pode usar símbolo definido depois.'), { coluna: st.col });
        if (v < 0 || v > 0xFFFF) throw Object.assign(new Error('.ORG fora de $0000–$FFFF.'), { coluna: st.col });
        for (const r of st.rotulos) simbolos[r.nome] = v;
        st.org = v; return v;
      }
      case '.BYTE': case '.TEXT': case '.ASCIIZ': {
        let n = 0;
        for (const parte of a) n += (parte.length === 1 && parte[0].k === 'str') ? parte[0].v.length : 1;
        if (st.dir === '.ASCIIZ') n++;
        return pc + n;
      }
      case '.WORD': return pc + 2 * a.length;
      case '.RES': {
        const v = tentar(a[0] || [], st, pc);
        if (v === undefined || v < 0) throw Object.assign(new Error('.RES exige quantidade conhecida e não negativa.'), { coluna: st.col });
        st.n = v; return pc + v;
      }
      case '.ALIGN': {
        const v = tentar(st.args, st, pc);
        if (!v || v < 1) throw Object.assign(new Error('.ALIGN exige valor positivo.'), { coluna: st.col });
        st.n = (v - (pc % v)) % v; return pc + st.n;
      }
      case '.EQU': {
        if (a.length !== 2 || a[0].length !== 1 || a[0][0].k !== 'id') throw Object.assign(new Error('Uso: .EQU NOME, expressão'), { coluna: st.col });
        const v = tentar(a[1], st, pc);
        if (v === undefined) throw Object.assign(new Error('.EQU usa símbolo ainda não definido.'), { coluna: st.col });
        simbolos[a[0][0].v] = v; return pc;
      }
      case '.LINE': return pc;
      default: throw Object.assign(new Error(`Diretiva desconhecida: ${st.dir}.`), { coluna: st.col });
    }
  }

  // ---------------- 2ª passagem
  const segmentos = [];
  let seg = null;
  const lineMap = Object.create(null), cLineMap = Object.create(null), listing = [];
  let linhaC = 0;
  const novoSegmento = (o) => { seg = { origin: o, bytes: [] }; segmentos.push(seg); };
  novoSegmento(origem);

  for (const st of stmts) {
    const bytes = [];
    const emit = (v) => bytes.push(v & 0xFF);
    try {
      if (st.tipo === 'dir') {
        const a = separar(st.args);
        switch (st.dir) {
          case '.ORG': if (seg.bytes.length) novoSegmento(st.org); else seg.origin = st.org; break;
          case '.BYTE': case '.TEXT': case '.ASCIIZ':
            for (const parte of a) {
              if (parte.length === 1 && parte[0].k === 'str') { for (const ch of parte[0].v) emit(ch.charCodeAt(0)); continue; }
              const v = valor(parte, st, st.pc + bytes.length);
              if (v < -128 || v > 255) throw Object.assign(new Error(`Valor ${v} não cabe em um byte (−128..255).`), { coluna: parte[0]?.col });
              emit(v);
            }
            if (st.dir === '.ASCIIZ') emit(0);
            break;
          case '.WORD':
            for (const parte of a) {
              const v = valor(parte, st, st.pc + bytes.length);
              if (v < -32768 || v > 0xFFFF) throw Object.assign(new Error(`Valor ${v} não cabe em 16 bits.`), { coluna: parte[0]?.col });
              emit(v); emit(v >> 8);
            }
            break;
          case '.RES': { const f = a[1] ? valor(a[1], st, st.pc) : 0; for (let i = 0; i < st.n; i++) emit(f); break; }
          case '.ALIGN': for (let i = 0; i < st.n; i++) emit(0); break;
          case '.LINE': linhaC = st.args.length ? valor(st.args, st, st.pc) : 0; break;
        }
      } else if (st.tipo === 'ins') {
        emit(ENCODE[st.mn + ' ' + st.modo]);
        const md = st.modo;
        if (md === 'imm') {
          const v = valor(st.expr, st, st.pc);
          if (v < -128 || v > 255) throw Object.assign(new Error(`Imediato ${v} fora de −128..255. Use #<valor ou #>valor para bytes de 16 bits.`), { coluna: st.expr[0]?.col });
          emit(v);
        } else if (md === 'rel') {
          const alvo = valor(st.expr, st, st.pc), d = alvo - (st.pc + 2);
          if (d < -128 || d > 127) throw Object.assign(new Error(`Desvio para $${hex(alvo, 4)} fora do alcance (${d} bytes; limite −128..127). Use JMP.`), { coluna: st.expr[0]?.col });
          emit(d);
        } else if (MODES[md].size === 2 && md !== 'imp') {
          const v = valor(st.expr, st, st.pc);
          if (v < 0 || v > 255) throw Object.assign(new Error(`Endereço ${v < 0 ? v : '$' + hex(v, 4)} não cabe na página zero (modo ${MODES[md].sintaxe}).`), { coluna: st.expr[0]?.col });
          emit(v);
        } else if (MODES[md].size === 3) {
          const v = valor(st.expr, st, st.pc);
          if (v < 0 || v > 0xFFFF) throw Object.assign(new Error(`Endereço ${v} fora de $0000–$FFFF.`), { coluna: st.expr[0]?.col });
          emit(v); emit(v >> 8);
        }
        lineMap[st.pc] = st.linha;
        if (linhaC) cLineMap[st.pc] = linhaC;
      }
    } catch (e) {
      registrarErro(st.linha, e.coluna, e.message);
    }
    if (st.tipo === 'ins' || st.tipo === 'dir') {
      if (bytes.length) {
        // garante continuidade do segmento atual
        if (seg.origin + seg.bytes.length !== st.pc) novoSegmento(st.pc);
        seg.bytes.push(...bytes);
      }
      listing.push({ linha: st.linha, pc: st.pc, bytes, texto: st.texto });
    } else listing.push({ linha: st.linha, pc: st.pc, bytes: [], texto: st.texto });
  }

  const segments = segmentos.filter(s => s.bytes.length).map(s => ({ origin: s.origin, bytes: Uint8Array.from(s.bytes) }));
  // sobreposição de segmentos
  const ord = [...segments].sort((x, y) => x.origin - y.origin);
  for (let i = 1; i < ord.length; i++) {
    const a = ord[i - 1];
    if (a.origin + a.bytes.length > ord[i].origin) registrarErro(1, 1, `Segmentos sobrepostos: $${hex(a.origin, 4)}–$${hex(a.origin + a.bytes.length - 1, 4)} e $${hex(ord[i].origin, 4)}.`);
  }
  if (erros.length) throw new ErroMontagem(erros.sort((x, y) => x.linha - y.linha));

  const size = segments.reduce((s, x) => s + x.bytes.length, 0);
  const entry = simbolos.inicio ?? simbolos.__start ?? (segments.find(s => s.origin >= 0x8000)?.origin ?? origem);
  return { segments, symbols: { ...simbolos }, lineMap, cLineMap, listing, entry, size };
}

/** Texto da listagem: endereço, bytes e fonte. */
function formatarListagem(listing) {
  return listing.map(l => {
    const b = l.bytes.slice(0, 6).map(x => hex(x)).join(' ') + (l.bytes.length > 6 ? ' …' : '');
    return `${String(l.linha).padStart(4)}  ${l.bytes.length ? '$' + hex(l.pc, 4) : '     '}  ${b.padEnd(20)} ${l.texto}`;
  }).join('\n');
}


// ===== src/tools/disasm.js =====
// =============================================================================
// Wakatta8bits — Desmontador (código de máquina → Wakatta Assembly)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Dirigido pela mesma tabela única da ISA usada pela CPU e pelo assembler.
// =============================================================================

/**
 * Desmonta uma instrução.
 * @param ler função(endereco) → byte (sem efeitos colaterais: use memória crua)
 * @returns {{end, size, bytes, texto, m, mode}}
 */
function desmontar(ler, end, simbolos = null) {
  const op = ler(end & 0xFFFF), e = OPCODES[op];
  if (!e) return { end, size: 1, bytes: [op], texto: `.BYTE $${hex(op)}`, m: null, mode: null };
  const b = [op];
  for (let i = 1; i < e.size; i++) b.push(ler((end + i) & 0xFFFF));
  const w = b[1] | (b[2] << 8);
  const nome = (v, d) => (simbolos && simbolos[v]) ? simbolos[v] : '$' + hex(v, d);
  let o = '';
  switch (e.mode) {
    case 'imp': o = ''; break;
    case 'acc': o = 'A'; break;
    case 'imm': o = '#$' + hex(b[1]); break;
    case 'zp': o = nome(b[1], 2); break;
    case 'zpx': o = nome(b[1], 2) + ',X'; break;
    case 'zpy': o = nome(b[1], 2) + ',Y'; break;
    case 'abs': o = nome(w, 4); break;
    case 'absx': o = nome(w, 4) + ',X'; break;
    case 'absy': o = nome(w, 4) + ',Y'; break;
    case 'ind': o = '(' + nome(w, 4) + ')'; break;
    case 'izx': o = '(' + nome(b[1], 2) + ',X)'; break;
    case 'izy': o = '(' + nome(b[1], 2) + '),Y'; break;
    case 'rel': { const alvo = (end + 2 + (b[1] < 128 ? b[1] : b[1] - 256)) & 0xFFFF; o = nome(alvo, 4); break; }
    case 'sr': o = b[1] + ',S'; break;
  }
  return { end, size: e.size, bytes: b, texto: o ? `${e.m} ${o}` : e.m, m: e.m, mode: e.mode, ciclos: e.cycles };
}

/** Desmonta n instruções a partir de end. */
function desmontarFaixa(ler, end, n, simbolos = null) {
  const out = [];
  for (let i = 0; i < n && end <= 0xFFFF; i++) { const d = desmontar(ler, end, simbolos); out.push(d); end += d.size; }
  return out;
}


// ===== src/generated/assets.js =====
// ARQUIVO GERADO por tools/build.mjs — não edite à mão.
// Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
const BIBLIOTECA = {"wakatta.c":"/* ==========================================================================\n * wakatta.c — Implementação da biblioteca padrão do Wakatta C\n * Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.\n *\n * Tudo aqui é Wakatta C comum compilado junto com o seu programa (só as\n * funções que você usa entram no executável). Os poucos trechos asm(\"...\")\n * são laços curtos onde a velocidade importa; cada um está comentado.\n * Variáveis globais da biblioteca começam com wk_ para não colidir com as suas.\n * ========================================================================== */\n\nchar wk_c;               /* auxiliares para os laços em Assembly */\nchar wk_n;\n\n/* ======================= camada bitmap ======================= */\n\nvoid screen_clear(char color) {\n    BMP_FILL = color;                 /* preenche os 61 440 pixels da camada bitmap */\n    vram_write(0x3F00, color);        /* e define a cor de fundo (backdrop) */\n}\n\nvoid draw_pixel(int x, int y, char color) {\n    if (x < 0 || x > 255 || y < 0 || y > 239) return;\n    BMP_X = x;\n    BMP_Y = y;\n    BMP_COLOR = color;                /* escrever a cor plota o pixel em (X, Y) */\n}\n\nvoid draw_rect(int x, int y, int w, int h, char color) {\n    int j;\n    if (x < 0) { w = w + x; x = 0; }\n    if (y < 0) { h = h + y; y = 0; }\n    if (x + w > 256) w = 256 - x;\n    if (y + h > 240) h = 240 - y;\n    if (w <= 0 || h <= 0) return;\n    wk_c = color;\n    wk_n = w;                         /* 256 vira 0, e o laço abaixo faz 256 voltas */\n    for (j = 0; j < h; j++) {\n        BMP_X = x;\n        BMP_Y = y + j;\n        /* cada escrita em BMP_COLOR pinta um pixel e avança BMP_X sozinho */\n        asm(\"LDA _wk_c\\nLDX _wk_n\\n@rect: STA BMP_COLOR\\nDEX\\nBNE @rect\");\n    }\n}\n\n/* Linha reta de (x0, y0) a (x1, y1) pelo algoritmo de Bresenham: anda um pixel\n * por vez no eixo mais longo e usa um \"erro\" acumulado para saber quando andar\n * também no outro. Só somas e subtrações. x: 0-255, y: 0-239 (sem recorte).\n *\n * Na pilha: x0 3,S · y0 5,S · x1 7,S · y1 9,S · color 11,S.\n * __t0 = |x1-x0|, __t1 = |y1-y0|, __t3 = sentidos (bit 1: x cresce, bit 0: y cresce).\n * No laço: A = erro, X = pixels que faltam, Y = cor.\n * Escrever em BMP_COLOR já avança BMP_X; por isso a linha \"deitada\" é sempre\n * traçada da esquerda para a direita, e a \"em pé\", de cima para baixo.       */\nvoid draw_line(char x0, char y0, char x1, char y1, char color) {\n    asm(\"LDA 11,S\\nTAY\\n\"\n        \"LDA 7,S\\nSUB 3,S\\nBCS @xc\\nEOR #$FF\\nINC A\\n@xc: STA __t0\\nROL __t3\\n\"\n        \"LDA 9,S\\nSUB 5,S\\nBCS @yc\\nEOR #$FF\\nINC A\\n@yc: STA __t1\\nROL __t3\\n\"\n        \"LDA __t0\\nCMP __t1\\nBCC @empe\\n\"\n        /* ---- deitada: um pixel por coluna ---- */\n        \"LDA __t3\\nAND #2\\nBNE @d0\\n\"\n        \"LDA 7,S\\nSTA BMP_X\\nLDA 9,S\\nSTA BMP_Y\\nLDA __t3\\nEOR #1\\nBRA @d1\\n\"\n        \"@d0: LDA 3,S\\nSTA BMP_X\\nLDA 5,S\\nSTA BMP_Y\\nLDA __t3\\n\"\n        \"@d1: LSR A\\nLDX __t0\\nINX\\nLDA __t0\\nBCC @sobe\\n\"\n        \"LSR A\\n@desce: STY BMP_COLOR\\nSUB __t1\\nBCS @d2\\nADD __t0\\nINC BMP_Y\\n@d2: DEX\\nBNE @desce\\nJMP @fim\\n\"\n        \"@sobe: LSR A\\n@s1: STY BMP_COLOR\\nSUB __t1\\nBCS @s2\\nADD __t0\\nDEC BMP_Y\\n@s2: DEX\\nBNE @s1\\nJMP @fim\\n\"\n        /* ---- em pé: um pixel por linha; desfaz o avanço de X quando não há passo ---- */\n        \"@empe: LDA __t3\\nLSR A\\nBCS @e0\\n\"\n        \"LDA 7,S\\nSTA BMP_X\\nLDA 9,S\\nSTA BMP_Y\\nLDA __t3\\nEOR #2\\nBRA @e1\\n\"\n        \"@e0: LDA 3,S\\nSTA BMP_X\\nLDA 5,S\\nSTA BMP_Y\\nLDA __t3\\n\"\n        \"@e1: LSR A\\nLSR A\\nLDX __t1\\nINX\\nLDA __t1\\nBCC @esq\\n\"\n        \"LSR A\\n@dir: STY BMP_COLOR\\nSUB __t0\\nBCC @r1\\nDEC BMP_X\\nBRA @r2\\n@r1: ADD __t1\\n@r2: INC BMP_Y\\nDEX\\nBNE @dir\\nJMP @fim\\n\"\n        \"@esq: LSR A\\n@l1: STY BMP_COLOR\\nDEC BMP_X\\nSUB __t0\\nBCS @l2\\nADD __t1\\nDEC BMP_X\\n@l2: INC BMP_Y\\nDEX\\nBNE @l1\\n\"\n        \"@fim:\");\n}\n\nvoid video_mode(char mask) {\n    PPU_MASK = mask;\n}\n\n/* ======================= VRAM, tiles e texto ======================= */\n\nvoid vram_write(int addr, char value) {\n    VRAM_ADDR_HI = addr >> 8;\n    VRAM_ADDR_LO = addr;\n    VRAM_DATA = value;\n}\n\nchar vram_read(int addr) {\n    VRAM_ADDR_HI = addr >> 8;\n    VRAM_ADDR_LO = addr;\n    return VRAM_DATA;\n}\n\nvoid palette_set(char index, char color) {\n    vram_write(0x3F00 + index, color);\n}\n\n/* Copia 16 bytes (plano 0 e plano 1) para a tabela de padrões. */\nvoid wk_copiar16(int addr, char* data) {\n    char i;\n    VRAM_ADDR_HI = addr >> 8;\n    VRAM_ADDR_LO = addr;\n    for (i = 0; i < 16; i++) VRAM_DATA = data[i];\n}\n\nvoid tile_define(char tile, char* data) {\n    wk_copiar16(tile << 4, data);\n}\n\nvoid sprite_define(char tile, char* data) {\n    wk_copiar16(0x1000 + (tile << 4), data);\n}\n\n/* Converte 64 caracteres ('0'..'3', '.' = 0) nos dois planos de bits do tile. */\nvoid wk_tile_texto(int base, char* s) {\n    char y;\n    char x;\n    char p0;\n    char p1;\n    char c;\n    for (y = 0; y < 8; y++) {\n        p0 = 0;\n        p1 = 0;\n        for (x = 0; x < 8; x++) {\n            c = *s;\n            s++;\n            p0 = p0 << 1;\n            p1 = p1 << 1;\n            if (c == '1' || c == '3') p0 = p0 | 1;\n            if (c == '2' || c == '3') p1 = p1 | 1;\n        }\n        vram_write(base + y, p0);\n        vram_write(base + 8 + y, p1);\n    }\n}\n\nvoid tile_from_text(char tile, char* text) {\n    wk_tile_texto(tile << 4, text);\n}\n\nvoid sprite_from_text(char tile, char* text) {\n    wk_tile_texto(0x1000 + (tile << 4), text);\n}\n\nvoid draw_tile(char col, char row, char tile, char pal) {\n    /* Endereço = $2000 + row*64 + col. Em Assembly para ser rápido (é a\n     * função mais chamada ao montar cenários). Parâmetros na pilha, 2 bytes\n     * cada: col em 3,S · row em 5,S · tile em 7,S · pal em 9,S.          */\n    asm(\"LDA 5,S\\nAND #3\\nLSR A\\nROR A\\nROR A\\nCLC\\nADC 3,S\\nTAY\\n\"\n        \"LDA 5,S\\nLSR A\\nLSR A\\nORA #$20\\nSTA VRAM_ADDR_HI\\nSTY VRAM_ADDR_LO\\nLDA 7,S\\nSTA VRAM_DATA\\n\"\n        \"LDA 5,S\\nLSR A\\nLSR A\\nORA #$30\\nSTA VRAM_ADDR_HI\\nSTY VRAM_ADDR_LO\\nLDA 9,S\\nSTA VRAM_DATA\");\n}\n\nvoid draw_text(char col, char row, char* text, char pal) {\n    int a;\n    char* p;\n    char n;\n    a = (row << 6) + col;\n    VRAM_ADDR_HI = (0x2000 + a) >> 8;\n    VRAM_ADDR_LO = a;\n    p = text;\n    n = 0;\n    while (*p) {                      /* VRAM_DATA avança o endereço sozinho */\n        VRAM_DATA = *p;\n        p++;\n        n++;\n    }\n    VRAM_ADDR_HI = (0x3000 + a) >> 8;\n    VRAM_ADDR_LO = a;\n    while (n) {\n        VRAM_DATA = pal;\n        n--;\n    }\n}\n\nvoid draw_number(char col, char row, unsigned int value, char digits, char pal) {\n    char i;\n    i = digits;\n    while (i) {\n        i--;\n        draw_tile(col + i, row, '0' + value % 10, pal);\n        value = value / 10;\n    }\n}\n\nvoid tilemap_fill(char tile, char pal) {\n    /* 3 840 posições = 15 x 256: dois laços em Assembly com autoincremento da VRAM */\n    wk_c = tile;\n    VRAM_ADDR_HI = 0x20;\n    VRAM_ADDR_LO = 0;\n    asm(\"LDA _wk_c\\nLDY #15\\n@tf1: LDX #0\\n@tf2: STA VRAM_DATA\\nDEX\\nBNE @tf2\\nDEY\\nBNE @tf1\");\n    wk_c = pal;\n    VRAM_ADDR_HI = 0x30;\n    VRAM_ADDR_LO = 0;\n    asm(\"LDA _wk_c\\nLDY #15\\n@tf3: LDX #0\\n@tf4: STA VRAM_DATA\\nDEX\\nBNE @tf4\\nDEY\\nBNE @tf3\");\n}\n\n/* ======================= sprites ======================= */\n/* A cópia da OAM fica em $0200 (64 sprites x 4 bytes: Y, tile, atributo, X).\n * sprite_update()/wait_vblank() enviam a cópia para a PPU por DMA. */\n\nvoid sprite_set(char n, int x, int y, char tile, char attr) {\n    /* Equivale a:  if (x ou y fora da tela) esconde; senão\n     *              o = 0x0200 + n*4;  o[0]=y; o[1]=tile; o[2]=attr; o[3]=x;\n     * Em Assembly por desempenho. Pilha: n 3,S · x 5,S/6,S · y 7,S/8,S ·\n     * tile 9,S · attr 11,S.  Y >= 240 (ou negativo) esconde o sprite.    */\n    asm(\"LDA 3,S\\nAND #63\\nASL A\\nASL A\\nTAY\\n\"\n        \"LDA 6,S\\nBNE @esconde\\nLDA 8,S\\nBNE @esconde\\nLDA 7,S\\nCMP #240\\nBCS @esconde\\n\"\n        \"STA $0200,Y\\nLDA 9,S\\nSTA $0201,Y\\nLDA 11,S\\nSTA $0202,Y\\nLDA 5,S\\nSTA $0203,Y\\nJMP @fim\\n\"\n        \"@esconde: LDA #$FF\\nSTA $0200,Y\\n@fim:\");\n}\n\nvoid draw_sprite(char n, int x, int y, char tile, char attr) {\n    sprite_set(n, x, y, tile, attr);\n}\n\nvoid sprite_hide(char n) {\n    *((unsigned char*)0x0200 + (n << 2)) = 255;\n}\n\nvoid sprites_clear(void) {\n    asm(\"LDA #$FF\\nLDX #0\\n@sc: STA $0200,X\\nINX\\nBNE @sc\");\n}\n\nvoid sprite_update(void) {\n    OAM_DMA = 0x02;                   /* DMA: copia a página $02xx para a OAM */\n}\n\nvoid sprites_8x16(char on) {\n    if (on) PPU_CTRL = PPU_CTRL | 0x20;\n    else PPU_CTRL = PPU_CTRL & 0xDF;\n}\n\n/* ======================= câmera e scroll ======================= */\n\nvoid scroll_set(int x, int y) {\n    SCROLL_X = x;\n    SCROLL_XH = x >> 8;\n    SCROLL_Y = y;\n    SCROLL_YH = y >> 8;\n}\n\nvoid camera_set(int x, int y) {\n    scroll_set(x, y);\n}\n\nvoid split_set(char line) {\n    SPLIT_Y = line;                   /* linhas acima desta não rolam (placar fixo) */\n}\n\n/* ======================= tempo ======================= */\n\nchar wk_mus_ativa;\n\nvoid wait_vblank(void) {\n    asm(\"WAI\");                       /* dorme até o início do VBlank */\n    OAM_DMA = 0x02;                   /* sprites atualizados durante o VBlank */\n    if (wk_mus_ativa) music_update();\n}\n\nvoid delay_frames(char n) {\n    while (n) {\n        wait_vblank();\n        n--;\n    }\n}\n\nunsigned int timer(void) {\n    unsigned int lo;\n    lo = FRAME_LO;\n    return lo | (FRAME_HI << 8);\n}\n\n/* ======================= entrada ======================= */\n\nchar key_down(char button) { return (PAD1 & button) != 0; }\nchar key_pressed(char button) { return (PAD1_PRESS & button) != 0; }\nchar key_released(char button) { return (PAD1_REL & button) != 0; }\nchar gamepad_pressed(char button) { return (PAD1_PRESS & button) != 0; }\nchar pad2_down(char button) { return (PAD2 & button) != 0; }\nchar key_char(void) { return KEY_CHAR; }\n\n/* ======================= som ======================= */\n/* Cada canal tem 8 registradores a partir de $6040 + 8*canal. */\n\nvoid sound_play(char channel, int freq, char volume, char frames) {\n    unsigned char* r;\n    r = (unsigned char*)0x6040 + (channel << 3);\n    r[0] = (r[0] & 0xC0) | (volume & 15);\n    if (channel < 2 && (r[0] & 0xC0) == 0) r[0] = r[0] | 0x80;   /* pulse: 50% por padrão */\n    r[1] = freq;\n    r[2] = freq >> 8;\n    r[3] = frames;\n    r[6] = 1;                         /* TRIGGER: inicia a nota */\n}\n\nvoid sound_stop(char channel) {\n    unsigned char* r;\n    r = (unsigned char*)0x6040 + (channel << 3);\n    r[0] = r[0] & 0xC0;               /* volume 0, mantém o ciclo de trabalho */\n}\n\nvoid sound_set_frequency(char channel, int freq) {\n    unsigned char* r;\n    r = (unsigned char*)0x6040 + (channel << 3);\n    r[1] = freq;\n    r[2] = freq >> 8;\n}\n\nvoid sound_set_volume(char channel, char volume) {\n    unsigned char* r;\n    r = (unsigned char*)0x6040 + (channel << 3);\n    r[0] = (r[0] & 0xF0) | (volume & 15);\n}\n\nvoid sound_set_duty(char channel, char duty) {\n    unsigned char* r;\n    r = (unsigned char*)0x6040 + (channel << 3);\n    r[0] = (r[0] & 0x3F) | (duty << 6);\n}\n\nvoid sound_envelope(char channel, char rate) {\n    unsigned char* r;\n    r = (unsigned char*)0x6040 + (channel << 3);\n    if (rate) r[0] = r[0] | 0x10;\n    else r[0] = r[0] & 0xEF;\n    r[4] = rate;\n}\n\nvoid sound_sweep(char channel, char hz_per_frame) {\n    unsigned char* r;\n    r = (unsigned char*)0x6040 + (channel << 3);\n    r[5] = hz_per_frame;\n}\n\n/* Sequenciador: a música é um vetor de pares {frequência, quadros},\n * terminado por {0, 0}. Frequência 0 = pausa. Toca no canal Pulse 2. */\nint* wk_mus_ini;\nint* wk_mus_pos;\nchar wk_mus_cont;\nchar wk_mus_loop;\n\nvoid music_play(int* song, char loop) {\n    wk_mus_ini = song;\n    wk_mus_pos = song;\n    wk_mus_cont = 0;\n    wk_mus_loop = loop;\n    wk_mus_ativa = 1;\n}\n\nvoid music_stop(void) {\n    wk_mus_ativa = 0;\n    sound_stop(CH_PULSE2);\n}\n\nvoid music_update(void) {\n    int f;\n    int d;\n    if (!wk_mus_ativa) return;\n    if (wk_mus_cont) { wk_mus_cont--; return; }\n    f = wk_mus_pos[0];\n    d = wk_mus_pos[1];\n    if (d == 0) {\n        if (wk_mus_loop) { wk_mus_pos = wk_mus_ini; return; }\n        music_stop();\n        return;\n    }\n    if (f) sound_play(CH_PULSE2, f, 7, d);\n    else sound_stop(CH_PULSE2);\n    wk_mus_cont = d - 1;\n    wk_mus_pos = wk_mus_pos + 2;\n}\n\n/* ======================= jogo ======================= */\n\nint random(void) {\n    int a;\n    a = RNG;                          /* cada leitura avança o gerador (LFSR de 16 bits) */\n    return ((a << 8) | RNG) & 0x7FFF;\n}\n\nint random_range(int n) {\n    return random() % n;\n}\n\nchar collision_check(int ax, int ay, int aw, int ah, int bx, int by, int bw, int bh) {\n    return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;\n}\n\nchar animation_play(char first, char count, char delay) {\n    return first + (timer() / delay) % count;\n}\n\n/* ======================= console de depuração ======================= */\n\nvoid print(char* text) {\n    while (*text) {\n        CONSOLE_CHAR = *text;\n        text++;\n    }\n}\n\nvoid println(char* text) {\n    print(text);\n    CONSOLE_CHAR = 10;\n}\n\nvoid print_char(char c) {\n    CONSOLE_CHAR = c;\n}\n\nvoid print_int(int value) {\n    PRINT_LO = value;\n    PRINT_HI = value >> 8;            /* escrever o byte alto imprime o número */\n}\n","wakatta.h":"/* ==========================================================================\n * wakatta.h — Biblioteca padrão do Wakatta C\n * Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.\n *\n * Tipos: char = 8 bits sem sinal; int = 16 bits com sinal; ponteiros = 16 bits.\n * A implementação está em lib/wakatta.c (também em Wakatta C): leia-a para ver\n * como cada função conversa com o hardware através dos registradores de E/S.\n * ========================================================================== */\n\n#define TRUE  1\n#define FALSE 0\n#define NULL  0\n\n/* ---------- Registradores de E/S (memória mapeada, ver docs/07-memoria) ---------- */\n#define PPU_CTRL     (*(volatile unsigned char*)0x6000)\n#define PPU_MASK     (*(volatile unsigned char*)0x6001)\n#define PPU_STATUS   (*(volatile unsigned char*)0x6002)\n#define OAM_ADDR     (*(volatile unsigned char*)0x6003)\n#define OAM_DATA     (*(volatile unsigned char*)0x6004)\n#define SCROLL_X     (*(volatile unsigned char*)0x6005)\n#define SCROLL_XH    (*(volatile unsigned char*)0x6006)\n#define SCROLL_Y     (*(volatile unsigned char*)0x6007)\n#define SCROLL_YH    (*(volatile unsigned char*)0x6008)\n#define VRAM_ADDR_HI (*(volatile unsigned char*)0x6009)\n#define VRAM_ADDR_LO (*(volatile unsigned char*)0x600A)\n#define VRAM_DATA    (*(volatile unsigned char*)0x600B)\n#define OAM_DMA      (*(volatile unsigned char*)0x600C)\n#define SPLIT_Y      (*(volatile unsigned char*)0x600D)\n#define COL_A        (*(volatile unsigned char*)0x600E)\n#define COL_B        (*(volatile unsigned char*)0x600F)\n#define BMP_X        (*(volatile unsigned char*)0x6010)\n#define BMP_Y        (*(volatile unsigned char*)0x6011)\n#define BMP_COLOR    (*(volatile unsigned char*)0x6012)\n#define BMP_FILL     (*(volatile unsigned char*)0x6013)\n#define VRAM_INC     (*(volatile unsigned char*)0x6014)\n#define APU_ENABLE   (*(volatile unsigned char*)0x6060)\n#define APU_MASTER   (*(volatile unsigned char*)0x6061)\n#define PAD1         (*(volatile unsigned char*)0x6080)\n#define PAD1_PRESS   (*(volatile unsigned char*)0x6081)\n#define PAD1_REL     (*(volatile unsigned char*)0x6082)\n#define PAD2         (*(volatile unsigned char*)0x6083)\n#define PAD2_PRESS   (*(volatile unsigned char*)0x6084)\n#define PAD2_REL     (*(volatile unsigned char*)0x6085)\n#define KEY_CHAR     (*(volatile unsigned char*)0x6086)\n#define FRAME_LO     (*(volatile unsigned char*)0x6090)\n#define FRAME_HI     (*(volatile unsigned char*)0x6091)\n#define RNG          (*(volatile unsigned char*)0x6092)\n#define CONSOLE_CHAR (*(volatile unsigned char*)0x6094)\n#define PRINT_U8     (*(volatile unsigned char*)0x6095)\n#define PRINT_LO     (*(volatile unsigned char*)0x6096)\n#define PRINT_HI     (*(volatile unsigned char*)0x6097)\n\n/* ---------- Cores da paleta mestra (índice = matiz*16 + luminosidade) ---------- */\n#define BLACK       0x00\n#define DARK_GRAY   0x04\n#define GRAY        0x08\n#define LIGHT_GRAY  0x0B\n#define WHITE       0x0F\n#define DARK_RED    0x14\n#define RED         0x17\n#define ORANGE      0x27\n#define BROWN       0x24\n#define AMBER       0x38\n#define YELLOW      0x49\n#define LIME        0x58\n#define GREEN       0x77\n#define DARK_GREEN  0x74\n#define TEAL        0x87\n#define CYAN        0x98\n#define SKY         0xAA\n#define BLUE        0xB7\n#define DARK_BLUE   0xB3\n#define INDIGO      0xC7\n#define VIOLET      0xD7\n#define MAGENTA     0xE7\n#define PINK        0xF9\n\n/* ---------- Modos de vídeo (PPU_MASK) ---------- */\n#define MODE_BITMAP  1\n#define MODE_TILES   2\n#define MODE_SPRITES 4\n#define MODE_ALL     7\n\n/* ---------- Atributos de sprite e tile ---------- */\n#define PAL0 0\n#define PAL1 1\n#define PAL2 2\n#define PAL3 3\n#define BEHIND 0x20\n#define FLIP_H 0x40\n#define FLIP_V 0x80\n\n/* ---------- Botões ---------- */\n#define BTN_RIGHT  0x01\n#define BTN_LEFT   0x02\n#define BTN_DOWN   0x04\n#define BTN_UP     0x08\n#define BTN_START  0x10\n#define BTN_SELECT 0x20\n#define BTN_B      0x40\n#define BTN_A      0x80\n\n/* ---------- Canais de som ---------- */\n#define CH_PULSE1   0\n#define CH_PULSE2   1\n#define CH_TRIANGLE 2\n#define CH_NOISE    3\n\n/* ---------- Notas musicais (Hz) ---------- */\n#define REST     0\n#define NOTE_C3  131\n#define NOTE_D3  147\n#define NOTE_E3  165\n#define NOTE_F3  175\n#define NOTE_G3  196\n#define NOTE_A3  220\n#define NOTE_B3  247\n#define NOTE_C4  262\n#define NOTE_CS4 277\n#define NOTE_D4  294\n#define NOTE_DS4 311\n#define NOTE_E4  330\n#define NOTE_F4  349\n#define NOTE_FS4 370\n#define NOTE_G4  392\n#define NOTE_GS4 415\n#define NOTE_A4  440\n#define NOTE_AS4 466\n#define NOTE_B4  494\n#define NOTE_C5  523\n#define NOTE_D5  587\n#define NOTE_E5  659\n#define NOTE_F5  698\n#define NOTE_G5  784\n#define NOTE_A5  880\n#define NOTE_B5  988\n#define NOTE_C6  1047\n\n/* ---------- Gráficos: camada bitmap (256 x 240) ---------- */\nvoid screen_clear(char color);\nvoid draw_pixel(int x, int y, char color);\nvoid draw_rect(int x, int y, int w, int h, char color);\nvoid draw_line(char x0, char y0, char x1, char y1, char color);\nvoid video_mode(char mask);\n\n/* ---------- Gráficos: tiles, texto e paletas ---------- */\nvoid vram_write(int addr, char value);\nchar vram_read(int addr);\nvoid palette_set(char index, char color);\nvoid tile_define(char tile, char* data);\nvoid tile_from_text(char tile, char* text);\nvoid draw_tile(char col, char row, char tile, char pal);\nvoid draw_text(char col, char row, char* text, char pal);\nvoid draw_number(char col, char row, unsigned int value, char digits, char pal);\nvoid tilemap_fill(char tile, char pal);\n\n/* ---------- Sprites ---------- */\nvoid sprite_define(char tile, char* data);\nvoid sprite_from_text(char tile, char* text);\nvoid sprite_set(char n, int x, int y, char tile, char attr);\nvoid draw_sprite(char n, int x, int y, char tile, char attr);\nvoid sprite_hide(char n);\nvoid sprites_clear(void);\nvoid sprite_update(void);\nvoid sprites_8x16(char on);\n\n/* ---------- Câmera e scroll ---------- */\nvoid scroll_set(int x, int y);\nvoid camera_set(int x, int y);\nvoid split_set(char line);\n\n/* ---------- Tempo ---------- */\nvoid wait_vblank(void);\nvoid delay_frames(char n);\nunsigned int timer(void);\n\n/* ---------- Entrada ---------- */\nchar key_down(char button);\nchar key_pressed(char button);\nchar key_released(char button);\nchar gamepad_pressed(char button);\nchar pad2_down(char button);\nchar key_char(void);\n\n/* ---------- Som ---------- */\nvoid sound_play(char channel, int freq, char volume, char frames);\nvoid sound_stop(char channel);\nvoid sound_set_frequency(char channel, int freq);\nvoid sound_set_volume(char channel, char volume);\nvoid sound_set_duty(char channel, char duty);\nvoid sound_envelope(char channel, char rate);\nvoid sound_sweep(char channel, char hz_per_frame);\nvoid music_play(int* song, char loop);\nvoid music_stop(void);\nvoid music_update(void);\n\n/* ---------- Jogo ---------- */\nint random(void);\nint random_range(int n);\nchar collision_check(int ax, int ay, int aw, int ah, int bx, int by, int bw, int bh);\nchar animation_play(char first, char count, char delay);\n\n/* ---------- Console de depuração da IDE ---------- */\nvoid print(char* text);\nvoid println(char* text);\nvoid print_char(char c);\nvoid print_int(int value);\n","wakatta_math.c":"/* ==========================================================================\n * wakatta_math.c — Implementação da biblioteca matemática do Wakatta C\n * Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.\n *\n * Só entra no programa que usa #include <wakatta_math.h>.\n * A explicação completa, com as contas, está em docs/28-cubo-3d.md.\n * ========================================================================== */\n\n/* ======================= seno e cosseno ======================= */\n\n/* UM QUARTO da onda do seno, de 0 a 90 graus, em 65 valores:\n *\n *       SENO[i] = arredonda(128 * seno(i * 90 / 64 graus))\n *\n * As contas foram feitas UMA vez, num computador comum, e o resultado ficou\n * na ROM. Durante o programa não há conta: é só ler a posição i da tabela.\n * Exemplo: i = 32 são 45 graus; seno = 0,7071; 0,7071 * 128 = 90,5 -> 91. */\nconst char WK_SENO[65] = {\n      0,   3,   6,   9,  13,  16,  19,  22,   /* 0,0 a 9,8 graus */\n     25,  28,  31,  34,  37,  40,  43,  46,   /* 11,2 a 21,1 graus */\n     49,  52,  55,  58,  60,  63,  66,  68,   /* 22,5 a 32,3 graus */\n     71,  74,  76,  79,  81,  84,  86,  88,   /* 33,8 a 43,6 graus */\n     91,  93,  95,  97,  99, 101, 103, 105,   /* 45,0 a 54,8 graus */\n    106, 108, 110, 111, 113, 114, 116, 117,   /* 56,2 a 66,1 graus */\n    118, 119, 121, 122, 122, 123, 124, 125,   /* 67,5 a 77,3 graus */\n    126, 126, 127, 127, 127, 128, 128, 128,   /* 78,8 a 88,6 graus */\n    128                                       /* 90 graus: seno = 1,0 */\n};\n\n/* Os outros três quartos da volta são espelhos do primeiro:\n *\n *   ângulo     bit 7  bit 6   o que fazer com a tabela\n *   0-63         0      0     ler para a frente\n *   64-127       0      1     ler de trás para a frente\n *   128-191      1      0     ler para a frente e trocar o sinal\n *   192-255      1      1     ler de trás para a frente e trocar o sinal  */\nint sin8(char angle) {\n    char i;\n    i = angle & 63;                       /* posição dentro do quarto de volta */\n    if (angle & 64) i = 64 - i;           /* 2o e 4o quartos: espelha */\n    if (angle & 128) return -WK_SENO[i];  /* metade de baixo do círculo: negativo */\n    return WK_SENO[i];\n}\n\n/* O cosseno é o seno adiantado 90 graus. A soma num char dá a volta sozinha:\n * cos8(230) = sin8(294 - 256) = sin8(38). */\nint cos8(char angle) {\n    char a;\n    a = angle + ANGLE_90;\n    return sin8(a);\n}\n\n/* ======================= multiplicação em ponto fixo ======================= */\n\nint wk_fix;                /* resultado montado em Assembly */\n\n/* Devolve a * b / 128. A divisão por 128 é a \"vírgula\" voltando ao lugar:\n *     0,5 * 0,5  ->  64 * 64 = 4096  ->  4096 / 128 = 32  ->  0,25\n *\n * O operador * do C faz 16 voltas (números de 16 bits). Aqui os módulos cabem\n * em 8 bits, então bastam 8 voltas: é a conta armada, em binário.\n * Na pilha: a em 3,S/4,S e b em 5,S/6,S.                                     */\nint fix_mul(int a, int b) {\n    asm(\"LDA 4,S\\nEOR 6,S\\nSTA __t3\\n\"                 /* bit 7 = sinal do resultado */\n        \"LDA 4,S\\nBMI @an\\nLDA 3,S\\nBRA @ap\\n\"         /* __t0 = módulo de a */\n        \"@an: LDA #0\\nSUB 3,S\\n@ap: STA __t0\\n\"\n        \"LDA 6,S\\nBMI @bn\\nLDA 5,S\\nBRA @bp\\n\"         /* __t1 = módulo de b */\n        \"@bn: LDA #0\\nSUB 5,S\\n@bp: STA __t1\\n\"\n        /* multiplica: para cada bit 1 de a, soma b; depois anda uma casa */\n        \"LDA #0\\nLDX #8\\nLSR __t0\\n\"\n        \"@m1: BCC @m2\\nADD __t1\\n@m2: ROR A\\nROR __t0\\nDEX\\nBNE @m1\\n\"\n        \"STA __t1\\n\"                                     /* produto em __t1:__t0 */\n        /* soma 64 (meio) para arredondar e divide por 128: dobra e fica com o byte alto */\n        \"LDA __t0\\nADD #64\\nSTA __t0\\nLDA __t1\\nADC #0\\nASL __t0\\nROL A\\n\"\n        \"STA _wk_fix\\nLDA #0\\nROL A\\nSTA _wk_fix+1\\n\"\n        /* sinais diferentes: resultado negativo */\n        \"LDA __t3\\nBPL @fim\\n\"\n        \"LDA #0\\nSUB _wk_fix\\nSTA _wk_fix\\nLDA #0\\nSBC _wk_fix+1\\nSTA _wk_fix+1\\n@fim:\");\n    return wk_fix;\n}\n\n/* graus = angulo * 360 / 256 = angulo * 45 / 32 (cabe em 16 bits) */\nint angle_to_degrees(char angle) {\n    return (angle * 45) >> 5;\n}\n","wakatta_math.h":"/* ==========================================================================\n * wakatta_math.h — Matemática para gráficos: seno, cosseno e ponto fixo\n * Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.\n *\n * A CPU não tem números com vírgula, nem multiplicação, nem seno. Aqui:\n *   - ÂNGULO: uma volta tem 256 passos (não 360 graus). Cabe num char, e\n *     255 + 1 volta a 0 sozinho, como um ponteiro que completa a volta.\n *         0 = 0 graus    64 = 90    128 = 180    192 = 270\n *   - PONTO FIXO: o número real 1,0 é guardado como 128 (FIX_ONE).\n *         0,5 vira 64    -1,0 vira -128\n * A implementação, comentada, está em lib/wakatta_math.c (capítulo 28).\n * ========================================================================== */\n\n#define FIX_ONE   128      /* o número 1,0 em ponto fixo */\n#define ANGLE_45   32\n#define ANGLE_90   64\n#define ANGLE_180 128\n#define ANGLE_270 192\n\nint sin8(char angle);              /* seno:    -128 (-1,0) a 128 (+1,0) */\nint cos8(char angle);              /* cosseno: -128 (-1,0) a 128 (+1,0) */\nint fix_mul(int a, int b);         /* a * b / 128, arredondado; a e b de -255 a 255 */\nint angle_to_degrees(char angle);  /* 0..255 para 0..358 graus (para mostrar na tela) */\n"};
const EXEMPLOS = [{"caminho":"examples/asm/01-registradores.asm","titulo":"01 — Registradores e flags","modo":"hardware","linguagem":"asm","texto":"; Título: 01 — Registradores e flags\n; Modo: hardware\n; Nível: 1\n; Objetivo: ver A, X, Y e as flags N, Z e C mudarem a cada instrução.\n; Como usar: clique em \"Passo\" (F10) várias vezes e observe a aba CPU.\ninicio:\n        LDA #5          ; A = 5            → Z=0, N=0\n        LDX #0          ; X = 0            → Z=1 (resultado zero)\n        LDY #$80        ; Y = $80 = 128    → N=1 (bit 7 ligado)\n        TAX             ; X = A = 5\n        INX             ; X = 6\n        DEY             ; Y = $7F          → N=0\n        CLC             ; C = 0\n        LDA #$FF\n        ADC #1          ; $FF + 1 = $100: A = $00, C=1 (vai-um), Z=1\n        LDA #200\n        SEC\n        SBC #100        ; 200 − 100 = 100, C=1 (não houve empréstimo)\n        HLT             ; para a CPU\n","guia":"27-exemplos-assembly-passo-a-passo:asm-01"},{"caminho":"examples/asm/02-memoria.asm","titulo":"02 — Memória e modos de endereçamento","modo":"hardware","linguagem":"asm","texto":"; Título: 02 — Memória e modos de endereçamento\n; Modo: hardware\n; Nível: 1\n; Objetivo: gravar e ler a memória com endereçamento imediato, página zero,\n; absoluto e indexado. Acompanhe na aba Memória (bytes alterados ficam laranja).\nVALOR   = $10               ; um endereço na página zero\nTABELA  = $0300             ; início da RAM geral\n\ninicio:\n        LDA #$2A\n        STA VALOR           ; página zero: instrução de 2 bytes\n        STA TABELA          ; absoluto: instrução de 3 bytes\n        LDX #0\n@laco:  TXA\n        STA TABELA+1,X      ; indexado por X: $0301, $0302, …\n        INX\n        CPX #8\n        BNE @laco\n        LDY #3\n        LDA TABELA+1,Y      ; lê o 4º elemento (vale 3)\n        STA VALOR+1\n        LDA #<TABELA        ; byte baixo do endereço\n        STA $20\n        LDA #>TABELA        ; byte alto do endereço\n        STA $21\n        LDY #5\n        LDA ($20),Y         ; indireto indexado: lê TABELA+5\n        STA VALOR+2\n        HLT\n","guia":"27-exemplos-assembly-passo-a-passo:asm-02"},{"caminho":"examples/asm/03-flags-e-desvios.asm","titulo":"03 — Comparações, flags e desvios","modo":"hardware","linguagem":"asm","texto":"; Título: 03 — Comparações, flags e desvios\n; Modo: hardware\n; Nível: 1\n; Objetivo: entender CMP e os desvios condicionais BEQ, BNE, BCC, BCS.\n; O programa classifica três números e imprime \"<\", \"=\" ou \">\" no console.\ninicio:\n        LDX #0\n@prox:  LDA valores,X\n        CMP #50             ; compara A com 50 (calcula A − 50 sem guardar)\n        BEQ @igual          ; Z=1 → iguais\n        BCC @menor          ; C=0 → A < 50\n        LDA #'>'\n        JMP @mostra\n@igual: LDA #'='\n        JMP @mostra\n@menor: LDA #'<'\n@mostra:\n        STA CONSOLE_CHAR\n        INX\n        CPX #3\n        BNE @prox\n        HLT\n\nvalores: .BYTE 10, 50, 90\n","guia":"27-exemplos-assembly-passo-a-passo:asm-03"},{"caminho":"examples/asm/04-pilha.asm","titulo":"04 — A pilha: PHA, PLA, JSR e RTS","modo":"hardware","linguagem":"asm","texto":"; Título: 04 — A pilha: PHA, PLA, JSR e RTS\n; Modo: hardware\n; Nível: 2\n; Objetivo: ver a pilha ($0100–$01FF) crescer para baixo. JSR empilha o\n; endereço de retorno; RTS o desempilha. Use \"Passo\" e a aba CPU.\ninicio:\n        LDX #$FF\n        TXS                 ; SP = $FF (pilha vazia)\n        LDA #1\n        PHA                 ; empilha 1 → SP = $FE\n        LDA #2\n        PHA                 ; empilha 2 → SP = $FD\n        JSR dobra           ; empilha o endereço de retorno (2 bytes)\n        PLA                 ; desempilha 2 (último a entrar, primeiro a sair)\n        STA $10\n        PLA                 ; desempilha 1\n        STA $11\n        HLT\n\n; Sub-rotina: lê o topo da pilha sem desempilhar (modo n,S) e dobra.\n; Na pilha agora: [retorno lo][retorno hi][2][1]  → o 2 está em 3,S\ndobra:  LDA 3,S\n        ASL A\n        STA $12             ; $12 = 4\n        RTS\n","guia":"27-exemplos-assembly-passo-a-passo:asm-04"},{"caminho":"examples/asm/05-entrada-saida.asm","titulo":"05 — E/S mapeada em memória","modo":"hardware","linguagem":"asm","texto":"; Título: 05 — E/S mapeada em memória\n; Modo: hardware\n; Nível: 2\n; Objetivo: os dispositivos são endereços! Escrever em $6094 imprime um\n; caractere; ler $6092 sorteia um número; $6090 conta quadros.\n; Veja na aba Barramento qual dispositivo responde a cada acesso.\ninicio:\n        LDX #0\n@txt:   LDA msg,X\n        BEQ @num\n        STA CONSOLE_CHAR    ; $6094: dispositivo \"Sistema\"\n        INX\n        BNE @txt\n@num:   LDA RNG             ; $6092: gerador aleatório\n        STA PRINT_U8        ; $6095: imprime o byte em decimal\n        LDA #10\n        STA CONSOLE_CHAR\n        LDA PPU_STATUS      ; $6002: estado da PPU (vídeo)\n        HLT\n\nmsg:    .ASCIIZ \"Sorteio: \"\n","guia":"27-exemplos-assembly-passo-a-passo:asm-05"},{"caminho":"examples/asm/06-lacos.asm","titulo":"06 — Laços: soma de 1 a 100","modo":"assembly","linguagem":"asm","texto":"; Título: 06 — Laços: soma de 1 a 100\n; Modo: assembly\n; Nível: 1\n; Objetivo: um laço com contador em X e um resultado de 16 bits (2 bytes).\nSOMA = $10                  ; $10 = byte baixo, $11 = byte alto\n\ninicio:\n        LDA #0\n        STA SOMA\n        STA SOMA+1\n        LDX #100\n@laco:  TXA\n        CLC\n        ADC SOMA            ; soma o byte baixo\n        STA SOMA\n        LDA SOMA+1\n        ADC #0              ; propaga o vai-um para o byte alto\n        STA SOMA+1\n        DEX\n        BNE @laco\n        LDA SOMA            ; imprime a soma (5050) como número de 16 bits\n        STA PRINT_LO\n        LDA SOMA+1\n        STA PRINT_HI\n        HLT\n","guia":"27-exemplos-assembly-passo-a-passo:asm-06"},{"caminho":"examples/asm/07-subrotinas.asm","titulo":"07 — Sub-rotinas e passagem de parâmetros","modo":"assembly","linguagem":"asm","texto":"; Título: 07 — Sub-rotinas e passagem de parâmetros\n; Modo: assembly\n; Nível: 2\n; Objetivo: organizar o programa em sub-rotinas reutilizáveis.\n; imprime: endereço do texto em $20/$21 (ponteiro na página zero).\nPTR = $20\n\ninicio:\n        LDA #<ola\n        STA PTR\n        LDA #>ola\n        STA PTR+1\n        JSR imprime\n        LDA #<tchau\n        STA PTR\n        LDA #>tchau\n        STA PTR+1\n        JSR imprime\n        HLT\n\nimprime:\n        LDY #0\n@c:     LDA (PTR),Y         ; lê o caractere apontado\n        BEQ @fim            ; 0 marca o fim do texto\n        STA CONSOLE_CHAR\n        INY\n        BNE @c\n@fim:   LDA #10             ; quebra de linha\n        STA CONSOLE_CHAR\n        RTS\n\nola:    .ASCIIZ \"Ola, sub-rotina!\"\ntchau:  .ASCIIZ \"Ate a proxima.\"\n","guia":"27-exemplos-assembly-passo-a-passo:asm-07"},{"caminho":"examples/asm/08-multiplicacao.asm","titulo":"08 — Multiplicação por somas e deslocamentos","modo":"assembly","linguagem":"asm","texto":"; Título: 08 — Multiplicação por somas e deslocamentos\n; Modo: assembly\n; Nível: 3\n; Objetivo: a CPU não tem instrução de multiplicar. Este é o algoritmo\n; \"deslocar e somar\" (o mesmo que o compilador C usa): 8 bits × 8 bits = 16 bits.\nA_    = $10\nB_    = $11\nRES   = $12                 ; $12/$13\n\ninicio:\n        LDA #123\n        STA A_\n        LDA #45\n        STA B_\n        JSR mult8\n        LDA RES\n        STA PRINT_LO\n        LDA RES+1\n        STA PRINT_HI        ; imprime 5535\n        HLT\n\n; RES = A_ × B_\nmult8:  LDA #0\n        STA RES\n        STA RES+1\n        LDX #8\n@bit:   ASL RES             ; RES = RES × 2\n        ROL RES+1\n        ASL B_              ; bit mais alto de B_ vai para o carry\n        BCC @prox\n        LDA RES\n        CLC\n        ADC A_\n        STA RES\n        LDA RES+1\n        ADC #0\n        STA RES+1\n@prox:  DEX\n        BNE @bit\n        RTS\n","guia":"27-exemplos-assembly-passo-a-passo:asm-08"},{"caminho":"examples/asm/09-texto-console.asm","titulo":"09 — Tabuada no console","modo":"assembly","linguagem":"asm","texto":"; Título: 09 — Tabuada no console\n; Modo: assembly\n; Nível: 2\n; Objetivo: laços aninhados e impressão de números.\nN = $10\nI = $11\nR = $12\n\ninicio:\n        LDA #7\n        STA N\n        LDA #1\n        STA I\n        LDA #0\n        STA R\n@linha: LDA N\n        STA PRINT_U8\n        LDX #0\n@t1:    LDA txt_x,X\n        BEQ @t2\n        STA CONSOLE_CHAR\n        INX\n        BNE @t1\n@t2:    LDA I\n        STA PRINT_U8\n        LDA #' '\n        STA CONSOLE_CHAR\n        LDA #'='\n        STA CONSOLE_CHAR\n        LDA #' '\n        STA CONSOLE_CHAR\n        LDA R\n        CLC\n        ADC N\n        STA R               ; R = N × I (somas sucessivas)\n        STA PRINT_U8\n        LDA #10\n        STA CONSOLE_CHAR\n        INC I\n        LDA I\n        CMP #11\n        BNE @linha\n        HLT\n\ntxt_x:  .ASCIIZ \" x \"\n","guia":"27-exemplos-assembly-passo-a-passo:asm-09"},{"caminho":"examples/asm/10-pixels.asm","titulo":"10 — Primeiros pixels (camada bitmap)","modo":"assembly","linguagem":"asm","texto":"; Título: 10 — Primeiros pixels (camada bitmap)\n; Modo: assembly\n; Nível: 1\n; Objetivo: desenhar com três registradores: BMP_X, BMP_Y e BMP_COLOR.\n; Cada escrita em BMP_COLOR pinta um pixel e avança BMP_X sozinho.\ninicio:\n        LDA #$B2            ; azul-escuro\n        STA BMP_FILL        ; pinta a tela inteira\n        LDY #0\n@diag:  STY BMP_X           ; diagonal: X = Y\n        STY BMP_Y\n        TYA\n        STA BMP_COLOR       ; a cor varia com Y (paleta de 256 cores)\n        INY\n        CPY #240\n        BNE @diag\n        LDA #20             ; linha horizontal amarela em Y = 200\n        STA BMP_X\n        LDA #200\n        STA BMP_Y\n        LDA #$49\n        LDX #216\n@hor:   STA BMP_COLOR\n        DEX\n        BNE @hor\n        HLT\n","guia":"27-exemplos-assembly-passo-a-passo:asm-10"},{"caminho":"examples/asm/11-paleta.asm","titulo":"11 — A paleta de 256 cores","modo":"assembly","linguagem":"asm","texto":"; Título: 11 — A paleta de 256 cores\n; Modo: assembly\n; Nível: 2\n; Objetivo: mostrar todas as cores: índice = matiz × 16 + luminosidade.\n; Cada cor ocupa um quadrado de 16 × 15 pixels.\nCOR = $10\nLIN = $11\n\ninicio:\n        LDA #0\n        STA COR\n@cor:   LDA COR             ; linha da tela = (COR / 16) × 15\n        LSR A\n        LSR A\n        LSR A\n        LSR A\n        STA LIN\n        ASL A\n        ASL A\n        ASL A\n        ASL A\n        SEC\n        SBC LIN             ; ×16 − ×1 = ×15\n        STA BMP_Y\n        LDY #15             ; 15 linhas por quadrado\n@lin:   LDA COR             ; coluna = (COR mod 16) × 16\n        ASL A\n        ASL A\n        ASL A\n        ASL A\n        STA BMP_X\n        LDA COR\n        LDX #16\n@px:    STA BMP_COLOR\n        DEX\n        BNE @px\n        INC BMP_Y\n        DEY\n        BNE @lin\n        INC COR\n        BNE @cor            ; depois de 255 volta a 0: fim\n        HLT\n","guia":"27-exemplos-assembly-passo-a-passo:asm-11"},{"caminho":"examples/asm/12-tiles-e-texto.asm","titulo":"12 — Tiles, tilemap e texto","modo":"assembly","linguagem":"asm","texto":"; Título: 12 — Tiles, tilemap e texto\n; Modo: assembly\n; Nível: 2\n; Objetivo: a tela de tiles é uma grade de 32 × 30 células de 8 × 8 pixels.\n; A ROM de caracteres já traz as letras: o tile de 'A' é o número 65.\n; Gravamos na VRAM pelas portas VRAM_ADDR_HI/LO e VRAM_DATA.\ninicio:\n        LDA #0\n        STA PPU_MASK        ; desliga o vídeo enquanto escrevemos\n        ; paleta de fundo 0: preto, branco, amarelo, azul\n        LDA #$3F\n        STA VRAM_ADDR_HI\n        LDA #$00\n        STA VRAM_ADDR_LO\n        LDX #0\n@pal:   LDA cores,X\n        STA VRAM_DATA       ; o endereço avança sozinho\n        INX\n        CPX #4\n        BNE @pal\n        ; texto na linha 10, coluna 9 → tilemap $2000 + 10×64 + 9 = $2289\n        LDA #$22\n        STA VRAM_ADDR_HI\n        LDA #$89\n        STA VRAM_ADDR_LO\n        LDX #0\n@txt:   LDA msg,X\n        BEQ @tile\n        STA VRAM_DATA\n        INX\n        BNE @txt\n        ; um tile próprio (nº 128): moldura com cor 2\n@tile:  LDA #$08            ; padrões de fundo: tile 128 → $0800\n        STA VRAM_ADDR_HI\n        LDA #$00\n        STA VRAM_ADDR_LO\n        LDX #0\n@pad:   LDA moldura,X\n        STA VRAM_DATA\n        INX\n        CPX #16\n        BNE @pad\n        ; linha de tiles 128 na linha 12\n        LDA #$23\n        STA VRAM_ADDR_HI\n        LDA #$09\n        STA VRAM_ADDR_LO\n        LDA #128\n        LDX #14\n@lin:   STA VRAM_DATA\n        DEX\n        BNE @lin\n        LDA #$02            ; liga só o fundo de tiles\n        STA PPU_MASK\n        HLT\n\ncores:  .BYTE $00, $0F, $49, $B7\nmsg:    .ASCIIZ \"OLA, TILES!\"\n; plano 0 (bit baixo) e plano 1 (bit alto) de cada linha do tile\nmoldura: .BYTE $00, $00, $00, $00, $00, $00, $00, $00\n         .BYTE $FF, $81, $BD, $A5, $A5, $BD, $81, $FF\n","guia":"27-exemplos-assembly-passo-a-passo:asm-12"},{"caminho":"examples/asm/13-sprite-controle.asm","titulo":"13 — Sprite controlado pelo teclado","modo":"assembly","linguagem":"asm","texto":"; Título: 13 — Sprite controlado pelo teclado\n; Modo: assembly\n; Nível: 3\n; Objetivo: ler o controle ($6080), mover um sprite e sincronizar com o\n; VBlank (WAI). A OAM é copiada de $0200 para a PPU com OAM_DMA.\n; Use as setas. Clique na tela e depois em Executar.\nPX = $10\nPY = $11\n\ninicio:\n        LDA #$3F            ; paleta de sprite 0 = $3F10\n        STA VRAM_ADDR_HI\n        LDA #$10\n        STA VRAM_ADDR_LO\n        LDX #0\n@pal:   LDA cores,X\n        STA VRAM_DATA\n        INX\n        CPX #4\n        BNE @pal\n        LDA #$10            ; padrão do sprite 1 → VRAM $1010\n        STA VRAM_ADDR_HI\n        STA VRAM_ADDR_LO\n        LDX #0\n@pad:   LDA bola,X\n        STA VRAM_DATA\n        INX\n        CPX #16\n        BNE @pad\n        LDA #$FF            ; esconde os 64 sprites (Y = 255)\n        LDX #0\n@esc:   STA $0200,X\n        INX\n        BNE @esc\n        LDA #124\n        STA PX\n        LDA #116\n        STA PY\n        LDA #$A2            ; fundo azul-escuro\n        STA BMP_FILL\nlaco:   WAI                 ; espera o VBlank (1/60 s)\n        LDA PAD1\n        LSR A               ; bit 0: direita → carry\n        BCC @e\n        INC PX\n@e:     LSR A               ; bit 1: esquerda\n        BCC @b\n        DEC PX\n@b:     LSR A               ; bit 2: baixo\n        BCC @c\n        INC PY\n@c:     LSR A               ; bit 3: cima\n        BCC @fim\n        DEC PY\n@fim:   LDA PY              ; OAM: Y, tile, atributo, X\n        STA $0200\n        LDA #1\n        STA $0201\n        LDA #0\n        STA $0202\n        LDA PX\n        STA $0203\n        LDA #2\n        STA OAM_DMA         ; copia $0200–$02FF para a OAM\n        JMP laco\n\ncores:  .BYTE $00, $49, $17, $0F\nbola:   .BYTE $3C, $7E, $FF, $FF, $FF, $FF, $7E, $3C   ; plano 0\n        .BYTE $00, $18, $3C, $3C, $3C, $18, $00, $00   ; plano 1\n","guia":"27-exemplos-assembly-passo-a-passo:asm-13"},{"caminho":"examples/asm/14-nmi-vblank.asm","titulo":"14 — Interrupção NMI no VBlank","modo":"assembly","linguagem":"asm","texto":"; Título: 14 — Interrupção NMI no VBlank\n; Modo: assembly\n; Nível: 3\n; Objetivo: com PPU_CTRL bit 7 ligado, a PPU interrompe a CPU 60 vezes por\n; segundo. A rotina NMI conta quadros e troca a cor de fundo a cada 30.\n; O programa principal fica num laço vazio.\nCONT = $10\nCOR  = $11\n\ninicio:\n        LDA #0\n        STA CONT\n        LDA #$14\n        STA COR\n        LDA #$80\n        STA PPU_CTRL        ; habilita NMI no início do VBlank\nprincipal:\n        JMP principal       ; o trabalho acontece na interrupção\n\nnmi:    PHA                 ; salva A (a interrupção pode chegar a qualquer momento)\n        INC CONT\n        LDA CONT\n        CMP #30\n        BNE @sai\n        LDA #0\n        STA CONT\n        LDA COR\n        CLC\n        ADC #$10            ; próxima matiz, mesma luminosidade\n        STA COR\n        STA BMP_FILL\n        LDA #'*'\n        STA CONSOLE_CHAR\n@sai:   PLA\n        RTI                 ; volta ao ponto interrompido\n\n        .ORG $FFFA          ; vetores: NMI, RESET, IRQ\n        .WORD nmi, inicio, 0\n","guia":"27-exemplos-assembly-passo-a-passo:asm-14"},{"caminho":"examples/asm/15-som.asm","titulo":"15 — Som: tocando uma escala","modo":"assembly","linguagem":"asm","texto":"; Título: 15 — Som: tocando uma escala\n; Modo: assembly\n; Nível: 2\n; Objetivo: programar o canal Pulse 1 ($6040–$6047). A frequência é escrita\n; em Hz (FREQ_LO/FREQ_HI); TRIGGER inicia a nota. Ligue o botão \"Som\".\nP1_CTRL = $6040\nP1_FLO  = $6041\nP1_FHI  = $6042\nP1_LEN  = $6043\nP1_TRIG = $6046\n\ninicio:\n        LDA #$8C            ; duty 50% (bits 7–6 = 10), volume 12\n        STA P1_CTRL\n        LDX #0\n@nota:  LDA notas,X         ; frequência (16 bits, little-endian)\n        STA P1_FLO\n        LDA notas+1,X\n        STA P1_FHI\n        LDA #14             ; duração: 14 quadros\n        STA P1_LEN\n        LDA #1\n        STA P1_TRIG\n        LDY #16             ; espera 16 quadros\n@esp:   WAI\n        DEY\n        BNE @esp\n        INX\n        INX\n        CPX #16\n        BNE @nota\n        HLT\n\nnotas:  .WORD 262, 294, 330, 349, 392, 440, 494, 523   ; dó, ré, mi, fá, sol, lá, si, dó\n","guia":"27-exemplos-assembly-passo-a-passo:asm-15"},{"caminho":"examples/asm/16-scroll.asm","titulo":"16 — Rolagem (scroll) do fundo","modo":"assembly","linguagem":"asm","texto":"; Título: 16 — Rolagem (scroll) do fundo\n; Modo: assembly\n; Nível: 3\n; Objetivo: o tilemap tem 64 × 60 tiles (o dobro da tela). Escrever em\n; SCROLL_X move a \"janela\" visível. A tela rola sozinha para a direita.\ninicio:\n        LDA #$3F\n        STA VRAM_ADDR_HI\n        LDA #0\n        STA VRAM_ADDR_LO\n        LDA #$A9            ; fundo azul-claro\n        STA VRAM_DATA\n        LDA #$0F\n        STA VRAM_DATA\n        ; escreve \"WAKATTA\" em várias colunas da linha 14\n        LDY #0\n@col:   LDA #$23            ; linha 14 → $2000 + 14×64 = $2380\n        STA VRAM_ADDR_HI\n        TYA\n        CLC\n        ADC #$80\n        STA VRAM_ADDR_LO\n        LDX #0\n@txt:   LDA msg,X\n        BEQ @prox\n        STA VRAM_DATA\n        INX\n        BNE @txt\n@prox:  TYA\n        CLC\n        ADC #10\n        TAY\n        CMP #60\n        BCC @col\n        LDA #$02\n        STA PPU_MASK        ; só fundo de tiles\n        LDX #0\nlaco:   WAI\n        STX SCROLL_X        ; desloca 1 pixel por quadro\n        INX\n        JMP laco\n\nmsg:    .ASCIIZ \"WAKATTA\"\n","guia":"27-exemplos-assembly-passo-a-passo:asm-16"},{"caminho":"examples/asm/17-colisao.asm","titulo":"17 — Colisão de sprites por hardware","modo":"assembly","linguagem":"asm","texto":"; Título: 17 — Colisão de sprites por hardware\n; Modo: assembly\n; Nível: 3\n; Objetivo: a PPU detecta pixels de sprites que se sobrepõem e informa os\n; dois sprites em COL_A/COL_B (bit 4 de PPU_STATUS). Um sprite anda até\n; encostar no outro; então o fundo fica vermelho.\nX0 = $10\n\ninicio:\n        LDA #$3F\n        STA VRAM_ADDR_HI\n        LDA #$11\n        STA VRAM_ADDR_LO\n        LDA #$0F\n        STA VRAM_DATA       ; cor 1 da paleta de sprite 0 = branco\n        LDA #$10\n        STA VRAM_ADDR_HI\n        STA VRAM_ADDR_LO\n        LDA #$FF\n        LDX #8\n@pad:   STA VRAM_DATA       ; tile 1 = quadrado sólido (plano 0)\n        DEX\n        BNE @pad\n        LDA #$FF\n        LDX #0\n@esc:   STA $0200,X\n        INX\n        BNE @esc\n        LDA #100            ; sprite 1 parado em (180, 100)\n        STA $0204\n        LDA #1\n        STA $0205\n        LDA #0\n        STA $0206\n        LDA #180\n        STA $0207\n        LDA #20\n        STA X0\n        LDA #$02\n        STA BMP_FILL\nlaco:   WAI\n        LDA PPU_STATUS      ; bit 4 = colisão no quadro anterior\n        AND #$10\n        BNE bateu\n        INC X0\n        LDA #100            ; sprite 0 anda para a direita\n        STA $0200\n        LDA #1\n        STA $0201\n        LDA #0\n        STA $0202\n        LDA X0\n        STA $0203\n        LDA #2\n        STA OAM_DMA\n        JMP laco\nbateu:  LDA #$17\n        STA BMP_FILL\n        LDA COL_A\n        STA PRINT_U8        ; imprime \"0\" e \"1\": os sprites que colidiram\n        LDA #' '\n        STA CONSOLE_CHAR\n        LDA COL_B\n        STA PRINT_U8\n        HLT\n","guia":"27-exemplos-assembly-passo-a-passo:asm-17"},{"caminho":"examples/c/01-ola.c","titulo":"01 — Olá, Wakatta C","modo":"c","linguagem":"c","texto":"/* Título: 01 — Olá, Wakatta C\n * Modo: c\n * Nível: 1\n * Objetivo: o primeiro programa. println() escreve no console da IDE.\n * Abra a aba \"C → Assembly\" para ver o código de máquina gerado.\n */\n#include <wakatta.h>\n\nint main() {\n    println(\"Ola, Wakatta8bits!\");\n    print(\"2 + 3 = \");\n    print_int(2 + 3);\n    println(\"\");\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-01"},{"caminho":"examples/c/02-tipos.c","titulo":"02 — Tipos: char e int","modo":"c","linguagem":"c","texto":"/* Título: 02 — Tipos: char e int\n * Modo: c\n * Nível: 1\n * Objetivo: char tem 8 bits (0 a 255); int tem 16 bits (-32768 a 32767).\n * Veja o que acontece quando um valor não cabe no tipo (estouro).\n */\n#include <wakatta.h>\n\nint main() {\n    char c;\n    int i;\n    unsigned int u;\n\n    c = 250;\n    c = c + 10;                 /* 260 não cabe em 8 bits: vira 4 */\n    print(\"char 250 + 10 = \"); print_int(c); println(\"\");\n\n    i = 32767;\n    i = i + 1;                  /* passa do maior int: vira -32768 */\n    print(\"int 32767 + 1 = \"); print_int(i); println(\"\");\n\n    u = 40000;                  /* unsigned int vai de 0 a 65535 */\n    print(\"40000 / 3 = \"); print_int(u / 3); println(\"\");\n\n    print(\"sizeof(char) = \"); print_int(sizeof(char));\n    print(\", sizeof(int) = \"); print_int(sizeof(int)); println(\"\");\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-02"},{"caminho":"examples/c/03-funcoes.c","titulo":"03 — Laços e funções","modo":"c","linguagem":"c","texto":"/* Título: 03 — Laços e funções\n * Modo: c\n * Nível: 1\n * Objetivo: for, while, if e funções com parâmetros e retorno.\n * Use \"Passo C\" (F11) para executar uma linha de C por vez.\n */\n#include <wakatta.h>\n\nint eh_primo(int n) {\n    int d;\n    if (n < 2) return 0;\n    for (d = 2; d * d <= n; d++) {\n        if (n % d == 0) return 0;\n    }\n    return 1;\n}\n\nint main() {\n    int n;\n    int total;\n    total = 0;\n    print(\"Primos ate 100: \");\n    for (n = 1; n <= 100; n++) {\n        if (eh_primo(n)) {\n            print_int(n);\n            print_char(' ');\n            total++;\n        }\n    }\n    println(\"\");\n    print(\"Total: \");\n    print_int(total);\n    println(\"\");\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-03"},{"caminho":"examples/c/04-vetores-ponteiros.c","titulo":"04 — Vetores e ponteiros","modo":"c","linguagem":"c","texto":"/* Título: 04 — Vetores e ponteiros\n * Modo: c\n * Nível: 2\n * Objetivo: um vetor é uma sequência de bytes na memória; um ponteiro guarda\n * um endereço. Ordenamos um vetor (bolha) e percorremos um texto com ponteiro.\n * Na aba Memória, vá a $0300 (RAM) para ver o vetor mudar.\n */\n#include <wakatta.h>\n\nint v[8] = {42, -7, 15, 3, 99, 0, 28, 11};\n\nvoid ordenar(int* a, int n) {\n    int i;\n    int j;\n    int t;\n    for (i = 0; i < n - 1; i++)\n        for (j = 0; j < n - 1 - i; j++)\n            if (a[j] > a[j + 1]) {\n                t = a[j];\n                a[j] = a[j + 1];\n                a[j + 1] = t;\n            }\n}\n\nint comprimento(char* s) {\n    char* p;\n    p = s;\n    while (*p) p++;\n    return p - s;               /* diferença de ponteiros = número de elementos */\n}\n\nint main() {\n    int i;\n    ordenar(v, 8);\n    for (i = 0; i < 8; i++) { print_int(v[i]); print_char(' '); }\n    println(\"\");\n    print(\"Comprimento de \\\"arquitetura\\\": \");\n    print_int(comprimento(\"arquitetura\"));\n    println(\"\");\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-04"},{"caminho":"examples/c/05-recursao.c","titulo":"05 — Recursão e a pilha","modo":"c","linguagem":"c","texto":"/* Título: 05 — Recursão e a pilha\n * Modo: c\n * Nível: 2\n * Objetivo: cada chamada guarda parâmetros e endereço de retorno na pilha\n * ($0100–$01FF). Pause durante hanoi() e veja a pilha na aba CPU.\n */\n#include <wakatta.h>\n\nint movimentos;\n\nint fatorial(int n) {\n    if (n <= 1) return 1;\n    return n * fatorial(n - 1);\n}\n\nvoid hanoi(char n, char origem, char destino, char aux) {\n    if (n == 0) return;\n    hanoi(n - 1, origem, aux, destino);\n    movimentos++;\n    if (n == 3) {                 /* mostra só os movimentos do maior disco */\n        print(\"disco 3: \"); print_char(origem); print(\" -> \"); print_char(destino); println(\"\");\n    }\n    hanoi(n - 1, aux, destino, origem);\n}\n\nint main() {\n    char i;\n    for (i = 0; i <= 7; i++) {\n        print_int(i); print(\"! = \"); print_int(fatorial(i)); println(\"\");\n    }\n    hanoi(4, 'A', 'C', 'B');\n    print(\"Torre de Hanoi com 4 discos: \");\n    print_int(movimentos);\n    println(\" movimentos\");\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-05"},{"caminho":"examples/c/06-desenho.c","titulo":"06 — Desenho na camada bitmap","modo":"c","linguagem":"c","texto":"/* Título: 06 — Desenho na camada bitmap\n * Modo: c\n * Nível: 1\n * Objetivo: draw_pixel e draw_rect pintam pixels de 0 a 255 (x) e 0 a 239 (y).\n */\n#include <wakatta.h>\n\nint main() {\n    int i;\n    screen_clear(SKY);\n    draw_rect(0, 180, 256, 60, DARK_GREEN);       /* chão */\n    draw_rect(40, 120, 70, 60, ORANGE);           /* casa */\n    draw_rect(65, 150, 20, 30, BROWN);            /* porta */\n    for (i = 0; i < 40; i++) {                    /* telhado em degraus */\n        draw_rect(35 + i, 120 - i / 2, 80 - 2 * i, 1, RED);\n    }\n    draw_rect(200, 30, 24, 24, YELLOW);           /* sol */\n    for (i = 0; i < 256; i = i + 2) {             /* uma faixa com todas as matizes */\n        draw_pixel(i, 230, (i & 0xF0) | 8);\n    }\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-06"},{"caminho":"examples/c/07-texto-tiles.c","titulo":"07 — Texto e tiles próprios","modo":"c","linguagem":"c","texto":"/* Título: 07 — Texto e tiles próprios\n * Modo: c\n * Nível: 2\n * Objetivo: a tela de tiles tem 32 × 30 células. draw_text usa a ROM de\n * caracteres; tile_from_text cria um desenho 8 × 8 com 4 cores ('0' a '3').\n */\n#include <wakatta.h>\n\nint main() {\n    char x;\n    video_mode(MODE_TILES);\n    palette_set(0, DARK_BLUE);       /* cor de fundo */\n    palette_set(1, WHITE);           /* subpaleta 0 */\n    palette_set(2, YELLOW);\n    palette_set(3, RED);\n    palette_set(5, GREEN);           /* subpaleta 1: cores 5, 6, 7 */\n    palette_set(6, LIME);\n    palette_set(7, BROWN);\n\n    tile_from_text(128,\n        \"00011000\"\n        \"00111100\"\n        \"01122110\"\n        \"11222211\"\n        \"11222211\"\n        \"01122110\"\n        \"00111100\"\n        \"00033000\");\n    tile_from_text(129,\n        \"11111111\"\n        \"12222221\"\n        \"12111121\"\n        \"12133121\"\n        \"12133121\"\n        \"12111121\"\n        \"12222221\"\n        \"11111111\");\n\n    draw_text(8, 4, \"WAKATTA 8 BITS\", PAL0);\n    draw_text(6, 6, \"TILES DE 8 X 8 PIXELS\", PAL0);\n    for (x = 4; x < 28; x++) {\n        draw_tile(x, 12, 129, PAL0);\n        draw_tile(x, 20, 128, PAL1);\n    }\n    draw_number(14, 16, 2026, 4, PAL0);\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-07"},{"caminho":"examples/c/08-sprite.c","titulo":"08 — Sprite controlado pelo jogador","modo":"c","linguagem":"c","texto":"/* Título: 08 — Sprite controlado pelo jogador\n * Modo: c\n * Nível: 2\n * Objetivo: o laço de jogo: ler o controle, atualizar, esperar o VBlank.\n * Use as setas; A (tecla X) troca a cor. Clique na tela antes de jogar.\n */\n#include <wakatta.h>\n\nint main() {\n    int x;\n    int y;\n    char pal;\n    screen_clear(DARK_BLUE);\n    palette_set(17, YELLOW);  palette_set(18, ORANGE); palette_set(19, BLACK);   /* sprite pal 0 */\n    palette_set(21, CYAN);    palette_set(22, BLUE);   palette_set(23, BLACK);   /* sprite pal 1 */\n    sprite_from_text(1,\n        \"00111100\"\n        \"01111110\"\n        \"11311311\"\n        \"11111111\"\n        \"12111121\"\n        \"11222211\"\n        \"01111110\"\n        \"00111100\");\n    sprites_clear();\n    x = 124; y = 112; pal = 0;\n    while (1) {\n        if (key_down(BTN_LEFT) && x > 0) x--;\n        if (key_down(BTN_RIGHT) && x < 248) x++;\n        if (key_down(BTN_UP) && y > 0) y--;\n        if (key_down(BTN_DOWN) && y < 232) y++;\n        if (key_pressed(BTN_A)) pal = pal ^ 1;\n        sprite_set(0, x, y, 1, pal);\n        wait_vblank();\n    }\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-08"},{"caminho":"examples/c/09-animacao.c","titulo":"09 — Animação e muitos sprites","modo":"c","linguagem":"c","texto":"/* Título: 09 — Animação e muitos sprites\n * Modo: c\n * Nível: 2\n * Objetivo: 16 sprites quicando, com quadros de animação alternados.\n * A PPU desenha no máximo 16 sprites por linha (veja a aba PPU).\n */\n#include <wakatta.h>\n\nint px[16];\nint py[16];\nint vx[16];\nint vy[16];\n\nint main() {\n    char i;\n    char quadro;\n    screen_clear(BLACK);\n    palette_set(17, MAGENTA); palette_set(18, PINK); palette_set(19, WHITE);\n    sprite_from_text(1,\n        \"00011000\" \"00122100\" \"01233210\" \"12333321\"\n        \"12333321\" \"01233210\" \"00122100\" \"00011000\");\n    sprite_from_text(2,\n        \"00000000\" \"00011000\" \"00122100\" \"01233210\"\n        \"01233210\" \"00122100\" \"00011000\" \"00000000\");\n    sprites_clear();\n    for (i = 0; i < 16; i++) {\n        px[i] = random_range(240);\n        py[i] = random_range(220);\n        vx[i] = 1 + random_range(2);\n        vy[i] = 1 + random_range(3);\n        if (random() & 1) vx[i] = -vx[i];\n    }\n    while (1) {\n        quadro = animation_play(1, 2, 8);           /* alterna os tiles 1 e 2 */\n        for (i = 0; i < 16; i++) {\n            px[i] += vx[i];\n            py[i] += vy[i];\n            if (px[i] < 0 || px[i] > 248) vx[i] = -vx[i];\n            if (py[i] < 0 || py[i] > 232) vy[i] = -vy[i];\n            sprite_set(i, px[i], py[i], quadro, 0);\n        }\n        wait_vblank();\n    }\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-09"},{"caminho":"examples/c/10-som-musica.c","titulo":"10 — Som e música","modo":"c","linguagem":"c","texto":"/* Título: 10 — Som e música\n * Modo: c\n * Nível: 2\n * Objetivo: music_play toca uma melodia (pares {frequência, quadros}) no\n * Pulse 2, atualizada a cada wait_vblank. Os botões tocam efeitos nos\n * outros canais. Ligue o botão \"Som\". A: bipe · B: ruído · START: grave.\n * Melodia original composta para este exemplo.\n */\n#include <wakatta.h>\n\nint melodia[] = {\n    NOTE_C4, 10, NOTE_E4, 10, NOTE_G4, 10, NOTE_C5, 20,\n    NOTE_B4, 10, NOTE_G4, 10, NOTE_A4, 20, REST, 10,\n    NOTE_F4, 10, NOTE_A4, 10, NOTE_G4, 10, NOTE_E4, 20,\n    NOTE_D4, 10, NOTE_E4, 10, NOTE_C4, 30, REST, 20,\n    0, 0\n};\n\nint main() {\n    screen_clear(INDIGO);\n    video_mode(MODE_ALL);\n    draw_text(6, 10, \"A: BIPE   B: RUIDO\", PAL0);\n    draw_text(6, 12, \"START: NOTA GRAVE\", PAL0);\n    music_play(melodia, 1);\n    while (1) {\n        if (key_pressed(BTN_A)) {\n            sound_envelope(CH_PULSE1, 2);\n            sound_play(CH_PULSE1, NOTE_A5, 15, 20);\n        }\n        if (key_pressed(BTN_B)) {\n            sound_envelope(CH_NOISE, 1);\n            sound_play(CH_NOISE, 2000, 15, 15);\n        }\n        if (key_pressed(BTN_START)) sound_play(CH_TRIANGLE, NOTE_C3, 15, 30);\n        wait_vblank();\n    }\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-10"},{"caminho":"examples/c/11-scroll.c","titulo":"11 — Rolagem com placar fixo","modo":"c","linguagem":"c","texto":"/* Título: 11 — Rolagem com placar fixo\n * Modo: c\n * Nível: 3\n * Objetivo: o tilemap tem 512 × 480 pixels; camera_set escolhe a parte\n * visível. split_set(16) mantém as duas primeiras linhas de tiles paradas\n * (placar). Setas movem a câmera.\n */\n#include <wakatta.h>\n\nint main() {\n    int cx;\n    int cy;\n    char x;\n    char y;\n    video_mode(MODE_TILES);\n    palette_set(0, SKY);\n    palette_set(1, WHITE); palette_set(2, GREEN); palette_set(3, BROWN);\n    palette_set(5, BLACK); palette_set(6, YELLOW); palette_set(7, RED);\n    tile_from_text(130,\n        \"22222222\" \"23222232\" \"33333333\" \"33333333\"\n        \"33313333\" \"33333333\" \"33333133\" \"33333333\");\n    tile_from_text(131,\n        \"00011000\" \"00111100\" \"01111110\" \"11111111\"\n        \"00000000\" \"00000000\" \"00000000\" \"00000000\");\n    /* um mundo de 64 × 60 tiles */\n    for (y = 2; y < 60; y++)\n        for (x = 0; x < 64; x++) {\n            if ((y >= 26 && y < 30) || y >= 56 || (y >= 20 && y < 26 && (x & 15) < 3)) draw_tile(x, y, 130, PAL0);\n            else if (((x * 7 + y * 3) & 31) == 0) draw_tile(x, y, 131, PAL0);\n        }\n    draw_text(36, 12, \"MUNDO DE 64 X 60 TILES\", PAL1);\n    draw_text(4, 40, \"A SEGUNDA TELA DE BAIXO\", PAL1);\n    for (x = 0; x < 64; x++) { draw_tile(x, 0, 1, PAL1); draw_tile(x, 1, ' ', PAL1); }\n    draw_text(1, 1, \"CAMERA X:     Y:\", PAL1);\n    split_set(16);\n    cx = 0; cy = 0;\n    while (1) {\n        if (key_down(BTN_RIGHT)) cx += 2;\n        if (key_down(BTN_LEFT)) cx -= 2;\n        if (key_down(BTN_DOWN) && cy < 238) cy += 2;\n        if (key_down(BTN_UP) && cy > 0) cy -= 2;\n        cx = cx & 511;            /* o mapa \"dá a volta\" horizontalmente */\n        camera_set(cx, cy);\n        draw_number(11, 1, cx, 3, PAL1);\n        draw_number(18, 1, cy, 3, PAL1);\n        wait_vblank();\n    }\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-11"},{"caminho":"examples/c/12-colisao.c","titulo":"12 — Colisão por retângulos","modo":"c","linguagem":"c","texto":"/* Título: 12 — Colisão por retângulos\n * Modo: c\n * Nível: 2\n * Objetivo: collision_check compara dois retângulos (x, y, largura, altura).\n * Leve o quadrado amarelo até as moedas; o placar conta os pontos.\n */\n#include <wakatta.h>\n\nint mx[5];\nint my[5];\n\nint main() {\n    int x;\n    int y;\n    int pontos;\n    char i;\n    video_mode(MODE_TILES | MODE_SPRITES);\n    palette_set(0, DARK_GREEN);\n    palette_set(1, WHITE);\n    palette_set(17, YELLOW); palette_set(18, ORANGE);\n    palette_set(21, AMBER);  palette_set(22, WHITE);\n    sprite_from_text(1,\n        \"11111111\" \"12222221\" \"12111121\" \"12111121\"\n        \"12111121\" \"12111121\" \"12222221\" \"11111111\");\n    sprite_from_text(2,\n        \"00111100\" \"01122110\" \"11211211\" \"11211211\"\n        \"11211211\" \"11211211\" \"01122110\" \"00111100\");\n    sprites_clear();\n    for (i = 0; i < 5; i++) { mx[i] = 20 + random_range(216); my[i] = 30 + random_range(190); }\n    x = 120; y = 120; pontos = 0;\n    draw_text(1, 1, \"PONTOS:\", PAL0);\n    while (1) {\n        if (key_down(BTN_LEFT)) x -= 2;\n        if (key_down(BTN_RIGHT)) x += 2;\n        if (key_down(BTN_UP)) y -= 2;\n        if (key_down(BTN_DOWN)) y += 2;\n        if (x < 0) x = 0;\n        if (x > 248) x = 248;\n        if (y < 16) y = 16;\n        if (y > 232) y = 232;\n        for (i = 0; i < 5; i++) {\n            if (collision_check(x, y, 8, 8, mx[i], my[i], 8, 8)) {\n                pontos++;\n                sound_play(CH_PULSE1, NOTE_E5, 12, 6);\n                mx[i] = 20 + random_range(216);\n                my[i] = 30 + random_range(190);\n            }\n            sprite_set(i + 1, mx[i], my[i], 2, 1);\n        }\n        sprite_set(0, x, y, 1, 0);\n        draw_number(9, 1, pontos, 3, PAL0);\n        wait_vblank();\n    }\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-12"},{"caminho":"examples/c/13-structs-switch.c","titulo":"13 — struct, enum e switch","modo":"c","linguagem":"c","texto":"/* Título: 13 — struct, enum e switch\n * Modo: c\n * Nível: 2\n * Objetivo: uma struct agrupa os dados de um personagem; um enum dá nome\n * aos estados; um switch escolhe o comportamento de cada estado (máquina\n * de estados, como nos jogos). Na aba Memória, vá a $0300: cada Monstro\n * ocupa 7 bytes seguidos (sizeof), sem bytes de preenchimento.\n */\n#include <wakatta.h>\n\nenum Estado { DORMINDO, ANDANDO, ATACANDO, FUGINDO };\n\nstruct Ponto { int x; int y; };\n\ntypedef struct {\n    char estado;            /* deslocamento 0 */\n    struct Ponto pos;       /* deslocamentos 1..4 */\n    char vida;              /* deslocamento 5 */\n    char nome;              /* deslocamento 6: uma letra */\n} Monstro;\n\nMonstro bando[3] = {\n    { DORMINDO, {10, 0}, 3, 'A' },\n    { ANDANDO,  {50, 0}, 2, 'B' },\n    { ATACANDO, {90, 0}, 1, 'C' },\n};\n\n/* Recebe um PONTEIRO: a função altera o monstro original. */\nvoid atualizar(Monstro *m, int heroi) {\n    switch (m->estado) {\n        case DORMINDO:\n            if (m->pos.x - heroi < 30) m->estado = ANDANDO;   /* acordou */\n            break;\n        case ANDANDO:\n            m->pos.x -= 10;\n            if (m->pos.x - heroi < 15) m->estado = ATACANDO;\n            break;\n        case ATACANDO:\n            m->vida--;\n            if (m->vida == 0) m->estado = FUGINDO;\n            break;\n        default:                       /* FUGINDO */\n            m->pos.x += 20;\n    }\n}\n\nchar letraDoEstado(char e) {\n    switch (e) {\n        case DORMINDO: return 'z';\n        case ANDANDO:  return '>';\n        case ATACANDO: return '!';\n        default:       return '<';\n    }\n}\n\nint main() {\n    char turno;\n    char i;\n    int heroi;\n    heroi = 0;\n    print(\"sizeof(Monstro) = \"); print_int(sizeof(Monstro)); print_char('\\n');\n    for (turno = 1; turno <= 4; turno++) {\n        heroi += 5;\n        print(\"T\"); print_int(turno); print(\":\");\n        for (i = 0; i < 3; i++) {\n            atualizar(&bando[i], heroi);\n            print_char(' ');\n            print_char(bando[i].nome);\n            print_char(letraDoEstado(bando[i].estado));\n            print_int(bando[i].pos.x);\n        }\n        print_char('\\n');\n    }\n    return 0;\n}\n","guia":"25-exemplos-c-passo-a-passo:c-13"},{"caminho":"examples/c/14-cubo-3d.c","titulo":"14 — Cubo 3D que gira (seno e cosseno)","modo":"c","linguagem":"c","texto":"/* Título: 14 — Cubo 3D que gira (seno e cosseno)\n * Modo: c\n * Nível: 4\n * Objetivo: girar um cubo nos três eixos e desenhá-lo em perspectiva, numa\n * CPU que só soma, subtrai e desloca números de 8 bits.\n *\n * CONTROLES (clique na tela do console antes de usar o teclado)\n *   seta cima/baixo ............ gira em torno do eixo X (vermelho)\n *   seta esquerda/direita ...... gira em torno do eixo Y (verde)\n *   Shift + esquerda/direita ... gira em torno do eixo Z (azul)\n *   X ou Espaço (botão A) ...... zoom in: aumenta\n *   Z (botão B) ................ zoom out: diminui\n *   Enter (START) .............. liga e desliga o giro automático\n *\n * O CAMINHO DE UM PONTO, do cubo até a tela\n *   1. girar_eixos()    seno e cosseno giram as três direções do cubo\n *   2. achar_cantos()   cada canto é uma soma dessas três direções\n *   3.   (idem)         perspectiva: o que está longe encolhe\n *   4. achar_visiveis() descobre as faces viradas para nós\n *   5. desenhar()       liga os cantos com 12 retas\n *\n * O seno, o cosseno e a multiplicação estão em lib/wakatta_math.c.\n * As contas, passo a passo e com figuras: capítulo 28 (botão Explicação).\n */\n#include <wakatta.h>\n#include <wakatta_math.h>\n\n#define LADO      FIX_ONE  /* o cubo vai de -1,0 a 1,0 em cada direção */\n#define DISTANCIA 512      /* do nosso olho ao centro do cubo: 4,0 (4 * 128) */\n#define CENTRO_X  128      /* centro do desenho na tela */\n#define CENTRO_Y  112\n#define ZOOM_MIN   60\n#define ZOOM_MAX  170      /* maior que isto, o desenho perde a corrida e pisca */\n#define LINHA_TEXTO 208    /* os textos de baixo começam aqui; o cubo termina antes */\n#define PASSO       3      /* giro por atualização: 3/256 de volta, uns 4 graus */\n\n/* ------------------------------------------------------------ o cubo */\n\n/* As três direções do cubo, do centro até o meio de três faces. Coluna k:\n * k = 0 é a direção X do cubo, k = 1 a Y, k = 2 a Z. Com o cubo sem girar:\n *     direção 0 = (1,0; 0; 0)   direção 1 = (0; 1,0; 0)   direção 2 = (0; 0; 1,0)\n * Em ponto fixo, 1,0 é 128.\n * Eixos da tela: x para a direita, y para BAIXO, z para DENTRO da tela. */\nint dx[3]; int dy[3]; int dz[3];\n\nchar ang_x; char ang_y; char ang_z;    /* ângulos: 0 a 255 = uma volta */\nchar zoom;\n\n/* Os 8 cantos, já na tela. O NÚMERO do canto diz onde ele fica, um bit por\n * direção (1 = lado positivo, 0 = lado negativo):\n *     canto 5 = 101 em binário = +direção 2, -direção 1, +direção 0        */\nchar tela_x[8]; char tela_y[8];\n\n/* As 12 arestas. Uma aresta liga dois cantos que diferem em UM só bit:\n * as 4 primeiras seguem a direção 0 (bit 0), depois a 1 e a 2. */\nconst char PONTA_A[12] = { 0, 2, 4, 6,   0, 1, 4, 5,   0, 1, 2, 3 };\nconst char PONTA_B[12] = { 1, 3, 5, 7,   2, 3, 6, 7,   4, 5, 6, 7 };\n\n/* As 6 faces: número = direção * 2 + lado (0 negativo, 1 positivo).\n * Toda aresta é o encontro de duas faces. */\nconst char FACE_A[12] = { 2, 3, 2, 3,   0, 1, 0, 1,   0, 1, 0, 1 };\nconst char FACE_B[12] = { 4, 4, 5, 5,   4, 4, 5, 5,   2, 2, 3, 3 };\nchar face_visivel[6];\n\n/* Cores das arestas de cada direção: as da frente vivas, as de trás escuras. */\nconst char COR_FRENTE[12] = { 0x18, 0x18, 0x18, 0x18,  0x78, 0x78, 0x78, 0x78,  0xA9, 0xA9, 0xA9, 0xA9 };\nconst char COR_TRAS[12]   = { 0x13, 0x13, 0x13, 0x13,  0x72, 0x72, 0x72, 0x72,  0xB3, 0xB3, 0xB3, 0xB3 };\n\n/* Lista pronta para desenhar: ordem[] começa pela aresta mais alta da tela. */\nchar ordem[12];\nchar topo[12];             /* y do ponto mais alto de cada aresta */\nchar cor[12];\n\n/* ------------------------------------------------------------ 1. rotação */\n\n/* Gira o ponto (*p, *q) em torno da origem. s e c são o seno e o cosseno:\n *\n *     p' = p * cos - q * sen\n *     q' = p * sen + q * cos\n *\n * Girar em 3D é usar esta conta de 2D em duas coordenadas e NÃO MEXER na\n * terceira: a que fica parada é a do eixo do giro. */\nvoid girar(int* p, int* q, int s, int c) {\n    int a;\n    int b;\n    a = *p;                    /* guarda os valores antigos: as duas contas */\n    b = *q;                    /* precisam deles */\n    *p = fix_mul(a, c) - fix_mul(b, s);\n    *q = fix_mul(a, s) + fix_mul(b, c);\n}\n\n/* Recomeça do cubo parado e aplica os três giros. Partir sempre do zero evita\n * que os arredondamentos se acumulem e entortem o cubo com o tempo.\n * Bastam 3 direções (e não 8 cantos): 36 multiplicações em vez de 96. */\nvoid girar_eixos(void) {\n    int sx; int cx; int sy; int cy; int sz; int cz;\n    char k;\n    sx = sin8(ang_x); cx = cos8(ang_x);\n    sy = sin8(ang_y); cy = cos8(ang_y);\n    sz = sin8(ang_z); cz = cos8(ang_z);\n    for (k = 0; k < 3; k++) {\n        dx[k] = 0; dy[k] = 0; dz[k] = 0;\n        if (k == 0) dx[k] = LADO;\n        if (k == 1) dy[k] = LADO;\n        if (k == 2) dz[k] = LADO;\n        girar(&dy[k], &dz[k], sx, cx);        /* em torno de X: x não muda */\n        girar(&dz[k], &dx[k], sy, cy);        /* em torno de Y: y não muda */\n        girar(&dx[k], &dy[k], sz, cz);        /* em torno de Z: z não muda */\n    }\n}\n\n/* ------------------------------------------------------------ 2 e 3. cantos e perspectiva */\n\nint metade(int v) { return (v + 1) >> 1; }          /* v / 2, arredondado */\n\n/* canto = +-direção 0  +-direção 1  +-direção 2      (o sinal vem do bit)\n *\n * Perspectiva: por semelhança de triângulos, o tamanho na tela é\n *     tamanho * zoom / distância até o olho       distância = DISTANCIA + z\n * z positivo é mais longe: divisor maior, desenho menor.\n * O fator é calculado uma vez por canto e serve para x e y: uma divisão em\n * vez de duas. Ele é guardado em DOBRO (* 256, e não * 128) para ter mais\n * precisão; metade() desfaz o dobro no fim. A soma de d >> 1 arredonda. */\nvoid achar_cantos(void) {\n    char i;\n    int x; int y; int z;\n    unsigned int d;\n    int fator;\n    for (i = 0; i < 8; i++) {\n        if (i & 1) { x = dx[0];  y = dy[0];  z = dz[0]; }\n        else       { x = -dx[0]; y = -dy[0]; z = -dz[0]; }\n        if (i & 2) { x += dx[1]; y += dy[1]; z += dz[1]; }\n        else       { x -= dx[1]; y -= dy[1]; z -= dz[1]; }\n        if (i & 4) { x += dx[2]; y += dy[2]; z += dz[2]; }\n        else       { x -= dx[2]; y -= dy[2]; z -= dz[2]; }\n\n        d = DISTANCIA + z;\n        fator = (((unsigned int)zoom << 8) + (d >> 1)) / d;\n        tela_x[i] = CENTRO_X + metade(fix_mul(x, fator));\n        tela_y[i] = CENTRO_Y + metade(fix_mul(y, fator));\n    }\n}\n\n/* ------------------------------------------------------------ 4. faces e arestas */\n\n/* Uma face aparece quando a sua direção aponta para o nosso olho. No cubo,\n * a conta (produto escalar) se reduz a olhar o z da direção:\n *     visível se  z < -LADO * LADO / DISTANCIA  =  -32\n * (a conta está no capítulo 28). Uma aresta está na frente se pelo menos uma\n * das suas duas faces aparece; senão, fica atrás do cubo. */\nvoid achar_visiveis(void) {\n    char k; char e; char j; char t;\n    for (k = 0; k < 3; k++) {\n        face_visivel[k << 1]       = dz[k] > 32;     /* lado negativo */\n        face_visivel[(k << 1) + 1] = dz[k] < -32;    /* lado positivo */\n    }\n    for (e = 0; e < 12; e++) {\n        if (face_visivel[FACE_A[e]] | face_visivel[FACE_B[e]]) cor[e] = COR_FRENTE[e];\n        else cor[e] = COR_TRAS[e];\n        t = tela_y[PONTA_A[e]];                      /* topo = menor y das pontas */\n        j = tela_y[PONTA_B[e]];\n        if (j < t) t = j;\n        topo[e] = t;\n    }\n    /* Ordenação por inserção: de cima para baixo. A ordem anterior é mantida e\n     * quase sempre já está certa, então o laço de dentro quase não trabalha. */\n    for (k = 1; k < 12; k++) {\n        e = ordem[k];\n        t = topo[e];\n        j = k;\n        while (j > 0 && topo[ordem[j - 1]] > t) { ordem[j] = ordem[j - 1]; j--; }\n        ordem[j] = e;\n    }\n}\n\n/* ------------------------------------------------------------ 5. desenho */\n\n/* A PPU mostra a tela linha por linha, de cima para baixo, ENQUANTO nós\n * desenhamos. Se ela passar por uma aresta que ainda falta, a aresta pisca.\n * Para isso não acontecer, corremos na frente dela:\n *   - largada: assim que a PPU passa do cubo e chega aos textos de baixo\n *     (esperar_fim_do_cubo), e não só no começo do quadro seguinte;\n *   - apagar tudo custa uma única escrita, feita pelo hardware (BMP_FILL);\n *   - as arestas são traçadas de cima para baixo, na ordem em que a PPU\n *     vai precisar delas. */\n\n/* SPRITE 0: a PPU liga o bit 6 de PPU_STATUS ao desenhar o sprite 0 em cima\n * de um pixel do fundo. Um sprite preto, invisível, fica atrás da primeira\n * letra dos textos de baixo e funciona como uma campainha. Os jogos de 8 bits\n * usavam este truque para separar o placar fixo do cenário que rola. */\nvoid esperar_fim_do_cubo(void) {\n    while (!(PPU_STATUS & 0x40)) { }\n}\n\nvoid desenhar(void) {\n    char k; char e; char a; char b;\n    BMP_FILL = 0;\n    for (k = 0; k < 12; k++) {\n        e = ordem[k];\n        a = PONTA_A[e];\n        b = PONTA_B[e];\n        draw_line(tela_x[a], tela_y[a], tela_x[b], tela_y[b], cor[e]);\n    }\n}\n\n/* ------------------------------------------------------------ textos */\n\nvoid preparar_tela(void) {\n    screen_clear(BLACK);\n    palette_set(1, LIGHT_GRAY);               /* PAL0: textos */\n    palette_set(5, 0x19);                     /* PAL1, PAL2 e PAL3: cores dos eixos */\n    palette_set(9, 0x78);\n    palette_set(13, 0xA9);\n    tilemap_fill(' ', PAL0);\n    draw_text(1, 1, \"X\", PAL1);\n    draw_text(8, 1, \"Y\", PAL2);\n    draw_text(15, 1, \"Z\", PAL3);\n    draw_text(22, 1, \"ZOOM\", PAL0);\n    draw_text(1, 26, \"SETAS X E Y   SHIFT+SETAS Z\", PAL0);\n    draw_text(1, 28, \"ZOOM: X+  Z-   ENTER: AUTO\", PAL0);\n\n    sprites_clear();                          /* sprite 0: a \"campainha\" */\n    sprite_from_text(1, \"1111111111111111111111111111111111111111111111111111111111111111\");\n    palette_set(17, BLACK);\n    sprite_set(0, 8, LINHA_TEXTO, 1, BEHIND);\n}\n\n/* Mostra os ângulos em graus. draw_number faz divisões (caras), por isso\n * só UM dos quatro números é atualizado de cada vez. */\nchar vez;\nvoid mostrar_numeros(void) {\n    switch (vez) {\n        case 0:  draw_number(3, 1, angle_to_degrees(ang_x), 3, PAL0); break;\n        case 1:  draw_number(10, 1, angle_to_degrees(ang_y), 3, PAL0); break;\n        case 2:  draw_number(17, 1, angle_to_degrees(ang_z), 3, PAL0); break;\n        default: draw_number(27, 1, zoom, 3, PAL0);\n    }\n    vez = (vez + 1) & 3;\n}\n\n/* ------------------------------------------------------------ controles */\n\nchar automatico;\nchar start_antes;                             /* START estava apertado na leitura anterior? */\n\nvoid ler_controles(void) {\n    char start;\n    start = key_down(BTN_START);\n    if (start && !start_antes) automatico = !automatico;\n    start_antes = start;\n\n    if (PAD1 & (BTN_UP | BTN_DOWN | BTN_LEFT | BTN_RIGHT)) automatico = FALSE;\n    if (automatico) { ang_x += 1; ang_y += 2; ang_z += 1; }\n\n    /* Somar ou subtrair num char dá a volta sozinho: 254 + 3 = 1.\n     * O zoom, ao contrário, precisa parar nos limites. */\n    if (key_down(BTN_UP))   ang_x += PASSO;\n    if (key_down(BTN_DOWN)) ang_x -= PASSO;\n    if (key_down(BTN_SELECT)) {\n        if (key_down(BTN_RIGHT)) ang_z += PASSO;\n        if (key_down(BTN_LEFT))  ang_z -= PASSO;\n    } else {\n        if (key_down(BTN_RIGHT)) ang_y -= PASSO;\n        if (key_down(BTN_LEFT))  ang_y += PASSO;\n    }\n    if (key_down(BTN_A) && zoom < ZOOM_MAX) zoom += 2;\n    if (key_down(BTN_B) && zoom > ZOOM_MIN) zoom -= 2;\n}\n\n/* ------------------------------------------------------------ programa */\n\nint main() {\n    char k;\n    preparar_tela();\n    for (k = 0; k < 12; k++) ordem[k] = k;\n    ang_x = 20; ang_y = 28; ang_z = 0;\n    zoom = 150;\n    automatico = TRUE;                        /* demonstração até alguém apertar uma seta */\n    girar_eixos();\n    achar_cantos();\n    achar_visiveis();\n\n    /* Um quadro dura 29 868 ciclos: pouco para fazer tudo. Então três quadros\n     * se revezam, cada um com uma tarefa, e o cubo se move 20 vezes por\n     * segundo. Enquanto calculamos, a imagem pronta continua na tela. */\n    while (1) {\n        wait_vblank();                        /* quadro A: controles e rotação */\n        ler_controles();\n        mostrar_numeros();\n        girar_eixos();\n\n        wait_vblank();                        /* quadro B: perspectiva e faces */\n        achar_cantos();\n        achar_visiveis();\n\n        esperar_fim_do_cubo();                /* quadro C: desenho */\n        desenhar();\n    }\n}\n","guia":"28-cubo-3d:c-14"},{"caminho":"games/01-pong.c","titulo":"Pong","modo":"jogos","linguagem":"c","texto":"/* Título: Pong\n * Modo: jogos\n * Nível: 1\n * Jogo de tênis de mesa para 1 jogador contra a CPU (ou 2 jogadores:\n * o controle 2 assume a raquete direita quando aperta qualquer direção).\n * Controles: ↑/↓ movem a raquete · START começa e pausa.\n * Conceitos: sprites, colisão por retângulos, placar com tiles, som.\n * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.\n */\n#include <wakatta.h>\n\n#define ALTURA_RAQ 24\n#define PONTOS_VITORIA 7\n\nint bx;  int by;          /* bola */\nint vx;  int vy;\nint p1;  int p2;          /* topo das raquetes (y) */\nchar pontos1; char pontos2;\nchar humano2;             /* 1 se o controle 2 está jogando */\n\nvoid desenhar_raquete(char s, int x, int y) {\n    sprite_set(s, x, y, 1, 0);\n    sprite_set(s + 1, x, y + 8, 1, 0);\n    sprite_set(s + 2, x, y + 16, 1, 0);\n}\n\nvoid placar(void) {\n    draw_number(12, 1, pontos1, 1, PAL0);\n    draw_number(19, 1, pontos2, 1, PAL0);\n}\n\nvoid sacar(char direcao) {\n    bx = 124; by = 116;\n    vx = direcao ? 2 : -2;\n    vy = random_range(2) ? 1 : -1;\n}\n\nvoid preparar_graficos(void) {\n    video_mode(MODE_TILES | MODE_SPRITES);\n    palette_set(0, BLACK);\n    palette_set(1, WHITE); palette_set(2, GRAY);\n    palette_set(17, WHITE);\n    tile_from_text(128,                      /* traço da rede */\n        \"00011000\" \"00011000\" \"00011000\" \"00000000\"\n        \"00011000\" \"00011000\" \"00011000\" \"00000000\");\n    sprite_from_text(1,                      /* pedaço de raquete */\n        \"01111110\" \"11111111\" \"11111111\" \"11111111\"\n        \"11111111\" \"11111111\" \"11111111\" \"01111110\");\n    sprite_from_text(2,                      /* bola */\n        \"00111100\" \"01111110\" \"11111111\" \"11111111\"\n        \"11111111\" \"11111111\" \"01111110\" \"00111100\");\n    tilemap_fill(' ', PAL0);\n    sprites_clear();\n}\n\nvoid tela_titulo(void) {\n    char y;\n    preparar_graficos();\n    draw_text(14, 8, \"PONG\", PAL0);\n    draw_text(10, 14, \"APERTE START\", PAL0);\n    draw_text(4, 18, \"SETAS: MOVER A RAQUETE\", PAL0);\n    draw_text(4, 20, \"CONTROLE 2: SEGUNDO JOGADOR\", PAL0);\n    draw_text(4, 22, \"PRIMEIRO A FAZER 7 VENCE\", PAL0);\n    while (!key_pressed(BTN_START)) wait_vblank();\n    preparar_graficos();\n    for (y = 3; y < 30; y++) draw_tile(15, y, 128, PAL0);   /* rede */\n}\n\nchar jogar(void) {\n    int alvo;\n    pontos1 = 0; pontos2 = 0; humano2 = 0;\n    p1 = 104; p2 = 104;\n    placar();\n    sacar(1);\n    while (1) {\n        if (key_pressed(BTN_START)) {                 /* pausa */\n            draw_text(13, 14, \"PAUSA\", PAL0);\n            wait_vblank();\n            while (!key_pressed(BTN_START)) wait_vblank();\n            draw_text(13, 14, \"     \", PAL0);\n        }\n        /* jogador 1 */\n        if (key_down(BTN_UP) && p1 > 24) p1 -= 3;\n        if (key_down(BTN_DOWN) && p1 < 232 - ALTURA_RAQ) p1 += 3;\n        /* jogador 2: humano (controle 2) ou CPU */\n        if (PAD2) humano2 = 1;\n        if (humano2) {\n            if (pad2_down(BTN_UP) && p2 > 24) p2 -= 3;\n            if (pad2_down(BTN_DOWN) && p2 < 232 - ALTURA_RAQ) p2 += 3;\n        } else if (vx > 0) {\n            alvo = by - 8;\n            if (alvo > p2 + 2 && p2 < 232 - ALTURA_RAQ) p2 += 2;\n            if (alvo < p2 - 2 && p2 > 24) p2 -= 2;\n        }\n        /* bola */\n        bx += vx; by += vy;\n        if (by < 24) { by = 24; vy = -vy; sound_play(CH_PULSE1, 300, 8, 3); }\n        if (by > 224) { by = 224; vy = -vy; sound_play(CH_PULSE1, 300, 8, 3); }\n        if (vx < 0 && collision_check(bx, by, 8, 8, 16, p1, 8, ALTURA_RAQ)) {\n            vx = -vx; if (vx < 5) vx++;\n            vy = (by - p1 - 8) / 4;                 /* ângulo depende do ponto de contato */\n            if (vy == 0) vy = 1;\n            sound_play(CH_PULSE1, 600, 12, 4);\n        }\n        if (vx > 0 && collision_check(bx, by, 8, 8, 232, p2, 8, ALTURA_RAQ)) {\n            vx = -vx; if (vx > -5) vx--;\n            vy = (by - p2 - 8) / 4;\n            if (vy == 0) vy = -1;\n            sound_play(CH_PULSE1, 600, 12, 4);\n        }\n        if (bx < 0) { pontos2++; placar(); sound_play(CH_TRIANGLE, 150, 15, 20); sacar(0); delay_frames(30); }\n        if (bx > 248) { pontos1++; placar(); sound_play(CH_TRIANGLE, 400, 15, 20); sacar(1); delay_frames(30); }\n        if (pontos1 == PONTOS_VITORIA) return 1;\n        if (pontos2 == PONTOS_VITORIA) return 2;\n        desenhar_raquete(0, 16, p1);\n        desenhar_raquete(3, 232, p2);\n        sprite_set(6, bx, by, 2, 0);\n        wait_vblank();\n    }\n    return 0;\n}\n\nint main() {\n    char vencedor;\n    while (1) {\n        tela_titulo();\n        vencedor = jogar();\n        sprites_clear();\n        tilemap_fill(' ', PAL0);\n        placar();\n        if (vencedor == 1) draw_text(9, 12, \"VOCE VENCEU!\", PAL0);\n        else draw_text(8, 12, humano2 ? \"JOGADOR 2 VENCEU\" : \"A CPU VENCEU\", PAL0);\n        draw_text(8, 16, \"APERTE START\", PAL0);\n        wait_vblank();\n        while (!key_pressed(BTN_START)) wait_vblank();\n    }\n    return 0;\n}\n","guia":"26-jogos-passo-a-passo:jogo-01"},{"caminho":"games/02-snake.c","titulo":"Snake","modo":"jogos","linguagem":"c","texto":"/* Título: Snake\n * Modo: jogos\n * Nível: 1\n * A cobra cresce a cada fruta. Não bata nas paredes nem no próprio corpo.\n * Controles: setas mudam a direção · START começa e pausa.\n * Conceitos: vetor circular (fila), tilemap como \"memória de tela\",\n * leitura da VRAM para detectar colisão, gerador aleatório.\n * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.\n */\n#include <wakatta.h>\n\n#define LARG 30            /* área de jogo: colunas 1..30, linhas 3..28 */\n#define MAXC 400           /* tamanho máximo da cobra */\n#define T_VAZIO ' '\n#define T_CORPO 128\n#define T_CABECA 129\n#define T_FRUTA 130\n#define T_MURO 131\n\nchar cx[MAXC];             /* fila circular com as posições do corpo */\nchar cy[MAXC];\nint cabeca;                /* índice da cabeça na fila */\nint cauda;                 /* índice da cauda */\nint tamanho;\nchar dx; char dy;          /* direção atual */\nchar ndx; char ndy;        /* próxima direção (lida do controle) */\nint pontos;\nint recorde;\n\nchar tile_em(char col, char lin) {\n    return vram_read(0x2000 + (lin << 6) + col);\n}\n\nvoid graficos(void) {\n    video_mode(MODE_TILES);\n    palette_set(0, 0x72);                 /* verde-escuro */\n    palette_set(1, WHITE); palette_set(2, YELLOW); palette_set(3, BLACK);\n    palette_set(5, LIME); palette_set(6, 0x75); palette_set(7, BLACK);      /* cobra */\n    palette_set(9, RED); palette_set(10, GREEN); palette_set(11, WHITE);    /* fruta */\n    palette_set(13, BROWN); palette_set(14, ORANGE); palette_set(15, BLACK); /* muro */\n    tile_from_text(T_CORPO,\n        \"01111110\" \"11222211\" \"12211221\" \"12122121\"\n        \"12122121\" \"12211221\" \"11222211\" \"01111110\");\n    tile_from_text(T_CABECA,\n        \"01111110\" \"11111111\" \"13111131\" \"13111131\"\n        \"11111111\" \"11111111\" \"11122111\" \"01111110\");\n    tile_from_text(T_FRUTA,\n        \"00002200\" \"00022000\" \"01111110\" \"11111131\"\n        \"11111131\" \"11111111\" \"01111110\" \"00111100\");\n    tile_from_text(T_MURO,\n        \"11121111\" \"11121111\" \"22222222\" \"11111121\"\n        \"11111121\" \"22222222\" \"11121111\" \"11121111\");\n}\n\nvoid nova_fruta(void) {\n    char x; char y;\n    do {\n        x = 1 + random_range(LARG);\n        y = 3 + random_range(26);\n    } while (tile_em(x, y) != T_VAZIO);\n    draw_tile(x, y, T_FRUTA, PAL2);\n}\n\nvoid cenario(void) {\n    char i;\n    tilemap_fill(T_VAZIO, PAL0);\n    for (i = 0; i < 32; i++) { draw_tile(i, 2, T_MURO, PAL3); draw_tile(i, 29, T_MURO, PAL3); }\n    for (i = 3; i < 29; i++) { draw_tile(0, i, T_MURO, PAL3); draw_tile(31, i, T_MURO, PAL3); }\n    draw_text(1, 0, \"PONTOS\", PAL0);\n    draw_text(19, 0, \"RECORDE\", PAL0);\n    draw_number(27, 0, recorde, 4, PAL0);\n}\n\nchar jogar(void) {\n    char nx; char ny; char t; char espera; char vel;\n    int i;\n    cenario();\n    tamanho = 4; cauda = 0; cabeca = 3;\n    for (i = 0; i < 4; i++) { cx[i] = 8 + i; cy[i] = 15; draw_tile(8 + i, 15, T_CORPO, PAL1); }\n    draw_tile(11, 15, T_CABECA, PAL1);\n    dx = 1; dy = 0; ndx = 1; ndy = 0;\n    pontos = 0; vel = 8; espera = vel;\n    draw_number(8, 0, pontos, 4, PAL0);\n    nova_fruta();\n    while (1) {\n        /* lê o controle em todo quadro, mas só move a cada \"vel\" quadros */\n        if (key_down(BTN_UP) && dy == 0) { ndx = 0; ndy = 255; }\n        if (key_down(BTN_DOWN) && dy == 0) { ndx = 0; ndy = 1; }\n        if (key_down(BTN_LEFT) && dx == 0) { ndx = 255; ndy = 0; }\n        if (key_down(BTN_RIGHT) && dx == 0) { ndx = 1; ndy = 0; }\n        if (key_pressed(BTN_START)) {\n            draw_text(13, 1, \"PAUSA\", PAL0);\n            wait_vblank();\n            while (!key_pressed(BTN_START)) wait_vblank();\n            draw_text(13, 1, \"     \", PAL0);\n        }\n        wait_vblank();\n        espera--;\n        if (espera) continue;\n        espera = vel;\n        dx = ndx; dy = ndy;\n        nx = cx[cabeca] + dx;           /* 255 funciona como -1 em 8 bits */\n        ny = cy[cabeca] + dy;\n        t = tile_em(nx, ny);\n        if (t == T_MURO || t == T_CORPO) return 0;     /* bateu */\n        draw_tile(cx[cabeca], cy[cabeca], T_CORPO, PAL1);\n        cabeca++; if (cabeca == MAXC) cabeca = 0;\n        cx[cabeca] = nx; cy[cabeca] = ny;\n        draw_tile(nx, ny, T_CABECA, PAL1);\n        if (t == T_FRUTA) {\n            tamanho++;\n            pontos += 10;\n            draw_number(8, 0, pontos, 4, PAL0);\n            sound_play(CH_PULSE1, 880, 12, 5);\n            if (vel > 3 && pontos % 50 == 0) vel--;     /* acelera */\n            if (tamanho >= MAXC - 1) return 1;\n            nova_fruta();\n        } else {\n            draw_tile(cx[cauda], cy[cauda], T_VAZIO, PAL0);  /* apaga a cauda */\n            cauda++; if (cauda == MAXC) cauda = 0;\n        }\n    }\n    return 0;\n}\n\nint main() {\n    graficos();\n    recorde = 0;\n    while (1) {\n        tilemap_fill(T_VAZIO, PAL0);\n        draw_text(13, 8, \"SNAKE\", PAL0);\n        draw_tile(12, 11, T_CORPO, PAL1); draw_tile(13, 11, T_CORPO, PAL1);\n        draw_tile(14, 11, T_CORPO, PAL1); draw_tile(15, 11, T_CABECA, PAL1);\n        draw_tile(18, 11, T_FRUTA, PAL2);\n        draw_text(10, 15, \"APERTE START\", PAL0);\n        draw_text(5, 19, \"SETAS MUDAM A DIRECAO\", PAL0);\n        while (!key_pressed(BTN_START)) wait_vblank();\n        jogar();\n        sound_play(CH_NOISE, 300, 15, 30);\n        if (pontos > recorde) recorde = pontos;\n        draw_text(11, 13, \"FIM DE JOGO\", PAL0);\n        draw_text(10, 15, \"APERTE START\", PAL0);\n        delay_frames(30);\n        while (!key_pressed(BTN_START)) wait_vblank();\n    }\n    return 0;\n}\n","guia":"26-jogos-passo-a-passo:jogo-02"},{"caminho":"games/03-breakout.c","titulo":"Breakout","modo":"jogos","linguagem":"c","texto":"/* Título: Breakout\n * Modo: jogos\n * Nível: 2\n * Destrua todos os tijolos rebatendo a bola com a raquete. 3 vidas.\n * Controles: ←/→ movem a raquete · A lança a bola · START pausa.\n * Conceitos: tilemap como mapa de colisão (pixel → coluna/linha de tile),\n * subpaletas por linha de tijolos, sprites, som.\n * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.\n */\n#include <wakatta.h>\n\n#define T_TIJ_E 128        /* metade esquerda do tijolo */\n#define T_TIJ_D 129        /* metade direita */\n#define T_PAREDE 130\n#define RAQ_Y 216\n\nint bx; int by; int vx; int vy;\nint rx;                    /* raquete: x da borda esquerda (32 px de largura) */\nchar presa;                /* bola presa na raquete antes do lançamento */\nchar vidas;\nint pontos;\nint restantes;\nchar fase;\n\nvoid graficos(void) {\n    video_mode(MODE_TILES | MODE_SPRITES);\n    palette_set(0, 0x01);\n    palette_set(1, WHITE); palette_set(2, GRAY); palette_set(3, DARK_GRAY);\n    /* quatro subpaletas, uma cor de tijolo em cada */\n    palette_set(5, 0x17); palette_set(6, 0x1B); palette_set(7, 0x13);\n    palette_set(9, 0x37); palette_set(10, 0x3B); palette_set(11, 0x33);\n    palette_set(13, 0x77); palette_set(14, 0x7B); palette_set(15, 0x73);\n    palette_set(17, WHITE); palette_set(18, CYAN); palette_set(19, BLUE);\n    tile_from_text(T_TIJ_E,\n        \"22222222\" \"21111111\" \"21111111\" \"21111111\"\n        \"21111111\" \"21111111\" \"33333333\" \"00000000\");\n    tile_from_text(T_TIJ_D,\n        \"22222220\" \"11111130\" \"11111130\" \"11111130\"\n        \"11111130\" \"11111130\" \"33333330\" \"00000000\");\n    tile_from_text(T_PAREDE,\n        \"12121212\" \"21212121\" \"12121212\" \"21212121\"\n        \"12121212\" \"21212121\" \"12121212\" \"21212121\");\n    sprite_from_text(1,                       /* bola */\n        \"00000000\" \"00111000\" \"01211100\" \"01111100\"\n        \"01111100\" \"00111000\" \"00000000\" \"00000000\");\n    sprite_from_text(2,                       /* raquete: ponta esquerda */\n        \"00000000\" \"03333333\" \"32222222\" \"32111111\"\n        \"32111111\" \"33333333\" \"03333333\" \"00000000\");\n    sprite_from_text(3,                       /* raquete: meio */\n        \"00000000\" \"33333333\" \"22222222\" \"11111111\"\n        \"11111111\" \"33333333\" \"33333333\" \"00000000\");\n    sprite_from_text(4,                       /* raquete: ponta direita */\n        \"00000000\" \"33333330\" \"22222223\" \"11111123\"\n        \"11111123\" \"33333333\" \"33333330\" \"00000000\");\n}\n\nvoid montar_fase(void) {\n    char c; char l; char pal;\n    tilemap_fill(' ', PAL0);\n    for (l = 2; l < 30; l++) { draw_tile(0, l, T_PAREDE, PAL0); draw_tile(31, l, T_PAREDE, PAL0); }\n    for (c = 0; c < 32; c++) draw_tile(c, 2, T_PAREDE, PAL0);\n    restantes = 0;\n    for (l = 5; l < 11; l++) {\n        pal = 1 + (l - 5) / 2;\n        for (c = 1; c < 31; c = c + 2) {\n            if (fase > 1 && ((c + l) & 3) == 0) continue;   /* fase 2+: buracos no muro */\n            draw_tile(c, l, T_TIJ_E, pal);\n            draw_tile(c + 1, l, T_TIJ_D, pal);\n            restantes++;\n        }\n    }\n    draw_text(1, 0, \"PONTOS\", PAL0);\n    draw_text(14, 0, \"FASE\", PAL0);\n    draw_text(22, 0, \"VIDAS\", PAL0);\n}\n\nvoid hud(void) {\n    draw_number(8, 0, pontos, 5, PAL0);\n    draw_number(19, 0, fase, 1, PAL0);\n    draw_number(28, 0, vidas, 1, PAL0);\n}\n\n/* Se o ponto (px, py) está num tijolo, apaga o tijolo e devolve 1. */\nchar acertou(int px, int py) {\n    char c; char l; char t;\n    c = px >> 3; l = py >> 3;\n    t = vram_read(0x2000 + (l << 6) + c);\n    if (t == T_TIJ_D) { c--; t = T_TIJ_E; }\n    if (t != T_TIJ_E) return 0;\n    draw_tile(c, l, ' ', PAL0);\n    draw_tile(c + 1, l, ' ', PAL0);\n    restantes--;\n    pontos += 10 * (11 - l);              /* tijolos mais altos valem mais */\n    hud();\n    sound_play(CH_PULSE1, 400 + l * 60, 12, 4);\n    return 1;\n}\n\nvoid desenhar(void) {\n    sprite_set(0, bx, by, 1, 0);\n    sprite_set(1, rx, RAQ_Y, 2, 0);\n    sprite_set(2, rx + 8, RAQ_Y, 3, 0);\n    sprite_set(3, rx + 16, RAQ_Y, 3, 0);\n    sprite_set(4, rx + 24, RAQ_Y, 4, 0);\n}\n\nchar jogar(void) {\n    int cx; int cy;\n    while (1) {\n        if (key_pressed(BTN_START)) {\n            draw_text(13, 16, \"PAUSA\", PAL0);\n            wait_vblank();\n            while (!key_pressed(BTN_START)) wait_vblank();\n            draw_text(13, 16, \"     \", PAL0);\n        }\n        if (key_down(BTN_LEFT) && rx > 8) rx -= 3;\n        if (key_down(BTN_RIGHT) && rx < 216) rx += 3;\n        if (presa) {\n            bx = rx + 13; by = RAQ_Y - 6;\n            if (key_pressed(BTN_A) || key_pressed(BTN_UP)) { presa = 0; vx = 2; vy = -2; }\n        } else {\n            /* movimento separado por eixo: facilita saber de que lado bateu */\n            bx += vx;\n            cx = bx + 3; cy = by + 3;              /* centro da bola */\n            if (bx < 8 || bx > 242) { vx = -vx; bx += vx; }\n            else if (acertou(vx > 0 ? bx + 6 : bx + 1, cy)) { vx = -vx; bx += vx; }\n            by += vy;\n            cx = bx + 3;\n            if (by < 23) { vy = -vy; by = 23; }\n            else if (acertou(cx, vy > 0 ? by + 6 : by + 1)) { vy = -vy; by += vy; }\n            /* raquete */\n            if (vy > 0 && by + 6 >= RAQ_Y && by + 6 <= RAQ_Y + 4 && bx + 6 >= rx && bx <= rx + 32) {\n                vy = -2;\n                cx = bx + 3 - rx;                  /* 0..32: onde bateu na raquete */\n                if (cx < 8) vx = -3;\n                else if (cx < 16) vx = -2;\n                else if (cx < 24) vx = 2;\n                else vx = 3;\n                sound_play(CH_PULSE2, 250, 10, 3);\n            }\n            if (by > 236) {                       /* perdeu a bola */\n                vidas--; hud();\n                sound_play(CH_TRIANGLE, 110, 15, 25);\n                if (vidas == 0) return 0;\n                presa = 1;\n                delay_frames(30);\n            }\n        }\n        if (restantes == 0) return 1;\n        desenhar();\n        wait_vblank();\n    }\n    return 0;\n}\n\nvoid tela(char* l1, char* l2) {\n    sprites_clear();\n    draw_text(9, 14, l1, PAL0);\n    draw_text(9, 17, l2, PAL0);\n    wait_vblank();\n    while (!key_pressed(BTN_START)) wait_vblank();\n}\n\nint main() {\n    graficos();\n    while (1) {\n        fase = 1; pontos = 0; vidas = 3;\n        montar_fase(); hud();\n        draw_text(11, 14, \"BREAKOUT\", PAL0);\n        draw_text(10, 17, \"APERTE START\", PAL0);\n        draw_text(4, 20, \"SETAS MOVEM, A LANCA\", PAL0);\n        while (!key_pressed(BTN_START)) wait_vblank();\n        while (1) {\n            montar_fase(); hud();\n            rx = 112; presa = 1;\n            if (!jogar()) break;\n            fase++;\n            sound_play(CH_PULSE1, 1047, 12, 20);\n        }\n        tela(\" FIM DE JOGO\", \"APERTE START\");\n    }\n    return 0;\n}\n","guia":"26-jogos-passo-a-passo:jogo-03"},{"caminho":"games/04-invasores.c","titulo":"Invasores","modo":"jogos","linguagem":"c","texto":"/* Título: Invasores\n * Modo: jogos\n * Nível: 3\n * Uma formação de 40 naves desce em direção ao planeta. Destrua todas\n * antes que cheguem ao chão. Disco bônus atravessa o topo de vez em quando.\n * Controles: ←/→ movem · A (X/Espaço) atira · START pausa.\n * Conceito-chave: a formação é desenhada no TILEMAP e se move com o SCROLL\n * de hardware (mover 40 naves custa só 2 escritas!). O placar fica parado\n * com split_set(). Coordenada da tela → coordenada do mapa: x_mapa = x - ox.\n * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.\n */\n#include <wakatta.h>\n\n#define COLS 8\n#define LINS 5\n#define COL0 4             /* coluna do tilemap da primeira nave */\n#define JOG_Y 208\n#define CHAO 27            /* linha do tilemap do chão */\n#define T_NAVE 128         /* 3 tipos x 2 metades: 128..133 */\n#define T_CHAO 134\n#define T_BOOM 135\n\nchar vivo[COLS * LINS];\nchar restam;\nchar topo;                 /* linha do tilemap da primeira fileira */\nint ox;                    /* deslocamento horizontal da formação (pixels) */\nchar dir;                  /* 1 = direita, 0 = esquerda */\nchar ritmo; char cont;\nint jx;                    /* jogador */\nint tx; int ty;            /* tiro do jogador (ty < 0: sem tiro) */\nint ex[3]; int ey[3];      /* tiros inimigos */\nint ux; char ux_ativo;     /* disco bônus */\nchar vidas;\nint pontos;\nchar onda;\nchar boom_c; char boom_l; char boom_t;   /* explosão a apagar */\n\nvoid graficos(void) {\n    video_mode(MODE_TILES | MODE_SPRITES);\n    palette_set(0, BLACK);\n    palette_set(1, WHITE); palette_set(2, YELLOW); palette_set(3, GRAY);       /* HUD */\n    palette_set(5, 0xE9); palette_set(6, 0xEC); palette_set(7, 0xE5);          /* naves tipo A */\n    palette_set(9, 0x89); palette_set(10, 0x8C); palette_set(11, 0x85);        /* tipo B */\n    palette_set(13, 0x59); palette_set(14, 0x5C); palette_set(15, 0x55);       /* tipo C / chão */\n    palette_set(17, 0x99); palette_set(18, WHITE); palette_set(19, 0x95);      /* jogador */\n    palette_set(21, RED); palette_set(22, YELLOW); palette_set(23, WHITE);     /* tiros, disco */\n    /* nave A: metade esquerda e direita (16 x 8) */\n    tile_from_text(128, \"00000111\" \"00011222\" \"00122122\" \"01222222\" \"11112111\" \"00110000\" \"01100000\" \"00000000\");\n    tile_from_text(129, \"11100000\" \"22211000\" \"22122100\" \"22222210\" \"11121111\" \"00001100\" \"00000110\" \"00000000\");\n    /* nave B */\n    tile_from_text(130, \"00100000\" \"00010001\" \"00111222\" \"01121211\" \"11122222\" \"10111111\" \"10100000\" \"00011000\");\n    tile_from_text(131, \"00000100\" \"10001000\" \"22211100\" \"11212110\" \"22222111\" \"11111101\" \"00000101\" \"00011000\");\n    /* nave C */\n    tile_from_text(132, \"00000011\" \"00001122\" \"00011212\" \"00011222\" \"00000110\" \"00001101\" \"00011000\" \"00000000\");\n    tile_from_text(133, \"11000000\" \"22110000\" \"21211000\" \"22211000\" \"01100000\" \"10110000\" \"00011000\" \"00000000\");\n    tile_from_text(T_CHAO, \"22222222\" \"11111111\" \"13131313\" \"31313131\" \"33333333\" \"33333333\" \"33333333\" \"33333333\");\n    tile_from_text(T_BOOM, \"10010010\" \"01000100\" \"00101000\" \"11000011\" \"00010100\" \"00100010\" \"01001001\" \"10000000\");\n    sprite_from_text(1, \"00000001\" \"00000012\" \"00000112\" \"01111222\" \"12222222\" \"12222222\" \"11111111\" \"00000000\");\n    sprite_from_text(2, \"10000000\" \"21000000\" \"21100000\" \"22211110\" \"22222221\" \"22222221\" \"11111111\" \"00000000\");\n    sprite_from_text(3, \"00011000\" \"00011000\" \"00011000\" \"00011000\" \"00011000\" \"00000000\" \"00000000\" \"00000000\");\n    sprite_from_text(4, \"00100000\" \"00010000\" \"00100000\" \"00010000\" \"00100000\" \"00010000\" \"00000000\" \"00000000\");\n    sprite_from_text(5, \"00000111\" \"00111222\" \"01212121\" \"11111111\" \"00110011\" \"00000000\" \"00000000\" \"00000000\");\n    sprite_from_text(6, \"11100000\" \"22211100\" \"12121210\" \"11111111\" \"11001100\" \"00000000\" \"00000000\" \"00000000\");\n}\n\nchar tipo_da_linha(char l) {\n    if (l == 0) return 2;\n    if (l < 3) return 1;\n    return 0;\n}\n\nvoid desenhar_nave(char c, char l, char linha_mapa) {\n    char t;\n    t = tipo_da_linha(l);\n    draw_tile(COL0 + c * 3, linha_mapa, T_NAVE + t * 2, t + 1);\n    draw_tile(COL0 + c * 3 + 1, linha_mapa, T_NAVE + t * 2 + 1, t + 1);\n}\n\nvoid apagar(char col, char lin) {\n    draw_tile(col, lin, ' ', PAL0);\n    draw_tile(col + 1, lin, ' ', PAL0);\n}\n\nvoid hud(void) {\n    draw_number(7, 0, pontos, 5, PAL0);\n    draw_number(19, 0, onda, 2, PAL0);\n    draw_number(29, 0, vidas, 1, PAL0);\n}\n\nvoid nova_onda(void) {\n    char c; char l; char i;\n    tilemap_fill(' ', PAL0);\n    draw_text(0, 0, \"PONTOS\", PAL0); draw_text(14, 0, \"ONDA\", PAL0); draw_text(23, 0, \"VIDAS\", PAL0);\n    for (i = 0; i < 64; i++) draw_tile(i, CHAO, T_CHAO, PAL3);   /* chão: padrão repetido, o scroll não aparece */\n    topo = 3 + onda; if (topo > 8) topo = 8;\n    for (l = 0; l < LINS; l++)\n        for (c = 0; c < COLS; c++) { vivo[l * COLS + c] = 1; desenhar_nave(c, l, topo + l * 2); }\n    restam = COLS * LINS;\n    ox = 0; dir = 1; cont = 0;\n    ty = -1; ex[0] = -1; ex[1] = -1; ex[2] = -1; ey[0] = 300; ey[1] = 300; ey[2] = 300;\n    ux_ativo = 0; boom_t = 0;\n    hud();\n}\n\n/* Desce a formação uma linha de tiles: desenha embaixo e apaga em cima. */\nvoid descer(void) {\n    char c; char l; char lin;\n    for (l = LINS; l > 0; l--)\n        for (c = 0; c < COLS; c++)\n            if (vivo[(l - 1) * COLS + c]) {\n                lin = topo + (l - 1) * 2;\n                desenhar_nave(c, l - 1, lin + 1);\n                apagar(COL0 + c * 3, lin);\n            }\n    topo++;\n}\n\n/* O tiro do jogador (em coordenadas de tela) acertou alguma nave? */\nchar acertar(int sx, int sy) {\n    int wx; char col; char lin; char c; char l;\n    wx = sx - ox;\n    if (wx < 0) return 0;\n    col = wx >> 3; lin = sy >> 3;\n    if (lin < topo || lin >= topo + LINS * 2) return 0;\n    if (((lin - topo) & 1) != 0) return 0;          /* linha vazia entre fileiras */\n    if (col < COL0) return 0;\n    c = (col - COL0) / 3;\n    if ((col - COL0) % 3 == 2 || c >= COLS) return 0;  /* espaço entre naves */\n    l = (lin - topo) >> 1;\n    if (!vivo[l * COLS + c]) return 0;\n    vivo[l * COLS + c] = 0;\n    restam--;\n    if (boom_t) apagar(boom_c, boom_l);\n    boom_c = COL0 + c * 3; boom_l = lin; boom_t = 8;\n    draw_tile(boom_c, lin, T_BOOM, PAL0); draw_tile(boom_c + 1, lin, T_BOOM, PAL0);\n    pontos += 10 * (tipo_da_linha(l) + 1);\n    hud();\n    sound_play(CH_NOISE, 1500, 12, 8);\n    return 1;\n}\n\nvoid inimigo_atira(void) {\n    char i; char c; char l;\n    for (i = 0; i < 3; i++) if (ey[i] > 240) break;\n    if (i == 3) return;\n    c = random_range(COLS);\n    for (l = LINS; l > 0; l--)\n        if (vivo[(l - 1) * COLS + c]) {\n            ex[i] = COL0 * 8 + c * 24 + 4 + ox;\n            ey[i] = (topo + (l - 1) * 2) * 8 + 8;\n            return;\n        }\n}\n\nchar jogar(void) {\n    char i;\n    while (1) {\n        if (key_pressed(BTN_START)) {\n            split_set(0); scroll_set(0, 0);\n            draw_text(13, 20, \"PAUSA\", PAL0);\n            wait_vblank();\n            while (!key_pressed(BTN_START)) wait_vblank();\n            draw_text(13, 20, \"     \", PAL0);\n            split_set(8);\n        }\n        /* jogador */\n        if (key_down(BTN_LEFT) && jx > 4) jx -= 2;\n        if (key_down(BTN_RIGHT) && jx < 236) jx += 2;\n        if (key_pressed(BTN_A) && ty < 0) { tx = jx + 4; ty = JOG_Y - 6; sound_play(CH_PULSE1, 900, 8, 4); sound_sweep(CH_PULSE1, 0xF0); }\n        if (ty >= 0) {\n            ty -= 5;\n            if (ty < 10) ty = -1;\n            else if (acertar(tx + 3, ty)) ty = -1;\n            else if (ux_ativo && collision_check(tx, ty, 8, 8, ux, 20, 16, 8)) {\n                ux_ativo = 0; ty = -1; pontos += 150; hud();\n                sound_play(CH_PULSE2, 1400, 14, 15);\n            }\n        }\n        /* formação: anda 1 pixel a cada \"ritmo\" quadros (mais rápida com menos naves) */\n        ritmo = restam / 5 + 1;\n        cont++;\n        if (cont >= ritmo) {\n            cont = 0;\n            if (dir) ox++; else ox--;\n            if (ox > 24 || ox < -24) {\n                dir = !dir;\n                descer();\n                sound_play(CH_TRIANGLE, 80 + topo * 4, 12, 6);\n                if (topo + LINS * 2 - 1 >= 25) return 0;     /* chegaram ao chão */\n            }\n            scroll_set((512 - ox) & 511, 0);\n        }\n        if (boom_t) { boom_t--; if (boom_t == 0) apagar(boom_c, boom_l); }\n        /* tiros inimigos */\n        if ((random() & 63) < onda + 1) inimigo_atira();\n        for (i = 0; i < 3; i++) {\n            if (ey[i] <= 240) {\n                ey[i] += 3;\n                if (collision_check(ex[i], ey[i], 4, 6, jx + 2, JOG_Y + 2, 12, 6)) {\n                    ey[i] = 300;\n                    vidas--; hud();\n                    sound_play(CH_NOISE, 300, 15, 30);\n                    sprite_hide(0); sprite_hide(1);\n                    delay_frames(45);\n                    if (vidas == 0) return 0;\n                }\n            }\n            sprite_set(4 + i, ex[i], ey[i], 4, 1);\n        }\n        /* disco bônus */\n        if (!ux_ativo && random_range(600) == 0) { ux_ativo = 1; ux = 0; }\n        if (ux_ativo) { ux += 2; if (ux > 240) ux_ativo = 0; }\n        if (ux_ativo) { sprite_set(7, ux, 20, 5, 1); sprite_set(8, ux + 8, 20, 6, 1); }\n        else { sprite_hide(7); sprite_hide(8); }\n        sprite_set(0, jx, JOG_Y, 1, 0);\n        sprite_set(1, jx + 8, JOG_Y, 2, 0);\n        sprite_set(2, tx, ty, 3, 1);\n        if (restam == 0) return 1;\n        wait_vblank();\n    }\n    return 0;\n}\n\nint main() {\n    graficos();\n    while (1) {\n        sprites_clear(); split_set(0); scroll_set(0, 0);\n        tilemap_fill(' ', PAL0);\n        draw_text(11, 6, \"INVASORES\", PAL0);\n        draw_tile(10, 10, 132, PAL3); draw_tile(11, 10, 133, PAL3); draw_text(13, 10, \"= 30\", PAL0);\n        draw_tile(10, 12, 130, PAL2); draw_tile(11, 12, 131, PAL2); draw_text(13, 12, \"= 20\", PAL0);\n        draw_tile(10, 14, 128, PAL1); draw_tile(11, 14, 129, PAL1); draw_text(13, 14, \"= 10\", PAL0);\n        draw_text(10, 19, \"APERTE START\", PAL0);\n        draw_text(3, 22, \"SETAS MOVEM, A ATIRA\", PAL0);\n        wait_vblank();\n        while (!key_pressed(BTN_START)) wait_vblank();\n        onda = 1; vidas = 3; pontos = 0; jx = 120;\n        while (1) {\n            nova_onda();\n            split_set(8);                    /* linha 0 (placar) não rola */\n            if (!jogar()) break;\n            onda++;\n            sound_play(CH_PULSE2, 1047, 12, 30);\n        }\n        split_set(0); scroll_set(0, 0); sprites_clear();\n        sound_play(CH_TRIANGLE, 100, 15, 50);\n        draw_text(11, 16, \"FIM DE JOGO\", PAL0);\n        draw_text(10, 18, \"APERTE START\", PAL0);\n        delay_frames(30);\n        while (!key_pressed(BTN_START)) wait_vblank();\n    }\n    return 0;\n}\n","guia":"26-jogos-passo-a-passo:jogo-04"},{"caminho":"games/05-labirinto.c","titulo":"Labirinto","modo":"jogos","linguagem":"c","texto":"/* Título: Labirinto\n * Modo: jogos\n * Nível: 2\n * Um labirinto novo a cada fase, gerado pelo algoritmo de busca em\n * profundidade (backtracking) com uma PILHA explícita. Pegue a chave e\n * chegue à porta antes do tempo acabar.\n * Controles: setas movem · START começa e pausa.\n * Conceitos: pilha, geração procedural, mapa em vetor, tiles, sprites.\n * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.\n */\n#include <wakatta.h>\n\n#define CW 15              /* células na horizontal */\n#define CH 13              /* células na vertical   */\n#define MW 31              /* mapa em tiles: 2*CW+1 */\n#define MH 27              /* 2*CH+1 */\n#define OY 2               /* linha do tilemap onde o mapa começa */\n#define T_PAREDE 128\n#define T_CHAO 129\n#define T_CHAVE 130\n#define T_PORTA 131\n\nchar mapa[MW * MH];        /* 1 = parede, 0 = livre */\nchar pilha[CW * CH];       /* índices de células (pilha do algoritmo) */\nchar px; char py;          /* jogador, em tiles */\nchar tem_chave;\nint tempo;\nchar fase;\nint pontos;\n\nvoid graficos(void) {\n    video_mode(MODE_TILES | MODE_SPRITES);\n    palette_set(0, 0x02);\n    palette_set(1, 0xC5); palette_set(2, 0xC9); palette_set(3, 0xC2);    /* parede */\n    palette_set(5, 0x03); palette_set(6, 0x05); palette_set(7, 0x02);    /* chão */\n    palette_set(9, YELLOW); palette_set(10, AMBER); palette_set(11, WHITE);\n    palette_set(13, WHITE); palette_set(14, YELLOW); palette_set(15, RED);\n    palette_set(17, 0x2B); palette_set(18, 0xF7); palette_set(19, BLACK); /* jogador */\n    tile_from_text(T_PAREDE,\n        \"11111112\" \"12222213\" \"12222213\" \"12222213\"\n        \"12222213\" \"12222213\" \"11111113\" \"23333333\");\n    tile_from_text(T_CHAO,\n        \"11111111\" \"11111111\" \"11121111\" \"11111111\"\n        \"11111111\" \"11111211\" \"11111111\" \"11111111\");\n    tile_from_text(T_CHAVE,\n        \"00000000\" \"01100000\" \"10010000\" \"10011111\"\n        \"10010101\" \"01100101\" \"00000000\" \"00000000\");\n    tile_from_text(T_PORTA,\n        \"00222200\" \"02111120\" \"21111112\" \"21111112\"\n        \"21111332\" \"21111112\" \"21111112\" \"22222222\");\n    sprite_from_text(1,\n        \"00111100\" \"01111110\" \"01313110\" \"01111110\"\n        \"00222200\" \"02222220\" \"02222220\" \"00200200\");\n}\n\n/* Gera o labirinto: começa com tudo parede e \"cava\" caminhos. */\nvoid gerar(void) {\n    int topo; int i;\n    char c; char x; char y; char viz[4]; char nv; char escolha;\n    for (i = 0; i < MW * MH; i++) mapa[i] = 1;\n    for (i = 0; i < CW * CH; i++) pilha[i] = 0;\n    /* pilha[] também serve de marca \"visitada\" via mapa da célula aberta */\n    topo = 0; pilha[0] = 0;\n    mapa[1 * MW + 1] = 0;\n    while (topo >= 0) {\n        c = pilha[topo];\n        x = c % CW; y = c / CW;\n        nv = 0;                                  /* vizinhos ainda não visitados */\n        if (x > 0      && mapa[(2 * y + 1) * MW + 2 * x - 1]) viz[nv++] = c - 1;\n        if (x < CW - 1 && mapa[(2 * y + 1) * MW + 2 * x + 3]) viz[nv++] = c + 1;\n        if (y > 0      && mapa[(2 * y - 1) * MW + 2 * x + 1]) viz[nv++] = c - CW;\n        if (y < CH - 1 && mapa[(2 * y + 3) * MW + 2 * x + 1]) viz[nv++] = c + CW;\n        if (nv == 0) { topo--; continue; }       /* beco sem saída: desempilha */\n        escolha = viz[random_range(nv)];\n        /* abre a parede entre as duas células e a nova célula */\n        mapa[(y + escolha / CW + 1) * MW + x + escolha % CW + 1] = 0;\n        mapa[(2 * (escolha / CW) + 1) * MW + 2 * (escolha % CW) + 1] = 0;\n        topo++;\n        pilha[topo] = escolha;                   /* empilha */\n    }\n}\n\nvoid desenhar_mapa(void) {\n    char x; char y; int i;\n    i = 0;\n    for (y = 0; y < MH; y++)\n        for (x = 0; x < MW; x++) {\n            if (mapa[i]) draw_tile(x, y + OY, T_PAREDE, PAL0);\n            else draw_tile(x, y + OY, T_CHAO, PAL1);\n            i++;\n        }\n}\n\nvoid hud(void) {\n    draw_number(5, 0, fase, 2, PAL2);\n    draw_number(15, 0, tempo / 60, 2, PAL2);\n    draw_number(26, 0, pontos, 5, PAL2);\n}\n\nchar jogar(void) {\n    char nx; char ny; char t; char passo;\n    int alvo_x; int alvo_y; int sx; int sy;\n    tilemap_fill(' ', PAL0);\n    draw_text(0, 0, \"FASE\", PAL2); draw_text(9, 0, \"TEMPO\", PAL2); draw_text(19, 0, \"PONTOS\", PAL2);\n    draw_text(8, 14, \"GERANDO...\", PAL2);\n    gerar();\n    desenhar_mapa();\n    draw_tile(MW - 2, OY + 1, T_CHAVE, PAL2);           /* chave no canto superior direito */\n    draw_tile(MW - 2, OY + MH - 2, T_PORTA, PAL3);      /* porta no canto inferior direito */\n    px = 1; py = 1; tem_chave = 0;\n    tempo = 60 * (40 - fase * 2); if (tempo < 60 * 15) tempo = 60 * 15;\n    sx = 8; sy = (OY + 1) * 8; passo = 0;\n    hud();\n    while (1) {\n        if (key_pressed(BTN_START)) {\n            draw_text(13, 1, \"PAUSA\", PAL2);\n            wait_vblank();\n            while (!key_pressed(BTN_START)) wait_vblank();\n            draw_text(13, 1, \"     \", PAL2);\n        }\n        alvo_x = px * 8; alvo_y = (py + OY) * 8;\n        if (sx == alvo_x && sy == alvo_y) {             /* parado num tile: aceita comando */\n            nx = px; ny = py;\n            if (key_down(BTN_LEFT)) nx--;\n            else if (key_down(BTN_RIGHT)) nx++;\n            else if (key_down(BTN_UP)) ny--;\n            else if (key_down(BTN_DOWN)) ny++;\n            if (!mapa[ny * MW + nx]) { px = nx; py = ny; }\n            t = vram_read(0x2000 + ((py + OY) << 6) + px);\n            if (t == T_CHAVE) {\n                tem_chave = 1; draw_tile(px, py + OY, T_CHAO, PAL1);\n                draw_tile(31, 0, T_CHAVE, PAL2);   /* mostra a chave no placar */\n                sound_play(CH_PULSE1, 1200, 12, 8);\n            }\n            if (t == T_PORTA && tem_chave) {\n                pontos += tempo / 6;\n                return 1;\n            }\n        }\n        /* anda 2 pixels por quadro até o tile de destino (movimento suave) */\n        if (sx < px * 8) sx += 2; if (sx > px * 8) sx -= 2;\n        if (sy < (py + OY) * 8) sy += 2; if (sy > (py + OY) * 8) sy -= 2;\n        sprite_set(0, sx, sy, 1, 0);\n        tempo--;\n        if ((tempo & 63) == 0) hud();\n        if (tempo == 0) return 0;\n        wait_vblank();\n    }\n    return 0;\n}\n\nint main() {\n    graficos();\n    while (1) {\n        sprites_clear();\n        tilemap_fill(' ', PAL0);\n        draw_text(11, 8, \"LABIRINTO\", PAL2);\n        draw_text(5, 12, \"PEGUE A CHAVE   E VA\", PAL2);\n        draw_tile(19, 12, T_CHAVE, PAL2);\n        draw_text(5, 14, \"ATE A PORTA\", PAL2);\n        draw_tile(17, 14, T_PORTA, PAL3);\n        draw_text(10, 18, \"APERTE START\", PAL2);\n        wait_vblank();\n        while (!key_pressed(BTN_START)) wait_vblank();\n        fase = 1; pontos = 0;\n        while (jogar()) {\n            sound_play(CH_PULSE2, 784, 12, 20);\n            fase++;\n        }\n        sprites_clear();\n        sound_play(CH_TRIANGLE, 110, 15, 40);\n        draw_text(10, 14, \" TEMPO ESGOTADO \", PAL2);\n        draw_text(10, 16, \"  APERTE START  \", PAL2);\n        delay_frames(30);\n        while (!key_pressed(BTN_START)) wait_vblank();\n    }\n    return 0;\n}\n","guia":"26-jogos-passo-a-passo:jogo-05"},{"caminho":"games/06-shooter.c","titulo":"Shooter vertical","modo":"jogos","linguagem":"c","texto":"/* Título: Shooter vertical\n * Modo: jogos\n * Nível: 3\n * Pilote a nave por um campo de estrelas que rola sem parar e destrua as\n * ondas inimigas. Pegue as cápsulas para ganhar tiro duplo.\n * Controles: setas movem · A (X/Espaço) atira · START pausa.\n * Conceitos: scroll vertical contínuo (o tilemap tem 480 linhas e \"dá a\n * volta\"), \"pool\" de objetos em vetores, movimento por tabela de seno.\n * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.\n */\n#include <wakatta.h>\n\n#define MAX_TIROS 6\n#define MAX_INIM 8\n\nint nx; int ny;                                  /* nave do jogador */\nint tx[MAX_TIROS]; int ty[MAX_TIROS];            /* tiros (ty < 0 = livre) */\nint ix[MAX_INIM]; int iy[MAX_INIM];              /* inimigos */\nchar ivivo[MAX_INIM]; char itipo[MAX_INIM]; char ifase[MAX_INIM]; int ibase[MAX_INIM];\nint cx; int cy; char capsula;                    /* power-up */\nchar duplo;\nint rolagem;\nchar vidas; int pontos; char invencivel;\nchar recarga;\nchar onda_cont;\n\n/* deslocamento lateral em zigue-zague (tabela pré-calculada, 32 passos) */\nconst char SENO[32] = {16, 19, 22, 25, 27, 29, 31, 32, 32, 32, 31, 29, 27, 25, 22, 19,\n                       16, 13, 10, 7, 5, 3, 1, 0, 0, 0, 1, 3, 5, 7, 10, 13};\n\nvoid graficos(void) {\n    int i;\n    video_mode(MODE_TILES | MODE_SPRITES);\n    palette_set(0, 0xB0);\n    palette_set(1, WHITE); palette_set(2, 0xB8); palette_set(3, 0xB4);         /* estrelas / HUD */\n    palette_set(17, 0x0D); palette_set(18, 0x9A); palette_set(19, 0x27);       /* jogador */\n    palette_set(21, YELLOW); palette_set(22, WHITE); palette_set(23, ORANGE);  /* tiros */\n    palette_set(25, 0xE8); palette_set(26, 0xEC); palette_set(27, 0x5A);       /* inimigo A */\n    palette_set(29, 0x38); palette_set(30, 0x3C); palette_set(31, RED);        /* inimigo B */\n    tile_from_text(128, \"00000000\" \"00000000\" \"00000000\" \"00010000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\");\n    tile_from_text(129, \"00000000\" \"00000000\" \"00020000\" \"00212000\" \"00020000\" \"00000000\" \"00000000\" \"00000000\");\n    tile_from_text(130, \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000300\" \"00000000\" \"00000000\");\n    sprite_from_text(1, \"00000001\" \"00000012\" \"00000112\" \"00001122\" \"01011222\" \"11212212\" \"11222211\" \"33300333\");\n    sprite_from_text(2, \"10000000\" \"21000000\" \"21100000\" \"22110000\" \"22211010\" \"21221211\" \"11222211\" \"33300333\");\n    sprite_from_text(3, \"00011000\" \"00122100\" \"00122100\" \"00011000\" \"00011000\" \"00011000\" \"00000000\" \"00000000\");\n    sprite_from_text(4, \"01100110\" \"12211221\" \"12233221\" \"01222210\" \"00122100\" \"00011000\" \"00000000\" \"00000000\");\n    sprite_from_text(5, \"00111100\" \"01222210\" \"12233221\" \"12233221\" \"01222210\" \"01111110\" \"10011001\" \"10000001\");\n    sprite_from_text(6, \"00111100\" \"01122110\" \"11211211\" \"12222221\" \"12222221\" \"11211211\" \"01122110\" \"00111100\");\n    sprite_from_text(7, \"10000001\" \"01000010\" \"00100100\" \"00011000\" \"00011000\" \"00100100\" \"01000010\" \"10000001\");\n    /* céu estrelado: 64 x 60 tiles, estrelas espalhadas */\n    tilemap_fill(' ', PAL0);\n    for (i = 0; i < 260; i++) draw_tile(random_range(32), 1 + random_range(59), 128 + random_range(3), PAL0);\n}\n\nvoid hud(void) {\n    draw_number(7, 0, pontos, 5, PAL0);\n    draw_number(30, 0, vidas, 1, PAL0);\n}\n\nvoid nova_onda(void) {\n    char i; char tipo;\n    tipo = random_range(2);\n    for (i = 0; i < MAX_INIM; i++) {\n        ivivo[i] = 1; itipo[i] = tipo;\n        ibase[i] = 16 + random_range(190);\n        ix[i] = ibase[i];\n        iy[i] = -16 - i * 20;                    /* entram em fila */\n        ifase[i] = i * 4;\n    }\n    onda_cont++;\n}\n\nvoid atirar(void) {\n    char i; char n;\n    n = 0;\n    for (i = 0; i < MAX_TIROS && n < 1 + duplo; i++) {\n        if (ty[i] < 0) {\n            tx[i] = duplo ? nx + (n ? 10 : -2) : nx + 4;\n            ty[i] = ny - 6;\n            n++;\n        }\n    }\n    if (n) sound_play(CH_PULSE1, 1300, 6, 3);\n}\n\nchar jogar(void) {\n    char i; char j; char vivos;\n    nx = 120; ny = 200; vidas = 3; pontos = 0; duplo = 0; capsula = 0; invencivel = 60;\n    for (i = 0; i < MAX_TIROS; i++) ty[i] = -1;\n    onda_cont = 0;\n    nova_onda();\n    draw_text(0, 0, \"PONTOS\", PAL0); draw_text(24, 0, \"VIDAS\", PAL0);\n    hud();\n    split_set(8);\n    while (1) {\n        if (key_pressed(BTN_START)) {\n            draw_text(13, 1, \"PAUSA\", PAL0);\n            wait_vblank();\n            while (!key_pressed(BTN_START)) wait_vblank();\n            draw_text(13, 1, \"     \", PAL0);\n        }\n        /* rolagem: o tilemap tem 480 linhas; ao chegar a 0 volta a 479 */\n        rolagem--; if (rolagem < 0) rolagem = 479;\n        scroll_set(0, rolagem);\n        /* jogador */\n        if (key_down(BTN_LEFT) && nx > 2) nx -= 2;\n        if (key_down(BTN_RIGHT) && nx < 238) nx += 2;\n        if (key_down(BTN_UP) && ny > 24) ny -= 2;\n        if (key_down(BTN_DOWN) && ny < 224) ny += 2;\n        if (recarga) recarga--;\n        if (key_down(BTN_A) && recarga == 0) { atirar(); recarga = 8; }\n        /* tiros */\n        for (i = 0; i < MAX_TIROS; i++) {\n            if (ty[i] >= 0) { ty[i] -= 6; if (ty[i] < 8) ty[i] = -1; }\n            sprite_set(2 + i, tx[i], ty[i], 3, 1);\n        }\n        /* inimigos */\n        vivos = 0;\n        for (i = 0; i < MAX_INIM; i++) {\n            if (!ivivo[i]) { sprite_hide(10 + i); continue; }\n            vivos++;\n            iy[i] += 1 + itipo[i];\n            ifase[i]++;\n            ix[i] = ibase[i] + SENO[(ifase[i] >> 1) & 31] - 16;\n            if (iy[i] > 240) { iy[i] = -16; ibase[i] = 16 + random_range(190); }\n            for (j = 0; j < MAX_TIROS; j++) {\n                if (ty[j] >= 0 && collision_check(tx[j] + 3, ty[j], 2, 6, ix[i], iy[i], 8, 8)) {\n                    ivivo[i] = 0; ty[j] = -1;\n                    pontos += 10 + itipo[i] * 10; hud();\n                    sound_play(CH_NOISE, 1800, 12, 8);\n                    if (!capsula && random_range(8) == 0) { capsula = 1; cx = ix[i]; cy = iy[i]; }\n                }\n            }\n            if (ivivo[i] && !invencivel && collision_check(nx + 3, ny + 2, 10, 5, ix[i], iy[i], 8, 8)) {\n                ivivo[i] = 0;\n                vidas--; hud(); duplo = 0;\n                sound_play(CH_NOISE, 200, 15, 40);\n                if (vidas == 0) return 0;\n                invencivel = 90;\n            }\n            if (iy[i] < 8) sprite_hide(10 + i);           /* não cobre o placar */\n            else sprite_set(10 + i, ix[i], iy[i], 4 + itipo[i], 2 + itipo[i]);\n        }\n        if (vivos == 0) nova_onda();\n        /* cápsula de tiro duplo */\n        if (capsula) {\n            cy++;\n            if (cy > 240) capsula = 0;\n            if (collision_check(nx, ny, 16, 8, cx, cy, 8, 8)) { capsula = 0; duplo = 1; sound_play(CH_PULSE2, 1568, 12, 12); }\n            sprite_set(20, cx, cy, 6, 1);\n        } else sprite_hide(20);\n        /* jogador pisca enquanto invencível */\n        if (invencivel) invencivel--;\n        if (invencivel & 4) { sprite_hide(0); sprite_hide(1); }\n        else { sprite_set(0, nx, ny, 1, 0); sprite_set(1, nx + 8, ny, 2, 0); }\n        wait_vblank();\n    }\n    return 0;\n}\n\nint main() {\n    graficos();\n    while (1) {\n        sprites_clear(); split_set(0); scroll_set(0, 0);\n        draw_text(7, 8, \"SHOOTER VERTICAL\", PAL0);\n        draw_text(10, 14, \"APERTE START\", PAL0);\n        draw_text(4, 18, \"SETAS MOVEM  A ATIRA\", PAL0);\n        draw_text(4, 20, \"PEGUE    : TIRO DUPLO\", PAL0);\n        sprite_set(20, 80, 160, 6, 1);          /* mostra a cápsula */\n        wait_vblank();\n        while (!key_pressed(BTN_START)) wait_vblank();\n        draw_text(7, 8, \"                \", PAL0);\n        draw_text(10, 14, \"            \", PAL0);\n        draw_text(4, 18, \"                    \", PAL0);\n        draw_text(4, 20, \"                     \", PAL0);\n        jogar();\n        split_set(0); scroll_set(0, 0); sprites_clear();\n        draw_text(11, 12, \"FIM DE JOGO\", PAL0);\n        draw_text(10, 15, \"APERTE START\", PAL0);\n        sound_play(CH_TRIANGLE, 98, 15, 50);\n        delay_frames(30);\n        while (!key_pressed(BTN_START)) wait_vblank();\n        draw_text(11, 12, \"           \", PAL0);\n        draw_text(10, 15, \"            \", PAL0);\n    }\n    return 0;\n}\n","guia":"26-jogos-passo-a-passo:jogo-06"},{"caminho":"games/07-nave.c","titulo":"Nave na caverna","modo":"jogos","linguagem":"c","texto":"/* Título: Nave na caverna\n * Modo: jogos\n * Nível: 3\n * A nave voa por uma caverna sem fim. Segure A para acelerar o motor e\n * subir; solte para cair. Pegue os cristais e não encoste nas paredes.\n * Controles: A (X/Espaço) ou ↑ sobe · START começa e pausa.\n * Conceitos: scroll horizontal contínuo, tilemap como BUFFER CIRCULAR\n * (64 colunas: a coluna que sai pela esquerda é redesenhada à direita),\n * física com velocidade em \"subpixels\" (posição × 16), colisão lendo a VRAM.\n * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.\n */\n#include <wakatta.h>\n\n#define T_ROCHA 128\n#define T_BORDA_C 129      /* borda de cima da rocha (teto) */\n#define T_BORDA_B 130      /* borda de baixo (chão) */\n#define T_CRISTAL 131\n#define NAVE_X 48\n\nint camera;                /* pixels percorridos */\nchar proxima_col;          /* próxima coluna do tilemap a gerar (0..63) */\nchar teto; char chao;      /* linhas (tiles) da caverna na coluna atual */\nchar largura;\nint y16;  int vy;          /* posição vertical × 16 e velocidade (subpixels) */\nunsigned int distancia;\nint pontos;\nint recorde;\n\nvoid graficos(void) {\n    video_mode(MODE_TILES | MODE_SPRITES);\n    palette_set(0, 0x01);\n    palette_set(1, 0x24); palette_set(2, 0x27); palette_set(3, 0x21);          /* rocha */\n    palette_set(5, WHITE); palette_set(6, YELLOW); palette_set(7, GRAY);        /* HUD */\n    palette_set(9, 0xA9); palette_set(10, 0xAD); palette_set(11, 0xA5);        /* cristal */\n    palette_set(17, 0x0D); palette_set(18, 0xC9); palette_set(19, 0x29);       /* nave */\n    tile_from_text(T_ROCHA, \"11111111\" \"11131111\" \"11111111\" \"13111113\" \"11111111\" \"11111311\" \"11311111\" \"11111111\");\n    tile_from_text(T_BORDA_C, \"11111111\" \"11131111\" \"11111111\" \"31113111\" \"22122212\" \"02200220\" \"00000000\" \"00000000\");\n    tile_from_text(T_BORDA_B, \"00000000\" \"00000000\" \"00220000\" \"02122022\" \"21112211\" \"11111111\" \"13111311\" \"11111111\");\n    tile_from_text(T_CRISTAL, \"00011000\" \"00122100\" \"01223210\" \"12233221\" \"12233221\" \"01222210\" \"00122100\" \"00011000\");\n    sprite_from_text(1, \"00000000\" \"11000000\" \"12211100\" \"12222211\" \"11222222\" \"33111111\" \"03300000\" \"00000000\");\n    sprite_from_text(2, \"00000000\" \"00000000\" \"00000000\" \"11110000\" \"22221110\" \"11111100\" \"00000000\" \"00000000\");\n    sprite_from_text(3, \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"03300000\" \"30000000\" \"00000000\" \"00000000\");\n}\n\n/* Gera uma coluna inteira da caverna (linhas 2..29) na coluna c do tilemap. */\nvoid gerar_coluna(char c) {\n    char l; char t;\n    /* passeio aleatório do teto, com largura que diminui aos poucos */\n    t = random_range(3);\n    if (t == 0 && teto > 3) teto--;\n    if (t == 2 && teto + largura < 28) teto++;\n    chao = teto + largura;\n    for (l = 2; l < 30; l++) {\n        if (l < teto) draw_tile(c, l, T_ROCHA, PAL0);\n        else if (l == teto) draw_tile(c, l, T_BORDA_C, PAL0);\n        else if (l == chao) draw_tile(c, l, T_BORDA_B, PAL0);\n        else if (l > chao) draw_tile(c, l, T_ROCHA, PAL0);\n        else draw_tile(c, l, ' ', PAL0);\n    }\n    if (random_range(12) == 0) draw_tile(c, teto + 1 + random_range(largura - 1), T_CRISTAL, PAL2);\n}\n\nchar tile_na_tela(int sx, int sy) {\n    int wx;\n    wx = (sx + camera) & 511;                     /* tela → mundo (o mapa tem 512 px) */\n    return vram_read(0x2000 + ((sy >> 3) << 6) + (wx >> 3));\n}\n\nvoid hud(void) {\n    draw_number(10, 0, distancia, 5, PAL1);\n    draw_number(26, 0, pontos, 5, PAL1);\n}\n\nchar jogar(void) {\n    char i; char t; int sy; char vel;\n    tilemap_fill(' ', PAL0);\n    draw_text(0, 0, \"DISTANCIA\", PAL1); draw_text(19, 0, \"PONTOS\", PAL1);\n    teto = 6; largura = 18;\n    for (i = 0; i < 40; i++) gerar_coluna(i);\n    proxima_col = 40;\n    camera = 0; distancia = 0; pontos = 0;\n    y16 = 120 * 16; vy = 0; vel = 1;\n    split_set(16);\n    hud();\n    while (1) {\n        if (key_pressed(BTN_START)) {\n            draw_text(13, 1, \"PAUSA\", PAL1);\n            wait_vblank();\n            while (!key_pressed(BTN_START)) wait_vblank();\n            draw_text(13, 1, \"     \", PAL1);\n        }\n        /* física: gravidade puxa, motor empurra; velocidade limitada */\n        if (key_down(BTN_A) || key_down(BTN_UP)) { vy -= 3; sound_play(CH_NOISE, 90, 3, 2); }\n        else vy += 2;\n        if (vy > 32) vy = 32;\n        if (vy < -32) vy = -32;\n        y16 += vy;\n        sy = y16 >> 4;\n        /* avança a câmera; a cada 8 px uma coluna nova entra pela direita */\n        camera += vel;\n        if ((camera & 7) < vel) {\n            gerar_coluna(proxima_col);\n            proxima_col = (proxima_col + 1) & 63;\n            distancia++;\n            if ((distancia & 127) == 0 && largura > 9) largura--;     /* aperta a caverna */\n            if ((distancia & 7) == 0) hud();\n        }\n        if (distancia > 600) vel = 2;\n        scroll_set(camera & 511, 0);\n        /* colisão: 3 pontos da nave */\n        t = tile_na_tela(NAVE_X + 14, sy + 4);\n        if (t == T_CRISTAL) {\n            pontos += 50; hud();\n            sound_play(CH_PULSE1, 1760, 12, 6);\n            draw_tile(((NAVE_X + 14 + camera) & 511) >> 3, (sy + 4) >> 3, ' ', PAL0);\n        } else if (t != ' ' && t != 0) return 0;\n        t = tile_na_tela(NAVE_X + 2, sy + 2);\n        if (t == T_ROCHA || t == T_BORDA_C || t == T_BORDA_B) return 0;\n        t = tile_na_tela(NAVE_X + 2, sy + 6);\n        if (t == T_ROCHA || t == T_BORDA_C || t == T_BORDA_B) return 0;\n        if (sy < 16 || sy > 232) return 0;\n        sprite_set(0, NAVE_X, sy, 1, 0);\n        sprite_set(1, NAVE_X + 8, sy, 2, 0);\n        if (key_down(BTN_A) || key_down(BTN_UP)) sprite_set(2, NAVE_X - 8 + (timer() & 1), sy, 3, 0);\n        else sprite_hide(2);\n        wait_vblank();\n    }\n    return 0;\n}\n\nint main() {\n    graficos();\n    recorde = 0;\n    while (1) {\n        sprites_clear(); split_set(0); scroll_set(0, 0);\n        tilemap_fill(' ', PAL0);\n        draw_text(8, 8, \"NAVE NA CAVERNA\", PAL1);\n        draw_text(4, 13, \"SEGURE A OU CIMA: SOBE\", PAL1);\n        draw_text(4, 15, \"SOLTE: A NAVE CAI\", PAL1);\n        draw_text(4, 17, \"PEGUE OS CRISTAIS\", PAL1);\n        draw_tile(22, 17, T_CRISTAL, PAL2);\n        draw_text(10, 21, \"APERTE START\", PAL1);\n        draw_text(10, 25, \"RECORDE\", PAL1); draw_number(18, 25, recorde, 5, PAL1);\n        wait_vblank();\n        while (!key_pressed(BTN_START)) wait_vblank();\n        jogar();\n        sound_play(CH_NOISE, 150, 15, 40);\n        sound_play(CH_TRIANGLE, 90, 15, 40);\n        sprite_hide(0); sprite_hide(1); sprite_hide(2);\n        if (distancia + pontos > recorde) recorde = distancia + pontos;\n        delay_frames(60);\n    }\n    return 0;\n}\n","guia":"26-jogos-passo-a-passo:jogo-07"},{"caminho":"games/08-plataforma.c","titulo":"Plataforma","modo":"jogos","linguagem":"c","texto":"/* Título: Plataforma\n * Modo: jogos\n * Nível: 3\n * Pegue todas as moedas da tela; então a porta se abre. Cuidado com os\n * espinhos e com os besouros. Duas fases.\n * Controles: ←/→ andam · A (X/Espaço) pula · START pausa.\n * Conceitos: gravidade e pulo com velocidade em subpixels (× 16), colisão\n * do personagem com o mapa (cantos da caixa), mapa da fase como texto,\n * inimigos com \"inteligência\" simples (viram na borda da plataforma).\n * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.\n */\n#include <wakatta.h>\n\n#define L 32               /* colunas do mapa */\n#define T_BLOCO 128\n#define T_PLAT 129\n#define T_MOEDA 130\n#define T_PORTA 131\n#define T_ESPINHO 132\n#define T_PORTA_F 133\n#define GRAVIDADE 3\n#define PULO -58\n\n/* '#' bloco · '=' plataforma · 'o' moeda · 'D' porta · '^' espinho · 'P' início · 'B' besouro */\nconst char FASE1[] =\n    \"################################\"\n    \"#..............................#\"\n    \"#..............................#\"\n    \"#..o.......................o...#\"\n    \"#=====..................=====..#\"\n    \"#..............o...............#\"\n    \"#...........=======............#\"\n    \"#..............................#\"\n    \"#....o.................o.......#\"\n    \"#..=====.............=====.....#\"\n    \"#..............................#\"\n    \"#.........o.......o............#\"\n    \"#.......==============.........#\"\n    \"#..............................#\"\n    \"#..............................#\"\n    \"#..o.....................o.....#\"\n    \"#=====...B...........B..=====..#\"\n    \"#.....=================........#\"\n    \"#..............................#\"\n    \"#..............................#\"\n    \"#.D..............o.............#\"\n    \"#####.........=======..........#\"\n    \"#..............................#\"\n    \"#..............................#\"\n    \"#P.........B.........o.........#\"\n    \"##########^^^^^^^#######^^^#####\"\n    \"################################\";\nconst char FASE2[] =\n    \"################################\"\n    \"#..............................#\"\n    \"#.............o................#\"\n    \"#............===...............#\"\n    \"#..o.....................o..D..#\"\n    \"#====..........B......=========#\"\n    \"#.......=================......#\"\n    \"#..............................#\"\n    \"#..........o.......o...........#\"\n    \"#..==..==========^====....==...#\"\n    \"#..............................#\"\n    \"#.o..........................o.#\"\n    \"#===.......B........B.......===#\"\n    \"#......====================....#\"\n    \"#..............................#\"\n    \"#..............o...............#\"\n    \"#.....o.....=======.....o......#\"\n    \"#....===...............===.....#\"\n    \"#..............................#\"\n    \"#..........B......B............#\"\n    \"#.......==================.....#\"\n    \"#..o...........................#\"\n    \"#=====.........o...........o...#\"\n    \"#..........=======......=====..#\"\n    \"#P.............................#\"\n    \"####^^^^#######^^^^^#######^^^##\"\n    \"################################\";\n\n#define LINHAS 27\n#define OY 3               /* a fase começa na linha 3 do tilemap */\n#define MAXB 4\n\nchar mapa[L * LINHAS];\nint px; int py16; int pvy; char no_chao; char olhando; char passo;\nint bx[MAXB]; int by[MAXB]; char bdir[MAXB]; char nb;\nchar moedas; char vidas; int pontos; char fase;\nint inicio_x; int inicio_y;\nchar porta_c; char porta_l;\n\nvoid graficos(void) {\n    video_mode(MODE_TILES | MODE_SPRITES);\n    palette_set(0, 0xA4);\n    palette_set(1, 0x25); palette_set(2, 0x28); palette_set(3, 0x22);       /* blocos */\n    palette_set(5, 0x75); palette_set(6, 0x79); palette_set(7, 0x24);       /* plataformas */\n    palette_set(9, YELLOW); palette_set(10, 0x4D); palette_set(11, AMBER);  /* moeda */\n    palette_set(13, WHITE); palette_set(14, GRAY); palette_set(15, 0x24);   /* HUD, espinho, porta */\n    palette_set(17, 0x17); palette_set(18, 0x2C); palette_set(19, 0xB3);    /* jogador: boné/camisa, pele, calça */\n    palette_set(21, 0xD7); palette_set(22, 0xDB); palette_set(23, BLACK);   /* besouro */\n    tile_from_text(T_BLOCO, \"11111112\" \"12222213\" \"12222213\" \"12222213\" \"11111113\" \"12213333\" \"12213222\" \"23333333\");\n    tile_from_text(T_PLAT, \"22222222\" \"12121212\" \"11111111\" \"13111311\" \"03333330\" \"00000000\" \"00000000\" \"00000000\");\n    tile_from_text(T_MOEDA, \"00111100\" \"01222210\" \"12233221\" \"12232221\" \"12232221\" \"12233221\" \"01222210\" \"00111100\");\n    tile_from_text(T_PORTA, \"00333300\" \"03111130\" \"31111113\" \"31111113\" \"31112213\" \"31111113\" \"31111113\" \"33333333\");\n    tile_from_text(T_ESPINHO, \"00000000\" \"00100100\" \"00100100\" \"01210121\" \"01210121\" \"12221222\" \"12221222\" \"33333333\");\n    tile_from_text(T_PORTA_F, \"00333300\" \"03333330\" \"33233233\" \"33233233\" \"33333333\" \"33233233\" \"33233233\" \"33333333\");\n    /* personagem 8x16: cabeça (1), corpo parado (2), corpo andando (3) */\n    sprite_from_text(1, \"00111100\" \"01111110\" \"00222200\" \"02232300\" \"02222200\" \"00222000\" \"01111100\" \"11211110\");\n    sprite_from_text(2, \"11211110\" \"11111111\" \"21111112\" \"01111100\" \"01111100\" \"01101100\" \"01101100\" \"03303300\");\n    sprite_from_text(3, \"11211110\" \"11111111\" \"21111112\" \"01111100\" \"01111110\" \"11000110\" \"33000011\" \"00000033\");\n    sprite_from_text(4, \"00000000\" \"00111100\" \"01212110\" \"12121211\" \"11111111\" \"11111111\" \"03033030\" \"30300303\");\n    sprite_from_text(5, \"00000000\" \"00111100\" \"01212110\" \"12121211\" \"11111111\" \"11111111\" \"30300303\" \"03033030\");\n}\n\nchar solido(int x, int y) {\n    char t;\n    if (x < 0 || x > 255) return 1;\n    y = (y >> 3) - OY;\n    if (y < 0) return 1;\n    if (y >= LINHAS) return 0;\n    t = mapa[y * L + (x >> 3)];\n    return t == '#' || t == '=';\n}\n\nchar em(int x, int y) {\n    y = (y >> 3) - OY;\n    if (y < 0 || y >= LINHAS) return '.';\n    return mapa[y * L + (x >> 3)];\n}\n\nvoid hud(void) {\n    draw_number(7, 0, pontos, 5, PAL3);\n    draw_number(20, 0, moedas, 2, PAL3);\n    draw_number(29, 0, vidas, 1, PAL3);\n}\n\nvoid carregar_fase(void) {\n    char c; char l; char t; int i;\n    char* f;\n    f = fase == 1 ? FASE1 : FASE2;\n    tilemap_fill(' ', PAL0);\n    draw_text(0, 0, \"PONTOS\", PAL3); draw_text(13, 0, \"MOEDAS\", PAL3); draw_text(23, 0, \"VIDAS\", PAL3);\n    moedas = 0; nb = 0; i = 0;\n    for (l = 0; l < LINHAS; l++)\n        for (c = 0; c < L; c++) {\n            t = f[i];\n            if (t == 'P') { inicio_x = c * 8; inicio_y = (l + OY) * 8 - 8; t = '.'; }\n            if (t == 'B') { if (nb < MAXB) { bx[nb] = c * 8; by[nb] = (l + OY) * 8; bdir[nb] = nb & 1; nb++; } t = '.'; }\n            mapa[i] = t;\n            if (t == '#') draw_tile(c, l + OY, T_BLOCO, PAL0);\n            else if (t == '=') draw_tile(c, l + OY, T_PLAT, PAL1);\n            else if (t == 'o') { draw_tile(c, l + OY, T_MOEDA, PAL2); moedas++; }\n            else if (t == '^') draw_tile(c, l + OY, T_ESPINHO, PAL3);\n            else if (t == 'D') { draw_tile(c, l + OY, T_PORTA_F, PAL3); porta_c = c; porta_l = l + OY; }\n            i++;\n        }\n    hud();\n}\n\nvoid renascer(void) {\n    px = inicio_x; py16 = inicio_y * 16; pvy = 0; olhando = 0;\n}\n\n/* 0 = continua, 1 = passou de fase, 2 = perdeu vida */\nchar quadro(void) {\n    int py; int nx; char i; char t;\n    py = py16 >> 4;\n    /* andar */\n    nx = px;\n    if (key_down(BTN_LEFT)) { nx = px - 2; olhando = FLIP_H; passo++; }\n    else if (key_down(BTN_RIGHT)) { nx = px + 2; olhando = 0; passo++; }\n    else passo = 0;\n    if (!solido(nx, py) && !solido(nx + 7, py) && !solido(nx, py + 15) && !solido(nx + 7, py + 15)\n        && !solido(nx, py + 8) && !solido(nx + 7, py + 8)) px = nx;\n    /* pular e cair */\n    if (key_pressed(BTN_A) && no_chao) { pvy = PULO; sound_play(CH_PULSE1, 520, 10, 6); sound_sweep(CH_PULSE1, 20); }\n    if (!key_down(BTN_A) && pvy < -20) pvy = -20;          /* pulo mais baixo se soltar cedo */\n    pvy += GRAVIDADE; if (pvy > 64) pvy = 64;\n    py16 += pvy;\n    py = py16 >> 4;\n    no_chao = 0;\n    if (pvy > 0 && (solido(px + 1, py + 16) || solido(px + 6, py + 16))) {\n        py = ((py + 16) & 0xFFF8) - 16; py16 = py << 4; pvy = 0; no_chao = 1;\n    }\n    if (pvy < 0 && (solido(px + 1, py) || solido(px + 6, py))) {\n        py = (py & 0xFFF8) + 8; py16 = py << 4; pvy = 0;\n    }\n    /* o que tem onde o personagem está? */\n    t = em(px + 4, py + 8);\n    if (t == 'o' || em(px + 4, py + 2) == 'o') {\n        if (t != 'o') py = py - 6;\n        mapa[(((py + 8) >> 3) - OY) * L + ((px + 4) >> 3)] = '.';\n        draw_tile((px + 4) >> 3, (py + 8) >> 3, ' ', PAL0);\n        moedas--; pontos += 100; hud();\n        sound_play(CH_PULSE2, 1319, 10, 6);\n        if (moedas == 0) { draw_tile(porta_c, porta_l, T_PORTA, PAL3); sound_play(CH_PULSE1, 1047, 12, 20); }\n        py = py16 >> 4;\n    }\n    if (em(px + 4, py + 15) == '^' || em(px + 2, py + 15) == '^' || em(px + 6, py + 15) == '^') return 2;\n    if (moedas == 0 && em(px + 4, py + 8) == 'D') return 1;\n    if (py > 240) return 2;\n    /* besouros */\n    for (i = 0; i < nb; i++) {\n        nx = bdir[i] ? bx[i] + 1 : bx[i] - 1;\n        /* vira se bater na parede ou se o chão acabar */\n        if (solido(bdir[i] ? nx + 7 : nx, by[i]) || !solido(bdir[i] ? nx + 7 : nx, by[i] + 8)) bdir[i] = !bdir[i];\n        else bx[i] = nx;\n        sprite_set(2 + i, bx[i], by[i], 4 + ((timer() >> 3) & 1), (bdir[i] ? 0 : FLIP_H) | 1);\n        if (collision_check(px + 1, py + 2, 6, 14, bx[i], by[i] + 2, 8, 6)) {\n            if (pvy > 0 && py + 12 < by[i]) {                 /* pisou em cima: derrota o besouro */\n                bx[i] = -100; by[i] = -100; pontos += 200; hud(); pvy = -40;\n                sound_play(CH_NOISE, 2500, 12, 6);\n            } else return 2;\n        }\n    }\n    sprite_set(0, px, py, 1, olhando);\n    sprite_set(1, px, py + 8, (passo & 8) ? 3 : 2, olhando);\n    return 0;\n}\n\nint main() {\n    char r;\n    graficos();\n    while (1) {\n        sprites_clear();\n        tilemap_fill(' ', PAL0);\n        draw_text(11, 7, \"PLATAFORMA\", PAL3);\n        draw_text(5, 12, \"PEGUE TODAS AS MOEDAS\", PAL3);\n        draw_tile(27, 12, T_MOEDA, PAL2);\n        draw_text(5, 14, \"E SAIA PELA PORTA\", PAL3);\n        draw_tile(23, 14, T_PORTA, PAL3);\n        draw_text(5, 16, \"PULE SOBRE OS BESOUROS\", PAL3);\n        draw_text(10, 21, \"APERTE START\", PAL3);\n        sprite_set(2, 216, 128, 4, 1);          /* mostra um besouro */\n        wait_vblank();\n        while (!key_pressed(BTN_START)) wait_vblank();\n        fase = 1; vidas = 3; pontos = 0;\n        sprites_clear();\n        carregar_fase(); renascer();\n        while (1) {\n            if (key_pressed(BTN_START)) {\n                draw_text(13, 1, \"PAUSA\", PAL3);\n                wait_vblank();\n                while (!key_pressed(BTN_START)) wait_vblank();\n                draw_text(13, 1, \"     \", PAL3);\n            }\n            r = quadro();\n            wait_vblank();\n            if (r == 1) {\n                sound_play(CH_PULSE1, 784, 12, 30);\n                delay_frames(40);\n                fase++;\n                if (fase > 2) break;\n                sprites_clear(); carregar_fase(); renascer();\n            }\n            if (r == 2) {\n                vidas--; hud();\n                sound_play(CH_TRIANGLE, 110, 15, 30);\n                delay_frames(50);\n                if (vidas == 0) break;\n                renascer();\n            }\n        }\n        sprites_clear();\n        draw_text(9, 12, fase > 2 ? \" VOCE VENCEU! \" : \" FIM DE JOGO  \", PAL3);\n        draw_text(9, 14, \" APERTE START \", PAL3);\n        delay_frames(30);\n        while (!key_pressed(BTN_START)) wait_vblank();\n    }\n    return 0;\n}\n","guia":"26-jogos-passo-a-passo:jogo-08"},{"caminho":"games/09-jose-bros.c","titulo":"JOSÉ BROS","modo":"jogos","linguagem":"c","texto":"/* Título: JOSÉ BROS\n * Modo: jogos\n * Nível: 4\n * Jogo de plataforma com rolagem lateral, ORIGINAL, inspirado nos clássicos\n * de 8 bits. José precisa atravessar a fase 1-1 até o mastro, desviando\n * dos Cogumaus (ou pulando sobre eles), juntando moedas e acertando os\n * blocos W por baixo. Personagens, arte, fase e música são originais.\n *\n * Controles: ←/→ andam · B (Z) segurado corre · A (X/Espaço) pula\n *            (segure para pular mais alto) · START começa e pausa.\n *\n * Conceitos de arquitetura e programação mostrados aqui:\n *  - METATILES 16×16: cada letra do mapa da fase vira 4 tiles de 8×8.\n *  - Tilemap como BUFFER CIRCULAR: a fase tem 128 metatiles (2048 px), mas o\n *    tilemap só 64 tiles (512 px). Cada coluna nova é desenhada logo antes\n *    de entrar na tela, por cima de uma que já saiu (coluna & 63).\n *  - Trabalho dividido entre quadros: cada coluna é desenhada em 2 metades\n *    para nenhum quadro passar de 29 868 ciclos.\n *  - Câmera = SCROLL_X; placar parado com split_set(16).\n *  - Física em subpixels: posição Y × 16, posição X × 2.\n *  - Sprites 16×16 montados com 4 sprites 8×8 (espelhados com FLIP_H).\n *  - \"Spawn\" de inimigos quando a coluna deles é desenhada.\n *  - Música (sequenciador da biblioteca, canal Pulse 2) e efeitos sonoros.\n * O mapa da fase foi desenhado com tools/fase_jose_bros.py.\n * Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.\n */\n#include <wakatta.h>\n\n#define MW 128             /* largura da fase em metatiles */\n#define MH 14              /* altura da fase em metatiles  */\n#define OY 16              /* a fase começa 16 px abaixo do topo (placar) */\n#define CAM_MAX 1792       /* (128 - 16) × 16 */\n#define POSTE_X 1927       /* x do mastro (coluna 120 × 16 + 7): linha de chegada */\n#define E_AGUDO 170        /* tile do É: a fonte do hardware não tem acentos */\n#define MAXI 4             /* inimigos ativos ao mesmo tempo */\n#define GRAV 3\n#define PULO -72\n#define PULO_CORRENDO -80\n\n/* Legenda: . vazio  # chão  B tijolo  W bloco-W (moeda)  K bloco duro\n *          c moeda  G Cogumau  | mastro  T topo do mastro  ~ nuvem  w arbusto */\nconst char NIVEL[] =\n    \"................................................................................................................................\"\n    \"................................................................................................................................\"\n    \"...~...............~...............~...............~...............~...............~...............~...............~....T.......\"\n    \"...........~...............~...............~...............~...............~...............~...............~............|.......\"\n    \"..................W......................................cccccc....................................................K....|.......\"\n    \"........................................................BBBBBBBB..................................................KK....|.......\"\n    \".................................................................................................................KKK....|.......\"\n    \".........................................ccc.........G.............................................ccc..........KKKK....|.......\"\n    \"............W...BWBWB...........................BBBWBBBB..........WWW..................K..K....................KKKKK....|.......\"\n    \"..............................K...K...................................................KK..KK..................KKKKKK....|.......\"\n    \"........................K.....K...K..................................................KKK..KKK................KKKKKKK....|.......\"\n    \"........w...........G.w.K.....K.G.K.........G.G.............G.G.............w.G.G...KKKK..KKKKG........GwG..KKKKKKKK....K.......\"\n    \"######################################..##############################...###############..######..##############################\"\n    \"######################################..##############################...###############..######..##############################\";\n\nint melodia[] = {\n    NOTE_C5, 8, NOTE_E5, 8, NOTE_G5, 8, NOTE_E5, 8, NOTE_F5, 8, NOTE_A5, 8, NOTE_G5, 16,\n    NOTE_E5, 8, NOTE_C5, 8, NOTE_D5, 8, NOTE_E5, 8, NOTE_D5, 16, REST, 8,\n    NOTE_G4, 8, NOTE_C5, 8, NOTE_E5, 8, NOTE_G5, 8, NOTE_A5, 8, NOTE_G5, 8, NOTE_E5, 16,\n    NOTE_F5, 8, NOTE_E5, 8, NOTE_D5, 8, NOTE_B4, 8, NOTE_C5, 24, REST, 16,\n    0, 0\n};\nint fanfarra[] = {\n    NOTE_G4, 6, NOTE_C5, 6, NOTE_E5, 6, NOTE_G5, 12, NOTE_E5, 6, NOTE_G5, 24, REST, 10, 0, 0\n};\n\nchar mapa[MW * MH];        /* cópia da fase na RAM (blocos e moedas mudam) */\nint cam;                   /* câmera: x do canto esquerdo da tela no mundo */\nchar prox_col;             /* próxima coluna de metatiles a desenhar */\nchar meia;                 /* 0: desenhar linhas 0-6 da coluna; 1: linhas 7-13 */\nint px2;                   /* x do jogador × 2 (meio pixel) */\nint py16;                  /* y do jogador × 16 */\nint pvx; int pvy;          /* velocidades: X em meios pixels, Y em 1/16 px */\nchar no_chao; char olhando; char passos;\nint ix[MAXI]; int iy[MAXI]; char idir[MAXI]; char iest[MAXI];   /* inimigos */\nint mx; int my; char mt;   /* moeda que salta do bloco W (sprite) */\nunsigned int pontos;\nchar moedas; char vidas; int tempo; char subtempo;\n\n/* ------------------------------------------------------------ gráficos */\nvoid graficos(void) {\n    video_mode(MODE_TILES | MODE_SPRITES);\n    palette_set(0, SKY);\n    palette_set(1, 0x2A); palette_set(2, 0x26); palette_set(3, 0x22);     /* PAL0: terra e tijolos */\n    palette_set(5, 0x49); palette_set(6, 0x37); palette_set(7, 0x23);     /* PAL1: bloco W, moedas */\n    palette_set(9, 0x77); palette_set(10, 0x7B); palette_set(11, 0x73);   /* PAL2: grama, arbusto, mastro */\n    palette_set(13, WHITE); palette_set(14, 0xAD); palette_set(15, GRAY); /* PAL3: nuvens e placar */\n    palette_set(17, 0x17); palette_set(18, 0x2C); palette_set(19, 0xB3);  /* José */\n    palette_set(21, 0xD3); palette_set(22, WHITE); palette_set(23, BLACK);/* Cogumau */\n    palette_set(25, 0x37); palette_set(26, 0x49); palette_set(27, 0x4D);  /* moeda */\n    palette_set(29, YELLOW); palette_set(30, WHITE); palette_set(31, 0x77);/* bandeira */\n    /* José parado (sprites 1-4) */\n    sprite_from_text(1, \"00000111\" \"00001111\" \"00003332\" \"00033322\" \"00033222\" \"00003322\" \"00000022\" \"00000111\");\n    sprite_from_text(2, \"11100000\" \"11111110\" \"22200000\" \"32222000\" \"32222200\" \"22222000\" \"22220000\" \"31100000\");\n    sprite_from_text(3, \"00011111\" \"00111113\" \"00221133\" \"00220333\" \"00000333\" \"00003330\" \"00033330\" \"00000000\");\n    sprite_from_text(4, \"33111000\" \"33311100\" \"33331220\" \"33333220\" \"00333000\" \"00033300\" \"00033330\" \"00000000\");\n    /* José andando (5-8) */\n    sprite_from_text(5, \"00000111\" \"00001111\" \"00003332\" \"00033322\" \"00033222\" \"00003322\" \"00000022\" \"00000111\");\n    sprite_from_text(6, \"11100000\" \"11111110\" \"22200000\" \"32222000\" \"32222200\" \"22222000\" \"22220000\" \"31110000\");\n    sprite_from_text(7, \"00001111\" \"00022113\" \"00022033\" \"00000333\" \"00003333\" \"00033330\" \"00333000\" \"00000000\");\n    sprite_from_text(8, \"33112200\" \"33312200\" \"33330000\" \"33333000\" \"33333300\" \"00033330\" \"00000333\" \"00000000\");\n    /* José pulando (9-12) */\n    sprite_from_text(9, \"02200111\" \"02201111\" \"01103332\" \"01133322\" \"00133222\" \"00113322\" \"00011122\" \"00001111\");\n    sprite_from_text(10, \"11100000\" \"11111110\" \"22200000\" \"32222000\" \"32222200\" \"22222000\" \"22220000\" \"31100000\");\n    sprite_from_text(11, \"00000111\" \"00000133\" \"00000333\" \"00000333\" \"00003333\" \"00033330\" \"00000000\" \"00000000\");\n    sprite_from_text(12, \"33111022\" \"33311122\" \"33333110\" \"33333000\" \"00033300\" \"00003330\" \"00033300\" \"00000000\");\n    /* Cogumau (13-16) */\n    sprite_from_text(13, \"00000111\" \"00011111\" \"00111111\" \"01112111\" \"01112211\" \"11112321\" \"11112221\" \"11111111\");\n    sprite_from_text(14, \"11100000\" \"11111000\" \"11111100\" \"11121110\" \"11221110\" \"12321111\" \"12221111\" \"11111111\");\n    sprite_from_text(15, \"11111111\" \"01111111\" \"00111111\" \"00011111\" \"00003330\" \"00033330\" \"00000000\" \"00000000\");\n    sprite_from_text(16, \"11111111\" \"11111110\" \"11111100\" \"11111000\" \"03330000\" \"03333000\" \"00000000\" \"00000000\");\n    /* Cogumau achatado (17-20) */\n    sprite_from_text(17, \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\");\n    sprite_from_text(18, \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\");\n    sprite_from_text(19, \"00000000\" \"00000000\" \"00011111\" \"01112211\" \"11111111\" \"11111111\" \"03333300\" \"00000000\");\n    sprite_from_text(20, \"00000000\" \"00000000\" \"11111000\" \"11221110\" \"11111111\" \"11111111\" \"00333330\" \"00000000\");\n    /* moeda que salta (21) */\n    sprite_from_text(21, \"00111100\" \"01222210\" \"12233221\" \"12232221\" \"12232221\" \"12233221\" \"01222210\" \"00111100\");\n    /* bandeira (22-23) */\n    sprite_from_text(22, \"22222222\" \"23333333\" \"23331113\" \"23313331\" \"23333113\" \"23331333\" \"23331113\" \"22222222\");\n    sprite_from_text(23, \"00000000\" \"22220000\" \"33332222\" \"33333332\" \"33333332\" \"33333332\" \"33322220\" \"22200000\");\n    /* chão (128-131) */\n    tile_from_text(128, \"11111111\" \"12222223\" \"12222223\" \"12222223\" \"33333333\" \"12223122\" \"12223122\" \"33333333\");\n    tile_from_text(129, \"11111113\" \"12222223\" \"12222223\" \"12222223\" \"33333333\" \"22223122\" \"22223122\" \"33333333\");\n    tile_from_text(130, \"11111111\" \"12222223\" \"12222223\" \"12222223\" \"33333333\" \"12223122\" \"12223122\" \"33333333\");\n    tile_from_text(131, \"11111113\" \"12222223\" \"12222223\" \"12222223\" \"33333333\" \"22223122\" \"22223122\" \"33333333\");\n    /* grama sobre o chão (132-133) */\n    tile_from_text(132, \"00000000\" \"00020000\" \"00212002\" \"02111202\" \"21111121\" \"11111111\" \"11311111\" \"33333333\");\n    tile_from_text(133, \"00000000\" \"00020000\" \"00212000\" \"12111202\" \"11111121\" \"11111111\" \"11113111\" \"33333333\");\n    /* tijolo (134-137) */\n    tile_from_text(134, \"33333333\" \"11111113\" \"12222223\" \"12222223\" \"33333333\" \"11131111\" \"22231222\" \"22231222\");\n    tile_from_text(135, \"33333333\" \"11111113\" \"12222223\" \"12222223\" \"33333333\" \"11131111\" \"22231222\" \"22231222\");\n    tile_from_text(136, \"33333333\" \"11111113\" \"12222223\" \"12222223\" \"33333333\" \"11131111\" \"22231222\" \"33333333\");\n    tile_from_text(137, \"33333333\" \"11111113\" \"12222223\" \"12222223\" \"33333333\" \"11131111\" \"22231222\" \"33333333\");\n    /* bloco W (138-141) */\n    tile_from_text(138, \"33333333\" \"31111111\" \"31211111\" \"31111111\" \"31122112\" \"31122112\" \"31122112\" \"31122112\");\n    tile_from_text(139, \"33333333\" \"11111113\" \"11111213\" \"11111113\" \"21122113\" \"21122113\" \"21122113\" \"21122113\");\n    tile_from_text(140, \"31112211\" \"31112211\" \"31111221\" \"31111221\" \"31111111\" \"31211111\" \"31111111\" \"33333333\");\n    tile_from_text(141, \"22112113\" \"22112113\" \"11121113\" \"11121113\" \"11111113\" \"11111213\" \"11111113\" \"33333333\");\n    /* bloco usado (142-145) */\n    tile_from_text(142, \"33333333\" \"32222222\" \"32322222\" \"32222222\" \"32222222\" \"32222222\" \"32222222\" \"32222222\");\n    tile_from_text(143, \"33333333\" \"22222223\" \"22222323\" \"22222223\" \"22222223\" \"22222223\" \"22222223\" \"22222223\");\n    tile_from_text(144, \"32222222\" \"32222222\" \"32222222\" \"32222222\" \"32222222\" \"32322222\" \"32222222\" \"33333333\");\n    tile_from_text(145, \"22222223\" \"22222223\" \"22222223\" \"22222223\" \"22222223\" \"22222323\" \"22222223\" \"33333333\");\n    /* bloco duro (146-149) */\n    tile_from_text(146, \"11111111\" \"12222222\" \"12111111\" \"12122222\" \"12122222\" \"12122222\" \"12122222\" \"12122222\");\n    tile_from_text(147, \"11111113\" \"22222233\" \"11111233\" \"22222233\" \"22222233\" \"22222233\" \"22222233\" \"22222233\");\n    tile_from_text(148, \"12122222\" \"12122222\" \"12122222\" \"12122222\" \"12122222\" \"12333333\" \"13333333\" \"33333333\");\n    tile_from_text(149, \"22222233\" \"22222233\" \"22222233\" \"22222233\" \"22222233\" \"33333333\" \"33333333\" \"33333333\");\n    /* moeda (150-153) */\n    tile_from_text(150, \"00000000\" \"00000111\" \"00001222\" \"00012233\" \"00012322\" \"00122321\" \"00122321\" \"00122321\");\n    tile_from_text(151, \"00000000\" \"11100000\" \"22210000\" \"33221000\" \"22321000\" \"12232100\" \"12232100\" \"12232100\");\n    tile_from_text(152, \"00122321\" \"00122321\" \"00122321\" \"00012322\" \"00012233\" \"00001222\" \"00000111\" \"00000000\");\n    tile_from_text(153, \"12232100\" \"12232100\" \"12232100\" \"22321000\" \"33221000\" \"22210000\" \"11100000\" \"00000000\");\n    /* nuvem (154-157) */\n    tile_from_text(154, \"00000000\" \"00000111\" \"00011111\" \"00111111\" \"01111111\" \"11111111\" \"11111111\" \"11111111\");\n    tile_from_text(155, \"00000000\" \"11000000\" \"11110000\" \"11111000\" \"11111100\" \"11111110\" \"11111111\" \"11111111\");\n    tile_from_text(156, \"11121111\" \"01222222\" \"00122222\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\");\n    tile_from_text(157, \"12111111\" \"22222110\" \"22222100\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\");\n    /* arbusto (158-161) */\n    tile_from_text(158, \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000011\");\n    tile_from_text(159, \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"11000000\");\n    tile_from_text(160, \"00011122\" \"00122222\" \"01222112\" \"12221112\" \"12212222\" \"12222222\" \"12222222\" \"33333333\");\n    tile_from_text(161, \"22110000\" \"22221000\" \"22222100\" \"22122210\" \"22111221\" \"22222221\" \"22222221\" \"33333333\");\n    /* mastro (162-165) */\n    tile_from_text(162, \"00000001\" \"00000001\" \"00000001\" \"00000001\" \"00000001\" \"00000001\" \"00000001\" \"00000001\");\n    tile_from_text(163, \"10000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\");\n    tile_from_text(164, \"00000001\" \"00000001\" \"00000001\" \"00000001\" \"00000001\" \"00000001\" \"00000001\" \"00000001\");\n    tile_from_text(165, \"10000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\");\n    /* topo do mastro (166-169) */\n    tile_from_text(166, \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000011\" \"00000122\");\n    tile_from_text(167, \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"00000000\" \"11000000\" \"22100000\");\n    tile_from_text(168, \"00000122\" \"00000011\" \"00000001\" \"00000001\" \"00000001\" \"00000001\" \"00000001\" \"00000001\");\n    tile_from_text(169, \"22100000\" \"11000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\" \"10000000\");\n    /* letra É do nome JOSÉ (170) */\n    tile_from_text(170, \"00011000\" \"00000000\" \"01111100\" \"01000000\" \"01111000\" \"01000000\" \"01111100\" \"00000000\");\n}\n\n/* Desenha o metatile da coluna mc, linha r (4 tiles) no tilemap circular. */\nvoid meta(char mc, char r) {\n    char t; char b; char pal; char col; char lin;\n    t = mapa[(r << 7) + mc];\n    col = (mc << 1) & 63;\n    lin = 2 + (r << 1);\n    pal = PAL0;\n    if (t == '#') {\n        if (r == 0 || mapa[((r - 1) << 7) + mc] != '#') {        /* superfície: grama */\n            draw_tile(col, lin, 132, PAL2); draw_tile(col + 1, lin, 133, PAL2);\n            draw_tile(col, lin + 1, 130, PAL0); draw_tile(col + 1, lin + 1, 131, PAL0);\n            return;\n        }\n        b = 128;\n    }\n    else if (t == 'B') b = 134;\n    else if (t == 'W') { b = 138; pal = PAL1; }\n    else if (t == 'U') b = 142;\n    else if (t == 'K') b = 146;\n    else if (t == 'c') { b = 150; pal = PAL1; }\n    else if (t == '~') { b = 154; pal = PAL3; }\n    else if (t == 'w') { b = 158; pal = PAL2; }\n    else if (t == '|') { b = 162; pal = PAL2; }\n    else if (t == 'T') { b = 166; pal = PAL2; }\n    else {                                                       /* vazio */\n        draw_tile(col, lin, ' ', PAL0); draw_tile(col + 1, lin, ' ', PAL0);\n        draw_tile(col, lin + 1, ' ', PAL0); draw_tile(col + 1, lin + 1, ' ', PAL0);\n        return;\n    }\n    draw_tile(col, lin, b, pal);         draw_tile(col + 1, lin, b + 1, pal);\n    draw_tile(col, lin + 1, b + 2, pal); draw_tile(col + 1, lin + 1, b + 3, pal);\n}\n\n/* Cria um inimigo (se houver vaga) na posição de mundo (x, y). */\nvoid criar_inimigo(int x, int y) {\n    char i;\n    for (i = 0; i < MAXI; i++)\n        if (iest[i] == 0) { ix[i] = x; iy[i] = y; idir[i] = 0; iest[i] = 1; return; }\n}\n\n/* Desenha metade de uma coluna e cria os inimigos que estiverem nela. */\nvoid desenhar_meia_coluna(char mc, char parte) {\n    char r; char r0;\n    r0 = parte ? 7 : 0;\n    for (r = r0; r < r0 + 7; r++) {\n        if (mapa[(r << 7) + mc] == 'G') {\n            mapa[(r << 7) + mc] = '.';\n            criar_inimigo(mc << 4, OY + (r << 4));\n        }\n        meta(mc, r);\n    }\n}\n\n/* ------------------------------------------------------------ colisão */\nchar solido_t(char t) {\n    return t == '#' || t == 'B' || t == 'W' || t == 'U' || t == 'K';\n}\n\nchar tile_mundo(int x, int y) {\n    if (y < OY) return '.';\n    y = (y - OY) >> 4;\n    if (y >= MH) return '.';\n    if (x < 0) return 'K';\n    return mapa[(y << 7) + (x >> 4)];\n}\n\nchar solido(int x, int y) {\n    return solido_t(tile_mundo(x, y));\n}\n\n/* ------------------------------------------------------------ sprites 16x16 */\nvoid sprite16(char s, int x, int y, char t, char at) {\n    if (at & FLIP_H) {\n        sprite_set(s, x + 8, y, t, at);     sprite_set(s + 1, x, y, t + 1, at);\n        sprite_set(s + 2, x + 8, y + 8, t + 2, at); sprite_set(s + 3, x, y + 8, t + 3, at);\n    } else {\n        sprite_set(s, x, y, t, at);         sprite_set(s + 1, x + 8, y, t + 1, at);\n        sprite_set(s + 2, x, y + 8, t + 2, at); sprite_set(s + 3, x + 8, y + 8, t + 3, at);\n    }\n}\n\nvoid esconder16(char s) {\n    sprite_hide(s); sprite_hide(s + 1); sprite_hide(s + 2); sprite_hide(s + 3);\n}\n\n/* Escreve na TELA (não no mapa): soma a coluna da câmera, pois o tilemap rola. */\nvoid texto(char col, char lin, char* s) {\n    draw_text(((cam >> 3) + col) & 63, lin, s, PAL3);\n}\n\n/* ------------------------------------------------------------ placar */\nvoid hud_fixo(void) {\n    draw_text(1, 0, \"JOS\", PAL3); draw_tile(4, 0, E_AGUDO, PAL3);\n    draw_text(10, 0, \"MOEDAS\", PAL3);\n    draw_text(18, 0, \"MUNDO\", PAL3);\n    draw_text(25, 0, \"TEMPO\", PAL3);\n    draw_text(19, 1, \"1-1\", PAL3);\n}\n\nvoid hud(void) {\n    draw_number(1, 1, pontos, 6, PAL3);\n    draw_tile(11, 1, 'X', PAL3);\n    draw_number(12, 1, moedas, 2, PAL3);\n    draw_number(26, 1, tempo, 3, PAL3);\n}\n\nvoid ganhar_moeda(void) {\n    moedas++;\n    pontos += 200;\n    if (moedas == 100) { moedas = 0; vidas++; sound_play(CH_TRIANGLE, NOTE_C5, 15, 20); }\n    sound_envelope(CH_PULSE1, 0);\n    sound_play(CH_PULSE1, NOTE_B5, 10, 4);\n}\n\n/* ------------------------------------------------------------ fase */\nvoid preparar_fase(void) {\n    int i; char c;\n    for (i = 0; i < MW * MH; i++) mapa[i] = NIVEL[i];\n    for (i = 0; i < MAXI; i++) iest[i] = 0;\n    sprites_clear();\n    tilemap_fill(' ', PAL0);\n    hud_fixo();\n    cam = 0; scroll_set(0, 0);\n    for (c = 0; c < 17; c++) { desenhar_meia_coluna(c, 0); desenhar_meia_coluna(c, 1); }\n    prox_col = 17; meia = 0;\n    px2 = 48 * 2; py16 = (OY + 11 * 16) * 16; pvx = 0; pvy = 0; olhando = 0;\n    tempo = 300; subtempo = 0; mt = 0;\n    hud();\n}\n\n/* José bateu a cabeça no metatile na posição (x, y) do mundo. */\nvoid cabecada(int x, int y) {\n    char c; char r; char t;\n    c = x >> 4; r = (y - OY) >> 4;\n    t = mapa[(r << 7) + c];\n    if (t == 'W') {\n        mapa[(r << 7) + c] = 'U'; meta(c, r);\n        ganhar_moeda();\n        mx = c << 4; my = OY + (r << 4) - 12; mt = 16;       /* moeda salta */\n        hud();\n    } else if (t == 'B') {\n        mapa[(r << 7) + c] = '.'; meta(c, r);\n        pontos += 50; hud();\n        sound_play(CH_NOISE, 900, 12, 6);\n    } else sound_play(CH_TRIANGLE, NOTE_C3, 12, 3);\n}\n\n/* Um quadro de jogo. Devolve 0 = continua, 1 = morreu, 2 = chegou ao mastro. */\nchar passo_jogo(void) {\n    int px; int py; int nx2; int nx; char i; int sx; char t; int lim;\n    /* ---------- horizontal: aceleração, atrito, corrida ---------- */\n    lim = key_down(BTN_B) ? 6 : 3;\n    if (key_down(BTN_RIGHT)) { if (pvx < lim) pvx++; olhando = 0; }\n    else if (key_down(BTN_LEFT)) { if (pvx > -lim) pvx--; olhando = FLIP_H; }\n    else if (no_chao) { if (pvx > 0) pvx--; if (pvx < 0) pvx++; }\n    if (pvx > lim) pvx--;\n    if (pvx < -lim) pvx++;\n    nx2 = px2 + pvx;\n    nx = nx2 >> 1;\n    py = py16 >> 4;\n    if (nx < cam) { nx = cam; nx2 = cam << 1; pvx = 0; }\n    if (nx > 2016) { nx = 2016; nx2 = 4032; pvx = 0; }   /* fim da fase */\n    if (pvx > 0 && (solido(nx + 13, py + 1) || solido(nx + 13, py + 15))) { pvx = 0; nx2 = px2; }\n    if (pvx < 0 && (solido(nx + 2, py + 1) || solido(nx + 2, py + 15))) { pvx = 0; nx2 = px2; }\n    px2 = nx2;\n    px = px2 >> 1;\n    /* ---------- vertical: pulo, gravidade, chão e teto ---------- */\n    if (key_pressed(BTN_A) && no_chao) {\n        pvy = (pvx > 4 || pvx < -4) ? PULO_CORRENDO : PULO;\n        sound_envelope(CH_PULSE1, 0);\n        sound_play(CH_PULSE1, 330, 9, 8); sound_sweep(CH_PULSE1, 25);\n    }\n    if (!key_down(BTN_A) && pvy < -24) pvy = -24;        /* soltou o botão: pulo baixo */\n    pvy += GRAV; if (pvy > 72) pvy = 72;\n    py16 += pvy;\n    py = py16 >> 4;\n    no_chao = 0;\n    if (pvy > 0 && (solido(px + 3, py + 16) || solido(px + 12, py + 16))) {\n        py = ((py + 16 - OY) & 0xFFF0) + OY - 16; py16 = py << 4; pvy = 0; no_chao = 1;\n    }\n    if (pvy < 0 && (solido(px + 4, py) || solido(px + 11, py))) {\n        cabecada(px + 8, py);\n        py = ((py - OY) & 0xFFF0) + OY + 16; py16 = py << 4; pvy = 0;\n    }\n    if (py > 232) return 1;                              /* caiu no buraco */\n    /* ---------- moedas e mastro ---------- */\n    t = tile_mundo(px + 8, py + 8);\n    if (t == 'c') {\n        mapa[((((py + 8) - OY) >> 4) << 7) + ((px + 8) >> 4)] = '.';\n        meta((px + 8) >> 4, ((py + 8) - OY) >> 4);\n        ganhar_moeda(); hud();\n    }\n    if (px + 8 >= POSTE_X) return 2;                     /* encostou no mastro (em qualquer altura) */\n    /* ---------- câmera ---------- */\n    if (px - cam > 112) { cam = px - 112; if (cam > CAM_MAX) cam = CAM_MAX; }\n    scroll_set(cam & 511, 0);\n    /* coluna nova à direita (desenhada em duas metades) */\n    if (prox_col < MW && (cam >> 4) + 17 >= prox_col) {\n        desenhar_meia_coluna(prox_col, meia);\n        if (meia) { meia = 0; prox_col++; } else meia = 1;\n    }\n    /* ---------- inimigos ---------- */\n    for (i = 0; i < MAXI; i++) {\n        if (iest[i] == 0) { esconder16(8 + i * 4); continue; }\n        sx = ix[i] - cam;\n        if (iest[i] > 1) {                               /* achatado: some depois de 30 quadros */\n            iest[i]--;\n            if (iest[i] == 1) { iest[i] = 0; esconder16(8 + i * 4); continue; }\n            sprite_hide(8 + i * 4); sprite_hide(9 + i * 4);\n            sprite_set(10 + i * 4, sx, iy[i] + 8, 19, 1); sprite_set(11 + i * 4, sx + 8, iy[i] + 8, 20, 1);\n            continue;\n        }\n        if (sx < -32 || iy[i] > 240) { iest[i] = 0; esconder16(8 + i * 4); continue; }\n        if (sx < 272 && (timer() & 1)) {                 /* anda meio pixel por quadro */\n            if (idir[i]) { if (solido(ix[i] + 16, iy[i] + 8)) idir[i] = 0; else ix[i]++; }\n            else { if (solido(ix[i] - 1, iy[i] + 8)) idir[i] = 1; else ix[i]--; }\n        }\n        if (!solido(ix[i] + 4, iy[i] + 16) && !solido(ix[i] + 11, iy[i] + 16)) iy[i] += 2;   /* cai */\n        sx = ix[i] - cam;\n        sprite16(8 + i * 4, sx, iy[i], 13, ((timer() >> 3) & 1) ? (FLIP_H | 1) : 1);\n        if (collision_check(px + 3, py + 2, 10, 14, ix[i] + 1, iy[i] + 4, 14, 10)) {\n            if (pvy > 0 && py + 10 < iy[i] + 6) {            /* pisou em cima */\n                iest[i] = 31; pvy = -48;\n                pontos += 100; hud();\n                sound_play(CH_NOISE, 2600, 13, 6);\n            } else return 1;\n        }\n    }\n    /* ---------- moeda saltando do bloco ---------- */\n    if (mt) { mt--; my -= 2; sprite_set(7, mx + 4 - cam, my, 21, 2); } else sprite_hide(7);\n    /* ---------- desenha José ---------- */\n    if (!no_chao) t = 9;\n    else if (pvx != 0) { passos++; t = (passos & 4) ? 5 : 1; }\n    else t = 1;\n    sprite16(0, px - cam, py, t, olhando);\n    /* ---------- relógio ---------- */\n    subtempo++;\n    if (subtempo == 24) { subtempo = 0; tempo--; hud(); if (tempo == 0) return 1; }\n    return 0;\n}\n\nvoid morrer(void) {\n    int y; int v; int x;\n    music_stop();\n    sound_play(CH_TRIANGLE, NOTE_C4, 15, 12);\n    x = (px2 >> 1) - cam; y = py16 >> 4; v = -6;\n    delay_frames(20);\n    while (y < 250) {                       /* pulinho e queda para fora da tela */\n        y += v; v++;\n        if (v > 6) v = 6;\n        sprite16(0, x, y, 9, olhando | BEHIND);\n        if (y > 239) esconder16(0);\n        wait_vblank();\n    }\n    sound_play(CH_TRIANGLE, NOTE_G3, 15, 30);\n    delay_frames(40);\n}\n\nvoid vitoria(void) {\n    int x; int y;\n    music_play(fanfarra, 0);\n    x = POSTE_X - 13 - cam; y = py16 >> 4;\n    if (y < 48) y = 48;\n    if (y > OY + 10 * 16) y = OY + 10 * 16;\n    sprite_set(5, POSTE_X - 15 - cam, 56, 22, 3); sprite_set(6, POSTE_X - 7 - cam, 56, 23, 3);\n    pontos += (OY + 10 * 16 - y) * 20;      /* mais alto no mastro, mais pontos */\n    while (y < OY + 10 * 16) {              /* desce pelo mastro */\n        y += 2;\n        sprite16(0, x, y, 1, FLIP_H);\n        wait_vblank();\n    }\n    while (tempo > 0) {                     /* tempo restante vira pontos */\n        tempo--; pontos += 50;\n        if ((tempo & 3) == 0) { hud(); sound_play(CH_PULSE1, 1800, 6, 1); }\n        wait_vblank();\n    }\n    hud();\n    texto(9, 8, \"FASE COMPLETA!\");\n    texto(8, 10, \"OBRIGADO, JOS !\");\n    draw_tile(((cam >> 3) + 21) & 63, 10, E_AGUDO, PAL3);\n    delay_frames(180);\n}\n\nvoid titulo(void) {\n    char c;\n    music_stop();\n    sprites_clear();\n    tilemap_fill(' ', PAL0);\n    scroll_set(0, 0);\n    for (c = 0; c < 64; c++) { mapa[(12 << 7) + c] = '#'; mapa[(13 << 7) + c] = '#'; }\n    for (c = 0; c < 16; c++) { meta(c, 12); meta(c, 13); }\n    for (c = 6; c < 26; c++) { draw_tile(c, 4, 134, PAL0); draw_tile(c, 10, 134, PAL0); }\n    draw_text(12, 6, \"J O S\", PAL1); draw_tile(18, 6, E_AGUDO, PAL1);\n    draw_text(12, 8, \"B R O S\", PAL1);\n    draw_text(10, 14, \"APERTE START\", PAL3);\n    draw_text(4, 18, \"SETAS ANDAM   A PULA\", PAL3);\n    draw_text(4, 19, \"B SEGURADO CORRE\", PAL3);\n    draw_text(3, 22, \"JOGO ORIGINAL WAKATTA8BITS\", PAL3);\n    draw_text(3, 23, \"PROF. DR. EDUARDO W. BRIAO\", PAL3);\n    sprite16(0, 40, OY + 11 * 16, 1, 0);\n    sprite16(8, 200, OY + 11 * 16, 13, FLIP_H | 1);\n    hud_fixo(); hud();\n    wait_vblank();\n    while (!key_pressed(BTN_START)) wait_vblank();\n}\n\nint main() {\n    char r;\n    graficos();\n    pontos = 0; moedas = 0; tempo = 300;\n    while (1) {\n        titulo();\n        pontos = 0; moedas = 0; vidas = 3;\n        while (vidas > 0) {\n            preparar_fase();\n            split_set(16);\n            draw_text(10, 7, \"MUNDO 1-1\", PAL3);\n            draw_text(11, 9, \"VIDAS\", PAL3); draw_number(17, 9, vidas, 1, PAL3);\n            delay_frames(90);\n            draw_text(10, 7, \"         \", PAL3);\n            draw_text(11, 9, \"       \", PAL3);\n            music_play(melodia, 1);\n            while (1) {\n                if (key_pressed(BTN_START)) {\n                    music_stop();\n                    texto(13, 6, \"PAUSA\");\n                    wait_vblank();\n                    while (!key_pressed(BTN_START)) wait_vblank();\n                    texto(13, 6, \"     \");\n                    music_play(melodia, 1);\n                }\n                r = passo_jogo();\n                wait_vblank();\n                if (r) break;\n            }\n            if (r == 2) { vitoria(); break; }\n            morrer();\n            vidas--;\n        }\n        music_stop();\n        split_set(0);\n        if (vidas == 0) {\n            sprites_clear();\n            tilemap_fill(' ', PAL0);\n            scroll_set(0, 0);\n            hud_fixo(); hud();\n            draw_text(11, 13, \"FIM DE JOGO\", PAL3);\n            sound_play(CH_TRIANGLE, NOTE_C3, 15, 60);\n            delay_frames(150);\n        }\n    }\n    return 0;\n}\n","guia":"26-jogos-passo-a-passo:jogo-09"},{"caminho":"games/10-curto-circuito.c","titulo":"CURTO-CIRCUITO (3D em primeira pessoa, 64 fases)","modo":"jogos","linguagem":"c","texto":"/* Título: CURTO-CIRCUITO (3D em primeira pessoa, 64 fases)\n * Modo: jogos\n * Nível: 5\n * Um computador gigante entrou em pane. Você é o técnico de plantão: entre\n * nele, setor por setor, elimine as falhas e religue o núcleo.\n * 8 mundos x 8 setores, com chaves, portas, passagens secretas e chefes.\n *\n * CONTROLES (clique na tela antes de usar o teclado)\n *   setas cima/baixo ........ anda          setas esquerda/direita ... gira\n *   Shift + esquerda/direita  anda de lado  X ou Espaço (A) .......... atira\n *   Z (B) ................... troca de arma Enter (START) ............ mapa\n *   Portas e saída: basta encostar. Paredes também escondem segredos...\n *\n * COMO O 3D FUNCIONA (capítulo 29 explica passo a passo)\n *   1. varrer()    lança um raio por coluna e acha a distância da parede\n *   2. compor()    monta cada coluna com tiles prontos, na página escondida\n *   3. atores()    põe inimigos e itens por cima, no tamanho da distância\n *   4. virar()     troca a página visível no VBlank: nada pisca\n *\n * ARQUIVO GERADO por tools/curto-circuito/montar.mjs (modelo.c + arte + fases).\n * Nome, personagens, arte, fases e música originais.\n * Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.\n */\n#pragma otimizar\n#include <wakatta.h>\n#include <wakatta_math.h>\n\n/* ------------------------------------------------------------ dados gerados */\n/* desenhos dos inimigos (metade direita, 32 x 64 pixels), compactados */\nconst char D_parasita[397] = {\n    0,0,255,1,1,3,3,255,255,255,255,15,252,255,199,193,255,255,255,255,\n    255,255,255,255,192,255,192,192,192,192,192,192,192,255,255,192,192,192,192,192,\n    192,192,192,255,255,255,255,255,255,255,255,255,255,255,255,255,255,192,192,192,\n    192,15,255,255,255,255,255,192,192,192,192,192,192,192,192,255,255,255,255,255,\n    255,255,255,255,254,192,192,192,195,223,254,240,254,255,255,255,255,255,254,240,\n    0,0,127,12,28,60,60,120,112,240,0,255,224,224,192,128,128,128,192,224,\n    7,128,192,224,255,248,252,254,254,255,255,255,1,255,120,60,14,6,7,3,\n    1,255,0,255,255,255,255,255,255,255,255,255,240,248,248,248,248,255,7,7,\n    7,7,255,255,255,255,31,1,3,3,7,14,255,255,255,255,255,255,255,255,\n    254,255,28,60,254,255,159,15,7,3,255,252,252,254,255,159,15,7,3,255,\n    1,1,1,1,1,1,3,3,255,1,1,1,1,1,1,3,3,0,0,0,\n    0,7,128,128,192,7,128,128,192,255,192,224,96,99,127,127,63,62,255,192,\n    224,224,227,255,255,255,254,255,48,48,48,48,48,96,96,120,255,240,240,240,\n    240,240,224,224,248,248,255,255,255,199,128,248,255,255,255,199,128,15,128,192,\n    224,224,15,128,192,224,224,255,240,224,224,224,224,192,192,192,255,240,224,224,\n    224,224,192,192,192,0,0,0,0,0,0,127,14,126,254,254,254,158,30,127,\n    14,126,254,254,254,158,30,255,30,30,30,30,30,28,60,60,255,30,30,30,\n    30,30,28,60,60,255,60,252,252,255,255,63,31,15,255,60,252,252,255,255,\n    63,31,15,255,15,15,15,15,15,14,14,30,255,15,15,15,15,15,14,14,\n    30,254,30,30,30,30,30,30,28,254,30,30,30,30,30,30,28\n};\nconst char D_faisca[262] = {\n    0,0,63,128,128,193,195,231,239,0,247,126,120,48,32,224,248,254,255,129,\n    135,207,223,255,31,7,1,255,255,255,255,255,255,255,255,255,63,224,248,248,\n    252,252,252,255,255,255,255,255,255,255,255,255,252,252,252,252,248,248,224,255,\n    254,248,225,1,1,3,3,3,255,1,7,30,254,254,252,252,252,255,3,131,\n    199,231,255,255,255,127,240,252,124,56,24,248,127,62,30,12,4,0,0,0,\n    255,7,31,127,255,255,255,255,143,1,112,255,15,15,14,14,14,28,28,31,\n    255,240,240,240,240,240,224,224,224,255,63,135,128,192,192,224,224,224,255,192,\n    120,127,63,63,31,31,31,254,224,227,239,199,195,129,129,255,31,28,16,56,\n    60,126,126,255,31,224,255,255,159,131,240,255,255,255,31,252,128,128,128,128,\n    128,128,0,0,0,0,0,120,128,128,128,128,0,1,252,0,255,255,255,63,\n    15,15,31,63,126,63,192,240,240,224,192,128,239,252,240,192,128,192,224,240,\n    0,255,248,124,124,126,254,255,255,255,112,128,128,128,128,30,0,0,0,0,\n    0,0,0,0,0,254,128,224,248,240,224,192,128,0,0,0,0,0,0,0,\n    0,0\n};\nconst char D_verme[298] = {\n    63,48,51,103,102,76,248,63,200,204,152,153,179,247,255,255,255,254,255,255,\n    255,255,255,255,252,254,255,255,255,255,255,254,255,252,254,243,145,153,220,255,\n    255,255,255,249,204,110,102,35,255,255,255,240,240,240,240,240,240,255,255,255,\n    15,15,15,15,15,15,255,255,255,255,255,240,240,240,240,240,240,255,255,255,\n    15,15,15,15,15,15,255,255,255,255,240,240,240,240,240,255,255,255,255,15,\n    15,15,15,15,255,240,255,255,255,240,240,240,240,255,15,255,255,255,15,15,\n    15,15,255,240,240,255,255,255,240,240,240,255,15,15,255,255,255,15,15,15,\n    3,112,248,14,192,224,128,185,192,28,254,254,248,231,60,252,224,254,254,4,\n    223,124,24,192,192,248,240,240,255,128,224,248,60,60,120,240,240,3,252,248,\n    255,248,254,255,255,255,254,252,248,192,252,252,255,252,252,255,255,255,255,255,\n    254,224,254,254,254,255,254,254,254,255,255,255,255,255,112,255,255,255,255,255,\n    255,255,255,255,255,255,255,56,255,255,255,255,255,255,255,255,255,255,255,255,\n    0,0,0,0,0,0,0,0,0,28,128,128,128,0,31,128,192,192,192,192,\n    16,128,159,128,128,192,224,240,240,56,128,128,192,255,224,192,128,128,192,224,\n    240,248,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0\n};\nconst char D_sentinela[260] = {\n    127,192,224,224,224,224,192,192,0,255,192,192,192,192,192,192,252,255,7,192,\n    252,15,255,255,255,255,255,255,255,240,248,131,1,15,7,255,252,254,255,255,\n    255,255,255,255,255,227,249,252,28,14,14,14,14,255,255,255,255,255,254,252,\n    240,192,255,14,28,60,248,241,131,15,63,1,1,255,255,255,255,255,255,255,\n    255,255,240,15,255,129,1,240,255,255,129,1,0,0,0,0,0,0,255,192,\n    224,240,248,252,254,2,3,255,192,96,48,24,12,6,254,255,207,1,1,128,\n    128,128,128,255,255,255,255,255,127,127,127,127,195,128,128,1,1,255,127,127,\n    255,255,255,255,255,255,255,3,2,6,12,24,48,96,192,255,255,254,254,252,\n    248,240,224,192,255,224,224,240,240,248,248,120,124,255,224,224,240,240,248,248,\n    120,124,252,124,62,62,31,31,14,252,124,62,62,31,31,14,0,0,0,0,\n    0,0,120,128,128,128,192,127,128,128,128,192,255,255,255,62,255,255,128,128,\n    128,254,255,255,255,255,128,128,128,0,0,0,0,0,0,0,0,0,0,0,\n    0,0,7,254,254,254,48,254,254,240,254,254,254,254,0,0,0,0,0,0\n};\nconst char D_muralha[388] = {\n    99,255,255,255,255,124,255,255,255,255,255,192,255,255,62,255,255,255,255,255,\n    127,255,255,255,192,192,192,192,127,255,192,192,255,255,255,255,255,255,255,255,\n    6,6,6,6,255,255,255,6,6,255,255,255,255,255,255,255,255,192,192,192,\n    192,192,255,255,255,192,255,255,255,255,255,255,253,255,255,6,6,6,6,4,\n    253,6,6,255,255,255,255,7,255,12,12,12,12,12,12,12,12,255,15,15,\n    15,15,15,15,15,15,255,12,12,12,15,15,15,15,15,255,15,15,15,15,\n    15,15,15,15,127,240,248,24,8,8,136,200,127,240,248,248,248,248,120,56,\n    254,200,136,8,8,8,8,8,254,56,120,248,248,248,248,248,127,255,255,255,\n    16,16,16,16,127,255,16,16,255,255,255,255,225,255,255,255,255,159,255,255,\n    255,255,255,255,255,255,255,16,16,16,16,24,255,255,255,16,255,255,255,255,\n    255,255,192,255,255,61,255,255,255,255,255,0,255,255,255,255,255,255,255,255,\n    255,31,255,255,255,255,255,255,255,255,255,255,255,255,255,255,0,0,0,0,\n    127,255,255,255,2,2,2,2,127,255,2,2,255,255,255,255,255,255,255,255,\n    192,192,192,192,255,255,255,192,192,255,255,255,255,255,255,255,255,2,2,2,\n    2,7,255,255,255,2,255,255,255,255,255,255,252,255,255,192,192,192,192,252,\n    192,192,255,255,255,255,0,0,0,0,0,0,0,0,127,128,128,131,3,3,\n    3,3,95,128,31,191,191,191,191,255,131,131,131,3,3,3,3,131,255,191,\n    63,63,191,191,191,191,191,255,131,131,3,3,3,3,3,131,255,191,63,191,\n    191,191,191,191,191,255,131,131,3,3,3,63,63,63,252,63,63,191,191,191,\n    128,224,63,63,63,0,0,0\n};\nconst char D_eco[303] = {\n    127,128,192,224,240,248,124,62,67,128,128,192,248,255,255,7,3,1,255,255,\n    255,248,252,254,255,255,255,223,255,255,128,192,224,240,248,255,255,255,255,255,\n    255,255,255,255,255,255,255,255,255,255,255,255,254,255,127,63,31,15,7,7,\n    15,31,252,255,255,240,224,192,128,255,63,127,255,255,255,255,255,255,207,255,\n    255,1,3,7,15,255,255,255,255,255,254,252,248,240,255,255,255,126,252,248,\n    240,224,192,224,255,255,128,128,128,255,192,192,192,192,192,192,192,192,0,0,\n    127,128,192,224,240,248,124,62,67,128,128,192,248,255,255,7,3,1,255,255,\n    255,248,252,254,255,255,255,220,255,255,128,192,128,255,255,255,255,255,255,255,\n    255,255,207,255,255,1,3,7,15,255,255,255,255,255,254,252,248,240,255,255,\n    255,126,252,248,240,224,192,227,255,255,128,16,48,128,128,255,240,112,112,112,\n    112,112,112,112,0,248,112,112,112,96,64,0,0,0,0,127,128,192,224,240,\n    248,124,62,67,128,128,192,255,255,255,7,3,1,3,7,15,255,255,255,248,\n    252,254,252,248,240,255,255,255,126,252,248,240,224,192,227,255,255,128,12,12,\n    128,128,255,140,12,12,12,12,12,12,12,0,192,12,8,0,0,0,0,0,\n    0,0,0,127,128,192,224,240,240,224,192,64,128,128,128,128,128,0,0,0,\n    0,0,0\n};\nconst char D_sobrecarga[360] = {\n    0,0,6,255,255,1,255,31,15,31,31,31,31,255,255,255,255,252,252,252,\n    252,252,192,31,15,255,252,252,255,255,255,255,255,255,127,255,255,255,255,255,\n    255,255,156,255,255,255,255,254,255,255,255,255,255,255,255,231,255,255,255,255,\n    255,255,3,3,3,255,255,255,255,255,255,255,3,3,255,3,3,3,3,3,\n    3,3,3,255,3,3,3,3,3,3,3,3,255,7,7,15,14,14,30,28,\n    60,0,254,56,120,112,240,240,255,255,1,255,31,252,252,252,252,252,255,255,\n    255,255,31,31,31,31,31,192,252,252,255,31,31,255,255,255,255,255,255,127,\n    240,248,248,248,248,248,248,255,255,15,7,255,255,255,7,7,254,248,248,248,\n    248,248,248,248,255,255,255,255,7,7,255,255,255,3,248,248,255,255,255,255,\n    255,255,255,248,248,255,248,248,248,248,248,248,248,248,255,248,248,248,248,248,\n    248,248,248,0,0,7,192,192,64,1,128,255,64,92,95,95,92,92,92,92,\n    255,128,131,159,159,131,131,131,131,255,95,95,92,92,92,124,127,127,255,159,\n    159,131,131,131,163,191,191,255,124,124,124,92,95,95,92,92,255,163,163,163,\n    131,159,159,131,131,255,92,92,95,95,92,92,92,92,255,131,131,159,159,131,\n    131,131,131,252,95,95,64,64,64,64,252,159,159,128,128,128,128,0,0,0,\n    0,0,0,48,252,252,127,252,252,252,252,252,252,252,195,252,252,252,252,255,\n    252,252,252,252,252,252,252,252,12,252,252,255,252,252,252,252,252,252,252,252,\n    48,252,252,255,252,252,252,252,252,252,252,252,192,252,252,192,252,252,0,0\n};\nconst char D_laco[455] = {\n    115,254,255,1,128,192,127,254,255,255,255,255,127,63,255,224,240,240,248,248,\n    252,252,254,255,31,15,15,7,7,3,243,255,207,15,1,240,252,255,255,255,\n    239,225,224,192,240,252,127,15,255,255,255,255,255,255,255,255,255,207,3,1,\n    192,224,240,240,255,255,255,255,255,255,255,255,255,243,240,240,224,192,1,3,\n    243,255,255,252,240,1,15,255,15,127,252,240,192,224,225,239,252,255,255,63,\n    31,15,3,255,254,240,192,224,240,252,255,255,14,1,255,254,254,255,255,255,\n    255,255,255,254,62,224,248,30,7,1,63,224,248,254,255,255,255,0,255,255,\n    255,255,255,255,255,255,255,255,128,224,112,56,28,14,6,131,255,255,255,127,\n    63,31,15,31,191,255,195,193,225,225,240,240,240,240,255,255,255,255,249,112,\n    112,112,48,255,240,240,240,240,225,225,193,195,255,48,112,112,112,249,255,255,\n    255,255,131,6,14,28,56,112,224,128,255,191,31,15,31,63,127,255,255,255,\n    240,255,255,255,255,255,255,63,129,15,192,252,3,1,7,30,248,224,252,252,\n    255,255,254,248,224,7,128,192,240,7,128,192,240,255,56,28,14,7,7,7,\n    7,7,255,248,252,254,255,251,249,248,248,255,7,7,15,15,15,15,31,31,\n    255,248,248,240,240,240,240,224,224,255,63,191,255,255,255,255,254,252,255,192,\n    192,128,128,192,192,193,195,254,248,224,192,192,128,128,128,255,199,223,255,255,\n    255,255,255,255,0,255,255,255,255,255,255,255,255,255,255,3,255,255,255,255,\n    254,252,248,191,252,1,3,7,14,28,56,224,240,192,128,224,240,192,128,0,\n    0,15,128,128,192,224,15,128,128,192,224,255,224,240,240,248,248,252,252,236,\n    255,96,48,48,24,24,12,12,28,255,236,198,198,134,6,6,6,6,255,28,\n    62,62,126,254,254,254,254,255,6,6,6,6,6,6,6,12,255,254,254,254,\n    254,254,254,254,252,255,12,12,12,24,24,48,48,96,255,252,252,252,248,248,\n    240,240,224,240,224,192,128,128,240,224,192,128,128,0,0\n};\nchar* D_INIMIGO[8] = { D_parasita, D_faisca, D_verme, D_sentinela, D_muralha, D_eco, D_sobrecarga, D_laco };\nconst char D_KIT[119] = {\n    3,56,56,3,56,56,255,56,255,255,255,63,63,63,63,207,56,255,192,192,\n    192,192,255,3,3,3,3,63,63,63,63,255,252,252,252,252,192,192,192,192,\n    224,255,255,255,96,255,255,0,0,127,192,192,192,192,192,192,192,127,192,64,\n    64,64,64,64,64,255,192,192,192,192,192,192,192,192,255,64,64,64,64,64,\n    64,64,64,224,192,192,192,224,64,192,192,63,96,96,252,252,124,124,63,96,\n    96,4,4,132,132,252,12,12,60,124,252,252,252,244,244,196,132,4,252\n};\nconst char D_PILHA[86] = {\n    7,224,224,224,0,255,254,254,254,254,254,254,226,226,255,2,2,2,2,2,\n    2,30,30,255,226,194,194,130,130,130,2,2,255,30,62,62,126,126,126,254,\n    254,224,2,2,254,224,254,254,254,0,0,0,0,0,0,0,0,63,192,240,\n    240,240,240,208,31,16,16,16,16,48,254,144,144,144,16,16,16,240,254,112,\n    112,112,240,240,240,240\n};\nconst char D_CARTAO[72] = {\n    0,0,19,255,255,255,15,255,255,255,255,60,2,74,74,2,255,255,255,255,\n    255,255,255,255,255,0,0,0,0,27,224,32,192,192,15,192,224,224,224,24,\n    192,192,255,224,224,224,224,224,224,224,224,0,0,7,252,2,254,3,252,252,\n    248,2,2,54,2,2,248,252,252,252,252,252\n};\nconst char D_ESCUDO[94] = {\n    3,255,255,0,255,128,128,128,128,128,128,128,128,255,255,255,255,255,255,255,\n    255,255,255,128,129,131,134,132,136,152,176,255,255,254,252,248,248,240,224,192,\n    240,224,192,192,128,192,128,128,3,192,192,0,255,192,192,192,192,192,192,192,\n    192,0,128,128,0,0,0,63,252,140,132,132,132,132,31,240,248,248,248,248,\n    254,136,144,144,160,192,128,128,248,240,224,224,192,128\n};\nconst char D_PECA[71] = {\n    0,0,30,240,240,240,255,29,240,240,240,255,31,12,12,12,12,12,255,255,\n    255,255,12,12,12,12,12,192,12,12,192,12,12,0,0,3,224,32,1,224,\n    224,32,32,32,224,224,224,224,0,0,7,192,192,2,7,192,192,254,188,2,\n    48,48,48,32,252,254,252,48,48,48,32\n};\nconst char D_TIRO[32] = {\n    127,128,240,24,12,132,196,230,127,128,240,248,252,124,60,30,254,230,196,132,\n    12,24,240,128,254,30,60,124,252,248,240,128\n};\nconst char D_MIRA[12] = {\n    29,128,128,128,56,0,184,56,128,128,128,0\n};\nconst char D_pulsador[73] = {\n    3,224,224,3,96,96,255,224,224,224,224,224,224,224,224,255,96,96,96,96,\n    96,96,96,96,255,248,248,8,8,8,8,8,8,63,248,248,248,248,248,248,\n    255,8,8,8,8,8,8,8,8,255,248,255,255,255,255,255,255,255,0,0,\n    0,0,0,0,0,127,192,192,192,192,192,192,192\n};\nconst char D_dispersor[74] = {\n    3,56,120,3,8,72,255,120,120,120,120,120,120,120,120,255,72,72,72,72,\n    72,72,72,72,255,120,124,255,255,192,192,192,192,255,72,76,207,255,63,63,\n    63,63,255,192,192,192,192,192,192,192,192,255,63,63,63,63,63,63,63,63,\n    0,0,0,0,0,0,0,63,248,248,248,248,248,248\n};\nconst char D_laser[95] = {\n    31,128,192,192,216,216,15,16,24,24,24,255,192,192,216,216,192,192,216,216,\n    255,24,24,24,24,24,24,24,24,255,192,192,216,255,255,1,1,1,231,24,\n    24,24,255,255,255,255,1,1,1,1,1,1,1,1,255,255,255,255,255,255,\n    255,255,255,0,0,0,0,31,128,128,128,128,128,7,128,128,128,255,128,128,\n    128,128,128,128,128,128,255,128,128,128,248,252,252,252,252\n};\nchar* D_ARMA[3] = { D_pulsador, D_dispersor, D_laser };\nchar* NOME_ARMA[3] = { \"PULSADOR \", \"DISPERSOR\", \"LASER    \" };\n/* armas: energia por tiro e quadros entre tiros */\nconst char GASTO[3] = { 0, 3, 2 };\nconst char ESPERA[3] = { 16, 30, 11 };\n/* inimigos: parasita, faisca, verme, sentinela, muralha, eco e os chefes sobrecarga e laco */\nconst char VIDA[8]   = { 4, 2, 6, 5, 8, 6, 40, 40 };\nconst char VELOC[8]  = { 6, 10, 4, 5, 3, 8, 4, 6 };\nconst char DANO[8]   = { 8, 6, 10, 7, 9, 8, 10, 10 };\n/* 0 = encosta; 1 = um tiro; 2 = três tiros em leque */\nconst char ATAQUE[8] = { 0, 0, 1, 1, 1, 1, 2, 2 };\nconst char PAUSA[8]  = { 40, 25, 80, 70, 90, 60, 45, 40 };\nconst char VOA[8]    = { 0, 1, 0, 1, 0, 1, 0, 1 };\nconst char PONTOS[8] = { 10, 15, 20, 20, 50, 35, 250, 250 };\nconst char COR_INIMIGO[24] = {\n    108,103,98,77,56,36,28,23,18,157,151,146,44,38,34,221,216,211,61,23,\n    18,238,231,194\n};\n/* por mundo: 3 cores da parede, 3 do painel, teto e chão (o tom mais escuro) */\nconst char TEMA[64] = {\n    170,167,163,154,150,146,177,1,122,118,115,90,86,82,129,1,57,54,51,42,\n    38,34,33,1,219,216,212,203,199,195,193,1,12,8,4,170,166,162,0,177,\n    42,37,34,11,7,3,17,32,251,247,243,218,214,210,225,192,26,22,19,74,\n    69,66,16,16\n};\nconst char TRIO[24] = {\n    0,1,3,0,3,2,1,2,3,0,5,4,1,3,4,2,5,3,5,4,\n    1,4,5,3\n};\nchar* NOME_MUNDO[8] = { \"MUNDO 1: REGISTRADORES\", \"MUNDO 2: ULA\", \"MUNDO 3: CACHE\", \"MUNDO 4: MEMORIA RAM\", \"MUNDO 5: BARRAMENTO\", \"MUNDO 6: ENTRADA E SAIDA\", \"MUNDO 7: VIDEO\", \"MUNDO 8: NUCLEO\" };\nchar* DICA[7] = { \"ACHE A SAIDA VERDE\", \"PORTAS ABREM AO ENCOSTAR\", \"ENTER MOSTRA O MAPA\", \"SHIFT + SETAS: ANDA DE LADO\", \"PISCOU? ELE VAI ATACAR\", \"PAREDES GUARDAM SEGREDOS\", \"O CHEFE ESTA PERTO\" };\nconst char SETA[4] = { '>', 'V', '<', '^' };\nconst int NOTA[14] = {\n    110,131,147,165,175,196,220,247,262,294,330,349,208,0\n};\nconst char RITMO[4] = { 9, 8, 10, 6 };\nconst char MUSICA[128] = {\n    6,13,6,8,13,6,3,13,6,13,9,8,13,6,5,13,4,13,4,6,\n    13,4,1,13,5,13,5,7,13,9,12,13,3,3,13,5,3,13,7,6,\n    3,3,13,5,6,5,4,13,2,2,13,4,2,13,6,5,3,13,12,13,\n    7,13,10,13,6,8,10,8,6,8,10,8,4,6,8,6,4,6,8,6,\n    2,4,6,4,2,4,6,4,3,12,7,12,3,12,10,7,0,6,0,12,\n    0,5,0,4,0,6,0,8,0,7,0,12,2,9,2,8,2,7,2,6,\n    3,10,3,9,3,8,3,7\n};\n/* fases: início, ângulo, paredes (1 bit por célula) e objetos (posição, tipo) */\nconst char FASE[5386] = {\n    238,128,132,33,129,33,132,33,132,33,247,251,132,33,132,161,132,1,128,33,\n    239,255,132,33,164,1,132,33,128,33,23,9,68,1,116,1,36,1,131,4,\n    157,4,72,5,119,5,188,6,26,12,89,14,133,14,86,14,58,14,213,14,\n    0,30,64,132,33,132,37,149,33,128,33,239,111,132,1,148,37,132,33,132,\n    33,247,255,132,33,133,1,128,33,132,33,68,2,41,2,216,2,132,4,88,\n    4,118,5,184,5,239,12,85,14,55,14,234,14,161,14,82,14,0,238,128,\n    132,33,144,33,133,33,132,1,191,255,128,33,132,33,132,1,132,33,247,255,\n    128,33,132,1,132,33,132,33,226,7,164,10,37,9,19,9,74,9,135,2,\n    24,2,104,1,97,2,130,4,155,4,18,4,51,5,142,5,228,5,217,6,\n    14,12,88,14,169,14,55,14,163,14,234,14,0,129,192,128,33,132,33,132,\n    161,132,1,239,189,132,33,132,33,164,33,132,33,239,123,128,33,132,33,132,\n    161,132,33,46,7,94,10,232,9,74,9,72,9,89,9,39,3,168,1,20,\n    1,236,2,77,1,163,4,132,4,212,4,188,5,45,5,99,5,251,12,81,\n    14,161,14,216,14,138,14,130,14,0,235,0,128,1,132,33,148,33,132,33,\n    190,255,128,33,164,1,132,41,132,33,221,251,132,33,132,33,132,33,132,33,\n    227,7,26,10,113,9,185,1,61,2,59,3,173,2,97,1,230,3,219,4,\n    180,4,41,4,141,5,210,5,20,5,119,6,94,12,218,14,154,14,86,14,\n    197,14,85,14,0,235,0,132,33,132,33,132,1,128,33,245,255,132,33,132,\n    37,132,1,132,33,222,253,132,33,128,33,132,33,132,33,113,7,58,10,69,\n    9,197,9,60,2,179,3,137,1,180,3,54,3,76,1,116,4,204,4,75,\n    4,140,5,46,5,131,5,31,12,21,14,26,14,91,14,37,14,202,14,0,\n    17,0,132,33,132,37,132,161,132,33,239,119,132,33,132,137,132,33,128,33,\n    255,111,132,33,132,37,132,33,128,33,222,7,168,10,122,9,92,9,29,9,\n    135,2,228,2,110,2,78,3,98,1,182,1,145,2,229,1,126,4,19,4,\n    221,4,97,4,211,5,54,5,141,5,199,5,66,6,176,12,164,14,166,14,\n    124,14,53,14,138,14,0,229,0,128,1,128,1,128,1,128,1,136,17,128,\n    1,128,1,128,1,128,1,136,17,128,1,239,255,128,1,128,1,180,9,187,\n    9,195,9,103,1,51,2,125,3,140,4,216,4,188,4,70,4,18,5,22,\n    5,54,5,179,5,13,12,197,14,203,14,199,14,206,14,202,14,0,131,128,\n    136,17,136,17,128,17,136,1,136,27,191,177,136,17,136,17,255,191,132,145,\n    132,145,132,1,132,145,128,145,124,7,153,10,200,9,136,1,198,1,57,1,\n    17,1,78,4,21,4,81,4,45,5,183,5,38,5,69,6,160,12,92,14,\n    150,14,99,14,103,14,91,14,0,225,0,255,1,255,17,252,127,239,1,137,\n    17,128,17,137,251,191,1,129,1,129,251,251,1,129,1,129,1,129,1,29,\n    7,75,10,27,9,100,9,55,13,54,6,220,1,125,2,85,1,216,1,211,\n    4,92,4,228,4,157,5,164,5,236,5,231,12,133,14,171,14,69,14,119,\n    14,57,14,0,225,192,255,145,255,145,255,145,255,129,255,191,255,145,255,129,\n    255,191,255,129,255,145,144,17,128,221,144,145,144,145,220,7,89,10,137,9,\n    155,9,202,9,233,2,173,3,44,2,57,1,214,1,184,4,46,4,58,4,\n    189,5,213,5,78,5,212,6,31,12,92,14,142,14,43,14,162,14,219,14,\n    0,190,64,136,145,136,129,128,247,136,129,136,1,136,253,254,129,128,129,136,\n    129,191,255,128,17,132,17,132,1,132,17,135,7,119,10,52,9,43,9,110,\n    9,181,9,212,3,103,1,81,1,46,3,97,2,90,3,182,4,130,4,85,\n    4,53,5,21,5,23,5,152,12,27,14,57,14,59,14,68,14,166,14,0,\n    26,0,144,65,128,65,144,119,144,65,247,193,144,95,144,65,128,65,144,65,\n    251,193,144,65,144,123,144,1,128,65,78,7,106,10,218,8,217,11,84,9,\n    71,3,40,3,130,3,230,1,171,3,189,3,102,2,236,4,220,4,104,4,\n    221,5,46,5,114,5,92,6,25,12,19,14,115,14,82,14,211,14,61,14,\n    0,23,0,254,65,254,1,255,251,254,9,254,9,254,9,252,9,254,1,222,\n    9,223,251,144,33,145,33,145,33,129,1,73,7,173,10,235,8,234,11,41,\n    9,183,9,162,13,146,6,219,1,197,3,210,2,178,3,221,2,94,1,90,\n    1,200,4,78,4,230,4,152,5,158,5,153,5,161,12,215,14,55,14,168,\n    14,108,14,202,14,0,117,128,130,1,130,9,128,9,190,13,130,249,130,9,\n    130,9,254,255,255,255,255,255,255,255,255,255,255,255,255,255,37,7,54,10,\n    65,9,87,9,78,9,35,3,123,2,21,3,119,1,81,2,25,3,17,2,\n    50,3,107,2,110,4,71,4,99,4,34,4,116,5,135,5,36,5,97,5,\n    113,6,124,12,139,14,77,14,102,14,130,14,129,14,0,215,0,128,1,128,\n    1,128,1,128,1,140,49,128,1,128,1,128,1,128,1,140,49,128,1,253,\n    255,128,1,128,1,180,9,186,9,198,9,103,1,43,2,152,3,163,4,71,\n    4,210,4,100,4,83,5,53,5,73,5,113,5,7,12,201,14,91,14,170,\n    14,195,14,90,14,0,94,64,128,1,128,1,159,249,128,73,144,9,147,73,\n    146,73,146,73,151,201,144,137,144,9,155,185,128,1,160,3,133,7,104,10,\n    201,9,178,1,212,1,234,1,67,1,180,1,132,4,42,4,157,4,85,5,\n    90,5,184,5,36,6,151,12,108,14,153,14,179,14,195,14,76,14,0,177,\n    192,160,1,128,1,159,217,144,13,144,73,147,201,146,73,146,73,147,73,148,\n    1,148,9,159,217,128,1,128,3,78,7,73,10,116,8,164,11,152,9,172,\n    9,170,2,43,2,138,1,101,2,234,2,215,4,110,4,214,4,220,5,209,\n    5,46,5,181,12,103,14,92,14,197,14,150,14,104,14,0,220,128,128,17,\n    128,1,159,185,144,9,144,137,131,201,151,201,147,201,147,201,146,9,144,9,\n    158,249,128,5,128,9,37,7,43,10,190,8,222,11,57,9,72,9,116,9,\n    199,2,71,1,30,1,110,3,183,1,184,3,78,4,235,4,98,4,213,5,\n    206,5,155,5,215,6,236,12,51,14,196,14,102,14,117,14,202,14,0,157,\n    64,128,1,128,1,150,249,148,13,144,9,147,201,146,73,146,73,135,73,144,\n    9,177,9,159,249,128,1,192,1,187,7,152,10,167,9,147,9,78,9,68,\n    9,91,3,193,2,34,3,177,2,65,1,222,1,61,2,106,4,138,4,29,\n    4,130,5,209,5,235,5,118,12,54,14,69,14,99,14,83,14,77,14,0,\n    190,192,128,3,128,1,159,121,145,9,144,9,147,201,146,73,130,73,146,201,\n    136,9,176,137,159,251,128,5,128,1,135,7,177,10,236,8,237,11,56,9,\n    163,1,62,2,38,2,149,1,33,3,227,3,194,2,27,2,136,4,216,4,\n    173,4,114,4,171,5,17,5,106,5,219,5,109,6,223,12,204,14,67,14,\n    104,14,55,14,200,14,0,29,128,128,3,128,5,159,249,208,9,148,9,155,\n    201,146,73,146,73,147,65,148,1,144,9,159,217,128,1,128,1,33,7,66,\n    10,101,8,69,11,202,9,164,9,168,2,116,1,169,3,21,1,89,1,94,\n    1,228,3,226,3,155,4,233,4,22,4,90,4,230,5,181,5,236,5,182,\n    5,83,12,105,14,92,14,115,14,163,14,65,14,0,145,192,128,1,128,1,\n    155,249,144,9,145,1,147,201,146,73,146,73,151,73,144,1,144,73,159,249,\n    128,1,128,1,168,7,152,10,53,9,172,9,24,2,34,3,215,2,40,3,\n    164,1,101,1,43,2,225,1,125,2,90,1,211,4,180,4,106,4,33,4,\n    167,5,227,5,205,5,109,5,39,6,118,12,197,14,124,14,115,14,51,14,\n    185,14,0,235,128,128,1,128,1,128,1,128,1,136,17,136,17,128,1,128,\n    1,136,17,136,17,128,1,255,191,128,1,128,1,201,9,187,9,180,9,103,\n    1,173,2,37,3,156,2,210,4,136,4,70,4,141,4,232,5,169,5,174,\n    5,135,5,3,12,204,14,206,14,195,14,205,14,193,14,0,233,128,128,33,\n    138,137,128,33,170,161,128,33,170,169,128,33,170,169,128,33,247,255,128,63,\n    170,191,128,63,128,63,24,7,42,10,67,9,193,1,17,1,60,1,211,1,\n    145,1,155,1,225,4,177,4,25,4,57,5,46,5,195,5,210,6,159,12,\n    68,14,169,14,162,14,173,14,38,14,0,158,192,136,9,162,169,136,9,168,\n    161,136,9,170,169,136,9,130,169,136,9,223,127,136,15,170,47,136,15,136,\n    3,46,7,76,10,81,8,162,11,154,9,139,9,236,13,237,6,152,1,93,\n    1,88,2,233,1,75,2,149,1,57,4,141,4,77,4,232,5,41,5,150,\n    5,242,12,221,14,104,14,20,14,108,14,166,14,0,238,192,128,41,170,161,\n    128,41,162,9,128,41,247,255,128,41,170,169,128,41,138,33,128,41,168,9,\n    128,41,128,41,155,7,187,10,129,8,100,11,41,9,18,9,148,9,139,3,\n    149,3,229,1,33,3,44,2,35,1,214,2,169,4,206,4,89,4,195,5,\n    113,5,161,5,235,6,110,12,196,14,186,14,236,14,136,14,194,14,0,26,\n    0,128,143,160,175,128,143,138,175,128,131,223,223,128,137,170,169,128,137,170,\n    169,128,137,170,33,128,137,128,137,142,7,200,10,150,9,18,9,193,9,182,\n    9,92,13,93,6,123,1,237,3,137,2,22,3,52,2,165,1,135,1,98,\n    1,158,4,53,4,126,4,174,4,50,5,197,5,89,5,67,5,24,12,74,\n    14,28,14,166,14,216,14,132,14,0,225,192,130,9,136,161,130,9,255,125,\n    130,9,170,169,130,9,168,161,130,9,170,169,130,9,170,169,130,9,130,9,\n    84,7,134,10,30,8,38,11,78,9,123,1,105,2,85,2,53,3,19,1,\n    39,1,157,1,235,2,165,1,219,4,43,4,174,4,141,4,103,5,167,5,\n    189,5,212,5,180,6,32,12,71,14,75,14,65,14,60,14,92,14,0,87,\n    192,136,255,162,255,136,255,170,255,136,239,223,239,136,129,160,137,136,129,170,\n    169,136,129,136,41,136,129,136,129,37,7,36,10,199,8,200,11,129,9,50,\n    9,107,13,91,6,138,2,67,1,181,2,21,2,209,3,165,2,147,3,145,\n    3,231,1,81,4,219,4,214,4,83,4,137,5,154,5,71,5,113,5,127,\n    12,20,14,92,14,228,14,68,14,202,14,0,33,64,130,129,168,161,130,129,\n    170,169,130,129,170,33,130,129,160,169,130,129,255,247,254,129,254,41,254,129,\n    254,129,217,7,200,10,18,9,20,9,52,9,90,2,155,3,220,1,77,1,\n    73,2,103,1,125,2,43,2,203,2,78,3,121,3,133,4,85,4,117,4,\n    113,4,119,5,104,5,55,5,132,5,116,6,247,12,54,14,36,14,40,14,\n    198,14,120,14,0,216,128,128,1,128,1,128,1,128,1,136,17,128,1,128,\n    1,128,1,128,1,136,17,128,1,255,247,128,1,128,1,187,9,180,9,204,\n    9,103,1,74,2,157,3,44,2,140,4,166,4,110,4,43,4,154,5,231,\n    5,29,5,123,5,10,12,197,14,201,14,202,14,84,14,199,14,0,158,64,\n    255,255,255,255,191,255,128,1,198,1,247,191,128,1,232,3,239,253,128,1,\n    192,43,239,255,128,127,128,127,232,7,147,10,70,9,100,1,73,1,124,1,\n    178,1,67,1,84,1,114,1,90,4,49,4,228,4,227,5,118,5,180,5,\n    170,6,62,12,59,14,148,14,200,14,50,14,194,14,0,238,128,150,73,144,\n    73,162,73,178,65,146,29,150,201,147,105,146,73,194,89,146,137,150,75,146,\n    91,144,73,146,89,219,7,89,10,51,8,100,11,65,9,202,9,194,2,109,\n    1,184,2,97,2,129,1,20,2,173,2,24,4,147,4,205,4,76,5,126,\n    5,231,5,121,12,60,14,41,14,92,14,73,14,57,14,0,236,0,128,129,\n    160,9,239,255,129,255,195,255,247,255,128,1,160,133,239,247,128,1,128,33,\n    253,251,128,1,197,17,116,7,100,10,25,8,28,11,18,9,147,9,170,9,\n    179,2,165,1,36,2,213,2,233,2,211,1,214,3,117,2,178,4,40,4,\n    134,4,164,4,177,5,142,5,167,5,210,5,122,6,62,12,225,14,231,14,\n    203,14,107,14,104,14,0,18,64,146,91,146,73,146,75,146,65,186,73,144,\n    9,210,233,147,89,150,73,146,73,144,75,130,73,150,65,146,9,225,7,195,\n    10,148,9,85,9,114,9,189,9,167,1,203,3,71,3,170,2,177,2,104,\n    2,145,3,72,3,222,2,53,4,226,4,133,4,202,4,75,5,97,5,216,\n    5,155,5,127,12,201,14,149,14,120,14,92,14,179,14,0,33,0,128,1,\n    128,129,253,191,130,1,136,1,247,251,130,1,184,1,251,191,128,1,149,69,\n    255,255,255,255,255,255,45,7,57,10,82,8,109,11,163,9,90,2,188,3,\n    100,2,115,2,66,3,142,1,149,2,172,2,81,1,178,2,94,4,190,4,\n    74,4,126,4,113,5,44,5,30,5,167,5,28,6,193,12,50,14,62,14,\n    103,14,102,14,49,14,0,18,64,146,193,146,73,146,73,182,75,176,203,162,\n    11,178,79,146,67,130,223,146,95,146,223,146,95,150,79,178,79,65,7,97,\n    10,235,8,28,11,202,9,140,13,141,6,84,1,74,1,91,2,130,1,162,\n    3,129,1,75,2,147,2,103,1,37,2,138,4,186,4,216,4,133,4,165,\n    5,52,5,122,5,116,5,108,12,92,14,134,14,233,14,76,14,236,14,0,\n    17,0,132,1,128,1,251,239,132,1,193,69,253,255,128,1,128,129,239,251,\n    128,1,129,97,247,191,130,1,192,1,78,7,71,10,157,9,73,9,88,1,\n    218,3,70,3,125,2,181,1,114,1,116,1,59,3,236,2,119,3,117,3,\n    161,4,237,4,68,4,76,4,75,5,179,5,147,5,131,5,26,6,223,12,\n    153,14,110,14,105,14,98,14,151,14,0,213,0,128,1,128,1,128,1,128,\n    1,140,49,128,1,129,1,128,129,128,1,140,49,128,1,239,255,128,1,128,\n    1,180,9,187,9,195,9,120,1,145,2,166,3,97,2,148,3,125,4,179,\n    4,88,4,215,4,50,4,181,5,154,5,49,5,46,5,103,5,6,12,85,\n    14,199,14,91,14,170,14,84,14,0,174,128,128,1,128,1,128,1,128,1,\n    128,1,192,33,230,55,239,243,207,243,255,241,255,255,255,255,255,255,255,255,\n    140,7,124,10,131,9,66,1,72,1,101,1,46,1,28,1,39,1,19,1,\n    76,1,173,4,141,4,81,4,59,4,41,5,23,5,61,5,36,5,109,6,\n    1,12,139,14,125,14,142,14,145,14,163,14,0,236,128,255,241,254,33,240,\n    225,248,197,248,135,192,1,216,5,204,1,222,1,220,1,252,7,255,151,255,\n    199,255,231,52,7,99,10,131,8,146,11,126,9,204,9,40,13,41,6,182,\n    1,105,1,108,1,152,2,54,2,186,1,101,1,158,1,168,4,103,4,170,\n    4,134,4,107,5,202,5,61,5,169,5,178,12,58,14,24,14,189,14,25,\n    14,145,14,0,49,64,255,255,243,255,131,247,129,247,129,247,129,227,128,231,\n    128,247,128,71,192,95,224,79,224,7,244,55,240,103,235,7,170,10,92,8,\n    76,11,220,9,212,9,229,9,180,2,184,1,154,2,117,3,70,1,231,1,\n    236,2,203,1,108,2,232,4,102,4,81,4,124,4,86,5,109,5,182,5,\n    202,5,132,6,59,12,103,14,157,14,122,14,75,14,139,14,0,219,0,224,\n    1,248,1,252,1,248,1,240,1,240,1,254,1,254,1,248,1,255,145,255,\n    243,255,231,255,231,255,255,23,7,20,10,150,13,149,6,104,2,137,3,123,\n    3,59,2,124,3,77,1,42,3,56,1,43,3,91,3,39,4,22,4,71,\n    4,75,4,157,5,72,5,105,5,69,5,18,12,35,14,118,14,218,14,205,\n    14,186,14,0,221,192,128,127,129,255,128,255,160,95,224,31,224,15,224,31,\n    136,15,156,1,191,9,191,123,159,123,131,251,227,255,158,7,156,10,18,8,\n    177,11,189,9,87,3,70,3,184,3,135,2,65,1,151,2,34,2,211,1,\n    33,3,116,1,22,1,107,4,19,4,115,4,24,4,118,5,170,5,106,5,\n    155,5,102,6,245,12,108,14,186,14,82,14,195,14,149,14,0,28,64,255,\n    7,248,1,248,7,248,1,252,7,248,7,248,1,248,1,252,193,252,241,228,\n    247,134,255,128,255,167,255,133,7,199,10,214,8,213,11,77,9,45,13,46,\n    6,73,1,182,2,227,3,78,2,196,3,54,3,194,1,126,1,74,2,90,\n    2,151,3,173,4,174,4,87,4,179,4,75,5,89,5,166,5,58,5,192,\n    12,184,14,190,14,94,14,198,14,110,14,0,30,64,255,1,188,1,176,9,\n    176,1,128,17,152,1,136,49,128,241,163,243,167,249,191,255,255,255,255,255,\n    255,255,163,7,145,10,83,9,65,9,107,9,108,2,82,3,53,1,90,3,\n    92,3,71,3,75,1,109,3,25,1,89,2,126,2,148,4,85,4,57,4,\n    62,4,164,5,88,5,78,5,113,5,58,6,193,12,50,14,162,14,36,14,\n    136,14,100,14,0,210,0,128,1,128,1,128,1,128,1,136,17,136,17,129,\n    1,128,129,136,17,136,17,128,1,253,255,128,1,128,1,180,9,187,9,198,\n    9,120,1,234,2,18,3,115,2,82,3,165,4,41,4,145,4,55,4,172,\n    4,135,5,190,5,214,5,132,5,163,5,4,12,136,14,100,14,91,14,148,\n    14,119,14,0,30,128,128,1,128,1,128,1,128,1,156,57,142,113,190,125,\n    254,255,132,33,132,33,132,33,132,33,196,35,128,1,146,7,234,10,135,9,\n    182,1,237,1,145,1,150,1,236,1,98,1,183,1,162,1,20,1,37,4,\n    214,4,217,4,103,4,104,5,212,5,203,5,174,5,18,6,142,12,84,14,\n    118,14,154,14,83,14,132,14,0,174,128,128,1,128,1,128,1,128,1,142,\n    113,128,1,184,29,128,1,222,127,142,113,202,83,202,83,203,211,128,1,218,\n    7,232,10,162,8,146,11,100,9,88,1,134,2,167,1,50,2,233,1,60,\n    2,38,1,36,1,181,2,55,4,142,4,103,4,225,4,45,5,57,5,110,\n    5,238,5,14,12,115,14,177,14,84,14,164,14,124,14,0,238,128,128,1,\n    147,201,144,9,144,9,144,9,136,17,232,23,254,127,254,255,192,3,128,1,\n    128,1,128,1,128,1,178,7,151,10,115,8,28,11,19,9,25,9,22,9,\n    26,2,91,2,185,2,173,1,102,3,20,3,77,3,85,3,69,1,135,3,\n    101,4,170,4,104,4,87,4,219,5,82,5,50,5,58,5,180,6,125,12,\n    107,14,161,14,39,14,152,14,157,14,0,107,0,128,1,128,1,128,1,154,\n    121,218,255,132,33,132,33,190,125,130,65,128,1,128,1,128,1,248,31,128,\n    1,126,7,142,10,129,9,228,9,235,9,237,9,69,13,85,6,59,1,204,\n    2,113,2,218,1,215,2,49,1,164,3,231,1,226,2,42,3,158,3,22,\n    4,46,4,232,4,230,4,123,5,100,5,55,5,17,5,14,12,106,14,134,\n    14,222,14,219,14,221,14,0,238,128,128,1,144,9,159,249,190,125,136,17,\n    222,127,140,49,132,33,128,1,144,9,144,9,128,1,128,1,128,1,129,7,\n    98,10,46,8,93,11,65,9,213,3,18,1,19,1,186,2,157,2,119,3,\n    197,2,177,1,184,2,42,1,212,2,41,4,166,4,88,4,118,4,142,5,\n    152,5,141,5,113,5,153,6,91,12,60,14,99,14,55,14,35,14,70,14,\n    0,238,128,128,1,200,19,206,115,200,19,222,255,160,5,172,53,160,5,128,\n    1,160,5,160,5,160,5,163,197,128,1,99,7,87,10,67,8,27,11,129,\n    9,161,9,50,2,72,3,203,2,209,2,39,3,183,2,171,1,28,1,51,\n    2,76,2,20,2,66,4,19,4,157,4,198,4,22,5,211,5,61,5,44,\n    5,93,12,123,14,75,14,58,14,216,14,54,14,0,238,128,128,1,188,61,\n    128,1,152,25,192,3,192,3,199,227,222,255,128,1,136,17,200,19,192,3,\n    192,3,128,1,161,7,130,10,59,9,21,9,203,3,86,3,167,1,92,2,\n    182,1,66,2,102,3,23,1,174,1,154,2,166,1,38,4,24,4,107,4,\n    162,4,19,5,55,5,41,5,189,5,199,6,31,12,42,14,97,14,117,14,\n    119,14,187,14,0,212,0,128,1,128,1,128,1,128,1,136,17,128,1,129,\n    1,128,129,128,1,136,17,128,1,255,191,128,1,128,1,180,9,187,9,201,\n    9,120,1,177,2,105,3,106,2,121,3,109,2,19,4,39,4,22,4,138,\n    4,115,4,219,5,163,5,38,5,235,5,231,5,4,12,91,14,193,14,195,\n    14,204,14,136,14,0,17,64,160,131,172,225,168,9,168,57,168,41,168,171,\n    136,33,251,239,130,1,174,139,160,129,191,255,128,3,255,255,218,7,220,10,\n    210,9,133,1,215,1,45,1,148,1,120,1,118,1,185,1,156,1,62,1,\n    89,1,209,4,25,4,46,4,91,4,219,5,187,5,217,5,65,5,51,6,\n    222,12,52,14,82,14,137,14,68,14,84,14,0,27,128,160,1,184,251,128,\n    131,226,191,128,163,187,171,160,35,176,43,128,43,254,251,130,35,179,169,136,\n    11,255,255,129,7,167,10,209,8,188,11,50,9,19,1,145,2,141,2,101,\n    1,150,2,67,2,115,1,178,1,124,1,118,2,55,4,177,4,93,4,206,\n    4,109,5,146,5,179,5,132,5,90,12,200,14,230,14,154,14,163,14,195,\n    14,0,29,128,168,3,171,187,160,171,160,35,128,3,142,129,128,129,251,173,\n    136,43,168,171,162,161,190,251,130,3,255,255,217,7,180,10,145,8,193,11,\n    211,9,169,3,123,3,53,3,218,2,88,2,84,2,92,1,86,3,118,1,\n    167,1,185,2,163,4,61,4,165,4,55,4,19,5,89,5,75,5,146,5,\n    54,6,229,12,104,14,56,14,232,14,94,14,200,14,0,179,192,160,1,171,\n    131,136,1,235,47,136,35,190,59,128,43,255,235,136,9,170,11,170,3,186,\n    191,130,3,255,255,149,7,150,10,141,9,22,9,117,9,20,9,104,1,88,\n    3,201,1,21,3,55,3,44,2,154,1,72,1,171,2,23,1,103,2,42,\n    4,119,4,86,4,37,4,170,5,173,5,116,5,186,5,1,12,94,14,122,\n    14,68,14,178,14,138,14,0,125,64,168,3,171,251,160,131,175,187,130,35,\n    162,111,128,171,248,169,160,43,170,41,136,9,187,249,128,3,255,255,221,7,\n    220,10,217,8,214,11,123,9,93,1,152,1,197,3,55,2,185,3,91,3,\n    29,1,150,2,168,3,121,2,205,1,88,4,67,4,51,4,81,4,190,5,\n    99,5,118,5,187,5,189,6,43,12,75,14,30,14,198,14,18,14,230,14,\n    0,97,192,136,3,224,43,136,43,187,171,162,163,174,185,136,129,254,251,128,\n    131,175,191,168,131,168,171,162,9,255,253,109,7,155,10,161,8,148,11,50,\n    9,18,9,217,2,183,3,169,2,222,2,221,3,29,3,43,2,238,1,41,\n    2,145,2,77,2,56,4,193,4,199,4,203,4,21,5,54,5,38,5,40,\n    5,71,12,229,14,168,14,58,14,44,14,180,14,0,17,0,138,35,234,169,\n    136,137,184,251,160,163,162,171,162,169,170,171,136,41,139,169,130,43,175,235,\n    128,11,255,255,173,7,189,10,103,9,215,9,81,9,163,3,55,1,77,3,\n    150,1,193,3,171,2,89,1,219,1,177,2,84,2,93,2,28,4,109,4,\n    211,4,18,4,65,5,213,5,24,5,145,5,51,6,222,12,167,14,148,14,\n    230,14,142,14,154,14,0,210,0,128,1,128,1,128,1,128,1,140,49,128,\n    1,129,1,128,129,128,1,140,49,128,1,255,247,128,1,128,1,180,9,186,\n    9,120,1,22,2,149,3,30,2,86,3,72,2,238,4,217,4,167,4,204,\n    4,65,4,221,5,150,5,68,5,182,5,62,5,7,12,195,14,196,14,205,\n    14,84,14,85,14,0\n};\n\n/* ------------------------------------------------------------ constantes */\n#define FASES       64\n#define NOVO        176     /* tiles 176..234: cópia da fonte (as paredes usam 0..168) */\n#define HORIZONTE   144     /* linha da tela na altura dos olhos */\n#define RAIO         72     /* metade do corpo do jogador: 72/256 de célula */\n#define MAX_OBJ      40\n#define MAX_TIRO      6\n#define COLUNAS_E ((char*)0x3000)   /* colunas prontas para o lado esquerdo do tile (x 13) */\n#define COLUNAS_D ((char*)0x4800)   /* idem, lado direito */\n\n/* tipos de célula do mapa */\n#define LIVRE 0\n#define PAREDE 1\n#define PAINEL 2\n#define SEGREDO 3\n#define PORTA 4\n#define PORTA_A 5\n#define PORTA_B 6\n#define SAIDA 7\n\n/* tipos de objeto: 1 a 3 são os inimigos da fase; o resto são itens */\n#define O_KIT 4\n#define O_PILHA 5\n#define O_ESPECIAL 6\n#define O_CHAVE_A 7\n#define O_CHAVE_B 8\n\n/* estados de um inimigo */\n#define DORME 0\n#define CACA 1\n#define PREPARA 2\n\n/* classe (página de colunas prontas) por tipo de célula e lado, e paleta por tipo */\nconst char CELULA[6] = { PORTA, PORTA_A, PORTA_B, SAIDA, SEGREDO, PAINEL };   /* objetos 9 a 14 */\nconst char BIT_X[8] = { 128, 64, 32, 16, 8, 4, 2, 1 };\nconst char CLASSE[16] = { 0x36,0x36, 0x33,0x36, 0x39,0x3C, 0x33,0x36, 0x3F,0x3F, 0x42,0x42, 0x30,0x30, 0x42,0x42 };\nconst char PALETA[8]  = { 0, 0, 1, 0, 2, 3, 3, 2 };\n/* cor principal, cor da faixa, começo e fim da faixa (em 1/16 da meia altura) */\nconst char ESPEC[32] = { 3,3,0,0,  1,3,9,11,  2,3,9,11,  1,2,3,8,  2,3,3,8,  1,3,12,16,  2,1,5,9,  1,1,0,0 };\n\n/* ------------------------------------------------------------ variáveis do motor */\nchar mapa[256];            /* o andar: um tipo de célula por posição (y*16 + x) */\nchar visto[256];           /* células que algum raio já tocou */\nchar atrib[64];            /* paleta já gravada em cada coluna das duas páginas */\nchar folga0; char alt[66];   char folga1; char plano[66];\nchar folga2; char alvo[66];  char folga3; char tipo[66];\nchar PTL[256]; char PTH[256];\nchar DLO[152]; char DHI[152];   /* 131072 / n: tempo de um raio para cruzar uma célula */\nchar REC[256];                  /* 13568 / n: distância vira altura */\nchar QLO[511]; char QHI[511];   /* n*n/4: multiplicar vira subtrair (capítulo 29) */\nint px; int py;            /* posição do jogador: 256 = uma célula */\nchar ang;                  /* 0..255 = uma volta; 0 = leste, 64 = sul */\nchar celula; char pagina;\nint cs; int sn; int rx0; int ry0; int sx0; int sy0;\n\n/* ------------------------------------------------------------ variáveis do jogo */\nchar fase; char vida; char escudo; char energia; char arma; char armas; char chaves;\nchar recarga; char nobj; char vivos; char chefe; char fim_fase; char dor;\nchar ox[MAX_OBJ]; char oy[MAX_OBJ];          /* parte fracionária */\nchar ocx[MAX_OBJ]; char ocy[MAX_OBJ];        /* célula */\nchar ot[MAX_OBJ]; char ovida[MAX_OBJ]; char oest[MAX_OBJ]; char ocont[MAX_OBJ];\nint  otela[MAX_OBJ]; char oalt[MAX_OBJ];     /* posição e tamanho na última imagem */\nint  vaix[4]; int vaiy[4];\nint  tx[MAX_TIRO]; int ty[MAX_TIRO]; int tvx[MAX_TIRO]; int tvy[MAX_TIRO]; char tvida[MAX_TIRO]; char tdano[MAX_TIRO];\nchar fx[4]; char fy[4]; char fvida[4];       /* faíscas de explosão, em pixels */\nchar ordem[MAX_OBJ]; char nordem; char dobro_h[MAX_OBJ];\nchar quadro_antes; char passou; char apertou; char segura;\nchar vez; char msg_tempo; char hud_suja; char clarao; char passo_som;\nunsigned int pontos; unsigned int abatidos;\nchar trio[3];\n\n/* ============================================================ MOTOR 3D */\n\n/* Um raio: anda no mapa de linha em linha da grade (DDA) até bater. Entrada:\n * $20/$21 e $22/$23 = componentes do raio, $34 = coluna. A altura da parede é\n * |raio| * K / distância até o PLANO da parede, então não há olho de peixe. */\nvoid lancar(void) {\n    asm(\n        \"LDA $20+1\\n\" /* componente do raio: sinal e modulo */\n        \"BMI @nx\\n\"\n        \"LDA #1\\n\"\n        \"STA $32\\n\"\n        \"LDA _px\\n\"\n        \"EOR #$FF\\n\"\n        \"STA $39\\n\" /* falta ate a proxima linha da grade */\n        \"LDA $20\\n\"\n        \"ASL A\\n\"\n        \"LDA $20+1\\n\"\n        \"ROL A\\n\"\n        \"BRA @mx\\n\"\n        \"@nx: LDA #255\\n\"\n        \"STA $32\\n\"\n        \"LDA _px\\n\"\n        \"STA $39\\n\"\n        \"LDA #0\\n\"\n        \"SUB $20\\n\"\n        \"STA $3A\\n\"\n        \"LDA #0\\n\"\n        \"SBC $20+1\\n\"\n        \"ASL $3A\\n\"\n        \"ROL A\\n\"\n        \"@mx: STA $28\\n\"\n        \"TAX\\n\"\n        \"LDA _DLO,X\\n\" /* tempo para cruzar uma celula inteira */\n        \"STA $2E\\n\"\n        \"LDA _DHI,X\\n\"\n        \"STA $2E+1\\n\"\n        \"LDA $39\\n\" /* $39 x $2E: diferenca de quadrados */\n        \"SUB $2E\\n\"\n        \"BCS @p1\\n\"\n        \"EOR #$FF\\n\"\n        \"ADD #1\\n\"\n        \"@p1: TAY\\n\"\n        \"LDA $39\\n\"\n        \"ADD $2E\\n\"\n        \"TAX\\n\"\n        \"BCS @g1\\n\"\n        \"LDA _QLO,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"LDA _QHI,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"BRA @f1\\n\"\n        \"@g1: LDA _QLO+256,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"LDA _QHI+256,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"@f1:\\n\"\n        \"STA $2A\\n\"\n        \"LDA $39\\n\" /* $39 x $2E+1: diferenca de quadrados */\n        \"SUB $2E+1\\n\"\n        \"BCS @p2\\n\"\n        \"EOR #$FF\\n\"\n        \"ADD #1\\n\"\n        \"@p2: TAY\\n\"\n        \"LDA $39\\n\"\n        \"ADD $2E+1\\n\"\n        \"TAX\\n\"\n        \"BCS @g2\\n\"\n        \"LDA _QLO,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"STA $3A\\n\"\n        \"LDA _QHI,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"BRA @f2\\n\"\n        \"@g2: LDA _QLO+256,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"STA $3A\\n\"\n        \"LDA _QHI+256,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"@f2:\\n\"\n        \"STA $2A+1\\n\"\n        \"LDA $2A\\n\" /* tempo ate a primeira linha */\n        \"ADD $3A\\n\"\n        \"STA $2A\\n\"\n        \"BCC @sx\\n\"\n        \"INC $2A+1\\n\"\n        \"@sx:\\n\"\n        \"LDA $22+1\\n\" /* componente do raio: sinal e modulo */\n        \"BMI @ny\\n\"\n        \"LDA #16\\n\"\n        \"STA $33\\n\"\n        \"LDA _py\\n\"\n        \"EOR #$FF\\n\"\n        \"STA $39\\n\" /* falta ate a proxima linha da grade */\n        \"LDA $22\\n\"\n        \"ASL A\\n\"\n        \"LDA $22+1\\n\"\n        \"ROL A\\n\"\n        \"BRA @my\\n\"\n        \"@ny: LDA #240\\n\"\n        \"STA $33\\n\"\n        \"LDA _py\\n\"\n        \"STA $39\\n\"\n        \"LDA #0\\n\"\n        \"SUB $22\\n\"\n        \"STA $3A\\n\"\n        \"LDA #0\\n\"\n        \"SBC $22+1\\n\"\n        \"ASL $3A\\n\"\n        \"ROL A\\n\"\n        \"@my: STA $29\\n\"\n        \"TAX\\n\"\n        \"LDA _DLO,X\\n\" /* tempo para cruzar uma celula inteira */\n        \"STA $30\\n\"\n        \"LDA _DHI,X\\n\"\n        \"STA $30+1\\n\"\n        \"LDA $39\\n\" /* $39 x $30: diferenca de quadrados */\n        \"SUB $30\\n\"\n        \"BCS @p3\\n\"\n        \"EOR #$FF\\n\"\n        \"ADD #1\\n\"\n        \"@p3: TAY\\n\"\n        \"LDA $39\\n\"\n        \"ADD $30\\n\"\n        \"TAX\\n\"\n        \"BCS @g3\\n\"\n        \"LDA _QLO,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"LDA _QHI,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"BRA @f3\\n\"\n        \"@g3: LDA _QLO+256,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"LDA _QHI+256,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"@f3:\\n\"\n        \"STA $2C\\n\"\n        \"LDA $39\\n\" /* $39 x $30+1: diferenca de quadrados */\n        \"SUB $30+1\\n\"\n        \"BCS @p4\\n\"\n        \"EOR #$FF\\n\"\n        \"ADD #1\\n\"\n        \"@p4: TAY\\n\"\n        \"LDA $39\\n\"\n        \"ADD $30+1\\n\"\n        \"TAX\\n\"\n        \"BCS @g4\\n\"\n        \"LDA _QLO,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"STA $3A\\n\"\n        \"LDA _QHI,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"BRA @f4\\n\"\n        \"@g4: LDA _QLO+256,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"STA $3A\\n\"\n        \"LDA _QHI+256,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"@f4:\\n\"\n        \"STA $2C+1\\n\"\n        \"LDA $2C\\n\" /* tempo ate a primeira linha */\n        \"ADD $3A\\n\"\n        \"STA $2C\\n\"\n        \"BCC @sy\\n\"\n        \"INC $2C+1\\n\"\n        \"@sy:\\n\"\n        \"LDX _celula\\n\"\n        \"@anda: LDA $2A\\n\" /* qual linha da grade vem antes, a de x ou a de y? */\n        \"CMP $2C\\n\"\n        \"LDA $2B\\n\"\n        \"SBC $2D\\n\"\n        \"BCS @em_y\\n\"\n        \"TXA\\n\"\n        \"ADD $32\\n\"\n        \"TAX\\n\"\n        \"LDA _mapa,X\\n\"\n        \"BNE @bate_x\\n\"\n        \"LDA $2A\\n\"\n        \"ADD $2E\\n\"\n        \"STA $2A\\n\"\n        \"LDA $2A+1\\n\"\n        \"ADC $2E+1\\n\"\n        \"STA $2A+1\\n\"\n        \"BRA @anda\\n\"\n        \"@em_y: TXA\\n\"\n        \"ADD $33\\n\"\n        \"TAX\\n\"\n        \"LDA _mapa,X\\n\"\n        \"BNE @bate_y\\n\"\n        \"LDA $2C\\n\"\n        \"ADD $30\\n\"\n        \"STA $2C\\n\"\n        \"LDA $2C+1\\n\"\n        \"ADC $30+1\\n\"\n        \"STA $2C+1\\n\"\n        \"BRA @anda\\n\"\n        \"@bate_x: STX $3B\\n\" /* parede de lado x: distancia ate o plano */\n        \"STA $3C\\n\"\n        \"TXA\\n\"\n        \"AND #15\\n\"\n        \"STA $35\\n\"\n        \"LDX $28\\n\"\n        \"STX $3D\\n\"\n        \"LDY $32\\n\"\n        \"BMI @x_menos\\n\"\n        \"LDA #0\\n\"\n        \"SUB _px\\n\"\n        \"STA $36\\n\"\n        \"LDA $35\\n\"\n        \"SBC _px+1\\n\"\n        \"BRA @dist\\n\"\n        \"@x_menos: LDA _px\\n\"\n        \"STA $36\\n\"\n        \"LDA _px+1\\n\"\n        \"CLC\\n\"\n        \"SBC $35\\n\"\n        \"BRA @dist\\n\"\n        \"@bate_y: STX $3B\\n\" /* parede de lado y */\n        \"STA $3C\\n\"\n        \"TXA\\n\"\n        \"LSR A\\n\"\n        \"LSR A\\n\"\n        \"LSR A\\n\"\n        \"LSR A\\n\"\n        \"STA $35\\n\"\n        \"LDX $29\\n\"\n        \"STX $3D\\n\"\n        \"LDY $33\\n\"\n        \"BMI @y_menos\\n\"\n        \"LDA #0\\n\"\n        \"SUB _py\\n\"\n        \"STA $36\\n\"\n        \"LDA $35\\n\"\n        \"SBC _py+1\\n\"\n        \"BRA @lado\\n\"\n        \"@y_menos: LDA _py\\n\"\n        \"STA $36\\n\"\n        \"LDA _py+1\\n\"\n        \"CLC\\n\"\n        \"SBC $35\\n\"\n        \"@lado: TAY\\n\"\n        \"LDA $35\\n\"\n        \"ORA #16\\n\"\n        \"STA $35\\n\"\n        \"TYA\\n\"\n        \"@dist: BNE @longe\\n\" /* altura = |r| * K / distancia, em tres faixas */\n        \"LDX $36\\n\"\n        \"CPX #64\\n\"\n        \"BCS @j0\\n\"\n        \"LDX #64\\n\"\n        \"@j0: LDA _REC,X\\n\"\n        \"STA $38\\n\"\n        \"LDA $3D\\n\" /* $3D x $38: diferenca de quadrados */\n        \"SUB $38\\n\"\n        \"BCS @p5\\n\"\n        \"EOR #$FF\\n\"\n        \"ADD #1\\n\"\n        \"@p5: TAY\\n\"\n        \"LDA $3D\\n\"\n        \"ADD $38\\n\"\n        \"TAX\\n\"\n        \"BCS @g5\\n\"\n        \"LDA _QLO,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"STA $3A\\n\"\n        \"LDA _QHI,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"BRA @f5\\n\"\n        \"@g5: LDA _QLO+256,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"STA $3A\\n\"\n        \"LDA _QHI+256,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"@f5:\\n\"\n        \"ASL $3A\\n\"\n        \"ROL A\\n\"\n        \"JMP @fim\\n\"\n        \"@longe: CMP #4\\n\"\n        \"BCS @muito\\n\"\n        \"LSR A\\n\"\n        \"ROR $36\\n\"\n        \"LSR A\\n\"\n        \"ROR $36\\n\"\n        \"LDX $36\\n\"\n        \"LDA _REC,X\\n\"\n        \"STA $38\\n\"\n        \"LDA $3D\\n\" /* $3D x $38: diferenca de quadrados */\n        \"SUB $38\\n\"\n        \"BCS @p6\\n\"\n        \"EOR #$FF\\n\"\n        \"ADD #1\\n\"\n        \"@p6: TAY\\n\"\n        \"LDA $3D\\n\"\n        \"ADD $38\\n\"\n        \"TAX\\n\"\n        \"BCS @g6\\n\"\n        \"LDA _QLO,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"LDA _QHI,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"BRA @f6\\n\"\n        \"@g6: LDA _QLO+256,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"LDA _QHI+256,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"@f6:\\n\"\n        \"LSR A\\n\"\n        \"JMP @fim\\n\"\n        \"@muito: LSR A\\n\"\n        \"ROR $36\\n\"\n        \"LSR A\\n\"\n        \"ROR $36\\n\"\n        \"LSR A\\n\"\n        \"ROR $36\\n\"\n        \"LSR A\\n\"\n        \"ROR $36\\n\"\n        \"LDX $36\\n\"\n        \"LDA _REC,X\\n\"\n        \"STA $38\\n\"\n        \"LDA $3D\\n\" /* $3D x $38: diferenca de quadrados */\n        \"SUB $38\\n\"\n        \"BCS @p7\\n\"\n        \"EOR #$FF\\n\"\n        \"ADD #1\\n\"\n        \"@p7: TAY\\n\"\n        \"LDA $3D\\n\"\n        \"ADD $38\\n\"\n        \"TAX\\n\"\n        \"BCS @g7\\n\"\n        \"LDA _QLO,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"LDA _QHI,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"BRA @f7\\n\"\n        \"@g7: LDA _QLO+256,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"LDA _QHI+256,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"@f7:\\n\"\n        \"LSR A\\n\"\n        \"LSR A\\n\"\n        \"LSR A\\n\"\n        \"@fim: LDX $34\\n\"\n        \"STA _alt,X\\n\"\n        \"LDA $35\\n\"\n        \"STA _plano,X\\n\"\n        \"LDA $3B\\n\"\n        \"STA _alvo,X\\n\"\n        \"TAY\\n\"\n        \"LDA #1\\n\"\n        \"STA _visto,Y\\n\" /* o mapa da pausa mostra o que ja foi visto */\n        \"LDA $3C\\n\"\n        \"STA _tipo,X\\n\");\n}\n\n/* 64 colunas. Só as pares são sempre lançadas: numa mesma parede a altura varia\n * em linha reta, e a coluna do meio é a média exata das vizinhas. */\nvoid varrer(void) {\n    asm(\n        \"LDA #0\\n\"\n        \"STA $34\\n\"\n        \"@par: JSR _lancar\\n\" /* primeiro as colunas pares */\n        \"LDA $20\\n\"\n        \"ADD $40\\n\"\n        \"STA $20\\n\"\n        \"LDA $20+1\\n\"\n        \"ADC $40+1\\n\"\n        \"STA $20+1\\n\"\n        \"LDA $22\\n\"\n        \"ADD $42\\n\"\n        \"STA $22\\n\"\n        \"LDA $22+1\\n\"\n        \"ADC $42+1\\n\"\n        \"STA $22+1\\n\"\n        \"LDA $34\\n\"\n        \"ADD #2\\n\"\n        \"STA $34\\n\"\n        \"CMP #66\\n\"\n        \"BNE @par\\n\"\n        \"LDA $44\\n\" /* volta para a coluna 1 */\n        \"ADD $24\\n\"\n        \"STA $20\\n\"\n        \"LDA $45\\n\"\n        \"ADC $25\\n\"\n        \"STA $21\\n\"\n        \"LDA $46\\n\"\n        \"ADD $26\\n\"\n        \"STA $22\\n\"\n        \"LDA $47\\n\"\n        \"ADC $27\\n\"\n        \"STA $23\\n\"\n        \"LDX #1\\n\"\n        \"STX $34\\n\"\n        \"JMP @impar\\n\"\n        \"@lanca: STX $34\\n\" /* paredes diferentes: lanca o raio do meio */\n        \"JSR _lancar\\n\"\n        \"JMP @prox\\n\"\n        \"@impar: LDA _plano-1,X\\n\" /* mesma parede dos dois lados: a altura e a media exata */\n        \"CMP _plano+1,X\\n\"\n        \"BNE @lanca\\n\"\n        \"STA _plano,X\\n\"\n        \"LDA _tipo-1,X\\n\"\n        \"CMP _tipo+1,X\\n\"\n        \"BNE @lanca\\n\"\n        \"STA _tipo,X\\n\"\n        \"LDA _alvo+1,X\\n\"\n        \"STA _alvo,X\\n\"\n        \"LDA _alt-1,X\\n\"\n        \"ADD _alt+1,X\\n\"\n        \"ROR A\\n\"\n        \"STA _alt,X\\n\"\n        \"@prox: LDA $20\\n\"\n        \"ADD $40\\n\"\n        \"STA $20\\n\"\n        \"LDA $20+1\\n\"\n        \"ADC $40+1\\n\"\n        \"STA $20+1\\n\"\n        \"LDA $22\\n\"\n        \"ADD $42\\n\"\n        \"STA $22\\n\"\n        \"LDA $22+1\\n\"\n        \"ADC $42+1\\n\"\n        \"STA $22+1\\n\"\n        \"LDX $34\\n\"\n        \"INX\\n\"\n        \"INX\\n\"\n        \"CPX #65\\n\"\n        \"BEQ @fim\\n\"\n        \"STX $34\\n\"\n        \"JMP @impar\\n\"\n        \"@fim:\\n\");\n}\n\n/* Cada tile junta duas colunas de 4 pixels: tile = 13 * esquerda + direita. As\n * colunas prontas estão na RAM; a metade de baixo é a de cima espelhada. */\nvoid compor(void) {\n    folga2 = alvo[0];\n    asm(\n        \"LDA #64\\n\"\n        \"STA VRAM_INC\\n\"\n        \"LDX #0\\n\"\n        \"@col: STX $34\\n\"\n        \"LDY _alt,X\\n\"\n        \"LDA _PTL,Y\\n\"\n        \"STA $50\\n\"\n        \"LDA _tipo,X\\n\" /* classe = tipo da parede + lado */\n        \"ASL A\\n\"\n        \"LDY _plano,X\\n\"\n        \"CPY #16\\n\"\n        \"ADC #0\\n\"\n        \"TAY\\n\"\n        \"LDA _alvo,X\\n\"\n        \"CMP _alvo-1,X\\n\"\n        \"BEQ @c50\\n\"\n        \"LDY #0\\n\"\n        \"@c50: LDA _CLASSE,Y\\n\"\n        \"LDY _alt,X\\n\"\n        \"ADD _PTH,Y\\n\"\n        \"STA $50+1\\n\"\n        \"LDY _alt+1,X\\n\"\n        \"LDA _PTL,Y\\n\"\n        \"STA $52\\n\"\n        \"LDA _tipo+1,X\\n\" /* classe = tipo da parede + lado */\n        \"ASL A\\n\"\n        \"LDY _plano+1,X\\n\"\n        \"CPY #16\\n\"\n        \"ADC #0\\n\"\n        \"TAY\\n\"\n        \"LDA _alvo+1,X\\n\"\n        \"CMP _alvo+1-1,X\\n\"\n        \"BEQ @c52\\n\"\n        \"LDY #0\\n\"\n        \"@c52: LDA _CLASSE,Y\\n\"\n        \"LDY _alt+1,X\\n\"\n        \"ADD _PTH,Y\\n\"\n        \"ADD #24\\n\"\n        \"STA $52+1\\n\"\n        \"TXA\\n\"\n        \"LSR A\\n\"\n        \"ORA _pagina\\n\"\n        \"STA $3E\\n\" /* coluna no tilemap (pagina escondida) */\n        \"LDA #$21\\n\"\n        \"STA VRAM_ADDR_HI\\n\"\n        \"LDA $3E\\n\"\n        \"ORA #$80\\n\"\n        \"STA VRAM_ADDR_LO\\n\"\n        \"LDY #0\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $60\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $61\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $62\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $63\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $64\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $65\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $66\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $67\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $68\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $69\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $6A\\n\"\n        \"INY\\n\"\n        \"LDA ($50),Y\\n\"\n        \"ADD ($52),Y\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA $6B\\n\"\n        \"LDA $6B\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $6A\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $69\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $68\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $67\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $66\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $65\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $64\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $63\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $62\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $61\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDA $60\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"LDX $34\\n\"\n        \"LDY _tipo,X\\n\" /* paleta da coluna: so regrava se mudou */\n        \"LDA _PALETA,Y\\n\"\n        \"LDY $3E\\n\"\n        \"CMP _atrib,Y\\n\"\n        \"BEQ @igual\\n\"\n        \"STA _atrib,Y\\n\"\n        \"LDY #$31\\n\"\n        \"STY VRAM_ADDR_HI\\n\"\n        \"LDY $3E\\n\"\n        \"PHA\\n\"\n        \"TYA\\n\"\n        \"ORA #$80\\n\"\n        \"STA VRAM_ADDR_LO\\n\"\n        \"PLA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"ORA #$80\\n\" /* metade de baixo: tiles espelhados na vertical */\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"STA VRAM_DATA\\n\"\n        \"@igual: INX\\n\"\n        \"INX\\n\"\n        \"CPX #64\\n\"\n        \"BEQ @fim\\n\"\n        \"JMP @col\\n\"\n        \"@fim: LDA #1\\n\"\n        \"STA VRAM_INC\\n\");\n}\n\n/* v * s / 128, com v de 16 bits e s de 0 a 255 com sinal à parte */\nint wk_esc;\nint escala(int v, int s) {\n    asm(\n        \"LDA 4,S\\n\"\n        \"EOR 6,S\\n\"\n        \"STA $4F\\n\" /* sinal do resultado */\n        \"LDA 4,S\\n\"\n        \"BMI @vn\\n\"\n        \"STA $49\\n\"\n        \"LDA 3,S\\n\"\n        \"STA $48\\n\"\n        \"BRA @vp\\n\"\n        \"@vn: LDA #0\\n\"\n        \"SUB 3,S\\n\"\n        \"STA $48\\n\"\n        \"LDA #0\\n\"\n        \"SBC 4,S\\n\"\n        \"STA $49\\n\"\n        \"@vp: LDA 6,S\\n\"\n        \"BMI @sn\\n\"\n        \"LDA 5,S\\n\"\n        \"BRA @sp\\n\"\n        \"@sn: LDA #0\\n\"\n        \"SUB 5,S\\n\"\n        \"@sp: STA $4A\\n\"\n        \"LDA $48\\n\" /* $48 x $4A: diferenca de quadrados */\n        \"SUB $4A\\n\"\n        \"BCS @p8\\n\"\n        \"EOR #$FF\\n\"\n        \"ADD #1\\n\"\n        \"@p8: TAY\\n\"\n        \"LDA $48\\n\"\n        \"ADD $4A\\n\"\n        \"TAX\\n\"\n        \"BCS @g8\\n\"\n        \"LDA _QLO,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"STA $4B\\n\"\n        \"LDA _QHI,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"BRA @f8\\n\"\n        \"@g8: LDA _QLO+256,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"STA $4B\\n\"\n        \"LDA _QHI+256,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"@f8:\\n\"\n        \"STA $4C\\n\"\n        \"LDA $49\\n\" /* $49 x $4A: diferenca de quadrados */\n        \"SUB $4A\\n\"\n        \"BCS @p9\\n\"\n        \"EOR #$FF\\n\"\n        \"ADD #1\\n\"\n        \"@p9: TAY\\n\"\n        \"LDA $49\\n\"\n        \"ADD $4A\\n\"\n        \"TAX\\n\"\n        \"BCS @g9\\n\"\n        \"LDA _QLO,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"STA $4D\\n\"\n        \"LDA _QHI,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"BRA @f9\\n\"\n        \"@g9: LDA _QLO+256,X\\n\"\n        \"SUB _QLO,Y\\n\"\n        \"STA $4D\\n\"\n        \"LDA _QHI+256,X\\n\"\n        \"SBC _QHI,Y\\n\"\n        \"@f9:\\n\"\n        \"STA $4E\\n\"\n        \"LDA $4C\\n\" /* junta os dois produtos parciais */\n        \"ADD $4D\\n\"\n        \"STA $4C\\n\"\n        \"BCC @j\\n\"\n        \"INC $4E\\n\"\n        \"@j: ASL $4B\\n\" /* divide por 128: dobra e descarta o byte baixo */\n        \"ROL $4C\\n\"\n        \"ROL $4E\\n\"\n        \"LDA $4C\\n\"\n        \"LDX $4E\\n\"\n        \"BIT $4F\\n\"\n        \"BPL @fim\\n\"\n        \"LDA #0\\n\"\n        \"SUB $4C\\n\"\n        \"STA $4C\\n\"\n        \"LDA #0\\n\"\n        \"SBC $4E\\n\"\n        \"TAX\\n\"\n        \"LDA $4C\\n\"\n        \"@fim: STA _wk_esc\\n\"\n        \"STX _wk_esc+1\\n\");\n    return wk_esc;\n}\n\n/* o raio da coluna 0: 31 passos e meio antes do centro. d vai até 128, e 128 << 8\n * não caberia em 16 bits: por isso << 7 */\nint primeiro_raio(int d, int p) { return (d << 7) - (p << 5) + (p >> 1); }\n\n/* Direção do olhar (cs, sn) e o quanto o raio muda de uma coluna para a outra.\n * 77/32 é a abertura da vista: tangente 0,6 para cada lado (62 graus). */\nvoid preparar_raios(void) {\n    cs = cos8(ang); sn = sin8(ang);\n    sx0 = escala(sn << 1, -154);\n    sy0 = escala(cs << 1, 154);\n    rx0 = primeiro_raio(cs, sx0);\n    ry0 = primeiro_raio(sn, sy0);\n    celula = ((py >> 8) << 4) | (px >> 8);\n    asm(\"LDA _rx0\\nSTA $20\\nSTA $44\\nLDA _rx0+1\\nSTA $21\\nSTA $45\\n\"\n        \"LDA _ry0\\nSTA $22\\nSTA $46\\nLDA _ry0+1\\nSTA $23\\nSTA $47\\n\"\n        \"LDA _sx0\\nSTA $24\\nASL A\\nSTA $40\\nLDA _sx0+1\\nSTA $25\\nROL A\\nSTA $41\\n\"\n        \"LDA _sy0\\nSTA $26\\nASL A\\nSTA $42\\nLDA _sy0+1\\nSTA $27\\nROL A\\nSTA $43\");\n}\n\n/* ------------------------------------------------------------ preparação (uma vez) */\n\nchar me[8]; char md[8];\nvoid meio_tile(char codigo, char* l) {\n    char i; char h; char c;\n    h = 0; c = 0;\n    if (codigo) { codigo--; h = ((codigo & 3) + 1) << 1; c = (codigo >> 2) + 1; }\n    for (i = 0; i < 8; i++) { l[i] = 0; if (i + h >= 8) l[i] = c; }\n}\n\n/* As contas caras são feitas UMA vez, ao ligar, e guardadas na RAM.\n * n*n/4 sem multiplicar: de um n para o seguinte, soma-se (n + 1) / 2. */\nvoid gerar_tabelas(void) {\n    int n; unsigned int q; char c;\n    q = 0;\n    for (n = 0; n < 511; n++) { QLO[n] = q; QHI[n] = q >> 8; q += (n + 1) >> 1; }\n    c = 0;\n    do {\n        n = c; if (c < 64) n = 64;\n        REC[c] = 13568 / n;\n        if (c < 152) {\n            if (c < 4) q = 40000;\n            else q = (65535 / (unsigned int)c) << 1;\n            DLO[c] = q; DHI[c] = q >> 8;\n        }\n        c++;\n    } while (c);\n}\n\n/* 169 tiles: 13 metades esquerdas x 13 direitas (vazio, ou 3 cores x 4 alturas) */\nvoid gerar_tiles(void) {\n    char a; char b; char i; char v; char bit; int o; int k;\n    for (o = 0; o < 59; o++) for (i = 0; i < 16; i++) {      /* fonte -> 176 em diante */\n        k = (o << 4) + i;\n        v = vram_read(512 + k);\n        vram_write(NOVO * 16 + k, v);\n    }\n    VRAM_ADDR_HI = 0; VRAM_ADDR_LO = 0;\n    for (a = 0; a < 13; a++) {\n        meio_tile(a, me);\n        for (b = 0; b < 13; b++) {\n            meio_tile(b, md);\n            for (bit = 1; bit < 3; bit++) for (i = 0; i < 8; i++) {\n                v = 0;\n                if (me[i] & bit) v = 0xF0;\n                if (md[i] & bit) v |= 0x0F;\n                VRAM_DATA = v;\n            }\n        }\n    }\n}\n\n/* 8 classes x 64 alturas x 12 tiles: toda coluna possível, já montada na RAM */\nvoid gerar_colunas(void) {\n    char c; char i; char l; char cor; char v; char k; int h; int t; int f1; int f2; int b; char* p; char* q;\n    p = COLUNAS_E; q = COLUNAS_D;\n    for (c = 0; c < 8; c++) {\n        k = c << 2;\n        for (i = 0; i < 64; i++) {\n            h = i;\n            if (i > 48) h = 48 + ((i - 48) << 2);\n            f1 = 46 - ((h * (16 - ESPEC[k + 2])) >> 4);\n            f2 = 46 - ((h * (16 - ESPEC[k + 3])) >> 4);\n            t = 48 - h;\n            for (b = 0; b < 48; b += 4) {\n                cor = ESPEC[k];\n                if (b >= f1 && b < f2) cor = ESPEC[k + 1];\n                if (h < 7 && cor < 3) cor++;                 /* longe: mais escuro */\n                v = 0;\n                if (t <= b) v = cor << 2;\n                else if (t < b + 4) v = (cor << 2) - (t - b);\n                *q = v; *p = v * 13;\n                p++; q++;\n            }\n        }\n    }\n    for (h = 0; h < 256; h++) {\n        i = h;\n        if (h > 108) i = 63;\n        else if (h > 48) i = 48 + ((h - 48) >> 2);\n        t = i * 12;\n        PTL[h] = t; PTH[h] = t >> 8;\n    }\n}\n\n/* ============================================================ tempo e tela */\n\n/* Uma imagem leva uns 3 quadros. Esta função é chamada entre as etapas para não\n * perder toques nos botões nem atrasar a música. */\nvoid vigiar(void) {\n    char agora;\n    apertou |= PAD1 & ~segura;\n    segura = PAD1;\n    agora = FRAME_LO;\n    while (quadro_antes != agora) { quadro_antes++; passou++; music_update(); }\n}\n\nvoid letra(char col, char lin, char c, char pal) {\n    int a;\n    a = (lin << 6) + col;\n    vram_write(0x3000 + a, pal);\n    vram_write(0x2000 + a, c + (NOVO - 32));\n}\nvoid texto(char col, char lin, char* s, char pal) {\n    while (*s) { letra(col, lin, *s, pal); col++; s++; }\n}\nvoid numero(char col, char lin, unsigned int v, char n) {\n    while (n) { n--; letra(col + n, lin, '0' + v % 10, 3); v = v / 10; }\n}\nchar tamanho(char* s) { char n; n = 0; while (s[n]) n++; return n; }\nvoid centro(char lin, char* s) { texto((32 - tamanho(s)) >> 1, lin, s, 3); }\n\nvoid esperar(char n) { while (n) { n--; vigiar(); asm(\"WAI\"); OAM_DMA = 2; } vigiar(); }\n\n/* apaga as duas páginas e volta para a primeira, com a camada de fundo desligada */\nvoid tela_limpa(void) {\n    int i;\n    sprites_clear();\n    asm(\"WAI\");\n    OAM_DMA = 2; PPU_MASK = 0; SCROLL_XH = 0; SPLIT_Y = 0;\n    VRAM_INC = 1;\n    VRAM_ADDR_HI = 0x20; VRAM_ADDR_LO = 0;\n    for (i = 0; i < 1920; i++) VRAM_DATA = 0;\n    VRAM_ADDR_HI = 0x30; VRAM_ADDR_LO = 0;\n    for (i = 0; i < 1920; i++) VRAM_DATA = 3;\n    for (i = 0; i < 64; i++) atrib[i] = 255;\n    pagina = 32;\n    palette_set(0, BLACK); palette_set(13, WHITE); palette_set(14, 0x49); palette_set(15, 0xE8);\n    PPU_MASK = MODE_TILES | MODE_SPRITES;\n}\n\nchar esperar_botao(char quais) {\n    apertou = 0;\n    while (!(apertou & quais)) esperar(1);\n    return apertou;\n}\n\n/* ============================================================ som */\nvoid som(char canal, int f, char vol, char dur, char queda) {\n    sound_sweep(canal, queda);\n    sound_play(canal, f, vol, dur);\n}\n\n/* abre uma das 4 músicas (32 notas) no formato da biblioteca: frequência, duração */\nint partitura[66];\nvoid tocar_musica(char n) {\n    char i; char k; char* m;\n    m = MUSICA + (n << 5);\n    k = 0;\n    for (i = 0; i < 32; i++) { partitura[k] = NOTA[m[i]]; partitura[k + 1] = RITMO[n]; k += 2; }\n    music_play(partitura, 1);\n}\n\n/* ============================================================ carga da fase */\n\n/* Desenhos compactados: uma máscara diz quais dos próximos 8 bytes não são zero */\nchar desenho[512];                           /* o desenho aberto, no formato dos tiles */\nvoid abrir(char* d, char blocos) {\n    char m; char b; char* q;\n    q = desenho;\n    while (blocos) {\n        blocos--;\n        m = *d; d++;\n        for (b = 0; b < 8; b++) {\n            *q = 0;\n            if (m & 0x80) { *q = *d; d++; }\n            q++;\n            m = m << 1;\n        }\n    }\n}\nvoid apontar_tile(char t) { VRAM_INC = 1; VRAM_ADDR_HI = 0x10 + (t >> 4); VRAM_ADDR_LO = t << 4; }\nvoid carregar_tiles(char primeiro, char* d, char blocos) {\n    int i; int n;\n    abrir(d, blocos);\n    apontar_tile(primeiro);\n    n = blocos << 3;\n    for (i = 0; i < n; i++) VRAM_DATA = desenho[i];\n}\n\n/* Encolhe o desenho aberto (64 x 64) para `tam` pixels, centrado numa caixa. Para\n * cada pixel de destino, busca o pixel de origem mais próximo: passo = 64 / tam. */\nchar plano1[8];\nvoid encolher(char tam, char caixa) {\n    char c; char l; char x; char y; char b0; char b1; char topo; int passo; int ox0; int sx; int sy; char* p; char bit;\n    passo = 16384 / tam;\n    topo = (caixa - tam) >> 1;\n    ox0 = passo >> 1;\n    for (c = 0; c < caixa; c += 16) {                     /* cada coluna de 8 vale 16 dos dois lados */\n        sy = passo >> 1;\n        for (l = 0; l < caixa; l++) {\n            y = l & 7;\n            b0 = 0; b1 = 0;\n            if (l >= topo && sy < 16384) {\n                sx = ox0;\n                for (x = 0; x < 8; x++) {\n                    b0 = b0 << 1; b1 = b1 << 1;\n                    if (sx < 8192) {\n                        p = desenho + (((sx >> 11) << 7) | ((sy >> 11) << 4) | ((sy >> 8) & 7));\n                        bit = BIT_X[(sx >> 8) & 7];\n                        if (p[0] & bit) b0++;\n                        if (p[8] & bit) b1++;\n                    }\n                    sx += passo;\n                }\n                sy += passo;\n            }\n            VRAM_DATA = b0;\n            plano1[y] = b1;\n            if (y == 7) for (x = 0; x < 8; x++) VRAM_DATA = plano1[x];\n        }\n        ox0 += passo << 3;\n    }\n}\n\nvoid mostrar_arma(void) { carregar_tiles(204, D_ARMA[arma], 16); }\n\nvoid fundo_da_fase(char m) {\n    char i; char n; char c; char b;\n    b = TEMA[(m << 3) + 6];\n    c = TEMA[(m << 3) + 7];\n    for (i = 48; i < 240; i++) {                 /* teto e chão somem no escuro ao longe */\n        BMP_X = 0; BMP_Y = i;\n        if (i < 144) n = b + 4 - ((i - 48) / 20);\n        else n = c + ((i - 144) / 20);\n        asm(\"LDA 2,S\\nLDX #0\\n@l: STA BMP_COLOR\\nSTA BMP_COLOR\\nDEX\\nBNE @l\");\n        n = n;\n    }\n}\n\nvoid iniciar_fase(void) {\n    char* d; char m; char i; char b; char t; char p; int j; unsigned int v;\n    m = fase >> 3;\n    d = FASE;\n    for (i = 0; i < fase; i++) { d += 30; while (*d) d += 2; d++; }     /* pula as anteriores */\n    for (j = 0; j < 256; j++) { mapa[j] = PAREDE; visto[j] = 0; }\n    p = d[0]; ang = d[1]; d += 2;\n    px = ((p & 15) << 8) + 128; py = ((p >> 4) << 8) + 128;\n    i = 16;\n    for (b = 0; b < 28; b++) {\n        t = *d; d++;\n        for (j = 0; j < 8; j++) { if (!(t & 0x80)) mapa[i] = LIVRE; t = t << 1; i++; }\n    }\n    nobj = 0; vivos = 0; chefe = 255; chaves = 0;\n    chefe = (fase & 7) == 7 ? 0 : 255;\n    for (i = 0; i < 3; i++) trio[i] = TRIO[m * 3 + i];\n    if (chefe == 0) { trio[1] = trio[0]; trio[2] = TRIO[m * 3 + 1]; trio[0] = 6 + (m & 1); }\n    while (*d) {\n        p = d[0]; t = d[1]; d += 2;\n        if (t >= 9) {\n            mapa[p] = CELULA[t - 9];\n        } else {\n            i = nobj; nobj++;\n            ocx[i] = p & 15; ocy[i] = p >> 4; ox[i] = 128; oy[i] = 128;\n            ot[i] = t; oest[i] = DORME; ocont[i] = 30 + (i << 3); oalt[i] = 0;\n            ovida[i] = 1;\n            if (t < 4) {\n                ovida[i] = VIDA[trio[t - 1]] + (m >> 1);\n                if (trio[t - 1] > 5) ovida[i] = 34 + (m << 2);\n                vivos++;\n            }\n        }\n    }\n    for (i = 0; i < MAX_TIRO; i++) tvida[i] = 0;\n    for (i = 0; i < 4; i++) { fvida[i] = 0; vaix[i] = 0; vaiy[i] = 0; }\n    fim_fase = 0; dor = 0; recarga = 0; clarao = 0; msg_tempo = 0;\n    /* desenhos e cores deste mundo; o texto do setor continua na tela enquanto isso */\n    for (i = 0; i < 3; i++) {\n        carregar_tiles(i * 68, D_INIMIGO[trio[i]], 64);     /* 64 pixels: como veio */\n        encolher(48, 48); encolher(32, 32); encolher(24, 32); encolher(16, 16); encolher(10, 16);\n        for (b = 1; b < 4; b++) palette_set(20 + (i << 2) + b, COR_INIMIGO[trio[i] * 3 + b - 1]);\n    }\n    carregar_tiles(212, D_TIRO, 4); carregar_tiles(214, D_MIRA, 4);\n    carregar_tiles(216, D_KIT, 20); carregar_tiles(226, D_PILHA, 20);\n    carregar_tiles(236, D_CARTAO, 20);\n    if (fase == 2 || fase == 12) carregar_tiles(246, D_PECA, 20);\n    else carregar_tiles(246, D_ESCUDO, 20);\n    mostrar_arma();\n    for (b = 0; b < 3; b++) { palette_set(b + 1, TEMA[(m << 3) + b]); palette_set(b + 5, TEMA[(m << 3) + 3 + b]); }\n    palette_set(9, 0x09); palette_set(10, 0x77); palette_set(11, 0x03);\n    palette_set(17, WHITE); palette_set(18, 0x27); palette_set(19, 0x04);\n    fundo_da_fase(m);\n}\n\n/* ============================================================ painel (HUD) */\n\nvoid mensagem(char* s) {\n    char i;\n    for (i = 0; i < 30; i++) letra(1 + i, 5, ' ', 3);\n    centro(5, s);\n    msg_tempo = 90;\n}\nvoid moldura_hud(void) {\n    texto(1, 1, \"VIDA     ESCUDO     ENERGIA\", 3);\n    texto(1, 3, \"SETOR    ARMA\", 3);\n    numero(7, 3, fase + 1, 2);\n    hud_suja = 1;\n}\nvoid hud(void) {\n    if (msg_tempo) {\n        if (msg_tempo > passou) msg_tempo -= passou;\n        else { msg_tempo = 0; for (vez = 1; vez < 31; vez++) letra(vez, 5, ' ', 3); }\n    }\n    if (!hud_suja) return;\n    hud_suja = 0;\n    numero(6, 1, vida, 3); numero(17, 1, escudo, 3); numero(29, 1, energia, 2);\n    texto(15, 3, NOME_ARMA[arma], 3);\n    letra(27, 3, (chaves & 1) ? '*' : '-', 3);\n    letra(29, 3, (chaves & 2) ? '*' : '-', 3);\n    if (chaves & 1) vram_write(0x2000 + (3 << 6) + 27, 56 * 2);     /* bloco cheio, cor 2 */\n    if (chaves & 2) vram_write(0x2000 + (3 << 6) + 29, 56 * 3);     /* bloco cheio, cor 3 */\n}\n\n/* ============================================================ jogador */\n\nvoid ferir(char d) {\n    char a;\n    dor = 8;\n    if (escudo) { a = d >> 1; if (a > escudo) a = escudo; escudo -= a; d -= a; }\n    if (d >= vida) vida = 0;\n    else vida -= d;\n    hud_suja = 1;\n    som(CH_NOISE, 300, 12, 10, 0);\n}\n\n/* encostou numa célula sólida: abre porta, acha segredo, usa a saída */\nvoid tocar(char c) {\n    char t;\n    t = mapa[c];\n    if (t < SEGREDO) return;\n    if (t == PORTA_A && !(chaves & 1)) { if (!msg_tempo) { mensagem(\"FALTA O CARTAO AMARELO\"); som(CH_PULSE1, 110, 9, 8, 0); } return; }\n    if (t == PORTA_B && !(chaves & 2)) { if (!msg_tempo) { mensagem(\"FALTA O CARTAO ROSA\"); som(CH_PULSE1, 110, 9, 8, 0); } return; }\n    if (t == SAIDA) {\n        if (chefe != 255) { if (!msg_tempo) mensagem(\"DESLIGUE O CHEFE PRIMEIRO\"); return; }\n        fim_fase = 1;\n        return;\n    }\n    mapa[c] = LIVRE;\n    if (t == SEGREDO) { mensagem(\"PASSAGEM SECRETA!\"); pontos += 50; som(CH_PULSE1, 660, 10, 24, 8); }\n    else som(CH_PULSE1, 150, 10, 16, 6);\n}\n\n/* um canto do corpo está em célula livre? Só o jogador \"toca\" nas portas */\nchar canto(int x, int y, char toca) {\n    char c;\n    c = ((y >> 8) << 4) | (x >> 8);\n    if (!mapa[c]) return 1;\n    if (toca) tocar(c);\n    return 0;\n}\nchar cabe(int x, int y, char toca) {\n    char r;\n    r = canto(x - RAIO, y - RAIO, toca);\n    if (r) r = canto(x + RAIO, y - RAIO, toca);\n    if (r) r = canto(x - RAIO, y + RAIO, toca);\n    if (r) r = canto(x + RAIO, y + RAIO, toca);\n    return r;\n}\n\n/* anda separado em x e em y: quem encosta numa parede desliza por ela */\nvoid andar(int f, int l) {\n    int dx; int dy;\n    dx = escala(f, cs) - escala(l, sn);\n    dy = escala(f, sn) + escala(l, cs);\n    if (dx && cabe(px + dx, py, 1)) px += dx;\n    if (dy && cabe(px, py + dy, 1)) py += dy;\n}\n\nvoid explodir(char x, char y) {\n    char i;\n    for (i = 0; i < 4; i++) { fx[i] = x; fy[i] = y; fvida[i] = 12; }\n}\n\nvoid acertar(char i, char d) {\n    char t;\n    t = ot[i];\n    if (oest[i] == DORME) oest[i] = CACA;\n    if (ovida[i] > d) { ovida[i] -= d; ocont[i] |= 0x80; som(CH_NOISE, 1800, 9, 4, 0); return; }\n    ot[i] = 0; vivos--; abatidos++;\n    pontos += PONTOS[trio[t - 1]];\n    explodir(otela[i], HORIZONTE);\n    som(CH_NOISE, 500, 15, 24, 0);\n    if (i == chefe) { chefe = 255; mensagem(\"CHEFE DESLIGADO! VA A SAIDA\"); som(CH_PULSE1, 880, 12, 50, 250); }\n}\n\n/* O tiro é instantâneo: acerta quem está na mira e não atrás de uma parede */\nvoid atirar(void) {\n    char i; char melhor; char h; char larg; int dist;\n    if (GASTO[arma] > energia) { arma = 0; mostrar_arma(); hud_suja = 1; mensagem(\"SEM ENERGIA: PULSADOR\"); recarga = 20; return; }\n    energia -= GASTO[arma]; if (GASTO[arma]) hud_suja = 1;\n    recarga = ESPERA[arma]; clarao = 5;\n    if (arma == 0) som(CH_PULSE1, 900, 9, 8, 200);\n    if (arma == 1) som(CH_NOISE, 900, 14, 14, 0);\n    if (arma == 2) som(CH_PULSE1, 1500, 9, 6, 160);\n    melhor = 255; h = 0;\n    for (i = 0; i < nobj; i++) {\n        if (ot[i] == 0 || ot[i] > 3 || oalt[i] == 0) continue;\n        dist = otela[i] - 128;\n        if (dist < 0) dist = 0 - dist;\n        larg = (oalt[i] >> 1) + (oalt[i] >> 2) + 3;\n        if (arma == 1) larg += 20;\n        if (dist > larg) continue;\n        if (arma == 0) { if (oalt[i] > h) { h = oalt[i]; melhor = i; } }\n        else if (arma == 1) { if (oalt[i] > 26) acertar(i, 7); else if (oalt[i] > 12) acertar(i, 4); else acertar(i, 2); }\n        else acertar(i, 3);\n    }\n    if (melhor != 255) acertar(melhor, 2);\n}\n\nvoid trocar_arma(void) {\n    do { arma++; if (arma > 2) arma = 0; } while (!(armas & (1 << arma)));\n    mostrar_arma();\n    hud_suja = 1;\n    som(CH_PULSE1, 330, 7, 5, 0);\n}\n\nchar giro;                                   /* há quantas imagens o jogador está girando */\nvoid controles(void) {\n    char f; char p; char g;\n    p = segura | apertou;\n    f = passou; if (f > 6) f = 6;\n    if (recarga > f) recarga -= f; else recarga = 0;\n    if (clarao > f) clarao -= f; else clarao = 0;\n    if (p & BTN_SELECT) {\n        if (p & BTN_LEFT) andar(0, 0 - f * 10);\n        if (p & BTN_RIGHT) andar(0, f * 10);\n    } else {\n        /* um toque gira pouco, para mirar; segurando, gira rápido */\n        g = f >> 1;\n        if (giro > 3) g += f;\n        if (p & BTN_LEFT) ang -= g;\n        if (p & BTN_RIGHT) ang += g;\n    }\n    if (p & (BTN_LEFT | BTN_RIGHT)) giro++;\n    else giro = 0;\n    if (giro > 9) giro = 9;\n    if (p & BTN_UP) andar(f * 13, 0);\n    if (p & BTN_DOWN) andar(0 - f * 10, 0);\n    if (apertou & BTN_B) trocar_arma();\n    if ((p & BTN_A) && !recarga) atirar();\n}\n\nvoid pegar(char i) {\n    char t;\n    t = ot[i];\n    if (t == O_KIT) { if (vida >= 100) return; vida += 25; if (vida > 100) vida = 100; mensagem(\"KIT DE REPARO\"); }\n    if (t == O_PILHA) { if (energia >= 99) return; energia += 20; if (energia > 99) energia = 99; mensagem(\"CELULA DE ENERGIA\"); }\n    if (t == O_ESPECIAL) {\n        if (fase == 2) { armas |= 2; arma = 1; mostrar_arma(); mensagem(\"NOVA ARMA: DISPERSOR\"); }\n        else if (fase == 12) { armas |= 4; arma = 2; mostrar_arma(); mensagem(\"NOVA ARMA: LASER\"); }\n        else { if (escudo >= 100) return; escudo += 50; if (escudo > 100) escudo = 100; mensagem(\"ESCUDO\"); }\n    }\n    if (t == O_CHAVE_A) { chaves |= 1; mensagem(\"CARTAO AMARELO\"); }\n    if (t == O_CHAVE_B) { chaves |= 2; mensagem(\"CARTAO ROSA\"); }\n    ot[i] = 0; pontos += 5; hud_suja = 1;\n    som(CH_PULSE1, 520, 10, 14, 12);\n}\n\n/* ============================================================ inimigos */\n\nint ax; int ay; int dx; int dy;              /* o objeto em exame e a distância até ele */\nvoid localizar(char i) {\n    ax = (ocx[i] << 8) | ox[i]; ay = (ocy[i] << 8) | oy[i];\n    dx = ax - px; dy = ay - py;\n}\n\n/* há parede entre o objeto e o jogador? Anda 16 passinhos pela linha */\nchar enxerga(void) {\n    char k; int x; int y; int pxx; int pyy;\n    x = px; y = py; pxx = dx >> 4; pyy = dy >> 4;\n    for (k = 0; k < 15; k++) { x += pxx; y += pyy; if (mapa[((y >> 8) << 4) | (x >> 8)]) return 0; }\n    return 1;\n}\n\nvoid disparar(char dano, int desvio) {\n    char k; int vx; int vy;\n    vx = 0 - dx; vy = 0 - dy;\n    /* encolhe até o maior lado ficar perto de 1/8 de célula por quadro */\n    while (vx > 36 || vx < -36 || vy > 36 || vy < -36) { vx = vx >> 1; vy = vy >> 1; }\n    for (k = 0; k < MAX_TIRO; k++) if (!tvida[k]) {\n        tx[k] = ax; ty[k] = ay; tvida[k] = 90; tdano[k] = dano;\n        tvx[k] = vx - ((vy * desvio) >> 2); tvy[k] = vy + ((vx * desvio) >> 2);\n        return;\n    }\n}\n\nint modulo(int v) { if (v < 0) return 0 - v; return v; }\n\n/* Cada imagem, UM inimigo pensa (procura o jogador, decide atacar); todos andam. */\nchar pensa;\nvoid inimigos(void) {\n    char i; char t; char f; char q; int d; int v; int x; int y;\n    f = passou; if (f > 6) f = 6;\n    pensa++; if (pensa >= nobj) pensa = 0;\n    for (i = 0; i < nobj; i++) {\n        t = ot[i];\n        if (!t) continue;\n        localizar(i);\n        d = modulo(dx); v = modulo(dy);\n        if (d > v) d = d + (v >> 1); else d = v + (d >> 1);       /* distância aproximada */\n        if (t > 3) { if (d < 130) pegar(i); continue; }\n        q = trio[t - 1];\n        if (oest[i] == DORME) { if (i == pensa && d < 2300 && enxerga()) { oest[i] = CACA; som(CH_PULSE1, 200 + (q << 5), 8, 12, 4); } continue; }\n        if (ocont[i] & 0x80) { ocont[i] &= 0x7F; continue; }      /* levou tiro: trava um instante */\n        if (ocont[i] > f) ocont[i] -= f; else ocont[i] = 0;\n        if (oest[i] == PREPARA) {\n            if (ocont[i]) continue;\n            oest[i] = CACA; ocont[i] = PAUSA[q];\n            if (ATAQUE[q] == 0) { if (d < 460) ferir(DANO[q]); }\n            else if (enxerga()) {\n                disparar(DANO[q], 0);\n                if (ATAQUE[q] == 2) { disparar(DANO[q], 1); disparar(DANO[q], -1); }\n                som(CH_PULSE1, 420, 8, 10, 240);\n            }\n            continue;\n        }\n        if (!ocont[i] && i == pensa) {\n            if (ATAQUE[q] ? (d < 2000 && enxerga()) : d < 440) { oest[i] = PREPARA; ocont[i] = 22; continue; }\n            ocont[i] = 6;\n        }\n        if (d < 400) continue;                                   /* não gruda no jogador */\n        v = VELOC[q] * f;\n        x = ax; y = ay;\n        if (dx > 30) x -= v; else if (dx < -30) x += v;\n        if (dy > 30) y -= v; else if (dy < -30) y += v;\n        if (cabe(x, ay, 0)) ax = x;\n        if (cabe(ax, y, 0)) ay = y;\n        ox[i] = ax; ocx[i] = ax >> 8; oy[i] = ay; ocy[i] = ay >> 8;\n    }\n}\n\nvoid projeteis(void) {\n    char k; char f;\n    f = passou; if (f > 6) f = 6;\n    for (k = 0; k < MAX_TIRO; k++) if (tvida[k]) {\n        if (tvida[k] > f) tvida[k] -= f; else { tvida[k] = 0; continue; }\n        tx[k] += tvx[k] * f; ty[k] += tvy[k] * f;\n        if (mapa[((ty[k] >> 8) << 4) | (tx[k] >> 8)]) { tvida[k] = 0; continue; }\n        if (modulo(tx[k] - px) < 100 && modulo(ty[k] - py) < 100) { tvida[k] = 0; ferir(tdano[k]); }\n    }\n}\n\n/* ============================================================ sprites em perspectiva */\n\nchar oam;                                    /* próximo byte livre da cópia da OAM */\nchar tela_h; int tela_x;\n/* Projeta (dx, dy): profundidade = para a frente, lateral = para a direita. */\nchar projetar(void) {\n    int p; int l;\n    p = escala(dx, cs) + escala(dy, sn);\n    if (p < 110) return 0;\n    l = escala(dy, cs) - escala(dx, sn);\n    if (modulo(l) > p) return 0;\n    if (p < 256) tela_h = REC[p];\n    else if (p < 1024) tela_h = REC[p >> 2] >> 2;\n    else tela_h = REC[p >> 4] >> 4;\n    if (tela_h < 2) return 0;\n    tela_x = 128 + (escala(l, tela_h) << 1);\n    return 1;\n}\n\n/* Desenha um objeto simétrico: `cols` colunas de `lins` sprites 8x16 para cada\n * lado. Coluna atrás de parede (a parede ali é mais alta) não é desenhada. */\nvoid por(int x, char y, char tile, char cols, char lins, char pal, char h) {\n    char c; char l; char t; char yy; char lado; int xx; char at;\n    for (c = 0; c < cols; c++) {\n        for (lado = 0; lado < 2; lado++) {\n            if (lado) { xx = x - 8 - (c << 3); at = pal | FLIP_H; }\n            else { xx = x + (c << 3); at = pal; }\n            if (xx < 0 || xx > 248) continue;\n            if (h && alt[(xx + 4) >> 2] > h) continue;\n            t = tile; yy = y;\n            for (l = 0; l < lins; l++) {\n                if (oam > 251) return;\n                if (yy < 240) {\n                    *(char*)(0x200 + oam) = yy;\n                    *(char*)(0x201 + oam) = t;\n                    *(char*)(0x202 + oam) = at;\n                    *(char*)(0x203 + oam) = xx;\n                    oam += 4;\n                }\n                t += 2; yy += 16;\n            }\n        }\n        tile += lins << 1;\n    }\n}\n\n/* tamanhos prontos: limite de altura, primeiro tile, colunas, linhas */\nconst char T_LIM[6] = { 27, 19, 13, 10, 6, 0 };\nconst char T_TILE[6] = { 0, 32, 50, 58, 66, 66 };\nconst char T_COL[6] = { 4, 3, 2, 2, 1, 1 };\nconst char T_LIN[6] = { 4, 3, 2, 2, 1, 1 };\n\nvoid atores(void) {\n    char i; char j; char k; char t; char s; char h; char pal; int y; char q;\n    oam = 0;\n    /* arma, com um leve balanço ao andar */\n    q = 0;\n    if (segura & (BTN_UP | BTN_DOWN)) q = (FRAME_LO >> 3) & 3;\n    if (clarao) { por(128, 194, 212, 1, 1, PAL0, 0); q = 5; }\n    por(128, 208 + q, 204, 2, 2, PAL0, 0);\n    por(128, 136, 214, 1, 1, PAL0, 0);\n    for (k = 0; k < 4; k++) if (fvida[k]) {\n        if (fvida[k] > passou) fvida[k] -= passou; else fvida[k] = 0;\n        s = (12 - fvida[k]) << 1;\n        por((k & 1) ? fx[k] + s : fx[k] - s, (k & 2) ? fy[k] + s : fy[k] - s - 8, 212, 1, 1, PAL0, 0);\n    }\n    for (k = 0; k < MAX_TIRO; k++) if (tvida[k]) {\n        dx = tx[k] - px; dy = ty[k] - py;\n        if (projetar()) por(tela_x, HORIZONTE - 6, tela_h > 8 ? 212 : 214, 1, 1, PAL0, tela_h);\n    }\n    /* objetos: projeta todos e ordena do mais perto para o mais longe */\n    nordem = 0;\n    for (i = 0; i < nobj; i++) {\n        oalt[i] = 0;\n        if (!ot[i]) continue;\n        localizar(i);\n        if (!projetar()) continue;\n        otela[i] = tela_x;\n        if (tela_x < -30 || tela_x > 286) continue;\n        /* serve de alvo só se o centro estiver na tela e não atrás da parede */\n        k = 255;\n        if (tela_x >= 0 && tela_x < 256) k = alt[tela_x >> 2];\n        h = tela_h;\n        j = nordem; nordem++;\n        while (j && dobro_h[ordem[j - 1]] < h) { ordem[j] = ordem[j - 1]; j--; }\n        ordem[j] = i; dobro_h[i] = h;\n        if (k <= h) oalt[i] = h;\n    }\n    vigiar();\n    for (j = 0; j < nordem; j++) {\n        i = ordem[j]; h = dobro_h[i]; t = ot[i];\n        if (oam > 240) break;\n        if (t < 4) {\n            q = trio[t - 1];\n            s = 0;\n            y = h; if (q > 5) y = h + (h >> 1);             /* chefes são maiores */\n            while (y < T_LIM[s]) s++;\n            pal = t;\n            if (oest[i] == PREPARA && (ocont[i] & 4)) pal = PAL0;\n            if (ocont[i] & 0x80) pal = PAL0;\n            k = h; if (k > 60) k = 60;\n            y = HORIZONTE + (VOA[q] ? 0 : k) - (T_LIN[s] << 3);\n            if (oest[i] == CACA) y += (FRAME_LO >> 3) & 1;\n            por(otela[i], y, (t - 1) * 68 + T_TILE[s], T_COL[s], T_LIN[s], pal, h);\n        } else {\n            s = 216; pal = PAL0;\n            if (t == O_PILHA) s = 226;\n            if (t == O_CHAVE_A) s = 236;\n            if (t == O_CHAVE_B) { s = 236; pal = PAL2; }\n            if (t == O_ESPECIAL) s = 246;\n            k = h; if (k > 44) k = 44;\n            y = HORIZONTE + k + (k >> 1);\n            if (h > 13) por(otela[i], y - 16, s, 2, 2, pal, h);\n            else por(otela[i], y - 8, s + 8, 1, 1, pal, h);\n        }\n    }\n    while (oam) { *(char*)(0x200 + oam) = 255; oam += 4; }\n}\n\n/* ============================================================ laço da fase */\n\n/* espera o VBlank e mostra a página recém-desenhada, junto com os sprites dela */\nvoid virar(void) {\n    asm(\"WAI\");\n    OAM_DMA = 2;\n    SCROLL_X = 0;\n    SPLIT_Y = 48;\n    if (pagina) SCROLL_XH = 1; else SCROLL_XH = 0;\n    pagina ^= 32;\n    if (dor) PPU_MASK = MODE_TILES | MODE_SPRITES; else PPU_MASK = MODE_ALL;\n}\n\nvoid imagem(void) {\n    preparar_raios();\n    varrer();\n    vigiar();\n    atores();\n    vigiar();\n    compor();\n    vigiar();\n}\n\nunsigned int senha(char n);\nvoid mostrar_senha(char lin);\n/* mapa da pausa: só aparece o que os raios já tocaram */\nvoid ver_mapa(void) {\n    char i; char t; int a;\n    tela_limpa();\n    centro(3, \"PAUSA - MAPA DO SETOR\");\n    i = 0;\n    do {\n        if (visto[i]) {\n            t = mapa[i]; if (t == SEGREDO) t = PAREDE;\n            a = (((i >> 4) + 7) << 6) + 8 + (i & 15);\n            if (t) {\n                vram_write(0x3000 + a, PALETA[t]);\n                vram_write(0x2000 + a, t == PORTA_B ? 168 : (t == PORTA_A || t == SAIDA) ? 112 : 56);\n            }\n        }\n        i++;\n    } while (i);\n    letra(8 + (px >> 8), 7 + (py >> 8), SETA[((ang + 32) >> 6) & 3], 3);\n    centro(25, \"SENHA DESTE SETOR:\");\n    mostrar_senha(27);\n    esperar_botao(BTN_START);\n    tela_limpa();\n    moldura_hud();\n    passou = 0; apertou = 0;\n}\n\nunsigned int senha(char n) { return (n * 5147) ^ 0x2A6D; }\nchar digito_hex(char d) { if (d < 10) return '0' + d; return 'A' + d - 10; }\nvoid mostrar_senha(char lin) {\n    unsigned int s; char i;\n    s = senha(fase);\n    for (i = 0; i < 4; i++) { letra(14 + i, lin, digito_hex(s >> 12), 3); s = s << 4; }\n}\n\n/* devolve 1 se passou da fase, 0 se a vida acabou */\nchar jogar_fase(void) {\n    tela_limpa();\n    texto(9, 9, \"SETOR\", 3); numero(15, 9, fase + 1, 2); texto(18, 9, \"DE 64\", 3);\n    centro(12, NOME_MUNDO[fase >> 3]);\n    centro(16, (fase & 7) == 7 ? \"ATENCAO: CHEFE NO SETOR\" : DICA[fase & 7]);\n    texto(8, 21, \"SENHA:\", 3); mostrar_senha(21);\n    vigiar();\n    esperar(10);\n    iniciar_fase();\n    vigiar();\n    tela_limpa();\n    PPU_MASK = 0;\n    PPU_CTRL = 0x20;                             /* sprites de 8 x 16 */\n    tocar_musica((fase & 7) == 7 ? 3 : (fase >> 3) % 3);\n    moldura_hud(); hud();\n    passou = 0; apertou = 0; vigiar(); passou = 0;\n    while (1) {\n        imagem();\n        hud();\n        virar();\n        vigiar();\n        if (apertou & BTN_START) { ver_mapa(); continue; }\n        controles();\n        apertou = 0;\n        cs = cos8(ang); sn = sin8(ang);\n        inimigos();\n        projeteis();\n        if (dor > passou) dor -= passou; else dor = 0;\n        passou = 0;\n        vigiar();\n        if (!vida) { music_stop(); return 0; }\n        if (fim_fase) { music_stop(); return 1; }\n    }\n    return 0;\n}\n\n/* ============================================================ telas */\n\n/* setas escolhem os 4 dígitos; START confirma; senha errada volta ao título */\nchar digitar_senha(void) {\n    char d[4]; char i; char p; unsigned int s;\n    for (i = 0; i < 4; i++) d[i] = 0;\n    p = 0;\n    tela_limpa();\n    centro(8, \"DIGITE A SENHA\");\n    centro(18, \"SETAS MUDAM - ENTER CONFIRMA\");\n    while (1) {\n        for (i = 0; i < 4; i++) { letra(12 + (i << 1), 12, digito_hex(d[i]), 3); letra(12 + (i << 1), 13, i == p ? '^' : ' ', 3); }\n        i = esperar_botao(BTN_UP | BTN_DOWN | BTN_LEFT | BTN_RIGHT | BTN_START);\n        if (i & BTN_UP) d[p] = (d[p] + 1) & 15;\n        if (i & BTN_DOWN) d[p] = (d[p] - 1) & 15;\n        if (i & BTN_LEFT) p = (p - 1) & 3;\n        if (i & BTN_RIGHT) p = (p + 1) & 3;\n        if (i & BTN_START) break;\n    }\n    s = 0;\n    for (i = 0; i < 4; i++) s = (s << 4) | d[i];\n    for (i = 0; i < FASES; i++) if (senha(i) == s) return i;\n    centro(22, \"SENHA INVALIDA\");\n    esperar(70);\n    return 255;\n}\n\nvoid titulo(void) {\n    char i; char op;\n    op = 0;\n    while (1) {\n        tela_limpa();\n        for (i = 0; i < 32; i++) { vram_write(0x2000 + (4 << 6) + i, (i & 1) ? 112 : 168); vram_write(0x2000 + (11 << 6) + i, (i & 1) ? 168 : 112); }\n        centro(6, \"CURTO-CIRCUITO\");\n        centro(8, \"64 SETORES EM PRIMEIRA PESSOA\");\n        texto(11, 15, \"NOVO JOGO\", 3);\n        texto(11, 17, \"SENHA\", 3);\n        centro(21, \"SETAS ANDAM   X ATIRA\");\n        centro(23, \"Z TROCA ARMA   ENTER MAPA\");\n        centro(27, \"PROF. DR. EDUARDO W. BRIAO\");\n        tocar_musica(0);\n        while (1) {\n            letra(9, 15, op ? ' ' : '>', 3); letra(9, 17, op ? '>' : ' ', 3);\n            i = esperar_botao(BTN_UP | BTN_DOWN | BTN_START | BTN_A);\n            if (i & (BTN_UP | BTN_DOWN)) op ^= 1;\n            else break;\n        }\n        music_stop();\n        fase = 0;\n        if (!op) return;\n        fase = digitar_senha();\n        if (fase != 255) return;\n    }\n}\n\nvoid final(void) {\n    tela_limpa();\n    tocar_musica(2);\n    centro(6, \"SISTEMA RESTAURADO!\");\n    centro(10, \"O NUCLEO VOLTOU A FUNCIONAR\");\n    centro(12, \"E OS 64 SETORES ESTAO LIMPOS.\");\n    centro(15, \"BOM TRABALHO, TECNICO!\");\n    texto(9, 19, \"PONTOS\", 3); numero(17, 19, pontos, 5);\n    texto(9, 21, \"FALHAS\", 3); numero(17, 21, abatidos, 5);\n    esperar(120);\n    esperar_botao(BTN_START);\n    music_stop();\n}\n\nint main() {\n    PPU_MASK = 0;\n    gerar_tabelas();\n    gerar_tiles();\n    gerar_colunas();\n    quadro_antes = FRAME_LO;\n    while (1) {\n        titulo();\n        vida = 100; escudo = 0; energia = 40; arma = 0; armas = 1; pontos = 0; abatidos = 0;\n        if (fase > 2) armas = 3;\n        if (fase > 12) armas = 7;\n        while (fase < FASES) {\n            if (jogar_fase()) {\n                tela_limpa();\n                centro(12, \"SETOR LIMPO!\");\n                som(CH_PULSE1, 523, 11, 40, 6);\n                fase++;\n                pontos += 100;\n                if (vida < 50) vida = 50;\n                esperar(50);\n            } else {\n                tela_limpa();\n                centro(11, \"VOCE FOI DESCONECTADO\");\n                centro(15, \"ENTER TENTA O SETOR DE NOVO\");\n                esperar(40);\n                esperar_botao(BTN_START);\n                vida = 100; escudo = 50;                  /* uma ajuda para tentar de novo */\n                if (energia < 40) energia = 40;\n            }\n        }\n        final();\n    }\n    return 0;\n}\n","guia":"29-curto-circuito-3d:jogo-10"}];
const DOCUMENTOS = [{"caminho":"docs/00-introducao.md","titulo":"0. Introdução","texto":"# 0. Introdução\n\n**Wakatta8bits — Laboratório de Arquitetura de Computadores e Desenvolvimento de Jogos.**\nDesenvolvido por Prof. Dr. Eduardo Wenzel Brião.\n\n*Wakatta* (わかった) quer dizer, em japonês, \"entendi!\". É exatamente o objetivo deste laboratório: que você **entenda** como um computador funciona por dentro — não lendo sobre ele, mas programando um.\n\n## O que é\n\nA Wakatta8bits é um computador de 8 bits **completo e simulado no navegador**:\n\n- uma **CPU** de 8 bits com registradores A, X, Y, SP, PC e flags N V I Z C;\n- **64 KB de memória** endereçável, com RAM, ROM e dispositivos mapeados em memória;\n- um processador de vídeo (**PPU**) com tela de 256 × 240 pixels, paleta de 256 cores, tiles, sprites e rolagem;\n- um processador de som (**APU**) com quatro canais sintetizados;\n- **controles** (teclado, gamepad e joystick na tela);\n- um **assembler**, um **compilador C próprio** (Wakatta C) e um **depurador visual**.\n\nA arquitetura é inspirada nos consoles de 8 bits dos anos 1980, mas é **original**: o conjunto de instruções, o mapa de memória e o hardware de vídeo e som foram projetados para serem fáceis de explicar. Sempre que a Wakatta8bits é diferente do hardware real em que se inspira, a diferença é intencional e está documentada no capítulo [23 — Limitações e diferenças](23-limitacoes-e-diferencas.md).\n\n## Para quem é\n\n- Estudantes de **Organização e Arquitetura de Computadores**: CPU, ciclo de instrução, memória, E/S, interrupções.\n- Estudantes de **programação de baixo nível**: Assembly, ponteiros, pilha, convenções de chamada.\n- Estudantes de **compiladores**: veja cada linha de C virar Assembly.\n- Quem quer **criar jogos** do jeito que eram feitos: com orçamento de ciclos, tiles e sprites.\n\nNão é preciso instalar nada: basta abrir a página no navegador.\n\n## Trilha sugerida\n\n| Etapa | Capítulos | Você vai… |\n|---|---|---|\n| 1. Fundamentos | 2, 3 | revisar binário/hexadecimal e conhecer os blocos da máquina |\n| 2. CPU | 4, 5, 6 | entender registradores, flags, modos de endereçamento e memória |\n| 3. Assembly | 7, 8, 27 | escrever programas, laços, sub-rotinas e usar a pilha; estudar cada exemplo passo a passo |\n| 4. Dispositivos | 9, 10, 11, 12, 13 | controlar E/S, interrupções, vídeo e som |\n| 5. Wakatta C | 14, 15, 16, 24, 25 | programar em C, entender paletas/tiles/sprites e estudar cada exemplo passo a passo |\n| 6. Jogos | 17, 18, 19, 26 | entender o laço de jogo e estudar os jogos linha a linha |\n| 7. Domínio | 20, 21 | depurar e resolver os exercícios |\n| 8. Matemática e 3D | 28, 29 | construir seno e cosseno, girar um cubo e criar um mundo 3D em primeira pessoa |\n\n**Começando a programar agora?** Vá direto ao capítulo [24 — Sprites, tiles e paletas do zero](24-sprites-tiles-e-paletas.md): ele explica, sem pressupor nada, como os números 0–3 dos desenhos, as subpaletas `PAL0`–`PAL3` e as gavetas de `palette_set` se ligam, e termina com um programa construído do zero, passo a passo. Na IDE, o botão **📖 Explicação** abre a explicação detalhada do exemplo ou jogo que estiver aberto (capítulos [25](25-exemplos-c-passo-a-passo.md), [26](26-jogos-passo-a-passo.md) e [27](27-exemplos-assembly-passo-a-passo.md)).\n\nO professor encontra no capítulo [22 — Guia do professor](22-guia-do-professor.md) uma proposta de sequência didática.\n\n## Primeiros passos (5 minutos)\n\n1. Abra a **IDE** (`ide.html`).\n2. Escolha o modo **Hardware** no topo e o exemplo **\"01 — Registradores e flags\"**.\n3. Clique em **⚙ Compilar** — o programa é carregado, mas **não** executa. Clique em **⏭ Passo** (ou tecle F10) várias vezes, ou em **⏯ Passo a passo** para a IDE avançar sozinha, e observe os registradores e bytes alterados ficarem destacados nas abas **CPU** e **Memória**.\n4. Troque para o modo **C**, abra **\"01 — Olá, Wakatta C\"**, compile e clique em **▶ Executar**. A mensagem aparece no **Console**.\n5. Abra a aba **C → Assembly** e veja as instruções que a CPU realmente executa.\n6. No modo **Jogos**, abra **JOSÉ BROS**, clique em **▶ Executar**, depois na tela, e aperte **Enter** (START).\n\n## Organização desta documentação\n\n| Nº | Capítulo |\n|---|---|\n| 0 | Introdução (este) |\n| 1 | [Como usar a IDE](01-como-usar-a-ide.md) |\n| 2 | [Sistemas de numeração](02-sistemas-de-numeracao.md) |\n| 3 | [Arquitetura geral](03-arquitetura-geral.md) |\n| 4 | [A CPU](04-cpu.md) |\n| 5 | [Referência da ISA](05-referencia-isa.md) |\n| 6 | [Memória](06-memoria.md) |\n| 7 | [Assembly](07-assembly.md) |\n| 8 | [Pilha e sub-rotinas](08-pilha-e-subrotinas.md) |\n| 9 | [Entrada e saída](09-entrada-e-saida.md) |\n| 10 | [Interrupções e tempo](10-interrupcoes-e-tempo.md) |\n| 11 | [PPU — o vídeo](11-ppu-video.md) |\n| 12 | [Gráficos na prática](12-graficos-na-pratica.md) |\n| 13 | [APU — o som](13-apu-som.md) |\n| 14 | [Do C ao Assembly: o compilador](14-do-c-ao-assembly.md) |\n| 15 | [A linguagem Wakatta C](15-wakatta-c.md) |\n| 16 | [Biblioteca wakatta.h](16-biblioteca-wakatta-h.md) |\n| 17 | [O laço de jogo](17-laco-de-jogo.md) |\n| 18 | [Os jogos explicados](18-jogos-explicados.md) |\n| 19 | [JOSÉ BROS por dentro](19-jose-bros.md) |\n| 20 | [Depuração](20-depuracao.md) |\n| 21 | [Exercícios](21-exercicios.md) |\n| 22 | [Guia do professor](22-guia-do-professor.md) |\n| 23 | [Limitações e diferenças](23-limitacoes-e-diferencas.md) |\n| 24 | [Sprites, tiles e paletas do zero (para iniciantes)](24-sprites-tiles-e-paletas.md) |\n| 25 | [Os exemplos em C, passo a passo](25-exemplos-c-passo-a-passo.md) |\n| 26 | [Os jogos, passo a passo](26-jogos-passo-a-passo.md) |\n| 27 | [Os exemplos em Assembly, passo a passo](27-exemplos-assembly-passo-a-passo.md) |\n| 28 | [O cubo 3D: seno, cosseno e perspectiva](28-cubo-3d.md) |\n| 29 | [CURTO-CIRCUITO: um jogo 3D em primeira pessoa](29-curto-circuito-3d.md) |\n| — | [Perguntas frequentes](faq.md) · [Glossário](glossario.md) |\n\n> Projeto educacional independente, de código aberto (licença MIT). Não contém código, imagens, sons ou marcas de terceiros e não possui vínculo, endosso ou homologação institucional.\n"},{"caminho":"docs/01-como-usar-a-ide.md","titulo":"1. Como usar a IDE","texto":"# 1. Como usar a IDE\n\nA IDE (`ide.html`) funciona inteiramente no navegador. Ela abre até por duplo clique no arquivo (sem servidor) e não envia nada pela internet: seus programas ficam guardados **no próprio navegador** (localStorage).\n\n## Visão geral da tela\n\n| Área | Para que serve |\n|---|---|\n| **Topo** | modos (Hardware, Assembly, C, Jogos), link para a documentação, botões **A− / A+** (tamanho das letras) e **☾ Escuro / ☀ Claro** (tema) |\n| **Barra de ferramentas** | exemplos, Novo, Abrir…, Salvar, Exportar, Compilar, Executar, Passo, Passo a passo (e o ritmo), Passo C, Quadro, Reset |\n| **Editor** | código com realce de sintaxe e números de linha; clique num número para criar um **breakpoint** |\n| **Mensagens / Listagem** | erros de compilação (clicáveis), avisos de execução e a listagem do assembler |\n| **Tela 256 × 240** | a saída de vídeo do console; clique nela para jogar |\n| **Console** | texto impresso pelo programa (`print`, `CONSOLE_CHAR`) |\n| **Abas de inspeção** | CPU, Memória, PPU, Paleta e tiles, Áudio, Barramento, C → Assembly; o botão **⤢ Ampliar / ⤡ Compactar** dá a elas uma coluna própria |\n\n## Acessibilidade\n\n- O **tema claro** é o padrão. O botão **☾ Escuro** alterna para o tema escuro e a escolha é lembrada.\n- **A−** e **A+** mudam o tamanho de todas as letras da página (80 % a 180 %). O valor atual aparece entre os botões.\n- As preferências valem para a IDE, a documentação e a página inicial.\n\n## Os quatro modos\n\n| Modo | Linguagem | Exemplos | Aba aberta |\n|---|---|---|---|\n| **Hardware** | Assembly | programas curtos para ver registradores, memória e barramento | Barramento |\n| **Assembly** | Assembly | laços, sub-rotinas, gráficos, som, interrupções | CPU |\n| **C** | Wakatta C | do \"olá\" até colisão e rolagem | C → Assembly |\n| **Jogos** | Wakatta C | os 10 jogos completos | CPU |\n\nCada modo guarda **o seu próprio código** automaticamente. Trocar de modo não apaga nada.\n\n## Compilar é diferente de executar\n\n**Compilar não executa.** O botão ⚙ Compilar só traduz o programa (C → Assembly → código de máquina, ou Assembly → código de máquina), mostra erros e carrega a ROM na máquina, que fica **parada no endereço de início** (`PC = $8000`). Nada roda — nem nos exemplos, nem nos jogos — até você escolher **como** quer executar: em tempo real, uma instrução por vez ou em passo a passo automático. Assim dá para olhar a listagem, o Assembly gerado e a memória inicial antes da primeira instrução.\n\nAbrir um exemplo, abrir um arquivo ou trocar de modo também apenas compila. Se você editar o código e clicar direto em ▶ Executar ou em Passo, a IDE recompila antes, para nunca executar um programa desatualizado.\n\n## Executando\n\n| Botão | Atalho | O que faz |\n|---|---|---|\n| ⚙ Compilar | Ctrl+Enter | compila (C) ou monta (Assembly) e carrega na máquina — **não executa** |\n| ▶ Executar / ⏸ Pausar | F5 | roda em tempo real (60 quadros/s) ou pausa |\n| ⏭ Passo | F10 | executa **uma instrução** e destaca o que ela mudou |\n| ⏯ Passo a passo / ⏸ Parar passos | F8 | executa **uma instrução por vez, sozinho**, no ritmo escolhido ao lado (1 a 60 instruções por segundo); para em breakpoint, HLT, BRK ou erro |\n| Passo C | F11 | executa até a **próxima linha de C** (só no modo C/Jogos) |\n| Quadro | — | executa um quadro inteiro (1/60 s) |\n| ⟲ Reset | — | reinicia a máquina; o programa continua carregado e a RAM volta ao estado inicial |\n\nA **velocidade** (10 % a 400 %) fica no cabeçalho da tela. Em 10 % você vê um jogo em câmera lenta.\n\n## O que mudou em cada passo\n\nDepois de **Passo**, **Passo a passo**, **Passo C** ou **Quadro**, a IDE compara a máquina antes e depois e destaca:\n\n- na aba **CPU**: os registradores alterados (borda e valor em laranja), as flags que trocaram de valor (contorno) e os bytes da pilha escritos;\n- na aba **Memória**: cada byte escrito pelo passo, em **laranja forte**; com **seguir escritas** marcado, a janela pula sozinha para a região onde a instrução escreveu;\n- nas duas abas, a faixa **Mudou neste passo** resume tudo em texto: `A: $00 → $05`, `Z: 0 → 1`, `[$0010]: $00 → $64`, e também as escritas nos dispositivos (`PPU $6005 ← $3F`).\n\nDurante a execução em tempo real o destaque volta a ser o \"alterado desde a última atualização\" (laranja claro).\n\n## Painéis maiores\n\nO botão **⤢ Ampliar** (no canto das abas de inspeção) dá aos painéis CPU, Memória, PPU etc. uma **coluna própria**, com letra maior; em telas mais estreitas eles ocupam a largura toda, abaixo do editor e da tela. **⤡ Compactar** volta ao leiaute de duas colunas. Na aba **Memória** escolha quantas linhas ver (16, 32 ou 64 — até 1 KB de uma vez). A escolha fica salva.\n\nQuando o programa para, a barra de estado explica o motivo: `HLT` (fim), `BRK`, breakpoint ou erro de execução (por exemplo, estouro de pilha). A linha atual fica destacada em amarelo no editor.\n\n## Som\n\nO navegador só permite som depois de um gesto do usuário. Clique em **🔇 Som** (ou na tela) para ligar. O áudio é gerado pela APU virtual, amostra por amostra, e tocado só com a Web Audio padrão do navegador: não carrega nenhum arquivo nem módulo extra, então funciona igual por duplo clique (`file://`), no GitHub Pages ou em qualquer hospedagem estática, sem servidor e sem erro de CORS.\n\n## Controles\n\n| Botão do console | Teclas |\n|---|---|\n| Direcional | setas ou W A S D |\n| A | X ou Espaço (também K) |\n| B | Z (também J) |\n| START | Enter |\n| SELECT | Shift |\n\nPara trocar as teclas, clique em **⌨ Teclas** (acima da tela): escolha o botão, clique em **Trocar** e aperte a nova tecla. A configuração fica salva no navegador; **Restaurar padrão** volta à tabela acima.\n\nGamepads USB/Bluetooth são reconhecidos automaticamente (mapeamento padrão do navegador). Em telas de toque, o botão **🎮** mostra um joystick virtual.\n\nAs teclas só vão para o jogo **enquanto ele executa** e **o cursor não está no editor** — assim você pode digitar código normalmente.\n\n## Arquivos\n\n- **Salvar** baixa o código (`.c` ou `.asm`). **Abrir…** carrega `.c`, `.asm` ou um projeto `.json`.\n- **Exportar** gera um projeto `.wakatta.json` (modo + nome + código), que pode ser enviado ao professor e reaberto em qualquer computador.\n\n## Breakpoints e depuração\n\nClique no número de uma linha para marcar um breakpoint (bolinha vermelha). Em C, o breakpoint vale para a primeira instrução gerada para aquela linha. Veja o capítulo [20 — Depuração](20-depuracao.md).\n\n## Problemas comuns\n\n| Sintoma | Causa provável |\n|---|---|\n| Nada acontece ao apertar as setas | clique na tela do console (o foco estava no editor) e verifique se o programa está executando |\n| Sem som | clique em 🔇 Som; verifique o volume do sistema |\n| \"Escrita em ROM ignorada\" | o programa tentou escrever em $8000–$FFFF (dados constantes) |\n| \"Estouro de pilha\" | recursão profunda demais ou PHA sem PLA correspondente |\n| O jogo ficou lento | o laço do jogo passou de 29 868 ciclos por quadro (capítulo 17) |\n"},{"caminho":"docs/02-sistemas-de-numeracao.md","titulo":"2. Sistemas de numeração","texto":"# 2. Sistemas de numeração\n\nUm computador de 8 bits guarda tudo em **bytes**: grupos de 8 dígitos binários (bits). Para programá-lo precisamos ler números em binário, hexadecimal e decimal com naturalidade.\n\n## Binário\n\nCada bit vale uma potência de 2, da direita para a esquerda:\n\n| bit | 7 | 6 | 5 | 4 | 3 | 2 | 1 | 0 |\n|---|---|---|---|---|---|---|---|---|\n| valor | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |\n\n`%10100101` = 128 + 32 + 4 + 1 = **165**. Um byte vai de 0 (`%00000000`) a 255 (`%11111111`).\n\n## Hexadecimal\n\nCada dígito hexadecimal (0–9, A–F) representa **4 bits** — por isso um byte cabe em exatamente dois dígitos:\n\n| bin | hex | | bin | hex |\n|---|---|---|---|---|\n| 0000 | 0 | | 1000 | 8 |\n| 0001 | 1 | | 1001 | 9 |\n| 0010 | 2 | | 1010 | A |\n| 0011 | 3 | | 1011 | B |\n| 0100 | 4 | | 1100 | C |\n| 0101 | 5 | | 1101 | D |\n| 0110 | 6 | | 1110 | E |\n| 0111 | 7 | | 1111 | F |\n\n`%1010 0101` = `$A5` = 165. Endereços de 16 bits usam 4 dígitos: `$6094`.\n\n## Como escrever números\n\n| Notação | Assembly | Wakatta C |\n|---|---|---|\n| decimal | `100` | `100` |\n| hexadecimal | `$64` ou `0x64` | `0x64` |\n| binário | `%01100100` ou `0b01100100` | — (use hexadecimal) |\n| octal | — | `0144` (zero à esquerda!) |\n| caractere | `'A'` | `'A'` |\n\n## Números negativos: complemento de dois\n\nCom 8 bits, o mesmo padrão pode significar um número **sem sinal** (0–255) ou **com sinal** (−128 a 127). No complemento de dois, o bit 7 indica o sinal e\n\n    −x = (NOT x) + 1\n\n| byte | sem sinal | com sinal |\n|---|---|---|\n| `$00` | 0 | 0 |\n| `$7F` | 127 | 127 |\n| `$80` | 128 | −128 |\n| `$FF` | 255 | −1 |\n\nA CPU **não sabe** qual interpretação você quer: a soma é a mesma. Quem decide é o programa, olhando flags diferentes — **C** (carry) para sem sinal e **V** (overflow) e **N** (negativo) para com sinal.\n\n## 16 bits em 8 bits: little-endian\n\nA CPU trabalha com 8 bits, mas endereços têm 16. Valores de 16 bits ficam em dois bytes consecutivos, **byte baixo primeiro** (little-endian):\n\n    .WORD $1234   →   $34, $12\n\nNo assembler, `<valor` dá o byte baixo e `>valor` o byte alto: `LDA #<$1234` carrega `$34`.\n\n## Somas de 16 bits com carry\n\n    CLC\n    LDA a       ; byte baixo\n    ADC b\n    STA r\n    LDA a+1     ; byte alto + vai-um\n    ADC b+1\n    STA r+1\n\nÉ exatamente o que o compilador Wakatta C gera para `r = a + b;` com `int`.\n\n## Exercícios\n\n1. Converta para hexadecimal: 200, 31, 255, 1000.\n2. Qual o valor com sinal de `$F0`? E de `$90`?\n3. Qual é o resultado de `$F0 + $20` em 8 bits? Quais flags ficam ligadas?\n4. No exemplo \"01 — Registradores e flags\", explique por que `$FF + 1` liga Z e C.\n"},{"caminho":"docs/03-arquitetura-geral.md","titulo":"3. Arquitetura geral","texto":"# 3. Arquitetura geral\n\n## Diagrama de blocos\n\n    +-------------+        barramento de endereços (16 bits)\n    |  CPU 8 bits |==============================================+\n    | A X Y SP PC |        barramento de dados (8 bits)          |\n    |  flags P    |==========+=========+=========+=========+=====+\n    +-------------+          |         |         |         |\n                        +---------+ +-----+  +-----+ +---------+ +---------+\n                        | Memória | | PPU |  | APU | | Entrada | | Sistema |\n                        | RAM/ROM | |vídeo|  | som | | controle| | tempo,  |\n                        +---------+ +-----+  +-----+ +---------+ | RNG,    |\n                        $0000-5FFF  $6000-   $6040-  $6080-      | console |\n                        $8000-FFFF   603F     607F    608F       +---------+\n                                                                  $6090-60FF\n\nTodos os dispositivos compartilham **um único barramento**. A CPU não tem instruções especiais de E/S: para falar com o vídeo ela simplesmente **escreve num endereço** ($6000–$603F) — isso se chama **E/S mapeada em memória**. A aba **Barramento** da IDE mostra, a cada \"Passo\", cada leitura e escrita e qual dispositivo respondeu.\n\n## O ciclo de uma instrução\n\n1. **Busca**: a CPU lê o opcode no endereço PC.\n2. **Decodificação**: a tabela de opcodes diz a instrução e o modo de endereçamento.\n3. **Busca de operandos**: lê 0, 1 ou 2 bytes depois do opcode.\n4. **Cálculo do endereço efetivo** (modos indexados e indiretos).\n5. **Execução**: lê/escreve o dado e atualiza registradores e flags.\n6. PC avança para a próxima instrução (ou para o destino de um desvio).\n\nO custo em ciclos segue uma regra simples e explicável (capítulo 5): basicamente **um ciclo por acesso ao barramento**.\n\n## Tempo: quadros e linhas\n\nO vídeo comanda o relógio da máquina:\n\n| Grandeza | Valor |\n|---|---|\n| ciclos de CPU por linha de vídeo | 114 |\n| linhas por quadro | 262 (240 visíveis + 22 de intervalo vertical) |\n| ciclos por quadro | **29 868** |\n| quadros por segundo | 60 |\n| clock efetivo | 1 792 080 Hz |\n\nA PPU desenha a tela **linha a linha**, enquanto a CPU executa. Na linha 241 começa o **VBlank** (intervalo vertical): o flag de VBlank liga, a CPU pode receber uma interrupção NMI e a instrução `WAI` acorda. É o momento seguro para atualizar sprites e preparar o próximo quadro.\n\nComo a renderização acontece por linha, mudanças feitas no meio do quadro aparecem a partir da linha seguinte — é assim que efeitos como a divisão de tela funcionam.\n\n## Determinismo\n\nA máquina é **determinística**: com o mesmo programa e as mesmas teclas, ela produz exatamente os mesmos quadros, os mesmos sons e os mesmos números \"aleatórios\" (o gerador começa sempre da semente `$ACE1`). Isso permite os testes automáticos do projeto: cada exemplo e cada jogo é executado sem interface e comparado com o resultado esperado.\n\n## Como o código está organizado\n\n| Pasta | Conteúdo |\n|---|---|\n| `src/core` | o hardware: `isa.js` (tabela de instruções), `cpu.js`, `ppu.js`, `apu.js`, `machine.js` (barramento e tempo), `fonte.js` |\n| `src/tools` | `assembler.js` e `disasm.js` |\n| `src/compiler` | o compilador Wakatta C (lexer, parser, semântica, gerador, otimizador, runtime) |\n| `src/platform` | adaptadores do navegador: vídeo (canvas), áudio (Web Audio, blocos agendados), controles |\n| `src/ide` | a interface: editor, painéis, controlador |\n| `lib` | `wakatta.h`/`.c` (biblioteca padrão) e `wakatta_math.h`/`.c` (seno, cosseno e ponto fixo), escritas em Wakatta C |\n| `examples`, `games` | programas de exemplo e jogos |\n| `tests` | testes automáticos (`node --test tests/*.test.js`) |\n| `tools` | build, gerador desta referência da ISA, verificador de JOSÉ BROS |\n\nO núcleo **não conhece o navegador**: a mesma máquina roda na IDE e nos testes em Node.js.\n"},{"caminho":"docs/04-cpu.md","titulo":"4. A CPU","texto":"# 4. A CPU\n\n## Registradores\n\n| Registrador | Bits | Função |\n|---|---|---|\n| **A** | 8 | acumulador: resultado das operações aritméticas e lógicas |\n| **X** | 8 | índice: contadores e deslocamentos (`LDA tabela,X`) |\n| **Y** | 8 | índice: deslocamentos e ponteiros (`LDA (ptr),Y`) |\n| **SP** | 8 | ponteiro de pilha: a pilha ocupa $0100–$01FF; o topo livre é $0100+SP |\n| **PC** | 16 | contador de programa: endereço da próxima instrução |\n| **P** | 8 | estado (flags) N V – – – I Z C |\n\n## Flags\n\n| Flag | Liga quando… | Usada por |\n|---|---|---|\n| **N** (negativo) | bit 7 do resultado é 1 | BMI, BPL |\n| **V** (overflow) | soma/subtração com sinal saiu de −128..127 | BVS, BVC |\n| **I** (interrupção) | IRQs mascaradas (SEI/CLI) | — |\n| **Z** (zero) | o resultado é zero | BEQ, BNE |\n| **C** (carry) | vai-um na soma; sem empréstimo na subtração/comparação; bit expulso nos deslocamentos | BCS, BCC, ADC, SBC, ROL, ROR |\n\n### Comparações\n\n`CMP M` calcula `A − M` sem guardar o resultado:\n\n| Situação (sem sinal) | Z | C | Desvio |\n|---|---|---|---|\n| A = M | 1 | 1 | BEQ |\n| A ≠ M | 0 | – | BNE |\n| A ≥ M | – | 1 | BCS |\n| A < M | 0 | 0 | BCC |\n\nO exemplo **03 — Comparações, flags e desvios** demonstra os três casos.\n\n## Modos de endereçamento\n\nOs 14 modos estão detalhados no capítulo 5. Os mais importantes para começar:\n\n| Modo | Exemplo | Significado |\n|---|---|---|\n| Imediato | `LDA #5` | A ← 5 |\n| Página zero | `LDA $10` | A ← M[$0010] (2 bytes, mais rápido) |\n| Absoluto | `LDA $3000` | A ← M[$3000] |\n| Indexado | `LDA $3000,X` | A ← M[$3000 + X] |\n| Indireto indexado | `LDA ($20),Y` | A ← M[(ponteiro em $20/$21) + Y] |\n| Relativo à pilha | `LDA 3,S` | A ← M[$0100 + SP + 3] |\n\nO assembler escolhe sozinho entre página zero e absoluto quando o endereço é conhecido e menor que $100.\n\n## Reset e vetores\n\nAo ligar ou no botão **Reset**, a CPU:\n\n1. zera A, X e Y, coloca SP = $FF e liga a flag I;\n2. lê o endereço de 16 bits em **$FFFC/$FFFD** (vetor de RESET) e começa a executar ali.\n\nSe o seu programa não define os vetores, o assembler aponta o RESET para o rótulo `inicio` (ou para o início da ROM, $8000).\n\n| Vetor | Endereço | Quando é usado |\n|---|---|---|\n| NMI | $FFFA | início do VBlank, se `PPU_CTRL` bit 7 = 1 |\n| RESET | $FFFC | ao ligar / Reset |\n| IRQ | $FFFE | interrupção mascarável (nenhum dispositivo a gera nesta versão) |\n\n## Instruções extras (melhorias didáticas)\n\nAlém de um conjunto parecido com o do 6502, a Wakatta8bits tem:\n\n| Instrução | Por quê |\n|---|---|\n| `ADD`, `SUB` | somar/subtrair sem se preocupar com o carry de entrada (primeiras aulas) |\n| `PHX`, `PHY`, `PLX`, `PLY` | salvar índices na pilha sem passar por A |\n| `STZ` | gravar zero direto |\n| `BRA` | desvio relativo incondicional |\n| `HLT` | encerrar o programa de forma visível |\n| `WAI` | dormir até o próximo VBlank (sincronizar jogos sem gastar ciclos) |\n| modo `n,S` | acessar parâmetros e variáveis locais na pilha — essencial para o compilador C |\n\n## Erros de execução\n\nA CPU para e mostra a mensagem quando:\n\n- encontra um **opcode inválido** ($BD–$FF);\n- a **pilha estoura** (mais de 256 bytes empilhados) ou é **desempilhada vazia**.\n\n`BRK` ($00) também para a execução, mas como um ponto de parada: clicar em Executar continua.\n"},{"caminho":"docs/05-referencia-isa.md","titulo":"5. Referência do conjunto de instruções (ISA)","texto":"# 5. Referência do conjunto de instruções (ISA)\n\n> Arquivo **gerado** por `node tools/gerar-docs-isa.mjs` a partir de `src/core/isa.js` — a mesma tabela usada pela CPU, pelo assembler e pelo desmontador. Não edite à mão.\n\nA Wakatta8bits tem **64 instruções** e **14 modos de endereçamento**, que combinados geram **189 opcodes** ($00–$BC). Os opcodes são numerados em sequência, na ordem da tabela: `$00` é BRK, de propósito, para que saltar para memória vazia pare a máquina. Os opcodes de $BD a $FF são inválidos e a CPU para com uma mensagem de erro.\n\n## Regra de ciclos\n\nCada instrução custa:\n\n- **1 ciclo por byte** da instrução (busca do opcode e dos operandos);\n- **+1 ciclo por byte de ponteiro** lido nos modos indiretos;\n- **+1 ciclo** por acesso ao dado na memória (**+2** em instruções que leem e escrevem, como INC e ASL);\n- ciclos extras fixos para acessos à pilha (PHA/PLA +1, JSR/RTS +2, RTI +3);\n- **desvio tomado: +1 ciclo**; entrada em interrupção (NMI/IRQ): **7 ciclos**; DMA da OAM: **512 ciclos**.\n\nUm quadro tem 114 ciclos × 262 linhas = **29868 ciclos**, 60 vezes por segundo (clock efetivo de 1.792.080 Hz).\n\n## Modos de endereçamento\n\n| Modo | Sintaxe | Bytes | Exemplo | Descrição |\n|---|---|---|---|---|\n| Implícito | (nenhuma) | 1 | `INX` | O operando está implícito na instrução. |\n| Acumulador | `A` | 1 | `ASL A` | Opera sobre o acumulador A. |\n| Imediato | `#n` | 2 | `LDA #$10` | O operando é o próprio byte seguinte. |\n| Página zero | `zp` | 2 | `LDA $10` | Endereço de 8 bits ($00xx): instrução menor e mais rápida. |\n| Página zero indexado por X | `zp,X` | 2 | `LDA $10,X` | Endereço ($zp + X) & $FF — fica na página zero. |\n| Página zero indexado por Y | `zp,Y` | 2 | `LDX $10,Y` | Endereço ($zp + Y) & $FF. |\n| Absoluto | `end` | 3 | `LDA $3000` | Endereço completo de 16 bits. |\n| Absoluto indexado por X | `end,X` | 3 | `LDA $3000,X` | Endereço + X. |\n| Absoluto indexado por Y | `end,Y` | 3 | `LDA $3000,Y` | Endereço + Y. |\n| Indireto (só JMP) | `(end)` | 3 | `JMP ($0300)` | Lê o destino (16 bits) no endereço dado. |\n| Indireto pré-indexado por X | `(zp,X)` | 2 | `LDA ($20,X)` | Ponteiro na página zero em ($zp + X); lê o dado no endereço apontado. |\n| Indireto pós-indexado por Y | `(zp),Y` | 2 | `LDA ($20),Y` | Ponteiro na página zero em $zp; dado em (ponteiro + Y). Ideal para percorrer vetores. |\n| Relativo (desvios) | `rótulo` | 2 | `BNE laco` | Deslocamento com sinal (−128..127) a partir da instrução seguinte. |\n| Relativo à pilha (melhoria didática) | `n,S` | 2 | `LDA 3,S` | Endereço $0100 + SP + n: acessa parâmetros e variáveis locais na pilha (usado pelo compilador C). Não existe no 6502. |\n\n## Flags (registrador P)\n\n| Bit | Flag | Significado |\n|---|---|---|\n| 7 | N | Negativo: cópia do bit 7 do resultado |\n| 6 | V | Overflow: resultado com sinal não coube em 8 bits (ADD/ADC/SUB/SBC), ou bit 6 do operando (BIT) |\n| 2 | I | Interrupções IRQ mascaradas (1 = ignorar IRQ). A NMI não pode ser mascarada |\n| 1 | Z | Zero: o resultado foi zero |\n| 0 | C | Carry: \"vai-um\" na soma; \"não houve empréstimo\" na subtração e comparação; bit que saiu nos deslocamentos |\n\n## Instruções por grupo\n\n### Controle\n\n#### BRK\n\nPonto de parada: interrompe a execução para o depurador. Executar de novo continua após o BRK. O opcode $00 é BRK: saltar para memória vazia para a máquina. — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `BRK` | $00 | 1 | 1 |\n\n#### NOP\n\nNenhuma operação. — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `NOP` | $01 | 1 | 1 |\n\n#### HLT\n\nPara a CPU definitivamente (fim do programa). Extra didático: não existe no 6502. — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `HLT` | $02 | 1 | 1 |\n\n#### WAI\n\nEspera: a CPU dorme até o início do próximo VBlank ou uma interrupção. Usada para sincronizar jogos a 60 quadros/s. — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `WAI` | $03 | 1 | 1 |\n\n\n### Carga\n\n#### LDA\n\nA ← M — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `LDA #n` | $04 | 2 | 2 |\n| Página zero | `LDA zp` | $05 | 2 | 3 |\n| Página zero indexado por X | `LDA zp,X` | $06 | 2 | 3 |\n| Absoluto | `LDA end` | $07 | 3 | 4 |\n| Absoluto indexado por X | `LDA end,X` | $08 | 3 | 4 |\n| Absoluto indexado por Y | `LDA end,Y` | $09 | 3 | 4 |\n| Indireto pré-indexado por X | `LDA (zp,X)` | $0A | 2 | 5 |\n| Indireto pós-indexado por Y | `LDA (zp),Y` | $0B | 2 | 5 |\n| Relativo à pilha (melhoria didática) | `LDA n,S` | $0C | 2 | 3 |\n\n#### LDX\n\nX ← M — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `LDX #n` | $0D | 2 | 2 |\n| Página zero | `LDX zp` | $0E | 2 | 3 |\n| Página zero indexado por Y | `LDX zp,Y` | $0F | 2 | 3 |\n| Absoluto | `LDX end` | $10 | 3 | 4 |\n| Absoluto indexado por Y | `LDX end,Y` | $11 | 3 | 4 |\n\n#### LDY\n\nY ← M — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `LDY #n` | $12 | 2 | 2 |\n| Página zero | `LDY zp` | $13 | 2 | 3 |\n| Página zero indexado por X | `LDY zp,X` | $14 | 2 | 3 |\n| Absoluto | `LDY end` | $15 | 3 | 4 |\n| Absoluto indexado por X | `LDY end,X` | $16 | 3 | 4 |\n\n\n### Armazenamento\n\n#### STA\n\nM ← A — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Página zero | `STA zp` | $17 | 2 | 3 |\n| Página zero indexado por X | `STA zp,X` | $18 | 2 | 3 |\n| Absoluto | `STA end` | $19 | 3 | 4 |\n| Absoluto indexado por X | `STA end,X` | $1A | 3 | 4 |\n| Absoluto indexado por Y | `STA end,Y` | $1B | 3 | 4 |\n| Indireto pré-indexado por X | `STA (zp,X)` | $1C | 2 | 5 |\n| Indireto pós-indexado por Y | `STA (zp),Y` | $1D | 2 | 5 |\n| Relativo à pilha (melhoria didática) | `STA n,S` | $1E | 2 | 3 |\n\n#### STX\n\nM ← X — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Página zero | `STX zp` | $1F | 2 | 3 |\n| Página zero indexado por Y | `STX zp,Y` | $20 | 2 | 3 |\n| Absoluto | `STX end` | $21 | 3 | 4 |\n\n#### STY\n\nM ← Y — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Página zero | `STY zp` | $22 | 2 | 3 |\n| Página zero indexado por X | `STY zp,X` | $23 | 2 | 3 |\n| Absoluto | `STY end` | $24 | 3 | 4 |\n\n#### STZ\n\nM ← 0 — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Página zero | `STZ zp` | $25 | 2 | 3 |\n| Página zero indexado por X | `STZ zp,X` | $26 | 2 | 3 |\n| Absoluto | `STZ end` | $27 | 3 | 4 |\n| Absoluto indexado por X | `STZ end,X` | $28 | 3 | 4 |\n\n\n### Transferência\n\n#### TAX\n\nX ← A — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `TAX` | $29 | 1 | 1 |\n\n#### TAY\n\nY ← A — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `TAY` | $2A | 1 | 1 |\n\n#### TXA\n\nA ← X — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `TXA` | $2B | 1 | 1 |\n\n#### TYA\n\nA ← Y — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `TYA` | $2C | 1 | 1 |\n\n#### TSX\n\nX ← SP — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `TSX` | $2D | 1 | 1 |\n\n#### TXS\n\nSP ← X — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `TXS` | $2E | 1 | 1 |\n\n\n### Pilha\n\n#### PHA\n\nEmpilha A: M[$0100+SP] ← A; SP ← SP−1 — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `PHA` | $2F | 1 | 2 |\n\n#### PHP\n\nEmpilha P — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `PHP` | $30 | 1 | 2 |\n\n#### PHX\n\nEmpilha X — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `PHX` | $31 | 1 | 2 |\n\n#### PHY\n\nEmpilha Y — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `PHY` | $32 | 1 | 2 |\n\n#### PLA\n\nDesempilha em A: SP ← SP+1; A ← M[$0100+SP] — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `PLA` | $33 | 1 | 2 |\n\n#### PLP\n\nDesempilha em P — flags afetadas: **N V I Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `PLP` | $34 | 1 | 2 |\n\n#### PLX\n\nDesempilha em X — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `PLX` | $35 | 1 | 2 |\n\n#### PLY\n\nDesempilha em Y — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `PLY` | $36 | 1 | 2 |\n\n\n### Aritmética\n\n#### ADD\n\nA ← A + M (ignora o carry de entrada). Extra didático. — flags afetadas: **N V Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `ADD #n` | $37 | 2 | 2 |\n| Página zero | `ADD zp` | $38 | 2 | 3 |\n| Página zero indexado por X | `ADD zp,X` | $39 | 2 | 3 |\n| Absoluto | `ADD end` | $3A | 3 | 4 |\n| Absoluto indexado por X | `ADD end,X` | $3B | 3 | 4 |\n| Absoluto indexado por Y | `ADD end,Y` | $3C | 3 | 4 |\n| Indireto pré-indexado por X | `ADD (zp,X)` | $3D | 2 | 5 |\n| Indireto pós-indexado por Y | `ADD (zp),Y` | $3E | 2 | 5 |\n| Relativo à pilha (melhoria didática) | `ADD n,S` | $3F | 2 | 3 |\n\n#### ADC\n\nA ← A + M + C — flags afetadas: **N V Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `ADC #n` | $40 | 2 | 2 |\n| Página zero | `ADC zp` | $41 | 2 | 3 |\n| Página zero indexado por X | `ADC zp,X` | $42 | 2 | 3 |\n| Absoluto | `ADC end` | $43 | 3 | 4 |\n| Absoluto indexado por X | `ADC end,X` | $44 | 3 | 4 |\n| Absoluto indexado por Y | `ADC end,Y` | $45 | 3 | 4 |\n| Indireto pré-indexado por X | `ADC (zp,X)` | $46 | 2 | 5 |\n| Indireto pós-indexado por Y | `ADC (zp),Y` | $47 | 2 | 5 |\n| Relativo à pilha (melhoria didática) | `ADC n,S` | $48 | 2 | 3 |\n\n#### SUB\n\nA ← A − M (ignora o empréstimo de entrada). C=1 se não houve empréstimo. Extra didático. — flags afetadas: **N V Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `SUB #n` | $49 | 2 | 2 |\n| Página zero | `SUB zp` | $4A | 2 | 3 |\n| Página zero indexado por X | `SUB zp,X` | $4B | 2 | 3 |\n| Absoluto | `SUB end` | $4C | 3 | 4 |\n| Absoluto indexado por X | `SUB end,X` | $4D | 3 | 4 |\n| Absoluto indexado por Y | `SUB end,Y` | $4E | 3 | 4 |\n| Indireto pré-indexado por X | `SUB (zp,X)` | $4F | 2 | 5 |\n| Indireto pós-indexado por Y | `SUB (zp),Y` | $50 | 2 | 5 |\n| Relativo à pilha (melhoria didática) | `SUB n,S` | $51 | 2 | 3 |\n\n#### SBC\n\nA ← A − M − (1−C) — flags afetadas: **N V Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `SBC #n` | $52 | 2 | 2 |\n| Página zero | `SBC zp` | $53 | 2 | 3 |\n| Página zero indexado por X | `SBC zp,X` | $54 | 2 | 3 |\n| Absoluto | `SBC end` | $55 | 3 | 4 |\n| Absoluto indexado por X | `SBC end,X` | $56 | 3 | 4 |\n| Absoluto indexado por Y | `SBC end,Y` | $57 | 3 | 4 |\n| Indireto pré-indexado por X | `SBC (zp,X)` | $58 | 2 | 5 |\n| Indireto pós-indexado por Y | `SBC (zp),Y` | $59 | 2 | 5 |\n| Relativo à pilha (melhoria didática) | `SBC n,S` | $5A | 2 | 3 |\n\n\n### Lógica\n\n#### AND\n\nA ← A AND M — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `AND #n` | $5B | 2 | 2 |\n| Página zero | `AND zp` | $5C | 2 | 3 |\n| Página zero indexado por X | `AND zp,X` | $5D | 2 | 3 |\n| Absoluto | `AND end` | $5E | 3 | 4 |\n| Absoluto indexado por X | `AND end,X` | $5F | 3 | 4 |\n| Absoluto indexado por Y | `AND end,Y` | $60 | 3 | 4 |\n| Indireto pré-indexado por X | `AND (zp,X)` | $61 | 2 | 5 |\n| Indireto pós-indexado por Y | `AND (zp),Y` | $62 | 2 | 5 |\n| Relativo à pilha (melhoria didática) | `AND n,S` | $63 | 2 | 3 |\n\n#### ORA\n\nA ← A OR M — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `ORA #n` | $64 | 2 | 2 |\n| Página zero | `ORA zp` | $65 | 2 | 3 |\n| Página zero indexado por X | `ORA zp,X` | $66 | 2 | 3 |\n| Absoluto | `ORA end` | $67 | 3 | 4 |\n| Absoluto indexado por X | `ORA end,X` | $68 | 3 | 4 |\n| Absoluto indexado por Y | `ORA end,Y` | $69 | 3 | 4 |\n| Indireto pré-indexado por X | `ORA (zp,X)` | $6A | 2 | 5 |\n| Indireto pós-indexado por Y | `ORA (zp),Y` | $6B | 2 | 5 |\n| Relativo à pilha (melhoria didática) | `ORA n,S` | $6C | 2 | 3 |\n\n#### EOR\n\nA ← A XOR M — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `EOR #n` | $6D | 2 | 2 |\n| Página zero | `EOR zp` | $6E | 2 | 3 |\n| Página zero indexado por X | `EOR zp,X` | $6F | 2 | 3 |\n| Absoluto | `EOR end` | $70 | 3 | 4 |\n| Absoluto indexado por X | `EOR end,X` | $71 | 3 | 4 |\n| Absoluto indexado por Y | `EOR end,Y` | $72 | 3 | 4 |\n| Indireto pré-indexado por X | `EOR (zp,X)` | $73 | 2 | 5 |\n| Indireto pós-indexado por Y | `EOR (zp),Y` | $74 | 2 | 5 |\n| Relativo à pilha (melhoria didática) | `EOR n,S` | $75 | 2 | 3 |\n\n#### BIT\n\nZ ← (A AND M)=0; N ← M7; V ← M6 (no modo imediato só Z muda) — flags afetadas: **N V Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `BIT #n` | $76 | 2 | 2 |\n| Página zero | `BIT zp` | $77 | 2 | 3 |\n| Absoluto | `BIT end` | $78 | 3 | 4 |\n\n\n### Comparação\n\n#### CMP\n\nCalcula A − M e ajusta flags (C=1 se A ≥ M sem sinal) — flags afetadas: **N Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `CMP #n` | $79 | 2 | 2 |\n| Página zero | `CMP zp` | $7A | 2 | 3 |\n| Página zero indexado por X | `CMP zp,X` | $7B | 2 | 3 |\n| Absoluto | `CMP end` | $7C | 3 | 4 |\n| Absoluto indexado por X | `CMP end,X` | $7D | 3 | 4 |\n| Absoluto indexado por Y | `CMP end,Y` | $7E | 3 | 4 |\n| Indireto pré-indexado por X | `CMP (zp,X)` | $7F | 2 | 5 |\n| Indireto pós-indexado por Y | `CMP (zp),Y` | $80 | 2 | 5 |\n| Relativo à pilha (melhoria didática) | `CMP n,S` | $81 | 2 | 3 |\n\n#### CPX\n\nCalcula X − M e ajusta flags — flags afetadas: **N Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `CPX #n` | $82 | 2 | 2 |\n| Página zero | `CPX zp` | $83 | 2 | 3 |\n| Absoluto | `CPX end` | $84 | 3 | 4 |\n\n#### CPY\n\nCalcula Y − M e ajusta flags — flags afetadas: **N Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Imediato | `CPY #n` | $85 | 2 | 2 |\n| Página zero | `CPY zp` | $86 | 2 | 3 |\n| Absoluto | `CPY end` | $87 | 3 | 4 |\n\n\n### Incremento\n\n#### INC\n\nM ← M + 1 (ou A, no modo acumulador) — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Acumulador | `INC A` | $88 | 1 | 1 |\n| Página zero | `INC zp` | $89 | 2 | 4 |\n| Página zero indexado por X | `INC zp,X` | $8A | 2 | 4 |\n| Absoluto | `INC end` | $8B | 3 | 5 |\n| Absoluto indexado por X | `INC end,X` | $8C | 3 | 5 |\n\n#### DEC\n\nM ← M − 1 (ou A) — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Acumulador | `DEC A` | $8D | 1 | 1 |\n| Página zero | `DEC zp` | $8E | 2 | 4 |\n| Página zero indexado por X | `DEC zp,X` | $8F | 2 | 4 |\n| Absoluto | `DEC end` | $90 | 3 | 5 |\n| Absoluto indexado por X | `DEC end,X` | $91 | 3 | 5 |\n\n#### INX\n\nX ← X + 1 — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `INX` | $92 | 1 | 1 |\n\n#### INY\n\nY ← Y + 1 — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `INY` | $93 | 1 | 1 |\n\n#### DEX\n\nX ← X − 1 — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `DEX` | $94 | 1 | 1 |\n\n#### DEY\n\nY ← Y − 1 — flags afetadas: **N Z**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `DEY` | $95 | 1 | 1 |\n\n\n### Deslocamento\n\n#### ASL\n\nC ← b7; M ← M << 1 — flags afetadas: **N Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Acumulador | `ASL A` | $96 | 1 | 1 |\n| Página zero | `ASL zp` | $97 | 2 | 4 |\n| Página zero indexado por X | `ASL zp,X` | $98 | 2 | 4 |\n| Absoluto | `ASL end` | $99 | 3 | 5 |\n| Absoluto indexado por X | `ASL end,X` | $9A | 3 | 5 |\n\n#### LSR\n\nC ← b0; M ← M >> 1 — flags afetadas: **N Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Acumulador | `LSR A` | $9B | 1 | 1 |\n| Página zero | `LSR zp` | $9C | 2 | 4 |\n| Página zero indexado por X | `LSR zp,X` | $9D | 2 | 4 |\n| Absoluto | `LSR end` | $9E | 3 | 5 |\n| Absoluto indexado por X | `LSR end,X` | $9F | 3 | 5 |\n\n#### ROL\n\nRotação à esquerda através do carry — flags afetadas: **N Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Acumulador | `ROL A` | $A0 | 1 | 1 |\n| Página zero | `ROL zp` | $A1 | 2 | 4 |\n| Página zero indexado por X | `ROL zp,X` | $A2 | 2 | 4 |\n| Absoluto | `ROL end` | $A3 | 3 | 5 |\n| Absoluto indexado por X | `ROL end,X` | $A4 | 3 | 5 |\n\n#### ROR\n\nRotação à direita através do carry — flags afetadas: **N Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Acumulador | `ROR A` | $A5 | 1 | 1 |\n| Página zero | `ROR zp` | $A6 | 2 | 4 |\n| Página zero indexado por X | `ROR zp,X` | $A7 | 2 | 4 |\n| Absoluto | `ROR end` | $A8 | 3 | 5 |\n| Absoluto indexado por X | `ROR end,X` | $A9 | 3 | 5 |\n\n\n### Desvio\n\n#### JMP\n\nPC ← endereço — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Absoluto | `JMP end` | $AA | 3 | 3 |\n| Indireto (só JMP) | `JMP (end)` | $AB | 3 | 5 |\n\n#### BEQ\n\nDesvia se Z=1 (igual / zero) — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Relativo (desvios) | `BEQ rótulo` | $AF | 2 | 2 (+1 se desviar) |\n\n#### BNE\n\nDesvia se Z=0 (diferente) — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Relativo (desvios) | `BNE rótulo` | $B0 | 2 | 2 (+1 se desviar) |\n\n#### BCS\n\nDesvia se C=1 (≥ sem sinal) — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Relativo (desvios) | `BCS rótulo` | $B1 | 2 | 2 (+1 se desviar) |\n\n#### BCC\n\nDesvia se C=0 (< sem sinal) — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Relativo (desvios) | `BCC rótulo` | $B2 | 2 | 2 (+1 se desviar) |\n\n#### BMI\n\nDesvia se N=1 (negativo) — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Relativo (desvios) | `BMI rótulo` | $B3 | 2 | 2 (+1 se desviar) |\n\n#### BPL\n\nDesvia se N=0 (positivo) — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Relativo (desvios) | `BPL rótulo` | $B4 | 2 | 2 (+1 se desviar) |\n\n#### BVS\n\nDesvia se V=1 (overflow) — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Relativo (desvios) | `BVS rótulo` | $B5 | 2 | 2 (+1 se desviar) |\n\n#### BVC\n\nDesvia se V=0 — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Relativo (desvios) | `BVC rótulo` | $B6 | 2 | 2 (+1 se desviar) |\n\n#### BRA\n\nDesvio relativo incondicional — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Relativo (desvios) | `BRA rótulo` | $B7 | 2 | 2 (+1 se desviar) |\n\n\n### Subrotina\n\n#### JSR\n\nEmpilha o endereço de retorno (byte alto, depois baixo) e salta. Retorno = endereço da instrução seguinte (o 6502 empilha retorno−1). — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Absoluto | `JSR end` | $AC | 3 | 5 |\n\n#### RTS\n\nDesempilha o endereço de retorno (baixo, depois alto) e salta para ele. — não altera flags.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `RTS` | $AD | 1 | 3 |\n\n#### RTI\n\nRetorno de interrupção: desempilha P e depois PC. — flags afetadas: **N V I Z C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `RTI` | $AE | 1 | 4 |\n\n\n### Flags\n\n#### CLC\n\nC ← 0 — flags afetadas: **C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `CLC` | $B8 | 1 | 1 |\n\n#### SEC\n\nC ← 1 — flags afetadas: **C**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `SEC` | $B9 | 1 | 1 |\n\n#### CLI\n\nI ← 0 (habilita IRQ) — flags afetadas: **I**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `CLI` | $BA | 1 | 1 |\n\n#### SEI\n\nI ← 1 (mascara IRQ) — flags afetadas: **I**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `SEI` | $BB | 1 | 1 |\n\n#### CLV\n\nV ← 0 — flags afetadas: **V**.\n\n| Modo | Sintaxe | Opcode | Bytes | Ciclos |\n|---|---|---|---|---|\n| Implícito | `CLV` | $BC | 1 | 1 |\n\n## Apelidos aceitos pelo assembler\n\nPara compatibilidade com programas da v0.1: `PUSH` = `PHA`, `POP` = `PLA`, `JZ` = `BEQ`, `JNZ` = `BNE`, `JC` = `BCS`, `JNC` = `BCC`.\n\n## Tabela de opcodes (ordem numérica)\n\n| Opcode | Instrução | Modo | Bytes | Ciclos |\n|---|---|---|---|---|\n| $00 | BRK | Implícito | 1 | 1 |\n| $01 | NOP | Implícito | 1 | 1 |\n| $02 | HLT | Implícito | 1 | 1 |\n| $03 | WAI | Implícito | 1 | 1 |\n| $04 | LDA | Imediato | 2 | 2 |\n| $05 | LDA | Página zero | 2 | 3 |\n| $06 | LDA | Página zero indexado por X | 2 | 3 |\n| $07 | LDA | Absoluto | 3 | 4 |\n| $08 | LDA | Absoluto indexado por X | 3 | 4 |\n| $09 | LDA | Absoluto indexado por Y | 3 | 4 |\n| $0A | LDA | Indireto pré-indexado por X | 2 | 5 |\n| $0B | LDA | Indireto pós-indexado por Y | 2 | 5 |\n| $0C | LDA | Relativo à pilha (melhoria didática) | 2 | 3 |\n| $0D | LDX | Imediato | 2 | 2 |\n| $0E | LDX | Página zero | 2 | 3 |\n| $0F | LDX | Página zero indexado por Y | 2 | 3 |\n| $10 | LDX | Absoluto | 3 | 4 |\n| $11 | LDX | Absoluto indexado por Y | 3 | 4 |\n| $12 | LDY | Imediato | 2 | 2 |\n| $13 | LDY | Página zero | 2 | 3 |\n| $14 | LDY | Página zero indexado por X | 2 | 3 |\n| $15 | LDY | Absoluto | 3 | 4 |\n| $16 | LDY | Absoluto indexado por X | 3 | 4 |\n| $17 | STA | Página zero | 2 | 3 |\n| $18 | STA | Página zero indexado por X | 2 | 3 |\n| $19 | STA | Absoluto | 3 | 4 |\n| $1A | STA | Absoluto indexado por X | 3 | 4 |\n| $1B | STA | Absoluto indexado por Y | 3 | 4 |\n| $1C | STA | Indireto pré-indexado por X | 2 | 5 |\n| $1D | STA | Indireto pós-indexado por Y | 2 | 5 |\n| $1E | STA | Relativo à pilha (melhoria didática) | 2 | 3 |\n| $1F | STX | Página zero | 2 | 3 |\n| $20 | STX | Página zero indexado por Y | 2 | 3 |\n| $21 | STX | Absoluto | 3 | 4 |\n| $22 | STY | Página zero | 2 | 3 |\n| $23 | STY | Página zero indexado por X | 2 | 3 |\n| $24 | STY | Absoluto | 3 | 4 |\n| $25 | STZ | Página zero | 2 | 3 |\n| $26 | STZ | Página zero indexado por X | 2 | 3 |\n| $27 | STZ | Absoluto | 3 | 4 |\n| $28 | STZ | Absoluto indexado por X | 3 | 4 |\n| $29 | TAX | Implícito | 1 | 1 |\n| $2A | TAY | Implícito | 1 | 1 |\n| $2B | TXA | Implícito | 1 | 1 |\n| $2C | TYA | Implícito | 1 | 1 |\n| $2D | TSX | Implícito | 1 | 1 |\n| $2E | TXS | Implícito | 1 | 1 |\n| $2F | PHA | Implícito | 1 | 2 |\n| $30 | PHP | Implícito | 1 | 2 |\n| $31 | PHX | Implícito | 1 | 2 |\n| $32 | PHY | Implícito | 1 | 2 |\n| $33 | PLA | Implícito | 1 | 2 |\n| $34 | PLP | Implícito | 1 | 2 |\n| $35 | PLX | Implícito | 1 | 2 |\n| $36 | PLY | Implícito | 1 | 2 |\n| $37 | ADD | Imediato | 2 | 2 |\n| $38 | ADD | Página zero | 2 | 3 |\n| $39 | ADD | Página zero indexado por X | 2 | 3 |\n| $3A | ADD | Absoluto | 3 | 4 |\n| $3B | ADD | Absoluto indexado por X | 3 | 4 |\n| $3C | ADD | Absoluto indexado por Y | 3 | 4 |\n| $3D | ADD | Indireto pré-indexado por X | 2 | 5 |\n| $3E | ADD | Indireto pós-indexado por Y | 2 | 5 |\n| $3F | ADD | Relativo à pilha (melhoria didática) | 2 | 3 |\n| $40 | ADC | Imediato | 2 | 2 |\n| $41 | ADC | Página zero | 2 | 3 |\n| $42 | ADC | Página zero indexado por X | 2 | 3 |\n| $43 | ADC | Absoluto | 3 | 4 |\n| $44 | ADC | Absoluto indexado por X | 3 | 4 |\n| $45 | ADC | Absoluto indexado por Y | 3 | 4 |\n| $46 | ADC | Indireto pré-indexado por X | 2 | 5 |\n| $47 | ADC | Indireto pós-indexado por Y | 2 | 5 |\n| $48 | ADC | Relativo à pilha (melhoria didática) | 2 | 3 |\n| $49 | SUB | Imediato | 2 | 2 |\n| $4A | SUB | Página zero | 2 | 3 |\n| $4B | SUB | Página zero indexado por X | 2 | 3 |\n| $4C | SUB | Absoluto | 3 | 4 |\n| $4D | SUB | Absoluto indexado por X | 3 | 4 |\n| $4E | SUB | Absoluto indexado por Y | 3 | 4 |\n| $4F | SUB | Indireto pré-indexado por X | 2 | 5 |\n| $50 | SUB | Indireto pós-indexado por Y | 2 | 5 |\n| $51 | SUB | Relativo à pilha (melhoria didática) | 2 | 3 |\n| $52 | SBC | Imediato | 2 | 2 |\n| $53 | SBC | Página zero | 2 | 3 |\n| $54 | SBC | Página zero indexado por X | 2 | 3 |\n| $55 | SBC | Absoluto | 3 | 4 |\n| $56 | SBC | Absoluto indexado por X | 3 | 4 |\n| $57 | SBC | Absoluto indexado por Y | 3 | 4 |\n| $58 | SBC | Indireto pré-indexado por X | 2 | 5 |\n| $59 | SBC | Indireto pós-indexado por Y | 2 | 5 |\n| $5A | SBC | Relativo à pilha (melhoria didática) | 2 | 3 |\n| $5B | AND | Imediato | 2 | 2 |\n| $5C | AND | Página zero | 2 | 3 |\n| $5D | AND | Página zero indexado por X | 2 | 3 |\n| $5E | AND | Absoluto | 3 | 4 |\n| $5F | AND | Absoluto indexado por X | 3 | 4 |\n| $60 | AND | Absoluto indexado por Y | 3 | 4 |\n| $61 | AND | Indireto pré-indexado por X | 2 | 5 |\n| $62 | AND | Indireto pós-indexado por Y | 2 | 5 |\n| $63 | AND | Relativo à pilha (melhoria didática) | 2 | 3 |\n| $64 | ORA | Imediato | 2 | 2 |\n| $65 | ORA | Página zero | 2 | 3 |\n| $66 | ORA | Página zero indexado por X | 2 | 3 |\n| $67 | ORA | Absoluto | 3 | 4 |\n| $68 | ORA | Absoluto indexado por X | 3 | 4 |\n| $69 | ORA | Absoluto indexado por Y | 3 | 4 |\n| $6A | ORA | Indireto pré-indexado por X | 2 | 5 |\n| $6B | ORA | Indireto pós-indexado por Y | 2 | 5 |\n| $6C | ORA | Relativo à pilha (melhoria didática) | 2 | 3 |\n| $6D | EOR | Imediato | 2 | 2 |\n| $6E | EOR | Página zero | 2 | 3 |\n| $6F | EOR | Página zero indexado por X | 2 | 3 |\n| $70 | EOR | Absoluto | 3 | 4 |\n| $71 | EOR | Absoluto indexado por X | 3 | 4 |\n| $72 | EOR | Absoluto indexado por Y | 3 | 4 |\n| $73 | EOR | Indireto pré-indexado por X | 2 | 5 |\n| $74 | EOR | Indireto pós-indexado por Y | 2 | 5 |\n| $75 | EOR | Relativo à pilha (melhoria didática) | 2 | 3 |\n| $76 | BIT | Imediato | 2 | 2 |\n| $77 | BIT | Página zero | 2 | 3 |\n| $78 | BIT | Absoluto | 3 | 4 |\n| $79 | CMP | Imediato | 2 | 2 |\n| $7A | CMP | Página zero | 2 | 3 |\n| $7B | CMP | Página zero indexado por X | 2 | 3 |\n| $7C | CMP | Absoluto | 3 | 4 |\n| $7D | CMP | Absoluto indexado por X | 3 | 4 |\n| $7E | CMP | Absoluto indexado por Y | 3 | 4 |\n| $7F | CMP | Indireto pré-indexado por X | 2 | 5 |\n| $80 | CMP | Indireto pós-indexado por Y | 2 | 5 |\n| $81 | CMP | Relativo à pilha (melhoria didática) | 2 | 3 |\n| $82 | CPX | Imediato | 2 | 2 |\n| $83 | CPX | Página zero | 2 | 3 |\n| $84 | CPX | Absoluto | 3 | 4 |\n| $85 | CPY | Imediato | 2 | 2 |\n| $86 | CPY | Página zero | 2 | 3 |\n| $87 | CPY | Absoluto | 3 | 4 |\n| $88 | INC | Acumulador | 1 | 1 |\n| $89 | INC | Página zero | 2 | 4 |\n| $8A | INC | Página zero indexado por X | 2 | 4 |\n| $8B | INC | Absoluto | 3 | 5 |\n| $8C | INC | Absoluto indexado por X | 3 | 5 |\n| $8D | DEC | Acumulador | 1 | 1 |\n| $8E | DEC | Página zero | 2 | 4 |\n| $8F | DEC | Página zero indexado por X | 2 | 4 |\n| $90 | DEC | Absoluto | 3 | 5 |\n| $91 | DEC | Absoluto indexado por X | 3 | 5 |\n| $92 | INX | Implícito | 1 | 1 |\n| $93 | INY | Implícito | 1 | 1 |\n| $94 | DEX | Implícito | 1 | 1 |\n| $95 | DEY | Implícito | 1 | 1 |\n| $96 | ASL | Acumulador | 1 | 1 |\n| $97 | ASL | Página zero | 2 | 4 |\n| $98 | ASL | Página zero indexado por X | 2 | 4 |\n| $99 | ASL | Absoluto | 3 | 5 |\n| $9A | ASL | Absoluto indexado por X | 3 | 5 |\n| $9B | LSR | Acumulador | 1 | 1 |\n| $9C | LSR | Página zero | 2 | 4 |\n| $9D | LSR | Página zero indexado por X | 2 | 4 |\n| $9E | LSR | Absoluto | 3 | 5 |\n| $9F | LSR | Absoluto indexado por X | 3 | 5 |\n| $A0 | ROL | Acumulador | 1 | 1 |\n| $A1 | ROL | Página zero | 2 | 4 |\n| $A2 | ROL | Página zero indexado por X | 2 | 4 |\n| $A3 | ROL | Absoluto | 3 | 5 |\n| $A4 | ROL | Absoluto indexado por X | 3 | 5 |\n| $A5 | ROR | Acumulador | 1 | 1 |\n| $A6 | ROR | Página zero | 2 | 4 |\n| $A7 | ROR | Página zero indexado por X | 2 | 4 |\n| $A8 | ROR | Absoluto | 3 | 5 |\n| $A9 | ROR | Absoluto indexado por X | 3 | 5 |\n| $AA | JMP | Absoluto | 3 | 3 |\n| $AB | JMP | Indireto (só JMP) | 3 | 5 |\n| $AC | JSR | Absoluto | 3 | 5 |\n| $AD | RTS | Implícito | 1 | 3 |\n| $AE | RTI | Implícito | 1 | 4 |\n| $AF | BEQ | Relativo (desvios) | 2 | 2 |\n| $B0 | BNE | Relativo (desvios) | 2 | 2 |\n| $B1 | BCS | Relativo (desvios) | 2 | 2 |\n| $B2 | BCC | Relativo (desvios) | 2 | 2 |\n| $B3 | BMI | Relativo (desvios) | 2 | 2 |\n| $B4 | BPL | Relativo (desvios) | 2 | 2 |\n| $B5 | BVS | Relativo (desvios) | 2 | 2 |\n| $B6 | BVC | Relativo (desvios) | 2 | 2 |\n| $B7 | BRA | Relativo (desvios) | 2 | 2 |\n| $B8 | CLC | Implícito | 1 | 1 |\n| $B9 | SEC | Implícito | 1 | 1 |\n| $BA | CLI | Implícito | 1 | 1 |\n| $BB | SEI | Implícito | 1 | 1 |\n| $BC | CLV | Implícito | 1 | 1 |\n\n## Registradores de E/S predefinidos no assembler\n\nTodos estes nomes podem ser usados diretamente no Assembly (`STA CONSOLE_CHAR`).\n\n| Nome | Endereço |\n|---|---|\n| `PPU_CTRL` | $6000 |\n| `PPU_MASK` | $6001 |\n| `PPU_STATUS` | $6002 |\n| `OAM_ADDR` | $6003 |\n| `OAM_DATA` | $6004 |\n| `SCROLL_X` | $6005 |\n| `SCROLL_XH` | $6006 |\n| `SCROLL_Y` | $6007 |\n| `SCROLL_YH` | $6008 |\n| `VRAM_ADDR_HI` | $6009 |\n| `VRAM_ADDR_LO` | $600A |\n| `VRAM_DATA` | $600B |\n| `OAM_DMA` | $600C |\n| `SPLIT_Y` | $600D |\n| `COL_A` | $600E |\n| `COL_B` | $600F |\n| `BMP_X` | $6010 |\n| `BMP_Y` | $6011 |\n| `BMP_COLOR` | $6012 |\n| `BMP_FILL` | $6013 |\n| `VRAM_INC` | $6014 |\n| `APU_P1` | $6040 |\n| `APU_P2` | $6048 |\n| `APU_TRI` | $6050 |\n| `APU_NOISE` | $6058 |\n| `APU_ENABLE` | $6060 |\n| `APU_MASTER` | $6061 |\n| `PAD1` | $6080 |\n| `PAD1_PRESS` | $6081 |\n| `PAD1_REL` | $6082 |\n| `PAD2` | $6083 |\n| `PAD2_PRESS` | $6084 |\n| `PAD2_REL` | $6085 |\n| `KEY_CHAR` | $6086 |\n| `FRAME_LO` | $6090 |\n| `FRAME_HI` | $6091 |\n| `RNG` | $6092 |\n| `CONSOLE_CHAR` | $6094 |\n| `PRINT_U8` | $6095 |\n| `PRINT_LO` | $6096 |\n| `PRINT_HI` | $6097 |\n| `VEC_NMI` | $FFFA |\n| `VEC_RESET` | $FFFC |\n| `VEC_IRQ` | $FFFE |\n\n## Mapa de memória\n\n| Faixa | Região | Uso |\n|---|---|---|\n| $0000–$00FF | Página zero | Variáveis rápidas e ponteiros (modos zp, (zp),Y). O runtime C usa $00–$1F. |\n| $0100–$01FF | Pilha | Pilha de hardware. SP aponta para a próxima posição livre ($0100+SP). |\n| $0200–$02FF | Cópia da OAM | Convenção: 64 sprites × 4 bytes enviados à PPU por DMA (OAM_DMA ← $02). |\n| $0300–$5FFF | RAM geral | Dados do programa. Variáveis globais do Wakatta C começam em $0300. |\n| $6000–$603F | PPU | Registradores do hardware gráfico. |\n| $6040–$607F | APU | Registradores do hardware sonoro. |\n| $6080–$608F | Entrada | Controles e teclado. |\n| $6090–$60FF | Sistema | Contador de quadros, gerador aleatório, console de depuração. |\n| $6100–$7FFF | Reservado | Não mapeado: leitura devolve 0; escrita é ignorada e gera aviso. |\n| $8000–$FFF9 | ROM | Programa e dados constantes. Escritas são bloqueadas e geram aviso. |\n| $FFFA–$FFFF | Vetores | $FFFA NMI · $FFFC RESET · $FFFE IRQ (endereços de 16 bits). |\n"},{"caminho":"docs/06-memoria.md","titulo":"6. Memória","texto":"# 6. Memória\n\nA CPU enxerga **65 536 endereços** ($0000–$FFFF), cada um com um byte. Nem todos são RAM: alguns são ROM, outros são registradores de dispositivos.\n\n## Mapa de memória\n\n| Faixa | Região | Uso |\n|---|---|---|\n| $0000–$00FF | **Página zero** | variáveis rápidas e ponteiros. O runtime do C usa $00–$1F |\n| $0100–$01FF | **Pilha** | endereços de retorno, registradores salvos, parâmetros e locais do C |\n| $0200–$02FF | **Cópia da OAM** | convenção: 64 sprites × 4 bytes, enviados à PPU por DMA |\n| $0300–$5FFF | **RAM geral** | dados do programa; as globais do C começam em $0300 |\n| $6000–$603F | **PPU** | vídeo |\n| $6040–$607F | **APU** | som |\n| $6080–$608F | **Entrada** | controles e teclado |\n| $6090–$60FF | **Sistema** | contador de quadros, números aleatórios, console |\n| $6100–$7FFF | **Reservado** | lê 0; escrita é ignorada e gera aviso |\n| $8000–$FFF9 | **ROM** | programa e dados constantes; escrita bloqueada com aviso |\n| $FFFA–$FFFF | **Vetores** | NMI, RESET, IRQ |\n\n## Por que a página zero é especial\n\n`LDA $10` ocupa **2 bytes** e custa 3 ciclos; `LDA $3010` ocupa **3 bytes** e custa 4. Além disso, os modos indiretos `(zp),Y` e `(zp,X)` só aceitam ponteiros na página zero. Por isso o compilador C guarda ali seus temporários (`__t0`–`__t7` em $00–$07) e ponteiros (`__ptr` em $10, `__ptr2` em $12).\n\n## RAM × ROM\n\nO programa montado é gravado a partir de **$8000** (ROM). Tentar escrever na ROM não muda nada e gera o aviso `Escrita em ROM ignorada: $xxxx` — um erro comum ao usar um ponteiro errado.\n\nQuando você aperta **Reset**, a máquina restaura **a imagem original do programa**: a ROM volta igual e a RAM volta aos valores iniciais (variáveis globais do C são copiadas da ROM para a RAM pelo código de partida `crt0`).\n\n## Visualizando a memória\n\nNa aba **Memória**:\n\n- digite um endereço (`$0300`) ou use os atalhos (Pág. zero, Pilha, OAM, RAM, E/S, ROM, Vetores);\n- bytes **alterados** desde a última atualização ficam laranja;\n- o contorno marca o PC e o sublinhado marca o topo da pilha;\n- a coluna da direita mostra os bytes como texto.\n\nA leitura feita pelo painel **não perturba** o hardware: ler $6002 pelo painel não limpa o VBlank, e ler $6092 não sorteia um número novo.\n\n## Como o C usa a memória\n\n| O quê | Onde |\n|---|---|\n| código das funções | ROM a partir de $8000 |\n| `const` (tabelas, textos) | ROM |\n| variáveis globais e `static` | RAM a partir de $0300 |\n| vetores locais | memória estática (como `static`) |\n| parâmetros e variáveis locais simples | pilha ($0100–$01FF) |\n| temporários do compilador | página zero ($00–$1F) |\n\nA IDE informa ao compilar quantos bytes de ROM e de RAM global o programa usa.\n"},{"caminho":"docs/07-assembly.md","titulo":"7. Programando em Assembly","texto":"# 7. Programando em Assembly\n\n## Formato de uma linha\n\n    rotulo:  MNEMONICO operando   ; comentário\n\n- **Rótulos** terminam com `:` e marcam endereços. Rótulos que começam com `@` são **locais**: valem só até o próximo rótulo normal, então `@laco` pode se repetir em sub-rotinas diferentes.\n- **Comentários** começam com `;` ou `//`.\n- Maiúsculas e minúsculas são equivalentes nos mnemônicos e diretivas.\n\n## Constantes e expressões\n\n    VIDAS = 3              ; constante\n    .EQU BASE, $40         ; outra forma\n            LDA #VIDAS+1\n            STA BASE*2\n            LDA #<mensagem ; byte baixo do endereço\n            LDX #>mensagem ; byte alto\n    aqui:   JMP *          ; * é o endereço atual (laço infinito)\n\nOperadores: `+ - * / %`, `& | ^ ~`, `<< >>`, parênteses, e os prefixos `<` (byte baixo) e `>` (byte alto).\n\nTodos os registradores de E/S têm nomes predefinidos (`PPU_CTRL`, `BMP_COLOR`, `PAD1`, `CONSOLE_CHAR`…). A lista completa está no capítulo 5.\n\n## Diretivas\n\n| Diretiva | Exemplo | Efeito |\n|---|---|---|\n| `.ORG` | `.ORG $9000` | continua a montagem neste endereço |\n| `.BYTE` | `.BYTE 1, $FF, 'A'` | bytes |\n| `.WORD` | `.WORD inicio, $1234` | palavras de 16 bits (little-endian) |\n| `.TEXT` | `.TEXT \"OLA\"` | texto sem terminador |\n| `.ASCIIZ` | `.ASCIIZ \"OLA\"` | texto terminado em 0 |\n| `.RES` | `.RES 10, 0` | reserva n bytes (com valor opcional) |\n| `.ALIGN` | `.ALIGN 256` | avança até um múltiplo |\n| `.EQU` | `.EQU N, 5` | define constante |\n| `.LINE` | `.LINE 12` | associa o código seguinte a uma linha de C (usada pelo compilador) |\n\n## Ponto de entrada e vetores\n\nO programa começa em `$8000` por padrão. A execução inicia no rótulo **`inicio`** (se existir). Para tratar interrupções, defina os vetores no fim da ROM:\n\n            .ORG $FFFA\n            .WORD nmi, inicio, 0     ; NMI, RESET, IRQ\n\n## Mensagens de erro\n\nO assembler faz duas passagens e reúne **todos** os erros, com linha e coluna. Clique no erro para ir à linha.\n\n| Mensagem | Significado |\n|---|---|\n| `Instrução desconhecida: \"FOO\"` | mnemônico inexistente |\n| `STA não aceita o modo Imediato (#n). Modos válidos: …` | combinação inválida; a mensagem lista os modos aceitos |\n| `Imediato 300 fora de −128..255` | imediato grande demais (use `#<valor` / `#>valor`) |\n| `Rótulo duplicado: \"x\"` | o mesmo rótulo definido duas vezes |\n| `Rótulo ou constante não definido: \"x\"` | símbolo inexistente |\n| `Desvio para $xxxx fora do alcance … Use JMP.` | desvios relativos alcançam só −128..127 bytes |\n| `Segmentos sobrepostos: …` | dois `.ORG` gravariam no mesmo lugar |\n| `A constante \"N\" usa símbolo ainda não definido` | constantes (`=`, `.EQU`) precisam ser definidas antes do uso |\n\n## Listagem\n\nA aba **Listagem** mostra, para cada linha, o endereço e os bytes gerados:\n\n    $8000  04 05       inicio: LDA #5\n\nÉ a melhor forma de ver o **tamanho** de cada instrução e confirmar os opcodes do capítulo 5.\n\n## Padrões úteis\n\n**Laço com contador**\n\n            LDX #10\n    @laco:  ...\n            DEX\n            BNE @laco\n\n**Percorrer um texto**\n\n            LDX #0\n    @c:     LDA msg,X\n            BEQ @fim\n            STA CONSOLE_CHAR\n            INX\n            BNE @c\n    @fim:\n\n**Sincronizar com o vídeo**\n\n    laco:   WAI              ; dorme até o VBlank\n            ...              ; atualiza o jogo\n            JMP laco\n\nVeja os exemplos 06 a 17 do modo Assembly. Todos os exemplos Assembly (01–17, inclusive os do modo Hardware) são explicados instrução por instrução no capítulo [27 — Os exemplos em Assembly, passo a passo](27-exemplos-assembly-passo-a-passo.md).\n"},{"caminho":"docs/08-pilha-e-subrotinas.md","titulo":"8. Pilha e sub-rotinas","texto":"# 8. Pilha e sub-rotinas\n\n## A pilha\n\nA pilha ocupa a página $0100–$01FF e **cresce para baixo**. O registrador SP guarda o deslocamento da **próxima posição livre**: o endereço é `$0100 + SP`.\n\n| Operação | Efeito |\n|---|---|\n| `PHA` | M[$0100+SP] ← A; SP ← SP − 1 |\n| `PLA` | SP ← SP + 1; A ← M[$0100+SP] |\n| `PHX`/`PHY`/`PHP` | o mesmo para X, Y e P |\n\nCom SP = $FF a pilha está vazia. A CPU detecta e **para com erro** se ela estourar (empilhar além de $0100) ou se for desempilhada vazia — erros silenciosos em máquinas reais, visíveis aqui.\n\n## JSR e RTS\n\n`JSR destino` empilha o endereço de retorno (byte alto, depois baixo) e salta. `RTS` desempilha e volta.\n\n> Diferença didática: a Wakatta8bits empilha o **endereço da instrução seguinte**. O 6502 empilha esse endereço menos 1. O comportamento observável é o mesmo; o valor na pilha fica mais fácil de entender.\n\n## Passando parâmetros\n\n1. **Em registradores**: rápido, mas só 3 bytes (A, X, Y).\n2. **Em variáveis fixas** (página zero): exemplo 07, que passa o endereço do texto em $20/$21.\n3. **Na pilha**: o jeito do compilador C, que permite recursão.\n\n## O modo relativo à pilha `n,S`\n\n`LDA n,S` lê `M[$0100 + SP + n]`. Logo após um `JSR`:\n\n| Endereço | Conteúdo |\n|---|---|\n| 1,S | byte baixo do retorno |\n| 2,S | byte alto do retorno |\n| 3,S | último byte empilhado antes do JSR |\n| 4,S | o anterior… |\n\nO exemplo **04 — A pilha** usa `LDA 3,S` para ler um parâmetro sem desempilhar.\n\n## A convenção de chamada do Wakatta C\n\n- Os argumentos são avaliados da **direita para a esquerda** e empilhados com **2 bytes cada** (mesmo um `char`).\n- Quem chama remove os argumentos depois do retorno.\n- O valor de retorno volta em **A** (byte baixo) e **X** (byte alto).\n- Variáveis locais simples ficam na pilha; o compilador ajusta SP na entrada da função e acessa tudo com `n,S`.\n\nPara `f(1, 2)`, logo na entrada de `f`: o primeiro parâmetro está em 3,S/4,S e o segundo em 5,S/6,S.\n\nIsso permite recursão (exemplo C **05 — Recursão e a pilha**). Mas a pilha tem só 256 bytes: cada chamada gasta pelo menos 2 bytes de retorno mais 2 por argumento e o espaço das locais. Na prática, a recursão passa de algumas dezenas de níveis sem problema, mas 100 níveis de uma função simples já estouram a pilha — e a máquina avisa.\n\n## Interrupções e a pilha\n\nAo entrar numa interrupção a CPU empilha **PC e P**. `RTI` desempilha os dois. Se a rotina usa A, X ou Y, ela mesma deve salvá-los (`PHA` … `PLA`), como no exemplo 14.\n"},{"caminho":"docs/09-entrada-e-saida.md","titulo":"9. Entrada e saída","texto":"# 9. Entrada e saída\n\nTodos os dispositivos são acessados por endereços ($6000–$60FF). Escrever ou ler esses endereços **tem efeito**: por isso o compilador e o otimizador nunca removem acessos a eles (em C, os registradores são declarados `volatile`).\n\n## Controles ($6080–$6086)\n\n| Endereço | Nome | Leitura |\n|---|---|---|\n| $6080 | `PAD1` | botões pressionados agora (controle 1) |\n| $6081 | `PAD1_PRESS` | botões que **acabaram de ser apertados** neste quadro |\n| $6082 | `PAD1_REL` | botões que **acabaram de ser soltos** neste quadro |\n| $6083–$6085 | `PAD2…` | o mesmo para o controle 2 |\n| $6086 | `KEY_CHAR` | próximo caractere digitado (fila; 0 se vazia) |\n\nBits dos botões:\n\n| bit | 7 | 6 | 5 | 4 | 3 | 2 | 1 | 0 |\n|---|---|---|---|---|---|---|---|---|\n| botão | A | B | SELECT | START | UP | DOWN | LEFT | RIGHT |\n\nO estado é **amostrado uma vez por quadro**. As bordas (PRESS/REL) são uma melhoria didática: no hardware original o programa precisaria guardar o estado anterior e comparar. Com elas, \"apertou START\" é só:\n\n    LDA PAD1_PRESS\n    AND #$10\n    BNE comecar\n\n## Sistema ($6090–$6097)\n\n| Endereço | Nome | Função |\n|---|---|---|\n| $6090/$6091 | `FRAME_LO/HI` | contador de quadros desde o reset (16 bits) |\n| $6092 | `RNG` | **cada leitura** devolve um byte pseudoaleatório (LFSR de 16 bits); escrever define a semente |\n| $6094 | `CONSOLE_CHAR` | escreve um caractere no console da IDE |\n| $6095 | `PRINT_U8` | imprime o byte em decimal (0–255) |\n| $6096/$6097 | `PRINT_LO/HI` | escreva o byte baixo e depois o alto: imprime o número de 16 bits com sinal |\n\nO gerador começa sempre da mesma semente, então o \"acaso\" se repete a cada reset — ótimo para testes e para depurar. Para variar, use a semente baseada no momento em que o jogador aperta START (por exemplo, escrevendo `FRAME_LO` em `RNG`).\n\n## Vídeo e som\n\nOs registradores da PPU ($6000–$6014) e da APU ($6040–$6061) estão nos capítulos 11 e 13.\n\n## O que a aba Barramento mostra\n\nAo executar uma instrução com **Passo**, cada acesso aparece numa tabela: leitura ou escrita, endereço, dado e dispositivo. Para `STA CONSOLE_CHAR` você verá três leituras de memória (opcode e dois bytes de endereço) seguidas de uma **escrita no dispositivo Sistema**. É a forma mais direta de entender E/S mapeada em memória.\n"},{"caminho":"docs/10-interrupcoes-e-tempo.md","titulo":"10. Interrupções e tempo","texto":"# 10. Interrupções e tempo\n\n## O quadro\n\nCada quadro dura **29 868 ciclos** (262 linhas de 114 ciclos):\n\n    linhas 0–239    a PPU desenha a tela, linha por linha\n    linha 240       ociosa\n    linha 241       início do VBlank: flag VBlank = 1, NMI (se ligada), WAI acorda\n    linhas 242–261  intervalo vertical\n    fim da linha 261: fim do quadro (áudio gerado, controles amostrados)\n\n## Três formas de esperar o próximo quadro\n\n**1. Testar o flag (polling)** — gasta ciclos à toa:\n\n    @espera: LDA PPU_STATUS    ; bit 7 = VBlank; a leitura limpa o bit\n             BPL @espera\n\n**2. `WAI`** — a CPU dorme até o VBlank (sem gastar instruções). É o que a função `wait_vblank()` da biblioteca usa:\n\n    laco:  WAI\n           ...trabalho do quadro...\n           JMP laco\n\n**3. Interrupção NMI** — o hardware chama a sua rotina automaticamente:\n\n            LDA #$80\n            STA PPU_CTRL        ; bit 7: NMI no VBlank\n    ...\n    nmi:    PHA                 ; salva o que for usar\n            ...\n            PLA\n            RTI\n            .ORG $FFFA\n            .WORD nmi, inicio, 0\n\nO exemplo **14 — Interrupção NMI no VBlank** troca a cor do fundo a cada 30 quadros enquanto o programa principal fica num laço vazio.\n\n## O que acontece numa interrupção\n\n1. A instrução atual termina.\n2. A CPU empilha PC (2 bytes) e P (1 byte).\n3. Liga a flag I e salta para o endereço do vetor ($FFFA para NMI).\n4. Custo: **7 ciclos**.\n5. `RTI` desempilha P e PC e o programa continua de onde parou.\n\nA NMI **não pode ser mascarada** pela flag I. A IRQ (vetor $FFFE) respeita a flag I, mas nenhum dispositivo desta versão gera IRQ.\n\n## Orçamento de ciclos\n\nTudo o que um jogo faz num quadro precisa caber em 29 868 ciclos. Se não couber, o próximo `WAI` só acorda no VBlank seguinte e o jogo fica em **câmera lenta** (30 quadros/s em vez de 60). O capítulo 17 mostra quanto custa cada função da biblioteca.\n\n## DMA\n\nEscrever um número de página em `OAM_DMA` ($600C) copia os 256 bytes daquela página para a memória de sprites da PPU. A CPU fica parada durante a cópia: **512 ciclos**. Faça isso uma vez por quadro, durante o VBlank (é o que `wait_vblank()` faz).\n"},{"caminho":"docs/11-ppu-video.md","titulo":"11. PPU — o processador de vídeo","texto":"# 11. PPU — o processador de vídeo\n\nA PPU gera uma imagem de **256 × 240 pixels** a 60 quadros por segundo, desenhando **uma linha de cada vez** enquanto a CPU trabalha.\n\n## Camadas\n\nCada pixel é decidido em quatro etapas, do fundo para a frente:\n\n1. **Cor de fundo** (backdrop): a entrada `$3F00` da paleta.\n2. **Camada bitmap**: 256 × 240 pixels com um byte de cor cada. O valor **0 é transparente**.\n3. **Fundo de tiles**: o tilemap, com rolagem. A cor 0 de cada tile é transparente.\n4. **Sprites**: até 64 objetos móveis; a cor 0 é transparente.\n\n`PPU_MASK` liga e desliga as camadas: bit 0 bitmap, bit 1 tiles, bit 2 sprites (padrão `$07`, todas ligadas).\n\nA camada bitmap é uma **melhoria didática**: permite desenhar pixel a pixel nas primeiras aulas, antes de entender tiles. O hardware original tem apenas tiles e sprites.\n\n## A paleta mestra (256 cores)\n\nÍndice da cor = **matiz × 16 + luminosidade**.\n\n- Linha 0 (`$00`–`$0F`): tons de cinza, de preto (`$00`) a branco (`$0F`).\n- Linhas 1–15: 15 matizes (vermelho `$1x`, laranja `$2x`, âmbar `$3x`, amarelo `$4x`, lima `$5x`, verde-claro `$6x`, verde `$7x`, verde-água `$8x`, ciano `$9x`, azul-céu `$Ax`, azul `$Bx`, anil `$Cx`, violeta `$Dx`, magenta `$Ex`, rosa `$Fx`).\n- Luminosidade 0 = quase preto, 8 = cor viva, 15 = quase branco.\n\nVeja todas no exemplo **11 — A paleta de 256 cores** e na aba **Paleta e tiles**.\n\n## Memória de vídeo (VRAM, 16 KB)\n\nA VRAM **não** está no mapa da CPU: é acessada por portas.\n\n| Endereço VRAM | Conteúdo |\n|---|---|\n| $0000–$0FFF | padrões (desenhos) dos 256 tiles de fundo |\n| $1000–$1FFF | padrões dos 256 tiles de sprite |\n| $2000–$2EFF | **tilemap**: 64 × 60 tiles (um byte = número do tile) |\n| $3000–$3EFF | **atributos**: um byte por tile do tilemap |\n| $3F00–$3F1F | **paleta RAM**: 8 subpaletas de 4 cores |\n\nPara escrever: `VRAM_ADDR_HI`, `VRAM_ADDR_LO` e depois `VRAM_DATA` quantas vezes quiser — o endereço avança sozinho de `VRAM_INC` (1 por padrão; 64 desce uma linha do tilemap).\n\n## Tiles (8 × 8, 2 bits por pixel)\n\nCada tile ocupa 16 bytes: 8 bytes do **plano 0** (bit baixo de cada pixel) e 8 do **plano 1** (bit alto). Cada pixel vale 0–3 e escolhe uma das 4 cores da subpaleta.\n\n    linha:  . # # # # # # .     plano 0: %01111110 = $7E\n            cores 0 1 1 2 2 1 1 0   plano 1: %00011000 = $18\n\nA **ROM de caracteres** já vem gravada: o tile de número igual ao código ASCII desenha a letra (`'A'` = tile 65; minúsculas repetem as maiúsculas). O tile 1 é um bloco sólido. Os tiles 128–255 estão livres para os seus desenhos.\n\n## Atributos (por tile)\n\n| Bits | Significado |\n|---|---|\n| 0–1 | subpaleta de fundo (0–3) |\n| 6 | espelhar horizontalmente |\n| 7 | espelhar verticalmente |\n\nDiferente do hardware original (atributos por bloco de 16 × 16), aqui **cada tile tem sua própria subpaleta** — mais simples de entender.\n\n## Paleta RAM\n\n| Endereço | Uso |\n|---|---|\n| $3F00 | cor de fundo |\n| $3F01–$3F03 | subpaleta de fundo 0 (cores 1–3) |\n| $3F05–$3F07, $3F09–$3F0B, $3F0D–$3F0F | subpaletas de fundo 1, 2 e 3 |\n| $3F11–$3F13 … $3F1D–$3F1F | subpaletas de sprite 0–3 |\n\nAs entradas $3F04, $3F08… (cor 0 das subpaletas) não são usadas: a cor 0 é sempre transparente. Na biblioteca C, `palette_set(i, cor)` escreve em `$3F00 + i`.\n\n## Sprites\n\nA OAM (memória de sprites, 256 bytes) guarda 64 sprites × 4 bytes:\n\n| Byte | Conteúdo |\n|---|---|\n| 0 | Y (240 ou mais esconde o sprite) |\n| 1 | número do tile (na tabela de sprites) |\n| 2 | atributos: bits 0–1 subpaleta, bit 5 atrás do fundo, bit 6 espelho H, bit 7 espelho V |\n| 3 | X |\n\n- **Prioridade**: o sprite de menor número fica na frente.\n- **Limite**: no máximo **16 sprites por linha**. O 17º não aparece e liga o flag de overflow.\n- **8 × 16**: com `PPU_CTRL` bit 5, cada sprite usa dois tiles (par e ímpar seguinte).\n- **Colisão por hardware**: quando dois sprites têm pixels opacos no mesmo lugar, `PPU_STATUS` bit 4 liga e `COL_A`/`COL_B` informam quais foram (exemplo 17).\n- **Sprite 0 hit**: bit 6 de `PPU_STATUS` liga quando o sprite 0 cobre um pixel opaco do fundo.\n\nA convenção é montar a OAM na RAM em $0200–$02FF e copiar tudo de uma vez com `OAM_DMA` (512 ciclos).\n\n## Rolagem (scroll) e divisão de tela\n\nO tilemap tem 512 × 480 pixels, o dobro da tela em cada direção, e **dá a volta** nas bordas. `SCROLL_X`/`SCROLL_XH` e `SCROLL_Y`/`SCROLL_YH` (9 bits cada) escolhem o canto da janela visível.\n\n`SPLIT_Y` = n faz as **n primeiras linhas da tela ignorarem a rolagem** — ideal para um placar fixo. É uma melhoria didática; no hardware original isso exige truques de temporização.\n\n## Registradores ($6000–$6014)\n\n| Endereço | Nome | Função |\n|---|---|---|\n| $6000 | `PPU_CTRL` | bit 7: NMI no VBlank · bit 5: sprites 8 × 16 |\n| $6001 | `PPU_MASK` | bit 0 bitmap · bit 1 tiles · bit 2 sprites |\n| $6002 | `PPU_STATUS` | bit 7 VBlank (a leitura limpa) · bit 6 sprite 0 · bit 5 overflow · bit 4 colisão |\n| $6003/$6004 | `OAM_ADDR`/`OAM_DATA` | acesso byte a byte à OAM |\n| $6005–$6008 | `SCROLL_X`, `SCROLL_XH`, `SCROLL_Y`, `SCROLL_YH` | rolagem (9 bits) |\n| $6009/$600A | `VRAM_ADDR_HI/LO` | endereço da VRAM |\n| $600B | `VRAM_DATA` | lê/escreve a VRAM e avança o endereço |\n| $600C | `OAM_DMA` | copia a página n×$100 da RAM para a OAM |\n| $600D | `SPLIT_Y` | linhas fixas no topo |\n| $600E/$600F | `COL_A`/`COL_B` | sprites da primeira colisão do quadro |\n| $6010/$6011 | `BMP_X`/`BMP_Y` | posição do pixel na camada bitmap |\n| $6012 | `BMP_COLOR` | escrever pinta o pixel e avança X |\n| $6013 | `BMP_FILL` | preenche toda a camada bitmap |\n| $6014 | `VRAM_INC` | incremento do endereço da VRAM |\n\nOs flags de colisão, overflow e sprite 0 são zerados no fim de cada quadro.\n"},{"caminho":"docs/12-graficos-na-pratica.md","titulo":"12. Gráficos na prática","texto":"# 12. Gráficos na prática\n\n> Iniciante? O capítulo [24 — Sprites, tiles e paletas do zero](24-sprites-tiles-e-paletas.md) explica devagar como os números 0–3 do desenho, as subpaletas `PAL0`–`PAL3` e as gavetas de `palette_set` se ligam, com um roteiro para construir um sprite do zero.\n\n## Nível 1 — pixels (camada bitmap)\n\nO jeito mais simples de desenhar: três registradores.\n\n    LDA #120\n    STA BMP_X\n    LDA #100\n    STA BMP_Y\n    LDA #$17        ; vermelho\n    STA BMP_COLOR   ; pinta (120,100) e avança para (121,100)\n\nEm C:\n\n    screen_clear(SKY);\n    draw_pixel(10, 20, RED);\n    draw_rect(40, 120, 70, 60, ORANGE);\n\nExemplos: Assembly **10** e **11**, C **06**.\n\n**Limitação**: desenhar um pixel custa algumas instruções; redesenhar a tela toda a cada quadro é impossível dentro do orçamento de 29 868 ciclos (a tela tem 61 440 pixels). Por isso os jogos usam tiles e sprites.\n\n## Nível 2 — tiles e texto\n\n    video_mode(MODE_TILES);\n    palette_set(0, DARK_BLUE);\n    palette_set(1, WHITE);\n    draw_text(8, 4, \"WAKATTA 8 BITS\", PAL0);   /* coluna, linha, texto, subpaleta */\n    draw_number(14, 16, 2026, 4, PAL0);\n\nPara criar seu próprio desenho, use `tile_from_text` com 64 caracteres de `'0'` a `'3'`:\n\n    tile_from_text(128,\n        \"00011000\"\n        \"00111100\"\n        \"01122110\"\n        \"11222211\"\n        \"11222211\"\n        \"01122110\"\n        \"00111100\"\n        \"00033000\");\n    draw_tile(10, 12, 128, PAL1);\n\nExemplos: Assembly **12**, C **07**.\n\n## Nível 3 — sprites\n\n    sprite_from_text(1, \"...64 caracteres...\");\n    palette_set(17, YELLOW);            /* subpaleta de sprite 0: entradas 17, 18, 19 */\n    sprites_clear();\n    while (1) {\n        sprite_set(0, x, y, 1, 0);       /* sprite 0, tile 1, atributos 0 */\n        wait_vblank();                   /* espera o VBlank e envia a OAM por DMA */\n    }\n\n`sprite_set` só altera a cópia da OAM em $0200; a PPU recebe tudo de uma vez no próximo `wait_vblank()` (ou `sprite_update()`).\n\nPara personagens maiores, junte sprites: um 16 × 16 são 4 sprites de 8 × 8. Para olhar para o outro lado, use `FLIP_H` **e troque a ordem** dos sprites da esquerda e da direita (veja `sprite16` em JOSÉ BROS).\n\nExemplos: Assembly **13** e **17**, C **08**, **09** e **12**.\n\n## Nível 4 — rolagem\n\n    camera_set(cx, cy);      /* janela visível dentro do mapa de 512 × 480 */\n    split_set(16);           /* as 16 primeiras linhas não rolam (placar) */\n\nPara mundos maiores que 512 pixels, desenhe as colunas novas pouco antes de elas entrarem na tela, por cima das que já saíram: o tilemap funciona como um **buffer circular** (capítulo 19). Exemplos: Assembly **16**, C **11**, jogos Nave, Shooter, Invasores e JOSÉ BROS.\n\n## O editor de tiles da IDE\n\nNa aba **Paleta e tiles**:\n\n1. Escolha a tabela (fundo ou sprites) e o número do tile.\n2. **Ler da VRAM** carrega o desenho atual (por exemplo, a letra A no tile 65).\n3. Pinte com as 4 cores (a cor 0 é transparente em sprites).\n4. **Gravar na VRAM** atualiza a máquina na hora.\n5. Copie o código gerado: a chamada `tile_from_text`/`sprite_from_text` para C ou os 16 bytes `.BYTE` para Assembly.\n\nNa mesma aba, clique numa entrada da paleta RAM e depois numa cor da paleta mestra para trocá-la ao vivo; **Gerar código da paleta** produz as chamadas `palette_set` correspondentes.\n\n## Dicas\n\n- Desligue o vídeo (`video_mode(0)`) antes de desenhar muitos tiles se não quiser que o jogador veja o desenho acontecendo.\n- `tilemap_fill(' ', PAL0)` limpa o tilemap inteiro rapidamente (laço em Assembly).\n- Use uma subpaleta diferente para cada tipo de objeto: muda a cor sem desenhar de novo.\n"},{"caminho":"docs/13-apu-som.md","titulo":"13. APU — o processador de som","texto":"# 13. APU — o processador de som\n\nA APU sintetiza o som **amostra por amostra**, em JavaScript puro, a partir dos registradores. Nenhum arquivo de áudio é usado: toda música e todo efeito dos exemplos e jogos é gerado pelo programa.\n\n## Canais\n\n| Canal | Base | Forma de onda | Uso típico |\n|---|---|---|---|\n| Pulse 1 | $6040 | quadrada, ciclo de trabalho 12,5/25/50/75 % | efeitos, melodia |\n| Pulse 2 | $6048 | quadrada | melodia (usado pelo sequenciador `music_play`) |\n| Triangle | $6050 | triangular | baixo, efeitos graves |\n| Noise | $6058 | ruído (registrador de deslocamento) | explosões, percussão |\n\n## Registradores de cada canal (base + n)\n\n| +n | Nome | Função |\n|---|---|---|\n| +0 | CTRL | bits 0–3 volume · bit 4 envelope (decai) · bit 5 ruído \"curto\" · bits 6–7 ciclo de trabalho |\n| +1 | FREQ_LO | frequência **em Hz**, byte baixo |\n| +2 | FREQ_HI | frequência em Hz, byte alto |\n| +3 | LENGTH | duração em quadros (0 = toca até parar) |\n| +4 | ENV_RATE | quadros por degrau do envelope |\n| +5 | SWEEP | variação da frequência por quadro, em Hz, com sinal (−128..127) |\n| +6 | TRIGGER | escrever qualquer valor inicia a nota |\n| +7 | STATUS | leitura: 1 enquanto o canal toca |\n\nGlobais: `$6060` ENABLE (bits 0–3 habilitam cada canal) e `$6061` MASTER (volume geral 0–15).\n\n**Melhoria didática**: a frequência é escrita diretamente em Hz (lá = 440). No hardware original ela é um *período* calculado a partir do clock.\n\n## Exemplo em Assembly\n\n    LDA #$8C        ; duty 50 %, volume 12\n    STA $6040\n    LDA #<440\n    STA $6041\n    LDA #>440\n    STA $6042\n    LDA #30         ; meio segundo\n    STA $6043\n    LDA #1\n    STA $6046       ; toca\n\nExemplo completo: **15 — Som: tocando uma escala**.\n\n## Em C\n\n    sound_play(CH_PULSE1, NOTE_A4, 12, 30);   /* canal, Hz, volume 0–15, quadros */\n    sound_envelope(CH_NOISE, 1);              /* decai 1 degrau por quadro */\n    sound_play(CH_NOISE, 2000, 15, 15);       /* explosão */\n    sound_sweep(CH_PULSE1, 25);               /* frequência sobe 25 Hz por quadro */\n\n### Música\n\n    int melodia[] = { NOTE_C5, 8, NOTE_E5, 8, NOTE_G5, 16, REST, 8, 0, 0 };\n    music_play(melodia, 1);      /* 1 = repetir */\n\nA música é uma lista de pares {frequência, duração em quadros} terminada por {0, 0}. O sequenciador toca no **Pulse 2** e é atualizado automaticamente por `wait_vblank()`. Exemplo: C **10 — Som e música**.\n\n## Como o som é gerado\n\nA cada quadro a máquina gera 1/60 s de amostras (735 a 44 100 Hz) e as entrega ao navegador, que as agenda em sequência como pequenos blocos de áudio (Web Audio, `AudioBufferSourceNode`). Não há AudioWorklet nem arquivo extra a carregar, por isso o som funciona até em `file://` e no GitHub Pages sem problemas de CORS. Por isso também:\n\n- o som fica sincronizado com o vídeo;\n- em velocidade 25 % o som também desacelera (e fica com lacunas);\n- nos testes automáticos o áudio é verificado contando cruzamentos por zero (a frequência medida bate com a programada).\n\n## Painel Áudio\n\nMostra, para cada canal, se está tocando, a frequência, o ciclo de trabalho, o volume (barra) e a duração restante, além da forma de onda do último quadro.\n"},{"caminho":"docs/14-do-c-ao-assembly.md","titulo":"14. Do C ao Assembly: como o compilador funciona","texto":"# 14. Do C ao Assembly: como o compilador funciona\n\nO compilador Wakatta C foi escrito em JavaScript para este laboratório (`src/compiler`). Ele é pequeno o bastante para ser lido em sala de aula e segue o caminho clássico de um compilador:\n\n    fonte .c\n      → pré-processador   (#include, #define, #ifdef)          lexer.js\n      → análise léxica    (texto → tokens)                     lexer.js\n      → análise sintática (tokens → árvore sintática, AST)     parser.js\n      → análise semântica (tipos, declarações, erros)          sema.js\n      → geração de código (AST → Assembly comentado)           codegen.js\n      → otimização de janela (peephole)                        otimizador.js\n      → otimização completa, só com #pragma otimizar           otimizador_total.js\n      → assembler         (Assembly → bytes)                   ../tools/assembler.js\n    programa na ROM\n\n## 1. Pré-processador\n\nTrata `#include <wakatta.h>` e `#include <wakatta_math.h>` (as bibliotecas vêm embutidas), `#define NOME valor` e `#ifdef`/`#ifndef`/`#else`/`#endif`. Macros com parâmetros não são suportadas (mensagem clara).\n\n## 2. Análise léxica\n\nTransforma o texto em **tokens**: palavras-chave, nomes, números (decimal, `0x`, octal), caracteres, textos (strings adjacentes são concatenadas, como em C) e operadores. Cada token guarda linha e coluna para as mensagens de erro.\n\n## 3. Análise sintática\n\nUm analisador **descendente recursivo**, uma função por nível de precedência, monta a árvore. Para `x = a + b * 2;`:\n\n    atr(=)\n    ├── id x\n    └── bin(+)\n        ├── id a\n        └── bin(*)\n            ├── id b\n            └── num 2\n\n## 4. Análise semântica\n\nResolve cada nome, calcula o tipo de cada expressão (`char`, `int`, `unsigned`, ponteiros), aplica as promoções de C (`char` vira `int` nas contas), escala a aritmética de ponteiros (`p + 1` soma 2 se `p` é `int*`), dobra constantes (`3 * 4` vira `12`) e detecta erros: variável não declarada, número errado de argumentos, `break` fora de laço, atribuição a `const`…\n\n## 5. Geração de código\n\nCada nó vira Assembly. A regra geral: **o valor de toda expressão termina em A (byte baixo) e X (byte alto)**. Operações binárias empilham o operando esquerdo, calculam o direito e combinam. Exemplo real (abra a aba **C → Assembly**):\n\n    ; x = a + b;   (int globais)\n            LDA _a\n            LDX _a+1\n            PHX\n            PHA              ; guarda a\n            LDA _b\n            LDX _b+1         ; calcula b\n            STA __t0\n            STX __t1\n            PLA\n            CLC\n            ADC __t0         ; byte baixo\n            TAY\n            PLA\n            ADC __t1         ; byte alto com vai-um\n            TAX\n            TYA\n            STA _x\n            STX _x+1\n\nO gerador tem **caminhos rápidos** para os casos mais comuns: comparações de 8 bits viram um único `CMP`; somar uma constante não usa a pilha; acessos a registradores de E/S viram `STA $60xx`; vetores globais pequenos de `char` usam o modo `abs,Y`; multiplicações por constantes com poucos bits 1 (como `x * 10`) viram deslocamentos e somas.\n\nOperações sem instrução na CPU (multiplicação geral, divisão, resto, deslocamentos variáveis) chamam **rotinas de apoio** do runtime (`__mul16`, `__divs16`…), incluídas só se usadas.\n\n### Funções\n\n    int soma(int a, int b) { return a + b; }\n\nvira uma sub-rotina `_soma`. Os parâmetros são lidos da pilha com o modo `n,S` (capítulo 8). Funções que o programa nunca chama a partir de `main` são **removidas** — inclusive as da biblioteca.\n\n### Campos de struct\n\nUm campo é \"endereço da struct + deslocamento\". O gerador escolhe a forma mais barata:\n\n    g.y = 3;          ; struct global: endereço conhecido na compilação\n            LDA #$03\n            STA _g+2\n\n    p->x += 2;        ; por ponteiro: endereço em __ptr, deslocamento em Y\n            LDA _p\n            LDX _p+1\n            ...\n            LDY #1\n            LDA (__ptr),Y   ; byte alto do campo\n            TAX\n            DEY\n            LDA (__ptr),Y   ; byte baixo\n\nNuma struct local o campo é lido direto da pilha com `n,S` (deslocamento da variável + deslocamento do campo). A cópia `a = b` chama `__copiar`, a mesma rotina que o crt0 usa para copiar os dados iniciais.\n\n### switch\n\n    switch (x) { case 1: …; break; case 2: …; }\n\n            LDA _x          ; valor calculado uma única vez\n            LDX _x+1\n            CMP #$01\n            BNE L3\n            CPX #$00\n            BNE L3\n            JMP Lcase2      ; x == 1\n    L3:     CMP #$02\n            BNE L5\n            CPX #$00\n            BNE L5\n            JMP Lcase4      ; x == 2\n    L5:     JMP L1          ; nenhum case (ou o default)\n    Lcase2: …\n            JMP L1          ; break\n    Lcase4: …\n    L1:\n\nÉ uma \"cadeia de comparações\": simples de ler, com custo proporcional ao número de casos. Compiladores maiores trocam cadeias longas por **tabelas de saltos** — um bom exercício (capítulo 21, exercício 28).\n\n### Desvios longos\n\n`BNE` só alcança 127 bytes. Para `if` e laços grandes, o gerador usa o padrão \"desvio invertido + JMP\":\n\n            BEQ @pula       ; condição invertida, alcance curto\n            JMP Lfim        ; salto longo\n    @pula:\n\n### Mapa de linhas\n\nO gerador emite `.LINE n` antes do código de cada linha de C. O assembler registra quais endereços pertencem a qual linha — é isso que permite **Passo C**, breakpoints em C e o destaque da linha atual.\n\n## 6. Otimização de janela\n\nQuatro regras simples sobre instruções vizinhas, fáceis de verificar à mão:\n\n| Regra | Antes | Depois |\n|---|---|---|\n| R1 | `JMP L` seguido de `L:` | remove o JMP |\n| R2 | `STA m` seguido de `LDA m` | remove o LDA (nunca em registradores de E/S) |\n| R3 | `TAY` seguido de `TYA` | remove o TYA |\n| R4 | `LDX #0` seguido de `LDX #0` | remove o segundo |\n\n## 7. O código de partida (crt0)\n\nAntes de `main`, o runtime:\n\n1. desliga as IRQs e inicializa a pilha (SP = $FF);\n2. copia os valores iniciais das variáveis globais da ROM para a RAM;\n3. zera as globais sem inicializador;\n4. chama `_main`; quando `main` retorna, executa `HLT`.\n\n## Experimente\n\n1. Compile `int x; int main() { x = 5; return x; }` e leia o Assembly.\n2. Troque `x = 5` por `x = x * 10` e compare com `x = x * 7` e `x = x * 255` (o último usa `__mul16`).\n3. Troque `int x` por `char x` e veja o código encolher.\n"},{"caminho":"docs/15-wakatta-c.md","titulo":"15. A linguagem Wakatta C","texto":"# 15. A linguagem Wakatta C\n\nWakatta C é um **subconjunto de C** pensado para uma CPU de 8 bits. Programas válidos em Wakatta C são, em geral, C válido — o contrário nem sempre.\n\n## Tipos\n\n| Tipo | Tamanho | Faixa |\n|---|---|---|\n| `char` / `unsigned char` | 8 bits | 0 a 255 (**sem sinal**) |\n| `int` | 16 bits | −32 768 a 32 767 |\n| `unsigned int` / `unsigned` | 16 bits | 0 a 65 535 |\n| `T*` (ponteiro) | 16 bits | endereço |\n| `struct Nome` | soma dos campos | até 256 bytes, **sem bytes de alinhamento** |\n| `enum Nome` | 16 bits | é um `int` com constantes nomeadas |\n| `void` | — | retorno de funções |\n\nModificadores aceitos: `const` (vai para a ROM), `static`, `volatile`.\n\n## Matriz de compatibilidade\n\nCada linha \"Sim\" tem um teste automático que compila, executa e confere o resultado (`tests/compilador.test.js`).\n\n| Recurso | Suporte | Observação |\n|---|---|---|\n| variáveis globais e locais, inicializadores | Sim | |\n| várias declarações numa linha (`int a, b;`) | Sim | |\n| declaração no `for` (`for (int i = 0; …)`) | Sim | |\n| aritmética `+ - * / %` com e sem sinal | Sim | `*`, `/`, `%` gerais usam rotinas de apoio |\n| bit a bit `& \\| ^ ~ << >>` | Sim | `>>` aritmético em `int`, lógico em `unsigned` |\n| relacionais e lógicos com curto-circuito | Sim | |\n| atribuições compostas (`+=`, `<<=` …), `++`/`--` | Sim | |\n| operador `?:`, `sizeof`, conversões `(tipo)` | Sim | |\n| `if`/`else`, `while`, `do … while`, `for`, `break`, `continue`, `return` | Sim | |\n| `switch` / `case` / `default`, com *fall-through* | Sim | cadeia de comparações; `case` precisa de constante |\n| funções, protótipos, recursão | Sim | profundidade limitada pela pilha de 256 bytes |\n| vetores globais, locais, `const`, 2D (inclusive `{ {…}, {…} }`) | Sim | vetores locais são estáticos (não reentrantes) |\n| vetores locais **com inicializador** | Não | declare-os globais ou `static` |\n| ponteiros, `&`, `*`, aritmética de ponteiros, ponteiro para ponteiro | Sim | |\n| vetor de ponteiros (`char* t[] = {\"a\", \"b\"}`) | Sim | |\n| textos e caracteres, escapes `\\n \\t \\\\ \\' \\\" \\0` | Sim | `\\x41` não é suportado |\n| acesso direto a endereços (`*(char*)0x6094 = 'A'`) | Sim | é como `wakatta.h` define os registradores |\n| `asm(\"...\")` embutido | Sim | Assembly da Wakatta8bits, várias linhas com `\\n` |\n| `#include <wakatta.h>`, `#include <wakatta_math.h>`, `#define` sem parâmetros, `#ifdef`/`#ifndef`/`#else`/`#endif` | Sim | |\n| `static` local | Sim | |\n| `struct`: campos, `.` e `->`, aninhadas, vetores de struct, ponteiro para a própria struct | Sim | globais, locais (na pilha) e `static` |\n| cópia de struct inteira (`a = b;`) e inicializador `{ … }` em struct global ou `static` | Sim | cópia usa a rotina `__copiar` do runtime |\n| struct como **parâmetro ou retorno por valor** | Não | passe um ponteiro: `void mover(struct Ator *a)` |\n| struct local com inicializador | Não | use `static` ou atribua campo a campo |\n| `enum` (valores automáticos e explícitos) | Sim | as constantes valem `int` |\n| `typedef` | Sim | vale do ponto da declaração até o fim do arquivo |\n| `union` | Não | use `struct` |\n| `float`, `double`, `long`, `signed char` | Não | não há hardware de ponto flutuante |\n| `goto`, ponteiros para função | Não | |\n| operador vírgula, macros com parâmetros, `#if` | Não | |\n\nRecursos não suportados são **recusados com uma mensagem explicativa**, nunca compilados de forma errada. Exemplos:\n\n    programa.c:1:1: union não é suportado nesta versão; use struct.\n    programa.c:4:12: Parâmetro \"a\" do tipo struct por valor não é suportado; passe um ponteiro (struct Ator *a).\n\n## Mensagens de erro\n\nFormato `arquivo:linha:coluna: mensagem`. Clique na mensagem para ir à linha.\n\n| Mensagem | Exemplo |\n|---|---|\n| `\"x\" não foi declarado` | uso de variável inexistente |\n| `Esperado \";\"` | ponto e vírgula esquecido |\n| `Expressão esperada` | `a = ;` |\n| `f espera 1 argumento…` | número errado de argumentos |\n| `break fora de um laço ou switch` | |\n| `A struct P não tem o campo \"z\" (campos: x, y)` | campo escrito errado |\n| `\".\" exige uma struct, mas o operando é um ponteiro; use \"->\"` | `p.x` com `p` ponteiro |\n| `… exige a struct P completa, mas ela só foi declarada` | `struct P;` sem a definição antes do uso |\n| `case 1 repetido` / `case fora de um switch` | |\n| `… const …` | atribuição a uma constante |\n| `Função \"foo\" não declarada` | |\n| `… void e não pode retornar valor` | |\n| `O programa precisa de uma função main` | |\n\n## Particularidades importantes\n\n- **`char` é sem sinal.** `char c = -1;` guarda 255. Use `int` para valores negativos.\n- **`int` tem 16 bits.** 32 767 + 1 dá −32 768 (exemplo C 02).\n- As contas com `char` são feitas em `int` (promoção), como em C. Guardar o resultado num `char` corta os 8 bits altos.\n- **Prefira `char`** em contadores e índices pequenos: o código fica menor e mais rápido.\n- Variáveis **globais** são mais rápidas que locais (endereço fixo × acesso pela pilha).\n- A pilha tem 256 bytes: evite recursão profunda e muitas variáveis locais grandes.\n\n## struct, typedef e enum\n\nUma `struct` agrupa variáveis relacionadas — é o jeito natural de descrever um personagem de jogo:\n\n    struct Ponto { int x; int y; };\n\n    typedef struct Ator {\n        char vivo;               /* deslocamento 0 */\n        struct Ponto pos;        /* deslocamento 1 (x) e 3 (y) */\n        char vida;               /* deslocamento 5 */\n        struct Ator *alvo;       /* deslocamento 6: ponteiro para a mesma struct */\n    } Ator;                      /* sizeof(Ator) = 8 */\n\n    Ator inimigos[4];            /* vetor de structs: 32 bytes na RAM */\n\n    void ferir(Ator *a, char dano) {   /* passe ponteiros, não a struct */\n        a->vida -= dano;               /* p->campo  ≡  (*p).campo */\n        if (a->vida == 0) a->vivo = 0;\n    }\n\n    ferir(&inimigos[2], 1);\n    inimigos[0].pos.x = 120;\n\n- **Leiaute:** os campos ficam na ordem em que foram escritos, um logo depois do outro, **sem bytes de preenchimento** (a CPU de 8 bits não exige alinhamento). Por isso `sizeof` é exatamente a soma dos campos — confira na aba **C → Assembly** e no painel de memória.\n- **Custo:** `g.x` numa struct global vira um endereço fixo (`LDA _g+1`), tão rápido quanto uma variável comum. `p->x` usa o modo `(__ptr),Y` com o deslocamento do campo em `Y`. Em vetores de struct com índice variável, o índice é multiplicado pelo tamanho da struct — tamanhos 1, 2, 4 e 8 são os mais baratos.\n- **Cópia:** `a = b;` copia todos os bytes (as duas do mesmo tipo). Comparar structs com `==` não existe em C; compare os campos.\n- **typedef** dá outro nome a um tipo: `typedef char Byte;`, `typedef Ator *PAtor;`.\n- **enum** cria constantes inteiras: `enum Estado { PARADO, ANDANDO, PULANDO = 10, CAINDO };` (0, 1, 10, 11). Ao contrário de `#define`, as constantes aparecem nas mensagens de erro e respeitam blocos.\n\n## switch\n\n    switch (estado) {\n        case PARADO:  if (botao) estado = ANDANDO; break;\n        case ANDANDO:\n        case CAINDO:  mover(); break;       /* dois case para o mesmo código */\n        default:      estado = PARADO;\n    }\n\n- O valor é calculado **uma vez**; depois o gerador emite uma comparação por `case` (`CMP`/`CPX`) e salta para o rótulo certo. Com `char`, cada comparação é um único `CMP`.\n- Sem `break`, a execução **continua no próximo `case`** (*fall-through*), como em C.\n- Dentro de um `switch`, `break` sai do `switch`; `continue` vai para o laço que o contém.\n\n## Estrutura de um programa\n\n    #include <wakatta.h>\n\n    int pontos;                       /* global: RAM a partir de $0300 */\n    const char NOME[] = \"JOSE\";      /* const: fica na ROM */\n\n    int dobro(int x) { return x * 2; }\n\n    int main() {\n        pontos = dobro(21);\n        print_int(pontos);\n        return 0;                     /* volta ao crt0, que executa HLT */\n    }\n\nJogos normalmente nunca retornam de `main`: ficam num `while (1)` com `wait_vblank()` (capítulo 17).\n\n## `#pragma otimizar`\n\nEscrita no alto do arquivo, esta linha liga um otimizador mais forte, que retira contas repetidas e resultados que ninguém usa. O programa fica cerca de 19% menor e faz a mesma coisa. Use quando faltar espaço na ROM. Ela vem desligada porque o Assembly resultante é mais difícil de ler. O jogo do capítulo [29](29-curto-circuito-3d.md) só cabe na ROM por causa dela.\n"},{"caminho":"docs/16-biblioteca-wakatta-h.md","titulo":"16. A biblioteca `wakatta.h`","texto":"# 16. A biblioteca `wakatta.h`\n\nA biblioteca é escrita em Wakatta C (`lib/wakatta.c`), com alguns trechos curtos em `asm` onde a velocidade importa. Ela é compilada junto com o seu programa e **só as funções que você usa entram no executável**. Leia o código-fonte: é parte do material de estudo.\n\n## Constantes\n\n| Grupo | Nomes |\n|---|---|\n| Cores | `BLACK DARK_GRAY GRAY LIGHT_GRAY WHITE DARK_RED RED ORANGE BROWN AMBER YELLOW LIME GREEN DARK_GREEN TEAL CYAN SKY BLUE DARK_BLUE INDIGO VIOLET MAGENTA PINK` (ou qualquer índice 0x00–0xFF) |\n| Modos de vídeo | `MODE_BITMAP 1`, `MODE_TILES 2`, `MODE_SPRITES 4`, `MODE_ALL 7` |\n| Subpaletas | `PAL0` a `PAL3` |\n| Atributos de sprite | `BEHIND` (atrás do fundo), `FLIP_H`, `FLIP_V` |\n| Botões | `BTN_RIGHT BTN_LEFT BTN_DOWN BTN_UP BTN_START BTN_SELECT BTN_B BTN_A` |\n| Canais | `CH_PULSE1 CH_PULSE2 CH_TRIANGLE CH_NOISE` |\n| Notas (Hz) | `NOTE_C3` … `NOTE_C6`, sustenidos `NOTE_CS4`…, `REST` (0) |\n| Lógicos | `TRUE`, `FALSE`, `NULL` |\n| Registradores | `PPU_CTRL`, `PPU_MASK`, `PAD1`, `RNG`, `CONSOLE_CHAR`… (todos os do capítulo 5, como variáveis `volatile`) |\n\n## Camada bitmap\n\n| Função | Descrição |\n|---|---|\n| `screen_clear(cor)` | preenche a camada bitmap e define a cor de fundo |\n| `draw_pixel(x, y, cor)` | um pixel (ignora coordenadas fora da tela) |\n| `draw_rect(x, y, l, a, cor)` | retângulo preenchido (recortado nas bordas) |\n| `draw_line(x0, y0, x1, y1, cor)` | reta entre dois pontos (algoritmo de Bresenham, explicado no [capítulo 28](28-cubo-3d.md)) — em Assembly |\n| `video_mode(mascara)` | liga/desliga camadas (`MODE_TILES \\| MODE_SPRITES`…) |\n\n## Tiles, texto e VRAM\n\n| Função | Descrição |\n|---|---|\n| `palette_set(i, cor)` | entrada i (0–31) da paleta RAM: 0 = fundo; 1–3, 5–7, 9–11, 13–15 = subpaletas de fundo; 17–19 … 29–31 = de sprite (tabela completa no [capítulo 24](24-sprites-tiles-e-paletas.md)) |\n| `tile_from_text(n, texto)` | define o tile de fundo n com 64 caracteres '0'–'3' |\n| `tile_define(n, dados)` | define o tile n a partir de 16 bytes (planos 0 e 1) |\n| `draw_tile(col, lin, tile, pal)` | coloca um tile no tilemap (64 × 60) — escrita em Assembly, ~160 ciclos |\n| `draw_text(col, lin, texto, pal)` | escreve texto com a ROM de caracteres |\n| `draw_number(col, lin, valor, digitos, pal)` | número sem sinal com zeros à esquerda |\n| `tilemap_fill(tile, pal)` | preenche todo o tilemap |\n| `vram_write(end, v)`, `vram_read(end)` | acesso direto à VRAM |\n\n## Sprites\n\n| Função | Descrição |\n|---|---|\n| `sprite_from_text(n, texto)` / `sprite_define(n, dados)` | define o tile de sprite n |\n| `sprite_set(s, x, y, tile, atrib)` | posiciona o sprite s (0–63) na cópia da OAM; fora da tela = escondido. Em Assembly, ~165 ciclos |\n| `draw_sprite(...)` | o mesmo que `sprite_set` |\n| `sprite_hide(s)`, `sprites_clear()` | esconde um / todos |\n| `sprite_update()` | envia a OAM por DMA agora (normalmente `wait_vblank` já faz isso) |\n| `sprites_8x16(liga)` | modo de sprites 8 × 16 |\n\n## Câmera\n\n| Função | Descrição |\n|---|---|\n| `scroll_set(x, y)` / `camera_set(x, y)` | rolagem do fundo (0–511, 0–479) |\n| `split_set(linha)` | linhas acima de `linha` não rolam (placar fixo) |\n\n## Tempo\n\n| Função | Descrição |\n|---|---|\n| `wait_vblank()` | dorme até o VBlank (`WAI`), envia a OAM por DMA e atualiza a música |\n| `delay_frames(n)` | espera n quadros |\n| `timer()` | quadros desde o reset (16 bits) |\n\n## Entrada\n\n| Função | Descrição |\n|---|---|\n| `key_down(b)` | botão pressionado agora |\n| `key_pressed(b)` / `gamepad_pressed(b)` | acabou de ser apertado neste quadro |\n| `key_released(b)` | acabou de ser solto |\n| `pad2_down(b)` | controle 2 |\n| `key_char()` | próximo caractere digitado (0 se nenhum) |\n\n## Som\n\n| Função | Descrição |\n|---|---|\n| `sound_play(canal, hz, volume, quadros)` | toca uma nota (quadros = 0: sem fim) |\n| `sound_stop(canal)` | silencia |\n| `sound_set_frequency`, `sound_set_volume`, `sound_set_duty` | ajustes ao vivo |\n| `sound_envelope(canal, ritmo)` | volume decai 1 a cada `ritmo` quadros (0 desliga) |\n| `sound_sweep(canal, hz_por_quadro)` | frequência sobe/desce sozinha |\n| `music_play(vetor, repetir)` / `music_stop()` | sequenciador no Pulse 2: pares {Hz, quadros} terminados por {0, 0} |\n\n## Jogo\n\n| Função | Descrição |\n|---|---|\n| `random()` | 0 a 32 767 |\n| `random_range(n)` | 0 a n−1 |\n| `collision_check(ax, ay, al, aa, bx, by, bl, ba)` | 1 se os retângulos se sobrepõem |\n| `animation_play(primeiro, quantos, atraso)` | tile da animação para o quadro atual |\n\n## Console de depuração\n\n`print(texto)`, `println(texto)`, `print_char(c)`, `print_int(n)` — escrevem no painel Console da IDE (não aparecem na tela do jogo).\n\n## Custo aproximado (ciclos por chamada)\n\n| Chamada | Ciclos |\n|---|---|\n| laço `for` vazio (por volta) | ~40 |\n| `key_down` | ~110 |\n| `draw_tile` | ~160 |\n| `draw_line` com 100 pixels | ~1 900 |\n| `sprite_set` | ~165 |\n| `a = a + i * 3` (int) | ~170 |\n| `collision_check` | ~420 |\n\nMedidos com o próprio emulador. O orçamento de um quadro é 29 868 ciclos.\n\n## Matemática: `wakatta_math.h`\n\nBiblioteca separada, para quem precisa de ângulos: `#include <wakatta_math.h>`. A volta completa tem 256 passos e o número 1,0 é guardado como 128.\n\n| Função | O que faz |\n|---|---|\n| `sin8(ang)`, `cos8(ang)` | seno e cosseno × 128, lidos de uma tabela |\n| `fix_mul(a, b)` | a × b ÷ 128, com a e b entre −255 e 255 |\n| `angle_to_degrees(ang)` | converte passos em graus |\n\nA explicação completa, de como a tabela foi calculada até o cubo 3D, está no [capítulo 28](28-cubo-3d.md).\n"},{"caminho":"docs/17-laco-de-jogo.md","titulo":"17. O laço de jogo","texto":"# 17. O laço de jogo\n\nTodo jogo da Wakatta8bits tem a mesma estrutura:\n\n    int main() {\n        graficos();                  /* paletas, tiles, sprites: uma vez */\n        while (1) {\n            tela_titulo();           /* espera START */\n            jogar();                 /* até perder */\n            tela_fim();\n        }\n    }\n\n    char jogar(void) {\n        while (1) {\n            ler_controles();\n            atualizar();             /* física, colisões, inimigos, pontos */\n            desenhar();              /* sprite_set, draw_tile, draw_number */\n            wait_vblank();           /* dorme até o próximo quadro */\n        }\n    }\n\n## Por que `wait_vblank()`\n\n1. **Ritmo constante**: o jogo anda 60 vezes por segundo, independente do computador.\n2. **Sem gastar a CPU à toa**: `WAI` dorme até o VBlank.\n3. **Atualização segura**: os sprites são copiados por DMA durante o intervalo vertical, quando a PPU não está desenhando.\n4. **Música**: o sequenciador avança um passo a cada quadro.\n\n## O orçamento de 29 868 ciclos\n\nTudo entre dois `wait_vblank()` precisa caber em um quadro. Se passar, o jogo perde o VBlank e roda a 30 quadros/s (metade da velocidade). Os testes automáticos medem a carga de cada jogo:\n\n| Jogo | Carga típica por quadro |\n|---|---|\n| Pong | ~2 400 ciclos (8 %) |\n| Breakout | ~1 700 ciclos |\n| Invasores | ~4 500 ciclos |\n| Shooter vertical | ~10 400 ciclos (35 %) |\n| Plataforma | ~11 700 ciclos (39 %) |\n| JOSÉ BROS | até ~25 000 ciclos nos quadros mais pesados |\n\nSó telas de carregamento (montar uma fase, gerar um labirinto) passam do orçamento — e isso é aceitável porque o jogador não está jogando naquele instante.\n\n## Técnicas para caber no quadro\n\n- **Desenhe só o que mudou.** O tilemap \"lembra\" o cenário; redesenhe só o placar quando os pontos mudam.\n- **Use `char`** em contadores, índices e coordenadas pequenas.\n- **Divida o trabalho grande** entre quadros: JOSÉ BROS desenha cada coluna nova da fase em duas metades.\n- **Use o hardware**: mover 40 naves dos Invasores pelo scroll custa duas escritas; mover 40 sprites custaria ~7 000 ciclos.\n- **Use tabelas** em vez de contas: o Shooter usa uma tabela de seno de 32 posições.\n- **Evite `*`, `/` e `%` gerais** no laço; prefira potências de 2 (`x >> 3`, `x & 7`) ou constantes pequenas.\n- **Teste com o painel CPU**: pause e veja o número de ciclos; ou use o botão Quadro.\n\n## Física com subpixels\n\nA CPU não tem números fracionários. Para movimentos suaves, guarde a posição multiplicada por 16:\n\n    int y16;  int vy;           /* posição × 16 e velocidade em 1/16 de pixel */\n    vy = vy + 3;                /* gravidade: 3/16 px por quadro² */\n    y16 = y16 + vy;\n    y = y16 >> 4;               /* pixel real */\n\nÉ o que fazem Plataforma, Nave e JOSÉ BROS.\n\n## Estados do jogo\n\nTelas de título, pausa e fim de jogo são laços menores que esperam um botão:\n\n    draw_text(13, 14, \"PAUSA\", PAL0);\n    wait_vblank();\n    while (!key_pressed(BTN_START)) wait_vblank();\n\nNote o `wait_vblank()` antes do laço: sem ele, o mesmo aperto de START que pausou o jogo seria lido de novo e despausaria na hora.\n"},{"caminho":"docs/18-jogos-explicados.md","titulo":"18. Os jogos explicados","texto":"# 18. Os jogos explicados\n\nOs nove jogos estão no modo **Jogos** da IDE (pasta `games/`). Todos são programas Wakatta C comuns, executados pela máquina virtual — a interface não contém nenhuma lógica de jogo. Arte, sons, músicas, fases e personagens são originais.\n\nPara ler o código de cada jogo **linha a linha** — com o mapa de gavetas da paleta, desenhos e vagas de sprite — veja o capítulo [26 — Os jogos, passo a passo](26-jogos-passo-a-passo.md).\n\nControles comuns: setas movem, **A** = X/Espaço, **B** = Z, **START** = Enter (começa e pausa).\n\n## 1. Pong\n\n**Conceitos**: sprites, colisão por retângulos, placar com tiles, inteligência simples.\n\n- Raquetes são 3 sprites empilhados; a bola é um sprite.\n- O ângulo de rebatida depende de **onde** a bola bate na raquete: `vy = (by - p1 - 8) / 4`.\n- A raquete da CPU só persegue a bola quando ela vem em sua direção, com velocidade menor que a do jogador — por isso é possível vencer.\n- Se o controle 2 for usado, ele assume a raquete direita (dois jogadores).\n\n## 2. Snake\n\n**Conceitos**: fila circular, tilemap como memória, leitura da VRAM.\n\n- O corpo é uma **fila circular** em dois vetores (`cx`, `cy`): a cabeça entra numa ponta, a cauda sai da outra. Cada passo custa O(1), qualquer que seja o tamanho da cobra.\n- Para saber se bateu, o jogo **lê o tile da VRAM** na posição da cabeça (`vram_read`): a própria tela é o mapa de colisão.\n- A direção `255` funciona como −1 porque `char` tem 8 bits (255 + 1 = 0).\n\n## 3. Breakout\n\n**Conceitos**: conversão pixel → tile, subpaletas.\n\n- Cada tijolo são 2 tiles (metade esquerda e direita). Para saber se a bola bateu, converte-se o pixel em coluna/linha (`x >> 3`, `y >> 3`) e lê-se o tilemap.\n- O movimento é feito **um eixo de cada vez**: assim o jogo sabe se deve inverter `vx` ou `vy`.\n- Cada linha de tijolos usa uma subpaleta: a cor muda sem desenhar outro tile.\n\n## 4. Invasores\n\n**Conceitos**: scroll de hardware, `split_set`, conversão tela → mapa.\n\n- As 40 naves estão no **tilemap**. Mover a formação é só mudar `SCROLL_X`: duas escritas em vez de 40 sprites.\n- O placar fica parado com `split_set(8)`.\n- Para descobrir qual nave o tiro atingiu: `x_mapa = x_tela - deslocamento`, depois coluna/linha.\n- Descer a formação exige redesenhar as naves uma linha abaixo (um quadro mais pesado, de vez em quando).\n- O chão é um padrão repetido: rolar junto com a formação não aparece.\n\n## 5. Labirinto\n\n**Conceitos**: pilha, geração procedural, busca em profundidade.\n\n- Cada fase gera um labirinto novo com **backtracking**: anda para um vizinho não visitado e **empilha**; sem saída, **desempilha**. É a pilha do capítulo 8 feita à mão, num vetor.\n- O jogador anda de tile em tile, com movimento suave de 2 pixels por quadro.\n\n## 6. Shooter vertical\n\n**Conceitos**: scroll vertical contínuo, pool de objetos, tabela de seno.\n\n- O céu estrelado rola sem parar; o tilemap de 480 linhas dá a volta.\n- Tiros e inimigos são **pools** (vetores de tamanho fixo); um tiro com `ty < 0` está livre.\n- Os inimigos fazem zigue-zague consultando uma **tabela** pré-calculada.\n- Cápsulas dão tiro duplo; o jogador pisca enquanto está invencível.\n\n## 7. Nave na caverna\n\n**Conceitos**: tilemap como buffer circular, física em subpixels.\n\n- A caverna é infinita: a cada 8 pixels de câmera, uma coluna nova é gerada na coluna do tilemap que acabou de sair da tela (`(coluna + 1) & 63`).\n- Teto e chão fazem um **passeio aleatório**, e a caverna aperta com a distância.\n- Gravidade e empuxo alteram a velocidade; a posição é `y16 >> 4`.\n\n## 8. Plataforma\n\n**Conceitos**: gravidade, pulo variável, colisão com o mapa, IA simples.\n\n- A fase é um texto (`'#'` bloco, `'='` plataforma, `'o'` moeda…) copiado para a RAM.\n- Colisão pelos **cantos da caixa** do personagem; ao cair sobre um bloco, a posição é alinhada ao topo do tile.\n- Soltar o botão A cedo corta a velocidade de subida: **pulo de altura variável**.\n- Besouros viram quando há parede à frente **ou quando o chão acaba**.\n- Pular sobre um besouro o derrota; encostar de lado tira uma vida.\n\n## 9. JOSÉ BROS\n\nO jogo mais completo, com rolagem lateral: veja o capítulo [19](19-jose-bros.md).\n\n## 10. CURTO-CIRCUITO\n\n**Conceitos**: 3D por lançamento de raios, tabelas, duas páginas de vídeo, máquina de estados.\n\nTiro em primeira pessoa com 64 fases. O capítulo [29](29-curto-circuito-3d.md) explica desde o começo, com um programa pequeno para construir em aula.\n\n## Como estudar um jogo\n\n1. Jogue.\n2. Leia o comentário do topo do arquivo (conceitos usados).\n3. Pause durante o jogo e observe as abas **PPU** (tilemap e OAM) e **Memória** ($0300: variáveis globais).\n4. Mude uma constante (velocidade, gravidade) e recompile.\n5. Faça um exercício do capítulo 21.\n"},{"caminho":"docs/19-jose-bros.md","titulo":"19. JOSÉ BROS por dentro","texto":"# 19. JOSÉ BROS por dentro\n\nJOSÉ BROS é um jogo de plataforma com rolagem lateral, **original**, inspirado no gênero que os consoles de 8 bits popularizaram. O herói é **José** (faixa vermelha na cabeça, macacão azul); os inimigos são os **Cogumaus**; os blocos com a letra **W** guardam moedas. Arte, fase e música foram criadas para este projeto.\n\nArquivo: `games/09-jose-bros.c`, **gerado** por `python3 tools/jose-bros/montar.py --gravar` a partir de `tools/jose-bros/modelo.c` (lógica), `tools/jose-bros/arte.py` (pixel art em texto) e `tools/fase_jose_bros.py` (fase). Para alterar o jogo, edite esses fontes e monte de novo.\n\n## Controles\n\n← → andam · **B** (Z) segurado corre · **A** (X/Espaço) pula — segure para pular mais alto · **START** pausa.\n\n## A fase como texto\n\nA fase 1-1 tem **128 colunas × 14 linhas de metatiles**, guardadas como texto na ROM:\n\n| Letra | Significado |\n|---|---|\n| `.` | vazio |\n| `#` | chão (com grama quando não há chão acima) |\n| `B` | tijolo (quebra ao ser atingido por baixo) |\n| `W` | bloco W (dá uma moeda; vira bloco usado) |\n| `K` | bloco duro |\n| `c` | moeda |\n| `G` | Cogumau (ponto de surgimento) |\n| `\\|` `T` | mastro e topo do mastro (fim da fase) |\n| `~` `w` | nuvem e arbusto (decoração) |\n\nNo início da fase o texto é copiado para a RAM (`mapa[]`), porque blocos e moedas mudam durante o jogo.\n\n## Metatiles 16 × 16\n\nCada letra vira **4 tiles de 8 × 8**. A função `meta(coluna, linha)` escolhe os tiles e a subpaleta. Trabalhar com metatiles faz o mapa ter um quarto do tamanho e simplifica a colisão: `x >> 4` dá a coluna.\n\n## Rolagem com buffer circular\n\nA fase tem 2 048 pixels, mas o tilemap só 512. A solução:\n\n1. No início, desenham-se as 17 primeiras colunas (uma tela + 1).\n2. A câmera segue José (`cam = px - 112`) e vira `SCROLL_X = cam & 511`.\n3. Quando uma coluna nova vai entrar na tela, ela é desenhada na coluna do tilemap `(2 × coluna) & 63` — que é justamente uma das que já saíram pela esquerda.\n4. Cada coluna (14 metatiles = 56 tiles) é desenhada **em duas metades**, em quadros seguidos, para não estourar o orçamento.\n\nO placar fica fixo com `split_set(16)`. Como o tilemap rola, textos como \"PAUSA\" e \"FASE COMPLETA!\" são escritos na coluna `(cam >> 3) + c` — senão apareceriam fora da tela (função `texto`).\n\n## Física\n\n- Posição horizontal em **meios pixels** (`px2`), com aceleração e atrito: José não para instantaneamente.\n- Posição vertical em **dezesseis avos de pixel** (`py16`), com gravidade 3 e pulo −72 (−80 correndo).\n- Soltar A durante a subida limita a velocidade a −24: pulo curto.\n- Colisão: dois pontos na frente (horizontal), dois nos pés (chão) e dois na cabeça (teto).\n- Ao bater a cabeça num bloco W ou tijolo, `cabecada()` altera o mapa e redesenha só aquele metatile.\n\n## Inimigos\n\n- Até 4 Cogumaus ativos. Eles **surgem quando a coluna deles é desenhada**, ou seja, um pouco antes de entrarem na tela.\n- Andam meio pixel por quadro, viram ao encontrar parede e caem de plataformas.\n- Pular sobre um deles o achata (sprite achatado por 30 quadros) e dá um impulso para cima; encostar de lado tira uma vida.\n\n## Sprites 16 × 16\n\nJosé e os Cogumaus são 4 sprites cada (`sprite16`). Para olhar para a esquerda, o atributo `FLIP_H` espelha cada sprite **e** as metades esquerda/direita trocam de lugar.\n\nA fonte do hardware não tem acentos. Por isso o **É** de JOSÉ é um desenho próprio, no tile 170 (`E_AGUDO`): o jogo escreve \"JOS\" com `draw_text` e completa a palavra com `draw_tile`.\n\n## Som e música\n\n- A música da fase é uma melodia original em Dó maior, tocada pelo sequenciador da biblioteca no Pulse 2.\n- Pulo: Pulse 1 com *sweep* subindo. Moeda: nota aguda curta. Cogumau achatado: ruído. Morte: notas graves no Triangle.\n\n## Fim da fase\n\nEncostar no mastro (em qualquer altura) encerra a fase: José desce o mastro, quanto mais alto agarrou mais pontos ganha, o tempo restante vira pontos e aparece \"FASE COMPLETA!\".\n\n## Verificação automática\n\n`node tools/verificar-jose-bros.mjs` joga a fase sozinho: a cada 8 quadros ele **salva o estado inteiro da máquina**, simula várias estratégias (correr, pular em momentos diferentes) por 70 quadros, restaura o estado e segue a melhor. Ele só aperta botões e lê a RAM, como um jogador. Resultado atual: fase completada sem perder vidas (leva de 1 a 4 minutos).\n\n## Ideias para estender\n\n- Uma segunda fase (desenhe outro mapa no gerador).\n- Um item que deixa José maior (sprites 16 × 32).\n- Tijolos que só quebram com José grande.\n- Um placar de recorde.\n"},{"caminho":"docs/20-depuracao.md","titulo":"20. Depuração","texto":"# 20. Depuração\n\n## Ferramentas da IDE\n\n| Ferramenta | Onde | Para quê |\n|---|---|---|\n| **Passo** (F10) | barra | uma instrução por vez |\n| **Passo a passo** (F8) | barra | instruções em sequência, sozinho, no ritmo escolhido (1 a 60 por segundo) |\n| **Passo C** (F11) | barra | uma linha de C por vez (entra nas funções do seu programa) |\n| **Quadro** | barra | avança 1/60 s |\n| **Breakpoints** | clique no número da linha | para a execução ao chegar na linha |\n| **Velocidade** | cabeçalho da tela | câmera lenta (10 %, 25 %…) |\n| aba **CPU** | inspeção | registradores e flags (os que o último passo mudou ficam destacados), resumo \"Mudou neste passo\", ciclos, próximas instruções, pilha, últimas 10 instruções executadas |\n| aba **Memória** | inspeção | hexadecimal (16, 32 ou 64 linhas) com os bytes escritos pelo último passo em laranja forte e \"seguir escritas\" |\n| aba **PPU** | inspeção | tabelas de tiles, tilemap inteiro com a área visível, OAM |\n| aba **Paleta e tiles** | inspeção | paleta RAM, editor de tiles |\n| aba **Áudio** | inspeção | estado dos 4 canais e forma de onda |\n| aba **Barramento** | inspeção | cada acesso de leitura/escrita da última instrução |\n| **Console** | painel | `print`, `print_int`, `CONSOLE_CHAR` |\n| **Mensagens** | painel | erros de compilação e avisos de execução |\n\n## Avisos e paradas\n\n| Mensagem | O que investigar |\n|---|---|\n| `Escrita em ROM ignorada: $xxxx` | ponteiro apontando para a ROM, ou tentativa de alterar um `const` |\n| `Escrita em região reservada ignorada: $xxxx` | endereço entre $6100 e $7FFF: ponteiro corrompido |\n| `Estouro de pilha: SP chegou a $00…` | recursão sem fim, ou PHA/JSR sem PLA/RTS |\n| `Pilha vazia: desempilhamento com SP=$FF` | RTS/PLA a mais (comum em Assembly) |\n| `Opcode inválido $xx em $yyyy` | o PC foi parar em dados: JMP errado, pilha corrompida |\n| `BRK em $xxxx` | ponto de parada no código (ou salto para memória zerada, pois $00 = BRK) |\n\n## Estratégias\n\n1. **Reproduza** o problema: a máquina é determinística, então o mesmo programa com as mesmas teclas sempre faz a mesma coisa.\n2. **Imprima**: `print_int(x)` no Console não altera a tela do jogo.\n3. **Pare perto**: um breakpoint na linha suspeita e depois Passo C.\n4. **Olhe a memória**: as globais do C ficam a partir de $0300, na ordem de declaração.\n5. **Compare com o Assembly**: na aba C → Assembly clique em \"linha N do C\" para ver exatamente o que a CPU executa.\n6. **Meça**: o painel CPU mostra os ciclos; execute um Quadro e compare com 29 868.\n\n## Exemplo: por que meu `char` não fica negativo?\n\n    char v;  v = 0;  v = v - 1;   /* esperava -1 */\n    print_int(v);                 /* imprime 255 */\n\nEm Wakatta C, `char` não tem sinal (capítulo 15). Use `int`.\n\n## Exemplo: o jogo ficou lento\n\nPause, clique em Quadro e veja quantos ciclos o quadro consumiu na aba CPU (diferença do contador de ciclos). Se estiver perto de 29 868, aplique as técnicas do capítulo 17.\n"},{"caminho":"docs/21-exercicios.md","titulo":"21. Exercícios","texto":"# 21. Exercícios\n\nOs exercícios estão organizados por capítulo e por dificuldade (★ a ★★★). Todos podem ser resolvidos na IDE, sem nada além do navegador.\n\n## Fundamentos (capítulos 2–4)\n\n1. ★ Converta para hexadecimal e binário: 7, 64, 100, 200, 255.\n2. ★ No exemplo Assembly 01, troque `LDA #$FF` por `LDA #$7F` e explique o que mudou nas flags N, V, Z e C após `ADC #1`.\n3. ★★ Escreva um programa que some `$1234 + $0FCD` (16 bits) e guarde o resultado em $0300/$0301. Confira na aba Memória.\n4. ★★ Usando Passo e a aba Barramento, conte quantos acessos de memória fazem `LDA $10`, `LDA $3010` e `LDA ($20),Y`. Compare com os ciclos da referência (capítulo 5).\n\n## Assembly (capítulos 6–8)\n\n5. ★ Imprima no console os números de 10 a 1 (`PRINT_U8`).\n6. ★★ Escreva uma sub-rotina `maior` que recebe dois bytes em A e X e devolve o maior em A.\n7. ★★ Copie um texto `.ASCIIZ` da ROM para $0400 e depois imprima a cópia de trás para frente.\n8. ★★ Multiplique dois bytes por somas sucessivas e por deslocamento-e-soma (exemplo 08). Compare os ciclos.\n9. ★★★ Escreva uma sub-rotina recursiva em Assembly que calcule o fatorial de 5 usando a pilha.\n\n## Dispositivos (capítulos 9–13)\n\n10. ★ Mude o exemplo 13 para que o sprite ande 2 pixels por quadro com o botão B pressionado.\n11. ★ Mude o exemplo 15 para tocar a escala de trás para frente.\n12. ★★ Usando NMI (exemplo 14), mostre um contador de segundos na tela com tiles.\n13. ★★ Desenhe um tile novo (128) com o editor da aba Paleta e tiles, exporte o código e use-o num programa.\n14. ★★★ Faça um placar fixo com `SPLIT_Y` e um fundo que rola na vertical.\n\n## Wakatta C (capítulos 14–16)\n\n15. ★ Escreva `int maximo(int v[], int n)` e teste com um vetor de 8 números.\n16. ★ Compile `x = x * 10;` e `x = x * 11;` e compare o Assembly gerado. Por que um usa deslocamentos e o outro não?\n17. ★★ Implemente a ordenação por seleção num vetor de 16 `char` e imprima antes/depois.\n18. ★★ Troque todas as variáveis `int` de um programa por `char` quando possível e compare o tamanho da ROM informado pela IDE.\n19. ★★★ Escreva uma pilha (push/pop) com um vetor global e use-a para verificar se os parênteses de um texto estão balanceados.\n\n## Jogos (capítulos 17–19)\n\n20. ★ Pong: deixe a CPU mais difícil (velocidade maior da raquete).\n21. ★ Snake: faça a comida valer 2 pontos e crescer a cobra em 2 segmentos.\n22. ★★ Breakout: adicione uma terceira vida e mostre-a no placar.\n23. ★★ Invasores: faça as naves da última linha valerem o dobro.\n24. ★★ Plataforma: crie uma terceira fase.\n25. ★★★ JOSÉ BROS: adicione um segundo tipo de inimigo que pula.\n26. ★★★ Crie um jogo seu do zero (sugestões: Frogger, Tetris, Space Race) dentro do orçamento de 29 868 ciclos. Meça a carga com a aba CPU.\n\n## Wakatta C: struct e switch (capítulo 15)\n\n27. ★★ Reescreva o exemplo C 12 (colisão) trocando os vetores paralelos `mx[]`, `my[]` por um vetor de `struct Moeda { int x; int y; char viva; }`. Compare o Assembly de `mx[i]` com o de `moedas[i].x`.\n28. ★★★ Um `switch` com 8 casos consecutivos (0 a 7) gera 8 comparações. Escreva à mão, em Assembly, a versão com **tabela de saltos** (`.WORD` com os endereços dos casos; copie o endereço escolhido para duas posições de memória e use `JMP (endereço)`) e meça os ciclos dos dois jeitos para o último caso.\n\n## Respostas e dicas\n\n- **1**: `$07 %00000111`, `$40`, `$64`, `$C8`, `$FF`.\n- **2**: `$7F + 1 = $80`: N = 1, V = 1 (dois positivos deram negativo), Z = 0, C = 0.\n- **3**: `$1234 + $0FCD = $2201` — some primeiro os bytes baixos (`$34 + $CD = $101`, C = 1), depois os altos com o carry.\n- **4**: `LDA $10` = 3 ciclos (2 bytes + dado); `LDA $3010` = 4; `LDA ($20),Y` = 5 (2 bytes + 2 do ponteiro + dado).\n- **27**: `sizeof(struct Moeda)` = 5, que não é potência de 2: com índice variável, `moedas[i]` multiplica `i` por 5 (deslocamentos e somas). Vetores paralelos só dobram o índice. Trocar `viva` de lugar não muda nada — não há preenchimento.\n- **28**: a cadeia custa cerca de 10 ciclos por caso testado; a tabela custa o mesmo para qualquer caso (dobra o índice, carrega o endereço, salta). Vale a pena a partir de uns 4–5 casos consecutivos.\n- **16**: 10 = `%1010` tem 2 bits ligados; 11 = `%1011` tem 3 — os dois usam deslocamentos (até 4 bits). Para ver `__mul16`, use uma constante com mais de 4 bits ligados, como 31 ou 255.\n"},{"caminho":"docs/22-guia-do-professor.md","titulo":"22. Guia do professor","texto":"# 22. Guia do professor\n\nEste guia sugere como usar a Wakatta8bits em disciplinas de **Organização e Arquitetura de Computadores**, **Programação de Baixo Nível**, **Compiladores** e **Desenvolvimento de Jogos**. É uma proposta: adapte ao seu plano de ensino.\n\n## Requisitos\n\n- Um navegador moderno (Chrome, Firefox, Edge, Safari). Nada a instalar; funciona sem internet depois de copiado.\n- Pode ser aberto direto do disco (`index.html`) ou publicado em qualquer servidor de arquivos estáticos.\n- Os trabalhos dos alunos ficam no navegador de cada um (localStorage). Peça a entrega por **Exportar** (`.wakatta.json`) ou **Salvar** (`.c`/`.asm`).\n\n## Sequência sugerida (16 encontros)\n\n| Encontro | Tema | Capítulos | Exemplos |\n|---|---|---|---|\n| 1 | Apresentação; sistemas de numeração | 0, 2 | Hardware 01 |\n| 2 | Blocos do computador; barramento | 3 | Hardware 02, 05 |\n| 3 | CPU: registradores e flags | 4 | Hardware 01, 03 |\n| 4 | Modos de endereçamento; ciclos | 5, 6 | Assembly 06 |\n| 5 | Laços e desvios | 7 | Assembly 06, 08 |\n| 6 | Pilha e sub-rotinas | 8 | Hardware 04, Assembly 07 |\n| 7 | E/S mapeada; console | 9 | Assembly 09 |\n| 8 | **Avaliação 1** (Assembly) | 21 (1–9) | |\n| 9 | Vídeo: pixels, paleta, tiles | 11, 12 | Assembly 10–12 |\n| 10 | Sprites e controles | 11, 12 | Assembly 13, 17 |\n| 11 | Interrupções e tempo | 10 | Assembly 14 |\n| 12 | Som | 13 | Assembly 15, C 10 |\n| 13 | Do C ao Assembly | 14, 15 | C 01–05 |\n| 14 | Biblioteca e laço de jogo; struct e switch | 15–17 | C 06–13 |\n| 15 | Estudo de um jogo | 18, 19 | Jogos |\n| 16 | **Avaliação 2** (projeto de jogo) | 21 (20–26) | |\n\nPara uma disciplina de Arquitetura sem programação de jogos, os encontros 1–12 bastam. Para Compiladores, use os capítulos 14–15 e o código de `src/compiler` (cerca de 2 000 linhas comentadas).\n\n## Aula ao vivo: um sprite do zero\n\nO capítulo [24](24-sprites-tiles-e-paletas.md), seção 9, traz um roteiro de cerca de 50 minutos para construir **ao vivo**, diante da turma, um programa com um personagem que anda, troca de cor, olha para os lados e pisa num chão de tiles. Cada um dos 10 passos compila e mostra algo novo; há perguntas para a turma e \"experimentos rápidos\" em cada passo. Os passos 2 e 3 são propositalmente \"invisíveis\" (encher gavetas e gravar o desenho não mostra nada): é o momento de explicar a diferença entre **guardar** um desenho e **usá-lo**.\n\nPara os exemplos e jogos prontos, os capítulos [25](25-exemplos-c-passo-a-passo.md) (C), [26](26-jogos-passo-a-passo.md) (jogos) e [27](27-exemplos-assembly-passo-a-passo.md) (Assembly e Hardware, com tabelas de rastreamento de registradores e flags) explicam o código linha a linha; na IDE, o botão **📖 Explicação** abre a seção do programa aberto — útil para projetar ao lado do código.\n\n## Matemática aplicada: o cubo 3D\n\nO capítulo [28](28-cubo-3d.md) liga trigonometria e arquitetura: como obter seno e cosseno numa CPU que só soma, e como girar um cubo em perspectiva. A seção 14 traz um roteiro para duas aulas.\n\n## Um mundo 3D em primeira pessoa\n\nO capítulo [29](29-curto-circuito-3d.md) parte de um labirinto em papel quadriculado e chega a um jogo 3D. Serve para perspectiva, tabelas pré-calculadas, troca de memória por velocidade e máquinas de estados. A seção 13 traz um roteiro para duas aulas.\n\n## Atividades práticas\n\n- **Rastreamento**: dê um programa curto e peça a tabela de A, X, Y, flags e ciclos após cada instrução. A IDE confere a resposta (Passo + aba CPU).\n- **Barramento**: com a aba Barramento, peça para identificar quais acessos são busca de instrução, busca de operando e acesso a dado.\n- **Engenharia reversa**: dê um trecho do Assembly gerado (aba C → Assembly) e peça o C que o originou.\n- **Otimização**: peça para reduzir os ciclos de um laço; o número aparece no painel CPU.\n- **Projeto**: um jogo pequeno com requisitos mínimos (sprites, placar, som, carga < 50 % do quadro).\n\n## Rubrica sugerida para o projeto de jogo\n\n| Critério | Peso |\n|---|---|\n| Funciona sem erros de execução | 25 % |\n| Usa tiles, sprites, entrada e som | 25 % |\n| Código organizado e comentado | 20 % |\n| Respeita o orçamento de ciclos (medido) | 15 % |\n| Relatório: explicação de uma decisão técnica | 15 % |\n\n## Avaliação automática\n\nComo a máquina é determinística, é possível corrigir trabalhos automaticamente em Node.js (sem navegador): compile o programa com `compilarC`, execute N quadros com teclas programadas e confira a RAM ou o texto do console. Os testes em `tests/exemplos_jogos.test.js` mostram como fazer.\n\n## Cuidados\n\n- Lembre que a arquitetura é **inspirada**, não idêntica, a consoles reais (capítulo 23). Ao comparar com o 6502, destaque as diferenças.\n- Wakatta C tem `struct`, `typedef`, `enum` e `switch`, mas **não** tem `float` nem struct passada por valor (use ponteiros): avise antes de propor exercícios que precisem disso.\n- O projeto é independente e não possui vínculo, endosso ou homologação institucional.\n"},{"caminho":"docs/23-limitacoes-e-diferencas.md","titulo":"23. Limitações e diferenças","texto":"# 23. Limitações e diferenças\n\nEste capítulo lista, com honestidade, o que a Wakatta8bits **não faz** e onde ela **difere** do hardware que a inspirou.\n\n## Diferenças intencionais em relação ao 6502 / NES\n\n| Assunto | Wakatta8bits | Hardware original | Motivo |\n|---|---|---|---|\n| Opcodes | numerados em sequência ($00–$BC) | tabela irregular | gerados da tabela da ISA, fáceis de listar |\n| Instruções extras | ADD, SUB, PHX/PHY/PLX/PLY, STZ, BRA, HLT, WAI, modo `n,S` | não existem no 6502 | didática e suporte ao compilador C |\n| Modo decimal (BCD) | não existe (sem SED/CLD) | existe no 6502 (desligado no NES) | simplificação |\n| Endereço empilhado pelo JSR | instrução seguinte | instrução seguinte − 1 | mais fácil de entender |\n| Ciclos | regra simples (1 por acesso + extras fixos) | tabela com casos especiais (cruzamento de página etc.) | explicável em sala |\n| Bug do `JMP ($xxFF)` | não existe | existe | — |\n| Erros de pilha | a CPU para com mensagem | a pilha dá a volta silenciosamente | depuração |\n| Mapa de memória | 24 KB de RAM, E/S em $6000 | 2 KB de RAM, E/S em $2000/$4000, cartucho com mappers | simplicidade |\n| Camada bitmap | existe | não existe | primeiras aulas de gráficos |\n| Atributos de cor | por tile | por bloco de 16 × 16 | simplicidade |\n| Tilemap | 64 × 60 tiles, um só | 2 a 4 *nametables* conforme o espelhamento | simplicidade |\n| `SPLIT_Y` | registrador de divisão de tela | exige sprite 0 hit / IRQ do mapper | didática |\n| Colisão entre sprites | por hardware (`COL_A`/`COL_B`) | não existe | didática |\n| Sprites por linha | 16 | 8 | menos tremulação nos jogos |\n| Paleta | 256 cores calculadas (matiz × luminosidade) | 54 cores fixas | variedade |\n| Controles | bordas de pressionar/soltar prontas | leitura serial bit a bit | didática |\n| APU | frequência em Hz, envelope e sweep simplificados; sem canal DMC | período, contadores e DMC | didática |\n| Emulação | por instrução, PPU por linha | ciclo a ciclo | desempenho e clareza |\n\nA Wakatta8bits **não executa ROMs de outros consoles** e não pretende fazê-lo.\n\n## Limitações do Wakatta C\n\nVeja a matriz completa no capítulo 15. Resumo do que **não** existe: `union`, struct passada ou devolvida **por valor** (use ponteiros), struct local com inicializador, `float`/`double`, `long`, `signed char`, `goto`, ponteiros para função, operador vírgula, macros com parâmetros, `#if`, escapes `\\x`, vetores locais com inicializador. Vetores locais são estáticos, portanto funções que os usam não são reentrantes.\n\nA pilha tem 256 bytes: recursões de algumas dezenas de níveis funcionam; cerca de 100 níveis de uma função simples estouram a pilha (com mensagem).\n\n## Limitações do hardware simulado\n\n- Nenhum dispositivo gera **IRQ** (o vetor e as instruções SEI/CLI existem).\n- **Sem leitura de VRAM com atraso** (*buffered read*) nem efeitos de temporização dentro de uma linha: mudanças na PPU valem a partir da linha seguinte.\n- **Sem salvar estado em bateria**: a RAM não persiste entre sessões (os programas-fonte sim, no navegador).\n- **Sem mappers**: a ROM é limitada a ~32 KB ($8000–$FFF9).\n- O **ruído** usa um registrador de deslocamento de 15 bits, mas a afinação não reproduz a tabela original.\n\n## Limitações da IDE\n\n- Os projetos ficam no **localStorage** do navegador: limpar os dados do site apaga o salvamento automático. Exporte os trabalhos importantes.\n- O editor é simples (textarea com realce): sem autocompletar, sem múltiplos arquivos por projeto.\n- O áudio exige um clique para começar (regra dos navegadores) e pode ter lacunas em computadores lentos ou em velocidades abaixo de 100 %.\n- Abaixo de ~1 000 px de largura o layout passa para uma coluna; em celulares funciona, mas é apertado.\n- Não há backend: nada é enviado para servidores, não há contas de usuário nem entrega de trabalhos integrada.\n\n## O que já foi verificado\n\n- 421 testes automáticos (`node --test tests/*.test.js`): instruções, assembler, hardware, compilador, todos os 31 exemplos e os 10 jogos.\n- JOSÉ BROS é completado por um piloto automático (`tools/verificar-jose-bros.mjs`).\n- A IDE foi testada no Chrome. Outros navegadores não foram testados sistematicamente.\n"},{"caminho":"docs/24-sprites-tiles-e-paletas.md","titulo":"24. Sprites, tiles e paletas do zero (para iniciantes)","texto":"# 24. Sprites, tiles e paletas do zero (para iniciantes)\n\nEste capítulo é para quem **está começando a programar** e quer entender, sem pular etapas, como um desenho aparece colorido na tela da Wakatta8bits. Ele responde às perguntas que mais confundem:\n\n- O que os números `0`, `1`, `2` e `3` dentro do desenho significam?\n- Como `palette_set(17, YELLOW)` se liga ao desenho?\n- O que é `PAL0`, `PAL1`… e por que o mesmo `PAL1` dá cores diferentes num tile e num sprite?\n- Qual a diferença entre o **número do sprite** e o **número do tile** em `sprite_set`?\n\nNo fim há um **roteiro de aula ao vivo**: um programa construído do zero, em 10 passos, em que cada passo compila e mostra algo novo na tela.\n\n> Os capítulos [11 — PPU](11-ppu-video.md) e [12 — Gráficos na prática](12-graficos-na-pratica.md) explicam o mesmo assunto do ponto de vista do hardware. Aqui o foco é **o código em C**, devagar. Para ver cada exemplo e cada jogo explicado linha a linha, veja os capítulos [25](25-exemplos-c-passo-a-passo.md) e [26](26-jogos-passo-a-passo.md).\n\n## 1. A ideia central: pintura por números\n\nLembra dos livros de colorir em que cada área tem um número e uma legenda diz \"1 = amarelo, 2 = preto, 3 = marrom\"? A Wakatta8bits (como os consoles de 8 bits) funciona **exatamente assim**:\n\n- O **desenho** guarda apenas **números de 0 a 3**. Ele não sabe quais são as cores.\n- A **legenda** (chamada **subpaleta**) diz qual cor cada número recebe.\n- O número **0 é especial**: significa \"transparente\" — ali aparece o que estiver atrás.\n\nConsequência importante: **o mesmo desenho pode aparecer com cores diferentes** — basta usar outra legenda. É assim que um jogo faz o inimigo vermelho e o inimigo azul com um único desenho, economizando memória.\n\n    desenho (números)        legenda (subpaleta)        resultado na tela\n    0 3 3 3 3 0              0 = transparente           . M M M M .\n    3 1 1 1 1 3     +        1 = amarelo        =       M A A A A M\n    3 1 2 1 2 3              2 = preto                  M A P A P M\n    3 1 1 1 1 3              3 = marrom                 M A A A A M\n\n## 2. As quatro peças do quebra-cabeça\n\n| Peça | O que é | Analogia | Como mexer em C |\n|---|---|---|---|\n| Paleta **mestra** | 256 cores fixas, gravadas no hardware | o catálogo de tintas da loja | não muda; use `RED`, `SKY`, `0x27`… |\n| Paleta **RAM** | 32 \"gavetas\", cada uma guarda **uma** cor do catálogo | as latas de tinta que você comprou | `palette_set(gaveta, cor)` |\n| **Padrão** (o desenho) | uma figura de 8 × 8 pixels com números 0–3 | o desenho numerado | `tile_from_text`, `sprite_from_text` |\n| **Uso** do desenho | onde o desenho aparece e com qual subpaleta | colar o desenho na parede e escolher a legenda | `draw_tile`, `draw_text`, `sprite_set` |\n\nA cor final de um pixel sai dessa corrente:\n\n    número no desenho (0–3)  +  subpaleta escolhida (PAL0–PAL3)\n          → gaveta da paleta RAM (0–31)\n                → cor do catálogo (0x00–0xFF)\n                      → pixel colorido na tela\n\n## 3. As 32 gavetas da paleta RAM\n\nA paleta RAM tem 32 gavetas, numeradas de **0 a 31**. Elas formam **8 subpaletas de 4 gavetas** cada: as 4 primeiras subpaletas servem ao **fundo** (tiles e texto) e as 4 últimas aos **sprites**.\n\n    gaveta:   0   1   2   3 |  4   5   6   7 |  8   9  10  11 | 12  13  14  15    ← FUNDO (tiles e texto)\n              └─── PAL0 ───┘ └─── PAL1 ────┘ └─── PAL2 ─────┘ └─── PAL3 ─────┘\n    gaveta:  16  17  18  19 | 20  21  22  23 | 24  25  26  27 | 28  29  30  31    ← SPRITES\n              └─── PAL0 ───┘ └─── PAL1 ────┘ └─── PAL2 ─────┘ └─── PAL3 ─────┘\n\nDentro de cada grupo de 4, a posição corresponde ao **número do desenho**: a 1ª gaveta é o número 0, a 2ª é o número 1, a 3ª o número 2 e a 4ª o número 3.\n\n### A tabela que resolve tudo\n\n| Subpaleta | usada por | número 0 | número 1 | número 2 | número 3 |\n|---|---|---|---|---|---|\n| `PAL0` | tiles e texto | gaveta 0 = **cor de fundo da tela** | gaveta **1** | gaveta **2** | gaveta **3** |\n| `PAL1` | tiles e texto | transparente | gaveta **5** | gaveta **6** | gaveta **7** |\n| `PAL2` | tiles e texto | transparente | gaveta **9** | gaveta **10** | gaveta **11** |\n| `PAL3` | tiles e texto | transparente | gaveta **13** | gaveta **14** | gaveta **15** |\n| `PAL0` | sprites | transparente | gaveta **17** | gaveta **18** | gaveta **19** |\n| `PAL1` | sprites | transparente | gaveta **21** | gaveta **22** | gaveta **23** |\n| `PAL2` | sprites | transparente | gaveta **25** | gaveta **26** | gaveta **27** |\n| `PAL3` | sprites | transparente | gaveta **29** | gaveta **30** | gaveta **31** |\n\nEm fórmula (útil para conferir de cabeça):\n\n    gaveta de um TILE   =      4 × subpaleta + número\n    gaveta de um SPRITE = 16 + 4 × subpaleta + número\n\nExemplos: tile com `PAL2`, número 3 → 4 × 2 + 3 = **11**. Sprite com `PAL1`, número 2 → 16 + 4 × 1 + 2 = **22**.\n\n### Três detalhes que confundem\n\n1. **`PAL0`, `PAL1`, `PAL2` e `PAL3` são apenas os números 0, 1, 2 e 3** (veja `#define PAL1 1` em `wakatta.h`). Quem decide se é uma subpaleta de fundo ou de sprite é a **função** que recebe o valor: `draw_tile(…, PAL1)` usa as gavetas 5–7; `sprite_set(…, PAL1)` usa as gavetas 21–23.\n2. **A gaveta 0 é a cor de fundo da tela inteira** (o \"céu\"). As gavetas 4, 8, 12, 16, 20, 24 e 28 não são usadas: o número 0 de um desenho é sempre transparente.\n3. **Mudar uma gaveta muda tudo que a usa, na hora.** `palette_set(1, RED)` deixa vermelho todo texto escrito com `PAL0`, sem redesenhar nada.\n\n### Se você não chamar `palette_set`\n\nAo ligar, a máquina já vem com cores nas gavetas (para que o texto apareça sem configuração). Por isso um programa que esquece `palette_set` ainda mostra algo — mas com cores que você não escolheu:\n\n| Gavetas | Cores iniciais |\n|---|---|\n| 0 | preto (cor de fundo) |\n| 1, 2, 3 (`PAL0` de fundo) | branco, cinza, cinza-escuro — por isso o texto com `PAL0` sai branco |\n| 17, 18, 19 (`PAL0` de sprite) | branco, vermelho, laranja |\n| 21, 22, 23 (`PAL1` de sprite) | âmbar, verde, marrom |\n\n## 4. As cores: a paleta mestra\n\nCada cor do catálogo é um número de `0x00` a `0xFF`, escrito em hexadecimal com **dois dígitos**: o **primeiro escolhe a matiz** e o **segundo a luminosidade** (0 = quase preto, 8 = cor viva, F = quase branco).\n\n| 1º dígito | Matiz | 1º dígito | Matiz |\n|---|---|---|---|\n| `0` | cinzas (`0x00` preto … `0x0F` branco) | `8` | verde-água |\n| `1` | vermelho | `9` | ciano |\n| `2` | laranja | `A` | azul-céu |\n| `3` | âmbar | `B` | azul |\n| `4` | amarelo | `C` | anil |\n| `5` | lima | `D` | violeta |\n| `6` | verde-claro | `E` | magenta |\n| `7` | verde | `F` | rosa |\n\nExemplos: `0x17` = vermelho vivo (é o que vale `RED`); `0x13` = vermelho escuro; `0x1C` = vermelho claro. Para um personagem com sombra, escolha **a mesma matiz com luminosidades diferentes**: `0x27` (laranja), `0x24` (laranja escuro), `0x2B` (laranja claro).\n\nAs constantes prontas de `wakatta.h` são: `BLACK DARK_GRAY GRAY LIGHT_GRAY WHITE DARK_RED RED ORANGE BROWN AMBER YELLOW LIME GREEN DARK_GREEN TEAL CYAN SKY BLUE DARK_BLUE INDIGO VIOLET MAGENTA PINK`. Para ver todas as 256 cores, abra a aba **Paleta e tiles** da IDE ou o exemplo Assembly **11**.\n\n## 5. O desenho: 64 caracteres de `'0'` a `'3'`\n\n`tile_from_text` e `sprite_from_text` recebem o desenho como **texto**: 8 linhas de 8 caracteres, de cima para baixo e da esquerda para a direita.\n\n```c\nsprite_from_text(1,\n    \"00333300\"      /* linha 0 (a de cima)  */\n    \"03111130\"      /* linha 1              */\n    \"31112123\"      /* linha 2: os olhos (2) */\n    \"31111113\"\n    \"31111223\"      /* linha 4: a boca (2)  */\n    \"31111113\"\n    \"03111130\"\n    \"00300300\");    /* linha 7 (a de baixo): os pés */\n```\n\n- Em C, **textos escritos lado a lado viram um texto só**: `\"0033\" \"3300\"` é o mesmo que `\"00333300\"`. Por isso dá para escrever uma linha do desenho por linha do código — fica parecido com a figura.\n- São **exatamente 64 caracteres**. Faltando caracteres, a função lê o que estiver depois na memória e o desenho sai errado.\n- `'0'` (ou `'.'`) = transparente; `'1'`, `'2'`, `'3'` = as três cores da subpaleta.\n- Dica de projeto: use `1` para a cor principal, `2` para os detalhes e `3` para o contorno (ou a sombra). Assim todos os seus desenhos seguem a mesma lógica.\n\n### Dois álbuns de desenhos (não misture!)\n\nA memória de vídeo guarda **dois álbuns** separados, cada um com 256 desenhos numerados de 0 a 255:\n\n| Álbum | Para quê | Como gravar | Como usar | Números livres |\n|---|---|---|---|---|\n| **Tiles de fundo** | cenário, texto, placar | `tile_from_text(n, …)` | `draw_tile(…, n, …)` | **128 a 255** (0–127 guardam as letras: o tile 65 é a letra `A`) |\n| **Tiles de sprite** | personagens e objetos que se movem | `sprite_from_text(n, …)` | `sprite_set(…, n, …)` | todos (0 a 255); por costume começamos no 1 |\n\nO **mesmo número em álbuns diferentes são desenhos diferentes**: `tile_from_text(128, …)` não altera o sprite 128. E o álbum de sprites **não tem letras**: para escrever, use `draw_text`, que trabalha no fundo.\n\nAtenção: `tile_from_text(65, …)` **substitui a letra A** do texto inteiro da tela. Por isso use 128 em diante para os seus tiles de fundo.\n\n## 6. Cada função, parâmetro por parâmetro\n\n### `palette_set(gaveta, cor)` — encher uma gaveta\n\n| Parâmetro | Significado | Valores |\n|---|---|---|\n| `gaveta` | qual das 32 gavetas da paleta RAM (seção 3) | 0 a 31 |\n| `cor` | qual cor do catálogo | `0x00`–`0xFF` ou uma constante (`RED`…) |\n\n```c\npalette_set(0, SKY);       /* cor de fundo da tela: azul-céu                  */\npalette_set(5, WHITE);     /* fundo PAL1, número 1: texto com PAL1 fica branco */\npalette_set(22, ORANGE);   /* sprite PAL1, número 2                            */\n```\n\n### `tile_from_text(n, texto)` e `sprite_from_text(n, texto)` — gravar um desenho\n\n| Parâmetro | Significado | Valores |\n|---|---|---|\n| `n` | número do desenho no álbum (de fundo ou de sprite) | 0 a 255 (fundo: use 128–255) |\n| `texto` | os 64 caracteres do desenho | `'0'`–`'3'` |\n\nGravar um desenho **não mostra nada na tela**: só guarda a figura no álbum. Ela aparece quando alguém a **usa** (`draw_tile` ou `sprite_set`).\n\n### `draw_tile(col, lin, tile, pal)` — colar um tile no cenário\n\nO cenário (tilemap) é uma **grade de células de 8 × 8 pixels**. A tela visível mostra **32 colunas × 30 linhas** de células.\n\n| Parâmetro | Significado | Valores |\n|---|---|---|\n| `col` | coluna da célula (não é pixel!) | 0 a 31 na tela (o mapa vai até 63) |\n| `lin` | linha da célula | 0 a 29 na tela (o mapa vai até 59) |\n| `tile` | qual desenho do álbum de **fundo** | 0 a 255 (letras: `'A'`, `' '`…) |\n| `pal` | qual subpaleta **de fundo** | `PAL0` a `PAL3` (pode somar `FLIP_H`, `FLIP_V`) |\n\nPara converter: **pixel = célula × 8** e **célula = pixel / 8** (ou `pixel >> 3`). A célula (10, 5) começa no pixel (80, 40).\n\n### `draw_text(col, lin, \"TEXTO\", pal)` e `draw_number(col, lin, valor, digitos, pal)`\n\nEscrevem usando as letras prontas (os tiles 32 a 95). As letras são desenhadas **só com o número 1**; portanto **a cor do texto é a gaveta do número 1 da subpaleta escolhida**: `PAL0` → gaveta 1, `PAL1` → gaveta 5, `PAL2` → gaveta 9, `PAL3` → gaveta 13. O fundo da letra é transparente (mostra a gaveta 0).\n\n`draw_number(14, 16, 7, 3, PAL0)` escreve `007`: `digitos` é quantos algarismos mostrar (com zeros à esquerda).\n\n### `tilemap_fill(tile, pal)` — preencher o cenário inteiro\n\n`tilemap_fill(' ', PAL0)` coloca o tile \"espaço\" (vazio) em todas as células: é o jeito de **limpar a tela de tiles**.\n\n### `sprite_set(s, x, y, tile, atrib)` — posicionar um sprite\n\nUm **sprite** é um \"adesivo\" que pode ficar em qualquer pixel e se mover sem apagar o cenário. Existem **64 vagas** de sprite.\n\n| Parâmetro | Significado | Valores |\n|---|---|---|\n| `s` | **qual vaga** (qual dos 64 adesivos) | 0 a 63 |\n| `x` | posição horizontal, em **pixels**, da borda esquerda | 0 a 255 (fora disso o sprite some) |\n| `y` | posição vertical, em pixels, da borda de cima | 0 a 239 (240 ou mais: escondido) |\n| `tile` | **qual desenho** do álbum de **sprites** | 0 a 255 |\n| `atrib` | subpaleta de sprite + efeitos | `PAL0`–`PAL3`, somados a `FLIP_H`, `FLIP_V`, `BEHIND` |\n\nA confusão mais comum é entre `s` e `tile`:\n\n- `tile` é o **carimbo** (o desenho).\n- `s` é **o adesivo** que recebe aquele carimbo.\n\nVários sprites podem usar o mesmo desenho: no Pong, a raquete são 3 sprites (vagas 0, 1, 2) com o mesmo tile 1; no exemplo 09, 16 sprites usam os tiles 1 e 2. E se dois sprites ocuparem o mesmo lugar, **o de vaga menor fica na frente**.\n\n### O byte de atributo (`atrib`)\n\n    bit:     7        6        5       4  3  2      1  0\n           FLIP_V   FLIP_H   BEHIND    (não usados)   subpaleta (0–3)\n           espelha  espelha  atrás do                 PAL0, PAL1,\n           de cima  esquerda fundo                    PAL2 ou PAL3\n           p/ baixo p/ direita\n\nCombine com `|` (\"ou\" bit a bit), que liga os bits de cada parte:\n\n```c\nsprite_set(0, x, y, 1, PAL0);                  /* subpaleta 0, sem efeitos           */\nsprite_set(0, x, y, 1, PAL2 | FLIP_H);         /* subpaleta 2, olhando para o outro lado */\nsprite_set(0, x, y, 1, PAL1 | FLIP_V | BEHIND);/* de cabeça para baixo, atrás do cenário */\n```\n\n`FLIP_H` e `FLIP_V` também valem para tiles de fundo: `draw_tile(5, 5, 128, PAL1 | FLIP_H)`.\n\n### `sprites_clear()`, `sprite_hide(s)`, `wait_vblank()`, `sprite_update()`\n\n- `sprites_clear()` esconde os 64 sprites. Chame **uma vez no começo**: ao ligar, as vagas não estão garantidamente vazias para o seu programa.\n- `sprite_hide(s)` esconde só a vaga `s` (por exemplo, um inimigo derrotado).\n- `sprite_set` **não desenha na hora**: ele anota a posição numa lista na RAM (endereços `$0200`–`$02FF`). A lista inteira é enviada ao vídeo de uma vez em `wait_vblank()` — que também **espera o próximo quadro** (1/60 s). Por isso todo laço de jogo termina com `wait_vblank()`.\n- `sprite_update()` envia a lista sem esperar. Use-a se o programa **não** tiver laço com `wait_vblank()` (por exemplo, um programa que só mostra um sprite parado e termina).\n\n### `video_mode(camadas)` — ligar as camadas\n\n| Constante | Camada |\n|---|---|\n| `MODE_BITMAP` | desenho pixel a pixel (`draw_pixel`, `draw_rect`, `screen_clear`) |\n| `MODE_TILES` | cenário de tiles e texto |\n| `MODE_SPRITES` | sprites |\n| `MODE_ALL` | as três (é assim que a máquina liga) |\n\nSome com `|`: `video_mode(MODE_TILES | MODE_SPRITES)` é o modo típico de jogo. **Se esquecer `MODE_SPRITES`, nenhum sprite aparece.**\n\n## 7. Seguindo um pixel do código até a tela\n\nVamos rastrear **um único pixel** do programa abaixo:\n\n```c\npalette_set(22, ORANGE);                 /* (4) gaveta 22 = laranja (0x27)   */\nsprite_from_text(1,\n    \"00000000\" \"00000000\"\n    \"00000200\" \"00000000\"                /* (1) linha 2, coluna 5: número 2 */\n    \"00000000\" \"00000000\" \"00000000\" \"00000000\");\nsprite_set(0, 100, 50, 1, PAL1);         /* (2) vaga 0, em (100,50), desenho 1, subpaleta 1 */\n```\n\n1. No desenho 1, a linha 2, coluna 5 tem o número **2**.\n2. O sprite 0 usa o desenho 1 com a subpaleta de sprite **1** (`PAL1`), na posição (100, 50).\n3. Gaveta = 16 + 4 × 1 + 2 = **22**.\n4. A gaveta 22 contém `ORANGE` (`0x27`: matiz 2 = laranja, luminosidade 7).\n5. Resultado: o pixel da tela em **(100 + 5, 50 + 2) = (105, 52)** fica laranja.\n\nTroque `PAL1` por `PAL0` e o mesmo pixel passa a usar a gaveta 16 + 0 + 2 = 18. Troque o `'2'` por `'3'` e ele usa a gaveta 23. É sempre a mesma conta.\n\nO mesmo vale para o fundo: `draw_tile(10, 5, 128, PAL2)` com um pixel `'3'` usa a gaveta 4 × 2 + 3 = **11**.\n\n## 8. Camadas e transparência\n\nA tela é montada **de trás para a frente**:\n\n    1. cor de fundo (gaveta 0)\n    2. camada bitmap (pixels de draw_pixel/draw_rect; a cor 0 é transparente)\n    3. cenário de tiles (o número 0 é transparente)\n    4. sprites (o número 0 é transparente; vaga menor na frente)\n\n- Onde o desenho tem `0`, você vê a camada de trás.\n- `BEHIND` no atributo coloca o sprite **atrás** dos pixels não transparentes do cenário (para passar atrás de um arbusto, por exemplo).\n- `screen_clear(cor)` pinta a camada bitmap **e** a gaveta 0. Em jogos com tiles costuma-se usar só `palette_set(0, cor)` e `video_mode(MODE_TILES | MODE_SPRITES)`.\n\n## 9. Roteiro de aula ao vivo: o primeiro sprite do zero\n\nObjetivo: em cerca de 50 minutos, sair de uma tela vazia até um personagem animado que anda sobre um chão de tiles, troca de cor e olha para os lados. **Cada passo compila e roda**: depois de digitar, clique em **⚙ Compilar** e em **▶ Executar** (e clique na tela antes de usar o teclado).\n\nPreparação: na IDE, modo **C**, botão **Novo**. Apague o modelo e siga os passos.\n\n### Passo 0 — o esqueleto de todo jogo\n\n```c\n#include <wakatta.h>\n\nint main() {\n    while (1) {          /* repete para sempre: o laço de jogo */\n        wait_vblank();   /* espera o próximo quadro (1/60 de segundo) */\n    }\n    return 0;\n}\n```\n\n**Na tela:** preto (a cor inicial da gaveta 0). **Explique:** `#include <wakatta.h>` traz as funções e constantes; o programa começa em `main`; um jogo nunca termina — ele repete \"ler controle, atualizar, desenhar, esperar\" 60 vezes por segundo.\n\n### Passo 1 — ligar as camadas e pintar o céu\n\nAntes do `while`, acrescente:\n\n```c\n    video_mode(MODE_TILES | MODE_SPRITES);   /* liga cenário e sprites */\n    palette_set(0, SKY);                     /* gaveta 0 = cor de fundo */\n```\n\n**Na tela:** tudo azul-céu. **Pergunte à turma:** o que acontece com `palette_set(0, 0x17)`? (vermelho: matiz 1, luminosidade 7). E com `0x13`? (vermelho escuro).\n\n### Passo 2 — encher a subpaleta do personagem\n\nLogo abaixo:\n\n```c\n    palette_set(17, YELLOW);   /* sprite PAL0, número 1: corpo    */\n    palette_set(18, BLACK);    /* sprite PAL0, número 2: olhos    */\n    palette_set(19, BROWN);    /* sprite PAL0, número 3: contorno */\n```\n\n**Na tela:** nada muda! **Explique:** encher gavetas não desenha nada — nenhum desenho as usa ainda. Mostre a tabela da seção 3: subpaleta de sprite 0 = gavetas 17, 18, 19. Abra a aba **Paleta e tiles**: as gavetas já mudaram.\n\n### Passo 3 — desenhar com números\n\n```c\n    sprite_from_text(1,\n        \"00333300\"\n        \"03111130\"\n        \"31112123\"\n        \"31111113\"\n        \"31111223\"\n        \"31111113\"\n        \"03111130\"\n        \"00300300\");\n```\n\n**Na tela:** ainda nada! **Explique:** o desenho foi guardado no **álbum de sprites**, como desenho número 1, mas nenhum sprite o usa. Na aba **Paleta e tiles**, escolha a tabela de sprites e o tile 1 para vê-lo. Peça que identifiquem onde estão os olhos (os `2`) e para que lado o boneco olha (direita).\n\n### Passo 4 — colocar o sprite na tela\n\nAntes do `while`, chame `sprites_clear();`. Dentro do `while`, **antes** do `wait_vblank()`:\n\n```c\n        sprite_set(0, 120, 100, 1, PAL0);   /* vaga 0, x=120, y=100, desenho 1, subpaleta 0 */\n```\n\nPrograma completo até aqui:\n\n```c\n#include <wakatta.h>\n\nint main() {\n    video_mode(MODE_TILES | MODE_SPRITES);\n    palette_set(0, SKY);\n    palette_set(17, YELLOW);\n    palette_set(18, BLACK);\n    palette_set(19, BROWN);\n    sprite_from_text(1,\n        \"00333300\"\n        \"03111130\"\n        \"31112123\"\n        \"31111113\"\n        \"31111223\"\n        \"31111113\"\n        \"03111130\"\n        \"00300300\");\n    sprites_clear();\n    while (1) {\n        sprite_set(0, 120, 100, 1, PAL0);\n        wait_vblank();\n    }\n    return 0;\n}\n```\n\n**Na tela:** o boneco amarelo no meio. **Experimentos rápidos com a turma:**\n\n- Troque `PAL0` por `PAL1`: as cores mudam para as gavetas 21–23 (cores iniciais: âmbar, verde, marrom) — o desenho é o mesmo!\n- Troque o desenho `1` por `2`: o sprite some (o desenho 2 está vazio).\n- Troque a vaga `0` por `5`: nada muda visualmente — a vaga só importa para a ordem (quem fica na frente) e para o limite de 64.\n- Troque `y` por `240`: o sprite some (fora da tela).\n\n### Passo 5 — mover com o teclado\n\nDeclare as variáveis no começo do `main` (antes de qualquer comando):\n\n```c\n    int x;\n    int y;\n```\n\nAntes do `while`: `x = 120; y = 100;`. Dentro do `while`, antes do `sprite_set`, leia o controle e use `x` e `y`:\n\n```c\n        if (key_down(BTN_LEFT)  && x > 0)   x--;\n        if (key_down(BTN_RIGHT) && x < 248) x++;\n        if (key_down(BTN_UP)    && y > 0)   y--;\n        if (key_down(BTN_DOWN)  && y < 200) y++;\n        sprite_set(0, x, y, 1, PAL0);\n```\n\n**Explique:** `key_down` devolve verdadeiro **enquanto** a tecla está apertada; a cada quadro o boneco anda 1 pixel (60 pixels por segundo). Os limites: 248 = 256 − 8 (largura do sprite), para ele não sair pela direita.\n\n### Passo 6 — trocar de cor sem redesenhar\n\nEncha uma **segunda subpaleta de sprite** (gavetas 21, 22, 23) e guarde a subpaleta atual numa variável:\n\n```c\n    char pal;                           /* junto das outras declarações */\n    ...\n    palette_set(21, CYAN);              /* sprite PAL1, número 1 */\n    palette_set(22, BLACK);             /* sprite PAL1, número 2 */\n    palette_set(23, BLUE);              /* sprite PAL1, número 3 */\n    pal = PAL0;\n```\n\nNo laço:\n\n```c\n        if (key_pressed(BTN_A)) {       /* A = tecla X */\n            if (pal == PAL0) pal = PAL1;\n            else pal = PAL0;\n        }\n        sprite_set(0, x, y, 1, pal);\n```\n\n**Explique:** `key_pressed` é verdadeiro **só no quadro em que a tecla foi apertada** (senão a cor piscaria 60 vezes por segundo). O desenho é o mesmo; só mudou a legenda.\n\n### Passo 7 — olhar para os lados com `FLIP_H`\n\nCrie `char olhando;` (começa em `0`). Ao andar para a esquerda, `olhando = FLIP_H;`; para a direita, `olhando = 0;`. No `sprite_set`, **junte** subpaleta e espelhamento com `|`:\n\n```c\n        if (key_down(BTN_LEFT)  && x > 0)   { x--; olhando = FLIP_H; }\n        if (key_down(BTN_RIGHT) && x < 248) { x++; olhando = 0; }\n        ...\n        sprite_set(0, x, y, 1, pal | olhando);\n```\n\n**Explique:** o atributo é um byte; os bits 0–1 guardam a subpaleta e o bit 6 o espelhamento (seção 6). `PAL1 | FLIP_H` = 1 + 64 = 65. O hardware espelha o desenho sem precisarmos de um segundo desenho.\n\n### Passo 8 — um chão de tiles e um texto\n\nAgora o **fundo**. Encha a subpaleta de fundo 0 (gavetas 1–3) para o chão e a gaveta 5 para o texto:\n\n```c\n    palette_set(1, GREEN);        /* fundo PAL0, número 1: grama        */\n    palette_set(2, DARK_GREEN);   /* fundo PAL0, número 2: grama escura */\n    palette_set(3, BROWN);        /* fundo PAL0, número 3: terra        */\n    palette_set(5, WHITE);        /* fundo PAL1, número 1: cor do texto */\n    tile_from_text(128,           /* álbum de FUNDO, desenho 128: grama */\n        \"11111111\"\n        \"12111211\"\n        \"22222222\"\n        \"33333333\"\n        \"33233333\"\n        \"33333323\"\n        \"33333333\"\n        \"32333333\");\n    tile_from_text(129,           /* desenho 129: só terra */\n        \"33333333\"\n        \"33323333\"\n        \"33333333\"\n        \"32333332\"\n        \"33333333\"\n        \"33332333\"\n        \"33333333\"\n        \"23333333\");\n    for (col = 0; col < 32; col++) {        /* declare: char col; */\n        draw_tile(col, 26, 128, PAL0);      /* linha 26: grama */\n        draw_tile(col, 27, 129, PAL0);      /* linhas 27 a 29: terra */\n        draw_tile(col, 28, 129, PAL0);\n        draw_tile(col, 29, 129, PAL0);\n    }\n    draw_text(2, 2, \"SETAS MOVEM  A TROCA A COR\", PAL1);\n```\n\n**Explique:** `draw_tile` usa **células** (coluna 0–31, linha 0–29), não pixels. A linha 26 começa no pixel 26 × 8 = 208; por isso o limite de `y` é 200 (208 − 8): o boneco \"pisa\" na grama. O texto sai branco porque as letras usam o número 1 e escolhemos `PAL1` → gaveta 5.\n\n**Pergunte:** e se o texto usasse `PAL0`? (ficaria verde: gaveta 1). E se trocássemos `palette_set(1, …)` durante o jogo? (a grama e tudo que usa a gaveta 1 mudariam juntos).\n\n### Passo 9 — animação: dois desenhos alternados\n\nGrave um segundo desenho, igual ao primeiro mas com os pés em outra posição:\n\n```c\n    sprite_from_text(2,\n        \"00333300\"\n        \"03111130\"\n        \"31112123\"\n        \"31111113\"\n        \"31111223\"\n        \"31111113\"\n        \"03111130\"\n        \"03000030\");      /* só a última linha mudou: os pés */\n```\n\nNo laço, escolha o desenho: se está andando, alterne entre 1 e 2; parado, use o 1. `animation_play(primeiro, quantos, atraso)` devolve `primeiro`, `primeiro + 1`… trocando a cada `atraso` quadros.\n\nPrograma final da aula:\n\n```c\n#include <wakatta.h>\n\nint main() {\n    int x;\n    int y;\n    char pal;\n    char olhando;\n    char andando;\n    char desenho;\n    char col;\n\n    video_mode(MODE_TILES | MODE_SPRITES);\n\n    /* ---- paleta RAM: as gavetas ---- */\n    palette_set(0, SKY);          /* cor de fundo da tela          */\n    palette_set(1, GREEN);        /* fundo PAL0: grama e terra      */\n    palette_set(2, DARK_GREEN);\n    palette_set(3, BROWN);\n    palette_set(5, WHITE);        /* fundo PAL1: cor do texto       */\n    palette_set(17, YELLOW);      /* sprite PAL0: corpo, olhos, contorno */\n    palette_set(18, BLACK);\n    palette_set(19, BROWN);\n    palette_set(21, CYAN);        /* sprite PAL1: a versão azul     */\n    palette_set(22, BLACK);\n    palette_set(23, BLUE);\n\n    /* ---- álbum de sprites: dois quadros do personagem ---- */\n    sprite_from_text(1,\n        \"00333300\"\n        \"03111130\"\n        \"31112123\"\n        \"31111113\"\n        \"31111223\"\n        \"31111113\"\n        \"03111130\"\n        \"00300300\");\n    sprite_from_text(2,\n        \"00333300\"\n        \"03111130\"\n        \"31112123\"\n        \"31111113\"\n        \"31111223\"\n        \"31111113\"\n        \"03111130\"\n        \"03000030\");\n\n    /* ---- álbum de fundo: grama e terra ---- */\n    tile_from_text(128,\n        \"11111111\"\n        \"12111211\"\n        \"22222222\"\n        \"33333333\"\n        \"33233333\"\n        \"33333323\"\n        \"33333333\"\n        \"32333333\");\n    tile_from_text(129,\n        \"33333333\"\n        \"33323333\"\n        \"33333333\"\n        \"32333332\"\n        \"33333333\"\n        \"33332333\"\n        \"33333333\"\n        \"23333333\");\n\n    /* ---- cenário ---- */\n    for (col = 0; col < 32; col++) {\n        draw_tile(col, 26, 128, PAL0);\n        draw_tile(col, 27, 129, PAL0);\n        draw_tile(col, 28, 129, PAL0);\n        draw_tile(col, 29, 129, PAL0);\n    }\n    draw_text(2, 2, \"SETAS MOVEM  A TROCA A COR\", PAL1);\n\n    /* ---- laço de jogo ---- */\n    sprites_clear();\n    x = 120; y = 200; pal = PAL0; olhando = 0;\n    while (1) {\n        andando = 0;\n        if (key_down(BTN_LEFT)  && x > 0)   { x--; olhando = FLIP_H; andando = 1; }\n        if (key_down(BTN_RIGHT) && x < 248) { x++; olhando = 0;      andando = 1; }\n        if (key_down(BTN_UP)    && y > 0)   y--;\n        if (key_down(BTN_DOWN)  && y < 200) y++;\n        if (key_pressed(BTN_A)) {\n            if (pal == PAL0) pal = PAL1;\n            else pal = PAL0;\n        }\n        if (andando) desenho = animation_play(1, 2, 8);\n        else desenho = 1;\n        sprite_set(0, x, y, desenho, pal | olhando);\n        wait_vblank();\n    }\n    return 0;\n}\n```\n\n### Passo 10 (desafio) — um personagem 16 × 16\n\nPersonagens maiores são **vários sprites lado a lado**. Um boneco 16 × 16 são 4 sprites de 8 × 8 (4 desenhos: em cima à esquerda, em cima à direita, embaixo à esquerda, embaixo à direita). Uma função cuida da posição de cada parte:\n\n```c\n/* desenhos t, t+1, t+2, t+3 nas vagas s, s+1, s+2, s+3 */\nvoid boneco16(char s, int x, int y, char t, char at) {\n    if (at & FLIP_H) {                       /* olhando para a esquerda: */\n        sprite_set(s,     x + 8, y,     t,     at);   /* as metades trocam de lado */\n        sprite_set(s + 1, x,     y,     t + 1, at);\n        sprite_set(s + 2, x + 8, y + 8, t + 2, at);\n        sprite_set(s + 3, x,     y + 8, t + 3, at);\n    } else {\n        sprite_set(s,     x,     y,     t,     at);\n        sprite_set(s + 1, x + 8, y,     t + 1, at);\n        sprite_set(s + 2, x,     y + 8, t + 2, at);\n        sprite_set(s + 3, x + 8, y + 8, t + 3, at);\n    }\n}\n```\n\nPor que trocar as metades? `FLIP_H` espelha **cada** sprite de 8 × 8, mas não troca a posição deles; sem a troca, o boneco ficaria \"partido\". É a função `sprite16` do JOSÉ BROS ([capítulo 26](26-jogos-passo-a-passo.md)).\n\n## 10. Erros comuns: sintoma → causa → solução\n\n| Sintoma | Causa provável | Solução |\n|---|---|---|\n| O sprite não aparece | faltou `wait_vblank()` (ou `sprite_update()`) depois do `sprite_set` | termine o laço com `wait_vblank()` |\n| O sprite não aparece | `video_mode` sem `MODE_SPRITES` | `video_mode(MODE_TILES \\| MODE_SPRITES)` |\n| O sprite não aparece | `y` maior que 239, `x` maior que 255 ou negativo | confira os limites |\n| O sprite não aparece | usou `tile_from_text` (álbum de fundo) em vez de `sprite_from_text` | sprites usam o álbum de sprites |\n| O sprite está com cores \"estranhas\" | encheu as gavetas 1–3 achando que eram do sprite | sprite `PAL0` usa as gavetas **17–19** |\n| Mudei a cor e nada aconteceu | `sprite_set` com `PAL1`, mas `palette_set` nas gavetas 17–19 | `PAL1` de sprite = gavetas **21–23** |\n| Uma letra do texto virou um desenho | `tile_from_text` com número menor que 128 | use os números 128 a 255 |\n| O desenho está deslocado ou com lixo | o texto do desenho não tem 64 caracteres | conte: 8 linhas de 8 |\n| Partes do desenho somem | usou `0` onde queria uma cor | `0` é transparente; use 1, 2 ou 3 |\n| O texto sumiu | a cor do número 1 da subpaleta é igual à cor de fundo | confira a gaveta 1, 5, 9 ou 13 |\n| O personagem pisca ou some às vezes | mais de 16 sprites na mesma linha horizontal | espalhe os sprites (limite do hardware) |\n| A tile aparece na posição errada | passou pixels para `draw_tile` | `draw_tile` usa células: divida por 8 |\n\n## 11. Por baixo dos panos (opcional): como `'0'`–`'3'` viram bytes\n\nCada número de 0 a 3 cabe em **2 bits**. O hardware guarda o desenho em **dois planos**: o plano 0 com o bit da direita de cada número e o plano 1 com o bit da esquerda. Cada linha de 8 pixels vira 2 bytes; o desenho inteiro, 16 bytes.\n\n| Número | Binário | bit no plano 1 | bit no plano 0 |\n|---|---|---|---|\n| 0 | `00` | 0 | 0 |\n| 1 | `01` | 0 | 1 |\n| 2 | `10` | 1 | 0 |\n| 3 | `11` | 1 | 1 |\n\n    linha \"31112123\"   →   plano 0: 1 1 1 1 0 1 0 1 = $F5\n                           plano 1: 1 0 0 0 1 0 1 1 = $8B\n\nÉ isso que `wk_tile_texto` faz em `lib/wakatta.c`: percorre os 64 caracteres, monta os dois bytes de cada linha e os grava na VRAM. `tile_define(n, dados)` recebe diretamente os 16 bytes prontos, como no Assembly (`.BYTE`). O editor da aba **Paleta e tiles** gera os dois formatos.\n\n## 12. Exercícios rápidos\n\n1. Mude o personagem para vermelho mexendo **só** na paleta (sem tocar no desenho).\n2. Crie uma terceira subpaleta de sprite (gavetas 25–27) e faça o botão B (tecla Z) escolhê-la.\n3. Desenhe uma moeda (desenho 3) e coloque-a na vaga 1 em (60, 200). Qual dos dois fica na frente quando se cruzam? Por quê?\n4. Escreva o texto em amarelo sem mudar a cor da grama.\n5. Faça o personagem andar com `FLIP_V` quando apertar para cima. O que acontece com os pés?\n6. Use `BEHIND` e faça o personagem passar **atrás** da grama (dica: deixe-o descer até `y = 204`).\n7. Monte um personagem 16 × 16 com a função `boneco16` do passo 10.\n"},{"caminho":"docs/25-exemplos-c-passo-a-passo.md","titulo":"25. Os exemplos em C, passo a passo","texto":"# 25. Os exemplos em C, passo a passo\n\nEste capítulo acompanha os exemplos 01 a 13 do modo **C** da IDE (o 14, o cubo 3D, tem um capítulo só dele: o [28](28-cubo-3d.md)), **um por um, no detalhe**. O código dos exemplos fica limpo (é o que aparece na caixa de seleção); as explicações longas ficam aqui. Na IDE, o botão **📖 Explicação**, ao lado da caixa de exemplos, abre a seção do exemplo aberto.\n\nComo estudar cada exemplo:\n\n1. Abra o exemplo na IDE, clique em **⚙ Compilar** e depois em **▶ Executar**.\n2. Leia aqui a seção correspondente, com o código ao lado.\n3. Faça os experimentos sugeridos (\"Experimente\") — mudar e recompilar é a melhor forma de aprender.\n\nPara gráficos (exemplos 06 a 12), tenha à mão o [capítulo 24](24-sprites-tiles-e-paletas.md), que explica paletas, tiles e sprites do zero. As funções da biblioteca estão resumidas no [capítulo 16](16-biblioteca-wakatta-h.md).\n\n## Antes de tudo: a forma de um programa Wakatta C\n\n```c\n/* Título: ...      ← comentário: a IDE usa estas linhas para listar o exemplo\n * Modo: c\n */\n#include <wakatta.h>          /* traz as funções e constantes da máquina */\n\nint main() {                  /* o programa começa aqui */\n    /* 1) declarações de variáveis (no começo do bloco) */\n    /* 2) comandos */\n    return 0;                 /* fim: a máquina para (instrução HLT) */\n}\n```\n\nTipos que você vai encontrar:\n\n| Tipo | Tamanho | Valores | Uso típico |\n|---|---|---|---|\n| `char` | 8 bits | 0 a 255 (sem sinal) | coordenadas de célula, contadores pequenos, letras |\n| `int` | 16 bits | −32 768 a 32 767 | posições em pixels, pontos, velocidades |\n| `unsigned int` | 16 bits | 0 a 65 535 | valores grandes sem sinal |\n| `char*` | 16 bits | um endereço | textos (`\"ABC\"`) |\n\n## 01 — Olá, Wakatta C {#c-01}\n\n**O que faz:** escreve duas linhas no painel **Console** da IDE.\n\n```c\nprintln(\"Ola, Wakatta8bits!\");\nprint(\"2 + 3 = \");\nprint_int(2 + 3);\nprintln(\"\");\n```\n\nPasso a passo:\n\n1. `println(\"…\")` escreve o texto e **pula de linha**. `print` escreve **sem** pular.\n2. `print_int(2 + 3)`: primeiro o C calcula `2 + 3`; depois a função mostra o número `5`. Textos e números usam funções diferentes porque, para a máquina, são coisas diferentes: um texto é uma sequência de códigos de letras; um número é um valor binário.\n3. `println(\"\")` só pula a linha.\n4. `return 0` termina o programa.\n\nPor baixo: cada letra é escrita num **registrador de E/S** (`CONSOLE_CHAR`, endereço `$6094`). A IDE \"escuta\" esse endereço e mostra a letra no console. O console **não** é a tela do jogo — é uma saída de depuração.\n\n**Observe na IDE:** aba **C → Assembly**: cada linha de C virou várias instruções. Clique numa linha de C para achar o Assembly dela.\n\n**Experimente:** imprima o seu nome; troque `2 + 3` por `200 * 200` (o resultado não cabe em `int` — o exemplo 02 explica por quê).\n\n## 02 — Tipos: char e int {#c-02}\n\n**O que faz:** mostra o que acontece quando um valor **não cabe** no tipo da variável (estouro).\n\n```c\nc = 250;\nc = c + 10;                 /* 260 não cabe em 8 bits: vira 4 */\n```\n\n1. `char` tem 8 bits: guarda de 0 a 255. 250 + 10 = 260, que em binário precisa de 9 bits (`1 0000 0100`). O 9º bit se perde e sobra `0000 0100` = **4**. É como um odômetro que passa de 999 para 000.\n2. `i = 32767; i = i + 1;` — `int` tem 16 bits **com sinal**; depois do maior positivo vem o menor negativo: **−32 768**.\n3. `unsigned int u = 40000` — sem sinal, 16 bits vão de 0 a 65 535, então 40 000 cabe. `u / 3` = 13 333 (divisão inteira: a parte fracionária é descartada).\n4. `sizeof(char)` = 1 e `sizeof(int)` = 2: tamanhos em **bytes**.\n\n**Por que isso importa nos jogos:** posições em pixels vão até 255 na horizontal, mas contas intermediárias (`x + 8`, `x - 3`) podem passar de 255 ou ficar negativas. Por isso posições costumam ser `int`. Já o Snake (capítulo 26) **usa o estouro de propósito**: somar 255 a um `char` é o mesmo que subtrair 1.\n\n**Experimente:** `c = 0; c = c - 1;` — quanto dá? (255).\n\n## 03 — Laços e funções {#c-03}\n\n**O que faz:** lista os números primos até 100 e conta quantos são.\n\nA função:\n\n```c\nint eh_primo(int n) {\n    int d;\n    if (n < 2) return 0;              /* 0 e 1 não são primos */\n    for (d = 2; d * d <= n; d++) {    /* testa divisores até a raiz de n */\n        if (n % d == 0) return 0;     /* achou divisor: não é primo */\n    }\n    return 1;                         /* nenhum divisor: é primo */\n}\n```\n\n1. `int eh_primo(int n)`: recebe um `int` (o parâmetro `n`) e **devolve** um `int` (1 = sim, 0 = não). Em C, 0 é falso e qualquer outro valor é verdadeiro.\n2. `n % d` é o **resto** da divisão. Resto 0 → `d` divide `n`.\n3. `d * d <= n`: basta testar até a raiz quadrada (se `n` tivesse um divisor maior, teria também um menor).\n4. `return` **sai da função na hora** com o valor indicado.\n\nNo `main`, o laço `for (n = 1; n <= 100; n++)` chama `eh_primo(n)` para cada número; se for primo, imprime e soma 1 em `total` (`total++`).\n\n**Observe na IDE:** use **Passo C** (F11) para avançar uma linha de C por vez e veja as variáveis mudando; na aba **CPU**, a pilha cresce a cada chamada de `eh_primo` e encolhe no `return`.\n\n**Experimente:** mude o limite para 200; escreva uma função `eh_par(n)`.\n\n## 04 — Vetores e ponteiros {#c-04}\n\n**O que faz:** ordena um vetor de 8 números (método da bolha) e mede o comprimento de um texto com um ponteiro.\n\n```c\nint v[8] = {42, -7, 15, 3, 99, 0, 28, 11};\n```\n\n1. Um **vetor** é uma fileira de variáveis do mesmo tipo, lado a lado na memória: `v[0]` é 42, `v[1]` é −7… Como cada `int` ocupa 2 bytes, o vetor ocupa 16 bytes seguidos.\n2. `ordenar(int* a, int n)`: o vetor é passado como **endereço** (`int*`). A função mexe no vetor original, não numa cópia.\n3. A bolha compara vizinhos `a[j]` e `a[j + 1]` e troca se estiverem fora de ordem, usando uma variável auxiliar `t`. A cada volta do laço externo, o maior valor restante \"borbulha\" para o fim.\n\nO comprimento do texto:\n\n```c\nint comprimento(char* s) {\n    char* p;\n    p = s;                 /* p aponta para a primeira letra */\n    while (*p) p++;        /* anda até achar o 0 que termina todo texto */\n    return p - s;          /* quantas posições andou */\n}\n```\n\n4. `*p` é \"o valor que está no endereço `p`\". Todo texto em C termina com um byte 0 (invisível); o laço anda até ele.\n5. `p - s` é a diferença entre os dois endereços: o número de letras.\n\n**Observe na IDE:** aba **Memória**, vá ao endereço `$0300` (onde ficam as variáveis globais) e execute com **Passo C**: os bytes de `v` mudam de lugar a cada troca.\n\n**Experimente:** ordene em ordem decrescente (troque `>` por `<`).\n\n## 05 — Recursão e a pilha {#c-05}\n\n**O que faz:** calcula fatoriais e resolve a Torre de Hanói com 4 discos — duas funções que **chamam a si mesmas**.\n\n```c\nint fatorial(int n) {\n    if (n <= 1) return 1;           /* caso base: para a recursão */\n    return n * fatorial(n - 1);     /* n! = n × (n-1)! */\n}\n```\n\n1. `fatorial(3)` chama `fatorial(2)`, que chama `fatorial(1)`, que devolve 1. Aí as contas \"voltam\": 2 × 1 = 2, depois 3 × 2 = 6.\n2. Cada chamada **guarda na pilha** (`$0100`–`$01FF`) o seu parâmetro e o endereço para onde voltar. Por isso a recursão tem limite: a pilha tem só 256 bytes.\n3. `hanoi(n, origem, destino, aux)`: para mover `n` discos, move `n − 1` para o auxiliar, move o maior, e move os `n − 1` de volta por cima. A variável global `movimentos` conta os passos (2⁴ − 1 = 15).\n4. `print_char(origem)` imprime uma letra (`'A'`, `'B'`, `'C'`): os pinos são representados por caracteres.\n\n**Observe na IDE:** pause durante `hanoi` e veja a pilha na aba **CPU**: cada nível de recursão ocupa alguns bytes a mais.\n\n**Experimente:** `hanoi(6, …)` — quantos movimentos? (63). O que acontece com `fatorial(8)`? (8! = 40 320 não cabe em `int`).\n\n## 06 — Desenho na camada bitmap {#c-06}\n\n**O que faz:** desenha uma casa com sol e uma faixa de cores, **pixel a pixel**, na camada bitmap (a mais simples de usar).\n\nA tela tem **256 × 240 pixels**: `x` vai de 0 (esquerda) a 255 (direita) e `y` de 0 (topo) a 239 (base) — o `y` **cresce para baixo**.\n\n```c\nscreen_clear(SKY);                            /* fundo azul-céu */\ndraw_rect(0, 180, 256, 60, DARK_GREEN);       /* chão */\ndraw_rect(40, 120, 70, 60, ORANGE);           /* casa */\ndraw_rect(65, 150, 20, 30, BROWN);            /* porta */\n```\n\n1. `screen_clear(cor)` pinta a tela inteira (e define a cor de fundo).\n2. `draw_rect(x, y, largura, altura, cor)`: `(x, y)` é o canto **superior esquerdo**. O chão começa em y = 180 e tem 60 de altura: vai até a base (180 + 60 = 240).\n3. O telhado é um laço que desenha **retângulos de 1 pixel de altura**, cada um mais estreito e mais alto:\n\n```c\nfor (i = 0; i < 40; i++) {\n    draw_rect(35 + i, 120 - i / 2, 80 - 2 * i, 1, RED);\n}\n```\n\n   A cada volta, a linha começa 1 pixel mais à direita (`35 + i`), sobe meio pixel (`120 - i / 2`; a divisão inteira faz subir 1 a cada 2 voltas) e encolhe 2 pixels (1 de cada lado).\n\n4. A faixa no fim usa a regra das cores (`matiz × 16 + luminosidade`):\n\n```c\ndraw_pixel(i, 230, (i & 0xF0) | 8);\n```\n\n   `i & 0xF0` zera o dígito da direita de `i` e mantém o da esquerda (a matiz); `| 8` coloca luminosidade 8. Conforme `i` vai de 0 a 255, a matiz passa por todas as 16.\n\nAqui as cores são passadas **direto** (não há paleta RAM nem subpaletas): cada pixel do bitmap guarda o número da cor do catálogo. É o mais fácil — e o mais lento: por isso os jogos usam tiles e sprites.\n\n**Experimente:** acrescente uma janela; mude a cor do sol para `0x4C`; faça o telhado com outra cor.\n\n## 07 — Texto e tiles próprios {#c-07}\n\n**O que faz:** escreve textos e preenche duas fileiras com tiles desenhados pelo programa, usando **duas subpaletas de fundo**.\n\n### Passo 1 — só a camada de tiles\n\n```c\nvideo_mode(MODE_TILES);\n```\n\nLiga apenas o cenário de tiles (bitmap e sprites desligados).\n\n### Passo 2 — as gavetas da paleta\n\n```c\npalette_set(0, DARK_BLUE);       /* gaveta 0: cor de fundo da tela */\npalette_set(1, WHITE);           /* PAL0 de fundo: número 1        */\npalette_set(2, YELLOW);          /* PAL0 de fundo: número 2        */\npalette_set(3, RED);             /* PAL0 de fundo: número 3        */\npalette_set(5, GREEN);           /* PAL1 de fundo: número 1        */\npalette_set(6, LIME);            /* PAL1 de fundo: número 2        */\npalette_set(7, BROWN);           /* PAL1 de fundo: número 3        */\n```\n\n| Gaveta | Subpaleta | Número | Cor | Quem usa neste exemplo |\n|---|---|---|---|---|\n| 0 | — | — | azul-escuro | fundo da tela (e todo `0`) |\n| 1 | PAL0 | 1 | branco | textos e a moldura do tile 129 |\n| 2 | PAL0 | 2 | amarelo | interior do tile 129 |\n| 3 | PAL0 | 3 | vermelho | centro do tile 129 |\n| 5 | PAL1 | 1 | verde | contorno do tile 128 |\n| 6 | PAL1 | 2 | lima | interior do tile 128 |\n| 7 | PAL1 | 3 | marrom | \"cabinho\" do tile 128 |\n\n### Passo 3 — dois desenhos no álbum de fundo\n\n```c\ntile_from_text(128,\n    \"00011000\"\n    \"00111100\"\n    \"01122110\"\n    \"11222211\"\n    \"11222211\"\n    \"01122110\"\n    \"00111100\"\n    \"00033000\");\n```\n\nO tile 128 é uma \"folha\": contorno `1`, miolo `2`, cabinho `3`. O tile 129 é um quadrado com moldura `1`, anel `2` e centro `3`. Os números 128 e 129 foram escolhidos porque 0–127 guardam as letras.\n\n### Passo 4 — usar textos e tiles\n\n```c\ndraw_text(8, 4, \"WAKATTA 8 BITS\", PAL0);\ndraw_text(6, 6, \"TILES DE 8 X 8 PIXELS\", PAL0);\nfor (x = 4; x < 28; x++) {\n    draw_tile(x, 12, 129, PAL0);\n    draw_tile(x, 20, 128, PAL1);\n}\ndraw_number(14, 16, 2026, 4, PAL0);\n```\n\n1. `draw_text(8, 4, …)`: começa na **coluna 8, linha 4** (célula, não pixel → pixel (64, 32)). A cor das letras é a gaveta 1 (branco), porque as letras usam o número 1 e a subpaleta é `PAL0`.\n2. O laço coloca 24 tiles em cada fileira (colunas 4 a 27). Na linha 12, o tile 129 com `PAL0` (gavetas 1–3); na linha 20, o tile 128 com `PAL1` (gavetas 5–7).\n3. `draw_number(14, 16, 2026, 4, PAL0)` escreve \"2026\" com 4 dígitos.\n\n**Experimente:**\n\n- Desenhe a fileira da linha 12 com `PAL1`: o mesmo desenho 129 com as cores verdes.\n- Mude `palette_set(1, WHITE)` para `palette_set(1, YELLOW)`: **os textos e a moldura** mudam juntos (usam a mesma gaveta).\n- Use a subpaleta `PAL2` (gavetas 9–11) para uma terceira fileira.\n\n## 08 — Sprite controlado pelo jogador {#c-08}\n\n**O que faz:** um sprite 8 × 8 anda pela tela com as setas; o botão A (tecla X) troca as cores. É o **laço de jogo** na forma mais simples. O [capítulo 24](24-sprites-tiles-e-paletas.md) constrói um programa parecido do zero, em passos.\n\n### As gavetas usadas\n\n```c\nscreen_clear(DARK_BLUE);\npalette_set(17, YELLOW);  palette_set(18, ORANGE); palette_set(19, BLACK);   /* sprite pal 0 */\npalette_set(21, CYAN);    palette_set(22, BLUE);   palette_set(23, BLACK);   /* sprite pal 1 */\n```\n\n| Subpaleta de sprite | número 1 (rosto) | número 2 (boca) | número 3 (olhos) |\n|---|---|---|---|\n| `PAL0` → gavetas 17, 18, 19 | amarelo | laranja | preto |\n| `PAL1` → gavetas 21, 22, 23 | ciano | azul | preto |\n\n`screen_clear(DARK_BLUE)` pinta o fundo (camada bitmap e gaveta 0). Como `video_mode` não foi chamado, todas as camadas estão ligadas (padrão).\n\n### O desenho\n\n```c\nsprite_from_text(1,\n    \"00111100\"\n    \"01111110\"\n    \"11311311\"      /* olhos: número 3 */\n    \"11111111\"\n    \"12111121\"      /* cantos da boca: número 2 */\n    \"11222211\"      /* boca */\n    \"01111110\"\n    \"00111100\");\n```\n\nGrava o desenho **1** no álbum **de sprites**.\n\n### O laço\n\n```c\nsprites_clear();\nx = 124; y = 112; pal = 0;\nwhile (1) {\n    if (key_down(BTN_LEFT) && x > 0) x--;\n    if (key_down(BTN_RIGHT) && x < 248) x++;\n    if (key_down(BTN_UP) && y > 0) y--;\n    if (key_down(BTN_DOWN) && y < 232) y++;\n    if (key_pressed(BTN_A)) pal = pal ^ 1;\n    sprite_set(0, x, y, 1, pal);\n    wait_vblank();\n}\n```\n\n1. `sprites_clear()` esconde as 64 vagas.\n2. `x = 124; y = 112` põe o sprite perto do centro (256/2 − 4, 240/2 − 8).\n3. Cada `if` lê uma direção. `key_down` = \"está apertado agora\". O `&& x > 0` impede de sair da tela; 248 = 256 − 8 e 232 = 240 − 8 (largura/altura do sprite).\n4. `pal = pal ^ 1` alterna entre 0 e 1 (o `^` é \"ou exclusivo\": 0 ^ 1 = 1 e 1 ^ 1 = 0). `key_pressed` vale só no quadro em que o botão **foi apertado**.\n5. `sprite_set(0, x, y, 1, pal)`: **vaga 0**, posição `(x, y)`, **desenho 1**, atributo = subpaleta `pal`.\n6. `wait_vblank()` espera o quadro e envia os sprites ao vídeo. Resultado: 60 atualizações por segundo.\n\n**Observe na IDE:** aba **PPU**, tabela OAM: a vaga 0 mostra Y, tile, atributo e X mudando enquanto você anda.\n\n**Experimente:** ande 2 pixels por quadro; use `pal = pal ^ 1` também com o botão B; acrescente `| FLIP_H` ao atributo quando andar para a esquerda.\n\n## 09 — Animação e muitos sprites {#c-09}\n\n**O que faz:** 16 bolinhas quicam pela tela, alternando entre dois desenhos (animação).\n\n### Vetores para guardar 16 objetos\n\n```c\nint px[16];   /* posição x de cada bolinha */\nint py[16];   /* posição y */\nint vx[16];   /* velocidade x (pixels por quadro, pode ser negativa) */\nint vy[16];\n```\n\nEm vez de 64 variáveis separadas, 4 vetores: a bolinha `i` é `px[i]`, `py[i]`, `vx[i]`, `vy[i]`. Ficam fora do `main` (globais) porque são grandes.\n\n### Cores e desenhos\n\n```c\npalette_set(17, MAGENTA); palette_set(18, PINK); palette_set(19, WHITE);\n```\n\nSubpaleta de sprite 0: número 1 = magenta (borda), 2 = rosa, 3 = branco (brilho). Os desenhos 1 (bola grande) e 2 (bola menor) são os dois quadros da animação.\n\n### Posições e velocidades aleatórias\n\n```c\nfor (i = 0; i < 16; i++) {\n    px[i] = random_range(240);       /* 0 a 239 */\n    py[i] = random_range(220);\n    vx[i] = 1 + random_range(2);     /* 1 ou 2 */\n    vy[i] = 1 + random_range(3);     /* 1 a 3 */\n    if (random() & 1) vx[i] = -vx[i];   /* metade vai para a esquerda */\n}\n```\n\n`random() & 1` olha só o último bit do número sorteado: dá 0 ou 1 com a mesma chance — \"cara ou coroa\".\n\n### O laço\n\n```c\nquadro = animation_play(1, 2, 8);           /* alterna os tiles 1 e 2 */\nfor (i = 0; i < 16; i++) {\n    px[i] += vx[i];\n    py[i] += vy[i];\n    if (px[i] < 0 || px[i] > 248) vx[i] = -vx[i];\n    if (py[i] < 0 || py[i] > 232) vy[i] = -vy[i];\n    sprite_set(i, px[i], py[i], quadro, 0);\n}\nwait_vblank();\n```\n\n1. `animation_play(1, 2, 8)` devolve 1 ou 2, trocando a cada 8 quadros: é o **desenho** que todas as bolinhas usam neste quadro.\n2. `px[i] += vx[i]` move a bolinha. Ao passar de uma borda, a velocidade troca de sinal: ela \"quica\".\n3. `sprite_set(i, …)`: a **vaga** é o próprio `i` (0 a 15) — uma vaga por bolinha; o **desenho** é `quadro`.\n\n**Observe na IDE:** a tabela OAM da aba **PPU** mostra as 16 vagas mudando a cada quadro. O hardware desenha no máximo **16 sprites por linha horizontal**; com 16 bolinhas, mesmo todas na mesma altura, ainda cabem.\n\n**Experimente:** dê a cada bolinha uma subpaleta diferente (`i & 3` no atributo) e encha as gavetas 21–31; aumente para 24 bolinhas (troque todos os `16`, inclusive o tamanho dos vetores) e repare que, quando mais de 16 ficam na mesma altura, as de vaga maior somem naquelas linhas.\n\n## 10 — Som e música {#c-10}\n\n**O que faz:** toca uma melodia em repetição e efeitos sonoros nos botões. Ligue o botão **Som** da IDE.\n\n### A melodia é um vetor de pares\n\n```c\nint melodia[] = {\n    NOTE_C4, 10, NOTE_E4, 10, NOTE_G4, 10, NOTE_C5, 20,\n    ...\n    0, 0\n};\n```\n\nCada par é **{frequência em Hz, duração em quadros}**. `NOTE_C4` (Dó) vale 262 Hz; 10 quadros = 1/6 de segundo. `REST` (0 Hz) é uma pausa. O par `0, 0` marca o fim.\n\n### Preparação\n\n```c\nscreen_clear(INDIGO);\nvideo_mode(MODE_ALL);\ndraw_text(6, 10, \"A: BIPE   B: RUIDO\", PAL0);\nmusic_play(melodia, 1);       /* 1 = repetir sem parar */\n```\n\nO texto sai branco porque a gaveta 1 vem branca de fábrica (veja \"Se você não chamar palette_set\" no capítulo 24).\n\n### Efeitos\n\n```c\nif (key_pressed(BTN_A)) {\n    sound_envelope(CH_PULSE1, 2);               /* o volume cai 1 a cada 2 quadros */\n    sound_play(CH_PULSE1, NOTE_A5, 15, 20);     /* canal, Hz, volume 0-15, quadros */\n}\n```\n\n| Parâmetro de `sound_play` | Significado |\n|---|---|\n| `canal` | `CH_PULSE1`, `CH_PULSE2` (ondas quadradas), `CH_TRIANGLE` (grave, suave), `CH_NOISE` (ruído) |\n| `hz` | frequência (as constantes `NOTE_…` ajudam) |\n| `volume` | 0 (mudo) a 15 (máximo) |\n| `quadros` | duração (0 = toca até `sound_stop`) |\n\nA música usa o canal Pulse 2; por isso os efeitos usam os outros canais e não a interrompem. **Importante:** a música só anda porque `wait_vblank()` chama o sequenciador a cada quadro.\n\n**Experimente:** componha uma melodia sua; mude o envelope de 2 para 6 (o bipe dura mais).\n\n## 11 — Rolagem com placar fixo {#c-11}\n\n**O que faz:** cria um mundo maior que a tela (64 × 60 células = 512 × 480 pixels) e move a \"câmera\" com as setas; as duas primeiras linhas (placar) ficam paradas.\n\n### Gavetas e desenhos\n\n```c\npalette_set(0, SKY);\npalette_set(1, WHITE); palette_set(2, GREEN); palette_set(3, BROWN);    /* PAL0 de fundo */\npalette_set(5, BLACK); palette_set(6, YELLOW); palette_set(7, RED);     /* PAL1 de fundo */\n```\n\nO tile 130 é chão (grama `2` em cima, terra `3`, pedrinhas `1`); o 131 é uma nuvem/arbusto (número `1` = branco). Ambos usam `PAL0`. O placar e os textos usam `PAL1`: número 1 = **preto** (gaveta 5).\n\n### Construir o mundo\n\n```c\nfor (y = 2; y < 60; y++)\n    for (x = 0; x < 64; x++) {\n        if ((y >= 26 && y < 30) || y >= 56 || (y >= 20 && y < 26 && (x & 15) < 3)) draw_tile(x, y, 130, PAL0);\n        else if (((x * 7 + y * 3) & 31) == 0) draw_tile(x, y, 131, PAL0);\n    }\n```\n\nDois laços **aninhados** percorrem todas as células (linha por linha). A condição decide: chão nas linhas 26–29 e 56–59, colunas de 3 blocos a cada 16 colunas (`(x & 15) < 3`), e nuvens espalhadas por uma fórmula \"pseudoaleatória\" (`(x*7 + y*3) & 31` vale 0 em poucas células).\n\n### O placar fixo\n\n```c\nfor (x = 0; x < 64; x++) { draw_tile(x, 0, 1, PAL1); draw_tile(x, 1, ' ', PAL1); }\ndraw_text(1, 1, \"CAMERA X:     Y:\", PAL1);\nsplit_set(16);\n```\n\nA linha 0 recebe o tile 1 (bloco sólido, número 1 = preto) e a linha 1 é limpa com espaços. `split_set(16)` diz ao vídeo: **as primeiras 16 linhas de pixels (2 células) não rolam**.\n\n### Mover a câmera\n\n```c\nif (key_down(BTN_RIGHT)) cx += 2;\n...\ncx = cx & 511;            /* o mapa \"dá a volta\" horizontalmente */\ncamera_set(cx, cy);\ndraw_number(11, 1, cx, 3, PAL1);\n```\n\n`camera_set(cx, cy)` escolhe qual pedaço do mundo de 512 × 480 aparece. `cx & 511` mantém `cx` entre 0 e 511: passando da borda direita, o mundo recomeça (o tilemap é \"circular\").\n\n**Experimente:** desenhe seu nome no meio do mundo (coluna 40, linha 45) e vá até lá; mude `split_set(16)` para `split_set(0)` e veja o placar rolar junto.\n\n## 12 — Colisão por retângulos {#c-12}\n\n**O que faz:** você move um quadrado amarelo para pegar 5 moedas; cada moeda pega soma 1 ponto e reaparece em outro lugar.\n\n### Gavetas\n\n```c\nvideo_mode(MODE_TILES | MODE_SPRITES);\npalette_set(0, DARK_GREEN);                        /* fundo da tela */\npalette_set(1, WHITE);                             /* texto (PAL0 de fundo) */\npalette_set(17, YELLOW); palette_set(18, ORANGE);  /* sprite PAL0: o jogador */\npalette_set(21, AMBER);  palette_set(22, WHITE);   /* sprite PAL1: as moedas */\n```\n\nO jogador (desenho 1) usa `PAL0`; as moedas (desenho 2) usam `PAL1`. Os desenhos usam só os números 1 e 2, por isso as gavetas 19 e 23 não foram configuradas.\n\n### As moedas\n\n```c\nfor (i = 0; i < 5; i++) { mx[i] = 20 + random_range(216); my[i] = 30 + random_range(190); }\n```\n\nDois vetores guardam as posições das 5 moedas. Os limites evitam as bordas e o placar.\n\n### O teste de colisão\n\n```c\nif (collision_check(x, y, 8, 8, mx[i], my[i], 8, 8)) {\n    pontos++;\n    sound_play(CH_PULSE1, NOTE_E5, 12, 6);\n    mx[i] = 20 + random_range(216);\n    my[i] = 30 + random_range(190);\n}\nsprite_set(i + 1, mx[i], my[i], 2, 1);\n```\n\n1. `collision_check(ax, ay, al, aa, bx, by, bl, ba)` recebe **dois retângulos** — (x, y, largura, altura) de cada — e devolve 1 se eles se sobrepõem. Os dois têm 8 × 8 (o tamanho dos sprites).\n2. A conta por trás: os retângulos se tocam se **nenhum** está totalmente à esquerda, à direita, acima ou abaixo do outro (veja `lib/wakatta.c`).\n3. `sprite_set(i + 1, …, 2, 1)`: as moedas ocupam as **vagas 1 a 5**, usam o **desenho 2** e a **subpaleta 1**. O jogador fica na vaga 0 (na frente de todos).\n\n**Experimente:** faça cada moeda valer 10 pontos; acrescente uma moeda \"rara\" com outra subpaleta que vale 50.\n\n## 13 — struct, enum e switch {#c-13}\n\n**O que faz:** simula 3 monstros por 4 turnos; cada monstro tem um **estado** (dormindo, andando, atacando, fugindo) que muda conforme o herói se aproxima. Saída no console.\n\n### Nomes para os estados: `enum`\n\n```c\nenum Estado { DORMINDO, ANDANDO, ATACANDO, FUGINDO };\n```\n\nCria constantes: `DORMINDO` = 0, `ANDANDO` = 1, `ATACANDO` = 2, `FUGINDO` = 3. O código fica legível (`m->estado = ANDANDO` em vez de `m->estado = 1`).\n\n### Agrupar dados: `struct` e `typedef`\n\n```c\nstruct Ponto { int x; int y; };\n\ntypedef struct {\n    char estado;            /* deslocamento 0 */\n    struct Ponto pos;       /* deslocamentos 1..4 */\n    char vida;              /* deslocamento 5 */\n    char nome;              /* deslocamento 6: uma letra */\n} Monstro;\n```\n\nUma `struct` junta várias variáveis num \"pacote\". `typedef` dá o nome `Monstro` ao pacote. Os comentários mostram onde cada campo fica, em bytes, a partir do início: 1 + 4 + 1 + 1 = **7 bytes** por monstro.\n\n### Um vetor de structs com valores iniciais\n\n```c\nMonstro bando[3] = {\n    { DORMINDO, {10, 0}, 3, 'A' },\n    ...\n};\n```\n\n### Máquina de estados com `switch`\n\n```c\nvoid atualizar(Monstro *m, int heroi) {\n    switch (m->estado) {\n        case DORMINDO:\n            if (m->pos.x - heroi < 30) m->estado = ANDANDO;   /* acordou */\n            break;\n        ...\n    }\n}\n```\n\n1. A função recebe um **ponteiro** (`Monstro *m`): altera o monstro original. `m->estado` é \"o campo `estado` do monstro para onde `m` aponta\"; `m->pos.x` entra na struct de dentro.\n2. `switch` escolhe o bloco de acordo com o valor; `break` sai do `switch`. Sem `break`, a execução \"cai\" no próximo `case`.\n3. No `main`, `atualizar(&bando[i], heroi)` passa o **endereço** (`&`) de cada monstro.\n\n**Observe na IDE:** aba **Memória**, `$0300`: os 3 monstros ocupam 21 bytes seguidos; execute com **Passo C** e veja os campos mudarem.\n\n**Experimente:** acrescente um estado `CURANDO` que devolve 1 de vida por turno. É exatamente assim que os inimigos dos jogos decidem o que fazer.\n"},{"caminho":"docs/26-jogos-passo-a-passo.md","titulo":"26. Os jogos, passo a passo","texto":"# 26. Os jogos, passo a passo\n\nO [capítulo 18](18-jogos-explicados.md) resume a ideia de cada jogo. Este capítulo vai **ao código em C**, no detalhe: para cada jogo, um **mapa de recursos** (quais gavetas da paleta, quais desenhos e quais vagas de sprite são usados para quê), a **estrutura** das funções e os **trechos-chave** explicados linha a linha.\n\nNa IDE, no modo **Jogos**, o botão **📖 Explicação** abre a seção do jogo aberto. Se paleta, tiles e sprites ainda são novidade, leia antes o [capítulo 24](24-sprites-tiles-e-paletas.md) — em especial a tabela das 32 gavetas:\n\n| Subpaleta | Fundo (tiles, texto): gavetas dos números 1, 2, 3 | Sprites: gavetas dos números 1, 2, 3 |\n|---|---|---|\n| `PAL0` | 1, 2, 3 | 17, 18, 19 |\n| `PAL1` | 5, 6, 7 | 21, 22, 23 |\n| `PAL2` | 9, 10, 11 | 25, 26, 27 |\n| `PAL3` | 13, 14, 15 | 29, 30, 31 |\n\nA gaveta 0 é a cor de fundo da tela. O texto usa sempre o **número 1** da subpaleta.\n\n## Anatomia comum a todos os jogos\n\nOs nove jogos seguem o mesmo esqueleto. Entendê-lo uma vez ajuda a ler todos:\n\n```c\nint main() {\n    graficos();                     /* 1) paleta e desenhos: UMA vez */\n    while (1) {                     /* 2) o console nunca desliga */\n        /* 3) tela de título: espera START */\n        while (!key_pressed(BTN_START)) wait_vblank();\n        /* 4) uma partida: jogar() devolve como terminou */\n        jogar();\n        /* 5) fim de jogo: espera START e volta ao título */\n    }\n    return 0;\n}\n```\n\n- **`graficos()`** chama `video_mode`, todos os `palette_set` e todos os `tile_from_text`/`sprite_from_text`. Os desenhos ficam na memória de vídeo durante o jogo inteiro.\n- **Esperar START**: `while (!key_pressed(BTN_START)) wait_vblank();` — \"enquanto START **não** foi apertado, espere mais um quadro\". O `wait_vblank()` dentro do laço é essencial: sem ele o programa ficaria girando sem deixar o quadro terminar.\n- **`jogar()`** contém o **laço de jogo** — ler controles, atualizar, desenhar, `wait_vblank()` — e devolve (com `return`) se o jogador venceu ou perdeu.\n- **Pausa**, presente em quase todos:\n\n```c\nif (key_pressed(BTN_START)) {\n    draw_text(13, 14, \"PAUSA\", PAL0);\n    wait_vblank();                                   /* deixa o quadro passar...         */\n    while (!key_pressed(BTN_START)) wait_vblank();   /* ...e espera um NOVO aperto       */\n    draw_text(13, 14, \"     \", PAL0);                /* apaga escrevendo espaços         */\n}\n```\n\n  O primeiro `wait_vblank()` existe porque `key_pressed` continua verdadeiro durante o quadro em que START foi apertado; sem ele, a pausa terminaria no mesmo instante.\n- **Placar (HUD)**: uma função `hud()` redesenha os números com `draw_number`. Ela só é chamada quando um valor muda — escrever na VRAM custa tempo.\n- **\"Apagar\" um tile** = desenhar o tile espaço (`' '`) por cima. **Esconder um sprite** = `sprite_hide(vaga)`.\n\n## 1. Pong {#jogo-01}\n\n**Como jogar:** ↑/↓ movem a raquete esquerda; START começa e pausa. Quem fizer 7 pontos vence. Se o controle 2 for usado, ele assume a raquete direita.\n\n### Mapa de recursos\n\n| Recurso | Uso |\n|---|---|\n| gaveta 0 = `BLACK` | fundo da tela |\n| gavetas 1, 2 (`PAL0` de fundo) = branco, cinza | textos, placar e a rede |\n| gaveta 17 (`PAL0` de sprite, número 1) = branco | raquetes e bola |\n| tile de fundo 128 | um traço da rede (número 1) |\n| desenho de sprite 1 | pedaço de raquete (8 × 8) |\n| desenho de sprite 2 | bola |\n| vagas 0, 1, 2 | raquete esquerda (3 pedaços empilhados) |\n| vagas 3, 4, 5 | raquete direita |\n| vaga 6 | bola |\n\n### Variáveis globais\n\n`bx, by` (posição da bola), `vx, vy` (velocidade da bola, em pixels por quadro), `p1, p2` (o **topo** de cada raquete), `pontos1, pontos2`, `humano2` (1 se o controle 2 está jogando).\n\n### Estrutura\n\n| Função | O que faz |\n|---|---|\n| `desenhar_raquete(s, x, y)` | posiciona 3 sprites (vagas `s`, `s+1`, `s+2`) um embaixo do outro: uma raquete de 8 × 24 |\n| `placar()` | escreve os dois placares (1 dígito cada) |\n| `sacar(direcao)` | põe a bola no centro e sorteia se ela sobe ou desce |\n| `preparar_graficos()` | paleta, desenhos, limpa tilemap e sprites |\n| `tela_titulo()` | textos, espera START, desenha a rede (coluna 15, linhas 3 a 29) |\n| `jogar()` | o laço de jogo; devolve 1 ou 2 (quem venceu) |\n\n### O laço de jogo, passo a passo\n\n1. **Pausa** (padrão comum).\n2. **Jogador 1**: `if (key_down(BTN_UP) && p1 > 24) p1 -= 3;` — sobe 3 pixels por quadro, sem invadir o placar (y < 24).\n3. **Jogador 2 ou CPU**: `if (PAD2) humano2 = 1;` — `PAD2` é o registrador do controle 2; qualquer botão apertado ativa o modo de 2 jogadores. Senão, a CPU só se move **quando a bola vem em sua direção** (`vx > 0`) e mais devagar (2 pixels) que o jogador: por isso é possível ganhar dela.\n4. **Bola**: `bx += vx; by += vy;` e quica no topo (24) e na base (224), invertendo `vy` e tocando um som curto.\n5. **Rebatida**:\n\n```c\nif (vx < 0 && collision_check(bx, by, 8, 8, 16, p1, 8, ALTURA_RAQ)) {\n    vx = -vx; if (vx < 5) vx++;           /* inverte e acelera um pouco */\n    vy = (by - p1 - 8) / 4;               /* ângulo depende do ponto de contato */\n    if (vy == 0) vy = 1;\n    sound_play(CH_PULSE1, 600, 12, 4);\n}\n```\n\n   A bola (8 × 8) é comparada com o retângulo da raquete esquerda (x = 16, largura 8, altura 24). `vx < 0` garante que só rebate quem vem **na direção** da raquete. O ângulo: `by - p1` é a distância entre a bola e o topo da raquete (−7 a 23); subtraindo 8 e dividindo por 4, a bola sai para cima se bateu na parte de cima e para baixo se bateu embaixo.\n6. **Ponto**: a bola passou de `bx < 0` ou `bx > 248` → soma ponto, toca um som, saca de novo e espera meio segundo (`delay_frames(30)`).\n7. **Desenho**: `desenhar_raquete(0, 16, p1)`, `desenhar_raquete(3, 232, p2)`, `sprite_set(6, bx, by, 2, 0)` e `wait_vblank()`.\n\n### Experimente\n\n- Mude `ALTURA_RAQ` para 16 e use só 2 sprites por raquete.\n- Deixe a CPU mais difícil: velocidade 3 em vez de 2.\n- Dê cores diferentes às raquetes: encha as gavetas 21–23 e use `PAL1` na raquete direita.\n\n## 2. Snake {#jogo-02}\n\n**Como jogar:** as setas mudam a direção; START começa e pausa. Cada fruta faz a cobra crescer e vale 10 pontos.\n\n### Mapa de recursos\n\nEste jogo usa **só tiles** (`video_mode(MODE_TILES)`): a cobra é desenhada no cenário, célula por célula.\n\n| Subpaleta de fundo | Gavetas | Cores (números 1, 2, 3) | Usada por |\n|---|---|---|---|\n| — | 0 | `0x72` (verde-escuro) | fundo da tela |\n| `PAL0` | 1, 2, 3 | branco, amarelo, preto | textos e placar |\n| `PAL1` | 5, 6, 7 | lima, verde (`0x75`), preto | cobra (corpo e cabeça) |\n| `PAL2` | 9, 10, 11 | vermelho, verde, branco | fruta (vermelha, folha verde, brilho branco) |\n| `PAL3` | 13, 14, 15 | marrom, laranja, preto | muro |\n\n| Tile de fundo | Constante | Desenho |\n|---|---|---|\n| `' '` (32) | `T_VAZIO` | espaço (vazio) |\n| 128 | `T_CORPO` | gomo do corpo |\n| 129 | `T_CABECA` | cabeça (olhos com número 3 = preto) |\n| 130 | `T_FRUTA` | fruta |\n| 131 | `T_MURO` | tijolos |\n\n### A ideia principal: a tela é o mapa\n\nPara saber o que há numa célula, o jogo **lê o tile da memória de vídeo**:\n\n```c\nchar tile_em(char col, char lin) {\n    return vram_read(0x2000 + (lin << 6) + col);\n}\n```\n\nO tilemap começa no endereço `$2000` da VRAM e tem 64 colunas por linha: a célula (col, lin) fica em `$2000 + lin × 64 + col`. `lin << 6` é o mesmo que `lin × 64` (deslocar 6 bits = multiplicar por 2⁶), só que mais rápido.\n\n### O corpo: uma fila circular\n\n```c\nchar cx[MAXC];   /* coluna de cada gomo */\nchar cy[MAXC];   /* linha de cada gomo  */\nint cabeca;      /* índice da cabeça    */\nint cauda;       /* índice da cauda     */\n```\n\nA cada passo, a cabeça **avança uma posição** no vetor e a cauda também (a não ser que a cobra tenha comido). Quando um índice chega a `MAXC`, volta a 0 — por isso \"circular\". Assim, mover a cobra custa sempre o mesmo, seja ela de 4 ou de 300 gomos: só a cabeça é desenhada e só a cauda é apagada.\n\n### O laço, passo a passo\n\n1. **Lê o controle em todo quadro**, mas só guarda a *próxima* direção (`ndx`, `ndy`). A condição `dy == 0` impede de voltar para dentro de si mesma (só se vira para cima/baixo quando se está andando na horizontal).\n2. **Direção 255 = −1**: `ndy = 255` e depois `ny = cy[cabeca] + dy`. Como `char` tem 8 bits, 15 + 255 = 270, que \"dá a volta\" e vira 14. É o estouro do exemplo C 02 usado de propósito.\n3. **Velocidade**: `espera` conta quadros; a cobra só anda quando chega a 0, a cada `vel` quadros (começa em 8; diminui a cada 50 pontos).\n4. **Colisão**: `t = tile_em(nx, ny)`. Se for muro ou corpo, `return 0` (fim).\n5. **Andar**: o gomo da cabeça antiga vira corpo; a nova cabeça é desenhada em `(nx, ny)`.\n6. **Comeu?** Se `t == T_FRUTA`, a cauda **não** é apagada (a cobra cresce) e uma nova fruta é sorteada em `nova_fruta()` — que repete o sorteio (`do … while`) até achar uma célula vazia. Se não comeu, apaga a cauda com `T_VAZIO` e avança `cauda`.\n\n### Experimente\n\n- Mude a cor da cobra mexendo só nas gavetas 5 e 6.\n- Faça a cobra começar mais rápida (`vel = 5`).\n- Crie uma fruta dourada (outra subpaleta, `PAL0` por exemplo) que vale 50 pontos.\n\n## 3. Breakout {#jogo-03}\n\n**Como jogar:** ←/→ movem a raquete; A (ou ↑) lança a bola; START pausa. 3 vidas.\n\n### Mapa de recursos\n\n| Subpaleta | Gavetas | Cores | Usada por |\n|---|---|---|---|\n| — | 0 | `0x01` (quase preto) | fundo |\n| `PAL0` fundo | 1, 2, 3 | branco, cinza, cinza-escuro | textos, placar, paredes |\n| `PAL1` fundo | 5, 6, 7 | `0x17`, `0x1B`, `0x13` (vermelhos) | tijolos das linhas 5 e 6 |\n| `PAL2` fundo | 9, 10, 11 | `0x37`, `0x3B`, `0x33` (âmbar) | tijolos das linhas 7 e 8 |\n| `PAL3` fundo | 13, 14, 15 | `0x77`, `0x7B`, `0x73` (verdes) | tijolos das linhas 9 e 10 |\n| `PAL0` sprite | 17, 18, 19 | branco, ciano, azul | bola e raquete |\n\nRepare na regra das cores dos tijolos: **número 1 = cor viva** (`x7`), **número 2 = brilho** (`xB`, mais claro) e **número 3 = sombra** (`x3`, mais escuro). Um único par de desenhos (128 e 129) gera tijolos de 3 cores só trocando a subpaleta.\n\n| Recurso | Uso |\n|---|---|\n| tiles 128 e 129 | metades esquerda e direita de um tijolo (16 × 8) |\n| tile 130 | parede |\n| desenho de sprite 1 | bola |\n| desenhos 2, 3, 4 | raquete: ponta esquerda, meio, ponta direita |\n| vaga 0 | bola |\n| vagas 1 a 4 | raquete (2, 3, 3, 4 lado a lado: 32 pixels) |\n\n### Montar a fase\n\n```c\nfor (l = 5; l < 11; l++) {\n    pal = 1 + (l - 5) / 2;                 /* linhas 5,6 → 1; 7,8 → 2; 9,10 → 3 */\n    for (c = 1; c < 31; c = c + 2) {       /* de 2 em 2 colunas: cada tijolo tem 2 tiles */\n        if (fase > 1 && ((c + l) & 3) == 0) continue;   /* fase 2+: buracos */\n        draw_tile(c, l, T_TIJ_E, pal);\n        draw_tile(c + 1, l, T_TIJ_D, pal);\n        restantes++;\n    }\n}\n```\n\nAqui a subpaleta é **calculada**: a variável `pal` vale 1, 2 ou 3 conforme a linha. Isso mostra que `PAL1` etc. são apenas números.\n\n### Bateu num tijolo? Pixel → célula\n\n```c\nchar acertou(int px, int py) {\n    c = px >> 3; l = py >> 3;                        /* pixel → célula (÷ 8) */\n    t = vram_read(0x2000 + (l << 6) + c);            /* que tile está lá? */\n    if (t == T_TIJ_D) { c--; t = T_TIJ_E; }          /* metade direita → volta à esquerda */\n    if (t != T_TIJ_E) return 0;                      /* não é tijolo */\n    draw_tile(c, l, ' ', PAL0);                      /* apaga as duas metades */\n    draw_tile(c + 1, l, ' ', PAL0);\n    restantes--;\n    pontos += 10 * (11 - l);                         /* tijolos mais altos valem mais */\n    ...\n}\n```\n\n### Mover um eixo de cada vez\n\nO laço move a bola primeiro na horizontal (`bx += vx`) e testa colisão; depois na vertical (`by += vy`) e testa de novo. Assim o jogo **sabe de que lado bateu**: se a colisão aconteceu no movimento horizontal, inverte `vx`; no vertical, inverte `vy`. O ponto testado é a borda da bola na direção do movimento (`bx + 6` indo para a direita, `bx + 1` indo para a esquerda).\n\n### A raquete escolhe o ângulo\n\n`cx = bx + 3 - rx` é onde o centro da bola tocou a raquete (0 a 32). Quatro faixas de 8 pixels dão `vx` = −3, −2, 2 ou 3: bater na ponta manda a bola mais inclinada.\n\n### Experimente\n\n- Troque as cores dos tijolos só pelas gavetas 5–15.\n- Faça a raquete mais larga (mais uma vaga com o desenho 3).\n- Crie uma fase 3 com outro padrão de buracos.\n\n## 4. Invasores {#jogo-04}\n\n**Como jogar:** ←/→ movem; A atira; START pausa. Destrua as 40 naves antes que cheguem ao chão.\n\n### Mapa de recursos\n\n| Subpaleta | Gavetas | Cores | Usada por |\n|---|---|---|---|\n| — | 0 | preto | fundo |\n| `PAL0` fundo | 1, 2, 3 | branco, amarelo, cinza | placar, textos, explosão |\n| `PAL1` fundo | 5, 6, 7 | magentas | naves tipo A (10 pontos) |\n| `PAL2` fundo | 9, 10, 11 | verde-águas | naves tipo B (20 pontos) |\n| `PAL3` fundo | 13, 14, 15 | limas | naves tipo C (30 pontos) e chão |\n| `PAL0` sprite | 17, 18, 19 | cianos | nave do jogador |\n| `PAL1` sprite | 21, 22, 23 | vermelho, amarelo, branco | tiros e disco bônus |\n\n| Recurso | Uso |\n|---|---|\n| tiles 128–129, 130–131, 132–133 | naves A, B e C (cada uma = 2 tiles, 16 × 8) |\n| tile 134, 135 | chão, explosão |\n| desenhos de sprite 1, 2 | jogador (metades esquerda e direita) |\n| desenho 3, 4 | tiro do jogador, tiro inimigo |\n| desenhos 5, 6 | disco bônus |\n| vagas 0, 1 | jogador · vaga 2: tiro · vagas 4–6: tiros inimigos · vagas 7, 8: disco |\n\n### A grande ideia: as naves estão no **cenário**, não em sprites\n\n40 naves × 2 sprites = 80 sprites — mais do que as 64 vagas, e muito mais que 16 por linha. A solução: desenhar a formação no **tilemap** e mover **o cenário inteiro** com a rolagem de hardware:\n\n```c\nscroll_set((512 - ox) & 511, 0);\n```\n\n`ox` é quanto a formação andou para a direita (−24 a 24). Mover a \"câmera\" para a **esquerda** faz o cenário parecer ir para a **direita**: por isso `512 - ox`. Duas escritas em registradores movem 40 naves!\n\nO placar não pode rolar junto: `split_set(8)` deixa a primeira linha de células (8 pixels) parada. O chão também rola, mas como é um padrão repetido, ninguém percebe.\n\n### A cor de cada nave vem da linha\n\n```c\nvoid desenhar_nave(char c, char l, char linha_mapa) {\n    t = tipo_da_linha(l);      /* fileira 0 → tipo 2; fileiras 1-2 → tipo 1; 3-4 → tipo 0 */\n    draw_tile(COL0 + c * 3,     linha_mapa, T_NAVE + t * 2,     t + 1);\n    draw_tile(COL0 + c * 3 + 1, linha_mapa, T_NAVE + t * 2 + 1, t + 1);\n}\n```\n\nO tipo escolhe **o desenho** (`T_NAVE + t * 2`, ou seja, 128, 130 ou 132) **e a subpaleta** (`t + 1`, ou seja, `PAL1`, `PAL2` ou `PAL3`). Cada nave ocupa 3 colunas (2 de desenho + 1 de espaço).\n\n### Converter o tiro em \"qual nave\"\n\nO tiro é um sprite (coordenadas de **tela**), mas as naves estão no **mapa**, que está deslocado `ox` pixels:\n\n```c\nwx = sx - ox;                                  /* tela → mapa */\ncol = wx >> 3; lin = sy >> 3;                  /* pixel → célula */\nif (((lin - topo) & 1) != 0) return 0;         /* linha vazia entre fileiras */\nc = (col - COL0) / 3;                          /* qual coluna de naves */\nif ((col - COL0) % 3 == 2 || c >= COLS) return 0;   /* espaço entre naves */\nl = (lin - topo) >> 1;                         /* qual fileira */\n```\n\nO vetor `vivo[l * COLS + c]` diz se a nave ainda existe (um vetor 1D usado como tabela 2D: linha × largura + coluna).\n\n### Descer a formação\n\nQuando `ox` passa de ±24, a direção inverte e `descer()` redesenha cada nave **uma célula abaixo** e apaga a de cima — começando pela fileira de baixo para não apagar o que acabou de desenhar. Quanto menos naves restam, menor `ritmo = restam / 5 + 1`, e mais rápida a formação.\n\n### Tiros inimigos: posição 300 = \"livre\"\n\n`ey[i] = 300` (fora da tela) marca um tiro disponível. `inimigo_atira()` procura uma vaga livre, sorteia uma coluna e acha a nave viva **mais baixa** dela.\n\n### Experimente\n\n- Troque as cores das três fileiras mexendo só nas gavetas 5–15.\n- Faça 6 fileiras (`LINS 6`; ajuste o limite de chegada ao chão).\n- Mude `split_set(8)` para `split_set(0)` e veja o placar tremer junto com as naves.\n\n## 5. Labirinto {#jogo-05}\n\n**Como jogar:** as setas movem; pegue a chave e chegue à porta antes de o tempo acabar. Cada fase tem um labirinto novo.\n\n### Mapa de recursos\n\n| Subpaleta | Gavetas | Cores | Usada por |\n|---|---|---|---|\n| — | 0 | `0x02` (cinza muito escuro) | fundo |\n| `PAL0` fundo | 1, 2, 3 | anis (`0xC5`, `0xC9`, `0xC2`) | parede |\n| `PAL1` fundo | 5, 6, 7 | cinzas escuros | chão |\n| `PAL2` fundo | 9, 10, 11 | amarelo, âmbar, branco | chave **e todos os textos** (número 1 = amarelo) |\n| `PAL3` fundo | 13, 14, 15 | branco, amarelo, vermelho | porta |\n| `PAL0` sprite | 17, 18, 19 | `0x2B`, `0xF7`, preto | jogador (pele, roupa, olhos) |\n\nTiles de fundo: 128 parede, 129 chão, 130 chave, 131 porta. Sprite: desenho 1 na vaga 0. Note que os textos usam `PAL2`: amarelos, pois as letras usam o número 1 → gaveta 9.\n\n### O mapa: células e paredes\n\nO labirinto tem 15 × 13 **células**. Entre duas células vizinhas há uma **parede**. No mapa de tiles (31 × 27), a célula (x, y) fica no tile (2x + 1, 2y + 1) e as posições pares são paredes:\n\n    tile:  0 1 2 3 4 5 6\n       0   # # # # # # #\n       1   # C # C # C #      C = célula (sempre aberta no fim)\n       2   # # # # # # #      # = parede (aberta se o algoritmo passar por ali)\n       3   # C # C # C #\n\n`mapa[]` guarda 1 (parede) ou 0 (livre) para cada tile, num vetor 1D: `mapa[linha * MW + coluna]`.\n\n### Gerar: busca em profundidade com pilha\n\n```c\nwhile (topo >= 0) {\n    c = pilha[topo];                     /* célula atual = topo da pilha */\n    x = c % CW; y = c / CW;              /* número da célula → (x, y) */\n    nv = 0;                              /* lista os vizinhos ainda fechados */\n    if (x > 0 && mapa[(2 * y + 1) * MW + 2 * x - 1]) viz[nv++] = c - 1;\n    ...\n    if (nv == 0) { topo--; continue; }   /* beco sem saída: volta (desempilha) */\n    escolha = viz[random_range(nv)];     /* sorteia um vizinho */\n    /* abre a parede entre as duas células e a nova célula */\n    ...\n    topo++;\n    pilha[topo] = escolha;               /* avança (empilha) */\n}\n```\n\n1. Começa com **tudo parede** e a célula 0 aberta.\n2. Da célula no topo da pilha, procura vizinhos ainda não visitados. A verificação olha a célula vizinha no mapa: se ainda é parede (1), ninguém passou por lá.\n3. Sorteia um, **abre a parede do meio** e a célula, e empilha.\n4. Se não há vizinhos, desempilha (volta pelo caminho). Quando a pilha esvazia, todas as células foram visitadas: o labirinto tem exatamente um caminho entre quaisquer duas células.\n\n### Movimento de célula em célula, suave\n\nO jogador tem duas posições: `px, py` (em **células**, o destino) e `sx, sy` (em **pixels**, onde o sprite está). Só aceita um novo comando quando o sprite chegou ao destino (`sx == alvo_x && sy == alvo_y`); enquanto isso, anda 2 pixels por quadro em direção a ele. Resultado: movimento \"preso à grade\", mas sem saltos.\n\n### Experimente\n\n- Mude as cores das paredes (gavetas 1–3) a cada fase: `palette_set(1, 0x15 + fase * 16)`.\n- Dê mais tempo por fase.\n- Mostre o tempo em segundos com 3 dígitos.\n\n## 6. Shooter vertical {#jogo-06}\n\n**Como jogar:** setas movem; A atira (segurado = rajada); START pausa. Cápsulas dão tiro duplo.\n\n### Mapa de recursos\n\n| Subpaleta | Gavetas | Cores | Usada por |\n|---|---|---|---|\n| — | 0 | `0xB0` (azul quase preto) | espaço |\n| `PAL0` fundo | 1, 2, 3 | branco, azuis | estrelas e placar |\n| `PAL0` sprite | 17, 18, 19 | branco, ciano, laranja | nave do jogador |\n| `PAL1` sprite | 21, 22, 23 | amarelo, branco, laranja | tiros e cápsula |\n| `PAL2` sprite | 25, 26, 27 | magentas e lima | inimigo tipo 0 |\n| `PAL3` sprite | 29, 30, 31 | âmbar e vermelho | inimigo tipo 1 |\n\n| Recurso | Uso |\n|---|---|\n| tiles 128, 129, 130 | três tipos de estrela (usam os números 1, 2 e 3) |\n| desenhos de sprite 1, 2 | nave (metades) |\n| desenho 3 | tiro · desenhos 4 e 5: inimigos dos tipos 0 e 1 · desenho 6: cápsula |\n| vagas 0, 1 | nave · vagas 2 a 7: tiros · vagas 10 a 17: inimigos · vaga 20: cápsula |\n\n### Céu infinito com 2 linhas de código\n\nO céu foi desenhado uma vez (260 estrelas sorteadas). Para rolar:\n\n```c\nrolagem--; if (rolagem < 0) rolagem = 479;\nscroll_set(0, rolagem);\n```\n\nO tilemap tem 480 linhas de pixels e \"dá a volta\": diminuindo `rolagem`, o céu desce sem fim. `split_set(8)` mantém o placar parado.\n\n### Pools de objetos\n\nTiros e inimigos não são criados nem destruídos: existem **vetores de tamanho fixo** e uma marca de \"livre\":\n\n```c\nfor (i = 0; i < MAX_TIROS; i++) {\n    if (ty[i] >= 0) { ty[i] -= 6; if (ty[i] < 8) ty[i] = -1; }   /* anda; saiu: livre */\n    sprite_set(2 + i, tx[i], ty[i], 3, 1);                        /* ty = -1 esconde */\n}\n```\n\n`ty[i] < 0` significa \"tiro livre\". Repare no truque: `sprite_set` com `y` negativo **esconde** o sprite, então nem é preciso um `if`. `atirar()` procura posições livres (1, ou 2 com tiro duplo). `recarga` espaça os disparos: com A segurado, sai um tiro a cada 8 quadros.\n\n### Zigue-zague por tabela\n\n```c\nconst char SENO[32] = {16, 19, 22, 25, 27, 29, 31, 32, 32, ...};\nix[i] = ibase[i] + SENO[(ifase[i] >> 1) & 31] - 16;\n```\n\nCalcular seno seria caro numa CPU de 8 bits; uma **tabela** com 32 valores pré-calculados (de 0 a 32) resolve. `ifase` avança a cada quadro; `>> 1` deixa o movimento duas vezes mais lento; `& 31` faz o índice voltar a 0 depois de 31. Subtraindo 16, o deslocamento vai de −16 a +16.\n\n### A cor do inimigo vem do tipo\n\n`sprite_set(10 + i, ix[i], iy[i], 4 + itipo[i], 2 + itipo[i]);` — o tipo (0 ou 1) escolhe o **desenho** (4 ou 5) **e a subpaleta** (`PAL2` ou `PAL3`).\n\n### Piscar enquanto invencível\n\n`if (invencivel & 4)` é verdadeiro 4 quadros sim, 4 não (o bit 2 do contador liga e desliga enquanto ele diminui): a nave pisca.\n\n### Experimente\n\n- Mude as cores dos inimigos só pelas gavetas 25–31.\n- Faça o céu rolar mais rápido (`rolagem -= 2`).\n- Aumente `MAX_INIM` para 10 (as vagas 10 a 19 existem).\n\n## 7. Nave na caverna {#jogo-07}\n\n**Como jogar:** segure A (ou ↑) para subir; solte para cair. Pegue cristais e não encoste nas paredes. START começa e pausa.\n\n### Mapa de recursos\n\n| Subpaleta | Gavetas | Cores | Usada por |\n|---|---|---|---|\n| — | 0 | `0x01` | fundo da caverna |\n| `PAL0` fundo | 1, 2, 3 | laranjas escuros (`0x24`, `0x27`, `0x21`) | rocha e bordas |\n| `PAL1` fundo | 5, 6, 7 | branco, amarelo, cinza | placar e textos |\n| `PAL2` fundo | 9, 10, 11 | azul-céus | cristal |\n| `PAL0` sprite | 17, 18, 19 | branco, anil, laranja | nave e chama |\n\nTiles: 128 rocha, 129 borda do teto, 130 borda do chão, 131 cristal. Sprites: desenhos 1 e 2 = nave (vagas 0 e 1), desenho 3 = chama do motor (vaga 2).\n\n### Caverna infinita: o tilemap como buffer circular\n\nO tilemap tem só 64 colunas (512 pixels). A câmera anda sem parar; a cada 8 pixels percorridos, **uma coluna nova é gerada** na coluna do tilemap que acabou de sair pela esquerda:\n\n```c\ncamera += vel;\nif ((camera & 7) < vel) {                        /* cruzou uma fronteira de 8 pixels */\n    gerar_coluna(proxima_col);\n    proxima_col = (proxima_col + 1) & 63;        /* 0, 1, ..., 63, 0, 1, ... */\n    ...\n}\nscroll_set(camera & 511, 0);\n```\n\n`gerar_coluna(c)` faz um **passeio aleatório** do teto (sobe, desce ou fica) e preenche a coluna: rocha acima do teto, borda, vazio, borda, rocha abaixo do chão. Às vezes coloca um cristal no meio.\n\n### Física em subpixels\n\n```c\nif (key_down(BTN_A) || key_down(BTN_UP)) vy -= 3;   /* motor */\nelse vy += 2;                                        /* gravidade */\ny16 += vy;\nsy = y16 >> 4;                                       /* posição em pixels */\n```\n\nA posição é guardada **multiplicada por 16** (`y16`). Assim a velocidade pode ter \"frações de pixel\": `vy = 3` significa 3/16 de pixel por quadro. `>> 4` divide por 16 para desenhar. É o truque usado em todos os jogos com gravidade.\n\n### Colisão lendo o cenário\n\n```c\nchar tile_na_tela(int sx, int sy) {\n    wx = (sx + camera) & 511;                     /* tela → mundo */\n    return vram_read(0x2000 + ((sy >> 3) << 6) + (wx >> 3));\n}\n```\n\nTesta 3 pontos da nave: a ponta (cristal ou parede) e dois pontos de trás. Pegar um cristal apaga o tile dele.\n\n### Experimente\n\n- Mude a cor da rocha a cada 100 de distância (gavetas 1–3).\n- Gravidade mais forte (`vy += 3`).\n- Comece com a caverna mais estreita (`largura = 14`).\n\n## 8. Plataforma {#jogo-08}\n\n**Como jogar:** ←/→ andam; A pula (segure para pular mais alto); START pausa. Pegue todas as moedas para abrir a porta. Duas fases.\n\n### Mapa de recursos\n\n| Subpaleta | Gavetas | Cores | Usada por |\n|---|---|---|---|\n| — | 0 | `0xA4` (azul-céu escuro) | fundo |\n| `PAL0` fundo | 1, 2, 3 | laranjas/terra | blocos `#` |\n| `PAL1` fundo | 5, 6, 7 | verdes e marrom | plataformas `=` |\n| `PAL2` fundo | 9, 10, 11 | amarelo, amarelo-claro, âmbar | moedas |\n| `PAL3` fundo | 13, 14, 15 | branco, cinza, marrom | placar, textos, espinhos, porta |\n| `PAL0` sprite | 17, 18, 19 | vermelho, pele, azul-escuro | herói (boné/camisa, pele, calça) |\n| `PAL1` sprite | 21, 22, 23 | violetas e preto | besouros |\n\n| Recurso | Uso |\n|---|---|\n| tiles 128–133 | bloco, plataforma, moeda, porta aberta, espinho, porta fechada |\n| desenhos de sprite 1, 2, 3 | herói: cabeça, corpo parado, corpo andando (8 × 16 = 2 sprites) |\n| desenhos 4, 5 | besouro, dois quadros de animação |\n| vagas 0, 1 | herói (cabeça e corpo) · vagas 2 a 5: besouros |\n\n### A fase é um texto\n\n```c\nconst char FASE1[] =\n    \"################################\"\n    \"#..............................#\"\n    ...\n```\n\nCada caractere é uma célula: `#` bloco, `=` plataforma, `o` moeda, `D` porta, `^` espinho, `P` início do herói, `B` besouro. **Desenhar uma fase nova é editar texto.** `carregar_fase()` percorre o texto, copia para `mapa[]` (na RAM, porque moedas somem) e desenha o tile e a subpaleta de cada letra. `P` e `B` não viram tiles: guardam posições iniciais.\n\n### Sólido ou não?\n\n```c\nchar solido(int x, int y) {               /* (x, y) em pixels da tela */\n    if (x < 0 || x > 255) return 1;        /* bordas da tela: parede */\n    y = (y >> 3) - OY;                     /* pixel → linha do mapa (o mapa começa na linha 3) */\n    ...\n    t = mapa[y * L + (x >> 3)];\n    return t == '#' || t == '=';\n}\n```\n\nO jogo consulta o **vetor `mapa`** (não a VRAM): é mais rápido e não depende do desenho.\n\n### Andar: testar os cantos\n\nAntes de mover para `nx`, o jogo testa 6 pontos da caixa do herói (8 × 16): os cantos de cima, do meio e de baixo, dos dois lados. Só anda se nenhum estiver em algo sólido.\n\n### Pular e cair\n\n```c\nif (key_pressed(BTN_A) && no_chao) pvy = PULO;      /* -58: impulso para cima */\nif (!key_down(BTN_A) && pvy < -20) pvy = -20;       /* soltou cedo: corta a subida */\npvy += GRAVIDADE; if (pvy > 64) pvy = 64;           /* gravidade e velocidade máxima */\npy16 += pvy;                                        /* posição × 16 (subpixels) */\n```\n\nAo cair sobre algo sólido, a posição é **alinhada ao topo da célula**: `py = ((py + 16) & 0xFFF8) - 16`. O `& 0xFFF8` zera os 3 últimos bits, arredondando para baixo até um múltiplo de 8 (o início de uma célula).\n\n### O herói olha para os lados\n\n`olhando` vale `FLIP_H` ou 0, e vai direto no atributo: `sprite_set(0, px, py, 1, olhando)`. Como o herói tem só 8 de largura, basta espelhar (não há metades para trocar). O corpo alterna entre os desenhos 2 e 3 enquanto anda: `(passo & 8) ? 3 : 2`.\n\n### Besouros: subpaleta + espelho no mesmo atributo\n\n```c\nsprite_set(2 + i, bx[i], by[i], 4 + ((timer() >> 3) & 1), (bdir[i] ? 0 : FLIP_H) | 1);\n```\n\n- desenho: 4 ou 5, trocando a cada 8 quadros (animação);\n- atributo: `| 1` = subpaleta de sprite 1 (gavetas 21–23) **combinada** com `FLIP_H` quando anda para a esquerda.\n\nO besouro vira se houver parede à frente **ou se o chão acabar** (`!solido(…, by[i] + 8)`). Encostar nele mata; cair sobre ele (`pvy > 0` e herói acima) o derrota.\n\n### Experimente\n\n- Desenhe uma terceira fase (copie `FASE2`, edite e ajuste `carregar_fase`).\n- Pulo mais alto (`PULO -70`) ou gravidade de Lua (`GRAVIDADE 1`).\n- Besouros vermelhos: só as gavetas 21–23.\n\n## 9. JOSÉ BROS {#jogo-09}\n\n**Como jogar:** ←/→ andam; B (Z) segurado corre; A pula (segure para ir mais alto); START pausa. Chegue ao mastro.\n\nO arquivo `games/09-jose-bros.c` é **gerado** a partir de `tools/jose-bros/modelo.c` (veja o [capítulo 19](19-jose-bros.md)). Para estudar, leia o `.c` pela IDE; para alterar permanentemente, edite o modelo.\n\n### Mapa de recursos\n\n| Subpaleta | Gavetas | Cores | Usada por |\n|---|---|---|---|\n| — | 0 | `SKY` | céu |\n| `PAL0` fundo | 1, 2, 3 | laranjas (`0x2A`, `0x26`, `0x22`) | chão e tijolos |\n| `PAL1` fundo | 5, 6, 7 | amarelo, âmbar, marrom | bloco W e moedas |\n| `PAL2` fundo | 9, 10, 11 | verdes | grama, arbusto, mastro |\n| `PAL3` fundo | 13, 14, 15 | branco, azul-claro, cinza | nuvens, placar, textos |\n| `PAL0` sprite | 17, 18, 19 | vermelho, pele, azul | José (faixa, pele, macacão) |\n| `PAL1` sprite | 21, 22, 23 | violeta, branco, preto | Cogumau |\n| `PAL2` sprite | 25, 26, 27 | âmbar e amarelos | moeda que salta do bloco |\n| `PAL3` sprite | 29, 30, 31 | amarelo, branco, verde | bandeira do mastro |\n\nDesenhos de sprite: 1–4 José parado, 5–8 andando, 9–12 pulando, 13–16 Cogumau, 17–20 Cogumau achatado, 21 moeda, 22–23 bandeira. Cada personagem 16 × 16 usa **4 desenhos seguidos** (em cima à esquerda, em cima à direita, embaixo à esquerda, embaixo à direita).\n\n| Vagas | Uso |\n|---|---|\n| 0 a 3 | José (vaga 0 é a de menor número: ele fica na frente de tudo) |\n| 5, 6 | bandeira (só na vitória) |\n| 7 | moeda saltando |\n| 8 a 23 | 4 Cogumaus × 4 vagas (inimigo `i` usa as vagas `8 + i * 4` a `11 + i * 4`) |\n\n### Metatiles: cada letra vira 4 tiles\n\nA fase tem 128 × 14 letras (`NIVEL`). Cada letra é um **metatile** de 16 × 16 = 2 × 2 tiles. A função `meta(mc, r)` desenha o metatile da coluna `mc`, linha `r`:\n\n```c\ncol = (mc << 1) & 63;          /* coluna do tilemap: 2 tiles por metatile, circular */\nlin = 2 + (r << 1);            /* linha: abaixo das 2 linhas do placar */\n...\nelse if (t == 'W') { b = 138; pal = PAL1; }   /* desenhos 138..141, subpaleta 1 */\n...\ndraw_tile(col, lin, b, pal);         draw_tile(col + 1, lin, b + 1, pal);\ndraw_tile(col, lin + 1, b + 2, pal); draw_tile(col + 1, lin + 1, b + 3, pal);\n```\n\nCada letra escolhe **o primeiro desenho** (`b`) e **a subpaleta** (`pal`); os 4 tiles são `b`, `b+1`, `b+2`, `b+3`. O chão `#` com nada acima ganha grama (tiles 132–133 com `PAL2` em cima, 130–131 com `PAL0` embaixo).\n\n### Rolagem com buffer circular\n\nA fase tem 2 048 pixels; o tilemap, 512. `passo_jogo()`:\n\n1. Move a câmera se José passar de 112 pixels da borda esquerda: `cam = px - 112`.\n2. `scroll_set(cam & 511, 0)`.\n3. Se a coluna `prox_col` está para entrar na tela, desenha **metade** dela (7 metatiles) neste quadro e a outra metade no próximo — desenhar 56 tiles de uma vez estouraria o tempo de um quadro.\n\nComo o cenário rola, um texto como \"PAUSA\" precisa ser escrito **onde a câmera está**: a função `texto(col, lin, s)` soma `cam >> 3` à coluna.\n\n### Física (meio pixel na horizontal, 1/16 na vertical)\n\n- `px2` = x × 2. `pvx` acelera 1 por quadro até o limite (3 andando, 6 correndo com B) e o atrito freia no chão.\n- `py16` = y × 16, gravidade 3, pulo −72 (−80 correndo). Soltar A cedo limita a subida a −24.\n- Colisão com o mapa por pontos: dois na frente (`nx + 13` ou `nx + 2`), dois nos pés (`py + 16`), dois na cabeça. Bater a cabeça chama `cabecada()`: bloco W vira U (usado) e solta uma moeda; tijolo B quebra.\n\n### Sprites 16 × 16 e o espelho\n\n```c\nvoid sprite16(char s, int x, int y, char t, char at) {\n    if (at & FLIP_H) {             /* olhando para a esquerda: as metades trocam de lado */\n        sprite_set(s, x + 8, y, t, at);         sprite_set(s + 1, x, y, t + 1, at);\n        sprite_set(s + 2, x + 8, y + 8, t + 2, at); sprite_set(s + 3, x, y + 8, t + 3, at);\n    } else { ... posições normais ... }\n}\n```\n\n`FLIP_H` espelha cada pedaço de 8 × 8, mas não troca as posições: por isso, olhando para a esquerda, o desenho `t` (que era a metade esquerda) vai para `x + 8`. O atributo `at` carrega subpaleta e espelho juntos: os Cogumaus usam `FLIP_H | 1` ou `1` (subpaleta de sprite 1), alternando a cada 8 quadros para parecer que andam.\n\n### Inimigos que nascem com o cenário\n\nAo desenhar uma coluna, `desenhar_meia_coluna` procura a letra `G`: troca por `.` e chama `criar_inimigo` na posição correspondente. Os Cogumaus aparecem logo antes de entrar na tela e somem quando ficam 32 pixels para trás. Pisar em um (`pvy > 0` e José acima) o achata por 30 quadros (desenhos 19 e 20).\n\n### Experimente\n\n- José de outra cor: só as gavetas 17–19.\n- Cogumaus azuis: só as gavetas 21–23.\n- Mude o céu ao chegar perto do mastro (`palette_set(0, …)` quando `cam > 1500`).\n- Edite o mapa em `tools/fase_jose_bros.py` e gere o jogo de novo.\n\n## 10 — CURTO-CIRCUITO\n\nO jogo 3D em primeira pessoa tem um capítulo só para ele, que começa do zero: veja o [29](29-curto-circuito-3d.md#jogo-10).\n"},{"caminho":"docs/27-exemplos-assembly-passo-a-passo.md","titulo":"27. Os exemplos em Assembly, passo a passo","texto":"# 27. Os exemplos em Assembly, passo a passo\n\nEste capítulo acompanha, **um por um e no detalhe**, os 17 exemplos em Assembly da IDE: os exemplos 01 a 05 ficam no modo **Hardware** e os 06 a 17 no modo **Assembly**. O código dos exemplos fica limpo; as explicações longas ficam aqui. Na IDE, o botão **📖 Explicação**, ao lado da caixa de exemplos, abre a seção do exemplo aberto.\n\nComo estudar cada exemplo:\n\n1. Abra o exemplo e clique em **⚙ Compilar** (o programa é montado e carregado, parado em `$8000`).\n2. Avance com **⏭ Passo** (F10) ou **⏯ Passo a passo** (F8) e acompanhe as abas **CPU** e **Memória**: o que mudou em cada instrução fica destacado. Para os exemplos gráficos, use **▶ Executar** (F5).\n3. Leia aqui a seção correspondente e faça os experimentos (\"Experimente\").\n\nA lista completa de instruções está no [capítulo 5](05-referencia-isa.md); a sintaxe do assembler, no [capítulo 7](07-assembly.md). Quem já programou os exemplos em C vai reconhecer aqui, \"por baixo\", o que as funções da biblioteca fazem (há uma ponte C ↔ Assembly em vários exemplos).\n\n## Antes de tudo: como ler uma linha de Assembly\n\n```asm\n@laco:  LDA tabela,X    ; comentário\n```\n\n| Parte | Significado |\n|---|---|\n| `@laco:` | **rótulo**: um nome para este endereço. Com `@` é local (vale até o próximo rótulo sem `@`) |\n| `LDA` | **mnemônico**: a instrução (aqui, \"carregar em A\") |\n| `tabela,X` | **operando**: de onde vem o dado (aqui, do endereço `tabela + X`) |\n| `; …` | comentário, ignorado pelo assembler |\n\nComo escrever números e operandos:\n\n| Escrita | Significado | Exemplo |\n|---|---|---|\n| `#5` | **imediato**: o próprio número 5 | `LDA #5` → A = 5 |\n| `5` ou `$10` (sem `#`) | um **endereço** de memória | `LDA $10` → A = conteúdo do endereço $10 |\n| `$2A` | número em hexadecimal | `$2A` = 42 |\n| `%1010` | número em binário | `%1010` = 10 |\n| `'A'` | código de um caractere | `'A'` = 65 |\n| `#<rotulo` / `#>rotulo` | byte baixo / alto de um endereço de 16 bits | ver exemplo 02 |\n| `NOME = $10` | constante (apelido para um número) | `SOMA = $10` |\n\nA confusão mais comum de quem começa: **`LDA #5` e `LDA 5` são diferentes**. Com `#`, A recebe o número 5; sem `#`, A recebe o **conteúdo** do endereço 5.\n\n### Os registradores e as flags\n\n| Registrador | Tamanho | Para que serve |\n|---|---|---|\n| **A** (acumulador) | 8 bits | onde as contas acontecem (`ADC`, `SBC`, `AND`…) |\n| **X**, **Y** | 8 bits | contadores e índices (`tabela,X`) |\n| **SP** | 8 bits | topo da pilha ($0100 + SP) |\n| **PC** | 16 bits | endereço da próxima instrução |\n| **P** (flags) | 5 bits usados | **N** negativo (bit 7 do resultado), **V** estouro com sinal, **I** interrupções bloqueadas, **Z** resultado zero, **C** vai-um / sem empréstimo |\n\n### As instruções que aparecem nos exemplos\n\n| Grupo | Instruções | O que fazem |\n|---|---|---|\n| carregar / guardar | `LDA LDX LDY` / `STA STX STY` | copiar entre memória e registrador |\n| transferir | `TAX TXA TAY TYA TXS` | copiar entre registradores |\n| contar | `INX DEX INY DEY INC DEC` | somar ou subtrair 1 |\n| aritmética | `ADC SBC` com `CLC` / `SEC` | somar com vai-um / subtrair com empréstimo |\n| comparar | `CMP CPX CPY` | calcula a subtração só para ligar as flags |\n| deslocar | `ASL LSR ROL` | multiplicar / dividir por 2, passar bits pelo carry |\n| lógica | `AND` | manter só alguns bits |\n| desviar | `BEQ BNE BCC BCS` / `JMP` | pular se Z=1, Z=0, C=0, C=1 / pular sempre |\n| sub-rotinas | `JSR RTS` | chamar e voltar |\n| pilha | `PHA PLA` | empilhar e desempilhar A |\n| tempo e fim | `WAI` / `HLT` / `RTI` | esperar o próximo quadro / parar a CPU / voltar de interrupção |\n\n## 01 — Registradores e flags {#asm-01}\n\n**O que faz:** nada visível — é para ser executado com **⏭ Passo**, olhando a aba **CPU** a cada instrução.\n\n| Instrução | Depois dela | Por quê |\n|---|---|---|\n| `LDA #5` | A = $05; Z = 0, N = 0 | 5 não é zero e seu bit 7 é 0 |\n| `LDX #0` | X = $00; **Z = 1** | o valor carregado é zero |\n| `LDY #$80` | Y = $80; **N = 1** | $80 = %10000000: bit 7 ligado (\"negativo\" em complemento de 2) |\n| `TAX` | X = $05 | copia A para X |\n| `INX` | X = $06 | soma 1 |\n| `DEY` | Y = $7F; N = 0 | $80 − 1 = $7F = %01111111 |\n| `CLC` | C = 0 | prepara uma soma sem vai-um anterior |\n| `LDA #$FF` | A = $FF; N = 1 | |\n| `ADC #1` | A = $00; **C = 1, Z = 1** | $FF + 1 = $100 não cabe em 8 bits: sobra $00 e o 9º bit vai para o carry |\n| `LDA #200` | A = $C8 | |\n| `SEC` | C = 1 | antes de subtrair, C = 1 significa \"sem empréstimo\" |\n| `SBC #100` | A = $64 (100); C = 1; **V = 1** | 200 − 100 = 100, sem empréstimo. V liga porque, **com sinal**, 200 é −56, e −56 − 100 = −156 não cabe em −128..127 |\n| `HLT` | a CPU para | |\n\n**Conceitos:** as flags são ligadas **pelo resultado** de cada instrução; os desvios (exemplo 03) decidem olhando para elas. `ADC` sempre soma o carry também — por isso o `CLC` antes; `SBC` sempre subtrai o empréstimo — por isso o `SEC` antes.\n\n**Experimente:** troque `ADC #1` por `ADC #2` (A = $01, C = 1, Z = 0); troque o `CLC` por `SEC` (A termina em $01: `ADC` somou também o carry).\n\n## 02 — Memória e modos de endereçamento {#asm-02}\n\n**O que faz:** grava valores na memória de quatro jeitos diferentes. Abra a aba **Memória** e vá a `$0000` e a `$0300` — os bytes escritos ficam laranja.\n\n```asm\nVALOR   = $10               ; um endereço na página zero\nTABELA  = $0300             ; início da RAM geral\n```\n\nDuas **constantes**: apelidos para endereços. Não geram código.\n\n### Passo a passo\n\n1. `LDA #$2A` / `STA VALOR` — grava $2A (42) no endereço $10. Endereço na **página zero** ($0000–$00FF): a instrução tem só 2 bytes (veja na aba **Listagem**).\n2. `STA TABELA` — o mesmo valor em $0300, com endereço **absoluto** (instrução de 3 bytes: o endereço ocupa 2).\n3. O laço **indexado**:\n\n```asm\n        LDX #0\n@laco:  TXA                 ; A = X\n        STA TABELA+1,X      ; grava em $0301 + X\n        INX\n        CPX #8\n        BNE @laco           ; repete enquanto X ≠ 8\n```\n\n   Grava 0, 1, 2… 7 em $0301 a $0308. `TABELA+1,X` é \"o endereço $0301 **mais** o valor de X\": o mesmo `STA` escreve em lugares diferentes a cada volta. É assim que se percorre um vetor (em C, `tabela[x]`).\n4. `LDY #3` / `LDA TABELA+1,Y` — lê $0304, que vale 3; guarda em $11.\n5. O **ponteiro** (indireto indexado):\n\n```asm\n        LDA #<TABELA        ; byte baixo de $0300 = $00\n        STA $20\n        LDA #>TABELA        ; byte alto = $03\n        STA $21\n        LDY #5\n        LDA ($20),Y         ; lê o endereço guardado em $20/$21, soma Y: $0305\n```\n\n   O endereço $0300 tem 16 bits e não cabe num byte; ele é guardado em **dois bytes da página zero**, o baixo primeiro (*little-endian*). `($20),Y` significa: \"pegue o endereço que está em $20/$21 e some Y\". Resultado: lê $0305 (vale 4) e guarda em $12. É exatamente o que o C faz com `p[5]` quando `p` é um ponteiro.\n\n**Resultado final:** $10 = $2A, $11 = $03, $12 = $04; $0300 = $2A seguido de 00 01 02 … 07.\n\n**Experimente:** mude `LDY #5` para `LDY #7`; troque o ponteiro para apontar para `$0302`.\n\n## 03 — Comparações, flags e desvios {#asm-03}\n\n**O que faz:** compara três números com 50 e imprime `<`, `=` ou `>` no console. Saída: `<=>`.\n\n```asm\n@prox:  LDA valores,X\n        CMP #50             ; compara A com 50 (calcula A − 50 sem guardar)\n        BEQ @igual          ; Z=1 → iguais\n        BCC @menor          ; C=0 → A < 50\n        LDA #'>'            ; se chegou aqui: A > 50\n        JMP @mostra\n```\n\n1. `valores` é um rótulo **nos dados**, no fim do programa: `.BYTE 10, 50, 90` grava três bytes na ROM. `LDA valores,X` lê o X-ésimo.\n2. `CMP #50` faz a conta A − 50 **só para ligar as flags** (A não muda):\n\n| A | A − 50 | Z | C | Desvio tomado |\n|---|---|---|---|---|\n| 10 | negativo (precisou de empréstimo) | 0 | **0** | `BCC @menor` |\n| 50 | zero | **1** | 1 | `BEQ @igual` |\n| 90 | positivo | 0 | 1 | nenhum: segue para `'>'` |\n\n3. Os três caminhos terminam em `@mostra`, que escreve o caractere em `CONSOLE_CHAR` — um endereço de E/S que o console da IDE \"escuta\". `JMP` pula sem condição, para não cair no código do próximo caso.\n4. `INX` / `CPX #3` / `BNE @prox` repete para os 3 valores.\n\n**Regra para decorar:** depois de `CMP`, **C = 1 significa A ≥ valor** e **C = 0 significa A < valor**. Em C, este trecho é um `if / else if / else`.\n\n**Experimente:** acrescente o valor 49 na tabela (e troque `CPX #3` por `CPX #4`).\n\n## 04 — A pilha: PHA, PLA, JSR e RTS {#asm-04}\n\n**O que faz:** empilha dois valores, chama uma sub-rotina que lê a pilha sem desempilhar e depois desempilha. Use **⏭ Passo** e observe **SP** e a área $0100–$01FF na aba **CPU**.\n\n| Instrução | SP depois | Pilha ($01FF para baixo) |\n|---|---|---|\n| `LDX #$FF` / `TXS` | $FF | vazia |\n| `LDA #1` / `PHA` | $FE | 1 |\n| `LDA #2` / `PHA` | $FD | 1, 2 |\n| `JSR dobra` | $FB | 1, 2, retorno (2 bytes) |\n| `RTS` (dentro de `dobra`) | $FD | 1, 2 |\n| `PLA` → `STA $10` | $FE | 1 — A = **2** (o último a entrar sai primeiro) |\n| `PLA` → `STA $11` | $FF | vazia — A = 1 |\n\n1. A pilha **cresce para baixo**: cada `PHA` grava em $0100 + SP e diminui SP.\n2. `JSR dobra` empilha o **endereço de retorno** e pula para `dobra`. `RTS` desempilha esse endereço e volta para a instrução seguinte ao `JSR`.\n3. `LDA 3,S` é um modo de endereçamento da Wakatta8bits: \"o byte 3 posições acima do topo da pilha\". Contando a partir do topo: 1,S e 2,S são o endereço de retorno; **3,S é o 2** que foi empilhado. `ASL A` dobra (desloca 1 bit para a esquerda = × 2) e grava 4 em $12.\n\n**Resultado final:** $10 = 2, $11 = 1, $12 = 4. É exatamente assim que o compilador C passa parâmetros para as funções (capítulo 14).\n\n**Experimente:** empilhe 3 valores e leia o primeiro dentro de `dobra` (qual deslocamento?).\n\n## 05 — E/S mapeada em memória {#asm-05}\n\n**O que faz:** imprime \"Sorteio: \" e um número aleatório. Mostra que **os dispositivos são endereços**: as mesmas instruções `LDA`/`STA` falam com a memória e com o hardware.\n\n1. O laço `@txt` percorre o texto `msg` (um `.ASCIIZ`, que termina com o byte 0) e escreve cada letra em `CONSOLE_CHAR` ($6094). `BEQ @num` sai do laço ao achar o 0 (carregar 0 liga Z).\n2. `LDA RNG` lê $6092: cada leitura devolve um número sorteado pelo hardware.\n3. `STA PRINT_U8` ($6095) imprime o byte **em decimal** — o hardware faz a conversão.\n4. `LDA PPU_STATUS` lê o estado do vídeo — só para você ver, na aba **Barramento**, que esse acesso é atendido pela PPU e não pela RAM.\n\n**Observe na IDE:** aba **Barramento**: cada acesso mostra endereço, leitura/escrita e **qual dispositivo respondeu** (RAM, ROM, Sistema, PPU…).\n\n**Experimente:** imprima dois números sorteados separados por espaço (`LDA #' '` / `STA CONSOLE_CHAR`).\n\n## 06 — Laços: soma de 1 a 100 {#asm-06}\n\n**O que faz:** soma 100 + 99 + … + 1 e imprime **5050**. O resultado não cabe em 8 bits, então é guardado em **2 bytes** ($10 = byte baixo, $11 = byte alto).\n\n```asm\n        LDX #100            ; contador: 100, 99, …, 1\n@laco:  TXA                 ; A = X\n        CLC\n        ADC SOMA            ; byte baixo: A = X + SOMA\n        STA SOMA\n        LDA SOMA+1\n        ADC #0              ; byte alto: soma só o vai-um\n        STA SOMA+1\n        DEX\n        BNE @laco           ; repete até X chegar a 0\n```\n\n1. O laço conta **para baixo** (de 100 a 1): `DEX` liga Z quando X chega a 0, então `BNE` sai sozinho, sem precisar de `CPX`.\n2. **Soma de 16 bits em duas partes:** soma o byte baixo; se passar de 255, o carry fica 1; em seguida `ADC #0` soma esse carry ao byte alto. É como somar à mão \"vai um\" de uma coluna para a outra.\n3. Para imprimir: `STA PRINT_LO` guarda o byte baixo; `STA PRINT_HI` guarda o alto e **dispara** a impressão do número de 16 bits.\n\n**Resultado:** $10 = $BA e $11 = $13, ou seja, $13BA = 5050.\n\n**Experimente:** some de 1 a 200 (o resultado, 20 100, ainda cabe em 16 bits).\n\n## 07 — Sub-rotinas e passagem de parâmetros {#asm-07}\n\n**O que faz:** uma sub-rotina `imprime` escreve qualquer texto; o programa a chama duas vezes, com textos diferentes.\n\n1. **O parâmetro é um ponteiro na página zero.** Antes de cada `JSR imprime`, o programa grava em `PTR` ($20/$21) o endereço do texto:\n\n```asm\n        LDA #<ola           ; byte baixo do endereço do texto\n        STA PTR\n        LDA #>ola           ; byte alto\n        STA PTR+1\n        JSR imprime\n```\n\n2. **A sub-rotina** lê o texto com `LDA (PTR),Y` (Y = 0, 1, 2…) até achar o 0, imprime uma quebra de linha (código 10) e volta com `RTS`.\n3. Os rótulos `@c` e `@fim` são **locais**: outra sub-rotina poderia ter seus próprios `@c` e `@fim` sem conflito.\n\n**Conceito:** em C seria `imprime(ola); imprime(tchau);`. Em Assembly, \"passar um parâmetro\" é combinar um lugar (aqui, $20/$21) onde quem chama deixa o valor e a sub-rotina o lê.\n\n**Experimente:** acrescente um terceiro texto e uma terceira chamada.\n\n## 08 — Multiplicação por somas e deslocamentos {#asm-08}\n\n**O que faz:** calcula 123 × 45 = **5535** sem instrução de multiplicar. A CPU de 8 bits não tem `MUL`: o algoritmo \"deslocar e somar\" é o mesmo da multiplicação feita à mão, só que em binário.\n\n```asm\nmult8:  LDA #0              ; RES = 0\n        STA RES\n        STA RES+1\n        LDX #8              ; 8 bits do multiplicador\n@bit:   ASL RES             ; RES = RES × 2 (16 bits: ASL no baixo...\n        ROL RES+1           ; ...e ROL no alto, que recebe o bit que \"saiu\")\n        ASL B_              ; o bit mais alto de B_ vai para o carry\n        BCC @prox           ; era 0: não soma\n        LDA RES             ; era 1: RES = RES + A_ (16 bits)\n        CLC\n        ADC A_\n        STA RES\n        LDA RES+1\n        ADC #0\n        STA RES+1\n@prox:  DEX\n        BNE @bit\n        RTS\n```\n\nPara cada um dos 8 bits de B_ (do mais alto para o mais baixo): dobra o resultado parcial e, se o bit for 1, soma A_. Exemplo menor, 5 × 3, com 3 = %011 (bits 0, 1, 1, do mais alto ao mais baixo): RES começa em 0 → bit 0: 0 × 2 = 0 → bit 1: 0 × 2 + 5 = 5 → bit 1: 5 × 2 + 5 = **15**.\n\n**Resultado:** $12/$13 = $9F/$15 = 5535. Repare que B_ ($11) termina zerado: os bits \"saíram\" pelo carry.\n\n**Conceito:** é o que o compilador C gera para `a * b`. Por isso multiplicar custa caro (capítulo 16, tabela de custos).\n\n**Experimente:** calcule 255 × 255 (65 025, o maior resultado possível em 16 bits sem sinal).\n\n## 09 — Tabuada no console {#asm-09}\n\n**O que faz:** imprime a tabuada do 7, de \"7 x 1 = 7\" até \"7 x 10 = 70\".\n\n1. Três variáveis na página zero: `N` (7), `I` (de 1 a 10) e `R` (o resultado).\n2. Cada linha imprime N (`STA PRINT_U8`), o texto \" x \" (laço interno `@t1` com `txt_x`), I, \" = \" (três `STA CONSOLE_CHAR`) e R.\n3. **Sem multiplicação:** a cada linha, `R = R + N` — 7, 14, 21… (somas sucessivas).\n4. `INC I` soma 1 **direto na memória**; `CMP #11` / `BNE @linha` repete até I chegar a 11.\n\nSão **laços aninhados**: o laço de fora (`@linha`) contém o de dentro (`@t1`), que usa X e por isso começa com `LDX #0` a cada linha.\n\n**Experimente:** imprima a tabuada do 9; depois faça um laço externo que imprima as tabuadas de 1 a 9 (cuidado: 9 × 10 = 90 ainda cabe num byte).\n\n## 10 — Primeiros pixels (camada bitmap) {#asm-10}\n\n**O que faz:** pinta a tela de azul, desenha uma diagonal colorida e uma linha amarela.\n\n| Registrador | Endereço | Efeito ao escrever |\n|---|---|---|\n| `BMP_FILL` | $6013 | pinta a tela inteira com a cor escrita |\n| `BMP_X`, `BMP_Y` | $6010, $6011 | escolhem o pixel |\n| `BMP_COLOR` | $6012 | pinta o pixel (X, Y) com a cor escrita **e avança X** |\n\n1. `LDA #$B2` / `STA BMP_FILL` — azul-escuro na tela toda ($B2: matiz B = azul, luminosidade 2).\n2. A diagonal: para Y de 0 a 239, `STY BMP_X` e `STY BMP_Y` (X = Y), e a cor é o próprio Y (`TYA` / `STA BMP_COLOR`) — por isso as cores variam ao longo da linha.\n3. A linha horizontal: posiciona em (20, 200) e escreve 216 vezes a cor `$49` (amarelo) em `BMP_COLOR`. Como X avança sozinho, não é preciso atualizar `BMP_X`.\n\n**Ponte com o C:** `draw_pixel(x, y, cor)` é exatamente `BMP_X = x; BMP_Y = y; BMP_COLOR = cor;`, e `draw_rect` usa o avanço automático (veja `lib/wakatta.c`).\n\n**Experimente:** desenhe a outra diagonal (X = 239 − Y); faça um quadrado de 50 × 50.\n\n## 11 — A paleta de 256 cores {#asm-11}\n\n**O que faz:** pinta as 256 cores da paleta mestra em quadrados de 16 × 15 pixels: 16 colunas (luminosidades) por 16 linhas (matizes).\n\nPara cada cor `COR` (0 a 255):\n\n1. **Linha do quadrado:** `COR / 16` (quatro `LSR A`: cada um divide por 2). O resultado é a matiz.\n2. **Y do quadrado = linha × 15.** Sem multiplicação: `×16` (quatro `ASL A`) menos `×1` (`SBC LIN`).\n3. **X do quadrado = (COR mod 16) × 16:** quatro `ASL A` empurram a matiz para fora do byte e deixam a luminosidade × 16.\n4. Dois laços pintam 15 linhas (`@lin`, contador Y) de 16 pixels (`@px`, contador X). `INC BMP_Y` desce uma linha.\n5. `INC COR` / `BNE @cor`: depois de 255, `COR` volta a 0, Z liga e o laço termina — o estouro usado como condição de parada.\n\n**Conceito:** índice da cor = **matiz × 16 + luminosidade**. Com deslocamentos (`LSR`, `ASL`) a CPU separa e junta as duas partes sem dividir nem multiplicar. É a mesma tabela que aparece na aba **Paleta e tiles** (e no [capítulo 24](24-sprites-tiles-e-paletas.md)).\n\n**Experimente:** pinte só a linha de matiz 1 (vermelhos) em quadrados maiores.\n\n## 12 — Tiles, tilemap e texto {#asm-12}\n\n**O que faz:** escreve \"OLA, TILES!\" e uma fileira de tiles desenhados pelo programa. É o que `palette_set`, `draw_text`, `tile_define` e `draw_tile` fazem em C — aqui, feito à mão.\n\nA memória de vídeo (VRAM) **não** está no mapa da CPU: é acessada por três portas.\n\n| Porta | Uso |\n|---|---|\n| `VRAM_ADDR_HI`, `VRAM_ADDR_LO` | escolhem o endereço da VRAM (alto e baixo) |\n| `VRAM_DATA` | lê ou escreve esse endereço **e avança para o seguinte** |\n\n### Passo 1 — desligar o vídeo\n\n`LDA #0` / `STA PPU_MASK`: com todas as camadas desligadas, o aluno não vê a tela sendo montada.\n\n### Passo 2 — a paleta (gavetas 0 a 3)\n\n```asm\n        LDA #$3F            ; endereço $3F00: início da paleta RAM\n        STA VRAM_ADDR_HI\n        LDA #$00\n        STA VRAM_ADDR_LO\n        ...                 ; 4 vezes: LDA cores,X / STA VRAM_DATA\ncores:  .BYTE $00, $0F, $49, $B7\n```\n\nGrava 4 cores seguidas em $3F00–$3F03: gaveta 0 (fundo) = preto, e a subpaleta de fundo 0: número 1 = branco, 2 = amarelo, 3 = azul. Em C seriam quatro `palette_set(0…3, cor)`.\n\n### Passo 3 — o texto no tilemap\n\nO tilemap começa em $2000 e cada linha tem 64 células. Linha 10, coluna 9: $2000 + 10 × 64 + 9 = **$2289**. O laço escreve os códigos das letras em `VRAM_DATA`; como o endereço avança sozinho, elas ficam lado a lado. O número do tile **é** o código ASCII da letra (o tile 79 desenha `O`). A cor é o número 1 da subpaleta 0: branco.\n\n### Passo 4 — um desenho próprio no tile 128\n\nCada tile ocupa 16 bytes; o tile 128 começa em 128 × 16 = $0800. Os 16 bytes de `moldura` são os **dois planos de bits**:\n\n```asm\nmoldura: .BYTE $00, $00, $00, $00, $00, $00, $00, $00   ; plano 0: tudo 0\n         .BYTE $FF, $81, $BD, $A5, $A5, $BD, $81, $FF   ; plano 1\n```\n\nO número de cada pixel é (bit do plano 1) × 2 + (bit do plano 0). Como o plano 0 é todo 0, os pixels valem 0 ou **2** (amarelo): $FF = %11111111 é uma linha cheia; $81 = %10000001, só as pontas; $BD e $A5 formam um quadrado menor dentro. Em C, o mesmo desenho seria um `tile_from_text(128, …)` com `'2'` e `'0'` (veja a seção 11 do capítulo 24).\n\n### Passo 5 — a fileira e ligar o vídeo\n\nEndereço da linha 12, coluna 9 = $2309; escreve 14 vezes o número 128. Por fim, `LDA #$02` / `STA PPU_MASK` liga **só** a camada de tiles.\n\n**Experimente:** mude a gaveta 1 (o segundo byte de `cores`) para `$17`: o texto fica vermelho; mude o plano 0 de `moldura` para `$FF` em todas as linhas e veja os números 1 e 3 aparecerem.\n\n## 13 — Sprite controlado pelo teclado {#asm-13}\n\n**O que faz:** uma bola amarela anda pela tela com as setas. É o `sprite_set` + `wait_vblank` do C, por dentro.\n\n### Preparação\n\n1. **Paleta de sprite 0** em $3F10–$3F13 (`cores: .BYTE $00, $49, $17, $0F`): número 1 = amarelo, 2 = vermelho, 3 = branco. O primeiro byte não é usado (número 0 = transparente). São as gavetas 16–19 do capítulo 24.\n2. **Desenho do sprite 1:** a tabela de sprites começa em $1000; o tile 1 fica em $1000 + 16 = **$1010** (por isso o mesmo `#$10` vai para HI e LO). Os 16 bytes de `bola`: o plano 0 é um círculo; o plano 1 só no meio — onde os dois bits valem 1, o número é 3 (um brilho branco).\n3. **Esconder os 64 sprites:** escreve $FF nos 256 bytes de $0200 a $02FF (Y = 255 está fora da tela). Essa região da RAM é a **cópia da OAM** que o programa monta antes de enviar ao vídeo.\n\n### O laço do jogo\n\n```asm\nlaco:   WAI                 ; dorme até o VBlank (1/60 s)\n        LDA PAD1            ; um bit por botão\n        LSR A               ; bit 0 (direita) vai para o carry\n        BCC @e              ; não apertado: pula\n        INC PX\n@e:     LSR A               ; agora o bit 1 (esquerda)\n        ...\n```\n\n1. `WAI` faz a CPU dormir até o início do próximo quadro: o laço roda 60 vezes por segundo.\n2. `PAD1` tem um bit por botão (bit 0 direita, 1 esquerda, 2 baixo, 3 cima…). Cada `LSR A` empurra o próximo bit para o carry, e `BCC` testa se ele era 0. Em C: `if (key_down(BTN_RIGHT)) x++;`.\n3. Os 4 bytes do sprite 0 na cópia da OAM: **$0200 = Y**, **$0201 = tile** (1), **$0202 = atributo** (0: subpaleta 0, sem espelho), **$0203 = X**. Em C: `sprite_set(0, x, y, 1, 0)`.\n4. `LDA #2` / `STA OAM_DMA` copia a página $02xx (256 bytes) para a OAM de uma vez (512 ciclos) — é o que `wait_vblank()` faz no C.\n\nNão há limites de tela: como PX e PY têm 8 bits, a bola sai por um lado e volta pelo outro (Y entre 240 e 255 a esconde).\n\n**Experimente:** mude o atributo para `#$40` (espelho horizontal) ou `#$01` (subpaleta 1, gavetas $3F15–$3F17); acrescente limites com `CMP`.\n\n## 14 — Interrupção NMI no VBlank {#asm-14}\n\n**O que faz:** a cor da tela muda a cada meio segundo e um `*` é impresso no console — mas o programa principal é um laço **vazio**. Todo o trabalho acontece numa **interrupção**.\n\n1. `LDA #$80` / `STA PPU_CTRL` liga o bit 7: a PPU passa a **interromper** a CPU no início de cada VBlank (60 vezes por segundo).\n2. `principal: JMP principal` — a CPU fica girando sem fazer nada.\n3. A cada interrupção, a CPU **para o que está fazendo**, empilha PC e flags e pula para o endereço guardado no **vetor NMI** ($FFFA):\n\n```asm\n        .ORG $FFFA          ; vetores: NMI, RESET, IRQ\n        .WORD nmi, inicio, 0\n```\n\n4. A rotina `nmi`:\n   - `PHA` salva A (a interrupção pode chegar no meio de qualquer conta do programa principal; quem a trata não pode estragar os registradores);\n   - conta até 30 em `CONT`; ao chegar, zera e soma $10 a `COR` (próxima matiz, mesma luminosidade 4) e pinta a tela com `BMP_FILL`;\n   - `PLA` restaura A e **`RTI`** volta exatamente ao ponto interrompido (desempilhando flags e PC).\n\n**Conceito:** a diferença entre **esperar** (`WAI`, exemplo 13) e **ser interrompido** (NMI). Os jogos da Wakatta8bits usam `WAI`, que é mais simples; a NMI é o mecanismo dos consoles reais.\n\n**Experimente:** troque 30 por 60 (a cor muda a cada segundo); tire o `PHA`/`PLA` — aqui não faz diferença porque o principal não usa A, mas explique por que num programa real faria.\n\n## 15 — Som: tocando uma escala {#asm-15}\n\n**O que faz:** toca a escala de dó maior no canal Pulse 1. Ligue o botão **Som** da IDE.\n\nOs registradores do canal Pulse 1:\n\n| Constante | Endereço | Uso |\n|---|---|---|\n| `P1_CTRL` | $6040 | bits 7–6: ciclo de trabalho (timbre) · bits 3–0: volume |\n| `P1_FLO`, `P1_FHI` | $6041, $6042 | frequência **em Hz**, 16 bits |\n| `P1_LEN` | $6043 | duração em quadros |\n| `P1_TRIG` | $6046 | escrever aqui **inicia** a nota |\n\n1. `LDA #$8C` / `STA P1_CTRL`: $8C = %10001100 → bits 7–6 = `10` (onda quadrada 50 %), volume = %1100 = 12.\n2. `notas: .WORD 262, 294, …` — cada frequência ocupa 2 bytes (byte baixo primeiro). Por isso o índice X anda **de 2 em 2** (`INX` / `INX`) e o laço termina em 16 (8 notas × 2 bytes).\n3. Para cada nota: grava a frequência, a duração (14 quadros) e dispara (`P1_TRIG`).\n4. `@esp`: espera 16 quadros com `WAI` antes da próxima nota (2 quadros de silêncio entre elas).\n\n**Ponte com o C:** `sound_play(CH_PULSE1, 262, 12, 14)` escreve exatamente nesses registradores (veja `lib/wakatta.c`).\n\n**Experimente:** toque a escala descendo; mude o timbre para `$4C` (25 %) ou `$CC` (75 %).\n\n## 16 — Rolagem (scroll) do fundo {#asm-16}\n\n**O que faz:** escreve \"WAKATTA\" várias vezes numa linha e faz a tela rolar sozinha.\n\n1. **Paleta:** gaveta 0 = $A9 (azul-claro), gaveta 1 = $0F (branco, a cor das letras).\n2. **Texto em várias colunas:** para Y = 0, 10, 20… 50, escreve o texto a partir da coluna Y da linha 14. Endereço = $2000 + 14 × 64 + Y = $2380 + Y: o byte alto é sempre $23 e o baixo é $80 + Y (`TYA` / `ADC #$80`). O tilemap tem 64 colunas, o dobro da tela, então parte do texto começa fora da área visível.\n3. **O laço:** a cada quadro (`WAI`), escreve X em `SCROLL_X` e soma 1. A janela visível desliza 1 pixel para a direita por quadro.\n\nRepare: só o byte baixo da rolagem (`SCROLL_X`) é usado. Quando X passa de 255 para 0, a tela \"pula\" de volta ao início. Para rolar pelos 512 pixels do mapa, seria preciso escrever também o 9º bit em `SCROLL_XH` (é o que `scroll_set` faz em C).\n\n**Experimente:** role na vertical com `SCROLL_Y`; role 2 pixels por quadro.\n\n## 17 — Colisão de sprites por hardware {#asm-17}\n\n**O que faz:** um quadrado branco anda para a direita até encostar em outro parado; então a tela fica vermelha e o console mostra `0 1` (os números dos sprites que colidiram).\n\n1. **Uma cor só:** grava $0F (branco) em $3F11 — o número 1 da subpaleta de sprite 0.\n2. **Desenho mínimo:** escreve $FF nos 8 bytes do plano 0 do tile 1 ($1010–$1017): um quadrado sólido de número 1. O plano 1 fica zerado.\n3. **Sprite 1 parado:** bytes $0204–$0207 (sprite 1 = 4 bytes depois do sprite 0) com Y = 100, tile 1, atributo 0, X = 180.\n4. **O laço:** a cada quadro, lê `PPU_STATUS`. O **bit 4** liga quando dois sprites tiveram pixels opacos no mesmo lugar no quadro anterior; `AND #$10` isola esse bit. Se ainda não houve colisão, avança o sprite 0 um pixel e envia a OAM (`OAM_DMA`).\n5. **Bateu:** pinta a tela de vermelho ($17) e imprime `COL_A` e `COL_B` — os registradores que informam **quais** sprites colidiram.\n\nA colisão acontece quando X0 = 173: o sprite 0 cobre os pixels 173 a 180, e o pixel 180 é o primeiro do sprite 1.\n\n**Conceito:** colisão \"de graça\", detectada pelo vídeo enquanto desenha, comparada com a colisão por retângulos calculada pela CPU (`collision_check`, exemplo C 12). A do hardware é exata no pixel, mas só diz **que** houve colisão, uma vez por quadro.\n\n**Experimente:** grave `$F0` em vez de `$FF` no plano 0 (só as 4 colunas da esquerda ficam opacas): a colisão passa a acontecer 4 pixels depois, com X0 = 177 — o hardware compara pixels, não retângulos.\n"},{"caminho":"docs/28-cubo-3d.md","titulo":"28. O cubo 3D: seno, cosseno e perspectiva","texto":"# 28. O cubo 3D: seno, cosseno e perspectiva\n\nO exemplo C **14 — Cubo 3D que gira** desenha um cubo em perspectiva e o gira nos três eixos. A CPU que faz isso **só sabe somar, subtrair e deslocar números de 8 bits**: não tem multiplicação, nem divisão, nem números com vírgula, nem seno. Este capítulo mostra, sem pular etapas, como chegar lá.\n\n## Antes de começar: use o cubo {#c-14}\n\n1. No modo **C**, abra **\"14 — Cubo 3D que gira\"** e clique em **▶ Executar**.\n2. **Clique na tela do console**: sem isso, as teclas vão para o editor.\n\n| Tecla | Botão do console | O que faz |\n|---|---|---|\n| ↑ ↓ | direcional | gira em torno do eixo **X** (arestas vermelhas) |\n| ← → | direcional | gira em torno do eixo **Y** (arestas verdes) |\n| Shift + ← → | SELECT + direcional | gira em torno do eixo **Z** (arestas azuis) |\n| X ou Espaço | A | *zoom in*: aumenta |\n| Z | B | *zoom out*: diminui |\n| Enter | START | liga e desliga o giro automático |\n\nNo alto da tela aparecem os três ângulos, em graus, e o zoom. As arestas escuras são as que ficam **atrás** do cubo.\n\n**Os arquivos:** o programa é `examples/c/14-cubo-3d.c`; o seno, o cosseno e a multiplicação ficam na biblioteca `lib/wakatta_math.c`.\n\nO caminho de um canto do cubo até a tela:\n\n    ângulos ──► seno e cosseno ──► giro ──► perspectiva ──► reta na tela\n               (tabela na ROM)   (rotação)   (divisão)      (Bresenham)\n\n## 1. O que são seno e cosseno\n\nImagine um ponteiro de comprimento 1, preso no centro de um círculo. Ele começa apontando para a direita e gira.\n\n                 90°\n                  |      . ponta do ponteiro\n                  |    / |\n                  |  /   |  seno = altura da ponta\n                  |/ âng.|\n    180° ---------+------+---- 0°\n                  |cosseno = distância para o lado\n                  |\n                 270°\n\n- **cosseno** = quanto a ponta está para o **lado**;\n- **seno** = quanto a ponta está para **cima**.\n\n| Ângulo | Cosseno (lado) | Seno (altura) | Onde está a ponta |\n|---|---|---|---|\n| 0° | 1 | 0 | toda para a direita |\n| 45° | 0,7071 | 0,7071 | na diagonal |\n| 90° | 0 | 1 | toda para cima |\n| 180° | −1 | 0 | toda para a esquerda |\n| 270° | 0 | −1 | toda para baixo |\n\n> Na tela do console o **y cresce para baixo**. Por isso, nos programas, um seno positivo desce em vez de subir. As contas são as mesmas; só o desenho fica de cabeça para baixo.\n\nSeno e cosseno respondem à pergunta que interessa a quem faz um objeto girar: **\"girei tantos graus; onde a ponta foi parar?\"**. Os dois ficam sempre entre −1 e 1.\n\nO cosseno é o seno **adiantado em um quarto de volta**: cosseno(a) = seno(a + 90°). Confira na tabela: o cosseno de 0° é igual ao seno de 90°.\n\n## 2. Ângulos que cabem em um byte\n\nUm `char` guarda de 0 a 255, e 360 não cabe. Em vez de graus, a biblioteca divide a volta em **256 passos**:\n\n| Passos | Graus | Constante |\n|---|---|---|\n| 0 | 0° | |\n| 32 | 45° | `ANGLE_45` |\n| 64 | 90° | `ANGLE_90` |\n| 128 | 180° | `ANGLE_180` |\n| 192 | 270° | `ANGLE_270` |\n| 256 → 0 | 360° = 0° | |\n\nA vantagem vem de graça: quando um `char` passa de 255, volta a 0, **como um ponteiro que completa a volta**. O programa faz `ang_x += 3` para sempre e nunca precisa testar se passou de 360.\n\nPara mostrar em graus: graus = passos × 360 ÷ 256, que é o mesmo que passos × 45 ÷ 32. A divisão por 32 é só um deslocamento: `(angle * 45) >> 5`.\n\n## 3. Números com vírgula sem vírgula: ponto fixo\n\nO seno de 45° é 0,7071, e a CPU só conhece inteiros. A saída é combinar uma **escala**: guardar tudo multiplicado por 128.\n\n| Número real | Conta | Guardado |\n|---|---|---|\n| 1,0 | 1 × 128 | 128 (`FIX_ONE`) |\n| 0,5 | 0,5 × 128 | 64 |\n| 0,7071 | 0,7071 × 128 = 90,51 | 91 |\n| −1,0 | −1 × 128 | −128 |\n\nÉ o que fazemos com dinheiro: R$ 1,50 pode ser guardado como 150 centavos. Aqui o \"centavo\" vale 1/128.\n\n- **Somar e subtrair** não muda nada: 64 + 64 = 128, ou seja, 0,5 + 0,5 = 1,0.\n- **Multiplicar** exige um cuidado: 0,5 × 0,5 vira 64 × 64 = 4096, com a escala aplicada **duas vezes**. Dividindo por 128 volta ao normal: 4096 ÷ 128 = 32, que é 0,25. Certo!\n\nPor que 128, e não 100? Porque dividir por uma potência de 2 é deslocar bits, sem fazer uma divisão.\n\n## 4. Como o seno foi feito\n\n### 4.1 De onde vêm os valores\n\nExiste uma soma que calcula o seno de qualquer ângulo só com as quatro operações: a **série de Taylor**. O ângulo x entra em radianos (180° = 3,14159 radianos):\n\n    seno(x) = x − x³/6 + x⁵/120 − x⁷/5040 + …\n\nOs divisores são fatoriais: 6 = 1·2·3, 120 = 1·2·3·4·5, 5040 = 1·2·3·4·5·6·7. Para 45°, x = 0,785398:\n\n| Parcela | Valor | Soma até aqui |\n|---|---|---|\n| x | +0,785398 | 0,785398 |\n| − x³/6 | −0,080746 | 0,704652 |\n| + x⁵/120 | +0,002490 | 0,707143 |\n| − x⁷/5040 | −0,000037 | 0,707106 |\n\nQuatro parcelas já dão 0,7071. Em ponto fixo, 0,707106 × 128 = 90,51, que arredonda para **91**.\n\n### 4.2 Por que usar uma tabela\n\nFazer essa soma na CPU de 8 bits, para cada ângulo, custaria milhares de ciclos. Mas o seno de 45° é **sempre** o mesmo! Então a conta foi feita uma única vez, num computador comum, e os resultados ficaram na ROM. O programa só **consulta**, como as pessoas faziam com tabelas impressas antes das calculadoras.\n\nOs jogos e programas gráficos das máquinas de 8 bits usavam muito esta troca: **gastar memória para economizar tempo**.\n\n### 4.3 Um quarto da onda basta\n\nA onda do seno tem quatro pedaços com o mesmo desenho, só que espelhados:\n\n     1 |     . - .\n       |   /   |   \\\n       | /     |     \\\n     0 +-------+-------\\-------+-------/\n       |       |       | \\     |     /\n       |       |       |   \\   |   /\n    -1 |       |       |     ' - '\n       0       64      128     192     256\n         1º       2º      3º      4º  quarto\n\nPor isso a tabela `WK_SENO` guarda só o primeiro quarto: 65 valores (de 0 a 64, com as duas pontas), em vez de 256.\n\n| Quarto | Passos | Como ler a tabela |\n|---|---|---|\n| 1º | 0 a 63 | para a frente |\n| 2º | 64 a 127 | de trás para a frente |\n| 3º | 128 a 191 | para a frente, com sinal negativo |\n| 4º | 192 a 255 | de trás para a frente, com sinal negativo |\n\nOs **dois bits mais altos** do ângulo já dizem em que quarto estamos. O código é esta tabela escrita em C:\n\n```c\nint sin8(char angle) {\n    char i;\n    i = angle & 63;                       /* posição dentro do quarto de volta */\n    if (angle & 64) i = 64 - i;           /* 2º e 4º quartos: espelha */\n    if (angle & 128) return -WK_SENO[i];  /* metade de baixo: negativo */\n    return WK_SENO[i];\n}\n```\n\n**Acompanhe com 160** (225°, para baixo e para a esquerda). Em binário, 160 = `1010 0000`:\n\n1. `160 & 63` = 32: posição 32 dentro do quarto.\n2. O bit 6 (valor 64) é 0: não espelha.\n3. O bit 7 (valor 128) é 1: troca o sinal.\n4. `WK_SENO[32]` = 91, então o resultado é **−91**, isto é, −91/128 = −0,711. O valor exato é −0,7071.\n\nO cosseno aproveita tudo: é o seno adiantado em 64 passos.\n\n```c\nint cos8(char angle) {\n    char a;\n    a = angle + ANGLE_90;     /* se passar de 255, dá a volta sozinho */\n    return sin8(a);\n}\n```\n\nCada chamada de `sin8` custa cerca de **110 ciclos**. O erro nunca passa de meio passo da escala (1/256), e um teste automático confere os 256 ângulos.\n\n## 5. Multiplicar sem ter multiplicação\n\nA rotação precisa de muitos produtos, e a CPU não tem essa instrução. Em binário, porém, a **conta armada** da escola fica fácil: cada algarismo é 0 ou 1, então ou se soma o número ou não se soma nada.\n\n          1011     (11)\n        x 0101     ( 5)\n        ------\n          1011     o último algarismo é 1: soma 11\n         0000      é 0: não soma\n        1011       é 1: soma 11 duas casas à esquerda\n       -------\n        110111     (55)\n\n`fix_mul(a, b)` faz isso em Assembly, em cinco passos:\n\n1. guarda o sinal do resultado (sinais diferentes dão negativo);\n2. fica com os valores sem sinal, que cabem em 8 bits;\n3. faz **8 voltas** de \"se o bit é 1, soma; depois desloca\";\n4. soma 64, para arredondar, e divide por 128;\n5. devolve o sinal.\n\nO operador `*` do Wakatta C trabalha com 16 bits e faz 16 voltas, mais lentas. `fix_mul` custa cerca de **200 ciclos**, contra mais de **500** de um `*` entre dois `int`, e já devolve o número na escala certa. A condição: `a` e `b` entre −255 e 255.\n\n## 6. Girar um ponto\n\n### 6.1 Em duas dimensões\n\nUm ponto (p, q) gira em torno do centro por um ângulo a. As novas coordenadas são:\n\n    p' = p · cos(a) − q · sen(a)\n    q' = p · sen(a) + q · cos(a)\n\n**De onde vem isso?** Basta girar duas setas simples e depois somar:\n\n- a seta **(1, 0)**, girada, vai para (cos a, sen a): é a própria definição do item 1;\n- a seta **(0, 1)** está 90° à frente e vai para (−sen a, cos a).\n\nTodo ponto (p, q) é \"p vezes a primeira seta mais q vezes a segunda\". Girando as setas:\n\n    p · (cos a, sen a) + q · (−sen a, cos a)\n    = ( p·cos a − q·sen a ,  p·sen a + q·cos a )\n\n**Com números:** gire (128, 0), ou seja, (1,0; 0), em 45°. Seno e cosseno valem 91.\n\n- p' = 128 × 91 ÷ 128 − 0 = **91**\n- q' = 128 × 91 ÷ 128 + 0 = **91**\n\nO ponto foi para a diagonal, como esperado.\n\n```c\nvoid girar(int* p, int* q, int s, int c) {\n    int a;\n    int b;\n    a = *p;                    /* guarda os valores antigos */\n    b = *q;\n    *p = fix_mul(a, c) - fix_mul(b, s);\n    *q = fix_mul(a, s) + fix_mul(b, c);\n}\n```\n\nOs ponteiros deixam a função alterar as duas variáveis. As cópias `a` e `b` são essenciais: sem elas, a segunda conta usaria o `p` já modificado.\n\n### 6.2 Em três dimensões\n\nAgora cada ponto tem três coordenadas: **x** para a direita, **y** para baixo e **z** para dentro da tela. O segredo é que girar em 3D é **a mesma conta de 2D**, deixando parada a coordenada do eixo:\n\n| Giro em torno de | Fica parado | Giram |\n|---|---|---|\n| X (como um espeto) | x | y e z |\n| Y (como um pião) | y | z e x |\n| Z (como um volante) | z | x e y |\n\n```c\ngirar(&dy[k], &dz[k], sx, cx);        /* em torno de X */\ngirar(&dz[k], &dx[k], sy, cy);        /* em torno de Y */\ngirar(&dx[k], &dy[k], sz, cz);        /* em torno de Z */\n```\n\n### 6.3 Três direções em vez de oito cantos\n\nO cubo tem 8 cantos. Girar todos daria 8 × 3 giros × 4 produtos = **96 multiplicações**. Mas os cantos não são independentes: cada um é \"direita ou esquerda, em cima ou embaixo, na frente ou atrás\".\n\nO programa gira só as **três direções** do cubo (3 × 3 × 4 = **36 multiplicações**) e monta cada canto com somas:\n\n    canto = ± direção 0  ± direção 1  ± direção 2\n\nO número do canto, em binário, diz os sinais. O canto 5 é `101`: + direção 2, − direção 1, + direção 0.\n\n### 6.4 Por que recomeçar sempre do cubo parado\n\nCada produto arredonda um pouquinho. Se o programa girasse o cubo **já girado**, quadro após quadro, os erros se somariam e o cubo entortaria. Por isso ele guarda só os três **ângulos** e refaz tudo a partir do cubo reto.\n\n### 6.5 Um efeito curioso: os eixos podem se alinhar\n\nGire Y até **090** e depois experimente X e Z: os dois giros ficam **parecidos**, como se um eixo tivesse sumido. Não é defeito. Os giros são feitos em sequência (X, depois Y, depois Z), e com Y em 90° o eixo do primeiro se alinha com o do último. O nome disso é ***gimbal lock***. Programas profissionais evitam o problema com outra representação, os **quatérnios**.\n\n## 7. Perspectiva: o que está longe encolhe\n\nA tela é plana. Para mostrar profundidade, o que está mais longe precisa aparecer menor. Olhando de lado:\n\n    olho                tela              ponto\n     o------------------|------------------+\n       \\                |                  |\n          \\             | y na tela        | y\n             \\          |                  |\n                \\       |                  |\n                   -----|------------------+\n     |<---- zoom ------>|\n     |<----------- distância ------------->|\n\nOs dois triângulos têm a mesma forma (são **semelhantes**), então os lados são proporcionais:\n\n    y na tela = y × zoom ÷ distância\n    x na tela = x × zoom ÷ distância\n    distância = DISTANCIA + z\n\n- z positivo (mais longe) → divisor maior → desenho **menor**.\n- **O zoom multiplica tudo**: aumentar `zoom` é afastar a tela do olho, como a lente de uma câmera.\n\n**Com números**, para zoom 150 e um ponto com y = 128:\n\n| Onde está | z | Distância | y na tela |\n|---|---|---|---|\n| perto | −128 | 384 | 128 × 150 ÷ 384 = **50** |\n| no meio | 0 | 512 | 128 × 150 ÷ 512 = **37,5** |\n| longe | 128 | 640 | 128 × 150 ÷ 640 = **30** |\n\nÉ por isso que a face da frente aparece maior que a de trás.\n\nDividir é caro: cerca de **670 ciclos**. O programa divide **uma vez por canto** (`fator = zoom ÷ distância`) e multiplica x e y pelo mesmo fator. O fator é guardado em dobro, para ter mais precisão, e a função `metade` desfaz o dobro no final.\n\nNo fim soma-se o centro do desenho (128, 112), porque na tela o ponto (0, 0) fica no canto de cima, à esquerda.\n\n## 8. O que está na frente e o que está atrás\n\nUma face aparece quando \"olha\" na nossa direção. Seja **a** a direção da face (do centro do cubo até o meio dela) e **C** a posição do olho, (0, 0, −512). A face é visível se o ângulo entre **a** e a linha que vai dela até o olho é menor que 90°, isto é, se o **produto escalar** é positivo:\n\n    a · (C − a) > 0\n    a · C − a · a > 0\n    −512 · az − 128² > 0        (a tem comprimento 128)\n    az < −16384 ÷ 512\n    az < −32\n\nToda a conta virou **uma comparação**. Para a face oposta, de direção −a, o teste é `az > 32`.\n\nUma aresta é o encontro de duas faces. Se pelo menos uma aparece, a aresta é desenhada na cor viva; senão, na cor escura.\n\n## 9. Desenhar a reta\n\nCom os cantos na tela, falta ligar os pontos. `draw_line` usa o algoritmo de **Bresenham**, criado em 1962, que só soma e subtrai:\n\n1. Anda um pixel por vez no lado **mais comprido** da reta.\n2. A cada passo, desconta do \"erro\" o tamanho do lado mais curto.\n3. Quando o erro fica negativo, anda um pixel também no lado curto e devolve ao erro o tamanho do lado comprido.\n\n**Exemplo:** de (0, 0) a (5, 2), o erro começa em 5 ÷ 2 = 2.\n\n| Pixel | Erro − 2 | Desce? | Erro novo |\n|---|---|---|---|\n| (0, 0) | 0 | não | 0 |\n| (1, 0) | −2 | sim | −2 + 5 = 3 |\n| (2, 1) | 1 | não | 1 |\n| (3, 1) | −1 | sim | −1 + 5 = 4 |\n| (4, 2) | 2 | não | 2 |\n| (5, 2) | fim | | |\n\n    # # . . . .\n    . . # # . .\n    . . . . # #\n\nA função está em `lib/wakatta.c`, em Assembly, porque é repetida para centenas de pixels a cada imagem. Você pode usá-la nos seus programas: `draw_line(x0, y0, x1, y1, cor)`.\n\n## 10. Caber no tempo e não piscar\n\nUm quadro dura **29 868 ciclos**. Medido no emulador, no pior caso:\n\n| Tarefa | Ciclos | Quadro |\n|---|---|---|\n| controles, números e giro | ~19 800 | A |\n| perspectiva, faces e ordenação | ~24 100 | B |\n| desenho das 12 arestas | ~22 000 | C |\n\nTudo junto não cabe em um quadro. Então os três se **revezam**, e o cubo ganha 20 imagens novas por segundo.\n\nFalta um problema. A PPU mostra a tela linha por linha **enquanto** o programa desenha. Se ela passar por uma aresta que ainda não foi traçada, a aresta some por um instante: o desenho **pisca**. A solução é correr na frente dela:\n\n- **Apagar é instantâneo:** `BMP_FILL = 0` limpa a camada inteira com uma única escrita.\n- **De cima para baixo:** as arestas são ordenadas pela altura, a mesma ordem em que a PPU vai mostrá-las.\n- **Largar mais cedo:** assim que a PPU termina o cubo e chega aos textos de baixo, o programa já pode apagar e recomeçar.\n\nPara saber a hora da largada, o programa usa o **sprite 0**. A PPU liga o bit 6 de `PPU_STATUS` quando desenha esse sprite sobre um pixel do fundo (veja o [capítulo 11](11-ppu-video.md)). Um sprite preto, escondido atrás da primeira letra dos textos, funciona como uma **campainha**. Muitos jogos de NES usavam o mesmo truque para manter o placar parado enquanto o cenário rolava.\n\nMesmo assim há um limite: quanto maior o cubo, mais pixels para traçar e mais cedo a PPU chega a ele. Nas medições, com zoom 180 algumas arestas já perdiam a corrida de vez em quando; por isso `ZOOM_MAX` é 170.\n\n## 11. A biblioteca `wakatta_math.h`\n\nInclua junto com a biblioteca principal, em qualquer ordem:\n\n```c\n#include <wakatta.h>\n#include <wakatta_math.h>\n\nint main() {\n    char a;\n    int x;\n    int y;\n    screen_clear(BLACK);\n    a = 0;\n    do {                                  /* um círculo: 256 pontos */\n        x = 128 + (cos8(a) >> 1);         /* raio 64 */\n        y = 120 + (sin8(a) >> 1);\n        draw_pixel(x, y, YELLOW);\n        a++;\n    } while (a != 0);                     /* 255 + 1 = 0: completou a volta */\n    while (1) wait_vblank();\n}\n```\n\n| Função | Devolve | Ciclos |\n|---|---|---|\n| `sin8(ang)` | seno × 128, de −128 a 128 | ~110 |\n| `cos8(ang)` | cosseno × 128, de −128 a 128 | ~150 |\n| `fix_mul(a, b)` | a × b ÷ 128, arredondado; a e b de −255 a 255 | ~200 |\n| `angle_to_degrees(ang)` | o ângulo em graus (0 a 358) | ~220 |\n\nConstantes: `FIX_ONE` (128), `ANGLE_45`, `ANGLE_90`, `ANGLE_180`, `ANGLE_270`.\n\nOutros usos: um inimigo que anda em onda (`y = 100 + (sin8(t) >> 2)`), um ponteiro de relógio, um tiro em qualquer direção (`vx = cos8(ang)`, `vy = sin8(ang)`).\n\n## 12. Limites desta versão\n\n- **Precisão:** comparados com a matemática exata, os cantos erram em média 0,7 pixel; no pior caso medido, entre 2 e 3. Num giro bem lento dá para ver as arestas tremerem um pouco. É o preço de contas com 8 bits.\n- **Só arestas:** as faces não são pintadas. Preencher uma área custa muito mais pixels do que cabe no tempo.\n- **Um cubo por vez:** a regra da frente e do fundo vale para o cubo, um sólido sem reentrâncias.\n\n## 13. Experimente\n\n1. **Fácil.** Mude `PASSO` para 1 e depois para 8. O que muda na suavidade?\n2. **Fácil.** Troque as cores em `COR_FRENTE`. Depois encha `COR_TRAS` de zeros e, em `desenhar`, só chame `draw_line` se `cor[e]` for diferente de 0: as arestas de trás somem, e o cubo parece sólido.\n3. **Médio.** Alguém sugeriu dobrar `DISTANCIA` (1024) e trocar `zoom << 8` por `zoom << 9`. Com zoom 170, a conta ainda cabe em 16 bits (até 65 535)?\n4. **Médio.** Transforme o cubo em uma **caixa** comprida: em `girar_eixos`, use metade de `LADO` em uma das direções. (O limite 32 da seção 8 foi calculado para o cubo; refaça a conta para essa direção.)\n5. **Médio.** Na conta de `girar`, troque um sinal (`-` por `+`) e observe. Por que o cubo se deforma?\n6. **Médio.** Desenhe uma **senoide**: para cada x de 0 a 255, um pixel em `y = 120 - (sin8(x) >> 1)`.\n7. **Difícil.** Desenhe uma **pirâmide**: 5 cantos e 8 arestas.\n8. **Desafio.** Os cantos 0 e 7 são opostos, assim como 1 e 6, 2 e 5, 3 e 4. Use isso para fazer menos contas em `achar_cantos`.\n\n## 14. Para o professor\n\nUm roteiro de duas aulas:\n\n| Etapa | O que fazer |\n|---|---|\n| 1. Curiosidade | Mostrar o cubo girando e perguntar: \"a CPU só soma. Como isso é possível?\" |\n| 2. Círculo | Rodar o programa do item 11 e relacionar lado e altura com cosseno e seno |\n| 3. Tabela | Calcular à mão o seno de 45° (item 4.1) e procurar o 91 em `WK_SENO` |\n| 4. Espelhos | Pedir que a turma ache `sin8(100)` usando só a tabela; conferir com `print_int` |\n| 5. Giro | Girar (128, 0) em 90° no papel e no programa |\n| 6. Tempo | Medir uma função no painel CPU e comparar com os 29 868 ciclos do quadro |\n\nLigações com outros capítulos: números com sinal ([2](02-sistemas-de-numeracao.md)), pilha e parâmetros ([8](08-pilha-e-subrotinas.md)), vídeo ([11](11-ppu-video.md)), do C ao Assembly ([14](14-do-c-ao-assembly.md)) e orçamento do quadro ([17](17-laco-de-jogo.md)).\n"},{"caminho":"docs/29-curto-circuito-3d.md","titulo":"29. CURTO-CIRCUITO: um jogo 3D em primeira pessoa","texto":"# 29. CURTO-CIRCUITO: um jogo 3D em primeira pessoa\n\nO jogo **10 — CURTO-CIRCUITO** põe você **dentro** de um computador em pane: corredores, portas, inimigos e chefes, vistos pelos seus próprios olhos. São **64 fases** (8 mundos com 8 setores). A CPU que faz isso tem 8 bits e **não sabe multiplicar**.\n\nEste capítulo começa do zero. Primeiro você joga; depois constrói uma versão pequena, só em C; por fim, entende os truques que a deixam rápida.\n\n> É um jogo do gênero \"tiro em primeira pessoa\", popular nos anos 1990. O nome, os personagens, as fases, os desenhos e as músicas são originais.\n\n## Antes de começar: jogue {#jogo-10}\n\n1. No modo **Jogos**, abra **\"CURTO-CIRCUITO\"** e clique em **▶ Executar**.\n2. **Clique na tela do console**: sem isso, as teclas vão para o editor.\n3. Espere uns 3 segundos (o jogo está fazendo contas, veja a seção 6) e aperte **Enter**.\n\n| Tecla | Botão do console | O que faz |\n|---|---|---|\n| ↑ ↓ | direcional | anda para a frente e para trás |\n| ← → | direcional | gira (um toque gira pouco, bom para mirar) |\n| Shift + ← → | SELECT + direcional | anda de lado |\n| X ou Espaço | A | atira |\n| Z | B | troca de arma |\n| Enter | START | pausa e mostra o mapa |\n\n- **Objetivo:** achar a saída verde. No 8º setor de cada mundo, vença o chefe antes.\n- **Portas e saída:** basta encostar. As portas amarela e rosa pedem o cartão da mesma cor.\n- **Segredos:** algumas paredes são falsas. Encoste nelas.\n- **Inimigo piscando:** vai atacar. Saia da frente!\n- **Perdeu?** Você recomeça o mesmo setor, com um escudo de presente.\n- **Senha:** cada setor mostra 4 símbolos. Anote-os para voltar direto a ele.\n\n| Arma | Onde aparece | Gasta | Para quê |\n|---|---|---|---|\n| Pulsador | desde o início | nada | nunca deixa você sem defesa |\n| Dispersor | setor 3 | 3 de energia | muito forte de perto, acerta vários |\n| Laser | setor 13 | 2 de energia | rápido, acerta todos na linha |\n\n## 1. A grande ideia: o mundo é um papel quadriculado\n\nO jogo **não guarda nada em 3D**. O mundo é um desenho visto de cima, como um caderno quadriculado:\n\n    ########\n    #......#      #  parede\n    #.##...#      .  chão\n    #.#....#      @  você\n    #.@..#.#\n    ########\n\nPara virar imagem, imagine que você está no `@` com um leque de **raios de lanterna** saindo dos olhos. Cada raio anda reto até bater numa parede. O jogo pergunta a cada um: *\"quanto você andou?\"*\n\n- Andou **pouco**: a parede está perto, e se desenha uma coluna **alta**.\n- Andou **muito**: a parede está longe, e se desenha uma coluna **baixa**.\n\nColocando as colunas lado a lado, aparece um corredor. O nome dessa técnica é ***raycasting***, \"lançamento de raios\".\n\n## 2. Faça você mesmo: 3D em 60 linhas de C\n\nCopie este programa para o modo **C** e execute. As setas ← → giram e ↑ anda.\n\n```c\n#include <wakatta.h>\n#include <wakatta_math.h>\n\n/* O mundo visto de cima: # é parede, ponto é chão */\nchar* MAPA[8] = {\n    \"########\",\n    \"#......#\",\n    \"#.##...#\",\n    \"#.#....#\",\n    \"#....#.#\",\n    \"#....#.#\",\n    \"#......#\",\n    \"########\"\n};\nint px; int py;        /* posição: 256 = uma casa do mapa */\nchar ang;              /* para onde olha: 256 = uma volta */\n\n/* Anda em passinhos de 1/16 de casa até bater. Devolve quantos passos deu. */\nint lancar_raio(char a) {\n    int x; int y; int dx; int dy; int n;\n    x = px; y = py;\n    dx = cos8(a) >> 3;\n    dy = sin8(a) >> 3;\n    n = 0;\n    while (MAPA[y >> 8][x >> 8] != '#') { x += dx; y += dy; n++; }\n    return n;\n}\n\nvoid desenhar(void) {\n    char col; char a; int d; int h; int topo;\n    for (col = 0; col < 32; col++) {\n        a = ang + col - 16;                     /* 32 raios em leque */\n        d = lancar_raio(a);\n        d = fix_mul(d, cos8(a - ang));          /* tira o \"olho de peixe\" */\n        if (d < 17) d = 17;\n        h = 4000 / d;                           /* longe = pequeno */\n        topo = 120 - (h >> 1);\n        draw_rect(col * 8, 0, 8, topo, DARK_BLUE);               /* teto */\n        draw_rect(col * 8, topo, 8, h, 0xBB - (d >> 4));         /* parede */\n        draw_rect(col * 8, topo + h, 8, 240 - topo - h, DARK_GRAY);  /* chão */\n    }\n}\n\nint main() {\n    int x; int y;\n    video_mode(MODE_BITMAP);\n    px = 384; py = 1664; ang = 208;\n    desenhar();\n    while (1) {\n        wait_vblank();\n        if (!(key_down(BTN_LEFT) || key_down(BTN_RIGHT) || key_down(BTN_UP))) continue;\n        if (key_down(BTN_LEFT))  ang -= 8;\n        if (key_down(BTN_RIGHT)) ang += 8;\n        if (key_down(BTN_UP)) {\n            x = px + (cos8(ang) >> 1);\n            y = py + (sin8(ang) >> 1);\n            if (MAPA[y >> 8][x >> 8] != '#') { px = x; py = y; }\n        }\n        desenhar();\n    }\n    return 0;\n}\n```\n\nLeia na ordem em que ele trabalha:\n\n1. **`MAPA`** é o papel quadriculado. Troque `.` por `#` e o labirinto muda.\n2. **`px`, `py`** dizem onde você está. Cada casa vale **256**: `px = 384` é \"uma casa e meia\". Por isso `px >> 8` (dividir por 256) dá o número da casa.\n3. **`lancar_raio`** dá passinhos na direção do raio e conta quantos deu até bater. `cos8` diz quanto andar para o lado, e `sin8`, para baixo (capítulo [28](28-cubo-3d.md)).\n4. **`desenhar`** repete isso 32 vezes, uma para cada coluna de 8 pixels.\n5. **`h = 4000 / d`** é a perspectiva: o dobro da distância, metade da altura.\n\n### Uma conta, passo a passo\n\nUma parede a **2 casas** de distância: cada passo é 1/16 de casa, então `d = 32` passos.\n\n    h    = 4000 / 32 = 125 pixels de altura\n    topo = 120 - 62  = 58         (125 / 2 = 62, sem a parte quebrada)\n\nA 4 casas, `d = 64` e `h = 62`: metade da altura.\n\n### O que é \"olho de peixe\"\n\nOlhe de frente para uma parede reta. Os raios das pontas andam mais que o raio do meio, embora a parede seja a mesma. Sem correção, ela pareceria curva, como numa lente. A linha `d = fix_mul(d, cos8(a - ang))` desconta esse excesso. **Experimente** apagá-la e gire.\n\n## 3. Por que o programa pequeno é lento?\n\nEle leva cerca de **90 quadros (1,5 segundo)** por imagem. O jogo leva de **3 a 4 quadros**: entre 16 e 20 imagens por segundo. O tempo vai embora em três lugares:\n\n| Problema | Truque do jogo | Seção |\n|---|---|---|\n| o raio dá dezenas de passinhos | pular de linha em linha do quadriculado | 4 |\n| multiplicar e dividir é demorado | consultar tabelas prontas | 5 |\n| pintar 61.440 pixels | montar com peças prontas (tiles) | 6 |\n\n## 4. Truque 1: pular de linha em linha\n\nUma parede só pode começar **numa linha do quadriculado**. Então não é preciso olhar no meio da casa: basta pular de uma linha à outra.\n\nPense em dois relógios. Um diz *quando* o raio cruza a próxima linha **em pé**; o outro, a próxima linha **deitada**. A cada volta:\n\n1. veja qual dos dois acontece antes;\n2. entre na casa vizinha daquele lado;\n3. é parede? Pare. Não é? Acerte aquele relógio e repita.\n\nEm C, a ideia seria assim:\n\n```c\nwhile (1) {\n    if (tempo_x < tempo_y) { casa += passo_x; tempo_x += entre_x; }\n    else                   { casa += passo_y; tempo_y += entre_y; }\n    if (mapa[casa]) break;\n}\n```\n\nO nome disso é **DDA** (*Digital Differential Analyzer*). Em vez de 16 passinhos por casa, há um ou dois saltos. No jogo, essa é a função `lancar()`, escrita em Assembly com um comentário por linha.\n\nMais uma economia: são 64 colunas, mas só as **pares** lançam raio. Se as duas vizinhas bateram na mesma parede, a coluna do meio é a **média** delas.\n\n## 5. Truque 2: multiplicar sem multiplicar\n\nExiste uma igualdade da escola que transforma multiplicação em subtração:\n\n    a x b = (a + b)² / 4  -  (a - b)² / 4\n\nConfira com 7 × 5: (12)² / 4 = 36 e (2)² / 4 = 1. E 36 − 1 = **35**.\n\nBasta ter uma tabela com `n² / 4` para todo `n` até 510. Ela cabe na RAM (`QLO` e `QHI`) e é montada **só com somas**, ao ligar:\n\n```c\nfor (n = 0; n < 511; n++) { QLO[n] = q; QHI[n] = q >> 8; q += (n + 1) >> 1; }\n```\n\nA divisão recebe o mesmo remédio: `REC[n]` já guarda `13568 / n`, a altura da parede para cada distância.\n\n## 6. Truque 3: montar em vez de pintar\n\nPintar todos os pixels levaria vários quadros. O jogo usa **tiles**, os azulejos de 8 × 8 do capítulo [24](24-sprites-tiles-e-paletas.md).\n\nCada azulejo mostra **duas colunas** de 4 pixels. Cada metade pode ser vazia ou ter uma de 3 cores com uma de 4 alturas: 1 + 3 × 4 = **13** possibilidades. Duas metades: 13 × 13 = **169 azulejos**, e com eles se monta qualquer parede.\n\n    número do azulejo = 13 x metade esquerda + metade direita\n\nOs 3 segundos do início servem para isto: calcular **uma vez** as tabelas, os azulejos e as colunas de todas as alturas. Depois, montar a imagem é só copiar.\n\n**Nada pisca** porque há **duas páginas**: enquanto você vê uma, `compor()` monta a outra. Quando fica pronta, `virar()` espera o intervalo entre dois quadros (VBlank) e troca as duas.\n\n## 7. Inimigos: figuras que mudam de tamanho\n\nParedes são azulejos; inimigos e itens são **sprites**, colados por cima.\n\n1. **`projetar()`** responde duas perguntas: *quanto ele está à frente?* e *quanto está para o lado?*\n2. A primeira resposta dá o **tamanho**; a segunda, a **posição** na tela.\n3. O console não estica sprites. Então há 6 tamanhos prontos (64, 48, 32, 24, 16 e 10 pixels) e o jogo escolhe o mais próximo. Só o maior está na ROM; `encolher()` cria os outros ao abrir a fase.\n4. **Atrás da parede:** antes de desenhar cada fatia, compara-se a altura do inimigo com a da parede naquela coluna. Parede mais alta está mais perto e o esconde.\n\nOutra economia: só a **metade direita** de cada figura é guardada. A esquerda é a mesma, no espelho (`FLIP_H`).\n\n## 8. Como um inimigo \"pensa\"\n\nCada inimigo está sempre em **um de três estados**:\n\n    DORME ──(viu você)──► CACA ──(chegou perto)──► PREPARA ──(atacou)──► CACA\n    parado                anda até você            pisca, avisando\n\nIsso se chama **máquina de estados**: poucas regras simples que, juntas, parecem inteligência. A função é `inimigos()`.\n\nPara não atrasar a imagem, todos andam, mas só **um** procura você a cada imagem. Eles se revezam, e ninguém percebe.\n\n## 9. O laço principal\n\nTudo se junta em `jogar_fase()`. Simplificado:\n\n```c\nwhile (1) {\n    imagem();        /* raios, inimigos e azulejos, na página escondida */\n    hud();           /* vida, escudo, energia, cartões */\n    virar();         /* mostra a página pronta */\n    controles();     /* lê os botões, anda, gira, atira */\n    inimigos();      /* cada um segue o seu estado */\n    projeteis();     /* tiros que vêm na sua direção */\n    if (!vida) return 0;\n    if (fim_fase) return 1;\n}\n```\n\nEntre uma etapa e outra, `vigiar()` toca a música, anota os botões e conta os quadros que passaram. Com essa conta, você anda na mesma velocidade mesmo quando a imagem demora mais.\n\n## 10. Como 64 fases cabem em 5 KB\n\n- **Paredes:** cada casa é parede ou chão, sim ou não: **1 bit**. As 14 linhas de 16 casas ocupam 28 bytes.\n- **Objetos:** 2 bytes cada, posição e tipo.\n- **Começo:** 2 bytes, posição e direção.\n\nAs 64 fases somam 5.386 bytes. O jogo inteiro usa cerca de 32.500 dos 32.762 bytes da ROM: **8 mundos completos de 8 setores enchem a ROM**.\n\nAs fases são sorteadas por `tools/curto-circuito/fases.mjs`, com 8 tipos de arquitetura. Antes de aceitar uma, o programa **procura uma solução**: há caminho até o cartão, depois até a porta, depois até a saída?\n\n### `#pragma otimizar`\n\nEssa linha, no alto do arquivo, liga um otimizador mais forte do compilador, que retira instruções inúteis (cerca de 19% a menos). Ela fica desligada nos outros programas para que a aba **C → Assembly** continue fácil de ler.\n\n## 11. Experimente\n\nDo mais fácil ao mais difícil. Os três primeiros usam o programa da seção 2.\n\n1. Mude o `MAPA`. O que acontece se faltar uma parede na borda? Por quê?\n2. Troque `4000` por `2000`. O que muda na sensação de altura?\n3. Faça ↓ andar para trás.\n4. No jogo, procure `const char GASTO[3]` e faça o laser gastar 0.\n5. Procure `const char VELOC[8]` e deixe os inimigos mais lentos.\n6. No título, escolha SENHA e digite **2A6D** (setor 1). Depois encontre `senha()` e calcule a do setor 2.\n\n> **Atenção:** a ROM está quase cheia. Se aparecer \"ultrapassou o fim da memória\", desfaça a última adição.\n\n## 12. Onde está cada coisa\n\nO jogo pronto é `games/10-curto-circuito.c`. Ele é **montado** a partir destes arquivos, em `tools/curto-circuito/`:\n\n| Arquivo | O que tem |\n|---|---|\n| `modelo.c` | o jogo em C, comentado |\n| `motor.mjs` | as quatro rotinas em Assembly |\n| `arte.mjs` | os desenhos, feitos com fórmulas |\n| `fases.mjs` | o gerador das 64 fases e o teste de solução |\n| `montar.mjs` | junta tudo |\n\n`node tools/verificar-curto-circuito.mjs 1 8` põe um piloto automático para terminar os setores 1 a 8 usando só os botões.\n\n## 13. Roteiro de aula (duas aulas)\n\n**Aula 1, a ideia.** Jogue um setor (10 min). No caderno quadriculado, cada aluno desenha um labirinto, traça 5 raios com a régua, mede e desenha as colunas (25 min). Execute o programa da seção 2 com o mapa de um aluno (15 min).\n\n**Aula 2, a velocidade.** Compare as duas versões (5 min). Faça 7 × 5 e 9 × 4 pela tabela de quadrados (10 min). Desenhe os estados de um inimigo (10 min). Faça os experimentos 4 e 5 (25 min).\n\n**Perguntas para verificar:** Por que a parede perto é mais alta? Por que são precisas duas páginas? O que o jogo troca por velocidade ao usar tabelas?\n"},{"caminho":"docs/faq.md","titulo":"Perguntas frequentes","texto":"# Perguntas frequentes\n\n**Preciso instalar alguma coisa?**\nNão. Abra `index.html` ou `ide.html` num navegador moderno. Funciona até sem internet.\n\n**Meus programas ficam salvos onde?**\nNo navegador (localStorage), automaticamente, um por modo. Para guardar de verdade ou entregar ao professor, use **Salvar** ou **Exportar**.\n\n**A Wakatta8bits roda jogos de NES?**\nNão. A arquitetura é inspirada, mas diferente (capítulo 23). Ela executa apenas programas escritos para ela.\n\n**Por que `char` não aceita números negativos?**\nEm Wakatta C, `char` é sem sinal (0–255), como é natural numa CPU de 8 bits. Use `int` para negativos.\n\n**Posso usar `struct`, `switch` ou `float`?**\n`struct`, `typedef`, `enum` e `switch`, sim (capítulo 15 e exemplo C 13). Para passar uma struct a uma função, use um ponteiro (`struct Ator *a`). `float` não existe: a CPU só faz contas com inteiros — use inteiros em escala (por exemplo, posição × 16).\n\n**Não entendo a relação entre `palette_set`, `PAL0`…`PAL3` e os números 0–3 dos desenhos.**\nO desenho guarda só números (0 = transparente); a subpaleta (`PAL0`…`PAL3`) escolhe um grupo de 4 gavetas da paleta RAM; `palette_set(gaveta, cor)` enche cada gaveta. Gaveta de tile = 4 × subpaleta + número; de sprite = 16 + 4 × subpaleta + número. O capítulo [24](24-sprites-tiles-e-paletas.md) explica com calma e tem uma tabela com as 32 gavetas.\n\n**Meu sprite não aparece.**\nConfira, nesta ordem: o laço termina com `wait_vblank()`; `video_mode` inclui `MODE_SPRITES`; o desenho foi gravado com `sprite_from_text` (não `tile_from_text`); `x` e `y` estão dentro da tela. Veja a tabela de erros comuns no capítulo [24](24-sprites-tiles-e-paletas.md).\n\n**Onde está a explicação detalhada de cada exemplo?**\nNos capítulos [25](25-exemplos-c-passo-a-passo.md) (exemplos C), [26](26-jogos-passo-a-passo.md) (jogos) e [27](27-exemplos-assembly-passo-a-passo.md) (exemplos Assembly). O cubo 3D tem um capítulo próprio, o [28](28-cubo-3d.md), e o jogo em primeira pessoa também, o [29](29-curto-circuito-3d.md). Na IDE, o botão **📖 Explicação** abre a seção do programa aberto.\n\n**Meu jogo ficou lento. Por quê?**\nO trabalho de um quadro passou de 29 868 ciclos. Veja as técnicas do capítulo 17.\n\n**As teclas não funcionam no jogo.**\nClique na tela do console: enquanto o cursor está no editor, as teclas vão para o código. O programa também precisa estar executando.\n\n**Não sai som.**\nClique em **🔇 Som** ou na tela: os navegadores só liberam áudio depois de um clique.\nO som não depende de servidor nem de rede: funciona por duplo clique (`file://`) e no GitHub Pages. Se aparecer um erro, confira se o navegador não está com a aba silenciada.\n\n**Cliquei em Compilar e nada aconteceu na tela.**\nÉ o esperado: **Compilar só compila** e carrega o programa, parado em `$8000`. Clique em **▶ Executar** (F5) para rodar, ou em **⏭ Passo** / **⏯ Passo a passo** para ver instrução por instrução.\n\n**O que significa \"Escrita em ROM ignorada\"?**\nO programa tentou escrever em $8000–$FFFF, onde ficam o código e as constantes. Geralmente é um ponteiro errado.\n\n**Por que os números aleatórios se repetem a cada reset?**\nO gerador começa sempre da mesma semente (determinismo). Escreva em `RNG` um valor que dependa do jogador, como o contador de quadros no momento em que ele aperta START.\n\n**Posso usar um gamepad?**\nSim, qualquer controle reconhecido pela Gamepad API do navegador (USB ou Bluetooth). Em telas de toque, use o joystick virtual (🎮).\n\n**Posso usar a Wakatta8bits nas minhas aulas?**\nSim, a licença é MIT. Veja o capítulo 22. O projeto não tem vínculo, endosso ou homologação institucional.\n\n**Como rodo os testes?**\nCom Node.js 18 ou mais novo: `node --test tests/*.test.js`.\n\n**Como gero de novo o pacote `dist/wakatta8bits.js` depois de mudar o código?**\n`node tools/build.mjs`. Ele também embute exemplos, jogos e esta documentação.\n"},{"caminho":"docs/glossario.md","titulo":"Glossário","texto":"# Glossário\n\n| Termo | Significado |\n|---|---|\n| **Acumulador (A)** | registrador onde ficam os resultados das operações aritméticas e lógicas |\n| **APU** | *Audio Processing Unit*: o processador de som (capítulo 13) |\n| **Assembler** | programa que traduz Assembly (texto) em código de máquina (bytes) |\n| **Atributo** | byte que define subpaleta e espelhamento de um tile ou sprite |\n| **Backdrop** | cor de fundo da tela, entrada $3F00 da paleta |\n| **Barramento** | conjunto de linhas que liga CPU, memória e dispositivos (endereço, dados, controle) |\n| **Breakpoint** | ponto de parada: a execução pausa ao chegar nele |\n| **Bresenham** | algoritmo que desenha retas só com somas e subtrações (capítulo 28) |\n| **Byte** | 8 bits; valores de 0 a 255 |\n| **Carry (C)** | flag de \"vai-um\" / \"não houve empréstimo\" |\n| **Ciclo** | unidade de tempo da CPU; um quadro tem 29 868 |\n| **Compilador** | programa que traduz uma linguagem de alto nível (C) para Assembly |\n| **Complemento de dois** | representação de números negativos em binário |\n| **crt0** | código de partida que prepara a memória e chama `main` |\n| **DDA** | jeito de seguir uma reta num quadriculado saltando de linha em linha (capítulo 29) |\n| **DMA** | *Direct Memory Access*: cópia de bloco feita pelo hardware sem a CPU executar instruções |\n| **Envelope** | variação automática do volume de uma nota ao longo do tempo |\n| **E/S mapeada em memória** | dispositivos acessados por endereços, com as mesmas instruções de memória |\n| **Flag** | bit do registrador P que indica uma condição do último resultado |\n| **Little-endian** | ordem em que o byte baixo de um número de 16 bits vem primeiro |\n| **Máquina de estados** | objeto que está sempre em um de poucos estados e muda por regras simples, como um inimigo que dorme, caça ou ataca |\n| **Metatile** | bloco maior (ex.: 16 × 16) formado por vários tiles |\n| **NMI** | *Non-Maskable Interrupt*: interrupção que não pode ser desligada pela flag I; aqui, gerada no VBlank |\n| **Opcode** | código numérico de uma instrução |\n| **OAM** | *Object Attribute Memory*: memória com a posição, tile e atributos dos 64 sprites |\n| **Página zero** | endereços $0000–$00FF, acessados com instruções menores e mais rápidas |\n| **Paleta** | conjunto de cores disponíveis; a subpaleta escolhe 4 delas para um tile |\n| **Paleta mestra** | as 256 cores fixas do hardware (índice = matiz × 16 + luminosidade) |\n| **Paleta RAM** | as 32 entradas (\"gavetas\") da VRAM em $3F00–$3F1F, cada uma com uma cor da paleta mestra; escritas com `palette_set` |\n| **PC** | *Program Counter*: endereço da próxima instrução |\n| **Peephole** | otimização que examina pequenas janelas de instruções vizinhas |\n| **Perspectiva** | desenhar menor o que está mais longe, dividindo pela distância (capítulo 28) |\n| **Pilha** | região de memória LIFO ($0100–$01FF) usada por chamadas, interrupções e variáveis locais |\n| **Ponto fixo** | guardar números com vírgula em inteiros, multiplicados por uma escala combinada (capítulo 28) |\n| **PPU** | *Picture Processing Unit*: o processador de vídeo (capítulo 11) |\n| **Quadro** | uma imagem completa da tela; 60 por segundo |\n| **Raycasting** | desenhar um mapa plano em 3D lançando um raio por coluna da tela: perto é alto, longe é baixo (capítulo 29) |\n| **Registrador** | pequena memória dentro da CPU (A, X, Y, SP, PC, P) |\n| **ROM** | memória somente de leitura; aqui guarda o programa |\n| **Scroll** | deslocamento da área visível sobre o tilemap |\n| **Seno e cosseno** | altura e distância lateral da ponta de um ponteiro de comprimento 1 (capítulo 28) |\n| **SP** | *Stack Pointer*: indica o topo da pilha |\n| **Sprite** | objeto móvel desenhado sobre o fundo |\n| **Sprite 0** | sprite que avisa o programa, por um bit de `PPU_STATUS`, em que ponto da tela a PPU está |\n| **Subpaleta** | grupo de 4 entradas da paleta RAM (`PAL0`–`PAL3`, de fundo ou de sprite) que dá cor aos números 0–3 de um desenho (capítulo 24) |\n| **Subpixel** | fração de pixel, usada para movimentos suaves com inteiros |\n| **Sweep** | variação automática da frequência de uma nota |\n| **Tile** | bloco de 8 × 8 pixels com 4 cores |\n| **Tilemap** | grade de números de tiles que forma o fundo |\n| **VBlank** | intervalo vertical: período entre quadros em que a PPU não desenha |\n| **VRAM** | memória de vídeo da PPU (tiles, tilemap, atributos, paleta) |\n"}];


// ===== src/compiler/lexer.js =====
// =============================================================================
// Wakatta C — Analisador léxico e pré-processador simplificado
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Etapa 1 do pipeline: código-fonte → tokens.
// O pré-processador trata #include <wakatta.h>, #define NOME valor (macros sem
// parâmetros), #undef, #ifdef/#ifndef/#else/#endif. Linhas de diretiva viram
// linhas vazias, preservando a numeração para as mensagens de erro.
// =============================================================================

class ErroC extends Error {
  constructor(msg, tok, arquivo) {
    const l = tok?.linha ?? 0, c = tok?.coluna ?? 0;
    super(`${arquivo || tok?.arq || 'programa.c'}:${l}:${c}: ${msg}`);
    this.name = 'ErroC';
    this.linha = l; this.coluna = c; this.arquivo = arquivo || tok?.arq || 'programa.c';
    this.msgCurta = msg;
  }
}

const PALAVRAS_CHAVE = new Set([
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
function lex(fonte, arq = 'programa.c') {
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
function preprocessar(fonte, arq, incluir, macros = new Map(), incluidos = new Set()) {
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


// ===== src/compiler/parser.js =====
// =============================================================================
// Wakatta C — Analisador sintático (tokens → AST)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Etapa 2 do pipeline. Descida recursiva; precedência de operadores do C.
// Recursos não suportados (union, float, goto…) geram erro explicativo.
// struct, enum e typedef são resolvidos aqui (tipos); switch vira nó da AST.
// =============================================================================

// ------------------------------------------------------------------ tipos
const T = {
  char: { k: 'char', uns: true },
  int: { k: 'int', uns: false },
  uint: { k: 'int', uns: true },
  void: { k: 'void' },
};
const ptr = (to) => ({ k: 'ptr', to });
const tamanho = (t) => t.k === 'char' ? 1 : (t.k === 'int' || t.k === 'ptr') ? 2 : t.k === 'array' ? t.n * tamanho(t.of) : t.k === 'struct' ? (t.tam ?? 0) : 0;
/** Tipo struct (único por etiqueta): campos e tamanho são preenchidos pela análise semântica. */
const novoStruct = (tag, tok) => ({ k: 'struct', tag, tok, def: null, campos: null, tam: undefined });
const ehInteiro = (t) => t.k === 'char' || t.k === 'int';
const ehPonteiro = (t) => t.k === 'ptr' || t.k === 'array';
const alvoDe = (t) => t.k === 'ptr' ? t.to : t.k === 'array' ? t.of : null;
function nomeTipo(t) {
  if (!t) return '?';
  switch (t.k) {
    case 'char': return 'char';
    case 'int': return t.uns ? 'unsigned int' : 'int';
    case 'void': return 'void';
    case 'ptr': return nomeTipo(t.to) + '*';
    case 'array': return `${nomeTipo(t.of)}[${t.n}]`;
    case 'func': return `${nomeTipo(t.ret)}(…)`;
    case 'struct': return `struct ${t.tag}`;
  }
  return t.k;
}

const NAO_SUPORTADO = {
  union: 'union não é suportado nesta versão; use struct.',
  goto: 'goto não é suportado.',
  long: 'long não é suportado: int tem 16 bits e char 8 bits.',
  short: 'short não é suportado: use int (16 bits).',
  float: 'Ponto flutuante não existe na Wakatta8bits (CPU de inteiros de 8 bits).',
  double: 'Ponto flutuante não existe na Wakatta8bits (CPU de inteiros de 8 bits).',
  extern: 'extern não é suportado: todo o programa é compilado junto.',
};

const ESPECIFICADORES = new Set(['int', 'char', 'void', 'unsigned', 'signed', 'const', 'volatile', 'static', 'struct', 'enum', 'typedef']);

function analisar(tokens) {
  let p = 0;
  const ver = (k = 0) => tokens[p + k];
  const prox = () => tokens[p++];
  const eh = (v, k = 0) => { const t = tokens[p + k]; return t && (t.k === 'op' || t.k === 'kw') && t.v === v; };
  const erro = (msg, t = ver()) => { throw new ErroC(msg, t); };
  const espera = (v) => {
    if (!eh(v)) {
      const t = ver();
      erro(`Esperado "${v}", encontrado ${t.k === 'eof' ? 'o fim do arquivo' : `"${t.v}"`}.`, t);
    }
    return prox();
  };
  const verificarSuportado = (t) => { if (t.k === 'kw' && NAO_SUPORTADO[t.v]) erro(NAO_SUPORTADO[t.v], t); };
  const typedefs = new Map();      // nome → tipo (typedef vale do ponto da declaração até o fim do arquivo)
  const structs = new Map();       // etiqueta → tipo struct (um único espaço de etiquetas, global)
  let anonimos = 0;
  const comecaTipo = (k = 0) => {
    const t = ver(k); verificarSuportado(t);
    return (t.k === 'kw' && ESPECIFICADORES.has(t.v)) || (t.k === 'id' && typedefs.has(t.v));
  };

  /** struct Etiqueta { campos }  |  struct Etiqueta  |  struct { campos } */
  function especificadorStruct(tk, defs) {
    let tag = null, tagTok = tk;
    if (ver().k === 'id') { tagTok = prox(); tag = tagTok.v; }
    if (!eh('{')) {
      if (!tag) erro('struct sem nome precisa da lista de campos entre { }.', ver());
      if (!structs.has(tag)) structs.set(tag, novoStruct(tag, tagTok));   // referência adiantada (ex.: ponteiro)
      return structs.get(tag);
    }
    let st = tag ? structs.get(tag) : null;
    if (st && st.def) erro(`struct ${tag} já foi definida.`, tagTok);
    if (!st) { st = novoStruct(tag || `(anônima ${++anonimos})`, tagTok); if (tag) structs.set(tag, st); }
    const ta = espera('{');
    const campos = [];
    while (!eh('}')) {
      if (ver().k === 'eof') erro('struct sem "}" de fechamento.', ta);
      const e = especificadores(defs);
      if (e.estatico || e.typedef) erro('Campo de struct não pode ser static nem typedef.', ver());
      do {
        const d = declarador(e.tipo);
        if (d.tipo.k === 'func') erro('Campo de struct não pode ser função (ponteiros para função não são suportados).', d.tok);
        campos.push({ nome: d.nome, tipo: d.tipo, tok: d.tok });
      } while (eh(',') && prox());
      espera(';');
    }
    espera('}');
    if (!campos.length) erro(`struct ${st.tag} precisa de pelo menos um campo.`, tagTok);
    st.def = { campos, tok: tagTok };
    defs.push({ n: 'structdef', tipo: st, tok: tagTok });
    return st;
  }

  /** enum Etiqueta { A, B = 5, C }  →  tipo int; as constantes vão para "defs". */
  function especificadorEnum(tk, defs) {
    if (ver().k === 'id') prox();                  // a etiqueta não cria tipo novo: enum é int
    if (!eh('{')) return T.int;
    const ta = prox(), itens = [];
    while (!eh('}')) {
      const nt = ver();
      if (nt.k !== 'id') erro(`Nome de constante esperado no enum, encontrado "${nt.v}".`, nt);
      prox();
      let e = null;
      if (eh('=')) { prox(); e = condicional(); }
      itens.push({ nome: nt.v, e, tok: nt });
      if (!eh('}')) espera(',');
    }
    espera('}');
    if (!itens.length) erro('enum precisa de pelo menos uma constante.', ta);
    defs.push({ n: 'enumdef', itens, tok: tk });
    return T.int;
  }

  /** Lê especificadores: retorna {tipo, constante, estatico, typedef, defs}. */
  function especificadores(defs = []) {
    const t0 = ver();
    let base = null, uns = null, constante = false, estatico = false, ehTypedef = false, tipoPronto = null;
    while (comecaTipo()) {
      if (ver().k === 'id' && (base || tipoPronto)) break;     // nome de typedef já usado como tipo: o resto é declarador
      const t = prox();
      if (t.k === 'id') { if (uns !== null) erro(`"${t.v}" é um typedef e não pode ser unsigned/signed.`, t); tipoPronto = typedefs.get(t.v); continue; }
      switch (t.v) {
        case 'const': constante = true; break;
        case 'volatile': break;                   // aceito e ignorado (todo acesso já é real)
        case 'static': estatico = true; break;
        case 'typedef': ehTypedef = true; break;
        case 'unsigned': uns = true; break;
        case 'signed': uns = false; break;
        case 'struct': if (base || tipoPronto) erro('Tipo duplicado: "struct".', t); tipoPronto = especificadorStruct(t, defs); break;
        case 'enum': if (base || tipoPronto) erro('Tipo duplicado: "enum".', t); tipoPronto = especificadorEnum(t, defs); break;
        default: if (base || tipoPronto) erro(`Tipo duplicado: "${t.v}".`, t); base = t.v;
      }
    }
    if (tipoPronto) {
      if (uns !== null) erro('struct, enum e typedef não podem ser unsigned/signed.', t0);
      return { tipo: tipoPronto, constante, estatico, typedef: ehTypedef, defs };
    }
    if (!base) { if (uns !== null) base = 'int'; else erro('Tipo esperado (int, char, void, struct…).', t0); }
    let tipo;
    if (base === 'char') { if (uns === false) erro('signed char não é suportado: char tem 8 bits sem sinal.', t0); tipo = T.char; }
    else if (base === 'int') tipo = uns ? T.uint : T.int;
    else { if (uns !== null) erro('void não pode ser unsigned/signed.', t0); tipo = T.void; }
    return { tipo, constante, estatico, typedef: ehTypedef, defs };
  }
  /** Registra os nomes de um "typedef …;" (sem gerar variáveis). */
  function registrarTypedef(e, d) {
    if (d.tipo.k === 'func') erro('typedef de função não é suportado (ponteiros para função não existem).', d.tok);
    if (typedefs.has(d.nome)) erro(`typedef "${d.nome}" já foi declarado.`, d.tok);
    typedefs.set(d.nome, d.tipo);
  }

  /** Declarador: ponteiros, nome, vetores ou parâmetros de função. */
  function declarador(tipoBase, abstrato = false) {
    let tipo = tipoBase;
    while (eh('*')) { prox(); tipo = ptr(tipo); while (eh('const') || eh('volatile')) prox(); }
    let nomeTok = null;
    if (ver().k === 'id') nomeTok = prox();
    else if (!abstrato) erro(`Nome esperado na declaração, encontrado "${ver().v}".`);
    if (eh('(') && !abstrato) {
      prox();
      const params = [];
      if (eh('void') && eh(')', 1)) { prox(); }
      else if (!eh(')')) {
        do {
          if (eh('...')) erro('Funções com número variável de argumentos não são suportadas.');
          const e = especificadores();
          const d = declarador(e.tipo);
          let pt = d.tipo;
          if (pt.k === 'array') pt = ptr(pt.of);     // vetor como parâmetro vira ponteiro
          if (pt.k === 'void') erro('Parâmetro não pode ser void.', d.tok);
          if (pt.k === 'struct') erro(`Parâmetro "${d.nome}" do tipo struct por valor não é suportado; passe um ponteiro (${nomeTipo(pt)} *${d.nome}).`, d.tok);
          if (e.defs.length) erro('Defina a struct/enum fora da lista de parâmetros.', d.tok);
          params.push({ nome: d.nome, tipo: pt, tok: d.tok });
        } while (eh(',') && prox());
      }
      espera(')');
      return { nome: nomeTok.v, tok: nomeTok, tipo: { k: 'func', ret: tipo, params } };
    }
    const dims = [];
    while (eh('[')) {
      const tk = prox();
      if (eh(']')) { prox(); dims.push(null); continue; }
      const e = expressao();
      espera(']');
      dims.push({ e, tok: tk });
    }
    for (let i = dims.length - 1; i >= 0; i--) tipo = { k: 'array', of: tipo, n: dims[i] ? dims[i].e : null, tokN: dims[i]?.tok };
    return { nome: nomeTok?.v, tok: nomeTok || ver(), tipo };
  }

  /** Inicializador: expressão ou { lista } ou "texto". */
  function inicializador() {
    if (eh('{')) {
      const t = prox(), itens = [];
      while (!eh('}')) {
        itens.push(inicializador());
        if (!eh('}')) espera(',');
      }
      espera('}');
      return { n: 'lista', itens, tok: t };
    }
    return atribuicao();
  }

  // ----------------------------------------------------------- expressões
  const BIN = [
    ['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%'],
  ];
  function expressao() {
    const e = atribuicao();
    if (eh(',')) erro('O operador vírgula não é suportado em expressões.');
    return e;
  }
  function atribuicao() {
    const a = condicional();
    const t = ver();
    if (t.k === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='].includes(t.v)) {
      prox();
      return { n: 'atr', op: t.v, a, b: atribuicao(), tok: t };
    }
    return a;
  }
  function condicional() {
    const c = binaria(0);
    if (eh('?')) {
      const t = prox(); const a = expressao(); espera(':'); const b = condicional();
      return { n: 'cond', c, a, b, tok: t };
    }
    return c;
  }
  function binaria(nivel) {
    if (nivel === BIN.length) return unaria();
    let a = binaria(nivel + 1);
    while (ver().k === 'op' && BIN[nivel].includes(ver().v)) {
      const t = prox();
      a = { n: 'bin', op: t.v, a, b: binaria(nivel + 1), tok: t };
    }
    return a;
  }
  function unaria() {
    const t = ver();
    if (t.k === 'op' && (t.v === '++' || t.v === '--')) { prox(); return { n: 'pre', op: t.v, e: unaria(), tok: t }; }
    if (t.k === 'op' && ['-', '+', '!', '~', '*', '&'].includes(t.v)) { prox(); return { n: 'un', op: t.v, e: unaria(), tok: t }; }
    if (t.k === 'kw' && t.v === 'sizeof') {
      prox();
      if (eh('(') && comecaTipo(1)) {
        prox(); const e = especificadores(); const d = declarador(e.tipo, true); espera(')');
        return { n: 'sizeof', t: d.tipo, tok: t };
      }
      return { n: 'sizeofe', e: unaria(), tok: t };
    }
    if (eh('(') && comecaTipo(1)) {
      prox(); const e = especificadores(); const d = declarador(e.tipo, true); espera(')');
      return { n: 'cast', t: d.tipo, e: unaria(), tok: t };
    }
    return posfixa();
  }
  function posfixa() {
    let e = primaria();
    for (;;) {
      const t = ver();
      if (eh('[')) { prox(); const i = expressao(); espera(']'); e = { n: 'idx', a: e, i, tok: t }; }
      else if (eh('(')) {
        if (e.n !== 'id') erro('Só é possível chamar funções pelo nome (ponteiros para função não são suportados).', t);
        prox();
        const args = [];
        if (!eh(')')) { do { args.push(atribuicao()); } while (eh(',') && prox()); }
        espera(')');
        e = { n: 'chamada', nome: e.nome, args, tok: e.tok };
      }
      else if (eh('++') || eh('--')) { prox(); e = { n: 'pos', op: t.v, e, tok: t }; }
      else if (eh('.') || eh('->')) {
        prox();
        const nt = ver();
        if (nt.k !== 'id') erro(`Nome de campo esperado depois de "${t.v}".`, nt);
        prox();
        e = { n: 'campo', a: e, nome: nt.v, seta: t.v === '->', tok: t };
      }
      else return e;
    }
  }
  function primaria() {
    const t = ver();
    if (t.k === 'num') { prox(); return { n: 'num', v: t.v, tok: t }; }
    if (t.k === 'str') { prox(); return { n: 'str', v: t.v, tok: t }; }
    if (t.k === 'id') { prox(); return { n: 'id', nome: t.v, tok: t }; }
    if (eh('(')) { prox(); const e = expressao(); espera(')'); return e; }
    verificarSuportado(t);
    erro(t.k === 'eof' ? 'Expressão incompleta no fim do arquivo.' : `Expressão esperada, encontrado "${t.v}".`, t);
  }

  // ----------------------------------------------------------- comandos
  function bloco() {
    const t = espera('{');
    const corpo = [];
    while (!eh('}')) { if (ver().k === 'eof') erro('Bloco sem "}" de fechamento.', t); corpo.push(comando()); }
    espera('}');
    return { n: 'bloco', corpo, tok: t };
  }
  function declaracaoLocal() {
    const t = ver();
    const e = especificadores();
    const decls = [];
    if (eh(';') && (e.defs.length || e.tipo.k === 'struct')) { prox(); return { n: 'decl', decls, defs: e.defs, tok: t }; }   // só define/declara struct ou enum
    if (e.typedef) {
      do registrarTypedef(e, declarador(e.tipo)); while (eh(',') && prox());
      espera(';');
      return { n: 'decl', decls, defs: e.defs, tok: t };
    }
    do {
      const d = declarador(e.tipo);
      if (d.tipo.k === 'func') erro('Funções não podem ser declaradas dentro de funções.', d.tok);
      let init = null;
      if (eh('=')) { prox(); init = inicializador(); }
      decls.push({ nome: d.nome, tipo: d.tipo, init, tok: d.tok, constante: e.constante, estatico: e.estatico });
    } while (eh(',') && prox());
    espera(';');
    return { n: 'decl', decls, defs: e.defs, tok: t };
  }
  function comando() {
    const t = ver();
    verificarSuportado(t);
    if (eh('{')) return bloco();
    if (comecaTipo()) return declaracaoLocal();
    if (eh(';')) { prox(); return { n: 'vazio', tok: t }; }
    if (eh('if')) {
      prox(); espera('('); const c = expressao(); espera(')');
      const entao = comando();
      let senao = null;
      if (eh('else')) { prox(); senao = comando(); }
      return { n: 'if', c, entao, senao, tok: t };
    }
    if (eh('while')) { prox(); espera('('); const c = expressao(); espera(')'); return { n: 'while', c, corpo: comando(), tok: t }; }
    if (eh('do')) {
      prox(); const corpo = comando(); espera('while'); espera('('); const c = expressao(); espera(')'); espera(';');
      return { n: 'do', c, corpo, tok: t };
    }
    if (eh('for')) {
      prox(); espera('(');
      let ini = null;
      if (comecaTipo()) ini = declaracaoLocal();
      else { if (!eh(';')) ini = { n: 'expr', e: expressao(), tok: ver() }; espera(';'); }
      const c = eh(';') ? null : expressao(); espera(';');
      const passo = eh(')') ? null : expressao(); espera(')');
      return { n: 'for', ini, c, passo, corpo: comando(), tok: t };
    }
    if (eh('switch')) { prox(); espera('('); const c = expressao(); espera(')'); return { n: 'switch', c, corpo: comando(), tok: t }; }
    if (eh('case')) { prox(); const e = condicional(); espera(':'); return { n: 'case', e, tok: t }; }
    if (eh('default')) { prox(); espera(':'); return { n: 'default', tok: t }; }
    if (eh('return')) { prox(); const e = eh(';') ? null : expressao(); espera(';'); return { n: 'return', e, tok: t }; }
    if (eh('break')) { prox(); espera(';'); return { n: 'break', tok: t }; }
    if (eh('continue')) { prox(); espera(';'); return { n: 'continue', tok: t }; }
    if (eh('asm')) {
      prox(); espera('(');
      const s = ver(); if (s.k !== 'str') erro('asm espera um texto entre aspas: asm("LDA #1");', s);
      prox(); espera(')'); espera(';');
      return { n: 'asm', texto: s.v, tok: t };
    }
    const e = expressao();
    espera(';');
    return { n: 'expr', e, tok: t };
  }

  // ----------------------------------------------------------- programa
  const externos = [];
  while (ver().k !== 'eof') {
    const t = ver();
    if (eh(';')) { prox(); continue; }
    if (!comecaTipo()) {
      verificarSuportado(t);
      erro(`Declaração esperada no nível global (tipo como int, char ou void), encontrado "${t.v}".`, t);
    }
    const e = especificadores();
    if (e.defs.length) externos.push({ n: 'defs', defs: e.defs, tok: t });
    if (eh(';') && (e.defs.length || e.tipo.k === 'struct')) { prox(); continue; }   // struct P { … };  struct P;  enum { … };
    if (e.typedef) {
      do registrarTypedef(e, declarador(e.tipo)); while (eh(',') && prox());
      espera(';');
      continue;
    }
    const d = declarador(e.tipo);
    if (d.tipo.k === 'func') {
      if (d.tipo.ret.k === 'struct') erro(`Função "${d.nome}" não pode retornar struct por valor; devolva um ponteiro ou preencha uma struct recebida por ponteiro.`, d.tok);
      if (eh('{')) { externos.push({ n: 'funcao', nome: d.nome, tipo: d.tipo, corpo: bloco(), tok: d.tok }); continue; }
      espera(';');
      externos.push({ n: 'prototipo', nome: d.nome, tipo: d.tipo, tok: d.tok });
      continue;
    }
    const decls = [];
    let dd = d;
    for (;;) {
      let init = null;
      if (eh('=')) { prox(); init = inicializador(); }
      decls.push({ nome: dd.nome, tipo: dd.tipo, init, tok: dd.tok, constante: e.constante });
      if (!eh(',')) break;
      prox(); dd = declarador(e.tipo);
    }
    espera(';');
    externos.push({ n: 'global', decls, tok: t });
  }
  return { n: 'programa', externos };
}


// ===== src/compiler/sema.js =====
// =============================================================================
// Wakatta C — Análise semântica (AST → AST anotada)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Etapa 3 do pipeline:
//  • resolve nomes (escopos global, de função e de bloco);
//  • calcula o tipo de cada expressão (promoção para int, aritmética de ponteiros);
//  • avalia expressões constantes (dobra de constantes);
//  • calcula o leiaute das structs (deslocamento de cada campo, sem alinhamento);
//  • registra as constantes de enum e os rótulos case/default de cada switch;
//  • verifica l-values, const, número de argumentos, break/continue fora de laço;
//  • organiza o quadro de pilha de cada função (parâmetros e variáveis locais).
// =============================================================================


/** Tipo do valor (vetor decai para ponteiro). */
const decai = (t) => t.k === 'array' ? ptr(t.of) : t;
const promover = (t) => (t.k === 'char') ? T.int : t;

function analisarSemantica(ast) {
  const globais = new Map();       // nome → símbolo
  const ordemGlobais = [];         // variáveis globais (inclui estáticos locais)
  const funcoes = new Map();       // nome → símbolo de função
  const strings = [];              // literais de texto
  const erro = (msg, tok) => { throw new ErroC(msg, tok); };

  // --------------------------------------------------------------- constantes
  function avaliarConst(e) { anotar(e, null); return e.const; }
  function exigirConst(e, oque) {
    const v = avaliarConst(e);
    if (v === undefined) erro(`${oque} precisa ser uma constante.`, e.tok);
    return v;
  }
  function resolverDims(t, tok) {
    if (t.k === 'array') {
      resolverDims(t.of, tok);
      if (t.n !== null && typeof t.n === 'object') {
        const v = exigirConst(t.n, 'O tamanho do vetor');
        if (v <= 0) erro('O tamanho do vetor deve ser positivo.', t.tokN || tok);
        t.n = v;
      }
    }
    return t;
  }

  // --------------------------------------------------------------- struct e enum
  /** Garante que t (ou o elemento do vetor t) não é uma struct só declarada. */
  function exigirCompleto(t, tok, oque = 'Esta operação') {
    let b = t;
    while (b.k === 'array') b = b.of;
    if (b.k === 'struct' && b.tam === undefined)
      erro(`${oque} exige a struct ${b.tag} completa, mas ela só foi declarada (falta "struct ${b.tag} { … };" antes deste ponto).`, tok);
  }
  function completarStruct(st) {
    let off = 0;
    const nomes = new Set();
    st.campos = [];
    for (const c of st.def.campos) {
      if (nomes.has(c.nome)) erro(`Campo "${c.nome}" repetido na struct ${st.tag}.`, c.tok);
      nomes.add(c.nome);
      if (c.tipo.k === 'void') erro(`Campo "${c.nome}" não pode ser void.`, c.tok);
      if (c.tipo === st || (c.tipo.k === 'array' && c.tipo.of === st))
        erro(`A struct ${st.tag} não pode conter a si mesma; use um ponteiro (struct ${st.tag} *${c.nome}).`, c.tok);
      resolverDims(c.tipo, c.tok);
      exigirCompleto(c.tipo, c.tok, `O campo "${c.nome}"`);
      for (let t = c.tipo; t.k === 'array'; t = t.of) if (t.n === null) erro(`O campo vetor "${c.nome}" precisa de tamanho.`, c.tok);
      st.campos.push({ nome: c.nome, tipo: c.tipo, off });
      off += tamanho(c.tipo);
    }
    if (off > 256) erro(`A struct ${st.tag} tem ${off} bytes; o limite é 256 bytes por struct.`, st.def.tok);
    st.tam = off;
  }
  /** Processa definições de struct e enum na ordem em que aparecem (escopo: Map local ou null = global). */
  function processarDefs(defs, escopo) {
    for (const d of defs || []) {
      if (d.n === 'structdef') { if (d.tipo.tam === undefined) completarStruct(d.tipo); continue; }
      let v = -1;
      for (const it of d.itens) {
        v = it.e ? exigirConst(it.e, `O valor de "${it.nome}"`) : (v + 1) & 0xFFFF;
        const sim = { cls: 'enumconst', nome: it.nome, t: T.int, valor: v & 0xFFFF, tok: it.tok };
        if (escopo) {
          if (escopo.has(it.nome)) erro(`"${it.nome}" já foi declarado neste bloco.`, it.tok);
          escopo.set(it.nome, sim);
        } else {
          if (globais.has(it.nome) || funcoes.has(it.nome)) erro(`"${it.nome}" já foi declarado.`, it.tok);
          globais.set(it.nome, sim);
        }
      }
    }
  }
  /** Anota um inicializador conforme o tipo de destino (vetores e structs aceitam chaves aninhadas). */
  function anotarInit(t, init, tok) {
    if (init.n === 'lista') {
      if (t.k === 'array') {
        if (t.n !== null && init.itens.length > t.n) erro(`Itens demais no inicializador (${init.itens.length} > ${t.n}).`, init.tok);
        init.itens.forEach(i => anotarInit(t.of, i, tok));
      } else if (t.k === 'struct') {
        exigirCompleto(t, tok, 'O inicializador');
        if (init.itens.length > t.campos.length) erro(`Itens demais no inicializador da struct ${t.tag} (${init.itens.length} > ${t.campos.length} campos).`, init.tok);
        init.itens.forEach((i, k) => anotarInit(t.campos[k].tipo, i, tok));
      } else erro('Chaves { } só inicializam vetores e structs.', init.tok);
      return;
    }
    if (init.n === 'str' && t.k === 'array' && t.of.k === 'char') return;
    if (t.k === 'array' || t.k === 'struct') erro(`Inicializador de ${nomeTipo(t)} precisa de chaves { } (uma chave para cada vetor ou struct interna).`, init.tok || tok);
    anotar(init, null);
  }

  // --------------------------------------------------------------- declarações globais
  function declararFuncao(f) {
    const ant = funcoes.get(f.nome) || (globais.has(f.nome) ? erro(`"${f.nome}" já foi declarado como variável.`, f.tok) : null);
    if (ant) {
      if (ant.t.params.length !== f.tipo.params.length) erro(`Declaração de "${f.nome}" incompatível com a anterior (número de parâmetros).`, f.tok);
      if (f.n === 'funcao') { if (ant.def) erro(`Função "${f.nome}" definida duas vezes.`, f.tok); ant.def = f; ant.t = f.tipo; }
      return ant;
    }
    const s = { cls: 'func', nome: f.nome, t: f.tipo, label: '_' + f.nome, def: f.n === 'funcao' ? f : null, tok: f.tok };
    funcoes.set(f.nome, s);
    return s;
  }
  function declararGlobal(d, label = '_' + d.nome) {
    if (globais.has(d.nome) || funcoes.has(d.nome)) erro(`"${d.nome}" já foi declarado.`, d.tok);
    if (d.tipo.k === 'void') erro(`Variável "${d.nome}" não pode ser void.`, d.tok);
    resolverDims(d.tipo, d.tok);
    exigirCompleto(d.tipo, d.tok, `A variável "${d.nome}"`);
    const s = { cls: 'global', nome: d.nome, t: d.tipo, label, constante: d.constante, init: d.init, tok: d.tok };
    inferirTamanho(s);
    globais.set(d.nome, s);
    ordemGlobais.push(s);
    return s;
  }
  function inferirTamanho(s) {
    if (s.t.k === 'array' && s.t.n === null) {
      if (!s.init) erro(`O vetor "${s.nome}" precisa de tamanho ou inicializador.`, s.tok);
      if (s.init.n === 'str') s.t.n = s.init.v.length + 1;
      else if (s.init.n === 'lista') s.t.n = s.init.itens.length;
      else erro(`Inicializador inválido para o vetor "${s.nome}".`, s.tok);
    }
  }

  let fn = null;            // função em análise
  let escopos = [];         // pilha de Map nome → símbolo
  let alvos = [];           // laços e switches abertos: {tipo: 'laco'|'switch', no}
  const dentroDeLaco = () => alvos.some(a => a.tipo === 'laco');

  const procurar = (nome) => {
    for (let i = escopos.length - 1; i >= 0; i--) if (escopos[i].has(nome)) return escopos[i].get(nome);
    return globais.get(nome) || funcoes.get(nome);
  };

  for (const x of ast.externos) {
    if (x.n === 'defs') processarDefs(x.defs, null);
    else if (x.n === 'funcao' || x.n === 'prototipo') declararFuncao(x);
    else for (const d of x.decls) declararGlobal(d);
  }

  // --------------------------------------------------------------- funções
  for (const s of funcoes.values()) {
    if (!s.def) continue;
    const f = s.def;
    fn = { sim: s, nome: s.nome, params: [], locais: 0, temChamadas: false };
    s.info = fn;
    escopos = [new Map()]; alvos = [];
    f.tipo.params.forEach((p, i) => {
      if (!p.nome) erro('Parâmetro sem nome na definição da função.', p.tok);
      if (escopos[0].has(p.nome)) erro(`Parâmetro "${p.nome}" repetido.`, p.tok);
      const ps = { cls: 'param', nome: p.nome, t: p.tipo, off: 2 * i };
      escopos[0].set(p.nome, ps); fn.params.push(ps);
    });
    comando(f.corpo, true);
    escopos = [];
  }

  function comando(c, corpoFuncao = false) {
    switch (c.n) {
      case 'bloco':
        if (!corpoFuncao) escopos.push(new Map());
        else escopos.push(new Map());
        for (const x of c.corpo) comando(x);
        escopos.pop();
        break;
      case 'decl':
        processarDefs(c.defs, escopos[escopos.length - 1]);
        for (const d of c.decls) declararLocal(d, c);
        break;
      case 'expr': anotar(c.e, fn); break;
      case 'if': cond(c.c); comando(c.entao); if (c.senao) comando(c.senao); break;
      case 'while': case 'do': cond(c.c); alvos.push({ tipo: 'laco' }); comando(c.corpo); alvos.pop(); break;
      case 'for':
        escopos.push(new Map());
        if (c.ini) comando(c.ini);
        if (c.c) cond(c.c);
        if (c.passo) anotar(c.passo, fn);
        alvos.push({ tipo: 'laco' }); comando(c.corpo); alvos.pop();
        escopos.pop();
        break;
      case 'return': {
        const ret = fn.sim.t.ret;
        if (c.e) {
          if (ret.k === 'void') erro(`A função "${fn.nome}" é void e não pode retornar valor.`, c.tok);
          anotar(c.e, fn);
          verificarAtribuivel(ret, c.e, c.tok);
        } else if (ret.k !== 'void') erro(`A função "${fn.nome}" deve retornar um valor (${nomeTipo(ret)}).`, c.tok);
        break;
      }
      case 'switch': {
        anotar(c.c, fn);
        const t = decai(c.c.t);
        if (!ehInteiro(t)) erro(`switch exige expressão inteira (int ou char), mas recebeu ${nomeTipo(t)}.`, c.c.tok || c.tok);
        c.casos = []; c.padrao = null;
        alvos.push({ tipo: 'switch', no: c }); comando(c.corpo); alvos.pop();
        break;
      }
      case 'case': case 'default': {
        let sw = null;
        for (let i = alvos.length - 1; i >= 0; i--) if (alvos[i].tipo === 'switch') { sw = alvos[i].no; break; }
        if (!sw) erro(`${c.n} fora de um switch.`, c.tok);
        if (c.n === 'default') {
          if (sw.padrao) erro('switch com dois rótulos default.', c.tok);
          sw.padrao = c;
        } else {
          c.valor = exigirConst(c.e, 'O valor do case');
          const rep = sw.casos.find(k => k.valor === c.valor);
          if (rep) erro(`case ${c.valor << 16 >> 16} repetido (já usado na linha ${rep.tok.linha}).`, c.tok);
          sw.casos.push(c);
        }
        break;
      }
      case 'break':
        if (!alvos.length) erro('break fora de um laço ou switch.', c.tok);
        break;
      case 'continue':
        if (!dentroDeLaco()) erro('continue fora de um laço.', c.tok);
        break;
      case 'asm': case 'vazio': break;
      default: erro(`Comando desconhecido (${c.n}).`, c.tok);
    }
  }
  function cond(e) {
    anotar(e, fn);
    const t = decai(e.t);
    if (!ehInteiro(t) && t.k !== 'ptr') erro('Condição deve ser inteira ou ponteiro.', e.tok);
  }

  function declararLocal(d, c) {
    const esc = escopos[escopos.length - 1];
    if (esc.has(d.nome)) erro(`"${d.nome}" já foi declarado neste bloco.`, d.tok);
    if (d.tipo.k === 'void') erro(`Variável "${d.nome}" não pode ser void.`, d.tok);
    resolverDims(d.tipo, d.tok);
    exigirCompleto(d.tipo, d.tok, `A variável "${d.nome}"`);
    if (d.tipo.k === 'array' || d.estatico) {
      // vetores locais e variáveis static ficam em memória estática (ver documentação)
      if (d.tipo.k === 'array' && d.init && !d.estatico)
        erro(`Vetor local "${d.nome}" com inicializador não é suportado: declare-o global, use "static" ou preencha com um laço.`, d.tok);
      const s = { cls: 'global', nome: d.nome, t: d.tipo, label: `_${fn.nome}__${d.nome}_${ordemGlobais.length}`, constante: d.constante, init: d.init, tok: d.tok, local: true };
      inferirTamanho(s);
      if (d.init) anotarInit(d.tipo, d.init, d.tok);
      ordemGlobais.push(s);
      esc.set(d.nome, s);
      d.sim = s; d.estaticoInit = true;
      return;
    }
    const s = { cls: 'local', nome: d.nome, t: d.tipo, off: fn.locais, constante: d.constante };
    fn.locais += tamanho(d.tipo);
    if (fn.locais > 200) erro('Variáveis locais demais para a pilha de 256 bytes (máx. ~200 bytes por função).', d.tok);
    if (d.init) {
      if (d.tipo.k === 'struct') erro(`struct local "${d.nome}" com inicializador não é suportada: use "static" ou atribua campo a campo.`, d.tok);
      if (d.init.n === 'lista') erro('Inicializador com chaves só é permitido para vetores e structs.', d.tok);
      anotar(d.init, fn);
      verificarAtribuivel(d.tipo, d.init, d.tok);
    }
    esc.set(d.nome, s);
    d.sim = s;
  }

  function verificarAtribuivel(destino, e, tok) {
    const o = decai(e.t);
    if (destino.k === 'array') erro('Não é possível atribuir a um vetor inteiro.', tok);
    if (destino.k === 'struct' || o.k === 'struct')
      erro('Uma struct inteira só pode ser copiada com "a = b" (mesmo tipo); para passar ou devolver structs use ponteiros (&s, struct P *p).', tok);
    if (o.k === 'void') erro('Expressão void não tem valor.', tok);
    if (ehInteiro(destino) && o.k === 'ptr' && e.const === undefined)
      erro(`Atribuição de ponteiro (${nomeTipo(o)}) a inteiro (${nomeTipo(destino)}) exige conversão explícita.`, tok);
  }

  // --------------------------------------------------------------- expressões
  function ehLvalue(e) {
    return (e.n === 'id' && e.sim && e.sim.cls !== 'func' && e.sim.cls !== 'enumconst') || (e.n === 'un' && e.op === '*') || e.n === 'idx' || e.n === 'campo';
  }
  function exigirLvalue(e, oque) {
    if (!ehLvalue(e)) erro(`${oque}: o operando precisa ser uma variável, elemento de vetor, campo de struct ou *ponteiro.`, e.tok);
    if (e.t.k === 'array') erro(`${oque}: vetores não podem ser modificados como um todo.`, e.tok);
    let r = e;                                    // a.b.c, v[2].x … : a raiz é const?
    while ((r.n === 'campo' && !r.seta) || (r.n === 'idx' && r.a.t.k === 'array')) r = r.a;
    if (r.n === 'id' && r.sim.constante) erro(`"${r.nome}" é const e não pode ser modificado.`, e.tok);
  }

  /** Anota e com tipo (e.t), símbolo (e.sim) e valor constante (e.const). */
  function anotar(e, f) {
    switch (e.n) {
      case 'num': e.t = e.v > 32767 ? T.uint : T.int; e.const = e.v & 0xFFFF; if (e.v > 0xFFFF) erro('Número maior que 65535 não cabe em 16 bits.', e.tok); break;
      case 'str': e.t = ptr(T.char); e.label = `__str${strings.length}`; strings.push(e); break;
      case 'id': {
        const s = procurar(e.nome);
        if (!s) erro(`"${e.nome}" não foi declarado.`, e.tok);
        if (s.cls === 'func') erro(`"${e.nome}" é uma função; para chamá-la use ${e.nome}(…).`, e.tok);
        if ((s.cls === 'local' || s.cls === 'param') && !f) erro(`"${e.nome}" não é constante.`, e.tok);
        e.sim = s; e.t = s.t;
        if (s.cls === 'enumconst') e.const = s.valor;
        break;
      }
      case 'un': {
        anotar(e.e, f);
        const t = decai(e.e.t);
        if (e.op === '*') {
          if (t.k !== 'ptr') erro(`Operador * exige ponteiro, mas o operando é ${nomeTipo(t)}.`, e.tok);
          if (t.to.k === 'void') erro('Não é possível acessar o conteúdo de um ponteiro void*.', e.tok);
          e.t = t.to;
        } else if (e.op === '&') {
          if (!ehLvalue(e.e)) erro('Operador & exige uma variável ou elemento de vetor.', e.tok);
          e.t = e.e.t.k === 'array' ? ptr(e.e.t.of) : ptr(e.e.t);
          if (e.e.n === 'id' && e.e.sim.cls === 'global') e.addrLabel = e.e.sim.label;
        } else {
          if (!ehInteiro(t) && !(e.op === '!' && t.k === 'ptr')) erro(`Operador ${e.op} exige operando inteiro.`, e.tok);
          e.t = e.op === '!' ? T.int : promover(t);
          const v = e.e.const;
          if (v !== undefined) e.const = (e.op === '-' ? -v : e.op === '~' ? ~v : e.op === '!' ? (v ? 0 : 1) : v) & 0xFFFF;
        }
        break;
      }
      case 'bin': {
        anotar(e.a, f); anotar(e.b, f);
        const ta = decai(e.a.t), tb = decai(e.b.t), op = e.op;
        if (ta.k === 'void' || tb.k === 'void') erro('Expressão void não tem valor.', e.tok);
        if (ta.k === 'struct' || tb.k === 'struct') erro(`Operador ${op} não se aplica a struct; use os campos (s.x).`, e.tok);
        if (op === '&&' || op === '||') { e.t = T.int; }
        else if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
          e.t = T.int;
          e.uns = ta.k === 'ptr' || tb.k === 'ptr' || (ta.k === 'int' && ta.uns) || (tb.k === 'int' && tb.uns);
        } else if (op === '+' || op === '-') {
          if (ta.k === 'ptr' && tb.k === 'ptr') {
            if (op === '+') erro('Não é possível somar dois ponteiros.', e.tok);
            e.t = T.int; e.difPtr = tamanho(ta.to);
          } else if (ta.k === 'ptr' || tb.k === 'ptr') {
            if (tb.k === 'ptr' && op === '-') erro('Inteiro − ponteiro não é válido.', e.tok);
            if (tb.k === 'ptr') { const x = e.a; e.a = e.b; e.b = x; }   // normaliza: ponteiro à esquerda
            const tp = decai(e.a.t);
            if (tp.to.k === 'void') erro('Aritmética com void* não é permitida.', e.tok);
            e.t = tp; e.escala = tamanho(tp.to);
          } else e.t = tipoAritmetico(ta, tb);
        } else {
          if (!ehInteiro(ta) || !ehInteiro(tb)) erro(`Operador ${op} exige operandos inteiros.`, e.tok);
          e.t = (op === '<<' || op === '>>') ? promover(ta) : tipoAritmetico(ta, tb);
        }
        dobrar(e);
        break;
      }
      case 'atr': {
        anotar(e.a, f); anotar(e.b, f);
        exigirLvalue(e.a, 'Atribuição');
        if (e.a.t.k === 'struct') {
          // cópia de struct inteira: a = b, do mesmo tipo, com b endereçável
          if (e.op !== '=') erro(`Operador ${e.op} não se aplica a struct.`, e.tok);
          if (e.b.t !== e.a.t) erro(`Cópia de struct exige o mesmo tipo dos dois lados (${nomeTipo(e.a.t)} = ${nomeTipo(decai(e.b.t))}).`, e.tok);
          if (!ehLvalue(e.b)) erro('Cópia de struct: o lado direito precisa ser uma variável, elemento ou campo (não uma expressão).', e.tok);
          e.t = e.a.t; e.copia = tamanho(e.a.t);
          break;
        }
        verificarAtribuivel(e.a.t, e.b, e.tok);
        if (e.op !== '=' && e.a.t.k === 'ptr' && !['+=', '-='].includes(e.op)) erro(`Operador ${e.op} não se aplica a ponteiros.`, e.tok);
        e.t = e.a.t;
        break;
      }
      case 'cond': {
        anotar(e.c, f); anotar(e.a, f); anotar(e.b, f);
        const ta = decai(e.a.t), tb = decai(e.b.t);
        if (ta.k === 'struct' || tb.k === 'struct') erro('O operador ?: não aceita structs; use ponteiros (cond ? &a : &b).', e.tok);
        e.t = ta.k === 'ptr' ? ta : tb.k === 'ptr' ? tb : tipoAritmetico(ta, tb);
        if (e.c.const !== undefined && e.a.const !== undefined && e.b.const !== undefined) e.const = e.c.const ? e.a.const : e.b.const;
        break;
      }
      case 'chamada': {
        const s = funcoes.get(e.nome);
        if (!s) erro(globais.has(e.nome) ? `"${e.nome}" é uma variável, não uma função.` : `Função "${e.nome}" não declarada. Faltou #include <wakatta.h> (ou <wakatta_math.h>) ou um protótipo?`, e.tok);
        if (!f) erro('Chamada de função não é constante.', e.tok);
        const ps = s.t.params;
        if (e.args.length !== ps.length) erro(`${e.nome} espera ${ps.length} argumento(s), mas recebeu ${e.args.length}.`, e.tok);
        e.args.forEach((a, i) => { anotar(a, f); verificarAtribuivel(ps[i].tipo, a, a.tok); });
        e.sim = s; e.t = s.t.ret;
        f.temChamadas = true;
        break;
      }
      case 'idx': {
        // a[i]  ≡  *(a + i)
        anotar(e.a, f); anotar(e.i, f);
        let ta = decai(e.a.t), ti = decai(e.i.t);
        if (ti.k === 'ptr' && ehInteiro(ta)) { const x = e.a; e.a = e.i; e.i = x; ta = ti; ti = decai(e.i.t); }
        if (ta.k !== 'ptr') erro('Indexação [] exige vetor ou ponteiro.', e.tok);
        if (!ehInteiro(ti)) erro('O índice deve ser inteiro.', e.i.tok);
        if (ta.to.k === 'void') erro('Não é possível indexar void*.', e.tok);
        exigirCompleto(ta.to, e.tok, 'A indexação');
        e.t = alvoDe(e.a.t) || ta.to;
        e.t = ta.to;
        e.escala = tamanho(ta.to);
        break;
      }
      case 'pre': case 'pos': {
        anotar(e.e, f);
        exigirLvalue(e.e, e.op === '++' ? 'Incremento' : 'Decremento');
        e.t = e.e.t;
        if (e.t.k === 'struct') erro(`${e.op} não se aplica a struct.`, e.tok);
        if (e.t.k === 'ptr') exigirCompleto(e.t.to, e.tok, `${e.op} em ponteiro`);
        if (e.t.k === 'ptr' && e.t.to.k === 'void') erro('++/-- em void* não é permitido.', e.tok);
        break;
      }
      case 'cast': {
        anotar(e.e, f);
        resolverDims(e.t, e.tok);
        if (e.t.k === 'array') erro('Conversão para vetor não é permitida.', e.tok);
        if (e.t.k === 'struct' || decai(e.e.t).k === 'struct') erro('Conversão de/para struct não é permitida (converta ponteiros: (struct P*)p).', e.tok);
        if (e.e.const !== undefined && e.t.k !== 'void') e.const = e.t.k === 'char' ? e.e.const & 0xFF : e.e.const;
        break;
      }
      case 'sizeof': resolverDims(e.t, e.tok); exigirCompleto(e.t, e.tok, 'sizeof'); e.const = tamanho(e.t); e.t = T.uint; break;
      case 'sizeofe': anotar(e.e, f); exigirCompleto(e.e.t, e.tok, 'sizeof'); e.const = tamanho(e.e.t); e.t = T.uint; break;
      case 'campo': {
        anotar(e.a, f);
        let st;
        if (e.seta) {
          const ta = decai(e.a.t);
          if (ta.k !== 'ptr' || ta.to.k !== 'struct')
            erro(ta.k === 'struct' ? `"->" exige ponteiro para struct; para uma variável struct use "." (${e.a.nome || 's'}.${e.nome}).` : `"->" exige ponteiro para struct, mas o operando é ${nomeTipo(ta)}.`, e.tok);
          st = ta.to;
        } else {
          if (e.a.t.k !== 'struct') {
            const ta = decai(e.a.t);
            erro(ta.k === 'ptr' && ta.to.k === 'struct' ? `"." exige uma struct, mas o operando é um ponteiro; use "->" (${e.a.nome || 'p'}->${e.nome}).` : `"." exige uma struct, mas o operando é ${nomeTipo(ta)}.`, e.tok);
          }
          st = e.a.t;
        }
        exigirCompleto(st, e.tok, `O acesso ao campo "${e.nome}"`);
        const c = st.campos.find(k => k.nome === e.nome);
        if (!c) erro(`A struct ${st.tag} não tem o campo "${e.nome}" (campos: ${st.campos.map(k => k.nome).join(', ')}).`, e.tok);
        e.t = c.tipo; e.off = c.off;
        break;
      }
      case 'lista': erro('Lista entre chaves só é permitida em inicializadores de vetor.', e.tok); break;
      default: erro(`Expressão desconhecida (${e.n}).`, e.tok);
    }
    return e;
  }
  function tipoAritmetico(a, b) {
    const pa = promover(a), pb = promover(b);
    return (pa.uns && pa.k === 'int') || (pb.uns && pb.k === 'int') ? T.uint : T.int;
  }
  /** Dobra de constantes em operações binárias. */
  function dobrar(e) {
    const a = e.a.const, b = e.b.const;
    if (a === undefined || b === undefined || e.escala || e.difPtr) return;
    const sa = (e.t.uns || e.uns) ? a : (a << 16 >> 16), sb = (e.t.uns || e.uns) ? b : (b << 16 >> 16);
    let v;
    switch (e.op) {
      case '+': v = sa + sb; break; case '-': v = sa - sb; break; case '*': v = sa * sb; break;
      case '/': if (!sb) erro('Divisão por zero em expressão constante.', e.tok); v = Math.trunc(sa / sb); break;
      case '%': if (!sb) erro('Divisão por zero em expressão constante.', e.tok); v = sa % sb; break;
      case '&': v = a & b; break; case '|': v = a | b; break; case '^': v = a ^ b; break;
      case '<<': v = a << b; break; case '>>': v = e.t.uns ? a >>> b : sa >> b; break;
      case '==': v = +(a === b); break; case '!=': v = +(a !== b); break;
      case '<': v = +(sa < sb); break; case '>': v = +(sa > sb); break;
      case '<=': v = +(sa <= sb); break; case '>=': v = +(sa >= sb); break;
      case '&&': v = +(a && b); break; case '||': v = +(a || b); break;
      default: return;
    }
    e.const = v & 0xFFFF;
  }

  // inicializadores globais
  for (const s of ordemGlobais) {
    if (!s.init || s.local) continue;
    anotarInit(s.t, s.init, s.tok);
  }

  const main = funcoes.get('main');
  if (!main || !main.def) erro('O programa precisa de uma função main().', { linha: 1, coluna: 1 });

  return { globais: ordemGlobais, funcoes, strings };
}


// ===== src/compiler/codegen.js =====
// =============================================================================
// Wakatta C — Gerador de código (AST anotada → Wakatta Assembly)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Etapa 4 do pipeline. Convenções (documentadas em docs/15-wakatta-c):
//  • valor de expressão em A (byte baixo) e X (byte alto); char tem X = 0;
//  • temporários empilhados na pilha de hardware (PHX, PHA);
//  • argumentos empilhados da direita para a esquerda, 2 bytes cada;
//    quem chama remove os argumentos depois do JSR;
//  • variáveis locais e parâmetros acessados pelo modo relativo à pilha (n,S);
//  • retorno em A/X; Y e a página zero $00–$1F são temporários do runtime;
//  • campos de struct: endereço da struct + deslocamento do campo; quando a
//    struct é global (ou local) o endereço é fixo e o acesso é direto;
//  • switch: cadeia de comparações seguida de saltos para os rótulos case.
// =============================================================================



const h4 = (v) => '$' + (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
const lo = (v) => '#$' + (v & 0xFF).toString(16).toUpperCase().padStart(2, '0');
const hi = (v) => '#$' + ((v >> 8) & 0xFF).toString(16).toUpperCase().padStart(2, '0');
const eh8 = (t) => t.k === 'char';
const RAM_INICIO = 0x0300, RAM_FIM = 0x5FFF;

function gerarCodigo(sem, opcoes = {}) {
  const linhas = [];
  const usados = new Set();        // ajudantes do runtime utilizados
  let nRot = 0, profundidade = 0, fn = null, rotRet = '';
  const lacos = [];                // {cont, fim}
  const erro = (msg, tok) => { throw new ErroC(msg, tok); };
  const emit = (s) => linhas.push('        ' + s);
  const rotulo = (r) => linhas.push(r + ':');
  const novo = (p = 'L') => `${p}${nRot++}`;
  const comentario = (s) => linhas.push('; ' + s);

  // ------------------------------------------------------------ pilha / variáveis
  const offLocal = (s) => profundidade + 1 + s.off;
  const offParam = (s) => profundidade + 1 + fn.locais + 2 + s.off;
  const offDe = (s) => s.cls === 'local' ? offLocal(s) : offParam(s);
  function empilhar() { emit('PHX'); emit('PHA'); profundidade += 2; }
  function descartar(n) {
    // remove n bytes da pilha preservando A e X
    if (n <= 0) return;
    if (n <= 4) for (let i = 0; i < n; i++) emit('PLY');
    else { emit('STA __t0'); emit('STX __t1'); emit('TSX'); emit('TXA'); emit('CLC'); emit(`ADC #${n}`); emit('TAX'); emit('TXS'); emit('LDA __t0'); emit('LDX __t1'); }
  }
  function carregarConst(v) { emit(`LDA ${lo(v)}`); emit(`LDX ${hi(v)}`); }

  function carregarVar(s, t) {
    if (s.cls === 'global') {
      if (t.k === 'array') { emit(`LDA #<${s.label}`); emit(`LDX #>${s.label}`); return; }
      emit(`LDA ${s.label}`);
      if (eh8(t)) emit('LDX #0'); else emit(`LDX ${s.label}+1`);
      return;
    }
    const o = offDe(s);
    if (eh8(t)) { emit(`LDA ${o},S`); emit('LDX #0'); }
    else { emit(`LDA ${o + 1},S`); emit('TAX'); emit(`LDA ${o},S`); }
  }
  /** Grava A/X na variável; ao final A/X contém o valor gravado. */
  function armazenarVar(s, t) {
    if (s.cls === 'global') {
      emit(`STA ${s.label}`);
      if (eh8(t)) emit('LDX #0'); else emit(`STX ${s.label}+1`);
      return;
    }
    const o = offDe(s);
    emit(`STA ${o},S`);
    if (eh8(t)) emit('LDX #0');
    else { emit('TAY'); emit('TXA'); emit(`STA ${o + 1},S`); emit('TAX'); emit('TYA'); }
  }
  function enderecoVar(s) {
    if (s.cls === 'global') { emit(`LDA #<${s.label}`); emit(`LDX #>${s.label}`); return; }
    emit('TSX'); emit('TXA'); emit('CLC'); emit(`ADC #${offDe(s)}`); emit('LDX #$01');
  }

  // ------------------------------------------------------------ acesso indireto
  /** Endereço em A/X (+ deslocamento k no registrador Y) → valor em A/X. */
  function carregarIndireto(t, k = 0) {
    emit('STA __ptr'); emit('STX __ptr+1');
    if (eh8(t)) { emit(`LDY #${k}`); emit('LDA (__ptr),Y'); emit('LDX #0'); }
    else { emit(`LDY #${k + 1}`); emit('LDA (__ptr),Y'); emit('TAX'); emit('DEY'); emit('LDA (__ptr),Y'); }
  }
  /** Endereço no topo da pilha (2 bytes, + deslocamento k), valor em A/X → grava e mantém o valor em A/X. */
  function gravarIndiretoPilha(t, k = 0) {
    emit('STA __t2'); emit('STX __t3');
    emit('PLA'); emit('STA __ptr'); emit('PLA'); emit('STA __ptr+1'); profundidade -= 2;
    emit(`LDY #${k}`); emit('LDA __t2'); emit('STA (__ptr),Y');
    if (eh8(t)) emit('LDX #0');
    else { emit('INY'); emit('LDA __t3'); emit('STA (__ptr),Y'); emit('LDA __t2'); emit('LDX __t3'); }
  }
  /** A/X ← A/X + k (constante). */
  function somarConst(k) {
    if (k) { emit('CLC'); emit(`ADC ${lo(k)}`); emit('TAY'); emit('TXA'); emit(`ADC ${hi(k)}`); emit('TAX'); emit('TYA'); }
  }

  // ------------------------------------------------------------ endereços conhecidos na compilação
  /**
   * Localiza um l-value cujo endereço não depende de cálculo em tempo de execução:
   *  {fixo: 'rótulo+k'}  — global, campo de global, elemento de índice constante;
   *  {sim, k}            — variável local na pilha (acesso n,S), inclusive campos.
   * Retorna null quando é preciso calcular o endereço.
   */
  function localizar(e) {
    if (e.n === 'id') {
      if (e.sim.cls === 'global') return { label: e.sim.label, k: 0 };
      if (e.sim.cls === 'local') return { sim: e.sim, k: 0 };
      return null;
    }
    if (e.n === 'campo' && !e.seta) { const r = localizar(e.a); return r && { ...r, k: r.k + e.off }; }
    if (e.n === 'idx' && e.a.t.k === 'array' && e.i.const !== undefined) {
      const r = localizar(e.a); return r && { ...r, k: r.k + (e.i.const << 16 >> 16) * e.escala };
    }
    return null;
  }
  const textoFixo = (r, d = 0) => r.k + d ? `${r.label}+${r.k + d}` : r.label;
  function carregarDe(r, t) {
    if (r.label) {
      emit(`LDA ${textoFixo(r)}`);
      if (eh8(t)) emit('LDX #0'); else emit(`LDX ${textoFixo(r, 1)}`);
      return;
    }
    const o = offDe(r.sim) + r.k;
    if (eh8(t)) { emit(`LDA ${o},S`); emit('LDX #0'); }
    else { emit(`LDA ${o + 1},S`); emit('TAX'); emit(`LDA ${o},S`); }
  }
  function armazenarEm(r, t) {
    if (r.label) {
      emit(`STA ${textoFixo(r)}`);
      if (eh8(t)) emit('LDX #0'); else emit(`STX ${textoFixo(r, 1)}`);
      return;
    }
    const o = offDe(r.sim) + r.k;
    emit(`STA ${o},S`);
    if (eh8(t)) emit('LDX #0');
    else { emit('TAY'); emit('TXA'); emit(`STA ${o + 1},S`); emit('TAX'); emit('TYA'); }
  }
  /**
   * Gera o endereço "base" de um l-value em A/X e devolve um deslocamento k
   * a somar depois (usado no modo (__ptr),Y: p->x lê com LDY #deslocamento).
   */
  function genEnderecoBase(e, tam) {
    if (e.n === 'campo') {
      let k;
      if (e.seta) { gen(e.a); k = e.off; }
      else k = genEnderecoBase(e.a, tam) + e.off;
      if (k + tam - 1 <= 255) return k;
      somarConst(k); return 0;
    }
    genEndereco(e); return 0;
  }

  /** Vetor global pequeno indexado: acesso rápido com o modo absoluto,Y. */
  function vetorRapido(e) {
    // e: nó idx com base id de vetor global, sem precisar de mais de 256 bytes
    if (e.n !== 'idx' || e.a.n !== 'id' || e.a.sim.cls !== 'global' || e.a.t.k !== 'array') return null;
    const s = e.a.sim, esc = tamanho(e.a.t.of);
    if (esc > 2 || !ehInteiro(e.t)) return null;
    if (e.i.const !== undefined) return { s, esc, k: (e.i.const << 16 >> 16) * esc };
    if (e.a.t.n * esc > 256) return null;
    return { s, esc, i: e.i };
  }

  // ------------------------------------------------------------ expressões
  /** Gera e e deixa o valor em A/X. */
  function gen(e) {
    if (e.const !== undefined && e.n !== 'str') { carregarConst(e.const); return; }
    // vetor dentro de vetor (m[i]) ou de struct (s.nome): o "valor" é o endereço
    if (e.t && e.t.k === 'array' && (e.n === 'idx' || e.n === 'campo')) { genEndereco(e); return; }
    switch (e.n) {
      case 'str': emit(`LDA #<${e.label}`); emit(`LDX #>${e.label}`); return;
      case 'id': carregarVar(e.sim, e.t); return;
      case 'un': return genUnaria(e);
      case 'bin': return genBinaria(e);
      case 'atr': return genAtribuicao(e);
      case 'cond': {
        const lb = novo(), lf = novo();
        genCond(e.c, lb, false);
        gen(e.a); converter(e.a.t, e.t);
        emit(`JMP ${lf}`); rotulo(lb);
        gen(e.b); converter(e.b.t, e.t);
        rotulo(lf); return;
      }
      case 'chamada': return genChamada(e);
      case 'idx': {
        const r = vetorRapido(e);
        if (r) {
          if (r.k !== undefined) {
            emit(`LDA ${r.s.label}+${r.k}`);
            if (r.esc === 1) emit('LDX #0'); else emit(`LDX ${r.s.label}+${r.k + 1}`);
            return;
          }
          gen(r.i);
          if (r.esc === 2) emit('ASL A');
          emit('TAY');
          if (r.esc === 1) { emit(`LDA ${r.s.label},Y`); emit('LDX #0'); }
          else { emit(`LDX ${r.s.label}+1,Y`); emit(`LDA ${r.s.label},Y`); }
          return;
        }
        const loc = localizar(e);
        if (loc) { carregarDe(loc, e.t); return; }
        genEnderecoIdx(e);
        carregarIndireto(e.t);
        return;
      }
      case 'campo': {
        const loc = localizar(e);
        if (loc) { carregarDe(loc, e.t); return; }
        const k = genEnderecoBase(e, tamanho(e.t));
        carregarIndireto(e.t, k);
        return;
      }
      case 'pre': case 'pos': return genIncDec(e, false);
      case 'cast': gen(e.e); converter(e.e.t, e.t); return;
      case 'sizeof': case 'sizeofe': carregarConst(e.const); return;
    }
    erro(`Expressão não suportada pelo gerador (${e.n}).`, e.tok);
  }
  function converter(de, para) {
    if (para.k === 'char' && !eh8(de)) emit('LDX #0');
  }

  function genEnderecoIdx(e) {
    // endereço de a[i] = a + i*escala
    gen(e.a);
    if (e.i.const !== undefined) {
      const k = (e.i.const << 16 >> 16) * e.escala;
      if (k) { emit('CLC'); emit(`ADC ${lo(k)}`); emit('TAY'); emit('TXA'); emit(`ADC ${hi(k)}`); emit('TAX'); emit('TYA'); }
      return;
    }
    empilhar();
    gen(e.i);
    escalar(e.escala);
    emit('STA __t0'); emit('STX __t1');
    emit('PLA'); emit('CLC'); emit('ADC __t0'); emit('TAY'); emit('PLA'); emit('ADC __t1'); emit('TAX'); emit('TYA');
    profundidade -= 2;
  }
  function escalar(n) {
    if (n === 1) return;
    if (n === 2) { emit('STX __t1'); emit('ASL A'); emit('ROL __t1'); emit('LDX __t1'); return; }
    empilhar(); carregarConst(n); chamarAjudante('__mul16');
  }

  /** Endereço de um l-value em A/X. */
  function genEndereco(e) {
    if (e.n === 'id') return enderecoVar(e.sim);
    if (e.n === 'un' && e.op === '*') return gen(e.e);
    if (e.n === 'idx') return genEnderecoIdx(e);
    if (e.n === 'campo') {
      const r = localizar(e);
      if (r && r.label) { emit(`LDA #<(${textoFixo(r)})`); emit(`LDX #>(${textoFixo(r)})`); return; }
      if (e.seta) { gen(e.a); somarConst(e.off); return; }
      genEndereco(e.a); somarConst(e.off); return;
    }
    erro('Expressão não tem endereço.', e.tok);
  }

  function genUnaria(e) {
    switch (e.op) {
      case '*': {
        if (e.e.const !== undefined) {             // acesso direto a endereço fixo (registradores de E/S)
          emit(`LDA ${h4(e.e.const)}`);
          if (eh8(e.t)) emit('LDX #0'); else emit(`LDX ${h4(e.e.const + 1)}`);
          return;
        }
        gen(e.e); carregarIndireto(e.t); return;
      }
      case '&':
        if (e.addrLabel) { emit(`LDA #<${e.addrLabel}`); emit(`LDX #>${e.addrLabel}`); return; }
        return genEndereco(e.e);
      case '-':
        gen(e.e);
        emit('EOR #$FF'); emit('CLC'); emit('ADC #1'); emit('TAY'); emit('TXA'); emit('EOR #$FF'); emit('ADC #0'); emit('TAX'); emit('TYA');
        return;
      case '~': gen(e.e); emit('EOR #$FF'); emit('TAY'); emit('TXA'); emit('EOR #$FF'); emit('TAX'); emit('TYA'); return;
      case '+': gen(e.e); return;
      case '!': return genBooleano(e);
    }
  }

  function genBooleano(e) {
    const lf = novo(), le = novo();
    genCond(e, lf, false);
    emit('LDA #1'); emit(`BRA ${le}`);
    rotulo(lf); emit('LDA #0');
    rotulo(le); emit('LDX #0');
  }

  const genEsq = (x) => (x.n === '__ax' ? undefined : gen(x));
  const ARIT = { '+': ['CLC', 'ADC'], '-': ['SEC', 'SBC'], '&': [null, 'AND'], '|': [null, 'ORA'], '^': [null, 'EOR'] };

  function genBinaria(e) {
    const op = e.op;
    if (['==', '!=', '<', '>', '<=', '>=', '&&', '||'].includes(op)) return genBooleano(e);
    let b = e.b;
    if (ARIT[op]) {
      const [prep, ins] = ARIT[op];
      if (b.const !== undefined) {
        const k = e.escala ? (b.const << 16 >> 16) * e.escala : b.const;
        genEsq(e.a);
        if (prep) emit(prep);
        emit(`${ins} ${lo(k)}`); emit('TAY'); emit('TXA'); emit(`${ins} ${hi(k)}`); emit('TAX'); emit('TYA');
        if (eh8(e.a.t) && eh8(b.t) && ['&', '|', '^'].includes(op)) emit('LDX #0');
        return;
      }
      genEsq(e.a); empilhar(); gen(b);
      if (e.escala) escalar(e.escala);
      emit('STA __t0'); emit('STX __t1');
      emit('PLA'); if (prep) emit(prep); emit(`${ins} __t0`); emit('TAY'); emit('PLA'); emit(`${ins} __t1`); emit('TAX'); emit('TYA');
      profundidade -= 2;
      if (e.difPtr > 1) {
        // (p − q) / tamanho do elemento
        if ((e.difPtr & (e.difPtr - 1)) === 0) {
          for (let n = e.difPtr; n > 1; n >>= 1) { emit('TAY'); emit('TXA'); emit('CMP #$80'); emit('ROR A'); emit('TAX'); emit('TYA'); emit('ROR A'); }
        } else { empilhar(); carregarConst(e.difPtr); chamarAjudante('__divs16'); }
      }
      return;
    }
    if ((op === '<<' || op === '>>') && b.const !== undefined) {
      const k = b.const;
      genEsq(e.a);
      if (k >= 16) { carregarConst(0); return; }
      if (op === '<<') {
        if (k >= 8) { emit('TAX'); emit('LDA #0'); for (let i = 8; i < k; i++) { emit('STX __t1'); emit('ASL __t1'); emit('LDX __t1'); } return; }
        emit('STX __t1'); for (let i = 0; i < k; i++) { emit('ASL A'); emit('ROL __t1'); } emit('LDX __t1'); return;
      }
      emit('STX __t1');
      for (let i = 0; i < k; i++) {
        if (e.t.uns || eh8(e.a.t)) emit('LSR __t1');
        else { emit('LDY __t1'); emit('CPY #$80'); emit('ROR __t1'); }
        emit('ROR A');
      }
      emit('LDX __t1'); return;
    }
    if (op === '*' && b.const === undefined && e.a.const !== undefined) { const t = e.a; e = { ...e, a: b }; b = t; }   // k * x → x * k
    if (op === '*' && b.const !== undefined && [2, 4, 8, 16].includes(b.const & 0xFFFF)) {
      genEsq(e.a); emit('STX __t1');
      for (let i = 1; i < (b.const & 0xFFFF); i <<= 1) { emit('ASL A'); emit('ROL __t1'); }
      emit('LDX __t1'); return;
    }
    if (op === '*' && b.const !== undefined && contarBits(b.const & 0xFFFF) <= 4) {
      // multiplicação por constante com poucos bits 1: "desloca e soma" sem laço
      // (ex.: x * 10 = x*8 + x*2), bem mais rápida que a rotina geral __mul16
      const k = b.const & 0xFFFF;
      genEsq(e.a);
      if (k === 0) { carregarConst(0); return; }
      if (k === 1) return;
      emit('STA __t2'); emit('STX __t3'); emit('LDA #0'); emit('STA __t4'); emit('STA __t5');
      const alto = 31 - Math.clz32(k);
      for (let i = 0; i <= alto; i++) {
        if (k & (1 << i)) { emit('CLC'); emit('LDA __t4'); emit('ADC __t2'); emit('STA __t4'); emit('LDA __t5'); emit('ADC __t3'); emit('STA __t5'); }
        if (i < alto) { emit('ASL __t2'); emit('ROL __t3'); }
      }
      emit('LDA __t4'); emit('LDX __t5'); return;
    }
    if ((op === '/' || op === '%') && e.t.uns && b.const !== undefined && [2, 4, 8, 16, 32, 64, 128, 256].includes(b.const)) {
      genEsq(e.a);
      if (op === '%') { const m = b.const - 1; emit(`AND ${lo(m)}`); emit('TAY'); emit('TXA'); emit(`AND ${hi(m)}`); emit('TAX'); emit('TYA'); return; }
      emit('STX __t1'); for (let i = 1; i < b.const; i <<= 1) { emit('LSR __t1'); emit('ROR A'); } emit('LDX __t1'); return;
    }
    // caso geral com ajudante do runtime: esquerdo na pilha, direito em A/X
    const ajud = {
      '*': '__mul16', '/': e.t.uns ? '__divu16' : '__divs16', '%': e.t.uns ? '__modu16' : '__mods16',
      '<<': '__shl16', '>>': (e.t.uns || eh8(e.a.t)) ? '__shr16u' : '__shr16s',
    }[op];
    if (!ajud) erro(`Operador ${op} não suportado.`, e.tok);
    genEsq(e.a); empilhar(); gen(b);
    chamarAjudante(ajud);
  }
  function contarBits(v) { let n = 0; while (v) { n += v & 1; v >>>= 1; } return n; }
  function chamarAjudante(nome) {
    usados.add(nome);
    emit(`JSR ${nome}`);
    descartar(2); profundidade -= 2;
  }

  // ------------------------------------------------------------ condições
  /**
   * Gera desvio para "alvo" quando a condição tiver o valor "quando" (true/false).
   * Usa as flags diretamente sempre que possível (comparações de 8 bits, constantes).
   */
  function genCond(e, alvo, quando) {
    if (e.const !== undefined) { if (!!e.const === quando) emit(`JMP ${alvo}`); return; }
    if (e.n === 'un' && e.op === '!') return genCond(e.e, alvo, !quando);
    if (e.n === 'bin' && (e.op === '&&' || e.op === '||')) {
      const curto = (e.op === '&&') ? !quando : quando;   // desvio de curto-circuito vai direto ao alvo?
      if (curto) { genCond(e.a, alvo, quando); genCond(e.b, alvo, quando); }
      else { const ls = novo(); genCond(e.a, ls, !quando); genCond(e.b, alvo, quando); rotulo(ls); }
      return;
    }
    if (e.n === 'bin' && ['==', '!=', '<', '>', '<=', '>='].includes(e.op)) {
      const f = genComparacao(e);
      return saltarSe(quando ? f : negar(f), alvo);
    }
    gen(e);
    emit('STX __t0'); emit('ORA __t0');
    saltarSe(quando ? '!Z' : 'Z', alvo);
  }
  const NEG = { 'Z': '!Z', '!Z': 'Z', 'C': '!C', '!C': 'C', 'N': '!N', '!N': 'N', 'C&!Z': '!C|Z', '!C|Z': 'C&!Z' };
  const negar = (f) => NEG[f];
  function saltarSe(f, alvo) {
    const s = novo();
    switch (f) {
      case 'Z': emit(`BNE ${s}`); break;
      case '!Z': emit(`BEQ ${s}`); break;
      case 'C': emit(`BCC ${s}`); break;
      case '!C': emit(`BCS ${s}`); break;
      case 'N': emit(`BPL ${s}`); break;
      case '!N': emit(`BMI ${s}`); break;
      case 'C&!Z': emit(`BCC ${s}`); emit(`BEQ ${s}`); break;
      case '!C|Z': { const j = novo(); emit(`BCC ${j}`); emit(`BNE ${s}`); rotulo(j); break; }
    }
    emit(`JMP ${alvo}`);
    rotulo(s);
  }
  /** Operando simples de 8 bits para CMP direto: retorna texto do operando ou null. */
  function operando8(e) {
    if (e.const !== undefined) return (e.const >= 0 && e.const <= 255) ? lo(e.const) : null;
    if (e.n === 'id' && eh8(e.t)) return e.sim.cls === 'global' ? e.sim.label : null;
    return null;
  }
  /** Gera a comparação e retorna a condição de flags que indica VERDADEIRO. */
  function genComparacao(e) {
    const op = e.op, a = e.a, b = e.b;
    const ta = decai(a.t), tb = decai(b.t);
    // 8 bits sem sinal contra operando simples
    if (eh8(ta) && (eh8(tb) || (b.const !== undefined && b.const <= 255))) {
      const ob = operando8(b);
      if (ob) {
        gen(a); emit(`CMP ${ob}`);
        return { '==': 'Z', '!=': '!Z', '<': '!C', '>=': 'C', '>': 'C&!Z', '<=': '!C|Z' }[op];
      }
      if (b.n === 'id' && eh8(tb) && b.sim.cls !== 'global') {
        gen(a); emit(`CMP ${offDe(b.sim)},S`);
        return { '==': 'Z', '!=': '!Z', '<': '!C', '>=': 'C', '>': 'C&!Z', '<=': '!C|Z' }[op];
      }
    }
    // 16 bits contra constante
    if (b.const !== undefined) {
      let k = b.const;
      gen(a);
      if (op === '==' || op === '!=') {
        const s = novo();
        emit(`CMP ${lo(k)}`); emit(`BNE ${s}`); emit(`CPX ${hi(k)}`); rotulo(s);
        return op === '==' ? 'Z' : '!Z';
      }
      let opr = op;
      const ks = e.uns ? k : (k << 16 >> 16);
      if (op === '>' || op === '<=') {              // a > k ≡ !(a < k+1)
        if ((e.uns && k === 0xFFFF) || (!e.uns && ks === 32767)) { emit('CLC'); return op === '>' ? 'C' : '!C'; }
        k = (k + 1) & 0xFFFF; opr = op === '>' ? '>=' : '<';
      }
      emit(`CMP ${lo(k)}`); emit('TXA'); emit(`SBC ${hi(k)}`);
      if (e.uns) return opr === '<' ? '!C' : 'C';
      const s = novo(); emit(`BVC ${s}`); emit('EOR #$80'); rotulo(s);
      return opr === '<' ? 'N' : '!N';
    }
    // caso geral 16 bits
    if (op === '==' || op === '!=') {
      gen(a); empilhar(); gen(b);
      emit('STA __t0'); emit('STX __t1');
      emit('PLA'); emit('EOR __t0'); emit('STA __t0'); emit('PLA'); emit('EOR __t1'); emit('ORA __t0');
      profundidade -= 2;
      return op === '==' ? 'Z' : '!Z';
    }
    // a<b, a>=b: calcula a−b ; a>b, a<=b: calcula b−a
    const [p, q] = (op === '<' || op === '>=') ? [a, b] : [b, a];
    gen(p); empilhar(); gen(q);
    emit('STA __t0'); emit('STX __t1');
    emit('PLA'); emit('CMP __t0'); emit('PLA'); emit('SBC __t1');
    profundidade -= 2;
    const menor = (op === '<' || op === '>');       // p < q ?
    if (e.uns) return menor ? '!C' : 'C';
    const s = novo(); emit(`BVC ${s}`); emit('EOR #$80'); rotulo(s);
    return menor ? 'N' : '!N';
  }

  // ------------------------------------------------------------ atribuição
  function genAtribuicao(e) {
    let rhs = e.b;
    if (e.copia) return genCopiaStruct(e);
    if (e.op !== '=') {
      const op = e.op.slice(0, -1);
      const loc = e.a.n === 'id' ? null : localizar(e.a);
      if (e.a.n === 'id' || loc) {
        rhs = { n: 'bin', op, a: e.a, b: e.b, t: decai(e.a.t), tok: e.tok };
        if (e.a.t.k === 'ptr') rhs.escala = tamanho(e.a.t.to);
        rhs.uns = e.a.t.uns;
        gen(rhs);
        if (loc) armazenarEm(loc, e.a.t); else armazenarVar(e.a.sim, e.a.t);
        return;
      }
      // alvo indireto: calcula o endereço uma única vez
      const k = genEnderecoBase(e.a, tamanho(e.a.t)); empilhar();
      emit('LDA 1,S'); emit('STA __ptr'); emit('LDA 2,S'); emit('STA __ptr+1');
      if (eh8(e.a.t)) { emit(`LDY #${k}`); emit('LDA (__ptr),Y'); emit('LDX #0'); }
      else { emit(`LDY #${k + 1}`); emit('LDA (__ptr),Y'); emit('TAX'); emit('DEY'); emit('LDA (__ptr),Y'); }
      const tmp = { n: '__pilha', t: e.a.t };
      const bin = { n: 'bin', op, a: tmp, b: e.b, t: decai(e.a.t), uns: e.a.t.uns, tok: e.tok };
      if (e.a.t.k === 'ptr') bin.escala = tamanho(e.a.t.to);
      genBinariaComEsquerdoEmAX(bin);
      gravarIndiretoPilha(e.a.t, k);
      return;
    }
    const a = e.a;
    if (a.n === 'id') { gen(rhs); converter(rhs.t, a.t); armazenarVar(a.sim, a.t); return; }
    const loc = localizar(a);
    if (loc) { gen(rhs); converter(rhs.t, a.t); armazenarEm(loc, a.t); return; }
    if (a.n === 'un' && a.op === '*' && a.e.const !== undefined) {
      gen(rhs);
      emit(`STA ${h4(a.e.const)}`);
      if (eh8(a.t)) emit('LDX #0'); else emit(`STX ${h4(a.e.const + 1)}`);
      return;
    }
    const r = vetorRapido(a);
    if (r) {
      if (r.k !== undefined) {
        gen(rhs);
        emit(`STA ${r.s.label}+${r.k}`);
        if (r.esc === 1) emit('LDX #0'); else emit(`STX ${r.s.label}+${r.k + 1}`);
        return;
      }
      gen(r.i); emit('PHA'); profundidade += 1;
      gen(rhs);
      emit('STA __t0'); emit('STX __t1');
      emit('PLA'); profundidade -= 1;
      if (r.esc === 2) emit('ASL A');
      emit('TAY'); emit('LDA __t0'); emit(`STA ${r.s.label},Y`);
      if (r.esc === 1) emit('LDX #0');
      else { emit('LDA __t1'); emit(`STA ${r.s.label}+1,Y`); emit('TAX'); emit('LDA __t0'); }
      return;
    }
    const k = genEnderecoBase(a, tamanho(a.t)); empilhar();
    gen(rhs);
    gravarIndiretoPilha(a.t, k);
  }
  /** a = b com structs: copia tamanho(a) bytes com a rotina __copiar do runtime. */
  function genCopiaStruct(e) {
    comentario(`cópia de ${nomeTipo(e.t)} (${e.copia} bytes)`);
    genEndereco(e.a); empilhar();
    genEndereco(e.b); emit('STA __ptr'); emit('STX __ptr+1');
    emit('PLA'); emit('STA __ptr2'); emit('PLA'); emit('STA __ptr2+1'); profundidade -= 2;
    emit(`LDA ${lo(e.copia)}`); emit('STA __t0'); emit(`LDA ${hi(e.copia)}`); emit('STA __t1');
    emit('JSR __copiar');
  }
  /** Operação binária cujo operando esquerdo já está em A/X. */
  function genBinariaComEsquerdoEmAX(bin) {
    // o nó '__ax' indica "operando esquerdo já está em A/X" (ver genEsq)
    genBinaria({ ...bin, a: { n: '__ax', t: bin.a.t } });
  }

  // ------------------------------------------------------------ ++ e --
  function genIncDec(e, descartarValor) {
    const alvo = e.e, t = alvo.t, passo = t.k === 'ptr' ? tamanho(t.to) : 1;
    const inc = e.op === '++';
    const fixo = passo === 1 ? localizar(alvo) : null;
    if (fixo && fixo.label) {
      const L = textoFixo(fixo);
      if (!descartarValor && e.n === 'pos') carregarDe(fixo, t);
      if (eh8(t)) emit(`${inc ? 'INC' : 'DEC'} ${L}`);
      else if (inc) { const s = novo(); emit(`INC ${L}`); emit(`BNE ${s}`); emit(`INC ${L}+1`); rotulo(s); }
      else { const s = novo(); emit(`LDY ${L}`); emit(`BNE ${s}`); emit(`DEC ${L}+1`); rotulo(s); emit(`DEC ${L}`); }
      if (!descartarValor && e.n === 'pre') carregarDe(fixo, t);
      return;
    }
    // caso geral: x = x ± passo ; pós-fixo devolve o valor antigo
    const num = { n: 'num', v: 1, t: { k: 'int' }, const: 1, tok: e.tok };
    const atr = { n: 'atr', op: inc ? '+=' : '-=', a: alvo, b: num, t, tok: e.tok };
    genAtribuicao(atr);
    if (e.n === 'pos' && !descartarValor) {
      const k = inc ? -passo : passo;
      emit('CLC'); emit(`ADC ${lo(k)}`); emit('TAY'); emit('TXA'); emit(`ADC ${hi(k)}`); emit('TAX'); emit('TYA');
      if (eh8(t)) emit('LDX #0');
    }
  }

  // ------------------------------------------------------------ chamadas
  function genChamada(e) {
    for (let i = e.args.length - 1; i >= 0; i--) { gen(e.args[i]); empilhar(); }
    emit(`JSR ${e.sim.label}`);
    const n = 2 * e.args.length;
    descartar(n); profundidade -= n;
  }

  /** Gera expressão cujo valor será descartado (permite atalhos). */
  function genDescartar(e) {
    if (e.n === 'pre' || e.n === 'pos') return genIncDec(e, true);
    gen(e);
  }

  // ------------------------------------------------------------ comandos
  function linhaC(tok) {
    if (tok && tok.arq === 'programa.c') emit(`.LINE ${tok.linha}`);
    else emit('.LINE 0');
  }
  function comando(c) {
    switch (c.n) {
      case 'bloco': for (const x of c.corpo) comando(x); return;
      case 'vazio': return;
      case 'decl':
        for (const d of c.decls) {
          if (!d.init || d.estaticoInit) continue;
          linhaC(d.tok);
          comentario(`${d.nome} = …`);
          gen(d.init); converter(d.init.t, d.tipo); armazenarVar(d.sim, d.tipo);
        }
        return;
      case 'expr': linhaC(c.tok); genDescartar(c.e); return;
      case 'if': {
        linhaC(c.tok);
        const lelse = novo(), lfim = novo();
        genCond(c.c, lelse, false);
        comando(c.entao);
        if (c.senao) { emit(`JMP ${lfim}`); rotulo(lelse); comando(c.senao); rotulo(lfim); }
        else rotulo(lelse);
        return;
      }
      case 'while': {
        const ltopo = novo(), lfim = novo();
        rotulo(ltopo); linhaC(c.tok);
        genCond(c.c, lfim, false);
        lacos.push({ cont: ltopo, fim: lfim }); comando(c.corpo); lacos.pop();
        emit(`JMP ${ltopo}`); rotulo(lfim);
        return;
      }
      case 'do': {
        const ltopo = novo(), lcont = novo(), lfim = novo();
        rotulo(ltopo);
        lacos.push({ cont: lcont, fim: lfim }); comando(c.corpo); lacos.pop();
        rotulo(lcont); linhaC(c.tok);
        genCond(c.c, ltopo, true);
        rotulo(lfim);
        return;
      }
      case 'for': {
        const ltopo = novo(), lcont = novo(), lfim = novo();
        if (c.ini) comando(c.ini);
        rotulo(ltopo); linhaC(c.tok);
        if (c.c) genCond(c.c, lfim, false);
        lacos.push({ cont: lcont, fim: lfim }); comando(c.corpo); lacos.pop();
        rotulo(lcont);
        if (c.passo) { linhaC(c.tok); genDescartar(c.passo); }
        emit(`JMP ${ltopo}`); rotulo(lfim);
        return;
      }
      case 'return':
        linhaC(c.tok);
        if (c.e) { gen(c.e); converter(c.e.t, fn.sim.t.ret); }
        emit(`JMP ${rotRet}`);
        return;
      case 'switch': {
        linhaC(c.tok);
        const lfim = novo();
        const t8 = eh8(decai(c.c.t));
        comentario(`switch: ${c.casos.length} caso(s)${c.padrao ? ' + default' : ''}`);
        gen(c.c);
        for (const k of c.casos) {
          k.rot = novo('Lcase');
          if (t8 && k.valor > 255) continue;          // char nunca vale mais que 255
          const s = novo();
          emit(`CMP ${lo(k.valor)}`); emit(`BNE ${s}`);
          if (!t8) { emit(`CPX ${hi(k.valor)}`); emit(`BNE ${s}`); }
          emit(`JMP ${k.rot}`);
          rotulo(s);
        }
        if (c.padrao) c.padrao.rot = novo('Ldefault');
        emit(`JMP ${c.padrao ? c.padrao.rot : lfim}`);
        const externo = lacos[lacos.length - 1];
        lacos.push({ cont: externo ? externo.cont : null, fim: lfim }); comando(c.corpo); lacos.pop();
        rotulo(lfim);
        return;
      }
      case 'case': case 'default': rotulo(c.rot); return;
      case 'break': linhaC(c.tok); emit(`JMP ${lacos[lacos.length - 1].fim}`); return;
      case 'continue': linhaC(c.tok); emit(`JMP ${lacos[lacos.length - 1].cont}`); return;
      case 'asm':
        linhaC(c.tok);
        comentario('asm (código do programador)');
        for (const l of c.texto.split('\n')) if (l.trim()) linhas.push('        ' + l.trim());
        comentario('fim do asm');
        return;
    }
    erro(`Comando não suportado (${c.n}).`, c.tok);
  }

  // ------------------------------------------------------------ funções alcançáveis
  const alcancaveis = new Set();
  // tipos (struct pode apontar para si mesma) e listas repetidas não contêm chamadas
  const NAO_VISITAR = new Set(['tok', 'sim', 't', 'sym', 'tipo', 'defs', 'casos', 'padrao']);
  {
    const fila = ['main'];
    const visitar = (no, acc) => {
      if (!no || typeof no !== 'object') return;
      if (Array.isArray(no)) { no.forEach(x => visitar(x, acc)); return; }
      if (no.n === 'chamada') acc.push(no.nome);
      if (no.n === 'asm') for (const m of no.texto.matchAll(/\b_([A-Za-z_]\w*)/g)) acc.push(m[1]);
      for (const k of Object.keys(no)) if (!NAO_VISITAR.has(k)) visitar(no[k], acc);
    };
    while (fila.length) {
      const nome = fila.pop();
      if (alcancaveis.has(nome)) continue;
      const s = sem.funcoes.get(nome);
      if (!s) continue;
      if (!s.def) erro(`A função "${nome}" foi declarada mas não definida.`, s.tok);
      alcancaveis.add(nome);
      const acc = [];
      visitar(s.def.corpo, acc);
      fila.push(...acc);
    }
  }

  // ------------------------------------------------------------ montagem do texto
  const saida = [];
  const S = (...xs) => saida.push(...xs);

  for (const s of sem.funcoes.values()) {
    if (!alcancaveis.has(s.nome)) continue;
    fn = s.info; rotRet = novo('Lret_');
    profundidade = 0;
    comentario('-------------------------------------------------------------');
    comentario(`${nomeTipo(s.t.ret)} ${s.nome}(${s.t.params.map(p => nomeTipo(p.tipo) + ' ' + p.nome).join(', ')})`);
    if (fn.params.length || fn.locais) {
      comentario(`quadro: ${fn.locais} byte(s) de locais; parâmetros acima do endereço de retorno`);
    }
    rotulo(s.label);
    const L = fn.locais;
    if (L > 0 && L <= 4) for (let i = 0; i < L; i++) emit('PHA');
    else if (L > 4) { emit('TSX'); emit('TXA'); emit('SEC'); emit(`SBC #${L}`); emit('TAX'); emit('TXS'); }
    comando(s.def.corpo);
    if (profundidade !== 0) throw new Error(`Gerador: profundidade de pilha inconsistente em ${s.nome} (${profundidade}).`);
    rotulo(rotRet);
    descartar(L);
    emit('RTS');
  }
  const codigo = linhas.splice(0);

  // ------------------------------------------------------------ dados
  const valorInit = (e, t) => {
    if (e.n === 'str') return e.label;
    if (e.n === 'un' && e.op === '&' && e.addrLabel) return e.addrLabel;
    if (e.n === 'id' && e.sim && e.sim.cls === 'global' && e.sim.t.k === 'array') return e.sim.label;
    if (e.const !== undefined) return String(e.const);
    erro('Inicializador de variável global precisa ser constante (número, texto ou endereço de global).', e.tok);
  };
  /** Achata o valor inicial em itens [tamanho, texto] (1 = .BYTE, 2 = .WORD), na ordem da memória. */
  function itensIniciais(t, init, s, out) {
    const zeros = (n) => { for (let i = 0; i < n; i++) out.push([1, '0']); };
    if (!init) { zeros(tamanho(t)); return; }
    if (t.k === 'array') {
      const el = t.of, n = t.n;
      if (init.n === 'str') {
        if (el.k !== 'char') erro('Texto só inicializa vetor de char.', s.tok);
        if (init.v.length > n) erro(`Texto maior que o vetor "${s.nome}".`, s.tok);
        for (const ch of init.v) out.push([1, String(ch.charCodeAt(0) & 0xFF)]);
        zeros(n - init.v.length);
        return;
      }
      if (init.n !== 'lista') erro(`Inicializador inválido para o vetor "${s.nome}".`, s.tok);
      if (init.itens.length > n) erro(`Itens demais no inicializador de "${s.nome}" (${init.itens.length} > ${n}).`, s.tok);
      for (let i = 0; i < n; i++) itensIniciais(el, init.itens[i], s, out);
      return;
    }
    if (t.k === 'struct') {
      if (init.n !== 'lista') erro(`Inicializador da struct "${s.nome}" precisa de chaves { }.`, s.tok);
      t.campos.forEach((c, i) => itensIniciais(c.tipo, init.itens[i], s, out));
      return;
    }
    if (init.n === 'lista') erro(`Chaves só inicializam vetores e structs ("${s.nome}").`, s.tok);
    const v = valorInit(init, t);
    if (tamanho(t) === 1) out.push([1, /^\d+$/.test(v) ? String(Number(v) & 0xFF) : v]);
    else out.push([2, v]);
  }
  /** Gera as linhas .BYTE/.WORD que representam o valor inicial. */
  function dadosIniciais(s) {
    const itens = [], out = [];
    itensIniciais(s.t, s.init, s, itens);
    for (let i = 0; i < itens.length;) {
      const tam = itens[i][0], grupo = [];
      while (i < itens.length && itens[i][0] === tam && grupo.length < 16) grupo.push(itens[i++][1]);
      out.push(`        ${tam === 1 ? '.BYTE' : '.WORD'} ${grupo.join(', ')}`);
    }
    return out;
  }

  const rom = [], dataImg = [], ram = [];
  let endData = RAM_INICIO;
  const comInit = sem.globais.filter(s => s.init && !s.constante);
  const semInit = sem.globais.filter(s => !s.init && !s.constante);
  const constantes = sem.globais.filter(s => s.constante);
  for (const s of comInit) {
    ram.push(`${s.label} = ${h4(endData)}        ; ${nomeTipo(s.t)} ${s.nome}`);
    dataImg.push(...dadosIniciais(s));
    endData += tamanho(s.t);
  }
  const tamData = endData - RAM_INICIO;
  const iniBss = endData;
  for (const s of semInit) {
    ram.push(`${s.label} = ${h4(endData)}        ; ${nomeTipo(s.t)} ${s.nome}`);
    endData += Math.max(1, tamanho(s.t));
  }
  if (endData > RAM_FIM + 1) erro(`Variáveis globais ocupam ${endData - RAM_INICIO} bytes; a RAM disponível é de ${RAM_FIM + 1 - RAM_INICIO} bytes.`, { linha: 1, coluna: 1 });
  for (const s of constantes) {
    if (!s.init) erro(`A constante "${s.nome}" precisa de valor inicial.`, s.tok);
    rom.push(`${s.label}:        ; const ${nomeTipo(s.t)} ${s.nome}`);
    rom.push(...dadosIniciais(s));
  }
  for (const st of sem.strings) {
    rom.push(`${st.label}:        ; "${st.v.replace(/[\x00-\x1f"\\]/g, '.').slice(0, 40)}"`);
    const bytes = [...st.v].map(c => c.charCodeAt(0) & 0xFF);
    bytes.push(0);
    for (let i = 0; i < bytes.length; i += 16) rom.push('        .BYTE ' + bytes.slice(i, i + 16).join(', '));
  }

  // ------------------------------------------------------------ programa final
  S('; =============================================================');
  S('; Programa gerado pelo compilador Wakatta C');
  S('; Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião');
  S('; =============================================================');
  S('');
  S('; ---- variáveis globais na RAM (endereços fixos) ----');
  S(...(ram.length ? ram : ['; (nenhuma)']));
  S(`__data_run = ${h4(RAM_INICIO)}`);
  S(`__data_size = ${tamData}`);
  S(`__bss_start = ${h4(iniBss)}`);
  S(`__bss_size = ${endData - iniBss}`);
  S('');
  S(opcoes.runtimeInicio);
  S('; ---- código do programa ----');
  S(...codigo);
  S('');
  S('; ---- ajudantes do runtime usados ----');
  S(opcoes.ajudantes(usados));
  S('; ---- dados constantes (ROM) ----');
  S(...rom);
  S('; ---- imagem dos dados inicializados (copiada para a RAM na partida) ----');
  S('__data_load:');
  S(...dataImg);
  S('');
  S('; ---- vetores de interrupção ----');
  S('        .ORG $FFFA');
  S('        .WORD __nmi, __start, __irq');
  return { asm: saida.join('\n'), funcoes: [...alcancaveis], ramUsada: endData - RAM_INICIO };
}


// ===== src/compiler/runtime.js =====
// =============================================================================
// Wakatta C — Runtime em Assembly (crt0 + ajudantes aritméticos)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// crt0: inicializa a pilha, copia os dados inicializados da ROM para a RAM,
// zera as variáveis sem valor inicial (BSS), chama main() e executa HLT.
// Ajudantes: multiplicação, divisão, resto e deslocamentos de 16 bits, que a
// CPU de 8 bits não possui como instruções. Só os usados são incluídos.
// Convenção dos ajudantes: operando esquerdo empilhado (3,S e 4,S dentro do
// ajudante, por causa do endereço de retorno), operando direito em A/X.
// =============================================================================

const RUNTIME_INICIO = `; ---- runtime Wakatta C: temporários na página zero ----
__t0 = $00
__t1 = $01
__t2 = $02
__t3 = $03
__t4 = $04
__t5 = $05
__t6 = $06
__t7 = $07
__ptr = $10
__ptr2 = $12

        .ORG $8000
; ---- crt0: ponto de partida (vetor de RESET) ----
__start:
        SEI
        LDX #$FF
        TXS                     ; pilha vazia: SP = $FF
        LDA #<__data_load       ; origem: imagem na ROM
        STA __ptr
        LDA #>__data_load
        STA __ptr+1
        LDA #<__data_run        ; destino: RAM
        STA __ptr2
        LDA #>__data_run
        STA __ptr2+1
        LDA #<__data_size
        STA __t0
        LDA #>__data_size
        STA __t1
        JSR __copiar
        LDA #<__bss_start       ; zera as variáveis sem inicializador
        STA __ptr2
        LDA #>__bss_start
        STA __ptr2+1
        LDA #<__bss_size
        STA __t0
        LDA #>__bss_size
        STA __t1
        JSR __zerar
        JSR _main
        HLT                     ; main terminou: a CPU para
__nmi:  RTI
__irq:  RTI

; copia (__t1:__t0) bytes de (__ptr) para (__ptr2)
__copiar:
        LDY #0
@laco:  LDA __t0
        ORA __t1
        BEQ @fim
        LDA (__ptr),Y
        STA (__ptr2),Y
        INC __ptr
        BNE @a
        INC __ptr+1
@a:     INC __ptr2
        BNE @b
        INC __ptr2+1
@b:     LDA __t0
        BNE @c
        DEC __t1
@c:     DEC __t0
        JMP @laco
@fim:   RTS

; zera (__t1:__t0) bytes a partir de (__ptr2)
__zerar:
        LDY #0
@laco:  LDA __t0
        ORA __t1
        BEQ @fim
        LDA #0
        STA (__ptr2),Y
        INC __ptr2
        BNE @b
        INC __ptr2+1
@b:     LDA __t0
        BNE @c
        DEC __t1
@c:     DEC __t0
        JMP @laco
@fim:   RTS
`;

const AJUDANTES = {
  __mul16: `; __mul16: A/X ← esquerdo × direito (16 bits, somas e deslocamentos)
__mul16:
        STA __t2
        STX __t3
        LDA 3,S
        STA __t0
        LDA 4,S
        STA __t1
        LDA #0
        STA __t4
        STA __t5
        LDY #16
@laco:  LSR __t3
        ROR __t2
        BCC @sem
        CLC
        LDA __t4
        ADC __t0
        STA __t4
        LDA __t5
        ADC __t1
        STA __t5
@sem:   ASL __t0
        ROL __t1
        DEY
        BNE @laco
        LDA __t4
        LDX __t5
        RTS
`,
  __divmodu: `; __divmodu: (__t1:__t0) ÷ (__t3:__t2) → quociente em __t1:__t0, resto em __t5:__t4
; divisão por zero resulta em quociente $FFFF e resto = dividendo
__divmodu:
        LDA #0
        STA __t4
        STA __t5
        LDY #16
@laco:  ASL __t0
        ROL __t1
        ROL __t4
        ROL __t5
        LDA __t4
        SEC
        SBC __t2
        TAX
        LDA __t5
        SBC __t3
        BCC @n
        STA __t5
        STX __t4
        INC __t0
@n:     DEY
        BNE @laco
        RTS
`,
  __carregar_div: `; __carregar_div: prepara __t0/__t1 (esquerdo) e __t2/__t3 (direito) — chamado por JSR a partir de um ajudante
__carregar_div:
        STA __t2
        STX __t3
        LDA 5,S
        STA __t0
        LDA 6,S
        STA __t1
        RTS
`,
  __divu16: `__divu16:
        JSR __carregar_div
        JSR __divmodu
        LDA __t0
        LDX __t1
        RTS
`,
  __modu16: `__modu16:
        JSR __carregar_div
        JSR __divmodu
        LDA __t4
        LDX __t5
        RTS
`,
  __sinais: `; __sinais: guarda sinais e usa valores absolutos (divisão com sinal, truncada para zero)
__sinais:
        LDA __t1
        STA __t7                ; sinal do dividendo (sinal do resto)
        EOR __t3
        STA __t6                ; sinal do quociente
        LDA __t1
        BPL @a
        LDA #0
        SEC
        SBC __t0
        STA __t0
        LDA #0
        SBC __t1
        STA __t1
@a:     LDA __t3
        BPL @b
        LDA #0
        SEC
        SBC __t2
        STA __t2
        LDA #0
        SBC __t3
        STA __t3
@b:     RTS
`,
  __divs16: `__divs16:
        JSR __carregar_div
        JSR __sinais
        JSR __divmodu
        LDA __t6
        BPL @p
        LDA #0
        SEC
        SBC __t0
        STA __t0
        LDA #0
        SBC __t1
        STA __t1
@p:     LDA __t0
        LDX __t1
        RTS
`,
  __mods16: `__mods16:
        JSR __carregar_div
        JSR __sinais
        JSR __divmodu
        LDA __t7
        BPL @p
        LDA #0
        SEC
        SBC __t4
        STA __t4
        LDA #0
        SBC __t5
        STA __t5
@p:     LDA __t4
        LDX __t5
        RTS
`,
  __shl16: `__shl16:
        TAY
        LDA 3,S
        STA __t0
        LDA 4,S
        STA __t1
        CPY #0
        BEQ @fim
@laco:  ASL __t0
        ROL __t1
        DEY
        BNE @laco
@fim:   LDA __t0
        LDX __t1
        RTS
`,
  __shr16u: `__shr16u:
        TAY
        LDA 3,S
        STA __t0
        LDA 4,S
        STA __t1
        CPY #0
        BEQ @fim
@laco:  LSR __t1
        ROR __t0
        DEY
        BNE @laco
@fim:   LDA __t0
        LDX __t1
        RTS
`,
  __shr16s: `__shr16s:
        TAY
        LDA 3,S
        STA __t0
        LDA 4,S
        STA __t1
        CPY #0
        BEQ @fim
@laco:  LDA __t1
        CMP #$80                ; C ← bit de sinal
        ROR __t1
        ROR __t0
        DEY
        BNE @laco
@fim:   LDA __t0
        LDX __t1
        RTS
`,
};

const DEPENDENCIAS = {
  __divu16: ['__carregar_div', '__divmodu'], __modu16: ['__carregar_div', '__divmodu'],
  __divs16: ['__carregar_div', '__sinais', '__divmodu'], __mods16: ['__carregar_div', '__sinais', '__divmodu'],
};

/** Texto Assembly dos ajudantes usados (com dependências). */
function textoAjudantes(usados) {
  const todos = new Set();
  for (const u of usados) { todos.add(u); for (const d of DEPENDENCIAS[u] || []) todos.add(d); }
  return Object.keys(AJUDANTES).filter(k => todos.has(k)).map(k => AJUDANTES[k]).join('\n') || '; (nenhum)';
}


// ===== src/compiler/otimizador.js =====
// =============================================================================
// Wakatta C — Otimizador de janela (peephole) sobre o Assembly gerado
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Etapa 5 do pipeline. Regras pequenas, seguras e fáceis de explicar em aula:
//  R1  JMP L  seguido imediatamente de  L:          → remove o JMP
//  R2  STA m  seguido de  LDA m  (mesmo operando)    → remove o LDA
//  R3  TAY    seguido de  TYA                        → remove o TYA
//  R4  LDX #0 seguido de outro LDX #0                → remove o segundo
// R2 e R3 só valem se a instrução seguinte não for um desvio (as flags mudariam);
// R2 nunca se aplica a registradores de E/S ($60xx): ler um registrador tem efeito.
// Pode ser desligado na IDE para comparar o código antes/depois.
// =============================================================================

const instr = (l) => { const m = /^\s+([A-Z]{3})\b\s*(.*?)\s*(;.*)?$/.exec(l); return m ? { m: m[1], op: m[2] } : null; };
const ehDesvio = (l) => { const i = instr(l || ''); return i && /^(BEQ|BNE|BCS|BCC|BMI|BPL|BVS|BVC)$/.test(i.m); };

function otimizar(asm) {
  let linhas = asm.split('\n');
  let mudou = true, total = 0;
  while (mudou) {
    mudou = false;
    const out = [];
    for (let i = 0; i < linhas.length; i++) {
      const a = instr(linhas[i]), b = instr(linhas[i + 1] || '');
      // R1
      if (a && a.m === 'JMP' && /^[A-Za-z_]\w*$/.test(a.op) && (linhas[i + 1] || '').trim() === a.op + ':') { mudou = true; total++; continue; }
      // R2
      if (a && b && a.m === 'STA' && b.m === 'LDA' && a.op === b.op && !/,/.test(a.op) && !/^\$60/.test(a.op) && !ehDesvio(linhas[i + 2])) {
        out.push(linhas[i]); i++; mudou = true; total++; continue;
      }
      // R3
      if (a && b && a.m === 'TAY' && b.m === 'TYA' && !ehDesvio(linhas[i + 2])) { out.push(linhas[i]); i++; mudou = true; total++; continue; }
      // R4
      if (a && b && a.m === 'LDX' && b.m === 'LDX' && a.op === '#0' && b.op === '#0') { out.push(linhas[i]); i++; mudou = true; total++; continue; }
      out.push(linhas[i]);
    }
    linhas = out;
  }
  return linhas.join('\n') + `\n; otimizador de janela: ${total} instrução(ões) removida(s)`;
}


// ===== src/compiler/otimizador_total.js =====
const otimizarTudo = (function () {
// =============================================================================
// Wakatta C — Otimizador completo (opcional: #pragma otimizar)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// O gerador de código é simples de propósito: cada operação deixa o resultado em
// A/X, mesmo que ninguém vá usar. Este passo, desligado por padrão (para o painel
// "C → Assembly" continuar didático), remove o que sobra. Três análises clássicas:
//
//  1. NUMERAÇÃO DE VALORES: dentro de um trecho sem desvios, anota que valor cada
//     registrador e cada posição guarda; carregar o que já está lá é inútil.
//  2. VIVACIDADE: de trás para a frente, descobre se um resultado ainda será lido;
//     se não for, a instrução está morta.
//  3. MOLDES: "empilha, calcula, desempilha, soma" vira soma direta, e
//     "Bxx perto / JMP longe / perto:" vira um único desvio invertido.
//
// O Assembly escrito pelo programador em asm("...") nunca é alterado.
// =============================================================================
const A = 1, X = 2, Y = 4, NZ = 8, C = 16, V = 32, T = (n) => 64 << n, TODOS_T = 0xFF << 6, TUDO = 63 | TODOS_T;
const INVERSO = { BEQ: 'BNE', BNE: 'BEQ', BCS: 'BCC', BCC: 'BCS', BMI: 'BPL', BPL: 'BMI', BVS: 'BVC', BVC: 'BVS' };
const DESVIO = { BEQ: NZ, BNE: NZ, BMI: NZ, BPL: NZ, BCS: C, BCC: C, BVS: V, BVC: V };
const REG = { A, X, Y };
const TRANSF = { TAX: ['A', 'X'], TAY: ['A', 'Y'], TXA: ['X', 'A'], TYA: ['Y', 'A'] };

const temp = (op) => { const m = /^__t([0-7])(?:\+(\d))?$/.exec(op); return m ? +m[1] + +(m[2] || 0) : -1; };
const num = (op) => { const m = /^#(?:\$([0-9A-Fa-f]+)|(\d+))$/.exec(op); return m ? (m[1] ? parseInt(m[1], 16) : +m[2]) & 255 : -1; };
/** Operando de leitura sem efeito colateral (nunca um registrador de E/S nem um ponteiro). */
const segura = (op) => /^#/.test(op) || /^\d+,S$/.test(op) || /^_[A-Za-z]\w*(\+\d+)?(,[XY])?$/.test(op) || temp(op) >= 0;

function analisar(texto) {
  const linhas = []; let congelado = false, escopo = '', interna = false;   // rotinas __x do runtime também ficam como estão
  for (const l of texto.split('\n')) {
    if (l.startsWith('; asm (')) congelado = true;
    if (l.startsWith('; fim do asm')) congelado = false;
    const semCom = l.replace(/;.*$/, ''), it = { txt: l, cong: congelado };
    const r = /^\s*([@A-Za-z_]\w*):\s*(.*)$/.exec(semCom); let resto = semCom.trim();
    if (r) { if (r[1][0] !== '@') { escopo = r[1]; if (/^_/.test(escopo)) interna = escopo.startsWith('__'); } it.rot = r[1][0] === '@' ? escopo + r[1] : r[1]; resto = r[2].trim(); }
    it.cong = congelado || interna;
    const m = /^([A-Z]{3})(?:\s+(.*))?$/.exec(resto);
    if (m) { it.m = m[1]; it.op = (m[2] || '').trim(); it.misto = !!r; if (it.op[0] === '@') it.op2 = escopo + it.op; }
    else if (/^\.(BYTE|WORD|ASCIIZ|TEXT|RES|ORG)/i.test(resto)) it.barreira = true;
    linhas.push(it);
  }
  return linhas;
}
/** [usa, define] em máscaras de bits. */
function efeito(i) {
  const { m, op } = i, t = temp(op); let usa = 0, def = 0;
  if (/,X\)?$/.test(op)) usa |= X; if (/,Y$/.test(op)) usa |= Y;
  if (/^\(?\$0?[0-7]\b/.test(op) || (/__t/.test(op) && t < 0)) usa |= TODOS_T;
  const le = t >= 0 ? T(t) : 0;
  switch (m) {
    case 'LDA': return [usa | le, A | NZ]; case 'LDX': return [usa | le, X | NZ]; case 'LDY': return [usa | le, Y | NZ];
    case 'STA': return [usa | A, le]; case 'STX': return [usa | X, le]; case 'STY': return [usa | Y, le]; case 'STZ': return [usa, le];
    case 'TAX': return [A, X | NZ]; case 'TAY': return [A, Y | NZ]; case 'TXA': return [X, A | NZ]; case 'TYA': return [Y, A | NZ];
    case 'TSX': return [0, X | NZ]; case 'TXS': return [X, 0];
    case 'PHA': return [A, 0]; case 'PHX': return [X, 0]; case 'PHY': return [Y, 0]; case 'PHP': return [NZ | C | V, 0];
    case 'PLA': return [0, A | NZ]; case 'PLX': return [0, X | NZ]; case 'PLY': return [0, Y | NZ]; case 'PLP': return [0, NZ | C | V];
    case 'ADC': case 'SBC': return [usa | le | A | C, A | NZ | C | V]; case 'ADD': case 'SUB': return [usa | le | A, A | NZ | C | V];
    case 'AND': case 'ORA': case 'EOR': return [usa | le | A, A | NZ];
    case 'CMP': return [usa | le | A, NZ | C]; case 'CPX': return [usa | le | X, NZ | C]; case 'CPY': return [usa | le | Y, NZ | C];
    case 'BIT': return [usa | le | A, NZ | V];
    case 'INX': case 'DEX': return [X, X | NZ]; case 'INY': case 'DEY': return [Y, Y | NZ];
    case 'INC': case 'DEC': return op === 'A' || !op ? [A, A | NZ] : [usa | le, NZ | le];
    case 'ASL': case 'LSR': return op === 'A' || !op ? [A, A | NZ | C] : [usa | le, NZ | C | le];
    case 'ROL': case 'ROR': return op === 'A' || !op ? [A | C, A | NZ | C] : [usa | le | C, NZ | C | le];
    case 'CLC': case 'SEC': return [0, C];
    case 'JSR': return /^__/.test(op) ? [TUDO, 0] : [0, TUDO];      // função C: parâmetros só na pilha
    case 'RTS': return [A | X, 0];
    case 'JMP': return op[0] === '(' ? [TUDO, 0] : [0, 0];
    case 'NOP': return [0, 0];
  }
  return DESVIO[m] ? [DESVIO[m], 0] : [TUDO, 0];
}
function vivacidade(L) {
  const onde = new Map(); L.forEach((i, k) => { if (i.rot) onde.set(i.rot, k); });
  const ent = new Int32Array(L.length + 1), sai = new Int32Array(L.length + 1); let mudou = true;
  const ef = L.map((i) => (i.m ? efeito(i) : null));
  while (mudou) {
    mudou = false;
    for (let k = L.length - 1; k >= 0; k--) {
      const i = L[k]; let s = ent[k + 1];
      if (i.barreira) s = TUDO;
      if (i.m) {
        const alvo = onde.get(i.op2 || i.op);
        if (i.m === 'JMP') s = alvo === undefined ? TUDO : ent[alvo]; else if (i.m === 'BRA') s = alvo === undefined ? TUDO : ent[alvo];
        else if (DESVIO[i.m]) s |= alvo === undefined ? TUDO : ent[alvo]; else if (i.m === 'RTS') s = 0;
      }
      const e = i.m ? ef[k][0] | (s & ~ef[k][1]) : s;
      if (s !== sai[k] || e !== ent[k]) { sai[k] = s; ent[k] = e; mudou = true; }
    }
  }
  return sai;
}
const PUROS = new Set(['LDA', 'LDX', 'LDY', 'TAX', 'TAY', 'TXA', 'TYA', 'TSX', 'ADC', 'SBC', 'ADD', 'SUB', 'AND', 'ORA', 'EOR', 'CMP', 'CPX', 'CPY', 'BIT', 'INX', 'DEX', 'INY', 'DEY', 'CLC', 'SEC']);
function matar(L) {
  const sai = vivacidade(L); let n = 0;
  const out = L.filter((i, k) => {
    if (!i.m || i.cong || i.misto) return true; const [, def] = efeito(i); if (def & sai[k]) return true;
    const morta = (PUROS.has(i.m) && (!i.op || segura(i.op))) || (/^ST[AXYZ]$/.test(i.m) && temp(i.op) >= 0) || (/^(ASL|LSR|ROL|ROR)$/.test(i.m) && (i.op === 'A' || temp(i.op) >= 0));
    if (morta) n++; return !morta;
  });
  return [out, n];
}
function numerar(L) {
  const sai = vivacidade(L), out = []; let n = 0, prox = 1, reg, mem, nz, prof;
  const novo = () => 'v' + prox++;
  const zera = () => { reg = { A: novo(), X: novo(), Y: novo() }; mem = new Map(); nz = null; prof = 0; }; zera();
  const chave = (op) => { if (temp(op) >= 0) return 't' + temp(op); let m = /^(\d+),S$/.exec(op); if (m) return 's' + (+m[1] - prof); return /^_[A-Za-z]\w*(\+\d+)?$/.test(op) ? op.replace(/\+0$/, '') : null; };
  const ler = (op) => { const k = num(op); if (k >= 0) return '#' + k; if (op[0] === '#') return op; const c = chave(op); if (!c) return novo(); if (!mem.has(c)) mem.set(c, novo()); return mem.get(c); };
  const troca = (i, m, op = '') => ({ ...i, m, op, txt: '        ' + m + (op ? ' ' + op : '') });
  for (let k = 0; k < L.length; k++) {
    let i = L[k];
    if (i.rot || i.cong || i.barreira || i.misto) { zera(); out.push(i); continue; }
    if (!i.m) { out.push(i); continue; }
    const livreNZ = !(sai[k] & NZ);
    if (i.m === 'AND' && num(i.op) === 0) i = troca(i, 'LDA', '#0');
    if (/^(AND|ORA|EOR)$/.test(i.m)) {
      const a = reg.A, b = segura(i.op) && !/,[XY]$/.test(i.op) ? ler(i.op) : novo();
      if (a[0] === '#' && b[0] === '#' && /^#\d+$/.test(a + '') && /^#\d+$/.test(b + '')) { const p = +a.slice(1), q = +b.slice(1); i = troca(i, 'LDA', '#' + (i.m === 'AND' ? p & q : i.m === 'ORA' ? p | q : p ^ q)); }
      else if (i.m !== 'AND' && b === '#0' && (livreNZ || nz === a)) { n++; continue; }
      else if (i.m === 'ORA' && a === '#0' && b[0] !== '#' && segura(i.op) && !/,[XY]$/.test(i.op)) i = troca(i, 'LDA', i.op);
    }
    const carga = /^LD([AXY])$/.exec(i.m), tr = TRANSF[i.m];
    if (carga || tr) {
      const d = carga ? carga[1] : tr[1], v = carga ? (segura(i.op) && !/,[XY]$/.test(i.op) ? ler(i.op) : novo()) : reg[tr[0]];
      if (reg[d] === v && (livreNZ || nz === v)) { n++; continue; }
      if (carga && d === 'A' && i.op[0] !== '(') { if (reg.X === v) i = troca(i, 'TXA'); else if (reg.Y === v) i = troca(i, 'TYA'); }
      else if (carga && d !== 'A' && reg.A === v) i = troca(i, d === 'X' ? 'TAX' : 'TAY');
      reg[d] = v; nz = v; out.push(i); continue;
    }
    const grava = /^ST([AXY])$/.exec(i.m);
    if (grava) {
      const c = chave(i.op);
      if (c) { if (mem.get(c) === reg[grava[1]]) { n++; continue; } mem.set(c, reg[grava[1]]); }
      else if (!/^\$60/.test(i.op)) for (const q of [...mem.keys()]) if (q[0] !== 't') mem.delete(q);
      out.push(i); continue;
    }
    out.push(i);
    if (/^PH[AXY]$/.test(i.m)) { prof++; mem.set('s' + (1 - prof), reg[i.m[2]]); continue; }
    if (/^PL[AXY]$/.test(i.m)) { const c = 's' + (1 - prof), v = mem.get(c) || novo(); mem.delete(c); prof--; reg[i.m[2]] = v; nz = v; continue; }
    if (i.m === 'JSR' || i.m === 'TXS' || i.m === 'JMP' || i.m === 'RTS' || i.m === 'BRA') { zera(); continue; }
    if (DESVIO[i.m]) continue;
    const [, def] = efeito(i);
    for (const r of 'AXY') if (def & REG[r]) reg[r] = novo();
    if (/^(INC|DEC|ASL|LSR|ROL|ROR)$/.test(i.m) && i.op && i.op !== 'A') { const c = chave(i.op); if (c) mem.delete(c); else for (const q of [...mem.keys()]) if (q[0] !== 't') mem.delete(q); }
    if (def & NZ) { nz = null; if (/^(AND|ORA|EOR|ADC|SBC|ADD|SUB)$/.test(i.m) || (/^(ASL|LSR|ROL|ROR)$/.test(i.m) && (!i.op || i.op === 'A'))) nz = reg.A; else if (i.m[2] === 'X' && i.m !== 'CPX') nz = reg.X; else if (i.m[2] === 'Y' && i.m !== 'CPY') nz = reg.Y; }
  }
  return [out, n];
}
/** Moldes de soma e subtração com operando direito simples, ou esquerdo constante. */
function moldes(L) {
  let n = 0; const out = []; const livre = (i) => i && i.m && !i.cong && !i.rot;
  const novoI = (m, op = '') => ({ m, op, txt: '        ' + m + (op ? ' ' + op : ''), cong: false });
  const util = (k) => { while (k < L.length && !L[k].m && !L[k].rot && !L[k].barreira) k++; return k; };
  for (let k = 0; k < L.length; k++) {
    const a = L[k], kb = util(k + 1), b = L[kb];
    if (livre(a) && livre(b) && a.m === 'PHX' && b.m === 'PHA') {
      // corre pelo cálculo do lado direito, sem pilha nem desvios
      const corpo = []; let q = util(kb + 1);
      while (livre(L[q]) && !/^(PH.|PL.|TSX|TXS|JSR|JMP|RTS|B..|WAI|HLT)$/.test(L[q].m) && !(L[q].m === 'STA' && L[q].op === '__t0')) { corpo.push(L[q]); q = util(q + 1); }
      const fim = []; let z = q; for (let j = 0; j < 7 && livre(L[z]); j++) { fim.push(L[z]); if (j < 6) z = util(z + 1); }
      const s = fim.map((i) => i.m + ' ' + i.op).join('|');
      const f = /^STA __t0\|STX __t1\|PLA \|(CLC|SEC) \|(ADC|SBC) __t0\|TAY \|PLA $/.exec(s); const alto = f && L[util(z + 1)];
      if (f && livre(alto) && alto.m === f[2] && alto.op === '__t1' && corpo.length) {
        const ok = corpo.every((i) => !/^\(?1,S|^2,S/.test(i.op)); const desce = (op) => op.replace(/^(\d+),S$/, (_, v) => `${v - 2},S`);
        // lado direito = só cargas: opera direto na memória
        let lo = null, hi = null, reg = {}, simples = ok;
        for (const i of corpo) { const op = desce(i.op); if (i.m === 'LDA' && segura(i.op) && !/,[XY]$/.test(i.op)) reg.A = op; else if (i.m === 'LDX' && segura(i.op) && !/,[XY]$/.test(i.op)) reg.X = op; else if (i.m === 'TAX' && reg.A) reg.X = reg.A; else if (i.m === 'TXA' && reg.X) reg.A = reg.X; else { simples = false; break; } }
        lo = reg.A; hi = reg.X;
        if (simples && lo && hi && temp(lo) < 0 && temp(hi) < 0) {
          out.push(novoI(f[1]), novoI(f[2], lo), novoI('TAY'), novoI('TXA'), novoI(f[2], hi)); k = util(z + 1); n++; continue;
        }
        // lado esquerdo constante e soma: a ordem não importa
        const ant = []; let p = out.length - 1; while (p >= 0 && ant.length < 2) { if (out[p].rot || out[p].barreira || out[p].cong) break; if (out[p].m) ant.push(p); p--; }
        if (ok && f[2] === 'ADC' && ant.length === 2 && out[ant[0]].m === 'LDX' && out[ant[1]].m === 'LDA' && out[ant[0]].op[0] === '#' && out[ant[1]].op[0] === '#') {
          const eh = out[ant[0]].op, el = out[ant[1]].op; out.splice(ant[0], 1); out.splice(ant[1], 1);
          for (const i of corpo) out.push(novoI(i.m, desce(i.op)));
          out.push(novoI('CLC'), novoI('ADC', el), novoI('TAY'), novoI('TXA'), novoI('ADC', eh)); k = util(z + 1); n++; continue;
        }
      }
    }
    out.push(a);
  }
  return [out, n];
}
const tamanho = (i) => { if (!i.m) return i.barreira ? 400 : 0; if (!i.op || i.op === 'A') return 1; if (/^#|,S$|^\(__|^__t|^__ptr|^\(\$/.test(i.op) || DESVIO[i.m] || i.m === 'BRA') return 2; return 3; };
function encurtar(L) {
  let n = 0; const pos = new Map(), ini = []; let p = 0; L.forEach((i, k) => { ini.push(p); if (i.rot) pos.set(i.rot, p); p += tamanho(i); });
  const out = [], util = (k) => { while (k < L.length && !L[k].m && !L[k].rot && !L[k].barreira) k++; return k; };
  for (let k = 0; k < L.length; k++) {
    const a = L[k], j = util(k + 1), b = L[j], r = b && L[util(j + 1)];
    if (a.m && !a.cong && !a.misto && INVERSO[a.m] && b && b.m === 'JMP' && !b.cong && !b.rot && r && r.rot === a.op && !r.m) {
      const d = pos.get(b.op); if (d !== undefined && Math.abs(d - ini[k]) < 118) { out.push({ ...a, m: INVERSO[a.m], op: b.op, txt: `        ${INVERSO[a.m]} ${b.op}` }); k = j; n++; continue; }
    }
    if (a.m === 'JMP' && !a.cong && !a.misto && !a.rot) { const d = pos.get(a.op); if (d !== undefined && Math.abs(d - ini[k]) < 118) { out.push({ ...a, m: 'BRA', txt: '        BRA ' + a.op }); n++; continue; } }
    out.push(a);
  }
  return [out, n];
}
/** Rótulos L123 que ninguém usa separam trechos à toa. */
function limparRotulos(L) { const usados = new Set(); for (const i of L) for (const m of (i.txt.replace(/;.*$/, '')).matchAll(/\bL\d+\b(?!:)/g)) usados.add(m[0]); return L.filter((i) => !(i.rot && /^L\d+$/.test(i.rot) && !i.m && !usados.has(i.rot))); }

function otimizarTudo(asm) {
  let L = analisar(asm), total = 0;
  for (let volta = 0; volta < 12; volta++) { let s = 0; for (const f of [moldes, numerar, matar]) { const [o, n] = f(L); L = o; s += n; } L = limparRotulos(L); total += s; if (!s) break; }
  for (let v = 0; v < 3; v++) { const [o, n] = encurtar(L); L = limparRotulos(o); total += n; if (!n) break; }
  return L.map((i) => i.txt).join('\n') + `\n; otimizador completo: ${total} mudança(s)`;
}

return otimizarTudo;
})();

// ===== src/compiler/compilador.js =====
// =============================================================================
// Wakatta C — Ponto de entrada do compilador
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Pipeline: fonte → pré-processador → lexer → parser (AST) → análise semântica
//           → gerador de código (Assembly) → otimizador de janela → assembler.
// As bibliotecas <wakatta.h> e <wakatta_math.h> são escritas em Wakatta C (lib/*.c)
// e compiladas junto com o programa; só as funções usadas entram no executável.
// =============================================================================










/**
 * Compila um programa Wakatta C.
 * @returns {{assembly, programa, funcoes, ramUsada, estatisticas}}
 * @throws ErroC (erro no código C) ou Error (erro interno, com explicação)
 */
function compilarC(fonte, opcoes = {}) {
  const lib = opcoes.biblioteca || BIBLIOTECA;
  const macros = new Map();
  const usadas = new Set();                       // bibliotecas incluídas: 'wakatta', 'wakatta_math'
  const incluir = (nome) => {
    const base = nome.replace(/\.h$/, '');
    if (!nome.endsWith('.h') || !lib[nome] || !lib[base + '.c']) return null;
    usadas.add(base);
    return { texto: lib[nome], arq: nome };
  };
  const prog = preprocessar(fonte, 'programa.c', incluir, macros);
  // programa + implementação de cada biblioteca, com um só "fim do arquivo"
  let tokens = prog.tokens.slice(0, -1), fim = prog.tokens[prog.tokens.length - 1];
  for (const base of usadas) {
    const impl = preprocessar(lib[base + '.c'], base + '.c', incluir, macros, new Set([base + '.h'])).tokens;
    fim = impl[impl.length - 1];
    tokens = tokens.concat(impl.slice(0, -1));
  }
  tokens.push(fim);

  const ast = analisar(tokens);
  const sem = analisarSemantica(ast);
  const ger = gerarCodigo(sem, { runtimeInicio: RUNTIME_INICIO, ajudantes: textoAjudantes });
  // #pragma otimizar: programas grandes trocam a clareza do Assembly por tamanho e velocidade
  const total = opcoes.otimizarTudo ?? /^[ \t]*#[ \t]*pragma[ \t]+otimizar\b/m.test(fonte);
  const asm = opcoes.semOtimizacao ? ger.asm : total ? otimizarTudo(otimizar(ger.asm)) : otimizar(ger.asm);
  let programa;
  try {
    programa = montar(asm);
  } catch (e) {
    if (e instanceof ErroMontagem) {
      // Erro no Assembly gerado: normalmente vem de asm("...") escrito pelo programador.
      const err = new Error('Erro ao montar o Assembly gerado (verifique blocos asm):\n' + e.message);
      err.assembly = asm; err.errosMontagem = e.erros;
      throw err;
    }
    throw e;
  }
  return {
    assembly: asm, programa, funcoes: ger.funcoes, ramUsada: ger.ramUsada,
    estatisticas: { bytes: programa.size, linhasAsm: asm.split('\n').length },
  };
}


// ===== src/platform/plataforma.js =====
// =============================================================================
// Wakatta8bits — Adaptadores do navegador (vídeo, áudio, controles)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// O hardware virtual (src/core) não conhece o navegador. Estes adaptadores
// apenas MOSTRAM o quadro, TOCAM as amostras e INFORMAM os botões pressionados.
// =============================================================================

/** Exibe o quadro RGBA da PPU num <canvas> de 256×240. */
class Video {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.img = this.ctx.createImageData(256, 240);
  }
  mostrar(quadro) { this.img.data.set(quadro); this.ctx.putImageData(this.img, 0, 0); }
}

// -------------------------------------------------------------------- áudio
/**
 * Toca as amostras geradas pela APU (o navegador exige um gesto do usuário).
 *
 * Usa apenas AudioBufferSourceNode agendados em sequência: nenhum módulo é
 * carregado (sem AudioWorklet, sem Blob/URL, sem servidor nem socket), então o
 * som funciona igual em file://, no GitHub Pages e em qualquer hospedagem
 * estática — não há como surgir erro de CORS ou de "origem nula".
 */
class SaidaAudio {
  constructor() { this.ctx = null; this.ganho = null; this.ativo = false; this.erro = null; this.proximo = 0; this.fontes = new Set(); }
  async ativar() {
    if (this.ativo) { await this.ctx.resume(); return true; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('Web Audio indisponível neste navegador.');
      this.ctx = new AC();
      this.ganho = this.ctx.createGain();
      this.ganho.gain.value = 0.9;
      this.ganho.connect(this.ctx.destination);
      await this.ctx.resume();
      this.ativo = true;
      return true;
    } catch (e) { this.erro = e.message; return false; }
  }
  get taxa() { return this.ctx ? this.ctx.sampleRate : 44100; }
  /** Agenda um bloco de amostras (um quadro) logo depois do anterior. */
  tocar(amostras) {
    if (!this.ativo || this.ctx.state !== 'running' || !amostras || !amostras.length) return;
    const ctx = this.ctx, agora = ctx.currentTime;
    if (this.proximo < agora + 0.01) this.proximo = agora + 0.04;   // atrasou: recomeça com folga
    if (this.proximo > agora + 0.3) return;                         // adiantou demais (velocidade > 100%): descarta
    const buf = ctx.createBuffer(1, amostras.length, ctx.sampleRate);
    buf.getChannelData(0).set(amostras);
    const f = ctx.createBufferSource();
    f.buffer = buf; f.connect(this.ganho);
    f.onended = () => this.fontes.delete(f);
    f.start(this.proximo);
    this.fontes.add(f);
    this.proximo += amostras.length / ctx.sampleRate;
  }
  /** Silencia imediatamente (pausa, reset). */
  limpar() {
    for (const f of this.fontes) { try { f.stop(); } catch (_) { /* já terminou */ } }
    this.fontes.clear(); this.proximo = 0;
  }
  async suspender() { if (this.ativo) { this.limpar(); await this.ctx.suspend(); } }
}

// -------------------------------------------------------------------- controles
const MAPA_PADRAO = {
  ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
  KeyW: 'UP', KeyS: 'DOWN', KeyA: 'LEFT', KeyD: 'RIGHT',
  KeyX: 'A', Space: 'A', KeyZ: 'B', KeyK: 'A', KeyJ: 'B',
  Enter: 'START', ShiftLeft: 'SELECT', ShiftRight: 'SELECT',
};

/**
 * Junta teclado, Gamepad API e joystick na tela num único estado de 8 bits.
 * As teclas só controlam o jogo quando o foco NÃO está num campo de edição
 * (corrige o defeito I-01 da v0.1).
 */
class Controles {
  constructor(alvoTeclado, aoDigitar) {
    this.mapa = { ...MAPA_PADRAO };
    try { const m = JSON.parse(localStorage.getItem('wakatta.teclas') || 'null'); if (m) this.mapa = m; } catch (_) { /* sem armazenamento */ }
    this.teclas = 0; this.toque = 0; this.aoDigitar = aoDigitar;
    this.ativo = () => true;
    const editavel = (el) => el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.isContentEditable);
    alvoTeclado.addEventListener('keydown', (e) => {
      if (editavel(e.target) || !this.ativo()) return;
      const b = this.mapa[e.code];
      if (b) { this.teclas |= BOTOES[b]; e.preventDefault(); }
      if (e.key.length === 1 && aoDigitar) aoDigitar(e.key.charCodeAt(0));
    });
    alvoTeclado.addEventListener('keyup', (e) => {
      const b = this.mapa[e.code];
      if (b) this.teclas &= ~BOTOES[b];
    });
    window.addEventListener('blur', () => { this.teclas = 0; this.toque = 0; });
  }
  /** Teclas associadas a um botão (ex.: 'A' → ['KeyX', 'Space']). */
  teclasDe(botao) { return Object.keys(this.mapa).filter((k) => this.mapa[k] === botao); }
  /** Troca TODAS as teclas de um botão por uma só; a tecla deixa de servir a outro botão. */
  definirTecla(botao, codigo) {
    for (const k of this.teclasDe(botao)) delete this.mapa[k];
    this.mapa[codigo] = botao; this.teclas = 0; this.salvarMapa();
  }
  restaurarPadrao() {
    this.mapa = { ...MAPA_PADRAO }; this.teclas = 0;
    try { localStorage.removeItem('wakatta.teclas'); } catch (_) { /* ignora */ }
  }
  salvarMapa() { try { localStorage.setItem('wakatta.teclas', JSON.stringify(this.mapa)); } catch (_) { /* ignora */ } }
  /** Liga os botões do joystick na tela (elementos com data-b="UP"…). */
  ligarJoystick(raiz) {
    for (const el of raiz.querySelectorAll('[data-b]')) {
      const bit = BOTOES[el.dataset.b];
      const on = (e) => { e.preventDefault(); this.toque |= bit; el.classList.add('apertado'); };
      const off = (e) => { e.preventDefault(); this.toque &= ~bit; el.classList.remove('apertado'); };
      el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off);
      el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
    }
  }
  /** Lê o primeiro gamepad conectado (mapeamento padrão do navegador). */
  gamepad() {
    if (!navigator.getGamepads) return 0;
    for (const g of navigator.getGamepads()) {
      if (!g) continue;
      const b = (i) => g.buttons[i] && g.buttons[i].pressed;
      let m = 0;
      if (b(0)) m |= BOTOES.A; if (b(1) || b(2)) m |= BOTOES.B;
      if (b(8)) m |= BOTOES.SELECT; if (b(9)) m |= BOTOES.START;
      if (b(12) || g.axes[1] < -0.5) m |= BOTOES.UP; if (b(13) || g.axes[1] > 0.5) m |= BOTOES.DOWN;
      if (b(14) || g.axes[0] < -0.5) m |= BOTOES.LEFT; if (b(15) || g.axes[0] > 0.5) m |= BOTOES.RIGHT;
      return m;
    }
    return 0;
  }
  estado() { return (this.teclas | this.toque | this.gamepad()) & 0xFF; }
}


// ===== src/ide/documentacao.js =====
// =============================================================================
// Wakatta8bits — Visualizador da documentação (docs/*.md embutidos no pacote)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Conversor de Markdown mínimo (títulos, listas, tabelas, código, citações,
// ênfase, links) — suficiente para os capítulos do projeto, sem dependências.
// =============================================================================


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

function markdownParaHtml(md) {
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


// ===== src/ide/editor.js =====
// =============================================================================
// Wakatta8bits — Editor de código (sem dependências, ADR-012)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// <textarea> transparente sobre um <pre> com realce de sintaxe; coluna de
// números de linha onde um clique liga/desliga breakpoint; marcação da linha
// com erro e da linha em execução.
// =============================================================================

class EditorCodigo {
  constructor(raiz, opcoes = {}) {
    this.raiz = raiz;
    raiz.classList.add('editor');
    raiz.innerHTML = `<div class="gutter" aria-hidden="true"></div>
      <div class="area"><div class="marcas"></div><pre aria-hidden="true"></pre>
      <textarea spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Editor de código"></textarea></div>`;
    this.gutter = raiz.querySelector('.gutter');
    this.pre = raiz.querySelector('pre');
    this.ta = raiz.querySelector('textarea');
    this.marcas = raiz.querySelector('.marcas');
    this.linguagem = 'asm';
    this.breakpoints = new Set();     // números de linha
    this.linhaErro = 0; this.linhaPC = 0;
    this.funcoesLib = opcoes.funcoesLib || new Set();
    this.aoMudar = opcoes.aoMudar || (() => {});
    this.aoBreakpoint = opcoes.aoBreakpoint || (() => {});
    this.ta.addEventListener('input', () => { this.linhaErro = 0; this.render(); this.aoMudar(); });
    this.ta.addEventListener('scroll', () => this.sincronizar());
    this.ta.addEventListener('keydown', (e) => this.teclas(e));
    this.gutter.addEventListener('click', (e) => {
      const d = e.target.closest('div[data-l]'); if (!d) return;
      const l = Number(d.dataset.l);
      if (this.breakpoints.has(l)) this.breakpoints.delete(l); else this.breakpoints.add(l);
      this.renderGutter(); this.aoBreakpoint();
    });
  }
  get valor() { return this.ta.value; }
  set valor(v) { this.ta.value = v; this.breakpoints.clear(); this.linhaErro = 0; this.linhaPC = 0; this.render(); this.ta.scrollTop = 0; }
  definirLinguagem(l) { this.linguagem = l; this.render(); }

  teclas(e) {
    const ta = this.ta;
    if (e.key === 'Tab') {
      e.preventDefault();
      const ini = ta.selectionStart, fim = ta.selectionEnd;
      ta.setRangeText('    ', ini, fim, 'end');
      this.render(); this.aoMudar();
    } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      // mantém a indentação da linha atual
      const ini = ta.selectionStart;
      const linha = ta.value.slice(ta.value.lastIndexOf('\n', ini - 1) + 1, ini);
      const ind = /^\s*/.exec(linha)[0];
      e.preventDefault();
      ta.setRangeText('\n' + ind, ini, ta.selectionEnd, 'end');
      this.render(); this.aoMudar();
    }
  }

  render() {
    const t = this.ta.value;
    this.pre.innerHTML = (this.linguagem === 'c' ? realcarC(t, this.funcoesLib) : realcarAsm(t)) + '\n';
    this.renderGutter();
    this.sincronizar();
  }
  renderGutter() {
    const n = this.ta.value.split('\n').length;
    let h = '';
    for (let i = 1; i <= n; i++) {
      const cls = [this.breakpoints.has(i) ? 'bp' : '', i === this.linhaErro ? 'erro' : '', i === this.linhaPC ? 'pc' : ''].join(' ').trim();
      h += `<div data-l="${i}"${cls ? ` class="${cls}"` : ''} title="Clique para ligar/desligar breakpoint">${i}</div>`;
    }
    this.gutter.innerHTML = h;
    this.renderMarcas();
  }
  renderMarcas() {
    const alt = parseFloat(getComputedStyle(this.ta).lineHeight) || 20;
    const topo = parseFloat(getComputedStyle(this.ta).paddingTop) || 0;
    let h = '';
    if (this.linhaErro) h += `<div class="linha-marca erro" style="top:${topo + (this.linhaErro - 1) * alt - this.ta.scrollTop}px"></div>`;
    if (this.linhaPC) h += `<div class="linha-marca pc" style="top:${topo + (this.linhaPC - 1) * alt - this.ta.scrollTop}px"></div>`;
    this.marcas.innerHTML = h;
  }
  sincronizar() {
    this.pre.scrollTop = this.ta.scrollTop; this.pre.scrollLeft = this.ta.scrollLeft;
    this.gutter.scrollTop = this.ta.scrollTop;
    this.renderMarcas();
  }
  marcarErro(linha) { this.linhaErro = linha; this.renderGutter(); this.irPara(linha); }
  marcarPC(linha, rolar = true) {
    if (linha === this.linhaPC) return;
    this.linhaPC = linha; this.renderGutter();
    if (rolar && linha) this.irPara(linha, false);
  }
  irPara(linha, focar = true) {
    if (!linha) return;
    const alt = parseFloat(getComputedStyle(this.ta).lineHeight) || 20;
    const y = (linha - 1) * alt;
    if (y < this.ta.scrollTop || y > this.ta.scrollTop + this.ta.clientHeight - 2 * alt) this.ta.scrollTop = Math.max(0, y - this.ta.clientHeight / 3);
    if (focar) {
      const pos = this.ta.value.split('\n').slice(0, linha - 1).join('\n').length + (linha > 1 ? 1 : 0);
      this.ta.focus(); this.ta.setSelectionRange(pos, pos);
    }
    this.sincronizar();
  }
}


// ===== src/ide/paineis.js =====
// =============================================================================
// Wakatta8bits — Painéis de inspeção do hardware (depurador visual)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Todos leem a máquina com machine.espiar() (sem efeitos colaterais).
// =============================================================================





const corCSS = (i) => `rgb(${PALETA_MESTRA[i * 3]},${PALETA_MESTRA[i * 3 + 1]},${PALETA_MESTRA[i * 3 + 2]})`;
const nomeCor = (i) => `$${hex(i)} — ${NOMES_MATIZES[i >> 4]}, luminosidade ${i & 15}`;

// ====================================================== mudanças do último passo
const NOMES_FLAGS = ['N', 'V', 'I', 'Z', 'C'];
/** Nome do dispositivo de E/S de um endereço $6000–$60FF. */
const dispositivoES = (a) => a < 0x6040 ? 'PPU' : a < 0x6080 ? 'APU' : a < 0x6090 ? 'Entrada' : 'Sistema';
/**
 * Resumo do que o último Passo / Passo a passo / Passo C / Quadro alterou:
 * registradores, flags, bytes de RAM e escritas em dispositivos de E/S.
 */
function resumoMudancas(ide, m) {
  const mu = ide.mudancas;
  if (!mu) return '';
  const e = m.cpu.estado(), itens = [];
  for (const r of ['A', 'X', 'Y', 'SP']) if (mu.regs[r] !== e[r]) {
    itens.push(`<span class="item">${r}: $${hex(mu.regs[r])} <span class="seta">→</span> $${hex(e[r])}</span>`);
  }
  for (const f of NOMES_FLAGS) if (mu.regs[f] !== e[f]) itens.push(`<span class="item">${f}: ${mu.regs[f]} <span class="seta">→</span> ${e[f]}</span>`);
  let k = 0;
  for (const [a, [de, para]] of mu.mem) {
    if (k++ >= 16) { itens.push(`<span class="item">… e mais ${mu.mem.size - 16} bytes</span>`); break; }
    itens.push(`<span class="item">[$${hex(a, 4)}]: $${hex(de)} <span class="seta">→</span> $${hex(para)}</span>`);
  }
  for (const x of mu.es.slice(0, 8)) itens.push(`<span class="item">${dispositivoES(x.a)} $${hex(x.a, 4)} <span class="seta">←</span> $${hex(x.v)}</span>`);
  return `<div class="mudancas"><b>Mudou neste passo</b>${itens.length ? itens.join('') : '<span class="item">nada além do PC</span>'}</div>`;
}

// =============================================================== CPU
class PainelCPU {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide; this.anterior = null;
    raiz.innerHTML = `<div class="regs" id="cpu-regs"></div>
      <div class="flags" id="cpu-flags" aria-label="Flags"></div>
      <div id="cpu-mudancas"></div>
      <div class="legenda" id="cpu-tempo"></div>
      <h3>Próximas instruções</h3><table class="tabela" id="cpu-dis"></table>
      <h3>Pilha ($0100 + SP+1 … $01FF)</h3><div class="hex" id="cpu-pilha"></div>
      <h3>Últimas instruções executadas</h3><table class="tabela" id="cpu-hist"></table>`;
  }
  atualizar(m, simbolos) {
    const c = m.cpu, e = c.estado();
    const regs = [['A', e.A, 2, 'Acumulador'], ['X', e.X, 2, 'Índice X'], ['Y', e.Y, 2, 'Índice Y'], ['SP', e.SP, 2, 'Ponteiro de pilha'], ['PC', e.PC, 4, 'Contador de programa'], ['P', e.P, 2, 'Estado (flags)']];
    // no modo passo compara com o estado ANTES do passo; executando, com a última atualização
    const ref = this.ide.mudancas ? this.ide.mudancas.regs : this.anterior;
    $('#cpu-regs', this.raiz).innerHTML = regs.map(([n, v, d, t]) => {
      const mudou = ref && ref[n] !== v;
      return `<div class="reg${mudou ? ' mudou' : ''}" title="${t}"><span>${n}</span><b>$${hex(v, d)}</b><small>${d === 2 ? v : ''}</small></div>`;
    }).join('');
    $('#cpu-flags', this.raiz).innerHTML = ['N', 'V', 'I', 'Z', 'C'].map(f =>
      `<span class="flag${e[f] ? ' on' : ''}${ref && ref[f] !== undefined && ref[f] !== e[f] ? ' mudou' : ''}" title="${{ N: 'Negativo', V: 'Overflow', I: 'Interrupções mascaradas', Z: 'Zero', C: 'Carry' }[f]}">${f}=${e[f]}</span>`).join('');
    $('#cpu-mudancas', this.raiz).innerHTML = resumoMudancas(this.ide, m);
    $('#cpu-tempo', this.raiz).innerHTML = `Ciclos: <b>${e.cycles}</b> · Instruções: <b>${e.instructions}</b> · Quadro: <b>${m.quadro}</b> · Linha: <b>${m.linha}</b>` +
      (e.halted ? ' · <b>CPU parada</b>' : e.waiting ? ' · dormindo (WAI)' : '');
    this.anterior = { A: e.A, X: e.X, Y: e.Y, SP: e.SP, PC: e.PC, P: e.P };
    const inv = {};
    if (simbolos) for (const [k, v] of Object.entries(simbolos)) if (!k.includes('@') && !(v in inv)) inv[v] = k;
    const dis = desmontarFaixa(a => m.espiar(a), e.PC, 12, inv);
    $('#cpu-dis', this.raiz).innerHTML = '<tr><th>Endereço</th><th>Bytes</th><th>Instrução</th><th>Ciclos</th></tr>' + dis.map((d, i) =>
      `<tr class="${i === 0 ? 'pc' : ''}${m.breakpoints.has(d.end) ? ' bp' : ''}"><td>${inv[d.end] ? escHtml(inv[d.end]) + ' ' : ''}$${hex(d.end, 4)}</td><td>${d.bytes.map(b => hex(b)).join(' ')}</td><td>${escHtml(d.texto)}</td><td>${d.ciclos ?? ''}</td></tr>`).join('');
    let pilha = '';
    const memMud = this.ide.mudancas ? this.ide.mudancas.mem : null;
    for (let a = 0x100 + c.SP + 1; a <= 0x1FF; a++) {
      const v = hex(m.mem[a]);
      pilha += `$${hex(a, 4)}: ${memMud && memMud.has(a) ? `<span class="escrito">${v}</span>` : v}${a === 0x100 + c.SP + 1 ? '  ← topo' : ''}\n`;
    }
    $('#cpu-pilha', this.raiz).innerHTML = pilha || '(vazia — SP = $FF)';
    const hist = m.ultimosPCs(10).reverse();
    $('#cpu-hist', this.raiz).innerHTML = hist.map(pc => { const d = desmontarFaixa(a => m.espiar(a), pc, 1, inv)[0]; return `<tr><td>$${hex(pc, 4)}</td><td>${escHtml(d.texto)}</td></tr>`; }).join('');
  }
}

// =============================================================== Memória
class PainelMemoria {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide; this.base = 0x0000; this.instantaneo = null; this.linhas = 32; this.seguir = true;
    const atalhos = [['Pág. zero', 0x0000], ['Pilha', 0x0100], ['OAM', 0x0200], ['RAM', 0x0300], ['E/S', 0x6000], ['ROM', 0x8000], ['Vetores', 0xFFF0]];
    raiz.innerHTML = `<div class="mem-nav"><label>Endereço <input type="text" id="mem-end" value="$0000" aria-label="Endereço inicial"></label>
      ${atalhos.map(([n, a]) => `<button data-a="${a}">${n}</button>`).join('')}
      <label>Linhas <select id="mem-linhas"><option>16</option><option selected>32</option><option>64</option></select></label>
      <label title="No passo a passo, pula para a página onde a instrução escreveu"><input type="checkbox" id="mem-seguir" checked> seguir escritas</label></div>
      <div id="mem-mudancas"></div>
      <div class="hex" id="mem-hex"></div>
      <p class="legenda"><span class="escrito-ex">Destaque forte</span>: bytes que o último passo escreveu · laranja claro: alterados desde a última atualização · contorno: PC · sublinhado: topo da pilha. A leitura não perturba os registradores de E/S.</p>
      <h3>Mapa de memória</h3><table class="tabela">${MAPA.map(r => `<tr><td>$${hex(r.de, 4)}–$${hex(r.ate, 4)}</td><td><b>${r.nome}</b></td><td style="white-space:normal">${escHtml(r.d)}</td></tr>`).join('')}</table>`;
    $$('button[data-a]', raiz).forEach(b => b.onclick = () => this.ir(Number(b.dataset.a)));
    $('#mem-linhas', raiz).onchange = (e) => { this.linhas = Number(e.target.value); this.ir(this.base); };
    $('#mem-seguir', raiz).onchange = (e) => { this.seguir = e.target.checked; };
    $('#mem-end', raiz).addEventListener('change', (e) => {
      const t = e.target.value.trim().replace(/^\$|^0x/i, '');
      const v = parseInt(t, 16); if (!isNaN(v)) this.ir(v);
    });
  }
  ir(a) { this.base = Math.max(0, Math.min(0x10000 - this.linhas * 16, a & 0xFFF0)); $('#mem-end', this.raiz).value = '$' + hex(this.base, 4); this.instantaneo = null; this.ide.atualizarPaineis(); }
  atualizar(m) {
    const mu = this.ide.mudancas, n = this.linhas * 16;
    // seguir escritas: se o passo escreveu fora da janela, mostra a região da escrita
    if (mu && this.seguir && mu.mem.size) {
      const visivel = [...mu.mem.keys()].some(a => a >= this.base && a < this.base + n);
      if (!visivel) {
        const a = mu.mem.keys().next().value;
        this.base = Math.max(0, Math.min(0x10000 - n, (a & 0xFFF0) - 0x40));
        $('#mem-end', this.raiz).value = '$' + hex(this.base, 4); this.instantaneo = null;
      }
    }
    $('#mem-mudancas', this.raiz).innerHTML = resumoMudancas(this.ide, m);
    const linhas = [], novo = new Uint8Array(n);
    for (let l = 0; l < this.linhas; l++) {
      const a0 = this.base + l * 16;
      let s = `<span class="end">$${hex(a0, 4)}</span>  `, txt = '';
      for (let i = 0; i < 16; i++) {
        const a = a0 + i, v = m.espiar(a); novo[l * 16 + i] = v;
        const cls = [mu && mu.mem.has(a) ? 'escrito' : this.instantaneo && this.instantaneo[l * 16 + i] !== v ? 'mudou' : '', a === m.cpu.PC ? 'pc' : '', a === 0x100 + m.cpu.SP ? 'sp' : ''].join(' ').trim();
        s += (cls ? `<span class="${cls}">${hex(v)}</span>` : hex(v)) + (i === 7 ? '  ' : ' ');
        txt += v >= 32 && v < 127 ? String.fromCharCode(v) : '·';
      }
      linhas.push(s + ' ' + escHtml(txt));
    }
    this.instantaneo = novo;
    $('#mem-hex', this.raiz).innerHTML = linhas.join('\n');
  }
}

// =============================================================== PPU
class PainelPPU {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide; this.sub = 0;
    raiz.innerHTML = `<div class="legenda" id="ppu-status"></div>
      <h3>Tabelas de padrões (tiles) — subpaleta <select id="ppu-sub">${[0, 1, 2, 3].map(i => `<option value="${i}">${i}</option>`).join('')}</select></h3>
      <div style="display:flex;gap:.5rem;flex-wrap:wrap">
        <figure style="margin:0"><canvas id="ppu-pt0" width="128" height="128" class="canvas-pixel" style="width:256px"></canvas><figcaption class="legenda">Tabela 0 — fundo (tiles 0–255; 32–95 = ROM de caracteres)</figcaption></figure>
        <figure style="margin:0"><canvas id="ppu-pt1" width="128" height="128" class="canvas-pixel" style="width:256px"></canvas><figcaption class="legenda">Tabela 1 — sprites</figcaption></figure>
      </div>
      <h3>Tilemap completo (64 × 60 tiles = 512 × 480 px)</h3>
      <canvas id="ppu-mapa" width="512" height="480" class="canvas-pixel" style="width:100%;max-width:512px"></canvas>
      <p class="legenda">O retângulo mostra a área visível (scroll). Pixels transparentes aparecem com a cor de fundo.</p>
      <h3>OAM — 64 sprites (Y, tile, atributo, X)</h3><div style="max-height:14rem;overflow:auto"><table class="tabela" id="ppu-oam"></table></div>`;
    $('#ppu-sub', raiz).onchange = (e) => { this.sub = Number(e.target.value); this.ide.atualizarPaineis(); };
  }
  desenharTabela(canvas, p, base, paleta) {
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(128, 128);
    for (let t = 0; t < 256; t++) {
      const tx = (t & 15) * 8, ty = (t >> 4) * 8;
      for (let y = 0; y < 8; y++) {
        const p0 = p.vram[base + t * 16 + y], p1 = p.vram[base + t * 16 + 8 + y];
        for (let x = 0; x < 8; x++) {
          const c = ((p0 >> (7 - x)) & 1) | (((p1 >> (7 - x)) & 1) << 1);
          const ci = c ? p.vram[paleta + c] : (base ? 0x08 : p.vram[VRAM.PALETA]);
          const k = ((ty + y) * 128 + tx + x) * 4;
          img.data[k] = PALETA_MESTRA[ci * 3]; img.data[k + 1] = PALETA_MESTRA[ci * 3 + 1]; img.data[k + 2] = PALETA_MESTRA[ci * 3 + 2]; img.data[k + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  atualizar(m) {
    const p = m.ppu;
    $('#ppu-status', this.raiz).innerHTML = `PPU_CTRL=$${hex(p.ctrl)} (NMI ${p.nmiHabilitado ? 'ligada' : 'desligada'}, sprites ${p.sprites8x16 ? '8×16' : '8×8'}) · PPU_MASK=$${hex(p.mask)} (bitmap ${p.mask & 1 ? '✓' : '✗'}, fundo ${p.mask & 2 ? '✓' : '✗'}, sprites ${p.mask & 4 ? '✓' : '✗'}) · scroll (${p.scrollX}, ${p.scrollY}) · SPLIT_Y=${p.splitY} · VRAM_ADDR=$${hex(p.vaddr, 4)}`;
    this.desenharTabela($('#ppu-pt0', this.raiz), p, 0x0000, VRAM.PALETA + this.sub * 4);
    this.desenharTabela($('#ppu-pt1', this.raiz), p, 0x1000, VRAM.PALETA + 0x10 + this.sub * 4);
    // tilemap
    const cv = $('#ppu-mapa', this.raiz), ctx = cv.getContext('2d'), img = ctx.createImageData(512, 480);
    const fundo = p.vram[VRAM.PALETA];
    for (let wy = 0; wy < 480; wy++) for (let wx = 0; wx < 512; wx++) {
      let c = p.pixelFundo(wx, wy); if (c < 0) c = fundo;
      const k = (wy * 512 + wx) * 4;
      img.data[k] = PALETA_MESTRA[c * 3]; img.data[k + 1] = PALETA_MESTRA[c * 3 + 1]; img.data[k + 2] = PALETA_MESTRA[c * 3 + 2]; img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = '#ff7a00'; ctx.lineWidth = 2;
    for (const [dx, dy] of [[0, 0], [-512, 0], [0, -480], [-512, -480]]) ctx.strokeRect(p.scrollX + dx + 1, p.scrollY + dy + 1, 254, 238);
    const linhas = [];
    for (let s = 0; s < 64; s++) {
      const o = s * 4, y = p.oam[o];
      if (y >= 240) continue;
      const at = p.oam[o + 2];
      linhas.push(`<tr><td>#${s}</td><td>X=${p.oam[o + 3]}</td><td>Y=${y}</td><td>tile ${p.oam[o + 1]}</td><td>pal ${at & 3}${at & 0x20 ? ' atrás' : ''}${at & 0x40 ? ' ↔' : ''}${at & 0x80 ? ' ↕' : ''}</td></tr>`);
    }
    $('#ppu-oam', this.raiz).innerHTML = linhas.length ? linhas.join('') : '<tr><td>Nenhum sprite visível (Y ≥ 240 esconde o sprite).</td></tr>';
  }
}

// =============================================================== Paleta + editor de tiles
class PainelGraficos {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide;
    this.selMestra = 0x0F; this.selRam = 1;         // entrada da paleta RAM selecionada (0–31)
    this.tile = new Uint8Array(64); this.corTile = 1;
    raiz.innerHTML = `<h3>Paleta mestra — 256 cores (16 matizes × 16 luminosidades)</h3>
      <div class="grade-paleta" id="g-mestra" role="listbox" aria-label="Paleta mestra"></div>
      <p class="legenda" id="g-info"></p>
      <h3>Paleta RAM da PPU ($3F00–$3F1F)</h3>
      <p class="legenda">Escolha uma entrada e depois clique numa cor da paleta mestra para trocá-la (altera o hardware ao vivo). 4 subpaletas de fundo + 4 de sprite, 4 cores cada: no máximo 25 cores simultâneas no modo de tiles.</p>
      <div class="paleta-ram" id="g-ram"></div>
      <button id="g-exp-pal">Gerar código da paleta</button>
      <h3>Editor de tiles 8 × 8 (2 bits por pixel)</h3>
      <div class="editor-tile">
        <div><div class="grade-tile" id="g-tile" aria-label="Pixels do tile"></div>
          <div class="cores-tile" id="g-cores"></div></div>
        <div style="display:flex;flex-direction:column;gap:.35rem">
          <label>Tabela <select id="g-tab"><option value="0">0 — fundo</option><option value="4096">1 — sprites</option></select></label>
          <label>Tile nº <input type="number" id="g-num" min="0" max="255" value="128" style="width:5rem"></label>
          <button id="g-ler">Ler da VRAM</button><button id="g-gravar" class="primario">Gravar na VRAM</button>
          <button id="g-limpar">Limpar</button><button id="g-espelhar">Espelhar ↔</button>
        </div>
      </div>
      <h3>Código do tile</h3>
      <textarea class="codigo-exportado" id="g-codigo" readonly aria-label="Código gerado"></textarea>`;
    this.montar();
  }
  montar() {
    const g = $('#g-mestra', this.raiz);
    g.innerHTML = Array.from({ length: 256 }, (_, i) => `<div data-i="${i}" title="${nomeCor(i)}" style="background:${corCSS(i)}"></div>`).join('');
    g.onclick = (e) => {
      const d = e.target.closest('[data-i]'); if (!d) return;
      this.selMestra = Number(d.dataset.i);
      const m = this.ide.maquina;
      m.ppu.vram[VRAM.PALETA + this.selRam] = this.selMestra;
      this.ide.redesenharTela(); this.atualizar(m);
    };
    $('#g-ram', this.raiz).onclick = (e) => {
      const d = e.target.closest('[data-r]'); if (!d) return;
      this.selRam = Number(d.dataset.r); this.atualizar(this.ide.maquina);
    };
    $('#g-exp-pal', this.raiz).onclick = () => {
      const p = this.ide.maquina.ppu, l = [];
      for (let i = 0; i < 32; i++) l.push(`    palette_set(${i}, 0x${hex(p.vram[VRAM.PALETA + i])});`);
      $('#g-codigo', this.raiz).value = `/* Wakatta C */\n${l.join('\n')}\n\n; Assembly: .BYTE para copiar com VRAM_DATA a partir de $3F00\n        .BYTE ${Array.from({ length: 32 }, (_, i) => '$' + hex(p.vram[VRAM.PALETA + i])).join(', ')}`;
    };
    const gt = $('#g-tile', this.raiz);
    gt.innerHTML = Array.from({ length: 64 }, (_, i) => `<div data-p="${i}"></div>`).join('');
    let pintando = false;
    const pintar = (e) => { const d = e.target.closest('[data-p]'); if (!d) return; this.tile[Number(d.dataset.p)] = this.corTile; this.desenharTile(); };
    gt.addEventListener('pointerdown', (e) => { pintando = true; pintar(e); });
    gt.addEventListener('pointerover', (e) => { if (pintando) pintar(e); });
    window.addEventListener('pointerup', () => { pintando = false; });
    $('#g-cores', this.raiz).onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; this.corTile = Number(b.dataset.c); this.desenharTile(); };
    $('#g-ler', this.raiz).onclick = () => this.lerTile();
    $('#g-gravar', this.raiz).onclick = () => this.gravarTile();
    $('#g-limpar', this.raiz).onclick = () => { this.tile.fill(0); this.desenharTile(); };
    $('#g-espelhar', this.raiz).onclick = () => { for (let y = 0; y < 8; y++) this.tile.subarray(y * 8, y * 8 + 8).reverse(); this.desenharTile(); };
  }
  cores() {
    const p = this.ide.maquina.ppu, tab = Number($('#g-tab', this.raiz).value);
    const base = VRAM.PALETA + (tab ? 0x10 : 0);
    return [0, 1, 2, 3].map(c => c === 0 && tab ? 0x08 : p.vram[base + c]);
  }
  lerTile() {
    const p = this.ide.maquina.ppu, end = Number($('#g-tab', this.raiz).value) + (Number($('#g-num', this.raiz).value) & 255) * 16;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) this.tile[y * 8 + x] = ((p.vram[end + y] >> (7 - x)) & 1) | (((p.vram[end + 8 + y] >> (7 - x)) & 1) << 1);
    this.desenharTile();
  }
  gravarTile() {
    const p = this.ide.maquina.ppu, end = Number($('#g-tab', this.raiz).value) + (Number($('#g-num', this.raiz).value) & 255) * 16;
    for (let y = 0; y < 8; y++) {
      let a = 0, b = 0;
      for (let x = 0; x < 8; x++) { const c = this.tile[y * 8 + x]; a = (a << 1) | (c & 1); b = (b << 1) | (c >> 1); }
      p.vram[end + y] = a; p.vram[end + 8 + y] = b;
    }
    this.ide.redesenharTela(); this.ide.atualizarPaineis();
  }
  desenharTile() {
    const cs = this.cores();
    $$('#g-tile div', this.raiz).forEach((d, i) => { d.style.background = corCSS(cs[this.tile[i]]); });
    $('#g-cores', this.raiz).innerHTML = cs.map((c, i) => `<button data-c="${i}" class="${i === this.corTile ? 'ativo' : ''}" style="background:${corCSS(c)}" title="Cor ${i}${i === 0 ? ' (transparente em sprites)' : ''}"></button>`).join('');
    const n = Number($('#g-num', this.raiz).value) & 255, sprite = Number($('#g-tab', this.raiz).value) !== 0;
    const texto = Array.from({ length: 8 }, (_, y) => '    "' + Array.from(this.tile.subarray(y * 8, y * 8 + 8)).join('') + '"').join('\n');
    const bytes = [];
    for (let y = 0; y < 8; y++) { let a = 0; for (let x = 0; x < 8; x++) a = (a << 1) | (this.tile[y * 8 + x] & 1); bytes.push(a); }
    for (let y = 0; y < 8; y++) { let b = 0; for (let x = 0; x < 8; x++) b = (b << 1) | (this.tile[y * 8 + x] >> 1); bytes.push(b); }
    $('#g-codigo', this.raiz).value = `/* Wakatta C */\n${sprite ? 'sprite_from_text' : 'tile_from_text'}(${n},\n${texto});\n\n; Assembly (16 bytes: plano 0 e plano 1)\n        .BYTE ${bytes.map(b => '$' + hex(b)).join(', ')}`;
  }
  atualizar(m) {
    const p = m.ppu;
    $$('#g-mestra div', this.raiz).forEach((d, i) => d.classList.toggle('sel', i === p.vram[VRAM.PALETA + this.selRam]));
    const nomes = ['Fundo 0', 'Fundo 1', 'Fundo 2', 'Fundo 3', 'Sprite 0', 'Sprite 1', 'Sprite 2', 'Sprite 3'];
    $('#g-ram', this.raiz).innerHTML = nomes.map((n, s) => `<div><div class="legenda" style="margin:0">${n}</div><div class="subpaleta">${[0, 1, 2, 3].map(c => {
      const r = s * 4 + c, ci = p.vram[VRAM.PALETA + r];
      return `<div data-r="${r}" class="${r === this.selRam ? 'sel' : ''}" title="$${hex(VRAM.PALETA + r, 4)} = $${hex(ci)}" style="background:${corCSS(ci)}"></div>`;
    }).join('')}</div></div>`).join('');
    const ci = p.vram[VRAM.PALETA + this.selRam];
    $('#g-info', this.raiz).textContent = `Entrada selecionada: $${hex(VRAM.PALETA + this.selRam, 4)} → cor ${nomeCor(ci)} (RGB ${PALETA_MESTRA[ci * 3]}, ${PALETA_MESTRA[ci * 3 + 1]}, ${PALETA_MESTRA[ci * 3 + 2]})`;
    this.desenharTile();
  }
}

// =============================================================== Áudio
class PainelAudio {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide; this.ultimo = null;
    raiz.innerHTML = `<p class="legenda" id="au-estado"></p><div class="canais" id="au-canais"></div>
      <h3>Forma de onda da saída (último quadro)</h3><canvas id="au-onda" width="600" height="90" style="width:100%;height:90px;background:var(--cod-bg);border-radius:6px"></canvas>
      <p class="legenda">O som é sintetizado pela APU a partir dos registradores ($6040–$6061). Nenhum arquivo de áudio é usado.</p>`;
  }
  atualizar(m) {
    const a = m.apu;
    $('#au-estado', this.raiz).innerHTML = `ENABLE=$${hex(a.enable)} · MASTER=${a.master}/15 · taxa ${a.taxa} Hz · áudio do navegador: <b>${this.ide.audio.ativo ? 'ativo' : 'desativado (clique em "Som")'}</b>`;
    $('#au-canais', this.raiz).innerHTML = a.canais.map((c, i) => `<div class="canal${c.ativo && c.vol ? ' tocando' : ''}"><b>${NOMES_CANAIS[i]}</b> <small>$${hex(0x6040 + i * 8, 4)}</small><br>
      ${c.ativo ? 'tocando' : 'parado'} · ${c.freq} Hz${i < 2 ? ` · duty ${[12.5, 25, 50, 75][c.ctrl >> 6]}%` : ''}${i === 3 && c.ctrl & 0x20 ? ' · curto' : ''}
      <div class="medidor" title="volume ${c.vol}/15"><i style="width:${c.vol / 15 * 100}%"></i></div>
      <small>volume ${c.vol} · duração ${c.length ? c.contLen + '/' + c.length + ' quadros' : '∞'}${c.ctrl & 0x10 ? ' · envelope' : ''}</small></div>`).join('');
    const cv = $('#au-onda', this.raiz), ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    const s = this.ultimo;
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--acento'); ctx.lineWidth = 1.5; ctx.beginPath();
    if (s) for (let x = 0; x < cv.width; x++) { const v = s[Math.floor(x / cv.width * s.length)] || 0; const y = cv.height / 2 - v * cv.height * 1.6; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    else { ctx.moveTo(0, cv.height / 2); ctx.lineTo(cv.width, cv.height / 2); }
    ctx.stroke();
  }
}

// =============================================================== Hardware (diagrama didático)
class PainelHardware {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide;
    raiz.innerHTML = `<div class="diagrama"><svg viewBox="0 0 620 300" role="img" aria-label="Diagrama de blocos da Wakatta8bits">
      <rect class="bloco" id="hw-cpu" x="20" y="20" width="170" height="120" rx="10"/>
      <text x="35" y="44">CPU 8 bits</text>
      <text class="peq" id="hw-regs1" x="35" y="68"></text><text class="peq" id="hw-regs2" x="35" y="88"></text>
      <text class="peq" id="hw-regs3" x="35" y="108"></text><text class="peq" id="hw-regs4" x="35" y="128"></text>
      <path class="barramento" id="hw-bus" d="M190 80 H600 M260 80 V170 M360 80 V170 M460 80 V170 M560 80 V170 M110 140 V170"/>
      <text class="peq" x="240" y="70">barramento de endereços (16 bits) + dados (8 bits)</text>
      <rect class="bloco" id="hw-ram" x="20" y="170" width="160" height="100" rx="10"/><text x="35" y="194">Memória</text>
      <text class="peq" x="35" y="214">RAM $0000–$5FFF</text><text class="peq" x="35" y="232">ROM $8000–$FFFF</text><text class="peq" x="35" y="250" id="hw-mem"></text>
      <rect class="bloco" id="hw-ppu" x="210" y="170" width="95" height="100" rx="10"/><text x="225" y="194">PPU</text><text class="peq" x="220" y="214">$6000–$603F</text><text class="peq" x="220" y="232">vídeo</text>
      <rect class="bloco" id="hw-apu" x="315" y="170" width="95" height="100" rx="10"/><text x="330" y="194">APU</text><text class="peq" x="325" y="214">$6040–$607F</text><text class="peq" x="325" y="232">som</text>
      <rect class="bloco" id="hw-ent" x="420" y="170" width="95" height="100" rx="10"/><text x="430" y="194">Entrada</text><text class="peq" x="430" y="214">$6080–$608F</text><text class="peq" x="430" y="232">controles</text>
      <rect class="bloco" id="hw-sis" x="525" y="170" width="85" height="100" rx="10"/><text x="535" y="194">Sistema</text><text class="peq" x="533" y="214">$6090–$60FF</text><text class="peq" x="533" y="232">tempo, RNG</text>
    </svg></div>
    <h3>Acessos ao barramento na última instrução executada com "Passo"</h3>
    <table class="tabela" id="hw-rastro"></table>
    <p class="legenda">Cada linha é um ciclo de barramento: a CPU coloca um endereço e lê ou escreve um byte. Os blocos destacados no diagrama são os dispositivos que responderam. A busca da instrução (opcode e operandos) também é leitura de memória.</p>`;
  }
  dispositivo(a) {
    if (a < 0x6000 || a >= 0x8000) return 'ram';
    if (a < 0x6040) return 'ppu'; if (a < 0x6080) return 'apu'; if (a < 0x6090) return 'ent'; if (a <= 0x60FF) return 'sis';
    return 'ram';
  }
  atualizar(m) {
    const c = m.cpu;
    $('#hw-regs1', this.raiz).textContent = `A=$${hex(c.A)}  X=$${hex(c.X)}  Y=$${hex(c.Y)}`;
    $('#hw-regs2', this.raiz).textContent = `PC=$${hex(c.PC, 4)}  SP=$${hex(c.SP)}`;
    $('#hw-regs3', this.raiz).textContent = `P=${['N', 'V', '-', '-', '-', 'I', 'Z', 'C'].map((f, i) => (c.P >> (7 - i)) & 1 ? f : '·').join('')}`;
    $('#hw-regs4', this.raiz).textContent = `ciclos ${c.cycles}`;
    const r = m.rastro || [];
    const ativos = new Set(r.map(x => this.dispositivo(x.a)));
    for (const d of ['ram', 'ppu', 'apu', 'ent', 'sis']) $('#hw-' + d, this.raiz).classList.toggle('ativo', ativos.has(d));
    $('#hw-cpu', this.raiz).classList.toggle('ativo', r.length > 0);
    $('#hw-bus', this.raiz).classList.toggle('ativo', r.length > 0);
    $('#hw-mem', this.raiz).textContent = r.length ? `último: $${hex(r[r.length - 1].a, 4)}` : '';
    const nomes = { ram: 'Memória', ppu: 'PPU', apu: 'APU', ent: 'Entrada', sis: 'Sistema' };
    $('#hw-rastro', this.raiz).innerHTML = r.length
      ? '<tr><th>#</th><th>Operação</th><th>Endereço</th><th>Dado</th><th>Dispositivo</th></tr>' + r.map((x, i) => `<tr><td>${i + 1}</td><td>${x.w ? 'ESCRITA' : 'leitura'}</td><td>$${hex(x.a, 4)}</td><td>$${hex(x.v)}</td><td>${nomes[this.dispositivo(x.a)]}</td></tr>`).join('')
      : '<tr><td>Use o botão "Passo" para ver os acessos de uma instrução.</td></tr>';
  }
}


// ===== src/ide/util.js =====
// =============================================================================
// Wakatta8bits — Utilitários da interface: tema, fonte, armazenamento, realce
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// =============================================================================

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** localStorage protegido (pode falhar em janela anônima ou ser bloqueado). */
const guardar = {
  ler(chave, padrao = null) { try { const v = localStorage.getItem(chave); return v === null ? padrao : JSON.parse(v); } catch (_) { return padrao; } },
  gravar(chave, valor) { try { localStorage.setItem(chave, JSON.stringify(valor)); return true; } catch (_) { return false; } },
};

// --------------------------------------------------------------- tema e fonte (ADR-010)
const ESCALAS = [0.8, 0.9, 1, 1.12, 1.25, 1.4, 1.6, 1.8];

function aplicarPreferencias() {
  const tema = guardar.ler('wakatta.tema', 'claro');
  document.documentElement.dataset.tema = tema === 'escuro' ? 'escuro' : 'claro';
  const esc = guardar.ler('wakatta.escala', 1);
  document.documentElement.style.setProperty('--escala', ESCALAS.includes(esc) ? esc : 1);
}

/** Liga os botões de tema e de tamanho de fonte presentes na página. */
function ligarAcessibilidade() {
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
function baixar(nome, texto) {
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

function realcarAsm(texto) {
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

function realcarC(texto, funcoesLib = new Set()) {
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


// ===== src/ide/main.js =====
// =============================================================================
// Wakatta8bits — IDE (controlador principal)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Liga editor, compilador/assembler, máquina virtual, adaptadores do navegador
// e painéis. A lógica de qualquer programa ou jogo roda DENTRO da máquina
// virtual — este arquivo só controla a execução e mostra o estado.
// =============================================================================









const MODOS_IDE = {
  hardware: { nome: 'Hardware', ling: 'asm', aba: 'hardware', dica: 'Explore a máquina: execute passo a passo e observe o barramento, os registradores e a memória.' },
  assembly: { nome: 'Assembly', ling: 'asm', aba: 'cpu', dica: 'Programe a CPU diretamente. Compile (Ctrl+Enter) e depois Execute (F5) ou siga Passo a passo.' },
  c: { nome: 'C', ling: 'c', aba: 'asmgerado', dica: 'Wakatta C: compare cada linha de C com o Assembly gerado.' },
  jogos: { nome: 'Jogos', ling: 'c', aba: 'cpu', dica: 'Jogos escritos em Wakatta C. Compile, clique em ▶ Executar e depois na tela para jogar.' },
};
const MODELO_ASM = `; Novo programa em Assembly da Wakatta8bits
inicio:
        LDA #'O'
        STA CONSOLE_CHAR
        LDA #'K'
        STA CONSOLE_CHAR
        HLT
`;
const MODELO_C = `#include <wakatta.h>

int main() {
    println("Ola, Wakatta8bits!");
    return 0;
}
`;
const FUNCOES_LIB = new Set([...(BIBLIOTECA['wakatta.h'] + '\n' + BIBLIOTECA['wakatta_math.h']).matchAll(/^\w[\w\s*]*?\b(\w+)\s*\(/gm)].map(m => m[1]));

class IDE {
  constructor() {
    this.maquina = new Machine();
    this.programa = null;        // resultado da montagem
    this.compilacao = null;      // resultado do compilador C (se houver)
    this.rodando = false;
    this.velocidade = 1;
    this.modo = guardar.ler('wakatta.modo', 'c');
    if (!MODOS_IDE[this.modo]) this.modo = 'c';
    this.video = new Video($('#tela'));
    this.audio = new SaidaAudio();
    this.controles = new Controles(window, (ch) => this.maquina.entrada.digitar(ch));
    this.controles.ativo = () => this.rodando;
    this.controles.ligarJoystick($('#joystick'));
    ligarDialogoTeclas(this.controles);
    this.editor = new EditorCodigo($('#editor'), {
      funcoesLib: FUNCOES_LIB,
      aoMudar: () => this.agendarAutosave(),
      aoBreakpoint: () => this.sincronizarBreakpoints(),
    });
    this.paineis = {
      cpu: new PainelCPU($('#aba-cpu'), this),
      memoria: new PainelMemoria($('#aba-memoria'), this),
      ppu: new PainelPPU($('#aba-ppu'), this),
      graficos: new PainelGraficos($('#aba-graficos'), this),
      audio: new PainelAudio($('#aba-audio'), this),
      hardware: new PainelHardware($('#aba-hardware'), this),
    };
    this.abaAtiva = 'cpu';
    this.maquina.aoConsole = (t) => this.escreverConsole(t);
    this.maquina.aoAudio = (s) => { this.audio.tocar(s); this.paineis.audio.ultimo = s; };
    this.ritmo = guardar.ler('wakatta.ritmo', 4);
    this.animando = null;          // temporizador do "Passo a passo" automático
    this.mudancas = null;          // o que o último passo alterou (registradores, memória, E/S)
    this.fonteCompilada = null;    // texto que gerou o programa carregado
    this.ligarInterface();
    $('#sel-ritmo').value = String(this.ritmo);
    this.aplicarLayout(guardar.ler('wakatta.layout.amplo', true));
    this.trocarModo(this.modo, true);
    this.laco = this.laco.bind(this);
    requestAnimationFrame(this.laco);
  }

  // ------------------------------------------------------------ interface
  ligarInterface() {
    $$('.modos button').forEach(b => b.onclick = () => this.trocarModo(b.dataset.modo));
    $$('.abas [data-aba]').forEach(b => b.onclick = () => this.mostrarAba(b.dataset.aba));
    $$('.abas-saida [data-saida]').forEach(b => b.onclick = () => this.mostrarAbaSaida(b.dataset.saida));
    $('#bt-executar').onclick = () => this.executarOuPausar();
    $('#bt-montar').onclick = () => this.construir();
    $('#bt-passo').onclick = () => this.passo();
    $('#bt-animar').onclick = () => this.alternarAnimacao();
    $('#sel-ritmo').onchange = (e) => { this.ritmo = Number(e.target.value); guardar.gravar('wakatta.ritmo', this.ritmo); if (this.animando) { this.pararAnimacao(); this.iniciarAnimacao(); } };
    $('#bt-ampliar').onclick = () => this.alternarLayout();
    $('#bt-passo-c').onclick = () => this.passoC();
    $('#bt-quadro').onclick = () => this.quadro();
    $('#bt-reset').onclick = () => this.reiniciar();
    $('#bt-som').onclick = () => this.alternarSom();
    $('#sel-velocidade').onchange = (e) => { this.velocidade = Number(e.target.value); };
    $('#sel-exemplo').onchange = (e) => { if (e.target.value !== '') this.abrirExemplo(Number(e.target.value)); };
    $('#bt-guia').onclick = () => this.atualizarGuia();
    $('#bt-novo').onclick = () => { if (confirmarDescarte(this)) { this.editor.valor = this.ling() === 'c' ? MODELO_C : MODELO_ASM; this.nomeArquivo = null; this.agendarAutosave(); } };
    $('#bt-salvar').onclick = () => baixar(this.nomeArquivo || (this.ling() === 'c' ? 'programa.c' : 'programa.asm'), this.editor.valor);
    $('#bt-abrir').onclick = () => $('#arquivo').click();
    $('#arquivo').onchange = (e) => this.abrirArquivo(e.target.files[0]);
    $('#bt-exportar').onclick = () => this.exportarProjeto();
    $('#bt-joystick').onclick = () => { $('#joystick').classList.toggle('visivel'); };
    $('#bt-tela-cheia').onclick = () => { const t = $('#tela'); (t.requestFullscreen || t.webkitRequestFullscreen || (() => {})).call(t); };
    $('#bt-limpar-console').onclick = () => { $('#console').textContent = ''; };
    $('#tela').onclick = () => { $('#tela').focus(); if (!this.audio.ativo) this.alternarSom(); };
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); this.construir(); }
      else if (e.key === 'F5') { e.preventDefault(); this.executarOuPausar(); }
      else if (e.key === 'F10') { e.preventDefault(); this.passo(); }
      else if (e.key === 'F8') { e.preventDefault(); this.alternarAnimacao(); }
      else if (e.key === 'F11') { e.preventDefault(); this.passoC(); }
      else if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); $('#bt-salvar').click(); }
    });
    $('#erros').addEventListener('click', (e) => { const l = e.target.closest('[data-linha]'); if (l) this.editor.marcarErro(Number(l.dataset.linha)); });
    $('#asm-gerado').addEventListener('click', (e) => { const l = e.target.closest('[data-cl]'); if (l) this.editor.irPara(Number(l.dataset.cl)); });
  }

  ling() { return MODOS_IDE[this.modo].ling; }

  trocarModo(modo, inicial = false) {
    if (!inicial) this.salvarAgora();
    this.pausar();
    this.modo = modo; guardar.gravar('wakatta.modo', modo);
    $$('.modos button').forEach(b => { b.classList.toggle('ativo', b.dataset.modo === modo); b.setAttribute('aria-pressed', String(b.dataset.modo === modo)); });
    $('#dica-modo').textContent = MODOS_IDE[modo].dica;
    this.editor.definirLinguagem(this.ling());
    $('#bt-passo-c').hidden = this.ling() !== 'c';
    $('#aba-bt-asmgerado').hidden = this.ling() !== 'c';
    // lista de exemplos do modo
    const sel = $('#sel-exemplo');
    const lista = EXEMPLOS.map((e, i) => ({ e, i })).filter(({ e }) => e.modo === modo);
    sel.innerHTML = `<option value="">— ${modo === 'jogos' ? 'Jogos' : 'Exemplos'} (${lista.length}) —</option>` +
      lista.map(({ e, i }) => `<option value="${i}">${escHtml(e.titulo)}</option>`).join('');
    const salvo = guardar.ler('wakatta.codigo.' + modo, null);
    if (salvo && salvo.texto) { this.editor.valor = salvo.texto; this.nomeArquivo = salvo.nome || null; }
    else if (lista.length) this.abrirExemplo(lista[0].i, false);
    else this.editor.valor = this.ling() === 'c' ? MODELO_C : MODELO_ASM;
    this.atualizarGuia();
    this.mostrarAba(MODOS_IDE[modo].aba === 'asmgerado' && this.ling() !== 'c' ? 'cpu' : MODOS_IDE[modo].aba);
    $('#joystick').classList.toggle('visivel', modo === 'jogos' && matchMedia('(pointer: coarse)').matches);
    this.construir();
  }

  mostrarAba(aba) {
    this.abaAtiva = aba;
    $$('.abas [data-aba]').forEach(b => { b.classList.toggle('ativo', b.dataset.aba === aba); b.setAttribute('aria-selected', String(b.dataset.aba === aba)); });
    $$('.conteudo-aba.insp').forEach(c => c.classList.toggle('ativo', c.id === 'aba-' + aba));
    this.atualizarPaineis();
  }

  /**
   * Aponta o botão 📖 Explicação para a explicação do exemplo aberto (campo
   * "guia" gerado por tools/build.mjs) ou, sem exemplo reconhecido, para o
   * capítulo de passo a passo do modo atual.
   */
  atualizarGuia() {
    const nome = this.nomeArquivo;
    const e = EXEMPLOS.find(x => x.modo === this.modo && nome && x.caminho.endsWith('/' + nome));
    const geral = { c: '25-exemplos-c-passo-a-passo', jogos: '26-jogos-passo-a-passo' }[this.modo] || '27-exemplos-assembly-passo-a-passo';
    const alvo = (e && e.guia) || geral;
    const bt = $('#bt-guia');
    bt.href = 'docs.html#' + alvo;
    bt.title = e && e.guia ? `Explicação passo a passo de "${e.titulo}" (abre numa nova aba)` : 'Guias passo a passo da documentação (abre numa nova aba)';
  }

  abrirExemplo(i, construir = true) {
    const e = EXEMPLOS[i];
    this.editor.valor = e.texto;
    this.nomeArquivo = e.caminho.split('/').pop();
    $('#sel-exemplo').value = String(i);
    this.atualizarGuia();
    this.salvarAgora();
    if (construir) this.construir();
  }

  abrirArquivo(arq) {
    if (!arq) return;
    const r = new FileReader();
    r.onload = () => {
      const t = String(r.result);
      if (arq.name.endsWith('.json')) {
        try {
          const p = JSON.parse(t);
          if (p.formato !== 'wakatta8bits-projeto') throw new Error('arquivo não é um projeto Wakatta8bits');
          if (MODOS_IDE[p.modo]) this.trocarModo(p.modo);
          this.editor.valor = p.codigo; this.nomeArquivo = p.nome;
        } catch (err) { this.mostrarErros(`<span class="erro">Não foi possível abrir o projeto: ${escHtml(err.message)}</span>`); return; }
      } else {
        const ehC = /\.(c|h)$/i.test(arq.name);
        if (ehC !== (this.ling() === 'c')) this.trocarModo(ehC ? 'c' : 'assembly');
        this.editor.valor = t; this.nomeArquivo = arq.name;
      }
      this.salvarAgora(); this.construir();
    };
    r.readAsText(arq);
    $('#arquivo').value = '';
  }

  exportarProjeto() {
    const p = { formato: 'wakatta8bits-projeto', versao: 1, modo: this.modo, nome: this.nomeArquivo || (this.ling() === 'c' ? 'programa.c' : 'programa.asm'), codigo: this.editor.valor, data: new Date().toISOString() };
    baixar((p.nome.replace(/\.\w+$/, '') || 'projeto') + '.wakatta.json', JSON.stringify(p, null, 2));
  }

  agendarAutosave() { clearTimeout(this.tAuto); this.tAuto = setTimeout(() => this.salvarAgora(), 600); }
  salvarAgora() { guardar.gravar('wakatta.codigo.' + this.modo, { texto: this.editor.valor, nome: this.nomeArquivo }); }

  // ------------------------------------------------------------ construção
  /**
   * Compila (C) ou monta (Assembly) e carrega na máquina — SEM executar.
   * A execução só começa com ▶ Executar, Passo, Passo a passo, Passo C ou Quadro.
   */
  construir() {
    this.pararAnimacao();
    this.pausar();
    this.audio.limpar();
    this.mudancas = null;
    const fonte = this.editor.valor;
    this.compilacao = null;
    $('#console').textContent = '';
    const t0 = performance.now();
    try {
      if (this.ling() === 'c') {
        this.compilacao = compilarC(fonte);
        this.programa = this.compilacao.programa;
      } else {
        this.programa = montar(fonte);
      }
    } catch (e) {
      this.programa = null;
      if (e instanceof ErroC) {
        this.mostrarErros(`<span class="erro clicavel" data-linha="${e.arquivo === 'programa.c' ? e.linha : 0}">${escHtml(e.message)}</span>`);
        if (e.arquivo === 'programa.c') this.editor.marcarErro(e.linha);
      } else if (e instanceof ErroMontagem) {
        this.mostrarErros(e.erros.map(x => `<span class="erro clicavel" data-linha="${x.linha}">linha ${x.linha}:${x.coluna}: ${escHtml(x.msg)}</span>`).join('\n'));
        this.editor.marcarErro(e.erros[0].linha);
      } else {
        this.mostrarErros(`<span class="erro">${escHtml(e.message)}</span>`);
        console.error(e);
      }
      this.fonteCompilada = null;
      this.atualizarEstado('erro de compilação');
      return false;
    }
    const ms = (performance.now() - t0).toFixed(0);
    this.editor.marcarErro(0);
    this.maquina.carregar(this.programa);
    this.sincronizarBreakpoints();
    const c = this.compilacao;
    this.mostrarErros(`<span class="ok">✓ ${c ? 'Compilado' : 'Montado'} em ${ms} ms — ${this.programa.size} bytes de ROM` +
      (c ? `, ${c.ramUsada} bytes de RAM global, funções: ${c.funcoes.length}` : '') + '.</span>' +
      (c ? '' : `\nPonto de entrada: $${hex(this.programa.entry ?? 0x8000, 4)}.`));
    this.fonteCompilada = fonte;
    this.mostrarAssembly();
    this.redesenharTela();
    this.editor.marcarPC(0);
    this.atualizarPaineis();
    this.atualizarEstado('compilado — clique em ▶ Executar ou em Passo');
    return true;
  }

  mostrarErros(html) { $('#erros').innerHTML = html; if (/class="erro/.test(html)) this.mostrarAbaSaida('erros'); }
  mostrarAbaSaida(qual) {
    $$('.abas-saida button').forEach(b => b.classList.toggle('ativo', b.dataset.saida === qual));
    $$('.saida-conteudo').forEach(c => c.classList.toggle('ativo', c.id === qual + '-caixa'));
  }

  /** Assembly gerado (C) com links para a linha de C; ou listagem (Assembly). */
  mostrarAssembly() {
    const alvo = $('#asm-gerado');
    if (this.compilacao) {
      let linhaC = 0;
      alvo.innerHTML = this.compilacao.assembly.split('\n').map(l => {
        const m = /^\s*\.LINE\s+(\d+)/.exec(l);
        if (m) { linhaC = Number(m[1]); return `<span class="tk-com clicavel" data-cl="${linhaC}">; ── linha ${linhaC} do C ──</span>`; }
        return escHtml(l);
      }).join('\n');
    } else alvo.textContent = '';
    $('#listagem').textContent = this.programa ? formatarListagem(this.programa.listing) : '';
  }

  /** Converte linhas do editor com breakpoint em endereços. */
  sincronizarBreakpoints() {
    const m = this.maquina; m.breakpoints.clear();
    if (!this.programa) return;
    const mapa = this.compilacao ? this.programa.cLineMap : this.programa.lineMap;
    const primeiro = new Map();
    for (const [end, l] of Object.entries(mapa)) { const a = Number(end); if (!primeiro.has(l) || a < primeiro.get(l)) primeiro.set(l, a); }
    for (const l of this.editor.breakpoints) if (primeiro.has(l)) m.breakpoints.add(primeiro.get(l));
    this.atualizarPaineis();
  }

  linhaDoPC() {
    if (!this.programa) return 0;
    const mapa = this.compilacao ? this.programa.cLineMap : this.programa.lineMap;
    return mapa[this.maquina.cpu.PC] || 0;
  }

  // ------------------------------------------------------------ execução
  executarOuPausar() { if (this.rodando) this.pausar(); else this.executar(); }
  /** Garante um programa carregado e atualizado com o editor (recompila se o texto mudou). */
  programaPronto() {
    if (this.programa && this.fonteCompilada === this.editor.valor) return true;
    return this.construir();
  }
  executar() {
    this.pararAnimacao();
    if (!this.programaPronto()) return;
    if (this.maquina.cpu.halted) this.maquina.reset();
    this.mudancas = null;
    this.rodando = true; this.acumulado = 0; this.ultimoT = performance.now();
    this.maquina.rastrear = false;
    this.editor.marcarPC(0);
    $('#bt-executar').innerHTML = '⏸ Pausar'; $('#bt-executar').classList.remove('primario');
    this.atualizarEstado('executando');
    $('#tela').focus({ preventScroll: true });
  }
  pausar() {
    if (!this.rodando) return;
    this.rodando = false;
    $('#bt-executar').innerHTML = '▶ Executar'; $('#bt-executar').classList.add('primario');
    this.audio.limpar();
    this.editor.marcarPC(this.linhaDoPC());
    this.atualizarEstado('pausado');
    this.atualizarPaineis();
  }
  reiniciar() {
    const estava = this.rodando; this.pararAnimacao(); this.pausar();
    if (!this.programa) return;
    this.maquina.reset(); $('#console').textContent = ''; this.mudancas = null; this.audio.limpar();
    this.redesenharTela(); this.editor.marcarPC(this.linhaDoPC());
    this.atualizarPaineis(); this.atualizarEstado('reiniciado');
    if (estava) this.executar();
  }

  tratarParada(r) {
    if (!r || r.tipo === 'quadro') return false;
    this.pararAnimacao();
    this.pausar();
    const m = this.maquina;
    const txt = { hlt: 'Programa terminou (HLT).', brk: `BRK em $${hex(m.cpu.PC, 4)} — continue com Executar.`, breakpoint: r.msg, erro: 'Erro de execução: ' + r.msg }[r.tipo] || r.msg;
    this.atualizarEstado(txt);
    if (r.tipo === 'erro') { this.mostrarErros(`<span class="erro">${escHtml(txt)}</span>`); }
    this.editor.marcarPC(this.linhaDoPC());
    this.atualizarPaineis();
    return true;
  }

  laco(t) {
    requestAnimationFrame(this.laco);
    if (this.rodando) {
      this.acumulado += Math.min(100, t - this.ultimoT) * this.velocidade;
      this.ultimoT = t;
      const ms = 1000 / TEMPO.QUADROS_POR_SEGUNDO;
      let n = 0;
      while (this.acumulado >= ms && n < 8) {
        this.acumulado -= ms; n++;
        this.maquina.entrada.definir(0, this.controles.estado());
        const r = this.maquina.executarQuadro();
        if (this.tratarParada(r)) break;
      }
      if (n) {
        this.redesenharTela();
        if (!this.ultimoPainel || t - this.ultimoPainel > 250) { this.ultimoPainel = t; this.atualizarPaineis(); this.atualizarEstado('executando'); }
      }
    }
    this.verificarAvisos();
  }

  // ------------------------------------------------------------ depuração
  /** Fotografa memória e registradores antes de um passo/quadro. */
  capturar() { const m = this.maquina; this.antes = { mem: m.mem.slice(0, 0x6000), regs: m.cpu.estado() }; }
  /** Compara com a fotografia: o que mudou fica destacado nos painéis CPU e Memória. */
  registrarMudancas() {
    const m = this.maquina, a = this.antes;
    if (!a) return;
    const mem = new Map();
    for (let i = 0; i < 0x6000; i++) if (a.mem[i] !== m.mem[i]) mem.set(i, [a.mem[i], m.mem[i]]);
    const es = (m.rastro || []).filter(x => x.w && x.a >= 0x6000 && x.a <= 0x60FF);
    this.mudancas = { regs: a.regs, mem, es };
    this.antes = null;
  }

  /** Executa UMA instrução e destaca tudo o que ela alterou. Retorna false se parou. */
  umPasso() {
    if (!this.programaPronto()) return false;
    const m = this.maquina;
    this.capturar();
    m.rastro = []; m.rastrear = true;
    if (m.breakpoints.has(m.cpu.PC)) m.pularBreakpoint = m.cpu.PC;
    const r = m.passo();
    m.rastrear = false;
    this.registrarMudancas();
    if (r.parada) this.tratarParada(r.parada);
    this.redesenharTela();
    this.editor.marcarPC(this.linhaDoPC());
    this.atualizarPaineis();
    if (!r.parada) this.atualizarEstado(`${this.animando ? 'passo a passo' : 'passo'} · PC=$${hex(m.cpu.PC, 4)}`);
    return !r.parada;
  }
  passo() { this.pararAnimacao(); this.pausar(); this.umPasso(); }

  /** "Passo a passo" automático: uma instrução por tique, no ritmo escolhido. */
  alternarAnimacao() { if (this.animando) { this.pararAnimacao(); this.atualizarEstado('passo a passo pausado'); } else this.iniciarAnimacao(); }
  iniciarAnimacao() {
    this.pausar();
    if (!this.programaPronto()) return;
    if (this.maquina.cpu.halted) { this.atualizarEstado('a CPU está parada (HLT) — use ⟲ Reset'); return; }
    let primeiro = true;
    const tique = () => {
      const m = this.maquina;
      if (!primeiro && m.breakpoints.has(m.cpu.PC)) {
        this.pararAnimacao(); this.atualizarEstado(`Breakpoint em $${hex(m.cpu.PC, 4)}.`); return;
      }
      primeiro = false;
      this.umPasso();
    };
    this.animando = setInterval(tique, 1000 / this.ritmo);
    $('#bt-animar').innerHTML = '⏸ Parar passos'; $('#bt-animar').classList.add('ativo');
    $('#bt-animar').setAttribute('aria-pressed', 'true');
    tique();
  }
  pararAnimacao() {
    if (!this.animando) return;
    clearInterval(this.animando); this.animando = null;
    $('#bt-animar').innerHTML = '⏯ Passo a passo'; $('#bt-animar').classList.remove('ativo');
    $('#bt-animar').setAttribute('aria-pressed', 'false');
  }

  /** Executa até mudar de linha do programa C (entrando em funções do usuário). */
  passoC() {
    this.pararAnimacao();
    this.pausar();
    if (!this.programaPronto() || !this.compilacao) return;
    const m = this.maquina, mapa = this.programa.cLineMap;
    const ini = this.linhaDoPC(), pc0 = m.cpu.PC;
    let parada = null;
    this.capturar();
    for (let i = 0; i < 3000000; i++) {
      const r = m.passo();
      if (r.parada) { parada = r.parada; break; }
      const l = mapa[m.cpu.PC];
      if (l && l !== ini) break;
      if (m.cpu.PC === pc0) break;                     // laço contido numa única linha
    }
    m.rastro = [];
    this.registrarMudancas();
    if (parada) this.tratarParada(parada);
    this.redesenharTela(); this.editor.marcarPC(this.linhaDoPC());
    this.atualizarPaineis(); this.atualizarEstado(`linha C ${this.linhaDoPC() || '—'}`);
  }

  quadro() {
    this.pararAnimacao();
    this.pausar();
    if (!this.programaPronto()) return;
    this.maquina.entrada.definir(0, this.controles.estado());
    this.capturar();
    this.maquina.rastro = [];
    const r = this.maquina.executarQuadro();
    this.registrarMudancas();
    this.tratarParada(r);
    this.redesenharTela(); this.editor.marcarPC(this.linhaDoPC());
    this.atualizarPaineis(); this.atualizarEstado(`quadro ${this.maquina.quadro}`);
  }

  // ------------------------------------------------------------ layout
  /** Amplo: o painel de inspeção (CPU, Memória…) ganha uma coluna própria, bem maior. */
  alternarLayout() { this.aplicarLayout(!this.amplo); guardar.gravar('wakatta.layout.amplo', this.amplo); }
  aplicarLayout(amplo) {
    this.amplo = amplo;
    const ide = $('main.ide'), insp = $('#painel-insp');
    ide.classList.toggle('ampla', amplo);
    if (amplo) ide.appendChild(insp); else $('#coluna-tela').appendChild(insp);
    $('#bt-ampliar').textContent = amplo ? '⤡ Compactar' : '⤢ Ampliar';
    $('#bt-ampliar').setAttribute('aria-pressed', String(amplo));
  }

  async alternarSom() {
    if (this.audio.ativo && this.audio.ctx.state === 'running') { await this.audio.suspender(); }
    else if (await this.audio.ativar()) {
      this.maquina.apu.taxa = this.audio.taxa;
      this.maquina.amostrasPorQuadro = Math.round(this.audio.taxa / TEMPO.QUADROS_POR_SEGUNDO);
    } else this.mostrarErros(`<span class="erro">Não foi possível ativar o som: ${escHtml(this.audio.erro)}</span>`);
    const on = this.audio.ativo && this.audio.ctx.state === 'running';
    $('#bt-som').textContent = on ? '🔊 Som' : '🔇 Som';
    $('#bt-som').classList.toggle('ativo', on);
    $('#bt-som').setAttribute('aria-pressed', String(on));
  }

  // ------------------------------------------------------------ saída
  redesenharTela() {
    const m = this.maquina;
    if (!this.rodando) m.ppu.renderFrame();
    this.video.mostrar(m.ppu.frame);
  }
  escreverConsole(t) {
    if (!t) return;
    const c = $('#console');
    c.textContent = (c.textContent + t).slice(-20000);
    c.scrollTop = c.scrollHeight;
  }
  verificarAvisos() {
    const m = this.maquina;
    if (m.avisos.length && m.avisos.length !== this.nAvisos) {
      this.nAvisos = m.avisos.length;
      $('#avisos').innerHTML = m.avisos.map(a => `<span class="aviso">⚠ ${escHtml(a)}</span>`).join('\n');
    } else if (!m.avisos.length && this.nAvisos) { this.nAvisos = 0; $('#avisos').textContent = ''; }
  }
  atualizarEstado(txt) {
    const m = this.maquina;
    $('#estado').innerHTML = `<b>${escHtml(txt)}</b> · quadro ${m.quadro} · PC $${hex(m.cpu.PC, 4)}`;
  }
  atualizarPaineis() {
    const p = this.paineis[this.abaAtiva];
    if (p) p.atualizar(this.maquina, this.programa && this.programa.symbols);
    if (this.abaAtiva === 'asmgerado') this.destacarAsm();
  }
  destacarAsm() { /* o Assembly gerado é estático; a linha atual aparece no editor */ }
}

function confirmarDescarte() { return true; }   // autosave guarda o código atual por modo

// ------------------------------------------------- diálogo de configuração das teclas
const ORDEM_BOTOES = ['UP', 'DOWN', 'LEFT', 'RIGHT', 'A', 'B', 'START', 'SELECT'];
const ROTULO_BOTAO = { UP: '▲ Cima', DOWN: '▼ Baixo', LEFT: '◀ Esquerda', RIGHT: '▶ Direita', A: 'A', B: 'B', START: 'START', SELECT: 'SELECT' };
/** Nome legível de um KeyboardEvent.code ('KeyX' → 'X', 'ArrowUp' → '↑'). */
function nomeTecla(codigo) {
  const setas = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espaço', ShiftLeft: 'Shift esq.', ShiftRight: 'Shift dir.' };
  return setas[codigo] || codigo.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ');
}
/** Liga o botão "⌨ Teclas" ao <dialog> que permite trocar o mapa do teclado. */
function ligarDialogoTeclas(controles) {
  const dlg = $('#dlg-teclas'), lista = $('#lista-teclas');
  if (!dlg || !lista) return;
  let esperando = null;           // botão do console aguardando uma tecla nova
  const desenhar = () => {
    lista.innerHTML = ORDEM_BOTOES.map((b) => `<tr><th>${ROTULO_BOTAO[b]}</th>
      <td>${controles.teclasDe(b).map((k) => `<kbd>${escHtml(nomeTecla(k))}</kbd>`).join(' ') || '<em>nenhuma</em>'}</td>
      <td><button data-trocar="${b}">${esperando === b ? 'Aperte uma tecla…' : 'Trocar'}</button></td></tr>`).join('');
  };
  $('#bt-teclas').onclick = () => { esperando = null; desenhar(); dlg.showModal(); };
  $('#bt-teclas-fechar').onclick = () => dlg.close();
  $('#bt-teclas-padrao').onclick = () => { controles.restaurarPadrao(); esperando = null; desenhar(); };
  lista.addEventListener('click', (e) => { const bt = e.target.closest('[data-trocar]'); if (bt) { esperando = bt.dataset.trocar; desenhar(); } });
  dlg.addEventListener('keydown', (e) => {
    if (!esperando) return;
    e.preventDefault(); e.stopPropagation();
    if (e.code !== 'Escape') controles.definirTecla(esperando, e.code);
    esperando = null; desenhar();
  });
  dlg.addEventListener('cancel', (e) => { if (esperando) { e.preventDefault(); esperando = null; desenhar(); } });
}

// ---------------------------------------------------------------- partida
window.addEventListener('DOMContentLoaded', () => {
  ligarAcessibilidade();
  if (!$('#editor')) return;                    // página sem IDE (documentação, capa)
  try { window.ide = new IDE(); } catch (e) {
    console.error(e);
    document.body.insertAdjacentHTML('afterbegin', `<p class="saida"><span class="erro">Falha ao iniciar a IDE: ${escHtml(e.message)}</span></p>`);
  }
});


window.Wakatta = { Machine, montar, ErroMontagem, formatarListagem, desmontar, desmontarFaixa, compilarC, ErroC, OPCODES, INSTRUCOES, MODES, MAPA, REG, TEMPO, PALETA_MESTRA, EXEMPLOS, DOCUMENTOS, BIBLIOTECA, hex };
})();
