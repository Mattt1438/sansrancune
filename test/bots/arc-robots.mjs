// node test/bots/arc-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau et vérifie les règles de fin.
// Les seuils se jugent sur 12 jours : `12 3 nul,bon,as`, `12 3 bon,plein,sourd`, `12 6 hasard,presse,inactif,marteau`.
import assert from 'node:assert/strict';
import { create, tableaux, essai } from '../../public/games/arc.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue } from './arc.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
// Presse : tire à la première image permise, vers la cible ou au hasard. Marteau : tape partout sans arrêt. Tient : bande l'arc et ne lâche jamais.
const presse = o => ({ g }, t, act, m) => { m.s ??= m.o?.seed ?? 7; const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647; if (!g.libre()) { m.at = null; return; } m.at ??= t + (o.attente || 0); if (t < m.at) return; m.at = null; const a = o.hasard ? r() * 6.28 : o.angle ?? Math.atan2(g.o.c[1], g.o.c[0]) + (r() + r() - 1) * 0.12, l = 14 + 106 * (o.hasard ? r() : o.force || 0.85), x = 200 - Math.cos(a) * l, y = 560 - Math.sin(a) * l; act.down(200, 560); act.move(x, y); act.up(x, y); };
// Règle simple : toujours la même force, 4 degrés plus haut, 2,5 degrés de correction par cran de vent, sans réfléchir.
const regle = ({ g }, t, act) => { if (!g.libre()) return; const v = g.o.vents[g.w], e = Math.atan2(g.o.c[1], g.o.c[0]), a = e + (-4 - 2.5 * v[1] * Math.sin(v[0] - e)) * Math.PI / 180, x = 200 - Math.cos(a) * 111.5, y = 560 - Math.sin(a) * 111.5; act.down(200, 560); act.move(x, y); act.up(x, y); };
// Correcteur : rate la première flèche tout droit, corrige son angle à la perfection pour ce vent-là, puis rejoue. Doit servir au moins 7 fois sur 10.
export function correcteur(N = 20, p = 0.8) {
  let n = 0, ok = [0, 0]; for (let d = 0; d < N; d++) for (const o of tableaux(rng(seedOf(numDay(dayNum(20261221) + d)))).slice(1, 20)) {
    if (o.k === 'puits' || o.roc) continue; const a0 = Math.atan2(o.c[1], o.c[0]); if (essai(o, a0, p, 1, 0).r === 'but') continue;
    let b = null; for (let a = -40; a <= 40; a += 0.5) { const f = essai(o, a0 + a * Math.PI / 180, p, 1, 0); if (f.r === 'but' && (!b || f.q < b.q)) b = { a, q: f.q }; }
    if (b) { n++; for (const k of [1, 2]) ok[k - 1] += essai(o, a0 + b.a * Math.PI / 180, p, 1, k).r === 'but'; }
  }
  return [n, ok[0] / n, ok[1] / n];
}
const marteau = (G, t, act, m) => { m.s ??= m.o?.seed ?? 7; const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647; act.down(r() * 400, r() * 700); act.move(r() * 400, r() * 700); act.up(r() * 400, r() * 700); };
const tient = (G, t, act, m) => { if (!m.on) { m.on = 1; act.down(200, 500); act.move(140, 580); } };
export function partie(day, bot, o = {}, lag = 0) {
  const fx = new Fx(), mem = { o }, q = [], act = {}, bilan = {}; let sc = 0, over = 0, time = 0, pub = 0, best = 0;
  const t0 = performance.now(), game = create({ rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.arc.pal, view, score(n) { assert.ok(!over, 'score après la fin'); sc = n; }, side() {}, end(d) { over ||= d; } }), cr = performance.now() - t0, g = game.g;
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a);
  let i0 = 0, g0 = 0;
  for (let i = 0; i < 20 * 120 && !over; i++) { bot(game, i / 20, act, mem); for (let k = 0; k < 6 && !over; k++) { while (q.length && q[0][0] <= time) { const [, f, a] = q.shift(); game[f](...a); } game.update(1 / 120); time += 1 / 120; if (g.i !== i0) { const b = bilan[g.L[i0].k] ||= [0, 0, 0]; b[0]++; b[1] += g.L[i0].colle?.some(f => f.on === 'but') || g.L[i0].coupe || g.L[i0].b?.some(q => q.off) ? 1 : 0; b[2] += sc - g0; i0 = g.i; g0 = sc; } } }
  return { sc, time, cr, over, g, bilan };
}
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1], moy = l => l.reduce((a, b) => a + b, 0) / l.length;
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), Q = +(process.argv[3] || 1), choix = process.argv[4]?.split(','), M = {}, detail = process.argv[5], as = { sa: 0.6, sp: 0.012, le: 0.07, vise: 0.8 };
  const L = { hasard: [presse({ hasard: 1, attente: 0.5 })], presse: [presse({})], eclair: [presse({ force: 0.926 })], regle: [regle], colonne: [presse({ angle: -0.75 })], marteau: [marteau], inactif: [() => {}], tient: [tient], nul: [joue({ sa: 6, sp: 0.2, vise: 1.7, su: 0.12, lit: 0 })], moyen: [joue({ sa: 2.8, sp: 0.07, lit: 0.65, le: 0.3, vise: 1.4 })], corrige: [joue({ sa: 2.8, sp: 0.07, lit: 0.65, le: 0.3, vise: 1.4, appr: 0.6 })],
    bon: [joue({})], bon80: [joue({}), 0.08], as: [joue(as)], plein: [joue({ plein: 1 })], fixe: [joue({ fixe: 0.7 })], sourd: [joue({ lit: 0, le: 0 })], vise: [joue({ ...as, style: 1 })], evite: [joue({ ...as, style: -1 })] };
  for (const [k, [bot, lag]] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const J = [], P = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: Q }, (_, q) => partie(numDay(dayNum(20261221) + d), bot, { seed: 7 + q * 1013 + d * 31 }, lag)); P.push(...l); J.push(moy(l.map(r => r.sc))); }
    const v = f => P.map(f), m = moy(J), sd = Math.sqrt(moy(J.map(b => (b - m) ** 2))); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(7), 'médiane', M[k], '|', Math.min(...v(r => r.sc)), 'à', Math.max(...v(r => r.sc)), '| durée', med(v(r => r.time)).toFixed(1), Math.max(...v(r => r.time)).toFixed(1), '| tableaux', med(v(r => r.g.i + 1)), 'touchés', med(v(r => r.g.touches)), 'centres', med(v(r => r.g.centres)), 'série', med(v(r => r.g.best)), 'flèches', med(v(r => r.g.tirs)), 'aïe', moy(v(r => r.g.aie)).toFixed(1), 'concerto', moy(v(r => r.g.concerts)).toFixed(1), 'brochettes', moy(v(r => r.g.enfilades)).toFixed(1), '| jours', (sd / m * 100).toFixed(0) + '%', '| create', Math.max(...v(r => r.cr)).toFixed(1));
    if (detail) { const T = {}; for (const r of P) for (const [k, b] of Object.entries(r.bilan)) { const t = T[k] ||= [0, 0, 0]; b.forEach((x, i) => t[i] += x); } console.log('       ', Object.entries(T).map(([k, b]) => `${k} ${(b[1] / b[0] * 100).toFixed(0)}% ${(b[2] / b[0]).toFixed(0)}pts`).join(', ')); }
    for (const r of P) assert.ok(r.over && r.time < 85, `${k} : la partie finit avant 85 s`);
  }
  if (M.nul && M.hasard != null) assert.ok(M.hasard < M.nul * 0.6, `le hasard vaut ${(M.hasard / M.nul * 100).toFixed(0)} % du débutant`);
  if (M.nul && M.bon) assert.ok(M.bon > M.nul * 3, 'le bon joueur triple le débutant');
  if (M.bon) for (const [k, max] of [['plein', 0.7], ['fixe', 0.72], ['sourd', 0.4], ['presse', 0.6], ['regle', 0.6]]) if (M[k]) { console.log(`${k} vaut ${(M[k] / M.bon * 100).toFixed(0)} % du bon`); assert.ok(M[k] < M.bon * max, k); }
  if (M.moyen && M.eclair) { console.log(`eclair vaut ${(M.eclair / M.moyen * 100).toFixed(0)} % du moyen`); assert.ok(M.eclair < M.moyen * 0.6, 'eclair'); }
  if (choix?.includes('correcteur')) { const [n, a, b] = correcteur(); console.log(`correcteur : ${n} ratés corrigés, ${(a * 100).toFixed(0)} % de touches à la 2e flèche, ${(b * 100).toFixed(0)} % à la 3e sans rien changer`); assert.ok(a > 0.7, 'corriger son tir doit servir'); }
  if (M.vise && M.evite) assert.ok(M.vise > M.evite, 'chercher le concerto rapporte plus que l’éviter');
  // Premier geste éclair, sans un seul `update` : le tir part dès que la corde est tendue, et tapoter plus vite ne le retient pas.
  partie(20261221, (G, t, act, m) => { if (t < 0.5) { G.down(200, 500); G.move(130, 565); G.up(130, 565); } else assert.ok(G.g.tirs > 0, 'le premier geste tire'); });
  // Geste repris par le téléphone : aucun tir. Première touche sans `update` : la visée commence.
  partie(20261221, (G, t, act, m) => { if (!m.x) { m.x = 1; G.down(200, 500); assert.ok(G.g.vise); G.move(140, 560); G.cancel(); assert.ok(!G.g.vise); } if (t > 1) assert.equal(G.g.tirs, 0); });
}
