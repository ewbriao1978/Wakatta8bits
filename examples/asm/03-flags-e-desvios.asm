; Título: 03 — Comparações, flags e desvios
; Modo: hardware
; Nível: 1
; Objetivo: entender CMP e os desvios condicionais BEQ, BNE, BCC, BCS.
; O programa classifica três números e imprime "<", "=" ou ">" no console.
inicio:
        LDX #0
@prox:  LDA valores,X
        CMP #50             ; compara A com 50 (calcula A − 50 sem guardar)
        BEQ @igual          ; Z=1 → iguais
        BCC @menor          ; C=0 → A < 50
        LDA #'>'
        JMP @mostra
@igual: LDA #'='
        JMP @mostra
@menor: LDA #'<'
@mostra:
        STA CONSOLE_CHAR
        INX
        CPX #3
        BNE @prox
        HLT

valores: .BYTE 10, 50, 90
