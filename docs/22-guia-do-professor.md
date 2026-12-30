# 22. Guia do professor

Este guia sugere como usar a Wakatta8bits em disciplinas de **Organização e Arquitetura de Computadores**, **Programação de Baixo Nível**, **Compiladores** e **Desenvolvimento de Jogos**. É uma proposta: adapte ao seu plano de ensino.

## Requisitos

- Um navegador moderno (Chrome, Firefox, Edge, Safari). Nada a instalar; funciona sem internet depois de copiado.
- Pode ser aberto direto do disco (`index.html`) ou publicado em qualquer servidor de arquivos estáticos.
- Os trabalhos dos alunos ficam no navegador de cada um (localStorage). Peça a entrega por **Exportar** (`.wakatta.json`) ou **Salvar** (`.c`/`.asm`).

## Sequência sugerida (16 encontros)

| Encontro | Tema | Capítulos | Exemplos |
|---|---|---|---|
| 1 | Apresentação; sistemas de numeração | 0, 2 | Hardware 01 |
| 2 | Blocos do computador; barramento | 3 | Hardware 02, 05 |
| 3 | CPU: registradores e flags | 4 | Hardware 01, 03 |
| 4 | Modos de endereçamento; ciclos | 5, 6 | Assembly 06 |
| 5 | Laços e desvios | 7 | Assembly 06, 08 |
| 6 | Pilha e sub-rotinas | 8 | Hardware 04, Assembly 07 |
| 7 | E/S mapeada; console | 9 | Assembly 09 |
| 8 | **Avaliação 1** (Assembly) | 21 (1–9) | |
| 9 | Vídeo: pixels, paleta, tiles | 11, 12 | Assembly 10–12 |
| 10 | Sprites e controles | 11, 12 | Assembly 13, 17 |
| 11 | Interrupções e tempo | 10 | Assembly 14 |
| 12 | Som | 13 | Assembly 15, C 10 |
| 13 | Do C ao Assembly | 14, 15 | C 01–05 |
| 14 | Biblioteca e laço de jogo; struct e switch | 15–17 | C 06–13 |
| 15 | Estudo de um jogo | 18, 19 | Jogos |
| 16 | **Avaliação 2** (projeto de jogo) | 21 (20–26) | |

Para uma disciplina de Arquitetura sem programação de jogos, os encontros 1–12 bastam. Para Compiladores, use os capítulos 14–15 e o código de `src/compiler` (cerca de 2 000 linhas comentadas).

## Aula ao vivo: um sprite do zero

O capítulo [24](24-sprites-tiles-e-paletas.md), seção 9, traz um roteiro de cerca de 50 minutos para construir **ao vivo**, diante da turma, um programa com um personagem que anda, troca de cor, olha para os lados e pisa num chão de tiles. Cada um dos 10 passos compila e mostra algo novo; há perguntas para a turma e "experimentos rápidos" em cada passo. Os passos 2 e 3 são propositalmente "invisíveis" (encher gavetas e gravar o desenho não mostra nada): é o momento de explicar a diferença entre **guardar** um desenho e **usá-lo**.

Para os exemplos e jogos prontos, os capítulos [25](25-exemplos-c-passo-a-passo.md) (C), [26](26-jogos-passo-a-passo.md) (jogos) e [27](27-exemplos-assembly-passo-a-passo.md) (Assembly e Hardware, com tabelas de rastreamento de registradores e flags) explicam o código linha a linha; na IDE, o botão **📖 Explicação** abre a seção do programa aberto — útil para projetar ao lado do código.

## Matemática aplicada: o cubo 3D

O capítulo [28](28-cubo-3d.md) liga trigonometria e arquitetura: como obter seno e cosseno numa CPU que só soma, e como girar um cubo em perspectiva. A seção 14 traz um roteiro para duas aulas.

## Um mundo 3D em primeira pessoa

O capítulo [29](29-curto-circuito-3d.md) parte de um labirinto em papel quadriculado e chega a um jogo 3D. Serve para perspectiva, tabelas pré-calculadas, troca de memória por velocidade e máquinas de estados. A seção 13 traz um roteiro para duas aulas.

## Atividades práticas

- **Rastreamento**: dê um programa curto e peça a tabela de A, X, Y, flags e ciclos após cada instrução. A IDE confere a resposta (Passo + aba CPU).
- **Barramento**: com a aba Barramento, peça para identificar quais acessos são busca de instrução, busca de operando e acesso a dado.
- **Engenharia reversa**: dê um trecho do Assembly gerado (aba C → Assembly) e peça o C que o originou.
- **Otimização**: peça para reduzir os ciclos de um laço; o número aparece no painel CPU.
- **Projeto**: um jogo pequeno com requisitos mínimos (sprites, placar, som, carga < 50 % do quadro).

## Rubrica sugerida para o projeto de jogo

| Critério | Peso |
|---|---|
| Funciona sem erros de execução | 25 % |
| Usa tiles, sprites, entrada e som | 25 % |
| Código organizado e comentado | 20 % |
| Respeita o orçamento de ciclos (medido) | 15 % |
| Relatório: explicação de uma decisão técnica | 15 % |

## Avaliação automática

Como a máquina é determinística, é possível corrigir trabalhos automaticamente em Node.js (sem navegador): compile o programa com `compilarC`, execute N quadros com teclas programadas e confira a RAM ou o texto do console. Os testes em `tests/exemplos_jogos.test.js` mostram como fazer.

## Cuidados

- Lembre que a arquitetura é **inspirada**, não idêntica, a consoles reais (capítulo 23). Ao comparar com o 6502, destaque as diferenças.
- Wakatta C tem `struct`, `typedef`, `enum` e `switch`, mas **não** tem `float` nem struct passada por valor (use ponteiros): avise antes de propor exercícios que precisem disso.
- O projeto é independente e não possui vínculo, endosso ou homologação institucional.
