// Humain moyen : va au plus proche paquet visible, réagit en 0,4 s, vise à peu près, voit les mines une fois sur deux.
const K = 0.68;
export default (game, t, act, m) => {
  const g = game.g; if (!m.on) { m.on = true; m.s ??= 11; m.next = 0.4; } if (t < m.next) return;
  const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647, z = 1.62 * (20 / g.R) ** 0.44, [l, u, b] = m.v || [185, 260, 330], hw = l / z, up = u / z, dn = b / z;   // m.v : partie visible de l'écran
  let best = -1, tg = null;
  const see = g.objs.filter(o => o.st === 0 && Math.abs(o.x - g.x) < hw && o.y - g.y < dn && g.y - o.y < up), eat = see.filter(o => o.k !== 'mine' && o.c <= g.tier && !(o.z > 60)), mines = see.filter(o => o.k === 'mine');
  for (const o of eat) { let v = 0; for (const p of eat) if (Math.hypot(p.x - o.x, (p.y - o.y) / K) < g.R + 20) v += Math.sqrt(p.v); const s = v * (0.6 + r() * 0.8) / (Math.hypot(o.x - g.x, o.y - g.y) + 40); if (s > best) { best = s; tg = o; } }
  m.next = t + 0.35 + r() * 0.35; act.down(200, 520); let a;
  if (tg) a = Math.atan2(tg.y - g.y, tg.x - g.x); else if (g.tip?.x != null) a = Math.atan2(g.tip.y - g.y, g.tip.x - g.x); else a = Math.atan2(500 - g.y, 500 - g.x) + (r() - 0.5) * 2;   // rien à l'écran : suit le repère, sinon revient vers le centre
  a += (r() - 0.5) * 0.7; for (const q of mines) { const d = Math.hypot(q.x - g.x, (q.y - g.y) / K), b = Math.atan2(q.y - g.y, q.x - g.x); let e = Math.atan2(Math.sin(a - b), Math.cos(a - b)); if (d < g.R + 60 && Math.abs(e) < 0.9 && r() < 0.6) a = b + (e < 0 ? -1.2 : 1.2); }
  act.move(200 + Math.cos(a) * 38, 520 + Math.sin(a) * 38);
};
