// Pressé : vise le fanion en gros et tire à la première image permise, même si la balle roule encore. La partie doit quand même finir.
// Avec { hasard: 1 }, plein pot n'importe où : doit rester nettement sous le débutant.
export const presse = o => ({ g }, t, act, m) => {
  const q = { sa: 8, attente: 0, hasard: 0, haut: 0, ...o, ...m.o }; m.s ??= q.seed ?? 7; const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647;
  if (!g.libre()) { m.at = null; return; }
  m.at ??= t + q.attente; if (t < m.at) return; m.at = null;
  const f = g.drapeau(g.h, g.T, {}), a = q.haut ? -Math.PI / 2 : q.hasard ? r() * 6.28318 : Math.atan2(f.y - g.b.y, f.x - g.b.x) + (r() + r() - 1) * q.sa * Math.PI / 90, x = 200 - Math.cos(a) * 128, y = 560 - Math.sin(a) * 128;
  act.down(200, 560); act.move(x, y); act.up(x, y);
};
export default presse({});
