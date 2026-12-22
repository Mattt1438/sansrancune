// Bon joueur : prend les couleurs demandées, sinon réfléchit deux coups d'avance avec ce qu'il devine sous les plaques et les deux boîtes suivantes.
import { boxes } from '/games/boulons.js';
export default (game, t, act, mem) => {
  const g = game.g, M = g.M; if (g.ph !== 'jeu') { mem.next = t + 0.6; return; }
  if (t < (mem.next ?? 0.8)) return;
  const l = g.vis(); if (!l.length) return;
  const look = (R, d) => {                 // meilleure situation atteignable : peu de réserve, des couleurs demandées sous la main
    const { res, want, k } = boxes(M, R), f = M.free(R); let good = 0, best = res >= 5 ? -999 : 0; for (let i = 0; i < M.n; i++) if (f >> i & 1 && want >> M.c[i] & 1) good++;
    best += k * 3 - res * 4 + Math.min(good, 4); if (!d || best < -900) return best;
    for (let i = 0; i < M.n; i++) if (f >> i & 1) best = Math.max(best, look(R | 1 << i, d - 1) - 0.4);
    return best;
  };
  const { want } = boxes(M, g.R), last = b => b.on.some(p => p.b.filter(o => !g.bolts[o.i].st).length === 1);
  const note = ({ b }) => { const w = want >> b.c & 1; return look(g.R | 1 << b.i, w ? 0 : 1) + (w ? 12 : 0) + (last(b) ? 1.5 : 0); };
  const q = l.reduce((a, b) => note(b) > note(a) ? b : a); act.down(q.x, q.y);
  mem.next = t + (mem.pace ?? 0.72) * (want >> q.b.c & 1 ? 1 : 1.7);
};
