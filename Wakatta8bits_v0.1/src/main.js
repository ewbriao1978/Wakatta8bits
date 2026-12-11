import {CPU} from './cpu.js';
import {PPU} from './ppu.js';
import {APU} from './apu.js';
import {assemble} from './assembler.js';
import {compileC} from './compiler.js';
import {IO} from './isa.js';
const $=id=>document.getElementById(id), canvas=$('screen'),ppu=new PPU(canvas),apu=new APU();
const cpu=new CPU({writeIO:(a,v)=>ppu.writeIO(a,v)});let timer=null,lastProgram=null;
const examples=[
 {name:'Assembly · soma e memória',lang:'asm',file:'examples/asm/01_soma.asm'},
 {name:'Assembly · pixel e retângulo',lang:'asm',file:'examples/asm/02_graficos.asm'},
 {name:'Assembly · teclado',lang:'asm',file:'examples/asm/03_teclado.asm'},
 {name:'C · primeiro desenho',lang:'c',file:'examples/c/01_desenho.c'},
 {name:'C · arte geométrica',lang:'c',file:'examples/c/02_arte.c'}
];
const select=$('examples');examples.forEach((e,i)=>{let o=document.createElement('option');o.value=i;o.textContent=e.name;select.append(o);});
async function loadExample(){const e=examples[+select.value];$('language').value=e.lang;const r=await fetch(e.file);$('editor').value=await r.text();log(`Exemplo carregado: ${e.name}`);}
function log(s){$('console').textContent+=`\n${s}`;$('console').scrollTop=$('console').scrollHeight;}
function refresh(){const regs=['A','X','Y','PC','SP'];$('registers').innerHTML=regs.map(k=>`<div class="reg"><span>${k}</span><b>${k==='PC'?'$'+cpu[k].toString(16).padStart(4,'0').toUpperCase():'$'+cpu[k].toString(16).padStart(2,'0').toUpperCase()}</b></div>`).join('');$('flags').innerHTML=[['Z',cpu.Z],['N',cpu.N],['C',cpu.C],['HALT',+cpu.halted]].map(([k,v])=>`<span class="flag">${k}: <b>${v}</b></span>`).join('');$('memory').innerHTML=Array.from({length:32},(_,i)=>{let a=0x2000+i;return `<div class="memcell"><small>$${a.toString(16)}</small><b>${cpu.read(a).toString(16).padStart(2,'0').toUpperCase()}</b></div>`}).join('');}
function compile(){stop();try{let src=$('editor').value,lang=$('language').value,res=lang==='c'?compileC(src):{assembled:assemble(src),assembly:src};lastProgram=res;cpu.reset();cpu.load(res.assembled.bytes,res.assembled.origin);ppu.clear(0);log(`${lang==='c'?'C compilado':'Assembly montado'}: ${res.assembled.bytes.length} bytes em $${res.assembled.origin.toString(16)}.`);if(lang==='c')log('Assembly gerado:\n'+res.assembly);refresh();}catch(e){log('ERRO: '+e.message);}}
function step(){try{let r=cpu.step();if(r)log(`$${r.address.toString(16).padStart(4,'0')}  ${r.name}`);refresh();if(cpu.halted)stop();}catch(e){stop();log('FALHA CPU: '+e.message);}}
function run(){if(!lastProgram){compile();if(!lastProgram)return;}if(timer)return;timer=setInterval(()=>{for(let i=0;i<100&&!cpu.halted;i++){try{cpu.step();}catch(e){stop();log(e.message);break;}}refresh();if(cpu.halted)stop();},16);}
function stop(){if(timer){clearInterval(timer);timer=null;}}
$('loadExample').onclick=loadExample;$('assemble').onclick=compile;$('step').onclick=step;$('run').onclick=run;$('stop').onclick=stop;$('reset').onclick=()=>{stop();cpu.reset();ppu.clear(0);refresh();log('CPU reiniciada.');};
$('sound').onclick=async()=>{await apu.enable();await apu.tone(660,.12);log('APU habilitada pelo navegador.');};
window.addEventListener('keydown',e=>{const map={ArrowLeft:1,ArrowRight:2,ArrowUp:3,ArrowDown:4,Space:5,KeyA:1,KeyD:2,KeyW:3,KeyS:4};if(map[e.code]){cpu.write(IO.KEY,map[e.code]);if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();}});
window.addEventListener('keyup',()=>cpu.write(IO.KEY,0));
$('console').textContent='Wakatta8bits inicializada. Selecione um exemplo.';
refresh();loadExample();
