import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {clamp, STEPS} from './model.js';
import {EFFECT_CONTROLS, paintSteps} from './automation.js';

const padding = 6;

function Curve({control, base, lane, change, step}) {
  const canvas = useRef(null);
  const stroke = useRef(null);
  const [cursor, setCursor] = useState(0);
  const [focused, setFocused] = useState(false);
  const values = useMemo(() => lane?.values ?? Array(STEPS).fill(base), [lane, base]);
  const [size, setSize] = useState({width:0, height:0});
  useLayoutEffect(() => {
    const el = canvas.current;
    const resize = () => setSize({width:el.clientWidth, height:el.clientHeight});
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const {width, height} = size;
    if (!width || !height) return;
    const el = canvas.current, ctx = el.getContext('2d'), scale = window.devicePixelRatio || 1;
    const w = Math.round(width * scale), h = Math.round(height * scale);
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    ctx.setTransform(w/width, 0, 0, h/height, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const cell = width / STEPS;
    const x = i => (i + .5) * cell;
    const y = i => height - padding - values[i] / 100 * (height - 2*padding);
    if (step >= 0) {
      ctx.fillStyle = '#e509a517'; ctx.fillRect(cell*step, 0, cell, height);
      ctx.fillStyle = '#e509a5'; ctx.fillRect(cell*step, 0, 2, height);
    }
    ctx.strokeStyle = ctx.fillStyle = lane?.enabled ? getComputedStyle(el).color : '#aaa5ac';
    ctx.setLineDash(lane?.enabled ? [] : [3,4]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0,y(0));
    for (let i=0; i<STEPS; i++) ctx.lineTo(x(i), y(i));
    ctx.lineTo(width,y(STEPS-1)); ctx.stroke();
    ctx.setLineDash([]);
    for (let i=0; i<STEPS; i++) {
      ctx.beginPath(); ctx.arc(x(i),y(i),2.6,0,Math.PI*2); ctx.fill();
    }
    if (focused) {
      ctx.strokeStyle = '#151515'; ctx.beginPath();
      ctx.arc(x(cursor),y(cursor),4.6,0,Math.PI*2); ctx.stroke();
    }
  }, [control, cursor, focused, lane, size, step, values]);

  function point(event) {
    const r = event.currentTarget.getBoundingClientRect();
    return {step:clamp(Math.floor((event.clientX-r.left)/r.width*STEPS),0,STEPS-1),
      value:clamp(Math.round((r.bottom-padding-event.clientY)/(r.height-2*padding)*100),0,100)};
  }
  function paint(p) {
    const s = stroke.current;
    s.values = paintSteps(s.values,s.last,p);
    s.last = p;
    setCursor(p.step);
    change({enabled:true, values:s.values});
  }
  function down(event) {
    if (event.button !== 0 || stroke.current) return;
    const p = point(event);
    event.currentTarget.focus({preventScroll:true});
    event.currentTarget.setPointerCapture(event.pointerId);
    stroke.current = {pointer:event.pointerId, last:p, values, original:lane};
    paint(p);
  }
  function move(event) {
    if (stroke.current?.pointer !== event.pointerId) return;
    const p = point(event), {last} = stroke.current;
    if (p.step !== last.step || p.value !== last.value) paint(p);
  }
  function key(event) {
    const delta = event.shiftKey ? 10 : 1;
    const levels = {ArrowUp:values[cursor]+delta, ArrowDown:values[cursor]-delta, Home:0, End:100};
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      setCursor(clamp(cursor+(event.key==='ArrowRight' ? 1 : -1),0,STEPS-1));
    } else if (Object.hasOwn(levels,event.key)) {
      const next = values.slice();
      next[cursor] = clamp(levels[event.key],0,100);
      change({enabled:true, values:next});
    } else return;
    event.preventDefault();
  }
  return <div className="automation-grid">
    <div className="automation-scale" aria-hidden="true"><span>100%</span><span>0%</span></div>
    <div className="automation-plot">
      <canvas ref={canvas} role="slider" tabIndex={0} style={{color:control.color}}
        aria-label={'Дорожка: '+control.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={values[cursor]}
        aria-valuetext={'Шаг '+(cursor+1)+' из 16, '+values[cursor]+' %'}
        title="Рисуйте слева направо или обратно. ← → выбирают шаг, ↑ ↓ меняют значение."
        onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onKeyDown={key}
        onPointerDown={down} onPointerMove={move}
        onPointerUp={e=>{if(stroke.current?.pointer===e.pointerId){move(e);stroke.current=null;}}}
        onPointerCancel={e=>{if(stroke.current?.pointer===e.pointerId){change(stroke.current.original);stroke.current=null;}}}
        onLostPointerCapture={()=>{stroke.current=null;}}/>
      {!lane && <span className="automation-hint">нарисуйте линию</span>}
    </div>
  </div>;
}

export function AutomationLane({target, select, lane, base, step, change, revision}) {
  const control = EFFECT_CONTROLS.find(c=>c.id===target);
  return <section className="automation-lane" aria-label="Автоматизация эффектов">
    <div className="automation-head">
      <h3>автоматизация</h3>
      <select aria-label="Крутилка для автоматизации" value={target} onChange={e=>select(e.target.value)}>
        {EFFECT_CONTROLS.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <button className="automation-toggle" disabled={!lane} aria-pressed={Boolean(lane?.enabled)}
        onClick={()=>change({...lane, enabled:!lane.enabled})}>по рисунку</button>
      <button className="automation-clear" disabled={!lane} onClick={()=>change(null)}>очистить</button>
    </div>
    <Curve key={revision+'-'+target} control={control} {...{base,lane,step,change}}/>
  </section>;
}
