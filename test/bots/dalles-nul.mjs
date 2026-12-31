// Débutant : retient quatre pas, tape lentement, part souvent sans regarder une deuxième fois et suit mal les surprises.
const { joue } = await import(typeof document === 'undefined' ? './dalles.mjs' : '/test/bots/dalles.mjs');
export const NUL = { C: 4.1, tape: 0.66, part: 0.8, pivot: 1.9, troc: 0.45, doute: 1, relit: 2, patience: 0.5, sent: 0.6, bruit: 16 };
export default joue(NUL);
