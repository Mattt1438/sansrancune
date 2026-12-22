// As : mains rapides et précises, et il prévoit la boucle pour les cinq prochains trains.
import { joue } from './aiguillage.mjs';
export default joue({ pace: 0.36, react: 0.28, seen: 3, err: 0.01, plans: 32, fin: 12 });
