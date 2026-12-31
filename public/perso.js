// Les personnages, partagés par tous les jeux. Centrés sur (0,0) : translate/rotate/scale avant d'appeler.
import { TAU, dark, light } from './core.js';
const INK = '#1b1035';
export const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
export const limb = (c, x0, y0, x1, y1, x2, y2, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke(); };

// Pépin : astronaute rondouillard, environ 40 px de haut. mood : ok | peur | ko | joie. flap : 0..1 (bras levés), t : secondes.
export function pepin(c, { mood = 'ok', flap = 0, t = 0, suit = '#ff7a1a' } = {}) {
  const wob = mood === 'peur' ? Math.sin(t * 26) * 3 : 0, up = -flap * 13;
  c.fillStyle = dark(suit, 0.35); c.beginPath(); c.roundRect(-15, -1, 9, 17, 4); c.fill();               // réservoir dorsal
  limb(c, -5, 13, -6, 18, -8 + wob * 0.4, 21, 7, dark(suit, 0.2)); limb(c, 5, 13, 6, 18, 8 - wob * 0.4, 21, 7, dark(suit, 0.2));
  limb(c, -9, 4, -15, 6 + up * 0.4, -18, 6 + up + wob, 6.5, suit); limb(c, 9, 4, 15, 6 + up * 0.4, 18, 6 + up - wob, 6.5, suit);
  dot(c, -18, 6 + up + wob, 4, '#ffffff'); dot(c, 18, 6 + up - wob, 4, '#ffffff');
  c.fillStyle = suit; c.beginPath(); c.roundRect(-10.5, -2, 21, 18, 8); c.fill();
  c.fillStyle = light(suit, 0.55); c.beginPath(); c.roundRect(-5, 5, 10, 5, 2.5); c.fill();
  dot(c, 0, -9, 14, '#ffffff'); dot(c, 1.4, -8.2, 10.6, INK);                                            // casque, visière
  const e = '#ffffff';
  if (mood === 'ko') { c.strokeStyle = e; c.lineWidth = 2; for (const x of [-3, 6]) { c.beginPath(); c.moveTo(x - 2.3, -11.3); c.lineTo(x + 2.3, -6.7); c.moveTo(x + 2.3, -11.3); c.lineTo(x - 2.3, -6.7); c.stroke(); } }
  else if (mood === 'joie') { c.strokeStyle = e; c.lineWidth = 2.2; for (const x of [-3, 6]) { c.beginPath(); c.arc(x, -7.5, 2.6, Math.PI, TAU); c.stroke(); } }
  else if (mood === 'peur') { dot(c, -3, -9, 3.6, e); dot(c, 6, -9, 3.6, e); dot(c, -3, -9, 1.3, INK); dot(c, 6, -9, 1.3, INK); }
  else { c.fillStyle = e; for (const x of [-3, 6]) { c.beginPath(); c.ellipse(x, -9, 2, Math.sin(t * 1.3) > 0.985 ? 0.4 : 3.1, 0, 0, TAU); c.fill(); } }
  c.strokeStyle = '#cfd6ee'; c.lineWidth = 2; c.beginPath(); c.arc(0, -9, 13, 0.35, 1.9); c.stroke();
}

// Octave : pieuvre grognonne, environ 110 px de large. mood : grogne | content | effort. arms(i) facultatif : point d'arrivée de chacun des 6 bras.
export function octave(c, { mood = 'grogne', t = 0, col = '#ff5d73', arms = null, look = 0 } = {}) {
  const b = Math.sin(t * 2.4) * 1.5;
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1, k = i % 3, x0 = s * (10 + k * 11), p = arms?.(i) || [s * (26 + k * 17), 46 - k * 5 + Math.sin(t * 2.4 + i) * 2];
    limb(c, x0, 18, (x0 + p[0]) / 2 + s * 6, 48, p[0], p[1], 13 - k, k === 1 ? dark(col, 0.24) : dark(col, 0.12)); dot(c, p[0], p[1], 6.5 - k * 0.5, light(col, 0.3));
  }
  c.save(); c.translate(0, b);
  c.fillStyle = dark(col, 0.16); c.beginPath(); c.ellipse(0, -10, 41, 40, 0, 0, TAU); c.fill();
  c.save(); c.clip(); c.fillStyle = col; c.beginPath(); c.ellipse(-6, -16, 39, 38, 0, 0, TAU); c.fill();
  dot(c, -22, -32, 7, light(col, 0.4)); dot(c, -10, -40, 3.4, light(col, 0.4)); c.restore();
  for (const x of [-13, 13]) {
    dot(c, x, -9, 11, '#ffffff'); dot(c, x + look * 4, -7 + (mood === 'effort' ? 1 : 0), 4.8, INK); dot(c, x + look * 4 - 1.6, -9, 1.6, '#ffffff');
    if (mood !== 'content') { const s = Math.sign(x); c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - s * 9, -14); c.lineTo(x + s * 9, -22); c.stroke(); }
  }
  c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath();
  if (mood === 'content') { c.fillStyle = INK; c.arc(0, 7, 9, 0, Math.PI); c.closePath(); c.fill(); }
  else if (mood === 'effort') { c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-10, 7, 20, 9, 3); c.fill(); c.stroke(); c.beginPath(); c.lineWidth = 2.4; c.moveTo(0, 7); c.lineTo(0, 16); c.stroke(); }
  else { c.arc(0, 17, 8, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  c.restore();
}
