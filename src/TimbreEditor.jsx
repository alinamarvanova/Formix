import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {clamp} from './model.js';
import {TABLE_SIZE, factoryCycle, paintSamples} from './timbre.js';

export function TimbreEditor({voice, timbre, change, listen}) {
  const canvas=useRef(null), stroke=useRef(null);
  const preset=useMemo(()=>factoryCycle(voice.partials),[voice.partials]);
  const samples=timbre ?? preset;
  const [cursor,setCursor]=useState(null);
  const width=512, height=152, pad=9;

  useLayoutEffect(()=>{
    const ctx=canvas.current.getContext('2d');
    ctx.clearRect(0,0,width,height);
    ctx.strokeStyle='#e7e4e6';ctx.lineWidth=2;
    ctx.beginPath();
    for(let i=1;i<4;i++){ctx.moveTo(width*i/4,0);ctx.lineTo(width*i/4,height);}
    ctx.moveTo(0,height/2);ctx.lineTo(width,height/2);ctx.stroke();
    ctx.beginPath();ctx.strokeStyle=voice.color;ctx.lineWidth=4;ctx.lineJoin='round';
    const y=i=>height/2-samples[i%TABLE_SIZE]*(height/2-pad);
    for(let i=0;i<=TABLE_SIZE;i++){
      const x=i/TABLE_SIZE*width;
      if(i)ctx.lineTo(x,y(i));else ctx.moveTo(x,y(i));
    }
    ctx.stroke();
    if(cursor!==null){
      ctx.beginPath();ctx.arc(cursor/TABLE_SIZE*width,y(cursor),5,0,Math.PI*2);
      ctx.fillStyle='black';ctx.fill();
    }
  },[samples,voice.color,cursor]);

  function point(e) {
    const rect=canvas.current.getBoundingClientRect();
    return {index:clamp(Math.round((e.clientX-rect.left)/rect.width*TABLE_SIZE),0,TABLE_SIZE),
      value:clamp((0.5-(e.clientY-rect.top)/rect.height)*height/(height/2-pad),-1,1)};
  }
  function update(p){
    const s=stroke.current;
    s.table=paintSamples(s.table,s.last,p);
    s.last=p;
    change({timbre:s.table});
  }
  function down(e){
    if(e.button!==0 || stroke.current)return;
    const p=point(e);
    stroke.current={id:e.pointerId,last:p,table:samples,original:timbre};
    e.currentTarget.setPointerCapture(e.pointerId);
    setCursor(null);update(p);
  }
  function key(e){
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    const i=cursor??0;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      setCursor(clamp(i+(e.key==='ArrowLeft'?-1:1),0,TABLE_SIZE-1));
    } else {
      const next=samples.slice();
      next[i]=clamp(next[i]+(e.key==='ArrowUp'?0.1:-0.1),-1,1);
      change({timbre:next});setCursor(i);
    }
  }
  return <div className="timbre-editor">
    <div className="timbre-head"><span>тембр</span><button type="button" disabled={!timbre} onClick={()=>change({timbre:null})}>сброс</button></div>
    <canvas ref={canvas} width={width} height={height} tabIndex={0} aria-label={'Нарисовать период волны: '+voice.name}
      title="Нарисуйте один период волны. Стрелки влево и вправо выбирают точку, вверх и вниз меняют высоту."
      onKeyDown={key} onBlur={()=>setCursor(null)} onPointerDown={down}
      onPointerMove={e=>{if(stroke.current?.id===e.pointerId)update(point(e));}}
      onPointerUp={e=>{if(stroke.current?.id===e.pointerId){update(point(e));stroke.current=null;listen(false);}}}
      onPointerCancel={e=>{if(stroke.current?.id===e.pointerId){change({timbre:stroke.current.original});stroke.current=null;}}}/>
    <button className="timbre-listen" type="button" onClick={()=>listen(true)}>прослушать</button>
  </div>;
}
