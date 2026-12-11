# 8. Pilha e sub-rotinas

## A pilha

A pilha ocupa a página $0100–$01FF e **cresce para baixo**. O registrador SP guarda o deslocamento da **próxima posição livre**: o endereço é `$0100 + SP`.

| Operação | Efeito |
|---|---|
| `PHA` | M[$0100+SP] ← A; SP ← SP − 1 |
| `PLA` | SP ← SP + 1; A ← M[$0100+SP] |
| `PHX`/`PHY`/`PHP` | o mesmo para X, Y e P |

Com SP = $FF a pilha está vazia. A CPU detecta e **para com erro** se ela estourar (empilhar além de $0100) ou se for desempilhada vazia — erros silenciosos em máquinas reais, visíveis aqui.

## JSR e RTS

`JSR destino` empilha o endereço de retorno (byte alto, depois baixo) e salta. `RTS` desempilha e volta.

> Diferença didática: a Wakatta8bits empilha o **endereço da instrução seguinte**. O 6502 empilha esse endereço menos 1. O comportamento observável é o mesmo; o valor na pilha fica mais fácil de entender.

## Passando parâmetros

1. **Em registradores**: rápido, mas só 3 bytes (A, X, Y).
2. **Em variáveis fixas** (página zero): exemplo 07, que passa o endereço do texto em $20/$21.
3. **Na pilha**: o jeito do compilador C, que permite recursão.

## O modo relativo à pilha `n,S`

`LDA n,S` lê `M[$0100 + SP + n]`. Logo após um `JSR`:

| Endereço | Conteúdo |
|---|---|
| 1,S | byte baixo do retorno |
| 2,S | byte alto do retorno |
| 3,S | último byte empilhado antes do JSR |
| 4,S | o anterior… |

O exemplo **04 — A pilha** usa `LDA 3,S` para ler um parâmetro sem desempilhar.

## A convenção de chamada do Wakatta C

- Os argumentos são avaliados da **direita para a esquerda** e empilhados com **2 bytes cada** (mesmo um `char`).
- Quem chama remove os argumentos depois do retorno.
- O valor de retorno volta em **A** (byte baixo) e **X** (byte alto).
- Variáveis locais simples ficam na pilha; o compilador ajusta SP na entrada da função e acessa tudo com `n,S`.

Para `f(1, 2)`, logo na entrada de `f`: o primeiro parâmetro está em 3,S/4,S e o segundo em 5,S/6,S.

Isso permite recursão (exemplo C **05 — Recursão e a pilha**). Mas a pilha tem só 256 bytes: cada chamada gasta pelo menos 2 bytes de retorno mais 2 por argumento e o espaço das locais. Na prática, a recursão passa de algumas dezenas de níveis sem problema, mas 100 níveis de uma função simples já estouram a pilha — e a máquina avisa.

## Interrupções e a pilha

Ao entrar numa interrupção a CPU empilha **PC e P**. `RTI` desempilha os dois. Se a rotina usa A, X ou Y, ela mesma deve salvá-los (`PHA` … `PLA`), como no exemplo 14.
