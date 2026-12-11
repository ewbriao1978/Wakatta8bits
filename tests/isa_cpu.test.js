// Testes da ISA e da CPU — Wakatta8bits (Prof. Dr. Eduardo Wenzel Brião)
// Os testes de codificação são GERADOS a partir da tabela única da ISA:
// todo par (instrução, modo) é montado, conferido byte a byte e desmontado.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { OPCODES, MODES, ENCODE, INSTRUCOES, FLAGS } from '../src/core/isa.js';
import { montar } from '../src/tools/assembler.js';
import { desmontar } from '../src/tools/disasm.js';
import { asm, maquinaAsm, rodarAte } from './util.js';

const { C, Z, I, V, N } = FLAGS;

/** Texto de operando de exemplo para cada modo. */
const OPERANDO = {
  imp: '', acc: 'A', imm: '#$12', zp: '$34', zpx: '$34,X', zpy: '$34,Y', abs: '$1234', absx: '$1234,X',
  absy: '$1234,Y', ind: '($1234)', izx: '($34,X)', izy: '($34),Y', rel: '*+5', sr: '3,S',
};

describe('ISA — tabela única', () => {
  test('189 opcodes, sem lacunas, $00 = BRK', () => {
    const validos = OPCODES.filter(Boolean);
    assert.equal(validos.length, 189);
    validos.forEach((e, i) => assert.equal(e.op, i));
    assert.equal(OPCODES[0].m, 'BRK');
  });

  test('regra de ciclos: tamanho + ponteiro + acesso a dado + extras', () => {
    assert.equal(OPCODES[ENCODE['LDA imm']].cycles, 2);
    assert.equal(OPCODES[ENCODE['LDA abs']].cycles, 4);
    assert.equal(OPCODES[ENCODE['LDA izy']].cycles, 5);
    assert.equal(OPCODES[ENCODE['INC abs']].cycles, 5);
    assert.equal(OPCODES[ENCODE['INC acc']].cycles, 1);
    assert.equal(OPCODES[ENCODE['JSR abs']].cycles, 5);
    assert.equal(OPCODES[ENCODE['RTS imp']].cycles, 3);
    assert.equal(OPCODES[ENCODE['PHA imp']].cycles, 2);
    assert.equal(OPCODES[ENCODE['JMP ind']].cycles, 5);
  });

  for (const ins of INSTRUCOES) {
    for (const modo of ins.modes) {
      test(`codificação ${ins.m} ${MODES[modo].sintaxe || '(implícito)'}`, () => {
        const fonte = `${ins.m} ${OPERANDO[modo]}`.trim();
        const r = montar(fonte);
        const bytes = [...r.segments[0].bytes];
        assert.equal(bytes[0], ENCODE[ins.m + ' ' + modo], 'opcode');
        assert.equal(bytes.length, MODES[modo].size, 'tamanho');
        const d = desmontar(a => bytes[a - 0x8000] ?? 0, 0x8000);
        assert.equal(d.m, ins.m);
        assert.equal(d.mode, modo);
        // ida e volta: montar o texto desmontado gera os mesmos bytes
        const r2 = montar(d.texto);
        assert.deepEqual([...r2.segments[0].bytes], bytes);
      });
    }
  }
});

describe('CPU — semântica', () => {
  const regs = (fonte) => asm(fonte + '\nHLT').cpu;

  test('LDA/LDX/LDY ajustam N e Z', () => {
    let c = regs('LDA #0'); assert.ok(c.P & Z); assert.ok(!(c.P & N));
    c = regs('LDX #$80'); assert.ok(c.P & N); assert.equal(c.X, 0x80);
    c = regs('LDY #5'); assert.equal(c.Y, 5); assert.ok(!(c.P & (N | Z)));
  });

  test('ADC: carry, overflow, zero', () => {
    let c = regs('CLC\nLDA #$7F\nADC #1'); assert.equal(c.A, 0x80); assert.ok(c.P & V); assert.ok(c.P & N); assert.ok(!(c.P & C));
    c = regs('CLC\nLDA #$FF\nADC #1'); assert.equal(c.A, 0); assert.ok(c.P & C); assert.ok(c.P & Z); assert.ok(!(c.P & V));
    c = regs('SEC\nLDA #1\nADC #1'); assert.equal(c.A, 3);
  });

  test('ADD ignora carry de entrada; SUB ignora empréstimo', () => {
    assert.equal(regs('SEC\nLDA #1\nADD #1').A, 2);
    const c = regs('CLC\nLDA #5\nSUB #3'); assert.equal(c.A, 2); assert.ok(c.P & C);
  });

  test('SBC com empréstimo e overflow', () => {
    let c = regs('SEC\nLDA #0\nSBC #1'); assert.equal(c.A, 0xFF); assert.ok(!(c.P & C)); assert.ok(c.P & N);
    c = regs('SEC\nLDA #$80\nSBC #1'); assert.equal(c.A, 0x7F); assert.ok(c.P & V);
    c = regs('CLC\nLDA #5\nSBC #2'); assert.equal(c.A, 2);
  });

  test('CMP/CPX/CPY', () => {
    let c = regs('LDA #5\nCMP #5'); assert.ok(c.P & Z); assert.ok(c.P & C);
    c = regs('LDA #4\nCMP #5'); assert.ok(!(c.P & C)); assert.ok(c.P & N);
    c = regs('LDX #9\nCPX #3'); assert.ok(c.P & C); assert.ok(!(c.P & Z));
    c = regs('LDY #1\nCPY #2'); assert.ok(!(c.P & C));
  });

  test('AND/ORA/EOR/BIT', () => {
    assert.equal(regs('LDA #$F0\nAND #$3C').A, 0x30);
    assert.equal(regs('LDA #$F0\nORA #$0F').A, 0xFF);
    assert.equal(regs('LDA #$FF\nEOR #$0F').A, 0xF0);
    const c = regs('LDA #$C0\nSTA $10\nLDA #$01\nBIT $10'); assert.ok(c.P & Z); assert.ok(c.P & N); assert.ok(c.P & V);
  });

  test('deslocamentos e rotações (acumulador e memória)', () => {
    let c = regs('LDA #$81\nASL A'); assert.equal(c.A, 0x02); assert.ok(c.P & C);
    c = regs('LDA #$01\nLSR'); assert.equal(c.A, 0); assert.ok(c.P & C); assert.ok(c.P & Z);
    c = regs('SEC\nLDA #$80\nROL A'); assert.equal(c.A, 0x01); assert.ok(c.P & C);
    c = regs('SEC\nLDA #$01\nROR A'); assert.equal(c.A, 0x80); assert.ok(c.P & C);
    const m = asm('LDA #$40\nSTA $20\nASL $20\nHLT'); assert.equal(m.mem[0x20], 0x80);
  });

  test('INC/DEC em memória e acumulador, INX/DEX com wrap', () => {
    const m = asm('LDA #$FF\nSTA $3000\nINC $3000\nINC A\nLDX #0\nDEX\nHLT');
    assert.equal(m.mem[0x3000], 0); assert.equal(m.cpu.A, 0); assert.equal(m.cpu.X, 0xFF); assert.ok(m.cpu.P & N);
  });

  test('transferências e STZ', () => {
    const m = asm('LDA #7\nTAX\nTAY\nLDA #0\nTXA\nSTA $3000\nSTZ $3000\nTSX\nHLT');
    assert.equal(m.cpu.Y, 7); assert.equal(m.mem[0x3000], 0); assert.equal(m.cpu.X, 0xFF);
  });

  test('modos indexados e indiretos', () => {
    const m = asm(`
      LDA #$34
      STA $10
      LDA #$12
      STA $11          ; ponteiro em $10 → $1234
      LDA #$AB
      STA $1236
      LDY #2
      LDA ($10),Y      ; lê $1236
      STA $3000
      LDX #4
      LDA #$56
      STA $3000,X
      LDA #$10
      LDX #0
      LDA ($10,X)      ; lê $1234 (= 0)
      STA $3001
      HLT`);
    assert.equal(m.mem[0x3000], 0xAB); assert.equal(m.mem[0x3004], 0x56); assert.equal(m.mem[0x3001], 0);
  });

  test('JMP indireto', () => {
    const m = asm('LDA #<alvo\nSTA $20\nLDA #>alvo\nSTA $21\nJMP ($20)\nHLT\nalvo: LDA #9\nHLT');
    assert.equal(m.cpu.A, 9);
  });

  test('[C-01] JSR empilha o retorno na memória; RTS retorna', () => {
    const m = maquinaAsm('JSR sub\nHLT\nsub: TSX\nHLT');
    rodarAte(m);
    assert.equal(m.cpu.X, 0xFD);                 // dois bytes empilhados
    assert.equal(m.mem[0x01FF], 0x80);           // byte alto do retorno ($8003)
    assert.equal(m.mem[0x01FE], 0x03);           // byte baixo
    const m2 = asm('JSR sub\nLDA #1\nHLT\nsub: LDA #2\nRTS');
    assert.equal(m2.cpu.A, 1); assert.equal(m2.cpu.SP, 0xFF);
  });

  test('[C-02] RTS com pilha vazia é erro explícito', () => {
    const m = asm('RTS');
    assert.equal(m.ultimaParada.tipo, 'erro');
    assert.match(m.ultimaParada.msg, /Pilha vazia/);
  });

  test('estouro de pilha é detectado', () => {
    const m = asm('laco: PHA\nJMP laco');
    assert.equal(m.ultimaParada.tipo, 'erro');
    assert.match(m.ultimaParada.msg, /Estouro de pilha/);
  });

  test('pilha: PHA/PLA, PHX/PLX, PHY/PLY, PHP/PLP e modo n,S', () => {
    const m = asm('LDA #1\nPHA\nLDX #2\nPHX\nLDY #3\nPHY\nLDA 3,S\nSTA $3000\nLDA 1,S\nSTA $3001\nPLY\nPLX\nPLA\nSEC\nPHP\nCLC\nPLP\nHLT');
    assert.equal(m.mem[0x3000], 1); assert.equal(m.mem[0x3001], 3);
    assert.equal(m.cpu.A, 1); assert.equal(m.cpu.X, 2); assert.equal(m.cpu.Y, 3);
    assert.ok(m.cpu.P & C); assert.equal(m.cpu.SP, 0xFF);
  });

  test('desvios: tomado custa +1 ciclo; alcance relativo', () => {
    const m = maquinaAsm('LDA #0\nBEQ adiante\nNOP\nadiante: HLT');
    m.passo(); const c0 = m.cpu.cycles; m.passo();
    assert.equal(m.cpu.cycles - c0, 3);
    assert.equal(m.cpu.PC, 0x8005);
    const m2 = maquinaAsm('LDA #1\nBEQ adiante\nNOP\nadiante: HLT');
    m2.passo(); const d0 = m2.cpu.cycles; m2.passo();
    assert.equal(m2.cpu.cycles - d0, 2);
  });

  test('todos os desvios condicionais', () => {
    const casos = [['SEC', 'BCS'], ['CLC', 'BCC'], ['LDA #0', 'BEQ'], ['LDA #1', 'BNE'], ['LDA #$80', 'BMI'], ['LDA #1', 'BPL'], ['CLV', 'BVC'], ['', 'BRA']];
    for (const [prep, b] of casos) {
      const m = asm(`${prep}\n${b} ok\nLDX #1\nHLT\nok: LDX #2\nHLT`);
      assert.equal(m.cpu.X, 2, b);
    }
    const m = asm('CLC\nLDA #$7F\nADC #1\nBVS ok\nLDX #1\nHLT\nok: LDX #2\nHLT');
    assert.equal(m.cpu.X, 2, 'BVS');
  });

  test('BRK para e permite continuar; HLT encerra', () => {
    const m = maquinaAsm('LDA #1\nBRK\nLDA #2\nHLT');
    assert.equal(rodarAte(m).tipo, 'brk');
    assert.equal(m.cpu.A, 1);
    assert.equal(rodarAte(m).tipo, 'hlt');
    assert.equal(m.cpu.A, 2);
  });

  test('opcode inválido para com mensagem', () => {
    const m = asm('.BYTE $FE');
    assert.equal(m.ultimaParada.tipo, 'erro');
    assert.match(m.ultimaParada.msg, /Opcode inválido \$FE em \$8000/);
  });

  test('interrupção NMI: empilha PC e P, I=1, RTI restaura', () => {
    const m = maquinaAsm(`
      CLI
      LDX #0
laco: INX
      JMP laco
nmi:  LDA #$55
      RTI
      .ORG $FFFA
      .WORD nmi, $8000, 0`);
    m.passo(); m.passo(); m.passo();
    m.cpu.nmiPending = true;
    m.passo();                        // atende NMI
    assert.equal(m.cpu.SP, 0xFC);
    assert.ok(m.cpu.P & I);
    m.passo(); m.passo();             // LDA, RTI
    assert.equal(m.cpu.A, 0x55);
    assert.equal(m.cpu.SP, 0xFF);
    assert.ok(!(m.cpu.P & I));
  });

  test('WAI dorme até o VBlank', () => {
    const m = maquinaAsm('WAI\nLDA $6002\nHLT');
    rodarAte(m);
    assert.equal(m.linha, 242);       // acordou ao fechar a linha 241
    assert.equal(m.cpu.A & 0x80, 0x80);
  });
});
