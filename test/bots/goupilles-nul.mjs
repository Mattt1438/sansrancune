// Débutant : lit peu, tire à l'instinct, apprend un peu de ses ratés.
import { joueur } from './goupilles.mjs';
export default joueur(import.meta.url, { lire: 1.1, faux: 0.6, marge: 1.6, retard: 0.4, appris: 0.8 });
