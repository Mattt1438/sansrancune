// Excellent joueur : connaît la mer par cœur, compare plus de trajets, vise au poil et secoue Octave tout de suite.
import { joue } from './peche.mjs';
export default joue({ vue: 2.4, n: 160, etapes: 6, loin: 640, pause: 0.1, tremble: 3, marge: 5, avenir: 3, secoue: 0.1 });
