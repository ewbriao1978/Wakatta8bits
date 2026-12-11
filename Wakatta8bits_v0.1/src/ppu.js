import {SCREEN,IO} from './isa.js';
export class PPU{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.image=this.ctx.createImageData(SCREEN.width,SCREEN.height);this.palette=Array.from({length:256},(_,i)=>{const h=(i*137.508)%360;return [Math.round(128+127*Math.sin(h*Math.PI/180)),Math.round(128+127*Math.sin((h+120)*Math.PI/180)),Math.round(128+127*Math.sin((h+240)*Math.PI/180))];});this.clear(0);}
 color(i){return this.palette[i&255];}
 pixel(x,y,c){x|=0;y|=0;if(x<0||y<0||x>=256||y>=240)return;const k=(y*256+x)*4,[r,g,b]=this.color(c);this.image.data[k]=r;this.image.data[k+1]=g;this.image.data[k+2]=b;this.image.data[k+3]=255;}
 clear(c=0){const [r,g,b]=this.color(c);for(let i=0;i<this.image.data.length;i+=4){this.image.data[i]=r;this.image.data[i+1]=g;this.image.data[i+2]=b;this.image.data[i+3]=255;}this.present();}
 rect(x,y,w,h,c){for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)this.pixel(x+xx,y+yy,c);this.present();}
 present(){this.ctx.putImageData(this.image,0,0);}
 writeIO(a,v){if(a===IO.BG)this.clear(v);if(a===IO.CLEAR)this.clear(v);if(a===IO.PIXEL_C)this.pendingColor=v;if(a===IO.PIXEL_X)this.pendingX=v;if(a===IO.PIXEL_Y){this.pendingY=v;this.pixel(this.pendingX||0,this.pendingY,v===undefined?0:(this.pendingColor||v));this.present();}if(a===IO.RECT_C)this.rect(this.rectX||0,this.rectY||0,this.rectW||1,this.rectH||1,v);if(a===IO.RECT_X)this.rectX=v;if(a===IO.RECT_Y)this.rectY=v;if(a===IO.RECT_W)this.rectW=v;if(a===IO.RECT_H)this.rectH=v;}
}