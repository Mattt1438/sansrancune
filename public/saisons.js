// Calendrier partagé par l'app et le serveur (worker/) : aucun import ici, sinon le serveur embarquerait tous les jeux.
// Ne JAMAIS modifier une saison entamée : ajouter une saison datée plus tard.
// Ainsi un téléphone pas encore à jour joue le même jeu que les autres, et l'historique ne bouge pas.
export const SEASONS = [
  { from: 20261221, debut: true, games: ['lancer', 'essaim', 'trounoir', 'carrousel'] },
  { from: 20261225, games: ['tremplin', 'golf', 'rover', 'goupilles', 'passerelle', 'tour', 'boulons', 'bouchon',
    'penalty', 'sumo', 'alunissage', 'rempart', 'cascade', 'boule', 'fioles', 'triplette', 'curling',
    'arc', 'fronde', 'lavage', 'peinture', 'echeveau', 'soute', 'aiguillage', 'fusion', 'balance'] },
  // Listes en toutes lettres : ajouter un jeu à GAMES ne doit pas changer une saison entamée. Ordre choisi pour qu'un jeu revienne après 20 jours au moins.
  { from: 20270120, semaine: true, games: ['sumo', 'bouchon', 'tour', 'goupilles', 'alunissage', 'lavage', 'lancer', 'penalty', 'rover', 'golf',
    'fronde', 'curling', 'echeveau', 'essaim', 'boulons', 'fusion', 'aiguillage', 'cascade', 'triplette', 'tremplin',
    'boule', 'arc', 'trounoir', 'peinture', 'fioles', 'passerelle', 'balance', 'soute', 'carrousel', 'rempart'] },
];

export const dayNum = d => Math.round(Date.UTC(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100) / 864e5);
export const numDay = n => { const d = new Date(n * 864e5); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
const lundi = n => n - (n + 3) % 7;   // le lundi de la semaine du jour n
// `semaine` : une saison = une semaine, du lundi au dimanche. La première commence avec la liste : du mercredi 20 au dimanche 24 janvier 2027.
// Sinon, une saison = un tour complet de la liste, chaque jeu une fois. left : jours qui restent après `day`.
// `debut` : ces journées ouvrent la saison qui suit. La saison 1 a donc 30 jours, du 21 décembre 2026 au 19 janvier 2027.
// Ne pas fusionner les deux listes : l'ordre des jeux est mélangé liste par liste, le jeu de chaque jour changerait.
export function seasonOf(day) {
  const d = Math.max(dayNum(day), dayNum(SEASONS[0].from)); let no = 0;
  for (let i = 0; ; i++) {
    const sem = SEASONS[i].semaine, a = dayNum(SEASONS[i].from), b = sem ? lundi(a) : a, n = sem ? 7 : SEASONS[i].games.length, z = SEASONS[i + 1] ? dayNum(SEASONS[i + 1].from) : Infinity;
    if (d >= z) { if (!SEASONS[i].debut) no += Math.ceil((z - b) / n); continue; }
    if (SEASONS[i].debut) { const s = seasonOf(SEASONS[i + 1].from); return { ...s, left: dayNum(s.to) - d }; }
    const c = Math.floor((d - b) / n), to = Math.min(b + c * n + n, z) - 1, from = !c && SEASONS[i - 1]?.debut ? dayNum(SEASONS[i - 1].from) : Math.max(a, b + c * n);
    return { no: no + c + 1, from: numDay(from), to: numDay(to), total: to - from + 1, left: to - d };
  }
}
