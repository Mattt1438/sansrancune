// Débutant : réagit tard et sans régularité, confond les gestes, ne pense pas aux pièces.
const { joue } = await import(typeof document === 'undefined' ? './evasion.mjs' : '/test/bots/evasion.mjs');
export default joue({ vise: 0.45, tremble: 0.16, oubli: 0.24, voit: 0.85, avide: 0, choix: 'reste' });
