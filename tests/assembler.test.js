// Testes do assembler — Wakatta8bits (Prof. Dr. Eduardo Wenzel Brião)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { montar, ErroMontagem, formatarListagem } from '../src/tools/assembler.js';
import { ENCODE } from '../src/core/isa.js';

const bytes = (fonte) => [...montar(fonte).segments[0].bytes];
const erros = (fonte) => { try { montar(fonte); } catch (e) { assert.ok(e instanceof ErroMontagem); return e.erros; } assert.fail('esperava erro'); };

describe('Assembler', () => {
  test('literais: decimal, $hex, 0x, %bin, 0b, caractere', () => {
    assert.deepEqual(bytes('.BYTE 10, $0A, 0x0A, %1010, 0b1010, \'A\''), [10, 10, 10, 10, 10, 65]);
  });

  test('expressões: precedência, < e >, *, parênteses', () => {
    assert.deepEqual(bytes('.BYTE 2+3*4, (2+3)*4, 1<<4|1, <$1234, >$1234, 100/7, 100%7, ~0&$FF, -1'), [14, 20, 17, 0x34, 0x12, 14, 2, 0xFF, 0xFF]);
    assert.deepEqual(bytes('aqui: .WORD *'), [0x00, 0x80]);
  });

  test('constantes, .EQU e registradores predefinidos', () => {
    assert.deepEqual(bytes('VIDAS = 3\n.EQU BASE, $40\nLDA #VIDAS\nSTA BASE+1\nSTA PPU_CTRL'),
      [ENCODE['LDA imm'], 3, ENCODE['STA zp'], 0x41, ENCODE['STA abs'], 0x00, 0x60]);
  });

  test('página zero automática; referência futura usa absoluto', () => {
    assert.equal(bytes('LDA $10')[0], ENCODE['LDA zp']);
    assert.equal(bytes('LDA $1000')[0], ENCODE['LDA abs']);
    assert.equal(bytes('LDA depois\ndepois: NOP')[0], ENCODE['LDA abs']);
    assert.equal(bytes('LDA $10,Y')[0], ENCODE['LDA absy']);      // LDA não tem zp,Y
    assert.equal(bytes('LDX $10,Y')[0], ENCODE['LDX zpy']);
  });

  test('diretivas .TEXT, .ASCIIZ, .RES, .ALIGN, maiúsculas/minúsculas', () => {
    assert.deepEqual(bytes('.text "OI"\n.asciiz "A"\n.res 2, 7'), [79, 73, 65, 0, 7, 7]);
    const r = montar('NOP\n.ALIGN 4\nNOP');
    assert.deepEqual([...r.segments[0].bytes], [ENCODE['NOP imp'], 0, 0, 0, ENCODE['NOP imp']]);
  });

  test('[A-02] .ORG cria segmentos no endereço certo', () => {
    const r = montar('NOP\n.ORG $9000\nfim: HLT\n.ORG $FFFA\n.WORD 0, $8000, 0');
    assert.deepEqual(r.segments.map(s => s.origin), [0x8000, 0x9000, 0xFFFA]);
    assert.equal(r.symbols.fim, 0x9000);
  });

  test('rótulos locais @ ficam no escopo do rótulo global', () => {
    const r = montar('a: NOP\n@l: BNE @l\nb: NOP\n@l: BNE @l');
    assert.equal(r.symbols['a@l'], 0x8001);
    assert.equal(r.symbols['b@l'], 0x8004);
  });

  test('apelidos da v0.1: PUSH, POP, JZ, JNZ, JC, JNC', () => {
    assert.deepEqual(bytes('PUSH\nPOP'), [ENCODE['PHA imp'], ENCODE['PLA imp']]);
    assert.equal(bytes('x: JZ x')[0], ENCODE['BEQ rel']);
  });

  test('comentários ; e // e ; dentro de texto', () => {
    assert.deepEqual(bytes('.BYTE 1 ; um\n.BYTE 2 // dois\n.TEXT ";"'), [1, 2, 59]);
  });

  test('[A-04] imediato fora da faixa', () => {
    const e = erros('LDA #300');
    assert.equal(e[0].linha, 1); assert.equal(e[0].coluna, 6); assert.match(e[0].msg, /fora de/);
  });

  test('[A-05] rótulo duplicado', () => { assert.match(erros('a: NOP\na: NOP')[0].msg, /duplicado/); });
  test('[A-06] rótulo inexistente', () => { assert.match(erros('JMP nada')[0].msg, /não definido: "nada"/); });
  test('instrução desconhecida e modo inválido', () => {
    assert.match(erros('FOO 1')[0].msg, /desconhecida/);
    assert.match(erros('STA #1')[0].msg, /não aceita o modo Imediato/);
  });
  test('desvio fora de alcance sugere JMP', () => { assert.match(erros('BEQ longe\n.RES 200\nlonge: NOP')[0].msg, /Use JMP/); });
  test('reúne vários erros com linha e coluna', () => {
    const e = erros('LDA #1\nXYZ\nLDA #999\nJMP sumiu');
    assert.deepEqual(e.map(x => x.linha), [2, 3, 4]);
  });
  test('segmentos sobrepostos', () => { assert.match(erros('.ORG $8000\n.RES 4\n.ORG $8002\nNOP')[0].msg, /sobrepostos/); });

  test('listagem e mapa de linhas', () => {
    const r = montar('inicio: LDA #1\n  STA $3000\n  HLT');
    assert.equal(r.lineMap[0x8000], 1); assert.equal(r.lineMap[0x8002], 2);
    assert.match(formatarListagem(r.listing), /\$8002 {2}\S+ 00 30/);
    assert.equal(r.entry, 0x8000);
  });

  test('.LINE associa endereços a linhas de C', () => {
    const r = montar('.LINE 7\nNOP\n.LINE 9\nNOP');
    assert.equal(r.cLineMap[0x8000], 7); assert.equal(r.cLineMap[0x8001], 9);
  });
});
