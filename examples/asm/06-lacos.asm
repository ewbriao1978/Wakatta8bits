; Título: 06 — Laços: soma de 1 a 100
; Modo: assembly
; Nível: 1
; Objetivo: um laço com contador em X e um resultado de 16 bits (2 bytes).
SOMA = $10                  ; $10 = byte baixo, $11 = byte alto

inicio:
        LDA #0
        STA SOMA
        STA SOMA+1
        LDX #100
@laco:  TXA
        CLC
        ADC SOMA            ; soma o byte baixo
        STA SOMA
        LDA SOMA+1
        ADC #0              ; propaga o vai-um para o byte alto
        STA SOMA+1
        DEX
        BNE @laco
        LDA SOMA            ; imprime a soma (5050) como número de 16 bits
        STA PRINT_LO
        LDA SOMA+1
        STA PRINT_HI
        HLT
