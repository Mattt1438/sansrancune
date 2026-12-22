// Vitrine : l'as, mais il commence au plateau voulu (mem.k0) pour les captures. node test/voir.mjs peinture --bot peinture-vitrine.mjs
import { joueur } from './peinture.mjs';
export default joueur({ plan: true, err: 0, pace: 0.35, think: 0.9 });
