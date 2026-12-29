import React, {useEffect, useRef} from 'react';

const bands=26;
const bins=Array.from({length:bands+1},(_,i)=>Math.round(512**(i/bands)));

export function Spectrum({index,voice,read}) {
  const ref=useRef(null);
  useEffect(()=>{
    const c=ref.current, ctx=c.getContext('2d'), data=new Uint8Array(512);
    let frame,last=-Infinity,wasActive=true;
    function draw(time){
      frame=requestAnimationFrame(draw);
      if(time-last<32)return;
      last=time;
      const active=read(index,data) && data.some(v=>v>0);
      if(!active&&!wasActive)return;
      wasActive=active;
      ctx.clearRect(0,0,c.width,c.height);
      if(!active)return;
      ctx.fillStyle=voice.color;
      for(let i=0;i<bands;i++){
        let peak=data[bins[i]];
        for(let j=bins[i]+1;j<bins[i+1];j++)peak=Math.max(peak,data[j]);
        const h=peak/255*(c.height-2);
        ctx.fillRect(i*8,c.height-h,6,h);
      }
    }
    draw(0);
    return ()=>cancelAnimationFrame(frame);
  },[index,voice.color,read]);
  return <canvas className="spectrum" width={bands*8} height="40" ref={ref} aria-label={'Спектр голоса '+voice.name}/>;
}
