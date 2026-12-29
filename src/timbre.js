import {clamp} from './model.js';

export const TABLE_SIZE = 64;

export function factoryCycle(partials) {
  const samples=Array.from({length:TABLE_SIZE},(_,i)=>{
    const phase=2*Math.PI*i/TABLE_SIZE;
    return partials.reduce((value,weight,h)=>value+weight*Math.sin((h+1)*phase),0);
  });
  const peak=Math.max(...samples.map(Math.abs)) || 1;
  return samples.map(value=>value*.92/peak);
}

export function paintSamples(table, from, to) {
  const result=table.slice();
  const first=Math.min(from.index,to.index), last=Math.max(from.index,to.index);
  for(let i=first;i<=last;i++){
    const t=from.index===to.index ? 1 : (i-from.index)/(to.index-from.index);
    result[i%TABLE_SIZE]=clamp(from.value+(to.value-from.value)*t,-1,1);
  }
  return result;
}

// Web Audio accepts cosine and sine coefficients. Keep phase and omit DC.
export function harmonics(samples) {
  const count=samples.length, real=new Float32Array(count/2+1), imag=new Float32Array(count/2+1);
  for(let k=1;k<real.length;k++){
    let cosine=0, sine=0;
    for(let i=0;i<count;i++){
      const angle=2*Math.PI*k*i/count;
      cosine+=samples[i]*Math.cos(angle);
      sine+=samples[i]*Math.sin(angle);
    }
    const scale=(k===count/2?1:2)/count;
    real[k]=scale*cosine;
    imag[k]=k===count/2?0:scale*sine;
  }
  return {real,imag};
}
