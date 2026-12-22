// Première partie d'un humain : lit les formes, pas les calculs, réagit tard, vise large.
import { joueur } from './essaim-moyen.mjs';
export default joueur(import.meta.url, { vue: 260, juste: 0.5, forme: 0.8, evite: 0.55, file: 0.45, mur: 0.45, flou: 110, vite: 9 });
