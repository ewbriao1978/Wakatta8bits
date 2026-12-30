# 14. Do C ao Assembly: como o compilador funciona

O compilador Wakatta C foi escrito em JavaScript para este laboratório (`src/compiler`). Ele é pequeno o bastante para ser lido em sala de aula e segue o caminho clássico de um compilador:

    fonte .c
      → pré-processador   (#include, #define, #ifdef)          lexer.js
      → análise léxica    (texto → tokens)                     lexer.js
      → análise sintática (tokens → árvore sintática, AST)     parser.js
      → análise semântica (tipos, declarações, erros)          sema.js
      → geração de código (AST → Assembly comentado)           codegen.js
      → otimização de janela (peephole)                        otimizador.js
      → otimização completa, só com #pragma otimizar           otimizador_total.js
      → assembler         (Assembly → bytes)                   ../tools/assembler.js
    programa na ROM

## 1. Pré-processador

Trata `#include <wakatta.h>` e `#include <wakatta_math.h>` (as bibliotecas vêm embutidas), `#define NOME valor` e `#ifdef`/`#ifndef`/`#else`/`#endif`. Macros com parâmetros não são suportadas (mensagem clara).

## 2. Análise léxica

Transforma o texto em **tokens**: palavras-chave, nomes, números (decimal, `0x`, octal), caracteres, textos (strings adjacentes são concatenadas, como em C) e operadores. Cada token guarda linha e coluna para as mensagens de erro.

## 3. Análise sintática

Um analisador **descendente recursivo**, uma função por nível de precedência, monta a árvore. Para `x = a + b * 2;`:

    atr(=)
    ├── id x
    └── bin(+)
        ├── id a
        └── bin(*)
            ├── id b
            └── num 2

## 4. Análise semântica

Resolve cada nome, calcula o tipo de cada expressão (`char`, `int`, `unsigned`, ponteiros), aplica as promoções de C (`char` vira `int` nas contas), escala a aritmética de ponteiros (`p + 1` soma 2 se `p` é `int*`), dobra constantes (`3 * 4` vira `12`) e detecta erros: variável não declarada, número errado de argumentos, `break` fora de laço, atribuição a `const`…

## 5. Geração de código

Cada nó vira Assembly. A regra geral: **o valor de toda expressão termina em A (byte baixo) e X (byte alto)**. Operações binárias empilham o operando esquerdo, calculam o direito e combinam. Exemplo real (abra a aba **C → Assembly**):

    ; x = a + b;   (int globais)
            LDA _a
            LDX _a+1
            PHX
            PHA              ; guarda a
            LDA _b
            LDX _b+1         ; calcula b
            STA __t0
            STX __t1
            PLA
            CLC
            ADC __t0         ; byte baixo
            TAY
            PLA
            ADC __t1         ; byte alto com vai-um
            TAX
            TYA
            STA _x
            STX _x+1

O gerador tem **caminhos rápidos** para os casos mais comuns: comparações de 8 bits viram um único `CMP`; somar uma constante não usa a pilha; acessos a registradores de E/S viram `STA $60xx`; vetores globais pequenos de `char` usam o modo `abs,Y`; multiplicações por constantes com poucos bits 1 (como `x * 10`) viram deslocamentos e somas.

Operações sem instrução na CPU (multiplicação geral, divisão, resto, deslocamentos variáveis) chamam **rotinas de apoio** do runtime (`__mul16`, `__divs16`…), incluídas só se usadas.

### Funções

    int soma(int a, int b) { return a + b; }

vira uma sub-rotina `_soma`. Os parâmetros são lidos da pilha com o modo `n,S` (capítulo 8). Funções que o programa nunca chama a partir de `main` são **removidas** — inclusive as da biblioteca.

### Campos de struct

Um campo é "endereço da struct + deslocamento". O gerador escolhe a forma mais barata:

    g.y = 3;          ; struct global: endereço conhecido na compilação
            LDA #$03
            STA _g+2

    p->x += 2;        ; por ponteiro: endereço em __ptr, deslocamento em Y
            LDA _p
            LDX _p+1
            ...
            LDY #1
            LDA (__ptr),Y   ; byte alto do campo
            TAX
            DEY
            LDA (__ptr),Y   ; byte baixo

Numa struct local o campo é lido direto da pilha com `n,S` (deslocamento da variável + deslocamento do campo). A cópia `a = b` chama `__copiar`, a mesma rotina que o crt0 usa para copiar os dados iniciais.

### switch

    switch (x) { case 1: …; break; case 2: …; }

            LDA _x          ; valor calculado uma única vez
            LDX _x+1
            CMP #$01
            BNE L3
            CPX #$00
            BNE L3
            JMP Lcase2      ; x == 1
    L3:     CMP #$02
            BNE L5
            CPX #$00
            BNE L5
            JMP Lcase4      ; x == 2
    L5:     JMP L1          ; nenhum case (ou o default)
    Lcase2: …
            JMP L1          ; break
    Lcase4: …
    L1:

É uma "cadeia de comparações": simples de ler, com custo proporcional ao número de casos. Compiladores maiores trocam cadeias longas por **tabelas de saltos** — um bom exercício (capítulo 21, exercício 28).

### Desvios longos

`BNE` só alcança 127 bytes. Para `if` e laços grandes, o gerador usa o padrão "desvio invertido + JMP":

            BEQ @pula       ; condição invertida, alcance curto
            JMP Lfim        ; salto longo
    @pula:

### Mapa de linhas

O gerador emite `.LINE n` antes do código de cada linha de C. O assembler registra quais endereços pertencem a qual linha — é isso que permite **Passo C**, breakpoints em C e o destaque da linha atual.

## 6. Otimização de janela

Quatro regras simples sobre instruções vizinhas, fáceis de verificar à mão:

| Regra | Antes | Depois |
|---|---|---|
| R1 | `JMP L` seguido de `L:` | remove o JMP |
| R2 | `STA m` seguido de `LDA m` | remove o LDA (nunca em registradores de E/S) |
| R3 | `TAY` seguido de `TYA` | remove o TYA |
| R4 | `LDX #0` seguido de `LDX #0` | remove o segundo |

## 7. O código de partida (crt0)

Antes de `main`, o runtime:

1. desliga as IRQs e inicializa a pilha (SP = $FF);
2. copia os valores iniciais das variáveis globais da ROM para a RAM;
3. zera as globais sem inicializador;
4. chama `_main`; quando `main` retorna, executa `HLT`.

## Experimente

1. Compile `int x; int main() { x = 5; return x; }` e leia o Assembly.
2. Troque `x = 5` por `x = x * 10` e compare com `x = x * 7` e `x = x * 255` (o último usa `__mul16`).
3. Troque `int x` por `char x` e veja o código encolher.
