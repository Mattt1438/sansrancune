// Débutant : garde le doigt appuyé, s'affole en retard quand le rover se cabre ou pique, et se trompe souvent.
export default (game, t, act, mem) => {
  const g = game.g; mem.vu ??= []; mem.vu.push(Math.cos(g.a) < 0.45 && g.vol > 0); const peur = mem.vu.length > 8 && mem.vu.shift();
  if (t < (mem.next ?? 0)) return;
  const on = peur ? Math.random() < 0.25 : Math.random() < 0.9; if (on !== mem.on) act[on ? 'down' : 'up'](200, 560); mem.on = on; mem.next = t + 0.25 + Math.random() * 0.35;
};
