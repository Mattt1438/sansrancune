// node test/bots/penalty-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau et vérifie les règles.
import assert from 'node:assert/strict';
import { create, P, BY, droit } from '../../public/games/penalty.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue, motif, recette, trace } from './penalty.mjs';
import moyen from './penalty-moyen.mjs';
import nul from './penalty-nul.mjs';
import as from './penalty-as.mjs';
if (process.env.P) Object.assign(P, JSON.parse(process.env.P));   // essayer un réglage sans toucher au jeu
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, bot, o = {}, lag = 0) {
  const fx = new Fx(), mem = { o }, q = [], act = {}; let sc = 0, fige = -1, over = 0, time = 0;
  const t0 = performance.now(), game = create({ rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.penalty.pal, view, score(n) { sc = n; }, side() {}, end(d) { over ||= d; fige = sc; } }), cr = performance.now() - t0;
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a);
  for (let i = 0; i < 20 * 130 && !over; i++) { bot(game, i / 20, act, mem); for (let k = 0; k < 6 && !over; k++) { while (q.length && q[0][0] <= time) { const [, f, a] = q.shift(); game[f](...a); } game.update(1 / 120); time += 1 / 120; } }
  for (let i = 0; i < 120 * over; i++) game.update(1 / 120); assert.equal(sc, fige, 'score figé dès env.end');
  return { sc, time, cr, over, g: game.g };
}
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
const presse = o => ({ g }, t, act, m) => {        // agit à la première image permise
  m.s ??= 7 + (m.o?.seed || 0); const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647; if (g.fini) return;
  const x = o.hasard ? 200 + (r() - 0.5) * 520 : 200 + (r() - 0.5) * 250, y = o.hasard ? 150 + r() * 360 : 270 + r() * 120; act.down(200, BY); act.move((200 + x) / 2, (BY + y) / 2); act.up(x, y);
};
const tard = ({ g }, t, act) => { if (g.libre() && g.reste < 0.1 && !g.trait) { act.down(200, BY); act.move(260, 420); } };   // attend la dernière seconde, ne relâche jamais
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), G = +(process.argv[3] || 16), choix = process.argv[4]?.split(','), M = {}, bon = {}, CC = [[110, 25, 72], [-110, 25, -72]], C = [[118, 128], [-118, 128], [118, 18], [-118, 18]];
  const L = {
    hasard: [presse({ hasard: 1 })], nul: [nul], moyen: [moyen], bon: [joue(bon)], bon80: [joue(bon), 0.08], as: [as], as80: [as, 0.08], presse: [presse({})], rien: [() => {}], tard: [tard], martele: [({ g }, t, act) => { act.down(200, 500); act.up(200, 500); }],
    droit: [joue({ ...bon, droit: 1 })], effet: [joue({ ...bon, B: 66 })], fond: [joue({ ...bon, vite: 1 })], cote: [joue({ ...bon, cote: 1 })], navette: [joue({ ...bon, nav: C })], navette1: [joue({ ...bon, nav: [C[0]] })], auhasard: [joue({ ...bon, k: 1 })], pire: [joue({ ...bon, pire: 1 })], motifC: [motif(CC)], motifCg: [motif(CC, { gant: 1 })], motifCCD: [motif([...CC, [118, 120, 0], [-110, 25, -72], [110, 25, 72], [-118, 120, 0]])], motifCCDg: [motif([...CC, [95, 25, 0], CC[1], CC[0], [-95, 25, 0]].map(([x, y, b]) => [x, b ? 110 : y, b]), { gant: 1 })], motifCCDb: [motif([[110, 25, -72], [-110, 25, 72], [95, 120, 0]])], motifCD: [motif([CC[0], [-118, 120, 0]])], aveugle: [joue({ ...bon, sans: 'obst but' })],
    recette: [recette()], recSansOct: [recette('oct')], recSansPen: [recette('pen')], recSans2: [recette('pen oct')], sansObst: [joue({ sans: 'obst' })], sansBut: [joue({ sans: 'but' })], sansPen: [joue({ sans: 'pen' })], sansLun: [joue({ sans: 'lun' })], sansGant: [joue({ sans: 'gant' })], sansOct: [joue({ sans: 'oct' })],
  };
  for (const [k, [bot, lag]] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const J = [], T = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: G }, (_, q) => partie(numDay(dayNum(20261221) + d), bot, { seed: 7 + q * 1013 + d * 31 }, lag)); T.push(...l); J.push(l.reduce((a, r) => a + r.sc, 0) / G); }
    const v = f => T.map(f), m = J.reduce((a, b) => a + b) / N, sd = Math.sqrt(J.reduce((a, b) => a + (b - m) ** 2, 0) / N), F = {}; M[k] = med(v(r => r.sc));
    for (const r of T) for (const f in r.g.fautes) F[f] = (F[f] || 0) + r.g.fautes[f];
    const parActe = [0, 1, 2, 3, 4].map(a => Math.round(T.reduce((s, r) => s + r.g.bilan.slice(a * 3, a * 3 + 3).filter(Boolean).length, 0) / T.length / 3 * 100)).join('/');
    console.log(k.padEnd(10), 'médiane', String(M[k]).padStart(5), '|', Math.min(...v(r => r.sc)), 'à', Math.max(...v(r => r.sc)), '| durée', med(v(r => r.time)).toFixed(0), Math.max(...v(r => r.time)).toFixed(1), '| buts', (T.reduce((s, r) => s + r.g.buts, 0) / T.length).toFixed(1), 'par acte %', parActe, '| étoiles', (T.reduce((s, r) => s + r.g.bilan.filter(x => x === 2).length, 0) / T.length).toFixed(1), '| jours', (sd / m * 100).toFixed(0) + '%', '| create', Math.max(...v(r => r.cr).slice(1)).toFixed(1), Object.entries(F).map(([a, b]) => a + ' ' + (b / T.length).toFixed(1)).join(' '));
    for (const r of T) assert.ok(r.over && r.time < 88, `${k} : la partie finit avant 90 s (${r.time})`);
  }
  const V = (a, b, f, s) => { if (M[a] !== undefined && M[b] !== undefined && !f(M[a], M[b])) console.log('RATÉ :', s, a, M[a], b, M[b]); };
  // Gestes ratés : un tapotage, un trait vers le bas ou un geste repris par le téléphone ne tirent pas ; les flèches du clavier, oui.
  const geste = f => { const fx = new Fx(), j = create({ rng: rng(1), fx, snd: muet, vib() {}, pal: GAMES.penalty.pal, view, score() {}, side() {}, end() {} }); f(j); return j.g.phase; }, va = (j, l) => { for (const [x, y] of l) { j.move(x, y); for (let i = 0; i < 6; i++) j.update(1 / 120); } };
  for (const y of [560, 500, 400]) assert.equal(geste(j => { j.down(200, y); j.up(200, y); }), 'vise'); assert.equal(geste(j => { j.down(200, 560); va(j, [[200, 600], [200, 650]]); j.up(200, 650); }), 'vise');
  assert.equal(BY, 555, 'BY est recopié dans penalty.mjs'); assert.equal(geste(j => { j.down(200, 560); va(j, [[210, 480], [220, 400]]); j.cancel(); }), 'vise'); assert.equal(geste(j => { j.down(200, 432); va(j, [[210, 380], [220, 330], [230, 280]]); j.up(230, 280); }), 'vol');
  // Un trait lent, ou commencé pendant la fête, vise le même point qu'un trait normal.
  const vise = (attente, dur, B = 0) => {
    const j = create({ rng: rng(1), fx: new Fx(), snd: muet, vib() {}, pal: GAMES.penalty.pal, view, score() {}, side() {}, end() {} }), av = s => { for (let i = 0; i < Math.round(s * 120); i++) j.update(1 / 120); };
    const tir = (p, d) => { j.down(...p[0]); for (const q of p.slice(1)) { av(d / 30); j.move(...q); } j.up(...p.at(-1)); };
    tir(trace({ tx: 0, ty: 60, B: 0 }, 30), 0.3); while (j.g.phase !== 'fin') j.update(1 / 120); av(attente); const old = j.g.tir; tir(trace({ tx: 100, ty: 100, B }, 30), dur); av(0.5); assert.notEqual(j.g.tir, old, `trait perdu : ${attente} s, ${dur} s`); return j.g.tir;
  };
  // La visée ne saute jamais selon l'endroit où le pouce se pose, et un arc léger face aux lunettes reste un tir droit.
  const lu = p => { const j = create({ rng: rng(1), fx: new Fx(), snd: muet, vib() {}, pal: GAMES.penalty.pal, view, score() {}, side() {}, end() {} }); j.g.k.dort = false; j.down(...p[0]); for (const q of p.slice(1)) { for (let i = 0; i < 3; i++) j.update(1 / 120); j.move(...q); } j.up(...p.at(-1)); return j.g.tir; };
  for (const fin of [[290, 300], [240, 440], [150, 470], [120, 395]]) for (const [ux, uy] of [[0, 1], [-1, 0], [1, 0], [0.7, 0.7]]) for (let d = 0, a; d <= 130; d += 2) { const x0 = 200 + ux * d, y0 = BY + uy * d, q = lu(Array.from({ length: 13 }, (_, i) => [x0 + (fin[0] - x0) * i / 12, y0 + (fin[1] - y0) * i / 12])); assert.ok(q, `trait refusé ${fin} ${d}`); if (a) assert.ok(Math.hypot(q.tx - a.tx, q.ty - a.ty) <= 5, `saut de visée ${fin} ${d} : ${JSON.stringify([a, q])}`); a = q; }
  assert.ok(droit(20, true) && !droit(20, false));
  for (const B of [0, 45]) for (const [a, d] of [[1, 0.3], [1, 1.1], [1, 1.6], [1, 2], [0.03, 0.35], [0.15, 0.35], [0.25, 0.35], [0.3, 0.35], [0.4, 0.35], [0.6, 0.35], [0.1, 0.15]]) { const q = vise(a, d, B); assert.ok(Math.abs(q.tx - 100) < 3 && Math.abs(q.ty - 100) < 3 && Math.abs(q.B - B) < 8, `${a} s, ${d} s, B ${B} : ${JSON.stringify(q)}`); }
  V('aveugle', 'bon', (a, b) => a < b * 0.8, 'ignorer les obstacles coûte'); V('bon', 'nul', (a, b) => a > b * 3, 'bon > 3 × débutant'); V('as', 'bon', (a, b) => a > b * 1.35, 'as nettement devant'); V('hasard', 'nul', (a, b) => a < b * 0.75, 'hasard sous le débutant'); V('bon80', 'bon', (a, b) => a > b * 0.85, 'retard de 80 ms');
  V('droit', 'bon', (a, b) => a < b * 0.67, 'sans effet : un tiers de moins'); V('effet', 'bon', (a, b) => a < b * 0.67, 'toujours le même effet : un tiers de moins'); V('cote', 'bon', (a, b) => a < b * 0.67, 'toujours du même côté'); V('fond', 'bon', (a, b) => a < b, 'toujours à fond'); V('navette', 'bon', (a, b) => a < b * 0.8, 'navette'); V('auhasard', 'bon', (a, b) => a < b * 0.7, 'choisir compte'); for (const k of ['motifC', 'motifCg', 'motifCD']) V(k, 'bon', (a, b) => a < b * 0.8, 'un motif joué sans regarder'); for (const k of ['motifCCD', 'motifCCDb', 'motifCCDg']) V(k, 'bon', (a, b) => a < b * 0.8, 'un motif plus malin');
  V('recette', 'bon', (a, b) => a < b * 0.85, 'la règle en une phrase ne suffit pas'); for (const k of ['recSansOct', 'recSansPen', 'recSans2', 'sansObst', 'sansBut', 'sansPen', 'sansLun', 'sansGant']) V(k, 'bon', (a, b) => a < b * 0.85, 'une information ignorée coûte 15 %'); V('presse', 'bon', (a, b) => a < b * 0.6, 'bâcler');
}
