// Débutant : lance tout droit à la va-vite, frotte par à-coups, à fond, sans regarder l'anneau ; après un échec, il imite la main.
import { joue } from './curling.mjs';
const b = joue({ ml: 0.25, lent: 1.6, ma: 0.1, mq: 0.05, choix: 3, frotte: 2 }), sans = joue({ ml: 0.25, lent: 1.6, ma: 0.1, mq: 0.05, choix: 3, frotte: 0 });
export default (game, t, act, m) => (Math.floor(t / 1.1) % 3 && game.g.phase === 'glisse' ? sans : b)(game, t, act, m);
