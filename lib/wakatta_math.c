/* ==========================================================================
 * wakatta_math.c — Implementação da biblioteca matemática do Wakatta C
 * Wakatta8bits — Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
 *
 * Só entra no programa que usa #include <wakatta_math.h>.
 * A explicação completa, com as contas, está em docs/28-cubo-3d.md.
 * ========================================================================== */

/* ======================= seno e cosseno ======================= */

/* UM QUARTO da onda do seno, de 0 a 90 graus, em 65 valores:
 *
 *       SENO[i] = arredonda(128 * seno(i * 90 / 64 graus))
 *
 * As contas foram feitas UMA vez, num computador comum, e o resultado ficou
 * na ROM. Durante o programa não há conta: é só ler a posição i da tabela.
 * Exemplo: i = 32 são 45 graus; seno = 0,7071; 0,7071 * 128 = 90,5 -> 91. */
const char WK_SENO[65] = {
      0,   3,   6,   9,  13,  16,  19,  22,   /* 0,0 a 9,8 graus */
     25,  28,  31,  34,  37,  40,  43,  46,   /* 11,2 a 21,1 graus */
     49,  52,  55,  58,  60,  63,  66,  68,   /* 22,5 a 32,3 graus */
     71,  74,  76,  79,  81,  84,  86,  88,   /* 33,8 a 43,6 graus */
     91,  93,  95,  97,  99, 101, 103, 105,   /* 45,0 a 54,8 graus */
    106, 108, 110, 111, 113, 114, 116, 117,   /* 56,2 a 66,1 graus */
    118, 119, 121, 122, 122, 123, 124, 125,   /* 67,5 a 77,3 graus */
    126, 126, 127, 127, 127, 128, 128, 128,   /* 78,8 a 88,6 graus */
    128                                       /* 90 graus: seno = 1,0 */
};

/* Os outros três quartos da volta são espelhos do primeiro:
 *
 *   ângulo     bit 7  bit 6   o que fazer com a tabela
 *   0-63         0      0     ler para a frente
 *   64-127       0      1     ler de trás para a frente
 *   128-191      1      0     ler para a frente e trocar o sinal
 *   192-255      1      1     ler de trás para a frente e trocar o sinal  */
int sin8(char angle) {
    char i;
    i = angle & 63;                       /* posição dentro do quarto de volta */
    if (angle & 64) i = 64 - i;           /* 2o e 4o quartos: espelha */
    if (angle & 128) return -WK_SENO[i];  /* metade de baixo do círculo: negativo */
    return WK_SENO[i];
}

/* O cosseno é o seno adiantado 90 graus. A soma num char dá a volta sozinha:
 * cos8(230) = sin8(294 - 256) = sin8(38). */
int cos8(char angle) {
    char a;
    a = angle + ANGLE_90;
    return sin8(a);
}

/* ======================= multiplicação em ponto fixo ======================= */

int wk_fix;                /* resultado montado em Assembly */

/* Devolve a * b / 128. A divisão por 128 é a "vírgula" voltando ao lugar:
 *     0,5 * 0,5  ->  64 * 64 = 4096  ->  4096 / 128 = 32  ->  0,25
 *
 * O operador * do C faz 16 voltas (números de 16 bits). Aqui os módulos cabem
 * em 8 bits, então bastam 8 voltas: é a conta armada, em binário.
 * Na pilha: a em 3,S/4,S e b em 5,S/6,S.                                     */
int fix_mul(int a, int b) {
    asm("LDA 4,S\nEOR 6,S\nSTA __t3\n"                 /* bit 7 = sinal do resultado */
        "LDA 4,S\nBMI @an\nLDA 3,S\nBRA @ap\n"         /* __t0 = módulo de a */
        "@an: LDA #0\nSUB 3,S\n@ap: STA __t0\n"
        "LDA 6,S\nBMI @bn\nLDA 5,S\nBRA @bp\n"         /* __t1 = módulo de b */
        "@bn: LDA #0\nSUB 5,S\n@bp: STA __t1\n"
        /* multiplica: para cada bit 1 de a, soma b; depois anda uma casa */
        "LDA #0\nLDX #8\nLSR __t0\n"
        "@m1: BCC @m2\nADD __t1\n@m2: ROR A\nROR __t0\nDEX\nBNE @m1\n"
        "STA __t1\n"                                     /* produto em __t1:__t0 */
        /* soma 64 (meio) para arredondar e divide por 128: dobra e fica com o byte alto */
        "LDA __t0\nADD #64\nSTA __t0\nLDA __t1\nADC #0\nASL __t0\nROL A\n"
        "STA _wk_fix\nLDA #0\nROL A\nSTA _wk_fix+1\n"
        /* sinais diferentes: resultado negativo */
        "LDA __t3\nBPL @fim\n"
        "LDA #0\nSUB _wk_fix\nSTA _wk_fix\nLDA #0\nSBC _wk_fix+1\nSTA _wk_fix+1\n@fim:");
    return wk_fix;
}

/* graus = angulo * 360 / 256 = angulo * 45 / 32 (cabe em 16 bits) */
int angle_to_degrees(char angle) {
    return (angle * 45) >> 5;
}
