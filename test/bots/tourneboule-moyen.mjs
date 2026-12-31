// Joueur moyen : lit moins vite, tourne moins vite et se trompe parfois de côté.
const { joue } = await import(typeof document === 'undefined' ? './tourneboule.mjs' : '/test/bots/tourneboule.mjs');
export default joue({ vite: 2.6, pense: 0.4, vise: 0.09, erreur: 0.12, etoile: 0.4, retard: 0.05 });
