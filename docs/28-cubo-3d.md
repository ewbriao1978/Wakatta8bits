# 28. O cubo 3D: seno, cosseno e perspectiva

O exemplo C **14 — Cubo 3D que gira** desenha um cubo em perspectiva e o gira nos três eixos. A CPU que faz isso **só sabe somar, subtrair e deslocar números de 8 bits**: não tem multiplicação, nem divisão, nem números com vírgula, nem seno. Este capítulo mostra, sem pular etapas, como chegar lá.

## Antes de começar: use o cubo {#c-14}

1. No modo **C**, abra **"14 — Cubo 3D que gira"** e clique em **▶ Executar**.
2. **Clique na tela do console**: sem isso, as teclas vão para o editor.

| Tecla | Botão do console | O que faz |
|---|---|---|
| ↑ ↓ | direcional | gira em torno do eixo **X** (arestas vermelhas) |
| ← → | direcional | gira em torno do eixo **Y** (arestas verdes) |
| Shift + ← → | SELECT + direcional | gira em torno do eixo **Z** (arestas azuis) |
| X ou Espaço | A | *zoom in*: aumenta |
| Z | B | *zoom out*: diminui |
| Enter | START | liga e desliga o giro automático |

No alto da tela aparecem os três ângulos, em graus, e o zoom. As arestas escuras são as que ficam **atrás** do cubo.

**Os arquivos:** o programa é `examples/c/14-cubo-3d.c`; o seno, o cosseno e a multiplicação ficam na biblioteca `lib/wakatta_math.c`.

O caminho de um canto do cubo até a tela:

    ângulos ──► seno e cosseno ──► giro ──► perspectiva ──► reta na tela
               (tabela na ROM)   (rotação)   (divisão)      (Bresenham)

## 1. O que são seno e cosseno

Imagine um ponteiro de comprimento 1, preso no centro de um círculo. Ele começa apontando para a direita e gira.

                 90°
                  |      . ponta do ponteiro
                  |    / |
                  |  /   |  seno = altura da ponta
                  |/ âng.|
    180° ---------+------+---- 0°
                  |cosseno = distância para o lado
                  |
                 270°

- **cosseno** = quanto a ponta está para o **lado**;
- **seno** = quanto a ponta está para **cima**.

| Ângulo | Cosseno (lado) | Seno (altura) | Onde está a ponta |
|---|---|---|---|
| 0° | 1 | 0 | toda para a direita |
| 45° | 0,7071 | 0,7071 | na diagonal |
| 90° | 0 | 1 | toda para cima |
| 180° | −1 | 0 | toda para a esquerda |
| 270° | 0 | −1 | toda para baixo |

> Na tela do console o **y cresce para baixo**. Por isso, nos programas, um seno positivo desce em vez de subir. As contas são as mesmas; só o desenho fica de cabeça para baixo.

Seno e cosseno respondem à pergunta que interessa a quem faz um objeto girar: **"girei tantos graus; onde a ponta foi parar?"**. Os dois ficam sempre entre −1 e 1.

O cosseno é o seno **adiantado em um quarto de volta**: cosseno(a) = seno(a + 90°). Confira na tabela: o cosseno de 0° é igual ao seno de 90°.

## 2. Ângulos que cabem em um byte

Um `char` guarda de 0 a 255, e 360 não cabe. Em vez de graus, a biblioteca divide a volta em **256 passos**:

| Passos | Graus | Constante |
|---|---|---|
| 0 | 0° | |
| 32 | 45° | `ANGLE_45` |
| 64 | 90° | `ANGLE_90` |
| 128 | 180° | `ANGLE_180` |
| 192 | 270° | `ANGLE_270` |
| 256 → 0 | 360° = 0° | |

A vantagem vem de graça: quando um `char` passa de 255, volta a 0, **como um ponteiro que completa a volta**. O programa faz `ang_x += 3` para sempre e nunca precisa testar se passou de 360.

Para mostrar em graus: graus = passos × 360 ÷ 256, que é o mesmo que passos × 45 ÷ 32. A divisão por 32 é só um deslocamento: `(angle * 45) >> 5`.

## 3. Números com vírgula sem vírgula: ponto fixo

O seno de 45° é 0,7071, e a CPU só conhece inteiros. A saída é combinar uma **escala**: guardar tudo multiplicado por 128.

| Número real | Conta | Guardado |
|---|---|---|
| 1,0 | 1 × 128 | 128 (`FIX_ONE`) |
| 0,5 | 0,5 × 128 | 64 |
| 0,7071 | 0,7071 × 128 = 90,51 | 91 |
| −1,0 | −1 × 128 | −128 |

É o que fazemos com dinheiro: R$ 1,50 pode ser guardado como 150 centavos. Aqui o "centavo" vale 1/128.

- **Somar e subtrair** não muda nada: 64 + 64 = 128, ou seja, 0,5 + 0,5 = 1,0.
- **Multiplicar** exige um cuidado: 0,5 × 0,5 vira 64 × 64 = 4096, com a escala aplicada **duas vezes**. Dividindo por 128 volta ao normal: 4096 ÷ 128 = 32, que é 0,25. Certo!

Por que 128, e não 100? Porque dividir por uma potência de 2 é deslocar bits, sem fazer uma divisão.

## 4. Como o seno foi feito

### 4.1 De onde vêm os valores

Existe uma soma que calcula o seno de qualquer ângulo só com as quatro operações: a **série de Taylor**. O ângulo x entra em radianos (180° = 3,14159 radianos):

    seno(x) = x − x³/6 + x⁵/120 − x⁷/5040 + …

Os divisores são fatoriais: 6 = 1·2·3, 120 = 1·2·3·4·5, 5040 = 1·2·3·4·5·6·7. Para 45°, x = 0,785398:

| Parcela | Valor | Soma até aqui |
|---|---|---|
| x | +0,785398 | 0,785398 |
| − x³/6 | −0,080746 | 0,704652 |
| + x⁵/120 | +0,002490 | 0,707143 |
| − x⁷/5040 | −0,000037 | 0,707106 |

Quatro parcelas já dão 0,7071. Em ponto fixo, 0,707106 × 128 = 90,51, que arredonda para **91**.

### 4.2 Por que usar uma tabela

Fazer essa soma na CPU de 8 bits, para cada ângulo, custaria milhares de ciclos. Mas o seno de 45° é **sempre** o mesmo! Então a conta foi feita uma única vez, num computador comum, e os resultados ficaram na ROM. O programa só **consulta**, como as pessoas faziam com tabelas impressas antes das calculadoras.

Os jogos e programas gráficos das máquinas de 8 bits usavam muito esta troca: **gastar memória para economizar tempo**.

### 4.3 Um quarto da onda basta

A onda do seno tem quatro pedaços com o mesmo desenho, só que espelhados:

     1 |     . - .
       |   /   |   \
       | /     |     \
     0 +-------+-------\-------+-------/
       |       |       | \     |     /
       |       |       |   \   |   /
    -1 |       |       |     ' - '
       0       64      128     192     256
         1º       2º      3º      4º  quarto

Por isso a tabela `WK_SENO` guarda só o primeiro quarto: 65 valores (de 0 a 64, com as duas pontas), em vez de 256.

| Quarto | Passos | Como ler a tabela |
|---|---|---|
| 1º | 0 a 63 | para a frente |
| 2º | 64 a 127 | de trás para a frente |
| 3º | 128 a 191 | para a frente, com sinal negativo |
| 4º | 192 a 255 | de trás para a frente, com sinal negativo |

Os **dois bits mais altos** do ângulo já dizem em que quarto estamos. O código é esta tabela escrita em C:

```c
int sin8(char angle) {
    char i;
    i = angle & 63;                       /* posição dentro do quarto de volta */
    if (angle & 64) i = 64 - i;           /* 2º e 4º quartos: espelha */
    if (angle & 128) return -WK_SENO[i];  /* metade de baixo: negativo */
    return WK_SENO[i];
}
```

**Acompanhe com 160** (225°, para baixo e para a esquerda). Em binário, 160 = `1010 0000`:

1. `160 & 63` = 32: posição 32 dentro do quarto.
2. O bit 6 (valor 64) é 0: não espelha.
3. O bit 7 (valor 128) é 1: troca o sinal.
4. `WK_SENO[32]` = 91, então o resultado é **−91**, isto é, −91/128 = −0,711. O valor exato é −0,7071.

O cosseno aproveita tudo: é o seno adiantado em 64 passos.

```c
int cos8(char angle) {
    char a;
    a = angle + ANGLE_90;     /* se passar de 255, dá a volta sozinho */
    return sin8(a);
}
```

Cada chamada de `sin8` custa cerca de **110 ciclos**. O erro nunca passa de meio passo da escala (1/256), e um teste automático confere os 256 ângulos.

## 5. Multiplicar sem ter multiplicação

A rotação precisa de muitos produtos, e a CPU não tem essa instrução. Em binário, porém, a **conta armada** da escola fica fácil: cada algarismo é 0 ou 1, então ou se soma o número ou não se soma nada.

          1011     (11)
        x 0101     ( 5)
        ------
          1011     o último algarismo é 1: soma 11
         0000      é 0: não soma
        1011       é 1: soma 11 duas casas à esquerda
       -------
        110111     (55)

`fix_mul(a, b)` faz isso em Assembly, em cinco passos:

1. guarda o sinal do resultado (sinais diferentes dão negativo);
2. fica com os valores sem sinal, que cabem em 8 bits;
3. faz **8 voltas** de "se o bit é 1, soma; depois desloca";
4. soma 64, para arredondar, e divide por 128;
5. devolve o sinal.

O operador `*` do Wakatta C trabalha com 16 bits e faz 16 voltas, mais lentas. `fix_mul` custa cerca de **200 ciclos**, contra mais de **500** de um `*` entre dois `int`, e já devolve o número na escala certa. A condição: `a` e `b` entre −255 e 255.

## 6. Girar um ponto

### 6.1 Em duas dimensões

Um ponto (p, q) gira em torno do centro por um ângulo a. As novas coordenadas são:

    p' = p · cos(a) − q · sen(a)
    q' = p · sen(a) + q · cos(a)

**De onde vem isso?** Basta girar duas setas simples e depois somar:

- a seta **(1, 0)**, girada, vai para (cos a, sen a): é a própria definição do item 1;
- a seta **(0, 1)** está 90° à frente e vai para (−sen a, cos a).

Todo ponto (p, q) é "p vezes a primeira seta mais q vezes a segunda". Girando as setas:

    p · (cos a, sen a) + q · (−sen a, cos a)
    = ( p·cos a − q·sen a ,  p·sen a + q·cos a )

**Com números:** gire (128, 0), ou seja, (1,0; 0), em 45°. Seno e cosseno valem 91.

- p' = 128 × 91 ÷ 128 − 0 = **91**
- q' = 128 × 91 ÷ 128 + 0 = **91**

O ponto foi para a diagonal, como esperado.

```c
void girar(int* p, int* q, int s, int c) {
    int a;
    int b;
    a = *p;                    /* guarda os valores antigos */
    b = *q;
    *p = fix_mul(a, c) - fix_mul(b, s);
    *q = fix_mul(a, s) + fix_mul(b, c);
}
```

Os ponteiros deixam a função alterar as duas variáveis. As cópias `a` e `b` são essenciais: sem elas, a segunda conta usaria o `p` já modificado.

### 6.2 Em três dimensões

Agora cada ponto tem três coordenadas: **x** para a direita, **y** para baixo e **z** para dentro da tela. O segredo é que girar em 3D é **a mesma conta de 2D**, deixando parada a coordenada do eixo:

| Giro em torno de | Fica parado | Giram |
|---|---|---|
| X (como um espeto) | x | y e z |
| Y (como um pião) | y | z e x |
| Z (como um volante) | z | x e y |

```c
girar(&dy[k], &dz[k], sx, cx);        /* em torno de X */
girar(&dz[k], &dx[k], sy, cy);        /* em torno de Y */
girar(&dx[k], &dy[k], sz, cz);        /* em torno de Z */
```

### 6.3 Três direções em vez de oito cantos

O cubo tem 8 cantos. Girar todos daria 8 × 3 giros × 4 produtos = **96 multiplicações**. Mas os cantos não são independentes: cada um é "direita ou esquerda, em cima ou embaixo, na frente ou atrás".

O programa gira só as **três direções** do cubo (3 × 3 × 4 = **36 multiplicações**) e monta cada canto com somas:

    canto = ± direção 0  ± direção 1  ± direção 2

O número do canto, em binário, diz os sinais. O canto 5 é `101`: + direção 2, − direção 1, + direção 0.

### 6.4 Por que recomeçar sempre do cubo parado

Cada produto arredonda um pouquinho. Se o programa girasse o cubo **já girado**, quadro após quadro, os erros se somariam e o cubo entortaria. Por isso ele guarda só os três **ângulos** e refaz tudo a partir do cubo reto.

### 6.5 Um efeito curioso: os eixos podem se alinhar

Gire Y até **090** e depois experimente X e Z: os dois giros ficam **parecidos**, como se um eixo tivesse sumido. Não é defeito. Os giros são feitos em sequência (X, depois Y, depois Z), e com Y em 90° o eixo do primeiro se alinha com o do último. O nome disso é ***gimbal lock***. Programas profissionais evitam o problema com outra representação, os **quatérnios**.

## 7. Perspectiva: o que está longe encolhe

A tela é plana. Para mostrar profundidade, o que está mais longe precisa aparecer menor. Olhando de lado:

    olho                tela              ponto
     o------------------|------------------+
       \                |                  |
          \             | y na tela        | y
             \          |                  |
                \       |                  |
                   -----|------------------+
     |<---- zoom ------>|
     |<----------- distância ------------->|

Os dois triângulos têm a mesma forma (são **semelhantes**), então os lados são proporcionais:

    y na tela = y × zoom ÷ distância
    x na tela = x × zoom ÷ distância
    distância = DISTANCIA + z

- z positivo (mais longe) → divisor maior → desenho **menor**.
- **O zoom multiplica tudo**: aumentar `zoom` é afastar a tela do olho, como a lente de uma câmera.

**Com números**, para zoom 150 e um ponto com y = 128:

| Onde está | z | Distância | y na tela |
|---|---|---|---|
| perto | −128 | 384 | 128 × 150 ÷ 384 = **50** |
| no meio | 0 | 512 | 128 × 150 ÷ 512 = **37,5** |
| longe | 128 | 640 | 128 × 150 ÷ 640 = **30** |

É por isso que a face da frente aparece maior que a de trás.

Dividir é caro: cerca de **670 ciclos**. O programa divide **uma vez por canto** (`fator = zoom ÷ distância`) e multiplica x e y pelo mesmo fator. O fator é guardado em dobro, para ter mais precisão, e a função `metade` desfaz o dobro no final.

No fim soma-se o centro do desenho (128, 112), porque na tela o ponto (0, 0) fica no canto de cima, à esquerda.

## 8. O que está na frente e o que está atrás

Uma face aparece quando "olha" na nossa direção. Seja **a** a direção da face (do centro do cubo até o meio dela) e **C** a posição do olho, (0, 0, −512). A face é visível se o ângulo entre **a** e a linha que vai dela até o olho é menor que 90°, isto é, se o **produto escalar** é positivo:

    a · (C − a) > 0
    a · C − a · a > 0
    −512 · az − 128² > 0        (a tem comprimento 128)
    az < −16384 ÷ 512
    az < −32

Toda a conta virou **uma comparação**. Para a face oposta, de direção −a, o teste é `az > 32`.

Uma aresta é o encontro de duas faces. Se pelo menos uma aparece, a aresta é desenhada na cor viva; senão, na cor escura.

## 9. Desenhar a reta

Com os cantos na tela, falta ligar os pontos. `draw_line` usa o algoritmo de **Bresenham**, criado em 1962, que só soma e subtrai:

1. Anda um pixel por vez no lado **mais comprido** da reta.
2. A cada passo, desconta do "erro" o tamanho do lado mais curto.
3. Quando o erro fica negativo, anda um pixel também no lado curto e devolve ao erro o tamanho do lado comprido.

**Exemplo:** de (0, 0) a (5, 2), o erro começa em 5 ÷ 2 = 2.

| Pixel | Erro − 2 | Desce? | Erro novo |
|---|---|---|---|
| (0, 0) | 0 | não | 0 |
| (1, 0) | −2 | sim | −2 + 5 = 3 |
| (2, 1) | 1 | não | 1 |
| (3, 1) | −1 | sim | −1 + 5 = 4 |
| (4, 2) | 2 | não | 2 |
| (5, 2) | fim | | |

    # # . . . .
    . . # # . .
    . . . . # #

A função está em `lib/wakatta.c`, em Assembly, porque é repetida para centenas de pixels a cada imagem. Você pode usá-la nos seus programas: `draw_line(x0, y0, x1, y1, cor)`.

## 10. Caber no tempo e não piscar

Um quadro dura **29 868 ciclos**. Medido no emulador, no pior caso:

| Tarefa | Ciclos | Quadro |
|---|---|---|
| controles, números e giro | ~19 800 | A |
| perspectiva, faces e ordenação | ~24 100 | B |
| desenho das 12 arestas | ~22 000 | C |

Tudo junto não cabe em um quadro. Então os três se **revezam**, e o cubo ganha 20 imagens novas por segundo.

Falta um problema. A PPU mostra a tela linha por linha **enquanto** o programa desenha. Se ela passar por uma aresta que ainda não foi traçada, a aresta some por um instante: o desenho **pisca**. A solução é correr na frente dela:

- **Apagar é instantâneo:** `BMP_FILL = 0` limpa a camada inteira com uma única escrita.
- **De cima para baixo:** as arestas são ordenadas pela altura, a mesma ordem em que a PPU vai mostrá-las.
- **Largar mais cedo:** assim que a PPU termina o cubo e chega aos textos de baixo, o programa já pode apagar e recomeçar.

Para saber a hora da largada, o programa usa o **sprite 0**. A PPU liga o bit 6 de `PPU_STATUS` quando desenha esse sprite sobre um pixel do fundo (veja o [capítulo 11](11-ppu-video.md)). Um sprite preto, escondido atrás da primeira letra dos textos, funciona como uma **campainha**. Muitos jogos de NES usavam o mesmo truque para manter o placar parado enquanto o cenário rolava.

Mesmo assim há um limite: quanto maior o cubo, mais pixels para traçar e mais cedo a PPU chega a ele. Nas medições, com zoom 180 algumas arestas já perdiam a corrida de vez em quando; por isso `ZOOM_MAX` é 170.

## 11. A biblioteca `wakatta_math.h`

Inclua junto com a biblioteca principal, em qualquer ordem:

```c
#include <wakatta.h>
#include <wakatta_math.h>

int main() {
    char a;
    int x;
    int y;
    screen_clear(BLACK);
    a = 0;
    do {                                  /* um círculo: 256 pontos */
        x = 128 + (cos8(a) >> 1);         /* raio 64 */
        y = 120 + (sin8(a) >> 1);
        draw_pixel(x, y, YELLOW);
        a++;
    } while (a != 0);                     /* 255 + 1 = 0: completou a volta */
    while (1) wait_vblank();
}
```

| Função | Devolve | Ciclos |
|---|---|---|
| `sin8(ang)` | seno × 128, de −128 a 128 | ~110 |
| `cos8(ang)` | cosseno × 128, de −128 a 128 | ~150 |
| `fix_mul(a, b)` | a × b ÷ 128, arredondado; a e b de −255 a 255 | ~200 |
| `angle_to_degrees(ang)` | o ângulo em graus (0 a 358) | ~220 |

Constantes: `FIX_ONE` (128), `ANGLE_45`, `ANGLE_90`, `ANGLE_180`, `ANGLE_270`.

Outros usos: um inimigo que anda em onda (`y = 100 + (sin8(t) >> 2)`), um ponteiro de relógio, um tiro em qualquer direção (`vx = cos8(ang)`, `vy = sin8(ang)`).

## 12. Limites desta versão

- **Precisão:** comparados com a matemática exata, os cantos erram em média 0,7 pixel; no pior caso medido, entre 2 e 3. Num giro bem lento dá para ver as arestas tremerem um pouco. É o preço de contas com 8 bits.
- **Só arestas:** as faces não são pintadas. Preencher uma área custa muito mais pixels do que cabe no tempo.
- **Um cubo por vez:** a regra da frente e do fundo vale para o cubo, um sólido sem reentrâncias.

## 13. Experimente

1. **Fácil.** Mude `PASSO` para 1 e depois para 8. O que muda na suavidade?
2. **Fácil.** Troque as cores em `COR_FRENTE`. Depois encha `COR_TRAS` de zeros e, em `desenhar`, só chame `draw_line` se `cor[e]` for diferente de 0: as arestas de trás somem, e o cubo parece sólido.
3. **Médio.** Alguém sugeriu dobrar `DISTANCIA` (1024) e trocar `zoom << 8` por `zoom << 9`. Com zoom 170, a conta ainda cabe em 16 bits (até 65 535)?
4. **Médio.** Transforme o cubo em uma **caixa** comprida: em `girar_eixos`, use metade de `LADO` em uma das direções. (O limite 32 da seção 8 foi calculado para o cubo; refaça a conta para essa direção.)
5. **Médio.** Na conta de `girar`, troque um sinal (`-` por `+`) e observe. Por que o cubo se deforma?
6. **Médio.** Desenhe uma **senoide**: para cada x de 0 a 255, um pixel em `y = 120 - (sin8(x) >> 1)`.
7. **Difícil.** Desenhe uma **pirâmide**: 5 cantos e 8 arestas.
8. **Desafio.** Os cantos 0 e 7 são opostos, assim como 1 e 6, 2 e 5, 3 e 4. Use isso para fazer menos contas em `achar_cantos`.

## 14. Para o professor

Um roteiro de duas aulas:

| Etapa | O que fazer |
|---|---|
| 1. Curiosidade | Mostrar o cubo girando e perguntar: "a CPU só soma. Como isso é possível?" |
| 2. Círculo | Rodar o programa do item 11 e relacionar lado e altura com cosseno e seno |
| 3. Tabela | Calcular à mão o seno de 45° (item 4.1) e procurar o 91 em `WK_SENO` |
| 4. Espelhos | Pedir que a turma ache `sin8(100)` usando só a tabela; conferir com `print_int` |
| 5. Giro | Girar (128, 0) em 90° no papel e no programa |
| 6. Tempo | Medir uma função no painel CPU e comparar com os 29 868 ciclos do quadro |

Ligações com outros capítulos: números com sinal ([2](02-sistemas-de-numeracao.md)), pilha e parâmetros ([8](08-pilha-e-subrotinas.md)), vídeo ([11](11-ppu-video.md)), do C ao Assembly ([14](14-do-c-ao-assembly.md)) e orçamento do quadro ([17](17-laco-de-jogo.md)).
