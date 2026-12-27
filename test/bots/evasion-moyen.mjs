// Joueur moyen : esquive plus tôt, ne cherche pas à frôler et lit mal un rang sur dix.
const { joue } = await import(typeof document === 'undefined' ? './evasion.mjs' : '/test/bots/evasion.mjs');
export default joue({ vise: 0.42, tremble: 0.09, oubli: 0.09, voit: 1.1, avide: 0.6 });
