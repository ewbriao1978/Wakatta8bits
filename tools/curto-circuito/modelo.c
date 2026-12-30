/* Título: CURTO-CIRCUITO (3D em primeira pessoa, 64 fases)
 * Modo: jogos
 * Nível: 5
 * Um computador gigante entrou em pane. Você é o técnico de plantão: entre
 * nele, setor por setor, elimine as falhas e religue o núcleo.
 * 8 mundos x 8 setores, com chaves, portas, passagens secretas e chefes.
 *
 * CONTROLES (clique na tela antes de usar o teclado)
 *   setas cima/baixo ........ anda          setas esquerda/direita ... gira
 *   Shift + esquerda/direita  anda de lado  X ou Espaço (A) .......... atira
 *   Z (B) ................... troca de arma Enter (START) ............ mapa
 *   Portas e saída: basta encostar. Paredes também escondem segredos...
 *
 * COMO O 3D FUNCIONA (capítulo 29 explica passo a passo)
 *   1. varrer()    lança um raio por coluna e acha a distância da parede
 *   2. compor()    monta cada coluna com tiles prontos, na página escondida
 *   3. atores()    põe inimigos e itens por cima, no tamanho da distância
 *   4. virar()     troca a página visível no VBlank: nada pisca
 *
 * ARQUIVO GERADO por tools/curto-circuito/montar.mjs (modelo.c + arte + fases).
 * Nome, personagens, arte, fases e música originais.
 * Wakatta8bits — Prof. Dr. Eduardo Wenzel Brião.
 */
#pragma otimizar
#include <wakatta.h>
#include <wakatta_math.h>

/* ------------------------------------------------------------ dados gerados */
/*@DADOS@*/

/* ------------------------------------------------------------ constantes */
#define FASES       64
#define NOVO        176     /* tiles 176..234: cópia da fonte (as paredes usam 0..168) */
#define HORIZONTE   144     /* linha da tela na altura dos olhos */
#define RAIO         72     /* metade do corpo do jogador: 72/256 de célula */
#define MAX_OBJ      40
#define MAX_TIRO      6
#define COLUNAS_E ((char*)0x3000)   /* colunas prontas para o lado esquerdo do tile (x 13) */
#define COLUNAS_D ((char*)0x4800)   /* idem, lado direito */

/* tipos de célula do mapa */
#define LIVRE 0
#define PAREDE 1
#define PAINEL 2
#define SEGREDO 3
#define PORTA 4
#define PORTA_A 5
#define PORTA_B 6
#define SAIDA 7

/* tipos de objeto: 1 a 3 são os inimigos da fase; o resto são itens */
#define O_KIT 4
#define O_PILHA 5
#define O_ESPECIAL 6
#define O_CHAVE_A 7
#define O_CHAVE_B 8

/* estados de um inimigo */
#define DORME 0
#define CACA 1
#define PREPARA 2

/* classe (página de colunas prontas) por tipo de célula e lado, e paleta por tipo */
const char CELULA[6] = { PORTA, PORTA_A, PORTA_B, SAIDA, SEGREDO, PAINEL };   /* objetos 9 a 14 */
const char BIT_X[8] = { 128, 64, 32, 16, 8, 4, 2, 1 };
const char CLASSE[16] = { 0x36,0x36, 0x33,0x36, 0x39,0x3C, 0x33,0x36, 0x3F,0x3F, 0x42,0x42, 0x30,0x30, 0x42,0x42 };
const char PALETA[8]  = { 0, 0, 1, 0, 2, 3, 3, 2 };
/* cor principal, cor da faixa, começo e fim da faixa (em 1/16 da meia altura) */
const char ESPEC[32] = { 3,3,0,0,  1,3,9,11,  2,3,9,11,  1,2,3,8,  2,3,3,8,  1,3,12,16,  2,1,5,9,  1,1,0,0 };

/* ------------------------------------------------------------ variáveis do motor */
char mapa[256];            /* o andar: um tipo de célula por posição (y*16 + x) */
char visto[256];           /* células que algum raio já tocou */
char atrib[64];            /* paleta já gravada em cada coluna das duas páginas */
char folga0; char alt[66];   char folga1; char plano[66];
char folga2; char alvo[66];  char folga3; char tipo[66];
char PTL[256]; char PTH[256];
char DLO[152]; char DHI[152];   /* 131072 / n: tempo de um raio para cruzar uma célula */
char REC[256];                  /* 13568 / n: distância vira altura */
char QLO[511]; char QHI[511];   /* n*n/4: multiplicar vira subtrair (capítulo 29) */
int px; int py;            /* posição do jogador: 256 = uma célula */
char ang;                  /* 0..255 = uma volta; 0 = leste, 64 = sul */
char celula; char pagina;
int cs; int sn; int rx0; int ry0; int sx0; int sy0;

/* ------------------------------------------------------------ variáveis do jogo */
char fase; char vida; char escudo; char energia; char arma; char armas; char chaves;
char recarga; char nobj; char vivos; char chefe; char fim_fase; char dor;
char ox[MAX_OBJ]; char oy[MAX_OBJ];          /* parte fracionária */
char ocx[MAX_OBJ]; char ocy[MAX_OBJ];        /* célula */
char ot[MAX_OBJ]; char ovida[MAX_OBJ]; char oest[MAX_OBJ]; char ocont[MAX_OBJ];
int  otela[MAX_OBJ]; char oalt[MAX_OBJ];     /* posição e tamanho na última imagem */
int  vaix[4]; int vaiy[4];
int  tx[MAX_TIRO]; int ty[MAX_TIRO]; int tvx[MAX_TIRO]; int tvy[MAX_TIRO]; char tvida[MAX_TIRO]; char tdano[MAX_TIRO];
char fx[4]; char fy[4]; char fvida[4];       /* faíscas de explosão, em pixels */
char ordem[MAX_OBJ]; char nordem; char dobro_h[MAX_OBJ];
char quadro_antes; char passou; char apertou; char segura;
char vez; char msg_tempo; char hud_suja; char clarao; char passo_som;
unsigned int pontos; unsigned int abatidos;
char trio[3];

/* ============================================================ MOTOR 3D */

/* Um raio: anda no mapa de linha em linha da grade (DDA) até bater. Entrada:
 * $20/$21 e $22/$23 = componentes do raio, $34 = coluna. A altura da parede é
 * |raio| * K / distância até o PLANO da parede, então não há olho de peixe. */
void lancar(void) {
/*@LANCAR@*/
}

/* 64 colunas. Só as pares são sempre lançadas: numa mesma parede a altura varia
 * em linha reta, e a coluna do meio é a média exata das vizinhas. */
void varrer(void) {
/*@VARRER@*/
}

/* Cada tile junta duas colunas de 4 pixels: tile = 13 * esquerda + direita. As
 * colunas prontas estão na RAM; a metade de baixo é a de cima espelhada. */
void compor(void) {
    folga2 = alvo[0];
/*@COMPOR@*/
}

/* v * s / 128, com v de 16 bits e s de 0 a 255 com sinal à parte */
int wk_esc;
int escala(int v, int s) {
/*@ESCALA@*/
    return wk_esc;
}

/* o raio da coluna 0: 31 passos e meio antes do centro. d vai até 128, e 128 << 8
 * não caberia em 16 bits: por isso << 7 */
int primeiro_raio(int d, int p) { return (d << 7) - (p << 5) + (p >> 1); }

/* Direção do olhar (cs, sn) e o quanto o raio muda de uma coluna para a outra.
 * 77/32 é a abertura da vista: tangente 0,6 para cada lado (62 graus). */
void preparar_raios(void) {
    cs = cos8(ang); sn = sin8(ang);
    sx0 = escala(sn << 1, -154);
    sy0 = escala(cs << 1, 154);
    rx0 = primeiro_raio(cs, sx0);
    ry0 = primeiro_raio(sn, sy0);
    celula = ((py >> 8) << 4) | (px >> 8);
    asm("LDA _rx0\nSTA $20\nSTA $44\nLDA _rx0+1\nSTA $21\nSTA $45\n"
        "LDA _ry0\nSTA $22\nSTA $46\nLDA _ry0+1\nSTA $23\nSTA $47\n"
        "LDA _sx0\nSTA $24\nASL A\nSTA $40\nLDA _sx0+1\nSTA $25\nROL A\nSTA $41\n"
        "LDA _sy0\nSTA $26\nASL A\nSTA $42\nLDA _sy0+1\nSTA $27\nROL A\nSTA $43");
}

/* ------------------------------------------------------------ preparação (uma vez) */

char me[8]; char md[8];
void meio_tile(char codigo, char* l) {
    char i; char h; char c;
    h = 0; c = 0;
    if (codigo) { codigo--; h = ((codigo & 3) + 1) << 1; c = (codigo >> 2) + 1; }
    for (i = 0; i < 8; i++) { l[i] = 0; if (i + h >= 8) l[i] = c; }
}

/* As contas caras são feitas UMA vez, ao ligar, e guardadas na RAM.
 * n*n/4 sem multiplicar: de um n para o seguinte, soma-se (n + 1) / 2. */
void gerar_tabelas(void) {
    int n; unsigned int q; char c;
    q = 0;
    for (n = 0; n < 511; n++) { QLO[n] = q; QHI[n] = q >> 8; q += (n + 1) >> 1; }
    c = 0;
    do {
        n = c; if (c < 64) n = 64;
        REC[c] = 13568 / n;
        if (c < 152) {
            if (c < 4) q = 40000;
            else q = (65535 / (unsigned int)c) << 1;
            DLO[c] = q; DHI[c] = q >> 8;
        }
        c++;
    } while (c);
}

/* 169 tiles: 13 metades esquerdas x 13 direitas (vazio, ou 3 cores x 4 alturas) */
void gerar_tiles(void) {
    char a; char b; char i; char v; char bit; int o; int k;
    for (o = 0; o < 59; o++) for (i = 0; i < 16; i++) {      /* fonte -> 176 em diante */
        k = (o << 4) + i;
        v = vram_read(512 + k);
        vram_write(NOVO * 16 + k, v);
    }
    VRAM_ADDR_HI = 0; VRAM_ADDR_LO = 0;
    for (a = 0; a < 13; a++) {
        meio_tile(a, me);
        for (b = 0; b < 13; b++) {
            meio_tile(b, md);
            for (bit = 1; bit < 3; bit++) for (i = 0; i < 8; i++) {
                v = 0;
                if (me[i] & bit) v = 0xF0;
                if (md[i] & bit) v |= 0x0F;
                VRAM_DATA = v;
            }
        }
    }
}

/* 8 classes x 64 alturas x 12 tiles: toda coluna possível, já montada na RAM */
void gerar_colunas(void) {
    char c; char i; char l; char cor; char v; char k; int h; int t; int f1; int f2; int b; char* p; char* q;
    p = COLUNAS_E; q = COLUNAS_D;
    for (c = 0; c < 8; c++) {
        k = c << 2;
        for (i = 0; i < 64; i++) {
            h = i;
            if (i > 48) h = 48 + ((i - 48) << 2);
            f1 = 46 - ((h * (16 - ESPEC[k + 2])) >> 4);
            f2 = 46 - ((h * (16 - ESPEC[k + 3])) >> 4);
            t = 48 - h;
            for (b = 0; b < 48; b += 4) {
                cor = ESPEC[k];
                if (b >= f1 && b < f2) cor = ESPEC[k + 1];
                if (h < 7 && cor < 3) cor++;                 /* longe: mais escuro */
                v = 0;
                if (t <= b) v = cor << 2;
                else if (t < b + 4) v = (cor << 2) - (t - b);
                *q = v; *p = v * 13;
                p++; q++;
            }
        }
    }
    for (h = 0; h < 256; h++) {
        i = h;
        if (h > 108) i = 63;
        else if (h > 48) i = 48 + ((h - 48) >> 2);
        t = i * 12;
        PTL[h] = t; PTH[h] = t >> 8;
    }
}

/* ============================================================ tempo e tela */

/* Uma imagem leva uns 3 quadros. Esta função é chamada entre as etapas para não
 * perder toques nos botões nem atrasar a música. */
void vigiar(void) {
    char agora;
    apertou |= PAD1 & ~segura;
    segura = PAD1;
    agora = FRAME_LO;
    while (quadro_antes != agora) { quadro_antes++; passou++; music_update(); }
}

void letra(char col, char lin, char c, char pal) {
    int a;
    a = (lin << 6) + col;
    vram_write(0x3000 + a, pal);
    vram_write(0x2000 + a, c + (NOVO - 32));
}
void texto(char col, char lin, char* s, char pal) {
    while (*s) { letra(col, lin, *s, pal); col++; s++; }
}
void numero(char col, char lin, unsigned int v, char n) {
    while (n) { n--; letra(col + n, lin, '0' + v % 10, 3); v = v / 10; }
}
char tamanho(char* s) { char n; n = 0; while (s[n]) n++; return n; }
void centro(char lin, char* s) { texto((32 - tamanho(s)) >> 1, lin, s, 3); }

void esperar(char n) { while (n) { n--; vigiar(); asm("WAI"); OAM_DMA = 2; } vigiar(); }

/* apaga as duas páginas e volta para a primeira, com a camada de fundo desligada */
void tela_limpa(void) {
    int i;
    sprites_clear();
    asm("WAI");
    OAM_DMA = 2; PPU_MASK = 0; SCROLL_XH = 0; SPLIT_Y = 0;
    VRAM_INC = 1;
    VRAM_ADDR_HI = 0x20; VRAM_ADDR_LO = 0;
    for (i = 0; i < 1920; i++) VRAM_DATA = 0;
    VRAM_ADDR_HI = 0x30; VRAM_ADDR_LO = 0;
    for (i = 0; i < 1920; i++) VRAM_DATA = 3;
    for (i = 0; i < 64; i++) atrib[i] = 255;
    pagina = 32;
    palette_set(0, BLACK); palette_set(13, WHITE); palette_set(14, 0x49); palette_set(15, 0xE8);
    PPU_MASK = MODE_TILES | MODE_SPRITES;
}

char esperar_botao(char quais) {
    apertou = 0;
    while (!(apertou & quais)) esperar(1);
    return apertou;
}

/* ============================================================ som */
void som(char canal, int f, char vol, char dur, char queda) {
    sound_sweep(canal, queda);
    sound_play(canal, f, vol, dur);
}

/* abre uma das 4 músicas (32 notas) no formato da biblioteca: frequência, duração */
int partitura[66];
void tocar_musica(char n) {
    char i; char k; char* m;
    m = MUSICA + (n << 5);
    k = 0;
    for (i = 0; i < 32; i++) { partitura[k] = NOTA[m[i]]; partitura[k + 1] = RITMO[n]; k += 2; }
    music_play(partitura, 1);
}

/* ============================================================ carga da fase */

/* Desenhos compactados: uma máscara diz quais dos próximos 8 bytes não são zero */
char desenho[512];                           /* o desenho aberto, no formato dos tiles */
void abrir(char* d, char blocos) {
    char m; char b; char* q;
    q = desenho;
    while (blocos) {
        blocos--;
        m = *d; d++;
        for (b = 0; b < 8; b++) {
            *q = 0;
            if (m & 0x80) { *q = *d; d++; }
            q++;
            m = m << 1;
        }
    }
}
void apontar_tile(char t) { VRAM_INC = 1; VRAM_ADDR_HI = 0x10 + (t >> 4); VRAM_ADDR_LO = t << 4; }
void carregar_tiles(char primeiro, char* d, char blocos) {
    int i; int n;
    abrir(d, blocos);
    apontar_tile(primeiro);
    n = blocos << 3;
    for (i = 0; i < n; i++) VRAM_DATA = desenho[i];
}

/* Encolhe o desenho aberto (64 x 64) para `tam` pixels, centrado numa caixa. Para
 * cada pixel de destino, busca o pixel de origem mais próximo: passo = 64 / tam. */
char plano1[8];
void encolher(char tam, char caixa) {
    char c; char l; char x; char y; char b0; char b1; char topo; int passo; int ox0; int sx; int sy; char* p; char bit;
    passo = 16384 / tam;
    topo = (caixa - tam) >> 1;
    ox0 = passo >> 1;
    for (c = 0; c < caixa; c += 16) {                     /* cada coluna de 8 vale 16 dos dois lados */
        sy = passo >> 1;
        for (l = 0; l < caixa; l++) {
            y = l & 7;
            b0 = 0; b1 = 0;
            if (l >= topo && sy < 16384) {
                sx = ox0;
                for (x = 0; x < 8; x++) {
                    b0 = b0 << 1; b1 = b1 << 1;
                    if (sx < 8192) {
                        p = desenho + (((sx >> 11) << 7) | ((sy >> 11) << 4) | ((sy >> 8) & 7));
                        bit = BIT_X[(sx >> 8) & 7];
                        if (p[0] & bit) b0++;
                        if (p[8] & bit) b1++;
                    }
                    sx += passo;
                }
                sy += passo;
            }
            VRAM_DATA = b0;
            plano1[y] = b1;
            if (y == 7) for (x = 0; x < 8; x++) VRAM_DATA = plano1[x];
        }
        ox0 += passo << 3;
    }
}

void mostrar_arma(void) { carregar_tiles(204, D_ARMA[arma], 16); }

void fundo_da_fase(char m) {
    char i; char n; char c; char b;
    b = TEMA[(m << 3) + 6];
    c = TEMA[(m << 3) + 7];
    for (i = 48; i < 240; i++) {                 /* teto e chão somem no escuro ao longe */
        BMP_X = 0; BMP_Y = i;
        if (i < 144) n = b + 4 - ((i - 48) / 20);
        else n = c + ((i - 144) / 20);
        asm("LDA 2,S\nLDX #0\n@l: STA BMP_COLOR\nSTA BMP_COLOR\nDEX\nBNE @l");
        n = n;
    }
}

void iniciar_fase(void) {
    char* d; char m; char i; char b; char t; char p; int j; unsigned int v;
    m = fase >> 3;
    d = FASE;
    for (i = 0; i < fase; i++) { d += 30; while (*d) d += 2; d++; }     /* pula as anteriores */
    for (j = 0; j < 256; j++) { mapa[j] = PAREDE; visto[j] = 0; }
    p = d[0]; ang = d[1]; d += 2;
    px = ((p & 15) << 8) + 128; py = ((p >> 4) << 8) + 128;
    i = 16;
    for (b = 0; b < 28; b++) {
        t = *d; d++;
        for (j = 0; j < 8; j++) { if (!(t & 0x80)) mapa[i] = LIVRE; t = t << 1; i++; }
    }
    nobj = 0; vivos = 0; chefe = 255; chaves = 0;
    chefe = (fase & 7) == 7 ? 0 : 255;
    for (i = 0; i < 3; i++) trio[i] = TRIO[m * 3 + i];
    if (chefe == 0) { trio[1] = trio[0]; trio[2] = TRIO[m * 3 + 1]; trio[0] = 6 + (m & 1); }
    while (*d) {
        p = d[0]; t = d[1]; d += 2;
        if (t >= 9) {
            mapa[p] = CELULA[t - 9];
        } else {
            i = nobj; nobj++;
            ocx[i] = p & 15; ocy[i] = p >> 4; ox[i] = 128; oy[i] = 128;
            ot[i] = t; oest[i] = DORME; ocont[i] = 30 + (i << 3); oalt[i] = 0;
            ovida[i] = 1;
            if (t < 4) {
                ovida[i] = VIDA[trio[t - 1]] + (m >> 1);
                if (trio[t - 1] > 5) ovida[i] = 34 + (m << 2);
                vivos++;
            }
        }
    }
    for (i = 0; i < MAX_TIRO; i++) tvida[i] = 0;
    for (i = 0; i < 4; i++) { fvida[i] = 0; vaix[i] = 0; vaiy[i] = 0; }
    fim_fase = 0; dor = 0; recarga = 0; clarao = 0; msg_tempo = 0;
    /* desenhos e cores deste mundo; o texto do setor continua na tela enquanto isso */
    for (i = 0; i < 3; i++) {
        carregar_tiles(i * 68, D_INIMIGO[trio[i]], 64);     /* 64 pixels: como veio */
        encolher(48, 48); encolher(32, 32); encolher(24, 32); encolher(16, 16); encolher(10, 16);
        for (b = 1; b < 4; b++) palette_set(20 + (i << 2) + b, COR_INIMIGO[trio[i] * 3 + b - 1]);
    }
    carregar_tiles(212, D_TIRO, 4); carregar_tiles(214, D_MIRA, 4);
    carregar_tiles(216, D_KIT, 20); carregar_tiles(226, D_PILHA, 20);
    carregar_tiles(236, D_CARTAO, 20);
    if (fase == 2 || fase == 12) carregar_tiles(246, D_PECA, 20);
    else carregar_tiles(246, D_ESCUDO, 20);
    mostrar_arma();
    for (b = 0; b < 3; b++) { palette_set(b + 1, TEMA[(m << 3) + b]); palette_set(b + 5, TEMA[(m << 3) + 3 + b]); }
    palette_set(9, 0x09); palette_set(10, 0x77); palette_set(11, 0x03);
    palette_set(17, WHITE); palette_set(18, 0x27); palette_set(19, 0x04);
    fundo_da_fase(m);
}

/* ============================================================ painel (HUD) */

void mensagem(char* s) {
    char i;
    for (i = 0; i < 30; i++) letra(1 + i, 5, ' ', 3);
    centro(5, s);
    msg_tempo = 90;
}
void moldura_hud(void) {
    texto(1, 1, "VIDA     ESCUDO     ENERGIA", 3);
    texto(1, 3, "SETOR    ARMA", 3);
    numero(7, 3, fase + 1, 2);
    hud_suja = 1;
}
void hud(void) {
    if (msg_tempo) {
        if (msg_tempo > passou) msg_tempo -= passou;
        else { msg_tempo = 0; for (vez = 1; vez < 31; vez++) letra(vez, 5, ' ', 3); }
    }
    if (!hud_suja) return;
    hud_suja = 0;
    numero(6, 1, vida, 3); numero(17, 1, escudo, 3); numero(29, 1, energia, 2);
    texto(15, 3, NOME_ARMA[arma], 3);
    letra(27, 3, (chaves & 1) ? '*' : '-', 3);
    letra(29, 3, (chaves & 2) ? '*' : '-', 3);
    if (chaves & 1) vram_write(0x2000 + (3 << 6) + 27, 56 * 2);     /* bloco cheio, cor 2 */
    if (chaves & 2) vram_write(0x2000 + (3 << 6) + 29, 56 * 3);     /* bloco cheio, cor 3 */
}

/* ============================================================ jogador */

void ferir(char d) {
    char a;
    dor = 8;
    if (escudo) { a = d >> 1; if (a > escudo) a = escudo; escudo -= a; d -= a; }
    if (d >= vida) vida = 0;
    else vida -= d;
    hud_suja = 1;
    som(CH_NOISE, 300, 12, 10, 0);
}

/* encostou numa célula sólida: abre porta, acha segredo, usa a saída */
void tocar(char c) {
    char t;
    t = mapa[c];
    if (t < SEGREDO) return;
    if (t == PORTA_A && !(chaves & 1)) { if (!msg_tempo) { mensagem("FALTA O CARTAO AMARELO"); som(CH_PULSE1, 110, 9, 8, 0); } return; }
    if (t == PORTA_B && !(chaves & 2)) { if (!msg_tempo) { mensagem("FALTA O CARTAO ROSA"); som(CH_PULSE1, 110, 9, 8, 0); } return; }
    if (t == SAIDA) {
        if (chefe != 255) { if (!msg_tempo) mensagem("DESLIGUE O CHEFE PRIMEIRO"); return; }
        fim_fase = 1;
        return;
    }
    mapa[c] = LIVRE;
    if (t == SEGREDO) { mensagem("PASSAGEM SECRETA!"); pontos += 50; som(CH_PULSE1, 660, 10, 24, 8); }
    else som(CH_PULSE1, 150, 10, 16, 6);
}

/* um canto do corpo está em célula livre? Só o jogador "toca" nas portas */
char canto(int x, int y, char toca) {
    char c;
    c = ((y >> 8) << 4) | (x >> 8);
    if (!mapa[c]) return 1;
    if (toca) tocar(c);
    return 0;
}
char cabe(int x, int y, char toca) {
    char r;
    r = canto(x - RAIO, y - RAIO, toca);
    if (r) r = canto(x + RAIO, y - RAIO, toca);
    if (r) r = canto(x - RAIO, y + RAIO, toca);
    if (r) r = canto(x + RAIO, y + RAIO, toca);
    return r;
}

/* anda separado em x e em y: quem encosta numa parede desliza por ela */
void andar(int f, int l) {
    int dx; int dy;
    dx = escala(f, cs) - escala(l, sn);
    dy = escala(f, sn) + escala(l, cs);
    if (dx && cabe(px + dx, py, 1)) px += dx;
    if (dy && cabe(px, py + dy, 1)) py += dy;
}

void explodir(char x, char y) {
    char i;
    for (i = 0; i < 4; i++) { fx[i] = x; fy[i] = y; fvida[i] = 12; }
}

void acertar(char i, char d) {
    char t;
    t = ot[i];
    if (oest[i] == DORME) oest[i] = CACA;
    if (ovida[i] > d) { ovida[i] -= d; ocont[i] |= 0x80; som(CH_NOISE, 1800, 9, 4, 0); return; }
    ot[i] = 0; vivos--; abatidos++;
    pontos += PONTOS[trio[t - 1]];
    explodir(otela[i], HORIZONTE);
    som(CH_NOISE, 500, 15, 24, 0);
    if (i == chefe) { chefe = 255; mensagem("CHEFE DESLIGADO! VA A SAIDA"); som(CH_PULSE1, 880, 12, 50, 250); }
}

/* O tiro é instantâneo: acerta quem está na mira e não atrás de uma parede */
void atirar(void) {
    char i; char melhor; char h; char larg; int dist;
    if (GASTO[arma] > energia) { arma = 0; mostrar_arma(); hud_suja = 1; mensagem("SEM ENERGIA: PULSADOR"); recarga = 20; return; }
    energia -= GASTO[arma]; if (GASTO[arma]) hud_suja = 1;
    recarga = ESPERA[arma]; clarao = 5;
    if (arma == 0) som(CH_PULSE1, 900, 9, 8, 200);
    if (arma == 1) som(CH_NOISE, 900, 14, 14, 0);
    if (arma == 2) som(CH_PULSE1, 1500, 9, 6, 160);
    melhor = 255; h = 0;
    for (i = 0; i < nobj; i++) {
        if (ot[i] == 0 || ot[i] > 3 || oalt[i] == 0) continue;
        dist = otela[i] - 128;
        if (dist < 0) dist = 0 - dist;
        larg = (oalt[i] >> 1) + (oalt[i] >> 2) + 3;
        if (arma == 1) larg += 20;
        if (dist > larg) continue;
        if (arma == 0) { if (oalt[i] > h) { h = oalt[i]; melhor = i; } }
        else if (arma == 1) { if (oalt[i] > 26) acertar(i, 7); else if (oalt[i] > 12) acertar(i, 4); else acertar(i, 2); }
        else acertar(i, 3);
    }
    if (melhor != 255) acertar(melhor, 2);
}

void trocar_arma(void) {
    do { arma++; if (arma > 2) arma = 0; } while (!(armas & (1 << arma)));
    mostrar_arma();
    hud_suja = 1;
    som(CH_PULSE1, 330, 7, 5, 0);
}

char giro;                                   /* há quantas imagens o jogador está girando */
void controles(void) {
    char f; char p; char g;
    p = segura | apertou;
    f = passou; if (f > 6) f = 6;
    if (recarga > f) recarga -= f; else recarga = 0;
    if (clarao > f) clarao -= f; else clarao = 0;
    if (p & BTN_SELECT) {
        if (p & BTN_LEFT) andar(0, 0 - f * 10);
        if (p & BTN_RIGHT) andar(0, f * 10);
    } else {
        /* um toque gira pouco, para mirar; segurando, gira rápido */
        g = f >> 1;
        if (giro > 3) g += f;
        if (p & BTN_LEFT) ang -= g;
        if (p & BTN_RIGHT) ang += g;
    }
    if (p & (BTN_LEFT | BTN_RIGHT)) giro++;
    else giro = 0;
    if (giro > 9) giro = 9;
    if (p & BTN_UP) andar(f * 13, 0);
    if (p & BTN_DOWN) andar(0 - f * 10, 0);
    if (apertou & BTN_B) trocar_arma();
    if ((p & BTN_A) && !recarga) atirar();
}

void pegar(char i) {
    char t;
    t = ot[i];
    if (t == O_KIT) { if (vida >= 100) return; vida += 25; if (vida > 100) vida = 100; mensagem("KIT DE REPARO"); }
    if (t == O_PILHA) { if (energia >= 99) return; energia += 20; if (energia > 99) energia = 99; mensagem("CELULA DE ENERGIA"); }
    if (t == O_ESPECIAL) {
        if (fase == 2) { armas |= 2; arma = 1; mostrar_arma(); mensagem("NOVA ARMA: DISPERSOR"); }
        else if (fase == 12) { armas |= 4; arma = 2; mostrar_arma(); mensagem("NOVA ARMA: LASER"); }
        else { if (escudo >= 100) return; escudo += 50; if (escudo > 100) escudo = 100; mensagem("ESCUDO"); }
    }
    if (t == O_CHAVE_A) { chaves |= 1; mensagem("CARTAO AMARELO"); }
    if (t == O_CHAVE_B) { chaves |= 2; mensagem("CARTAO ROSA"); }
    ot[i] = 0; pontos += 5; hud_suja = 1;
    som(CH_PULSE1, 520, 10, 14, 12);
}

/* ============================================================ inimigos */

int ax; int ay; int dx; int dy;              /* o objeto em exame e a distância até ele */
void localizar(char i) {
    ax = (ocx[i] << 8) | ox[i]; ay = (ocy[i] << 8) | oy[i];
    dx = ax - px; dy = ay - py;
}

/* há parede entre o objeto e o jogador? Anda 16 passinhos pela linha */
char enxerga(void) {
    char k; int x; int y; int pxx; int pyy;
    x = px; y = py; pxx = dx >> 4; pyy = dy >> 4;
    for (k = 0; k < 15; k++) { x += pxx; y += pyy; if (mapa[((y >> 8) << 4) | (x >> 8)]) return 0; }
    return 1;
}

void disparar(char dano, int desvio) {
    char k; int vx; int vy;
    vx = 0 - dx; vy = 0 - dy;
    /* encolhe até o maior lado ficar perto de 1/8 de célula por quadro */
    while (vx > 36 || vx < -36 || vy > 36 || vy < -36) { vx = vx >> 1; vy = vy >> 1; }
    for (k = 0; k < MAX_TIRO; k++) if (!tvida[k]) {
        tx[k] = ax; ty[k] = ay; tvida[k] = 90; tdano[k] = dano;
        tvx[k] = vx - ((vy * desvio) >> 2); tvy[k] = vy + ((vx * desvio) >> 2);
        return;
    }
}

int modulo(int v) { if (v < 0) return 0 - v; return v; }

/* Cada imagem, UM inimigo pensa (procura o jogador, decide atacar); todos andam. */
char pensa;
void inimigos(void) {
    char i; char t; char f; char q; int d; int v; int x; int y;
    f = passou; if (f > 6) f = 6;
    pensa++; if (pensa >= nobj) pensa = 0;
    for (i = 0; i < nobj; i++) {
        t = ot[i];
        if (!t) continue;
        localizar(i);
        d = modulo(dx); v = modulo(dy);
        if (d > v) d = d + (v >> 1); else d = v + (d >> 1);       /* distância aproximada */
        if (t > 3) { if (d < 130) pegar(i); continue; }
        q = trio[t - 1];
        if (oest[i] == DORME) { if (i == pensa && d < 2300 && enxerga()) { oest[i] = CACA; som(CH_PULSE1, 200 + (q << 5), 8, 12, 4); } continue; }
        if (ocont[i] & 0x80) { ocont[i] &= 0x7F; continue; }      /* levou tiro: trava um instante */
        if (ocont[i] > f) ocont[i] -= f; else ocont[i] = 0;
        if (oest[i] == PREPARA) {
            if (ocont[i]) continue;
            oest[i] = CACA; ocont[i] = PAUSA[q];
            if (ATAQUE[q] == 0) { if (d < 460) ferir(DANO[q]); }
            else if (enxerga()) {
                disparar(DANO[q], 0);
                if (ATAQUE[q] == 2) { disparar(DANO[q], 1); disparar(DANO[q], -1); }
                som(CH_PULSE1, 420, 8, 10, 240);
            }
            continue;
        }
        if (!ocont[i] && i == pensa) {
            if (ATAQUE[q] ? (d < 2000 && enxerga()) : d < 440) { oest[i] = PREPARA; ocont[i] = 22; continue; }
            ocont[i] = 6;
        }
        if (d < 400) continue;                                   /* não gruda no jogador */
        v = VELOC[q] * f;
        x = ax; y = ay;
        if (dx > 30) x -= v; else if (dx < -30) x += v;
        if (dy > 30) y -= v; else if (dy < -30) y += v;
        if (cabe(x, ay, 0)) ax = x;
        if (cabe(ax, y, 0)) ay = y;
        ox[i] = ax; ocx[i] = ax >> 8; oy[i] = ay; ocy[i] = ay >> 8;
    }
}

void projeteis(void) {
    char k; char f;
    f = passou; if (f > 6) f = 6;
    for (k = 0; k < MAX_TIRO; k++) if (tvida[k]) {
        if (tvida[k] > f) tvida[k] -= f; else { tvida[k] = 0; continue; }
        tx[k] += tvx[k] * f; ty[k] += tvy[k] * f;
        if (mapa[((ty[k] >> 8) << 4) | (tx[k] >> 8)]) { tvida[k] = 0; continue; }
        if (modulo(tx[k] - px) < 100 && modulo(ty[k] - py) < 100) { tvida[k] = 0; ferir(tdano[k]); }
    }
}

/* ============================================================ sprites em perspectiva */

char oam;                                    /* próximo byte livre da cópia da OAM */
char tela_h; int tela_x;
/* Projeta (dx, dy): profundidade = para a frente, lateral = para a direita. */
char projetar(void) {
    int p; int l;
    p = escala(dx, cs) + escala(dy, sn);
    if (p < 110) return 0;
    l = escala(dy, cs) - escala(dx, sn);
    if (modulo(l) > p) return 0;
    if (p < 256) tela_h = REC[p];
    else if (p < 1024) tela_h = REC[p >> 2] >> 2;
    else tela_h = REC[p >> 4] >> 4;
    if (tela_h < 2) return 0;
    tela_x = 128 + (escala(l, tela_h) << 1);
    return 1;
}

/* Desenha um objeto simétrico: `cols` colunas de `lins` sprites 8x16 para cada
 * lado. Coluna atrás de parede (a parede ali é mais alta) não é desenhada. */
void por(int x, char y, char tile, char cols, char lins, char pal, char h) {
    char c; char l; char t; char yy; char lado; int xx; char at;
    for (c = 0; c < cols; c++) {
        for (lado = 0; lado < 2; lado++) {
            if (lado) { xx = x - 8 - (c << 3); at = pal | FLIP_H; }
            else { xx = x + (c << 3); at = pal; }
            if (xx < 0 || xx > 248) continue;
            if (h && alt[(xx + 4) >> 2] > h) continue;
            t = tile; yy = y;
            for (l = 0; l < lins; l++) {
                if (oam > 251) return;
                if (yy < 240) {
                    *(char*)(0x200 + oam) = yy;
                    *(char*)(0x201 + oam) = t;
                    *(char*)(0x202 + oam) = at;
                    *(char*)(0x203 + oam) = xx;
                    oam += 4;
                }
                t += 2; yy += 16;
            }
        }
        tile += lins << 1;
    }
}

/* tamanhos prontos: limite de altura, primeiro tile, colunas, linhas */
const char T_LIM[6] = { 27, 19, 13, 10, 6, 0 };
const char T_TILE[6] = { 0, 32, 50, 58, 66, 66 };
const char T_COL[6] = { 4, 3, 2, 2, 1, 1 };
const char T_LIN[6] = { 4, 3, 2, 2, 1, 1 };

void atores(void) {
    char i; char j; char k; char t; char s; char h; char pal; int y; char q;
    oam = 0;
    /* arma, com um leve balanço ao andar */
    q = 0;
    if (segura & (BTN_UP | BTN_DOWN)) q = (FRAME_LO >> 3) & 3;
    if (clarao) { por(128, 194, 212, 1, 1, PAL0, 0); q = 5; }
    por(128, 208 + q, 204, 2, 2, PAL0, 0);
    por(128, 136, 214, 1, 1, PAL0, 0);
    for (k = 0; k < 4; k++) if (fvida[k]) {
        if (fvida[k] > passou) fvida[k] -= passou; else fvida[k] = 0;
        s = (12 - fvida[k]) << 1;
        por((k & 1) ? fx[k] + s : fx[k] - s, (k & 2) ? fy[k] + s : fy[k] - s - 8, 212, 1, 1, PAL0, 0);
    }
    for (k = 0; k < MAX_TIRO; k++) if (tvida[k]) {
        dx = tx[k] - px; dy = ty[k] - py;
        if (projetar()) por(tela_x, HORIZONTE - 6, tela_h > 8 ? 212 : 214, 1, 1, PAL0, tela_h);
    }
    /* objetos: projeta todos e ordena do mais perto para o mais longe */
    nordem = 0;
    for (i = 0; i < nobj; i++) {
        oalt[i] = 0;
        if (!ot[i]) continue;
        localizar(i);
        if (!projetar()) continue;
        otela[i] = tela_x;
        if (tela_x < -30 || tela_x > 286) continue;
        /* serve de alvo só se o centro estiver na tela e não atrás da parede */
        k = 255;
        if (tela_x >= 0 && tela_x < 256) k = alt[tela_x >> 2];
        h = tela_h;
        j = nordem; nordem++;
        while (j && dobro_h[ordem[j - 1]] < h) { ordem[j] = ordem[j - 1]; j--; }
        ordem[j] = i; dobro_h[i] = h;
        if (k <= h) oalt[i] = h;
    }
    vigiar();
    for (j = 0; j < nordem; j++) {
        i = ordem[j]; h = dobro_h[i]; t = ot[i];
        if (oam > 240) break;
        if (t < 4) {
            q = trio[t - 1];
            s = 0;
            y = h; if (q > 5) y = h + (h >> 1);             /* chefes são maiores */
            while (y < T_LIM[s]) s++;
            pal = t;
            if (oest[i] == PREPARA && (ocont[i] & 4)) pal = PAL0;
            if (ocont[i] & 0x80) pal = PAL0;
            k = h; if (k > 60) k = 60;
            y = HORIZONTE + (VOA[q] ? 0 : k) - (T_LIN[s] << 3);
            if (oest[i] == CACA) y += (FRAME_LO >> 3) & 1;
            por(otela[i], y, (t - 1) * 68 + T_TILE[s], T_COL[s], T_LIN[s], pal, h);
        } else {
            s = 216; pal = PAL0;
            if (t == O_PILHA) s = 226;
            if (t == O_CHAVE_A) s = 236;
            if (t == O_CHAVE_B) { s = 236; pal = PAL2; }
            if (t == O_ESPECIAL) s = 246;
            k = h; if (k > 44) k = 44;
            y = HORIZONTE + k + (k >> 1);
            if (h > 13) por(otela[i], y - 16, s, 2, 2, pal, h);
            else por(otela[i], y - 8, s + 8, 1, 1, pal, h);
        }
    }
    while (oam) { *(char*)(0x200 + oam) = 255; oam += 4; }
}

/* ============================================================ laço da fase */

/* espera o VBlank e mostra a página recém-desenhada, junto com os sprites dela */
void virar(void) {
    asm("WAI");
    OAM_DMA = 2;
    SCROLL_X = 0;
    SPLIT_Y = 48;
    if (pagina) SCROLL_XH = 1; else SCROLL_XH = 0;
    pagina ^= 32;
    if (dor) PPU_MASK = MODE_TILES | MODE_SPRITES; else PPU_MASK = MODE_ALL;
}

void imagem(void) {
    preparar_raios();
    varrer();
    vigiar();
    atores();
    vigiar();
    compor();
    vigiar();
}

unsigned int senha(char n);
void mostrar_senha(char lin);
/* mapa da pausa: só aparece o que os raios já tocaram */
void ver_mapa(void) {
    char i; char t; int a;
    tela_limpa();
    centro(3, "PAUSA - MAPA DO SETOR");
    i = 0;
    do {
        if (visto[i]) {
            t = mapa[i]; if (t == SEGREDO) t = PAREDE;
            a = (((i >> 4) + 7) << 6) + 8 + (i & 15);
            if (t) {
                vram_write(0x3000 + a, PALETA[t]);
                vram_write(0x2000 + a, t == PORTA_B ? 168 : (t == PORTA_A || t == SAIDA) ? 112 : 56);
            }
        }
        i++;
    } while (i);
    letra(8 + (px >> 8), 7 + (py >> 8), SETA[((ang + 32) >> 6) & 3], 3);
    centro(25, "SENHA DESTE SETOR:");
    mostrar_senha(27);
    esperar_botao(BTN_START);
    tela_limpa();
    moldura_hud();
    passou = 0; apertou = 0;
}

unsigned int senha(char n) { return (n * 5147) ^ 0x2A6D; }
char digito_hex(char d) { if (d < 10) return '0' + d; return 'A' + d - 10; }
void mostrar_senha(char lin) {
    unsigned int s; char i;
    s = senha(fase);
    for (i = 0; i < 4; i++) { letra(14 + i, lin, digito_hex(s >> 12), 3); s = s << 4; }
}

/* devolve 1 se passou da fase, 0 se a vida acabou */
char jogar_fase(void) {
    tela_limpa();
    texto(9, 9, "SETOR", 3); numero(15, 9, fase + 1, 2); texto(18, 9, "DE 64", 3);
    centro(12, NOME_MUNDO[fase >> 3]);
    centro(16, (fase & 7) == 7 ? "ATENCAO: CHEFE NO SETOR" : DICA[fase & 7]);
    texto(8, 21, "SENHA:", 3); mostrar_senha(21);
    vigiar();
    esperar(10);
    iniciar_fase();
    vigiar();
    tela_limpa();
    PPU_MASK = 0;
    PPU_CTRL = 0x20;                             /* sprites de 8 x 16 */
    tocar_musica((fase & 7) == 7 ? 3 : (fase >> 3) % 3);
    moldura_hud(); hud();
    passou = 0; apertou = 0; vigiar(); passou = 0;
    while (1) {
        imagem();
        hud();
        virar();
        vigiar();
        if (apertou & BTN_START) { ver_mapa(); continue; }
        controles();
        apertou = 0;
        cs = cos8(ang); sn = sin8(ang);
        inimigos();
        projeteis();
        if (dor > passou) dor -= passou; else dor = 0;
        passou = 0;
        vigiar();
        if (!vida) { music_stop(); return 0; }
        if (fim_fase) { music_stop(); return 1; }
    }
    return 0;
}

/* ============================================================ telas */

/* setas escolhem os 4 dígitos; START confirma; senha errada volta ao título */
char digitar_senha(void) {
    char d[4]; char i; char p; unsigned int s;
    for (i = 0; i < 4; i++) d[i] = 0;
    p = 0;
    tela_limpa();
    centro(8, "DIGITE A SENHA");
    centro(18, "SETAS MUDAM - ENTER CONFIRMA");
    while (1) {
        for (i = 0; i < 4; i++) { letra(12 + (i << 1), 12, digito_hex(d[i]), 3); letra(12 + (i << 1), 13, i == p ? '^' : ' ', 3); }
        i = esperar_botao(BTN_UP | BTN_DOWN | BTN_LEFT | BTN_RIGHT | BTN_START);
        if (i & BTN_UP) d[p] = (d[p] + 1) & 15;
        if (i & BTN_DOWN) d[p] = (d[p] - 1) & 15;
        if (i & BTN_LEFT) p = (p - 1) & 3;
        if (i & BTN_RIGHT) p = (p + 1) & 3;
        if (i & BTN_START) break;
    }
    s = 0;
    for (i = 0; i < 4; i++) s = (s << 4) | d[i];
    for (i = 0; i < FASES; i++) if (senha(i) == s) return i;
    centro(22, "SENHA INVALIDA");
    esperar(70);
    return 255;
}

void titulo(void) {
    char i; char op;
    op = 0;
    while (1) {
        tela_limpa();
        for (i = 0; i < 32; i++) { vram_write(0x2000 + (4 << 6) + i, (i & 1) ? 112 : 168); vram_write(0x2000 + (11 << 6) + i, (i & 1) ? 168 : 112); }
        centro(6, "CURTO-CIRCUITO");
        centro(8, "64 SETORES EM PRIMEIRA PESSOA");
        texto(11, 15, "NOVO JOGO", 3);
        texto(11, 17, "SENHA", 3);
        centro(21, "SETAS ANDAM   X ATIRA");
        centro(23, "Z TROCA ARMA   ENTER MAPA");
        centro(27, "PROF. DR. EDUARDO W. BRIAO");
        tocar_musica(0);
        while (1) {
            letra(9, 15, op ? ' ' : '>', 3); letra(9, 17, op ? '>' : ' ', 3);
            i = esperar_botao(BTN_UP | BTN_DOWN | BTN_START | BTN_A);
            if (i & (BTN_UP | BTN_DOWN)) op ^= 1;
            else break;
        }
        music_stop();
        fase = 0;
        if (!op) return;
        fase = digitar_senha();
        if (fase != 255) return;
    }
}

void final(void) {
    tela_limpa();
    tocar_musica(2);
    centro(6, "SISTEMA RESTAURADO!");
    centro(10, "O NUCLEO VOLTOU A FUNCIONAR");
    centro(12, "E OS 64 SETORES ESTAO LIMPOS.");
    centro(15, "BOM TRABALHO, TECNICO!");
    texto(9, 19, "PONTOS", 3); numero(17, 19, pontos, 5);
    texto(9, 21, "FALHAS", 3); numero(17, 21, abatidos, 5);
    esperar(120);
    esperar_botao(BTN_START);
    music_stop();
}

int main() {
    PPU_MASK = 0;
    gerar_tabelas();
    gerar_tiles();
    gerar_colunas();
    quadro_antes = FRAME_LO;
    while (1) {
        titulo();
        vida = 100; escudo = 0; energia = 40; arma = 0; armas = 1; pontos = 0; abatidos = 0;
        if (fase > 2) armas = 3;
        if (fase > 12) armas = 7;
        while (fase < FASES) {
            if (jogar_fase()) {
                tela_limpa();
                centro(12, "SETOR LIMPO!");
                som(CH_PULSE1, 523, 11, 40, 6);
                fase++;
                pontos += 100;
                if (vida < 50) vida = 50;
                esperar(50);
            } else {
                tela_limpa();
                centro(11, "VOCE FOI DESCONECTADO");
                centro(15, "ENTER TENTA O SETOR DE NOVO");
                esperar(40);
                esperar_botao(BTN_START);
                vida = 100; escudo = 50;                  /* uma ajuda para tentar de novo */
                if (energia < 40) energia = 40;
            }
        }
        final();
    }
    return 0;
}
