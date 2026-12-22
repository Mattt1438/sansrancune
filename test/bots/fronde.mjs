// Robot bon : choisit la planète qui rapporte le plus par seconde, lâche presque dans l'axe, attend qu'un caillou passe.
// joue({ sig, lag, rate, hesite, choix, voit }) : écart-type et retard du geste (s), part d'erreurs franches, temps de réflexion, politique, prudence.
export const joue = ({ sig = 0.03, lag = 0, rate = 0.03, hesite = 0.22, choix = 'mieux', voit = 0.85, canape = true, graine = 7 } = {}) => (game, t, act, mem) => {
  const g = game.g; mem.s ??= graine * 7919 + 13;
  const rnd = () => { mem.s = (mem.s + 0x6D2B79F5) | 0; let q = Math.imul(mem.s ^ mem.s >>> 15, 1 | mem.s); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
  if (g.phase !== 'orbite') { mem.on = null; return; }
  if (mem.on !== g.on) { mem.on = g.on; mem.t = t; mem.but = mem.vu = null; mem.pense = hesite * (0.6 + 0.8 * rnd()); }
  if (t - mem.t < mem.pense) return;
  const tour = 6.2832 / g.w;
  if (!mem.but || !g.neuf(mem.but)) {
    const l = [];
    for (const n of g.ici().n) {
      if (!g.neuf(n) || n.y > g.on.y + 30 || n.y < g.on.y - 420) continue; const e = g.retard(n); if (e === null) continue;
      const a = Math.atan2(n.y - g.on.y, n.x - g.on.x) - g.on.s * Math.acos(g.rad / Math.hypot(n.x - g.on.x, n.y - g.on.y)), x = g.on.x + Math.cos(a) * g.rad, y = g.on.y + Math.sin(a) * g.rad, d = Math.hypot(n.x - x, n.y - y);
      const h = g.trace(x, y, (n.x - x) / d, (n.y - y) / d, g.on); if (h?.n !== n || h.bande) continue;
      const att = e < 0.03 ? Math.max(0, -e) : tour - e, haut = g.on.y - n.y; if (g.on.sucre && att > g.on.sucre) continue;
      if (mem.vu ??= rnd() < voit) { const v = 780, ux = (n.x - x) / d, uy = (n.y - y) / d; let bloc = false; for (const q of g.ici().r) if (!q.ko) for (let u = 0; u < d && !bloc; u += 12) { const [rx, ry] = g.roc(q, att + u / v); bloc = Math.hypot(x + ux * u - rx, y + uy * u - ry) < q.r + 15; } if (bloc) continue; }       // un caillou sera sur la route
      const K = g.PTS, etoiles = n.k === 'o' ? 9 : g.ici().s.filter(q => !q.ok && Math.abs((q.x - x) * (n.y - y) - (q.y - y) * (n.x - x)) / d < 27 && q.y < y && q.y > n.y).length;
      const pts = (n.k === 'o' ? (canape ? 30 + K.canape + 9 * K.etoile * g.mult : -1) : haut / K.haut + ((Math.hypot(n.x - g.on.x, n.y - g.on.y) > 235 ? K.long : K.court) + etoiles * K.etoile) * g.mult) * (n.sucre ? 0.93 : 1);
      l.push({ n, d, v: pts / (att + d / 850 + 0.55) });
    }
    if (l.length) { l.sort((a, b) => b.v - a.v); mem.but = (choix === 'mieux' ? l[0] : choix === 'pire' ? l.at(-1) : choix === 'hasard' ? l[Math.floor(rnd() * l.length)] : choix === 'pres' ? l.sort((a, b) => a.d - b.d)[0] : l.sort((a, b) => b.d - a.d)[0]).n; }
    mem.err = lag + (rnd() < rate ? (rnd() < 0.5 ? -1 : 1) * (0.12 + rnd() * 0.15) : gauss() * sig);
  }
  if (!mem.but) return;
  let e = g.retard(mem.but); if (e === null) { mem.but = null; return; }
  if (e >= mem.err - 0.025 && e < mem.err + 0.06) {
    act.down(200, 600); act.up(200, 600); mem.but = null;
  }
};
export default joue();
