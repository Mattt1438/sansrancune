// Mesure des réglages : node test/bots/dalles-robots.mjs [jours] [parties par jour] [robot,robot…] [sans=pivot,troc…]
// Comme dans l'app (perTry), chaque partie d'un même jour a ses propres chemins. Les joueurs sont des modèles de mémoire (voir dalles.mjs).
import { create } from '../../public/games/dalles.js';
import { rng, STEP } from '../../public/core.js';
import { joue, voisins } from './dalles.mjs';
import { MOYEN } from './dalles-moyen.mjs';
import { NUL } from './dalles-nul.mjs';
import { AS } from './dalles-as.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(base, bot, { max = 110, sans = [], n = 0 } = {}) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(base + n * 7919 >>> 0), base, n, sans, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = Math.round(n); }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: rien, up: rien }, mem = {}, dix = []; let t = 0, k = 0;
  while (!fini && t < max) { if (k++ % 6 === 0 && !over) bot(G, t, act, mem); G.update(STEP); if (!over) { t += STEP; dix[Math.floor(t / 10)] = score; } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix };
}
const auHasard = l => l[Math.floor(Math.random() * l.length)], rythme = (p, f) => (G, t, act, mem) => { if (t > (mem.n ?? 0.4)) { mem.n = t + p(); const j = f(G.g); if (j != null) act.down(...G.g.pos(j)); } };
const voisine = g => { const l = voisins(g, g.k ? g.route[g.k - 1] : g.route[0]).filter(j => !g.dalles[j].ok); return g.k || Math.random() < 0.5 ? auHasard(l) : g.route[0]; };                   // connaît la première, puis va toujours à côté
export const ROBOTS = {
  as: joue(AS), bon: joue(), moyen: joue(MOYEN), nul: joue(NUL), parfait: joue({ C: 99, tape: 0.2, part: 0.25, pivot: 0, troc: 0, oubli: 0 }),
  retard80: joue({ retard: 0.08, tape: 0.44 }), decale: joue({ dx: 36, dy: 18 }), lent: joue({ tape: 0.6 }), sansEtoile: joue({ etoile: false }),
  unTour: joue({ fixe: 1 }), deuxTours: joue({ fixe: 2 }), troisTours: joue({ fixe: 3 }), choixHasard: joue({ auHasard: true }), ignorePivot: joue({ ignore: ['pivot'] }), ignoreTroc: joue({ ignore: ['troc'] }),
  voisine: rythme(() => 0.4, voisine), hasard: rythme(() => 0.2 + Math.random() * 0.3, g => auHasard(g.dalles.map((_, j) => j))), metronome: rythme(() => 0.5, g => Math.floor(g.t * 2) % g.dalles.length), martele: (G, t, act) => act.down(200, 424), inactif: rien, uneTape: (G, t, act, mem) => { if (!mem.f) { mem.f = 1; act.down(...G.hint); } },
};
if (process.argv[1]?.endsWith('dalles-robots.mjs')) {
  const J = +(process.argv[2] || 12), N = +(process.argv[3] || 6), noms = (process.argv[4] || Object.keys(ROBOTS).join()).split(','), sans = (process.argv[5] || '').replace('sans=', '').split(',').filter(Boolean), q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
  for (const nom of noms) {
    const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 104729, ROBOTS[nom], { sans, n: i })); R.push(...l); jours.push(q(l.map(r => r.score).sort((a, b) => a - b), 0.5)); }
    const S = R.map(r => r.score).sort((a, b) => a - b), T = R.map(r => r.t).sort((a, b) => a - b), m = f => R.reduce((s, r) => s + f(r.g), 0) / R.length, c = {}; for (const r of R) for (const b of r.g.chutes) c[b.c] = (c[b.c] || 0) + 1;
    console.log(nom.padEnd(12), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(T, 0.1).toFixed(0), q(T, 0.5).toFixed(0), 'max', T.at(-1).toFixed(0), '| réussis', m(g => g.reussis).toFixed(1), 'chutes', m(g => g.chutes.length).toFixed(1), 'relus', m(g => g.relus).toFixed(1), 'étoiles', m(g => g.etoiles).toFixed(1), 'plateaux', m(g => g.i + 1).toFixed(1), 'niv', m(g => g.niv).toFixed(1), 'actif', m(g => g.actif / g.t * 100).toFixed(0) + '%', '|', Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + (n / R.length).toFixed(1)).join(', '), '| jours', Math.min(...jours), Math.max(...jours), (Math.max(...jours) / Math.max(1, Math.min(...jours))).toFixed(2), R.every(r => r.fini) ? '' : 'PAS FINI', process.argv.includes('dix') ? '| dix ' + [...Array(8).keys()].map(i => Math.round(R.reduce((s, r) => s + ((r.dix[i] ?? r.score) - (i ? r.dix[i - 1] ?? r.score : 0)), 0) / R.length)).join(' ') : '');
  }
}
