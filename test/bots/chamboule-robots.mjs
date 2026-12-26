// Mesure des réglages : node test/bots/chamboule-robots.mjs [jours] [parties par jour] [robot,robot…]
// Écart entre niveaux, gestes fixes, hasard, durée, journées. Sans navigateur.
import { create, reste, SOL } from '../../public/games/chamboule.js';
import { rng, STEP } from '../../public/core.js';
import { joue } from './chamboule.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(seed, bot, max = 100) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(seed), base: seed, n: 0, pal: { accent: '#ffffff' }, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = n; }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: rien, up: rien }, mem = {}, par = []; let t = 0, k = 0, i0 = 0, s0 = 0;
  while (!fini && t < max) { if (k++ % 6 === 0 && !over) bot(G, t, act, mem); G.update(STEP); if (!over) t += STEP; else if ((over -= STEP) <= 0) fini = true; if (G.g.i !== i0) { par.push(score - s0); s0 = score; i0 = G.g.i; } }
  par.push(score - s0); return { score, t, fini, g: G.g, par, ids: G.g.piles.map(m => m.id) };
}
const fixe = f => (G, t, act, mem) => { if (G.g.prete() && (!G.g.m.reveil || G.g.m.calme > 0.1 || G.g.dernier > 1.6) && t > (mem.n || 0)) { const [x, y] = f(G.g, t); act.down(x, y); mem.n = t + 0.4; } };
export const ROBOTS = {
  as: joue({ n: 45, tremble: 4, delai: 0.7 }), bon: joue(), moyen: joue({ n: 3, tremble: 12, retard: 0.08 }), nul: joue({ choix: 'hasard', n: 1, tremble: 16, avance: 0, delai: 0.4 }),
  retard80: joue({ retard: 0.08 }), decale15: joue({ dy: 15 }), pire: joue({ choix: 'min' }), sansAvance: joue({ avance: 0, regarde: 1 }), sansVolet: joue({ regarde: 0 }),
  recetteBas: fixe((g, t) => [200 + g.socle(g.m, g.t + 0.3), SOL - 26]), recetteMilieu: fixe((g, t) => [200 + g.socle(g.m, g.t + 0.3), SOL - 75]), recetteCote: fixe((g, t) => [200 - 50 + g.socle(g.m, g.t + 0.3), SOL - 52]),
  hasardVite: (G, t, act, mem) => { if (t > (mem.n || 0)) { act.down(80 + Math.random() * 240, 210 + Math.random() * 260); mem.n = t + 0.25; } },
  martele: (G, t, act) => act.down(200, SOL - 26), inactif: rien,
};
if (process.argv[1]?.endsWith('chamboule-robots.mjs')) {
  const t0 = performance.now(), J = +(process.argv[2] || 12), N = +(process.argv[3] || 4), noms = process.argv[4]?.split(',') || Object.keys(ROBOTS), q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
  for (const nom of noms) {
    const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 7919, ROBOTS[nom])); R.push(...l); jours.push(l.reduce((s, r) => s + r.score, 0) / N); }
    const S = R.map(r => r.score).sort((a, b) => a - b), D = R.map(r => r.t).sort((a, b) => a - b), dix = Array.from({ length: 10 }, (_, i) => Math.round(R.reduce((s, r) => s + (r.par[i] || 0), 0) / R.length));
    console.log(nom.padEnd(14), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(D, 0.5).toFixed(0), 'max', D.at(-1).toFixed(0), '| vidées', (R.reduce((s, r) => s + r.g.bilan.filter(Boolean).length, 0) / R.length).toFixed(1), 'du 1er coup', (R.reduce((s, r) => s + r.g.bilan.filter(x => x === 1).length, 0) / R.length).toFixed(1), '| jours', Math.round(Math.min(...jours)), Math.round(Math.max(...jours)), '| piles', dix.join(' '), R.every(r => r.fini) ? '' : 'PAS FINI');
  }
}
