// Joueur moyen : lit les flèches un peu tard, vise moins juste et reste à mi-distance sauf pour les lobes.
const { joue } = await import(typeof document === 'undefined' ? './hockey.mjs' : '/test/bots/hockey.mjs');
export const MOYEN = { delai: 0.32, bruit: 26, main: 360, prof: { tir: 300, feinte: 220, passe: 240, tic: 240, lobe: 110, duo: 220, rafale: 190, geante: 330, retour: 230, repos: 220 } };
export default joue(MOYEN);
