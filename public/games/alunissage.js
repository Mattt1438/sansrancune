// Alunissage : six livraisons d'affilée en descendant jusqu'au centre de la lune. Un côté pousse et penche, le milieu (ou les deux pouces) pousse droit.
// Monde : x de 0 à 400, y vers le bas, une salle tous les PITCH px. La caméra est fixe dans chaque salle et glisse à la suivante.
import { W, TAU, clamp, lerp, ease, back, nf, light, dark, mix, Fx, label } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#1b1035', PITCH = 640, SOL = 610, DALLE = 90, HW = 57;                    // sol de la salle, épaisseur de roche entre deux salles, demi-largeur de la trappe
// Réglages mesurés au robot (test/bots/alunissage-robots.mjs) : tout bouge ensemble, remesurer avant de toucher.
export const P = {
  r: 22, g: 168, droit: 400, cote: 352, lean: 0.5, kLean: 11, air: 0.75,               // vol
  plume: 42, dur: 185, mur: 240,                                                       // chocs : parfait en dessous, casse au-dessus
  fuite: 6, soif: 4, max: 80, vent: 200, jet: 620, noie: 16,                           // réservoir (% par seconde), fin de service, rafales, geyser, eau dans le moteur
  base: 15, doux: 95, centre: 50, plein: 50, coque: 100, goutte: 15, trio: 60, porte: 150,   // points
};
const Z = {
  surface: { back: '#d9dcef', far: '#c5cae6', mid: '#aeb4da', rock: '#8a8fc2', deep: '#6f73ab', top: '#ffffff' },
  mobile: { back: '#ffb277', far: '#ffa05f', mid: '#ee8049', rock: '#a5445c', deep: '#7f2f50', top: '#ffdca6' },
  vent: { back: '#8fded0', far: '#77cfc1', mid: '#4fb3a8', rock: '#1f7a80', deep: '#135c68', top: '#e0fff0' },
  geyser: { back: '#ff9db2', far: '#f98ba4', mid: '#e8698c', rock: '#8c2f63', deep: '#6b1f52', top: '#ffdbe4' },
  lac: { back: '#7f9bff', far: '#6f8cf5', mid: '#5673e2', rock: '#30358f', deep: '#23266f', top: '#b5dcff' },
  coeur: { back: '#ffd44f', far: '#ffc62e', mid: '#f7ae1c', rock: '#f08d1a', deep: '#d6720f', top: '#e0352c' },
};
// Une salle : corniches (d = avancée depuis le mur), pilier pendu (pic), cibles, trappe (h). Dessinée à l'endroit, retournée au hasard du jour.
const PLAN = {
  surface: { g: [{ y: 505, d: 180 }], r: [{ y: 400, d: 112 }], pads: [{ x: 106, y: 505, w: 134, m: 1 }, { x: 336, y: 400, w: 52, m: 2 }], h: 238 },
  mobile: { g: [], r: [{ y: 510, d: 142 }], pads: [{ x: 322, y: 510, w: 104, m: 2 }, { x: 142, y: 372, w: 62, m: 3, k: 'mobile', amp: 58, per: 5.6 }], h: 136 },
  vent: { g: [{ y: 400, d: 146 }], r: [{ y: 455, d: 98 }], pads: [{ x: 84, y: 400, w: 104, m: 2 }, { x: 341, y: 455, w: 42, m: 3 }], h: 264, vent: [310, 465], raf: { per: 4.2, dur: 1.3 } },
  geyser: { g: [{ y: 415, d: 138 }], r: [{ y: 222, d: 90 }], pads: [{ x: 82, y: 415, w: 100, m: 2 }, { x: 340, y: 222, w: 44, m: 3 }], h: 258, jet: { per: 3.3, dur: 1.5 }, pic: [190, 14, 190, 200, 196, 284, 206, 300, 216, 284, 223, 200, 236, 14] },
  lac: { g: [], r: [{ y: 360, d: 132 }], pads: [{ x: 324, y: 360, w: 100, m: 2 }, { x: 92, y: 476, w: 36, m: 4, k: 'baleine', amp: 52, per: 3.7 }], h: 212, eau: 505 },
  coeur: { g: [{ y: 335, d: 134 }], r: [{ y: 485, d: 100 }], pads: [{ x: 78, y: 335, w: 100, m: 2 }, { x: 341, y: 485, w: 40, m: 3 }, { x: 214, y: 520, w: 46, m: 5, k: 'octave', amp: 38, per: 4 }], h: 0 },
};
const ov = (c, x, y, rx, ry, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), r, 0, TAU); c.fill(); };
const poly = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const hash = n => { n = Math.imul(n ^ n >>> 15, 2246822519) ^ n * 374761393; n = Math.imul(n ^ n >>> 13, 3266489917); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const mod = (a, b) => (a % b + b) % b;

/* ---------- Terrain ---------- */
function monde(r) {
  const ordre = ['surface', ...r.shuffle(['mobile', 'vent']), 'lac', 'coeur']; ordre.splice(r.int(2, 3), 0, 'geyser');   // jamais juste après la surface : il lui faut une entrée sur le côté
  const cargos = ['pepin', 'vache', 'colis', ...r.shuffle(['pepin', 'vache']), 'colis'], salles = [];
  ordre.forEach((nom, i) => {
    const p = PLAN[nom], tire = r() < 0.5, flip = nom === 'geyser' ? salles[i - 1].hx > W / 2 : i > 0 && tire, mx = x => flip ? W - x : x, Y = i * PITCH, F = Y + SOL, T = Y + SOL - PITCH + DALLE;
    const hx = p.h && mx(p.h + r.range(-6, 6)), avant = salles[i - 1]?.hx, tops = [];
    const s = { i, nom, z: Z[nom], cargo: cargos[i], flip, Y, F, T, hx, pads: [], vent: 0, open: 0, ouvert: false, tops };
    const dy = [...p.g, ...p.r].map(() => Math.round(r.range(-12, 12)));
    const bord = (l, dir, o) => {                    // profil d'une paroi, du plafond à la trappe ; d = distance au bord de l'écran
      const X = d => dir < 0 ? d : W - d, q = [], mur = () => r.range(20, 34), put = (d, y) => q.push([X(d), y]), top = (d0, d1, y) => tops.push(dir < 0 ? [d0, d1, y, 1] : [W - d1, W - d0, y, -1]);
      let y;
      if (i) { const e = dir < 0 ? avant - HW : W - avant - HW; put(e, T - DALLE / 2 - 2); put(e, T - 6); put(e - 8, T); put(44, T + 8); put(mur(), T + 34); y = T + 34; } else { put(-300, Y + 250); put(-60, Y + 330); y = Y + 330; }
      l.forEach((c, k) => {
        const h = c.y + dy[o + k];
        while (y < Y + h - 90) put(mur(), y += r.range(46, 70));
        put(26, Y + h); put(c.d, Y + h); put(c.d - 3, Y + h + 14); put(c.d * 0.62, Y + h + 38); put(30, Y + h + 74); top(-120, c.d, Y + h); y = Y + h + 74;
      });
      while (y < F - 60) put(mur(), y += r.range(40, 60));
      if (hx) { const e = dir < 0 ? hx - HW : W - hx - HW; put(28, F); put(e, F); put(e, F + DALLE / 2); top(-120, e, F); } else { put(28, F); if (dir < 0) { put(W + 60, F); put(W + 60, F + 800); top(-120, W + 120, F); } }   // la dernière salle a un sol plein, d'un seul tenant
      return q;
    };
    const a = bord(flip ? p.r : p.g, -1, flip ? p.g.length : 0), b = bord(flip ? p.g : p.r, 1, flip ? 0 : p.g.length);
    s.gauche = a; s.droite = b;
    p.pads.forEach((d, k) => {
      const cote = d.k ? null : p.g.some(c => c.y === d.y) ? p.g.findIndex(c => c.y === d.y) : p.g.length + p.r.findIndex(c => c.y === d.y);
      const o = { ...d, id: k, s: i, x: mx(d.x), y: Y + d.y + (cote == null ? Math.round(r.range(-10, 10)) : dy[cote]), ph: r() * TAU, vx: 0, vy: 0, hit: 9, fait: false };
      o.x0 = o.x; o.y0 = o.y; o.rr = { mobile: 9, baleine: 36, octave: 34 }[d.k] || 0; o.l = { mobile: d.w / 2 - 2, baleine: 28, octave: 0 }[d.k] || 0; s.pads.push(o);
    });
    if (p.vent) { s.vent = flip ? 1 : -1; s.vy0 = Y + p.vent[0]; s.vy1 = Y + p.vent[1]; s.raf = { ...p.raf, ph: r() * p.raf.per }; }
    if (p.jet) s.jet = { ...p.jet, x: hx, ph: r() * p.jet.per };
    if (p.eau) s.eau = Y + p.eau;
    s.pic = []; for (let k = 0; p.pic && k < p.pic.length; k += 2) s.pic.push([mx(p.pic[k]), Y + p.pic[k + 1]]);      // pilier pendu au plafond : la petite cible du geyser se prend par en dessous
    const seg = q => q.slice(1).map((e, k) => [...q[k], ...e]); s.segs = [...seg(a), ...seg(b), ...seg(s.pic)];
    s.gouttes = tops.flatMap(([x0, x1, y], k) => { const l = []; for (let x = Math.max(-90, x0) + 14; x < Math.min(490, x1) - 16; x += 34 + 40 * hash(i * 97 + k * 31 + x | 0)) l.push([x, y, 14 + 16 * hash(x * 7 + k | 0), 8 + 12 * hash(x * 13 + i | 0)]); return l; });
    salles.push(s);
  });
  return salles;
}

/* ---------- Personnages et objets (centrés sur 0,0) ---------- */
function vache(c, t, { ko = false, saut = 0 } = {}) {                                  // vache lunaire, environ 44 px de large
  const q = Math.sin(t * 5) * 3, cl = Math.sin(t * 1.7) > 0.97;
  for (const [x, k] of [[-13, 1], [-5, -1], [5, 1], [12, -1]]) line(c, '#d5d2ea', 6, x, 8, x + (saut ? k * 5 : 0), 19); for (const [x, k] of [[-13, 1], [-5, -1], [5, 1], [12, -1]]) line(c, INK, 6, x + (saut ? k * 5 : 0), 19, x + (saut ? k * 5 : 0), 20);
  line(c, '#ffffff', 3, -18, 0, -25, 4 + q, -24, 12 + q); ov(c, -24, 13 + q, 3.4, 4, INK);
  rr(c, -20, -8, 38, 20, 10, '#d5d2ea'); rr(c, -20, -9, 38, 17, 9, '#ffffff'); ov(c, -10, -3, 6.5, 5, INK, 0.3); ov(c, 4, 4, 5, 3.4, INK); ov(c, -2, 12, 5, 3, '#ff9db2');
  c.save(); c.translate(18, -11 + Math.sin(t * 3) * 0.8); line(c, '#ffdca6', 4, -6, -9, -9, -14); line(c, '#ffdca6', 4, 6, -9, 9, -14); ov(c, -11, -5, 5, 3, '#ffffff', 0.4); ov(c, 11, -5, 5, 3, INK, -0.4);
  rr(c, -9, -10, 18, 19, 8, '#ffffff'); ov(c, 0, 6, 9, 6, '#ff9db2'); ov(c, -3, 6, 1.4, 1.9, '#a5445c'); ov(c, 3, 6, 1.4, 1.9, '#a5445c');
  if (ko) for (const x of [-4, 4]) { line(c, INK, 1.8, x - 2, -5, x + 2, -1); line(c, INK, 1.8, x + 2, -5, x - 2, -1); } else for (const x of [-4, 4]) ov(c, x, -3, 1.9, cl ? 0.4 : 2.7, INK);
  c.strokeStyle = '#ffffff'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, -2, 17, 0, TAU); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, -2, 13, 3.5, 4.3); c.stroke(); c.restore();
}
function colis(c, { ouvert = 0, ko = false, t = 0 } = {}) {
  if (ko) { poly(c, '#b9793f', -17, 16, -20, 4, -8, 7, 2, 0, 9, 7, 19, 3, 17, 16); poly(c, '#d99a58', -17, 16, -14, 8, -3, 10, 6, 6, 17, 16); line(c, '#ffffff', 2.5, -6, 2, -11, -6); line(c, '#ffffff', 2.5, 6, 1, 10, -8); ov(c, -2, -3, 4, 2.6, '#8fded0', 0.5); return; }
  if (ouvert) {                                                                         // un diable à ressort : le client avait commandé un canard
    const h = 26 + Math.sin(t * 9) * 4 * Math.exp(-t * 0.6), y = 2 - h * ease(ouvert), x = Math.sin(t * 7) * 5 * Math.exp(-t * 0.5);
    for (let i = 0; i < 5; i++) line(c, '#8a8fc2', 2.6, lerp(0, x, i / 5) - 6, lerp(4, y + 6, i / 5), lerp(0, x, (i + 1) / 5) + 6, lerp(4, y + 6, (i + 0.6) / 5));
    ov(c, x - 3, y + 1, 12, 8.5, '#ffd23f'); poly(c, '#ffd23f', x - 13, y, x - 20, y - 7, x - 8, y - 5); ov(c, x + 5, y - 9, 8, 7.6, '#ffe06a'); poly(c, '#ff8a2b', x + 11, y - 11, x + 20, y - 8, x + 11, y - 5); ov(c, x + 7, y - 11, 1.8, 2.6, INK); ov(c, x - 4, y + 1, 6, 4, '#f5b91f', 0.3);
  }
  rr(c, -16, -10, 32, 27, 4, '#b9793f'); rr(c, -16, -10, 32, 22, 4, '#d99a58'); if (!ouvert) { c.fillStyle = '#ffe9c4'; c.fillRect(-3, -10, 6, 22); } else { poly(c, '#e8b478', -16, -9, -25, -15, -20, -18, -9, -9); poly(c, '#e8b478', 16, -9, 25, -15, 20, -18, 9, -9); }
  c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-11, -4, 11, 13, 2); c.fill(); poly(c, '#e8481f', -9, -2, -2, -2, -4, 3, -7, 3); line(c, '#e8481f', 1.5, -5.5, 3, -5.5, 6.5); line(c, '#e8481f', 1.5, -8, 6.7, -3, 6.7);     // étiquette « verre »
}
const TENUES = ['#ff7a1a', '#7a4fe0', '#1fa58f', '#2f7bff', '#e0407a', '#ff7a1a'];
function passager(c, q, t) {                                                           // une livraison faite : elle sort et s'installe
  const u = clamp(q.t / 0.45, 0, 1), h = Math.sin(u * Math.PI) * 26, fete = q.fete ? Math.abs(Math.sin(t * 7 + q.i)) * 13 : q.k === 'vache' && !q.ko ? Math.max(0, Math.sin(q.t * 2.6)) ** 4 * 15 : q.t < 2.4 && !q.ko ? Math.abs(Math.sin(q.t * 8)) * 5 : 0;
  c.save(); c.translate(lerp(q.x0, q.x1, u), lerp(q.y0, q.y1, u) - h - fete); const sg = q.sens; if (u < 1) c.rotate((1 - u) * -0.5 * sg); if (q.ko && q.t < 1.6) c.rotate(Math.sin(q.t * 9) * 0.12);
  if (q.k === 'pepin') { c.scale(0.86, 0.86); c.translate(0, -25); pepin(c, { mood: q.ko ? 'ko' : q.t < 3 || q.fete ? 'joie' : 'ok', flap: q.ko ? 0 : q.fete || q.t < 2.4 ? Math.abs(Math.sin(t * 9 + q.i)) : 0.55 + 0.45 * Math.sin(t * 5), t: t + q.i, suit: TENUES[q.i] }); }
  else if (q.k === 'vache') { c.scale(-sg * 0.86, 0.86); c.translate(0, -23); vache(c, t + q.i, { ko: q.ko && q.t < 5, saut: h > 4 || fete > 2 ? 1 : 0 }); }
  else { c.scale(0.9, 0.9); c.translate(0, -17); colis(c, { ko: q.ko, ouvert: clamp((q.t - 0.55) / 0.25, 0, 1), t: Math.max(0, q.t - 0.55) }); }
  c.restore();
}
// La capsule : ventre à (0,0), patins à y = 24. coque : morceaux restants.
function capsule(c, { t = 0, coque = 3, feu = 0, pli = 0, cargo = null, i = 0, peur = 0, tenue = 0, ko = false, vue = 0, sortie = 1 } = {}) {
  if (feu) for (const s of [-1, 1]) {                                                  // la flamme du côté qui pousse est la plus longue
    const f = clamp(1 + s * -tenue * 0.75, 0.25, 1.7) * (0.85 + 0.15 * Math.sin(t * 71 + s) + 0.1 * Math.sin(t * 113)) * feu, x = s * 21, L = feu < 1 ? 8 : 16 + 30 * f, l = 4.4 + 3.6 * f;
    for (const [k, col] of [[1, '#ff5a2b'], [0.72, '#ffc02e'], [0.4, '#ffffff']]) { c.fillStyle = col; c.beginPath(); c.moveTo(x - l * k, 14); c.quadraticCurveTo(x - l * k * 1.3, 14 + L * 0.5 * k, x, 14 + L * k); c.quadraticCurveTo(x + l * k * 1.3, 14 + L * 0.5 * k, x + l * k, 14); c.closePath(); c.fill(); }
  }
  for (const s of [-1, 1]) { const y = 24 - pli * 7, x = s * (15 + pli * 5); line(c, '#4a4678', 4, s * 9, 8, x, y - 3); ov(c, x, y - 1.5, 7.5, 3, INK); ov(c, x - 1, y - 2.5, 6, 2, '#8a8fc2'); }
  for (const s of [-1, 1]) {
    const nu = s < 0 ? coque < 2 : coque < 1; rr(c, s * 21 - 5, 7, 10, 8, 2, '#3a3566');
    if (nu) { rr(c, s * 21 - 3.5, -9, 7, 17, 3, '#8a8fc2'); line(c, '#ffc02e', 2, s * 21 - 3, -9, s * 21 + 4, -13, s * 21 - 3, -16, s * 21 + 3, -20); }
    else { rr(c, s * 21 - 7, -13, 14, 23, 6, '#b8300f'); rr(c, s * 21 - 7, -13, 11, 21, 5.5, '#e8481f'); rr(c, s * 21 - 5, -9, 3, 10, 1.5, '#ff9b77'); }
  }
  if (coque > 2) { line(c, '#4a4678', 2.6, 6, -18, 11 + pli * 3, -31); ov(c, 11 + pli * 3, -32, 4, 4, Math.sin(t * 6) > 0 ? '#ffe14d' : '#e8481f'); } else line(c, '#4a4678', 2.6, 6, -18, 8, -23, 13, -21);
  ov(c, 0, -1, 21, 20, '#b9bce0'); c.save(); c.beginPath(); c.ellipse(0, -1, 21, 20, 0, 0, TAU); c.clip(); ov(c, -3, -4, 20.5, 19.5, '#ffffff'); c.fillStyle = '#e8481f'; c.fillRect(-22, 10, 44, 4.5);
  if (coque < 3) { line(c, '#8a8fc2', 2, 9, -21, 6, -14, 12, -11, 9, -6); } if (coque < 2) { c.save(); c.translate(-11, 7); c.rotate(-0.5); rr(c, -8, -3, 16, 6, 3, '#ffc9a0'); rr(c, -3, -3, 6, 6, 1, '#ffb07a'); c.restore(); } c.restore();
  ov(c, 0, -3, 14.5, 14, '#4a4678'); ov(c, 0, -3, 12.4, 12, '#2a2558'); c.save(); c.beginPath(); c.ellipse(0, -3, 12.4, 12, 0, 0, TAU); c.clip();
  if (cargo && sortie > 0) {
    c.translate(vue * 3, (1 - sortie) * 26);
    if (cargo === 'pepin') { c.translate(-0.6, 5); c.scale(0.72, 0.72); pepin(c, { mood: ko ? 'ko' : peur ? 'peur' : 'ok', flap: peur, t, suit: TENUES[i] }); }
    else if (cargo === 'vache') { c.translate(-14, 5); c.scale(0.78, 0.78); vache(c, t, { ko }); }
    else { c.translate(0, 0); c.rotate(vue * 0.4); c.scale(0.62, 0.62); colis(c); }
  }
  c.restore(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.arc(0, -3, 9.6, 3.5, 4.5); c.stroke();
}
function baleine(c, t, { o = 0, sec = false } = {}) {                                 // dos à y = 0, tournée vers la droite
  const q = Math.sin(t * 2.6) * (sec ? 3 : 7);
  poly(c, '#4147a8', -62, 28, -88, 2 + q, -98, -9 + q, -80, -9 + q, -76, 2 + q, -66, -10 + q, -54, -8 + q, -60, 8, -42, 14); c.fillStyle = '#3a3f9c'; c.beginPath(); c.moveTo(-64, 32); c.bezierCurveTo(-52, 0, -28, 0, 10, 0); c.bezierCurveTo(56, 0, 66, 18, 64, 42); c.bezierCurveTo(62, 72, 24, 78, -8, 76); c.bezierCurveTo(-42, 72, -62, 54, -64, 32); c.fill();
  c.save(); c.clip(); ov(c, -2, 24, 60, 26, '#5159c4'); ov(c, 14, 78, 62, 26, '#cfe0ff'); for (let i = 0; i < 5; i++) line(c, '#9fb6ee', 2, -26 + i * 16, 60 + Math.abs(i - 2), -30 + i * 16, 80); ov(c, -26, 12, 10, 4, '#6a73dc', -0.25); c.restore();
  ov(c, 40, 30, 6.4, sec ? 7.4 : 6.4, '#ffffff'); ov(c, 41.5, 30 + (sec ? -1 : 0.6), 3, 3.4, INK); if (!sec && Math.sin(t * 1.1) > 0.96) rr(c, 33, 24, 14, 12, 6, '#5159c4'); ov(c, 32, 41, 5, 3, '#ff9db2'); c.strokeStyle = INK; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); if (sec) c.arc(53, 49, 4, 0, TAU); else c.arc(50, 40, 9, 0.35, 1.9); c.stroke();
  c.save(); c.translate(-4, 52); c.rotate(0.5 + q * 0.03); ov(c, -8, 6, 17, 7, '#30358f', 0.3); c.restore();
  if (o) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const u = (t * 2.4 + k / 4) % 1; ov(c, 34 + s * u * 26, -52 * o * Math.sin(u * 2.6), 5 * (1 - u * 0.5), 6 * (1 - u * 0.5), k % 2 ? '#ffffff' : '#9fe9ff'); }
}
// Bibelots du fond, peints dans la teinte de la salle : toujours plus pâles que la roche, jamais confondus avec elle.
function fond(c, s, t, px, view) {
  const { z, Y, nom } = s, x0 = view.x0 - 20, x1 = view.x1 + 20, w = x1 - x0, T = s.i ? s.T - 46 : view.y0 - 700, m = s.flip ? -1 : 1;
  c.fillStyle = z.back; c.fillRect(x0, T, w, s.F + 47 - T);
  c.save(); c.translate(s.flip ? W : 0, Y); c.scale(m, 1); const a = px * -5 * m, b = px * -11 * m;
  if (nom === 'surface') {
    ov(c, 292 + a * 0.5, 225, 178, 178, light(z.back, 0.28)); ov(c, 292 + a * 0.5, 225, 118, 118, light(z.back, 0.5));
    for (let i = 0; i < 34; i++) { const x = hash(i * 3) * 520 - 60, y = -90 + hash(i * 7) * 420; ov(c, x, y, 1 + hash(i) * 1.6, 1 + hash(i) * 1.6, '#ffffff'); }
    ov(c, 292 + a * 0.5, 225, 66, 66, '#3f8fe0'); c.save(); c.beginPath(); c.arc(292 + a * 0.5, 225, 66, 0, TAU); c.clip(); const r = (t * 5) % 190; for (const o of [-190, 0]) { ov(c, 262 + r + o, 200, 30, 20, '#6fd08c', 0.4); ov(c, 300 + r + o, 248, 22, 26, '#6fd08c'); ov(c, 345 + r + o, 205, 24, 12, '#6fd08c'); ov(c, 280 + r + o, 232, 34, 5, '#ffffff'); ov(c, 330 + r + o, 190, 26, 5, '#ffffff'); } c.fillStyle = 'rgba(38,32,72,.2)'; c.beginPath(); c.arc(292 + a * 0.5, 225, 66, 0, TAU); c.arc(276 + a * 0.5, 212, 70, 0, TAU, true); c.fill(); c.restore();
    c.fillStyle = z.far; c.beginPath(); c.moveTo(-90, 640); for (let x = -90; x <= 500; x += 10) c.lineTo(x, 400 + a - 34 * Math.sin(x * 0.014 + 1) - 14 * Math.sin(x * 0.041)); c.lineTo(500, 640); c.fill();
    c.save(); c.translate(120 + a, 360); ov(c, 0, 10, 34, 30, light(z.far, 0.45)); rr(c, -40, 6, 80, 30, 6, z.mid); for (let i = 0; i < 4; i++) rr(c, -30 + i * 17, 14, 9, 9, 3, Math.sin(t * 1.3 + i * 2) > -0.6 ? '#ffe9a0' : z.far); line(c, z.mid, 4, 0, -20, 0, -46); ov(c, 0, -48, 4, 4, Math.sin(t * 4) > 0 ? '#e8481f' : z.mid); c.restore();
    c.fillStyle = z.mid; c.beginPath(); c.moveTo(-90, 700); for (let x = -90; x <= 500; x += 10) c.lineTo(x, 470 + b * 0.6 + 40 * Math.cos(x * 0.016) - 10 * Math.sin(x * 0.05)); c.lineTo(500, 700); c.fill();
    for (const [x, y, q] of [[200, 520, 22], [236, 566, 15], [170, 580, 12]]) { ov(c, x, y, q, q * 0.36, dark(z.mid, 0.13)); ov(c, x, y + 2, q * 0.86, q * 0.26, light(z.mid, 0.14)); }
  } else if (nom === 'mobile') {
    for (const [x, y, q, v] of [[86, 250, 74, 0.25], [196, 196, 44, -0.42], [330, 300, 60, 0.31]]) { c.save(); c.translate(x + a, y); c.rotate(t * v); c.fillStyle = z.far; c.beginPath(); for (let i = 0; i < 20; i++) { const k = i * TAU / 20; for (const [o, r] of [[-0.09, i % 2 ? 1 : 0.84], [0.09, i % 2 ? 1 : 0.84]]) c.lineTo(Math.cos(k + o) * q * r, Math.sin(k + o) * q * r); } c.fill(); ov(c, 0, 0, q * 0.6, q * 0.6, z.back); for (let i = 0; i < 3; i++) { c.rotate(TAU / 6); line(c, z.far, q * 0.16, -q * 0.62, 0, q * 0.62, 0); } ov(c, 0, 0, q * 0.2, q * 0.2, z.mid); c.restore(); }
    for (const x of [118, 288]) { line(c, z.mid, 11, x + b, 60, x + b, 620); line(c, light(z.mid, 0.18), 3, x + b - 3, 60, x + b - 3, 620); } for (const y of [150, 330, 510]) { line(c, z.mid, 9, 118 + b, y, 288 + b, y); line(c, z.mid, 6, 118 + b, y, 288 + b, y + 180); }
    for (const [x, k] of [[160, 0], [250, 1]]) { const y = 158 + Math.sin(t * 1.4 + k * 2) * 3; line(c, INK, 2, x + b, 150, x + b, y + 14); ov(c, x + b, y + 24, 22, 22, light(z.back, 0.35)); rr(c, x + b - 7, y + 12, 14, 7, 3, INK); ov(c, x + b, y + 24, 8, 9, '#fff3b0'); }
  } else if (nom === 'vent') {
    c.save(); c.translate(236 + a, 300); ov(c, 0, 0, 112, 112, z.far); ov(c, 0, 0, 96, 96, dark(z.far, 0.12)); c.rotate(s.tour || 0); for (let i = 0; i < 5; i++) { c.rotate(TAU / 5); c.fillStyle = light(z.far, 0.32); c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(50, -46, 88, -14); c.quadraticCurveTo(60, 8, 0, 10); c.fill(); } ov(c, 0, 0, 20, 20, z.mid); ov(c, -4, -5, 8, 7, light(z.mid, 0.4)); c.restore();
    c.strokeStyle = z.mid; c.lineWidth = 6; c.beginPath(); c.arc(236 + a, 300, 112, 0, TAU); c.stroke(); line(c, z.mid, 5, 124 + a, 300, 348 + a, 300); line(c, z.mid, 5, 236 + a, 188, 236 + a, 412);
    for (let i = 0; i < 6; i++) { const x = 60 + i * 56 + b, h = 34 + hash(i + 5) * 46, q = -4 - Math.abs(s.air || 0) * (12 + Math.sin(t * (s.air < 0 ? 26 : 9) + i) * (s.air < 0 ? 12 : 6)); c.strokeStyle = z.mid; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, 616); c.quadraticCurveTo(x, 600 - h * 0.6, x + q, 606 - h); c.stroke(); ov(c, x + q, 604 - h, 12, 8, light(z.mid, 0.25), q * 0.02); }
  } else if (nom === 'geyser') {
    for (const [x, y, h, r] of [[60, 330, 120, -0.3], [96, 360, 86, 0.1], [300, 290, 130, 0.25], [340, 330, 90, 0.5], [214, 560, 110, 0.06], [180, 580, 80, -0.24], [252, 580, 90, 0.35]]) { c.save(); c.translate(x + a, y); c.rotate(r); poly(c, z.far, -17, 0, -17, -h, 0, -h - 22, 17, -h, 17, 0); poly(c, light(z.far, 0.3), -17, 0, -17, -h, 0, -h - 22, -4, 0); c.restore(); }
    if (!s.livre) for (let i = 0; i < 4; i++) { const y = 540 - i * 78 - (t * 16) % 78, k = clamp((540 - y) / 60, 0, 1) * clamp((y - 215) / 60, 0, 1); c.globalAlpha = k * 0.9; line(c, light(z.back, 0.55), 13, 236, y + 22, 258, y, 280, y + 22); c.globalAlpha = 1; }   // le geyser sert d'ascenseur
    for (let i = 0; i < 9; i++) { const u = (t * 0.16 + hash(i)) % 1, x = 40 + hash(i * 5) * 320; ov(c, x + Math.sin(t + i) * 8, 600 - u * 500, 4 + hash(i * 3) * 8, 4 + hash(i * 3) * 8, light(z.back, 0.35 * (1 - u))); }
  } else if (nom === 'lac') {
    ov(c, 200 + a, 250, 150, 130, light(z.back, 0.14)); ov(c, 200 + a, 250, 92, 80, light(z.back, 0.3));
    for (let i = 0; i < 9; i++) { const x = 20 + i * 46 + a, h = 60 + hash(i + 40) * 120; poly(c, z.far, x - 20, 60, x + 20, 60, x + 3, 60 + h, x - 3, 60 + h); const u = (t * 0.5 + hash(i * 9)) % 1; if (i % 3 === 1) ov(c, x, 62 + h + u * u * 420, 2.4, 4, '#ffffff'); }
    for (let i = 0; i < 6; i++) { const x = 46 + i * 66 + b, h = 60 + hash(i + 80) * 80; poly(c, z.mid, x - 34, 620, x - 8, 560 - h, x + 8, 560 - h, x + 34, 620); }
    for (const [x, y, k] of [[196, 200, 0], [250, 250, 2], [160, 280, 4]]) ov(c, x + Math.sin(t * 0.7 + k) * 14, y + Math.cos(t * 0.9 + k) * 10, 3.4, 3.4, '#fff6b8');
  } else {
    for (let i = 0; i < 15; i++) { const x = 20 + hash(i * 11 + 2) * 360 + (i % 2 ? a : b), y = 90 + hash(i * 17 + 4) * 480, r = 12 + hash(i * 23) * 30; ov(c, x, y, r, r * 0.92, i % 2 ? z.far : z.mid); ov(c, x + 2, y + 4, r * 0.86, r * 0.76, dark(i % 2 ? z.far : z.mid, 0.08)); }
    const u = Math.sin(t * 0.9); if (u > 0) { c.save(); c.translate(118 + a, 236); c.beginPath(); c.arc(0, 0, 25, 0, TAU); ov(c, 0, 0, 26, 25, dark(z.mid, 0.3)); c.beginPath(); c.arc(0, 0, 25, 0, TAU); c.clip(); c.translate(0, 34 - ease(u) * 30); ov(c, -13, -12, 9, 9, '#b9bce0'); ov(c, 13, -12, 9, 9, '#b9bce0'); ov(c, 0, 2, 17, 17, '#d5d7f0'); ov(c, -6, -2, 2.6, 3.4, INK); ov(c, 6, -2, 2.6, 3.4, INK); ov(c, 0, 5, 3, 2.4, '#ff7a8f'); c.restore(); }   // la vraie propriétaire du fromage
  }
  c.restore();
}

const FLECHES = { ArrowLeft: 60, ArrowUp: 200, ArrowRight: 340 };
export function create(env) {
  const { fx, snd, view } = env, S = monde(env.rng), w = new Fx();                     // w : effets accrochés au monde
  const g = { x: S[0].pads[0].x + 34, y: 176, vx: 0, vy: 0, a: 0, mode: 'pince', n: 0, fuel: 100, coque: 3, total: 0, t: 0, tn: 0, jetT: -9, monte: 0, pads: S[0].pads, salles: S, pad: null, sol: false, log: [], gouttes: [], prises: 0, trios: 0, portes: 0, P };
  const f = []; let pousse = 0, penche = 0, tir = false, av = 0, sq = 0, sqv = 0, cam = 0, msg = null, notes = null, gens = [], inv = 0, vide = 0, son = 0, meuh = 0, debris = [], fin = 0, cause = '', serie = 0, danger = 0, plouf = 0, bouge = 0, para = 0, morte = false, secoue = 0, leve = 0, hors = 0, grace = 1; const touches = new Set();
  const say = (s, col = '#ffffff', size = 27) => { msg = { s, col, size, t: 0 }; };    // une seule annonce à la fois
  const salle = () => S[g.n];

  /* ---------- Doigts : on suit chaque doigt au plus proche, la poussée vise leur moyenne ---------- */
  const proche = x => { let b = 0; for (let i = 1; i < f.length; i++) if (Math.abs(f[i] - x) < Math.abs(f[b] - x)) b = i; return b; };
  function vise() { const l = [...f, ...touches]; if (!l.length) { pousse = 0; return; } const m = l.reduce((a, b) => a + b) / l.length - W / 2, k = Math.abs(m); pousse = 1; penche = Math.sign(m) * clamp((k - 34) / 62, 0, 1); }
  function down(x) {
    if (g.mode === 'fini') return;
    if (f.length && Math.abs(f[proche(x)] - x) < 110) f[proche(x)] = x; else if (f.length < 2) f.push(x); else f[proche(x)] = x;
    vise(); if (g.mode === 'pince') lache();
  }
  const move = x => { if (f.length) { f[proche(x)] = x; vise(); } }, up = () => { f.length = 0; vise(); }, lift = x => { if (f.length > 1) f.splice(proche(x), 1); vise(); };   // lift : un doigt se lève, un autre reste posé
  // Une flèche tenue vaut un doigt posé.
  function key(k) { const x = FLECHES[k]; if (!x || g.mode === 'fini') return false; touches.add(x); vise(); if (g.mode === 'pince') lache(); return true; }
  function keyUp(k) { touches.delete(FLECHES[k]); vise(); }
  const rien = () => { f.length = 0; touches.clear(); vise(); };
  function lache() { g.mode = 'vol'; leve = 0.001; snd.tone(700, 0.12, { type: 'square', v: 0.05, to: 300 }); snd.noise(0.2, { v: 0.08, f: 900 }); w.burst(g.x, g.y - 30, '#ffffff', 8, { sp: 110, g: 0, life: 0.4 }); }

  /* ---------- Chocs ---------- */
  function casse(x, y, pourquoi) {                                                     // à sec, on ne pouvait plus freiner : le conseil le dit
    if (inv > 0 || morte) return false; if (g.fuel <= 0) pourquoi = 'Garde du carburant.'; inv = 1; serie = 0;
    if (!g.n && grace) { grace = 0; say(pourquoi, '#ffffff', 24); fx.shake(7); env.vib(30); snd.thud(0.3); w.burst(x, y, S[0].z.top, 12, { sp: 180, up: 60 }); return true; }   // le tout premier choc ne coûte rien
    g.coque--; cause = pourquoi; secoue = 0.9; g.log.push([g.t, pourquoi, salle().nom, salle().livre ? 1 : 0, x | 0, y - salle().Y | 0]);
    fx.shake(12); fx.freeze(0.07); env.vib([40, 30, 60]); snd.thud(0.4); snd.noise(0.35, { v: 0.16, f: 1600, to: 300 }); snd.tone(880, 0.3, { type: 'square', v: 0.05, to: 220 });
    w.burst(x, y, ['#ffffff', '#ff8a2b', '#8a8fc2'], 18, { sp: 260, up: 90 }); w.ring(x, y, '#ffffff', 10, 70, 0.3, 10);
    debris.push({ k: g.coque, x: g.x, y: g.y - 10, vx: (Math.random() - 0.5) * 220, vy: -260, a: 0, om: (Math.random() - 0.5) * 16, t: 0 });
    if (g.coque <= 0) boum(); else say(pourquoi, '#ffffff', 24); return true;
  }
  function boum() {
    morte = true; g.mode = 'fini'; fin = 0; para = 0; rien(); fx.shake(18); fx.freeze(0.09); snd.noise(0.8, { v: 0.22, f: 500, to: 90 }); snd.tone(120, 0.7, { v: 0.3, to: 36 });
    w.burst(g.x, g.y, ['#ffe14d', '#ff8a2b', '#ffffff', '#e8481f'], 46, { sp: 380, r: 8, up: 80, life: 0.9 }); w.ring(g.x, g.y, '#ffffff', 12, 150, 0.5, 20);
    for (let i = 0; i < 5; i++) debris.push({ k: 3 + i, x: g.x, y: g.y, vx: (Math.random() - 0.5) * 460, vy: -160 - Math.random() * 260, a: 0, om: (Math.random() - 0.5) * 20, t: 0 });
    say(cause, '#ffffff', 26); [7, 5, 3, 0].forEach((n, i) => snd.note(n, { at: 0.35 + i * 0.13, d: 0.3 })); env.end(1.9);
  }
  function panne() { vide = 0; if (casse(g.x, g.y, 'Garde du carburant.') && !morte) { g.fuel = 60; [0, 2, 4].forEach((n, i) => snd.note(n, { at: 0.2 + i * 0.07 })); } else if (!morte) g.fuel = 30; }

  function pose(p, imp) {
    const s = salle(), k = s.cargo, choc = imp > P.dur, doux = clamp((P.dur - imp) / (P.dur - P.plume), 0, 1), cen = clamp(1.2 - Math.abs(g.x - p.x) / (p.w / 2), 0, 1), jus = clamp(g.fuel / 85, 0, 1);
    const q = (doux * P.doux + cen * P.centre + jus * P.plein) / (P.doux + P.centre + P.plein), parfait = doux > 0.88 && cen > 0.7;
    let dit = false; if (choc) { dit = casse(g.x, g.y + P.r, 'Freine plus tôt.'); if (morte) return; }
    if (!choc && parfait) env.feat?.();
    if (!choc) serie = parfait ? serie + 1 : 0; const porte = !choc && s.jet && p.id && g.t - g.jetT < 4 && g.monte > 0.45;             // le geyser l'a hissé jusqu'à la petite cible
    if (porte) g.portes++;
    const pts = Math.round(p.m * (choc ? P.base : P.base + doux ** 1.6 * P.doux + cen ** 1.6 * P.centre + jus ** 1.3 * P.plein) * (1 + 0.2 * Math.max(0, serie - 1)) * (k === 'colis' && doux < 0.5 ? 0.7 : 1)) + (porte ? P.porte : 0);
    g.total += pts; env.score(g.total); p.fait = true; g.pad = p; g.dx = g.x - p.x; g.mode = 'pose'; g.tn = 0; g.log.push([g.t, 'pose', p.m, +doux.toFixed(2), +cen.toFixed(2), +jus.toFixed(2), pts]);
    g.vx = g.vy = 0; sqv = -clamp(imp / 9, 4, 18); p.hit = 0;
    notes = { t: 0, pts, m: p.m, v: [doux, cen, jus], x: g.x, y: g.y, s: g.n, choc, n: 0 };
    if (!dit || k === 'colis') say(choc ? (k === 'colis' ? 'Fragile, on a dit…' : 'Aïe !') : porte ? 'Porté !' : parfait ? (serie > 1 ? 'Parfait, série de ' + serie : 'Une plume !') : doux < 0.35 ? 'Trop vite.' : doux > 0.6 && q > 0.72 ? 'Bien posé !' : 'Livré.', parfait && !choc ? '#ffe14d' : '#ffffff', parfait && serie < 2 ? 32 : 26);
    if (!choc) { snd.thud(0.1 + imp / 700); w.burst(g.x, g.y + P.r, s.z.top, 12, { sp: 130, r: 6, up: 20, g: 60 }); w.ring(g.x, g.y + P.r - 4, parfait ? '#ffe14d' : '#ffffff', 16, parfait ? 110 : 60, 0.45, parfait ? 14 : 8); env.vib(parfait ? 30 : 15); if (parfait) { fx.freeze(0.05); w.burst(g.x, g.y, ['#ffe14d', '#ffffff'], 20, { sp: 260, up: 120 }); } }
    const dir = p.k ? (p.k === 'mobile' ? (s.flip ? -1 : 1) : g.dx > 0 ? -1 : 1) : (p.x > W / 2) === (p.w > 80) ? 1 : -1;
    gens.push({ k, p, dx: g.dx, to: dir * (p.w / 2 + (p.k ? -9 : p.w > 80 ? 12 : 4)), t: -0.18, ko: choc, i: g.n }); s.livre = true;
    if (k === 'vache') snd.tone(choc ? 300 : 170, 0.55, { type: 'sawtooth', v: 0.08, to: choc ? 150 : 128, at: 0.2 });
    if (k === 'colis' && choc) [1900, 1500, 2300, 1300].forEach((h, i) => snd.tone(h, 0.12, { v: 0.05, at: 0.1 + i * 0.06 }));
    if (p.k === 'baleine') { snd.tone(130, 0.9, { v: 0.16, to: 330, at: 0.25 }); snd.tone(330, 0.8, { v: 0.12, to: 180, at: 1.1 }); }
    if (g.n === S.length - 1) return arrivee(p);
    const d = Math.sign(s.hx - p.x) || 1; g.gouttes = [p.y0 - s.Y < 290 ? [lerp(p.x, s.hx, 0.9), p.y0 + 30] : [lerp(p.x, s.hx, 0.55), p.y0 - 50], [s.hx + d * 44, lerp(p.y0, s.F, 0.4)], [s.hx - d * 14, s.F - 14]].map(([x, y]) => ({ x, y, t: 0, pris: 0 }));   // le chemin de la trappe : deux sur la route, une au prix d'un crochet
  }
  function arrivee() {
    g.mode = 'fini'; fin = 0; rien(); const b = g.coque * P.coque; g.total += b; g.log.push([g.t, 'fin', g.coque]);
    gens.forEach((q, i) => { if (i < g.n) gens.push({ ...q, p: { x: 0, y: salle().F }, dx: [84, 124, 300, 344, 46][i], to: [84, 124, 300, 344, 46][i], t: -0.3 - i * 0.16, fete: true, ko: false }); });
    snd.win(); env.end(2.8); env.score(g.total);
  }

  function contact(nx, ny, vsx, vsy, solide) {                                          // normale vers la capsule ; vitesse du support
    const rx = g.vx - vsx, ry = g.vy - vsy, vn = rx * nx + ry * ny; if (vn >= 0 && ny > -0.75) return;
    const choc = -vn;
    if (ny < -0.75) {
      const imp = Math.max(0, choc) + 0.3 * Math.abs(rx) + 130 * Math.max(0, Math.abs(g.a) - 0.2), p = g.pads.find(p => (p.k ? solide === p : !solide) && Math.abs(g.x - p.x) <= p.w / 2 + 7 && Math.abs(g.y + P.r - p.y) < 7);
      if (p && !salle().livre && choc >= 0) return pose(p, imp);
      if (choc > P.dur && !salle().livre && casse(g.x, g.y + P.r, 'Freine plus tôt.')) { g.vy = vsy - 110; g.vx *= 0.5; return; }
      if (choc > 45) { snd.thud(clamp(choc / 900, 0.1, 0.3)); fx.shake(choc / 50); sqv -= clamp(choc / 14, 4, 16); if (choc > P.dur) g.vy = vsy - 60; if (choc < 90 && !salle().livre && !hors && !p) { hors = 1; say('Vise une cible.', '#ffffff', 24); } }
      if (choc > 0) { if (choc <= P.dur) g.vy = vsy; g.vx -= rx * 0.06; } g.sol = true; if (solide) g.x += vsx / 120;
      return;
    }
    if (choc > P.mur && ny < 0.5 && !salle().livre) casse(g.x - nx * P.r, g.y - ny * P.r, 'Attention aux parois.');
    g.vx -= nx * vn * 1.4; g.vy -= ny * vn * 1.4;
    if (choc > 35) { snd.thud(clamp(choc / 900, 0.06, 0.25)); fx.shake(choc / 45); av += nx * 3; w.burst(g.x - nx * P.r, g.y - ny * P.r, salle().z.top, 5, { sp: 90, r: 4 }); }
  }
  function collisions() {
    for (let pass = 0; pass < 2; pass++) {
      let pd = 0, bx = 0, by = 0, bs = null; const R = P.r;
      const test = (px, py, r, so) => { const dx = g.x - px, dy = g.y - py, d = Math.hypot(dx, dy) || 1, q = R + r - d; if (q > pd) { pd = q; bx = dx / d; by = dy / d; bs = so; } };
      for (const n of [g.n, g.n - 1]) {
        const s = S[n]; if (!s || (n < g.n && g.y > s.F + DALLE + 40)) continue;
        for (const [x0, y0, x1, y1] of s.segs) { if (Math.min(y0, y1) > g.y + 30 || Math.max(y0, y1) < g.y - 30) continue; const ex = x1 - x0, ey = y1 - y0, u = clamp(((g.x - x0) * ex + (g.y - y0) * ey) / (ex * ex + ey * ey || 1), 0, 1); test(x0 + ex * u, y0 + ey * u, 0, null); }
        if (s.hx && s.open < 0.5 && Math.abs(g.x - s.hx) < HW + 4 && g.y < s.F) test(clamp(g.x, s.hx - HW, s.hx + HW), s.F, 0, null);
        for (const p of s.pads) if (p.k) test(clamp(g.x, p.x - p.l, p.x + p.l), p.y + p.rr, p.rr, p);
      }
      if (!pd) return; g.x += bx * pd; g.y += by * pd; contact(bx, by, bs ? bs.vx : 0, bs ? bs.vy : 0, bs); if (g.mode !== 'vol') return;
    }
  }

  const souffle = o => { const u = mod(g.t + o.ph, o.per); return u < o.dur ? Math.min(1, u * 5, (o.dur - u) * 5) : u > o.per - 0.75 ? -1 : 0; };   // geyser et rafales : 0 calme, -1 ça vient, jusqu'à 1 ça souffle
  const gain = (n, x, y, mot = '') => { g.total += n; env.score(g.total); w.text(x, y, mot + '+' + n, mot ? '#ffe14d' : '#ffffff', mot ? 22 : 18); };
  function vole(dt) {
    const s = salle(), feu = pousse && g.fuel > 0;
    const but = feu ? penche * P.lean : 0, lourd = s.livre ? S[g.n + 1]?.cargo : s.cargo, k = lourd === 'vache' ? 0.7 : 1;       // la vache ballotte : la capsule penche plus lentement
    const k2 = P.kLean * k; av += ((but - g.a) * k2 * k2 - av * 2 * k2 * (k < 1 ? 0.55 : 0.9)) * dt; g.a += av * dt; g.sol = false;
    if (feu) { const T = lerp(P.droit, P.cote, Math.abs(penche)); g.vx += Math.sin(g.a) * T * dt; g.vy -= Math.cos(g.a) * T * dt; }
    g.vy += P.g * dt; g.vx *= 1 - P.air * dt; g.vy *= 1 - 0.22 * dt; g.vent = 0; g.jete = false;
    if (s.vent && g.y > s.vy0 && g.y < s.vy1 && !s.livre) { const u = Math.max(0, souffle(s.raf)); g.vx += s.vent * P.vent * u * dt; g.vent = u; }
    if (s.jet && P.jet && !s.livre && Math.abs(g.x - s.jet.x) < 40 && g.y > s.Y + 200 && souffle(s.jet) > 0.5) { g.vy -= P.jet * dt; g.vy = Math.max(g.vy, -165); g.vx += ((s.jet.x - g.x) * 5 - g.vx * 1.5) * dt; if (g.t - g.jetT > 0.5) { snd.tone(220, 0.5, { v: 0.1, to: 660 }); env.vib(20); } g.jete = true; g.jetT = g.t; g.monte += dt; } else if (g.t - g.jetT > 4) g.monte = 0;
    if (s.eau && g.y + P.r > s.niv) { const u = clamp((g.y + P.r - s.niv) / 30, 0, 1); if (!plouf) { plouf = 1; w.burst(g.x, s.niv, ['#ffffff', '#9fe9ff'], 22, { sp: 230, up: 150 }); snd.noise(0.4, { v: 0.14, f: 900, to: 260 }); if (!s.livre) say('Plouf.', '#ffffff', 26); } g.vy -= (P.g + 160) * u * dt; g.vy *= 1 - 3.4 * u * dt; g.vx *= 1 - 1.5 * u * dt; if (!s.livre) g.fuel = Math.max(1, g.fuel - P.noie * dt); } else if (g.y + P.r < (s.niv || 1e9) - 14) plouf = 0;
    // Aide discrète : juste au-dessus d'une cible, une capsule qu'on ne pousse plus se cale toute seule.
    const c = g.pads.find(p => !p.fait && Math.abs(g.x - p.x) < p.w / 2 && p.y - g.y < 100 && p.y > g.y); if (c && !s.livre && !(feu && penche)) { g.vx += (c.vx - g.vx) * 2.2 * dt; if (g.vy > 90) g.vy -= (g.vy - 90) * (g.n ? 1.1 : 4) * dt; }   // coussin d'air, plus épais à la première livraison
    if (s.livre && s.open > 0.4 && g.y > s.F - 330 && Math.abs(s.hx - g.x) < 190) { const dx = s.hx - g.x, u = 1 - Math.abs(dx) / 190; g.vx += (dx * 9 - g.vx * 3) * u * dt; if (g.vy < 250) g.vy += 380 * u * u * dt; }   // la trappe ouverte aspire
    g.x += g.vx * dt; g.y += g.vy * dt;
    for (const q of g.gouttes) if (!q.pris && q.t > 0 && Math.hypot(g.x - q.x, g.y - q.y) < 34) { q.pris = 1; const n = g.gouttes.filter(o => o.pris).length; g.fuel = Math.min(100, g.fuel + 6); n > 2 ? (gain(P.trio, q.x, q.y - 14, 'Les trois ! '), snd.good(), g.trios++) : gain(P.goutte, q.x, q.y - 14); snd.note(5 + n * 2, { d: 0.18 }); w.ring(q.x, q.y, '#ffffff', 10, 44, 0.3, 6); w.burst(q.x, q.y, ['#3ad69a', '#ffffff'], 9, { sp: 150 }); g.prises++; }
    if (g.x < 22) { g.x = 22; g.vx = Math.abs(g.vx) * 0.3; } if (g.x > W - 22) { g.x = W - 22; g.vx = -Math.abs(g.vx) * 0.3; }
    if (!g.n && g.y < 126) { g.y = 126; g.vy = Math.max(0, g.vy); } else if (g.n && g.y < s.T + 62) { if (s.entre) g.vy += (s.T + 62 - g.y) * 26 * dt; if (g.y < s.T - 34) { g.y = s.T - 34; g.vy = Math.max(0, g.vy); } } else s.entre = true;   // une fois dans la salle, un plafond mou garde la capsule sous la jauge
    collisions(); if (g.mode !== 'vol') return;
    if (!g.jete) g.fuel -= (P.fuite + (feu ? P.soif : 0)) * dt;                          // le geyser porte : il ne coûte rien
    if (g.fuel <= 0) { if (!vide) { say('À sec !'); snd.tone(300, 0.5, { type: 'square', v: 0.05, to: 90 }); } g.fuel = 0; vide += dt; if (vide > 0.5 && (g.sol || plouf || vide > 2.6)) panne(); }
    if (g.mode !== 'vol') return;
    const suiv = S[g.n + 1]; if (suiv && s.livre && g.y > suiv.T - 26) { g.gouttes = []; g.n++; g.pads = suiv.pads; g.tn = 0; hors = 0; env.side(`${g.n + 1}/${S.length}`); snd.noise(0.5, { v: 0.07, f: 1400, to: 400 }); snd.note(2 + g.n); }
    // Distance d'arrêt : l'alarme ne sort que s'il faut freiner maintenant.
    let sol = g.n < S.length && s.livre ? 1e9 : s.F; for (const [x0, x1, y] of s.tops) if (g.x > x0 - 16 && g.x < x1 + 16 && y > g.y && y < sol) sol = y; for (const p of g.pads) if (p.k && Math.abs(g.x - p.x) < p.l + p.rr * 0.6 && p.y > g.y) sol = Math.min(sol, p.y);
    g.bas = sol; const h = sol - g.y - P.r, vf = Math.sqrt(Math.max(0, g.vy * g.vy + 2 * P.g * h)), stop = (g.vy * g.vy - P.dur * P.dur * 0.6) / (2 * (P.droit - P.g)), d = vf > P.dur && g.vy > 60 && h < stop + g.vy * 0.28 + 18;
    if (d && !danger) snd.tone(1250, 0.08, { type: 'square', v: 0.05 }); danger = d ? 1 : 0; if (d) g.alarme = (g.alarme || 0) + dt;
    if (feu && (son -= dt) < 0) { son = 0.075; snd.noise(0.13, { v: 0.075, f: 330 + Math.abs(penche) * 160, to: 210 }); }
    if (feu && Math.random() < dt * 46) { const q = Math.random() < 0.5 - penche * 0.4 ? 1 : -1; w.p.push({ k: 0, x: g.x + q * 19 * Math.cos(g.a), y: g.y + 26, vx: -Math.sin(g.a) * 200 + (Math.random() - 0.5) * 60, vy: 170, g: -160, r: 5 + Math.random() * 4, col: light(s.z.far, 0.6), t: 0, life: 0.45 }); }
    if (lourd === 'vache' && Math.abs(g.a) > 0.4 && (meuh -= dt) < 0) { meuh = 2.4; snd.tone(210, 0.4, { type: 'sawtooth', v: 0.06, to: 150 }); }
  }

  function update(dt) {
    w.update(dt); g.t += dt; g.tn += dt; inv = Math.max(0, inv - dt); secoue = Math.max(0, secoue - dt); if (leve) leve += dt; if (msg && (msg.t += dt) > 1.15) msg = null;
    sqv += (-sq * 420 - sqv * 17) * dt; sq += sqv * dt; for (const l of debris) { l.t += dt; l.vy += 420 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.a += l.om * dt; } if (debris.length && debris[0].t > 3) debris.shift();
    for (const n of [g.n - 1, g.n, g.n + 1]) {
      const s = S[n]; if (!s) continue; s.open = clamp(s.open + (s.livre && (s.i < g.n || s.ouvert) ? dt * 3.2 : 0), 0, 1);
      const o = s.jet || s.raf; if (o) {
        const av = s.air || 0, u = s.air = s.livre ? 0 : souffle(o); if (s.raf) s.tour = (s.tour || 0) + dt * (0.8 + 8 * Math.max(0, u));
        if (n === g.n && u < 0 && av >= 0) { snd.noise(0.6, { v: 0.05, f: s.jet ? 240 : 500, to: s.jet ? 420 : 900 }); if (s.jet) [0, 0.14, 0.26].forEach((q, i) => snd.tone(150 + i * 40, 0.1, { v: 0.06, to: 240 + i * 50, at: q })); }
        if (n === g.n && u > 0 && av <= 0) snd.noise(o.dur, { v: 0.12, f: s.jet ? 900 : 700, to: s.jet ? 500 : 420 });
      }
      if (s.eau) s.niv = lerp(s.eau, s.F + 240, clamp(s.vidange || 0, 0, 1) ** 1.6); if (s.open > 0.3 && s.eau) s.vidange = Math.min(1, (s.vidange || 0) + dt * 0.9);
      for (const p of s.pads) {
        p.hit += dt; if (!p.k) continue; const x = p.x, y = p.y, o = TAU / p.per, u = g.t * o + p.ph;
        if (p.k === 'baleine') p.y = Math.min(p.y0 + Math.sin(u) * p.amp + (s.niv - s.eau) + clamp(1 - Math.abs(p.hit - 0.12) * 6, 0, 1) * 9, s.F - 74); else if (p.k === 'mobile' && s.livre && (g.pad !== p || g.mode !== 'pose')) p.x += clamp((s.flip ? W - 52 : 52) - p.x, -150 * dt, 150 * dt);   // une fois la salle livrée, elle se range et dégage la trappe
        else p.x = p.x0 + Math.sin(u) * p.amp;
        p.vx = (p.x - x) / dt; p.vy = (p.y - y) / dt; if (Math.abs(p.vy) > 400) p.vy = 0;
      }
    }
    if (g.mode === 'pince') { if (g.t > 2.6) lache(); }
    else if (g.mode === 'vol') vole(dt);
    else if (g.mode === 'pose') {
      const p = g.pad, s = salle(); g.x = p.x + g.dx; g.y = p.y - P.r; g.a += -g.a * 14 * dt; av = 0; danger = 0;
      if (g.tn > 0.34 && !s.ouvert) { s.ouvert = true; snd.tone(196, 0.16, { type: 'square', v: 0.05 }); snd.tone(262, 0.24, { type: 'square', v: 0.05, at: 0.16 }); w.burst(s.hx, s.F, s.z.top, 14, { sp: 150, up: 30 }); if (s.eau) { snd.noise(1.3, { v: 0.12, f: 700, to: 160 }); fx.shake(5); } }
      if (g.tn > 0.2) g.fuel = Math.min(100, g.fuel + 240 * dt);
      if (g.tn > 0.6) { g.fuel -= P.fuite * dt; if (pousse || g.tn > 7) { g.mode = 'vol'; g.vy = Math.min(p.vy, 0) - 40; g.vx = p.vx * 0.5; g.y -= 2; vide = 0; } }
    } else {
      fin += dt; if (!morte && g.pad && g.coque && fin > 1.5 && fin - dt <= 1.5) { say('Coque +' + g.coque * P.coque, '#ffe14d', 28); snd.good(); }
      if (!morte && g.pad) { g.x = g.pad.x + g.dx; g.y = g.pad.y - P.r; g.a *= 1 - 10 * dt; if ((bouge -= dt) < 0 && fin < 2) { bouge = 0.22; w.burst(60 + Math.random() * 280, salle().Y + 180 + Math.random() * 120, ['#ff5d73', '#ffffff', '#3ad6a0', '#4f7dff'], 14, { sp: 200, up: 60, life: 1.1 }); snd.pop(6 + fin * 6); } }
    }
    if (morte) para = Math.min(1, para + dt * 2.2);
    for (const q of gens) q.t += dt; if (salle().ouvert) for (const q of g.gouttes) q.t += dt;
    if (notes) { notes.t += dt * (g.mode === 'vol' && notes.t > 0.8 ? 3 : 1); const i = Math.floor((notes.t - 0.12) / 0.12); if (!notes.choc && i >= notes.n && notes.n < 3) { const v = notes.v[notes.n++]; snd.note(3 + notes.n + Math.round(v * 5), { d: 0.16 }); } if (notes.t > 1.5) notes = null; }
    const c = g.n * PITCH + (g.mode === 'fini' && fin > 1 ? Math.max(0, g.y - g.n * PITCH - 215) : 0); if (Math.abs(c - cam) > 0.1) { const o = cam; cam += (c - cam) * (1 - Math.exp(-dt * 5.5)); if (cam === o) cam = c; }
    if (g.mode !== 'fini' && g.t >= P.max) { cause = 'Fin du service.'; say(cause); g.mode = 'fini'; g.pad = null; fin = 0; rien(); env.end(1.4); }
  }
  /* ---------- Dessin ---------- */
  const TEINTE = { 1: '#ffffff', 2: '#ffe14d', 3: '#ffa02e', 4: '#ff5d8a', 5: '#c79bff' };
  function roche(c, s, q, dir, far = dir * 420 + (dir > 0 ? W : 0), e = 1) {
    const trace = () => { c.beginPath(); c.moveTo(far, q[0][1]); for (const [x, y] of q) c.lineTo(x, y); c.lineTo(far, q.at(-1)[1]); c.closePath(); };
    trace(); c.fillStyle = s.z.rock; c.fill(); c.save(); c.clip(); c.translate(dir * 15 * e, 24 * e); trace(); c.fillStyle = s.z.deep; c.fill(); c.translate(dir * 16 * e, 30 * e); trace(); c.fillStyle = dark(s.z.deep, 0.22); c.fill(); c.restore();
  }
  function croute(c, s) {
    for (const [x0, x1, y, sens] of s.tops) { const a = Math.max(x0, view.x0 - 20), b = Math.min(x1, view.x1 + 20); c.fillStyle = s.z.top; c.beginPath(); c.roundRect(a, y - 1, b - a, 11, sens > 0 ? [0, 6, 6, 0] : [6, 0, 0, 6]); c.fill(); }
    for (const [x, y, l, h] of s.gouttes) rr(c, x, y + 2, l, 8 + h * 0.7, 6, s.z.top);
    c.globalAlpha = 0.16; for (const [x0, x1, y] of s.tops) { c.fillStyle = INK; c.fillRect(Math.max(x0, view.x0 - 20), y + 7, Math.min(x1, view.x1 + 20) - Math.max(x0, view.x0 - 20) - 5, 3); } c.globalAlpha = 1;
  }
  function trappe(c, s, t) {
    const o = ease(s.open) * HW * 1.05, y = s.F, on = s.livre;
    for (const d of [-1, 1]) {
      const x = d < 0 ? s.hx - HW - o : s.hx + o; c.save(); c.beginPath(); c.roundRect(x, y - 1, HW, 15, 3); c.fillStyle = '#ffd23f'; c.fill(); c.clip(); for (let i = -1; i < 5; i++) poly(c, INK, x + i * 17, y + 15, x + i * 17 + 8, y + 15, x + i * 17 + 17, y - 2, x + i * 17 + 9, y - 2); c.restore(); rr(c, x, y + 11, HW, 5, 2, 'rgba(27,16,53,.35)');
    }
    if (s.jet && !on) { const u = souffle(s.jet); if (u < 0) for (let i = 0; i < 4; i++) ov(c, s.hx - 24 + i * 16, y - 4 - Math.abs(Math.sin(t * 17 + i * 2)) * 14, 5, 5, '#ffffff'); }
    if (on && s.open > 0.4 && s.i === g.n && g.mode !== 'fini') for (let i = 0; i < 10; i++) { const u = (t * 1.5 + hash(i)) % 1, d = (i % 2 ? 1 : -1) * (0.35 + hash(i + 9) * 0.65), X = v => s.hx + d * 105 * (1 - v) ** 1.5, Yy = v => y - 120 + 128 * v; c.globalAlpha = Math.sin(u * Math.PI) * 0.8; line(c, '#ffffff', 3, X(u), Yy(u), X(Math.min(1, u + 0.16)), Yy(Math.min(1, u + 0.16))); c.globalAlpha = 1; }   // l'air file dans la trappe
    if (on && s.i === g.n && g.mode !== 'fini') for (let i = 0; i < 2; i++) { const u = (t * 1.3 + i / 2) % 1; c.globalAlpha = Math.sin(u * Math.PI); line(c, INK, 11, s.hx - 13, y - 62 + u * 46, s.hx, y - 50 + u * 46, s.hx + 13, y - 62 + u * 46); line(c, '#ffffff', 6, s.hx - 13, y - 62 + u * 46, s.hx, y - 50 + u * 46, s.hx + 13, y - 62 + u * 46); c.globalAlpha = 1; }
  }
  function cible(c, p, t, z) {
    const { x, y, w: l, m } = p, col = TEINTE[m], h = 12, vif = !salle().livre && p.s === g.n;
    if (p.k === 'mobile') { for (const d of [-1, 1]) { const f = 9 + 4 * Math.sin(t * 40 + d); poly(c, '#ffc02e', x + d * (l / 2 - 12) - 5, y + 20, x + d * (l / 2 - 12) + 5, y + 20, x + d * (l / 2 - 12), y + 22 + f); rr(c, x + d * (l / 2 - 12) - 7, y + 12, 14, 9, 3, INK); } rr(c, x - l / 2 - 4, y + 1, l + 8, 17, 8, z.deep); rr(c, x - l / 2 - 4, y + 1, l + 8, 12, 6, z.rock); }
    rr(c, x - l / 2 - 2, y - 1, l + 4, h + 2, 5, INK); rr(c, x - l / 2, y, l, h - 3, 4, p.fait ? '#3ad69a' : col); rr(c, x - l / 2 + 3, y + 1.4, l - 6, 2.6, 1.3, 'rgba(255,255,255,.55)');
    if (p.fait) line(c, INK, 3, x - 5, y + 4, x - 1, y + 7, x + 6, y + 1); else { rr(c, x - 9, y, 18, h - 3, 1, '#e8481f'); rr(c, x - 3, y, 6, h - 3, 1, '#ffffff'); }
    for (const d of [-1, 1]) { const on = vif && Math.sin(t * 6 + d) > 0; line(c, INK, 4, x + d * (l / 2 + 1), y + 5, x + d * (l / 2 + 1), y - 9); ov(c, x + d * (l / 2 + 1), y - 11, 4.6, 4.6, INK); ov(c, x + d * (l / 2 + 1), y - 11, 3, 3, p.fait ? '#3ad69a' : on ? '#ffffff' : '#e8481f'); }
    const tx = p.k === 'octave' ? x + (S[p.s].flip ? 1 : -1) * (l / 2 + 34) : x, ty = p.k === 'octave' ? y + 5 : y + (p.k === 'mobile' ? 29 : 27); if (!p.fait) { const s = vif ? 1 + 0.05 * Math.sin(t * 5) : 1; c.save(); c.translate(tx, ty + (p.k === 'mobile' ? 6 : 0)); c.scale(s, s); rr(c, -20, -12, 40, 24, 9, INK); label(c, '×' + m, 0, 1, 15 + m, col, null); c.restore(); }
  }
  function vivants(c, s, t) {
    for (const p of s.pads) {
      if (p.k === 'baleine') { c.save(); c.translate(p.x, p.y); if (p.x > W / 2) c.scale(-1, 1); baleine(c, t, { o: p.fait && p.hit < 1.7 ? Math.sin(Math.min(1, p.hit / 1.7) * Math.PI) : 0, sec: s.vidange > 0.5 }); c.restore(); }
      if (p.k === 'octave') {
        const pres = clamp(1 - Math.hypot(g.x - p.x, g.y - p.y) / 190, 0, 1), fete = g.mode === 'fini' && !morte && g.n === s.i, k = clamp(1 - Math.abs(p.hit - 0.12) * 5, 0, 1) * 0.16;
        c.save(); c.translate(p.x, p.y + 41); c.scale(0.8 * (1 + k), 0.8 * (1 - k)); octave(c, { mood: fete ? 'content' : p.fait || pres > 0.6 ? 'effort' : 'grogne', t: t * (fete ? 3 : 1), look: clamp((g.x - p.x) / 90, -1, 1), arms: fete ? i => [(i < 3 ? -1 : 1) * (40 + i % 3 * 14), -34 + Math.sin(t * 11 + i) * 16 + i % 3 * 18] : null }); c.restore();
      }
    }
  }
  function eau(c, s, t, devant) {
    if (!s.eau || s.niv > s.F + 44) return; const y = s.niv, x0 = view.x0 - 20, x1 = view.x1 + 20;
    if (!devant) { c.fillStyle = '#2f9fe0'; c.fillRect(x0, y - 7, x1 - x0, s.F + 46 - y + 7); return; }
    c.fillStyle = 'rgba(38,190,226,.55)'; c.beginPath(); c.moveTo(x0, s.F + 46); for (let x = x0; x <= x1; x += 14) c.lineTo(x, y + Math.sin(x * 0.045 + t * 2.4) * 3 + Math.sin(x * 0.1 - t * 3) * 1.6); c.lineTo(x1, s.F + 46); c.fill();
    c.strokeStyle = '#e6fbff'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); for (let x = x0; x <= x1; x += 14) c.lineTo(x, y + Math.sin(x * 0.045 + t * 2.4) * 3 + Math.sin(x * 0.1 - t * 3) * 1.6); c.stroke();
    if (s.vidange > 0 && s.vidange < 1) for (let i = 0; i < 3; i++) { c.strokeStyle = '#e6fbff'; c.lineWidth = 3; c.beginPath(); c.ellipse(s.hx, y + 10 + i * 9, 46 - i * 13, 9 - i * 2, 0, t * 9 + i, t * 9 + i + 4); c.stroke(); }
  }
  function herbes(c, s, t) {                                                           // herbes et manche à air : molles au calme, elles frémissent avant la rafale, puis se couchent
    const u = s.air || 0, k = u < 0 ? 0.3 + 0.16 * Math.sin(t * 34) : u, v = s.vent, p = s.pads[1], x = p.x - v * 33, y = p.y;
    for (const [x0, x1, y] of s.tops) for (let x = Math.max(x0, view.x0 - 10) + 9; x < Math.min(x1, view.x1 + 10) - 6; x += 13) { if (s.pads.some(p => Math.abs(p.x - x) < p.w / 2 + 5 && p.y === y)) continue; const h = 10 + 9 * hash(x | 0), q = v * k * h * 1.1 + Math.sin(t * 3 + x) * 1.5; c.strokeStyle = s.z.rock; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - h * 0.6, x + q, y - h * (1 - 0.45 * k)); c.stroke(); }
    line(c, INK, 5, x, y, x, y - 66); line(c, '#ffffff', 2, x, y, x, y - 64); let X = x, Y = y - 62;
    for (let i = 0; i < 4; i++) { const a = lerp(1.45, 0.06, clamp(k * 1.2, 0, 1)) + Math.sin(t * (u ? 17 : 2.4) - i) * (u ? 0.16 : 0.05), nx = X + v * Math.cos(a) * 11, ny = Y + Math.sin(a) * 11; line(c, INK, 17 - i * 2.4, X, Y, nx, ny); X = nx; Y = ny; }
    X = x; Y = y - 62; for (let i = 0; i < 4; i++) { const a = lerp(1.45, 0.06, clamp(k * 1.2, 0, 1)) + Math.sin(t * (u ? 17 : 2.4) - i) * (u ? 0.16 : 0.05), nx = X + v * Math.cos(a) * 11, ny = Y + Math.sin(a) * 11; line(c, i % 2 ? '#ffffff' : '#ff7a1a', 12 - i * 2.4, X, Y, nx, ny); X = nx; Y = ny; }
  }
  function airs(c, s, t) {
    if (s.vent) herbes(c, s, t);
    if (s.vent && s.air > 0) for (let i = 0; i < 16; i++) { const u = (t * (0.5 + hash(i) * 0.5) + hash(i * 7)) % 1, x = s.vent > 0 ? view.x0 - 80 + u * 620 : view.x1 + 80 - u * 620, y = s.vy0 + 10 + hash(i * 13) * (s.vy1 - s.vy0 - 20) + Math.sin(u * 9 + i) * 7, L = 30 + hash(i * 5) * 46; c.globalAlpha = Math.sin(u * Math.PI) * 0.95 * s.air; line(c, '#ffffff', 3.4, x, y, x - s.vent * L, y); if (i % 4 === 0) { c.save(); c.translate(x, y - 10); c.rotate(t * 5 + i); ov(c, 0, 0, 8, 4, '#ffa02e'); c.restore(); } } c.globalAlpha = 1;
    if (s.jet && !s.livre) { const u = souffle(s.jet); if (u > 0) { const y = lerp(s.F, s.Y + 185, ease(u)), x = s.hx; for (const [l, col] of [[31, 'rgba(255,255,255,.55)'], [21, '#ffffff']]) { c.fillStyle = col; c.beginPath(); c.moveTo(x - l * 0.7, s.F); for (let v = s.F; v > y; v -= 26) c.lineTo(x - l + Math.sin(v * 0.05 + t * 22) * 4, v); c.lineTo(x, y - 14); for (let v = y; v < s.F; v += 26) c.lineTo(x + l + Math.sin(v * 0.05 + t * 22 + 2) * 4, v); c.lineTo(x + l * 0.7, s.F); c.fill(); } for (let i = 0; i < 7; i++) ov(c, x - 34 + i * 11.5, y + Math.sin(t * 19 + i * 1.7) * 7, 13, 12, i % 2 ? '#ffffff' : '#ffeef3'); for (let i = 0; i < 4; i++) { const k = (t * 2.6 + i / 4) % 1; line(c, '#ff9db2', 4, x - 10 + i * 7, lerp(s.F, y, k), x - 10 + i * 7, lerp(s.F, y, k) - 22); } } }
  }
  const PLUME = c => { line(c, INK, 2.2, -6, 7, 5, -6); c.fillStyle = INK; c.beginPath(); c.moveTo(-4, 4); c.quadraticCurveTo(-7, -6, 7, -8); c.quadraticCurveTo(6, 5, -4, 4); c.fill(); }, MIRE = c => { c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.arc(0, 0, 6.5, 0, TAU); c.stroke(); ov(c, 0, 0, 2.6, 2.6, INK); }, GOUTTE = c => { c.fillStyle = INK; c.beginPath(); c.moveTo(0, -8.5); c.bezierCurveTo(3, -3, 6.5, 0, 6.5, 3); c.arc(0, 3, 6.5, 0, Math.PI); c.bezierCurveTo(-6.5, 0, -3, -3, 0, -8.5); c.fill(); };
  function bilan(c) {                                                                   // trois jetons : douceur, centre, réservoir ; ils se remplissent selon ce qui a rapporté
    const n = notes, haut = n.y - n.s * PITCH < 325, y = haut ? n.y + 62 : n.y - 96, x = clamp(n.x, 74, W - 74);
    n.v.forEach((v, i) => { const u = clamp((n.t - 0.12 - i * 0.12) / 0.14, 0, 1); if (!u || n.t > 1.35) return; const k = back(u), px = x + (i - 1) * 40; ov(c, px, y, 18 * k, 18 * k, INK); ov(c, px, y, 15 * k, 15 * k, '#8a8fc2'); c.fillStyle = v > 0.85 ? '#ffe14d' : '#ffffff'; c.beginPath(); c.moveTo(px, y); c.arc(px, y, 15 * k, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, v)); c.closePath(); c.fill(); c.save(); c.translate(px, y); c.scale(k, k); [PLUME, MIRE, GOUTTE][i](c); c.restore(); });
    if (n.t > 0.5) label(c, '+' + nf(n.pts), x, (haut ? y + 46 : y - 36) - 6 * ease(clamp((n.t - 0.5) / 0.3, 0, 1)), 25 * back(clamp((n.t - 0.5) / 0.2, 0, 1)), n.v[0] > 0.85 ? '#ffe14d' : '#ffffff');
  }
  function morceau(c, k) { if (k === 2) { line(c, '#4a4678', 3, 0, 8, 2, -6); ov(c, 2, -8, 4, 4, '#e8481f'); } else if (k < 2) { rr(c, -7, -11, 14, 23, 6, '#b8300f'); rr(c, -7, -11, 11, 21, 5, '#e8481f'); } else rr(c, -9, -6, 18, 12, k % 2 ? 6 : 2, k % 2 ? '#ffffff' : '#8a8fc2'); }
  function tableau(c, t) {                                                              // réservoir et coque, sous le score
    const y = view.y0 < -40 ? view.y0 + 122 : view.y0 + 86, x = 118, l = 122, bas = g.fuel < 28 && g.mode === 'vol', k = bas ? 1 + 0.06 * Math.sin(t * 16) : 1;
    c.save(); if (g.x > 60 && g.x < 340) c.globalAlpha = clamp((g.y - cam - y - 44) / 26, 0.35, 1); c.translate(200, y); c.scale(k, k); c.translate(-200, -y); rr(c, x - 26, y - 13, l + 62 + 76 - 34, 26, 13, INK); c.save(); c.translate(x - 11, y); c.scale(0.9, 0.9); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, -8.5); c.bezierCurveTo(3, -3, 6.5, 0, 6.5, 3); c.arc(0, 3, 6.5, 0, Math.PI); c.bezierCurveTo(-6.5, 0, -3, -3, 0, -8.5); c.fill(); c.restore();
    rr(c, x + 3, y - 6, l, 12, 6, '#3a3566'); if (g.fuel > 1) rr(c, x + 3, y - 6, Math.max(9, l * g.fuel / 100), 12, 6, bas ? '#ff5d73' : g.fuel > 70 ? '#3ad69a' : '#ffc02e'); for (const u of [0.25, 0.5, 0.75]) { c.fillStyle = INK; c.fillRect(x + 2 + l * u, y - 6, 2, 12); }
    for (let i = 0; i < 3; i++) { const px = x + l + 20 + i * 21, on = i < g.coque; c.save(); c.translate(px, y); if (i === g.coque && inv > 0) c.rotate(Math.sin(t * 40) * 0.3); ov(c, 0, 0, 8, 8, on ? '#ffffff' : '#3a3566'); if (on) { ov(c, 0, -0.5, 4.4, 4.4, '#2a2558'); c.fillStyle = '#e8481f'; c.fillRect(-6, 4.4, 12, 2); } else { line(c, '#ff5d73', 2.6, -4, -4, 4, 4); line(c, '#ff5d73', 2.6, 4, -4, -4, 4); } c.restore(); }
    c.restore();
  }
  function pouces(c, t) {
    const a = g.n ? g.n > 1 || salle().livre ? 0 : clamp(1.4 - g.tn * 0.2, 0, 1) : 1, y = Math.min(view.y1 - 58, 716); if (a <= 0 || g.mode === 'fini' || (!g.t && !env.n)) return;   // au tout premier essai, la consigne occupe la place
    for (const d of [-1, 0, 1]) { const on = pousse && (d ? Math.sign(penche) === d && Math.abs(penche) > 0.2 : Math.abs(penche) <= 0.2), x = 200 + d * 128, l = d ? 44 : 30; c.globalAlpha = a * (Math.abs(g.x - x) < l + 32 && g.y - cam > y - 60 ? 0.25 : 1); c.save(); c.translate(x, y + (on ? 3 : 0)); rr(c, -l, -24, l * 2, 54, 22, INK); rr(c, -l + 4, -20, l * 2 - 8, on ? 46 : 42, 18, on ? '#e8481f' : '#ffffff'); c.rotate(d * 0.62); const q = on ? '#ffffff' : INK; line(c, q, 7, 0, 13, 0, -9); line(c, q, 7, -9, -1, 0, -10, 9, -1); c.restore(); }
    c.globalAlpha = 1;
  }
  function grue(c, t) {
    const x = S[0].pads[0].x + 34, m = leve ? leve * leve * 260 : 0, y = view.y0 - 6 - m; if (m > 500) return; const b = 150 - m + Math.sin(t * 1.6) * (leve ? 0 : 2), o = leve ? 13 : 0;
    line(c, INK, 5, x, y + 60, x, b - 14); line(c, '#8a8fc2', 2, x, y + 60, x, b - 14); rr(c, x - 13, b - 20, 26, 11, 5, INK); for (const d of [-1, 1]) { line(c, INK, 8, x + d * 8, b - 12, x + d * (24 + o), b, x + d * (19 + o), b + 13); line(c, '#ffd23f', 4, x + d * 8, b - 12, x + d * (24 + o), b, x + d * (19 + o), b + 13); }
  }

  function draw(c, t) {
    const px = (g.x - 200) / 200; c.save(); c.translate(0, -cam);
    const vues = S.filter(s => s.F + 50 > cam + view.y0 && (s.i ? s.T - 50 : -1e9) < cam + view.y1);
    for (const s of vues) {
      if (s.niv == null && s.eau) s.niv = s.eau;
      c.save(); c.beginPath(); c.rect(view.x0 - 30, s.i ? s.T - 46 : view.y0 - 900, view.x1 - view.x0 + 60, !s.i ? s.F + 46 - view.y0 + 900 : s.hx ? PITCH + 1 : 1200); c.clip();
      fond(c, s, t, px, view); eau(c, s, t, false); if (s.hx) { c.fillStyle = s.z.deep; c.fillRect(s.hx - HW - 4, s.F + 4, HW * 2 + 8, 44); } if (s.i) { c.fillStyle = dark(s.z.deep, 0.1); c.fillRect(S[s.i - 1].hx - HW - 4, s.T - 48, HW * 2 + 8, 44); }
      if (!s.i) grue(c, t); airs(c, s, t); vivants(c, s, t); if (s.hx) trappe(c, s, t); roche(c, s, s.gauche, -1); roche(c, s, s.droite, 1); if (s.pic.length) roche(c, s, s.pic, 1, s.pic[0][0], 0.45); croute(c, s); c.restore();
      for (const p of s.pads) if (p.k !== 'baleine') cible(c, p, t, s.z);
    }
    for (const q of g.gouttes) if (!q.pris && q.t > 0) { c.save(); c.translate(q.x, q.y + Math.sin(t * 4 + q.x) * 3); const k = back(clamp(q.t / 0.25, 0, 1)); c.scale(k, k); ov(c, 0, 0, 16, 16, INK); ov(c, 0, 0, 13, 13, '#3ad69a'); ov(c, -4, -5, 5, 3.4, '#b6f5da', -0.6); c.scale(0.95, 0.95); GOUTTE(c); c.restore(); }
    for (const q of gens) { if (q.t < 0) continue; const p = q.p; q.x0 = p.x + q.dx; q.y0 = p.y - 4; q.x1 = p.k ? p.x + q.to : clamp(p.x + q.to, 46, W - 46); q.y1 = p.y; q.sens = Math.sign(q.to) || 1; if (Math.abs(p.y - cam - 360) < 560) passager(c, q, t); }
    // Pointillé jusqu'au sol : où l'on va se poser, et si l'on arrive trop vite.
    if (g.mode === 'vol' && g.bas < 1e8 && !salle().livre) { const h = g.bas - g.y - 34; for (let y = 0; y < Math.min(h, 420); y += 15) ov(c, g.x, g.y + 34 + y + (t * 40 % 15), 2.4, 2.4, danger ? '#e5253f' : INK); if (h > 14) { c.strokeStyle = danger ? '#e5253f' : INK; c.lineWidth = 3; c.beginPath(); c.ellipse(g.x, g.bas - 1, 22, 5, 0, 0, TAU); c.stroke(); } }
    if (!morte) {
      const s = salle(), pose = g.mode === 'pose' || g.mode === 'fini', cur = s.livre && !(pose && g.tn < 0.18) ? S[g.n + 1]?.cargo : s.cargo, k = pose ? (g.tn < 0.18 ? 1 : clamp((g.tn - 0.42) / 0.2, 0, 1)) : 1, sec = secoue > 0 ? Math.sin(t * 60) * 0.14 * secoue : 0;
      c.save(); c.translate(g.x, g.y + (g.mode === 'pince' ? Math.sin(t * 1.6) * 2 : 0)); if (inv > 0 && Math.sin(t * 50) > 0.4) c.globalAlpha = 0.55; c.translate(0, 24); c.scale(1 - sq * 0.5, 1 + sq * 0.5); c.translate(0, -24); c.rotate(g.a + sec);
      if (s.livre && g.mode === 'fini') capsule(c, { t, coque: g.coque, pli: clamp(-sq, 0, 1) });
      else capsule(c, { t, coque: g.coque, feu: pousse && g.fuel > 0 && g.mode === 'vol' ? 1 : g.mode === 'vol' && g.fuel > 0 ? 0.12 : 0, tenue: penche, pli: clamp(pose ? 0.35 - sq : -0.2, -0.3, 1), cargo: cur, i: s.livre && !(pose && g.tn < 0.18) ? g.n + 1 : g.n, peur: danger || (Math.abs(g.a) > 0.45 ? 0.5 : 0), ko: secoue > 0, vue: -g.a, sortie: k });
      c.restore();
      if (danger) { const y = g.y - 52 + Math.sin(t * 30) * 2; c.save(); c.translate(g.x, y); poly(c, INK, 0, -20, 21, 15, -21, 15); poly(c, '#ff3b4e', 0, -14, 15, 11.5, -15, 11.5); label(c, '!', 0, 3, 17, '#ffffff', null); c.restore(); }
      else if (g.fuel < 25 && g.mode === 'vol') { c.save(); c.translate(g.x + 40, g.y - 18 + Math.sin(t * 12) * 2); ov(c, 0, 0, 13, 13, INK); ov(c, 0, 0, 10.5, 10.5, '#ffc02e'); GOUTTE(c); c.restore(); }
    } else {                                                                            // éjecté : il descend sous son parapluie
      const y = g.y - 26 * ease(para) + fin * 16, x = g.x + Math.sin(fin * 3) * 14; c.save(); c.translate(x, y); c.rotate(Math.sin(fin * 3 + 1) * 0.14); const s = salle(), k = s.livre ? S[g.n + 1]?.cargo : s.cargo;
      line(c, INK, 3, 16, 0, 16, -52 * para); c.save(); c.translate(16, -50 * para); c.scale(para, para); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 32, Math.PI, TAU); for (let i = 0; i < 4; i++) c.arc(24 - i * 16, 0, 8, 0, Math.PI, true); c.fill(); c.fillStyle = '#e8481f'; for (const i of [0, 2]) { c.beginPath(); c.moveTo(0, -32); c.quadraticCurveTo(-32 + i * 16, -26, -32 + i * 16, 0); c.arc(-24 + i * 16, 0, 8, Math.PI, 0); c.quadraticCurveTo(-16 + i * 16, -24, 0, -32); c.fill(); } c.restore();
      if (k === 'vache') vache(c, t, { ko: fin < 0.7 }); else pepin(c, { mood: fin < 0.7 ? 'ko' : 'peur', flap: 0.5, t }); c.restore();
    }
    for (const s of vues) if (s.eau) { eau(c, s, t, true); cible(c, s.pads[1], t, s.z); }
    for (const l of debris) { c.save(); c.translate(l.x, l.y); c.rotate(l.a); morceau(c, l.k); c.restore(); }
    w.draw(c); if (notes) bilan(c); c.restore();
    pouces(c, t); if (g.mode !== 'fini' || morte) tableau(c, t);
    if (msg) { const u = clamp(msg.t / 0.16, 0, 1), y = (view.y0 < -40 ? view.y0 + 122 : view.y0 + 86) + 46; msg.bas ??= g.mode === 'vol' && g.y - cam < y + 62 && Math.abs(g.x - 200) < 150; c.globalAlpha = msg.t > 0.9 ? clamp((1.15 - msg.t) * 4, 0, 1) : 1; label(c, msg.s, 200, msg.bas ? Math.max(y, g.y - cam + 74) : y, msg.size * back(u), msg.col); c.globalAlpha = 1; }
  }
  env.side(`1/${S.length}`);
  return { g, update, draw, down, move, up, lift, key, keyUp, hint: [200, view.y1 - 192] };
}
