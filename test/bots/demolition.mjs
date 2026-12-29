// Réfléchit devant les faces visibles et s'il ne voit rien, fait tourner la tour.
const { centre, groupe } = await import(typeof document === 'undefined' ? '../../public/games/demolition.js' : '/games/demolition.js');

export const joue = (delai, erreur, choix, tremble = 6) => ({ g }, t, act, m) => {
  const r = m.r || Math.random;
  if (g.phase !== 'pret') { m.quand = null; return; }
  m.quand ??= t + delai * (0.75 + r() * 0.5);
  if (t < m.quand) return;
  const tourne = sens => {
    act.down(200, 540);
    for (let i = 1; i <= 5; i++) act.move(200 + i * sens * 27, 540);
    act.up(200 + sens * 135, 540);
    m.quand = t + 0.18 + delai * 0.5;
  };
  if (m.cible) {
    const [x, y] = centre(g, m.cible);
    act.down(x, y); act.up(x, y); m.cible = null; m.quand = null; return;
  }
  const visibles = g.p.flat().filter(b => Math.cos(g.angle + b.i * Math.PI / 5) > 0.38);
  const rate = r() < erreur;
  const options = (choix === 'as' && !rate ? g.p.flat() : visibles).filter(b => rate || b.col === g.col);
  if (!options.length) return tourne(1);
  let b = options[Math.floor(r() * options.length)];
  if (choix !== 'hasard' && !rate) {
    let max = -1;
    for (const q of options) {
      const tas = groupe(g.p, q);
      const valeur = tas.size + [...tas].filter(v => v.feu).length * 6 + (7 - q.j) * 0.12 + r() * 0.1;
      if (valeur > max) { max = valeur; b = q; }
    }
  }
  if (!visibles.includes(b)) {
    const a = g.angle + b.i * Math.PI / 5;
    m.cible = b;
    return tourne(Math.sin(a) > 0 ? -1 : 1);
  }
  const [x, y] = centre(g, b).map(v => v + (r() * 2 - 1) * tremble);
  act.down(x, y); act.up(x, y); m.quand = null;
};
export default joue(0.38, 0.02, 'groupe');
