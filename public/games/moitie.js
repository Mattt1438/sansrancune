// Pile la moitié : deux Pépins, un gâteau, un seul trait pour le couper en parts égales. Tout se joue au coup d'œil.
// Chaque point d'écart nourrit la rancune. Pleine, c'est la bagarre de tartes. Au bout des seize desserts, on se quitte « sans rancune ».
// Trois couches : la géométrie (polygones coupés par une droite, aires exactes), les desserts, puis la partie et son dessin.
import { W, TAU, clamp, lerp, ease, back, nf, light, dark, mix, label, rng, shadow, FONT } from '../core.js';
import { pepin, octave } from '../perso.js';

export const CX = 200, CY = 280, RP = 142;               // le présentoir où le dessert attend
const PAN = [96, 304], BRAS = 104, AXE = 512, SOL = 648;                  // balance : plateaux, bras, pivot ; comptoir
// Réglages mesurés au robot (test/bots/moitie-robots.mjs) : tout bouge ensemble, remesurer avant de toucher.
export const P = { n: 16, l0: 5, l1: 3.1, arr: 0.3, chute: 0.46, reveal: 1.2, base: 100, monte: 0.05, large: 17, bon: 3, super: 1.2, pile: 0.5, serie: 8, pas: 0.25, tol0: 4.5, tol1: 1.4, k0: 1.9, k1: 4, max: 34, rend: 9, min: 26, amp: 0.24, w: 1.5, fin: 1000 };

/* ---------- Géométrie : un dessert est une liste d'anneaux de points, `s` vaut -1 pour un trou ---------- */
const B = { a: 0, x: 0, y: 0, x0: 0, x1: 0, y0: 0, y1: 0 };
// Aire, centre et boîte de ce qui se trouve du côté n·p > c
export function cote(anneaux, nx, ny, c) {
  let A = 0, X = 0, Y = 0; B.x0 = B.y0 = 1e9; B.x1 = B.y1 = -1e9;
  for (const { p, s } of anneaux) {
    let a = 0, mx = 0, my = 0, on = false, fx = 0, fy = 0, lx = 0, ly = 0;
    const joint = (x, y) => { const k = lx * y - x * ly; a += k; mx += (lx + x) * k; my += (ly + y) * k; };
    const pose = (x, y) => { if (on) joint(x, y); else { on = true; fx = x; fy = y; } lx = x; ly = y; if (s > 0) { B.x0 = Math.min(B.x0, x); B.x1 = Math.max(B.x1, x); B.y0 = Math.min(B.y0, y); B.y1 = Math.max(B.y1, y); } };
    let [qx, qy] = p.at(-1), dq = qx * nx + qy * ny - c;
    for (const [x, y] of p) { const d = x * nx + y * ny - c; if (d > 0 !== dq > 0) { const u = dq / (dq - d); pose(qx + (x - qx) * u, qy + (y - qy) * u); } if (d > 0) pose(x, y); qx = x; qy = y; dq = d; }
    if (!on) continue; joint(fx, fy); const g = s * Math.sign(a); A += g * a / 2; X += g * mx / 6; Y += g * my / 6;
  }
  B.a = A; B.x = A ? X / A : 0; B.y = A ? Y / A : 0; return B;
}
// Où est le dessert à l'instant t : posé, ou pendu à une ficelle qui se balance
export function pose(o, t) { if (!o.mob) return { x: o.x, y: o.y, a: 0 }; const f = P.amp * Math.sin(t * P.w + o.ph), l = o.y - 40; return { x: o.x + Math.sin(f) * l, y: 40 + Math.cos(f) * l, a: -f }; }
const local = (o, t, [nx, ny, c]) => { const q = pose(o, t), k = Math.cos(q.a), s = Math.sin(q.a); return [nx * k + ny * s, ny * k - nx * s, c - nx * q.x - ny * q.y]; };
export const part = (o, t, d) => cote(o.anneaux, ...local(o, t, d)).a / o.aire;
export const ecart = (o, s) => 100 * Math.abs(o.tiers ? Math.min(s, 1 - s) - 1 / 3 : s - 0.5);
// La droite d'un geste, prolongée des deux côtés. Avec un clou, elle part toujours du clou et passe sous le doigt.
export function droite(o, t, [x0, y0, x1, y1]) {
  if (o.clou) { const q = pose(o, t), k = Math.cos(q.a), s = Math.sin(q.a); x0 = q.x + o.clou[0] * k - o.clou[1] * s; y0 = q.y + o.clou[0] * s + o.clou[1] * k; }
  const l = Math.hypot(x1 - x0, y1 - y0); if (l < 1) return null; const nx = -(y1 - y0) / l, ny = (x1 - x0) / l; return [nx, ny, nx * x0 + ny * y0];
}
// La coupe parallèle qui tombait juste, la plus proche du trait
export function ideale(o, t, d) {
  const L = local(o, t, d); let m = null;
  for (const but of o.tiers ? [1 / 3, 2 / 3] : [0.5]) { let a = -170, b = 170; for (let i = 0; i < 26; i++) { const c = (a + b) / 2; if (cote(o.anneaux, L[0], L[1], c).a / o.aire > but) a = c; else b = c; } if (m == null || Math.abs(a - L[2]) < Math.abs(m - L[2])) m = a; }
  return [d[0], d[1], d[2] + m - L[2]];
}

/* ---------- Tracer une silhouette ---------- */
const lisse = (p, n = 7) => p.flatMap((b, i) => { const l = p.length, a = p[(i + l - 1) % l], c = p[(i + 1) % l], d = p[(i + 2) % l]; return [...Array(n).keys()].map(j => { const u = j / n, v = u * u, w = v * u; return [0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * v + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * w)); }); });
const coins = (p, r = 8) => p.flatMap((b, i) => { const l = p.length, v = q => { const d = Math.hypot(q[0] - b[0], q[1] - b[1]), k = Math.min(r, d / 2) / d; return [b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k]; }, a = v(p[(i + l - 1) % l]), c = v(p[(i + 1) % l]); return [0, 0.25, 0.5, 0.75, 1].map(u => [0, 1].map(k => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * b[k] + u * u * c[k])); });
const polaire = (f, n = 72) => [...Array(n).keys()].map(i => { const a = i / n * TAU, r = f(a); return [Math.cos(a) * r, Math.sin(a) * r]; });
const rond = (x, y, r, n = 48) => polaire(() => r, n).map(([a, b]) => [a + x, b + y]);
const arc = (x, y, r, a, b, n = 40) => [...Array(n + 1).keys()].map(i => { const u = lerp(a, b, i / n); return [x + Math.cos(u) * r, y + Math.sin(u) * r]; });
const dedans = (p, x, y) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
// Un coup de dents : retire un disque à cheval sur le bord. Si le bord y passe plus d'une fois, on ne touche à rien.
function mord(p, x, y, r) {
  const q = p.flatMap((a, i) => { const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); return [...Array(n).keys()].map(j => [lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]); });
  const on = q.map(a => Math.hypot(a[0] - x, a[1] - y) < r), n = q.length, e = []; on.forEach((v, i) => { if (v !== on[(i + 1) % n]) e.push(i); }); if (e.length !== 2) return p;
  const d = on[e[0]] ? e[1] : e[0], f = on[e[0]] ? e[0] : e[1], A = q[d], C = q[(f + 1) % n], a = Math.atan2(A[1] - y, A[0] - x); let b = Math.atan2(C[1] - y, C[0] - x); while (b < a) b += TAU;
  const m = (a + b) / 2, bon = dedans(p, x + Math.cos(m) * r, y + Math.sin(m) * r) ? arc(x, y, r, a, b, 10) : arc(x, y, r, a, b - TAU, 10), l = []; for (let i = (f + 1) % n; ; i = (i + 1) % n) { l.push(q[i]); if (i === d) break; } return [...l, ...bon];
}
function croque(p, h, taille = 1) {                      // une bouchée : trois dents côte à côte sur le bord
  const a = p[h.int(0, p.length - 1)], l = Math.hypot(...a) || 1, ux = a[0] / l, uy = a[1] / l, r = 17 * taille;
  for (const k of [0, -1, 1]) p = mord(p, a[0] - uy * k * r * 1.15 - ux * (k ? 2 : 9), a[1] + ux * k * r * 1.15 - uy * (k ? 2 : 9), r); return p;
}

/* ---------- Les desserts : p(hasard) la silhouette, t les trous, d(ctx) le glaçage. Environ 100 de rayon, tournés et retournés au hasard ---------- */
const pt = (c, x, y, r, col, ry = r, a = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, ry, a, 0, TAU); c.fill(); };
const forme = (c, p, col) => { c.fillStyle = col; c.beginPath(); p.forEach(q => c.lineTo(q[0], q[1])); c.closePath(); c.fill(); };
const tr = (c, w, col, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(q => q.length > 2 ? c.quadraticCurveTo(...q) : c.lineTo(...q)); c.stroke(); };
const N = '#1b1035', yeux = (c, x, y, k = 1, e = 26) => { for (const s of [-1, 1]) { pt(c, x + s * e / 2, y, 5 * k, N, 7 * k); pt(c, x + s * e / 2 - 1.5 * k, y - 2.5 * k, 1.8 * k, '#ffffff'); } tr(c, 3.4 * k, N, [x - 6 * k, y + 11 * k], [x, y + 17 * k, x + 6 * k, y + 11 * k]); };
const miettes = (c, l, col, r = 3) => { c.strokeStyle = col; c.lineWidth = r * 2; c.lineCap = 'round'; for (const [x, y, a] of l) { c.beginPath(); c.moveTo(x - Math.cos(a) * 5, y - Math.sin(a) * 5); c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.stroke(); } };
const SEMIS = [...Array(26).keys()].map(i => { const a = i * 2.4, r = 100 * Math.sqrt((i + 0.6) / 26); return [Math.cos(a) * r, Math.sin(a) * r, i * 1.9]; });
export const FORMES = {
  oeuf: { col: '#fffaf0', facile: 1, p: h => { const a = h() * 6, b = h() * 6; return polaire(u => 88 + 13 * Math.sin(2 * u + a) + 8 * Math.sin(3 * u + b)); }, d: c => { pt(c, 33, -22, 34, '#f0a21f'); pt(c, 31, -25, 32, '#ffc52e'); pt(c, 21, -36, 9, '#fff0b8', 5, -0.6); } },
  poire: { col: '#8fcf45', facile: 1, p: () => lisse([[0, -102], [20, -86], [25, -52], [42, -14], [68, 32], [56, 82], [10, 99], [-32, 95], [-66, 66], [-64, 22], [-36, -18], [-22, -55], [-18, -88]]), d: c => { forme(c, lisse([[0, -88], [12, -74], [16, -48], [32, -10], [54, 34], [44, 72], [8, 86], [-28, 82], [-53, 58], [-51, 24], [-26, -14], [-13, -52], [-10, -78]]), '#fbf3c4'); pt(c, 0, 38, 20, '#efe09a', 27); for (const s of [-1, 1]) pt(c, s * 9, 40, 5, '#6b3a1c', 10, s * 0.25); } },
  pizza: { col: '#e39a45', p: h => { const o = h.range(0.9, 1.9); return [[0, 0], ...arc(0, 0, 100, o / 2, TAU - o / 2, 60)]; }, d: c => { pt(c, 0, 0, 86, '#d9482f'); pt(c, 0, 0, 82, '#ffd45e'); for (const [x, y] of [[-40, -38], [8, -56], [-60, 14], [-22, 48], [24, 52], [-8, 0], [52, -46]]) { pt(c, x, y, 14, '#a81f30'); pt(c, x - 1, y - 2, 12, '#e0483f'); } for (const [x, y, a] of [[-34, 4, 1], [22, -26, 2.4], [-4, 72, 0.2], [-14, -78, 2]]) pt(c, x, y, 9, '#3f9a4a', 5, a); } },
  fromage: { col: '#ffc531', p: () => coins([[-104, 34], [70, -74], [102, 52], [-88, 78]], 14), t: h => [rond(34, 4, h.range(17, 23), 26), rond(-24, 38, h.range(10, 14), 22), rond(66, 34, 9, 18)], d: c => { tr(c, 9, '#f0a21f', [-112, 40], [74, -78]); for (const [x, y, r] of [[-60, 52, 7], [4, 60, 6], [62, -40, 8]]) pt(c, x, y, r, '#f0a21f'); } },
  croissant: { col: '#e59a45', p: () => lisse([[-100, 34], [-88, -24], [-44, -72], [18, -84], [72, -52], [100, 6], [94, 54], [74, 40], [50, 4], [14, -14], [-24, -4], [-54, 26], [-78, 58]]), d: c => { for (const q of [[-74, -56, -52, -14, -56, 30], [-34, -90, -20, -40, -26, 6], [24, -98, 16, -50, 14, -6], [82, -64, 50, -40, 40, 6]]) tr(c, 7, '#b9691f', [q[0], q[1]], [q[2], q[3], q[4], q[5]]); tr(c, 6, '#ffcb85', [-70, -34], [-40, -66, 8, -72]); } },
  donut: { col: '#d99a52', croc: 1, p: () => rond(0, 0, 98, 60), t: h => [rond(h.range(-22, 22), h.range(-22, 22), 30, 34)], d: c => { forme(c, polaire(u => 84 + 6 * Math.sin(u * 7)), '#ff86b6'); miettes(c, SEMIS.map(([x, y, a]) => [x * 0.76, y * 0.76, a]), '#ffffff'); miettes(c, SEMIS.filter((_, i) => i % 3 === 0).map(([x, y, a]) => [x * 0.7 + 9, y * 0.7 + 12, a]), '#5a2bc4'); } },
  poisson: { col: '#2fb4c9', p: () => lisse([[-100, 6], [-74, -38], [-22, -58], [26, -40], [54, -12], [74, -40], [102, -52], [92, 0], [100, 56], [70, 36], [48, 18], [14, 48], [-38, 58], [-82, 40]]), d: c => { for (const x of [-14, 12, 38]) tr(c, 6, '#8fe3ea', [x, -26], [x + 14, 2, x, 30]); tr(c, 6, '#8fe3ea', [74, -18], [90, -30]); tr(c, 6, '#8fe3ea', [74, 18], [88, 32]); pt(c, -60, -10, 13, '#ffffff'); pt(c, -62, -8, 6.5, N); tr(c, 4, N, [-92, 18], [-78, 26, -66, 18]); } },
  fusee: { col: '#f7f2ff', croc: 1, p: () => coins([[0, -108], [30, -62], [36, 18], [70, 62], [62, 94], [28, 72], [-28, 72], [-62, 94], [-70, 62], [-36, 18], [-30, -62]], 13), d: c => { forme(c, [[-50, -56], [50, -56], [0, -130]], '#e8423f'); forme(c, [[-34, 14], [-90, 62], [-60, 110], [-26, 66]], '#e8423f'); forme(c, [[34, 14], [90, 62], [60, 110], [26, 66]], '#e8423f'); pt(c, 0, -22, 19, '#5a2bc4'); pt(c, 0, -22, 13, '#7fd8ff'); pt(c, -4, -27, 4, '#ffffff'); tr(c, 9, '#ffb52b', [-50, 40], [50, 40]); } },
  bateau: { col: '#fff6e2', p: () => coins([[-100, 34], [-14, 34], [-14, -104], [6, -104], [84, 14], [10, 22], [10, 34], [102, 34], [66, 90], [-64, 90]], 8), d: c => { c.fillStyle = '#d8343f'; c.fillRect(-120, 28, 240, 80); c.fillStyle = '#ffffff'; c.fillRect(-120, 44, 240, 10); c.fillStyle = '#8a4b22'; c.fillRect(-16, -110, 14, 140); forme(c, [[-2, -60], [40, -46], [66, -8], [-2, -18]], '#2f8fe0'); for (const x of [-36, 2, 40]) pt(c, x, 70, 7, '#ffd23f'); } },
  canard: { col: '#ffd02e', facile: 1, p: () => lisse([[14, -100], [46, -88], [62, -62], [94, -56], [92, -38], [62, -30], [56, -8], [88, 20], [94, 58], [64, 88], [4, 97], [-60, 86], [-94, 44], [-100, -8], [-72, 14], [-34, 14], [-14, -8], [-20, -44], [-16, -80]]), d: c => { forme(c, [[60, -76], [110, -70], [110, -20], [60, -28]], '#ff8a2b'); pt(c, 34, -62, 7, N, 9); pt(c, 32, -65, 2.6, '#ffffff'); forme(c, lisse([[-52, 30], [0, 22], [46, 38], [22, 66], [-28, 66]]), '#f0a81a'); tr(c, 5, '#fff0a8', [-2, -84], [-10, -70, -8, -56]); } },
  banane: { col: '#ffd93b', p: () => lisse([[-98, -66], [-80, -76], [-66, -38], [-30, 4], [26, 22], [82, 4], [102, 14], [84, 48], [26, 74], [-42, 60], [-84, 12]]), d: c => { tr(c, 8, '#f0b01c', [-86, -40], [-58, 40, 20, 52], [84, 26]); pt(c, -92, -72, 13, '#6b3a1c'); pt(c, 102, 14, 12, '#6b3a1c'); for (const [x, y] of [[-46, 26], [-8, 46], [40, 44]]) pt(c, x, y, 5, '#b9691f', 3, 0.4); } },
  cle: { col: '#8a4b2a', p: () => { const a = 0.33; return [...arc(-52, 0, 50, a, TAU - a, 44), ...coins([[-2, -16], [104, -16], [104, 50], [80, 50], [80, 18], [66, 18], [66, 40], [44, 40], [44, 16], [-2, 16]], 5)]; }, t: () => [rond(-58, 0, 22, 28)], d: c => { c.strokeStyle = '#b06a3c'; c.lineWidth = 7; c.beginPath(); c.arc(-55, 0, 36, 0, TAU); c.stroke(); tr(c, 6, '#b06a3c', [6, -3], [92, -3]); pt(c, -78, -32, 6, '#e0a070', 4, -0.8); } },
  etoile: { col: '#ff8358', p: h => { const l = [0, 0, 0, 0, 0].map(() => h.range(74, 116)); return lisse(l.flatMap((r, i) => [[r, 0.13], [r, -0.13], [42, -0.63]].map(([q, d]) => { const a = i / 5 * TAU - d; return [Math.cos(a) * q, Math.sin(a) * q]; }))); }, d: c => { for (let i = 0; i < 5; i++) for (const r of [38, 56, 74]) { const a = i / 5 * TAU; pt(c, Math.cos(a) * r, Math.sin(a) * r, 6 - r * 0.03, '#ffd9b0'); } yeux(c, 0, -6, 0.9, 24); } },
  planete: { col: '#3f9fe6', facile: 1, croc: 1.5, p: () => rond(0, 0, 97, 60), t: h => [rond(h.range(26, 46), h.range(-30, 30), h.range(15, 21), 26)], d: c => { forme(c, lisse([[-80, -40], [-40, -70], [-6, -50], [-22, -12], [-56, 2], [-90, -6]]), '#67c95e'); forme(c, lisse([[-30, 34], [14, 26], [26, 58], [-6, 90], [-44, 70]]), '#67c95e'); forme(c, lisse([[30, -88], [70, -62], [58, -42], [22, -54]]), '#67c95e'); tr(c, 8, '#ffffff', [-70, 24], [-48, 16, -34, 22]); tr(c, 8, '#ffffff', [16, -20], [2, -28, -4, -20]); } },
  nuage: { col: '#ffc4e0', facile: 1, p: h => { const l = [[-44, 14, 50], [44, 20, 46], [-8, -34, h.range(48, 58)], [h.range(24, 48), -26, 38], [0, 30, 48]]; return polaire(a => Math.max(0, ...l.map(([x, y, r]) => { const b = x * Math.cos(a) + y * Math.sin(a), q = b * b - x * x - y * y + r * r; return q < 0 ? 0 : b + Math.sqrt(q); })), 96); }, d: c => { tr(c, 7, '#ff9cca', [-62, 34], [-46, 48, -28, 40]); tr(c, 7, '#ff9cca', [30, 44], [48, 50, 60, 34]); tr(c, 7, '#ffffff', [-34, -58], [-14, -76, 8, -64]); yeux(c, -4, -2, 1.1, 32); } },
  octave: { col: '#c67a3a', croc: 1, p: () => lisse([[0, -98], [46, -84], [70, -44], [62, -4], [88, 28], [102, 66], [80, 76], [60, 44], [44, 48], [54, 88], [32, 98], [16, 58], [-6, 56], [-16, 98], [-40, 92], [-32, 50], [-50, 42], [-68, 78], [-94, 68], [-82, 28], [-60, -2], [-70, -44], [-46, -84]]), d: c => { for (const x of [-24, 24]) { pt(c, x, -34, 16, '#ffffff'); pt(c, x, -31, 7, N); tr(c, 7, '#ffffff', [x - Math.sign(x) * 14, -48], [x + Math.sign(x) * 15, -64]); } tr(c, 6, '#ffffff', [-14, 8], [0, -6, 14, 8]); for (const [x, y] of [[-74, 48], [74, 48], [-28, 74], [38, 74]]) pt(c, x, y, 6, '#ff5d73'); } },
  coeur: { col: '#e33a52', croc: 1, p: () => lisse([[0, 98], [-52, 56], [-96, 4], [-92, -50], [-54, -78], [-16, -64], [0, -42], [16, -64], [54, -78], [92, -50], [96, 4], [52, 56]]), d: c => { tr(c, 9, '#ff93a4', [-72, -20], [-74, -54, -44, -58]); tr(c, 7, '#ffffff', [-88, 24], [-66, 4, -44, 24], [-22, 44, 0, 24], [22, 4, 44, 24], [66, 44, 88, 24]); } },
  gateau: { col: '#8a4b2a', p: h => { const x = h.range(-6, 22), y = h.range(-14, 16); return coins([[-92, -92], [x, -92], [x, y], [94, y], [94, 92], [-92, 92]], 15); }, d: c => { tr(c, 12, '#ffffff', [-80, -80], [-80, 80], [82, 80]); for (const [x, y] of [[-46, -58], [-46, 6], [-14, 46], [48, 48]]) { pt(c, x, y, 17, '#ffffff'); pt(c, x, y - 1, 10, '#d8142f'); pt(c, x - 3, y - 4, 3, '#ffffff'); } miettes(c, [[-20, -30, 1], [-60, 48, 2], [16, 64, 0.3], [-22, 6, 0]], '#ffc531'); } },
  botte: { col: '#e8423f', p: () => lisse([[-46, -96], [0, -100], [40, -94], [40, -40], [46, 4], [82, 24], [98, 58], [78, 90], [20, 94], [-26, 88], [-46, 54], [-50, -10]]), d: c => { c.fillStyle = '#ffffff'; c.fillRect(-60, -110, 120, 40); for (const y of [-42, -10]) tr(c, 12, '#ffd23f', [-70, y], [70, y]); pt(c, 84, 62, 26, '#ffffff'); pt(c, -34, 74, 22, '#ffffff'); } },
  dino: { col: '#5fbf6a', p: () => lisse([[-104, 58], [-70, 10], [-22, -18], [18, -30], [36, -62], [52, -96], [88, -98], [104, -76], [82, -58], [74, -18], [70, 24], [66, 88], [38, 90], [32, 54], [-10, 56], [-16, 90], [-44, 90], [-52, 50], [-76, 44]]), d: c => { for (const [x, y] of [[-66, 14], [-34, -10], [2, -22], [30, -46]]) pt(c, x, y - 4, 10, '#ffd23f'); pt(c, 68, -78, 5.5, N, 7); for (const [x, y] of [[-20, 24], [16, 10], [44, 30], [-48, 34]]) pt(c, x, y, 7, '#3f9a4a'); tr(c, 5, '#ffffff', [46, 84], [58, 84]); tr(c, 5, '#ffffff', [-36, 84], [-24, 84]); } },
  // Seulement en petits morceaux, sur les plateaux à partager
  macaron: { mini: 1, col: '#a98bf5', p: () => rond(0, 0, 98, 40), d: c => { pt(c, -8, -10, 78, '#c3adff'); pt(c, -38, -42, 14, '#ffffff', 8, -0.7); } },
  carre: { mini: 1, col: '#ffb14a', p: () => coins([[-84, -84], [84, -84], [84, 84], [-84, 84]], 20), d: c => { for (const x of [-42, 0, 42]) for (const y of [-42, 0, 42]) pt(c, x, y, 9, '#b9691f'); } },
  bonbon: { mini: 1, col: '#ff5f8f', p: () => rond(0, 0, 98, 40), d: c => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; tr(c, 17, '#ffffff', [0, 0], [Math.cos(a + 0.4) * 60, Math.sin(a + 0.4) * 60, Math.cos(a) * 110, Math.sin(a) * 110]); } pt(c, 0, 0, 16, '#ff5f8f'); } },
};
const GRANDS = Object.keys(FORMES).filter(k => !FORMES[k].mini), MINIS = ['macaron', 'carre', 'bonbon', 'etoile', 'coeur', 'canard', 'oeuf'];
// Une pièce : silhouette tournée, retournée, mise à l'aire ou au rayon voulu, centrée en (x, y)
function piece(k, h, { aire = 0, rayon = 0, x = 0, y = 0, tour = h() * TAU, dents = true }) {
  const f = FORMES[k]; let p = f.p(h); if (f.croc && dents) p = croque(p, h, f.croc);
  const l = [{ p, s: 1 }, ...(f.t?.(h) || []).map(p => ({ p, s: -1 }))], c = Math.cos(tour), s = Math.sin(tour), m = h() < 0.5 && k !== 'octave' ? -1 : 1, A = cote(l, 0, 1, -1e9).a, R = Math.max(...p.map(q => Math.hypot(...q)));
  const z = rayon ? rayon / R : Math.min(Math.sqrt(aire / A), 126 / R), M = [z * c * m, z * s * m, -z * s, z * c, 0, 0], v = l.map(({ p, s }) => ({ s, p: p.map(([a, b]) => [M[0] * a + M[2] * b, M[1] * a + M[3] * b]) })), b = cote(v, 0, 1, -1e9);
  M[4] = x - (b.x0 + b.x1) / 2; M[5] = y - (b.y0 + b.y1) / 2; for (const q of v) for (const a of q.p) { a[0] += M[4]; a[1] += M[5]; }
  return { k, col: f.col, anneaux: v, M, x, y, r: Math.max(...v[0].p.map(q => Math.hypot(q[0] - x, q[1] - y))) + 2 };
}
// Le menu : une nouveauté tous les deux desserts (clou, plusieurs morceaux, tiers, balancier), puis les mélanges
export const MENU = ['', '', 'clou', '', 'lot', '', 'tiers', 'clou', 'mob', 'lot', 'tiers', 'mob clou', 'lot tiers', 'mob', 'mob tiers', 'dernier'];
export const DIT = { clou: 'Passe par le clou !', lot: 'Tout d’un seul trait !', tiers: 'Un tiers, deux tiers !', mob: 'Ça se balance !', dernier: 'Le dernier compte double !' };
function menu(env) {
  const h = env.rng, sans = env.sans || [], base = rng((env.base ^ 0x5bd1e995) >>> 0).shuffle(GRANDS), file = []; let k = env.n * 13;
  while (file.length < P.n) file.push(base[k++ % base.length]);
  const i = file.findIndex(f => FORMES[f].facile); [file[0], file[i]] = [file[i], file[0]]; if (!env.n) { const j = file.indexOf('octave'); if (j > 0) [file[1], file[j]] = [file[j], file[1]]; else file[1] = 'octave'; }   // le tout premier essai montre vite le biscuit d'Octave
  return MENU.map((m, n) => {
    const a = m.split(' ').filter(q => q && !sans.includes(q)), o = { n, mode: m, tiers: a.includes('tiers'), mob: a.includes('mob'), ph: h() * TAU, x: CX + h.range(-9, 9), y: CY + h.range(-7, 7), clou: null }, dernier = m === 'dernier';
    if (a.includes('lot')) {
      const l = h.shuffle(MINIS), t = h() * TAU, R = [[-52, -14, h.range(56, 66)], [56, -52, h.range(36, 46)], [44, 50, h.range(28, 40)], [-32, 82, h.range(22, 28)]].slice(0, n > 8 ? 4 : 3), co = Math.cos(t), si = Math.sin(t);
      o.pieces = R.map(([x, y, r], i) => piece(l[i], h, { rayon: r, x: x * co - y * si, y: x * si + y * co, dents: false }));
    } else { const f = file.shift(); o.pieces = [piece(f, h, { aire: dernier ? 25000 : h.range(19500, 23000), tour: f === 'octave' ? h.range(-0.35, 0.35) : f === 'planete' || f === 'nuage' ? h.range(-0.5, 0.5) : undefined })]; }
    if (o.mob) { o.x = CX; o.y = CY; }
    o.anneaux = o.pieces.flatMap(q => q.anneaux); const b = cote(o.anneaux, 0, 1, -1e9), gx = b.x, gy = b.y; o.aire = b.a; o.nom = o.pieces[0].k;
    if (o.mob) o.haut = Math.min(0, ...o.pieces[0].anneaux[0].p.flatMap(([x, y], i, l) => { const [u, v] = l[(i + 1) % l.length]; return x > 0 !== u > 0 ? [y + (v - y) * x / (x - u)] : []; })) + 4;      // où la ficelle s'accroche
    if (a.includes('clou')) {                            // un clou ni au centre ni au bord : le bon angle n'est jamais donné
      const q = o.pieces[0].anneaux; let m = -1e9;
      for (let i = 0; i < 90; i++) { const u = h() * TAU, d = h.range(24, 62), x = gx + Math.cos(u) * d, y = gy + Math.sin(u) * d; let bord = 1e9; for (const { p } of q) for (const r of p) bord = Math.min(bord, Math.hypot(r[0] - x, r[1] - y)); if (!dedans(q[0].p, x, y) || q.slice(1).some(t => dedans(t.p, x, y))) bord = -bord; const v = Math.min(bord, 27) + Math.min(d, 36) * 0.3; if (v > m) { m = v; o.clou = [x, y]; } }
    }
    o.limite = lerp(P.l0, P.l1, n / (P.n - 1)) + (dernier ? 0.6 : 0); o.val = P.base * (1 + P.monte * n) * (dernier ? 2 : 1); o.tol = lerp(P.tol0, P.tol1, n / (P.n - 1));
    return o;
  });
}
export const note = e => Math.max(0.03, Math.max(0, 1 - e / P.large) ** 2);      // 1 si c'est parfait, presque rien au-delà de 10 points d'écart

/* ---------- La partie ---------- */
export function create(env) {
  const { snd, fx, vib } = env, menus = menu(env), g = { s: 'attend', i: 0, o: menus[0], age: 0, reste: menus[0].limite, t: 0, trace: null, coupe: null, score: 0, serie: 0, rancune: 0, somme: 0, faits: 0, hist: [], fini: false, fin: null };
  let der = null, bal = 0, vb = 0, boom = 0, ann = { s: '', t: 9 }, clav = null, tail = [1.6, 1.6], humeur = ['ok', 'ok'], saute = [0, 0], tic = 0;
  const valide = d => d && (() => { const s = part(g.o, g.t, d); return s > 0.004 && s < 0.996; })();
  const trait = () => { const q = g.trace; return q && Math.hypot(q[2] - q[0], q[3] - q[1]) >= P.min ? droite(g.o, g.t, q) : null; };
  const pastille = () => env.side(`${Math.min(g.i + 1, P.n)} / ${P.n}`, g.rancune > 72);
  const annonce = s => { ann = { s, t: 0 }; };
  pastille();
  function coupe(d, office = false) {
    const o = g.o, q = pose(o, g.t), L = local(o, g.t, d), s = part(o, g.t, d), e = ecart(o, s), id = ideale(o, g.t, d), parts = [[], []];
    // Chaque morceau tombe dans une assiette : la gauche à gauche, ou la petite part pour le petit Pépin
    const haut = { ...cote(o.anneaux, ...L) }, bas = { ...cote(o.anneaux, -L[0], -L[1], -L[2]) }, gauche = o.tiers ? s < 0.5 : Math.abs(haut.x - bas.x) > 12 ? haut.x < bas.x : haut.y < bas.y;
    for (const sens of [1, -1]) for (const p of o.pieces) { const b = { ...cote(p.anneaux, L[0] * sens, L[1] * sens, L[2] * sens) }; if (b.a > 20) parts[(sens > 0) === gauche ? 0 : 1].push({ ...b, sens, p }); }
    const pc = gauche ? s : 1 - s;
    for (const l of parts) { l.sort((a, b) => a.x - b.x); const w = l.reduce((n, b) => n + b.x1 - b.x0 + 6, -6), h = Math.max(...l.map(b => b.y1 - b.y0)), k = Math.min(0.56, 122 / w, 96 / h); let x = -w * k / 2; for (const b of l) { b.k = k; b.dx = x + (b.x - b.x0) * k; b.dy = (b.y - b.y1) * k; x += (b.x1 - b.x0 + 6) * k; } }
    g.coupe = { t: 0, o, q, d, id, L, s, e, pc, office, parts, pose: false }; g.s = 'coupe'; g.trace = null; clav = null;
    snd.noise(0.13, { v: 0.16, f: 3200, to: 900 }); snd.tone(900, 0.08, { type: 'triangle', v: 0.08, to: 300 }); vib(12); fx.freeze(0.05); fx.shake(4);
    for (let i = -3; i <= 3; i++) { const x = q.x + haut.x * 0.5 + bas.x * 0.5 - d[1] * i * 26, y = q.y + haut.y * 0.5 + bas.y * 0.5 + d[0] * i * 26; fx.burst(x, y, [o.pieces[0].col, '#ffffff'], 3, { sp: 130, r: 4, up: 60 }); }
  }
  function pese() {                                      // les parts touchent les plateaux : verdict, points, rancune
    const { e, office, pc, o } = g.coupe, n = note(e); g.coupe.pose = true; g.faits++; g.somme += e; g.hist.push(e);
    const mult = 1 + g.serie * P.pas, pts = Math.round(o.val * n * mult); g.score += pts; g.coupe.pts = pts; g.coupe.mult = mult; env.score(g.score);
    if (e <= P.bon) g.serie = Math.min(P.serie, g.serie + (e <= P.super ? 2 : 1)); else g.serie = e <= P.bon * 1.7 ? Math.max(0, g.serie - 2) : 0;
    const plus = Math.min(P.max, Math.max(0, e - o.tol) * lerp(P.k0, P.k1, o.n / (P.n - 1))); g.rancune = clamp(g.rancune + (plus || -P.rend * clamp(1.6 - e / P.super * 0.8, 0, 1)), 0, 100);
    const ideal = o.tiers ? 1 / 3 : 0.5, lese = pc < ideal ? 0 : 1; vb += (pc < ideal ? 1 : -1) * Math.min(9, 1 + e); boom = 1; snd.thud(0.24); vib(10);
    der = { pc, e };
    if (e <= P.pile) { snd.win(); fx.freeze(0.08); fx.ring(CX, CY, '#ffc531', 30, 190, 0.6, 14); for (const s of [-1, 1]) fx.burst(CX + s * RP, CY, ['#ffc531', '#ffffff', '#ff5f8f', '#5a2bc4'], 18, { sp: 300, r: 6, life: 0.9, up: 120 }); humeur = ['joie', 'joie']; saute = [1, 1]; }
    else if (e <= P.bon) { snd.note(4 + g.serie); snd.note(7 + g.serie, { at: 0.07 }); for (const s of [-1, 1]) fx.burst(CX + s * RP, CY, ['#ffffff', '#ffc531'], 6, { up: 90 }); humeur = ['joie', 'joie']; saute = [0.6, 0.6]; }
    else if (e <= 7 && !plus) { snd.tap(); humeur = ['ok', 'ok']; } else { snd.bad(); fx.shake(clamp(e * 0.6, 3, 12)); humeur = lese ? ['joie', 'fache'] : ['fache', 'joie']; saute = lese ? [0.7, 0] : [0, 0.7]; }
    if (g.rancune >= 100) finir('rancune', office);
  }
  function finir(genre, office) {
    g.fini = true; g.s = 'fini'; g.fin = { genre, t: 0, office, moy: g.somme / Math.max(1, g.faits) };
    if (genre === 'paix') { g.score += Math.round(P.fin * (1 - g.rancune / 100)); env.score(g.score); snd.win(); snd.good(); vib([20, 40, 30]); fx.ring(CX, 580, '#ffffff', 10, 200, 0.7, 12); fx.burst(CX, 420, ['#ffc531', '#ff5f8f', '#5a2bc4', '#2fb4c9', '#ffffff'], 60, { sp: 420, r: 7, life: 1.3 }); humeur = ['joie', 'joie']; }
    else { snd.bad(); snd.tone(200, 0.5, { type: 'sawtooth', v: 0.07, to: 60 }); vib([40, 30, 60]); fx.shake(14); humeur = ['fache', 'fache']; }
    env.end(1.6);
  }
  function suivant() {
    g.coupe = null; g.i++; if (g.i >= P.n) return finir('paix');
    g.o = menus[g.i]; g.s = 'attend'; g.age = 0; g.reste = g.o.limite; humeur = humeur.map(m => m === 'fache' && g.rancune > 40 ? m : 'ok'); pastille(); snd.tone(340, 0.12, { v: 0.06, to: 520 });
    const k = g.o.tiers ? 'tiers' : MENU.indexOf(g.o.mode) === g.i ? g.o.mode.split(' ').at(-1) : ''; if (k && !env.sans?.includes(k)) annonce(DIT[k]);   // un tiers se redit à chaque fois : le reste se voit
  }
  const clavier = (x, y) => x === W / 2 && Math.abs(y - 432) < 0.01;    // les flèches arrivent comme un doigt posé pile ici : elles déplacent alors la coupe au lieu de la tracer
  const lame = () => { const q = [Math.cos(clav.a), Math.sin(clav.a)], x = CX - q[1] * clav.d, y = CY + q[0] * clav.d; return g.trace = [x - q[0] * 150, y - q[1] * 150, x + q[0] * 150, y + q[1] * 150]; };
  return {
    g, hint: [200, Math.round(ideale(menus[0], 0, [0, 1, menus[0].y])[2]) + 3],   // la main montre une bonne coupe, pas la parfaite
    down(x, y) {
      if (g.fini) return;
      if (clav && g.trace && x === W / 2 && y === 360) { const d = trait(); if (g.s === 'trace' && valide(d)) coupe(d); return; }                     // Espace : coupe
      if (g.s === 'coupe') { if (g.coupe.t > 0.7 && !clavier(x, y)) g.avant = [x, y, x, y]; return; }
      if (clavier(x, y)) { clav ||= { a: 0, d: 0 }; clav.on = [x, y]; lame(); g.s = 'trace'; return; }
      clav = null; g.trace = [x, y, x, y]; g.s = 'trace'; snd.tone(700, 0.05, { v: 0.04, to: 900 });
    },
    move(x, y) {
      if (g.fini) return; if (g.s === 'coupe') { if (g.avant) { g.avant[2] = x; g.avant[3] = y; } return; }
      if (clav?.on) { clav.d = clamp(clav.d + (y - clav.on[1]) * 0.3, -130, 130); clav.a += (x - clav.on[0]) * 0.004; clav.on = [x, y]; lame(); return; }
      if (!g.trace) return; g.trace[2] = x; g.trace[3] = y;
    },
    up() {
      if (clav?.on) { clav.on = null; return; }                                 // au clavier, lâcher une flèche ne coupe pas
      if (g.s === 'coupe') { g.avant = null; return; } if (g.s !== 'trace' || g.fini || clav) return;
      const d = trait(); if (!d) { g.trace = null; g.s = 'attend'; return; }           // doigt posé par mégarde : rien ne se passe
      if (g.age < P.arr) { g.trace = null; g.s = 'attend'; return; }
      if (!valide(d)) { fx.text((g.trace[0] + g.trace[2]) / 2, (g.trace[1] + g.trace[3]) / 2, 'À côté', '#ffffff', 20); snd.tap(); g.trace = null; g.s = 'attend'; return; }
      coupe(d);
    },
    cancel() { g.avant = null; if (clav) clav.on = null; else if (g.s === 'trace') { g.trace = null; g.s = 'attend'; } },
    update(dt) {
      g.t += dt; ann.t += dt; boom = Math.max(0, boom - dt * 3); for (const i of [0, 1]) { saute[i] = Math.max(0, saute[i] - dt * 1.4); tail[i] += ((g.o.tiers ? [1.05, 1.85] : [1.6, 1.6])[i] - tail[i]) * Math.min(1, dt * 7); }
      const but = g.coupe?.pose || g.fini ? der ? Math.sign(der.pc - (g.o.tiers ? 1 / 3 : 0.5)) * -0.22 * Math.tanh(der.e / 7) : 0 : 0; vb += ((but - bal) * 170 - vb * 7) * dt; bal += vb * dt * 0.9;
      if (g.fini) { g.fin.t += dt; if (g.coupe) g.coupe.t = Math.min(P.reveal - 0.21, g.coupe.t + dt); if (g.fin.genre !== 'paix') { const n = Math.floor(g.fin.t / 0.22); if (n > (g.fin.n || 0) && n < 7) { g.fin.n = n; const i = n % 2, x = PAN[i], y = SOL - 60; fx.burst(x, y, ['#ffffff', '#ffe3ef', '#ff86b6'], 14, { sp: 220, r: 7 }); snd.thud(0.2); snd.noise(0.1, { v: 0.1, f: 700 }); fx.shake(6); } } return; }
      if (g.s === 'coupe') {
        const c = g.coupe; c.t += dt; if (!c.pose && c.t >= P.chute) pese(); if (g.fini) return;
        if (c.t >= P.reveal) { const a = g.avant; g.avant = null; suivant(); if (a && !g.fini) { g.trace = a; g.s = 'trace'; } } return;
      }
      g.age += dt; if (g.age < P.arr) return;
      g.reste -= dt; if (g.reste < 1.2 && Math.floor(g.reste * 4) !== tic) { tic = Math.floor(g.reste * 4); snd.tone(tic % 2 ? 620 : 520, 0.05, { type: 'square', v: 0.035 }); }
      if (g.reste <= 0) {                                // trop tard : le trait en cours part tel quel, sinon Octave coupe n'importe comment
        const d = trait(); if (valide(d)) return coupe(d);
        const v = [0.94, 0.34, 0], q = pose(g.o, g.t); let a = -200, b = 200; for (let i = 0; i < 20; i++) { v[2] = v[0] * q.x + v[1] * q.y + (a + b) / 2; if (part(g.o, g.t, v) > 0.13) a = (a + b) / 2; else b = (a + b) / 2; } annonce('Octave s’en charge !'); coupe(v, true);
      }
    },
    draw(c, t) { dessine(c, t, { env, g, trait, ann, bal, boom, tail, humeur, saute, der }); },
  };
}

/* ---------- Dessin ---------- */
const TAILLE = 280, Z = 2.5, toiles = []; let peint = null;
function toile(i, f) { const s = toiles[i] ||= document.createElement('canvas'); s.width = s.height = TAILLE * Z; const c = s.getContext('2d'); c.scale(Z, Z); c.translate(TAILLE / 2, TAILLE / 2); f(c); return s; }
const trace = (c, l) => { c.beginPath(); for (const { p } of l) { p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); } };
function prepare(o) {                                    // les calques du dessert : le dessus, la tranche, l'ombre
  if (peint === o) return; peint = o;
  toile(0, c => { for (const p of o.pieces) { c.save(); trace(c, p.anneaux); c.fillStyle = light(p.col, 0.5); c.fill('evenodd'); c.clip('evenodd'); c.save(); c.translate(3, 3.5); trace(c, p.anneaux); c.fillStyle = p.col; c.fill('evenodd'); c.restore(); c.save(); c.transform(...p.M); FORMES[p.k].d(c); c.restore(); c.restore(); } });
  toile(1, c => { for (const p of o.pieces) { trace(c, p.anneaux); c.fillStyle = dark(p.col, 0.36); c.fill('evenodd'); } });
  toile(2, c => { trace(c, o.anneaux); c.fillStyle = N; c.fill('evenodd'); });
  toile(3, c => dessert(c, 0, 0, 0, 1));                  // tout empilé : un dessert posé ne coûte qu'une image
}
// Une couche du dessert, entière ou coupée par la droite locale L (sens ±1), et bornée à un seul morceau
function couche(c, i, L, sens, p) {
  c.save();
  if (L) { const s = sens, [nx, ny, k] = L, x = nx * k, y = ny * k; c.beginPath(); c.moveTo(x - ny * 400, y + nx * 400); c.lineTo(x + ny * 400, y - nx * 400); c.lineTo(x + ny * 400 + nx * s * 400, y - nx * 400 + ny * s * 400); c.lineTo(x - ny * 400 + nx * s * 400, y + nx * 400 + ny * s * 400); c.clip(); }
  if (p) { c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.clip(); }
  c.drawImage(toiles[i], -TAILLE / 2, -TAILLE / 2, TAILLE, TAILLE); c.restore();
}
function dessert(c, x, y, a, k, L, sens, p, ombre = 1) {
  const pos = dy => { c.save(); c.translate(x, y + dy); c.rotate(a); c.scale(k, k); if (p) c.translate(-p.gx, -p.gy); };
  if (ombre > 0) { c.globalAlpha = 0.2 * ombre; c.save(); c.translate(7, 0); pos(15); couche(c, 2, L, sens, p); c.restore(); c.restore(); c.globalAlpha = 1; }
  for (const d of [8, 6, 4, 2]) { pos(d * k); couche(c, 1, L, sens, p); c.restore(); }
  pos(0); couche(c, 0, L, sens, p); c.restore();
}
function decor(c, t, v, pal) {
  const mur = pal.bg, { x0, y0, x1, y1 } = v, w = x1 - x0; c.fillStyle = mur; c.fillRect(x0, y0, w, y1 - y0);
  c.fillStyle = dark(mur, 0.045); c.beginPath(); for (let j = -3; j < 11; j++) for (let i = -2; i < 9; i++) if ((i + j) % 2 === 0) c.roundRect(i * 58 - 32, j * 58 + 2, 54, 54, 9); c.fill();
  // Hublots : dehors, l'espace défile
  for (const [x, y, r, k] of [[24, 118, 46, 0], [378, 136, 52, 1]]) {
    pt(c, x + 3, y + 6, r + 9, dark(mur, 0.16)); pt(c, x, y, r + 9, '#ffffff'); pt(c, x, y, r + 2, mix(mur, '#2b1a3a', 0.3)); c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.fillStyle = '#33225c'; c.fillRect(x - r, y - r, r * 2, r * 2);
    for (let i = 0; i < 9; i++) pt(c, x - r + (i * 37 + t * 5 + k * 20) % (r * 2), y - r + i * 53 % (r * 2), i % 3 ? 1.4 : 2.2, '#cbb8ff');
    const px = x + r * 1.6 - (t * 7 + k * 70) % (r * 3.2); pt(c, px, y + 8, 17, k ? '#ff9d5c' : '#5fd0c0'); pt(c, px - 4, y + 3, 11, k ? '#ffb988' : '#8fe6d9'); tr(c, 4, '#ffe0c2', [px - 25, y + 14], [px, y + 20, px + 25, y - 2]); c.restore();
  }
  // Ustensiles pendus et étagère à bocaux, dans des tons proches du mur
  const u = mix(mur, '#8a6a8f', 0.34); for (const [x, y, k] of [[16, 318, 0], [386, 322, 1]]) { c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.3 + k * 2) * 0.05); tr(c, 6, u, [0, 0], [0, 62]); if (k) { c.strokeStyle = u; c.lineWidth = 3.4; for (const r of [5, 13]) { c.beginPath(); c.ellipse(0, 86, r, 27, 0, 0, TAU); c.stroke(); } } else { pt(c, 0, 78, 17, u, 21); pt(c, -3, 75, 11, light(u, 0.3), 14); } c.restore(); }
  c.fillStyle = mix(mur, '#8a5a3c', 0.4); c.fillRect(x0, 466, w, 9); c.fillStyle = mix(mur, '#8a5a3c', 0.24); c.fillRect(x0, 462, w, 5);
  for (const [x, h, col] of [[14, 40, '#ff86b6'], [58, 30, '#ffc531'], [148, 34, '#7fd0bd'], [196, 24, '#a98bf5'], [244, 36, '#ff9d5c'], [346, 30, '#7fd0bd'], [390, 42, '#ff86b6']]) { c.fillStyle = mix(mur, '#ffffff', 0.7); c.beginPath(); c.roundRect(x - 15, 462 - h, 30, h, 7); c.fill(); c.fillStyle = mix(mur, col, 0.5); c.beginPath(); c.roundRect(x - 12, 462 - h * 0.66, 24, h * 0.66 - 3, 5); c.fill(); c.fillStyle = mix(mur, '#8a5a3c', 0.45); c.fillRect(x - 13, 456 - h, 26, 8); }
}
function presentoir(c, g, t, boom) {
  const y = CY; for (const s of [-1, 1]) tr(c, 5, '#6a4a86', [CX + s * 70, -160], [CX + s * 92, y - 100]);
  pt(c, CX + 5, y + 12, RP + 9, 'rgba(43,26,58,.16)'); pt(c, CX, y + 7, RP + 8, '#5b3b78'); pt(c, CX, y, RP + 8, '#7a55a0'); pt(c, CX, y, RP - 4, '#7fcdbb'); pt(c, CX + 3, y + 4, RP - 9, '#a5e2d3'); pt(c, CX, y, 104, '#97d9c9'); pt(c, CX + 1.5, y + 2, 101, '#a5e2d3');
  if (g.s === 'coupe' || g.fini) return; const u = clamp(g.reste / g.o.limite, 0, 1), vite = u < 0.3;       // le temps qui reste : une jauge qui se vide autour du plat
  c.lineCap = 'round'; c.lineWidth = vite ? 9 + Math.sin(t * 18) * 1.5 : 8; c.strokeStyle = vite ? '#ff4b3e' : '#ffd23f'; c.beginPath(); c.arc(CX, y, RP + 2, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.004, u)); c.stroke();
}
function voisin(c, i, d) {                               // un Pépin et son humeur
  const { g, tail, humeur, saute, t } = d, k = tail[i], m = humeur[i], f = g.fini, paix = f && g.fin.genre === 'paix', u = f ? ease(clamp(g.fin.t / 0.5, 0, 1)) : 0;
  const x = PAN[i] + (paix ? (i ? -1 : 1) * 78 * u : 0), h = Math.abs(Math.sin(saute[i] * 9)) * saute[i] * 20 + (paix ? Math.abs(Math.sin(t * 9 + i)) * 12 : 0), fache = m === 'fache', tr2 = fache ? Math.sin(t * 34) * 1.4 : 0;
  shadow(c, x, SOL - 1, 15 * k, 4 * k); c.save(); c.translate(x + tr2, SOL - 4 - 21 * k - h); c.scale(k * (i ? -1 : 1), k); pepin(c, { mood: m === 'fache' ? 'ok' : m, t: t + i * 2, flap: m === 'joie' ? 0.8 : fache ? 0.5 + Math.sin(t * 20) * 0.3 : 0.1, suit: i ? '#12a08c' : '#ff7a1a' });
  if (fache) for (const s of [-1, 1]) tr(c, 4.4, N, [1.5 + s * 1.5, -9.5], [1.5 + s * 9, -14.5]); c.restore();
  if ((fache || g.rancune > 72) && !paix) for (let j = 0; j < 3; j++) { const w = (t * 1.5 + j / 3 + i * 0.2) % 1; for (const s of [-1, 1]) { c.globalAlpha = 1 - w; pt(c, x + s * (17 * k + w * 16), SOL - 36 * k - w * 24, 3 + w * 6, '#ffffff'); } } c.globalAlpha = 1;
}
function balance(c, d) {
  const { g, bal, t } = d, s = Math.sin(bal) * BRAS, y = [AXE - s, AXE + s];
  c.fillStyle = '#4b2f68'; c.beginPath(); c.moveTo(CX - 15, AXE); c.lineTo(CX + 15, AXE); c.lineTo(CX + 26, SOL); c.lineTo(CX - 26, SOL); c.fill(); c.fillStyle = '#6a4a86'; c.beginPath(); c.moveTo(CX - 15, AXE); c.lineTo(CX + 4, AXE); c.lineTo(CX + 7, SOL); c.lineTo(CX - 26, SOL); c.fill();
  for (const i of [0, 1]) voisin(c, i, d);
  tr(c, 13, '#b87a12', [PAN[0], y[0] + 13], [CX, AXE + 6], [PAN[1], y[1] + 13]); tr(c, 9, '#ffc531', [PAN[0], y[0] + 11], [CX, AXE + 4], [PAN[1], y[1] + 11]); pt(c, CX, AXE + 5, 12, '#b87a12'); pt(c, CX, AXE + 3, 11, '#ffdf7a');
  for (const i of [0, 1]) { c.fillStyle = '#b9b3d6'; c.beginPath(); c.ellipse(PAN[i], y[i], 66, 13, 0, 0, Math.PI); c.fill(); pt(c, PAN[i], y[i], 66, '#ffffff', 8); pt(c, PAN[i], y[i] + 1, 56, '#e4e0f4', 5); }
  return y;
}
function comptoir(c, d) {
  const { g, env: { view: { x0, x1, y1 } }, t } = d, w = x1 - x0, r = g.rancune / 100 * (g.fin?.genre === 'paix' ? 1 - ease(clamp(g.fin.t / 0.5, 0, 1)) : 1), col = r < 0.4 ? '#4fc46a' : r < 0.72 ? '#ffb52b' : '#ff4b3e';
  c.fillStyle = '#4b2f68'; c.fillRect(x0, SOL + 12, w, y1 - SOL); c.fillStyle = '#8a64ae'; c.fillRect(x0, SOL - 6, w, 20); c.fillStyle = '#5b3b78'; for (const x of [-50, 100, 250, 400]) { c.beginPath(); c.roundRect(x - 40, SOL + 72, 130, 90, 10); c.fill(); }
  // La rancune : une jauge et un visage qui se fâche
  const bx = 96, by = SOL + 25, bw = 236, bh = 24, p = r > 0.72 ? 1 + Math.sin(t * 12) * 0.03 : 1; c.save(); c.translate(CX, by + bh / 2); c.scale(p, p); c.translate(-CX, -by - bh / 2);
  c.fillStyle = N; c.beginPath(); c.roundRect(bx - 5, by - 5, bw + 10, bh + 10, 17); c.fill(); c.fillStyle = '#6a4a86'; c.beginPath(); c.roundRect(bx, by, bw, bh, 12); c.fill();
  if (r > 0.01) { c.save(); c.beginPath(); c.roundRect(bx, by, bw, bh, 12); c.clip(); c.fillStyle = col; c.fillRect(bx, by, 26 + (bw - 26) * r, bh); c.fillStyle = light(col, 0.35); c.fillRect(bx, by + 3, 26 + (bw - 26) * r, 6); c.restore(); }
  label(c, 'Rancune', CX + 26, by + bh / 2 + 1, 14); pt(c, bx, by + bh / 2 + 2, 24, dark(col, 0.35)); pt(c, bx, by + bh / 2 - 1, 23, light(col, 0.15));
  const ex = bx, ey = by + bh / 2 - 5; for (const s of [-1, 1]) { pt(c, ex + s * 8, ey, 3.4, N, 4.6); if (r > 0.4) tr(c, 3.4, N, [ex + s * 3, ey - 5], [ex + s * 13, ey - 6 - r * 5]); } tr(c, 3.4, N, [ex - 8, ey + 12 + (r > 0.4 ? 3 : 0)], [ex, ey + 12 + (0.4 - r) * 14, ex + 8, ey + 12 + (r > 0.4 ? 3 : 0)]); c.restore();
}
function etiquette(c, o, u) {                            // ce qu'on veut : deux blocs égaux, ou un tiers et deux tiers
  const g = o.tiers ? 1.25 + 0.35 * Math.sin(Math.PI * clamp(u / 0.6, 0, 1)) : 1, w = 92 * g, h = 22 * g, x = CX - w / 2, y = CY - RP - 18 - h, m = x + (o.tiers ? w / 3 : w / 2); c.fillStyle = N; c.beginPath(); c.roundRect(x - 5, y - 5, w + 10, h + 10, 11); c.fill();
  c.fillStyle = '#ff9d5c'; c.beginPath(); c.roundRect(x, y, m - x - 2, h, [7, 2, 2, 7]); c.fill(); c.fillStyle = '#3fc4ae'; c.beginPath(); c.roundRect(m + 2, y, x + w - m - 2, h, [2, 7, 7, 2]); c.fill();
  label(c, o.tiers ? '⅓' : '½', (x + m) / 2 - 1, y + h / 2 + 1, 13 * g, N, null); label(c, o.tiers ? '⅔' : '½', (m + x + w) / 2 + 1, y + h / 2 + 1, 13 * g, N, null);
}
const ligne = (c, [nx, ny, k], w, col, l = 420) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); const x = CX + nx * (k - nx * CX - ny * CY), y = CY + ny * (k - nx * CX - ny * CY); c.moveTo(x - ny * l, y + nx * l); c.lineTo(x + ny * l, y - nx * l); c.stroke(); };
const pc = v => (v * 100).toFixed(1).replace('.', ',');
function dessine(c, t, d) {
  const { env, g, ann, der } = d; d.t = t; decor(c, t, env.view, env.pal); prepare(g.coupe?.o || g.o);
  const o = g.o, q = g.coupe, moi = o.nom === 'octave' && !g.fini || q?.office;          // Octave surveille son portrait en biscuit, et coupe lui-même quand on traîne
  if (moi) { const u = q ? 1 : ease(clamp(g.age / 0.4, 0, 1)), k = q && !q.office ? 1.12 : 1; c.save(); c.translate(CX + (RP + 2 + u * 26 * k) * 0.72, CY - (RP + 2 + u * 26 * k) * 0.72 + Math.sin(t * 2) * 2); c.rotate(0.55); c.scale(0.78 * k, 0.78 * k); octave(c, { mood: q && !q.office ? 'effort' : 'grogne', t: q ? t * 6 : t, look: -0.8 }); c.restore(); }
  presentoir(c, g, t);
  const y = balance(c, d);
  if (!q && !g.fini) {
    const p = pose(o, g.t), u = g.t ? clamp(g.age / P.arr, 0, 1) : 1, k = 0.4 + 0.6 * back(u);
    if (o.mob) tr(c, 4, '#6a4a86', [CX, -100], [CX, 40], [p.x + Math.sin(-p.a) * o.haut, p.y + Math.cos(p.a) * o.haut]);
    if (o.mob || u < 1) dessert(c, p.x, p.y - (1 - u) * 120, p.a, k); else c.drawImage(toiles[3], p.x - TAILLE / 2, p.y - TAILLE / 2, TAILLE, TAILLE);
    if (o.clou && u > 0.6) { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.translate(...o.clou); c.rotate(-p.a); pt(c, 4, 7, 12, 'rgba(27,16,53,.3)', 8); pt(c, 0, 0, 14, '#ffffff'); pt(c, 0, 0, 11, '#8f1026'); pt(c, -1, -2, 10, '#ff3b4f'); pt(c, -4, -5, 3.4, '#ffffff'); c.restore(); }
    const r = g.trace, L = d.trait(); if (r) {
      if (L) { c.setLineDash([11, 9]); c.lineCap = 'butt'; ligne(c, L, 7, N, 190); ligne(c, L, 3.4, '#ffffff', 190); c.setLineDash([]); if (!o.clou) { tr(c, 9, N, [r[0], r[1]], [r[2], r[3]]); tr(c, 5, '#ffffff', [r[0], r[1]], [r[2], r[3]]); } }
      pt(c, r[0], r[1], 9, N); pt(c, r[0], r[1], 6, '#ffffff'); pt(c, r[2], r[3], 11, N); pt(c, r[2], r[3], 8, '#ffd23f');
    }
  }
  if (q) {
    const f = clamp((q.t - 0.14) / (P.chute - 0.14), 0, 1), o = q.o, co = Math.cos(q.q.a), si = Math.sin(q.q.a), mange = clamp((q.t - P.reveal + 0.2) / 0.18, 0, 1);
    if (q.t < P.chute + 0.12) { const m = 1 - clamp((q.t - P.chute) / 0.12, 0, 1); c.globalAlpha = m; c.setLineDash([7, 7]); ligne(c, q.id, 6, N, 132); ligne(c, q.id, 3, '#ffd23f', 132); c.setLineDash([]); c.globalAlpha = 1; }        // en jaune, la coupe qui tombait juste
    if (mange < 1) for (const i of [0, 1]) for (const b of q.parts[i]) {
      const e = ease(clamp(q.t / 0.12, 0, 1)) * 9, nx = q.d[0] * b.sens, ny = q.d[1] * b.sens, X = q.q.x + b.x * co - b.y * si + nx * e, Y = q.q.y + b.x * si + b.y * co + ny * e, bx = PAN[i] + b.dx, by = y[i] + b.dy - 5, sq = q.pose ? Math.sin(clamp((q.t - P.chute) / 0.2, 0, 1) * Math.PI) * 0.09 : 0;
      c.save(); c.translate(lerp(lerp(X, bx, ease(f)), PAN[i], mange), lerp(lerp(Y, by, f * f), SOL - 34 * d.tail[i], mange)); c.scale((1 + sq) * (1 - mange), (1 - sq) * (1 - mange)); dessert(c, 0, 0, q.q.a * (1 - f), lerp(1, b.k, f), q.L, b.sens, { x: b.p.x, y: b.p.y, r: b.p.r, gx: b.x, gy: b.y }, q.pose ? 0 : 1 - f); c.restore();
    }
    if (q.t < 0.1) { ligne(c, q.d, 14 * (1 - q.t / 0.1), '#ffffff', 175); }
    if (q.pose && !g.fini) {                               // le verdict, en grand, sur le plat vide
      const u = q.t - P.chute, k = back(clamp(u / 0.18, 0, 1)), e = q.e, mot = q.office ? 'Trop tard' : e <= P.pile ? 'Pile !' : e <= P.super ? 'Magnifique' : e <= P.bon ? 'Bien vu' : e <= 6 ? 'Presque' : e <= 12 ? 'Injuste' : 'Quel culot !';
      c.save(); c.translate(CX, CY - 8); c.scale(k, k); label(c, mot, 0, -52, 24, e <= P.super ? '#ffd23f' : '#ffffff'); label(c, pc(q.pc), -66, 0, 38, '#ffb27a'); label(c, '/', 0, 0, 30); label(c, pc(1 - Math.round(q.pc * 1000) / 1000), 66, 0, 38, '#7ff0dc'); const z = o.tiers ? 14 : 0; if (z) label(c, 'visé : 33,3 / 66,7', 0, 32, 13, '#ffffff'); label(c, `+${nf(q.pts)}`, 0, 48 + z, 24, '#ffffff'); if (q.mult > 1) label(c, `série ×${String(q.mult).replace('.', ',')}`, 0, 76 + z, 14, '#ffd23f'); c.restore();
    }
  }
  if (!q && !g.fini) etiquette(c, o, g.age);
  comptoir(c, d);
  if (ann.t < 1.5 && !g.fini) { const k = back(clamp(ann.t / 0.2, 0, 1)); c.globalAlpha = clamp((1.5 - ann.t) / 0.25, 0, 1); c.save(); c.translate(CX, CY + RP + 30); c.scale(k, k); c.font = `700 19px ${FONT}`; const w = c.measureText(ann.s).width + 36; c.fillStyle = N; c.beginPath(); c.roundRect(-w / 2, -20, w, 40, 20); c.fill(); label(c, ann.s, 0, 1, 19, '#ffd23f', null); c.restore(); c.globalAlpha = 1; }
  if (g.fini) bagarre(c, t, d);
}
function bagarre(c, t, { g }) {                          // fin fâchée : les tartes volent. Fin heureuse : on se serre dans les bras
  const f = g.fin, k = back(clamp(f.t / 0.25, 0, 1));
  if (f.genre !== 'paix') {
    for (let n = 1; n < 7; n++) { const u = (f.t - n * 0.22 + 0.3) / 0.3, i = n % 2; if (u > 0 && u < 1) { const x = lerp(PAN[1 - i], PAN[i], u), y = SOL - 60 - Math.sin(u * Math.PI) * 70; c.save(); c.translate(x, y); c.rotate(u * 7); pt(c, 0, 0, 17, '#e39a45', 14); pt(c, 0, -3, 14, '#ffffff', 11); pt(c, 0, -5, 5, '#d8142f'); c.restore(); } }
    for (const i of [0, 1]) if ((f.n || 0) > (i ? 0 : 1)) { const x = PAN[i], y = SOL - 40 * 1.35; pt(c, x, y, 21, '#ffffff', 17); for (const [a, b, r] of [[-17, 9, 8], [15, 12, 9], [2, 18, 8], [-10, -12, 9], [13, -10, 8]]) pt(c, x + a, y + b + Math.min(6, f.t * 5), r, '#ffffff'); pt(c, x, y - 9, 6, '#d8142f'); for (const s of [-1, 1]) pt(c, x + s * 8, y + 3, 3, N, 4); }
  }
  c.save(); c.translate(CX, CY - 14); c.scale(k, k); label(c, f.genre === 'paix' ? 'Sans rancune !' : 'Bagarre !', 0, -34, f.genre === 'paix' ? 33 : 38, '#ffd23f'); label(c, `Écart moyen : ${pc(f.moy / 100)}`, 0, 12, 18); label(c, f.genre === 'paix' ? `+${nf(P.fin * (1 - g.rancune / 100))} d’amitié` : f.office ? 'Coupe avant la fin du temps.' : `Pire écart : ${pc(Math.max(...g.hist) / 100)}`, 0, 44, 14); c.restore();
}
