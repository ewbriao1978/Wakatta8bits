; Lê o código da última tecla em $2010.
; Valores: 1 esquerda, 2 direita, 3 cima, 4 baixo, 5 espaço.
        LDA $2010
        STA $3000
        HLT
