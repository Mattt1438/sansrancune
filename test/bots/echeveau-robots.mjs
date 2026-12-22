// node test/bots/echeveau-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau et vérifie les règles de fin et d'écart.
import assert from 'node:assert/strict';
import { create } from '../../public/games/echeveau.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { robot, vue, lit } from './echeveau.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, n, bot, lag = 0) {
  const base = seedOf(day), fx = new Fx(), mem = {}, q = [], act = {}; let sc = 0, over = 0, time = 0, tot = 0, fige = -1; const t0 = performance.now();
  const game = create({ rng: rng(base + n * 7919 >>> 0), base, n, fx, snd: muet, vib() {}, pal: GAMES.echeveau.pal, view, score(v) { assert.ok(fige < 0, 'score figé après la fin'); sc = v; }, side() {}, end(d) { over ||= d; } }), cr = performance.now() - t0;
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => lag ? q.push([time + lag, k, a]) : game[k]?.(...a);
  for (let i = 0; i < 20 * 120 && !over; i++) { bot(game, i / 20, act, mem); const a = performance.now(); for (let k = 0; k < 6 && !over; k++) { while (q.length && q[0][0] <= time) { const [, f, x] = q.shift(); game[f]?.(...x); } fx.update(1 / 120); game.update(1 / 120); time += 1 / 120; } tot += performance.now() - a; }
  fige = sc; for (let k = 0; k < 250; k++) { game.update(1 / 120); if (k % 20 === 0) { game.down(200, 400); game.move(100, 300); game.up(100, 300); } }
  return { sc, time: time + over, cr, over, ms: tot / (time * 20), g: game.g };
}
// Autres têtes, à la vitesse du bon robot.
const bits = x => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
const essais = g => { const V = vue(g.T), [A, B] = lit(g); return V.coups(A, B).map(c => ({ c, q: V.joue(A, B, c) })); };
const hasard = (g, o, r) => { const l = essais(g); return l.length ? r.pick(l).c : null; };
const bacle = (g, o, r) => { const l = r.shuffle(essais(g)); return (l.find(x => x.q.n) || l.sort((a, b) => a.q.g.reduce((t, x) => t + bits(x), 0) - b.q.g.reduce((t, x) => t + bits(x), 0))[0])?.c; };   // le premier déplacement qui libère quelque chose
const pire = (g, o, r) => { const l = r.shuffle(essais(g)); return l.sort((a, b) => a.q.n - b.q.n)[0]?.c; };
const navette = (g, o, r) => { const V = g.nav?.T === g.T && g.cab[g.nav.i].on ? g.nav : g.nav = { T: g.T, i: r.pick(g.cab.filter(c => c.on)).i, e: 1 }; const l = essais(g).filter(x => x.c[0] === V.i && x.c[1] === V.e); return l.length ? l[r.int(0, l.length - 1)].c : hasard(g, o, r); };
const sourd = (g, o, r) => { const z = g.cab.find(c => c.k === 3), v = z?.z; if (z) z.z = 99; const m = o.vrai(g, o, r); if (z) z.z = v; return m; };
// Grand final : ne libère rien tant que tout ne part pas ensemble (faisceau), sauf quand le chrono presse.
function plan(g, W, D) { const V = vue(g.T), [A, B] = lit(g), vus = new Set(); let F = [{ A, B, s: 0, p: null }], best = null;
  for (let d = 0; d < D && F.length; d++) { const N = []; for (const f of F) for (const c of V.coups(f.A, f.B)) { const q = V.joue(f.A, f.B, c), k = q.A + '|' + q.B; if (vus.has(k)) continue; vus.add(k); const m = q.A.filter(a => a >= 0).length, s = f.s + 30 * q.n ** 3, p = f.p || c; if (!m) { if (!best || s - (d + 1) * W > best.v) best = { v: s - (d + 1) * W, c: p }; continue; }
      const l = [...q.g].map(bits), e = l.reduce((a, b) => a + b, 0) / 2; N.push({ A: q.A, B: q.B, s, p, h: s + 30 * m ** 3 - (e - (m - 1)) * 500 }); } F = N.sort((a, b) => b.h - a.h).slice(0, 60); } return best?.c; }
const final = (g, o, r) => g.left < 6 + g.lv ? choisit(g, o, r) : plan(g, 60, g.T.L.par + 3) || choisit(g, o, r);
const presse = ({ g }, t, act, mem) => { mem.r ||= rng(5); if (g.ph !== 'jeu') return; const m = hasard(g, 0, mem.r); if (m) { const [i, e, s] = m; act.down(...g.T.P[g.cab[i].e[e]]); act.move(...g.T.P[s]); act.move(g.T.P[s][0], g.T.P[s][1] + 14); act.up(...g.T.P[s]); } };
const marteau = (game, t, act, mem) => { mem.r ||= rng(9); for (let k = 0; k < 3; k++) { act.down(mem.r() * 400, 230 + mem.r() * 440); act.move(mem.r() * 400, 230 + mem.r() * 440); act.up(200, 400); } };
const tient = ({ g }, t, act, mem) => { if (g.ph === 'jeu' && !g.h) act.down(...g.T.P[g.cab.find(c => c.on).e[1]]); act.move(200 + Math.sin(t) * 150, 420 + Math.cos(t * 1.3) * 180); };
const { choisit } = await import('./echeveau.mjs');
const L = {
  hasard: q => [robot({ choix: hasard, graine: q })], nul: q => [robot({ pas: 3.8, prof: 1, bruit: 9, rate: 0.2, graine: q })], moyen: q => [robot({ pas: 2.7, prof: 1, bruit: 3, rate: 0.04, graine: q })],
  bon: q => [robot({ graine: q })], bon80: q => [robot({ graine: q }), 0.08], as: q => [robot({ pas: 1.35, prof: 3, large: 14, foi: 0.8, bruit: 0.4, graine: q })],
  glouton: q => [robot({ prof: 1, bruit: 0.5, graine: q })], bacle: q => [robot({ choix: bacle, graine: q })], pire: q => [robot({ choix: pire, graine: q })], navette: q => [robot({ choix: navette, graine: q })], sourd: q => [robot({ choix: sourd, vrai: choisit, graine: q })],
  final: q => [robot({ choix: final, graine: q })], vite: q => [robot({ choix: hasard, pas: 0.5, main: 0.2, graine: q })], glouton1: q => [robot({ prof: 1, bruit: 0.5, pas: 1, graine: q })],
  presse: () => [presse], marteau: () => [marteau], tient: () => [tient], inactif: () => [() => {}],
};
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1], moy = l => l.reduce((a, b) => a + b, 0) / l.length;
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), G = +(process.argv[3] || 16), choix = process.argv[4]?.split(','), M = {};
  console.log('robot    médiane    min    max | durée méd  max | tableaux finis | libérés  mieux  décharges  coups | jours | create ms/50 ms');
  for (const [k, f] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const J = [], P = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: G }, (_, q) => partie(numDay(dayNum(20261221) + d), q, ...f(q + d * 31 + 1))); P.push(...l); J.push(med(l.map(r => r.sc))); }
    const v = h => P.map(h), m = moy(J), sd = Math.sqrt(moy(J.map(x => (x - m) ** 2))); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(8), String(M[k]).padStart(6), String(Math.min(...v(r => r.sc))).padStart(6), String(Math.max(...v(r => r.sc))).padStart(6), '|', med(v(r => r.time)).toFixed(1).padStart(6), Math.max(...v(r => r.time)).toFixed(1), '|', [0, 1, 2, 3, 4, 5, 6, 7].map(i => v(r => r.g.faits).filter(x => x === i).length).join('/'), '|', moy(v(r => r.g.libres)).toFixed(1), moy(v(r => r.g.best)).toFixed(1), moy(v(r => r.g.zaps)).toFixed(1), moy(v(r => r.g.stats.length)).toFixed(0), '|', (sd / (m || 1) * 100).toFixed(0) + '%', '|', Math.max(...v(r => r.cr)).toFixed(0), moy(v(r => r.ms)).toFixed(2));
    for (const r of P) assert.ok(r.over && r.time < 90, `${k} : fin en ${r.time.toFixed(1)} s`);
  }
  if (M.nul && M.bon) assert.ok(M.bon >= M.nul * 3, 'le bon joueur triple le débutant');
  if (M.as && M.bon) assert.ok(M.as >= M.bon * 1.2, 'l’as passe nettement devant');
  if (M.bon) for (const k of ['hasard', 'bacle', 'navette', 'pire', 'presse']) if (M[k] !== undefined) assert.ok(M[k] < M.bon * 0.6, `${k} vaut ${(M[k] / M.bon * 100).toFixed(0)} % du bon`);
  if (M.vite && M.nul) assert.ok(M.vite < M.nul, 's’agiter vite au hasard ne bat pas le débutant');
  if (M.sourd && M.bon) assert.ok(M.sourd < M.bon * 0.95, 'ignorer le décompte coûte');
  if (M.bon80) assert.ok(M.bon80 > M.bon * 0.9, 'un retard de 80 ms coûte peu');
}
