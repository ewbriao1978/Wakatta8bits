# 5. Guia do Professor

**Prof. Dr. Eduardo Wenzel Brião**

## Sequência didática sugerida
1. **CPU e registradores:** executar `01_soma.asm` passo a passo; prever o conteúdo de A e `$3000`.
2. **Memória e I/O:** discutir diferença entre RAM comum e endereços mapeados.
3. **Fluxo de controle:** criar laços com rótulos e saltos; observar PC e flags.
4. **Gráficos:** escrever nos registradores da PPU e relacionar valores binários a cores/coordenadas.
5. **Entrada:** ler teclado e discutir polling.
6. **Abstração:** compilar um exemplo C e comparar o Assembly gerado.
7. **Projeto:** propor jogo com estado, atualização, desenho e interação.

## Estratégia de avaliação
- 20% previsão e explicação do estado da CPU;
- 20% programa Assembly funcional;
- 20% leitura/escrita de I/O;
- 20% tradução C → Assembly explicada;
- 20% projeto de jogo e documentação.

## Perguntas orientadoras
- Por que o acumulador tem 8 bits?
- O que acontece quando uma soma excede 255?
- Como um endereço de memória pode controlar um periférico?
- Qual a diferença entre código-fonte, código de máquina e estado da CPU?
- O que o compilador precisa fazer para transformar uma atribuição C em instruções?
