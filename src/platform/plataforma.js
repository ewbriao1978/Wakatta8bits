// =============================================================================
// Wakatta8bits — Adaptadores do navegador (vídeo, áudio, controles)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// O hardware virtual (src/core) não conhece o navegador. Estes adaptadores
// apenas MOSTRAM o quadro, TOCAM as amostras e INFORMAM os botões pressionados.
// =============================================================================
import { BOTOES } from '../core/isa.js';

/** Exibe o quadro RGBA da PPU num <canvas> de 256×240. */
export class Video {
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
export class SaidaAudio {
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
export const MAPA_PADRAO = {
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
export class Controles {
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
