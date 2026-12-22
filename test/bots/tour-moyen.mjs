// Joueur moyen : prend le plus petit monstre, garde les potions pour la fin et se trompe de temps en temps.
export default (game, t, act, mem) => {
  const g = game.g; if (g.ph !== 'jeu') { mem.next = t + 1.2; return; }
  if (g.act || t < (mem.next ?? 1.4)) return;
  mem.s = ((mem.s ?? 7) * 1103515245 + 12345) % 2147483648; mem.next = t + 1.2 + (mem.s >> 8) % 70 / 100;
  let b = -1, c = 1e9; g.d.forEach((k, i) => { if (!g.play(g.L, g.d, i, g.n, g.t)) return; const r = g.L.f[i].r[k], q = (r.k === 't' ? 1e6 : r.k === 'p' ? 1e4 : g.worth(r, g.t)) * (0.6 + (mem.s >> 4 + i) % 9 / 10); if (q < c) { c = q; b = i; } });
  if (b < 0 || (c > 5e5 && g.n > g.L.boss)) act.down(...g.bossAt()); else act.down(...g.at(b));
};
