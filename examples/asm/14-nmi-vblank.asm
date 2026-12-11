; Título: 14 — Interrupção NMI no VBlank
; Modo: assembly
; Nível: 3
; Objetivo: com PPU_CTRL bit 7 ligado, a PPU interrompe a CPU 60 vezes por
; segundo. A rotina NMI conta quadros e troca a cor de fundo a cada 30.
; O programa principal fica num laço vazio.
CONT = $10
COR  = $11

inicio:
        LDA #0
        STA CONT
        LDA #$14
        STA COR
        LDA #$80
        STA PPU_CTRL        ; habilita NMI no início do VBlank
principal:
        JMP principal       ; o trabalho acontece na interrupção

nmi:    PHA                 ; salva A (a interrupção pode chegar a qualquer momento)
        INC CONT
        LDA CONT
        CMP #30
        BNE @sai
        LDA #0
        STA CONT
        LDA COR
        CLC
        ADC #$10            ; próxima matiz, mesma luminosidade
        STA COR
        STA BMP_FILL
        LDA #'*'
        STA CONSOLE_CHAR
@sai:   PLA
        RTI                 ; volta ao ponto interrompido

        .ORG $FFFA          ; vetores: NMI, RESET, IRQ
        .WORD nmi, inicio, 0
