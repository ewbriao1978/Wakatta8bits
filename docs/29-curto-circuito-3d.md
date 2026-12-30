# 29. CURTO-CIRCUITO: um jogo 3D em primeira pessoa

O jogo **10 — CURTO-CIRCUITO** põe você **dentro** de um computador em pane: corredores, portas, inimigos e chefes, vistos pelos seus próprios olhos. São **64 fases** (8 mundos com 8 setores). A CPU que faz isso tem 8 bits e **não sabe multiplicar**.

Este capítulo começa do zero. Primeiro você joga; depois constrói uma versão pequena, só em C; por fim, entende os truques que a deixam rápida.

> É um jogo do gênero "tiro em primeira pessoa", popular nos anos 1990. O nome, os personagens, as fases, os desenhos e as músicas são originais.

## Antes de começar: jogue {#jogo-10}

1. No modo **Jogos**, abra **"CURTO-CIRCUITO"** e clique em **▶ Executar**.
2. **Clique na tela do console**: sem isso, as teclas vão para o editor.
3. Espere uns 3 segundos (o jogo está fazendo contas, veja a seção 6) e aperte **Enter**.

| Tecla | Botão do console | O que faz |
|---|---|---|
| ↑ ↓ | direcional | anda para a frente e para trás |
| ← → | direcional | gira (um toque gira pouco, bom para mirar) |
| Shift + ← → | SELECT + direcional | anda de lado |
| X ou Espaço | A | atira |
| Z | B | troca de arma |
| Enter | START | pausa e mostra o mapa |

- **Objetivo:** achar a saída verde. No 8º setor de cada mundo, vença o chefe antes.
- **Portas e saída:** basta encostar. As portas amarela e rosa pedem o cartão da mesma cor.
- **Segredos:** algumas paredes são falsas. Encoste nelas.
- **Inimigo piscando:** vai atacar. Saia da frente!
- **Perdeu?** Você recomeça o mesmo setor, com um escudo de presente.
- **Senha:** cada setor mostra 4 símbolos. Anote-os para voltar direto a ele.

| Arma | Onde aparece | Gasta | Para quê |
|---|---|---|---|
| Pulsador | desde o início | nada | nunca deixa você sem defesa |
| Dispersor | setor 3 | 3 de energia | muito forte de perto, acerta vários |
| Laser | setor 13 | 2 de energia | rápido, acerta todos na linha |

## 1. A grande ideia: o mundo é um papel quadriculado

O jogo **não guarda nada em 3D**. O mundo é um desenho visto de cima, como um caderno quadriculado:

    ########
    #......#      #  parede
    #.##...#      .  chão
    #.#....#      @  você
    #.@..#.#
    ########

Para virar imagem, imagine que você está no `@` com um leque de **raios de lanterna** saindo dos olhos. Cada raio anda reto até bater numa parede. O jogo pergunta a cada um: *"quanto você andou?"*

- Andou **pouco**: a parede está perto, e se desenha uma coluna **alta**.
- Andou **muito**: a parede está longe, e se desenha uma coluna **baixa**.

Colocando as colunas lado a lado, aparece um corredor. O nome dessa técnica é ***raycasting***, "lançamento de raios".

## 2. Faça você mesmo: 3D em 60 linhas de C

Copie este programa para o modo **C** e execute. As setas ← → giram e ↑ anda.

```c
#include <wakatta.h>
#include <wakatta_math.h>

/* O mundo visto de cima: # é parede, ponto é chão */
char* MAPA[8] = {
    "########",
    "#......#",
    "#.##...#",
    "#.#....#",
    "#....#.#",
    "#....#.#",
    "#......#",
    "########"
};
int px; int py;        /* posição: 256 = uma casa do mapa */
char ang;              /* para onde olha: 256 = uma volta */

/* Anda em passinhos de 1/16 de casa até bater. Devolve quantos passos deu. */
int lancar_raio(char a) {
    int x; int y; int dx; int dy; int n;
    x = px; y = py;
    dx = cos8(a) >> 3;
    dy = sin8(a) >> 3;
    n = 0;
    while (MAPA[y >> 8][x >> 8] != '#') { x += dx; y += dy; n++; }
    return n;
}

void desenhar(void) {
    char col; char a; int d; int h; int topo;
    for (col = 0; col < 32; col++) {
        a = ang + col - 16;                     /* 32 raios em leque */
        d = lancar_raio(a);
        d = fix_mul(d, cos8(a - ang));          /* tira o "olho de peixe" */
        if (d < 17) d = 17;
        h = 4000 / d;                           /* longe = pequeno */
        topo = 120 - (h >> 1);
        draw_rect(col * 8, 0, 8, topo, DARK_BLUE);               /* teto */
        draw_rect(col * 8, topo, 8, h, 0xBB - (d >> 4));         /* parede */
        draw_rect(col * 8, topo + h, 8, 240 - topo - h, DARK_GRAY);  /* chão */
    }
}

int main() {
    int x; int y;
    video_mode(MODE_BITMAP);
    px = 384; py = 1664; ang = 208;
    desenhar();
    while (1) {
        wait_vblank();
        if (!(key_down(BTN_LEFT) || key_down(BTN_RIGHT) || key_down(BTN_UP))) continue;
        if (key_down(BTN_LEFT))  ang -= 8;
        if (key_down(BTN_RIGHT)) ang += 8;
        if (key_down(BTN_UP)) {
            x = px + (cos8(ang) >> 1);
            y = py + (sin8(ang) >> 1);
            if (MAPA[y >> 8][x >> 8] != '#') { px = x; py = y; }
        }
        desenhar();
    }
    return 0;
}
```

Leia na ordem em que ele trabalha:

1. **`MAPA`** é o papel quadriculado. Troque `.` por `#` e o labirinto muda.
2. **`px`, `py`** dizem onde você está. Cada casa vale **256**: `px = 384` é "uma casa e meia". Por isso `px >> 8` (dividir por 256) dá o número da casa.
3. **`lancar_raio`** dá passinhos na direção do raio e conta quantos deu até bater. `cos8` diz quanto andar para o lado, e `sin8`, para baixo (capítulo [28](28-cubo-3d.md)).
4. **`desenhar`** repete isso 32 vezes, uma para cada coluna de 8 pixels.
5. **`h = 4000 / d`** é a perspectiva: o dobro da distância, metade da altura.

### Uma conta, passo a passo

Uma parede a **2 casas** de distância: cada passo é 1/16 de casa, então `d = 32` passos.

    h    = 4000 / 32 = 125 pixels de altura
    topo = 120 - 62  = 58         (125 / 2 = 62, sem a parte quebrada)

A 4 casas, `d = 64` e `h = 62`: metade da altura.

### O que é "olho de peixe"

Olhe de frente para uma parede reta. Os raios das pontas andam mais que o raio do meio, embora a parede seja a mesma. Sem correção, ela pareceria curva, como numa lente. A linha `d = fix_mul(d, cos8(a - ang))` desconta esse excesso. **Experimente** apagá-la e gire.

## 3. Por que o programa pequeno é lento?

Ele leva cerca de **90 quadros (1,5 segundo)** por imagem. O jogo leva de **3 a 4 quadros**: entre 16 e 20 imagens por segundo. O tempo vai embora em três lugares:

| Problema | Truque do jogo | Seção |
|---|---|---|
| o raio dá dezenas de passinhos | pular de linha em linha do quadriculado | 4 |
| multiplicar e dividir é demorado | consultar tabelas prontas | 5 |
| pintar 61.440 pixels | montar com peças prontas (tiles) | 6 |

## 4. Truque 1: pular de linha em linha

Uma parede só pode começar **numa linha do quadriculado**. Então não é preciso olhar no meio da casa: basta pular de uma linha à outra.

Pense em dois relógios. Um diz *quando* o raio cruza a próxima linha **em pé**; o outro, a próxima linha **deitada**. A cada volta:

1. veja qual dos dois acontece antes;
2. entre na casa vizinha daquele lado;
3. é parede? Pare. Não é? Acerte aquele relógio e repita.

Em C, a ideia seria assim:

```c
while (1) {
    if (tempo_x < tempo_y) { casa += passo_x; tempo_x += entre_x; }
    else                   { casa += passo_y; tempo_y += entre_y; }
    if (mapa[casa]) break;
}
```

O nome disso é **DDA** (*Digital Differential Analyzer*). Em vez de 16 passinhos por casa, há um ou dois saltos. No jogo, essa é a função `lancar()`, escrita em Assembly com um comentário por linha.

Mais uma economia: são 64 colunas, mas só as **pares** lançam raio. Se as duas vizinhas bateram na mesma parede, a coluna do meio é a **média** delas.

## 5. Truque 2: multiplicar sem multiplicar

Existe uma igualdade da escola que transforma multiplicação em subtração:

    a x b = (a + b)² / 4  -  (a - b)² / 4

Confira com 7 × 5: (12)² / 4 = 36 e (2)² / 4 = 1. E 36 − 1 = **35**.

Basta ter uma tabela com `n² / 4` para todo `n` até 510. Ela cabe na RAM (`QLO` e `QHI`) e é montada **só com somas**, ao ligar:

```c
for (n = 0; n < 511; n++) { QLO[n] = q; QHI[n] = q >> 8; q += (n + 1) >> 1; }
```

A divisão recebe o mesmo remédio: `REC[n]` já guarda `13568 / n`, a altura da parede para cada distância.

## 6. Truque 3: montar em vez de pintar

Pintar todos os pixels levaria vários quadros. O jogo usa **tiles**, os azulejos de 8 × 8 do capítulo [24](24-sprites-tiles-e-paletas.md).

Cada azulejo mostra **duas colunas** de 4 pixels. Cada metade pode ser vazia ou ter uma de 3 cores com uma de 4 alturas: 1 + 3 × 4 = **13** possibilidades. Duas metades: 13 × 13 = **169 azulejos**, e com eles se monta qualquer parede.

    número do azulejo = 13 x metade esquerda + metade direita

Os 3 segundos do início servem para isto: calcular **uma vez** as tabelas, os azulejos e as colunas de todas as alturas. Depois, montar a imagem é só copiar.

**Nada pisca** porque há **duas páginas**: enquanto você vê uma, `compor()` monta a outra. Quando fica pronta, `virar()` espera o intervalo entre dois quadros (VBlank) e troca as duas.

## 7. Inimigos: figuras que mudam de tamanho

Paredes são azulejos; inimigos e itens são **sprites**, colados por cima.

1. **`projetar()`** responde duas perguntas: *quanto ele está à frente?* e *quanto está para o lado?*
2. A primeira resposta dá o **tamanho**; a segunda, a **posição** na tela.
3. O console não estica sprites. Então há 6 tamanhos prontos (64, 48, 32, 24, 16 e 10 pixels) e o jogo escolhe o mais próximo. Só o maior está na ROM; `encolher()` cria os outros ao abrir a fase.
4. **Atrás da parede:** antes de desenhar cada fatia, compara-se a altura do inimigo com a da parede naquela coluna. Parede mais alta está mais perto e o esconde.

Outra economia: só a **metade direita** de cada figura é guardada. A esquerda é a mesma, no espelho (`FLIP_H`).

## 8. Como um inimigo "pensa"

Cada inimigo está sempre em **um de três estados**:

    DORME ──(viu você)──► CACA ──(chegou perto)──► PREPARA ──(atacou)──► CACA
    parado                anda até você            pisca, avisando

Isso se chama **máquina de estados**: poucas regras simples que, juntas, parecem inteligência. A função é `inimigos()`.

Para não atrasar a imagem, todos andam, mas só **um** procura você a cada imagem. Eles se revezam, e ninguém percebe.

## 9. O laço principal

Tudo se junta em `jogar_fase()`. Simplificado:

```c
while (1) {
    imagem();        /* raios, inimigos e azulejos, na página escondida */
    hud();           /* vida, escudo, energia, cartões */
    virar();         /* mostra a página pronta */
    controles();     /* lê os botões, anda, gira, atira */
    inimigos();      /* cada um segue o seu estado */
    projeteis();     /* tiros que vêm na sua direção */
    if (!vida) return 0;
    if (fim_fase) return 1;
}
```

Entre uma etapa e outra, `vigiar()` toca a música, anota os botões e conta os quadros que passaram. Com essa conta, você anda na mesma velocidade mesmo quando a imagem demora mais.

## 10. Como 64 fases cabem em 5 KB

- **Paredes:** cada casa é parede ou chão, sim ou não: **1 bit**. As 14 linhas de 16 casas ocupam 28 bytes.
- **Objetos:** 2 bytes cada, posição e tipo.
- **Começo:** 2 bytes, posição e direção.

As 64 fases somam 5.386 bytes. O jogo inteiro usa cerca de 32.500 dos 32.762 bytes da ROM: **8 mundos completos de 8 setores enchem a ROM**.

As fases são sorteadas por `tools/curto-circuito/fases.mjs`, com 8 tipos de arquitetura. Antes de aceitar uma, o programa **procura uma solução**: há caminho até o cartão, depois até a porta, depois até a saída?

### `#pragma otimizar`

Essa linha, no alto do arquivo, liga um otimizador mais forte do compilador, que retira instruções inúteis (cerca de 19% a menos). Ela fica desligada nos outros programas para que a aba **C → Assembly** continue fácil de ler.

## 11. Experimente

Do mais fácil ao mais difícil. Os três primeiros usam o programa da seção 2.

1. Mude o `MAPA`. O que acontece se faltar uma parede na borda? Por quê?
2. Troque `4000` por `2000`. O que muda na sensação de altura?
3. Faça ↓ andar para trás.
4. No jogo, procure `const char GASTO[3]` e faça o laser gastar 0.
5. Procure `const char VELOC[8]` e deixe os inimigos mais lentos.
6. No título, escolha SENHA e digite **2A6D** (setor 1). Depois encontre `senha()` e calcule a do setor 2.

> **Atenção:** a ROM está quase cheia. Se aparecer "ultrapassou o fim da memória", desfaça a última adição.

## 12. Onde está cada coisa

O jogo pronto é `games/10-curto-circuito.c`. Ele é **montado** a partir destes arquivos, em `tools/curto-circuito/`:

| Arquivo | O que tem |
|---|---|
| `modelo.c` | o jogo em C, comentado |
| `motor.mjs` | as quatro rotinas em Assembly |
| `arte.mjs` | os desenhos, feitos com fórmulas |
| `fases.mjs` | o gerador das 64 fases e o teste de solução |
| `montar.mjs` | junta tudo |

`node tools/verificar-curto-circuito.mjs 1 8` põe um piloto automático para terminar os setores 1 a 8 usando só os botões.

## 13. Roteiro de aula (duas aulas)

**Aula 1, a ideia.** Jogue um setor (10 min). No caderno quadriculado, cada aluno desenha um labirinto, traça 5 raios com a régua, mede e desenha as colunas (25 min). Execute o programa da seção 2 com o mapa de um aluno (15 min).

**Aula 2, a velocidade.** Compare as duas versões (5 min). Faça 7 × 5 e 9 × 4 pela tabela de quadrados (10 min). Desenhe os estados de um inimigo (10 min). Faça os experimentos 4 e 5 (25 min).

**Perguntas para verificar:** Por que a parede perto é mais alta? Por que são precisas duas páginas? O que o jogo troca por velocidade ao usar tabelas?
