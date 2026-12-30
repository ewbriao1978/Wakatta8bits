# 18. Os jogos explicados

Os nove jogos estão no modo **Jogos** da IDE (pasta `games/`). Todos são programas Wakatta C comuns, executados pela máquina virtual — a interface não contém nenhuma lógica de jogo. Arte, sons, músicas, fases e personagens são originais.

Para ler o código de cada jogo **linha a linha** — com o mapa de gavetas da paleta, desenhos e vagas de sprite — veja o capítulo [26 — Os jogos, passo a passo](26-jogos-passo-a-passo.md).

Controles comuns: setas movem, **A** = X/Espaço, **B** = Z, **START** = Enter (começa e pausa).

## 1. Pong

**Conceitos**: sprites, colisão por retângulos, placar com tiles, inteligência simples.

- Raquetes são 3 sprites empilhados; a bola é um sprite.
- O ângulo de rebatida depende de **onde** a bola bate na raquete: `vy = (by - p1 - 8) / 4`.
- A raquete da CPU só persegue a bola quando ela vem em sua direção, com velocidade menor que a do jogador — por isso é possível vencer.
- Se o controle 2 for usado, ele assume a raquete direita (dois jogadores).

## 2. Snake

**Conceitos**: fila circular, tilemap como memória, leitura da VRAM.

- O corpo é uma **fila circular** em dois vetores (`cx`, `cy`): a cabeça entra numa ponta, a cauda sai da outra. Cada passo custa O(1), qualquer que seja o tamanho da cobra.
- Para saber se bateu, o jogo **lê o tile da VRAM** na posição da cabeça (`vram_read`): a própria tela é o mapa de colisão.
- A direção `255` funciona como −1 porque `char` tem 8 bits (255 + 1 = 0).

## 3. Breakout

**Conceitos**: conversão pixel → tile, subpaletas.

- Cada tijolo são 2 tiles (metade esquerda e direita). Para saber se a bola bateu, converte-se o pixel em coluna/linha (`x >> 3`, `y >> 3`) e lê-se o tilemap.
- O movimento é feito **um eixo de cada vez**: assim o jogo sabe se deve inverter `vx` ou `vy`.
- Cada linha de tijolos usa uma subpaleta: a cor muda sem desenhar outro tile.

## 4. Invasores

**Conceitos**: scroll de hardware, `split_set`, conversão tela → mapa.

- As 40 naves estão no **tilemap**. Mover a formação é só mudar `SCROLL_X`: duas escritas em vez de 40 sprites.
- O placar fica parado com `split_set(8)`.
- Para descobrir qual nave o tiro atingiu: `x_mapa = x_tela - deslocamento`, depois coluna/linha.
- Descer a formação exige redesenhar as naves uma linha abaixo (um quadro mais pesado, de vez em quando).
- O chão é um padrão repetido: rolar junto com a formação não aparece.

## 5. Labirinto

**Conceitos**: pilha, geração procedural, busca em profundidade.

- Cada fase gera um labirinto novo com **backtracking**: anda para um vizinho não visitado e **empilha**; sem saída, **desempilha**. É a pilha do capítulo 8 feita à mão, num vetor.
- O jogador anda de tile em tile, com movimento suave de 2 pixels por quadro.

## 6. Shooter vertical

**Conceitos**: scroll vertical contínuo, pool de objetos, tabela de seno.

- O céu estrelado rola sem parar; o tilemap de 480 linhas dá a volta.
- Tiros e inimigos são **pools** (vetores de tamanho fixo); um tiro com `ty < 0` está livre.
- Os inimigos fazem zigue-zague consultando uma **tabela** pré-calculada.
- Cápsulas dão tiro duplo; o jogador pisca enquanto está invencível.

## 7. Nave na caverna

**Conceitos**: tilemap como buffer circular, física em subpixels.

- A caverna é infinita: a cada 8 pixels de câmera, uma coluna nova é gerada na coluna do tilemap que acabou de sair da tela (`(coluna + 1) & 63`).
- Teto e chão fazem um **passeio aleatório**, e a caverna aperta com a distância.
- Gravidade e empuxo alteram a velocidade; a posição é `y16 >> 4`.

## 8. Plataforma

**Conceitos**: gravidade, pulo variável, colisão com o mapa, IA simples.

- A fase é um texto (`'#'` bloco, `'='` plataforma, `'o'` moeda…) copiado para a RAM.
- Colisão pelos **cantos da caixa** do personagem; ao cair sobre um bloco, a posição é alinhada ao topo do tile.
- Soltar o botão A cedo corta a velocidade de subida: **pulo de altura variável**.
- Besouros viram quando há parede à frente **ou quando o chão acaba**.
- Pular sobre um besouro o derrota; encostar de lado tira uma vida.

## 9. JOSÉ BROS

O jogo mais completo, com rolagem lateral: veja o capítulo [19](19-jose-bros.md).

## 10. CURTO-CIRCUITO

**Conceitos**: 3D por lançamento de raios, tabelas, duas páginas de vídeo, máquina de estados.

Tiro em primeira pessoa com 64 fases. O capítulo [29](29-curto-circuito-3d.md) explica desde o começo, com um programa pequeno para construir em aula.

## Como estudar um jogo

1. Jogue.
2. Leia o comentário do topo do arquivo (conceitos usados).
3. Pause durante o jogo e observe as abas **PPU** (tilemap e OAM) e **Memória** ($0300: variáveis globais).
4. Mude uma constante (velocidade, gravidade) e recompile.
5. Faça um exercício do capítulo 21.
