import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {DEFAULT_EFFECTS, VOICES, STEPS, clamp, createSettings, makeNote, makeOffer, freshOffer} from './model.js';
import {createAudio} from './sound.js';
import {Glyph} from './Glyph.jsx';
import {CanvasBoard} from './CanvasBoard.jsx';
import {PianoRoll} from './PianoRoll.jsx';
import {VoicePopup} from './VoicePopup.jsx';
import {Transport} from './Transport.jsx';
import {Scenes} from './Scenes.jsx';
import {Spectrum} from './Spectrum.jsx';
import {EffectsPanel} from './EffectsPanel.jsx';
import {AutomationLane} from './AutomationLane.jsx';
import {EMPTY_AUTOMATION} from './automation.js';
import {SCENE_KEYS, readScene, writeScene, recall, snapshot, sceneSlotForStorage} from './scenes.js';
import settingsIcon from './assets/kit/button.svg?inline';
import gripIcon from './assets/kit/grip.png?inline';

const paletteOrder = [3, 1, 0, 2];
const dragFormat = 'application/x-formix';

export function App() {
  const [notes, setNotes] = useState([]);
  const shapeCounts = useMemo(() => {
    const counts = VOICES.map(() => 0);
    for (const note of notes) counts[note.voice]++;
    return counts;
  }, [notes]);
  const [voice, setVoice] = useState(0);
  const [picked, setPicked] = useState(false);
  const [selected, setSelected] = useState(null);
  const [settings, setSettings] = useState(createSettings);
  const [effects, setEffects] = useState(DEFAULT_EFFECTS);
  const [automation, setAutomation] = useState(EMPTY_AUTOMATION);
  const [automationTarget, setAutomationTarget] = useState('sub');
  const [stepEffects, setStepEffects] = useState({});
  const [bpm, setBpm] = useState(104);
  const [volume, setVolume] = useState(68);
  const [octave, setOctave] = useState(4);
  const [playing, setPlaying] = useState(false);
  const [pending, setPending] = useState(false);
  const [step, setStep] = useState(-1);
  const [queue, setQueue] = useState(()=>[makeOffer(3,2), makeOffer(0,2), makeOffer(1,2)]);
  const [armed, setArmed] = useState(null);
  const [popup, setPopup] = useState(null);
  const [error, setError] = useState('');
  const [slots, setSlots] = useState(()=>SCENE_KEYS.map((_,i)=>readScene(i)));
  const [activeScene, setActiveScene] = useState(null);
  const [queuedScene, setQueuedScene] = useState(null);
  const [sceneRevision, setSceneRevision] = useState(0);
  const [transitionBars, setTransitionBars] = useState(1);
  const [progress,setProgress] = useState(null);
  const [feedback, setFeedback] = useState('');
  const queued = useRef(null);
  const feedbackTimer = useRef(null);
  const history = useRef({back:[], forward:[]});
  const audio = useRef(null);
  const live = useRef(null);
  const started = useRef(false);
  const bars = useRef(0);
  const popupAnchor = useRef(null);
  live.current = {notes, settings, effects, automation, automationTarget, bpm, volume, armed, octave};

  function report(message) {
    clearTimeout(feedbackTimer.current);
    setFeedback(message);
    feedbackTimer.current=setTimeout(()=>setFeedback(''),2600);
  }
  useEffect(()=>{
    function refresh(e) {
      if(e.key===null){setSlots(SCENE_KEYS.map((_,i)=>readScene(i)));return;}
      const index=sceneSlotForStorage(e.key);
      if(index>=0)setSlots(bank=>bank.map((s,i)=>i===index?readScene(i):s));
    }
    window.addEventListener('storage',refresh);
    return ()=>{window.removeEventListener('storage',refresh);clearTimeout(feedbackTimer.current);};
  },[]);
  function saveScene(slot) {
    const saved=snapshot(live.current);
    setSlots(bank=>bank.map((s,i)=>i===slot?saved:s));
    setActiveScene(slot);
    try {
      writeScene(slot,saved);
      report('Сцена '+SCENE_KEYS[slot]+' сохранена');
    } catch { report('Сцена доступна до закрытия вкладки'); }
  }
  function applyScene({slot, scene}) {
    const restored=recall(scene);
    Object.assign(live.current,restored,{armed:null});
    setNotes(restored.notes);setSettings(restored.settings);setOctave(restored.octave);
    setEffects(restored.effects);
    setAutomation(restored.automation);setAutomationTarget(restored.automationTarget);
    setArmed(null);setSelected(null);setPopup(null);
    history.current={back:[],forward:[]};
    setActiveScene(slot);setSceneRevision(r=>r+1);
  }
  function selectScene(slot) {
    const scene=slots[slot];
    if(!scene){report('Сцена '+SCENE_KEYS[slot]+' пуста');return;}
    const request={slot,scene,transitionBars};
    if(started.current){queued.current=request;setQueuedScene(slot);}
    else applyScene(request);
  }
  function switchSceneAtBar() {
    const request=queued.current;
    if(!request)return null;
    queued.current=null;setQueuedScene(null);
    applyScene(request);
    return request.transitionBars;
  }
  const readSpectrum=useCallback((index,data)=>audio.current?.readSpectrum(index,data) ?? false,[]);

  function engine() {
    if (!audio.current) audio.current = createAudio(()=>live.current, (next,transitionProgress,levels) => {
      setStep(next);setProgress(transitionProgress);setStepEffects(levels);
      if (next !== 0) return;
      const bar = bars.current++;
      if (bar > 0 && bar % 2 === 0 && !live.current.armed) {
        setQueue(current => {
          const kept=current.slice(0,2);
          return [freshOffer(kept),...kept];
        });
      }
    },switchSceneAtBar);
    return audio.current;
  }
  useEffect(()=>()=>{audio.current?.dispose();audio.current=null;},[]);
  useEffect(()=>{audio.current?.sync();},[settings, effects, automation, volume, bpm]);

  function changeLane(key, lane) {
    const next={...live.current.automation};
    if(lane)next[key]=lane;
    else delete next[key];
    live.current.automation=next;
    setAutomation(next);
  }
  function turnDial(key,value) {
    const lane=live.current.automation[key];
    if(lane?.enabled)changeLane(key,{...lane,enabled:false});
    const next={...live.current.effects,[key]:value};
    live.current.effects=next;
    setEffects(next);
  }

  function audition(note, force = false) {
    if (!started.current || force) engine().audition(note,force).catch(()=>setError('Не удалось включить звук. Попробуйте ещё раз.'));
  }
  async function togglePlay() {
    if (started.current) {
      started.current=false; audio.current?.stop();queued.current=null;setQueuedScene(null);
      setPlaying(false);setPending(false);setStep(-1);setProgress(null);
      return;
    }
    started.current=true;setPending(true);setError('');bars.current=0;
    try { if (await engine().start()) setPlaying(true); }
    catch { started.current=false;setError('Не удалось включить звук. Нажмите «играть» ещё раз.'); }
    finally { setPending(false); }
  }
  function commit(next) {
    const h=history.current;
    h.back=[...h.back.slice(-59), live.current.notes];
    h.forward=[];
    live.current.notes=next;setNotes(next);
  }
  function undo(redo=false) {
    const h=history.current;
    const from=redo?h.forward:h.back, to=redo?h.back:h.forward;
    if (!from.length) return;
    to.push(live.current.notes);
    const next=from.pop();
    live.current.notes=next;setNotes(next);setSelected(null);
  }
  function pickVoice(i) {
    setVoice(i);setPicked(true);setSelected(null);setArmed(null);
  }
  function selectNote(note) {
    setSelected(note?.id ?? null);
    if (note) { setVoice(note.voice);setPicked(true); }
  }
  function arm(o) {
    if (armed?.id===o.id) { setArmed(null); return; }
    pickVoice(o.voice);setArmed(o);
  }
  function consume(offer) {
    setQueue(q=>{
      const kept=q.filter(item=>item.id!==offer.id);
      return kept.length===q.length ? q : [...kept,freshOffer(kept)];
    });
    setArmed(null);
  }
  function drag(e, record) {
    e.dataTransfer.setData(dragFormat, JSON.stringify(record));
    e.dataTransfer.effectAllowed='copy';
  }
  function drop(raw,s,p) {
    let source;
    try { source=JSON.parse(raw); } catch { return; }
    if (!Number.isInteger(source?.voice) || !VOICES[source.voice]) return;
    const o=queue.find(item=>item.id===source.id);
    if(VOICES[source.voice].id==='wave'){
      pickVoice(source.voice);setArmed(o ?? null);
      return;
    }
    const n=makeNote(source.voice,s,p,clamp(o?.length ?? source.length ?? 2,1,STEPS-s));
    commit([...live.current.notes,n]);selectNote(n);audition(n);
    if (o) consume(o); else setArmed(null);
  }
  function openSettings(i, button) {
    pickVoice(i);
    if (popup?.index===i) { setPopup(null);return; }
    popupAnchor.current=button;
    setPopup({index:i, anchor:button});
  }
  const closePopup = useCallback((restoreFocus=false)=>{
    setPopup(null);
    if (restoreFocus) popupAnchor.current?.focus({preventScroll:true});
  },[]);
  function changeSettings(update) {
    const next=live.current.settings.map((state,i)=>i===popup.index ? {...state,...update} : state);
    live.current.settings=next;setSettings(next);
  }
  useEffect(()=>{
    function key(e) {
      if(e.isComposing)return;
      const editingText=e.target.closest?.('select,textarea,[contenteditable=true],input:not([type=range])');
      if(!editingText && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const index=SCENE_KEYS.indexOf(e.code.replace(/^Key/,''));
        if(index!==-1){
          e.preventDefault();
          if(!e.repeat){if(e.shiftKey)saveScene(index);else selectScene(index);}
          return;
        }
      }
      if(e.target.closest?.('select, input, textarea, [contenteditable=true]'))return;
      if(e.code==='Space' && (!e.target.closest?.('button') || e.target.closest('.play'))) {
        e.preventDefault();if(!e.repeat)togglePlay();return;
      }
      if(popup)return;
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z') {e.preventDefault();undo(e.shiftKey);return;}
      if(e.metaKey||e.ctrlKey||e.altKey)return;
      if(/^[1-4]$/.test(e.key)){pickVoice(paletteOrder[Number(e.key)-1]);return;}
      if((e.key==='Backspace'||e.key==='Delete')&&selected!=null) {
        e.preventDefault();commit(notes.filter(n=>n.id!==selected));setSelected(null);
      }
      if(e.key==='Escape'){setArmed(null);setSelected(null);}
    }
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  });
  const tool=VOICES[armed?.voice ?? voice].id==='wave'?'free':'stamp';
  const dialValues={...effects};
  if(playing && step>=0){
    for(const key of Object.keys(automation)){
      if(automation[key].enabled && stepEffects[key]!==undefined)dialValues[key]=stepEffects[key];
    }
  }

  return <div className="studio">
    <main className="workspace" aria-label="FORMIX — геометрический синтезатор">
      <section className="panel canvas-panel" aria-label="Холст">
        <header className="section-head"><h2>холст</h2>
          <div className="shape-tools" role="group" aria-label="Форма для рисования">
            {VOICES.map((v,i)=><button key={v.id} aria-label={'Рисовать: '+v.name} aria-pressed={voice===i}
              title={i===2?'Волна — рисовать от руки':v.name} onClick={()=>pickVoice(i)}><Glyph voice={i}/></button>)}
          </div>
        </header>
        <div className="board-frame"><CanvasBoard key={sceneRevision} {...{notes,tool,voice,selected,step,octave}} offer={armed}
          onSelect={selectNote} onCommit={commit} onAudition={audition} onConsume={consume} onDropOffer={drop}/></div>
      </section>
      <section className="panel stream" aria-label="Случайные фигуры">
        <header className="section-head"><h2>фигуры</h2></header>
        <div className="offers">{queue.map(o=><button key={o.id} className={'offer card '+(armed?.id===o.id?'picked':'')}
          draggable onDragStart={e=>drag(e,o)} onClick={()=>arm(o)} aria-pressed={armed?.id===o.id}
          aria-label={'Взять фигуру '+VOICES[o.voice].name+'. На холсте '+shapeCounts[o.voice]+' из 100'} title={VOICES[o.voice].id==='wave'?'Выберите волну и нарисуйте её на холсте':'Перетащите на холст или нажмите и выберите место'}>
          <Glyph voice={o.voice}/><span className="offer-name">{VOICES[o.voice].name}<small>{shapeCounts[o.voice]}/100</small></span><img className="grip" src={gripIcon} alt="" draggable={false}/>
        </button>)}</div>
      </section>
      <section className="panel palette">
        <header className="section-head"><h2>голоса</h2><span className="palette-hint">выберите фигуру для рисования</span></header>
        <div className="voice-list">{paletteOrder.map(i=>{
          const v=VOICES[i];
          return <div className={'voice-card card '+(picked&&voice===i?'picked':'')} key={v.id}>
            <button className="voice-choice" aria-label={'Выбрать голос '+v.name} aria-pressed={picked&&voice===i} draggable onDragStart={e=>drag(e,{voice:i})} onClick={()=>pickVoice(i)}>
              <Glyph voice={i}/><span className="voice-caption"><span>{v.name}</span><Spectrum index={i} voice={v} read={readSpectrum}/></span>
            </button>
            <button className="settings-button" aria-label={'Настройки: '+v.name} title={'Настройки: '+v.name}
              aria-haspopup="dialog" aria-expanded={popup?.index===i} onClick={e=>openSettings(i,e.currentTarget)}>
              <img src={settingsIcon} alt="" draggable={false}/>
            </button>
          </div>;
        })}</div>
      </section>
      <section className="panel piano-panel">
        <header className="section-head"><h2>пианино</h2>
          <Scenes transitionBars={transitionBars} setTransitionBars={setTransitionBars} progress={progress} slots={slots} active={activeScene} queued={queuedScene} feedback={feedback} save={saveScene} select={selectScene}/>
        </header>
        <div className="piano-paper">
          <div className="roll-bar">
            <span className="meter-sign">4/4</span><span className="division">1/16</span>
            <div className="octaves"><button aria-label="Октавой ниже" disabled={octave===2} onClick={()=>setOctave(v=>v-1)}>−</button>
              <span>C{octave} – C{octave+1}</span><button aria-label="Октавой выше" disabled={octave===6} onClick={()=>setOctave(v=>v+1)}>+</button></div>
          </div>
          <PianoRoll key={sceneRevision} {...{notes,voice,octave,selected,step,tool}} onCommit={commit} onSelect={selectNote} onAudition={audition}/>
          <AutomationLane target={automationTarget} select={setAutomationTarget}
            lane={automation[automationTarget]} base={effects[automationTarget]} step={step} revision={sceneRevision}
            change={lane=>changeLane(automationTarget,lane)}/>
        </div>
      </section>
      <EffectsPanel values={dialValues} change={turnDial} target={automationTarget} select={setAutomationTarget}/>
    </main>
    <Transport {...{bpm,setBpm,step,playing,pending,togglePlay,volume,setVolume}}/>
    {popup && <VoicePopup key={popup.index} index={popup.index} settings={settings[popup.index]} anchor={popup.anchor} close={closePopup} change={changeSettings} listen={force=>audition({voice:popup.index,pitch:60},force)}/>}
    {error && <div className="error" role="alert">{error}</div>}
  </div>;
}
