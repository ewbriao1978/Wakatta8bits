// =============================================================================
// Wakatta C — Ponto de entrada do compilador
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Pipeline: fonte → pré-processador → lexer → parser (AST) → análise semântica
//           → gerador de código (Assembly) → otimizador de janela → assembler.
// A biblioteca <wakatta.h> é escrita em Wakatta C (lib/wakatta.c) e compilada
// junto com o programa; só as funções usadas entram no executável.
// =============================================================================
import { preprocessar, ErroC } from './lexer.js';
import { analisar } from './parser.js';
import { analisarSemantica } from './sema.js';
import { gerarCodigo } from './codegen.js';
import { RUNTIME_INICIO, textoAjudantes } from './runtime.js';
import { otimizar } from './otimizador.js';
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
  let usaLib = false;
  const incluir = (nome) => {
    if (nome === 'wakatta.h') { usaLib = true; return { texto: lib['wakatta.h'], arq: 'wakatta.h' }; }
    return null;
  };
  const prog = preprocessar(fonte, 'programa.c', incluir, macros);
  let tokens = prog.tokens.slice(0, -1);
  if (usaLib) {
    const impl = preprocessar(lib['wakatta.c'], 'wakatta.c', incluir, macros, new Set(['wakatta.h']));
    tokens = tokens.concat(impl.tokens);
  } else tokens.push(prog.tokens[prog.tokens.length - 1]);

  const ast = analisar(tokens);
  const sem = analisarSemantica(ast);
  const ger = gerarCodigo(sem, { runtimeInicio: RUNTIME_INICIO, ajudantes: textoAjudantes });
  const asm = opcoes.semOtimizacao ? ger.asm : otimizar(ger.asm);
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
