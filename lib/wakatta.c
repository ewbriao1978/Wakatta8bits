/* ==========================================================================
 * wakatta.c — Implementação da biblioteca padrão do Wakatta C
 * Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
 *
 * Tudo aqui é Wakatta C comum compilado junto com o seu programa (só as
 * funções que você usa entram no executável). Os poucos trechos asm("...")
 * são laços curtos onde a velocidade importa; cada um está comentado.
 * Variáveis globais da biblioteca começam com wk_ para não colidir com as suas.
 * ========================================================================== */

char wk_c;               /* auxiliares para os laços em Assembly */
char wk_n;

/* ======================= camada bitmap ======================= */

void screen_clear(char color) {
    BMP_FILL = color;                 /* preenche os 61 440 pixels da camada bitmap */
    vram_write(0x3F00, color);        /* e define a cor de fundo (backdrop) */
}

void draw_pixel(int x, int y, char color) {
    if (x < 0 || x > 255 || y < 0 || y > 239) return;
    BMP_X = x;
    BMP_Y = y;
    BMP_COLOR = color;                /* escrever a cor plota o pixel em (X, Y) */
}

void draw_rect(int x, int y, int w, int h, char color) {
    int j;
    if (x < 0) { w = w + x; x = 0; }
    if (y < 0) { h = h + y; y = 0; }
    if (x + w > 256) w = 256 - x;
    if (y + h > 240) h = 240 - y;
    if (w <= 0 || h <= 0) return;
    wk_c = color;
    wk_n = w;                         /* 256 vira 0, e o laço abaixo faz 256 voltas */
    for (j = 0; j < h; j++) {
        BMP_X = x;
        BMP_Y = y + j;
        /* cada escrita em BMP_COLOR pinta um pixel e avança BMP_X sozinho */
        asm("LDA _wk_c\nLDX _wk_n\n@rect: STA BMP_COLOR\nDEX\nBNE @rect");
    }
}

/* Linha reta de (x0, y0) a (x1, y1) pelo algoritmo de Bresenham: anda um pixel
 * por vez no eixo mais longo e usa um "erro" acumulado para saber quando andar
 * também no outro. Só somas e subtrações. x: 0-255, y: 0-239 (sem recorte).
 *
 * Na pilha: x0 3,S · y0 5,S · x1 7,S · y1 9,S · color 11,S.
 * __t0 = |x1-x0|, __t1 = |y1-y0|, __t3 = sentidos (bit 1: x cresce, bit 0: y cresce).
 * No laço: A = erro, X = pixels que faltam, Y = cor.
 * Escrever em BMP_COLOR já avança BMP_X; por isso a linha "deitada" é sempre
 * traçada da esquerda para a direita, e a "em pé", de cima para baixo.       */
void draw_line(char x0, char y0, char x1, char y1, char color) {
    asm("LDA 11,S\nTAY\n"
        "LDA 7,S\nSUB 3,S\nBCS @xc\nEOR #$FF\nINC A\n@xc: STA __t0\nROL __t3\n"
        "LDA 9,S\nSUB 5,S\nBCS @yc\nEOR #$FF\nINC A\n@yc: STA __t1\nROL __t3\n"
        "LDA __t0\nCMP __t1\nBCC @empe\n"
        /* ---- deitada: um pixel por coluna ---- */
        "LDA __t3\nAND #2\nBNE @d0\n"
        "LDA 7,S\nSTA BMP_X\nLDA 9,S\nSTA BMP_Y\nLDA __t3\nEOR #1\nBRA @d1\n"
        "@d0: LDA 3,S\nSTA BMP_X\nLDA 5,S\nSTA BMP_Y\nLDA __t3\n"
        "@d1: LSR A\nLDX __t0\nINX\nLDA __t0\nBCC @sobe\n"
        "LSR A\n@desce: STY BMP_COLOR\nSUB __t1\nBCS @d2\nADD __t0\nINC BMP_Y\n@d2: DEX\nBNE @desce\nJMP @fim\n"
        "@sobe: LSR A\n@s1: STY BMP_COLOR\nSUB __t1\nBCS @s2\nADD __t0\nDEC BMP_Y\n@s2: DEX\nBNE @s1\nJMP @fim\n"
        /* ---- em pé: um pixel por linha; desfaz o avanço de X quando não há passo ---- */
        "@empe: LDA __t3\nLSR A\nBCS @e0\n"
        "LDA 7,S\nSTA BMP_X\nLDA 9,S\nSTA BMP_Y\nLDA __t3\nEOR #2\nBRA @e1\n"
        "@e0: LDA 3,S\nSTA BMP_X\nLDA 5,S\nSTA BMP_Y\nLDA __t3\n"
        "@e1: LSR A\nLSR A\nLDX __t1\nINX\nLDA __t1\nBCC @esq\n"
        "LSR A\n@dir: STY BMP_COLOR\nSUB __t0\nBCC @r1\nDEC BMP_X\nBRA @r2\n@r1: ADD __t1\n@r2: INC BMP_Y\nDEX\nBNE @dir\nJMP @fim\n"
        "@esq: LSR A\n@l1: STY BMP_COLOR\nDEC BMP_X\nSUB __t0\nBCS @l2\nADD __t1\nDEC BMP_X\n@l2: INC BMP_Y\nDEX\nBNE @l1\n"
        "@fim:");
}

void video_mode(char mask) {
    PPU_MASK = mask;
}

/* ======================= VRAM, tiles e texto ======================= */

void vram_write(int addr, char value) {
    VRAM_ADDR_HI = addr >> 8;
    VRAM_ADDR_LO = addr;
    VRAM_DATA = value;
}

char vram_read(int addr) {
    VRAM_ADDR_HI = addr >> 8;
    VRAM_ADDR_LO = addr;
    return VRAM_DATA;
}

void palette_set(char index, char color) {
    vram_write(0x3F00 + index, color);
}

/* Copia 16 bytes (plano 0 e plano 1) para a tabela de padrões. */
void wk_copiar16(int addr, char* data) {
    char i;
    VRAM_ADDR_HI = addr >> 8;
    VRAM_ADDR_LO = addr;
    for (i = 0; i < 16; i++) VRAM_DATA = data[i];
}

void tile_define(char tile, char* data) {
    wk_copiar16(tile << 4, data);
}

void sprite_define(char tile, char* data) {
    wk_copiar16(0x1000 + (tile << 4), data);
}

/* Converte 64 caracteres ('0'..'3', '.' = 0) nos dois planos de bits do tile. */
void wk_tile_texto(int base, char* s) {
    char y;
    char x;
    char p0;
    char p1;
    char c;
    for (y = 0; y < 8; y++) {
        p0 = 0;
        p1 = 0;
        for (x = 0; x < 8; x++) {
            c = *s;
            s++;
            p0 = p0 << 1;
            p1 = p1 << 1;
            if (c == '1' || c == '3') p0 = p0 | 1;
            if (c == '2' || c == '3') p1 = p1 | 1;
        }
        vram_write(base + y, p0);
        vram_write(base + 8 + y, p1);
    }
}

void tile_from_text(char tile, char* text) {
    wk_tile_texto(tile << 4, text);
}

void sprite_from_text(char tile, char* text) {
    wk_tile_texto(0x1000 + (tile << 4), text);
}

void draw_tile(char col, char row, char tile, char pal) {
    /* Endereço = $2000 + row*64 + col. Em Assembly para ser rápido (é a
     * função mais chamada ao montar cenários). Parâmetros na pilha, 2 bytes
     * cada: col em 3,S · row em 5,S · tile em 7,S · pal em 9,S.          */
    asm("LDA 5,S\nAND #3\nLSR A\nROR A\nROR A\nCLC\nADC 3,S\nTAY\n"
        "LDA 5,S\nLSR A\nLSR A\nORA #$20\nSTA VRAM_ADDR_HI\nSTY VRAM_ADDR_LO\nLDA 7,S\nSTA VRAM_DATA\n"
        "LDA 5,S\nLSR A\nLSR A\nORA #$30\nSTA VRAM_ADDR_HI\nSTY VRAM_ADDR_LO\nLDA 9,S\nSTA VRAM_DATA");
}

void draw_text(char col, char row, char* text, char pal) {
    int a;
    char* p;
    char n;
    a = (row << 6) + col;
    VRAM_ADDR_HI = (0x2000 + a) >> 8;
    VRAM_ADDR_LO = a;
    p = text;
    n = 0;
    while (*p) {                      /* VRAM_DATA avança o endereço sozinho */
        VRAM_DATA = *p;
        p++;
        n++;
    }
    VRAM_ADDR_HI = (0x3000 + a) >> 8;
    VRAM_ADDR_LO = a;
    while (n) {
        VRAM_DATA = pal;
        n--;
    }
}

void draw_number(char col, char row, unsigned int value, char digits, char pal) {
    char i;
    i = digits;
    while (i) {
        i--;
        draw_tile(col + i, row, '0' + value % 10, pal);
        value = value / 10;
    }
}

void tilemap_fill(char tile, char pal) {
    /* 3 840 posições = 15 x 256: dois laços em Assembly com autoincremento da VRAM */
    wk_c = tile;
    VRAM_ADDR_HI = 0x20;
    VRAM_ADDR_LO = 0;
    asm("LDA _wk_c\nLDY #15\n@tf1: LDX #0\n@tf2: STA VRAM_DATA\nDEX\nBNE @tf2\nDEY\nBNE @tf1");
    wk_c = pal;
    VRAM_ADDR_HI = 0x30;
    VRAM_ADDR_LO = 0;
    asm("LDA _wk_c\nLDY #15\n@tf3: LDX #0\n@tf4: STA VRAM_DATA\nDEX\nBNE @tf4\nDEY\nBNE @tf3");
}

/* ======================= sprites ======================= */
/* A cópia da OAM fica em $0200 (64 sprites x 4 bytes: Y, tile, atributo, X).
 * sprite_update()/wait_vblank() enviam a cópia para a PPU por DMA. */

void sprite_set(char n, int x, int y, char tile, char attr) {
    /* Equivale a:  if (x ou y fora da tela) esconde; senão
     *              o = 0x0200 + n*4;  o[0]=y; o[1]=tile; o[2]=attr; o[3]=x;
     * Em Assembly por desempenho. Pilha: n 3,S · x 5,S/6,S · y 7,S/8,S ·
     * tile 9,S · attr 11,S.  Y >= 240 (ou negativo) esconde o sprite.    */
    asm("LDA 3,S\nAND #63\nASL A\nASL A\nTAY\n"
        "LDA 6,S\nBNE @esconde\nLDA 8,S\nBNE @esconde\nLDA 7,S\nCMP #240\nBCS @esconde\n"
        "STA $0200,Y\nLDA 9,S\nSTA $0201,Y\nLDA 11,S\nSTA $0202,Y\nLDA 5,S\nSTA $0203,Y\nJMP @fim\n"
        "@esconde: LDA #$FF\nSTA $0200,Y\n@fim:");
}

void draw_sprite(char n, int x, int y, char tile, char attr) {
    sprite_set(n, x, y, tile, attr);
}

void sprite_hide(char n) {
    *((unsigned char*)0x0200 + (n << 2)) = 255;
}

void sprites_clear(void) {
    asm("LDA #$FF\nLDX #0\n@sc: STA $0200,X\nINX\nBNE @sc");
}

void sprite_update(void) {
    OAM_DMA = 0x02;                   /* DMA: copia a página $02xx para a OAM */
}

void sprites_8x16(char on) {
    if (on) PPU_CTRL = PPU_CTRL | 0x20;
    else PPU_CTRL = PPU_CTRL & 0xDF;
}

/* ======================= câmera e scroll ======================= */

void scroll_set(int x, int y) {
    SCROLL_X = x;
    SCROLL_XH = x >> 8;
    SCROLL_Y = y;
    SCROLL_YH = y >> 8;
}

void camera_set(int x, int y) {
    scroll_set(x, y);
}

void split_set(char line) {
    SPLIT_Y = line;                   /* linhas acima desta não rolam (placar fixo) */
}

/* ======================= tempo ======================= */

char wk_mus_ativa;

void wait_vblank(void) {
    asm("WAI");                       /* dorme até o início do VBlank */
    OAM_DMA = 0x02;                   /* sprites atualizados durante o VBlank */
    if (wk_mus_ativa) music_update();
}

void delay_frames(char n) {
    while (n) {
        wait_vblank();
        n--;
    }
}

unsigned int timer(void) {
    unsigned int lo;
    lo = FRAME_LO;
    return lo | (FRAME_HI << 8);
}

/* ======================= entrada ======================= */

char key_down(char button) { return (PAD1 & button) != 0; }
char key_pressed(char button) { return (PAD1_PRESS & button) != 0; }
char key_released(char button) { return (PAD1_REL & button) != 0; }
char gamepad_pressed(char button) { return (PAD1_PRESS & button) != 0; }
char pad2_down(char button) { return (PAD2 & button) != 0; }
char key_char(void) { return KEY_CHAR; }

/* ======================= som ======================= */
/* Cada canal tem 8 registradores a partir de $6040 + 8*canal. */

void sound_play(char channel, int freq, char volume, char frames) {
    unsigned char* r;
    r = (unsigned char*)0x6040 + (channel << 3);
    r[0] = (r[0] & 0xC0) | (volume & 15);
    if (channel < 2 && (r[0] & 0xC0) == 0) r[0] = r[0] | 0x80;   /* pulse: 50% por padrão */
    r[1] = freq;
    r[2] = freq >> 8;
    r[3] = frames;
    r[6] = 1;                         /* TRIGGER: inicia a nota */
}

void sound_stop(char channel) {
    unsigned char* r;
    r = (unsigned char*)0x6040 + (channel << 3);
    r[0] = r[0] & 0xC0;               /* volume 0, mantém o ciclo de trabalho */
}

void sound_set_frequency(char channel, int freq) {
    unsigned char* r;
    r = (unsigned char*)0x6040 + (channel << 3);
    r[1] = freq;
    r[2] = freq >> 8;
}

void sound_set_volume(char channel, char volume) {
    unsigned char* r;
    r = (unsigned char*)0x6040 + (channel << 3);
    r[0] = (r[0] & 0xF0) | (volume & 15);
}

void sound_set_duty(char channel, char duty) {
    unsigned char* r;
    r = (unsigned char*)0x6040 + (channel << 3);
    r[0] = (r[0] & 0x3F) | (duty << 6);
}

void sound_envelope(char channel, char rate) {
    unsigned char* r;
    r = (unsigned char*)0x6040 + (channel << 3);
    if (rate) r[0] = r[0] | 0x10;
    else r[0] = r[0] & 0xEF;
    r[4] = rate;
}

void sound_sweep(char channel, char hz_per_frame) {
    unsigned char* r;
    r = (unsigned char*)0x6040 + (channel << 3);
    r[5] = hz_per_frame;
}

/* Sequenciador: a música é um vetor de pares {frequência, quadros},
 * terminado por {0, 0}. Frequência 0 = pausa. Toca no canal Pulse 2. */
int* wk_mus_ini;
int* wk_mus_pos;
char wk_mus_cont;
char wk_mus_loop;

void music_play(int* song, char loop) {
    wk_mus_ini = song;
    wk_mus_pos = song;
    wk_mus_cont = 0;
    wk_mus_loop = loop;
    wk_mus_ativa = 1;
}

void music_stop(void) {
    wk_mus_ativa = 0;
    sound_stop(CH_PULSE2);
}

void music_update(void) {
    int f;
    int d;
    if (!wk_mus_ativa) return;
    if (wk_mus_cont) { wk_mus_cont--; return; }
    f = wk_mus_pos[0];
    d = wk_mus_pos[1];
    if (d == 0) {
        if (wk_mus_loop) { wk_mus_pos = wk_mus_ini; return; }
        music_stop();
        return;
    }
    if (f) sound_play(CH_PULSE2, f, 7, d);
    else sound_stop(CH_PULSE2);
    wk_mus_cont = d - 1;
    wk_mus_pos = wk_mus_pos + 2;
}

/* ======================= jogo ======================= */

int random(void) {
    int a;
    a = RNG;                          /* cada leitura avança o gerador (LFSR de 16 bits) */
    return ((a << 8) | RNG) & 0x7FFF;
}

int random_range(int n) {
    return random() % n;
}

char collision_check(int ax, int ay, int aw, int ah, int bx, int by, int bw, int bh) {
    return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
}

char animation_play(char first, char count, char delay) {
    return first + (timer() / delay) % count;
}

/* ======================= console de depuração ======================= */

void print(char* text) {
    while (*text) {
        CONSOLE_CHAR = *text;
        text++;
    }
}

void println(char* text) {
    print(text);
    CONSOLE_CHAR = 10;
}

void print_char(char c) {
    CONSOLE_CHAR = c;
}

void print_int(int value) {
    PRINT_LO = value;
    PRINT_HI = value >> 8;            /* escrever o byte alto imprime o número */
}
