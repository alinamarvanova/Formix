export const STEPS = 16;
export const DEFAULT_EFFECTS = Object.freeze({ sub: 0, pulse: 0, space: 0 });
export const VOICES = [
  {
    id:'circle', name:'кружок', title:'круг', color:'#57c4f5', fx:['фильтр','дилей'],
    volume:-12, pan:-12, wet:[18,7], partials:[1,.27,.11,.025],
    envelope:{attack:.012, decay:.15, sustain:.48, release:.095},
    brightness:{attackRatio:4.8, sustainRatio:2.4, decay:.13}
  },
  {
    id:'square', name:'квадрат', color:'#9747ff', fx:['автофильтр','насыщение'],
    volume:-13, pan:20, wet:[20,10], partials:[1,.12,.31,.035,.075],
    envelope:{attack:.008, decay:.145, sustain:.22, release:.08},
    brightness:{attackRatio:6.5, sustainRatio:2.1, decay:.12}
  },
  {
    id:'wave', name:'волна', color:'#e509a5', fx:['хорус','реверберация'],
    volume:-15, pan:-18, wet:[13,9], partials:[1,.14,.12,.035,.015],
    envelope:{attack:.026, decay:.24, sustain:.60, release:.12},
    brightness:{attackRatio:5.2, sustainRatio:3.3, decay:.20}
  },
  {
    id:'star', name:'звезда', color:'#ffd21a', fx:['вибрато','пинг-понг'],
    volume:-15, pan:15, wet:[7,11], partials:[1,.38,.07,.29,0,.055,0,.025],
    envelope:{attack:.009, decay:.27, sustain:.14, release:.16},
    brightness:{attackRatio:8, sustainRatio:2.6, decay:.16}
  }
];
export const pitchName = (midi) => ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][midi % 12] + (Math.floor(midi / 12) - 1);
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
let uid = 0;
export const makeNote = (voice, step, pitch, length = 1, extra = {}) => ({ id: ++uid, voice, step, pitch, length, ...extra });
export const createSettings = () => VOICES.map(({ volume, pan, wet }) => ({ volume, pan, wet: [...wet], mute: false }));
export function makeOffer(voice = Math.floor(Math.random() * 4), length = 1 + Math.floor(Math.random() * 4)) {
  return { id: ++uid, voice, length };
}

export function freshOffer(kept) {
  const available=VOICES.map((_,i)=>i).filter(i=>!kept.some(item=>item.voice===i));
  return makeOffer(available[Math.floor(Math.random()*available.length)]);
}
