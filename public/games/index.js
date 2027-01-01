import { rng } from '../core.js';
import { SEASONS, dayNum, numDay } from '../saisons.js';
export { SEASONS, dayNum, numDay, seasonOf } from '../saisons.js';

// Catalogue. Le calendrier est dans saisons.js. Un jeu sans `load` est annoncé mais pas encore jouable.
// pal : fond du jeu (bg), fond des écrans s'il doit être plus foncé (ui), encre (texte), accent (bouton) et son texte (on), mer/terre/sommets (planète).
// perTry : nouvelle donne à chaque essai, la même pour tous (casse-têtes à solution). hand : 'tire', 'tient' ou 'tape', le geste que montre la main de départ.
// direct : le premier toucher joue déjà le coup (sinon il ne fait que lancer un jeu de tape).
export const GAMES = {
  // Arcade : un geste, un perso, un score en mètres ou en points
  lancer: { name: 'Lancer de Pépin', family: 'Arcade', unit: 'm', rule: 'Tape pour lâcher Pépin.', gesture: 'tape',
    pal: { ui: '#1262c4', bg: '#3aa0ff', ink: '#ffffff', accent: '#ff8a2b', on: '#2b1000', land: '#f2f7ff', sea: '#9fd0ff', high: '#ffffff' }, load: () => import('./lancer.js') },
  tremplin: { name: 'Tremplin', family: 'Arcade', unit: 'm', rule: 'Maintiens pour t’accroupir, relâche au bord.', gesture: 'tape', direct: true,
    pal: { ui: '#7a2a8c', bg: '#b44ac0', ink: '#ffffff', accent: '#ffe14d', on: '#3a2500', land: '#ffd0ec', sea: '#8e3aa6', high: '#ffffff' }, load: () => import('./tremplin.js') },
  curling: { name: 'Curling lunaire', family: 'Arcade', rule: 'Lance, puis frotte la glace.', gesture: 'glisse',
    pal: { ui: '#1f5fa8', bg: '#8fd0ff', ink: '#ffffff', accent: '#ff5a4d', on: '#2a0400', land: '#ffffff', sea: '#5aa9e6', high: '#e6f6ff' }, load: () => import('./curling.js') },
  golf: { name: 'Golf de cratère', family: 'Arcade', rule: 'Tire en arrière, vise, lâche.', gesture: 'glisse',
    pal: { ui: '#1d6b34', bg: '#3fae5a', ink: '#ffffff', accent: '#ffffff', on: '#14502a', land: '#c8f27a', sea: '#2a8a45', high: '#f4ffd0' }, load: () => import('./golf.js') },
  penalty: { name: 'Penalty orbital', family: 'Arcade', rule: 'Glisse du ballon au but, courbe le tir.', gesture: 'glisse',
    pal: { ui: '#0c6b4f', bg: '#17a877', ink: '#ffffff', accent: '#ffd84a', on: '#2e2300', land: '#d8ff9a', sea: '#0b7a58', high: '#ffffff' }, load: () => import('./penalty.js') },
  rover: { name: 'Rover fou', family: 'Arcade', unit: 'm', rule: 'Maintiens pour accélérer.', gesture: 'tape', direct: true,
    pal: { ui: '#a8430f', bg: '#ff8f3f', ink: '#ffffff', accent: '#ffffff', on: '#8a350a', land: '#ffcf8a', sea: '#c9581c', high: '#fff1d6' }, load: () => import('./rover.js') },
  arc: { name: 'Vent solaire', family: 'Arcade', rule: 'Tire, vise contre le vent, lâche.', gesture: 'glisse', hand: 'tire',
    pal: { bg: '#ffb3a1', ink: '#4a1530', accent: '#a3154f', on: '#ffffff', land: '#ff7d6b', sea: '#f08f86', high: '#ffe9d6' }, load: () => import('./arc.js') },
  sumo: { name: 'Sumo spatial', family: 'Arcade', rule: 'Glisse pour pousser, lâche pour bloquer.', gesture: 'glisse',
    pal: { ui: '#8a1f5c', bg: '#e0529a', ink: '#ffffff', accent: '#fff06a', on: '#352a00', land: '#ffc2dd', sea: '#b8357a', high: '#ffffff' }, load: () => import('./sumo.js') },
  fronde: { name: 'Fronde', family: 'Arcade', rule: 'Tape pour sauter d’une orbite à l’autre.', gesture: 'tape', direct: true,
    pal: { bg: '#1c2350', ink: '#ffffff', accent: '#6be8ff', on: '#06222b', land: '#ff7ab8', sea: '#121738', high: '#ffd1e6' }, load: () => import('./fronde.js') },
  alunissage: { name: 'Alunissage', family: 'Arcade', rule: 'Appuie pour freiner, pose-toi sur la cible.', gesture: 'tape', direct: true,
    pal: { bg: '#d9dcef', ink: '#262048', accent: '#e8481f', on: '#1a0500', land: '#a9afd6', sea: '#bfc4e2', high: '#ffffff' }, load: () => import('./alunissage.js') },
  demolition: { name: 'Badaboum !', family: 'Arcade', rule: 'Glisse pour tourner. Tape la même couleur.', gesture: 'glisse', hand: 'tape', perTry: true,
    pal: { bg: '#34256c', ink: '#ffffff', accent: '#ffdb55', on: '#361f46', land: '#ff647d', sea: '#5035aa', high: '#ffda80' }, load: () => import('./demolition.js') },
  chamboule: { name: 'Chamboule-tout', family: 'Arcade', rule: 'Tape où lancer, fais tout tomber.', gesture: 'tape', direct: true, perTry: true,
    pal: { ui: '#a81f30', bg: '#2c1a4d', ink: '#ffffff', accent: '#ffd23f', on: '#3a2500', land: '#fff3d6', sea: '#d8343f', high: '#38c6b4' }, load: () => import('./chamboule.js') },
  bowling: { name: 'Bowling', family: 'Arcade', rule: 'Glisse la boule vers les quilles.', gesture: 'glisse', direct: true,
    pal: { bg: '#16363d', ink: '#ffffff', accent: '#ffd694', on: '#16363d', land: '#edb573', sea: '#28565b', high: '#fff2d2' }, load: () => import('./bowling.js') },
  slalom: { name: 'Slalom géant', family: 'Arcade', unit: 'm', rule: 'Tape pour tourner, frôle les piquets.', gesture: 'tape', direct: true,
    pal: { bg: '#efe8ff', ink: '#2a1660', accent: '#d11a3c', on: '#ffffff', land: '#ffffff', sea: '#c9b8f2', high: '#ff8a9c' }, load: () => import('./slalom.js') },
  hockey: { name: 'Gardien givré', family: 'Arcade', rule: 'Glisse le gardien, arrête les rondelles.', gesture: 'glisse',
    pal: { bg: '#12325f', ink: '#ffffff', accent: '#ff5d52', on: '#2a0400', land: '#ffffff', sea: '#0c2447', high: '#bfe6ff' }, load: () => import('./hockey.js') },
  basket: { name: 'Panier volant', family: 'Arcade', rule: 'Tape pour rebondir jusqu’au panier.', gesture: 'tape', direct: true,
    pal: { bg: '#ffd9a8', ink: '#3b1a10', accent: '#5a2bc4', on: '#ffffff', land: '#ff8636', sea: '#f2b777', high: '#ffffff' }, load: () => import('./basket.js') },
  grandprix: { name: 'Grand Prix', family: 'Arcade', rule: 'Appuie pour freiner, juste avant le virage.', gesture: 'tape', direct: true,
    pal: { bg: '#d8f0c8', ink: '#1d2b1a', accent: '#c4152b', on: '#ffffff', land: '#7cc36a', sea: '#a9d894', high: '#ffffff' }, load: () => import('./grandprix.js') },
  peche: { name: 'Pêche aux comètes', family: 'Arcade', rule: 'Descends en évitant tout, remonte en attrapant.', gesture: 'glisse',
    pal: { bg: '#0a5f86', ink: '#ffffff', accent: '#ffb52b', on: '#331f00', land: '#ff8f6b', sea: '#07435f', high: '#d6f4ff' }, load: () => import('./peche.js') },
  // Coup d'œil, oreille et mémoire
  moitie: { name: 'Pile la moitié', family: 'Arcade', rule: 'Coupe en deux parts égales, d’un trait.', gesture: 'glisse', perTry: true,
    pal: { bg: '#f6efe4', ink: '#2b1a3a', accent: '#0b7a53', on: '#ffffff', land: '#ff9d5c', sea: '#dccfb8', high: '#ffffff' }, load: () => import('./moitie.js') },
  foule: { name: 'Où est Pépin ?', family: 'Arcade', rule: 'Trouve Pépin dans la foule, tape-le.', gesture: 'tape', direct: true, perTry: true,
    pal: { bg: '#ff8fb8', ink: '#3d0a2a', accent: '#3d0a2a', on: '#ffffff', land: '#ffe08a', sea: '#ec6f9f', high: '#ffffff' }, load: () => import('./foule.js') },
  fanfare: { name: 'La fanfare', family: 'Arcade', rule: 'Tape en mesure avec l’orchestre.', gesture: 'tape', direct: true,
    pal: { bg: '#6b0f2a', ink: '#ffffff', accent: '#ffc94a', on: '#3a2200', land: '#ffc94a', sea: '#4a081b', high: '#ffe9c2' }, load: () => import('./fanfare.js') },
  dalles: { name: 'Chemin de lune', family: 'Casse-tête', rule: 'Retiens le chemin, puis refais-le.', gesture: 'tape', direct: true, perTry: true,
    pal: { bg: '#43281e', ink: '#ffffff', accent: '#7df0c8', on: '#06302a', land: '#c99a6b', sea: '#291b14', high: '#fff0d2' }, load: () => import('./dalles.js') },
  // Pub : ceux qu'on voit dans les pubs, mais pour vrai
  tourneboule: { name: 'Tourneboule', family: 'Arcade', rule: 'Tourne le labyrinthe, fais tomber Pépin dehors.', gesture: 'glisse',
    pal: { bg: '#1d4d3b', ink: '#ffffff', accent: '#ffd166', on: '#332200', land: '#9fe8b4', sea: '#143629', high: '#e9ffd9' }, load: () => import('./tourneboule.js') },
  evasion: { name: 'La grande évasion', family: 'Arcade', rule: 'Glisse : de côté, en haut, en bas. Frôle tout.', gesture: 'glisse',
    pal: { bg: '#3b2f8c', ink: '#ffffff', accent: '#3fe0a0', on: '#06321f', land: '#ff8f6b', sea: '#241c63', high: '#ffe0b0' }, load: () => import('./evasion.js') },
  essaim: { name: 'Essaim', family: 'Pub', rule: 'Glisse, fais grossir l’essaim, évite les scies.', gesture: 'glisse',
    pal: { ui: '#087376', bg: '#0fa3a3', ink: '#ffffff', accent: '#ffd23f', on: '#3a2500', land: '#ffd23f', sea: '#0b7285', high: '#fff3c4' }, load: () => import('./essaim.js') },
  trounoir: { name: 'Trou noir', family: 'Pub', rule: 'Glisse et avale tout, sauf les mines.', gesture: 'glisse',
    pal: { bg: '#ffc02e', ink: '#2a1240', accent: '#2a1240', on: '#ffffff', land: '#ff6b4a', sea: '#e89a00', high: '#fff0c2' }, load: () => import('./trounoir.js') },
  goupilles: { name: 'Goupilles', family: 'Pub', rule: 'Remplis la navette, une goupille à la fois.', gesture: 'tape', direct: true, perTry: true,
    pal: { bg: '#2b3a8f', ink: '#ffffff', accent: '#ff8a55', on: '#2b0d00', land: '#ff9a5c', sea: '#1f2a6b', high: '#ffe0c2' }, load: () => import('./goupilles.js') },
  rempart: { name: 'Rempart', family: 'Pub', rule: 'Trace un trait pour protéger Pépin.', gesture: 'glisse',
    pal: { bg: '#fff1c9', ink: '#3a2412', accent: '#d9341f', on: '#ffffff', land: '#9ad66b', sea: '#f2d58a', high: '#ffffff' }, load: () => import('./rempart.js') },
  cascade: { name: 'Cascade', family: 'Pub', rule: 'Glisse pour viser, lâche pour verser.', gesture: 'glisse',
    pal: { ui: '#5b2bb0', bg: '#9a5cff', ink: '#ffffff', accent: '#5dffb0', on: '#00301b', land: '#ffd36b', sea: '#7238d1', high: '#fff2cc' }, load: () => import('./cascade.js') },
  boule: { name: 'Boule de neige', family: 'Pub', rule: 'Roule, grossis, écrase plus petit que toi.', gesture: 'glisse',
    pal: { bg: '#dff3ff', ink: '#17355c', accent: '#d8255e', on: '#ffffff', land: '#ffffff', sea: '#a9d8f5', high: '#7fc48a' }, load: () => import('./boule.js') },
  passerelle: { name: 'Passerelle', family: 'Pub', rule: 'Glisse, ramasse des planches, franchis le vide.', gesture: 'glisse',
    pal: { bg: '#8fe3e8', ink: '#12324a', accent: '#ff6d80', on: '#3a000c', land: '#ffe08a', sea: '#4fc3cf', high: '#ffffff' }, load: () => import('./passerelle.js') },
  tour: { name: 'La tour', family: 'Pub', rule: 'Tape plus petit que toi pour grossir.', gesture: 'tape', direct: true,
    pal: { bg: '#f3e3c3', ink: '#3a1f4d', accent: '#7a3ff2', on: '#ffffff', land: '#e0a84f', sea: '#cdb98f', high: '#ffffff' }, load: () => import('./tour.js') },
  lavage: { name: 'Grand lavage', family: 'Pub', rule: 'Glisse le jet, livre des engins propres.', gesture: 'glisse',
    pal: { bg: '#7fe0c3', ink: '#0e3a3a', accent: '#0e3a3a', on: '#ffffff', land: '#ffffff', sea: '#4fc4a5', high: '#ffe27a' }, load: () => import('./lavage.js') },
  peinture: { name: 'Coup de peinture', family: 'Pub', rule: 'Glisse pour rouler et peindre tout le sol.', gesture: 'glisse', perTry: true,
    pal: { bg: '#ffd9ec', ink: '#4b1246', accent: '#6a1fd0', on: '#ffffff', land: '#ff8fc4', sea: '#f5b5d6', high: '#8fe8ff' }, load: () => import('./peinture.js') },
  // Casse-tête
  carrousel: { name: 'Carrousel', family: 'Casse-tête', rule: 'Tape une pile pour la mettre en orbite.', gesture: 'tape', direct: true,
    pal: { ui: '#c23327', bg: '#ff6f59', ink: '#ffffff', accent: '#ffffff', on: '#8f1f1a', land: '#ffe08a', sea: '#c93f3a', high: '#fff6de' }, load: () => import('./carrousel.js') },
  fioles: { name: 'Fioles', family: 'Casse-tête', rule: 'Tape une fiole, puis verse dans une autre.', gesture: 'tape', direct: true, perTry: true,
    pal: { bg: '#123f46', ink: '#ffffff', accent: '#ffc857', on: '#332100', land: '#4fd1b5', sea: '#0b2c31', high: '#c8fff0' }, load: () => import('./fioles.js') },
  bouchon: { name: 'Bouchon', family: 'Casse-tête', rule: 'Tape un vaisseau dont la voie est libre.', gesture: 'tape', direct: true,
    pal: { bg: '#5a35c9', ink: '#ffffff', accent: '#3ff0c0', on: '#06352a', land: '#ff9ad5', sea: '#3f229a', high: '#ffe3f5' }, load: () => import('./bouchon.js') },
  boulons: { name: 'Boulons', family: 'Casse-tête', rule: 'Tape les boulons des couleurs demandées.', gesture: 'tape', direct: true,
    pal: { bg: '#b9e86b', ink: '#1d3b12', accent: '#1d3b12', on: '#ffffff', land: '#ffb84d', sea: '#8ac43d', high: '#fffbd6' }, load: () => import('./boulons.js') },
  echeveau: { name: 'Écheveau', family: 'Casse-tête', rule: 'Déplace les bouts pour démêler les câbles.', gesture: 'glisse', perTry: true,
    pal: { bg: '#37304a', ink: '#ffffff', accent: '#ff9d5c', on: '#2e1200', land: '#b9a5ff', sea: '#272136', high: '#ffe1c9' }, load: () => import('./echeveau.js') },
  soute: { name: 'Soute', family: 'Casse-tête', rule: 'Remplis la soute. Tape un bagage : il tourne.', gesture: 'glisse', perTry: true,
    pal: { bg: '#e9c79a', ink: '#3b2010', accent: '#1c5fae', on: '#ffffff', land: '#c98a4b', sea: '#d8ae78', high: '#fff3df' }, load: () => import('./soute.js') },
  aiguillage: { name: 'Aiguillage', family: 'Casse-tête', rule: 'Tape les aiguillages, chaque wagon à sa gare.', gesture: 'tape', direct: true,
    pal: { bg: '#b7d88a', ink: '#22361a', accent: '#b3261e', on: '#ffffff', land: '#7fb050', sea: '#93bd62', high: '#f4ffd9' }, load: () => import('./aiguillage.js') },
  triplette: { name: 'Triplette', family: 'Casse-tête', rule: 'Tape trois pareils avant que le plateau déborde.', gesture: 'tape', direct: true, perTry: true,
    pal: { ui: '#14609a', bg: '#35a7f0', ink: '#ffffff', accent: '#ffe45c', on: '#2e2600', land: '#ffb27a', sea: '#1b7fc4', high: '#fff0dd' }, load: () => import('./triplette.js') },
  fusion: { name: 'Fusion', family: 'Casse-tête', rule: 'Vise, lâche, fusionne les planètes pareilles.', gesture: 'glisse', hand: 'tape',
    pal: { bg: '#2a1452', ink: '#ffffff', accent: '#ff7edb', on: '#33002a', land: '#7ee0ff', sea: '#1b0c38', high: '#ffe9a8' }, load: () => import('./fusion.js') },
  balance: { name: 'Balance', family: 'Casse-tête', rule: 'Accroche tout pour que le mobile reste droit.', gesture: 'glisse', perTry: true,
    pal: { bg: '#f7a7a0', ink: '#451420', accent: '#451420', on: '#ffffff', land: '#fff0d9', sea: '#e88a84', high: '#ffffff' }, load: () => import('./balance.js') },
};
for (const id in GAMES) GAMES[id].id = id;

export function gameOf(day) {
  const s = SEASONS.findLast(s => s.from <= day) || SEASONS[0], n = s.games.length;
  const i = Math.max(0, dayNum(day) - dayNum(s.from)), order = c => rng(s.from + c * 7919).shuffle(s.games);
  const c = Math.floor(i / n), o = order(c);
  if (c && s.semaine) {   // jamais deux fois le même dans une semaine : un jeu des 6 derniers jours attend son tour. Il faut 18 jeux, pour que la fin de l'ordre ne bouge pas.
    const vus = order(c - 1).slice(-6), tard = o.slice(0, 6).filter(g => vus.includes(g)), l = o.filter(g => !tard.includes(g));
    l.splice(6, 0, ...tard); return l[i % n];
  }
  if (c && n > 2 && o[0] === order(c - 1).at(-1)) [o[0], o[1]] = [o[1], o[0]];  // jamais deux jours de suite le même (le dernier ne bouge pas)
  return o[i % n];
}
// Pas encore dans une saison : à l'entraînement seulement.
export const enEssai = id => !SEASONS.some(s => s.games.includes(id));
export const seedOf = day => Math.imul(day, 2654435761) >>> 0;
