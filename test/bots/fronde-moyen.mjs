// Joueur moyen : vise moins juste, hésite, oublie parfois les cailloux.
import { joue } from './fronde.mjs';
export const moyen = { sig: 0.05, rate: 0.1, hesite: 0.35, voit: 0.6 };
export default joue(moyen);
