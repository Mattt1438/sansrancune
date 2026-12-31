// Joueur moyen : regarde presque chaque sosie, se trompe de temps en temps, tente Octave quand la prime est grosse.
import { joue } from './foule.mjs';
export const MOYEN = { lire: 0.55, c0: 0.055, c1: 0.24, rate: 0.14, confond: 0.08, main: 0.42, bruit: 9, guide: 0.8, octave: (m, vu) => m > 2 };
export default joue(MOYEN);
