/* Título: Labirinto
 * Modo: jogos
 * Nível: 2
 * Um labirinto novo a cada fase, gerado pelo algoritmo de busca em
 * profundidade (backtracking) com uma PILHA explícita. Pegue a chave e
 * chegue à porta antes do tempo acabar.
 * Controles: setas movem · START começa e pausa.
 * Conceitos: pilha, geração procedural, mapa em vetor, tiles, sprites.
 * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.
 */
#include <wakatta.h>

#define CW 15              /* células na horizontal */
#define CH 13              /* células na vertical   */
#define MW 31              /* mapa em tiles: 2*CW+1 */
#define MH 27              /* 2*CH+1 */
#define OY 2               /* linha do tilemap onde o mapa começa */
#define T_PAREDE 128
#define T_CHAO 129
#define T_CHAVE 130
#define T_PORTA 131

char mapa[MW * MH];        /* 1 = parede, 0 = livre */
char pilha[CW * CH];       /* índices de células (pilha do algoritmo) */
char px; char py;          /* jogador, em tiles */
char tem_chave;
int tempo;
char fase;
int pontos;

void graficos(void) {
    video_mode(MODE_TILES | MODE_SPRITES);
    palette_set(0, 0x02);
    palette_set(1, 0xC5); palette_set(2, 0xC9); palette_set(3, 0xC2);    /* parede */
    palette_set(5, 0x03); palette_set(6, 0x05); palette_set(7, 0x02);    /* chão */
    palette_set(9, YELLOW); palette_set(10, AMBER); palette_set(11, WHITE);
    palette_set(13, WHITE); palette_set(14, YELLOW); palette_set(15, RED);
    palette_set(17, 0x2B); palette_set(18, 0xF7); palette_set(19, BLACK); /* jogador */
    tile_from_text(T_PAREDE,
        "11111112" "12222213" "12222213" "12222213"
        "12222213" "12222213" "11111113" "23333333");
    tile_from_text(T_CHAO,
        "11111111" "11111111" "11121111" "11111111"
        "11111111" "11111211" "11111111" "11111111");
    tile_from_text(T_CHAVE,
        "00000000" "01100000" "10010000" "10011111"
        "10010101" "01100101" "00000000" "00000000");
    tile_from_text(T_PORTA,
        "00222200" "02111120" "21111112" "21111112"
        "21111332" "21111112" "21111112" "22222222");
    sprite_from_text(1,
        "00111100" "01111110" "01313110" "01111110"
        "00222200" "02222220" "02222220" "00200200");
}

/* Gera o labirinto: começa com tudo parede e "cava" caminhos. */
void gerar(void) {
    int topo; int i;
    char c; char x; char y; char viz[4]; char nv; char escolha;
    for (i = 0; i < MW * MH; i++) mapa[i] = 1;
    for (i = 0; i < CW * CH; i++) pilha[i] = 0;
    /* pilha[] também serve de marca "visitada" via mapa da célula aberta */
    topo = 0; pilha[0] = 0;
    mapa[1 * MW + 1] = 0;
    while (topo >= 0) {
        c = pilha[topo];
        x = c % CW; y = c / CW;
        nv = 0;                                  /* vizinhos ainda não visitados */
        if (x > 0      && mapa[(2 * y + 1) * MW + 2 * x - 1]) viz[nv++] = c - 1;
        if (x < CW - 1 && mapa[(2 * y + 1) * MW + 2 * x + 3]) viz[nv++] = c + 1;
        if (y > 0      && mapa[(2 * y - 1) * MW + 2 * x + 1]) viz[nv++] = c - CW;
        if (y < CH - 1 && mapa[(2 * y + 3) * MW + 2 * x + 1]) viz[nv++] = c + CW;
        if (nv == 0) { topo--; continue; }       /* beco sem saída: desempilha */
        escolha = viz[random_range(nv)];
        /* abre a parede entre as duas células e a nova célula */
        mapa[(y + escolha / CW + 1) * MW + x + escolha % CW + 1] = 0;
        mapa[(2 * (escolha / CW) + 1) * MW + 2 * (escolha % CW) + 1] = 0;
        topo++;
        pilha[topo] = escolha;                   /* empilha */
    }
}

void desenhar_mapa(void) {
    char x; char y; int i;
    i = 0;
    for (y = 0; y < MH; y++)
        for (x = 0; x < MW; x++) {
            if (mapa[i]) draw_tile(x, y + OY, T_PAREDE, PAL0);
            else draw_tile(x, y + OY, T_CHAO, PAL1);
            i++;
        }
}

void hud(void) {
    draw_number(5, 0, fase, 2, PAL2);
    draw_number(15, 0, tempo / 60, 2, PAL2);
    draw_number(26, 0, pontos, 5, PAL2);
}

char jogar(void) {
    char nx; char ny; char t; char passo;
    int alvo_x; int alvo_y; int sx; int sy;
    tilemap_fill(' ', PAL0);
    draw_text(0, 0, "FASE", PAL2); draw_text(9, 0, "TEMPO", PAL2); draw_text(19, 0, "PONTOS", PAL2);
    draw_text(8, 14, "GERANDO...", PAL2);
    gerar();
    desenhar_mapa();
    draw_tile(MW - 2, OY + 1, T_CHAVE, PAL2);           /* chave no canto superior direito */
    draw_tile(MW - 2, OY + MH - 2, T_PORTA, PAL3);      /* porta no canto inferior direito */
    px = 1; py = 1; tem_chave = 0;
    tempo = 60 * (40 - fase * 2); if (tempo < 60 * 15) tempo = 60 * 15;
    sx = 8; sy = (OY + 1) * 8; passo = 0;
    hud();
    while (1) {
        if (key_pressed(BTN_START)) {
            draw_text(13, 1, "PAUSA", PAL2);
            wait_vblank();
            while (!key_pressed(BTN_START)) wait_vblank();
            draw_text(13, 1, "     ", PAL2);
        }
        alvo_x = px * 8; alvo_y = (py + OY) * 8;
        if (sx == alvo_x && sy == alvo_y) {             /* parado num tile: aceita comando */
            nx = px; ny = py;
            if (key_down(BTN_LEFT)) nx--;
            else if (key_down(BTN_RIGHT)) nx++;
            else if (key_down(BTN_UP)) ny--;
            else if (key_down(BTN_DOWN)) ny++;
            if (!mapa[ny * MW + nx]) { px = nx; py = ny; }
            t = vram_read(0x2000 + ((py + OY) << 6) + px);
            if (t == T_CHAVE) {
                tem_chave = 1; draw_tile(px, py + OY, T_CHAO, PAL1);
                draw_tile(31, 0, T_CHAVE, PAL2);   /* mostra a chave no placar */
                sound_play(CH_PULSE1, 1200, 12, 8);
            }
            if (t == T_PORTA && tem_chave) {
                pontos += tempo / 6;
                return 1;
            }
        }
        /* anda 2 pixels por quadro até o tile de destino (movimento suave) */
        if (sx < px * 8) sx += 2; if (sx > px * 8) sx -= 2;
        if (sy < (py + OY) * 8) sy += 2; if (sy > (py + OY) * 8) sy -= 2;
        sprite_set(0, sx, sy, 1, 0);
        tempo--;
        if ((tempo & 63) == 0) hud();
        if (tempo == 0) return 0;
        wait_vblank();
    }
    return 0;
}

int main() {
    graficos();
    while (1) {
        sprites_clear();
        tilemap_fill(' ', PAL0);
        draw_text(11, 8, "LABIRINTO", PAL2);
        draw_text(5, 12, "PEGUE A CHAVE   E VA", PAL2);
        draw_tile(19, 12, T_CHAVE, PAL2);
        draw_text(5, 14, "ATE A PORTA", PAL2);
        draw_tile(17, 14, T_PORTA, PAL3);
        draw_text(10, 18, "APERTE START", PAL2);
        wait_vblank();
        while (!key_pressed(BTN_START)) wait_vblank();
        fase = 1; pontos = 0;
        while (jogar()) {
            sound_play(CH_PULSE2, 784, 12, 20);
            fase++;
        }
        sprites_clear();
        sound_play(CH_TRIANGLE, 110, 15, 40);
        draw_text(10, 14, " TEMPO ESGOTADO ", PAL2);
        draw_text(10, 16, "  APERTE START  ", PAL2);
        delay_frames(30);
        while (!key_pressed(BTN_START)) wait_vblank();
    }
    return 0;
}
