# 26. Os jogos, passo a passo

O [capítulo 18](18-jogos-explicados.md) resume a ideia de cada jogo. Este capítulo vai **ao código em C**, no detalhe: para cada jogo, um **mapa de recursos** (quais gavetas da paleta, quais desenhos e quais vagas de sprite são usados para quê), a **estrutura** das funções e os **trechos-chave** explicados linha a linha.

Na IDE, no modo **Jogos**, o botão **📖 Explicação** abre a seção do jogo aberto. Se paleta, tiles e sprites ainda são novidade, leia antes o [capítulo 24](24-sprites-tiles-e-paletas.md) — em especial a tabela das 32 gavetas:

| Subpaleta | Fundo (tiles, texto): gavetas dos números 1, 2, 3 | Sprites: gavetas dos números 1, 2, 3 |
|---|---|---|
| `PAL0` | 1, 2, 3 | 17, 18, 19 |
| `PAL1` | 5, 6, 7 | 21, 22, 23 |
| `PAL2` | 9, 10, 11 | 25, 26, 27 |
| `PAL3` | 13, 14, 15 | 29, 30, 31 |

A gaveta 0 é a cor de fundo da tela. O texto usa sempre o **número 1** da subpaleta.

## Anatomia comum a todos os jogos

Os nove jogos seguem o mesmo esqueleto. Entendê-lo uma vez ajuda a ler todos:

```c
int main() {
    graficos();                     /* 1) paleta e desenhos: UMA vez */
    while (1) {                     /* 2) o console nunca desliga */
        /* 3) tela de título: espera START */
        while (!key_pressed(BTN_START)) wait_vblank();
        /* 4) uma partida: jogar() devolve como terminou */
        jogar();
        /* 5) fim de jogo: espera START e volta ao título */
    }
    return 0;
}
```

- **`graficos()`** chama `video_mode`, todos os `palette_set` e todos os `tile_from_text`/`sprite_from_text`. Os desenhos ficam na memória de vídeo durante o jogo inteiro.
- **Esperar START**: `while (!key_pressed(BTN_START)) wait_vblank();` — "enquanto START **não** foi apertado, espere mais um quadro". O `wait_vblank()` dentro do laço é essencial: sem ele o programa ficaria girando sem deixar o quadro terminar.
- **`jogar()`** contém o **laço de jogo** — ler controles, atualizar, desenhar, `wait_vblank()` — e devolve (com `return`) se o jogador venceu ou perdeu.
- **Pausa**, presente em quase todos:

```c
if (key_pressed(BTN_START)) {
    draw_text(13, 14, "PAUSA", PAL0);
    wait_vblank();                                   /* deixa o quadro passar...         */
    while (!key_pressed(BTN_START)) wait_vblank();   /* ...e espera um NOVO aperto       */
    draw_text(13, 14, "     ", PAL0);                /* apaga escrevendo espaços         */
}
```

  O primeiro `wait_vblank()` existe porque `key_pressed` continua verdadeiro durante o quadro em que START foi apertado; sem ele, a pausa terminaria no mesmo instante.
- **Placar (HUD)**: uma função `hud()` redesenha os números com `draw_number`. Ela só é chamada quando um valor muda — escrever na VRAM custa tempo.
- **"Apagar" um tile** = desenhar o tile espaço (`' '`) por cima. **Esconder um sprite** = `sprite_hide(vaga)`.

## 1. Pong {#jogo-01}

**Como jogar:** ↑/↓ movem a raquete esquerda; START começa e pausa. Quem fizer 7 pontos vence. Se o controle 2 for usado, ele assume a raquete direita.

### Mapa de recursos

| Recurso | Uso |
|---|---|
| gaveta 0 = `BLACK` | fundo da tela |
| gavetas 1, 2 (`PAL0` de fundo) = branco, cinza | textos, placar e a rede |
| gaveta 17 (`PAL0` de sprite, número 1) = branco | raquetes e bola |
| tile de fundo 128 | um traço da rede (número 1) |
| desenho de sprite 1 | pedaço de raquete (8 × 8) |
| desenho de sprite 2 | bola |
| vagas 0, 1, 2 | raquete esquerda (3 pedaços empilhados) |
| vagas 3, 4, 5 | raquete direita |
| vaga 6 | bola |

### Variáveis globais

`bx, by` (posição da bola), `vx, vy` (velocidade da bola, em pixels por quadro), `p1, p2` (o **topo** de cada raquete), `pontos1, pontos2`, `humano2` (1 se o controle 2 está jogando).

### Estrutura

| Função | O que faz |
|---|---|
| `desenhar_raquete(s, x, y)` | posiciona 3 sprites (vagas `s`, `s+1`, `s+2`) um embaixo do outro: uma raquete de 8 × 24 |
| `placar()` | escreve os dois placares (1 dígito cada) |
| `sacar(direcao)` | põe a bola no centro e sorteia se ela sobe ou desce |
| `preparar_graficos()` | paleta, desenhos, limpa tilemap e sprites |
| `tela_titulo()` | textos, espera START, desenha a rede (coluna 15, linhas 3 a 29) |
| `jogar()` | o laço de jogo; devolve 1 ou 2 (quem venceu) |

### O laço de jogo, passo a passo

1. **Pausa** (padrão comum).
2. **Jogador 1**: `if (key_down(BTN_UP) && p1 > 24) p1 -= 3;` — sobe 3 pixels por quadro, sem invadir o placar (y < 24).
3. **Jogador 2 ou CPU**: `if (PAD2) humano2 = 1;` — `PAD2` é o registrador do controle 2; qualquer botão apertado ativa o modo de 2 jogadores. Senão, a CPU só se move **quando a bola vem em sua direção** (`vx > 0`) e mais devagar (2 pixels) que o jogador: por isso é possível ganhar dela.
4. **Bola**: `bx += vx; by += vy;` e quica no topo (24) e na base (224), invertendo `vy` e tocando um som curto.
5. **Rebatida**:

```c
if (vx < 0 && collision_check(bx, by, 8, 8, 16, p1, 8, ALTURA_RAQ)) {
    vx = -vx; if (vx < 5) vx++;           /* inverte e acelera um pouco */
    vy = (by - p1 - 8) / 4;               /* ângulo depende do ponto de contato */
    if (vy == 0) vy = 1;
    sound_play(CH_PULSE1, 600, 12, 4);
}
```

   A bola (8 × 8) é comparada com o retângulo da raquete esquerda (x = 16, largura 8, altura 24). `vx < 0` garante que só rebate quem vem **na direção** da raquete. O ângulo: `by - p1` é a distância entre a bola e o topo da raquete (−7 a 23); subtraindo 8 e dividindo por 4, a bola sai para cima se bateu na parte de cima e para baixo se bateu embaixo.
6. **Ponto**: a bola passou de `bx < 0` ou `bx > 248` → soma ponto, toca um som, saca de novo e espera meio segundo (`delay_frames(30)`).
7. **Desenho**: `desenhar_raquete(0, 16, p1)`, `desenhar_raquete(3, 232, p2)`, `sprite_set(6, bx, by, 2, 0)` e `wait_vblank()`.

### Experimente

- Mude `ALTURA_RAQ` para 16 e use só 2 sprites por raquete.
- Deixe a CPU mais difícil: velocidade 3 em vez de 2.
- Dê cores diferentes às raquetes: encha as gavetas 21–23 e use `PAL1` na raquete direita.

## 2. Snake {#jogo-02}

**Como jogar:** as setas mudam a direção; START começa e pausa. Cada fruta faz a cobra crescer e vale 10 pontos.

### Mapa de recursos

Este jogo usa **só tiles** (`video_mode(MODE_TILES)`): a cobra é desenhada no cenário, célula por célula.

| Subpaleta de fundo | Gavetas | Cores (números 1, 2, 3) | Usada por |
|---|---|---|---|
| — | 0 | `0x72` (verde-escuro) | fundo da tela |
| `PAL0` | 1, 2, 3 | branco, amarelo, preto | textos e placar |
| `PAL1` | 5, 6, 7 | lima, verde (`0x75`), preto | cobra (corpo e cabeça) |
| `PAL2` | 9, 10, 11 | vermelho, verde, branco | fruta (vermelha, folha verde, brilho branco) |
| `PAL3` | 13, 14, 15 | marrom, laranja, preto | muro |

| Tile de fundo | Constante | Desenho |
|---|---|---|
| `' '` (32) | `T_VAZIO` | espaço (vazio) |
| 128 | `T_CORPO` | gomo do corpo |
| 129 | `T_CABECA` | cabeça (olhos com número 3 = preto) |
| 130 | `T_FRUTA` | fruta |
| 131 | `T_MURO` | tijolos |

### A ideia principal: a tela é o mapa

Para saber o que há numa célula, o jogo **lê o tile da memória de vídeo**:

```c
char tile_em(char col, char lin) {
    return vram_read(0x2000 + (lin << 6) + col);
}
```

O tilemap começa no endereço `$2000` da VRAM e tem 64 colunas por linha: a célula (col, lin) fica em `$2000 + lin × 64 + col`. `lin << 6` é o mesmo que `lin × 64` (deslocar 6 bits = multiplicar por 2⁶), só que mais rápido.

### O corpo: uma fila circular

```c
char cx[MAXC];   /* coluna de cada gomo */
char cy[MAXC];   /* linha de cada gomo  */
int cabeca;      /* índice da cabeça    */
int cauda;       /* índice da cauda     */
```

A cada passo, a cabeça **avança uma posição** no vetor e a cauda também (a não ser que a cobra tenha comido). Quando um índice chega a `MAXC`, volta a 0 — por isso "circular". Assim, mover a cobra custa sempre o mesmo, seja ela de 4 ou de 300 gomos: só a cabeça é desenhada e só a cauda é apagada.

### O laço, passo a passo

1. **Lê o controle em todo quadro**, mas só guarda a *próxima* direção (`ndx`, `ndy`). A condição `dy == 0` impede de voltar para dentro de si mesma (só se vira para cima/baixo quando se está andando na horizontal).
2. **Direção 255 = −1**: `ndy = 255` e depois `ny = cy[cabeca] + dy`. Como `char` tem 8 bits, 15 + 255 = 270, que "dá a volta" e vira 14. É o estouro do exemplo C 02 usado de propósito.
3. **Velocidade**: `espera` conta quadros; a cobra só anda quando chega a 0, a cada `vel` quadros (começa em 8; diminui a cada 50 pontos).
4. **Colisão**: `t = tile_em(nx, ny)`. Se for muro ou corpo, `return 0` (fim).
5. **Andar**: o gomo da cabeça antiga vira corpo; a nova cabeça é desenhada em `(nx, ny)`.
6. **Comeu?** Se `t == T_FRUTA`, a cauda **não** é apagada (a cobra cresce) e uma nova fruta é sorteada em `nova_fruta()` — que repete o sorteio (`do … while`) até achar uma célula vazia. Se não comeu, apaga a cauda com `T_VAZIO` e avança `cauda`.

### Experimente

- Mude a cor da cobra mexendo só nas gavetas 5 e 6.
- Faça a cobra começar mais rápida (`vel = 5`).
- Crie uma fruta dourada (outra subpaleta, `PAL0` por exemplo) que vale 50 pontos.

## 3. Breakout {#jogo-03}

**Como jogar:** ←/→ movem a raquete; A (ou ↑) lança a bola; START pausa. 3 vidas.

### Mapa de recursos

| Subpaleta | Gavetas | Cores | Usada por |
|---|---|---|---|
| — | 0 | `0x01` (quase preto) | fundo |
| `PAL0` fundo | 1, 2, 3 | branco, cinza, cinza-escuro | textos, placar, paredes |
| `PAL1` fundo | 5, 6, 7 | `0x17`, `0x1B`, `0x13` (vermelhos) | tijolos das linhas 5 e 6 |
| `PAL2` fundo | 9, 10, 11 | `0x37`, `0x3B`, `0x33` (âmbar) | tijolos das linhas 7 e 8 |
| `PAL3` fundo | 13, 14, 15 | `0x77`, `0x7B`, `0x73` (verdes) | tijolos das linhas 9 e 10 |
| `PAL0` sprite | 17, 18, 19 | branco, ciano, azul | bola e raquete |

Repare na regra das cores dos tijolos: **número 1 = cor viva** (`x7`), **número 2 = brilho** (`xB`, mais claro) e **número 3 = sombra** (`x3`, mais escuro). Um único par de desenhos (128 e 129) gera tijolos de 3 cores só trocando a subpaleta.

| Recurso | Uso |
|---|---|
| tiles 128 e 129 | metades esquerda e direita de um tijolo (16 × 8) |
| tile 130 | parede |
| desenho de sprite 1 | bola |
| desenhos 2, 3, 4 | raquete: ponta esquerda, meio, ponta direita |
| vaga 0 | bola |
| vagas 1 a 4 | raquete (2, 3, 3, 4 lado a lado: 32 pixels) |

### Montar a fase

```c
for (l = 5; l < 11; l++) {
    pal = 1 + (l - 5) / 2;                 /* linhas 5,6 → 1; 7,8 → 2; 9,10 → 3 */
    for (c = 1; c < 31; c = c + 2) {       /* de 2 em 2 colunas: cada tijolo tem 2 tiles */
        if (fase > 1 && ((c + l) & 3) == 0) continue;   /* fase 2+: buracos */
        draw_tile(c, l, T_TIJ_E, pal);
        draw_tile(c + 1, l, T_TIJ_D, pal);
        restantes++;
    }
}
```

Aqui a subpaleta é **calculada**: a variável `pal` vale 1, 2 ou 3 conforme a linha. Isso mostra que `PAL1` etc. são apenas números.

### Bateu num tijolo? Pixel → célula

```c
char acertou(int px, int py) {
    c = px >> 3; l = py >> 3;                        /* pixel → célula (÷ 8) */
    t = vram_read(0x2000 + (l << 6) + c);            /* que tile está lá? */
    if (t == T_TIJ_D) { c--; t = T_TIJ_E; }          /* metade direita → volta à esquerda */
    if (t != T_TIJ_E) return 0;                      /* não é tijolo */
    draw_tile(c, l, ' ', PAL0);                      /* apaga as duas metades */
    draw_tile(c + 1, l, ' ', PAL0);
    restantes--;
    pontos += 10 * (11 - l);                         /* tijolos mais altos valem mais */
    ...
}
```

### Mover um eixo de cada vez

O laço move a bola primeiro na horizontal (`bx += vx`) e testa colisão; depois na vertical (`by += vy`) e testa de novo. Assim o jogo **sabe de que lado bateu**: se a colisão aconteceu no movimento horizontal, inverte `vx`; no vertical, inverte `vy`. O ponto testado é a borda da bola na direção do movimento (`bx + 6` indo para a direita, `bx + 1` indo para a esquerda).

### A raquete escolhe o ângulo

`cx = bx + 3 - rx` é onde o centro da bola tocou a raquete (0 a 32). Quatro faixas de 8 pixels dão `vx` = −3, −2, 2 ou 3: bater na ponta manda a bola mais inclinada.

### Experimente

- Troque as cores dos tijolos só pelas gavetas 5–15.
- Faça a raquete mais larga (mais uma vaga com o desenho 3).
- Crie uma fase 3 com outro padrão de buracos.

## 4. Invasores {#jogo-04}

**Como jogar:** ←/→ movem; A atira; START pausa. Destrua as 40 naves antes que cheguem ao chão.

### Mapa de recursos

| Subpaleta | Gavetas | Cores | Usada por |
|---|---|---|---|
| — | 0 | preto | fundo |
| `PAL0` fundo | 1, 2, 3 | branco, amarelo, cinza | placar, textos, explosão |
| `PAL1` fundo | 5, 6, 7 | magentas | naves tipo A (10 pontos) |
| `PAL2` fundo | 9, 10, 11 | verde-águas | naves tipo B (20 pontos) |
| `PAL3` fundo | 13, 14, 15 | limas | naves tipo C (30 pontos) e chão |
| `PAL0` sprite | 17, 18, 19 | cianos | nave do jogador |
| `PAL1` sprite | 21, 22, 23 | vermelho, amarelo, branco | tiros e disco bônus |

| Recurso | Uso |
|---|---|
| tiles 128–129, 130–131, 132–133 | naves A, B e C (cada uma = 2 tiles, 16 × 8) |
| tile 134, 135 | chão, explosão |
| desenhos de sprite 1, 2 | jogador (metades esquerda e direita) |
| desenho 3, 4 | tiro do jogador, tiro inimigo |
| desenhos 5, 6 | disco bônus |
| vagas 0, 1 | jogador · vaga 2: tiro · vagas 4–6: tiros inimigos · vagas 7, 8: disco |

### A grande ideia: as naves estão no **cenário**, não em sprites

40 naves × 2 sprites = 80 sprites — mais do que as 64 vagas, e muito mais que 16 por linha. A solução: desenhar a formação no **tilemap** e mover **o cenário inteiro** com a rolagem de hardware:

```c
scroll_set((512 - ox) & 511, 0);
```

`ox` é quanto a formação andou para a direita (−24 a 24). Mover a "câmera" para a **esquerda** faz o cenário parecer ir para a **direita**: por isso `512 - ox`. Duas escritas em registradores movem 40 naves!

O placar não pode rolar junto: `split_set(8)` deixa a primeira linha de células (8 pixels) parada. O chão também rola, mas como é um padrão repetido, ninguém percebe.

### A cor de cada nave vem da linha

```c
void desenhar_nave(char c, char l, char linha_mapa) {
    t = tipo_da_linha(l);      /* fileira 0 → tipo 2; fileiras 1-2 → tipo 1; 3-4 → tipo 0 */
    draw_tile(COL0 + c * 3,     linha_mapa, T_NAVE + t * 2,     t + 1);
    draw_tile(COL0 + c * 3 + 1, linha_mapa, T_NAVE + t * 2 + 1, t + 1);
}
```

O tipo escolhe **o desenho** (`T_NAVE + t * 2`, ou seja, 128, 130 ou 132) **e a subpaleta** (`t + 1`, ou seja, `PAL1`, `PAL2` ou `PAL3`). Cada nave ocupa 3 colunas (2 de desenho + 1 de espaço).

### Converter o tiro em "qual nave"

O tiro é um sprite (coordenadas de **tela**), mas as naves estão no **mapa**, que está deslocado `ox` pixels:

```c
wx = sx - ox;                                  /* tela → mapa */
col = wx >> 3; lin = sy >> 3;                  /* pixel → célula */
if (((lin - topo) & 1) != 0) return 0;         /* linha vazia entre fileiras */
c = (col - COL0) / 3;                          /* qual coluna de naves */
if ((col - COL0) % 3 == 2 || c >= COLS) return 0;   /* espaço entre naves */
l = (lin - topo) >> 1;                         /* qual fileira */
```

O vetor `vivo[l * COLS + c]` diz se a nave ainda existe (um vetor 1D usado como tabela 2D: linha × largura + coluna).

### Descer a formação

Quando `ox` passa de ±24, a direção inverte e `descer()` redesenha cada nave **uma célula abaixo** e apaga a de cima — começando pela fileira de baixo para não apagar o que acabou de desenhar. Quanto menos naves restam, menor `ritmo = restam / 5 + 1`, e mais rápida a formação.

### Tiros inimigos: posição 300 = "livre"

`ey[i] = 300` (fora da tela) marca um tiro disponível. `inimigo_atira()` procura uma vaga livre, sorteia uma coluna e acha a nave viva **mais baixa** dela.

### Experimente

- Troque as cores das três fileiras mexendo só nas gavetas 5–15.
- Faça 6 fileiras (`LINS 6`; ajuste o limite de chegada ao chão).
- Mude `split_set(8)` para `split_set(0)` e veja o placar tremer junto com as naves.

## 5. Labirinto {#jogo-05}

**Como jogar:** as setas movem; pegue a chave e chegue à porta antes de o tempo acabar. Cada fase tem um labirinto novo.

### Mapa de recursos

| Subpaleta | Gavetas | Cores | Usada por |
|---|---|---|---|
| — | 0 | `0x02` (cinza muito escuro) | fundo |
| `PAL0` fundo | 1, 2, 3 | anis (`0xC5`, `0xC9`, `0xC2`) | parede |
| `PAL1` fundo | 5, 6, 7 | cinzas escuros | chão |
| `PAL2` fundo | 9, 10, 11 | amarelo, âmbar, branco | chave **e todos os textos** (número 1 = amarelo) |
| `PAL3` fundo | 13, 14, 15 | branco, amarelo, vermelho | porta |
| `PAL0` sprite | 17, 18, 19 | `0x2B`, `0xF7`, preto | jogador (pele, roupa, olhos) |

Tiles de fundo: 128 parede, 129 chão, 130 chave, 131 porta. Sprite: desenho 1 na vaga 0. Note que os textos usam `PAL2`: amarelos, pois as letras usam o número 1 → gaveta 9.

### O mapa: células e paredes

O labirinto tem 15 × 13 **células**. Entre duas células vizinhas há uma **parede**. No mapa de tiles (31 × 27), a célula (x, y) fica no tile (2x + 1, 2y + 1) e as posições pares são paredes:

    tile:  0 1 2 3 4 5 6
       0   # # # # # # #
       1   # C # C # C #      C = célula (sempre aberta no fim)
       2   # # # # # # #      # = parede (aberta se o algoritmo passar por ali)
       3   # C # C # C #

`mapa[]` guarda 1 (parede) ou 0 (livre) para cada tile, num vetor 1D: `mapa[linha * MW + coluna]`.

### Gerar: busca em profundidade com pilha

```c
while (topo >= 0) {
    c = pilha[topo];                     /* célula atual = topo da pilha */
    x = c % CW; y = c / CW;              /* número da célula → (x, y) */
    nv = 0;                              /* lista os vizinhos ainda fechados */
    if (x > 0 && mapa[(2 * y + 1) * MW + 2 * x - 1]) viz[nv++] = c - 1;
    ...
    if (nv == 0) { topo--; continue; }   /* beco sem saída: volta (desempilha) */
    escolha = viz[random_range(nv)];     /* sorteia um vizinho */
    /* abre a parede entre as duas células e a nova célula */
    ...
    topo++;
    pilha[topo] = escolha;               /* avança (empilha) */
}
```

1. Começa com **tudo parede** e a célula 0 aberta.
2. Da célula no topo da pilha, procura vizinhos ainda não visitados. A verificação olha a célula vizinha no mapa: se ainda é parede (1), ninguém passou por lá.
3. Sorteia um, **abre a parede do meio** e a célula, e empilha.
4. Se não há vizinhos, desempilha (volta pelo caminho). Quando a pilha esvazia, todas as células foram visitadas: o labirinto tem exatamente um caminho entre quaisquer duas células.

### Movimento de célula em célula, suave

O jogador tem duas posições: `px, py` (em **células**, o destino) e `sx, sy` (em **pixels**, onde o sprite está). Só aceita um novo comando quando o sprite chegou ao destino (`sx == alvo_x && sy == alvo_y`); enquanto isso, anda 2 pixels por quadro em direção a ele. Resultado: movimento "preso à grade", mas sem saltos.

### Experimente

- Mude as cores das paredes (gavetas 1–3) a cada fase: `palette_set(1, 0x15 + fase * 16)`.
- Dê mais tempo por fase.
- Mostre o tempo em segundos com 3 dígitos.

## 6. Shooter vertical {#jogo-06}

**Como jogar:** setas movem; A atira (segurado = rajada); START pausa. Cápsulas dão tiro duplo.

### Mapa de recursos

| Subpaleta | Gavetas | Cores | Usada por |
|---|---|---|---|
| — | 0 | `0xB0` (azul quase preto) | espaço |
| `PAL0` fundo | 1, 2, 3 | branco, azuis | estrelas e placar |
| `PAL0` sprite | 17, 18, 19 | branco, ciano, laranja | nave do jogador |
| `PAL1` sprite | 21, 22, 23 | amarelo, branco, laranja | tiros e cápsula |
| `PAL2` sprite | 25, 26, 27 | magentas e lima | inimigo tipo 0 |
| `PAL3` sprite | 29, 30, 31 | âmbar e vermelho | inimigo tipo 1 |

| Recurso | Uso |
|---|---|
| tiles 128, 129, 130 | três tipos de estrela (usam os números 1, 2 e 3) |
| desenhos de sprite 1, 2 | nave (metades) |
| desenho 3 | tiro · desenhos 4 e 5: inimigos dos tipos 0 e 1 · desenho 6: cápsula |
| vagas 0, 1 | nave · vagas 2 a 7: tiros · vagas 10 a 17: inimigos · vaga 20: cápsula |

### Céu infinito com 2 linhas de código

O céu foi desenhado uma vez (260 estrelas sorteadas). Para rolar:

```c
rolagem--; if (rolagem < 0) rolagem = 479;
scroll_set(0, rolagem);
```

O tilemap tem 480 linhas de pixels e "dá a volta": diminuindo `rolagem`, o céu desce sem fim. `split_set(8)` mantém o placar parado.

### Pools de objetos

Tiros e inimigos não são criados nem destruídos: existem **vetores de tamanho fixo** e uma marca de "livre":

```c
for (i = 0; i < MAX_TIROS; i++) {
    if (ty[i] >= 0) { ty[i] -= 6; if (ty[i] < 8) ty[i] = -1; }   /* anda; saiu: livre */
    sprite_set(2 + i, tx[i], ty[i], 3, 1);                        /* ty = -1 esconde */
}
```

`ty[i] < 0` significa "tiro livre". Repare no truque: `sprite_set` com `y` negativo **esconde** o sprite, então nem é preciso um `if`. `atirar()` procura posições livres (1, ou 2 com tiro duplo). `recarga` espaça os disparos: com A segurado, sai um tiro a cada 8 quadros.

### Zigue-zague por tabela

```c
const char SENO[32] = {16, 19, 22, 25, 27, 29, 31, 32, 32, ...};
ix[i] = ibase[i] + SENO[(ifase[i] >> 1) & 31] - 16;
```

Calcular seno seria caro numa CPU de 8 bits; uma **tabela** com 32 valores pré-calculados (de 0 a 32) resolve. `ifase` avança a cada quadro; `>> 1` deixa o movimento duas vezes mais lento; `& 31` faz o índice voltar a 0 depois de 31. Subtraindo 16, o deslocamento vai de −16 a +16.

### A cor do inimigo vem do tipo

`sprite_set(10 + i, ix[i], iy[i], 4 + itipo[i], 2 + itipo[i]);` — o tipo (0 ou 1) escolhe o **desenho** (4 ou 5) **e a subpaleta** (`PAL2` ou `PAL3`).

### Piscar enquanto invencível

`if (invencivel & 4)` é verdadeiro 4 quadros sim, 4 não (o bit 2 do contador liga e desliga enquanto ele diminui): a nave pisca.

### Experimente

- Mude as cores dos inimigos só pelas gavetas 25–31.
- Faça o céu rolar mais rápido (`rolagem -= 2`).
- Aumente `MAX_INIM` para 10 (as vagas 10 a 19 existem).

## 7. Nave na caverna {#jogo-07}

**Como jogar:** segure A (ou ↑) para subir; solte para cair. Pegue cristais e não encoste nas paredes. START começa e pausa.

### Mapa de recursos

| Subpaleta | Gavetas | Cores | Usada por |
|---|---|---|---|
| — | 0 | `0x01` | fundo da caverna |
| `PAL0` fundo | 1, 2, 3 | laranjas escuros (`0x24`, `0x27`, `0x21`) | rocha e bordas |
| `PAL1` fundo | 5, 6, 7 | branco, amarelo, cinza | placar e textos |
| `PAL2` fundo | 9, 10, 11 | azul-céus | cristal |
| `PAL0` sprite | 17, 18, 19 | branco, anil, laranja | nave e chama |

Tiles: 128 rocha, 129 borda do teto, 130 borda do chão, 131 cristal. Sprites: desenhos 1 e 2 = nave (vagas 0 e 1), desenho 3 = chama do motor (vaga 2).

### Caverna infinita: o tilemap como buffer circular

O tilemap tem só 64 colunas (512 pixels). A câmera anda sem parar; a cada 8 pixels percorridos, **uma coluna nova é gerada** na coluna do tilemap que acabou de sair pela esquerda:

```c
camera += vel;
if ((camera & 7) < vel) {                        /* cruzou uma fronteira de 8 pixels */
    gerar_coluna(proxima_col);
    proxima_col = (proxima_col + 1) & 63;        /* 0, 1, ..., 63, 0, 1, ... */
    ...
}
scroll_set(camera & 511, 0);
```

`gerar_coluna(c)` faz um **passeio aleatório** do teto (sobe, desce ou fica) e preenche a coluna: rocha acima do teto, borda, vazio, borda, rocha abaixo do chão. Às vezes coloca um cristal no meio.

### Física em subpixels

```c
if (key_down(BTN_A) || key_down(BTN_UP)) vy -= 3;   /* motor */
else vy += 2;                                        /* gravidade */
y16 += vy;
sy = y16 >> 4;                                       /* posição em pixels */
```

A posição é guardada **multiplicada por 16** (`y16`). Assim a velocidade pode ter "frações de pixel": `vy = 3` significa 3/16 de pixel por quadro. `>> 4` divide por 16 para desenhar. É o truque usado em todos os jogos com gravidade.

### Colisão lendo o cenário

```c
char tile_na_tela(int sx, int sy) {
    wx = (sx + camera) & 511;                     /* tela → mundo */
    return vram_read(0x2000 + ((sy >> 3) << 6) + (wx >> 3));
}
```

Testa 3 pontos da nave: a ponta (cristal ou parede) e dois pontos de trás. Pegar um cristal apaga o tile dele.

### Experimente

- Mude a cor da rocha a cada 100 de distância (gavetas 1–3).
- Gravidade mais forte (`vy += 3`).
- Comece com a caverna mais estreita (`largura = 14`).

## 8. Plataforma {#jogo-08}

**Como jogar:** ←/→ andam; A pula (segure para pular mais alto); START pausa. Pegue todas as moedas para abrir a porta. Duas fases.

### Mapa de recursos

| Subpaleta | Gavetas | Cores | Usada por |
|---|---|---|---|
| — | 0 | `0xA4` (azul-céu escuro) | fundo |
| `PAL0` fundo | 1, 2, 3 | laranjas/terra | blocos `#` |
| `PAL1` fundo | 5, 6, 7 | verdes e marrom | plataformas `=` |
| `PAL2` fundo | 9, 10, 11 | amarelo, amarelo-claro, âmbar | moedas |
| `PAL3` fundo | 13, 14, 15 | branco, cinza, marrom | placar, textos, espinhos, porta |
| `PAL0` sprite | 17, 18, 19 | vermelho, pele, azul-escuro | herói (boné/camisa, pele, calça) |
| `PAL1` sprite | 21, 22, 23 | violetas e preto | besouros |

| Recurso | Uso |
|---|---|
| tiles 128–133 | bloco, plataforma, moeda, porta aberta, espinho, porta fechada |
| desenhos de sprite 1, 2, 3 | herói: cabeça, corpo parado, corpo andando (8 × 16 = 2 sprites) |
| desenhos 4, 5 | besouro, dois quadros de animação |
| vagas 0, 1 | herói (cabeça e corpo) · vagas 2 a 5: besouros |

### A fase é um texto

```c
const char FASE1[] =
    "################################"
    "#..............................#"
    ...
```

Cada caractere é uma célula: `#` bloco, `=` plataforma, `o` moeda, `D` porta, `^` espinho, `P` início do herói, `B` besouro. **Desenhar uma fase nova é editar texto.** `carregar_fase()` percorre o texto, copia para `mapa[]` (na RAM, porque moedas somem) e desenha o tile e a subpaleta de cada letra. `P` e `B` não viram tiles: guardam posições iniciais.

### Sólido ou não?

```c
char solido(int x, int y) {               /* (x, y) em pixels da tela */
    if (x < 0 || x > 255) return 1;        /* bordas da tela: parede */
    y = (y >> 3) - OY;                     /* pixel → linha do mapa (o mapa começa na linha 3) */
    ...
    t = mapa[y * L + (x >> 3)];
    return t == '#' || t == '=';
}
```

O jogo consulta o **vetor `mapa`** (não a VRAM): é mais rápido e não depende do desenho.

### Andar: testar os cantos

Antes de mover para `nx`, o jogo testa 6 pontos da caixa do herói (8 × 16): os cantos de cima, do meio e de baixo, dos dois lados. Só anda se nenhum estiver em algo sólido.

### Pular e cair

```c
if (key_pressed(BTN_A) && no_chao) pvy = PULO;      /* -58: impulso para cima */
if (!key_down(BTN_A) && pvy < -20) pvy = -20;       /* soltou cedo: corta a subida */
pvy += GRAVIDADE; if (pvy > 64) pvy = 64;           /* gravidade e velocidade máxima */
py16 += pvy;                                        /* posição × 16 (subpixels) */
```

Ao cair sobre algo sólido, a posição é **alinhada ao topo da célula**: `py = ((py + 16) & 0xFFF8) - 16`. O `& 0xFFF8` zera os 3 últimos bits, arredondando para baixo até um múltiplo de 8 (o início de uma célula).

### O herói olha para os lados

`olhando` vale `FLIP_H` ou 0, e vai direto no atributo: `sprite_set(0, px, py, 1, olhando)`. Como o herói tem só 8 de largura, basta espelhar (não há metades para trocar). O corpo alterna entre os desenhos 2 e 3 enquanto anda: `(passo & 8) ? 3 : 2`.

### Besouros: subpaleta + espelho no mesmo atributo

```c
sprite_set(2 + i, bx[i], by[i], 4 + ((timer() >> 3) & 1), (bdir[i] ? 0 : FLIP_H) | 1);
```

- desenho: 4 ou 5, trocando a cada 8 quadros (animação);
- atributo: `| 1` = subpaleta de sprite 1 (gavetas 21–23) **combinada** com `FLIP_H` quando anda para a esquerda.

O besouro vira se houver parede à frente **ou se o chão acabar** (`!solido(…, by[i] + 8)`). Encostar nele mata; cair sobre ele (`pvy > 0` e herói acima) o derrota.

### Experimente

- Desenhe uma terceira fase (copie `FASE2`, edite e ajuste `carregar_fase`).
- Pulo mais alto (`PULO -70`) ou gravidade de Lua (`GRAVIDADE 1`).
- Besouros vermelhos: só as gavetas 21–23.

## 9. JOSÉ BROS {#jogo-09}

**Como jogar:** ←/→ andam; B (Z) segurado corre; A pula (segure para ir mais alto); START pausa. Chegue ao mastro.

O arquivo `games/09-jose-bros.c` é **gerado** a partir de `tools/jose-bros/modelo.c` (veja o [capítulo 19](19-jose-bros.md)). Para estudar, leia o `.c` pela IDE; para alterar permanentemente, edite o modelo.

### Mapa de recursos

| Subpaleta | Gavetas | Cores | Usada por |
|---|---|---|---|
| — | 0 | `SKY` | céu |
| `PAL0` fundo | 1, 2, 3 | laranjas (`0x2A`, `0x26`, `0x22`) | chão e tijolos |
| `PAL1` fundo | 5, 6, 7 | amarelo, âmbar, marrom | bloco W e moedas |
| `PAL2` fundo | 9, 10, 11 | verdes | grama, arbusto, mastro |
| `PAL3` fundo | 13, 14, 15 | branco, azul-claro, cinza | nuvens, placar, textos |
| `PAL0` sprite | 17, 18, 19 | vermelho, pele, azul | José (faixa, pele, macacão) |
| `PAL1` sprite | 21, 22, 23 | violeta, branco, preto | Cogumau |
| `PAL2` sprite | 25, 26, 27 | âmbar e amarelos | moeda que salta do bloco |
| `PAL3` sprite | 29, 30, 31 | amarelo, branco, verde | bandeira do mastro |

Desenhos de sprite: 1–4 José parado, 5–8 andando, 9–12 pulando, 13–16 Cogumau, 17–20 Cogumau achatado, 21 moeda, 22–23 bandeira. Cada personagem 16 × 16 usa **4 desenhos seguidos** (em cima à esquerda, em cima à direita, embaixo à esquerda, embaixo à direita).

| Vagas | Uso |
|---|---|
| 0 a 3 | José (vaga 0 é a de menor número: ele fica na frente de tudo) |
| 5, 6 | bandeira (só na vitória) |
| 7 | moeda saltando |
| 8 a 23 | 4 Cogumaus × 4 vagas (inimigo `i` usa as vagas `8 + i * 4` a `11 + i * 4`) |

### Metatiles: cada letra vira 4 tiles

A fase tem 128 × 14 letras (`NIVEL`). Cada letra é um **metatile** de 16 × 16 = 2 × 2 tiles. A função `meta(mc, r)` desenha o metatile da coluna `mc`, linha `r`:

```c
col = (mc << 1) & 63;          /* coluna do tilemap: 2 tiles por metatile, circular */
lin = 2 + (r << 1);            /* linha: abaixo das 2 linhas do placar */
...
else if (t == 'W') { b = 138; pal = PAL1; }   /* desenhos 138..141, subpaleta 1 */
...
draw_tile(col, lin, b, pal);         draw_tile(col + 1, lin, b + 1, pal);
draw_tile(col, lin + 1, b + 2, pal); draw_tile(col + 1, lin + 1, b + 3, pal);
```

Cada letra escolhe **o primeiro desenho** (`b`) e **a subpaleta** (`pal`); os 4 tiles são `b`, `b+1`, `b+2`, `b+3`. O chão `#` com nada acima ganha grama (tiles 132–133 com `PAL2` em cima, 130–131 com `PAL0` embaixo).

### Rolagem com buffer circular

A fase tem 2 048 pixels; o tilemap, 512. `passo_jogo()`:

1. Move a câmera se José passar de 112 pixels da borda esquerda: `cam = px - 112`.
2. `scroll_set(cam & 511, 0)`.
3. Se a coluna `prox_col` está para entrar na tela, desenha **metade** dela (7 metatiles) neste quadro e a outra metade no próximo — desenhar 56 tiles de uma vez estouraria o tempo de um quadro.

Como o cenário rola, um texto como "PAUSA" precisa ser escrito **onde a câmera está**: a função `texto(col, lin, s)` soma `cam >> 3` à coluna.

### Física (meio pixel na horizontal, 1/16 na vertical)

- `px2` = x × 2. `pvx` acelera 1 por quadro até o limite (3 andando, 6 correndo com B) e o atrito freia no chão.
- `py16` = y × 16, gravidade 3, pulo −72 (−80 correndo). Soltar A cedo limita a subida a −24.
- Colisão com o mapa por pontos: dois na frente (`nx + 13` ou `nx + 2`), dois nos pés (`py + 16`), dois na cabeça. Bater a cabeça chama `cabecada()`: bloco W vira U (usado) e solta uma moeda; tijolo B quebra.

### Sprites 16 × 16 e o espelho

```c
void sprite16(char s, int x, int y, char t, char at) {
    if (at & FLIP_H) {             /* olhando para a esquerda: as metades trocam de lado */
        sprite_set(s, x + 8, y, t, at);         sprite_set(s + 1, x, y, t + 1, at);
        sprite_set(s + 2, x + 8, y + 8, t + 2, at); sprite_set(s + 3, x, y + 8, t + 3, at);
    } else { ... posições normais ... }
}
```

`FLIP_H` espelha cada pedaço de 8 × 8, mas não troca as posições: por isso, olhando para a esquerda, o desenho `t` (que era a metade esquerda) vai para `x + 8`. O atributo `at` carrega subpaleta e espelho juntos: os Cogumaus usam `FLIP_H | 1` ou `1` (subpaleta de sprite 1), alternando a cada 8 quadros para parecer que andam.

### Inimigos que nascem com o cenário

Ao desenhar uma coluna, `desenhar_meia_coluna` procura a letra `G`: troca por `.` e chama `criar_inimigo` na posição correspondente. Os Cogumaus aparecem logo antes de entrar na tela e somem quando ficam 32 pixels para trás. Pisar em um (`pvy > 0` e José acima) o achata por 30 quadros (desenhos 19 e 20).

### Experimente

- José de outra cor: só as gavetas 17–19.
- Cogumaus azuis: só as gavetas 21–23.
- Mude o céu ao chegar perto do mastro (`palette_set(0, …)` quando `cam > 1500`).
- Edite o mapa em `tools/fase_jose_bros.py` e gere o jogo de novo.

## 10 — CURTO-CIRCUITO

O jogo 3D em primeira pessoa tem um capítulo só para ele, que começa do zero: veja o [29](29-curto-circuito-3d.md#jogo-10).
