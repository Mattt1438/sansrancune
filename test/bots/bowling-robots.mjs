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
  const swats = new Set();
  for (let i = 0; !done && t < 90; i++, t += STEP) {
    if (i % 6 === 0) bot(game, t, { down, move, up }, mem);
    game.update(STEP);
    if (game.g.ball?.swatAt != null) swats.add(game.g.ball);
  }
  if (!done || game.g.score !== total) throw new Error('Partie sans fin ou score incohérent');
  return { total, t, strikes: game.g.results.filter(r => r.mark === '×').length, swats: swats.size };
}

const blind = joue({ skill: 0.92, power: 135, avoid: false });
const fond = joue({ power: 260 }), attente = joue({ delay: 1.4, avoid: false });   // recettes : toujours à fond, toujours le même délai
for (const [name, bot] of Object.entries({ beginner, medium, good, ace, blind, fond, attente, fixed, random, idle: noop })) {
  const results = [];
  for (let day = 20261221; day < 20261233; day++) {
    for (let i = 0; i < 16; i++) results.push(round(Math.imul(day, 2654435761), i, bot));
  }
  const mean = key => (results.reduce((sum, r) => sum + r[key], 0) / results.length).toFixed(1);
  console.log(name, { score: mean('total'), seconds: mean('t'), strikes: mean('strikes'), swats: mean('swats') });
}
