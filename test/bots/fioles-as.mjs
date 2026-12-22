// As : un versement toutes les 0,8 s, quatre coups d'avance, presque sans erreur.
import { joue } from './fioles.mjs';
export default joue({ pas: 0.8, prof: 4, bruit: 0.2, sert: 6, regarde: 0.7 });
