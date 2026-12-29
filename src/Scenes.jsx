import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {SCENE_KEYS} from './scenes.js';

export function Scenes({slots, active, queued, feedback, save, select, transitionBars, setTransitionBars, progress}) {
  const [open, setOpen] = useState(false);
  const area = useRef(null);
  const menu = useRef(null);
  const toggle = useRef(null);
  useLayoutEffect(()=>{
    if(!open)return;
    const place=()=>{
      const anchor=toggle.current.getBoundingClientRect();
      const bottom=document.querySelector('.transport')?.getBoundingClientRect().top ?? innerHeight;
      const below=bottom-anchor.bottom-6, above=anchor.top-6;
      menu.current.dataset.above=String(below<menu.current.offsetHeight && above>below);
    };
    place();
    window.addEventListener('scroll',place,true);
    window.addEventListener('resize',place);
    return ()=>{window.removeEventListener('scroll',place,true);window.removeEventListener('resize',place);};
  },[open]);
  useEffect(()=>{
    if(!open)return;
    const outside=e=>{if(!area.current.contains(e.target))setOpen(false);};
    const escape=e=>{if(e.key==='Escape'){setOpen(false);toggle.current.focus();}};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
      document.removeEventListener('keydown',escape);
    };
  },[open]);
  return <div ref={area} className="scenes">
    <button className="scenes-toggle" ref={toggle} aria-expanded={open} aria-controls="scene-menu"
      title="Сцены · A S D F — выбрать, Shift + клавиша — сохранить" onClick={()=>setOpen(!open)}>
      сцены{active!=null?' · '+SCENE_KEYS[active]:''}{queued!=null?' → '+SCENE_KEYS[queued]:''}
      {progress!==null && <i className="scene-progress" style={{transform:'scaleX('+progress+')'}}/>}
    </button>
    {open && <div ref={menu} className="scene-menu" id="scene-menu" role="group" aria-label="Сохранённые сцены">
      {SCENE_KEYS.map((key,i)=><div className="scene-row" key={key}>
        <button className="scene-slot" disabled={!slots[i]} aria-label={'Включить сцену '+key}
          aria-pressed={i===active} onClick={()=>select(i)}>
          <b>{key}</b><span>{i===queued?'со след. такта':i===active?'выбрана':slots[i]?'готова':'пусто'}</span>
        </button>
        <button className="scene-save" aria-label={'Сохранить в сцену '+key} title={'Shift + '+key}
          onClick={()=>save(i)}>сохранить</button>
      </div>)}
      <fieldset className="transition-length">
        <legend>переход</legend>
        {[[0,'сразу'],[1,'1 такт'],[4,'4 такта']].map(([bars,name])=><button type="button" key={bars}
          aria-pressed={transitionBars===bars} onClick={()=>setTransitionBars(bars)}>{name}</button>)}
      </fieldset>
      <p>A S D F — выбрать<br/>Shift + клавиша — сохранить</p>
    </div>}
    <span role="status" className={feedback?'scene-feedback':'sr-only'}>{feedback}</span>
  </div>;
}
