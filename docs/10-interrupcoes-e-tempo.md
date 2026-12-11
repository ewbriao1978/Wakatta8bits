# 10. Interrupções e tempo

## O quadro

Cada quadro dura **29 868 ciclos** (262 linhas de 114 ciclos):

    linhas 0–239    a PPU desenha a tela, linha por linha
    linha 240       ociosa
    linha 241       início do VBlank: flag VBlank = 1, NMI (se ligada), WAI acorda
    linhas 242–261  intervalo vertical
    fim da linha 261: fim do quadro (áudio gerado, controles amostrados)

## Três formas de esperar o próximo quadro

**1. Testar o flag (polling)** — gasta ciclos à toa:

    @espera: LDA PPU_STATUS    ; bit 7 = VBlank; a leitura limpa o bit
             BPL @espera

**2. `WAI`** — a CPU dorme até o VBlank (sem gastar instruções). É o que a função `wait_vblank()` da biblioteca usa:

    laco:  WAI
           ...trabalho do quadro...
           JMP laco

**3. Interrupção NMI** — o hardware chama a sua rotina automaticamente:

            LDA #$80
            STA PPU_CTRL        ; bit 7: NMI no VBlank
    ...
    nmi:    PHA                 ; salva o que for usar
            ...
            PLA
            RTI
            .ORG $FFFA
            .WORD nmi, inicio, 0

O exemplo **14 — Interrupção NMI no VBlank** troca a cor do fundo a cada 30 quadros enquanto o programa principal fica num laço vazio.

## O que acontece numa interrupção

1. A instrução atual termina.
2. A CPU empilha PC (2 bytes) e P (1 byte).
3. Liga a flag I e salta para o endereço do vetor ($FFFA para NMI).
4. Custo: **7 ciclos**.
5. `RTI` desempilha P e PC e o programa continua de onde parou.

A NMI **não pode ser mascarada** pela flag I. A IRQ (vetor $FFFE) respeita a flag I, mas nenhum dispositivo desta versão gera IRQ.

## Orçamento de ciclos

Tudo o que um jogo faz num quadro precisa caber em 29 868 ciclos. Se não couber, o próximo `WAI` só acorda no VBlank seguinte e o jogo fica em **câmera lenta** (30 quadros/s em vez de 60). O capítulo 17 mostra quanto custa cada função da biblioteca.

## DMA

Escrever um número de página em `OAM_DMA` ($600C) copia os 256 bytes daquela página para a memória de sprites da PPU. A CPU fica parada durante a cópia: **512 ciclos**. Faça isso uma vez por quadro, durante o VBlank (é o que `wait_vblank()` faz).
