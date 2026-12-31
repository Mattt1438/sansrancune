// Débutant : coupe à peu près de haut en bas, vise surtout le milieu de la boîte, tremble et se presse.
const { joue } = await import(typeof document === 'undefined' ? './moitie.mjs' : '/test/bots/moitie.mjs');
export const NUL = { vue: 0.06, leurre: 0.55, doigt: 8, angle: 0.24, tempo: 0.13, pense: 1.2, axes: 1 };
export default joue(NUL);
