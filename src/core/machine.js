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
import { CPU } from './cpu.js';
import { PPU } from './ppu.js';
import { APU } from './apu.js';
import { TEMPO, hex } from './isa.js';

/** Dispositivo de entrada: dois controles + fila de caracteres do teclado. */
export class Entrada {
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
export class Sistema {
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

export class Machine {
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
