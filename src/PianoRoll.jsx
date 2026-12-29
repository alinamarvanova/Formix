import React, {useRef,useState} from 'react';
import {clamp, makeNote, pitchName, STEPS, VOICES} from './model.js';

export function PianoRoll({notes,voice,octave,selected,step,tool,onCommit,onSelect,onAudition}){
  const grid=useRef(null), gesture=useRef(null), [draft,setDraft]=useState(null);
  const lo=12*(octave+1), hi=lo+12;
  const rows=Array.from({length:13},(_,i)=>hi-i);
  function cell(e){
    const r=grid.current.getBoundingClientRect();
    return {step:clamp(Math.floor((e.clientX-r.left)/r.width*STEPS),0,STEPS-1),
      pitch:hi-clamp(Math.floor((e.clientY-r.top)/r.height*13),0,12)};
  }
  function down(e){
    if(e.button!==0)return;
    const n=notes.find(x=>x.id===Number(e.target.closest('[data-note]')?.dataset.note)), pos=cell(e);
    if(tool==='erase'||e.altKey){if(n)onCommit(notes.filter(x=>x.id!==n.id));return;}
    if(!n && VOICES[voice].id==='wave')return;
    let kind='new';
    if(n){const r=e.target.closest('[data-note]').getBoundingClientRect();
      kind=e.clientX>r.right-Math.min(10,r.width*.32)?'length':'move';onSelect(n);onAudition(n);}
    const base=n??makeNote(voice,pos.step,pos.pitch);
    gesture.current={base,note:base,pos,kind};setDraft(base);
    const captureTarget=e.target.closest('[data-note]') ?? e.currentTarget;
    captureTarget.setPointerCapture(e.pointerId);
  }
  function move(e){
    const g=gesture.current;if(!g)return;
    const p=cell(e),n={...g.base};
    if(g.kind==='move'){n.step=clamp(n.step+p.step-g.pos.step,0,STEPS-n.length);n.pitch=clamp(n.pitch+p.pitch-g.pos.pitch,lo,hi);}
    else if(g.kind==='length'){n.length=clamp(n.length+p.step-g.pos.step,1,STEPS-n.step);}
    else {n.step=Math.min(p.step,g.pos.step);n.length=Math.abs(p.step-g.pos.step)+1;}
    g.note=n;setDraft(n);
  }
  function finish(){
    const g=gesture.current;if(!g)return;
    if(g.kind==='new'){onCommit([...notes,g.note]);onAudition(g.note);}
    else if(g.note.step!==g.base.step||g.note.length!==g.base.length||g.note.pitch!==g.base.pitch)onCommit(notes.map(n=>n.id===g.note.id?g.note:n));
    onSelect(g.note);gesture.current=null;setDraft(null);
  }
  const visible=(draft?[...notes.filter(n=>n.id!==draft.id),draft]:notes).filter(n=>n.pitch>=lo&&n.pitch<=hi);
  return <div className="roll-shell">
    <div className="roll-label-top" aria-hidden="true"></div>
    <div className="ruler">{Array.from({length:STEPS},(_,i)=><span key={i} className={i%4===0?'beat':''}>{String(i+1).padStart(2,'0')}</span>)}</div>
    <div className="keyboard">{rows.map(p=><button key={p} title={'Прослушать '+pitchName(p)} aria-label={'Прослушать '+pitchName(p)} onClick={()=>onAudition({voice,pitch:p},true)} className={pitchName(p).includes('♯')?'accidental':''}>{pitchName(p)}</button>)}</div>
    <div className="roll-grid" ref={grid} role="group" aria-label="Редактор нот"
      title={VOICES[voice].id==='wave'?'Нарисуйте волну на холсте. Здесь можно менять высоту и длительность её ноты.':undefined} onDoubleClick={e=>{
        const id=Number(e.target.closest('[data-note]')?.dataset.note);
        if(id){onCommit(notes.filter(n=>n.id!==id));onSelect(null);}
      }} onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={()=>{gesture.current=null;setDraft(null);}}>
      {rows.map(p=><div key={p} className={'roll-row '+(pitchName(p).includes('♯')?'sharp':'')} />)}
      {visible.map(n=><button key={n.id} data-note={n.id} aria-label={VOICES[n.voice].name+', '+pitchName(n.pitch)+', шаг '+(n.step+1)+', длина '+n.length}
        className={'roll-note '+(n.voice!==voice?'ghost ':'')+(n.id===selected?'chosen':'')}
        style={{left:(n.step/STEPS*100)+'%',width:'calc('+n.length/STEPS*100+'% - 2px)',top:((hi-n.pitch)/13*100)+'%',background:VOICES[n.voice].color}}
        tabIndex={n.voice===voice?0:-1} onFocus={()=>onSelect(n)} onKeyDown={e=>{
          if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const v={...n};
          if(e.key==='ArrowLeft'||e.key==='ArrowRight'){const d=e.key==='ArrowLeft'?-1:1;if(e.shiftKey)v.length=clamp(v.length+d,1,STEPS-v.step);else v.step=clamp(v.step+d,0,STEPS-v.length);}
          else v.pitch=clamp(v.pitch+(e.key==='ArrowUp'?1:-1),lo,hi);
          onCommit(notes.map(x=>x.id===v.id?v:x));onSelect(v);
        }}><span>{pitchName(n.pitch)}</span><i/></button>)}
      {step>=0&&<div className="roll-head" style={{left:(step/STEPS*100)+'%'}}/>}
    </div>
  </div>;
}
