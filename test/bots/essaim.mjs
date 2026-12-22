// Bon joueur : ramasse les files, contourne les obstacles, calcule chaque portail, prend le gros gain risqué, vise le panneau le moins cher.
import { calc } from './essaim-moyen.mjs';
export default (game, t, act, m) => {
  const g = game.g; if (!m.on) { m.on = 1; m.x = 200; act.down(200, 600); }
  const v = Math.max(200, g.v), R = Math.min(g.R, 50); let but = null;
  if (g.arrive) {
    const w = g.rangs.find(w => !w.mort && w !== g.mur), net = i => w.pv[i] - (w.pv[i] < g.n ? w.don?.[i] || 0 : 0);
    if (w) but = w.cx ? w.cx[[0, 1, 2].sort((a, b) => net(a) - net(b))[0]] : (w.pv.indexOf(Math.min(...w.pv)) - 1) * 100;
  } else {
    const ami = g.amis.find(a => !a.pris && a.z > g.z + 5 && a.z < g.z + 420); if (ami) but = ami.x;
    const e = g.ev.find(e => !e.passe && !e.mort && e.z > g.z - 45), d = e ? e.z - g.z : 1e9;
    if (e?.k === 'porte' && d < (ami ? 210 : 520)) {
      const i = calc(e.o[0], g.n) >= calc(e.o[1], g.n) ? 0 : 1, off = e.mob ? e.mob * Math.sin(e.w * (g.t + d / v) + e.ph) : 0; but = off + (i ? 1 : -1) * (e.mob ? 54 : 62);
    } else if (e && e.k !== 'porte' && d < 300) {
      const pres = g.ev.filter(o => !o.passe && !o.mort && o.k !== 'porte' && Math.abs(o.z - e.z) < 40);
      const cout = x => { let c = Math.abs(x - (e.risque ? e.risque * 90 : but ?? g.x)) * 0.02 + (e.risque && x * e.risque < 25 ? 500 : 0); for (const o of pres) for (let s = -1; s <= 1; s += 0.5) {
        const h = g.t + Math.max(0, d) / v + s * 0.1;
        if (o.k === 'scie') c += Math.max(0, o.r + R + 6 - Math.abs(x - o.x0 - o.amp * Math.sin(o.w * h + o.ph)));
        else if (o.k === 'mur') c += Math.max(0, Math.min(x + R - o.a, o.b - x + R)) * 1.5;
        else if (o.k === 'barre') c += Math.max(0, Math.abs(Math.cos(o.w * h + o.ph)) * o.lg + R + 6 - Math.abs(x - o.x));
        else if (!o.large) c += Math.max(0, o.R + g.R + 4 - Math.abs(x - o.x)) * (1 + o.n / 40);
      } return c; };
      let b = 1e9, bx = 0; for (let x = -120; x <= 120; x += 8) { const c = cout(x); if (c < b) { b = c; bx = x; } } but = bx;
    }
  }
  if (but === null) return;
  m.x += Math.max(-28, Math.min(28, (but - g.tx) / 1.3)); act.move(m.x, 600);
};
