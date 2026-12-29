import { clamp, STEPS } from './model.js';

// Each knot stores progress along the stroke, horizontal position inside the note,
// and pitch in semitones relative to the note in the Piano Roll.
export function traceWave(points, geo, low, high) {
  const measured = [];
  let distance = 0;
  let left = Infinity, right = -Infinity;
  for (const point of points) {
    const previous = measured.at(-1);
    if (previous) {
      const delta = Math.hypot(point.x - previous.x, point.y - previous.y);
      if (delta === 0) continue;
      distance += delta;
    }
    measured.push({...point, distance});
    left = Math.min(left, point.x);
    right = Math.max(right, point.x);
  }
  if (distance < 5) return null;
  const step = geo.step(left);
  const length = clamp(geo.step(right) - step + 1, 1, STEPS - step);
  const firstPitch = geo.continuousPitch(measured[0].y);
  const pitch = clamp(Math.round(firstPitch), low, high);
  const knots = [];
  let segment = 1;
  const count = Math.min(128, Math.max(2, Math.ceil(distance / 3) + 1));
  for (let i = 0; i < count; i++) {
    const phase = i / (count - 1);
    const along = phase * distance;
    while (segment < measured.length - 1 && measured[segment].distance < along) segment++;
    const a = measured[segment - 1], b = measured[segment];
    const blend = (along - a.distance) / (b.distance - a.distance);
    const x = a.x + blend * (b.x - a.x);
    const y = a.y + blend * (b.y - a.y);
    knots.push([phase, clamp((x - geo.edge(step)) / (length * geo.interval), 0, 1),
      geo.continuousPitch(y) - firstPitch]);
  }
  return {step, length, pitch, curve:knots};
}

export function distanceToLine(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = clamp(((x-a[0])*dx + (y-a[1])*dy) / (dx*dx + dy*dy || 1), 0, 1);
  return Math.hypot(x - a[0] - t*dx, y - a[1] - t*dy);
}
