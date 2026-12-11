; Título: 07 — Sub-rotinas e passagem de parâmetros
; Modo: assembly
; Nível: 2
; Objetivo: organizar o programa em sub-rotinas reutilizáveis.
; imprime: endereço do texto em $20/$21 (ponteiro na página zero).
PTR = $20

inicio:
        LDA #<ola
        STA PTR
        LDA #>ola
        STA PTR+1
        JSR imprime
        LDA #<tchau
        STA PTR
        LDA #>tchau
        STA PTR+1
        JSR imprime
        HLT

imprime:
        LDY #0
@c:     LDA (PTR),Y         ; lê o caractere apontado
        BEQ @fim            ; 0 marca o fim do texto
        STA CONSOLE_CHAR
        INY
        BNE @c
@fim:   LDA #10             ; quebra de linha
        STA CONSOLE_CHAR
        RTS

ola:    .ASCIIZ "Ola, sub-rotina!"
tchau:  .ASCIIZ "Ate a proxima."
