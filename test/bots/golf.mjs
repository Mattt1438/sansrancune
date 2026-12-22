// Bon joueur : cherche le coup direct le plus tolérant, puis le joue avec une main qui tremble un peu.
// mem.o règle la main : sa (degrés), sp (puissance), vise (s de réflexion), su (chance de voir le bon coup), lag (s de retard), plein (toujours à fond), style (cherche les orbites, négatif : les évite).
export const joue = o => (game, t, act, m) => {
  const g = game.g, D = Math.PI / 180, q = { ...o, ...m.o }; m.s ??= q.seed ?? 7;
  const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647, n = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.28318 * r());
  if (m.key !== g.i + '/' + g.coups) { m.key = g.i + '/' + g.coups; m.at = m.tir = null; }
  if (!g.libre()) return;
  if (m.tir) { if (t >= m.tir[0]) { act.up(m.tir[1], m.tir[2]); m.tir = m.at = null; } return; }
  m.at ??= t + q.vise * (0.75 + r() * 0.5) - 0.3; if (t < m.at) return;
  const h = g.h, T = g.T + 0.3, [cx, cy] = [g.drapeau(h, T, {}).x, g.drapeau(h, T, {}).y], face = Math.atan2(cy - g.b.y, cx - g.b.x);
  let best = -1, A = face, P = Math.min(0.95, (70 + 1.42 * Math.hypot(cx - g.b.x, cy - g.b.y)) / 1150);
  if (r() < q.su) {
    const ok = new Map(), R = [], F = q.plein ? [14] : [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
    const NA = q.fin ? 180 : 72, pa = 360 / NA; for (let i = 0; i < NA; i++) for (const j of F) { const e = g.essai(h, g.b.x, g.b.y, i * pa * D, j / 14, T); if (e.fin === 1) { ok.set(i * 50 + j, 1); R.push([i, j, e]); } }
    for (const [i, j, e] of R) { let k = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) k += ok.get(((i + a + NA) % NA) * 50 + j + b) ? 1 : 0; const s = k + (q.style || 0) * (e.orbite * 2.5 + e.triple * 1.5) * (k > 4) - e.t * (q.presse || 0.3); if (s > best) { best = s; A = i * pa * D; P = j / 14; } }
  }
  A += n() * q.sa * D; P = q.plein ? 1 : Math.min(1, Math.max(0.05, P * (1 + n() * q.sp))); const l = 10 + P * 120;
  m.tir = [t + 0.29, 200 - Math.cos(A) * l, 560 - Math.sin(A) * l]; act.down(200, 560); act.move(m.tir[1], m.tir[2]);
};
export default joue({ sa: 2, sp: 0.05, vise: 1, su: 0.9 });
