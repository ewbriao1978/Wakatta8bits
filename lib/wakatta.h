/* ==========================================================================
 * wakatta.h — Biblioteca padrão do Wakatta C
 * Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
 *
 * Tipos: char = 8 bits sem sinal; int = 16 bits com sinal; ponteiros = 16 bits.
 * A implementação está em lib/wakatta.c (também em Wakatta C): leia-a para ver
 * como cada função conversa com o hardware através dos registradores de E/S.
 * ========================================================================== */

#define TRUE  1
#define FALSE 0
#define NULL  0

/* ---------- Registradores de E/S (memória mapeada, ver docs/07-memoria) ---------- */
#define PPU_CTRL     (*(volatile unsigned char*)0x6000)
#define PPU_MASK     (*(volatile unsigned char*)0x6001)
#define PPU_STATUS   (*(volatile unsigned char*)0x6002)
#define OAM_ADDR     (*(volatile unsigned char*)0x6003)
#define OAM_DATA     (*(volatile unsigned char*)0x6004)
#define SCROLL_X     (*(volatile unsigned char*)0x6005)
#define SCROLL_XH    (*(volatile unsigned char*)0x6006)
#define SCROLL_Y     (*(volatile unsigned char*)0x6007)
#define SCROLL_YH    (*(volatile unsigned char*)0x6008)
#define VRAM_ADDR_HI (*(volatile unsigned char*)0x6009)
#define VRAM_ADDR_LO (*(volatile unsigned char*)0x600A)
#define VRAM_DATA    (*(volatile unsigned char*)0x600B)
#define OAM_DMA      (*(volatile unsigned char*)0x600C)
#define SPLIT_Y      (*(volatile unsigned char*)0x600D)
#define COL_A        (*(volatile unsigned char*)0x600E)
#define COL_B        (*(volatile unsigned char*)0x600F)
#define BMP_X        (*(volatile unsigned char*)0x6010)
#define BMP_Y        (*(volatile unsigned char*)0x6011)
#define BMP_COLOR    (*(volatile unsigned char*)0x6012)
#define BMP_FILL     (*(volatile unsigned char*)0x6013)
#define VRAM_INC     (*(volatile unsigned char*)0x6014)
#define APU_ENABLE   (*(volatile unsigned char*)0x6060)
#define APU_MASTER   (*(volatile unsigned char*)0x6061)
#define PAD1         (*(volatile unsigned char*)0x6080)
#define PAD1_PRESS   (*(volatile unsigned char*)0x6081)
#define PAD1_REL     (*(volatile unsigned char*)0x6082)
#define PAD2         (*(volatile unsigned char*)0x6083)
#define PAD2_PRESS   (*(volatile unsigned char*)0x6084)
#define PAD2_REL     (*(volatile unsigned char*)0x6085)
#define KEY_CHAR     (*(volatile unsigned char*)0x6086)
#define FRAME_LO     (*(volatile unsigned char*)0x6090)
#define FRAME_HI     (*(volatile unsigned char*)0x6091)
#define RNG          (*(volatile unsigned char*)0x6092)
#define CONSOLE_CHAR (*(volatile unsigned char*)0x6094)
#define PRINT_U8     (*(volatile unsigned char*)0x6095)
#define PRINT_LO     (*(volatile unsigned char*)0x6096)
#define PRINT_HI     (*(volatile unsigned char*)0x6097)

/* ---------- Cores da paleta mestra (índice = matiz*16 + luminosidade) ---------- */
#define BLACK       0x00
#define DARK_GRAY   0x04
#define GRAY        0x08
#define LIGHT_GRAY  0x0B
#define WHITE       0x0F
#define DARK_RED    0x14
#define RED         0x17
#define ORANGE      0x27
#define BROWN       0x24
#define AMBER       0x38
#define YELLOW      0x49
#define LIME        0x58
#define GREEN       0x77
#define DARK_GREEN  0x74
#define TEAL        0x87
#define CYAN        0x98
#define SKY         0xAA
#define BLUE        0xB7
#define DARK_BLUE   0xB3
#define INDIGO      0xC7
#define VIOLET      0xD7
#define MAGENTA     0xE7
#define PINK        0xF9

/* ---------- Modos de vídeo (PPU_MASK) ---------- */
#define MODE_BITMAP  1
#define MODE_TILES   2
#define MODE_SPRITES 4
#define MODE_ALL     7

/* ---------- Atributos de sprite e tile ---------- */
#define PAL0 0
#define PAL1 1
#define PAL2 2
#define PAL3 3
#define BEHIND 0x20
#define FLIP_H 0x40
#define FLIP_V 0x80

/* ---------- Botões ---------- */
#define BTN_RIGHT  0x01
#define BTN_LEFT   0x02
#define BTN_DOWN   0x04
#define BTN_UP     0x08
#define BTN_START  0x10
#define BTN_SELECT 0x20
#define BTN_B      0x40
#define BTN_A      0x80

/* ---------- Canais de som ---------- */
#define CH_PULSE1   0
#define CH_PULSE2   1
#define CH_TRIANGLE 2
#define CH_NOISE    3

/* ---------- Notas musicais (Hz) ---------- */
#define REST     0
#define NOTE_C3  131
#define NOTE_D3  147
#define NOTE_E3  165
#define NOTE_F3  175
#define NOTE_G3  196
#define NOTE_A3  220
#define NOTE_B3  247
#define NOTE_C4  262
#define NOTE_CS4 277
#define NOTE_D4  294
#define NOTE_DS4 311
#define NOTE_E4  330
#define NOTE_F4  349
#define NOTE_FS4 370
#define NOTE_G4  392
#define NOTE_GS4 415
#define NOTE_A4  440
#define NOTE_AS4 466
#define NOTE_B4  494
#define NOTE_C5  523
#define NOTE_D5  587
#define NOTE_E5  659
#define NOTE_F5  698
#define NOTE_G5  784
#define NOTE_A5  880
#define NOTE_B5  988
#define NOTE_C6  1047

/* ---------- Gráficos: camada bitmap (256 x 240) ---------- */
void screen_clear(char color);
void draw_pixel(int x, int y, char color);
void draw_rect(int x, int y, int w, int h, char color);
void draw_line(char x0, char y0, char x1, char y1, char color);
void video_mode(char mask);

/* ---------- Gráficos: tiles, texto e paletas ---------- */
void vram_write(int addr, char value);
char vram_read(int addr);
void palette_set(char index, char color);
void tile_define(char tile, char* data);
void tile_from_text(char tile, char* text);
void draw_tile(char col, char row, char tile, char pal);
void draw_text(char col, char row, char* text, char pal);
void draw_number(char col, char row, unsigned int value, char digits, char pal);
void tilemap_fill(char tile, char pal);

/* ---------- Sprites ---------- */
void sprite_define(char tile, char* data);
void sprite_from_text(char tile, char* text);
void sprite_set(char n, int x, int y, char tile, char attr);
void draw_sprite(char n, int x, int y, char tile, char attr);
void sprite_hide(char n);
void sprites_clear(void);
void sprite_update(void);
void sprites_8x16(char on);

/* ---------- Câmera e scroll ---------- */
void scroll_set(int x, int y);
void camera_set(int x, int y);
void split_set(char line);

/* ---------- Tempo ---------- */
void wait_vblank(void);
void delay_frames(char n);
unsigned int timer(void);

/* ---------- Entrada ---------- */
char key_down(char button);
char key_pressed(char button);
char key_released(char button);
char gamepad_pressed(char button);
char pad2_down(char button);
char key_char(void);

/* ---------- Som ---------- */
void sound_play(char channel, int freq, char volume, char frames);
void sound_stop(char channel);
void sound_set_frequency(char channel, int freq);
void sound_set_volume(char channel, char volume);
void sound_set_duty(char channel, char duty);
void sound_envelope(char channel, char rate);
void sound_sweep(char channel, char hz_per_frame);
void music_play(int* song, char loop);
void music_stop(void);
void music_update(void);

/* ---------- Jogo ---------- */
int random(void);
int random_range(int n);
char collision_check(int ax, int ay, int aw, int ah, int bx, int by, int bw, int bh);
char animation_play(char first, char count, char delay);

/* ---------- Console de depuração da IDE ---------- */
void print(char* text);
void println(char* text);
void print_char(char c);
void print_int(int value);
