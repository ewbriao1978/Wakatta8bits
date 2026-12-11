// Testes de auditoria da Wakatta8bits v0.1.
//
// Cada teste afirma o comportamento CORRETO esperado. Um teste que falha é
// evidência reproduzível de um defeito listado em AUDIT.md (identificador
// entre colchetes). Quando a v1 for implementada, estes casos serão migrados
// para a suíte definitiva como testes de regressão.
//
// Executar:  node --test tests/auditoria-v01/*.test.js
// Nenhuma dependência externa: apenas node:test e node:assert (Node >= 20).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const AQUI = dirname(fileURLToPath(import.meta.url));
const V01 = join(AQUI, '..', '..', 'Wakatta8bits_v0.1');
const { assemble } = await import(join(V01, 'src', 'assembler.js'));
const { CPU } = await import(join(V01, 'src', 'cpu.js'));
const { PPU } = await import(join(V01, 'src', 'ppu.js'));
const { compileC } = await import(join(V01, 'src', 'compiler.js'));
const { OPCODES } = await import(join(V01, 'src', 'isa.js'));

const ler = (rel) => readFileSync(join(V01, rel), 'utf8');

/** Cria CPU com barramento que registra as escritas de I/O. */
function novaCPU() {
  const io = [];
  const cpu = new CPU({ writeIO: (a, v) => io.push([a, v]) });
  return { cpu, io };
}

/** Monta e executa até HLT (ou limite). Exceções da CPU propagam. */
function executar(fonte, limite = 10_000) {
  const { cpu, io } = novaCPU();
  const r = assemble(fonte);
  cpu.load(r.bytes, r.origin);
  for (let i = 0; i < limite && !cpu.halted; i++) cpu.step();
  return { cpu, io, r };
}

/** Canvas falso: a PPU v0.1 só usa createImageData e putImageData. */
function canvasFalso() {
  const ctx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {},
  };
  return { getContext: () => ctx };
}

describe('Assembler × CPU — consistência de codificação', () => {
  test('[A-01] STA $3000 deve ocupar 3 bytes (opcode + endereço de 16 bits)', () => {
    // A CPU lê 16 bits para STA; o assembler emite só 1 byte de operando.
    assert.deepEqual(assemble('STA $3000').bytes, [OPCODES.STA, 0x00, 0x30]);
  });

  test('[A-01] INC/DEC/STX/STY também usam endereço de 16 bits', () => {
    assert.equal(assemble('INC $3000').bytes.length, 3);
    assert.equal(assemble('DEC $3000').bytes.length, 3);
    assert.equal(assemble('STX $3000').bytes.length, 3);
    assert.equal(assemble('STY $3000').bytes.length, 3);
  });

  test('[A-02] .ORG deve posicionar o código no endereço indicado', () => {
    const r = assemble('.ORG $9000\nNOP');
    assert.equal(r.origin === 0x9000 || r.segments !== undefined, true,
      'v0.1 sempre devolve origin=$8000 e ignora .ORG na emissão');
  });

  test('[A-03] diretivas devem aceitar minúsculas, como os mnemônicos', () => {
    assert.doesNotThrow(() => assemble('.org $8000\n.byte 1'));
  });

  test('[A-04] operando imediato fora de 0..255 deve gerar erro', () => {
    assert.throws(() => assemble('LDA #300'));
  });

  test('[A-05] rótulo duplicado deve gerar erro', () => {
    assert.throws(() => assemble('a: NOP\na: NOP'));
  });

  test('[A-06] rótulo inexistente deve gerar mensagem específica', () => {
    assert.throws(() => assemble('JMP nada'), /r[óo]tulo/i);
  });
});

describe('CPU', () => {
  test('[C-01] JSR deve empilhar o endereço de retorno na pilha da memória ($0100–$01FF)', () => {
    const { cpu } = novaCPU();
    cpu.load(assemble('JSR f\nHLT\nf: RTS').bytes);
    cpu.step(); // JSR
    assert.notEqual(cpu.SP, 0xff, 'SP não mudou: o retorno foi guardado em um array JavaScript');
  });

  test('[C-02] RTS com pilha vazia não deve ser ignorado silenciosamente', () => {
    const { cpu } = novaCPU();
    cpu.load(assemble('RTS\nHLT').bytes);
    cpu.step();
    assert.notEqual(cpu.PC, 0x8001, 'RTS sem JSR continuou no próximo byte sem erro');
  });

  test('[C-03] reset deve reiniciar registradores sem apagar o programa carregado', () => {
    const { cpu } = novaCPU();
    cpu.load([OPCODES.LDA, 5, OPCODES.HLT]);
    cpu.reset();
    assert.equal(cpu.mem[0x8000], OPCODES.LDA);
  });

  test('[C-04] deve existir flag de overflow (V) para aritmética com sinal', () => {
    const { cpu } = executar('LDA #127\nADD #1\nHLT');
    assert.ok('V' in cpu, 'não existe flag V');
  });

  test('[C-05] a CPU deve expor custo em ciclos por instrução', () => {
    const { cpu } = executar('NOP\nHLT');
    assert.ok(typeof cpu.cycles === 'number' && cpu.cycles > 0);
  });
});

describe('Exemplos Assembly oficiais', () => {
  test('[E-01] 01_soma.asm grava 12 em $3000 e para em HLT', () => {
    const { cpu } = executar(ler('examples/asm/01_soma.asm'));
    assert.equal(cpu.mem[0x3000], 12);
    assert.equal(cpu.halted, true);
  });

  test('[E-02] 02_graficos.asm escreve nos registradores da PPU', () => {
    const { io } = executar(ler('examples/asm/02_graficos.asm'));
    assert.ok(io.some(([a]) => a === 0x2009), 'nenhuma escrita em RECT_C ($2009)');
  });

  test('[E-03] 03_teclado.asm termina (HLT)', () => {
    const { cpu } = executar(ler('examples/asm/03_teclado.asm'));
    assert.equal(cpu.halted, true);
  });
});

describe('Compilador Wakatta C', () => {
  test('[K-01] palavras-chave (int, if, while, return) devem ser reconhecidas', () => {
    assert.doesNotThrow(() => compileC('int main() { screen_clear(8); }'));
  });

  test('[K-02] comentários // devem ser aceitos', () => {
    assert.doesNotThrow(() => compileC('// comentário\nint main() { }'));
  });

  test('[K-03] exemplo 01_desenho.c deve compilar', () => {
    assert.doesNotThrow(() => compileC(ler('examples/c/01_desenho.c')));
  });

  test('[K-04] exemplo 02_arte.c deve compilar', () => {
    assert.doesNotThrow(() => compileC(ler('examples/c/02_arte.c')));
  });

  test('[K-05] semântica de ">" gerada (CMP + JZ) erra quando A < literal', () => {
    // Reproduz a sequência que o compilador emite para: if (x > 5) {...} else {...}
    // com x = 3. O ramo "então" (marca $3001 = 1) não deveria executar.
    // Usa só registradores (evita o defeito A-01 de STA). X=1 → ramo "então"; X=2 → "senão".
    const fonte = [
      'LDA #3', 'CMP #5', 'JZ senao',   // sequência emitida pelo compilador para ">"
      'LDX #1', 'HLT',
      'senao: LDX #2', 'HLT',
    ].join('\n');
    const { cpu } = executar(fonte);
    assert.equal(cpu.X, 2, '3 > 5 é falso, mas o ramo "então" executou: ">" virou "!="');
  });
});

describe('PPU', () => {
  test('[P-01] draw_pixel(120,100,250) na ordem X, Y, COR deve pintar com a cor 250', () => {
    // Ordem usada pelo compilador C: $2002 (X), $2003 (Y), $2004 (COR).
    const ppu = new PPU(canvasFalso());
    ppu.writeIO(0x2002, 120);
    ppu.writeIO(0x2003, 100);
    ppu.writeIO(0x2004, 250);
    const k = (100 * 256 + 120) * 4;
    assert.deepEqual([...ppu.image.data.slice(k, k + 3)], ppu.color(250));
  });

  test('[P-02] cor 0 da paleta deve ser preta (convenção para BLACK)', () => {
    const ppu = new PPU(canvasFalso());
    assert.deepEqual(ppu.color(0), [0, 0, 0]);
  });

  test('[P-03] paleta de 256 cores não deve ter cores repetidas', () => {
    const ppu = new PPU(canvasFalso());
    const unicas = new Set(Array.from({ length: 256 }, (_, i) => ppu.color(i).join(',')));
    assert.equal(unicas.size, 256);
  });
});

describe('APU / I/O sonoro', () => {
  test('[S-01] escrita em SOUND_FREQ/SOUND_ON deve chegar a algum dispositivo de áudio', () => {
    // main.js liga o barramento apenas à PPU: writeIO → ppu.writeIO.
    const main = ler('src/main.js');
    assert.match(main, /apu\.writeIO|apu\.write/, 'nenhuma ligação entre CPU e APU');
  });
});

describe('IDE (análise estática de main.js)', () => {
  test('[I-01] atalhos de teclado do jogo não podem bloquear digitação no editor', () => {
    const main = ler('src/main.js');
    const bloqueiaGlobal = /window\.addEventListener\('keydown'[^]*?preventDefault/.test(main);
    const verificaAlvo = /e\.target|activeElement/.test(main);
    assert.ok(!bloqueiaGlobal || verificaAlvo,
      'keydown global chama preventDefault em Espaço/setas sem checar o foco: não é possível digitar espaço no editor');
  });
});
