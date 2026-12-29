import test from 'node:test';
import assert from 'node:assert/strict';
import {traceWave} from '../src/wave.js';
import {snapshot, recall, writeScene, readScene} from '../src/scenes.js';
import {DEFAULT_EFFECTS, makeNote, createSettings, clamp} from '../src/model.js';

const geo = {
  step: x => clamp(Math.floor(x / 10),0,15),
  edge: step => step * 10,
  interval: 10,
  continuousPitch: y => clamp(72 - y / 10,60,72),
};

test('a hill rises and falls in stroke order, including a right-to-left stroke',()=>{
  const wave = traceWave([{x:99,y:100},{x:59,y:30},{x:19,y:100}],geo,60,72);
  assert.deepEqual([wave.step,wave.length,wave.pitch],[1,9,62]);
  assert.ok(wave.curve[0][1] > wave.curve.at(-1)[1]);
  assert.equal(wave.curve[0][2],0);
  assert.equal(wave.curve.at(-1)[2],0);
  assert.ok(wave.curve[Math.floor(wave.curve.length/2)][2] > 6.7);
});

test('a vertical stroke fits one step and a tap produces no wave',()=>{
  const p={x:159,y:120};
  assert.equal(traceWave([p,p],geo,60,72),null);
  const wave=traceWave([p,p,{x:159,y:0}],geo,60,72);
  assert.equal(wave.length,1);
  assert.equal(wave.curve.at(-1)[2],12);
  assert.ok(wave.curve.every(k=>k[1]===wave.curve[0][1]));
});

test('a scene round-trips the contour and mix independently with fresh note IDs',()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
  const wave=traceWave([{x:2,y:100},{x:60,y:40}],geo,60,72);
  const state={notes:[makeNote(2,wave.step,wave.pitch,wave.length,{curve:wave.curve})],settings:createSettings(),octave:4};
  state.settings[2].timbre=Array.from({length:64},(_,i)=>Math.sin(i*Math.PI/32));
  const saved=snapshot(state);
  writeScene(0,saved);
  writeScene(1,{...saved,notes:[]});
  state.settings[2].wet[0]=0;
  const first=recall(readScene(0)), again=recall(readScene(0));
  assert.deepEqual(first.notes[0].curve,wave.curve);
  assert.deepEqual(first.settings[2].timbre,state.settings[2].timbre);
  assert.equal(first.settings[0].timbre,undefined);
  assert.notEqual(first.notes[0].id,again.notes[0].id);
  assert.notEqual(first.settings[2].wet[0],state.settings[2].wet[0]);
  assert.equal(readScene(1).notes.length,0);
  storage.setItem('formix.scenes.v1.D','{"version":1}');
  assert.equal(readScene(2),null);
});

test('scene effects round-trip independently and older scenes open with dry controls',()=>{
  const data=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>data.get(key)??null, setItem:(key,value)=>data.set(key,value)
  }});
  const state={notes:[], settings:createSettings(), octave:4, effects:{sub:27,pulse:56,space:34}};
  const saved=snapshot(state);
  state.effects.sub=0;
  writeScene(0,saved);
  assert.deepEqual(recall(readScene(0)).effects,{sub:27,pulse:56,space:34});
  const {effects,...legacy}=saved;
  writeScene(0,legacy);
  assert.deepEqual(recall(readScene(0)).effects,DEFAULT_EFFECTS);
  writeScene(0,{...legacy,effects:{...effects,pulse:101}});
  assert.equal(readScene(0),null);
});
