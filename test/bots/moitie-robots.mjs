// Mesure des réglages : node test/bots/moitie-robots.mjs [jours] [parties par jour] [robot,robot…] [sans=clou,tiers,mob,lot] [detail]
import { create, MENU } from '../../public/games/moitie.js';
import { rng, STEP } from '../../public/core.js';
import { joue } from './moitie.mjs';
import { AS } from './moitie-as.mjs';
import { MOYEN } from './moitie-moyen.mjs';
import { NUL } from './moitie-nul.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(jour, n, bot, { max = 110, sans = [] } = {}) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(jour + n * 7919 >>> 0), base: jour, n, sans, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = Math.round(n); }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: (x, y) => { if (!over) G.move(x, y); }, up: (x, y) => { if (!over) G.up(x, y); } }, mem = {}, dix = []; let t = 0, k = 0;
  while (!fini && t < max) { if (k++ % 6 === 0 && !over) bot(G, t, act, mem); G.update(STEP); if (!over) { t += STEP; dix[Math.floor(t / 10)] = score; } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix };
}
const tire = p => (G, t, act, mem) => { if (t < (mem.n || 0)) return; mem.n = t + p(); const r = () => 60 + Math.random() * 280; act.down(r(), r() + 80); act.move(mem.x = r(), mem.y = r() + 80); act.up(mem.x, mem.y); };
export const ROBOTS = {
  as: joue(AS), bon: joue(), moyen: joue(MOYEN), nul: joue(NUL), parfait: joue({ vue: 0, leurre: 0, doigt: 0, angle: 0, tempo: 0 }),
  retard80: joue({ retard: 0.08 }), asRetard: joue({ ...AS, retard: 0.08 }), court: joue({ court: 0.25 }), decale5: joue({ decale: 5 }), presse: joue({ pense: 0.5, vue: 0.03 }), lent: joue({ pense: 9 }),
  boite: joue({ cible: 'boite', fixe: Math.PI / 2 }), boiteSure: joue({ cible: 'boite', fixe: Math.PI / 2, doigt: 0 }), boiteLong: joue({ cible: 'boite', axes: 10 }), centre: joue({ cible: 'centre' }), sansTiers: joue({ cible: 'moitie' }), gros: joue({ cible: 'gros' }), immobile: joue({ immobile: true }), sansClou: joue({ libre: true }), vertical: joue({ fixe: Math.PI / 2 }), auhasard: joue({ choix: 'hasard' }),
  hasard: tire(() => 0.2 + Math.random() * 0.3), metronome: (G, t, act, mem) => { if (t < (mem.n || 0)) return; mem.n = t + 0.5; act.down(200, 100); act.move(200, 460); act.up(200, 460); }, martele: (G, t, act) => { act.down(200, 280); act.up(200, 280); }, inactif: (G, t, act, mem) => { if (!mem.on) { mem.on = 1; act.down(...G.hint); } },
};
if (process.argv[1]?.endsWith('moitie-robots.mjs')) {
  const J = +(process.argv[2] || 6), N = +(process.argv[3] || 8), noms = process.argv[4] && process.argv[4] !== '-' ? process.argv[4].split(',') : Object.keys(ROBOTS), sans = (process.argv.find(a => a.startsWith('sans=')) || '').replace('sans=', '').split(',').filter(Boolean), q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
  for (const nom of noms) {
    const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 7919 * 31, i, ROBOTS[nom], { sans })); R.push(...l); jours.push(q(l.map(r => r.score).sort((a, b) => a - b), 0.5)); }
    const S = R.map(r => r.score).sort((a, b) => a - b), T = R.map(r => r.t).sort((a, b) => a - b), H = R.flatMap(r => r.g.hist), m = l => l.length ? l.reduce((s, v) => s + v, 0) / l.length : 0;
    console.log(nom.padEnd(10), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(T, 0.1).toFixed(0), q(T, 0.5).toFixed(0), 'max', T.at(-1).toFixed(0), '| desserts', m(R.map(r => r.g.faits)).toFixed(1), 'écart', m(H).toFixed(2), 'paix', Math.round(100 * m(R.map(r => +(r.g.fin?.genre === 'paix')))) + '%', '| jours', Math.min(...jours), Math.max(...jours), R.every(r => r.fini) ? '' : 'PAS FINI');
    if (process.argv.includes('detail')) console.log('   écart par dessert', MENU.map((k, i) => (k || '·') + ' ' + m(R.map(r => r.g.hist[i]).filter(v => v != null)).toFixed(1)).join(' | '), '\n   par 10 s', [...Array(9).keys()].map(i => Math.round(m(R.map(r => (r.dix[i] ?? r.score) - (i ? r.dix[i - 1] ?? r.score : 0))))).join(' '));
  }
}
