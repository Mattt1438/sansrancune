// Débutant : regarde juste devant la boule, corrige tard et de travers, ne connaît ni la neige fraîche ni les tremplins.
import { joue } from './boule.mjs';
export const nul = { hor: 420, pas: 0.42, sig: 34, rate: 0.34, neige: 0, bord: 0, saut: 0, vise: 0, lag: 0.12 };
export default joue(nul);
