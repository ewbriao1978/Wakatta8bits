# 11. PPU — o processador de vídeo

A PPU gera uma imagem de **256 × 240 pixels** a 60 quadros por segundo, desenhando **uma linha de cada vez** enquanto a CPU trabalha.

## Camadas

Cada pixel é decidido em quatro etapas, do fundo para a frente:

1. **Cor de fundo** (backdrop): a entrada `$3F00` da paleta.
2. **Camada bitmap**: 256 × 240 pixels com um byte de cor cada. O valor **0 é transparente**.
3. **Fundo de tiles**: o tilemap, com rolagem. A cor 0 de cada tile é transparente.
4. **Sprites**: até 64 objetos móveis; a cor 0 é transparente.

`PPU_MASK` liga e desliga as camadas: bit 0 bitmap, bit 1 tiles, bit 2 sprites (padrão `$07`, todas ligadas).

A camada bitmap é uma **melhoria didática**: permite desenhar pixel a pixel nas primeiras aulas, antes de entender tiles. O hardware original tem apenas tiles e sprites.

## A paleta mestra (256 cores)

Índice da cor = **matiz × 16 + luminosidade**.

- Linha 0 (`$00`–`$0F`): tons de cinza, de preto (`$00`) a branco (`$0F`).
- Linhas 1–15: 15 matizes (vermelho `$1x`, laranja `$2x`, âmbar `$3x`, amarelo `$4x`, lima `$5x`, verde-claro `$6x`, verde `$7x`, verde-água `$8x`, ciano `$9x`, azul-céu `$Ax`, azul `$Bx`, anil `$Cx`, violeta `$Dx`, magenta `$Ex`, rosa `$Fx`).
- Luminosidade 0 = quase preto, 8 = cor viva, 15 = quase branco.

Veja todas no exemplo **11 — A paleta de 256 cores** e na aba **Paleta e tiles**.

## Memória de vídeo (VRAM, 16 KB)

A VRAM **não** está no mapa da CPU: é acessada por portas.

| Endereço VRAM | Conteúdo |
|---|---|
| $0000–$0FFF | padrões (desenhos) dos 256 tiles de fundo |
| $1000–$1FFF | padrões dos 256 tiles de sprite |
| $2000–$2EFF | **tilemap**: 64 × 60 tiles (um byte = número do tile) |
| $3000–$3EFF | **atributos**: um byte por tile do tilemap |
| $3F00–$3F1F | **paleta RAM**: 8 subpaletas de 4 cores |

Para escrever: `VRAM_ADDR_HI`, `VRAM_ADDR_LO` e depois `VRAM_DATA` quantas vezes quiser — o endereço avança sozinho de `VRAM_INC` (1 por padrão; 64 desce uma linha do tilemap).

## Tiles (8 × 8, 2 bits por pixel)

Cada tile ocupa 16 bytes: 8 bytes do **plano 0** (bit baixo de cada pixel) e 8 do **plano 1** (bit alto). Cada pixel vale 0–3 e escolhe uma das 4 cores da subpaleta.

    linha:  . # # # # # # .     plano 0: %01111110 = $7E
            cores 0 1 1 2 2 1 1 0   plano 1: %00011000 = $18

A **ROM de caracteres** já vem gravada: o tile de número igual ao código ASCII desenha a letra (`'A'` = tile 65; minúsculas repetem as maiúsculas). O tile 1 é um bloco sólido. Os tiles 128–255 estão livres para os seus desenhos.

## Atributos (por tile)

| Bits | Significado |
|---|---|
| 0–1 | subpaleta de fundo (0–3) |
| 6 | espelhar horizontalmente |
| 7 | espelhar verticalmente |

Diferente do hardware original (atributos por bloco de 16 × 16), aqui **cada tile tem sua própria subpaleta** — mais simples de entender.

## Paleta RAM

| Endereço | Uso |
|---|---|
| $3F00 | cor de fundo |
| $3F01–$3F03 | subpaleta de fundo 0 (cores 1–3) |
| $3F05–$3F07, $3F09–$3F0B, $3F0D–$3F0F | subpaletas de fundo 1, 2 e 3 |
| $3F11–$3F13 … $3F1D–$3F1F | subpaletas de sprite 0–3 |

As entradas $3F04, $3F08… (cor 0 das subpaletas) não são usadas: a cor 0 é sempre transparente. Na biblioteca C, `palette_set(i, cor)` escreve em `$3F00 + i`.

## Sprites

A OAM (memória de sprites, 256 bytes) guarda 64 sprites × 4 bytes:

| Byte | Conteúdo |
|---|---|
| 0 | Y (240 ou mais esconde o sprite) |
| 1 | número do tile (na tabela de sprites) |
| 2 | atributos: bits 0–1 subpaleta, bit 5 atrás do fundo, bit 6 espelho H, bit 7 espelho V |
| 3 | X |

- **Prioridade**: o sprite de menor número fica na frente.
- **Limite**: no máximo **16 sprites por linha**. O 17º não aparece e liga o flag de overflow.
- **8 × 16**: com `PPU_CTRL` bit 5, cada sprite usa dois tiles (par e ímpar seguinte).
- **Colisão por hardware**: quando dois sprites têm pixels opacos no mesmo lugar, `PPU_STATUS` bit 4 liga e `COL_A`/`COL_B` informam quais foram (exemplo 17).
- **Sprite 0 hit**: bit 6 de `PPU_STATUS` liga quando o sprite 0 cobre um pixel opaco do fundo.

A convenção é montar a OAM na RAM em $0200–$02FF e copiar tudo de uma vez com `OAM_DMA` (512 ciclos).

## Rolagem (scroll) e divisão de tela

O tilemap tem 512 × 480 pixels, o dobro da tela em cada direção, e **dá a volta** nas bordas. `SCROLL_X`/`SCROLL_XH` e `SCROLL_Y`/`SCROLL_YH` (9 bits cada) escolhem o canto da janela visível.

`SPLIT_Y` = n faz as **n primeiras linhas da tela ignorarem a rolagem** — ideal para um placar fixo. É uma melhoria didática; no hardware original isso exige truques de temporização.

## Registradores ($6000–$6014)

| Endereço | Nome | Função |
|---|---|---|
| $6000 | `PPU_CTRL` | bit 7: NMI no VBlank · bit 5: sprites 8 × 16 |
| $6001 | `PPU_MASK` | bit 0 bitmap · bit 1 tiles · bit 2 sprites |
| $6002 | `PPU_STATUS` | bit 7 VBlank (a leitura limpa) · bit 6 sprite 0 · bit 5 overflow · bit 4 colisão |
| $6003/$6004 | `OAM_ADDR`/`OAM_DATA` | acesso byte a byte à OAM |
| $6005–$6008 | `SCROLL_X`, `SCROLL_XH`, `SCROLL_Y`, `SCROLL_YH` | rolagem (9 bits) |
| $6009/$600A | `VRAM_ADDR_HI/LO` | endereço da VRAM |
| $600B | `VRAM_DATA` | lê/escreve a VRAM e avança o endereço |
| $600C | `OAM_DMA` | copia a página n×$100 da RAM para a OAM |
| $600D | `SPLIT_Y` | linhas fixas no topo |
| $600E/$600F | `COL_A`/`COL_B` | sprites da primeira colisão do quadro |
| $6010/$6011 | `BMP_X`/`BMP_Y` | posição do pixel na camada bitmap |
| $6012 | `BMP_COLOR` | escrever pinta o pixel e avança X |
| $6013 | `BMP_FILL` | preenche toda a camada bitmap |
| $6014 | `VRAM_INC` | incremento do endereço da VRAM |

Os flags de colisão, overflow e sprite 0 são zerados no fim de cada quadro.
