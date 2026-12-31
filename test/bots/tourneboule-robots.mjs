// Mesure des réglages : node test/bots/tourneboule-robots.mjs [jours] [parties par jour] [robot,robot…] [élément retiré]
import { create } from '../../public/games/tourneboule.js';
import { rng, STEP } from '../../public/core.js';
import bon, { joue } from './tourneboule.mjs'; import moyen from './tourneboule-moyen.mjs'; import nul from './tourneboule-nul.mjs'; import as from './tourneboule-as.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(seed, bot, { sans = [], tous = 6, max = 120 } = {}) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(seed), base: seed, n: 0, sans, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = n; }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: (x, y) => { if (!over) G.move(x, y); }, up: (x, y) => G.up(x, y) }, mem = {}, dix = []; let t = 0, k = 0, coince = 0, i = '', depuis = 0;
  while (!fini && t < max) { if (k++ % tous === 0 && !over) bot(G, t, act, mem); G.update(STEP); if (!over) { t += STEP; dix[Math.floor(t / 10)] = score; const c = G.g.k + '/' + G.g.i + '/' + G.g.piques; if (c !== i) { i = c; depuis = t; } else if (t - depuis > 6) coince = Math.max(coince, t - depuis); } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix, coince };
}
const glisse = f => (G, t, act, mem) => { if (!mem.b) { mem.b = 1; act.down(200, 640); } act.move(200 + f(t, mem), 640); };
export const ROBOTS = {
  as, bon, moyen, nul, retard80: joue({ retard: 0.08 }), retard40: joue({ retard: 0.04 }), decale80: joue({ decale: 80 }), hasard: joue({ choix: 'hasard' }), auhasard: joue({ choix: 'hasard', aveugle: 'pique' }), proche: joue({ choix: 'proche' }), aveugle: joue({ choix: 'proche', aveugle: 'pique' }), gauche: joue({ choix: 'gauche' }), fonce: joue({ frein: 40 }), sansOct: joue({ oct: false }), sansEtoile: joue({ etoile: 0 }),
  inactif: (G, t, act, mem) => { if (!mem.b) { mem.b = 1; act.down(200, 640); } }, toupie: glisse(t => t * 700), lente: glisse(t => t * 150), secoue: glisse(t => Math.sin(t * 7) * 120), brouillon: glisse((t, m) => { if (t > (m.n || 0)) { m.n = t + 0.2 + Math.random() * 0.4; m.v = (Math.random() - 0.5) * 900; } return m.x = (m.x || 0) + (m.v || 0) * 0.05; }),
};
if (process.argv[1]?.endsWith('tourneboule-robots.mjs')) {
  const J = +(process.argv[2] || 12), N = +(process.argv[3] || 4), noms = process.argv[4]?.split(',').filter(Boolean) || [], sans = process.argv[5]?.split(',') || [], q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
  for (const nom of noms.length ? noms : Object.keys(ROBOTS)) {
    const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 7919, ROBOTS[nom], { sans })); R.push(...l); jours.push(q(l.map(r => r.score).sort((a, b) => a - b), 0.5)); }
    const S = R.map(r => r.score).sort((a, b) => a - b), D = R.map(r => r.t).sort((a, b) => a - b), m = k => (R.reduce((s, r) => s + (r.g[k] || 0), 0) / R.length).toFixed(1);
    console.log(nom.padEnd(10), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(D, 0.5).toFixed(0), 'max', D.at(-1).toFixed(0), '| roues', m('k'), 'épines', m('piques'), 'étoiles', m('etoiles'), 'suite', m('meilleure'), 'éjectés', m('ejectes'), '| jours', Math.min(...jours), Math.max(...jours), '| coincé', R.filter(r => r.coince > 6).length, 'max', Math.max(...R.map(r => r.coince)).toFixed(0), R.every(r => r.fini) ? '' : 'PAS FINI');
  }
}
