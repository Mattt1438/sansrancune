// Débutant : réfléchit longtemps, vise au jugé, prend n'importe quelle planète.
import { joue } from './fronde.mjs';
export const nul = { sig: 0.085, rate: 0.2, hesite: 0.7, voit: 0.3, choix: 'hasard' };
export default joue(nul);
