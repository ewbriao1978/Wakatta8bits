/* Título: 11 — Rolagem com placar fixo
 * Modo: c
 * Nível: 3
 * Objetivo: o tilemap tem 512 × 480 pixels; camera_set escolhe a parte
 * visível. split_set(16) mantém as duas primeiras linhas de tiles paradas
 * (placar). Setas movem a câmera.
 */
#include <wakatta.h>

int main() {
    int cx;
    int cy;
    char x;
    char y;
    video_mode(MODE_TILES);
    palette_set(0, SKY);
    palette_set(1, WHITE); palette_set(2, GREEN); palette_set(3, BROWN);
    palette_set(5, BLACK); palette_set(6, YELLOW); palette_set(7, RED);
    tile_from_text(130,
        "22222222" "23222232" "33333333" "33333333"
        "33313333" "33333333" "33333133" "33333333");
    tile_from_text(131,
        "00011000" "00111100" "01111110" "11111111"
        "00000000" "00000000" "00000000" "00000000");
    /* um mundo de 64 × 60 tiles */
    for (y = 2; y < 60; y++)
        for (x = 0; x < 64; x++) {
            if ((y >= 26 && y < 30) || y >= 56 || (y >= 20 && y < 26 && (x & 15) < 3)) draw_tile(x, y, 130, PAL0);
            else if (((x * 7 + y * 3) & 31) == 0) draw_tile(x, y, 131, PAL0);
        }
    draw_text(36, 12, "MUNDO DE 64 X 60 TILES", PAL1);
    draw_text(4, 40, "A SEGUNDA TELA DE BAIXO", PAL1);
    for (x = 0; x < 64; x++) { draw_tile(x, 0, 1, PAL1); draw_tile(x, 1, ' ', PAL1); }
    draw_text(1, 1, "CAMERA X:     Y:", PAL1);
    split_set(16);
    cx = 0; cy = 0;
    while (1) {
        if (key_down(BTN_RIGHT)) cx += 2;
        if (key_down(BTN_LEFT)) cx -= 2;
        if (key_down(BTN_DOWN) && cy < 238) cy += 2;
        if (key_down(BTN_UP) && cy > 0) cy -= 2;
        cx = cx & 511;            /* o mapa "dá a volta" horizontalmente */
        camera_set(cx, cy);
        draw_number(11, 1, cx, 3, PAL1);
        draw_number(18, 1, cy, 3, PAL1);
        wait_vblank();
    }
    return 0;
}
