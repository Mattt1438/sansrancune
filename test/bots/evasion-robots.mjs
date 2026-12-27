// Mesure des réglages : node test/bots/evasion-robots.mjs [jours] [parties par jour] [robot,robot…] [élément retiré]
import { create } from '../../public/games/evasion.js';
import { rng, STEP } from '../../public/core.js';
import bon, { joue } from './evasion.mjs'; import moyen from './evasion-moyen.mjs'; import nul from './evasion-nul.mjs'; import as from './evasion-as.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(seed, bot, { sans = [], tous = 6, max = 120, voir } = {}) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(seed), base: seed, n: 0, sans, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = n; }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: (x, y) => { if (!over) G.move(x, y); }, up: (x, y) => G.up(x, y) }, mem = {}, dix = []; let t = 0, k = 0;
  while (!fini && t < max) { if (k++ % tous === 0 && !over) bot(G, t, act, mem); const n = G.g.chocs; G.update(STEP); if (voir && G.g.chocs > n) voir(G.g, mem, t); if (!over) { t += STEP; dix[Math.floor(t / 10)] = score; } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix };
}
const tape = act => q => { const [x, y] = { g: [-50, 0], d: [50, 0], h: [0, -50], b: [0, 50] }[q]; act.down(200, 560); act.move(200 + x, 560 + y); act.up(0, 0); };
const rythme = (p, l) => (G, t, act, mem) => { if (t >= (mem.n || 0)) { mem.n = t + p; mem.i = (mem.i || 0) + 1; tape(act)(l[mem.i % l.length]); } };
export const ROBOTS = {
  as, bon, moyen, nul, retard80: joue({ retard: 0.08 }), prudent: joue({ vise: 0.5 }), hasard: joue({ choix: 'hasard' }), reste: joue({ choix: 'reste' }), pauvre: joue({ avide: 0 }), sansSaut: joue({ sans: 'saut' }), sansRoule: joue({ sans: 'roule' }), sansCote: joue({ sans: 'cote' }),
  inactif: (G, t, act, mem) => { if (!mem.b) { mem.b = 1; act.down(200, 600); } }, sauteur: rythme(0.75, ['h']), rouleur: rythme(0.5, ['b']), zigzag: rythme(0.3, ['g', 'g', 'd', 'd']), brouillon: (G, t, act, mem) => { if (t >= (mem.n || 0)) { mem.n = t + 0.2 + Math.random() * 0.3; tape(act)('gdhb'[Math.floor(Math.random() * 4)]); } },
};
if (process.argv[1]?.endsWith('evasion-robots.mjs')) {
  const J = +(process.argv[2] || 12), N = +(process.argv[3] || 4), noms = process.argv[4]?.split(',').filter(Boolean) || [], sans = process.argv[5]?.split(',') || [], q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
  for (const nom of noms.length ? noms : Object.keys(ROBOTS)) {
    const R = [], jours = [], causes = {}; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 7919, ROBOTS[nom], { sans, voir: g => { causes[g.cause] = (causes[g.cause] || 0) + 1; } })); R.push(...l); jours.push(q(l.map(r => r.score).sort((a, b) => a - b), 0.5)); }
    const S = R.map(r => r.score).sort((a, b) => a - b), D = R.map(r => r.t).sort((a, b) => a - b), m = k => (R.reduce((s, r) => s + (+r.g[k] || 0), 0) / R.length).toFixed(1);
    console.log(nom.padEnd(9), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(D, 0.1).toFixed(0), q(D, 0.5).toFixed(0), 'max', D.at(-1).toFixed(0), '| frôlées', m('frolees'), 'pièces', m('pieces'), 'chocs', m('chocs'), 'sauvé', m('sauve'), '| jours', Math.min(...jours), Math.max(...jours), '|', Object.entries(causes).map(([k, n]) => k + ' ' + (n / R.length).toFixed(1)).join(' '), R.every(r => r.fini) ? '' : 'PAS FINI');
  }
}
