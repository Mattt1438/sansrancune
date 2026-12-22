// Robot de captures : il attend, pour laisser la main montrer le geste, et épuise les balayeurs à la deuxième pierre.
import { joue } from './curling.mjs';
const base = { flou: 3, reac: 0.1, ml: 0.05, ma: 0.012, mq: 0.008, tol: 4, lent: 4.4 }, a = joue({ ...base, frotte: 1 }), b = joue({ ...base, frotte: 2 });
export default (game, ...r) => (game.g.i === 1 ? b : a)(game, ...r);
