// Robot au hasard : tape environ une fois et demie par seconde, sans regarder.
export default (game, t, act, mem) => {
  const r = (mem.s = Math.imul((mem.s ?? 3) + 0x6D2B79F5, 1597334677) >>> 0) / 4294967296;
  if (r < 0.075) act.down();
};
