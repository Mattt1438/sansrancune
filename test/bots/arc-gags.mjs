// Vitrine, pour les captures : touche trois fois Octave, puis joue en as et cherche les concertos.
import { joue } from './arc.mjs';
const j = joue({ sa: 0.4, sp: 0.01, le: 0.02, vise: 0.8, style: 1 });
export default (G, t, act, m) => { const g = G.g; if (g.o.k === 'pomme' && g.aie < 3) { if (!g.libre()) return; m.w ??= t + 0.5; if (t < m.w) return; m.w = null; const T = g.T, o = g.o; for (let a = -70; a < 20; a++) if (g.essai(o, a * Math.PI / 180, 0.8, T, g.w).r === 'octave') { const A = a * Math.PI / 180; act.down(200, 560); act.move(200 - Math.cos(A) * 99, 560 - Math.sin(A) * 99); act.up(0, 0); return; } } j(G, t, act, m); };
