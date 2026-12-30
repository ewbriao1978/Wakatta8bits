/* Título: JOSÉ BROS
 * Modo: jogos
 * Nível: 4
 * Jogo de plataforma com rolagem lateral, ORIGINAL, inspirado nos clássicos
 * de 8 bits. José precisa atravessar a fase 1-1 até o mastro, desviando
 * dos Cogumaus (ou pulando sobre eles), juntando moedas e acertando os
 * blocos W por baixo. Personagens, arte, fase e música são originais.
 *
 * Controles: ←/→ andam · B (Z) segurado corre · A (X/Espaço) pula
 *            (segure para pular mais alto) · START começa e pausa.
 *
 * Conceitos de arquitetura e programação mostrados aqui:
 *  - METATILES 16×16: cada letra do mapa da fase vira 4 tiles de 8×8.
 *  - Tilemap como BUFFER CIRCULAR: a fase tem 128 metatiles (2048 px), mas o
 *    tilemap só 64 tiles (512 px). Cada coluna nova é desenhada logo antes
 *    de entrar na tela, por cima de uma que já saiu (coluna & 63).
 *  - Trabalho dividido entre quadros: cada coluna é desenhada em 2 metades
 *    para nenhum quadro passar de 29 868 ciclos.
 *  - Câmera = SCROLL_X; placar parado com split_set(16).
 *  - Física em subpixels: posição Y × 16, posição X × 2.
 *  - Sprites 16×16 montados com 4 sprites 8×8 (espelhados com FLIP_H).
 *  - "Spawn" de inimigos quando a coluna deles é desenhada.
 *  - Música (sequenciador da biblioteca, canal Pulse 2) e efeitos sonoros.
 * O mapa da fase foi desenhado com tools/fase_jose_bros.py.
 * Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
 */
#include <wakatta.h>

#define MW 128             /* largura da fase em metatiles */
#define MH 14              /* altura da fase em metatiles  */
#define OY 16              /* a fase começa 16 px abaixo do topo (placar) */
#define CAM_MAX 1792       /* (128 - 16) × 16 */
#define POSTE_X 1927       /* x do mastro (coluna 120 × 16 + 7): linha de chegada */
#define E_AGUDO 170        /* tile do É: a fonte do hardware não tem acentos */
#define MAXI 4             /* inimigos ativos ao mesmo tempo */
#define GRAV 3
#define PULO -72
#define PULO_CORRENDO -80

/* Legenda: . vazio  # chão  B tijolo  W bloco-W (moeda)  K bloco duro
 *          c moeda  G Cogumau  | mastro  T topo do mastro  ~ nuvem  w arbusto */
const char NIVEL[] =
    "................................................................................................................................"
    "................................................................................................................................"
    "...~...............~...............~...............~...............~...............~...............~...............~....T......."
    "...........~...............~...............~...............~...............~...............~...............~............|......."
    "..................W......................................cccccc....................................................K....|......."
    "........................................................BBBBBBBB..................................................KK....|......."
    ".................................................................................................................KKK....|......."
    ".........................................ccc.........G.............................................ccc..........KKKK....|......."
    "............W...BWBWB...........................BBBWBBBB..........WWW..................K..K....................KKKKK....|......."
    "..............................K...K...................................................KK..KK..................KKKKKK....|......."
    "........................K.....K...K..................................................KKK..KKK................KKKKKKK....|......."
    "........w...........G.w.K.....K.G.K.........G.G.............G.G.............w.G.G...KKKK..KKKKG........GwG..KKKKKKKK....K......."
    "######################################..##############################...###############..######..##############################"
    "######################################..##############################...###############..######..##############################";

int melodia[] = {
    NOTE_C5, 8, NOTE_E5, 8, NOTE_G5, 8, NOTE_E5, 8, NOTE_F5, 8, NOTE_A5, 8, NOTE_G5, 16,
    NOTE_E5, 8, NOTE_C5, 8, NOTE_D5, 8, NOTE_E5, 8, NOTE_D5, 16, REST, 8,
    NOTE_G4, 8, NOTE_C5, 8, NOTE_E5, 8, NOTE_G5, 8, NOTE_A5, 8, NOTE_G5, 8, NOTE_E5, 16,
    NOTE_F5, 8, NOTE_E5, 8, NOTE_D5, 8, NOTE_B4, 8, NOTE_C5, 24, REST, 16,
    0, 0
};
int fanfarra[] = {
    NOTE_G4, 6, NOTE_C5, 6, NOTE_E5, 6, NOTE_G5, 12, NOTE_E5, 6, NOTE_G5, 24, REST, 10, 0, 0
};

char mapa[MW * MH];        /* cópia da fase na RAM (blocos e moedas mudam) */
int cam;                   /* câmera: x do canto esquerdo da tela no mundo */
char prox_col;             /* próxima coluna de metatiles a desenhar */
char meia;                 /* 0: desenhar linhas 0-6 da coluna; 1: linhas 7-13 */
int px2;                   /* x do jogador × 2 (meio pixel) */
int py16;                  /* y do jogador × 16 */
int pvx; int pvy;          /* velocidades: X em meios pixels, Y em 1/16 px */
char no_chao; char olhando; char passos;
int ix[MAXI]; int iy[MAXI]; char idir[MAXI]; char iest[MAXI];   /* inimigos */
int mx; int my; char mt;   /* moeda que salta do bloco W (sprite) */
unsigned int pontos;
char moedas; char vidas; int tempo; char subtempo;

/* ------------------------------------------------------------ gráficos */
void graficos(void) {
    video_mode(MODE_TILES | MODE_SPRITES);
    palette_set(0, SKY);
    palette_set(1, 0x2A); palette_set(2, 0x26); palette_set(3, 0x22);     /* PAL0: terra e tijolos */
    palette_set(5, 0x49); palette_set(6, 0x37); palette_set(7, 0x23);     /* PAL1: bloco W, moedas */
    palette_set(9, 0x77); palette_set(10, 0x7B); palette_set(11, 0x73);   /* PAL2: grama, arbusto, mastro */
    palette_set(13, WHITE); palette_set(14, 0xAD); palette_set(15, GRAY); /* PAL3: nuvens e placar */
    palette_set(17, 0x17); palette_set(18, 0x2C); palette_set(19, 0xB3);  /* José */
    palette_set(21, 0xD3); palette_set(22, WHITE); palette_set(23, BLACK);/* Cogumau */
    palette_set(25, 0x37); palette_set(26, 0x49); palette_set(27, 0x4D);  /* moeda */
    palette_set(29, YELLOW); palette_set(30, WHITE); palette_set(31, 0x77);/* bandeira */
    /* José parado (sprites 1-4) */
    sprite_from_text(1, "00000111" "00001111" "00003332" "00033322" "00033222" "00003322" "00000022" "00000111");
    sprite_from_text(2, "11100000" "11111110" "22200000" "32222000" "32222200" "22222000" "22220000" "31100000");
    sprite_from_text(3, "00011111" "00111113" "00221133" "00220333" "00000333" "00003330" "00033330" "00000000");
    sprite_from_text(4, "33111000" "33311100" "33331220" "33333220" "00333000" "00033300" "00033330" "00000000");
    /* José andando (5-8) */
    sprite_from_text(5, "00000111" "00001111" "00003332" "00033322" "00033222" "00003322" "00000022" "00000111");
    sprite_from_text(6, "11100000" "11111110" "22200000" "32222000" "32222200" "22222000" "22220000" "31110000");
    sprite_from_text(7, "00001111" "00022113" "00022033" "00000333" "00003333" "00033330" "00333000" "00000000");
    sprite_from_text(8, "33112200" "33312200" "33330000" "33333000" "33333300" "00033330" "00000333" "00000000");
    /* José pulando (9-12) */
    sprite_from_text(9, "02200111" "02201111" "01103332" "01133322" "00133222" "00113322" "00011122" "00001111");
    sprite_from_text(10, "11100000" "11111110" "22200000" "32222000" "32222200" "22222000" "22220000" "31100000");
    sprite_from_text(11, "00000111" "00000133" "00000333" "00000333" "00003333" "00033330" "00000000" "00000000");
    sprite_from_text(12, "33111022" "33311122" "33333110" "33333000" "00033300" "00003330" "00033300" "00000000");
    /* Cogumau (13-16) */
    sprite_from_text(13, "00000111" "00011111" "00111111" "01112111" "01112211" "11112321" "11112221" "11111111");
    sprite_from_text(14, "11100000" "11111000" "11111100" "11121110" "11221110" "12321111" "12221111" "11111111");
    sprite_from_text(15, "11111111" "01111111" "00111111" "00011111" "00003330" "00033330" "00000000" "00000000");
    sprite_from_text(16, "11111111" "11111110" "11111100" "11111000" "03330000" "03333000" "00000000" "00000000");
    /* Cogumau achatado (17-20) */
    sprite_from_text(17, "00000000" "00000000" "00000000" "00000000" "00000000" "00000000" "00000000" "00000000");
    sprite_from_text(18, "00000000" "00000000" "00000000" "00000000" "00000000" "00000000" "00000000" "00000000");
    sprite_from_text(19, "00000000" "00000000" "00011111" "01112211" "11111111" "11111111" "03333300" "00000000");
    sprite_from_text(20, "00000000" "00000000" "11111000" "11221110" "11111111" "11111111" "00333330" "00000000");
    /* moeda que salta (21) */
    sprite_from_text(21, "00111100" "01222210" "12233221" "12232221" "12232221" "12233221" "01222210" "00111100");
    /* bandeira (22-23) */
    sprite_from_text(22, "22222222" "23333333" "23331113" "23313331" "23333113" "23331333" "23331113" "22222222");
    sprite_from_text(23, "00000000" "22220000" "33332222" "33333332" "33333332" "33333332" "33322220" "22200000");
    /* chão (128-131) */
    tile_from_text(128, "11111111" "12222223" "12222223" "12222223" "33333333" "12223122" "12223122" "33333333");
    tile_from_text(129, "11111113" "12222223" "12222223" "12222223" "33333333" "22223122" "22223122" "33333333");
    tile_from_text(130, "11111111" "12222223" "12222223" "12222223" "33333333" "12223122" "12223122" "33333333");
    tile_from_text(131, "11111113" "12222223" "12222223" "12222223" "33333333" "22223122" "22223122" "33333333");
    /* grama sobre o chão (132-133) */
    tile_from_text(132, "00000000" "00020000" "00212002" "02111202" "21111121" "11111111" "11311111" "33333333");
    tile_from_text(133, "00000000" "00020000" "00212000" "12111202" "11111121" "11111111" "11113111" "33333333");
    /* tijolo (134-137) */
    tile_from_text(134, "33333333" "11111113" "12222223" "12222223" "33333333" "11131111" "22231222" "22231222");
    tile_from_text(135, "33333333" "11111113" "12222223" "12222223" "33333333" "11131111" "22231222" "22231222");
    tile_from_text(136, "33333333" "11111113" "12222223" "12222223" "33333333" "11131111" "22231222" "33333333");
    tile_from_text(137, "33333333" "11111113" "12222223" "12222223" "33333333" "11131111" "22231222" "33333333");
    /* bloco W (138-141) */
    tile_from_text(138, "33333333" "31111111" "31211111" "31111111" "31122112" "31122112" "31122112" "31122112");
    tile_from_text(139, "33333333" "11111113" "11111213" "11111113" "21122113" "21122113" "21122113" "21122113");
    tile_from_text(140, "31112211" "31112211" "31111221" "31111221" "31111111" "31211111" "31111111" "33333333");
    tile_from_text(141, "22112113" "22112113" "11121113" "11121113" "11111113" "11111213" "11111113" "33333333");
    /* bloco usado (142-145) */
    tile_from_text(142, "33333333" "32222222" "32322222" "32222222" "32222222" "32222222" "32222222" "32222222");
    tile_from_text(143, "33333333" "22222223" "22222323" "22222223" "22222223" "22222223" "22222223" "22222223");
    tile_from_text(144, "32222222" "32222222" "32222222" "32222222" "32222222" "32322222" "32222222" "33333333");
    tile_from_text(145, "22222223" "22222223" "22222223" "22222223" "22222223" "22222323" "22222223" "33333333");
    /* bloco duro (146-149) */
    tile_from_text(146, "11111111" "12222222" "12111111" "12122222" "12122222" "12122222" "12122222" "12122222");
    tile_from_text(147, "11111113" "22222233" "11111233" "22222233" "22222233" "22222233" "22222233" "22222233");
    tile_from_text(148, "12122222" "12122222" "12122222" "12122222" "12122222" "12333333" "13333333" "33333333");
    tile_from_text(149, "22222233" "22222233" "22222233" "22222233" "22222233" "33333333" "33333333" "33333333");
    /* moeda (150-153) */
    tile_from_text(150, "00000000" "00000111" "00001222" "00012233" "00012322" "00122321" "00122321" "00122321");
    tile_from_text(151, "00000000" "11100000" "22210000" "33221000" "22321000" "12232100" "12232100" "12232100");
    tile_from_text(152, "00122321" "00122321" "00122321" "00012322" "00012233" "00001222" "00000111" "00000000");
    tile_from_text(153, "12232100" "12232100" "12232100" "22321000" "33221000" "22210000" "11100000" "00000000");
    /* nuvem (154-157) */
    tile_from_text(154, "00000000" "00000111" "00011111" "00111111" "01111111" "11111111" "11111111" "11111111");
    tile_from_text(155, "00000000" "11000000" "11110000" "11111000" "11111100" "11111110" "11111111" "11111111");
    tile_from_text(156, "11121111" "01222222" "00122222" "00000000" "00000000" "00000000" "00000000" "00000000");
    tile_from_text(157, "12111111" "22222110" "22222100" "00000000" "00000000" "00000000" "00000000" "00000000");
    /* arbusto (158-161) */
    tile_from_text(158, "00000000" "00000000" "00000000" "00000000" "00000000" "00000000" "00000000" "00000011");
    tile_from_text(159, "00000000" "00000000" "00000000" "00000000" "00000000" "00000000" "00000000" "11000000");
    tile_from_text(160, "00011122" "00122222" "01222112" "12221112" "12212222" "12222222" "12222222" "33333333");
    tile_from_text(161, "22110000" "22221000" "22222100" "22122210" "22111221" "22222221" "22222221" "33333333");
    /* mastro (162-165) */
    tile_from_text(162, "00000001" "00000001" "00000001" "00000001" "00000001" "00000001" "00000001" "00000001");
    tile_from_text(163, "10000000" "10000000" "10000000" "10000000" "10000000" "10000000" "10000000" "10000000");
    tile_from_text(164, "00000001" "00000001" "00000001" "00000001" "00000001" "00000001" "00000001" "00000001");
    tile_from_text(165, "10000000" "10000000" "10000000" "10000000" "10000000" "10000000" "10000000" "10000000");
    /* topo do mastro (166-169) */
    tile_from_text(166, "00000000" "00000000" "00000000" "00000000" "00000000" "00000000" "00000011" "00000122");
    tile_from_text(167, "00000000" "00000000" "00000000" "00000000" "00000000" "00000000" "11000000" "22100000");
    tile_from_text(168, "00000122" "00000011" "00000001" "00000001" "00000001" "00000001" "00000001" "00000001");
    tile_from_text(169, "22100000" "11000000" "10000000" "10000000" "10000000" "10000000" "10000000" "10000000");
    /* letra É do nome JOSÉ (170) */
    tile_from_text(170, "00011000" "00000000" "01111100" "01000000" "01111000" "01000000" "01111100" "00000000");
}

/* Desenha o metatile da coluna mc, linha r (4 tiles) no tilemap circular. */
void meta(char mc, char r) {
    char t; char b; char pal; char col; char lin;
    t = mapa[(r << 7) + mc];
    col = (mc << 1) & 63;
    lin = 2 + (r << 1);
    pal = PAL0;
    if (t == '#') {
        if (r == 0 || mapa[((r - 1) << 7) + mc] != '#') {        /* superfície: grama */
            draw_tile(col, lin, 132, PAL2); draw_tile(col + 1, lin, 133, PAL2);
            draw_tile(col, lin + 1, 130, PAL0); draw_tile(col + 1, lin + 1, 131, PAL0);
            return;
        }
        b = 128;
    }
    else if (t == 'B') b = 134;
    else if (t == 'W') { b = 138; pal = PAL1; }
    else if (t == 'U') b = 142;
    else if (t == 'K') b = 146;
    else if (t == 'c') { b = 150; pal = PAL1; }
    else if (t == '~') { b = 154; pal = PAL3; }
    else if (t == 'w') { b = 158; pal = PAL2; }
    else if (t == '|') { b = 162; pal = PAL2; }
    else if (t == 'T') { b = 166; pal = PAL2; }
    else {                                                       /* vazio */
        draw_tile(col, lin, ' ', PAL0); draw_tile(col + 1, lin, ' ', PAL0);
        draw_tile(col, lin + 1, ' ', PAL0); draw_tile(col + 1, lin + 1, ' ', PAL0);
        return;
    }
    draw_tile(col, lin, b, pal);         draw_tile(col + 1, lin, b + 1, pal);
    draw_tile(col, lin + 1, b + 2, pal); draw_tile(col + 1, lin + 1, b + 3, pal);
}

/* Cria um inimigo (se houver vaga) na posição de mundo (x, y). */
void criar_inimigo(int x, int y) {
    char i;
    for (i = 0; i < MAXI; i++)
        if (iest[i] == 0) { ix[i] = x; iy[i] = y; idir[i] = 0; iest[i] = 1; return; }
}

/* Desenha metade de uma coluna e cria os inimigos que estiverem nela. */
void desenhar_meia_coluna(char mc, char parte) {
    char r; char r0;
    r0 = parte ? 7 : 0;
    for (r = r0; r < r0 + 7; r++) {
        if (mapa[(r << 7) + mc] == 'G') {
            mapa[(r << 7) + mc] = '.';
            criar_inimigo(mc << 4, OY + (r << 4));
        }
        meta(mc, r);
    }
}

/* ------------------------------------------------------------ colisão */
char solido_t(char t) {
    return t == '#' || t == 'B' || t == 'W' || t == 'U' || t == 'K';
}

char tile_mundo(int x, int y) {
    if (y < OY) return '.';
    y = (y - OY) >> 4;
    if (y >= MH) return '.';
    if (x < 0) return 'K';
    return mapa[(y << 7) + (x >> 4)];
}

char solido(int x, int y) {
    return solido_t(tile_mundo(x, y));
}

/* ------------------------------------------------------------ sprites 16x16 */
void sprite16(char s, int x, int y, char t, char at) {
    if (at & FLIP_H) {
        sprite_set(s, x + 8, y, t, at);     sprite_set(s + 1, x, y, t + 1, at);
        sprite_set(s + 2, x + 8, y + 8, t + 2, at); sprite_set(s + 3, x, y + 8, t + 3, at);
    } else {
        sprite_set(s, x, y, t, at);         sprite_set(s + 1, x + 8, y, t + 1, at);
        sprite_set(s + 2, x, y + 8, t + 2, at); sprite_set(s + 3, x + 8, y + 8, t + 3, at);
    }
}

void esconder16(char s) {
    sprite_hide(s); sprite_hide(s + 1); sprite_hide(s + 2); sprite_hide(s + 3);
}

/* Escreve na TELA (não no mapa): soma a coluna da câmera, pois o tilemap rola. */
void texto(char col, char lin, char* s) {
    draw_text(((cam >> 3) + col) & 63, lin, s, PAL3);
}

/* ------------------------------------------------------------ placar */
void hud_fixo(void) {
    draw_text(1, 0, "JOS", PAL3); draw_tile(4, 0, E_AGUDO, PAL3);
    draw_text(10, 0, "MOEDAS", PAL3);
    draw_text(18, 0, "MUNDO", PAL3);
    draw_text(25, 0, "TEMPO", PAL3);
    draw_text(19, 1, "1-1", PAL3);
}

void hud(void) {
    draw_number(1, 1, pontos, 6, PAL3);
    draw_tile(11, 1, 'X', PAL3);
    draw_number(12, 1, moedas, 2, PAL3);
    draw_number(26, 1, tempo, 3, PAL3);
}

void ganhar_moeda(void) {
    moedas++;
    pontos += 200;
    if (moedas == 100) { moedas = 0; vidas++; sound_play(CH_TRIANGLE, NOTE_C5, 15, 20); }
    sound_envelope(CH_PULSE1, 0);
    sound_play(CH_PULSE1, NOTE_B5, 10, 4);
}

/* ------------------------------------------------------------ fase */
void preparar_fase(void) {
    int i; char c;
    for (i = 0; i < MW * MH; i++) mapa[i] = NIVEL[i];
    for (i = 0; i < MAXI; i++) iest[i] = 0;
    sprites_clear();
    tilemap_fill(' ', PAL0);
    hud_fixo();
    cam = 0; scroll_set(0, 0);
    for (c = 0; c < 17; c++) { desenhar_meia_coluna(c, 0); desenhar_meia_coluna(c, 1); }
    prox_col = 17; meia = 0;
    px2 = 48 * 2; py16 = (OY + 11 * 16) * 16; pvx = 0; pvy = 0; olhando = 0;
    tempo = 300; subtempo = 0; mt = 0;
    hud();
}

/* José bateu a cabeça no metatile na posição (x, y) do mundo. */
void cabecada(int x, int y) {
    char c; char r; char t;
    c = x >> 4; r = (y - OY) >> 4;
    t = mapa[(r << 7) + c];
    if (t == 'W') {
        mapa[(r << 7) + c] = 'U'; meta(c, r);
        ganhar_moeda();
        mx = c << 4; my = OY + (r << 4) - 12; mt = 16;       /* moeda salta */
        hud();
    } else if (t == 'B') {
        mapa[(r << 7) + c] = '.'; meta(c, r);
        pontos += 50; hud();
        sound_play(CH_NOISE, 900, 12, 6);
    } else sound_play(CH_TRIANGLE, NOTE_C3, 12, 3);
}

/* Um quadro de jogo. Devolve 0 = continua, 1 = morreu, 2 = chegou ao mastro. */
char passo_jogo(void) {
    int px; int py; int nx2; int nx; char i; int sx; char t; int lim;
    /* ---------- horizontal: aceleração, atrito, corrida ---------- */
    lim = key_down(BTN_B) ? 6 : 3;
    if (key_down(BTN_RIGHT)) { if (pvx < lim) pvx++; olhando = 0; }
    else if (key_down(BTN_LEFT)) { if (pvx > -lim) pvx--; olhando = FLIP_H; }
    else if (no_chao) { if (pvx > 0) pvx--; if (pvx < 0) pvx++; }
    if (pvx > lim) pvx--;
    if (pvx < -lim) pvx++;
    nx2 = px2 + pvx;
    nx = nx2 >> 1;
    py = py16 >> 4;
    if (nx < cam) { nx = cam; nx2 = cam << 1; pvx = 0; }
    if (nx > 2016) { nx = 2016; nx2 = 4032; pvx = 0; }   /* fim da fase */
    if (pvx > 0 && (solido(nx + 13, py + 1) || solido(nx + 13, py + 15))) { pvx = 0; nx2 = px2; }
    if (pvx < 0 && (solido(nx + 2, py + 1) || solido(nx + 2, py + 15))) { pvx = 0; nx2 = px2; }
    px2 = nx2;
    px = px2 >> 1;
    /* ---------- vertical: pulo, gravidade, chão e teto ---------- */
    if (key_pressed(BTN_A) && no_chao) {
        pvy = (pvx > 4 || pvx < -4) ? PULO_CORRENDO : PULO;
        sound_envelope(CH_PULSE1, 0);
        sound_play(CH_PULSE1, 330, 9, 8); sound_sweep(CH_PULSE1, 25);
    }
    if (!key_down(BTN_A) && pvy < -24) pvy = -24;        /* soltou o botão: pulo baixo */
    pvy += GRAV; if (pvy > 72) pvy = 72;
    py16 += pvy;
    py = py16 >> 4;
    no_chao = 0;
    if (pvy > 0 && (solido(px + 3, py + 16) || solido(px + 12, py + 16))) {
        py = ((py + 16 - OY) & 0xFFF0) + OY - 16; py16 = py << 4; pvy = 0; no_chao = 1;
    }
    if (pvy < 0 && (solido(px + 4, py) || solido(px + 11, py))) {
        cabecada(px + 8, py);
        py = ((py - OY) & 0xFFF0) + OY + 16; py16 = py << 4; pvy = 0;
    }
    if (py > 232) return 1;                              /* caiu no buraco */
    /* ---------- moedas e mastro ---------- */
    t = tile_mundo(px + 8, py + 8);
    if (t == 'c') {
        mapa[((((py + 8) - OY) >> 4) << 7) + ((px + 8) >> 4)] = '.';
        meta((px + 8) >> 4, ((py + 8) - OY) >> 4);
        ganhar_moeda(); hud();
    }
    if (px + 8 >= POSTE_X) return 2;                     /* encostou no mastro (em qualquer altura) */
    /* ---------- câmera ---------- */
    if (px - cam > 112) { cam = px - 112; if (cam > CAM_MAX) cam = CAM_MAX; }
    scroll_set(cam & 511, 0);
    /* coluna nova à direita (desenhada em duas metades) */
    if (prox_col < MW && (cam >> 4) + 17 >= prox_col) {
        desenhar_meia_coluna(prox_col, meia);
        if (meia) { meia = 0; prox_col++; } else meia = 1;
    }
    /* ---------- inimigos ---------- */
    for (i = 0; i < MAXI; i++) {
        if (iest[i] == 0) { esconder16(8 + i * 4); continue; }
        sx = ix[i] - cam;
        if (iest[i] > 1) {                               /* achatado: some depois de 30 quadros */
            iest[i]--;
            if (iest[i] == 1) { iest[i] = 0; esconder16(8 + i * 4); continue; }
            sprite_hide(8 + i * 4); sprite_hide(9 + i * 4);
            sprite_set(10 + i * 4, sx, iy[i] + 8, 19, 1); sprite_set(11 + i * 4, sx + 8, iy[i] + 8, 20, 1);
            continue;
        }
        if (sx < -32 || iy[i] > 240) { iest[i] = 0; esconder16(8 + i * 4); continue; }
        if (sx < 272 && (timer() & 1)) {                 /* anda meio pixel por quadro */
            if (idir[i]) { if (solido(ix[i] + 16, iy[i] + 8)) idir[i] = 0; else ix[i]++; }
            else { if (solido(ix[i] - 1, iy[i] + 8)) idir[i] = 1; else ix[i]--; }
        }
        if (!solido(ix[i] + 4, iy[i] + 16) && !solido(ix[i] + 11, iy[i] + 16)) iy[i] += 2;   /* cai */
        sx = ix[i] - cam;
        sprite16(8 + i * 4, sx, iy[i], 13, ((timer() >> 3) & 1) ? (FLIP_H | 1) : 1);
        if (collision_check(px + 3, py + 2, 10, 14, ix[i] + 1, iy[i] + 4, 14, 10)) {
            if (pvy > 0 && py + 10 < iy[i] + 6) {            /* pisou em cima */
                iest[i] = 31; pvy = -48;
                pontos += 100; hud();
                sound_play(CH_NOISE, 2600, 13, 6);
            } else return 1;
        }
    }
    /* ---------- moeda saltando do bloco ---------- */
    if (mt) { mt--; my -= 2; sprite_set(7, mx + 4 - cam, my, 21, 2); } else sprite_hide(7);
    /* ---------- desenha José ---------- */
    if (!no_chao) t = 9;
    else if (pvx != 0) { passos++; t = (passos & 4) ? 5 : 1; }
    else t = 1;
    sprite16(0, px - cam, py, t, olhando);
    /* ---------- relógio ---------- */
    subtempo++;
    if (subtempo == 24) { subtempo = 0; tempo--; hud(); if (tempo == 0) return 1; }
    return 0;
}

void morrer(void) {
    int y; int v; int x;
    music_stop();
    sound_play(CH_TRIANGLE, NOTE_C4, 15, 12);
    x = (px2 >> 1) - cam; y = py16 >> 4; v = -6;
    delay_frames(20);
    while (y < 250) {                       /* pulinho e queda para fora da tela */
        y += v; v++;
        if (v > 6) v = 6;
        sprite16(0, x, y, 9, olhando | BEHIND);
        if (y > 239) esconder16(0);
        wait_vblank();
    }
    sound_play(CH_TRIANGLE, NOTE_G3, 15, 30);
    delay_frames(40);
}

void vitoria(void) {
    int x; int y;
    music_play(fanfarra, 0);
    x = POSTE_X - 13 - cam; y = py16 >> 4;
    if (y < 48) y = 48;
    if (y > OY + 10 * 16) y = OY + 10 * 16;
    sprite_set(5, POSTE_X - 15 - cam, 56, 22, 3); sprite_set(6, POSTE_X - 7 - cam, 56, 23, 3);
    pontos += (OY + 10 * 16 - y) * 20;      /* mais alto no mastro, mais pontos */
    while (y < OY + 10 * 16) {              /* desce pelo mastro */
        y += 2;
        sprite16(0, x, y, 1, FLIP_H);
        wait_vblank();
    }
    while (tempo > 0) {                     /* tempo restante vira pontos */
        tempo--; pontos += 50;
        if ((tempo & 3) == 0) { hud(); sound_play(CH_PULSE1, 1800, 6, 1); }
        wait_vblank();
    }
    hud();
    texto(9, 8, "FASE COMPLETA!");
    texto(8, 10, "OBRIGADO, JOS !");
    draw_tile(((cam >> 3) + 21) & 63, 10, E_AGUDO, PAL3);
    delay_frames(180);
}

void titulo(void) {
    char c;
    music_stop();
    sprites_clear();
    tilemap_fill(' ', PAL0);
    scroll_set(0, 0);
    for (c = 0; c < 64; c++) { mapa[(12 << 7) + c] = '#'; mapa[(13 << 7) + c] = '#'; }
    for (c = 0; c < 16; c++) { meta(c, 12); meta(c, 13); }
    for (c = 6; c < 26; c++) { draw_tile(c, 4, 134, PAL0); draw_tile(c, 10, 134, PAL0); }
    draw_text(12, 6, "J O S", PAL1); draw_tile(18, 6, E_AGUDO, PAL1);
    draw_text(12, 8, "B R O S", PAL1);
    draw_text(10, 14, "APERTE START", PAL3);
    draw_text(4, 18, "SETAS ANDAM   A PULA", PAL3);
    draw_text(4, 19, "B SEGURADO CORRE", PAL3);
    draw_text(3, 22, "JOGO ORIGINAL WAKATTA8BITS", PAL3);
    draw_text(3, 23, "PROF. DR. EDUARDO W. BRIAO", PAL3);
    sprite16(0, 40, OY + 11 * 16, 1, 0);
    sprite16(8, 200, OY + 11 * 16, 13, FLIP_H | 1);
    hud_fixo(); hud();
    wait_vblank();
    while (!key_pressed(BTN_START)) wait_vblank();
}

int main() {
    char r;
    graficos();
    pontos = 0; moedas = 0; tempo = 300;
    while (1) {
        titulo();
        pontos = 0; moedas = 0; vidas = 3;
        while (vidas > 0) {
            preparar_fase();
            split_set(16);
            draw_text(10, 7, "MUNDO 1-1", PAL3);
            draw_text(11, 9, "VIDAS", PAL3); draw_number(17, 9, vidas, 1, PAL3);
            delay_frames(90);
            draw_text(10, 7, "         ", PAL3);
            draw_text(11, 9, "       ", PAL3);
            music_play(melodia, 1);
            while (1) {
                if (key_pressed(BTN_START)) {
                    music_stop();
                    texto(13, 6, "PAUSA");
                    wait_vblank();
                    while (!key_pressed(BTN_START)) wait_vblank();
                    texto(13, 6, "     ");
                    music_play(melodia, 1);
                }
                r = passo_jogo();
                wait_vblank();
                if (r) break;
            }
            if (r == 2) { vitoria(); break; }
            morrer();
            vidas--;
        }
        music_stop();
        split_set(0);
        if (vidas == 0) {
            sprites_clear();
            tilemap_fill(' ', PAL0);
            scroll_set(0, 0);
            hud_fixo(); hud();
            draw_text(11, 13, "FIM DE JOGO", PAL3);
            sound_play(CH_TRIANGLE, NOTE_C3, 15, 60);
            delay_frames(150);
        }
    }
    return 0;
}
