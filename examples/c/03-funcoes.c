/* Título: 03 — Laços e funções
 * Modo: c
 * Nível: 1
 * Objetivo: for, while, if e funções com parâmetros e retorno.
 * Use "Passo C" (F11) para executar uma linha de C por vez.
 */
#include <wakatta.h>

int eh_primo(int n) {
    int d;
    if (n < 2) return 0;
    for (d = 2; d * d <= n; d++) {
        if (n % d == 0) return 0;
    }
    return 1;
}

int main() {
    int n;
    int total;
    total = 0;
    print("Primos ate 100: ");
    for (n = 1; n <= 100; n++) {
        if (eh_primo(n)) {
            print_int(n);
            print_char(' ');
            total++;
        }
    }
    println("");
    print("Total: ");
    print_int(total);
    println("");
    return 0;
}
