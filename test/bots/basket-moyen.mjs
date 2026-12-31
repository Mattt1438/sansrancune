// Joueur moyen : peu d'idées, 100 ms d'erreur, ne pense pas à l'anneau d'or.
import { joue } from './basket.mjs';
export default joue({ n: 9, sig: 0.1, or: 0, net: 0.3, reac: 0.25 });
