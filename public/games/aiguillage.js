// Aiguillage : chaque wagon à sa gare. Les pareils qui se suivent s'attellent, et un train vaut bien plus que ses wagons :
// la boucle fait patienter celui qui gêne. Un train long bloque l'aiguillage sous lui.
import { TAU, clamp, lerp, ease, back, light, dark, mix, nf, rng, label, shadow, dome } from '../core.js';
import { pepin, octave } from '../perso.js';

const COL = ['#ffc21a', '#2468ff', '#ef3b30', '#a23be8', '#fff6e6'], INK = '#1b1035', CREAM = '#fff3d6', RED = '#e5253f', STEEL = '#6d6480', WOOD = '#8a5a3c';
export const TIME = 75, CAR = 40, FULL = 4, PENALTY = 4, PRIME = 40, TOUR = 0.7, RAB = 6, ROLL = 0.8, RUSE = 15;   // TOUR : secondes payées par tour de boucle ; RUSE : prime pour chasser Octave ou la vache ; RAB : sursis des trains partis
export const FOIS = [1, 5, 9, 13];         // un train de 1, 2, 3 ou 4 wagons vaut 1, 6, 15 ou 28 fois la mise
const NEAR = 48, PULL = 330, TAP = 74, SHY = 0.13, VEIL = 330;   // distance entre trains, portée de l'aimant, zone de tape, tolérance de retard (s), trajet du mystère
const tranche = (col, t = 0.36) => col === COL[4] || col === CREAM ? mix(col, '#9a5a4a', t + 0.1) : dark(col, t);
const NOMS = ['étoiles', 'ronds', 'triangles', 'losanges', 'croix'], MEUH = 2;   // MEUH : tapes pour chasser la vache
const inkOf = k => k === 0 ? '#7a4300' : k === 4 ? '#c23a5a' : '#ffffff';

/* ---------- Réseaux ----------
   Un nœud : [x, y, cap en degrés] (90 = vers le bas). Une sortie : [arrivée, ...points de passage]. Deux sorties = un aiguillage. */
const LOOP = { T: [240, 92, 90], M: [240, 162, 90], S: [240, 228, 90] };
const loop = to => ({ T: [['M']], M: [['S']], S: [[to], ['M', [164, 292, 180], [66, 214, 270], [152, 138, 0]]] });
const NETS = {
  un: [
    { n: { T: [200, 92, 90], A: [200, 296, 90], a: [92, 506, 90], b: [308, 506, 90] }, o: { T: [['A']], A: [['a'], ['b']] } },
    { n: { T: [236, 92, 90], A: [214, 300, 100], a: [88, 474, 90], b: [300, 510, 90] }, o: { T: [['A']], A: [['a'], ['b']] } },
  ],
  trois: [
    { n: { ...LOOP, A: [240, 332, 90], B: [288, 446, 80], a: [82, 520, 90], b: [212, 622, 90], c: [340, 622, 90] }, o: { ...loop('A'), A: [['a'], ['B']], B: [['b'], ['c']] } },
    { n: { ...LOOP, A: [240, 326, 90], B: [154, 440, 100], a: [70, 622, 90], b: [208, 622, 90], c: [338, 516, 90] }, o: { ...loop('A'), A: [['B'], ['c']], B: [['a'], ['b']] } },
    { n: { ...LOOP, A: [236, 330, 105], B: [180, 442, 90], a: [84, 590, 90], b: [236, 622, 90], c: [342, 500, 80] }, o: { ...loop('A'), A: [['B'], ['c']], B: [['a'], ['b']] } },
  ],
  quatre: [
    { n: { ...LOOP, A: [240, 322, 90], B: [130, 430, 105], C: [302, 440, 85], a: [52, 590, 90], b: [152, 628, 90], c: [252, 628, 90], d: [350, 590, 90] }, o: { ...loop('A'), A: [['B'], ['C']], B: [['a'], ['b']], C: [['c'], ['d']] } },
    { n: { ...LOOP, A: [236, 318, 105], B: [184, 412, 112], C: [112, 508, 100], a: [48, 628, 90], b: [152, 632, 90], c: [262, 610, 90], d: [344, 480, 85] }, o: { ...loop('A'), A: [['B'], ['d']], B: [['C'], ['c']], C: [['a'], ['b']] } },
    { n: { ...LOOP, A: [240, 320, 85], B: [276, 418, 90], C: [212, 516, 100], a: [70, 474, 95], b: [146, 632, 90], c: [250, 632, 90], d: [348, 580, 90] }, o: { ...loop('A'), A: [['a'], ['B']], B: [['C'], ['d']], C: [['b'], ['c']] } },
    { n: { ...LOOP, A: [240, 320, 90], B: [142, 414, 110], C: [310, 456, 90], a: [50, 540, 90], b: [156, 632, 90], c: [260, 632, 90], d: [352, 632, 90] }, o: { ...loop('A'), A: [['B'], ['C']], B: [['a'], ['b']], C: [['c'], ['d']] } },
  ],
  cinq: [
    { n: { ...LOOP, A: [240, 314, 90], B: [132, 398, 115], C: [312, 420, 85], D: [150, 508, 90], a: [44, 512, 90], b: [96, 636, 90], c: [188, 636, 90], d: [276, 610, 90], e: [354, 566, 90] }, o: { ...loop('A'), A: [['B'], ['C']], B: [['a'], ['D']], C: [['d'], ['e']], D: [['b'], ['c']] } },
    { n: { ...LOOP, A: [238, 312, 100], B: [196, 404, 95], C: [106, 492, 105], D: [262, 508, 85], a: [44, 626, 90], b: [128, 636, 90], c: [216, 636, 90], d: [306, 636, 90], e: [350, 470, 85] }, o: { ...loop('A'), A: [['B'], ['e']], B: [['C'], ['D']], C: [['a'], ['b']], D: [['c'], ['d']] } },
    { n: { ...LOOP, A: [242, 312, 80], B: [284, 404, 90], C: [204, 498, 105], D: [330, 512, 85], a: [62, 462, 95], b: [118, 636, 90], c: [206, 636, 90], d: [290, 636, 90], e: [364, 636, 90] }, o: { ...loop('A'), A: [['a'], ['B']], B: [['C'], ['D']], C: [['b'], ['c']], D: [['d'], ['e']] } },
  ],
};
const dirv = a => [Math.cos(a * TAU / 360), Math.sin(a * TAU / 360)];
function curve(ps) {                     // courbe lisse, rééchantillonnée tous les 3 px
  const raw = [];
  for (let i = 1; i < ps.length; i++) {
    const [a, b, u] = ps[i - 1], [c, d, v] = ps[i], k = Math.hypot(c - a, d - b) * 0.42, [ux, uy] = dirv(u), [vx, vy] = dirv(v);
    for (let j = i > 1 ? 1 : 0; j <= 60; j++) { const t = j / 60, m = 1 - t, p = m * m * m, q = 3 * m * m * t, r = 3 * m * t * t, s = t * t * t; raw.push([p * a + q * (a + ux * k) + r * (c - vx * k) + s * c, p * b + q * (b + uy * k) + r * (d - vy * k) + s * d]); }
  }
  const L = [0]; for (let i = 1; i < raw.length; i++) L.push(L[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const len = L.at(-1), n = Math.ceil(len / 3), P = [];
  for (let i = 0, j = 0; i <= n; i++) { const d = i / n * len; while (j < L.length - 2 && L[j + 1] < d) j++; const t = (d - L[j]) / (L[j + 1] - L[j] || 1); P.push([lerp(raw[j][0], raw[j + 1][0], t), lerp(raw[j][1], raw[j + 1][1], t)]); }
  return { P, len, st: len / n };
}
function build(T, flip, cols) {
  const m = p => flip ? [400 - p[0], p[1], 180 - p[2]] : p, N = {}, E = [], S = [];
  for (const k in T.n) { const [x, y, a] = m(T.n[k]); N[k] = { k, x, y, a, out: [], in: [], sw: -1, c: -1 }; }
  for (const k in T.o) for (const [to, ...via] of T.o[k]) { const e = { i: E.length, a: N[k], b: N[to], ...curve([T.n[k], ...via, T.n[to]].map(m)) }; N[k].out.push(e.i); N[to].in.push(e.i); E.push(e); }
  Object.values(N).filter(n => n.out.length > 1).sort((a, b) => a.y - b.y).forEach((n, i) => { n.sw = i; S.push({ i, n, x: n.x, y: n.y, st: 0, pend: false, spring: n.k === 'S', a: 0, hit: 0, boing: 0, tp: -9 }); });
  const st = Object.values(N).filter(n => !n.out.length); st.forEach((n, i) => { n.c = cols[i]; });
  // Gares accessibles depuis chaque voie. La boucle ramène au départ : tout y reste possible.
  const reach = e => e.r ??= e.b.k === 'M' ? 31 : e.b.c >= 0 ? 1 << e.b.c : e.b.out.reduce((r, o) => r | (E[o].b.k === 'M' ? 0 : reach(E[o])), 0);
  E.forEach(reach);
  return { N, E, S, st, flip, T: N.T, loop: E.find(e => e.a.k === 'S' && e.b.k === 'M') };
}
export function at(e, s) { const q = clamp(s / e.st, 0, e.P.length - 1.001), i = Math.floor(q), t = q - i, a = e.P[i], b = e.P[i + 1]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.atan2(b[1] - a[1], b[0] - a[0])]; }

/* ---------- Étapes : un élément neuf à chacune ----------
   Un wagon toutes les `gap` secondes, vitesse v. Les suites sont des gabarits mesurés au robot (tous aussi généreux) : une lettre par gare,
   `?` mystère, `!` express. Les couleurs, le réseau et le sens changent chaque jour. */
export const PLAN = [
  { net: 'un', gap: 1.5, v: 82, motifs: ['baab', 'babb', 'bbab'] },
  { net: 'trois', gap: 1.6, v: 84, motifs: ['bacacaba', 'acacbaba', 'bacabaca', 'cabacaba'], say: 'Tape la boucle !', sub: 'Fais patienter l’intrus', ev: [['octave', 7]] },
  { net: 'quatre', gap: 1.5, v: 88, motifs: ['abac?ac?dbab', 'aba?bacd?bac', 'acd?bacab?ab', 'ababc?bd?aca'], say: 'Quatre gares !', sub: 'Une vache et des mystères', ev: [['vache', 5]] },
  { net: 'cinq', tours: 4, gap: 1.3, v: 94, motifs: ['ebadb?ab!a!cac', 'acbaeac!a!b?db', 'acb?a!da!babce', 'ecb!aba?cadba!', 'baba?bac!ac!ed'], say: 'Cinq gares !', sub: 'Les express valent +40', ev: [['octave', 4], ['vache', 9], ['octave', 15], ['vache', 21], ['octave', 27]] },
];
export function wagons(motif, cols) { return [...motif.matchAll(/(\w)([?!]?)/g)].map(([, k, m]) => ({ c: cols['abcde'.indexOf(k)], hide: m === '?', vite: m === '!' })); }
function etape(R, i, prev) {
  const S = PLAN[i], pool = NETS[S.net], id = R.int(0, pool.length - 1), flip = prev ? !prev.flip : R() < 0.5, T = pool[id], nb = Object.keys(T.n).filter(k => !T.o[k]).length, cols = R.shuffle([0, 1, 2, 3, 4]).slice(0, nb), net = build(T, flip, cols), q = [];
  for (const m of R.shuffle(S.motifs).slice(0, S.tours || 1)) { let l; do l = i ? R.shuffle(cols) : cols; while (q.length && wagons(m, l)[0].c === q.at(-1).c); q.push(...wagons(m, l)); }   // au départ, la voie ouverte n'est pas la bonne : une tape suffit
  q.forEach((x, j) => { x.t = j * S.gap; });
  const ev = (S.ev || []).map(([k, t]) => { if (k === 'octave') return { k, t, sw: R.pick(net.S.filter(s => 'BD'.includes(s.n.k))).i }; const j = Math.round(t / S.gap), vus = q.slice(j, j + 6), dem = e => vus.filter(x => x.c === e.b.c).length, e = R.shuffle(net.E.filter(e => e.b.c >= 0 && e.len > 118)).sort((a, b) => dem(b) - dem(a))[0]; return { k, t, e: e.i, s: e.len * 0.5 }; });
  return { S, net, q, ev, id, flip };
}
export function etapes(R) { const l = []; for (let i = 0; i < PLAN.length; i++) l.push(etape(R, i, l[i - 1])); return l; }

/* ---------- Dessins ---------- */
const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
function symbol(c, k, x, y, r, col) {    // 0 étoile, 1 rond, 2 triangle, 3 losange, 4 croix
  c.fillStyle = col; c.beginPath();
  if (k === 0) for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - TAU / 4, q = i % 2 ? r * 0.52 : r * 1.2; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  else if (k === 1) c.arc(x, y, r * 0.88, 0, TAU);
  else if (k === 2) { c.moveTo(x, y - r); c.lineTo(x + r * 1.08, y + r * 0.85); c.lineTo(x - r * 1.08, y + r * 0.85); }
  else if (k === 3) { c.moveTo(x, y - r * 1.2); c.lineTo(x + r * 0.95, y); c.lineTo(x, y + r * 1.2); c.lineTo(x - r * 0.95, y); }
  else { const q = r * 0.38; c.rect(x - r, y - q, r * 2, q * 2); c.rect(x - q, y - r, q * 2, r * 2); }
  c.fill();
}
function car(c, x, y, a, k, { lead = false, hide = 0, vite = false, fear = 0, t = 0, sq = 0, s = 1, blink = false } = {}) {
  const col = hide > 0 ? '#5a3a78' : COL[k], L = 16.5, l = 12.5, slab = (dy, f, g = 0) => { c.save(); c.translate(0, dy); c.rotate(a); c.fillStyle = f; c.beginPath(); c.roundRect(-L + g, -l + g, (L - g) * 2, (l - g) * 2, vite && lead ? [6, 12, 12, 6] : 6.5); c.fill(); c.restore(); };
  c.save(); c.translate(x, y); c.scale(s * 1.13 * (1 + sq * 0.12), s * 1.13 * (1 - sq * 0.14));
  c.fillStyle = 'rgba(20,10,46,.22)'; c.save(); c.translate(3, 6); c.rotate(a); c.beginPath(); c.roundRect(-L - 1, -l - 1, L * 2 + 2, l * 2 + 2, 7); c.fill(); c.restore();
  const e = tranche(col, 0.42); slab(2, INK); slab(-1, e); slab(-4, e); slab(-8, col); slab(-9, light(col, k === 4 && hide <= 0 ? 0.7 : 0.2), 2.6);
  const ux = Math.cos(a), uy = Math.sin(a) * 0.9;
  if (vite) { c.save(); c.translate(0, -9); c.rotate(a); c.fillStyle = INK; c.fillRect(-L + 2, -l + 1, 4, l * 2 - 2); c.fillStyle = '#ffffff'; c.fillRect(-L + 6, -l + 1, 3, l * 2 - 2); c.restore(); }
  const o = lead ? -4.5 : 0, sx = ux * o, sy = -9 + uy * o;
  if (hide > 0) label(c, '?', sx, sy + 1, 17, '#ffe45c', null); else symbol(c, k, sx, sy, 7.8, inkOf(k));
  if (lead) for (const q of [-1, 1]) {   // les yeux regardent la voie
    const ex = ux * 11 - uy * 6.2 * q, ey = -11 + uy * 11 + ux * 5.6 * q, r = fear ? 5 : 4.1;
    disc(c, ex, ey + 1, r + 0.8, INK); disc(c, ex, ey, r, '#ffffff'); if (blink) { c.fillStyle = tranche(col); c.fillRect(ex - r, ey - 1, r * 2, 2.4); } else disc(c, ex + ux * 1.3, ey + uy * 1.3, fear ? 1.5 : 2.2, INK);
  }
  c.restore();
}
function gare(c, x, y, k, { hop = 0, no = 0 } = {}) {   // la gare couvre le bout de la voie : (x, y) = seuil
  const col = COL[k], d = tranche(col, 0.4), w = 33;
  c.save(); c.translate(x + Math.sin(no * 34) * 5 * no, y + 26); shadow(c, 3, 2, 39, 15); c.scale(1 + hop * 0.12, 1 - hop * 0.13);
  c.fillStyle = '#a58a86'; c.beginPath(); c.roundRect(-39, -7, 78, 14, 5); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.roundRect(-39, -10, 78, 12, 5); c.fill();
  c.fillStyle = tranche(CREAM, 0.2); c.beginPath(); c.roundRect(-w, -40, w * 2, 36, 4); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.roundRect(-w, -40, w * 1.72, 36, 4); c.fill();
  for (const q of [-23, 23]) { c.fillStyle = d; c.beginPath(); c.roundRect(q - 5.5, -25, 11, 16, [5.5, 5.5, 1, 1]); c.fill(); c.fillStyle = '#ffe9a0'; c.beginPath(); c.roundRect(q - 3.5, -23, 7, 9, [3.5, 3.5, 0, 0]); c.fill(); }
  c.fillStyle = d; c.beginPath(); c.moveTo(-w - 8, -32); c.lineTo(-w + 6, -57); c.lineTo(w - 6, -57); c.lineTo(w + 8, -32); c.quadraticCurveTo(w + 8, -27, w + 3, -27); c.lineTo(-w - 3, -27); c.quadraticCurveTo(-w - 8, -27, -w - 8, -32); c.fill();
  c.fillStyle = col; c.beginPath(); c.moveTo(-w - 7, -35); c.lineTo(-w + 6, -59); c.lineTo(w - 6, -59); c.lineTo(w + 7, -35); c.closePath(); c.fill();
  c.fillStyle = light(col, 0.35); c.beginPath(); c.moveTo(-w + 1, -50); c.lineTo(-w + 6, -59); c.lineTo(w - 6, -59); c.lineTo(w - 1, -50); c.fill();
  const bad = no > 0.05; disc(c, 0, -32, 18, d); disc(c, 0, -34, 17, bad ? RED : '#ffffff'); if (bad) label(c, '×', 0, -33, 26, '#ffffff', null); else symbol(c, k, 0, -34, 10.5, k === 4 ? '#c23a5a' : k === 0 ? '#f0a800' : col);
  c.restore();
}
function vache(c, x, y, t, { walk = false, peur = false, dir = 1 } = {}) {
  c.save(); c.translate(x, y); shadow(c, 0, 3, 21, 8); c.scale(dir * 1.12, 1.12 + Math.sin(t * 3) * 0.015); if (peur) c.translate(0, -Math.abs(Math.sin(t * 14)) * 7);
  c.fillStyle = '#cbb9b4'; [-12, -5, 6, 12].forEach((q, i) => { c.beginPath(); c.roundRect(q - 2.5 + (walk ? Math.sin(t * 12 + i * 2) * 3 : 0), -9, 5, 12, 2); c.fill(); });
  c.fillStyle = '#d8c6c0'; c.beginPath(); c.roundRect(-17, -26, 34, 20, 9); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-17, -28, 34, 19, 9); c.fill();
  c.fillStyle = INK; c.beginPath(); c.ellipse(-8, -22, 6, 5, 0.3, 0, TAU); c.fill(); c.beginPath(); c.ellipse(5, -14, 5, 3.4, 0, 0, TAU); c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-16, -22); c.quadraticCurveTo(-23, -18, -21 + Math.sin(t * 4) * 3, -10); c.stroke();
  c.translate(18, -27 + (walk || peur ? 0 : Math.max(0, Math.sin(t * 1.4)) * 3));
  c.fillStyle = '#f0d9a0'; for (const q of [-1, 1]) { c.beginPath(); c.ellipse(q * 7, -9, 2.6, 5, q * 0.5, 0, TAU); c.fill(); }
  c.fillStyle = INK; c.beginPath(); c.ellipse(-10, -4, 5, 3, 0.4, 0, TAU); c.ellipse(11, -4, 5, 3, -0.4, 0, TAU); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-8.5, -9, 17, 19, 8); c.fill(); c.fillStyle = '#ffa3b5'; c.beginPath(); c.ellipse(Math.sin(t * 7) * (peur ? 0 : 1.2), 6, 8.5, 5.5, 0, 0, TAU); c.fill();
  disc(c, -3, 6, 1.2, '#8a3350'); disc(c, 3, 6, 1.2, '#8a3350'); for (const q of [-3.6, 3.6]) disc(c, q, -2.5, peur ? 2.8 : 2, INK);
  c.restore();
}

// L'intrus : le train qui arrive à la boucle entre deux pareils. Le faire patienter laisse les deux autres s'atteler.
export function intrus(g) {
  if (!g.net.loop) return null; const E = g.net.E, i = g.trains.findIndex(t => E[t.e].b.k === 'M' && t.e !== g.net.loop.i || E[t.e].b.k === 'S'), t = g.trains[i]; if (!t || t.hide > 0) return null;
  const pas = g.trains.filter(o => o.id < t.id && E[o.e].r !== 31 && o.in < 0 && o.hide <= 0).at(-1), suit = g.trains.find(o => o.id > t.id) || g.q[g.qi];
  return pas && suit && !(suit.hide > 0 || suit.hide === true) && pas.c === suit.c && t.c !== suit.c ? t : null;
}

export function create(env) {
  const { fx, snd, pal, view } = env, levels = etapes(env.rng), stn = {};
  const g = { levels, st: 0, net: levels[0].net, S: PLAN[0], q: levels[0].q, qi: 0, ev: 0, ph: 'jeu', pt: 0, time: 0, left: TIME, score: 0, serie: 0, best: 0, errs: 0, lost: 0, livres: 0, done: 0, longs: [0, 0, 0, 0, 0], claques: 0, trains: [], junk: [], cow: null, oct: null, old: null, msg: null, joy: 0, ko: 0, over: false, shut: false, bis: RAB, rate: [0, 0, 0, 0, 0], tours: 0, id: 0, keys: false, tick: 0, beat: 0 };
  const E = i => g.net.E[i], tail = t => (t.cars.length - 1) * CAR;
  const add = n => { if (!g.over) env.score(g.score += n); };
  const say = (s, sub = '', life = 1.5) => { g.msg = { s, sub, life, t: 0 }; };
  const next = e => { const n = E(e).b; return n.c >= 0 ? -1 : n.out[n.sw >= 0 ? g.net.S[n.sw].st : 0]; };
  function place(t, d) { let e = t.e, s = t.s - d, h = t.hist.length; while (s < 0 && h > 0) { e = t.hist[--h]; s += E(e).len; } return [e, s]; }   // [voie, abscisse] à `d` derrière la tête
  function spawn(q) { const t = { id: g.id++, c: q.c, cars: [q], e: g.net.T.out[0], s: 0, hist: [], v: g.S.v * (q.vite ? 1.5 : 1), vv: g.S.v, hide: q.hide ? VEIL : 0, sq: 0, bad: false, in: -1, aim: null, wait: 0 }; g.trains.push(t); return t; }

  // Train qui occupe un aiguillage : la tête est passée, la queue pas encore.
  function on(s) {
    for (const t of g.trains) { const L = tail(t) + 14; let d = t.s, e = t.e, h = t.hist.length; for (;;) { if (d >= L) break; if (s.n.out.includes(e)) return t; if (!h) break; e = t.hist[--h]; d += E(e).len; } }
    return null;
  }
  const judge = t => { const was = t.bad; t.bad = t.hide <= 0 && !(E(t.e).r >> t.c & 1); if (t.bad && !was) { snd.tone(660, 0.12, { type: 'triangle', v: 0.07, to: 440 }); snd.tone(520, 0.16, { type: 'triangle', v: 0.07, to: 330, at: 0.12 }); } };
  function tap(s) {
    if (g.oct && g.oct.sw === s.i && g.oct.ph === 'tend') return slap();
    const t = on(s), dt = g.time - s.tp, late = dt > 0.5 && t?.bad && s.n.out.includes(t.e) && t.s < t.vv * SHY + 6 && E(s.n.out[s.st ^ 1]).r >> t.c & 1; s.hit = 1;
    if (t && !late && s.pend && dt < 0.35) return; s.tp = g.time;
    if (t && !late) { s.pend = !s.pend; snd.tone(s.pend ? 380 : 300, 0.05, { type: 'square', v: 0.04 }); env.vib(8); return; }   // occupé : la bascule attend la fin du train (un doublé nerveux ne l'annule pas)
    s.st ^= 1; if (late) { t.e = s.n.out[s.st]; judge(t); }   // un poil trop tard : le geste sauve encore ce wagon, mais marteler ne sauve rien
    snd.tone(s.st ? 620 : 520, 0.05, { type: 'square', v: 0.05 }); snd.tone(s.st ? 930 : 780, 0.07, { type: 'triangle', v: 0.09, at: 0.04 }); env.vib(10);
  }
  function slap() { const o = g.oct, s = g.net.S[o.sw]; o.ph = 'aie'; o.t = 0; g.claques++; add(RUSE); fx.text(s.x, s.y - 26, '+' + RUSE, '#ffffff', 18, 0.8); fx.burst(s.x, s.y, ['#ff5d73', '#ffffff'], 9, { sp: 170, r: 4 }); snd.tone(700, 0.18, { type: 'sawtooth', v: 0.07, to: 240 }); snd.pop(12); fx.shake(3); env.vib(20); }

  function wrong(t, n) {
    g.errs++; g.lost += t.cars.length; g.rate[t.c] += t.cars.length; g.serie >>= 1; g.ko = 1; (stn[n.c] ??= {}).no = 1; const { x, y } = n;
    fx.text(x, y - 46, g.left ? `−${PENALTY} s` : 'Raté', '#ff8d8d', 24, 1.1); g.left = Math.max(0, g.left - PENALTY); fx.shake(9); fx.freeze(0.05); snd.bad(); snd.thud(0.35); env.vib([30, 30, 50]);
    fx.burst(x, y, ['#ffffff', '#e8dcc8', '#c9b8a8'], 14, { sp: 190, r: 8, g: -60, life: 0.7 });
    t.cars.forEach((q, i) => g.junk.push({ c: t.c, x, y: y - 10, vx: (200 - x) * 0.5 + (Math.random() - 0.5) * 220, vy: -430 - i * 70, r: 0, w: (Math.random() - 0.5) * 14, s: 1, lead: !i, vite: q.vite }));
  }
  function inside(t, { x, y }) {         // chaque wagon de plus vaut plus que le précédent
    const i = t.in, k = t.c, fin = i === t.cars.length - 1, n = (10 + Math.min(g.serie + !i, 10)) * FOIS[i] + (t.cars[i].vite ? PRIME : 0); g.livres++; if (g.livres >= 20) env.feat?.(); add(n); t.gain = (t.gain || 0) + n; (stn[k] ??= {}).hop = 1; g.joy = 1;
    if (!i) { g.serie++; g.best = Math.max(g.best, g.serie); g.done++; g.longs[t.cars.length]++; }
    if (fin) fx.text(clamp(x, 44, 356), y - 44, '+' + nf(t.gain), '#ffffff', 18 + i * 5, 0.9);   // un seul total par train
    snd.note(Math.min(g.serie, 9) + i * 2, { d: 0.2 }); fx.burst(x, y - 14, [COL[k], light(COL[k], 0.5), '#ffffff'], 7 + i * 4, { sp: 150 + i * 40, r: 4 }); env.vib(10 + i * 6);
    if (i === FULL - 1) { fx.text(clamp(x, 100, 300), y - 92, 'Train complet !', '#ffe45c', 22, 1.2); fx.ring(x, y - 10, '#ffffff', 20, 90, 0.5, 10); fx.shake(5); fx.freeze(0.04); [0, 2, 4, 7].forEach((n, j) => snd.note(n + 6, { at: 0.06 + j * 0.06 })); for (const w of [0.3, 0.62]) snd.tone(740, 0.26, { type: 'square', v: 0.04, at: w }); }
  }
  function ahead(t) {                    // → [distance au premier obstacle de la route, train ou vache]
    let e = t.e, off = -t.s, d = 1e9, w = null; const see = (q, o) => { if (q > 0 && q < d) { d = q; w = o; } };
    for (let n = 0; e >= 0 && off < PULL && n < 8; n++) {
      for (const o of g.trains) if (o !== t) for (let k = 0; k < o.cars.length; k++) { const [a, b] = place(o, k * CAR); if (a === e) see(off + b, o); }
      if (g.cow?.ph === 'broute' && g.cow.e === e) see(off + g.cow.s, g.cow);
      const m = E(e).b, L = E(e).len;
      if (m.in.length > 1 && !n) for (const o of g.trains) {   // jonction : le plus proche passe, l'autre lui laisse la place
        if (o === t) continue; const h = o.e !== e && m.in.includes(o.e) ? E(o.e).len - o.s : m.out.includes(o.e) && o.s < tail(o) && o.hist.at(-1) !== e ? -o.s : null, mine = L - t.s;
        if (h !== null && (h < mine || h === mine && o.id < t.id)) { const q = Math.max(0.01, mine - h - tail(o)); if (q < d) { d = q; w = null; } }
      }
      off += L; e = next(e);
    }
    return [d, w];
  }
  function drive(t, dt) {                // → true : ce train quitte la voie
    t.sq = Math.max(0, t.sq - dt * 5); const L = E(t.e).len, end = E(t.e).b;
    if (t.in >= 0) { t.s += Math.max(t.v, 150) * dt; while (t.in < t.cars.length - 1 && t.s - (t.in + 1) * CAR >= L) { t.in++; inside(t, end); } return t.s - tail(t) >= L + 10; }
    const [d, w] = ahead(t), ami = w?.cars && w.c === t.c && w.hide <= 0 && t.hide <= 0 && w.in < 0 && w.bad === t.bad && w.cars.length + t.cars.length <= FULL; t.aim = ami ? w : null;
    if (ami && d <= CAR + 1.5) {
      w.cars.push(...t.cars); w.sq = 1; g.colle ||= g.st > 0; const n = w.cars.length, [x, y] = at(E(t.e), t.s); fx.ring(x, y - 6, '#ffffff', 8, 40, 0.35, 7); fx.burst(x, y - 8, [COL[t.c], '#ffffff', '#ffe45c'], 8, { sp: 140, r: 3.4 }); fx.text(x, y - 16, '×' + n, '#ffe45c', 17 + n * 2, 0.75);
      snd.tone(190, 0.07, { type: 'square', v: 0.07 }); snd.note(3 + n * 2, { at: 0.04 }); env.vib(16); return true;
    }
    const to = ami ? Math.max(t.v, g.S.v * 2.3) : t.v * (g.shut || g.qi < g.q.length ? 1 : end.c >= 0 && g.trains.length < 2 ? 2.6 : 1.35) * (g.st && t.e === g.net.T.out[0] && g.qi < 2 ? 1.8 : 1) * (g.trains.some(o => o.aim === t) ? 0.6 : 1), room = Math.max(0, d - (ami ? CAR : NEAR));
    t.vv = Math.min(t.vv + (to - t.vv) * Math.min(1, dt * 7), room * (ami ? 60 : 9)); if (t.vv < 3) { if (!t.wait) t.sq = 0.7; if (t.wait < 0.4 && t.wait + dt >= 0.4) for (const at of [0, 0.13]) snd.tone(415, 0.09, { type: 'square', v: 0.03, at }); t.wait += dt; } else t.wait = 0;
    const ds = t.vv * dt; t.s += ds;
    if (t.hide > 0 && (t.hide -= ds) <= 0) { const [x, y] = at(E(t.e), t.s); fx.ring(x, y - 6, COL[t.c], 8, 46, 0.4, 8); fx.burst(x, y - 8, ['#5a3a78', '#ffe45c', COL[t.c]], 12, { sp: 170, r: 4 }); t.sq = 1; snd.note(9); snd.note(12, { at: 0.07 }); judge(t); }
    if (t.s >= L) {
      if (end.c >= 0) { if (end.c !== t.c) { wrong(t, end); return true; } t.in = 0; inside(t, end); return false; }
      const e = next(t.e); t.hist.push(t.e); if (t.hist.length > 5) t.hist.shift(); t.s -= L; t.e = e; judge(t);
      if (e === g.net.loop?.i) { g.tours++; if (g.st === 1 && g.msg) g.msg.life = Math.min(g.msg.life, g.msg.t + 0.3); const s = g.net.S[0]; if (g.left) { g.left = Math.max(0, g.left - TOUR); fx.text(s.x + (g.net.flip ? -48 : 48), s.y - 14, `−${String(TOUR).replace('.', ',')} s`, '#ffd0c0', 18, 0.9); } snd.tone(420, 0.16, { type: 'triangle', v: 0.06, to: 300 }); }
    }
    return false;
  }

  const meuh = (f = 1) => { snd.tone(170 * f, 0.5, { type: 'sawtooth', v: 0.07, to: 120 * f }); snd.tone(172 * f, 0.5, { type: 'triangle', v: 0.09, to: 118 * f }); };
  function cow(dt) {
    const v = g.cow, go = p => { v.ph = p; v.t = 0; }; v.t += dt;
    if (v.ph === 'vient' && v.t > 1) { if (!g.trains.some(t => t.cars.some((_, k) => { const [a, b] = place(t, k * CAR); return a === v.e && Math.abs(b - v.s) < 46; }))) go('broute'); }   // elle attend un trou pour s'installer
    else if (v.ph === 'broute' && (v.t > 7 || v.taps >= MEUH)) { go('part'); if (v.taps >= MEUH) { add(RUSE); snd.tone(300, 0.3, { type: 'sawtooth', v: 0.06, to: 520 }); fx.burst(v.x, v.y, ['#ffffff', '#7fb050'], 8, { sp: 120 }); } }
    else if (v.ph === 'part' && v.t > 1.6) g.cow = null;
  }
  function poke() { const v = g.cow; v.taps++; meuh(1 + v.taps * 0.15); fx.text(clamp(v.x, 96, 304), v.y - 34, v.taps >= MEUH ? 'Meuuuh ! +' + RUSE : 'Meuh', '#ffffff', 15 + v.taps * 2, 0.6); env.vib(12); }
  function sneak(dt) {
    const o = g.oct, s = g.net.S[o.sw]; o.t += dt;
    if (o.ph === 'tend') { if (o.t > 1.7 && !on(s)) { s.st ^= 1; s.hit = 1; o.ph = 'rit'; o.t = 0; fx.ring(s.x, s.y, '#ff5d73', 14, 52, 0.4, 8); snd.tone(240, 0.12, { type: 'square', v: 0.07 }); [0, 1, 2].forEach(i => snd.tone(420 - i * 50, 0.1, { type: 'sawtooth', v: 0.05, at: 0.12 + i * 0.13 })); env.vib([10, 20, 10]); } }
    else if (o.t > 1.3) g.oct = null;
  }
  function events() {
    const v = levels[g.st].ev[g.ev]; if (!v || g.pt < v.t) return;
    if (v.k === 'vache') { if (g.cow || g.trains.length > 2 && g.pt < v.t + 5) return; const [x, y] = at(E(v.e), v.s); g.cow = { ...v, ph: 'vient', t: 0, taps: 0, x, y: y + 6, sd: x > 200 ? 1 : -1 }; meuh(); }
    else { if (g.oct) return; g.oct = { sw: v.sw, ph: 'tend', t: 0, sd: g.net.S[v.sw].x > 200 ? 1 : -1 }; snd.tone(140, 0.5, { type: 'triangle', v: 0.09, to: 210 }); }
    g.ev++;
  }
  function open(i) {
    g.old = { net: g.net, deco: g.deco }; const L = levels[g.st = i]; g.net = L.net; g.S = L.S; g.q = L.q; g.qi = g.ev = 0; g.ph = 'roule'; g.pt = 0; g.deco = g.cow = g.oct = null; g.trains = [];
    if (i > 1) say(L.S.say, L.S.sub, 1.8); snd.noise(ROLL, { v: 0.07, f: 200, to: 700 }); snd.tone(740, 0.16, { type: 'square', v: 0.04, at: 0.1 }); snd.tone(740, 0.34, { type: 'square', v: 0.04, at: 0.34 });
  }
  function finish() {
    if (g.over) return; g.over = true; g.ph = 'fin'; g.pt = 0;
    const pire = g.rate.indexOf(Math.max(...g.rate)), rate = g.errs > 3; g.fete = !rate && g.livres >= 20;
    say('Terminus !', !g.done ? 'Tape les aiguillages !' : rate ? (g.rate[pire] >= 3 && g.rate[pire] * 2 >= g.lost ? `Surveille les ${NOMS[pire]}` : 'Règle la voie plus tôt') : g.livres / g.done < 1.7 ? 'Fais des trains plus longs' : 'Beau travail, chef !', 9);
    if (g.fete) snd.win(); else for (const [i, n] of [6, 4, 5].entries()) snd.note(n, { at: i * 0.13, d: 0.35 }); env.end(1.6);
  }

  function update(dt) {
    g.time += dt; g.pt += dt; g.joy = Math.max(0, g.joy - dt * 1.6); g.ko = Math.max(0, g.ko - dt * 0.9);
    for (const s of Object.values(stn)) { s.hop = Math.max(0, (s.hop || 0) - dt * 5); s.no = Math.max(0, (s.no || 0) - dt * 1.2); }
    for (const q of g.junk) { q.vy += 720 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.w * dt; q.s += dt * 0.7; } g.junk = g.junk.filter(q => q.y < view.y1 + 90);
    if (g.msg && (g.msg.t += dt) > g.msg.life) g.msg = null;
    for (const s of g.net.S) { s.hit = Math.max(0, s.hit - dt * 5); s.boing = Math.max(0, s.boing - dt * 2.5); s.a += (s.st - s.a) * Math.min(1, dt * 22); }
    if (g.over) {                        // les trains s'arrêtent en douceur, les gares font la fête si c'est mérité
      for (const t of g.trains) { t.vv *= Math.exp(-dt * 3); if (t.in < 0) t.s = Math.min(E(t.e).len - 2, t.s + t.vv * dt); }
      const n = Math.floor(g.pt / 0.14); if (g.fete && n < 9 && n !== Math.floor((g.pt - dt) / 0.14)) { const q = g.net.st[n % g.net.st.length]; fx.burst(q.x, q.y - 34, [...COL, '#ffffff'], 16, { sp: 260, r: 5, g: 420, up: 190, life: 1 }); (stn[q.c] ??= {}).hop = 1; g.joy = 1; }
      return;
    }
    const a = Math.ceil(g.left); g.left = Math.max(0, g.left - dt); const b = Math.ceil(g.left); if (b !== a && b <= 5 && b > 0) snd.tone(880, 0.08, { type: 'square', v: 0.05 });
    env.side(g.left ? b + ' s' : g.bis > 0 ? `+${Math.ceil(g.bis)} s` : 'Fin', g.left <= 10);
    if (!g.left) { if (!g.shut) { g.shut = true; g.qi = g.q.length; if (g.trains.length) say('Tunnel fermé !', 'Finis les trains déjà partis', 2.6); snd.tone(740, 0.16, { type: 'square', v: 0.05 }); snd.tone(740, 0.8, { type: 'square', v: 0.05, at: 0.24 }); } g.bis -= dt; if (!g.trains.length || g.ph !== 'jeu' || g.bis <= 0 && (g.bis < -4 || !g.trains.some(t => E(t.e).r !== 31 && !t.bad))) return finish(); }   // le tunnel ferme ; à la fin du sursis, seuls les trains sortis de la boucle vont encore au bout
    if (g.ph === 'roule') { if (g.pt < ROLL) return; g.ph = 'jeu'; g.pt = 0; g.old = null; if (g.st === 1) say(g.S.say, g.S.sub, 6); }
    const q = g.q[g.qi]; if (q && g.pt >= q.t && !g.trains.some(t => { const [e, s] = place(t, tail(t)); return e === g.net.T.out[0] && s < NEAR; })) { spawn(q); g.qi++; snd.tone(q.vite ? 880 : 587, 0.09, { type: 'square', v: 0.022 }); }
    if (g.left) events(); if (g.cow) cow(dt); if (g.oct) sneak(dt);
    for (const t of g.trains.slice()) if (drive(t, dt)) g.trains.splice(g.trains.indexOf(t), 1);
    for (const s of g.net.S) {
      if (on(s)) { s.busy = true; continue; } if (!s.busy) continue; const was = s.st; s.busy = false;
      if (s.spring) s.st = 0; if (s.pend) { s.st ^= 1; s.pend = false; }   // la boucle a un ressort : une tape, un train
      if (s.st !== was) { s.hit = s.boing = 1; snd.tone(s.spring ? 700 : 560, 0.08, { type: 'triangle', v: 0.06, to: s.spring ? 420 : 840 }); }
    }
    if ((g.tick += dt) > 0.3) { g.tick = 0; if (g.trains.length) snd.noise(0.04, { v: 0.018, f: 900 + (g.beat ^= 1) * 400 }); }
    if (g.left && g.qi >= g.q.length && !g.trains.length) { if (g.st < PLAN.length - 1) open(g.st + 1); else finish(); }
  }

  /* ---------- Rendu ---------- */
  const B = pal.bg, HOR = x => 104 + (x - 200) ** 2 / 1900;   // horizon de la petite planète
  const paths = net => net.paths ??= net.E.map(({ P }) => { const l = new Path2D(), r = new Path2D(), m = new Path2D(); P.forEach(([x, y], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d * 7, ny = (b[0] - a[0]) / d * 7; m.lineTo(x, y); l.lineTo(x + nx, y + ny); r.lineTo(x - nx, y - ny); }); l.addPath(r); return { m, lr: l }; });
  const boss = net => net.loop ? [net.flip ? 252 : 148, 222] : [net.T.x < 200 ? 318 : 82, 232];     // place du chef de gare
  function scatter(net, seed) {          // décor posé loin des voies, des gares, du chef et du panneau
    const q = rng(seed), o = [], [bx, by] = boss(net), side = net.flip || !net.loop && net.T.x > 200;
    const free = (x, y, r) => Math.hypot(x - bx, y - by) > r + 42 && !(y < 178 && (side ? x < 210 : x > 190)) && net.E.every(e => e.P.every((p, i) => i % 5 || Math.hypot(p[0] - x, p[1] - y) > r + 24)) && net.st.every(s => Math.abs(s.x - x) > r + 40 || y < s.y - 48 - r * 0.4 || y > s.y + 42 + r) && o.every(p => Math.hypot(p.x - x, p.y - y) > (p.r + r) * 1.05);
    for (const [k, n, r] of [['mare', 2, 34], ['maison', 3, 22], ['cratere', 5, 19], ['arbre', 26, 13], ['fleur', 22, 6]]) for (let i = 0, c = 0; i < 500 && c < n; i++) { const x = q.range(-30, 430), y = q.range(150, 800); if (free(x, y, r)) { o.push({ k, x, y, r, v: q(), z: q.range(0.85, 1.2) }); c++; } }
    return o.sort((a, b) => a.y - b.y);
  }
  const oval = (c, x, y, a, b, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); };
  function thing(c, d, t) {
    const { x, y, v, z } = d;
    if (d.k === 'mare') { oval(c, x, y, 36, 21, dark(pal.land, 0.12)); oval(c, x, y + 2, 32, 17, '#58c5e8'); oval(c, x - 9 + Math.sin(t + v * 9) * 3, y - 3, 11, 2.6, '#a8e6f7'); oval(c, x + 11, y + 7, 7, 1.8, '#a8e6f7'); }
    else if (d.k === 'cratere') { oval(c, x, y, 18 * z, 11 * z, dark(B, 0.2)); oval(c, x + 1, y + 2.4, 15 * z, 8 * z, dark(B, 0.1)); }
    else if (d.k === 'fleur') { c.fillStyle = dark(B, 0.16); c.fillRect(x - 0.8, y - 5, 1.6, 6); const w = x + Math.sin(t * 1.7 + x) * 0.8; for (const [a, b] of [[2.3, 0], [0, 2.3], [-2.3, 0], [0, -2.3]]) disc(c, w + a, y - 7 + b, 1.9, v < 0.4 ? '#ffffff' : v < 0.7 ? '#ffb0cf' : '#fff0a0'); disc(c, w, y - 7, 1.5, '#e08a00'); }
    else if (d.k === 'arbre') {
      const w = Math.sin(t * 1.3 + x) * 1.1; shadow(c, x, y, 11 * z, 6 * z); c.fillStyle = WOOD; c.fillRect(x - 2.5, y - 10, 5, 11);
      if (v < 0.5) dome(c, x + w, y - 15 * z, 12 * z, v < 0.12 ? '#f09a3c' : '#4f9a3e', 14 * z);
      else for (const [q, r] of [[0, 13], [9, 10], [17, 7]]) { const l = x + w * q * 0.05, Y = y - 7 - q * z, top = x + w * (q + 14) * 0.05; for (const [e, col] of [[r * z, '#2f6a45'], [r * 0.2, '#4da355']]) { c.fillStyle = col; c.beginPath(); c.moveTo(l - r * z, Y); c.lineTo(l + e, Y); c.lineTo(top, Y - 19 * z); c.fill(); } }
    } else {
      shadow(c, x, y + 1, 19, 9); c.fillStyle = '#d9c3a4'; c.beginPath(); c.roundRect(x - 15, y - 19, 30, 21, 3); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.roundRect(x - 15, y - 19, 21, 21, 3); c.fill();
      for (const [e, col] of [[20, '#c96f4a'], [4, '#e88a5e']]) { c.fillStyle = col; c.beginPath(); c.moveTo(x - 20, y - 17); c.lineTo(x, y - 36); c.lineTo(x + e, y - 17); c.fill(); }
      c.fillStyle = WOOD; c.beginPath(); c.roundRect(x - 8, y - 11, 8, 13, [4, 4, 0, 0]); c.fill(); for (let i = 0; i < 3; i++) { const u = (t * 0.4 + i / 3 + v) % 1; c.globalAlpha = 0.7 * (1 - u); disc(c, x + 11 + Math.sin(u * 5) * 4, y - 32 - u * 26, 2.5 + u * 4, '#ffffff'); } c.globalAlpha = 1;
    }
  }
  function sky(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0; c.fillStyle = '#cdeef2'; c.fillRect(x0 - 12, y0 - 12, w + 24, y1 - y0 + 24);
    disc(c, x1 - 74, 40, 50, '#ddf5f4'); disc(c, x1 - 92, 24, 9, '#c2e6ea'); disc(c, x1 - 58, 52, 12, '#c2e6ea');
    for (const [a, b, l, v] of [[0.1, 26, 54, 4], [0.55, 66, 70, 7], [0.8, 10, 40, 5]]) { const x = x0 + (a * w + t * v) % (w + 160) - 80, y = y0 * 0.4 + b; c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(x - l / 2, y, l, 11, 5.5); c.roundRect(x - l / 4, y - 7, l * 0.5, 12, 6); c.fill(); }
    c.fillStyle = '#9fd0b2'; c.beginPath(); c.moveTo(x0, 170); for (let x = x0; x <= x1 + 8; x += 8) c.lineTo(x, HOR(x) - 16 - Math.sin(x * 0.022 + 1) * 11 - Math.sin(x * 0.051) * 5); c.lineTo(x1 + 8, 170); c.fill();
  }
  const edgeLine = c => { for (let x = view.x0 - 12; x <= view.x1 + 16; x += 8) c.lineTo(x, HOR(x)); };
  const ground = c => { c.beginPath(); c.moveTo(view.x0 - 12, view.y1 + 12); edgeLine(c); c.lineTo(view.x1 + 12, view.y1 + 12); c.closePath(); };
  function blots(c, net) { for (const [a, b, r, up] of [[70, 330, 90, 1], [330, 280, 110, 1], [210, 560, 130, 1], [40, 640, 80], [370, 690, 100], [120, 180, 60]]) oval(c, net.flip ? 400 - a : a, b, r, r * 0.6, up ? light(B, 0.16) : dark(B, 0.05)); }
  function rails(c, net) {               // voie ouverte : claire et brillante ; voie fermée : éteinte
    const P = paths(net), open = [], shut = []; net.E.forEach((e, i) => { const n = e.a; (n.sw < 0 || n.out[net.S[n.sw].st] === i ? open : shut).push(P[i]); });
    const all = f => { for (const p of shut) f(p, false); for (const p of open) f(p, true); }; c.lineCap = 'butt'; c.lineJoin = 'round';
    c.save(); c.translate(1, 4); c.strokeStyle = dark(B, 0.24); c.lineWidth = 29; for (const p of P) c.stroke(p.m); c.restore();
    all((p, o) => { c.strokeStyle = o ? '#f6e3b4' : mix(B, '#8a7a5a', 0.38); c.lineWidth = 27; c.stroke(p.m); });
    c.setLineDash([5, 7]); all((p, o) => { c.strokeStyle = o ? '#b98455' : mix(B, '#5e4a3a', 0.58); c.lineWidth = 21; c.stroke(p.m); }); c.setLineDash([]);
    all((p, o) => { if (o) { c.save(); c.translate(0, 1.5); c.strokeStyle = '#5a4a5e'; c.lineWidth = 4; c.stroke(p.lr); c.restore(); } c.strokeStyle = o ? '#ffffff' : mix(B, STEEL, 0.7); c.lineWidth = o ? 2.8 : 2.4; c.stroke(p.lr); });
  }
  function button(c, s, t) {             // la flèche montre la voie ouverte
    const dir = n => { const p = E(s.n.out[n]), q = at(p, Math.min(62, p.len)); return Math.atan2(q[1] - s.y, q[0] - s.x); }, a = dir(0); let b = dir(1); while (b - a > Math.PI) b -= TAU; while (b - a < -Math.PI) b += TAU;
    const r = 21 + s.hit * 4, col = s.spring ? '#ff8a1f' : pal.accent, wait = s.pend && t % 0.3 < 0.15;
    disc(c, s.x + 2, s.y + 6, r + 1, 'rgba(20,10,46,.25)'); disc(c, s.x, s.y + 4, r, dark(col, 0.4)); disc(c, s.x, s.y, r, col); disc(c, s.x, s.y, r - 4.5, wait ? '#ffe45c' : '#ffffff');
    c.save(); c.translate(s.x, s.y); c.rotate(lerp(a, b, s.a) + Math.sin(s.boing * 22) * 0.25 * s.boing); c.fillStyle = INK; c.beginPath(); c.moveTo(-11, -4); c.lineTo(1, -4); c.lineTo(1, -10); c.lineTo(14, 0); c.lineTo(1, 10); c.lineTo(1, 4); c.lineTo(-11, 4); c.fill(); c.restore();
    if (s.spring) { const x = s.x + (g.net.flip ? -30 : 30); disc(c, x, s.y + 3, 11, dark(col, 0.4)); disc(c, x, s.y, 11, col); c.strokeStyle = '#ffffff'; c.lineWidth = 2.8; c.lineCap = 'round'; c.beginPath(); c.arc(x, s.y, 5.5, 0.6, TAU - 0.5); c.stroke(); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x + 9, s.y - 6); c.lineTo(x + 8, s.y + 1.5); c.lineTo(x + 1.5, s.y - 2.5); c.fill(); }
    if (g.keys) label(c, s.i + 1, s.x + 26, s.y - 16, 15);
  }
  function attente(c, s, t) {            // aiguillage occupé : la bascule demandée se lit par-dessus le train
    const e = E(s.n.out[s.spring ? 1 : s.st ^ 1]), q = at(e, Math.min(62, e.len)), a = Math.atan2(q[1] - s.y, q[0] - s.x), r = 31 + Math.sin(t * 10) * 1.5;
    for (const [w, col] of [[10, INK], [5, '#ffe45c']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(s.x, s.y - 3, r, 0, TAU); c.stroke(); }
    c.save(); c.translate(s.x, s.y - 3); c.rotate(a); c.lineJoin = 'round'; c.beginPath(); c.moveTo(r - 3, -12); c.lineTo(r + 17, 0); c.lineTo(r - 3, 12); c.closePath(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.fillStyle = '#ffe45c'; c.fill(); c.restore();
  }
  function tunnel(c, x) {
    const y = HOR(x) + 6, arch = (X, Y, r, h, col) => { c.fillStyle = col; c.beginPath(); c.arc(X, Y, r, Math.PI, 0); c.lineTo(X + r, y + h); c.lineTo(X - r, y + h); c.fill(); };
    c.fillStyle = dark(pal.land, 0.22); c.beginPath(); c.moveTo(x - 74, y + 8); c.bezierCurveTo(x - 60, y - 66, x + 60, y - 66, x + 74, y + 8); c.fill(); c.fillStyle = pal.land; c.beginPath(); c.moveTo(x - 72, y + 5); c.bezierCurveTo(x - 60, y - 68, x + 40, y - 68, x + 56, y + 5); c.fill();
    arch(x, y - 6, 31, 10, '#a99a9e'); arch(x - 1.5, y - 8, 29, 9, '#ddd0cc'); arch(x, y - 5, 21, 11, '#2a1a40');
  }
  function board(c, net) {               // les trois prochains wagons, le premier du côté du tunnel
    const f = net.flip || !net.loop && net.T.x > 200 ? -1 : 1, x = net.T.x + f * 94, y = 146, plate = (w, h, dy, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x - w, y + dy, w * 2, h, r); c.fill(); };
    c.fillStyle = WOOD; for (const q of [-30, 30]) c.fillRect(x + q - 3, y, 6, 34); plate(52, 38, -17, 9, dark(WOOD, 0.3)); plate(52, 37, -20, 9, '#c08a5c'); plate(47, 29, -16, 6, '#4a2f3a');
    g.q.slice(g.qi, g.qi + 3).forEach((q, i) => { const X = x + f * (-30 + i * 30), Y = y - 1.5, r = i ? 9.5 : 12.5, col = q.hide ? '#8a5ab0' : COL[q.c]; disc(c, X, Y + 1.5, r, tranche(col, 0.4)); disc(c, X, Y, r, col); if (q.hide) label(c, '?', X, Y + 1, r * 1.25, '#ffe45c', null); else symbol(c, q.c, X, Y, r * 0.58, inkOf(q.c)); if (q.vite) { disc(c, X + 9, Y - 9, 6.5, INK); label(c, '+', X + 9, Y - 8.5, 11, '#ffe45c', null); } });
  }
  function chef(c, net, t) {             // Pépin, chef de gare, tient le compte de la série
    const [x, y] = boss(net), bad = g.trains.some(q => q.bad);
    shadow(c, x - 22, y + 26, 16, 6); c.save(); c.translate(x - 22, y - Math.abs(Math.sin(g.joy * 9)) * 9 * g.joy); c.scale(1.12, 1.12); pepin(c, { mood: g.ko > 0.1 ? 'ko' : g.joy > 0.1 ? 'joie' : bad ? 'peur' : 'ok', flap: Math.max(g.joy, bad ? 0.6 + Math.sin(t * 18) * 0.3 : 0.15), t });
    c.fillStyle = '#7a1420'; c.beginPath(); c.roundRect(-12, -23, 24, 6, 3); c.fill(); c.fillStyle = pal.accent; c.beginPath(); c.roundRect(-10, -31, 20, 10, [5, 5, 1, 1]); c.fill(); disc(c, 0, -26, 2.6, '#ffd23f'); c.restore();
    const X = x + 26, Y = y - 2, k = 1 + g.joy * 0.12; c.fillStyle = WOOD; c.fillRect(X - 2.5, Y, 5, 30); c.save(); c.translate(X, Y); c.scale(k, k); c.fillStyle = tranche(CREAM, 0.35); c.beginPath(); c.roundRect(-26, -19, 52, 39, 9); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-26, -22, 52, 39, 9); c.fill(); label(c, g.serie, 0, -6, 20, INK, null); label(c, 'série', 0, 9, 9.5, '#7a4a3c', null); c.restore();
  }
  function convoi(c, t) {
    const l = [], spot = (q, d) => { const [e, s] = place(q, d); return s < 0 ? null : at(E(e), s); };
    for (const q of g.trains) {
      for (let k = Math.max(0, q.in >= 0 ? q.in + 1 : 0); k < q.cars.length; k++) { const p = spot(q, k * CAR); if (p) l.push([p, q, k]); const o = k && p && spot(q, (k - 1) * CAR); if (o) { c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(p[0], p[1] - 2); c.lineTo(o[0], o[1] - 2); c.stroke(); } }
      if (q.aim) { const [x, y] = spot(q, 0), [X, Y] = spot(q.aim, tail(q.aim)) || [x, y], d = Math.hypot(X - x, Y - y); if (d < 170) for (let i = 1; i < d / 13; i++) disc(c, lerp(x, X, i * 13 / d), lerp(y, Y, i * 13 / d) - 5, 2.6 + Math.sin(t * 14 - i) * 0.9, COL[q.c]); }   // l'aimant des pareils
    }
    l.sort((a, b) => a[0][1] - b[0][1]);
    for (const [[x, y0, a], q, k] of l) {
      const y = y0 + Math.sin(t * (q.wait ? 40 : 22) + q.id + k) * 0.5, m = q.cars[k], X = g.net.T.x, Y = HOR(X) + 1, tun = y0 < Y + 26 && Math.abs(x - X) < 8;
      c.save(); if (tun) { c.beginPath(); c.arc(X, Y, 21, Math.PI, 0); c.lineTo(X + 21, Y + 14); c.lineTo(X + 60, Y + 14); c.lineTo(X + 60, Y + 90); c.lineTo(X - 60, Y + 90); c.lineTo(X - 60, Y + 14); c.lineTo(X - 21, Y + 14); c.clip(); }
      if (m.vite && q.vv > 40) for (let i = 0; i < 3; i++) { const u = (t * 2.4 + i / 3) % 1, r = 18 + u * 26; c.globalAlpha = 0.75 * (1 - u); disc(c, x - Math.cos(a) * r, y - 6 - Math.sin(a) * r - u * 8, 3 + u * 5, '#ffffff'); } c.globalAlpha = 1;
      car(c, x, y, a, q.c, { lead: !k, hide: q.hide, vite: m.vite, fear: q.bad, sq: q.sq, blink: Math.sin(t * 1.7 + q.id * 2) > 0.97 });
      if (m.vite) { c.fillStyle = INK; c.beginPath(); c.roundRect(x + 2, y - 34, 31, 17, 8.5); c.fill(); label(c, '+' + PRIME, x + 17.5, y - 25, 10.5, '#ffe45c', null); }
      if (q.hide > 0) { c.strokeStyle = '#ffe45c'; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 8, 20, -TAU / 4, -TAU / 4 + TAU * clamp(q.hide / VEIL, 0, 1)); c.stroke(); }
      if (q.bad && !k) { const Z = y - 34 + Math.sin(t * 12) * 2; disc(c, x, Z + 2, 11, dark(RED, 0.4)); disc(c, x, Z, 11, RED); label(c, '!', x, Z + 1, 15, '#ffffff', null); }
      c.restore();
    }
  }
  function cowShow(c, t) {
    const v = g.cow, fuite = v.taps >= MEUH, presse = v.ph === 'broute' && g.trains.some(q => q.e === v.e && q.wait > 0.1), dx = v.ph === 'vient' ? (1 - clamp(v.t, 0, 1)) * 90 : v.ph === 'part' ? v.t * (fuite ? 170 : 94) : 0;
    vache(c, v.x + v.sd * dx, v.y, t, { walk: v.ph !== 'broute', peur: v.ph === 'part' && fuite, dir: v.ph === 'vient' ? -v.sd : v.sd }); if (v.ph === 'broute') for (let i = 0; i < MEUH; i++) { const r = 5 + (presse ? 2 + Math.sin(t * 12) * 2 : 0), X = v.x + (i - (MEUH - 1) / 2) * 15; disc(c, X, v.y - 50, r + 1.8, INK); disc(c, X, v.y - 50, r, i < v.taps ? RED : '#ffffff'); }
  }
  function octShow(c, t) {
    const o = g.oct, s = g.net.S[o.sw], u = o.ph === 'tend' ? ease(clamp(o.t / 1.6, 0, 1)) : 1 - ease(clamp((o.t - (o.ph === 'rit' ? 0.5 : 0)) / 0.7, 0, 1)), x = (o.sd > 0 ? view.x1 : view.x0) + o.sd * (34 - 46 * Math.min(1, u * 2)), y = s.y + 66, z = 0.72;
    c.save(); c.translate(x, y); c.scale(z, z); octave(c, { t, mood: o.ph === 'rit' ? 'content' : o.ph === 'aie' ? 'effort' : 'grogne', look: -o.sd, arms: i => i === (o.sd > 0 ? 0 : 3) ? [lerp(-o.sd * 40, (s.x - x) / z, u), lerp(30, (s.y - y) / z, u)] : null }); c.restore();
  }
  function draw(c, t) {
    const roll = g.old ? clamp(g.pt / ROLL, 0, 1) : 1, k = roll < 0.5 ? 4 * roll ** 3 : 1 - (2 - 2 * roll) ** 3 / 2, D = view.y1 - 60, net = g.net, flat = d => d.k === 'mare' || d.k === 'cratere';
    g.deco ??= scatter(net, 77 + g.st * 31 + (net.flip ? 7 : 0));
    const fields = g.old ? [[g.old.net, g.old.deco || [], k * D], [net, g.deco, (k - 1) * D]] : [[net, g.deco, 0]];   // la planète roule d'un réseau au suivant
    sky(c, t); c.save(); ground(c); c.fillStyle = B; c.fill(); c.clip();
    for (const [n, deco, dy] of fields) { c.save(); c.translate(0, dy); blots(c, n); for (const d of deco) if (flat(d)) thing(c, d, t); rails(c, n); c.restore(); }
    c.strokeStyle = light(B, 0.3); c.lineWidth = 9; c.beginPath(); edgeLine(c); c.stroke(); c.restore();
    tunnel(c, g.old ? lerp(g.old.net.T.x, net.T.x, k) : net.T.x);
    if (!g.old) { const l = g.st === 1 && !g.colle && !net.S[0].st && !net.S[0].busy && intrus(g), u = t * 1.6 % 1, vise = (x, y, r) => { for (const [w, col] of [[11, INK], [6, '#ffe45c']]) { c.globalAlpha = 1 - u * u; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r + u * 16, 0, TAU); c.stroke(); } c.globalAlpha = 1; };
      if (l) { vise(net.S[0].x, net.S[0].y, 26); const [x, y] = at(E(l.e), l.s); vise(x, y - 4, 20); }   // première leçon : l'intrus et la boucle battent ensemble
      for (const s of net.S) button(c, s, t); convoi(c, t); for (const s of net.S) if (s.pend) attente(c, s, t); }
    c.save(); if (g.old) { ground(c); c.clip(); }
    for (const [n, deco, dy] of fields) {
      const l = deco.filter(d => !flat(d)).map(d => [d.y, () => thing(c, d, t)]); for (const s of n.st) l.push([s.y + 26, () => gare(c, s.x, s.y, s.c, stn[s.c])]); if (g.cow) l.push([g.cow.y, () => cowShow(c, t)]);
      c.save(); c.translate(0, dy); for (const q of l.sort((a, b) => a[0] - b[0])) q[1](); chef(c, n, t); if (n === net) board(c, n); c.restore();
    }
    c.restore(); if (g.oct) octShow(c, t);
    for (const q of g.junk) { c.save(); c.translate(q.x, q.y); c.rotate(q.r); car(c, 0, 0, 0, q.c, { lead: q.lead, fear: 1, s: q.s, vite: q.vite }); c.restore(); }
    const m = g.msg; if (m) {               // bandeau d'encre : la phrase se lit sur n'importe quel réseau, et au-dessus de la fiche de résultat
      const z = m.t < 0.18 ? back(m.t / 0.18) : 1, y = g.over ? 160 : Math.min(view.y1 - 50, 712); c.globalAlpha = clamp((m.life - m.t) * 4, 0, 1); c.fillStyle = INK; c.beginPath(); c.roundRect(200 - 158 * z, y - 24, 316 * z, 66, 16); c.fill();
      label(c, m.s, 200, y, 27 * z, '#ffffff', null); label(c, m.sub, 200, y + 25, 15.5 * z, '#ffe45c', null); c.globalAlpha = 1; }
  }
  spawn(g.q[g.qi++]).s = 70;             // le premier wagon est déjà sorti : l'image de départ raconte la règle
  return { g, update, draw, hint: [g.net.S[0].x + 27, g.net.S[0].y + 24],
    down(x, y) {
      if (g.over || g.ph !== 'jeu') return; const l = g.net.S, v = g.cow; if (l.length === 1) return tap(l[0]);
      let b = null, d = TAP; for (const s of l) { const q = Math.hypot(s.x - x, s.y - y); if (q < d) { d = q; b = s; } }
      if (v?.ph === 'broute' && Math.hypot(v.x - x, v.y - 14 - y) < Math.min(d, 46)) return poke();
      if (b) tap(b);
    },
    key(k) { const s = /^[1-9]$/.test(k) && g.net.S[k - 1]; if (s && g.ph === 'jeu' && !g.over) { g.keys = true; tap(s); } return !!s; } };
}
