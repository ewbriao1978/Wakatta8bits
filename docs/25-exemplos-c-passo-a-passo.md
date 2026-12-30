# 25. Os exemplos em C, passo a passo

Este capítulo acompanha os exemplos 01 a 13 do modo **C** da IDE (o 14, o cubo 3D, tem um capítulo só dele: o [28](28-cubo-3d.md)), **um por um, no detalhe**. O código dos exemplos fica limpo (é o que aparece na caixa de seleção); as explicações longas ficam aqui. Na IDE, o botão **📖 Explicação**, ao lado da caixa de exemplos, abre a seção do exemplo aberto.

Como estudar cada exemplo:

1. Abra o exemplo na IDE, clique em **⚙ Compilar** e depois em **▶ Executar**.
2. Leia aqui a seção correspondente, com o código ao lado.
3. Faça os experimentos sugeridos ("Experimente") — mudar e recompilar é a melhor forma de aprender.

Para gráficos (exemplos 06 a 12), tenha à mão o [capítulo 24](24-sprites-tiles-e-paletas.md), que explica paletas, tiles e sprites do zero. As funções da biblioteca estão resumidas no [capítulo 16](16-biblioteca-wakatta-h.md).

## Antes de tudo: a forma de um programa Wakatta C

```c
/* Título: ...      ← comentário: a IDE usa estas linhas para listar o exemplo
 * Modo: c
 */
#include <wakatta.h>          /* traz as funções e constantes da máquina */

int main() {                  /* o programa começa aqui */
    /* 1) declarações de variáveis (no começo do bloco) */
    /* 2) comandos */
    return 0;                 /* fim: a máquina para (instrução HLT) */
}
```

Tipos que você vai encontrar:

| Tipo | Tamanho | Valores | Uso típico |
|---|---|---|---|
| `char` | 8 bits | 0 a 255 (sem sinal) | coordenadas de célula, contadores pequenos, letras |
| `int` | 16 bits | −32 768 a 32 767 | posições em pixels, pontos, velocidades |
| `unsigned int` | 16 bits | 0 a 65 535 | valores grandes sem sinal |
| `char*` | 16 bits | um endereço | textos (`"ABC"`) |

## 01 — Olá, Wakatta C {#c-01}

**O que faz:** escreve duas linhas no painel **Console** da IDE.

```c
println("Ola, Wakatta8bits!");
print("2 + 3 = ");
print_int(2 + 3);
println("");
```

Passo a passo:

1. `println("…")` escreve o texto e **pula de linha**. `print` escreve **sem** pular.
2. `print_int(2 + 3)`: primeiro o C calcula `2 + 3`; depois a função mostra o número `5`. Textos e números usam funções diferentes porque, para a máquina, são coisas diferentes: um texto é uma sequência de códigos de letras; um número é um valor binário.
3. `println("")` só pula a linha.
4. `return 0` termina o programa.

Por baixo: cada letra é escrita num **registrador de E/S** (`CONSOLE_CHAR`, endereço `$6094`). A IDE "escuta" esse endereço e mostra a letra no console. O console **não** é a tela do jogo — é uma saída de depuração.

**Observe na IDE:** aba **C → Assembly**: cada linha de C virou várias instruções. Clique numa linha de C para achar o Assembly dela.

**Experimente:** imprima o seu nome; troque `2 + 3` por `200 * 200` (o resultado não cabe em `int` — o exemplo 02 explica por quê).

## 02 — Tipos: char e int {#c-02}

**O que faz:** mostra o que acontece quando um valor **não cabe** no tipo da variável (estouro).

```c
c = 250;
c = c + 10;                 /* 260 não cabe em 8 bits: vira 4 */
```

1. `char` tem 8 bits: guarda de 0 a 255. 250 + 10 = 260, que em binário precisa de 9 bits (`1 0000 0100`). O 9º bit se perde e sobra `0000 0100` = **4**. É como um odômetro que passa de 999 para 000.
2. `i = 32767; i = i + 1;` — `int` tem 16 bits **com sinal**; depois do maior positivo vem o menor negativo: **−32 768**.
3. `unsigned int u = 40000` — sem sinal, 16 bits vão de 0 a 65 535, então 40 000 cabe. `u / 3` = 13 333 (divisão inteira: a parte fracionária é descartada).
4. `sizeof(char)` = 1 e `sizeof(int)` = 2: tamanhos em **bytes**.

**Por que isso importa nos jogos:** posições em pixels vão até 255 na horizontal, mas contas intermediárias (`x + 8`, `x - 3`) podem passar de 255 ou ficar negativas. Por isso posições costumam ser `int`. Já o Snake (capítulo 26) **usa o estouro de propósito**: somar 255 a um `char` é o mesmo que subtrair 1.

**Experimente:** `c = 0; c = c - 1;` — quanto dá? (255).

## 03 — Laços e funções {#c-03}

**O que faz:** lista os números primos até 100 e conta quantos são.

A função:

```c
int eh_primo(int n) {
    int d;
    if (n < 2) return 0;              /* 0 e 1 não são primos */
    for (d = 2; d * d <= n; d++) {    /* testa divisores até a raiz de n */
        if (n % d == 0) return 0;     /* achou divisor: não é primo */
    }
    return 1;                         /* nenhum divisor: é primo */
}
```

1. `int eh_primo(int n)`: recebe um `int` (o parâmetro `n`) e **devolve** um `int` (1 = sim, 0 = não). Em C, 0 é falso e qualquer outro valor é verdadeiro.
2. `n % d` é o **resto** da divisão. Resto 0 → `d` divide `n`.
3. `d * d <= n`: basta testar até a raiz quadrada (se `n` tivesse um divisor maior, teria também um menor).
4. `return` **sai da função na hora** com o valor indicado.

No `main`, o laço `for (n = 1; n <= 100; n++)` chama `eh_primo(n)` para cada número; se for primo, imprime e soma 1 em `total` (`total++`).

**Observe na IDE:** use **Passo C** (F11) para avançar uma linha de C por vez e veja as variáveis mudando; na aba **CPU**, a pilha cresce a cada chamada de `eh_primo` e encolhe no `return`.

**Experimente:** mude o limite para 200; escreva uma função `eh_par(n)`.

## 04 — Vetores e ponteiros {#c-04}

**O que faz:** ordena um vetor de 8 números (método da bolha) e mede o comprimento de um texto com um ponteiro.

```c
int v[8] = {42, -7, 15, 3, 99, 0, 28, 11};
```

1. Um **vetor** é uma fileira de variáveis do mesmo tipo, lado a lado na memória: `v[0]` é 42, `v[1]` é −7… Como cada `int` ocupa 2 bytes, o vetor ocupa 16 bytes seguidos.
2. `ordenar(int* a, int n)`: o vetor é passado como **endereço** (`int*`). A função mexe no vetor original, não numa cópia.
3. A bolha compara vizinhos `a[j]` e `a[j + 1]` e troca se estiverem fora de ordem, usando uma variável auxiliar `t`. A cada volta do laço externo, o maior valor restante "borbulha" para o fim.

O comprimento do texto:

```c
int comprimento(char* s) {
    char* p;
    p = s;                 /* p aponta para a primeira letra */
    while (*p) p++;        /* anda até achar o 0 que termina todo texto */
    return p - s;          /* quantas posições andou */
}
```

4. `*p` é "o valor que está no endereço `p`". Todo texto em C termina com um byte 0 (invisível); o laço anda até ele.
5. `p - s` é a diferença entre os dois endereços: o número de letras.

**Observe na IDE:** aba **Memória**, vá ao endereço `$0300` (onde ficam as variáveis globais) e execute com **Passo C**: os bytes de `v` mudam de lugar a cada troca.

**Experimente:** ordene em ordem decrescente (troque `>` por `<`).

## 05 — Recursão e a pilha {#c-05}

**O que faz:** calcula fatoriais e resolve a Torre de Hanói com 4 discos — duas funções que **chamam a si mesmas**.

```c
int fatorial(int n) {
    if (n <= 1) return 1;           /* caso base: para a recursão */
    return n * fatorial(n - 1);     /* n! = n × (n-1)! */
}
```

1. `fatorial(3)` chama `fatorial(2)`, que chama `fatorial(1)`, que devolve 1. Aí as contas "voltam": 2 × 1 = 2, depois 3 × 2 = 6.
2. Cada chamada **guarda na pilha** (`$0100`–`$01FF`) o seu parâmetro e o endereço para onde voltar. Por isso a recursão tem limite: a pilha tem só 256 bytes.
3. `hanoi(n, origem, destino, aux)`: para mover `n` discos, move `n − 1` para o auxiliar, move o maior, e move os `n − 1` de volta por cima. A variável global `movimentos` conta os passos (2⁴ − 1 = 15).
4. `print_char(origem)` imprime uma letra (`'A'`, `'B'`, `'C'`): os pinos são representados por caracteres.

**Observe na IDE:** pause durante `hanoi` e veja a pilha na aba **CPU**: cada nível de recursão ocupa alguns bytes a mais.

**Experimente:** `hanoi(6, …)` — quantos movimentos? (63). O que acontece com `fatorial(8)`? (8! = 40 320 não cabe em `int`).

## 06 — Desenho na camada bitmap {#c-06}

**O que faz:** desenha uma casa com sol e uma faixa de cores, **pixel a pixel**, na camada bitmap (a mais simples de usar).

A tela tem **256 × 240 pixels**: `x` vai de 0 (esquerda) a 255 (direita) e `y` de 0 (topo) a 239 (base) — o `y` **cresce para baixo**.

```c
screen_clear(SKY);                            /* fundo azul-céu */
draw_rect(0, 180, 256, 60, DARK_GREEN);       /* chão */
draw_rect(40, 120, 70, 60, ORANGE);           /* casa */
draw_rect(65, 150, 20, 30, BROWN);            /* porta */
```

1. `screen_clear(cor)` pinta a tela inteira (e define a cor de fundo).
2. `draw_rect(x, y, largura, altura, cor)`: `(x, y)` é o canto **superior esquerdo**. O chão começa em y = 180 e tem 60 de altura: vai até a base (180 + 60 = 240).
3. O telhado é um laço que desenha **retângulos de 1 pixel de altura**, cada um mais estreito e mais alto:

```c
for (i = 0; i < 40; i++) {
    draw_rect(35 + i, 120 - i / 2, 80 - 2 * i, 1, RED);
}
```

   A cada volta, a linha começa 1 pixel mais à direita (`35 + i`), sobe meio pixel (`120 - i / 2`; a divisão inteira faz subir 1 a cada 2 voltas) e encolhe 2 pixels (1 de cada lado).

4. A faixa no fim usa a regra das cores (`matiz × 16 + luminosidade`):

```c
draw_pixel(i, 230, (i & 0xF0) | 8);
```

   `i & 0xF0` zera o dígito da direita de `i` e mantém o da esquerda (a matiz); `| 8` coloca luminosidade 8. Conforme `i` vai de 0 a 255, a matiz passa por todas as 16.

Aqui as cores são passadas **direto** (não há paleta RAM nem subpaletas): cada pixel do bitmap guarda o número da cor do catálogo. É o mais fácil — e o mais lento: por isso os jogos usam tiles e sprites.

**Experimente:** acrescente uma janela; mude a cor do sol para `0x4C`; faça o telhado com outra cor.

## 07 — Texto e tiles próprios {#c-07}

**O que faz:** escreve textos e preenche duas fileiras com tiles desenhados pelo programa, usando **duas subpaletas de fundo**.

### Passo 1 — só a camada de tiles

```c
video_mode(MODE_TILES);
```

Liga apenas o cenário de tiles (bitmap e sprites desligados).

### Passo 2 — as gavetas da paleta

```c
palette_set(0, DARK_BLUE);       /* gaveta 0: cor de fundo da tela */
palette_set(1, WHITE);           /* PAL0 de fundo: número 1        */
palette_set(2, YELLOW);          /* PAL0 de fundo: número 2        */
palette_set(3, RED);             /* PAL0 de fundo: número 3        */
palette_set(5, GREEN);           /* PAL1 de fundo: número 1        */
palette_set(6, LIME);            /* PAL1 de fundo: número 2        */
palette_set(7, BROWN);           /* PAL1 de fundo: número 3        */
```

| Gaveta | Subpaleta | Número | Cor | Quem usa neste exemplo |
|---|---|---|---|---|
| 0 | — | — | azul-escuro | fundo da tela (e todo `0`) |
| 1 | PAL0 | 1 | branco | textos e a moldura do tile 129 |
| 2 | PAL0 | 2 | amarelo | interior do tile 129 |
| 3 | PAL0 | 3 | vermelho | centro do tile 129 |
| 5 | PAL1 | 1 | verde | contorno do tile 128 |
| 6 | PAL1 | 2 | lima | interior do tile 128 |
| 7 | PAL1 | 3 | marrom | "cabinho" do tile 128 |

### Passo 3 — dois desenhos no álbum de fundo

```c
tile_from_text(128,
    "00011000"
    "00111100"
    "01122110"
    "11222211"
    "11222211"
    "01122110"
    "00111100"
    "00033000");
```

O tile 128 é uma "folha": contorno `1`, miolo `2`, cabinho `3`. O tile 129 é um quadrado com moldura `1`, anel `2` e centro `3`. Os números 128 e 129 foram escolhidos porque 0–127 guardam as letras.

### Passo 4 — usar textos e tiles

```c
draw_text(8, 4, "WAKATTA 8 BITS", PAL0);
draw_text(6, 6, "TILES DE 8 X 8 PIXELS", PAL0);
for (x = 4; x < 28; x++) {
    draw_tile(x, 12, 129, PAL0);
    draw_tile(x, 20, 128, PAL1);
}
draw_number(14, 16, 2026, 4, PAL0);
```

1. `draw_text(8, 4, …)`: começa na **coluna 8, linha 4** (célula, não pixel → pixel (64, 32)). A cor das letras é a gaveta 1 (branco), porque as letras usam o número 1 e a subpaleta é `PAL0`.
2. O laço coloca 24 tiles em cada fileira (colunas 4 a 27). Na linha 12, o tile 129 com `PAL0` (gavetas 1–3); na linha 20, o tile 128 com `PAL1` (gavetas 5–7).
3. `draw_number(14, 16, 2026, 4, PAL0)` escreve "2026" com 4 dígitos.

**Experimente:**

- Desenhe a fileira da linha 12 com `PAL1`: o mesmo desenho 129 com as cores verdes.
- Mude `palette_set(1, WHITE)` para `palette_set(1, YELLOW)`: **os textos e a moldura** mudam juntos (usam a mesma gaveta).
- Use a subpaleta `PAL2` (gavetas 9–11) para uma terceira fileira.

## 08 — Sprite controlado pelo jogador {#c-08}

**O que faz:** um sprite 8 × 8 anda pela tela com as setas; o botão A (tecla X) troca as cores. É o **laço de jogo** na forma mais simples. O [capítulo 24](24-sprites-tiles-e-paletas.md) constrói um programa parecido do zero, em passos.

### As gavetas usadas

```c
screen_clear(DARK_BLUE);
palette_set(17, YELLOW);  palette_set(18, ORANGE); palette_set(19, BLACK);   /* sprite pal 0 */
palette_set(21, CYAN);    palette_set(22, BLUE);   palette_set(23, BLACK);   /* sprite pal 1 */
```

| Subpaleta de sprite | número 1 (rosto) | número 2 (boca) | número 3 (olhos) |
|---|---|---|---|
| `PAL0` → gavetas 17, 18, 19 | amarelo | laranja | preto |
| `PAL1` → gavetas 21, 22, 23 | ciano | azul | preto |

`screen_clear(DARK_BLUE)` pinta o fundo (camada bitmap e gaveta 0). Como `video_mode` não foi chamado, todas as camadas estão ligadas (padrão).

### O desenho

```c
sprite_from_text(1,
    "00111100"
    "01111110"
    "11311311"      /* olhos: número 3 */
    "11111111"
    "12111121"      /* cantos da boca: número 2 */
    "11222211"      /* boca */
    "01111110"
    "00111100");
```

Grava o desenho **1** no álbum **de sprites**.

### O laço

```c
sprites_clear();
x = 124; y = 112; pal = 0;
while (1) {
    if (key_down(BTN_LEFT) && x > 0) x--;
    if (key_down(BTN_RIGHT) && x < 248) x++;
    if (key_down(BTN_UP) && y > 0) y--;
    if (key_down(BTN_DOWN) && y < 232) y++;
    if (key_pressed(BTN_A)) pal = pal ^ 1;
    sprite_set(0, x, y, 1, pal);
    wait_vblank();
}
```

1. `sprites_clear()` esconde as 64 vagas.
2. `x = 124; y = 112` põe o sprite perto do centro (256/2 − 4, 240/2 − 8).
3. Cada `if` lê uma direção. `key_down` = "está apertado agora". O `&& x > 0` impede de sair da tela; 248 = 256 − 8 e 232 = 240 − 8 (largura/altura do sprite).
4. `pal = pal ^ 1` alterna entre 0 e 1 (o `^` é "ou exclusivo": 0 ^ 1 = 1 e 1 ^ 1 = 0). `key_pressed` vale só no quadro em que o botão **foi apertado**.
5. `sprite_set(0, x, y, 1, pal)`: **vaga 0**, posição `(x, y)`, **desenho 1**, atributo = subpaleta `pal`.
6. `wait_vblank()` espera o quadro e envia os sprites ao vídeo. Resultado: 60 atualizações por segundo.

**Observe na IDE:** aba **PPU**, tabela OAM: a vaga 0 mostra Y, tile, atributo e X mudando enquanto você anda.

**Experimente:** ande 2 pixels por quadro; use `pal = pal ^ 1` também com o botão B; acrescente `| FLIP_H` ao atributo quando andar para a esquerda.

## 09 — Animação e muitos sprites {#c-09}

**O que faz:** 16 bolinhas quicam pela tela, alternando entre dois desenhos (animação).

### Vetores para guardar 16 objetos

```c
int px[16];   /* posição x de cada bolinha */
int py[16];   /* posição y */
int vx[16];   /* velocidade x (pixels por quadro, pode ser negativa) */
int vy[16];
```

Em vez de 64 variáveis separadas, 4 vetores: a bolinha `i` é `px[i]`, `py[i]`, `vx[i]`, `vy[i]`. Ficam fora do `main` (globais) porque são grandes.

### Cores e desenhos

```c
palette_set(17, MAGENTA); palette_set(18, PINK); palette_set(19, WHITE);
```

Subpaleta de sprite 0: número 1 = magenta (borda), 2 = rosa, 3 = branco (brilho). Os desenhos 1 (bola grande) e 2 (bola menor) são os dois quadros da animação.

### Posições e velocidades aleatórias

```c
for (i = 0; i < 16; i++) {
    px[i] = random_range(240);       /* 0 a 239 */
    py[i] = random_range(220);
    vx[i] = 1 + random_range(2);     /* 1 ou 2 */
    vy[i] = 1 + random_range(3);     /* 1 a 3 */
    if (random() & 1) vx[i] = -vx[i];   /* metade vai para a esquerda */
}
```

`random() & 1` olha só o último bit do número sorteado: dá 0 ou 1 com a mesma chance — "cara ou coroa".

### O laço

```c
quadro = animation_play(1, 2, 8);           /* alterna os tiles 1 e 2 */
for (i = 0; i < 16; i++) {
    px[i] += vx[i];
    py[i] += vy[i];
    if (px[i] < 0 || px[i] > 248) vx[i] = -vx[i];
    if (py[i] < 0 || py[i] > 232) vy[i] = -vy[i];
    sprite_set(i, px[i], py[i], quadro, 0);
}
wait_vblank();
```

1. `animation_play(1, 2, 8)` devolve 1 ou 2, trocando a cada 8 quadros: é o **desenho** que todas as bolinhas usam neste quadro.
2. `px[i] += vx[i]` move a bolinha. Ao passar de uma borda, a velocidade troca de sinal: ela "quica".
3. `sprite_set(i, …)`: a **vaga** é o próprio `i` (0 a 15) — uma vaga por bolinha; o **desenho** é `quadro`.

**Observe na IDE:** a tabela OAM da aba **PPU** mostra as 16 vagas mudando a cada quadro. O hardware desenha no máximo **16 sprites por linha horizontal**; com 16 bolinhas, mesmo todas na mesma altura, ainda cabem.

**Experimente:** dê a cada bolinha uma subpaleta diferente (`i & 3` no atributo) e encha as gavetas 21–31; aumente para 24 bolinhas (troque todos os `16`, inclusive o tamanho dos vetores) e repare que, quando mais de 16 ficam na mesma altura, as de vaga maior somem naquelas linhas.

## 10 — Som e música {#c-10}

**O que faz:** toca uma melodia em repetição e efeitos sonoros nos botões. Ligue o botão **Som** da IDE.

### A melodia é um vetor de pares

```c
int melodia[] = {
    NOTE_C4, 10, NOTE_E4, 10, NOTE_G4, 10, NOTE_C5, 20,
    ...
    0, 0
};
```

Cada par é **{frequência em Hz, duração em quadros}**. `NOTE_C4` (Dó) vale 262 Hz; 10 quadros = 1/6 de segundo. `REST` (0 Hz) é uma pausa. O par `0, 0` marca o fim.

### Preparação

```c
screen_clear(INDIGO);
video_mode(MODE_ALL);
draw_text(6, 10, "A: BIPE   B: RUIDO", PAL0);
music_play(melodia, 1);       /* 1 = repetir sem parar */
```

O texto sai branco porque a gaveta 1 vem branca de fábrica (veja "Se você não chamar palette_set" no capítulo 24).

### Efeitos

```c
if (key_pressed(BTN_A)) {
    sound_envelope(CH_PULSE1, 2);               /* o volume cai 1 a cada 2 quadros */
    sound_play(CH_PULSE1, NOTE_A5, 15, 20);     /* canal, Hz, volume 0-15, quadros */
}
```

| Parâmetro de `sound_play` | Significado |
|---|---|
| `canal` | `CH_PULSE1`, `CH_PULSE2` (ondas quadradas), `CH_TRIANGLE` (grave, suave), `CH_NOISE` (ruído) |
| `hz` | frequência (as constantes `NOTE_…` ajudam) |
| `volume` | 0 (mudo) a 15 (máximo) |
| `quadros` | duração (0 = toca até `sound_stop`) |

A música usa o canal Pulse 2; por isso os efeitos usam os outros canais e não a interrompem. **Importante:** a música só anda porque `wait_vblank()` chama o sequenciador a cada quadro.

**Experimente:** componha uma melodia sua; mude o envelope de 2 para 6 (o bipe dura mais).

## 11 — Rolagem com placar fixo {#c-11}

**O que faz:** cria um mundo maior que a tela (64 × 60 células = 512 × 480 pixels) e move a "câmera" com as setas; as duas primeiras linhas (placar) ficam paradas.

### Gavetas e desenhos

```c
palette_set(0, SKY);
palette_set(1, WHITE); palette_set(2, GREEN); palette_set(3, BROWN);    /* PAL0 de fundo */
palette_set(5, BLACK); palette_set(6, YELLOW); palette_set(7, RED);     /* PAL1 de fundo */
```

O tile 130 é chão (grama `2` em cima, terra `3`, pedrinhas `1`); o 131 é uma nuvem/arbusto (número `1` = branco). Ambos usam `PAL0`. O placar e os textos usam `PAL1`: número 1 = **preto** (gaveta 5).

### Construir o mundo

```c
for (y = 2; y < 60; y++)
    for (x = 0; x < 64; x++) {
        if ((y >= 26 && y < 30) || y >= 56 || (y >= 20 && y < 26 && (x & 15) < 3)) draw_tile(x, y, 130, PAL0);
        else if (((x * 7 + y * 3) & 31) == 0) draw_tile(x, y, 131, PAL0);
    }
```

Dois laços **aninhados** percorrem todas as células (linha por linha). A condição decide: chão nas linhas 26–29 e 56–59, colunas de 3 blocos a cada 16 colunas (`(x & 15) < 3`), e nuvens espalhadas por uma fórmula "pseudoaleatória" (`(x*7 + y*3) & 31` vale 0 em poucas células).

### O placar fixo

```c
for (x = 0; x < 64; x++) { draw_tile(x, 0, 1, PAL1); draw_tile(x, 1, ' ', PAL1); }
draw_text(1, 1, "CAMERA X:     Y:", PAL1);
split_set(16);
```

A linha 0 recebe o tile 1 (bloco sólido, número 1 = preto) e a linha 1 é limpa com espaços. `split_set(16)` diz ao vídeo: **as primeiras 16 linhas de pixels (2 células) não rolam**.

### Mover a câmera

```c
if (key_down(BTN_RIGHT)) cx += 2;
...
cx = cx & 511;            /* o mapa "dá a volta" horizontalmente */
camera_set(cx, cy);
draw_number(11, 1, cx, 3, PAL1);
```

`camera_set(cx, cy)` escolhe qual pedaço do mundo de 512 × 480 aparece. `cx & 511` mantém `cx` entre 0 e 511: passando da borda direita, o mundo recomeça (o tilemap é "circular").

**Experimente:** desenhe seu nome no meio do mundo (coluna 40, linha 45) e vá até lá; mude `split_set(16)` para `split_set(0)` e veja o placar rolar junto.

## 12 — Colisão por retângulos {#c-12}

**O que faz:** você move um quadrado amarelo para pegar 5 moedas; cada moeda pega soma 1 ponto e reaparece em outro lugar.

### Gavetas

```c
video_mode(MODE_TILES | MODE_SPRITES);
palette_set(0, DARK_GREEN);                        /* fundo da tela */
palette_set(1, WHITE);                             /* texto (PAL0 de fundo) */
palette_set(17, YELLOW); palette_set(18, ORANGE);  /* sprite PAL0: o jogador */
palette_set(21, AMBER);  palette_set(22, WHITE);   /* sprite PAL1: as moedas */
```

O jogador (desenho 1) usa `PAL0`; as moedas (desenho 2) usam `PAL1`. Os desenhos usam só os números 1 e 2, por isso as gavetas 19 e 23 não foram configuradas.

### As moedas

```c
for (i = 0; i < 5; i++) { mx[i] = 20 + random_range(216); my[i] = 30 + random_range(190); }
```

Dois vetores guardam as posições das 5 moedas. Os limites evitam as bordas e o placar.

### O teste de colisão

```c
if (collision_check(x, y, 8, 8, mx[i], my[i], 8, 8)) {
    pontos++;
    sound_play(CH_PULSE1, NOTE_E5, 12, 6);
    mx[i] = 20 + random_range(216);
    my[i] = 30 + random_range(190);
}
sprite_set(i + 1, mx[i], my[i], 2, 1);
```

1. `collision_check(ax, ay, al, aa, bx, by, bl, ba)` recebe **dois retângulos** — (x, y, largura, altura) de cada — e devolve 1 se eles se sobrepõem. Os dois têm 8 × 8 (o tamanho dos sprites).
2. A conta por trás: os retângulos se tocam se **nenhum** está totalmente à esquerda, à direita, acima ou abaixo do outro (veja `lib/wakatta.c`).
3. `sprite_set(i + 1, …, 2, 1)`: as moedas ocupam as **vagas 1 a 5**, usam o **desenho 2** e a **subpaleta 1**. O jogador fica na vaga 0 (na frente de todos).

**Experimente:** faça cada moeda valer 10 pontos; acrescente uma moeda "rara" com outra subpaleta que vale 50.

## 13 — struct, enum e switch {#c-13}

**O que faz:** simula 3 monstros por 4 turnos; cada monstro tem um **estado** (dormindo, andando, atacando, fugindo) que muda conforme o herói se aproxima. Saída no console.

### Nomes para os estados: `enum`

```c
enum Estado { DORMINDO, ANDANDO, ATACANDO, FUGINDO };
```

Cria constantes: `DORMINDO` = 0, `ANDANDO` = 1, `ATACANDO` = 2, `FUGINDO` = 3. O código fica legível (`m->estado = ANDANDO` em vez de `m->estado = 1`).

### Agrupar dados: `struct` e `typedef`

```c
struct Ponto { int x; int y; };

typedef struct {
    char estado;            /* deslocamento 0 */
    struct Ponto pos;       /* deslocamentos 1..4 */
    char vida;              /* deslocamento 5 */
    char nome;              /* deslocamento 6: uma letra */
} Monstro;
```

Uma `struct` junta várias variáveis num "pacote". `typedef` dá o nome `Monstro` ao pacote. Os comentários mostram onde cada campo fica, em bytes, a partir do início: 1 + 4 + 1 + 1 = **7 bytes** por monstro.

### Um vetor de structs com valores iniciais

```c
Monstro bando[3] = {
    { DORMINDO, {10, 0}, 3, 'A' },
    ...
};
```

### Máquina de estados com `switch`

```c
void atualizar(Monstro *m, int heroi) {
    switch (m->estado) {
        case DORMINDO:
            if (m->pos.x - heroi < 30) m->estado = ANDANDO;   /* acordou */
            break;
        ...
    }
}
```

1. A função recebe um **ponteiro** (`Monstro *m`): altera o monstro original. `m->estado` é "o campo `estado` do monstro para onde `m` aponta"; `m->pos.x` entra na struct de dentro.
2. `switch` escolhe o bloco de acordo com o valor; `break` sai do `switch`. Sem `break`, a execução "cai" no próximo `case`.
3. No `main`, `atualizar(&bando[i], heroi)` passa o **endereço** (`&`) de cada monstro.

**Observe na IDE:** aba **Memória**, `$0300`: os 3 monstros ocupam 21 bytes seguidos; execute com **Passo C** e veja os campos mudarem.

**Experimente:** acrescente um estado `CURANDO` que devolve 1 de vida por turno. É exatamente assim que os inimigos dos jogos decidem o que fazer.
