import { DEFAULT_EFFECTS, STEPS } from './model.js';

export const EMPTY_AUTOMATION = Object.freeze({});
export const EFFECT_CONTROLS = [
  {id:'sub', label:'нижняя октава', color:'var(--blue)', help:'Подмешивает мягкую синусоиду на октаву ниже каждой ноты.'},
  {id:'pulse', label:'пульс', color:'var(--pink)', help:'Громкость плавно пульсирует восьмыми в темпе проекта.'},
  {id:'space', label:'пространство', color:'var(--yellow)', help:'Добавляет короткую комнатную реверберацию.'}
];

export function validAutomation(lanes) {
  return lanes != null && typeof lanes === 'object' && !Array.isArray(lanes) &&
    Object.entries(lanes).every(([key, lane]) => Object.hasOwn(DEFAULT_EFFECTS, key) &&
      typeof lane?.enabled === 'boolean' && Array.isArray(lane.values) && lane.values.length === STEPS &&
      lane.values.every(v => Number.isInteger(v) && v >= 0 && v <= 100));
}

export function paintSteps(values, from, to) {
  const result = values.slice();
  for (let i = Math.min(from.step, to.step); i <= Math.max(from.step, to.step); i++) {
    const t = from.step === to.step ? 1 : (i - from.step) / (to.step - from.step);
    result[i] = Math.round(from.value + (to.value - from.value) * t);
  }
  return result;
}
