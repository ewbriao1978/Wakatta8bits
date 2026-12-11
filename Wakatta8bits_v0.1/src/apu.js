// APU simplificada: oscilador quadrado/serra via Web Audio. Exige gesto do usuário.
export class APU{
 constructor(){this.ctx=null;this.osc=null;this.gain=null;}
 async enable(){if(!this.ctx){this.ctx=new AudioContext();this.gain=this.ctx.createGain();this.gain.gain.value=0.04;this.gain.connect(this.ctx.destination);}await this.ctx.resume();}
 async tone(freq=440,duration=.15,type='square'){await this.enable();const o=this.ctx.createOscillator();o.type=type;o.frequency.value=Math.max(30,Math.min(4000,freq));o.connect(this.gain);o.start();o.stop(this.ctx.currentTime+duration);}
}