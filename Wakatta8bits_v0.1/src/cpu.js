import {NAMES,IO} from './isa.js';
export class CPU {
 constructor(bus){this.bus=bus;this.reset();}
 reset(){this.mem=new Uint8Array(65536);this.A=0;this.X=0;this.Y=0;this.PC=0x8000;this.SP=0xff;this.Z=0;this.N=0;this.C=0;this.halted=false;this.steps=0;this.callStack=[];}
 load(bytes,origin=0x8000){this.mem.set(bytes,origin);this.PC=origin;this.halted=false;this.steps=0;}
 read(a){return this.mem[a&0xffff];}
 write(a,v){a&=0xffff;v&=255;this.mem[a]=v;if(a>=0x2000&&a<=0x2021)this.bus.writeIO(a,v);}
 fetch(){const v=this.read(this.PC);this.PC=(this.PC+1)&65535;return v;}
 word(){const lo=this.fetch(),hi=this.fetch();return lo|(hi<<8);}
 nz(v){v&=255;this.Z=+(v===0);this.N=(v>>7)&1;return v;}
 push(v){this.mem[0x100+this.SP]=v&255;this.SP=(this.SP-1)&255;}
 pop(){this.SP=(this.SP+1)&255;return this.mem[0x100+this.SP];}
 step(){
  if(this.halted)return null;
  const at=this.PC,op=this.fetch(),name=NAMES[op];if(!name)throw new Error(`Opcode inválido $${op.toString(16)} em $${at.toString(16)}`);
  const imm=()=>this.fetch(),addr=()=>this.word(),store=(r)=>{const a=addr();this.write(a,r);};
  switch(name){
   case 'NOP':break;case 'HLT':this.halted=true;break;
   case 'LDA':this.A=this.nz(this.fetch());break;case 'LDX':this.X=this.nz(this.fetch());break;case 'LDY':this.Y=this.nz(this.fetch());break;
   case 'LDA_ABS':this.A=this.nz(this.read(addr()));break;case 'LDX_ABS':this.X=this.nz(this.read(addr()));break;case 'LDY_ABS':this.Y=this.nz(this.read(addr()));break;
   case 'STA':store(this.A);break;case 'STX':store(this.X);break;case 'STY':store(this.Y);break;
   case 'ADD':case 'ADC':{let n=this.fetch(),sum=this.A+n+(name==='ADC'?this.C:0);this.C=+(sum>255);this.A=this.nz(sum);break;}
   case 'SUB':{let n=this.fetch(),v=this.A-n;this.C=+(v>=0);this.A=this.nz(v);break;}
   case 'AND':this.A=this.nz(this.A&this.fetch());break;case 'ORA':this.A=this.nz(this.A|this.fetch());break;case 'EOR':this.A=this.nz(this.A^this.fetch());break;
   case 'CMP':{let v=this.A-this.fetch();this.C=+(v>=0);this.nz(v);break;}
   case 'INC':{let a=addr();this.write(a,this.nz(this.read(a)+1));break;}case 'DEC':{let a=addr();this.write(a,this.nz(this.read(a)-1));break;}
   case 'JMP':this.PC=addr();break;case 'JZ':{let a=addr();if(this.Z)this.PC=a;break;}case 'JNZ':{let a=addr();if(!this.Z)this.PC=a;break;}
   case 'JC':{let a=addr();if(this.C)this.PC=a;break;}case 'JNC':{let a=addr();if(!this.C)this.PC=a;break;}
   case 'JSR':this.callStack.push(this.PC);this.PC=addr();break;case 'RTS':this.PC=this.callStack.pop()??this.PC;break;
   case 'PUSH':this.push(this.A);break;case 'POP':this.A=this.nz(this.pop());break;
   case 'INX':this.X=this.nz(this.X+1);break;case 'DEX':this.X=this.nz(this.X-1);break;case 'INY':this.Y=this.nz(this.Y+1);break;case 'DEY':this.Y=this.nz(this.Y-1);break;
   case 'CLC':this.C=0;break;case 'SEC':this.C=1;break;
  }
  this.steps++;return {address:at,opcode:op,name};
 }
}