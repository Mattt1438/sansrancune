// node test/bots/peinture-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau, vérifie les règles.
import assert from 'node:assert/strict';
import { create } from '../../public/games/peinture.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joueur, glisse } from './peinture.mjs';
import moyen from './peinture-moyen.mjs';
import nul from './peinture-nul.mjs';
import as from './peinture-as.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 }, bon = joueur();
export function partie(day, n, bot, { lag = 0, freq = 20, s = 1 } = {}) {
  const fx = new Fx(), mem = { s: s * 7919 + n * 31 + day % 9973 }, q = [], seed = seedOf(day) + n * 7919 >>> 0; let sc = 0, over = 0, time = 0, fige = -1; const t0 = performance.now();
  const game = create({ rng: rng(seed), seed, base: seedOf(day), n, fx, snd: muet, vib() {}, pal: GAMES.peinture.pal, view, score(v) { sc = v; }, side() {}, end(d) { assert.ok(!over); over = d; fige = sc; } }), cr = performance.now() - t0, g = game.g;
  const act = Object.fromEntries(['down', 'move', 'up'].map(k => [k, (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a)])), t1 = performance.now(), exces = []; let k = 0, vus = 0;
  while (!over && time < 200) { if (k++ % Math.round(120 / freq) === 0) bot(game, time, act, mem); while (q.length && q[0][0] <= time) { const e = q.shift(); game[e[1]](...e[2]); } game.update(1 / 120); time += 1 / 120; vus = g.k; }
  const ms = (performance.now() - t1) / time / 20; for (let i = 0; i < 190; i++) { game.update(1 / 120); glisse(game, i % 4); } assert.equal(sc, fige, 'score figé après la fin');
  for (const I of g.hung) exces.push(I.e); return { sc, time: time + over, cr, ms, vus, done: g.done, exces, left: g.left };
}
const hasard = pas => (game, t, act, mem) => { if (t < (mem.at || 0)) return; mem.at = t + pas - 0.001; mem.a = ((mem.a || mem.s) * 48271) % 2147483647; glisse(act, Math.floor(mem.a / 2147483647 * 4)); };
export const LISTE = {
  hasard: [hasard(0.5)], hasard6: [hasard(1 / 6), { freq: 120 }], hasard10: [hasard(0.1), { freq: 120 }], pire: [joueur({ depth: 1, err: 0, pire: true })], nul: [nul], moyen: [moyen], glouton: [joueur({ depth: 1, err: 0 })],
  hatif: [joueur({ depth: 1, err: 0, pace: 0.15, think: 0.3 })], hatif2: [joueur({ depth: 2, err: 0, pace: 0.2, think: 0.5 })],   // bâclent vite
  pose3: [joueur({ depth: 3, err: 0.08, pace: 0.8, think: 3 })], pose3lent: [joueur({ depth: 3, err: 0.08, pace: 0.8, think: 6 })], pose4: [joueur({ depth: 4, err: 0.05, pace: 0.7, think: 4 })], bonlent: [joueur({ pace: 0.7, think: 6 })],   // réfléchissent à un rythme humain
  bon: [bon], bon80: [bon, { lag: 0.08 }], as: [as],
  presse: [joueur({ depth: 1, err: 0, pace: 0, think: 0 }), { freq: 120 }], eclair: [joueur({ plan: true, err: 0, pace: 0, think: 0 }), { freq: 120 }], navette: [(g, t, act, mem) => glisse(act, (mem.n = (mem.n || 0) + 1) % 2 * 2)], droite: [(g, t, act) => glisse(act, 0)],
  martele: [(g, t, act, mem) => glisse(act, (mem.n = (mem.n || 0) + 1) % 4), { freq: 60 }], inactif: [() => {}],
};
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), P = +(process.argv[3] || 4), choix = process.argv[4]?.split(','), M = {};
  for (const [k, [bot, o]] of Object.entries(LISTE)) {
    if (choix && !choix.includes(k)) continue; const J = [], T = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: P }, (_, e) => partie(numDay(dayNum(20261221) + d), e, bot, { ...o, s: e + 1 })); T.push(...l); J.push(med(l.map(r => r.sc))); }
    const v = f => T.map(f), moy = l => l.reduce((a, b) => a + b, 0) / l.length, m = moy(J), sd = Math.sqrt(moy(J.map(b => (b - m) ** 2))); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(8), 'méd', String(M[k]).padStart(5), `[${Math.min(...v(r => r.sc))}, ${Math.max(...v(r => r.sc))}]`.padEnd(13), '| durée', med(v(r => r.time)).toFixed(0), Math.max(...v(r => r.time)).toFixed(1), '| plateaux', [0, 1, 2, 3, 4, 5, 6].map(i => v(r => r.done).filter(x => x === i).length).join('/'), '| excès', [0, 1, 2, 3, 4, 5].map(i => moy(v(r => r.exces[i]).filter(x => x !== undefined)).toFixed(1)).join(' '), '| jours', (sd / m * 100).toFixed(0) + '%', '| create', Math.max(...v(r => r.cr).slice(1)).toFixed(0), 'ms', moy(v(r => r.ms)).toFixed(2), '| reste', med(v(r => r.left)).toFixed(0));
    for (const r of T) assert.ok(r.time < 90, `${k} : fin à ${r.time}`);
  }
  if (M.nul && M.bon) assert.ok(M.bon >= M.nul * 3, 'le bon joueur triple le débutant');
  for (const k of ['hasard', 'hasard6', 'hasard10']) if (M[k] && M.nul) assert.ok(M[k] < M.nul * 0.85, `${k} : ${M[k]} contre ${M.nul} pour le débutant`);
  for (const p of ['pose3', 'pose4', 'bonlent']) for (const h of ['hatif', 'hatif2', 'presse']) if (M[p] && M[h]) assert.ok(M[p] > M[h], `réfléchir doit payer : ${p} ${M[p]}, ${h} ${M[h]}`);
  if (M.presse && M.bon) assert.ok(M.presse < M.bon * 0.6, `le pressé fait ${(M.presse / M.bon * 100).toFixed(0)} % du bon joueur`);
}
