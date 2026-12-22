import { pilote } from './alunissage.mjs';
// Vise souvent la grande cible, réagit moins vite, freine un peu tard.
export default pilote({ vue: 14, vmax: 175, marge: 0.72, nerf: 0.8, pas: 3, choix: 'malin' });
