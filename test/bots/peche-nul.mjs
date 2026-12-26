// Débutant : s'écarte de ce qui est juste devant, un quart de seconde trop tard ; à la remontée, va vers la comète la plus proche sans penser à la série.
const { P, xDe } = await import(typeof document === 'undefined' ? '../../public/games/peche.js' : '/games/peche.js');
export const suit = ({ delai = 0.25, voit = 210, doigt = 480, tremble = 14 } = {}) => (game, t, act, mem) => {
  const g = game.g; if (g.fini) return; if (!mem.on) { mem.on = true; mem.f = 200; act.down(200, 560); } let v = null;
  const o = g.oct?.phase === 'tient' ? g.oct : null;
  if (o) { if (o.t > 0.8) v = 200 + Math.sign(Math.sin(t * 9)) * 60; }
  else if (g.phase === 'descend') { let q = null; for (const c of g.m.objs) { const dy = c.y - g.y; if (dy > 0 && dy < voit && Math.abs(xDe(c, g.tl) - g.x) < 42) { q = c; break; } } if (q) { const x = xDe(q, g.tl); v = x + (g.x > x ? 1 : -1) * 62; if (v < 30 || v > 370) v = x - (g.x > x ? 1 : -1) * 62; } }
  else if (g.phase === 'remonte') { let m = 1e9; for (const c of g.m.objs) { const dy = g.y - c.y; if (c.pris || c.k !== 'com' || dy < 30 || dy > voit + 40) continue; const x = xDe(c, g.tl), d = dy + Math.abs(x - g.x); if (d < m) { m = d; v = x; } } }
  if (v != null) v += (Math.random() - 0.5) * 2 * tremble; (mem.l ??= []).push(v); if (mem.l.length <= delai * 20) return; const b = mem.l.shift(); if (b == null) return;
  const dx = Math.max(-doigt * 0.05, Math.min(doigt * 0.05, (b - g.tx) / P.gain)); mem.f += dx; act.move(mem.f, 560);
};
export default suit();
