// Débutant : lent, tape une fois sur trois sans vérifier la voie, ignore l'or, Octave et la police.
import { joueur } from './bouchon.mjs';
export default joueur({ base: 0.8, cherche: 0.14, erreur: 0.35, vip: false, police: false, plan: 0 });
