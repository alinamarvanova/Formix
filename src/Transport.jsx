import React, {useState} from 'react';
import {clamp} from './model.js';

export function Transport({step, bpm, setBpm, volume, setVolume, playing, pending, togglePlay}) {
  const [draft, setDraft] = useState(null);
  const pos = Math.max(step, 0);
  function finish() {
    const value = Number(draft);
    if (draft?.trim() && Number.isFinite(value)) setBpm(clamp(Math.round(value), 45, 200));
    setDraft(null);
  }
  return <footer className="transport" aria-label="Воспроизведение">
    <output className="position" aria-live="off" title="Такт · доля · шаг">1.{1 + Math.floor(pos / 4)}.{1 + pos % 4}</output>
    <div className="tempo">
      <button title="Уменьшить темп" aria-label="Уменьшить темп" onClick={()=>setBpm(v=>clamp(v-1,45,200))}>−</button>
      <input type="number" aria-label="Темп, BPM" title="Темп, BPM" value={draft ?? bpm} min="45" max="200"
        onChange={e=>{const raw=e.target.value;setDraft(raw);if(+raw>=45 && +raw<=200)setBpm(Math.round(+raw));}}
        onBlur={finish} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/>
      <button title="Увеличить темп" aria-label="Увеличить темп" onClick={()=>setBpm(v=>clamp(v+1,45,200))}>+</button>
    </div>
    <button className="play" onClick={togglePlay} aria-label={playing?'Остановить':'Играть'} title="Пробел — старт / стоп">
      {pending?'…':playing?'стоп':'играть'}
    </button>
    <label className="master"><span>звук</span><input aria-label="Общая громкость" type="range" min="0" max="100" value={volume} onChange={e=>setVolume(+e.target.value)}/></label>
  </footer>;
}
