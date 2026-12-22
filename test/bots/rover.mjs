// Bon joueur : gaz à fond au sol ; en l'air, il imagine la suite et ne garde les gaz que s'il peut finir son tour avant le sol.
const TAU = Math.PI * 2, norm = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
// Vol simulé : gaz pendant `d` secondes puis on lâche. Rend l'écart d'angle à l'arrivée et le nombre de tours.
function vol(g, d) {
  const P = g.P, dt = 1 / 60; let { x, y, vx, vy, a, om, spun, vol: v } = g, t = 0;
  for (; t < 4; t += dt) {
    const gaz = t < d; let e = norm(Math.atan2(vy, Math.max(150, vx)) * 0.8 - a); if (e < -2.2 && om > -1) e += TAU; else if (e > 2.2 && om < -1) e -= TAU;
    const k = gaz ? P.kG * Math.min(1, Math.max(0.12, v / P.mou)) : P.kL; om += ((gaz ? P.omG : Math.min(P.omL, Math.max(-P.omL, e * P.red))) - om) * (1 - Math.exp(-k * dt));
    vy += P.g * dt; x += vx * dt; y += vy * dt; a += om * dt; spun += om * dt; v += dt; if (y + 48 > g.hy(x)) break;
  }
  return { err: Math.abs(norm(a - Math.atan(g.slope(x)))), n: Math.floor((Math.abs(spun) + 2.26) / TAU), t };
}
export const pilote = ({ tol = 0.45, max = 2, flou = 0, reserve = 0.12, paresse = 0 } = {}) => (game, t, act, mem) => {
  const g = game.g; let gaz = true;
  if (g.vol > 0.04 && g.mode === 'route') {
    if (!(g.vol > mem.vol)) { mem.flou = 1 + (Math.random() - 0.5) * 2 * flou; mem.max = Math.random() < paresse ? 0 : max; } mem.vol = g.vol;
    let best = -1e9, bd = 0;
    for (let d = 0; d < 3; d += 0.05) { const r = vol(g, d * mem.flou), q = vol(g, d * mem.flou + 0.09), err = Math.max(r.err, q.err); if (d > r.t + 0.05) break; const s = (r.n > mem.max ? -9 : Math.min(r.n, q.n) * 3) - (err > tol ? 20 + err * 9 : err * 2) - (r.n && r.t - d < reserve ? 6 : 0) - d * 0.01; if (s > best) { best = s; bd = d; } }
    gaz = bd > 0.02;
  } else { mem.vol = 9; if (Math.sin(g.a) < -0.72) gaz = false; }
  if (gaz !== mem.gaz) { mem.gaz = gaz; act[gaz ? 'down' : 'up'](200, 560); }
};
export default pilote({ max: 1, flou: 0.15, reserve: 0.05, paresse: 0.2 });
