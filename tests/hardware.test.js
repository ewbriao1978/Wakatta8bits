// Testes da máquina, PPU, APU e entrada — Wakatta8bits (Prof. Dr. Eduardo Wenzel Brião)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Machine } from '../src/core/machine.js';
import { PPU, PALETA_MESTRA, VRAM } from '../src/core/ppu.js';
import { APU } from '../src/core/apu.js';
import { TEMPO } from '../src/core/isa.js';
import { asm, maquinaAsm, rodarAte, hashQuadro, pixel } from './util.js';

const rgb = (i) => [PALETA_MESTRA[i * 3], PALETA_MESTRA[i * 3 + 1], PALETA_MESTRA[i * 3 + 2]];

describe('Máquina — mapa de memória e tempo', () => {
  test('escrita em ROM é bloqueada e gera aviso', () => {
    const m = asm('LDA #1\nSTA $9000\nHLT');
    assert.equal(m.mem[0x9000], 0);
    assert.match(m.avisos[0], /Escrita em ROM ignorada: \$9000/);
  });

  test('região reservada lê 0', () => {
    const m = asm('LDA #5\nLDA $7000\nHLT');
    assert.equal(m.cpu.A, 0);
  });

  test('[C-03] reset preserva o programa e restaura a RAM inicial', () => {
    const m = asm('LDA #9\nSTA $3000\nHLT');
    assert.equal(m.mem[0x3000], 9);
    m.reset();
    assert.equal(m.mem[0x3000], 0);
    assert.equal(rodarAte(m).tipo, 'hlt');
    assert.equal(m.mem[0x3000], 9);
  });

  test('quadro = 262 linhas × 114 ciclos; VBlank lido e limpo pelo status', () => {
    const m = maquinaAsm('laco: JMP laco');
    m.executarQuadro();
    assert.equal(m.quadro, 1);
    assert.ok(Math.abs(m.cpu.cycles - TEMPO.CICLOS_POR_QUADRO) <= 3);
    const m2 = asm('@e: LDA $6002\nBPL @e\nLDA $6002\nHLT');
    assert.equal(m2.cpu.A & 0x80, 0, 'segunda leitura já encontra VBlank limpo');
  });

  test('NMI no VBlank quando PPU_CTRL bit 7 está ligado', () => {
    const m = maquinaAsm(`
      LDA #$80
      STA PPU_CTRL
      CLI
laco: JMP laco
nmi:  INC $10
      RTI
      .ORG $FFFA
      .WORD nmi, $8000, 0`);
    m.executarQuadros(3);
    assert.equal(m.mem[0x10], 3);
  });

  test('OAM DMA copia uma página e custa 512 ciclos', () => {
    const m = maquinaAsm('LDA #$42\nSTA $0204\nLDA #2\nSTA OAM_DMA\nHLT');
    m.passo(); m.passo(); m.passo();
    const c0 = m.cpu.cycles; m.passo();
    assert.equal(m.cpu.cycles - c0, 4 + 512);
    assert.equal(m.ppu.oam[4], 0x42);
  });

  test('entrada: estado e bordas pressionado/solto por quadro', () => {
    const m = maquinaAsm('laco: JMP laco');
    m.entrada.definir(0, 0x81);
    m.executarQuadro();
    assert.equal(m.read(0x6080), 0x81); assert.equal(m.read(0x6081), 0x81);
    m.executarQuadro();
    assert.equal(m.read(0x6081), 0);
    m.entrada.definir(0, 0x01);
    m.executarQuadro();
    assert.equal(m.read(0x6082), 0x80);
  });

  test('gerador aleatório determinístico e console', () => {
    const a = asm('LDA RNG\nSTA $10\nLDA RNG\nSTA $11\nLDA #79\nSTA CONSOLE_CHAR\nLDA #200\nSTA PRINT_U8\nLDA #$18\nSTA PRINT_LO\nLDA #$FC\nSTA PRINT_HI\nHLT');
    const b = asm('LDA RNG\nSTA $10\nLDA RNG\nSTA $11\nHLT');
    assert.deepEqual([a.mem[0x10], a.mem[0x11]], [b.mem[0x10], b.mem[0x11]]);
    assert.notEqual(a.mem[0x10], a.mem[0x11]);
    assert.equal(a.saidaConsole, 'O200-1000');
  });

  test('histórico de execução', () => {
    const m = asm('NOP\nNOP\nHLT');
    assert.deepEqual(m.ultimosPCs(3), [0x8000, 0x8001, 0x8002]);
  });
});

describe('PPU', () => {
  test('paleta mestra: $00 preto, $0F branco, 256 cores distintas', () => {
    assert.deepEqual(rgb(0), [0, 0, 0]);
    assert.deepEqual(rgb(0x0F), [255, 255, 255]);
    const s = new Set(); for (let i = 0; i < 256; i++) s.add(rgb(i).join());
    assert.equal(s.size, 256);
  });

  test('[P-01] bitmap: plota na escrita da cor e avança X', () => {
    const m = asm('LDA #120\nSTA BMP_X\nLDA #100\nSTA BMP_Y\nLDA #$17\nSTA BMP_COLOR\nSTA BMP_COLOR\nHLT');
    m.ppu.renderFrame();
    assert.deepEqual(pixel(m.ppu, 120, 100), rgb(0x17));
    assert.deepEqual(pixel(m.ppu, 121, 100), rgb(0x17));
    assert.deepEqual(pixel(m.ppu, 122, 100), rgb(0));
  });

  /** PPU com um tile "metade cor 1, metade cor 2" no tile 2 e paletas conhecidas. */
  function ppuTeste() {
    const p = new PPU();
    for (let y = 0; y < 8; y++) { p.vram[2 * 16 + y] = 0xF0; p.vram[2 * 16 + 8 + y] = 0x0F; }  // colunas 0-3 cor 1, 4-7 cor 2
    p.vram.set([0x00, 0x17, 0x77, 0xB7], VRAM.PALETA);
    p.vram.set([0x00, 0x49, 0x98, 0xE7], VRAM.PALETA + 4);
    return p;
  }

  test('fundo: tile, subpaleta e espelhamento horizontal', () => {
    const p = ppuTeste();
    p.vram[VRAM.TILEMAP + 0] = 2;
    p.vram[VRAM.TILEMAP + 1] = 2; p.vram[VRAM.ATRIBUTOS + 1] = 0x41;   // subpaleta 1 + espelho H
    p.renderFrame();
    assert.deepEqual(pixel(p, 0, 0), rgb(0x17));
    assert.deepEqual(pixel(p, 7, 0), rgb(0x77));
    assert.deepEqual(pixel(p, 8, 0), rgb(0x98));     // espelhado: começa com cor 2 da subpaleta 1
    assert.deepEqual(pixel(p, 15, 0), rgb(0x49));
  });

  test('scroll X/Y e divisão fixa (SPLIT_Y)', () => {
    const p = ppuTeste();
    p.vram[VRAM.TILEMAP + 64 * 1 + 1] = 2;           // tile na coluna 1, linha 1
    p.write(0x05, 8); p.write(0x07, 8);              // scroll (8, 8)
    p.renderFrame();
    assert.deepEqual(pixel(p, 0, 0), rgb(0x17));
    p.write(0x0D, 16);                               // linhas 0-15 sem scroll
    p.renderFrame();
    assert.deepEqual(pixel(p, 0, 0), rgb(0x00));
    assert.deepEqual(pixel(p, 8, 8), rgb(0x17));
  });

  test('sprites: transparência, prioridade, 8x16, limite de 16 por linha', () => {
    const p = ppuTeste();
    for (let y = 0; y < 8; y++) { p.vram[0x1000 + 16 + y] = 0xFF; p.vram[0x1000 + 32 + y] = 0x80; }
    p.vram.set([0x00, 0x0F, 0x08, 0x04], VRAM.PALETA + 0x10);
    p.oam.set([10, 1, 0, 20]);                       // sprite 0 em (20,10)
    p.oam.set([10, 2, 0, 24], 4);                    // sprite 1 sobreposto
    p.renderFrame();
    assert.deepEqual(pixel(p, 24, 10), rgb(0x0F), 'menor índice na frente');
    assert.equal(p.colisao, 0, 'renderFrame preserva flags');
    p.renderLine(10);
    assert.equal(p.colisao, 1); assert.equal(p.colA, 0); assert.equal(p.colB, 1);
    // 17 sprites na mesma linha
    for (let s = 0; s < 17; s++) p.oam.set([50, 1, 0, s * 8], s * 4);
    p.renderLine(50);
    assert.equal(p.overflow, 1);
    assert.deepEqual(pixel(p, 16 * 8, 50), rgb(0x00), 'o 17º sprite não aparece');
  });

  test('sprite 0 hit sobre o fundo e flag "atrás do fundo"', () => {
    const p = ppuTeste();
    for (let y = 0; y < 8; y++) p.vram[0x1000 + 16 + y] = 0xFF;
    p.vram.set([0x00, 0x0F, 0x08, 0x04], VRAM.PALETA + 0x10);
    p.vram[VRAM.TILEMAP] = 2;
    p.oam.set([0, 1, 0x20, 0]);                      // atrás do fundo
    p.renderLine(0);
    assert.equal(p.sprite0, 1);
    assert.deepEqual(pixel(p, 0, 0), rgb(0x17));
  });

  test('renderização é determinística (hash)', () => {
    const a = ppuTeste(), b = ppuTeste();
    a.vram[VRAM.TILEMAP + 5] = 2; b.vram[VRAM.TILEMAP + 5] = 2;
    a.renderFrame(); b.renderFrame();
    assert.equal(hashQuadro(a), hashQuadro(b));
  });

  test('ROM de caracteres: "A" no tile 65 e em "a" (97)', () => {
    const p = new PPU();
    assert.equal(p.vram[65 * 16], 0x38);             // .###. → colunas 1–5
    assert.deepEqual([...p.vram.slice(65 * 16, 65 * 16 + 8)], [...p.vram.slice(97 * 16, 97 * 16 + 8)]);
  });

  test('portas da VRAM com autoincremento configurável', () => {
    const m = asm('LDA #$20\nSTA VRAM_ADDR_HI\nLDA #0\nSTA VRAM_ADDR_LO\nLDA #64\nSTA VRAM_INC\nLDA #7\nSTA VRAM_DATA\nSTA VRAM_DATA\nHLT');
    assert.equal(m.ppu.vram[0x2000], 7); assert.equal(m.ppu.vram[0x2040], 7);
  });
});

describe('APU', () => {
  const contarCruzamentos = (s) => { let n = 0; for (let i = 1; i < s.length; i++) if ((s[i - 1] < 0) !== (s[i] < 0)) n++; return n; };

  test('pulse: frequência medida por cruzamentos por zero', () => {
    const a = new APU();
    a.write(0, 0x8F); a.write(1, 440 & 0xFF); a.write(2, 440 >> 8); a.write(6, 1);
    const s = a.gerar(44100);
    assert.ok(Math.abs(contarCruzamentos(s) / 2 - 440) <= 2);
  });

  test('triangle e noise produzem som; canal desabilitado fica mudo', () => {
    const a = new APU();
    a.write(0x10, 0x0F); a.write(0x11, 220); a.write(0x16, 1);
    assert.ok(a.gerar(1000).some(v => v !== 0));
    a.write(0x20, 0x00);
    assert.ok(a.gerar(1000).every(v => v === 0));
    const b = new APU(), c = new APU();
    for (const x of [b, c]) { x.write(0x18, 0x0F); x.write(0x19, 0x40); x.write(0x1A, 0x1F); x.write(0x1E, 1); }
    assert.deepEqual([...b.gerar(500)], [...c.gerar(500)], 'ruído determinístico');
  });

  test('duração (LENGTH) e envelope', () => {
    const a = new APU();
    a.write(0, 0x9F); a.write(1, 200); a.write(3, 2); a.write(4, 1); a.write(6, 1);
    assert.equal(a.read(7), 1);
    a.tickQuadro();
    assert.equal(a.canais[0].vol, 14, 'envelope decai 1 por quadro');
    a.tickQuadro();
    assert.equal(a.read(7), 0, 'parou após 2 quadros');
  });

  test('controle pela CPU e geração por quadro na máquina', () => {
    const m = maquinaAsm('LDA #$8C\nSTA $6040\nLDA #$B8\nSTA $6041\nLDA #1\nSTA $6042\nSTA $6046\nlaco: JMP laco');
    let blocos = 0, energia = 0;
    m.aoAudio = (s) => { blocos++; energia += s.reduce((x, y) => x + Math.abs(y), 0); };
    m.executarQuadros(2);
    assert.equal(blocos, 2);
    assert.ok(energia > 0);
    assert.equal(m.read(0x6047), 1);
  });
});
