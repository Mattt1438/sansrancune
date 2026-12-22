// Débutant : fonce sur le plus proche sans chercher l'angle, freine presque trop tard.
import { joue } from './sumo.mjs';
export default joue({ err: 0.6, lent: 0.35, prud: 0.45, place: 0, ancre: 0 });
