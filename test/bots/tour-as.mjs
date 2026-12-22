// As : ordre parfait calculé, un coup toutes les 0,55 s. `mem.fou` : aussi vite que le jeu l'accepte.
export default (game, t, act, mem) => {
  const g = game.g; if (g.ph !== 'jeu') { mem.next = t + (mem.fou ? 0.05 : mem.look ?? 0.8); return; }
  if (g.act || t < (mem.next ?? 0.8)) return;
  let b = -1, v = g.n; g.d.forEach((_, i) => { const m = g.play(g.L, g.d, i, g.n, g.t); if (!m) return; const d = g.d.slice(); d[i]++; const q = m === g.reach ? m : g.study(g.L, d, m); if (q > v || (q === v && b < 0 && m >= g.n)) { v = q; b = i; } });
  if (b < 0 || g.reach <= g.n) act.down(...g.bossAt()); else act.down(...g.at(b)); mem.next = t + (mem.fou ? 0 : mem.pace ?? 0.55);
};
