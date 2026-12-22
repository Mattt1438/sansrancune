// Débutant : tape une pile au hasard, une fois par seconde environ.
export default (game, t, act, mem) => {
  if (t < (mem.next ?? 1)) return;
  mem.s = ((mem.s ?? 7) * 1103515245 + 12345) % 2147483648; mem.next = t + 0.7 + (mem.s >> 8) % 70 / 100;
  const l = game.g.piles.filter(p => p.q[p.d]); if (l.length) act.down(l[(mem.s >> 12) % l.length].x, 600);
};
