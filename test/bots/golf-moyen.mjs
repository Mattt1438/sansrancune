// Joueur moyen : voit le bon coup une fois sur deux, sinon vise tout droit. Main approximative.
import { joue } from './golf.mjs';
export default joue({ sa: 4, sp: 0.1, vise: 1.5, su: 0.5 });
