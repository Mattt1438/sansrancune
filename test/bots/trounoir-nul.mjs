// Débutant : glisse au hasard, change de cap sans regarder.
export default (game, t, act, m) => {
  if (!m.on) { m.on = true; m.s = 7; m.next = 0; act.down(200, 520); }
  if (t < m.next) return;
  const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647, a = r() * Math.PI * 2, f = r() < 0.2 ? 0 : 40;
  m.next = t + 0.4 + r() * 1.1; act.down(200, 520); act.move(200 + Math.cos(a) * f, 520 + Math.sin(a) * f);
};
