/* Título: 13 — struct, enum e switch
 * Modo: c
 * Nível: 2
 * Objetivo: uma struct agrupa os dados de um personagem; um enum dá nome
 * aos estados; um switch escolhe o comportamento de cada estado (máquina
 * de estados, como nos jogos). Na aba Memória, vá a $0300: cada Monstro
 * ocupa 7 bytes seguidos (sizeof), sem bytes de preenchimento.
 */
#include <wakatta.h>

enum Estado { DORMINDO, ANDANDO, ATACANDO, FUGINDO };

struct Ponto { int x; int y; };

typedef struct {
    char estado;            /* deslocamento 0 */
    struct Ponto pos;       /* deslocamentos 1..4 */
    char vida;              /* deslocamento 5 */
    char nome;              /* deslocamento 6: uma letra */
} Monstro;

Monstro bando[3] = {
    { DORMINDO, {10, 0}, 3, 'A' },
    { ANDANDO,  {50, 0}, 2, 'B' },
    { ATACANDO, {90, 0}, 1, 'C' },
};

/* Recebe um PONTEIRO: a função altera o monstro original. */
void atualizar(Monstro *m, int heroi) {
    switch (m->estado) {
        case DORMINDO:
            if (m->pos.x - heroi < 30) m->estado = ANDANDO;   /* acordou */
            break;
        case ANDANDO:
            m->pos.x -= 10;
            if (m->pos.x - heroi < 15) m->estado = ATACANDO;
            break;
        case ATACANDO:
            m->vida--;
            if (m->vida == 0) m->estado = FUGINDO;
            break;
        default:                       /* FUGINDO */
            m->pos.x += 20;
    }
}

char letraDoEstado(char e) {
    switch (e) {
        case DORMINDO: return 'z';
        case ANDANDO:  return '>';
        case ATACANDO: return '!';
        default:       return '<';
    }
}

int main() {
    char turno;
    char i;
    int heroi;
    heroi = 0;
    print("sizeof(Monstro) = "); print_int(sizeof(Monstro)); print_char('\n');
    for (turno = 1; turno <= 4; turno++) {
        heroi += 5;
        print("T"); print_int(turno); print(":");
        for (i = 0; i < 3; i++) {
            atualizar(&bando[i], heroi);
            print_char(' ');
            print_char(bando[i].nome);
            print_char(letraDoEstado(bando[i].estado));
            print_int(bando[i].pos.x);
        }
        print_char('\n');
    }
    return 0;
}
