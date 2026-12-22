// Preuves de Boulons : node test/bots/boulons-preuve.mjs [jours]
// Premier toucher joué, mêmes gestes = même score, chaque machine faisable, conseil de défaite jouable au dernier coup.
import assert from 'node:assert/strict';
import { rng, Fx } from '../../public/core.js';
import { seedOf, numDay, dayNum } from '../../public/games/index.js';
import { create, machine, solve, COUNT } from '../../public/games/boulons.js';
import nul from './boulons-nul.mjs';
import moyen from './boulons-moyen.mjs';

const snd = new Proxy({}, { get: () => () => {} }), days = +(process.argv[2] || 20), NOM = ['rouge', 'bleu', 'jaune', 'vert', 'violet', 'noir'];
function play(day, bot, mem = {}) {
  const seed = seedOf(day), fx = new Fx(), o = { score: 0, over: 0 };
  const game = create({ seed, rng: rng(seed), fx, snd, vib() {}, pal: {}, view: { x0: 0, y0: -70, x1: 400, y1: 790 }, score: n => { o.score = n; }, side() {}, end: d => { o.over ||= d; } });
  o.game = game; if (!bot) return o;
  const act = { down: (x, y) => { const g = game.g; o.before = { R: g.R, vis: g.vis(), want: g.open.filter(Boolean).map(b => b.c) }; game.down(x, y); } };
  for (let t = 0; t < 120 && !o.over; t += 0.05) { bot(game, t, act, mem); for (let i = 0; i < 3; i++) { fx.update(1 / 60); if (fx.hold > 0) fx.hold -= 1 / 60; else { game.update(1 / 120); game.update(1 / 120); } } }
  return o;
}
const said = {};
for (let d = 0; d < days; d++) {
  const day = numDay(dayNum(20261221) + d), { game } = play(day), q = game.g.vis()[0];
  game.down(q.x, q.y); assert.notEqual(game.g.R, 0, 'premier toucher perdu le ' + day); const mx = game.g.mx; game.update(1 / 120); assert.equal(game.g.mx, mx, 'la première machine saute');
  for (let i = 0; i < COUNT; i++) { const M = machine(seedOf(day), i); assert.ok(solve(M, M, i === COUNT - 1 ? 2 : 1), `machine ${i + 1} infaisable le ${day}`); }
  for (const bot of [nul, moyen]) {
    const o = play(day, bot, { s: 7 + d }), g = o.game.g; assert.equal(play(day, bot, { s: 7 + d }).score, o.score, 'score variable le ' + day);
    if (g.ph !== 'perdu') continue;
    const could = [...new Set(o.before.vis.filter(q => o.before.want.includes(q.b.c)).map(q => NOM[q.b.c]))];
    if (g.why.startsWith('Il fallait')) for (const c of g.why.slice(14).split(' ou du ')) assert.ok(could.includes(c.trim()), `conseil injouable le ${day} : ${g.why}`);
    else assert.equal(could.length, 0, g.why);
    const k = g.why.replace(/rouge|bleu|jaune|vert|violet|noir/g, '…'); said[k] = (said[k] || 0) + 1;
  }
}
console.log(`${days} jours prouvés. Conseils donnés :`, said);
