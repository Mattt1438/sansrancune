// Débutant : 110 ms d'écart type, oublie surtout les contretemps, réveille des bonnets, tape parfois pour rien.
const { joue } = await import(typeof document === 'undefined' ? './fanfare.mjs' : '/test/bots/fanfare.mjs');
export const NUL = { sd: 0.11, oubli: 0.08, croche: 0.12, bonnet: 0.3, vide: 0.05, solo: 5 };
export default joue(NUL);
