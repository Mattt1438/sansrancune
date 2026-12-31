// Golf de cratère : un mini-golf d'îles flottantes, des planètes qui dévient la balle, 75 secondes.
import { W, TAU, STEP, clamp, back, ease, light, dark, mix, label, nf, rng } from '../core.js';
import { pepin, octave } from '../perso.js';

const BR = 8, CR = 50, KERB = 6;                                   // balle, entonnoir du trou, demi-largeur des bordures
const PULL = 130, V0 = 190, V1 = 1150, vit = p => V0 + V1 * p;      // recul du doigt, vitesse au départ
const SEUIL = 400, SAUT = 650, ROUGE = 0.75;                    // plus vite, la balle survole le trou, puis saute une bordure crème ; jauge rouge
const SLOW = 60;                                                   // sous cette vitesse, on peut déjà rejouer

/* ---------- Les trous : des gabarits dessinés à la main, trois variantes chacun, plus le miroir ----------
   p : îles (polygones), vide : côtés sans bordure [île, côté], pl : planètes [x, y, rayon, portée, force], sa : sable [x, y, rx, ry],
   mu : murets, po : paire de portails, oc : Octave, ba : barre tournante [x, y, demi-longueur, vitesse], va : trou mobile, or : trou en orbite,
   large : entonnoir, vitesse admise et attraction du trou, rouge : toutes les bordures sont hautes, la balle ne saute pas */
const cut = (x0, y0, x1, y1, q = 34) => [[x0 + q, y0], [x1 - q, y0], [x1, y0 + q], [x1, y1 - q], [x1 - q, y1], [x0 + q, y1], [x0, y1 - q], [x0, y0 + q]];
const arc = (cx, cy, r, a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; });
const miroir = (oui, q) => oui ? q.map(([x, y]) => [W - x, y]) : q;
export const TROUS = {
  depart: v => ({ large: [90, 1400, 2.5], rouge: true, p: [[...arc(200, 234, 109, 148, 392, 14), [274, 330], [274, 566], [246, 594], [154, 594], [126, 566], [126, 330]]], tee: [200, 530], cup: [[200, 206], [228, 212], [174, 216]][v] }),
  virage: v => ({ p: [miroir(v === 1, [[94, 124], [208, 124], [246, 162], [252, 262], ...arc(240, 396, 124, -56, 60), [296, 540], [296, 640], [268, 668], [120, 668], [92, 640], [92, 540], [56, 470], [56, 162]])], tee: [[250, 596], [150, 596], [230, 596]][v], cup: [[136, 206], [264, 206], [126, 220]][v], pl: [[[262, 396, 30, 120, 2300], [140, 410, 30, 120, 2300], [250, 380, 34, 124, 2300]][v]] }),
  coude: v => ({ p: [[[172, 124], [336, 124], [364, 152], [364, 274], [336, 302], [208, 302], [208, 640], [180, 668], [70, 668], [42, 640], [42, 254]]], mu: [[52, 254, 176, 134]], tee: [[76, 594], [88, 594], [82, 594]][v], cup: [[310, 176], [320, 176], [330, 182]][v] }),
  plage: v => ({ p: [[[120, 124], [290, 124], [352, 184], [338, 330], [360, 480], [332, 636], [292, 668], [108, 668], [64, 630], [40, 470], [66, 320], [46, 186]]], tee: [[250, 598], [280, 598], [140, 598]][v], cup: [[150, 206], [150, 206], [200, 196]][v], sa: [[[96, 392, 86, 78], [310, 392, 78, 78]], [[120, 420, 92, 60], [290, 330, 76, 56]], [[200, 392, 74, 74], [330, 260, 50, 60]]][v] }),
  bouclier: v => ({ p: [[[148, 124], [252, 124], [284, 156], ...arc(200, 392, 152, -56, 62, 9), [272, 640], [244, 668], [156, 668], [128, 640], ...arc(200, 392, 152, 118, 236, 9), [116, 156]]], tee: [[188, 602], [220, 602], [188, 602]][v], cup: [[200, 180], [216, 190], [184, 190]][v], pl: [[[200, 392, 36, 134, 2500], [206, 386, 34, 134, 2700], [192, 398, 38, 134, 2400]][v]] }),
  portail: v => ({ p: [cut(62, 446, 338, 668), [[112, 124], [288, 124], [344, 238], [288, 352], [112, 352], [56, 238]]], tee: [[120, 600], [280, 604], [200, 612]][v], cup: [[124, 206], [130, 200], [270, 196]][v], po: [[[282, 512], [270, 288]], [[126, 510], [264, 290]], [[116, 508], [134, 288]]][v] }),
  octave: v => ({ p: [[[132, 124], [268, 124], [362, 290], [362, 436], [278, 668], [122, 668], [38, 436], [38, 290]]], tee: [[200, 600], [160, 600], [240, 600]][v], cup: [[200, 190], [240, 196], [146, 206]][v], oc: [[[200, 372]], [[204, 380]], [[196, 390]]][v] }),
  demitour: v => ({ p: [[...arc(200, 290, 162, 180, 360, 14), [362, 600], [334, 628], [66, 628], [38, 600]]], mu: [[200, 372, 200, 622], ...arc(200, 290, 153, 180, 360, 14).map((q, i, l) => i ? [...l[i - 1], ...q] : null).slice(1)], tee: [[160, 566], [70, 566], [160, 566]][v], cup: [[290, 430], [270, 410], [270, 410]][v], pl: [[200, 286, 32, 104, 1200]] }),
  slalom: v => ({ p: [miroir(v === 1, [[146, 124], [264, 124], [296, 156], ...arc(262, 318, 98, -68, 68), [292, 640], [264, 668], [142, 668], [114, 640], ...arc(138, 458, 98, 112, 248), [114, 156]])], tee: [[225, 606], [235, 606], [155, 606]][v], cup: [[200, 186], [185, 175], [230, 186]][v], pl: [[[128, 458, 26, 108, 2600], [272, 318, 26, 108, 2600]], [[264, 456, 26, 108, 2600], [132, 316, 28, 108, 2600]], [[134, 452, 28, 108, 2600], [276, 330, 26, 108, 2600]]][v] }),
  baladeur: v => ({ p: [[[86, 124], [314, 124], [366, 176], [366, 300], [300, 360], [300, 640], [272, 668], [128, 668], [100, 640], [100, 360], [34, 300], [34, 176]]], tee: [200, 600], cup: [200, [214, 204, 226][v]], va: [[92, 0, 5.2], [-84, 0, 4.6], [90, 0, 5.8]][v] }),
  pont: v => ({ p: [[[104, 124], [296, 124], [334, 162], [334, 262], [300, 296], [252, 296], [252, 484], [300, 484], [334, 518], [334, 640], [306, 668], [94, 668], [66, 640], [66, 518], [100, 484], [148, 484], [148, 296], [100, 296], [66, 262], [66, 162]]], vide: [[0, 5], [0, 15]], tee: [[164, 606], [236, 606], [180, 606]][v], cup: [[230, 200], [170, 200], [250, 230]][v] }),
  zigzag: v => ({ p: [[[142, 124], [258, 124], [356, 256], [356, 536], [290, 668], [110, 668], [44, 536], [44, 256]]], mu: [[[128, 372, 272, 372]], [[50, 330, 214, 372]], [[186, 380, 350, 330]]][v], tee: [[200, 600], [140, 600], [260, 600]][v], cup: [[200, 216], [180, 216], [220, 216]][v] }),
  jumeaux: v => ({ p: [[[112, 124], [288, 124], [368, 236], [368, 516], [288, 668], [112, 668], [32, 516], [32, 236]]], tee: [[200, 606], [130, 600], [270, 600]][v], cup: [[200, 220, 180][v], 192], pl: [[[126, 390, 34, 124, 2500], [274, 390, 34, 124, 2500]], [[120, 400, 32, 122, 2600], [266, 360, 36, 126, 2400]], [[136, 360, 36, 126, 2400], [280, 400, 32, 122, 2600]]][v] }),
  relais: v => ({ p: [cut(44, 470, 356, 668), cut(44, 124, 356, 388, 44)], tee: [[130, 606], [260, 606], [200, 610]][v], cup: [[108, 196], [108, 196], [292, 196]][v], pl: [[[238, 262, 28, 100, 2400]], [[232, 262, 28, 100, 2400]], [[180, 262, 28, 100, 2400]]][v], po: [[[270, 530], [280, 330]], [[130, 530], [250, 330]], [[300, 530], [140, 340]]][v] }),
  moulin: v => ({ p: [[[110, 124], [290, 124], [330, 164], [330, 268], [290, 306], [290, 480], [330, 518], [330, 640], [302, 668], [98, 668], [70, 640], [70, 518], [110, 480], [110, 306], [70, 268], [70, 164]]], tee: [200, 606], cup: [[200, 190], [250, 200], [150, 200]][v], ba: [200, 392, 62, [1.5, -1.3, 1.7][v]] }),
  flipper: v => ({ p: [[...arc(200, 284, 160, 180, 360, 12), [360, 516], [264, 668], [136, 668], [40, 516]]], tee: [200, 612], cup: [[200, 180], [280, 216], [120, 226]][v], oc: [[[120, 420], [280, 420], [200, 300]], [[130, 340], [270, 440], [230, 268]], [[270, 340], [130, 440], [180, 278]]][v] }),
  satellite: v => ({ p: [[[120, 124], [280, 124], [364, 208], [364, 380], [290, 452], [290, 640], [262, 668], [138, 668], [110, 640], [110, 452], [36, 380], [36, 208]]], tee: [200, 606], cup: [200, 200], pl: [[200, 288, 34, 128, 2300]], or: [200, 288, 104, [0.8, -0.7, 0.9][v], [-1.6, -1, -2.2][v]] }),
};
// Le coup direct qui porte les étoiles : [angle en degrés, puissance] par variante. Vérifié par test/bots/golf-preuve.mjs.
export const LIGNE = { depart: [[270, 0.75], [275, 0.75], [264, 0.75]], virage: [[312, 0.45], [214, 0.5], [291, 0.55]], coude: [[244, 0.75], [242, 0.75], [282, 0.75]], plage: [[261, 0.75], [252, 0.65], [257, 0.75]], bouclier: [[297, 0.7], [230, 0.5], [297, 0.7]], portail: [[328, 0.75], [209, 0.75], [237, 0.7]], octave: [[242, 0.75], [249, 0.75], [249, 0.7]], demitour: [[315, 0.6], [321, 0.65], [315, 0.6]], slalom: [[321, 0.6], [217, 0.6], [248, 0.7]], baladeur: [[295, 0.75], [291, 0.75], [297, 0.7]], pont: [[275, 0.75], [265, 0.75], [275, 0.75]], zigzag: [[226, 0.75], [295, 0.75], [245, 0.75]], jumeaux: [[235, 0.75], [251, 0.75], [245, 0.7]], relais: [[327, 0.6], [239, 0.5], [327, 0.4]], moulin: [[293, 0.75], [290, 0.6], [293, 0.75]], flipper: [[257, 0.7], [309, 0.6], [261, 0.6]], satellite: [[224, 0.55], [255, 0.6], [235, 0.45]] };

/* ---------- Physique : pure, partagée par le jeu, le pointillé, les étoiles et les robots ---------- */
export function trou(id, v, flip) {
  const h = { id, v, flip, pl: [], sa: [], mu: [], oc: [], vide: [], ...TROUS[id](v) }, X = x => flip ? W - x : x;
  h.p = h.p.map(q => q.map(([x, y]) => [X(x), y])); h.tee = [X(h.tee[0]), h.tee[1]]; h.cup = [X(h.cup[0]), h.cup[1]];
  for (const k of ['pl', 'sa', 'oc']) h[k] = h[k].map(([x, ...r]) => [X(x), ...r]);
  h.mu = h.mu.map(([a, b, c, d]) => [X(a), b, X(c), d]); if (h.po) h.po = h.po.map(([x, y]) => [X(x), y]);
  if (h.ba) h.ba = [X(h.ba[0]), h.ba[1], h.ba[2], flip ? -h.ba[3] : h.ba[3]]; if (h.va && flip) h.va = [-h.va[0], h.va[1], h.va[2]]; if (h.or) h.or = [X(h.or[0]), h.or[1], h.or[2], flip ? -h.or[3] : h.or[3], flip ? Math.PI - h.or[4] : h.or[4]];
  h.seg = h.mu.slice(); h.p.forEach((q, i) => q.forEach((a, j) => { if (!h.vide.some(o => o[0] === i && o[1] === j)) { const b = q[(j + 1) % q.length]; h.seg.push([a[0], a[1], b[0], b[1]]); } })); if (h.rouge) h.mu = h.seg;
  return h;
}
export function drapeau(h, T, o) {                                   // position du trou à l'instant T
  if (h.va) { const s = Math.sin(T * TAU / h.va[2]); o.x = h.cup[0] + h.va[0] * s; o.y = h.cup[1] + h.va[1] * s; }
  else if (h.or) { const a = h.or[4] + T * h.or[3]; o.x = h.or[0] + Math.cos(a) * h.or[2]; o.y = h.or[1] + Math.sin(a) * h.or[2]; }
  else { o.x = h.cup[0]; o.y = h.cup[1]; }
  return o;
}
const dedans = (h, x, y) => h.p.some(q => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [a, b] = q[i], [c, d] = q[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; });
const C = { x: 0, y: 0 }, rien = () => {};
export const balle = (x, y) => ({ x, y, vx: 0, vy: 0, t: 0, still: 0, tp: false, sw: 0, wp: null, wa: 0, libre: null, reb: 0, fort: false, orb: false, lance: false, sable: false });
export function tire(b, a, p, h) { const v = vit(p); Object.assign(b, balle(b.x, b.y)); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.libre = h.pl.find(q => Math.hypot(b.x - q[0], b.y - q[1]) < q[2] + BR + 22) || null; }   // posée contre une planète, la balle repart sans être retenue
// Un pas. Renvoie 0 : roule, 1 : dans le trou, 2 : arrêtée, 3 : tombée dans le vide.
export function pas(b, h, T, ev = rien) {
  const dt = STEP; b.t += dt; let c = 1.25, mu = 85, v = Math.hypot(b.vx, b.vy);
  if (b.t > 4) { c += (b.t - 4) * 3; }
  b.sable = false; for (const [x, y, rx, ry] of h.sa) if (((b.x - x) / rx) ** 2 + ((b.y - y) / ry) ** 2 < 1) { c = 5; mu = 330; b.sable = true; }
  let near = null;
  for (const q of h.pl) {
    const dx = q[0] - b.x, dy = q[1] - b.y, d = Math.hypot(dx, dy) || 1; if (d > q[3]) { if (b.libre === q) b.libre = null; continue; } if (b.libre === q || b.lance) continue;
    const ux = dx / d, uy = dy / d, a = q[4] * 1.3 * Math.sqrt(Math.min(1, (q[3] - d) / (q[3] - q[2]))); b.vx += ux * a * dt; b.vy += uy * a * dt; near = q; if (b.sable) continue; if (d < q[2] + BR + 5) { c = 2; mu = 160; continue; }   // collée à la planète, la balle s'arrête vite
    c = b.orb ? 0 : 0.12 + Math.max(0, b.t - 3) * 1.5; mu = 0; const vr = b.vx * ux + b.vy * uy; if (Math.abs(vr) < Math.hypot(b.vx, b.vy) * 0.75) { const k = vr * (1 - Math.exp(-4 * dt)); b.vx -= ux * k; b.vy -= uy * k; }   // la spirale s'arrondit : un vrai tour, sans racler la planète
  }
  if (near && near === b.wp) { const a = Math.atan2(b.y - near[1], b.x - near[0]); let d = a - b.wa; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; b.sw = Math.hypot(b.x - near[0], b.y - near[1]) < near[2] + BR + 5 ? 0 : b.sw + d; b.wa = a; if (Math.abs(b.sw) > 5.9) {   // un tour complet : la planète garde la balle jusqu'à ce qu'elle regarde le trou, puis la lance droit dessus
    if (!b.orb) { b.orb = true; ev('orbite', near); }
    drapeau(h, T, C); drapeau(h, T + Math.hypot(C.x - b.x, C.y - b.y) / 520, C); const dx = C.x - b.x, dy = C.y - b.y, d = Math.hypot(dx, dy) || 1, s = Math.hypot(b.vx, b.vy) || 1; if (b.vx * dx + b.vy * dy > 0.996 * s * d || Math.abs(b.sw) > 13) { b.lance = true; b.wp = null; const ok = Math.abs(b.sw) <= 13; b.vx = (ok ? dx / d : b.vx / s) * 560; b.vy = (ok ? dy / d : b.vy / s) * 560; ev('fronde', near); }
  } }
  else { b.wp = near; b.sw = 0; if (near) b.wa = Math.atan2(b.y - near[1], b.x - near[0]); }
  drapeau(h, T, C); { const dx = C.x - b.x, dy = C.y - b.y, d = Math.hypot(dx, dy) || 1, [cr, vmax, k] = h.large || [CR, SEUIL, 1]; if (d < cr) {
    if (d < 13) { if (v < vmax) return 1; if (!b.fort) { b.fort = true; ev('fort'); } }
    const a = k * (150 + 520 * (1 - d / cr)); b.vx += dx / d * a * dt; b.vy += dy / d * a * dt; c += 0.9;
  } }
  v = Math.hypot(b.vx, b.vy); const n = Math.max(0, v * Math.exp(-c * dt) - mu * dt); if (v) { b.vx *= n / v; b.vy *= n / v; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  let saute = false; const hit = (x, y, r, e, k, o) => {                                // rebond sur un rond, une bordure se ramène à son point le plus proche
    const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1e-6; if (d >= r + BR) return;
    const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; if (e === 0.6 && vn < -SAUT) { saute = true; return; } b.x = x + nx * (r + BR); b.y = y + ny * (r + BR); if (vn >= 0) return;
    let j = vn < -45 ? -(1 + e) * vn : -vn; if (k === 'octave') j = Math.max(-vn + 430, j); b.vx += nx * j; b.vy += ny * j; if (k === 'planete') b.sw = 0;
    if (vn < -45 || k === 'octave') { if (k !== 'planete') b.reb++; ev(k, o, -vn, x + nx * r, y + ny * r); if (b.reb === 3 && k !== 'planete') ev('triple'); }
  };
  const bord = (x1, y1, x2, y2, r, e, k) => { const ex = x2 - x1, ey = y2 - y1, u = clamp(((b.x - x1) * ex + (b.y - y1) * ey) / (ex * ex + ey * ey), 0, 1); hit(x1 + ex * u, y1 + ey * u, r, e, k); };
  h.seg.forEach((s, i) => bord(s[0], s[1], s[2], s[3], KERB, i < h.mu.length ? 0.95 : 0.6, 'mur'));   // les bordures crème amortissent, ou se font sauter ; les rouges renvoient
  if (saute) { ev('saute'); return 3; }
  for (const q of h.pl) hit(q[0], q[1], q[2], 0.45, 'planete', q);
  for (const q of h.oc) hit(q[0], q[1], 27, 0.9, 'octave', q);
  if (h.ba) { const a = T * h.ba[3], cx = Math.cos(a) * h.ba[2], cy = Math.sin(a) * h.ba[2]; bord(h.ba[0] - cx, h.ba[1] - cy, h.ba[0] + cx, h.ba[1] + cy, 7, 0.8, 'barre'); }
  if (h.po) { const i = h.po.findIndex(q => Math.hypot(b.x - q[0], b.y - q[1]) < 19); if (i < 0) b.tp = false; else if (!b.tp) { const o = h.po[1 - i]; b.tp = true; ev('portail', h.po[i], 0, o[0], o[1]); b.x = o[0]; b.y = o[1]; b.wp = null; } }
  if (h.vide.length && !dedans(h, b.x, b.y)) return 3;
  v = Math.hypot(b.vx, b.vy); b.still = v < 9 ? b.still + dt : 0;
  return b.still > 0.12 ? 2 : b.t > 7 ? 2 : 0;
}
// Joue un coup à blanc. Le résultat dit comment il finit, `each` reçoit chaque point de la trajectoire.
export function essai(h, x, y, a, p, T = 0, each) {
  const b = balle(x, y), r = { fin: 0, t: 0, orbite: 0, reb: 0, triple: 0, octave: 0, portail: 0, b }, ev = k => { if (k in r) r[k]++; }; tire(b, a, p, h);
  while (!(r.fin = pas(b, h, T + b.t, ev))) each?.(b); r.t = b.t; r.reb = b.reb; return r;
}

/* ---------- Dessin ---------- */
const INK = '#1b1035', WH = '#ffffff', CO = '#ff5540', OR = '#ffd23f', VI = '#8450e6', BL = '#2f7df6', CY = '#35cdf0', HERBE = '#bfec6e', CREME = '#fff3d0', ROC = '#7d4fc4', ROC2 = '#5a35a0';
const el = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
const re = (c, x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const po = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const li = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const etoile = (c, x, y, r, col, a = 0) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.52 : r, b = a - Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } c.closePath(); c.lineJoin = 'round'; c.lineWidth = r * 0.3; c.strokeStyle = col; c.stroke(); c.fill(); };
const chemin = (c, q, dy = 0) => { c.moveTo(q[0][0], q[0][1] + dy); for (let i = 1; i < q.length; i++) c.lineTo(q[i][0], q[i][1] + dy); c.closePath(); };
const TEINTE = [[CO, '#ffb199'], [VI, '#c9adff'], [BL, '#9cc6ff'], ['#12a594', '#8ff0dd']];

// Trois terres le long du parcours : [gazon clair, tondu, brins, creux 1 à 4]
const TERRES = [['#bfec6e', '#b0e25c', '#8fcb45', '#a3dc58', '#8fce4b', '#79bd41', '#62a838'], ['#ffc2dc', '#ffb0d0', '#ee86b4', '#ff9fc6', '#f787b5', '#e76da2', '#d2548d'], ['#ffd98f', '#ffcd74', '#e8a33f', '#fbbd5c', '#f2a945', '#e39433', '#cf7f24']];
const terre = i => TERRES[Math.floor(i / 5) % 3];

// L'île, posée une fois sur une toile : tranche de roche, gazon tondu, entonnoirs, sable, bordures.
function ile(c, h, n) {
  const r = rng(n * 977 + 5), G = terre(n);
  c.lineJoin = c.lineCap = 'round';
  for (const q of h.p) {                                             // rochers qui pendent sous l'île
    const bas = Math.max(...q.map(a => a[1])), xs = q.filter(a => a[1] > bas - 40).map(a => a[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), k = Math.round((x1 - x0) / 46);
    for (let i = 0; i < k; i++) { const x = x0 + (i + 0.5) * (x1 - x0) / k, w = 20 + r() * 12, d = 26 + r() * 20 + (1 - Math.abs(i + 0.5 - k / 2) / k * 2) * 16; po(c, ROC2, x - w, bas - 8, x + w, bas - 8, x + w * 0.5, bas + d * 0.7, x + 2, bas + d, x - w * 0.6, bas + d * 0.62); po(c, ROC, x - w, bas - 8, x + w * 0.1, bas - 8, x - w * 0.1, bas + d * 0.66, x - w * 0.6, bas + d * 0.62); }
  }
  for (let d = 24; d >= 0; d -= 2) { c.strokeStyle = c.fillStyle = d > 12 ? ROC2 : ROC; c.lineWidth = 16; for (const q of h.p) { c.beginPath(); chemin(c, q, d); c.fill(); c.stroke(); } }
  c.fillStyle = light(ROC, 0.22); for (const q of h.p) for (let j = 0; j < q.length; j++) { const a = q[j], b = q[(j + 1) % q.length]; if (b[0] < a[0] - 20) for (let u = 0.12; u < 1; u += 0.2 + r() * 0.2) { c.beginPath(); c.ellipse(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + 14, 6 + r() * 6, 2.6, 0, 0, TAU); c.fill(); } }
  c.save(); c.beginPath(); for (const q of h.p) chemin(c, q); c.fillStyle = G[0]; c.fill(); c.clip();
  c.fillStyle = G[1]; c.save(); c.translate(200, 396); c.rotate(h.flip ? 0.42 : -0.42); for (let i = -9; i < 9; i += 2) c.fillRect(i * 44, -460, 44, 920); c.restore();
  for (let i = 0; i < 46; i++) { const x = 30 + r() * 340, y = 124 + r() * 540, k = 2.4 + r() * 2; li(c, G[2], 1.8, x - k, y - k * 1.3, x, y, x + k, y - k * 1.3); }
  for (let i = 0; i < 5; i++) { const x = 60 + r() * 280, y = 150 + r() * 480, k = 5 + r() * 7; el(c, x, y, k, k * 0.8, G[3]); el(c, x + 1, y + 1.6, k * 0.8, k * 0.6, mix(G[0], G[3], 0.4)); }
  for (const q of h.pl) { const k = (q[3] - q[2]) / 4; G.slice(3).forEach((col, i) => el(c, q[0], q[1], q[3] - k * i, q[3] - k * i, col)); }
  for (const [x, y, a, b] of h.sa) {
    el(c, x, y + 1, a + 4, b + 4, '#d99a3e'); el(c, x, y + 3, a, b, '#ffe09a'); c.save(); c.beginPath(); c.ellipse(x, y + 3, a, b, 0, 0, TAU); c.clip();
    for (let i = -b; i < b; i += 13) { c.strokeStyle = '#f5cd7a'; c.lineWidth = 3; c.beginPath(); for (let u = -a; u <= a; u += 6) c.lineTo(x + u, y + i + Math.sin(u * 0.09 + i) * 3); c.stroke(); } c.restore();
  }
  if (!h.va && !h.or) for (const [k, col] of [[h.large?.[0] || CR, G[3]], [h.large ? 60 : 38, G[4]], [h.large ? 34 : 27, G[5]]]) el(c, h.cup[0], h.cup[1], k, k, col);
  el(c, h.tee[0], h.tee[1], 21, 17, 'rgba(255,255,255,.35)');
  c.strokeStyle = 'rgba(27,16,53,.16)'; c.lineWidth = 26; c.beginPath(); for (const s of h.seg) { c.moveTo(s[0] + 3, s[1] + 5); c.lineTo(s[2] + 3, s[3] + 5); } c.stroke();
  c.restore();
  for (const [i, j] of h.vide) { const q = h.p[i], a = q[j], b = q[(j + 1) % q.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.round(d / 16); for (let u = 0; u < k; u++) li(c, u % 2 ? WH : CO, 5, a[0] + (b[0] - a[0]) * (u + 0.25) / k, a[1] + (b[1] - a[1]) * (u + 0.25) / k, a[0] + (b[0] - a[0]) * (u + 0.75) / k, a[1] + (b[1] - a[1]) * (u + 0.75) / k); }
  const nb = h.mu.length, trait = (l, dy, w, col) => { c.strokeStyle = col; c.lineWidth = w; for (const s of l) { c.beginPath(); c.moveTo(s[0], s[1] + dy); c.lineTo(s[2], s[3] + dy); c.stroke(); } };
  const bords = h.seg.slice(nb); trait(bords, 3, 13, '#c98f4a'); trait(bords, -2, 13, CREME); trait(bords, -4, 4, WH);
  trait(h.mu, 3, 15, dark(CO, 0.35)); trait(h.mu, -3, 14, CO); trait(h.mu, -6, 4, light(CO, 0.45));
}

export function create(env) {
  const { rng: R, fx, snd, pal, view } = env, DUR = 75;
  /* ---------- Le parcours du jour : tous les gabarits, dans un ordre qui se corse ---------- */
  const [A, B, P, M] = [['coude', 'plage'], ['octave', 'bouclier'], ['portail', 'pont'], ['moulin', 'flipper']].map(R.shuffle);
  const tas = ['depart', 'virage', A[0], 'slalom', 'baladeur', B[0], P[0], 'satellite', M[0], B[1], P[1], M[1], ...R.shuffle(['zigzag', 'demitour']), ...R.shuffle(['jumeaux', 'relais']), A[1]];
  const vus = { baladeur: 1 }, trous = [...tas, ...R.shuffle(['bouclier', 'octave', 'slalom', 'baladeur', 'virage', 'portail', 'demitour', 'flipper', 'moulin', 'pont'])].map(id => { const v = vus[id] = id in vus ? (vus[id] + 1) % 3 : R.int(0, 2), h = trou(id, v, R() < 0.5); h.et = semer(h); return h; });
  function semer(h) {                                                // trois étoiles sur la plus belle trajectoire directe
    const [a, p] = LIGNE[h.id][h.v], pts = [], rad = a * Math.PI / 180; h.sol = [h.flip ? Math.PI - rad : rad, p]; essai(h, ...h.tee, ...h.sol, 0, b => pts.push([b.x, b.y])); const out = [];
    for (const f of [0.3, 0.52, 0.74, 0.4, 0.62, 0.86, 0.2]) { const q = pts[Math.floor(pts.length * f * f * 0.5 + pts.length * f * 0.5)]; if (out.length < 3 && q && Math.hypot(q[0] - h.tee[0], q[1] - h.tee[1]) > 55 && (h.va || h.or || Math.hypot(q[0] - h.cup[0], q[1] - h.cup[1]) > 44) && [...(h.po || []), ...h.oc].every(o => Math.hypot(o[0] - q[0], o[1] - q[1]) > 42) && out.every(o => Math.hypot(o.x - q[0], o.y - q[1]) > 40)) out.push({ x: q[0], y: q[1], on: true, a: 0 }); }
    return out;
  }
  const BASE = [1000, 500, 250, 100], g = { i: 0, h: trous[0], trous, b: balle(...trous[0].tee), phase: 'vise', t: 0, T: 0, coups: 0, res: null, score: 0, frondes: 0, der: 0, serie: 0, cam: 0, ases: 0, faits: 0, over: false, endT: 0, vise: null, essai, drapeau };
  let u = 0, from = trous[0].tee.slice(), trace = [], vieille = [], dit = null, lastS = 99, tourne = 0, note = 0, frappe = 9, sens = -Math.PI / 2, buzzer = false, chaud = 0, plein = 0, sursis = 1.6, bis = false, dT = -1, fige = 0;
  const F = { x: 0, y: 0 }, pep = { x: from[0] - 28, y: from[1], x0: 0, y0: 0, k: 1, mood: 'ok', saut: 0, cote: -1 };
  const D = () => Math.max(770, view.y1 - view.y0 + 40);
  const dire = (s, col = WH) => { dit = { s, col, t: 0 }; };
  const plus = (n, x, y, col = WH, z = 17) => { g.score += Math.round(n); env.score(g.score); if (x != null) fx.text(clamp(x, 44, 356), Math.max(160, y), '+' + nf(n), col, z, 0.8); };
  const roule = v => g.phase === 'roule' && !buzzer && g.coups < 4 && g.b.t > 0.3 && Math.hypot(g.b.vx, g.b.vy) < v;
  const libre = () => g.phase === 'vise' || roule(SLOW) && (drapeau(g.h, g.T, F), Math.hypot(F.x - g.b.x, F.y - g.b.y) > CR);   // jamais quand la balle glisse déjà vers le trou
  g.libre = libre;

  function ev(k, o, v = 0, x = 0, y = 0) {
    if (k === 'mur' || k === 'barre') { const f = clamp(v / 700, 0.1, 1); snd.tone(240 + f * 320, 0.07, { type: 'triangle', v: 0.05 + f * 0.12, to: 140 }); fx.burst(x, y, [CREME, WH], 2 + f * 6, { sp: 60 + 120 * f, r: 2.6, g: 120, life: 0.35 }); if (v > 420) fx.shake(2.5); env.vib(5); }
    else if (k === 'planete') { snd.thud(0.12 + v / 3000); o.aie = 0.5; fx.ring(o[0], o[1], WH, o[2], o[2] + 16, 0.3, 4); env.vib(8); }
    else if (k === 'octave') { snd.tone(150, 0.26, { type: 'square', v: 0.09, to: 520 }); snd.tone(620, 0.12, { v: 0.1, to: 260, at: 0.14 }); o.choc = 1; fx.ring(o[0], o[1], WH, 26, 58, 0.35, 8); fx.shake(6); fx.freeze(0.04); env.vib(25); if (!o.paye) { o.paye = true; plus(100, o[0], o[1] - 44, WH, 15); } }   // une seule prime par Octave : pas de ferme à points
    else if (k === 'portail') { snd.tone(300, 0.14, { v: 0.12, to: 1100 }); snd.tone(1100, 0.18, { v: 0.09, to: 420, at: 0.09 }); fx.ring(o[0], o[1], CY, 8, 40, 0.35, 7); fx.ring(x, y, CY, 34, 10, 0.3, 7); trace.push(null); }
    else if (k === 'orbite') { dire('Orbite !', '#ffe27a'); plus(400, g.b.x, g.b.y - 20, '#ffe27a', 20); snd.good(); snd.tone(300, 0.4, { v: 0.12, to: 1200 }); fx.ring(o[0], o[1], OR, 40, o[3], 0.45, 10); fx.freeze(0.05); env.vib([15, 20, 30]); chaud = 1; o.joie = 1.2; note = 0; }
    else if (k === 'fronde') { snd.noise(0.25, { v: 0.12, f: 700, to: 2600 }); fx.burst(g.b.x, g.b.y, [OR, WH], 10, { sp: 170, r: 4 }); chaud = 1; }
    else if (k === 'triple') { chaud = 1; [3, 5, 7].forEach((n, i) => snd.note(n, { at: i * 0.05, v: 0.08 })); }   // la triple bande ne paie que si la balle finit dans le trou
    else if (k === 'saute') { if (!g.b.fort) dire('Par-dessus bord !', '#ffb199'); snd.thud(0.3); fx.burst(g.b.x, g.b.y, [CREME, '#c98f4a', WH], 14, { sp: 220, r: 4, up: 60 }); fx.shake(7); fx.freeze(0.04); }
    else if (k === 'fort') { dire('Trop fort !', '#ffb199'); snd.tone(700, 0.12, { type: 'triangle', v: 0.1, to: 1100 }); fx.burst(g.b.x, g.b.y, WH, 6, { sp: 90, r: 3 }); }
  }
  function approche() { const b = g.b; pep.x0 = pep.x; pep.y0 = pep.y; pep.saut = 0.28; pep.cote = b.x < 84 ? 1 : b.x > 316 ? -1 : pep.cote; pep.x = b.x + pep.cote * 28; pep.y = b.y; }
  function coup(a, p) {
    if (Math.hypot(pep.x - g.b.x, pep.y - g.b.y) > 50) approche(); from = [g.b.x, g.b.y]; g.coups++; g.res = null; g.der = p; tire(g.b, a, p, g.h); g.phase = 'roule'; vieille = trace; trace = [[g.b.x, g.b.y]]; frappe = 0; sens = a; plein = p > 0.9 ? 1 : 0; note = 0; chaud = 0;
    snd.tone(180 + p * 160, 0.1, { type: 'triangle', v: 0.2, to: 90 }); snd.noise(0.1 + p * 0.14, { v: 0.05 + p * 0.09, f: 900 + p * 1600, to: 500 }); fx.burst(g.b.x, g.b.y, terre(g.i).slice(1, 3), 4 + p * 8, { sp: 70 + p * 120, r: 3, up: 40 }); env.vib(8 + p * 14); if (p > 0.8) fx.shake(3);
  }
  g.tir = coup;
  const mult = () => 1 + g.serie * 0.25;                             // chaque trou en un fait grimper le suivant, un raté coûte la moitié de la série
  function rentre() {
    const as = g.coups <= 1, h = g.h; drapeau(h, g.T, F); g.faits++; g.phase = 'entre'; u = 0; if (as) { g.mult = mult(); g.serie = Math.min(4, g.serie + 1); g.ases++; env.feat?.(); } else { g.mult = 1; g.serie >>= 1; }
    const parf = as && h.et.every(e => !e.on), tri = g.b.reb >= 3, fr = g.b.orb, pts = (BASE[g.coups - 1] ?? 100) * (fr ? 2 : 1); if (fr) g.frondes++;   // passer par une orbite puis rentrer du même coup double le trou
    plus(pts * g.mult + 200 * Math.max(0, 1 - g.T / 10) + (parf ? 300 : 0) + (tri ? 250 : 0) + (buzzer ? 300 : 0), F.x, F.y + 62, as || fr ? '#ffe27a' : WH, as || fr ? 28 : 22);
    dire(buzzer ? 'Au buzzer !' : fr ? `Fronde ! ×${String(g.mult * 2).replace('.', ',')}` : parf ? 'Parfait !' : tri ? 'Triple bande !' : as ? (g.mult > 1 ? `Trou en un ! ×${String(g.mult).replace('.', ',')}` : 'Trou en un !') : g.coups === 2 ? 'Bien joué !' : g.coups === 3 ? 'Pas mal' : 'Ouf !', as || buzzer || tri || fr ? '#ffe27a' : WH); if (fr) { snd.tone(400, 0.5, { v: 0.12, to: 1600 }); fx.ring(F.x, F.y, OR, 20, 150, 0.6, 12); }
    const top = as || fr; snd.tone(620, 0.16, { v: 0.2, to: 150 }); if (top) { [0, 2, 4, 7].forEach((n, i) => snd.note(n + Math.min(6, g.serie), { at: 0.06 + i * 0.06, d: 0.3 })); fx.freeze(0.06); fx.shake(6); env.vib([20, 30, 40]); } else snd.good();
    fx.ring(F.x, F.y, WH, 14, top ? 90 : 50, 0.45, 9); fx.burst(F.x, F.y, top ? [OR, CO, CY, WH, VI] : [WH, OR], top ? 34 : 12, { sp: top ? 280 : 150, r: top ? 5 : 4, up: top ? 160 : 70, g: 420, life: top ? 0.9 : 0.55 }); pep.mood = 'joie';
  }
  function suivant() {
    if (buzzer || g.i + 1 >= trous.length) return finir();
    g.i++; g.h = trous[g.i]; g.T = 0; g.coups = 0; g.der = 0; g.phase = 'vole'; u = 0; pep.x0 = pep.x; pep.y0 = pep.y; g.b0 = [g.b.x, g.b.y]; Object.assign(g.b, balle(...g.h.tee)); from = g.h.tee.slice(); trace = []; vieille = [];
    snd.noise(0.5, { v: 0.12, f: 500, to: 2200 }); snd.tone(220, 0.45, { v: 0.1, to: 660 });
  }
  function rate() { g.serie >>= 1; g.phase = 'entre'; u = 0; plus(50); dire('On passe au suivant'); snd.bad(); pep.mood = 'ko'; g.perdu = true; }
  function finir() {
    g.over = true; g.phase = 'fin'; g.endT = 0; dit = null; g.vise = null; if (!buzzer && g.i + 1 >= trous.length) plus(Math.max(0, DUR - g.t) * 100);
    snd.tone(880, 0.35, { type: 'square', v: 0.05 }); snd.tone(660, 0.5, { type: 'square', v: 0.05, at: 0.3 }); env.end(1.9);
  }

  function update(dt) {
    g.T += dt; frappe += dt; if (dit && (dit.t += dt) > 1.1) dit = null; chaud = Math.max(0, chaud - dt * 0.8); pep.saut = Math.max(0, pep.saut - dt);
    for (const h of [g.h, trous[g.i - 1]]) if (h) { for (const q of h.pl) { q.aie = Math.max(0, (q.aie || 0) - dt); q.joie = Math.max(0, (q.joie || 0) - dt); } for (const q of h.oc) q.choc = Math.max(0, (q.choc || 0) - dt * 2.4); }
    if (g.over) { const a = g.endT; g.endT += dt; if (a < 0.35 && g.endT >= 0.35) { snd.tone(120, 0.35, { v: 0.25, to: 420 }); fx.shake(8); drapeau(g.h, g.T, F); fx.burst(F.x, F.y, [terre(g.i)[2], ROC, WH], 22, { sp: 230, r: 5, up: 150 }); } if (a < 0.8 && g.endT >= 0.8) (g.ases > 2 ? snd.win() : snd.good()); return; }
    g.t += dt; const s = Math.max(0, Math.ceil(DUR - g.t)); env.side(String(s), s <= 10); if (s <= 10 && s < lastS) { lastS = s; if (s) snd.tone(s < 4 ? 980 : 740, 0.08, { type: 'square', v: 0.04 }); }
    if (g.t >= DUR && !buzzer && g.phase !== 'vole') { if (g.phase === 'entre') return finir(); buzzer = true; bis = g.phase === 'roule' && Math.hypot(g.b.vx, g.b.vy) < 150; dire('Dernière balle !', '#ffe27a'); }   // presque arrêtée au gong, la balle a droit à un dernier coup
    if (buzzer && g.phase === 'vise' && (sursis -= dt) <= 0) { const w = g.vise && tir(); g.vise = null; if (!w) return finir(); coup(w.a, w.p); }   // le gong laisse le temps de lâcher un dernier coup, et le tire tout seul s'il est prêt
    if (g.res) { if (libre()) coup(g.res.a, g.res.p); else if ((g.res.t -= dt) <= 0) { g.res = null; snd.tone(200, 0.05, { v: 0.05 }); } }
    const b = g.b, h = g.h;
    if (g.phase === 'entre') { u += dt; drapeau(h, g.T, F); b.x += (F.x - b.x) * Math.min(1, dt * 20); b.y += (F.y - b.y) * Math.min(1, dt * 20); if (u > (g.perdu ? 0.5 : g.serie < 2 ? 0.55 : 0.4)) { g.perdu = false; suivant(); } return; }
    if (g.phase === 'vole') { u += dt / (g.serie < 2 ? 0.6 : 0.45); g.cam = g.i - 1 + (u < 1 ? u * u * (3 - 2 * u) : 1); pep.mood = 'joie'; if (u >= 1) { g.cam = g.i; g.phase = 'vise'; pep.mood = 'ok'; snd.tap(); fx.burst(b.x, b.y, [terre(g.i)[0], WH], 8, { sp: 90, r: 3 }); const l = b.x < 90 ? 1 : b.x > 310 ? -1 : -1; pep.cote = l; pep.x = b.x + l * 28; pep.y = b.y; } return; }
    if (g.phase === 'tombe') { u += dt; b.x += b.vx * dt; b.y += b.vy * dt; pep.mood = 'peur'; if (u > 0.6) { Object.assign(b, balle(...from)); pep.mood = 'ok'; if (buzzer) return finir(); if (g.coups >= 4) return rate(); g.phase = 'vise'; fx.ring(b.x, b.y, WH, 30, 8, 0.3, 5); snd.tap(); } return; }
    if (g.phase === 'vise') {                                        // Pépin se range du côté qui ne cache pas le tir
      const w = g.vise && tir(), k = w ? Math.cos(w.a) : 0; if (Math.abs(k) > 0.3) pep.cote = k < 0 ? 1 : -1; if (b.x < 76) pep.cote = 1; else if (b.x > 324) pep.cote = -1; pep.x += (b.x + pep.cote * 28 - pep.x) * Math.min(1, dt * 16);
    }
    if (g.phase === 'vise') b.t = 1;                                 // au repos, la balle subit encore le trou baladeur et la barre
    const f = pas(b, h, g.T, ev), v = Math.hypot(b.vx, b.vy);
    for (const e of h.et) if (e.on && Math.hypot(e.x - b.x, e.y - b.y) < 22) { e.on = false; e.a = 0.001; const n = 3 - h.et.filter(q => q.on).length; plus(100, e.x, e.y - 14, '#ffe27a', 16); snd.note(5 + n * 2, { v: 0.15 }); fx.burst(e.x, e.y, [OR, WH], 9, { sp: 140, r: 3.4 }); env.vib(8); }
    for (const e of h.et) if (e.a) e.a = Math.min(1, e.a + dt * 4);
    if (f === 1) return rentre();
    if (g.phase === 'vise') return;
    if (++tourne % 3 === 0) trace.push([b.x, b.y]);
    if (b.wp && Math.abs(b.sw) > (note + 1) * 1.05) { note++; snd.note(note + 2, { v: 0.1, d: 0.16 }); }
    pep.mood = b.wp && Math.abs(b.sw) > 2 ? 'peur' : 'ok';
    if (f === 3) { g.phase = 'tombe'; u = 0; { const k = Math.min(0.5, 110 / v); b.vx *= k; b.vy *= k; } if (!dit || dit.t > 0.4) dire('Dans le vide !', '#ffb199'); snd.tone(700, 0.6, { v: 0.14, to: 90 }); env.vib([30, 30, 60]); return; }
    if (f === 2) { b.vx = b.vy = 0; if (buzzer && !bis) return finir(); if (g.coups >= 4) return buzzer ? finir() : rate(); bis = false; g.phase = 'vise'; approche(); }
  }
  const tir = () => { const w = g.vise, dx = w.x0 - w.x, dy = w.y0 - w.y, l = Math.hypot(dx, dy); return l < 16 ? null : { a: Math.atan2(dy, dx), p: clamp((l - 10) / (PULL - 10), 0, 1) }; };

  /* ---------- Rendu ---------- */
  const toiles = [];
  function toile(i) {                                                // deux îles en mémoire : celle qu'on joue et la voisine
    const s = view.sc * view.dpr, w = Math.ceil((view.x1 - view.x0) * s), h = Math.ceil((view.y1 - view.y0) * s); let o = toiles.find(o => o.i === i && o.w === w && o.h === h);
    if (!o) {
      o = toiles.length < 2 ? (toiles.push({ cv: document.createElement('canvas') }), toiles.at(-1)) : toiles.reduce((a, b) => Math.abs(a.i - i) > Math.abs(b.i - i) ? a : b);
      o.i = i; o.w = o.cv.width = w; o.h = o.cv.height = h; const c = o.cv.getContext('2d'); c.setTransform(s, 0, 0, s, -view.x0 * s, -view.y0 * s); ile(c, trous[i], i);
    }
    return o.cv;
  }
  const CIEL = light(pal.bg, 0.12), CIEL2 = dark(pal.bg, 0.1), CIEL3 = dark(pal.bg, 0.2), mod = (a, n) => (a % n + n) % n;
  function fond(c, t) {
    const x0 = view.x0 - 12, x1 = view.x1 + 12, y0 = view.y0 - 12, y1 = view.y1 + 12, hh = y1 - y0;
    c.fillStyle = pal.bg; c.fillRect(x0, y0, x1 - x0, hh);
    for (let i = 0; i < 34; i++) { const x = x0 + i * 97 % (x1 - x0), y = y0 + mod(i * 173 + g.cam * 90, hh), r = 1.4 + i % 3, k = i % 4 ? 1 : 1 + Math.sin(t * 2 + i) * 0.5; c.fillStyle = CIEL; if (i % 4) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } else { c.fillRect(x - 5 * k, y - 1, 10 * k, 2); c.fillRect(x - 1, y - 5 * k, 2, 10 * k); } }
    for (let i = 0; i < 3; i++) {                                    // grosses planètes lointaines
      const L = hh + 420, x = [x0 + 34, x1 - 26, x0 + 90][i], y = y0 - 210 + mod(i * L / 3 + 40 + g.cam * 250, L), r = [96, 128, 62][i];
      el(c, x, y, r, r, CIEL3); c.save(); c.clip(); el(c, x - r * 0.16, y - r * 0.18, r, r, CIEL2); for (let k = 0; k < 4; k++) el(c, x - r * 0.6 + k * r * 0.42, y - r * 0.4 + (k * 37 % 50) / 50 * r, r * (0.1 + k % 2 * 0.09), r * (0.08 + k % 2 * 0.07), CIEL3); c.restore();
      if (i === 1) { c.strokeStyle = CIEL; c.lineWidth = 9; c.beginPath(); c.ellipse(x, y, r * 1.5, r * 0.36, -0.35, -0.25, Math.PI + 0.25); c.stroke(); }
    }
    for (let i = 0; i < 9; i++) {                                    // cailloux qui dérivent
      const L = hh + 80, W2 = x1 - x0 + 80, x = x0 - 40 + mod(i * 131 + t * (3 + i % 3 * 3), W2), y = y0 - 40 + mod(i * 211 + g.cam * 460 + Math.sin(t * 0.6 + i) * 6, L), r = 5 + i * 5 % 9;
      el(c, x, y, r, r * 0.86, ROC2, i); el(c, x - r * 0.18, y - r * 0.2, r * 0.76, r * 0.64, ROC, i);
    }
  }
  // Public : trois petits rochers habités, posés là où l'île laisse de la place.
  for (const h of trous) {
    const l = R.shuffle(Array.from({ length: 60 }, (_, i) => [i % 5 * 88 + 24, 150 + Math.floor(i / 5) * 46])); h.pub = [];
    for (const [x, y] of l) if (h.pub.length < 3 && h.pub.every(p => Math.hypot(p.x - x, p.y - y) > 130) && !dedans(h, x, y) && h.seg.every(s => { const ex = s[2] - s[0], ey = s[3] - s[1], k = clamp(((x - s[0]) * ex + (y - s[1]) * ey) / (ex * ex + ey * ey), 0, 1); return Math.hypot(s[0] + ex * k - x, s[1] + ey * k - y) > 46; }) && !h.p.some(q => { const b = Math.max(...q.map(a => a[1])); return y > b && y < b + 70 && q.some(a => a[0] < x) && q.some(a => a[0] > x); })) h.pub.push({ x, y, k: R.int(0, 2), ph: R() * 9, col: R.shuffle([CO, VI, BL, OR, CY]) });
  }
  function public_(c, p, t, fete) {
    const y = p.y + Math.sin(t * 1.3 + p.ph) * 4; c.save(); c.translate(p.x, y);
    po(c, ROC2, -24, 4, 24, 4, 14, 24, 2, 34, -13, 22); po(c, ROC, -24, 4, 2, 4, -2, 22, -13, 22); el(c, 0, 3, 27, 11, dark(HERBE, 0.28)); el(c, 0, 0, 27, 11, HERBE);
    const n = p.k ? 2 : 1; for (let i = 0; i < n; i++) { const s = fete ? Math.abs(Math.sin(t * 9 + i * 1.3 + p.ph)) : 0; c.save(); c.translate(n === 2 ? i * 23 - 11.5 : 0, -13 - s * 15 + i * 3); c.scale(0.62, 0.62); pepin(c, { suit: p.col[i], t: t + i * 3 + p.ph, mood: fete ? 'joie' : pep.mood === 'peur' ? 'peur' : 'ok', flap: fete ? 0.6 + s * 0.6 : 0 }); c.restore(); }
    if (!p.k) { c.save(); c.translate(15, -14); c.rotate(Math.sin(t * 3) * 0.16); li(c, INK, 2.4, 0, 12, 0, -14); re(c, 0, -20, 20, 13, p.col[1], 2); c.restore(); }
    c.restore();
  }
  function planete(c, q, i, t, j) {
    const [x, y, r, P] = q, [a, b] = TEINTE[(i + j) % 4], k = 1 + (q.aie > 0.3 ? 0.08 : 0), n = q.joie > 0 ? 3 : 2;
    for (let j = 0; j < n; j++) { const f = 1 - (t * 0.42 + j / n) % 1, R0 = r + 6 + (P - r - 6) * f; c.globalAlpha = Math.min(1, (1 - f) * 3) * Math.min(1, f * 4) * 0.55; c.strokeStyle = WH; c.lineWidth = 2.4; c.setLineDash([9, 9]); c.lineDashOffset = -t * 20; c.beginPath(); c.arc(x, y, R0, 0, TAU); c.stroke(); } c.setLineDash([]); c.globalAlpha = 1;
    el(c, x + 5, y + 8, r + 3, r + 2, 'rgba(27,16,53,.28)'); c.save(); c.translate(x, y); c.scale(k, 2 - k); el(c, 0, 0, r, r, dark(a, 0.3)); c.save(); c.clip(); el(c, -r * 0.14, -r * 0.16, r * 0.98, r * 0.98, a);
    c.rotate(-0.35); const m = mod(t * 9 + i * 20, r * 2.4); for (let j = -2; j < 3; j++) { const X = m + j * r * 1.2; el(c, X, -r * 0.62, r * 0.42, r * 0.13, b); el(c, X + r * 0.5, r * 0.55, r * 0.5, r * 0.15, b); } c.rotate(0.35); el(c, -r * 0.5, -r * 0.58, r * 0.2, r * 0.13, light(a, 0.7), -0.6); c.restore();
    const bx = g.b.x - x, by = g.b.y - y, d = Math.hypot(bx, by) || 1, lx = bx / d * 3, ly = by / d * 3;   // elle suit la balle des yeux
    for (const s of [-1, 1]) { const X = s * r * 0.36; if (q.aie > 0) li(c, INK, 3, X - s * 5, -5, X + s * 3, 0, X - s * 5, 5); else if (q.joie > 0) { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(X, 2, 5, Math.PI, TAU); c.stroke(); } else { const z = Math.sin(t * 1.1 + i * 2 + s * 0.01) > 0.985; el(c, X, 0, 6.6, z ? 1 : 7.4, WH); if (!z) el(c, X + lx, ly, 3.3, 3.5, INK); } }
    if (q.aie > 0 || q.joie > 0) el(c, 0, r * 0.42, 5, q.joie > 0 ? 5 : 3.4, INK); c.restore();
  }
  function portail(c, x, y, t, i) {
    el(c, x + 3, y + 5, 25, 23, 'rgba(27,16,53,.25)'); el(c, x, y, 25, 23, dark(BL, 0.35)); el(c, x, y - 2, 25, 23, CY); el(c, x, y - 1, 18.5, 16.5, INK); c.save(); c.beginPath(); c.ellipse(x, y - 1, 18.5, 16.5, 0, 0, TAU); c.clip(); c.lineCap = 'round';
    for (let k = 0; k < 3; k++) { c.strokeStyle = k % 2 ? VI : BL; c.lineWidth = 4.4; c.beginPath(); for (let u = 0; u < 9; u++) { const a = t * (i ? -3 : 3) + k * TAU / 3 + u * 0.33 * (i ? -1 : 1), q = 3 + u * 2.1; c.lineTo(x + Math.cos(a) * q, y - 1 + Math.sin(a) * q * 0.9); } c.stroke(); } c.restore(); el(c, x, y - 1, 3.4, 3, WH);
  }
  function cratere(c, h, t, j) {                                     // le trou et son fanion ; mobile, c'est Octave qui le porte
    const { x, y } = drapeau(h, j === g.i ? g.T : 0, F), pres = j === g.i ? clamp((70 - Math.hypot(g.b.x - x, g.b.y - y)) / 40, 0, 1) : 0, mob = h.va || h.or;
    if (mob) {
      el(c, x, y, CR, CR, terre(j)[4]); el(c, x + 3, y + 7, 33, 29, 'rgba(27,16,53,.25)');
      c.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.4, w = Math.sin(t * 9 + i * 2.4) * 6, q = 37 + w; c.strokeStyle = dark(CO, i % 2 ? 0.24 : 0.12); c.lineWidth = 11; c.beginPath(); c.moveTo(x + Math.cos(a) * 16, y + Math.sin(a) * 15); c.quadraticCurveTo(x + Math.cos(a + 0.35) * 30, y + Math.sin(a + 0.35) * 27, x + Math.cos(a) * q, y + Math.sin(a) * q * 0.92); c.stroke(); el(c, x + Math.cos(a) * q, y + Math.sin(a) * q * 0.92, 5.2, 5, light(CO, 0.35)); }
      el(c, x, y + 2, 27, 26, dark(CO, 0.24)); el(c, x, y - 1, 26.5, 24.5, CO); el(c, x - 13, y - 13, 5, 3, light(CO, 0.5), -0.7);
      for (const s of [-1, 1]) { el(c, x + s * 10, y + 19, 7, 7, WH); el(c, x + s * 10 + clamp((g.b.x - x) / 40, -2.4, 2.4), y + 20 + clamp((g.b.y - y) / 60, -1, 2), 3.3, 3.5, INK); li(c, INK, 3, x + s * 15, y + 11, x + s * 5, y + 14); }
      el(c, x, y - 3, 17, 15.5, light(CO, 0.3));
    } else { el(c, x, y + 1, 18.5, 17, terre(j)[6]); el(c, x, y - 1, 18, 16.5, light(terre(j)[0], 0.5)); }
    const Y = y - (mob ? 3 : 0); el(c, x, Y, 14, 12.6, INK); c.save(); c.beginPath(); c.ellipse(x, Y, 14, 12.6, 0, 0, TAU); c.clip(); el(c, x, Y + 7, 13, 10, '#3d2470'); c.restore();
    const L = pres * 22, top = Y - 52 - L, w = i => Math.sin(t * 5 + i * 1.7) * 2.6; if (g.over && j === g.i) return;
    li(c, 'rgba(27,16,53,.2)', 4, x + 1, Y + 2, x + 24, Y + 14); li(c, INK, 5, x, Y - L, x, top); li(c, WH, 2.6, x, Y - L, x, top);
    c.fillStyle = dark(CO, 0.25); c.beginPath(); c.moveTo(x, top); c.lineTo(x, top + 23); c.quadraticCurveTo(x + 15, top + 18 + w(1), x + 32, top + 13 + w(2)); c.quadraticCurveTo(x + 15, top + 6 + w(1), x, top); c.fill();
    c.fillStyle = CO; c.beginPath(); c.moveTo(x, top - 1); c.lineTo(x, top + 19); c.quadraticCurveTo(x + 15, top + 15 + w(1), x + 32, top + 10 + w(2)); c.quadraticCurveTo(x + 15, top + 3 + w(1), x, top - 1); c.fill(); el(c, x, top - 2, 3.6, 3.6, OR);
  }
  function decor(c, h, j, t) {                                       // tout ce qui bouge sur une île
    const T = j === g.i ? g.T : 0;
    for (const p of h.pub) public_(c, p, t, j === g.i && g.phase === 'entre' && !g.perdu || j === g.i - 1 && g.phase === 'vole' && u < 0.5);
    if (h.po) h.po.forEach((q, i) => portail(c, q[0], q[1], t, i));
    if (!h.va && !h.or) cratere(c, h, t, j);
    h.et.forEach((e, i) => { const y = e.y + Math.sin(t * 3 + i) * 2; if (e.on) { el(c, e.x + 3, e.y + 8, 9, 5, 'rgba(27,16,53,.2)'); etoile(c, e.x, y + 2, 10, '#b97410'); etoile(c, e.x, y - 1, 10, OR); el(c, e.x - 2.6, y - 3.4, 2.2, 1.6, WH, -0.5); } });
    h.pl.forEach((q, i) => planete(c, q, i, t, j));
    for (const q of h.oc) { const k = q.choc || 0, s = 1 + Math.sin(k * 14) * k * 0.28; el(c, q[0], q[1] + 12, 42, 26, 'rgba(27,16,53,.2)'); c.save(); c.translate(q[0], q[1] + 6); c.scale(0.64 * s, 0.64 * (2 - s)); octave(c, { mood: k > 0.1 ? 'effort' : 'grogne', t, look: clamp((g.b.x - q[0]) / 80, -1, 1), col: h.oc.length > 1 ? ['#ff5d73', VI, BL][h.oc.indexOf(q)] : '#ff5d73', arms: i => { const a = [2.6, 2.1, 1.75][i % 3], s = i < 3 ? 1 : -1; return [Math.cos(a) * 62 * s, Math.sin(a) * 46 + Math.sin(t * 2.4 + i) * 3]; } }); c.restore(); }
    if (h.ba) { const [x, y, L, w] = h.ba, a = T * w, X = Math.cos(a) * L, Y = Math.sin(a) * L; li(c, 'rgba(27,16,53,.24)', 15, x - X + 5, y - Y + 9, x + X + 5, y + Y + 9); li(c, dark(BL, 0.35), 15, x - X, y - Y + 4, x + X, y + Y + 4); li(c, BL, 14, x - X, y - Y - 2, x + X, y + Y - 2); for (const k of [-0.86, -0.5, 0.5, 0.86]) li(c, WH, 9, x + X * k * 0.98, y + Y * k * 0.98 - 2, x + X * k * 1.02, y + Y * k * 1.02 - 2); el(c, x, y + 4, 14, 13, dark(OR, 0.35)); el(c, x, y - 3, 14, 13, OR); el(c, x - 4, y - 7, 4, 2.6, WH, -0.5); }
    if (h.va || h.or) cratere(c, h, t, j);
  }
  function balleD(c, x, y, z = 0, k = 1) { const r = BR * k; el(c, x + 3 + z * 0.4, y + 5 + z, r * 1.05, r * 0.85, 'rgba(27,16,53,.32)'); el(c, x, y - z, r + 1.6, r + 1.6, INK); el(c, x, y - z, r, r, '#cfd6ee'); el(c, x - 1.2 * k, y - z - 1.4 * k, r * 0.82, r * 0.82, WH); }
  function joueur(c, t, x, y, o) {
    const w = o.p ?? 0, tour = plein && frappe < 0.75 && !g.over; c.save(); c.translate(x, y - 12 - o.z); el(c, 2, 20 + o.z, 13, 6, 'rgba(27,16,53,.24)');
    if (tour) c.scale(Math.cos(frappe * 26 * (1 - frappe * 0.5)), 1); else c.rotate(o.r || 0); c.scale(0.84, 0.84); pepin(c, { mood: tour ? 'ko' : o.mood, t, flap: o.flap }); c.restore();
  }
  function manche(c, a, d, x, y) {                                   // putter : tête derrière la balle, tenu par Pépin
    const b = g.b, hx = b.x - Math.cos(a) * d, hy = b.y - Math.sin(a) * d; li(c, INK, 4.6, x, y, hx, hy - 3); li(c, '#cfd6ee', 2.2, x, y, hx, hy - 3); c.save(); c.translate(hx, hy); c.rotate(a); re(c, -5, -10, 9, 21, dark(CO, 0.3), 3); re(c, -5, -12, 9, 21, CO, 3); re(c, 1, -10, 2.6, 17, light(CO, 0.5), 1.3); c.restore();
  }
  function visee(c, a, p) {                                    // pointillé : le début du coup seulement
    const b = Object.assign({}, g.b); tire(b, a, p, g.h); const N = g.i < 2 ? 230 : 130; for (let i = 1, d = 0, n = 17, e = Math.max(12, vit(p) * STEP * 4); i < 90; i++) { const x = b.x, y = b.y; if (pas(b, g.h, g.T + b.t) || (d += Math.hypot(b.x - x, b.y - y)) > N) break; if (d >= n) { n += e; const r = 2 + 3 * (1 - d / N); el(c, b.x, b.y, r + 1.8, r + 1.8, INK); el(c, b.x, b.y, r, r, p > ROUGE ? '#ff8a6b' : WH); } }   // en distance : tirer fort n'en montre pas plus, les points s'espacent
    c.lineCap = 'round'; c.strokeStyle = 'rgba(27,16,53,.35)'; c.lineWidth = 7; c.beginPath(); c.arc(g.b.x, g.b.y, 21, a + Math.PI - 1.1, a + Math.PI + 1.1); c.stroke(); c.strokeStyle = p > ROUGE ? CO : p > 0.5 ? '#ff9a2e' : OR; c.lineWidth = 5; c.beginPath(); c.arc(g.b.x, g.b.y, 21, a + Math.PI - 1.1 * p, a + Math.PI + 1.1 * p + 0.01); c.stroke();
    if (g.der) for (const s of [-1, 1]) { const q = a + Math.PI + s * 1.1 * g.der, X = Math.cos(q), Y = Math.sin(q); li(c, INK, 5, g.b.x + X * 16, g.b.y + Y * 16, g.b.x + X * 27, g.b.y + Y * 27); li(c, WH, 2.4, g.b.x + X * 16, g.b.y + Y * 16, g.b.x + X * 27, g.b.y + Y * 27); }   // repère blanc : la force du coup d'avant
  }
  function draw(c, t) {
    fige = t === dT ? fige + 1 : 0; dT = t; fond(c, t); const n = g.over ? g.i : Math.floor(g.cam), dd = D(), b = g.b, w = view.x1 - view.x0, hh = view.y1 - view.y0;
    for (const j of [n, n + 1]) { if (j >= trous.length || j > g.cam + 0.999 && j !== g.i) continue; const o = (g.cam - j) * dd; if (Math.abs(o) >= dd) continue; c.save(); c.translate(0, o); c.drawImage(toile(j), view.x0, view.y0, w, hh); decor(c, trous[j], j, t); c.restore(); }
    if (g.phase === 'entre' && u > 0.08 && g.i + 1 < trous.length) toile(g.i + 1);   // prépare l'île suivante pendant la fête
    if (g.over) return finale(c, t);
    const demo = !g.t, cy = t % 2 / 2, pret = libre(), v = g.vise && (pret || roule(150)) ? tir() : demo && cy < 0.8 ? { a: Math.atan2(g.h.cup[1] - b.y, g.h.cup[0] - b.x), p: 0.72 * ease(clamp((cy - 0.1) / 0.5, 0, 1)) } : null;
    if (g.phase === 'vole') {
      const o = (g.cam - g.i) * dd, e = u < 1 ? u * u * (3 - 2 * u) : 1, q = (g.cam - g.i + 1) * dd, X = g.b0[0] + (b.x - g.b0[0]) * e, Y = (g.b0[1] + q) * (1 - e) + (b.y + o) * e, z = Math.sin(e * Math.PI) * 70; balleD(c, X, Y, z, 1 + z / 90);
      const e2 = clamp(u * 1.1 - 0.05, 0, 1), x2 = pep.x0 + (b.x - 28 - pep.x0) * e2, y2 = (pep.y0 + q) * (1 - e2) + (b.y + o) * e2; for (let i = 0; i < 4; i++) el(c, x2 - 8 + Math.sin(t * 40 + i) * 3, y2 + 6 + i * 8 - z * 0.5, 7 - i * 1.4, 7 - i * 1.4, i % 2 ? OR : WH); joueur(c, t, x2, y2, { mood: 'joie', flap: 1, z: z * 0.5, r: Math.sin(t * 9) * 0.12 });
      const w = u > 0.4 && g.vise && tir(); if (w) { c.save(); c.translate(0, o); c.globalAlpha = 0.45; visee(c, w.a, w.p); c.restore(); }   // on peut viser l'île suivante avant d'arriver
    } else {
      if (vieille.length > 1 && (g.phase === 'vise' || g.phase === 'roule')) sillage(c, trace.length > 1 && g.phase === 'vise' ? trace : vieille, 'rgba(27,16,53,.22)');
      if (g.phase === 'roule') { const m = trace.length; for (let i = Math.max(1, m - 16); i < m; i++) { const p = trace[i], q = trace[i - 1]; if (!p || !q) continue; const k = (i - m + 16) / 16; c.globalAlpha = k * 0.75; c.strokeStyle = chaud ? OR : WH; c.lineCap = 'butt'; c.lineWidth = 3 + k * 9; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(p[0], p[1]); c.stroke(); } c.globalAlpha = 1; }
      const s = pep.saut / 0.28, z = Math.sin(s * Math.PI) * 22, x = pep.x + (pep.x0 - pep.x) * s, y = pep.y + (pep.y0 - pep.y) * s, a = v ? v.a : sens, fr = clamp(frappe / 0.09, 0, 1), d = v ? 15 + v.p * 30 : fr < 1 ? 45 - fr * 52 : 15, jo = g.phase === 'entre' && !g.perdu ? Math.abs(Math.sin(t * 10)) : 0;
      joueur(c, t, x, y, { mood: v && v.p > ROUGE ? 'peur' : pep.mood, flap: jo || (v ? v.p * 0.5 : 0), z: z + jo * 14, p: v?.p, r: v ? -pep.cote * v.p * 0.16 : 0 });
      const f = g.phase === 'vise' || v ? null : trace[0], but = f || [b.x, b.y];
      if (g.phase !== 'entre' && (g.phase === 'vise' || v || frappe < 0.35) && Math.hypot(x - but[0], y - but[1]) < 50) { if (f && frappe >= 0.05) { c.save(); c.translate(f[0] - b.x, f[1] - b.y); manche(c, a, -8, x - pep.cote * 13 - f[0] + b.x, y - 7 - f[1] + b.y); c.restore(); } else manche(c, a, d, x - pep.cote * 13, y - 7 - z); }
      if (v) { if (!pret) c.globalAlpha = 0.4; visee(c, v.a, v.p); c.globalAlpha = 1; } if (demo) doigt(c, cy, v?.p ?? 0);
      if (buzzer && g.phase === 'vise') { c.strokeStyle = CO; c.lineWidth = 6; c.beginPath(); c.arc(b.x, b.y, 32, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(sursis / 1.6, 0, 1)); c.stroke(); }
      const k = g.phase === 'entre' ? Math.max(0, 1 - u * 4) : g.phase === 'tombe' ? Math.max(0, 1 - u * 1.4) + Math.sin(Math.min(1, u * 2.5) * Math.PI) * 0.7 : 1; if (g.perdu) balleD(c, b.x, b.y, u * 60, 1); else if (g.phase === 'entre') { if (k > 0) { el(c, b.x, b.y + (1 - k) * 6, BR * (0.6 + k * 0.4), BR * (0.6 + k * 0.4), k > 0.5 ? WH : '#b7b0d6'); } } else if (k > 0) balleD(c, b.x, b.y, (k - 1) * 14 * (g.phase === 'tombe'), k);
      if (g.vise && !demo) { const q = g.vise; c.globalAlpha = 0.3; el(c, q.x0, q.y0, 13, 13, INK); li(c, INK, 5, q.x0, q.y0, q.x, q.y); c.globalAlpha = 0.75; el(c, q.x, q.y, 17, 17, WH); c.globalAlpha = 1; }
    }
    bandeau(c);
  }
  function doigt(c, k, p) {                                          // avant le premier toucher : un doigt tire vers le bas, puis lâche
    const x = 334, y = 400, Y = y + 10 + 120 * (k < 0.8 ? p : 0.72), l = clamp((k - 0.8) / 0.2, 0, 1), e = Math.min(1, k * 10);
    if (k < 0.8) { li(c, INK, 12, x, y, x, Y); li(c, WH, 6, x, y, x, Y); el(c, x, y, 8, 8, INK); el(c, x, y, 5, 5, WH); po(c, INK, x - 13, Y + 30, x + 13, Y + 30, x, Y + 46); }
    if (l) { c.globalAlpha = 0.6; balleD(c, g.b.x + (g.h.cup[0] - g.b.x) * l, g.b.y + (g.h.cup[1] - g.b.y) * l); }
    c.globalAlpha = e * (1 - l); const r = 21 + 7 * (1 - e) + 14 * l; el(c, x, Y, r, r, INK); el(c, x, Y, r - 5, r - 5, WH); c.globalAlpha = 1;
  }
  const sillage = (c, l, col) => { c.fillStyle = col; for (let i = 2; i < l.length; i += 3) if (l[i]) { c.beginPath(); c.arc(l[i][0], l[i][1], 2.4, 0, TAU); c.fill(); } };
  function bandeau(c) {                                              // une seule ligne sous le score : annonce, sinon trou et coups restants
    const y = 97; if (dit) { const n = dit.t, s = n < 0.16 ? back(n / 0.16) : n > 0.98 ? clamp((1.1 - n) / 0.12, 0, 1) : 1; if (s > 0) label(c, dit.s, W / 2, y, Math.min(29, 480 / dit.s.length) * s, dit.col); return; }
    if (g.phase === 'vole') return; const X = W / 2 - (g.serie ? 29 : 0); re(c, X - 86, y - 15, g.serie ? 230 : 172, 30, 'rgba(27,16,53,.82)', 15); if (g.serie) label(c, '×' + String(mult()).replace('.', ','), X + 107, y + 1, 18, '#ffe27a', null); label(c, 'Trou ' + (g.i + 1), X - 40, y + 1, 15, WH, null); for (let i = 0; i < 4; i++) { const x = X + 13 + i * 17, on = i >= g.coups; el(c, x, y, 6, 6, on ? WH : 'rgba(255,255,255,.25)'); if (on) el(c, x + 1, y + 1.6, 4, 3.4, '#cfd6ee'); }
  }
  function finale(c, t) {                                            // Octave sort du trou, le fanion sur la tête
    drapeau(g.h, g.T, F); const x = clamp(F.x, 80, 320), y = clamp(F.y, 236, 560), e = back(clamp((g.endT - 0.35) / 0.4, 0, 1)), k = 1.25 * e, bon = g.ases > 2;
    const pres = Math.hypot(pep.x - x, pep.y - y) < 110, m = pres ? clamp((g.endT - 0.3) / 0.35, 0, 1) : 0;   // trop près, Pépin est soufflé plus bas
    joueur(c, t, pep.x + (x - pep.x) * m, pep.y + (y + 122 - pep.y) * m, { mood: bon ? 'joie' : 'peur', flap: bon ? Math.abs(Math.sin(t * 9)) : 0.4, z: Math.sin(m * Math.PI) * 46 + (bon ? Math.abs(Math.sin(t * 9)) * 12 : 0) }); if (g.endT < 0.35) balleD(c, g.b.x, g.b.y);
    if (e > 0) { el(c, x, y + 34, 74 * e, 34 * e, INK); c.save(); c.translate(x, y + 8 - (e - 1) * 40); c.scale(k, k * (1 + Math.sin(g.endT * 16) * 0.05 * Math.max(0, 1.4 - g.endT))); octave(c, { mood: bon ? 'content' : 'grogne', t }); c.rotate(0.16); const w = Math.sin(t * 6) * 3; li(c, INK, 4.6, 0, -46, 0, -86); li(c, WH, 2.4, 0, -46, 0, -86); po(c, CO, 0, -88, 0, -68, 27, -78 + w); c.restore(); }
    if (g.endT > 0.5) { const s = back(clamp((g.endT - 0.5) / 0.2, 0, 1)), Y = 97; re(c, W / 2 - 172 * s, Y - 25 * s, 344 * s, 50 * s, INK, 25 * s); label(c, `${g.faits} trou${g.faits > 1 ? 's' : ''}, ${g.ases} en un coup`, W / 2, Y + 1, 21 * s, g.ases ? '#ffe27a' : WH); } else label(c, 'Terminé !', W / 2, 97, 29 * back(clamp(g.endT / 0.16, 0, 1)), WH);
  }

  return {
    g, update, draw, hint: [200, 2000],   // la main du socle balaie de côté : on la sort de l'écran, doigt() montre le vrai geste
    down(x, y) { if (!g.over) g.vise = { x0: x, y0: y, x, y }; },
    move(x, y) { const w = g.vise; if (!w) return; w.x = x; w.y = y; const dx = x - w.x0, dy = y - w.y0, l = Math.hypot(dx, dy); if (l > PULL + 20) { w.x0 += dx * (1 - (PULL + 20) / l); w.y0 += dy * (1 - (PULL + 20) / l); } },   // l'ancre suit, on corrige sans revenir de loin
    up() {                                                       // lâché un rien trop tôt, le coup attend un quart de seconde
      const w = g.vise && tir(); g.vise = null; if (!w || g.over || fige > 2 || globalThis.event?.type === 'pointercancel') return;   // en pause ou geste repris par le téléphone : pas de coup
      if (libre()) coup(w.a, w.p); else g.res = { ...w, t: 0.25 };
    },
    cancel() { g.vise = null; },                                     // si le socle l'appelle un jour, le test sur `event` ci-dessus peut partir
  };
}
