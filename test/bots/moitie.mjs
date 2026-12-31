// Bon joueur : regarde, choisit un sens de coupe commode, estime le milieu à quelques points près, trace d'un geste. Aucun robot ne vise juste : l'œil et le doigt tremblent.
const { ideale, pose, cote, P } = await import(typeof document === 'undefined' ? '../../public/games/moitie.js' : '/games/moitie.js');
export const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 2 * Math.PI);
// Largeur du dessert dans la direction n, vue de l'écran : l'œil se trompe en proportion de ce qu'il mesure
export function boite(o, t, [nx, ny]) { const q = pose(o, t), k = Math.cos(q.a), s = Math.sin(q.a), a = nx * k + ny * s, b = ny * k - nx * s; let m = 1e9, M = -1e9; for (const { p, s } of o.anneaux) if (s > 0) for (const r of p) { const v = r[0] * a + r[1] * b; m = Math.min(m, v); M = Math.max(M, v); } const c = nx * q.x + ny * q.y; return [m + c, M + c]; }
const trait = ([nx, ny, c], x, y, l = 150) => { const k = c - nx * x - ny * y, X = x + nx * k, Y = y + ny * k; return [X + ny * l, Y - nx * l, X - ny * l, Y + nx * l]; };   // passe près de (x, y), dépasse des deux côtés
// Avec un clou, le seul choix est l'angle : on cherche celui qui partage juste, le plus proche de l'angle préféré
export function parClou(o, t, a0, but) {
  const q = pose(o, t), k = Math.cos(q.a), s = Math.sin(q.a), x = q.x + o.clou[0] * k - o.clou[1] * s, y = q.y + o.clou[0] * s + o.clou[1] * k; let m = null;
  for (let i = 0; i < 90; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 90, n = [-Math.sin(a), Math.cos(a)], c = n[0] * x + n[1] * y, e = Math.abs(cote(o.anneaux, ...[n[0] * k + n[1] * s, n[1] * k - n[0] * s, c - n[0] * q.x - n[1] * q.y]).a / o.aire - but); if (!m || e < m.e - 0.004) m = { e, a }; }
  return { a: m.a, x, y };
}
// vue : erreur d'estimation (part de la largeur) ; leurre : attirance vers le milieu de la boîte ; doigt : tremblement (px) ; angle : erreur d'angle au clou (rad) ; tempo : erreur de moment (s) ; pense : durée du regard ; axes : nombre de sens de coupe comparés
// cible 'boite' : toujours le milieu de la boîte ; 'moitie' : ne lit pas les tiers ; 'gros' : ne partage que le plus gros morceau ; 'centre' : passe par le centre de gravité, sans lire les tiers ; fixe : toujours le même sens ; libre : ignore le clou ; immobile : ignore le balancement
export const joue = ({ vue = 0.021, leurre = 0.1, doigt = 3.5, angle = 0.075, tempo = 0.045, pense = 1.25, geste = 0.3, axes = 4, cible = '', fixe = null, libre = false, immobile = false, retard = 0, choix = '', court = 0, decale = 0 } = {}) => (game, t, act, mem) => {
  const g = game.g; if (g.fini || g.s === 'coupe') { mem.q = null; return; }
  if (mem.i !== g.i || !mem.q) { mem.i = g.i; const o = g.o; mem.q = { t: t + P.arr + Math.min(pense * (0.75 + Math.random() * 0.6), o.limite * 0.72), e: gauss(), e2: gauss(), e3: gauss(), d: 0, p: null, bruit: [0, 0, 0, 0].map(() => gauss() * doigt) }; return; }
  const q = mem.q, o = g.o; if (t < q.t) return;
  if (!q.p) {
    const fin = g.t + geste + 0.05 + (immobile ? -geste - 0.05 : 0) + q.e3 * tempo, y = pose(o, fin); let best = null;           // là où le dessert sera au moment de lâcher
    const prefs = fixe != null ? [fixe] : [...Array(axes).keys()].map(i => axes === 1 ? Math.PI / 2 + gauss() * 0.3 : Math.random() * Math.PI + i);
    if (choix === 'hasard') { const a = Math.random() * Math.PI, n = [-Math.sin(a), Math.cos(a)], [m, M] = boite(o, fin, n); q.p = trait([...n, m + (M - m) * (0.12 + Math.random() * 0.76)], y.x, y.y); }
    else for (const a of prefs) {
      const n = [-Math.sin(a), Math.cos(a)], [m, M] = boite(o, fin, n), l = M - m; let id = ideale(o, fin, [...n, y.x * n[0] + y.y * n[1]]);
      if (cible === 'boite') id[2] = (m + M) / 2; if (cible === 'centre') { const b = cote(o.anneaux, 0, 1, -1e9), k = Math.cos(y.a), s = Math.sin(y.a), x = y.x + b.x * k - b.y * s, v = y.y + b.x * s + b.y * k; id[2] = n[0] * x + n[1] * v; } if (cible === 'gros' && o.pieces.length > 1) { const p = o.pieces[0], b = cote(p.anneaux, 0, 1, -1e9).a; id = ideale({ ...o, anneaux: p.anneaux, aire: b }, fin, id); } if (cible === 'moitie') id = ideale({ ...o, tiers: false }, fin, id);
      if (o.clou && !libre) { const r = parClou(o, fin, a, o.tiers ? 1 / 3 : 0.5), b = r.a + q.e * angle , z = cible === 'boite' ? Math.atan2(y.y - r.y, y.x - r.x) : b; best = { c: 0, p: [r.x - Math.cos(z) * 140, r.y - Math.sin(z) * 140, r.x + Math.cos(z) * 140, r.y + Math.sin(z) * 140] }; break; }
      const mil = o.tiers ? (id[2] > (m + M) / 2 ? M - l * 0.37 : m + l * 0.37) : (m + M) / 2; id[2] += (mil - id[2]) * leurre + q.e * vue * l * (o.pieces.length > 1 ? 1.3 : 1) * (o.tiers ? 1.25 : 1);
      const c = l; if (!best || c > best.c) best = { c, p: trait(id, y.x, y.y) };                            // couper en travers de la longueur est plus sûr
    }
    q.p ||= best.p; q.p = q.p.map((v, i) => v + q.bruit[i] + (i % 2 ? decale : 0)); if (court) for (const i of [0, 1]) { const m = (q.p[i] + q.p[i + 2]) / 2; q.p[i] = m + (q.p[i] - m) * court; q.p[i + 2] = m + (q.p[i + 2] - m) * court; }
    act.down(q.p[0], q.p[1]); q.d = t; return;
  }
  const u = Math.min(1, (t - q.d) / geste); act.move(q.p[0] + (q.p[2] - q.p[0]) * u, q.p[1] + (q.p[3] - q.p[1]) * u);
  if (t >= q.d + geste + retard - 0.001) { act.up(q.p[2], q.p[3]); mem.q = null; mem.i = -1; }
};
export default joue();
