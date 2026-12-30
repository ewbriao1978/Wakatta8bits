# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Datas no formato AAAA-MM-DD.

## [1.6.1] — 2026-12-30

### Alterado
- CURTO-CIRCUITO: as senhas foram removidas. O título pede só ENTER, e o jogo começa sempre no setor 1.

## [1.6.0] — 2026-12-29

### Adicionado
- **Jogo 10 — CURTO-CIRCUITO**: tiro em primeira pessoa em 3D, com 64 fases (8 mundos), 6 inimigos, 2 chefes, 3 armas, cartões, passagens secretas, mapa e senhas. Nome, personagens, arte, fases e música originais. De 16 a 20 imagens por segundo.
- **Capítulo 29 — CURTO-CIRCUITO: um jogo 3D em primeira pessoa**: parte de um labirinto em papel quadriculado, constrói um 3D pequeno só em C e explica os truques do jogo, com experimentos e roteiro de aula.
- `#pragma otimizar`: otimizador completo e opcional do compilador (cerca de 19% menor).
- Teste do pacote final (`dist/`), que compila todos os exemplos e jogos como a página faz.
- `tools/verificar-curto-circuito.mjs`: piloto automático que termina as fases usando só os botões.
- Testes do jogo e do otimizador (cada exemplo C e cada jogo dá o mesmo resultado com e sem ele).

## [1.5.0] — 2026-12-29

### Adicionado
- **Exemplo C 14 — Cubo 3D que gira**: cubo em perspectiva, girando nos três eixos pelas setas (Shift + setas para o eixo Z), com zoom nos botões A e B e giro automático no START. Usa o sprite 0 para desenhar sem piscar.
- **Biblioteca `wakatta_math.h`**: `sin8`, `cos8`, `fix_mul` e `angle_to_degrees`, com ângulos de 256 passos e ponto fixo (1,0 = 128).
- `draw_line` na `wakatta.h`: reta entre dois pontos, em Assembly.
- **Capítulo 28 — O cubo 3D: seno, cosseno e perspectiva**: do círculo à tela, com contas feitas passo a passo, experimentos e roteiro de aula.
- Testes da biblioteca (os 256 ângulos), da geometria, dos controles, do tempo e da ausência de cintilação do cubo.

### Alterado
- O compilador aceita mais de uma biblioteca embutida no mesmo programa.

## [1.4.1] — 2026-12-29

### Alterado
- O jogo 9, antes WAKATTA BROS, agora se chama **JOSÉ BROS**: o herói Kenta virou **José**, e os Kuromarus, **Cogumaus**. Arquivos renomeados: `games/09-jose-bros.c`, `docs/19-jose-bros.md`, `tools/jose-bros/`, `tools/fase_jose_bros.py` e `tools/verificar-jose-bros.mjs`. Regras, fase, arte e música não mudaram.
- O tile 170 do jogo desenha o "É", porque a fonte do hardware não tem acentos.

## [1.4.0] — 2026-12-14

### Adicionado
- **Capítulo 27 — Os exemplos em Assembly, passo a passo**: os 17 exemplos dos modos Hardware e Assembly explicados instrução por instrução — como ler uma linha (imediato × endereço, rótulos locais, `#<`/`#>`), tabelas de rastreamento de registradores e flags (exemplo 01), pilha (04), comparações (03), soma de 16 bits (06), multiplicação por deslocamento (08), portas da VRAM e planos de bits (12), OAM e DMA (13), NMI e vetores (14), som (15), rolagem (16) e colisão por hardware (17), com a ponte para as funções equivalentes em C.
- O botão **📖 Explicação** passa a abrir também a seção dos exemplos Assembly; o teste exige uma seção `{#asm-NN}` para cada exemplo.

## [1.3.0] — 2026-12-14

### Adicionado
- **Capítulo 24 — Sprites, tiles e paletas do zero (para iniciantes)**: a ligação entre os números 0–3 dos desenhos, as subpaletas `PAL0`–`PAL3` e as 32 gavetas da paleta RAM (`palette_set`), com tabela completa e fórmulas; cada função gráfica explicada parâmetro por parâmetro (`sprite_set`: vaga × desenho; o byte de atributo); um pixel rastreado do código até a tela; camadas e transparência; tabela de erros comuns; e um **roteiro de aula ao vivo** em 10 passos para construir um sprite do zero.
- **Capítulo 25 — Os exemplos em C, passo a passo** (exemplos 01–13) e **capítulo 26 — Os jogos, passo a passo** (os 9 jogos, com mapa de gavetas da paleta, desenhos e vagas de sprite de cada um). O código dos exemplos não mudou.
- Botão **📖 Explicação** na IDE, ao lado da caixa de exemplos: abre, numa nova aba, a seção que explica o exemplo ou jogo aberto (`docs.html#capitulo:ancora`).
- Documentação: títulos com âncora explícita (`## Título {#id}`) e links `capitulo.md#id`; o build gera o campo `guia` de cada exemplo.
- Testes: todo exemplo C e jogo tem seção passo a passo; os programas completos dos capítulos 24–26 compilam e executam.

## [1.2.0] — 2026-12-11

### Alterado
- **Compilar não executa mais.** ⚙ Compilar (Ctrl+Enter) só compila/monta e carrega a ROM; a máquina fica parada em `$8000`. A execução começa apenas com ▶ Executar, Passo, Passo a passo, Passo C ou Quadro. Vale também para os jogos, para abrir exemplos/arquivos e para trocar de modo. Executar ou dar passo com o código editado recompila antes.
- **Painéis de inspeção maiores**: botão ⤢ Ampliar / ⤡ Compactar dá a CPU, Memória etc. uma coluna própria (ou a largura toda em telas médias), com letra maior; ligado por padrão e lembrado. A aba Memória mostra 16, 32 ou 64 linhas (padrão 32).

### Adicionado
- **⏯ Passo a passo** (F8): executa uma instrução por vez automaticamente, no ritmo escolhido (1 a 60 instr/s); para em breakpoint, HLT, BRK ou erro.
- **Destaque do que mudou em cada passo**: registradores e flags alterados (aba CPU), bytes escritos em laranja forte (abas Memória e pilha), faixa "Mudou neste passo" com valores antes → depois, incluindo escritas em E/S; opção "seguir escritas" na Memória.

### Corrigido
- **Som falhava fora de servidor (erro de CORS/origem)**: o áudio usava um AudioWorklet carregado de uma URL `blob:`, recusada em `file://` e por alguns navegadores. Agora usa só blocos `AudioBufferSourceNode` agendados — nada é carregado, funciona em `file://`, GitHub Pages e qualquer hospedagem estática.

## [1.1.0] — 2026-12-10

### Adicionado
- **Wakatta C: `struct`** — campos com `.` e `->`, structs aninhadas, vetores de struct, ponteiro para a própria struct (listas encadeadas), declaração adiantada (`struct P;`), structs globais, locais (na pilha, reentrantes) e `static`, inicializadores `{ … }` aninhados, `sizeof`, cópia de struct inteira (`a = b`). Leiaute sem preenchimento, limite de 256 bytes por struct. Campo de struct global vira endereço fixo; `p->campo` usa `(__ptr),Y` com o deslocamento em Y.
- **Wakatta C: `typedef`, `enum` e `switch`/`case`/`default`** (com *fall-through*; `break` sai do `switch`, `continue` vai ao laço externo).
- Inicializadores com chaves aninhadas em vetores 2D (`{ {1, 2}, {3, 4} }`).
- Exemplo C 13 (struct, enum e switch numa máquina de estados); exercícios 27 e 28; seções novas nos capítulos 14 e 15.
- Realce de sintaxe para `struct`, `enum`, `typedef`, `switch`, `case`, `default`.
- 12 testes novos (362 no total).

### Corrigido
- Vetor 2D com índice variável lia a posição errada (`m[1][j]` devolvia o conteúdo de outra linha): o gerador carregava a linha `m[i]` como valor em vez de usar o seu endereço.
- Diferença de ponteiros (`p - q`) só dividia corretamente para elementos de 1 ou 2 bytes; agora divide por qualquer tamanho.
- Dimensão de vetor global com nome de constante (ex.: `char t[N];` com `N` de um `enum`) causava erro interno do compilador.
- Escrita em elemento ou campo de variável `const` (`k.x = 1`, `tab[0] = 1`) agora é recusada (antes gravava na ROM sem efeito).

### Continua sem suporte
- `union`; struct passada ou devolvida por valor (use ponteiros); struct local com inicializador.

## [1.0.0] — 2026-12-10

Reconstrução completa a partir da auditoria da v0.1 (ver `AUDIT.md` e `ARCHITECTURE_DECISIONS.md`). A v0.1 original foi preservada, sem alterações, em `Wakatta8bits_v0.1/`.

### Adicionado
- **Núcleo** (`src/core`): tabela única da ISA (64 instruções, 14 modos, 189 opcodes) usada pela CPU, pelo assembler, pelo desmontador e pela documentação; CPU com modo `n,S`, WAI, HLT e detecção de erros de pilha; barramento com E/S mapeada; tempo de 29 868 ciclos/quadro; PPU por linha (bitmap, tiles, sprites 8 × 8/8 × 16, rolagem 512 × 480, `SPLIT_Y`, colisão, sprite 0, DMA); APU com 4 canais; entrada com bordas por quadro; gerador aleatório e console.
- **Assembler** de duas passagens com expressões, diretivas, rótulos locais, listagem, `.LINE` e mensagens com linha e coluna; **desmontador**.
- **Compilador Wakatta C**: pré-processador, lexer, parser descendente recursivo, análise semântica, gerador comentado, otimizador de janela, crt0 e rotinas de apoio, eliminação de funções não usadas, mapa de linhas.
- **Biblioteca `wakatta.h`**: gráficos, tiles, sprites, câmera, tempo, entrada, som, música, utilitários de jogo e console; `draw_tile` e `sprite_set` em Assembly.
- **IDE**: modos Hardware/Assembly/C/Jogos, editor com realce e breakpoints, execução, passo por instrução, linha de C e quadro, velocidade, painéis de CPU, memória, PPU, paleta e editor de tiles, áudio, barramento e C → Assembly; salvar, abrir, exportar projeto `.wakatta.json` e salvamento automático.
- **Tema claro (padrão) e escuro**, e controle do tamanho das letras (80–180 %), lembrados entre sessões.
- **Plataforma**: vídeo em canvas, áudio por AudioWorklet (com alternativa), teclado configurável pelo diálogo ⌨ Teclas, Gamepad API e joystick virtual.
- **29 exemplos** (17 Assembly, 12 C) e **9 jogos** originais, incluindo WAKATTA BROS.
- **Documentação**: capítulos 00–23, FAQ, glossário; visualizador `docs.html` com busca; página inicial `index.html`.
- **Ferramentas**: `tools/build.mjs` (pacote único `dist/wakatta8bits.js`), `tools/gerar-docs-isa.mjs`, `tools/verificar-wakatta-bros.mjs`, `tools/fase_wakatta_bros.py`, `tools/wakatta-bros/montar.py`.
- **350 testes automáticos** em `tests/`.

### Corrigido (em relação à v0.1)
- Instruções com tamanho e codificação definidos em lugares divergentes.
- Pilha de chamadas fora da memória emulada; Reset que apagava o programa.
- Ausência de modelo de tempo, VBlank e interrupções.
- Teclado global que impedia digitar no editor.
- APU inacessível pelo barramento.
- Página que não abria por `file://`.
- Documentação que anunciava recursos inexistentes.

### Limitações conhecidas
Ver `docs/23-limitacoes-e-diferencas.md` e `TECHNICAL_DEBT.md`.

## [0.1] — versão inicial
Protótipo original (preservado em `Wakatta8bits_v0.1/`).
