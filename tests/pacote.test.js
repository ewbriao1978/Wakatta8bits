// =============================================================================
// Wakatta8bits — Teste do pacote que o navegador usa (dist/wakatta8bits.js)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Os outros testes leem src/. Este carrega o arquivo final, como a página faz, e
// monta ou compila todos os exemplos e jogos embutidos: um módulo esquecido em
// tools/build.mjs só aparece aqui.
// =============================================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('pacote final: todos os exemplos e jogos embutidos compilam e estão atualizados', () => {
  const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const janela = { addEventListener() {} };
  runInNewContext(ler('dist/wakatta8bits.js'), { window: janela, document: {}, console, TextEncoder, TextDecoder });
  const { EXEMPLOS, compilarC, montar } = janela.Wakatta;
  assert.equal(EXEMPLOS.length, 41);
  for (const e of EXEMPLOS) {
    const fonte = Object.values(e).filter((v) => typeof v === 'string').sort((a, b) => b.length - a.length)[0];
    const programa = /^\s*#\s*include/m.test(fonte) ? compilarC(fonte).programa : montar(fonte);
    assert.ok(programa.size > 0, e.titulo);
  }
  const jogo = ler('games/10-curto-circuito.c');
  assert.ok(EXEMPLOS.some((e) => Object.values(e).includes(jogo)), 'rode node tools/build.mjs: o pacote está desatualizado');
});
