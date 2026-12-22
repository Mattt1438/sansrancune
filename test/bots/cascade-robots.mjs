// node test/bots/cascade-robots.mjs [jours] [parties] [robots] : joue sans écran et affiche le tableau et vérifie les règles.
import assert from 'node:assert/strict';
import { create } from '../../public/games/cascade.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joueur, BON, MOYEN, NUL } from './cascade.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, bot, lag = 0) {
  const fx = new Fx(), mem = {}, q = [], act = {}; let sc = 0, over = 0, time = 0;
  const t0 = performance.now(), game = create({ seed: seedOf(day), rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.cascade.pal, view, score(n) { sc = n; }, side() {}, end(d) { over ||= d; } }), cr = performance.now() - t0;
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a);
  const t1 = performance.now();
  for (let i = 0; i < 20 * 130 && !over; i++) { bot(game, i / 20, act, mem); for (let k = 0; k < 6 && !over; k++) { while (q.length && q[0][0] <= time) { const [, f, a] = q.shift(); game[f](...a); } if (fx.hold > 0) fx.hold -= 1 / 120; else game.update(1 / 120); fx.update(1 / 120); time += 1 / 120; } }
  return { sc, time, cr, over, ms: (performance.now() - t1) / time / 20, g: game.g };
}
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1], alea = (s, d) => (game, t, act, m) => { const R = () => (m.s = ((m.s ?? s) * 1103515245 + 12345) % 2147483648) / 2147483648; if (t < (m.n ?? 0)) return; const x = 40 + R() * 320; if (m.b) act.up(x, 400); else act.down(x, 400); m.b = !m.b; m.n = t + d * (0.4 + R()); };
const arrose = d => (game, t, act, m) => { const g = game.g, p = g.p; if (g.ph !== 'jeu' || t < (m.n ?? 0)) return; const l = [...p.sacs.filter(o => !o.ouvert), ...p.portes.filter(o => o.w < 200 && (!o.plein || o.reste)), ...(p.octo && !p.octo.fini && !p.octo.crache ? [p.octo] : [])]; if (!l.length) return; const o = l[(m.k = (m.k ?? -1) + 1) % l.length]; act.down(o.x, 400); act.up(o.x, 400); m.n = t + d; };
export const N = {
  as: [s => joueur({ ec: 4, pense: 0.2, flou: 0.04, lit: 0.2, graine: s })], bon: [s => joueur({ ...BON, graine: s })], bon80: [s => joueur({ ...BON, graine: s }), 0.08],
  moyen: [s => joueur({ ...MOYEN, graine: s })],
  nul: [s => joueur({ ...NUL, graine: s })],
  // Le bon joueur qui ne lit que le plus gros chiffre ; celui qui réagit à « stop » en 200 ms sans jamais anticiper ; le débutant qui balaie sans lever le doigt.
  chiffre: [s => joueur({ ...BON, voit: 0, graine: s })], reflexe: [s => joueur({ ...BON, retard: 0.2, flou: 0.03, graine: s })],
  balaie: [() => (g, t, act, m) => { if (!m.f) { act.down(200, 400); m.f = 1; } act.move(200 + 150 * Math.sin(t * 2.4), 400); }],
  hasard: [s => alea(s, 0.5)], pire: [s => joueur({ ...BON, sait: -1, graine: s })], tire: [s => joueur({ ...BON, sait: 0, graine: s })], sansscie: [s => joueur({ ...BON, scie: 0, graine: s })], sanssuivre: [s => joueur({ ...BON, suit: 0, graine: s })], sansdose: [s => joueur({ ...BON, dose: 0, reac: 99, graine: s })], sansoct: [s => joueur({ ...BON, oct: 0, graine: s })],
  bacle: [() => (g, t, act, m) => { if (g.g.ph !== 'jeu') { m.f = 0; return; } if (!m.f) { const o = g.g.p.portes.filter(o => o.w < 200).sort((a, b) => b.m - a.m)[0]; act.down(o.x, 400); act.up(o.x, 400); m.f = 1; } }],
  // Arroseur : tape chaque cible encore ouverte à tour de rôle, sans doser, sans choisir et sans regarder la scie.
  arrose: [() => arrose(0.3)], arrose45: [() => arrose(0.45)],
  milieu: [() => (g, t, act) => { if (g.g.ph === 'jeu' && !g.g.ouvert) { act.down(200, 400); act.up(200, 400); } }],
  inactif: [() => (g, t, act, m) => { if (!m.f) { act.down(200, 400); act.up(200, 400); m.f = 1; } }], tenu: [() => (g, t, act, m) => { if (!m.f) { act.down(200, 400); m.f = 1; } }], marteau: [() => (g, t, act, m) => { (m.b = !m.b) ? act.down(200, 400) : act.up(200, 400); }],
};
if (process.argv[1] === import.meta.filename) {
  const J = +(process.argv[2] || 12), K = +(process.argv[3] || 3), choix = process.argv[4]?.split(','), M = {}, P = {};
  for (const [k, [bot, lag]] of Object.entries(N)) {
    if (choix && !choix.includes(k)) continue; const jours = [], L = [];
    for (let d = 0; d < J; d++) { const l = Array.from({ length: K }, (_, q) => partie(numDay(dayNum(20261221) + d), bot(7 + q * 1013 + d * 31), lag)); L.push(...l); jours.push(med(l.map(r => r.sc))); }
    const m = jours.reduce((a, b) => a + b) / J, sd = Math.sqrt(jours.reduce((a, b) => a + (b - m) ** 2, 0) / J), v = f => L.map(f), moy = f => v(f).reduce((a, b) => a + b) / L.length, pct = f => Math.round(100 * moy(r => +!!f(r)));
    M[k] = med(v(r => r.sc)); P[k] = [0, 1, 2, 3, 4].map(i => pct(r => r.g.bilans[i]?.n >= r.g.bilans[i]?.cap)); for (const r of L) assert.ok(r.over && r.time < 85, `${k} : la partie finit avant 85 s`);
    console.log(k.padEnd(10), 'méd', med(v(r => r.sc)), `[${Math.min(...v(r => r.sc))}..${Math.max(...v(r => r.sc))}]`, 'écart', (sd / m * 100).toFixed(1) + '%', '| durée', med(v(r => r.time)).toFixed(0), Math.max(...v(r => r.time)).toFixed(0), L.every(r => r.over) ? '' : 'PAS FINI', '| ×', [0, 1, 2, 3, 4].map(i => moy(r => r.g.bilans[i]?.m || 0).toFixed(1)).join(' '), '| pleins %', P[k].join(' '), '| vidage forcé %', [0, 1, 2, 3, 4].map(i => pct(r => r.g.bilans[i]?.force)).join(' '), '| atchoum p2, partie', pct(r => r.g.bilans[1]?.atchoum), pct(r => r.g.bilans.some(b => b.atchoum)), '|', 'pic', Math.max(...v(r => r.g.pic)), 'mordues', moy(r => r.g.perdues).toFixed(0), 'dont scie', moy(r => r.g.sciees).toFixed(0), '| piles', moy(r => r.g.piles).toFixed(1), 'ratées', moy(r => r.g.rates).toFixed(1), '|', 'queue', moy(r => r.g.queue).toFixed(1), '| ms', moy(r => r.ms).toFixed(2), 'create', Math.max(...v(r => r.cr)).toFixed(1));
  }
  if (M.bon && M.nul) assert.ok(M.bon > M.nul * 3, 'le bon joueur triple le débutant');
  if (M.nul && M.hasard) assert.ok(M.hasard < M.nul * 0.78, 'le hasard reste sous le débutant');
  for (const k of ['bacle', 'sansdose', 'pire', 'arrose', 'arrose45', 'tire', 'chiffre', 'sansoct']) if (M.bon && M[k]) assert.ok(M[k] < M.bon * 0.66, `${k} : doser et choisir doit compter`);
  for (const k of ['bon', 'as']) if (P[k]) assert.ok(P[k].every(v => v >= (k === 'as' ? 70 : 30)) && (k === 'as' || P[k].every(v => v <= 90)), `${k} : chaque cuve est un vrai objectif (${P[k]})`);
  // Mêmes gestes, même score. Le premier toucher change l'état sans aucun update. Un geste repris par le téléphone n'ouvre pas la trappe.
  assert.equal(partie(20261221, N.bon[0](7)).sc, partie(20261221, N.bon[0](7)).sc);
  const j = create({ seed: 1, rng: rng(1), fx: new Fx(), snd: muet, vib() {}, view, score() {}, side() {}, end() {} });
  j.down(90, 400); assert.ok(j.g.tient && j.g.cible === 90); j.cancel(); assert.ok(!j.g.tient && !j.g.ouvert); j.down(90, 400); j.up(90, 400); assert.ok(j.g.ouvert);
  // Un coup joué pendant la descente part à l'arrivée, à l'endroit visé.
  while (j.g.ph !== 'descend') j.update(1 / 120); while (j.g.pt < 0.8) j.update(1 / 120); j.down(80, 400); j.up(80, 400); for (let i = 0; i < 90; i++) j.update(1 / 120); assert.ok(j.g.ph === 'jeu' && j.g.ouvert && j.g.cible === 80 && j.g.verse > 0, 'coup gardé pendant la descente');
}
