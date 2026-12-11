/* Título: 12 — Colisão por retângulos
 * Modo: c
 * Nível: 2
 * Objetivo: collision_check compara dois retângulos (x, y, largura, altura).
 * Leve o quadrado amarelo até as moedas; o placar conta os pontos.
 */
#include <wakatta.h>

int mx[5];
int my[5];

int main() {
    int x;
    int y;
    int pontos;
    char i;
    video_mode(MODE_TILES | MODE_SPRITES);
    palette_set(0, DARK_GREEN);
    palette_set(1, WHITE);
    palette_set(17, YELLOW); palette_set(18, ORANGE);
    palette_set(21, AMBER);  palette_set(22, WHITE);
    sprite_from_text(1,
        "11111111" "12222221" "12111121" "12111121"
        "12111121" "12111121" "12222221" "11111111");
    sprite_from_text(2,
        "00111100" "01122110" "11211211" "11211211"
        "11211211" "11211211" "01122110" "00111100");
    sprites_clear();
    for (i = 0; i < 5; i++) { mx[i] = 20 + random_range(216); my[i] = 30 + random_range(190); }
    x = 120; y = 120; pontos = 0;
    draw_text(1, 1, "PONTOS:", PAL0);
    while (1) {
        if (key_down(BTN_LEFT)) x -= 2;
        if (key_down(BTN_RIGHT)) x += 2;
        if (key_down(BTN_UP)) y -= 2;
        if (key_down(BTN_DOWN)) y += 2;
        if (x < 0) x = 0;
        if (x > 248) x = 248;
        if (y < 16) y = 16;
        if (y > 232) y = 232;
        for (i = 0; i < 5; i++) {
            if (collision_check(x, y, 8, 8, mx[i], my[i], 8, 8)) {
                pontos++;
                sound_play(CH_PULSE1, NOTE_E5, 12, 6);
                mx[i] = 20 + random_range(216);
                my[i] = 30 + random_range(190);
            }
            sprite_set(i + 1, mx[i], my[i], 2, 1);
        }
        sprite_set(0, x, y, 1, 0);
        draw_number(9, 1, pontos, 3, PAL0);
        wait_vblank();
    }
    return 0;
}
