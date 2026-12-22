// Bon joueur. `joue(o)` fabrique un robot : attend l'ouverture (« ! », essoufflé, sonné, de dos), charge vers le bord proche, lâche pour bloquer.
// err : visée (rad), lent : secondes entre deux décisions, prud : anticipation du bord (0 = ne freine jamais), place : cherche l'angle et l'ouverture, ancre : bloque en lâchant.
export const joue = ({ err = 0.1, lent = 0.1, prud = 1, place = 1, ancre = 1, calcul = 0, pasteque = 0, seed = 1 } = {}) => {
  let s = seed; const r = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x6D2B79F5 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }, bruit = () => (r() + r() + r() - 1.5) * 1.6;
  return ({ g }, t, act, m) => {
    if (t < (m.next || 0)) return; m.next = t + lent * (0.7 + r() * 0.6); const me = g.me, lache = () => act.up(200, 560);
    const go = (x, y) => { const l = Math.hypot(x, y); if (l < 0.01) return lache(); const a = Math.atan2(y, x) + bruit() * err; act.down(200, 560); act.move(200 + Math.cos(a) * 34, 560 + Math.sin(a) * 34); };
    if (me.st !== 'on') return lache();
    const q = Math.hypot(me.x, me.y) || 1, px = me.x + me.vx * 0.17 * prud, py = me.y + me.vy * 0.17 * prud, vo = (me.vx * me.x + me.vy * me.y) / q;
    if (prud && Math.hypot(px, py) > g.edge(px, py, true) - 9 && vo > 10) return go(-me.x - me.vx * 0.2, -me.y - me.vy * 0.2);
    if (ancre) for (const f of g.foes) { const d = Math.hypot(f.x - me.x, f.y - me.y), v = ((f.vx - me.vx) * (me.x - f.x) + (f.vy - me.vy) * (me.y - f.y)) / d; if (f.st === 'on' && ((f.ai === 'dash' && v > 60 && (d - f.r - me.r) / v < 0.3 && r() < ancre) || (f.ai === 'stomp' && f.at < 0.25))) return lache(); }
    const mel = g.balls.find(o => o.st === 'on' && o.fuse > 0 && o.fuse < 0.9 && Math.hypot(o.x - me.x, o.y - me.y) < 110); if (place && mel) return go(me.x - mel.x, me.y - mel.y);
    if (pasteque) for (const o of g.balls) {                         // la quille : une pastèque entre lui et un lutteur
      if (o.st !== 'on') continue; const dx = o.x - me.x, dy = o.y - me.y, d = Math.hypot(dx, dy); if (d > 150) continue;
      if (g.foes.some(f => { if (f.st !== 'on') return false; const X = f.x - o.x, Y = f.y - o.y, D = Math.hypot(X, Y); return D < 170 && (X * dx + Y * dy) / D / d > 0.9; })) return go(dx, dy);
    }
    if (calcul) {                                                    // l'as : essaie 16 directions en pensée et garde la meilleure sortie à portée
      let bv = 0, ba = 0; for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a); let x = me.x, y = me.y, vx = me.vx, vy = me.vy;
        search: for (let k = 1; k <= 16; k++) {
          const h = 0.035; vx += (cx * 690 - vx * 2.1) * h; vy += (cy * 690 - vy * 2.1) * h; x += vx * h; y += vy * h; if (Math.hypot(x, y) > g.edge(x, y, true) + 4) break;
          for (const f of g.foes) { if (f.st !== 'on') continue; const X = f.x + f.vx * h * k * 0.7, Y = f.y + f.vy * h * k * 0.7, dx = X - x, dy = Y - y, d = Math.hypot(dx, dy); if (d > f.r + me.r) continue;
            const nx = dx / d, ny = dy / d, p = vx * nx + vy * ny, bon = f.held || f.daze > h * k || (f.ai === 'wind' && f.at > h * k) || (f.ai === 'rest') || f.k === 'P' || !g.guard(f); if (p < 90 || !bon) break search;
            const v = (2 * me.m / (me.m + f.m * (f.k === 'B' ? 0.5 : 1)) * 0.9 + 0.16) * p, L = v * 0.75, ex = X + nx * L, ey = Y + ny * L, sort = Math.hypot(ex, ey) > g.edge(ex, ey) + 6 || f.held; const val = (sort ? 1 : 0.12 * Math.max(0, (nx * X + ny * Y) / 178)) * f.T.v * (f.ai === 'wind' || g.t - (f.fin || -9) < 2.5 ? 2 : 1) * (1 + v / 500) / (0.25 + h * k); if (val > bv) { bv = val; ba = a; } break search; }
        }
      }
      if (bv > 90) return go(Math.cos(ba), Math.sin(ba));
    }
    let best = 1e9, to = null;
    for (const f of g.foes) {
      if (f.st !== 'on') continue; const d = Math.hypot(f.x - me.x, f.y - me.y), fq = Math.hypot(f.x, f.y) || 1; if (!place) { if (d < best) { best = d; to = [f.x, f.y]; } continue; }
      const ex = f.x / fq, ey = f.y / fq, al = ((f.x - me.x) * ex + (f.y - me.y) * ey) / d, reste = g.edge(f.x, f.y) - fq, ferme = g.guard(f);
      const c = d * 0.7 + reste * 0.8 + (1 - al) * 70 - (f.held ? 260 : 0) - (f.daze > 0.2 || f.ai === 'rest' || f.ai === 'wind' ? 90 : 0) + (f.k === 'B' && f.ai !== 'rest' ? 60 : 0) + (ferme ? 60 : 0);
      if (c < best) { best = c;
        if (ferme) { const w = d < 88 ? -1 : d > 125 ? 1 : 0, ux = (f.x - me.x) / d, uy = (f.y - me.y) / d, cote = (m.cote ??= 1); to = [me.x + (ux * w - me.x / 190) * 60 - uy * 34 * cote, me.y + (uy * w - me.y / 190) * 60 + ux * 34 * cote]; }   // garde levée : tourner autour, à distance
        else to = al > 0.55 || d < 70 ? [f.x + ex * 14 * (1 - al), f.y + ey * 14 * (1 - al)] : [f.x - ex * (f.r + me.r + 20), f.y - ey * (f.r + me.r + 20)]; }
    }
    if (!to) return go(-me.x - me.vx * 0.3, -me.y - me.vy * 0.3);
    go(to[0] - me.x - me.vx * 0.1 * prud, to[1] - me.y - me.vy * 0.1 * prud);
  };
};
export default joue({ err: 0.12, lent: 0.1 });
