// As : il connaît la machine par cœur (énième essai). Il suit un ordre prouvé et garde les derniers boulons pour les chaînes.
import { solve } from '/games/boulons.js';
export default (game, t, act, mem) => {
  const g = game.g, M = g.M; if (g.ph !== 'jeu') { mem.next = t + 0.3; mem.p = null; return; }
  if (t < (mem.next ?? 0.6)) return;
  if (mem.m !== M || !mem.p) { mem.m = M; for (let cap = 0; cap < 5 && !(mem.p = solve(M, M, cap, g.R)); cap++); }
  const l = g.vis(); if (!mem.p?.length) return; let q = l.find(q => q.b.i === mem.p[0]); if (!q) return;      // la plaque balance encore
  if (!q.b.rust) mem.p.shift(); act.down(q.x, q.y); mem.next = t + (mem.pace ?? 0.45);
};
