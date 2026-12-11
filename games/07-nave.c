/* Título: Nave na caverna
 * Modo: jogos
 * Nível: 3
 * A nave voa por uma caverna sem fim. Segure A para acelerar o motor e
 * subir; solte para cair. Pegue os cristais e não encoste nas paredes.
 * Controles: A (X/Espaço) ou ↑ sobe · START começa e pausa.
 * Conceitos: scroll horizontal contínuo, tilemap como BUFFER CIRCULAR
 * (64 colunas: a coluna que sai pela esquerda é redesenhada à direita),
 * física com velocidade em "subpixels" (posição × 16), colisão lendo a VRAM.
 * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.
 */
#include <wakatta.h>

#define T_ROCHA 128
#define T_BORDA_C 129      /* borda de cima da rocha (teto) */
#define T_BORDA_B 130      /* borda de baixo (chão) */
#define T_CRISTAL 131
#define NAVE_X 48

int camera;                /* pixels percorridos */
char proxima_col;          /* próxima coluna do tilemap a gerar (0..63) */
char teto; char chao;      /* linhas (tiles) da caverna na coluna atual */
char largura;
int y16;  int vy;          /* posição vertical × 16 e velocidade (subpixels) */
unsigned int distancia;
int pontos;
int recorde;

void graficos(void) {
    video_mode(MODE_TILES | MODE_SPRITES);
    palette_set(0, 0x01);
    palette_set(1, 0x24); palette_set(2, 0x27); palette_set(3, 0x21);          /* rocha */
    palette_set(5, WHITE); palette_set(6, YELLOW); palette_set(7, GRAY);        /* HUD */
    palette_set(9, 0xA9); palette_set(10, 0xAD); palette_set(11, 0xA5);        /* cristal */
    palette_set(17, 0x0D); palette_set(18, 0xC9); palette_set(19, 0x29);       /* nave */
    tile_from_text(T_ROCHA, "11111111" "11131111" "11111111" "13111113" "11111111" "11111311" "11311111" "11111111");
    tile_from_text(T_BORDA_C, "11111111" "11131111" "11111111" "31113111" "22122212" "02200220" "00000000" "00000000");
    tile_from_text(T_BORDA_B, "00000000" "00000000" "00220000" "02122022" "21112211" "11111111" "13111311" "11111111");
    tile_from_text(T_CRISTAL, "00011000" "00122100" "01223210" "12233221" "12233221" "01222210" "00122100" "00011000");
    sprite_from_text(1, "00000000" "11000000" "12211100" "12222211" "11222222" "33111111" "03300000" "00000000");
    sprite_from_text(2, "00000000" "00000000" "00000000" "11110000" "22221110" "11111100" "00000000" "00000000");
    sprite_from_text(3, "00000000" "00000000" "00000000" "00000000" "03300000" "30000000" "00000000" "00000000");
}

/* Gera uma coluna inteira da caverna (linhas 2..29) na coluna c do tilemap. */
void gerar_coluna(char c) {
    char l; char t;
    /* passeio aleatório do teto, com largura que diminui aos poucos */
    t = random_range(3);
    if (t == 0 && teto > 3) teto--;
    if (t == 2 && teto + largura < 28) teto++;
    chao = teto + largura;
    for (l = 2; l < 30; l++) {
        if (l < teto) draw_tile(c, l, T_ROCHA, PAL0);
        else if (l == teto) draw_tile(c, l, T_BORDA_C, PAL0);
        else if (l == chao) draw_tile(c, l, T_BORDA_B, PAL0);
        else if (l > chao) draw_tile(c, l, T_ROCHA, PAL0);
        else draw_tile(c, l, ' ', PAL0);
    }
    if (random_range(12) == 0) draw_tile(c, teto + 1 + random_range(largura - 1), T_CRISTAL, PAL2);
}

char tile_na_tela(int sx, int sy) {
    int wx;
    wx = (sx + camera) & 511;                     /* tela → mundo (o mapa tem 512 px) */
    return vram_read(0x2000 + ((sy >> 3) << 6) + (wx >> 3));
}

void hud(void) {
    draw_number(10, 0, distancia, 5, PAL1);
    draw_number(26, 0, pontos, 5, PAL1);
}

char jogar(void) {
    char i; char t; int sy; char vel;
    tilemap_fill(' ', PAL0);
    draw_text(0, 0, "DISTANCIA", PAL1); draw_text(19, 0, "PONTOS", PAL1);
    teto = 6; largura = 18;
    for (i = 0; i < 40; i++) gerar_coluna(i);
    proxima_col = 40;
    camera = 0; distancia = 0; pontos = 0;
    y16 = 120 * 16; vy = 0; vel = 1;
    split_set(16);
    hud();
    while (1) {
        if (key_pressed(BTN_START)) {
            draw_text(13, 1, "PAUSA", PAL1);
            wait_vblank();
            while (!key_pressed(BTN_START)) wait_vblank();
            draw_text(13, 1, "     ", PAL1);
        }
        /* física: gravidade puxa, motor empurra; velocidade limitada */
        if (key_down(BTN_A) || key_down(BTN_UP)) { vy -= 3; sound_play(CH_NOISE, 90, 3, 2); }
        else vy += 2;
        if (vy > 32) vy = 32;
        if (vy < -32) vy = -32;
        y16 += vy;
        sy = y16 >> 4;
        /* avança a câmera; a cada 8 px uma coluna nova entra pela direita */
        camera += vel;
        if ((camera & 7) < vel) {
            gerar_coluna(proxima_col);
            proxima_col = (proxima_col + 1) & 63;
            distancia++;
            if ((distancia & 127) == 0 && largura > 9) largura--;     /* aperta a caverna */
            if ((distancia & 7) == 0) hud();
        }
        if (distancia > 600) vel = 2;
        scroll_set(camera & 511, 0);
        /* colisão: 3 pontos da nave */
        t = tile_na_tela(NAVE_X + 14, sy + 4);
        if (t == T_CRISTAL) {
            pontos += 50; hud();
            sound_play(CH_PULSE1, 1760, 12, 6);
            draw_tile(((NAVE_X + 14 + camera) & 511) >> 3, (sy + 4) >> 3, ' ', PAL0);
        } else if (t != ' ' && t != 0) return 0;
        t = tile_na_tela(NAVE_X + 2, sy + 2);
        if (t == T_ROCHA || t == T_BORDA_C || t == T_BORDA_B) return 0;
        t = tile_na_tela(NAVE_X + 2, sy + 6);
        if (t == T_ROCHA || t == T_BORDA_C || t == T_BORDA_B) return 0;
        if (sy < 16 || sy > 232) return 0;
        sprite_set(0, NAVE_X, sy, 1, 0);
        sprite_set(1, NAVE_X + 8, sy, 2, 0);
        if (key_down(BTN_A) || key_down(BTN_UP)) sprite_set(2, NAVE_X - 8 + (timer() & 1), sy, 3, 0);
        else sprite_hide(2);
        wait_vblank();
    }
    return 0;
}

int main() {
    graficos();
    recorde = 0;
    while (1) {
        sprites_clear(); split_set(0); scroll_set(0, 0);
        tilemap_fill(' ', PAL0);
        draw_text(8, 8, "NAVE NA CAVERNA", PAL1);
        draw_text(4, 13, "SEGURE A OU CIMA: SOBE", PAL1);
        draw_text(4, 15, "SOLTE: A NAVE CAI", PAL1);
        draw_text(4, 17, "PEGUE OS CRISTAIS", PAL1);
        draw_tile(22, 17, T_CRISTAL, PAL2);
        draw_text(10, 21, "APERTE START", PAL1);
        draw_text(10, 25, "RECORDE", PAL1); draw_number(18, 25, recorde, 5, PAL1);
        wait_vblank();
        while (!key_pressed(BTN_START)) wait_vblank();
        jogar();
        sound_play(CH_NOISE, 150, 15, 40);
        sound_play(CH_TRIANGLE, 90, 15, 40);
        sprite_hide(0); sprite_hide(1); sprite_hide(2);
        if (distancia + pontos > recorde) recorde = distancia + pontos;
        delay_frames(60);
    }
    return 0;
}
