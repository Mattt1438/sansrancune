// Navette : après son premier vrai raccourci, fait des allers-retours sur son pont jusqu'à 50 s, puis finit la course.
// Doit toujours marquer nettement moins que le bon robot (passerelle.mjs) : sinon le barème paie un geste répétable.
import bon from './passerelle.mjs';
export default (game, t, act, m) => {
  const g = game.g, p = g.p; m.b ??= {};
  if (!m.c && t < 50) { const c = g.cuts.at(-1); if (c.moi && c.gain >= 250) { m.c = c; m.sens = -1; m.i = c.pts.length - 1; m.lim = t; } }
  if (!m.c || t > 50 || t - m.lim > 9 || p.st !== 'cours') { if (m.c && t > 50 && !m.repart) { m.repart = true; m.b = {}; } return bon(game, t, act, m.b); }
  let q = m.c.pts[m.i]; if (Math.hypot(q[0] - p.x, q[1] - p.y) < 16) { m.i += m.sens; if (m.i < 0 || m.i >= m.c.pts.length) { m.sens *= -1; m.i += 2 * m.sens; m.lim = t; } q = m.c.pts[m.i]; }
  const a = Math.atan2(q[1] - p.y, q[0] - p.x); act.move(200 + Math.cos(a) * 40, 560 + Math.sin(a) * 0.68 * 40);
};
