// Robots de Rempart. Un joueur a une idée du bon trait (`sol`), une main plus ou moins sûre et un temps de réflexion.
//   pense : secondes avant de tracer, main : écart en pixels, idee : chance d'avoir la bonne idée au premier essai, vite : px par seconde, large : le trait dépasse la solution connue d'autant.
const naif = (tab, r) => {                              // l'idée du débutant : couvrir Pépin, un toit, une cloche ou une bulle
  const p = tab.pep[0], k = r();
  if (k < 0.45) return [[p.x - 50, p.y - 50], [p.x + 50, p.y - 50]];
  if (k < 0.8) return [[p.x - 48, p.y + 18], [p.x - 34, p.y - 40], [p.x + 34, p.y - 40], [p.x + 48, p.y + 18]];
  return Array.from({ length: 13 }, (_, i) => [p.x + Math.sin(i / 12 * 6.2) * 38, p.y + Math.cos(i / 12 * 6.2) * 38]);
};
const ample = (p, k) => { const n = p.length, x = p.reduce((a, q) => a + q[0], 0) / n, y = p.reduce((a, q) => a + q[1], 0) / n; return p.map(q => [x + (q[0] - x) * k, y + (q[1] - y) * k]); };
export const joue = o => ({ g }, t, act, m) => {
  const q = { pense: 1.6, main: 5, idee: 0.92, vite: 420, large: 1.12, ...o, ...m.o }; m.s ??= q.seed ?? 7; const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647, n = () => (r() + r() + r() - 1.5) * 1.6;
  if (g.phase !== 'trace') { m.a = null; return; }
  if (!m.a) {
    const bon = g.essai >= 2 || r() < q.idee + g.essai * 0.3, c = (q.plan?.(g, m) || (bon ? ample(g.tab.sol, 1 + (q.large - 1) * 2 * r()) : naif(g.tab, r))).map(([x, y]) => [x + n() * q.main, y + n() * q.main]), pas = q.vite / 20, l = [c[0]];
    for (let i = 1; i < c.length; i++) { const [a, b] = c[i - 1], [x, y] = c[i], k = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / pas)); for (let j = 1; j <= k; j++) l.push([a + (x - a) * j / k, b + (y - b) * j / k]); }
    m.a = { l, k: -1, t: t + q.pense * (0.75 + r() * 0.5) * (g.essai ? 0.7 : 1) };
  }
  if (t < m.a.t) return; const { l } = m.a; m.a.k++;
  if (m.a.k === 0) act.down(...l[0]); else if (m.a.k < l.length) act.move(...l[m.a.k]); else { act.up(...l.at(-1)); m.a = null; }
};
export default joue({});
