// Joueur moyen : vise une jumelle quand il en voit une, sans préparer la suite.
import { joue } from './fusion.mjs';
export default joue({ geste: 0.3, pace: 0.65, mode: 'pareil', err: 0.14, bof: 0.12, avance: 0.2 });
