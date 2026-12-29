// node test/bots/demolition-robots.mjs [jours] [parties] [robot,robot…]
import assert from 'node:assert/strict';
import { create } from '../../public/games/demolition.js';
import { rng, STEP } from '../../public/core.js';
import bon, { joue } from './demolition.mjs';
import moyen from './demolition-moyen.mjs';
import nul from './demolition-nul.mjs';
import as from './demolition-as.mjs';

const rien = () => {}, muet = new Proxy({}, { get: () => rien });
const robots = { as, bon, moyen, nul, lent: joue(0.46, 0.02, 'groupe'), hasard: joue(0.38, 0.02, 'hasard'),
  inactif: rien, centre: (_, t, act) => { act.down(200, 360); act.up(200, 360); },
  fou: (_, t, act, m) => {
    if (t < m.quand) return;
    const x = m.r.range(80, 320), y = m.r.range(200, 510);
    act.down(x, y); act.up(x, y); m.quand = t + m.r.range(0.2, 0.5);
  },
};
export function partie(seed, bot = rien) {
  let score = 0, fin = 0;
  const jeu = create({ rng: rng(seed), snd: muet, fx: muet, vib: rien, side: rien,
    score: n => { assert(!fin && Number.isInteger(n) && n > score); score = n; },
    end: d => { assert(!fin); fin = d; } });
  const m = { r: rng(seed + 12) }, g = jeu.g;
  for (let i = 0; !fin && i < 90 / STEP; i++) {
    if (!(i % 6)) bot(jeu, i * STEP, jeu, m);
    jeu.update(STEP);
  }
  assert(fin && g.t < 75 && g.t >= 55);
  for (let i = 0; i < fin / STEP; i++) jeu.update(STEP);
  return { score, tour: g.no, tirs: g.tirs, erreurs: g.rate, cascade: g.record };
}
if (process.argv[1]?.endsWith('demolition-robots.mjs')) {
  const jours = +(process.argv[2] || 12), n = +(process.argv[3] || 16);
  for (const nom of process.argv[4]?.split(',') || Object.keys(robots)) {
    const resultats = [];
    for (let j = 0; j < jours; j++) for (let i = 0; i < n; i++) resultats.push(partie(20261221 + j * 1301 + i * 7919, robots[nom]));
    const scores = resultats.map(p => p.score).sort((a, b) => a - b);
    const moyenne = cle => (resultats.reduce((v, p) => v + p[cle], 0) / scores.length).toFixed(1);
    console.log(nom, 'score P10/50/90', ...[0.1, 0.5, 0.9].map(q => scores[Math.floor(scores.length * q)]), 'tour', moyenne('tour'), 'tirs', moyenne('tirs'), 'erreurs', moyenne('erreurs'), 'cascade max.', moyenne('cascade'));
  }
}
