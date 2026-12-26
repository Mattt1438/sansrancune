// As : 20 ms d'écart type, presque aucun oubli, va au bout des solos.
const { joue } = await import(typeof document === 'undefined' ? './fanfare.mjs' : '/test/bots/fanfare.mjs');
export const AS = { sd: 0.02, oubli: 0.002, croche: 0.002, bonnet: 0, vide: 0, noir: 1.3, solo: 16 };
export default joue(AS);
