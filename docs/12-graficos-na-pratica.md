# 12. Gráficos na prática

> Iniciante? O capítulo [24 — Sprites, tiles e paletas do zero](24-sprites-tiles-e-paletas.md) explica devagar como os números 0–3 do desenho, as subpaletas `PAL0`–`PAL3` e as gavetas de `palette_set` se ligam, com um roteiro para construir um sprite do zero.

## Nível 1 — pixels (camada bitmap)

O jeito mais simples de desenhar: três registradores.

    LDA #120
    STA BMP_X
    LDA #100
    STA BMP_Y
    LDA #$17        ; vermelho
    STA BMP_COLOR   ; pinta (120,100) e avança para (121,100)

Em C:

    screen_clear(SKY);
    draw_pixel(10, 20, RED);
    draw_rect(40, 120, 70, 60, ORANGE);

Exemplos: Assembly **10** e **11**, C **06**.

**Limitação**: desenhar um pixel custa algumas instruções; redesenhar a tela toda a cada quadro é impossível dentro do orçamento de 29 868 ciclos (a tela tem 61 440 pixels). Por isso os jogos usam tiles e sprites.

## Nível 2 — tiles e texto

    video_mode(MODE_TILES);
    palette_set(0, DARK_BLUE);
    palette_set(1, WHITE);
    draw_text(8, 4, "WAKATTA 8 BITS", PAL0);   /* coluna, linha, texto, subpaleta */
    draw_number(14, 16, 2026, 4, PAL0);

Para criar seu próprio desenho, use `tile_from_text` com 64 caracteres de `'0'` a `'3'`:

    tile_from_text(128,
        "00011000"
        "00111100"
        "01122110"
        "11222211"
        "11222211"
        "01122110"
        "00111100"
        "00033000");
    draw_tile(10, 12, 128, PAL1);

Exemplos: Assembly **12**, C **07**.

## Nível 3 — sprites

    sprite_from_text(1, "...64 caracteres...");
    palette_set(17, YELLOW);            /* subpaleta de sprite 0: entradas 17, 18, 19 */
    sprites_clear();
    while (1) {
        sprite_set(0, x, y, 1, 0);       /* sprite 0, tile 1, atributos 0 */
        wait_vblank();                   /* espera o VBlank e envia a OAM por DMA */
    }

`sprite_set` só altera a cópia da OAM em $0200; a PPU recebe tudo de uma vez no próximo `wait_vblank()` (ou `sprite_update()`).

Para personagens maiores, junte sprites: um 16 × 16 são 4 sprites de 8 × 8. Para olhar para o outro lado, use `FLIP_H` **e troque a ordem** dos sprites da esquerda e da direita (veja `sprite16` em WAKATTA BROS).

Exemplos: Assembly **13** e **17**, C **08**, **09** e **12**.

## Nível 4 — rolagem

    camera_set(cx, cy);      /* janela visível dentro do mapa de 512 × 480 */
    split_set(16);           /* as 16 primeiras linhas não rolam (placar) */

Para mundos maiores que 512 pixels, desenhe as colunas novas pouco antes de elas entrarem na tela, por cima das que já saíram: o tilemap funciona como um **buffer circular** (capítulo 19). Exemplos: Assembly **16**, C **11**, jogos Nave, Shooter, Invasores e WAKATTA BROS.

## O editor de tiles da IDE

Na aba **Paleta e tiles**:

1. Escolha a tabela (fundo ou sprites) e o número do tile.
2. **Ler da VRAM** carrega o desenho atual (por exemplo, a letra A no tile 65).
3. Pinte com as 4 cores (a cor 0 é transparente em sprites).
4. **Gravar na VRAM** atualiza a máquina na hora.
5. Copie o código gerado: a chamada `tile_from_text`/`sprite_from_text` para C ou os 16 bytes `.BYTE` para Assembly.

Na mesma aba, clique numa entrada da paleta RAM e depois numa cor da paleta mestra para trocá-la ao vivo; **Gerar código da paleta** produz as chamadas `palette_set` correspondentes.

## Dicas

- Desligue o vídeo (`video_mode(0)`) antes de desenhar muitos tiles se não quiser que o jogador veja o desenho acontecendo.
- `tilemap_fill(' ', PAL0)` limpa o tilemap inteiro rapidamente (laço em Assembly).
- Use uma subpaleta diferente para cada tipo de objeto: muda a cor sem desenhar de novo.
