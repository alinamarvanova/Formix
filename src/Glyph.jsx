import React from 'react';
import { VOICES } from './model.js';
import circle from './assets/kit/circle.svg?inline';
import square from './assets/kit/square.svg?inline';
import wave from './assets/kit/wave.svg?inline';
import star from './assets/kit/star.svg?inline';

const sources = [circle, square, wave, star];
const images = sources.map(src => {
  const img = new Image();
  img.src = src;
  return img;
});
export const glyphsReady = Promise.all(images.map(img => img.decode()));

export function paint(ctx, voice, x, y, size, path) {
  if (!path?.length) {
    const img = images[voice];
    if (img.complete && img.naturalWidth) ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 2, size / 2);
  ctx.strokeStyle = VOICES[voice].color;
  ctx.lineWidth = .16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  path.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
  ctx.stroke();
  ctx.restore();
}

export function Glyph({voice}) {
  return <img className="glyph" src={sources[voice]} alt="" draggable={false}/>;
}
