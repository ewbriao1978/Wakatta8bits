# 27. Os exemplos em Assembly, passo a passo

Este capítulo acompanha, **um por um e no detalhe**, os 17 exemplos em Assembly da IDE: os exemplos 01 a 05 ficam no modo **Hardware** e os 06 a 17 no modo **Assembly**. O código dos exemplos fica limpo; as explicações longas ficam aqui. Na IDE, o botão **📖 Explicação**, ao lado da caixa de exemplos, abre a seção do exemplo aberto.

Como estudar cada exemplo:

1. Abra o exemplo e clique em **⚙ Compilar** (o programa é montado e carregado, parado em `$8000`).
2. Avance com **⏭ Passo** (F10) ou **⏯ Passo a passo** (F8) e acompanhe as abas **CPU** e **Memória**: o que mudou em cada instrução fica destacado. Para os exemplos gráficos, use **▶ Executar** (F5).
3. Leia aqui a seção correspondente e faça os experimentos ("Experimente").

A lista completa de instruções está no [capítulo 5](05-referencia-isa.md); a sintaxe do assembler, no [capítulo 7](07-assembly.md). Quem já programou os exemplos em C vai reconhecer aqui, "por baixo", o que as funções da biblioteca fazem (há uma ponte C ↔ Assembly em vários exemplos).

## Antes de tudo: como ler uma linha de Assembly

```asm
@laco:  LDA tabela,X    ; comentário
```

| Parte | Significado |
|---|---|
| `@laco:` | **rótulo**: um nome para este endereço. Com `@` é local (vale até o próximo rótulo sem `@`) |
| `LDA` | **mnemônico**: a instrução (aqui, "carregar em A") |
| `tabela,X` | **operando**: de onde vem o dado (aqui, do endereço `tabela + X`) |
| `; …` | comentário, ignorado pelo assembler |

Como escrever números e operandos:

| Escrita | Significado | Exemplo |
|---|---|---|
| `#5` | **imediato**: o próprio número 5 | `LDA #5` → A = 5 |
| `5` ou `$10` (sem `#`) | um **endereço** de memória | `LDA $10` → A = conteúdo do endereço $10 |
| `$2A` | número em hexadecimal | `$2A` = 42 |
| `%1010` | número em binário | `%1010` = 10 |
| `'A'` | código de um caractere | `'A'` = 65 |
| `#<rotulo` / `#>rotulo` | byte baixo / alto de um endereço de 16 bits | ver exemplo 02 |
| `NOME = $10` | constante (apelido para um número) | `SOMA = $10` |

A confusão mais comum de quem começa: **`LDA #5` e `LDA 5` são diferentes**. Com `#`, A recebe o número 5; sem `#`, A recebe o **conteúdo** do endereço 5.

### Os registradores e as flags

| Registrador | Tamanho | Para que serve |
|---|---|---|
| **A** (acumulador) | 8 bits | onde as contas acontecem (`ADC`, `SBC`, `AND`…) |
| **X**, **Y** | 8 bits | contadores e índices (`tabela,X`) |
| **SP** | 8 bits | topo da pilha ($0100 + SP) |
| **PC** | 16 bits | endereço da próxima instrução |
| **P** (flags) | 5 bits usados | **N** negativo (bit 7 do resultado), **V** estouro com sinal, **I** interrupções bloqueadas, **Z** resultado zero, **C** vai-um / sem empréstimo |

### As instruções que aparecem nos exemplos

| Grupo | Instruções | O que fazem |
|---|---|---|
| carregar / guardar | `LDA LDX LDY` / `STA STX STY` | copiar entre memória e registrador |
| transferir | `TAX TXA TAY TYA TXS` | copiar entre registradores |
| contar | `INX DEX INY DEY INC DEC` | somar ou subtrair 1 |
| aritmética | `ADC SBC` com `CLC` / `SEC` | somar com vai-um / subtrair com empréstimo |
| comparar | `CMP CPX CPY` | calcula a subtração só para ligar as flags |
| deslocar | `ASL LSR ROL` | multiplicar / dividir por 2, passar bits pelo carry |
| lógica | `AND` | manter só alguns bits |
| desviar | `BEQ BNE BCC BCS` / `JMP` | pular se Z=1, Z=0, C=0, C=1 / pular sempre |
| sub-rotinas | `JSR RTS` | chamar e voltar |
| pilha | `PHA PLA` | empilhar e desempilhar A |
| tempo e fim | `WAI` / `HLT` / `RTI` | esperar o próximo quadro / parar a CPU / voltar de interrupção |

## 01 — Registradores e flags {#asm-01}

**O que faz:** nada visível — é para ser executado com **⏭ Passo**, olhando a aba **CPU** a cada instrução.

| Instrução | Depois dela | Por quê |
|---|---|---|
| `LDA #5` | A = $05; Z = 0, N = 0 | 5 não é zero e seu bit 7 é 0 |
| `LDX #0` | X = $00; **Z = 1** | o valor carregado é zero |
| `LDY #$80` | Y = $80; **N = 1** | $80 = %10000000: bit 7 ligado ("negativo" em complemento de 2) |
| `TAX` | X = $05 | copia A para X |
| `INX` | X = $06 | soma 1 |
| `DEY` | Y = $7F; N = 0 | $80 − 1 = $7F = %01111111 |
| `CLC` | C = 0 | prepara uma soma sem vai-um anterior |
| `LDA #$FF` | A = $FF; N = 1 | |
| `ADC #1` | A = $00; **C = 1, Z = 1** | $FF + 1 = $100 não cabe em 8 bits: sobra $00 e o 9º bit vai para o carry |
| `LDA #200` | A = $C8 | |
| `SEC` | C = 1 | antes de subtrair, C = 1 significa "sem empréstimo" |
| `SBC #100` | A = $64 (100); C = 1; **V = 1** | 200 − 100 = 100, sem empréstimo. V liga porque, **com sinal**, 200 é −56, e −56 − 100 = −156 não cabe em −128..127 |
| `HLT` | a CPU para | |

**Conceitos:** as flags são ligadas **pelo resultado** de cada instrução; os desvios (exemplo 03) decidem olhando para elas. `ADC` sempre soma o carry também — por isso o `CLC` antes; `SBC` sempre subtrai o empréstimo — por isso o `SEC` antes.

**Experimente:** troque `ADC #1` por `ADC #2` (A = $01, C = 1, Z = 0); troque o `CLC` por `SEC` (A termina em $01: `ADC` somou também o carry).

## 02 — Memória e modos de endereçamento {#asm-02}

**O que faz:** grava valores na memória de quatro jeitos diferentes. Abra a aba **Memória** e vá a `$0000` e a `$0300` — os bytes escritos ficam laranja.

```asm
VALOR   = $10               ; um endereço na página zero
TABELA  = $0300             ; início da RAM geral
```

Duas **constantes**: apelidos para endereços. Não geram código.

### Passo a passo

1. `LDA #$2A` / `STA VALOR` — grava $2A (42) no endereço $10. Endereço na **página zero** ($0000–$00FF): a instrução tem só 2 bytes (veja na aba **Listagem**).
2. `STA TABELA` — o mesmo valor em $0300, com endereço **absoluto** (instrução de 3 bytes: o endereço ocupa 2).
3. O laço **indexado**:

```asm
        LDX #0
@laco:  TXA                 ; A = X
        STA TABELA+1,X      ; grava em $0301 + X
        INX
        CPX #8
        BNE @laco           ; repete enquanto X ≠ 8
```

   Grava 0, 1, 2… 7 em $0301 a $0308. `TABELA+1,X` é "o endereço $0301 **mais** o valor de X": o mesmo `STA` escreve em lugares diferentes a cada volta. É assim que se percorre um vetor (em C, `tabela[x]`).
4. `LDY #3` / `LDA TABELA+1,Y` — lê $0304, que vale 3; guarda em $11.
5. O **ponteiro** (indireto indexado):

```asm
        LDA #<TABELA        ; byte baixo de $0300 = $00
        STA $20
        LDA #>TABELA        ; byte alto = $03
        STA $21
        LDY #5
        LDA ($20),Y         ; lê o endereço guardado em $20/$21, soma Y: $0305
```

   O endereço $0300 tem 16 bits e não cabe num byte; ele é guardado em **dois bytes da página zero**, o baixo primeiro (*little-endian*). `($20),Y` significa: "pegue o endereço que está em $20/$21 e some Y". Resultado: lê $0305 (vale 4) e guarda em $12. É exatamente o que o C faz com `p[5]` quando `p` é um ponteiro.

**Resultado final:** $10 = $2A, $11 = $03, $12 = $04; $0300 = $2A seguido de 00 01 02 … 07.

**Experimente:** mude `LDY #5` para `LDY #7`; troque o ponteiro para apontar para `$0302`.

## 03 — Comparações, flags e desvios {#asm-03}

**O que faz:** compara três números com 50 e imprime `<`, `=` ou `>` no console. Saída: `<=>`.

```asm
@prox:  LDA valores,X
        CMP #50             ; compara A com 50 (calcula A − 50 sem guardar)
        BEQ @igual          ; Z=1 → iguais
        BCC @menor          ; C=0 → A < 50
        LDA #'>'            ; se chegou aqui: A > 50
        JMP @mostra
```

1. `valores` é um rótulo **nos dados**, no fim do programa: `.BYTE 10, 50, 90` grava três bytes na ROM. `LDA valores,X` lê o X-ésimo.
2. `CMP #50` faz a conta A − 50 **só para ligar as flags** (A não muda):

| A | A − 50 | Z | C | Desvio tomado |
|---|---|---|---|---|
| 10 | negativo (precisou de empréstimo) | 0 | **0** | `BCC @menor` |
| 50 | zero | **1** | 1 | `BEQ @igual` |
| 90 | positivo | 0 | 1 | nenhum: segue para `'>'` |

3. Os três caminhos terminam em `@mostra`, que escreve o caractere em `CONSOLE_CHAR` — um endereço de E/S que o console da IDE "escuta". `JMP` pula sem condição, para não cair no código do próximo caso.
4. `INX` / `CPX #3` / `BNE @prox` repete para os 3 valores.

**Regra para decorar:** depois de `CMP`, **C = 1 significa A ≥ valor** e **C = 0 significa A < valor**. Em C, este trecho é um `if / else if / else`.

**Experimente:** acrescente o valor 49 na tabela (e troque `CPX #3` por `CPX #4`).

## 04 — A pilha: PHA, PLA, JSR e RTS {#asm-04}

**O que faz:** empilha dois valores, chama uma sub-rotina que lê a pilha sem desempilhar e depois desempilha. Use **⏭ Passo** e observe **SP** e a área $0100–$01FF na aba **CPU**.

| Instrução | SP depois | Pilha ($01FF para baixo) |
|---|---|---|
| `LDX #$FF` / `TXS` | $FF | vazia |
| `LDA #1` / `PHA` | $FE | 1 |
| `LDA #2` / `PHA` | $FD | 1, 2 |
| `JSR dobra` | $FB | 1, 2, retorno (2 bytes) |
| `RTS` (dentro de `dobra`) | $FD | 1, 2 |
| `PLA` → `STA $10` | $FE | 1 — A = **2** (o último a entrar sai primeiro) |
| `PLA` → `STA $11` | $FF | vazia — A = 1 |

1. A pilha **cresce para baixo**: cada `PHA` grava em $0100 + SP e diminui SP.
2. `JSR dobra` empilha o **endereço de retorno** e pula para `dobra`. `RTS` desempilha esse endereço e volta para a instrução seguinte ao `JSR`.
3. `LDA 3,S` é um modo de endereçamento da Wakatta8bits: "o byte 3 posições acima do topo da pilha". Contando a partir do topo: 1,S e 2,S são o endereço de retorno; **3,S é o 2** que foi empilhado. `ASL A` dobra (desloca 1 bit para a esquerda = × 2) e grava 4 em $12.

**Resultado final:** $10 = 2, $11 = 1, $12 = 4. É exatamente assim que o compilador C passa parâmetros para as funções (capítulo 14).

**Experimente:** empilhe 3 valores e leia o primeiro dentro de `dobra` (qual deslocamento?).

## 05 — E/S mapeada em memória {#asm-05}

**O que faz:** imprime "Sorteio: " e um número aleatório. Mostra que **os dispositivos são endereços**: as mesmas instruções `LDA`/`STA` falam com a memória e com o hardware.

1. O laço `@txt` percorre o texto `msg` (um `.ASCIIZ`, que termina com o byte 0) e escreve cada letra em `CONSOLE_CHAR` ($6094). `BEQ @num` sai do laço ao achar o 0 (carregar 0 liga Z).
2. `LDA RNG` lê $6092: cada leitura devolve um número sorteado pelo hardware.
3. `STA PRINT_U8` ($6095) imprime o byte **em decimal** — o hardware faz a conversão.
4. `LDA PPU_STATUS` lê o estado do vídeo — só para você ver, na aba **Barramento**, que esse acesso é atendido pela PPU e não pela RAM.

**Observe na IDE:** aba **Barramento**: cada acesso mostra endereço, leitura/escrita e **qual dispositivo respondeu** (RAM, ROM, Sistema, PPU…).

**Experimente:** imprima dois números sorteados separados por espaço (`LDA #' '` / `STA CONSOLE_CHAR`).

## 06 — Laços: soma de 1 a 100 {#asm-06}

**O que faz:** soma 100 + 99 + … + 1 e imprime **5050**. O resultado não cabe em 8 bits, então é guardado em **2 bytes** ($10 = byte baixo, $11 = byte alto).

```asm
        LDX #100            ; contador: 100, 99, …, 1
@laco:  TXA                 ; A = X
        CLC
        ADC SOMA            ; byte baixo: A = X + SOMA
        STA SOMA
        LDA SOMA+1
        ADC #0              ; byte alto: soma só o vai-um
        STA SOMA+1
        DEX
        BNE @laco           ; repete até X chegar a 0
```

1. O laço conta **para baixo** (de 100 a 1): `DEX` liga Z quando X chega a 0, então `BNE` sai sozinho, sem precisar de `CPX`.
2. **Soma de 16 bits em duas partes:** soma o byte baixo; se passar de 255, o carry fica 1; em seguida `ADC #0` soma esse carry ao byte alto. É como somar à mão "vai um" de uma coluna para a outra.
3. Para imprimir: `STA PRINT_LO` guarda o byte baixo; `STA PRINT_HI` guarda o alto e **dispara** a impressão do número de 16 bits.

**Resultado:** $10 = $BA e $11 = $13, ou seja, $13BA = 5050.

**Experimente:** some de 1 a 200 (o resultado, 20 100, ainda cabe em 16 bits).

## 07 — Sub-rotinas e passagem de parâmetros {#asm-07}

**O que faz:** uma sub-rotina `imprime` escreve qualquer texto; o programa a chama duas vezes, com textos diferentes.

1. **O parâmetro é um ponteiro na página zero.** Antes de cada `JSR imprime`, o programa grava em `PTR` ($20/$21) o endereço do texto:

```asm
        LDA #<ola           ; byte baixo do endereço do texto
        STA PTR
        LDA #>ola           ; byte alto
        STA PTR+1
        JSR imprime
```

2. **A sub-rotina** lê o texto com `LDA (PTR),Y` (Y = 0, 1, 2…) até achar o 0, imprime uma quebra de linha (código 10) e volta com `RTS`.
3. Os rótulos `@c` e `@fim` são **locais**: outra sub-rotina poderia ter seus próprios `@c` e `@fim` sem conflito.

**Conceito:** em C seria `imprime(ola); imprime(tchau);`. Em Assembly, "passar um parâmetro" é combinar um lugar (aqui, $20/$21) onde quem chama deixa o valor e a sub-rotina o lê.

**Experimente:** acrescente um terceiro texto e uma terceira chamada.

## 08 — Multiplicação por somas e deslocamentos {#asm-08}

**O que faz:** calcula 123 × 45 = **5535** sem instrução de multiplicar. A CPU de 8 bits não tem `MUL`: o algoritmo "deslocar e somar" é o mesmo da multiplicação feita à mão, só que em binário.

```asm
mult8:  LDA #0              ; RES = 0
        STA RES
        STA RES+1
        LDX #8              ; 8 bits do multiplicador
@bit:   ASL RES             ; RES = RES × 2 (16 bits: ASL no baixo...
        ROL RES+1           ; ...e ROL no alto, que recebe o bit que "saiu")
        ASL B_              ; o bit mais alto de B_ vai para o carry
        BCC @prox           ; era 0: não soma
        LDA RES             ; era 1: RES = RES + A_ (16 bits)
        CLC
        ADC A_
        STA RES
        LDA RES+1
        ADC #0
        STA RES+1
@prox:  DEX
        BNE @bit
        RTS
```

Para cada um dos 8 bits de B_ (do mais alto para o mais baixo): dobra o resultado parcial e, se o bit for 1, soma A_. Exemplo menor, 5 × 3, com 3 = %011 (bits 0, 1, 1, do mais alto ao mais baixo): RES começa em 0 → bit 0: 0 × 2 = 0 → bit 1: 0 × 2 + 5 = 5 → bit 1: 5 × 2 + 5 = **15**.

**Resultado:** $12/$13 = $9F/$15 = 5535. Repare que B_ ($11) termina zerado: os bits "saíram" pelo carry.

**Conceito:** é o que o compilador C gera para `a * b`. Por isso multiplicar custa caro (capítulo 16, tabela de custos).

**Experimente:** calcule 255 × 255 (65 025, o maior resultado possível em 16 bits sem sinal).

## 09 — Tabuada no console {#asm-09}

**O que faz:** imprime a tabuada do 7, de "7 x 1 = 7" até "7 x 10 = 70".

1. Três variáveis na página zero: `N` (7), `I` (de 1 a 10) e `R` (o resultado).
2. Cada linha imprime N (`STA PRINT_U8`), o texto " x " (laço interno `@t1` com `txt_x`), I, " = " (três `STA CONSOLE_CHAR`) e R.
3. **Sem multiplicação:** a cada linha, `R = R + N` — 7, 14, 21… (somas sucessivas).
4. `INC I` soma 1 **direto na memória**; `CMP #11` / `BNE @linha` repete até I chegar a 11.

São **laços aninhados**: o laço de fora (`@linha`) contém o de dentro (`@t1`), que usa X e por isso começa com `LDX #0` a cada linha.

**Experimente:** imprima a tabuada do 9; depois faça um laço externo que imprima as tabuadas de 1 a 9 (cuidado: 9 × 10 = 90 ainda cabe num byte).

## 10 — Primeiros pixels (camada bitmap) {#asm-10}

**O que faz:** pinta a tela de azul, desenha uma diagonal colorida e uma linha amarela.

| Registrador | Endereço | Efeito ao escrever |
|---|---|---|
| `BMP_FILL` | $6013 | pinta a tela inteira com a cor escrita |
| `BMP_X`, `BMP_Y` | $6010, $6011 | escolhem o pixel |
| `BMP_COLOR` | $6012 | pinta o pixel (X, Y) com a cor escrita **e avança X** |

1. `LDA #$B2` / `STA BMP_FILL` — azul-escuro na tela toda ($B2: matiz B = azul, luminosidade 2).
2. A diagonal: para Y de 0 a 239, `STY BMP_X` e `STY BMP_Y` (X = Y), e a cor é o próprio Y (`TYA` / `STA BMP_COLOR`) — por isso as cores variam ao longo da linha.
3. A linha horizontal: posiciona em (20, 200) e escreve 216 vezes a cor `$49` (amarelo) em `BMP_COLOR`. Como X avança sozinho, não é preciso atualizar `BMP_X`.

**Ponte com o C:** `draw_pixel(x, y, cor)` é exatamente `BMP_X = x; BMP_Y = y; BMP_COLOR = cor;`, e `draw_rect` usa o avanço automático (veja `lib/wakatta.c`).

**Experimente:** desenhe a outra diagonal (X = 239 − Y); faça um quadrado de 50 × 50.

## 11 — A paleta de 256 cores {#asm-11}

**O que faz:** pinta as 256 cores da paleta mestra em quadrados de 16 × 15 pixels: 16 colunas (luminosidades) por 16 linhas (matizes).

Para cada cor `COR` (0 a 255):

1. **Linha do quadrado:** `COR / 16` (quatro `LSR A`: cada um divide por 2). O resultado é a matiz.
2. **Y do quadrado = linha × 15.** Sem multiplicação: `×16` (quatro `ASL A`) menos `×1` (`SBC LIN`).
3. **X do quadrado = (COR mod 16) × 16:** quatro `ASL A` empurram a matiz para fora do byte e deixam a luminosidade × 16.
4. Dois laços pintam 15 linhas (`@lin`, contador Y) de 16 pixels (`@px`, contador X). `INC BMP_Y` desce uma linha.
5. `INC COR` / `BNE @cor`: depois de 255, `COR` volta a 0, Z liga e o laço termina — o estouro usado como condição de parada.

**Conceito:** índice da cor = **matiz × 16 + luminosidade**. Com deslocamentos (`LSR`, `ASL`) a CPU separa e junta as duas partes sem dividir nem multiplicar. É a mesma tabela que aparece na aba **Paleta e tiles** (e no [capítulo 24](24-sprites-tiles-e-paletas.md)).

**Experimente:** pinte só a linha de matiz 1 (vermelhos) em quadrados maiores.

## 12 — Tiles, tilemap e texto {#asm-12}

**O que faz:** escreve "OLA, TILES!" e uma fileira de tiles desenhados pelo programa. É o que `palette_set`, `draw_text`, `tile_define` e `draw_tile` fazem em C — aqui, feito à mão.

A memória de vídeo (VRAM) **não** está no mapa da CPU: é acessada por três portas.

| Porta | Uso |
|---|---|
| `VRAM_ADDR_HI`, `VRAM_ADDR_LO` | escolhem o endereço da VRAM (alto e baixo) |
| `VRAM_DATA` | lê ou escreve esse endereço **e avança para o seguinte** |

### Passo 1 — desligar o vídeo

`LDA #0` / `STA PPU_MASK`: com todas as camadas desligadas, o aluno não vê a tela sendo montada.

### Passo 2 — a paleta (gavetas 0 a 3)

```asm
        LDA #$3F            ; endereço $3F00: início da paleta RAM
        STA VRAM_ADDR_HI
        LDA #$00
        STA VRAM_ADDR_LO
        ...                 ; 4 vezes: LDA cores,X / STA VRAM_DATA
cores:  .BYTE $00, $0F, $49, $B7
```

Grava 4 cores seguidas em $3F00–$3F03: gaveta 0 (fundo) = preto, e a subpaleta de fundo 0: número 1 = branco, 2 = amarelo, 3 = azul. Em C seriam quatro `palette_set(0…3, cor)`.

### Passo 3 — o texto no tilemap

O tilemap começa em $2000 e cada linha tem 64 células. Linha 10, coluna 9: $2000 + 10 × 64 + 9 = **$2289**. O laço escreve os códigos das letras em `VRAM_DATA`; como o endereço avança sozinho, elas ficam lado a lado. O número do tile **é** o código ASCII da letra (o tile 79 desenha `O`). A cor é o número 1 da subpaleta 0: branco.

### Passo 4 — um desenho próprio no tile 128

Cada tile ocupa 16 bytes; o tile 128 começa em 128 × 16 = $0800. Os 16 bytes de `moldura` são os **dois planos de bits**:

```asm
moldura: .BYTE $00, $00, $00, $00, $00, $00, $00, $00   ; plano 0: tudo 0
         .BYTE $FF, $81, $BD, $A5, $A5, $BD, $81, $FF   ; plano 1
```

O número de cada pixel é (bit do plano 1) × 2 + (bit do plano 0). Como o plano 0 é todo 0, os pixels valem 0 ou **2** (amarelo): $FF = %11111111 é uma linha cheia; $81 = %10000001, só as pontas; $BD e $A5 formam um quadrado menor dentro. Em C, o mesmo desenho seria um `tile_from_text(128, …)` com `'2'` e `'0'` (veja a seção 11 do capítulo 24).

### Passo 5 — a fileira e ligar o vídeo

Endereço da linha 12, coluna 9 = $2309; escreve 14 vezes o número 128. Por fim, `LDA #$02` / `STA PPU_MASK` liga **só** a camada de tiles.

**Experimente:** mude a gaveta 1 (o segundo byte de `cores`) para `$17`: o texto fica vermelho; mude o plano 0 de `moldura` para `$FF` em todas as linhas e veja os números 1 e 3 aparecerem.

## 13 — Sprite controlado pelo teclado {#asm-13}

**O que faz:** uma bola amarela anda pela tela com as setas. É o `sprite_set` + `wait_vblank` do C, por dentro.

### Preparação

1. **Paleta de sprite 0** em $3F10–$3F13 (`cores: .BYTE $00, $49, $17, $0F`): número 1 = amarelo, 2 = vermelho, 3 = branco. O primeiro byte não é usado (número 0 = transparente). São as gavetas 16–19 do capítulo 24.
2. **Desenho do sprite 1:** a tabela de sprites começa em $1000; o tile 1 fica em $1000 + 16 = **$1010** (por isso o mesmo `#$10` vai para HI e LO). Os 16 bytes de `bola`: o plano 0 é um círculo; o plano 1 só no meio — onde os dois bits valem 1, o número é 3 (um brilho branco).
3. **Esconder os 64 sprites:** escreve $FF nos 256 bytes de $0200 a $02FF (Y = 255 está fora da tela). Essa região da RAM é a **cópia da OAM** que o programa monta antes de enviar ao vídeo.

### O laço do jogo

```asm
laco:   WAI                 ; dorme até o VBlank (1/60 s)
        LDA PAD1            ; um bit por botão
        LSR A               ; bit 0 (direita) vai para o carry
        BCC @e              ; não apertado: pula
        INC PX
@e:     LSR A               ; agora o bit 1 (esquerda)
        ...
```

1. `WAI` faz a CPU dormir até o início do próximo quadro: o laço roda 60 vezes por segundo.
2. `PAD1` tem um bit por botão (bit 0 direita, 1 esquerda, 2 baixo, 3 cima…). Cada `LSR A` empurra o próximo bit para o carry, e `BCC` testa se ele era 0. Em C: `if (key_down(BTN_RIGHT)) x++;`.
3. Os 4 bytes do sprite 0 na cópia da OAM: **$0200 = Y**, **$0201 = tile** (1), **$0202 = atributo** (0: subpaleta 0, sem espelho), **$0203 = X**. Em C: `sprite_set(0, x, y, 1, 0)`.
4. `LDA #2` / `STA OAM_DMA` copia a página $02xx (256 bytes) para a OAM de uma vez (512 ciclos) — é o que `wait_vblank()` faz no C.

Não há limites de tela: como PX e PY têm 8 bits, a bola sai por um lado e volta pelo outro (Y entre 240 e 255 a esconde).

**Experimente:** mude o atributo para `#$40` (espelho horizontal) ou `#$01` (subpaleta 1, gavetas $3F15–$3F17); acrescente limites com `CMP`.

## 14 — Interrupção NMI no VBlank {#asm-14}

**O que faz:** a cor da tela muda a cada meio segundo e um `*` é impresso no console — mas o programa principal é um laço **vazio**. Todo o trabalho acontece numa **interrupção**.

1. `LDA #$80` / `STA PPU_CTRL` liga o bit 7: a PPU passa a **interromper** a CPU no início de cada VBlank (60 vezes por segundo).
2. `principal: JMP principal` — a CPU fica girando sem fazer nada.
3. A cada interrupção, a CPU **para o que está fazendo**, empilha PC e flags e pula para o endereço guardado no **vetor NMI** ($FFFA):

```asm
        .ORG $FFFA          ; vetores: NMI, RESET, IRQ
        .WORD nmi, inicio, 0
```

4. A rotina `nmi`:
   - `PHA` salva A (a interrupção pode chegar no meio de qualquer conta do programa principal; quem a trata não pode estragar os registradores);
   - conta até 30 em `CONT`; ao chegar, zera e soma $10 a `COR` (próxima matiz, mesma luminosidade 4) e pinta a tela com `BMP_FILL`;
   - `PLA` restaura A e **`RTI`** volta exatamente ao ponto interrompido (desempilhando flags e PC).

**Conceito:** a diferença entre **esperar** (`WAI`, exemplo 13) e **ser interrompido** (NMI). Os jogos da Wakatta8bits usam `WAI`, que é mais simples; a NMI é o mecanismo dos consoles reais.

**Experimente:** troque 30 por 60 (a cor muda a cada segundo); tire o `PHA`/`PLA` — aqui não faz diferença porque o principal não usa A, mas explique por que num programa real faria.

## 15 — Som: tocando uma escala {#asm-15}

**O que faz:** toca a escala de dó maior no canal Pulse 1. Ligue o botão **Som** da IDE.

Os registradores do canal Pulse 1:

| Constante | Endereço | Uso |
|---|---|---|
| `P1_CTRL` | $6040 | bits 7–6: ciclo de trabalho (timbre) · bits 3–0: volume |
| `P1_FLO`, `P1_FHI` | $6041, $6042 | frequência **em Hz**, 16 bits |
| `P1_LEN` | $6043 | duração em quadros |
| `P1_TRIG` | $6046 | escrever aqui **inicia** a nota |

1. `LDA #$8C` / `STA P1_CTRL`: $8C = %10001100 → bits 7–6 = `10` (onda quadrada 50 %), volume = %1100 = 12.
2. `notas: .WORD 262, 294, …` — cada frequência ocupa 2 bytes (byte baixo primeiro). Por isso o índice X anda **de 2 em 2** (`INX` / `INX`) e o laço termina em 16 (8 notas × 2 bytes).
3. Para cada nota: grava a frequência, a duração (14 quadros) e dispara (`P1_TRIG`).
4. `@esp`: espera 16 quadros com `WAI` antes da próxima nota (2 quadros de silêncio entre elas).

**Ponte com o C:** `sound_play(CH_PULSE1, 262, 12, 14)` escreve exatamente nesses registradores (veja `lib/wakatta.c`).

**Experimente:** toque a escala descendo; mude o timbre para `$4C` (25 %) ou `$CC` (75 %).

## 16 — Rolagem (scroll) do fundo {#asm-16}

**O que faz:** escreve "WAKATTA" várias vezes numa linha e faz a tela rolar sozinha.

1. **Paleta:** gaveta 0 = $A9 (azul-claro), gaveta 1 = $0F (branco, a cor das letras).
2. **Texto em várias colunas:** para Y = 0, 10, 20… 50, escreve o texto a partir da coluna Y da linha 14. Endereço = $2000 + 14 × 64 + Y = $2380 + Y: o byte alto é sempre $23 e o baixo é $80 + Y (`TYA` / `ADC #$80`). O tilemap tem 64 colunas, o dobro da tela, então parte do texto começa fora da área visível.
3. **O laço:** a cada quadro (`WAI`), escreve X em `SCROLL_X` e soma 1. A janela visível desliza 1 pixel para a direita por quadro.

Repare: só o byte baixo da rolagem (`SCROLL_X`) é usado. Quando X passa de 255 para 0, a tela "pula" de volta ao início. Para rolar pelos 512 pixels do mapa, seria preciso escrever também o 9º bit em `SCROLL_XH` (é o que `scroll_set` faz em C).

**Experimente:** role na vertical com `SCROLL_Y`; role 2 pixels por quadro.

## 17 — Colisão de sprites por hardware {#asm-17}

**O que faz:** um quadrado branco anda para a direita até encostar em outro parado; então a tela fica vermelha e o console mostra `0 1` (os números dos sprites que colidiram).

1. **Uma cor só:** grava $0F (branco) em $3F11 — o número 1 da subpaleta de sprite 0.
2. **Desenho mínimo:** escreve $FF nos 8 bytes do plano 0 do tile 1 ($1010–$1017): um quadrado sólido de número 1. O plano 1 fica zerado.
3. **Sprite 1 parado:** bytes $0204–$0207 (sprite 1 = 4 bytes depois do sprite 0) com Y = 100, tile 1, atributo 0, X = 180.
4. **O laço:** a cada quadro, lê `PPU_STATUS`. O **bit 4** liga quando dois sprites tiveram pixels opacos no mesmo lugar no quadro anterior; `AND #$10` isola esse bit. Se ainda não houve colisão, avança o sprite 0 um pixel e envia a OAM (`OAM_DMA`).
5. **Bateu:** pinta a tela de vermelho ($17) e imprime `COL_A` e `COL_B` — os registradores que informam **quais** sprites colidiram.

A colisão acontece quando X0 = 173: o sprite 0 cobre os pixels 173 a 180, e o pixel 180 é o primeiro do sprite 1.

**Conceito:** colisão "de graça", detectada pelo vídeo enquanto desenha, comparada com a colisão por retângulos calculada pela CPU (`collision_check`, exemplo C 12). A do hardware é exata no pixel, mas só diz **que** houve colisão, uma vez por quadro.

**Experimente:** grave `$F0` em vez de `$FF` no plano 0 (só as 4 colunas da esquerda ficam opacas): a colisão passa a acontecer 4 pixels depois, com X0 = 177 — o hardware compara pixels, não retângulos.
