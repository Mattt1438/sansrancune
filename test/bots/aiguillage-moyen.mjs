// Joueur moyen : réagit au wagon le plus proche, ne touche à la boucle que pour les mystères.
import { joue } from './aiguillage.mjs';
export default joue({ pace: 0.8, react: 0.7, seen: 1.8, err: 0.08, boucle: 1, slap: false });
