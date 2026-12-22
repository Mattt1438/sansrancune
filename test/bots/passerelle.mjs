// Bon joueur : ratisse les planches et prend tout raccourci qui rapporte plus que ses planches ne valent à l'arrivée.
const K = 0.68, far = (a, b, c, d) => Math.hypot(a - c, b - d), tour = a => Math.atan2(Math.sin(a), Math.cos(a));
// baleine : passe par le dos de la baleine quand elle est là. audace : part des raccourcis tentés. reserve : planches gardées après. garde : planches épargnées de plus en plus vers la fin. seuil : gain minimal par planche. visee : erreur de cap (rad). voit : portée du regard.
export const pilote = o => (game, t, act, m) => {
  const g = game.g, p = g.p; if (!m.on) { m.on = true; m.vus = new Set(); m.r = o.graine || 7; act.down(200, 560); }
  const alea = () => { m.r = m.r * 16807 % 2147483647; return m.r / 2147483647; };
  const vise = (x, y) => { if (!(t < m.err)) { m.err = t + 0.35; m.e = (alea() - 0.5) * 2 * o.visee; } const a = Math.atan2(y - p.y, x - p.x) + m.e; act.move(200 + Math.cos(a) * 40, 560 + Math.sin(a) * K * 40); };
  if (p.st !== 'cours') { m.nav = null; m.leve = p.st === 'ballon'; return; } if (m.leve) { m.leve = false; act.down(200, 560); }   // il reprend la manette après une chute, comme un pouce
  const B = g.bal, d = p.y - B.y; if (B.jet > 0.9) m.jet = true;
  if (o.baleine && !m.jet && d < 300 && d > (m.dos ? -110 : 105) && Math.abs(p.x - B.x) < 190 && (B.h > 0.6 || B.ph > 7) && (m.dos || p.n >= 8)) { m.dos = true; return vise(B.x, d > 20 ? B.y - 34 : B.y - 250); }
  if (m.nav) { const [x, y] = m.nav, d = far(x, y, p.x, p.y); if (d < 26 || (g.marge(p.x, p.y) > 12 && m.vide)) m.nav = null; else { if (g.marge(p.x, p.y) < 0) m.vide = true; return vise(x, y); } }
  let best = null, bv = 0;
  for (const c of g.cuts) { if (c.moi || c.s0 < p.s - 24 || c.s0 > p.s + 30 || m.vus.has(c)) continue; const u = p.s / g.plan.fin, n = c.n + o.reserve + (o.garde || 0) * Math.max(0, (u - 0.45) / 0.55); if (p.n < n || c.gain < c.n * (o.seuil || 0)) continue; const v = c.gain - c.n * 9; if (v > bv) { bv = v; best = c; } }
  if (best) { m.vus.add(best); if (alea() < o.audace) { m.nav = best.pts.at(-1); m.vide = false; return vise(...m.nav); } }
  let q = g.sur(p.s + o.suit), x = q[0], y = q[1];
  if (p.n < 50) { const cap = Math.atan2(y - p.y, x - p.x); let b = o.voit + 40; for (const i of g.items) if (i.t <= 0) { const d = far(i.x, i.y, p.x, p.y); if (d > o.voit) continue; const e = Math.abs(tour(Math.atan2(i.y - p.y, i.x - p.x) - cap)); if (e > 1.5) continue; const v = d + e * 45 - (i.k > 1 ? 60 : 0); if (v < b && g.marge(i.x, i.y) > 5) { b = v; x = i.x; y = i.y; } } }
  vise(x, y);
};
export default pilote({ audace: 1, reserve: 10, garde: 10, seuil: 20, visee: 0.06, voit: 95, suit: 55, baleine: true });
