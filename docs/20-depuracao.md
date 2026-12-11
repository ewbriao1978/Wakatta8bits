# 20. Depuração

## Ferramentas da IDE

| Ferramenta | Onde | Para quê |
|---|---|---|
| **Passo** (F10) | barra | uma instrução por vez |
| **Passo a passo** (F8) | barra | instruções em sequência, sozinho, no ritmo escolhido (1 a 60 por segundo) |
| **Passo C** (F11) | barra | uma linha de C por vez (entra nas funções do seu programa) |
| **Quadro** | barra | avança 1/60 s |
| **Breakpoints** | clique no número da linha | para a execução ao chegar na linha |
| **Velocidade** | cabeçalho da tela | câmera lenta (10 %, 25 %…) |
| aba **CPU** | inspeção | registradores e flags (os que o último passo mudou ficam destacados), resumo "Mudou neste passo", ciclos, próximas instruções, pilha, últimas 10 instruções executadas |
| aba **Memória** | inspeção | hexadecimal (16, 32 ou 64 linhas) com os bytes escritos pelo último passo em laranja forte e "seguir escritas" |
| aba **PPU** | inspeção | tabelas de tiles, tilemap inteiro com a área visível, OAM |
| aba **Paleta e tiles** | inspeção | paleta RAM, editor de tiles |
| aba **Áudio** | inspeção | estado dos 4 canais e forma de onda |
| aba **Barramento** | inspeção | cada acesso de leitura/escrita da última instrução |
| **Console** | painel | `print`, `print_int`, `CONSOLE_CHAR` |
| **Mensagens** | painel | erros de compilação e avisos de execução |

## Avisos e paradas

| Mensagem | O que investigar |
|---|---|
| `Escrita em ROM ignorada: $xxxx` | ponteiro apontando para a ROM, ou tentativa de alterar um `const` |
| `Escrita em região reservada ignorada: $xxxx` | endereço entre $6100 e $7FFF: ponteiro corrompido |
| `Estouro de pilha: SP chegou a $00…` | recursão sem fim, ou PHA/JSR sem PLA/RTS |
| `Pilha vazia: desempilhamento com SP=$FF` | RTS/PLA a mais (comum em Assembly) |
| `Opcode inválido $xx em $yyyy` | o PC foi parar em dados: JMP errado, pilha corrompida |
| `BRK em $xxxx` | ponto de parada no código (ou salto para memória zerada, pois $00 = BRK) |

## Estratégias

1. **Reproduza** o problema: a máquina é determinística, então o mesmo programa com as mesmas teclas sempre faz a mesma coisa.
2. **Imprima**: `print_int(x)` no Console não altera a tela do jogo.
3. **Pare perto**: um breakpoint na linha suspeita e depois Passo C.
4. **Olhe a memória**: as globais do C ficam a partir de $0300, na ordem de declaração.
5. **Compare com o Assembly**: na aba C → Assembly clique em "linha N do C" para ver exatamente o que a CPU executa.
6. **Meça**: o painel CPU mostra os ciclos; execute um Quadro e compare com 29 868.

## Exemplo: por que meu `char` não fica negativo?

    char v;  v = 0;  v = v - 1;   /* esperava -1 */
    print_int(v);                 /* imprime 255 */

Em Wakatta C, `char` não tem sinal (capítulo 15). Use `int`.

## Exemplo: o jogo ficou lento

Pause, clique em Quadro e veja quantos ciclos o quadro consumiu na aba CPU (diferença do contador de ciclos). Se estiver perto de 29 868, aplique as técnicas do capítulo 17.
