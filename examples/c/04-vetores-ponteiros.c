/* Título: 04 — Vetores e ponteiros
 * Modo: c
 * Nível: 2
 * Objetivo: um vetor é uma sequência de bytes na memória; um ponteiro guarda
 * um endereço. Ordenamos um vetor (bolha) e percorremos um texto com ponteiro.
 * Na aba Memória, vá a $0300 (RAM) para ver o vetor mudar.
 */
#include <wakatta.h>

int v[8] = {42, -7, 15, 3, 99, 0, 28, 11};

void ordenar(int* a, int n) {
    int i;
    int j;
    int t;
    for (i = 0; i < n - 1; i++)
        for (j = 0; j < n - 1 - i; j++)
            if (a[j] > a[j + 1]) {
                t = a[j];
                a[j] = a[j + 1];
                a[j + 1] = t;
            }
}

int comprimento(char* s) {
    char* p;
    p = s;
    while (*p) p++;
    return p - s;               /* diferença de ponteiros = número de elementos */
}

int main() {
    int i;
    ordenar(v, 8);
    for (i = 0; i < 8; i++) { print_int(v[i]); print_char(' '); }
    println("");
    print("Comprimento de \"arquitetura\": ");
    print_int(comprimento("arquitetura"));
    println("");
    return 0;
}
