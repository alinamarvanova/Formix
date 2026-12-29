import { DEFAULT_EFFECTS, STEPS, VOICES, makeNote } from './model.js';
import {TABLE_SIZE} from './timbre.js';
import {EMPTY_AUTOMATION, validAutomation} from './automation.js';

export const SCENE_KEYS = ['A', 'S', 'D', 'F'];
const prefix = 'formix.scenes.v1.';
const between = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const integer = (value, min, max) => Number.isInteger(value) && between(value, min, max);

function validNote(n) {
  if (!n || !integer(n.voice, 0, 3) || !integer(n.pitch, 0, 127) ||
      !integer(n.step, 0, STEPS - 1) || !integer(n.length, 1, STEPS - n.step)) return false;
  if (n.path && !(Array.isArray(n.path) && n.path.every(p => Array.isArray(p) &&
      p.length === 2 && p.every(v => between(v, -1.001, 1.001))))) return false;
  return !n.curve || (n.voice === 2 && Array.isArray(n.curve) && between(n.curve.length, 2, 128) &&
    n.curve.every((p, i) => Array.isArray(p) && p.length === 3 &&
      Math.abs(p[0] - i / (n.curve.length - 1)) < .000001 && between(p[1], 0, 1) && between(p[2], -12.01, 12.01)));
}

function validScene(s) {
  return s?.version === 1 && integer(s.octave, 2, 6) &&
    (s.automation === undefined || validAutomation(s.automation)) &&
    (s.automationTarget === undefined || Object.hasOwn(DEFAULT_EFFECTS,s.automationTarget)) &&
    (s.effects === undefined || (s.effects && Object.keys(DEFAULT_EFFECTS).every(key => integer(s.effects[key], 0, 100)))) &&
    Array.isArray(s.notes) && s.notes.every(validNote) &&
    Array.isArray(s.settings) && s.settings.length === VOICES.length &&
    s.settings.every(v => v && between(v.volume, -60, 0) && between(v.pan, -100, 100) &&
      (v.timbre == null || (Array.isArray(v.timbre) && v.timbre.length===TABLE_SIZE && v.timbre.every(n=>between(n,-1,1)))) &&
      typeof v.mute === 'boolean' && Array.isArray(v.wet) && v.wet.length === 2 && v.wet.every(n => between(n, 0, 100)));
}

export function snapshot({notes, settings, octave, effects = DEFAULT_EFFECTS, automation = EMPTY_AUTOMATION, automationTarget = 'sub'}) {
  return {version:1, octave, effects:{...effects}, settings:structuredClone(settings),
    automation:structuredClone(automation), automationTarget,
    notes:notes.map(({id, ...note}) => structuredClone(note))};
}

export function recall(scene) {
  // IDs belong to the editing session. Newly placed notes must never collide
  // with IDs brought back from a saved scene.
  return {octave:scene.octave, effects:{...DEFAULT_EFFECTS, ...scene.effects}, settings:structuredClone(scene.settings),
    automation:structuredClone(scene.automation ?? EMPTY_AUTOMATION), automationTarget:scene.automationTarget ?? 'sub',
    notes:scene.notes.map(note => {
      const {id, voice, step, pitch, length, ...extra} = structuredClone(note);
      return makeNote(voice, step, pitch, length, extra);
    })};
}

export function readScene(slot) {
  try {
    const scene = JSON.parse(localStorage.getItem(prefix + SCENE_KEYS[slot]));
    return validScene(scene) ? scene : null;
  } catch { return null; }
}

export function writeScene(slot, scene) {
  localStorage.setItem(prefix + SCENE_KEYS[slot], JSON.stringify(scene));
}

export function sceneSlotForStorage(key) {
  return SCENE_KEYS.findIndex(name => prefix + name === key);
}
