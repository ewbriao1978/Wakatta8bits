# 9. Entrada e saída

Todos os dispositivos são acessados por endereços ($6000–$60FF). Escrever ou ler esses endereços **tem efeito**: por isso o compilador e o otimizador nunca removem acessos a eles (em C, os registradores são declarados `volatile`).

## Controles ($6080–$6086)

| Endereço | Nome | Leitura |
|---|---|---|
| $6080 | `PAD1` | botões pressionados agora (controle 1) |
| $6081 | `PAD1_PRESS` | botões que **acabaram de ser apertados** neste quadro |
| $6082 | `PAD1_REL` | botões que **acabaram de ser soltos** neste quadro |
| $6083–$6085 | `PAD2…` | o mesmo para o controle 2 |
| $6086 | `KEY_CHAR` | próximo caractere digitado (fila; 0 se vazia) |

Bits dos botões:

| bit | 7 | 6 | 5 | 4 | 3 | 2 | 1 | 0 |
|---|---|---|---|---|---|---|---|---|
| botão | A | B | SELECT | START | UP | DOWN | LEFT | RIGHT |

O estado é **amostrado uma vez por quadro**. As bordas (PRESS/REL) são uma melhoria didática: no hardware original o programa precisaria guardar o estado anterior e comparar. Com elas, "apertou START" é só:

    LDA PAD1_PRESS
    AND #$10
    BNE comecar

## Sistema ($6090–$6097)

| Endereço | Nome | Função |
|---|---|---|
| $6090/$6091 | `FRAME_LO/HI` | contador de quadros desde o reset (16 bits) |
| $6092 | `RNG` | **cada leitura** devolve um byte pseudoaleatório (LFSR de 16 bits); escrever define a semente |
| $6094 | `CONSOLE_CHAR` | escreve um caractere no console da IDE |
| $6095 | `PRINT_U8` | imprime o byte em decimal (0–255) |
| $6096/$6097 | `PRINT_LO/HI` | escreva o byte baixo e depois o alto: imprime o número de 16 bits com sinal |

O gerador começa sempre da mesma semente, então o "acaso" se repete a cada reset — ótimo para testes e para depurar. Para variar, use a semente baseada no momento em que o jogador aperta START (por exemplo, escrevendo `FRAME_LO` em `RNG`).

## Vídeo e som

Os registradores da PPU ($6000–$6014) e da APU ($6040–$6061) estão nos capítulos 11 e 13.

## O que a aba Barramento mostra

Ao executar uma instrução com **Passo**, cada acesso aparece numa tabela: leitura ou escrita, endereço, dado e dispositivo. Para `STA CONSOLE_CHAR` você verá três leituras de memória (opcode e dois bytes de endereço) seguidas de uma **escrita no dispositivo Sistema**. É a forma mais direta de entender E/S mapeada em memória.
