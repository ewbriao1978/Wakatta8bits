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
import { gravarFonte } from './fonte.js';

export const VRAM = { PADROES_FUNDO: 0x0000, PADROES_SPRITE: 0x1000, TILEMAP: 0x2000, ATRIBUTOS: 0x3000, PALETA: 0x3F00 };
export const TILEMAP_COLS = 64, TILEMAP_LINHAS = 60;
const MUNDO_L = TILEMAP_COLS * 8, MUNDO_A = TILEMAP_LINHAS * 8; // 512 × 480

/** Matizes (graus) das linhas 1–15 da paleta mestra. */
export const MATIZES = [0, 25, 45, 58, 80, 110, 135, 165, 185, 205, 225, 250, 275, 300, 330];
export const NOMES_MATIZES = ['cinzas', 'vermelho', 'laranja', 'âmbar', 'amarelo', 'lima', 'verde-claro', 'verde', 'verde-água',
  'ciano', 'celeste', 'azul', 'anil', 'violeta', 'magenta', 'rosa'];
/**
 * Paleta mestra de 256 cores: índice = matiz·16 + luminosidade.
 *  Linha 0 ($00–$0F): cinzas do preto ($00) ao branco ($0F).
 *  Linhas 1–15: 15 matizes (MATIZES), 16 luminosidades (escuro → claro).
 */
export function gerarPaletaMestra() {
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
export const PALETA_MESTRA = gerarPaletaMestra();

export class PPU {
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
