/* Título: 09 — Animação e muitos sprites
 * Modo: c
 * Nível: 2
 * Objetivo: 16 sprites quicando, com quadros de animação alternados.
 * A PPU desenha no máximo 16 sprites por linha (veja a aba PPU).
 */
#include <wakatta.h>

int px[16];
int py[16];
int vx[16];
int vy[16];

int main() {
    char i;
    char quadro;
    screen_clear(BLACK);
    palette_set(17, MAGENTA); palette_set(18, PINK); palette_set(19, WHITE);
    sprite_from_text(1,
        "00011000" "00122100" "01233210" "12333321"
        "12333321" "01233210" "00122100" "00011000");
    sprite_from_text(2,
        "00000000" "00011000" "00122100" "01233210"
        "01233210" "00122100" "00011000" "00000000");
    sprites_clear();
    for (i = 0; i < 16; i++) {
        px[i] = random_range(240);
        py[i] = random_range(220);
        vx[i] = 1 + random_range(2);
        vy[i] = 1 + random_range(3);
        if (random() & 1) vx[i] = -vx[i];
    }
    while (1) {
        quadro = animation_play(1, 2, 8);           /* alterna os tiles 1 e 2 */
        for (i = 0; i < 16; i++) {
            px[i] += vx[i];
            py[i] += vy[i];
            if (px[i] < 0 || px[i] > 248) vx[i] = -vx[i];
            if (py[i] < 0 || py[i] > 232) vy[i] = -vy[i];
            sprite_set(i, px[i], py[i], quadro, 0);
        }
        wait_vblank();
    }
    return 0;
}
