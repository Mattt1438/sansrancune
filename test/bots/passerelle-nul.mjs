// Débutant : vise à peu près la route, corrige tard, ignore les planches et les raccourcis.
const K = 0.68;
export default (game, t, act, m) => {
  const g = game.g, p = g.p; if (!m.on) { m.on = true; m.r = 11; m.next = 0; act.down(200, 560); }
  if (p.st === 'ballon') m.leve = true; else if (m.leve && p.st === 'cours') { m.leve = false; act.down(200, 560); }
  if (t < m.next) return; m.r = m.r * 16807 % 2147483647; const u = m.r / 2147483647; m.next = t + 0.45 + u * 0.25;
  const q = g.sur(p.s + 95), a = Math.atan2(q[1] - p.y, q[0] - p.x) + (u - 0.5) * 1.1; act.move(200 + Math.cos(a) * 40, 560 + Math.sin(a) * K * 40);
};
