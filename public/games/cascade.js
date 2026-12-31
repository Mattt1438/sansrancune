// Cascade : une cuve de billes au-dessus d'un puits de clous. Doigt posé : la trappe est fermée et on vise. Doigt levé : ça coule.
// Les puits sont empilés : la cuve remplie en bas d'un puits devient, une fois la caméra descendue, la réserve du suivant.
// Une porte à compteur s'use : après N billes, elle mord. Il faut donc doser, puis enchaîner sur une autre. Partout, des dents détruisent les billes.
import { W, TAU, clamp, lerp, ease, back, light, dark, mix, label, sprite, nf, rng } from '../core.js';
import { pepin, octave } from '../perso.js';

const PAS = 508, HAUT = 92, BAS = HAUT + PAS, TRAPPE = 168;     // hauteur d'un puits, bord de la cuve en haut puis en bas, sortie des billes
const LX = [80, 200, 320], YA = 300, YB = 446, RB = 5, MAX = 560, G = 1100, VMAX = 560;
const CAPS = [20, 54, 140, 430, 1150, 6900], TEMPS = [10, 9, 11.5, 11.5, 15];  // billes pour une cuve pleine, secondes pour la vider
const PRIME = 0.1, RAB = 2, PALIERS = [0.6, 0.7, 0.8, 0.9, 1];          // une cuve pleine emporte aussi son surplus, jusqu'à RAB fois ; la fusée paie 100 points par palier
const JAUNE = '#ffd23f', OCRE = '#e59a1c', CREME = '#fff2cc', MENTHE = '#5dffb0', NUIT = '#3b1a86', ACIER = '#e8edfa', ROUGE = '#ff4d63', ENCRE = '#1b1035';
const TONS = [JAUNE, '#ff9a3c', '#ff7f8f', '#7fe9ff', '#8dffc4', '#ffffff'];   // une bille change de couleur à chaque multiplication
const NOMS = { scie: 'Gare à la scie', balade: 'Les portes se promènent', octave: 'Gave Octave', final: 'Grand final' };

/* ---------- Les cinq puits du jour, tirés d'avance ---------- */
// Les compteurs sont des parts de la réserve : le choix se pose pareil avec 20 ou 200 billes.
const porte = (x, y, m, q = 0, w = 112) => ({ x, x0: x, y, w, m, q, reste: 0, plein: 0, flash: 0 });
const sac = (x, y, q) => ({ x, y, q, n: 0, r: 23, ouvert: 0 });
// Des dents partout sur la rangée, sauf aux portes données de gauche à droite.
function rang(p, l) { let d = 20; for (const o of [...l, { x: 381, w: 2 }]) { const g = o.x - o.w / 2; if (g > d) p.dents.push({ x: (d + g) / 2, y: YA, w: g - d }); d = o.x + o.w / 2; } }
function puits(r, t, piege) {
  const crocs = (...l) => p.dents.push(...l.map(x => ({ x: x === 200 ? 200 : x < 200 ? 76 : 324, y: YA, w: x === 200 ? 120 : 112 })));   // des dents de part et d'autre d'une porte
  const p = { t, portes: [], sacs: [], scies: [], dents: [], octo: null }, q = v => v * r.range(0.96, 1.04), pt = (m, v, w) => porte(0, YA, m, v && q(v), w);
  if (t === 'usure') { const [a, b, c] = r.shuffle(LX); p.portes.push(porte(a, YA, 2, 0, 104), porte(b, YA, 4, q(0.24), 72)); p.sacs.push(sac(c, YA, q(0.3))); }
  else if (t === 'scie' || t === 'balade') {
    // Deux couloirs. La grosse porte donne toujours sur des dents : un petit râtelier un puits sur deux, un grand l'autre, et là c'est la petite qui paie (× 2 puis × 2).
    const cote = r() < 0.5 ? -1 : 1, petite = pt(2, 0.7, 64), grosse = pt(5, 0.7, 46); p.duel = { petite, grosse, piege };
    petite.x = petite.x0 = 200 + cote * r.range(82, 98); grosse.x = grosse.x0 = 200 - cote * r.range(82, 98); p.portes.push(petite, grosse); p.dents.push({ x: 200 - cote * 92, y: YB, w: piege ? 132 : t === 'scie' ? 62 : 44 });
    if (piege) p.portes.push(porte(200 + cote * 92, YB, 2, 0, 150));
    if (t === 'scie') { rang(p, cote < 0 ? [petite, grosse] : [grosse, petite]); p.scies.push({ a: petite.x, b: grosse.x, y: 244, r: 33, w: TAU / r.range(3.8, 4.1), ph: r() * TAU }); }
    else { p.dents.push({ x: 200, y: YA, w: 360 }); const om = TAU / r.range(3.2, 3.5); for (const o of [petite, grosse]) Object.assign(o, { amp: 44, om, ph: r() * TAU }); }
  } else if (t === 'octave') { const [a, b, c] = r.shuffle(LX); p.octo = { x: a, q: q(0.28), m: 4 }; crocs(b, c); p.portes.push(porte(b, YA, 3, q(0.2), 36), porte(c, YA, 2, q(0.7), 84)); }
  else {
    const a = r.pick([80, 320]), [b, c] = r.shuffle([200, 400 - a]); p.octo = { x: a, q: q(c === 200 ? 0.27 : 0.34), m: 5 }; crocs(b, c); Object.assign(p.dents.find(d => d.x === 200), { x: a < 200 ? 230 : 170, w: 60 });   // pas de dents contre Octave : son éternuement retombe
    p.portes.push(porte(b, YA, 2, q(0.55), 60), porte(c, YA, 5, q(c === 200 ? 0.18 : 0.26), 30), porte(200, YB, 2, 0, 340));
    p.scies.push({ a: b, b: c, y: 244, r: 26, w: TAU / r.range(3.4, 3.8), ph: r() * TAU });
  }
  p.moulins = t === 'final' || p.duel ? [] : r.shuffle([[104, 424], [200, 424], [296, 424]]).slice(0, 2).map(([x, y]) => ({ x: x + r.range(-10, 10), y, r: 10, a: r() * TAU, w: 0, moulin: 1, f: 0 }));
  const clous = []; const pres = (x, y) => p.moulins.some(o => Math.hypot(o.x - x, o.y - y) < 40) || p.sacs.some(o => Math.hypot(o.x - x, o.y - y) < o.r + 18) || [...p.portes, ...p.dents].some(o => o.y === YB && Math.abs(o.y - y) < 30 && Math.abs(o.x - x) < o.w / 2 + 14) || (p.duel && y < 440 && Math.abs(x - 200) < 16) || (p.octo && Math.abs(p.octo.x - x) < 62 && y > 230 && y < 400);
  [...(t === 'usure' ? [204] : []), 356, 390, 446, 484].forEach((y, j) => { for (let x = (j % 2 > 0) !== (t === 'usure') ? 60 : 40; x < 365; x += 40) if (!pres(x, y)) clous.push({ x, y, r: 4, f: 0 }); });
  p.clous = clous; return p;
}
const solides = p => {                                   // capsules [x1, y1, x2, y2, rayon, clou]
  const l = p.clous.map(k => [k.x, k.y, k.x, k.y, k.r, k]);
  for (const o of p.portes) if (!o.amp && o.y === YA) for (const s of [-1, 1]) l.push([o.x + s * (o.w / 2 + 6), YA - 24, o.x + s * (o.w / 2 + 2), YA - 4, 3]);   // lèvres : un entonnoir qui pardonne
  l.push([16, 516, 132, BAS - 2, 5], [384, 516, 268, BAS - 2, 5]); if (p.duel) l.push([200, 326, 200, 440, 5]);
  const o = p.octo; if (o) o.fini ? l.push([o.x, 326, o.x, 326, 36]) : l.push([o.x - 46, 254, o.x - 15, 298, 3], [o.x + 46, 254, o.x + 15, 298, 3]);
  for (const m of p.moulins) l.push([m.x, m.y, m.x, m.y, m.r, m]);
  for (const b of p.sacs) if (!b.ouvert) l.push([b.x, b.y, b.x, b.y, b.r, b]);
  return l;
};

export function create(env) {
  const { rng: alea, fx, snd } = env, plan = ['usure', 'octave', ...alea.shuffle(['scie', 'balade']), 'final'], pieges = alea.shuffle([true, false]), P = plan.map((t, k) => puits(alea, t, pieges[k - 2]));
  const des = rng(env.seed ^ 0x5bd1e995), jit = a => (des() - 0.5) * 2 * a;           // hasard des rebonds : le même pour les mêmes gestes
  const X = new Float32Array(MAX), Y = new Float32Array(MAX), U = new Float32Array(MAX), V = new Float32Array(MAX), F = new Uint8Array(MAX), C = new Uint8Array(MAX), T = new Float32Array(MAX), PY = new Float32Array(MAX);
  const GC = 12, GW = 35, GH = 48, tete = new Int16Array(GW * GH), suiv = new Int16Array(MAX), SC = 20, SW = 21, SH = 32;
  let murs = [], cases = [], file = [];
  const cuves = CAPS.map((cap, k) => ({ k, cap, n: 0, vu: 0, x: 200, sq: 0, trappe: 0 }));
  const g = { P, cuves, i: 0, p: P[0], ph: 'jeu', t: 0, pt: 0, chrono: TEMPS[0], N: 0, X, Y, C, tient: false, ouvert: false, cible: 200, force: false, res: 30, pts: 0, perdues: 0, sciees: 0, gobees: 0, verse: 0, cam: 0, plein: 0, paliers: 0, serie: 0, piles: 0, rates: 0, bilans: [], pic: 0, vide: 0, queue: 0, bouche: false, voulu: false, tenu: 0, usee: false };
  cuves[0].n = cuves[0].vu = CAPS[0];
  const pertes = g.pertes = { scie: 0, usee: 0, dents: 0 };   // ce que ce puits a mordu, et avec quoi
  let off = 0, flux = 0, sc = 0, kb = 0, annonce = null;
  const dire = (s, d = 1.5) => { annonce = { s, t: 0, d }; };

  function batir() { murs = solides(g.p); cases = Array.from({ length: SW * SH }, () => []);
    for (const m of murs) { const e = m[4] + RB + 2; for (let cy = Math.max(0, Math.floor((Math.min(m[1], m[3]) - e) / SC)); cy <= Math.min(SH - 1, Math.floor((Math.max(m[1], m[3]) + e) / SC)); cy++) for (let cx = Math.max(0, Math.floor((Math.min(m[0], m[2]) - e) / SC)); cx <= Math.min(SW - 1, Math.floor((Math.max(m[0], m[2]) + e) / SC)); cx++) cases[cy * SW + cx].push(m); } }
  function entrer(i) {
    g.i = i; g.p = P[i]; g.res = cuves[i].n; g.chrono = TEMPS[i]; g.ouvert = false; g.force = false; g.verse = 0; g.vide = 0; g.bouche = false; file = []; Object.assign(pertes, { scie: 0, usee: 0, dents: 0 }); flux = 0;
    const part = q => Math.max(3, Math.round(q * g.res));
    for (const o of g.p.portes) { o.reste = o.plein = o.q ? part(o.q) : 0; o.vu = o.reste; o.stop = o.fin = o.trop = 0; }
    for (const o of g.p.sacs) o.n = part(o.q);
    if (g.p.octo) Object.assign(g.p.octo, { n: 0, but: part(g.p.octo.q), vu: part(g.p.octo.q), stop: 0, jeun: 0, gonfle: 0, crache: 0, fini: false });
    batir();
  }
  function bille(x, y, u, v, f = 0, c = 0) { if (g.N >= MAX) { file.push([x, y, u, v, f, c]); return; } const i = g.N++; X[i] = x; Y[i] = PY[i] = y; U[i] = u; V[i] = v; F[i] = f; C[i] = c; T[i] = 0; if (g.N > g.pic) g.pic = g.N; }
  function oter(i) { const j = --g.N; if (i !== j) { X[i] = X[j]; Y[i] = Y[j]; PY[i] = PY[j]; U[i] = U[j]; V[i] = V[j]; F[i] = F[j]; C[i] = C[j]; T[i] = T[j]; } }

  function choc(i, m) {                                  // bille contre capsule
    const dx = m[2] - m[0], dy = m[3] - m[1], l = dx * dx + dy * dy, k = l ? clamp(((X[i] - m[0]) * dx + (Y[i] - m[1]) * dy) / l, 0, 1) : 0;
    let nx = X[i] - m[0] - dx * k, ny = Y[i] - m[1] - dy * k; const R = m[4] + RB, d2 = nx * nx + ny * ny; if (d2 >= R * R) return;
    const d = Math.sqrt(d2) || 0.01; nx /= d; ny /= d; if (Math.abs(nx) < 0.03 && ny < 0) nx += jit(0.12);
    X[i] += nx * (R - d); Y[i] += ny * (R - d); const vn = U[i] * nx + V[i] * ny;
    if (vn < 0) { const e = (l ? 1.15 : 1.42) * vn; U[i] -= e * nx; V[i] -= e * ny; if (m[5] && vn < -90) { m[5].f = 1; if (m[5].moulin) { m[5].w = clamp(m[5].w + (nx < 0 ? -1.6 : 1.6), -13, 13); U[i] += nx * 90; } if (m[5].q) crever(m[5]); else if (snd.ok('clou', 75)) snd.tone(900 + 60 * (C[i] % 6) + X[i], 0.03, { v: 0.012 }); } }
  }
  function crever(o) {
    if (o.ouvert) return; o.ouvert = 0.001; batir();
    for (let k = 0; k < o.n; k++) { const a = k * 2.4, r = 3 + 1.9 * Math.sqrt(k) * 1.6; bille(clamp(o.x + Math.cos(a) * r, 26, 374), o.y + Math.sin(a) * r * 0.7, Math.cos(a) * 190, Math.sin(a) * 150 - 130, 0, 1); }
    fx.burst(o.x, o.y, [JAUNE, CREME], 16, { sp: 230, r: 5 }); fx.ring(o.x, o.y, CREME, 14, 62, 0.35, 8); fx.text(o.x, o.y - 24, '+' + nf(o.n), CREME, 26); fx.shake(4); env.vib(14); snd.thud(0.22); snd.good();
  }
  function physique(dt) {
    const p = g.p;
    tete.fill(-1);
    for (let i = 0; i < g.N; i++) {
      T[i] += dt; V[i] += G * dt; if (V[i] > VMAX) V[i] = VMAX; U[i] *= 0.998; PY[i] = Y[i]; X[i] += U[i] * dt; Y[i] += V[i] * dt;
      const c = clamp(Y[i] / GC - 8 | 0, 0, GH - 1) * GW + clamp(X[i] / GC | 0, 0, GW - 1); suiv[i] = tete[c]; tete[c] = i;
    }
    const D = 4 * RB * RB;
    const duo = (i, j) => { let dx = X[j] - X[i], dy = Y[j] - Y[i], d = dx * dx + dy * dy; if (d >= D) return; d = Math.sqrt(d); if (d < 0.01) { dx = 0.01; d = 0.01; } dx /= d; dy /= d; const e = (2 * RB - d) * 0.42; X[i] -= dx * e; Y[i] -= dy * e; X[j] += dx * e; Y[j] += dy * e; const v = (U[j] - U[i]) * dx + (V[j] - V[i]) * dy; if (v < 0) { const k = v * 0.6; U[i] += k * dx; V[i] += k * dy; U[j] -= k * dx; V[j] -= k * dy; } };
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) for (let c = y * GW + x, i = tete[c]; i >= 0; i = suiv[i]) {
      for (let j = suiv[i]; j >= 0; j = suiv[j]) duo(i, j);
      if (x < GW - 1) for (let j = tete[c + 1]; j >= 0; j = suiv[j]) duo(i, j);
      if (y < GH - 1) { for (let j = tete[c + GW]; j >= 0; j = suiv[j]) duo(i, j); if (x) for (let j = tete[c + GW - 1]; j >= 0; j = suiv[j]) duo(i, j); if (x < GW - 1) for (let j = tete[c + GW + 1]; j >= 0; j = suiv[j]) duo(i, j); }
    }
    for (let i = g.N - 1; i >= 0; i--) {
      const ca = cases[clamp(Y[i] / SC | 0, 0, SH - 1) * SW + clamp(X[i] / SC | 0, 0, SW - 1)];
      for (let k = 0; k < ca.length; k++) choc(i, ca[k]);
      if (X[i] < 20 + RB) { X[i] = 20 + RB; U[i] = Math.abs(U[i]) * 0.5; } else if (X[i] > 380 - RB) { X[i] = 380 - RB; U[i] = -Math.abs(U[i]) * 0.5; }
      if (Y[i] < 176 && V[i] < 0) V[i] *= -0.3;
      if (passer(i, p)) oter(i);
    }
    while (file.length && g.N < MAX) bille(...file.shift());
  }
  function mordre(s, x, y, i) { g.perdues++; if (s.fin) s.trop++; if (s.r) g.sciees++; pertes[s.r ? 'scie' : s.m ? 'usee' : 'dents']++; s.mord = 1; if (g.perdues % 3 === 1) fx.burst(x, y, TONS[C[i]], 4, { sp: 190, r: 3, life: 0.35 }); if (snd.ok('scie', 90)) snd.noise(0.07, { v: 0.07, f: 2600, to: 900 }); return true; }
  // Tout ce qu'une bille peut rencontrer. Renvoie vrai si elle quitte le puits.
  function passer(i, p) {
    const x = X[i], y = Y[i];
    for (let k = 0; k < p.portes.length; k++) { const o = p.portes[k], b = 1 << k;
      if (F[i] & b || PY[i] >= o.y || y < o.y || Math.abs(x - o.x) > o.w / 2 + (o.amp ? 5 : 3)) continue;
      F[i] |= b; if (o.plein && !o.reste) return mordre(o, x, y, i);
      if (o.plein && !--o.reste) { fx.ring(o.x, o.y, CREME, 20, 70, 0.35, 5); snd.tone(330, 0.2, { type: 'square', v: 0.05, to: 120 }); o.fin = 0.001; o.trop = 0; }
      o.flash = 1; C[i] = Math.min(5, C[i] + 1); const h = o.w / 2 - 6;
      for (let m = 1; m < o.m; m++) bille(clamp(x + jit(18), o.x - h, o.x + h), y + des() * 8, U[i] * 0.5 + jit(60), V[i] * 0.7, F[i], C[i]);
      if (snd.ok('porte', 70)) snd.note(4 + o.m + (g.mel = (g.mel || 0) + 1) % 5, { d: 0.12, v: 0.06 });
      return false;
    }
    for (const d of p.dents) if (PY[i] < d.y && y >= d.y && Math.abs(x - d.x) < d.w / 2) return mordre(d, x, y, i);
    for (const s of p.scies) if ((x - s.x) ** 2 + (y - s.y) ** 2 < (s.r + RB - 2) ** 2) return mordre(s, x, y, i);
    const o = p.octo;
    if (o && !o.fini && y > 284 && y < 316 && Math.abs(x - o.x) < 34) { if (o.crache || o.n >= o.but) { V[i] = -200; return false; } o.n++; o.jeun = 0; o.glou = 1; g.gobees++; if (snd.ok('glou', 80)) snd.tone(170 + 190 * o.n / o.but, 0.08, { v: 0.12, to: 110 }); if (o.n >= o.but) { o.crache = 0.001; snd.tone(180, 0.7, { type: 'triangle', v: 0.14, to: 900 }); } return true; }
    const b = cuves[g.i + 1];
    if (y > BAS + 8 - 14 * Math.min(1, b.n / b.cap)) { livrer(b, x, i); return true; }
    if (T[i] > 1.6 && Math.abs(U[i]) + Math.abs(V[i]) < 60 && des() < 0.04) { U[i] = jit(260); V[i] = -230; }   // coincée : elle se dégage d'un bond
    if (T[i] > 7) { livrer(b, x, i); return true; }      // et finit toujours par compter
    return false;
  }
  function livrer(b, x, i) {
    b.n++; b.sq = 1; g.pts++; if (snd.ok('bille', 42)) snd.pop(Math.min(1.25, b.n / b.cap) * 20);
    if (b.k === 5) for (const q of PALIERS) if (b.n === Math.ceil(b.cap * q)) { g.pts += 100; g.paliers++; if (q < 1) { fx.text(200, 566, '+100', CREME, 24, 0.9); fx.ring(200, BAS + 20, CREME, 40, 100, 0.4, 6); snd.note(8 + g.paliers * 2, { d: 0.3 }); } }
    if (b.n === b.cap) { const q = b.k < 5 ? b.cap >> 2 : 100; g.plein++; env.feat?.(); if (b.k < 5) g.pts += q; b.fete = 1; dire(`Plein ! +${q}`, 1.2); fx.burst(200, BAS, [CREME, MENTHE, JAUNE], 26, { sp: 340, up: 160, r: 5 }); fx.ring(200, BAS + 20, MENTHE, 40, 130, 0.5, 9); fx.shake(5); env.vib(25); snd.win(); }
    else if (b.n > b.cap && b.n % 4 === 0) fx.burst(x + jit(20), BAS - 6, TONS[C[i]], 1, { sp: 130, up: 170, r: 5, life: 0.8 });
  }
  // Ce que montre une porte à compteur : ce qu'il lui reste, moins les billes déjà lâchées au-dessus d'elle. À zéro, il est temps de refermer.
  function annoncer(p, coule) {
    for (const o of p.octo ? [...p.portes, p.octo] : p.portes) {
      const oc = o === p.octo, w = oc ? 46 : o.w / 2 + 12, k = oc ? 0 : 1 << p.portes.indexOf(o); if (oc ? o.crache : !o.plein || !o.reste) { o.vu = 0; continue; }
      let n = oc ? o.but - o.n : o.reste; for (let i = 0; i < g.N; i++) if (Y[i] < YA && V[i] > 0 && !(F[i] & k) && Math.abs(X[i] - o.x) < w) n--;
      if (n <= 0 && o.vu > 0 && coule) { o.stop = 1; snd.tone(880, 0.12, { type: 'square', v: 0.05, to: 660 }); env.vib(12); } o.vu = Math.max(0, n);
    }
  }
  // Une porte vidée sans gâcher (moins de 2 % de la réserve, soit 0,09 s de versement) recrache une prime, de plus en plus grosse tant que ça s'enchaîne.
  function juger(o, dt) {
    if (o.trop > Math.max(1, g.res * 0.02)) { o.fin = 0; g.serie = 0; g.rates++; if (!g.usee) { g.usee = true; dire('Usée ! Change de porte', 1.6); } return; }
    if ((o.fin += dt) < 0.45) return; o.fin = 0; g.serie++; g.piles++; const n = Math.max(1, Math.round(g.res * PRIME * Math.min(5, g.serie))), h = o.w / 2 - 6;
    for (let k = 0; k < n; k++) bille(o.x + jit(h), o.y + 6 + des() * 14, jit(70), 60 + des() * 90, 255, 4);
    fx.text(clamp(o.x, 90, 310), o.y - 30, g.serie > 1 ? `Pile ! ×${g.serie}` : 'Pile !', MENTHE, 24 + Math.min(8, g.serie * 2), 1); fx.ring(o.x, o.y + 8, MENTHE, 20, 80, 0.4, 7); env.vib(16); for (let k = 0; k < 3; k++) snd.note(4 + g.serie * 2 + k * 2, { at: k * 0.06, d: 0.25 });
  }
  function eternuer(o, dt) {
    const av = o.crache; o.crache += dt; if (o.crache < 0.55) return;
    const n = o.but * o.m, f = u => Math.round(n * clamp((u - 0.55) / 0.6, 0, 1));
    if (av < 0.55) { fx.shake(11); fx.freeze(0.07); fx.ring(o.x, 262, CREME, 20, 130, 0.45, 12); fx.text(clamp(o.x, 120, 280), 236, 'Atchoum !', CREME, 30, 1.3); env.vib([20, 30, 60]); snd.noise(0.5, { v: 0.3, f: 900, to: 300 }); snd.thud(0.4); }
    for (let k = f(av); k < f(o.crache); k++) bille(o.x + jit(20), 250 + jit(6), jit(100), -230 - des() * 170, 0, 3);
    if (o.crache > 1.2) { o.fini = true; o.chapeau = 0.001; batir(); }
  }

  function aller(ph) { g.ph = ph; g.pt = 0; }
  function cause(m) {                                    // la faute qui a coûté le plus, en billes livrées, dite en cinq mots
    const p = g.p, o = p.octo, haut = Math.max(...p.portes.map(d => d.plein ? d.m : 0)), a = cuves[g.i], b = cuves[g.i + 1], perdu = n => `${nf(n)} perdue${n > 1 ? 's' : ''}`;
    if (b.cap - b.n <= b.cap * 0.03) return `Raté de ${nf(b.cap - b.n)} !`;
    const l = [[pertes.scie * m, `Scie : ${perdu(pertes.scie)}`], [pertes.usee * m, `Porte usée : ${perdu(pertes.usee)}`], [pertes.dents * m, `Dents : ${perdu(pertes.dents)}`]];
    if (o && !o.fini) l.push([o.but * (o.m - 1), 'Octave avait encore faim']);
    if (p.duel?.piege) l.push([p.duel.petite.reste * 2.2, '×2 puis ×2 payait mieux']);
    else for (const d of p.portes) if (d.plein && d.m === haut) l.push([d.reste * (d.m - 1), `×${d.m} pas vidé : reste ${nf(d.reste)}`]);
    for (const s of p.sacs) if (!s.ouvert) l.push([s.n, 'Le sac est resté fermé']);
    if (g.i) l.push([g.i === 4 ? (a.cap - g.res) * m : 0.1, `Parti avec ${nf(g.res)} sur ${nf(a.cap)}`]);   // au final, l'avance perdue plus haut pèse souvent le plus
    return l.sort((x, y) => y[0] - x[0])[0][1];
  }
  function bilan() {                                     // le puits est vide : ce qui est en bas part dessous
    const b = cuves[g.i + 1], m = b.n / Math.max(1, g.res); g.bilans.push({ n: b.n, cap: b.cap, m, res: g.res, perdues: g.perdues, force: g.force, atchoum: !!g.p.octo?.fini }); g.ouvert = false;
    if (g.i === 4) { env.score(g.pts); aller('fin'); b.manque = Math.max(0, b.cap - b.n); dire(!b.manque ? 'Décollage !' : cause(m), 1.6); if (b.manque) snd.tone(300, 0.7, { type: 'sawtooth', v: 0.05, to: 90 }); else { snd.win(); snd.noise(1.4, { v: 0.25, f: 300, to: 1400 }); fx.shake(9); } return env.end(1.6); }
    aller('bilan'); dire(b.n < b.cap ? cause(m) : `Plein ! ×${m.toFixed(1).replace('.', ',')}`, 1.3);
  }

  entrer(0);
  return { g, hint: [200, 408],
    down(x, y) { kb = x === 200 && (y === 360 || y === 432) ? cuves[g.i].x - x : 0; g.doigt = g.tient = true; g.ouvert = g.voulu = false; g.tenu = 0; this.move(x, y); },   // clavier : le doigt virtuel part du centre, on garde l'écart
    move(x) { if (g.tient) g.cible = clamp(x + kb, 46, 354); },
    up() { g.doigt = false; if (!g.tient) return; g.tient = false; if (g.ph === 'jeu') g.ouvert = true; else if (g.ph === 'descend' && g.pt > 0.3) g.voulu = true; },   // un coup joué en pleine descente part à l’arrivée
    cancel() { g.doigt = g.tient = false; },
    update(dt) {
      g.t += dt; g.pt += dt; const p = g.p, a = cuves[g.i], b = cuves[g.i + 1];
      if (annonce && (annonce.t += dt) > annonce.d) annonce = null;
      for (const o of p.portes) if (o.amp) o.x = o.x0 + o.amp * Math.sin(g.t * o.om + o.ph);
      for (const m of p.moulins) { m.a += m.w * dt; m.w *= 1 - dt * 0.7; }
      for (const s of p.scies) s.x = lerp(s.a, s.b, 0.5 + 0.62 * Math.sin(g.t * s.w + s.ph));
      const pan = g.ph === 'descend';
      const c = pan ? b : a, dx = g.cible - c.x; if (g.ph !== 'fin' && g.ph !== 'bilan' && (!pan || g.pt > 0.6)) { c.x += clamp(dx, -900 * dt, 900 * dt); }
      if (g.ph === 'jeu') {
        if (a.n) { if (!g.bouche) g.chrono -= dt; env.side(`${Math.max(0, Math.ceil(g.chrono))} s`, g.chrono < 3 && !g.ouvert); } else env.side('');
        if (g.chrono <= 0 && a.n && !g.force) { g.force = true; g.tient = false; dire('Tout part !', 1); }
        const coule = a.n > 0 && (g.force || g.ouvert && Math.abs(dx) < 3); a.trappe = clamp(a.trappe + (coule ? dt : -dt) * 9, 0, 1);
        g.bouche = coule && g.N >= 440;                   // puits plein à craquer : rien ne sort, donc le chrono attend
        if (!g.verse && g.i === 0 && g.tient && (g.tenu += dt) > 1.2) { g.tenu = 0; dire('Lâche !', 1.4); }
        if (coule && !g.bouche) { flux += dt * Math.max(9, g.res / (g.force ? 2 : 4.6)); while (flux >= 1 && a.n) { flux--; a.n--; g.verse++; bille(a.x + jit(9), TRAPPE - des() * 8, jit(12), 130); } }
        physique(dt); annoncer(p, a.n > 0 && a.trappe > 0.5);
        if (!a.n && (g.i < 4 || g.N < 4) && !p.portes.some(d => d.fin) && g.N && g.N <= Math.max(2, b.n * 0.03) && !file.length && !(p.octo && p.octo.crache && !p.octo.fini)) { let i = 0; while (i < g.N && Y[i] > YB + 14) i++; if (i === g.N) while (g.N) { livrer(b, X[0], 0); oter(0); } }   // les dernières traînardes comptent sans faire attendre
        for (const d of p.portes) if (d.fin) juger(d, dt);
        const o = p.octo; if (o && !o.fini) { if (o.crache) eternuer(o, dt); else if (o.n && (o.jeun += dt) > 1) { o.jeun -= 0.2; o.n--; } }
        if (!a.n) g.queue += dt; if (!a.n && !g.N && !file.length && !(o && o.crache && !o.fini) && !p.portes.some(d => d.fin)) { if ((g.vide += dt) > 0.12) bilan(); }
      } else if (g.ph === 'bilan') { if (g.pt > 0.55) { const don = Math.ceil(b.cap * 0.22) - b.n; if (don > 0) { b.n += don; fx.text(200, 588, `Cadeau +${nf(don)}`, CREME, 21, 1.5); fx.burst(200, BAS, JAUNE, 14, { sp: 200, up: 200, r: 5 }); } b.n = Math.min(b.n, Math.floor(b.cap * RAB)); aller('descend'); g.tient = g.doigt; g.p = P[g.i + 1]; const i = g.i; entrer(i + 1); g.i = i; } }
      else if (g.ph === 'descend') { const k = clamp(g.pt / 0.95, 0, 1), v = PAS * (k * k * (3 - 2 * k)); fx.shift(0, off - v); off = v; g.cam = g.i * PAS + off; if (k >= 1) { g.i++; off = 0; g.cam = g.i * PAS; g.chrono = TEMPS[g.i]; aller('jeu'); dire(NOMS[g.p.t]); if (g.voulu) g.ouvert = true; else if (!g.tient) g.cible = b.x; g.voulu = false; } }
      if (g.t - sc > 0.05) { sc = g.t; env.score(g.pts); }
    },
    draw(c, t) { peindre(c, t, g, env, annonce, off); },
  };
}

/* ---------- Dessin ---------- */
const MUR = '#5b2bb0', MURC = '#7a45d8', MURF = '#3f1c86', FOND = '#8a4df0', rond = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const plaque = (c, x, y, w, h, col, r = 6, ep = 5) => { c.fillStyle = dark(col, 0.34); c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h + ep, r); c.fill(); c.fillStyle = col; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, r); c.fill(); };
let pas = 1, vuA = 0;                                    // images écoulées à 60 i/s : les ressorts du décor vont au même rythme à 120 Hz
let S = null;                                            // sprites, créés à la première image
const bouille = col => sprite(14, (c, m) => { rond(c, m, m + 0.6, RB + 0.6, dark(col, 0.42)); rond(c, m, m, RB, col); rond(c, m - 1.6, m - 1.8, 1.6, light(col, 0.75)); });
const ETOILES = Array.from({ length: 70 }, (_, i) => [(i * 137.5) % 640 - 120, (i * 91.7) % 1150 - 60, 0.8 + i % 3 * 0.6]);
const ROUES = [[52, 250, 74, 11, 1], [352, 420, 92, 13, -1], [60, 760, 98, 14, 1], [340, 930, 76, 11, -1], [70, 1230, 84, 12, 1], [344, 1420, 100, 14, -1], [80, 1680, 72, 10, 1]];

function decor(c, t, cam, v) {
  const col = mix('#8a48f5', '#b06bff', clamp(cam / 2032, 0, 1)); c.fillStyle = col; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  const y = (a, k) => a - cam * k, cl = light(col, 0.12), fo = dark(col, 0.14);
  for (const [x, a, r] of ETOILES) { const q = y(a, 0.12); if (q > v.y0 && q < v.y1 && a < 700) rond(c, x, q, r, light(col, 0.5)); }
  { const q = y(330, 0.14); rond(c, 292, q, 92, cl); c.fillStyle = light(col, 0.2); c.beginPath(); c.ellipse(262, q - 34, 40, 22, -0.5, 0, TAU); c.fill(); rond(c, 330, q + 30, 14, fo); rond(c, 268, q + 38, 9, fo); c.strokeStyle = light(col, 0.26); c.lineWidth = 9; c.beginPath(); c.ellipse(292, q, 146, 30, -0.28, -0.25, Math.PI + 0.25); c.stroke(); }
  rond(c, 96, y(690, 0.16), 46, cl); rond(c, 80, y(676, 0.16), 12, fo); rond(c, 112, y(706, 0.16), 7, fo);
  for (const [x, a, r, n, s] of ROUES) {                 // grands engrenages au loin
    const q = y(a, 0.5); if (q < v.y0 - r - 20 || q > v.y1 + r + 20) continue; c.save(); c.translate(x, q); c.rotate(t * 0.16 * s + x); c.fillStyle = fo; c.beginPath();
    for (let i = 0; i < n * 2; i++) { const A = i / n / 2 * TAU, B = (i + 1) / n / 2 * TAU, R = i % 2 ? r : r + 13; c.arc(0, 0, R, A + 0.03, B - 0.03); } c.closePath(); c.moveTo(r * 0.5, 0); c.arc(0, 0, r * 0.5, 0, TAU, true); c.fill();
    c.strokeStyle = fo; c.lineWidth = 14; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(i * TAU / 3) * r * 0.6, Math.sin(i * TAU / 3) * r * 0.6); c.stroke(); } rond(c, 0, 0, 15, fo); rond(c, 0, 0, 6, col); c.restore();
  }
  for (const [x, a, r] of [[60, 1560, 40], [150, 1590, 54], [330, 1500, 46], [390, 1540, 60], [250, 1660, 50], [20, 1690, 60]]) { const q = y(a, 0.55); rond(c, x, q, r, light(col, 0.17)); rond(c, x + r, q + 12, r * 0.7, light(col, 0.17)); }
}
function sol(c, y, v) {                                  // la planète, tout en bas
  if (y > v.y1 + 60) return; c.fillStyle = '#e8a63a'; c.beginPath(); c.ellipse(200, y + 330, 520, 330, 0, 0, TAU); c.fill(); c.fillStyle = JAUNE; c.beginPath(); c.ellipse(190, y + 338, 520, 330, 0, 0, TAU); c.fill();
  for (const [x, d, r] of [[70, 34, 20], [330, 44, 26], [130, 70, 12], [270, 84, 15]]) { c.fillStyle = '#e8a63a'; c.beginPath(); c.ellipse(x, y + d, r, r * 0.45, 0, 0, TAU); c.fill(); }
  plaque(c, 200, y + 12, 190, 12, ACIER, 6, 8);
}
function parois(c, t, cam, v, plein) {
  for (const s of [0, 1]) {
    const x0 = s ? 380 : v.x0 - 6, x1 = s ? v.x1 + 6 : 20, bord = s ? 380 : 14; c.fillStyle = MUR; c.fillRect(x0, v.y0 - 6, x1 - x0, v.y1 - v.y0 + 12); c.fillStyle = MURC; c.fillRect(bord, v.y0 - 6, 6, v.y1 - v.y0 + 12);
    const x = s ? 391 : 7; for (let k = 0; k < 11; k++) { const y = 566 - k * 38, on = plein * 11 > k; rond(c, x, y + 1.5, 5, MURF); rond(c, x, y, 4.4, on ? (k > 9 ? JAUNE : MENTHE) : '#4a2196'); if (on) rond(c, x - 1.2, y - 1.4, 1.3, '#ffffff'); }
    if (v.x1 > 420) for (let y = -(cam % 127) - 60; y < v.y1; y += 127) { const m = s ? (386 + v.x1) / 2 + 8 : (v.x0 + 14) / 2 - 8; plaque(c, m, y + 50, Math.max(4, v.x1 - 420), 96, MURF, 10, 0); }
  }
}
function dents(c, d, t) {
  const n = Math.max(1, Math.round(d.w / 12)), l = d.w / n, x0 = d.x - d.w / 2; c.fillStyle = dark(ACIER, 0.5); c.fillRect(x0, d.y + 4, d.w, 13); c.fillStyle = ACIER; c.beginPath();
  for (let i = 0; i < n; i++) { const h = 12 + (i % 2 ? 1 : -1) * 2.5 * Math.sin(t * 9); c.moveTo(x0 + i * l, d.y + 6); c.lineTo(x0 + (i + 0.5) * l, d.y + 6 - h); c.lineTo(x0 + (i + 1) * l, d.y + 6); } c.fill();
  c.fillStyle = ROUGE; c.fillRect(x0, d.y + 5, d.w, 5); if (d.mord) d.mord = Math.max(0, d.mord - 0.1 * pas);
}
function pastille(c, o, y) {                             // reste à verser ; « stop » dès que les billes en l'air suffisent
  const st = !o.vu, s = st ? 'stop' : nf(o.vu), L = 16 + s.length * (st ? 10 : 11), k = o.stop = Math.max(0, (o.stop || 0) - 0.05 * pas), z = 1 + 0.35 * k;
  c.save(); c.translate(0, y); c.scale(z, z); c.fillStyle = st ? ROUGE : CREME; c.beginPath(); c.roundRect(-L / 2, -10, L, 20, st ? 4 : 10); c.fill(); label(c, s, 0, 0.5, 15, st ? '#ffffff' : ENCRE, null); c.restore();
}
function dessinePorte(c, o, t, passe) {                   // passe : porte d'un puits quitté, muette pour ne pas se lire avec le score
  const use = o.plein && !o.reste, f = o.flash = Math.max(0, o.flash - 0.09 * pas), x = o.x, y = o.y + 10, w = o.w + 10, large = o.y === YB, h = large ? 34 : 32;
  if (!o.amp && !large) for (const s of [-1, 1]) { c.strokeStyle = OCRE; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + s * (o.w / 2 + 6), o.y - 23); c.lineTo(x + s * (o.w / 2 + 2), o.y - 4); c.stroke(); c.strokeStyle = JAUNE; c.lineWidth = 3.5; c.stroke(); }
  c.save(); c.translate(x, y + f * 3); c.scale(1 + f * 0.05, 1 - f * 0.05);
  if (use) {                                             // usée : une gueule qui claque
    plaque(c, 0, 2, w, h - 4, NUIT, 7); const n = Math.max(3, Math.round(w / 13)), l = (w - 8) / n, b = 5 + 4 * Math.abs(Math.sin(t * 8)); c.fillStyle = ROUGE; c.fillRect(-w / 2 + 4, -9, w - 8, 18); c.fillStyle = ACIER; c.beginPath();
    for (let i = 0; i < n; i++) { const a = -w / 2 + 4 + i * l; c.moveTo(a, -10 - b * 0.4); c.lineTo(a + l / 2, 2 - b * 0.4); c.lineTo(a + l, -10 - b * 0.4); c.moveTo(a, 10 + b * 0.4); c.lineTo(a + l / 2, -2 + b * 0.4); c.lineTo(a + l, 10 + b * 0.4); } c.fill();
  } else {
    const col = large ? JAUNE : MENTHE; plaque(c, 0, 0, w, h, o.plein ? mix(col, '#1f8a63', 0.55) : col, 7);
    if (o.plein) { c.save(); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 7); c.clip(); const k = o.reste / o.plein, j = o.vu / o.plein; c.fillStyle = CREME; c.fillRect(-w / 2, h / 2 - h * k, w, h * k); c.fillStyle = col; c.fillRect(-w / 2, h / 2 - h * j, w, h * j); c.restore(); }   // la porte se vide comme une jauge ; en crème, ce qui tombe déjà vers elle
    c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.roundRect(-w / 2 + 5, -h / 2 + 3, w - 10, 4, 2); c.fill();
    if (o.amp) for (const s of [-1, 1]) { rond(c, s * (w / 2 - 4), h / 2 + 5, 6, NUIT); rond(c, s * (w / 2 - 4), h / 2 + 5, 2.6, ACIER); }
    if (!passe) label(c, '×' + o.m, 0, 1.5, large ? 25 : 22 + f * 3);
    if (o.plein) pastille(c, o, h / 2 + 9);
  }
  c.restore();
}
function scie(c, s, t) {
  c.strokeStyle = MURF; c.lineWidth = 5; c.lineCap = 'round'; const m = (s.a + s.b) / 2, e = Math.abs(s.b - s.a) * 0.62 + 6; c.beginPath(); c.moveTo(m - e, s.y); c.lineTo(m + e, s.y); c.stroke();
  c.save(); c.translate(s.x, s.y); c.save(); c.rotate(t * 11); const n = 12; c.fillStyle = dark(ACIER, 0.35); c.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU; c.lineTo(Math.cos(a) * (s.r - 5), Math.sin(a) * (s.r - 5)); c.lineTo(Math.cos(a + 0.34) * (s.r + 3), Math.sin(a + 0.34) * (s.r + 3)); } c.closePath(); c.fill(); rond(c, 0, 0, s.r - 6, ACIER);
  c.strokeStyle = '#c3cbe2'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, s.r * 0.58, 0.3, 1.8); c.moveTo(-s.r * 0.58, 0); c.arc(0, 0, s.r * 0.58, Math.PI, 4.4); c.stroke(); c.restore();
  const r = s.r * 0.42; rond(c, 0, 0, r, ROUGE); for (const q of [-1, 1]) { rond(c, q * r * 0.42, 0, r * 0.3, '#ffffff'); rond(c, q * r * 0.42 + 1, 1, r * 0.14, ENCRE); } c.strokeStyle = ENCRE; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-r * 0.8, -r * 0.55); c.lineTo(-1, -r * 0.2); c.moveTo(r * 0.8, -r * 0.55); c.lineTo(1, -r * 0.2); c.stroke(); c.restore();
}
function dessineSac(c, o, t) {
  if (o.ouvert) return; c.save(); c.translate(o.x, o.y); c.rotate(Math.sin(t * 2.2) * 0.07); c.strokeStyle = CREME; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -44); c.stroke(); rond(c, 0, 2.5, o.r + 1, dark(OCRE, 0.35)); rond(c, 0, 0, o.r, OCRE);
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 5.2 * Math.sqrt(i); c.drawImage(S.b[i % 4 ? 0 : 1], Math.cos(a) * r - 7, Math.sin(a) * r - 7, 14, 14); }   // un filet : on voit les billes
  c.strokeStyle = CREME; c.lineWidth = 1.8; c.save(); c.beginPath(); c.arc(0, 0, o.r, 0, TAU); c.clip(); c.beginPath(); for (let q = -44; q < 45; q += 12.6) { c.moveTo(q - 24, -24); c.lineTo(q + 24, 24); c.moveTo(q + 24, -24); c.lineTo(q - 24, 24); } c.stroke(); c.restore(); plaque(c, 0, -o.r, 17, 8, CREME, 4, 2); label(c, o.n ? '+' + nf(o.n) : '+', 0, 2, 17); c.restore();
}
function dessineOctave(c, o, t) {
  const k = o.but ? o.n / o.but : 0, sp = o.crache ? clamp(o.crache / 0.55, 0, 1) : 0, tir = o.crache >= 0.55 && !o.fini, g = 0.74 + 0.12 * k + 0.1 * sp; o.glou = Math.max(0, (o.glou || 0) - 0.08 * pas);
  if (o.fini) o.chapeau += pas / 60;
  c.save(); c.translate(o.x + (sp && !tir ? Math.sin(t * 60) * 2.5 : 0), 334 + (tir ? 5 : 0)); c.scale(g * (1 + o.glou * 0.05), g * (1 - o.glou * 0.05));
  octave(c, { mood: o.fini ? 'content' : sp ? 'effort' : k > 0 ? 'content' : 'grogne', t, arms: o.fini ? null : i => i % 3 ? null : [(i ? 1 : -1) * 38 / g, -62 / g + 6] }); c.restore();
  if (o.fini && o.chapeau > 1.1) return;
  c.save(); c.translate(o.x, 276); if (o.fini) { const h = o.chapeau; c.translate(h * 90, -260 * h + 420 * h * h); c.rotate(h * 7); }   // l'entonnoir s'envole
  c.fillStyle = OCRE; c.beginPath(); c.moveTo(-50, -24); c.lineTo(50, -24); c.lineTo(15, 20); c.lineTo(15, 34); c.lineTo(-15, 34); c.lineTo(-15, 20); c.closePath(); c.fill(); c.fillStyle = JAUNE; c.beginPath(); c.moveTo(-50, -24); c.lineTo(34, -24); c.lineTo(6, 20); c.lineTo(6, 34); c.lineTo(-15, 34); c.lineTo(-15, 20); c.closePath(); c.fill();
  plaque(c, 0, -25, 106, 7, CREME, 4, 3); if (o.but && !o.crache) { pastille(c, o, -4); label(c, '×' + o.m, 0, -42, 21); } else if (!o.but) label(c, '?', 0, -4, 19); c.restore();
}
function dessinePuits(c, p, t, v, dy, vif) {
  c.strokeStyle = MURF; c.lineWidth = 7; c.beginPath(); c.moveTo(18, HAUT + 26); c.lineTo(382, HAUT + 26); c.stroke(); c.strokeStyle = MURC; c.lineWidth = 2.5; c.beginPath(); c.moveTo(18, HAUT + 24); c.lineTo(382, HAUT + 24); c.stroke();
  for (const d of p.dents) dents(c, d, t);
  if (p.duel) { c.fillStyle = MURF; c.beginPath(); c.roundRect(195, 322, 13, 124, 6); c.fill(); c.fillStyle = MURC; c.beginPath(); c.roundRect(194, 320, 10, 122, 5); c.fill(); }
  for (const m of p.moulins) { c.save(); c.translate(m.x, m.y); c.rotate(m.a); for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); c.fillStyle = dark(TONS[i % 2 * 2 + 1], 0.25); c.beginPath(); c.roundRect(4, -4, 24, 11, 5); c.fill(); c.fillStyle = TONS[i % 2 * 2 + 1]; c.beginPath(); c.roundRect(4, -5, 24, 9, 4.5); c.fill(); } rond(c, 0, 0, m.r, CREME); rond(c, 0, 0, 4.5, OCRE); c.restore(); }
  for (const k of p.clous) { c.drawImage(k.f > 0.4 ? S.clouV : S.clou, k.x - 7, k.y - 7, 14, 14); if (k.f) k.f = Math.max(0, k.f - 0.09 * pas); }
}
const rampes = c => { for (const s of [-1, 1]) { const x = q => 200 + s * q; c.fillStyle = MUR; c.beginPath(); c.moveTo(x(186), 514); c.lineTo(x(66), BAS - 4); c.lineTo(x(66), BAS + 10); c.lineTo(x(96), BAS + 16); c.lineTo(x(186), 566); c.closePath(); c.fill(); c.strokeStyle = MURC; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x(184), 516); c.lineTo(x(68), BAS - 2); c.stroke(); } };
function dessineCuve(c, b, y, t, g, but) {
  const k = clamp(b.vu / b.cap, 0, 1), x = b.x, sq = b.sq = Math.max(0, b.sq - 0.12 * pas), fusee = b.k === 5, serre = but && g.bouche; c.save(); c.translate(x + (serre ? Math.sin(t * 55) * 1.6 : 0), y + sq * 1.5);
  if (serre) for (let i = 0; i < 9; i++) c.drawImage(S.b[0], -25 + i % 5 * 9 + (i > 4 ? 4.5 : 0), 62 + (i > 4 ? 8 : 0) + Math.sin(t * 40 + i), 14, 14);   // bouchon : la trappe tremble, les billes s’y tassent
  if (fusee) for (const s of [-1, 1]) { c.fillStyle = dark(ROUGE, 0.3); c.beginPath(); c.moveTo(s * 60, 22); c.lineTo(s * 92, 66); c.lineTo(s * 92, 88); c.lineTo(s * 50, 74); c.closePath(); c.fill(); c.fillStyle = ROUGE; c.beginPath(); c.moveTo(s * 60, 18); c.lineTo(s * 88, 60); c.lineTo(s * 88, 80); c.lineTo(s * 50, 70); c.closePath(); c.fill(); }
  c.fillStyle = '#331470'; c.beginPath(); c.roundRect(-62, 0, 124, 64, [4, 4, 16, 16]); c.fill();
  c.save(); c.beginPath(); c.roundRect(-58, -40, 116, 100, [0, 0, 13, 13]); c.clip(); const haut = 60 - 62 * k - (b.vu > b.cap ? 5 : 0);
  if (b.vu > 0) for (let r = 0, q = 56; q > haut; r++, q -= 9) for (let i = 0; i < 12; i++) { const bx = -56 + i * 10.4 + (r % 2) * 5, h = q < haut + 9 ? Math.sin(t * 5 + i * 1.7) * 1.2 * sq : 0; c.drawImage(S.b[(i * 7 + r * 5) % 11 < 2 + b.k ? (i + r) % 5 : 0], bx - 7, q - 7 + h, 14, 14); }
  c.restore();
  c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.roundRect(-55, 8, 8, 38, 4); c.fill();
  plaque(c, 0, 1, 134, 9, b.fete ? MENTHE : CREME, 4, 4);
  for (let r = 0, l = Math.min(4, Math.ceil((b.vu / b.cap - 1) * 10)); r < l; r++) for (let i = 0; i < 9 - 2 * r; i++) c.drawImage(S.b[(i * 3 + r) % 5], (i - 4 + r) * 9.6 - 7, -12 - r * 7.5, 14, 14);   // le surplus dépasse en tas : il part aussi
  const q = b.trappe; c.fillStyle = dark(JAUNE, 0.3); c.beginPath(); c.roundRect(-62, 56, 124, 14, 7); c.fill(); c.fillStyle = JAUNE; c.beginPath(); c.roundRect(-62, 54, 124, 11, 6); c.fill();
  if (but) { c.fillStyle = ENCRE; c.beginPath(); c.roundRect(-19, 57, 38, 14, 4); c.fill(); for (const s of [-1, 1]) { c.save(); c.translate(s * 19, 66); c.rotate(s * -(q * 1.5 + (g.tient && b.n && !q ? 0.13 + 0.1 * Math.sin(t * 22) : 0))); c.fillStyle = ROUGE; c.beginPath(); c.roundRect(s > 0 ? -19 : 0, -3, 19, 7, 3); c.fill(); c.restore(); } }
  if (fusee) for (const s of [-28, 0, 28]) { c.fillStyle = MURF; c.beginPath(); c.moveTo(s - 8, 68); c.lineTo(s + 8, 68); c.lineTo(s + 12, 80); c.lineTo(s - 12, 80); c.closePath(); c.fill(); }
  if (b.k >= g.i + (g.ph === 'descend')) label(c, but || b.vu >= b.cap ? nf(b.vu) : `${nf(b.vu)}/${nf(b.cap)}`, 0, 33, but ? 25 : 19, '#ffffff'); c.restore();
}
function heros(c, x, y, t, o) { c.save(); c.translate(x, y); c.rotate(o.a || 0); c.scale(0.72, 0.72); pepin(c, { t, ...o }); c.restore(); }

function peindre(c, t, g, env, an, off) {
  const v = env.view, cam = g.cam, P = g.P, a = g.cuves[g.i], b = g.cuves[g.i + 1], fin = g.ph === 'fin', desc = g.ph === 'descend';
  pas = clamp((t - vuA) * 60, 0, 3); vuA = t;
  S ||= { b: TONS.map(bouille), clou: sprite(14, (c, m) => { rond(c, m + 0.8, m + 1.6, 4.4, MURF); rond(c, m, m, 4.2, CREME); rond(c, m - 1.3, m - 1.4, 1.4, '#ffffff'); }), clouV: sprite(14, (c, m) => { rond(c, m, m, 6, JAUNE); rond(c, m, m, 3.6, '#ffffff'); }) };
  for (const q of g.cuves) q.vu = desc && q === b ? q.n : Math.abs(q.n - q.vu) < 1 ? q.n : lerp(q.vu, q.n, 1 - 0.65 ** pas);
  decor(c, t, cam, v); parois(c, t, cam, v, Math.min(1, (desc ? 0 : b.vu / b.cap)));
  const vus = []; for (let k = -1; k < 6; k++) { const dy = k * PAS - cam; if (dy < v.y1 + 10 && dy + 640 > v.y0) vus.push([k, dy]); }
  sol(c, 4 * PAS - cam + 672, v);
  const de = (dy, f) => { c.save(); c.translate(0, dy); f(); c.restore(); };
  for (const [k, dy] of vus) if (P[k]) de(dy, () => dessinePuits(c, P[k], t, v, dy, k === g.i));
  let lance = 0, rate = 0;                                // décollage final
  if (fin) { const u = g.pt - 0.45; if (u > 0) { if (b.manque) rate = u < 0.9 ? Math.sin(u / 0.9 * Math.PI) * (20 + 210 * (b.n / b.cap) ** 3) : 0; else lance = 1500 * u * u * (0.35 + u); } }
  if (g.tient && g.ph === 'jeu' && a.n) { c.fillStyle = CREME; for (let y = TRAPPE + 6 + (t * 40) % 13; y < 276; y += 13) { c.globalAlpha = 0.85 * (1 - (y - TRAPPE) / 130); rond(c, a.x, y, 2.6, CREME); } c.globalAlpha = 1; }
  for (let i = 0; i < g.N; i++) c.drawImage(S.b[g.C[i]], g.X[i] - 7, g.Y[i] - 7, 14, 14);
  for (const [k, dy] of vus) de(dy, () => { rampes(c); const p = P[k]; if (!p) return; for (const s of p.scies) { s.x ??= s.a; scie(c, s, t); } if (p.octo) dessineOctave(c, p.octo, t); for (const o of p.portes) dessinePorte(c, o, t, k < g.i || k === g.i && desc && g.pt > 0.7); for (const o of p.sacs) dessineSac(c, o, t); });
  // Pépin flotte sur ses billes, puis plonge dans la cuve du dessous
  const surf = q => 3 - 13 * clamp(q.vu / q.cap, 0, 1) - 7 * clamp(Math.ceil((q.vu / q.cap - 1) * 10), 0, 4), saute = g.ph === 'bilan' || fin, u = saute ? clamp(g.pt / 0.45, 0, 1) : 0, ici = desc ? b : a, yh = q => HAUT + q.k * PAS - cam;
  if (!saute) heros(c, ici.x, yh(ici) + surf(ici) + Math.sin(t * 3) * 1.5 - 4, t, { mood: g.ouvert || desc ? 'joie' : a.n ? 'ok' : 'peur', flap: g.ouvert && a.n ? 0.5 + 0.5 * Math.sin(t * 14) : 0, a: clamp((g.cible - ici.x) * 0.006, -0.4, 0.4) });
  for (const q of g.cuves) { const y = yh(q); if (y > v.y0 - 90 && y < v.y1 + 20) {
    const m = q === b && fin ? lance + rate : 0; if (m || q === b && fin && g.pt > 0.45 && !b.manque) { for (const s of [-28, 0, 28]) { const L = (b.manque ? 14 : 46) * (0.7 + 0.5 * Math.random()); c.fillStyle = ROUGE; c.beginPath(); c.moveTo(q.x + s - 11, y - m + 80); c.lineTo(q.x + s, y - m + 80 + L); c.lineTo(q.x + s + 11, y - m + 80); c.fill(); c.fillStyle = JAUNE; c.beginPath(); c.moveTo(q.x + s - 6, y - m + 80); c.lineTo(q.x + s, y - m + 80 + L * 0.6); c.lineTo(q.x + s + 6, y - m + 80); c.fill(); } }
    if (saute && q === b && u >= 1) heros(c, b.x, y - m + surf(b) - 10 - 14 * Math.abs(Math.sin(g.pt * 9)), t, { mood: fin && b.manque ? 'peur' : 'joie', flap: 1 });
    dessineCuve(c, q, y - m, t, g, q.k === g.i && !desc || desc && q === b); } }
  if (saute && u < 1) heros(c, lerp(a.x, b.x, u), lerp(HAUT + 20, BAS - 6, u * u) - 60 * Math.sin(u * Math.PI) * (1 - u), t, { mood: 'joie', flap: 1, a: u * TAU });
  if (an) { const k = an.t < 0.18 ? back(an.t / 0.18) : an.d - an.t < 0.2 ? (an.d - an.t) / 0.2 : 1; if (k > 0.02) { const s = Math.min(27, 450 / an.s.length); label(c, an.s, 200, 500 - off, s * k, CREME); } }
}
