/* Título: Breakout
 * Modo: jogos
 * Nível: 2
 * Destrua todos os tijolos rebatendo a bola com a raquete. 3 vidas.
 * Controles: ←/→ movem a raquete · A lança a bola · START pausa.
 * Conceitos: tilemap como mapa de colisão (pixel → coluna/linha de tile),
 * subpaletas por linha de tijolos, sprites, som.
 * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.
 */
#include <wakatta.h>

#define T_TIJ_E 128        /* metade esquerda do tijolo */
#define T_TIJ_D 129        /* metade direita */
#define T_PAREDE 130
#define RAQ_Y 216

int bx; int by; int vx; int vy;
int rx;                    /* raquete: x da borda esquerda (32 px de largura) */
char presa;                /* bola presa na raquete antes do lançamento */
char vidas;
int pontos;
int restantes;
char fase;

void graficos(void) {
    video_mode(MODE_TILES | MODE_SPRITES);
    palette_set(0, 0x01);
    palette_set(1, WHITE); palette_set(2, GRAY); palette_set(3, DARK_GRAY);
    /* quatro subpaletas, uma cor de tijolo em cada */
    palette_set(5, 0x17); palette_set(6, 0x1B); palette_set(7, 0x13);
    palette_set(9, 0x37); palette_set(10, 0x3B); palette_set(11, 0x33);
    palette_set(13, 0x77); palette_set(14, 0x7B); palette_set(15, 0x73);
    palette_set(17, WHITE); palette_set(18, CYAN); palette_set(19, BLUE);
    tile_from_text(T_TIJ_E,
        "22222222" "21111111" "21111111" "21111111"
        "21111111" "21111111" "33333333" "00000000");
    tile_from_text(T_TIJ_D,
        "22222220" "11111130" "11111130" "11111130"
        "11111130" "11111130" "33333330" "00000000");
    tile_from_text(T_PAREDE,
        "12121212" "21212121" "12121212" "21212121"
        "12121212" "21212121" "12121212" "21212121");
    sprite_from_text(1,                       /* bola */
        "00000000" "00111000" "01211100" "01111100"
        "01111100" "00111000" "00000000" "00000000");
    sprite_from_text(2,                       /* raquete: ponta esquerda */
        "00000000" "03333333" "32222222" "32111111"
        "32111111" "33333333" "03333333" "00000000");
    sprite_from_text(3,                       /* raquete: meio */
        "00000000" "33333333" "22222222" "11111111"
        "11111111" "33333333" "33333333" "00000000");
    sprite_from_text(4,                       /* raquete: ponta direita */
        "00000000" "33333330" "22222223" "11111123"
        "11111123" "33333333" "33333330" "00000000");
}

void montar_fase(void) {
    char c; char l; char pal;
    tilemap_fill(' ', PAL0);
    for (l = 2; l < 30; l++) { draw_tile(0, l, T_PAREDE, PAL0); draw_tile(31, l, T_PAREDE, PAL0); }
    for (c = 0; c < 32; c++) draw_tile(c, 2, T_PAREDE, PAL0);
    restantes = 0;
    for (l = 5; l < 11; l++) {
        pal = 1 + (l - 5) / 2;
        for (c = 1; c < 31; c = c + 2) {
            if (fase > 1 && ((c + l) & 3) == 0) continue;   /* fase 2+: buracos no muro */
            draw_tile(c, l, T_TIJ_E, pal);
            draw_tile(c + 1, l, T_TIJ_D, pal);
            restantes++;
        }
    }
    draw_text(1, 0, "PONTOS", PAL0);
    draw_text(14, 0, "FASE", PAL0);
    draw_text(22, 0, "VIDAS", PAL0);
}

void hud(void) {
    draw_number(8, 0, pontos, 5, PAL0);
    draw_number(19, 0, fase, 1, PAL0);
    draw_number(28, 0, vidas, 1, PAL0);
}

/* Se o ponto (px, py) está num tijolo, apaga o tijolo e devolve 1. */
char acertou(int px, int py) {
    char c; char l; char t;
    c = px >> 3; l = py >> 3;
    t = vram_read(0x2000 + (l << 6) + c);
    if (t == T_TIJ_D) { c--; t = T_TIJ_E; }
    if (t != T_TIJ_E) return 0;
    draw_tile(c, l, ' ', PAL0);
    draw_tile(c + 1, l, ' ', PAL0);
    restantes--;
    pontos += 10 * (11 - l);              /* tijolos mais altos valem mais */
    hud();
    sound_play(CH_PULSE1, 400 + l * 60, 12, 4);
    return 1;
}

void desenhar(void) {
    sprite_set(0, bx, by, 1, 0);
    sprite_set(1, rx, RAQ_Y, 2, 0);
    sprite_set(2, rx + 8, RAQ_Y, 3, 0);
    sprite_set(3, rx + 16, RAQ_Y, 3, 0);
    sprite_set(4, rx + 24, RAQ_Y, 4, 0);
}

char jogar(void) {
    int cx; int cy;
    while (1) {
        if (key_pressed(BTN_START)) {
            draw_text(13, 16, "PAUSA", PAL0);
            wait_vblank();
            while (!key_pressed(BTN_START)) wait_vblank();
            draw_text(13, 16, "     ", PAL0);
        }
        if (key_down(BTN_LEFT) && rx > 8) rx -= 3;
        if (key_down(BTN_RIGHT) && rx < 216) rx += 3;
        if (presa) {
            bx = rx + 13; by = RAQ_Y - 6;
            if (key_pressed(BTN_A) || key_pressed(BTN_UP)) { presa = 0; vx = 2; vy = -2; }
        } else {
            /* movimento separado por eixo: facilita saber de que lado bateu */
            bx += vx;
            cx = bx + 3; cy = by + 3;              /* centro da bola */
            if (bx < 8 || bx > 242) { vx = -vx; bx += vx; }
            else if (acertou(vx > 0 ? bx + 6 : bx + 1, cy)) { vx = -vx; bx += vx; }
            by += vy;
            cx = bx + 3;
            if (by < 23) { vy = -vy; by = 23; }
            else if (acertou(cx, vy > 0 ? by + 6 : by + 1)) { vy = -vy; by += vy; }
            /* raquete */
            if (vy > 0 && by + 6 >= RAQ_Y && by + 6 <= RAQ_Y + 4 && bx + 6 >= rx && bx <= rx + 32) {
                vy = -2;
                cx = bx + 3 - rx;                  /* 0..32: onde bateu na raquete */
                if (cx < 8) vx = -3;
                else if (cx < 16) vx = -2;
                else if (cx < 24) vx = 2;
                else vx = 3;
                sound_play(CH_PULSE2, 250, 10, 3);
            }
            if (by > 236) {                       /* perdeu a bola */
                vidas--; hud();
                sound_play(CH_TRIANGLE, 110, 15, 25);
                if (vidas == 0) return 0;
                presa = 1;
                delay_frames(30);
            }
        }
        if (restantes == 0) return 1;
        desenhar();
        wait_vblank();
    }
    return 0;
}

void tela(char* l1, char* l2) {
    sprites_clear();
    draw_text(9, 14, l1, PAL0);
    draw_text(9, 17, l2, PAL0);
    wait_vblank();
    while (!key_pressed(BTN_START)) wait_vblank();
}

int main() {
    graficos();
    while (1) {
        fase = 1; pontos = 0; vidas = 3;
        montar_fase(); hud();
        draw_text(11, 14, "BREAKOUT", PAL0);
        draw_text(10, 17, "APERTE START", PAL0);
        draw_text(4, 20, "SETAS MOVEM, A LANCA", PAL0);
        while (!key_pressed(BTN_START)) wait_vblank();
        while (1) {
            montar_fase(); hud();
            rx = 112; presa = 1;
            if (!jogar()) break;
            fase++;
            sound_play(CH_PULSE1, 1047, 12, 20);
        }
        tela(" FIM DE JOGO", "APERTE START");
    }
    return 0;
}
