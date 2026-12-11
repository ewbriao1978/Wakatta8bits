/* Título: Plataforma
 * Modo: jogos
 * Nível: 3
 * Pegue todas as moedas da tela; então a porta se abre. Cuidado com os
 * espinhos e com os besouros. Duas fases.
 * Controles: ←/→ andam · A (X/Espaço) pula · START pausa.
 * Conceitos: gravidade e pulo com velocidade em subpixels (× 16), colisão
 * do personagem com o mapa (cantos da caixa), mapa da fase como texto,
 * inimigos com "inteligência" simples (viram na borda da plataforma).
 * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.
 */
#include <wakatta.h>

#define L 32               /* colunas do mapa */
#define T_BLOCO 128
#define T_PLAT 129
#define T_MOEDA 130
#define T_PORTA 131
#define T_ESPINHO 132
#define T_PORTA_F 133
#define GRAVIDADE 3
#define PULO -58

/* '#' bloco · '=' plataforma · 'o' moeda · 'D' porta · '^' espinho · 'P' início · 'B' besouro */
const char FASE1[] =
    "################################"
    "#..............................#"
    "#..............................#"
    "#..o.......................o...#"
    "#=====..................=====..#"
    "#..............o...............#"
    "#...........=======............#"
    "#..............................#"
    "#....o.................o.......#"
    "#..=====.............=====.....#"
    "#..............................#"
    "#.........o.......o............#"
    "#.......==============.........#"
    "#..............................#"
    "#..............................#"
    "#..o.....................o.....#"
    "#=====...B...........B..=====..#"
    "#.....=================........#"
    "#..............................#"
    "#..............................#"
    "#.D..............o.............#"
    "#####.........=======..........#"
    "#..............................#"
    "#..............................#"
    "#P.........B.........o.........#"
    "##########^^^^^^^#######^^^#####"
    "################################";
const char FASE2[] =
    "################################"
    "#..............................#"
    "#.............o................#"
    "#............===...............#"
    "#..o.....................o..D..#"
    "#====..........B......=========#"
    "#.......=================......#"
    "#..............................#"
    "#..........o.......o...........#"
    "#..==..==========^====....==...#"
    "#..............................#"
    "#.o..........................o.#"
    "#===.......B........B.......===#"
    "#......====================....#"
    "#..............................#"
    "#..............o...............#"
    "#.....o.....=======.....o......#"
    "#....===...............===.....#"
    "#..............................#"
    "#..........B......B............#"
    "#.......==================.....#"
    "#..o...........................#"
    "#=====.........o...........o...#"
    "#..........=======......=====..#"
    "#P.............................#"
    "####^^^^#######^^^^^#######^^^##"
    "################################";

#define LINHAS 27
#define OY 3               /* a fase começa na linha 3 do tilemap */
#define MAXB 4

char mapa[L * LINHAS];
int px; int py16; int pvy; char no_chao; char olhando; char passo;
int bx[MAXB]; int by[MAXB]; char bdir[MAXB]; char nb;
char moedas; char vidas; int pontos; char fase;
int inicio_x; int inicio_y;
char porta_c; char porta_l;

void graficos(void) {
    video_mode(MODE_TILES | MODE_SPRITES);
    palette_set(0, 0xA4);
    palette_set(1, 0x25); palette_set(2, 0x28); palette_set(3, 0x22);       /* blocos */
    palette_set(5, 0x75); palette_set(6, 0x79); palette_set(7, 0x24);       /* plataformas */
    palette_set(9, YELLOW); palette_set(10, 0x4D); palette_set(11, AMBER);  /* moeda */
    palette_set(13, WHITE); palette_set(14, GRAY); palette_set(15, 0x24);   /* HUD, espinho, porta */
    palette_set(17, 0x17); palette_set(18, 0x2C); palette_set(19, 0xB3);    /* jogador: boné/camisa, pele, calça */
    palette_set(21, 0xD7); palette_set(22, 0xDB); palette_set(23, BLACK);   /* besouro */
    tile_from_text(T_BLOCO, "11111112" "12222213" "12222213" "12222213" "11111113" "12213333" "12213222" "23333333");
    tile_from_text(T_PLAT, "22222222" "12121212" "11111111" "13111311" "03333330" "00000000" "00000000" "00000000");
    tile_from_text(T_MOEDA, "00111100" "01222210" "12233221" "12232221" "12232221" "12233221" "01222210" "00111100");
    tile_from_text(T_PORTA, "00333300" "03111130" "31111113" "31111113" "31112213" "31111113" "31111113" "33333333");
    tile_from_text(T_ESPINHO, "00000000" "00100100" "00100100" "01210121" "01210121" "12221222" "12221222" "33333333");
    tile_from_text(T_PORTA_F, "00333300" "03333330" "33233233" "33233233" "33333333" "33233233" "33233233" "33333333");
    /* personagem 8x16: cabeça (1), corpo parado (2), corpo andando (3) */
    sprite_from_text(1, "00111100" "01111110" "00222200" "02232300" "02222200" "00222000" "01111100" "11211110");
    sprite_from_text(2, "11211110" "11111111" "21111112" "01111100" "01111100" "01101100" "01101100" "03303300");
    sprite_from_text(3, "11211110" "11111111" "21111112" "01111100" "01111110" "11000110" "33000011" "00000033");
    sprite_from_text(4, "00000000" "00111100" "01212110" "12121211" "11111111" "11111111" "03033030" "30300303");
    sprite_from_text(5, "00000000" "00111100" "01212110" "12121211" "11111111" "11111111" "30300303" "03033030");
}

char solido(int x, int y) {
    char t;
    if (x < 0 || x > 255) return 1;
    y = (y >> 3) - OY;
    if (y < 0) return 1;
    if (y >= LINHAS) return 0;
    t = mapa[y * L + (x >> 3)];
    return t == '#' || t == '=';
}

char em(int x, int y) {
    y = (y >> 3) - OY;
    if (y < 0 || y >= LINHAS) return '.';
    return mapa[y * L + (x >> 3)];
}

void hud(void) {
    draw_number(7, 0, pontos, 5, PAL3);
    draw_number(20, 0, moedas, 2, PAL3);
    draw_number(29, 0, vidas, 1, PAL3);
}

void carregar_fase(void) {
    char c; char l; char t; int i;
    char* f;
    f = fase == 1 ? FASE1 : FASE2;
    tilemap_fill(' ', PAL0);
    draw_text(0, 0, "PONTOS", PAL3); draw_text(13, 0, "MOEDAS", PAL3); draw_text(23, 0, "VIDAS", PAL3);
    moedas = 0; nb = 0; i = 0;
    for (l = 0; l < LINHAS; l++)
        for (c = 0; c < L; c++) {
            t = f[i];
            if (t == 'P') { inicio_x = c * 8; inicio_y = (l + OY) * 8 - 8; t = '.'; }
            if (t == 'B') { if (nb < MAXB) { bx[nb] = c * 8; by[nb] = (l + OY) * 8; bdir[nb] = nb & 1; nb++; } t = '.'; }
            mapa[i] = t;
            if (t == '#') draw_tile(c, l + OY, T_BLOCO, PAL0);
            else if (t == '=') draw_tile(c, l + OY, T_PLAT, PAL1);
            else if (t == 'o') { draw_tile(c, l + OY, T_MOEDA, PAL2); moedas++; }
            else if (t == '^') draw_tile(c, l + OY, T_ESPINHO, PAL3);
            else if (t == 'D') { draw_tile(c, l + OY, T_PORTA_F, PAL3); porta_c = c; porta_l = l + OY; }
            i++;
        }
    hud();
}

void renascer(void) {
    px = inicio_x; py16 = inicio_y * 16; pvy = 0; olhando = 0;
}

/* 0 = continua, 1 = passou de fase, 2 = perdeu vida */
char quadro(void) {
    int py; int nx; char i; char t;
    py = py16 >> 4;
    /* andar */
    nx = px;
    if (key_down(BTN_LEFT)) { nx = px - 2; olhando = FLIP_H; passo++; }
    else if (key_down(BTN_RIGHT)) { nx = px + 2; olhando = 0; passo++; }
    else passo = 0;
    if (!solido(nx, py) && !solido(nx + 7, py) && !solido(nx, py + 15) && !solido(nx + 7, py + 15)
        && !solido(nx, py + 8) && !solido(nx + 7, py + 8)) px = nx;
    /* pular e cair */
    if (key_pressed(BTN_A) && no_chao) { pvy = PULO; sound_play(CH_PULSE1, 520, 10, 6); sound_sweep(CH_PULSE1, 20); }
    if (!key_down(BTN_A) && pvy < -20) pvy = -20;          /* pulo mais baixo se soltar cedo */
    pvy += GRAVIDADE; if (pvy > 64) pvy = 64;
    py16 += pvy;
    py = py16 >> 4;
    no_chao = 0;
    if (pvy > 0 && (solido(px + 1, py + 16) || solido(px + 6, py + 16))) {
        py = ((py + 16) & 0xFFF8) - 16; py16 = py << 4; pvy = 0; no_chao = 1;
    }
    if (pvy < 0 && (solido(px + 1, py) || solido(px + 6, py))) {
        py = (py & 0xFFF8) + 8; py16 = py << 4; pvy = 0;
    }
    /* o que tem onde o personagem está? */
    t = em(px + 4, py + 8);
    if (t == 'o' || em(px + 4, py + 2) == 'o') {
        if (t != 'o') py = py - 6;
        mapa[(((py + 8) >> 3) - OY) * L + ((px + 4) >> 3)] = '.';
        draw_tile((px + 4) >> 3, (py + 8) >> 3, ' ', PAL0);
        moedas--; pontos += 100; hud();
        sound_play(CH_PULSE2, 1319, 10, 6);
        if (moedas == 0) { draw_tile(porta_c, porta_l, T_PORTA, PAL3); sound_play(CH_PULSE1, 1047, 12, 20); }
        py = py16 >> 4;
    }
    if (em(px + 4, py + 15) == '^' || em(px + 2, py + 15) == '^' || em(px + 6, py + 15) == '^') return 2;
    if (moedas == 0 && em(px + 4, py + 8) == 'D') return 1;
    if (py > 240) return 2;
    /* besouros */
    for (i = 0; i < nb; i++) {
        nx = bdir[i] ? bx[i] + 1 : bx[i] - 1;
        /* vira se bater na parede ou se o chão acabar */
        if (solido(bdir[i] ? nx + 7 : nx, by[i]) || !solido(bdir[i] ? nx + 7 : nx, by[i] + 8)) bdir[i] = !bdir[i];
        else bx[i] = nx;
        sprite_set(2 + i, bx[i], by[i], 4 + ((timer() >> 3) & 1), (bdir[i] ? 0 : FLIP_H) | 1);
        if (collision_check(px + 1, py + 2, 6, 14, bx[i], by[i] + 2, 8, 6)) {
            if (pvy > 0 && py + 12 < by[i]) {                 /* pisou em cima: derrota o besouro */
                bx[i] = -100; by[i] = -100; pontos += 200; hud(); pvy = -40;
                sound_play(CH_NOISE, 2500, 12, 6);
            } else return 2;
        }
    }
    sprite_set(0, px, py, 1, olhando);
    sprite_set(1, px, py + 8, (passo & 8) ? 3 : 2, olhando);
    return 0;
}

int main() {
    char r;
    graficos();
    while (1) {
        sprites_clear();
        tilemap_fill(' ', PAL0);
        draw_text(11, 7, "PLATAFORMA", PAL3);
        draw_text(5, 12, "PEGUE TODAS AS MOEDAS", PAL3);
        draw_tile(27, 12, T_MOEDA, PAL2);
        draw_text(5, 14, "E SAIA PELA PORTA", PAL3);
        draw_tile(23, 14, T_PORTA, PAL3);
        draw_text(5, 16, "PULE SOBRE OS BESOUROS", PAL3);
        draw_text(10, 21, "APERTE START", PAL3);
        sprite_set(2, 216, 128, 4, 1);          /* mostra um besouro */
        wait_vblank();
        while (!key_pressed(BTN_START)) wait_vblank();
        fase = 1; vidas = 3; pontos = 0;
        sprites_clear();
        carregar_fase(); renascer();
        while (1) {
            if (key_pressed(BTN_START)) {
                draw_text(13, 1, "PAUSA", PAL3);
                wait_vblank();
                while (!key_pressed(BTN_START)) wait_vblank();
                draw_text(13, 1, "     ", PAL3);
            }
            r = quadro();
            wait_vblank();
            if (r == 1) {
                sound_play(CH_PULSE1, 784, 12, 30);
                delay_frames(40);
                fase++;
                if (fase > 2) break;
                sprites_clear(); carregar_fase(); renascer();
            }
            if (r == 2) {
                vidas--; hud();
                sound_play(CH_TRIANGLE, 110, 15, 30);
                delay_frames(50);
                if (vidas == 0) break;
                renascer();
            }
        }
        sprites_clear();
        draw_text(9, 12, fase > 2 ? " VOCE VENCEU! " : " FIM DE JOGO  ", PAL3);
        draw_text(9, 14, " APERTE START ", PAL3);
        delay_frames(30);
        while (!key_pressed(BTN_START)) wait_vblank();
    }
    return 0;
}
