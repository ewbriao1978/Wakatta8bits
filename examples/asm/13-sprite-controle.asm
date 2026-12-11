; Título: 13 — Sprite controlado pelo teclado
; Modo: assembly
; Nível: 3
; Objetivo: ler o controle ($6080), mover um sprite e sincronizar com o
; VBlank (WAI). A OAM é copiada de $0200 para a PPU com OAM_DMA.
; Use as setas. Clique na tela e depois em Executar.
PX = $10
PY = $11

inicio:
        LDA #$3F            ; paleta de sprite 0 = $3F10
        STA VRAM_ADDR_HI
        LDA #$10
        STA VRAM_ADDR_LO
        LDX #0
@pal:   LDA cores,X
        STA VRAM_DATA
        INX
        CPX #4
        BNE @pal
        LDA #$10            ; padrão do sprite 1 → VRAM $1010
        STA VRAM_ADDR_HI
        STA VRAM_ADDR_LO
        LDX #0
@pad:   LDA bola,X
        STA VRAM_DATA
        INX
        CPX #16
        BNE @pad
        LDA #$FF            ; esconde os 64 sprites (Y = 255)
        LDX #0
@esc:   STA $0200,X
        INX
        BNE @esc
        LDA #124
        STA PX
        LDA #116
        STA PY
        LDA #$A2            ; fundo azul-escuro
        STA BMP_FILL
laco:   WAI                 ; espera o VBlank (1/60 s)
        LDA PAD1
        LSR A               ; bit 0: direita → carry
        BCC @e
        INC PX
@e:     LSR A               ; bit 1: esquerda
        BCC @b
        DEC PX
@b:     LSR A               ; bit 2: baixo
        BCC @c
        INC PY
@c:     LSR A               ; bit 3: cima
        BCC @fim
        DEC PY
@fim:   LDA PY              ; OAM: Y, tile, atributo, X
        STA $0200
        LDA #1
        STA $0201
        LDA #0
        STA $0202
        LDA PX
        STA $0203
        LDA #2
        STA OAM_DMA         ; copia $0200–$02FF para a OAM
        JMP laco

cores:  .BYTE $00, $49, $17, $0F
bola:   .BYTE $3C, $7E, $FF, $FF, $FF, $FF, $7E, $3C   ; plano 0
        .BYTE $00, $18, $3C, $3C, $3C, $18, $00, $00   ; plano 1
