// Joueur moyen : ne regarde que le coup suivant, se trompe parfois, oublie souvent la commande.
import { joue } from './fioles.mjs';
export default joue({ pas: 1.7, prof: 1, bruit: 2.5, sert: 2, regarde: 1.6 });
