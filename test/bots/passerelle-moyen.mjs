// Joueur moyen : suit la route au milieu, ramasse ce qui traîne devant lui, coupe seulement quand il a large.
import { pilote } from './passerelle.mjs';
export default pilote({ audace: 0.35, reserve: 7, garde: 0, seuil: 0, visee: 0.5, voit: 48, suit: 90 });
