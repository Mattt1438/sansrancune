// node test/bots/golf-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau, vérifie les règles de fin
// (les seuils se jugent sur 10 jours et 3 parties au moins : `10 6 hasard,haut,nul`, `10 3 nul,plein,bon`, `10 1 asorb,asfuit`)
// et qu'aucun réglage du geste n'est décoratif : toujours à fond (plein), toujours vers le haut (haut), orbites cherchées ou fuies (asorb, asfuit).
import assert from 'node:assert/strict';
import { create } from '../../public/games/golf.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue } from './golf.mjs';
import { presse } from './golf-presse.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, bot, o = {}, lag = 0) {
  const fx = new Fx(), mem = { o }, q = [], act = {}; let sc = 0, over = 0, time = 0, coups = 0, fin = '';
  const t0 = performance.now(), game = create({ rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.golf.pal, view, score(n) { sc = n; }, side() {}, end(d) { over ||= d; fin = game.g.phase; } }), cr = performance.now() - t0;
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a);
  for (let i = 0; i < 20 * 120 && !over; i++) { bot(game, i / 20, act, mem); for (let k = 0; k < 6 && !over; k++) { while (q.length && q[0][0] <= time) { const [, f, a] = q.shift(); game[f](...a); } game.update(1 / 120); time += 1 / 120; coups = Math.max(coups, game.g.coups); } }
  return { sc, time, cr, coups, over, g: game.g };
}
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 10), G = +(process.argv[3] || 3), choix = process.argv[4]?.split(','), M = {}, as = { sa: 0.7, sp: 0.02, vise: 0.7, su: 1, style: 1 }, bon = { sa: 2, sp: 0.05, vise: 1, su: 0.9 };
  const L = { hasard: [presse({ hasard: 1, attente: 0.6 })], haut: [presse({ haut: 1, attente: 0.3 })], presse: [presse({})], vite: [presse({ sa: 5, attente: 0.6 })], nul: [joue({ sa: 9, sp: 0.35, vise: 2, su: 0 })], moyen: [joue({ sa: 4, sp: 0.1, vise: 1.5, su: 0.5 })], bon: [joue(bon)], bon80: [joue(bon), 0.08], as: [joue(as)], plein: [joue({ ...bon, plein: 1 })], asorb: [joue({ ...as, fin: 1, style: 3 })], asfuit: [joue({ ...as, fin: 1, style: -3 })] };
  for (const [k, [bot, lag]] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const J = [], P = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: G }, (_, q) => partie(numDay(dayNum(20261221) + d), bot, { seed: 7 + q * 1013 + d * 31 }, lag)); P.push(...l); J.push(med(l.map(r => r.sc))); }
    const v = f => P.map(f), m = J.reduce((a, b) => a + b) / N, sd = Math.sqrt(J.reduce((a, b) => a + (b - m) ** 2, 0) / N); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(7), 'médiane', M[k], '|', Math.min(...v(r => r.sc)), 'à', Math.max(...v(r => r.sc)), '| durée', med(v(r => r.time)).toFixed(1), Math.max(...v(r => r.time)).toFixed(1), '| trous', med(v(r => r.g.faits)), 'en un', med(v(r => r.g.ases)), 'frondes', (v(r => r.g.frondes).reduce((a, b) => a + b) / P.length).toFixed(1), 'dernier vu', Math.min(...v(r => r.g.i + 1)), med(v(r => r.g.i + 1)), '| coups max', Math.max(...v(r => r.coups)), '| jours', (sd / m * 100).toFixed(0) + '%', '| create', Math.max(...v(r => r.cr).slice(1)).toFixed(0));
    for (const r of P) { assert.ok(r.over && r.time < 85, `${k} : la partie finit avant 85 s`); assert.ok(r.coups <= 4, `${k} : ${r.coups} coups sur un trou`); }
  }
  if (M.nul && M.hasard) assert.ok(M.hasard < M.nul * 0.7, `le hasard vaut ${(M.hasard / M.nul * 100).toFixed(0)} % du débutant`);
  if (M.nul && M.haut) assert.ok(M.haut < M.nul * 0.7, `tirer à fond vers le haut vaut ${(M.haut / M.nul * 100).toFixed(0)} % du débutant`);
  if (M.nul && M.bon) assert.ok(M.bon > M.nul * 3, 'le bon joueur triple le débutant');
  if (M.plein && M.bon) assert.ok(M.plein < M.bon * 0.7, `ne jamais doser vaut ${(M.plein / M.bon * 100).toFixed(0)} % du même joueur qui dose`);
  if (M.asorb && M.asfuit) assert.ok(M.asorb > M.asfuit * 1.05, 'chercher les orbites rapporte plus que les éviter');
  // Visée tenue au gong : le coup part tout seul, puis la partie finit.
  let tenu = 0; const r = partie(20261221, ({ g }, t, act) => { if (g.t > 74 && g.phase === 'vise' && !g.vise && !g.coups) { act.down(200, 560); act.move(200, 640); } if (g.t > 75) tenu = Math.max(tenu, g.coups); });
  assert.ok(tenu === 1 && r.over && r.time < 85, 'la visée tenue au gong donne un dernier coup');
}
