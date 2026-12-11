# 21. Exercícios

Os exercícios estão organizados por capítulo e por dificuldade (★ a ★★★). Todos podem ser resolvidos na IDE, sem nada além do navegador.

## Fundamentos (capítulos 2–4)

1. ★ Converta para hexadecimal e binário: 7, 64, 100, 200, 255.
2. ★ No exemplo Assembly 01, troque `LDA #$FF` por `LDA #$7F` e explique o que mudou nas flags N, V, Z e C após `ADC #1`.
3. ★★ Escreva um programa que some `$1234 + $0FCD` (16 bits) e guarde o resultado em $0300/$0301. Confira na aba Memória.
4. ★★ Usando Passo e a aba Barramento, conte quantos acessos de memória fazem `LDA $10`, `LDA $3010` e `LDA ($20),Y`. Compare com os ciclos da referência (capítulo 5).

## Assembly (capítulos 6–8)

5. ★ Imprima no console os números de 10 a 1 (`PRINT_U8`).
6. ★★ Escreva uma sub-rotina `maior` que recebe dois bytes em A e X e devolve o maior em A.
7. ★★ Copie um texto `.ASCIIZ` da ROM para $0400 e depois imprima a cópia de trás para frente.
8. ★★ Multiplique dois bytes por somas sucessivas e por deslocamento-e-soma (exemplo 08). Compare os ciclos.
9. ★★★ Escreva uma sub-rotina recursiva em Assembly que calcule o fatorial de 5 usando a pilha.

## Dispositivos (capítulos 9–13)

10. ★ Mude o exemplo 13 para que o sprite ande 2 pixels por quadro com o botão B pressionado.
11. ★ Mude o exemplo 15 para tocar a escala de trás para frente.
12. ★★ Usando NMI (exemplo 14), mostre um contador de segundos na tela com tiles.
13. ★★ Desenhe um tile novo (128) com o editor da aba Paleta e tiles, exporte o código e use-o num programa.
14. ★★★ Faça um placar fixo com `SPLIT_Y` e um fundo que rola na vertical.

## Wakatta C (capítulos 14–16)

15. ★ Escreva `int maximo(int v[], int n)` e teste com um vetor de 8 números.
16. ★ Compile `x = x * 10;` e `x = x * 11;` e compare o Assembly gerado. Por que um usa deslocamentos e o outro não?
17. ★★ Implemente a ordenação por seleção num vetor de 16 `char` e imprima antes/depois.
18. ★★ Troque todas as variáveis `int` de um programa por `char` quando possível e compare o tamanho da ROM informado pela IDE.
19. ★★★ Escreva uma pilha (push/pop) com um vetor global e use-a para verificar se os parênteses de um texto estão balanceados.

## Jogos (capítulos 17–19)

20. ★ Pong: deixe a CPU mais difícil (velocidade maior da raquete).
21. ★ Snake: faça a comida valer 2 pontos e crescer a cobra em 2 segmentos.
22. ★★ Breakout: adicione uma terceira vida e mostre-a no placar.
23. ★★ Invasores: faça as naves da última linha valerem o dobro.
24. ★★ Plataforma: crie uma terceira fase.
25. ★★★ WAKATTA BROS: adicione um segundo tipo de inimigo que pula.
26. ★★★ Crie um jogo seu do zero (sugestões: Frogger, Tetris, Space Race) dentro do orçamento de 29 868 ciclos. Meça a carga com a aba CPU.

## Wakatta C: struct e switch (capítulo 15)

27. ★★ Reescreva o exemplo C 12 (colisão) trocando os vetores paralelos `mx[]`, `my[]` por um vetor de `struct Moeda { int x; int y; char viva; }`. Compare o Assembly de `mx[i]` com o de `moedas[i].x`.
28. ★★★ Um `switch` com 8 casos consecutivos (0 a 7) gera 8 comparações. Escreva à mão, em Assembly, a versão com **tabela de saltos** (`.WORD` com os endereços dos casos; copie o endereço escolhido para duas posições de memória e use `JMP (endereço)`) e meça os ciclos dos dois jeitos para o último caso.

## Respostas e dicas

- **1**: `$07 %00000111`, `$40`, `$64`, `$C8`, `$FF`.
- **2**: `$7F + 1 = $80`: N = 1, V = 1 (dois positivos deram negativo), Z = 0, C = 0.
- **3**: `$1234 + $0FCD = $2201` — some primeiro os bytes baixos (`$34 + $CD = $101`, C = 1), depois os altos com o carry.
- **4**: `LDA $10` = 3 ciclos (2 bytes + dado); `LDA $3010` = 4; `LDA ($20),Y` = 5 (2 bytes + 2 do ponteiro + dado).
- **27**: `sizeof(struct Moeda)` = 5, que não é potência de 2: com índice variável, `moedas[i]` multiplica `i` por 5 (deslocamentos e somas). Vetores paralelos só dobram o índice. Trocar `viva` de lugar não muda nada — não há preenchimento.
- **28**: a cadeia custa cerca de 10 ciclos por caso testado; a tabela custa o mesmo para qualquer caso (dobra o índice, carrega o endereço, salta). Vale a pena a partir de uns 4–5 casos consecutivos.
- **16**: 10 = `%1010` tem 2 bits ligados; 11 = `%1011` tem 3 — os dois usam deslocamentos (até 4 bits). Para ver `__mul16`, use uma constante com mais de 4 bits ligados, como 31 ou 255.
