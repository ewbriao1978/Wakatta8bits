; Título: 12 — Tiles, tilemap e texto
; Modo: assembly
; Nível: 2
; Objetivo: a tela de tiles é uma grade de 32 × 30 células de 8 × 8 pixels.
; A ROM de caracteres já traz as letras: o tile de 'A' é o número 65.
; Gravamos na VRAM pelas portas VRAM_ADDR_HI/LO e VRAM_DATA.
inicio:
        LDA #0
        STA PPU_MASK        ; desliga o vídeo enquanto escrevemos
        ; paleta de fundo 0: preto, branco, amarelo, azul
        LDA #$3F
        STA VRAM_ADDR_HI
        LDA #$00
        STA VRAM_ADDR_LO
        LDX #0
@pal:   LDA cores,X
        STA VRAM_DATA       ; o endereço avança sozinho
        INX
        CPX #4
        BNE @pal
        ; texto na linha 10, coluna 9 → tilemap $2000 + 10×64 + 9 = $2289
        LDA #$22
        STA VRAM_ADDR_HI
        LDA #$89
        STA VRAM_ADDR_LO
        LDX #0
@txt:   LDA msg,X
        BEQ @tile
        STA VRAM_DATA
        INX
        BNE @txt
        ; um tile próprio (nº 128): moldura com cor 2
@tile:  LDA #$08            ; padrões de fundo: tile 128 → $0800
        STA VRAM_ADDR_HI
        LDA #$00
        STA VRAM_ADDR_LO
        LDX #0
@pad:   LDA moldura,X
        STA VRAM_DATA
        INX
        CPX #16
        BNE @pad
        ; linha de tiles 128 na linha 12
        LDA #$23
        STA VRAM_ADDR_HI
        LDA #$09
        STA VRAM_ADDR_LO
        LDA #128
        LDX #14
@lin:   STA VRAM_DATA
        DEX
        BNE @lin
        LDA #$02            ; liga só o fundo de tiles
        STA PPU_MASK
        HLT

cores:  .BYTE $00, $0F, $49, $B7
msg:    .ASCIIZ "OLA, TILES!"
; plano 0 (bit baixo) e plano 1 (bit alto) de cada linha do tile
moldura: .BYTE $00, $00, $00, $00, $00, $00, $00, $00
         .BYTE $FF, $81, $BD, $A5, $A5, $BD, $81, $FF
