// Débutant : lit lentement l'affiche, balaie la foule presque au hasard, confond souvent, ne comprend pas la petite affiche d'Octave.
import { joue } from './foule.mjs';
export const NUL = { lire: 0.85, c0: 0.09, c1: 0.33, rate: 0.22, confond: 0.2, main: 0.55, bruit: 12, guide: 0.5, octave: () => false };
export default joue(NUL);
