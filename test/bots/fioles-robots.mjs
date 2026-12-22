// node test/bots/fioles-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau et vérifie les règles de fin et d'écart.
import assert from 'node:assert/strict';
import { create, verse, soluble, passe } from '../../public/games/fioles.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue, libres } from './fioles.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, n, bot, lag = 0) {
  const base = seedOf(day), fx = new Fx(), mem = {}, q = [], act = {}; let sc = 0, over = 0, time = 0, tot = 0, pire = 0;
  const t0 = performance.now(), game = create({ rng: rng(base + n * 7919 >>> 0), base, n, fx, snd: muet, vib() {}, pal: GAMES.fioles.pal, view, score(v) { assert.ok(!over || v === sc, 'score figé après la fin'); sc = v; }, side() {}, end(d) { over ||= d; } }), cr = performance.now() - t0;
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => lag ? q.push([time + lag, k, a]) : game[k]?.(...a);
  for (let i = 0; i < 20 * 120 && !over; i++) { bot(game, i / 20, act, mem); const a = performance.now(); for (let k = 0; k < 6 && !over; k++) { while (q.length && q[0][0] <= time) { const [, f, x] = q.shift(); game[f]?.(...x); } fx.update(1 / 120); game.update(1 / 120); time += 1 / 120; } const d = performance.now() - a; tot += d; pire = Math.max(pire, d); }
  for (let k = 0; k < 240; k++) game.update(1 / 120);   // l'animation finale ne doit rien casser
  return { sc, time: time + over, cr, over, ms: tot / (time * 20), pire, g: game.g };
}
// Autres têtes, à la même vitesse que le bon robot.
const hasard = (g, o, r) => { const l = libres(g); return l.length && [0, ...l[Math.floor(r() * l.length)]]; };
const pire = (g, o, r) => { const l = libres(g).map(([i, j]) => { const t = g.s.slice(); verse(t, i, j, passe(t, i, j)); return [soluble(t, new Set(), new Set()) ? 1 : 0, i, j]; }); return l.sort((a, b) => a[0] - b[0] || r() - 0.5)[0]; };
const court1 = (g, o, r) => { const l = libres(g); return [0, ...(l.find(c => !c[3]) || l[0] || [])]; };   // bâcle : le premier versement permis
const navette = (g, o, r) => { const h = g.hist.at(-1); if (h && g.permis(h.j, h.i)) return [0, h.j, h.i]; const l = libres(g).filter(c => c[3]); return l.length ? [0, ...l[0]] : hasard(g, o, r); };
const presse = ({ g }, t, act, mem) => { mem.r ||= rng(5); if (g.ph !== 'jeu') return; const m = hasard(g, 0, mem.r); if (m) { act.down(g.V[m[1]].x, g.V[m[1]].y - 40); act.down(g.V[m[2]].x, g.V[m[2]].y - 40); } };
const marteau = (game, t, act, mem) => { mem.r ||= rng(9); for (let k = 0; k < 3; k++) act.down(mem.r() * 400, 280 + mem.r() * 440); };
const retour = ({ g }, t, act, mem) => { mem.r ||= rng(4); if (g.hist.length) return act.down(62, 682); const m = hasard(g, 0, mem.r); if (m && g.ph === 'jeu') { act.down(g.V[m[1]].x, g.V[m[1]].y - 40); act.down(g.V[m[2]].x, g.V[m[2]].y - 40); } };
const bon = { pas: 1.15, prof: 3, bruit: 1.2, sert: 5, regarde: 1.1 }, RAPIDE = { pas: 0.8, prof: 2, bruit: 2.5, sert: 5, regarde: 0.5 };
const L = {
  hasard: q => [joue({ ...bon, choix: hasard, graine: q })], nul: q => [joue({ pas: 2.4, prof: 1, bruit: 5, sert: 0, regarde: 2.2, graine: q })], moyen: q => [joue({ pas: 1.7, prof: 1, bruit: 2.5, sert: 2, regarde: 1.6, graine: q })],
  bon: q => [joue({ ...bon, graine: q })], bon80: q => [joue({ ...bon, graine: q }), 0.08], as: q => [joue({ pas: 0.8, prof: 4, bruit: 0.2, sert: 6, regarde: 0.7, graine: q })],
  sourd: q => [joue({ ...bon, sert: 0, graine: q })], pire: q => [joue({ ...bon, choix: pire, graine: q })], bacle: q => [joue({ ...bon, choix: court1, graine: q })], navette: q => [joue({ ...bon, choix: navette, graine: q })],
  vite: q => [joue({ ...bon, choix: hasard, pas: 0.35, regarde: 0.3, graine: q })], lent: q => [joue({ pas: 2.4, regarde: 2.2, choix: hasard, graine: q })],
  lit8: q => [joue({ ...RAPIDE, graine: q })], sourd8: q => [joue({ ...RAPIDE, sert: 0, graine: q })], lit6: q => [joue({ ...RAPIDE, pas: 0.6, graine: q })], sourd6: q => [joue({ ...RAPIDE, pas: 0.6, sert: 0, graine: q })],
  sprint: q => [joue({ pas: 0.6, prof: 1, bruit: 2.5, sert: 0, regarde: 0.5, graine: q })],
  presse: () => [presse], marteau: () => [marteau], retour: () => [retour], inactif: () => [() => {}],
};
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1], moy = l => l.reduce((a, b) => a + b, 0) / l.length;
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), G = +(process.argv[3] || 16), choix = process.argv[4]?.split(','), M = {};
  console.log('robot    médiane    min    max | durée méd  max | paillasses  parfaites servies/com. fautes booms | jours | create  ms/50 ms  pire');
  for (const [k, f] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const J = [], P = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: G }, (_, q) => partie(numDay(dayNum(20261221) + d), q, ...f(q + d * 31 + 1))); P.push(...l); J.push(med(l.map(r => r.sc))); }
    const v = h => P.map(h), m = moy(J), sd = Math.sqrt(moy(J.map(x => (x - m) ** 2))); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(8), String(M[k]).padStart(6), String(Math.min(...v(r => r.sc))).padStart(6), String(Math.max(...v(r => r.sc))).padStart(6), '|', med(v(r => r.time)).toFixed(1).padStart(6), Math.max(...v(r => r.time)).toFixed(1), '|', med(v(r => r.g.faits)), `(${Math.min(...v(r => r.g.faits))} à ${Math.max(...v(r => r.g.faits))})`, moy(v(r => r.g.parfaits)).toFixed(1), moy(v(r => r.g.servis)).toFixed(1), moy(v(r => r.g.fautes)).toFixed(1), moy(v(r => r.g.booms)).toFixed(1), '|', (sd / (m || 1) * 100).toFixed(0) + '%', '|', Math.max(...v(r => r.cr)).toFixed(0), moy(v(r => r.ms)).toFixed(2), Math.max(...v(r => r.pire)).toFixed(0));
    for (const r of P) assert.ok(r.over && r.time < 90, `${k} : fin en ${r.time.toFixed(1)} s`);
  }
  if (M.nul && M.bon) assert.ok(M.bon >= M.nul * 3, 'le bon joueur triple le débutant');
  if (M.as && M.bon) assert.ok(M.as >= M.bon * 1.2, 'l’as passe nettement devant');
  if (M.bon) for (const k of ['hasard', 'bacle', 'navette', 'pire', 'vite', 'presse', 'sprint', 'sourd']) if (M[k] !== undefined) assert.ok(M[k] < M.bon * 0.6, `${k} vaut ${(M[k] / M.bon * 100).toFixed(0)} % du bon`);
  for (const k of ['8', '6']) if (M['lit' + k] && M['sourd' + k]) { const p = M['sourd' + k] / M['lit' + k]; console.log(`à 0,${k} s, ignorer les commandes garde ${(p * 100).toFixed(0)} %`); assert.ok(p < 0.7, 'lire les commandes doit compter à toute vitesse'); }
  if (M.bon80) assert.ok(M.bon80 > M.bon * 0.9, 'un retard de 80 ms coûte peu');
}
