// Débutant : reste près de son but et court après la rondelle, sans lire la flèche ni les lobes.
const { joue } = await import(typeof document === 'undefined' ? './hockey.mjs' : '/test/bots/hockey.mjs');
export const NUL = { delai: 0.4, bruit: 40, main: 280, suit: false, relais: false, surf: false, aveugle: ['lobe', 'geante', 'passe', 'tic', 'feinte', 'duo', 'rafale', 'retour'], prof: { tir: 200, repos: 200, duo: 200 } };
export default joue(NUL);
