// Mesure des réglages : node test/bots/hockey-robots.mjs [jours] [parties par jour] [robot,robot…] [sans=lobe,surf…]
import { create } from '../../public/games/hockey.js';
import { rng, STEP } from '../../public/core.js';
import { joue, AVANT } from './hockey.mjs';
import { MOYEN } from './hockey-moyen.mjs';
import { NUL } from './hockey-nul.mjs';
import { AS } from './hockey-as.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(seed, bot, { max = 110, sans = [] } = {}) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(seed), base: seed, n: 0, sans, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = Math.round(n); }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: (x, y) => { if (!over) G.move(x, y); }, up: (x, y) => { if (!over) G.up(x, y); } }, mem = {}, dix = []; let t = 0, k = 0;
  while (!fini && t < max) { if (k++ % 6 === 0 && !over) bot(G, t, act, mem); G.update(STEP); if (!over) { t += STEP; dix[Math.floor(t / 10)] = score; } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix };
}
const toujours = z => Object.fromEntries(Object.keys(AVANT).map(k => [k, z])), pose = (act, mem) => { if (!mem.on) { mem.on = true; mem.f = [200, 560]; mem.b = [0, 0]; act.down(200, 560); } };
const va = (act, mem, dx, dy) => { mem.f[0] += dx; mem.f[1] += dy; act.move(...mem.f); };
export const ROBOTS = {
  as: joue(AS), bon: joue(), moyen: joue(MOYEN), nul: joue(NUL), retard80: joue({ retard: 0.08 }), decale80: joue({ decale: [80, 80] }),
  suiveur: joue({ suit: true, relais: false, aveugle: ['lobe', 'geante', 'passe', 'tic', 'feinte', 'duo', 'rafale', 'retour'] }), suitLigne: joue({ suit: true, fixe: 90 }), suitMilieu: joue({ suit: true, fixe: 220 }), suitAvant: joue({ suit: true, fixe: 400 }),
  toujours90: joue({ fixe: 90 }), toujours220: joue({ fixe: 220 }), toujours400: joue({ fixe: 400 }), profHasard: joue({ hasardProf: true }), regle: joue({ prof: { ...toujours(400), lobe: 80 } }), miroir: joue({ miroir: -1 }),
  sansLobe: joue({ aveugle: ['lobe'] }), sansSurf: joue({ surf: false }), sansPasse: joue({ relais: false }), sansFeinte: joue({ fige: true }), bord: joue({ bord: 33 }), releve: joue({ leve: true }), moyenRetard: joue({ ...MOYEN, retard: 0.08 }),
  hasard: (G, t, act, mem) => { pose(act, mem); if (t > (mem.n || 0)) { mem.n = t + 0.2 + Math.random() * 0.3; mem.b = [(Math.random() - 0.5) * 190, (Math.random() - 0.5) * 120]; } va(act, mem, mem.b[0] * 0.2, mem.b[1] * 0.2); },
  metronome: (G, t, act, mem) => { pose(act, mem); va(act, mem, Math.sign(Math.sin(t * 5)) * 14, 0); }, martele: (G, t, act) => { act.down(200, 500); act.up(200, 500); },
  avance: (G, t, act, mem) => { pose(act, mem); if (t < 1) va(act, mem, 0, -20); }, recule: (G, t, act, mem) => { pose(act, mem); if (t < 1) va(act, mem, 0, 20); }, inactif: (G, t, act, mem) => pose(act, mem),
};
if (process.argv[1]?.endsWith('hockey-robots.mjs')) {
  const J = +(process.argv[2] || 12), N = +(process.argv[3] || 4), noms = process.argv[4]?.split(',') || Object.keys(ROBOTS), sans = (process.argv[5] || '').replace('sans=', '').split(',').filter(Boolean), q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
  for (const nom of noms) {
    const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 7919, ROBOTS[nom], { sans })); R.push(...l); jours.push(q(l.map(r => r.score).sort((a, b) => a - b), 0.5)); }
    const S = R.map(r => r.score).sort((a, b) => a - b), T = R.map(r => r.t).sort((a, b) => a - b), m = f => R.reduce((s, r) => s + f(r.g), 0) / R.length, c = {};
    for (const r of R) for (const b of r.g.buts) c[b.k] = (c[b.k] || 0) + 1;
    console.log(nom.padEnd(11), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(T, 0.1).toFixed(0), q(T, 0.5).toFixed(0), 'max', T.at(-1).toFixed(0), '| arrêts', m(g => g.arrets).toFixed(0), 'nets', m(g => g.nets / Math.max(1, g.arrets) * 100).toFixed(0) + '%', 'retours', m(g => g.retours).toFixed(1), 'surf', m(g => g.chocs).toFixed(1), '| buts', Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + (n / R.length).toFixed(1)).join(', '), '| jours', Math.min(...jours), Math.max(...jours), R.every(r => r.fini) ? '' : 'PAS FINI', process.argv.includes('dix') ? '| dix ' + [...Array(8).keys()].map(i => Math.round(R.reduce((s, r) => s + ((r.dix[i] ?? r.score) - (i ? r.dix[i - 1] ?? r.score : 0)), 0) / R.length)).join(' ') : '');
  }
}
