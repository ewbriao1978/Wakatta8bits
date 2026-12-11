# DÍVIDA TÉCNICA — Wakatta8bits

**Desenvolvido por:** Prof. Dr. Eduardo Wenzel Brião
**Atualizado em:** 2026-12-10 (v1.2.0)

Registro vivo. Cada item tem origem, impacto, quando será pago e como verificar.
Os IDs de defeito remetem a `AUDIT.md`.

## 1. Dívida herdada da v0.1

Se a ADR-000 for aprovada, esta dívida é **quitada por substituição**: os módulos não serão
corrigidos, e sim reconstruídos. Os itens ficam registrados para que a v1 não os repita;
cada um vira um teste de regressão.

| ID | Dívida | Origem | Pagamento | Verificação |
|---|---|---|---|---|
| D-01 | Tamanho e codificação de instrução definidos em 3 lugares (isa/assembler/cpu) | A-01, A-10 | M1: tabela única (ADR-002) | Testes gerados da tabela |
| D-02 | Pilha de chamadas fora da memória emulada | C-01, C-02 | M1 | Teste C-01 migrado |
| D-03 | Reset apaga o programa | C-03 | M1/M2 | Teste C-03 migrado |
| D-04 | Sem modelo de tempo (ciclos, quadros, VBlank) | C-05, C-12 | M1 (ADR-004) | Testes de determinismo |
| D-05 | Compilador sem AST, com parser e geração fundidos | K-01…K-09 | M6a | Matriz de compatibilidade |
| D-06 | Protocolo de I/O da PPU com efeito colateral na escrita de coordenada | P-01 | M3 (ADR-006) | Teste P-01 migrado |
| D-07 | Renderização e áudio acoplados ao DOM/Web Audio (não testáveis) | P-07, S-04 | M3/M5 (ADR-001) | Testes em Node |
| D-08 | Barramento liga só a PPU; a APU fica inacessível | S-01 | M1 (bus) + M5 | Teste S-01 migrado |
| D-09 | Teclado global bloqueia a digitação no editor | I-01 | M2 (ADR-008) | Teste I-01 migrado + checklist |
| D-10 | Não roda em `file://` | I-02 | M2 (ADR-011) | Pacote único abre por duplo clique |
| D-11 | Tema escuro fixo, sem controle de fonte | I-03 | M2 (ADR-010) | Checklist de tema e fonte |
| D-12 | `LICENSE` MIT sem a cláusula de isenção de responsabilidade | — | M1 (texto MIT completo, mantendo o titular) | Revisão |
| D-13 | Documentação anuncia recursos inexistentes | AUDIT §9 | M1 em diante: README reescrito; regra "sem teste, sem anúncio" | Revisão a cada marco |
| D-14 | CSS minificado em uma linha, sem tokens | `styles.css` | M2 | — |

## 2. Dívida assumida conscientemente no M0

| ID | Dívida | Motivo | Pagamento |
|---|---|---|---|
| D-20 | Testes de auditoria importam código da v0.1 e falham de propósito | Evidência reproduzível | M1: migrar para a suíte definitiva e remover `tests/auditoria-v01/` (ou mantê-la fora do `npm test` padrão) |
| D-21 | IDE da v0.1 auditada por leitura, sem sessão no navegador | Defeitos já inequívocos pelo código | M2: checklist manual em navegador para a nova IDE |
| D-22 | Ciclos por quadro (29 780) e limite de 16 sprites por scanline são valores de partida | Dependem de medição | M1/M3: medir e registrar na ADR |

## 2b. Situação na v1.0.0

- **D-01 a D-14: quitadas por substituição** (reconstrução da v1), cada uma coberta por testes em `tests/`.
- **D-20**: os testes de auditoria continuam em `tests/auditoria-v01/`, **fora** do `npm test` padrão (script `test:auditoria`), porque documentam defeitos da v0.1.
- **D-21**: IDE verificada no Chrome (JavaScript remoto + capturas *headless*); demais navegadores pendentes.
- **D-22**: valores finais medidos e fixados: 29 868 ciclos/quadro (114 × 262), 16 sprites por linha.

| ID | Dívida nova | Impacto | Pagamento |
|---|---|---|---|
| D-30 | Wakatta C sem `struct`, `switch`, `enum`, `typedef` | jogos usam vetores paralelos | **paga na v1.1.0**; restam `union` e struct por valor em parâmetro/retorno (recusados com mensagem) |
| D-36 | `switch` sempre gera cadeia de comparações (custo linear no número de casos) | jogos com muitos estados gastam ciclos | tabela de saltos para casos densos (é o exercício 28) |
| D-31 | Vetores locais são estáticos (funções não reentrantes) | recursão com vetores locais falha silenciosamente na lógica | alocar na pilha |
| D-32 | Ponteiro para função dá a mensagem genérica "Nome esperado na declaração" | mensagem pouco clara | detectar no parser |
| D-33 | WAKATTA BROS é montado por `tools/wakatta-bros/montar.py` (modelo + arte + fase); editar o `.c` gerado direto desincroniza o modelo | baixo | **paga**: `montar.py` reproduz o jogo byte a byte; editar `modelo.c` e rodar `--gravar` |
| D-34 | Nenhum dispositivo gera IRQ | vetor sem uso | timer programável |
| D-35 | Sem teste automatizado da interface (DOM) | regressões visuais só por checklist | testes com navegador *headless* |

## 3. Política

- Nenhum *workaround* entra sem um item nesta lista.
- Cada marco revisa esta lista no fechamento (§20 do prompt).
