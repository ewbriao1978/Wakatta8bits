// =============================================================================
// Wakatta8bits — IDE (controlador principal)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Liga editor, compilador/assembler, máquina virtual, adaptadores do navegador
// e painéis. A lógica de qualquer programa ou jogo roda DENTRO da máquina
// virtual — este arquivo só controla a execução e mostra o estado.
// =============================================================================
import { Machine } from '../core/machine.js';
import { hex, TEMPO } from '../core/isa.js';
import { montar, ErroMontagem, formatarListagem } from '../tools/assembler.js';
import { compilarC, ErroC } from '../compiler/compilador.js';
import { EXEMPLOS, BIBLIOTECA } from '../generated/assets.js';
import { Video, SaidaAudio, Controles } from '../platform/plataforma.js';
import { EditorCodigo } from './editor.js';
import { PainelCPU, PainelMemoria, PainelPPU, PainelGraficos, PainelAudio, PainelHardware } from './paineis.js';
import { $, $$, escHtml, guardar, baixar, ligarAcessibilidade } from './util.js';

const MODOS_IDE = {
  hardware: { nome: 'Hardware', ling: 'asm', aba: 'hardware', dica: 'Explore a máquina: execute passo a passo e observe o barramento, os registradores e a memória.' },
  assembly: { nome: 'Assembly', ling: 'asm', aba: 'cpu', dica: 'Programe a CPU diretamente. Compile (Ctrl+Enter) e depois Execute (F5) ou siga Passo a passo.' },
  c: { nome: 'C', ling: 'c', aba: 'asmgerado', dica: 'Wakatta C: compare cada linha de C com o Assembly gerado.' },
  jogos: { nome: 'Jogos', ling: 'c', aba: 'cpu', dica: 'Jogos escritos em Wakatta C. Compile, clique em ▶ Executar e depois na tela para jogar.' },
};
const MODELO_ASM = `; Novo programa em Assembly da Wakatta8bits
inicio:
        LDA #'O'
        STA CONSOLE_CHAR
        LDA #'K'
        STA CONSOLE_CHAR
        HLT
`;
const MODELO_C = `#include <wakatta.h>

int main() {
    println("Ola, Wakatta8bits!");
    return 0;
}
`;
const FUNCOES_LIB = new Set([...(BIBLIOTECA['wakatta.h'] + '\n' + BIBLIOTECA['wakatta_math.h']).matchAll(/^\w[\w\s*]*?\b(\w+)\s*\(/gm)].map(m => m[1]));

class IDE {
  constructor() {
    this.maquina = new Machine();
    this.programa = null;        // resultado da montagem
    this.compilacao = null;      // resultado do compilador C (se houver)
    this.rodando = false;
    this.velocidade = 1;
    this.modo = guardar.ler('wakatta.modo', 'c');
    if (!MODOS_IDE[this.modo]) this.modo = 'c';
    this.video = new Video($('#tela'));
    this.audio = new SaidaAudio();
    this.controles = new Controles(window, (ch) => this.maquina.entrada.digitar(ch));
    this.controles.ativo = () => this.rodando;
    this.controles.ligarJoystick($('#joystick'));
    ligarDialogoTeclas(this.controles);
    this.editor = new EditorCodigo($('#editor'), {
      funcoesLib: FUNCOES_LIB,
      aoMudar: () => this.agendarAutosave(),
      aoBreakpoint: () => this.sincronizarBreakpoints(),
    });
    this.paineis = {
      cpu: new PainelCPU($('#aba-cpu'), this),
      memoria: new PainelMemoria($('#aba-memoria'), this),
      ppu: new PainelPPU($('#aba-ppu'), this),
      graficos: new PainelGraficos($('#aba-graficos'), this),
      audio: new PainelAudio($('#aba-audio'), this),
      hardware: new PainelHardware($('#aba-hardware'), this),
    };
    this.abaAtiva = 'cpu';
    this.maquina.aoConsole = (t) => this.escreverConsole(t);
    this.maquina.aoAudio = (s) => { this.audio.tocar(s); this.paineis.audio.ultimo = s; };
    this.ritmo = guardar.ler('wakatta.ritmo', 4);
    this.animando = null;          // temporizador do "Passo a passo" automático
    this.mudancas = null;          // o que o último passo alterou (registradores, memória, E/S)
    this.fonteCompilada = null;    // texto que gerou o programa carregado
    this.ligarInterface();
    $('#sel-ritmo').value = String(this.ritmo);
    this.aplicarLayout(guardar.ler('wakatta.layout.amplo', true));
    this.trocarModo(this.modo, true);
    this.laco = this.laco.bind(this);
    requestAnimationFrame(this.laco);
  }

  // ------------------------------------------------------------ interface
  ligarInterface() {
    $$('.modos button').forEach(b => b.onclick = () => this.trocarModo(b.dataset.modo));
    $$('.abas [data-aba]').forEach(b => b.onclick = () => this.mostrarAba(b.dataset.aba));
    $$('.abas-saida [data-saida]').forEach(b => b.onclick = () => this.mostrarAbaSaida(b.dataset.saida));
    $('#bt-executar').onclick = () => this.executarOuPausar();
    $('#bt-montar').onclick = () => this.construir();
    $('#bt-passo').onclick = () => this.passo();
    $('#bt-animar').onclick = () => this.alternarAnimacao();
    $('#sel-ritmo').onchange = (e) => { this.ritmo = Number(e.target.value); guardar.gravar('wakatta.ritmo', this.ritmo); if (this.animando) { this.pararAnimacao(); this.iniciarAnimacao(); } };
    $('#bt-ampliar').onclick = () => this.alternarLayout();
    $('#bt-passo-c').onclick = () => this.passoC();
    $('#bt-quadro').onclick = () => this.quadro();
    $('#bt-reset').onclick = () => this.reiniciar();
    $('#bt-som').onclick = () => this.alternarSom();
    $('#sel-velocidade').onchange = (e) => { this.velocidade = Number(e.target.value); };
    $('#sel-exemplo').onchange = (e) => { if (e.target.value !== '') this.abrirExemplo(Number(e.target.value)); };
    $('#bt-guia').onclick = () => this.atualizarGuia();
    $('#bt-novo').onclick = () => { if (confirmarDescarte(this)) { this.editor.valor = this.ling() === 'c' ? MODELO_C : MODELO_ASM; this.nomeArquivo = null; this.agendarAutosave(); } };
    $('#bt-salvar').onclick = () => baixar(this.nomeArquivo || (this.ling() === 'c' ? 'programa.c' : 'programa.asm'), this.editor.valor);
    $('#bt-abrir').onclick = () => $('#arquivo').click();
    $('#arquivo').onchange = (e) => this.abrirArquivo(e.target.files[0]);
    $('#bt-exportar').onclick = () => this.exportarProjeto();
    $('#bt-joystick').onclick = () => { $('#joystick').classList.toggle('visivel'); };
    $('#bt-tela-cheia').onclick = () => { const t = $('#tela'); (t.requestFullscreen || t.webkitRequestFullscreen || (() => {})).call(t); };
    $('#bt-limpar-console').onclick = () => { $('#console').textContent = ''; };
    $('#tela').onclick = () => { $('#tela').focus(); if (!this.audio.ativo) this.alternarSom(); };
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); this.construir(); }
      else if (e.key === 'F5') { e.preventDefault(); this.executarOuPausar(); }
      else if (e.key === 'F10') { e.preventDefault(); this.passo(); }
      else if (e.key === 'F8') { e.preventDefault(); this.alternarAnimacao(); }
      else if (e.key === 'F11') { e.preventDefault(); this.passoC(); }
      else if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); $('#bt-salvar').click(); }
    });
    $('#erros').addEventListener('click', (e) => { const l = e.target.closest('[data-linha]'); if (l) this.editor.marcarErro(Number(l.dataset.linha)); });
    $('#asm-gerado').addEventListener('click', (e) => { const l = e.target.closest('[data-cl]'); if (l) this.editor.irPara(Number(l.dataset.cl)); });
  }

  ling() { return MODOS_IDE[this.modo].ling; }

  trocarModo(modo, inicial = false) {
    if (!inicial) this.salvarAgora();
    this.pausar();
    this.modo = modo; guardar.gravar('wakatta.modo', modo);
    $$('.modos button').forEach(b => { b.classList.toggle('ativo', b.dataset.modo === modo); b.setAttribute('aria-pressed', String(b.dataset.modo === modo)); });
    $('#dica-modo').textContent = MODOS_IDE[modo].dica;
    this.editor.definirLinguagem(this.ling());
    $('#bt-passo-c').hidden = this.ling() !== 'c';
    $('#aba-bt-asmgerado').hidden = this.ling() !== 'c';
    // lista de exemplos do modo
    const sel = $('#sel-exemplo');
    const lista = EXEMPLOS.map((e, i) => ({ e, i })).filter(({ e }) => e.modo === modo);
    sel.innerHTML = `<option value="">— ${modo === 'jogos' ? 'Jogos' : 'Exemplos'} (${lista.length}) —</option>` +
      lista.map(({ e, i }) => `<option value="${i}">${escHtml(e.titulo)}</option>`).join('');
    const salvo = guardar.ler('wakatta.codigo.' + modo, null);
    if (salvo && salvo.texto) { this.editor.valor = salvo.texto; this.nomeArquivo = salvo.nome || null; }
    else if (lista.length) this.abrirExemplo(lista[0].i, false);
    else this.editor.valor = this.ling() === 'c' ? MODELO_C : MODELO_ASM;
    this.atualizarGuia();
    this.mostrarAba(MODOS_IDE[modo].aba === 'asmgerado' && this.ling() !== 'c' ? 'cpu' : MODOS_IDE[modo].aba);
    $('#joystick').classList.toggle('visivel', modo === 'jogos' && matchMedia('(pointer: coarse)').matches);
    this.construir();
  }

  mostrarAba(aba) {
    this.abaAtiva = aba;
    $$('.abas [data-aba]').forEach(b => { b.classList.toggle('ativo', b.dataset.aba === aba); b.setAttribute('aria-selected', String(b.dataset.aba === aba)); });
    $$('.conteudo-aba.insp').forEach(c => c.classList.toggle('ativo', c.id === 'aba-' + aba));
    this.atualizarPaineis();
  }

  /**
   * Aponta o botão 📖 Explicação para a explicação do exemplo aberto (campo
   * "guia" gerado por tools/build.mjs) ou, sem exemplo reconhecido, para o
   * capítulo de passo a passo do modo atual.
   */
  atualizarGuia() {
    const nome = this.nomeArquivo;
    const e = EXEMPLOS.find(x => x.modo === this.modo && nome && x.caminho.endsWith('/' + nome));
    const geral = { c: '25-exemplos-c-passo-a-passo', jogos: '26-jogos-passo-a-passo' }[this.modo] || '27-exemplos-assembly-passo-a-passo';
    const alvo = (e && e.guia) || geral;
    const bt = $('#bt-guia');
    bt.href = 'docs.html#' + alvo;
    bt.title = e && e.guia ? `Explicação passo a passo de "${e.titulo}" (abre numa nova aba)` : 'Guias passo a passo da documentação (abre numa nova aba)';
  }

  abrirExemplo(i, construir = true) {
    const e = EXEMPLOS[i];
    this.editor.valor = e.texto;
    this.nomeArquivo = e.caminho.split('/').pop();
    $('#sel-exemplo').value = String(i);
    this.atualizarGuia();
    this.salvarAgora();
    if (construir) this.construir();
  }

  abrirArquivo(arq) {
    if (!arq) return;
    const r = new FileReader();
    r.onload = () => {
      const t = String(r.result);
      if (arq.name.endsWith('.json')) {
        try {
          const p = JSON.parse(t);
          if (p.formato !== 'wakatta8bits-projeto') throw new Error('arquivo não é um projeto Wakatta8bits');
          if (MODOS_IDE[p.modo]) this.trocarModo(p.modo);
          this.editor.valor = p.codigo; this.nomeArquivo = p.nome;
        } catch (err) { this.mostrarErros(`<span class="erro">Não foi possível abrir o projeto: ${escHtml(err.message)}</span>`); return; }
      } else {
        const ehC = /\.(c|h)$/i.test(arq.name);
        if (ehC !== (this.ling() === 'c')) this.trocarModo(ehC ? 'c' : 'assembly');
        this.editor.valor = t; this.nomeArquivo = arq.name;
      }
      this.salvarAgora(); this.construir();
    };
    r.readAsText(arq);
    $('#arquivo').value = '';
  }

  exportarProjeto() {
    const p = { formato: 'wakatta8bits-projeto', versao: 1, modo: this.modo, nome: this.nomeArquivo || (this.ling() === 'c' ? 'programa.c' : 'programa.asm'), codigo: this.editor.valor, data: new Date().toISOString() };
    baixar((p.nome.replace(/\.\w+$/, '') || 'projeto') + '.wakatta.json', JSON.stringify(p, null, 2));
  }

  agendarAutosave() { clearTimeout(this.tAuto); this.tAuto = setTimeout(() => this.salvarAgora(), 600); }
  salvarAgora() { guardar.gravar('wakatta.codigo.' + this.modo, { texto: this.editor.valor, nome: this.nomeArquivo }); }

  // ------------------------------------------------------------ construção
  /**
   * Compila (C) ou monta (Assembly) e carrega na máquina — SEM executar.
   * A execução só começa com ▶ Executar, Passo, Passo a passo, Passo C ou Quadro.
   */
  construir() {
    this.pararAnimacao();
    this.pausar();
    this.audio.limpar();
    this.mudancas = null;
    const fonte = this.editor.valor;
    this.compilacao = null;
    $('#console').textContent = '';
    const t0 = performance.now();
    try {
      if (this.ling() === 'c') {
        this.compilacao = compilarC(fonte);
        this.programa = this.compilacao.programa;
      } else {
        this.programa = montar(fonte);
      }
    } catch (e) {
      this.programa = null;
      if (e instanceof ErroC) {
        this.mostrarErros(`<span class="erro clicavel" data-linha="${e.arquivo === 'programa.c' ? e.linha : 0}">${escHtml(e.message)}</span>`);
        if (e.arquivo === 'programa.c') this.editor.marcarErro(e.linha);
      } else if (e instanceof ErroMontagem) {
        this.mostrarErros(e.erros.map(x => `<span class="erro clicavel" data-linha="${x.linha}">linha ${x.linha}:${x.coluna}: ${escHtml(x.msg)}</span>`).join('\n'));
        this.editor.marcarErro(e.erros[0].linha);
      } else {
        this.mostrarErros(`<span class="erro">${escHtml(e.message)}</span>`);
        console.error(e);
      }
      this.fonteCompilada = null;
      this.atualizarEstado('erro de compilação');
      return false;
    }
    const ms = (performance.now() - t0).toFixed(0);
    this.editor.marcarErro(0);
    this.maquina.carregar(this.programa);
    this.sincronizarBreakpoints();
    const c = this.compilacao;
    this.mostrarErros(`<span class="ok">✓ ${c ? 'Compilado' : 'Montado'} em ${ms} ms — ${this.programa.size} bytes de ROM` +
      (c ? `, ${c.ramUsada} bytes de RAM global, funções: ${c.funcoes.length}` : '') + '.</span>' +
      (c ? '' : `\nPonto de entrada: $${hex(this.programa.entry ?? 0x8000, 4)}.`));
    this.fonteCompilada = fonte;
    this.mostrarAssembly();
    this.redesenharTela();
    this.editor.marcarPC(0);
    this.atualizarPaineis();
    this.atualizarEstado('compilado — clique em ▶ Executar ou em Passo');
    return true;
  }

  mostrarErros(html) { $('#erros').innerHTML = html; if (/class="erro/.test(html)) this.mostrarAbaSaida('erros'); }
  mostrarAbaSaida(qual) {
    $$('.abas-saida button').forEach(b => b.classList.toggle('ativo', b.dataset.saida === qual));
    $$('.saida-conteudo').forEach(c => c.classList.toggle('ativo', c.id === qual + '-caixa'));
  }

  /** Assembly gerado (C) com links para a linha de C; ou listagem (Assembly). */
  mostrarAssembly() {
    const alvo = $('#asm-gerado');
    if (this.compilacao) {
      let linhaC = 0;
      alvo.innerHTML = this.compilacao.assembly.split('\n').map(l => {
        const m = /^\s*\.LINE\s+(\d+)/.exec(l);
        if (m) { linhaC = Number(m[1]); return `<span class="tk-com clicavel" data-cl="${linhaC}">; ── linha ${linhaC} do C ──</span>`; }
        return escHtml(l);
      }).join('\n');
    } else alvo.textContent = '';
    $('#listagem').textContent = this.programa ? formatarListagem(this.programa.listing) : '';
  }

  /** Converte linhas do editor com breakpoint em endereços. */
  sincronizarBreakpoints() {
    const m = this.maquina; m.breakpoints.clear();
    if (!this.programa) return;
    const mapa = this.compilacao ? this.programa.cLineMap : this.programa.lineMap;
    const primeiro = new Map();
    for (const [end, l] of Object.entries(mapa)) { const a = Number(end); if (!primeiro.has(l) || a < primeiro.get(l)) primeiro.set(l, a); }
    for (const l of this.editor.breakpoints) if (primeiro.has(l)) m.breakpoints.add(primeiro.get(l));
    this.atualizarPaineis();
  }

  linhaDoPC() {
    if (!this.programa) return 0;
    const mapa = this.compilacao ? this.programa.cLineMap : this.programa.lineMap;
    return mapa[this.maquina.cpu.PC] || 0;
  }

  // ------------------------------------------------------------ execução
  executarOuPausar() { if (this.rodando) this.pausar(); else this.executar(); }
  /** Garante um programa carregado e atualizado com o editor (recompila se o texto mudou). */
  programaPronto() {
    if (this.programa && this.fonteCompilada === this.editor.valor) return true;
    return this.construir();
  }
  executar() {
    this.pararAnimacao();
    if (!this.programaPronto()) return;
    if (this.maquina.cpu.halted) this.maquina.reset();
    this.mudancas = null;
    this.rodando = true; this.acumulado = 0; this.ultimoT = performance.now();
    this.maquina.rastrear = false;
    this.editor.marcarPC(0);
    $('#bt-executar').innerHTML = '⏸ Pausar'; $('#bt-executar').classList.remove('primario');
    this.atualizarEstado('executando');
    $('#tela').focus({ preventScroll: true });
  }
  pausar() {
    if (!this.rodando) return;
    this.rodando = false;
    $('#bt-executar').innerHTML = '▶ Executar'; $('#bt-executar').classList.add('primario');
    this.audio.limpar();
    this.editor.marcarPC(this.linhaDoPC());
    this.atualizarEstado('pausado');
    this.atualizarPaineis();
  }
  reiniciar() {
    const estava = this.rodando; this.pararAnimacao(); this.pausar();
    if (!this.programa) return;
    this.maquina.reset(); $('#console').textContent = ''; this.mudancas = null; this.audio.limpar();
    this.redesenharTela(); this.editor.marcarPC(this.linhaDoPC());
    this.atualizarPaineis(); this.atualizarEstado('reiniciado');
    if (estava) this.executar();
  }

  tratarParada(r) {
    if (!r || r.tipo === 'quadro') return false;
    this.pararAnimacao();
    this.pausar();
    const m = this.maquina;
    const txt = { hlt: 'Programa terminou (HLT).', brk: `BRK em $${hex(m.cpu.PC, 4)} — continue com Executar.`, breakpoint: r.msg, erro: 'Erro de execução: ' + r.msg }[r.tipo] || r.msg;
    this.atualizarEstado(txt);
    if (r.tipo === 'erro') { this.mostrarErros(`<span class="erro">${escHtml(txt)}</span>`); }
    this.editor.marcarPC(this.linhaDoPC());
    this.atualizarPaineis();
    return true;
  }

  laco(t) {
    requestAnimationFrame(this.laco);
    if (this.rodando) {
      this.acumulado += Math.min(100, t - this.ultimoT) * this.velocidade;
      this.ultimoT = t;
      const ms = 1000 / TEMPO.QUADROS_POR_SEGUNDO;
      let n = 0;
      while (this.acumulado >= ms && n < 8) {
        this.acumulado -= ms; n++;
        this.maquina.entrada.definir(0, this.controles.estado());
        const r = this.maquina.executarQuadro();
        if (this.tratarParada(r)) break;
      }
      if (n) {
        this.redesenharTela();
        if (!this.ultimoPainel || t - this.ultimoPainel > 250) { this.ultimoPainel = t; this.atualizarPaineis(); this.atualizarEstado('executando'); }
      }
    }
    this.verificarAvisos();
  }

  // ------------------------------------------------------------ depuração
  /** Fotografa memória e registradores antes de um passo/quadro. */
  capturar() { const m = this.maquina; this.antes = { mem: m.mem.slice(0, 0x6000), regs: m.cpu.estado() }; }
  /** Compara com a fotografia: o que mudou fica destacado nos painéis CPU e Memória. */
  registrarMudancas() {
    const m = this.maquina, a = this.antes;
    if (!a) return;
    const mem = new Map();
    for (let i = 0; i < 0x6000; i++) if (a.mem[i] !== m.mem[i]) mem.set(i, [a.mem[i], m.mem[i]]);
    const es = (m.rastro || []).filter(x => x.w && x.a >= 0x6000 && x.a <= 0x60FF);
    this.mudancas = { regs: a.regs, mem, es };
    this.antes = null;
  }

  /** Executa UMA instrução e destaca tudo o que ela alterou. Retorna false se parou. */
  umPasso() {
    if (!this.programaPronto()) return false;
    const m = this.maquina;
    this.capturar();
    m.rastro = []; m.rastrear = true;
    if (m.breakpoints.has(m.cpu.PC)) m.pularBreakpoint = m.cpu.PC;
    const r = m.passo();
    m.rastrear = false;
    this.registrarMudancas();
    if (r.parada) this.tratarParada(r.parada);
    this.redesenharTela();
    this.editor.marcarPC(this.linhaDoPC());
    this.atualizarPaineis();
    if (!r.parada) this.atualizarEstado(`${this.animando ? 'passo a passo' : 'passo'} · PC=$${hex(m.cpu.PC, 4)}`);
    return !r.parada;
  }
  passo() { this.pararAnimacao(); this.pausar(); this.umPasso(); }

  /** "Passo a passo" automático: uma instrução por tique, no ritmo escolhido. */
  alternarAnimacao() { if (this.animando) { this.pararAnimacao(); this.atualizarEstado('passo a passo pausado'); } else this.iniciarAnimacao(); }
  iniciarAnimacao() {
    this.pausar();
    if (!this.programaPronto()) return;
    if (this.maquina.cpu.halted) { this.atualizarEstado('a CPU está parada (HLT) — use ⟲ Reset'); return; }
    let primeiro = true;
    const tique = () => {
      const m = this.maquina;
      if (!primeiro && m.breakpoints.has(m.cpu.PC)) {
        this.pararAnimacao(); this.atualizarEstado(`Breakpoint em $${hex(m.cpu.PC, 4)}.`); return;
      }
      primeiro = false;
      this.umPasso();
    };
    this.animando = setInterval(tique, 1000 / this.ritmo);
    $('#bt-animar').innerHTML = '⏸ Parar passos'; $('#bt-animar').classList.add('ativo');
    $('#bt-animar').setAttribute('aria-pressed', 'true');
    tique();
  }
  pararAnimacao() {
    if (!this.animando) return;
    clearInterval(this.animando); this.animando = null;
    $('#bt-animar').innerHTML = '⏯ Passo a passo'; $('#bt-animar').classList.remove('ativo');
    $('#bt-animar').setAttribute('aria-pressed', 'false');
  }

  /** Executa até mudar de linha do programa C (entrando em funções do usuário). */
  passoC() {
    this.pararAnimacao();
    this.pausar();
    if (!this.programaPronto() || !this.compilacao) return;
    const m = this.maquina, mapa = this.programa.cLineMap;
    const ini = this.linhaDoPC(), pc0 = m.cpu.PC;
    let parada = null;
    this.capturar();
    for (let i = 0; i < 3000000; i++) {
      const r = m.passo();
      if (r.parada) { parada = r.parada; break; }
      const l = mapa[m.cpu.PC];
      if (l && l !== ini) break;
      if (m.cpu.PC === pc0) break;                     // laço contido numa única linha
    }
    m.rastro = [];
    this.registrarMudancas();
    if (parada) this.tratarParada(parada);
    this.redesenharTela(); this.editor.marcarPC(this.linhaDoPC());
    this.atualizarPaineis(); this.atualizarEstado(`linha C ${this.linhaDoPC() || '—'}`);
  }

  quadro() {
    this.pararAnimacao();
    this.pausar();
    if (!this.programaPronto()) return;
    this.maquina.entrada.definir(0, this.controles.estado());
    this.capturar();
    this.maquina.rastro = [];
    const r = this.maquina.executarQuadro();
    this.registrarMudancas();
    this.tratarParada(r);
    this.redesenharTela(); this.editor.marcarPC(this.linhaDoPC());
    this.atualizarPaineis(); this.atualizarEstado(`quadro ${this.maquina.quadro}`);
  }

  // ------------------------------------------------------------ layout
  /** Amplo: o painel de inspeção (CPU, Memória…) ganha uma coluna própria, bem maior. */
  alternarLayout() { this.aplicarLayout(!this.amplo); guardar.gravar('wakatta.layout.amplo', this.amplo); }
  aplicarLayout(amplo) {
    this.amplo = amplo;
    const ide = $('main.ide'), insp = $('#painel-insp');
    ide.classList.toggle('ampla', amplo);
    if (amplo) ide.appendChild(insp); else $('#coluna-tela').appendChild(insp);
    $('#bt-ampliar').textContent = amplo ? '⤡ Compactar' : '⤢ Ampliar';
    $('#bt-ampliar').setAttribute('aria-pressed', String(amplo));
  }

  async alternarSom() {
    if (this.audio.ativo && this.audio.ctx.state === 'running') { await this.audio.suspender(); }
    else if (await this.audio.ativar()) {
      this.maquina.apu.taxa = this.audio.taxa;
      this.maquina.amostrasPorQuadro = Math.round(this.audio.taxa / TEMPO.QUADROS_POR_SEGUNDO);
    } else this.mostrarErros(`<span class="erro">Não foi possível ativar o som: ${escHtml(this.audio.erro)}</span>`);
    const on = this.audio.ativo && this.audio.ctx.state === 'running';
    $('#bt-som').textContent = on ? '🔊 Som' : '🔇 Som';
    $('#bt-som').classList.toggle('ativo', on);
    $('#bt-som').setAttribute('aria-pressed', String(on));
  }

  // ------------------------------------------------------------ saída
  redesenharTela() {
    const m = this.maquina;
    if (!this.rodando) m.ppu.renderFrame();
    this.video.mostrar(m.ppu.frame);
  }
  escreverConsole(t) {
    if (!t) return;
    const c = $('#console');
    c.textContent = (c.textContent + t).slice(-20000);
    c.scrollTop = c.scrollHeight;
  }
  verificarAvisos() {
    const m = this.maquina;
    if (m.avisos.length && m.avisos.length !== this.nAvisos) {
      this.nAvisos = m.avisos.length;
      $('#avisos').innerHTML = m.avisos.map(a => `<span class="aviso">⚠ ${escHtml(a)}</span>`).join('\n');
    } else if (!m.avisos.length && this.nAvisos) { this.nAvisos = 0; $('#avisos').textContent = ''; }
  }
  atualizarEstado(txt) {
    const m = this.maquina;
    $('#estado').innerHTML = `<b>${escHtml(txt)}</b> · quadro ${m.quadro} · PC $${hex(m.cpu.PC, 4)}`;
  }
  atualizarPaineis() {
    const p = this.paineis[this.abaAtiva];
    if (p) p.atualizar(this.maquina, this.programa && this.programa.symbols);
    if (this.abaAtiva === 'asmgerado') this.destacarAsm();
  }
  destacarAsm() { /* o Assembly gerado é estático; a linha atual aparece no editor */ }
}

function confirmarDescarte() { return true; }   // autosave guarda o código atual por modo

// ------------------------------------------------- diálogo de configuração das teclas
const ORDEM_BOTOES = ['UP', 'DOWN', 'LEFT', 'RIGHT', 'A', 'B', 'START', 'SELECT'];
const ROTULO_BOTAO = { UP: '▲ Cima', DOWN: '▼ Baixo', LEFT: '◀ Esquerda', RIGHT: '▶ Direita', A: 'A', B: 'B', START: 'START', SELECT: 'SELECT' };
/** Nome legível de um KeyboardEvent.code ('KeyX' → 'X', 'ArrowUp' → '↑'). */
function nomeTecla(codigo) {
  const setas = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espaço', ShiftLeft: 'Shift esq.', ShiftRight: 'Shift dir.' };
  return setas[codigo] || codigo.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ');
}
/** Liga o botão "⌨ Teclas" ao <dialog> que permite trocar o mapa do teclado. */
function ligarDialogoTeclas(controles) {
  const dlg = $('#dlg-teclas'), lista = $('#lista-teclas');
  if (!dlg || !lista) return;
  let esperando = null;           // botão do console aguardando uma tecla nova
  const desenhar = () => {
    lista.innerHTML = ORDEM_BOTOES.map((b) => `<tr><th>${ROTULO_BOTAO[b]}</th>
      <td>${controles.teclasDe(b).map((k) => `<kbd>${escHtml(nomeTecla(k))}</kbd>`).join(' ') || '<em>nenhuma</em>'}</td>
      <td><button data-trocar="${b}">${esperando === b ? 'Aperte uma tecla…' : 'Trocar'}</button></td></tr>`).join('');
  };
  $('#bt-teclas').onclick = () => { esperando = null; desenhar(); dlg.showModal(); };
  $('#bt-teclas-fechar').onclick = () => dlg.close();
  $('#bt-teclas-padrao').onclick = () => { controles.restaurarPadrao(); esperando = null; desenhar(); };
  lista.addEventListener('click', (e) => { const bt = e.target.closest('[data-trocar]'); if (bt) { esperando = bt.dataset.trocar; desenhar(); } });
  dlg.addEventListener('keydown', (e) => {
    if (!esperando) return;
    e.preventDefault(); e.stopPropagation();
    if (e.code !== 'Escape') controles.definirTecla(esperando, e.code);
    esperando = null; desenhar();
  });
  dlg.addEventListener('cancel', (e) => { if (esperando) { e.preventDefault(); esperando = null; desenhar(); } });
}

// ---------------------------------------------------------------- partida
window.addEventListener('DOMContentLoaded', () => {
  ligarAcessibilidade();
  if (!$('#editor')) return;                    // página sem IDE (documentação, capa)
  try { window.ide = new IDE(); } catch (e) {
    console.error(e);
    document.body.insertAdjacentHTML('afterbegin', `<p class="saida"><span class="erro">Falha ao iniciar a IDE: ${escHtml(e.message)}</span></p>`);
  }
});
