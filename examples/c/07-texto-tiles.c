/* Título: 07 — Texto e tiles próprios
 * Modo: c
 * Nível: 2
 * Objetivo: a tela de tiles tem 32 × 30 células. draw_text usa a ROM de
 * caracteres; tile_from_text cria um desenho 8 × 8 com 4 cores ('0' a '3').
 */
#include <wakatta.h>

int main() {
    char x;
    video_mode(MODE_TILES);
    palette_set(0, DARK_BLUE);       /* cor de fundo */
    palette_set(1, WHITE);           /* subpaleta 0 */
    palette_set(2, YELLOW);
    palette_set(3, RED);
    palette_set(5, GREEN);           /* subpaleta 1: cores 5, 6, 7 */
    palette_set(6, LIME);
    palette_set(7, BROWN);

    tile_from_text(128,
        "00011000"
        "00111100"
        "01122110"
        "11222211"
        "11222211"
        "01122110"
        "00111100"
        "00033000");
    tile_from_text(129,
        "11111111"
        "12222221"
        "12111121"
        "12133121"
        "12133121"
        "12111121"
        "12222221"
        "11111111");

    draw_text(8, 4, "WAKATTA 8 BITS", PAL0);
    draw_text(6, 6, "TILES DE 8 X 8 PIXELS", PAL0);
    for (x = 4; x < 28; x++) {
        draw_tile(x, 12, 129, PAL0);
        draw_tile(x, 20, 128, PAL1);
    }
    draw_number(14, 16, 2026, 4, PAL0);
    return 0;
}
