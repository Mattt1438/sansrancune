// Débutant : tape une salle au hasard, compare une fois sur deux, monte voir Octave quand ça lui chante.
export default (game, t, act, mem) => {
  const g = game.g; if (g.ph !== 'jeu') { mem.next = t + 1.2; return; }
  if (g.act || t < (mem.next ?? 1.5)) return;
  const R = () => (mem.s = ((mem.s ?? 7) * 1103515245 + 12345) % 2147483648) / 2147483648; mem.next = t + 1.2 + R();
  const l = g.d.map((k, i) => i).filter(i => g.open(g.L, g.d, i, g.t)), ok = l.filter(i => g.play(g.L, g.d, i, g.n, g.t)), q = R() < 0.75 ? ok : l;
  if (!q.length || (g.n > g.L.boss && R() < 0.3)) act.down(...g.bossAt()); else act.down(...g.at(q[Math.floor(R() * q.length)]));
};
