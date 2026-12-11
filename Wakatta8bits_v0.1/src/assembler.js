import {OPCODES} from './isa.js';
const NOARG = new Set(['NOP','HLT','RTS','INX','DEX','INY','DEY','CLC','SEC']);
const BRANCH = new Set(['JMP','JZ','JNZ','JC','JNC','JSR']);
const LOAD_ABS = {LDA:'LDA_ABS',LDX:'LDX_ABS',LDY:'LDY_ABS'};
function numberOf(s, labels, line) {
  const t=s.trim();
  if (Object.hasOwn(labels,t)) return labels[t];
  if (/^\$[0-9a-f]+$/i.test(t)) return parseInt(t.slice(1),16);
  if (/^0x[0-9a-f]+$/i.test(t)) return parseInt(t,16);
  if (/^-?\d+$/.test(t)) return Number(t);
  throw new Error(`Linha ${line}: operando inválido: ${t}`);
}
function parseLine(raw){return raw.split(';')[0].split('//')[0].trim();}
export function assemble(source){
 const lines=source.split(/\r?\n/); const labels={}; let pc=0x8000;
 // Primeira passagem: resolve endereços e calcula tamanhos.
 for(let i=0;i<lines.length;i++){
  let s=parseLine(lines[i]); if(!s)continue;
  const lm=s.match(/^([A-Za-z_]\w*):/); if(lm){labels[lm[1]]=pc;s=s.slice(lm[0].length).trim();if(!s)continue;}
  if(s.startsWith('.ORG')){pc=numberOf(s.slice(4),labels,i+1);continue;}
  if(s.startsWith('.BYTE')){pc+=s.slice(5).split(',').length;continue;}
  if(s.startsWith('.WORD')){pc+=2*s.slice(5).split(',').length;continue;}
  const [op,...rest]=s.split(/\s+/); if(!(op.toUpperCase() in OPCODES))throw new Error(`Linha ${i+1}: instrução desconhecida ${op}`);
  const upper=op.toUpperCase(),arg=rest.join(' ');
  if(NOARG.has(upper))pc++;
  else if(BRANCH.has(upper))pc+=3;
  else if(LOAD_ABS[upper] && arg && !arg.startsWith('#'))pc+=3;
  else pc+=2;
 }
 const bytes=[]; pc=0x8000;
 const emit=v=>bytes.push(v&255);
 for(let i=0;i<lines.length;i++){
  let s=parseLine(lines[i]);if(!s)continue;
  const lm=s.match(/^([A-Za-z_]\w*):/);if(lm){s=s.slice(lm[0].length).trim();if(!s)continue;}
  if(s.startsWith('.ORG')){pc=numberOf(s.slice(4),labels,i+1);continue;}
  if(s.startsWith('.BYTE')){for(const x of s.slice(5).split(','))emit(numberOf(x,labels,i+1));continue;}
  if(s.startsWith('.WORD')){for(const x of s.slice(5).split(',')){let n=numberOf(x,labels,i+1);emit(n);emit(n>>8);}continue;}
  const m=s.match(/^([A-Za-z]+)(?:\s+(.+))?$/);let op=m[1].toUpperCase(),arg=(m[2]||'').trim();
  if(LOAD_ABS[op] && arg && !arg.startsWith('#'))op=LOAD_ABS[op];
  emit(OPCODES[op]);
  if(NOARG.has(op))continue;
  if(BRANCH.has(op) || op.endsWith('_ABS')){let n=numberOf(arg,labels,i+1);emit(n);emit(n>>8);continue;}
  emit(numberOf(arg.replace(/^#/,'') ,labels,i+1));
 }
 return {bytes,origin:0x8000,labels};
}