/* Título: 05 — Recursão e a pilha
 * Modo: c
 * Nível: 2
 * Objetivo: cada chamada guarda parâmetros e endereço de retorno na pilha
 * ($0100–$01FF). Pause durante hanoi() e veja a pilha na aba CPU.
 */
#include <wakatta.h>

int movimentos;

int fatorial(int n) {
    if (n <= 1) return 1;
    return n * fatorial(n - 1);
}

void hanoi(char n, char origem, char destino, char aux) {
    if (n == 0) return;
    hanoi(n - 1, origem, aux, destino);
    movimentos++;
    if (n == 3) {                 /* mostra só os movimentos do maior disco */
        print("disco 3: "); print_char(origem); print(" -> "); print_char(destino); println("");
    }
    hanoi(n - 1, aux, destino, origem);
}

int main() {
    char i;
    for (i = 0; i <= 7; i++) {
        print_int(i); print("! = "); print_int(fatorial(i)); println("");
    }
    hanoi(4, 'A', 'C', 'B');
    print("Torre de Hanoi com 4 discos: ");
    print_int(movimentos);
    println(" movimentos");
    return 0;
}
