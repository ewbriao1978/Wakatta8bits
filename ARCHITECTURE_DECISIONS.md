# DECISÕES ARQUITETURAIS — Wakatta8bits

**Desenvolvido por:** Prof. Dr. Eduardo Wenzel Brião
**Marco:** M0 · **Data:** 2026-12-10

Registro no formato ADR (*Architecture Decision Record*). Situações possíveis:

- **Requisito** — definido pelo professor; não se altera sem aprovação.
- **Proposta — aguarda aprovação** — muda arquitetura, escopo ou requisito; precisa de aval.
- **Decidida (engenharia)** — escolha técnica interna, reversível, tomada com autonomia (§22 do prompt).

> Nenhuma decisão desta página foi implementada. A implementação começa em M1, depois
> da aprovação das propostas marcadas.

---

## Resumo — o que precisa da sua aprovação

| ADR | Pergunta | Recomendação |
|---|---|---|
| **ADR-000** | Substituir os módulos de núcleo da v0.1 (CPU, assembler, compilador, PPU, APU, IDE) em vez de corrigi-los? | **Sim**: a v0.1 fica congelada como referência |
| **ADR-003** | Mnemônicos: estilo 6502 (inglês), nomes da v0.1 (`JZ`, `ADD`…) ou português (como a Aurora)? | **Estilo 6502 + extras didáticos**; o assembler aceita os nomes da v0.1 como apelidos |
| **ADR-005** | Mapa de memória: RAM contígua com I/O em `$6000` ou layout NES (`$2000`/`$4000`)? | **RAM contígua, I/O em `$6000`** |
| **ADR-006** | Tiles de 2 bpp (4 cores, como no NES) ou 4 bpp (16 cores)? | **2 bpp, atributo por tile 8×8** |
| **ADR-009** | `int` do Wakatta C com 16 bits (padrão C) ou 8 bits? | **`char` = 8, `int` = 16** |

As demais ADRs são requisitos ou escolhas de engenharia.

---

## ADR-000 — Destino da v0.1 · *Proposta — aguarda aprovação*

**Problema.** A auditoria (`AUDIT.md`) mostra 24 de 25 testes reprovados, nenhum exemplo
executável, o compilador incapaz de compilar qualquer programa e a ISA incapaz de sustentar
C e jogos.

**Alternativas.**
1. Corrigir a v0.1 no lugar. Preserva os arquivos, mas a ISA mudaria quase inteira (modos,
   flags, pilha), e corrigir A-01 sem tabela única mantém a causa raiz (R1).
2. **Construir a v1 sobre especificação nova, reaproveitando textos, conceito e layout.**

**Recomendação:** alternativa 2. A v0.1 permanece intacta em `Wakatta8bits_v0.1/` e no
`.zip`. Os testes de auditoria migram como testes de regressão.

**Impacto.** Cerca de 150 linhas de JS descartadas. Nenhuma funcionalidade correta é perdida,
porque as poucas partes corretas (carry de ADD, push/pop, `nz`) são triviais e serão
reescritas com testes.

---

## ADR-001 — Arquitetura de software em camadas · *Decidida (engenharia)*

Núcleo puro (sem DOM, testável em Node) separado da interface:

```
src/
├── core/                 hardware virtual — sem DOM, determinístico
│   ├── isa.js            TABELA ÚNICA da ISA (opcode, modo, tamanho, ciclos, flags, doc)
│   ├── cpu.js            interpretador gerado a partir da tabela
│   ├── bus.js            mapa de memória, ROM/RAM, dispositivos
│   ├── ppu.js            estado + renderização para buffer RGBA (Uint8ClampedArray)
│   ├── apu.js            estado + geração de amostras (Float32Array)
│   ├── input.js          estado de botões por quadro
│   ├── system.js         timer, RNG, contador de quadros, console de texto
│   └── machine.js        orquestra quadros: ciclos, VBlank/NMI, sincronismo
├── tools/
│   ├── asm/              lexer, parser, expressões, diretivas, listagem, erros
│   ├── disasm.js         desmontador (dirigido pela mesma tabela)
│   └── image.js          formato executável .wkb (segmentos, símbolos, mapa de depuração)
├── compiler/             Wakatta C: lexer, parser, ast, sema, ir, opt, codegen, preproc
│   └── runtime/          wakatta.h + biblioteca em Assembly
├── platform/             adaptadores do navegador: canvas, Web Audio, teclado, Gamepad, storage
└── ide/                  interface: editor, painéis, depurador, editores gráficos, tema
tests/                    node:test — espelha src/
examples/asm, examples/c, games/
docs/                     capítulos 00–23 (§16 do prompt)
tools/                    serve.mjs (servidor estático), build-single.mjs (pacote único)
```

**Regras:** `core/`, `tools/` e `compiler/` nunca importam `ide/` nem `platform/`. Toda a
lógica de jogo roda **como programa da Wakatta8bits** dentro do emulador (regra 12).

---

## ADR-002 — Tabela única da ISA como fonte da verdade · *Decidida (engenharia)*

**Problema:** a causa raiz de A-01 é o tamanho das instruções estar definido em três lugares.

**Decisão:** `core/isa.js` declara cada par (instrução, modo) com opcode, tamanho, ciclos,
flags afetadas, semântica (função) e texto didático. **A partir dela derivam:**
- a tabela de despacho da CPU;
- a codificação e o cálculo de tamanho do assembler (as duas passagens usam a mesma função);
- o desmontador;
- a referência da ISA em `docs/04-isa/` (gerada por script, nunca editada à mão);
- os testes por opcode e modo.

---

## ADR-003 — ISA: família e mnemônicos · *Proposta — aguarda aprovação*

**Problema:** a decisão 3.1 pede inspiração no NES (CPU 6502) com melhorias didáticas e sem
compatibilidade binária. Falta escolher a "cara" da linguagem de montagem.

| Alternativa | Vantagens | Desvantagens |
|---|---|---|
| **A. Estilo 6502** (`LDA`, `ADC`, `SBC`, `BEQ`, `JSR`…) + extras | O aluno aproveita livros, tutoriais e documentação de NES/6502; transição natural para hardware real | Nomes em inglês, diferentes da Aurora |
| B. Nomes da v0.1 (`ADD`, `JZ`, `PUSH`, `HLT`) | Continuidade com o esboço | Nomenclatura própria sem literatura de apoio |
| C. Português (como a Aurora) | Coerência com a Aurora | Afasta o aluno da referência NES; a Aurora já cumpre esse papel |

**Recomendação: A**, com o assembler aceitando apelidos da v0.1 (`JZ`→`BEQ`, `JNZ`→`BNE`,
`PUSH`→`PHA`…). Esboço (a especificação completa sai em M1):

- **Registradores:** A, X, Y (8 bits); PC (16); SP (8, pilha em `$0100–$01FF`); P = **N V I Z C**
  (sem modo decimal, assim como a CPU do NES).
- **Modos:** implícito, acumulador, imediato `#n`, página zero `zp`, `zp,X`, `zp,Y`, absoluto,
  `abs,X`, `abs,Y`, indireto `(abs)` para JMP, `(zp),Y`, `(zp,X)`, relativo (desvios) e
  **`n,S` (relativo à pilha, melhoria didática)**, que dá ao C variáveis locais e
  recursão legíveis.
- **Melhorias didáticas sobre o 6502:** `ADD`/`SUB` sem carry, além de `ADC`/`SBC`; `PHX/PHY/PLX/PLY`;
  `HLT` (parada para exercícios); `WAI` (espera VBlank/interrupção); `n,S`; ciclos por uma
  **regra simples e explicável** (1 ciclo por byte buscado + 1 por acesso a dados + 1 por
  desvio tomado), em vez da tabela irregular do 6502.
- **Codificação própria e regular** (não binariamente compatível; sem execução de ROMs).
- **Interrupções:** NMI no VBlank (habilitável), IRQ do timer; vetores em `$FFFA–$FFFF`.

**Impacto:** define o assembler, o gerador de código do compilador e toda a documentação.

---

## ADR-004 — Modelo de tempo determinístico · *Decidida (engenharia)*

- A máquina avança em **quadros de 60 Hz** com orçamento fixo de ciclos (valor de partida:
  **29 780 ciclos/quadro**, ≈ 1,79 MHz, como referência ao NES; ajustável em M1 depois de
  medir o desempenho).
- Cada quadro tem fase visível e **VBlank** (flag de status + NMI opcional).
- Entradas são amostradas na fronteira do quadro. O mesmo programa com as mesmas entradas
  produz **exatamente** os mesmos estados, quadros e amostras, o que permite testes de jogos
  com entradas gravadas.
- O emulador roda com `requestAnimationFrame`; se o navegador atrasar, quadros são pulados
  na apresentação, nunca na emulação.

---

## ADR-005 — Mapa de memória · *Proposta — aguarda aprovação*

| Alternativa | Vantagens | Desvantagens |
|---|---|---|
| **A. RAM contígua, I/O em `$6000`** | 24 KB de RAM contínua (bom para C e para ensinar); mapa simples de desenhar no quadro | Endereços diferentes do NES |
| B. Layout NES (`$2000` PPU, `$4000` APU/controle) | Familiaridade com a documentação do NES | RAM fragmentada; o NES tem só 2 KB espelhados, o que é pouco didático |

**Recomendação: A.**

| Faixa | Uso |
|---|---|
| `$0000–$00FF` | Página zero (variáveis rápidas, ponteiros) |
| `$0100–$01FF` | Pilha de hardware |
| `$0200–$02FF` | Cópia da OAM (64 sprites × 4 bytes), enviada por DMA |
| `$0300–$5FFF` | RAM geral |
| `$6000–$603F` | Registradores da PPU |
| `$6040–$607F` | Registradores da APU |
| `$6080–$608F` | Entrada (controles 1 e 2, teclado) |
| `$6090–$60FF` | Sistema: timer, RNG, contador de quadros, console de texto de depuração |
| `$6100–$7FFF` | Reservado (expansão: bancos, salvamento) |
| `$8000–$FFF9` | ROM do programa (32 KB): escritas são bloqueadas e sinalizadas no depurador |
| `$FFFA–$FFFF` | Vetores NMI, RESET e IRQ |

---

## ADR-006 — Wakatta PPU · *Proposta (formato de tile) — aguarda aprovação; restante decidido*

**Decidido:**
- **VRAM própria da PPU**, fora dos 64 KB da CPU, acessada por `PPU_ADDR`/`PPU_DATA` com
  autoincremento (ensina barramento separado, como no NES). Resolve R3.
- **Paleta mestra fixa de 256 cores**, organizada em 16 matizes × 16 luminâncias; índice
  `$00` = preto, `$0F` = branco. **Paleta RAM** de 32 entradas: 4 subpaletas de fundo e 4
  de sprite, com 4 cores cada, e a cor 0 transparente nos sprites. Assim fica explícito que
  "256 cores disponíveis" ≠ "256 cores simultâneas": no modo tile são no máximo 25 cores
  simultâneas por quadro, como no NES (que tem cerca de 54 na paleta mestra).
- **Fundo:** tilemap de 64 × 60 tiles (512 × 480 px, quatro telas), com **scroll X/Y** em
  registradores de 9 bits. Câmera = registradores de scroll.
- **Atributo por tile 8 × 8** (subpaleta, espelhamento H/V, prioridade). No NES o atributo
  vale para blocos de 16 × 16: a granularidade menor é a melhoria didática.
- **Sprites:** 64 na OAM, 8 × 8 ou 8 × 16, prioridade por índice e por bit de atributo,
  **limite de 16 por scanline** (o NES tem 8), com flag de *overflow*.
- **Colisão em hardware:** flag *sprite 0 hit* (como no NES) + registrador de colisão
  sprite×sprite (melhoria didática).
- **Modo bitmap didático** (256 × 240, 1 índice por pixel) para as primeiras aulas
  (`draw_pixel`), também na VRAM.
- **Status:** VBlank, sprite 0 hit e *overflow*; NMI habilitável.
- Renderização para buffer RGBA no núcleo (testável por hash); o canvas apenas exibe.

**Proposta — formato dos tiles:**

| Alternativa | Vantagens | Desvantagens |
|---|---|---|
| **2 bpp** (16 B/tile, 4 cores) | Igual ao NES; editor simples; ensina a restrição de cor | Arte mais limitada |
| 4 bpp (32 B/tile, 16 cores) | Arte mais rica | Afasta do NES; dobra a memória de padrões |

**Recomendação: 2 bpp.**

---

## ADR-007 — Wakatta APU · *Decidida (engenharia)*

- Canais **Pulse 1, Pulse 2** (duty 12,5/25/50/75%), **Triangle** e **Noise** (LFSR de 15
  bits, modos longo e curto), cada um com período de 11 bits, volume de 4 bits, **envelope**
  e **contador de duração**. *Sweep* nos pulses.
- **5º canal:** não entra na v1. O DMC do NES depende de amostras gravadas, o que contraria
  a proposta de síntese. Pode ser reavaliado como canal de *wavetable* de 32 amostras se
  houver demanda pedagógica (ROADMAP, pós-M11).
- **Núcleo gera amostras em JS puro** (testável em Node). A saída usa um `AudioWorklet` que
  só toca o buffer. A ativação exige gesto do usuário (política dos navegadores) e é
  documentada.
- O sequenciador musical é **software** (biblioteca em Assembly/C rodando na CPU), e não
  hardware mágico: o aluno vê a música como dados mais código.

---

## ADR-008 — Entrada · *Decidida (engenharia)*

- Registrador por controle com **1 bit por botão** (↑ ↓ ← → A B SELECT START), mais
  registradores de **borda** (pressionado/solto neste quadro). É mais simples que o
  registrador de deslocamento serial do NES, que será explicado na documentação como
  comparação.
- Fontes: teclado **configurável**, joystick virtual na tela (toque) e Gamepad API.
  Todas resultam no mesmo estado.
- Atalhos do jogo **só valem com o foco na tela do emulador** (corrige I-01).

---

## ADR-009 — Tipos do Wakatta C · *Proposta — aguarda aprovação*

| Alternativa | Vantagens | Desvantagens |
|---|---|---|
| **`char` = 8, `int` = 16 bits** | Conforme o padrão C (`int` ≥ 16); coordenadas > 255 (cenários maiores que a tela); igual ao cc65 | Gerador de código mais trabalhoso; aritmética de `int` mais lenta |
| `int` = 8 bits | Assembly gerado curto e fácil de ler | Não é C; `int x = 300` estoura; mundo do Wakatta Bros > 256 px exige truques |

**Recomendação:** `char`/`unsigned char` = 8, `int`/`unsigned` = 16. O professor pode usar
`char` nas primeiras aulas para mostrar o Assembly mais curto, e a matriz de compatibilidade
documentará o custo de cada tipo.

Demais decisões do compilador (engenharia): passagem de parâmetros e locais na pilha via
modo `n,S`; IR de três endereços; matriz de compatibilidade da linguagem em
`docs/15-wakatta-c/`; nenhum recurso é anunciado sem teste (regra 9).

---

## ADR-010 — Tema visual e acessibilidade da IDE · *Requisito (professor, 2026-12-10)*

- **Fundo claro por padrão.**
- **Botão de alternância claro/escuro**, à escolha do usuário. Inclui fundo de botões e
  painéis; a escolha é lembrada no navegador.
- **Botão de aumento/redução do tamanho da letra** (escala global, para projeção em sala),
  também lembrado.
- Implementação: tokens CSS em `:root` (cores, espaçamentos, `--escala-fonte`), tema escuro
  via `[data-tema="escuro"]`; o tamanho em `rem` multiplica toda a interface, inclusive o
  editor. A tela do console emulado não muda de cor com o tema (é hardware).
- Contraste mínimo WCAG AA nos dois temas; créditos sempre visíveis (corrige I-09).
- Identidade: pixel art e retrocomputação nos detalhes (logotipo, ícones, molduras), mas com
  tipografia legível para o corpo do texto.

---

## ADR-011 — Distribuição estática · *Decidida (engenharia)*

- Sem backend, sem `npm install` para o aluno, sem CDN obrigatória.
- ES Modules não carregam de `file://` (defeito I-02). Por isso:
  - `tools/serve.mjs`: servidor estático de cerca de 40 linhas, só com Node (para o professor);
  - `tools/build-single.mjs`: gera `dist/wakatta8bits.html` em **arquivo único**, que abre
    com duplo clique e serve para o Teaching Hub ou um pendrive.
- Projetos salvos em `localStorage`, com **exportar/importar** `.wakatta` (JSON) para não
  depender do navegador.

---

## ADR-012 — Editor de código · *Decidida (engenharia)*

Editor próprio: `<textarea>` com camada de destaque sincronizada, numeração de linhas,
marcação de erro e *gutter* de breakpoints. Evita dependência externa (regra 5). Se o
desempenho com arquivos grandes (o Wakatta Bros) se mostrar insuficiente em M2, avalia-se
o CodeMirror 6 vendorizado (sem CDN), com justificativa registrada aqui.
