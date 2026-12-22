// Joueur moyen : regarde trois bagages, un seul coup à la fois.
import { joue } from './soute.mjs';
export default joue({ pace: 1.05, plan: 1, vue: 3, err: 0.12 });
