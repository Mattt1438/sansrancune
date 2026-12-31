// Fusion : une étoile attire tout. On lance des planètes depuis l'orbite, deux pareilles n'en font plus qu'une, et à la fin tout explose.
import { W, TAU, clamp, lerp, ease, back, light, dark, mix, nf, label, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

export const CX = W / 2, CY = 374, RAIL = 166, BORD = 139, TIME = 70, TOL = 3.2, MARGE = 10;   // centre, orbite de lancement, anneau à ne pas dépasser, tolérance en secondes et en distance
export const RAY = [0, 11.5, 14.5, 18.5, 23, 27.5, 33, 39, 46.5, 54.5, 67], OCT = 11, ROCT = 26, PV = 2, DIGERE = 9;
export const VAL = [0, 3, 5, 7, 10, 13, 17, 22, 28, 36, 60], CHAINE = [0, 1, 4, 7, 9, 11];   // points par taille, puis selon le rang dans la chaîne
const PORTEE = [-13, -13, -13, -13, -13, -13, -13, 0, 110, 220], TIRE = 700;
const VEDETTE = 215;                       // au-dessus de la fiche de score
const G = 1150, MONTE = 260, V0 = 430, MULT = 12, RATE = 1.1, NET = 0.16, SUITE = 0.6, NOVA = 6, GLACE = 20, POULPE = 160, GIVRE = 6, RANCON = 4, FEU = 14, PAS = 0.5, RATEE = 1.5, CD = [0.8, 0.7], AUTO = [3.0, 1.5];
// Ce qu'on tire, par période : la part des grosses augmente.
const SACS = [[10, [1, 2, 2, 3, 3]], [22, [1, 2, 3, 4]], [42, [2, 3, 4, 5]], [99, [2, 4, 5, 6]]];
const TOURNE = [[38, 0.5], [51, -0.75]];       // à partir de quand le tas tourne, et à quelle vitesse
const SPECIAL = [[11, 'comete'], [20, 'glace'], [26, 'glace'], [40, 'comete'], [45, 'glace'], [52, 'glace'], [59, 'comete'], [64, 'glace']], OCTAVES = [30, 46];
export const PEPIN = [50, 165];           // le toucher échange la planète tenue avec la suivante

/* ---------- Le monde : cercles, étoile, fusions. Aucun effet ici, seulement des évènements (les robots s'en servent pour prévoir). ---------- */
export const corps = (k, x, y, o) => { const R = k === OCT ? ROCT : RAY[k]; return { k, x, y, vx: 0, vy: 0, px: x, py: y, r: R, R, gel: 0, a: 0, age: 0, out: 0, ch: 0, tch: 9, sq: 0, pv: PV, ...o }; };
// Une étincelle relie deux voisines de tailles qui se suivent : la fusion de l'une entraîne l'autre.
export const lies = (a, b, e = 9) => { const dx = a.x - b.x, dy = a.y - b.y, R = a.r + b.r + e; return dx * dx + dy * dy < R * R; };
export function meche(B, l) {              // l : la planète lancée et sa jumelle ; renvoie la suite qui partira avec elles
  l = l.slice(); for (let k = l[0].k + 1; k < 10; k++) { const s = B.find(o => o.k === k && !o.gel && l.some(q => lies(q, o))); if (!s) break; l.push(s); } return l;
}
const file = b => b.elan && b.tch < SUITE;    // née d'une fusion, elle file vers la suivante de la chaîne
const C = [];                              // contacts du pas en cours : i, j
export function etape(m, dt) {
  const B = m.B, n = B.length; C.length = 0;
  for (const b of B) {
    b.px = b.x; b.py = b.y; b.age += dt; b.tch += dt; if (b.r !== b.R) { b.r += (b.R - b.r) * Math.min(1, dt * 15); if (Math.abs(b.R - b.r) < 0.05) b.r = b.R; }
    const dx = CX - b.x, dy = CY - b.y, d = Math.hypot(dx, dy) || 1, g = G * Math.min(1, d / 24) * dt / d, f = b.age > 0.4 ? 1.6 * dt : 0, w = m.w || 0;    // le tas suit la rotation de l'étoile
    b.vx += dx * g + (dy * w - b.vx) * f; b.vy += dy * g + (-dx * w - b.vy) * f;
  }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {     // deux pareilles tout près s'attirent : le tir pardonne
    const a = B[i], b = B[j]; if (a.k !== b.k || a.gel || b.gel || a.k > 9) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, q = d - a.r - b.r, va = file(a) || file(b), L = va ? 110 : 13 + PORTEE[a.k]; if (q > L) continue; const f = (va ? 1100 : q > 16 ? TIRE : 900) * dt / d; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
  }
  for (const b of B) { const v = Math.hypot(b.vx, b.vy), q = v > 800 ? 800 / v : 1; b.vx *= q; b.vy *= q; b.x += b.vx * dt; b.y += b.vy * dt; }
  for (let it = 0; it < 7; it++) for (let i = 0; i < n; i++) { const a = B[i]; for (let j = i + 1; j < n; j++) {
    const b = B[j], dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r; if (dx > R || dx < -R || dy > R || dy < -R) continue; const D = dx * dx + dy * dy; if (D >= R * R || D < 1e-6) continue;
    const d = Math.sqrt(D), ma = a.r * a.r, mb = b.r * b.r, k = (R - d) / d * 0.9 / (ma + mb); a.x -= dx * k * mb; a.y -= dy * k * mb; b.x += dx * k * ma; b.y += dy * k * ma;
    if (it === 0) { C.push(a, b); if (a.essai === 1) frappe(m, a, b); if (b.essai === 1) frappe(m, b, a); }
  } }
  for (const b of B) { const ux = b.vx, uy = b.vy; b.vx = (b.x - b.px) / dt; b.vy = (b.y - b.py) / dt; const ex = b.x - CX, ey = b.y - CY, D = ex * ex + ey * ey || 1, h = (b.vx * ex + b.vy * ey) / D, S = MONTE / Math.sqrt(D); if (h > S) { b.vx -= ex * (h - S); b.vy -= ey * (h - S); } const c = Math.hypot(ux - b.vx, uy - b.vy); if (c > 150) { b.sq = Math.max(b.sq, Math.min(1, c / 480)); m.ev.push({ t: 'choc', b, v: c }); } if (!m.w && b.vx * b.vx + b.vy * b.vy < 30) { b.vx *= 0.86; b.vy *= 0.86; } }
  for (let i = 0; i < C.length; i += 2) {                            // frottement : ce qui arrive de biais entraîne le tas ; il ne freine pas le tas qui tourne d'un bloc
    const a = C[i], b = C[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, tx = -dy / d, ty = dx / d, ma = a.r * a.r, mb = b.r * b.r, s = ((b.vx - a.vx) * tx + (b.vy - a.vy) * ty - (m.w || 0) * d) * 0.1 / (ma + mb);
    a.vx += tx * s * mb; a.vy += ty * s * mb; b.vx -= tx * s * ma; b.vy -= ty * s * ma;
  }
  for (const b of B) if (b.gel && !m.fige && (b.gel += dt) > 1 + GIVRE) {   // le givre gagne une voisine de temps en temps
    b.gel = 1; if (B.filter(o => o.gel).length > 2) continue; const o = B.find(o => !o.gel && !o.essai && o.k < 9 && !o.mort && lies(o, b, 5)); if (o) { o.gel = 1; o.sq = 1; m.ev.push({ t: 'givre', b: o }); }
  }
  for (const b of B) if (b.k === 10 && b.age > 2.6 && !m.fige) { b.mort = true; m.ev.push({ t: 'envol', b }); }   // la dixième s'en va briller ailleurs, sauf pendant le décompte final
  for (let i = 0; i < C.length; i += 2) { const a = C[i], b = C[i + 1]; if (a.k === b.k && a.k < 10 && !a.gel && !b.gel && !a.mort && !b.mort && !m.fige && a.r > a.R * 0.93 && b.r > b.R * 0.93) fusionne(m, a, b); }
  if (B.some(b => b.mort)) m.B = B.filter(b => !b.mort);
}
const frappe = (m, a, b) => { a.essai = 2; a.choc = a.age; if (b.k === OCT) { a.vu = true; agace(m, b); } };   // premier contact d'un tir ; en plein sur Octave, il compte
function agace(m, o) { if (o.age < 0.5) return; o.pv--; o.age = 0.3; o.sq = 1; if (o.pv <= 0) o.mort = true; m.ev.push({ t: 'octave', b: o, parti: o.pv <= 0 }); }
function fusionne(m, a, b) {
  const net = [a, b].some(q => q.essai === 1 || q.essai && q.age - q.choc < NET || q.net && q.tch < SUITE), s = Math.max(a.tch < SUITE ? a.ch : 0, b.tch < SUITE ? b.ch : 0) + 1, k = a.k + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  const loin = file(a) || file(b) ? 30 : 9, elan = k < 10 && m.B.find(o => o.k === k && !o.gel && !o.mort && (lies(o, a, loin) || lies(o, b, loin)));   // la suivante de la chaîne
  a.mort = b.mort = true;
  const nb = corps(k, x, y, { vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, r: a.r * 1.06, ch: s, tch: 0, out: Math.min(a.out, b.out), age: 1, joie: 1, net, elan: !!elan }); m.B.push(nb); m.ev.push({ t: 'fusion', b: nb, k, x, y, ch: s, de: [a, b], net });
  if (k > 8) for (const o of m.B) if (o.k < k - 6 && !o.mort) { o.mort = true; m.ev.push({ t: 'balai', b: o }); }
  onde(m, x, y, RAY[k], nb, 60 + k * 9, elan);
}
// Onde de choc : pousse les voisines, fend la glace.
export function onde(m, x, y, R, sauf, f, reste) {   // reste : prochaine de la chaîne, que le souffle n'éloigne pas
  for (const o of m.B) {
    if (o === sauf || o.mort) continue; const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1, q = d - R - o.r; if (q > 30) continue;
    const p = o === reste ? 0 : f * (1 - Math.max(0, q) / 30) * Math.min(1.5, 22 / o.r); o.vx += dx / d * p; o.vy += dy / d * p;
    if (q > 9) continue;                      // au-delà, le souffle pousse sans rien casser
    if (o.gel) { o.gel = 0; o.joie = 1; m.ev.push({ t: 'glace', b: o }); }
  }
}
export const depart = (th, r = RAIL) => [CX + Math.cos(th) * r, CY + Math.sin(th) * r];
export function tire(m, it, th, auto) { const [x, y] = depart(th), b = corps(it.k, x, y, { gel: it.gel || 0, essai: it.gel || auto ? 0 : 1, vx: -Math.cos(th) * V0, vy: -Math.sin(th) * V0 }); m.B.push(b); return b; }
// Comète : traverse tout droit, balaie les petites sur son passage.
export const LARGE = 22, BALAIE = 5;
export const balaye = (b, x, y) => b.k !== OCT && b.k <= BALAIE && !b.mort && Math.hypot(b.x - x, b.y - y) < b.r + LARGE;

/* ---------- Dessin des dix planètes : un corps par taille (forme et motif), un visage par caractère ---------- */
const INK = '#1b1035', WH = '#ffffff', OR = '#ffe27a', RED = '#ff4a5e', COL = ['#bff0ff', '#ff86dc', '#fff0d2', '#ff4d4a', '#22d3ae', '#3c8dff', '#ff9a2e', '#c79bff', '#a9e234', '#ffc98a', '#ffd92e'];
export const NOM = ['', 'Miette', 'Lune', 'Braise', 'Menthe', 'Bleuette', 'Abricot', 'Duchesse', 'Cyclope', 'Colonel', 'Un soleil'];
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, col, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill(); };
const poly = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const trait = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const arc = (c, col, w, x, y, r, a, b) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
const rayons = (c, x, y, r0, r1, n, col, a0 = 0, w = 0.5) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, d = TAU / n * w; c.moveTo(x + Math.cos(a - d) * r0, y + Math.sin(a - d) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.lineTo(x + Math.cos(a + d) * r0, y + Math.sin(a + d) * r0); } c.fill(); };
// Motifs, pour un rayon de 100, déjà découpés dans le disque.
const MOTIF = [null,
  c => { for (const [x, y, r] of [[-52, 34, 13], [46, 44, 17], [58, -34, 11], [4, 70, 10]]) dot(c, x, y, r, '#d94fb6'); },
  c => { for (const [x, y, r] of [[-56, 28, 21], [48, 48, 25], [44, -58, 17], [-24, -72, 12], [-6, 78, 12]]) { dot(c, x, y, r, '#d9b98c'); dot(c, x + 4, y + 5, r * 0.76, '#f2dcb4'); } },
  c => { for (const l of [[-100, 30, -56, 42, -40, 74, -10, 64, 6, 100], [100, 12, 62, 30, 58, 62, 30, 80], [20, -100, 34, -66, 66, -60, 100, -76], [-86, -48, -50, -62, -44, -96]]) { trait(c, '#a81f3c', 15, ...l); trait(c, '#ffc23a', 6, ...l); } },
  c => { for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) dot(c, -84 + i * 42 + (j % 2) * 21, -84 + j * 42, 9, '#9ff5dc'); },
  c => { c.fillStyle = '#4fd45f'; c.beginPath(); c.ellipse(-66, 36, 34, 46, 0.4, 0, TAU); c.ellipse(72, 8, 30, 52, -0.3, 0, TAU); c.fill(); oval(c, 20, 82, 34, 14, '#4fd45f'); oval(c, 0, -94, 52, 20, WH); oval(c, 60, -46, 26, 8, '#dff1ff'); oval(c, -52, -36, 22, 7, '#dff1ff'); },
  c => { for (const [y, h] of [[-74, 13], [-40, 9], [44, 15], [78, 10]]) { c.strokeStyle = '#d8641a'; c.lineWidth = h; c.beginPath(); c.moveTo(-104, y); c.bezierCurveTo(-40, y - 16, 40, y + 18, 104, y - 4); c.stroke(); } },
  c => { oval(c, 0, -78, 80, 14, '#e2cbff'); oval(c, 0, 82, 74, 16, '#9a6be0'); oval(c, -70, 8, 18, 9, '#e2cbff'); oval(c, 74, 34, 16, 8, '#9a6be0'); },
  c => { for (const [x, y, q] of [[-72, 34, 24], [-48, 62, 28], [-10, 80, 25], [62, 54, 27], [82, 22, 22], [-60, -62, 20], [64, -58, 24], [34, -80, 18]]) { dot(c, x, y + 5, q, '#4e9a1c'); dot(c, x - 3, y, q * 0.86, '#75c224'); } },
  c => { for (const [y, h, k] of [[-80, 22, '#e07a4a'], [-42, 14, '#fff0d8'], [30, 18, '#e07a4a'], [58, 12, '#fff0d8'], [84, 22, '#c95a3a']]) { c.strokeStyle = k; c.lineWidth = h; c.beginPath(); c.moveTo(-104, y); c.bezierCurveTo(-30, y + 8, 30, y - 10, 104, y + 3); c.stroke(); } oval(c, 62, 34, 25, 17, '#a83a2e'); oval(c, 60, 31, 18, 11, '#d9583c'); },
  c => { rayons(c, 0, 0, 62, 98, 14, '#ffb31f', 0.1, 0.36); dot(c, 0, 0, 66, '#ffe45c'); },
];
function planete(c, k, R) {               // corps seul, centré, lumière en haut à gauche
  const col = COL[k]; c.save(); c.scale(R / 100, R / 100);
  if (k === 10) rayons(c, 0, 0, 92, 124, 16, '#ff8a1f', 0, 0.5);
  if (k === 7) { c.save(); c.rotate(-0.28); c.strokeStyle = dark(OR, 0.4); c.lineWidth = 15; c.beginPath(); c.ellipse(0, 0, 120, 34, 0, Math.PI, TAU); c.stroke(); c.restore(); }
  dot(c, 0, 0, 100, dark(col, 0.42)); c.save(); c.beginPath(); c.arc(0, 0, 100, 0, TAU); c.clip(); dot(c, -7, -8, 97, col); MOTIF[k](c);
  c.fillStyle = 'rgba(20,10,46,.2)'; c.beginPath(); c.arc(0, 0, 104, 0, TAU); c.arc(-17, -19, 100, 0, TAU, true); c.fill();
  c.restore(); oval(c, -52, -60, 20, 11, light(col, 0.72), -0.72); dot(c, -74, -34, 6, light(col, 0.72));
  if (k === 7) { c.save(); c.rotate(-0.28); c.strokeStyle = dark(OR, 0.25); c.lineWidth = 17; c.beginPath(); c.ellipse(0, 4, 120, 34, 0, 0, Math.PI); c.stroke(); c.strokeStyle = OR; c.lineWidth = 12; c.beginPath(); c.ellipse(0, 0, 120, 34, 0, 0, Math.PI); c.stroke(); c.restore(); }
  c.restore();
}
// hum : ok | joie | peur | vol | froid. lx, ly : où regardent les yeux.
function visage(c, k, R, hum, lx, ly, t) {
  const petit = k < 4 ? 1.28 : k < 6 ? 1.1 : 1; c.save(); c.scale(R / 100 * petit, R / 100 * petit); c.translate(0, k === 7 ? -24 : k === 9 ? -12 : -4);
  const cl = Math.sin(t * 1.1 + k * 2.3) > 0.985, X = 30, Y = -8, e = k === 8 ? 36 : 17;
  if (k === 10 && hum !== 'peur') {        // lunettes de soleil
    c.fillStyle = INK; for (const s of [-1, 1]) { c.beginPath(); c.roundRect(s * 32 - 26, -30, 52, 34, [8, 8, 18, 18]); c.fill(); } c.fillRect(-10, -26, 20, 8); trait(c, '#7ee0ff', 6, -46, -8, -36, -22); trait(c, '#7ee0ff', 6, 18, -8, 28, -22);
    c.fillStyle = INK; c.beginPath(); c.arc(0, 18, 30, 0, Math.PI); c.closePath(); c.fill(); oval(c, 0, 20, 24, 6, WH); oval(c, 0, 40, 13, 6, RED); c.restore(); return;
  }
  const yeux = k === 8 ? [0] : [-X, X], E = hum === 'peur' || hum === 'vol' ? e * 1.25 : e;
  if (hum === 'joie') for (const x of yeux) arc(c, INK, k === 8 ? 12 : 9, x, Y + 6, e * 0.9, Math.PI * 1.08, Math.PI * 1.92);
  else if (cl) for (const x of yeux) trait(c, INK, 8, x - e, Y, x + e, Y);
  else for (const x of yeux) {
    if (k === 6 && x > 0) { dot(c, x + 4, Y - 6, E * 1.45, WH); dot(c, x + 4 + lx * 9, Y - 6 + ly * 9, 10, INK); continue; }      // Abricot louche un peu
    dot(c, x, Y, E, WH); const p = E * (hum === 'peur' ? 0.34 : 0.62); dot(c, x + lx * (E - p) * 0.9, Y + ly * (E - p) * 0.9, p, k === 8 ? '#2c6b12' : INK); if (k === 8) dot(c, x + lx * (E - p) * 0.9, Y + ly * (E - p) * 0.9, p * 0.6, INK); dot(c, x + lx * (E - p) * 0.9 - p * 0.35, Y + ly * (E - p) * 0.9 - p * 0.4, p * 0.28, WH);
    if (hum === 'ok') {
      if (k === 2) { c.fillStyle = '#e6c996'; c.beginPath(); c.arc(x, Y, E + 2, Math.PI * 1.02, Math.PI * 1.98); c.fill(); trait(c, INK, 6, x - E, Y, x + E, Y); }    // Lune dort debout
      if (k === 3) { const s = Math.sign(x); trait(c, INK, 11, x - s * 17, Y - 9, x + s * 17, Y - 23); }                                                    // Braise boude
      if (k === 7) { const s = Math.sign(x); for (const q of [0, 1, 2]) trait(c, INK, 5, x + s * (8 + q * 6), Y - 15 + q * 6, x + s * (15 + q * 9), Y - 27 + q * 8); }
      if (k === 9 && x > 0) { arc(c, OR, 6, x, Y, E + 6, 0, TAU); trait(c, OR, 4, x + E + 4, Y + 8, x + E + 14, Y + 46); }
    }
  }
  const m = k === 8 ? 46 : 26; if (k === 4 || k === 1 || k === 7) for (const s of [-1, 1]) oval(c, s * 52, 14, 12, 7, k === 4 ? '#12a285' : '#ff5fae');
  if (hum === 'vol') oval(c, 0, m + 6, 13, 17, INK);
  else if (hum === 'peur') { c.strokeStyle = INK; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-22, m); for (let i = 1; i < 5; i++) c.lineTo(-22 + i * 11, m + (i % 2 ? -7 : 5)); c.stroke(); }
  else if (hum === 'froid') { c.fillStyle = WH; c.fillRect(-18, m - 6, 36, 13); trait(c, INK, 5, -18, m - 6, 18, m - 6, 18, m + 7, -18, m + 7, -18, m - 6); trait(c, INK, 4, -6, m - 6, -6, m + 7); trait(c, INK, 4, 7, m - 6, 7, m + 7); }
  else if (hum === 'joie') { c.fillStyle = INK; c.beginPath(); c.arc(0, m - 8, 23, 0, Math.PI); c.closePath(); c.fill(); oval(c, 0, m + 5, 11, 6, RED); }
  else if (k === 1) oval(c, 0, m - 2, 7, 8, INK); else if (k === 2) oval(c, 6, m, 9, 6, INK); else if (k === 3) arc(c, INK, 9, 0, m + 14, 17, Math.PI * 1.15, Math.PI * 1.85);
  else if (k === 6) { arc(c, INK, 8, 0, m - 14, 24, 0.25, Math.PI - 0.25); oval(c, 12, m + 12, 10, 13, RED); }
  else if (k === 7) { oval(c, 0, m - 12, 11, 6, '#c21f6b'); }
  else if (k === 9) { c.fillStyle = '#6b2c14'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, m - 10); c.quadraticCurveTo(s * 30, m - 18, s * 50, m - 22); c.quadraticCurveTo(s * 34, m + 16, 0, m + 4); c.fill(); } }
  else arc(c, INK, k === 8 ? 9 : 8, 0, m - 14, k === 8 ? 28 : 20, 0.3, Math.PI - 0.3);
  c.restore();
}
const CORPS = []; let NOIR = null;
const corpsDe = k => CORPS[k] ||= sprite(Math.ceil(RAY[k] * 2.6), (c, m) => { c.translate(m, m); planete(c, k, RAY[k]); });
const ombreDe = k => (NOIR ||= [])[k] ||= sprite(Math.ceil(RAY[k] * 2.6), (c, m) => { c.translate(m, m); planete(c, k, RAY[k]); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#4a2a80'; c.fillRect(0, 0, 999, 999); });
function glacon(c, x, y, r, t) {
  c.save(); c.translate(x, y); c.rotate(0.12); const s = r * 1.02; c.globalAlpha = 0.5; c.fillStyle = '#a8e8ff'; c.beginPath(); c.roundRect(-s, -s, s * 2, s * 2, s * 0.42); c.fill(); c.globalAlpha = 1;
  c.strokeStyle = '#e9fbff'; c.lineWidth = Math.max(2.4, r * 0.1); c.stroke(); trait(c, WH, Math.max(2, r * 0.11), -s * 0.66, -s * 0.1, -s * 0.1, -s * 0.66); trait(c, WH, Math.max(1.6, r * 0.08), -s * 0.62, s * 0.24, -s * 0.44, s * 0.06); c.restore();
}

export function create(env) {
  const { fx, snd, pal, view } = env, r = env.rng;
  const sacs = SACS.map(([, s]) => Array.from({ length: 50 }, () => r.shuffle(s)).flat()), rang = sacs.map(() => 0), angO = OCTAVES.map(() => r.range(0, TAU)), sens = r() < 0.5 ? -1 : 1;
  const g = { m: { B: [], ev: [], w: 0 }, th: -Math.PI / 2, vth: 0, file: [], cd: 0, cd0: 1, auto: 4.5, auto0: 4.5, clock: 0, left: TIME, score: 0, ph: 'jeu', pt: 0, danger: 0, max: 6, combo: 0, nets: 0, cmax: 0, sp: 0, oc: 0, com: null, tirs: 0, mains: 0, fus: 0, ratees: 0, bout: 0, avale: false, pas: 0, nb: 0, doigt: null, veut: false, msg: null, chasse: 0, chm: 1, rates: 0, feu: 0, troque: false, trocs: 0, vu: {}, pep: false, degel: 0, balai: 0, nova: 0, mn: 0, ch: [0, 0, 0, 0, 0, 0], rot: 0, tour: 0, joie: 0, badge: 0, perte: 0, gain: null, suite: null, range: 0, recul: 0, fuites: [], envol: null, coupable: null, avert: null, tic: 0, flash: 0 };
  const add = n => { if (g.ph === 'fin') return; g.score += n; env.score(g.score); };
  // Une seule annonce à la fois : une fête cède la place, une consigne attend son tour.
  const say = (s, sub = '', size = 30, life = 1.15, col = WH) => { g.msg = { s, sub, size, life, col, t: 0 }; g.suite = null; };
  const info = (...a) => { if (g.msg && g.msg.t < 0.9) g.suite = a; else say(...a); }, actif = () => g.mains * 2 > g.tirs;
  const periode = () => SACS.findIndex(([t]) => g.clock < t), squat = () => g.m.B.some(b => b.k === OCT), mult = () => Math.floor(Math.min(1 + g.combo, MULT)) * (g.feu ? 2 : 1), serie = () => { g.combo = Math.min(g.combo + PAS, MULT - 1); g.badge = 1; g.rates = 0; };   // tout compte double dans la dernière ligne droite
  const une = (k, ...a) => { if (!g.vu[k]) { g.vu[k] = true; info(...a); } };   // chaque nouveauté s'explique une seule fois
  const tirage = () => { const p = periode(); return sacs[p][rang[p]++ % sacs[p].length]; };
  const pioche = () => { if (g.sp < SPECIAL.length && g.clock >= SPECIAL[g.sp][0]) return SPECIAL[g.sp++][1] === 'comete' ? { com: 1, k: 0 } : { k: tirage(), gel: 1 }; return { k: tirage() }; };
  // Tas de départ : une moyenne au milieu, des petites autour. La première planète tombe sur sa jumelle.
  const a0 = r.range(0, TAU), tour = [1, 5, 1, 4, 1, 2, 1, 5]; g.m.B.push(corps(6, CX, CY)); tour.forEach((k, i) => { const a = a0 + i / 8 * TAU, d = RAY[6] + RAY[k] + 6; g.m.B.push(corps(k, CX + Math.cos(a) * d, CY + Math.sin(a) * d)); });
  for (let i = 0; i < 90; i++) etape(g.m, 1 / 120); g.m.ev.length = 0; for (const b of g.m.B) { b.age = 2; b.sq = 0; b.joie = 0; }
  { const u = g.m.B.filter(b => b.k === 1).sort((a, b) => b.y - a.y)[0]; g.vth = g.th = Math.atan2(u.y - CY, u.x - CX); }
  g.file = [{ k: 1 }, { k: 2 }];

  /* ---------- Règles ---------- */
  function lance(auto) {
    const it = g.file.shift(), u = clamp((g.clock - 6) / 55, 0, 1), c = Math.cos(g.th), s = Math.sin(g.th), [x, y] = depart(g.th); g.file.push(pioche()); g.tirs++; if (!auto) g.mains++; g.auto = g.auto0 = lerp(...AUTO, u); g.cd = g.cd0 = lerp(...CD, u); g.recul = 1; g.vth = g.th; env.vib(8);
    if (it.com) { g.com = { x: x + c * 12, y: y + s * 12, vx: -c * 620, vy: -s * 620, t: 0, n: 0, pts: 0 }; snd.noise(0.7, { v: 0.16, f: 2600, to: 300 }); snd.tone(1200, 0.5, { v: 0.09, to: 200 }); fx.shake(3); }
    else { tire(g.m, it, g.th, auto); snd.tone(620 - it.k * 60, 0.16, { type: 'triangle', v: 0.11, to: 240 }); snd.noise(0.12, { v: 0.05, f: 1500, to: 500 }); }
    g.troque = false; const [a, b] = g.file, la = q => q.com || !q.gel && g.m.B.some(o => o.k === q.k && !o.gel);
    if (a.com) { une('com', 'Une comète !', 'Vise plusieurs petites', 28, 1.4); snd.tone(900, 0.2, { v: 0.07, to: 1500 }); } else if (a.gel) { une('gel', 'Planète gelée', 'Fusionne juste à côté', 28, 1.5); snd.tone(1700, 0.2, { v: 0.05, to: 1100 }); }
    else if (g.clock > 6 && !g.trocs && !la(a) && la(b)) une('troc', 'Touche Pépin', 'Il échange ta planète', 28, 1.6);
  }
  function troc() {                        // une fois par tir : la comète ou la planète gênante attend son heure
    if (g.troque) { snd.tone(200, 0.08, { type: 'square', v: 0.04 }); return; } g.file.reverse(); g.troque = true; g.trocs++; g.vu.troc = true; g.joie = 0.5; g.cd = Math.max(g.cd, 0.12); g.cd0 = Math.max(g.cd, 0.2); g.auto = Math.max(g.auto, 1); snd.tap(); snd.tone(420, 0.14, { type: 'triangle', v: 0.09, to: 840 }); env.vib(10); fx.ring(PEPIN[0], PEPIN[1] - 26, WH, 18, 40, 0.3, 5);
  }
  function chasse(b, dx, dy) { const p = POULPE * mult(); add(p); g.chasse++; const d = Math.hypot(dx, dy) || 1; g.fuites.push({ x: b.x, y: b.y, vx: dx / d * 330, vy: dy / d * 330 - 120, t: 0 }); fx.text(b.x, b.y + (b.prise > 0 ? 44 : -20), '+' + nf(p), OR, b.prise > 0 ? 18 : 24, 1); snd.tone(420, 0.35, { type: 'square', v: 0.05, to: 150 }); snd.thud(0.3); g.joie = 1; if (b.prise > 0) { const nb = corps(b.prise + 1, b.x, b.y, { r: RAY[b.prise], age: 1, tch: 0, ch: RANCON, joie: 1, net: true }); g.m.B.push(nb); onde(g.m, b.x, b.y, nb.R, nb, 90); g.m.ev.push({ t: 'fusion', b: nb, k: nb.k, x: b.x, y: b.y, ch: RANCON, net: true, rendu: 1 }); } }   // il rend sa prise, une taille au-dessus
  const eclat = (b, n = 10) => fx.burst(b.x, b.y, [COL[b.k] || RED, light(COL[b.k] || RED, 0.5), WH], n, { sp: 90 + b.R * 3, r: 2.5 + b.R * 0.07, g: 0, life: 0.5 });
  function evenements() {
    for (const e of g.m.ev) {
      if (e.t === 'fusion') {
        if (e.net) { serie(); g.nets++; g.chm = Math.max(g.chm, e.rendu ? 1 : e.ch); } const n = mult(), pts = VAL[e.k] * n * CHAINE[e.net ? Math.min(e.ch, 5) : 1], R = RAY[e.k]; add(pts); g.fus++; g.ch[Math.min(5, e.ch)]++; g.cmax = Math.max(g.cmax, g.combo); g.joie = Math.max(g.joie, 0.5);
        fx.ring(e.x, e.y, WH, R * 0.8, R + 34 + e.k * 4, 0.34, 5 + e.k); eclat(e.b, 7 + e.k * 2); const suite = e.ch > 1 && g.gain;        // une chaîne n'affiche qu'un total, qui grossit
        g.gain = { x: clamp(e.x, 60, 340), y: e.y - R * 0.4, n: pts + (suite ? g.gain.n : 0), ch: e.ch, rendu: e.rendu, t: 0 };
        snd.pop(Math.min(24, g.combo + e.ch * 2)); snd.note(Math.min(16, g.combo + e.ch * 2), { v: 0.11, d: 0.26 }); if (e.k > 4) snd.tone(210 - e.k * 14, 0.24, { v: 0.1 + e.k * 0.016, to: 60 }); env.vib(6 + e.k * 3);
        if (e.k > 5) fx.shake(e.k - 3); if (e.k > 6) fx.freeze(0.02 + (e.k - 6) * 0.015);
        if (e.k === 10) { env.feat?.(); say('UN SOLEIL !', 'Dix sur dix', 38, 2.2, OR); fx.freeze(0.1); fx.shake(16); g.flash = 1; snd.win(); snd.noise(0.9, { v: 0.2, f: 700, to: 90 }); for (let i = 0; i < 4; i++) fx.ring(e.x, e.y, [WH, OR, '#ff9a2e', pal.accent][i], 60, 200 + i * 70, 0.6 + i * 0.15, 16); g.max = 10; }
        else if (e.k > g.max) { g.max = e.k; if (actif()) { snd.good(); if (e.k === 9) { fx.text(clamp(e.x, 110, 290), e.y + 84, 'Colonel !', WH, 28, 1.3); fx.shake(10); g.flash = 0.5; for (let i = 0; i < 3; i++) fx.ring(e.x, e.y, [WH, OR, pal.accent][i], 50, 150 + i * 50, 0.45 + i * 0.12, 12); } } }
      } else if (e.t === 'balai') { add(VAL[e.b.k] * 2); eclat(e.b, 6); }
      else if (e.t === 'envol') { g.envol = { x: e.b.x, y: e.b.y, t: 0 }; snd.tone(300, 0.8, { type: 'triangle', v: 0.12, to: 1500 }); fx.ring(e.b.x, e.b.y, OR, 60, 170, 0.5, 14); }
      else if (e.t === 'glace') { const p = GLACE * mult(); add(p); g.degel++; if (actif()) serie(); fx.text(e.b.x, e.b.y - 10, '+' + nf(p), '#bff0ff', 20, 0.8); fx.burst(e.b.x, e.b.y, ['#e9fbff', '#a8e8ff', WH], 14, { sp: 190, r: 4.5, g: 0 }); snd.tone(1900, 0.13, { v: 0.06, to: 900 }); snd.noise(0.16, { v: 0.07, f: 4200 }); }
      else if (e.t === 'givre') { fx.ring(e.b.x, e.b.y, '#a8e8ff', e.b.r + 16, e.b.r, 0.3, 5); snd.tone(1100, 0.22, { v: 0.05, to: 2100 }); }
      else if (e.t === 'octave') { if (e.parti) chasse(e.b, e.b.x - CX, e.b.y - CY); else { snd.tone(200, 0.2, { type: 'square', v: 0.05, to: 130 }); fx.text(e.b.x + 44, e.b.y - 6, 'Hé !', WH, 20, 0.9); } }
      else if (e.t === 'choc' && e.b.age > 0.12) { if (e.v > 260) snd.thud(Math.min(0.22, e.v / 2600)); }
    }
    g.m.ev.length = 0;
  }
  function comete(dt) {
    const c = g.com; if (!c) return; c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; let n = 0;
    for (const b of g.m.B) {
      if (balaye(b, c.x, c.y)) { b.mort = true; c.n++; n++; g.balai++; const p = 10 * Math.min(c.n, 7) ** 2 * mult(); c.pts += p; add(p); eclat(b, 8); snd.pop(c.n * 2 + 4); }
      else if (!b.mort && Math.hypot(b.x - c.x, b.y - c.y) < b.r + LARGE * 0.6) { if (b.gel) { b.gel = 0; g.m.ev.push({ t: 'glace', b }); } if (b.k === OCT) { b.mort = true; n++; chasse(b, c.vx, c.vy); } }
    }
    if (n) g.m.B = g.m.B.filter(b => !b.mort); if (Math.random() < 0.5) fx.burst(c.x, c.y, ['#bff0ff', WH, pal.accent], 1, { sp: 50, r: 4, g: 0, life: 0.5 });
    if (c.t > 0.75) { if (c.pts) fx.text(clamp(c.x - c.vx * 0.12, 60, 340), clamp(c.y - c.vy * 0.12, 200, 550), '+' + nf(c.pts), OR, 24, 1); g.com = null; }
  }
  function fin(bout, delai) { g.ph = 'fin'; g.bout = bout; g.pt = 0; g.doigt = null; g.avert = null; env.end(delai); }
  function surveille(dt) {                 // ce qui dépasse de l'anneau trop longtemps fait tout s'effondrer
    let pire = null; for (const b of g.m.B) { const h = Math.hypot(b.x - CX, b.y - CY) + b.r; b.out = b.age > 0.7 && b.k !== 10 && h > BORD + MARGE ? b.out + dt : Math.max(0, b.out - dt * 2); if (b.out > (pire?.out || 0)) pire = b; }
    g.danger = pire ? pire.out / TOL : 0; g.coupable = pire;
    if (g.danger > 0.3 && (g.tic -= dt) <= 0) { g.tic = lerp(0.42, 0.16, g.danger); snd.tone(g.danger > 0.7 ? 880 : 660, 0.07, { type: 'square', v: 0.045 }); }
    if (g.danger < 1) return;
    fin(1, 2.1); g.m.fige = true; snd.bad(); fx.shake(12); env.vib([60, 40, 60]); say('Effondrement !', squat() && g.clock > OCTAVES[g.oc - 1] + 8 ? 'Frappe Octave plus vite' : g.m.B.filter(b => b.gel).length > 1 ? 'Libère les planètes gelées plus tôt' : g.ratees > g.tirs * 0.3 ? 'Vise plus souvent une jumelle' : 'Vise là où il reste un creux', 32, 9);
  }
  // Fin du chrono : la supernova compte le tas, de la plus petite à la plus grosse.
  function supernova(dt) {
    if (g.pt < 0.75) return; if ((g.tic -= dt) > 0) return; const l = g.m.B.filter(b => b.k !== OCT).sort((a, b) => a.k - b.k), b = l[0];
    if (b) { b.mort = true; const p = VAL[b.k] * NOVA * g.mn; g.nova += p; add(p); g.nb++; eclat(b, 8 + b.k); fx.ring(b.x, b.y, WH, b.r, b.r + 40, 0.3, 8); fx.text(clamp(b.x, 40, 360), b.y, '+' + nf(p), OR, 15 + b.k * 1.8, 0.8); snd.note(Math.min(19, g.nb), { v: 0.12 }); snd.pop(g.nb); g.m.B = g.m.B.filter(q => !q.mort); g.tic = l.length > 1 ? g.pas : 0.3; return; }
    fin(2, 1.7); if (g.mains < 10) { say('Fini !', 'La prochaine fois, lance toi-même', 32, 9); g.m.B = []; return; }      // ne rien faire n'est pas fêté
    if (g.chm < 3) say(NOM[g.max] + ' !', 'Suis les étincelles pour enchaîner', 34, 9, OR); else say(`Chaîne de ${g.chm} !`, 'Ta plus longue, à battre', 34, 9, OR); g.flash = 1; fx.shake(18); fx.freeze(0.08); snd.win(); snd.noise(1.2, { v: 0.24, f: 900, to: 80 }); snd.tone(110, 0.9, { v: 0.3, to: 40 }); env.vib([40, 30, 90]); fx.burst(CX, CY, [WH, OR, pal.accent, pal.land], 60, { sp: 420, r: 7, g: 0, life: 1 }); for (const o of g.m.B) g.fuites.push({ x: o.x, y: o.y, vx: 90, vy: -420, t: 0 }); g.m.B = [];
  }
  function update(dt) {
    g.clock += dt; g.pt += dt; if (g.msg && ((g.msg.t += dt) > g.msg.life || g.suite && g.msg.t > 0.9)) { const q = g.suite; g.msg = null; if (q) say(...q); } if (g.gain) { const q = g.gain; q.t += dt; if (q.t > 0.45 && q.ch > 3 && !q.dit) { q.dit = true; snd.good(); } if (q.t > 0.9) g.gain = null; }
    g.joie = Math.max(0, g.joie - dt); g.badge = Math.max(0, g.badge - dt * 4); g.perte = Math.max(0, g.perte - dt * 2.5); g.recul = Math.max(0, g.recul - dt * 5); g.flash = Math.max(0, g.flash - dt * 1.6); g.rot += (g.m.w + 0.05) * dt; g.vth += Math.atan2(Math.sin(g.th - g.vth), Math.cos(g.th - g.vth)) * Math.min(1, dt * 26);
    for (const f of g.fuites) { f.t += dt; f.vy += 420 * dt; f.x += f.vx * dt; f.y += f.vy * dt; } if (g.envol && (g.envol.t += dt) > 1.4) g.envol = null;
    if (g.ph === 'fin') { if (g.bout === 1 && g.pt > 0.75) { if (!g.avale) { g.avale = true; snd.tone(300, 0.9, { type: 'sawtooth', v: 0.09, to: 40 }); snd.noise(0.9, { v: 0.16, f: 1200, to: 70 }); } for (const b of g.m.B) { const f = Math.exp(-dt * 7), a = dt * 5, X = (b.x - CX) * f, Y = (b.y - CY) * f; b.x = CX + X * Math.cos(a) - Y * Math.sin(a); b.y = CY + X * Math.sin(a) + Y * Math.cos(a); b.r *= Math.exp(-dt * 4.5); } } return; }
    etape(g.m, dt); evenements(); comete(dt);
    for (const b of g.m.B) { b.sq *= Math.exp(-dt * 11); b.joie = Math.max(0, (b.joie || 0) - dt * 1.3); if (b.essai && b.age > RATE) { b.essai = 0; if (g.m.B.some(o => o.k - b.k === 1 && !o.gel && lies(o, b))) { g.range++; snd.tap(); fx.ring(b.x, b.y, OR, b.r, b.r + 14, 0.3, 4); continue; } if (b.vu) continue; g.ratees++; if (++g.rates && g.combo) { g.combo = g.rates > 1 ? g.combo / 2 : Math.max(0, g.combo - RATEE); g.perte = 1; snd.tone(300, 0.12, { type: 'triangle', v: 0.05, to: 200 }); } } }
    if (g.ph === 'nova') return supernova(dt);
    const w = (TOURNE.findLast(q => g.clock >= q[0])?.[1] || 0) * sens; g.m.w += (w - g.m.w) * dt * 1.5; if (!w) g.m.w = 0; else if (w !== g.tour) { une('tour', 'Tout tourne !', 'Vise un peu en avance', 30); snd.tone(180, 0.7, { type: 'triangle', v: 0.13, to: 520 }); g.tour = w; }
    const av = Math.ceil(g.left); g.left -= dt; const s = Math.max(0, Math.ceil(g.left)); env.side(`${s} s`, g.left < 10); if (!g.feu && g.left < FEU) { g.feu = 1; g.badge = 1; info('L’étoile s’emballe !', 'Tout compte double', 32, 1.5, OR); snd.good(); snd.tone(120, 0.8, { type: 'triangle', v: 0.16, to: 640 }); fx.shake(6); for (let i = 0; i < 2; i++) fx.ring(CX, CY, [OR, '#ff9a2e'][i], 40, 150 + i * 40, 0.5 + i * 0.15, 12); } if (s < av && s < 6 && s > 0) snd.tone(660 + (5 - s) * 60, 0.08, { v: 0.08 });
    if (g.oc < OCTAVES.length) { const q = OCTAVES[g.oc] - g.clock; if (q < 1.5 && !g.avert) { g.avert = { a: angO[g.oc], t: 0 }; snd.tone(160, 0.4, { type: 'square', v: 0.05, to: 110 }); } if (g.avert) g.avert.t += dt; if (q <= 0) { const [x, y] = depart(g.avert.a, RAIL + 6); g.m.B.push(corps(OCT, x, y, { vx: -Math.cos(g.avert.a) * 160, vy: -Math.sin(g.avert.a) * 160 })); g.avert = null; g.oc++; } }
    for (const o of g.m.B) if (o.k === OCT && o.prise > 0) { if ((o.dig += dt) > DIGERE) { o.prise = -1; o.R = 40; o.sq = 1; fx.text(o.x, o.y - 40, 'Burp !', WH, 22, 1.1); snd.tone(120, 0.45, { type: 'sawtooth', v: 0.09, to: 60 }); } } else if (o.k === OCT && !o.prise && o.age > 0.45) { const v = g.m.B.filter(b => b.k < 9 && !b.gel && !b.essai && b.age > 0.6 && lies(o, b, 4)).sort((a, b) => b.k - a.k)[0]; if (v) { o.prise = v.k; o.sq = 1; o.pv = PV; o.dig = 0; v.mort = true; eclat(v, 6); fx.text(o.x, o.y - 40, 'À moi !', WH, 20, 1); snd.tone(500, 0.3, { type: 'square', v: 0.06, to: 140 }); une('oct', 'Octave vole une planète !', 'Frappe-le, il la rend', 28, 1.8); } }   // il chipe la plus grosse qu'il touche, et la digère si on traîne
    if (g.m.B.some(b => b.mort)) g.m.B = g.m.B.filter(b => !b.mort);
    surveille(dt); if (g.ph === 'fin') return;
    if (g.left <= 0) { g.ph = 'nova'; g.pt = 0; g.tic = 0; g.mn = 1 + Math.floor(g.cmax); g.m.fige = true; g.m.w = 0; g.com = null; g.doigt = null; g.danger = 0; g.coupable = null; g.pas = Math.min(0.13, 2 / Math.max(1, g.m.B.length)); say('Supernova !', `Ta meilleure série : ×${g.mn}`, 36, 9, OR); snd.tone(90, 0.8, { v: 0.3, to: 400 }); for (const b of g.m.B) { b.joie = 3; b.gel = 0; b.out = 0; b.essai = 0; } return; }
    if (g.cd > 0) { if ((g.cd -= dt) <= 0 && g.veut) { g.veut = false; lance(); } } else if ((g.auto -= dt) <= 0) lance(true);
  }
  const vise = (x, y) => { const dx = x - CX, dy = y - CY; if (dx * dx + dy * dy > 400) g.th = Math.atan2(dy, dx); };

  const surPepin = (x, y, e = 0) => Math.abs(x - PEPIN[0]) < 46 + e && Math.abs(y - PEPIN[1]) < 58 + e;

  /* ---------- Rendu ---------- */
  let fond = null, cle = 0;
  function decor(c) {                      // fixe : dessiné une fois par taille d'écran
    const { x0, y0, x1, y1 } = view, A = mix(pal.bg, '#6a35b8', 0.28), B = mix(pal.bg, '#6a35b8', 0.52), N = dark(pal.bg, 0.35);
    c.fillStyle = pal.bg; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (const [x, y, q, k] of [[30, 60, 120, A], [130, 20, 90, A], [390, 610, 150, A], [290, 700, 120, A], [-10, 40, 70, B], [420, 640, 84, B]]) dot(c, x, y, q, k);
    for (let i = 0; i < 46; i++) { const x = x0 + (i * i * 37.7 + i * 91) % (x1 - x0), y = y0 + (i * i * 53.3 + i * 23) % (y1 - y0), q = 0.9 + i % 4 * 0.5; dot(c, x, y, q, i % 5 ? '#b79bf0' : OR); }
    c.save(); c.translate(372, 246); c.rotate(-0.4); c.strokeStyle = '#7c4bd0'; c.lineWidth = 5; c.beginPath(); c.ellipse(0, 0, 30, 8, 0, Math.PI, TAU); c.stroke(); dot(c, 0, 0, 18, '#5b2fa3'); dot(c, -3, -3, 15.5, '#8d5be0'); c.beginPath(); c.ellipse(0, 0, 30, 8, 0, 0, Math.PI); c.stroke(); c.restore();
    dot(c, 24, 548, 15, '#1f6f94'); dot(c, 21.5, 545, 12.5, '#3aa6cf'); dot(c, 17, 541, 3, '#9be8ff');
    dot(c, 200, 1395, 700, N); dot(c, 200, 1403, 700, '#3d1d78'); for (const [x, y, q] of [[60, 742, 20], [330, 752, 26], [180, 770, 16], [250, 724, 9], [120, 722, 7]]) { oval(c, x, y, q, q * 0.4, '#2d1360'); oval(c, x + 1, y + 2, q * 0.84, q * 0.3, '#4a2690'); }
  }
  function arene(c, t) {
    const chaud = clamp((FEU + 1 - g.left) / 3, 0, 1), nova = g.ph === 'nova' ? clamp(g.pt / 0.75, 0, 1) : 0, d = g.danger;
    dot(c, CX + 5, CY + 8, BORD + 12, 'rgba(12,4,32,.5)'); dot(c, CX, CY, BORD + 4, '#1d0d3c');
    c.save(); c.beginPath(); c.arc(CX, CY, BORD, 0, TAU); c.clip(); 
    c.fillStyle = mix('#2b1458', '#5a1d5e', chaud); c.beginPath(); for (let i = 0; i < 10; i++) { const a = g.rot + i / 10 * TAU; c.moveTo(CX, CY); c.arc(CX, CY, BORD + 4, a, a + TAU / 20); } c.fill();
    const s = 1 + Math.sin(t * 3) * 0.03 + nova * 0.5; dot(c, CX, CY, 78 * s, mix('#3d1c70', '#8a2f62', chaud)); dot(c, CX, CY, 56 * s, mix('#63308f', '#d9583c', chaud)); rayons(c, CX, CY, 26 * s, 46 * s, 12, '#ffb31f', -t * 0.5, 0.42); dot(c, CX, CY, 28 * s, OR); for (const q of [-1, 1]) arc(c, INK, 2.6, CX + q * 10 * s, CY - 3, 4 * s, 0.2, Math.PI - 0.2); oval(c, CX, CY + 9 * s, 2.6 * s, (2 + Math.sin(t * 1.5)) * s, INK); c.restore();
    if (Math.abs(g.m.w) > 0.05) for (let i = 0; i < 3; i++) { const q = Math.sign(g.m.w), a = g.rot * 1.4 + i / 3 * TAU, R = BORD - 11; arc(c, '#6d44b4', 5, CX, CY, R, a - 0.22, a + 0.22); const e = a + q * 0.3, x = CX + Math.cos(e) * R, y = CY + Math.sin(e) * R; poly(c, '#6d44b4', x - Math.sin(e) * q * 9, y + Math.cos(e) * q * 9, x + Math.cos(e) * 9, y + Math.sin(e) * 9, x - Math.cos(e) * 9, y - Math.sin(e) * 9); }
    // L'anneau : un boudin rayé. Il rougit et tremble là où ça déborde.
    arc(c, dark(pal.land, 0.45), 9, CX, CY + 2.5, BORD + 4, 0, TAU); arc(c, pal.land, 7, CX, CY, BORD + 4, 0, TAU); c.lineCap = 'butt'; c.strokeStyle = '#d6f6ff'; c.lineWidth = 2; c.beginPath(); c.arc(CX, CY, BORD + 5.5, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
    c.strokeStyle = '#3f9ec4'; c.lineWidth = 7; c.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + g.rot; c.moveTo(CX + Math.cos(a) * (BORD + 4), CY + Math.sin(a) * (BORD + 4)); c.arc(CX, CY, BORD + 4, a, a + 0.05); } c.stroke();
    if (d > 0.08 && g.coupable && !g.avale) { const o = g.coupable, a = Math.atan2(o.y - CY, o.x - CX), q = 0.35 + d * 0.7; arc(c, WH, 14, CX, CY, BORD + 4, a - q, a + q); arc(c, Math.sin(t * (12 + d * 14)) > 0 ? RED : '#ff8a5c', 9, CX, CY, BORD + 4, a - q, a + q); }
    c.fillStyle = '#6a45a8'; c.beginPath(); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; c.moveTo(CX + Math.cos(a) * RAIL + 1.5, CY + Math.sin(a) * RAIL); c.arc(CX + Math.cos(a) * RAIL, CY + Math.sin(a) * RAIL, 1.5, 0, TAU); } c.fill();
  }
  function rond(c, k, x, y, R, sx, sy, a, hum, lx, ly, t, gel) {
    const s = corpsDe(k), z = Math.ceil(RAY[k] * 2.6) * R / RAY[k]; c.save(); c.translate(x, y); c.rotate(a); c.scale(sx, sy); c.drawImage(s, -z / 2, -z / 2, z, z); visage(c, k, R, hum, lx, ly, t); c.restore(); if (gel) glacon(c, x, y, R, t);
  }
  function pieuvre(c, b, t) {
    const k = b.r / 47, ag = b.pv < PV; c.save(); c.translate(b.x + (ag ? Math.sin(t * 40) * 0.8 : 0), b.y + 3); c.scale(k * (1 + b.sq * 0.14), k * (1 - b.sq * 0.14)); octave(c, { mood: ag ? 'effort' : 'grogne', t, look: Math.cos(g.th), arms: i => { const s = i < 3 ? -1 : 1, q = i % 3; return [s * (14 + q * 14), 40 - q * 8 + Math.sin(t * 3 + i) * 2]; } }); c.restore();
    if (!b.k) return; if (b.prise > 0) rond(c, b.prise, b.x, b.y - b.r - 9 + Math.sin(t * 5) * 1.5, 15 - b.dig / DIGERE * 7, 1, 1, Math.sin(t * 11) * 0.16, 'peur', 0, 0, t);      // sa prise, brandie au-dessus de la tête
    c.fillStyle = INK; c.beginPath(); c.roundRect(b.x - 18, b.y + b.r - 5, 36, 13, 6.5); c.fill(); for (let i = 0; i < PV; i++) dot(c, b.x + (i - (PV - 1) / 2) * 11, b.y + b.r + 1.5, 3.6, i < b.pv ? RED : '#5a3a8c');
  }
  function tas(c, t) {
    const lx = Math.cos(g.vth), ly = Math.sin(g.vth), cur = g.ph === 'jeu' && !g.file[0].gel ? g.file[0].k : -1;
    c.fillStyle = 'rgba(10,3,28,.45)'; c.beginPath(); for (const b of g.m.B) { c.moveTo(b.x + b.r + 3, b.y + 5); c.arc(b.x + 3, b.y + 5, b.r, 0, TAU); } c.fill();
    for (const b of g.m.B) {
      if (b.k === OCT) { pieuvre(c, b, t); continue; }
      const dep = b.out > 0.25 || g.ph === 'fin', vol = b.age < 0.24, hum = dep ? 'peur' : b.gel ? 'froid' : b.joie > 0.25 ? 'joie' : vol ? 'vol' : 'ok', pop = b.joie > 0.75 ? 1 + Math.sin((1 - b.joie) * 4 * Math.PI) * 0.09 : 1;
      const hop = b.k === cur && !dep ? 1 + Math.max(0, Math.sin(t * 6)) * 0.05 : 1, x = b.x + (dep || b.gel > GIVRE - 0.4 ? Math.sin(t * 50) * 1.2 : 0), q = b.sq * 0.18, a = Math.atan2(b.y - CY, b.x - CX);
      c.save(); c.translate(x, b.y); c.rotate(a); c.scale((1 - q) * pop * hop, (1 + q) * pop * hop); c.rotate(-a); rond(c, b.k, 0, 0, b.r, 1, 1, clamp((b.vx || 0) * 0.0012, -0.35, 0.35) + Math.sin(t * 1.4 + b.k * 1.7) * 0.05, hum, dep ? 0 : lx, dep ? 0 : ly, t + b.k, b.gel); c.restore();
      if (b === g.coupable && g.danger > 0.08 && g.ph === 'jeu') arc(c, WH, 4, b.x, b.y, b.r + 4, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - g.danger));
    }
    const f = g.ph === 'fin' && !g.avale && g.coupable; if (f) { const q = 5 + ease(clamp(g.pt / 0.3, 0, 1)) * 9; arc(c, INK, 10, f.x, f.y, f.r + q, 0, TAU); arc(c, WH, 6, f.x, f.y, f.r + q, 0, TAU); }   // la fautive
  }
  // Étincelles : deux tailles qui se suivent et se touchent. Un anneau doré entoure celles que le tir visé ferait partir.
  function etincelles(c, t) {
    const B = g.m.B, it = g.file[0], R = it.com ? 0 : RAY[it.k], star = (x, y, q, col) => poly(c, col, x, y - q, x + q * 0.3, y - q * 0.3, x + q, y, x + q * 0.3, y + q * 0.3, x, y + q, x - q * 0.3, y + q * 0.3, x - q, y, x - q * 0.3, y - q * 0.3);
    let l = null; if (R && !it.gel && g.cd < 0.35) { const [d, q] = impact(R); if (q && q.k === it.k && !q.gel) { l = meche(B, [{ k: it.k, x: CX + Math.cos(g.vth) * d, y: CY + Math.sin(g.vth) * d, r: R }, q]); l.length = Math.min(l.length, g.m.w ? 3 : 4); if (l.length < 3) l = null; else if (g.clock > 2.5) une('meche', 'Suis les étincelles', 'Les cerclées s’enchaînent', 28, 1.6); } }
    if (l) for (const b of l) { arc(c, INK, 7, b.x, b.y, b.r + 3, 0, TAU); arc(c, OR, 3.6 + Math.sin(t * 14) * 0.8, b.x, b.y, b.r + 3, 0, TAU); }
    for (const a of B) if (!a.gel) for (const b of B) if (b.k === a.k + 1 && b.k < 10 && !b.gel && lies(a, b)) { const u = a.r / (a.r + b.r), x = lerp(a.x, b.x, u), y = lerp(a.y, b.y, u), q = 7.5 + Math.sin(t * 6 + a.k) * 1.2; star(x, y, q + 3, INK); star(x, y, q, OR); }
  }
  // Où tombe la prochaine : premier contact en ligne droite.
  function impact(R) { const c = Math.cos(g.vth), s = Math.sin(g.vth); let d = 0, q = null; for (const b of g.m.B) { const x = b.x - CX, y = b.y - CY, u = x * c + y * s, v = y * c - x * s, S = b.r + R; if (Math.abs(v) < S && b.age > 0.3) { const h = u + Math.sqrt(S * S - v * v); if (h > d && h < RAIL) { d = h; q = b; } } } return [d, q]; }
  function lanceur(c, t) {
    const it = g.file[0], C0 = Math.cos(g.vth), S0 = Math.sin(g.vth), R = it.com ? 15 : RAY[it.k], u = 1 - clamp(g.cd / g.cd0, 0, 1), e = u < 1 ? back(clamp((u - 0.35) / 0.65, 0, 1)) : 1, D = RAIL + g.recul * 7, x = CX + C0 * D, y = CY + S0 * D;
    const [d] = it.com ? [-RAIL] : impact(R); c.globalAlpha = g.doigt ? 1 : 0.5; for (let q = D - R - 8, i = 0; q > d + 4; q -= 12, i++) { const p = q + 12 - (t * 40) % 12; if (p > D - R - 4) continue; dot(c, CX + C0 * p, CY + S0 * p, it.com ? 3.4 : 2.6, it.com ? '#bff0ff' : WH); }
    if (!it.com) { c.setLineDash([5, 5]); c.lineDashOffset = -t * 14; c.strokeStyle = WH; c.lineWidth = 2.2; c.beginPath(); c.arc(CX + C0 * d, CY + S0 * d, R, 0, TAU); c.stroke(); c.setLineDash([]); } c.globalAlpha = 1;
    // Berceau : une pince ouverte vers le centre, avec le temps qui reste avant le départ forcé.
    const f = clamp(g.auto / g.auto0, 0, 1), P = R + 6; arc(c, INK, 9, x, y, P, g.vth - 1.15, g.vth + 1.15); arc(c, '#8d6bd0', 5, x, y, P, g.vth - 1.15, g.vth + 1.15); arc(c, f < 0.3 ? RED : pal.accent, 5, x, y, P, g.vth - 1.15 * f, g.vth + 1.15 * f);
    if (e > 0.02) { if (it.com) tete(c, x, y, g.vth, 15 * e, t); else rond(c, it.k, x, y, R * e, 1, 1, Math.sin(t * 5) * 0.06, it.gel ? 'froid' : 'ok', -C0, -S0, t, it.gel); }
  }
  function tete(c, x, y, a, R, t) {        // la comète regarde vers le centre, sa queue pointe dehors
    c.save(); c.translate(x, y); c.rotate(a); for (const [w, l, k] of [[1, 4.2, '#5a7fe0'], [0.72, 3.3, '#7ee0ff'], [0.4, 2.3, WH]]) { const v = Math.sin(t * 30 + l) * 0.2; poly(c, k, 0, -R * w, R * (l + v) * (g.com ? 1 : 0.42), 0, 0, R * w); } dot(c, 0, 0, R, '#4f8fd9'); dot(c, -R * 0.08, -R * 0.08, R * 0.9, '#bff0ff'); c.rotate(-a); for (const s of [-1, 1]) { dot(c, s * R * 0.36, -R * 0.12, R * 0.26, WH); dot(c, s * R * 0.36 - Math.cos(a) * R * 0.1, -R * 0.12 - Math.sin(a) * R * 0.1, R * 0.15, INK); trait(c, INK, R * 0.13, s * R * 0.12, -R * 0.4, s * R * 0.6, -R * 0.58); } c.fillStyle = INK; c.beginPath(); c.arc(0, R * 0.28, R * 0.34, 0, Math.PI); c.fill(); c.restore();
  }
  function bords(c, t) {
    // Pépin porte la suivante.
    const n = g.file[1], x = 50, y = 188 + Math.sin(t * 1.6) * 3, hop = g.joie > 0 ? Math.abs(Math.sin(t * 13)) * 7 : 0; oval(c, x, y + 25, 32, 11, '#3b1c74'); oval(c, x, y + 21, 32, 11, '#8d5be0'); oval(c, x - 12, y + 20, 7, 2.4, '#6d3fc0'); oval(c, x + 13, y + 23, 5, 1.8, '#6d3fc0');
    c.save(); c.translate(x, y - hop); c.scale(0.86, 0.86); pepin(c, { mood: g.ph === 'fin' && g.bout === 1 ? 'ko' : g.danger > 0.3 ? 'peur' : g.joie > 0 ? 'joie' : 'ok', flap: 1, t }); c.restore();
    if (g.ph === 'jeu' && n) { const by = y - 50 - hop, R = n.com ? 14 : Math.min(24, RAY[n.k]); if (n.com) tete(c, x, by, 0.5, 13, t); else rond(c, n.k, x, by, R, 1, 1, 0, n.gel ? 'froid' : 'ok', 0.7, 0.7, t, n.gel); }
    if (g.ph === 'jeu') { const u = g.troque ? 0.4 : 1, X = 84, Y = 212, q = !g.trocs && g.vu.troc ? 1 + Math.sin(t * 9) * 0.14 : 1; c.save(); c.globalAlpha = u; c.translate(X, Y); c.scale(q, q); dot(c, 0, 1.5, 13, INK); dot(c, 0, 0, 12, pal.accent); for (const s of [-1, 1]) { trait(c, INK, 2.8, -6 * s, -3.4 * s, 6 * s, -3.4 * s); trait(c, INK, 2.8, 2.6 * s, -6.8 * s, 6 * s, -3.4 * s); } c.restore(); }   // l'échange
    // Multiplicateur : grandit avec la série, tremble quand un tir est raté.
    const m = g.mn || mult(), bx = 346 + (g.perte ? Math.sin(g.perte * 40) * 4 * g.perte : 0), by = 160, R = 22 + m * 0.75 + g.badge * 5; if (m > 1 || g.perte) { rayons(c, bx, by + 3, R * 0.8, R * 1.28, 12, dark(pal.accent, 0.5), t * 0.6, 0.5); const col = g.perte > 0 ? '#8a7fb0' : g.feu ? '#ff5a2e' : m >= 7 ? '#ff9a2e' : m >= 4 ? '#ff5fae' : '#a05cff'; rayons(c, bx, by, R * 0.8, R * 1.25, 12, col, t * 0.6, 0.5); dot(c, bx, by, R * 0.94, col); label(c, '×' + m, bx, by + 1, 17 + m * 0.5 + g.badge * 4, WH); }
  }
  function echelle(c, t) {                 // l'ordre des tailles : en couleur ce qui est déjà apparu
    const y = 646, w = 372; c.fillStyle = '#160830'; c.beginPath(); c.roundRect(200 - w / 2, y - 24, w, 52, 26); c.fill(); c.fillStyle = '#4a2690'; c.beginPath(); c.roundRect(200 - w / 2, y - 26, w, 50, 25); c.fill(); c.fillStyle = '#351a6a'; c.beginPath(); c.roundRect(204 - w / 2, y - 22, w - 8, 42, 21); c.fill();
    let x = 26; for (let k = 1; k < 11; k++) { const R = 8.2 + k * 0.86, vu = k <= g.max, h = k === g.file[0]?.k && g.ph === 'jeu' ? Math.max(0, Math.sin(t * 6)) * 4 : 0; x += R; if (vu) rond(c, k, x, y - 1 - h, R, 1, 1, 0, k === g.max && g.joie ? 'joie' : 'ok', 0, -0.4, t + k, 0); else { const z = R * 2.6; c.drawImage(ombreDe(k), x - z / 2, y - 1 - z / 2, z, z); } x += R + 8.6; }
  }
  function draw(c, t) {
    const { x0, y0, x1, y1 } = view, k = view.sc * view.dpr; if (cle !== k + y0) { cle = k + y0; fond = document.createElement('canvas'); fond.width = Math.ceil((x1 - x0) * k); fond.height = Math.ceil((y1 - y0) * k); const f = fond.getContext('2d'); f.scale(k, k); f.translate(-x0, -y0); decor(f); }
    c.drawImage(fond, x0, y0, x1 - x0, y1 - y0);
    for (let i = 0; i < 7; i++) { const s = 2 + Math.sin(t * 2 + i * 1.9) * 1.6, x = 20 + i * 151 % 370, y = y0 + 30 + i * 97 % 190; poly(c, '#d9c8ff', x, y - s * 2, x + s * 0.5, y - s * 0.5, x + s * 2, y, x + s * 0.5, y + s * 0.5, x, y + s * 2, x - s * 0.5, y + s * 0.5, x - s * 2, y, x - s * 0.5, y - s * 0.5); }
    for (const f of g.fuites) if (f.t < 1.2) { c.save(); c.translate(f.x, f.y); c.rotate(f.t * 7); const z = 0.62 - f.t * 0.3; c.scale(z, z); octave(c, { mood: 'effort', t }); c.restore(); }   // Octave s'éloigne, derrière l'arène
    bords(c, t); echelle(c, t); arene(c, t); if (g.ph === 'fin' && g.bout === 1 && g.pt > 0.7) { const q = ease(clamp((g.pt - 0.7) / 0.4, 0, 1)); dot(c, CX, CY, 62 * q, pal.accent); dot(c, CX, CY, 54 * q, '#0a0318'); }
    if (g.ph === 'jeu') lanceur(c, t); tas(c, t); if (g.ph === 'jeu') etincelles(c, t);
    if (g.avert) { const [x, y] = depart(g.avert.a, RAIL + 6), q = clamp(g.avert.t / 0.4, 0, 1); pieuvre(c, { k: 0, x: x + Math.sin(t * 30) * 1.5, y, r: ROCT * back(q), pv: 2, sq: 0 }, t); }
    if (g.com) tete(c, g.com.x, g.com.y, Math.atan2(-g.com.vy, -g.com.vx), 19, t);
    if (g.envol) { const u = g.envol.t / 1.4, q = u * u, X = g.envol.x, Y = g.envol.y - q * 560; rayons(c, X, Y, 60, 120 + u * 90, 12, 'rgba(255,226,122,.5)', t, 0.3); rond(c, 10, X, Y, 67 * (1 + q * 0.7), 1, 1, Math.sin(t * 9) * 0.1, 'joie', 0, 0, t, 0); }
    if (g.ph === 'fin' && g.bout === 2 && g.mains >= 10) { const e = back(clamp((g.pt - 0.1) / 0.35, 0, 1)), k = g.max; for (let i = 0; i < 3; i++) { const q = clamp(g.pt * 2.4 - i * 0.22, 0, 1); if (q > 0 && q < 1) { c.globalAlpha = 1 - q; dot(c, CX, CY, q * 520, [WH, OR, pal.accent][i]); c.globalAlpha = 1; } } rayons(c, CX, VEDETTE, 60 * e, 200 * e, 14, 'rgba(255,226,122,.35)', t * 0.7, 0.4); rond(c, k, CX, VEDETTE, 66 * e, 1, 1, Math.sin(t * 5) * 0.1, 'joie', 0, 0, t, 0); }
    if (g.gain) { const q = g.gain, u = q.t / 0.9, z = q.t < 0.15 ? 0.6 + 0.4 * back(q.t / 0.15) : 1; c.globalAlpha = clamp((1 - u) / 0.3, 0, 1); label(c, '+' + nf(q.n), q.x, q.y - 26 * ease(u), clamp(12 + Math.log2(q.n) * 1.5, 15, 34) * z, q.ch > 2 ? '#ffb04d' : q.ch > 1 ? OR : WH); if (q.ch > 2 && !q.rendu) label(c, `Chaîne de ${q.ch}`, q.x, q.y - 26 * ease(u) + 25, 15 * z, WH); c.globalAlpha = 1; }
    if (g.flash > 0) { c.globalAlpha = g.flash * 0.4; c.fillStyle = WH; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.globalAlpha = 1; }
    if (g.msg) { const m = g.msg, n = m.t, s = n < 0.18 ? back(n / 0.18) : clamp((m.life - n) / 0.14, 0, 1), y = 90 + view.y0 * 0.45, q = Math.min(m.size, 440 / m.s.length); if (s > 0.1) label(c, m.s, 200, y, q * s, m.col); if (m.sub && s > 0.1) label(c, m.sub, 200, y + q * 0.5 + 14, Math.min(16, 400 / m.sub.length) * Math.max(0, s), WH); }
  }
  return {
    g, update, draw, hint: depart(g.th, RAIL + 14),
    down(x, y) { if (g.ph !== 'jeu') return; g.pep = surPepin(x, y); if (g.pep) return; g.doigt = [x, y]; vise(x, y); },
    move(x, y) { if (g.pep && !surPepin(x, y, 14)) { g.pep = false; g.doigt = [x, y]; } if (g.doigt) vise(x, y); },   // parti de Pépin, le doigt qui s'éloigne vise
    up(x, y) { if (g.pep) { g.pep = false; if (g.ph === 'jeu') troc(); return; } if (!g.doigt) return; vise(x, y); g.doigt = null; if (g.ph !== 'jeu') return; if (g.cd <= 0) lance(); else if (g.cd < 0.35) g.veut = true; }, cancel() { g.doigt = null; g.pep = false; }, key(k) { if (k !== 'e' && k !== 'Enter') return false; if (g.ph === 'jeu') troc(); return true; },
  };
}
