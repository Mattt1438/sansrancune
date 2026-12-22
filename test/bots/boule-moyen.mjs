// Joueur moyen : voit moins loin, vise moins juste, réagit moins vite.
import { joue } from './boule.mjs';
export const moyen = { hor: 700, pas: 0.22, sig: 17, rate: 0.14, neige: 0.3, bord: 0, saut: 0.4, vise: 0.6 };
export default joue(moyen);
