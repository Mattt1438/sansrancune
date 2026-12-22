// Robot : choisit un tir en l'essayant à blanc, trace un geste humain (accélération puis freinage, longueur et angle imprécis), puis frotte pour amener la pierre au centre.
// Il ne connaît du jeu que ce qui se voit : le trait, l'anneau tant qu'il est affiché, les obstacles, la jauge. Après l'effacement de l'anneau, il estime l'arrêt à l'œil (oeil : erreur relative).
// ml, ma, mq : imprécision de la longueur, de l'angle, de la courbure. flou : où il croit voir le centre. tol : écart accepté. reac : temps de réaction.
// choix : 0 tout droit, 3 tout droit puis comme la main, 1 un côté ouvert au jugé, 2 la recette écrite d'avance, 40 compare les tirs. frotte : 0 jamais, 1 dosé, 2 toujours à fond, 3 fort mais arrêté à temps. malin : 0 ignore les obstacles. fixe : répète toujours ce tir. main : pouce posé à côté de la pierre.
const clampe = (v, a, b) => Math.max(a, Math.min(b, v)), mj = u => u ** 3 * (10 - 15 * u + 6 * u * u);
export function juge({ clone, lance, pas, compte, surObs, P, LZ }, w0, tir, oeuf, s = 0.8) {   // valeur d'un tir bien frotté avec ce souffle : la maison, plus les sorties
  const w = clone(w0); let n = 0, sorties = 0, v = 0; const sort = o => { v += o.garde ? P.garde : P.sortie * ++sorties; }, s0 = s; w.ev = (k, o) => { if (k === 'sortie') sort(o); }; lance(w, tir, oeuf); const m = w.me, dt = 1 / 40;
  do {
    const need = LZ - m.z - (m.vx ** 2 + m.vz ** 2) / 2 / P.a; let e = s < 0.04 || w.choc ? 0 : w.obs.some(b => surObs(b, m.x, m.z, 30)) ? 0.95 : tir.d > 1.2 ? 0.5 : need > 4 && m.z > 30 ? dose(P, LZ, m.z, need) : 0;
    s -= P.cout * e * e * (0.25 + Math.hypot(m.vx, m.vz) / 200) * dt; w.hL = w.hR = e / 2;
  } while (pas(w, dt) && n++ < 600);
  for (const o of w.sts) if (!o.me && o.out && !o.mort) sort(o); const c = compte(w); return c.pts * c.x2 + v - (s0 - s) * 60;
}
const dose = (P, LZ, z, need) => clampe(need / (P.fro * 1.35 * Math.max(30, LZ - z)), 0.3, 0.95);   // frotter doucement et longtemps : le même gain pour bien moins de souffle
export const geste = (L, ang, q, T, dt = 0.05, x0 = 200, y0 = 610) => {          // [x, y] à intervalles réguliers, courbé de q fois la longueur
  const n = Math.max(2, Math.round(T / dt)); return Array.from({ length: n + 1 }, (_, i) => { const u = mj(i / n), b = 4 * u * (1 - u) * q * L, c = Math.cos(ang), s = Math.sin(ang); return [x0 + u * L * s + b * c, y0 - u * L * c + b * s]; });
};
export const joue = o => (game, t, act, m) => {
  const g = game.g, { LZ, VX, P, pas } = g.sim; m.s ??= 11 + (o.seed || 0) * 7919; const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647, bruit = () => (r() + r() + r() - 1.5) * 2;
  const Lpose = o.long ?? 250, dPose = g.sim.force(Lpose);
  if (g.phase === 'vise') {
    m.f = 0; if (o.tard ? g.lim - g.t > 0.5 : g.t < (o.lent ?? 0.9)) return;
    if (m.i !== g.i) {
      m.i = g.i; m.n = 0; let c = { x: 0, d: dPose, spin: 0 }; const garde = g.w.sts.filter(s => s.garde && !s.out), centre = g.w.sts.some(s => g.sim.dist(g.w, s) < 25);
      if (o.fixe) c = { ...o.fixe }; else if (o.choix === 3) { if (g.echec && g.o.voie !== undefined && r() < 0.6) c = g.o.voie ? { x: 0, d: dPose, spin: g.o.voie } : { x: 0, d: P.frappe, spin: 0 }; }   // après un échec, il imite une fois sur deux la main qui montre le geste
      else if (o.choix === 1) { if (centre && r() < 0.6) c.d = P.frappe; else if (garde.length && r() < 0.75) c.spin = Math.sign(garde.at(-1).x) * (r() < 0.6 ? -0.8 : 0.8); }   // il voit le mur et courbe, pas toujours du bon côté
      else if (o.choix === 2) { const x = garde.reduce((a, s) => a + s.x, 0); if (garde.length && Math.abs(x) > 15) c.spin = -Math.sign(x) * 0.85; else if (centre && !garde.length && !o.pose) c.d = P.frappe; }   // courbe du côté ouvert, frappe si Octave tient le centre, vise toujours le milieu
      else if (o.choix !== 0) {
        const L = []; for (const d of o.fort ? [P.frappe] : o.pose ? [dPose] : [dPose, P.frappe]) for (const spin of o.droit ? [0] : [0, 0.6, -0.6, 1, -1]) for (const x of [0, -15, 15, -30, 30, -45, 45, -60, 60]) L.push({ x, d, spin }); let best = -1e9;
        const w0 = g.sim.clone(g.w); w0.sts.forEach(s => { s.h = 0; }); for (let i = 0; i < 12; i++) pas(w0, 0.03);   // la maison bouge pendant le geste
        if (o.auhasard) c = L[r() * L.length | 0]; else for (const l of L) { let v = r() * 20; for (const e of [-10, 0, 10]) v += juge(g.sim, w0, { ...l, x: l.x + e }, g.o.oeuf, g.souffle); if (v > best) best = v, c = l; }
      }
      m.but = c; m.cible = [bruit() * (o.flou ?? 10), bruit() * (o.flou ?? 10) * 0.6]; m.oeil = bruit() * (o.oeil ?? 0.14); m.fl = bruit() * (o.flou ?? 10);
      m.pts = geste((c.d > 1.2 ? 385 : Lpose) * Math.exp(bruit() * (o.ml ?? 0.08)), Math.atan(c.x / VX) + bruit() * (o.ma ?? 0.025), (c.spin ? -Math.sign(c.spin) * (0.035 + 0.15 * Math.abs(c.spin)) : 0) + bruit() * (o.mq ?? 0.012), o.T ?? 0.2 + r() * 0.2, 0.05, 200, c.d > 1.2 ? 640 : 610);
    }
    const p = m.pts[m.n]; if (!p) return m.n = 0; if (m.n++ === 0) act.down(...p); else act.move(...p); if (m.n === m.pts.length) act.up(...p); return;
  }
  if (g.phase !== 'glisse' || !g.w.me || g.w.me.out || !o.frotte) { if (m.f) act.up(m.x, 480); return m.f = 0; }
  const w = g.w, me = w.me, frappe = m.but.d > 1.2; let e = 0, c = 0;
  if (o.frotte === 2) e = 1.5; else if (me.z > 30) {
    if (!g.vue) { if (m.f) act.up(m.x, 480); return m.f = 0; }
    const u = me.z < P.voile ? g.vue : { ...g.vue, x: g.vue.x + m.fl, z: me.z + (g.vue.z - me.z) * (1 + m.oeil) }, but = g.i ? LZ : LZ + 5;   // passé la ligne, plus d'anneau : il estime
    const dz = but + m.cible[1] - u.z, dx = w.hx + m.cible[0] - u.x, bute = me.z < P.voile && u.choc && u.z < LZ - 90, cote = g.i > 1 && o.cote !== 0;
    if (frappe) e = me.z < LZ - 60 && g.souffle > 0.1 ? (o.frotte === 3 ? 0.8 : 0.5) : 0;
    else if (dz > (o.tol ?? 7)) e = o.frotte === 3 ? 0.8 : Math.max(me.z > P.voile ? 0.55 : 0, dose(P, LZ, me.z, dz));
    if (cote && bute && o.malin !== 0) { const s = w.sts.filter(s => s !== me && !s.out).sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z))[0]; if (s && s.z > me.z + 30) { c = Math.sign(u.x - s.x) || 1; e = Math.max(e, 0.7); } }   // l'étoile est sur une garde : tourner pour l'éviter
    if (cote && !bute && !frappe && Math.abs(dx) > (o.pres ?? 8) && me.z > 150 && dz > -10) { c = Math.sign(dx); e = Math.max(e, 0.3); }   // tant qu'à frotter, autant le faire du bon côté
    const ob = w.obs[0]; if (o.malin !== 0 && ob && ob.k !== 'bosse' && !w.fendu && me.z < ob.z - 90 && g.souffle < 0.45) e = 0;      // garder du souffle pour l'obstacle
    if (g.souffle < 0.06) e = 0; if (o.malin !== 0 && g.obstacle && g.souffle > 0.05) e = 0.95;
  }
  if (t < (m.dt || 0)) [e, c] = m.ec; else { m.ec = [e, c]; m.dt = t + (o.reac ?? 0.2); }   // il ne change pas d'avis vingt fois par seconde
  if (e <= 0) { if (m.f) act.up(m.x, 480); m.f = 0; return; }
  const course = (e > 1 ? e : e ** (1 / 0.6)) * P.sat * 0.05, s = (m.k = -(m.k || 1)), k = game.g.ecran(me.x, me.z), sx = k + c * 125 + (o.main || 0);
  if (o.debout) { if (!m.f) { m.f = 1; act.down(m.x = sx, 480); return; } m.x = sx; return act.move(sx, 480 + s * course / 2); }   // frottage de haut en bas
  if (!m.f) { m.f = 1; act.down(m.x = sx, 480); return; } m.x = sx + s * course / 2; act.move(m.x, 480);
};
export default joue({ frotte: 1 });
