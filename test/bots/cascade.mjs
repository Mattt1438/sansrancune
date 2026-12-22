// Joueur paramétrable. Il ne lit que ce que l'écran montre : la pastille d'une porte (`vu`), sa place, ce qu'il y a dessous.
// lit : temps de lecture d'un puits neuf (s) ; pense : temps pour choisir et viser (s) ; ec : écart de visée (px) ; dose : 1 surveille la pastille, 0 attend de voir la porte mordre, puis réagit en `reac` secondes ;
// retard : secondes entre « stop » et le doigt posé ; flou : dispersion de ce moment (s), donc parfois en avance comme quelqu'un qui anticipe le compte à rebours ;
// sait : 1 la porte la plus payante, 0 au hasard, -1 la pire ; voit : 1 compte ce qui attend sous la porte, 0 ne lit que le chiffre ; scie : attend que la scie soit ailleurs ; suit : anticipe la porte mobile ; oct : 1 gave Octave, 0 l'évite.
const YA = 300;
export const joueur = ({ ec = 9, pense = 0.45, dose = 1, retard = 0, flou = 0.1, lit = 0.8, reac = 0.4, sait = 1, voit = 1, scie = 1, suit = 1, oct = 1, graine = 7, patience = 9 } = {}) => (game, t, act, m) => {
  const g = game.g, p = g.p, R = () => (m.s = ((m.s ?? graine) * 1103515245 + 12345) % 2147483648) / 2147483648, gs = () => (R() + R() + R() - 1.5) * 1.2;
  if (g.ph !== 'jeu') { if (m.bas) { act.up(m.x, 420); m.bas = false; } m.but = null; m.next = null; return; }
  const a = g.cuves[g.i]; m.next ??= t + pense + lit; if (!a.n || g.force) { m.bas = false; return; }
  const chute = y => (Math.sqrt(16900 + 2200 * (y - 168)) - 130) / 1100;                       // temps de chute approché
  const lameEn = (s, dt) => s.a + (s.b - s.a) * (0.5 + 0.62 * Math.sin((g.t + dt) * s.w + s.ph));
  const danger = x => scie && p.scies.some(s => Math.min(Math.abs(lameEn(s, 0.3) - x), Math.abs(lameEn(s, 0.45) - x)) < s.r + 15);
  const xEn = (o, dt) => o.amp ? o.x0 + o.amp * Math.sin((g.t + dt) * o.om + o.ph) : o.x;
  const dessous = o => !voit ? 1 : p.portes.filter(q => q.y > YA && Math.abs(q.x - o.x0) < q.w / 2).reduce((v, q) => v * q.m, 1) * p.dents.filter(q => q.y > YA && Math.abs(q.x - o.x0) < 90).reduce((v, q) => v * (1 - q.w / 170), 1);
  const choix = () => { const l = [];
    for (const o of p.sacs) if (!o.ouvert) l.push({ o, v: 40 });
    if (p.octo && !p.octo.fini && !p.octo.crache && oct && a.n > p.octo.but * 1.08) l.push({ o: p.octo, v: 20 });
    for (const o of p.portes) if (o.y === YA && (!o.plein || o.reste > 1 + 0.02 * g.res)) l.push({ o, v: o.m * dessous(o) });
    if (sait > 0 && !l.length || sait < 0) return { o: { x: p.octo ? (p.octo.x + 60 > 330 ? p.octo.x - 60 : p.octo.x + 60) : p.sacs[0]?.x ?? 200, y: YA } };
    if (!l.length) return { o: p.portes[0] };
    if (!sait) return l[Math.floor(R() * l.length)]; l.sort((x, y) => y.v - x.v); return l[0]; };
  if (!m.but) { if (t < m.next) return; m.but = choix(); m.coule = false; m.dx = gs() * ec; m.moment = retard + gs() * flou * 1.7; m.depuis = t; m.z = null; }
  const b = m.but, o = b.o;
  const poser = () => { act.down(a.x, 420); m.bas = true; m.x = a.x; };
  if (!m.coule) {                                       // visée, doigt posé
    const x = o.amp ? (suit ? xEn(o, chute(o.y) + 0.25) : o.x) : o.x; m.x = Math.max(46, Math.min(354, x + m.dx));
    if (!m.bas) { act.down(m.x, 420); m.bas = true; } else act.move(m.x, 420);
    if (Math.abs(a.x - m.x) < 6 && (!danger(m.x) || t - m.depuis > patience)) { act.up(m.x, 420); m.bas = false; m.coule = true; m.t0 = t; }
    return;
  }
  const debit = Math.max(9, g.res / 4.6), compte = o === p.octo || o.plein;
  let fini = o.q && !o.plein && o !== p.octo && !o.m && (o.ouvert || t - m.t0 > 0.25);        // le sac : deux ou trois billes suffisent
  if (compte && dose) { if (o.vu <= 0) m.z ??= t; else m.z = null; fini = m.moment < 0 ? o.vu <= -m.moment * debit : m.z != null && t - m.z >= m.moment; }
  else if (compte) { if (o === p.octo ? o.crache || o.fini : !o.reste) m.z ??= t; fini = m.z != null && t - m.z > reac; }
  if (fini) { poser(); m.but = null; m.next = t + Math.max(pense, 0.4); }
  else if ((danger(a.x) && t - m.t0 > 0.1) || (o.amp && suit && Math.abs(xEn(o, chute(o.y)) - a.x) > o.w / 2 + 2)) { poser(); m.coule = false; m.dx = gs() * ec; }
};
export const BON = { ec: 11, pense: 0.5, lit: 0.9, flou: 0.12 }, MOYEN = { ec: 14, pense: 0.7, lit: 1.2, retard: 0.25, flou: 0.15, voit: 0, scie: 0 }, NUL = { ec: 20, pense: 0.9, lit: 1.6, sait: 0, dose: 0, reac: 0.9, scie: 0, suit: 0 };
export default joueur(BON);
