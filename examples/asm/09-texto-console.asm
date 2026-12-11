; Título: 09 — Tabuada no console
; Modo: assembly
; Nível: 2
; Objetivo: laços aninhados e impressão de números.
N = $10
I = $11
R = $12

inicio:
        LDA #7
        STA N
        LDA #1
        STA I
        LDA #0
        STA R
@linha: LDA N
        STA PRINT_U8
        LDX #0
@t1:    LDA txt_x,X
        BEQ @t2
        STA CONSOLE_CHAR
        INX
        BNE @t1
@t2:    LDA I
        STA PRINT_U8
        LDA #' '
        STA CONSOLE_CHAR
        LDA #'='
        STA CONSOLE_CHAR
        LDA #' '
        STA CONSOLE_CHAR
        LDA R
        CLC
        ADC N
        STA R               ; R = N × I (somas sucessivas)
        STA PRINT_U8
        LDA #10
        STA CONSOLE_CHAR
        INC I
        LDA I
        CMP #11
        BNE @linha
        HLT

txt_x:  .ASCIIZ " x "
