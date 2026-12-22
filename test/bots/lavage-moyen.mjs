// Joueur moyen : plus lent, moins précis, relâche tard et vise toujours le 100 %.
import { joue } from './lavage.mjs';
export default joue({ v: 380, lent: 130, err: 13, souffle: 0.12, pause: 0.25, fin: 100, seed: 3 });
