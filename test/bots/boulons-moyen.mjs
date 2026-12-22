// Joueur moyen : cherche une couleur demandée, en rate une de temps en temps, sinon prend ce qui vient. Il ne regarde pas la suite des boîtes.
export default (game, t, act, mem) => {
  const g = game.g; if (g.ph !== 'jeu') { mem.next = t + 0.8; return; }
  if (t < (mem.next ?? 1)) return;
  mem.s = ((mem.s ?? 7) * 1103515245 + 12345) % 2147483648; const r = k => (mem.s >> 9) % k;
  const l = g.vis(), want = g.open.filter(b => b && b.due < 3).map(b => b.c), good = l.filter(q => want.includes(q.b.c)), from = good.length && r(100) < 88 ? good : l;
  if (!from.length) return;
  const q = from[r(from.length)]; act.down(q.x, q.y); mem.next = t + (good.length ? 0.85 : 1.25) + r(50) / 100;
};
