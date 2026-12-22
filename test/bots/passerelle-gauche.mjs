// Débutant maladroit : vise les planches à 50 degrés près, ne coupe jamais. Il doit presque toujours voir l'arrivée.
import { pilote } from './passerelle.mjs';
export default pilote({ audace: 0, reserve: 0, garde: 0, seuil: 0, visee: 0.9, voit: 40, suit: 100 });
