import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { glyphsReady, paint } from './Glyph.jsx';
import { clamp, makeNote, STEPS, VOICES } from './model.js';
import { distanceToLine, traceWave } from './wave.js';

function surface(w,h,lo,hi) {
  const mx=Math.min(32,w*.04), my=Math.min(31,h*.16);
  const interval=(w-2*mx)/STEPS, usable=h-2*my;
  return {
    x: step => mx+(step+.5)*interval,
    y: pitch => my+(hi-pitch)*usable/(hi-lo),
    step: x => clamp(Math.floor((x-mx)/interval),0,STEPS-1),
    pitch: y => clamp(Math.round(hi-(y-my)*(hi-lo)/usable),lo,hi),
    continuousPitch: y => clamp(hi-(y-my)*(hi-lo)/Math.max(1,usable),lo,hi),
    edge: step => mx+step*interval,
    interval, mx,
  };
}
const diameter=(n,interval)=>Math.min(43+Math.min(n.length,6)*9,interval*1.72,91);
function curveXY(note, knot, geo) {
  return [geo.edge(note.step + knot[1] * note.length), geo.y(note.pitch + knot[2])];
}

export function CanvasBoard({notes,tool,voice,offer,selected,step,onSelect,onCommit,onAudition,onConsume,onDropOffer,octave}) {
  const canvas=useRef(null), drag=useRef(null);
  const [size,setSize]=useState([800,220]), [draft,setDraft]=useState(null);
  useLayoutEffect(()=>{
    const el=canvas.current;
    const measure=()=>setSize([el.clientWidth,el.clientHeight]);
    const ro=new ResizeObserver(measure); ro.observe(el); measure(); return ()=>ro.disconnect();
  },[]);
  const [imagesReady, setImagesReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    glyphsReady.then(() => { if (mounted) setImagesReady(true); });
    return () => { mounted = false; };
  }, []);
  const lo=(octave+1)*12, hi=lo+12;
  const geo=surface(...size,lo,hi);
  useEffect(()=>{
    const [w,h]=size, el=canvas.current, dpr=window.devicePixelRatio || 1;
    if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr);}
    const ctx=el.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0);
    function drawNote(n) {
      const x=geo.x(n.step), y=geo.y(n.pitch), d=diameter(n,geo.interval);
      if(n.curve) {
        ctx.lineCap='round';ctx.lineJoin='round';
        ctx.beginPath();
        n.curve.forEach((k,i)=>{
          const [px,py]=curveXY(n,k,geo);
          if(i) ctx.lineTo(px,py); else ctx.moveTo(px,py);
        });
        ctx.lineWidth=n.id===selected?5:3.5;ctx.strokeStyle=VOICES[n.voice].color;ctx.stroke();
        return;
      }
      paint(ctx,n.voice,x,y,d,n.path);
      if(n.id===selected || (draft && n.id===draft.note?.id)) {
        ctx.strokeStyle='#e509a5';ctx.lineWidth=2;ctx.setLineDash([4,3]);
        ctx.strokeRect(x-d/2-3,y-d/2-3,d+6,d+6);ctx.setLineDash([]);
      }
    }
    const visible=notes.filter(n=>n.id!==draft?.note?.id && n.pitch>=lo && n.pitch<=hi);
    ctx.clearRect(0,0,w,h);
    visible.forEach(drawNote);
    if(draft?.points) {
      ctx.beginPath();draft.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
      ctx.lineWidth=3;ctx.strokeStyle=VOICES[draft.note.voice].color;ctx.stroke();
    } else if(draft) drawNote(draft.note);
    if(step>=0){
      const x=geo.x(step);ctx.strokeStyle='#262126';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();
      ctx.fillStyle='#141214';ctx.beginPath();ctx.moveTo(x-4,0);ctx.lineTo(x+4,0);ctx.lineTo(x,6);ctx.fill();
    }
  },[notes,selected,step,size,draft,imagesReady,octave]);

  function position(e){const rect=canvas.current.getBoundingClientRect();return {x:e.clientX-rect.left,y:e.clientY-rect.top};}
  function hit(p){
    let nearest, best=Infinity;
    for (const n of notes) {
      if(n.pitch<lo || n.pitch>hi)continue;
      let dist=Math.hypot(p.x-geo.x(n.step),p.y-geo.y(n.pitch));
      if(n.curve) {
        dist=Infinity;
        let last=curveXY(n,n.curve[0],geo);
        for(const knot of n.curve.slice(1)) {
          const next=curveXY(n,knot,geo);
          dist=Math.min(dist,distanceToLine(p.x,p.y,last,next));last=next;
        }
      }
      if(dist<=(n.curve?9:diameter(n,geo.interval)*.52) && dist<=best){nearest=n;best=dist;}
    }
    return nearest;
  }
  function down(e){
    if(drag.current || e.button!==0) return;
    const pos=position(e), existing=hit(pos);
    if((tool==='erase'||e.altKey)&&!offer){if(existing)onCommit(notes.filter(n=>n.id!==existing.id));return;}
    if(existing && !offer){
      onSelect(existing);onAudition(existing);
      drag.current={type:'move',note:existing,origin:pos,start:existing};
    } else if(tool==='move' && !offer) {onSelect(null);return;}
    else {
      const n=makeNote(offer?.voice??voice,geo.step(pos.x),geo.pitch(pos.y),1);
      n.length=Math.min(offer?.length??2,STEPS-n.step);
      drag.current={type:tool==='free'?'free':'new',note:n,origin:pos,start:n,offer,points:[pos]};
    }
    drag.current.pointer=e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraft({...drag.current,points:drag.current.type==='free'?[pos]:null});
  }
  function move(e){
    const g=drag.current;if(g?.pointer!==e.pointerId)return;
    const p=position(e), n={...g.start};
    if(g.type==='move'){
      n.step=clamp(n.step+geo.step(p.x)-geo.step(g.origin.x),0,STEPS-n.length);
      n.pitch=clamp(n.pitch+geo.pitch(p.y)-geo.pitch(g.origin.y),lo,hi);
    } else if(g.type==='free'){
      const prev=g.points.at(-1);
      if(Math.hypot(prev.x-p.x,prev.y-p.y)>2)g.points.push(p);
    } else if(Math.abs(p.x-g.origin.x)>5){
      const a=geo.step(g.origin.x),b=geo.step(p.x);n.step=Math.min(a,b);n.length=Math.abs(a-b)+1;
    }
    g.note=n;setDraft({note:n,points:g.type==='free'?[...g.points]:null});
  }
  function finish(e){
    const g=drag.current;if(g?.pointer!==e.pointerId)return;
    if(g.type==='free'){
      const shape=traceWave([...g.points,position(e)],geo,lo,hi);
      if(!shape){drag.current=null;setDraft(null);return;}
      Object.assign(g.note,shape);
      if(g.offer)g.note.length=Math.min(g.offer.length,STEPS-shape.step);
    }
    if(g.type==='move'){
      if(g.note.step!==g.start.step||g.note.pitch!==g.start.pitch)onCommit(notes.map(n=>n.id===g.note.id?g.note:n));
    } else {
      onCommit([...notes,g.note]);onAudition(g.note);if(g.offer)onConsume(g.offer);
    }
    onSelect(g.note);drag.current=null;setDraft(null);
  }
  return <canvas className={'board '+tool} ref={canvas} tabIndex={0} aria-label="Музыкальный холст. Расположите фигуру по горизонтали для выбора шага, по вертикали для выбора высоты."
    title={tool==='free'?'Нарисуйте волну непрерывной линией':'Клик — добавить, перетащить — переместить, двойной клик по фигуре — удалить'}
    onDoubleClick={e=>{const n=hit(position(e));if(n){onCommit(notes.filter(item=>item.id!==n.id));onSelect(null);}}}
    onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={e=>{if(drag.current?.pointer===e.pointerId){drag.current=null;setDraft(null);}}}
    onDragOver={e=>{if(e.dataTransfer.types.includes('application/x-formix'))e.preventDefault();}}
    onDrop={e=>{e.preventDefault();const p=position(e);onDropOffer(e.dataTransfer.getData('application/x-formix'),geo.step(p.x),geo.pitch(p.y));}} />;
}
