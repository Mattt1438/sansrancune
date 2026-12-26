// Bon joueur : essaie dans sa tête quelques endroits de la pile, choisit celui qui fait tomber le plus, attend que ça se calme, vise en avance.
const { essai, compte, ex, ey, P, SOL } = await import(typeof document === 'undefined' ? '../../public/games/chamboule.js' : '/games/chamboule.js');   // le même module que le jeu, dans Node comme dans Chrome
const bruit = s => (Math.random() + Math.random() + Math.random() - 1.5) * s;
// n : endroits imaginés, tremble : écart du doigt en px, avance : part du mouvement anticipée, delai : temps de réflexion, retard : secondes de retard au lâcher
export const joue = ({ n = 14, tremble = 7, avance = 1, regarde = avance, delai = 0.55, retard = 0, dx = 0, dy = 0, choix = 'max' } = {}) => (game, t, act, mem) => {
  const g = game.g, m = g.m; if (!g.prete()) return void (mem.t0 = null);
  if (m.reveil && m.calme < 0.12 && g.dernier < 1.6) return;    // ça tombe encore : patience
  mem.t0 ??= t; if (t - mem.t0 < delai) return;
  if (mem.pile !== m || mem.balles !== g.balles) {
    mem.pile = m; mem.balles = g.balles; const L = m.corps.filter(b => compte(b) && !b.bas); if (!L.length) return; let best = null;
    for (let i = 0; i < n; i++) { const b = L[Math.floor(Math.random() * L.length)], x = b.x + bruit(b.hw), y = Math.min(SOL - 3, b.y + bruit(b.hh)), r = choix === 'hasard' ? { n: Math.random(), o: 0 } : essai(m, x, y), v = (r.n + r.o * 2) * (choix === 'min' ? -1 : 1); if (!best || v > best.v) best = { v, x, y }; }
    mem.but = best;
  }
  const quand = g.t + P.vol + retard, X = ex(mem.but.x) + g.socle(m, avance ? quand : g.t), Y = ey(mem.but.y);
  if (g.cache(m, quand, X, Y) && g.reste > 0.5 && regarde) return;   // le volet passe : on attend
  act.down(X + bruit(tremble) * 1.6 + dx, Y + bruit(tremble) * 1.6 + dy); act.up(X, Y); mem.t0 = null;
};
export default joue();
