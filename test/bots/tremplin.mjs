// Robot bon : relâche près du bord sans être un métronome, tient la zone jaune avec un peu de flou, garde une marge avant le sol.
// Il lit le ciel : se redresse pour passer sous un satellite ou tomber sur un ballon. `robot(false)` ignore les obstacles.
export const lire = ({ g, plan }) => {                          // vrai s'il faut se laisser tomber maintenant
  const i = g.items.find(i => !i.len && i.k !== 'oies' && i.y !== null && i.hit < 0 && i.x > g.x - 60); if (!i) return false;
  const la = plan(Math.max(i.x, g.x)); return i.k === 'ballon' ? la < i.y - 45 : la < i.y + 110;     // où le plané l'emmène
};
export const robot = lit => (game, t, act, mem) => {
  const g = game.g, rnd = () => (mem.s = Math.imul((mem.s ?? 7) + 0x6D2B79F5, 1597334677) >>> 0) / 4294967296;
  const set = on => { if (on !== !!mem.on) { mem.on = on; on ? act.down(200, 400) : act.up(200, 400); } };
  if (g.phase !== mem.ph) { mem.ph = g.phase; mem.bord = 18 + rnd() * 34; mem.marge = 0.5 + rnd() * 0.2; }
  if (rnd() < 0.09) mem.flou = (rnd() - 0.5) * 22;           // l'œil ne vise jamais tout à fait le milieu
  if (g.phase === 'porte') return set(true);
  if (g.phase === 'elan') return set(-g.x > mem.bord);
  if (g.phase === 'vol') return set(!g.flip && g.tg > mem.marge && !(lit && lire(game)) && g.th + g.om * 0.06 < 56 + (mem.flou ?? 0));
  set(false);
};
export default robot(true);
