// Versements permis, au hasard et vite : montre les culs-de-sac et la paillasse éventée.
import { joue, libres } from './fioles.mjs';
export default joue({ pas: 0.6, regarde: 0.5, choix: (g, o, r) => { const l = libres(g); return l.length && [0, ...l[Math.floor(r() * l.length)]]; } });
