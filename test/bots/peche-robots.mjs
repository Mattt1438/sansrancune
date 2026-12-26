// Mesure des réglages : node test/bots/peche-robots.mjs [jours] [parties par jour] [robot,robot…]
import { create, P, xDe } from '../../public/games/peche.js';
import { rng, STEP } from '../../public/core.js';
import { joue } from './peche.mjs';
import as from './peche-as.mjs';
import moyen from './peche-moyen.mjs';
import { suit } from './peche-nul.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(seed, bot, sans = [], lag = 0, graines = null, max = 110) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(seed), base: seed, n: 0, sans, graines, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = Math.round(n); }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: (x, y) => { if (!over) lag ? file.push([t + lag, x, y]) : G.move(x, y); }, up: (x, y) => { if (!over) G.up(x, y); } }, mem = {}, file = [], dix = Array(9).fill(0); let t = 0, k = 0;
  while (!fini && t < max) { if (k++ % 6 === 0 && !over) bot(G, t, act, mem); while (file.length && file[0][0] <= t) { const [, x, y] = file.shift(); if (!over) G.move(x, y); } const s = score; G.update(STEP); if (!over) { t += STEP; dix[Math.min(8, Math.floor(t / 10))] += score - s; } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix };
}
const pose = (act, mem) => { if (!mem.on) { mem.on = true; mem.f = 200; act.down(200, 560); } }, va = (act, mem, dx) => { mem.f += dx; act.move(mem.f, 560); };
// Un robot à la descente, un autre à la remontée : pour savoir ce que vaut chaque moitié
const moitie = (a, b) => (G, t, act, mem) => (G.g.phase === 'descend' ? a : b)(G, t, act, mem);
const colle = x => (G, t, act, mem) => { pose(act, mem); va(act, mem, (x - G.g.tx) / P.gain); };
// Doigt levé et reposé ailleurs une fois sur vingt ; flèches du clavier : tout ou rien, 340 px/s, le doigt virtuel repart du centre
const releve = bot => (G, t, act, mem) => { bot(G, t, { ...act, move: (x, y) => { act.move(x + (mem.saut || 0), y); if (Math.random() < 0.05) { act.up(x, y); mem.saut = (Math.random() - 0.5) * 200; act.down(x + mem.saut, y); } } }, mem); };
const clavier = bot => (G, t, act, mem) => { let but = null; bot(G, t, { down: () => {}, up: rien, move: x => { but = (x - (mem.av ?? 200)); mem.av = x; } }, mem); mem.dette = (mem.dette || 0) * 0.9 + (but || 0); const s = Math.abs(mem.dette) > 9 ? Math.sign(mem.dette) : 0; if (!s) { if (mem.v != null) { act.up(mem.v, 430); mem.v = null; } return; } if (mem.v == null) { mem.v = 200; act.down(200, 430); } mem.v += s * 17; mem.dette -= s * 17; act.move(mem.v, 430); };
// [robot, ce qu'on retire du jeu, retard du geste en secondes]
export const ROBOTS = {
  as: [as], bon: [joue()], moyen: [moyen], nul: [suit()], retard80: [joue(), [], 0.08], 'retard80 su': [joue({ retard: 0.08, sait: true })], retard40: [joue(), [], 0.04], moyenRetard: [moyen, [], 0.08], lent: [joue({ doigt: 450 })], decale80: [joue({ decale: 80 })],
  auhasard: [joue({ choix: 'hasard' })], releve: [releve(joue())], clavier: [clavier(joue())], tout: [joue({ choix: 'tout' })], verrou: [joue({ choix: 'verrou' })], plusPres: [suit({ delai: 0, doigt: 900, tremble: 4, voit: 300 })], mainFixe: [moitie(joue(), rien)], toutDroit: [moitie(rien, joue())],
  hasard: [(G, t, act, mem) => { pose(act, mem); if (t > (mem.n || 0)) { mem.n = t + 0.2 + Math.random() * 0.3; mem.v = (Math.random() - 0.5) * 60; } va(act, mem, mem.v); }],
  metro: [(G, t, act, mem) => { pose(act, mem); va(act, mem, Math.cos(t * 5) * 18); }], metroLent: [(G, t, act, mem) => { pose(act, mem); va(act, mem, Math.cos(t * 2) * 14); }], martele: [(G, t, act) => { act.down(200, 500); act.up(200, 500); }], inactif: [rien], gauche: [colle(60)], bord: [colle(24)],
  'sans banc': [joue(), ['banc']], 'sans courant': [joue(), ['courant']], 'sans octave': [joue(), ['octave']], 'sans legende': [joue(), ['legende']], 'sans oursin': [joue(), ['oursin']],
  'aveugle oursin': [joue({ sans: 'oursin' })], 'aveugle courant': [joue({ sans: 'courant' })], 'ne secoue pas': [joue({ secoue: 99 })],
};
// Choix des mers : node peche-robots.mjs graines [combien] [parties] [départ]. Gain moyen du bon robot et du débutant, lancer par lancer
if (process.argv[2] === 'graines') {
  const J = +(process.argv[3] || 100), N = +(process.argv[4] || 20), d = +(process.argv[5] || 1);
  for (let s = d; s < d + J; s++) { const a = [0, 0, 0], b = [0, 0, 0]; for (let i = 0; i < N; i++) for (const [t, bot] of [[a, ROBOTS.bon[0]], [b, ROBOTS.nul[0]]]) partie(i * 77 + 5, bot, [], 0, [s, s, s]).g.gains.forEach((v, n) => { t[n] += v / N; }); console.log(s, ...a.map(Math.round), ...b.map(Math.round)); }
} else if (process.argv[1]?.endsWith('peche-robots.mjs')) {
  const J = +(process.argv[2] || 12), N = +(process.argv[3] || 4), noms = process.argv[4]?.split(',') || Object.keys(ROBOTS), q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))], tri = l => l.sort((a, b) => a - b);
  for (const nom of noms) {
    const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 7919, ...ROBOTS[nom])); R.push(...l); jours.push(q(tri(l.map(r => r.score)), 0.5)); }
    const S = tri(R.map(r => r.score)), D = tri(R.map(r => r.t)), m = f => R.reduce((s, r) => s + f(r.g), 0) / R.length, tr = i => Math.round(m(g => g.prof[i] || 0));
    console.log(nom.padEnd(15), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(D, 0.1).toFixed(0), q(D, 0.5).toFixed(0), 'max', D.at(-1).toFixed(0), '| fond', tr(0), tr(1), tr(2), 'm, touché', m(g => g.fonds).toFixed(1), 'prises', m(g => g.pris).toFixed(0), 'série', m(g => g.meilleure).toFixed(1), 'coupes', m(g => g.coupes).toFixed(1), 'piqûres', m(g => g.piques).toFixed(1), 'volées', m(g => g.volees).toFixed(1), 'secousses', m(g => g.secousses).toFixed(1), '| gains', [0, 1, 2].map(i => Math.round(m(g => g.gains[i] || 0))).join(' '), '| jours', Math.min(...jours), Math.max(...jours), (Math.max(...jours) / Math.max(1, Math.min(...jours))).toFixed(2), R.every(r => r.fini) ? '' : 'PAS FINI');
  }
}
