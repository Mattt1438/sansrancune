// Pilote d'Alunissage. o : plonge (descente vers la trappe), chasse (va chercher les gouttes), prudent (contourne ou prend le geyser, attend la fin d'une rafale), contre (part du vent compensée), sourd et sansjet (ignore les rafales, le geyser), force ({ salle: rang de la cible imposée }), vue (erreur de perception, px), nerf (part des corrections réussies), vmax (descente), choix (cible), marge (freinage), pas (images entre deux décisions).
export const pilote = (o = {}) => (game, t, act, mem) => {
  const { vue = 5, vmax = 190, marge = 0.62, choix = 'bon', nerf = 1, pas = 1, aveugle = 0, plonge = vmax, chasse = 0, prudent = 0, contre = 70, sourd = 0, sansjet = 0, force = null } = o, g = game.g; mem.s ??= o.graine || 1; mem.k = (mem.k || 0) + 1;
  const h = () => { mem.s = Math.imul(mem.s ^ mem.s >>> 13, 1274126177) + 0x9E3779B9 | 0; return ((mem.s ^ mem.s >>> 16) >>> 0) / 4294967296; };
  const doigt = k => { if (k == null) { if (mem.bas) { act.up(mem.x, 600); mem.bas = 0; } return; } mem.x = 200 + (k ? Math.sign(k) * (34 + 62 * Math.min(1, Math.abs(k))) : 0); if (mem.bas) act.move(mem.x, 600); else { act.down(mem.x, 600); mem.bas = 1; } };
  if (mem.k % pas) return;
  if (g.mode === 'pince') { if (t > 0.3) doigt(0); return; }
  if (g.mode !== 'vol' && g.mode !== 'pose') return;
  const s = g.salles[g.n], R = g.P.r;
  if (g.mode === 'pose' && g.tn < 0.62) return doigt(null);
  if (mem.salle !== g.n) {                          // choix de la cible
    mem.salle = g.n; const l = s.pads.slice().sort((a, b) => a.m - b.m);
    mem.p = choix === 'large' ? l[0] : choix === 'etroit' ? l.at(-1) : choix === 'hasard' ? l[Math.floor(h() * l.length)] : choix === 'malin' ? l[h() < 0.5 ? 0 : 1] : l.at(-1); const k = force?.[s.nom]; if (k != null) mem.p = l[Math.min(k, l.length - 1)];
  }
  if (!(mem.k % 6)) { mem.ex = (h() + h() - 1) * vue * 2; mem.ey = (h() + h() - 1) * vue * 2; mem.rate = h() > nerf; }
  const ex = mem.ex || 0, ey = mem.ey || 0; let cx, sol, large;
  const q = s.livre && chasse && g.gouttes.find(q => !q.pris && g.y < q.y + (q === g.gouttes[0] ? 60 : 20));
  if (s.livre) { cx = q ? q.x : s.hx; sol = s.F + 400; large = q ? 16 : 30; }
  else { const p = mem.p; if (choix === 'bon' && g.fuel < 34 && !s.jet && p.m > 1 && Math.abs(p.x - g.x) > 90) mem.p = s.pads[0]; cx = p.x + p.vx * 0.35; sol = p.y; large = p.w / 2 - 4; const sur = !p.k && !aveugle && s.segs.some(q => Math.min(q[1], q[3]) > g.y - 6 && Math.max(q[1], q[3]) < p.y - 60 && Math.abs(q[2] - p.x) < 24 && Math.abs(q[0] - q[2]) > 30); if (sur) { cx = p.x > 200 ? 258 : 142; large = 26; sol += 60; } }
  const rate = !s.livre && !mem.p.k && g.y + R > mem.p.y + 3; if (rate) { cx = mem.p.x + (mem.p.x > 200 ? -1 : 1) * (mem.p.w / 2 + 62); large = 20; }   // passé sous la cible : on ressort de sous la corniche
  const dx = cx - g.x + ex, H = sol - R - g.y + ey, aligne = Math.abs(dx) < large;
  let vx = Math.max(-150, Math.min(150, dx * 1.9)), vy = Math.min(s.livre ? plonge : vmax, Math.sqrt(Math.max(0, 2 * marge * 232 * (H - 5))) + 26);
  const seuil = s.livre ? s.F - 60 - g.y : H; if (!aligne && seuil < 70) vy = seuil < 34 ? -60 : 10;
  const dessous = g.bas - R - g.y;                    // une corniche ou un surplomb qui n'est pas la cible : on la contourne
  if (g.bas < (s.livre ? s.F + 1 : mem.p.y - 25)) { vy = Math.min(vy, Math.sqrt(Math.max(0, 2 * marge * 232 * (dessous - 20)))); if (dessous < 50) { vy = -70; vx = Math.sign(dx) * Math.max(80, Math.abs(vx)); } }
  if (q) vy = q === g.gouttes[0] && g.y > q.y + 26 ? -90 : Math.min(vy, Math.max(30, (q.y - g.y) / Math.max(0.35, Math.abs(dx) / 110)));
  if (prudent && s.jet && !s.livre && Math.abs(g.x - s.jet.x) < 75 && Math.abs(mem.p.x - g.x) > 40) { const u = ((g.t + s.jet.ph) % s.jet.per + s.jet.per) % s.jet.per; if (u < 1.35 || u > s.jet.per - 0.6) { vx = Math.sign(g.x - s.jet.x || 1) * 90; } }
  if (rate) vy = aligne || Math.abs(dx) < 45 ? -110 : 0;
  const cycle = o => { const u = ((g.t + o.ph) % o.per + o.per) % o.per; return u < o.dur ? 0 : o.per - u; };                    // secondes avant le prochain souffle, 0 s'il est là
  if (s.jet && !s.livre && mem.p.m > 2) {               // petite cible du geyser : passer sous le pilier, puis monter (porté par le jet, ou en poussant) et se glisser sur la corniche
    const v = s.flip ? -1 : 1, X = (g.x - s.jet.x) * v, haut = g.y < mem.p.y - R - 12, va = (x, k = 2.2) => { vx = Math.max(-150, Math.min(150, (x - g.x + ex) * k)); };
    if (X < -55) { va(g.y > s.Y + 325 ? s.jet.x : s.jet.x - v * 118); vy = g.y > s.Y + 325 ? (g.y > s.Y + 370 ? -30 : 10) : Math.min(vmax, Math.sqrt(Math.max(0, 2 * marge * 232 * (s.Y + 345 - g.y))) + 26); mem.haut = 0; }
    else if (!haut && !mem.haut) { va(s.jet.x); const a = sansjet ? 9 : cycle(s.jet); vy = g.jete && !sansjet ? -400 : prudent && !sansjet ? (g.y > s.Y + 430 ? -40 : 10) : -110; }
    else { mem.haut = !rate; if (!aligne && H < 34) vy = -60; }
  }
  if (prudent && !sourd && s.raf && !s.livre && mem.p.m > 2 && !rate && g.y < s.vy0 + 6) {      // la rafale couperait l'approche : on temporise juste au-dessus
    const t0 = Math.max(0, s.vy0 - g.y) / 120, t1 = H / 105 + 0.2; let non = 0; for (let v = t0; v < t1; v += 0.1) non ||= ((g.t + v + s.raf.ph) % s.raf.per + s.raf.per) % s.raf.per < s.raf.dur - 0.1; if (non) vy = Math.min(vy, Math.max(12, (s.vy0 - 30 - g.y) * 1.2));
  }
  let e = vx - g.vx; if (g.vent) e -= s.vent * g.vent * contre; if (mem.rate) return;
  const cote = Math.abs(e) > (aligne ? 24 : 34) && !(aligne && H < 26), monte = g.vy > vy || (g.sol && !aligne);
  if (monte) doigt(cote ? Math.sign(e) * Math.min(1, Math.abs(e) / 70) : 0); else if (cote && (g.vy > vy - 110 || Math.abs(e) > 90)) doigt(Math.sign(e) * Math.min(1, Math.abs(e) / 60)); else doigt(null);
};
export const BON = { vue: 7, vmax: 175, marge: 0.55, nerf: 0.93, plonge: 250, chasse: 1, prudent: 1 };
export default pilote(BON);
