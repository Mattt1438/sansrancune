import { create } from '../../public/games/bowling.js';
import { rng, STEP } from '../../public/core.js';
import good, { joue } from './bowling.mjs';
import medium from './bowling-moyen.mjs';
import beginner from './bowling-nul.mjs';
import ace from './bowling-as.mjs';

const noop = () => {};
const silent = new Proxy({}, { get: () => noop });
const fixed = (game, t, act) => { act.down(200, 590); act.up(200, 445); };
const random = (game, t, act, mem) => {
  act.down(40 + 320 * mem.rng(), 440 + 260 * mem.rng());
  act.up(40 + 320 * mem.rng(), 410 + 230 * mem.rng());
};

function round(day, tryNo, bot) {
  let total = 0, done = false, t = 0;
  const env = { rng: rng(day), pal: { accent: '#ffd477' }, fx: silent, snd: silent, vib: noop,
    score: value => { total = value; }, side: noop, end: () => { done = true; } };
  const game = create(env), mem = { rng: rng(day * 19 + tryNo) };
  const { down, move, up } = game;
  const swats = new Set(), bumps = new Set();
  for (let i = 0; !done && t < 90; i++, t += STEP) {
    if (i % 6 === 0) bot(game, t, { down, move, up }, mem);
    game.update(STEP);
    if (game.g.ball?.swatAt != null) swats.add(game.g.ball);
    if (game.g.ball?.splash) bumps.add(game.g.ball);
  }
  if (!done || game.g.score !== total) throw new Error('Partie sans fin ou score incohérent');
  return { total, t, strikes: game.g.results.filter(r => r.mark === '×').length, swats: swats.size, seaux: bumps.size };
}

const main = { tremble: 3, retard: 0.15 };   // celle du bon joueur
const recettes = {
  aveugle: joue({ ...main, regarde: false }), fond: joue({ ...main, power: 260 }), droit: joue({ ...main, courbes: [0] }), courbe: joue({ ...main, regarde: false, courbes: [50] }),
  ...Object.fromEntries([0.8, 1.2, 1.6, 2.2].map(delay => ['attend ' + delay, joue({ ...main, regarde: false, delay })])),
};
for (const [name, bot] of Object.entries({ beginner, medium, good, ace, ...recettes, fixed, random, idle: noop })) {
  const results = [];
  for (let day = 20261221; day < 20261233; day++) {
    for (let i = 0; i < 16; i++) results.push(round(Math.imul(day, 2654435761), i, bot));
  }
  const mean = key => (results.reduce((sum, r) => sum + r[key], 0) / results.length).toFixed(1);
  const list = results.map(r => r.total).sort((a, b) => a - b);
  console.log(name.padEnd(11), ['total', 't', 'strikes', 'swats', 'seaux'].map(k => `${k} ${mean(k)}`).join('  '), ` médiane ${list[list.length >> 1]}  max ${list.at(-1)}`);
}
