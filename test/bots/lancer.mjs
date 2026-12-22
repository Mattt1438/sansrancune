// Robot bon : lâche dans l'arc à pleine puissance, réussit l'essentiel des rebonds parfaits, saute les flaques d'un battement.
export default (game, t, act, mem) => {
  const g = game.g, rnd = () => (mem.s = Math.imul((mem.s ?? 7) + 0x6D2B79F5, 1597334677) >>> 0) / 4294967296;
  if (g.phase === 'moulin') {
    const e = ((-g.a * 57.2958 + 90) % 360 + 360) % 360 - 180;
    if (g.st > 1.7 && e > 20 && e < 64) act.down();
  } else if (g.phase === 'vol') {
    const tg = g.tg / g.k;                  // secondes réelles avant l'impact
    if (tg > 0.2) mem.vu = false;
    if (tg < 0.1 && !mem.vu) { mem.vu = true; if (rnd() < 0.85) act.down(); }
    else if (g.flaps > 0 && tg < 0.45 && tg > 0.25 && g.on?.k === 'flaque' && t - (mem.last ?? -9) > 0.4) { act.down(); mem.last = t; }
  }
};
