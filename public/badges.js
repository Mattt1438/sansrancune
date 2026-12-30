import { dayNum, seasonOf } from './saisons.js';

// Deux paliers de record et un geste propre à chaque jeu du calendrier.
export const challenges = {
  lancer: [300, 'Catapulte', 1000, 'En orbite', 'Angle idéal', 'Réussir un lâcher parfait'],
  tremplin: [500, 'Petit bond', 1300, 'En apesanteur', 'Pieds joints', 'Réussir une réception parfaite'],
  curling: [500, 'Sur la glace', 1600, 'Maître du balai', 'Plein centre', 'Arrêter une pierre au cœur de la cible'],
  golf: [1500, 'Sur le green', 15000, 'As du cratère', 'Coup de maître', 'Réussir un trou en un'],
  penalty: [1000, 'Titulaire', 4500, 'Soulier d’or', 'Buteur', 'Marquer 10 buts de suite'],
  rover: [400, 'En piste', 1600, 'Grand voyageur', 'Acrobate', 'Réussir un salto'],
  arc: [800, 'Archer', 3500, 'Œil de lynx', 'Brochette', 'Percer 5 ballons avec une flèche'],
  sumo: [2000, 'Poids plume', 15000, 'Poids lourd', 'Muraille', 'Bloquer une attaque'],
  fronde: [800, 'Élastique', 4500, 'Stratosphère', 'Comète', 'Se transformer en comète'],
  alunissage: [800, 'En approche', 3000, 'Pilote lunaire', 'Sur un nuage', 'Réussir un alunissage parfait'],
  essaim: [500, 'Escadrille', 2500, 'Nuée', 'En duel', 'Éliminer un essaim adverse'],
  trounoir: [4000, 'Petit creux', 35000, 'Gargantua', 'Décollage annulé', 'Avaler la fusée'],
  goupilles: [600, 'Mécano', 2800, 'Plein gaz', 'Ravitaillement', 'Réussir 3 tableaux dans une partie'],
  rempart: [1000, 'Bouclier', 4000, 'Forteresse', 'Ange gardien', 'Sauver au moins 4 Pépin dans une partie'],
  cascade: [800, 'Ruisseau', 6000, 'Déluge', 'À ras bord', 'Remplir une cuve à 100 %'],
  boule: [1000, 'Flocon', 5000, 'Avalanche', 'Ça roule', 'Franchir un palier de taille'],
  passerelle: [800, 'Sur les planches', 6500, 'Au sommet', 'En tête', 'Franchir la ligne en premier'],
  tour: [400, 'Donjon', 2800, 'Citadelle', 'Architecte', 'Trouver un ordre parfait après la première tour'],
  lavage: [1200, 'Coup de propre', 5000, 'Impeccable', 'Chasse au trésor', 'Découvrir un trésor'],
  peinture: [500, 'Apprenti', 2500, 'Grand maître', 'Sans détour', 'Peindre un tableau en un minimum de coups'],
  carrousel: [1500, 'Premier tour', 9000, 'Manège enchanté', 'Express', 'Finir un tableau avec plus de 60 points de rapidité'],
  fioles: [1000, 'Chimiste', 6000, 'Alchimiste', 'Pur cristal', 'Réussir un tri parfait'],
  bouchon: [3000, 'Feu vert', 25000, 'Voie rapide', 'Prioritaire', 'Libérer le VIP'],
  boulons: [1200, 'Tournevis', 6500, 'Chef d’atelier', 'Démontage', 'Terminer 3 tableaux dans une partie'],
  echeveau: [2000, 'Fil rouge', 12000, 'Fil d’Ariane', 'Rafle', 'Faire une rafle après le premier tableau'],
  soute: [700, 'Bagagiste', 3500, 'Long courrier', 'Au complet', 'Remplir une soute entièrement'],
  aiguillage: [300, 'Quai de gare', 1600, 'Grande vitesse', 'Chef de gare', 'Livrer 20 wagons dans une partie'],
  triplette: [3000, 'Petit joueur', 30000, 'Collectionneur', 'Coup double', 'Finir deux paires de suite'],
  fusion: [3000, 'Étincelle', 30000, 'Supernova', 'Solaire', 'Créer un soleil'],
  balance: [800, 'Équilibriste', 5000, 'Funambule', 'À la perfection', 'Finir avec 2 mobiles parfaits'],
};

function badge(name, goal, value, max = 1, rarity = 'bronze', unit = '') {
  return { name, goal, value: +value, max, rarity, unit, earned: value >= max };
}

export function achievements(s, game) {
  let tries = 0, time = 0, best = 0, improved = false, doubled = false, feat = false;
  for (const r of Object.values(s.days)) if (r.game === game) {
    tries += r.tries; time += r.time; best = Math.max(best, r.best);
    improved ||= r.best > r.first;
    const first = r.first || r.positive;
    doubled ||= first > 0 && r.best >= 2 * first;
    feat ||= !!r.feat;
  }
  const wins = s.honors?.wins?.[game] || 0;
  const [low, a, high, b, c, goal] = challenges[game];
  const unit = ['lancer', 'tremplin', 'rover'].includes(game) ? 'm' : 'points';
  return [
    badge('Premier pas', 'Terminer une partie', tries),
    badge('Accro', 'Faire 10 parties', tries, 10),
    badge('Infatigable', 'Faire 50 parties', tries, 50, 'argent'),
    badge('Obsession', 'Faire 100 parties', tries, 100, 'or'),
    badge('En rythme', 'Jouer 10 minutes', time, 600, 'argent', 's'),
    badge('Marathonien', 'Jouer 1 heure', time, 3600, 'or', 's'),
    badge('Progression', 'Battre ton premier score du jour', improved),
    badge('Exploit', 'Doubler ton premier score non nul du jour', doubled, 1, 'argent'),
    badge('Champion', 'Gagner une journée', wins, 1, 'or'),
    badge('Légende', 'Gagner 3 journées', wins, 3, 'diamant'),
    badge(a, 'Atteindre ' + low + ' ' + unit, best, low),
    badge(b, 'Atteindre ' + high + ' ' + unit, best, high, 'or'),
    badge(c, goal, feat, 1, 'diamant'),
  ];
}

export function collection(s) {
  const groups = Object.fromEntries(Object.keys(challenges).map(id => [id, achievements(s, id)]));
  let previous, streak = 0, longest = 0, tries = 0, explored = 0;
  const seasons = new Map();
  for (const d of Object.keys(s.days).sort()) {
    const r = s.days[d];
    if (!Object.hasOwn(challenges, r.game) || +d < 20261221) continue;
    tries += r.tries;
    const n = dayNum(+d), season = seasonOf(+d);
    streak = previous === n - 1 ? streak + 1 : 1;
    longest = Math.max(longest, streak); previous = n;
    if (!seasons.has(season.no)) seasons.set(season.no, new Set());
    explored = Math.max(explored, seasons.get(season.no).add(r.game).size);
  }
  const h = s.honors || {};
  groups.global = [
    badge('Explorateur', 'Jouer aux 30 jeux d’une saison', explored, 30, 'or'),
    badge('Fidèle', 'Jouer 7 jours de suite', longest, 7, 'argent'),
    badge('Irréductible', 'Jouer 30 jours de suite', longest, 30, 'diamant'),
    badge('Roi de la saison', 'Remporter une saison', !!h.crown, 1, 'diamant'),
    badge('Centurion', 'Cumuler 100 parties', tries, 100, 'argent'),
    badge('No life', 'Cumuler 1 000 parties', tries, 1000, 'or'),
    badge('Inventeur', 'Faire accepter une idée', !!h.idea, 1, 'or'),
    badge('Citoyen', 'Voter sur 10 idées', h.votes || 0, 10),
    badge('Sur le fil', 'Devancer un adversaire d’un point en fin de journée', !!h.edge, 1, 'argent'),
  ];
  const earned = Object.values(groups).flat().filter(b => b.earned).length;
  groups.global.push(badge('Sans rancune', 'Gagner les 399 autres badges', earned, 399, 'diamant'));
  return groups;
}
