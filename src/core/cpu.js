// =============================================================================
// Wakatta8bits — CPU de 8 bits
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Interpretador determinístico dirigido pela tabela única da ISA (isa.js).
// A CPU não conhece periféricos: lê e escreve apenas pelo barramento (bus),
// que é a Machine. Registradores: A, X, Y (8 bits), PC (16), SP (8), P (flags).
// =============================================================================
import { OPCODES, FLAGS, CICLOS_DESVIO_TOMADO, CICLOS_INTERRUPCAO, hex } from './isa.js';

const FC = FLAGS.C, FZ = FLAGS.Z, FI = FLAGS.I, FV = FLAGS.V, FN = FLAGS.N;
const MASCARA_P = FN | FV | FI | FZ | FC;

export class CPU {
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
export const EXEC = {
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
