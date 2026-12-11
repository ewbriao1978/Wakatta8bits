/* Título: Snake
 * Modo: jogos
 * Nível: 1
 * A cobra cresce a cada fruta. Não bata nas paredes nem no próprio corpo.
 * Controles: setas mudam a direção · START começa e pausa.
 * Conceitos: vetor circular (fila), tilemap como "memória de tela",
 * leitura da VRAM para detectar colisão, gerador aleatório.
 * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.
 */
#include <wakatta.h>

#define LARG 30            /* área de jogo: colunas 1..30, linhas 3..28 */
#define MAXC 400           /* tamanho máximo da cobra */
#define T_VAZIO ' '
#define T_CORPO 128
#define T_CABECA 129
#define T_FRUTA 130
#define T_MURO 131

char cx[MAXC];             /* fila circular com as posições do corpo */
char cy[MAXC];
int cabeca;                /* índice da cabeça na fila */
int cauda;                 /* índice da cauda */
int tamanho;
char dx; char dy;          /* direção atual */
char ndx; char ndy;        /* próxima direção (lida do controle) */
int pontos;
int recorde;

char tile_em(char col, char lin) {
    return vram_read(0x2000 + (lin << 6) + col);
}

void graficos(void) {
    video_mode(MODE_TILES);
    palette_set(0, 0x72);                 /* verde-escuro */
    palette_set(1, WHITE); palette_set(2, YELLOW); palette_set(3, BLACK);
    palette_set(5, LIME); palette_set(6, 0x75); palette_set(7, BLACK);      /* cobra */
    palette_set(9, RED); palette_set(10, GREEN); palette_set(11, WHITE);    /* fruta */
    palette_set(13, BROWN); palette_set(14, ORANGE); palette_set(15, BLACK); /* muro */
    tile_from_text(T_CORPO,
        "01111110" "11222211" "12211221" "12122121"
        "12122121" "12211221" "11222211" "01111110");
    tile_from_text(T_CABECA,
        "01111110" "11111111" "13111131" "13111131"
        "11111111" "11111111" "11122111" "01111110");
    tile_from_text(T_FRUTA,
        "00002200" "00022000" "01111110" "11111131"
        "11111131" "11111111" "01111110" "00111100");
    tile_from_text(T_MURO,
        "11121111" "11121111" "22222222" "11111121"
        "11111121" "22222222" "11121111" "11121111");
}

void nova_fruta(void) {
    char x; char y;
    do {
        x = 1 + random_range(LARG);
        y = 3 + random_range(26);
    } while (tile_em(x, y) != T_VAZIO);
    draw_tile(x, y, T_FRUTA, PAL2);
}

void cenario(void) {
    char i;
    tilemap_fill(T_VAZIO, PAL0);
    for (i = 0; i < 32; i++) { draw_tile(i, 2, T_MURO, PAL3); draw_tile(i, 29, T_MURO, PAL3); }
    for (i = 3; i < 29; i++) { draw_tile(0, i, T_MURO, PAL3); draw_tile(31, i, T_MURO, PAL3); }
    draw_text(1, 0, "PONTOS", PAL0);
    draw_text(19, 0, "RECORDE", PAL0);
    draw_number(27, 0, recorde, 4, PAL0);
}

char jogar(void) {
    char nx; char ny; char t; char espera; char vel;
    int i;
    cenario();
    tamanho = 4; cauda = 0; cabeca = 3;
    for (i = 0; i < 4; i++) { cx[i] = 8 + i; cy[i] = 15; draw_tile(8 + i, 15, T_CORPO, PAL1); }
    draw_tile(11, 15, T_CABECA, PAL1);
    dx = 1; dy = 0; ndx = 1; ndy = 0;
    pontos = 0; vel = 8; espera = vel;
    draw_number(8, 0, pontos, 4, PAL0);
    nova_fruta();
    while (1) {
        /* lê o controle em todo quadro, mas só move a cada "vel" quadros */
        if (key_down(BTN_UP) && dy == 0) { ndx = 0; ndy = 255; }
        if (key_down(BTN_DOWN) && dy == 0) { ndx = 0; ndy = 1; }
        if (key_down(BTN_LEFT) && dx == 0) { ndx = 255; ndy = 0; }
        if (key_down(BTN_RIGHT) && dx == 0) { ndx = 1; ndy = 0; }
        if (key_pressed(BTN_START)) {
            draw_text(13, 1, "PAUSA", PAL0);
            wait_vblank();
            while (!key_pressed(BTN_START)) wait_vblank();
            draw_text(13, 1, "     ", PAL0);
        }
        wait_vblank();
        espera--;
        if (espera) continue;
        espera = vel;
        dx = ndx; dy = ndy;
        nx = cx[cabeca] + dx;           /* 255 funciona como -1 em 8 bits */
        ny = cy[cabeca] + dy;
        t = tile_em(nx, ny);
        if (t == T_MURO || t == T_CORPO) return 0;     /* bateu */
        draw_tile(cx[cabeca], cy[cabeca], T_CORPO, PAL1);
        cabeca++; if (cabeca == MAXC) cabeca = 0;
        cx[cabeca] = nx; cy[cabeca] = ny;
        draw_tile(nx, ny, T_CABECA, PAL1);
        if (t == T_FRUTA) {
            tamanho++;
            pontos += 10;
            draw_number(8, 0, pontos, 4, PAL0);
            sound_play(CH_PULSE1, 880, 12, 5);
            if (vel > 3 && pontos % 50 == 0) vel--;     /* acelera */
            if (tamanho >= MAXC - 1) return 1;
            nova_fruta();
        } else {
            draw_tile(cx[cauda], cy[cauda], T_VAZIO, PAL0);  /* apaga a cauda */
            cauda++; if (cauda == MAXC) cauda = 0;
        }
    }
    return 0;
}

int main() {
    graficos();
    recorde = 0;
    while (1) {
        tilemap_fill(T_VAZIO, PAL0);
        draw_text(13, 8, "SNAKE", PAL0);
        draw_tile(12, 11, T_CORPO, PAL1); draw_tile(13, 11, T_CORPO, PAL1);
        draw_tile(14, 11, T_CORPO, PAL1); draw_tile(15, 11, T_CABECA, PAL1);
        draw_tile(18, 11, T_FRUTA, PAL2);
        draw_text(10, 15, "APERTE START", PAL0);
        draw_text(5, 19, "SETAS MUDAM A DIRECAO", PAL0);
        while (!key_pressed(BTN_START)) wait_vblank();
        jogar();
        sound_play(CH_NOISE, 300, 15, 30);
        if (pontos > recorde) recorde = pontos;
        draw_text(11, 13, "FIM DE JOGO", PAL0);
        draw_text(10, 15, "APERTE START", PAL0);
        delay_frames(30);
        while (!key_pressed(BTN_START)) wait_vblank();
    }
    return 0;
}
