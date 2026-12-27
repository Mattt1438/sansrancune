// As : frôle tout, ramasse tout, ne se trompe presque jamais.
const { joue } = await import(typeof document === 'undefined' ? './evasion.mjs' : '/test/bots/evasion.mjs');
export default joue({ vise: 0.23, tremble: 0.022, oubli: 0.006, voit: 1.5, avide: 1.2 });
