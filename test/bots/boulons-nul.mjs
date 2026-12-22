// Débutant : tape un boulon visible au hasard, sans regarder les boîtes.
export default (game, t, act, mem) => {
  if (game.g.ph !== 'jeu' || t < (mem.next ?? 1)) return;
  mem.s = ((mem.s ?? 7) * 1103515245 + 12345) % 2147483648; mem.next = t + 0.75 + (mem.s >> 8) % 60 / 100;
  const l = game.g.vis(); if (l.length) { const q = l[(mem.s >> 12) % l.length]; act.down(q.x, q.y); }
};
