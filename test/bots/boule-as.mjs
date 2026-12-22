// As : ne rate rien, vise au pixel, réagit tout de suite.
import { joue } from './boule.mjs';
export const as = { pas: 0.05, sig: 1, rate: 0, av: 1 };
export default joue(as);
