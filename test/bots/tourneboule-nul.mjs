// Débutant : va au trou le plus proche sans voir les épines ni la suite, hésite, et n'ose pas faire lâcher Octave.
const { joue } = await import(typeof document === 'undefined' ? './tourneboule.mjs' : '/test/bots/tourneboule.mjs');
export default joue({ vite: 1.9, pense: 0.85, vise: 0.16, erreur: 0.25, choix: 'proche', aveugle: 'pique', oct: false, etoile: 0, retard: 0.1 });
