// Calendrier partagé par l'app et le serveur (worker/) : aucun import ici, sinon le serveur embarquerait tous les jeux.
// Chaque entrée est une liste de jeux, qui sert à plusieurs saisons. Ne JAMAIS modifier une liste entamée : en ajouter une, datée plus tard.
// Ainsi un téléphone pas encore à jour joue le même jeu que les autres, et l'historique ne bouge pas.
export const SEASONS = [
  { from: 20261221, games: ['lancer', 'essaim', 'trounoir', 'carrousel'] },
  { from: 20261225, games: ['tremplin', 'golf', 'rover', 'goupilles', 'passerelle', 'tour', 'boulons', 'bouchon',
    'penalty', 'sumo', 'alunissage', 'rempart', 'cascade', 'boule', 'fioles', 'triplette', 'curling',
    'arc', 'fronde', 'lavage', 'peinture', 'echeveau', 'soute', 'aiguillage', 'fusion', 'balance'] },
  // Listes en toutes lettres : ajouter un jeu à GAMES ne doit pas changer une liste entamée. Ordre choisi pour qu'un jeu revienne après 20 jours au moins.
  { from: 20270120, games: ['sumo', 'bouchon', 'tour', 'goupilles', 'alunissage', 'lavage', 'lancer', 'penalty', 'rover', 'golf',
    'fronde', 'curling', 'echeveau', 'essaim', 'boulons', 'fusion', 'aiguillage', 'cascade', 'triplette', 'tremplin',
    'boule', 'arc', 'trounoir', 'peinture', 'fioles', 'passerelle', 'balance', 'soute', 'carrousel', 'rempart'] },
];

export const dayNum = d => Math.round(Date.UTC(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100) / 864e5);
export const numDay = n => { const d = new Date(n * 864e5); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
// Ne pas fusionner les deux premières listes : l'ordre des jeux est mélangé liste par liste, le jeu de chaque jour changerait.
// Une saison = une semaine, du lundi au dimanche, quelle que soit la liste de jeux. left : jours qui restent après `day`.
// La saison 1 est plus longue : 14 jours, du 21 décembre 2026 au dimanche 3 janvier 2027.
export const SEMAINES = 20270104;          // lundi, premier jour de la saison 2
export function seasonOf(day) {
  const un = dayNum(SEASONS[0].from), deux = dayNum(SEMAINES), d = Math.max(dayNum(day), un), c = Math.floor((d - deux) / 7);
  const from = c < 0 ? un : deux + c * 7, total = c < 0 ? deux - un : 7, to = from + total - 1;
  return { no: Math.max(c, -1) + 2, from: numDay(from), to: numDay(to), total, left: to - d };
}
