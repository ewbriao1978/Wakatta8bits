; Título: 15 — Som: tocando uma escala
; Modo: assembly
; Nível: 2
; Objetivo: programar o canal Pulse 1 ($6040–$6047). A frequência é escrita
; em Hz (FREQ_LO/FREQ_HI); TRIGGER inicia a nota. Ligue o botão "Som".
P1_CTRL = $6040
P1_FLO  = $6041
P1_FHI  = $6042
P1_LEN  = $6043
P1_TRIG = $6046

inicio:
        LDA #$8C            ; duty 50% (bits 7–6 = 10), volume 12
        STA P1_CTRL
        LDX #0
@nota:  LDA notas,X         ; frequência (16 bits, little-endian)
        STA P1_FLO
        LDA notas+1,X
        STA P1_FHI
        LDA #14             ; duração: 14 quadros
        STA P1_LEN
        LDA #1
        STA P1_TRIG
        LDY #16             ; espera 16 quadros
@esp:   WAI
        DEY
        BNE @esp
        INX
        INX
        CPX #16
        BNE @nota
        HLT

notas:  .WORD 262, 294, 330, 349, 392, 440, 494, 523   ; dó, ré, mi, fá, sol, lá, si, dó
