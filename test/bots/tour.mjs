// Bon joueur : regarde quelques coups d'avance, évalue de tête, et hésite un peu. mem.pace et mem.deep règlent son niveau.
const RULE = (r, v) => r.k === 't' || r.k === 'k' || r.k === 'v' ? 0 : r.k === 'p' ? 1e5 : r.k === 'g' ? 1e4 : v;   // au-delà, il finit d'instinct
function rest(g, d, n, t) {
  for (d = d.slice(); ; t++) { let b = -1, c = 1e9; d.forEach((k, i) => { if (!g.play(g.L, d, i, n, t)) return; const r = g.L.f[i].r[k], q = RULE(r, g.worth(r, t)); if (r.k === 't' && k + 1 >= g.L.f[i].r.length) return; if (q < c) { c = q; b = i; } }); if (b < 0) return n; n = g.play(g.L, d, b, n, t); d[b]++; }
}
export function best(g, d, n, t, deep) {
  let top = [n, -1];
  d.forEach((k, i) => { const m = g.play(g.L, d, i, n, t); if (!m) return; d[i]++; const v = deep > 1 ? best(g, d, m, t + 1, deep - 1)[0] : rest(g, d, m, t + 1); d[i]--; if (v > top[0]) top = [v, i]; });
  return top;
}
export default (game, t, act, mem) => {
  const g = game.g; if (g.ph !== 'jeu') { mem.next = t + (mem.look ?? 1.2); return; }     // le temps de lire la nouvelle tour
  if (g.act || t < (mem.next ?? 1.2)) return;
  const [, i] = best(g, g.d, g.n, g.t, mem.deep ?? 1);
  if (i < 0) { if (g.n > g.L.boss) act.down(...g.bossAt()); else if (g.reach > g.n) { const k = g.d.findIndex((_, i) => g.play(g.L, g.d, i, g.n, g.t)); if (k >= 0) act.down(...g.at(k)); } } else act.down(...g.at(i));
  mem.next = t + (mem.pace ?? 1.2);
};
