// Bon joueur : imagine quelques trajets, garde celui qui évite tout (descente) ou qui allonge le mieux la série (remontée), secoue Octave.
const { P, xDe, suis, vitesse, suite, prix, tolere } = await import(typeof document === 'undefined' ? '../../public/games/peche.js' : '/games/peche.js');
const DT = 1 / 30;
// Suite d'une idée : cibles successives [x, durée]. Rend une note, en points attendus.
function idee(g, l, cible, vue, o) {
  const h = { x: g.x, tx: g.tx, vx: 0 }, des = g.phase === 'descend', pris = new Set(); let y = g.y, note = 0, e = g.prises.at(-1)?.e, k = suite(g.prises), i = 0, reste = cible[0][1], leg = g.leg, garde = g.prises.slice(-3).reduce((s, p) => s + p.v, 0);
  for (let t = DT; t < vue; t += DT) {
    if ((reste -= DT) < 0 && i < cible.length - 1) reste = cible[++i][1];
    h.tx = cible[i][0]; suis(h, DT, o.sans === 'courant' ? 0 : g.pousseA(y), leg); y += (des ? 1 : -1) * vitesse(g, y) * DT; if (y < 0 || y > g.m.L) break;
    const R = des ? P.rb : leg ? P.rlourd : P.rh;
    for (const c of l) {
      if (pris.has(c)) continue; const dy = c.y - y; if (dy > 44 || dy < -44) continue; const dx = xDe(c, g.tl + t) - h.x, our = c.k === 'our', r = R + c.r + (des ? P.des + o.marge : tolere(c, e) + (our ? o.marge : 0));
      const q = dx * dx + dy * dy; if (des && q < (r + o.large) ** 2) note -= 6 * (1 - (Math.sqrt(q) - r) / o.large);   // passer au ras est déjà un risque
      if (q > r * r) continue; pris.add(c);
      if (des) return note - 200 * (vue + 0.3 - t); if (our) { if (o.sans === 'oursin') continue; note -= 25 + garde + (leg ? P.legende[g.n] : 0); k = 0; garde = 0; leg = false; continue; }
      if (o.choix === 'hasard') { note += Math.sin(c.y * 91.7) * 20; continue; } if (o.choix === 'tout') { note += 10; continue; } if (o.choix === 'verrou') { note += (c.e === (e ?? c.e)) ? 20 : -20; continue; }
      if (c.e === e) k++; else { k = 1; e = c.e; } const v = prix(k); note += v; garde = Math.min(garde + v, 3 * v);
    }
  }
  return note + (des || o.choix ? 0 : (k ? prix(k) : 0) * o.avenir);
}
// vue : secondes regardées d'avance, n : trajets comparés, pause : temps entre deux décisions, tremble : erreur de visée (px), retard : délai du geste (s), secoue : délai avant de secouer (s)
export const joue = ({ vue = 1.25, n = 16, pause = 0.25, tremble = 10, marge = 3, large = 24, etapes = 3, loin = 390, retard = 0, sait = false, avenir = 1.6, secoue = 0.35, amp = 55, doigt = 900, choix = '', sans = '', decale = 0 } = {}) => (game, t, act, mem) => {
  const g = game.g; if (g.fini) return; mem.f ??= 200 + decale; if (!mem.on) { mem.on = true; act.down(mem.f, 560); }
  const vers = x => { (mem.file ??= []).push([t + retard, x]); };
  const o = g.oct?.phase === 'tient' ? g.oct : null;
  if (o && secoue < 9) { if (o.t > secoue) { mem.s = mem.s || 1; if (Math.abs(g.x - (mem.pivot ??= g.x)) > amp * 0.7 && Math.sign(g.x - mem.pivot) === mem.s) mem.s = -mem.s; vers(mem.pivot + mem.s * amp); } mem.fin = t + 0.1; }
  else if (g.phase === 'descend' || g.phase === 'remonte') {
    mem.pivot = null;
    if (t >= (mem.n || 0)) {
      mem.n = t + pause; const des = g.phase === 'descend', l = g.m.objs.filter(c => !c.pris && (des ? c.y > g.y - 20 && c.y < g.y + 480 : c.y < g.y + 20 && c.y > g.y - loin));
      let best = null; const ici = g.tx, essai = c => { const s = idee(g, l, sait && mem.file?.length ? [[mem.file.at(-1)[1], retard], ...c] : c, vue, { marge, large, avenir, choix, sans }) - Math.abs(c[0][0] - g.x) * 0.01 - (des ? Math.abs(c.at(-1)[0] - 200) * 0.02 : 0); if (!best || s > best.s) best = { s, c }; };
      essai([[ici, 9]]); if (mem.plan) essai(mem.plan);
      // À la remontée, un trajet passe d'une comète à l'autre, là où elle sera ; à la descente, il va de trou en trou
      const v = vitesse(g, g.y), quand = c => Math.max(0.05, (g.y - c.y) / v), haut = des ? [] : l.filter(c => c.k === 'com' && c.y < g.y - 8).sort((p, q) => q.y - p.y);
      for (let i = 0; i < n; i++) {
        const c = []; if (haut.length && i % 5) { let k = -1, avant = 0; while (c.length < etapes && (k += 1 + Math.floor(Math.random() * 3)) < haut.length) { const q = quand(haut[k]); c.push([xDe(haut[k], g.tl + q), Math.max(0.03, q - avant)]); avant = q; } if (c.length) c.at(-1)[1] = 9; }
        if (!c.length) for (let j = 0; j < 3; j++) c.push([P.bord + Math.random() * (400 - 2 * P.bord), j < 2 ? 0.2 + Math.random() * 0.6 : 9]); essai(c);
      }
      mem.plan = best.c.map(c => [...c]); mem.vise = best.c[0][0] + (Math.random() + Math.random() - 1) * 2 * tremble;
    }
    if (mem.plan && (mem.plan[0][1] -= 0.05) < 0 && mem.plan.length > 1) { mem.plan.shift(); mem.vise = mem.plan[0][0] + (Math.random() + Math.random() - 1) * 2 * tremble; }
    vers(mem.vise);
  } else { mem.plan = null; mem.vise = g.tx; }
  let but = null; while (mem.file?.length && mem.file[0][0] <= t + 1e-6) but = mem.file.shift()[1]; if (but == null) return;
  // Le doigt sait de combien il a bougé (mem.m) ; l'œil ne corrige que peu à peu ce que le courant a déplacé, quand le doigt est calme
  mem.m ??= 200; mem.calme = (mem.calme || 0) + 1; mem.m += (mem.calme > 2 ? (g.tx - mem.m) * 0.3 : 0) + (sans !== 'courant' && (g.phase === 'descend' || g.phase === 'remonte') ? g.pousseA(g.y) * 0.05 : 0); const dx = Math.max(-doigt * 0.05, Math.min(doigt * 0.05, (but - mem.m) / P.gain)); if (Math.abs(dx) > 2) mem.calme = 0; if (Math.abs(dx) > 0.5) { mem.f += dx; mem.m = Math.max(P.bord, Math.min(400 - P.bord, mem.m + dx * P.gain)); act.move(mem.f, 560); }
};
export default joue();
