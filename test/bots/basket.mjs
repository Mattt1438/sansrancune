// Bon joueur : imagine quelques suites de tapes, garde la meilleure, puis tape avec une petite erreur sur l'instant.
const { vole, tape, cercleY, BALLES, P } = await import(typeof document === 'undefined' ? '../../public/games/basket.js' : '/games/basket.js');
const DT = 1 / 60;
// Une idée : tapes aux instants donnés. Rend { s, v } : la valeur du panier obtenu, divisée par le temps qu'il prend.
function idee(g, l, vue, o) {
  const p = o.voit(g.ici(), g.b.t), b = { ...g.b }; let k = 0, haut = 0, serie = g.serie;
  for (let t = 0; t < vue; t += DT) {
    while (k < l.length && l[k] <= t) { tape(b, p); k++; } const e = vole(b, p, DT);
    if (e === 'contre') { haut -= 6; serie >>= 1; }
    if (e === 'panier') { const net = !b.touche, m = net ? Math.min(P.serie, serie + 1) : Math.max(1, serie >> 1), c = net ? 1 - Math.min(1, Math.abs(b.dx) / (p.l - BALLES[p.k].r)) : 0; return 100 + haut + (P.base + P.centre * c * o.net) * (net ? m * o.net + 1 - o.net : 1) * (b.or ? 1 + o.or : 1) / (t + 0.6); }
  }
  return haut - Math.abs(p.x - b.x) * 0.02 - Math.max(0, b.y - p.y + 40) * 0.05;
}
// Un humain ne calcule pas le va-et-vient : il vise là où le panier sera dans un instant.
export const bientot = (p, t) => p.a ? { ...p, a: 0, y: cercleY(p, t + 0.4) } : p;
// n : idées comparées, sig : erreur sur l'instant (s), lag : retard constant, or : cherche l'anneau d'or, net : cherche le panier net, voit : ce qu'il voit du panier
export const joue = ({ n = 24, sig = 0.06, lag = 0, or = 1, net = 1, vue = 2.6, reac = 0.16, choix = 'mieux', voit = bientot } = {}) => {
  const o = { or, net, voit };
  return (game, t, act, mem) => {
    const g = game.g; if (g.fini) return; if (mem.i !== g.i || g.dedans > 0) { mem.i = g.i; mem.libre = t + reac; mem.quand = null; mem.plan = null; } if (g.dedans > 0) return;
    if (mem.plan) { if (t >= mem.plan[0] - 0.025) { act.down(200, 560); mem.plan.shift(); mem.fin = t; } else if (mem.plan.length === 1 && t > mem.fin + 1.5) mem.plan = null; return; }
    if (mem.quand != null) { if (t >= mem.quand - 0.025) { act.down(200, 560); act.up?.(200, 560); mem.quand = null; mem.libre = t + 0.1; } return; }
    if (t < (mem.libre || 0)) return; let best = null;
    for (let i = 0; i < n; i++) {
      const l = []; let q = i % 6 ? Math.random() * 0.55 : 0; const m = 1 + Math.floor(Math.random() * 5), pas = 0.12 + Math.random() * 0.6; for (let j = 0; j < m; j++) { l.push(q); q += j < m - 1 ? pas * (0.7 + Math.random() * 0.6) : 0; } if (i === 1) l.length = 0;
      const s = idee(g, l, vue, o); if (choix === 'hasard' && s > 60 && best?.s > 60) { if (Math.random() < 1 / ++best.k) best = { s, l, k: best.k }; } else if (!best || s > best.s) best = { s, l, k: 1 };
    }
    if (choix === 'hasard' && best.s > 60) { mem.plan = best.l.map(q => t + q); mem.plan.push(t + 1e9); return; }
    if (best.l.length && best.l[0] < 0.14) mem.quand = t + Math.max(0, best.l[0] + lag + (Math.random() + Math.random() + Math.random() - 1.5) * 2 * sig);
  };
};
export default joue();
