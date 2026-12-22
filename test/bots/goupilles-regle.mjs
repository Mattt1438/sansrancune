// Joueur sans lecture : applique toujours la même règle (jamais la lave, l'eau et le rocher d'abord, le carburant à la fin). Il doit échouer souvent.
const ORDRE = ['porte', 'trappe', 'eau', 'noie', 'roc', 'pepin', 'b', 'a', 'mal'];
export default (game, t, act, m) => {
  const g = game.g; if (g.tour !== 'jeu') { m.p = t + 0.5; return; } if (t < (m.p || 0.8)) return;
  const p = g.m.pins.filter(p => !p.tire && ORDRE.includes(p.id)).sort((a, b) => ORDRE.indexOf(a.id) - ORDRE.indexOf(b.id))[0]; if (!p) return;
  act.down(p.x2, p.y2); m.p = t + 1.1;
};
