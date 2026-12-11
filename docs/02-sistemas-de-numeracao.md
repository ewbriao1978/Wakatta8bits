# 2. Sistemas de numeração

Um computador de 8 bits guarda tudo em **bytes**: grupos de 8 dígitos binários (bits). Para programá-lo precisamos ler números em binário, hexadecimal e decimal com naturalidade.

## Binário

Cada bit vale uma potência de 2, da direita para a esquerda:

| bit | 7 | 6 | 5 | 4 | 3 | 2 | 1 | 0 |
|---|---|---|---|---|---|---|---|---|
| valor | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |

`%10100101` = 128 + 32 + 4 + 1 = **165**. Um byte vai de 0 (`%00000000`) a 255 (`%11111111`).

## Hexadecimal

Cada dígito hexadecimal (0–9, A–F) representa **4 bits** — por isso um byte cabe em exatamente dois dígitos:

| bin | hex | | bin | hex |
|---|---|---|---|---|
| 0000 | 0 | | 1000 | 8 |
| 0001 | 1 | | 1001 | 9 |
| 0010 | 2 | | 1010 | A |
| 0011 | 3 | | 1011 | B |
| 0100 | 4 | | 1100 | C |
| 0101 | 5 | | 1101 | D |
| 0110 | 6 | | 1110 | E |
| 0111 | 7 | | 1111 | F |

`%1010 0101` = `$A5` = 165. Endereços de 16 bits usam 4 dígitos: `$6094`.

## Como escrever números

| Notação | Assembly | Wakatta C |
|---|---|---|
| decimal | `100` | `100` |
| hexadecimal | `$64` ou `0x64` | `0x64` |
| binário | `%01100100` ou `0b01100100` | — (use hexadecimal) |
| octal | — | `0144` (zero à esquerda!) |
| caractere | `'A'` | `'A'` |

## Números negativos: complemento de dois

Com 8 bits, o mesmo padrão pode significar um número **sem sinal** (0–255) ou **com sinal** (−128 a 127). No complemento de dois, o bit 7 indica o sinal e

    −x = (NOT x) + 1

| byte | sem sinal | com sinal |
|---|---|---|
| `$00` | 0 | 0 |
| `$7F` | 127 | 127 |
| `$80` | 128 | −128 |
| `$FF` | 255 | −1 |

A CPU **não sabe** qual interpretação você quer: a soma é a mesma. Quem decide é o programa, olhando flags diferentes — **C** (carry) para sem sinal e **V** (overflow) e **N** (negativo) para com sinal.

## 16 bits em 8 bits: little-endian

A CPU trabalha com 8 bits, mas endereços têm 16. Valores de 16 bits ficam em dois bytes consecutivos, **byte baixo primeiro** (little-endian):

    .WORD $1234   →   $34, $12

No assembler, `<valor` dá o byte baixo e `>valor` o byte alto: `LDA #<$1234` carrega `$34`.

## Somas de 16 bits com carry

    CLC
    LDA a       ; byte baixo
    ADC b
    STA r
    LDA a+1     ; byte alto + vai-um
    ADC b+1
    STA r+1

É exatamente o que o compilador Wakatta C gera para `r = a + b;` com `int`.

## Exercícios

1. Converta para hexadecimal: 200, 31, 255, 1000.
2. Qual o valor com sinal de `$F0`? E de `$90`?
3. Qual é o resultado de `$F0 + $20` em 8 bits? Quais flags ficam ligadas?
4. No exemplo "01 — Registradores e flags", explique por que `$FF + 1` liga Z e C.
