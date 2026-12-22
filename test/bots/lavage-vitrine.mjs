// Vitrine pour les captures : réveille le chat, puis ne laisse sur chaque engin que l'autocollant et une croûte (le trésor s'il y en a un), et les enlève.
export default ({ g }, t, act, m) => {
  const v = g.v, c = v.chat;
  if (g.k === 0 && t < 2.5) return c.st === 'dort' || c.st === 'alerte' ? act.down(c.x + 200, c.y + 374) : act.up();
  if (g.ph !== 'lave' || v.age < 0.6) return act.up();
  const b = v.pierres.find(b => b.tresor) || v.pierres[0];
  if (m.k !== g.k) { m.k = g.k; v.lim.length = 0; v.ty.forEach((x, i) => { const garde = x === 5 || v.pierres[v.qui[i] - 1] === b; if (x && !garde) { v.ty[i] = 0; v.left--; v.ops.push([0, i]); } else if (x === 2) { v.ty[i] = 4; v.ops.push([0, i]); } }); }
  const e = v.colle; if (e && !e.fin) return act.down(e.x + e.s * e.w * (e.u - 0.5) + 200, e.y + 374);
  if (b && !b.mort) return act.down(b.x + 200, b.y + 374);
  act.up();
};
