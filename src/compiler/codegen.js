// =============================================================================
// Wakatta C — Gerador de código (AST anotada → Wakatta Assembly)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Etapa 4 do pipeline. Convenções (documentadas em docs/15-wakatta-c):
//  • valor de expressão em A (byte baixo) e X (byte alto); char tem X = 0;
//  • temporários empilhados na pilha de hardware (PHX, PHA);
//  • argumentos empilhados da direita para a esquerda, 2 bytes cada;
//    quem chama remove os argumentos depois do JSR;
//  • variáveis locais e parâmetros acessados pelo modo relativo à pilha (n,S);
//  • retorno em A/X; Y e a página zero $00–$1F são temporários do runtime;
//  • campos de struct: endereço da struct + deslocamento do campo; quando a
//    struct é global (ou local) o endereço é fixo e o acesso é direto;
//  • switch: cadeia de comparações seguida de saltos para os rótulos case.
// =============================================================================
import { ErroC } from './lexer.js';
import { tamanho, ehInteiro, nomeTipo } from './parser.js';
import { decai } from './sema.js';

const h4 = (v) => '$' + (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
const lo = (v) => '#$' + (v & 0xFF).toString(16).toUpperCase().padStart(2, '0');
const hi = (v) => '#$' + ((v >> 8) & 0xFF).toString(16).toUpperCase().padStart(2, '0');
const eh8 = (t) => t.k === 'char';
const RAM_INICIO = 0x0300, RAM_FIM = 0x5FFF;

export function gerarCodigo(sem, opcoes = {}) {
  const linhas = [];
  const usados = new Set();        // ajudantes do runtime utilizados
  let nRot = 0, profundidade = 0, fn = null, rotRet = '';
  const lacos = [];                // {cont, fim}
  const erro = (msg, tok) => { throw new ErroC(msg, tok); };
  const emit = (s) => linhas.push('        ' + s);
  const rotulo = (r) => linhas.push(r + ':');
  const novo = (p = 'L') => `${p}${nRot++}`;
  const comentario = (s) => linhas.push('; ' + s);

  // ------------------------------------------------------------ pilha / variáveis
  const offLocal = (s) => profundidade + 1 + s.off;
  const offParam = (s) => profundidade + 1 + fn.locais + 2 + s.off;
  const offDe = (s) => s.cls === 'local' ? offLocal(s) : offParam(s);
  function empilhar() { emit('PHX'); emit('PHA'); profundidade += 2; }
  function descartar(n) {
    // remove n bytes da pilha preservando A e X
    if (n <= 0) return;
    if (n <= 4) for (let i = 0; i < n; i++) emit('PLY');
    else { emit('STA __t0'); emit('STX __t1'); emit('TSX'); emit('TXA'); emit('CLC'); emit(`ADC #${n}`); emit('TAX'); emit('TXS'); emit('LDA __t0'); emit('LDX __t1'); }
  }
  function carregarConst(v) { emit(`LDA ${lo(v)}`); emit(`LDX ${hi(v)}`); }

  function carregarVar(s, t) {
    if (s.cls === 'global') {
      if (t.k === 'array') { emit(`LDA #<${s.label}`); emit(`LDX #>${s.label}`); return; }
      emit(`LDA ${s.label}`);
      if (eh8(t)) emit('LDX #0'); else emit(`LDX ${s.label}+1`);
      return;
    }
    const o = offDe(s);
    if (eh8(t)) { emit(`LDA ${o},S`); emit('LDX #0'); }
    else { emit(`LDA ${o + 1},S`); emit('TAX'); emit(`LDA ${o},S`); }
  }
  /** Grava A/X na variável; ao final A/X contém o valor gravado. */
  function armazenarVar(s, t) {
    if (s.cls === 'global') {
      emit(`STA ${s.label}`);
      if (eh8(t)) emit('LDX #0'); else emit(`STX ${s.label}+1`);
      return;
    }
    const o = offDe(s);
    emit(`STA ${o},S`);
    if (eh8(t)) emit('LDX #0');
    else { emit('TAY'); emit('TXA'); emit(`STA ${o + 1},S`); emit('TAX'); emit('TYA'); }
  }
  function enderecoVar(s) {
    if (s.cls === 'global') { emit(`LDA #<${s.label}`); emit(`LDX #>${s.label}`); return; }
    emit('TSX'); emit('TXA'); emit('CLC'); emit(`ADC #${offDe(s)}`); emit('LDX #$01');
  }

  // ------------------------------------------------------------ acesso indireto
  /** Endereço em A/X (+ deslocamento k no registrador Y) → valor em A/X. */
  function carregarIndireto(t, k = 0) {
    emit('STA __ptr'); emit('STX __ptr+1');
    if (eh8(t)) { emit(`LDY #${k}`); emit('LDA (__ptr),Y'); emit('LDX #0'); }
    else { emit(`LDY #${k + 1}`); emit('LDA (__ptr),Y'); emit('TAX'); emit('DEY'); emit('LDA (__ptr),Y'); }
  }
  /** Endereço no topo da pilha (2 bytes, + deslocamento k), valor em A/X → grava e mantém o valor em A/X. */
  function gravarIndiretoPilha(t, k = 0) {
    emit('STA __t2'); emit('STX __t3');
    emit('PLA'); emit('STA __ptr'); emit('PLA'); emit('STA __ptr+1'); profundidade -= 2;
    emit(`LDY #${k}`); emit('LDA __t2'); emit('STA (__ptr),Y');
    if (eh8(t)) emit('LDX #0');
    else { emit('INY'); emit('LDA __t3'); emit('STA (__ptr),Y'); emit('LDA __t2'); emit('LDX __t3'); }
  }
  /** A/X ← A/X + k (constante). */
  function somarConst(k) {
    if (k) { emit('CLC'); emit(`ADC ${lo(k)}`); emit('TAY'); emit('TXA'); emit(`ADC ${hi(k)}`); emit('TAX'); emit('TYA'); }
  }

  // ------------------------------------------------------------ endereços conhecidos na compilação
  /**
   * Localiza um l-value cujo endereço não depende de cálculo em tempo de execução:
   *  {fixo: 'rótulo+k'}  — global, campo de global, elemento de índice constante;
   *  {sim, k}            — variável local na pilha (acesso n,S), inclusive campos.
   * Retorna null quando é preciso calcular o endereço.
   */
  function localizar(e) {
    if (e.n === 'id') {
      if (e.sim.cls === 'global') return { label: e.sim.label, k: 0 };
      if (e.sim.cls === 'local') return { sim: e.sim, k: 0 };
      return null;
    }
    if (e.n === 'campo' && !e.seta) { const r = localizar(e.a); return r && { ...r, k: r.k + e.off }; }
    if (e.n === 'idx' && e.a.t.k === 'array' && e.i.const !== undefined) {
      const r = localizar(e.a); return r && { ...r, k: r.k + (e.i.const << 16 >> 16) * e.escala };
    }
    return null;
  }
  const textoFixo = (r, d = 0) => r.k + d ? `${r.label}+${r.k + d}` : r.label;
  function carregarDe(r, t) {
    if (r.label) {
      emit(`LDA ${textoFixo(r)}`);
      if (eh8(t)) emit('LDX #0'); else emit(`LDX ${textoFixo(r, 1)}`);
      return;
    }
    const o = offDe(r.sim) + r.k;
    if (eh8(t)) { emit(`LDA ${o},S`); emit('LDX #0'); }
    else { emit(`LDA ${o + 1},S`); emit('TAX'); emit(`LDA ${o},S`); }
  }
  function armazenarEm(r, t) {
    if (r.label) {
      emit(`STA ${textoFixo(r)}`);
      if (eh8(t)) emit('LDX #0'); else emit(`STX ${textoFixo(r, 1)}`);
      return;
    }
    const o = offDe(r.sim) + r.k;
    emit(`STA ${o},S`);
    if (eh8(t)) emit('LDX #0');
    else { emit('TAY'); emit('TXA'); emit(`STA ${o + 1},S`); emit('TAX'); emit('TYA'); }
  }
  /**
   * Gera o endereço "base" de um l-value em A/X e devolve um deslocamento k
   * a somar depois (usado no modo (__ptr),Y: p->x lê com LDY #deslocamento).
   */
  function genEnderecoBase(e, tam) {
    if (e.n === 'campo') {
      let k;
      if (e.seta) { gen(e.a); k = e.off; }
      else k = genEnderecoBase(e.a, tam) + e.off;
      if (k + tam - 1 <= 255) return k;
      somarConst(k); return 0;
    }
    genEndereco(e); return 0;
  }

  /** Vetor global pequeno indexado: acesso rápido com o modo absoluto,Y. */
  function vetorRapido(e) {
    // e: nó idx com base id de vetor global, sem precisar de mais de 256 bytes
    if (e.n !== 'idx' || e.a.n !== 'id' || e.a.sim.cls !== 'global' || e.a.t.k !== 'array') return null;
    const s = e.a.sim, esc = tamanho(e.a.t.of);
    if (esc > 2 || !ehInteiro(e.t)) return null;
    if (e.i.const !== undefined) return { s, esc, k: (e.i.const << 16 >> 16) * esc };
    if (e.a.t.n * esc > 256) return null;
    return { s, esc, i: e.i };
  }

  // ------------------------------------------------------------ expressões
  /** Gera e e deixa o valor em A/X. */
  function gen(e) {
    if (e.const !== undefined && e.n !== 'str') { carregarConst(e.const); return; }
    // vetor dentro de vetor (m[i]) ou de struct (s.nome): o "valor" é o endereço
    if (e.t && e.t.k === 'array' && (e.n === 'idx' || e.n === 'campo')) { genEndereco(e); return; }
    switch (e.n) {
      case 'str': emit(`LDA #<${e.label}`); emit(`LDX #>${e.label}`); return;
      case 'id': carregarVar(e.sim, e.t); return;
      case 'un': return genUnaria(e);
      case 'bin': return genBinaria(e);
      case 'atr': return genAtribuicao(e);
      case 'cond': {
        const lb = novo(), lf = novo();
        genCond(e.c, lb, false);
        gen(e.a); converter(e.a.t, e.t);
        emit(`JMP ${lf}`); rotulo(lb);
        gen(e.b); converter(e.b.t, e.t);
        rotulo(lf); return;
      }
      case 'chamada': return genChamada(e);
      case 'idx': {
        const r = vetorRapido(e);
        if (r) {
          if (r.k !== undefined) {
            emit(`LDA ${r.s.label}+${r.k}`);
            if (r.esc === 1) emit('LDX #0'); else emit(`LDX ${r.s.label}+${r.k + 1}`);
            return;
          }
          gen(r.i);
          if (r.esc === 2) emit('ASL A');
          emit('TAY');
          if (r.esc === 1) { emit(`LDA ${r.s.label},Y`); emit('LDX #0'); }
          else { emit(`LDX ${r.s.label}+1,Y`); emit(`LDA ${r.s.label},Y`); }
          return;
        }
        const loc = localizar(e);
        if (loc) { carregarDe(loc, e.t); return; }
        genEnderecoIdx(e);
        carregarIndireto(e.t);
        return;
      }
      case 'campo': {
        const loc = localizar(e);
        if (loc) { carregarDe(loc, e.t); return; }
        const k = genEnderecoBase(e, tamanho(e.t));
        carregarIndireto(e.t, k);
        return;
      }
      case 'pre': case 'pos': return genIncDec(e, false);
      case 'cast': gen(e.e); converter(e.e.t, e.t); return;
      case 'sizeof': case 'sizeofe': carregarConst(e.const); return;
    }
    erro(`Expressão não suportada pelo gerador (${e.n}).`, e.tok);
  }
  function converter(de, para) {
    if (para.k === 'char' && !eh8(de)) emit('LDX #0');
  }

  function genEnderecoIdx(e) {
    // endereço de a[i] = a + i*escala
    gen(e.a);
    if (e.i.const !== undefined) {
      const k = (e.i.const << 16 >> 16) * e.escala;
      if (k) { emit('CLC'); emit(`ADC ${lo(k)}`); emit('TAY'); emit('TXA'); emit(`ADC ${hi(k)}`); emit('TAX'); emit('TYA'); }
      return;
    }
    empilhar();
    gen(e.i);
    escalar(e.escala);
    emit('STA __t0'); emit('STX __t1');
    emit('PLA'); emit('CLC'); emit('ADC __t0'); emit('TAY'); emit('PLA'); emit('ADC __t1'); emit('TAX'); emit('TYA');
    profundidade -= 2;
  }
  function escalar(n) {
    if (n === 1) return;
    if (n === 2) { emit('STX __t1'); emit('ASL A'); emit('ROL __t1'); emit('LDX __t1'); return; }
    empilhar(); carregarConst(n); chamarAjudante('__mul16');
  }

  /** Endereço de um l-value em A/X. */
  function genEndereco(e) {
    if (e.n === 'id') return enderecoVar(e.sim);
    if (e.n === 'un' && e.op === '*') return gen(e.e);
    if (e.n === 'idx') return genEnderecoIdx(e);
    if (e.n === 'campo') {
      const r = localizar(e);
      if (r && r.label) { emit(`LDA #<(${textoFixo(r)})`); emit(`LDX #>(${textoFixo(r)})`); return; }
      if (e.seta) { gen(e.a); somarConst(e.off); return; }
      genEndereco(e.a); somarConst(e.off); return;
    }
    erro('Expressão não tem endereço.', e.tok);
  }

  function genUnaria(e) {
    switch (e.op) {
      case '*': {
        if (e.e.const !== undefined) {             // acesso direto a endereço fixo (registradores de E/S)
          emit(`LDA ${h4(e.e.const)}`);
          if (eh8(e.t)) emit('LDX #0'); else emit(`LDX ${h4(e.e.const + 1)}`);
          return;
        }
        gen(e.e); carregarIndireto(e.t); return;
      }
      case '&':
        if (e.addrLabel) { emit(`LDA #<${e.addrLabel}`); emit(`LDX #>${e.addrLabel}`); return; }
        return genEndereco(e.e);
      case '-':
        gen(e.e);
        emit('EOR #$FF'); emit('CLC'); emit('ADC #1'); emit('TAY'); emit('TXA'); emit('EOR #$FF'); emit('ADC #0'); emit('TAX'); emit('TYA');
        return;
      case '~': gen(e.e); emit('EOR #$FF'); emit('TAY'); emit('TXA'); emit('EOR #$FF'); emit('TAX'); emit('TYA'); return;
      case '+': gen(e.e); return;
      case '!': return genBooleano(e);
    }
  }

  function genBooleano(e) {
    const lf = novo(), le = novo();
    genCond(e, lf, false);
    emit('LDA #1'); emit(`BRA ${le}`);
    rotulo(lf); emit('LDA #0');
    rotulo(le); emit('LDX #0');
  }

  const genEsq = (x) => (x.n === '__ax' ? undefined : gen(x));
  const ARIT = { '+': ['CLC', 'ADC'], '-': ['SEC', 'SBC'], '&': [null, 'AND'], '|': [null, 'ORA'], '^': [null, 'EOR'] };

  function genBinaria(e) {
    const op = e.op;
    if (['==', '!=', '<', '>', '<=', '>=', '&&', '||'].includes(op)) return genBooleano(e);
    let b = e.b;
    if (ARIT[op]) {
      const [prep, ins] = ARIT[op];
      if (b.const !== undefined) {
        const k = e.escala ? (b.const << 16 >> 16) * e.escala : b.const;
        genEsq(e.a);
        if (prep) emit(prep);
        emit(`${ins} ${lo(k)}`); emit('TAY'); emit('TXA'); emit(`${ins} ${hi(k)}`); emit('TAX'); emit('TYA');
        if (eh8(e.a.t) && eh8(b.t) && ['&', '|', '^'].includes(op)) emit('LDX #0');
        return;
      }
      genEsq(e.a); empilhar(); gen(b);
      if (e.escala) escalar(e.escala);
      emit('STA __t0'); emit('STX __t1');
      emit('PLA'); if (prep) emit(prep); emit(`${ins} __t0`); emit('TAY'); emit('PLA'); emit(`${ins} __t1`); emit('TAX'); emit('TYA');
      profundidade -= 2;
      if (e.difPtr > 1) {
        // (p − q) / tamanho do elemento
        if ((e.difPtr & (e.difPtr - 1)) === 0) {
          for (let n = e.difPtr; n > 1; n >>= 1) { emit('TAY'); emit('TXA'); emit('CMP #$80'); emit('ROR A'); emit('TAX'); emit('TYA'); emit('ROR A'); }
        } else { empilhar(); carregarConst(e.difPtr); chamarAjudante('__divs16'); }
      }
      return;
    }
    if ((op === '<<' || op === '>>') && b.const !== undefined) {
      const k = b.const;
      genEsq(e.a);
      if (k >= 16) { carregarConst(0); return; }
      if (op === '<<') {
        if (k >= 8) { emit('TAX'); emit('LDA #0'); for (let i = 8; i < k; i++) { emit('STX __t1'); emit('ASL __t1'); emit('LDX __t1'); } return; }
        emit('STX __t1'); for (let i = 0; i < k; i++) { emit('ASL A'); emit('ROL __t1'); } emit('LDX __t1'); return;
      }
      emit('STX __t1');
      for (let i = 0; i < k; i++) {
        if (e.t.uns || eh8(e.a.t)) emit('LSR __t1');
        else { emit('LDY __t1'); emit('CPY #$80'); emit('ROR __t1'); }
        emit('ROR A');
      }
      emit('LDX __t1'); return;
    }
    if (op === '*' && b.const === undefined && e.a.const !== undefined) { const t = e.a; e = { ...e, a: b }; b = t; }   // k * x → x * k
    if (op === '*' && b.const !== undefined && [2, 4, 8, 16].includes(b.const & 0xFFFF)) {
      genEsq(e.a); emit('STX __t1');
      for (let i = 1; i < (b.const & 0xFFFF); i <<= 1) { emit('ASL A'); emit('ROL __t1'); }
      emit('LDX __t1'); return;
    }
    if (op === '*' && b.const !== undefined && contarBits(b.const & 0xFFFF) <= 4) {
      // multiplicação por constante com poucos bits 1: "desloca e soma" sem laço
      // (ex.: x * 10 = x*8 + x*2), bem mais rápida que a rotina geral __mul16
      const k = b.const & 0xFFFF;
      genEsq(e.a);
      if (k === 0) { carregarConst(0); return; }
      if (k === 1) return;
      emit('STA __t2'); emit('STX __t3'); emit('LDA #0'); emit('STA __t4'); emit('STA __t5');
      const alto = 31 - Math.clz32(k);
      for (let i = 0; i <= alto; i++) {
        if (k & (1 << i)) { emit('CLC'); emit('LDA __t4'); emit('ADC __t2'); emit('STA __t4'); emit('LDA __t5'); emit('ADC __t3'); emit('STA __t5'); }
        if (i < alto) { emit('ASL __t2'); emit('ROL __t3'); }
      }
      emit('LDA __t4'); emit('LDX __t5'); return;
    }
    if ((op === '/' || op === '%') && e.t.uns && b.const !== undefined && [2, 4, 8, 16, 32, 64, 128, 256].includes(b.const)) {
      genEsq(e.a);
      if (op === '%') { const m = b.const - 1; emit(`AND ${lo(m)}`); emit('TAY'); emit('TXA'); emit(`AND ${hi(m)}`); emit('TAX'); emit('TYA'); return; }
      emit('STX __t1'); for (let i = 1; i < b.const; i <<= 1) { emit('LSR __t1'); emit('ROR A'); } emit('LDX __t1'); return;
    }
    // caso geral com ajudante do runtime: esquerdo na pilha, direito em A/X
    const ajud = {
      '*': '__mul16', '/': e.t.uns ? '__divu16' : '__divs16', '%': e.t.uns ? '__modu16' : '__mods16',
      '<<': '__shl16', '>>': (e.t.uns || eh8(e.a.t)) ? '__shr16u' : '__shr16s',
    }[op];
    if (!ajud) erro(`Operador ${op} não suportado.`, e.tok);
    genEsq(e.a); empilhar(); gen(b);
    chamarAjudante(ajud);
  }
  function contarBits(v) { let n = 0; while (v) { n += v & 1; v >>>= 1; } return n; }
  function chamarAjudante(nome) {
    usados.add(nome);
    emit(`JSR ${nome}`);
    descartar(2); profundidade -= 2;
  }

  // ------------------------------------------------------------ condições
  /**
   * Gera desvio para "alvo" quando a condição tiver o valor "quando" (true/false).
   * Usa as flags diretamente sempre que possível (comparações de 8 bits, constantes).
   */
  function genCond(e, alvo, quando) {
    if (e.const !== undefined) { if (!!e.const === quando) emit(`JMP ${alvo}`); return; }
    if (e.n === 'un' && e.op === '!') return genCond(e.e, alvo, !quando);
    if (e.n === 'bin' && (e.op === '&&' || e.op === '||')) {
      const curto = (e.op === '&&') ? !quando : quando;   // desvio de curto-circuito vai direto ao alvo?
      if (curto) { genCond(e.a, alvo, quando); genCond(e.b, alvo, quando); }
      else { const ls = novo(); genCond(e.a, ls, !quando); genCond(e.b, alvo, quando); rotulo(ls); }
      return;
    }
    if (e.n === 'bin' && ['==', '!=', '<', '>', '<=', '>='].includes(e.op)) {
      const f = genComparacao(e);
      return saltarSe(quando ? f : negar(f), alvo);
    }
    gen(e);
    emit('STX __t0'); emit('ORA __t0');
    saltarSe(quando ? '!Z' : 'Z', alvo);
  }
  const NEG = { 'Z': '!Z', '!Z': 'Z', 'C': '!C', '!C': 'C', 'N': '!N', '!N': 'N', 'C&!Z': '!C|Z', '!C|Z': 'C&!Z' };
  const negar = (f) => NEG[f];
  function saltarSe(f, alvo) {
    const s = novo();
    switch (f) {
      case 'Z': emit(`BNE ${s}`); break;
      case '!Z': emit(`BEQ ${s}`); break;
      case 'C': emit(`BCC ${s}`); break;
      case '!C': emit(`BCS ${s}`); break;
      case 'N': emit(`BPL ${s}`); break;
      case '!N': emit(`BMI ${s}`); break;
      case 'C&!Z': emit(`BCC ${s}`); emit(`BEQ ${s}`); break;
      case '!C|Z': { const j = novo(); emit(`BCC ${j}`); emit(`BNE ${s}`); rotulo(j); break; }
    }
    emit(`JMP ${alvo}`);
    rotulo(s);
  }
  /** Operando simples de 8 bits para CMP direto: retorna texto do operando ou null. */
  function operando8(e) {
    if (e.const !== undefined) return (e.const >= 0 && e.const <= 255) ? lo(e.const) : null;
    if (e.n === 'id' && eh8(e.t)) return e.sim.cls === 'global' ? e.sim.label : null;
    return null;
  }
  /** Gera a comparação e retorna a condição de flags que indica VERDADEIRO. */
  function genComparacao(e) {
    const op = e.op, a = e.a, b = e.b;
    const ta = decai(a.t), tb = decai(b.t);
    // 8 bits sem sinal contra operando simples
    if (eh8(ta) && (eh8(tb) || (b.const !== undefined && b.const <= 255))) {
      const ob = operando8(b);
      if (ob) {
        gen(a); emit(`CMP ${ob}`);
        return { '==': 'Z', '!=': '!Z', '<': '!C', '>=': 'C', '>': 'C&!Z', '<=': '!C|Z' }[op];
      }
      if (b.n === 'id' && eh8(tb) && b.sim.cls !== 'global') {
        gen(a); emit(`CMP ${offDe(b.sim)},S`);
        return { '==': 'Z', '!=': '!Z', '<': '!C', '>=': 'C', '>': 'C&!Z', '<=': '!C|Z' }[op];
      }
    }
    // 16 bits contra constante
    if (b.const !== undefined) {
      let k = b.const;
      gen(a);
      if (op === '==' || op === '!=') {
        const s = novo();
        emit(`CMP ${lo(k)}`); emit(`BNE ${s}`); emit(`CPX ${hi(k)}`); rotulo(s);
        return op === '==' ? 'Z' : '!Z';
      }
      let opr = op;
      const ks = e.uns ? k : (k << 16 >> 16);
      if (op === '>' || op === '<=') {              // a > k ≡ !(a < k+1)
        if ((e.uns && k === 0xFFFF) || (!e.uns && ks === 32767)) { emit('CLC'); return op === '>' ? 'C' : '!C'; }
        k = (k + 1) & 0xFFFF; opr = op === '>' ? '>=' : '<';
      }
      emit(`CMP ${lo(k)}`); emit('TXA'); emit(`SBC ${hi(k)}`);
      if (e.uns) return opr === '<' ? '!C' : 'C';
      const s = novo(); emit(`BVC ${s}`); emit('EOR #$80'); rotulo(s);
      return opr === '<' ? 'N' : '!N';
    }
    // caso geral 16 bits
    if (op === '==' || op === '!=') {
      gen(a); empilhar(); gen(b);
      emit('STA __t0'); emit('STX __t1');
      emit('PLA'); emit('EOR __t0'); emit('STA __t0'); emit('PLA'); emit('EOR __t1'); emit('ORA __t0');
      profundidade -= 2;
      return op === '==' ? 'Z' : '!Z';
    }
    // a<b, a>=b: calcula a−b ; a>b, a<=b: calcula b−a
    const [p, q] = (op === '<' || op === '>=') ? [a, b] : [b, a];
    gen(p); empilhar(); gen(q);
    emit('STA __t0'); emit('STX __t1');
    emit('PLA'); emit('CMP __t0'); emit('PLA'); emit('SBC __t1');
    profundidade -= 2;
    const menor = (op === '<' || op === '>');       // p < q ?
    if (e.uns) return menor ? '!C' : 'C';
    const s = novo(); emit(`BVC ${s}`); emit('EOR #$80'); rotulo(s);
    return menor ? 'N' : '!N';
  }

  // ------------------------------------------------------------ atribuição
  function genAtribuicao(e) {
    let rhs = e.b;
    if (e.copia) return genCopiaStruct(e);
    if (e.op !== '=') {
      const op = e.op.slice(0, -1);
      const loc = e.a.n === 'id' ? null : localizar(e.a);
      if (e.a.n === 'id' || loc) {
        rhs = { n: 'bin', op, a: e.a, b: e.b, t: decai(e.a.t), tok: e.tok };
        if (e.a.t.k === 'ptr') rhs.escala = tamanho(e.a.t.to);
        rhs.uns = e.a.t.uns;
        gen(rhs);
        if (loc) armazenarEm(loc, e.a.t); else armazenarVar(e.a.sim, e.a.t);
        return;
      }
      // alvo indireto: calcula o endereço uma única vez
      const k = genEnderecoBase(e.a, tamanho(e.a.t)); empilhar();
      emit('LDA 1,S'); emit('STA __ptr'); emit('LDA 2,S'); emit('STA __ptr+1');
      if (eh8(e.a.t)) { emit(`LDY #${k}`); emit('LDA (__ptr),Y'); emit('LDX #0'); }
      else { emit(`LDY #${k + 1}`); emit('LDA (__ptr),Y'); emit('TAX'); emit('DEY'); emit('LDA (__ptr),Y'); }
      const tmp = { n: '__pilha', t: e.a.t };
      const bin = { n: 'bin', op, a: tmp, b: e.b, t: decai(e.a.t), uns: e.a.t.uns, tok: e.tok };
      if (e.a.t.k === 'ptr') bin.escala = tamanho(e.a.t.to);
      genBinariaComEsquerdoEmAX(bin);
      gravarIndiretoPilha(e.a.t, k);
      return;
    }
    const a = e.a;
    if (a.n === 'id') { gen(rhs); converter(rhs.t, a.t); armazenarVar(a.sim, a.t); return; }
    const loc = localizar(a);
    if (loc) { gen(rhs); converter(rhs.t, a.t); armazenarEm(loc, a.t); return; }
    if (a.n === 'un' && a.op === '*' && a.e.const !== undefined) {
      gen(rhs);
      emit(`STA ${h4(a.e.const)}`);
      if (eh8(a.t)) emit('LDX #0'); else emit(`STX ${h4(a.e.const + 1)}`);
      return;
    }
    const r = vetorRapido(a);
    if (r) {
      if (r.k !== undefined) {
        gen(rhs);
        emit(`STA ${r.s.label}+${r.k}`);
        if (r.esc === 1) emit('LDX #0'); else emit(`STX ${r.s.label}+${r.k + 1}`);
        return;
      }
      gen(r.i); emit('PHA'); profundidade += 1;
      gen(rhs);
      emit('STA __t0'); emit('STX __t1');
      emit('PLA'); profundidade -= 1;
      if (r.esc === 2) emit('ASL A');
      emit('TAY'); emit('LDA __t0'); emit(`STA ${r.s.label},Y`);
      if (r.esc === 1) emit('LDX #0');
      else { emit('LDA __t1'); emit(`STA ${r.s.label}+1,Y`); emit('TAX'); emit('LDA __t0'); }
      return;
    }
    const k = genEnderecoBase(a, tamanho(a.t)); empilhar();
    gen(rhs);
    gravarIndiretoPilha(a.t, k);
  }
  /** a = b com structs: copia tamanho(a) bytes com a rotina __copiar do runtime. */
  function genCopiaStruct(e) {
    comentario(`cópia de ${nomeTipo(e.t)} (${e.copia} bytes)`);
    genEndereco(e.a); empilhar();
    genEndereco(e.b); emit('STA __ptr'); emit('STX __ptr+1');
    emit('PLA'); emit('STA __ptr2'); emit('PLA'); emit('STA __ptr2+1'); profundidade -= 2;
    emit(`LDA ${lo(e.copia)}`); emit('STA __t0'); emit(`LDA ${hi(e.copia)}`); emit('STA __t1');
    emit('JSR __copiar');
  }
  /** Operação binária cujo operando esquerdo já está em A/X. */
  function genBinariaComEsquerdoEmAX(bin) {
    // o nó '__ax' indica "operando esquerdo já está em A/X" (ver genEsq)
    genBinaria({ ...bin, a: { n: '__ax', t: bin.a.t } });
  }

  // ------------------------------------------------------------ ++ e --
  function genIncDec(e, descartarValor) {
    const alvo = e.e, t = alvo.t, passo = t.k === 'ptr' ? tamanho(t.to) : 1;
    const inc = e.op === '++';
    const fixo = passo === 1 ? localizar(alvo) : null;
    if (fixo && fixo.label) {
      const L = textoFixo(fixo);
      if (!descartarValor && e.n === 'pos') carregarDe(fixo, t);
      if (eh8(t)) emit(`${inc ? 'INC' : 'DEC'} ${L}`);
      else if (inc) { const s = novo(); emit(`INC ${L}`); emit(`BNE ${s}`); emit(`INC ${L}+1`); rotulo(s); }
      else { const s = novo(); emit(`LDY ${L}`); emit(`BNE ${s}`); emit(`DEC ${L}+1`); rotulo(s); emit(`DEC ${L}`); }
      if (!descartarValor && e.n === 'pre') carregarDe(fixo, t);
      return;
    }
    // caso geral: x = x ± passo ; pós-fixo devolve o valor antigo
    const num = { n: 'num', v: 1, t: { k: 'int' }, const: 1, tok: e.tok };
    const atr = { n: 'atr', op: inc ? '+=' : '-=', a: alvo, b: num, t, tok: e.tok };
    genAtribuicao(atr);
    if (e.n === 'pos' && !descartarValor) {
      const k = inc ? -passo : passo;
      emit('CLC'); emit(`ADC ${lo(k)}`); emit('TAY'); emit('TXA'); emit(`ADC ${hi(k)}`); emit('TAX'); emit('TYA');
      if (eh8(t)) emit('LDX #0');
    }
  }

  // ------------------------------------------------------------ chamadas
  function genChamada(e) {
    for (let i = e.args.length - 1; i >= 0; i--) { gen(e.args[i]); empilhar(); }
    emit(`JSR ${e.sim.label}`);
    const n = 2 * e.args.length;
    descartar(n); profundidade -= n;
  }

  /** Gera expressão cujo valor será descartado (permite atalhos). */
  function genDescartar(e) {
    if (e.n === 'pre' || e.n === 'pos') return genIncDec(e, true);
    gen(e);
  }

  // ------------------------------------------------------------ comandos
  function linhaC(tok) {
    if (tok && tok.arq === 'programa.c') emit(`.LINE ${tok.linha}`);
    else emit('.LINE 0');
  }
  function comando(c) {
    switch (c.n) {
      case 'bloco': for (const x of c.corpo) comando(x); return;
      case 'vazio': return;
      case 'decl':
        for (const d of c.decls) {
          if (!d.init || d.estaticoInit) continue;
          linhaC(d.tok);
          comentario(`${d.nome} = …`);
          gen(d.init); converter(d.init.t, d.tipo); armazenarVar(d.sim, d.tipo);
        }
        return;
      case 'expr': linhaC(c.tok); genDescartar(c.e); return;
      case 'if': {
        linhaC(c.tok);
        const lelse = novo(), lfim = novo();
        genCond(c.c, lelse, false);
        comando(c.entao);
        if (c.senao) { emit(`JMP ${lfim}`); rotulo(lelse); comando(c.senao); rotulo(lfim); }
        else rotulo(lelse);
        return;
      }
      case 'while': {
        const ltopo = novo(), lfim = novo();
        rotulo(ltopo); linhaC(c.tok);
        genCond(c.c, lfim, false);
        lacos.push({ cont: ltopo, fim: lfim }); comando(c.corpo); lacos.pop();
        emit(`JMP ${ltopo}`); rotulo(lfim);
        return;
      }
      case 'do': {
        const ltopo = novo(), lcont = novo(), lfim = novo();
        rotulo(ltopo);
        lacos.push({ cont: lcont, fim: lfim }); comando(c.corpo); lacos.pop();
        rotulo(lcont); linhaC(c.tok);
        genCond(c.c, ltopo, true);
        rotulo(lfim);
        return;
      }
      case 'for': {
        const ltopo = novo(), lcont = novo(), lfim = novo();
        if (c.ini) comando(c.ini);
        rotulo(ltopo); linhaC(c.tok);
        if (c.c) genCond(c.c, lfim, false);
        lacos.push({ cont: lcont, fim: lfim }); comando(c.corpo); lacos.pop();
        rotulo(lcont);
        if (c.passo) { linhaC(c.tok); genDescartar(c.passo); }
        emit(`JMP ${ltopo}`); rotulo(lfim);
        return;
      }
      case 'return':
        linhaC(c.tok);
        if (c.e) { gen(c.e); converter(c.e.t, fn.sim.t.ret); }
        emit(`JMP ${rotRet}`);
        return;
      case 'switch': {
        linhaC(c.tok);
        const lfim = novo();
        const t8 = eh8(decai(c.c.t));
        comentario(`switch: ${c.casos.length} caso(s)${c.padrao ? ' + default' : ''}`);
        gen(c.c);
        for (const k of c.casos) {
          k.rot = novo('Lcase');
          if (t8 && k.valor > 255) continue;          // char nunca vale mais que 255
          const s = novo();
          emit(`CMP ${lo(k.valor)}`); emit(`BNE ${s}`);
          if (!t8) { emit(`CPX ${hi(k.valor)}`); emit(`BNE ${s}`); }
          emit(`JMP ${k.rot}`);
          rotulo(s);
        }
        if (c.padrao) c.padrao.rot = novo('Ldefault');
        emit(`JMP ${c.padrao ? c.padrao.rot : lfim}`);
        const externo = lacos[lacos.length - 1];
        lacos.push({ cont: externo ? externo.cont : null, fim: lfim }); comando(c.corpo); lacos.pop();
        rotulo(lfim);
        return;
      }
      case 'case': case 'default': rotulo(c.rot); return;
      case 'break': linhaC(c.tok); emit(`JMP ${lacos[lacos.length - 1].fim}`); return;
      case 'continue': linhaC(c.tok); emit(`JMP ${lacos[lacos.length - 1].cont}`); return;
      case 'asm':
        linhaC(c.tok);
        comentario('asm (código do programador)');
        for (const l of c.texto.split('\n')) if (l.trim()) linhas.push('        ' + l.trim());
        comentario('fim do asm');
        return;
    }
    erro(`Comando não suportado (${c.n}).`, c.tok);
  }

  // ------------------------------------------------------------ funções alcançáveis
  const alcancaveis = new Set();
  // tipos (struct pode apontar para si mesma) e listas repetidas não contêm chamadas
  const NAO_VISITAR = new Set(['tok', 'sim', 't', 'sym', 'tipo', 'defs', 'casos', 'padrao']);
  {
    const fila = ['main'];
    const visitar = (no, acc) => {
      if (!no || typeof no !== 'object') return;
      if (Array.isArray(no)) { no.forEach(x => visitar(x, acc)); return; }
      if (no.n === 'chamada') acc.push(no.nome);
      if (no.n === 'asm') for (const m of no.texto.matchAll(/\b_([A-Za-z_]\w*)/g)) acc.push(m[1]);
      for (const k of Object.keys(no)) if (!NAO_VISITAR.has(k)) visitar(no[k], acc);
    };
    while (fila.length) {
      const nome = fila.pop();
      if (alcancaveis.has(nome)) continue;
      const s = sem.funcoes.get(nome);
      if (!s) continue;
      if (!s.def) erro(`A função "${nome}" foi declarada mas não definida.`, s.tok);
      alcancaveis.add(nome);
      const acc = [];
      visitar(s.def.corpo, acc);
      fila.push(...acc);
    }
  }

  // ------------------------------------------------------------ montagem do texto
  const saida = [];
  const S = (...xs) => saida.push(...xs);

  for (const s of sem.funcoes.values()) {
    if (!alcancaveis.has(s.nome)) continue;
    fn = s.info; rotRet = novo('Lret_');
    profundidade = 0;
    comentario('-------------------------------------------------------------');
    comentario(`${nomeTipo(s.t.ret)} ${s.nome}(${s.t.params.map(p => nomeTipo(p.tipo) + ' ' + p.nome).join(', ')})`);
    if (fn.params.length || fn.locais) {
      comentario(`quadro: ${fn.locais} byte(s) de locais; parâmetros acima do endereço de retorno`);
    }
    rotulo(s.label);
    const L = fn.locais;
    if (L > 0 && L <= 4) for (let i = 0; i < L; i++) emit('PHA');
    else if (L > 4) { emit('TSX'); emit('TXA'); emit('SEC'); emit(`SBC #${L}`); emit('TAX'); emit('TXS'); }
    comando(s.def.corpo);
    if (profundidade !== 0) throw new Error(`Gerador: profundidade de pilha inconsistente em ${s.nome} (${profundidade}).`);
    rotulo(rotRet);
    descartar(L);
    emit('RTS');
  }
  const codigo = linhas.splice(0);

  // ------------------------------------------------------------ dados
  const valorInit = (e, t) => {
    if (e.n === 'str') return e.label;
    if (e.n === 'un' && e.op === '&' && e.addrLabel) return e.addrLabel;
    if (e.n === 'id' && e.sim && e.sim.cls === 'global' && e.sim.t.k === 'array') return e.sim.label;
    if (e.const !== undefined) return String(e.const);
    erro('Inicializador de variável global precisa ser constante (número, texto ou endereço de global).', e.tok);
  };
  /** Achata o valor inicial em itens [tamanho, texto] (1 = .BYTE, 2 = .WORD), na ordem da memória. */
  function itensIniciais(t, init, s, out) {
    const zeros = (n) => { for (let i = 0; i < n; i++) out.push([1, '0']); };
    if (!init) { zeros(tamanho(t)); return; }
    if (t.k === 'array') {
      const el = t.of, n = t.n;
      if (init.n === 'str') {
        if (el.k !== 'char') erro('Texto só inicializa vetor de char.', s.tok);
        if (init.v.length > n) erro(`Texto maior que o vetor "${s.nome}".`, s.tok);
        for (const ch of init.v) out.push([1, String(ch.charCodeAt(0) & 0xFF)]);
        zeros(n - init.v.length);
        return;
      }
      if (init.n !== 'lista') erro(`Inicializador inválido para o vetor "${s.nome}".`, s.tok);
      if (init.itens.length > n) erro(`Itens demais no inicializador de "${s.nome}" (${init.itens.length} > ${n}).`, s.tok);
      for (let i = 0; i < n; i++) itensIniciais(el, init.itens[i], s, out);
      return;
    }
    if (t.k === 'struct') {
      if (init.n !== 'lista') erro(`Inicializador da struct "${s.nome}" precisa de chaves { }.`, s.tok);
      t.campos.forEach((c, i) => itensIniciais(c.tipo, init.itens[i], s, out));
      return;
    }
    if (init.n === 'lista') erro(`Chaves só inicializam vetores e structs ("${s.nome}").`, s.tok);
    const v = valorInit(init, t);
    if (tamanho(t) === 1) out.push([1, /^\d+$/.test(v) ? String(Number(v) & 0xFF) : v]);
    else out.push([2, v]);
  }
  /** Gera as linhas .BYTE/.WORD que representam o valor inicial. */
  function dadosIniciais(s) {
    const itens = [], out = [];
    itensIniciais(s.t, s.init, s, itens);
    for (let i = 0; i < itens.length;) {
      const tam = itens[i][0], grupo = [];
      while (i < itens.length && itens[i][0] === tam && grupo.length < 16) grupo.push(itens[i++][1]);
      out.push(`        ${tam === 1 ? '.BYTE' : '.WORD'} ${grupo.join(', ')}`);
    }
    return out;
  }

  const rom = [], dataImg = [], ram = [];
  let endData = RAM_INICIO;
  const comInit = sem.globais.filter(s => s.init && !s.constante);
  const semInit = sem.globais.filter(s => !s.init && !s.constante);
  const constantes = sem.globais.filter(s => s.constante);
  for (const s of comInit) {
    ram.push(`${s.label} = ${h4(endData)}        ; ${nomeTipo(s.t)} ${s.nome}`);
    dataImg.push(...dadosIniciais(s));
    endData += tamanho(s.t);
  }
  const tamData = endData - RAM_INICIO;
  const iniBss = endData;
  for (const s of semInit) {
    ram.push(`${s.label} = ${h4(endData)}        ; ${nomeTipo(s.t)} ${s.nome}`);
    endData += Math.max(1, tamanho(s.t));
  }
  if (endData > RAM_FIM + 1) erro(`Variáveis globais ocupam ${endData - RAM_INICIO} bytes; a RAM disponível é de ${RAM_FIM + 1 - RAM_INICIO} bytes.`, { linha: 1, coluna: 1 });
  for (const s of constantes) {
    if (!s.init) erro(`A constante "${s.nome}" precisa de valor inicial.`, s.tok);
    rom.push(`${s.label}:        ; const ${nomeTipo(s.t)} ${s.nome}`);
    rom.push(...dadosIniciais(s));
  }
  for (const st of sem.strings) {
    rom.push(`${st.label}:        ; "${st.v.replace(/[\x00-\x1f"\\]/g, '.').slice(0, 40)}"`);
    const bytes = [...st.v].map(c => c.charCodeAt(0) & 0xFF);
    bytes.push(0);
    for (let i = 0; i < bytes.length; i += 16) rom.push('        .BYTE ' + bytes.slice(i, i + 16).join(', '));
  }

  // ------------------------------------------------------------ programa final
  S('; =============================================================');
  S('; Programa gerado pelo compilador Wakatta C');
  S('; Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião');
  S('; =============================================================');
  S('');
  S('; ---- variáveis globais na RAM (endereços fixos) ----');
  S(...(ram.length ? ram : ['; (nenhuma)']));
  S(`__data_run = ${h4(RAM_INICIO)}`);
  S(`__data_size = ${tamData}`);
  S(`__bss_start = ${h4(iniBss)}`);
  S(`__bss_size = ${endData - iniBss}`);
  S('');
  S(opcoes.runtimeInicio);
  S('; ---- código do programa ----');
  S(...codigo);
  S('');
  S('; ---- ajudantes do runtime usados ----');
  S(opcoes.ajudantes(usados));
  S('; ---- dados constantes (ROM) ----');
  S(...rom);
  S('; ---- imagem dos dados inicializados (copiada para a RAM na partida) ----');
  S('__data_load:');
  S(...dataImg);
  S('');
  S('; ---- vetores de interrupção ----');
  S('        .ORG $FFFA');
  S('        .WORD __nmi, __start, __irq');
  return { asm: saida.join('\n'), funcoes: [...alcancaveis], ramUsada: endData - RAM_INICIO };
}
