# 3. Arquitetura geral

## Diagrama de blocos

    +-------------+        barramento de endereços (16 bits)
    |  CPU 8 bits |==============================================+
    | A X Y SP PC |        barramento de dados (8 bits)          |
    |  flags P    |==========+=========+=========+=========+=====+
    +-------------+          |         |         |         |
                        +---------+ +-----+  +-----+ +---------+ +---------+
                        | Memória | | PPU |  | APU | | Entrada | | Sistema |
                        | RAM/ROM | |vídeo|  | som | | controle| | tempo,  |
                        +---------+ +-----+  +-----+ +---------+ | RNG,    |
                        $0000-5FFF  $6000-   $6040-  $6080-      | console |
                        $8000-FFFF   603F     607F    608F       +---------+
                                                                  $6090-60FF

Todos os dispositivos compartilham **um único barramento**. A CPU não tem instruções especiais de E/S: para falar com o vídeo ela simplesmente **escreve num endereço** ($6000–$603F) — isso se chama **E/S mapeada em memória**. A aba **Barramento** da IDE mostra, a cada "Passo", cada leitura e escrita e qual dispositivo respondeu.

## O ciclo de uma instrução

1. **Busca**: a CPU lê o opcode no endereço PC.
2. **Decodificação**: a tabela de opcodes diz a instrução e o modo de endereçamento.
3. **Busca de operandos**: lê 0, 1 ou 2 bytes depois do opcode.
4. **Cálculo do endereço efetivo** (modos indexados e indiretos).
5. **Execução**: lê/escreve o dado e atualiza registradores e flags.
6. PC avança para a próxima instrução (ou para o destino de um desvio).

O custo em ciclos segue uma regra simples e explicável (capítulo 5): basicamente **um ciclo por acesso ao barramento**.

## Tempo: quadros e linhas

O vídeo comanda o relógio da máquina:

| Grandeza | Valor |
|---|---|
| ciclos de CPU por linha de vídeo | 114 |
| linhas por quadro | 262 (240 visíveis + 22 de intervalo vertical) |
| ciclos por quadro | **29 868** |
| quadros por segundo | 60 |
| clock efetivo | 1 792 080 Hz |

A PPU desenha a tela **linha a linha**, enquanto a CPU executa. Na linha 241 começa o **VBlank** (intervalo vertical): o flag de VBlank liga, a CPU pode receber uma interrupção NMI e a instrução `WAI` acorda. É o momento seguro para atualizar sprites e preparar o próximo quadro.

Como a renderização acontece por linha, mudanças feitas no meio do quadro aparecem a partir da linha seguinte — é assim que efeitos como a divisão de tela funcionam.

## Determinismo

A máquina é **determinística**: com o mesmo programa e as mesmas teclas, ela produz exatamente os mesmos quadros, os mesmos sons e os mesmos números "aleatórios" (o gerador começa sempre da semente `$ACE1`). Isso permite os testes automáticos do projeto: cada exemplo e cada jogo é executado sem interface e comparado com o resultado esperado.

## Como o código está organizado

| Pasta | Conteúdo |
|---|---|
| `src/core` | o hardware: `isa.js` (tabela de instruções), `cpu.js`, `ppu.js`, `apu.js`, `machine.js` (barramento e tempo), `fonte.js` |
| `src/tools` | `assembler.js` e `disasm.js` |
| `src/compiler` | o compilador Wakatta C (lexer, parser, semântica, gerador, otimizador, runtime) |
| `src/platform` | adaptadores do navegador: vídeo (canvas), áudio (Web Audio, blocos agendados), controles |
| `src/ide` | a interface: editor, painéis, controlador |
| `lib` | `wakatta.h`/`.c` (biblioteca padrão) e `wakatta_math.h`/`.c` (seno, cosseno e ponto fixo), escritas em Wakatta C |
| `examples`, `games` | programas de exemplo e jogos |
| `tests` | testes automáticos (`node --test tests/*.test.js`) |
| `tools` | build, gerador desta referência da ISA, verificador de JOSÉ BROS |

O núcleo **não conhece o navegador**: a mesma máquina roda na IDE e nos testes em Node.js.
