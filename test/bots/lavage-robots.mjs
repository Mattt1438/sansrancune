// node test/bots/lavage-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau d'équilibrage et vérifie les règles.
import assert from 'node:assert/strict';
import { create } from '../../public/games/lavage.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue } from './lavage.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, bot, { lag = 0, freq = 20 } = {}) {
  const fx = new Fx(), mem = {}, q = [], act = {}; let sc = 0, over = 0, fige = -1, time = 0, k = 0; const t0 = performance.now();
  const game = create({ rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.lavage.pal, view, score(n) { sc = n; }, side() {}, end(d) { if (!over) { over = d; fige = sc; } } }), cr = performance.now() - t0, g = game.g;
  for (const f of ['down', 'move', 'up']) act[f] = (...a) => lag ? q.push([time + lag, f, a]) : game[f](...a);
  const t1 = performance.now();
  while (!over && time < 120) { if (k++ % (120 / freq) === 0) bot(game, time, act, mem); while (q.length && q[0][0] <= time) { const [, f, a] = q.shift(); game[f](...a); } fx.hold = 0; game.update(1 / 120); time += 1 / 120; }
  const ms = (performance.now() - t1) / time / 20; for (let i = 0; i < over * 120; i++) { game.down(200, 380); game.update(1 / 120); } assert.equal(sc, fige, 'score figé après la fin');
  return { sc, time: time + over, cr, ms, g };
}
const lignes = (v, pas, malin) => (o, t, a, m) => {                                    // balaie toute la zone en lignes, sans regarder
  const L = 300, n = Math.floor(t * v / L), u = t * v / L % 1, x = 50 + (n % 2 ? 1 - u : u) * L, y = 140 + n * pas % 330;
  if (malin && o.g.p < 0.25) { a.up(); m.w = t + 0.7; m.on = 0; } if (t < (m.w || 0)) return;
  if (malin && o.pct() >= 0.9) { if (m.on) a.up(); m.on = 0; a.down(343, 608); return; }
  if (!m.on) { a.down(x, y + 70); m.on = 1; } else a.move(x, y + 70);
};
const cligne = (o, pose, leve, s) => { const b = joue({ ...o, souffle: -1, seed: s }); return (g, t, a, m) => { if (Math.round(t * 20) % (pose + leve) < pose) return b(g, t, a, m); if (m.on) a.up(m.x || 200, 300); m.on = 0; }; };   // clignote du pouce, par pas de 50 ms
const B = {}, NUL = { v: 300, lent: 260, err: 26, souffle: 0.02, savon: 35, chat: 0, limace: 0, pause: 0.5, fin: 100 }, L = {
  inactif: () => () => {}, marteau: () => (o, t, a) => Math.round(t * 20) % 4 ? a.up(200, 380) : a.down(200, 380), fixe: () => (o, t, a) => a.down(200, 380),
  hasard: s => { const r = rng(s); return (o, t, a, m) => { if (t < (m.n || 0)) return; m.n = t + 0.25; if (r() < 0.2) a.up(); else a[m.on ? 'move' : 'down'](r.range(20, 380), r.range(180, 680)); m.on = 1; }; },
  lignes: () => lignes(420, 36, 0), lignes90: () => lignes(420, 36, 1), lignesLent: () => lignes(190, 40, 1),
  nul: s => joue({ ...NUL, seed: s }),
  moyen: s => joue({ v: 380, lent: 130, err: 13, souffle: 0.12, pause: 0.25, fin: 100, seed: s }),
  bon: s => joue({ ...B, seed: s }), bon80: s => joue({ ...B, seed: s }), ...Object.fromEntries([[4, 1], [4, 2], [2, 2]].map(([p, l]) => ['cligne' + p + l, s => cligne(B, p, l, s)])), moyenCligne: s => cligne({ v: 380, lent: 130, err: 13, pause: 0.25, fin: 100 }, 4, 1, s), nulCligne: s => cligne(NUL, 4, 2, s), as: s => joue({ v: 680, lent: 230, err: 3, souffle: 0.27, pause: 0.05, taux: 115, seed: s }),
  pire: s => joue({ ...B, fin: (g, k) => k.nickel >= 300 + k.croutes * 150 ? 90 : 100, seed: s }), moyen90: s => joue({ v: 380, lent: 130, err: 13, souffle: 0.12, pause: 0.25, fin: 90, seed: s }), nulSavon: s => joue({ ...NUL, savon: 2, seed: s }), nulSansSavon: s => joue({ ...NUL, savon: 0, seed: s }), nulCollé: s => joue({ ...NUL, souffle: -1, seed: s }),
  ...Object.fromEntries([1, 2, 3].map(n => ['croûtes' + n, s => joue({ ...B, fin: (g, k, m) => m.vues <= n ? 100 : 90, seed: s })])),   // étiquettes : une seule règle, lue à l'arrivée
  ...Object.fromEntries([500, 700, 900, 1100].map(n => ['prime' + n, s => joue({ ...B, fin: (g, k, m) => m.prime0 >= n ? 100 : 90, seed: s })])),
  pileface: s => { const r = rng(s + 5); return joue({ ...B, fin: () => r() < 0.5 ? 90 : 100, seed: s }); },
  presse: s => joue({ v: 900, lent: 900, err: 8, pause: 0, fin: 90, seed: s }),
  toujours90: s => joue({ ...B, fin: 90, seed: s }), toujours100: s => joue({ ...B, fin: 100, seed: s }), collé: s => joue({ ...B, souffle: -1, seed: s }), sansSavon: s => joue({ ...B, savon: 0, seed: s }), sansChat: s => joue({ ...B, chat: 0, seed: s }), sansLimaceDuTout: s => joue({ ...B, limace: -1, seed: s }), sansLimace: s => joue({ ...B, limace: 0, seed: s }), agité: s => joue({ ...B, agite: 45, seed: s }), toujoursLent: s => joue({ ...B, v: 150, seed: s }),
};
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1], moy = l => l.reduce((a, b) => a + b, 0) / l.length;
if (process.argv[1] === import.meta.filename) {
  { const g = create({ rng: rng(1), fx: new Fx(), snd: muet, vib() {}, pal: {}, view, score() {}, side() {}, end() {} }); g.down(200, 380); assert.ok(g.g.on && g.g.y === 310, 'le premier toucher ouvre le jet sans attendre'); }
  const D = +(process.argv[2] || 12), G = +(process.argv[3] || 4), choix = process.argv[4]?.split(','), M = {};
  for (const [k, f] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const J = [], P = [];
    for (let d = 0; d < D; d++) { const l = Array.from({ length: G }, (_, q) => partie(numDay(dayNum(20261221) + d), f(7 + q * 1013 + d * 31), k === 'bon80' ? { lag: 0.08 } : k === 'presse' || k === 'marteau' ? { freq: 60 } : {})); P.push(...l); J.push(moy(l.map(r => r.sc))); }
    const v = f => P.map(f), m = moy(J), sd = Math.sqrt(moy(J.map(x => (x - m) ** 2))); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(12), 'méd', String(M[k]).padStart(5), 'moy', m.toFixed(0).padStart(5), `[${Math.min(...v(r => r.sc))}, ${Math.max(...v(r => r.sc))}]`.padEnd(14), '| durée', med(v(r => r.time)).toFixed(0), Math.max(...v(r => r.time)).toFixed(1), '| livrés', moy(v(r => r.g.livres)).toFixed(1), 'nickel', moy(v(r => r.g.nickels)).toFixed(1), 'ratés', moy(v(r => r.g.rates)).toFixed(1), 'chat', moy(v(r => r.g.reveils)).toFixed(1), 'limaces', moy(v(r => r.g.limaces)).toFixed(1), 'or', moy(v(r => r.g.ors)).toFixed(1), 'trésor', moy(v(r => r.g.tresors)).toFixed(1), 'colle', moy(v(r => r.g.colles)).toFixed(1), 'forcés', moy(v(r => r.g.forces)).toFixed(1), '| jours', (sd / m * 100).toFixed(0) + '%', '| create', Math.max(...v(r => r.cr)).toFixed(1), 'ms', moy(v(r => r.ms)).toFixed(3));
    for (const r of P) assert.ok(r.time < 90, `${k} : fin à ${r.time}`);
  }
  if (M.nul && M.bon) assert.ok(M.bon >= M.nul * 3, 'le bon joueur triple le débutant');
  if (M.hasard && M.nul) assert.ok(M.hasard < M.nul, 'le hasard reste sous le débutant');
  if (M.lignes90 && M.bon) assert.ok(Math.max(M.lignes, M.lignes90, M.lignesLent) < M.bon * 0.6, 'balayer en lignes reste loin du bon joueur');
  const perd = (k, part) => { if (M[k] !== undefined && M.bon) assert.ok(M[k] < M.bon * (1 - part), `${k} doit perdre au moins ${part * 100} %`); };
  perd('collé', 0.33); perd('sansSavon', 0.33); perd('croûtes1', 0.05); perd('croûtes2', 0.01); for (const n of [500, 700, 900, 1100]) perd('prime' + n, 0.05); for (const k of ['cligne41', 'cligne42', 'cligne22']) perd(k, 0.05); perd('sansChat', 0.08); perd('sansLimace', 0.04); perd('pire', 0.15);
  if (M.moyenCligne && M.moyen) assert.ok(M.moyenCligne < M.moyen, 'clignoter du pouce ne bat pas le joueur moyen'); if (M.nulCligne && M.nul) assert.ok(M.nulCligne < M.nul, 'ni le débutant');
  if (M.toujours90 && M.bon) assert.ok(Math.max(M.toujours90, M.toujours100) < M.bon, 'choisir bat les deux habitudes');
}
