# 24. Sprites, tiles e paletas do zero (para iniciantes)

Este capítulo é para quem **está começando a programar** e quer entender, sem pular etapas, como um desenho aparece colorido na tela da Wakatta8bits. Ele responde às perguntas que mais confundem:

- O que os números `0`, `1`, `2` e `3` dentro do desenho significam?
- Como `palette_set(17, YELLOW)` se liga ao desenho?
- O que é `PAL0`, `PAL1`… e por que o mesmo `PAL1` dá cores diferentes num tile e num sprite?
- Qual a diferença entre o **número do sprite** e o **número do tile** em `sprite_set`?

No fim há um **roteiro de aula ao vivo**: um programa construído do zero, em 10 passos, em que cada passo compila e mostra algo novo na tela.

> Os capítulos [11 — PPU](11-ppu-video.md) e [12 — Gráficos na prática](12-graficos-na-pratica.md) explicam o mesmo assunto do ponto de vista do hardware. Aqui o foco é **o código em C**, devagar. Para ver cada exemplo e cada jogo explicado linha a linha, veja os capítulos [25](25-exemplos-c-passo-a-passo.md) e [26](26-jogos-passo-a-passo.md).

## 1. A ideia central: pintura por números

Lembra dos livros de colorir em que cada área tem um número e uma legenda diz "1 = amarelo, 2 = preto, 3 = marrom"? A Wakatta8bits (como os consoles de 8 bits) funciona **exatamente assim**:

- O **desenho** guarda apenas **números de 0 a 3**. Ele não sabe quais são as cores.
- A **legenda** (chamada **subpaleta**) diz qual cor cada número recebe.
- O número **0 é especial**: significa "transparente" — ali aparece o que estiver atrás.

Consequência importante: **o mesmo desenho pode aparecer com cores diferentes** — basta usar outra legenda. É assim que um jogo faz o inimigo vermelho e o inimigo azul com um único desenho, economizando memória.

    desenho (números)        legenda (subpaleta)        resultado na tela
    0 3 3 3 3 0              0 = transparente           . M M M M .
    3 1 1 1 1 3     +        1 = amarelo        =       M A A A A M
    3 1 2 1 2 3              2 = preto                  M A P A P M
    3 1 1 1 1 3              3 = marrom                 M A A A A M

## 2. As quatro peças do quebra-cabeça

| Peça | O que é | Analogia | Como mexer em C |
|---|---|---|---|
| Paleta **mestra** | 256 cores fixas, gravadas no hardware | o catálogo de tintas da loja | não muda; use `RED`, `SKY`, `0x27`… |
| Paleta **RAM** | 32 "gavetas", cada uma guarda **uma** cor do catálogo | as latas de tinta que você comprou | `palette_set(gaveta, cor)` |
| **Padrão** (o desenho) | uma figura de 8 × 8 pixels com números 0–3 | o desenho numerado | `tile_from_text`, `sprite_from_text` |
| **Uso** do desenho | onde o desenho aparece e com qual subpaleta | colar o desenho na parede e escolher a legenda | `draw_tile`, `draw_text`, `sprite_set` |

A cor final de um pixel sai dessa corrente:

    número no desenho (0–3)  +  subpaleta escolhida (PAL0–PAL3)
          → gaveta da paleta RAM (0–31)
                → cor do catálogo (0x00–0xFF)
                      → pixel colorido na tela

## 3. As 32 gavetas da paleta RAM

A paleta RAM tem 32 gavetas, numeradas de **0 a 31**. Elas formam **8 subpaletas de 4 gavetas** cada: as 4 primeiras subpaletas servem ao **fundo** (tiles e texto) e as 4 últimas aos **sprites**.

    gaveta:   0   1   2   3 |  4   5   6   7 |  8   9  10  11 | 12  13  14  15    ← FUNDO (tiles e texto)
              └─── PAL0 ───┘ └─── PAL1 ────┘ └─── PAL2 ─────┘ └─── PAL3 ─────┘
    gaveta:  16  17  18  19 | 20  21  22  23 | 24  25  26  27 | 28  29  30  31    ← SPRITES
              └─── PAL0 ───┘ └─── PAL1 ────┘ └─── PAL2 ─────┘ └─── PAL3 ─────┘

Dentro de cada grupo de 4, a posição corresponde ao **número do desenho**: a 1ª gaveta é o número 0, a 2ª é o número 1, a 3ª o número 2 e a 4ª o número 3.

### A tabela que resolve tudo

| Subpaleta | usada por | número 0 | número 1 | número 2 | número 3 |
|---|---|---|---|---|---|
| `PAL0` | tiles e texto | gaveta 0 = **cor de fundo da tela** | gaveta **1** | gaveta **2** | gaveta **3** |
| `PAL1` | tiles e texto | transparente | gaveta **5** | gaveta **6** | gaveta **7** |
| `PAL2` | tiles e texto | transparente | gaveta **9** | gaveta **10** | gaveta **11** |
| `PAL3` | tiles e texto | transparente | gaveta **13** | gaveta **14** | gaveta **15** |
| `PAL0` | sprites | transparente | gaveta **17** | gaveta **18** | gaveta **19** |
| `PAL1` | sprites | transparente | gaveta **21** | gaveta **22** | gaveta **23** |
| `PAL2` | sprites | transparente | gaveta **25** | gaveta **26** | gaveta **27** |
| `PAL3` | sprites | transparente | gaveta **29** | gaveta **30** | gaveta **31** |

Em fórmula (útil para conferir de cabeça):

    gaveta de um TILE   =      4 × subpaleta + número
    gaveta de um SPRITE = 16 + 4 × subpaleta + número

Exemplos: tile com `PAL2`, número 3 → 4 × 2 + 3 = **11**. Sprite com `PAL1`, número 2 → 16 + 4 × 1 + 2 = **22**.

### Três detalhes que confundem

1. **`PAL0`, `PAL1`, `PAL2` e `PAL3` são apenas os números 0, 1, 2 e 3** (veja `#define PAL1 1` em `wakatta.h`). Quem decide se é uma subpaleta de fundo ou de sprite é a **função** que recebe o valor: `draw_tile(…, PAL1)` usa as gavetas 5–7; `sprite_set(…, PAL1)` usa as gavetas 21–23.
2. **A gaveta 0 é a cor de fundo da tela inteira** (o "céu"). As gavetas 4, 8, 12, 16, 20, 24 e 28 não são usadas: o número 0 de um desenho é sempre transparente.
3. **Mudar uma gaveta muda tudo que a usa, na hora.** `palette_set(1, RED)` deixa vermelho todo texto escrito com `PAL0`, sem redesenhar nada.

### Se você não chamar `palette_set`

Ao ligar, a máquina já vem com cores nas gavetas (para que o texto apareça sem configuração). Por isso um programa que esquece `palette_set` ainda mostra algo — mas com cores que você não escolheu:

| Gavetas | Cores iniciais |
|---|---|
| 0 | preto (cor de fundo) |
| 1, 2, 3 (`PAL0` de fundo) | branco, cinza, cinza-escuro — por isso o texto com `PAL0` sai branco |
| 17, 18, 19 (`PAL0` de sprite) | branco, vermelho, laranja |
| 21, 22, 23 (`PAL1` de sprite) | âmbar, verde, marrom |

## 4. As cores: a paleta mestra

Cada cor do catálogo é um número de `0x00` a `0xFF`, escrito em hexadecimal com **dois dígitos**: o **primeiro escolhe a matiz** e o **segundo a luminosidade** (0 = quase preto, 8 = cor viva, F = quase branco).

| 1º dígito | Matiz | 1º dígito | Matiz |
|---|---|---|---|
| `0` | cinzas (`0x00` preto … `0x0F` branco) | `8` | verde-água |
| `1` | vermelho | `9` | ciano |
| `2` | laranja | `A` | azul-céu |
| `3` | âmbar | `B` | azul |
| `4` | amarelo | `C` | anil |
| `5` | lima | `D` | violeta |
| `6` | verde-claro | `E` | magenta |
| `7` | verde | `F` | rosa |

Exemplos: `0x17` = vermelho vivo (é o que vale `RED`); `0x13` = vermelho escuro; `0x1C` = vermelho claro. Para um personagem com sombra, escolha **a mesma matiz com luminosidades diferentes**: `0x27` (laranja), `0x24` (laranja escuro), `0x2B` (laranja claro).

As constantes prontas de `wakatta.h` são: `BLACK DARK_GRAY GRAY LIGHT_GRAY WHITE DARK_RED RED ORANGE BROWN AMBER YELLOW LIME GREEN DARK_GREEN TEAL CYAN SKY BLUE DARK_BLUE INDIGO VIOLET MAGENTA PINK`. Para ver todas as 256 cores, abra a aba **Paleta e tiles** da IDE ou o exemplo Assembly **11**.

## 5. O desenho: 64 caracteres de `'0'` a `'3'`

`tile_from_text` e `sprite_from_text` recebem o desenho como **texto**: 8 linhas de 8 caracteres, de cima para baixo e da esquerda para a direita.

```c
sprite_from_text(1,
    "00333300"      /* linha 0 (a de cima)  */
    "03111130"      /* linha 1              */
    "31112123"      /* linha 2: os olhos (2) */
    "31111113"
    "31111223"      /* linha 4: a boca (2)  */
    "31111113"
    "03111130"
    "00300300");    /* linha 7 (a de baixo): os pés */
```

- Em C, **textos escritos lado a lado viram um texto só**: `"0033" "3300"` é o mesmo que `"00333300"`. Por isso dá para escrever uma linha do desenho por linha do código — fica parecido com a figura.
- São **exatamente 64 caracteres**. Faltando caracteres, a função lê o que estiver depois na memória e o desenho sai errado.
- `'0'` (ou `'.'`) = transparente; `'1'`, `'2'`, `'3'` = as três cores da subpaleta.
- Dica de projeto: use `1` para a cor principal, `2` para os detalhes e `3` para o contorno (ou a sombra). Assim todos os seus desenhos seguem a mesma lógica.

### Dois álbuns de desenhos (não misture!)

A memória de vídeo guarda **dois álbuns** separados, cada um com 256 desenhos numerados de 0 a 255:

| Álbum | Para quê | Como gravar | Como usar | Números livres |
|---|---|---|---|---|
| **Tiles de fundo** | cenário, texto, placar | `tile_from_text(n, …)` | `draw_tile(…, n, …)` | **128 a 255** (0–127 guardam as letras: o tile 65 é a letra `A`) |
| **Tiles de sprite** | personagens e objetos que se movem | `sprite_from_text(n, …)` | `sprite_set(…, n, …)` | todos (0 a 255); por costume começamos no 1 |

O **mesmo número em álbuns diferentes são desenhos diferentes**: `tile_from_text(128, …)` não altera o sprite 128. E o álbum de sprites **não tem letras**: para escrever, use `draw_text`, que trabalha no fundo.

Atenção: `tile_from_text(65, …)` **substitui a letra A** do texto inteiro da tela. Por isso use 128 em diante para os seus tiles de fundo.

## 6. Cada função, parâmetro por parâmetro

### `palette_set(gaveta, cor)` — encher uma gaveta

| Parâmetro | Significado | Valores |
|---|---|---|
| `gaveta` | qual das 32 gavetas da paleta RAM (seção 3) | 0 a 31 |
| `cor` | qual cor do catálogo | `0x00`–`0xFF` ou uma constante (`RED`…) |

```c
palette_set(0, SKY);       /* cor de fundo da tela: azul-céu                  */
palette_set(5, WHITE);     /* fundo PAL1, número 1: texto com PAL1 fica branco */
palette_set(22, ORANGE);   /* sprite PAL1, número 2                            */
```

### `tile_from_text(n, texto)` e `sprite_from_text(n, texto)` — gravar um desenho

| Parâmetro | Significado | Valores |
|---|---|---|
| `n` | número do desenho no álbum (de fundo ou de sprite) | 0 a 255 (fundo: use 128–255) |
| `texto` | os 64 caracteres do desenho | `'0'`–`'3'` |

Gravar um desenho **não mostra nada na tela**: só guarda a figura no álbum. Ela aparece quando alguém a **usa** (`draw_tile` ou `sprite_set`).

### `draw_tile(col, lin, tile, pal)` — colar um tile no cenário

O cenário (tilemap) é uma **grade de células de 8 × 8 pixels**. A tela visível mostra **32 colunas × 30 linhas** de células.

| Parâmetro | Significado | Valores |
|---|---|---|
| `col` | coluna da célula (não é pixel!) | 0 a 31 na tela (o mapa vai até 63) |
| `lin` | linha da célula | 0 a 29 na tela (o mapa vai até 59) |
| `tile` | qual desenho do álbum de **fundo** | 0 a 255 (letras: `'A'`, `' '`…) |
| `pal` | qual subpaleta **de fundo** | `PAL0` a `PAL3` (pode somar `FLIP_H`, `FLIP_V`) |

Para converter: **pixel = célula × 8** e **célula = pixel / 8** (ou `pixel >> 3`). A célula (10, 5) começa no pixel (80, 40).

### `draw_text(col, lin, "TEXTO", pal)` e `draw_number(col, lin, valor, digitos, pal)`

Escrevem usando as letras prontas (os tiles 32 a 95). As letras são desenhadas **só com o número 1**; portanto **a cor do texto é a gaveta do número 1 da subpaleta escolhida**: `PAL0` → gaveta 1, `PAL1` → gaveta 5, `PAL2` → gaveta 9, `PAL3` → gaveta 13. O fundo da letra é transparente (mostra a gaveta 0).

`draw_number(14, 16, 7, 3, PAL0)` escreve `007`: `digitos` é quantos algarismos mostrar (com zeros à esquerda).

### `tilemap_fill(tile, pal)` — preencher o cenário inteiro

`tilemap_fill(' ', PAL0)` coloca o tile "espaço" (vazio) em todas as células: é o jeito de **limpar a tela de tiles**.

### `sprite_set(s, x, y, tile, atrib)` — posicionar um sprite

Um **sprite** é um "adesivo" que pode ficar em qualquer pixel e se mover sem apagar o cenário. Existem **64 vagas** de sprite.

| Parâmetro | Significado | Valores |
|---|---|---|
| `s` | **qual vaga** (qual dos 64 adesivos) | 0 a 63 |
| `x` | posição horizontal, em **pixels**, da borda esquerda | 0 a 255 (fora disso o sprite some) |
| `y` | posição vertical, em pixels, da borda de cima | 0 a 239 (240 ou mais: escondido) |
| `tile` | **qual desenho** do álbum de **sprites** | 0 a 255 |
| `atrib` | subpaleta de sprite + efeitos | `PAL0`–`PAL3`, somados a `FLIP_H`, `FLIP_V`, `BEHIND` |

A confusão mais comum é entre `s` e `tile`:

- `tile` é o **carimbo** (o desenho).
- `s` é **o adesivo** que recebe aquele carimbo.

Vários sprites podem usar o mesmo desenho: no Pong, a raquete são 3 sprites (vagas 0, 1, 2) com o mesmo tile 1; no exemplo 09, 16 sprites usam os tiles 1 e 2. E se dois sprites ocuparem o mesmo lugar, **o de vaga menor fica na frente**.

### O byte de atributo (`atrib`)

    bit:     7        6        5       4  3  2      1  0
           FLIP_V   FLIP_H   BEHIND    (não usados)   subpaleta (0–3)
           espelha  espelha  atrás do                 PAL0, PAL1,
           de cima  esquerda fundo                    PAL2 ou PAL3
           p/ baixo p/ direita

Combine com `|` ("ou" bit a bit), que liga os bits de cada parte:

```c
sprite_set(0, x, y, 1, PAL0);                  /* subpaleta 0, sem efeitos           */
sprite_set(0, x, y, 1, PAL2 | FLIP_H);         /* subpaleta 2, olhando para o outro lado */
sprite_set(0, x, y, 1, PAL1 | FLIP_V | BEHIND);/* de cabeça para baixo, atrás do cenário */
```

`FLIP_H` e `FLIP_V` também valem para tiles de fundo: `draw_tile(5, 5, 128, PAL1 | FLIP_H)`.

### `sprites_clear()`, `sprite_hide(s)`, `wait_vblank()`, `sprite_update()`

- `sprites_clear()` esconde os 64 sprites. Chame **uma vez no começo**: ao ligar, as vagas não estão garantidamente vazias para o seu programa.
- `sprite_hide(s)` esconde só a vaga `s` (por exemplo, um inimigo derrotado).
- `sprite_set` **não desenha na hora**: ele anota a posição numa lista na RAM (endereços `$0200`–`$02FF`). A lista inteira é enviada ao vídeo de uma vez em `wait_vblank()` — que também **espera o próximo quadro** (1/60 s). Por isso todo laço de jogo termina com `wait_vblank()`.
- `sprite_update()` envia a lista sem esperar. Use-a se o programa **não** tiver laço com `wait_vblank()` (por exemplo, um programa que só mostra um sprite parado e termina).

### `video_mode(camadas)` — ligar as camadas

| Constante | Camada |
|---|---|
| `MODE_BITMAP` | desenho pixel a pixel (`draw_pixel`, `draw_rect`, `screen_clear`) |
| `MODE_TILES` | cenário de tiles e texto |
| `MODE_SPRITES` | sprites |
| `MODE_ALL` | as três (é assim que a máquina liga) |

Some com `|`: `video_mode(MODE_TILES | MODE_SPRITES)` é o modo típico de jogo. **Se esquecer `MODE_SPRITES`, nenhum sprite aparece.**

## 7. Seguindo um pixel do código até a tela

Vamos rastrear **um único pixel** do programa abaixo:

```c
palette_set(22, ORANGE);                 /* (4) gaveta 22 = laranja (0x27)   */
sprite_from_text(1,
    "00000000" "00000000"
    "00000200" "00000000"                /* (1) linha 2, coluna 5: número 2 */
    "00000000" "00000000" "00000000" "00000000");
sprite_set(0, 100, 50, 1, PAL1);         /* (2) vaga 0, em (100,50), desenho 1, subpaleta 1 */
```

1. No desenho 1, a linha 2, coluna 5 tem o número **2**.
2. O sprite 0 usa o desenho 1 com a subpaleta de sprite **1** (`PAL1`), na posição (100, 50).
3. Gaveta = 16 + 4 × 1 + 2 = **22**.
4. A gaveta 22 contém `ORANGE` (`0x27`: matiz 2 = laranja, luminosidade 7).
5. Resultado: o pixel da tela em **(100 + 5, 50 + 2) = (105, 52)** fica laranja.

Troque `PAL1` por `PAL0` e o mesmo pixel passa a usar a gaveta 16 + 0 + 2 = 18. Troque o `'2'` por `'3'` e ele usa a gaveta 23. É sempre a mesma conta.

O mesmo vale para o fundo: `draw_tile(10, 5, 128, PAL2)` com um pixel `'3'` usa a gaveta 4 × 2 + 3 = **11**.

## 8. Camadas e transparência

A tela é montada **de trás para a frente**:

    1. cor de fundo (gaveta 0)
    2. camada bitmap (pixels de draw_pixel/draw_rect; a cor 0 é transparente)
    3. cenário de tiles (o número 0 é transparente)
    4. sprites (o número 0 é transparente; vaga menor na frente)

- Onde o desenho tem `0`, você vê a camada de trás.
- `BEHIND` no atributo coloca o sprite **atrás** dos pixels não transparentes do cenário (para passar atrás de um arbusto, por exemplo).
- `screen_clear(cor)` pinta a camada bitmap **e** a gaveta 0. Em jogos com tiles costuma-se usar só `palette_set(0, cor)` e `video_mode(MODE_TILES | MODE_SPRITES)`.

## 9. Roteiro de aula ao vivo: o primeiro sprite do zero

Objetivo: em cerca de 50 minutos, sair de uma tela vazia até um personagem animado que anda sobre um chão de tiles, troca de cor e olha para os lados. **Cada passo compila e roda**: depois de digitar, clique em **⚙ Compilar** e em **▶ Executar** (e clique na tela antes de usar o teclado).

Preparação: na IDE, modo **C**, botão **Novo**. Apague o modelo e siga os passos.

### Passo 0 — o esqueleto de todo jogo

```c
#include <wakatta.h>

int main() {
    while (1) {          /* repete para sempre: o laço de jogo */
        wait_vblank();   /* espera o próximo quadro (1/60 de segundo) */
    }
    return 0;
}
```

**Na tela:** preto (a cor inicial da gaveta 0). **Explique:** `#include <wakatta.h>` traz as funções e constantes; o programa começa em `main`; um jogo nunca termina — ele repete "ler controle, atualizar, desenhar, esperar" 60 vezes por segundo.

### Passo 1 — ligar as camadas e pintar o céu

Antes do `while`, acrescente:

```c
    video_mode(MODE_TILES | MODE_SPRITES);   /* liga cenário e sprites */
    palette_set(0, SKY);                     /* gaveta 0 = cor de fundo */
```

**Na tela:** tudo azul-céu. **Pergunte à turma:** o que acontece com `palette_set(0, 0x17)`? (vermelho: matiz 1, luminosidade 7). E com `0x13`? (vermelho escuro).

### Passo 2 — encher a subpaleta do personagem

Logo abaixo:

```c
    palette_set(17, YELLOW);   /* sprite PAL0, número 1: corpo    */
    palette_set(18, BLACK);    /* sprite PAL0, número 2: olhos    */
    palette_set(19, BROWN);    /* sprite PAL0, número 3: contorno */
```

**Na tela:** nada muda! **Explique:** encher gavetas não desenha nada — nenhum desenho as usa ainda. Mostre a tabela da seção 3: subpaleta de sprite 0 = gavetas 17, 18, 19. Abra a aba **Paleta e tiles**: as gavetas já mudaram.

### Passo 3 — desenhar com números

```c
    sprite_from_text(1,
        "00333300"
        "03111130"
        "31112123"
        "31111113"
        "31111223"
        "31111113"
        "03111130"
        "00300300");
```

**Na tela:** ainda nada! **Explique:** o desenho foi guardado no **álbum de sprites**, como desenho número 1, mas nenhum sprite o usa. Na aba **Paleta e tiles**, escolha a tabela de sprites e o tile 1 para vê-lo. Peça que identifiquem onde estão os olhos (os `2`) e para que lado o boneco olha (direita).

### Passo 4 — colocar o sprite na tela

Antes do `while`, chame `sprites_clear();`. Dentro do `while`, **antes** do `wait_vblank()`:

```c
        sprite_set(0, 120, 100, 1, PAL0);   /* vaga 0, x=120, y=100, desenho 1, subpaleta 0 */
```

Programa completo até aqui:

```c
#include <wakatta.h>

int main() {
    video_mode(MODE_TILES | MODE_SPRITES);
    palette_set(0, SKY);
    palette_set(17, YELLOW);
    palette_set(18, BLACK);
    palette_set(19, BROWN);
    sprite_from_text(1,
        "00333300"
        "03111130"
        "31112123"
        "31111113"
        "31111223"
        "31111113"
        "03111130"
        "00300300");
    sprites_clear();
    while (1) {
        sprite_set(0, 120, 100, 1, PAL0);
        wait_vblank();
    }
    return 0;
}
```

**Na tela:** o boneco amarelo no meio. **Experimentos rápidos com a turma:**

- Troque `PAL0` por `PAL1`: as cores mudam para as gavetas 21–23 (cores iniciais: âmbar, verde, marrom) — o desenho é o mesmo!
- Troque o desenho `1` por `2`: o sprite some (o desenho 2 está vazio).
- Troque a vaga `0` por `5`: nada muda visualmente — a vaga só importa para a ordem (quem fica na frente) e para o limite de 64.
- Troque `y` por `240`: o sprite some (fora da tela).

### Passo 5 — mover com o teclado

Declare as variáveis no começo do `main` (antes de qualquer comando):

```c
    int x;
    int y;
```

Antes do `while`: `x = 120; y = 100;`. Dentro do `while`, antes do `sprite_set`, leia o controle e use `x` e `y`:

```c
        if (key_down(BTN_LEFT)  && x > 0)   x--;
        if (key_down(BTN_RIGHT) && x < 248) x++;
        if (key_down(BTN_UP)    && y > 0)   y--;
        if (key_down(BTN_DOWN)  && y < 200) y++;
        sprite_set(0, x, y, 1, PAL0);
```

**Explique:** `key_down` devolve verdadeiro **enquanto** a tecla está apertada; a cada quadro o boneco anda 1 pixel (60 pixels por segundo). Os limites: 248 = 256 − 8 (largura do sprite), para ele não sair pela direita.

### Passo 6 — trocar de cor sem redesenhar

Encha uma **segunda subpaleta de sprite** (gavetas 21, 22, 23) e guarde a subpaleta atual numa variável:

```c
    char pal;                           /* junto das outras declarações */
    ...
    palette_set(21, CYAN);              /* sprite PAL1, número 1 */
    palette_set(22, BLACK);             /* sprite PAL1, número 2 */
    palette_set(23, BLUE);              /* sprite PAL1, número 3 */
    pal = PAL0;
```

No laço:

```c
        if (key_pressed(BTN_A)) {       /* A = tecla X */
            if (pal == PAL0) pal = PAL1;
            else pal = PAL0;
        }
        sprite_set(0, x, y, 1, pal);
```

**Explique:** `key_pressed` é verdadeiro **só no quadro em que a tecla foi apertada** (senão a cor piscaria 60 vezes por segundo). O desenho é o mesmo; só mudou a legenda.

### Passo 7 — olhar para os lados com `FLIP_H`

Crie `char olhando;` (começa em `0`). Ao andar para a esquerda, `olhando = FLIP_H;`; para a direita, `olhando = 0;`. No `sprite_set`, **junte** subpaleta e espelhamento com `|`:

```c
        if (key_down(BTN_LEFT)  && x > 0)   { x--; olhando = FLIP_H; }
        if (key_down(BTN_RIGHT) && x < 248) { x++; olhando = 0; }
        ...
        sprite_set(0, x, y, 1, pal | olhando);
```

**Explique:** o atributo é um byte; os bits 0–1 guardam a subpaleta e o bit 6 o espelhamento (seção 6). `PAL1 | FLIP_H` = 1 + 64 = 65. O hardware espelha o desenho sem precisarmos de um segundo desenho.

### Passo 8 — um chão de tiles e um texto

Agora o **fundo**. Encha a subpaleta de fundo 0 (gavetas 1–3) para o chão e a gaveta 5 para o texto:

```c
    palette_set(1, GREEN);        /* fundo PAL0, número 1: grama        */
    palette_set(2, DARK_GREEN);   /* fundo PAL0, número 2: grama escura */
    palette_set(3, BROWN);        /* fundo PAL0, número 3: terra        */
    palette_set(5, WHITE);        /* fundo PAL1, número 1: cor do texto */
    tile_from_text(128,           /* álbum de FUNDO, desenho 128: grama */
        "11111111"
        "12111211"
        "22222222"
        "33333333"
        "33233333"
        "33333323"
        "33333333"
        "32333333");
    tile_from_text(129,           /* desenho 129: só terra */
        "33333333"
        "33323333"
        "33333333"
        "32333332"
        "33333333"
        "33332333"
        "33333333"
        "23333333");
    for (col = 0; col < 32; col++) {        /* declare: char col; */
        draw_tile(col, 26, 128, PAL0);      /* linha 26: grama */
        draw_tile(col, 27, 129, PAL0);      /* linhas 27 a 29: terra */
        draw_tile(col, 28, 129, PAL0);
        draw_tile(col, 29, 129, PAL0);
    }
    draw_text(2, 2, "SETAS MOVEM  A TROCA A COR", PAL1);
```

**Explique:** `draw_tile` usa **células** (coluna 0–31, linha 0–29), não pixels. A linha 26 começa no pixel 26 × 8 = 208; por isso o limite de `y` é 200 (208 − 8): o boneco "pisa" na grama. O texto sai branco porque as letras usam o número 1 e escolhemos `PAL1` → gaveta 5.

**Pergunte:** e se o texto usasse `PAL0`? (ficaria verde: gaveta 1). E se trocássemos `palette_set(1, …)` durante o jogo? (a grama e tudo que usa a gaveta 1 mudariam juntos).

### Passo 9 — animação: dois desenhos alternados

Grave um segundo desenho, igual ao primeiro mas com os pés em outra posição:

```c
    sprite_from_text(2,
        "00333300"
        "03111130"
        "31112123"
        "31111113"
        "31111223"
        "31111113"
        "03111130"
        "03000030");      /* só a última linha mudou: os pés */
```

No laço, escolha o desenho: se está andando, alterne entre 1 e 2; parado, use o 1. `animation_play(primeiro, quantos, atraso)` devolve `primeiro`, `primeiro + 1`… trocando a cada `atraso` quadros.

Programa final da aula:

```c
#include <wakatta.h>

int main() {
    int x;
    int y;
    char pal;
    char olhando;
    char andando;
    char desenho;
    char col;

    video_mode(MODE_TILES | MODE_SPRITES);

    /* ---- paleta RAM: as gavetas ---- */
    palette_set(0, SKY);          /* cor de fundo da tela          */
    palette_set(1, GREEN);        /* fundo PAL0: grama e terra      */
    palette_set(2, DARK_GREEN);
    palette_set(3, BROWN);
    palette_set(5, WHITE);        /* fundo PAL1: cor do texto       */
    palette_set(17, YELLOW);      /* sprite PAL0: corpo, olhos, contorno */
    palette_set(18, BLACK);
    palette_set(19, BROWN);
    palette_set(21, CYAN);        /* sprite PAL1: a versão azul     */
    palette_set(22, BLACK);
    palette_set(23, BLUE);

    /* ---- álbum de sprites: dois quadros do personagem ---- */
    sprite_from_text(1,
        "00333300"
        "03111130"
        "31112123"
        "31111113"
        "31111223"
        "31111113"
        "03111130"
        "00300300");
    sprite_from_text(2,
        "00333300"
        "03111130"
        "31112123"
        "31111113"
        "31111223"
        "31111113"
        "03111130"
        "03000030");

    /* ---- álbum de fundo: grama e terra ---- */
    tile_from_text(128,
        "11111111"
        "12111211"
        "22222222"
        "33333333"
        "33233333"
        "33333323"
        "33333333"
        "32333333");
    tile_from_text(129,
        "33333333"
        "33323333"
        "33333333"
        "32333332"
        "33333333"
        "33332333"
        "33333333"
        "23333333");

    /* ---- cenário ---- */
    for (col = 0; col < 32; col++) {
        draw_tile(col, 26, 128, PAL0);
        draw_tile(col, 27, 129, PAL0);
        draw_tile(col, 28, 129, PAL0);
        draw_tile(col, 29, 129, PAL0);
    }
    draw_text(2, 2, "SETAS MOVEM  A TROCA A COR", PAL1);

    /* ---- laço de jogo ---- */
    sprites_clear();
    x = 120; y = 200; pal = PAL0; olhando = 0;
    while (1) {
        andando = 0;
        if (key_down(BTN_LEFT)  && x > 0)   { x--; olhando = FLIP_H; andando = 1; }
        if (key_down(BTN_RIGHT) && x < 248) { x++; olhando = 0;      andando = 1; }
        if (key_down(BTN_UP)    && y > 0)   y--;
        if (key_down(BTN_DOWN)  && y < 200) y++;
        if (key_pressed(BTN_A)) {
            if (pal == PAL0) pal = PAL1;
            else pal = PAL0;
        }
        if (andando) desenho = animation_play(1, 2, 8);
        else desenho = 1;
        sprite_set(0, x, y, desenho, pal | olhando);
        wait_vblank();
    }
    return 0;
}
```

### Passo 10 (desafio) — um personagem 16 × 16

Personagens maiores são **vários sprites lado a lado**. Um boneco 16 × 16 são 4 sprites de 8 × 8 (4 desenhos: em cima à esquerda, em cima à direita, embaixo à esquerda, embaixo à direita). Uma função cuida da posição de cada parte:

```c
/* desenhos t, t+1, t+2, t+3 nas vagas s, s+1, s+2, s+3 */
void boneco16(char s, int x, int y, char t, char at) {
    if (at & FLIP_H) {                       /* olhando para a esquerda: */
        sprite_set(s,     x + 8, y,     t,     at);   /* as metades trocam de lado */
        sprite_set(s + 1, x,     y,     t + 1, at);
        sprite_set(s + 2, x + 8, y + 8, t + 2, at);
        sprite_set(s + 3, x,     y + 8, t + 3, at);
    } else {
        sprite_set(s,     x,     y,     t,     at);
        sprite_set(s + 1, x + 8, y,     t + 1, at);
        sprite_set(s + 2, x,     y + 8, t + 2, at);
        sprite_set(s + 3, x + 8, y + 8, t + 3, at);
    }
}
```

Por que trocar as metades? `FLIP_H` espelha **cada** sprite de 8 × 8, mas não troca a posição deles; sem a troca, o boneco ficaria "partido". É a função `sprite16` do WAKATTA BROS ([capítulo 26](26-jogos-passo-a-passo.md)).

## 10. Erros comuns: sintoma → causa → solução

| Sintoma | Causa provável | Solução |
|---|---|---|
| O sprite não aparece | faltou `wait_vblank()` (ou `sprite_update()`) depois do `sprite_set` | termine o laço com `wait_vblank()` |
| O sprite não aparece | `video_mode` sem `MODE_SPRITES` | `video_mode(MODE_TILES \| MODE_SPRITES)` |
| O sprite não aparece | `y` maior que 239, `x` maior que 255 ou negativo | confira os limites |
| O sprite não aparece | usou `tile_from_text` (álbum de fundo) em vez de `sprite_from_text` | sprites usam o álbum de sprites |
| O sprite está com cores "estranhas" | encheu as gavetas 1–3 achando que eram do sprite | sprite `PAL0` usa as gavetas **17–19** |
| Mudei a cor e nada aconteceu | `sprite_set` com `PAL1`, mas `palette_set` nas gavetas 17–19 | `PAL1` de sprite = gavetas **21–23** |
| Uma letra do texto virou um desenho | `tile_from_text` com número menor que 128 | use os números 128 a 255 |
| O desenho está deslocado ou com lixo | o texto do desenho não tem 64 caracteres | conte: 8 linhas de 8 |
| Partes do desenho somem | usou `0` onde queria uma cor | `0` é transparente; use 1, 2 ou 3 |
| O texto sumiu | a cor do número 1 da subpaleta é igual à cor de fundo | confira a gaveta 1, 5, 9 ou 13 |
| O personagem pisca ou some às vezes | mais de 16 sprites na mesma linha horizontal | espalhe os sprites (limite do hardware) |
| A tile aparece na posição errada | passou pixels para `draw_tile` | `draw_tile` usa células: divida por 8 |

## 11. Por baixo dos panos (opcional): como `'0'`–`'3'` viram bytes

Cada número de 0 a 3 cabe em **2 bits**. O hardware guarda o desenho em **dois planos**: o plano 0 com o bit da direita de cada número e o plano 1 com o bit da esquerda. Cada linha de 8 pixels vira 2 bytes; o desenho inteiro, 16 bytes.

| Número | Binário | bit no plano 1 | bit no plano 0 |
|---|---|---|---|
| 0 | `00` | 0 | 0 |
| 1 | `01` | 0 | 1 |
| 2 | `10` | 1 | 0 |
| 3 | `11` | 1 | 1 |

    linha "31112123"   →   plano 0: 1 1 1 1 0 1 0 1 = $F5
                           plano 1: 1 0 0 0 1 0 1 1 = $8B

É isso que `wk_tile_texto` faz em `lib/wakatta.c`: percorre os 64 caracteres, monta os dois bytes de cada linha e os grava na VRAM. `tile_define(n, dados)` recebe diretamente os 16 bytes prontos, como no Assembly (`.BYTE`). O editor da aba **Paleta e tiles** gera os dois formatos.

## 12. Exercícios rápidos

1. Mude o personagem para vermelho mexendo **só** na paleta (sem tocar no desenho).
2. Crie uma terceira subpaleta de sprite (gavetas 25–27) e faça o botão B (tecla Z) escolhê-la.
3. Desenhe uma moeda (desenho 3) e coloque-a na vaga 1 em (60, 200). Qual dos dois fica na frente quando se cruzam? Por quê?
4. Escreva o texto em amarelo sem mudar a cor da grama.
5. Faça o personagem andar com `FLIP_V` quando apertar para cima. O que acontece com os pés?
6. Use `BEHIND` e faça o personagem passar **atrás** da grama (dica: deixe-o descer até `y = 204`).
7. Monte um personagem 16 × 16 com a função `boneco16` do passo 10.
