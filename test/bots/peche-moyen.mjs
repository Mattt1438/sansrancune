// Joueur moyen : regarde moins loin, compare peu de trajets et décide plus lentement.
import { joue } from './peche.mjs';
export default joue({ vue: 0.95, n: 8, pause: 0.32, tremble: 15, marge: 0, avenir: 0.8, secoue: 0.6, doigt: 700 });
