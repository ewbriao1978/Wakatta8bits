// =============================================================================
// Wakatta8bits — Editor de código (sem dependências, ADR-012)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// <textarea> transparente sobre um <pre> com realce de sintaxe; coluna de
// números de linha onde um clique liga/desliga breakpoint; marcação da linha
// com erro e da linha em execução.
// =============================================================================
import { realcarAsm, realcarC } from './util.js';

export class EditorCodigo {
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
