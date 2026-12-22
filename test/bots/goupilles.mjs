// Joueur simulé : lit le tableau, suit l'ordre qui marche, se trompe parfois. Graine : --bot goupilles.mjs?3
// lire : secondes par goupille avant de jouer. faux : part des choix au hasard. marge : prudence sur les attentes entre deux goupilles. retard : temps de réaction ajouté.
export const joueur = (url, { lire, faux, marge, retard = 0.12, appris = 0.5 }) => {
  let a = 11 + +(new URL(url).search.slice(1) || 0) * 7919; const r = () => (a = a * 16807 % 2147483647) / 2147483647; r();
  return (game, t, act, m) => {
    const g = game.g; if (g.tour !== 'jeu') { m.pret = null; return; }
    if (m.i !== g.i) { m.i = g.i; m.rates = 0; m.f = g.fautes; }
    const M = g.m, noms = M.sp.sol;
    if (m.pret === null || m.pret === undefined) { m.rates = g.fautes - m.f; m.pret = t + retard + (0.35 + lire * M.pins.length) * (m.rates ? appris : 1) * (0.8 + 0.4 * r()); }
    if (t < m.pret) return;
    const libres = M.pins.filter(p => !p.tire); let q = noms.findIndex(n => typeof n === 'string' && !M.pins.find(p => p.id === n).tire), p = libres.find(p => p.id === noms[q]);
    if (libres.length > 1 && r() < faux * (m.rates ? appris : 1) * (g.i ? 1 : 0)) p = libres[Math.floor(r() * libres.length)];
    if (!p) return void (m.pret = t + 3);
    act.down(p.x2 + (r() - 0.5) * 14, p.y2 + (r() - 0.5) * 14); act.up(p.x2, p.y2);
    m.pret = t + retard + (typeof noms[q + 1] === 'number' ? noms[q + 1] : 1) * marge + 0.1 * r();
  };
};
export default joueur(import.meta.url, { lire: 0.55, faux: 0.07, marge: 1.35 });
