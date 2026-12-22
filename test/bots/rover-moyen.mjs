// Joueur moyen : un seul tour, avec de la marge, et il dose mal.
import { pilote } from './rover.mjs';
export default pilote({ max: 1, flou: 0.35, reserve: 0.2, paresse: 0.5 });
