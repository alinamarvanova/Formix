import React, {useRef} from 'react';
import {clamp, DEFAULT_EFFECTS} from './model.js';
import {EFFECT_CONTROLS} from './automation.js';

function Dial({control, value, change, selected, select}) {
  const drag = useRef(null);
  const {id, label, color, help} = control;
  function down(event) {
    if (event.button !== 0 || drag.current) return;
    select(id);
    event.currentTarget.focus({preventScroll:true});
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {pointer:event.pointerId, y:event.clientY, value};
  }
  function move(event) {
    const start = drag.current;
    if (start?.pointer !== event.pointerId) return;
    if (start.y === event.clientY && !start.moved) return;
    start.moved = true;
    const next = clamp(Math.round(start.value + (start.y - event.clientY) / 1.2), 0, 100);
    if (next !== value) change(id, next);
  }
  function key(event) {
    const delta = event.shiftKey ? 10 : 1;
    const targets = {ArrowUp:value+delta, ArrowRight:value+delta, ArrowDown:value-delta,
      ArrowLeft:value-delta, PageUp:value+10, PageDown:value-10, Home:0, End:100};
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    change(id, clamp(targets[event.key], 0, 100));
  }
  return <div className="effect-dial" role="slider" tabIndex={0} aria-label={label}
    data-selected={selected} onFocus={()=>select(id)}
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-valuetext={value+' %'}
    title={help+' Потяните вверх или вниз. Двойной щелчок — сброс.'}
    style={{'--dial-color':color, '--sweep':(value*2.7)+'deg'}}
    onPointerDown={down} onPointerMove={move}
    onLostPointerCapture={()=>{drag.current=null;}}
    onDoubleClick={()=>change(id,DEFAULT_EFFECTS[id])} onKeyDown={key}>
    <span className="dial-ring" aria-hidden="true"><i/></span>
    <span className="dial-caption">{label}<small>{value}%</small></span>
  </div>;
}

export function EffectsPanel({values, change, target, select}) {
  return <section className="panel sound-panel" aria-label="Общие эффекты">
    <header className="section-head"><h2>эффекты</h2></header>
    <div className="effect-dials">{EFFECT_CONTROLS.map(control=>
      <Dial key={control.id} control={control} value={values[control.id]} change={change}
        selected={target===control.id} select={select}/>)}</div>
  </section>;
}
