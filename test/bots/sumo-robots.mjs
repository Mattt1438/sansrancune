// node test/bots/sumo-robots.mjs [jours] [parties] [robots] : joue sans écran et affiche le tableau d'équilibrage.
import assert from 'node:assert/strict';
import { create } from '../../public/games/sumo.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue } from './sumo.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, bot, lag = 0) {
  const fx = new Fx(), mem = {}, q = [], act = {}; let sc = 0, over = 0, fige = 0, time = 0; const t0 = performance.now();
  const game = create({ rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.sumo.pal, view, score(n) { sc = n; }, side() {}, end(d) { over ||= d; fige = sc; } }), cr = performance.now() - t0;
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a);
  for (let i = 0; i < 20 * 120 && !over; i++) { bot(game, i / 20, act, mem); for (let k = 0; k < 6 && !over; k++) { while (q.length && q[0][0] <= time) { const [, f, a] = q.shift(); game[f](...a); } if (fx.hold > 0) { fx.hold -= 1 / 120; continue; } game.update(1 / 120); time += 1 / 120; } }
  for (let i = 0; i < over * 120; i++) game.update(1 / 120); assert.equal(sc, fige, 'le score est figé à la fin');
  return { sc, time, cr, over, g: game.g };
}
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1], moy = l => l.reduce((a, b) => a + b, 0) / l.length;
if (process.argv[1] === import.meta.filename) {
  const D = +(process.argv[2] || 12), G = +(process.argv[3] || 6), choix = process.argv[4]?.split(','), M = {};
  const tourne = v => ({ g }, t, act) => { act.down(200, 560); act.move(200 + Math.cos(t * v) * 34, 560 + Math.sin(t * v) * 34); };
  const L = {
    inactif: () => () => {}, // Marteleurs : un vrai pouce glisse de 6 à 10 px quand il tapote. `micro` renouvelle le blocage au plus court en restant au centre.
    marteau: s => { const r = rng(s); return (o, t, a) => { if (Math.round(t * 20) % 4) return a.up(200, 560); const x = r() * 6.28, l = 6 + r() * 4; a.down(200, 560); a.move(200 + Math.cos(x) * l, 560 + Math.sin(x) * l); }; },
    micro: () => ({ g: { me } }, t, a, m) => { if (me.st !== 'on' || (m.k = (m.k || 0) + 1) % 8) return a.up(200, 560); a.down(200, 560); a.move(206 - me.x * 0.3 - me.vx * 0.05, 560 - me.y * 0.3 - me.vy * 0.05); },
    hasard: s => { const r = rng(s); return (o, t, a, m) => { if (t < (m.n || 0)) return; m.n = t + 0.5; const x = r() * 6.28; a.down(200, 560); a.move(200 + Math.cos(x) * 34, 560 + Math.sin(x) * 34); }; },
    droite: () => (o, t, a) => { a.down(200, 560); a.move(234, 560); }, navette: () => tourne(2.4), presse: s => joue({ err: 0.1, lent: 0.05, prud: 0, place: 0, ancre: 0, seed: s }),
    nul: s => joue({ err: 0.6, lent: 0.35, prud: 0.45, place: 0, ancre: 0, seed: s }), moyen: s => joue({ err: 0.32, lent: 0.2, prud: 0.7, ancre: 0, seed: s }),
    bon: s => joue({ err: 0.16, lent: 0.13, ancre: 0.6, seed: s }), as: s => joue({ err: 0.02, lent: 0.05, calcul: 1, seed: s }), bon80: s => joue({ err: 0.16, lent: 0.13, ancre: 0.6, seed: s }), quille: s => joue({ err: 0.16, lent: 0.13, ancre: 0.6, pasteque: 1, seed: s }), sansangle: s => joue({ err: 0.16, lent: 0.13, ancre: 0.6, place: 0, seed: s }), sansancre: s => joue({ err: 0.16, lent: 0.13, ancre: 0, seed: s }), bloque: s => joue({ err: 0.16, lent: 0.13, ancre: 1, seed: s }),
  };
  for (const [k, f] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const J = [], P = [], E = [];
    for (let d = 0; d < D; d++) { const l = Array.from({ length: G }, (_, q) => partie(numDay(dayNum(20261221) + d), f(7 + q * 1013 + d * 31), k === 'bon80' ? 0.08 : 0)); P.push(...l); { const o = l.map(r => r.sc).sort((a, b) => a - b); E.push(o[Math.floor(G * 0.9)] / Math.max(1, o[Math.floor(G * 0.1)])); } J.push(moy(l.map(r => r.sc))); }
    const v = f => P.map(f), m = moy(J), sd = Math.sqrt(moy(J.map(x => (x - m) ** 2))), h = Array(8).fill(0); for (const r of P) for (const t of r.g.falls) h[Math.min(7, t / 10 | 0)]++; M[k] = med(v(r => r.sc));
    console.log(k.padEnd(9), 'méd', String(M[k]).padStart(6), '|', Math.min(...v(r => r.sc)), 'à', Math.max(...v(r => r.sc)), '| p90/p10 du jour', med(E).toFixed(1), '| durée', med(v(r => r.time)).toFixed(0), 'max', Math.max(...v(r => r.time)).toFixed(1), '| sorties', moy(v(r => r.g.sorties)).toFixed(1), 'beaux', moy(v(r => r.g.beaux)).toFixed(1), 'dbl', moy(v(r => r.g.doubles)).toFixed(1), 'ras', moy(v(r => r.g.bords)).toFixed(1), 'seuls', moy(v(r => r.g.seuls)).toFixed(1), 'boum', moy(v(r => r.g.booms)).toFixed(1), 'contre', moy(v(r => r.g.contres)).toFixed(1), 'bloc', moy(v(r => r.g.parades)).toFixed(1), 'garde', moy(v(r => r.g.gardes)).toFixed(1), 'axe', moy(v(r => r.g.axes)).toFixed(1), 'boss', (moy(v(r => +r.g.bossOut)) * 100).toFixed(0) + '%', 'vague', moy(v(r => r.g.wave)).toFixed(1), '| jours ±' + (sd / m * 100).toFixed(0) + '%', '| create', Math.max(...v(r => r.cr)).toFixed(1), '| chutes/10 s', h.map(n => (n / P.length).toFixed(1)).join(' '));
    for (const r of P) assert.ok(r.over && r.time < 90, `${k} : la partie finit avant 90 s`);
  }
  if (M.nul && M.bon) assert.ok(M.bon > M.nul * 3, 'le bon joueur triple le débutant');
  for (const k of ['marteau', 'micro']) if (M.nul && M[k]) assert.ok(M[k] < M.nul * 0.6, `${k} : bloquer sans regarder ne paie pas`);
  if (M.bon && M.sansangle) assert.ok(M.sansangle < M.bon * 0.85, 'viser le bord compte');
}
