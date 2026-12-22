// Joueur moyen : sous-estime le vent d'un tiers, main approximative.
import { joue } from './arc.mjs';
export default joue({ sa: 2.8, sp: 0.07, lit: 0.65, le: 0.3, vise: 1.4 });
