import { pilote } from './alunissage.mjs';
// Débutant : ne regarde que la grande cible, corrige rarement, freine trop tard.
export default pilote({ vue: 26, vmax: 210, marge: 0.95, nerf: 0.62, pas: 5, choix: 'large' });
