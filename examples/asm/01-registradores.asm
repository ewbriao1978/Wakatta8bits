; Título: 01 — Registradores e flags
; Modo: hardware
; Nível: 1
; Objetivo: ver A, X, Y e as flags N, Z e C mudarem a cada instrução.
; Como usar: clique em "Passo" (F10) várias vezes e observe a aba CPU.
inicio:
        LDA #5          ; A = 5            → Z=0, N=0
        LDX #0          ; X = 0            → Z=1 (resultado zero)
        LDY #$80        ; Y = $80 = 128    → N=1 (bit 7 ligado)
        TAX             ; X = A = 5
        INX             ; X = 6
        DEY             ; Y = $7F          → N=0
        CLC             ; C = 0
        LDA #$FF
        ADC #1          ; $FF + 1 = $100: A = $00, C=1 (vai-um), Z=1
        LDA #200
        SEC
        SBC #100        ; 200 − 100 = 100, C=1 (não houve empréstimo)
        HLT             ; para a CPU
