/* Título: Shooter vertical
 * Modo: jogos
 * Nível: 3
 * Pilote a nave por um campo de estrelas que rola sem parar e destrua as
 * ondas inimigas. Pegue as cápsulas para ganhar tiro duplo.
 * Controles: setas movem · A (X/Espaço) atira · START pausa.
 * Conceitos: scroll vertical contínuo (o tilemap tem 480 linhas e "dá a
 * volta"), "pool" de objetos em vetores, movimento por tabela de seno.
 * Arte e sons originais. Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.
 */
#include <wakatta.h>

#define MAX_TIROS 6
#define MAX_INIM 8

int nx; int ny;                                  /* nave do jogador */
int tx[MAX_TIROS]; int ty[MAX_TIROS];            /* tiros (ty < 0 = livre) */
int ix[MAX_INIM]; int iy[MAX_INIM];              /* inimigos */
char ivivo[MAX_INIM]; char itipo[MAX_INIM]; char ifase[MAX_INIM]; int ibase[MAX_INIM];
int cx; int cy; char capsula;                    /* power-up */
char duplo;
int rolagem;
char vidas; int pontos; char invencivel;
char recarga;
char onda_cont;

/* deslocamento lateral em zigue-zague (tabela pré-calculada, 32 passos) */
const char SENO[32] = {16, 19, 22, 25, 27, 29, 31, 32, 32, 32, 31, 29, 27, 25, 22, 19,
                       16, 13, 10, 7, 5, 3, 1, 0, 0, 0, 1, 3, 5, 7, 10, 13};

void graficos(void) {
    int i;
    video_mode(MODE_TILES | MODE_SPRITES);
    palette_set(0, 0xB0);
    palette_set(1, WHITE); palette_set(2, 0xB8); palette_set(3, 0xB4);         /* estrelas / HUD */
    palette_set(17, 0x0D); palette_set(18, 0x9A); palette_set(19, 0x27);       /* jogador */
    palette_set(21, YELLOW); palette_set(22, WHITE); palette_set(23, ORANGE);  /* tiros */
    palette_set(25, 0xE8); palette_set(26, 0xEC); palette_set(27, 0x5A);       /* inimigo A */
    palette_set(29, 0x38); palette_set(30, 0x3C); palette_set(31, RED);        /* inimigo B */
    tile_from_text(128, "00000000" "00000000" "00000000" "00010000" "00000000" "00000000" "00000000" "00000000");
    tile_from_text(129, "00000000" "00000000" "00020000" "00212000" "00020000" "00000000" "00000000" "00000000");
    tile_from_text(130, "00000000" "00000000" "00000000" "00000000" "00000000" "00000300" "00000000" "00000000");
    sprite_from_text(1, "00000001" "00000012" "00000112" "00001122" "01011222" "11212212" "11222211" "33300333");
    sprite_from_text(2, "10000000" "21000000" "21100000" "22110000" "22211010" "21221211" "11222211" "33300333");
    sprite_from_text(3, "00011000" "00122100" "00122100" "00011000" "00011000" "00011000" "00000000" "00000000");
    sprite_from_text(4, "01100110" "12211221" "12233221" "01222210" "00122100" "00011000" "00000000" "00000000");
    sprite_from_text(5, "00111100" "01222210" "12233221" "12233221" "01222210" "01111110" "10011001" "10000001");
    sprite_from_text(6, "00111100" "01122110" "11211211" "12222221" "12222221" "11211211" "01122110" "00111100");
    sprite_from_text(7, "10000001" "01000010" "00100100" "00011000" "00011000" "00100100" "01000010" "10000001");
    /* céu estrelado: 64 x 60 tiles, estrelas espalhadas */
    tilemap_fill(' ', PAL0);
    for (i = 0; i < 260; i++) draw_tile(random_range(32), 1 + random_range(59), 128 + random_range(3), PAL0);
}

void hud(void) {
    draw_number(7, 0, pontos, 5, PAL0);
    draw_number(30, 0, vidas, 1, PAL0);
}

void nova_onda(void) {
    char i; char tipo;
    tipo = random_range(2);
    for (i = 0; i < MAX_INIM; i++) {
        ivivo[i] = 1; itipo[i] = tipo;
        ibase[i] = 16 + random_range(190);
        ix[i] = ibase[i];
        iy[i] = -16 - i * 20;                    /* entram em fila */
        ifase[i] = i * 4;
    }
    onda_cont++;
}

void atirar(void) {
    char i; char n;
    n = 0;
    for (i = 0; i < MAX_TIROS && n < 1 + duplo; i++) {
        if (ty[i] < 0) {
            tx[i] = duplo ? nx + (n ? 10 : -2) : nx + 4;
            ty[i] = ny - 6;
            n++;
        }
    }
    if (n) sound_play(CH_PULSE1, 1300, 6, 3);
}

char jogar(void) {
    char i; char j; char vivos;
    nx = 120; ny = 200; vidas = 3; pontos = 0; duplo = 0; capsula = 0; invencivel = 60;
    for (i = 0; i < MAX_TIROS; i++) ty[i] = -1;
    onda_cont = 0;
    nova_onda();
    draw_text(0, 0, "PONTOS", PAL0); draw_text(24, 0, "VIDAS", PAL0);
    hud();
    split_set(8);
    while (1) {
        if (key_pressed(BTN_START)) {
            draw_text(13, 1, "PAUSA", PAL0);
            wait_vblank();
            while (!key_pressed(BTN_START)) wait_vblank();
            draw_text(13, 1, "     ", PAL0);
        }
        /* rolagem: o tilemap tem 480 linhas; ao chegar a 0 volta a 479 */
        rolagem--; if (rolagem < 0) rolagem = 479;
        scroll_set(0, rolagem);
        /* jogador */
        if (key_down(BTN_LEFT) && nx > 2) nx -= 2;
        if (key_down(BTN_RIGHT) && nx < 238) nx += 2;
        if (key_down(BTN_UP) && ny > 24) ny -= 2;
        if (key_down(BTN_DOWN) && ny < 224) ny += 2;
        if (recarga) recarga--;
        if (key_down(BTN_A) && recarga == 0) { atirar(); recarga = 8; }
        /* tiros */
        for (i = 0; i < MAX_TIROS; i++) {
            if (ty[i] >= 0) { ty[i] -= 6; if (ty[i] < 8) ty[i] = -1; }
            sprite_set(2 + i, tx[i], ty[i], 3, 1);
        }
        /* inimigos */
        vivos = 0;
        for (i = 0; i < MAX_INIM; i++) {
            if (!ivivo[i]) { sprite_hide(10 + i); continue; }
            vivos++;
            iy[i] += 1 + itipo[i];
            ifase[i]++;
            ix[i] = ibase[i] + SENO[(ifase[i] >> 1) & 31] - 16;
            if (iy[i] > 240) { iy[i] = -16; ibase[i] = 16 + random_range(190); }
            for (j = 0; j < MAX_TIROS; j++) {
                if (ty[j] >= 0 && collision_check(tx[j] + 3, ty[j], 2, 6, ix[i], iy[i], 8, 8)) {
                    ivivo[i] = 0; ty[j] = -1;
                    pontos += 10 + itipo[i] * 10; hud();
                    sound_play(CH_NOISE, 1800, 12, 8);
                    if (!capsula && random_range(8) == 0) { capsula = 1; cx = ix[i]; cy = iy[i]; }
                }
            }
            if (ivivo[i] && !invencivel && collision_check(nx + 3, ny + 2, 10, 5, ix[i], iy[i], 8, 8)) {
                ivivo[i] = 0;
                vidas--; hud(); duplo = 0;
                sound_play(CH_NOISE, 200, 15, 40);
                if (vidas == 0) return 0;
                invencivel = 90;
            }
            if (iy[i] < 8) sprite_hide(10 + i);           /* não cobre o placar */
            else sprite_set(10 + i, ix[i], iy[i], 4 + itipo[i], 2 + itipo[i]);
        }
        if (vivos == 0) nova_onda();
        /* cápsula de tiro duplo */
        if (capsula) {
            cy++;
            if (cy > 240) capsula = 0;
            if (collision_check(nx, ny, 16, 8, cx, cy, 8, 8)) { capsula = 0; duplo = 1; sound_play(CH_PULSE2, 1568, 12, 12); }
            sprite_set(20, cx, cy, 6, 1);
        } else sprite_hide(20);
        /* jogador pisca enquanto invencível */
        if (invencivel) invencivel--;
        if (invencivel & 4) { sprite_hide(0); sprite_hide(1); }
        else { sprite_set(0, nx, ny, 1, 0); sprite_set(1, nx + 8, ny, 2, 0); }
        wait_vblank();
    }
    return 0;
}

int main() {
    graficos();
    while (1) {
        sprites_clear(); split_set(0); scroll_set(0, 0);
        draw_text(7, 8, "SHOOTER VERTICAL", PAL0);
        draw_text(10, 14, "APERTE START", PAL0);
        draw_text(4, 18, "SETAS MOVEM  A ATIRA", PAL0);
        draw_text(4, 20, "PEGUE    : TIRO DUPLO", PAL0);
        sprite_set(20, 80, 160, 6, 1);          /* mostra a cápsula */
        wait_vblank();
        while (!key_pressed(BTN_START)) wait_vblank();
        draw_text(7, 8, "                ", PAL0);
        draw_text(10, 14, "            ", PAL0);
        draw_text(4, 18, "                    ", PAL0);
        draw_text(4, 20, "                     ", PAL0);
        jogar();
        split_set(0); scroll_set(0, 0); sprites_clear();
        draw_text(11, 12, "FIM DE JOGO", PAL0);
        draw_text(10, 15, "APERTE START", PAL0);
        sound_play(CH_TRIANGLE, 98, 15, 50);
        delay_frames(30);
        while (!key_pressed(BTN_START)) wait_vblank();
        draw_text(11, 12, "           ", PAL0);
        draw_text(10, 15, "            ", PAL0);
    }
    return 0;
}
