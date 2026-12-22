// Débutant : glisse au hasard, sans regarder. Hasard fixé pour des parties comparables (graine : --bot essaim-nul.mjs?3).
let a = 7 + +(new URL(import.meta.url).search.slice(1) || 0) * 101; const r = () => (a = a * 16807 % 2147483647) / 2147483647;
export default (game, t, act, m) => {
  if (!m.on) { m.on = 1; m.x = 200; m.n = 0; act.down(200, 600); }
  if (t >= m.n) { m.n = t + 0.5 + r() * 1.3; m.but = (r() - 0.5) * 240; }
  m.x += Math.max(-9, Math.min(9, (m.but - game.g.tx) / 1.3)); act.move(m.x, 600);
};
