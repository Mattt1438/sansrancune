// Bon joueur : lit tout l'écran, compare des tirs simples (cinq largeurs, trois hauteurs, cinq effets), garde le plus sûr, puis le dessine d'une main qui tremble.
// mem.o règle la main : sa (tremblement, px), vise (s de réflexion), dur (s de glissement), rob (essais de contrôle par tir), k (à la place : k tirs imaginés au hasard),
// droit (jamais d'effet), B (toujours cet effet), vite (toujours à fond), pire (garde le plus mauvais), cote (toujours du même côté), nav (points visés en boucle),
// sans (informations ignorées : obst, but, pen, lun, gant, oct).
const BY = 555, GY = 405;                        // recopiés du jeu : voir.mjs ne sert pas public/ sous ce chemin
export const trace = (tir, n = 14) => {          // du tir voulu au trait du doigt
  const X = 200 + tir.tx, Y = GY - tir.ty, lx = X - 200, ly = Y - BY, L = Math.hypot(lx, ly), f = tir.B ? (tir.B + Math.sign(tir.B) * 3.5) / 0.85 : 0;
  return Array.from({ length: n + 1 }, (_, i) => { const u = i / n, d = f * 4 * u * (1 - u); return [200 + lx * u - ly / L * d, BY + ly * u + lx / L * d]; });
};
export const vol = d => 1.05 - 0.49 * Math.min(1, Math.max(0, (0.72 - d) / 0.57));
const GRILLE = [-105, -60, 0, 60, 105].flatMap(x => [25, 75, 118].flatMap(y => [-66, -42, 0, 42, 66].map(B => [x, y, B])));
export const joue = o => ({ g }, t, act, m) => {
  const q = { sa: 15, vise: 0.8, dur: 0.3, rob: 4, sans: '', ...o, ...m.o }; m.s ??= q.seed ?? 7;
  const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647, n = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.28318 * r());
  if (m.p) {                                     // le doigt glisse
    const u = Math.min(1, (t - m.t0) / m.dur + 1e-6), e = Math.round(u * 14); while (m.j < e) act.move(...m.p[++m.j]); if (u >= 1) { act.up(...m.p[14]); m.p = null; } return;
  }
  if (!g.libre()) { m.at = null; return; }
  m.at ??= t + q.vise * (0.75 + r() * 0.5); if (t < m.at) return;
  const h = { ...g.o }, k = { ...g.k }, non = x => q.sans.includes(x), gants = non('gant') ? [] : g.gants, lun = !non('lun') && g.lunettes(), dur = q.vite ? 0.15 : q.dur, T = vol(dur);
  if (non('obst')) h.mur = h.planete = null; if (non('pen')) h.pen = 0; if (non('oct')) k.x = k.gx; if (non('but')) h.marche = null;
  const lead = non('but') ? g.butX(g.o, g.t) : g.butX(h, g.t + dur + T), nv = q.nav?.[g.i % q.nav.length];
  const idees = nv ? [[...nv, r() < 0.35 ? 0 : (r() * 2 - 1) * 62]] : q.k ? Array.from({ length: q.k }, () => [(r() * 2 - 1) * 128, 8 + r() * 128, q.droit || r() < 0.35 ? 0 : (r() * 2 - 1) * 62]) : GRILLE.filter(c => (!q.droit || !c[2]) && (!q.cote || c[0] * q.cote > 0) && (!q.B || c[2] === 66));
  let best = q.pire ? 1e9 : -1, tir;
  for (const [x, ty, B] of idees) {
    const c = { tx: x + lead, ty, B, T }; if (idees.length === 1) { tir = c; break; }
    let s = 0; for (let j = 0; j < q.rob; j++) { const e = g.essai(h, k, gants, { tx: c.tx + (j || !q.k ? n() * q.sa : 0), ty: Math.max(2, ty + (j || !q.k ? n() * q.sa : 0)), B, T }, g.t + dur, lun); s += e.note ? e.note.pts + 150 + e.note.star * 120 : 0; }   // 150 : la série vaut plus que le coin
    if (q.pire ? s < best : s > best) { best = s; tir = c; }
  }
  const f = q.vite ? 2 : 1; tir = { ...tir, tx: tir.tx + n() * q.sa * f, ty: Math.max(-60, tir.ty + n() * q.sa * f), B: tir.B + n() * q.sa * 0.45 };
  m.p = trace(tir); m.t0 = t; m.dur = dur; m.j = 0; act.down(...m.p[0]);
};
// Robot « recette » : la règle du jeu en une phrase (lunettes : droit ; sinon grande courbe du côté qu'il ne guette pas), vers un coin sans gant, loin d'Octave. Il ignore tout le reste.
// sans : pen (celle de la critique : loin d'Octave, sans voir qui il guette), oct, obst, lun, gant.
export const recette = (sans = '', { sa = 15, dur = 0.3, vise = 0.5 } = {}) => ({ g }, t, act, m) => {
  m.s ??= m.o?.seed ?? 7; const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647, n = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.28318 * r()), non = x => sans.includes(x);
  if (m.p) { const u = Math.min(1, (t - m.t0) / dur + 1e-6), e = Math.round(u * 14); while (m.j < e) act.move(...m.p[++m.j]); if (u >= 1) { act.up(...m.p[14]); m.p = null; } return; }
  if (!g.libre()) { m.at = null; return; } m.at ??= t + vise; if (t < m.at) return;
  const s = non('oct') ? (g.i % 2 ? 1 : -1) : g.k.x > 0 ? -1 : 1, pen = non('pen') || g.k.dort ? 0 : g.o.pen, [x, y] = [[s, 115], [s, 25], [-s, 115], [-s, 25]].find(c => !g.gants.some(q => Math.hypot(q.x - c[0] * 108, q.y - c[1]) < 45)) || [0, 125];
  m.p = trace({ tx: x * 108 + n() * sa, ty: Math.max(2, y + n() * sa), B: (g.lunettes() || !x ? 0 : (pen ? -pen : x) * 68) + n() * sa * 0.45 }); m.t0 = t; m.j = 0; act.down(...m.p[0]);
};
// Robot aveugle : rejoue les tirs de L en boucle, [tx, ty, B], sans regarder l'écran. gant : change de hauteur devant un gant.
export const motif = (L, { sa = 15, dur = 0.3, vise = 0.4, gant = 0 } = {}) => ({ g }, t, act, m) => {
  m.s ??= m.o?.seed ?? 7; const r = () => (m.s = m.s * 16807 % 2147483647) / 2147483647, n = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.28318 * r());
  if (m.p) { const u = Math.min(1, (t - m.t0) / dur + 1e-6), e = Math.round(u * 14); while (m.j < e) act.move(...m.p[++m.j]); if (u >= 1) { act.up(...m.p[14]); m.p = null; } return; }
  if (!g.libre()) { m.at = null; return; } m.at ??= t + vise; if (t < m.at) return;
  let [tx, ty, B] = L[g.i % L.length]; if (gant && g.gants.some(q => Math.hypot(q.x - tx, q.y - ty) < 45)) ty = ty > 70 ? 25 : 115;
  m.p = trace({ tx: tx + n() * sa, ty: Math.max(2, ty + n() * sa), B: B + n() * sa * 0.45 }); m.t0 = t; m.j = 0; act.down(...m.p[0]);
};
export default joue({});
