/* Título: Pong
 * Modo: jogos
 * Nível: 1
 * Jogo de tênis de mesa para 1 jogador contra a CPU (ou 2 jogadores:
 * o controle 2 assume a raquete direita quando aperta qualquer direção).
 * Controles: ↑/↓ movem a raquete · START começa e pausa.
 * Conceitos: sprites, colisão por retângulos, placar com tiles, som.
 * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.
 */
#include <wakatta.h>

#define ALTURA_RAQ 24
#define PONTOS_VITORIA 7

int bx;  int by;          /* bola */
int vx;  int vy;
int p1;  int p2;          /* topo das raquetes (y) */
char pontos1; char pontos2;
char humano2;             /* 1 se o controle 2 está jogando */

void desenhar_raquete(char s, int x, int y) {
    sprite_set(s, x, y, 1, 0);
    sprite_set(s + 1, x, y + 8, 1, 0);
    sprite_set(s + 2, x, y + 16, 1, 0);
}

void placar(void) {
    draw_number(12, 1, pontos1, 1, PAL0);
    draw_number(19, 1, pontos2, 1, PAL0);
}

void sacar(char direcao) {
    bx = 124; by = 116;
    vx = direcao ? 2 : -2;
    vy = random_range(2) ? 1 : -1;
}

void preparar_graficos(void) {
    video_mode(MODE_TILES | MODE_SPRITES);
    palette_set(0, BLACK);
    palette_set(1, WHITE); palette_set(2, GRAY);
    palette_set(17, WHITE);
    tile_from_text(128,                      /* traço da rede */
        "00011000" "00011000" "00011000" "00000000"
        "00011000" "00011000" "00011000" "00000000");
    sprite_from_text(1,                      /* pedaço de raquete */
        "01111110" "11111111" "11111111" "11111111"
        "11111111" "11111111" "11111111" "01111110");
    sprite_from_text(2,                      /* bola */
        "00111100" "01111110" "11111111" "11111111"
        "11111111" "11111111" "01111110" "00111100");
    tilemap_fill(' ', PAL0);
    sprites_clear();
}

void tela_titulo(void) {
    char y;
    preparar_graficos();
    draw_text(14, 8, "PONG", PAL0);
    draw_text(10, 14, "APERTE START", PAL0);
    draw_text(4, 18, "SETAS: MOVER A RAQUETE", PAL0);
    draw_text(4, 20, "CONTROLE 2: SEGUNDO JOGADOR", PAL0);
    draw_text(4, 22, "PRIMEIRO A FAZER 7 VENCE", PAL0);
    while (!key_pressed(BTN_START)) wait_vblank();
    preparar_graficos();
    for (y = 3; y < 30; y++) draw_tile(15, y, 128, PAL0);   /* rede */
}

char jogar(void) {
    int alvo;
    pontos1 = 0; pontos2 = 0; humano2 = 0;
    p1 = 104; p2 = 104;
    placar();
    sacar(1);
    while (1) {
        if (key_pressed(BTN_START)) {                 /* pausa */
            draw_text(13, 14, "PAUSA", PAL0);
            wait_vblank();
            while (!key_pressed(BTN_START)) wait_vblank();
            draw_text(13, 14, "     ", PAL0);
        }
        /* jogador 1 */
        if (key_down(BTN_UP) && p1 > 24) p1 -= 3;
        if (key_down(BTN_DOWN) && p1 < 232 - ALTURA_RAQ) p1 += 3;
        /* jogador 2: humano (controle 2) ou CPU */
        if (PAD2) humano2 = 1;
        if (humano2) {
            if (pad2_down(BTN_UP) && p2 > 24) p2 -= 3;
            if (pad2_down(BTN_DOWN) && p2 < 232 - ALTURA_RAQ) p2 += 3;
        } else if (vx > 0) {
            alvo = by - 8;
            if (alvo > p2 + 2 && p2 < 232 - ALTURA_RAQ) p2 += 2;
            if (alvo < p2 - 2 && p2 > 24) p2 -= 2;
        }
        /* bola */
        bx += vx; by += vy;
        if (by < 24) { by = 24; vy = -vy; sound_play(CH_PULSE1, 300, 8, 3); }
        if (by > 224) { by = 224; vy = -vy; sound_play(CH_PULSE1, 300, 8, 3); }
        if (vx < 0 && collision_check(bx, by, 8, 8, 16, p1, 8, ALTURA_RAQ)) {
            vx = -vx; if (vx < 5) vx++;
            vy = (by - p1 - 8) / 4;                 /* ângulo depende do ponto de contato */
            if (vy == 0) vy = 1;
            sound_play(CH_PULSE1, 600, 12, 4);
        }
        if (vx > 0 && collision_check(bx, by, 8, 8, 232, p2, 8, ALTURA_RAQ)) {
            vx = -vx; if (vx > -5) vx--;
            vy = (by - p2 - 8) / 4;
            if (vy == 0) vy = -1;
            sound_play(CH_PULSE1, 600, 12, 4);
        }
        if (bx < 0) { pontos2++; placar(); sound_play(CH_TRIANGLE, 150, 15, 20); sacar(0); delay_frames(30); }
        if (bx > 248) { pontos1++; placar(); sound_play(CH_TRIANGLE, 400, 15, 20); sacar(1); delay_frames(30); }
        if (pontos1 == PONTOS_VITORIA) return 1;
        if (pontos2 == PONTOS_VITORIA) return 2;
        desenhar_raquete(0, 16, p1);
        desenhar_raquete(3, 232, p2);
        sprite_set(6, bx, by, 2, 0);
        wait_vblank();
    }
    return 0;
}

int main() {
    char vencedor;
    while (1) {
        tela_titulo();
        vencedor = jogar();
        sprites_clear();
        tilemap_fill(' ', PAL0);
        placar();
        if (vencedor == 1) draw_text(9, 12, "VOCE VENCEU!", PAL0);
        else draw_text(8, 12, humano2 ? "JOGADOR 2 VENCEU" : "A CPU VENCEU", PAL0);
        draw_text(8, 16, "APERTE START", PAL0);
        wait_vblank();
        while (!key_pressed(BTN_START)) wait_vblank();
    }
    return 0;
}
