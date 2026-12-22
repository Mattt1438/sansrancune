// Joueur moyen : voit deux coups d'avance, hésite.
import { joueur } from './peinture.mjs';
export default joueur({ depth: 2, err: 0.12, pace: 0.75, think: 1.8 });
