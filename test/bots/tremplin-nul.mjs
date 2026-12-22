// Robot débutant : appuie et relâche au hasard, sans regarder.
export default (game, t, act, mem) => {
  const r = (mem.s = Math.imul((mem.s ?? 3) + 0x6D2B79F5, 1597334677) >>> 0) / 4294967296;
  if (t < 0.05 || r < 0.11) { mem.on = !mem.on; mem.on ? act.down(200, 400) : act.up(200, 400); }
};
