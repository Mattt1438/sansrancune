// As : l'œil vif, la main sûre, et il ne cherche Octave que quand la prime en vaut la peine.
import { joue } from './foule.mjs';
export const AS = { lire: 0.32, c0: 0.025, c1: 0.12, rate: 0.05, confond: 0.02, main: 0.27, bruit: 5, guide: 1.4 };
export default joue(AS);
