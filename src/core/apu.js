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

export const NOMES_CANAIS = ['Pulse 1', 'Pulse 2', 'Triangle', 'Noise'];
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

export class APU {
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
