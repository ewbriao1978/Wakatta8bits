# 15. A linguagem Wakatta C

Wakatta C é um **subconjunto de C** pensado para uma CPU de 8 bits. Programas válidos em Wakatta C são, em geral, C válido — o contrário nem sempre.

## Tipos

| Tipo | Tamanho | Faixa |
|---|---|---|
| `char` / `unsigned char` | 8 bits | 0 a 255 (**sem sinal**) |
| `int` | 16 bits | −32 768 a 32 767 |
| `unsigned int` / `unsigned` | 16 bits | 0 a 65 535 |
| `T*` (ponteiro) | 16 bits | endereço |
| `struct Nome` | soma dos campos | até 256 bytes, **sem bytes de alinhamento** |
| `enum Nome` | 16 bits | é um `int` com constantes nomeadas |
| `void` | — | retorno de funções |

Modificadores aceitos: `const` (vai para a ROM), `static`, `volatile`.

## Matriz de compatibilidade

Cada linha "Sim" tem um teste automático que compila, executa e confere o resultado (`tests/compilador.test.js`).

| Recurso | Suporte | Observação |
|---|---|---|
| variáveis globais e locais, inicializadores | Sim | |
| várias declarações numa linha (`int a, b;`) | Sim | |
| declaração no `for` (`for (int i = 0; …)`) | Sim | |
| aritmética `+ - * / %` com e sem sinal | Sim | `*`, `/`, `%` gerais usam rotinas de apoio |
| bit a bit `& \| ^ ~ << >>` | Sim | `>>` aritmético em `int`, lógico em `unsigned` |
| relacionais e lógicos com curto-circuito | Sim | |
| atribuições compostas (`+=`, `<<=` …), `++`/`--` | Sim | |
| operador `?:`, `sizeof`, conversões `(tipo)` | Sim | |
| `if`/`else`, `while`, `do … while`, `for`, `break`, `continue`, `return` | Sim | |
| `switch` / `case` / `default`, com *fall-through* | Sim | cadeia de comparações; `case` precisa de constante |
| funções, protótipos, recursão | Sim | profundidade limitada pela pilha de 256 bytes |
| vetores globais, locais, `const`, 2D (inclusive `{ {…}, {…} }`) | Sim | vetores locais são estáticos (não reentrantes) |
| vetores locais **com inicializador** | Não | declare-os globais ou `static` |
| ponteiros, `&`, `*`, aritmética de ponteiros, ponteiro para ponteiro | Sim | |
| vetor de ponteiros (`char* t[] = {"a", "b"}`) | Sim | |
| textos e caracteres, escapes `\n \t \\ \' \" \0` | Sim | `\x41` não é suportado |
| acesso direto a endereços (`*(char*)0x6094 = 'A'`) | Sim | é como `wakatta.h` define os registradores |
| `asm("...")` embutido | Sim | Assembly da Wakatta8bits, várias linhas com `\n` |
| `#include <wakatta.h>`, `#include <wakatta_math.h>`, `#define` sem parâmetros, `#ifdef`/`#ifndef`/`#else`/`#endif` | Sim | |
| `static` local | Sim | |
| `struct`: campos, `.` e `->`, aninhadas, vetores de struct, ponteiro para a própria struct | Sim | globais, locais (na pilha) e `static` |
| cópia de struct inteira (`a = b;`) e inicializador `{ … }` em struct global ou `static` | Sim | cópia usa a rotina `__copiar` do runtime |
| struct como **parâmetro ou retorno por valor** | Não | passe um ponteiro: `void mover(struct Ator *a)` |
| struct local com inicializador | Não | use `static` ou atribua campo a campo |
| `enum` (valores automáticos e explícitos) | Sim | as constantes valem `int` |
| `typedef` | Sim | vale do ponto da declaração até o fim do arquivo |
| `union` | Não | use `struct` |
| `float`, `double`, `long`, `signed char` | Não | não há hardware de ponto flutuante |
| `goto`, ponteiros para função | Não | |
| operador vírgula, macros com parâmetros, `#if` | Não | |

Recursos não suportados são **recusados com uma mensagem explicativa**, nunca compilados de forma errada. Exemplos:

    programa.c:1:1: union não é suportado nesta versão; use struct.
    programa.c:4:12: Parâmetro "a" do tipo struct por valor não é suportado; passe um ponteiro (struct Ator *a).

## Mensagens de erro

Formato `arquivo:linha:coluna: mensagem`. Clique na mensagem para ir à linha.

| Mensagem | Exemplo |
|---|---|
| `"x" não foi declarado` | uso de variável inexistente |
| `Esperado ";"` | ponto e vírgula esquecido |
| `Expressão esperada` | `a = ;` |
| `f espera 1 argumento…` | número errado de argumentos |
| `break fora de um laço ou switch` | |
| `A struct P não tem o campo "z" (campos: x, y)` | campo escrito errado |
| `"." exige uma struct, mas o operando é um ponteiro; use "->"` | `p.x` com `p` ponteiro |
| `… exige a struct P completa, mas ela só foi declarada` | `struct P;` sem a definição antes do uso |
| `case 1 repetido` / `case fora de um switch` | |
| `… const …` | atribuição a uma constante |
| `Função "foo" não declarada` | |
| `… void e não pode retornar valor` | |
| `O programa precisa de uma função main` | |

## Particularidades importantes

- **`char` é sem sinal.** `char c = -1;` guarda 255. Use `int` para valores negativos.
- **`int` tem 16 bits.** 32 767 + 1 dá −32 768 (exemplo C 02).
- As contas com `char` são feitas em `int` (promoção), como em C. Guardar o resultado num `char` corta os 8 bits altos.
- **Prefira `char`** em contadores e índices pequenos: o código fica menor e mais rápido.
- Variáveis **globais** são mais rápidas que locais (endereço fixo × acesso pela pilha).
- A pilha tem 256 bytes: evite recursão profunda e muitas variáveis locais grandes.

## struct, typedef e enum

Uma `struct` agrupa variáveis relacionadas — é o jeito natural de descrever um personagem de jogo:

    struct Ponto { int x; int y; };

    typedef struct Ator {
        char vivo;               /* deslocamento 0 */
        struct Ponto pos;        /* deslocamento 1 (x) e 3 (y) */
        char vida;               /* deslocamento 5 */
        struct Ator *alvo;       /* deslocamento 6: ponteiro para a mesma struct */
    } Ator;                      /* sizeof(Ator) = 8 */

    Ator inimigos[4];            /* vetor de structs: 32 bytes na RAM */

    void ferir(Ator *a, char dano) {   /* passe ponteiros, não a struct */
        a->vida -= dano;               /* p->campo  ≡  (*p).campo */
        if (a->vida == 0) a->vivo = 0;
    }

    ferir(&inimigos[2], 1);
    inimigos[0].pos.x = 120;

- **Leiaute:** os campos ficam na ordem em que foram escritos, um logo depois do outro, **sem bytes de preenchimento** (a CPU de 8 bits não exige alinhamento). Por isso `sizeof` é exatamente a soma dos campos — confira na aba **C → Assembly** e no painel de memória.
- **Custo:** `g.x` numa struct global vira um endereço fixo (`LDA _g+1`), tão rápido quanto uma variável comum. `p->x` usa o modo `(__ptr),Y` com o deslocamento do campo em `Y`. Em vetores de struct com índice variável, o índice é multiplicado pelo tamanho da struct — tamanhos 1, 2, 4 e 8 são os mais baratos.
- **Cópia:** `a = b;` copia todos os bytes (as duas do mesmo tipo). Comparar structs com `==` não existe em C; compare os campos.
- **typedef** dá outro nome a um tipo: `typedef char Byte;`, `typedef Ator *PAtor;`.
- **enum** cria constantes inteiras: `enum Estado { PARADO, ANDANDO, PULANDO = 10, CAINDO };` (0, 1, 10, 11). Ao contrário de `#define`, as constantes aparecem nas mensagens de erro e respeitam blocos.

## switch

    switch (estado) {
        case PARADO:  if (botao) estado = ANDANDO; break;
        case ANDANDO:
        case CAINDO:  mover(); break;       /* dois case para o mesmo código */
        default:      estado = PARADO;
    }

- O valor é calculado **uma vez**; depois o gerador emite uma comparação por `case` (`CMP`/`CPX`) e salta para o rótulo certo. Com `char`, cada comparação é um único `CMP`.
- Sem `break`, a execução **continua no próximo `case`** (*fall-through*), como em C.
- Dentro de um `switch`, `break` sai do `switch`; `continue` vai para o laço que o contém.

## Estrutura de um programa

    #include <wakatta.h>

    int pontos;                       /* global: RAM a partir de $0300 */
    const char NOME[] = "JOSE";      /* const: fica na ROM */

    int dobro(int x) { return x * 2; }

    int main() {
        pontos = dobro(21);
        print_int(pontos);
        return 0;                     /* volta ao crt0, que executa HLT */
    }

Jogos normalmente nunca retornam de `main`: ficam num `while (1)` com `wait_vblank()` (capítulo 17).

## `#pragma otimizar`

Escrita no alto do arquivo, esta linha liga um otimizador mais forte, que retira contas repetidas e resultados que ninguém usa. O programa fica cerca de 19% menor e faz a mesma coisa. Use quando faltar espaço na ROM. Ela vem desligada porque o Assembly resultante é mais difícil de ler. O jogo do capítulo [29](29-curto-circuito-3d.md) só cabe na ROM por causa dela.
