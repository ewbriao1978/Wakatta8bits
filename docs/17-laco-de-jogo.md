# 17. O laço de jogo

Todo jogo da Wakatta8bits tem a mesma estrutura:

    int main() {
        graficos();                  /* paletas, tiles, sprites: uma vez */
        while (1) {
            tela_titulo();           /* espera START */
            jogar();                 /* até perder */
            tela_fim();
        }
    }

    char jogar(void) {
        while (1) {
            ler_controles();
            atualizar();             /* física, colisões, inimigos, pontos */
            desenhar();              /* sprite_set, draw_tile, draw_number */
            wait_vblank();           /* dorme até o próximo quadro */
        }
    }

## Por que `wait_vblank()`

1. **Ritmo constante**: o jogo anda 60 vezes por segundo, independente do computador.
2. **Sem gastar a CPU à toa**: `WAI` dorme até o VBlank.
3. **Atualização segura**: os sprites são copiados por DMA durante o intervalo vertical, quando a PPU não está desenhando.
4. **Música**: o sequenciador avança um passo a cada quadro.

## O orçamento de 29 868 ciclos

Tudo entre dois `wait_vblank()` precisa caber em um quadro. Se passar, o jogo perde o VBlank e roda a 30 quadros/s (metade da velocidade). Os testes automáticos medem a carga de cada jogo:

| Jogo | Carga típica por quadro |
|---|---|
| Pong | ~2 400 ciclos (8 %) |
| Breakout | ~1 700 ciclos |
| Invasores | ~4 500 ciclos |
| Shooter vertical | ~10 400 ciclos (35 %) |
| Plataforma | ~11 700 ciclos (39 %) |
| WAKATTA BROS | até ~25 000 ciclos nos quadros mais pesados |

Só telas de carregamento (montar uma fase, gerar um labirinto) passam do orçamento — e isso é aceitável porque o jogador não está jogando naquele instante.

## Técnicas para caber no quadro

- **Desenhe só o que mudou.** O tilemap "lembra" o cenário; redesenhe só o placar quando os pontos mudam.
- **Use `char`** em contadores, índices e coordenadas pequenas.
- **Divida o trabalho grande** entre quadros: WAKATTA BROS desenha cada coluna nova da fase em duas metades.
- **Use o hardware**: mover 40 naves dos Invasores pelo scroll custa duas escritas; mover 40 sprites custaria ~7 000 ciclos.
- **Use tabelas** em vez de contas: o Shooter usa uma tabela de seno de 32 posições.
- **Evite `*`, `/` e `%` gerais** no laço; prefira potências de 2 (`x >> 3`, `x & 7`) ou constantes pequenas.
- **Teste com o painel CPU**: pause e veja o número de ciclos; ou use o botão Quadro.

## Física com subpixels

A CPU não tem números fracionários. Para movimentos suaves, guarde a posição multiplicada por 16:

    int y16;  int vy;           /* posição × 16 e velocidade em 1/16 de pixel */
    vy = vy + 3;                /* gravidade: 3/16 px por quadro² */
    y16 = y16 + vy;
    y = y16 >> 4;               /* pixel real */

É o que fazem Plataforma, Nave e WAKATTA BROS.

## Estados do jogo

Telas de título, pausa e fim de jogo são laços menores que esperam um botão:

    draw_text(13, 14, "PAUSA", PAL0);
    wait_vblank();
    while (!key_pressed(BTN_START)) wait_vblank();

Note o `wait_vblank()` antes do laço: sem ele, o mesmo aperto de START que pausou o jogo seria lido de novo e despausaria na hora.
