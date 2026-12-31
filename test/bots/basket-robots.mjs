// Mesure des réglages : node test/bots/basket-robots.mjs [jours] [parties par jour] [robot,robot…]
import { create, cercleY } from '../../public/games/basket.js';
import { rng, STEP } from '../../public/core.js';
import { joue, bientot } from './basket.mjs';
import moyen from './basket-moyen.mjs';
import as from './basket-as.mjs';
import { suit } from './basket-nul.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(seed, bot, sans, max = 110) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(seed), base: seed, n: 0, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = Math.round(n); }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: rien, up: rien }, mem = {}, dix = Array(9).fill(0); let bas = 0, t = 0, k = 0; if (sans) G.g.paniers.forEach(sans);
  while (!fini && t < max) { if (k++ % 6 === 0 && !over) bot(G, t, act, mem); const s = score; G.update(STEP); if (!over) { t += STEP; if (G.g.chrono < 4) bas += STEP; dix[Math.min(8, Math.floor(t / 10))] += score - s; } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix, bas };
}
const rythme = p => (G, t, act, mem) => { if (t > (mem.n ??= 0.2 + Math.random() * p)) { act.down(200, 560); mem.n = t + p; } };
const hasard = (a, b) => (G, t, act, mem) => { if (t > (mem.n || 0)) { act.down(200, 560); mem.n = t + a + Math.random() * (b - a); } };
// Doigt nerveux : une tape sur cinq part en double, 80 ms plus tard
const double = bot => (G, t, act, mem) => { if (mem.d && t >= mem.d) { mem.d = 0; act.down(200, 560); } bot(G, t, { down: (x, y) => { act.down(x, y); if (Math.random() < 0.2) mem.d = t + 0.08; }, move: rien, up: rien }, mem); };
const orange = p => { p.k = 'orange'; };
// [robot, ce qu'on retire du jeu]
export const ROBOTS = {
  as: [as], bon: [joue()], moyen: [moyen], nul: [suit()], retard80: [joue({ lag: 0.08 })], retard40: [joue({ lag: 0.04 })],
  double: [double(joue())],
  auhasard: [joue({ choix: 'hasard' })], sansnet: [joue({ net: 0 })], evitor: [joue({ or: -0.5 })], recette: [suit({ delai: 0.05, pause: 0.15, marge: 30, bruit: 0 })],
  metro35: [rythme(0.35)], metro50: [rythme(0.5)], metro60: [rythme(0.6)], metro70: [rythme(0.7)], metro75: [rythme(0.75)], metro80: [rythme(0.8)], metro85: [rythme(0.85)], metro90: [rythme(0.9)], metro110: [rythme(1.1)],
  hasard: [hasard(0.2, 1.2)], hasardV: [hasard(0.2, 0.5)], martele: [(G, t, act) => act.down(200, 560)], inactif: [rien], uneTape: [(G, t, act, m) => { if (!m.f) { m.f = 1; act.down(200, 560); } }],
  'sans quille': [joue(), p => { if (p.k === 'quille') orange(p); }], 'sans plage': [joue(), p => { if (p.k === 'plage') { orange(p); p.l -= 7; } }], 'sans mobile': [joue(), p => { p.a = 0; }], 'sans octave': [joue(), p => { p.oct = false; }], 'sans or': [joue(), p => { p.or = null; }],
  'aveugle octave': [joue({ voit: (p, t) => ({ ...bientot(p, t), oct: false }) })],
  'aveugle balles': [joue({ voit: (p, t) => ({ ...bientot(p, t), k: 'orange' }) })], 'aveugle mobile': [joue({ voit: (p, t) => ({ ...p, a: 0, y: cercleY(p, t) }) })],
};
if (process.argv[1]?.endsWith('basket-robots.mjs')) {
  const J = +(process.argv[2] || 12), N = +(process.argv[3] || 4), noms = process.argv[4]?.split(',') || Object.keys(ROBOTS), q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
  for (const nom of noms) {
    const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 7919, ...ROBOTS[nom])); R.push(...l); jours.push(l.reduce((s, r) => s + r.score, 0) / N); }
    const S = R.map(r => r.score).sort((a, b) => a - b), D = R.map(r => r.t).sort((a, b) => a - b), m = f => R.reduce((s, r) => s + f(r), 0) / R.length, mj = m(r => r.score), et = Math.sqrt(jours.reduce((s, v) => s + (v - mj) ** 2, 0) / J);
    console.log(nom.padEnd(14), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(D, 0.1).toFixed(0), q(D, 0.5).toFixed(0), 'max', D.at(-1).toFixed(0), '| paniers', m(r => r.g.i).toFixed(1), 'nets', (m(r => r.g.nets) / Math.max(0.01, m(r => r.g.i)) * 100).toFixed(0) + '%', 'banques', m(r => r.g.banques || 0).toFixed(1), 'or', m(r => r.g.ors).toFixed(1), 'contres', m(r => r.g.contres).toFixed(1), 'sous 4 s', (m(r => r.bas / r.t) * 100).toFixed(0) + '%', '| tapes/s', m(r => r.g.s / r.t).toFixed(1), '| jours', Math.round(Math.min(...jours)), Math.round(Math.max(...jours)), (et / Math.max(1, mj) * 100).toFixed(0) + '%', '| par 10 s', Array.from({ length: 9 }, (_, i) => Math.round(m(r => r.dix[i]))).join(' '), R.every(r => r.fini) ? '' : 'PAS FINI');
  }
}
