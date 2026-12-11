/* Título: 08 — Sprite controlado pelo jogador
 * Modo: c
 * Nível: 2
 * Objetivo: o laço de jogo: ler o controle, atualizar, esperar o VBlank.
 * Use as setas; A (tecla X) troca a cor. Clique na tela antes de jogar.
 */
#include <wakatta.h>

int main() {
    int x;
    int y;
    char pal;
    screen_clear(DARK_BLUE);
    palette_set(17, YELLOW);  palette_set(18, ORANGE); palette_set(19, BLACK);   /* sprite pal 0 */
    palette_set(21, CYAN);    palette_set(22, BLUE);   palette_set(23, BLACK);   /* sprite pal 1 */
    sprite_from_text(1,
        "00111100"
        "01111110"
        "11311311"
        "11111111"
        "12111121"
        "11222211"
        "01111110"
        "00111100");
    sprites_clear();
    x = 124; y = 112; pal = 0;
    while (1) {
        if (key_down(BTN_LEFT) && x > 0) x--;
        if (key_down(BTN_RIGHT) && x < 248) x++;
        if (key_down(BTN_UP) && y > 0) y--;
        if (key_down(BTN_DOWN) && y < 232) y++;
        if (key_pressed(BTN_A)) pal = pal ^ 1;
        sprite_set(0, x, y, 1, pal);
        wait_vblank();
    }
    return 0;
}
