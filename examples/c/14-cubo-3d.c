/* Título: 14 — Cubo 3D que gira (seno e cosseno)
 * Modo: c
 * Nível: 4
 * Objetivo: girar um cubo nos três eixos e desenhá-lo em perspectiva, numa
 * CPU que só soma, subtrai e desloca números de 8 bits.
 *
 * CONTROLES (clique na tela do console antes de usar o teclado)
 *   seta cima/baixo ............ gira em torno do eixo X (vermelho)
 *   seta esquerda/direita ...... gira em torno do eixo Y (verde)
 *   Shift + esquerda/direita ... gira em torno do eixo Z (azul)
 *   X ou Espaço (botão A) ...... zoom in: aumenta
 *   Z (botão B) ................ zoom out: diminui
 *   Enter (START) .............. liga e desliga o giro automático
 *
 * O CAMINHO DE UM PONTO, do cubo até a tela
 *   1. girar_eixos()    seno e cosseno giram as três direções do cubo
 *   2. achar_cantos()   cada canto é uma soma dessas três direções
 *   3.   (idem)         perspectiva: o que está longe encolhe
 *   4. achar_visiveis() descobre as faces viradas para nós
 *   5. desenhar()       liga os cantos com 12 retas
 *
 * O seno, o cosseno e a multiplicação estão em lib/wakatta_math.c.
 * As contas, passo a passo e com figuras: capítulo 28 (botão Explicação).
 */
#include <wakatta.h>
#include <wakatta_math.h>

#define LADO      FIX_ONE  /* o cubo vai de -1,0 a 1,0 em cada direção */
#define DISTANCIA 512      /* do nosso olho ao centro do cubo: 4,0 (4 * 128) */
#define CENTRO_X  128      /* centro do desenho na tela */
#define CENTRO_Y  112
#define ZOOM_MIN   60
#define ZOOM_MAX  170      /* maior que isto, o desenho perde a corrida e pisca */
#define LINHA_TEXTO 208    /* os textos de baixo começam aqui; o cubo termina antes */
#define PASSO       3      /* giro por atualização: 3/256 de volta, uns 4 graus */

/* ------------------------------------------------------------ o cubo */

/* As três direções do cubo, do centro até o meio de três faces. Coluna k:
 * k = 0 é a direção X do cubo, k = 1 a Y, k = 2 a Z. Com o cubo sem girar:
 *     direção 0 = (1,0; 0; 0)   direção 1 = (0; 1,0; 0)   direção 2 = (0; 0; 1,0)
 * Em ponto fixo, 1,0 é 128.
 * Eixos da tela: x para a direita, y para BAIXO, z para DENTRO da tela. */
int dx[3]; int dy[3]; int dz[3];

char ang_x; char ang_y; char ang_z;    /* ângulos: 0 a 255 = uma volta */
char zoom;

/* Os 8 cantos, já na tela. O NÚMERO do canto diz onde ele fica, um bit por
 * direção (1 = lado positivo, 0 = lado negativo):
 *     canto 5 = 101 em binário = +direção 2, -direção 1, +direção 0        */
char tela_x[8]; char tela_y[8];

/* As 12 arestas. Uma aresta liga dois cantos que diferem em UM só bit:
 * as 4 primeiras seguem a direção 0 (bit 0), depois a 1 e a 2. */
const char PONTA_A[12] = { 0, 2, 4, 6,   0, 1, 4, 5,   0, 1, 2, 3 };
const char PONTA_B[12] = { 1, 3, 5, 7,   2, 3, 6, 7,   4, 5, 6, 7 };

/* As 6 faces: número = direção * 2 + lado (0 negativo, 1 positivo).
 * Toda aresta é o encontro de duas faces. */
const char FACE_A[12] = { 2, 3, 2, 3,   0, 1, 0, 1,   0, 1, 0, 1 };
const char FACE_B[12] = { 4, 4, 5, 5,   4, 4, 5, 5,   2, 2, 3, 3 };
char face_visivel[6];

/* Cores das arestas de cada direção: as da frente vivas, as de trás escuras. */
const char COR_FRENTE[12] = { 0x18, 0x18, 0x18, 0x18,  0x78, 0x78, 0x78, 0x78,  0xA9, 0xA9, 0xA9, 0xA9 };
const char COR_TRAS[12]   = { 0x13, 0x13, 0x13, 0x13,  0x72, 0x72, 0x72, 0x72,  0xB3, 0xB3, 0xB3, 0xB3 };

/* Lista pronta para desenhar: ordem[] começa pela aresta mais alta da tela. */
char ordem[12];
char topo[12];             /* y do ponto mais alto de cada aresta */
char cor[12];

/* ------------------------------------------------------------ 1. rotação */

/* Gira o ponto (*p, *q) em torno da origem. s e c são o seno e o cosseno:
 *
 *     p' = p * cos - q * sen
 *     q' = p * sen + q * cos
 *
 * Girar em 3D é usar esta conta de 2D em duas coordenadas e NÃO MEXER na
 * terceira: a que fica parada é a do eixo do giro. */
void girar(int* p, int* q, int s, int c) {
    int a;
    int b;
    a = *p;                    /* guarda os valores antigos: as duas contas */
    b = *q;                    /* precisam deles */
    *p = fix_mul(a, c) - fix_mul(b, s);
    *q = fix_mul(a, s) + fix_mul(b, c);
}

/* Recomeça do cubo parado e aplica os três giros. Partir sempre do zero evita
 * que os arredondamentos se acumulem e entortem o cubo com o tempo.
 * Bastam 3 direções (e não 8 cantos): 36 multiplicações em vez de 96. */
void girar_eixos(void) {
    int sx; int cx; int sy; int cy; int sz; int cz;
    char k;
    sx = sin8(ang_x); cx = cos8(ang_x);
    sy = sin8(ang_y); cy = cos8(ang_y);
    sz = sin8(ang_z); cz = cos8(ang_z);
    for (k = 0; k < 3; k++) {
        dx[k] = 0; dy[k] = 0; dz[k] = 0;
        if (k == 0) dx[k] = LADO;
        if (k == 1) dy[k] = LADO;
        if (k == 2) dz[k] = LADO;
        girar(&dy[k], &dz[k], sx, cx);        /* em torno de X: x não muda */
        girar(&dz[k], &dx[k], sy, cy);        /* em torno de Y: y não muda */
        girar(&dx[k], &dy[k], sz, cz);        /* em torno de Z: z não muda */
    }
}

/* ------------------------------------------------------------ 2 e 3. cantos e perspectiva */

int metade(int v) { return (v + 1) >> 1; }          /* v / 2, arredondado */

/* canto = +-direção 0  +-direção 1  +-direção 2      (o sinal vem do bit)
 *
 * Perspectiva: por semelhança de triângulos, o tamanho na tela é
 *     tamanho * zoom / distância até o olho       distância = DISTANCIA + z
 * z positivo é mais longe: divisor maior, desenho menor.
 * O fator é calculado uma vez por canto e serve para x e y: uma divisão em
 * vez de duas. Ele é guardado em DOBRO (* 256, e não * 128) para ter mais
 * precisão; metade() desfaz o dobro no fim. A soma de d >> 1 arredonda. */
void achar_cantos(void) {
    char i;
    int x; int y; int z;
    unsigned int d;
    int fator;
    for (i = 0; i < 8; i++) {
        if (i & 1) { x = dx[0];  y = dy[0];  z = dz[0]; }
        else       { x = -dx[0]; y = -dy[0]; z = -dz[0]; }
        if (i & 2) { x += dx[1]; y += dy[1]; z += dz[1]; }
        else       { x -= dx[1]; y -= dy[1]; z -= dz[1]; }
        if (i & 4) { x += dx[2]; y += dy[2]; z += dz[2]; }
        else       { x -= dx[2]; y -= dy[2]; z -= dz[2]; }

        d = DISTANCIA + z;
        fator = (((unsigned int)zoom << 8) + (d >> 1)) / d;
        tela_x[i] = CENTRO_X + metade(fix_mul(x, fator));
        tela_y[i] = CENTRO_Y + metade(fix_mul(y, fator));
    }
}

/* ------------------------------------------------------------ 4. faces e arestas */

/* Uma face aparece quando a sua direção aponta para o nosso olho. No cubo,
 * a conta (produto escalar) se reduz a olhar o z da direção:
 *     visível se  z < -LADO * LADO / DISTANCIA  =  -32
 * (a conta está no capítulo 28). Uma aresta está na frente se pelo menos uma
 * das suas duas faces aparece; senão, fica atrás do cubo. */
void achar_visiveis(void) {
    char k; char e; char j; char t;
    for (k = 0; k < 3; k++) {
        face_visivel[k << 1]       = dz[k] > 32;     /* lado negativo */
        face_visivel[(k << 1) + 1] = dz[k] < -32;    /* lado positivo */
    }
    for (e = 0; e < 12; e++) {
        if (face_visivel[FACE_A[e]] | face_visivel[FACE_B[e]]) cor[e] = COR_FRENTE[e];
        else cor[e] = COR_TRAS[e];
        t = tela_y[PONTA_A[e]];                      /* topo = menor y das pontas */
        j = tela_y[PONTA_B[e]];
        if (j < t) t = j;
        topo[e] = t;
    }
    /* Ordenação por inserção: de cima para baixo. A ordem anterior é mantida e
     * quase sempre já está certa, então o laço de dentro quase não trabalha. */
    for (k = 1; k < 12; k++) {
        e = ordem[k];
        t = topo[e];
        j = k;
        while (j > 0 && topo[ordem[j - 1]] > t) { ordem[j] = ordem[j - 1]; j--; }
        ordem[j] = e;
    }
}

/* ------------------------------------------------------------ 5. desenho */

/* A PPU mostra a tela linha por linha, de cima para baixo, ENQUANTO nós
 * desenhamos. Se ela passar por uma aresta que ainda falta, a aresta pisca.
 * Para isso não acontecer, corremos na frente dela:
 *   - largada: assim que a PPU passa do cubo e chega aos textos de baixo
 *     (esperar_fim_do_cubo), e não só no começo do quadro seguinte;
 *   - apagar tudo custa uma única escrita, feita pelo hardware (BMP_FILL);
 *   - as arestas são traçadas de cima para baixo, na ordem em que a PPU
 *     vai precisar delas. */

/* SPRITE 0: a PPU liga o bit 6 de PPU_STATUS ao desenhar o sprite 0 em cima
 * de um pixel do fundo. Um sprite preto, invisível, fica atrás da primeira
 * letra dos textos de baixo e funciona como uma campainha. Os jogos de 8 bits
 * usavam este truque para separar o placar fixo do cenário que rola. */
void esperar_fim_do_cubo(void) {
    while (!(PPU_STATUS & 0x40)) { }
}

void desenhar(void) {
    char k; char e; char a; char b;
    BMP_FILL = 0;
    for (k = 0; k < 12; k++) {
        e = ordem[k];
        a = PONTA_A[e];
        b = PONTA_B[e];
        draw_line(tela_x[a], tela_y[a], tela_x[b], tela_y[b], cor[e]);
    }
}

/* ------------------------------------------------------------ textos */

void preparar_tela(void) {
    screen_clear(BLACK);
    palette_set(1, LIGHT_GRAY);               /* PAL0: textos */
    palette_set(5, 0x19);                     /* PAL1, PAL2 e PAL3: cores dos eixos */
    palette_set(9, 0x78);
    palette_set(13, 0xA9);
    tilemap_fill(' ', PAL0);
    draw_text(1, 1, "X", PAL1);
    draw_text(8, 1, "Y", PAL2);
    draw_text(15, 1, "Z", PAL3);
    draw_text(22, 1, "ZOOM", PAL0);
    draw_text(1, 26, "SETAS X E Y   SHIFT+SETAS Z", PAL0);
    draw_text(1, 28, "ZOOM: X+  Z-   ENTER: AUTO", PAL0);

    sprites_clear();                          /* sprite 0: a "campainha" */
    sprite_from_text(1, "1111111111111111111111111111111111111111111111111111111111111111");
    palette_set(17, BLACK);
    sprite_set(0, 8, LINHA_TEXTO, 1, BEHIND);
}

/* Mostra os ângulos em graus. draw_number faz divisões (caras), por isso
 * só UM dos quatro números é atualizado de cada vez. */
char vez;
void mostrar_numeros(void) {
    switch (vez) {
        case 0:  draw_number(3, 1, angle_to_degrees(ang_x), 3, PAL0); break;
        case 1:  draw_number(10, 1, angle_to_degrees(ang_y), 3, PAL0); break;
        case 2:  draw_number(17, 1, angle_to_degrees(ang_z), 3, PAL0); break;
        default: draw_number(27, 1, zoom, 3, PAL0);
    }
    vez = (vez + 1) & 3;
}

/* ------------------------------------------------------------ controles */

char automatico;
char start_antes;                             /* START estava apertado na leitura anterior? */

void ler_controles(void) {
    char start;
    start = key_down(BTN_START);
    if (start && !start_antes) automatico = !automatico;
    start_antes = start;

    if (PAD1 & (BTN_UP | BTN_DOWN | BTN_LEFT | BTN_RIGHT)) automatico = FALSE;
    if (automatico) { ang_x += 1; ang_y += 2; ang_z += 1; }

    /* Somar ou subtrair num char dá a volta sozinho: 254 + 3 = 1.
     * O zoom, ao contrário, precisa parar nos limites. */
    if (key_down(BTN_UP))   ang_x += PASSO;
    if (key_down(BTN_DOWN)) ang_x -= PASSO;
    if (key_down(BTN_SELECT)) {
        if (key_down(BTN_RIGHT)) ang_z += PASSO;
        if (key_down(BTN_LEFT))  ang_z -= PASSO;
    } else {
        if (key_down(BTN_RIGHT)) ang_y -= PASSO;
        if (key_down(BTN_LEFT))  ang_y += PASSO;
    }
    if (key_down(BTN_A) && zoom < ZOOM_MAX) zoom += 2;
    if (key_down(BTN_B) && zoom > ZOOM_MIN) zoom -= 2;
}

/* ------------------------------------------------------------ programa */

int main() {
    char k;
    preparar_tela();
    for (k = 0; k < 12; k++) ordem[k] = k;
    ang_x = 20; ang_y = 28; ang_z = 0;
    zoom = 150;
    automatico = TRUE;                        /* demonstração até alguém apertar uma seta */
    girar_eixos();
    achar_cantos();
    achar_visiveis();

    /* Um quadro dura 29 868 ciclos: pouco para fazer tudo. Então três quadros
     * se revezam, cada um com uma tarefa, e o cubo se move 20 vezes por
     * segundo. Enquanto calculamos, a imagem pronta continua na tela. */
    while (1) {
        wait_vblank();                        /* quadro A: controles e rotação */
        ler_controles();
        mostrar_numeros();
        girar_eixos();

        wait_vblank();                        /* quadro B: perspectiva e faces */
        achar_cantos();
        achar_visiveis();

        esperar_fim_do_cubo();                /* quadro C: desenho */
        desenhar();
    }
}
