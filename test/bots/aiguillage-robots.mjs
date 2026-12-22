// node test/bots/aiguillage-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau, vérifie les règles.
import assert from 'node:assert/strict';
import { create } from '../../public/games/aiguillage.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import bon, { joue } from './aiguillage.mjs';
import moyen from './aiguillage-moyen.mjs';
import nul from './aiguillage-nul.mjs';
import as from './aiguillage-as.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: -72, x1: 400, y1: 792, sc: 1, dpr: 1 };
export function partie(day, bot, { lag = 0, freq = 20, s = 1, plan = {} } = {}) {
  const mem = { s: s * 7919 + day, plan }, q = []; let sc = 0, over = 0, time = 0, fige = -1, k = 0; const t0 = performance.now();
  const game = create({ rng: rng(seedOf(day)), fx: new Fx(), snd: muet, vib() {}, pal: GAMES.aiguillage.pal, view, score(v) { sc = v; }, side() {}, end(d) { if (!over) { over = d; fige = sc; } } }), cr = performance.now() - t0;
  if (s === 1) { const e = create({ rng: rng(seedOf(day)), fx: new Fx(), snd: muet, vib() {}, pal: GAMES.aiguillage.pal, view, score() {}, side() {}, end() {} }), v = e.g.net.S[0].st; e.down(200, 360); assert.notEqual(e.g.net.S[0].st, v, 'le premier toucher bascule déjà'); }
  const act = { down: (...a) => lag ? q.push([time + lag, a]) : game.down(...a), up() {}, move() {} }, g = game.g, vus = [0], fautes = Array(10).fill(0), t1 = performance.now(); let e0 = 0, nes = 0, fin0 = 0;
  while (!over && time < 200) { if (k++ % (120 / freq) === 0) bot(game, time, act, mem); while (q.length && q[0][0] <= time) game.down(...q.shift()[1]); game.update(1 / 120); time += 1 / 120; vus[g.st] ??= time; if (g.id > nes) { nes = g.id; assert.ok(!g.shut, 'aucun wagon ne sort une fois le tunnel fermé'); } if (g.errs > e0) { fautes[Math.min(9, Math.floor(time / 7.5))] += g.errs - e0; if (g.shut) fin0 += g.errs - e0; e0 = g.errs; } }
  const ms = (performance.now() - t1) / time / 20; for (let i = 0; i < 180; i++) { game.update(1 / 120); game.down(200, 330); } assert.equal(sc, fige, 'score figé après la fin');
  return { sc, time, cr, ms, st: g.st, livres: g.livres, lost: g.lost, errs: g.errs, longs: g.longs, vus, fautes, claques: g.claques, fin0, tours: g.tours, fete: g.fete, meuh: g.meuh, best: g.best };
}
export const LISTE = {
  hasard: [(game, t, act, mem) => { if (t < (mem.n ?? 0)) return; mem.n = t + 0.6; mem.k = (mem.k ?? 0) + 1; const l = game.g.net.S, s = l[(mem.k * 7 + mem.s) % l.length]; act.down(s.x, s.y); }],
  nul: [nul], moyen: [moyen], bon: [bon], bon80: [bon, { lag: 0.08 }], as: [as], sansboucle: [joue({ boucle: 0 })], vif: [joue({ pace: 0.3, react: 0.2, seen: 2, err: 0, boucle: 0 })],
  // Règles bêtes appliquées à tous, mêmes mains que le bon : un tour de boucle pour chacun ; un tour pour le seul intrus.
  tour: [joue({ boucle: 3 })], intrus: [joue({ boucle: 4 })],
  navette: [(game, t, act, mem) => { const s = game.g.net.S[0]; if (s.spring && !s.st && !s.pend) act.down(s.x, s.y); else if (!s.spring) bon(game, t, act, mem); }],
  presse: [joue({ pace: 0, react: 0, seen: 9, err: 0, boucle: 0 }), { freq: 120 }], martele: [(game, t, act, mem) => { mem.n = (mem.n ?? 0) + 1; act.down(30 + mem.n * 71 % 340, 200 + mem.n * 37 % 400); }], inactif: [() => {}],
};
// Rejoue la même journée en retenant ses choix de boucle : garde le meilleur plan, en change deux à chaque essai.
export function memoire(day, essais = 40) {
  const r = rng(day), bot = joue({ boucle: 5 }), l = []; let top = -1, best = {};
  for (let i = 0; i < essais; i++) { const plan = { ...best }, k = Object.keys(plan); if (i) for (const j of [0, 1]) plan[k[r.int(0, k.length - 1)]] ^= 1; const { sc } = partie(day, bot, { s: i + 1, plan }); if (sc > top) { top = sc; best = plan; } l.push(top); }
  return l;
}
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1], moy = l => l.reduce((a, b) => a + b, 0) / l.length;
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), G = +(process.argv[3] || 4), choix = process.argv[4]?.split(','), M = {};
  for (const [k, [bot, o]] of Object.entries(LISTE)) {
    if (choix && !choix.includes(k)) continue; const J = [], T = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: G }, (_, e) => partie(numDay(dayNum(20261221) + d), bot, { ...o, s: e + 1 })); T.push(...l); J.push(moy(l.map(r => r.sc))); }
    const v = f => T.map(f), m = moy(J), sd = Math.sqrt(moy(J.map(b => (b - m) ** 2))); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(10), 'méd', String(M[k]).padStart(5), `[${Math.min(...v(r => r.sc))}, ${Math.max(...v(r => r.sc))}]`.padEnd(14), '| durée', med(v(r => r.time)).toFixed(0), Math.max(...v(r => r.time)).toFixed(1), '| étape', moy(v(r => r.st + 1)).toFixed(1), '| livrés', moy(v(r => r.livres)).toFixed(1), 'perdus', moy(v(r => r.lost)).toFixed(1), '| trains 1-4', [1, 2, 3, 4].map(i => moy(v(r => r.longs[i])).toFixed(1)).join('/'), '| série', moy(v(r => r.best)).toFixed(0), '| tours', moy(v(r => r.tours)).toFixed(1), 'fautes fin', moy(v(r => r.fin0)).toFixed(2), 'fête', (moy(v(r => +!!r.fete)) * 100).toFixed(0) + '%', '| jours', (sd / m * 100).toFixed(0) + '%', '| create', Math.max(...v(r => r.cr).slice(1)).toFixed(0), 'ms', moy(v(r => r.ms)).toFixed(2));
    if (process.argv[5]) console.log('   fautes', Array.from({ length: 10 }, (_, i) => moy(v(r => r.fautes[i])).toFixed(1)).join(' '), '| étapes à', [1, 2, 3, 4].map(i => { const l = v(r => r.vus[i]).filter(Boolean); return l.length ? moy(l).toFixed(0) : '-'; }).join(' '), '| jours', J.map(x => x.toFixed(0)).join(' '));
    for (const r of T) assert.ok(r.time + 1.6 < 90, `${k} : fin à ${r.time}`);
  }
  if (!choix || choix.includes('memoire')) { const L = Array.from({ length: N }, (_, d) => memoire(numDay(dayNum(20261221) + d))), a = i => moy(L.map(l => l[i - 1])); console.log('mémoire    meilleur score après', [1, 3, 10, 20, 40].map(i => `${i} essais : ${a(i).toFixed(0)}`).join(' | ')); assert.ok(a(20) > a(3) * 1.1, 'on progresse encore après le 3e essai'); }
  if (M.nul && M.bon) assert.ok(M.bon >= M.nul * 3, 'le bon joueur triple le débutant');
  if (M.hasard && M.nul) assert.ok(M.hasard < M.nul * 0.75, 'le hasard reste sous le débutant');
  if (M.sansboucle && M.bon) assert.ok(M.sansboucle < M.bon * 0.6, `mêmes mains sans la boucle : ${(M.sansboucle / M.bon * 100).toFixed(0)} % du bon joueur`);
  if (M.tour && M.bon) assert.ok(M.tour < M.bon * 0.6, `un tour de boucle pour tous : ${(M.tour / M.bon * 100).toFixed(0)} % du bon joueur`);
  if (M.vif && M.bon) assert.ok(M.vif < M.bon * 0.7, `des doigts rapides sans la boucle : ${(M.vif / M.bon * 100).toFixed(0)} % du bon joueur`);
  if (M.as && M.bon) assert.ok(M.as > M.bon * 1.1, 'l’as devance le bon joueur');
}
