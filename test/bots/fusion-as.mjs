// As : vite, juste, il suit les étincelles et vise en avance quand le tas tourne.
import { joue } from './fusion.mjs';
export default joue({ geste: 0.15, pace: 0.35, mode: 'sim', larg: 16, err: 0.03, flou: 1, avance: 0.35, troc: 30 });
