// =============================================================================
// Wakatta8bits — Painéis de inspeção do hardware (depurador visual)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Todos leem a máquina com machine.espiar() (sem efeitos colaterais).
// =============================================================================
import { hex, FLAGS, MAPA } from '../core/isa.js';
import { PALETA_MESTRA, VRAM, NOMES_MATIZES } from '../core/ppu.js';
import { NOMES_CANAIS } from '../core/apu.js';
import { desmontarFaixa } from '../tools/disasm.js';
import { escHtml, $, $$ } from './util.js';

const corCSS = (i) => `rgb(${PALETA_MESTRA[i * 3]},${PALETA_MESTRA[i * 3 + 1]},${PALETA_MESTRA[i * 3 + 2]})`;
export const nomeCor = (i) => `$${hex(i)} — ${NOMES_MATIZES[i >> 4]}, luminosidade ${i & 15}`;

// ====================================================== mudanças do último passo
const NOMES_FLAGS = ['N', 'V', 'I', 'Z', 'C'];
/** Nome do dispositivo de E/S de um endereço $6000–$60FF. */
const dispositivoES = (a) => a < 0x6040 ? 'PPU' : a < 0x6080 ? 'APU' : a < 0x6090 ? 'Entrada' : 'Sistema';
/**
 * Resumo do que o último Passo / Passo a passo / Passo C / Quadro alterou:
 * registradores, flags, bytes de RAM e escritas em dispositivos de E/S.
 */
export function resumoMudancas(ide, m) {
  const mu = ide.mudancas;
  if (!mu) return '';
  const e = m.cpu.estado(), itens = [];
  for (const r of ['A', 'X', 'Y', 'SP']) if (mu.regs[r] !== e[r]) {
    itens.push(`<span class="item">${r}: $${hex(mu.regs[r])} <span class="seta">→</span> $${hex(e[r])}</span>`);
  }
  for (const f of NOMES_FLAGS) if (mu.regs[f] !== e[f]) itens.push(`<span class="item">${f}: ${mu.regs[f]} <span class="seta">→</span> ${e[f]}</span>`);
  let k = 0;
  for (const [a, [de, para]] of mu.mem) {
    if (k++ >= 16) { itens.push(`<span class="item">… e mais ${mu.mem.size - 16} bytes</span>`); break; }
    itens.push(`<span class="item">[$${hex(a, 4)}]: $${hex(de)} <span class="seta">→</span> $${hex(para)}</span>`);
  }
  for (const x of mu.es.slice(0, 8)) itens.push(`<span class="item">${dispositivoES(x.a)} $${hex(x.a, 4)} <span class="seta">←</span> $${hex(x.v)}</span>`);
  return `<div class="mudancas"><b>Mudou neste passo</b>${itens.length ? itens.join('') : '<span class="item">nada além do PC</span>'}</div>`;
}

// =============================================================== CPU
export class PainelCPU {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide; this.anterior = null;
    raiz.innerHTML = `<div class="regs" id="cpu-regs"></div>
      <div class="flags" id="cpu-flags" aria-label="Flags"></div>
      <div id="cpu-mudancas"></div>
      <div class="legenda" id="cpu-tempo"></div>
      <h3>Próximas instruções</h3><table class="tabela" id="cpu-dis"></table>
      <h3>Pilha ($0100 + SP+1 … $01FF)</h3><div class="hex" id="cpu-pilha"></div>
      <h3>Últimas instruções executadas</h3><table class="tabela" id="cpu-hist"></table>`;
  }
  atualizar(m, simbolos) {
    const c = m.cpu, e = c.estado();
    const regs = [['A', e.A, 2, 'Acumulador'], ['X', e.X, 2, 'Índice X'], ['Y', e.Y, 2, 'Índice Y'], ['SP', e.SP, 2, 'Ponteiro de pilha'], ['PC', e.PC, 4, 'Contador de programa'], ['P', e.P, 2, 'Estado (flags)']];
    // no modo passo compara com o estado ANTES do passo; executando, com a última atualização
    const ref = this.ide.mudancas ? this.ide.mudancas.regs : this.anterior;
    $('#cpu-regs', this.raiz).innerHTML = regs.map(([n, v, d, t]) => {
      const mudou = ref && ref[n] !== v;
      return `<div class="reg${mudou ? ' mudou' : ''}" title="${t}"><span>${n}</span><b>$${hex(v, d)}</b><small>${d === 2 ? v : ''}</small></div>`;
    }).join('');
    $('#cpu-flags', this.raiz).innerHTML = ['N', 'V', 'I', 'Z', 'C'].map(f =>
      `<span class="flag${e[f] ? ' on' : ''}${ref && ref[f] !== undefined && ref[f] !== e[f] ? ' mudou' : ''}" title="${{ N: 'Negativo', V: 'Overflow', I: 'Interrupções mascaradas', Z: 'Zero', C: 'Carry' }[f]}">${f}=${e[f]}</span>`).join('');
    $('#cpu-mudancas', this.raiz).innerHTML = resumoMudancas(this.ide, m);
    $('#cpu-tempo', this.raiz).innerHTML = `Ciclos: <b>${e.cycles}</b> · Instruções: <b>${e.instructions}</b> · Quadro: <b>${m.quadro}</b> · Linha: <b>${m.linha}</b>` +
      (e.halted ? ' · <b>CPU parada</b>' : e.waiting ? ' · dormindo (WAI)' : '');
    this.anterior = { A: e.A, X: e.X, Y: e.Y, SP: e.SP, PC: e.PC, P: e.P };
    const inv = {};
    if (simbolos) for (const [k, v] of Object.entries(simbolos)) if (!k.includes('@') && !(v in inv)) inv[v] = k;
    const dis = desmontarFaixa(a => m.espiar(a), e.PC, 12, inv);
    $('#cpu-dis', this.raiz).innerHTML = '<tr><th>Endereço</th><th>Bytes</th><th>Instrução</th><th>Ciclos</th></tr>' + dis.map((d, i) =>
      `<tr class="${i === 0 ? 'pc' : ''}${m.breakpoints.has(d.end) ? ' bp' : ''}"><td>${inv[d.end] ? escHtml(inv[d.end]) + ' ' : ''}$${hex(d.end, 4)}</td><td>${d.bytes.map(b => hex(b)).join(' ')}</td><td>${escHtml(d.texto)}</td><td>${d.ciclos ?? ''}</td></tr>`).join('');
    let pilha = '';
    const memMud = this.ide.mudancas ? this.ide.mudancas.mem : null;
    for (let a = 0x100 + c.SP + 1; a <= 0x1FF; a++) {
      const v = hex(m.mem[a]);
      pilha += `$${hex(a, 4)}: ${memMud && memMud.has(a) ? `<span class="escrito">${v}</span>` : v}${a === 0x100 + c.SP + 1 ? '  ← topo' : ''}\n`;
    }
    $('#cpu-pilha', this.raiz).innerHTML = pilha || '(vazia — SP = $FF)';
    const hist = m.ultimosPCs(10).reverse();
    $('#cpu-hist', this.raiz).innerHTML = hist.map(pc => { const d = desmontarFaixa(a => m.espiar(a), pc, 1, inv)[0]; return `<tr><td>$${hex(pc, 4)}</td><td>${escHtml(d.texto)}</td></tr>`; }).join('');
  }
}

// =============================================================== Memória
export class PainelMemoria {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide; this.base = 0x0000; this.instantaneo = null; this.linhas = 32; this.seguir = true;
    const atalhos = [['Pág. zero', 0x0000], ['Pilha', 0x0100], ['OAM', 0x0200], ['RAM', 0x0300], ['E/S', 0x6000], ['ROM', 0x8000], ['Vetores', 0xFFF0]];
    raiz.innerHTML = `<div class="mem-nav"><label>Endereço <input type="text" id="mem-end" value="$0000" aria-label="Endereço inicial"></label>
      ${atalhos.map(([n, a]) => `<button data-a="${a}">${n}</button>`).join('')}
      <label>Linhas <select id="mem-linhas"><option>16</option><option selected>32</option><option>64</option></select></label>
      <label title="No passo a passo, pula para a página onde a instrução escreveu"><input type="checkbox" id="mem-seguir" checked> seguir escritas</label></div>
      <div id="mem-mudancas"></div>
      <div class="hex" id="mem-hex"></div>
      <p class="legenda"><span class="escrito-ex">Destaque forte</span>: bytes que o último passo escreveu · laranja claro: alterados desde a última atualização · contorno: PC · sublinhado: topo da pilha. A leitura não perturba os registradores de E/S.</p>
      <h3>Mapa de memória</h3><table class="tabela">${MAPA.map(r => `<tr><td>$${hex(r.de, 4)}–$${hex(r.ate, 4)}</td><td><b>${r.nome}</b></td><td style="white-space:normal">${escHtml(r.d)}</td></tr>`).join('')}</table>`;
    $$('button[data-a]', raiz).forEach(b => b.onclick = () => this.ir(Number(b.dataset.a)));
    $('#mem-linhas', raiz).onchange = (e) => { this.linhas = Number(e.target.value); this.ir(this.base); };
    $('#mem-seguir', raiz).onchange = (e) => { this.seguir = e.target.checked; };
    $('#mem-end', raiz).addEventListener('change', (e) => {
      const t = e.target.value.trim().replace(/^\$|^0x/i, '');
      const v = parseInt(t, 16); if (!isNaN(v)) this.ir(v);
    });
  }
  ir(a) { this.base = Math.max(0, Math.min(0x10000 - this.linhas * 16, a & 0xFFF0)); $('#mem-end', this.raiz).value = '$' + hex(this.base, 4); this.instantaneo = null; this.ide.atualizarPaineis(); }
  atualizar(m) {
    const mu = this.ide.mudancas, n = this.linhas * 16;
    // seguir escritas: se o passo escreveu fora da janela, mostra a região da escrita
    if (mu && this.seguir && mu.mem.size) {
      const visivel = [...mu.mem.keys()].some(a => a >= this.base && a < this.base + n);
      if (!visivel) {
        const a = mu.mem.keys().next().value;
        this.base = Math.max(0, Math.min(0x10000 - n, (a & 0xFFF0) - 0x40));
        $('#mem-end', this.raiz).value = '$' + hex(this.base, 4); this.instantaneo = null;
      }
    }
    $('#mem-mudancas', this.raiz).innerHTML = resumoMudancas(this.ide, m);
    const linhas = [], novo = new Uint8Array(n);
    for (let l = 0; l < this.linhas; l++) {
      const a0 = this.base + l * 16;
      let s = `<span class="end">$${hex(a0, 4)}</span>  `, txt = '';
      for (let i = 0; i < 16; i++) {
        const a = a0 + i, v = m.espiar(a); novo[l * 16 + i] = v;
        const cls = [mu && mu.mem.has(a) ? 'escrito' : this.instantaneo && this.instantaneo[l * 16 + i] !== v ? 'mudou' : '', a === m.cpu.PC ? 'pc' : '', a === 0x100 + m.cpu.SP ? 'sp' : ''].join(' ').trim();
        s += (cls ? `<span class="${cls}">${hex(v)}</span>` : hex(v)) + (i === 7 ? '  ' : ' ');
        txt += v >= 32 && v < 127 ? String.fromCharCode(v) : '·';
      }
      linhas.push(s + ' ' + escHtml(txt));
    }
    this.instantaneo = novo;
    $('#mem-hex', this.raiz).innerHTML = linhas.join('\n');
  }
}

// =============================================================== PPU
export class PainelPPU {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide; this.sub = 0;
    raiz.innerHTML = `<div class="legenda" id="ppu-status"></div>
      <h3>Tabelas de padrões (tiles) — subpaleta <select id="ppu-sub">${[0, 1, 2, 3].map(i => `<option value="${i}">${i}</option>`).join('')}</select></h3>
      <div style="display:flex;gap:.5rem;flex-wrap:wrap">
        <figure style="margin:0"><canvas id="ppu-pt0" width="128" height="128" class="canvas-pixel" style="width:256px"></canvas><figcaption class="legenda">Tabela 0 — fundo (tiles 0–255; 32–95 = ROM de caracteres)</figcaption></figure>
        <figure style="margin:0"><canvas id="ppu-pt1" width="128" height="128" class="canvas-pixel" style="width:256px"></canvas><figcaption class="legenda">Tabela 1 — sprites</figcaption></figure>
      </div>
      <h3>Tilemap completo (64 × 60 tiles = 512 × 480 px)</h3>
      <canvas id="ppu-mapa" width="512" height="480" class="canvas-pixel" style="width:100%;max-width:512px"></canvas>
      <p class="legenda">O retângulo mostra a área visível (scroll). Pixels transparentes aparecem com a cor de fundo.</p>
      <h3>OAM — 64 sprites (Y, tile, atributo, X)</h3><div style="max-height:14rem;overflow:auto"><table class="tabela" id="ppu-oam"></table></div>`;
    $('#ppu-sub', raiz).onchange = (e) => { this.sub = Number(e.target.value); this.ide.atualizarPaineis(); };
  }
  desenharTabela(canvas, p, base, paleta) {
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(128, 128);
    for (let t = 0; t < 256; t++) {
      const tx = (t & 15) * 8, ty = (t >> 4) * 8;
      for (let y = 0; y < 8; y++) {
        const p0 = p.vram[base + t * 16 + y], p1 = p.vram[base + t * 16 + 8 + y];
        for (let x = 0; x < 8; x++) {
          const c = ((p0 >> (7 - x)) & 1) | (((p1 >> (7 - x)) & 1) << 1);
          const ci = c ? p.vram[paleta + c] : (base ? 0x08 : p.vram[VRAM.PALETA]);
          const k = ((ty + y) * 128 + tx + x) * 4;
          img.data[k] = PALETA_MESTRA[ci * 3]; img.data[k + 1] = PALETA_MESTRA[ci * 3 + 1]; img.data[k + 2] = PALETA_MESTRA[ci * 3 + 2]; img.data[k + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  atualizar(m) {
    const p = m.ppu;
    $('#ppu-status', this.raiz).innerHTML = `PPU_CTRL=$${hex(p.ctrl)} (NMI ${p.nmiHabilitado ? 'ligada' : 'desligada'}, sprites ${p.sprites8x16 ? '8×16' : '8×8'}) · PPU_MASK=$${hex(p.mask)} (bitmap ${p.mask & 1 ? '✓' : '✗'}, fundo ${p.mask & 2 ? '✓' : '✗'}, sprites ${p.mask & 4 ? '✓' : '✗'}) · scroll (${p.scrollX}, ${p.scrollY}) · SPLIT_Y=${p.splitY} · VRAM_ADDR=$${hex(p.vaddr, 4)}`;
    this.desenharTabela($('#ppu-pt0', this.raiz), p, 0x0000, VRAM.PALETA + this.sub * 4);
    this.desenharTabela($('#ppu-pt1', this.raiz), p, 0x1000, VRAM.PALETA + 0x10 + this.sub * 4);
    // tilemap
    const cv = $('#ppu-mapa', this.raiz), ctx = cv.getContext('2d'), img = ctx.createImageData(512, 480);
    const fundo = p.vram[VRAM.PALETA];
    for (let wy = 0; wy < 480; wy++) for (let wx = 0; wx < 512; wx++) {
      let c = p.pixelFundo(wx, wy); if (c < 0) c = fundo;
      const k = (wy * 512 + wx) * 4;
      img.data[k] = PALETA_MESTRA[c * 3]; img.data[k + 1] = PALETA_MESTRA[c * 3 + 1]; img.data[k + 2] = PALETA_MESTRA[c * 3 + 2]; img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = '#ff7a00'; ctx.lineWidth = 2;
    for (const [dx, dy] of [[0, 0], [-512, 0], [0, -480], [-512, -480]]) ctx.strokeRect(p.scrollX + dx + 1, p.scrollY + dy + 1, 254, 238);
    const linhas = [];
    for (let s = 0; s < 64; s++) {
      const o = s * 4, y = p.oam[o];
      if (y >= 240) continue;
      const at = p.oam[o + 2];
      linhas.push(`<tr><td>#${s}</td><td>X=${p.oam[o + 3]}</td><td>Y=${y}</td><td>tile ${p.oam[o + 1]}</td><td>pal ${at & 3}${at & 0x20 ? ' atrás' : ''}${at & 0x40 ? ' ↔' : ''}${at & 0x80 ? ' ↕' : ''}</td></tr>`);
    }
    $('#ppu-oam', this.raiz).innerHTML = linhas.length ? linhas.join('') : '<tr><td>Nenhum sprite visível (Y ≥ 240 esconde o sprite).</td></tr>';
  }
}

// =============================================================== Paleta + editor de tiles
export class PainelGraficos {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide;
    this.selMestra = 0x0F; this.selRam = 1;         // entrada da paleta RAM selecionada (0–31)
    this.tile = new Uint8Array(64); this.corTile = 1;
    raiz.innerHTML = `<h3>Paleta mestra — 256 cores (16 matizes × 16 luminosidades)</h3>
      <div class="grade-paleta" id="g-mestra" role="listbox" aria-label="Paleta mestra"></div>
      <p class="legenda" id="g-info"></p>
      <h3>Paleta RAM da PPU ($3F00–$3F1F)</h3>
      <p class="legenda">Escolha uma entrada e depois clique numa cor da paleta mestra para trocá-la (altera o hardware ao vivo). 4 subpaletas de fundo + 4 de sprite, 4 cores cada: no máximo 25 cores simultâneas no modo de tiles.</p>
      <div class="paleta-ram" id="g-ram"></div>
      <button id="g-exp-pal">Gerar código da paleta</button>
      <h3>Editor de tiles 8 × 8 (2 bits por pixel)</h3>
      <div class="editor-tile">
        <div><div class="grade-tile" id="g-tile" aria-label="Pixels do tile"></div>
          <div class="cores-tile" id="g-cores"></div></div>
        <div style="display:flex;flex-direction:column;gap:.35rem">
          <label>Tabela <select id="g-tab"><option value="0">0 — fundo</option><option value="4096">1 — sprites</option></select></label>
          <label>Tile nº <input type="number" id="g-num" min="0" max="255" value="128" style="width:5rem"></label>
          <button id="g-ler">Ler da VRAM</button><button id="g-gravar" class="primario">Gravar na VRAM</button>
          <button id="g-limpar">Limpar</button><button id="g-espelhar">Espelhar ↔</button>
        </div>
      </div>
      <h3>Código do tile</h3>
      <textarea class="codigo-exportado" id="g-codigo" readonly aria-label="Código gerado"></textarea>`;
    this.montar();
  }
  montar() {
    const g = $('#g-mestra', this.raiz);
    g.innerHTML = Array.from({ length: 256 }, (_, i) => `<div data-i="${i}" title="${nomeCor(i)}" style="background:${corCSS(i)}"></div>`).join('');
    g.onclick = (e) => {
      const d = e.target.closest('[data-i]'); if (!d) return;
      this.selMestra = Number(d.dataset.i);
      const m = this.ide.maquina;
      m.ppu.vram[VRAM.PALETA + this.selRam] = this.selMestra;
      this.ide.redesenharTela(); this.atualizar(m);
    };
    $('#g-ram', this.raiz).onclick = (e) => {
      const d = e.target.closest('[data-r]'); if (!d) return;
      this.selRam = Number(d.dataset.r); this.atualizar(this.ide.maquina);
    };
    $('#g-exp-pal', this.raiz).onclick = () => {
      const p = this.ide.maquina.ppu, l = [];
      for (let i = 0; i < 32; i++) l.push(`    palette_set(${i}, 0x${hex(p.vram[VRAM.PALETA + i])});`);
      $('#g-codigo', this.raiz).value = `/* Wakatta C */\n${l.join('\n')}\n\n; Assembly: .BYTE para copiar com VRAM_DATA a partir de $3F00\n        .BYTE ${Array.from({ length: 32 }, (_, i) => '$' + hex(p.vram[VRAM.PALETA + i])).join(', ')}`;
    };
    const gt = $('#g-tile', this.raiz);
    gt.innerHTML = Array.from({ length: 64 }, (_, i) => `<div data-p="${i}"></div>`).join('');
    let pintando = false;
    const pintar = (e) => { const d = e.target.closest('[data-p]'); if (!d) return; this.tile[Number(d.dataset.p)] = this.corTile; this.desenharTile(); };
    gt.addEventListener('pointerdown', (e) => { pintando = true; pintar(e); });
    gt.addEventListener('pointerover', (e) => { if (pintando) pintar(e); });
    window.addEventListener('pointerup', () => { pintando = false; });
    $('#g-cores', this.raiz).onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; this.corTile = Number(b.dataset.c); this.desenharTile(); };
    $('#g-ler', this.raiz).onclick = () => this.lerTile();
    $('#g-gravar', this.raiz).onclick = () => this.gravarTile();
    $('#g-limpar', this.raiz).onclick = () => { this.tile.fill(0); this.desenharTile(); };
    $('#g-espelhar', this.raiz).onclick = () => { for (let y = 0; y < 8; y++) this.tile.subarray(y * 8, y * 8 + 8).reverse(); this.desenharTile(); };
  }
  cores() {
    const p = this.ide.maquina.ppu, tab = Number($('#g-tab', this.raiz).value);
    const base = VRAM.PALETA + (tab ? 0x10 : 0);
    return [0, 1, 2, 3].map(c => c === 0 && tab ? 0x08 : p.vram[base + c]);
  }
  lerTile() {
    const p = this.ide.maquina.ppu, end = Number($('#g-tab', this.raiz).value) + (Number($('#g-num', this.raiz).value) & 255) * 16;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) this.tile[y * 8 + x] = ((p.vram[end + y] >> (7 - x)) & 1) | (((p.vram[end + 8 + y] >> (7 - x)) & 1) << 1);
    this.desenharTile();
  }
  gravarTile() {
    const p = this.ide.maquina.ppu, end = Number($('#g-tab', this.raiz).value) + (Number($('#g-num', this.raiz).value) & 255) * 16;
    for (let y = 0; y < 8; y++) {
      let a = 0, b = 0;
      for (let x = 0; x < 8; x++) { const c = this.tile[y * 8 + x]; a = (a << 1) | (c & 1); b = (b << 1) | (c >> 1); }
      p.vram[end + y] = a; p.vram[end + 8 + y] = b;
    }
    this.ide.redesenharTela(); this.ide.atualizarPaineis();
  }
  desenharTile() {
    const cs = this.cores();
    $$('#g-tile div', this.raiz).forEach((d, i) => { d.style.background = corCSS(cs[this.tile[i]]); });
    $('#g-cores', this.raiz).innerHTML = cs.map((c, i) => `<button data-c="${i}" class="${i === this.corTile ? 'ativo' : ''}" style="background:${corCSS(c)}" title="Cor ${i}${i === 0 ? ' (transparente em sprites)' : ''}"></button>`).join('');
    const n = Number($('#g-num', this.raiz).value) & 255, sprite = Number($('#g-tab', this.raiz).value) !== 0;
    const texto = Array.from({ length: 8 }, (_, y) => '    "' + Array.from(this.tile.subarray(y * 8, y * 8 + 8)).join('') + '"').join('\n');
    const bytes = [];
    for (let y = 0; y < 8; y++) { let a = 0; for (let x = 0; x < 8; x++) a = (a << 1) | (this.tile[y * 8 + x] & 1); bytes.push(a); }
    for (let y = 0; y < 8; y++) { let b = 0; for (let x = 0; x < 8; x++) b = (b << 1) | (this.tile[y * 8 + x] >> 1); bytes.push(b); }
    $('#g-codigo', this.raiz).value = `/* Wakatta C */\n${sprite ? 'sprite_from_text' : 'tile_from_text'}(${n},\n${texto});\n\n; Assembly (16 bytes: plano 0 e plano 1)\n        .BYTE ${bytes.map(b => '$' + hex(b)).join(', ')}`;
  }
  atualizar(m) {
    const p = m.ppu;
    $$('#g-mestra div', this.raiz).forEach((d, i) => d.classList.toggle('sel', i === p.vram[VRAM.PALETA + this.selRam]));
    const nomes = ['Fundo 0', 'Fundo 1', 'Fundo 2', 'Fundo 3', 'Sprite 0', 'Sprite 1', 'Sprite 2', 'Sprite 3'];
    $('#g-ram', this.raiz).innerHTML = nomes.map((n, s) => `<div><div class="legenda" style="margin:0">${n}</div><div class="subpaleta">${[0, 1, 2, 3].map(c => {
      const r = s * 4 + c, ci = p.vram[VRAM.PALETA + r];
      return `<div data-r="${r}" class="${r === this.selRam ? 'sel' : ''}" title="$${hex(VRAM.PALETA + r, 4)} = $${hex(ci)}" style="background:${corCSS(ci)}"></div>`;
    }).join('')}</div></div>`).join('');
    const ci = p.vram[VRAM.PALETA + this.selRam];
    $('#g-info', this.raiz).textContent = `Entrada selecionada: $${hex(VRAM.PALETA + this.selRam, 4)} → cor ${nomeCor(ci)} (RGB ${PALETA_MESTRA[ci * 3]}, ${PALETA_MESTRA[ci * 3 + 1]}, ${PALETA_MESTRA[ci * 3 + 2]})`;
    this.desenharTile();
  }
}

// =============================================================== Áudio
export class PainelAudio {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide; this.ultimo = null;
    raiz.innerHTML = `<p class="legenda" id="au-estado"></p><div class="canais" id="au-canais"></div>
      <h3>Forma de onda da saída (último quadro)</h3><canvas id="au-onda" width="600" height="90" style="width:100%;height:90px;background:var(--cod-bg);border-radius:6px"></canvas>
      <p class="legenda">O som é sintetizado pela APU a partir dos registradores ($6040–$6061). Nenhum arquivo de áudio é usado.</p>`;
  }
  atualizar(m) {
    const a = m.apu;
    $('#au-estado', this.raiz).innerHTML = `ENABLE=$${hex(a.enable)} · MASTER=${a.master}/15 · taxa ${a.taxa} Hz · áudio do navegador: <b>${this.ide.audio.ativo ? 'ativo' : 'desativado (clique em "Som")'}</b>`;
    $('#au-canais', this.raiz).innerHTML = a.canais.map((c, i) => `<div class="canal${c.ativo && c.vol ? ' tocando' : ''}"><b>${NOMES_CANAIS[i]}</b> <small>$${hex(0x6040 + i * 8, 4)}</small><br>
      ${c.ativo ? 'tocando' : 'parado'} · ${c.freq} Hz${i < 2 ? ` · duty ${[12.5, 25, 50, 75][c.ctrl >> 6]}%` : ''}${i === 3 && c.ctrl & 0x20 ? ' · curto' : ''}
      <div class="medidor" title="volume ${c.vol}/15"><i style="width:${c.vol / 15 * 100}%"></i></div>
      <small>volume ${c.vol} · duração ${c.length ? c.contLen + '/' + c.length + ' quadros' : '∞'}${c.ctrl & 0x10 ? ' · envelope' : ''}</small></div>`).join('');
    const cv = $('#au-onda', this.raiz), ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    const s = this.ultimo;
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--acento'); ctx.lineWidth = 1.5; ctx.beginPath();
    if (s) for (let x = 0; x < cv.width; x++) { const v = s[Math.floor(x / cv.width * s.length)] || 0; const y = cv.height / 2 - v * cv.height * 1.6; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    else { ctx.moveTo(0, cv.height / 2); ctx.lineTo(cv.width, cv.height / 2); }
    ctx.stroke();
  }
}

// =============================================================== Hardware (diagrama didático)
export class PainelHardware {
  constructor(raiz, ide) {
    this.raiz = raiz; this.ide = ide;
    raiz.innerHTML = `<div class="diagrama"><svg viewBox="0 0 620 300" role="img" aria-label="Diagrama de blocos da Wakatta8bits">
      <rect class="bloco" id="hw-cpu" x="20" y="20" width="170" height="120" rx="10"/>
      <text x="35" y="44">CPU 8 bits</text>
      <text class="peq" id="hw-regs1" x="35" y="68"></text><text class="peq" id="hw-regs2" x="35" y="88"></text>
      <text class="peq" id="hw-regs3" x="35" y="108"></text><text class="peq" id="hw-regs4" x="35" y="128"></text>
      <path class="barramento" id="hw-bus" d="M190 80 H600 M260 80 V170 M360 80 V170 M460 80 V170 M560 80 V170 M110 140 V170"/>
      <text class="peq" x="240" y="70">barramento de endereços (16 bits) + dados (8 bits)</text>
      <rect class="bloco" id="hw-ram" x="20" y="170" width="160" height="100" rx="10"/><text x="35" y="194">Memória</text>
      <text class="peq" x="35" y="214">RAM $0000–$5FFF</text><text class="peq" x="35" y="232">ROM $8000–$FFFF</text><text class="peq" x="35" y="250" id="hw-mem"></text>
      <rect class="bloco" id="hw-ppu" x="210" y="170" width="95" height="100" rx="10"/><text x="225" y="194">PPU</text><text class="peq" x="220" y="214">$6000–$603F</text><text class="peq" x="220" y="232">vídeo</text>
      <rect class="bloco" id="hw-apu" x="315" y="170" width="95" height="100" rx="10"/><text x="330" y="194">APU</text><text class="peq" x="325" y="214">$6040–$607F</text><text class="peq" x="325" y="232">som</text>
      <rect class="bloco" id="hw-ent" x="420" y="170" width="95" height="100" rx="10"/><text x="430" y="194">Entrada</text><text class="peq" x="430" y="214">$6080–$608F</text><text class="peq" x="430" y="232">controles</text>
      <rect class="bloco" id="hw-sis" x="525" y="170" width="85" height="100" rx="10"/><text x="535" y="194">Sistema</text><text class="peq" x="533" y="214">$6090–$60FF</text><text class="peq" x="533" y="232">tempo, RNG</text>
    </svg></div>
    <h3>Acessos ao barramento na última instrução executada com "Passo"</h3>
    <table class="tabela" id="hw-rastro"></table>
    <p class="legenda">Cada linha é um ciclo de barramento: a CPU coloca um endereço e lê ou escreve um byte. Os blocos destacados no diagrama são os dispositivos que responderam. A busca da instrução (opcode e operandos) também é leitura de memória.</p>`;
  }
  dispositivo(a) {
    if (a < 0x6000 || a >= 0x8000) return 'ram';
    if (a < 0x6040) return 'ppu'; if (a < 0x6080) return 'apu'; if (a < 0x6090) return 'ent'; if (a <= 0x60FF) return 'sis';
    return 'ram';
  }
  atualizar(m) {
    const c = m.cpu;
    $('#hw-regs1', this.raiz).textContent = `A=$${hex(c.A)}  X=$${hex(c.X)}  Y=$${hex(c.Y)}`;
    $('#hw-regs2', this.raiz).textContent = `PC=$${hex(c.PC, 4)}  SP=$${hex(c.SP)}`;
    $('#hw-regs3', this.raiz).textContent = `P=${['N', 'V', '-', '-', '-', 'I', 'Z', 'C'].map((f, i) => (c.P >> (7 - i)) & 1 ? f : '·').join('')}`;
    $('#hw-regs4', this.raiz).textContent = `ciclos ${c.cycles}`;
    const r = m.rastro || [];
    const ativos = new Set(r.map(x => this.dispositivo(x.a)));
    for (const d of ['ram', 'ppu', 'apu', 'ent', 'sis']) $('#hw-' + d, this.raiz).classList.toggle('ativo', ativos.has(d));
    $('#hw-cpu', this.raiz).classList.toggle('ativo', r.length > 0);
    $('#hw-bus', this.raiz).classList.toggle('ativo', r.length > 0);
    $('#hw-mem', this.raiz).textContent = r.length ? `último: $${hex(r[r.length - 1].a, 4)}` : '';
    const nomes = { ram: 'Memória', ppu: 'PPU', apu: 'APU', ent: 'Entrada', sis: 'Sistema' };
    $('#hw-rastro', this.raiz).innerHTML = r.length
      ? '<tr><th>#</th><th>Operação</th><th>Endereço</th><th>Dado</th><th>Dispositivo</th></tr>' + r.map((x, i) => `<tr><td>${i + 1}</td><td>${x.w ? 'ESCRITA' : 'leitura'}</td><td>$${hex(x.a, 4)}</td><td>$${hex(x.v)}</td><td>${nomes[this.dispositivo(x.a)]}</td></tr>`).join('')
      : '<tr><td>Use o botão "Passo" para ver os acessos de uma instrução.</td></tr>';
  }
}
