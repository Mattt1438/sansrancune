// Débutant : lent, tremble, et lance n'importe où quatre fois sur dix.
import { joue } from './fusion.mjs';
export default joue({ geste: 0.4, pace: 0.9, mode: 'pareil', err: 0.3, bof: 0.4 });
