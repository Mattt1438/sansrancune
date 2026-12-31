// Joueur moyen : empan plus court, moins rapide, se fie parfois trop à lui.
const { joue } = await import(typeof document === 'undefined' ? './dalles.mjs' : '/test/bots/dalles.mjs');
export const MOYEN = { C: 5.2, tape: 0.46, part: 0.6, pivot: 1.5, troc: 0.25, doute: 0.7, relit: 2, sent: 0.65 };
export default joue(MOYEN);
