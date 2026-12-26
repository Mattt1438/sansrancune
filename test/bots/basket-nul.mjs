// Débutant : tape quand le ballon passe sous le panier, un quart de seconde trop tard, et s'arrête quand il le croit au-dessus.
export const suit = ({ delai = 0.22, pause = 0.24, marge = 30, bruit = 60 } = {}) => (game, t, act, mem) => {
  const g = game.g, b = g.b; if (g.fini) return; if (!g.parti) { if (t > 0.3) act.down(200, 560); return; }
  const p = g.ici(), loin = (p.x - b.x) * p.s; if (mem.i !== g.i) { mem.i = g.i; mem.m = marge + (Math.random() * 2 - 1) * bruit; mem.vu = []; }
  mem.vu.push(b.y > p.y - mem.m && b.vy > -100 && !(b.y < p.y && Math.abs(loin) < 20)); const veut = mem.vu.length > delai * 20 ? mem.vu.shift() : 0;
  if (veut && t > (mem.n || 0)) { act.down(200, 560); act.up?.(200, 560); mem.n = t + pause * (0.7 + Math.random() * 0.8); }
};
export default suit();
