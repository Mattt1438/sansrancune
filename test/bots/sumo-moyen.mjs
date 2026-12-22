// Joueur moyen : vise à peu près, décide lentement, freine un peu tard.
import { joue } from './sumo.mjs';
export default joue({ err: 0.32, lent: 0.2, prud: 0.7, ancre: 0 });
