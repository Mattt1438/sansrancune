// Classement de la saison : tout le calcul est ici, partagé par le serveur, l'aide de l'app et les tests. N'importe rien.
// Ne pas changer une règle pendant une saison entamée : la dater comme DEBUT.
export const DEBUT = 1;                    // première saison jouée aux points. Avant, une victoire par journée gagnée.
export const BAREME = [5, 3, 2], JOUE = 1;   // points des trois premiers, et de tous les autres
// Les casse-têtes du catalogue (un test compare avec `family`), recopiés car le serveur ne charge pas les jeux.
export const CASSE = ['carrousel', 'fioles', 'bouchon', 'boulons', 'echeveau', 'soute', 'aiguillage', 'triplette', 'fusion', 'balance', 'dalles'];
export const auxPoints = s => s.no >= DEBUT, oubli = s => Math.round(s.total / 6), garde = s => s.total - oubli(s);   // journées qu'on peut rater : 1 sur une semaine, 2 sur les 14 jours de la saison 1
export const ptsOf = (rang, n, finale) => (n > 1 && BAREME[rang - 1] || JOUE) * (finale ? 2 : 1);   // seul à jouer : le point de présence

// rows : une ligne par joueur et par journée { day, player, game, rang, n }. `until` : dernière journée comptée, celle en cours est provisoire.
// Rend les joueurs du premier au dernier : { player, n, wins, jours, rang, days }. `n` : points, ou victoires avant DEBUT.
export function bilan(rows, s, until = s.to) {
  const m = new Map(), pts = auxPoints(s);
  for (const r of rows) {
    if (!m.has(r.player)) m.set(r.player, { ...r, days: [] });
    if (r.day <= until) m.get(r.player).days.push({ day: r.day, game: r.game, rang: r.rang, n: r.n, pts: pts ? ptsOf(r.rang, r.n, r.day === s.to) : +(r.rang === 1 && r.n > 1), compte: true });
  }
  const list = [...m.values()].map(({ player, name, grimace, days }) => {
    if (pts) [...days].sort((a, b) => b.pts - a.pts || a.day - b.day).forEach((d, i) => { d.compte = i < garde(s); });
    return { player, name, grimace, days, jours: days.length, wins: days.filter(d => d.rang === 1 && d.n > 1).length, n: days.reduce((t, d) => t + (d.compte ? d.pts : 0), 0) };
  }).sort((a, b) => b.n - a.n || b.wins - a.wins || (a.name < b.name ? -1 : 1));
  list.forEach((p, i) => { const q = list[i - 1]; p.rang = q && q.n === p.n && q.wins === p.wins ? q.rang : i + 1; });   // vraie égalité : même rang
  return list;
}
export const couronne = list => list.filter(p => p.jours).length > 1 ? list.filter(p => p.rang === 1 && p.n > 0) : [];
// Les prix de fin de saison : [{ id, n, qui: [joueurs à égalité] }]. tartes : [{ player, n }], tartes reçues dans la saison. `s.mi` : dernier jour de la première moitié.
export function prix(rows, tartes, s) {
  const list = bilan(rows, s), demi = new Map(bilan(rows, s, s.mi).filter(p => p.jours).map(p => [p.player, p.rang]));
  const max = (id, f) => { const v = list.map(p => [p, f(p)]), n = Math.max(0, ...v.map(x => x[1])); return { id, n, qui: n ? v.filter(x => x[1] === n).map(x => x[0]) : [] }; };
  return [max('entarte', p => tartes.find(t => t.player === p.player)?.n || 0), max('remontee', p => demi.has(p.player) ? demi.get(p.player) - p.rang : 0),
    max('casse', p => p.days.reduce((t, d) => t + (CASSE.includes(d.game) ? d.pts : 0), 0))].filter(p => p.qui.length);
}

// Sobriquets, pour taquiner : comptés sur les journées finies de la saison, remis à zéro à la suivante. Le premier mérité de la liste s'affiche.
// `top` : seulement à qui en a le plus (partagé si égalité), donc ça se vole. Sinon, à tous ceux qui atteignent `min`.
export const SOBRIQUETS = [
  { name: 'Loser de tous les temps', goal: 'Le plus de dernières places, dès 3', de: 'lasts', min: 3, top: true },
  { name: 'Try-harder', goal: 'Le plus d’essais, dès 50', de: 'tries', min: 50, top: true },
  { name: 'Boss final', goal: 'Le plus de victoires, dès 3', de: 'wins', min: 3, top: true },
  { name: 'Tête à tartes', goal: 'Le plus de projectiles reçus, dès 3', de: 'tartes', min: 3, top: true },
  { name: 'No-life', goal: 'Le plus de temps de jeu, dès 1 heure', de: 'time', min: 3600, top: true },
  { name: 'Médaille en chocolat', goal: 'Le plus de deuxièmes places, dès 3', de: 'seconds', min: 3, top: true },
  { name: 'Les doigts dans le nez', goal: 'Gagner une journée en un seul essai', de: 'easy', min: 1 },
  { name: 'Coup de bol', goal: 'Gagner une journée, sans plus', de: 'wins', min: 1 },
  { name: 'Touriste', goal: 'Faire un seul essai, 5 journées', de: 'visits', min: 5 },
  { name: 'PNJ', goal: '3 journées et rien à signaler', de: 'jours', min: 3 },
];
// list : une ligne par joueur { player, lasts, tries… }. Rend le nom du sobriquet de chaque joueur, ou null.
export function sobriquets(list) {
  const seuil = SOBRIQUETS.map(s => s.top ? Math.max(s.min, ...list.map(h => h[s.de])) : s.min);
  return new Map(list.map(h => [h.player, SOBRIQUETS.find((s, i) => h[s.de] >= seuil[i])?.name ?? null]));
}
