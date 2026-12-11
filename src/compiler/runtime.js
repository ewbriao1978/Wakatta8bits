// =============================================================================
// Wakatta C — Runtime em Assembly (crt0 + ajudantes aritméticos)
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// crt0: inicializa a pilha, copia os dados inicializados da ROM para a RAM,
// zera as variáveis sem valor inicial (BSS), chama main() e executa HLT.
// Ajudantes: multiplicação, divisão, resto e deslocamentos de 16 bits, que a
// CPU de 8 bits não possui como instruções. Só os usados são incluídos.
// Convenção dos ajudantes: operando esquerdo empilhado (3,S e 4,S dentro do
// ajudante, por causa do endereço de retorno), operando direito em A/X.
// =============================================================================

export const RUNTIME_INICIO = `; ---- runtime Wakatta C: temporários na página zero ----
__t0 = $00
__t1 = $01
__t2 = $02
__t3 = $03
__t4 = $04
__t5 = $05
__t6 = $06
__t7 = $07
__ptr = $10
__ptr2 = $12

        .ORG $8000
; ---- crt0: ponto de partida (vetor de RESET) ----
__start:
        SEI
        LDX #$FF
        TXS                     ; pilha vazia: SP = $FF
        LDA #<__data_load       ; origem: imagem na ROM
        STA __ptr
        LDA #>__data_load
        STA __ptr+1
        LDA #<__data_run        ; destino: RAM
        STA __ptr2
        LDA #>__data_run
        STA __ptr2+1
        LDA #<__data_size
        STA __t0
        LDA #>__data_size
        STA __t1
        JSR __copiar
        LDA #<__bss_start       ; zera as variáveis sem inicializador
        STA __ptr2
        LDA #>__bss_start
        STA __ptr2+1
        LDA #<__bss_size
        STA __t0
        LDA #>__bss_size
        STA __t1
        JSR __zerar
        JSR _main
        HLT                     ; main terminou: a CPU para
__nmi:  RTI
__irq:  RTI

; copia (__t1:__t0) bytes de (__ptr) para (__ptr2)
__copiar:
        LDY #0
@laco:  LDA __t0
        ORA __t1
        BEQ @fim
        LDA (__ptr),Y
        STA (__ptr2),Y
        INC __ptr
        BNE @a
        INC __ptr+1
@a:     INC __ptr2
        BNE @b
        INC __ptr2+1
@b:     LDA __t0
        BNE @c
        DEC __t1
@c:     DEC __t0
        JMP @laco
@fim:   RTS

; zera (__t1:__t0) bytes a partir de (__ptr2)
__zerar:
        LDY #0
@laco:  LDA __t0
        ORA __t1
        BEQ @fim
        LDA #0
        STA (__ptr2),Y
        INC __ptr2
        BNE @b
        INC __ptr2+1
@b:     LDA __t0
        BNE @c
        DEC __t1
@c:     DEC __t0
        JMP @laco
@fim:   RTS
`;

const AJUDANTES = {
  __mul16: `; __mul16: A/X ← esquerdo × direito (16 bits, somas e deslocamentos)
__mul16:
        STA __t2
        STX __t3
        LDA 3,S
        STA __t0
        LDA 4,S
        STA __t1
        LDA #0
        STA __t4
        STA __t5
        LDY #16
@laco:  LSR __t3
        ROR __t2
        BCC @sem
        CLC
        LDA __t4
        ADC __t0
        STA __t4
        LDA __t5
        ADC __t1
        STA __t5
@sem:   ASL __t0
        ROL __t1
        DEY
        BNE @laco
        LDA __t4
        LDX __t5
        RTS
`,
  __divmodu: `; __divmodu: (__t1:__t0) ÷ (__t3:__t2) → quociente em __t1:__t0, resto em __t5:__t4
; divisão por zero resulta em quociente $FFFF e resto = dividendo
__divmodu:
        LDA #0
        STA __t4
        STA __t5
        LDY #16
@laco:  ASL __t0
        ROL __t1
        ROL __t4
        ROL __t5
        LDA __t4
        SEC
        SBC __t2
        TAX
        LDA __t5
        SBC __t3
        BCC @n
        STA __t5
        STX __t4
        INC __t0
@n:     DEY
        BNE @laco
        RTS
`,
  __carregar_div: `; __carregar_div: prepara __t0/__t1 (esquerdo) e __t2/__t3 (direito) — chamado por JSR a partir de um ajudante
__carregar_div:
        STA __t2
        STX __t3
        LDA 5,S
        STA __t0
        LDA 6,S
        STA __t1
        RTS
`,
  __divu16: `__divu16:
        JSR __carregar_div
        JSR __divmodu
        LDA __t0
        LDX __t1
        RTS
`,
  __modu16: `__modu16:
        JSR __carregar_div
        JSR __divmodu
        LDA __t4
        LDX __t5
        RTS
`,
  __sinais: `; __sinais: guarda sinais e usa valores absolutos (divisão com sinal, truncada para zero)
__sinais:
        LDA __t1
        STA __t7                ; sinal do dividendo (sinal do resto)
        EOR __t3
        STA __t6                ; sinal do quociente
        LDA __t1
        BPL @a
        LDA #0
        SEC
        SBC __t0
        STA __t0
        LDA #0
        SBC __t1
        STA __t1
@a:     LDA __t3
        BPL @b
        LDA #0
        SEC
        SBC __t2
        STA __t2
        LDA #0
        SBC __t3
        STA __t3
@b:     RTS
`,
  __divs16: `__divs16:
        JSR __carregar_div
        JSR __sinais
        JSR __divmodu
        LDA __t6
        BPL @p
        LDA #0
        SEC
        SBC __t0
        STA __t0
        LDA #0
        SBC __t1
        STA __t1
@p:     LDA __t0
        LDX __t1
        RTS
`,
  __mods16: `__mods16:
        JSR __carregar_div
        JSR __sinais
        JSR __divmodu
        LDA __t7
        BPL @p
        LDA #0
        SEC
        SBC __t4
        STA __t4
        LDA #0
        SBC __t5
        STA __t5
@p:     LDA __t4
        LDX __t5
        RTS
`,
  __shl16: `__shl16:
        TAY
        LDA 3,S
        STA __t0
        LDA 4,S
        STA __t1
        CPY #0
        BEQ @fim
@laco:  ASL __t0
        ROL __t1
        DEY
        BNE @laco
@fim:   LDA __t0
        LDX __t1
        RTS
`,
  __shr16u: `__shr16u:
        TAY
        LDA 3,S
        STA __t0
        LDA 4,S
        STA __t1
        CPY #0
        BEQ @fim
@laco:  LSR __t1
        ROR __t0
        DEY
        BNE @laco
@fim:   LDA __t0
        LDX __t1
        RTS
`,
  __shr16s: `__shr16s:
        TAY
        LDA 3,S
        STA __t0
        LDA 4,S
        STA __t1
        CPY #0
        BEQ @fim
@laco:  LDA __t1
        CMP #$80                ; C ← bit de sinal
        ROR __t1
        ROR __t0
        DEY
        BNE @laco
@fim:   LDA __t0
        LDX __t1
        RTS
`,
};

const DEPENDENCIAS = {
  __divu16: ['__carregar_div', '__divmodu'], __modu16: ['__carregar_div', '__divmodu'],
  __divs16: ['__carregar_div', '__sinais', '__divmodu'], __mods16: ['__carregar_div', '__sinais', '__divmodu'],
};

/** Texto Assembly dos ajudantes usados (com dependências). */
export function textoAjudantes(usados) {
  const todos = new Set();
  for (const u of usados) { todos.add(u); for (const d of DEPENDENCIAS[u] || []) todos.add(d); }
  return Object.keys(AJUDANTES).filter(k => todos.has(k)).map(k => AJUDANTES[k]).join('\n') || '; (nenhum)';
}
