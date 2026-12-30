// Boule de neige : une descente, tout ce qui est plus petit que la boule s'y colle, et Octave prend son bain en bas.
// Repère : p = pixels parcourus au niveau de la boule, x = écart au milieu de la piste (±165). Le zoom du monde baisse avec p :
// une boule qui ne grossit pas rapetisse à l'écran, parce que tout devient plus grand autour d'elle.
import { TAU, clamp, lerp, ease, back, light, dark, mix, label, nf, box, cyl, dome, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#1b1035', WH = '#ffffff', RED = '#e5253f', CO = '#ff5540', JA = '#ffc93c', BL = '#2f7df6', BO = '#a8562c', VI = '#8450e6', CY = '#35cdf0';
const HW = 165, END = 30400, V0 = 345, V1 = 690, ZA = 1.45, ZB = 0.65, R0 = 18;
const HOR = 30, H0 = 525, D0 = 845, PC = 0.42, QM = 0.26, BEND = H0 / (2 * (PC - QM));           // caméra : la piste bascule derrière une crête
const CREST = HOR + H0 * QM + BEND * (PC - QM) ** 2, YB = HOR + H0;
const LV = [0, 8, 24, 48, 85], MU = [1, 1.5, 2, 3, 5];                                          // objets d'affilée, et ce qu'ils valent alors
const R1 = 112, refR = p => R0 * (R1 / R0) ** clamp(p / END, 0, 1);                                    // taille attendue ici : en dessous on grossit plus vite, au-dessus moins vite
const zoomAt = p => ZA * (ZB / ZA) ** (clamp(p / END, 0, 1) ** 1.7);                                 // la caméra recule tard : au début, grossir se voit
const doux = p => clamp((21000 - p) / 9000, 0, 1);                                                // forêt et station : la neige nourrit plus, les chocs coûtent moins
const prime = p => lerp(4, 1, clamp(p / 20000, 0, 1));                                 // les petites prises du début valent plus, sinon tout se joue en bas
const yq = q => HOR + H0 * q + (q < PC ? BEND * (PC - q) ** 2 : 0);

/* ---------- Petits outils de dessin ---------- */
const el = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), r, 0, TAU); c.fill(); };
const re = (c, x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const po = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const li = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const ball = (c, x, y, r, col, sh = dark(col, 0.26)) => { el(c, x, y, r, r, sh); c.save(); c.clip(); el(c, x - r * 0.2, y - r * 0.22, r * 0.93, r * 0.93, col); el(c, x - r * 0.36, y - r * 0.42, r * 0.24, r * 0.16, light(col, 0.6), -0.6); c.restore(); };
const SN = '#9cc3ea';                                                                            // ombre de la neige
// Étage de sapin : jupe conique avec sa neige.
const jupe = (c, y, w, h, col, neige = 1) => {
  c.fillStyle = dark(col, 0.3); c.beginPath(); c.moveTo(0, y - h); c.lineTo(w, y); c.quadraticCurveTo(0, y + w * 0.62, -w, y); c.closePath(); c.fill();
  c.fillStyle = col; c.beginPath(); c.moveTo(0, y - h); c.lineTo(w * 0.24, y + w * 0.28); c.quadraticCurveTo(-w * 0.55, y + w * 0.26, -w, y); c.closePath(); c.fill();
  if (!neige) return;
  c.fillStyle = WH; c.beginPath(); c.moveTo(0, y - h - 1); c.lineTo(w * 0.52, y - h * 0.46); c.quadraticCurveTo(w * 0.36, y - h * 0.2, w * 0.2, y - h * 0.4); c.quadraticCurveTo(0, y - h * 0.02, -w * 0.2, y - h * 0.34); c.quadraticCurveTo(-w * 0.42, y - h * 0.1, -w * 0.56, y - h * 0.43); c.closePath(); c.fill();
};
const sapin = (c, h, w, n, col) => { cyl(c, 0, 0, w * 0.2, h * 0.2, BO); for (let i = 0; i < n; i++) { const u = i / n; jupe(c, -h * (0.13 + u * 0.62), w * (1 - u * 0.58), h * (0.94 / n + 0.14) * (1 - u * 0.12), i % 2 ? light(col, 0.08) : col); } };
const fen = (c, x, y, w, h) => { re(c, x - 1.6, y - 1.6, w + 3.2, h + 3.2, WH, 2); re(c, x, y, w, h, '#ffd34d', 1); re(c, x + w / 2 - 0.7, y, 1.4, h, WH); };
// Maison à pignon : façade de demi-largeur w, murs m, faîte h, profondeur vers l'arrière.
const pignon = (c, w, m, h, d, mur, toit = WH) => {
  po(c, dark(mur, 0.4), -w, 0, w, 0, w, 6, -w, 6); po(c, mur, -w, 0, -w, -m, 0, -h + 5, w, -m, w, 0); po(c, dark(mur, 0.16), 0, 0, 0, -h + 5, w, -m, w, 0);
  const o = w * 0.2, s = (h - m) / w, y = -m + o * s;
  po(c, toit, -w - o, y, 0, -h, 0, -h - d, -w - o, y - d); po(c, dark(toit, 0.2), w + o, y, 0, -h, 0, -h - d, w + o, y - d);
  po(c, light(SN, 0.5), -w - o, y, 0, -h, 0, -h + 8, -w - o, y + 8); po(c, SN, w + o, y, 0, -h, 0, -h + 8, w + o, y + 8);
};
const caillou = (c, h, w, col) => {
  po(c, dark(col, 0.42), -w, 0, -w * 0.4, w * 0.34, w * 0.5, w * 0.32, w, -h * 0.06, w * 0.72, -h * 0.52, w * 0.1, -h, -w * 0.62, -h * 0.6);
  po(c, col, -w, 0, -w * 0.62, -h * 0.6, w * 0.1, -h, w * 0.16, -h * 0.4, -w * 0.12, w * 0.33, -w * 0.4, w * 0.34); po(c, light(col, 0.22), -w * 0.62, -h * 0.6, w * 0.1, -h, w * 0.16, -h * 0.4, -w * 0.3, -h * 0.32);
  po(c, WH, -w * 0.62, -h * 0.6, w * 0.1, -h - 2, w * 0.72, -h * 0.52, w * 0.4, -h * 0.6, w * 0.2, -h * 0.5, -w * 0.05, -h * 0.68, -w * 0.3, -h * 0.5);
};

/* ---------- Catalogue : hauteur, rayon au sol, points, dessin. La boule prend tout ce qui est moins haut qu'elle. ---------- */
const T = {
  manchot: [20, 8, 10, c => { el(c, -4, 0, 4, 2, '#ff9d2e'); el(c, 4, 0, 4, 2, '#ff9d2e'); el(c, 0, -9, 8, 10, INK); el(c, -8, -9, 2.6, 6.5, '#3a2a66', 0.35); el(c, 8, -9, 2.6, 6.5, INK, -0.35); el(c, -0.4, -7.5, 5.4, 7.6, WH); el(c, -2.6, -14, 1.9, 2.2, WH); el(c, 2.6, -14, 1.9, 2.2, WH); el(c, -2.4, -13.7, 1, 1.2, INK); el(c, 2.8, -13.7, 1, 1.2, INK); po(c, '#ff9d2e', -2, -12, 2, -12, 0, -8.6); }],
  fanion: [30, 5, 15, (c, k) => { li(c, INK, 2.6, 0, 0, 0, -29); po(c, k, 0, -30, 17, -24, 0, -16); po(c, dark(k, 0.2), 0, -23, 17, -24, 0, -16); el(c, 0, 0, 4, 2.4, SN); }],
  bonhomme: [30, 10, 15, c => { ball(c, 0, -8, 10, WH, SN); ball(c, 0, -21, 7, WH, SN); re(c, -6.6, -18.4, 13.2, 3.6, CO, 1.8); re(c, 2, -17, 3.6, 7, dark(CO, 0.15), 1.6); el(c, -2.6, -22.6, 1.1, 1.3, INK); el(c, 2.4, -22.6, 1.1, 1.3, INK); po(c, '#ff9d2e', -1, -21.6, 7, -20, -1, -19); re(c, -6.5, -28.4, 13, 2.4, INK, 1); re(c, -4.4, -35, 8.8, 7.4, INK, 1.5); re(c, -4.4, -30.4, 8.8, 2, CO); }],
  sapinet: [34, 12, 20, c => sapin(c, 34, 13, 2, '#2fb374')],
  skieur: [36, 10, 45, null],
  igloo: [48, 27, 60, c => { dome(c, 0, 0, 31, '#e8f5ff', 46); c.strokeStyle = '#8fbce6'; c.lineWidth = 1.8; for (const [a, b] of [[30, 12], [25, 27], [15, 39]]) { c.beginPath(); c.ellipse(0, -b, a, a * 0.42, 0, 0.1, Math.PI - 0.1); c.stroke(); } for (const [x, y] of [[-23, 0], [24, 0], [-17, -17], [15, -18], [-1, -28]]) li(c, '#8fbce6', 1.8, x, y, x * 0.94, y - 12); el(c, 0, 9, 16, 17, '#c3e0f8'); el(c, 0, 13, 11, 13, INK); }],
  sapin: [68, 17, 55, c => sapin(c, 68, 23, 3, '#1f9e68')],
  dameuse: [80, 38, 110, (c, k) => { box(c, -24, 6, 17, 58, 13, INK, 6); box(c, 24, 6, 17, 58, 13, INK, 6); box(c, 0, 4, 48, 50, 24, k, 6); box(c, 0, -4, 38, 32, 60, k, 6); re(c, -16, -56, 32, 20, CY, 4); po(c, WH, -10, -56, -3, -56, -11, -36, -16, -36); re(c, -19, -76, 38, 9, WH, 4); box(c, 0, 26, 74, 9, 13, JA, 2); for (let i = -3; i < 4; i++) po(c, INK, i * 11 - 3, 16, i * 11 + 2, 16, i * 11 - 2, 28, i * 11 - 7, 28); el(c, -17, -20, 4, 4, '#fff2b0'); el(c, 17, -20, 4, 4, '#fff2b0'); }],
  cabane: [86, 38, 120, (c, k) => { pignon(c, 34, 42, 66, 20, k); for (let i = 1; i < 5; i++) li(c, dark(k, 0.26), 1.6, -33, -i * 9, 33, -i * 9); re(c, -9, -28, 18, 32, dark(k, 0.5), 3); el(c, 5, -12, 1.8, 1.8, JA); fen(c, -27, -30, 11, 13); fen(c, 16, -30, 11, 13); }],
  grand: [116, 27, 110, c => sapin(c, 116, 34, 4, '#168a60')],
  chalet: [112, 58, 240, (c, k) => { box(c, 30, -84, 15, 14, 44, '#c9566a', 2); el(c, 30, -128, 10, 5, WH); pignon(c, 52, 60, 100, 32, k); re(c, -54, -4, 108, 12, dark(k, 0.5), 2); re(c, -11, -32, 22, 34, dark(k, 0.55), 11); fen(c, -40, -30, 18, 18); fen(c, 22, -30, 18, 18); fen(c, -9, -74, 18, 16); re(c, -48, -52, 96, 5, WH, 2); for (let i = 0; i < 9; i++) re(c, -46 + i * 11, -52, 4, 13, WH, 1); re(c, -48, -41, 96, 4, WH, 2); }],
  pylone: [190, 15, 200, c => { cyl(c, 0, 0, 15, 12, '#c8d2f0'); cyl(c, 0, -10, 8, 164, '#5b6bd6', 5); re(c, -46, -184, 92, 10, '#5b6bd6', 5); re(c, -46, -177, 92, 4, dark('#5b6bd6', 0.3), 2); for (const x of [-40, 40]) { el(c, x, -190, 9, 9, INK); el(c, x, -190, 4, 4, JA); } for (let i = 0; i < 3; i++) re(c, -7 + i * 0.6, -50 - i * 34, 14 - i * 1.2, 9, i % 2 ? WH : CO, 1); }],
  hotel: [172, 88, 520, (c, k) => { c.scale(1.6, 1.6); box(c, 0, -10, 108, 44, 78, k, 3); re(c, -54, -26, 108, 4, dark(k, 0.55)); re(c, -56, -108, 112, 34, WH, 5); re(c, -56, -80, 112, 7, SN, 3); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) if (j < 2 || i < 2 || i > 3) fen(c, -47 + i * 17.2, -68 + j * 20, 8, 11); re(c, -13, -28, 26, 32, INK, 4); re(c, -9, -23, 18, 27, '#ffd34d', 2); re(c, -1, -23, 2, 27, INK); re(c, -20, -34, 40, 8, RED, 4); li(c, INK, 2, 0, -108, 0, -116); po(c, RED, 0, -117, 14, -112, 0, -107); }],
  eglise: [190, 48, 700, c => { const k = '#f4d9b0'; c.scale(1.41, 1.41); pignon(c, 34, 44, 70, 24, k); box(c, 0, 4, 28, 24, 88, k, 2); po(c, '#5b6bd6', -17, -96, 17, -96, 0, -144); po(c, dark('#5b6bd6', 0.25), 3, -92, 17, -96, 0, -144); po(c, WH, -9, -118, 9, -118, 0, -145); el(c, 0, -70, 10, 10, WH); li(c, INK, 2.2, 0, -76, 0, -70, 5, -68); re(c, -7, -24, 14, 30, dark(BO, 0.4), 7); fen(c, -28, -28, 9, 14); fen(c, 19, -28, 9, 14); }],
  gondole: [44, 26, 160, (c, k) => { li(c, INK, 3.4, 0, -40, 0, -66); re(c, -25, -44, 50, 46, dark(k, 0.28), 13); re(c, -25, -44, 50, 38, k, 13); re(c, -18, -36, 36, 19, '#bfeaff', 6); c.save(); c.beginPath(); c.roundRect(-18, -36, 36, 19, 6); c.clip(); c.translate(0, -19); c.scale(0.62, 0.62); pepin(c, { suit: VI }); c.restore(); re(c, -12, -46, 24, 6, INK, 3); }],
  rocher: [1, 0.32, 0, (c, k) => caillou(c, 100, 36, k)],
};
const OF = { fanion: [CO, BL], skieur: ['#ff7a1a', VI, BL, '#e8357a'], dameuse: [CO], cabane: ['#c8743c', '#b5524a'], chalet: ['#d08345', '#b4553f', '#8d6bd1'], hotel: ['#ff8a70', '#7fb4ff'], gondole: [JA, CO, CY], rocher: ['#7f76b8', '#6d6aa8'] };
// Premier passage où chaque famille devient assez petite.
const PALIER = [['sapin', 'Sapins au menu !'], ['cabane', 'Cabanes au menu !'], ['chalet', 'Chalets au menu !'], ['hotel', 'Hôtels au menu !'], ['eglise', 'Même l’église !']];

/* ---------- La montagne : cinq régions, chacune tire ses passages dans le même sac ---------- */
const KIT = {
  foret: { S: ['manchot', 'bonhomme', 'manchot'], M: ['sapinet'], B: ['sapin'], R: 60, len: 4900, nom: '' },
  station: { S: ['fanion', 'skieur', 'fanion'], M: ['sapinet', 'igloo', 'sapinet'], B: ['sapin', 'dameuse'], R: 90, len: 5700, nom: 'La station' },
  volcan: { S: ['sapinet', 'bonhomme', 'sapinet'], M: ['sapin', 'igloo'], B: ['grand', 'cabane'], R: 130, len: 5700, nom: 'Le volcan' },
  avalanche: { S: ['skieur', 'sapinet'], M: ['sapin', 'cabane'], B: ['grand'], R: 205, len: 5700, nom: 'Avalanche !' },
  village: { S: ['skieur', 'sapin', 'bonhomme'], M: ['cabane', 'chalet'], B: ['hotel', 'chalet'], R: 250, len: 6400, nom: 'Le village' },
};
function relief(r) {
  const g = { obs: [], pistes: [], laves: [], sauts: [], vagues: [], regions: [], passages: [] };
  const add = (k, p, x, h) => { const [hh, rr, v] = T[k], z = zoomAt(p), o = { k, p, x, h: h || hh, r: (k === 'rocher' ? h * rr : rr), v: Math.round((k === 'rocher' ? h * 0.4 : v) * prime(p)), col: OF[k] ? r.pick(OF[k]) : WH, st: 0, ph: r() * TAU, shk: 0, flip: r() < 0.5 ? -1 : 1 }; o.hp = o.h * z; o.rp = o.r * z; o.x = clamp(x, -HW + Math.min(o.rp, 60) * 0.7, HW - Math.min(o.rp, 60) * 0.7); if (k === 'gondole') o.alt = 145; g.obs.push(o); return o; };
  const piste = (a, b, x, w, amp = 0, ph = 0) => { g.pistes.push({ a, b, w, x: p => x + amp * Math.sin((p - a) * 0.0068 + ph) }); return g.pistes.at(-1); };
  const lave = (p, len, x0, x1) => g.laves.push({ a: p, b: p + len, x0, x1, ph: r() * TAU });
  const facile = k => k === KIT.foret || k === KIT.station;                                     // deux premières régions : moins de gros morceaux, pour que tout le monde grossisse
  // Chaque passage occupe environ 950 px. m = miroir.
  const PASS = {
    serpent(p, k, m) { const ph = r.range(-0.2, 0.2), f = i => m * 112 * Math.sin(i * 0.52 + ph); for (let i = 0; i < 13; i++) add(k.S[i % k.S.length], p + 40 + i * 70, f(i)); if (!facile(k)) add(k.B[0], p + 270, -m * 45); add(k.B[k.B.length - 1], p + 690, m * 50); add(k.M[0], p + 270, m * 40); add(k.M[0], p + 690, -m * 45); if (k === KIT.foret) add('skieur', p + 640, -m * 20); },
    fourche(p, k, m) {                                                                         // riche et serré d'un côté, piste damée et maigre de l'autre
      for (let i = 0; i < 4; i++) if (i !== 2 && !(i && facile(k) && i < 3)) add('rocher', p + 190 + i * 165, r.range(-8, 8), k.R * r.range(0.85, 1.15));
      piste(p - 40, p + 930, -m * 92, 62); for (let i = 0; i < 5; i++) add(k.S[i % k.S.length], p + 150 + i * 150, -m * 92 + r.range(-14, 14));
      for (let i = 0; i < 6; i++) add(k.M[i % k.M.length], p + 170 + i * 122, m * (i % 2 ? 125 : 68)); if (!facile(k)) add(k.B[0], p + 360, m * 138);
    },
    champ(p, k, m) {
      const c = [-128, -64, 0, 64, 128]; for (let j = 0; j < 4; j++) { const l = r.shuffle([k.M[0], k.S[0], k.M[k.M.length - 1], j === 1 ? k.B[0] : j > (facile(k) ? 2 : 1) ? 'rocher' : k.M[0], k.S[1]]); l.forEach((t, i) => add(t, p + 90 + j * 215 + (i % 2) * 70, c[i] + r.range(-12, 12), t === 'rocher' ? k.R * 0.9 : 0)); }
      piste(p - 20, p + 930, m * 58, 74, 40, r() * TAU);
    },
    portes(p, k, m) {                                                                          // trois barrages, une ouverture chacun
      let x = m * 100; piste(p + 20, p + 900, -m * 74, 70); for (let j = 0; j < 3; j++) { const q = p + 170 + j * 300; for (const u of j === 1 && facile(k) ? [-125, 0, 125] : [-135, -68, 0, 68, 135]) if (facile(k) ? Math.abs(u - x) > 69 && Math.abs(u - x) < 180 : Math.abs(u - x) > 52) add(j === 1 ? 'rocher' : k.B[0], q, u, j === 1 ? k.R : 0); for (let i = 0; i < 3; i++) add(k.S[i % k.S.length], q - 60 + i * 60, x + (i - 1) * 8); add(k.M[0], q + 130, x * 0.2); x = j ? m * 70 : -m * 100; }
    },
    saut(p, k, m, lv) {                                                                        // tremplin vers les cabines, ou grand tour par le bord
      const x = m * 66; g.sauts.push({ p: p + 150, x, w: 51, len: 95, h: 42 }); for (let i = 0; i < 3; i++) add(k.S[0], p + 10 + i * 45, x);
      if (lv) lave(p + 340, 170, m > 0 ? -62 : -215, m > 0 ? 215 : 62); else for (const u of [-1, 0, 1, 2]) add('rocher', p + 390 + Math.abs(u) * 14, m * (u * 66 + 8), k.R * 0.75);
      for (let i = 0; i < 3; i++) { const o = add('gondole', p + 330 + i * 105, x); o.x = x; } add('pylone', p + 660, m * 158); for (let i = 0; i < 3; i++) add(k.M[i % k.M.length], p + 740 + i * 70, x - m * 40 + i * m * 34); add(k.S[1], p + 420, -m * 118); add(k.S[1], p + 520, -m * 118); add(k.B[0], p + 800, -m * 100);
    },
    file(p, k, m) { const l = piste(p - 30, p + 960, m * 46, 66, 34, r() * TAU); for (let i = 0; i < 6; i++) { const q = p + 150 + i * 130; const o = add('skieur', q, l.x(q)); o.va = 92; o.l = l; } for (let i = 0; i < 4; i++) add(k.M[i % k.M.length], p + 130 + i * 210, -m * (i % 2 ? 128 : 84)); add(k.B[k.B.length - 1], p + 660, -m * 52); },
    coulee(p, k, m) {                                                                          // deux coulées, un pont de neige chacune
      lave(p + 170, 120, m > 0 ? -215 : -30, m > 0 ? 30 : 215); lave(p + 610, 130, m > 0 ? -20 : -215, m > 0 ? 215 : 20); for (let i = 0; i < 4; i++) add(k.S[i % k.S.length], p + 130 + i * 60, m * 98); for (let i = 0; i < 4; i++) add(k.M[i % 2], p + 560 + i * 66, -m * 95); add(k.B[0], p + 440, m * 142); add(k.M[0], p + 400, m * 40); add(k.B[1] || k.B[0], p + 830, -m * 30); add(k.M[1] || k.M[0], p + 820, m * 100);
    },
    rue(p, k, m) { piste(p - 20, p + 960, 0, 52); for (let i = 0; i < 4; i++) { add(i === 2 ? 'hotel' : i % 2 ? 'chalet' : 'cabane', p + 130 + i * 215, -m * 122); add(i === 1 ? 'chalet' : 'cabane', p + 200 + i * 215, m * 124); } for (let i = 0; i < 5; i++) add(k.S[i % 2], p + 110 + i * 160, r.range(-26, 26)); add('rocher', p + 900, m * 20, k.R * 0.7);  },
    place(p, k, m) { add('eglise', p + 520, m * 70); for (let i = 0; i < 5; i++) add(k.S[i % 3], p + 120 + i * 80, -m * (40 + i * 22)); add('chalet', p + 250, m * 105); add('hotel', p + 880, -m * 90); add('chalet', p + 560, -m * 118); add('rocher', p + 740, m * 130, k.R * 0.75); },
    vague(p, k, m) {                                                                           // l'avalanche double par un côté ; longer son bord nourrit la boule
      const e = r.range(-36, -14), ph = r() * TAU, v = { a: p + 120, b: p + 860, s: m, e: q => e + 22 * Math.sin(q * 0.008 + ph) }; g.vagues.push(v);
      for (let i = 0; i < 6; i++) { const q = p + 150 + i * 115; add(k.S[i % 2], q, m * (v.e(q) - 34)); } add(k.B[0], p + 330, -m * 140); add(k.M[0], p + 500, -m * 100); add('rocher', p + 640, -m * 156, k.R * 0.6); add(k.M[1], p + 790, -m * 130);
    },
  };
  const SAC = { foret: ['serpent', 'champ', 'fourche', 'portes'], station: ['file', 'saut', 'fourche', 'file', 'portes'], volcan: ['coulee', 'saut', 'coulee', 'fourche', 'champ'], avalanche: ['vague', 'champ', 'vague', 'vague', 'serpent'], village: ['rue', 'saut', 'coulee', 'champ', 'place'] };
  let p = 520, mir = r() < 0.5 ? 1 : -1;
  for (const [n, k] of Object.entries(KIT)) {
    g.regions.push({ n, a: p, nom: k.nom }); let l = r.shuffle(SAC[n]); const pas = k.len / l.length;
    if (n === 'foret') l = ['serpent', ...l.filter(x => x !== 'serpent')]; else if (n === 'avalanche') { l = l.filter(x => x !== 'vague'); l = ['vague', l[0], 'vague', l[1], 'vague']; }
    if (n === 'village') l = [...l.filter(x => x !== 'place'), 'place'];                        // l'église en dernier
    l.forEach((x, i) => { mir = r() < 0.65 ? -mir : mir; g.passages.push({ p: p + i * pas, x }); PASS[x](p + i * pas, k, mir, n === 'volcan' || n === 'village'); }); p += k.len;
  }
  piste(END - 1000, END - 380, 0, 150);                                                        // dernière ligne droite damée : on ne se refait pas ici
  const near = (o, l) => o.p > l.a - 25 && o.p < l.b + 25 && o.x > l.x0 - o.rp * 0.6 && o.x < l.x1 + o.rp * 0.6;   // rien ne pousse dans la lave
  g.obs = g.obs.filter(o => o.k === 'gondole' || !g.laves.some(l => near(o, l))).sort((a, b) => a.p - b.p); return g;
}

/* ---------- Partie ---------- */
const SP = new Map();                                                // sprites gardés d'un essai à l'autre
const DU = { hotel: 200, eglise: 230, pylone: 215, chalet: 175, grand: 135, cabane: 130, dameuse: 115, rocher: 135, igloo: 90, sapin: 90, gondole: 80 };
const spr = (k, col) => { const id = k + col; let s = SP.get(id); if (!s) { const u = DU[k] || 54, f = u > 150 ? 0.62 : 1; SP.set(id, s = { u, c: sprite(Math.ceil(u * f), c => { c.scale(f, f); c.translate(u / 2, u * 0.84); T[k][3](c, col); }) }); } return s; };
const put = (c, k, col, sx, sy = sx) => { const s = spr(k, col); c.drawImage(s.c, -s.u / 2 * sx, -s.u * 0.84 * sy, s.u * sx, s.u * sy); };

export function create(env) {
  const { rng: r, fx, snd, view } = env, T0 = relief(r), { obs, pistes, laves, sauts, vagues, regions } = T0;
  const g = { ...T0, phase: 'run', p: 0, x: 0, tx: 0, r: R0, v: V0, alt: 0, vy: 0, z: ZA, combo: 0, best: 0, m: 1, score: 0, mange: 0, chocs: 0, inv: 0, lent: 0, frais: 0, dame: 0, brule: 0, brules: 0, frappes: 0, sauts2: 0, gond: 0, bord: 0, t: 0, end: END, HW, zoomAt, dist: 0, octX: p => octX(p), oct: { p: END + 260, x: 0, alt: 0, rot: 0, m: 0 } };
  const phO = r() * TAU, colle = [], deb = [], trace = []; let lo = 0, drag = null, say = null, gain = null, reg = 0, rolX = 0, rolY = 0, pal2 = -1, C = {}, sol = 'frais', son = 0, vu = 0, pop = 0, camx = 0, lastT = 0, vir = 0, fini = null, but = 0;
  const dire = (s, col = WH) => { say = { s, col, t: 0 }; };
  const appetit = () => { const u = g.r / refR(g.p); return u > 1 ? u ** -2 : Math.min(1.6, u ** -1.2); }, grossir = k => { g.r += g.r * k * appetit(); };
  const rp = () => g.r * g.z, octX = p => 92 * Math.sin(p * 0.0042 + phO);
  const pistAt = (p, x) => pistes.some(l => p > l.a && p < l.b && Math.abs(x - l.x(p)) < l.w);
  const palier = PALIER.filter(([k]) => T[k][0] > g.r * 2);

  function points(n, big) { n = Math.max(1, Math.round(n * MU[g.m - 1] / 14)); g.score += n; env.score(g.score); if (gain && gain.t < 0.32) { gain.n += n; gain.t = Math.min(gain.t, 0.12); gain.big ||= big; } else gain = { n, t: 0, big }; }
  function manger(o) {
    o.st = 1; g.mange++; g.combo++; g.best = Math.max(g.best, g.combo); const was = g.m; let l = 0; while (l < 4 && g.combo >= LV[l + 1]) l++; g.m = l + 1;
    const big = o.h > g.r * 1.15, R = rp(); grossir(0.011 * Math.min(1, o.h / g.r / 2) ** 1.5); pop = big ? 1 : 0.5;
    points(o.v, big); snd.pop(Math.min(26, 3 + (g.combo % 24))); env.vib(big ? 18 : 6);
    if (o.k === 'gondole') { g.gond++; snd.note(8 + g.gond % 5, { v: 0.12 }); }
    if (o.k === 'skieur') { snd.tone(820, 0.13, { type: 'triangle', v: 0.09, to: 1400 }); snd.tone(1300, 0.24, { type: 'triangle', v: 0.06, to: 420, at: 0.12 }); }
    if (big) { snd.thud(0.22); snd.noise(0.2, { v: 0.09, f: 700, to: 200 }); fx.shake(3 + o.h * 0.02); }
    if (g.m > was) { snd.note(5 + g.m * 2, { v: 0.14, d: 0.4 }); snd.note(8 + g.m * 2, { v: 0.1, at: 0.07, d: 0.4 }); but = 1; }
    const X = 200 + (o.x - camx), Y = YB - g.alt - 6; fx.burst(X, Y, [WH, '#cfe6fb', '#a9cdf0'], big ? 16 : 6, { sp: big ? 210 : 120, r: big ? 7 : 4, up: 90, g: 420, life: 0.5 }); if (o.h >= 90) fx.burst(X, Y - 30, [o.col, dark(o.col === WH ? BO : o.col, 0.2), JA], 12, { sp: 260, r: 5, up: 140, g: 520, life: 0.7 });
    if (o.k === 'eglise') [0, 0.28, 0.56].forEach(at => { snd.tone(523, 0.9, { v: 0.12, at }); snd.tone(1318, 0.6, { v: 0.05, at }); });
    if (o.k !== 'rocher' || o.h < g.r) { const dx = clamp((o.x - g.x) / R, -0.8, 0.8), n = Math.hypot(dx, 0.35, 0.7); colle.push({ k: o.k, col: o.col, h: Math.min(o.h, g.r * 1.05), s: Math.min(1, g.r * 1.05 / o.h), v: [dx / n, -0.35 / n, 0.7 / n], r: g.r, ph: o.ph }); if (colle.length > 30) colle.shift(); }
    while (palier.length && T[palier[0][0]][0] <= g.r * 2) { const [k, s] = palier.shift(); env.feat?.(); dire(s, '#ffe27a'); snd.good(); fx.ring(200 + g.x - camx, YB - rp(), WH, rp(), rp() + 120, 0.5, 12); }
  }
  const lacher = (n, force) => { for (let i = 0; i < n && colle.length; i++) { const [q] = colle.splice(Math.random() * colle.length | 0, 1); jeter(q, force); } };
  const jeter = (q, f = 1) => deb.push({ ...q, p: g.p, x: g.x + q.v[0] * rp(), alt: rp() * (1 + q.v[1]) + g.alt, vp: g.v * (0.3 + Math.random() * 1.1) * f, vx: (Math.random() - 0.5) * 460 * f + q.v[0] * 160, va: (240 + Math.random() * 330) * f, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, t: 0, z: g.z });
  function choc(fort, mot) {
    g.chocs++; g.inv = 1; g.lent = 1; const u = doux(g.p), d = g.r - Math.min(g.r, Math.max(refR(g.p) * lerp(0.6, 0.8, u), g.r * (1 - fort * lerp(1, 0.55, u)))); g.r -= d; g.m = Math.max(1, g.m - 1); g.combo = LV[g.m - 1];
    if (g.alt <= 0) { g.vy = 300; g.alt = 0.1; } lacher(Math.ceil(colle.length * 0.45)); fx.freeze(0.07); fx.shake(16); snd.bad(); snd.thud(0.38); snd.noise(0.35, { v: 0.16, f: 1600, to: 260 }); env.vib([40, 30, 40]);
    const X = 200 + g.x - camx; fx.burst(X, YB - rp(), [WH, WH, '#a9cdf0'], 34, { sp: 330, r: 10, up: 120, g: 600, life: 0.75 }); fx.ring(X, YB - rp(), RED, rp(), rp() + 80, 0.35, 10); if (mot) dire(mot);
  }
  function update(dt) {
    g.t += dt; g.z = zoomAt(g.p); if (g.phase !== 'run') return finale(dt);
    g.inv = Math.max(0, g.inv - dt * 1.6); g.lent = Math.max(0, g.lent - dt * 1.5); g.v = lerp(V0, V1, g.p / END) * (1 - 0.5 * g.lent); const p0 = g.p; g.p += g.v * dt;
    const bord = HW - rp() * 0.55, lim = lerp(bord, Math.min(bord, 105), clamp((g.p - END + 700) / 500, 0, 1)); g.tx = clamp(g.tx, -lim, lim);
    const vx = clamp((g.tx - g.x) * 13, -680, 680); g.x = clamp(g.x + vx * dt, -lim, lim); const a = g.v * dt / Math.max(24, rp()) * 0.62; rolX += a; rolY += vx * dt / Math.max(24, rp()) * 0.7;
    // Tremplins et vol
    if (g.alt > 0 || g.vy > 0) { g.vy -= 980 * dt; g.alt += g.vy * dt; if (g.alt <= 0) atterrir(); }
    else for (const s of sauts) if (g.p > s.p && g.p < s.p + s.len && Math.abs(g.x - s.x) < s.w + 8) { g.alt = 0.01; g.monte = s; break; }
    if (g.monte) { const s = g.monte, u = (g.p - s.p) / s.len; if (u < 1) { g.alt = Math.max(1, s.h * u * u); g.vy = 1; } else { g.monte = null; g.vy = 470; g.sauts2++; snd.tone(260, 0.4, { type: 'triangle', v: 0.14, to: 900 }); snd.noise(0.5, { v: 0.09, f: 600, to: 2400 }); fx.burst(200 + g.x - camx, YB - 20, [WH, '#cfe6fb'], 18, { sp: 200, r: 6, up: 60, life: 0.5 }); } }
    // Neige fraîche : la boule grossit ; piste damée : elle s'use ; vol : rien.
    const vol = g.alt > 0; sol = vol ? 'air' : pistAt(g.p, g.x) || g.p > END - 1000 ? 'dame' : 'frais';
    if (sol === 'frais') { grossir(lerp(3, 6, doux(g.p)) * (g.p - p0) / END); g.frais += dt; } else if (sol === 'dame') { g.dame += dt; if (g.p < END - 1000) g.r *= Math.exp(-3 * (g.p - p0) / END); }
    // Lave : elle ronge la boule tant qu'on roule dessus.
    let feu = false; if (!vol) for (const l of laves) if (g.p > l.a + 6 && g.p < l.b - 6 && g.x > l.x0 - rp() * 0.3 + 14 && g.x < l.x1 + rp() * 0.3 - 14) feu = true;
    if (feu) { g.r = Math.max(refR(g.p) * 0.55, g.r * Math.exp(-dt * 0.95)); if (!g.brule) { g.brules++; if (g.m > 1) { g.m--; g.combo = LV[g.m - 1]; } env.vib(30); lacher(3, 0.7); } g.brule = 0.25; if (snd.ok('lave', 90)) snd.noise(0.22, { v: 0.12, f: 5200, to: 1800 }); if (Math.random() < dt * 60) fx.burst(200 + g.x - camx + (Math.random() - 0.5) * rp(), YB - 8, [WH, '#ffd36b', '#e8f3ff'], 2, { sp: 70, r: 8, up: 150, g: -120, life: 0.7 }); } else g.brule = Math.max(0, g.brule - dt);
    // Avalanche
    for (const w of vagues) { if (g.p < w.a - 560 || g.p > w.b) continue; const s = w.s * g.x - w.e(g.p); if (!w.cri) { w.cri = 1; dire('Avalanche !', '#ffe27a'); snd.noise(1.6, { v: 0.2, f: 120, to: 420, q: 0.6 }); env.vib([60, 40, 60, 40, 60]); }
      if (snd.ok('gronde', 170)) snd.noise(0.32, { v: 0.1, f: 190, to: 120, q: 0.5 }); if (g.p < w.a) continue;
      if (s + rp() * 0.3 > 14 && !g.inv && g.p > w.a + 25 && g.p < w.b - 80) { g.frappes++; choc(0.17); g.inv = 1.6; g.tx = Math.min(w.s * g.tx, w.e(g.p) - rp() * 0.4 - 78) * w.s; drag = drag && { x: drag.lx, tx: g.tx, lx: drag.lx }; } else if (s + rp() > -46 && !vol) { grossir(5 * (g.p - p0) / END); g.bord += dt; if ((g.surf = (g.surf || 0) + dt) > 0.12) { g.surf -= 0.12; points(45); snd.note(4 + (g.bord * 8 | 0) % 9, { v: 0.06, d: 0.1 }); } if (Math.random() < dt * 40) fx.burst(200 + g.x - camx + w.s * rp() * 0.8, YB - 6, [WH, '#cfe6fb'], 2, { sp: 130, r: 5, up: 120, g: 380, life: 0.5 }); } }
    // Objets
    const R = rp(); while (lo < obs.length && obs[lo].p < g.p - 700) lo++;
    for (let i = lo; i < obs.length; i++) {
      const o = obs[i], d = o.p - g.p; if (d > 1500) break; if (o.st) continue; if (o.shk > 0) o.shk -= dt;
      if (o.va && d < 1100) { o.p += o.va * dt; o.x = clamp(o.l.x(Math.min(o.p, o.l.b)) + Math.sin(g.t * 2.2 + o.ph) * 22, -150, 150); }
      if (d > R * 0.4 + 6 || d < -R * 0.55 - 6) continue; const dx = Math.abs(o.x - g.x);
      if (o.k === 'gondole') { if (dx < R * 0.9 + 30 && g.alt + R * 2 > o.alt - 6) manger(o); continue; }
      if (g.alt > o.hp * 0.8) continue;
      if (o.h <= g.r * 2) { if (dx < R * 0.92 + o.rp * 0.7) manger(o); } else if (dx < R * 0.52 + o.rp * 0.55 && !g.inv && !vol) { o.shk = 0.6; g.dernier = o.k; choc(0.18); }
    }
    while (reg < regions.length && g.p > regions[reg].a - 300) { const q = regions[reg++]; if (q.nom && q.n !== 'avalanche') dire(q.nom); }
    if (snd.ok('roule', 95)) snd.noise(0.17, sol === 'air' ? { v: 0.012, f: 2600 } : sol === 'frais' ? { v: 0.03 + g.r * 0.0002, f: 760 - g.r * 4, q: 0.7 } : { v: 0.022, f: 2300, q: 1.6 });
    const cm = g.r / 10; env.side(cm.toFixed(1).replace('.', ',') + '\u00a0m');
    if (g.p >= END) impact();
  }
  function atterrir() {
    g.alt = 0; const fort = g.vy < -420; g.vy = 0; if (!fort) return; pop = 1; const R = rp(); snd.thud(0.34); fx.shake(9); fx.ring(200 + g.x - camx, YB, WH, R, R * 2.4, 0.4, 14); fx.burst(200 + g.x - camx, YB, [WH, '#cfe6fb', '#a9cdf0'], 26, { sp: 280, r: 8, up: 110, g: 560, life: 0.65 });
    for (let i = lo; i < obs.length && obs[i].p < g.p + R + 90; i++) { const o = obs[i]; if (!o.st && !o.alt && o.h <= g.r * 2 && o.p > g.p - R - 60 && Math.abs(o.x - g.x) < R + 62) manger(o); }   // l'onde de choc ramasse autour
  }
  /* ---------- Octave prend son envol ---------- */
  function impact() {
    const o = g.oct; o.x = octX(END); const e = Math.abs(o.x - g.x), pile = clamp(1.12 - e / 105, 0, 1), k = clamp((g.r - 54) / 68, 0.02, 1.25); g.pile = pile; g.phase = 'vol'; g.ft = 0;
    g.dist = Math.max(3, Math.round(620 * k ** 1.3 * (0.62 + 0.38 * pile))); g.fd = 1.3 + 3.2 * Math.min(1, g.dist / 520); g.r1 = rp(); g.alt = 0;
    fx.freeze(0.1); fx.shake(10 + g.dist * 0.03); snd.thud(0.45); snd.noise(0.7, { v: 0.2, f: 1400, to: 150 }); env.vib([80, 40, 120]); lacher(30, 0.7 + g.dist * 0.001); if (g.dist > 60) snd.tone(300, 0.9, { type: 'triangle', v: 0.16, to: 1300 }); else snd.tone(200, 0.12, { v: 0.2, to: 110 });
    const X = 200 + g.x - camx; fx.burst(X, YB - 90, [WH, '#cfe6fb', CY, '#7fd8ff'], 60, { sp: 380, r: 9, up: 200, g: 620, life: 1 }); fx.burst(X, YB - 60, [BO, dark(BO, 0.3), JA], 20, { sp: 330, r: 7, up: 180, g: 620, life: 0.9 }); fx.ring(X, YB - 60, WH, 30, 260, 0.5, 18);
    dire(pile > 0.95 ? 'Plein centre !' : g.dist < 60 ? 'Poc.' : 'Bim !', '#ffe27a'); g.s0 = g.score; g.bonus = Math.round(g.dist * 1.6);
  }
  const REB = [0, 0.46, 0.71, 0.86, 0.95, 1], saut = u => { for (let i = 0; i < 5; i++) if (u < REB[i + 1]) { const w = (u - REB[i]) / (REB[i + 1] - REB[i]); return [i, 4 * w * (1 - w) * 0.42 ** i]; } return [5, 0]; };
  function finale(dt) {
    const o = g.oct; g.ft += dt; if (g.phase === 'fin') { fini.t += dt; return; }
    const u = Math.min(1, g.ft / g.fd), k = ease(u), [i, h] = saut(u); o.m = g.dist * k; o.p = END + 40 + o.m * 9; g.p = o.p; o.x *= Math.exp(-dt * 1.4); g.x *= Math.exp(-dt * 1.4); o.alt = h * clamp(g.dist * 0.85, 6, 255); o.rot += dt * (u < 0.95 ? 9 * (1 - u) + 1.5 : 0) * (g.dist > 60 ? 1 : 0.1);
    if (i !== vu && i < 5) { vu = i; snd.thud(0.36 / i); snd.pop(12 - i * 2); fx.shake(12 / i); fx.burst(200 + o.x - camx, YB, [WH, '#bfe3ff'], 22 - i * 3, { sp: 250, r: 7, up: 130, g: 560, life: 0.6 }); fx.ring(200 + o.x - camx, YB, WH, 30, 120, 0.4, 10); }
    if (snd.ok('vol', 70)) snd.tone(330 + o.m * 1.4, 0.05, { type: 'triangle', v: 0.05 }); g.score = g.s0 + Math.round(g.bonus * k); env.score(g.score);
    if (u >= 1) {
      g.phase = 'fin'; g.score = g.s0 + g.bonus; env.score(g.score); const f = g.frais / (g.frais + g.dame + 0.01);
      fini = { t: 0, a: g.dist < 40 ? 'Même pas mal.' : g.dist < 220 ? 'Il a froid.' : g.dist < 330 ? 'Beau vol !' : g.dist < 520 ? 'Quel vol !' : 'Il voit des étoiles !', b: g.chocs + g.brules >= 9 ? `Trop de chocs : ${g.chocs + g.brules}` : g.dist < 330 && f < 0.6 ? 'Cherche la neige fraîche' : g.pile < 0.6 ? 'Vise Octave en plein centre' : '' };
      if (g.dist > 160) snd.win(); else snd.note(4, { d: 0.4 }); env.end(2.2);
    }
  }

  /* ---------- Dessin ---------- */
  const CIEL = [[0, '#6cc4f5', '#f3faff'], [0.36, '#7fb8ff', '#f1f6ff'], [0.62, '#b59bf2', '#f1ecff'], [0.82, '#ff9d86', '#fff0ea'], [1, '#6c56c9', '#dcdcff']];
  function teintes() {
    const k = Math.round(clamp(g.p / END, 0, 1) * 60) / 60; if (k === pal2) return; pal2 = k; let i = 0; while (i < CIEL.length - 2 && k > CIEL[i + 1][0]) i++; const a = CIEL[i], b = CIEL[i + 1], u = Math.round((k - a[0]) / (b[0] - a[0]) * 20) / 20, ciel = mix(a[1], b[1], u), n = mix(a[2], b[2], u);
    C = { ciel, n, n2: mix(n, ciel, 0.13), n3: mix(n, ciel, 0.3), om: mix(n, '#3a55b8', 0.36), pi: mix(n, '#6fb0ea', 0.34), pi2: mix(n, '#4a8fdc', 0.5), m1: mix(ciel, WH, 0.42), m2: mix(ciel, '#3a55b8', 0.3), m3: mix(ciel, WH, 0.75) };
  }
  const Q = p => D0 / Math.max(60, D0 + p - g.p), X = (x, q) => { const d = q < 1 ? (D0 / q - D0) / 2400 : 0; return 200 + (x - camx) * q + vir * d * d; };   // vir : la piste tourne au loin, jamais près de la boule
  // Bande au sol entre deux bords fonctions de p.
  function bande(c, col, a, b, fa, fb) {
    a = Math.max(a, g.p - 330); b = Math.min(b, g.p + D0 / QM - D0); if (b <= a) return; const l = []; for (let p = a; p < b; p += 34 / Q(p)) l.push(p); l.push(b); c.fillStyle = col; c.beginPath();
    for (const p of l) { const q = Q(p); c.lineTo(X(fa(p), q), yq(q)); } for (let i = l.length - 1; i >= 0; i--) { const q = Q(l[i]); c.lineTo(X(fb(l[i]), q), yq(q)); } c.closePath(); c.fill();
  }
  function flaque(c, l, gr, col, t) {                                 // coulée en travers, bords ondulés
    const a = Math.max(l.a - gr, g.p - 330), b = Math.min(l.b + gr, g.p + D0 / QM - D0); if (b <= a) return; c.fillStyle = col; c.beginPath(); const n = 12, x0 = l.x0 - gr, x1 = l.x1 + gr;
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), q = Q(a + Math.sin(x * 0.05 + l.ph + t) * 11); c.lineTo(X(x, q), yq(q)); } for (let i = n; i >= 0; i--) { const x = lerp(x0, x1, i / n), q = Q(b + Math.sin(x * 0.045 + l.ph * 2 - t) * 11); c.lineTo(X(x, q), yq(q)); } c.closePath(); c.fill();
  }
  function fond(c, t) {
    const { x0, y0, x1 } = view, w = x1 - x0; re(c, x0, y0, w, CREST - y0 + 30, C.ciel); const k = g.p / END, par = camx * 0.12 + 46 * Math.cos(g.p * 0.00062);
    c.save(); c.translate(78 - par * 0.4, lerp(118, 142, k)); c.scale(0.8, 0.8); ball(c, 0, 0, 30, '#ff8fb3', '#d8608f'); c.strokeStyle = '#fff2cc'; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, 49, 13, -0.32, -0.35, Math.PI + 0.35); c.stroke(); c.restore();
    if (k > 0.55) { c.globalAlpha = (k - 0.55) / 0.45; for (let i = 0; i < 26; i++) el(c, x0 + (i * 97.3 % w), y0 + (i * 53.7 % (CREST - y0 - 50)), 1 + i % 3 * 0.6, 1 + i % 3 * 0.6, WH); c.globalAlpha = 1; }
    for (const [i, x, y, s] of [[0, 300, 40, 1], [1, 40, 96, 0.75], [2, 210, -14, 0.6]]) { const u = ((x + t * (5 + i * 3)) % (w + 160)) - 80 + x0; c.globalAlpha = 0.8; el(c, u, y, 34 * s, 9 * s, C.m3); el(c, u - 10 * s, y - 7 * s, 15 * s, 12 * s, C.m3); el(c, u + 11 * s, y - 5 * s, 12 * s, 9 * s, C.m3); c.globalAlpha = 1; }
    const mont = (x, h, l, col, sh, nei) => { const b = CREST + 24; po(c, col, x - l, b, x - l * 0.12, b - h, x + l * 0.08, b - h * 0.94, x + l, b); po(c, sh, x + l * 0.16, b, x - l * 0.02, b - h * 0.5, x + l * 0.08, b - h * 0.94, x + l, b); po(c, nei, x - l * 0.44, b - h * 0.64, x - l * 0.12, b - h, x + l * 0.08, b - h * 0.94, x + l * 0.36, b - h * 0.66, x + l * 0.16, b - h * 0.72, x + l * 0.02, b - h * 0.56, x - l * 0.16, b - h * 0.74, x - l * 0.28, b - h * 0.58); };
    mont(120 - par, 84, 120, C.m1, mix(C.m1, C.m2, 0.4), C.m3); mont(388 - par, 108, 130, C.m1, mix(C.m1, C.m2, 0.4), C.m3);
    // Le volcan fume, puis s'ouvre
    const vx = 262 - par * 1.3, b = CREST + 24, vh = lerp(66, 118, clamp(k * 2.4, 0, 1)) * (k > 0.6 ? lerp(1, 0.6, (k - 0.6) / 0.4) : 1), rc = '#6a4a8f';
    for (let i = 0; i < 5; i++) { const u = (t * 0.16 + i / 5) % 1; c.globalAlpha = 1 - u; ball(c, vx + Math.sin(i * 2 + t * 0.5) * 7 + u * 26, b - vh - 4 - u * 74, 7 + u * 17, mix(C.ciel, i % 2 ? WH : '#6a4a8f', 0.45)); } c.globalAlpha = 1;
    po(c, rc, vx - 92, b, vx - 20, b - vh, vx + 20, b - vh, vx + 92, b); po(c, dark(rc, 0.3), vx + 14, b, vx + 5, b - vh, vx + 20, b - vh, vx + 92, b); el(c, vx, b - vh, 20, 5, CO); po(c, CO, vx - 12, b - vh, vx + 9, b - vh, vx + 6, b - vh * 0.62, vx + 13, b - vh * 0.3, vx + 1, b - vh * 0.36, vx - 6, b - vh * 0.66); po(c, JA, vx - 7, b - vh, vx + 4, b - vh, vx + 1, b - vh * 0.72, vx - 3, b - vh * 0.7);
    mont(22 - par * 1.6, 62, 100, C.m2, mix(C.m2, '#3a55b8', 0.35), C.m1);
  }
  function terrain(c, t) {
    const { x0, y1, x1 } = view, w = x1 - x0; re(c, x0, CREST, w, y1 - CREST + 4, C.n);
    const far = g.p + D0 / QM - D0; for (let k = Math.floor((g.p - 330) / 260); k * 260 < far; k++) { const a = yq(Q(Math.max(g.p - 330, k * 260))), b = yq(Q(Math.min(far, k * 260 + 130))); if (a > b) re(c, x0, b, w, a - b, C.n2); }
    c.fillStyle = C.n3; c.beginPath(); for (let k = Math.floor((g.p - 200) / 46); k < (g.p + 1300) / 46; k++) { const h = Math.sin(k * 127.1) * 43758.5453, u = h - Math.floor(h), q = Q(k * 46), x = X((u - 0.5) * 640, q), y = yq(q); c.moveTo(x + 13 * q, y); c.ellipse(x, y, 13 * q, 3.6 * q, 0, 0, Math.PI); } c.fill();
    if (g.p > END - 1900) lac(c);
    for (const l of pistes) { if (l.b < g.p - 330 || l.a > far) continue; const { x: f, w: h } = l; bande(c, C.pi2, l.a - 14, l.b + 14, p => f(p) - h - 6, p => f(p) + h + 6); bande(c, C.pi, l.a, l.b, p => f(p) - h, p => f(p) + h); for (let i = -4; i < 5; i += 2) bande(c, C.pi2, l.a + 20, l.b - 20, p => f(p) + i * h / 5 - 2, p => f(p) + i * h / 5 + 2); }
    for (const l of laves) { if (l.b < g.p - 360 || l.a > far) continue; flaque(c, l, 16, '#4a3270', 0); flaque(c, l, 8, '#6d3a63', 0); flaque(c, l, 0, CO, t * 0.8); flaque(c, { ...l, a: l.a + 22, b: l.b - 22, x0: l.x0 + 20, x1: l.x1 - 20 }, 0, '#ff8a2e', t * 1.1); flaque(c, { ...l, a: l.a + 46, b: l.b - 44, x0: l.x0 + 46, x1: l.x1 - 46 }, 0, JA, t * 1.4); }
    // Bords de piste : talus en volume
    for (const s of [-1, 1]) { bande(c, C.om, g.p - 330, far, p => s * (HW + 13), p => s * (HW + 30)); bande(c, s < 0 ? C.n3 : C.om, g.p - 330, far, p => s * (HW + 26), p => s * (HW + 44)); bande(c, C.n, g.p - 330, far, p => s * (HW + 36), p => s * 900); }
    for (const v of vagues) if (v.b > g.p - 330 && v.a < far) {      // la zone qui va partir : plaque fissurée et chevrons
      const f = q => v.s * v.e(q), o = () => v.s * (HW + 12); bande(c, '#8b86d8', v.a, v.b, f, o); bande(c, '#a9a6ea', v.a + 12, v.b - 12, q => f(q) + v.s * 10, o); for (let q = Math.ceil(v.a / 74) * 74 + 20; q < v.b - 40; q += 74) { const u = Q(q), b = Q(q + 34), x = v.s * 92; if (u < QM + 0.02) break; c.strokeStyle = WH; c.lineWidth = 8 * u; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(X(x - 24, u), yq(u)); c.lineTo(X(x, b), yq(b)); c.lineTo(X(x + 24, u), yq(u)); c.stroke(); }
      bande(c, WH, v.a, v.b, q => f(q) - v.s * 5, q => f(q) - v.s * 46);
    }
    if (trace.length > 1) for (const [col, k] of [[C.om, 1], [C.n3, 0.74]]) for (let i = 1; i < trace.length; i++) { const a = trace[i - 1], b = trace[i]; if (!a.f || !b.f || b.p < g.p - 330) continue; const q = Q(a.p), u = Q(b.p); po(c, a.f > 1 ? (k === 1 ? '#6d3a63' : '#b06a6a') : col, X(a.x - a.w * k, q), yq(q), X(b.x - b.w * k, u), yq(u), X(b.x + b.w * k, u), yq(u), X(a.x + a.w * k, q), yq(q)); }
  }
  function lac(c) {
    bande(c, '#9fd6f7', END - 420, END + 9000, () => -HW - 10, () => HW + 10); bande(c, '#b9e4fb', END - 400, END + 9000, () => -90, () => -40); bande(c, '#b9e4fb', END - 400, END + 9000, () => 70, () => 95);
    if (g.phase === 'run') { for (const w of [150, 100, 50]) { c.fillStyle = w === 100 ? WH : CO; c.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, q = Q(END + 40 + Math.sin(a) * w * 1.1); c.lineTo(X(octX(g.p) + Math.cos(a) * w, q), yq(q)); } c.closePath(); c.fill(); } }
    for (let m = 50; m <= 900; m += 50) { const p = END + 40 + m * 9; bande(c, m % 100 ? '#d8f0ff' : CO, p, p + 9, () => -HW - 8, () => HW + 8); }
  }
  function saute1(c, s) { const a = Q(s.p), b = Q(s.p + s.len), y1 = yq(a), y2 = yq(b), h = s.h * b, l = X(s.x - s.w, a), r1 = X(s.x + s.w, a), l2 = X(s.x - s.w, b), r2 = X(s.x + s.w, b); if (a < QM) return;
    po(c, C.om, l2 - 4 * b, y2 + 3, r2 + 16 * b, y2 + 3, r1 + 12 * a, y1 + 3, l, y1 + 3); po(c, '#3f56c4', l, y1, l2, y2, l2, y2 - h); po(c, dark('#3f56c4', 0.3), r1, y1, r2, y2, r2, y2 - h); po(c, WH, l, y1, r1, y1, r2, y2 - h, l2, y2 - h); po(c, RED, l, y1, lerp(l, r1, 0.12), y1, lerp(l2, r2, 0.12), y2 - h, l2, y2 - h); po(c, RED, r1, y1, lerp(l, r1, 0.88), y1, lerp(l2, r2, 0.88), y2 - h, r2, y2 - h);
    for (const k of [0.12, 0.5]) { const y = u => lerp(y1, y2 - h, u), x = (v, u) => lerp(lerp(l, l2, u), lerp(r1, r2, u), v); po(c, BL, x(0.24, k), y(k), x(0.5, k + 0.22), y(k + 0.22), x(0.76, k), y(k), x(0.76, k + 0.16), y(k + 0.16), x(0.5, k + 0.4), y(k + 0.4), x(0.24, k + 0.16), y(k + 0.16)); } }
  const fondu = q => q > 0.95 ? clamp((1.12 - q) * 6, 0, 1) : 1;       // cabine ratée : elle s'efface avant de passer devant la boule
  const glisseur = (c, o, t, s, peur) => { c.save(); c.scale(s * o.flip, s); li(c, INK, 3, -17, 0, -8, 2.5, -4, 3); li(c, dark(o.col, 0.1), 4.5, -11, -1, -7, 5); li(c, o.col, 4.5, 6, -1, 12, 5); li(c, INK, 1.8, 19, -18, 24, 0); c.translate(0, -21); c.rotate(Math.sin(t * 3 + o.ph) * 0.08); pepin(c, { mood: peur ? 'peur' : 'ok', flap: peur ? 0.7 + 0.3 * Math.sin(t * 20) : 0.1, t, suit: o.col }); c.restore(); };
  function objet(c, o, t) {
    let q = Q(o.p); if (q < 0.2) return; const pousse = clamp((q - 0.2) / 0.045, 0, 1), s = q * zoomAt(o.p) * pousse, x = X(o.x, q), y = yq(q), gros = o.h > g.r * 2; if (x < view.x0 - 160 || x > view.x1 + 160 || s <= 0) return;
    if (o.k === 'gondole') { const u = q, f = fondu(q); if (!f) return; c.save(); c.globalAlpha = f; el(c, x, y, 24 * u, 8 * u, 'rgba(30,40,110,.18)'); c.translate(x, y - (o.alt + 14) * u + Math.sin(t * 2 + o.ph) * 3 * u); c.rotate(Math.sin(t * 1.7 + o.ph) * 0.07); const z = u * zoomAt(o.p) * 1.1; put(c, 'gondole', o.col, z); c.restore(); return; }
    const w = o.r * s; el(c, x + w * 0.35, y + w * 0.08, w * 1.25, w * 0.5, 'rgba(30,40,110,.2)');
    if (gros && g.phase === 'run' && o.p > g.p - 20) { const v = w * 1.28 + 7 * q; c.strokeStyle = RED; c.lineWidth = 5.5 * q; c.lineCap = 'butt'; c.setLineDash([10 * q, 6 * q]); c.beginPath(); c.ellipse(x, y, v, v * 0.5, 0, 0, TAU); c.stroke(); c.setLineDash([]); }
    c.save(); if (q > 1.03) c.globalAlpha = clamp((1.42 - q) * 3.2, 0, 1); c.translate(x, y); if (o.shk > 0) c.rotate(Math.sin(o.shk * 40) * o.shk * 0.16);
    if (o.k === 'skieur') { const d = o.p - g.p; glisseur(c, o, t, s, d < 420 && d > -40); } else { const k = o.k === 'rocher' ? s * o.h / 100 : s, hop = o.k === 'manchot' ? Math.abs(Math.sin(t * 5 + o.ph)) * 4 * s : 0; c.translate(0, -hop); put(c, o.k, o.col, k * (o.k === 'rocher' ? o.flip : 1), k); }
    c.restore();
  }
  function cables(c) { for (let i = 0; i < obs.length; i++) { const o = obs[i]; if (o.k !== 'gondole' || o.st || o.p < g.p - 600 || o.p > g.p + 2000) continue; if (o.p + 200 < g.p) continue; const a = Q(Math.max(g.p + 10, o.p - 260)), b = Q(o.p + 260), h = o.alt + 86; if (b < 0.21) continue; c.globalAlpha = fondu(Q(o.p)); li(c, '#3b3372', 2.6 * Q(o.p), X(o.x, a), yq(a) - h * a, X(o.x, b), yq(b) - h * b); c.globalAlpha = 1; } }
  const boules = (() => { const l = []; for (let i = 0; i < 22; i++) { const y = 1 - 2 * (i + 0.5) / 22, a = i * 2.39996, q = Math.sqrt(1 - y * y); l.push([Math.cos(a) * q, y, Math.sin(a) * q, 0.1 + (i * 7 % 5) * 0.026]); } return l; })();
  const tourne = (v, a, b) => { let [x, y, z] = v; const ca = Math.cos(a), sa = Math.sin(a); [y, z] = [y * ca - z * sa, y * sa + z * ca]; const cb = Math.cos(b), sb = Math.sin(b); [x, y] = [x * cb + y * sb, -x * sb + y * cb]; v[0] = x; v[1] = y; v[2] = z; };
  const CP = Math.cos(0.42), SI = Math.sin(0.42), vue = v => [v[0], v[1] * CP + v[2] * SI, -v[2] * CP + v[1] * SI];
  function boule(c, t) {
    const x = X(g.x, 1), sq = 1 + pop * 0.12 * Math.sin(pop * 9), R = rp() * sq, o = Math.max(0.4, 1 - g.alt / 260); el(c, x + R * 0.2 + g.alt * 0.12, YB + 2, R * 1.12 * o, R * 0.46 * o, `rgba(30,40,110,${0.32 * o})`); const y = YB - R * 0.93 - g.alt;
    for (const v of boules) tourne(v, rolX, rolY); for (const q of colle) tourne(q.v, rolX, rolY); rolX = rolY = 0;
    c.save(); if (g.inv > 0 && Math.sin(t * 42) > 0.35) c.globalAlpha = 0.5;
    const l = []; for (const q of colle) { const s = g.r - q.r; if (s > q.h * 0.75) { q.out = 1; continue; } const [a, b, d] = vue(q.v); l.push([d, q, a, b, s]); } for (let i = colle.length - 1; i >= 0; i--) if (colle[i].out) colle.splice(i, 1); l.sort((a, b) => a[0] - b[0]);
    const un = ([d, q, a, b, s]) => { const len = Math.hypot(a, b), rb = (g.r - s * 0.8 - q.h * 0.1) * g.z * sq; c.save(); c.translate(x + a * rb, y - b * rb); c.rotate(Math.atan2(a, b)); const k = g.z * q.s, kv = Math.max(0.42, len) * k; if (q.k === 'skieur') { c.scale(k * 0.95, kv * 0.95); c.translate(0, -20); pepin(c, { mood: 'peur', flap: 0.5 + 0.5 * Math.sin(t * 18 + q.ph), t: t + q.ph, suit: q.col }); } else put(c, q.k, q.col, k * (q.k === 'rocher' ? q.h / 100 / q.s : 1), kv * (q.k === 'rocher' ? q.h / 100 / q.s : 1)); c.restore(); };
    for (const q of l) if (q[0] < 0.02) un(q);
    el(c, x, y, R + 2.5, R + 2.5, '#2c4fa8'); el(c, x, y, R, R, g.brule ? '#ffb27a' : '#8db9ea'); c.save(); c.clip(); el(c, x - R * 0.13, y - R * 0.15, R * 0.95, R * 0.95, g.brule ? '#ffe0c2' : '#d3e8fb'); el(c, x - R * 0.24, y - R * 0.27, R * 0.8, R * 0.8, WH);
    for (const v of boules) { const [a, b, d] = vue(v); if (d < 0.05) continue; el(c, x + a * R * 0.96, y - b * R * 0.96, v[3] * R, v[3] * R * Math.max(0.2, d), '#b3d3f2', Math.atan2(a, b)); } c.restore();
    for (const q of l) if (q[0] >= 0.02) un(q); c.restore();
  }
  function nuee(c, v, t) {                                            // l'avalanche : gros bouillons qui remontent depuis le bas de l'écran
    const l = [], pf = Math.min(v.b, g.p - 420 + (g.p - (v.a - 520)) * 1.9); if (g.p < v.a - 520 || g.p > v.b + 420) return l; const q0 = Math.max(g.p - 380, v.a - 260), fin = clamp((g.p - v.b) / 380, 0, 1);
    for (let i = Math.floor(q0 / 62); i * 62 < pf; i++) for (let j = 0; j < 4; j++) { const p = i * 62, e = v.e(clamp(p, v.a, v.b)), R = (40 + (i * 7 + j * 5) % 4 * 6) * (1 - fin) * clamp((pf - p) / 120, 0.35, 1), x = v.s * (e + R + 4 + j * 50), h = Math.abs(Math.sin(t * 7 + i * 1.7 + j * 2.1)) * 26 + j * 13; l.push({ p: (p < g.p && p > g.p - 170 ? g.p + 1 : p) - 0.1 * j, d() { const q = Q(p); if (q < QM) return; const X0 = X(x, q), Y = yq(q) - (R * 0.6 + h) * q; ball(c, X0, Y, R * q, i % 2 ? '#eef3ff' : WH, '#8d8fdc'); if ((i * 3 + j) % 11 === 0) { c.save(); c.translate(X0, Y); c.rotate(t * 5 + i); put(c, i % 2 ? 'sapinet' : 'fanion', i % 2 ? WH : CO, q * 0.9); c.restore(); } } }); }
    return l;
  }
  function bain(c, t) {                                               // Octave dans son baquet, masque de nuit sur les yeux
    const p = END + 40, q = Q(p); if (q < 0.2) return; const s = q * 1.55 * clamp((q - 0.2) / 0.05, 0, 1), x = X(octX(g.p), q), y = yq(q), reveil = g.p > END - 520; c.save(); c.translate(x, y); c.scale(s, s); el(c, 12, 6, 88, 34, 'rgba(30,40,110,.25)');
    for (const k of [-1, 1]) li(c, INK, 7, k * 52, 26, k * 78, 22, k * 84, 8); cyl(c, 0, 0, 72, 40, BO); el(c, 0, -40, 63, 42, '#6fd4ff'); el(c, -8, -44, 46, 26, '#a5e6ff');
    c.save(); c.beginPath(); c.rect(-120, -190, 240, 158); c.clip(); c.translate(0, -62 - (reveil ? 10 : 0)); octave(c, { mood: reveil ? 'effort' : 'content', t, look: clamp((g.x - octX(g.p)) / 60, -1, 1), arms: i => { const k = i < 3 ? -1 : 1, j = i % 3; return reveil ? [k * (46 + j * 14), -30 - j * 22 + Math.sin(t * 22 + i) * 8] : [k * (48 + j * 9), 26 - j * 9]; } });
    if (!reveil) { re(c, -31, -21, 62, 22, '#ff8fc4', 11); li(c, WH, 3, -21, -9, -15, -6, -8, -9); li(c, WH, 3, 8, -9, 15, -6, 21, -9); el(c, 0, -52, 21, 11, WH); el(c, 0, -57, 9, 7, WH); } c.restore();
    c.fillStyle = dark(BO, 0.14); c.beginPath(); c.ellipse(0, -40, 72, 49, 0, 0.12, Math.PI - 0.12); c.ellipse(0, -36, 63, 40, 0, Math.PI - 0.16, 0.16, true); c.closePath(); c.fill(); for (const h of [-26, -4]) { c.strokeStyle = JA; c.lineWidth = 6; c.beginPath(); c.ellipse(0, h, 72, 49, 0, 0.14, Math.PI - 0.14); c.stroke(); }
    if (!reveil) for (let i = 0; i < 3; i++) { const u = (t * 0.4 + i / 3) % 1; c.globalAlpha = 1 - u; label(c, 'Z', 44 + u * 26 + Math.sin(u * 9) * 5, -112 - u * 62, 15 + u * 16); c.globalAlpha = 1; } c.restore();
  }
  function draw(c, t) {
    const dt = clamp(t - lastT, 0, 0.05); lastT = t; camx += ((g.x * 0.42) - camx) * (g.phase === 'run' ? 1 - Math.exp(-dt * 9) : 1); if (g.t === 0) camx = 0; pop = Math.max(0, pop - dt * 3.4); but = Math.max(0, but - dt * 2.2); teintes(); vir = 88 * Math.sin(g.p * 0.00062) + 34 * Math.sin(g.p * 0.0017); c.lineCap = 'round';
    if (g.phase === 'run') { const n = trace.at(-1); if (!n || g.p - n.p > 9) { trace.push({ p: g.p, x: trace.length ? lerp(trace.at(-1).x, g.x, 0.6) : g.x, w: Math.max(9, rp() * 0.8), f: g.alt > 0 ? 0 : g.brule ? 2 : sol === 'frais' ? 1 : 0 }); if (trace.length > 58) trace.shift(); } }
    fond(c, t); terrain(c, t);
    const L = [], f = g.p + D0 / 0.2 - D0; for (let k = Math.floor((g.p - 300) / 105); k * 105 < f; k++) for (const s of [-1, 1]) for (let j = 0; j < 2; j++) { const h = Math.sin(k * 12.9 + s * 7 + j * 3.1) * 4375.8, u = h - Math.floor(h); L.push({ p: k * 105 + j * 48 + u * 20, bx: s * (HW + 62 + j * 58 + u * 26), bh: 0.95 + u * 0.5 }); }
    for (let i = lo; i < obs.length && obs[i].p < f; i++) if (!obs[i].st) { const o = obs[i]; if (!vagues.some(v => o.p > v.a && o.p < v.b && v.s * o.x > v.e(o.p) && o.p < g.p - 420 + (g.p - (v.a - 520)) * 1.9)) L.push(o); }
    for (const s of sauts) if (s.p > g.p - 400 && s.p < f) L.push({ p: s.p + s.len * (g.monte === s || (g.p > s.p && g.p < s.p + 160) ? 4 : 1), sa: s }); for (const v of vagues) L.push(...nuee(c, v, t)); if (g.phase === 'run') { L.push({ p: g.p, bo: 1 }); if (g.p > END - 3300) L.push({ p: END + 40, ba: 1 }); }
    for (let i = deb.length - 1; i >= 0; i--) { const d = deb[i]; d.t += dt; d.va -= 900 * dt; d.alt += d.va * dt; d.x += d.vx * dt; d.p += d.vp * dt; d.rot += d.vr * dt; if (d.alt < 0) { d.alt = 0; d.va *= -0.4; d.vx *= 0.6; d.vp *= 0.6; d.vr *= 0.5; } if (d.t > 2.2 || d.p < g.p - 300) deb.splice(i, 1); else L.push({ p: d.p, de: d }); }
    if (g.p > END - 2600) for (let k = 0; k < 95; k++) for (const s of [-1, 1]) { const p = END + 140 + k * 95; if (p > g.p - 300 && p < f) L.push({ p, ma: s, k }); }
    if (g.phase !== 'run') L.push({ p: g.oct.p, oc: 1 }); L.sort((a, b) => b.p - a.p);
    for (const o of L) {
      if (o.k && o.h) objet(c, o, t); else if (o.d) o.d(); else if (o.bo) { boule(c, t); }
      else if (o.bx) { const q = Q(o.p); if (q < 0.2) continue; const s = q * 0.95 * o.bh * clamp((q - 0.2) / 0.045, 0, 1), x = X(o.bx, q); if (x < view.x0 - 60 || x > view.x1 + 60) continue; c.save(); c.translate(x, yq(q) - 10 * q); put(c, 'sapin', WH, s); c.restore(); }
      else if (o.sa) saute1(c, o.sa); else if (o.ba) bain(c, t);
      else if (o.ma) { const q = Q(o.p); if (q < 0.2) continue; const u = Math.abs(Math.sin(t * 7 + o.k * 1.3)) * 16 * (g.phase === 'run' ? 0.15 : 1); c.save(); c.translate(X(o.ma * 150, q), yq(q) - u * q); put(c, 'manchot', WH, q * 2); c.restore(); if (o.k % 11 === 10) { const m = Math.round((o.p - END - 40) / 9 / 100) * 100; const pq = Q(END + 40 + m * 9); if (m && o.ma > 0 && (g.phase === 'run' || yq(pq) > 325)) { label(c, m + ' m', X(-62, pq), yq(pq) - 17 * pq, 26 * pq); } } }
      else if (o.de) { const d = o.de, q = Q(d.p); c.save(); c.translate(X(d.x, q), yq(q) - d.alt * q - 10 * q); c.rotate(d.rot); c.globalAlpha = clamp((2.2 - d.t) * 3, 0, 1); const s = q * d.z * d.s; if (d.k === 'skieur') { c.scale(s, s); pepin(c, { mood: 'ko', flap: 1, t, suit: d.col }); } else put(c, d.k, d.col, s * (d.k === 'rocher' ? d.h / 100 / d.s : 1)); c.restore(); }
      else if (o.oc) { const v = g.oct, x = X(v.x, 1), s = 1.05; el(c, x, YB + 4, 70 * (1 - v.alt / 500), 24 * (1 - v.alt / 500), 'rgba(30,40,110,.3)'); c.save(); c.translate(x, YB - 48 - v.alt); if (g.phase === 'vol') c.rotate(v.rot); c.scale(s, s); octave(c, { mood: g.phase === 'vol' ? 'effort' : 'grogne', t, arms: g.phase === 'vol' ? i => { const a = (i < 3 ? 1.95 : 1.19) + (i % 3) * 0.95 * (i < 3 ? 1 : -1) + Math.sin(t * 17 + i * 2) * 0.16; return [Math.cos(a) * 76, Math.sin(a) * 66]; } : null }); if (g.phase === 'fin') { re(c, -22, -62, 44, 15, WH, 7); for (let i = 0; i < 4; i++) { const a = t * 3.4 + i * TAU / 4; po(c, JA, ...etoile(Math.cos(a) * 56, -66 + Math.sin(a) * 14, 8)); } } c.restore(); }
    }
    cables(c); hud(c, t, dt);
  }
  const etoile = (x, y, r) => { const l = []; for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; l.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } return l; };
  function hud(c, t, dt) {
    if (g.phase === 'run') {
      const y = clamp(view.y0 + 122, 40, 84), a = 74, b = 326, x = lerp(a, b, g.p / END); re(c, a - 4, y - 4, b - a + 8, 8, 'rgba(27,16,53,.82)', 4); re(c, a - 2, y - 2, x - a + 2, 4, WH, 2); c.save(); c.translate(b + 4, y - 1); c.scale(0.2, 0.2); octave(c, { t: 0, mood: 'content' }); c.restore(); el(c, x, y, 8, 8, '#2c4fa8'); el(c, x, y, 6, 6, WH);
      if (g.m > 1 || g.combo > 2) { const X0 = 358, Y = 142, s = 1 + but * 0.5, u = g.m > 4 ? 1 : (g.combo - LV[g.m - 1]) / (LV[g.m] - LV[g.m - 1]); el(c, X0, Y, 25, 25, 'rgba(27,16,53,.82)'); c.strokeStyle = '#ffe27a'; c.lineWidth = 5; c.beginPath(); c.arc(X0, Y, 21, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(u, 0.001, 1)); c.stroke(); label(c, '×' + String(MU[g.m - 1]).replace('.', ','), X0, Y + 1, (MU[g.m - 1] % 1 ? 13 : 16) * s, WH, null); }
    }
    if (gain) { gain.t += dt; const x = X(g.x, 1), k = ease(gain.t / 0.7), s = gain.t < 0.12 ? 0.7 + gain.t * 2.5 : 1, big = gain.big && gain.n > 15;      // à côté de la boule, vers le milieu : jamais sur le prochain obstacle
      if (gain.t > 0.7) gain = null; else label(c, '+' + nf(gain.n), x + (x < 200 ? 1 : -1) * (rp() + (big ? 34 : 26) + 8 * k), YB + (big ? -rp() * 0.5 : 4) - g.alt - 10 * k, (big ? 22 : 15) * s, big ? '#ffe27a' : WH); }
    if (say && !fini) { say.t += dt; if (say.t > 1.5) say = null; else { const u = say.t < 0.18 ? back(say.t / 0.18) : say.t > 1.3 ? (1.5 - say.t) / 0.2 : 1; label(c, say.s, 175, 136, Math.min(24, 340 / say.s.length) * u, say.col); } }
    if (g.phase !== 'run') { label(c, nf(g.oct.m) + ' m', 200, 188, 50, WH); if (fini) { const u = back(clamp(fini.t / 0.25, 0, 1)); label(c, fini.a, 200, 246, 27 * u, '#ffe27a'); if (fini.b && fini.t > 0.3) label(c, fini.b, 200, 282, 17); } }
  }
  return {
    g, hint: [200, 440], update, draw,
    down(x) { drag = { x, lx: x, tx: g.tx }; },
    move(x) { if (!drag || g.phase !== 'run') return; drag.lx = x; const l = HW - rp() * 0.55, n = drag.tx + (x - drag.x) * 1.3; g.tx = clamp(n, -l, l); if (n !== g.tx) { drag.x = x; drag.tx = g.tx; } },   // au bord, le doigt qui revient répond tout de suite
    up() { drag = null; },
  };
}
