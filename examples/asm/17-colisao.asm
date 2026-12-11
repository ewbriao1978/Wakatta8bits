; Título: 17 — Colisão de sprites por hardware
; Modo: assembly
; Nível: 3
; Objetivo: a PPU detecta pixels de sprites que se sobrepõem e informa os
; dois sprites em COL_A/COL_B (bit 4 de PPU_STATUS). Um sprite anda até
; encostar no outro; então o fundo fica vermelho.
X0 = $10

inicio:
        LDA #$3F
        STA VRAM_ADDR_HI
        LDA #$11
        STA VRAM_ADDR_LO
        LDA #$0F
        STA VRAM_DATA       ; cor 1 da paleta de sprite 0 = branco
        LDA #$10
        STA VRAM_ADDR_HI
        STA VRAM_ADDR_LO
        LDA #$FF
        LDX #8
@pad:   STA VRAM_DATA       ; tile 1 = quadrado sólido (plano 0)
        DEX
        BNE @pad
        LDA #$FF
        LDX #0
@esc:   STA $0200,X
        INX
        BNE @esc
        LDA #100            ; sprite 1 parado em (180, 100)
        STA $0204
        LDA #1
        STA $0205
        LDA #0
        STA $0206
        LDA #180
        STA $0207
        LDA #20
        STA X0
        LDA #$02
        STA BMP_FILL
laco:   WAI
        LDA PPU_STATUS      ; bit 4 = colisão no quadro anterior
        AND #$10
        BNE bateu
        INC X0
        LDA #100            ; sprite 0 anda para a direita
        STA $0200
        LDA #1
        STA $0201
        LDA #0
        STA $0202
        LDA X0
        STA $0203
        LDA #2
        STA OAM_DMA
        JMP laco
bateu:  LDA #$17
        STA BMP_FILL
        LDA COL_A
        STA PRINT_U8        ; imprime "0" e "1": os sprites que colidiram
        LDA #' '
        STA CONSOLE_CHAR
        LDA COL_B
        STA PRINT_U8
        HLT
