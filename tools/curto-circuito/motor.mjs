// =============================================================================
// CURTO-CIRCUITO — gerador das rotinas em Assembly do motor 3D
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
// Escreve blocos asm("...") comentados, que o montar.mjs encaixa no jogo.
// =============================================================================

/** Transforma linhas "INSTR ; comentário" em um bloco asm("...") do Wakatta C. */
export function blocoAsm(texto) {
  const linhas = texto.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [cod, com] = l.split(/\s*;\s*/);
    return `        "${cod}\\n"${com ? ` /* ${com} */` : ''}`;
  });
  return '    asm(\n' + linhas.join('\n') + ');';
}

let n = 0;
/** A = byte alto de a*b; byte baixo em `lo` (se dado). a*b = f(a+b) - f(|a-b|), f(n) = n*n/4. */
const mult = (a, b, lo) => {
  const k = ++n;
  return `LDA ${a} ; ${a} x ${b}: diferenca de quadrados
    SUB ${b}
    BCS @p${k}
    EOR #$FF
    ADD #1
    @p${k}: TAY
    LDA ${a}
    ADD ${b}
    TAX
    BCS @g${k}
    LDA _QLO,X
    SUB _QLO,Y
    ${lo ? `STA ${lo}` : ''}
    LDA _QHI,X
    SBC _QHI,Y
    BRA @f${k}
    @g${k}: LDA _QLO+256,X
    SUB _QLO,Y
    ${lo ? `STA ${lo}` : ''}
    LDA _QHI+256,X
    SBC _QHI,Y
    @f${k}:`;
};

// Página zero do motor: $20-$5F
// 20/21 rx  22/23 ry  24/25 passo de rx  26/27 passo de ry   28 |rx|  29 |ry|
// 2A/2B tx  2C/2D ty  2E/2F dx  30/31 dy  32 passo do mapa em x  33 idem em y
// 34 coluna  35 lado e plano  36/37 distancia ao plano  38 rec  39 frac  3A lixo
const eixo = (r, m, t, d, passo, px, unidade) => `
    LDA ${r}+1 ; componente do raio: sinal e modulo
    BMI @neg${m}
    LDA #${unidade}
    STA ${passo}
    LDA ${px}
    EOR #$FF
    STA $39 ; falta ate a proxima linha da grade
    LDA ${r}
    ASL A
    LDA ${r}+1
    ROL A
    BRA @mod${m}
    @neg${m}: LDA #${256 - unidade}
    STA ${passo}
    LDA ${px}
    STA $39
    LDA #0
    SUB ${r}
    STA $3A
    LDA #0
    SBC ${r}+1
    ASL $3A
    ROL A
    @mod${m}: STA ${m}
    TAX
    LDA _DLO,X ; tempo para cruzar uma celula inteira
    STA ${d}
    LDA _DHI,X
    STA ${d}+1
    ${mult('$39', d, null)}
    STA ${t}
    ${mult('$39', `${d}+1`, '$3A')}
    STA ${t}+1
    LDA ${t} ; tempo ate a primeira linha
    ADD $3A
    STA ${t}
    BCC @s${m}
    INC ${t}+1
    @s${m}:`;

const soma = (t, d) => `LDA ${t}
    ADD ${d}
    STA ${t}
    LDA ${t}+1
    ADC ${d}+1
    STA ${t}+1`;

export const LANCAR = () => blocoAsm(`
    ${eixo('$20', '$28', '$2A', '$2E', '$32', '_px', 1).replaceAll('@neg$28', '@nx').replaceAll('@mod$28', '@mx').replaceAll('@s$28', '@sx')}
    ${eixo('$22', '$29', '$2C', '$30', '$33', '_py', 16).replaceAll('@neg$29', '@ny').replaceAll('@mod$29', '@my').replaceAll('@s$29', '@sy')}
    LDX _celula
    @anda: LDA $2A ; qual linha da grade vem antes, a de x ou a de y?
    CMP $2C
    LDA $2B
    SBC $2D
    BCS @em_y
    TXA
    ADD $32
    TAX
    LDA _mapa,X
    BNE @bate_x
    ${soma('$2A', '$2E')}
    BRA @anda
    @em_y: TXA
    ADD $33
    TAX
    LDA _mapa,X
    BNE @bate_y
    ${soma('$2C', '$30')}
    BRA @anda
    @bate_x: STX $3B ; parede de lado x: distancia ate o plano
    STA $3C
    TXA
    AND #15
    STA $35
    LDX $28
    STX $3D
    LDY $32
    BMI @x_menos
    LDA #0
    SUB _px
    STA $36
    LDA $35
    SBC _px+1
    BRA @dist
    @x_menos: LDA _px
    STA $36
    LDA _px+1
    CLC
    SBC $35
    BRA @dist
    @bate_y: STX $3B ; parede de lado y
    STA $3C
    TXA
    LSR A
    LSR A
    LSR A
    LSR A
    STA $35
    LDX $29
    STX $3D
    LDY $33
    BMI @y_menos
    LDA #0
    SUB _py
    STA $36
    LDA $35
    SBC _py+1
    BRA @lado
    @y_menos: LDA _py
    STA $36
    LDA _py+1
    CLC
    SBC $35
    @lado: TAY
    LDA $35
    ORA #16
    STA $35
    TYA
    @dist: BNE @longe ; altura = |r| * K / distancia, em tres faixas
    LDX $36
    CPX #64
    BCS @j0
    LDX #64
    @j0: LDA _REC,X
    STA $38
    ${mult('$3D', '$38', '$3A')}
    ASL $3A
    ROL A
    JMP @fim
    @longe: CMP #4
    BCS @muito
    LSR A
    ROR $36
    LSR A
    ROR $36
    LDX $36
    LDA _REC,X
    STA $38
    ${mult('$3D', '$38', null)}
    LSR A
    JMP @fim
    @muito: LSR A
    ROR $36
    LSR A
    ROR $36
    LSR A
    ROR $36
    LSR A
    ROR $36
    LDX $36
    LDA _REC,X
    STA $38
    ${mult('$3D', '$38', null)}
    LSR A
    LSR A
    LSR A
    @fim: LDX $34
    STA _alt,X
    LDA $35
    STA _plano,X
    LDA $3B
    STA _alvo,X
    TAY
    LDA #1
    STA _visto,Y ; o mapa da pausa mostra o que ja foi visto
    LDA $3C
    STA _tipo,X`);

const somaRaio = (dobro) => ['$20', '$22'].map((r, i) => soma(r, dobro ? ['$40', '$42'][i] : ['$24', '$26'][i])).join('\n');

export const VARRER = () => blocoAsm(`
    LDA #0
    STA $34
    @par: JSR _lancar ; primeiro as colunas pares
    ${somaRaio(true)}
    LDA $34
    ADD #2
    STA $34
    CMP #66
    BNE @par
    LDA $44 ; volta para a coluna 1
    ADD $24
    STA $20
    LDA $45
    ADC $25
    STA $21
    LDA $46
    ADD $26
    STA $22
    LDA $47
    ADC $27
    STA $23
    LDX #1
    STX $34
    JMP @impar
    @lanca: STX $34 ; paredes diferentes: lanca o raio do meio
    JSR _lancar
    JMP @prox
    @impar: LDA _plano-1,X ; mesma parede dos dois lados: a altura e a media exata
    CMP _plano+1,X
    BNE @lanca
    STA _plano,X
    LDA _tipo-1,X
    CMP _tipo+1,X
    BNE @lanca
    STA _tipo,X
    LDA _alvo+1,X
    STA _alvo,X
    LDA _alt-1,X
    ADD _alt+1,X
    ROR A
    STA _alt,X
    @prox: ${somaRaio(true)}
    LDX $34
    INX
    INX
    CPX #65
    BEQ @fim
    STX $34
    JMP @impar
    @fim:`);

/** int escala(int v, int s): v*s/128, |v| < 8192, |s| < 256. v em 3,S/4,S e s em 5,S/6,S. */
export const ESCALA = () => blocoAsm(`
    LDA 4,S
    EOR 6,S
    STA $4F ; sinal do resultado
    LDA 4,S
    BMI @vn
    STA $49
    LDA 3,S
    STA $48
    BRA @vp
    @vn: LDA #0
    SUB 3,S
    STA $48
    LDA #0
    SBC 4,S
    STA $49
    @vp: LDA 6,S
    BMI @sn
    LDA 5,S
    BRA @sp
    @sn: LDA #0
    SUB 5,S
    @sp: STA $4A
    ${mult('$48', '$4A', '$4B')}
    STA $4C
    ${mult('$49', '$4A', '$4D')}
    STA $4E
    LDA $4C ; junta os dois produtos parciais
    ADD $4D
    STA $4C
    BCC @j
    INC $4E
    @j: ASL $4B ; divide por 128: dobra e descarta o byte baixo
    ROL $4C
    ROL $4E
    LDA $4C
    LDX $4E
    BIT $4F
    BPL @fim
    LDA #0
    SUB $4C
    STA $4C
    LDA #0
    SBC $4E
    TAX
    LDA $4C
    @fim: STA _wk_esc
    STX _wk_esc+1`);

export const LINHAS = 12;   // metade da altura da vista, em tiles
export const COMPOR = () => {
  const ptr = (z, base, um) => `
    LDY _alt${um},X
    LDA _PTL,Y
    STA ${z}
    LDA _tipo${um},X ; classe = tipo da parede + lado; emenda entre celulas = linha escura
    ASL A
    LDY _plano${um},X
    CPY #16
    ADC #0
    TAY
    LDA _alvo${um},X
    CMP _alvo${um}-1,X
    BEQ @c${z.slice(1)}
    LDY #0
    @c${z.slice(1)}: LDA _CLASSE,Y
    LDY _alt${um},X
    ADD _PTH,Y
    ${base ? `ADD #${base}` : ''}
    STA ${z}+1`;
  let desce = '', sobe = '';
  for (let i = 0; i < LINHAS; i++) desce += `LDA ($50),Y\nADD ($52),Y\nSTA VRAM_DATA\nSTA ${'$' + (0x60 + i).toString(16).toUpperCase()}\n${i < LINHAS - 1 ? 'INY\n' : ''}`;
  for (let i = LINHAS - 1; i >= 0; i--) sobe += `LDA ${'$' + (0x60 + i).toString(16).toUpperCase()}\nSTA VRAM_DATA\n`;
  return blocoAsm(`
    LDA #64
    STA VRAM_INC
    LDX #0
    @col: STX $34
    ${ptr('$50', 0, '')}
    ${ptr('$52', 0x18, '+1')}
    TXA
    LSR A
    ORA _pagina
    STA $3E ; coluna no tilemap (pagina escondida)
    LDA #$21
    STA VRAM_ADDR_HI
    LDA $3E
    ORA #$80
    STA VRAM_ADDR_LO
    LDY #0
    ${desce}
    ${sobe}
    LDX $34
    LDY _tipo,X ; paleta da coluna: so regrava se mudou
    LDA _PALETA,Y
    LDY $3E
    CMP _atrib,Y
    BEQ @igual
    STA _atrib,Y
    LDY #$31
    STY VRAM_ADDR_HI
    LDY $3E
    PHA
    TYA
    ORA #$80
    STA VRAM_ADDR_LO
    PLA
    ${'STA VRAM_DATA\n'.repeat(LINHAS)}
    ORA #$80 ; metade de baixo: tiles espelhados na vertical
    ${'STA VRAM_DATA\n'.repeat(LINHAS)}
    @igual: INX
    INX
    CPX #64
    BEQ @fim
    JMP @col
    @fim: LDA #1
    STA VRAM_INC`);
};

export const tabela = (nome, tipo, v) => {
  const l = []; for (let i = 0; i < v.length; i += 20) l.push('    ' + v.slice(i, i + 20).join(','));
  return `const ${tipo} ${nome}[${v.length}] = {\n${l.join(',\n')}\n};`;
};
