; Título: 10 — Primeiros pixels (camada bitmap)
; Modo: assembly
; Nível: 1
; Objetivo: desenhar com três registradores: BMP_X, BMP_Y e BMP_COLOR.
; Cada escrita em BMP_COLOR pinta um pixel e avança BMP_X sozinho.
inicio:
        LDA #$B2            ; azul-escuro
        STA BMP_FILL        ; pinta a tela inteira
        LDY #0
@diag:  STY BMP_X           ; diagonal: X = Y
        STY BMP_Y
        TYA
        STA BMP_COLOR       ; a cor varia com Y (paleta de 256 cores)
        INY
        CPY #240
        BNE @diag
        LDA #20             ; linha horizontal amarela em Y = 200
        STA BMP_X
        LDA #200
        STA BMP_Y
        LDA #$49
        LDX #216
@hor:   STA BMP_COLOR
        DEX
        BNE @hor
        HLT
