// node test/bots/curling-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau et vérifie les règles.
import assert from 'node:assert/strict';
import { create, P } from '../../public/games/curling.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue, geste } from './curling.mjs';
import moyen from './curling-moyen.mjs';
import nul from './curling-nul.mjs';
if (process.env.P) Object.assign(P, JSON.parse(process.env.P));   // essayer un réglage sans toucher au jeu
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, bot, seed = 0, lag = 0) {
  const fx = new Fx(), mem = { s: 11 + seed * 7919 }, q = [], act = {}; let sc = 0, fige = -1, over = 0, time = 0, glisse = 0, frotte = 0;
  const t0 = performance.now(), game = create({ n: 0, rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.curling.pal, view, score(n) { sc = n; }, side() {}, end(d) { over ||= d; fige = sc; } }), cr = performance.now() - t0;
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a);
  for (let i = 0; i < 20 * 130 && !over; i++) { bot(game, i / 20, act, mem); for (let k = 0; k < 6 && !over; k++) { while (q.length && q[0][0] <= time) { const [, f, a] = q.shift(); game[f](...a); } if (fx.hold > 0) { fx.hold -= 1 / 120; continue; } game.update(1 / 120); time += 1 / 120; if (game.g.phase === 'glisse') { glisse++; if (game.g.effort > 0.05) frotte++; } } }
  for (let i = 0; i < 120 * over; i++) game.update(1 / 120); assert.equal(sc, fige, 'score figé dès env.end');
  return { sc, time, glisse, frotte, cr, over, g: game.g };
}
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1], moy = l => l.reduce((a, b) => a + b, 0) / l.length;
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), G = +(process.argv[3] || 16), choix = process.argv[4]?.split(','), M = {}, bon = { frotte: 1 }, fin = { flou: 4, oeil: 0.06, reac: 0.1, ml: 0.05, ma: 0.012, mq: 0.007, frotte: 1, tol: 4 };
  const hasard = (g, t, act, m) => { const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647; if (t < (m.n || 0)) return; m.n = t + 0.1; if (r() < 0.2) act.up(m.x || 200, m.y || 500); else { m.x = r() * 400; m.y = 300 + r() * 400; if (r() < 0.3) act.down(m.x, m.y); else act.move(m.x, m.y); } };
  const fixe = (spin, d = P.pose) => ({ ...bon, fixe: { x: 0, d, spin } }), clavier = ({ g }, t, act, m) => {   // les flèches, telles que app.js les transmet : un doigt virtuel à 340 px/s
    const n = m.c = (m.c || 0) + 1, x = g.phase === 'glisse' && g.w.me && g.vue && g.vue.z < 795 ? (n % 8 < 4 ? 1 : -1) : 0, y = g.phase === 'vise' && g.t > 0.4 && g.t < 0.95 ? -1 : 0;
    if (!x && !y) { if (m.v) act.up(...m.v); m.v = null; return; } if (!m.v) act.down(...(m.v = [200, 432])); m.v[0] += x * 17; m.v[1] += y * 17; act.move(...m.v); };
  const L = {
    rien: [() => {}], hasard: [hasard], nul: [nul], moyen: [moyen], bon: [joue(bon)], bon80: [joue(bon), 0.08], as: [joue(fin)], as80: [joue(fin), 0.08], presse: [joue({ ...bon, lent: 0, choix: 0, frotte: 2, T: 0.1 })], martele: [({ g }, t, act) => { act.down(200, 560); act.move(200, 470); act.up(200, 470); }], traine: [({ g }, t, act, m) => { if (g.phase === 'vise' && g.lim - g.t < 0.4 && !g.trait) act.down(200, 600); if (g.trait) act.move(200 + Math.random(), 500); }],
    tard: [joue({ ...bon, tard: 1, frotte: 2, choix: 0 })], clavier: [clavier], sansfrotter: [joue({ ...bon, frotte: 0 })], afond: [joue({ ...bon, frotte: 2 })], droit: [joue({ ...bon, droit: 1 })], fort: [joue({ ...bon, fort: 1 })], sansfrappe: [joue({ ...bon, pose: 1 })], centre: [joue({ ...bon, choix: 0 })], fixeG: [joue(fixe(-1))], fixeD: [joue(fixe(1))], navette: [joue(fixe(0, P.frappe))], auhasard: [joue({ ...bon, auhasard: 1 })], aveugle: [joue({ ...bon, malin: 0 })], sanscote: [joue({ ...bon, cote: 0 })], recette: [joue({ ...bon, choix: 2 })], recetteP: [joue({ ...bon, choix: 2, pose: 1 })], fortarrete: [joue({ ...bon, frotte: 3 })], court: [joue({ ...bon, long: 165 })],
    pouce40: [joue({ ...bon, main: 40 })], pouce80: [joue({ ...bon, main: 80 })], pouceG80: [joue({ ...bon, main: -80 })], visee: [joue({ ...bon, ma: 0.05, mq: 0.025, ml: 0.12 })], viseeSans: [joue({ ...bon, ma: 0.05, mq: 0.025, ml: 0.12, cote: 0 })], debout: [joue({ ...bon, debout: 1 })], debout40: [joue({ ...bon, debout: 1, main: 40 })],
  };
  for (const [k, [bot, lag]] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const J = [], T = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: G }, (_, i) => partie(numDay(dayNum(20261221) + d), bot, 7 + i * 1013 + d * 31, lag)); T.push(...l); J.push(moy(l.map(x => x.sc))); }
    const v = f => T.map(f), m = moy(J), sd = Math.sqrt(moy(J.map(x => (x - m) ** 2))); M[k] = med(v(x => x.sc));
    const pp = i => Math.round(100 * moy(v(x => +(x.g.bilan[i] < 108)))), disp = moy(Array.from({ length: N }, (_, d) => { const l = T.slice(d * G, d * G + G).map(x => x.sc), a = moy(l); return Math.sqrt(moy(l.map(x => (x - a) ** 2))) / (a || 1); }));
    console.log(k.padEnd(11), 'méd', String(M[k]).padStart(5), '|', Math.min(...v(x => x.sc)), 'à', Math.max(...v(x => x.sc)), '| durée', med(v(x => x.time)).toFixed(0), Math.max(...v(x => x.time)).toFixed(1), '| dans la maison %', [0, 1, 2, 3, 4, 5].map(pp).join('/'), '| sorties', moy(v(x => x.g.sorties)).toFixed(1), 'dbl', moy(v(x => x.g.doubles)).toFixed(2), 'ko', moy(v(x => x.g.kos || 0)).toFixed(1), 'frotte', (100 * moy(v(x => x.frotte / x.glisse))).toFixed(0) + '%', '| dispersion', (disp * 100).toFixed(0) + '% jours', (sd / m * 100).toFixed(0) + '%', '| create', Math.max(...v(x => x.cr).slice(1)).toFixed(1));
    for (const x of T) assert.ok(x.over && x.time < 89, `${k} : la partie finit avant 90 s (${x.time})`);
  }
  const V = (a, b, f, s) => { if (M[a] !== undefined && M[b] !== undefined && !f(M[a], M[b])) console.log('RATÉ :', s, a, M[a], b, M[b]); };
  V('bon', 'nul', (a, b) => a > b * 3, 'bon > 3 × débutant'); V('as', 'bon', (a, b) => a > b * 1.1, 'as devant'); V('pouce40', 'bon', (a, b) => a >= b * 0.9, 'pouce décalé de 40 px'); for (const k of ['pouce80', 'pouceG80', 'debout40']) V(k, 'bon', (a, b) => a >= b * 0.6, 'pouce décalé de 80 px'); V('recette', 'bon', (a, b) => a < b * 0.8, 'recette écrite d’avance'); V('viseeSans', 'visee', (a, b) => a < b * 0.9, 'frotter d’un côté'); V('bon80', 'bon', (a, b) => a > b * 0.88, 'retard de 80 ms'); V('hasard', 'nul', (a, b) => a < b * 0.75, 'hasard sous le débutant'); V('presse', 'bon', (a, b) => a < b * 0.6, 'bâcler');
  for (const k of ['sansfrotter', 'afond', 'droit', 'fort', 'auhasard']) V(k, 'bon', (a, b) => a <= b * 0.67, 'geste bloqué'); for (const k of ['fixeG', 'fixeD', 'centre', 'navette']) V(k, 'bon', (a, b) => a <= b * 0.6, 'même tir répété');
  // Gestes humains, envoyés tels quels : 160 à 380 px en 0,12 à 0,4 s, à 30, 60 et 120 images par seconde, penchés et arqués au hasard. Le premier lancer doit être jouable.
  const neuf = () => { let n = 0; const G = create({ n: 0, rng: rng(seedOf(20261221)), fx: new Fx(), snd: muet, vib() {}, pal: GAMES.curling.pal, view, score() {}, side() {}, end() {} }); G.passe = s => { for (let i = 0; i < s * 120; i++) G.update(1 / 120); }; return G; };
  const h = rng(4), n = 600; let ok = 0; for (let i = 0; i < n; i++) { const G = neuf(), T = h.range(0.12, 0.4), dt = 1 / h.pick([30, 60, 120]); G.passe(0.3); geste(h.range(160, 380), h.range(-0.35, 0.35), h.range(-0.12, 0.12), T, dt).forEach((p, j, l) => { G[j ? 'move' : 'down'](...p); G.passe(dt); if (j === l.length - 1) G.up(...p); }); const c = G.g.coups[0]; if (c && c.d > 0.8 && c.d < 1.02 && Math.abs(c.x) < 60) ok++; }
  console.log('premier lancer jouable', (100 * ok / n).toFixed(0) + '%'); assert.ok(ok > n * 0.9);
  const coups = (f, G = neuf()) => { f(G); return G.g.coups.length; }, glisse = (G, l) => { l.forEach(p => { G.move(...p); G.passe(0.03); }); };
  assert.equal(coups(G => { G.down(200, 500); G.up(200, 500); }), 0, 'tapotage'); assert.equal(coups(G => { G.down(200, 400); glisse(G, [[200, 500], [200, 600]]); G.up(200, 600); }), 0, 'trait vers le bas'); assert.equal(coups(G => { G.down(200, 540); glisse(G, [[200, 420]]); G.cancel(); }), 0, 'geste repris');
  assert.equal(coups(G => { G.down(200, 540); glisse(G, [[200, 480], [200, 340]]); G.up(200, 340); }), 1, 'trait franc'); assert.equal(coups(G => { G.down(200, 500); glisse(G, [[200, 560], [200, 480], [200, 400]]); G.up(200, 400); }), 1, 'élan vers le bas puis trait');
  assert.equal(coups(G => { G.down(200, 560); glisse(G, [[200, 380]]); G.up(200, 380); G.down(200, 480); while (G.g.phase !== 'vise') { G.move(200 + 30 * Math.sin(G.g.time * 20), 480); G.passe(0.05); } glisse(G, [[200, 470], [200, 400], [200, 300]]); G.up(200, 300); }), 2, 'doigt gardé depuis le frottage');
}
