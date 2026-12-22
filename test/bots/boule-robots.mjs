// node test/bots/boule-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau et vérifie les règles d'équilibre.
import assert from 'node:assert/strict';
import { create } from '../../public/games/boule.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue } from './boule.mjs';
import { moyen } from './boule-moyen.mjs';
import { nul } from './boule-nul.mjs';
import { as } from './boule-as.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, bot) {
  const fx = new Fx(), mem = {}, act = {}, cas = Array(10).fill(0); let sc = 0, over = 0, time = 0, n = 0;
  const t0 = performance.now(), game = create({ rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.boule.pal, view, score(n) { sc = n; }, side() {}, end(d) { over ||= d; } }), cr = performance.now() - t0, tr = [], reg = {}; let inv = 0;
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => game[k](...a);
  const t1 = performance.now(); let tb = 0;
  for (let i = 0; i < 20 * 120 && !over; i++) { const b = performance.now(); bot(game, i / 20, act, mem); tb += performance.now() - b; for (let k = 0; k < 6 && !over; k++) { game.update(1 / 120); time += 1 / 120; } fx.p.length = 0; const c = game.g.chocs + game.g.brules; if (c > n) { cas[Math.min(9, game.g.p / game.g.end * 10 | 0)] += c - n; n = c; } if (i % 100 === 0) tr.push(game.g.r * game.g.zoomAt(game.g.p)); inv += game.g.inv > 0; const q = game.g.phase === 'run' ? game.g.regions.findLast(q => q.a - 520 <= game.g.p)?.n : 'finale'; reg[q] = sc; }
  return { sc, time: time + over, cr, over, g: game.g, cas, tr, reg, inv: inv / (time * 20), pas: (performance.now() - t1 - tb) / (time * 20) };
}
const libre = f => (game, t, act, m) => { if (!m.on) { m.on = 1; m.s = 5; act.down(200, 600); } f(game.g, t, act, m); };
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
const attend = (p, b) => (game, t, act, m) => game.g.p > p && b(game, t, act, m);                    // ne touche à rien, puis joue bien
// Glouton : va droit sur la prise la plus payante, sans jamais regarder les dangers.
const glouton = libre((g, t, act) => { let b = 0, x = g.x; for (const o of g.obs) { const d = o.p - g.p; if (d < 30) continue; if (d > 900) break; if (o.st || o.h > g.r * 2 || o.k === 'gondole') continue; const w = o.v / (200 + d); if (w > b) { b = w; x = o.x; } } act.move(200 + x / 1.3, 600); });
const bon = {}, L = {
  inactif: () => () => {}, marteau: () => (g, t, act) => { act.down(60 + (t * 977) % 280, 600); act.up(); }, hasard: s => libre((g, t, act, m) => { if (t >= (m.n || 0)) { m.n = t + 0.4; m.s = Math.imul(m.s + s, 48271) >>> 0; act.move(200 + (m.s % 240 - 120), 600); } }),
  gauche: () => libre((g, t, act) => act.move(-200, 600)), navette: () => libre((g, t, act) => act.move(200 + 105 * Math.sin(t * 2.6), 600)),
  nul: s => joue({ ...nul, graine: s }), moyen: s => joue({ ...moyen, graine: s }),
  bon: s => joue({ ...bon, graine: s }), bon80: s => joue({ ...bon, lag: 0.08, graine: s }), as: s => joue({ ...as, graine: s }),
  prudent: s => joue({ ...bon, riche: 0, neige: 0, bord: 0, saut: 0, graine: s }), fonceur: s => joue({ ...bon, peur: 0, graine: s }), sansaut: s => joue({ ...bon, saut: -3, graine: s }), sansneige: s => joue({ ...bon, neige: -3, bord: 0, graine: s }), sansbord: s => joue({ ...bon, bord: -4, graine: s }), glouton: () => glouton, tard: s => attend(15200, joue({ ...bon, graine: s })), devie: s => joue({ ...bon, vise: -1, graine: s }),
};
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), G = +(process.argv[3] || 3), choix = process.argv[4]?.split(','), M = {}, JO = {};
  for (const [k, f] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const J = [], P = []; for (let d = 0; d < N; d++) { const l = Array.from({ length: G }, (_, q) => partie(numDay(dayNum(20261221) + d), f(7 + q * 101 + d * 31))); P.push(...l); J.push(l.reduce((a, r) => a + r.sc, 0) / G); }
    const v = f => P.map(f), m = J.reduce((a, b) => a + b) / N, sd = Math.sqrt(J.reduce((a, b) => a + (b - m) ** 2, 0) / N), moy = f => (v(f).reduce((a, b) => a + b) / P.length); M[k] = med(v(r => r.sc)); JO[k] = J;
    console.log(k.padEnd(9), String(M[k]).padStart(6), `| ${Math.min(...v(r => r.sc))} à ${Math.max(...v(r => r.sc))} | durée ${med(v(r => r.time)).toFixed(1)} max ${Math.max(...v(r => r.time)).toFixed(1)} | jours ${(sd / m * 100).toFixed(0)}% | px/5s`, P[0].tr.slice(0, 13).map((_, i) => moy(r => r.tr[i]).toFixed(0)).join(' '), '| régions', ['foret', 'station', 'volcan', 'avalanche', 'village'].reduce(([o, a], k) => { const x = moy(r => r.reg[k]); return [[...o, Math.round((x - a) / moy(r => r.sc) * 100)], x]; }, [[], 0])[0].join(' '), `% clignote ${(moy(r => r.inv) * 100).toFixed(0)}%`, `| fin ${moy(r => r.g.r).toFixed(0)} dist ${moy(r => r.g.dist).toFixed(0)} finale ${(moy(r => r.g.bonus / r.sc) * 100).toFixed(0)}% | frais ${(moy(r => r.g.frais / (r.g.frais + r.g.dame)) * 100).toFixed(0)}% mangés ${moy(r => r.g.mange).toFixed(0)} chocs ${moy(r => r.g.chocs).toFixed(1)} (avalanche ${moy(r => r.g.frappes).toFixed(1)}) lave ${moy(r => r.g.brules).toFixed(1)} sauts ${moy(r => r.g.sauts2).toFixed(1)} cabines ${moy(r => r.g.gond).toFixed(1)} série ${moy(r => r.g.best).toFixed(0)} bord ${moy(r => r.g.bord).toFixed(1)} s | cas ${P[0].cas.map((_, i) => moy(r => r.cas[i]).toFixed(1)).join(' ')} | create ${Math.max(...v(r => r.cr).slice(1)).toFixed(0)} pas ${moy(r => r.pas).toFixed(2)}`);
    for (const r of P) assert.ok(r.over && r.time < 90, `${k} : fin avant 90 s (${r.time.toFixed(1)})`);
  }
  const v = (a, op, b, k, s) => { if (M[a] && M[b]) { const ok = op === '>' ? M[a] > M[b] * k : M[a] < M[b] * k; console.log(ok ? 'ok ' : 'NON', s, (M[a] / M[b]).toFixed(2)); process.exitCode ||= ok ? 0 : 1; } };
  v('bon', '>', 'nul', 3, 'bon / débutant'); v('as', '>', 'bon', 1.12, 'as / bon'); v('bon80', '>', 'bon', 0.85, 'retard 80 ms'); v('hasard', '<', 'nul', 0.75, 'hasard / débutant'); v('navette', '<', 'nul', 1, 'navette / débutant'); v('inactif', '<', 'nul', 0.75, 'inactif / débutant'); v('gauche', '<', 'nul', 0.75, 'bord / débutant'); v('prudent', '<', 'bon', 0.6, 'prudent / bon'); v('fonceur', '<', 'bon', 0.6, 'fonceur / bon'); v('glouton', '<', 'bon', 0.6, 'glouton / bon'); v('tard', '<', 'bon', 0.67, 'joue à partir de la moitié / bon'); v('sansaut', '<', 'bon', 0.97, 'sans tremplin / bon'); v('sansneige', '<', 'bon', 0.97, 'sans neige / bon'); v('devie', '<', 'bon', 0.97, 'sans viser Octave / bon');
  if (JO.inactif && JO.nul) { const m = JO.inactif.map((x, i) => x / M.nul); console.log(Math.max(...m) < 0.8 ? 'ok ' : 'NON', 'inactif / débutant, pire jour', Math.max(...m).toFixed(2), '|', m.map(x => x.toFixed(2)).join(' ')); process.exitCode ||= Math.max(...m) < 0.8 ? 0 : 1; }
}
