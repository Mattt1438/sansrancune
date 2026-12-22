// Bon joueur : lit le vent (à peu près), cherche le tir le plus tolérant, puis le joue avec une main qui tremble un peu.
// mem.o règle la main : sa (degrés), sp (puissance), lit (part du vent comprise), le (erreur de lecture), vise (s de réflexion), su (chance de penser au vent et à la chute),
// plein (toujours à fond), fixe (toujours la même force), style (cherche les coups spéciaux, négatif : les évite), appr (corrige d'après la trace du raté : part de l'erreur de lecture effacée, réflexion plus courte).
const D = Math.PI / 180;
export const joue = o => ({ g }, t, act, m) => {
  const q = { sa: 1.5, sp: 0.03, lit: 1, le: 0.18, vise: 1, su: 1, style: 0, ...o, ...m.o }; m.s ??= q.seed ?? 7;
  const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647, n = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.28318 * r());
  if (q.appr && g.k) { q.lit += (1 - q.lit) * q.appr; q.le *= 1 - q.appr / 2; q.vise *= 0.75; } const cle = g.i + '/' + g.k + '/' + g.tirs; if (m.cle !== cle) { m.cle = cle; m.at = m.tir = null; }
  if (!g.libre() || g.over) return;
  if (m.tir) { if (t >= m.tir[0]) { act.up(m.tir[1], m.tir[2]); m.tir = m.at = null; } return; }
  m.at ??= t + q.vise * (0.75 + r() * 0.5) - 0.3; if (t < m.at) return;
  const c = g.o, v = c.vents[g.w], T = g.T + 0.3, w = [v[0] + n() * q.le * 0.5, Math.max(0, v[1] * (q.lit + n() * q.le))];
  let A = Math.atan2(c.c[1], c.c[0]) - 4 * D, P = 0.75;
  if (r() < q.su) {
    let best = -1; const F = q.plein ? [1] : q.fixe ? [q.fixe] : [0.1, 0.2, 0.3, 0.45, 0.6, 0.75, 0.88];
    const note = (a, p) => { const e = g.essai(c, a, p, T, g.w, w); if (e.r !== 'but') return e.r === 'octave' ? -120 : 0; const s = c.k === 'ballons' ? e.pop * 45 : 60 + 140 * (1 - e.q); return s + (c.k === 'piano' && q.style ? q.style * 100 * (Math.abs(c.sol[0] + Math.sin((T + e.t + Math.sqrt(2 * (c.sol[1] - 50 - c.c[1] - c.r) / 1500)) * 1.25 + c.ph) * 50 - c.c[0]) < 30) : 0); };
    for (const p of F) { const l = []; for (let a = -86; a <= 14; a += 2) l.push(note(a * D, p)); for (let i = 1; i < l.length - 1; i++) { const s = l[i] * 2 + l[i - 1] + l[i + 1]; if (l[i] > 0 && s > best) { best = s; A = (-86 + i * 2) * D; P = p; } } }
    if (best > 0) { let b2 = -1; const A0 = A; for (let a = -2; a <= 2; a += 0.5) { const s = note(A0 + a * D, P) * 2 + note(A0 + (a - 1) * D, P) + note(A0 + (a + 1) * D, P); if (s > b2) { b2 = s; A = A0 + a * D; } } }
  }
  A += n() * q.sa * D; P = q.plein ? 1 : Math.min(1, Math.max(0.03, P * (1 + n() * q.sp))); const l = 14 + P * 106;
  m.tir = [t + 0.29, 200 - Math.cos(A) * l, 560 - Math.sin(A) * l]; act.down(200, 560); act.move(m.tir[1], m.tir[2]);
};
export default joue({});
