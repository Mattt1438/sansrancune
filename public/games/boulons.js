// Boulons : on démonte des machines plaque par plaque. Chaque boulon va dans sa boîte ou dans la réserve. Et il y a quelqu'un dedans.
import { TAU, clamp, lerp, ease, back, light, dark, mix, nf, rng, label, sprite } from '../core.js';
import { octave, pepin } from '../perso.js';

const COL = ['#ff3348', '#1f6bff', '#ffc815', '#0c9c58', '#9a3dff', '#2b2350'], NOM = ['rouge', 'bleu', 'jaune', 'vert', 'violet', 'noir'];
const INK = '#1b1035', CREAM = '#fff3d6', RED = '#e5253f', WOOD = '#c98a4b', TREE = '#4f8f2a';
const TIME = 72, G = 2500, FLY = 0.3, PLACES = 5, CHAIN = 1.7, SLOT = [76, 194], HOOK = 250;

/* ---------- Formes : chaque plaque est un polygone (points en repère machine, y vers le bas) ---------- */
const E = (x, y, rx, ry = rx, a = 0) => Array.from({ length: 44 }, (_, i) => { const t = i / 44 * TAU, u = Math.cos(t) * rx, v = Math.sin(t) * ry; return [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]; });
const P = (r, ...f) => {                 // polygone aux coins arrondis
  const o = [], n = f.length / 2, q = i => [f[(i + n) % n * 2], f[(i + n) % n * 2 + 1]];
  for (let i = 0; i < n; i++) {
    const [x, y] = q(i), A = q(i - 1), B = q(i + 1), la = Math.hypot(A[0] - x, A[1] - y), lb = Math.hypot(B[0] - x, B[1] - y), a = Math.min(r, la / 2) / la, b = Math.min(r, lb / 2) / lb;
    const x0 = lerp(x, A[0], a), y0 = lerp(y, A[1], a), x1 = lerp(x, B[0], b), y1 = lerp(y, B[1], b);
    for (let k = 0; k <= 6; k++) { const t = k / 6, s = 1 - t; o.push([s * s * x0 + 2 * s * t * x + t * t * x1, s * s * y0 + 2 * s * t * y + t * t * y1]); }
  }
  return o;
};
const R = (x, y, w, h, r = 18) => P(r, x - w / 2, y - h / 2, x + w / 2, y - h / 2, x + w / 2, y + h / 2, x - w / 2, y + h / 2);
const flip = l => l.map((v, i) => i % 2 ? v : -v);                      // jumelle de l'autre côté
const PF = (r, ...f) => P(r, ...flip(f));

/* ---------- Peintures ---------- */
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const bar = (c, x, y, w, h, col, r = h / 2) => { c.fillStyle = col; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, r); c.fill(); };
const arc = (c, x, y, r, a, b, w = 6, col = INK) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
const eye = (c, x, y, r = 13) => { dot(c, x, y, r, '#ffffff'); dot(c, x + r * 0.15, y + r * 0.2, r * 0.52, INK); dot(c, x - r * 0.1, y - r * 0.05, r * 0.18, '#ffffff'); };
const zig = (c, x0, x1, y, h, n, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x0, y); for (let i = 1; i <= n * 2; i++) c.lineTo(lerp(x0, x1, i / n / 2), y + (i % 2 ? h : 0)); c.fill(); };
const CORAIL = '#ff8b6e', CREME = '#ffeecb', CIEL = '#86cbff', LILAS = '#c9adff', OR = '#ffba4f', ROSE = '#ff9fc2', EAU = '#7ce0cc', ACIER = '#c4d0ea';

/* ---------- Machines, de la plus simple à la plus grosse. Deux par rang, une seule tirée par jour. ----------
   Plaque : [couleur, forme, boulons [x, y, autre plaque tenue], { h : hublots, d : peinture }], du fond vers l'avant.
   o : pilote [x, y, taille], p : son occupation. */
const MACHINES = [[
  { o: [0, 42, 1], p: 3, l: [                                            // télé
    [CORAIL, R(0, 46, 284, 216, 40), [[-86, 98], [62, 98]], { d: c => { for (const y of [10, 28, 46]) bar(c, 122, y, 22, 7, dark(CORAIL, 0.3)); dot(c, 122, 88, 9, CREME); } }],
    [CREME, R(-12, 44, 218, 158, 34), [[-92, -2], [68, -2]], { d: c => { dot(c, -52, 38, 15, INK); dot(c, 28, 38, 15, INK); dot(c, -56, 32, 5, '#ffffff'); dot(c, 24, 32, 5, '#ffffff'); arc(c, -12, 58, 30, 0.35, Math.PI - 0.35, 8); dot(c, -86, 62, 10, ROSE); dot(c, 62, 62, 10, ROSE); } }],
    [CIEL, P(16, -66, -48, -144, -176, -114, -192, -26, -104, 26, -104, 114, -192, 144, -176, 66, -48), [[-34, -76], [34, -76]]],
  ] },
  { o: [0, -60, 1], p: 1, l: [                                           // montgolfière
    [OR, P(14, -34, 30, 34, 30, 50, 98, 50, 160, -50, 160, -50, 98), [[0, 62], [0, 127]], { d: c => { bar(c, 0, 101, 110, 9, dark(OR, 0.3)); for (const x of [-30, 30]) bar(c, x, 132, 8, 34, dark(OR, 0.16)); } }],
    [CORAIL, P(54, -70, -194, 70, -194, 154, -120, 146, -30, 52, 92, -52, 92, -146, -30, -154, -120), [[-74, -62], [74, -62]], { d: c => { for (const x of [-78, 0, 78]) { c.fillStyle = light(CORAIL, 0.4); c.beginPath(); c.ellipse(x * 1.05, -60, 19, 150, -x * 0.0012, 0, TAU); c.fill(); } } }],
    [CREME, R(0, -62, 274, 78, 28), [[-114, -62], [114, -62]], { d: c => { zig(c, -140, 140, -102, 14, 9, ROSE); arc(c, 0, -62, 18, 0.3, Math.PI - 0.3, 7); eye(c, -32, -66, 12); eye(c, 32, -66, 12); } }],
  ] },
], [
  { o: [-80, -12, 1], p: 2, l: [                                         // poisson
    [OR, P(18, 34, -52, 166, -112, 140, 0, 166, 112, 34, 52), [[62, -36], [138, -58]], { d: c => { for (const k of [-1, 1]) bar(c, 128, k * 34, 34, 7, dark(OR, 0.24)); } }],
    [OR, P(18, -84, -50, -32, -178, 62, -150, 66, -50), [[14, -128], [4, -70]], { d: c => { for (const x of [-28, 44]) { c.save(); c.translate(x, -112); c.rotate(-0.15); bar(c, 0, 0, 7, 40, dark(OR, 0.24)); c.restore(); } } }],
    [CIEL, E(-28, 6, 136, 100), [[-46, 74], [-34, -66], [36, 28]], { h: [[-94, -20, 25]], d: c => { arc(c, -146, 34, 26, -0.5, 0.95, 8); for (const [x, y] of [[20, -40], [50, -14], [62, 58], [22, 74]]) arc(c, x, y, 13, -1.2, 1.2, 6, dark(CIEL, 0.2)); arc(c, -94, -20, 30, 0, TAU, 8, CREME); } }],
    [ROSE, E(36, 26, 74, 38, -0.28), [[-6, 40], [82, 14]]],
  ] },
  { o: [-66, -104, 0.9], p: 2, l: [                                      // canard
    [OR, P(44, -150, 40, -106, -46, 8, -46, 66, 36, 170, -44, 160, 104, 96, 178, -86, 178, -152, 124), [[-80, -22], [52, 92], [-98, 116]], { d: c => { arc(c, -44, 116, 30, 0.6, 2.3, 7, dark(OR, 0.2)); } }],
    [OR, E(-64, -90, 88), [[-4, -92], [-36, -40]], { h: [[-76, -112, 25]], d: c => { arc(c, -76, -112, 30, 0, TAU, 8, CREME);  } }],
    [CREME, E(54, 88, 92, 52, -0.18), [[106, 72], [4, 104]], { d: c => { for (const k of [0, 1]) arc(c, 60 + k * 20, 86 - k * 4, 26, 0.3, 2, 7, dark(OR, 0.12)); } }],
    [CORAIL, P(18, -100, -108, -190, -76, -188, -46, -96, -34), [[-160, -64], [-112, -72, 1]], { d: c => bar(c, -150, -52, 90, 5, dark(CORAIL, 0.3)) }],
  ] },
], [
  { o: [0, -46, 0.95], p: 0, l: [                                        // fusée
    [OR, P(18, -48, 70, 48, 70, 40, 146, 0, 196, -40, 146), [[0, 97], [0, 152]], { d: c => { c.fillStyle = CORAIL; c.beginPath(); c.ellipse(0, 146, 24, 38, 0, 0, TAU); c.fill(); } }],
    [CORAIL, P(18, -40, 14, -146, 86, -152, 160, -40, 112), [[-56, 66], [-116, 114]], { d: c => { c.save(); c.translate(-92, 122); c.rotate(0.35); bar(c, 0, 6, 8, 30, CREME); c.restore(); } }],
    [CORAIL, PF(18, -40, 14, -146, 86, -152, 160, -40, 112), [[56, 66], [116, 114]], { d: c => { c.save(); c.translate(92, 122); c.rotate(-0.35); bar(c, 0, 6, 8, 30, CREME); c.restore(); } }],
    [CREME, P(40, -42, -160, 42, -160, 82, -70, 82, 60, 56, 118, -56, 118, -82, 60, -82, -70), [[20, -112], [0, 28]], { h: [[0, -52, 33]], d: c => { arc(c, 0, -52, 39, 0, TAU, 10, CIEL); for (const x of [-30, 30]) bar(c, x, 88, 12, 30, ACIER); } }],
    [CORAIL, P(20, -66, -92, -44, -150, 0, -198, 44, -150, 66, -92), [[0, -158], [-30, -112]], { d: c => bar(c, 0, -96, 150, 8, dark(CORAIL, 0.24)) }],
    [CIEL, R(0, 28, 188, 48, 20), [[-68, 28], [68, 28]], { d: c => { for (const x of [-30, 0, 30]) { dot(c, x, 28, 7, CREME); } } }],
  ] },
  { o: [-34, 42, 1], p: 2, l: [                                          // sous-marin
    [ACIER, P(14, 100, 16, 146, -42, 176, -24, 152, 38, 176, 98, 146, 116, 100, 60), [[118, 38], [154, -8]]],
    [CORAIL, P(18, -104, 90, 84, 90, 60, 172, -74, 172), [[-32, 110], [14, 146]], { d: c => bar(c, -26, 146, 32, 8, CREME) }],
    [CORAIL, P(12, -66, -16, -48, -104, -8, -104, -8, -148, -70, -148, -70, -190, 34, -190, 34, -104, 54, -104, 68, -16), [[2, -28], [14, -132]], { d: c => { dot(c, -64, -169, 13, CIEL); bar(c, 4, -82, 74, 9, CREME); } }],
    [OR, E(-10, 40, 160, 90), [[28, 36], [-132, 66], [70, 98], [-78, -22]], { h: [[-34, 34, 31]], d: c => { arc(c, -128, 40, 22, 0.9, 2.2, 7); } }],
    [CREME, R(-12, 34, 220, 74, 36), [[-98, 34], [78, 34]], { h: [[-34, 34, 30]], d: c => { arc(c, -34, 34, 36, 0, TAU, 8, CIEL);  } }],
  ] },
], [
  { o: [0, -98, 0.95], p: 0, l: [                                        // robot
    [LILAS, P(16, -78, 74, -22, 74, -22, 158, -12, 190, -92, 190, -78, 158), [[-50, 99], [-50, 158]], { d: c => bar(c, -50, 182, 90, 10, dark(LILAS, 0.28)) }],
    [LILAS, PF(16, -78, 74, -22, 74, -22, 158, -12, 190, -92, 190, -78, 158), [[50, 99], [50, 158]], { d: c => bar(c, 50, 182, 90, 10, dark(LILAS, 0.28)) }],
    [LILAS, P(20, -60, -46, -156, -22, -176, 70, -160, 94, -138, 78, -116, 94, -108, 66, -120, 22, -60, 10), [[-74, -20], [-140, 26]]],
    [LILAS, PF(20, -60, -46, -156, -22, -176, 70, -160, 94, -138, 78, -116, 94, -108, 66, -120, 22, -60, 10), [[74, -20], [140, 26]]],
    [CIEL, R(0, 20, 196, 200, 34), [[0, -61], [4, 46], [-78, 62]], { d: c => { for (const y of [-52, -36]) bar(c, 84, y, 14, 7, dark(CIEL, 0.24)); } }],
    [CREME, P(26, -76, -172, -14, -172, -12, -196, 12, -196, 14, -172, 76, -172, 76, -40, -76, -40), [[-52, -144], [52, -66]], { h: [[0, -108, 32]], d: c => { arc(c, 0, -108, 38, 0, TAU, 10, CORAIL); bar(c, 0, -58, 36, 7, INK); dot(c, 0, -190, 8, CORAIL); } }],
    [OR, R(4, 46, 122, 76, 22), [[-36, 46], [44, 46]], { d: c => { arc(c, 4, 54, 20, Math.PI, TAU, 6); c.strokeStyle = RED; c.lineWidth = 5; c.beginPath(); c.moveTo(4, 54); c.lineTo(14, 42); c.stroke(); } }],
  ] },
  { o: [-8, -40, 0.95], p: 3, l: [                                       // escargot
    [ROSE, P(14, -140, 0, -172, -110, -146, -134, -122, -70, -112, -70, -94, -134, -66, -112, -90, 0), [[-148, -106], [-90, -106]]],
    [CORAIL, P(14, 68, -34, 78, -168, 72, -168, 72, -190, 142, -190, 142, -168, 130, -168, 130, -34), [[95, -77], [107, -140]], { d: c => bar(c, 107, -168, 80, 9, dark(CORAIL, 0.3)) }],
    [ROSE, P(36, -166, -36, -76, -36, -62, 56, 130, 62, 182, 176, -122, 178, -170, 90), [[-122, 34], [10, 92], [124, 146]], { d: c => { arc(c, -146, 62, 20, 0.5, 1.8, 7); for (const x of [-60, -10, 40]) bar(c, x, 162, 26, 7, dark(ROSE, 0.2)); } }],
    [OR, E(48, 8, 116), [[-42, 34], [92, 93], [34, -56]], { h: [[-20, -52, 23]], d: c => { arc(c, -20, -52, 28, 0, TAU, 8, CREME); for (let i = 0; i < 9; i++) { const a = i * 0.7 + 1.4; bar(c, 48 + Math.cos(a) * 98, 8 + Math.sin(a) * 98, 10, 10, dark(OR, 0.2)); } } }],
    [CREME, E(56, 0, 82), [[0, 37], [119, -34], [68, 29]], { d: c => arc(c, 60, 0, 60, 0.9, 2.2, 8, dark(CREME, 0.18)) }],
    [CORAIL, E(61, -4, 52), [[31, -4], [91, -4]], { d: c => { arc(c, 61, -4, 32, 3.8, 5.6, 7, CREME); arc(c, 61, -4, 32, 0.6, 2.4, 7, CREME); } }],
  ] },
], [
  { o: [0, 8, 1], p: 0, l: [                                             // crabe
    [CORAIL, P(14, -44, 12, -140, 70, -170, 178, -140, 182, -112, 128, -96, 134, -94, 184, -64, 184, -44, 110), [[-84, 64], [-134, 122]]],
    [CORAIL, PF(14, -44, 12, -140, 70, -170, 178, -140, 182, -112, 128, -96, 134, -94, 184, -64, 184, -44, 110), [[84, 64], [134, 122]]],
    [CORAIL, P(18, -34, 14, -34, -34, -90, -56, -104, -98, -156, -98, -160, -44, -110, 0), [[-64, -10], [-132, -72]]],
    [CORAIL, PF(18, -34, 14, -34, -34, -90, -56, -104, -98, -156, -98, -160, -44, -110, 0), [[64, -10], [132, -72]]],
    [ROSE, P(18, -156, -48, -178, -110, -170, -176, -128, -196, -138, -142, -118, -138, -92, -186, -80, -122, -100, -48), [[-154, -122], [-108, -106]], { d: c => bar(c, -132, -60, 40, 7, dark(ROSE, 0.2)) }],
    [ROSE, PF(18, -156, -48, -178, -110, -170, -176, -128, -196, -138, -142, -118, -138, -92, -186, -80, -122, -100, -48), [[154, -122], [108, -106]], { d: c => bar(c, 132, -60, 40, 7, dark(ROSE, 0.2)) }],
    [ROSE, E(0, 42, 128, 92), [[-101, 20], [101, 20], [0, 61]], { h: [[0, 0, 32]], d: c => { arc(c, 0, 0, 38, 0, TAU, 9, CREME); for (const [x, y] of [[-62, 104], [66, 102], [44, -26]]) dot(c, x, y, 9, dark(ROSE, 0.16)); } }],
    [CREME, R(0, 81, 136, 80, 32), [[-44, 74], [44, 74], [0, 100]]],
  ] },
  { o: [0, -72, 1], p: 3, l: [                                           // chat
    [LILAS, P(18, 50, 82, 122, 84, 140, 60, 114, 14, 134, -34, 178, -10, 178, 116, 140, 176, 50, 176), [[82, 101], [148, 14]], { d: c => { bar(c, 158, 70, 40, 9, dark(LILAS, 0.2)); } }],
    [LILAS, P(54, -76, -40, 76, -40, 120, 178, -120, 178), [[0, -14], [0, 88], [74, 56]], { d: c => { for (const y of [40, 64]) bar(c, -84, y, 36, 9, dark(LILAS, 0.2)); } }],
    [LILAS, P(14, -100, -80, -106, -192, -20, -132), [[-82, -152], [-56, -110]], { d: c => { c.fillStyle = ROSE; c.beginPath(); c.moveTo(-92, -128); c.lineTo(-96, -174); c.lineTo(-60, -140); c.fill(); } }],
    [LILAS, PF(14, -100, -80, -106, -192, -20, -132), [[82, -152], [56, -110]], { d: c => { c.fillStyle = ROSE; c.beginPath(); c.moveTo(92, -128); c.lineTo(96, -174); c.lineTo(60, -140); c.fill(); } }],
    [CREME, E(0, -70, 114, 82), [[-84, -68], [84, -68], [0, -131]], { h: [[0, -78, 33]], d: c => { arc(c, 0, -78, 38, 0, TAU, 9, ROSE); arc(c, -11, -32, 11, 0.1, Math.PI - 0.1, 6); arc(c, 11, -32, 11, 0.1, Math.PI - 0.1, 6); for (const k of [-1, 1]) for (const y of [-40, -26]) bar(c, k * 58, y, 40, 5, INK); } }],
    [CREME, E(0, 90, 58, 64), [[0, 52], [0, 128]], { d: c => { for (const k of [-1, 1]) arc(c, k * 26, 88, 14, 0.4, 2.2, 6, dark(CREME, 0.16)); } }],
    [ROSE, R(-72, 154, 92, 56, 26), [[-94, 152], [-48, 152]], { d: c => bar(c, -71, 172, 5, 18, dark(ROSE, 0.26)) }],
    [ROSE, R(72, 154, 92, 56, 26), [[94, 152], [48, 152]], { d: c => bar(c, 71, 172, 5, 18, dark(ROSE, 0.26)) }],
  ] },
], [
  { o: [0, 6, 1.5], p: 4, l: [                                           // la tête d'Octave
    [ROSE, P(20, -44, 30, -150, 60, -178, 124, -152, 180, -116, 170, -128, 126, -60, 100), [[-74, 62], [-146, 130]], { d: c => { dot(c, -128, 160, 7, light(ROSE, 0.5)); } }],
    [ROSE, PF(20, -44, 30, -150, 60, -178, 124, -152, 180, -116, 170, -128, 126, -60, 100), [[74, 62], [146, 130]], { d: c => { dot(c, 128, 160, 7, light(ROSE, 0.5)); } }],
    [CORAIL, P(18, -64, 50, -6, 50, -10, 130, -46, 190, -98, 186, -90, 150, -62, 126), [[-34, 86], [-58, 158]]],
    [CORAIL, PF(18, -64, 50, -6, 50, -10, 130, -46, 190, -98, 186, -90, 150, -62, 126), [[34, 86], [58, 158]]],
    ['#ff7088', E(0, -34, 136, 148), [[0, -152], [0, 46], [113, -4]], { d: c => { dot(c, -92, -104, 17, light('#ff7088', 0.4)); dot(c, -62, -134, 8, light('#ff7088', 0.4)); dot(c, -112, -4, 8, dark('#ff7088', 0.14)); dot(c, -98, 20, 5, dark('#ff7088', 0.14)); } }],
    ['#ffffff', E(-52, -42, 47, 57), [[-46, -80], [-40, -20]], { d: c => dot(c, -40, -22, 25, INK) }],
    ['#ffffff', E(52, -42, 47, 57), [[46, -80], [40, -20]], { d: c => dot(c, 40, -22, 25, INK) }],
    [CREME, R(0, 46, 128, 50, 20), [[-42, 46], [42, 46]], { d: c => { for (const x of [-21, 21]) bar(c, x, 46, 4, 60, dark(CREME, 0.3)); } }],
    ['#6a3fb5', P(12, -118, -142, 0, -98, 118, -142, 118, -88, 0, -44, -118, -88), [[-86, -106], [86, -106]]],
    [OR, P(14, -82, -130, -56, -200, 56, -200, 82, -130), [[-40, -168], [40, -168]], { d: c => bar(c, 0, -137, 170, 10, dark(OR, 0.28)) }],
  ] },
]];

/* ---------- Géométrie ---------- */
function build(m, k) {                   // k : 1, ou -1 pour la machine en miroir
  const plates = m.l.map(([col, raw, , ex = {}], z) => {
    const pts = raw.map(([x, y]) => [x * k, y]); let A = 0, X = 0, Y = 0, J = 0, r = 0;
    for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length], q = a * d - c * b; A += q; X += (a + c) * q; Y += (b + d) * q; }
    X /= 3 * A; Y /= 3 * A; for (const p of pts) { p[0] -= X; p[1] -= Y; r = Math.max(r, Math.hypot(p[0], p[1])); }
    for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length]; J += (a * d - c * b) * (a * a + a * c + c * c + b * b + b * d + d * d); }
    return { z, col, pts, r, cx: X, cy: Y, m: Math.abs(A) / 2, I: Math.abs(J) / 12, h: (ex.h || []).map(([x, y, q]) => [x * k - X, y - Y, q]), d: ex.d, k, b: [] };
  }), bolts = [];
  m.l.forEach(([, , l], z) => l.forEach(([x, y, also]) => { const b = { i: bolts.length, x: x * k, y, z, on: [plates[z]] }; if (also !== undefined) b.on.push(plates[also]); for (const p of b.on) p.b.push(b); bolts.push(b); }));
  return { plates, bolts, o: [m.o[0] * k, m.o[1], m.o[2]], prop: m.p };
}
const fix = n => n * 0.618034 % 1;       // petite variation figée : mêmes gestes, même score
const spin = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
// La plaque, tournée de `a` et posée en (x, y), cache-t-elle ce point ?
function hides(p, x, y, a, px, py) {
  const [u, v] = spin(px - x, py - y, -a); if (u * u + v * v > p.r * p.r) return false;
  for (const [hx, hy, hr] of p.h) if ((u - hx) ** 2 + (v - hy) ** 2 < hr * hr) return false;
  let inn = false; const l = p.pts;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > v !== l[j][1] > v && u < (l[j][0] - l[i][0]) * (v - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) inn = !inn;
  return inn;
}
const rest = (p, b) => { let a = -Math.PI / 2 - Math.atan2(b.y - p.cy, b.x - p.cx); while (a < -Math.PI) a += TAU; return a; };   // pendue à b : le poids passe dessous
const hang = (p, b, a) => { const [x, y] = spin(p.cx - b.x, p.cy - b.y, a); return [b.x + x, b.y + y]; };

/* ---------- Preuve et dosage ----------
   Au repos, l'état d'une machine ne dépend que des boulons enlevés (un masque de bits) : la suite des boîtes est fixe et se remplit dès qu'elle peut. */
function logic(S) {
  const n = S.bolts.length, all = 2 ** n - 1;
  const info = S.plates.map(p => {
    const under = f => S.bolts.reduce((m, q) => q.z < p.z && f(q) ? m | 1 << q.i : m, 0);
    return { bits: p.b.reduce((m, b) => m | 1 << b.i, 0), still: under(q => hides(p, p.cx, p.cy, 0, q.x, q.y)), hang: new Map(p.b.map(b => { const a = rest(p, b), [x, y] = hang(p, b, a); return [1 << b.i, under(q => hides(p, x, y, a, q.x, q.y))]; })) };
  });
  const free = R => { let c = 0; for (const p of info) { const l = p.bits & ~R; if (l) c |= l & l - 1 ? p.still : p.hang.get(l); } return all & ~R & ~c; };   // boulons prenables
  return { n, all, info, free };
}
const have = new Int8Array(6);
export function boxes(L, R) {             // → { res : boulons en réserve, want : masque des couleurs demandées, k : boîtes parties }
  have.fill(0); for (let i = 0; i < L.c.length; i++) if (R >> i & 1) have[L.c[i]]++;
  const q = L.boxes; let a = 0, b = 1, nx = 2, k = 0;
  for (let go = true; go;) { go = false; if (a < q.length && have[q[a]] >= 3) { have[q[a]] -= 3; a = nx++; k++; go = true; } if (b < q.length && have[q[b]] >= 3) { have[q[b]] -= 3; b = nx++; k++; go = true; } }
  let res = 0, want = 0, sum = 0; for (let c = 0; c < 6; c++) sum += have[c]; res = sum;
  if (a < q.length) { want |= 1 << q[a]; res -= have[q[a]]; } if (b < q.length && q[b] !== q[a]) { want |= 1 << q[b]; res -= have[q[b]]; }
  return { res, want, k };
}
export function solve(L, S, cap, from = 0) {   // un ordre complet sans jamais dépasser `cap` en réserve, ou null
  const seen = new Set(), path = []; let budget = 1500;
  const go = R => {
    if (R === S.all) return true; if (seen.has(R) || budget-- <= 0) return false; seen.add(R);
    const f = S.free(R), { want, res } = boxes(L, R);
    for (const pass of [1, 0]) for (let i = 0; i < S.n; i++) if (f >> i & 1 && (want >> L.c[i] & 1) === pass) if (pass || res < cap) { path.push(i); if (go(R | 1 << i)) return true; path.pop(); }
    return false;
  };
  return go(from) ? path : null;
}
// Part des parties perdues par un joueur qui prend une couleur demandée quand il en voit une, sinon n'importe quoi.
function risk(L, S, r, N) {
  let ko = 0; const pick = m => { let n = 0; for (let x = m; x; x &= x - 1) n++; for (n = Math.floor(r() * n); n--;) m &= m - 1; return m & -m; };
  for (let k = 0; k < N; k++) for (let R = 0; R !== S.all;) { const f = S.free(R), { want, res } = boxes(L, R); let good = 0; for (let i = 0; i < S.n; i++) if (f >> i & 1 && want >> L.c[i] & 1) good |= 1 << i; R |= pick(good || f); if (!good && res + 1 >= PLACES) { ko++; break; } }
  return ko / N;
}
// kinds : nombre de couleurs, rust : boulons rouillés, cap : réserve suffisante en jouant bien, risk : danger visé.
const PLAN = [
  { kinds: 2, cap: 0, risk: 0 },
  { kinds: 3, cap: 1, risk: 0.02 },
  { kinds: 4, cap: 1, risk: 0.08 },
  { kinds: 5, cap: 1, risk: 0.15, rust: 2, say: 'Ça rouille !' },
  { kinds: 5, cap: 1, risk: 0.24, rust: 2, move: 1, say: 'Elle bouge !' },
  { kinds: 6, cap: 2, risk: 0.1, rust: 3, move: 1, say: 'Où est Pépin ?' },
];
// Un tirage par machine, dérivé de la graine du jour : pareil pour tous. Un essai par pas de simulation, pendant la machine précédente.
function* craft(seed, i) {
  const r = rng(seed + i * 0x9e3779b1 >>> 0), W = PLAN[i], S = build(r.pick(MACHINES[i]), r() < 0.5 ? 1 : -1), Q = logic(S), nb = Q.n / 3; let best = null;
  yield;
  for (let k = 0; k < 360 || !best; k++) {
    const kinds = r.shuffle([0, 1, 2, 3, 4, 5]).slice(0, W.kinds), q = r.shuffle([...kinds, ...Array.from({ length: nb - W.kinds }, () => r.pick(kinds))]);
    const L = { boxes: q, c: r.shuffle(q.flatMap(c => [c, c, c])) }; if (q[0] === q[1]) continue;
    const f = Q.free(0); let easy = 0; for (let j = 0; j < Q.n; j++) if (f >> j & 1 && (L.c[j] === q[0] || L.c[j] === q[1])) easy++;
    if (easy < 2 || !solve(L, Q, W.cap)) { yield; continue; }
    yield; const calm = W.cap && solve(L, Q, W.cap - 1); yield; if (calm && W.cap > 1) continue;            // la dernière machine oblige à garder deux boulons en réserve
    const v = Math.abs(risk(L, Q, r, 60) - W.risk) + (calm ? 0.04 : 0);
    if (!best || v < best.v) best = { ...L, v }; if (v < (k > 80 ? 0.05 : 0.02)) break;
    yield;
  }
  S.bolts.forEach((b, j) => { b.c = best.c[j]; }); for (const b of r.shuffle(S.bolts).slice(0, W.rust || 0)) b.rust = 1;
  return { ...S, ...Q, c: best.c, boxes: best.boxes, v: best.v, move: W.move || 0, say: W.say };
}
const finish = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
export const machine = (seed, i) => finish(craft(seed, i)), COUNT = PLAN.length;   // pour les tests

/* ---------- Dessins ---------- */
function drive(c, k, x, y, r, col) {     // l'empreinte de chaque vis : fente, croix, rond, triangle, étoile, carré
  c.fillStyle = col; c.beginPath();
  if (k === 0) c.roundRect(x - r * 1.05, y - r * 0.32, r * 2.1, r * 0.64, r * 0.2);
  else if (k === 1) { c.rect(x - r, y - r * 0.32, r * 2, r * 0.64); c.rect(x - r * 0.32, y - r, r * 0.64, r * 2); }
  else if (k === 2) c.arc(x, y, r * 0.82, 0, TAU);
  else if (k === 3) { c.moveTo(x, y - r); c.lineTo(x + r * 1.02, y + r * 0.76); c.lineTo(x - r * 1.02, y + r * 0.76); }
  else if (k === 4) for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - TAU / 4, q = i % 2 ? r * 0.5 : r * 1.16; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  else c.roundRect(x - r * 0.76, y - r * 0.76, r * 1.52, r * 1.52, r * 0.16);
  c.fill();
}
const inkOf = k => k === 2 ? '#5a3a00' : '#ffffff';
const hexa = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.lineJoin = 'round'; c.lineWidth = 5; c.stroke(); c.fill(); };
let SP = null;
function sprites() {
  const head = (c, h, k) => {
    c.fillStyle = c.strokeStyle = dark(COL[k], 0.42); hexa(c, h, h + 2.6, 12); c.fillStyle = c.strokeStyle = COL[k]; hexa(c, h, h - 0.6, 12);
    c.save(); c.beginPath(); c.arc(h, h - 0.6, 10.6, 0, TAU); c.fillStyle = light(COL[k], 0.2); c.fill(); c.restore(); drive(c, k, h, h - 0.6, 7.2, inkOf(k));
  };
  SP = {
    fix: COL.map((_, k) => sprite(48, (c, h) => { c.fillStyle = 'rgba(20,10,46,.28)'; c.beginPath(); c.arc(h + 1.5, h + 4, 18, 0, TAU); c.fill(); dot(c, h, h + 1.6, 17.6, '#b99a72'); dot(c, h, h, 17.6, '#fffaf0'); head(c, h, k); })),
    fly: COL.map((_, k) => sprite(48, (c, h) => head(c, h, k))),
    rust: sprite(48, (c, h) => { for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2; dot(c, h + Math.cos(a) * 16, h + Math.sin(a) * 16 + 1.5, 7, '#7a3410'); } for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2; dot(c, h + Math.cos(a) * 16, h + Math.sin(a) * 16 - 0.5, 6.2, i % 2 ? '#c8621c' : '#e07f2e'); dot(c, h + Math.cos(a) * 15 - 1.5, h + Math.sin(a) * 15 - 2, 2, '#f7ad62'); } }),
  };
}
const pic = (c, s, x, y, k = 1, a = 0) => { if (!a) return c.drawImage(s, x - 24 * k, y - 24 * k, 48 * k, 48 * k); c.save(); c.translate(x, y); c.rotate(a); c.drawImage(s, -24 * k, -24 * k, 48 * k, 48 * k); c.restore(); };
function trace(p) {
  const t = p.path = new Path2D(); p.pts.forEach(([x, y], i) => i ? t.lineTo(x, y) : t.moveTo(x, y)); t.closePath();
  for (const [x, y, r] of p.h) { t.moveTo(x + r, y); t.arc(x, y, r, 0, TAU, true); t.closePath(); }
}
function plate(c, p, x, y, a, up = 0) {  // up : décollement, pour l'ombre
  if (!p.path) trace(p);
  const go = (dx, dy, col) => { c.save(); c.translate(x + dx, y + dy); c.rotate(a); c.fillStyle = col; c.fill(p.path, 'evenodd'); c.restore(); };
  go(3 + up * 8, 10 + up * 14, 'rgba(20,10,46,.2)'); go(0, 6, dark(p.col, 0.36));
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = light(p.col, 0.5); c.fill(p.path, 'evenodd'); c.clip(p.path, 'evenodd');
  const [u, v] = spin(1.5, 3.4, -a); c.translate(u, v); c.fillStyle = p.col; c.fill(p.path, 'evenodd');
  if (p.d) { c.translate(-u - p.cx, -v - p.cy); c.scale(p.k, 1); p.d(c); } c.restore();
}
// Ce qui est caché se devine en creux, ton sur ton : on peut prévoir, mais pas confondre avec un vrai boulon.
function relief(c, b, s) { const d = s.p.col === '#6a3fb5' ? light(s.p.col, 0.34) : dark(s.p.col, 0.32); c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.clip(s.p.path, 'evenodd'); c.rotate(-s.a); c.translate(-s.x, -s.y); c.strokeStyle = d; c.lineWidth = 3; c.beginPath(); c.arc(b.x, b.y, 13.5, 0, TAU); c.stroke(); drive(c, b.c, b.x, b.y, 7.2, d); c.restore(); }
function crate(c, x, y, b, now, t) {     // boîte de trois places, centrée en (x, y)
  const col = COL[b.c], sq = b.sq || 0, shut = clamp((now - b.shut) / 0.12, 0, 1);
  c.save(); c.translate(x, y + 28); c.scale(1 + sq * 0.05, 1 - sq * 0.1); c.translate(0, -28);
  bar(c, 0, 5, 108, 56, dark(col, 0.42), 13); bar(c, 0, 0, 108, 56, col, 13); bar(c, 0, -23.5, 92, 4, light(col, 0.5));
  bar(c, 0, 2, 98, 36, b.c === 5 ? '#120b2c' : dark(col, 0.66), 11);
  for (let i = 0; i < 3; i++) { const sx = (i - 1) * 32; if (i < b.got) pic(c, SP.fly[b.c], sx, 2, 0.98); else { dot(c, sx, 2, 12.5, mix(dark(col, 0.66), col, 0.3)); drive(c, b.c, sx, 2, 6.4, b.c === 5 ? '#8d80c4' : mix(dark(col, 0.5), light(col, 0.3), 0.75)); } }
  if (shut > 0) { c.save(); c.beginPath(); c.roundRect(-54, -28, 108, 56, 13); c.clip(); const ly = -56 * (1 - shut); bar(c, 0, ly + 3, 108, 56, dark(col, 0.3), 13); bar(c, 0, ly - 2, 108, 56, light(col, 0.12), 13); drive(c, b.c, 0, ly - 2, 14, inkOf(b.c)); c.restore(); }
  c.restore();
}

export function create(env) {
  const { fx, snd, pal, view } = env, seed = env.seed, made = [machine(seed, 0)];
  let next = craft(seed, 1);
  const g = { lv: -1, M: null, bolts: [], poses: [], open: [null, null], all: [], nx: 2, res: [], fly: [], junk: [], spill: [], later: [], ph: 'jeu', pt: 0, clock: 0, left: TIME, score: 0, chain: 0, fell: -9, peak: 0, tilt: 0, tv: 0, mx: 0, look: 0, msg: null, run: 0, runT: 0, joy: 0, fear: 0, scrap: 0, best: 0, done: 0, tip: 0 };
  const up = Math.max(view.y0 * 0.8, -62), low = clamp((view.y1 - 720) * 0.55, 0, 46), BY = 124 + up, RY = 190 + up * 0.72, CX = 200, CY = 420 + (up * 0.4 + low) * 0.5, FLOOR = 650 + low;
  const slotR = i => 148 + i * 46, clouds = Array.from({ length: 5 }, (_, i) => [Math.random(), 0.12 + i * 0.11, 0.7 + Math.random() * 0.7, 3 + Math.random() * 5]);
  const add = (n, x, y, col = '#ffffff', size = 20, life) => { n = Math.round(n); g.score += n; env.score(g.score); if (x !== undefined) fx.text(clamp(x, 50, 350), y, '+' + nf(n), col, size, life); };
  const say = (s, size = 30, life = 1.2, sub = '', y = FLOOR + 22) => { g.msg = { s, size, life, sub, y, t: 0 }; };   // une seule annonce à la fois
  const toW = (x, y) => { const [u, v] = spin(x, y + HOOK, g.tilt); return [CX + g.mx + u, CY - HOOK + v]; };
  const toM = (x, y) => { const [u, v] = spin(x - CX - g.mx, y - CY + HOOK, -g.tilt); return [u, v - HOOK]; };
  const queueX = k => 282 + Math.min(k, 3) * 40;

  function open(i) {
    const M = g.M = made[g.lv = i] ||= finish(next); next = i + 1 < COUNT && !made[i + 1] ? craft(seed, i + 1) : null;
    g.ph = i ? 'in' : 'jeu'; g.pt = 0; g.t0 = g.clock; g.peak = 0; g.res = []; g.R = 0; g.chain = 0;
    g.bolts = M.bolts.map(b => ({ ...b, st: 0, rust: b.rust || 0, sq: 0 }));                                // st : 0 vissé, 1 on le dévisse, 2 parti
    g.poses = M.plates.map(p => ({ p, st: 0, a: 0, w: 0, x: p.cx, y: p.cy, piv: null, sh: 0 }));            // st : 0 fixe, 1 pend, 2 partie
    g.all = M.boxes.map((c, k) => ({ c, k, due: 0, got: 0, slot: k < 2 ? k : -1, at: i ? g.clock + 0.1 + k * 0.08 : -9, shut: 1e9, last: 0, sq: 0 }));
    g.open = [g.all[0], g.all[1]]; g.nx = 2; g.lead = M.plates.length;
  }
  const covers = (s, x, y) => hides(s.p, s.x, s.y, s.a, x, y);
  const lid = b => { for (let z = g.poses.length - 1; z > b.z; z--) if (g.poses[z].st < 2 && covers(g.poses[z], b.x, b.y)) return g.poses[z]; return null; };   // la plaque qui le cache

  /* Les boîtes : la logique est immédiate, seuls les vols prennent du temps. Taper vite ne coûte donc jamais une place. */
  function store(c, x, y) {
    const b = g.open.filter(b => b && b.c === c && b.due < 3).sort((p, q) => q.due - p.due)[0];
    if (!b) { let i = 0; while (g.res.some(r => r.slot === i)) i++; g.res.push({ c, slot: i }); g.fly.push({ c, x0: x, y0: y, x1: slotR(i), y1: RY, t0: g.clock, t1: g.clock + FLY, res: g.res.at(-1) }); return false; }
    const seat = b.due++, land = Math.max(g.clock + FLY, b.at + 0.24, b.last + 0.05); b.last = land;
    g.fly.push({ c, x0: x, y0: y, x1: SLOT[b.slot] + (seat - 1) * 32, y1: BY + 2, t0: g.clock, t1: land, box: b });
    if (b.due === 3) {
      b.shut = land + 0.04; const n = g.all[g.nx++] || null; g.open[b.slot] = n;
      if (n) { n.slot = b.slot; n.at = b.shut + 0.16; for (const r of g.res.filter(r => r.c === n.c)) if (g.open.some(o => o && o.c === r.c && o.due < 3)) { g.res.splice(g.res.indexOf(r), 1); store(r.c, slotR(r.slot), RY); } }
    }
    return true;
  }
  function tap(x, y) {
    if (g.ph === 'in' && g.pt > 0.15) g.ph = 'jeu';                         // on peut taper pendant qu'elle arrive
    if (g.ph !== 'jeu') return;
    const [mx, my] = toM(x, y); let b = null, d = 31 ** 2, deaf = null, e = 20 ** 2; g.look = clamp((x - CX) / 90, -1, 1);
    for (const q of g.bolts) { if (q.st) continue; const r = (q.x - mx) ** 2 + (q.y - my) ** 2; if (r > 961) continue; const l = lid(q); if (l) { if (r < e) { e = r; deaf = l; } } else if (r < d) { d = r; b = q; } }
    if (!b) { const s = deaf || g.poses.findLast(s => s.st < 2 && covers(s, mx, my)); if (s) { s.sh = 1; if (s.st) s.w += (mx > s.piv.x ? 1 : -1) * 1.6; snd.tone(210, 0.07, { type: 'triangle', v: 0.09, to: 160 }); env.vib(8); } return; }
    const [wx, wy] = toW(b.x, b.y);
    if (b.rust) { b.rust = 0; b.sq = 1; fx.burst(wx, wy, ['#c8621c', '#f7ad62', '#7a3410'], 12, { sp: 170, r: 4.5 }); snd.noise(0.12, { v: 0.16, f: 2600, to: 900 }); snd.tone(300, 0.08, { type: 'square', v: 0.05, to: 420 }); env.vib(16); return; }
    b.st = 1; g.R |= 1 << b.i; for (let k = 0; k < 3; k++) snd.noise(0.025, { v: 0.1, f: 2200 + k * 700, q: 4, at: k * 0.03 }); snd.tap(); env.vib(9);
    fx.ring(wx, wy, '#ffffff', 12, 30, 0.25, 5);
    const ok = store(b.c, wx, wy); g.later.push({ t: 0.07, f: () => release(b) });
    if (!ok) { snd.tone(230, 0.12, { type: 'triangle', v: 0.1, to: 190 }); g.peak = Math.max(g.peak, g.res.length); if (g.res.length >= PLACES) lose(); else if (g.res.length === PLACES - 1) { snd.tone(330, 0.1, { type: 'square', v: 0.05 }); snd.tone(330, 0.1, { type: 'square', v: 0.05, at: 0.14 }); } }
  }
  function release(b) {
    b.st = 2;
    for (const q of b.on) {
      const s = g.poses[q.z], l = q.b.map(o => g.bolts[o.i]).filter(o => o.st < 2);
      if (l.length === 1) { s.st = 1; s.piv = l[0]; s.w += (fix(b.i + 1) - 0.5) * 0.3; snd.tone(170 + Math.random() * 40, 0.16, { type: 'triangle', v: 0.06, to: 250 }); }
      else if (!l.length) fall(s, b);
    }
  }
  function fall(s, b) {
    const [x, y] = toW(s.x, s.y), p = s.p, away = Math.sign(p.cx) || (fix(p.z + 1) < 0.5 ? -1 : 1), [rx, ry] = [s.x - b.x, s.y - b.y]; s.st = 2;
    // Elle garde sa vitesse de balancier : lâchée en plein élan, elle part de côté.
    g.junk.push({ p, x, y, a: s.a + g.tilt, vx: -s.w * ry + away * 45, vy: s.w * rx - 70, w: clamp(s.w + away * (0.5 + fix(p.z + 3)), -9, 9), hits: 0, z: p.z, lv: g.lv, t: 0, sent: false });
    g.chain = g.clock - g.fell < CHAIN ? g.chain + 1 : 1; g.fell = g.clock; g.best = Math.max(g.best, g.chain); g.tv += -away * 0.35; g.lead--; if (g.ph !== 'jeu') return;
    const n = Math.min(g.chain, 8); add((24 + 6 * g.lv) * n, clamp(x, 110, 350), FLOOR - 12, n > 1 ? '#ffe14d' : '#ffffff', 18 + n * 2, 0.9);   // sous la machine : jamais sur un boulon à lire
    if (n > 1) fx.ring(view.x0 + 40, FLOOR + 28, '#ffe14d', 24, 40 + n * 4, 0.35, 6); if (n === 2 && !g.told && g.lead) { g.told = true; say('Enchaîne !', 24, 1); }
    snd.note(n + 2, { d: 0.3 }); snd.note(n + 4, { d: 0.3, at: 0.05 }); snd.noise(0.16, { v: 0.07, f: 900, to: 300 }); env.vib(14); if (n > 2) { fx.shake(2 + n); fx.freeze(0.03 + n * 0.006); }
    if (!g.lead && g.ph === 'jeu') clear();
  }
  function clear() {
    g.ph = 'out'; g.pt = 0; g.done++; if (g.done >= 3) env.feat?.(); const lv = g.lv, last = lv === COUNT - 1, T = g.clock - g.t0, fast = Math.max(0, (3 + g.M.n * 0.95 - T) * (6 + 3 * lv)), neat = (PLACES - 1 - g.peak) * 12 * (lv + 1), pts = 60 * (lv + 1) + fast + neat;
    add(pts); say(g.peak === 0 && lv ? 'Réserve intacte !' : fast > 40 + 30 * lv ? 'Net et vite !' : 'Démontée !', g.peak || !lv ? 28 : 23, 1.05, '+' + nf(pts));
    fx.freeze(0.05); snd.win(); env.vib([20, 40, 30]); fx.shake(6);
    snd.tone(500, 0.25, { type: 'square', v: 0.05, to: 1100, at: 0.12 });
    if (last) { g.pay = g.left; say('Pépin ?!', 28, 9, `${g.left.toFixed(1).replace('.', ',')} s d'avance : +${nf(g.left * 60)}`); g.msg.x = 236; env.end(2.4); for (let i = 0; i < 4; i++) g.later.push({ t: 0.8 + i * 0.3, f: () => { fx.burst(80 + i * 80, CY - 120, COL, 14, { sp: 260, r: 5.5, g: 380, up: 120, life: 1.1 }); snd.note(8 + i * 2); } }); }
  }
  function lose() {
    // Le conseil doit avoir été jouable : une couleur demandée sous la main, sinon ce qui encombrait la réserve ou restait caché.
    const ask = g.bolts.filter(b => !b.st && g.open.some(o => o && o.c === b.c)), seen = ask.filter(b => !lid(b)), names = l => [...new Set(l.map(b => NOM[b.c]))];
    const n = c => g.res.filter(r => r.c === c).length, top = g.res.reduce((a, r) => n(r.c) > n(a) ? r.c : a, g.res[0].c), hid = names(ask); g.miss = seen.length ? seen : ask;
    g.why = seen.length ? 'Il fallait du ' + names(seen).join(' ou du ') : n(top) > 2 ? `Trop de ${NOM[top]} en réserve` : hid.length > 1 ? `Le ${hid[0]} et le ${hid[1]} étaient cachés` : `Le ${hid[0]} était caché dessous`;
    g.ph = 'perdu'; g.pt = 0; env.end(2.1); say('Réserve pleine !', 32, 9, g.why); snd.bad(); snd.tone(300, 0.7, { type: 'sawtooth', v: 0.08, to: 70, at: 0.2 }); env.vib([40, 30, 90]); fx.shake(10);
  }

  function update(dt) {
    g.clock += dt; g.pt += dt; g.runT -= dt; g.joy = Math.max(0, g.joy - dt * 1.3); const now = g.clock;
    if (g.ph === 'in' && g.pt > 0.5) g.ph = 'jeu';
    if (g.ph === 'jeu') {
      const a = Math.ceil(g.left); g.left = Math.max(0, g.left - dt); const b = Math.ceil(g.left);
      if (b !== a && b <= 5 && b > 0) snd.tone(880, 0.08, { type: 'square', v: 0.05 });
      if (!g.left) { g.ph = 'temps'; g.pt = 0; say('Temps !', 36, 9, g.lead > 1 ? `Il restait ${g.lead} plaques` : 'Il restait une plaque', CY - 20); if (g.lv > 2) snd.win(); else snd.tone(520, 0.5, { type: 'triangle', v: 0.14, to: 260 }); env.end(1.5); }
    }
    if (g.pay && g.pt > 0.3 && g.left) {                                     // le chrono restant se vide dans le score
      const a = g.left, paid = v => Math.round((g.pay - v) * 60); g.left = Math.max(0, a - g.pay * dt / 0.7); add(paid(g.left) - paid(a));
      if (Math.floor((g.pt - 0.3) * 14) !== Math.floor((g.pt - 0.3 - dt) * 14)) snd.note(Math.floor((g.pt - 0.3) * 14) + 4, { d: 0.12 });
    }
    env.side(Math.ceil(g.left) + ' s', g.ph !== 'out' && g.left <= 10);
    for (const l of g.later) l.t -= dt; const due = g.later.filter(l => l.t <= 0); if (due.length) { g.later = g.later.filter(l => l.t > 0); for (const l of due) l.f(); }
    // Grue : la machine oscille un peu au bout de son câble.
    g.tv += (-g.tilt * 38 - g.tv * 2.2) * dt; g.tilt = clamp(g.tilt + g.tv * dt, -0.07, 0.07);
    const slide = g.lv && now - g.t0 < 0.5 ? (1 - back((now - g.t0) / 0.5)) * 430 : 0; g.mx = slide + (g.M.move && g.ph !== 'out' ? Math.sin((now - g.t0) * 1.15) * 22 * clamp(now - g.t0 - 0.5, 0, 1) : 0);
    for (const s of g.poses) {
      s.sh = Math.max(0, s.sh - dt * 5); if (s.st !== 1) continue;
      const p = s.p, rx = s.x - s.piv.x, d2 = (p.cx - s.piv.x) ** 2 + (p.cy - s.piv.y) ** 2;
      s.w += (p.m * G * rx / (p.I + p.m * d2) - s.w * 1.7) * dt; s.a += s.w * dt; [s.x, s.y] = hang(p, s.piv, s.a);
    }
    for (const b of g.bolts) b.sq = Math.max(0, b.sq - dt * 5);
    for (const j of g.junk) {
      j.t += dt; j.vy += G * 0.72 * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.a += j.w * dt;
      if (j.hits < 2 && j.y + j.p.r > FLOOR) {                             // rebond de corps rigide sur le sommet le plus bas
        let m = -1e9, r = null; for (const [u, v] of j.p.pts) { const q = spin(u, v, j.a); if (q[1] > m) { m = q[1]; r = q; } }
        const vn = j.vy + j.w * r[0];
        if (j.y + m > FLOOR && vn > 0) {
          const k = j.p.I / j.p.m, imp = 1.45 * vn / (1 + r[0] * r[0] / k), vt = j.vx - j.w * r[1], fr = clamp(-vt * 0.35, -imp * 0.5, imp * 0.5); j.y = FLOOR - m;
          j.vy -= imp; j.w -= imp * r[0] / k; j.vx += fr; j.w += -fr * r[1] / k; j.w = clamp(j.w, -10, 10); if (++j.hits === 1) { j.vy = Math.min(j.vy, -260); j.vx += (Math.sign(j.x - CX) || 1) * 90; }
          fx.burst(j.x + r[0], FLOOR, ['#fffbd6', '#dff3a8'], 8, { sp: 130, r: 6, g: -30, life: 0.45 }); fx.shake(3); snd.thud(0.22); const f = 420 + 40000 / (j.p.r + 40); snd.tone(f, 0.22, { type: 'triangle', v: 0.08 }); snd.tone(f * 1.52, 0.14, { v: 0.05 });
        }
      }
      if (!j.sent && !j.hits) for (const s of g.poses) if (s.st === 1 && s.p.z <= j.z) { const [x, y] = toW(s.x, s.y); if (Math.hypot(x - j.x, y - j.y) < (s.p.r + j.p.r) * 0.55) { j.sent = true; s.w += clamp((j.x - x) * 0.05, -3, 3) || 2; snd.tone(760, 0.12, { type: 'triangle', v: 0.05 }); } }   // au passage, elle bouscule celles qui pendent
    }
    g.junk = g.junk.filter(j => { const on = j.y - j.p.r < view.y1 + 30; if (!on) g.scrap++; return on; });
    let n = 0; for (const f of g.fly) { if (now < f.t1) g.fly[n++] = f; else landed(f); } g.fly.length = n;
    for (const b of g.all) { b.sq = Math.max(0, b.sq - dt * 7); if (now >= b.shut && !b.gone) { b.gone = true; g.joy = 1; add(20 + 10 * g.lv, SLOT[b.slot], BY - 6, light(COL[b.c], 0.5), 19); fx.burst(SLOT[b.slot], BY, [COL[b.c], '#ffffff', '#ffe14d'], 14, { sp: 210, r: 5 }); fx.ring(SLOT[b.slot], BY, '#ffffff', 20, 70, 0.35, 7); snd.good(); env.vib(20); } }
    for (const s of g.spill) { s.vy += 1500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.w * dt; }
    const hot = g.ph === 'perdu' || g.ph === 'jeu' && g.res.length === PLACES - 1; g.hot = hot; g.fear += ((hot ? 1 : 0) - g.fear) * Math.min(1, dt * 8);
    if (g.ph === 'perdu') { g.tip = Math.min(1, Math.max(0, g.pt - 0.35) * 3.2); if (g.pt > 0.45 && !g.dumped) { g.dumped = true; g.res.forEach(r => g.spill.push({ c: r.c, x: slotR(r.slot), y: RY, vx: (Math.random() - 0.3) * 200, vy: -120 - Math.random() * 160, a: 0, w: (Math.random() - 0.5) * 18 })); snd.noise(0.5, { v: 0.14, f: 2400, to: 700 }); for (let k = 0; k < 6; k++) snd.tone(900 + Math.random() * 900, 0.08, { type: 'triangle', v: 0.05, at: 0.06 * k }); } }
    if (g.msg && (g.msg.t += dt) > g.msg.life) g.msg = null;
    if (next && g.ph !== 'in') { const v = next.next(); if (v.done) { made.push(v.value); next = null; } }
    if (g.ph === 'out' && g.pt > 1.05 && g.lv < COUNT - 1) { open(g.lv + 1); if (g.M.say) say(g.M.say); snd.noise(0.35, { v: 0.06, f: 400, to: 1300 }); g.tv = -0.5; }
  }
  function landed(f) {
    if (f.res) { f.res.on = true; f.res.sq = 1; snd.pop(2); return; }
    const b = f.box; b.got++; b.sq = 1; g.run = g.runT > 0 ? g.run + 1 : 0; g.runT = 1.4; snd.note(Math.min(g.run, 16), { d: 0.16 }); add(8 + 2 * g.lv);
    fx.burst(f.x1, f.y1, light(COL[f.c], 0.4), 4, { sp: 80, r: 2.6, g: 120, life: 0.35 });
  }

  /* ---------- Rendu ---------- */
  function backdrop(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0, B = pal.bg;
    c.fillStyle = B; c.fillRect(x0, y0, w, y1 - y0);
    dot(c, x1 - 26, CY - 150, 78, light(B, 0.24)); dot(c, x1 - 52, CY - 176, 13, B); dot(c, x1 - 20, CY - 118, 19, B);                       // lune
    for (const [a, b, s, v] of clouds) { const x = x0 + ((a * w + t * v) % (w + 160)) - 80, y = y0 + b * (y1 - y0) + 40; bar(c, x, y, 78 * s, 17 * s, light(B, 0.42)); bar(c, x - 8 * s, y - 10 * s, 40 * s, 18 * s, light(B, 0.42)); }
    c.fillStyle = mix(B, TREE, 0.16); c.beginPath(); c.moveTo(x0, y1); c.lineTo(x0, FLOOR - 118); c.bezierCurveTo(x0 + w * 0.3, FLOOR - 220, x0 + w * 0.42, FLOOR - 60, x0 + w * 0.64, FLOOR - 128); c.quadraticCurveTo(x0 + w * 0.82, FLOOR - 184, x1, FLOOR - 120); c.lineTo(x1, y1); c.fill();
    const D = mix(B, TREE, 0.38);                                               // usine au loin
    c.fillStyle = D; c.beginPath(); c.moveTo(x0, FLOOR); c.lineTo(x0, FLOOR - 66); for (let i = 0; i < 4; i++) { c.lineTo(x0 + 26 + i * 26, FLOOR - 92); c.lineTo(x0 + 26 + i * 26, FLOOR - 66); } c.lineTo(x0 + 116, FLOOR); c.fill();
    for (const [x, h, k] of [[x1 - 34, 132, 0], [x1 - 74, 104, 2]]) { c.beginPath(); c.moveTo(x - 15, FLOOR); c.lineTo(x - 10, FLOOR - h); c.lineTo(x + 10, FLOOR - h); c.lineTo(x + 15, FLOOR); c.fill(); for (let i = 0; i < 3; i++) { const u = (t * 0.22 + i / 3 + k * 0.17) % 1; dot(c, x + u * 26, FLOOR - h - 8 - u * 74, 7 + u * 15, mix(B, '#ffffff', 0.5 * (1 - u))); } c.fillStyle = D; }
    c.fillRect(x1 - 104, FLOOR - 52, 104, 60);
    c.fillStyle = mix(B, TREE, 0.86); c.fillRect(x0, FLOOR - 12, w, y1 - FLOOR + 12); c.fillStyle = mix(B, TREE, 0.6); c.fillRect(x0, FLOOR - 12, w, 11);
    for (const [a, b, q] of [[0.1, 40, 46], [0.46, 62, 70], [0.24, 92, 54], [0.7, 98, 60], [0.9, 122, 40], [0.05, 128, 38]]) bar(c, x0 + a * w, FLOOR + b, q, 9, TREE);
    const n = Math.min(6, 1 + g.lv);                                         // le tas de ferraille grossit à chaque machine
    for (let i = 0; i < n * 3; i++) { const a = i * 2.4, col = [CORAIL, CIEL, OR, LILAS, ROSE, EAU][i % 6], x = 330 + Math.cos(a) * (12 + (17 - i) * 1.5), y = FLOOR + 26 - i * 2.3; c.save(); c.translate(x, y); c.rotate(a); bar(c, 0, 3, 34 - i % 3 * 6, 15, dark(col, 0.5), 5); bar(c, 0, 0, 34 - i % 3 * 6, 15, dark(col, 0.14), 5); c.restore(); }
  }
  function belt(c, t) {
    const { x0, x1 } = view, now = g.clock;
    bar(c, 200, BY + 37, x1 - x0 + 40, 13, '#3c5a24', 0); bar(c, 200, BY + 34, x1 - x0 + 40, 9, '#5b8234', 0);
    for (let x = x0 - 20 + (t * 14) % 30; x < x1; x += 30) bar(c, x, BY + 34, 3, 9, '#3c5a24', 0);
    for (let i = g.all.length - 1; i >= 0; i--) {
      const b = g.all[i], wait = Math.max(0, i - g.nx), k = b.slot < 0 ? 0 : ease(clamp((now - b.at) / 0.24, 0, 1)), o = now - b.shut - 0.12; if (o > 0.5) continue;
      b.qx = b.slot < 0 ? (b.qx ?? 470) + (queueX(wait) - (b.qx ?? 470)) * 0.16 : b.qx ?? (b.at < 0 ? SLOT[b.slot] : 470);
      const x = b.slot < 0 ? b.qx : lerp(b.qx, SLOT[b.slot], k), y = BY - (o > 0 ? ease(o / 0.5) * 60 + o * o * 900 : 0), s = b.slot < 0 ? 0 : k;
      if (b.slot < 0 && wait > 2) continue;
      if (s < 1) { const w = 34, q = COL[b.c], yy = BY + 11; c.globalAlpha = 1 - s; bar(c, x, yy + 3, w, 36, dark(q, 0.42), 9); bar(c, x, yy - 1, w, 34, q, 9); drive(c, b.c, x, yy - 1, 9, inkOf(b.c)); c.globalAlpha = 1; }
      if (s > 0) { c.save(); c.translate(x, y); c.scale(0.4 + 0.6 * s, 0.4 + 0.6 * s); crate(c, 0, 0, b, now, t); c.restore(); }
    }
  }
  function tray(c, t) {                    // la réserve, portée par Pépin
    const n = g.res.length, hot = g.hot && (g.ph === 'perdu' || g.clock % 0.5 < 0.28), sway = Math.sin(t * 1.6) * 1.2 + (g.hot && !g.tip ? Math.sin(t * 34) * 1.4 : 0), drop = g.ph === 'perdu' ? Math.max(0, g.pt - 0.7) ** 2 * 1500 : 0;   // puis tout tombe, pour laisser voir ce qu'il fallait
    c.save(); c.translate(96, RY + 4 + drop); c.rotate(g.tip * 1.15); c.translate(-96, -RY - 4);
    bar(c, 240, RY + 5, 244, 44, hot ? dark(RED, 0.4) : '#7a4a22', 17); bar(c, 240, RY, 244, 44, hot ? RED : WOOD, 17); bar(c, 240, RY - 18, 220, 4, light(hot ? RED : WOOD, 0.45));
    for (let i = 0; i < PLACES; i++) { const x = slotR(i), r = g.res.find(r => r.slot === i && r.on), last = i === PLACES - 1; dot(c, x, RY, 16.5, hot ? dark(RED, 0.55) : '#59341a'); if (last && !r) { c.strokeStyle = hot ? '#ffffff' : RED; c.lineWidth = 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 5.5, RY - 5.5); c.lineTo(x + 5.5, RY + 5.5); c.moveTo(x + 5.5, RY - 5.5); c.lineTo(x - 5.5, RY + 5.5); c.stroke(); } if (r && !g.dumped) { r.sq = Math.max(0, (r.sq || 0) - 0.09); pic(c, SP.fly[r.c], x, RY - 1, 1 + r.sq * 0.25); } }
    c.restore(); if (g.lv === COUNT - 1) return;                          // tiens, il a disparu
    c.save(); c.translate(92, RY - 6 + sway + g.tip * g.tip * 330 + drop); c.rotate(g.tip * 2.4); c.scale(1.3, 1.3); pepin(c, { mood: g.ph === 'perdu' ? 'ko' : g.hot ? 'peur' : g.joy > 0.2 ? 'joie' : 'ok', flap: g.tip ? 1 : 0.35 + g.joy * 0.4, t }); c.restore();
  }
  // Le pilote caché. Occupations : 0 pédale, 1 boit un thé, 2 prend son bain, 3 dort, 4 Pépin.
  function pilot(c, t) {
    const M = g.M, [x, y, s] = M.o, out = g.ph === 'out', k = out ? g.pt : 0, hop = k > 0.42 ? k - 0.42 : 0;
    const moi = M.prop === 4; if (!moi) c.translate(0, -hop * 520 + hop * hop * 2100);
    c.save(); c.translate(x, y); c.scale(s, s); if (hop && !moi) c.rotate(hop * 3);
    const a = t * (out ? 16 : 5), shock = out && !hop;
    if (moi) {
      const j = k > 0.8 ? Math.abs(Math.sin(k * 8)) * 18 : 0; bar(c, 0, 30, 54, 10, '#8a6cf0', 5); c.strokeStyle = '#cdbdff'; c.lineWidth = 5; c.beginPath(); c.arc(0, 40, 13, 0, TAU); c.stroke();
      c.translate(0, -j); c.scale(1.15, 1.15); pepin(c, { mood: k > 0.8 ? 'joie' : out ? 'peur' : 'ok', flap: k > 0.8 ? 1 : 0.3, t }); if (out && k < 0.8) label(c, '!', 0, -44, 30); return c.restore();
    }
    if (M.prop === 2) for (let i = 0; i < 5; i++) { const u = (t * 0.6 + i * 0.2) % 1; arc(c, Math.sin(i * 9) * 46, 30 - u * 90, 4 + i % 3 * 2, 0, TAU, 2.5, '#d8f4ff'); }
    octave(c, { mood: shock ? 'effort' : 'content', t, look: out ? Math.sin(t * 40) : M.prop === 3 && g.lead > 2 ? 0 : g.look, arms: i => { const q = i < 3 ? -1 : 1, n = i % 3; if (out) return [q * (34 + n * 16), 4 + n * 12 + Math.sin(t * 30 + i) * 12]; if (M.prop === 0 && !n) return [q * 15 + Math.cos(a + (q > 0 ? 0 : Math.PI)) * 9, 40 + Math.sin(a + (q > 0 ? 0 : Math.PI)) * 9]; return [q * (16 + n * 9), 42 + Math.sin(t * 2 + i) * 2]; } });
    if (M.prop === 1) { c.save(); c.translate(0, 34); bar(c, 0, 0, 24, 18, '#ffffff', 5); arc(c, 14, -1, 5, -1.4, 1.4, 3.5, '#ffffff'); c.restore(); }
    if (M.prop === 2) { c.fillStyle = '#8fdcff'; c.beginPath(); c.ellipse(0, -36, 34, 20, 0, Math.PI, TAU); c.fill(); for (let i = -2; i < 3; i++) dot(c, i * 15, -35, 7, '#ffffff'); }
    if (M.prop === 3) { c.fillStyle = '#5b6cff'; c.beginPath(); c.moveTo(-32, -34); c.quadraticCurveTo(-4, -84, 42, -52); c.quadraticCurveTo(20, -54, 32, -34); c.fill(); bar(c, 0, -34, 70, 11, '#ffffff'); dot(c, 43, -50, 7, '#ffffff'); }
    if (M.prop === 0) { dot(c, 0, 40, 5, '#ffd23f'); }
    if (shock) label(c, '!', 0, -76, 40, '#ffffff');
    c.restore();
  }
  function rig(c, t) {
    const M = g.M, out = g.ph === 'out', lift = out && g.lv < COUNT - 1 ? ease(clamp((g.pt - 0.5) / 0.5, 0, 1)) * 620 : 0, now = g.clock;
    c.save(); c.translate(CX + g.mx, CY - HOOK); c.rotate(g.tilt); c.translate(0, HOOK - lift);
    c.strokeStyle = '#4c6b2c'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -900); c.lineTo(0, -196); c.stroke(); c.fillStyle = '#4c6b2c'; c.beginPath(); c.roundRect(-13, -214, 26, 26, 8); c.fill();
    for (const [k, col] of [[0.94, '#2c471b'], [0.8, '#3d5f26']]) for (const p of M.plates) { if (!p.path) trace(p); c.save(); c.translate(p.cx, p.cy); c.scale(k, k); c.fillStyle = col; c.fill(p.path); c.restore(); }   // carcasse creuse
    for (const b of M.bolts) { dot(c, b.x, b.y, 10, '#587d38'); dot(c, b.x, b.y, 5.5, '#1f3312'); }
    { const [x, y, s] = M.o; c.save(); c.translate(x, y + 4); c.rotate(t * (out ? 5 : 0.9)); c.scale(s, s); for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); bar(c, 0, -46, 15, 18, '#6f9a49', 4); } c.lineWidth = 12; c.strokeStyle = '#6f9a49'; c.beginPath(); c.arc(0, 0, 38, 0, TAU); c.stroke(); c.restore(); }   // sa roue tourne derrière lui
    c.save(); c.translate(0, lift); pilot(c, t); c.restore();
    for (const s of g.poses) {
      for (const j of g.junk) if (j.z === s.p.z && j.lv === g.lv && !j.hits) { c.restore(); plate(c, j.p, j.x, j.y, j.a, 1); c.save(); c.translate(CX + g.mx, CY - HOOK); c.rotate(g.tilt); c.translate(0, HOOK - lift); }
      if (s.st < 2) { plate(c, s.p, s.x + Math.sin(t * 70) * s.sh * 2.4, s.y, s.a, s.st ? 0.5 : 0); for (const b of g.bolts) if (!b.st && b.z < s.p.z && lid(b) === s) relief(c, b, s); }
      for (const b of g.bolts) if (b.z === s.p.z && b.st < 2) { const k = 1 + b.sq * 0.25; if (b.st) pic(c, SP.fix[b.c], b.x, b.y - 4, 1.15, now * 30); else { if (b.rust) pic(c, SP.rust, b.x, b.y, k); pic(c, b.rust ? SP.fly[b.c] : SP.fix[b.c], b.x, b.y, b.rust ? k * 0.9 : k); } }
    }
    if (g.ph === 'perdu' && g.pt % 0.4 < 0.26) for (const b of g.miss) { c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.beginPath(); c.arc(b.x, b.y, 23, 0, TAU); c.stroke(); pic(c, SP.fix[b.c], b.x, b.y, 1.1); }   // ce qu'il fallait
    c.restore();
  }
  function combo(c) {                      // le temps qu'il reste pour lâcher la plaque suivante
    const u = 1 - (g.clock - g.fell) / CHAIN, x = view.x0 + 40, y = FLOOR + 28; if (g.chain < 2 || u <= 0 || g.pay) return;
    const k = back(clamp((1 - u) * 9, 0.3, 1)); dot(c, x, y, 27 * k, INK); arc(c, x, y, 22 * k, -TAU / 4, -TAU / 4 + TAU * u, 6, u < 0.35 ? '#ff5a5f' : '#ffe14d'); label(c, '×' + Math.min(g.chain, 8), x, y + 1, 19 * k, '#ffffff', null);
  }
  function draw(c, t) {
    if (!SP) sprites();
    backdrop(c, t); for (const j of g.junk) if (j.hits || j.lv !== g.lv) plate(c, j.p, j.x, j.y, j.a, 1);   // derrière la machine : elles ne cachent rien
    rig(c, t); combo(c); belt(c, t); tray(c, t);
    if (!g.R && !g.lv && g.ph === 'jeu') lesson(c, t);
    for (const s of g.spill) pic(c, SP.fly[s.c], s.x, s.y, 1.05, s.a);
    for (const f of g.fly) { const u = clamp((g.clock - f.t0) / (f.t1 - f.t0), 0, 1), e = u * u * (3 - 2 * u), h = Math.sin(u * Math.PI); pic(c, SP.fly[f.c], lerp(f.x0, f.x1, e), lerp(f.y0, f.y1, e) - h * 26, 1 + h * 0.45, (1 - u) * 9); }
    if (g.ph === 'out' && g.lv === COUNT - 1 && g.pt > 0.75) {              // le vrai Octave vient voir qui pilotait son portrait
      const u = back(clamp((g.pt - 0.75) / 0.35, 0, 1)); c.save(); c.translate(92, FLOOR + 40 + (1 - u) * 190); c.rotate(Math.sin(t * 22) * 0.03); c.scale(1.35, 1.35); octave(c, { mood: 'effort', t, look: 1, arms: i => { const q = i < 3 ? -1 : 1, n = i % 3; return n ? [q * (24 + n * 17), 44 - n * 4] : [q * 52, -26 + Math.sin(t * 20 + i) * 9]; } }); c.restore();
    }
    if (g.msg) { const m = g.msg, k = clamp(m.t / 0.18, 0, 1), o = clamp((m.life - m.t) / 0.2, 0, 1); c.globalAlpha = o; label(c, m.s, m.x || 200, m.y, m.size * back(k), '#ffffff'); if (m.sub) label(c, m.sub, m.x || 200, m.y + m.size * 1.05, 17, '#ffe14d'); c.globalAlpha = 1; }
  }
  open(0);
  const hits = b => g.bolts.filter(q => q !== b && Math.hypot(q.x - b.x - 16, q.y - b.y - 40) < 43).length;   // boulons que la main cacherait
  const first = g.bolts.filter(b => !lid(b) && (b.c === g.all[0].c || b.c === g.all[1].c)).sort((a, b) => hits(a) - hits(b) || a.y - b.y || b.x - a.x)[0], at = toW(first.x, first.y);
  function lesson(c, t) {                  // avant le premier coup : le boulon montré file vers sa boîte, en boucle
    const b = g.all.find(b => b.c === first.c), u = clamp((t % 2 - 0.5) / 0.7, 0, 1), e = u * u * (3 - 2 * u), v = t % 2;
    b.sq = v > 1.2 ? Math.max(0, 1 - (v - 1.2) * 3.5) : 0; if (v < 0.5 || v > 1.85) return;
    c.globalAlpha = 0.9; pic(c, SP.fly[b.c], lerp(at[0], SLOT[b.slot] - 32, e), lerp(at[1], BY + 2, e) - Math.sin(u * Math.PI) * 26, 1 + Math.sin(u * Math.PI) * 0.35, (1 - u) * 5); c.globalAlpha = 1;
  }
  g.vis = () => g.bolts.filter(b => !b.st && !lid(b)).map(b => { const [x, y] = toW(b.x, b.y); return { b, x, y }; });   // pour les robots
  return { g, update, draw, down: tap, hint: [at[0] + 16, at[1] + 40] };
}
