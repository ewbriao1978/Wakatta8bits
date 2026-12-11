/* Título: 06 — Desenho na camada bitmap
 * Modo: c
 * Nível: 1
 * Objetivo: draw_pixel e draw_rect pintam pixels de 0 a 255 (x) e 0 a 239 (y).
 */
#include <wakatta.h>

int main() {
    int i;
    screen_clear(SKY);
    draw_rect(0, 180, 256, 60, DARK_GREEN);       /* chão */
    draw_rect(40, 120, 70, 60, ORANGE);           /* casa */
    draw_rect(65, 150, 20, 30, BROWN);            /* porta */
    for (i = 0; i < 40; i++) {                    /* telhado em degraus */
        draw_rect(35 + i, 120 - i / 2, 80 - 2 * i, 1, RED);
    }
    draw_rect(200, 30, 24, 24, YELLOW);           /* sol */
    for (i = 0; i < 256; i = i + 2) {             /* uma faixa com todas as matizes */
        draw_pixel(i, 230, (i & 0xF0) | 8);
    }
    return 0;
}
