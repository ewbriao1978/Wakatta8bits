# ROADMAP — Wakatta8bits

**Desenvolvido por:** Prof. Dr. Eduardo Wenzel Brião
**Versão do roadmap:** v1.1.0 · 2026-12-10 (estado atualizado na §0)

Toda entrega de marco segue o ritual da §20 do prompt: testes passando, regressões
corrigidas, documentação e CHANGELOG atualizados, lista de arquivos alterados, o que
funciona de fato, limitações restantes e como testar.

**Definição de "concluído"** (vale para qualquer item): funciona, tem teste automatizado
e está documentado. Interface sem teste não conta.

---

## 0. Estado em 2026-12-10 (v1.1.0)

| Marco | Estado | Observação |
|---|---|---|
| M0 | concluído | ADRs aprovadas |
| M1 | concluído | ISA de 64 instruções / 189 opcodes, CPU, assembler, desmontador, referência gerada |
| M2 | concluído | IDE com 4 modos, depurador, tema claro/escuro, controle de fonte, pacote único |
| M3 | concluído | PPU completa (bitmap, tiles, sprites 8×8/8×16, colisão, sprite 0) e editores |
| M4 | concluído | scroll 512×480, `SPLIT_Y`, teclado, Gamepad API, joystick virtual |
| M5 | concluído | APU com 4 canais, envelope, sweep, AudioWorklet |
| M6a/M6b | concluído | v1.1.0: `struct`, `typedef`, `enum` e `switch`; sem `union` e sem struct por valor em parâmetros/retorno |
| M6c | parcial | pré-processador (`#include <wakatta.h>`, `#define`, `#ifdef`); **sem** multiarquivo nem linker |
| M7 | concluído | `wakatta.h` com custos medidos |
| M8 | concluído | 8 jogos em C, todos com teste *headless* (nenhuma versão em ASM); jogos ainda usam vetores paralelos |
| M9 | concluído | WAKATTA BROS fase 1-1, completada por piloto automático |
| M10 | concluído | capítulos 00–23, FAQ, glossário |
| M11 | parcial | testes verdes; navegadores além do Chrome **não testados**; **não publicado** (aguarda autorização) |

### Próximos passos sugeridos
1. ~~`struct` e `switch` no Wakatta C~~ — feito na v1.1.0.
2. Projetos com vários arquivos e linker educacional.
3. Teste sistemático em Firefox, Edge e Safari.
4. Segunda fase de WAKATTA BROS.
5. Publicação estática (somente com autorização do professor).

---

## 1. Grafo de dependências

```
M0 Auditoria/especificação
 └─► M1 ISA + CPU + memória + assembler ─────────────┬──────────────────────┐
      ├─► M2 IDE + depurador + tema claro/escuro      │                      │
      ├─► M3 PPU (tiles, sprites, bitmap) ──► M4 Scroll + entrada            │
      ├─► M5 APU                                      │                      │
      └─► M6a Compilador C — etapa inicial  ◄─────────┘ (só precisa de M1)   │
               └─► M6b etapa intermediária (arrays, ponteiros, structs)      │
                        └─► M7 Bibliotecas (gráfica/entrada/som/jogo) ◄── M3, M4, M5
                                 └─► M8 Jogos simples
                                          └─► M9 Wakatta Bros ◄── M6c (avançado, se necessário)
                                                   └─► M11 Testes finais, otimização, publicação
 M10 Documentação profunda: contínua desde M1 (cada marco entrega seus capítulos);
     o marco M10 consolida, revisa e completa os guias transversais.
```

### Ajustes de ordem em relação ao prompt (justificados)

1. **O compilador (M6a) pode começar logo após M1**, em paralelo com M3–M5: depende apenas
   da ISA e do assembler. Isso reduz o caminho crítico.
2. **A documentação não fica só para o fim**: capítulos de cada componente nascem no marco
   do componente (regra 19, rastreabilidade). M10 vira consolidação.
3. **O tema claro/escuro e o controle de fonte entram em M2**, já na primeira IDE funcional
   (requisito ADR-010), e não depois.
4. **M6 é dividido em M6a/M6b/M6c** (inicial/intermediária/avançada, §11 do prompt), porque
   é o marco de maior risco.

---

## 2. Marcos, critérios de aceitação e complexidade

Escala: **P** (pequeno) · **M** (médio) · **G** (grande) · **GG** (muito grande). "Sessões"
são sessões de trabalho de implementação e validação: estimativa, não promessa.

| Marco | Entregas principais | Critérios de aceitação objetivos | Depende de | Complexidade |
|---|---|---|---|---|
| **M0** | AUDIT, ADRs, ROADMAP, TECHNICAL_DEBT, testes de auditoria | Documentos entregues; decisões pendentes aprovadas | — | P · **concluído, aguarda aprovação** |
| **M1** | Tabela ISA; CPU; barramento/mapa; interrupções; assembler completo (expressões, diretivas, erros com linha:coluna, listagem); desmontador; formato `.wkb`; referência da ISA gerada | 100% dos opcodes × modos testados a partir da tabela; ida e volta montar ↔ desmontar; testes da auditoria (A-, C-) migrados e passando; exemplos ASM 1–10 executam em modo *headless* | M0 | **G** · 4–6 |
| **M2** | IDE: editor com destaque, numeração e erros; registradores/flags; memória hex navegável; passo, execução, reset, **breakpoints**, histórico, rastreio de alterações; console; **tema claro (padrão)/escuro + controle de fonte**; salvar/carregar/exportar; `serve.mjs` e pacote único | Checklist manual registrado; lógica do depurador testada em Node; I-01, I-02, I-03, I-09 resolvidos; abre por duplo clique (pacote único) | M1 | **G** · 3–5 |
| **M3** | PPU: VRAM, portas, paleta mestra, paleta RAM, tiles, tilemap, atributos, sprites 8×8/8×16, OAM+DMA, prioridade, limite por scanline, sprite 0 hit, colisão, modo bitmap, VBlank/NMI; editores de tile, sprite e paleta; visualizador de VRAM | Quadros de referência por hash; testes de prioridade, limite, colisão; exemplos ASM 12–15 | M1 (M2 para os editores) | **GG** · 5–7 |
| **M4** | Scroll X/Y, câmera, mundo de 4 telas; entrada: teclado configurável, joystick virtual, Gamepad API, bordas | Testes de scroll por hash; injeção de entradas por quadro; exemplos ASM 11 e 16 | M3 | **M** · 2–3 |
| **M5** | APU: 2 pulses, triangle, noise, envelopes, duração, sweep; AudioWorklet; painel de áudio | Frequência medida em amostras (tolerância documentada); LFSR conferido; exemplo ASM 17 | M1 | **G** · 3–4 |
| **M6a** | C inicial: lexer, parser, AST, semântica, IR, geração; `char/int/void`, expressões completas, `if/else`, `while`, `for`, funções, parâmetros, retorno; erros com linha:coluna; mapa linha C ↔ Assembly | Matriz de compatibilidade com teste por recurso (compilar → executar → conferir memória); exemplos C 1–6 | M1 | **GG** · 5–7 |
| **M6b** | Arrays, strings, ponteiros, structs, escopo, recursão; otimizações simples | Idem; recursão testada até o limite documentado da pilha | M6a | **G** · 4–5 |
| **M7** | `wakatta.h` + runtime: gráfica, entrada, som (incluindo sequenciador musical), jogo (colisão, animação, `random`, `timer`); assinaturas, limites e custo em ciclos documentados | Cada função com teste no emulador; exemplos C 7–11 | M3, M4, M5, M6b | **G** · 3–5 |
| **M8** | Pong, Snake, Breakout, invasores espaciais, labirinto, shooter vertical, nave, plataforma simples (em C; versões ASM selecionadas) | Cada jogo com teste *headless* (entradas gravadas → estado/hash esperado); créditos | M7 | **G** · 5–8 |
| **M6c** | Pré-processador, `#include`, módulos, linker educacional, depuração C | Projetos multiarquivo testados | M6b | **G** · 3–4 (pode ser antecipado se M9 exigir) |
| **M9** | **Wakatta Bros** (original): física, câmera, fases maiores que a tela, inimigos, moedas, vidas, telas de início/pausa/fim/conclusão, música e efeitos; pixel art original | Testes *headless* de física, colisão e conclusão de fase; desempenho ≤ orçamento de ciclos por quadro; nenhum recurso de terceiros | M8 (M6c opcional) | **GG** · 6–10 |
| **M10** | Consolidação dos capítulos 00–23; manuais (usuário, instalação, desenvolvimento, ISA, compilador, biblioteca); guia do professor; atividades; FAQ; glossário | Cada capítulo com o roteiro da §16; todo código da documentação é extraído e testado | contínuo | **G** · 4–6 |
| **M11** | Bateria final, otimização, página institucional, pacote estático, checklist de publicação | Todos os testes verdes; checklist de navegadores (Chrome, Firefox, Edge, Safari recente); **publicação só com autorização do professor** | todos | **M** · 2–3 |

**Total estimado:** 54–79 sessões. O caminho crítico é M1 → M3 → M4 → M7 → M8 → M9, com
M6a–M6b em paralelo.

---

## 3. Riscos por marco

| Marco | Risco principal | Plano B |
|---|---|---|
| M1 | Desempenho do interpretador em JS (cerca de 1,8 M instruções/s necessárias) | Despacho por tabela com funções pré-geradas; medir no próprio M1 |
| M3 | Renderização por scanline cara | Renderização por linha com cache de tiles; medir e documentar |
| M6a/b | Geração de código 16 bits ilegível para o aluno | Comentários do gerador no Assembly; otimizador separado e desligável |
| M9 | Lógica do jogo não cabe no orçamento de ciclos | Rotinas críticas em Assembly (também é pedagógico); ajustar ciclos/quadro (ADR-004) |

---

## 4. Roadmap público (resumo para o README)

1. Arquitetura e assembler — **pronto**
2. IDE com depurador — **pronto**
3. Gráficos (tiles, sprites, scroll) — **pronto**
4. Som — **pronto**
5. Compilador Wakatta C — **pronto (sem struct/switch)**
6. Bibliotecas e jogos — **pronto**
7. Wakatta Bros — **pronto (1 fase)**
8. Documentação completa — **pronta**; publicação — **aguarda autorização**
