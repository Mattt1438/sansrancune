// Débutant : vise une boîte au hasard, là où elle est maintenant, sans regarder le volet.
import { joue } from './chamboule.mjs';
export default joue({ choix: 'hasard', n: 1, tremble: 16, avance: 0, delai: 0.4 });
