// Humain moyen : prend une couleur demandée par un quai si elle rentre, sinon le plus petit groupe. Il ne regarde pas plus loin.
export default (game, t, act, mem) => {
  const g = game.g; if (g.ph !== 'jeu') { mem.next = t + 0.8; return; }
  if (t < (mem.next ?? 1)) return;
  mem.s = ((mem.s ?? 7) * 1103515245 + 12345) % 2147483648;
  const want = g.docks.filter(d => d.q[d.k]).map(d => d.q[d.k].c), l = g.piles.filter(p => p.q[p.d] && !(p.q[p.d].ice > g.gone) && p.q[p.d].n <= g.free);
  if (!l.length) return;
  const good = l.filter(p => want.includes(p.q[p.d].c)), waiting = g.slots.some(s => s && !s.rock && want.includes(s.c));
  if (!good.length && waiting) return;                                      // il attend que l'anneau se vide un peu
  const p = good.length ? good[(mem.s >> 12) % good.length] : l.reduce((a, b) => b.q[b.d].n < a.q[a.d].n ? b : a);
  act.down(p.x, 600); mem.next = t + 1 + (mem.s >> 8) % 60 / 100;
};
