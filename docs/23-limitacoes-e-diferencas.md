# 23. Limitações e diferenças

Este capítulo lista, com honestidade, o que a Wakatta8bits **não faz** e onde ela **difere** do hardware que a inspirou.

## Diferenças intencionais em relação ao 6502 / NES

| Assunto | Wakatta8bits | Hardware original | Motivo |
|---|---|---|---|
| Opcodes | numerados em sequência ($00–$BC) | tabela irregular | gerados da tabela da ISA, fáceis de listar |
| Instruções extras | ADD, SUB, PHX/PHY/PLX/PLY, STZ, BRA, HLT, WAI, modo `n,S` | não existem no 6502 | didática e suporte ao compilador C |
| Modo decimal (BCD) | não existe (sem SED/CLD) | existe no 6502 (desligado no NES) | simplificação |
| Endereço empilhado pelo JSR | instrução seguinte | instrução seguinte − 1 | mais fácil de entender |
| Ciclos | regra simples (1 por acesso + extras fixos) | tabela com casos especiais (cruzamento de página etc.) | explicável em sala |
| Bug do `JMP ($xxFF)` | não existe | existe | — |
| Erros de pilha | a CPU para com mensagem | a pilha dá a volta silenciosamente | depuração |
| Mapa de memória | 24 KB de RAM, E/S em $6000 | 2 KB de RAM, E/S em $2000/$4000, cartucho com mappers | simplicidade |
| Camada bitmap | existe | não existe | primeiras aulas de gráficos |
| Atributos de cor | por tile | por bloco de 16 × 16 | simplicidade |
| Tilemap | 64 × 60 tiles, um só | 2 a 4 *nametables* conforme o espelhamento | simplicidade |
| `SPLIT_Y` | registrador de divisão de tela | exige sprite 0 hit / IRQ do mapper | didática |
| Colisão entre sprites | por hardware (`COL_A`/`COL_B`) | não existe | didática |
| Sprites por linha | 16 | 8 | menos tremulação nos jogos |
| Paleta | 256 cores calculadas (matiz × luminosidade) | 54 cores fixas | variedade |
| Controles | bordas de pressionar/soltar prontas | leitura serial bit a bit | didática |
| APU | frequência em Hz, envelope e sweep simplificados; sem canal DMC | período, contadores e DMC | didática |
| Emulação | por instrução, PPU por linha | ciclo a ciclo | desempenho e clareza |

A Wakatta8bits **não executa ROMs de outros consoles** e não pretende fazê-lo.

## Limitações do Wakatta C

Veja a matriz completa no capítulo 15. Resumo do que **não** existe: `union`, struct passada ou devolvida **por valor** (use ponteiros), struct local com inicializador, `float`/`double`, `long`, `signed char`, `goto`, ponteiros para função, operador vírgula, macros com parâmetros, `#if`, escapes `\x`, vetores locais com inicializador. Vetores locais são estáticos, portanto funções que os usam não são reentrantes.

A pilha tem 256 bytes: recursões de algumas dezenas de níveis funcionam; cerca de 100 níveis de uma função simples estouram a pilha (com mensagem).

## Limitações do hardware simulado

- Nenhum dispositivo gera **IRQ** (o vetor e as instruções SEI/CLI existem).
- **Sem leitura de VRAM com atraso** (*buffered read*) nem efeitos de temporização dentro de uma linha: mudanças na PPU valem a partir da linha seguinte.
- **Sem salvar estado em bateria**: a RAM não persiste entre sessões (os programas-fonte sim, no navegador).
- **Sem mappers**: a ROM é limitada a ~32 KB ($8000–$FFF9).
- O **ruído** usa um registrador de deslocamento de 15 bits, mas a afinação não reproduz a tabela original.

## Limitações da IDE

- Os projetos ficam no **localStorage** do navegador: limpar os dados do site apaga o salvamento automático. Exporte os trabalhos importantes.
- O editor é simples (textarea com realce): sem autocompletar, sem múltiplos arquivos por projeto.
- O áudio exige um clique para começar (regra dos navegadores) e pode ter lacunas em computadores lentos ou em velocidades abaixo de 100 %.
- Abaixo de ~1 000 px de largura o layout passa para uma coluna; em celulares funciona, mas é apertado.
- Não há backend: nada é enviado para servidores, não há contas de usuário nem entrega de trabalhos integrada.

## O que já foi verificado

- 362 testes automáticos (`node --test tests/*.test.js`): instruções, assembler, hardware, compilador, todos os 30 exemplos e os 9 jogos.
- WAKATTA BROS é completado por um piloto automático (`tools/verificar-wakatta-bros.mjs`).
- A IDE foi testada no Chrome. Outros navegadores não foram testados sistematicamente.
