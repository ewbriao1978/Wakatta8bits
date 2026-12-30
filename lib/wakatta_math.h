/* ==========================================================================
 * wakatta_math.h — Matemática para gráficos: seno, cosseno e ponto fixo
 * Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
 *
 * A CPU não tem números com vírgula, nem multiplicação, nem seno. Aqui:
 *   - ÂNGULO: uma volta tem 256 passos (não 360 graus). Cabe num char, e
 *     255 + 1 volta a 0 sozinho, como um ponteiro que completa a volta.
 *         0 = 0 graus    64 = 90    128 = 180    192 = 270
 *   - PONTO FIXO: o número real 1,0 é guardado como 128 (FIX_ONE).
 *         0,5 vira 64    -1,0 vira -128
 * A implementação, comentada, está em lib/wakatta_math.c (capítulo 28).
 * ========================================================================== */

#define FIX_ONE   128      /* o número 1,0 em ponto fixo */
#define ANGLE_45   32
#define ANGLE_90   64
#define ANGLE_180 128
#define ANGLE_270 192

int sin8(char angle);              /* seno:    -128 (-1,0) a 128 (+1,0) */
int cos8(char angle);              /* cosseno: -128 (-1,0) a 128 (+1,0) */
int fix_mul(int a, int b);         /* a * b / 128, arredondado; a e b de -255 a 255 */
int angle_to_degrees(char angle);  /* 0..255 para 0..358 graus (para mostrar na tela) */
