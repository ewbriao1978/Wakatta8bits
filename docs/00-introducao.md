# 0. Introdução

**Wakatta8bits — Laboratório de Arquitetura de Computadores e Desenvolvimento de Jogos.**
Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.

*Wakatta* (わかった) quer dizer, em japonês, "entendi!". É exatamente o objetivo deste laboratório: que você **entenda** como um computador funciona por dentro — não lendo sobre ele, mas programando um.

## O que é

A Wakatta8bits é um computador de 8 bits **completo e simulado no navegador**:

- uma **CPU** de 8 bits com registradores A, X, Y, SP, PC e flags N V I Z C;
- **64 KB de memória** endereçável, com RAM, ROM e dispositivos mapeados em memória;
- um processador de vídeo (**PPU**) com tela de 256 × 240 pixels, paleta de 256 cores, tiles, sprites e rolagem;
- um processador de som (**APU**) com quatro canais sintetizados;
- **controles** (teclado, gamepad e joystick na tela);
- um **assembler**, um **compilador C próprio** (Wakatta C) e um **depurador visual**.

A arquitetura é inspirada nos consoles de 8 bits dos anos 1980, mas é **original**: o conjunto de instruções, o mapa de memória e o hardware de vídeo e som foram projetados para serem fáceis de explicar. Sempre que a Wakatta8bits é diferente do hardware real em que se inspira, a diferença é intencional e está documentada no capítulo [23 — Limitações e diferenças](23-limitacoes-e-diferencas.md).

## Para quem é

- Estudantes de **Organização e Arquitetura de Computadores**: CPU, ciclo de instrução, memória, E/S, interrupções.
- Estudantes de **programação de baixo nível**: Assembly, ponteiros, pilha, convenções de chamada.
- Estudantes de **compiladores**: veja cada linha de C virar Assembly.
- Quem quer **criar jogos** do jeito que eram feitos: com orçamento de ciclos, tiles e sprites.

Não é preciso instalar nada: basta abrir a página no navegador.

## Trilha sugerida

| Etapa | Capítulos | Você vai… |
|---|---|---|
| 1. Fundamentos | 2, 3 | revisar binário/hexadecimal e conhecer os blocos da máquina |
| 2. CPU | 4, 5, 6 | entender registradores, flags, modos de endereçamento e memória |
| 3. Assembly | 7, 8, 27 | escrever programas, laços, sub-rotinas e usar a pilha; estudar cada exemplo passo a passo |
| 4. Dispositivos | 9, 10, 11, 12, 13 | controlar E/S, interrupções, vídeo e som |
| 5. Wakatta C | 14, 15, 16, 24, 25 | programar em C, entender paletas/tiles/sprites e estudar cada exemplo passo a passo |
| 6. Jogos | 17, 18, 19, 26 | entender o laço de jogo e estudar os jogos linha a linha |
| 7. Domínio | 20, 21 | depurar e resolver os exercícios |
| 8. Matemática e 3D | 28, 29 | construir seno e cosseno, girar um cubo e criar um mundo 3D em primeira pessoa |

**Começando a programar agora?** Vá direto ao capítulo [24 — Sprites, tiles e paletas do zero](24-sprites-tiles-e-paletas.md): ele explica, sem pressupor nada, como os números 0–3 dos desenhos, as subpaletas `PAL0`–`PAL3` e as gavetas de `palette_set` se ligam, e termina com um programa construído do zero, passo a passo. Na IDE, o botão **📖 Explicação** abre a explicação detalhada do exemplo ou jogo que estiver aberto (capítulos [25](25-exemplos-c-passo-a-passo.md), [26](26-jogos-passo-a-passo.md) e [27](27-exemplos-assembly-passo-a-passo.md)).

O professor encontra no capítulo [22 — Guia do professor](22-guia-do-professor.md) uma proposta de sequência didática.

## Primeiros passos (5 minutos)

1. Abra a **IDE** (`ide.html`).
2. Escolha o modo **Hardware** no topo e o exemplo **"01 — Registradores e flags"**.
3. Clique em **⚙ Compilar** — o programa é carregado, mas **não** executa. Clique em **⏭ Passo** (ou tecle F10) várias vezes, ou em **⏯ Passo a passo** para a IDE avançar sozinha, e observe os registradores e bytes alterados ficarem destacados nas abas **CPU** e **Memória**.
4. Troque para o modo **C**, abra **"01 — Olá, Wakatta C"**, compile e clique em **▶ Executar**. A mensagem aparece no **Console**.
5. Abra a aba **C → Assembly** e veja as instruções que a CPU realmente executa.
6. No modo **Jogos**, abra **JOSÉ BROS**, clique em **▶ Executar**, depois na tela, e aperte **Enter** (START).

## Organização desta documentação

| Nº | Capítulo |
|---|---|
| 0 | Introdução (este) |
| 1 | [Como usar a IDE](01-como-usar-a-ide.md) |
| 2 | [Sistemas de numeração](02-sistemas-de-numeracao.md) |
| 3 | [Arquitetura geral](03-arquitetura-geral.md) |
| 4 | [A CPU](04-cpu.md) |
| 5 | [Referência da ISA](05-referencia-isa.md) |
| 6 | [Memória](06-memoria.md) |
| 7 | [Assembly](07-assembly.md) |
| 8 | [Pilha e sub-rotinas](08-pilha-e-subrotinas.md) |
| 9 | [Entrada e saída](09-entrada-e-saida.md) |
| 10 | [Interrupções e tempo](10-interrupcoes-e-tempo.md) |
| 11 | [PPU — o vídeo](11-ppu-video.md) |
| 12 | [Gráficos na prática](12-graficos-na-pratica.md) |
| 13 | [APU — o som](13-apu-som.md) |
| 14 | [Do C ao Assembly: o compilador](14-do-c-ao-assembly.md) |
| 15 | [A linguagem Wakatta C](15-wakatta-c.md) |
| 16 | [Biblioteca wakatta.h](16-biblioteca-wakatta-h.md) |
| 17 | [O laço de jogo](17-laco-de-jogo.md) |
| 18 | [Os jogos explicados](18-jogos-explicados.md) |
| 19 | [JOSÉ BROS por dentro](19-jose-bros.md) |
| 20 | [Depuração](20-depuracao.md) |
| 21 | [Exercícios](21-exercicios.md) |
| 22 | [Guia do professor](22-guia-do-professor.md) |
| 23 | [Limitações e diferenças](23-limitacoes-e-diferencas.md) |
| 24 | [Sprites, tiles e paletas do zero (para iniciantes)](24-sprites-tiles-e-paletas.md) |
| 25 | [Os exemplos em C, passo a passo](25-exemplos-c-passo-a-passo.md) |
| 26 | [Os jogos, passo a passo](26-jogos-passo-a-passo.md) |
| 27 | [Os exemplos em Assembly, passo a passo](27-exemplos-assembly-passo-a-passo.md) |
| 28 | [O cubo 3D: seno, cosseno e perspectiva](28-cubo-3d.md) |
| 29 | [CURTO-CIRCUITO: um jogo 3D em primeira pessoa](29-curto-circuito-3d.md) |
| — | [Perguntas frequentes](faq.md) · [Glossário](glossario.md) |

> Projeto educacional independente, de código aberto (licença MIT). Não contém código, imagens, sons ou marcas de terceiros e não possui vínculo, endosso ou homologação institucional.
