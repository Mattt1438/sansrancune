// Prudent : ne calcule pas et ne connaît pas la réponse. Il lit l'écran, et ne lâche le dernier objet que si c'est droit.
import { joue } from './balance.mjs';
export default joue({ mode: 'prudent', think: 2, pace: 0.45, port: 0.6, vue: 0.45 });
