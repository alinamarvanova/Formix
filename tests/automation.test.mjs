import test from 'node:test';
import assert from 'node:assert/strict';
import {paintSteps, validAutomation} from '../src/automation.js';
import {createSettings, STEPS} from '../src/model.js';
import {snapshot, recall} from '../src/scenes.js';

test('a fast stroke fills all intermediate steps in either direction', () => {
  const base=Array(STEPS).fill(22), a={step:2,value:10}, b={step:6,value:90};
  const result=paintSteps(base,a,b);
  assert.deepEqual(result.slice(1,8),[22,10,30,50,70,90,22]);
  assert.deepEqual(paintSteps(base,b,a),result);
  assert.equal(paintSteps(result,a,{step:2,value:0})[2],0);
  assert.equal(base[2],22);
});

test('scenes independently restore the curves, bypass states and selected dial', () => {
  const values=Array.from({length:STEPS},(_,i)=>i*6);
  const automation={sub:{enabled:true,values},space:{enabled:false,values:values.toReversed()}};
  const scene=snapshot({notes:[],settings:createSettings(),octave:4,automation,automationTarget:'space'});
  const restored=recall(scene);
  assert.deepEqual(restored.automation,automation);
  assert.equal(restored.automationTarget,'space');
  restored.automation.sub.values[0]=100;
  automation.space.values[0]=0;
  assert.equal(scene.automation.sub.values[0],0);
  assert.equal(scene.automation.space.values[0],90);
  const {automation:lanes,automationTarget,...oldScene}=scene;
  assert.deepEqual(recall(oldScene).automation,{});
  assert.equal(recall(oldScene).automationTarget,'sub');
  assert.ok(validAutomation(lanes));
  assert.equal(validAutomation({sub:{enabled:true,values:values.slice(1)}}),false);
  assert.equal(validAutomation({sub:{enabled:true,values:[101,...values.slice(1)]}}),false);
});
