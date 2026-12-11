; Título: 11 — A paleta de 256 cores
; Modo: assembly
; Nível: 2
; Objetivo: mostrar todas as cores: índice = matiz × 16 + luminosidade.
; Cada cor ocupa um quadrado de 16 × 15 pixels.
COR = $10
LIN = $11

inicio:
        LDA #0
        STA COR
@cor:   LDA COR             ; linha da tela = (COR / 16) × 15
        LSR A
        LSR A
        LSR A
        LSR A
        STA LIN
        ASL A
        ASL A
        ASL A
        ASL A
        SEC
        SBC LIN             ; ×16 − ×1 = ×15
        STA BMP_Y
        LDY #15             ; 15 linhas por quadrado
@lin:   LDA COR             ; coluna = (COR mod 16) × 16
        ASL A
        ASL A
        ASL A
        ASL A
        STA BMP_X
        LDA COR
        LDX #16
@px:    STA BMP_COLOR
        DEX
        BNE @px
        INC BMP_Y
        DEY
        BNE @lin
        INC COR
        BNE @cor            ; depois de 255 volta a 0: fim
        HLT
