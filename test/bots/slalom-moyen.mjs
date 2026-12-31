// Joueur moyen : ne regarde que la porte devant lui, passe au milieu, tape avec 60 ms d'erreur.
import { joue } from './slalom.mjs';
export default joue({ vue: 1, n: 10, tremble: 0.07, marge: 34 });
