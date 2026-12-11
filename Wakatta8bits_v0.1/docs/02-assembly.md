# 2. Wakatta Assembly

## Sintaxe
Uma instrução por linha. Comentários começam com `;` ou `//`. Rótulos terminam em `:`. Registradores e mnemônicos não diferenciam maiúsculas/minúsculas.

- Imediato: `LDA #25`
- Endereço absoluto: `LDA $3000` (leitura) ou `STA $3000` (escrita)
- Hexadecimal: `$FF` ou `0xFF`
- Decimal: `42`
- Diretivas: `.ORG`, `.BYTE`, `.WORD`

## Conjunto de instruções
| Grupo | Instruções | Descrição |
|---|---|---|
| Controle | NOP, HLT | Não faz nada / para |
| Carga | LDA, LDX, LDY | Carrega valor imediato |
| Armazenamento | STA, STX, STY | Armazena registrador em memória |
| Aritmética | ADD, ADC, SUB, INC, DEC | Operações inteiras de 8 bits |
| Lógica | AND, ORA, EOR, CMP | Operações bit a bit e comparação |
| Desvio | JMP, JZ, JNZ, JC, JNC | Saltos condicionais/incondicionais |
| Subrotina | JSR, RTS | Chamada e retorno |
| Pilha | PUSH, POP | Empilha/desempilha A |
| Índice | INX, DEX, INY, DEY | Incremento/decremento |
| Flags | CLC, SEC | Limpa/ativa carry |

## Exemplo comentado
```asm
; Calcula 9 + 4 e grava em $3000.
LDA #9       ; A recebe 9
ADD #4       ; A recebe A + 4
STA $3000    ; memória[$3000] recebe A
HLT          ; encerra
```

## Observação importante
Nesta versão, operandos de carga/aritmética são imediatos. `LDA $3000` lê memória e `STA $3000` grava. Saltos usam endereços de 16 bits. A implementação é intencionalmente compacta para apoiar a aprendizagem; consulte `src/cpu.js` e `src/assembler.js` para a semântica exata.
