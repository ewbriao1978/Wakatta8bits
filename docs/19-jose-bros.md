# 19. JOSÉ BROS por dentro

JOSÉ BROS é um jogo de plataforma com rolagem lateral, **original**, inspirado no gênero que os consoles de 8 bits popularizaram. O herói é **José** (faixa vermelha na cabeça, macacão azul); os inimigos são os **Cogumaus**; os blocos com a letra **W** guardam moedas. Arte, fase e música foram criadas para este projeto.

Arquivo: `games/09-jose-bros.c`, **gerado** por `python3 tools/jose-bros/montar.py --gravar` a partir de `tools/jose-bros/modelo.c` (lógica), `tools/jose-bros/arte.py` (pixel art em texto) e `tools/fase_jose_bros.py` (fase). Para alterar o jogo, edite esses fontes e monte de novo.

## Controles

← → andam · **B** (Z) segurado corre · **A** (X/Espaço) pula — segure para pular mais alto · **START** pausa.

## A fase como texto

A fase 1-1 tem **128 colunas × 14 linhas de metatiles**, guardadas como texto na ROM:

| Letra | Significado |
|---|---|
| `.` | vazio |
| `#` | chão (com grama quando não há chão acima) |
| `B` | tijolo (quebra ao ser atingido por baixo) |
| `W` | bloco W (dá uma moeda; vira bloco usado) |
| `K` | bloco duro |
| `c` | moeda |
| `G` | Cogumau (ponto de surgimento) |
| `\|` `T` | mastro e topo do mastro (fim da fase) |
| `~` `w` | nuvem e arbusto (decoração) |

No início da fase o texto é copiado para a RAM (`mapa[]`), porque blocos e moedas mudam durante o jogo.

## Metatiles 16 × 16

Cada letra vira **4 tiles de 8 × 8**. A função `meta(coluna, linha)` escolhe os tiles e a subpaleta. Trabalhar com metatiles faz o mapa ter um quarto do tamanho e simplifica a colisão: `x >> 4` dá a coluna.

## Rolagem com buffer circular

A fase tem 2 048 pixels, mas o tilemap só 512. A solução:

1. No início, desenham-se as 17 primeiras colunas (uma tela + 1).
2. A câmera segue José (`cam = px - 112`) e vira `SCROLL_X = cam & 511`.
3. Quando uma coluna nova vai entrar na tela, ela é desenhada na coluna do tilemap `(2 × coluna) & 63` — que é justamente uma das que já saíram pela esquerda.
4. Cada coluna (14 metatiles = 56 tiles) é desenhada **em duas metades**, em quadros seguidos, para não estourar o orçamento.

O placar fica fixo com `split_set(16)`. Como o tilemap rola, textos como "PAUSA" e "FASE COMPLETA!" são escritos na coluna `(cam >> 3) + c` — senão apareceriam fora da tela (função `texto`).

## Física

- Posição horizontal em **meios pixels** (`px2`), com aceleração e atrito: José não para instantaneamente.
- Posição vertical em **dezesseis avos de pixel** (`py16`), com gravidade 3 e pulo −72 (−80 correndo).
- Soltar A durante a subida limita a velocidade a −24: pulo curto.
- Colisão: dois pontos na frente (horizontal), dois nos pés (chão) e dois na cabeça (teto).
- Ao bater a cabeça num bloco W ou tijolo, `cabecada()` altera o mapa e redesenha só aquele metatile.

## Inimigos

- Até 4 Cogumaus ativos. Eles **surgem quando a coluna deles é desenhada**, ou seja, um pouco antes de entrarem na tela.
- Andam meio pixel por quadro, viram ao encontrar parede e caem de plataformas.
- Pular sobre um deles o achata (sprite achatado por 30 quadros) e dá um impulso para cima; encostar de lado tira uma vida.

## Sprites 16 × 16

José e os Cogumaus são 4 sprites cada (`sprite16`). Para olhar para a esquerda, o atributo `FLIP_H` espelha cada sprite **e** as metades esquerda/direita trocam de lugar.

A fonte do hardware não tem acentos. Por isso o **É** de JOSÉ é um desenho próprio, no tile 170 (`E_AGUDO`): o jogo escreve "JOS" com `draw_text` e completa a palavra com `draw_tile`.

## Som e música

- A música da fase é uma melodia original em Dó maior, tocada pelo sequenciador da biblioteca no Pulse 2.
- Pulo: Pulse 1 com *sweep* subindo. Moeda: nota aguda curta. Cogumau achatado: ruído. Morte: notas graves no Triangle.

## Fim da fase

Encostar no mastro (em qualquer altura) encerra a fase: José desce o mastro, quanto mais alto agarrou mais pontos ganha, o tempo restante vira pontos e aparece "FASE COMPLETA!".

## Verificação automática

`node tools/verificar-jose-bros.mjs` joga a fase sozinho: a cada 8 quadros ele **salva o estado inteiro da máquina**, simula várias estratégias (correr, pular em momentos diferentes) por 70 quadros, restaura o estado e segue a melhor. Ele só aperta botões e lê a RAM, como um jogador. Resultado atual: fase completada sem perder vidas (leva de 1 a 4 minutos).

## Ideias para estender

- Uma segunda fase (desenhe outro mapa no gerador).
- Um item que deixa José maior (sprites 16 × 32).
- Tijolos que só quebram com José grande.
- Um placar de recorde.
