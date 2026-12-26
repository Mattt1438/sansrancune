// As : l'œil sûr, compare tous les sens de coupe et prend un peu plus son temps.
const { joue } = await import(typeof document === 'undefined' ? './moitie.mjs' : '/test/bots/moitie.mjs');
export const AS = { vue: 0.011, leurre: 0.03, doigt: 2, angle: 0.04, tempo: 0.03, pense: 1.4, axes: 10 };
export default joue(AS);
