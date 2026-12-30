# Wakatta8bits

**Laboratório de Arquitetura de Computadores e Desenvolvimento de Jogos**
Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.

Um computador de 8 bits completo, simulado no navegador, para aprender como uma máquina funciona por dentro — da CPU ao jogo pronto.

**Use online:** https://ewbriao1978.github.io/Wakatta8bits/ — página inicial · [IDE](https://ewbriao1978.github.io/Wakatta8bits/ide.html) · [Documentação](https://ewbriao1978.github.io/Wakatta8bits/docs.html)

## O que tem

- **CPU de 8 bits** (A, X, Y, SP, PC, flags N V I Z C), 64 instruções, 14 modos de endereçamento, 189 opcodes, ciclos explicáveis.
- **64 KB de memória** com RAM, ROM, pilha e E/S mapeada em memória.
- **PPU**: 256 × 240, paleta de 256 cores, camada bitmap, tiles 8 × 8, tilemap 64 × 60 com rolagem e divisão de tela, 64 sprites 8 × 8 ou 8 × 16, colisão por hardware, VBlank e NMI.
- **APU**: Pulse 1 e 2, Triangle e Noise, com envelope, sweep e duração.
- **Controles**: teclado, Gamepad API e joystick na tela.
- **Assembler** com expressões, diretivas, rótulos locais, listagem e mensagens de erro com linha e coluna.
- **Compilador Wakatta C** (subconjunto de C, escrito em JS) com as bibliotecas `wakatta.h` e `wakatta_math.h` (seno, cosseno e ponto fixo), mapa de linhas C ↔ Assembly e otimizador comentado.
- **IDE** com modos Hardware, Assembly, C e Jogos; editor com realce e breakpoints; passo a passo por instrução, por linha de C e por quadro; painéis de CPU, memória, PPU, paleta e editor de tiles, áudio, barramento e C → Assembly.
- **Tema claro (padrão) ou escuro** e **botões A− / A+** para o tamanho das letras.
- **31 exemplos** (17 em Assembly, 14 em C, com um **cubo 3D** que gira nos três eixos) e **10 jogos**: Pong, Snake, Breakout, Invasores, Labirinto, Shooter vertical, Nave na caverna, Plataforma, **JOSÉ BROS** e **CURTO-CIRCUITO** (3D em primeira pessoa, com 64 fases) — todos originais, escritos em Wakatta C e executados pela máquina virtual.
- **Documentação** em português: 30 capítulos, FAQ e glossário (também dentro do site, em `docs.html`).

## Como usar

Não precisa instalar nada.

O jeito mais simples é abrir o endereço online acima. Para usar sem internet, baixe o repositório:

1. Abra **`index.html`** (página inicial) ou **`ide.html`** (laboratório) no navegador — funciona por duplo clique, sem servidor e sem internet.
2. Escolha um modo e um exemplo e clique em **Compilar** (Ctrl+Enter) — isso só compila e carrega. Depois clique em **▶ Executar** (F5), em **⏭ Passo** (F10) ou em **⏯ Passo a passo** (F8); a cada passo, registradores e bytes de memória alterados ficam destacados.
3. Para jogar: modo **Jogos**, abra um jogo, clique em **▶ Executar**, depois na tela, e aperte **Enter**. Setas movem, **X** = A, **Z** = B.

Comece pela [Introdução](docs/00-introducao.md). Iniciante em programação? Veja [Sprites, tiles e paletas do zero](docs/24-sprites-tiles-e-paletas.md) e os guias passo a passo dos [exemplos C](docs/25-exemplos-c-passo-a-passo.md), dos [jogos](docs/26-jogos-passo-a-passo.md) e dos [exemplos Assembly](docs/27-exemplos-assembly-passo-a-passo.md). Como se faz um jogo 3D? Veja o [capítulo 29](docs/29-curto-circuito-3d.md).

## Para desenvolvedores

Requer apenas **Node.js 18+** (sem dependências npm).

| Comando | O quê |
|---|---|
| `node --test tests/*.test.js` | roda os 421 testes (CPU, assembler, hardware, compilador, todos os exemplos e jogos) |
| `node tools/build.mjs` | gera `dist/wakatta8bits.js` (pacote único) e embute exemplos, jogos e documentação |
| `node tools/gerar-docs-isa.mjs` | gera `docs/05-referencia-isa.md` a partir da tabela da ISA |
| `node tools/verificar-jose-bros.mjs` | piloto automático que completa a fase de JOSÉ BROS (1 a 4 min) |
| `node tools/verificar-curto-circuito.mjs 1 64` | piloto automático que termina os setores de CURTO-CIRCUITO, do primeiro ao último número dado (uns 6 min para os 64) |
| `node tools/curto-circuito/montar.mjs` | monta `games/10-curto-circuito.c` a partir do modelo, do motor, da arte e das fases |
| `python3 tools/jose-bros/montar.py --gravar` | monta `games/09-jose-bros.c` a partir do modelo, da arte e da fase |
| `python3 -m http.server` | opcional: servir a pasta localmente |

Os mesmos comandos estão em `package.json` (`npm test`, `npm run build`…), para quem usa npm.

### Estrutura

    src/core        hardware: isa, cpu, ppu, apu, machine, fonte
    src/tools       assembler, desmontador
    src/compiler    compilador Wakatta C
    src/platform    vídeo, áudio e controles do navegador
    src/ide         interface
    lib             wakatta.h/.c e wakatta_math.h/.c
    examples        exemplos em Assembly e C
    games           jogos
    docs            documentação
    tests           testes automáticos
    tools           build e utilitários

Decisões de projeto: `ARCHITECTURE_DECISIONS.md`. Situação e próximos passos: `ROADMAP.md`, `TECHNICAL_DEBT.md`, `CHANGELOG.md`. Auditoria da v0.1: `AUDIT.md`.

## Limitações

Resumo (detalhes em [23 — Limitações e diferenças](docs/23-limitacoes-e-diferencas.md)):

- A arquitetura é **inspirada** em consoles de 8 bits, mas não é compatível com eles e não executa ROMs de terceiros.
- Wakatta C não tem `union`, `float`, `long`, ponteiros para função nem struct passada por valor (use ponteiros); a pilha de 256 bytes limita a recursão.
- Nenhum dispositivo gera IRQ nesta versão.
- Projetos ficam no armazenamento local do navegador; exporte os importantes.
- A IDE foi testada no Chrome; outros navegadores não foram testados sistematicamente.

## Licença e créditos

Licença MIT — veja `LICENSE`. Todo o código, a arte, as músicas e as fases são originais deste projeto. Nenhum material de terceiros é usado.

Projeto educacional independente: não possui vínculo, endosso ou homologação institucional.
