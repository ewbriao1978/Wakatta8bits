# 4. A CPU

## Registradores

| Registrador | Bits | Função |
|---|---|---|
| **A** | 8 | acumulador: resultado das operações aritméticas e lógicas |
| **X** | 8 | índice: contadores e deslocamentos (`LDA tabela,X`) |
| **Y** | 8 | índice: deslocamentos e ponteiros (`LDA (ptr),Y`) |
| **SP** | 8 | ponteiro de pilha: a pilha ocupa $0100–$01FF; o topo livre é $0100+SP |
| **PC** | 16 | contador de programa: endereço da próxima instrução |
| **P** | 8 | estado (flags) N V – – – I Z C |

## Flags

| Flag | Liga quando… | Usada por |
|---|---|---|
| **N** (negativo) | bit 7 do resultado é 1 | BMI, BPL |
| **V** (overflow) | soma/subtração com sinal saiu de −128..127 | BVS, BVC |
| **I** (interrupção) | IRQs mascaradas (SEI/CLI) | — |
| **Z** (zero) | o resultado é zero | BEQ, BNE |
| **C** (carry) | vai-um na soma; sem empréstimo na subtração/comparação; bit expulso nos deslocamentos | BCS, BCC, ADC, SBC, ROL, ROR |

### Comparações

`CMP M` calcula `A − M` sem guardar o resultado:

| Situação (sem sinal) | Z | C | Desvio |
|---|---|---|---|
| A = M | 1 | 1 | BEQ |
| A ≠ M | 0 | – | BNE |
| A ≥ M | – | 1 | BCS |
| A < M | 0 | 0 | BCC |

O exemplo **03 — Comparações, flags e desvios** demonstra os três casos.

## Modos de endereçamento

Os 14 modos estão detalhados no capítulo 5. Os mais importantes para começar:

| Modo | Exemplo | Significado |
|---|---|---|
| Imediato | `LDA #5` | A ← 5 |
| Página zero | `LDA $10` | A ← M[$0010] (2 bytes, mais rápido) |
| Absoluto | `LDA $3000` | A ← M[$3000] |
| Indexado | `LDA $3000,X` | A ← M[$3000 + X] |
| Indireto indexado | `LDA ($20),Y` | A ← M[(ponteiro em $20/$21) + Y] |
| Relativo à pilha | `LDA 3,S` | A ← M[$0100 + SP + 3] |

O assembler escolhe sozinho entre página zero e absoluto quando o endereço é conhecido e menor que $100.

## Reset e vetores

Ao ligar ou no botão **Reset**, a CPU:

1. zera A, X e Y, coloca SP = $FF e liga a flag I;
2. lê o endereço de 16 bits em **$FFFC/$FFFD** (vetor de RESET) e começa a executar ali.

Se o seu programa não define os vetores, o assembler aponta o RESET para o rótulo `inicio` (ou para o início da ROM, $8000).

| Vetor | Endereço | Quando é usado |
|---|---|---|
| NMI | $FFFA | início do VBlank, se `PPU_CTRL` bit 7 = 1 |
| RESET | $FFFC | ao ligar / Reset |
| IRQ | $FFFE | interrupção mascarável (nenhum dispositivo a gera nesta versão) |

## Instruções extras (melhorias didáticas)

Além de um conjunto parecido com o do 6502, a Wakatta8bits tem:

| Instrução | Por quê |
|---|---|
| `ADD`, `SUB` | somar/subtrair sem se preocupar com o carry de entrada (primeiras aulas) |
| `PHX`, `PHY`, `PLX`, `PLY` | salvar índices na pilha sem passar por A |
| `STZ` | gravar zero direto |
| `BRA` | desvio relativo incondicional |
| `HLT` | encerrar o programa de forma visível |
| `WAI` | dormir até o próximo VBlank (sincronizar jogos sem gastar ciclos) |
| modo `n,S` | acessar parâmetros e variáveis locais na pilha — essencial para o compilador C |

## Erros de execução

A CPU para e mostra a mensagem quando:

- encontra um **opcode inválido** ($BD–$FF);
- a **pilha estoura** (mais de 256 bytes empilhados) ou é **desempilhada vazia**.

`BRK` ($00) também para a execução, mas como um ponto de parada: clicar em Executar continua.
