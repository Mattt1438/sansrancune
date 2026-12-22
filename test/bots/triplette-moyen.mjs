// Joueur moyen : une triplette à la fois, la commande quand il y pense, quelques étourderies.
import { joue } from './triplette.mjs';
export default joue({ pace: 0.85, plan: 1, err: 0.06, vue: 12, flou: 0.4, aim: 0 });
