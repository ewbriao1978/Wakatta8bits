// Testes do compilador Wakatta C — Wakatta8bits (Prof. Dr. Eduardo Wenzel Brião)
// Cada recurso da matriz de compatibilidade (docs/15-wakatta-c) tem um teste
// que COMPILA, MONTA e EXECUTA o programa no emulador, conferindo a saída.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { compilarC, ErroC } from '../src/compiler/compilador.js';
import { rodarC } from './util.js';

/** Executa main() e devolve a saída do console. */
const saida = (corpo, extra = '') => {
  const r = rodarC(`#include <wakatta.h>\n${extra}\nint main() {\n${corpo}\nreturn 0;\n}`);
  assert.equal(r.parada.tipo, 'hlt', `programa não terminou: ${JSON.stringify(r.parada)}`);
  return r.saida;
};
const p = (expr) => `print_int(${expr}); print_char(' ');`;
const erroC = (fonte, re) => {
  assert.throws(() => compilarC(fonte), (e) => { assert.ok(e instanceof ErroC, e.message); assert.match(e.message, re); return true; });
};

describe('Wakatta C — tipos e expressões', () => {
  test('int com sinal (16 bits) e aritmética', () => {
    assert.equal(saida(`int a; int b; a = 1000; b = -7;` + p('a + b') + p('a - b') + p('a * b') + p('a / b') + p('a % b') + p('-a') + p('32767 + 1')),
      '993 1007 -7000 -142 6 -1000 -32768 ');
  });
  test('char sem sinal (8 bits), estouro e promoção', () => {
    assert.equal(saida(`char c; c = 200; c = c + 100;` + p('c') + p('c - 50') + `c = 0; c--;` + p('c')), '44 -6 255 ');
  });
  test('unsigned int: comparação e divisão sem sinal', () => {
    assert.equal(saida(`unsigned int u; u = 40000;` + p('u > 30000') + p('(int)u < 0') + p('u / 2')), '1 1 20000 ');
  });
  test('operadores bit a bit e deslocamentos', () => {
    assert.equal(saida(`int x; int n; x = 0x0F0F; n = 3;` + p('x & 0xFF') + p('x | 0xF000') + p('x ^ 0xFFFF') + p('~x') + p('x << 4') + p('x >> 4') + p('x << n') + p('-64 >> 2') + p('-64 >> n')),
      '15 -241 -3856 -3856 -3856 240 30840 -16 -8 ');
  });
  test('relacionais (com sinal, sem sinal, 8 e 16 bits) e lógicos', () => {
    assert.equal(saida(`int a; int b; char c; char d; a = -5; b = 3; c = 10; d = 200;` +
      p('a < b') + p('a > b') + p('a <= -5') + p('a >= -4') + p('a == -5') + p('a != b') +
      p('c < d') + p('c > d') + p('c <= 10') + p('d >= 201') + p('a < b && c < d') + p('a > b || c > d') + p('!a') + p('!(a == b)')),
      '1 0 1 0 1 1 1 0 1 0 1 0 0 1 ');
  });
  test('curto-circuito não avalia o segundo operando', () => {
    assert.equal(saida(`int x; x = 0; if (x != 0 && 10 / x > 1) print("erro"); if (x == 0 || f()) print("ok");`, 'int f() { print("nao"); return 1; }'), 'ok');
  });
  test('atribuições compostas, ++ e -- pré e pós-fixados', () => {
    assert.equal(saida(`int a; int b; a = 10; a += 5; a -= 3; a *= 4; a /= 6; a %= 5; a <<= 3; a |= 1; a ^= 3; a &= 0xFE; a >>= 1;` + p('a') +
      `b = a++;` + p('a') + p('b') + `b = ++a;` + p('b') + `b = a--;` + p('b') + p('--a')), '13 14 13 15 15 13 ');
  });
  test('operador condicional ?: e sizeof', () => {
    assert.equal(saida(`int x; x = 7;` + p('x > 5 ? 100 : 200') + p('sizeof(int)') + p('sizeof(char)') + p('sizeof(x)')), '100 2 1 2 ');
  });
  test('constantes: dobra em tempo de compilação, hexadecimal, octal, caractere e escapes', () => {
    assert.equal(saida(p('(3 + 4) * 2') + p('0x10') + p('010') + p("'A'") + p("'\\n'")), '14 16 8 65 10 ');
  });
  test('conversões (casts)', () => {
    assert.equal(saida(`int x; x = 300;` + p('(char)x') + p('(unsigned int)-1 > 0') + p('(int)(char)-1')), '44 1 255 ');
  });
});

describe('Wakatta C — controle de fluxo', () => {
  test('if / else if / else', () => {
    assert.equal(saida(`int i; for (i = 0; i < 4; i++) { if (i == 0) print("a"); else if (i == 1) print("b"); else print("c"); }`), 'abcc');
  });
  test('while, do-while, for, break e continue', () => {
    assert.equal(saida(`int i; int s; i = 0; s = 0; while (i < 10) { i++; if (i % 2) continue; s += i; } print_int(s); print(" ");
      i = 0; do { i++; } while (i < 5); print_int(i); print(" ");
      for (i = 0; ; i++) { if (i == 7) break; } print_int(i);`), '30 5 7');
  });
  test('laços aninhados e condição longa (desvios distantes)', () => {
    const muitos = Array.from({ length: 60 }, (_, k) => `s = s + ${k};`).join(' ');
    assert.equal(saida(`int i; int j; int s; s = 0; for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) if (i == j) { ${muitos} } print_int(s);`), String(3 * 1770));
  });
});

describe('Wakatta C — funções', () => {
  test('parâmetros, retorno, variáveis locais', () => {
    assert.equal(saida(p('soma3(1, 2, 3)') + p('maior(-3, 2)') + p('dobro(21)'),
      'int soma3(int a, int b, int c) { int t; t = a + b; return t + c; }\nint maior(int a, int b) { if (a > b) return a; return b; }\nint dobro(char x) { return x * 2; }'), '6 2 42 ');
  });
  test('recursão (fatorial e Fibonacci)', () => {
    assert.equal(saida(p('fat(7)') + p('fib(15)'),
      'int fat(int n) { if (n <= 1) return 1; return n * fat(n - 1); }\nint fib(int n) { if (n < 2) return n; return fib(n - 1) + fib(n - 2); }'), '5040 610 ');
  });
  test('void, protótipo antes da definição, variável estática', () => {
    assert.equal(saida('conta(); conta(); conta();', 'void conta(void);\nvoid conta(void) { static int n = 0; n++; print_int(n); }'), '123');
  });
  test('argumentos com expressões e chamadas aninhadas', () => {
    assert.equal(saida(p('f(f(1, 2), f(3, 4) * 2)'), 'int f(int a, int b) { return a * 10 + b; }'), '188 ');
  });
});

describe('Wakatta C — vetores, ponteiros e textos', () => {
  test('vetores globais de char e int, inicializados e não inicializados', () => {
    assert.equal(saida(`int i; int s; s = 0; for (i = 0; i < 5; i++) { b[i] = v[i] * 2; s += b[i]; } print_int(s); print(" "); print_int(c[2]); print_int(z[3]);`,
      'int v[5] = {1, -2, 3, 400, 5};\nint b[5];\nchar c[] = {7, 8, 9};\nchar z[10];'), '814 90');
  });
  test('vetor grande (> 256 bytes) e índice calculado', () => {
    assert.equal(saida(`int i; for (i = 0; i < 300; i++) g[i] = i; print_int(g[299] + g[i - 150]);`, 'int g[300];'), '449');
  });
  test('vetor local (estático) e vetor const na ROM', () => {
    assert.equal(saida(`char loc[4]; int i; for (i = 0; i < 4; i++) loc[i] = tab[i] + 1; print_int(loc[3]);`, 'const char tab[] = {10, 20, 30, 40};'), '41');
  });
  test('ponteiros: &, *, aritmética escalada, ponteiro para ponteiro de vetor', () => {
    assert.equal(saida(`int x; int* p; int* q; x = 5; p = &x; *p = *p + 1; print_int(x); print(" ");
      p = v; q = p + 2; print_int(*q); print(" "); print_int(q - p); print(" "); p++; print_int(*p); print(" "); print_int(p[1]);`,
      'int v[4] = {10, 20, 30, 40};'), '6 30 2 20 30');
  });
  test('ponteiro para variável local e passagem por referência', () => {
    assert.equal(saida(`int a; int b; a = 1; b = 2; troca(&a, &b); print_int(a); print_int(b);`,
      'void troca(int* x, int* y) { int t; t = *x; *x = *y; *y = t; }'), '21');
  });
  test('textos (strings), vetor de char e percorrer com ponteiro', () => {
    assert.equal(saida(`char* s; int n; s = "WAKATTA"; n = 0; while (*s) { n++; s++; } print_int(n); print(" "); print(msg); print(" "); print_char(nome[1]);`,
      'char msg[] = "ola";\nchar nome[8] = "ED";'), '7 ola D');
  });
  test('vetor como parâmetro (decai para ponteiro)', () => {
    assert.equal(saida(`print_int(somar(v, 4));`, 'int v[4] = {1, 2, 3, 4};\nint somar(int a[], int n) { int s; int i; s = 0; for (i = 0; i < n; i++) s += a[i]; return s; }'), '10');
  });
  test('acesso direto a registradores de E/S por ponteiro constante', () => {
    assert.equal(saida(`*(char*)0x6094 = 'X'; CONSOLE_CHAR = 'Y';`), 'XY');
  });
});

describe('Wakatta C — vetores 2D (regressão)', () => {
  test('m[i][j] com índices variáveis e constantes, e inicializador com chaves aninhadas', () => {
    assert.equal(saida(`int i; int j; for (i = 0; i < 3; i++) for (j = 0; j < 4; j++) m[i][j] = i * 10 + j;
      i = 1; j = 3;` + p('m[i][j]') + p('m[1][j]') + p('m[i][2]') + p('m[2][3]') + p('t[1][2]') + p('t[i][0]'),
      'int m[3][4];\nconst char t[2][3] = { {1, 2, 3}, {4, 5, 6} };'), '13 13 12 23 6 4 ');
  });
});

describe('Wakatta C — struct, typedef, enum e switch', () => {
  const PONTO = 'struct Ponto { int x; int y; };\n';
  test('struct global e local: campos, atribuição composta, ++ e sizeof', () => {
    assert.equal(saida(`struct Ponto l; l.x = 3; l.y = l.x * 2; l.x += 10; l.y++; g.x = -5; g.y = 300; g.x--;` +
      p('l.x') + p('l.y') + p('g.x') + p('g.y') + p('sizeof(struct Ponto)') + p('sizeof(l)'), PONTO + 'struct Ponto g;'),
      '13 7 -6 300 4 4 ');
  });
  test('ponteiro para struct (->), passagem por ponteiro e struct aninhada', () => {
    assert.equal(saida(`mover(&a.pos, 5); mover(&a.pos, 1); print_int(a.pos.x); print(","); print_int(a.pos.y); print(" "); print_int(soma(&a));`,
      PONTO + 'struct Ator { char vivo; struct Ponto pos; int vel[2]; };\nstruct Ator a = { 1, {10, 20}, {7, -1} };\n' +
      'void mover(struct Ponto *p, int dx) { p->x += dx; p->y++; }\nint soma(struct Ator *t) { return t->pos.x + t->pos.y + t->vel[0] + t->vel[1] + t->vivo; }'),
      '16,22 45');
  });
  test('vetor de struct: índice variável, aritmética de ponteiros e diferença p − q', () => {
    assert.equal(saida(`int i; struct Ator *p; for (i = 0; i < 4; i++) { v[i].vivo = i & 1; v[i].pos.x = i * 100; }
      p = &v[1]; p++; p->pos.y = 7;` + p('v[2].pos.y') + p('v[3].pos.x') + p('p - v') + p('(p + 1)->vivo') + p('sizeof(v)'),
      PONTO + 'struct Ator { char vivo; struct Ponto pos; char nome[2]; };\nstruct Ator v[4];'),
      '7 300 2 1 28 ');
  });
  test('lista encadeada com ponteiro para a própria struct; struct local em recursão', () => {
    assert.equal(saida(`int i; for (i = 0; i < 4; i++) { nos[i].v = (i + 1) * 10; nos[i].prox = i < 3 ? &nos[i + 1] : 0; }` +
      p('total(&nos[0])') + p('total(nos + 2)') + p('fat(6)'),
      'struct No;\nstruct No { int v; struct No *prox; };\nstruct No nos[4];\n' +
      'int total(struct No *n) { int s; s = 0; while (n) { s += n->v; n = n->prox; } return s; }\n' +
      'int fat(int n) { struct No l; l.v = n; if (n <= 1) return 1; return l.v * fat(n - 1); }'),
      '100 70 720 ');
  });
  test('cópia de struct inteira (a = b) e inicializador de vetor de structs', () => {
    assert.equal(saida(`struct Ponto c; c = t[1]; c.x = 0; t[0] = c;` + p('t[0].x') + p('t[0].y') + p('t[1].x') + p('t[2].y') + p('k.y'),
      PONTO + 'struct Ponto t[3] = { {1, 2}, {3, 4} };\nconst struct Ponto k = { 8, 9 };'),
      '0 4 3 0 9 ');
  });
  test('typedef (tipos simples, struct e ponteiro) e struct com texto', () => {
    assert.equal(saida(`Inimigo e; Byte b; PInimigo q; q = &e; b = 250; b += 10; q->vida = b; e.nome[0] = 'O'; e.nome[1] = 'K'; e.nome[2] = 0;` +
      p('e.vida') + `print(e.nome); print(" "); print(f.nome);`,
      'typedef char Byte;\ntypedef struct { Byte vida; char nome[4]; } Inimigo;\ntypedef Inimigo *PInimigo;\nInimigo f = { 1, "abc" };'),
      '4 OK abc');
  });
  test('enum: valores automáticos, explícitos, em expressões constantes e em bloco', () => {
    assert.equal(saida(p('PARADO') + p('ANDANDO') + p('PULANDO') + p('CAINDO') + p('N_EST') + `{ enum { UM = 1, DOIS }; ` + p('DOIS * 100') + '}' + p('sizeof(tab)'),
      'enum Estado { PARADO, ANDANDO, PULANDO = 10, CAINDO, N_EST };\nchar tab[N_EST];\nenum Estado atual;'),
      '0 1 10 11 12 200 12 ');
  });
  test('switch: case múltiplos, default, fall-through, valores negativos e enum', () => {
    assert.equal(saida(`int i; for (i = -1; i < 8; i++) print_char(classe(i));`,
      'enum { AZUL = 6 };\nchar classe(int v) { switch (v) { case 0: return \'z\'; case 1: case 2: return \'p\'; case -1: return \'n\'; case AZUL: return \'a\'; default: return \'?\'; } }'),
      'nzpp???a?');
    assert.equal(saida(`char c; c = 'k'; switch (c) { case 'k': print("K"); case 'x': print("X"); break; case 300: print("nunca"); } switch (c) { case 1: print("1"); }`), 'KX');
  });
  test('switch: break sai do switch, continue vai para o laço externo; switch aninhado', () => {
    assert.equal(saida(`int i; i = 0; while (i < 10) { i++; switch (i & 3) { case 0: continue; case 1: print("a"); break; default: print("b"); } if (i == 6) break; }
      switch (1) { case 1: switch (2) { case 2: print("2"); break; } print("1"); break; case 2: print("x"); }`), 'abbab21');
  });
  test('erros de struct, enum e switch com explicação', () => {
    const S = 'struct P { int x; };\n';
    erroC(S + 'int main() { struct P a; a.z = 1; }', /não tem o campo "z" \(campos: x\)/);
    erroC(S + 'int main() { struct P a; struct P *p; p = &a; p.x = 1; }', /use "->"/);
    erroC(S + 'int main() { struct P a; a->x = 1; }', /use "\."/);
    erroC('struct P;\nint main() { struct P a; }', /só foi declarada/);
    erroC(S + 'void f(struct P a) {}', /passe um ponteiro/);
    erroC(S + 'struct P f() {}', /não pode retornar struct/);
    erroC(S + 'struct Q { int x; };\nint main() { struct P a; struct Q b; a = b; }', /mesmo tipo/);
    erroC(S + 'int main() { struct P a; int y; y = a + 1; }', /não se aplica a struct/);
    erroC('struct P { int x; struct P d; };', /não pode conter a si mesma/);
    erroC(S + 'int main() { struct P a = {1}; }', /use "static"/);
    erroC(S + 'const struct P k = {1};\nint main() { k.x = 2; }', /const/);
    erroC('int main() { case 1: return 0; }', /case fora de um switch/);
    erroC('int main() { switch (1) { case 1: case 1: break; } }', /case 1 repetido/);
    erroC('int main() { int k; switch (1) { case k: break; } }', /não é constante/);
    erroC('int main() { switch (1) { default: default: break; } }', /dois rótulos default/);
    erroC('int main() { switch (1) { case 1: continue; } }', /continue fora de um laço/);
  });
});

describe('Wakatta C — pré-processador e asm', () => {
  test('#define, #ifdef/#ifndef/#else, macros aninhadas', () => {
    assert.equal(saida(p('DOBRO_N') + `\n#ifdef DEBUG\nprint("d");\n#else\nprint("r");\n#endif\n`, '#define N 21\n#define DOBRO_N (N * 2)'), '42 r');
  });
  test('asm("...") embutido', () => {
    assert.equal(saida(`asm("LDA #'Z'\\nSTA CONSOLE_CHAR");`), 'Z');
  });
});

describe('Wakatta C — mensagens de erro', () => {
  test('erros com arquivo:linha:coluna', () => {
    erroC('int main() {\n  x = 1;\n}', /programa\.c:2:3: "x" não foi declarado/);
    erroC('int main() { int a; a = ; }', /Expressão esperada/);
    erroC('int main() { return 0 }', /Esperado ";"/);
    erroC('int f(int a) { return a; }\nint main() { f(1, 2); }', /f espera 1 argumento/);
    erroC('int main() { break; }', /break fora de um laço ou switch/);
    erroC('const int k = 3;\nint main() { k = 4; }', /const/);
    erroC('int main() { foo(); }', /Função "foo" não declarada/);
    erroC('void main() { return 1; }', /void e não pode retornar/);
  });
  test('recursos não suportados são recusados com explicação', () => {
    erroC('union U { int x; };', /union não é suportado/);
    erroC('int main() { goto fim; }', /goto não é suportado/);
    erroC('float x;', /Ponto flutuante/);
    erroC('#define F(a) a\nint main() {}', /Macros com parâmetros/);
  });
  test('programa sem main', () => { erroC('int f() { return 1; }', /precisa de uma função main/); });
});

describe('Wakatta C — saída do compilador', () => {
  test('Assembly comentado com mapa de linhas C', () => {
    const r = compilarC('int x;\nint main() {\n  x = 5;\n  return x;\n}');
    assert.match(r.assembly, /_main:/);
    assert.match(r.assembly, /\.LINE 3/);
    assert.ok(Object.values(r.programa.cLineMap).includes(3));
    assert.deepEqual(r.funcoes, ['main']);
  });
  test('só as funções da biblioteca usadas entram no executável', () => {
    const r = compilarC('#include <wakatta.h>\nint main() { print("a"); return 0; }');
    assert.deepEqual(r.funcoes.sort(), ['main', 'print']);
  });
});
