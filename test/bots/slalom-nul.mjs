// Débutant : tourne vers la porte quand il voit qu'il s'en éloigne, un quart de seconde trop tard, et corrige trop.
export const suit = ({ delai = 0.24, pause = 0.38 } = {}) => (game, t, act, mem) => {
  const g = game.g, p = g.portes[g.i]; if (g.fini || !p) return; if (!g.s) { if (g.y > 130) act.down(200, 500); return; }
  (mem.vu ??= []).push(Math.sign(p.x + p.s * p.l * 0.5 - g.x - Math.sin(g.th) * 60) || 1); const veut = mem.vu.length > delai * 20 ? mem.vu.shift() : 0;
  if (veut && veut !== g.s && t > (mem.n || 0)) { act.down(200, 500); mem.n = t + pause; }
};
export default suit();
