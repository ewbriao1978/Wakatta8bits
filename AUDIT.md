# AUDITORIA — Wakatta8bits v0.1

**Projeto:** Wakatta8bits — Laboratório de Arquitetura de Computadores e Desenvolvimento de Jogos
**Desenvolvido por:** Prof. Dr. Eduardo Wenzel Brião
**Marco:** M0 — Auditoria e especificação
**Data:** 2026-12-10
**Objeto auditado:** `Wakatta8bits_v0.1/` (extraído de `Wakatta8bits_v0.1.zip`, sem alterações)

---

## 0. Resumo executivo

A v0.1 é um **esboço de interface**, não uma base funcional. A auditoria executou o código
em Node.js 22 e criou 25 testes automatizados; **24 falham**. Em particular:

| Verificação | Resultado |
|---|---|
| Exemplos Assembly que executam corretamente | **0 de 3** |
| Exemplos C que compilam | **0 de 2** |
| Programas C quaisquer que compilam | **0** (o compilador rejeita até `int main(){}`) |
| Instruções que acessam memória codificadas corretamente | `LDA/LDX/LDY` abs e saltos sim; **`STA/STX/STY/INC/DEC` não** |
| Áudio controlável por programa | **Não** (registradores sonoros não chegam à APU) |
| Tiles, sprites, scroll, paleta editável, depurador, breakpoints | **Inexistentes** |
| Testes automatizados existentes | **Nenhum** |

O defeito mais grave é uma **inconsistência entre assembler e CPU** (A-01): o assembler
codifica `STA $3000` em 2 bytes e a CPU lê 3. Toda escrita em memória cai em endereço
errado e desalinha a execução. Por isso nenhum programa da v0.1 que grava em memória
funciona, incluindo o primeiro exemplo (`7 + 5 → $3000`).

O README e a documentação **anunciam recursos que não existem** ("ruído simples",
"exemplos e jogos iniciais", `void`, expressões inteiras, execução por duplo clique em
`index.html`). Isso contraria a regra 9 do projeto.

**Recomendação:** congelar a v0.1 como referência histórica e construir a v1 sobre uma
especificação formal (ISA em tabela única, mapa de memória, PPU e APU por registradores).
Reaproveitar conceitos, textos e a identidade visual, mas não os módulos de núcleo. A
justificativa está na §11, e as decisões que dependem de aprovação estão em
`ARCHITECTURE_DECISIONS.md`.

---

## 1. Inventário do projeto

```
Wakatta-8bits/
├── Wakatta8bits_v0.1.zip          17 770 B   pacote original (preservado)
└── Wakatta8bits_v0.1/             cópia extraída, NÃO modificada pela auditoria
    ├── index.html        2 304 B   IDE: editor <textarea>, canvas, painéis
    ├── styles.css        2 947 B   tema escuro fixo, CSS minificado em 1 linha
    ├── README.md         2 897 B
    ├── LICENSE             691 B   MIT incompleta (ver D-12)
    ├── src/
    │   ├── isa.js          824 B   tabela de opcodes, endereços de I/O, tela
    │   ├── cpu.js        2 916 B   CPU (36 linhas)
    │   ├── assembler.js  2 496 B   assembler 2 passagens (46 linhas)
    │   ├── compiler.js   3 829 B   "compilador" C (20 linhas, densas)
    │   ├── ppu.js        1 513 B   framebuffer + pixel/retângulo (10 linhas)
    │   ├── apu.js          587 B   1 oscilador Web Audio (6 linhas)
    │   └── main.js       3 560 B   cola de UI (29 linhas)
    ├── examples/asm/  01_soma.asm, 02_graficos.asm, 03_teclado.asm
    ├── examples/c/    01_desenho.c, 02_arte.c
    └── docs/          01-arquitetura … 05-guia-do-professor (≈7 KB no total)
```

São cerca de **150 linhas de JavaScript** (muitas com várias instruções por linha), sem
`package.json` original, sem testes, sem build e sem dependências externas.

**Arquivos criados pela auditoria** (a v0.1 continua intacta):

```
Wakatta-8bits/
├── package.json                         script "test:auditoria" (sem dependências)
├── tests/auditoria-v01/v01.test.js      25 testes, node:test
├── AUDIT.md                             este documento
├── ARCHITECTURE_DECISIONS.md
├── ROADMAP.md
└── TECHNICAL_DEBT.md
```

---

## 2. Análise técnica da CPU (`src/cpu.js`, `src/isa.js`)

### 2.1 O que existe

- Registradores A, X, Y (8 bits), PC (16 bits), SP (8 bits), flags Z, N e C.
- 35 opcodes, sem tabela de tamanhos ou ciclos. O modo de endereçamento está embutido
  no nome (`LDA` imediato e `LDA_ABS` absoluto).
- Modos: imediato e absoluto (apenas em loads, stores, INC/DEC e saltos). **Não há**
  modo indexado, indireto, página zero nem relativo.
- Pilha em `$0100–$01FF` para `PUSH`/`POP` (somente o registrador A).
- Toda a memória é RAM de 64 KB. Escritas em `$2000–$2021` também são repassadas a
  `bus.writeIO`.

### 2.2 Correto e reaproveitável como conceito

- `fetch`/`word` em little-endian, wrap de 16 bits no PC.
- `nz()` para Z/N; carry de `ADD/ADC` (`C = soma > 255`).
- `SUB`/`CMP` com C = "sem empréstimo" (convenção do 6502), coerente entre si.
- `push`/`pop` decrescentes em `$0100+SP`.

### 2.3 Defeitos

| ID | Defeito | Evidência |
|---|---|---|
| **C-01** | `JSR`/`RTS` usam um **array JavaScript** (`this.callStack`), não a pilha da memória. SP não muda em chamadas. Isso contradiz o objetivo didático ("pilha e chamadas de subrotinas"): o aluno não vê o endereço de retorno na memória. | `cpu.js:29`; teste C-01 |
| **C-02** | `RTS` com pilha vazia é ignorado em silêncio (`?? this.PC`). | `cpu.js:29`; teste C-02 |
| **C-03** | `reset()` **realoca toda a memória**, o que apaga o programa. Na IDE, depois de "Reset", "Executar" roda NOPs pela memória zerada (`lastProgram` continua definido e não recompila). | `cpu.js:4`, `main.js:22,24`; teste C-03 |
| **C-04** | Sem flag V (overflow) e sem flags de interrupção. Não é possível ensinar aritmética com sinal. | teste C-04 |
| **C-05** | Sem custo em ciclos: não há temporização, quadros nem modelo determinístico de tempo. | teste C-05 |
| C-06 | Sem `SBC` com empréstimo. `SUB` ignora C, então subtrações de 16 bits são impossíveis. | `cpu.js:23` |
| C-07 | Sem transferências (`TAX`, `TXA`, `TSX`…), deslocamentos/rotações, `CPX/CPY`, `BIT`, `PUSH`/`POP` de X/Y/flags, nem desvio por N (`JN`). | `isa.js:2-9` |
| C-08 | Sem modos indexados, o que impede percorrer vetores. Sem endereçamento relativo à pilha, o que impede variáveis locais e recursão no compilador C. | — |
| C-09 | `CMP` e as aritméticas só aceitam imediato: não dá para comparar com o conteúdo da memória. | `cpu.js:22-25` |
| C-10 | Escrita em "ROM" (`$8000+`) permitida: programas podem se autodestruir sem aviso. | `cpu.js:7` |
| C-11 | Ler um registrador de I/O devolve o último valor escrito (RAM comum), sem semântica de leitura (status, VBlank…). | `cpu.js:6` |
| C-12 | Sem interrupções (NMI/IRQ), vetores ou instrução de espera de quadro. Um jogo não sincroniza com a tela. | — |
| C-13 | Opcode inválido lança exceção JS sem estado de CPU utilizável para o depurador. | `cpu.js:15` |

**Conclusão:** a ISA v0.1 é pequena demais para sustentar o compilador C, vetores, sprites
e jogos. A CPU não é reaproveitável como implementação; será gerada a partir da nova
tabela de ISA (ADR-002).

---

## 3. Análise do assembler (`src/assembler.js`)

### 3.1 O que existe

Duas passagens; rótulos `nome:`; comentários `;` e `//`; literais `$FF`, `0xFF` e decimais;
diretivas `.ORG`, `.BYTE` e `.WORD`.

### 3.2 Defeitos

| ID | Defeito | Evidência |
|---|---|---|
| **A-01** | **Codificação incompatível com a CPU.** `STA/STX/STY/INC/DEC` com endereço recebem só **1 byte** de operando (o byte baixo), mas a CPU lê **2**. `STA $3000` vira `20 00`, a CPU consome o próximo opcode como byte alto e a execução desalinha. | `assembler.js:25-28,42-43` × `cpu.js:16,21,26`; testes A-01, E-01, E-02 |
| **A-02** | `.ORG` altera o contador, mas os bytes são emitidos em sequência num único vetor com `origin` fixo em `$8000`. Código depois de `.ORG` fica no endereço errado. | `assembler.js:30,45`; teste A-02 |
| A-03 | Diretivas sensíveis a maiúsculas (`.org` falha), embora os mnemônicos não sejam. | `assembler.js:20`; teste A-03 |
| A-04 | Sem validação de faixa: `LDA #300` vira `LDA #44` em silêncio. | `emit(v&255)`; teste A-04 |
| A-05 | Rótulo duplicado aceito (prevalece o último). | teste A-05 |
| A-06 | Rótulo inexistente produz "operando inválido", sem distinguir de erro de sintaxe. | teste A-06 |
| A-07 | Erros sem coluna, sem listagem, sem mapa de símbolos para o depurador e sem mapa linha → endereço. | — |
| A-08 | Sem expressões (`base+1`, `<rotulo`, `>rotulo`), constantes (`.EQU`/`=`), strings em `.BYTE` nem `.INCLUDE`. | — |
| A-09 | `;` e `//` dentro de strings cortam a linha (corte ingênuo por `split`). | `assembler.js:13` |
| A-10 | A primeira passagem usa `s.split(/\s+/)` e a segunda usa regex: dois parsers diferentes para a mesma linha, o que é a origem estrutural de A-01. | `assembler.js:23,38` |

**Conclusão:** reescrever com lexer próprio, **tabela de ISA única** (que dirige tamanho e
codificação nas duas passagens) e testes gerados a partir dessa tabela para todo opcode e
modo.

---

## 4. Análise do compilador (`src/compiler.js`)

| ID | Defeito | Evidência |
|---|---|---|
| **K-01** | **Nenhum programa compila.** O lexer classifica `int`, `if`, `while` e `return` como `{t:'id'}`, mas o parser compara `peek().t === 'int'`. A primeira chamada, `eat('int')`, falha com a mensagem contraditória **`Esperado "int", encontrado "int"`**. | `compiler.js:4,12,19`; teste K-01 |
| **K-02** | Comentários `//` e `/* */` não são reconhecidos pelo lexer. Os dois exemplos oficiais começam com comentário e falham já no primeiro caractere. | `compiler.js:3`; testes K-02..K-04 |
| **K-03** | Condição `>` gera `CMP` + `JZ`, que desvia só na igualdade: `if (3 > 5)` executa o ramo verdadeiro. Em `while`, qualquer operador que não seja `<` vira `JZ`. O operador não é validado. | `compiler.js:14-15`; teste K-05 |
| K-04 | Variáveis alocadas em `$3000+` sem escopo e sem limite. `char` e `int` são idênticos (8 bits). | `compiler.js:8` |
| K-05 | Expressões: só `literal/variável (+|-) literal`. `*`, `/` e `%` são reconhecidos pelo lexer mas não suportados. | `compiler.js:9` |
| K-06 | `return` em qualquer lugar vira `HLT`. Não há funções do usuário nem `void`, apesar de o README anunciar `void`. | `compiler.js:13`; README |
| K-07 | A função de biblioteca `beep` escreve em `$2020/$2021`, que não produzem som (ver S-01). | `compiler.js:16` |
| K-08 | Sem AST, análise semântica, IR nem mapa linha C → Assembly: parser e gerador estão fundidos. | — |
| K-09 | Mensagens de erro sem linha nem coluna. | — |

Para gerar código correto em `if/while`, o compilador também dependeria dos defeitos
A-01 e C-08 (sem modos indexados nem pilha de quadros).

**Conclusão:** nada é reaproveitável além da ideia de exibir o Assembly gerado. Reescrever
seguindo o pipeline do prompt (lexer → parser → AST → semântica → IR → otimização →
geração).

---

## 5. Análise da PPU (`src/ppu.js`)

O que existe: um framebuffer RGBA de 256 × 240, paleta de 256 cores gerada por senoides,
`pixel()`, `rect()` e `clear()`, com `putImageData` a cada operação.

| ID | Defeito | Evidência |
|---|---|---|
| **P-01** | Protocolo de pixel incoerente. Escrever `PIXEL_Y` desenha o pixel na hora, com cor `pendingColor \|\| v`. Se a cor pendente for 0 ou indefinida, **a coordenada Y vira a cor**. O compilador escreve na ordem X, Y, COR, então `draw_pixel(120,100,250)` pinta com a **cor 100**. | `ppu.js:9`; teste P-01 |
| P-02 | A cor 0 é verde-amarelada (`128,238,18`). Não há preto/branco garantidos, e `screen_clear(BLACK)` do prompt é impossível. | teste P-02 |
| P-03 | A paleta senoidal tem 256 entradas distintas (teste P-03 **passa**), mas não é organizada por matiz e luminância, o que dificulta o uso didático e o editor de paletas. | — |
| P-04 | Não há tiles, tilemap, atributos, sprites (OAM), prioridade, colisão, scroll, camadas nem VBlank: o modelo NES está ausente. | `docs/04` admite |
| P-05 | `BG` e `CLEAR` são idênticos. `RECT_W/H` limitados a 255 sem documentação. | `ppu.js:9` |
| P-06 | `present()` (putImageData) a cada pixel: O(quadro) por pixel, inviável para jogos. | `ppu.js:5-8` |
| P-07 | Renderização acoplada ao `<canvas>`: não testável sem DOM. | `ppu.js:3` |

---

## 6. Análise da APU (`src/apu.js`)

| ID | Defeito | Evidência |
|---|---|---|
| **S-01** | **A CPU não controla a APU.** O barramento de `main.js` liga `writeIO` somente à PPU. `SOUND_FREQ` (`$2020`) e `SOUND_ON` (`$2021`) não têm efeito. O único som é um bipe fixo de 660 Hz no botão "Ativar áudio". | `main.js:8,25`; teste S-01 |
| S-02 | O README afirma "tons e ruído simples": **não há ruído**. Há 1 oscilador por chamada, sem canais, envelope, duty, sequenciador nem registradores. | README × `apu.js` |
| S-03 | `SOUND_FREQ` de 8 bits documentado como "Hz (escala simplificada)" sem escala definida. | `docs/01` |
| S-04 | Síntese só via `OscillatorNode`: não há modelo de amostras testável (determinístico) nem relação com o hardware. | — |

---

## 7. Análise da IDE (`index.html`, `styles.css`, `src/main.js`)

| ID | Defeito | Evidência |
|---|---|---|
| **I-01** | Um `keydown` global chama `preventDefault()` em **Espaço e setas** sem verificar o foco: **não se digita espaço nem se navega com as setas no editor.** (Concluído pela leitura do código, não reproduzido no navegador; a lógica é inequívoca.) | `main.js:26`; teste I-01 |
| **I-02** | **O README manda abrir `index.html` direto**, mas scripts `type="module"` e o `fetch()` dos exemplos são bloqueados em `file://` (Chrome/Edge bloqueiam módulos; `fetch` de arquivo local falha em todos). Só funciona com servidor HTTP, que é o passo 3. | `index.html`, `main.js:17` |
| I-03 | **Tema escuro fixo** (`color-scheme: dark`), sem alternância e sem controle de tamanho de fonte. **Contraria o requisito do professor** (fundo claro, botões claro/escuro à escolha, botão de aumento de letra). | `styles.css` |
| I-04 | Editor `<textarea>` sem destaque de sintaxe, numeração de linhas, marcação de erro nem breakpoints. | `index.html` |
| I-05 | Painel de memória fixo em `$2000–$201F`: não é possível inspecionar programa, pilha nem variáveis. | `main.js:19` |
| I-06 | `KEY` (`$2010`) é escrito pelo próprio host via `cpu.write`, que passa pelo barramento como se fosse escrita da CPU. `keyup` de qualquer tecla zera o registrador (com duas teclas, soltar uma "solta" a outra). | `main.js:26-27` |
| I-07 | Execução contínua: 100 instruções a cada `setInterval` de 16 ms, sem relação com quadros ou ciclos. `refresh()` reconstrói o HTML inteiro a cada tick. | `main.js:22` |
| I-08 | Sem breakpoints, histórico, depurador, editores de tile/sprite/paleta, painel de áudio, salvar/carregar ou importar/exportar. | — |
| I-09 | Responsividade parcial: em telas estreitas o crédito é **ocultado** (`.credit{display:none}`), contrariando a exigência de créditos visíveis. | `styles.css` |

Pontos positivos: estrutura em português, crédito ao autor no cabeçalho e no rodapé,
`image-rendering: pixelated` e `aria-live` no console.

---

## 8. Análise dos exemplos

Execução real (`node`, CPU e assembler da v0.1):

| Exemplo | Resultado esperado | Resultado obtido |
|---|---|---|
| `asm/01_soma.asm` | `$3000 = 12`, HLT | `STA` grava em `$0100`; a CPU percorre 33 020 NOPs e falha com **"Opcode inválido $c em $100"** |
| `asm/02_graficos.asm` | Retângulo na tela | Falha no 2º passo: **"Opcode inválido $28 em $8005"**; nenhuma escrita na PPU |
| `asm/03_teclado.asm` | Ler tecla, gravar, HLT | Nunca para (laço infinito de NOPs); nada gravado em `$3000`; lê a tecla uma única vez, sem laço de polling |
| `c/01_desenho.c` | Compila e desenha | **"C: caractere inesperado perto de `.`"** (comentário não suportado) |
| `c/02_arte.c` | Compila e desenha | Idem (`é` de "Arte geométrica" no comentário) |

Faltam os demais exemplos obrigatórios (§14 do prompt: 17 em Assembly, 12 em C) e todos os
jogos. O README menciona "exemplos e jogos iniciais", mas **não há nenhum jogo**.

---

## 9. Problemas encontrados — consolidado por severidade

**Bloqueantes (impedem qualquer uso didático):** A-01, A-02, K-01, K-02, K-03, C-01, C-03,
P-01, S-01, I-01, I-02.

**Graves (impedem os objetivos do projeto):** C-04, C-05, C-06, C-07, C-08, C-12, P-04, S-02,
I-03 (requisito do professor), I-08.

**Documentação inconsistente com o código (regra 9):**
- README: "ruído simples" (não existe); "exemplos e jogos iniciais" (não há jogos);
  `void` e "expressões inteiras" (não suportados); "abra `index.html`" (não funciona).
- `docs/01`: "I/O `$2000–$20FF`", mas a CPU só intercepta até `$2021`.
- `docs/03`: lista `if/else` e `while` "com comparação simples" como recursos, mas nenhum
  programa compila.
- `docs/02`: "Carga: carrega valor imediato" para LDA, que também tem modo absoluto.

**Licença:** `LICENSE` omite a cláusula de isenção de responsabilidade ("IN NO EVENT SHALL
THE AUTHORS…") do texto MIT padrão (D-12).

---

## 10. Riscos arquiteturais

| Risco | Impacto | Mitigação proposta |
|---|---|---|
| **R1. Divergência de especificação**: tamanho e codificação definidos em três lugares (isa, assembler, cpu), causa raiz de A-01 | Alto | Tabela de ISA única e declarativa, da qual derivam CPU, assembler, disassembler, documentação e testes (ADR-002) |
| **R2. ISA insuficiente para C**: sem indexação nem endereçamento relativo à pilha, o C gera código enorme ou não tem locais e recursão | Alto | ISA inspirada no 6502 + melhorias didáticas (modo `n,S`), ADR-003; aguarda aprovação |
| **R3. Memória de 64 KB × bitmap 8 bpp**: 256 × 240 × 1 byte = 61 440 B, que não cabe no espaço da CPU junto com programa e RAM | Alto | VRAM própria da PPU, acessada por portas (como no NES), ADR-005 |
| **R4. Falta de modelo de tempo**: sem ciclos e quadros, não há jogos, VBlank, áudio sincronizado nem determinismo | Alto | Máquina com orçamento fixo de ciclos por quadro e VBlank/NMI, ADR-004 |
| R5. Áudio não testável e dependente de gesto do navegador | Médio | Núcleo da APU gera amostras em JS puro (testável em Node); Web Audio só como saída, ADR-007 |
| R6. Núcleo acoplado ao DOM | Médio | Separação `core/` (puro) × `ide/` (DOM), ADR-001 |
| R7. Escopo muito grande (CPU → C → jogo de plataforma) | Alto | Marcos com critérios de aceitação objetivos e matriz de compatibilidade do C (ROADMAP) |
| R8. `int` de 8 ou 16 bits altera todo o compilador e a biblioteca | Alto | Decidir antes de M6 (ADR-009) |
| R9. ES Modules não carregam em `file://` | Médio | Servidor estático mínimo próprio + pacote de arquivo único opcional (ADR-011) |
| R10. Material protegido (Wakatta Bros) | Médio | Arte, som e nomes 100% originais; registrar autoria de cada recurso |

---

## 11. Decisão de reaproveitamento

| Item da v0.1 | Decisão | Motivo |
|---|---|---|
| Conceito, nome, créditos, estrutura do README | **Reaproveitar** (texto revisado) | Corretos e alinhados ao prompt |
| `docs/04` (plano de evolução da PPU) e `docs/05` (guia do professor) | **Reaproveitar como rascunho** | Conteúdo pedagógico válido; precisa ser alinhado à v1 |
| Layout geral da IDE (editor à esquerda, tela/CPU/memória à direita) | **Reaproveitar a ideia** | Adequado para sala de aula |
| `styles.css` | **Substituir** | Tema escuro fixo contraria o requisito; será refeito com tokens claro/escuro |
| `isa.js`, `cpu.js`, `assembler.js` | **Substituir** | Causa raiz de A-01 e ISA insuficiente (R1, R2); corrigir no lugar custaria tanto quanto reescrever a partir da tabela |
| `compiler.js` | **Substituir** | Não compila nenhum programa; sem AST |
| `ppu.js`, `apu.js` | **Substituir** | Modelo de hardware ausente (tiles/sprites/canais) |
| `main.js` | **Substituir** | Acoplado e com I-01, C-03 |
| Exemplos | **Reescrever** sobre a nova ISA, com teste automatizado cada um | Nenhum executa |

A v0.1 permanece em `Wakatta8bits_v0.1/` e no `.zip` como registro histórico. Nada foi
apagado nem sobrescrito.

---

## 12. Estratégia de testes

**Ferramenta:** `node:test` + `node:assert`, nativos do Node ≥ 20. **Nenhuma dependência.**
O núcleo (`src/core`, `src/tools`, `src/compiler`) não acessa o DOM e roda inteiro em Node.

| Camada | Técnica | Critério de aceitação |
|---|---|---|
| ISA | Testes **gerados da tabela única**: para cada opcode × modo, montar → conferir bytes → executar → conferir registradores, flags, ciclos e memória | 100% dos opcodes e modos cobertos; a tabela é a fonte |
| CPU | Vetores de teste por instrução (estado inicial → estado final); casos de borda (wrap de PC, SP 00/FF, carry/overflow em 7F/80/FF) | Todo efeito em flag da especificação é testado |
| Assembler | Montagem de ida e volta (montar → desmontar → montar = bytes iguais); erros com linha:coluna | Toda mensagem de erro tem teste |
| Compilador | Cada recurso da matriz de compatibilidade: compilar → montar → **executar no emulador** → conferir memória/saída | Nenhum recurso marcado "suportado" sem teste |
| PPU | Renderização determinística para buffer RGBA; **hash do quadro** comparado com referência; testes de prioridade, limite por scanline, colisão e scroll | Quadros de referência versionados |
| APU | Geração de N amostras a partir dos registradores; frequência medida por cruzamentos por zero; LFSR do ruído com sequência conhecida | Tolerância documentada |
| Entrada | Injeção de estado de botões por quadro; bordas pressionado/solto | — |
| Exemplos e jogos | **Execução sem interface** (*headless*) por N quadros com entradas gravadas; conferir hash de tela e variáveis | Todo exemplo publicado tem teste |
| IDE | Testes de lógica pura (formatação, mapeamento linha → endereço); verificação manual registrada em checklist por marco | Checklist assinado no CHANGELOG |

Os 25 testes desta auditoria serão migrados para a suíte definitiva, adaptados à nova ISA.

---

## 13. Como executar a auditoria

Requisitos: apenas Node.js ≥ 20 (testado com **v22.22.1**). Sem `npm install`; o `npm`
não é necessário (e não está instalado nesta máquina).

```bash
cd /home/eduardo/sources/javascript/Wakatta-8bits
node --test tests/auditoria-v01/*.test.js
# relatório legível, teste a teste:
node --test --test-reporter=spec tests/auditoria-v01/*.test.js
# (com npm disponível, equivale a: npm run test:auditoria)
```

Resultado obtido em 2026-12-10: **25 testes, 1 aprovado, 24 reprovados**. Os reprovados são
os defeitos A-01…A-06, C-01…C-05, E-01…E-03, K-01…K-05, P-01, P-02, S-01 e I-01. A falha é
o resultado esperado: cada teste afirma o comportamento correto.

Para abrir a v0.1 no navegador (necessário servidor, ver I-02):

```bash
cd /home/eduardo/sources/javascript/Wakatta-8bits/Wakatta8bits_v0.1
python3 -m http.server 8000   # depois acesse http://localhost:8000
```

**Limites desta auditoria:** a CPU, o assembler, o compilador e a PPU foram executados em
Node. A IDE foi auditada pela leitura de `main.js`, `index.html` e `styles.css`, sem
sessão no navegador; os defeitos I-01 e I-02 decorrem diretamente do código e do
comportamento padrão dos navegadores.
