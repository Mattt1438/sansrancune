// As : réagit vite, vise juste, avance au maximum quand c'est sans danger.
const { joue, AVANT } = await import(typeof document === 'undefined' ? './hockey.mjs' : '/test/bots/hockey.mjs');
export const AS = { delai: 0.18, bruit: 8, main: 700, prof: { ...AVANT, feinte: 330, duo: 310, rafale: 300, tir: 400, passe: 340, tic: 340, retour: 340 } };
export default joue(AS);
