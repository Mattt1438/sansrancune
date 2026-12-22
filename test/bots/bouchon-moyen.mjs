// Joueur moyen : plus lent à trouver, se trompe parfois, suit l'or sans prévoir, pense à Octave.
import { joueur } from './bouchon.mjs';
export default joueur({ base: 0.6, cherche: 0.1, erreur: 0.06 });
