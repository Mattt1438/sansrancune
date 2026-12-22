// Robot moyen : courbe quand il voit un mur, pas toujours du bon côté ; main moins sûre, frotte trop fort, sans penser aux obstacles ni à la direction.
import { joue } from './curling.mjs';
export default joue({ flou: 16, oeil: 0.3, reac: 0.3, ml: 0.14, ma: 0.045, mq: 0.025, choix: 1, frotte: 3, tol: 15, cote: 0, malin: 0, long: 235 });
