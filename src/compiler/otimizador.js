// =============================================================================
// Wakatta C — Otimizador de janela (peephole) sobre o Assembly gerado
// Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
//
// Etapa 5 do pipeline. Regras pequenas, seguras e fáceis de explicar em aula:
//  R1  JMP L  seguido imediatamente de  L:          → remove o JMP
//  R2  STA m  seguido de  LDA m  (mesmo operando)    → remove o LDA
//  R3  TAY    seguido de  TYA                        → remove o TYA
//  R4  LDX #0 seguido de outro LDX #0                → remove o segundo
// R2 e R3 só valem se a instrução seguinte não for um desvio (as flags mudariam);
// R2 nunca se aplica a registradores de E/S ($60xx): ler um registrador tem efeito.
// Pode ser desligado na IDE para comparar o código antes/depois.
// =============================================================================

const instr = (l) => { const m = /^\s+([A-Z]{3})\b\s*(.*?)\s*(;.*)?$/.exec(l); return m ? { m: m[1], op: m[2] } : null; };
const ehDesvio = (l) => { const i = instr(l || ''); return i && /^(BEQ|BNE|BCS|BCC|BMI|BPL|BVS|BVC)$/.test(i.m); };

export function otimizar(asm) {
  let linhas = asm.split('\n');
  let mudou = true, total = 0;
  while (mudou) {
    mudou = false;
    const out = [];
    for (let i = 0; i < linhas.length; i++) {
      const a = instr(linhas[i]), b = instr(linhas[i + 1] || '');
      // R1
      if (a && a.m === 'JMP' && /^[A-Za-z_]\w*$/.test(a.op) && (linhas[i + 1] || '').trim() === a.op + ':') { mudou = true; total++; continue; }
      // R2
      if (a && b && a.m === 'STA' && b.m === 'LDA' && a.op === b.op && !/,/.test(a.op) && !/^\$60/.test(a.op) && !ehDesvio(linhas[i + 2])) {
        out.push(linhas[i]); i++; mudou = true; total++; continue;
      }
      // R3
      if (a && b && a.m === 'TAY' && b.m === 'TYA' && !ehDesvio(linhas[i + 2])) { out.push(linhas[i]); i++; mudou = true; total++; continue; }
      // R4
      if (a && b && a.m === 'LDX' && b.m === 'LDX' && a.op === '#0' && b.op === '#0') { out.push(linhas[i]); i++; mudou = true; total++; continue; }
      out.push(linhas[i]);
    }
    linhas = out;
  }
  return linhas.join('\n') + `\n; otimizador de janela: ${total} instrução(ões) removida(s)`;
}
