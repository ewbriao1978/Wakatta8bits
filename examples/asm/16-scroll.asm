; Título: 16 — Rolagem (scroll) do fundo
; Modo: assembly
; Nível: 3
; Objetivo: o tilemap tem 64 × 60 tiles (o dobro da tela). Escrever em
; SCROLL_X move a "janela" visível. A tela rola sozinha para a direita.
inicio:
        LDA #$3F
        STA VRAM_ADDR_HI
        LDA #0
        STA VRAM_ADDR_LO
        LDA #$A9            ; fundo azul-claro
        STA VRAM_DATA
        LDA #$0F
        STA VRAM_DATA
        ; escreve "WAKATTA" em várias colunas da linha 14
        LDY #0
@col:   LDA #$23            ; linha 14 → $2000 + 14×64 = $2380
        STA VRAM_ADDR_HI
        TYA
        CLC
        ADC #$80
        STA VRAM_ADDR_LO
        LDX #0
@txt:   LDA msg,X
        BEQ @prox
        STA VRAM_DATA
        INX
        BNE @txt
@prox:  TYA
        CLC
        ADC #10
        TAY
        CMP #60
        BCC @col
        LDA #$02
        STA PPU_MASK        ; só fundo de tiles
        LDX #0
laco:   WAI
        STX SCROLL_X        ; desloca 1 pixel por quadro
        INX
        JMP laco

msg:    .ASCIIZ "WAKATTA"
