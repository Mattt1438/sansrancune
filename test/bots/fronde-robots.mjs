// node test/bots/fronde-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau et vérifie les règles d'équilibre.
import { create } from '../../public/games/fronde.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue } from './fronde.mjs';
import { moyen } from './fronde-moyen.mjs';
import { nul } from './fronde-nul.mjs';
import { as } from './fronde-as.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, bot) {          // 60 images par seconde, arrêts sur image comptés comme dans app.js : `time` est le temps à la montre
  const fx = new Fx(), mem = {}, hz = bot.hz || 20; let sc = 0, over = 0, time = 0, alarme = 0, tb = 0;
  const t0 = performance.now(), game = create({ rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.fronde.pal, view, score(n) { sc = Math.max(0, Math.round(n)); }, side() {}, end(d) { over ||= d; } }), cr = performance.now() - t0;
  const act = { down: (x, y) => game.down?.(x, y), move() {}, up: (x, y) => game.up?.(x, y) }, t1 = performance.now();
  for (let i = 0; i < 130 * 60 && !over; i++) {
    if (i % (60 / hz) === 0) { const b = performance.now(); bot(game, i / 60, act, mem); tb += performance.now() - b; }
    time += 1 / 60; if (game.g.danger) alarme++; if (fx.hold > 0) { fx.hold -= 1 / 60; continue; }
    game.update(1 / 120); if (!over) game.update(1 / 120);
  }
  return { sc, time: time + over, over, cr, g: game.g, alarme: alarme / (time * 60), pas: (performance.now() - t1 - tb) / (time * 20) };
}
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
const alea = (s, p) => (g, t, act, m) => { m.s ??= s * 7919; m.s = Math.imul(m.s ^ m.s >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0; if ((m.s >>> 0) / 4294967296 < p) act.down(200, 600); };
const hasard = s => () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0; return (s >>> 0) / 4294967296; };
const a60 = f => Object.assign(f, { hz: 60 });
// Premier aligné : lâche sur la première planète neuve plus haute qui passe dans l'axe, sans rien comparer.
const premier = (s, sig = 0.03) => { const r = hasard(s * 7919); return a60((g0, t, act, m) => {
  const g = g0.g; if (g.phase !== 'orbite') { m.on = null; return; } if (m.on !== g.on) { m.on = g.on; m.t = t; m.e = 0.02 + Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r()) * sig; } if (t - m.t < 0.12) return;
  for (const n of g.ici().n) { if (!g.neuf(n) || n.y > g.on.y - 40) continue; const e = g.retard(n); if (e !== null && e >= m.e - 0.01 && e < m.e + 0.05) return act.down(200, 600); } }); };
// Métronome : tape en rythme sans regarder. Navette : après dix sauts, revient sans fin sur la planète d'avant.
const rythme = (hz, s) => { const r = hasard(s * 7919); let nx = 0.3; return a60((g, t, act) => { if (t >= nx) { act.down(200, 600); nx = t + (0.7 + 0.6 * r()) / hz; } }); };
const navette = s => { const b = joue({ graine: s }); return (g0, t, act, m) => { const g = g0.g; if (g.phase === 'orbite' && g.on !== m.la) { m.av = m.la; m.la = g.on; } if (g.sauts < 10 || !m.av || m.av.casse || m.av.k !== 'p') return b(g0, t, act, m); if (g.phase !== 'orbite') return; const e = g.retard(m.av); if (e === null) return b(g0, t, act, m); if (Math.abs(e) < 0.04) act.down(200, 600); }; };
const L = {
  inactif: () => () => {}, marteau: () => (g, t, act) => { act.down(200, 600); act.up(); }, hasard: s => alea(s, 0.05), presse: () => a60((g, t, act) => act.down(200, 600)), metro1: s => rythme(1, s), metro2: s => rythme(2, s), navette, premier: s => premier(s),
  nul: s => joue({ ...nul, graine: s }), moyen: s => joue({ ...moyen, graine: s }), bon: s => joue({ graine: s }), bon80: s => joue({ lag: 0.08, graine: s }), as: s => joue({ ...as, graine: s }),
  valide: s => joue({ choix: 'hasard', graine: s }), pire: s => joue({ choix: 'pire', graine: s }), pres: s => joue({ choix: 'pres', graine: s }), loin: s => joue({ choix: 'loin', graine: s }), aveugle: s => joue({ voit: 0, graine: s }), sanscanape: s => joue({ canape: false, graine: s }), flou: s => joue({ sig: 0.075, graine: s }),
};
if (process.argv[1] === import.meta.filename) {
  // Le premier toucher, sans aucun update avant lui, lâche Pépin, et il est rattrapé plus haut quel que soit le balancement de départ.
  for (let d = 0; d < 40; d++) for (const u of [-0.3, -0.15, 0, 0.15, 0.3]) {
    const g = create({ rng: rng(seedOf(numDay(dayNum(20261221) + d))), fx: new Fx(), snd: muet, vib() {}, view, score() {}, side() {}, end() {} }); g.g.a += u; g.g.x = Math.cos(g.g.a) * g.g.rad + 200; g.g.y = Math.sin(g.g.a) * g.g.rad;
    g.down(); if (g.g.phase !== 'vol') throw new Error('premier toucher sans effet'); for (let i = 0; i < 240 && g.g.phase === 'vol'; i++) g.update(1 / 120); if (g.g.phase !== 'orbite' || g.g.on.i < 1) throw new Error(`premier saut raté, jour ${d}, écart ${u}`);
  }
  const J = +(process.argv[2] || 12), G = +(process.argv[3] || 16), choix = process.argv[4]?.split(','), M = {};
  for (const [k, f] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const jours = [], R = [];
    for (let d = 0; d < J; d++) { const l = Array.from({ length: G }, (_, q) => partie(numDay(dayNum(20261221) + d), f(7 + q * 101 + d * 31))); R.push(...l); jours.push(l.reduce((a, r) => a + r.sc, 0) / G); }
    const v = f => R.map(f), m = jours.reduce((a, b) => a + b) / J, sd = Math.sqrt(jours.reduce((a, b) => a + (b - m) ** 2, 0) / J), moy = f => v(f).reduce((a, b) => a + b) / R.length; M[k] = med(v(r => r.sc));
    const c = Array(10).fill(0); for (const r of R) c[Math.min(9, r.time / 9 | 0)]++;
    console.log(k.padEnd(8), String(M[k]).padStart(5), `| ${Math.min(...v(r => r.sc))} à ${Math.max(...v(r => r.sc))} | durée ${med(v(r => r.time)).toFixed(1)} max ${Math.max(...v(r => r.time)).toFixed(1)} | jours ${(sd / m * 100).toFixed(0)}% | haut ${moy(r => r.g.haut).toFixed(0)} sauts ${moy(r => r.g.sauts).toFixed(0)} parfaits ${moy(r => r.g.parfaits).toFixed(0)} longs ${moy(r => r.g.longs).toFixed(0)} ratés ${moy(r => r.g.rates).toFixed(1)} tours ${moy(r => r.g.tours).toFixed(1)} chocs ${moy(r => r.g.chocs).toFixed(1)} casses ${moy(r => r.g.casses).toFixed(1)} étoiles ${moy(r => r.g.etoiles).toFixed(0)} canapés ${moy(r => r.g.canapes).toFixed(1)} bandes ${moy(r => r.g.bandes).toFixed(1)} alarme ${(moy(r => r.alarme) * 100).toFixed(0)}% | fins/9s ${c.join(' ')} | avalé par dixième ${Array.from({ length: 10 }, (_, i) => moy(r => (r.g.pertes || []).filter(t => Math.min(9, t / r.time * 10 | 0) === i).length).toFixed(1)).join(' ')} | create ${Math.max(...v(r => r.cr).slice(1)).toFixed(1)} pas ${moy(r => r.pas).toFixed(2)}`);
    if (!R.every(r => r.over && r.time < 90)) { console.log('NON fin avant 90 s', k); process.exitCode = 1; }
  }
  const v = (a, op, b, k, s) => { if (M[a] && M[b]) { const ok = op === '>' ? M[a] > M[b] * k : M[a] < M[b] * k; console.log(ok ? 'ok ' : 'NON', s, (M[a] / M[b]).toFixed(2)); process.exitCode ||= ok ? 0 : 1; } };
  v('sanscanape', '<', 'bon', 0.95, 'évite Octave / bon'); v('bon', '>', 'nul', 3, 'bon / débutant'); v('as', '>', 'bon', 1.2, 'as / bon'); v('bon80', '>', 'bon', 0.8, 'retard 80 ms'); v('hasard', '<', 'nul', 0.75, 'hasard / débutant'); v('marteau', '<', 'nul', 0.75, 'marteau / débutant');
  v('metro1', '<', 'nul', 0.7, 'métronome 1 Hz / débutant'); v('metro2', '<', 'nul', 0.7, 'métronome 2 Hz / débutant'); v('premier', '<', 'bon', 0.6, 'premier aligné / bon'); v('navette', '<', 'bon', 0.6, 'navette / bon');
  v('valide', '<', 'bon', 0.6, 'choix au hasard / bon'); v('pire', '<', 'bon', 0.7, 'pire choix / bon'); v('pres', '<', 'bon', 0.8, 'toujours près / bon'); v('loin', '<', 'bon', 0.95, 'toujours loin / bon'); v('aveugle', '<', 'bon', 0.95, 'ignore les cailloux / bon'); v('flou', '<', 'bon', 0.75, 'sans viser le milieu / bon');
}
