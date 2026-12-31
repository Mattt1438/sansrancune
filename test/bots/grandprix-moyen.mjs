// Joueur moyen : freine à un dixième près et relâche au jugé.
import { joue } from './grandprix.mjs';
export default joue({ tremble: 0.09, relache: 0.14 });
