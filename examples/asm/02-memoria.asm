; Título: 02 — Memória e modos de endereçamento
; Modo: hardware
; Nível: 1
; Objetivo: gravar e ler a memória com endereçamento imediato, página zero,
; absoluto e indexado. Acompanhe na aba Memória (bytes alterados ficam laranja).
VALOR   = $10               ; um endereço na página zero
TABELA  = $0300             ; início da RAM geral

inicio:
        LDA #$2A
        STA VALOR           ; página zero: instrução de 2 bytes
        STA TABELA          ; absoluto: instrução de 3 bytes
        LDX #0
@laco:  TXA
        STA TABELA+1,X      ; indexado por X: $0301, $0302, …
        INX
        CPX #8
        BNE @laco
        LDY #3
        LDA TABELA+1,Y      ; lê o 4º elemento (vale 3)
        STA VALOR+1
        LDA #<TABELA        ; byte baixo do endereço
        STA $20
        LDA #>TABELA        ; byte alto do endereço
        STA $21
        LDY #5
        LDA ($20),Y         ; indireto indexado: lê TABELA+5
        STA VALOR+2
        HLT
