// Joueur moyen : calcule lentement et se trompe souvent.
import { joue } from './balance.mjs';
export default joue({ think: 3.2, per: 1.7, pace: 0.4, port: 0.55, err: 0.5 });
