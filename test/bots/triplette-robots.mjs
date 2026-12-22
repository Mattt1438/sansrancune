// node test/bots/triplette-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau, vérifie les règles.
import assert from 'node:assert/strict';
import { create, NB } from '../../public/games/triplette.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue } from './triplette.mjs';
import moyen from './triplette-moyen.mjs';
import nul from './triplette-nul.mjs';
import as from './triplette-as.mjs';
import hasard from './triplette-hasard.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 }, bon = joue({ pace: 0.62, plan: 2, err: 0.02 });
export function partie(day, n, bot, { lag = 0, freq = 20, s = 1, infini = 0, vue = view } = {}) {
  const fx = new Fx(), mem = { s: s * 7919 + n * 31 + day }, q = []; let sc = 0, over = 0, time = 0, fige = -1; const t0 = performance.now();
  const game = create({ n, rng: rng(seedOf(day) + n * 7919 >>> 0), fx, snd: muet, vib() {}, pal: GAMES.triplette.pal, view: vue, score(v) { sc = v; }, side() {}, end(d) { if (!over) { over = d; fige = sc; } } }), cr = performance.now() - t0, act = { down: (...a) => lag ? q.push([time + lag, a]) : game.down(...a) }, g = game.g;
  const vus = [], t1 = performance.now(); let k = 0, assis = 0, six = 0;
  while (!over && time < (infini ? 600 : 200) && g.lv < (infini || NB)) { if (infini) { g.left = 50; g.assis = true; } if (k++ % (120 / freq) === 0) bot(game, time, act, mem); while (q.length && q[0][0] <= time) game.down(...q.shift()[1]); if (over) break; game.update(1 / 120); time += 1 / 120; vus[g.lv] = time; assert.ok(!g.cmd || g.cmd.k >= 0 && g.cmd.k < 10, 'commande sans jouet'); assis += g.assis; six += g.danger > 0.5; } assis /= time * 1.2; six /= time * 1.2;
  const ms = (performance.now() - t1) / time / 20; for (let i = 0; i < 150; i++) { game.update(1 / 120); game.down(200, 600); } if (over) assert.equal(sc, fige, 'score figé après la fin');
  return { sc, time, cr, ms, bout: g.bout, lv: g.lv + (g.ph === 'vide'), livre: g.livre, demandes: g.cmdN, doubles: g.doubles, glacons: g.glacons, gelees: g.gelees, boudes: g.boudes, assis, six, pris: g.pris, vus };
}
// Un geste sur sept part deux fois, 120 ms plus tard au même endroit : le doublon ne doit rien prendre.
const double = bot => (game, t, act, mem) => { const D = mem.D ??= []; while (D.length && D[0][0] <= t) act.down(...D.shift()[1]); bot(game, t, { down: (...a) => { act.down(...a); if ((mem.c = (mem.c ?? 0) + 1) % 7 === 0) D.push([t + 0.12, a]); } }, mem); };
export const LISTE = {
  hasard: [hasard], pire: [joue({ pace: 0.62, mode: 'pire' })], nul: [nul], moyen: [moyen], simple: [joue({ pace: 0.62, plan: 1, err: 0.02 })], bon: [bon], bon80: [bon, { lag: 0.08 }], bon2x: [double(bon)], as: [as],
  as75: [joue({ pace: 0.75, plan: 3 })], as62: [joue({ pace: 0.62, plan: 3 })], as30: [joue({ pace: 0.3, plan: 3 })], sanscmd: [joue({ pace: 0.62, plan: 2, err: 0.02, cmd: 0 })], sansglace: [joue({ pace: 0.62, plan: 2, err: 0.02, glace: 0 })], as62sanscmd: [joue({ pace: 0.62, plan: 3, cmd: 0 })], sansaim: [joue({ pace: 0.62, plan: 2, err: 0.02, aim: 0 })],
  navette: [joue({ pace: 0.62, plan: 1, mode: 'navette' })], presse: [joue({ pace: 0, plan: 1 }), { freq: 120 }], martele: [(game, t, act, mem) => { mem.n = (mem.n ?? 0) + 1; act.down(30 + mem.n * 71 % 340, 440 + mem.n * 37 % 240); }], fixe: [(g, t, act) => act.down(200, 620)], inactif: [() => {}],
};
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), G = +(process.argv[3] || 4), choix = process.argv[4]?.split(','), M = {};
  if (!choix || choix.includes('preuve')) { let n = 0; for (let d = 0; d < N; d++) for (let e = 0; e < G; e++) { const r = partie(numDay(dayNum(20261221) + d), e, joue({ pace: 0.12, mode: 'avant' }), { infini: 6 }); assert.equal(r.lv, 6, `jour ${d}, essai ${e} : tas ${r.lv + 1} bloqué`); n++; } console.log(`preuve  ${n} parties, six tas vidés à chaque fois avec une case de moins`); }
  for (let d = 0; d < N; d++) { const donne = v => create({ n: 0, rng: rng(seedOf(d)), fx: new Fx(), snd: muet, vib() {}, pal: GAMES.triplette.pal, view: v, score() {}, side() {}, end() {} }).g.tas.map(b => [b.k, b.x, b.y, b.vis]); assert.deepEqual(donne(view), donne({ x0: 0, y0: -73, x1: 400, y1: 793 }), 'même tas sur tous les écrans'); }
  for (const [k, [bot, o]] of Object.entries(LISTE)) {
    if (choix && !choix.includes(k)) continue; const J = [], T = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: G }, (_, e) => partie(numDay(dayNum(20261221) + d), e % 8, bot, { ...o, s: e + 1 })); T.push(...l); J.push(med(l.map(r => r.sc))); }
    const v = f => T.map(f), moy = l => l.reduce((a, b) => a + b) / l.length, m = moy(J), sd = Math.sqrt(moy(J.map(b => (b - m) ** 2))); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(11), 'méd', String(M[k]).padStart(5), `[${Math.min(...v(r => r.sc))}, ${Math.max(...v(r => r.sc))}]`.padEnd(15), '| durée', med(v(r => r.time)).toFixed(0), Math.max(...v(r => r.time)).toFixed(1), '| tas vidés', Array.from({ length: NB + 1 }, (_, i) => v(r => r.lv).filter(x => x === i).length).join('/'), '| pleins', v(r => r.bout).filter(x => x === 1).length + '/' + T.length, '| livrées', moy(v(r => r.livre)).toFixed(1) + '/' + moy(v(r => r.demandes)).toFixed(1), 'suites', moy(v(r => r.doubles)).toFixed(1), 'pris', moy(v(r => r.pris)).toFixed(0), 'glaçons', moy(v(r => r.glacons)).toFixed(1), 'gelés', moy(v(r => r.gelees)).toFixed(1), 'boude', moy(v(r => r.boudes)).toFixed(1), 'assis', moy(v(r => r.assis)).toFixed(0) + '%', 'alarme', moy(v(r => r.six)).toFixed(1) + '%', '| jours', (sd / m * 100).toFixed(0) + '%', '| create', Math.max(...v(r => r.cr).slice(1)).toFixed(0), 'ms', moy(v(r => r.ms)).toFixed(2));
    for (const r of T) assert.ok(r.time <= 75.1, `${k} : fin à ${r.time}`);
  }
  if (M.nul && M.bon) assert.ok(M.bon >= M.nul * 3, 'le bon joueur triple le débutant');
  for (const [k, max, quoi] of [['sanscmd', 0.92, 'ignorer les commandes coûte'], ['sansglace', 0.9, 'ignorer la glace coûte'], ['sansaim', 0.95, "bien placer l'aimant paie"]]) if (M[k] && M.bon) assert.ok(M[k] < M.bon * max, `${quoi} : ${(M[k] / M.bon * 100).toFixed(0)} %`);
  if (M.as && M.as62) assert.ok(M.as > M.as62 * 1.15 && !(M.as30 < M.as), 'jouer plus vite paie toujours');
  if (M.hasard && M.nul) assert.ok(M.hasard < M.nul * 0.75, 'le hasard reste sous le débutant');
  if (M.bon2x && M.bon) assert.ok(M.bon2x > M.bon * 0.9, 'une double tape involontaire ne coûte rien');
  if (M.navette && M.bon) assert.ok(M.navette < M.bon * 0.6, 'ne servir que les commandes ne paie pas');
  if (M.simple && M.bon) assert.ok(M.simple < M.bon * 0.6, `sans enchaîner : ${(M.simple / M.bon * 100).toFixed(0)} % du bon joueur`);
}
