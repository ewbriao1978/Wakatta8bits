# 5. Referência do conjunto de instruções (ISA)

> Arquivo **gerado** por `node tools/gerar-docs-isa.mjs` a partir de `src/core/isa.js` — a mesma tabela usada pela CPU, pelo assembler e pelo desmontador. Não edite à mão.

A Wakatta8bits tem **64 instruções** e **14 modos de endereçamento**, que combinados geram **189 opcodes** ($00–$BC). Os opcodes são numerados em sequência, na ordem da tabela: `$00` é BRK, de propósito, para que saltar para memória vazia pare a máquina. Os opcodes de $BD a $FF são inválidos e a CPU para com uma mensagem de erro.

## Regra de ciclos

Cada instrução custa:

- **1 ciclo por byte** da instrução (busca do opcode e dos operandos);
- **+1 ciclo por byte de ponteiro** lido nos modos indiretos;
- **+1 ciclo** por acesso ao dado na memória (**+2** em instruções que leem e escrevem, como INC e ASL);
- ciclos extras fixos para acessos à pilha (PHA/PLA +1, JSR/RTS +2, RTI +3);
- **desvio tomado: +1 ciclo**; entrada em interrupção (NMI/IRQ): **7 ciclos**; DMA da OAM: **512 ciclos**.

Um quadro tem 114 ciclos × 262 linhas = **29868 ciclos**, 60 vezes por segundo (clock efetivo de 1.792.080 Hz).

## Modos de endereçamento

| Modo | Sintaxe | Bytes | Exemplo | Descrição |
|---|---|---|---|---|
| Implícito | (nenhuma) | 1 | `INX` | O operando está implícito na instrução. |
| Acumulador | `A` | 1 | `ASL A` | Opera sobre o acumulador A. |
| Imediato | `#n` | 2 | `LDA #$10` | O operando é o próprio byte seguinte. |
| Página zero | `zp` | 2 | `LDA $10` | Endereço de 8 bits ($00xx): instrução menor e mais rápida. |
| Página zero indexado por X | `zp,X` | 2 | `LDA $10,X` | Endereço ($zp + X) & $FF — fica na página zero. |
| Página zero indexado por Y | `zp,Y` | 2 | `LDX $10,Y` | Endereço ($zp + Y) & $FF. |
| Absoluto | `end` | 3 | `LDA $3000` | Endereço completo de 16 bits. |
| Absoluto indexado por X | `end,X` | 3 | `LDA $3000,X` | Endereço + X. |
| Absoluto indexado por Y | `end,Y` | 3 | `LDA $3000,Y` | Endereço + Y. |
| Indireto (só JMP) | `(end)` | 3 | `JMP ($0300)` | Lê o destino (16 bits) no endereço dado. |
| Indireto pré-indexado por X | `(zp,X)` | 2 | `LDA ($20,X)` | Ponteiro na página zero em ($zp + X); lê o dado no endereço apontado. |
| Indireto pós-indexado por Y | `(zp),Y` | 2 | `LDA ($20),Y` | Ponteiro na página zero em $zp; dado em (ponteiro + Y). Ideal para percorrer vetores. |
| Relativo (desvios) | `rótulo` | 2 | `BNE laco` | Deslocamento com sinal (−128..127) a partir da instrução seguinte. |
| Relativo à pilha (melhoria didática) | `n,S` | 2 | `LDA 3,S` | Endereço $0100 + SP + n: acessa parâmetros e variáveis locais na pilha (usado pelo compilador C). Não existe no 6502. |

## Flags (registrador P)

| Bit | Flag | Significado |
|---|---|---|
| 7 | N | Negativo: cópia do bit 7 do resultado |
| 6 | V | Overflow: resultado com sinal não coube em 8 bits (ADD/ADC/SUB/SBC), ou bit 6 do operando (BIT) |
| 2 | I | Interrupções IRQ mascaradas (1 = ignorar IRQ). A NMI não pode ser mascarada |
| 1 | Z | Zero: o resultado foi zero |
| 0 | C | Carry: "vai-um" na soma; "não houve empréstimo" na subtração e comparação; bit que saiu nos deslocamentos |

## Instruções por grupo

### Controle

#### BRK

Ponto de parada: interrompe a execução para o depurador. Executar de novo continua após o BRK. O opcode $00 é BRK: saltar para memória vazia para a máquina. — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `BRK` | $00 | 1 | 1 |

#### NOP

Nenhuma operação. — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `NOP` | $01 | 1 | 1 |

#### HLT

Para a CPU definitivamente (fim do programa). Extra didático: não existe no 6502. — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `HLT` | $02 | 1 | 1 |

#### WAI

Espera: a CPU dorme até o início do próximo VBlank ou uma interrupção. Usada para sincronizar jogos a 60 quadros/s. — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `WAI` | $03 | 1 | 1 |


### Carga

#### LDA

A ← M — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `LDA #n` | $04 | 2 | 2 |
| Página zero | `LDA zp` | $05 | 2 | 3 |
| Página zero indexado por X | `LDA zp,X` | $06 | 2 | 3 |
| Absoluto | `LDA end` | $07 | 3 | 4 |
| Absoluto indexado por X | `LDA end,X` | $08 | 3 | 4 |
| Absoluto indexado por Y | `LDA end,Y` | $09 | 3 | 4 |
| Indireto pré-indexado por X | `LDA (zp,X)` | $0A | 2 | 5 |
| Indireto pós-indexado por Y | `LDA (zp),Y` | $0B | 2 | 5 |
| Relativo à pilha (melhoria didática) | `LDA n,S` | $0C | 2 | 3 |

#### LDX

X ← M — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `LDX #n` | $0D | 2 | 2 |
| Página zero | `LDX zp` | $0E | 2 | 3 |
| Página zero indexado por Y | `LDX zp,Y` | $0F | 2 | 3 |
| Absoluto | `LDX end` | $10 | 3 | 4 |
| Absoluto indexado por Y | `LDX end,Y` | $11 | 3 | 4 |

#### LDY

Y ← M — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `LDY #n` | $12 | 2 | 2 |
| Página zero | `LDY zp` | $13 | 2 | 3 |
| Página zero indexado por X | `LDY zp,X` | $14 | 2 | 3 |
| Absoluto | `LDY end` | $15 | 3 | 4 |
| Absoluto indexado por X | `LDY end,X` | $16 | 3 | 4 |


### Armazenamento

#### STA

M ← A — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Página zero | `STA zp` | $17 | 2 | 3 |
| Página zero indexado por X | `STA zp,X` | $18 | 2 | 3 |
| Absoluto | `STA end` | $19 | 3 | 4 |
| Absoluto indexado por X | `STA end,X` | $1A | 3 | 4 |
| Absoluto indexado por Y | `STA end,Y` | $1B | 3 | 4 |
| Indireto pré-indexado por X | `STA (zp,X)` | $1C | 2 | 5 |
| Indireto pós-indexado por Y | `STA (zp),Y` | $1D | 2 | 5 |
| Relativo à pilha (melhoria didática) | `STA n,S` | $1E | 2 | 3 |

#### STX

M ← X — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Página zero | `STX zp` | $1F | 2 | 3 |
| Página zero indexado por Y | `STX zp,Y` | $20 | 2 | 3 |
| Absoluto | `STX end` | $21 | 3 | 4 |

#### STY

M ← Y — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Página zero | `STY zp` | $22 | 2 | 3 |
| Página zero indexado por X | `STY zp,X` | $23 | 2 | 3 |
| Absoluto | `STY end` | $24 | 3 | 4 |

#### STZ

M ← 0 — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Página zero | `STZ zp` | $25 | 2 | 3 |
| Página zero indexado por X | `STZ zp,X` | $26 | 2 | 3 |
| Absoluto | `STZ end` | $27 | 3 | 4 |
| Absoluto indexado por X | `STZ end,X` | $28 | 3 | 4 |


### Transferência

#### TAX

X ← A — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `TAX` | $29 | 1 | 1 |

#### TAY

Y ← A — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `TAY` | $2A | 1 | 1 |

#### TXA

A ← X — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `TXA` | $2B | 1 | 1 |

#### TYA

A ← Y — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `TYA` | $2C | 1 | 1 |

#### TSX

X ← SP — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `TSX` | $2D | 1 | 1 |

#### TXS

SP ← X — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `TXS` | $2E | 1 | 1 |


### Pilha

#### PHA

Empilha A: M[$0100+SP] ← A; SP ← SP−1 — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `PHA` | $2F | 1 | 2 |

#### PHP

Empilha P — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `PHP` | $30 | 1 | 2 |

#### PHX

Empilha X — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `PHX` | $31 | 1 | 2 |

#### PHY

Empilha Y — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `PHY` | $32 | 1 | 2 |

#### PLA

Desempilha em A: SP ← SP+1; A ← M[$0100+SP] — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `PLA` | $33 | 1 | 2 |

#### PLP

Desempilha em P — flags afetadas: **N V I Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `PLP` | $34 | 1 | 2 |

#### PLX

Desempilha em X — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `PLX` | $35 | 1 | 2 |

#### PLY

Desempilha em Y — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `PLY` | $36 | 1 | 2 |


### Aritmética

#### ADD

A ← A + M (ignora o carry de entrada). Extra didático. — flags afetadas: **N V Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `ADD #n` | $37 | 2 | 2 |
| Página zero | `ADD zp` | $38 | 2 | 3 |
| Página zero indexado por X | `ADD zp,X` | $39 | 2 | 3 |
| Absoluto | `ADD end` | $3A | 3 | 4 |
| Absoluto indexado por X | `ADD end,X` | $3B | 3 | 4 |
| Absoluto indexado por Y | `ADD end,Y` | $3C | 3 | 4 |
| Indireto pré-indexado por X | `ADD (zp,X)` | $3D | 2 | 5 |
| Indireto pós-indexado por Y | `ADD (zp),Y` | $3E | 2 | 5 |
| Relativo à pilha (melhoria didática) | `ADD n,S` | $3F | 2 | 3 |

#### ADC

A ← A + M + C — flags afetadas: **N V Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `ADC #n` | $40 | 2 | 2 |
| Página zero | `ADC zp` | $41 | 2 | 3 |
| Página zero indexado por X | `ADC zp,X` | $42 | 2 | 3 |
| Absoluto | `ADC end` | $43 | 3 | 4 |
| Absoluto indexado por X | `ADC end,X` | $44 | 3 | 4 |
| Absoluto indexado por Y | `ADC end,Y` | $45 | 3 | 4 |
| Indireto pré-indexado por X | `ADC (zp,X)` | $46 | 2 | 5 |
| Indireto pós-indexado por Y | `ADC (zp),Y` | $47 | 2 | 5 |
| Relativo à pilha (melhoria didática) | `ADC n,S` | $48 | 2 | 3 |

#### SUB

A ← A − M (ignora o empréstimo de entrada). C=1 se não houve empréstimo. Extra didático. — flags afetadas: **N V Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `SUB #n` | $49 | 2 | 2 |
| Página zero | `SUB zp` | $4A | 2 | 3 |
| Página zero indexado por X | `SUB zp,X` | $4B | 2 | 3 |
| Absoluto | `SUB end` | $4C | 3 | 4 |
| Absoluto indexado por X | `SUB end,X` | $4D | 3 | 4 |
| Absoluto indexado por Y | `SUB end,Y` | $4E | 3 | 4 |
| Indireto pré-indexado por X | `SUB (zp,X)` | $4F | 2 | 5 |
| Indireto pós-indexado por Y | `SUB (zp),Y` | $50 | 2 | 5 |
| Relativo à pilha (melhoria didática) | `SUB n,S` | $51 | 2 | 3 |

#### SBC

A ← A − M − (1−C) — flags afetadas: **N V Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `SBC #n` | $52 | 2 | 2 |
| Página zero | `SBC zp` | $53 | 2 | 3 |
| Página zero indexado por X | `SBC zp,X` | $54 | 2 | 3 |
| Absoluto | `SBC end` | $55 | 3 | 4 |
| Absoluto indexado por X | `SBC end,X` | $56 | 3 | 4 |
| Absoluto indexado por Y | `SBC end,Y` | $57 | 3 | 4 |
| Indireto pré-indexado por X | `SBC (zp,X)` | $58 | 2 | 5 |
| Indireto pós-indexado por Y | `SBC (zp),Y` | $59 | 2 | 5 |
| Relativo à pilha (melhoria didática) | `SBC n,S` | $5A | 2 | 3 |


### Lógica

#### AND

A ← A AND M — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `AND #n` | $5B | 2 | 2 |
| Página zero | `AND zp` | $5C | 2 | 3 |
| Página zero indexado por X | `AND zp,X` | $5D | 2 | 3 |
| Absoluto | `AND end` | $5E | 3 | 4 |
| Absoluto indexado por X | `AND end,X` | $5F | 3 | 4 |
| Absoluto indexado por Y | `AND end,Y` | $60 | 3 | 4 |
| Indireto pré-indexado por X | `AND (zp,X)` | $61 | 2 | 5 |
| Indireto pós-indexado por Y | `AND (zp),Y` | $62 | 2 | 5 |
| Relativo à pilha (melhoria didática) | `AND n,S` | $63 | 2 | 3 |

#### ORA

A ← A OR M — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `ORA #n` | $64 | 2 | 2 |
| Página zero | `ORA zp` | $65 | 2 | 3 |
| Página zero indexado por X | `ORA zp,X` | $66 | 2 | 3 |
| Absoluto | `ORA end` | $67 | 3 | 4 |
| Absoluto indexado por X | `ORA end,X` | $68 | 3 | 4 |
| Absoluto indexado por Y | `ORA end,Y` | $69 | 3 | 4 |
| Indireto pré-indexado por X | `ORA (zp,X)` | $6A | 2 | 5 |
| Indireto pós-indexado por Y | `ORA (zp),Y` | $6B | 2 | 5 |
| Relativo à pilha (melhoria didática) | `ORA n,S` | $6C | 2 | 3 |

#### EOR

A ← A XOR M — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `EOR #n` | $6D | 2 | 2 |
| Página zero | `EOR zp` | $6E | 2 | 3 |
| Página zero indexado por X | `EOR zp,X` | $6F | 2 | 3 |
| Absoluto | `EOR end` | $70 | 3 | 4 |
| Absoluto indexado por X | `EOR end,X` | $71 | 3 | 4 |
| Absoluto indexado por Y | `EOR end,Y` | $72 | 3 | 4 |
| Indireto pré-indexado por X | `EOR (zp,X)` | $73 | 2 | 5 |
| Indireto pós-indexado por Y | `EOR (zp),Y` | $74 | 2 | 5 |
| Relativo à pilha (melhoria didática) | `EOR n,S` | $75 | 2 | 3 |

#### BIT

Z ← (A AND M)=0; N ← M7; V ← M6 (no modo imediato só Z muda) — flags afetadas: **N V Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `BIT #n` | $76 | 2 | 2 |
| Página zero | `BIT zp` | $77 | 2 | 3 |
| Absoluto | `BIT end` | $78 | 3 | 4 |


### Comparação

#### CMP

Calcula A − M e ajusta flags (C=1 se A ≥ M sem sinal) — flags afetadas: **N Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `CMP #n` | $79 | 2 | 2 |
| Página zero | `CMP zp` | $7A | 2 | 3 |
| Página zero indexado por X | `CMP zp,X` | $7B | 2 | 3 |
| Absoluto | `CMP end` | $7C | 3 | 4 |
| Absoluto indexado por X | `CMP end,X` | $7D | 3 | 4 |
| Absoluto indexado por Y | `CMP end,Y` | $7E | 3 | 4 |
| Indireto pré-indexado por X | `CMP (zp,X)` | $7F | 2 | 5 |
| Indireto pós-indexado por Y | `CMP (zp),Y` | $80 | 2 | 5 |
| Relativo à pilha (melhoria didática) | `CMP n,S` | $81 | 2 | 3 |

#### CPX

Calcula X − M e ajusta flags — flags afetadas: **N Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `CPX #n` | $82 | 2 | 2 |
| Página zero | `CPX zp` | $83 | 2 | 3 |
| Absoluto | `CPX end` | $84 | 3 | 4 |

#### CPY

Calcula Y − M e ajusta flags — flags afetadas: **N Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Imediato | `CPY #n` | $85 | 2 | 2 |
| Página zero | `CPY zp` | $86 | 2 | 3 |
| Absoluto | `CPY end` | $87 | 3 | 4 |


### Incremento

#### INC

M ← M + 1 (ou A, no modo acumulador) — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Acumulador | `INC A` | $88 | 1 | 1 |
| Página zero | `INC zp` | $89 | 2 | 4 |
| Página zero indexado por X | `INC zp,X` | $8A | 2 | 4 |
| Absoluto | `INC end` | $8B | 3 | 5 |
| Absoluto indexado por X | `INC end,X` | $8C | 3 | 5 |

#### DEC

M ← M − 1 (ou A) — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Acumulador | `DEC A` | $8D | 1 | 1 |
| Página zero | `DEC zp` | $8E | 2 | 4 |
| Página zero indexado por X | `DEC zp,X` | $8F | 2 | 4 |
| Absoluto | `DEC end` | $90 | 3 | 5 |
| Absoluto indexado por X | `DEC end,X` | $91 | 3 | 5 |

#### INX

X ← X + 1 — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `INX` | $92 | 1 | 1 |

#### INY

Y ← Y + 1 — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `INY` | $93 | 1 | 1 |

#### DEX

X ← X − 1 — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `DEX` | $94 | 1 | 1 |

#### DEY

Y ← Y − 1 — flags afetadas: **N Z**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `DEY` | $95 | 1 | 1 |


### Deslocamento

#### ASL

C ← b7; M ← M << 1 — flags afetadas: **N Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Acumulador | `ASL A` | $96 | 1 | 1 |
| Página zero | `ASL zp` | $97 | 2 | 4 |
| Página zero indexado por X | `ASL zp,X` | $98 | 2 | 4 |
| Absoluto | `ASL end` | $99 | 3 | 5 |
| Absoluto indexado por X | `ASL end,X` | $9A | 3 | 5 |

#### LSR

C ← b0; M ← M >> 1 — flags afetadas: **N Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Acumulador | `LSR A` | $9B | 1 | 1 |
| Página zero | `LSR zp` | $9C | 2 | 4 |
| Página zero indexado por X | `LSR zp,X` | $9D | 2 | 4 |
| Absoluto | `LSR end` | $9E | 3 | 5 |
| Absoluto indexado por X | `LSR end,X` | $9F | 3 | 5 |

#### ROL

Rotação à esquerda através do carry — flags afetadas: **N Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Acumulador | `ROL A` | $A0 | 1 | 1 |
| Página zero | `ROL zp` | $A1 | 2 | 4 |
| Página zero indexado por X | `ROL zp,X` | $A2 | 2 | 4 |
| Absoluto | `ROL end` | $A3 | 3 | 5 |
| Absoluto indexado por X | `ROL end,X` | $A4 | 3 | 5 |

#### ROR

Rotação à direita através do carry — flags afetadas: **N Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Acumulador | `ROR A` | $A5 | 1 | 1 |
| Página zero | `ROR zp` | $A6 | 2 | 4 |
| Página zero indexado por X | `ROR zp,X` | $A7 | 2 | 4 |
| Absoluto | `ROR end` | $A8 | 3 | 5 |
| Absoluto indexado por X | `ROR end,X` | $A9 | 3 | 5 |


### Desvio

#### JMP

PC ← endereço — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Absoluto | `JMP end` | $AA | 3 | 3 |
| Indireto (só JMP) | `JMP (end)` | $AB | 3 | 5 |

#### BEQ

Desvia se Z=1 (igual / zero) — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Relativo (desvios) | `BEQ rótulo` | $AF | 2 | 2 (+1 se desviar) |

#### BNE

Desvia se Z=0 (diferente) — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Relativo (desvios) | `BNE rótulo` | $B0 | 2 | 2 (+1 se desviar) |

#### BCS

Desvia se C=1 (≥ sem sinal) — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Relativo (desvios) | `BCS rótulo` | $B1 | 2 | 2 (+1 se desviar) |

#### BCC

Desvia se C=0 (< sem sinal) — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Relativo (desvios) | `BCC rótulo` | $B2 | 2 | 2 (+1 se desviar) |

#### BMI

Desvia se N=1 (negativo) — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Relativo (desvios) | `BMI rótulo` | $B3 | 2 | 2 (+1 se desviar) |

#### BPL

Desvia se N=0 (positivo) — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Relativo (desvios) | `BPL rótulo` | $B4 | 2 | 2 (+1 se desviar) |

#### BVS

Desvia se V=1 (overflow) — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Relativo (desvios) | `BVS rótulo` | $B5 | 2 | 2 (+1 se desviar) |

#### BVC

Desvia se V=0 — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Relativo (desvios) | `BVC rótulo` | $B6 | 2 | 2 (+1 se desviar) |

#### BRA

Desvio relativo incondicional — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Relativo (desvios) | `BRA rótulo` | $B7 | 2 | 2 (+1 se desviar) |


### Subrotina

#### JSR

Empilha o endereço de retorno (byte alto, depois baixo) e salta. Retorno = endereço da instrução seguinte (o 6502 empilha retorno−1). — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Absoluto | `JSR end` | $AC | 3 | 5 |

#### RTS

Desempilha o endereço de retorno (baixo, depois alto) e salta para ele. — não altera flags.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `RTS` | $AD | 1 | 3 |

#### RTI

Retorno de interrupção: desempilha P e depois PC. — flags afetadas: **N V I Z C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `RTI` | $AE | 1 | 4 |


### Flags

#### CLC

C ← 0 — flags afetadas: **C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `CLC` | $B8 | 1 | 1 |

#### SEC

C ← 1 — flags afetadas: **C**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `SEC` | $B9 | 1 | 1 |

#### CLI

I ← 0 (habilita IRQ) — flags afetadas: **I**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `CLI` | $BA | 1 | 1 |

#### SEI

I ← 1 (mascara IRQ) — flags afetadas: **I**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `SEI` | $BB | 1 | 1 |

#### CLV

V ← 0 — flags afetadas: **V**.

| Modo | Sintaxe | Opcode | Bytes | Ciclos |
|---|---|---|---|---|
| Implícito | `CLV` | $BC | 1 | 1 |

## Apelidos aceitos pelo assembler

Para compatibilidade com programas da v0.1: `PUSH` = `PHA`, `POP` = `PLA`, `JZ` = `BEQ`, `JNZ` = `BNE`, `JC` = `BCS`, `JNC` = `BCC`.

## Tabela de opcodes (ordem numérica)

| Opcode | Instrução | Modo | Bytes | Ciclos |
|---|---|---|---|---|
| $00 | BRK | Implícito | 1 | 1 |
| $01 | NOP | Implícito | 1 | 1 |
| $02 | HLT | Implícito | 1 | 1 |
| $03 | WAI | Implícito | 1 | 1 |
| $04 | LDA | Imediato | 2 | 2 |
| $05 | LDA | Página zero | 2 | 3 |
| $06 | LDA | Página zero indexado por X | 2 | 3 |
| $07 | LDA | Absoluto | 3 | 4 |
| $08 | LDA | Absoluto indexado por X | 3 | 4 |
| $09 | LDA | Absoluto indexado por Y | 3 | 4 |
| $0A | LDA | Indireto pré-indexado por X | 2 | 5 |
| $0B | LDA | Indireto pós-indexado por Y | 2 | 5 |
| $0C | LDA | Relativo à pilha (melhoria didática) | 2 | 3 |
| $0D | LDX | Imediato | 2 | 2 |
| $0E | LDX | Página zero | 2 | 3 |
| $0F | LDX | Página zero indexado por Y | 2 | 3 |
| $10 | LDX | Absoluto | 3 | 4 |
| $11 | LDX | Absoluto indexado por Y | 3 | 4 |
| $12 | LDY | Imediato | 2 | 2 |
| $13 | LDY | Página zero | 2 | 3 |
| $14 | LDY | Página zero indexado por X | 2 | 3 |
| $15 | LDY | Absoluto | 3 | 4 |
| $16 | LDY | Absoluto indexado por X | 3 | 4 |
| $17 | STA | Página zero | 2 | 3 |
| $18 | STA | Página zero indexado por X | 2 | 3 |
| $19 | STA | Absoluto | 3 | 4 |
| $1A | STA | Absoluto indexado por X | 3 | 4 |
| $1B | STA | Absoluto indexado por Y | 3 | 4 |
| $1C | STA | Indireto pré-indexado por X | 2 | 5 |
| $1D | STA | Indireto pós-indexado por Y | 2 | 5 |
| $1E | STA | Relativo à pilha (melhoria didática) | 2 | 3 |
| $1F | STX | Página zero | 2 | 3 |
| $20 | STX | Página zero indexado por Y | 2 | 3 |
| $21 | STX | Absoluto | 3 | 4 |
| $22 | STY | Página zero | 2 | 3 |
| $23 | STY | Página zero indexado por X | 2 | 3 |
| $24 | STY | Absoluto | 3 | 4 |
| $25 | STZ | Página zero | 2 | 3 |
| $26 | STZ | Página zero indexado por X | 2 | 3 |
| $27 | STZ | Absoluto | 3 | 4 |
| $28 | STZ | Absoluto indexado por X | 3 | 4 |
| $29 | TAX | Implícito | 1 | 1 |
| $2A | TAY | Implícito | 1 | 1 |
| $2B | TXA | Implícito | 1 | 1 |
| $2C | TYA | Implícito | 1 | 1 |
| $2D | TSX | Implícito | 1 | 1 |
| $2E | TXS | Implícito | 1 | 1 |
| $2F | PHA | Implícito | 1 | 2 |
| $30 | PHP | Implícito | 1 | 2 |
| $31 | PHX | Implícito | 1 | 2 |
| $32 | PHY | Implícito | 1 | 2 |
| $33 | PLA | Implícito | 1 | 2 |
| $34 | PLP | Implícito | 1 | 2 |
| $35 | PLX | Implícito | 1 | 2 |
| $36 | PLY | Implícito | 1 | 2 |
| $37 | ADD | Imediato | 2 | 2 |
| $38 | ADD | Página zero | 2 | 3 |
| $39 | ADD | Página zero indexado por X | 2 | 3 |
| $3A | ADD | Absoluto | 3 | 4 |
| $3B | ADD | Absoluto indexado por X | 3 | 4 |
| $3C | ADD | Absoluto indexado por Y | 3 | 4 |
| $3D | ADD | Indireto pré-indexado por X | 2 | 5 |
| $3E | ADD | Indireto pós-indexado por Y | 2 | 5 |
| $3F | ADD | Relativo à pilha (melhoria didática) | 2 | 3 |
| $40 | ADC | Imediato | 2 | 2 |
| $41 | ADC | Página zero | 2 | 3 |
| $42 | ADC | Página zero indexado por X | 2 | 3 |
| $43 | ADC | Absoluto | 3 | 4 |
| $44 | ADC | Absoluto indexado por X | 3 | 4 |
| $45 | ADC | Absoluto indexado por Y | 3 | 4 |
| $46 | ADC | Indireto pré-indexado por X | 2 | 5 |
| $47 | ADC | Indireto pós-indexado por Y | 2 | 5 |
| $48 | ADC | Relativo à pilha (melhoria didática) | 2 | 3 |
| $49 | SUB | Imediato | 2 | 2 |
| $4A | SUB | Página zero | 2 | 3 |
| $4B | SUB | Página zero indexado por X | 2 | 3 |
| $4C | SUB | Absoluto | 3 | 4 |
| $4D | SUB | Absoluto indexado por X | 3 | 4 |
| $4E | SUB | Absoluto indexado por Y | 3 | 4 |
| $4F | SUB | Indireto pré-indexado por X | 2 | 5 |
| $50 | SUB | Indireto pós-indexado por Y | 2 | 5 |
| $51 | SUB | Relativo à pilha (melhoria didática) | 2 | 3 |
| $52 | SBC | Imediato | 2 | 2 |
| $53 | SBC | Página zero | 2 | 3 |
| $54 | SBC | Página zero indexado por X | 2 | 3 |
| $55 | SBC | Absoluto | 3 | 4 |
| $56 | SBC | Absoluto indexado por X | 3 | 4 |
| $57 | SBC | Absoluto indexado por Y | 3 | 4 |
| $58 | SBC | Indireto pré-indexado por X | 2 | 5 |
| $59 | SBC | Indireto pós-indexado por Y | 2 | 5 |
| $5A | SBC | Relativo à pilha (melhoria didática) | 2 | 3 |
| $5B | AND | Imediato | 2 | 2 |
| $5C | AND | Página zero | 2 | 3 |
| $5D | AND | Página zero indexado por X | 2 | 3 |
| $5E | AND | Absoluto | 3 | 4 |
| $5F | AND | Absoluto indexado por X | 3 | 4 |
| $60 | AND | Absoluto indexado por Y | 3 | 4 |
| $61 | AND | Indireto pré-indexado por X | 2 | 5 |
| $62 | AND | Indireto pós-indexado por Y | 2 | 5 |
| $63 | AND | Relativo à pilha (melhoria didática) | 2 | 3 |
| $64 | ORA | Imediato | 2 | 2 |
| $65 | ORA | Página zero | 2 | 3 |
| $66 | ORA | Página zero indexado por X | 2 | 3 |
| $67 | ORA | Absoluto | 3 | 4 |
| $68 | ORA | Absoluto indexado por X | 3 | 4 |
| $69 | ORA | Absoluto indexado por Y | 3 | 4 |
| $6A | ORA | Indireto pré-indexado por X | 2 | 5 |
| $6B | ORA | Indireto pós-indexado por Y | 2 | 5 |
| $6C | ORA | Relativo à pilha (melhoria didática) | 2 | 3 |
| $6D | EOR | Imediato | 2 | 2 |
| $6E | EOR | Página zero | 2 | 3 |
| $6F | EOR | Página zero indexado por X | 2 | 3 |
| $70 | EOR | Absoluto | 3 | 4 |
| $71 | EOR | Absoluto indexado por X | 3 | 4 |
| $72 | EOR | Absoluto indexado por Y | 3 | 4 |
| $73 | EOR | Indireto pré-indexado por X | 2 | 5 |
| $74 | EOR | Indireto pós-indexado por Y | 2 | 5 |
| $75 | EOR | Relativo à pilha (melhoria didática) | 2 | 3 |
| $76 | BIT | Imediato | 2 | 2 |
| $77 | BIT | Página zero | 2 | 3 |
| $78 | BIT | Absoluto | 3 | 4 |
| $79 | CMP | Imediato | 2 | 2 |
| $7A | CMP | Página zero | 2 | 3 |
| $7B | CMP | Página zero indexado por X | 2 | 3 |
| $7C | CMP | Absoluto | 3 | 4 |
| $7D | CMP | Absoluto indexado por X | 3 | 4 |
| $7E | CMP | Absoluto indexado por Y | 3 | 4 |
| $7F | CMP | Indireto pré-indexado por X | 2 | 5 |
| $80 | CMP | Indireto pós-indexado por Y | 2 | 5 |
| $81 | CMP | Relativo à pilha (melhoria didática) | 2 | 3 |
| $82 | CPX | Imediato | 2 | 2 |
| $83 | CPX | Página zero | 2 | 3 |
| $84 | CPX | Absoluto | 3 | 4 |
| $85 | CPY | Imediato | 2 | 2 |
| $86 | CPY | Página zero | 2 | 3 |
| $87 | CPY | Absoluto | 3 | 4 |
| $88 | INC | Acumulador | 1 | 1 |
| $89 | INC | Página zero | 2 | 4 |
| $8A | INC | Página zero indexado por X | 2 | 4 |
| $8B | INC | Absoluto | 3 | 5 |
| $8C | INC | Absoluto indexado por X | 3 | 5 |
| $8D | DEC | Acumulador | 1 | 1 |
| $8E | DEC | Página zero | 2 | 4 |
| $8F | DEC | Página zero indexado por X | 2 | 4 |
| $90 | DEC | Absoluto | 3 | 5 |
| $91 | DEC | Absoluto indexado por X | 3 | 5 |
| $92 | INX | Implícito | 1 | 1 |
| $93 | INY | Implícito | 1 | 1 |
| $94 | DEX | Implícito | 1 | 1 |
| $95 | DEY | Implícito | 1 | 1 |
| $96 | ASL | Acumulador | 1 | 1 |
| $97 | ASL | Página zero | 2 | 4 |
| $98 | ASL | Página zero indexado por X | 2 | 4 |
| $99 | ASL | Absoluto | 3 | 5 |
| $9A | ASL | Absoluto indexado por X | 3 | 5 |
| $9B | LSR | Acumulador | 1 | 1 |
| $9C | LSR | Página zero | 2 | 4 |
| $9D | LSR | Página zero indexado por X | 2 | 4 |
| $9E | LSR | Absoluto | 3 | 5 |
| $9F | LSR | Absoluto indexado por X | 3 | 5 |
| $A0 | ROL | Acumulador | 1 | 1 |
| $A1 | ROL | Página zero | 2 | 4 |
| $A2 | ROL | Página zero indexado por X | 2 | 4 |
| $A3 | ROL | Absoluto | 3 | 5 |
| $A4 | ROL | Absoluto indexado por X | 3 | 5 |
| $A5 | ROR | Acumulador | 1 | 1 |
| $A6 | ROR | Página zero | 2 | 4 |
| $A7 | ROR | Página zero indexado por X | 2 | 4 |
| $A8 | ROR | Absoluto | 3 | 5 |
| $A9 | ROR | Absoluto indexado por X | 3 | 5 |
| $AA | JMP | Absoluto | 3 | 3 |
| $AB | JMP | Indireto (só JMP) | 3 | 5 |
| $AC | JSR | Absoluto | 3 | 5 |
| $AD | RTS | Implícito | 1 | 3 |
| $AE | RTI | Implícito | 1 | 4 |
| $AF | BEQ | Relativo (desvios) | 2 | 2 |
| $B0 | BNE | Relativo (desvios) | 2 | 2 |
| $B1 | BCS | Relativo (desvios) | 2 | 2 |
| $B2 | BCC | Relativo (desvios) | 2 | 2 |
| $B3 | BMI | Relativo (desvios) | 2 | 2 |
| $B4 | BPL | Relativo (desvios) | 2 | 2 |
| $B5 | BVS | Relativo (desvios) | 2 | 2 |
| $B6 | BVC | Relativo (desvios) | 2 | 2 |
| $B7 | BRA | Relativo (desvios) | 2 | 2 |
| $B8 | CLC | Implícito | 1 | 1 |
| $B9 | SEC | Implícito | 1 | 1 |
| $BA | CLI | Implícito | 1 | 1 |
| $BB | SEI | Implícito | 1 | 1 |
| $BC | CLV | Implícito | 1 | 1 |

## Registradores de E/S predefinidos no assembler

Todos estes nomes podem ser usados diretamente no Assembly (`STA CONSOLE_CHAR`).

| Nome | Endereço |
|---|---|
| `PPU_CTRL` | $6000 |
| `PPU_MASK` | $6001 |
| `PPU_STATUS` | $6002 |
| `OAM_ADDR` | $6003 |
| `OAM_DATA` | $6004 |
| `SCROLL_X` | $6005 |
| `SCROLL_XH` | $6006 |
| `SCROLL_Y` | $6007 |
| `SCROLL_YH` | $6008 |
| `VRAM_ADDR_HI` | $6009 |
| `VRAM_ADDR_LO` | $600A |
| `VRAM_DATA` | $600B |
| `OAM_DMA` | $600C |
| `SPLIT_Y` | $600D |
| `COL_A` | $600E |
| `COL_B` | $600F |
| `BMP_X` | $6010 |
| `BMP_Y` | $6011 |
| `BMP_COLOR` | $6012 |
| `BMP_FILL` | $6013 |
| `VRAM_INC` | $6014 |
| `APU_P1` | $6040 |
| `APU_P2` | $6048 |
| `APU_TRI` | $6050 |
| `APU_NOISE` | $6058 |
| `APU_ENABLE` | $6060 |
| `APU_MASTER` | $6061 |
| `PAD1` | $6080 |
| `PAD1_PRESS` | $6081 |
| `PAD1_REL` | $6082 |
| `PAD2` | $6083 |
| `PAD2_PRESS` | $6084 |
| `PAD2_REL` | $6085 |
| `KEY_CHAR` | $6086 |
| `FRAME_LO` | $6090 |
| `FRAME_HI` | $6091 |
| `RNG` | $6092 |
| `CONSOLE_CHAR` | $6094 |
| `PRINT_U8` | $6095 |
| `PRINT_LO` | $6096 |
| `PRINT_HI` | $6097 |
| `VEC_NMI` | $FFFA |
| `VEC_RESET` | $FFFC |
| `VEC_IRQ` | $FFFE |

## Mapa de memória

| Faixa | Região | Uso |
|---|---|---|
| $0000–$00FF | Página zero | Variáveis rápidas e ponteiros (modos zp, (zp),Y). O runtime C usa $00–$1F. |
| $0100–$01FF | Pilha | Pilha de hardware. SP aponta para a próxima posição livre ($0100+SP). |
| $0200–$02FF | Cópia da OAM | Convenção: 64 sprites × 4 bytes enviados à PPU por DMA (OAM_DMA ← $02). |
| $0300–$5FFF | RAM geral | Dados do programa. Variáveis globais do Wakatta C começam em $0300. |
| $6000–$603F | PPU | Registradores do hardware gráfico. |
| $6040–$607F | APU | Registradores do hardware sonoro. |
| $6080–$608F | Entrada | Controles e teclado. |
| $6090–$60FF | Sistema | Contador de quadros, gerador aleatório, console de depuração. |
| $6100–$7FFF | Reservado | Não mapeado: leitura devolve 0; escrita é ignorada e gera aviso. |
| $8000–$FFF9 | ROM | Programa e dados constantes. Escritas são bloqueadas e geram aviso. |
| $FFFA–$FFFF | Vetores | $FFFA NMI · $FFFC RESET · $FFFE IRQ (endereços de 16 bits). |
