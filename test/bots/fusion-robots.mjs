// node test/bots/fusion-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau, vérifie les règles.
import assert from 'node:assert/strict';
import { create, corps, CX, CY, VAL, PEPIN } from '../../public/games/fusion.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import bon, { joue } from './fusion.mjs';
import moyen from './fusion-moyen.mjs';
import nul from './fusion-nul.mjs';
import as from './fusion-as.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, n, bot, { lag = 0, freq = 20 } = {}) {
  const fx = new Fx(), mem = { s: (n + 1) * 7919 + day }, q = []; let sc = 0, over = 0, time = 0, fige = -1, al = 0, an = 0, vu = null; const tr = Array(8).fill(0); const t0 = performance.now();
  const game = create({ rng: rng(seedOf(day) >>> 0), fx, snd: muet, vib() {}, pal: GAMES.fusion.pal, view, score(v) { sc = Math.round(v); }, side() {}, end(d) { if (!over) { over = d; fige = sc; } } }), cr = performance.now() - t0, g = game.g;
  const env = f => (...a) => lag ? q.push([time + lag, f, a]) : game[f](...a), act = { down: env('down'), move: env('move'), up: env('up') }; let k = 0, ms = 0;
  while (!over && time < 200) { if (k++ % (120 / freq) === 0) bot(game, time, act, mem); while (q.length && q[0][0] <= time) { const [, f, a] = q.shift(); game[f](...a); } if (over) break; const t1 = performance.now(); const s0 = sc; game.update(1 / 120); tr[Math.min(7, time / 10 | 0)] += sc - s0; if (g.msg && g.msg !== vu) an++; vu = g.msg; ms += performance.now() - t1; time += 1 / 120; if (g.danger > 0.2) al += 1 / 120; }
  for (let i = 0; i < 150; i++) game.update(1 / 120); assert.equal(sc, fige, 'score figé après la fin');
  return { sc, time: time + over, cr, ms: ms / time / 20, al: al / time, tr, an, g };
}
const H = { geste: 0.25, pace: 0.5, err: 0.07, bof: 0.04 }, B = { ...H, mode: 'plan', flou: 6, avance: 0.45, troc: 30 };   // B : le bon robot, à qui on retire une compétence à la fois
export const LISTE = {
  hasard: [joue({ geste: 0.4, pace: 0.9, mode: 'hasard' })], nul: [nul], moyen: [moyen], bon: [bon], bon80: [bon, { lag: 0.08 }], as: [as],
  pareil: [joue({ ...H, mode: 'pareil', avance: 0.45 })], droit: [joue({ ...B, avance: 0 })], comete: [joue({ ...B, rateComete: 1 })], glace: [joue({ ...B, sansGlace: 1 })], octave: [joue({ ...B, sansOctave: 1 })],
  sanstroc: [joue({ ...B, troc: 0 })], vif: [joue({ ...H, mode: 'hasard' })], pire: [joue({ ...B, pire: 1 })], presse: [joue({ pace: 0, mode: 'pareil' }), { freq: 120 }],
  navette: [(g, t, a, m) => { const x = (m.n = (m.n || 0) + 1) % 2 ? 40 : 360; a.down(x, 374); a.up(x, 374); }],
  fixe: [(g, t, a) => { a.down(200, 640); a.up(200, 640); }], inactif: [() => {}], martele: [(g, t, a, m) => { m.n = (m.n || 0) + 1; const x = 30 + m.n * 71 % 340, y = 150 + m.n * 37 % 440; a.down(x, y); a.up(x, y); }],
};
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1], moy = l => l.reduce((a, b) => a + b, 0) / l.length;
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), P = +(process.argv[3] || 4), choix = process.argv[4]?.split(','), M = {};
  for (const [k, [bot, o]] of Object.entries(LISTE)) {
    if (choix && !choix.includes(k)) continue; const J = [], T = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: P }, (_, e) => partie(numDay(dayNum(20261221) + d), e, bot, o)); T.push(...l); J.push(med(l.map(r => r.sc))); }
    const v = f => T.map(f), m = moy(J), sd = Math.sqrt(moy(J.map(b => (b - m) ** 2))); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(8), 'méd', String(M[k]).padStart(6), `[${Math.min(...v(r => r.sc))}, ${Math.max(...v(r => r.sc))}]`.padEnd(15), '| durée', med(v(r => r.time)).toFixed(0), Math.max(...v(r => r.time)).toFixed(1), '| effondrés', v(r => r.g.bout).filter(x => x === 1).length + '/' + T.length, '| taille', [5, 6, 7, 8, 9, 10].map(i => v(r => r.g.max).filter(x => x === i).length).join('/'), '| tirs', moy(v(r => r.g.tirs)).toFixed(0), 'fus', moy(v(r => r.g.fus)).toFixed(0), 'ch', [2, 3, 4, 5].map(i => moy(v(r => r.g.ch[i])).toFixed(1)).join(' '), 'ratés', moy(v(r => r.g.ratees)).toFixed(0), 'nets', moy(v(r => r.g.nets)).toFixed(0), 'cmax', moy(v(r => r.g.cmax)).toFixed(1), 'nova', moy(v(r => r.g.nova || 0)).toFixed(0), '| Oct', moy(v(r => r.g.chasse)).toFixed(1), 'balai', moy(v(r => r.g.balai)).toFixed(1), 'alarme', (moy(v(r => r.al)) * 100).toFixed(0) + '%', '| écart-type', (Math.sqrt(moy(v(r => (r.sc - moy(v(q => q.sc))) ** 2))) / moy(v(r => r.sc)) * 100).toFixed(0) + '%', '| moy', moy(v(r => r.sc)).toFixed(0), '| jours', (sd / m * 100).toFixed(0) + '%', '|', Math.max(...v(r => r.cr).slice(1)).toFixed(0), 'ms', moy(v(r => r.ms)).toFixed(2), '\n   par 10 s', [0, 1, 2, 3, 4, 5, 6, 7].map(i => (moy(v(r => r.tr[i])) / moy(v(r => r.sc)) * 100).toFixed(0) + '%').join(' '), '| défaites par 10 s', [0, 1, 2, 3, 4, 5, 6, 7].map(i => v(r => r.g.bout === 1 && Math.min(7, (r.time - 2.1) / 10 | 0) === i).filter(Boolean).length).join(' '), '| annonces', moy(v(r => r.an)).toFixed(1), '| échanges', moy(v(r => r.g.trocs)).toFixed(1), '| chaîne max', moy(v(r => r.g.chm)).toFixed(1));
    for (const r of T) assert.ok(r.time < 90, `${k} : fin à ${r.time}`);
  }
  {   // un soleil né juste avant la fin reste et compte dans la supernova
    const nova = quand => { let mis = 0; return partie(20261221, 0, G => { const g = G.g; if (!mis && g.clock > quand) { mis = 1; g.m.B = [corps(9, CX - 40, CY), corps(9, CX + 40, CY)]; g.cmax = 9; } }).g.nova; };
    assert.ok(nova(68.5) >= VAL[10] * 60 && nova(69) >= VAL[10] * 60, 'le soleil de la dernière seconde est payé');
  }
  {   // toucher Pépin échange, une fois par tir ; en glisser hors de lui vise sans échanger
    partie(20261221, 0, (G, t, act, m) => { const g = G.g; if (m.ok) return; m.ok = 1; const [a, b] = g.file, tirs = g.tirs; act.down(...PEPIN); act.up(...PEPIN); assert.deepEqual(g.file, [b, a]); act.down(...PEPIN); act.up(...PEPIN); assert.deepEqual(g.file, [b, a], 'un seul échange par tir'); assert.equal(g.tirs, tirs); act.down(...PEPIN); act.move(CX, CY + 200); assert.ok(Math.abs(g.th - Math.PI / 2) < 0.01, 'le doigt parti de Pépin vise'); });
  }
  if (M.nul && M.bon) assert.ok(M.bon >= M.nul * 2.5, 'le bon joueur laisse le débutant loin derrière');
  if (M.hasard && M.nul) assert.ok(M.hasard < M.nul * 0.75, 'le hasard reste sous le débutant');
  if (M.as && M.bon) assert.ok(M.as > M.bon * 1.1, 'l’as devance le bon');
  if (M.pareil && M.bon) assert.ok(M.bon > M.pareil * 1.05, 'préparer ses chaînes paie');
  if (M.inactif && M.nul) assert.ok(M.inactif < M.nul * 0.4, 'ne rien faire ne paie pas');
}
