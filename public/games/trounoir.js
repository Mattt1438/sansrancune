// Trou noir : une colonie en jouets, un trou affamé, 60 secondes.
import { W, H, TAU, K, clamp, lerp, ease, back, light, dark, label, nf, box, cyl, dome, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#2a1240', WH = '#ffffff', CO = '#ff5540', BL = '#2f7df6', MI = '#25b87a', VI = '#8450e6', CY = '#35cdf0', JA = '#ffc02e', BO = '#a8562c';
const DUR = 60, SIZE = 1000, PAD = 270, GAP = 47.5, LINES = [0, 1, 2, 3].map(i => GAP / 2 + i * (PAD + GAP));
const RAY = [0, 21.5, 28.5, 38, 52, 71, 96, 124];                    // rayon du trou à chaque taille
const NEED = [0, 14, 48, 115, 230, 430, 560, 1e9];                // appétit pour passer à la taille suivante
const MASS = [0, 1, 3, 8, 20, 52, 130, 0], VAL = [0, 10, 25, 60, 150, 400, 1000, 5000];
const RED = '#e5253f', MULT = n => n >= 220 ? 5 : n >= 140 ? 4 : n >= 80 ? 3 : n >= 45 ? 2.5 : n >= 22 ? 2 : n >= 8 ? 1.5 : 1, CHAIN = 1.1;

/* ---------- Petits outils de dessin ---------- */
const el = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
const re = (c, x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const po = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const li = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const ball = (c, x, y, r, col) => { el(c, x, y, r, r, dark(col, 0.26)); c.save(); c.clip(); el(c, x - r * 0.18, y - r * 0.2, r * 0.95, r * 0.95, col); el(c, x - r * 0.36, y - r * 0.42, r * 0.26, r * 0.18, light(col, 0.55), -0.6); c.restore(); };
const shard = (c, x, y, w, h, col, k = 0) => { po(c, dark(col, 0.3), x, y + w * 0.25, x + w / 2, y - w * 0.1, x + w * 0.42 + k, y - h * 0.72, x + k, y - h); po(c, col, x, y + w * 0.25, x - w / 2, y - w * 0.1, x - w * 0.4 + k, y - h * 0.66, x + k, y - h); po(c, light(col, 0.6), x + k, y - h, x - w * 0.4 + k, y - h * 0.66, x - w * 0.12 + k * 0.8, y - h * 0.58); };
const wheel = (c, x, y, r = 5) => { el(c, x, y, r * 0.8, r, INK); el(c, x - 0.6, y - 0.4, r * 0.35, r * 0.45, light(INK, 0.6)); };
const lattice = (c, w0, w1, h, col, n) => { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, p = lerp(w0, w1, a), q = lerp(w0, w1, b); li(c, dark(col, 0.25), 2.4, -p, -h * a, q, -h * b); li(c, dark(col, 0.1), 2.4, p, -h * a, -q, -h * b); } li(c, col, 4, -w0, 0, -w1, -h); li(c, dark(col, 0.2), 4, w0, 0, w1, -h); };

/* ---------- Catalogue : [taille requise, rayon au sol, hauteur, dessin(c, couleur), ombre carrée] ---------- */
const T = {
  caisse: [1, 8, 12, (c, k) => { box(c, 0, 0, 15, 15, 11, k, 2); re(c, -2, -16, 4, 10, light(k, 0.5)); re(c, -2, -6, 4, 11, dark(k, 0.12)); }, 1],
  salade: [1, 8, 10, (c, k) => { el(c, 0, 0, 9, 6, dark(k, 0.35)); for (const [x, y] of [[-5, -2], [5, -2], [0, 1], [0, -5]]) el(c, x, y, 5, 4.4, dark(k, 0.12)); el(c, -1, -4, 5, 4, light(k, 0.25)); el(c, -2, -5, 2.4, 1.8, light(k, 0.6)); }],
  tomate: [1, 8, 17, (c) => { ball(c, 0, -6, 8, MI); for (const [x, y] of [[-4, -8], [4, -5], [-1, -2], [3, -11]]) ball(c, x, y, 2.9, CO); }],
  fleur: [1, 7, 17, (c, k) => { cyl(c, 0, 0, 5, 5, BO, 6.5); li(c, MI, 2.4, 0, -5, 0, -12); for (let i = 0; i < 5; i++) el(c, Math.cos(i * TAU / 5 - 0.3) * 4.4, -13 + Math.sin(i * TAU / 5 - 0.3) * 3.6, 3.3, 3, i < 2 ? dark(k, 0.18) : k); el(c, 0, -13, 2.5, 2.2, k === WH ? CO : WH); }],
  cone: [1, 8, 18, (c) => { box(c, 0, 0, 15, 15, 2.5, CO, 2); po(c, dark(CO, 0.22), 0, -21, 5.5, -2, 0, 0); po(c, CO, 0, -21, 1, 0, -5.5, -2); po(c, WH, -1.7, -14, 1.7, -14, 3.5, -8, -3.5, -8); po(c, dark(WH, 0.2), 0.4, -14, 1.7, -14, 3.5, -8, 0.8, -8); }],
  pneu: [1, 8, 6, (c) => { cyl(c, 0, 0, 8, 5, '#46307a'); el(c, 0, -5, 3.6, 2.4, INK); }],
  ballon: [1, 7, 14, (c) => { ball(c, 0, -5, 7, WH); el(c, -1, -5, 2.4, 2.4, INK); el(c, 5, -8, 1.6, 2, INK); el(c, -5.4, -1.6, 1.4, 1.8, INK); el(c, 3, 0, 1.8, 1.2, INK); }],
  eclat: [1, 7, 18, (c, k) => { shard(c, 4, 0, 6, 11, k, 2); shard(c, -2, 1, 8, 18, k, -1); }],
  pile: [1, 7, 15, (c, k) => { cyl(c, 0, 0, 6, 11, k); re(c, -6, -7, 12, 3, WH); cyl(c, 0, -11, 2.4, 3, WH); }],
  baril: [2, 11, 20, (c, k) => { cyl(c, 0, 0, 10.5, 19, k); c.lineWidth = 2; c.strokeStyle = light(k, 0.35); for (const h of [6, 13]) { c.beginPath(); c.ellipse(0, -h, 10.5, 7.1, 0, 0.1, Math.PI - 0.1); c.stroke(); } el(c, 0, -19, 7.5, 5, dark(k, 0.12)); el(c, -3, -20, 2, 1.4, INK); }],
  pneus: [2, 12, 22, (c) => { for (let i = 0; i < 3; i++) cyl(c, i % 2 ? 1 : 0, -i * 7, 11.5, 6, i === 1 ? '#5b419a' : '#46307a'); el(c, 0, -20, 5, 3.4, INK); }],
  lampe: [2, 9, 46, (c) => { cyl(c, 0, 0, 7, 4, INK); li(c, INK, 3.4, 0, -4, 0, -36); li(c, light(INK, 0.35), 1, -1, -6, -1, -36); ball(c, 0, -41, 7.5, WH); el(c, 0, -34.5, 4.5, 2, INK); }],
  parasol: [2, 15, 38, (c, k) => { cyl(c, 0, 0, 9, 9, WH); li(c, INK, 2.4, 0, -9, 0, -30); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2, b = a + TAU / 8; po(c, i % 2 ? (Math.sin(a + 0.4) > 0 ? dark(WH, 0.12) : WH) : (Math.sin(a + 0.4) > 0 ? dark(k, 0.14) : k), 0, -39, Math.cos(a) * 18, -27 + Math.sin(a) * 10, Math.cos(b) * 18, -27 + Math.sin(b) * 10); } ball(c, 0, -39, 2.2, WH); }],
  banc: [2, 14, 14, (c, k) => { box(c, -9, 0, 4, 10, 6, INK, 1); box(c, 9, 0, 4, 10, 6, INK, 1); box(c, 0, -5, 27, 12, 3, k, 2); box(c, 0, -9, 27, 3, 8, k, 2); }, 1],
  cuve: [2, 13, 28, (c, k) => { cyl(c, 0, 0, 12, 15, WH); re(c, -12, -9, 24, 4, k); dome(c, 0, -15, 12, k, 9); li(c, INK, 2, 9, 4, 13, 4); }],
  pompe: [2, 12, 30, (c, k) => { box(c, 0, 0, 18, 14, 26, k, 3); re(c, -6, -17, 12, 8, INK, 2); re(c, -4, -15, 5, 4, CY, 1); c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.moveTo(9, -20); c.quadraticCurveTo(18, -14, 12, 1); c.stroke(); }, 1],
  buisson: [2, 13, 18, (c, k) => { dome(c, 6, -1, 9, dark(k, 0.1)); dome(c, -6, 0, 9, k); dome(c, 1, -4, 9, light(k, 0.1), 11); }],
  chariot: [2, 14, 22, (c, k) => { for (const x of [-7, 7]) shard(c, x, -11, 9, 13, CY); shard(c, 0, -11, 11, 18, CY); box(c, 0, 0, 26, 16, 10, k, 3); re(c, -11, -14, 22, 7, INK, 2); for (const x of [-6, 1, 7]) shard(c, x, -7, 7, 9, CY); wheel(c, -8, 5, 4.4); wheel(c, 8, 5, 4.4); }, 1],
  cadeau: [2, 12, 26, (c) => { box(c, 0, 0, 22, 22, 17, WH, 3); re(c, -3, -24.5, 6, 15, CO); re(c, -3, -9.5, 6, 17, dark(CO, 0.18)); re(c, -11, -19, 22, 5, CO); el(c, -5, -26, 6, 3.6, CO, 0.5); el(c, 5, -26, 6, 3.6, dark(CO, 0.15), -0.5); el(c, 0, -24.5, 2.6, 2.4, light(CO, 0.4)); }, 1],
  arbre: [3, 18, 52, (c, k) => { cyl(c, 0, 0, 5, 16, BO, 4); ball(c, 9, -23, 13, dark(k, 0.12)); ball(c, -8, -24, 14, k); ball(c, 1, -38, 14, light(k, 0.1)); }],
  antenne: [3, 18, 74, (c, k) => { cyl(c, 0, 3, 15, 5, WH); c.save(); c.translate(0, -3); lattice(c, 9, 2, 58, k, 5); c.restore(); ball(c, 0, -65, 6, CO); el(c, -8, -40, 8, 9, dark(WH, 0.25), 0.3); el(c, -9.5, -40, 6.5, 8, WH, 0.3); }],
  roverH: [3, 21, 28, (c, k) => { for (const x of [-13, 0, 13]) wheel(c, x, -5, 6); box(c, 0, -5, 40, 24, 9, k, 5); box(c, 6, -15, 18, 17, 10, WH, 5); re(c, 7, -23, 7.5, 6, CY, 2); re(c, -17, -24, 10, 9, dark(k, 0.4), 2); for (const x of [-13, 0, 13]) wheel(c, x, 5, 6.6); ball(c, 19.5, -9, 2.4, JA); }, 1],
  roverV: [3, 21, 34, (c, k) => { for (const s of [-1, 1]) for (const y of [-11, 0, 11]) wheel(c, s * 14, y, 6.4); box(c, 0, 0, 25, 42, 10, k, 5); box(c, 0, -13, 18, 16, 10, WH, 5); re(c, -6.5, -17, 13, 6.5, CY, 2); ball(c, -8, 7, 2.4, JA); ball(c, 8, 7, 2.4, JA); }, 1],
  rocher: [3, 21, 30, (c, k) => { po(c, dark(k, 0.34), -20, 2, -10, 12, 12, 11, 21, 1, 15, -16, 2, -26, -12, -18); po(c, k, -20, 2, -12, -18, 2, -26, 4, -10, -6, 0, -10, 12); po(c, light(k, 0.3), -12, -18, 2, -26, 4, -10, -7, -9); }],
  but: [3, 22, 32, (c) => { for (let i = -3; i < 4; i++) li(c, 'rgba(255,255,255,.55)', 1, i * 6, -28, i * 6, -5); for (let i = 1; i < 4; i++) li(c, 'rgba(255,255,255,.55)', 1, -20, -5 - i * 6, 20, -5 - i * 6); li(c, dark(WH, 0.25), 3, -20, 5, -20, -6); li(c, dark(WH, 0.25), 3, 20, 5, 20, -6); li(c, WH, 4.4, -21, 5, -21, -27, 21, -27, 21, 5); }, 1],
  conteneur: [4, 32, 28, (c, k) => { box(c, 0, 0, 62, 33, 25, k, 3); for (let i = -4; i < 5; i++) { re(c, i * 6.6 - 1.2, -11, 2.4, 19, dark(k, 0.42)); re(c, i * 6.6 - 1.2, -34, 2.4, 19, light(k, 0.28)); } re(c, -13, -8, 26, 12, WH, 2); el(c, -5, -2, 3.4, 3.4, k); re(c, 1, -4, 8, 4, INK, 1); }, 1],
  solaire: [4, 31, 30, (c) => { box(c, 0, 4, 12, 10, 12, WH, 2); po(c, INK, -30, 6, 30, 6, 30, 10, -30, 10); po(c, BL, -30, 6, -22, -24, 34, -24, 30, 6); po(c, light(BL, 0.4), -30, 6, -22, -24, -8, -24, -22, 6); for (let i = 1; i < 4; i++) li(c, WH, 1.6, -30 + i * 15, 6, -22 + i * 14, -24); li(c, WH, 1.6, -26, -9, 32, -9); li(c, WH, 3, -30, 6, -22, -24, 34, -24, 30, 6, -30, 6); }, 1],
  sphere: [4, 29, 62, (c, k) => { for (const x of [-18, 18]) { li(c, INK, 5, x, 6, x * 0.7, -20); el(c, x, 7, 6, 3.6, INK); } li(c, dark(WH, 0.3), 5, 0, 12, 0, -10); ball(c, 0, -32, 27, WH); c.save(); c.beginPath(); c.arc(0, -32, 27, 0, TAU); c.clip(); c.strokeStyle = k; c.lineWidth = 8; c.beginPath(); c.ellipse(0, -36, 30, 13, 0, 0, Math.PI); c.stroke(); c.restore(); cyl(c, 0, -57, 6, 5, k); }],
  gradins: [4, 32, 34, (c, k) => { for (let i = 2; i >= 0; i--) { box(c, 0, -i * 7 + 5, 62, 12, 6 + i * 8, i % 2 ? WH : k, 2); for (let j = 0; j < 6; j++) { const x = -25 + j * 10 + (i % 2) * 2, y = -i * 15 - 4; if ((j + i * 2) % 5) { el(c, x, y + 4, 4, 4, [CO, BL, VI, JA][(j + i) % 4]); el(c, x, y - 1, 4, 4, WH); re(c, x - 2.6, y - 2.4, 5.6, 3, INK, 1.4); } } } }, 1],
  kiosque: [4, 30, 46, (c, k) => { box(c, 0, 0, 50, 34, 16, WH, 3); re(c, -25, -5, 50, 5, k); for (const x of [-16, -5, 6, 16]) ball(c, x, -20, 4.4, x < 0 ? CO : MI); li(c, INK, 3, -24, -12, -24, -34); li(c, INK, 3, 24, -12, 24, -34); for (let i = 0; i < 6; i++) { const x = -30 + i * 10; po(c, i % 2 ? WH : k, x + 3, -47, x + 12, -47, x + 10, -29, x, -29); el(c, x + 5, -29, 5, 4, dark(i % 2 ? WH : k, 0.14)); } }, 1],
  fontaine: [4, 34, 60, (c) => { cyl(c, 0, 0, 33, 9, WH); el(c, 0, -9, 28, 18.6, BL); el(c, -3, -10, 22, 13, light(BL, 0.35)); cyl(c, 0, -6, 11, 14, WH); c.save(); c.translate(0, -41); pepin(c, { mood: 'joie', flap: 1, suit: CO }); c.restore(); }],
  gros: [4, 28, 56, (c, k) => { el(c, 0, 0, 27, 15, dark(BO, 0.2)); shard(c, -13, 3, 17, 32, k, -6); shard(c, 14, 3, 16, 28, k, 6); shard(c, 0, 6, 24, 58, k, 1); }],
  serre: [5, 47, 50, (c) => { const g = '#9fe8d4'; re(c, -46, -30, 92, 50, dark(g, 0.36), 8); c.beginPath(); c.roundRect(-46, -52, 92, 52, [26, 26, 6, 6]); c.fillStyle = g; c.fill(); c.save(); c.clip(); re(c, -46, -52, 92, 20, light(g, 0.55)); for (let i = -4; i < 5; i++) { el(c, i * 11, -4, 7, 12, i % 2 ? MI : dark(MI, 0.22)); if (i % 2) el(c, i * 11, -10, 2.6, 2.6, CO); } c.restore(); re(c, -46, -4, 92, 5, WH); for (const x of [-46, -23, 0, 23, 42]) re(c, x, -46 + Math.abs(x) * 0.12, 4, 64 - Math.abs(x) * 0.12, WH, 2); re(c, -40, -53, 80, 4, WH, 2); re(c, -9, -8, 22, 28, INK, 3); re(c, -6, -5, 7, 22, CY, 1); re(c, 3, -5, 7, 22, CY, 1); }, 1],
  maison: [5, 45, 52, (c, k) => { cyl(c, 0, 0, 45, 7, WH); dome(c, 0, -7, 40, k, 40); c.strokeStyle = WH; c.lineWidth = 4; c.beginPath(); c.ellipse(0, -18, 39, 24, 0, 0.12, Math.PI - 0.12); c.stroke(); for (const x of [-24, 24]) { el(c, x, -14, 7.5, 8.5, WH); el(c, x, -14, 5, 6, INK); el(c, x - 1.5, -16, 1.8, 2, CY); } re(c, -11, -14, 22, 35, WH, 9); re(c, -7.5, -10, 15, 31, INK, 6); el(c, 3.6, 7, 1.6, 1.6, JA); cyl(c, 16, -40, 5, 10, WH); }],
  parabole: [5, 44, 92, (c, k) => { cyl(c, 0, 0, 34, 10, WH); cyl(c, 0, -10, 15, 24, k, 9); c.save(); c.translate(-3, -56); c.rotate(-0.42); el(c, 3, 5, 45, 37, dark(WH, 0.34)); el(c, 0, 0, 45, 36, WH); el(c, 2, 3, 38, 29, dark(WH, 0.15)); el(c, 6, 7, 28, 20, dark(WH, 0.26)); li(c, INK, 3, -24, 12, -4, -22); li(c, INK, 3, 26, 10, -4, -22); ball(c, -4, -22, 7, CO); c.restore(); }],
  foreuse: [5, 42, 112, (c, k) => { cyl(c, 0, 0, 40, 8, INK); el(c, 0, -8, 18, 11, dark(BO, 0.45)); po(c, dark(WH, 0.2), -7, -50, 7, -50, 0, -5); for (let i = 0; i < 4; i++) li(c, dark(WH, 0.5), 2.4, -5 + i, -46 + i * 10, 6 - i * 1.4, -42 + i * 10); c.save(); c.translate(0, 2); lattice(c, 32, 8, 88, k, 4); c.restore(); box(c, 0, -84, 26, 22, 18, WH, 4); re(c, -8, -90, 16, 8, k, 2); ball(c, 0, -112, 4, CO); }],
  portique: [5, 40, 178, (c, k) => { box(c, 0, 0, 66, 52, 9, WH, 4); c.save(); c.translate(0, -8); lattice(c, 15, 11, 150, k, 9); c.restore(); for (const y of [-62, -112]) { box(c, -22, y, 42, 10, 6, WH, 2); re(c, -42, y - 4, 8, 8, INK, 2); } box(c, 0, -156, 32, 24, 8, WH, 3); ball(c, 0, -176, 5, CO); }, 1],
  bio: [6, 68, 82, (c) => { cyl(c, 0, 0, 68, 12, WH); el(c, 0, -12, 60, 40, MI); for (const [x, y, r] of [[-30, -28, 13], [26, -30, 14], [-4, -42, 16], [36, -10, 10], [-38, -8, 9]]) { li(c, BO, 5, x, y + r, x, y + r + 6); ball(c, x, y, r, x > 0 ? MI : '#58d66b'); } ball(c, 4, -8, 8, CO); c.fillStyle = 'rgba(110,205,255,.42)'; c.beginPath(); c.ellipse(0, -12, 62, 41, 0, 0, Math.PI); c.ellipse(0, -12, 62, 66, 0, Math.PI, TAU); c.fill(); c.strokeStyle = WH; c.lineWidth = 3; for (const k of [0.36, 0.8]) { c.beginPath(); c.ellipse(0, -12, 62 * k, 66, 0, Math.PI, TAU); c.stroke(); } c.lineWidth = 4; c.beginPath(); c.ellipse(0, -12, 62, 66, 0, Math.PI, TAU); c.stroke(); c.beginPath(); c.ellipse(0, -30, 58, 30, 0, 0.1, Math.PI - 0.1); c.stroke(); el(c, -30, -52, 13, 7, 'rgba(255,255,255,.85)', -0.7); re(c, -11, 16, 22, 24, INK, 6); re(c, -7, 20, 14, 18, CY, 4); }],
  garage: [6, 68, 66, (c, k) => { box(c, 0, 0, 132, 92, 46, WH, 6); re(c, -61, -72, 122, 53, k, 5); for (let i = 0; i < 4; i++) re(c, -61, -66 + i * 13, 122, 4, dark(k, 0.14)); box(c, -34, -56, 22, 18, 8, WH, 3); box(c, 34, -52, 30, 18, 8, INK, 3); for (const x of [-42, 0, 42]) { re(c, x - 17, -8, 34, 38, INK, 4); re(c, x - 14, x ? -5 : -5, 28, x ? 32 : 11, BL, 2); for (let i = 0; i < (x ? 4 : 1); i++) re(c, x - 14, 1 + i * 8, 28, 2.4, dark(BL, 0.35)); } wheel(c, -7, 26, 5); wheel(c, 7, 26, 5); re(c, -9, 14, 18, 11, CO, 3); }, 1],
  silos: [6, 66, 92, (c, k) => { box(c, 0, 0, 126, 74, 8, INK, 5); for (const [x, y] of [[26, -12], [-30, -8], [2, 8]]) { cyl(c, x, y - 8, 27, 52, WH); re(c, x - 27, y - 30, 54, 7, k); dome(c, x, y - 60, 27, k, 20); cyl(c, x, y - 78, 5, 5, WH); } box(c, 48, 14, 20, 18, 22, JA, 3); re(c, 42, -4, 12, 8, INK, 2); }, 1],
  geant: [6, 62, 118, (c, k) => { el(c, 0, 0, 62, 36, dark(BO, 0.25)); el(c, -4, -3, 54, 29, BO); shard(c, -34, 0, 30, 62, k, -14); shard(c, 38, 0, 28, 54, k, 13); shard(c, 6, -6, 44, 122, k, 4); shard(c, -14, 10, 24, 46, light(k, 0.2), -4); shard(c, 24, 14, 18, 32, light(k, 0.2), 5); }],
  fusee: [7, 88, 290, (c) => {
    cyl(c, 0, 0, 80, 12, WH); el(c, 0, -12, 66, 45, INK); cyl(c, 0, -10, 24, 16, '#5b419a', 18);
    for (const s of [-1, 1]) { po(c, s < 0 ? CO : dark(CO, 0.28), s * 30, -104, s * 80, -46, s * 80, -8, s * 28, -34); cyl(c, s * 50, -24, 14, 66, s < 0 ? WH : dark(WH, 0.1)); po(c, s < 0 ? CO : dark(CO, 0.2), s * 50 - 14, -90, s * 50, -118, s * 50 + 14, -90); el(c, s * 50, -90, 14, 9, s < 0 ? CO : dark(CO, 0.2)); }
    cyl(c, 0, -24, 38, 160, WH, 34); re(c, -37, -78, 74, 14, CO); re(c, -36, -58, 72, 5, BL);
    c.fillStyle = dark(CO, 0.24); c.beginPath(); c.moveTo(-34, -184); c.ellipse(0, -184, 34, 20, 0, Math.PI, 0, true); c.quadraticCurveTo(30, -246, 0, -272); c.quadraticCurveTo(-30, -246, -34, -184); c.fill();
    c.fillStyle = CO; c.beginPath(); c.moveTo(-34, -184); c.ellipse(0, -184, 34, 20, 0, Math.PI, 1.6, true); c.quadraticCurveTo(12, -246, 0, -272); c.quadraticCurveTo(-30, -246, -34, -184); c.fill(); el(c, -14, -222, 4.5, 15, light(CO, 0.5), 0.3); ball(c, 0, -274, 5, JA);
    el(c, -2, -132, 22, 22, dark(WH, 0.3)); el(c, -2, -133, 19, 19, BL); c.save(); c.beginPath(); c.arc(-2, -133, 16, 0, TAU); c.clip(); el(c, -2, -133, 16, 16, INK); c.translate(-2, -124); pepin(c, { mood: 'joie' }); c.restore();
    po(c, dark(CO, 0.1), -6, -94, 6, -94, 7, -16, -7, -16); po(c, light(CO, 0.25), -6, -94, -1, -94, -1, -16, -7, -16);
  }],
  mine: [1, 11, 24, (c) => {
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2, x = Math.cos(a), y = Math.sin(a), k = i > 0 && i < 5; po(c, k ? dark(WH, 0.24) : WH, x * 19, -11 + y * 17, -y * 4.5 + x * 7, -11 + x * 4.5 + y * 7, y * 4.5 + x * 7, -11 - x * 4.5 + y * 7); }
    ball(c, 0, -11, 11.5, INK); el(c, 0, -10, 6, 6, WH);
  }],
  pepin: [1, 8, 30, null],
};
const SUITS = ['#ff7a1a', BL, CO, VI];

/* ---------- Quartiers : sol peint et objets, dans un carré de 270 ---------- */
const row = (add, k, x, y, nx, ny, dx, dy, cols) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) add(k, x + i * dx, y + j * dy, cols && cols[(cols.by ? j : i) % cols.length]); };
const by = (...a) => Object.assign(a, { by: 1 });
const stripe = (c, x, y, w, h, col, r = 6) => re(c, x, y, w, h, col, r);
const frame = (c, x, y, w, h, col, lw = 3) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.roundRect(x, y, w, h, 7); c.stroke(); };
const Q = {
  place: { col: '#fff6e0', paint: c => { for (let i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? '#ffd9c2' : '#ffe7ad'; c.lineWidth = 13; c.beginPath(); c.ellipse(135, 150, 118 - i * 26, (118 - i * 26) * K, 0, 0, TAU); c.stroke(); } },
    fill: (add, r) => {
      const f = r.shuffle([CO, WH, VI, BL]); add('fontaine', 135, 72);
      for (let i = 0; i < 10; i++) add(i % 2 ? 'fleur' : 'tomate', 135 + Math.cos(i * TAU / 10) * 47, 172 + Math.sin(i * TAU / 10) * 32, f[i % 4]);
      for (let i = 0; i < 18; i++) add('fleur', 135 + Math.cos(i * TAU / 18) * 78, 172 + Math.sin(i * TAU / 18) * 53, f[(i >> 1) % 4]);
      add('kiosque', 45, 42, CO); add('kiosque', 225, 42, BL); for (const [x, y] of [[32, 100], [238, 100], [54, 236], [216, 236]]) add('parasol', x, y, f[0] === WH ? CO : f[0]);
      row(add, 'caisse', 82, 256, 6, 1, 21, 17, [CO, BL]); add('banc', 82, 98, BL); add('banc', 188, 98, BL); add('lampe', 16, 150); add('lampe', 254, 150);
    }, mines: [[92, 34], [178, 34], [18, 196], [252, 196]], folk: 5 },
  depot: { col: '#4a8ef5', paint: c => { const m = 'rgba(255,255,255,.55)'; frame(c, 14, 12, 198, 80, m); frame(c, 14, 100, 108, 80, m); frame(c, 14, 188, 158, 72, m); frame(c, 184, 196, 74, 64, m); for (let i = 0; i < 5; i++) po(c, i % 2 ? '#3b78da' : JA, 222 + i * 8, 14, 230 + i * 8, 14, 222 + i * 8, 90, 214 + i * 8, 90); },
    fill: (add, r) => { const p = r.shuffle([CO, WH, JA]); row(add, 'caisse', 28, 28, 9, 4, 21, 17, r() < 0.5 ? by(...p) : [p[0], p[0], p[0], p[1], p[1], p[1], p[2], p[2], p[2]]); row(add, 'baril', 30, 122, 4, 3, 25, 22, by(...r.shuffle([CO, WH, JA]))); add('silos', 192, 146, CO); row(add, 'conteneur', 52, 208, 2, 2, 74, 36, r.shuffle([CO, WH, JA])); row(add, 'pile', 200, 212, 3, 3, 21, 17, by(...p)); },
    mines: [[236, 60], [240, 100], [176, 252], [112, 80]], folk: 2 },
  serres: { col: '#a4e4a6', paint: c => { for (const y of [18, 38, 58, 178, 198]) { stripe(c, 14, y, 242, 16, '#8f4a2a'); stripe(c, 14, y, 242, 4, '#b5653a', 3); } stripe(c, 14, 92, 242, 74, '#7fd18a', 10); },
    fill: (add, r) => { const o = r.shuffle(['salade', 'tomate', 'fleur', 'salade', 'tomate']); [27, 47, 67, 187, 207].forEach((y, j) => row(add, o[j], 27, y, 11, 1, 21.6, 0, o[j] === 'salade' ? ['#4fcf5f'] : [r.pick([WH, CO, VI])])); add('serre', 74, 136); add('serre', 196, 136); const t = r.pick([MI, '#ff8f7d']); for (const x of [30, 100, 170, 240]) add('arbre', x, 245, t); for (const x of [65, 135, 205]) add('cuve', x, 246, BL); add('buisson', 135, 112, MI); add('buisson', 135, 150, MI); },
    mines: [[135, 131], [48, 47], [222, 57], [135, 197]], folk: 2 },
  maisons: { col: '#cdbbff', paint: c => { c.strokeStyle = '#efe8ff'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(95, 130); c.quadraticCurveTo(100, 175, 145, 165); c.lineTo(212, 176); c.moveTo(142, 165); c.lineTo(120, 262); c.moveTo(145, 165); c.quadraticCurveTo(170, 120, 212, 92); c.stroke(); for (const [x, y] of [[210, 60], [210, 150], [55, 210], [175, 225]]) el(c, x, y + 4, 54, 34, '#b7e59c'); },
    fill: (add, r) => { const p = r.shuffle([CO, BL, WH, '#ffd94a']); add('bio', 90, 84); add('maison', 212, 62, p[0]); add('maison', 212, 150, p[1]); add('maison', 54, 205, p[2]); add('maison', 172, 224, p[3] === WH ? CO : p[3]); row(add, 'fleur', 18, 254, 5, 1, 19, 0, [CO, WH]); row(add, 'fleur', 226, 200, 2, 4, 20, 16, [WH, VI]); row(add, 'fleur', 18, 130, 1, 3, 0, 15, [CO]); row(add, 'fleur', 162, 16, 1, 4, 0, 17, [WH, VI]); row(add, 'caisse', 112, 180, 1, 5, 0, 17, [CO]); add('lampe', 160, 122); add('lampe', 108, 152); add('lampe', 256, 104); add('banc', 125, 146, CO); add('buisson', 18, 24, MI); add('buisson', 256, 22, MI); add('buisson', 18, 160, MI); },
    mines: [[158, 92], [22, 100], [245, 244], [132, 200]], folk: 7 },
  garage: { col: '#ff7d62', paint: c => { for (let i = 0; i < 7; i++) stripe(c, 10 + i * 41, 122, 4, 44, '#ffd2c4', 2); stripe(c, 14, 176, 242, 14, '#e2573d'); frame(c, 14, 198, 170, 60, '#ffd2c4'); frame(c, 192, 198, 66, 60, '#ffd2c4'); },
    fill: (add, r) => { const p = r.shuffle([BL, WH, JA]); add('garage', 84, 70, BL); row(add, 'roverV', 32, 146, 6, 1, 41, 0, p); row(add, 'pneus', 178, 28, 4, 2, 25, 24); row(add, 'cone', 24, 184, 12, 1, 20.5, 0); row(add, 'pneu', 28, 213, 8, 3, 20.5, 17); row(add, 'caisse', 206, 213, 3, 3, 20, 17, by(BL, WH)); add('pompe', 188, 90, WH); add('pompe', 216, 90, WH); add('pompe', 244, 90, WH); },
    mines: [[164, 60], [110, 230], [222, 110], [60, 118]], folk: 2 },
  antennes: { col: '#6b46c8', paint: c => { c.strokeStyle = '#8a68e0'; c.lineWidth = 4; for (const [x, y] of [[62, 76], [200, 66]]) for (const k of [44, 58, 72]) { c.beginPath(); c.ellipse(x, y, k, k * K, 0, 0, TAU); c.stroke(); } li(c, CY, 3, 62, 76, 62, 132, 170, 132, 170, 180, 200, 180); li(c, CY, 3, 200, 66, 200, 180); },
    fill: (add, r) => { add('parabole', 62, 76, BL); add('parabole', 200, 66, CO); row(add, 'solaire', 48, 162, 2, 3, 74, 38); const a = r.pick([CO, JA]); for (const [x, y] of [[131, 40], [131, 96], [246, 122], [178, 122]]) add('antenne', x, y, a); row(add, 'pile', 176, 160, 5, 6, 19.5, 17, by(CO, CY, JA)); row(add, 'eclat', 20, 118, 5, 1, 21, 0, [CY]); },
    mines: [[131, 128], [215, 118], [161, 236], [24, 24]], folk: 2 },
  carriere: { col: '#f08a2c', paint: c => { for (const [x, y, k] of [[70, 80, 62], [190, 92, 74], [60, 215, 50], [200, 220, 58]]) { el(c, x, y, k, k * K, '#d9721c'); el(c, x + 3, y + 5, k * 0.88, k * K * 0.84, '#e67f24'); } for (let i = 0; i < 15; i++) stripe(c, 14 + i * 17, 154, 6, 22, '#8f4a2a', 2); stripe(c, 10, 157, 250, 3.4, INK, 1); stripe(c, 10, 169, 250, 3.4, INK, 1); },
    fill: (add, r) => { const g = r.pick([CY, VI]); add('foreuse', 66, 90, CO); add('geant', 190, 100, g); row(add, 'chariot', 30, 165, 7, 1, 35, 0, [BL, CO]); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) add('eclat', 58 + i * 19 + (j % 2) * 9, 192 + j * 17, (i + j) % 3 ? CY : VI); add('gros', 32, 228, g); add('gros', 240, 232, g); for (const [x, y] of [[24, 26], [122, 40], [246, 34], [128, 128]]) add('rocher', x, y, VI); row(add, 'eclat', 56, 24, 3, 1, 20, 0, [CY]); row(add, 'eclat', 150, 24, 4, 1, 20, 0, [VI]); },
    mines: [[122, 78], [118, 230], [22, 140], [205, 210]], folk: 2 },
  stade: { col: '#35b36a', paint: c => { for (let i = 0; i < 5; i++) stripe(c, 18 + i * 47, 62, 23.5, 150, '#44c47a', 0); const m = '#ffffff'; frame(c, 18, 62, 234, 150, m, 3); li(c, m, 3, 135, 62, 135, 212); c.beginPath(); c.ellipse(135, 137, 34, 23, 0, 0, TAU); c.stroke(); frame(c, 18, 104, 34, 66, m); frame(c, 218, 104, 34, 66, m); },
    fill: (add, r) => { row(add, 'gradins', 52, 32, 3, 1, 83, 0, r.shuffle([CO, BL, VI])); add('but', 34, 144); add('but', 236, 144); add('ballon', 135, 137); row(add, 'ballon', 24, 233, 12, 2, 20, 17); for (const [x, y] of [[18, 70], [252, 70], [18, 214], [252, 214]]) add('lampe', x, y); row(add, 'pile', 60, 200, 8, 1, 21, 0, [CY, CO]); row(add, 'cone', 60, 80, 8, 1, 21, 0); for (let i = 0; i < 10; i++) add('pepin', 75 + (i % 5) * 14 + (i > 4 ? 65 : 0), 100 + (i * 37 % 80), i > 4 ? BL : CO); },
    mines: [[135, 108], [76, 180], [196, 180], [94, 32]], folk: 0 },
  fusee: { col: '#6f7cf0', paint: c => { el(c, 135, 150, 128, 100, '#5a64d8'); c.strokeStyle = WH; c.lineWidth = 4; c.setLineDash([16, 12]); c.beginPath(); c.ellipse(135, 150, 122, 94, 0, 0, TAU); c.stroke(); c.setLineDash([]); el(c, 135, 150, 98, 68, JA); el(c, 135, 150, 90, 62, '#5a64d8'); },
    fill: add => { add('fusee', 135, 154, CO); add('portique', 238, 106, CO); add('sphere', 34, 62, CO); add('sphere', 98, 42, BL); add('sphere', 166, 38, CO); for (let i = 0; i < 24; i++) { const a = i * TAU / 24, x = 135 + Math.cos(a) * 110, y = 150 + Math.sin(a) * 82; if (y > 90 && x < 220) add('cone', x, y); } row(add, 'baril', 24, 254, 10, 1, 24.6, 0, [CO, WH]); add('cuve', 24, 216, BL); add('cuve', 246, 216, BL); add('cuve', 24, 108, BL); },
    mines: [[254, 186], [16, 150], [62, 92]], folk: 0 },
};

/* ---------- Ce qui reste au sol une fois l'objet avalé (toujours à plat, pour ne pas ressembler à de la nourriture) ---------- */
const CHALK = 'rgba(255,255,255,.6)', SHADE = 'rgba(42,18,64,.13)';
const ringMark = (c, r, col = CHALK) => { el(c, 0, 0, r, r * K, SHADE); c.strokeStyle = col; c.lineWidth = 2.6; c.setLineDash([8, 7]); c.beginPath(); c.ellipse(0, 0, r, r * K, 0, 0, TAU); c.stroke(); c.setLineDash([]); };
const rectMark = (c, w, d) => { re(c, -w, -d, w * 2, d * 2, SHADE, 4); for (const a of [-1, 1]) for (const b of [-1, 1]) li(c, CHALK, 3, a * (w - 9), b * d, a * w, b * d, a * w, b * (d - 7)); };
const stump = (c, x, y, r) => { el(c, x, y, r, r * K, BO); el(c, x, y, r * 0.7, r * K * 0.7, '#e2a06a'); el(c, x, y, r * 0.3, r * K * 0.3, BO); };
const M = {
  arbre: c => { el(c, 0, 0, 13, 9, SHADE); stump(c, 0, 0, 6.5); },
  maison: c => { ringMark(c, 42); c.save(); c.beginPath(); c.ellipse(0, 0, 36, 36 * K, 0, 0, TAU); c.clip(); c.fillStyle = '#f6efff'; c.fillRect(-36, -26, 72, 52); c.fillStyle = '#d9c9f7'; for (let i = 0; i < 40; i++) if ((i + (i >> 3)) % 2) c.fillRect(-36 + (i % 8) * 9, -26 + (i >> 3) * 10.5, 9, 10.5); c.restore(); el(c, -4, 1, 17, 9, '#ff9a86'); el(c, -4, 1, 11, 5.4, '#ffd2c4'); el(c, 20, 9, 2.4, 4, BL, 0.5); el(c, 26, 7, 2.4, 4, BL, -0.2); },
  bio: c => { ringMark(c, 66); el(c, 0, 0, 56, 38, '#b98a5a'); for (const [x, y] of [[-30, -8], [26, -12], [-4, -22], [34, 10], [-22, 16]]) stump(c, x, y, 7); },
  serre: c => { rectMark(c, 48, 27); for (const y of [-13, 11]) { re(c, -40, y - 6, 80, 13, '#8f4a2a', 5); for (let i = 0; i < 7; i++) el(c, -33 + i * 11, y + 1, 3.4, 2.3, '#5f2c1c'); } },
  garage: c => { rectMark(c, 66, 32); el(c, -30, 4, 17, 8, '#5b2a4a'); el(c, -16, 9, 7, 4, '#5b2a4a'); el(c, -34, 2, 6, 2.4, '#8d5a86'); for (const x of [18, 34]) li(c, 'rgba(42,18,64,.3)', 5, x, -24, x + 3, 0, x - 1, 44); },
  silos: c => { for (const [x, y] of [[26, -16], [-30, -12], [2, 8]]) { c.save(); c.translate(x, y); ringMark(c, 25); c.restore(); } },
  fontaine: c => { ringMark(c, 32); el(c, 2, 2, 21, 12, BL); el(c, 22, 9, 7, 4, BL); el(c, -21, -5, 5, 3, BL); el(c, -4, -1, 9, 4, light(BL, 0.45)); },
  gradins: c => { rectMark(c, 31, 13); for (let i = 0; i < 16; i++) el(c, (i * 37 % 60) - 30, (i * 23 % 24) - 12, 2, 1.6, i % 3 ? '#fff6d8' : JA); },
  geant: c => { ringMark(c, 58); el(c, 0, 0, 44, 25, '#a34d1c'); for (let i = 0; i < 9; i++) { const x = (i * 31 % 76) - 38, y = (i * 17 % 36) - 18; po(c, i % 2 ? CY : '#c9a6ff', x, y - 4, x + 3, y, x, y + 3, x - 3, y); } },
  fusee: c => { for (let i = 0; i < 14; i++) { const a = i * TAU / 14, b = a + 0.16, q = i % 2 ? 98 : 74; po(c, 'rgba(42,18,64,.3)', 0, 0, Math.cos(a - 0.16) * 40, Math.sin(a - 0.16) * 27, Math.cos(a) * q, Math.sin(a) * q * K, Math.cos(b) * 40, Math.sin(b) * 27); } ringMark(c, 60); },
  mine: c => { for (let i = 0; i < 9; i++) { const a = i * TAU / 9, q = i % 2 ? 26 : 18; po(c, 'rgba(42,18,64,.34)', Math.cos(a - 0.4) * 9, Math.sin(a - 0.4) * 6, Math.cos(a) * q, Math.sin(a) * q * K, Math.cos(a + 0.4) * 9, Math.sin(a + 0.4) * 6); } el(c, 0, 0, 10, 7, 'rgba(42,18,64,.34)'); },
};
M.gros = c => { c.save(); c.scale(0.5, 0.5); M.geant(c); c.restore(); };
// Mot à la craie quand un quartier est presque vide.
const ADIEU = { place: 'Fermé', depot: 'À louer', serres: 'Miam', maisons: 'Zut', garage: 'En panne', antennes: 'Allô ?', carriere: 'Épuisé', stade: 'Mi-temps', fusee: 'Partie' };

/* ---------- Le désert autour de la colonie : dessins dans le sable et choses oubliées ---------- */
const SAND = '#e89a00', DUNE = '#ffd05c';
const palm = (c, x, y, k) => { c.save(); c.translate(x, y); c.scale(k, 1); el(c, 12, 3, 20, 7, 'rgba(42,18,64,.2)'); li(c, dark(BO, 0.15), 6, 0, 0, 4, -20, 11, -38); for (const [a, b] of [[-20, -34], [-10, -54], [18, -58], [36, -44], [30, -26]]) { const mx = (11 + a) / 2, my = (-38 + b) / 2 - 8; po(c, b < -40 ? '#4fd18d' : MI, 11, -38, mx - 3, my - 3, a, b, mx + 5, my + 7); } el(c, 9, -36, 3, 3, BO); el(c, 14, -35, 3, 3, BO); c.restore(); };
const OUT = [
  [500, 1160, 170, c => { c.scale(1, K); c.strokeStyle = SAND; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.arc(0, -40, 58, Math.PI * 0.86, Math.PI * 2.14); for (let i = 0; i < 6; i++) { const x = -52 + i * 21, q = (i - 2.5) * 34; c.moveTo(x, -12); c.bezierCurveTo(x + q * 0.2, 40, x + q * 1.5, 20, x + q, 82); } c.stroke(); el(c, -20, -44, 10, 12, SAND); el(c, 20, -44, 10, 12, SAND); }],
  [165, 1120, 130, c => { for (let i = 0; i < 6; i++) el(c, 26 + i * 17, 6 + i * 13, 25 - i * 3, 11 - i, SAND); el(c, 0, 4, 42, 20, SAND); el(c, 0, 0, 34, 15, dark(SAND, 0.25)); c.save(); c.rotate(-0.5); box(c, -44, -14, 44, 26, 3, BL, 2); li(c, WH, 1.6, -58, -30, -58, -10); li(c, WH, 1.6, -44, -32, -44, -10); box(c, 0, -4, 32, 28, 24, WH, 5); re(c, -12, -9, 24, 8, CO, 2); c.restore(); li(c, INK, 3, 4, -40, 18, -60); ball(c, 18, -62, 5, CO); }],
  [838, 1115, 130, c => { for (let i = 0; i < 9; i++) { el(c, -96 + i * 11, -34 + i * 5 + (i % 2) * 7, 3.4, 2.4, SAND); } for (const [x, y, h] of [[-24, 0, 26], [24, 0, 26], [0, -14, 40]]) { cyl(c, x, y, 13, h, '#ffd873'); po(c, SAND, x - 13, y - h, x, y - h - 17, x + 13, y - h); } box(c, 0, 8, 44, 16, 15, '#ffd873', 2); re(c, -5, 2, 10, 12, SAND, 5); li(c, INK, 2.4, 0, -70, 0, -92); po(c, CO, 0, -92, 19, -86, 0, -79); el(c, 50, 14, 9, 5, BL); cyl(c, 50, 12, 6, 10, BL, 8.5); }],
  [250, -120, 150, c => { el(c, 0, 0, 82, 40, DUNE); el(c, 0, 2, 68, 31, BL); el(c, -10, -3, 44, 16, light(BL, 0.35)); palm(c, -72, 6, 1); palm(c, 66, 14, -1); palm(c, 84, -6, 1); }],
  [742, -130, 130, c => { c.scale(1, K); c.rotate(0.5); c.strokeStyle = SAND; c.lineWidth = 11; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -92); c.quadraticCurveTo(34, -50, 28, 30); c.lineTo(-28, 30); c.quadraticCurveTo(-34, -50, 0, -92); c.moveTo(28, 6); c.lineTo(54, 48); c.lineTo(28, 30); c.moveTo(-28, 6); c.lineTo(-54, 48); c.lineTo(-28, 30); c.moveTo(0, 48); c.lineTo(0, 84); c.moveTo(12, -26); c.arc(0, -26, 12, 0, TAU); c.stroke(); }],
  [-122, 330, 110, c => { c.scale(1, K); c.strokeStyle = SAND; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 40, 0, TAU); c.moveTo(-34, 22); c.bezierCurveTo(-110, 60, -60, 74, 0, 20); c.moveTo(34, -22); c.bezierCurveTo(110, -60, 60, -74, 20, -34); c.stroke(); }],
  [-120, 760, 110, c => { palm(c, -20, 10, 1); palm(c, 26, 26, -1); }], [1126, 640, 110, c => { palm(c, 0, 0, -1); palm(c, -34, 30, 1); }],
];

/* ---------- Partie ---------- */
const cache = new Map();                                             // sprites gardés d'un essai à l'autre
export function create(env) {
  const { rng: r, fx, snd, pal, view } = env, objs = [], pads = [];
  const make = (k, x, y, col) => { const [c, rad, h] = T[k], o = { k, x, y, col: col || WH, c, r: rad, h, v: k === 'cadeau' ? 150 : k === 'pepin' ? 30 : VAL[c], st: 0, ph: (objs.length * 0.618 % 1) * TAU, shk: 0, hop: 0, rot: 0 }; objs.push(o); return o; };
  // Plan du jour : la place au centre, les huit autres quartiers brassés, la fusée jamais juste sous le départ.
  const names = r.shuffle(['depot', 'serres', 'maisons', 'garage', 'antennes', 'carriere', 'stade', 'fusee']); if (names[6] === 'fusee') [names[6], names[1]] = [names[1], names[6]]; names.splice(4, 0, 'place');
  names.forEach((n, i) => {
    const q = Q[n], X = GAP + (i % 3) * (PAD + GAP), Y = GAP + (i / 3 | 0) * (PAD + GAP), flip = n !== 'place' && r() < 0.5, from = objs.length;
    pads.push({ n, q, x: X, y: Y, flip });
    const at = (x, y) => [X + (flip ? PAD - x : x), Y + y];
    q.fill((k, x, y, col) => make(k, ...at(x, y), col), r);
    for (const [x, y] of r.shuffle(q.mines).slice(0, i % 2 || n === 'place' ? 1 : 2)) { const [mx, my] = at(x, y); for (let j = objs.length - 1; j >= from; j--) if (objs[j].c < 3 && objs[j].k !== 'mine' && Math.hypot(objs[j].x - mx, (objs[j].y - my) / K) < 24) objs.splice(j, 1); make('mine', mx, my); }
    for (let j = 0; j < q.folk; j++) make('pepin', ...(n === 'place' ? at(...[[70, 126], [200, 126], [92, 236], [178, 238], [135, 242]][j]) : at(r.range(24, 246), r.range(150, 250))), r.pick(SUITS));
  });
  for (const x of LINES) for (const y of LINES) make('lampe', x + 14, y - 8);
  // Circulation : chaque engin fait le tour d'un pâté de quartiers.
  const loops = r.shuffle([[0, 0, 1, 1], [1, 0, 3, 1], [2, 1, 3, 3], [0, 1, 1, 3], [1, 2, 2, 3], [0, 0, 3, 3], [1, 1, 2, 2]]);
  const drive = (o, L, s, dir = 1) => { o.loop = L.map(i => LINES[i]); o.s = s; o.dir = dir; o.sp = 46; along(o, 0); };
  loops.slice(0, 6).forEach((L, i) => drive(make('roverH', 0, 0, [CO, BL, WH, VI][i % 4]), L, r.range(0, 900), i % 2 ? 1 : -1));
  const convoy = r.pick([1, 2]); for (let i = 0; i < 9; i++) { const o = make(i ? 'cadeau' : 'roverH', -60 - i * 34, LINES[convoy], CO); o.train = 1; o.st = 3; }
  const drops = [[13, 4], [27, 5], [41, 6], ...LINES.flatMap((_, a) => LINES.map((_, b) => [47, 1, a, b]))].map(([t, n, a, b]) => { const x = a ?? r.pick([1, 2]), y = b ?? r.pick([1, 2]), l = []; for (let i = 0; i < n; i++) { const o = make('cadeau', LINES[x] + (i - (n - 1) / 2) * 30, LINES[y] + (i % 2) * 24 - 12, CO); o.st = 3; o.z = 420 + i * 40; l.push(o); } return { t, l }; });
  for (const o of objs) if (!o.loop && !o.train && o.k !== 'cadeau' && o.k !== 'pepin') { o.hx = o.x; o.hy = o.y; o.pad = pads.find(p => o.x > p.x && o.x < p.x + PAD && o.y > p.y && o.y < p.y + PAD); if (o.pad && o.k !== 'mine') o.pad.all = (o.pad.all || 0) + 1; }
  const rocket = objs.find(o => o.k === 'fusee'), start = pads[4], hx0 = start.x + 135, hy0 = start.y + 172;
  const g = { x: hx0, y: hy0, vx: 0, vy: 0, R: RAY[1], vR: 0, tier: 1, mass: 0, t: 0, score: 0, combo: 0, chain: 0, best: 0, eaten: 0, m: 1, dbl: false, tip: null, objs, fall: [], rocket, over: false, endT: 0, clear: false };
  const cam = { x: hx0, y: hy0 - 26, z: 1.18, off: 0 }, joy = { on: false, x: 0, y: 0, kx: 0, ky: 0 };
  rocket.v = 8000;
  const queue = []; let said = null, gain = null, meal = 0, look = 0, big = 0, creak = 0, warned = 0, burp = false, evac = false, blink = 2, hurt = 0, lastBeep = 11, left = 0;
  env.side('60');

  function along(o, d) {
    const [x0, y0, x1, y1] = o.loop, w = x1 - x0, h = y1 - y0, p = 2 * (w + h); o.s = ((o.s + d * o.dir) % p + p) % p; let s = o.s, a;
    if (s < w) { o.x = x0 + s; o.y = y0; a = 0; } else if ((s -= w) < h) { o.x = x1; o.y = y0 + s; a = 1; } else if ((s -= h) < w) { o.x = x1 - s; o.y = y1; a = 2; } else { s -= w; o.x = x0; o.y = y1 - s; a = 3; }
    if (o.dir < 0) a = (a + 2) % 4; o.k = a % 2 ? 'roverV' : 'roverH'; o.face = a === 2 ? -1 : 1;
  }
  const sx = x => W / 2 + (x - cam.x) * cam.z, sy = y => 350 + (y - cam.y) * cam.z;
  // Une seule annonce à la fois ; `now` passe devant tout le monde.
  const say = (s, col = WH, now) => { if (now) { queue.length = 0; said = null; } if (queue.length < 3 && !queue.some(q => q.s === s)) queue.push({ s, col, t: 0 }); if (!said) said = queue.shift(); };
  const radius = () => lerp(RAY[g.tier], RAY[Math.min(7, g.tier + 1)], g.tier < 7 ? 0.3 * g.mass / NEED[g.tier] : 0);

  function swallow(o) {
    o.st = 1; o.ox = o.x - g.x; o.oy = o.y - g.y; o.s = 0; o.vs = 0; o.a = 0; o.lean = clamp(-o.ox / g.R, -1, 1) * (o.h > o.r * 2 ? 1.1 : 0.7) + (o.ph > 3 ? 0.12 : -0.12); g.fall.push(o);
    if (o.k === 'mine') return boom();
    g.combo++; g.chain = CHAIN; g.eaten++; left--; if (g.combo > g.best) g.best = g.combo;
    const m = g.m = MULT(g.combo), was = MULT(g.combo - 1), pts = Math.round(o === rocket ? o.v : o.v * m) * (g.dbl ? 2 : 1); g.score += pts; env.score(g.score); meal = g.t; g.tip = null;
    snd.pop(Math.min(26, g.combo * 0.4 + 2)); env.vib(o.c > 3 ? 25 : 6);
    if (m > was) { big = 1; snd.note(6 + m * 2, { v: 0.1 }); }
    const X = clamp(sx(g.x + o.ox * 0.6), 46, W - 46), Y = sy(g.y) - g.R * K * cam.z * 0.5;
    if (o.k === 'pepin') { snd.tone(900, 0.16, { type: 'triangle', v: 0.1, to: 1500 }); snd.tone(1400, 0.2, { type: 'triangle', v: 0.07, to: 500, at: 0.15 }); }
    if (gain && gain.t - gain.last < 0.25 && gain.t < 1.6) { gain.n += pts; gain.last = gain.t; } else gain = { n: pts, t: 0, last: 0 };
    if (o.c >= g.tier - 1) fx.burst(X, sy(g.y + o.oy), [light(o.col, 0.2), '#ffe9b0'], 3 + o.c * 2, { sp: 60 + o.c * 28, r: 2 + o.c * 0.5, g: 260, up: 60, life: 0.45 });
    if (o.c > 3) { snd.thud(0.16 + o.c * 0.03); fx.shake(o.c * 1.3); }
    if (o === rocket) { env.feat?.(); fx.freeze(0.1); fx.shake(20); say('Fusée au menu !', '#ffe27a', true); snd.win(); snd.noise(1.1, { v: 0.2, f: 900, to: 90 }); for (let i = 0; i < 3; i++) fx.ring(sx(g.x), sy(g.y), [WH, CO, JA][i], 40, 240 + i * 90, 0.6 + i * 0.16, 14); fx.burst(sx(g.x), sy(g.y), [WH, CO, JA, BL], 60, { sp: 420, r: 7, up: 160, life: 1.1 }); }
    if (g.tier < 7 && (g.mass += MASS[o.c]) >= NEED[g.tier]) grow();
  }
  function grow() {
    g.mass -= NEED[g.tier]; g.tier++; if (g.tier === 7) g.mass = NEED[6] * 0.5; else if (g.mass >= NEED[g.tier]) g.mass = NEED[g.tier] - 1;   // taille 7 : une mine pardonnée
    fx.freeze(0.05); fx.shake(5 + g.tier); env.vib([20, 30, 40]); snd.good(); snd.tone(70 + g.tier * 6, 0.5, { v: 0.3, to: 150 }); g.vR += 120;
    fx.ring(sx(g.x), sy(g.y), WH, g.R * cam.z, g.R * cam.z + 130, 0.55, 14); fx.ring(sx(g.x), sy(g.y), pal.high, g.R * cam.z, g.R * cam.z + 70, 0.4, 8);
    say(g.tier === 7 ? 'À toi la fusée !' : 'Plus gros !', g.tier === 7 ? '#ffe27a' : WH);
    for (const o of objs) if (o.st === 0 && o.c === g.tier && o.k !== 'mine') o.hop = -Math.hypot(o.x - g.x, o.y - g.y) / 700;   // ce qui devient mangeable saute de peur
  }
  function boom() {
    g.combo = 0; g.chain = 0; g.m = 1; hurt = 1.2; gain = null; g.mass -= NEED[Math.min(6, g.tier)] * 0.5;
    if (g.mass < 0) { if (g.tier > 1) { g.tier--; g.mass = Math.max(0, NEED[g.tier] * 0.5 + g.mass * NEED[g.tier] / NEED[Math.min(6, g.tier + 1)]); } else g.mass = 0; }
    g.vR = -260; snd.bad(); snd.thud(0.45); snd.noise(0.5, { v: 0.2, f: 700, to: 90 }); env.vib([60, 40, 60]); fx.freeze(0.07); fx.shake(16);
    const X = sx(g.x), Y = sy(g.y); fx.burst(X, Y, [CO, JA, INK, WH], 30, { sp: 300, r: 7, up: 130 }); fx.ring(X, Y, CO, 14, 120, 0.4, 16); say('Aïe !', '#ff9c8a', true);
  }
  function finish() {
    g.over = true; joy.on = false; g.vx = g.vy = 0; if (g.clear) { const b = Math.ceil(DUR - g.t) * 150 + 2000; g.score += b; env.score(g.score); say('Tout avalé ! +' + nf(b), '#ffe27a', true); snd.win(); } else say('Terminé !', WH, true);
    snd.tone(520, 0.5, { type: 'triangle', v: 0.12, to: 260 }); env.end(1.6);
  }

  function walk(o, dt) {                                             // Pépin flâne, fuit, puis court à la fusée
    const dx = o.x - g.x, dy = (o.y - g.y) / K, d = Math.hypot(dx, dy) || 1; let vx = Math.cos(g.t * 0.5 + o.ph) * 9, vy = Math.sin(g.t * 0.7 + o.ph * 2) * 6; o.mood = 'ok';
    if (d < g.R + 62) { const s = 78 + g.R * 0.35; vx = dx / d * s; vy = dy / d * s * K; o.mood = 'peur'; }
    else if (evac && rocket.st === 0) { const ex = rocket.x - o.x, ey = rocket.y + 40 - o.y, e = Math.hypot(ex, ey); vx = ex / e * 58; vy = ey / e * 50; o.mood = 'peur'; if (e < 40) { o.st = 2; left--; rocket.v += 100; rocket.hop = 0.01; return; } }
    o.x = clamp(o.x + vx * dt, 10, SIZE - 10); o.y = clamp(o.y + vy * dt, 12, SIZE - 8); if (Math.abs(vx) > 2) o.face = vx < 0 ? -1 : 1;
  }

  // Deux fois par seconde : quartiers vides, et plus gros paquet restant après 3 s de jeûne.
  function survey() {
    for (const p of pads) p.left = 0; for (const o of objs) if (o.pad && !o.st && o.k !== 'mine') o.pad.left += o.c > 4 ? 99 : 1;   // un bâtiment debout suffit à garder le quartier ouvert
    if (g.t - meal < 3) return; let best = 0;
    const eat = objs.filter(o => !o.st && o.k !== 'mine' && o.k !== 'pepin' && o.c <= g.tier && !(o.z > 90) && o.x > 0 && o.x < SIZE);
    for (const o of eat) { if (objs.some(q => q.k === 'mine' && !q.st && Math.hypot(q.x - o.x, (q.y - o.y) / K) < Math.min(44, g.R))) continue; let v = 0; for (const q of eat) if (Math.hypot(q.x - o.x, (q.y - o.y) / K) < g.R + 24) v += q.v; v /= 260 + Math.hypot(o.x - g.x, o.y - g.y); if (v > best) { best = v; g.tip = o; } }
  }

  function update(dt) {
    if (said && (said.t += dt) > (g.over ? 9 : queue.length ? 0.8 : 1.25)) said = queue.shift() || null;
    if (gain && (gain.t += dt) - gain.last > 0.75) gain = null;
    big = Math.max(0, big - dt * 3); hurt = Math.max(0, hurt - dt); creak -= dt; if ((blink -= dt) < 0) blink = 2.6;
    g.vR += ((radius() - g.R) * 190 - g.vR * 15) * dt; g.R = Math.max(14, g.R + g.vR * dt);
    for (let i = g.fall.length - 1; i >= 0; i--) {                   // chute : bascule, glissade vers le centre, puis enfoncement
      const o = g.fall[i], room = Math.max(0, g.R - o.r) * 0.72; o.a += dt; const d = Math.hypot(o.ox, o.oy / K) || 1, pull = d > room ? 9 : 2.5; o.ox -= o.ox * pull * dt; o.oy -= o.oy * pull * dt;
      const slow = o.c > 6 ? 0.2 : o.c >= 6 ? 0.55 : o.c >= 4 ? 0.75 : 1; if (o.a > 0.05) { o.vs += (560 + o.h * 5) * slow * dt; o.s += o.vs * dt; } o.rot = o.lean * ease(clamp(o.a / (o.c > 4 ? 0.7 : 0.32), 0, 1)) * (o.c > 5 ? 0.35 : 1);
      if (o === rocket) fx.shake(4);
      if (o.s > o.h + g.R * 1.5) { o.st = 2; g.fall.splice(i, 1); }
    }
    if (g.over) { end(dt); follow(dt); return; }
    g.t += dt; const lt = Math.max(0, Math.ceil(DUR - g.t)); env.side(String(lt), lt <= 10); if (lt <= 10 && lt < lastBeep) { lastBeep = lt; if (lt) snd.tone(lt < 4 ? 980 : 740, 0.08, { type: 'square', v: 0.045 }); }
    // Commande : manette relative, l'ancre suit le doigt pour changer de cap sans délai.
    let ax = 0, ay = 0; if (joy.on) { ax = joy.kx - joy.x; ay = joy.ky - joy.y; const l = Math.hypot(ax, ay); if (l > 46) { joy.x += ax * (1 - 46 / l); joy.y += ay * (1 - 46 / l); } const p = l < 3 ? 0 : Math.min(1, l / 30) / l; ax *= p; ay *= p; }
    const sp = 158 + g.R * 1.1, f = 1 - Math.exp(-dt * 13); g.vx += (ax * sp - g.vx) * f; g.vy += (ay * sp * 0.86 - g.vy) * f;
    g.x = clamp(g.x + g.vx * dt, g.R - 14, SIZE + 14 - g.R); g.y = clamp(g.y + g.vy * dt, g.R * K - 14, SIZE + 14 - g.R * K);
    if (g.chain > 0 && (g.chain -= dt) <= 0) { g.combo = 0; g.m = 1; }
    if (!g.dbl && g.t >= DUR - 10) { g.dbl = true; say('Double !', '#ffe27a', true); snd.good(); snd.tone(196, 0.5, { v: 0.2, to: 392 }); fx.ring(sx(g.x), sy(g.y), JA, g.R * cam.z, g.R * cam.z + 120, 0.5, 14); }
    if ((look -= dt) <= 0) { look = 0.4; survey(); }
    if (!evac && g.t > 34) { evac = true; say('Évacuation !'); for (let i = 0; i < 3; i++) snd.tone(900 + i * 160, 0.12, { type: 'triangle', v: 0.07, to: 1300, at: i * 0.13 }); }
    for (const d of drops) if (!d.on && g.t > d.t) { d.on = true; say('Cadeaux !', '#ffe27a'); snd.good(); for (const o of d.l) o.st = 0; }
    if (!g.train && g.t > 20) { g.train = true; say('Convoi !', '#ffe27a'); snd.tone(330, 0.3, { type: 'square', v: 0.05 }); snd.tone(440, 0.4, { type: 'square', v: 0.05, at: 0.22 }); for (const o of objs) if (o.train) o.st = 0; }
    left = 0;
    for (const o of objs) {
      if (o.st === 3) left++; if (o.st) continue; if (o.k !== 'mine') left++;
      if (o.hop) { o.hop += dt; if (o.hop > 0.42) o.hop = 0; } if (o.shk > 0) o.shk -= dt;
      if (o.z > 0) { o.z -= dt * 210; if (o.z <= 0) { o.z = 0; o.hop = 0.2; snd.tap(); } continue; }
      if (o.k === 'pepin') { walk(o, dt); if (o.st) continue; } else if (o.train) { if (o.x < SIZE + 60) o.x += 62 * dt; else { o.st = 2; continue; } }
      else if (o.loop) along(o, o.sp * dt * (Math.abs(o.x - g.x) + Math.abs(o.y - g.y) < g.R + 90 ? 1.8 : 1));
      const dx = o.x - g.x, dy = (o.y - g.y) / K; if (dx > 260 || dx < -260 || dy > 260 || dy < -260) continue;
      const d = Math.hypot(dx, dy);
      if (o.c <= g.tier) {
        if (d < g.R - o.r * (o.k === 'mine' ? 0 : 0.25)) swallow(o);
        else if (o.k !== 'mine' && d < g.R + o.r + 7) { o.loop = null; const p = (62 + g.R * 0.5) * dt / d; o.x -= dx * p; o.y -= dy * K * p; o.shk = 0.1; }     // aspiration
      } else if (d < g.R + o.r * 0.55) { o.shk = 0.22; if (creak <= 0) { creak = 1.7; snd.tone(95, 0.3, { type: 'sawtooth', v: 0.05, to: 70 }); if (!said && warned++ < 2) say('Trop gros !'); } }
    }
    if (!left && !g.fall.length) { g.clear = true; finish(); } else if (g.t >= DUR) finish();
    follow(dt);
  }
  function end(dt) {
    const a = g.endT; g.endT += dt; if (a < 0.2 && g.endT >= 0.2) snd.tone(120, 0.5, { v: 0.2, to: 320 });
    if (!burp && g.endT > 0.8) { burp = true; if (!g.clear) say(left > 1 ? left + ' objets ont survécu' : 'Un seul objet a survécu', WH, true); if (g.tier > 4) snd.win(); const X = sx(g.x), Y = sy(g.y); if (g.tier > 2) { snd.tone(150, 0.5, { type: 'sawtooth', v: 0.16, to: 62 }); snd.noise(0.45, { v: 0.14, f: 320, to: 140 }); fx.shake(9); fx.ring(X, Y - 70, WH, 20, 190, 0.5, 14); fx.burst(X, Y - 60, [CO, BL, WH, MI, VI], 26, { sp: 330, r: 6, up: 150, life: 0.9 }); } else snd.bad(); }
  }
  function follow(dt) {
    const z = g.over ? 108 / g.R : 1.62 * (20 / g.R) ** 0.44, f = 1 - Math.exp(-dt * (g.over ? 6 : 2.4)), fp = 1 - Math.exp(-dt * 7); cam.z += (z - cam.z) * f;
    let tx = g.x + g.vx * 0.12, ty = g.y + g.vy * 0.1; if (!g.over) { const hw = (view.x1 - view.x0) / 2 / cam.z, m = 46; tx = 2 * hw > SIZE + 2 * m ? SIZE / 2 : clamp(tx, hw - m, SIZE + m - hw); ty = clamp(ty, 135 / cam.z, SIZE + 40 - 236 / cam.z); }
    cam.x += (tx - cam.x) * fp; cam.y += (ty - cam.y) * fp;
  }

  /* ---------- Rendu ---------- */
  function img(o, t) {
    let key = o.k + o.col, fr = 0, mood = 'ok'; if (o.k === 'pepin') { mood = o.st === 1 || o.mood === 'peur' ? 'peur' : 'ok'; fr = Math.floor(t * (mood === 'peur' ? 14 : 5) + o.ph) & 3; key += mood + fr; }
    let s = cache.get(key); if (s) return s;
    const [, rad, h, draw] = T[o.k], foot = rad * K + 8, size = Math.ceil(Math.max(rad * 2 + 30, h + foot + 12)), q = size < 80 ? 1.6 : 1;
    s = sprite(size * q, (c, m) => { c.scale(q, q); c.translate(m / q, size - foot); if (draw) return draw(c, o.col); c.translate(0, -15 - (fr & 1) * 1.6); c.rotate((fr - 1.5) * 0.05); c.scale(0.68, 0.68); pepin(c, { mood, suit: o.col, flap: mood === 'peur' ? 1 : (fr & 1) * 0.2, t: fr * 0.06 }); });
    s.size = size; s.foot = foot; cache.set(key, s); return s;
  }
  const rocks = Array.from({ length: 60 }, (_, i) => { const s = i % 4, q = 30 + (i * 53 % 230); return { x: s === 0 ? -q : s === 1 ? SIZE + q : (i * 211) % 1300 - 150, y: s === 2 ? -q : s === 3 ? SIZE + q : (i * 173) % 1300 - 150, r: 9 + (i * 7 % 30), k: i % 3 }; }).filter(o => !OUT.some(q => Math.hypot(o.x - q[0], o.y - q[1]) < q[2] + 14));
  function ground(c, x0, y0, x1, y1) {
    c.fillStyle = pal.bg; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let i = 0; i < 26; i++) { const x = (i * 263) % 1700 - 350, y = i % 2 ? SIZE + 70 + (i * 71 % 330) : -60 - (i * 83 % 330), q = 40 + i * 29 % 50; if (x + q < x0 || x - q > x1 || y + 20 < y0 || y - 20 > y1) continue; el(c, x, y, q, 13, DUNE); el(c, x + 4, y + 6, q, 11, pal.bg); }   // dunes
    for (const [x, y, q, f] of OUT) { if (x + q < x0 || x - q > x1 || y + q < y0 || y - q > y1) continue; c.save(); c.translate(x, y); f(c); c.restore(); }
    for (const o of rocks) { if (o.x + 60 < x0 || o.x - 60 > x1 || o.y + 60 < y0 || o.y - 60 > y1) continue; if (o.k) { el(c, o.x, o.y, o.r, o.r * K, '#ffd873'); el(c, o.x + 1.5, o.y + 2.5, o.r * 0.86, o.r * K * 0.82, '#e89a00'); el(c, o.x + 3, o.y + 5, o.r * 0.7, o.r * K * 0.6, '#f5ab12'); } else { el(c, o.x + 4, o.y + 4, o.r, o.r * 0.6, 'rgba(42,18,64,.2)'); T.rocher[3]((c.save(), c.translate(o.x, o.y), c.scale(o.r / 22, o.r / 22), c), '#ff8f5a'); c.restore(); } }
    re(c, -14, 0, SIZE + 36, SIZE + 44, 'rgba(42,18,64,.2)', 34); re(c, -22, -22, SIZE + 44, SIZE + 58, '#c4452f', 34); re(c, -22, -22, SIZE + 44, SIZE + 44, CO, 32); re(c, -14, -14, SIZE + 28, SIZE + 28, '#ffe6a6', 25);
    c.fillStyle = '#ffd67c'; for (const l of LINES) for (let i = 0; i < 25; i++) { const p = i * 40 + 8; if (l > y0 && l < y1 && p < x1 && p > x0 - 30) c.fillRect(p, l - 2, 20, 4); if (l > x0 && l < x1 && p < y1 && p > y0 - 30) c.fillRect(l - 2, p, 4, 16); }
    for (const a of LINES) for (const b of LINES) { if (a < x0 - 60 || a > x1 + 60 || b < y0 - 60 || b > y1 + 60) continue; el(c, a, b, 9, 9 * K, '#eec06a'); el(c, a, b - 1, 7, 7 * K, '#ffd67c'); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { const v = a + q * 34, h = b + q * 34, u = (i - 1.5) * 10; if (v > 0 && v < SIZE) re(c, v - 8, b + u - 3, 16, 5.5, '#fff8e6', 1.5); if (h > 0 && h < SIZE) re(c, a + u - 3, h - 7, 5.5, 14, '#fff8e6', 1.5); } }
    for (const p of pads) {
      if (p.x > x1 || p.x + PAD < x0 || p.y > y1 || p.y + PAD + 6 < y0) continue;
      re(c, p.x, p.y, PAD, PAD + 5, dark(p.q.col, 0.3), 18); re(c, p.x, p.y, PAD, PAD, p.q.col, 18);
      c.save(); c.translate(p.flip ? p.x + PAD : p.x, p.y); if (p.flip) c.scale(-1, 1); p.q.paint(c); c.restore();
    }
    // Traces : une pastille plus sombre par petit objet avalé, un dessin par gros, un mot à la craie quand le quartier est vide.
    c.fillStyle = SHADE; c.beginPath();
    for (const o of objs) if (o.hx && o.st && o.c < 3 && o.k !== 'mine' && o.hx > x0 && o.hx < x1 && o.hy > y0 && o.hy < y1) { c.moveTo(o.hx + o.r * 0.7, o.hy); c.ellipse(o.hx, o.hy, o.r * 0.7, o.r * 0.7 * K, 0, 0, TAU); }
    c.fill();
    for (const o of objs) if (o.hx && o.st && (o.c > 2 || o.k === 'mine') && o.hx + 90 > x0 && o.hx - 90 < x1 && o.hy + 70 > y0 && o.hy - 70 < y1) { c.save(); c.translate(o.hx, o.hy); if (M[o.k]) M[o.k](c); else if (T[o.k][4]) rectMark(c, o.r * 0.94, o.r * 0.44); else ringMark(c, o.r * 0.9); c.restore(); }
    for (const p of pads) {
      const on = p.left != null && p.left <= p.all * 0.14; p.a = clamp((p.a || 0) + (on ? 0.03 : -0.03), 0, 1); if (!p.a || p.x > x1 || p.x + PAD < x0 || p.y > y1 || p.y + PAD < y0) continue;
      const w = ADIEU[p.n]; c.save(); c.globalAlpha = p.a; c.translate(p.x + PAD / 2, p.y + PAD / 2); c.scale(1, K); c.rotate(-0.12); label(c, w, 0, 0, Math.min(62, 290 / w.length), p.n === 'place' ? '#ffb59e' : p.n === 'maisons' ? '#9b7be6' : 'rgba(255,255,255,.88)', null); c.restore();
    }
  }
  const mineK = () => g.tier > 4 ? 1.5 : g.tier > 3 ? 1.25 : 1;
  let mk = 1;
  function warn(c, o, t) {                                           // disque rouge à bord blanc qui bat, de la même taille à l'écran quand on grossit
    const q = 21 * mk, on = Math.sin(t * 7 + o.ph) > 0; el(c, o.x + 3, o.y + 4, q, q * K, 'rgba(42,18,64,.24)'); el(c, o.x, o.y, q, q * K, on ? WH : '#ffc9c2'); const p = q * (on ? 0.8 : 0.88); el(c, o.x, o.y, p, p * K, RED);
  }
  function hole(c, t) {
    const { x, y } = g, R = g.R, px = 1 / cam.z, w = Math.min(6.5 * px, R * 0.2);
    el(c, x, y, R + w * 1.7, R * K + w * 1.7, INK);
    c.lineCap = 'butt'; if (g.tier < 7) { const f = g.mass / NEED[g.tier]; if (f > 0.005) { c.strokeStyle = WH; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, R + w * 0.95, R * K + w * 0.95, 0, -Math.PI / 2, -Math.PI / 2 + f * TAU); c.stroke(); } } else { c.strokeStyle = JA; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, R + w * 0.95, R * K + w * 0.95, 0, 0, TAU); c.stroke(); }
    c.save(); c.beginPath(); c.ellipse(x, y, R, R * K, 0, 0, TAU); c.clip();
    c.fillStyle = '#d98a3a'; c.fillRect(x - R, y - R, R * 2, R * 2);   // tranche du sol, puis le tunnel
    ['#8a45d8', '#6b2fb0', '#4c2088', '#331560', '#200c42'].forEach((k, i) => el(c, x, y + R * (0.09 + i * 0.1), R * (1 - i * 0.055), R * K * (1 - i * 0.055), k));
    c.lineCap = 'round'; for (let i = 0; i < 5; i++) { const q = (t * 0.45 + i / 5) % 1, k = 1 - q * 0.8; c.globalAlpha = Math.min(1, q * 4) * (1 - q) * 0.7; c.strokeStyle = '#b57bff'; c.lineWidth = R * 0.05 * k; const a = t * 2.4 + i * 1.9 + q * 3; c.beginPath(); c.ellipse(x, y + R * 0.2 * q + R * 0.08, R * k, R * K * k, 0, a, a + 1.1); c.stroke(); } c.globalAlpha = 1;
    if (!g.over) {                                                    // deux yeux au fond : quelqu'un habite ici
      const lx = clamp(g.vx / 200, -1, 1), ly = clamp(g.vy / 200, -1, 1), sq = blink < 0.12 ? 0.1 : hurt > 0 ? 0.35 : 1, e = R * 0.15;
      for (const s of [-1, 1]) { el(c, x + s * R * 0.24 + lx * R * 0.12, y + R * 0.2 + ly * R * 0.1, e, e * 1.1 * sq, '#f3e8ff'); if (sq > 0.2) el(c, x + s * R * 0.24 + lx * R * 0.18, y + R * 0.2 + ly * R * 0.16, e * 0.5, e * 0.56 * Math.min(1, sq * 1.4), INK); }
    }
    c.restore();
  }
  // Découpe du gouffre : on voit l'ouverture, plus tout ce qui dépasse encore du sol. Le bord avant cache le reste.
  const mouth = (c, y) => { c.beginPath(); c.ellipse(g.x, g.y, g.R, g.R * K, 0, 0, TAU); c.rect(g.x - 900, y - 1400, 1800, 1400); c.clip(); };
  const list = [];
  function thing(c, o, t) {
    const s = img(o, t), sz = s.size, ay = sz - s.foot;
    if (o.st === 1) {
      const Y = g.y + o.oy, foot = o.r * K, k = 1 - 0.3 * clamp(o.s / (o.h + g.R), 0, 1); c.save(); mouth(c, Math.min(Y + foot * (1 - clamp(o.s / (foot + 1), 0, 1)), g.y + g.R * K));
      c.globalAlpha = 1 - 0.85 * clamp((o.s - o.h * 0.35) / (o.h * 0.65 + g.R), 0, 1); c.translate(g.x + o.ox, Y + o.s); c.rotate(o.rot); c.scale(k * (o.face || 1), k); c.drawImage(s, -sz / 2, -ay, sz, sz); c.restore(); return;
    }
    const hop = o.hop > 0 ? Math.sin(o.hop / 0.42 * Math.PI) * (5 + o.r * 0.22) : 0, x = o.x + (o.shk > 0 ? Math.sin(t * 70 + o.ph) * Math.min(2.4, o.r * 0.06) : 0), y = o.y - hop - (o.z || 0);
    if (o.z > 0) { const w = Math.sin(t * 3 + o.ph) * 3; li(c, INK, 1.4, x - 9, y - 22, x + w - 20, y - 56); li(c, INK, 1.4, x + 9, y - 22, x + w + 20, y - 56); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? WH : CO; c.beginPath(); c.ellipse(x + w, y - 56, 22 - i * 5.5, 20, 0, Math.PI, TAU); c.fill(); } }
    if (o.k === 'mine') { const k = mk * (1 + Math.max(0, Math.sin(t * 7 + o.ph)) * 0.06); c.drawImage(s, x - sz / 2 * k, y - ay * k, sz * k, sz * k); el(c, x, y - 10 * k, 4.4 * k, 4.4 * k, RED); return; }
    // Trop gros pour le trou et posé devant lui : on voit à travers.
    if (o.r > 25 || o.h > 50) { const hid = Math.abs(o.x - g.x) < o.r + g.R * 0.3 && o.y - o.h * 0.9 < g.y + g.R * 0.3 && o.y + o.r * K * 0.7 > g.y - g.R * 0.2; o.see = lerp(o.see ?? 1, hid ? 0.34 : 1, 0.16); c.globalAlpha = o.see; }
    if (o.face === -1) { c.save(); c.translate(x, y); c.scale(-1, 1); c.drawImage(s, -sz / 2, -ay, sz, sz); c.restore(); } else c.drawImage(s, x - sz / 2, y - ay, sz, sz);
    c.globalAlpha = 1;
  }
  function arrow(c, o, near) {                                       // repère vers une cible hors champ, mêmes bornes sur tous les écrans ; `near` : la montre aussi à l'écran
    const X = sx(o.x), Y = sy(o.y - (o.z > 0 ? 0 : o.h * 0.4)), p = Math.sin(g.t * 9) * 2, out = X < 14 || X > 386 || Y < 110 || Y > 690;
    if (!out) { if (near) { const y = sy(o.y - o.h - (o.z || 0)) - 12 + p * 2; po(c, INK, X, y + 5, X - 17, y - 19, X + 17, y - 19); po(c, WH, X, y - 1, X - 10, y - 15, X + 10, y - 15); } return; }
    const x = clamp(X, 34, 366), y = clamp(Y, 190, 610), a = Math.atan2(Y - y, X - x); c.save(); c.translate(x, y); c.rotate(a); po(c, INK, 33 + p, 0, 14, -15, 14, 15); c.rotate(-a); el(c, 0, 2, 21, 21, INK); el(c, 0, 0, 19, 19, WH); const s = img(o, 0), z = 32 / s.size; c.drawImage(s, -16, -17, s.size * z, s.size * z); c.restore();
  }
  function final(c, t) {                                             // le trou avait un locataire
    const e = back(clamp((g.endT - 0.12) / 0.42, 0, 1)), q = g.R * 1.22 / 82, y = g.y + g.R * 0.14 + (1 - e) * g.R * 1.7, full = g.tier > 2, b = burp ? Math.max(0, 1 - (g.endT - 0.8) * 3) : 0, hold = clamp((g.endT - 0.42) / 0.2, 0, 1); if (g.endT < 0.12) return;
    c.save(); if (hold < 0.05) mouth(c, g.y); c.translate(g.x, y); c.scale(q * (1 - b * 0.12), q * (1 + b * 0.16));
    const arms = i => { const s = i < 3 ? -1 : 1, k = i % 3, a = [0.35, 0.85, 1.25][k]; return [s * lerp(20, Math.cos(a) * 71, hold), lerp(24, Math.sin(a) * 47 - 5, hold)]; };
    octave(c, { mood: full ? (b > 0.1 ? 'effort' : 'content') : 'grogne', t, arms, look: burp ? 0.5 : 0 });
    c.translate(4, -44); c.rotate(0.14); if (rocket.st) { c.scale(0.62, 0.62); po(c, dark(CO, 0.22), 0, -74, 24, -40, 30, 0, 0, 8); po(c, CO, 0, -74, -24, -40, -30, 0, 0, 8); el(c, -10, -34, 4, 13, light(CO, 0.5), 0.3); ball(c, 0, -76, 7, JA); } else { c.scale(1.7, 1.7); T.cone[3](c); }
    c.restore();
    if (burp && full) { const u = g.endT - 0.8, z = g.R / 84; c.save(); c.translate(g.x + u * 150 * z, g.y - (40 + u * 330 - u * u * 330) * z); c.rotate(u * 9); c.scale(z * (1 + u), z * (1 + u)); pepin(c, { mood: 'ko', t }); c.restore(); }
  }
  function draw(c, t) {
    const z = cam.z, x0 = cam.x + (view.x0 - W / 2) / z - 12, x1 = cam.x + (view.x1 - W / 2) / z + 12, y0 = cam.y + (view.y0 - 350) / z - 12, y1 = cam.y + (view.y1 - 350) / z + 12;
    c.save(); c.translate(W / 2, 350); c.scale(z, z); c.translate(-cam.x, -cam.y);
    ground(c, x0, y0, x1, y1);
    list.length = 0; c.fillStyle = 'rgba(42,18,64,.24)'; c.beginPath();
    for (const o of objs) {
      if (o.st > 1 || o.x + o.r + 30 < x0 || o.x - o.r - 20 > x1 || o.y + o.r + 10 < y0 || o.y - o.h - 60 - (o.z || 0) > y1) continue;
      list.push(o); if (o.st) continue;
      const k = o.z > 0 ? 0.5 : 1, r = o.r * k, q = Math.min(16, 3 + o.h * 0.14);
      if (T[o.k][4]) { const w = r * 0.96, d = o.k === 'roverV' ? r * 0.7 : r * (o.r < 16 ? 0.62 : 0.4); c.roundRect(o.x - w + q * 0.7, o.y - d + q * 0.5, w * 2 + q * 0.4, d * 2, 4); } else { c.moveTo(o.x + q * 0.8 + r * 1.05, o.y + q * 0.35); c.ellipse(o.x + q * 0.8, o.y + q * 0.35, r * 1.05, r * K, 0, 0, TAU); }
    }
    c.fill();
    mk = lerp(mk, mineK(), 0.08); for (const o of list) if (o.k === 'mine' && !o.st) warn(c, o, t);
    hole(c, t);
    if (!g.over && rocket.st === 0 && g.t > 44) for (let i = 0; i < 9; i++) { const u = (t * 0.9 + i / 9) % 1, a = i * 2.4; el(c, rocket.x + Math.cos(a) * (50 + u * 60), rocket.y + Math.abs(Math.sin(a)) * (30 + u * 30), 16 * (1 - u) + 4, 12 * (1 - u) + 3, WH); }
    list.sort((a, b) => (a.st === 1 ? g.y + a.oy : a.y) - (b.st === 1 ? g.y + b.oy : b.y));
    for (const o of list) thing(c, o, t);
    if (g.over) final(c, t);
    const v = Math.hypot(g.vx, g.vy); if (v > 40 && !g.over) { const a = Math.atan2(g.vy / K, g.vx), q = g.R + 19 / z, p = 7 / z; c.save(); c.translate(g.x, g.y); c.scale(1, K); c.rotate(a); po(c, INK, q + p * 2.1, 0, q - p, -p * 1.9, q - p, p * 1.9); po(c, WH, q + p * 1.3, 0, q - p * 0.5, -p * 1.1, q - p * 0.5, p * 1.1); c.restore(); }
    c.restore();
    if (!g.over) {
      const d = drops.find(d => d.on && g.t < d.t + 9 && d.l.some(o => o.st === 0)), up = o => !o.st;   // un seul repère à la fois
      const to = g.tip && !g.tip.st ? g.tip : g.tier === 7 && !rocket.st ? rocket : d && g.tier > 1 ? d.l.filter(up).reduce((a, b) => Math.hypot(a.x - g.x, a.y - g.y) < Math.hypot(b.x - g.x, b.y - g.y) ? a : b) : g.train && g.t < 27 ? objs.find(o => o.train && !o.st) : null;
      if (to) arrow(c, to, to === g.tip);
      if (joy.on) { c.globalAlpha = 0.28; el(c, joy.x, joy.y, 46, 46, INK); c.globalAlpha = 0.8; const l = Math.hypot(joy.kx - joy.x, joy.ky - joy.y), k = l > 30 ? 30 / l : 1; el(c, joy.x + (joy.kx - joy.x) * k, joy.y + (joy.ky - joy.y) * k, 19, 19, WH); c.globalAlpha = 1; }
      // Collés au trou : points gagnés au-dessus, multiplicateur sur l'épaule.
      const hx = sx(g.x), top = sy(g.y) - g.R * K * cam.z, side = hx > 290 ? -1 : 1, gold = '#ffe27a';
      if (g.m > 1) { const s = 20 + g.m * 2.4 + big * 10, x = hx + side * (g.R * cam.z * 0.92 + 26), y = top + 4; label(c, '×' + String(g.m).replace('.', ','), x, y, s, g.m >= 3 ? gold : WH); re(c, x - 23, y + 17, 46, 8, INK, 4); re(c, x - 21, y + 19, 42 * clamp(g.chain / CHAIN, 0, 1), 4, WH, 2); }
      if (gain && gain.n >= 45) { const age = gain.t - gain.last, s = clamp(9 + Math.log10(gain.n) * 5, 17, 32) * (gain.t < 0.12 ? back(gain.t / 0.12) : 1) * (gain.last === gain.t ? 1.15 : 1); c.globalAlpha = age > 0.5 ? clamp((0.75 - age) / 0.25, 0, 1) : 1; label(c, '+' + nf(gain.n), clamp(hx - side * 14, 50, 350), Math.max(view.y0 + 158, top - 20 - ease(clamp(gain.t, 0, 1)) * 12), s, g.dbl || gain.n >= 1000 ? gold : WH); c.globalAlpha = 1; }
    }
    if (said) { const n = said.t, s = n < 0.18 ? back(n / 0.18) : !g.over && n > 1.12 ? clamp((1.25 - n) / 0.13, 0, 1) : 1; label(c, said.s, W / 2, view.y0 + 122, Math.min(34, 540 / said.s.length) * Math.max(0, s), said.col); }
    if (g.over && burp) label(c, g.tier > 2 ? 'Burp !' : 'Encore faim…', W / 2 - 6, 520, 34 * back(clamp((g.endT - 0.8) / 0.16, 0, 1)), WH);
  }
  return {
    g, update, draw, hint: [274, 440],                                 // la main part du trou et glisse vers la droite, juste dessous
    down(x, y) { joy.on = true; joy.x = joy.kx = x; joy.y = joy.ky = y; },
    move(x, y) { joy.kx = x; joy.ky = y; },
    up() { joy.on = false; },
  };
}
