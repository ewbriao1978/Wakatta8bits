/* Título: 10 — Som e música
 * Modo: c
 * Nível: 2
 * Objetivo: music_play toca uma melodia (pares {frequência, quadros}) no
 * Pulse 2, atualizada a cada wait_vblank. Os botões tocam efeitos nos
 * outros canais. Ligue o botão "Som". A: bipe · B: ruído · START: grave.
 * Melodia original composta para este exemplo.
 */
#include <wakatta.h>

int melodia[] = {
    NOTE_C4, 10, NOTE_E4, 10, NOTE_G4, 10, NOTE_C5, 20,
    NOTE_B4, 10, NOTE_G4, 10, NOTE_A4, 20, REST, 10,
    NOTE_F4, 10, NOTE_A4, 10, NOTE_G4, 10, NOTE_E4, 20,
    NOTE_D4, 10, NOTE_E4, 10, NOTE_C4, 30, REST, 20,
    0, 0
};

int main() {
    screen_clear(INDIGO);
    video_mode(MODE_ALL);
    draw_text(6, 10, "A: BIPE   B: RUIDO", PAL0);
    draw_text(6, 12, "START: NOTA GRAVE", PAL0);
    music_play(melodia, 1);
    while (1) {
        if (key_pressed(BTN_A)) {
            sound_envelope(CH_PULSE1, 2);
            sound_play(CH_PULSE1, NOTE_A5, 15, 20);
        }
        if (key_pressed(BTN_B)) {
            sound_envelope(CH_NOISE, 1);
            sound_play(CH_NOISE, 2000, 15, 15);
        }
        if (key_pressed(BTN_START)) sound_play(CH_TRIANGLE, NOTE_C3, 15, 30);
        wait_vblank();
    }
    return 0;
}
