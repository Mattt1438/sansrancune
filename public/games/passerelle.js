// Passerelle : une course d'îlot en îlot, où chaque raccourci se paie en planches.
import { W, TAU, K, clamp, lerp, ease, back, light, dark, mix, label, nf, box, cyl, dome, sprite, shadow } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#12324a', WH = '#ffffff', OR = '#ff7a1a', CO = '#ff6d80', BL = '#2f6df6', VI = '#7d4fe8', JA = '#ffc928', MI = '#2fbf83', BO = '#c9763a', BA = '#4d5fe0';
const V = 172, TURN = 9.5, PAS = 12, PRISE = 23, MAX = 50, GRACE = 0.26, FERME = 80, UP = -Math.PI / 2;
const far = (a, b, c, d) => Math.hypot(a - c, b - d), tour = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const RANG = ['', '1er', '2e', '3e', '4e'], PRIME = [0, 1000, 700, 400, 100], CASSE = 1.1;
const fois = k => 1 + [0.04, 0.025, 0.015, 0.01, 0.01].reduce((m, v, i) => m + v * clamp(k - i * 10, 0, 10), 0);   // les premières marches valent le plus : garder tout ou ne rien garder sont deux erreurs

/* ---------- Le parcours : une route sinueuse en boucles, tirée une fois par jour ---------- */
function lisse(p) { for (let k = 0; k < 2; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(p.at(-1)); p = q; } return p; }
const cumul = p => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + far(...p[i], ...p[i - 1])); return s; };
function sur(v, s) { const c = v.s; let i = 1; while (i < c.length - 1 && c[i] < s) i++; const u = clamp((s - c[i - 1]) / (c[i] - c[i - 1] || 1), 0, 1), a = v.p[i - 1], b = v.p[i]; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), Math.atan2(b[1] - a[1], b[0] - a[0])]; }

function plan(rng) {
  const caps = [], isles = [], items = [], deco = [], pads = [], fleches = [], main = { p: [[0, 70]], s: [0] }, voies = [main];
  let x = 0, y = 70, th = 0, dernier = rng.int(0, 2); const fin = () => main.s.at(-1);
  const terre = (pts, r) => { isles.push({ pts, r, th, y0: Math.min(...pts.map(p => p[1])) - r, y1: Math.max(...pts.map(p => p[1])) + r, x0: Math.min(...pts.map(p => p[0])) - r, x1: Math.max(...pts.map(p => p[0])) + r }); const I = isles.at(-1); if (pts.length === 1) caps.push([...pts[0], ...pts[0], r, I, pts[0][1] - r, pts[0][1] + r]); for (let i = 1; i < pts.length; i++) caps.push([...pts[i - 1], ...pts[i], r, I, Math.min(pts[i - 1][1], pts[i][1]) - r, Math.max(pts[i - 1][1], pts[i][1]) + r]); return I; };
  const bout = (v, a, b) => { const q = [sur(v, a).slice(0, 2)]; v.p.forEach((p, i) => { if (v.s[i] > a + 1 && v.s[i] < b - 1) q.push(p); }); q.push(sur(v, b).slice(0, 2)); return q; };
  const marge = (a, b) => { let m = -1e9; for (const c of caps) { if (b < c[6] || b > c[7] || c[5].bas) continue; const dx = c[2] - c[0], dy = c[3] - c[1], l = dx * dx + dy * dy, u = l ? clamp(((a - c[0]) * dx + (b - c[1]) * dy) / l, 0, 1) : 0, d = c[4] - far(a, b, c[0] + dx * u, c[1] + dy * u); if (d > m) m = d; } return m; };
  // Tronçon : pts relatifs, trous [position 0..1 ou s, vide visible]. Ajoute la route et le sol.
  function troncon(pts, r, trous = []) {
    const v = { p: lisse([[x, y], ...pts.map(p => [x + p[0], y + p[1]])]) }; v.s = cumul(v.p); const s0 = fin(), L = v.s.at(-1); let a = 0;
    for (const [c, g] of [...trous, null].map(q => q || [L + 1e4, 0])) { const b = Math.min(L, c - g / 2 - r); terre(bout(v, a, b), r); a = c + g / 2 + r; }
    v.p.forEach((p, i) => { if (i) { main.p.push(p); main.s.push(s0 + v.s[i]); } }); [x, y] = v.p.at(-1); return { v, s0, L, trous, r };
  }
  const semer = (v, a, b, pas, lat, ok = 12) => { for (let s = a, i = 0; s <= b; s += pas, i++) { const [px, py, an] = sur(v, s), l = lat(i), X = px - Math.sin(an) * l, Y = py + Math.cos(an) * l; if (marge(X, Y) > ok) items.push({ x: X, y: Y, k: 1, t: 0, ph: i }); } };
  const caisse = (X, Y) => items.push({ x: X, y: Y, k: 10, t: 0, ph: 0 });
  const secours = () => items.push({ x, y: y - 26, k: 0, t: 0, ph: 0 });       // un ballon à attraper à l'entrée des sections dures
  const vague = (amp, per) => { const o = rng() * TAU; return i => Math.sin(o + i * TAU / per) * amp; };
  const zig = (amp, n) => { const o = rng.int(0, 1); return i => ((Math.floor(i / n) + o) % 2 ? 1 : -1) * amp; };
  // Lobe : avancée du bord avec un décor, du côté du fond.
  const lobe = (v, s, cote, r0) => { const [px, py, an] = sur(v, s), X = px - Math.sin(an) * cote * (r0 + 4), Y = py + Math.cos(an) * cote * (r0 + 4); terre([[X, Y]], 25); deco.push({ x: X, y: Y + 2, th, k: dernier = (dernier + 1) % 3, ph: rng() * TAU }); };

  function lacet(d, etages, haut, r, trou, ressorts) {
    const A = 205, j = () => rng.range(-14, 14), p = [[0, -60], [0, -105 + j()], [d * 110, -110 + j()], [d * A, -112 + j()]], u = [];
    let yy = -110, c = d; const pts = [[0, 0], ...p]; let l0 = 0;
    for (let i = 1; i < etages; i++) { yy -= haut; pts.push([c * (A + 26), yy + haut * 0.8], [c * (A + 26), yy + haut * 0.2], [c * A, yy + j()], [c * 70, yy + j()], [-c * 70, yy + j()], [-c * A, yy + j()]); c = -c; }
    yy -= haut * 0.62; pts.push([c * A, yy + haut * 0.36], [c * 185, yy + 10], [c * 110, yy - 30], [c * 110, yy - 95]);   // sortie décalée : filer tout droit ne mène nulle part
    // un trou au milieu de chaque montée
    const v = { p: lisse(pts.map(q => [x + q[0], y + q[1]])) }; v.s = cumul(v.p); const trous = []; let bx = x, by = y;
    for (let i = 1; i < etages; i++) { const cy = by - 110 - haut * (i - 0.5); let bs = 0, bd = 1e9; for (let s = 0; s < v.s.at(-1); s += 5) { const q = sur(v, s), e = Math.abs(q[1] - cy) + (Math.sign(q[0] - bx) === (i % 2 ? d : -d) ? 0 : 400); if (e < bd) { bd = e; bs = s; } } trous.push([bs, trou + (ressorts && i > 1 ? 22 : 0)]); }
    const T = troncon(pts.slice(1), r, trous);
    for (let i = 0; i < etages; i++) {                                 // rangées de planches le long de chaque étage
      const cy = by - 110 - haut * i, dir = i % 2 ? -d : d; let a = 1e9, b = 0;
      for (let s = 0; s < T.L; s += 8) { const q = sur(v, s); if (Math.abs(q[1] - cy) < 34 && Math.abs(q[0] - bx) < A - 10) { a = Math.min(a, s); b = Math.max(b, s); } }
      semer(v, a, b, ressorts ? 50 : 30, !i && !ressorts ? vague(12, 6) : i % 2 ? vague(r - 18, 8) : zig(r - 20, 4));
      for (let q = 0; q < 2; q++) lobe(v, lerp(a, b, 0.22 + q * 0.5 + rng() * 0.12), -dir, r);
      if (ressorts && i < etages - 1) { const q = sur(v, lerp(a, b, 0.42 + rng() * 0.1)); pads.push({ x: q[0], y: q[1] - r * 0.42, t: 9, d: haut + 4 }); }
    }
    return T;
  }
  const rond = (X, Y, r, n = 7) => { const I = terre([[X, Y]], r); for (let a = 0; a < n; a++) { const an = a * TAU / n + X; items.push({ x: X + Math.cos(an) * (r - 19), y: Y + Math.sin(an) * (r - 19), k: 1, t: 0, ph: a, I }); } return I; };
  const route = pts => { const v = { p: lisse([[x, y], ...pts]) }, s0 = fin(); v.s = cumul(v.p); v.p.forEach((p, i) => { if (i) { main.p.push(p); main.s.push(s0 + v.s[i]); } }); [x, y] = v.p.at(-1); return v; };
  // Archipel : trois rangs de trois îlots. Le serpentin les visite tous, monter tout droit coûte huit planches par rang.
  function archipel(d) {
    const pts = [], x0 = x, y0 = y; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) pts.push([x0 + (i - 1) * 150 * (j % 2 ? -d : d) * -1 + rng.range(-9, 9), y0 - 90 - j * 182 + (i === 1 ? -20 : 0) + rng.range(-9, 9)]);
    const mou = rng.shuffle([3, 4, 5, 6, 7]).slice(0, 2); pts.forEach((q, i) => { const I = rond(q[0], q[1], 52 + rng.range(-3, 5), 4); if (mou.includes(i)) { I.bis = true; I.t = 0; } });
    for (const j of rng.shuffle([0, 1, 2]).slice(0, 2)) { const X = x0 + (j % 2 ? 1 : -1) * -d * 236, Y = y0 - 90 - j * 182 - 88; terre([[X, Y]], 30); caisse(X, Y); }
    const doux = []; pts.forEach((q, i) => { if (i) { const o = pts[i - 1]; doux.push([lerp(o[0], q[0], 0.3), lerp(o[1], q[1], 0.3)], [lerp(o[0], q[0], 0.7), lerp(o[1], q[1], 0.7)]); } doux.push(q); }); route([...doux, [x0 + d * 60, y0 - 90 - 2 * 182 - 62], [x0, y0 - 90 - 2 * 182 - 100]]);
  }
  // Biscuits : un S d'îlots qui s'effondrent sous Pépin. Sauter la boucle coûte une douzaine de planches.
  function biscuits(d) {
    const pts = [[-150, -95], [0, -108], [150, -95], [208, -215], [150, -335], [0, -322], [-150, -335]].map(q => [x + d * q[0] + rng.range(-9, 9), y + q[1] + rng.range(-9, 9)]);
    for (const q of pts) { const I = rond(q[0], q[1], 52 + rng.range(-3, 5), 4); I.bis = true; I.t = 0; } route([...pts, [x - d * 118, y - 395]]);
  }
  function lac(d) {
    const R = 205, cx = x, cy = y - R - 60, r = 42, arc = e => { const l = [[0, -20]]; for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 - e * i * Math.PI / 12; l.push([Math.cos(a) * R, -R - 60 + Math.sin(a) * R]); } l.push([0, -2 * R - 80], [0, -2 * R - 140]); return l; };
    const x0 = x, y0 = y, s0 = fin(), T = troncon(arc(d), r);
    semer(T.v, 70, T.L - 90, 36, vague(r - 18, 7));
    const w = { p: lisse(arc(-d).map(p => [x0 + p[0], y0 + p[1]])) }; w.s = cumul(w.p); const L = w.s.at(-1); let a = 40;
    for (const f of [0.3, 0.5, 0.7, 9]) { const b = Math.min(L - 60, f * L - 27 - 36); terre(bout(w, a, b), 36); a = f * L + 27 + 36; }
    caisse(...sur(w, L * 0.4)); caisse(...sur(w, L * 0.6));  voies.push({ p: w.p, s: w.s.map(q => s0 + q * T.L / L) });
    for (const f of [0.18, 0.42, 0.6, 0.82]) lobe(T.v, T.L * f, -d, r);
    rng(); return { x: cx, y: cy };
  }

  // Départ, puis deux surprises dans un ordre tiré au sort, le grand lacet à ressorts et la dernière ligne droite.
  terre([[-26, 40], [26, 40]], 74); let T = troncon([[0, -120], [0, -210]], 62); semer(T.v, 128, T.L - 6, 24, () => -15); semer(T.v, 128, T.L - 6, 24, () => 15); deco.push({ x: -78, y: 30, k: 'fanion', ph: 0 }, { x: 78, y: 30, k: 'fanion', ph: 2 });
  const d = rng() < 0.5 ? 1 : -1, ordre = rng() < 0.5; let bal;
  lacet(d, 3, 226, 50, 36);
  const saut = g => { const q = 45 + 45 + g; main.p.push([x, y - q]); main.s.push(fin() + q); y -= q; };
  for (const [i, q] of (ordre ? [1, 2] : [2, 1]).entries()) { if (i) secours(); if (q === 1) { th = 1; archipel(-d); y -= 20; main.p.push([x, y]); main.s.push(fin() + 20); } else { th = 2; saut(40); bal = lac(d); } }
  th = 3; saut(50); secours(); lacet(-d, 4, 226, 40, 58, true);
  y += 60; secours(); y -= 60; th = 5; biscuits(d); y -= 20; main.p.push([x, y]); main.s.push(fin() + 20);
  // Dernier choix : la corniche donne des planches, le vide donne la course.
  th = 4; saut(17); const c = rng() < 0.5 ? 1 : -1; troncon([[0, -80]], 64); T = troncon([[c * 160, -30], [c * 265, -110], [c * 265, -225], [c * 160, -305], [0, -335]], 44); semer(T.v, 150, T.L - 60, 90, vague(20, 5)); for (const f of [0.3, 0.52, 0.74]) lobe(T.v, T.L * f, c, 44);
  const yF = y - 170; T = troncon([[0, -130], [0, -250]], 84); for (const e of [-1, 1]) lobe(T.v, 60, e, 84);
  for (let i = 0; i < 10; i++) deco.push({ x: x + (i % 2 ? 1 : -1) * (72 + (i >> 1) % 2 * 15), y: yF + 74 - (i >> 1) * 26, k: 'fan', ph: i * 1.7, col: [CO, BL, JA, VI, MI][i % 5] });
  for (let s = 60; s < fin(); s += 118) { const q = sur(main, s); if (marge(q[0], q[1]) > 30) fleches.push(q); }

  // Raccourcis possibles : ce que les rivaux (et les robots de test) savent lire du terrain.
  const pts = []; for (let s = 100; s < fin() - 60; s += 50) { const q = sur(main, s); if (marge(q[0], q[1]) > 20) pts.push([s, q[0], q[1]]); }
  const cuts = []; pts.forEach((a, i) => {
    let best = null; for (let j = i + 4; j < pts.length; j++) { const b = pts[j], e = far(a[1], a[2], b[1], b[2]), g = b[0] - a[0] - e; if (b[0] - a[0] > 1500) break; if (e > 420 || g < 160) continue; const v = g - e * 0.9; if (!best || v > best.v) best = { v, b, e, g }; }
    if (!best) return; let vide = 0; const n = Math.ceil(best.e / 14); for (let k = 0; k <= n; k++) if (marge(lerp(a[1], best.b[1], k / n), lerp(a[2], best.b[2], k / n)) < 0) vide += best.e / n;
    cuts.push({ s0: a[0], s1: best.b[0], pts: [[a[1], a[2]], [best.b[1], best.b[2]]], n: Math.ceil(vide / PAS) + 1, gain: best.g });
  });
  return { caps, isles, items, deco, pads, fleches, main, voies, cuts, marge, bal, yF, xF: x, fin: fin() - 80 };
}

export function create(env) {
  const { rng, fx, snd, view } = env, P = plan(rng), { items, pads, main, marge } = P, bal = { ...P.bal, h: 0, jet: 0, ph: 7.1 };
  const coureur = (id, col, x, y, base, audace) => ({ id, col, x, y, base, audace, a: Math.PI / 2 - x / 60, want: UP, n: 0, st: 'cours', t: 0, z: 0, tb: 0, s: 70 - y, safe: [x, y], air: 0, pont: null, ph: rng() * 9, lean: 0, imm: 0, vu: 0, rang: 0, nav: null, lat: rng.range(-16, 16), des: P.cuts.map(() => rng()), vus: 0, saute: 0 });
  const p = coureur('pepin', OR, 0, 58, 1, 0);
  const riv = [coureur('octave', CO, 14, -170, 1, 0.6), coureur('boulon', BL, -20, -118, 0.975, 0.46), coureur('gélule', VI, 22, -66, 0.94, 0.34)], tous = [p, ...riv];
  const g = { p, riv, tous, items, cuts: P.cuts, pads, plan: P, bal, t: 0, pts: 0, planches: [], ballon: 2, coupe: 0, fini: false, mult: 1, marge, sur: s => sur(main, s), stats: { cut: 0, ko: 0, peage: 0, chute: 0, pris: 0 } };
  const biscuits = P.isles.filter(i => i.bis), cam = { x: 0, y: 78, z: 0 }, joy = { on: false, x: 0, y: 0, kx: 0, ky: 0 }, vols = []; let dit = null, serie = 0, serieT = 0, arrives = 0, pas = 0, base = 0, smax = 12, alerte = 0, tete = 4, croque = 0;
  const bois = { col: '#b86a32' }; for (let s = 300, n = 0; s < 1600 && !(n && marge(...sur(main, s)) > 0); s += 11.5) { const q = sur(main, s); if (marge(q[0], q[1]) < 3) { n++; g.planches.push({ x: q[0], y: q[1], c: Math.cos(q[2]), s: Math.sin(q[2]), r: bois, t: 9, f: 0 }); } }   // le premier pont est déjà là : il montre le principe
  const sx = x => x - cam.x + W / 2, sy = (y, z = 0) => (y - cam.y) * K - z + cam.z + 486;
  const dis = (s, col = WH, dur = 1.15) => { dit = { s, col, t: 0, dur }; };
  const marque = (n, x, y, s, col = WH) => { g.pts += n; if (s) fx.text(clamp(sx(x), 60, W - 60), sy(y) - 34, s, col, 17, 0.8); };

  const projette = (r, vide) => { let bd = 200, bs = r.s; for (const v of P.voies) for (let i = 1; i < v.p.length; i++) { const a = v.p[i - 1], b = v.p[i]; if (Math.abs(a[1] - r.y) > bd + 60) continue; const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, u = clamp(((r.x - a[0]) * dx + (r.y - a[1]) * dy) / l, 0, 1), d = far(r.x, r.y, a[0] + dx * u, a[1] + dy * u); if (d < bd) { bd = d; bs = lerp(v.s[i - 1], v.s[i], u); } } if (!vide || (bd < 45 && Math.abs(bs - r.s) < 160)) r.s = bs; };
  const surBaleine = (x, y) => bal.h > 0.6 && Math.hypot(x - bal.x, Math.max(0, Math.abs(y - bal.y + 4) - 52)) < 50;
  const planche = (x, y) => { for (let i = g.planches.length - 1; i >= 0; i--) { const q = g.planches[i], dx = x - q.x, dy = y - q.y; if (dx > 26 || dx < -26 || dy > 26 || dy < -26) continue; if (Math.abs(dx * q.c + dy * q.s) < 10 && Math.abs(dy * q.c - dx * q.s) < 23) return q; } return null; };

  const libre = () => g.t < 12 || p.s < 900;                            // les premières secondes pardonnent tout : le ballon ne s'use pas

  /* ---------- Un coureur : même physique pour Pépin et ses rivaux ---------- */
  function avance(r, dt) {
    const moi = r === p; r.ph += dt * (r.st === 'cours' ? 1 + r.tb * 0.6 : 1); r.imm = Math.max(0, r.imm - dt); r.saute = Math.max(0, r.saute - dt);
    if (r.st === 'fini' || r.st === 'marche' || r.st === 'gagne') return;
    if (r.st === 'ko') { r.t += dt; if (r.t > 1.25) { r.st = 'cours'; r.imm = 3; } return; }
    if (r.st === 'chute') {
      r.t += dt; r.vz -= 900 * dt; r.z += r.vz * dt;
      if (r.t > 0.75) { if (moi && g.fini) return; if (moi) g.ballon -= !libre(); r.st = 'ballon'; r.t = 0; r.de = [r.x, r.y]; r.pont = null; if (moi) for (let k = 70; k < 500; k += 10) { const q = sur(main, r.s + k); if (marge(q[0], q[1]) > 26) { r.safe = [q[0], q[1]]; break; } }   // il dépose un peu plus loin : on ne retombe pas deux fois au même endroit
        r.air = 0; if (moi) snd.tone(220, 0.6, { v: 0.12, to: 620 }); }
      return;
    }
    if (r.st === 'ballon') {
      r.t += dt; const u = clamp(r.t / 1.15, 0, 1), e = u * u * (3 - 2 * u); r.x = lerp(r.de[0], r.safe[0], e); r.y = lerp(r.de[1], r.safe[1], e); r.z = u < 1 ? Math.sin(u * Math.PI) * 70 - (1 - u) * 130 * (1 - e) : 0;
      if (u >= 1) { r.z = 0; r.st = 'cours'; r.n = Math.max(r.n, moi ? 12 : 15); r.a = r.want = sur(main, r.s + 40)[2]; r.nav = null; r.imm = 1.5; if (moi) { joy.x = joy.kx - Math.cos(r.a) * 40; joy.y = joy.ky - Math.sin(r.a) * K * 40;   /* un doigt immobile garde le cap rendu */ snd.noise(0.09, { v: 0.2, f: 1800 }); snd.tap(); fx.burst(sx(r.x) + 16, sy(r.y) - 60, CO, 12, { sp: 170, r: 4 }); } }
      return;
    }
    const da = tour(r.want - r.a), m = TURN * dt; if (r.st === 'cours') { r.a = tour(r.a + clamp(da, -m, m)); r.lean = lerp(r.lean, clamp(da * 3, -1, 1) * -Math.sin(r.a) + Math.cos(r.a) * -0.35, 1 - Math.exp(-dt * 6)); }
    r.tb = clamp(r.tb + (r.pont ? 1.5 : -0.9) * dt, 0, 1);
    if (r.st === 'saut') { r.t += dt; const u = r.t / 0.8; r.x += Math.cos(r.ja) * r.jd / 0.8 * dt; r.y += Math.sin(r.ja) * r.jd / 0.8 * dt; r.z = 380 * u * (1 - u); if (u >= 1) { r.st = 'cours'; r.z = 0; r.saute = 0.4; if (moi) { snd.thud(0.24); fx.shake(4); } sol(r, dt); } return; }
    const v = V * r.base * (moi ? 1 : 1 + clamp((p.s - r.s) / 4000, -0.11, 0.09)) * (1 + 0.34 * r.tb); r.x += Math.cos(r.a) * v * dt; r.y += Math.sin(r.a) * v * dt; sol(r, dt);
  }
  function sol(r, dt) {
    const moi = r === p, m = marge(r.x, r.y);
    if (m >= 0) {
      if (r.pont) atterrit(r); r.air = 0; for (const I of biscuits) if (moi && !I.t && far(r.x, r.y, ...I.pts[0]) < I.r) { I.t = 0.01; snd.noise(0.12, { v: 0.12, f: 1500, to: 600 }); if (!I.paye) { I.paye = true; const n = 20 * ++croque + 20; marque(n, r.x - Math.cos(r.a) * 54, r.y - Math.sin(r.a) * 54 + 62, '+' + n, '#ffe3b8'); snd.note(croque + 3, { v: 0.09 }); } } if (m > 15) { r.safe[0] = r.x; r.safe[1] = r.y; }
      projette(r); if (moi && r.s > smax) { g.pts += (Math.min(r.s, P.fin) - Math.min(smax, P.fin)) / 20; smax = r.s; }
      for (const q of pads) if (q.t > 0.5 && far(q.x, q.y, r.x, r.y) < 24 && !r.saute) { q.t = 0; bond(r, UP, q.d); r.pont.boing = true; if (moi) { snd.tone(170, 0.4, { type: 'triangle', v: 0.2, to: 900 }); fx.burst(sx(q.x), sy(q.y), [WH, JA], 12, { sp: 200, up: 80 }); } }
      if (r.y < P.yF && Math.abs(r.x - P.xF) < 110) arrive(r);
      return;
    }
    if (!r.pont) r.pont = { s0: r.s, x: r.safe[0], y: r.safe[1], x0: r.x, y0: r.y, k: 0, pts: [[r.x, r.y]], paye: new Set() };
    projette(r, true); const o = r.pont, l = o.pts.at(-1); if (!l || far(l[0], l[1], r.x, r.y) > 14) o.pts.push([r.x, r.y]);
    if (surBaleine(r.x, r.y)) {      // sur le dos de la baleine
      r.air = 0; if (moi && !bal.vu) { bal.vu = true; snd.tone(95, 0.9, { v: 0.2, to: 170 }); }
      if (!r.saute && bal.h > 0.9 && far(r.x, r.y, bal.x, bal.y - 34) < 20) { bal.jet = 1; bond(r, clamp(r.a, UP - 0.5, UP + 0.5) || UP, 235); if (moi) { dis(bal.paye ? 'Pschitt !' : 'Pschitt ! +' + nf(1000), '#fff0a8'); if (!bal.paye) { bal.paye = true; g.pts += 1000; r.n = Math.min(MAX, r.n + 10); g.gonfle = 1; for (let i = 0; i < 10; i++) vols.push({ x: r.x + (Math.random() - 0.5) * 70, y: r.y + (Math.random() - 0.5) * 50, t: -i * 0.03 }); } snd.noise(0.7, { v: 0.25, f: 700, to: 3000 }); fx.shake(7); env.vib([20, 30, 40]); } }
      return;
    }
    const q = planche(r.x, r.y);
    if (q) { q.f = 1; r.air = 0; if (!moi && q.b?.cut && !q.b.paye.has(r)) { q.b.paye.add(r); g.stats.peage++; g.pts += 50; vols.push({ s: 'Péage +50', x: r.x, y: r.y, t: 0 }); snd.tone(1180, 0.08, { type: 'square', v: 0.04 }); snd.tone(1570, 0.16, { type: 'square', v: 0.04, at: 0.08 }); } return; }
    if (r.n > 0) {
      r.n--; o.k++; r.air = 0; const c = Math.cos(r.a), s = Math.sin(r.a); g.planches.push({ x: r.x + c * 5, y: r.y + s * 5, c, s, r, b: o, t: 0, f: 0 });
      if (moi) { g.chaud = 1; const n = Math.min(24, o.k); snd.tone(210 * 2 ** (n / 14), 0.07, { type: 'triangle', v: 0.15, to: 120 * 2 ** (n / 14) }); snd.noise(0.03, { v: 0.05, f: 2400 }); if (r.n === 0) { dis('À sec !', '#ffd6dc', 0.6); snd.tone(700, 0.12, { type: 'square', v: 0.05 }); } }
      return;
    }
    r.air += dt; if (r.air < GRACE) return;
    r.st = 'chute'; r.t = 0; r.vz = 150; r.z = 0;
    if (moi) { g.stats.chute++; g.coupe = 0; snd.tone(900, 0.75, { v: 0.14, to: 110 }); env.vib(60); if (!g.ballon) perdu('Plus de planches !'); else dis('Aaaah !', WH, 0.8); }
  }
  function bond(r, a, d) { if (!r.pont) r.pont = { s0: r.s, x: r.x, y: r.y, x0: r.x, y0: r.y, k: 0, pts: [], paye: new Set() }; r.pont.bond = true; r.st = 'saut'; r.t = 0; r.ja = a; r.jd = d; r.nav = null; r.saute = 1.2; }
  function atterrit(r) {
    const o = r.pont, just = r.air > 0; r.pont = null; projette(r); if (r !== p) return; const s0 = Math.max(o.s0, smax), gain = r.s - s0 - far(o.x, o.y, r.x, r.y);   // seul le terrain neuf paie : repasser sur un pont ne rapporte rien
    if (gain > 110) {
      g.stats.cut++; const n = Math.round(gain * (1 + Math.min((g.coupe + gain / 2) / 1500, 1.4)) * (o.boing ? 0.5 : 1) / 10) * 10; g.coupe += gain;   // le tarif monte avec la distance totale coupée, et le ressort, gratuit, paie moitié moins
      const gagne = n + (just ? 150 : 0); g.pts += gagne; dis(`${just ? 'Au poil !' : o.boing ? 'Boing !' : 'Raccourci'} +${nf(gagne)}`, '#fff0a8', 1.4);
      snd.thud(0.2); snd.good(); fx.ring(sx(r.x), sy(r.y), WH, 8, 70, 0.4, 9); fx.burst(sx(r.x), sy(r.y), [JA, WH, OR], 14, { sp: 190, up: 90 }); env.vib(20);
      o.cut = true; if (!o.bond && o.k > 3) g.cuts.push({ s0: o.s0, s1: r.s, pts: [[o.x, o.y], ...o.pts.filter((q, i) => i % 3 === 1), [r.x, r.y]], n: 0, gain, moi: true });
    } else if (just) { marque(0, r.x, r.y, 'Ouf !', '#fff0a8'); snd.good(); } else if (o.k > 2) snd.tap();
  }
  function perdu(s) { g.fini = true; dis(s, WH, 9); joy.on = false; snd.bad(); env.score(g.pts); env.end(1.3); }
  function arrive(r) {
    if (r === p && g.fini) return; r.rang = ++arrives; r.fin = g.t; r.air = 0; r.pont = null; if (r !== p) { r.st = 'fini'; r.but = [P.xF + [-58, 58, -30][riv.indexOf(r)], P.yF - 44 - riv.indexOf(r) * 6]; return; }
    const tps = Math.round(Math.max(0, 70 - g.t) * 90); g.pts += PRIME[r.rang] + tps; base = g.pts; r.st = 'marche'; r.t = 0; r.k = 0; r.z = 0; joy.on = false; g.fini = true; g.temps = g.t;
    if (r.rang === 1) env.feat?.();
    dis(r.rang === 1 ? 'Premier !' : `${RANG[r.rang]} sur 4`, r.rang === 1 ? '#fff0a8' : WH, 1.4); env.side(RANG[r.rang]); env.score(base); r.rang === 1 ? snd.win() : snd.good(); fx.burst(sx(r.x), sy(r.y) - 30, [JA, CO, WH, BL, VI], 34, { sp: 330, r: 5, up: 200, life: 0.9 }); fx.shake(5); env.vib([20, 40, 30]);
  }
  // Escalier final : chaque planche restante est une marche, et chaque marche monte le multiplicateur.
  function monte(r, dt) {
    r.t += dt; r.ph += dt * 1.2; r.want = r.a = UP; r.lean = Math.sin(r.t * 9) * 0.25; r.x = lerp(r.x, P.xF, 1 - Math.exp(-dt * 7));
    if (r.y > P.yF - 76) { r.y -= V * 1.1 * dt; return; }
    if (r.n > 0) { r.acc = (r.acc || 0) + dt * (9 + Math.min(14, r.k * 0.5)); while (r.acc >= 1 && r.n > 0) { r.acc--; r.n--; r.k++; g.mult = fois(r.k); g.planches.push({ x: P.xF, y: P.yF - 76 - r.k * 11, z: r.k * 8.6, c: 0, s: -1, r, t: 0, f: 0 }); snd.note(r.k * 0.42, { d: 0.12, v: 0.1 }); env.score(base * g.mult); if (r.k % 10 === 0) { g.gonfle = 1; snd.good(); fx.burst(W / 2, sy(r.y, r.z) + 10, [WH, JA, CO], 18, { sp: 240, up: 90 }); env.vib(15); } } }
    const ty = P.yF - 76 - r.k * 11, tz = r.k * 8.6, f = 1 - Math.exp(-dt * 16); r.y += (ty - r.y) * f; r.z += (tz - r.z) * f;
    if (r.n === 0 && Math.abs(tz - r.z) < 2) { r.st = 'gagne'; r.t = 0; env.score(base * g.mult); g.gonfle = 1; dit = null; if (!r.k) dis('Plus une planche !', WH, 9); r.k > 19 ? snd.win() : snd.good(); fx.ring(W / 2, sy(r.y, r.z) - 20, WH, 20, 220, 0.7, 16); for (let i = 0; i < 3; i++) fx.burst(W / 2 + (i - 1) * 90, sy(r.y, r.z) - 60, [JA, CO, WH, BL, MI], 18, { sp: 280, r: 5, up: 160, life: 1 }); env.end(1.6); }
  }
  const nf2 = v => v.toLocaleString('fr-CA', { maximumFractionDigits: 2 });

  /* ---------- Rivaux : ils suivent la route, visent les planches et prennent les ponts des autres ---------- */
  function pense(r) {
    if (r.st !== 'cours') { if (r.st === 'fini' && r.but) { r.x = lerp(r.x, r.but[0], 0.02); r.y = lerp(r.y, r.but[1], 0.02); } return; }
    if (Math.abs(r.s - (r.fs || 0)) > 60) { r.fs = r.s; r.ft = g.t; } else if (g.t - r.ft > 4.5) { r.ft = g.t; r.nav = null; r.st = 'chute'; r.t = 0; r.vz = 200; return; }   // un rival qui tourne en rond trébuche et repart
    if (r.nav) { const q = r.nav[0], d = far(q[0], q[1], r.x, r.y); if (d < 25 || (r.dn && d > r.dn + 12)) { r.nav.shift(); r.dn = 0; if (!r.nav.length) { r.nav = null; } } else { r.dn = Math.min(r.dn || 1e9, d); r.want = Math.atan2(q[1] - r.y, q[0] - r.x); } if (r.nav) return; }
    if (!r.pont) for (let i = 0; i < g.cuts.length; i++) {
      const c = g.cuts[i]; if (c.s0 < r.s - 12 || c.s0 > r.s + 34 || r.vu === c) continue; r.vu = c;
      const libre = c.moi || (r.des[i] < r.audace && r.n >= c.n * (r.id === 'octave' ? 0.92 : 1.12)); if (libre && far(c.pts[0][0], c.pts[0][1], r.x, r.y) < 80) { r.nav = c.pts.map(q => q); r.dn = 0; return; }
    }
    let q = sur(main, r.s + 62), bx = q[0] - Math.sin(q[2]) * r.lat, by = q[1] + Math.cos(q[2]) * r.lat;
    if (r.n < 38 && !r.pont) { let bd = 105; for (const o of items) if (o.k && o.t <= 0 && !o.I?.bas) { const dx = o.x - r.x, dy = o.y - r.y; if (dx > 105 || dx < -105 || dy > 105 || dy < -105) continue; const d = Math.hypot(dx, dy) + Math.abs(tour(Math.atan2(dy, dx) - Math.atan2(by - r.y, bx - r.x))) * 60; if (d < bd) { bd = d; q = o; } } if (bd < 105) { bx = q.x; by = q.y; } }
    r.want = Math.atan2(by - r.y, bx - r.x);
  }
  function ramasse(r) {
    if (r.st !== 'cours' || (r !== p && r.n >= MAX)) return;
    for (const o of items) if (o.t <= 0 && !o.I?.bas) { const dx = o.x - r.x, dy = o.y - r.y; if (dx > PRISE || dx < -PRISE || dy > PRISE || dy < -PRISE || dx * dx + dy * dy > PRISE * PRISE) continue;
      if (!o.k) { if (r !== p) continue; o.t = 1e9; if (g.ballon < 2) { g.ballon++; dis('+1 ballon', '#ffd6dc'); } else { g.pts += 200; dis('Ballon +200', '#fff0a8'); } snd.good(); snd.tone(300, 0.3, { v: 0.12, to: 800 }); fx.burst(sx(o.x), sy(o.y) - 30, [CO, WH, JA], 14, { sp: 190, up: 60 }); env.vib(18); continue; }
      o.t = r === p ? (o.k > 1 ? 1e9 : 20) : 0.4;                            // une planche prise par un rival repousse aussitôt : le suivant n'est pas puni
      const avant = r.n; r.n = Math.min(MAX, r.n + o.k); if (r !== p) continue;
      const plein = avant === MAX; g.stats.pris += o.k; serie = serieT > 0 ? serie + 1 : 0; serieT = 0.45; g.pts += (plein ? 10 : 5) * o.k;                                    g.gonfle = 1; vols.push({ x: o.x, y: o.y, t: 0 });   // pile pleine : le surplus vaut double en points
      if (o.k > 1) { dis(plein ? '+100' : '+10 planches', '#fff0a8'); snd.good(); fx.burst(sx(o.x), sy(o.y), [BO, JA, WH], 18, { sp: 220, up: 110 }); env.vib(18); } else { snd.pop(Math.min(24, serie * 1.1)); env.vib(5); }
      if (r.n === MAX && !plein) { dis('Pile pleine !', WH); snd.good(); } }
  }
  function bouscule(r) {                                               // la plus grosse pile gagne : seul Pépin en profite
    if (r.imm || r.st !== 'cours' || p.st !== 'cours' || p.imm || far(r.x, r.y, p.x, p.y) > 25) return;
    if (r.n >= p.n) { if (!r.gr) { r.gr = 1.5; snd.tone(140, 0.12, { type: 'square', v: 0.04, to: 110 }); } return; }
    const n = Math.min(8, r.n), v = marge(r.x, r.y) < 0 && !planche(r.x, r.y); r.n -= n; p.n = Math.min(MAX, p.n + n); r.st = 'ko'; r.t = 0; r.nav = null; r.imm = 4; if (v) { r.st = 'chute'; r.vz = 200; r.t = 0; } g.stats.ko++; g.gonfle = 1;
    marque(80, r.x, r.y, n ? `+${n}` : '', '#fff0a8'); dis('Sans rancune !', WH, 0.9); for (let i = 0; i < n; i++) vols.push({ x: r.x + (Math.random() - 0.5) * 40, y: r.y + (Math.random() - 0.5) * 30, t: -i * 0.03 });
    snd.thud(0.4); snd.noise(0.14, { v: 0.2, f: 900 }); [0, 1, 2, 3].forEach(i => snd.tone(520 + i * 130, 0.07, { type: 'triangle', v: 0.08, at: 0.05 + i * 0.05 })); fx.freeze(0.05); fx.shake(7); env.vib([25, 20, 25]); fx.burst(sx(r.x), sy(r.y) - 18, [r.col, WH, BO], 16, { sp: 260, up: 90 });
  }

  function update(dt) {
    if (!g.t) for (const r of tous) r.a = UP;                          // de face sur l'image de départ, puis tout le monde file
    g.t += dt; if (dit && (dit.t += dt) > dit.dur) dit = null; serieT -= dt; g.chaud = Math.max(0, (g.chaud || 0) - dt * 5); g.gonfle = Math.max(0, (g.gonfle || 0) - dt * 6);
    for (const o of items) if (o.t > 0) o.t -= dt;
    for (const I of biscuits) if (I.t) { I.t += dt; if (!I.bas && I.t > CASSE) { I.bas = true; if (far(...I.pts[0], p.x, p.y) < 330) { snd.thud(0.22); fx.burst(sx(I.pts[0][0]), sy(I.pts[0][1]), ['#eab16d', '#8a4b2a', '#ffd9a0'], 16, { sp: 190, r: 6 }); } } if (I.t > 4.6) { I.t = 0; I.bas = false; } } for (const q of pads) q.t += dt; for (const q of g.planches) { q.t += dt; q.f = Math.max(0, q.f - dt * 7); }
    for (let i = vols.length - 1; i >= 0; i--) if ((vols[i].t += dt) > (vols[i].s ? 1 : 0.24)) vols.splice(i, 1);
    // La baleine attend Pépin : elle fait des bulles à son approche, souffle 5 s, prévient, puis plonge. Jamais avec lui sur le dos.
    const dos = p.st === 'cours' && surBaleine(p.x, p.y); if (bal.vient ||= p.y < bal.y + 610) bal.ph = dos && bal.ph > 4 && bal.ph < 5 ? 4 : (bal.ph + dt) % 8.5; const ph = bal.ph; bal.h = ph < 0.6 ? back(ph / 0.6) : ph < 5 ? 1 : ph < 5.7 ? 1 - ease((ph - 5) / 0.7) : 0; bal.jet = Math.max(0, bal.jet - dt * 0.9);
    if (ph < dt && Math.abs(bal.y - p.y) < 420) { snd.tone(80, 0.8, { v: 0.16, to: 150 }); snd.noise(0.5, { v: 0.07, f: 500 }); }
    if (ph >= 4 && ph - dt < 4 && !dos && Math.abs(bal.y - p.y) < 420) snd.tone(130, 0.9, { v: 0.16, to: 60 });
    if (joy.on) { const dx = joy.kx - joy.x, dy = joy.ky - joy.y, l = Math.hypot(dx, dy); if (l > 7) p.want = Math.atan2(dy / K, dx); if (l > 44) { joy.x += dx * (1 - 44 / l); joy.y += dy * (1 - 44 / l); } }
    if (p.st === 'marche') monte(p, dt); else if (p.st === 'gagne') { p.t += dt; p.ph += dt; } else avance(p, dt);
    for (const r of riv) for (const o of riv) if (o !== r && r.st === 'cours' && o.st === 'cours' && !r.pont) { const d = far(r.x, r.y, o.x, o.y); if (d < 30 && marge(r.x, r.y) > 8) { r.x += (r.x - o.x + 0.1) / (d + 1) * 46 * dt; r.y += (r.y - o.y) / (d + 1) * 46 * dt; } }
    for (const r of riv) if (r.st === 'cours' && !r.pont && r.n >= p.n && marge(r.x, r.y) > 8) { const d = far(r.x, r.y, p.x, p.y); if (d < 34) { r.x += (r.x - p.x + 0.1) / (d + 1) * 60 * dt; r.y += (r.y - p.y) / (d + 1) * 60 * dt; } }   // Pépin reste visible dans la mêlée
    for (const r of riv) { r.gr = Math.max(0, (r.gr || 0) - dt); pense(r); avance(r, dt); if (p.st === 'cours' && !g.fini) bouscule(r); ramasse(r); } if (!g.fini) ramasse(p);
    if (p.st === 'cours' && (pas += dt * (1 + p.tb * 0.4)) > 0.17) { pas = 0; if (!p.pont) snd.noise(0.03, { v: 0.018, f: 700 }); }
    if (!g.fini) {
      let k = 1; for (const r of riv) if (r.rang || r.s > p.s) k++; if (g.rang && k !== g.rang && !p.pont) { if (k < g.rang) { snd.note(9, { v: 0.07 }); if (k === 1 && !dit && g.t > tete) { tete = g.t + 8; dis('En tête !'); } } else snd.tone(300, 0.14, { type: 'triangle', v: 0.08, to: 210 }); } if (!p.pont || !g.rang) g.rang = k; k = g.rang; const reste = Math.ceil(FERME - g.t);
      if (reste <= 10) { if (reste < alerte || !alerte) { alerte = reste; snd.tone(reste < 4 ? 980 : 740, 0.08, { type: 'square', v: 0.045 }); } env.side(String(Math.max(0, reste)), true); } else env.side(RANG[k]);
      env.score(g.pts); if (reste <= 0) perdu('Trop tard !');
    }
    // Caméra : décalée vers l'avant. Les effets déjà lancés restent accrochés au monde.
    const f = 1 - Math.exp(-dt * 4.5), haut = p.st === 'marche' || p.st === 'gagne', ox = cam.x, oy = cam.y, oz = cam.z; cam.x += (p.x + (haut ? 0 : Math.cos(p.a) * 62) - cam.x) * f; cam.y += (p.y + (p.st === 'gagne' ? 360 : haut ? 40 : Math.sin(p.a) * 26) - cam.y) * (p.st === 'gagne' ? 1 - Math.exp(-dt * 3.2) : haut ? 1 - Math.exp(-dt * 8) : f); cam.z += ((haut ? p.z : 0) - cam.z) * (1 - Math.exp(-dt * 8));
    for (const q of fx.p) { q.x -= cam.x - ox; q.y -= (cam.y - oy) * K - (cam.z - oz); }
  }

  /* ---------- Rendu ---------- */
  const SOLS = ['#ffe08a', '#b4e56a', '#ffab97', '#cbb2ff', '#fff3d6', '#eab16d'], cache = new Map();
  const el = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
  const re = (c, x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const po = (c, col, ...q) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.closePath(); c.fill(); };
  const li = (c, col, w, ...q) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.stroke(); };
  const boule = (c, x, y, r, col) => { el(c, x, y, r, r, dark(col, 0.24)); c.save(); c.clip(); el(c, x - r * 0.18, y - r * 0.2, r * 0.95, r * 0.95, col); el(c, x - r * 0.36, y - r * 0.42, r * 0.26, r * 0.18, light(col, 0.55), -0.6); c.restore(); };
  const img = (k, size, f) => { let s = cache.get(k); if (!s) { s = sprite(size, f); s.size = size; cache.set(k, s); } return s; };
  const pose = (c, s, x, y, k = 1) => c.drawImage(s, x - s.size * k / 2, y - s.size * k / 2, s.size * k, s.size * k);

  // Décor : trois objets par sol, dessinés pieds au centre bas.
  const arbre = k => (c, m) => { cyl(c, m, m + 24, 4.5, 14, BO, 3.6); boule(c, m + 8, m + 1, 11, dark(k, 0.1)); boule(c, m - 7, m, 12, k); boule(c, m + 1, m - 12, 12, light(k, 0.12)); };
  const DECO = [
    [(c, m) => { li(c, dark(BO, 0.1), 5, m - 4, m + 24, m - 1, m + 6, m + 5, m - 8); for (const [a, b] of [[-19, -2], [-12, -20], [12, -26], [26, -14], [22, 4]]) po(c, b < -15 ? '#3fcf95' : MI, m + 5, m - 10, m + 5 + a * 0.5 + 3, m - 12 + b * 0.7, m + 5 + a, m - 8 + b, m + 5 + a * 0.55 - 2, m - 4 + b * 0.35); boule(c, m + 2, m - 7, 3.4, BO); boule(c, m + 8, m - 6, 3.4, BO); },
      (c, m) => { cyl(c, m, m + 24, 8, 3, WH); li(c, INK, 2.4, m, m + 22, m, m - 8); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2, b = a + TAU / 8; po(c, i % 2 ? (Math.sin(a + 0.4) > 0 ? dark(WH, 0.12) : WH) : (Math.sin(a + 0.4) > 0 ? dark(CO, 0.14) : CO), m, m - 17, m + Math.cos(a) * 21, m - 4 + Math.sin(a) * 11, m + Math.cos(b) * 21, m - 4 + Math.sin(b) * 11); } boule(c, m, m - 17, 2.4, WH); },
      (c, m) => { const s = '#ffcf5a'; box(c, m, m + 22, 34, 18, 11, s, 2); for (const x of [-14, 14]) { cyl(c, m + x, m + 24, 7, 20, s); po(c, CO, m + x - 7, m + 5, m + x, m - 9, m + x + 7, m + 5); } cyl(c, m, m + 16, 7, 26, s); po(c, CO, m - 8, m - 8, m, m - 24, m + 8, m - 8); re(c, m - 4, m + 14, 8, 12, dark(s, 0.5), 4); }],
    [arbre('#35b56a'), arbre('#ff9c5a'),
      (c, m) => { for (const x of [-8, 7]) { re(c, m + x, m + 14, 4, 9, INK, 2); } for (const [x, y, r] of [[-10, 8, 10], [8, 8, 11], [-1, 4, 12], [-3, 11, 10]]) boule(c, m + x, m + y, r, WH); el(c, m + 17, m + 3, 7, 8, INK); el(c, m + 11, m - 1, 5, 2.6, INK, -0.4); el(c, m + 19, m + 1, 2, 2.4, WH); el(c, m + 14.4, m + 1, 2, 2.4, WH); }],
    [(c, m) => { cyl(c, m, m + 24, 7, 18, WH, 5.5); dome(c, m, m + 8, 21, CO, 21); for (const [x, y, r] of [[-9, -2, 4.5], [6, -6, 3.6], [11, 4, 3], [-1, 5, 3]]) el(c, m + x, m + y, r, r * 0.85, WH); },
      (c, m) => { cyl(c, m - 7, m + 22, 5, 12, WH, 4); dome(c, m - 7, m + 11, 14, VI, 15); cyl(c, m + 11, m + 25, 4, 8, WH, 3); dome(c, m + 11, m + 18, 10, JA, 11); },
      (c, m) => { for (const [x, h, k] of [[-11, 26, JA], [10, 32, CO], [0, 42, BL]]) { li(c, WH, 3.4, m + x, m + 24, m + x, m + 24 - h); boule(c, m + x, m + 20 - h, 9, k); c.strokeStyle = WH; c.lineWidth = 2; c.beginPath(); c.arc(m + x, m + 20 - h, 4.6, 0.5, 4.6); c.stroke(); } }],
    [(c, m) => { for (const [x, y, w, h, k] of [[-10, 22, 13, 30, '#35cdf0'], [11, 23, 12, 24, '#35cdf0'], [1, 26, 17, 46, '#5adcf7']]) { po(c, dark(k, 0.24), m + x, m + y - h, m + x + w / 2, m + y - h * 0.62, m + x + w / 2, m + y - 3, m + x, m + y); po(c, k, m + x, m + y - h, m + x, m + y, m + x - w / 2, m + y - 3, m + x - w / 2, m + y - h * 0.62); po(c, light(k, 0.5), m + x, m + y - h, m + x - w / 2, m + y - h * 0.62, m + x - w * 0.1, m + y - h * 0.5); } },
      (c, m) => { cyl(c, m, m + 24, 7, 4, INK); li(c, INK, 3.4, m, m + 20, m, m - 12); boule(c, m, m - 17, 8.5, '#fff3b0'); el(c, m, m - 9, 5, 2.4, INK); },
      (c, m) => { cyl(c, m, m + 24, 17, 12, WH); dome(c, m, m + 12, 17, VI, 17); c.save(); c.translate(m + 4, m - 1); c.rotate(-0.7); re(c, -4, -20, 9, 22, dark(WH, 0.15), 3); re(c, -4, -22, 9, 5, INK, 2); c.restore(); }],
    [arbre('#ff8fa6'), arbre('#ffc928'),
      (c, m) => { box(c, m, m + 22, 38, 20, 14, WH, 2); re(c, m - 13, m + 13, 26, 9, INK, 2); for (let i = 0; i < 6; i++) { const x = m - 24 + i * 8; po(c, i % 2 ? WH : CO, x + 2, m - 12, x + 10, m - 12, x + 8, m + 3, x, m + 3); el(c, x + 4, m + 3, 4, 3.4, dark(i % 2 ? WH : CO, 0.14)); } for (const x of [-7, 0, 7]) boule(c, m + x, m + 11, 3.4, [OR, MI, JA][(x + 7) / 7]); }],
  ];

  /* Le ciel : trois nappes de nuages sous les îlots, de petits îlots lointains, des ballons. */
  const NUA = Array.from({ length: 34 }, (_, i) => ({ x: (i * 173) % 900, y: (i * 211) % 1100, k: i % 3, w: 60 + (i * 37) % 70, s: 3 + i % 4 }));
  const mod = (a, b) => ((a % b) + b) % b;
  function ciel(c, t) {
    const nuit = clamp((cam.z - 60) / 330, 0, 1), q = Math.round(nuit * 30) / 30, bg = q < 0.5 ? mix(env.pal.bg, '#4a86e8', q * 2) : mix('#4a86e8', '#1c1650', q * 2 - 1); c.fillStyle = bg; c.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    if (nuit > 0.25) { c.fillStyle = WH; for (let i = 0; i < 60; i++) { const y = mod(i * 97 + cam.z * 0.35, 760) - 20, r = 0.8 + (i % 3) * 0.7 + (Math.sin(t * 3 + i) > 0.9 ? 1 : 0); c.globalAlpha = (nuit - 0.25) * 1.3 > 1 ? 1 : (nuit - 0.25) * 1.3; c.beginPath(); c.arc(mod(i * 149, 420) - 10, y, r, 0, TAU); c.fill(); } c.globalAlpha = 1; }
    const cols = [mix(bg, '#4fc3cf', 0.42), light(bg, 0.34), light(bg, 0.66)];
    for (let k = 0; k < 3; k++) {
      const par = [0.2, 0.36, 0.55][k];
      if (k === 1) for (let i = 0; i < 5; i++) { const x = mod(i * 217 - cam.x * 0.3 + 100, 560) - 80, y = mod(i * 263 - cam.y * K * 0.3 + cam.z * 0.4, 1000) - 100, co = mix(SOLS[i], bg, 0.45); el(c, x, y + 9, 24, 13, mix(BO, bg, 0.6)); el(c, x, y, 30, 15, dark(co, 0.12)); el(c, x, y - 4, 30, 15, co); el(c, x - 6, y - 14, 7, 8, mix(MI, bg, 0.45)); el(c, x + 7, y - 11, 5, 6, mix(MI, bg, 0.4)); }
      c.fillStyle = cols[k]; c.beginPath();
      for (const n of NUA) if (n.k === k) { const x = mod(n.x - cam.x * par + t * n.s, 760) - 180, y = mod(n.y - cam.y * K * par + cam.z * par, 1100) - 150, w = n.w * (k === 0 ? 1.7 : 1); if (y < view.y0 - 80 || y > view.y1 + 80) continue; for (const [a, b, r] of [[-0.75, 0.05, 0.34], [-0.3, -0.12, 0.46], [0.25, -0.05, 0.4], [0.75, 0.08, 0.28]]) { c.moveTo(x + a * w + r * w, y + b * w); c.ellipse(x + a * w, y + b * w, r * w, r * w * 0.62, 0, 0, TAU); } c.roundRect(x - w, y, w * 2, w * 0.27, w * 0.13); }
      c.fill('nonzero');
    }
  }

  const chemin = i => { if (i.path) return i.path; const q = new Path2D(); i.pts.forEach((a, k) => k ? q.lineTo(a[0], a[1]) : q.moveTo(a[0], a[1])); if (i.pts.length === 1) q.lineTo(i.pts[0][0] + 0.1, i.pts[0][1]); return i.path = q; };
  function iles(c, x0, y0, x1, y1) {
    const vus = P.isles.filter(i => i.x1 > x0 && i.x0 < x1 && !i.bis && i.y1 * K + 80 > y0 && i.y0 * K < y1); c.lineCap = c.lineJoin = 'round';
    const passe = (dy, f, col) => { c.save(); c.translate(0, dy); c.scale(1, K); for (const i of vus) { c.strokeStyle = col(SOLS[i.th]); c.lineWidth = Math.max(4, f(i.r) * 2); c.stroke(chemin(i)); } c.restore(); };
    const roc = s => mix(dark(s, 0.3), '#8a5a6a', 0.45);
    passe(54, r => r * 0.34, s => dark(roc(s), 0.26)); passe(40, r => r * 0.62, s => dark(roc(s), 0.14)); passe(25, r => r * 0.86, roc);
    passe(16, r => r, s => dark(s, 0.27)); passe(8, r => r, s => dark(s, 0.27)); passe(0, r => r, s => light(s, 0.5)); passe(1.5, r => r - 4.5, s => s);
    for (const I of biscuits) {                                         // biscuits : ils se fendent sous le premier pied, puis tombent
      const [x, Y0] = I.pts[0], T = I.t > CASSE ? I.t - CASSE : 0, k = I.t > 4 ? back((I.t - 4) / 0.6) : 1; if (T && I.t < 4) {   // la place vide reste marquée, et se remplit juste avant le retour
        const Y = Y0 * K, u = clamp(I.t - 3, 0, 1); el(c, x, Y, I.r * u, I.r * u * K, 'rgba(255,243,214,.5)'); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + x; el(c, x + Math.cos(a) * I.r * 0.92, Y + Math.sin(a) * I.r * 0.92 * K, 5.4 - i % 3, 4 - i % 3 * 0.7, SOLS[5]); }
      } if (T > 0.8 && I.t < 4) continue; const fall = I.t < 4 ? T * T * 520 : 0, q = I.t < 4 ? k * (1 - T * 0.7) : k, y = Y0 * K + fall; if (x + 70 < x0 || x - 70 > x1 || y + 70 < y0 || y - 60 > y1 || q <= 0) continue;
      c.save(); c.translate(x + (I.t && !I.bas ? Math.sin(I.t * 70) * I.t * 1.8 : 0), y); c.scale(q, q); const r = I.r, s = SOLS[5]; c.fillStyle = dark(s, 0.34); for (const h of [13, 6]) { c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; c.moveTo(Math.cos(a) * r * 0.9 + 9, Math.sin(a) * r * 0.9 * K + h); c.arc(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9 * K + h, 8.6, 0, TAU); } c.ellipse(0, h, r * 0.95, r * 0.95 * K, 0, 0, TAU); c.fill('nonzero'); }
      c.fillStyle = s; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; c.moveTo(Math.cos(a) * r * 0.9 + 9, Math.sin(a) * r * 0.9 * K); c.arc(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9 * K, 8.6, 0, TAU); } c.ellipse(0, 0, r * 0.95, r * 0.95 * K, 0, 0, TAU); c.fill('nonzero'); el(c, -3, -2, r * 0.86, r * 0.84 * K, light(s, 0.2));
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + x, d = Math.sqrt((i + 0.5) / 9) * r * 0.76, X = Math.cos(a) * d, Y = Math.sin(a) * d * K; el(c, X, Y + 1.5, 5, 3.6, dark('#8a4b2a', 0.35)); el(c, X, Y, 5, 3.6, '#8a4b2a'); }
      if (I.t && I.t < 4) { const n = Math.min(4, 1 + Math.floor(I.t * 3)); for (let i = 0; i < n; i++) { const a = i * 1.7 + x; li(c, dark(s, 0.55), 3, 0, 0, Math.cos(a) * r * 0.3 + 5, Math.sin(a) * r * 0.3 * K - 3, Math.cos(a) * r * 0.6 - 4, Math.sin(a) * r * 0.6 * K + 3, Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92 * K); } } c.restore();
    }
    // marques peintes : chevrons de la route, touffes
    c.save(); c.scale(1, K); c.lineWidth = 7; for (const [x, y, a] of P.fleches) { if (x < x0 - 40 || x > x1 + 40 || y * K < y0 - 40 || y * K > y1 + 40) continue; c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = 'rgba(18,50,74,.13)'; c.beginPath(); c.moveTo(-9, -14); c.lineTo(6, 0); c.lineTo(-9, 14); c.stroke(); c.restore(); } c.restore();
  }

  // Planches posées : un tracé par couleur, tranche puis dessus.
  function ponts(c, y0, y1) {
    for (const r of [bois, ...tous]) {
      const l = g.planches.filter(q => q.r === r && (q.y * K - (q.z || 0)) > y0 - 60 && (q.y * K - (q.z || 0)) < y1 + 60); if (!l.length) continue;
      for (let e = 0; e < 3; e++) {
        c.fillStyle = [dark(r.col, 0.42), light(r.col, 0.24), dark(r.col, 0.1)][e]; c.beginPath();
        l.forEach((q, i) => { if (e === 2 && (i * 7) % 3) return; const u = Math.min(1, q.t / 0.16), h = (1 - ease(u)) * 34 + (q.z || 0) - q.f * 3 + (e ? 4.5 : 0), w = (21 + Math.sin(u * Math.PI) * 4) - (e === 2 ? 3 : 0), d = e === 2 ? 0.8 : 5.1, X = q.x, Y = q.y * K - h, ax = q.c * d, ay = q.s * d * K, bx = -q.s * w, by = q.c * w * K; const k = e ? 0 : 4.5; c.moveTo(X + ax + bx, Y + ay + by - k); c.lineTo(X + ax - bx, Y + ay - by - k); if (!e) { c.lineTo(X + ax - bx, Y + ay - by); } c.lineTo(X - ax - bx, Y - ay - by); c.lineTo(X - ax + bx, Y - ay + by); c.closePath(); if (!e) { c.moveTo(X + ax + bx, Y + ay + by - 5); c.lineTo(X + ax - bx, Y + ay - by - 5); c.lineTo(X + ax - bx, Y + ay - by); c.lineTo(X + ax + bx, Y + ay + by); c.closePath(); } });
        c.fill('nonzero');
      }
    }
  }

  function pile(c, r, y, voile) {                                             // tour de planches, en équilibre sur la tête
    if (!r.n) return y; const n = r.n, h = n < 14 ? 3.6 : (50 + (n - 14) * 1.3) / n, sn = Math.abs(Math.sin(r.a)), cs = Math.abs(Math.cos(r.a)), w = 14 + 18 * sn, d = (28 * cs + 10 * sn) * K, col = r.col; let X = 0;
    if (voile) { c.globalAlpha *= 0.4; c.fillStyle = col; c.beginPath(); c.roundRect(-w / 2, y - n * h - d / 2, w, n * h + d, 3); c.fill(); return y - n * h; }   // devant Pépin : une seule couche, sinon les planches superposées redeviennent opaques
    for (let i = 0; i < n; i++) { const u = i / 26; X = r.lean * u * u * 11 + Math.sin(r.ph * 9 - u * 2.4) * u * 2.6 + ((i * 37) % 5 - 2) * 0.8; const top = i === n - 1 ? (r === p ? g.gonfle : 0) : 0; c.fillStyle = i % 2 ? dark(col, 0.34) : dark(col, 0.2); c.fillRect(X - w / 2, y - (i + 1) * h - d / 2, w, d + h); if (i === n - 1 || i % 4 === 3) { c.fillStyle = light(col, top ? 0.6 : 0.26); c.beginPath(); c.roundRect(X - w / 2 - top * 3, y - (i + 1) * h - d / 2 - top * 3, w + top * 6, d, 2); c.fill(); if (i < n - 1) { c.fillStyle = i % 2 ? dark(col, 0.34) : dark(col, 0.2); } } }
    return y - n * h;
  }
  // Pépin de trois quarts haut : la visière regarde où il va, les jambes tricotent.
  function pep(c, r, t, mood) {
    const cx = Math.cos(r.a), cy = Math.sin(r.a), f = r.ph * 19, run = r.st === 'cours' || r.st === 'marche', q = r.air > 0 ? 2.2 : 1, col = r.col;
    for (const s of [-1, 1]) { const l = run ? Math.sin(f * q + (s > 0 ? Math.PI : 0)) : 0, hx = -cy * 5 * s, hy = cx * 3 * s; li(c, dark(col, 0.24), 6.5, hx, 12 + hy, hx + cx * l * 5, 16 + hy, hx + cx * l * 9, 20 + hy + cy * l * 5 - Math.max(0, Math.cos(f * q + (s > 0 ? Math.PI : 0))) * (run ? 5 : 0)); }
    if (cy > -0.2) re(c, -11 - cx * 7, -1, 22, 15, dark(col, 0.36), 5);
    re(c, -10, -2, 20, 17, col, 8); if (cy > 0.3) re(c, -5 + cx * 4, 5, 10, 5, light(col, 0.55), 2.5); if (cy <= -0.2) { re(c, -8 - cx * 5, 0, 16, 12, dark(col, 0.36), 4); re(c, -5 - cx * 5, 2, 4, 8, light(col, 0.4), 2); }
    el(c, 0, -9, 14, 14, '#d5dcf2'); el(c, -1.2, -10, 12.8, 12.8, WH); c.save(); c.beginPath(); c.arc(0, -9, 13, 0, TAU); c.clip(); const vx = cx * 8, vy = -8.4 + (cy < 0 ? cy * 17 : cy * 1.5); el(c, vx, vy, 10.6, 10.2, '#1b1035');
    if (mood === 'ko') { for (const s of [-4.5, 4.5]) { li(c, WH, 2, vx + s - 2, vy - 2, vx + s + 2, vy + 2); li(c, WH, 2, vx + s + 2, vy - 2, vx + s - 2, vy + 2); } } else for (const s of [-4.4, 4.4]) { const ex = vx + s * (1 - Math.abs(cx) * 0.25) + cx * 1.5; if (mood === 'peur') { el(c, ex, vy - 0.5, 3.6, 3.8, WH); el(c, ex, vy, 1.2, 1.3, INK); } else if (mood === 'joie') { c.strokeStyle = WH; c.lineWidth = 2.2; c.beginPath(); c.arc(ex, vy + 1, 2.6, Math.PI, TAU); c.stroke(); } else el(c, ex, vy - 0.5, 2, 3.1, WH); }
    c.restore(); const ha = r.n || r.st === 'ballon' || mood === 'joie' ? 1 : 0; for (const s of [-1, 1]) { const w = Math.sin(t * 24 + s) * (mood === 'peur' ? 4 : 0), l = ha ? 0 : Math.sin(f + (s > 0 ? 0 : Math.PI)) * 5; li(c, col, 6, s * 9, 3, s * 16, ha ? -4 : 5, s * 15 + cx * l, (ha ? -15 : 8) + w); el(c, s * 15 + cx * l, (ha ? -16 : 8) + w, 4, 4, WH); }
  }
  function robot(c, r, t) {                                            // Boulon : une boîte sur une roue
    const cx = Math.cos(r.a), cy = Math.sin(r.a), a = r.ph * 12; el(c, 0, 13, 5 + Math.abs(cx) * 5, 10, '#1b1035'); el(c, 0, 13, 2 + Math.abs(cx) * 2.6, 4.5, '#b9c6e8'); for (let i = 0; i < 3; i++) el(c, Math.cos(a + i * 2.1) * Math.abs(cx) * 7, 13 + Math.sin(a + i * 2.1) * 7, 1.4, 1.4, WH);
    li(c, '#8ea0cf', 4, -9, 4, 0, 12, 9, 4); re(c, -13, -21, 26, 26, dark(r.col, 0.28), 6); re(c, -13, -24, 26, 23, r.col, 6); re(c, -10, -23, 14, 4, light(r.col, 0.4), 2);
    if (cy > -0.55) { const x = cx * 5; re(c, x - 9, -17, 18, 10, '#1b1035', 4); if (r.st === 'ko') { li(c, WH, 2, x - 5, -14, x - 1, -10); li(c, WH, 2, x - 1, -14, x - 5, -10); } else { re(c, x - 5.5, -15 + (r.gr ? 2 : 0), 4, 6 - (r.gr ? 3 : 0), '#7dfce0', 1); re(c, x + 1.5, -15 + (r.gr ? 2 : 0), 4, 6 - (r.gr ? 3 : 0), '#7dfce0', 1); } } else { for (let i = 0; i < 3; i++) re(c, -7, -17 + i * 4, 14, 2, dark(r.col, 0.4), 1); }
    for (const s of [-1, 1]) { li(c, '#8ea0cf', 4, s * 13, -8, s * 18, r.n ? -14 : -6, s * 16, r.n ? -22 : 0); el(c, s * 16, r.n ? -23 : 1, 3.6, 3.6, '#5d6fa3'); }
  }
  function gelule(c, r) {                                              // Gélule : une goutte à un œil qui rebondit
    const b = Math.abs(Math.sin(r.ph * 8)), k = 1 - b * 0.16, cx = Math.cos(r.a), cy = Math.sin(r.a); c.save(); c.translate(0, 18 - b * 9); c.scale(1.12 - (1 - k) * 0.9 + (b < 0.25 ? 0.12 : 0), 1 / k * (b < 0.25 ? 0.84 : 0.96)); el(c, 0, -15, 16, 17, dark(r.col, 0.26)); re(c, -16, -14, 32, 14, dark(r.col, 0.26), 9); el(c, -1.5, -17, 14, 15, r.col); el(c, -7, -25, 4, 3, light(r.col, 0.5), -0.6);
    if (cy > -0.6) { el(c, cx * 7, -17 + cy * 2, 7.6, 7.6, WH); if (r.st === 'ko') { li(c, INK, 2.2, cx * 7 - 3, -20, cx * 7 + 3, -14); li(c, INK, 2.2, cx * 7 + 3, -20, cx * 7 - 3, -14); } else el(c, cx * 9.5, -16.5 + cy * 3, 3.6, 3.9, INK); el(c, cx * 7, -6.5, 4, 1.8, dark(r.col, 0.5)); } c.restore();
  }
  function perso(c, r, t, voile) {
    const X = r.x, Y = r.y * K, chute = r.st === 'chute' || (r.st === 'ballon' && r.t < 0.2); if (r.z >= 0 && r.st !== 'ballon' && !(r.air > 0) && r.st !== 'chute') { const e = 1 - Math.min(0.6, (r.st === 'marche' || r.st === 'gagne' ? 0 : r.z) / 150); shadow(c, X, Y - (r.st === 'marche' || r.st === 'gagne' ? r.z : 0), 13 * e); }
    c.save(); c.translate(X, Y - r.z - 16); const k = chute ? clamp(1 + r.z / 420, 0.25, 1) * 1.12 : 1.12; c.scale(k, k); if (r.st === 'chute') c.rotate(r.t * 5 * (r === p ? 1 : -1)); if (r.st === 'ko') c.rotate(ease(Math.min(1, r.t * 4)) * -1.45 * (r.t > 1 ? 1 - (r.t - 1) * 4 : 1));
    const bob = r.st === 'cours' || r.st === 'marche' ? -Math.abs(Math.sin(r.ph * 19)) * 2.4 : r.st === 'gagne' || r.st === 'fini' ? -Math.abs(Math.sin(t * 6 + r.ph)) * 7 : 0; c.translate(0, bob); let tete = -25;
    if (r === p) pep(c, r, t, r.st === 'chute' ? (g.ballon ? 'peur' : 'ko') : r.air > 0 || (r.pont && r.n < 3) ? 'peur' : r.st === 'gagne' || r.tb > 0.75 || r.st === 'saut' ? 'joie' : 'ok');
    else if (r.id === 'boulon') { robot(c, r, t); tete = -26; } else if (r.id === 'gélule') { gelule(c, r); tete = -22 - Math.abs(Math.sin(r.ph * 8)) * 7; }
    else { c.save(); c.translate(0, -2); c.scale(0.44, 0.44); const f = r.ph * 15; octave(c, { mood: r.st === 'fini' ? (r.rang === 1 ? 'content' : 'grogne') : r.st === 'ko' ? 'effort' : r.gr ? 'effort' : 'grogne', t: r.ph, col: r.col, look: Math.cos(r.a), arms: i => { const s = i < 3 ? -1 : 1, q = i % 3; return [s * (18 + q * 13) + Math.sin(f + i * 1.9) * 9, 46 - q * 5 - Math.max(0, Math.cos(f + i * 1.9)) * 11]; } }); c.restore(); tete = -24; }
    const haut = pile(c, r, tete, voile); if (r.st === 'ko') for (let i = 0; i < 3; i++) { const a = t * 7 + i * 2.1; el(c, Math.cos(a) * 17, -34 + Math.sin(a) * 5, 3, 3, JA); }
    const nb = r.st === 'ballon' ? 1 : r === p && r.st !== 'chute' ? g.ballon : 0;
    for (let i = 0; i < nb; i++) { const gros = r.st === 'ballon', q = gros ? 27 : 8.5, bx = gros ? 0 : -21 - i * 11 - r.lean * 5 + Math.sin(t * 3 + i) * 2, by = gros ? -86 : -46 + i * 13 + Math.cos(t * 2.3 + i) * 2, col = i ? JA : CO; li(c, WH, 1.6, gros ? 0 : -14, gros ? -22 : -14, bx + 3, (by - 14) / 2 + 2, bx, by + q); boule(c, bx, by, q, col); po(c, dark(col, 0.2), bx, by + q - 2, bx - 3.4, by + q + 3.6, bx + 3.4, by + q + 3.6); }
    c.restore(); return haut;
  }

  function dessBaleine(c, t) {
    const { h, ph } = bal, dort = ph > 4 && ph < 5.7, x = bal.x + (dort && h > 0.9 ? Math.sin(t * 60) * 2 : 0), Y = bal.y * K; if (Math.abs(Y - cam.y * K) > 700) return; const e = clamp(h, 0, 1.12), bob = Math.sin(t * 2) * 2.5, prof = (1 - e) * 60;
    if (ph > 7.2 && bal.vient) { for (let i = 0; i < 5; i++) { const u = (t * 1.6 + i / 5) % 1; c.strokeStyle = WH; c.globalAlpha = 1 - u; c.lineWidth = 4; c.beginPath(); c.ellipse(x + Math.sin(i * 2.4) * 22, Y + Math.cos(i * 1.9) * 40, 8 + u * 20, (8 + u * 20) * K, 0, 0, TAU); c.stroke(); } c.globalAlpha = 1; }
    c.save(); c.translate(x, Y + prof + bob); const s = 0.8 + 0.2 * Math.min(1, e); c.scale(s, s); c.globalAlpha = e < 0.05 ? 0.22 : clamp(0.22 + e, 0, 1); const q = Math.sin(t * 2.6) * 7, D = dark(BA, 0.24);
    for (const d of [-1, 1]) { po(c, D, d * 4, 62, d * 14, 84 + q * 0.4, d * 44, 92 + q, d * 34, 104 + q, d * 8, 98 + q * 0.6); c.fillStyle = D; c.beginPath(); c.ellipse(d * 58, 6 + q * 0.6, 26, 11, d * 0.5, 0, TAU); c.fill(); }
    c.fillStyle = D; c.beginPath(); c.moveTo(0, 88); c.bezierCurveTo(-34, 74, -56, 30, -52, -18); c.bezierCurveTo(-48, -66, 48, -66, 52, -18); c.bezierCurveTo(56, 30, 34, 74, 0, 88); c.fill();
    c.fillStyle = BA; c.beginPath(); c.moveTo(0, 74); c.bezierCurveTo(-32, 60, -54, 18, -50, -28); c.bezierCurveTo(-46, -74, 46, -74, 50, -28); c.bezierCurveTo(54, 18, 32, 60, 0, 74); c.fill();
    c.fillStyle = light(BA, 0.22); c.beginPath(); c.moveTo(-6, 58); c.bezierCurveTo(-30, 40, -44, 10, -40, -30); c.bezierCurveTo(-34, -62, 24, -66, 32, -40); c.bezierCurveTo(24, -8, 8, 30, -6, 58); c.fill();
    for (const [a, b, r] of [[-20, 6, 5], [-12, 22, 3.6], [14, 10, 4.4], [22, -8, 3]]) el(c, a, b, r, r * K, light(BA, 0.5)); for (const d of [-1, 1]) { if (dort) li(c, '#1b1035', 3.4, d * 37, -33, d * 43, -30, d * 49, -34); else { el(c, d * 43, -34, 7, 8, WH); el(c, d * 44, -34 + Math.sin(t) * 1.4, 3.6, 4.2, '#1b1035'); } el(c, d * 34, -20, 6, 3.4, '#ff9fc0'); }
    el(c, 0, -24, 13, 9, D); el(c, 0, -23, 8, 5, '#1b1035'); c.restore();
  }

  function souffle(c, t) {                                             // le jet passe devant les îlots : c'est lui qui porte Pépin
    if (bal.h < 0.8) return; const j = ease(bal.jet), x = bal.x, Y = bal.y * K - 26, hh = 26 + j * 190 + Math.sin(t * 9) * 5; c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const d = i - 2; c.lineWidth = 5 + j * 9 - Math.abs(d); c.beginPath(); c.moveTo(x + d * 1.5, Y); c.quadraticCurveTo(x + d * 4, Y - hh * 1.2, x + d * (9 + j * 15), Y - hh * (0.75 - Math.abs(d) * 0.12)); c.stroke(); }
    if (j > 0.1) for (let i = 0; i < 9; i++) { const u = (t * 1.9 + i / 9) % 1, s = i % 2 ? 1 : -1; el(c, x + s * (8 + u * (22 + i * 5)), Y - hh * (0.95 - u * u * 0.8), 6.5 * j * (1 - u * 0.6), 6.5 * j * (1 - u * 0.6), i % 3 ? WH : '#bdeef5'); }
  }

  const PAL = [                                                        // ce qui attend à chaque palier, de plus en plus haut
    c => { c.save(); c.translate(-42, -24); c.scale(0.95, 0.95); pose(c, img('mouton', 80, DECO[1][2]), 0, 0); c.restore(); },
    (c, t) => { for (const s of [-1, 1]) { const y = Math.sin(t * 3 + s) * 3; po(c, WH, s * 52, -28 + y, s * 74, -44 + y - Math.sin(t * 9) * 8, s * 66, -26 + y); el(c, s * 50, -26 + y, 12, 8, WH); el(c, s * 40, -34 + y, 6, 6, WH); po(c, OR, s * 35, -35 + y, s * 26, -32 + y, s * 35, -30 + y); el(c, s * 39, -35 + y, 1.5, 1.8, INK); } },
    (c, t) => { const y = Math.sin(t * 1.4) * 4; for (const s of [-1, 1]) li(c, WH, 2, 58 + s * 8, -22 + y, 58 + s * 17, -46 + y); boule(c, 58, -62 + y, 24, JA); re(c, 48, -24 + y, 20, 12, BO, 3); el(c, 58, -29 + y, 6, 6, WH); el(c, 59, -29 + y, 4, 4, '#1b1035'); },
    (c, t) => { c.save(); c.translate(-62, -40 + Math.sin(t * 1.2) * 4); c.rotate(Math.sin(t * 0.8) * 0.2 - 0.3); for (const s of [-1, 1]) { re(c, s > 0 ? 12 : -40, -8, 28, 16, BL, 2); li(c, light(BL, 0.5), 1.6, s * 26, -8, s * 26, 8); } re(c, -11, -12, 22, 24, dark(WH, 0.12), 4); re(c, -11, -12, 22, 12, WH, 4); el(c, 0, 16, 9, 5, JA); c.restore(); },
  ];
  function lignes(c) {                                                 // damiers du départ et de l'arrivée
    for (const [x, Y, n] of [[P.xF, P.yF, 14], [0, 14, 10]]) for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { c.fillStyle = (i + j) % 2 ? INK : WH; c.fillRect(x + (i - n / 2) * 12, Y * K - 8 + j * 8, 12, 8); }
  }
  function arche(c, x, y, l, s, col) { for (const d of [-1, 1]) { cyl(c, x + d * l, y, 8, 74, col); boule(c, x + d * l, y - 80, 10, JA); } re(c, x - l - 4, y - 78, l * 2 + 8, 27, dark(col, 0.3), 7); re(c, x - l - 4, y - 82, l * 2 + 8, 26, col, 7); label(c, s, x, y - 68, 15, WH, null); }
  function paliers(c, t) {                                              // vus dès l'arrivée : on sait pourquoi garder ses planches
    if (p.st !== 'marche' && p.st !== 'gagne') return;
    for (let i = 5; i >= 1; i--) { const n = i * 10, y = (P.yF - 76 - n * 11) * K - n * 8.6; if (Math.abs(y - (cam.y * K - cam.z)) > 640) continue; c.save(); c.translate(P.xF, y); const ok = p.k >= n;
      if (i === 5) { el(c, 0, 6, 128, 66, '#b9a9d9'); el(c, 0, -2, 128, 64, '#f4edd2'); for (const [a, b, r] of [[-70, -14, 17], [64, -30, 12], [84, 12, 15], [-44, 30, 11], [-98, 12, 8]]) { el(c, a, b, r, r * 0.55, '#d8cba6'); el(c, a + 1, b + 2, r * 0.86, r * 0.42, '#e6dcbc'); } li(c, INK, 3, -54, -10, -54, -56); po(c, CO, -54, -56, -24, -48, -54, -38); pose(c, img('mouton', 80, DECO[1][2]), 58, -30 - Math.abs(Math.sin(t * 2)) * 12); c.fillStyle = 'rgba(190,230,255,.45)'; c.beginPath(); c.arc(74, -28 - Math.abs(Math.sin(t * 2)) * 12, 14, 0, TAU); c.fill(); }
      else { cyl(c, 0, 5, 50, 11, ok ? JA : WH); el(c, 0, -6, 40, 27, ok ? light(JA, 0.5) : '#d9f4f7'); el(c, 0, -5, 36, 24, ok ? light(JA, 0.25) : WH); for (const [a, r] of [[-38, 15], [-14, 19], [14, 17], [38, 13]]) el(c, a, 18, r, r * 0.6, mix(env.pal.bg, WH, 0.72)); PAL[i - 1](c, t); }
      if (y + 486 - cam.y * K + cam.z > view.y0 + 190) label(c, '×' + nf2(fois(n)), i === 5 ? 0 : i === 3 ? -72 : 78, i === 5 ? -92 : -22, i === 5 ? 34 : 20, ok ? '#fff0a8' : WH); c.restore(); }
  }

  // Portée : des points montrent jusqu'où la pile peut mener, avec un cercle là où elle touche terre.
  function portee(c) {
    if (p.st !== 'cours' || g.fini || p.n < 3) return; const cx = Math.cos(p.a), cy = Math.sin(p.a); let bord = -1, but = -1, n = 0, ev = false;
    for (let d = 0; d < 560; d += 8) { const x = p.x + cx * d, y = p.y + cy * d, m = marge(x, y); if (m < 0) { if (bord < 0) { bord = d; if (d > 95) return; } if (surBaleine(x, y)) { if (far(x, y, bal.x, bal.y - 34) < 20) { but = d; ev = true; break; } } else if (!planche(x, y)) n += 8 / PAS; if (n > p.n) { but = -d; break; } } else if (bord >= 0) { but = d; break; } }
    if (bord < 0 || (but < 0 && bord > 40)) return; const fin = but > 0 ? but : but < 0 ? -but : 560; c.fillStyle = WH; for (let d = Math.max(bord + 8, 34); d < fin - 6; d += 17) { c.beginPath(); c.ellipse(p.x + cx * d, (p.y + cy * d) * K, 3.4, 2.5, 0, 0, TAU); c.fill(); }
    const x = p.x + cx * (fin + (but > 0 && !ev ? 12 : 0)), y = (p.y + cy * (fin + (but > 0 && !ev ? 12 : 0))) * K; if (but > 0) { c.strokeStyle = WH; c.lineWidth = 4; c.beginPath(); c.ellipse(x, y, 15, 10, 0, 0, TAU); c.stroke(); } else if (but < 0) { li(c, '#ff4c63', 5, x - 7, y - 5, x + 7, y + 5); li(c, '#ff4c63', 5, x + 7, y - 5, x - 7, y + 5); }
  }

  function draw(c, t) {
    ciel(c, t); const x0 = view.x0 + cam.x - W / 2 - 10, x1 = view.x1 + cam.x - W / 2 + 10, dy = 486 - cam.y * K + cam.z, y0 = view.y0 - dy, y1 = view.y1 - dy;
    c.save(); c.translate(W / 2 - cam.x, dy); dessBaleine(c, t); iles(c, x0, y0, x1, y1); lignes(c); paliers(c, t); if (bal.vient) souffle(c, t);
    for (const q of pads) { const Y = q.y * K, s = q.t < 0.5 ? back(clamp(q.t / 0.3, 0, 1)) : 1, h = 5 + (q.t < 0.14 ? 16 * (1 - q.t / 0.14) : 0); if (Y < y0 - 40 || Y > y1 + 40) continue; shadow(c, q.x, Y, 21); cyl(c, q.x, Y, 21, 5, INK); cyl(c, q.x, Y - 5, 15, h, WH, 15); cyl(c, q.x, Y - 3 - h * s, 20, 4, CO); const b = Math.sin(t * 7) * 1.5; po(c, WH, q.x, Y - 19 - h + b, q.x + 9, Y - 9 - h + b, q.x + 4, Y - 9 - h + b, q.x + 4, Y - 3 - h + b, q.x - 4, Y - 3 - h + b, q.x - 4, Y - 9 - h + b, q.x - 9, Y - 9 - h + b); }
    ponts(c, y0, y1); portee(c); if (p.st === 'cours') { c.strokeStyle = WH; c.lineWidth = 3; c.beginPath(); c.ellipse(p.x, p.y * K, 19, 13, 0, 0, TAU); c.stroke(); }
    const lot = img('lot', 34, (k, m) => { k.save(); k.translate(m, m); k.rotate(-0.24); re(k, -12, -2.5, 25, 10, 'rgba(18,50,74,.2)', 2); re(k, -12, -5, 24, 10, dark(BO, 0.32), 2); re(k, -12, -7, 24, 8.5, light(BO, 0.22), 2); re(k, -8, -4.4, 13, 1.6, BO, 1); el(k, -9.4, -2.6, 1.1, 1.1, dark(BO, 0.4)); el(k, 9.4, -2.6, 1.1, 1.1, dark(BO, 0.4)); k.restore(); });
    const cai = img('caisse', 64, (k, m) => { shadow(k, m, m + 13, 19); for (let i = 0; i < 4; i++) { box(k, m - 1 + (i % 2) * 2, m + 14 - i * 6, 34, 24, 5.4, i % 2 ? '#e09a55' : BO, 2); } re(k, m - 4, m - 18, 8, 36, JA, 1); re(k, m - 4, m - 1, 8, 19, dark(JA, 0.2), 1); });
    for (const o of items) { const Y = o.y * K; if (o.t > 0.3 || o.I?.bas || Y < y0 - 40 || Y > y1 + 40 || o.x < x0 - 20 || o.x > x1 + 20) continue; if (!o.k) { const b = Math.sin(t * 2.2) * 4, Z = Y - 44 + b; shadow(c, o.x, Y, 9); li(c, WH, 2, o.x, Y - 6, o.x + 3, Y - 16, o.x, Z + 18); boule(c, o.x, Z, 17, CO); po(c, dark(CO, 0.2), o.x, Z + 15, o.x - 5, Z + 23, o.x + 5, Z + 23); } else if (o.k > 1) pose(c, cai, o.x, Y - 5 - Math.abs(Math.sin(t * 3)) * 5); else pose(c, lot, o.x, Y - Math.max(0, Math.sin(t * 3.4 + o.ph * 0.55)) * 3.5, o.t > 0 ? 1 - o.t / 0.3 : 1); }
    const l = []; for (const d of P.deco) { const Y = d.y * K; if (Y > y0 - 30 && Y < y1 + 70 && d.x > x0 - 40 && d.x < x1 + 40) l.push([d.y, 0, d]); } for (const r of tous) l.push([r.y + (r.st === 'marche' || r.st === 'gagne' ? 900 : 0), 1, r]);
    if (Math.abs((P.yF - p.y) * K) < 700) l.push([P.yF + 6, 2, P.yF, p.st === 'cours' || !p.rang ? 'Arrivée' : '', CO]); l.sort((a, b) => a[0] - b[0]); let haut = 0;
    for (const [, k, d, s, col] of l) {
      if (k === 2) { arche(c, P.xF, d * K, 86, s, col); continue; } if (k === 1) { if (d.x > x0 - 60 && d.x < x1 + 60 && Math.abs(d.y * K - d.z - (cam.y * K - cam.z)) < 760) { const voile = d !== p && p.st === 'cours' && d.y > p.y - 4 && d.y - p.y < 110 && Math.abs(d.x - p.x) < 30; if (voile) c.globalAlpha = 0.45; const e = perso(c, d, t, voile); c.globalAlpha = 1; if (d === p) haut = e; } continue; }
      const Y = d.y * K;
      if (d.k === 'fan') { c.save(); c.translate(d.x, Y - 12 - Math.abs(Math.sin(t * 5 + d.ph)) * 6); c.scale(0.6, 0.6); pepin(c, { mood: 'joie', flap: 0.5 + Math.sin(t * 9 + d.ph) * 0.5, suit: d.col, t }); c.restore(); }
      else if (d.k === 'fanion') { li(c, INK, 3.4, d.x, Y, d.x, Y - 52); const w = Math.sin(t * 5 + d.ph) * 4; c.fillStyle = CO; c.beginPath(); c.moveTo(d.x, Y - 52); c.quadraticCurveTo(d.x + 14, Y - 56 + w, d.x + 30, Y - 44 + w); c.quadraticCurveTo(d.x + 14, Y - 40 + w * 0.4, d.x, Y - 34); c.fill(); }
      else { const th = d.th, s = img('d' + th + d.k, 80, (k, m) => { shadow(k, m, m + 24, 15); DECO[th][d.k](k, m); }), near = clamp(1 - far(d.x, d.y, p.x, p.y) / 90, 0, 1); c.save(); if (p.st === 'cours' && d.y > p.y && d.y - p.y < 62 && Math.abs(d.x - p.x) < 30) c.globalAlpha = 0.45; c.translate(d.x, Y); c.rotate(Math.sin(t * 1.6 + d.ph) * 0.03 + near * Math.sin(t * 15) * 0.09); const jump = th === 1 && d.k === 2 ? near * Math.abs(Math.sin(t * 9)) * 14 : 0; pose(c, s, 0, -24 - jump); c.restore(); }
    }
    for (const v of vols) { if (v.t < 0) continue; if (v.s) label(c, v.s, clamp(v.x, cam.x - W / 2 + 64, cam.x + W / 2 - 64), v.y * K - 40 - v.t * 26, 15, '#fff0a8'); else { const u = v.t / 0.24, X = lerp(v.x, p.x, u), Y = lerp(v.y * K, p.y * K - 46 + haut, u) - Math.sin(u * Math.PI) * 22; c.save(); c.translate(X, Y); c.rotate(u * 7); re(c, -10, -3, 20, 6, light(OR, 0.3), 2); c.restore(); } }
    c.restore();
    if (joy.on && !g.fini) { c.globalAlpha = 0.28; el(c, joy.x, joy.y, 40, 40, INK); c.globalAlpha = 0.6; el(c, joy.kx, joy.ky, 19, 19, WH); c.globalAlpha = 1; }
    if (!g.fini && g.t > 0.4) barre(c);
    if (p.st === 'cours' || p.st === 'saut' || p.st === 'marche') { const Y = Math.max(150, sy(p.y, p.z) - 22 + haut); if (p.n) label(c, String(p.n), sx(p.x) + 30, Y, 17 + (g.gonfle || 0) * 5 + (g.chaud || 0) * 3, p.n < 4 && p.pont ? '#ff9aa8' : WH); }
    if (p.k && p.k < 50) label(c, '×' + nf2(g.mult), W / 2, sy(p.y, p.z) + 34, 26 + g.gonfle * 8, '#fff0a8');   // le multiplicateur grimpe avec Pépin, sous ses pieds
    if (dit) { const u = dit.t, s = u < 0.18 ? back(u / 0.18) : 1; c.globalAlpha = clamp((dit.dur - u) * 6, 0, 1); label(c, dit.s, W / 2, view.y0 + 84 / view.sc + 46, Math.min(34, 560 / dit.s.length) * s, dit.col); c.globalAlpha = 1; }
  }
  function barre(c) {                                                  // la course en un coup d'œil
    const x0 = 80, x1 = 320, y = view.y0 + 84 / view.sc; re(c, x0 - 8, y - 5, x1 - x0 + 16, 10, INK, 5); re(c, x0 - 5, y - 2, clamp((x1 - x0) * p.s / P.fin, 0, x1 - x0) + 5, 4, OR, 2); for (let i = 0; i < 6; i++) { c.fillStyle = (i + (i >> 1)) % 2 ? INK : WH; c.fillRect(x1 + 6 + (i % 2) * 5, y - 7 + (i >> 1) * 5, 5, 5); }
    for (const r of [...riv, p]) { const x = lerp(x0, x1, clamp(r.s / P.fin, 0, 1)), q = r === p ? 9 : 6.5; if (r.id === 'boulon') { re(c, x - q - 2, y - q - 2, q * 2 + 4, q * 2 + 4, INK, 4); re(c, x - q, y - q, q * 2, q * 2, r.col, 3); } else { el(c, x, y, q + 2, q + 2, INK); el(c, x, y, q, q, r === p ? WH : r.col); if (r === p) el(c, x + 1, y, 6, 5.4, OR); else if (r.id === 'octave') for (const s of [-1, 1]) el(c, x + s * 2.4, y - 1, 1.8, 2.2, WH); else el(c, x, y - 1, 3, 3, WH); } }
  }

  return { g, hint: [200, 548], update, draw,
    down(x, y) { Object.assign(joy, { on: !g.fini, x, y, kx: x, ky: y }); }, move(x, y) { joy.kx = x; joy.ky = y; }, up() { joy.on = false; } };
}
