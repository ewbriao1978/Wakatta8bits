// =============================================================================
// Wakatta C — Ponto de entrada do compilador
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Pipeline: fonte → pré-processador → lexer → parser (AST) → análise semântica
//           → gerador de código (Assembly) → otimizador de janela → assembler.
// As bibliotecas <wakatta.h> e <wakatta_math.h> são escritas em Wakatta C (lib/*.c)
// e compiladas junto com o programa; só as funções usadas entram no executável.
// =============================================================================
import { preprocessar, ErroC } from './lexer.js';
import { analisar } from './parser.js';
import { analisarSemantica } from './sema.js';
import { gerarCodigo } from './codegen.js';
import { RUNTIME_INICIO, textoAjudantes } from './runtime.js';
import { otimizar } from './otimizador.js';
import { otimizarTudo } from './otimizador_total.js';
import { montar, ErroMontagem } from '../tools/assembler.js';
import { BIBLIOTECA } from '../generated/assets.js';

export { ErroC };

/**
 * Compila um programa Wakatta C.
 * @returns {{assembly, programa, funcoes, ramUsada, estatisticas}}
 * @throws ErroC (erro no código C) ou Error (erro interno, com explicação)
 */
export function compilarC(fonte, opcoes = {}) {
  const lib = opcoes.biblioteca || BIBLIOTECA;
  const macros = new Map();
  const usadas = new Set();                       // bibliotecas incluídas: 'wakatta', 'wakatta_math'
  const incluir = (nome) => {
    const base = nome.replace(/\.h$/, '');
    if (!nome.endsWith('.h') || !lib[nome] || !lib[base + '.c']) return null;
    usadas.add(base);
    return { texto: lib[nome], arq: nome };
  };
  const prog = preprocessar(fonte, 'programa.c', incluir, macros);
  // programa + implementação de cada biblioteca, com um só "fim do arquivo"
  let tokens = prog.tokens.slice(0, -1), fim = prog.tokens[prog.tokens.length - 1];
  for (const base of usadas) {
    const impl = preprocessar(lib[base + '.c'], base + '.c', incluir, macros, new Set([base + '.h'])).tokens;
    fim = impl[impl.length - 1];
    tokens = tokens.concat(impl.slice(0, -1));
  }
  tokens.push(fim);

  const ast = analisar(tokens);
  const sem = analisarSemantica(ast);
  const ger = gerarCodigo(sem, { runtimeInicio: RUNTIME_INICIO, ajudantes: textoAjudantes });
  // #pragma otimizar: programas grandes trocam a clareza do Assembly por tamanho e velocidade
  const total = opcoes.otimizarTudo ?? /^[ \t]*#[ \t]*pragma[ \t]+otimizar\b/m.test(fonte);
  const asm = opcoes.semOtimizacao ? ger.asm : total ? otimizarTudo(otimizar(ger.asm)) : otimizar(ger.asm);
  let programa;
  try {
    programa = montar(asm);
  } catch (e) {
    if (e instanceof ErroMontagem) {
      // Erro no Assembly gerado: normalmente vem de asm("...") escrito pelo programador.
      const err = new Error('Erro ao montar o Assembly gerado (verifique blocos asm):\n' + e.message);
      err.assembly = asm; err.errosMontagem = e.erros;
      throw err;
    }
    throw e;
  }
  return {
    assembly: asm, programa, funcoes: ger.funcoes, ramUsada: ger.ramUsada,
    estatisticas: { bytes: programa.size, linhasAsm: asm.split('\n').length },
  };
}
