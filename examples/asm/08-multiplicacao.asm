; Título: 08 — Multiplicação por somas e deslocamentos
; Modo: assembly
; Nível: 3
; Objetivo: a CPU não tem instrução de multiplicar. Este é o algoritmo
; "deslocar e somar" (o mesmo que o compilador C usa): 8 bits × 8 bits = 16 bits.
A_    = $10
B_    = $11
RES   = $12                 ; $12/$13

inicio:
        LDA #123
        STA A_
        LDA #45
        STA B_
        JSR mult8
        LDA RES
        STA PRINT_LO
        LDA RES+1
        STA PRINT_HI        ; imprime 5535
        HLT

; RES = A_ × B_
mult8:  LDA #0
        STA RES
        STA RES+1
        LDX #8
@bit:   ASL RES             ; RES = RES × 2
        ROL RES+1
        ASL B_              ; bit mais alto de B_ vai para o carry
        BCC @prox
        LDA RES
        CLC
        ADC A_
        STA RES
        LDA RES+1
        ADC #0
        STA RES+1
@prox:  DEX
        BNE @bit
        RTS
