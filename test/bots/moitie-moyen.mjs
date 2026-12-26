// Joueur moyen : bon œil sur les formes simples, attiré par le milieu de la boîte sur les autres.
const { joue } = await import(typeof document === 'undefined' ? './moitie.mjs' : '/test/bots/moitie.mjs');
export const MOYEN = { vue: 0.036, leurre: 0.28, doigt: 5, angle: 0.13, tempo: 0.08, pense: 1.4, axes: 2 };
export default joue(MOYEN);
