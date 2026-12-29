import test from 'node:test';
import assert from 'node:assert/strict';
import {TABLE_SIZE, factoryCycle, paintSamples, harmonics} from '../src/timbre.js';
import {freshOffer, makeOffer, VOICES} from '../src/model.js';

test('a drawn period reconstructs its phase and amplitude apart from DC',()=>{
  const table=Array.from({length:TABLE_SIZE},(_,i)=>Math.sin(2*Math.PI*i/TABLE_SIZE)).map((s,i)=>0.3*s+0.25*Math.cos(4*Math.PI*i/TABLE_SIZE)+0.15);
  const {real,imag}=harmonics(table);
  assert.equal(real[0],0);
  assert.ok(Math.abs(imag[1]-.3)<1e-6);
  assert.ok(Math.abs(real[2]-.25)<1e-6);
  for(let i=0;i<table.length;i++){
    let sample=0;
    for(let k=1;k<real.length;k++){
      const phase=2*Math.PI*k*i/TABLE_SIZE;
      sample+=real[k]*Math.cos(phase)+imag[k]*Math.sin(phase);
    }
    assert.ok(Math.abs(sample-(table[i]-.15))<1e-6);
  }
});
test('backwards drawing interpolates skipped samples and wraps at the period boundary',()=>{
  const initial=Array(TABLE_SIZE).fill(0);
  const table=paintSamples(initial,{index:64,value:1},{index:60,value:-1});
  assert.deepEqual([table[0],table[63],table[62],table[61],table[60]],[1,.5,0,-.5,-1]);
  assert.equal(initial[0],0);
});
test('consuming or rotating the queue always leaves three distinct figures',()=>{
  let queue=[makeOffer(0),makeOffer(1),makeOffer(3)];
  for(let step=0;step<40;step++){
    const kept=queue.filter((_,i)=>i!==step%3);
    queue=[freshOffer(kept),...kept];
    assert.equal(new Set(queue.map(o=>o.voice)).size,3);
  }
});

test('factory tones have a stable fundamental and reuse the editor cycle at the same peak',()=>{
  for(const voice of VOICES){
    const cycle=factoryCycle(voice.partials);
    assert.ok(Math.abs(Math.max(...cycle.map(Math.abs))-.92)<1e-8);
    const {imag,real}=harmonics(cycle);
    assert.ok(imag[1]>.6);
    for(let i=1;i<imag.length;i++){
      assert.ok(Math.abs(imag[i]/imag[1]-(voice.partials[i-1]??0))<1e-6);
      assert.ok(Math.abs(real[i])<1e-6);
    }
  }
});
