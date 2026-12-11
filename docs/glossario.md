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
| **Byte** | 8 bits; valores de 0 a 255 |
| **Carry (C)** | flag de "vai-um" / "não houve empréstimo" |
| **Ciclo** | unidade de tempo da CPU; um quadro tem 29 868 |
| **Compilador** | programa que traduz uma linguagem de alto nível (C) para Assembly |
| **Complemento de dois** | representação de números negativos em binário |
| **crt0** | código de partida que prepara a memória e chama `main` |
| **DMA** | *Direct Memory Access*: cópia de bloco feita pelo hardware sem a CPU executar instruções |
| **Envelope** | variação automática do volume de uma nota ao longo do tempo |
| **E/S mapeada em memória** | dispositivos acessados por endereços, com as mesmas instruções de memória |
| **Flag** | bit do registrador P que indica uma condição do último resultado |
| **Little-endian** | ordem em que o byte baixo de um número de 16 bits vem primeiro |
| **Metatile** | bloco maior (ex.: 16 × 16) formado por vários tiles |
| **NMI** | *Non-Maskable Interrupt*: interrupção que não pode ser desligada pela flag I; aqui, gerada no VBlank |
| **Opcode** | código numérico de uma instrução |
| **OAM** | *Object Attribute Memory*: memória com a posição, tile e atributos dos 64 sprites |
| **Página zero** | endereços $0000–$00FF, acessados com instruções menores e mais rápidas |
| **Paleta** | conjunto de cores disponíveis; a subpaleta escolhe 4 delas para um tile |
| **PC** | *Program Counter*: endereço da próxima instrução |
| **Peephole** | otimização que examina pequenas janelas de instruções vizinhas |
| **Pilha** | região de memória LIFO ($0100–$01FF) usada por chamadas, interrupções e variáveis locais |
| **PPU** | *Picture Processing Unit*: o processador de vídeo (capítulo 11) |
| **Quadro** | uma imagem completa da tela; 60 por segundo |
| **Registrador** | pequena memória dentro da CPU (A, X, Y, SP, PC, P) |
| **ROM** | memória somente de leitura; aqui guarda o programa |
| **Scroll** | deslocamento da área visível sobre o tilemap |
| **SP** | *Stack Pointer*: indica o topo da pilha |
| **Sprite** | objeto móvel desenhado sobre o fundo |
| **Subpixel** | fração de pixel, usada para movimentos suaves com inteiros |
| **Sweep** | variação automática da frequência de uma nota |
| **Tile** | bloco de 8 × 8 pixels com 4 cores |
| **Tilemap** | grade de números de tiles que forma o fundo |
| **VBlank** | intervalo vertical: período entre quadros em que a PPU não desenha |
| **VRAM** | memória de vídeo da PPU (tiles, tilemap, atributos, paleta) |
