/* Título: Invasores
 * Modo: jogos
 * Nível: 3
 * Uma formação de 40 naves desce em direção ao planeta. Destrua todas
 * antes que cheguem ao chão. Disco bônus atravessa o topo de vez em quando.
 * Controles: ←/→ movem · A (X/Espaço) atira · START pausa.
 * Conceito-chave: a formação é desenhada no TILEMAP e se move com o SCROLL
 * de hardware (mover 40 naves custa só 2 escritas!). O placar fica parado
 * com split_set(). Coordenada da tela → coordenada do mapa: x_mapa = x - ox.
 * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.
 */
#include <wakatta.h>

#define COLS 8
#define LINS 5
#define COL0 4             /* coluna do tilemap da primeira nave */
#define JOG_Y 208
#define CHAO 27            /* linha do tilemap do chão */
#define T_NAVE 128         /* 3 tipos x 2 metades: 128..133 */
#define T_CHAO 134
#define T_BOOM 135

char vivo[COLS * LINS];
char restam;
char topo;                 /* linha do tilemap da primeira fileira */
int ox;                    /* deslocamento horizontal da formação (pixels) */
char dir;                  /* 1 = direita, 0 = esquerda */
char ritmo; char cont;
int jx;                    /* jogador */
int tx; int ty;            /* tiro do jogador (ty < 0: sem tiro) */
int ex[3]; int ey[3];      /* tiros inimigos */
int ux; char ux_ativo;     /* disco bônus */
char vidas;
int pontos;
char onda;
char boom_c; char boom_l; char boom_t;   /* explosão a apagar */

void graficos(void) {
    video_mode(MODE_TILES | MODE_SPRITES);
    palette_set(0, BLACK);
    palette_set(1, WHITE); palette_set(2, YELLOW); palette_set(3, GRAY);       /* HUD */
    palette_set(5, 0xE9); palette_set(6, 0xEC); palette_set(7, 0xE5);          /* naves tipo A */
    palette_set(9, 0x89); palette_set(10, 0x8C); palette_set(11, 0x85);        /* tipo B */
    palette_set(13, 0x59); palette_set(14, 0x5C); palette_set(15, 0x55);       /* tipo C / chão */
    palette_set(17, 0x99); palette_set(18, WHITE); palette_set(19, 0x95);      /* jogador */
    palette_set(21, RED); palette_set(22, YELLOW); palette_set(23, WHITE);     /* tiros, disco */
    /* nave A: metade esquerda e direita (16 x 8) */
    tile_from_text(128, "00000111" "00011222" "00122122" "01222222" "11112111" "00110000" "01100000" "00000000");
    tile_from_text(129, "11100000" "22211000" "22122100" "22222210" "11121111" "00001100" "00000110" "00000000");
    /* nave B */
    tile_from_text(130, "00100000" "00010001" "00111222" "01121211" "11122222" "10111111" "10100000" "00011000");
    tile_from_text(131, "00000100" "10001000" "22211100" "11212110" "22222111" "11111101" "00000101" "00011000");
    /* nave C */
    tile_from_text(132, "00000011" "00001122" "00011212" "00011222" "00000110" "00001101" "00011000" "00000000");
    tile_from_text(133, "11000000" "22110000" "21211000" "22211000" "01100000" "10110000" "00011000" "00000000");
    tile_from_text(T_CHAO, "22222222" "11111111" "13131313" "31313131" "33333333" "33333333" "33333333" "33333333");
    tile_from_text(T_BOOM, "10010010" "01000100" "00101000" "11000011" "00010100" "00100010" "01001001" "10000000");
    sprite_from_text(1, "00000001" "00000012" "00000112" "01111222" "12222222" "12222222" "11111111" "00000000");
    sprite_from_text(2, "10000000" "21000000" "21100000" "22211110" "22222221" "22222221" "11111111" "00000000");
    sprite_from_text(3, "00011000" "00011000" "00011000" "00011000" "00011000" "00000000" "00000000" "00000000");
    sprite_from_text(4, "00100000" "00010000" "00100000" "00010000" "00100000" "00010000" "00000000" "00000000");
    sprite_from_text(5, "00000111" "00111222" "01212121" "11111111" "00110011" "00000000" "00000000" "00000000");
    sprite_from_text(6, "11100000" "22211100" "12121210" "11111111" "11001100" "00000000" "00000000" "00000000");
}

char tipo_da_linha(char l) {
    if (l == 0) return 2;
    if (l < 3) return 1;
    return 0;
}

void desenhar_nave(char c, char l, char linha_mapa) {
    char t;
    t = tipo_da_linha(l);
    draw_tile(COL0 + c * 3, linha_mapa, T_NAVE + t * 2, t + 1);
    draw_tile(COL0 + c * 3 + 1, linha_mapa, T_NAVE + t * 2 + 1, t + 1);
}

void apagar(char col, char lin) {
    draw_tile(col, lin, ' ', PAL0);
    draw_tile(col + 1, lin, ' ', PAL0);
}

void hud(void) {
    draw_number(7, 0, pontos, 5, PAL0);
    draw_number(19, 0, onda, 2, PAL0);
    draw_number(29, 0, vidas, 1, PAL0);
}

void nova_onda(void) {
    char c; char l; char i;
    tilemap_fill(' ', PAL0);
    draw_text(0, 0, "PONTOS", PAL0); draw_text(14, 0, "ONDA", PAL0); draw_text(23, 0, "VIDAS", PAL0);
    for (i = 0; i < 64; i++) draw_tile(i, CHAO, T_CHAO, PAL3);   /* chão: padrão repetido, o scroll não aparece */
    topo = 3 + onda; if (topo > 8) topo = 8;
    for (l = 0; l < LINS; l++)
        for (c = 0; c < COLS; c++) { vivo[l * COLS + c] = 1; desenhar_nave(c, l, topo + l * 2); }
    restam = COLS * LINS;
    ox = 0; dir = 1; cont = 0;
    ty = -1; ex[0] = -1; ex[1] = -1; ex[2] = -1; ey[0] = 300; ey[1] = 300; ey[2] = 300;
    ux_ativo = 0; boom_t = 0;
    hud();
}

/* Desce a formação uma linha de tiles: desenha embaixo e apaga em cima. */
void descer(void) {
    char c; char l; char lin;
    for (l = LINS; l > 0; l--)
        for (c = 0; c < COLS; c++)
            if (vivo[(l - 1) * COLS + c]) {
                lin = topo + (l - 1) * 2;
                desenhar_nave(c, l - 1, lin + 1);
                apagar(COL0 + c * 3, lin);
            }
    topo++;
}

/* O tiro do jogador (em coordenadas de tela) acertou alguma nave? */
char acertar(int sx, int sy) {
    int wx; char col; char lin; char c; char l;
    wx = sx - ox;
    if (wx < 0) return 0;
    col = wx >> 3; lin = sy >> 3;
    if (lin < topo || lin >= topo + LINS * 2) return 0;
    if (((lin - topo) & 1) != 0) return 0;          /* linha vazia entre fileiras */
    if (col < COL0) return 0;
    c = (col - COL0) / 3;
    if ((col - COL0) % 3 == 2 || c >= COLS) return 0;  /* espaço entre naves */
    l = (lin - topo) >> 1;
    if (!vivo[l * COLS + c]) return 0;
    vivo[l * COLS + c] = 0;
    restam--;
    if (boom_t) apagar(boom_c, boom_l);
    boom_c = COL0 + c * 3; boom_l = lin; boom_t = 8;
    draw_tile(boom_c, lin, T_BOOM, PAL0); draw_tile(boom_c + 1, lin, T_BOOM, PAL0);
    pontos += 10 * (tipo_da_linha(l) + 1);
    hud();
    sound_play(CH_NOISE, 1500, 12, 8);
    return 1;
}

void inimigo_atira(void) {
    char i; char c; char l;
    for (i = 0; i < 3; i++) if (ey[i] > 240) break;
    if (i == 3) return;
    c = random_range(COLS);
    for (l = LINS; l > 0; l--)
        if (vivo[(l - 1) * COLS + c]) {
            ex[i] = COL0 * 8 + c * 24 + 4 + ox;
            ey[i] = (topo + (l - 1) * 2) * 8 + 8;
            return;
        }
}

char jogar(void) {
    char i;
    while (1) {
        if (key_pressed(BTN_START)) {
            split_set(0); scroll_set(0, 0);
            draw_text(13, 20, "PAUSA", PAL0);
            wait_vblank();
            while (!key_pressed(BTN_START)) wait_vblank();
            draw_text(13, 20, "     ", PAL0);
            split_set(8);
        }
        /* jogador */
        if (key_down(BTN_LEFT) && jx > 4) jx -= 2;
        if (key_down(BTN_RIGHT) && jx < 236) jx += 2;
        if (key_pressed(BTN_A) && ty < 0) { tx = jx + 4; ty = JOG_Y - 6; sound_play(CH_PULSE1, 900, 8, 4); sound_sweep(CH_PULSE1, 0xF0); }
        if (ty >= 0) {
            ty -= 5;
            if (ty < 10) ty = -1;
            else if (acertar(tx + 3, ty)) ty = -1;
            else if (ux_ativo && collision_check(tx, ty, 8, 8, ux, 20, 16, 8)) {
                ux_ativo = 0; ty = -1; pontos += 150; hud();
                sound_play(CH_PULSE2, 1400, 14, 15);
            }
        }
        /* formação: anda 1 pixel a cada "ritmo" quadros (mais rápida com menos naves) */
        ritmo = restam / 5 + 1;
        cont++;
        if (cont >= ritmo) {
            cont = 0;
            if (dir) ox++; else ox--;
            if (ox > 24 || ox < -24) {
                dir = !dir;
                descer();
                sound_play(CH_TRIANGLE, 80 + topo * 4, 12, 6);
                if (topo + LINS * 2 - 1 >= 25) return 0;     /* chegaram ao chão */
            }
            scroll_set((512 - ox) & 511, 0);
        }
        if (boom_t) { boom_t--; if (boom_t == 0) apagar(boom_c, boom_l); }
        /* tiros inimigos */
        if ((random() & 63) < onda + 1) inimigo_atira();
        for (i = 0; i < 3; i++) {
            if (ey[i] <= 240) {
                ey[i] += 3;
                if (collision_check(ex[i], ey[i], 4, 6, jx + 2, JOG_Y + 2, 12, 6)) {
                    ey[i] = 300;
                    vidas--; hud();
                    sound_play(CH_NOISE, 300, 15, 30);
                    sprite_hide(0); sprite_hide(1);
                    delay_frames(45);
                    if (vidas == 0) return 0;
                }
            }
            sprite_set(4 + i, ex[i], ey[i], 4, 1);
        }
        /* disco bônus */
        if (!ux_ativo && random_range(600) == 0) { ux_ativo = 1; ux = 0; }
        if (ux_ativo) { ux += 2; if (ux > 240) ux_ativo = 0; }
        if (ux_ativo) { sprite_set(7, ux, 20, 5, 1); sprite_set(8, ux + 8, 20, 6, 1); }
        else { sprite_hide(7); sprite_hide(8); }
        sprite_set(0, jx, JOG_Y, 1, 0);
        sprite_set(1, jx + 8, JOG_Y, 2, 0);
        sprite_set(2, tx, ty, 3, 1);
        if (restam == 0) return 1;
        wait_vblank();
    }
    return 0;
}

int main() {
    graficos();
    while (1) {
        sprites_clear(); split_set(0); scroll_set(0, 0);
        tilemap_fill(' ', PAL0);
        draw_text(11, 6, "INVASORES", PAL0);
        draw_tile(10, 10, 132, PAL3); draw_tile(11, 10, 133, PAL3); draw_text(13, 10, "= 30", PAL0);
        draw_tile(10, 12, 130, PAL2); draw_tile(11, 12, 131, PAL2); draw_text(13, 12, "= 20", PAL0);
        draw_tile(10, 14, 128, PAL1); draw_tile(11, 14, 129, PAL1); draw_text(13, 14, "= 10", PAL0);
        draw_text(10, 19, "APERTE START", PAL0);
        draw_text(3, 22, "SETAS MOVEM, A ATIRA", PAL0);
        wait_vblank();
        while (!key_pressed(BTN_START)) wait_vblank();
        onda = 1; vidas = 3; pontos = 0; jx = 120;
        while (1) {
            nova_onda();
            split_set(8);                    /* linha 0 (placar) não rola */
            if (!jogar()) break;
            onda++;
            sound_play(CH_PULSE2, 1047, 12, 30);
        }
        split_set(0); scroll_set(0, 0); sprites_clear();
        sound_play(CH_TRIANGLE, 100, 15, 50);
        draw_text(11, 16, "FIM DE JOGO", PAL0);
        draw_text(10, 18, "APERTE START", PAL0);
        delay_frames(30);
        while (!key_pressed(BTN_START)) wait_vblank();
    }
    return 0;
}
