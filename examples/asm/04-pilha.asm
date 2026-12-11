; Título: 04 — A pilha: PHA, PLA, JSR e RTS
; Modo: hardware
; Nível: 2
; Objetivo: ver a pilha ($0100–$01FF) crescer para baixo. JSR empilha o
; endereço de retorno; RTS o desempilha. Use "Passo" e a aba CPU.
inicio:
        LDX #$FF
        TXS                 ; SP = $FF (pilha vazia)
        LDA #1
        PHA                 ; empilha 1 → SP = $FE
        LDA #2
        PHA                 ; empilha 2 → SP = $FD
        JSR dobra           ; empilha o endereço de retorno (2 bytes)
        PLA                 ; desempilha 2 (último a entrar, primeiro a sair)
        STA $10
        PLA                 ; desempilha 1
        STA $11
        HLT

; Sub-rotina: lê o topo da pilha sem desempilhar (modo n,S) e dobra.
; Na pilha agora: [retorno lo][retorno hi][2][1]  → o 2 está em 3,S
dobra:  LDA 3,S
        ASL A
        STA $12             ; $12 = 4
        RTS
