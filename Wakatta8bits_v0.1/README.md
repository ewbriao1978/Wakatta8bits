# Wakatta8bits
**Ambiente didático de Organização de Computadores — Assembly, gráficos, áudio e C progressivo**

Desenvolvido por **Prof. Dr. Eduardo Wenzel Brião**.

Wakatta8bits é um laboratório educacional executado localmente no navegador, sem dependências externas. Esta primeira entrega implementa uma base funcional e extensível: CPU de 8 bits, assembler, IDE integrada, memória/registradores, framebuffer de 256 × 240, paleta RGB de 256 cores, teclado, áudio Web Audio e um compilador C educacional progressivo.

> **Nota de fidelidade:** a Wakatta8bits é inspirada na filosofia do NES, não é um clone do hardware Nintendo. O NES real usa CPU Ricoh 2A03 derivada do 6502 e uma paleta mestre de aproximadamente 64 cores; os 256 valores de cor desta arquitetura são uma ampliação didática.

## Executar
1. Extraia o ZIP.
2. Abra `index.html` em um navegador moderno (Chrome, Firefox ou Edge).
3. Se o navegador bloquear recursos locais, execute na pasta do projeto:
   `python3 -m http.server 8000`
4. Acesse `http://localhost:8000`.

Não há build, npm ou conexão com a internet.

## O que já funciona
- IDE integrada com editor Assembly/C e console.
- CPU de 8 bits com A, X, Y, PC, SP e flags Z/N/C.
- 64 KiB de memória, execução passo a passo, execução contínua e reset.
- Assembler com rótulos, comentários, literais decimais/hexadecimais e diretivas `.ORG`, `.BYTE`, `.WORD`.
- Instruções: `LDA`, `LDX`, `LDY`, `STA`, `STX`, `STY`, `ADD`, `ADC`, `SUB`, `AND`, `ORA`, `EOR`, `CMP`, `INC`, `DEC`, `JMP`, `JZ`, `JNZ`, `JC`, `JNC`, `JSR`, `RTS`, `PUSH`, `POP`, `INX`, `DEX`, `INY`, `DEY`, `CLC`, `SEC`, `NOP`, `HLT`.
- Endereçamento imediato (`#10`), absoluto (`$2000`), indireto por registrador não implementado nesta primeira ISA.
- PPU didática com framebuffer, pixel, retângulo e limpeza; 256 cores.
- Entrada por teclado.
- APU inicial com tons e ruído simples via Web Audio.
- Compilador C progressivo: `int`, `void`, variáveis globais, atribuição, expressões inteiras, `if/else`, `while`, `return` e chamadas às funções gráficas da biblioteca.
- Exemplos e jogos iniciais.

## Limites desta versão
O compilador C é deliberadamente um subconjunto didático, não um compilador ISO C. Ainda não há ponteiros, structs, arrays C gerais, alocação dinâmica, interrupções, DMA, pipeline ou temporização ciclo-a-ciclo. O áudio é sintetizado pelo navegador e não reproduz o circuito analógico do NES. A CPU é uma ISA própria inspirada em conceitos do 6502, não binariamente compatível com ele.

## Estrutura
- `index.html`, `styles.css`, `src/`: IDE e emulador.
- `examples/asm/`: programas Assembly.
- `examples/c/`: programas no subconjunto C.
- `docs/`: arquitetura, ISA, Assembly, C, PPU/APU e guia do professor.
- `LICENSE`: licença educacional MIT.

## Assinatura
© Prof. Dr. Eduardo Wenzel Brião — Wakatta8bits.
