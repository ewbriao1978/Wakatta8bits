; Título: 05 — E/S mapeada em memória
; Modo: hardware
; Nível: 2
; Objetivo: os dispositivos são endereços! Escrever em $6094 imprime um
; caractere; ler $6092 sorteia um número; $6090 conta quadros.
; Veja na aba Barramento qual dispositivo responde a cada acesso.
inicio:
        LDX #0
@txt:   LDA msg,X
        BEQ @num
        STA CONSOLE_CHAR    ; $6094: dispositivo "Sistema"
        INX
        BNE @txt
@num:   LDA RNG             ; $6092: gerador aleatório
        STA PRINT_U8        ; $6095: imprime o byte em decimal
        LDA #10
        STA CONSOLE_CHAR
        LDA PPU_STATUS      ; $6002: estado da PPU (vídeo)
        HLT

msg:    .ASCIIZ "Sorteio: "
