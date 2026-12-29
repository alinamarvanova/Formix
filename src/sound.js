import * as Tone from 'tone';
import { DEFAULT_EFFECTS, STEPS, VOICES } from './model.js';
import { factoryCycle, harmonics } from './timbre.js';
import { EMPTY_AUTOMATION } from './automation.js';

class SoftSaturation extends Tone.ToneAudioNode {
  constructor() {
    super();
    this.input = new Tone.Gain();
    this.output = new Tone.CrossFade(0);
    this.wet = this.output.fade;
    this.shaper = new Tone.WaveShaper(x => Math.tanh(1.3 * x) / Math.tanh(1.3), 1025);
    this.shaper.oversample = '2x';
    this.input.connect(this.output.a);
    this.input.chain(this.shaper, this.output.b);
  }
  dispose() {
    super.dispose();
    this.shaper.dispose();
    return this;
  }
}

function effects(index) {
  switch(index){
    case 0: return [
      new Tone.AutoFilter({frequency:.65,baseFrequency:490,octaves:1,filter:{type:'lowpass',Q:.55}}).start(),
      new Tone.FeedbackDelay('16n',.10)
    ];
    case 1: return [
      new Tone.AutoFilter({frequency:.9,baseFrequency:820,octaves:.9,filter:{type:'lowpass',Q:.60}}).start(),
      new SoftSaturation()
    ];
    case 2: return [new Tone.Chorus(.82,3.1,.12).start(),new Tone.JCReverb(.16)];
    default: return [new Tone.Vibrato({frequency:4.4,depth:.07,maxDelay:.0025}),new Tone.PingPongDelay('16n',.13)];
  }
}

export function createAudio(read, showStep, switchSceneAtBar) {
  let master, limiter, tracks, repeat, playing = false, disposed = false, generation = 0;
  let subLevel, pulse, room, effectParams, appliedEffects, appliedAutomation;
  let preparation;
  const transport = Tone.getTransport();
  const context = Tone.getContext();
  let appliedSettings, appliedVolume, appliedBpm, morph;

  function mixValues(state) {
    return [state.mute ? -90 : state.volume, state.pan/100, ...state.wet.map(n=>n/100)];
  }
  function periodicWave(samples) {
    const {real,imag}=harmonics(samples);
    return context.createPeriodicWave(real,imag,{disableNormalization:true});
  }
  function sync(time = Tone.now(), sceneBars = null) {
    if (!tracks) return;
    const {settings, volume, bpm, effects = DEFAULT_EFFECTS, automation = EMPTY_AUTOMATION} = read();
    if(appliedBpm !== bpm){
      transport.bpm.value = bpm;
      pulse.frequency.rampTo(bpm / 30, 0.025, time);
    }
    if(appliedVolume !== volume)master.volume.rampTo(volume === 0 ? -90 : 20 * Math.log10(volume / 100), 0.035, time);
    appliedVolume=volume;appliedBpm=bpm;
    if(appliedSettings === settings && appliedEffects === effects && appliedAutomation === automation && sceneBars===null)return;
    if(sceneBars!==null)morph=sceneBars>0 ? {total:sceneBars*STEPS,done:0,lanes:new Map()} : null;
    function setLane(param, value, before, key) {
      if(sceneBars===null && value===before)return;
      if(sceneBars>0){
        morph.lanes.set(param,{from:param.getValueAtTime(time),to:value,key});
      } else {
        morph?.lanes.delete(param);
        param.rampTo(value,0.025,time);
      }
    }
    for (const {key, param, maximum} of effectParams) {
      if (playing && automation[key]?.enabled && !(sceneBars>0)) {
        if (automation[key] !== appliedAutomation?.[key]) morph?.lanes.delete(param);
        continue;
      }
      const wasEnabled = playing && appliedAutomation?.[key]?.enabled;
      const before = !wasEnabled && appliedEffects ? appliedEffects[key]*maximum/100 : undefined;
      setLane(param, effects[key]*maximum/100, before, key);
    }
    appliedEffects = effects;
    appliedAutomation = automation;
    tracks.forEach((track,i)=>{
      const state=settings[i], previous=appliedSettings?.[i];
      if(state.timbre!==previous?.timbre){
        track.wave=state.timbre ? periodicWave(state.timbre) : track.factoryWave;
        for(const osc of track.notes.keys())osc.setPeriodicWave(track.wave);
      }
      const values=mixValues(state), before=previous && mixValues(previous);
      track.params.forEach((param,j)=>setLane(param,values[j],before?.[j]));
    });
    appliedSettings=settings;
  }
  function scheduleMix(step, time, bpm, automation) {
    if (morph && morph.done === morph.total) morph = null;
    const duration = 60/bpm/4;
    const start = morph ? morph.done/morph.total : null;
    const end = morph ? ++morph.done/morph.total : 1;
    if (morph) {
      for (const [param, lane] of morph.lanes) {
        if (lane.key && automation[lane.key]?.enabled) continue;
        param.rampTo(lane.from+(lane.to-lane.from)*end,duration,time);
      }
    }
    const levels = {};
    for (const {key, param, maximum} of effectParams) {
      const lane = automation[key];
      if (!lane?.enabled) continue;
      const fade = morph?.lanes.get(param);
      const target = (index, fraction) => {
        const value = maximum*lane.values[index]/100;
        return fade ? fade.from+(value-fade.from)*fraction : value;
      };
      const first = target(step, start);
      const next = target((step+1)%STEPS, end);
      // Enter a newly drawn or recalled segment without a discontinuity.
      param.cancelAndHoldAtTime(time);
      param.linearRampToValueAtTime(first, time+.006);
      param.linearRampToValueAtTime(next, time+duration);
      levels[key] = Math.round(first*100/maximum);
    }
    return {start, levels};
  }

  async function prepare() {
    await Tone.start();
    if (disposed || tracks) return;
    master = new Tone.Volume(-3);
    limiter = new Tone.Limiter(-3).toDestination();
    subLevel = new Tone.Signal(0);
    pulse = new Tone.Tremolo({frequency:read().bpm / 30, depth:.82, spread:0, wet:0}).start();
    room = new Tone.JCReverb({roomSize:.28, wet:0});
    effectParams = [
      {key:'sub', param:subLevel, maximum:.46},
      {key:'pulse', param:pulse.wet, maximum:1},
      {key:'space', param:room.wet, maximum:.38}
    ];
    pulse.chain(room, master, limiter);
    tracks = VOICES.map((voice, i) => {
      const fx = effects(i);
      const strip = new Tone.Channel();
      const analyser=context.createAnalyser();
      analyser.fftSize=1024;
      analyser.minDecibels=-85;analyser.maxDecibels=-22;
      analyser.smoothingTimeConstant=.72;
      fx[0].chain(fx[1],strip,analyser);
      Tone.connect(analyser,pulse);
      const factoryWave=periodicWave(factoryCycle(voice.partials));
      return {voice,fx,strip,analyser,factoryWave,wave:factoryWave,notes:new Map(),
        params:[strip.volume,strip.pan,...fx.map(effect=>effect.wet)]};
    });
    sync();
    repeat = transport.scheduleRepeat(time => {
      if (!playing) return;
      const step = Math.round(transport.getTicksAtTime(time) / (transport.PPQ / 4)) % STEPS;
      if(step===0){
        const sceneBars=switchSceneAtBar();
        if(sceneBars!==null)sync(time,sceneBars);
      }
      const { notes, bpm, settings, automation=EMPTY_AUTOMATION } = read();
      const {start:progress, levels}=scheduleMix(step,time,bpm,automation);
      notes.forEach(note => {
        if (note.step === step && (!settings[note.voice].mute || (morph && tracks[note.voice].strip.volume.getValueAtTime(time)>-60))) {
          playNote(note, time, note.length * 60 / bpm / 4 * 0.94);
        }
      });
      const token = generation;
      context.draw.schedule(() => { if (playing && generation === token) showStep(step,progress,levels); }, time);
    }, '16n', 0);
  }

  function ready() {
    if (!preparation) preparation = prepare().catch(error => { preparation = null; throw error; });
    return preparation;
  }
  function playNote(note, time, duration) {
    const base=Tone.Frequency(note.pitch, 'midi').toFrequency();
    const track=tracks[note.voice];
    if(track.notes.size>=32)return;
    const osc=context.createOscillator();
    osc.setPeriodicWave(track.wave);
    const sub=context.createOscillator();
    sub.type='sine';
    sub.detune.value=-1200;
    const subGain=context.createGain();
    subLevel.connect(subGain.gain);
    const {envelope,brightness}=track.voice;
    const {release}=envelope;
    const env=new Tone.AmplitudeEnvelope({context,...envelope}).connect(track.fx[0]);
    const filter=context.createBiquadFilter();
    filter.type='lowpass';filter.Q.value=.63;
    // Keep the initial ping, then let its upper harmonics decay ahead of the body.
    const cutoff=(ratio)=>Math.max(500,Math.min(5400,base*ratio));
    filter.frequency.setValueAtTime(cutoff(brightness.attackRatio),time);
    filter.frequency.exponentialRampToValueAtTime(cutoff(brightness.sustainRatio),time+brightness.decay);
    osc.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    Tone.connect(filter,env);
    const end=time+duration+release+.005;
    function releaseNodes(){
      subLevel.disconnect(subGain.gain);
      osc.disconnect();sub.disconnect();subGain.disconnect();
      filter.disconnect();env.dispose();
    }
    track.notes.set(osc,{env,sub,releaseNodes,start:time,end,release});
    osc.onended=()=>{
      if(track.notes.delete(osc))releaseNodes();
    };
    env.triggerAttackRelease(duration,time,.72);
    for(const source of [osc,sub]){
      source.frequency.setValueAtTime(base,time);
      source.start(time);
      source.stop(end);
    }
  }
  async function start() {
    const token = ++generation;
    await ready();
    if (disposed || token !== generation) return false;
    playing = true;
    sync();
    transport.start('+0.05', 0);
    return true;
  }
  function stop() {
    playing = false;
    generation++;
    if (tracks) {
      transport.stop();
      transport.position = 0;
      const now=Tone.immediate();
      for(const track of tracks)for(const [osc,note] of track.notes){
        if(now>=note.start)note.env.triggerRelease(now);
        const end=now<note.start ? now : Math.min(note.end,now+note.release+.005);
        osc.stop(end);note.sub.stop(end);
      }
      sync(now,0);
    }
  }
  async function audition(note, duringPlayback = false) {
    await ready();
    if(!disposed)sync();
    if (!disposed && (!playing || duringPlayback) && !read().settings[note.voice].mute) {
      playNote(note,Tone.now(),0.16);
    }
  }
  function dispose() {
    disposed = true;
    stop();
    if (repeat !== undefined) transport.clear(repeat);
    tracks?.forEach(({notes,fx,strip,analyser})=>{
      for(const [osc,note] of notes){osc.onended=null;note.releaseNodes();}
      notes.clear();analyser.disconnect();[...fx,strip].forEach(node=>node.dispose());
    });
    master?.dispose();
    limiter?.dispose();
    subLevel?.dispose();
    pulse?.dispose();
    room?.dispose();
  }
  function readSpectrum(index,data){
    if(!tracks || disposed)return false;
    tracks[index].analyser.getByteFrequencyData(data);
    return true;
  }
  return { sync, start, stop, audition, dispose, readSpectrum };
}
