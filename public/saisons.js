// Calendrier partagé par l'app et le serveur (worker/) : aucun import ici, sinon le serveur embarquerait tous les jeux.
// Ne JAMAIS modifier une saison entamée : ajouter une saison datée plus tard.
// Ainsi un téléphone pas encore à jour joue le même jeu que les autres, et l'historique ne bouge pas.
export const SEASONS = [
  { from: 20261221, rodage: true, games: ['lancer', 'essaim', 'trounoir', 'carrousel'] },
  { from: 20261225, games: ['tremplin', 'golf', 'rover', 'goupilles', 'passerelle', 'tour', 'boulons', 'bouchon',
    'penalty', 'sumo', 'alunissage', 'rempart', 'cascade', 'boule', 'fioles', 'triplette', 'curling',
    'arc', 'fronde', 'lavage', 'peinture', 'echeveau', 'soute', 'aiguillage', 'fusion', 'balance'] },
  // Listes en toutes lettres : ajouter un jeu à GAMES ne doit pas changer une saison entamée. Ordre choisi pour qu'un jeu revienne après 20 jours au moins.
  { from: 20270120, games: ['sumo', 'bouchon', 'tour', 'goupilles', 'alunissage', 'lavage', 'lancer', 'penalty', 'rover', 'golf',
    'fronde', 'curling', 'echeveau', 'essaim', 'boulons', 'fusion', 'aiguillage', 'cascade', 'triplette', 'tremplin',
    'boule', 'arc', 'trounoir', 'peinture', 'fioles', 'passerelle', 'balance', 'soute', 'carrousel', 'rempart'] },
];

export const dayNum = d => Math.round(Date.UTC(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100) / 864e5);
export const numDay = n => { const d = new Date(n * 864e5); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
// Une saison = un tour complet de la liste, chaque jeu une fois. left : jours qui restent après `day`.
// Les quatre jours du lancement sont un rodage : no 0, sans couronne. La saison 1 part du 25 décembre 2026.
export function seasonOf(day) {
  const d = Math.max(dayNum(day), dayNum(SEASONS[0].from)); let no = 0;
  for (let i = 0; ; i++) {
    const a = dayNum(SEASONS[i].from), n = SEASONS[i].games.length, z = SEASONS[i + 1] ? dayNum(SEASONS[i + 1].from) : Infinity;
    if (d >= z) { if (!SEASONS[i].rodage) no += Math.ceil((z - a) / n); continue; }
    const c = Math.floor((d - a) / n), from = a + c * n, to = Math.min(from + n, z) - 1;
    return { no: SEASONS[i].rodage ? 0 : no + c + 1, from: numDay(from), to: numDay(to), total: to - from + 1, left: to - d };
  }
}
