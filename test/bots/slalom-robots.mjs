// Mesure des réglages : node test/bots/slalom-robots.mjs [jours] [parties par jour] [robot,robot…]
import { create } from '../../public/games/slalom.js';
import { rng, STEP } from '../../public/core.js';
import { joue } from './slalom.mjs';
import { suit } from './slalom-nul.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(seed, bot, max = 110) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(seed), base: seed, n: 0, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = Math.round(n); }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: rien, up: rien }, mem = {}, dix = []; let t = 0, k = 0;
  while (!fini && t < max) { if (k++ % 6 === 0 && !over) bot(G, t, act, mem); G.update(STEP); if (!over) { t += STEP; dix[Math.floor(t / 10)] = score; } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix };
}
const rythme = p => (G, t, act, mem) => { if (t > (mem.n ?? 0.4)) { act.down(200, 500); mem.n = t + p; } };
export const ROBOTS = {
  as: joue({ vue: 3, n: 70, tremble: 0.02, marge: 6 }), bon: joue(), moyen: joue({ vue: 1, n: 10, tremble: 0.07, marge: 34 }), nul: suit(), retard80: joue({ retard: 0.08 }),
  milieu: joue({ marge: 48 }), prudent: joue({ marge: 34 }), metro50: rythme(0.5), metro70: rythme(0.7), metro85: rythme(0.85), metro100: rythme(1), hasard: (G, t, act, mem) => { if (t > (mem.n || 0)) { act.down(200, 500); mem.n = t + 0.2 + Math.random() * 0.8; } },
  martele: (G, t, act) => act.down(200, 500), uneTape: (G, t, act, mem) => { if (!mem.f && t > 0.3) { mem.f = 1; act.down(200, 500); } }, inactif: rien,
};
if (process.argv[1]?.endsWith('slalom-robots.mjs')) {
  const J = +(process.argv[2] || 12), N = +(process.argv[3] || 4), noms = process.argv[4]?.split(',') || Object.keys(ROBOTS), q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
  for (const nom of noms) {
    const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 7919, ROBOTS[nom])); R.push(...l); jours.push(l.reduce((s, r) => s + r.score, 0) / N); }
    const S = R.map(r => r.score).sort((a, b) => a - b), D = R.map(r => r.t).sort((a, b) => a - b), m = f => R.reduce((s, r) => s + f(r.g), 0) / R.length;
    console.log(nom.padEnd(9), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(D, 0.1).toFixed(0), q(D, 0.5).toFixed(0), 'max', D.at(-1).toFixed(0), '| portes', m(g => g.i).toFixed(0), 'frôlées', m(g => g.frolees / g.i * 100).toFixed(0) + '%', 'ratées', m(g => g.ratees / g.i * 100).toFixed(0) + '%', 'chutes', m(g => g.chutes).toFixed(1), 'bords', m(g => g.bords || 0).toFixed(1), '| jours', Math.round(Math.min(...jours)), Math.round(Math.max(...jours)), R.every(r => r.fini) ? '' : 'PAS FINI');
  }
}
