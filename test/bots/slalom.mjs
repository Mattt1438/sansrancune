// Bon joueur : vise le dehors du piquet, imagine ce que donne une tape maintenant ou un peu plus tard, et prépare la porte d'après.
const { glisse, ecart, passe, octX, P } = await import(typeof document === 'undefined' ? '../../public/games/slalom.js' : '/games/slalom.js');
const DT = 1 / 40;
// Suite d'une idée : tapes aux instants donnés, puis conduite simple. Note : portes passées, frôlées, pieuvre évitée.
function idee(g, tapes, vue, marge, sans) {
  const e = { x: g.x, y: g.y, th: g.th, w: g.w, s: g.s || 1, v: g.v, elan: g.elan }; let i = g.i, k = 0, note = 0; const gl = sans === 'glace' ? [] : g.glaces.filter(q => q.y + q.h > g.y && q.y < g.y + 1200), oc = sans === 'octave' ? [] : g.octs.filter(o => o.y != null && !o.ko && o.y > g.y - 20 && o.y < g.y + 700);
  for (let t = 0; t < 2.6 && i < g.i + vue; t += DT) {
    while (k < tapes.length && tapes[k] <= t) { e.s = -e.s; k++; } if (glisse(e, DT, gl)) note -= 1.2;
    for (const o of oc) if (Math.abs(o.y + 78 * t - e.y) < 34 && Math.abs(octX(o, o.t + t) - e.x) < 44) note -= 1.5;
    const p = g.portes[i]; if (e.y >= p.y) { const d = ecart(p, e.x), poids = i === g.i ? 1 : 0.7; note += poids * (passe(p, e.x) ? 1 + Math.max(0, 1 - Math.abs(d - marge) / 46) * 0.8 - (d < 0 ? 0.6 : 0) : -1.6 - Math.min(2, Math.abs(d) / 60)); i++; }
  }
  return note;
}
// sans : 'glace' ou 'octave', ce qu'il ne voit pas. vue : portes regardées d'avance, n : idées comparées, tremble : erreur sur l'instant de la tape (s), marge : distance visée au piquet
export const joue = ({ vue = 2, n = 26, tremble = 0.045, marge = 12, retard = 0, sans = '' } = {}) => (game, t, act, mem) => {
  const g = game.g; if (g.fini) return; if (!g.s) { if (g.y > 150) act.down(200, 500); return; }
  if (mem.quand != null) { if (t >= mem.quand) { act.down(200, 500); mem.quand = null; mem.libre = t + 0.1; } return; }
  if (t < (mem.libre || 0)) return; let best = null;
  for (let i = 0; i < n; i++) { const a = i % 5 ? Math.random() * 0.9 : i / n * 0.3, b = a + 0.15 + Math.random() * 0.9, c = b + 0.15 + Math.random() * 0.9, l = [a, b, c], s = idee(g, l, vue, marge, sans); if (!best || s > best.s) best = { s, l }; }
  const x = best.l[0]; if (x < 0.12) mem.quand = t + Math.max(0, x + retard + (Math.random() + Math.random() - 1) * 2 * tremble);
};
export default joue();
