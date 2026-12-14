# 7. Programando em Assembly

## Formato de uma linha

    rotulo:  MNEMONICO operando   ; comentário

- **Rótulos** terminam com `:` e marcam endereços. Rótulos que começam com `@` são **locais**: valem só até o próximo rótulo normal, então `@laco` pode se repetir em sub-rotinas diferentes.
- **Comentários** começam com `;` ou `//`.
- Maiúsculas e minúsculas são equivalentes nos mnemônicos e diretivas.

## Constantes e expressões

    VIDAS = 3              ; constante
    .EQU BASE, $40         ; outra forma
            LDA #VIDAS+1
            STA BASE*2
            LDA #<mensagem ; byte baixo do endereço
            LDX #>mensagem ; byte alto
    aqui:   JMP *          ; * é o endereço atual (laço infinito)

Operadores: `+ - * / %`, `& | ^ ~`, `<< >>`, parênteses, e os prefixos `<` (byte baixo) e `>` (byte alto).

Todos os registradores de E/S têm nomes predefinidos (`PPU_CTRL`, `BMP_COLOR`, `PAD1`, `CONSOLE_CHAR`…). A lista completa está no capítulo 5.

## Diretivas

| Diretiva | Exemplo | Efeito |
|---|---|---|
| `.ORG` | `.ORG $9000` | continua a montagem neste endereço |
| `.BYTE` | `.BYTE 1, $FF, 'A'` | bytes |
| `.WORD` | `.WORD inicio, $1234` | palavras de 16 bits (little-endian) |
| `.TEXT` | `.TEXT "OLA"` | texto sem terminador |
| `.ASCIIZ` | `.ASCIIZ "OLA"` | texto terminado em 0 |
| `.RES` | `.RES 10, 0` | reserva n bytes (com valor opcional) |
| `.ALIGN` | `.ALIGN 256` | avança até um múltiplo |
| `.EQU` | `.EQU N, 5` | define constante |
| `.LINE` | `.LINE 12` | associa o código seguinte a uma linha de C (usada pelo compilador) |

## Ponto de entrada e vetores

O programa começa em `$8000` por padrão. A execução inicia no rótulo **`inicio`** (se existir). Para tratar interrupções, defina os vetores no fim da ROM:

            .ORG $FFFA
            .WORD nmi, inicio, 0     ; NMI, RESET, IRQ

## Mensagens de erro

O assembler faz duas passagens e reúne **todos** os erros, com linha e coluna. Clique no erro para ir à linha.

| Mensagem | Significado |
|---|---|
| `Instrução desconhecida: "FOO"` | mnemônico inexistente |
| `STA não aceita o modo Imediato (#n). Modos válidos: …` | combinação inválida; a mensagem lista os modos aceitos |
| `Imediato 300 fora de −128..255` | imediato grande demais (use `#<valor` / `#>valor`) |
| `Rótulo duplicado: "x"` | o mesmo rótulo definido duas vezes |
| `Rótulo ou constante não definido: "x"` | símbolo inexistente |
| `Desvio para $xxxx fora do alcance … Use JMP.` | desvios relativos alcançam só −128..127 bytes |
| `Segmentos sobrepostos: …` | dois `.ORG` gravariam no mesmo lugar |
| `A constante "N" usa símbolo ainda não definido` | constantes (`=`, `.EQU`) precisam ser definidas antes do uso |

## Listagem

A aba **Listagem** mostra, para cada linha, o endereço e os bytes gerados:

    $8000  04 05       inicio: LDA #5

É a melhor forma de ver o **tamanho** de cada instrução e confirmar os opcodes do capítulo 5.

## Padrões úteis

**Laço com contador**

            LDX #10
    @laco:  ...
            DEX
            BNE @laco

**Percorrer um texto**

            LDX #0
    @c:     LDA msg,X
            BEQ @fim
            STA CONSOLE_CHAR
            INX
            BNE @c
    @fim:

**Sincronizar com o vídeo**

    laco:   WAI              ; dorme até o VBlank
            ...              ; atualiza o jogo
            JMP laco

Veja os exemplos 06 a 17 do modo Assembly. Todos os exemplos Assembly (01–17, inclusive os do modo Hardware) são explicados instrução por instrução no capítulo [27 — Os exemplos em Assembly, passo a passo](27-exemplos-assembly-passo-a-passo.md).
