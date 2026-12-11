/* Título: 02 — Tipos: char e int
 * Modo: c
 * Nível: 1
 * Objetivo: char tem 8 bits (0 a 255); int tem 16 bits (-32768 a 32767).
 * Veja o que acontece quando um valor não cabe no tipo (estouro).
 */
#include <wakatta.h>

int main() {
    char c;
    int i;
    unsigned int u;

    c = 250;
    c = c + 10;                 /* 260 não cabe em 8 bits: vira 4 */
    print("char 250 + 10 = "); print_int(c); println("");

    i = 32767;
    i = i + 1;                  /* passa do maior int: vira -32768 */
    print("int 32767 + 1 = "); print_int(i); println("");

    u = 40000;                  /* unsigned int vai de 0 a 65535 */
    print("40000 / 3 = "); print_int(u / 3); println("");

    print("sizeof(char) = "); print_int(sizeof(char));
    print(", sizeof(int) = "); print_int(sizeof(int)); println("");
    return 0;
}
