// Robot moyen : relâche tôt, réagit avec 100 ms de retard en vol, vise mal la zone, se redresse avec une marge irrégulière.
export default (game, t, act, mem) => {
  const g = game.g, rnd = () => (mem.s = Math.imul((mem.s ?? 7) + 0x6D2B79F5, 1597334677) >>> 0) / 4294967296;
  const set = on => { (mem.q ??= []).push(on); const v = mem.q.length > 2 ? mem.q.shift() : !!mem.on; if (v !== !!mem.on) { mem.on = v; v ? act.down(200, 400) : act.up(200, 400); } };
  if (g.phase !== mem.ph) { mem.ph = g.phase; mem.bord = 20 + rnd() * 90; mem.marge = 0.45 + rnd() * 0.5; }
  if (rnd() < 0.09) mem.flou = (rnd() - 0.5) * 40;
  if (g.phase === 'porte') return set(true);
  if (g.phase === 'elan') return set(-g.x > mem.bord);
  if (g.phase === 'vol') return set(!g.flip && g.t > 0.3 && g.tg > mem.marge && g.th < 46 + (mem.flou ?? 0));
  set(false);
};
