// Rempart : un trait d'encre devient un objet solide et doit protéger Pépin.
// Trois couches : la physique (corps rigides faits de sommets ronds), les tableaux du jour, puis la partie et son dessin.
import { TAU, clamp, lerp, ease, back, light, dark, label, mix, nf, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

export const SOL = 650, R = 5;                         // surface de la lave, demi-épaisseur du trait
const G = 900, VIF = 1.25, SOUS = 5, ITER = 6, DENS = 0.6;         // gravité, cadence de la simulation, sous-pas par pas de 1/120 s, passes du solveur, masse par pixel d'encre
/* ---------- Physique ---------- */
// Un corps : sommets locaux `l` de rayon `r`, reliés en chaîne. Le décor est fait de polygones convexes fixes.
export function corps({ k, x, y, r, m, pts = [[0, 0]], vx = 0, vy = 0, fixe = 0, fr = 0.6, e = 0, ...o }) {
  const l = []; let ext = 0, i2 = 0;
  for (const [a, b] of pts) { l.push(a, b); ext = Math.max(ext, Math.hypot(a, b)); i2 += a * a + b * b; }
  return { k, x, y, r, m, a: 0, vx, vy, w: 0, im: 1 / m, ii: fixe ? 0 : 1 / (m * (i2 / pts.length + r * r / 2)), l, p: new Float64Array(l.length), n: pts.length, ext: ext + r, fr, e, on: true, ...o };
}
const pose = b => { const c = Math.cos(b.a), s = Math.sin(b.a), { l, p } = b; for (let i = 0; i < l.length; i += 2) { p[i] = b.x + l[i] * c - l[i + 1] * s; p[i + 1] = b.y + l[i] * s + l[i + 1] * c; } };
export function poly(...p) {                            // sommets dans le sens horaire à l'écran
  const n = p.length, q = { p, nx: [], ny: [], lg: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
  p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % n], d = Math.hypot(u - x, v - y); q.nx.push((v - y) / d); q.ny.push((x - u) / d); q.lg.push(d); q.x0 = Math.min(q.x0, x); q.x1 = Math.max(q.x1, x); q.y0 = Math.min(q.y0, y); q.y1 = Math.max(q.y1, y); });
  return q;
}
const T = { d: 0, x: 0, y: 0 };                         // distance signée à un polygone et normale sortante
export function sdf(q, x, y) {
  let s = -1e9, k = 0; const n = q.p.length;
  for (let i = 0; i < n; i++) { const d = (x - q.p[i][0]) * q.nx[i] + (y - q.p[i][1]) * q.ny[i]; if (d > s) { s = d; k = i; } }
  T.d = s; T.x = q.nx[k]; T.y = q.ny[k];
  if (s > 0) {
    const [ax, ay] = q.p[k], u = -(x - ax) * q.ny[k] + (y - ay) * q.nx[k];
    if (u < 0 || u > q.lg[k]) { const c = u < 0 ? q.p[k] : q.p[(k + 1) % n], dx = x - c[0], dy = y - c[1], d = Math.hypot(dx, dy) || 1; T.d = d; T.x = dx / d; T.y = dy / d; }
  }
  return T;
}
const C = [], reserve = []; let nc = 0;
function contact(A, B, x, y, nx, ny, sep) {             // normale de B vers A
  const c = reserve[nc] ||= {}; C[nc++] = c;
  c.A = A; c.B = B; c.nx = nx; c.ny = ny; c.sep = sep; c.jn = c.jt = 0;
  c.ax = x - A.x; c.ay = y - A.y; const na = c.ax * ny - c.ay * nx, ta = c.ax * nx + c.ay * ny;   // tangente (-ny, nx)
  let mn = A.im + na * na * A.ii, mt = A.im + ta * ta * A.ii;
  if (B) { c.bx = x - B.x; c.by = y - B.y; const nb = c.bx * ny - c.by * nx, tb = c.bx * nx + c.by * ny; mn += B.im + nb * nb * B.ii; mt += B.im + tb * tb * B.ii; }
  c.mn = 1 / mn; c.mt = 1 / mt; c.mu = Math.sqrt(A.fr * (B ? B.fr : 0.7)); c.e = Math.max(A.e, B ? B.e : 0); c.v0 = vn(c);
}
const vn = c => { const { A, B } = c; let x = A.vx - A.w * c.ay, y = A.vy + A.w * c.ax; if (B) { x -= B.vx - B.w * c.by; y -= B.vy + B.w * c.bx; } return x * c.nx + y * c.ny; };
const vt = c => { const { A, B } = c; let x = A.vx - A.w * c.ay, y = A.vy + A.w * c.ax; if (B) { x -= B.vx - B.w * c.by; y -= B.vy + B.w * c.bx; } return y * c.nx - x * c.ny; };
function pousse(c, jx, jy) { const { A, B } = c; A.vx += jx * A.im; A.vy += jy * A.im; A.w += (c.ax * jy - c.ay * jx) * A.ii; if (B) { B.vx -= jx * B.im; B.vy -= jy * B.im; B.w -= (c.bx * jy - c.by * jx) * B.ii; } }
function sommets(A, B, inv) {                           // sommets de A contre les segments de B
  const s = A.r + B.r + 1, p = A.p, q = B.p;
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i], y = p[i + 1]; if (Math.abs(x - B.x) > B.ext + A.r + 1 || Math.abs(y - B.y) > B.ext + A.r + 1) continue;
    for (let j = 0, saut = B.droit ? B.n - 1 : 1, fin = B.droit ? 1 : Math.max(1, B.n - 1); j < fin; j++) {   // un corps droit n'a qu'un segment
      const ax = q[2 * j], ay = q[2 * j + 1]; let u = 0, cx = ax, cy = ay;
      if (B.n > 1) { const dx = q[2 * (j + saut)] - ax, dy = q[2 * (j + saut) + 1] - ay; u = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy); if (u <= 0) { if (j) continue; u = 0; } else if (u > 1) u = 1; cx = ax + dx * u; cy = ay + dy * u; }
      const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy; if (d2 >= s * s) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d, sep = d - A.r - B.r, X = cx + nx * B.r, Y = cy + ny * B.r;
      if (inv) contact(B, A, X, Y, -nx, -ny, sep); else contact(A, B, X, Y, nx, ny, sep);
    }
  }
}
export class Monde {
  constructor(terr, liste) { this.terr = terr; this.b = liste; this.t = 0; this.touche = () => {}; this.force = null; this.pivot = null; for (const b of liste) pose(b); }
  pas(dt) { const h = dt / SOUS; for (let i = 0; i < SOUS; i++) this.sous(h); this.t += dt; }
  sous(h) {
    const { b, terr } = this; nc = 0;
    for (const o of b) if (o.on && !o.tenu) { o.vy += (o.g ?? G) * h; this.force?.(o, h); }
    for (let i = 0; i < b.length; i++) {
      const A = b[i]; if (!A.on) continue;
      for (const q of terr) {
        if (A.x + A.ext < q.x0 - 1 || A.x - A.ext > q.x1 + 1 || A.y + A.ext < q.y0 - 1 || A.y - A.ext > q.y1 + 1) continue;
        for (let k = 0; k < A.p.length; k += 2) { const x = A.p[k], y = A.p[k + 1]; if (x < q.x0 - A.r - 1 || x > q.x1 + A.r + 1 || y < q.y0 - A.r - 1 || y > q.y1 + A.r + 1) continue; sdf(q, x, y); if (T.d < A.r + 1) contact(A, null, x - T.x * A.r, y - T.y * A.r, T.x, T.y, T.d - A.r); }
      }
      for (let j = i + 1; j < b.length; j++) {
        const B = b[j]; if (!B.on || A.nul && B.nul || Math.abs(A.x - B.x) > A.ext + B.ext + 1 || Math.abs(A.y - B.y) > A.ext + B.ext + 1) continue;
        sommets(A, B, false); if (A.n > 1 && B.n > 1) sommets(B, A, true); else if (A.n === 1 && B.n > 1) ; else if (B.n === 1 && A.n > 1) sommets(B, A, true);
      }
    }
    for (let i = 0; i < nc; i++) { const c = C[i]; if (c.sep < 0.4) this.touche(c.A, c.B, c); }
    const P = this.pivot;
    for (let it = 0; it < ITER; it++) {
      if (P) this.joint(P, h, 0.2); for (let i = 0; i < nc; i++) resout(C[i], h, true);
    }
    for (const o of b) if (o.on) { o.x += o.vx * h; o.y += o.vy * h; o.a += o.w * h; }
    if (P) this.joint(P, h, 0); for (let i = 0; i < nc; i++) resout(C[i], h, false);
    for (let i = 0; i < nc; i++) { const c = C[i]; if (c.e && c.v0 < -70 && c.jn > 0) { const l = -(vn(c) + c.e * c.v0) * c.mn, j = Math.max(0, c.jn + l), d = j - c.jn; c.jn = j; pousse(c, c.nx * d, c.ny * d); } }
    for (let i = 0; i < nc; i++) { const c = C[i]; if (c.A.k === 'pepin' && c.B?.k === 'trait') c.A.poids += c.jn; }   // ce que le trait fait peser sur lui
    for (const o of b) if (o.on) { o.w *= 1 - 0.5 * h; pose(o); }
  }
  joint({ b, x, y }, h, beta) { const jx = (-(b.x - x) * beta / h - b.vx) / b.im, jy = (-(b.y - y) * beta / h - b.vy) / b.im; b.vx += jx * b.im; b.vy += jy * b.im; }   // pivot au centre de masse
}
function resout(c, h, corrige) {
  const biais = c.sep > 0 ? c.sep / h : corrige ? Math.max(-90, (c.sep + 0.25 > 0 ? 0 : c.sep + 0.25) * 0.12 / h) : 0;
  let l = -(vn(c) + biais) * c.mn, j = Math.max(0, c.jn + l); l = j - c.jn; c.jn = j; pousse(c, c.nx * l, c.ny * l);
  const m = c.mu * c.jn; l = -vt(c) * c.mt; j = clamp(c.jt + l, -m, m); l = j - c.jt; c.jt = j; pousse(c, -c.ny * l, c.nx * l);
}

/* ---------- Le trait ---------- */
export const longueur = p => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
function egalise(p, pas) {                              // sommets régulièrement espacés : le même geste donne le même objet sur tous les écrans
  const L = longueur(p), n = Math.max(1, Math.round(L / pas)), q = [p[0]]; let i = 1, fait = 0, [x, y] = p[0];
  for (let k = 1; k <= n; k++) { const but = L * k / n; while (i < p.length) { const d = Math.hypot(p[i][0] - x, p[i][1] - y); if (fait + d >= but - 1e-9) { const u = (but - fait) / (d || 1); x += (p[i][0] - x) * u; y += (p[i][1] - y) * u; fait = but; break; } fait += d; [x, y] = p[i++]; } q.push([x, y]); }
  return q;
}
export function trait(pts) {
  const L = longueur(pts), q = egalise(pts, 7); let x = 0, y = 0; for (const a of q) { x += a[0]; y += a[1]; } x /= q.length; y /= q.length;
  return corps({ k: 'trait', x, y, r: R, m: Math.max(8, L * DENS), pts: q.map(a => [a[0] - x, a[1] - y]), fr: 0.75, L });
}
// La plume suit le doigt sans traverser le solide : elle glisse le long du décor. Renvoie faux si elle est coincée.
const obstacles = tab => [...tab.pep.map(p => ({ x: p.x, a: p.y - 8, b: p.y + 9, r: 14 + R + 1 })), ...tab.mal.filter(o => o.k === 'boule' || o.k === 'octave').map(o => ({ x: o.x, a: o.y, b: o.y, r: 24 + R }))];
export function degage(tab, pt) {
  const ob = tab.ob ||= obstacles(tab), pl = tab.planche;
  for (let i = 0; i < 6; i++) {
    let ok = true; const m = R + 0.6;
    for (const q of tab.terr) if (pt[0] > q.x0 - m && pt[0] < q.x1 + m && pt[1] > q.y0 - m && pt[1] < q.y1 + m && sdf(q, pt[0], pt[1]).d < m - 0.05) { pt[0] += T.x * (m - T.d); pt[1] += T.y * (m - T.d); ok = false; }
    for (const o of ob) { const dx = pt[0] - o.x, dy = pt[1] - clamp(pt[1], o.a, o.b), d = Math.hypot(dx, dy); if (d < o.r - 0.05) { if (d < 1) pt[1] = o.a - o.r; else { pt[0] += dx / d * (o.r - d); pt[1] += dy / d * (o.r - d); } ok = false; } }
    if (pl) { const dx = pt[0] - clamp(pt[0], pl.x - pl.lg, pl.x + pl.lg), dy = pt[1] - pl.y, d = Math.hypot(dx, dy), r = 2 * R + 0.6; if (d < r - 0.05) { if (d < 0.5) pt[1] = pl.y - r; else { pt[0] += dx / d * (r - d); pt[1] += dy / d * (r - d); } ok = false; } }
    pt[0] = clamp(pt[0], 6, 394); pt[1] = clamp(pt[1], 100, SOL - 10); if (ok) return true;
  }
  return false;
}
function avance(tab, pts, x, y, max) {                  // tout droit, en glissant le long de ce qui gêne
  let L = pts.L, [px, py] = pts.at(-1);
  for (let i = 0; i < 160; i++) {
    const dx = x - px, dy = y - py, d = Math.hypot(dx, dy); if (d < 1) break;
    const u = Math.min(1, 4 / d), q = [px + dx * u, py + dy * u]; if (!degage(tab, q)) break;
    const pas = Math.hypot(q[0] - px, q[1] - py); if (pas < 0.35 || Math.hypot(x - q[0], y - q[1]) > d - 0.05) break;
    if (L + pas > max) { const k = (max - L) / pas; if (k > 0.01) { pts.push([px + (q[0] - px) * k, py + (q[1] - py) * k]); L = max; } break; }
    L += pas; pts.push(q); [px, py] = q;
  }
  pts.L = L;
}
const ecart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function coins(tab) {                                   // points de passage autour de chaque obstacle
  const l = [], m = R + 2.2;
  for (const q of tab.terr) q.p.forEach(([x, y], i) => { const j = (i + q.p.length - 1) % q.p.length, k = m / (1 + q.nx[i] * q.nx[j] + q.ny[i] * q.ny[j]); l.push([x + (q.nx[i] + q.nx[j]) * k, y + (q.ny[i] + q.ny[j]) * k]); });
  for (const o of obstacles(tab)) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, y = Math.sin(a); l.push([o.x + Math.cos(a) * o.r * 1.09, (y > 0.01 ? o.b : o.a) + y * o.r * 1.09]); }
  return l.filter(p => { const q = [...p]; degage(tab, q); return ecart(p, q) < 0.3; });
}
function voit(tab, a, b) { const n = Math.ceil(ecart(a, b) / 5); for (let i = 1; i < n; i++) { const p = [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)], q = [...p]; degage(tab, q); if (ecart(p, q) > 0.8) return false; } return true; }
export function cible(tab, x, y) { const q = [x, y]; degage(tab, q); return q; }   // là où la plume voudrait être pour ce doigt
export function plume(tab, pts, x, y, max) {            // prolonge `pts` vers (x, y) sans dépasser l'encre ; contourne un petit obstacle
  pts.L ??= 0; avance(tab, pts, x, y, max); const q = cible(tab, x, y), p = pts.at(-1), d = ecart(p, q); if (d < 14 || pts.L >= max || ecart(q, [x, y]) > 14) return;
  // Plus court chemin par les coins, au plus 90 px de plus que tout droit.
  const l = tab.coins ||= coins(tab), vu = tab.vus ||= new Map(), n = l.length, D = l.map(a => ecart(p, a)), de = Array(n).fill(-1), fait = Array(n).fill(false), lien = (i, j) => { const k = i < j ? i * n + j : j * n + i; if (!vu.has(k)) vu.set(k, voit(tab, l[i], l[j])); return vu.get(k); };
  for (let i = 0; i < n; i++) if (D[i] + ecart(l[i], q) > d + 90 || !voit(tab, p, l[i])) D[i] = 1e9;
  for (;;) {
    let k = -1; for (let i = 0; i < n; i++) if (!fait[i] && D[i] < 1e9 && (k < 0 || D[i] < D[k])) k = i;
    if (k < 0) return; fait[k] = true;
    if (voit(tab, l[k], q)) { const ch = [q]; for (let i = k; i >= 0; i = de[i]) ch.unshift(l[i]); for (const a of ch) avance(tab, pts, ...a, max); return; }
    for (let i = 0; i < n; i++) { const c = D[k] + ecart(l[k], l[i]); if (!fait[i] && c < D[i] && c + ecart(l[i], q) <= d + 90 && lien(k, i)) { D[i] = c; de[i] = k; } }
  }
}
export function dessine(tab, geste) {                   // le geste entier d'un coup, pour les robots et les preuves
  const q = [...geste[0]]; degage(tab, q); const pts = [q]; pts.L = 0; for (const [x, y] of geste.slice(1)) plume(tab, pts, x, y, tab.encre); return pts;
}

/* ---------- Les tableaux ---------- */
// Chaque gabarit donne : le décor, les Pépins, la menace, l'encre permise et une solution connue (`sol`), vérifiée par test/bots/rempart-preuve.mjs.
const bloc = (x0, y0, x1, y1, st = 'terre') => Object.assign(poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]), { st });
const pan = (st, ...p) => Object.assign(poly(...p), { st });
const FOND = 720, HP = 23;                              // bas des îles, hauteur d'un Pépin au-dessus de ses pieds
const pepinA = (x, y, o) => ({ x, y: y - HP, ...o });
const pluie = (r, n, x, large, t0, dt, o = {}) => Array.from({ length: n }, (_, i) => ({ k: 'meteore', at: t0 + i * dt, x: x + (i ? r.range(-large, large) : 0), y: 158 + (i % 3) * 30, vx: 0, vy: 260, ...o }));
const vise = (x0, y0, x1, y1, vx) => { const t = (x1 - x0) / vx; return { x: x0, y: y0, vx, vy: (y1 - y0) / t - G * t / 2 }; };
const GABARITS = {
  averse(r) {   // Un toit posé sur deux piliers.
    const g = r.range(56, 70), h1 = r.range(78, 104), h2 = r.range(78, 104), y = 548;
    return { terr: [bloc(60, y, 340, FOND), bloc(200 - g - 34, y - h1, 200 - g, y, 'pilier'), bloc(200 + g, y - h2, 200 + g + 34, y, 'pilier')], pep: [pepinA(200, y)], mal: pluie(r, 5, 200, g - 14, 0.1, 0.2), encre: 300, dur: 3, sol: [[200 - g - 14, y - h1 - 8], [200 + g + 14, y - h2 - 8]] };
  },
  chute(r) {   // Pépin tombe : un pont entre deux corniches.
    const g = r.range(50, 62), y1 = r.range(440, 480), y2 = y1 + r.range(-26, 26);
    return { terr: [bloc(20, y1, 200 - g, FOND), bloc(200 + g, y2, 380, FOND)], pep: [{ x: 200, y: 250, ballon: 1 }], mal: [], encre: 270, dur: 3, sol: [[200 - g - 22, y1 - 8], [200 + g + 22, y2 - 8]] };
  },
  pente(r) {   // La boule dévale la pente : une rampe, de la butée au poteau, l'envoie par-dessus.
    const y = r.range(530, 545), h = r.range(150, 180), x1 = 204, px = 290, hp = r.range(94, 106);
    return { terr: [pan('terre', [0, y - h], [34, y - h], [118, y - 44], [118, FOND], [0, FOND]), pan('terre', [118, y - 44], [x1, y], [x1, FOND], [118, FOND]), bloc(x1, y, px + 22, FOND), bloc(px - 80, y - 9, px - 68, y, 'pilier'), bloc(px + 82, y - hp, px + 122, FOND)], pep: [pepinA(px, y)], mal: [{ k: 'boule', at: 0, x: 24, y: y - h - 23, vx: 380, vy: 0 }], encre: 270, dur: 3.4, sol: [[px - 87, y - 8], [px + 94, y - hp - 9]] };
  },
  abeilles(r) {   // Les abeilles passent par le moindre trou.
    const y = 545, h = r.range(130, 160), px = r.range(250, 262);
    return { terr: [bloc(30, y, 310, FOND), bloc(310, y - h, 372, FOND)], pep: [pepinA(px, y)], mal: Array.from({ length: 6 }, (_, i) => ({ k: 'abeille', at: i * 0.12, x: 70 + (i % 3) * 14, y: 190 + (i >> 1) * 12, i })), ruches: [[78, 176]], encre: 300, dur: 3.4, sol: [[px - 50, y - 8], [px - 28, y - 60], [px + 40, y - 70]] };
  },
  bascule(r) {   // Le trait sert de contrepoids.
    const y = r.range(462, 480), b = r.range(68, 84), lg = 128;
    return { terr: [bloc(14, y + 26, 118, FOND), pan('pivot', [200, y + 6], [222, FOND], [178, FOND])], pep: [{ x: 200 + b, y: y - 5 - HP }], planche: { x: 200, y, lg }, mal: [], encre: 260, dur: 2.6, sol: [[62, y - 24], [176, y - 24]] };
  },
  volcan(r) {   // Un volcan entre deux Pépins : pas assez d'encre pour deux toits, il faut un couvercle.
    const y = r.range(505, 525), c = r.range(192, 208), l = 27, a = r.range(112, 128);
    return { terr: [bloc(14, y, c - l, FOND), bloc(c + l, y, 386, FOND), pan('cratere', [c - l - 26, y], [c - l, y - 34], [c - l, y]), pan('cratere', [c + l, y - 34], [c + l + 26, y], [c + l, y])], pep: [pepinA(c - a, y), pepinA(c + a, y)], mal: Array.from({ length: 8 }, (_, i) => { const d = i % 2 ? 1 : -1; return { k: 'lave', at: 0.1 + i * 0.18, ...vise(c + d * 6, y + 30, c + d * (a + r.range(-10, 10)), y - 20, d * r.range(76, 84)) }; }), cratere: [c, l, y], encre: 240, dur: 3.4, sol: [[c - 70, y - 46], [c + 70, y - 46]] };
  },
  boulet(r) {   // Octave en boulet de canon : planter le trait debout dans la fente.
    const y = r.range(515, 535), px = r.range(296, 312), cy = r.range(395, 420), f = px - 84, h = r.range(30, 36);
    return { terr: [bloc(0, cy + 34, 66, FOND), bloc(160, y, px + 14, FOND), bloc(f - 25, y - h, f - 9, y, 'pilier'), bloc(f + 9, y - h, f + 25, y, 'pilier')], pep: [pepinA(px, y)], mal: [{ k: 'octave', at: 0.35, ...vise(70, cy, px, y - 26, 560) }], canons: [[44, cy, 1, 0.35]], encre: 200, dur: 2.6, sol: [[f, y - 7], [f, y - 124]] };
  },
  bourrasque(r) {   // De gros rochers arrivent de travers : il faut un toit et un mur, calés loin du casque.
    const y = 545, h = r.range(88, 104), px = 262, vx = r.range(500, 550);
    return { terr: [bloc(120, y, px + 14, FOND), bloc(px - 84, y - 18, px - 72, y, 'pilier'), bloc(px + 82, y - h, px + 126, FOND)], pep: [pepinA(px, y)], mal: Array.from({ length: 4 }, (_, i) => { const y0 = 262 + (i % 2) * 44, X = px + (i ? r.range(-12, 26) : 0), t = 0.45; return { k: 'roc', at: 0.15 + i * 0.4, x: X - vx * t, y: y0, vx, vy: (y - 30 - y0) / t - G * t / 2 }; }), encre: 320, dur: 3.2, sol: [[px - 91, y - 8], [px - 68, y - 80], [px + 94, y - h - 8]] };
  },
  saut(r) {   // Deux Pépins tombent, l'un après l'autre.
    const g = r.range(88, 98), y1 = r.range(450, 480), y2 = y1 + r.range(-22, 22);
    return { terr: [bloc(200 - g - 40, y1, 200 - g, FOND), bloc(200 + g, y2, 200 + g + 40, FOND)], pep: [{ x: 162, y: 250, ballon: 1 }, { x: 238, y: 278, ballon: 1, tard: 0.5 }], mal: [], encre: 330, dur: 2.7, sol: [[200 - g - 30, y1 - 8], [200 + g + 30, y2 - 8]] };
  },
  perchoir(r) {   // Sur un perchoir étroit, attaqué des deux côtés et par en dessous.
    const y = r.range(490, 510), l = r.range(20, 24);
    return { terr: [bloc(200 - l, y, 200 + l, FOND)], pep: [pepinA(200, y)], mal: Array.from({ length: 8 }, (_, i) => ({ k: 'abeille', at: i * 0.1, x: (i % 2 ? 322 : 78) + (i % 4 > 1 ? 14 : -14), y: 196 + (i >> 2) * 16, i })), ruches: [[78, 178], [322, 178]], encre: 300, dur: 3.4, sol: [[200 - l - 11, y + 22], [200 - l - 10, y - 48], [200 + l + 10, y - 48], [200 + l + 11, y + 22]] };
  },
  duel(r) {   // Octave et son cousin, un canon de chaque côté : une arche calée sur deux butées.
    const y = r.range(520, 535), c1 = r.range(395, 415), c2 = r.range(395, 415), b = 80;
    return { terr: [bloc(0, c1 + 34, 62, FOND), bloc(338, c2 + 34, 400, FOND), bloc(92, y, 308, FOND), bloc(200 - b - 7, y - 26, 200 - b + 7, y, 'pilier'), bloc(200 + b - 7, y - 26, 200 + b + 7, y, 'pilier')], pep: [pepinA(200, y)], mal: [{ k: 'octave', at: 0.35, ...vise(66, c1, 200, y - 26, 470) }, { k: 'octave', at: 1.05, cousin: 1, ...vise(334, c2, 200, y - 26, -470) }], canons: [[44, c1, 1, 0.35], [356, c2, -1, 1.05]], encre: 400, dur: 3, sol: [[200 - b - 14, y - 8], [200 - 56, y - 96], [200 + 56, y - 96], [200 + b + 14, y - 8]] };
  },
  duo(r) {   // Deux Pépins, un seul trait.
    const y = 548, h = r.range(92, 108), a = r.range(66, 76);
    return { terr: [bloc(20, y, 380, FOND), bloc(184, y - h - 26, 216, y, 'pilier'), bloc(200 - a - 58, y - h + 12, 200 - a - 34, y, 'pilier'), bloc(200 + a + 34, y - h + 12, 200 + a + 58, y, 'pilier')], pep: [pepinA(200 - a, y), pepinA(200 + a, y)], mal: Array.from({ length: 10 }, (_, i) => ({ k: 'meteore', at: 0.1 + i * 0.15, x: 200 + (i % 2 ? 1 : -1) * (a + r.range(-24, 24)), y: 158 + (i >> 1) % 3 * 30, vx: 0, vy: 260 })), encre: 420, dur: 3.2, sol: [[200 - a - 60, y - h + 4], [200, y - h - 34], [200 + a + 60, y - h + 4]] };
  },
};
const miroir = t => {
  const mx = x => 400 - x, p = q => q.map(([x, y]) => [mx(x), y]);
  return { ...t, mir: true, terr: t.terr.map(q => Object.assign(poly(...p(q.p).reverse()), { st: q.st })), pep: t.pep.map(o => ({ ...o, x: mx(o.x) })), mal: t.mal.map(o => ({ ...o, x: mx(o.x), vx: -(o.vx || 0) })), sol: p(t.sol), planche: t.planche && { ...t.planche, x: mx(t.planche.x) }, canons: t.canons?.map(([x, y, d, a]) => [mx(x), y, -d, a]), ruches: t.ruches?.map(([x, y]) => [mx(x), y]), cratere: t.cratere && [mx(t.cratere[0]), t.cratere[1], t.cratere[2]] };
};
export const NOMS = Object.keys(GABARITS);
export const tableau = (nom, r) => { const t = { nom, ...GABARITS[nom](r) }; t.par = longueur(t.sol) * 1.05; return r() < 0.5 ? miroir(t) : t; };   // repère d'or : la solution que le jeu montre lui-même

/* ---------- Une épreuve : un tableau, un trait, et ce qui arrive ---------- */
const MAL = { meteore: { r: 12, m: 40, e: 0.35, fr: 0.5 }, roc: { r: 18, m: 200, e: 0.2, fr: 0.5 }, lave: { r: 10, m: 14, e: 0.3, fr: 0.5 }, boule: { r: 22, m: 420, e: 0.1, fr: 0.9 }, abeille: { r: 8, m: 5, g: 0, fr: 0.05, e: 0.2, nul: 1 }, octave: { r: 23, m: 260, e: 0.35, fr: 0.4 } };
const ATTEND = { tenu: 1, im: 0, ii: 0 };                // suspendu à son ballon ou dans son canon : déjà solide, pas encore lâché
const ECRASE = 6000;                                    // choc qu'un casque encaisse à travers le trait
const CASE = 10, NX = 44, NY = 60, OY = 60;             // grille des abeilles
export function epreuve(tab, pts) {
  const pep = tab.pep.map((p, i) => corps({ k: 'pepin', x: p.x, y: p.y, r: 14, m: 60, pts: [[0, -8], [0, 0], [0, 9]], fixe: 1, fr: 0.7, i, poids: 0, ...(p.ballon && ATTEND) }));
  const mal = tab.mal.map(o => Object.assign(corps({ ...MAL[o.k], ...o, vie: 0, on: false }), o.k === 'octave' && { ...ATTEND, on: true, elan: [o.vx, o.vy], vx: 0, vy: 0 })), lourd = mal.some(o => o.m > 100);
  const tr = pts && pts.length > 1 ? trait(pts) : null, L = [...pep, ...mal];
  let planche = null; if (tab.planche) { const { x, y, lg } = tab.planche; planche = corps({ k: 'planche', x, y, r: 5, m: 40, pts: Array.from({ length: 11 }, (_, i) => [(i / 5 - 1) * lg, 0]), fr: 0.7, droit: 1 }); L.push(planche); }
  if (tr) L.push(tr);
  const m = new Monde(tab.terr, L), s = { m, pep, mal, trait: tr, planche, t: 0, calme: 0, etat: 'cours', cause: '', qui: null, coup: null, bruit: null };
  if (planche) m.pivot = { b: planche, x: planche.x, y: planche.y };
  const perdu = (cause, p, d) => { if (s.etat === 'cours') { s.etat = 'ko'; s.cause = cause; s.qui = p; s.coup = d; } };
  m.touche = (A, B, c) => {
    const d = MAL[A.k] ? A : B && MAL[B.k] ? B : null; if (!d) { if (A.k === 'trait' || B?.k === 'trait') s.bruit?.(c, A.k === 'trait' ? B : A); return; }
    const o = d === A ? B : A; if (o?.k === 'pepin') return perdu(d.k, o, d);
    if (d.nul && MAL[o?.k]) return;
    if (d.tenu) return; if (!d.vie) d.vie = 1e-6; if (o?.k === 'trait') { d.tape = s.t; s.bruit?.(c, d); }
  };
  const champ = new Int16Array(NX * NY), file = new Int16Array(NX * NY), mur = new Uint8Array(NX * NY), abeilles = mal.filter(o => o.k === 'abeille'); let prochain = 0;
  if (abeilles.length) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (const q of tab.terr) if (sdf(q, (i - 1.5) * CASE, OY + j * CASE).d < 7) mur[j * NX + i] = 1;
  function carte() {                                    // distance à Pépin en contournant tout ce qui est solide
    champ.fill(-1); if (tr) for (let k = 0; k < tr.p.length; k += 2) { const x = tr.p[k], y = tr.p[k + 1], i0 = Math.round(x / CASE + 1.5), j0 = Math.round((y - OY) / CASE); for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) if (i >= 0 && i < NX && j >= 0 && j < NY && Math.hypot((i - 1.5) * CASE - x, OY + j * CASE - y) < 11.5) champ[j * NX + i] = -2; }
    let a = 0, z = 0; for (const p of pep) { const i = Math.round(p.x / CASE + 1.5), j = Math.round((p.y - OY) / CASE); for (const dj of [-1, 0, 1]) { const c = (j + dj) * NX + i; champ[c] = 0; file[z++] = c; } }
    while (a < z) { const c = file[a++], i = c % NX, v = champ[c] + 1; if (i > 0 && champ[c - 1] === -1 && !mur[c - 1]) { champ[c - 1] = v; file[z++] = c - 1; } if (i < NX - 1 && champ[c + 1] === -1 && !mur[c + 1]) { champ[c + 1] = v; file[z++] = c + 1; } if (c >= NX && champ[c - NX] === -1 && !mur[c - NX]) { champ[c - NX] = v; file[z++] = c - NX; } if (c < NX * (NY - 1) && champ[c + NX] === -1 && !mur[c + NX]) { champ[c + NX] = v; file[z++] = c + NX; } }
  }
  m.force = (o, h) => {
    if (o.k !== 'abeille') return;
    if (s.etat === 'ok') { o.vx += ((o.i % 2 ? 1 : -1) * 260 - o.vx) * 6 * h; o.vy += (-300 - o.vy) * 6 * h; return; }   // vaincues, elles s'enfuient
    const p = pep.find(q => q.on) || pep[0], i0 = Math.round(o.x / CASE + 1.5), j0 = Math.round((o.y - OY) / CASE); let dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; o.libre = false;
    const c = j0 * NX + i0, v = i0 > 0 && i0 < NX - 1 && j0 > 0 && j0 < NY - 1 ? champ[c] : -1;
    if (d > 34) { let sx = 0, sy = 0, vu = v >= 0 ? v : 1e4; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const w = champ[c + j * NX + i]; if (w >= 0 && w < vu) { const q = vu - w; sx += i * q; sy += j * q; } } if (v !== -1 || sx || sy) { const n = Math.hypot(sx, sy); if (n) { dx = sx / n; dy = sy / n; o.libre = true; } } }
    const V = 190, a = 2600 * h, ex = dx * V + Math.sin(m.t * 9 + o.i * 2) * 26 - o.vx, ey = dy * V + Math.cos(m.t * 11 + o.i * 2) * 26 - o.vy, n = Math.hypot(ex, ey) || 1, f = Math.min(1, a / n); o.vx += ex * f; o.vy += ey * f;
  };
  const bouche = o => { for (let i = 0; tr && i < tr.p.length; i += 2) if (Math.hypot(tr.p[i] - o.x, tr.p[i + 1] - o.y) < o.r + R + 3) return true; return false; };
  const naitre = o => {
    if (o.k === 'lave' && bouche(o)) { if (s.t > o.at + 0.3) { o.fini = true; s.fin?.(o, 'poudre'); } return; }   // le trait est dans le cratère : la lave attend, puis renonce
    if (o.tenu) { o.tenu = 0; o.im = 1 / o.m; o.ii = 2 * o.im / (o.r * o.r); [o.vx, o.vy] = o.elan; } o.on = true; pose(o); s.nait?.(o);
  };
  const vit = o => Math.hypot(o.vx, o.vy), actif = o => !o.fini && (!o.on || o.tenu || (o.k === 'boule' ? vit(o) > (o.vie > 0.6 ? 90 : 25) : o.k === 'octave' ? !(o.vie > 0.6) : o.k === 'abeille' ? o.libre || !abeilles.some(q => q.vie > 0.45) : true));
  s.pas = dt => {
    dt *= VIF;
    for (const o of mal) { if ((!o.on || o.tenu) && !o.fini && s.t >= o.at && s.etat === 'cours') naitre(o); if (o.on && o.vie) { o.vie += dt; if ((o.k === 'meteore' || o.k === 'lave' || o.k === 'roc') && o.vie > 0.55) { o.on = false; o.fini = true; s.fin?.(o, 'poudre'); } } if (o.on && (o.y > SOL + 8 || o.x < -90 || o.x > 490 || o.y < -260)) { o.on = false; o.fini = true; s.fin?.(o, o.y > SOL ? 'lave' : 'loin'); } }
    for (const p of pep) { p.poids = 0; if (p.tenu && s.t >= 0.18 + (tab.pep[p.i].tard || 0)) { p.tenu = 0; p.im = 1 / p.m; s.lache?.(p); } if (p.on && (p.y > SOL - 12 || p.x < -20 || p.x > 420)) { perdu('chute', p, null); } }
    if (abeilles.length && s.t >= prochain) { carte(); prochain += 0.07; }
    m.pas(dt); s.t += dt;
    if (s.etat !== 'cours') return;
    if (lourd) for (const p of pep) { if (p.poids > ECRASE) { const o = mal.find(o => o.m > 100 && s.t - o.tape < 0.12); if (o) return perdu('ecrase', p, o); } }
    // Gagné dès que plus rien ne menace et que tout le monde tient en place ; `dur` n'est qu'un filet.
    const stable = pep.every(p => !p.tenu && vit(p) < 30) && !(planche && (planche.a * Math.sign(pep[0].x - planche.x) > 0.1 || Math.abs(planche.w) > 0.12)) && !(tr && abeilles.length && vit(tr) > 40);
    s.calme = stable && !mal.some(actif) ? s.calme + dt : 0;
    if (s.calme > 0.4 || stable && s.t > tab.dur) s.etat = 'ok'; else if (s.t > tab.dur + 4) perdu('chute', pep[0], null);
  };
  return s;
}

/* ---------- La partie ---------- */
const DUREE = 75, MAX = 3, EFFACE = 150, GENIE = 0.83;               // secondes de jeu (la joie n'en coûte pas), essais par tableau, hauteur où lever le doigt efface le trait, part du repère qui vaut l'étoile blanche
const VIOLET = '#7b62e0', ROUGE = '#e8321f', BRAISE = '#ff7a2b', JAUNE = '#ffc93a', VERT = '#7cc653', TERRE = '#d4935a', LILAS = '#8c9be8', NUIT = '#1b1035';
const MANQUE = { ecrase: 'Écrasé par ton trait !', abeille: 'Il reste un trou !', meteore: 'Couvre-le mieux !', roc: 'Couvre-le mieux !', lave: 'Bouche le volcan !', boule: 'Arrête la boule !', octave: 'Barre-lui la route !' };
export function journee(r) { return ['averse', ...r.shuffle(['abeilles', 'boulet']), ...r.shuffle(['chute', 'pente']), ...r.shuffle(['perchoir', 'bascule']), ...r.shuffle(['volcan', 'bourrasque']), ...r.shuffle(['duel', 'duo', 'saut'])].map(n => tableau(n, r)); }
export const gain = (tab, L, essai, i) => Math.round((100 + 200 * clamp((tab.encre - L) / (tab.encre - tab.par), 0, 1) + 120 * clamp((tab.par - L) / (tab.par * 0.5), 0, 1)) * [1, 0.5, 0.2][essai] * (essai === 2 ? 1 : 1 + 0.12 * i));   // suivre l'indice du 3e essai fait avancer, pas gagner
export function create(env) {
  const { fx, snd, view } = env, tabs = journee(env.rng);
  const g = { tabs, i: 0, tab: tabs[0], phase: 'trace', p: 0, t: 0, pts: null, ep: null, essai: 0, sauves: 0, score: 0, vu: 0, bilan: [], fantome: null, fin: '', gag: null, jauge: 1, coince: 0, file: false };
  let doigt = null, passif = false, avant = null, trotte = 0, dernier = 0, spr = null, clav = null, ref = null;   // clav : curseur au clavier, ref : dernier point du doigt virtuel
  const dire = (s, col = '#ffffff', size = 30, life = 1, y = 236) => { fx.p = fx.p.filter(q => q.k !== 2); fx.text(200, y, s, col, size, life); };   // une seule annonce à la fois
  const phase = n => { g.phase = n; g.p = 0; };
  /* ---------- Tracer ---------- */
  function debut(x, y) { const q = [x, y]; if (!degage(g.tab, q)) return; g.pts = [q]; g.pts.L = 0; g.coince = trotte = 0; snd.tap(); }
  function trace(x, y) {
    if (!g.pts) return; const a = g.pts.L; plume(g.tab, g.pts, x, y, g.tab.encre); const L = g.pts.L;
    if (L - trotte > 15) { trotte = L; const u = L / g.tab.encre; snd.noise(0.05, { v: 0.05, f: 900 + u * 2200 }); snd.tone(240 + 420 * u, 0.05, { v: 0.05 }); }
    if (L >= g.tab.encre && a < L) { snd.tone(200, 0.12, { type: 'square', v: 0.05, to: 120 }); env.vib(15); }
    const d = L < g.tab.encre ? ecart(cible(g.tab, x, y), g.pts.at(-1)) : 0; if (d > 25 && !g.coince) { snd.thud(0.15); env.vib(20); } g.coince = d > 25 ? d : 0;   // la plume bute : ça s'entend et ça se voit
  }
  function lance() {
    const pts = g.pts; g.pts = null; if (!pts) return;
    const non = pts.L < 34 ? pts.L > 12 && 'Trop court' : doigt?.[1] < EFFACE ? 'Effacé' : g.coince > 40 && 'Bloqué !';   // aucun de ces trois-là ne coûte un essai
    if (pts.L < 34 || non) { if (non) { fx.text(clamp(pts[0][0], 110, 290), clamp(pts[0][1] - 20, 180, 600), non, '#ffffff', 18, 0.8); snd.tone(300, 0.1, { v: 0.06, to: 200 }); } return; }
    g.L = pts.L; g.trace = pts; const ep = g.ep = epreuve(g.tab, pts); phase('sim'); snd.thud(0.22); snd.note(4, { v: 0.1 }); env.vib(12); const T = ep.trait; T.ne = 0; T.oeil = 0;
    ep.bruit = (c, d) => {
      const v = -c.v0; if (v < 70) return; const x = c.A.x + c.ax, y = c.A.y + c.ay; T.choc = 1;
      if (g.p - dernier < 0.045) return; dernier = g.p; const f = Math.min(1, v / 600);
      if (d && MAL[d.k]) { fx.burst(x, y, d.k === 'abeille' ? [JAUNE, '#ffffff'] : [JAUNE, BRAISE, '#ffffff'], 3 + f * 9 | 0, { sp: 90 + f * 240, r: 3 + f * 2 }); }
      if (d?.k === 'octave' && !d.boing) { d.boing = 1; fx.freeze(0.07); fx.shake(13); fx.ring(x, y, '#ffffff', 10, 90, 0.35, 10); snd.tone(130, 0.5, { type: 'triangle', v: 0.25, to: 520 }); snd.thud(0.5); env.vib([30, 20, 40]); }
      else if ((d?.k === 'boule' || d?.k === 'roc') && v > 160) { fx.shake(6); snd.thud(0.4); }
      else if (d?.k === 'abeille') { if (snd.ok?.('toc', 90) ?? true) snd.tone(700 + Math.random() * 300, 0.04, { type: 'triangle', v: 0.05 }); }
      else if (d && MAL[d.k]) { snd.pop(2 + f * 6); fx.shake(3 * f); }
      else if (v > 120) snd.thud(0.12 + 0.2 * f);
    };
    ep.nait = d => { if (d.k === 'meteore' || d.k === 'roc') snd.noise(0.35, { v: 0.05, f: 1800, to: 500 }); else if (d.k === 'lave') { snd.tone(120, 0.18, { v: 0.16, to: 300 }); fx.burst(d.x, d.y - 20, [BRAISE, JAUNE], 6, { sp: 130, up: 160 }); } else if (d.k === 'octave') { snd.thud(0.55); snd.noise(0.4, { v: 0.12, f: 700, to: 120 }); fx.shake(9); fx.burst(d.x + Math.sign(d.vx) * 26, d.y - 6, ['#ffffff', '#ffe9c0', JAUNE], 16, { sp: 220, r: 8, g: -60 }); env.vib(25); } else if (d.k === 'boule') snd.noise(1.1, { v: 0.05, f: 160, to: 260 }); else if (d.i % 2 === 0) snd.tone(210 + d.i * 12, 0.5, { type: 'sawtooth', v: 0.025, to: 260 }); };
    ep.fin = (d, ou) => { if (ou === 'poudre') { fx.burst(d.x, d.y, ['#a4583c', '#7b3b2e', '#ffb070'], 7, { sp: 90, r: 5 }); snd.noise(0.06, { v: 0.03, f: 700 }); } else if (ou === 'lave') plouf(d.x, d.k === 'octave' ? 1.6 : 0.8); };
    ep.lache = p => { fx.burst(p.x, p.y - 66, [ROUGE, '#ff9a8a', '#ffffff'], 14, { sp: 230, r: 5 }); snd.noise(0.06, { v: 0.2, f: 2400 }); snd.tone(900, 0.08, { v: 0.1, to: 200 }); };
  }
  const plouf = (x, k = 1) => { fx.burst(x, SOL, [BRAISE, JAUNE, ROUGE], 14 * k | 0, { sp: 210, r: 6, up: 200 * k, g: 620, life: 0.8 }); fx.ring(x, SOL, JAUNE, 6, 54 * k, 0.4, 7); snd.noise(0.3, { v: 0.12, f: 500, to: 1600 }); };
  /* ---------- Issue ---------- */
  function sauve() {
    phase('gagne'); g.or = g.L <= g.tab.par; const genie = !g.essai && g.L <= g.tab.par * GENIE; g.vite = 0; g.goutte = 0; const n = gain(g.tab, g.L, g.essai, g.i), k = 1 - g.L / g.tab.encre; g.score += n; g.n = n; g.sauves++; g.bilan.push(g.essai ? 1 : genie ? 4 : g.or ? 3 : 2);   // 0 raté, 1 rattrapé, 2 premier coup, 3 étoile, 4 étoile blanche
    g.gain = n; g.reste = k;
    const s = Math.min(8, g.sauves); [0, 2, 4].forEach((q, i) => snd.note(q + s, { at: i * 0.06, v: 0.14 })); if (g.or) snd.note(s + 7, { at: 0.2, d: 0.5, v: 0.12 }); if (genie) snd.note(s + 9, { at: 0.3, d: 0.6, v: 0.12 });
    dire((genie ? 'Trait de génie !  +' : ['+', '×½  +', 'Avec l’indice  +'][g.essai]) + nf(n), g.or ? JAUNE : '#ffffff', genie ? 25 : (g.essai === 2 ? 22 : 34) + 12 * clamp(k, 0, 1), 0.9); env.vib([15, 30, 15]);
    for (const p of g.ep.pep) { p.haut = 17; const q = g.ep.trait.p; for (let i = 0; i < q.length; i += 2) if (Math.abs(q[i] - p.x) < 20 && q[i + 1] < p.y) p.haut = Math.min(p.haut, Math.max(0, p.y - 22 - R - q[i + 1])); }   // la place qu'il a pour sauter de joie
    for (const p of g.ep.pep) fx.burst(p.x, p.y - 20, [JAUNE, VERT, '#ffffff', VIOLET], 12, { sp: 210, up: 120 });
  }
  function rate() {
    phase('rate'); g.vite = 0; const { cause, qui: p, coup: d, pep, trait: T } = g.ep, o = pep.find(q => q !== p), autre = o && Math.abs(T.x - p.x) > Math.abs(T.x - o.x) + 25, sens = Math.sign((d ? p.x - d.x : 0) || 1); p.on = false; p.fini = 1; g.gag = { cause, x: p.x, y: p.y, sens, p, t: 0 }; g.fantome = g.trace;
    fx.freeze(0.08); fx.shake(cause === 'octave' ? 16 : 9); dire(autre ? 'Et l’autre Pépin ?' : cause === 'chute' ? { bascule: 'Fais contrepoids !', chute: 'Il faut un pont !', saut: 'Il faut un pont !' }[g.tab.nom] || 'Poussé dans la lave !' : MANQUE[cause], '#ffffff', 22, 1.1, 216); env.vib([40, 30, 60]); snd.bad(); if (cause !== 'chute') { fx.ring(p.x, p.y, ROUGE, 8, 80, 0.45, 9); fx.burst(p.x, p.y, [ROUGE, '#ffffff', BRAISE], 14, { sp: 260 }); }
    if (cause === 'chute') plouf(p.x, 1.3); else if (cause === 'abeille') snd.tone(180, 0.7, { type: 'sine', v: 0.14, to: 620 }); else if (cause === 'octave') snd.tone(700, 0.35, { v: 0.12, to: 160 });
    g.essai++;
  }
  function suivant(passe) {
    if (passe) g.bilan.push(0);
    if (g.i === tabs.length - 1) return finir(true);
    avant = { tab: g.tab, ep: g.ep }; g.i++; g.tab = tabs[g.i]; g.essai = 0; g.fantome = null; g.ep = null; g.pts = null; phase('entree'); snd.noise(0.25, { v: 0.05, f: 500, to: 1500 });
  }
  function finir(tout) {
    if (g.fin) return; g.fin = tout ? 'tout' : 'temps'; g.pts = null; phase('fin'); const n = g.sauves, s = Math.max(0, DUREE - g.t) | 0, b = tout ? Math.round(s * 40 * g.bilan.filter(b => b > 1).length / tabs.length) : 0;   // se presser ne paie que si le premier coup est bon
    g.score += b; env.score(g.score);
    dire(n === tabs.length ? 'Tous sauvés !' : n ? n + ' sauvé' + (n > 1 ? 's' : '') + ' sur ' + tabs.length : 'Protège Pépin !', n > 3 ? JAUNE : '#ffffff', 30, 1.7, 300);
    if (b) fx.text(200, 344, '+' + nf(b), '#ffffff', 26, 1.7);
    if (n > 3) { snd.win(); env.feat?.(); for (let i = 0; i < 5; i++) fx.burst(60 + i * 70, 300 + (i % 2) * 60, [JAUNE, VERT, VIOLET, BRAISE], 14, { sp: 280, r: 5, up: 180, life: 1.1 }); } else if (n) snd.good(); else snd.bad(); env.end(1.6);
  }
  function pas(dt) {
    if (!g.fin && g.phase !== 'gagne') g.t += dt; g.p += dt; const ep = g.ep, r = DUREE - g.t;
    env.side(Math.max(0, Math.ceil(r)) + ' s', r <= 10);
    const but = g.phase === 'gagne' ? 0 : g.phase === 'sim' ? 1 - g.L / g.tab.encre : g.pts ? 1 - g.pts.L / g.tab.encre : 1; g.jauge += (but - g.jauge) * (1 - Math.exp(-dt * (g.phase === 'gagne' ? 9 : 18)));
    if (g.gag) g.gag.t += dt;
    if (ep) { ep.pas(dt); if (ep.trait) { ep.trait.choc = Math.max(0, (ep.trait.choc || 0) - dt * 5); ep.trait.oeil = Math.min(1, (ep.trait.oeil || 0) + dt * 5); } }
    switch (g.phase) {
      case 'entree': if (g.p >= 0.3) { avant = null; phase('trace'); } break;
      case 'trace': if (r <= 0) { if (g.pts && g.pts.L > 40) lance(); else finir(false); } break;
      case 'sim': if (ep.etat === 'ok') sauve(); else if (ep.etat === 'ko') rate(); break;
      case 'gagne': env.score(g.score - g.n * (1 - Math.min(1, g.p / 0.4))); if (g.p > g.goutte * 0.05 && g.goutte < 3 + g.reste * 7) snd.note(g.sauves + g.goutte++, { v: 0.06, d: 0.1 });   // l'encre qui reste coule dans le score
        if (g.p >= 0.5 || g.vite && g.p > 0.12) { env.score(g.score); if (r <= 0 && g.i < tabs.length - 1) finir(false); else suivant(); } break;
      case 'rate': if (g.p >= (g.vite ? 0.35 : g.gag.cause === 'octave' ? 1.1 : 0.9)) { g.gag = null; if (r <= 0) finir(false); else if (g.essai >= MAX) suivant(true); else { g.ep = null; phase('trace'); } } break;
    }
  }

  /* ---------- Dessin ---------- */
  const rond = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const ligne = (c, p, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); c.stroke(); };
  function dessins() {
    const roche = (r, a, b, w = 48) => sprite(w, (c, m) => { c.translate(m, m); const f = q => { c.beginPath(); for (let i = 0; i < 9; i++) { const u = i / 9 * TAU, k = r * (1 + 0.09 * Math.sin(i * 2.7)) + q; c.lineTo(Math.cos(u) * k, Math.sin(u) * k); } c.closePath(); c.fill(); }; c.fillStyle = dark(a, 0.5); f(1); c.save(); c.clip(); c.translate(-2.5, -3); c.fillStyle = a; f(0); rond(c, -4, -4, 3, b); rond(c, 5, 2, 2.4, dark(a, 0.3)); rond(c, -1, 6, 1.8, dark(a, 0.3)); c.restore(); });
    return {
      meteore: roche(12, '#a4452f', '#ffb27a'), lave: roche(10, '#ff6a2a', '#ffe07a'), roc: roche(18, '#7d4a63', '#d79ab0', 72),
      boule: sprite(80, (c, m) => { c.translate(m, m); c.fillStyle = ROUGE; for (let i = 0; i < 10; i++) { c.save(); c.rotate(i / 10 * TAU); c.beginPath(); c.moveTo(16, -6); c.lineTo(29, 0); c.lineTo(16, 6); c.fill(); c.restore(); } rond(c, 0, 0, 22, '#2b2352'); c.save(); c.beginPath(); c.arc(0, 0, 21, 0, TAU); c.clip(); rond(c, -4, -5, 19, '#4d4388'); rond(c, -9, -10, 5, '#9a90d8'); c.restore(); }),
      abeille: sprite(40, (c, m) => { c.translate(m, m); c.fillStyle = ROUGE; c.beginPath(); c.moveTo(-9, -3); c.lineTo(-16, 0); c.lineTo(-9, 3); c.fill(); c.fillStyle = NUIT; c.beginPath(); c.ellipse(0, 0, 11.4, 9.2, 0, 0, TAU); c.fill(); c.save(); c.beginPath(); c.ellipse(0, 0, 10, 8, 0, 0, TAU); c.clip(); c.fillStyle = JAUNE; c.fillRect(-12, -9, 24, 18); c.fillStyle = NUIT; c.fillRect(-6, -9, 3.6, 18); c.fillRect(0, -9, 3.6, 18); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-10, -7, 20, 2.6); c.restore(); rond(c, 6.4, -1.4, 3, '#ffffff'); rond(c, 7.2, -1, 1.5, NUIT); c.strokeStyle = NUIT; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(3.6, -5.6); c.lineTo(9.6, -3.4); c.stroke(); }),
    };
  }
  const image = (c, s, x, y, w, a = 0) => { c.save(); c.translate(x, y); c.rotate(a); c.drawImage(s, -w / 2, -w / 2, w, w); c.restore(); };
  // Le ciel change tous les trois tableaux : matin, midi, couchant, nuit claire.
  const CIELS = [['#fff1c9', '#ffe2a0', '#ffebb8', '#f7d489', '#fbe0a0', '#f3cf85', '#ead09a'], ['#c9edf6', '#a5dbec', '#b8e5f2', '#8acbe2', '#b4e2cd', '#94d0b1', '#9ccfe0'], ['#ffd6b3', '#ffb887', '#ffc79e', '#f59c70', '#fbbb96', '#ee9f80', '#eaa888'], ['#d6cdf6', '#b9abea', '#c8bcf0', '#9f8ede', '#cbb0e6', '#b795d6', '#ab9ce2']];
  function ciel(c, t) {
    const { x0, y0, x1, y1 } = view, e = g.phase === 'entree' ? Math.round(ease(Math.min(1, g.p / 0.3)) * 12) / 12 : 1, A = CIELS[Math.max(0, g.i - 1) / 3 | 0], B = CIELS[g.i / 3 | 0], P = A === B ? B : B.map((k, i) => mix(A[i], k, e));
    c.fillStyle = P[0]; c.fillRect(x0, y0, x1 - x0, y1 - y0); const d = (g.i + e - 1) * 26, X = 306 - d * 0.35;
    rond(c, X, 262, 86, P[1]); c.save(); c.beginPath(); c.arc(X, 262, 86, 0, TAU); c.clip(); rond(c, X - 16, 246, 82, P[2]); rond(c, X - 36, 226, 13, P[1]); rond(c, X + 12, 290, 19, P[1]); c.restore();   // planète à anneau, collines, puis un mobile d'enfant pendu en haut
    c.strokeStyle = P[3]; c.lineWidth = 9; c.beginPath(); c.ellipse(X, 262, 132, 27, -0.28, -0.25, Math.PI + 0.25); c.stroke();
    for (const [k, base, col, amp, l] of [[0.6, 470, P[4], 40, 150], [1.1, 552, P[5], 30, 104]]) { c.fillStyle = col; c.beginPath(); c.moveTo(x0, y1); for (let x = x0; x <= x1 + 12; x += 12) c.lineTo(x, base - Math.sin((x + d * k * 3) / l * 2.1) * amp - Math.sin((x + d * k * 3) / l * 5.3 + 1) * amp * 0.3); c.lineTo(x1, y1); c.fill(); }
    for (let i = 0; i < 3; i++) { const x = x0 - 60 + ((i * 190 + t * (5 + i * 2) - d * 1.4) % (x1 - x0 + 130) + (x1 - x0 + 130)) % (x1 - x0 + 130), y = 205 + i * 92; c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(x, y, 34, 11, 0, 0, TAU); c.ellipse(x - 10, y - 8, 16, 12, 0, 0, TAU); c.ellipse(x + 11, y - 6, 13, 9, 0, 0, TAU); c.fill(); }
    for (let i = 0; i < 6; i++) { const x = 22 + i * 71, l = 128 + (i * 53 % 70), a = Math.sin(t * 0.8 + i * 1.9) * 0.05, X = x + Math.sin(a) * 260, Y = l; c.strokeStyle = P[6]; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y0); c.lineTo(X, Y); c.stroke(); c.save(); c.translate(X, Y + 7); c.rotate(a * 5); c.fillStyle = i % 2 ? '#f5c96b' : P[3]; c.beginPath(); if (i % 2) for (let k = 0; k < 10; k++) { const q = k / 10 * TAU - Math.PI / 2, r = k % 2 ? 4.6 : 10; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); } else { c.arc(0, 0, 9, 0.6, 5.2); c.arc(4.4, -2.5, 6.6, 4.9, 0.9, true); } c.fill(); c.restore(); }
  }
  function ile(c, q, terr) {
    const f = () => { c.beginPath(); q.p.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };
    if (q.st === 'pilier') {
      const w = q.x1 - q.x0, h = q.y1 - q.y0, n = Math.max(1, Math.round(h / 34)); c.fillStyle = dark(LILAS, 0.36); c.beginPath(); c.roundRect(q.x0, q.y0, w, h + 3, 5); c.fill();
      for (let i = 0; i < n; i++) { const y = q.y0 + h * i / n; c.fillStyle = i % 2 ? '#a7b4f3' : LILAS; c.beginPath(); c.roundRect(q.x0, y, w - w * 0.2, h / n - (i < n - 1 ? 2 : 0), 4); c.fill(); }
      c.fillStyle = '#d3dbff'; c.beginPath(); c.roundRect(q.x0, q.y0, w, 6, 3); c.fill(); return;
    }
    if (q.st === 'pivot') { c.lineJoin = 'round'; f(); c.fillStyle = dark(LILAS, 0.36); c.fill(); c.save(); c.clip(); c.translate(-9, 0); f(); c.fillStyle = LILAS; c.fill(); c.restore(); return; }
    const vol = q.st === 'cratere', col = vol ? '#b0563f' : TERRE; f(); c.fillStyle = col; c.fill(); c.save(); c.clip();
    if (!terr.some(o => o !== q && o.st === 'terre' && Math.abs(o.x0 - q.x1) < 2)) { c.fillStyle = dark(col, 0.26); c.fillRect(q.x1 - 12, q.y0 - 4, 14, q.y1 - q.y0); } c.fillStyle = dark(col, 0.12); c.fillRect(q.x0, SOL - 34, q.x1 - q.x0, 90);
    if (vol) { c.fillStyle = light(col, 0.25); c.fillRect(q.x0, q.y0, (q.x1 - q.x0) * 0.35, 60); c.restore(); return; }
    for (let i = 0, x = q.x0 + 20; x < q.x1 - 16; x += 37, i++) { c.fillStyle = i % 2 ? light(col, 0.22) : dark(col, 0.16); c.beginPath(); c.ellipse(x, q.y0 + 62 + (i * 47 % 74), 8 - i % 3, 5, 0.3, 0, TAU); c.fill(); }
    for (let i = 0; i < q.p.length; i++) if (q.ny[i] < -0.5) {                     // herbe sur chaque dessus
      const [ax, ay] = q.p[i], [bx, by] = q.p[(i + 1) % q.p.length], n = Math.max(2, Math.round(q.lg[i] / 13)); c.fillStyle = c.strokeStyle = dark(VERT, 0.2); c.lineWidth = 26; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
      c.beginPath(); for (let k = 0; k <= n; k++) { const x = lerp(ax, bx, k / n), y = lerp(ay, by, k / n) + 13; c.moveTo(x + 7, y); c.arc(x, y, 7 - k % 2 * 1.5, 0, TAU); } c.fill(); c.strokeStyle = VERT; c.lineWidth = 20; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.strokeStyle = '#a8e07c'; c.lineWidth = 9; c.stroke();
    }
    c.restore();
  }
  function lave(c, t) {
    const { x0, x1, y1 } = view, f = (o, a) => { c.beginPath(); c.moveTo(x0, y1); for (let x = x0; x <= x1 + 10; x += 10) c.lineTo(x, SOL + o + Math.sin(x / 26 + t * 1.6 + o) * a + Math.sin(x / 11 - t * 2.1) * a * 0.3); c.lineTo(x1, y1); c.fill(); };
    c.fillStyle = JAUNE; f(0, 3.4); c.fillStyle = BRAISE; f(7, 3.4); c.fillStyle = ROUGE; f(22, 4); c.fillStyle = '#c9241f'; f(52, 5); c.fillStyle = '#a01b28'; f(92, 6);
    for (let i = 0; i < 7; i++) { const u = (t * 0.45 + i * 0.37) % 1, x = x0 + (i * 0.618 % 1) * (x1 - x0); c.fillStyle = JAUNE; c.globalAlpha = 1 - u; c.beginPath(); c.ellipse(x, SOL + 26 - u * 18 + (i % 3) * 14, 3 + u * 5, 2 + u * 4, 0, 0, TAU); c.fill(); } c.globalAlpha = 1;
  }
  function pointille(c, p, col, w, t, d = 9) { c.setLineDash([1, d]); c.lineDashOffset = -t * 22; ligne(c, p, w, col); c.setLineDash([]); }
  function trajet(c, o, t) {                            // la menace montre où elle va, avant que le trait parte
    const p = []; for (let u = 0; u < 1.9; u += 0.05) { const y = o.y + o.vy * u + G * u * u / 2; p.push([o.x + o.vx * u, y]); if (g.tab.pep.some(q => Math.hypot(o.x + o.vx * u - q.x, y - q.y) < 30)) break; }
    if (p.length > 2) pointille(c, p, 'rgba(232,50,31,.55)', 4.5, t, 11);
  }
  function flamme(c, x, y, r, vx, vy, t) { const v = Math.hypot(vx, vy); if (v < 120) return; const a = Math.atan2(-vy, -vx), l = Math.min(40, v * 0.06); c.save(); c.translate(x, y); c.rotate(a); for (const [k, col] of [[1, BRAISE], [0.6, JAUNE]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, -r * k); c.quadraticCurveTo(l * 0.7, -r * 0.5 * k, (l + r + Math.sin(t * 40) * 5) * k, 0); c.quadraticCurveTo(l * 0.7, r * 0.5 * k, 0, r * k); c.fill(); } c.restore(); }
  function menace(c, o, t, vrai) {
    const { x, y } = o;
    if (o.k === 'meteore' || o.k === 'lave' || o.k === 'roc') { if (vrai) flamme(c, x, y, o.r - 1 || 11, o.vx, o.vy, t); const q = o.vie > 0.4 ? 1 - (o.vie - 0.4) * 4 : 1; image(c, spr[o.k], x, y + (vrai ? 0 : Math.sin(t * 5 + x) * 2.5), (o.k === 'roc' ? 72 : 48) * q, vrai ? o.a : Math.sin(t * 3 + x) * 0.15); }
    else if (o.k === 'boule') image(c, spr.boule, x, y, 80, vrai ? o.a : Math.sin(t * 7) * 0.05);
    else if (o.k === 'abeille') { const s = Math.sign(o.vx || (g.tab.mir ? -1 : 1)); c.save(); c.translate(x, y + Math.sin(t * 13 + o.i) * 1.5); c.scale(s, 1); c.fillStyle = 'rgba(255,255,255,.85)'; for (const q of [-1, 1]) { c.save(); c.translate(-1, -6); c.rotate(q * 0.5 + Math.sin(t * 60 + o.i) * 0.5); c.beginPath(); c.ellipse(0, -6, 4.4, 8, 0, 0, TAU); c.fill(); c.restore(); } c.drawImage(spr.abeille, -20, -20, 40, 40); c.restore(); }
    else if (o.k === 'octave') { if (!o.boing) flamme(c, x, y, 16, o.vx, o.vy, t); c.save(); c.translate(x, y); c.rotate(o.boing ? o.vie * 16 : Math.atan2(o.vy, Math.abs(o.vx)) * Math.sign(o.vx) * 0.6); c.scale(0.55, 0.55); octave(c, { mood: o.boing ? 'effort' : 'grogne', t, col: o.cousin ? '#a35be0' : '#ff5d73', look: Math.sign(o.vx), arms: i => { const q = i < 3 ? -1 : 1, k = i % 3; return [q * (20 + k * 10) - Math.sign(o.vx) * 26, 34 - k * 8 + Math.sin(t * 20 + i) * 4]; } }); c.restore(); }
  }
  function traitDessine(c, p, o, t) {                   // un gros boudin d'encre, avec deux yeux dès qu'il prend vie
    ligne(c, p, 2 * R + 2.4, NUIT); ligne(c, p, 2 * R - 1, '#4c33a0'); c.save(); c.translate(-1, -1.6); ligne(c, p, 2.6, '#a693f5'); c.restore();
    if (!o) return; const k = back(clamp(o.oeil, 0, 1)), m = p.length >> 1, q = p[m], h = p[Math.min(m + 2, p.length - 1)], b = p[Math.max(0, m - 2)]; let a = Math.atan2(h[1] - b[1], h[0] - b[0]); if (Math.cos(a) < 0) a += Math.PI;
    c.save(); c.translate(q[0], q[1]); c.rotate(a); c.scale(k, k); const serre = o.choc > 0.25 || g.phase === 'sim' && Math.sin(t * 2.2) > 0.97;
    for (const s of [-1, 1]) { rond(c, s * 7.5, -3, 7, NUIT); rond(c, s * 7.5, -3, 5.6, '#ffffff'); if (serre) { c.strokeStyle = NUIT; c.lineWidth = 2.4; c.beginPath(); c.moveTo(s * 11, -6.5); c.lineTo(s * 5, -3); c.lineTo(s * 11, 0.5); c.stroke(); } else rond(c, s * 7.5 + Math.sin(t * 1.7) * 1.6, g.phase === 'gagne' ? -4 : -4.6, 2.7, NUIT); }
    c.restore();
  }
  function bonhomme(c, x, y, t, o) { c.save(); c.translate(x, y); c.scale(o.sx || 1, o.sy || 1); c.rotate(o.a || 0); pepin(c, { mood: o.mood, flap: o.flap || 0, t, suit: o.suit || '#ff7a1a' }); c.restore(); }
  function gag(c, t) {                                  // cinq façons de rater
    const q = g.gag, u = q.t, { x, y, sens } = q;
    if (q.cause === 'chute') { const v = Math.max(0, u - 0.16), Y = SOL - 860 * v + 300 * v * v; if (u > 0.16) { for (let i = 1; i < 7; i++) rond(c, x + sens * v * 60 + Math.sin(i * 5 + t * 30) * 4, Y + 18 + i * 15, 9 - i, i < 3 ? BRAISE : '#8c7a86'); bonhomme(c, x + sens * v * 60, Y, t, { mood: 'peur', flap: 1, a: Math.sin(t * 40) * 0.12 }); } }
    else if (q.cause === 'abeille') { const k = 1 + ease(Math.min(1, u / 0.35)) * 0.95 + Math.sin(t * 30) * 0.03; bonhomme(c, x + Math.sin(u * 9) * 10, y - 240 * u * u, t, { mood: 'ko', sx: k, sy: k, a: Math.sin(u * 7) * 0.3, suit: '#ff4d6a' }); }
    else if (q.cause === 'boule' || q.cause === 'ecrase') { const k = u < 0.12 ? lerp(1, 0.2, u / 0.12) : 0.2 + 0.07 * Math.sin(u * 30) * Math.exp(-u * 4), v = Math.max(0, u - 0.3); bonhomme(c, x + Math.sin(v * 9) * 26, y + HP * (1 - k) - 300 * v, t, { mood: 'ko', sx: 1.75 - k * 0.75, sy: k, a: Math.sin(v * 9 + 1) * 0.5 * Math.min(1, v * 5) }); }   // une crêpe, qui s'envole en feuille morte
    else if (q.cause !== 'octave') { bonhomme(c, x + sens * 190 * u, y - 430 * u + 900 * u * u, t, { mood: 'ko', a: sens * u * 11, suit: '#5a4a52' }); }
  }
  function vitre(c, t) {                                // projeté contre l'écran, puis il glisse
    const u = g.gag.t, k = Math.min(1, u / 0.3), s = lerp(1, 6.2, k * k), X = lerp(g.gag.x, 200, k), Y = lerp(g.gag.y, 330, k) + Math.max(0, u - 0.62) ** 2 * 900, plat = u > 0.3 ? 1 + 0.16 * Math.cos((u - 0.3) * 38) * Math.exp(-(u - 0.3) * 9) : 1;
    if (u > 0.3 && !g.gag.clac) { g.gag.clac = 1; fx.shake(18); snd.thud(0.6); snd.noise(0.2, { v: 0.15, f: 2200, to: 700 }); env.vib(60); }
    if (u > 0.3) { c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, r = 150 + (i * 37 % 60); c.moveTo(200 + Math.cos(a) * 118, 330 + Math.sin(a) * 118); c.lineTo(200 + Math.cos(a + 0.12) * r, 330 + Math.sin(a + 0.12) * r); } c.stroke(); }
    bonhomme(c, X, Y, t, { mood: 'ko', sx: s * plat, sy: s * (2 - plat), a: (1 - k) * g.gag.sens * 6, flap: 0.7 });
  }
  function scene(c, t, tab, ep, prev) {
    const trace = !ep, dir = tab.mir ? -1 : 1, joie = g.phase === 'gagne' || prev || g.fin === 'tout' && g.ep?.etat === 'ok';
    if (tab.cratere) { const [x, l, y] = tab.cratere; c.fillStyle = '#7a2f2a'; c.fillRect(x - l - 1, y - 27, 2 * l + 2, FOND - y + 27); c.fillStyle = BRAISE; c.beginPath(); c.moveTo(x - l, FOND); for (let i = 0; i <= 8; i++) c.lineTo(x - l + i * l / 4, y + 44 + Math.sin(t * 6 + i * 1.3) * 4); c.lineTo(x + l, FOND); c.fill(); }
    if (tab.canons) tab.canons.forEach(([x, y, dir, at], n) => { const tir = ep && ep.t > at ? Math.max(0, 1 - (ep.t - at) * 5) : 0; c.save(); c.translate(x - dir * tir * 14, y); c.scale(dir, 1); c.rotate(-0.1); c.fillStyle = dark('#4d4388', 0.4); c.beginPath(); c.roundRect(-34, -20, 64, 44, 14); c.fill(); c.fillStyle = '#4d4388'; c.beginPath(); c.roundRect(-34, -20, 64, 34, 14); c.fill(); c.fillStyle = ROUGE; c.beginPath(); c.roundRect(22, -25, 13, 53, 5); c.fill(); c.fillStyle = '#8a7fd0'; c.beginPath(); c.roundRect(-24, -14, 40, 7, 3.5); c.fill(); c.rotate(0.1); rond(c, -8, 22, 13, NUIT); rond(c, -8, 22, 8, JAUNE); rond(c, -8, 22, 3, NUIT); if (!ep || ep.t < at) { c.translate(40, -8 + Math.sin(t * 3) * 1.5); c.scale(0.56, 0.56); octave(c, { mood: ep ? 'effort' : 'grogne', t, look: 1, col: n ? '#a35be0' : '#ff5d73', arms: i => [-22 - (i % 3) * 6, -18 + i * 13] }); } c.restore(); });
    for (const q of tab.terr) ile(c, q, tab.terr);
    for (const [x, y] of tab.ruches || []) { c.strokeStyle = '#a9743c'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, view.y0); c.lineTo(x, y - 30); c.stroke(); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#f0a92e' : '#ffc34d'; c.beginPath(); c.ellipse(x, y - 24 + i * 14, [17, 27, 28, 19][i], 11, 0, 0, TAU); c.fill(); } rond(c, x + (x < 200 ? 4 : -4), y + 4, 9, NUIT); }
    if (tab.planche) { const b = ep?.planche, x = b?.x ?? tab.planche.x, y = b?.y ?? tab.planche.y, lg = tab.planche.lg; c.save(); c.translate(x, y); c.rotate(b?.a || 0); c.fillStyle = dark('#e8a050', 0.4); c.beginPath(); c.roundRect(-lg - 5, -5, 2 * lg + 10, 11, 5); c.fill(); c.fillStyle = '#f2b060'; c.beginPath(); c.roundRect(-lg - 5, -5, 2 * lg + 10, 7, 3.5); c.fill(); for (let i = -4; i <= 4; i++) { c.fillStyle = '#c67f38'; c.fillRect(i * 27 - 1, -4, 2, 6); } c.restore(); rond(c, tab.planche.x, tab.planche.y, 7, dark(LILAS, 0.4)); rond(c, tab.planche.x, tab.planche.y, 4, '#ffffff'); if (!ep) { c.fillStyle = ROUGE; c.beginPath(); c.roundRect(tab.planche.x + dir * 36 - 5, tab.planche.y + 6, 10, 18, 3); c.fill(); rond(c, tab.planche.x + dir * 36, tab.planche.y + 25, 6, ROUGE); } }
    if (trace && !prev) {
      for (const o of tab.mal) if (o.k === 'octave' || o.k === 'lave' && o.at < 0.5 || tab.nom === 'bourrasque' && o === tab.mal[0]) trajet(c, o, t);
      if (tab.pep[0].ballon) { for (const p of tab.pep) pointille(c, [[p.x, p.y + 34], [p.x, SOL - 24]], 'rgba(232,50,31,.55)', 4.5, t, 11); }
      if (tab.nom === 'bascule') { const p = tab.pep[0], q = []; for (let i = 0; i < 8; i++) q.push([p.x + dir * (34 - i * i * 0.5), p.y + i * 13]); pointille(c, q, 'rgba(232,50,31,.55)', 4.5, t, 11); }
      if (g.fantome) { c.globalAlpha = 0.3; ligne(c, g.fantome, 2 * R, VIOLET); c.globalAlpha = 1; }
      if (g.essai === MAX - 1) { ligne(c, tab.sol, 14, '#ffffff'); c.setLineDash([9, 13]); c.lineDashOffset = -t * 26; ligne(c, tab.sol, 6.5, VIOLET); c.setLineDash([]); }
      for (const o of tab.mal) if (o.k !== 'octave' && o.k !== 'lave') menace(c, o.k === 'abeille' ? { ...o, x: o.x + Math.sin(t * 2 + o.i * 2) * 16, y: o.y + Math.cos(t * 2.6 + o.i) * 12, vx: Math.cos(t * 2 + o.i * 2) } : o, t, false);
    }
    const L = ep ? ep.pep : tab.pep; L.forEach((p, i) => {
      if (ep && p.fini) return; const suit = i ? '#2f8fe0' : '#ff7a1a', haut = p.haut ?? 0, saut = joie && !prev ? Math.abs(Math.sin(g.p * 9 + i)) * haut : 0;
      if (tab.pep[i].ballon && (!ep || p.tenu)) { const b = Math.sin(t * 2) * 4; c.strokeStyle = '#8c6a4a'; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x + 12, p.y + b - 8); c.lineTo(p.x, p.y + b - 48); c.stroke(); c.fillStyle = dark(ROUGE, 0.25); c.beginPath(); c.ellipse(p.x, p.y + b - 70, 21, 25, 0, 0, TAU); c.fill(); c.fillStyle = '#ff5a45'; c.beginPath(); c.ellipse(p.x - 3, p.y + b - 73, 17, 20, 0, 0, TAU); c.fill(); rond(c, p.x - 9, p.y + b - 81, 4.5, '#ffc0b5'); bonhomme(c, p.x, p.y + b, t, { mood: ep ? 'peur' : 'ok', flap: 0.8, suit }); return; }
      const danger = ep && !joie, y = p.y - 1; c.fillStyle = 'rgba(20,10,46,.18)'; if (!ep || p.vy < 60) { c.beginPath(); c.ellipse(p.x + 3, p.y + HP, 15, 3.6, 0, 0, TAU); c.fill(); }
      bonhomme(c, p.x, y - saut, t, { mood: joie ? 'joie' : danger || tab.nom === 'bascule' ? 'peur' : 'ok', flap: joie ? 1 : danger ? 0.5 + 0.5 * Math.sin(t * 20) : 0, suit, a: joie ? Math.sin(g.p * (haut < 8 ? 22 : 9)) * (haut < 8 ? 0.2 : 0.12) : 0 });
    });
    if (ep) {
      if (ep.trait) { const p = ep.trait.p, q = []; for (let i = 0; i < p.length; i += 2) q.push([p[i], p[i + 1]]); traitDessine(c, q, ep.trait, t); }
      for (const o of ep.mal) if (o.tenu) continue; else if (o.on) menace(c, o, t, true); else if (!o.fini && ep.etat === 'cours' && o.k !== 'octave' && o.k !== 'lave') menace(c, o, t, false);
    }
  }
  const etoile = (c, x, y, r) => { const f = (k, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, q = i % 2 ? k * 0.52 : k; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }; f(r + 2.6, NUIT); f(r, JAUNE); };
  function jauge(c, t) {
    const x = 118, y = 96, w = 176, h = 17, k = clamp(g.jauge, 0, 1), bas = g.phase !== 'gagne' && k < 1 - g.tab.par / g.tab.encre - 0.01;   // rouge une fois l'étoile dépassée
    c.fillStyle = 'rgba(27,16,53,.88)'; c.beginPath(); c.roundRect(x - 5, y - 5, w + 10, h + 10, 14); c.fill();
    if (k > 0.02) { c.fillStyle = bas ? '#ff7d6b' : '#8f78f0'; c.beginPath(); c.roundRect(x, y, Math.max(h, w * k), h, h / 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.roundRect(x + 7, y + 3.5, Math.max(2, w * k - 14), 3.6, 1.8); c.fill(); }
    const m = x + w * (1 - g.tab.par / g.tab.encre); c.fillStyle = JAUNE; etoile(c, m, y + h / 2, g.phase === 'gagne' && g.or ? 11 + 7 * Math.sin(Math.min(1, g.p / 0.35) * Math.PI) : 7);   // repère d'or : la solution connue
    if (g.phase === 'trace' || g.phase === 'sim' || g.phase === 'entree') label(c, '+' + nf(gain(g.tab, g.phase === 'sim' ? g.L : g.pts?.L || 0, g.essai, g.i)), 331, y + h / 2 + 1, 17, bas ? '#ffb3a6' : JAUNE);   // ce que vaut le trait, qui fond à mesure qu'on trace
    if (g.phase === 'gagne') for (let i = 0; i < 3 + g.reste * 7; i++) { const u = clamp(g.p / 0.28 - i * 0.12, 0, 1); if (u > 0 && u < 1) rond(c, lerp(x + w * Math.max(0.1, g.jauge), 200, u) + Math.sin(u * 3.1) * 18, lerp(y, 34, ease(u)), 6 - u * 2, '#8f78f0'); }
    c.save(); c.translate(x - 17, y + 9); c.scale(1 + (bas ? Math.sin(t * 12) * 0.08 : 0), 1); c.fillStyle = NUIT; for (const [r, col] of [[12, NUIT], [9, '#8f78f0']]) { c.fillStyle = col; c.beginPath(); c.arc(0, 3, r, 0, Math.PI); c.quadraticCurveTo(-r * 0.9, -r * 0.6, 0, -r * 1.5); c.quadraticCurveTo(r * 0.9, -r * 0.6, r, 3); c.fill(); } c.restore();
    for (let i = 0; i < tabs.length; i++) { const X = 200 + (i - (tabs.length - 1) / 2) * 17, Y = 137, b = g.bilan[i]; rond(c, X, Y, i === g.i && b === undefined ? 8.5 : 7, NUIT); if (b === undefined) rond(c, X, Y, i === g.i ? 5.5 : 4, i === g.i ? '#ffffff' : '#6d6296'); else if (b === 0) { c.strokeStyle = '#ff7d6b'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(X - 3, Y - 3); c.lineTo(X + 3, Y + 3); c.moveTo(X + 3, Y - 3); c.lineTo(X - 3, Y + 3); c.stroke(); } else if (b > 2) { etoile(c, X, Y, b === 4 ? 8.5 : 6.5); if (b === 4) rond(c, X, Y, 2.8, '#ffffff'); } else { rond(c, X, Y, 4.8, VERT); if (b === 1) rond(c, X, Y, 2.4, NUIT); } }   // ce qu'il reste à améliorer : croix, anneau, pastille pleine, étoile, étoile blanche   
  }
  function parade(c, t) {                               // les rescapés dansent sur le dernier trait, qui sort de la lave
    const n = g.sauves, w = 13 + n * 14, u = back(Math.min(1, g.p / 0.45)), Y = x => lerp(790, 636, u) + Math.sin(x / 40 + t * 5) * 3; if (!n) return;
    for (let i = 0; i < n; i++) { const x = 200 + (i - (n - 1) / 2) * 28; bonhomme(c, x, Y(x) - R - HP - Math.abs(Math.sin(t * 7 - i * 0.55)) * 15, t, { mood: 'joie', flap: 0.8 + 0.2 * Math.sin(t * 14 + i), suit: ['#ff7a1a', '#2f8fe0', VERT, VIOLET][i % 4], a: Math.sin(t * 7 + i) * 0.1 }); }
    traitDessine(c, Array.from({ length: 21 }, (_, i) => { const x = 200 - w + i * w / 10; return [x, Y(x)]; }), { oeil: 1, choc: 0 }, t);
  }
  function crayon(c, [x, y]) { c.save(); c.translate(x, y); c.rotate(0.62); c.fillStyle = NUIT; c.beginPath(); c.roundRect(-9, -72, 18, 56, 5); c.moveTo(-9, -18); c.lineTo(0, 1); c.lineTo(9, -18); c.fill(); c.fillStyle = '#ffd98a'; c.beginPath(); c.moveTo(-6.5, -18); c.lineTo(0, -3); c.lineTo(6.5, -18); c.fill(); c.fillStyle = JAUNE; c.fillRect(-6.5, -58, 13, 41); c.fillStyle = '#ffe38f'; c.fillRect(-6.5, -58, 4.5, 41); c.fillStyle = '#ff6f7d'; c.beginPath(); c.roundRect(-6.5, -69, 13, 11, 3); c.fill(); rond(c, 0, -4, 2.6, NUIT); c.restore(); }

  return {
    g, hint: [200, tabs[0].terr[1].y0 - 34],
    down(x, y) {
      if (x === 200 && y === 432) { clav ||= [200, 330]; ref = [x, y]; return; }   // doigt virtuel des flèches : il déplace le curseur, Espace pose puis lance
      clav = null; doigt = [x, y]; passif = g.phase === 'sim'; if (g.phase === 'gagne' || g.phase === 'rate') g.vite = 1; if (g.phase === 'trace' && !g.fin) debut(x, y);
    },
    move(x, y) {
      if (ref) { clav = [clamp(clav[0] + x - ref[0], 8, 392), clamp(clav[1] + y - ref[1], 110, SOL - 12)]; ref = [x, y]; if (g.phase === 'trace' && g.pts) trace(...clav); return; }
      if (!doigt) return; const d = doigt; doigt = [x, y]; if (g.phase === 'trace' && !passif && !g.fin) { if (!g.pts) debut(...d); trace(x, y); }   // le doigt qui accélérait ne trace pas sans avoir été relevé
    },
    up(x, y) { if (ref) { ref = null; return; } if (doigt) doigt = [x, y]; if (doigt && g.phase === 'trace' && g.pts) { trace(x, y); lance(); } doigt = null; },
    key(k) { if (k !== ' ') return false; clav ||= [200, 330]; if (g.phase === 'gagne') g.vite = 1; else if (g.phase === 'trace' && !g.fin) g.pts ? lance() : debut(...clav); return true; },
    cancel() { doigt = ref = null; g.pts = null; },
    update(dt) { pas(dt); if (g.file = g.phase === 'sim' && !!doigt) pas(dt); },   // doigt posé : tout va deux fois plus vite, le chrono aussi, donc sans avantage
    draw(c, t) {
      spr ||= dessins(); ciel(c, t); const u = g.phase === 'entree' ? ease(Math.min(1, g.p / 0.3)) : 1, w = view.x1 - view.x0 + 20;
      if (avant && u < 1) { c.save(); c.translate(-u * w, 0); scene(c, t, avant.tab, avant.ep, true); c.restore(); }
      c.save(); c.translate((1 - u) * w, 0); scene(c, t, g.tab, g.ep, false); c.restore();
      if (g.pts?.length > 1) traitDessine(c, g.pts, null, t);
      if (g.gag && g.gag.cause !== 'octave') gag(c, t);
      lave(c, t);
      if (g.pts) { const p = g.pts.at(-1), b = g.coince ? Math.sin(t * 60) * 2 : 0; if (g.coince) pointille(c, [p, clav || doigt || p], ROUGE, 5, t, 11); crayon(c, [p[0] + b, p[1]]); if (!clav && doigt?.[1] < EFFACE) label(c, 'Lâche pour effacer', 200, 176, 18); }
      else if (clav && g.phase === 'trace') { crayon(c, clav); label(c, 'Espace', clav[0], clav[1] + 22, 14); }
      jauge(c, t); if (g.phase === 'fin') parade(c, t);
      if (g.phase === 'sim' && (g.file || g.i < 3 && g.p > 0.35)) label(c, g.file ? '×2' : 'Garde le doigt posé : ×2', 200, 692, g.file ? 30 : 16);
      if (g.gag?.cause === 'octave') vitre(c, t);
    },
  };
}
