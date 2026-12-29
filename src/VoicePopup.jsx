import React, {useLayoutEffect, useRef} from 'react';
import { VOICES } from './model.js';
import {TimbreEditor} from './TimbreEditor.jsx';

function Slider({name, value, min = 0, max = 100, unit = '%', change}) {
  return <label className="voice-slider">
    <span>{name}</span>
    <input type="range" min={min} max={max} value={value}
      aria-label={name} aria-valuetext={value + unit} title={value + unit}
      onChange={event => change(Number(event.target.value))}/>
  </label>;
}

export function VoicePopup({index, settings, anchor, close, change, listen}) {
  const ref = useRef(null);
  const voice = VOICES[index];
  useLayoutEffect(() => {
    const popup = ref.current;
    const before = document.activeElement;
    function place() {
      const button = anchor.getBoundingClientRect();
      const bounds = popup.getBoundingClientRect();
      const edge = 8;
      const maxX = window.innerWidth - bounds.width - edge;
      const maxY = window.innerHeight - bounds.height - edge;
      const x = Math.max(edge, Math.min(button.right - bounds.width, maxX));
      const above = button.top - bounds.height - edge;
      const y = above >= edge ? above : Math.max(edge, Math.min(button.bottom + edge, maxY));
      popup.style.left = x + 'px';
      popup.style.top = y + 'px';
    }
    function outside(e) {
      if (!popup.contains(e.target) && !e.target.closest('.settings-button')) close(false);
    }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(true); }
    }
    place();
    popup.focus({preventScroll:true});
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', key);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      if (popup.contains(document.activeElement) && before instanceof HTMLElement) before.focus({preventScroll:true});
    };
  }, [anchor, close]);
  return <section ref={ref} id="voice-popup" role="dialog" aria-labelledby="voice-heading" tabIndex={-1}
    className="voice-popup" style={{'--voice-color':voice.color}}>
    <h3 id="voice-heading">{voice.title ?? voice.name}</h3>
    <div className="popup-controls">
      <TimbreEditor voice={voice} timbre={settings.timbre} change={change} listen={listen}/>
      <Slider name="громкость" min={-60} max={0} value={settings.volume} unit=" дБ" change={value => change({volume:value, mute:value === -60})}/>
      <Slider name="панорама" min={-100} max={100} value={settings.pan} change={value => change({pan:value})}/>
      {voice.fx.map((name, i) => <Slider key={name} name={name} value={settings.wet[i]}
        change={value => change({wet:settings.wet.map((previous, j) => i === j ? value : previous)})}/>)}
    </div>
  </section>;
}
