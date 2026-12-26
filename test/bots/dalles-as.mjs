// Excellent joueur : empan de champion, doigt vif, sait quand il doute.
const { joue } = await import(typeof document === 'undefined' ? './dalles.mjs' : '/test/bots/dalles.mjs');
export const AS = { C: 7.8, tape: 0.27, part: 0.34, pivot: 0.8, troc: 0.06, doute: 0.35, sent: 0.88, oubli: 0.006 };
export default joue(AS);
