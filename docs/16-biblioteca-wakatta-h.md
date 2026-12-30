# 16. A biblioteca `wakatta.h`

A biblioteca é escrita em Wakatta C (`lib/wakatta.c`), com alguns trechos curtos em `asm` onde a velocidade importa. Ela é compilada junto com o seu programa e **só as funções que você usa entram no executável**. Leia o código-fonte: é parte do material de estudo.

## Constantes

| Grupo | Nomes |
|---|---|
| Cores | `BLACK DARK_GRAY GRAY LIGHT_GRAY WHITE DARK_RED RED ORANGE BROWN AMBER YELLOW LIME GREEN DARK_GREEN TEAL CYAN SKY BLUE DARK_BLUE INDIGO VIOLET MAGENTA PINK` (ou qualquer índice 0x00–0xFF) |
| Modos de vídeo | `MODE_BITMAP 1`, `MODE_TILES 2`, `MODE_SPRITES 4`, `MODE_ALL 7` |
| Subpaletas | `PAL0` a `PAL3` |
| Atributos de sprite | `BEHIND` (atrás do fundo), `FLIP_H`, `FLIP_V` |
| Botões | `BTN_RIGHT BTN_LEFT BTN_DOWN BTN_UP BTN_START BTN_SELECT BTN_B BTN_A` |
| Canais | `CH_PULSE1 CH_PULSE2 CH_TRIANGLE CH_NOISE` |
| Notas (Hz) | `NOTE_C3` … `NOTE_C6`, sustenidos `NOTE_CS4`…, `REST` (0) |
| Lógicos | `TRUE`, `FALSE`, `NULL` |
| Registradores | `PPU_CTRL`, `PPU_MASK`, `PAD1`, `RNG`, `CONSOLE_CHAR`… (todos os do capítulo 5, como variáveis `volatile`) |

## Camada bitmap

| Função | Descrição |
|---|---|
| `screen_clear(cor)` | preenche a camada bitmap e define a cor de fundo |
| `draw_pixel(x, y, cor)` | um pixel (ignora coordenadas fora da tela) |
| `draw_rect(x, y, l, a, cor)` | retângulo preenchido (recortado nas bordas) |
| `draw_line(x0, y0, x1, y1, cor)` | reta entre dois pontos (algoritmo de Bresenham, explicado no [capítulo 28](28-cubo-3d.md)) — em Assembly |
| `video_mode(mascara)` | liga/desliga camadas (`MODE_TILES \| MODE_SPRITES`…) |

## Tiles, texto e VRAM

| Função | Descrição |
|---|---|
| `palette_set(i, cor)` | entrada i (0–31) da paleta RAM: 0 = fundo; 1–3, 5–7, 9–11, 13–15 = subpaletas de fundo; 17–19 … 29–31 = de sprite (tabela completa no [capítulo 24](24-sprites-tiles-e-paletas.md)) |
| `tile_from_text(n, texto)` | define o tile de fundo n com 64 caracteres '0'–'3' |
| `tile_define(n, dados)` | define o tile n a partir de 16 bytes (planos 0 e 1) |
| `draw_tile(col, lin, tile, pal)` | coloca um tile no tilemap (64 × 60) — escrita em Assembly, ~160 ciclos |
| `draw_text(col, lin, texto, pal)` | escreve texto com a ROM de caracteres |
| `draw_number(col, lin, valor, digitos, pal)` | número sem sinal com zeros à esquerda |
| `tilemap_fill(tile, pal)` | preenche todo o tilemap |
| `vram_write(end, v)`, `vram_read(end)` | acesso direto à VRAM |

## Sprites

| Função | Descrição |
|---|---|
| `sprite_from_text(n, texto)` / `sprite_define(n, dados)` | define o tile de sprite n |
| `sprite_set(s, x, y, tile, atrib)` | posiciona o sprite s (0–63) na cópia da OAM; fora da tela = escondido. Em Assembly, ~165 ciclos |
| `draw_sprite(...)` | o mesmo que `sprite_set` |
| `sprite_hide(s)`, `sprites_clear()` | esconde um / todos |
| `sprite_update()` | envia a OAM por DMA agora (normalmente `wait_vblank` já faz isso) |
| `sprites_8x16(liga)` | modo de sprites 8 × 16 |

## Câmera

| Função | Descrição |
|---|---|
| `scroll_set(x, y)` / `camera_set(x, y)` | rolagem do fundo (0–511, 0–479) |
| `split_set(linha)` | linhas acima de `linha` não rolam (placar fixo) |

## Tempo

| Função | Descrição |
|---|---|
| `wait_vblank()` | dorme até o VBlank (`WAI`), envia a OAM por DMA e atualiza a música |
| `delay_frames(n)` | espera n quadros |
| `timer()` | quadros desde o reset (16 bits) |

## Entrada

| Função | Descrição |
|---|---|
| `key_down(b)` | botão pressionado agora |
| `key_pressed(b)` / `gamepad_pressed(b)` | acabou de ser apertado neste quadro |
| `key_released(b)` | acabou de ser solto |
| `pad2_down(b)` | controle 2 |
| `key_char()` | próximo caractere digitado (0 se nenhum) |

## Som

| Função | Descrição |
|---|---|
| `sound_play(canal, hz, volume, quadros)` | toca uma nota (quadros = 0: sem fim) |
| `sound_stop(canal)` | silencia |
| `sound_set_frequency`, `sound_set_volume`, `sound_set_duty` | ajustes ao vivo |
| `sound_envelope(canal, ritmo)` | volume decai 1 a cada `ritmo` quadros (0 desliga) |
| `sound_sweep(canal, hz_por_quadro)` | frequência sobe/desce sozinha |
| `music_play(vetor, repetir)` / `music_stop()` | sequenciador no Pulse 2: pares {Hz, quadros} terminados por {0, 0} |

## Jogo

| Função | Descrição |
|---|---|
| `random()` | 0 a 32 767 |
| `random_range(n)` | 0 a n−1 |
| `collision_check(ax, ay, al, aa, bx, by, bl, ba)` | 1 se os retângulos se sobrepõem |
| `animation_play(primeiro, quantos, atraso)` | tile da animação para o quadro atual |

## Console de depuração

`print(texto)`, `println(texto)`, `print_char(c)`, `print_int(n)` — escrevem no painel Console da IDE (não aparecem na tela do jogo).

## Custo aproximado (ciclos por chamada)

| Chamada | Ciclos |
|---|---|
| laço `for` vazio (por volta) | ~40 |
| `key_down` | ~110 |
| `draw_tile` | ~160 |
| `draw_line` com 100 pixels | ~1 900 |
| `sprite_set` | ~165 |
| `a = a + i * 3` (int) | ~170 |
| `collision_check` | ~420 |

Medidos com o próprio emulador. O orçamento de um quadro é 29 868 ciclos.

## Matemática: `wakatta_math.h`

Biblioteca separada, para quem precisa de ângulos: `#include <wakatta_math.h>`. A volta completa tem 256 passos e o número 1,0 é guardado como 128.

| Função | O que faz |
|---|---|
| `sin8(ang)`, `cos8(ang)` | seno e cosseno × 128, lidos de uma tabela |
| `fix_mul(a, b)` | a × b ÷ 128, com a e b entre −255 e 255 |
| `angle_to_degrees(ang)` | converte passos em graus |

A explicação completa, de como a tabela foi calculada até o cubo 3D, está no [capítulo 28](28-cubo-3d.md).
