// Joueur moyen : 70 ms d'écart type, quelques oublis, s'arrête à temps dans le solo.
const { joue } = await import(typeof document === 'undefined' ? './fanfare.mjs' : '/test/bots/fanfare.mjs');
export const MOYEN = { sd: 0.07, oubli: 0.03, croche: 0.03, bonnet: 0.08, vide: 0.015, solo: 6 };
export default joue(MOYEN);
