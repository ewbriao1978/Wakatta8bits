// Testes de todos os exemplos e jogos — Wakatta8bits (Prof. Dr. Eduardo Wenzel Brião)
// Regra do projeto: nenhum exemplo sem teste. Cada arquivo de examples/ e games/
// é montado/compilado e EXECUTADO no emulador (sem interface).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { montar } from '../src/tools/assembler.js';
import { compilarC } from '../src/compiler/compilador.js';
import { Machine } from '../src/core/machine.js';
import { TEMPO } from '../src/core/isa.js';

const ler = (d) => readdirSync(new URL(`../${d}/`, import.meta.url)).sort().map(f => [f, readFileSync(new URL(`../${d}/${f}`, import.meta.url), 'utf8')]);

/** Carrega e roda n quadros com um roteiro de botões; mede a carga da CPU por quadro. */
function rodar(programa, n, botoes = () => 0) {
  const m = new Machine(); m.carregar(programa);
  let ocupado = 0; const passo = m.cpu.step.bind(m.cpu);
  m.cpu.step = () => { const c = m.cpu.cycles; const r = passo(); ocupado += m.cpu.cycles - c; return r; };
  const cargas = []; let parada = { tipo: 'quadro' };
  for (let q = 0; q < n; q++) {
    m.entrada.definir(0, botoes(q)); ocupado = 0;
    parada = m.executarQuadro(); cargas.push(ocupado);
    if (parada.tipo !== 'quadro') break;
  }
  return { m, parada, cargas };
}

// saída esperada no console (programas que terminam)
const ESPERADO_ASM = {
  '03-flags-e-desvios.asm': '<=>', '06-lacos.asm': '5050', '08-multiplicacao.asm': '5535',
  '07-subrotinas.asm': 'Ola, sub-rotina!\nAte a proxima.\n',
};
const ESPERADO_C = {
  '01-ola.c': 'Ola, Wakatta8bits!\n2 + 3 = 5\n',
  '02-tipos.c': 'char 250 + 10 = 4\nint 32767 + 1 = -32768\n40000 / 3 = 13333\nsizeof(char) = 1, sizeof(int) = 2\n',
  '03-funcoes.c': 'Primos ate 100: 2 3 5 7 11 13 17 19 23 29 31 37 41 43 47 53 59 61 67 71 73 79 83 89 97 \nTotal: 25\n',
  '04-vetores-ponteiros.c': '-7 0 3 11 15 28 42 99 \nComprimento de "arquitetura": 11\n',
  '13-structs-switch.c': 'sizeof(Monstro) = 7\nT1: A>10 B>40 C<90\nT2: A!0 B>30 C<110\nT3: A!0 B!20 C<130\nT4: A!0 B!20 C<150\n',
};

describe('Exemplos em Assembly', () => {
  for (const [f, src] of ler('examples/asm')) {
    test(f, () => {
      assert.match(src, /Título:/); assert.match(src, /Modo: (hardware|assembly)/);
      const { m, parada } = rodar(montar(src), 300, () => (f.startsWith('13') ? 1 : 0));
      assert.ok(parada.tipo === 'hlt' || parada.tipo === 'quadro', JSON.stringify(parada));
      assert.deepEqual(m.avisos, []);
      if (ESPERADO_ASM[f]) assert.equal(m.saidaConsole, ESPERADO_ASM[f]);
      if (f.startsWith('09')) assert.match(m.saidaConsole, /7 x 10 = 70\n$/);
      if (f.startsWith('14')) assert.ok(m.saidaConsole.length >= 9, 'NMI deve ocorrer 60 vezes/s');
      if (f.startsWith('17')) assert.equal(m.saidaConsole, '0 1');
    });
  }
});

describe('Exemplos em Wakatta C', () => {
  for (const [f, src] of ler('examples/c')) {
    test(f, () => {
      assert.match(src, /Modo: c/);
      const { m, parada, cargas } = rodar(compilarC(src).programa, 240, (q) => (q % 40 < 20 ? 0x81 : 0x06));
      assert.ok(parada.tipo === 'hlt' || parada.tipo === 'quadro', JSON.stringify(parada));
      assert.deepEqual(m.avisos, []);
      if (ESPERADO_C[f]) assert.equal(m.saidaConsole, ESPERADO_C[f]);
      if (f.startsWith('05')) assert.match(m.saidaConsole, /7! = 5040\n[\s\S]*15 movimentos/);
      // o cubo (14) espera o sprite 0 num laço, que ocupa a CPU de propósito: o tempo de
      // cada tarefa dele é medido em cubo.test.js
      if (parada.tipo === 'quadro' && !f.startsWith('14')) {
        const jogo = cargas.slice(120);
        assert.ok(Math.max(...jogo) <= TEMPO.CICLOS_POR_QUADRO, 'o laço principal cabe num quadro');
      }
    });
  }
});

describe('Jogos (rodam como programas da máquina virtual)', () => {
  for (const [f, src] of ler('games')) {
    test(f, () => {
      assert.match(src, /Modo: jogos/);
      const r = compilarC(src);
      assert.ok(r.programa.size < 0x7FFA, 'cabe na ROM');
      // START no quadro 60 e 61 (algumas telas exigem soltar e apertar), depois setas e A alternados
      const botoes = (q) => (q === 60 || q === 200 ? 0x10 : q > 220 ? [0x01, 0x81, 0x09, 0x02, 0x84][(q >> 5) % 5] : 0);
      const { m, parada, cargas } = rodar(r.programa, 1500, botoes);
      assert.equal(parada.tipo, 'quadro', `jogo parou: ${JSON.stringify(parada)}`);
      assert.deepEqual(m.avisos, [], 'nenhum acesso inválido à memória');
      // o 10 desenha cada imagem em ~3 quadros, de propósito: ritmo medido em curto_circuito.test.js
      if (f.startsWith('10')) return;
      const lentos = cargas.filter(c => c > TEMPO.CICLOS_POR_QUADRO).length;
      assert.ok(lentos < 60, `quadros acima do orçamento: ${lentos} (só telas de carregamento podem passar)`);
    });
  }
});
