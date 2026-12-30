# Glossário

| Termo | Significado |
|---|---|
| **Acumulador (A)** | registrador onde ficam os resultados das operações aritméticas e lógicas |
| **APU** | *Audio Processing Unit*: o processador de som (capítulo 13) |
| **Assembler** | programa que traduz Assembly (texto) em código de máquina (bytes) |
| **Atributo** | byte que define subpaleta e espelhamento de um tile ou sprite |
| **Backdrop** | cor de fundo da tela, entrada $3F00 da paleta |
| **Barramento** | conjunto de linhas que liga CPU, memória e dispositivos (endereço, dados, controle) |
| **Breakpoint** | ponto de parada: a execução pausa ao chegar nele |
| **Bresenham** | algoritmo que desenha retas só com somas e subtrações (capítulo 28) |
| **Byte** | 8 bits; valores de 0 a 255 |
| **Carry (C)** | flag de "vai-um" / "não houve empréstimo" |
| **Ciclo** | unidade de tempo da CPU; um quadro tem 29 868 |
| **Compilador** | programa que traduz uma linguagem de alto nível (C) para Assembly |
| **Complemento de dois** | representação de números negativos em binário |
| **crt0** | código de partida que prepara a memória e chama `main` |
| **DDA** | jeito de seguir uma reta num quadriculado saltando de linha em linha (capítulo 29) |
| **DMA** | *Direct Memory Access*: cópia de bloco feita pelo hardware sem a CPU executar instruções |
| **Envelope** | variação automática do volume de uma nota ao longo do tempo |
| **E/S mapeada em memória** | dispositivos acessados por endereços, com as mesmas instruções de memória |
| **Flag** | bit do registrador P que indica uma condição do último resultado |
| **Little-endian** | ordem em que o byte baixo de um número de 16 bits vem primeiro |
| **Máquina de estados** | objeto que está sempre em um de poucos estados e muda por regras simples, como um inimigo que dorme, caça ou ataca |
| **Metatile** | bloco maior (ex.: 16 × 16) formado por vários tiles |
| **NMI** | *Non-Maskable Interrupt*: interrupção que não pode ser desligada pela flag I; aqui, gerada no VBlank |
| **Opcode** | código numérico de uma instrução |
| **OAM** | *Object Attribute Memory*: memória com a posição, tile e atributos dos 64 sprites |
| **Página zero** | endereços $0000–$00FF, acessados com instruções menores e mais rápidas |
| **Paleta** | conjunto de cores disponíveis; a subpaleta escolhe 4 delas para um tile |
| **Paleta mestra** | as 256 cores fixas do hardware (índice = matiz × 16 + luminosidade) |
| **Paleta RAM** | as 32 entradas ("gavetas") da VRAM em $3F00–$3F1F, cada uma com uma cor da paleta mestra; escritas com `palette_set` |
| **PC** | *Program Counter*: endereço da próxima instrução |
| **Peephole** | otimização que examina pequenas janelas de instruções vizinhas |
| **Perspectiva** | desenhar menor o que está mais longe, dividindo pela distância (capítulo 28) |
| **Pilha** | região de memória LIFO ($0100–$01FF) usada por chamadas, interrupções e variáveis locais |
| **Ponto fixo** | guardar números com vírgula em inteiros, multiplicados por uma escala combinada (capítulo 28) |
| **PPU** | *Picture Processing Unit*: o processador de vídeo (capítulo 11) |
| **Quadro** | uma imagem completa da tela; 60 por segundo |
| **Raycasting** | desenhar um mapa plano em 3D lançando um raio por coluna da tela: perto é alto, longe é baixo (capítulo 29) |
| **Registrador** | pequena memória dentro da CPU (A, X, Y, SP, PC, P) |
| **ROM** | memória somente de leitura; aqui guarda o programa |
| **Scroll** | deslocamento da área visível sobre o tilemap |
| **Seno e cosseno** | altura e distância lateral da ponta de um ponteiro de comprimento 1 (capítulo 28) |
| **SP** | *Stack Pointer*: indica o topo da pilha |
| **Sprite** | objeto móvel desenhado sobre o fundo |
| **Sprite 0** | sprite que avisa o programa, por um bit de `PPU_STATUS`, em que ponto da tela a PPU está |
| **Subpaleta** | grupo de 4 entradas da paleta RAM (`PAL0`–`PAL3`, de fundo ou de sprite) que dá cor aos números 0–3 de um desenho (capítulo 24) |
| **Subpixel** | fração de pixel, usada para movimentos suaves com inteiros |
| **Sweep** | variação automática da frequência de uma nota |
| **Tile** | bloco de 8 × 8 pixels com 4 cores |
| **Tilemap** | grade de números de tiles que forma o fundo |
| **VBlank** | intervalo vertical: período entre quadros em que a PPU não desenha |
| **VRAM** | memória de vídeo da PPU (tiles, tilemap, atributos, paleta) |
