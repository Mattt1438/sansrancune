// Triplette : un tas de jouets en vrac, un plateau de sept places. Trois pareils s'en vont, un plateau plein, et tout bascule.
import { TAU, clamp, lerp, ease, back, light, dark, mix, nf, label, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#1b1035', CREAM = '#ffe9c8', RED = '#e5253f', AIMANT = 10, CAISSE = 11, SORTES = 10;
export const TIME = 66, PLACES = 7, SEUIL = 0.7;       // SEUIL : part visible à partir de laquelle un jouet est dégagé
const GLACON = 150, CONTACT = 8, FROID = 4, GIVRE = 1.6, SUITE = [100, 700, 1800, 3000], CREUSE = 3, MOT = ['', 'Doublé !', 'Triplé !', 'Quadruplé !'];
// n : jouets par couche, du devant vers le fond. s : sortes différentes. cap : places occupées au pire si on joue de l'avant vers l'arrière.
const TAS = [
  { n: [4, 11], s: 3, cap: 4, dur: 2, cmd: 14 },
  { n: [5, 6, 7], s: 6, cap: 5, dur: 3, cmd: 11, gel: 1, aimant: 1 },
  { n: [6, 7, 7, 7], s: 9, cap: 5, dur: 6, cmd: 9, gel: 2, aimant: 1, caisse: 1 },
  { n: [8, 8, 8, 9], s: 10, cap: 5, dur: 8, cmd: 9, gel: 2, aimant: 1, caisse: 1 },
];
const COURT = { n: [4, 8], s: 4, cap: 4, dur: 3, cmd: 12 };   // dès le deuxième essai, le tas d'accueil est plus court et peut déjà faire déborder
export const NB = 9, tasDe = (i, n = 0) => n && !i ? COURT : TAS[Math.min(i, TAS.length - 1)];   // après le quatrième, le même gabarit recommence avec une autre donne : la vitesse paie jusqu'au bout
// Corps : un ou plusieurs disques reliés par des tiges. La fusée et l'os se couchent, la caisse reste carrée.
const FORME = { 1: [[-18, 0, 20], [18, 0, 20]], 3: [[-20, 0, 18], [20, 0, 18]], [CAISSE]: [[-20, -20, 17], [20, -20, 17], [20, 20, 17], [-20, 20, 17], [0, 0, 32]] }, ROND = [31, 0, 31, 0, 31, 31, 31, 32, 31, 32, 28];
const COUCHES = 4, X0 = 55, X1 = 345, ECH = 1.15, PY = 197, SB = 244, SOL = 606, GRAV = 1900 / 14400;   // plateau, bas de l'étagère, plancher : les mêmes sur tous les écrans, donc la même chute

/* ---------- Tirage : une solution existe toujours ----------
   Une couche ne cache que celles de derrière : prendre les jouets de l'avant vers l'arrière est donc toujours permis, quoi que fasse la physique.
   On écrit les sortes dans cet ordre-là, sans jamais dépasser `cap` places. */
// dur : combien on préfère entamer une nouvelle sorte plutôt que finir les autres (les trois pareils s'éloignent).
export function tirage(r, T) {
  const N = T.n.reduce((a, b) => a + b), sortes = r.shuffle(Array.from({ length: SORTES }, (_, i) => i)).slice(0, T.s);
  const reste = r.shuffle(Array.from({ length: N / 3 }, (_, i) => sortes[i % T.s])), open = [], seq = []; let c = 0, faits = 0;
  while (seq.length < N) {
    const ok = open.filter(o => o.m === 1 || c + 1 <= T.cap);
    if (reste.length) { const m = Math.min(2, ...open.map(o => o.m)); if (c + 1 + m - 1 <= T.cap) ok.push(...Array(T.dur).fill(null)); }
    let o = r.pick(ok); if (!o) { o = { k: reste.pop(), m: 3 }; open.push(o); }
    seq.push({ k: o.k, c, faits, gel: 0 }); o.m--; c++; if (!o.m) { open.splice(open.indexOf(o), 1); c -= 3; faits++; }
  }
  const milieu = T.n[0] + (T.n[1] || 0);
  for (const s of r.shuffle(seq.filter((s, i) => i < milieu && i >= 3)).slice(0, T.gel || 0)) s.gel = 2;
  const list = seq.map((s, i) => ({ ...s, z: i, l: T.n.findIndex((_, l) => i < T.n.slice(0, l + 1).reduce((a, b) => a + b)) }));
  if (T.aimant) list.push({ k: AIMANT, l: 1, z: T.n[0] - 0.5, gel: 0 });
  if (T.caisse) { const s = r.shuffle(list.filter(s => s.l === 1 && s.k < SORTES)).sort((a, b) => Math.max(2, a.c) - Math.max(2, b.c))[0]; list.push({ k: CAISSE, l: 1, z: s.z - 0.4, gel: 0, dans: r.pick(sortes) }); }
  // Places de départ : des rangs de quatre au-dessus du coffre, le fond tombe en premier.
  for (let l = 0; l < T.n.length; l++) r.shuffle(list.filter(s => s.l === l)).forEach((s, i) => { s.x = X0 + 38 + i % 4 * 70 + r.range(-5, 5) + (i / 4 & 1) * 6; s.h = Math.floor(i / 4) * 78 + (T.n.length - 1 - l) * 105 + r.range(0, 22); s.a = r.range(-1, 1); });
  return list;
}

/* ---------- Dessin des jouets : centrés sur (0, 0), environ 70 px ---------- */
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, rx, ry, col, a = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); };
const rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const P = f => { const p = new Path2D(); f(p); return p; };
// Volume : la tranche foncée dépasse en bas à droite, la face claire est décalée vers la lumière.
function vol(c, p, col, dx = 2.5, dy = 4.5, rule = 'nonzero') { c.fillStyle = dark(col, 0.36); c.fill(p, rule); c.save(); c.clip(p, rule); c.translate(-dx, -dy); c.fillStyle = col; c.fill(p, rule); c.restore(); }
function planche(c, x, y, w, h, col, r = 4) { rr(c, x, y, w, h, r, dark(col, 0.3)); rr(c, x, y, w, h - 4, r, col); }
const JOUET = [
  c => {                                   // planète à anneau
    c.rotate(-0.32); const ring = (a, b, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(0, 2, 34, 11, 0, a, b); c.stroke(); };
    ring(Math.PI, TAU, dark('#ffd66b', 0.35), 7); const p = P(p => p.arc(0, 0, 24, 0, TAU)); vol(c, p, '#17b5a6', 3, 5);
    c.save(); c.clip(p); c.fillStyle = '#5fe3cf'; c.fillRect(-30, -13, 52, 6); c.fillStyle = '#0f8f88'; c.fillRect(-30, 13, 60, 4); c.restore(); oval(c, -10, -15, 6, 3.4, '#d7fff6', -0.5);
    c.lineCap = 'round'; ring(0.04, Math.PI - 0.04, dark('#ffd66b', 0.35), 9); c.translate(0, -1.4); ring(0.04, Math.PI - 0.04, '#ffd66b', 6);
  },
  c => {                                   // fusée, couchée le long de l'axe x
    const O = '#ff7a1a', N = '#2747c9';
    oval(c, -37, 0, 5, 6, '#ffe45c'); vol(c, P(p => { p.moveTo(-12, -14); p.lineTo(-33, -25); p.quadraticCurveTo(-39, -14, -30, -6); p.lineTo(-30, 6); p.quadraticCurveTo(-39, 14, -33, 25); p.lineTo(-12, 14); p.closePath(); }), N);
    const f = P(p => { p.moveTo(-32, -11); p.quadraticCurveTo(-4, -24, 18, -13); p.quadraticCurveTo(34, -6, 39, 0); p.quadraticCurveTo(34, 6, 18, 13); p.quadraticCurveTo(-4, 24, -32, 11); p.closePath(); });
    vol(c, f, O, 0, 7); c.save(); c.clip(f); c.fillStyle = CREAM; c.fillRect(19, -20, 30, 21); c.fillStyle = dark(CREAM, 0.3); c.fillRect(19, 6, 30, 20); c.fillStyle = CREAM; c.fillRect(19, -2, 30, 8); c.restore();
    dot(c, 1, -2, 9.5, CREAM); dot(c, 1, -2, 6.5, INK); dot(c, -1.5, -4.5, 2, '#ffffff'); oval(c, -17, -9.5, 7, 2.2, light(O, 0.5), -0.15);
  },
  c => {                                   // champignon
    vol(c, P(p => { p.moveTo(-10, 0); p.quadraticCurveTo(-9, 16, -15, 26); p.quadraticCurveTo(0, 34, 15, 26); p.quadraticCurveTo(9, 16, 10, 0); p.closePath(); }), CREAM, 5, 3);
    const h = P(p => { p.moveTo(-33, 5); p.bezierCurveTo(-34, -40, 34, -40, 33, 5); p.quadraticCurveTo(0, 14, -33, 5); p.closePath(); }); vol(c, h, '#e0262f', 2, 6);
    c.save(); c.clip(h); for (const [x, y, r] of [[-3, -17, 7.5], [-22, -5, 6], [17, -7, 6.5], [30, 2, 5], [-1, 2, 4.5]]) dot(c, x, y, r, '#ffffff'); c.restore();
  },
  c => {                                   // os
    vol(c, P(p => { p.roundRect(-24, -8.5, 48, 17, 5); for (const [x, y] of [[-26, -9], [-26, 9], [26, -9], [26, 9]]) { p.moveTo(x + 12, y); p.arc(x, y, 12, 0, TAU); } }), '#fff3dc', 2, 5); oval(c, -29, -13, 4.5, 2.8, '#ffffff', -0.6);
    c.strokeStyle = '#d9b98f'; c.lineWidth = 2.4; c.lineCap = 'round'; for (const x of [-8, 0, 8]) { c.beginPath(); c.moveTo(x, -4); c.lineTo(x + 1, 1); c.stroke(); }
  },
  c => {                                   // casque d'astronaute
    planche(c, -18, 19, 36, 13, '#ff7a1a', 5); for (const s of [-1, 1]) planche(c, s * 28 - 6, -11, 12, 22, '#ff7a1a', 5);
    vol(c, P(p => p.arc(0, -3, 28, 0, TAU)), '#f3f6ff', 2.5, 5); rr(c, -21, -16, 42, 29, 13, dark('#f3f6ff', 0.3)); rr(c, -19, -14, 38, 25, 11, '#25307c'); oval(c, -9, -7, 7, 3.6, '#7fb4ff', -0.4); dot(c, 2, -10, 1.9, '#7fb4ff'); oval(c, -11, -24, 6, 2.4, '#ffffff', -0.45);
  },
  c => {                                   // donut
    const b = P(p => { p.arc(0, 0, 32, 0, TAU); p.moveTo(10, 0); p.arc(0, 0, 10, 0, TAU, true); }); vol(c, b, '#e8a24a', 2, 5, 'evenodd');
    const g = P(p => { for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, r = 26.5 + Math.sin(a * 7) * 2.6; p[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r - 1, Math.sin(a) * r - 3); } p.closePath(); p.moveTo(10.5, -2); p.arc(-1, -2, 11.5, 0, TAU, true); }); c.fillStyle = '#ff7fc0'; c.fill(g, 'evenodd');
    [[-18, -11, '#ffffff'], [-9, -20, '#ffe45c'], [6, -21, '#2468ff'], [17, -13, '#ffffff'], [19, 2, '#ffe45c'], [12, 14, '#ffffff'], [-3, 17, '#2468ff'], [-16, 9, '#ffe45c']].forEach(([x, y, col], i) => { c.save(); c.translate(x, y); c.rotate(i * 1.3); rr(c, -4, -1.6, 8, 3.2, 1.6, col); c.restore(); });
  },
  c => {                                   // étoile
    const p = P(p => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - Math.PI / 2, b = a + TAU / 10, d = a - TAU / 10; p[i ? 'lineTo' : 'moveTo'](Math.cos(d) * 18, Math.sin(d) * 18); p.lineTo(Math.cos(a - 0.17) * 32, Math.sin(a - 0.17) * 32); p.quadraticCurveTo(Math.cos(a) * 38, Math.sin(a) * 38, Math.cos(a + 0.17) * 32, Math.sin(a + 0.17) * 32); p.lineTo(Math.cos(b) * 18, Math.sin(b) * 18); } p.closePath(); });
    vol(c, p, '#ffd21f', 2, 5); oval(c, -4, -19, 3, 7, '#fff6c4', 0.3); c.fillStyle = dark('#ffd21f', 0.62); for (const x of [-6, 5]) { c.beginPath(); c.ellipse(x, -1, 2.2, 3.6, 0, 0, TAU); c.fill(); }
  },
  c => {                                   // Octave en peluche : violet, un bouton à la place d'un œil, des coutures
    const V = '#9a5cff'; c.save(); c.scale(0.62, 0.62); c.translate(0, 3); octave(c, { col: V, mood: 'content', t: 0.65 }); c.restore();
    dot(c, 8, -3.5, 7.4, '#ffd21f'); dot(c, 8, -3.5, 5.4, dark('#ffd21f', 0.25)); c.strokeStyle = INK; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(5.5, -6); c.lineTo(10.5, -1); c.moveTo(10.5, -6); c.lineTo(5.5, -1); c.stroke();
    c.strokeStyle = light(V, 0.55); c.lineWidth = 1.8; c.setLineDash([3.4, 3]); c.beginPath(); c.arc(0, -5, 20, Math.PI * 1.12, Math.PI * 1.7); c.stroke(); c.setLineDash([]);
  },
  c => {                                   // cactus en pot
    const G = '#2fb457'; c.lineCap = 'round'; for (const [o, col] of [[1.5, dark(G, 0.36)], [-1, G]]) { c.strokeStyle = col; c.lineWidth = 11; c.beginPath(); c.moveTo(-22 + o, -12 + o); c.lineTo(-22 + o, -5 + o); c.quadraticCurveTo(-21 + o, 3 + o, -8, 3 + o); c.moveTo(22 + o, -19 + o); c.lineTo(22 + o, -9 + o); c.quadraticCurveTo(21 + o, -3 + o, 8, -3 + o); c.stroke(); }
    vol(c, P(p => p.roundRect(-12, -33, 24, 50, 12)), G, 4, 3); c.strokeStyle = light(G, 0.6); c.lineWidth = 2; for (const [x, y] of [[-6, -21], [2, -25], [-3, -9], [5, -12], [-7, 3]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 4); c.stroke(); }
    vol(c, P(p => { p.moveTo(-19, 12); p.lineTo(19, 12); p.lineTo(14, 34); p.lineTo(-14, 34); p.closePath(); }), '#d9643a', 5, 2); planche(c, -22, 7, 44, 11, '#ee7f50', 4);
    for (let i = 0; i < 5; i++) dot(c, 3 + Math.cos(i * TAU / 5) * 5, -33 + Math.sin(i * TAU / 5) * 5, 4, '#ff7fc0'); dot(c, 3, -33, 3.2, '#ffe45c');
  },
  c => {                                   // soucoupe
    vol(c, P(p => { p.moveTo(-18, 0); p.bezierCurveTo(-18, -34, 18, -34, 18, 0); p.closePath(); }), '#8ff0ff', 3, 2); dot(c, 0, -9, 6.5, '#2fb457'); dot(c, -2.4, -10, 1.6, INK); dot(c, 2.6, -10, 1.6, INK); oval(c, -8, -18, 3, 5, '#ffffff', 0.5);
    for (const s of [-1, 0, 1]) planche(c, s * 16 - 4, 14, 8, 14, '#5d6bb0', 4); vol(c, P(p => p.ellipse(0, 6, 36, 14, 0, 0, TAU)), '#aebcf5', 1, 6); oval(c, -14, -1, 11, 2.6, '#e8edff', -0.12); for (const [x, y] of [[-23, 6], [-8, 11], [9, 11], [24, 6]]) dot(c, x, y, 3.4, '#ffe45c');
  },
  c => {                                   // aimant : appelle ce qui manque
    c.rotate(0.35); c.lineCap = 'butt'; for (const [o, a, b] of [[3, dark(RED, 0.4), '#a5aed0'], [0, '#ff3d5c', '#ffffff']]) { c.strokeStyle = a; c.lineWidth = 17; c.beginPath(); c.moveTo(-17, 14 + o); c.lineTo(-17, -5 + o); c.arc(0, -5 + o, 17, Math.PI, 0); c.lineTo(17, 14 + o); c.stroke(); c.strokeStyle = b; c.beginPath(); c.moveTo(-17, 14 + o); c.lineTo(-17, 27 + o); c.moveTo(17, 14 + o); c.lineTo(17, 27 + o); c.stroke(); }
    c.strokeStyle = '#ffc2cc'; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath(); c.arc(0, -5, 20, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
  },
  c => {                                   // caisse surprise
    const B = '#d98a3d'; rr(c, -37, -37, 74, 74, 7, dark(B, 0.45)); rr(c, -37, -37, 71, 69, 7, light(B, 0.12)); rr(c, -28, -28, 53, 51, 3, dark(B, 0.24)); for (const y of [-26, -9, 8]) rr(c, -27, y, 51, 14, 2, B);
    label(c, '?', -1.5, -1, 34, '#ffe45c', INK); for (const [x, y] of [[-32, -32], [29, -32], [-32, 27], [29, 27]]) dot(c, x, y, 2.4, dark(B, 0.55));
  },
];
let SP = null;
const teinte = (src, col) => sprite(88, c => { c.drawImage(src, 0, 0, 88, 88); c.globalCompositeOperation = 'source-atop'; c.fillStyle = col; c.fillRect(0, 0, 88, 88); });
const NUIT = '#14406f';
function sprites() {
  SP = JOUET.map(f => { const on = sprite(88, (c, m) => { c.translate(m, m); f(c); }); return { on, off: teinte(on, 'rgba(16,48,96,.62)'), om: teinte(on, 'rgba(12,26,66,1)') }; });
}
const COL = ['#17b5a6', '#ff7a1a', '#e0262f', '#fff3dc', '#f3f6ff', '#ff7fc0', '#ffd21f', '#9a5cff', '#2fb457', '#aebcf5', '#ff3d5c', '#d98a3d'];
const VOIX = [[520, 780], [300, 620], [392, 330], [900, 850], [240, 300], [440, 560], [880, 1320], [700, 1250], [350, 420], [600, 1000], [200, 900], [160, 90]];

export function create(env) {
  const { fx, snd, pal, view } = env, r = env.rng;
  const plans = Array.from({ length: NB }, (_, i) => tirage(r, tasDe(i, env.n))), tirs = Array.from({ length: 60 }, () => r());
  const g = { lv: 0, tas: [], couche: [], calme: [], tray: [], grp: [], cmd: null, cmdN: 0, cmdT: 0, last: -1, ph: 'jeu', pt: 0, left: TIME, clock: 0, score: 0, suite: 0, trios: 0, livre: 0, doubles: 0, danger: 0, msg: null, joie: 0, hop: 0, peur: 0, look: 0, sel: null, debris: [], bout: 0, tick: 0, pris: 0, choix: null, cadeau: 0, cache: 0.72, assis: false, vexe: false, pos: 0, boudes: 0, glacons: 0, mieux: 0, garde: null, conseil: env.n > 0, gelees: 0, froid: 0, givre: null };
  const live = () => g.tray.filter(i => !i.out), nb = k => g.tray.reduce((a, i) => a + (!i.out && i.k === k), 0);
  const places = () => PLACES - g.assis, vaut = k => SUITE[Math.min(3, g.suite)] * (g.cmd?.k === k ? 3 : 1);   // Pépin assis prend une case ; la commande double la triplette
  const slot = i => [200 + (Math.min(i, 6.4) - 3) * 52, PY];
  const say = (s, sub = '', size = 34, life = 1.15) => { g.msg = { s, sub, size, life, t: 0 }; };
  const add = n => { g.score += n; env.score(g.score); };

  /* ---------- Physique : disques et tiges, une couche à la fois ---------- */
  function corps(s, x, y, v = 0) {
    const sh = (FORME[s.k] || [[0, 0, ROND[s.k]]]).map(q => q.map(v => v * ECH)), ca = Math.cos(s.a), sa = Math.sin(s.a), rond = sh.length === 1;
    const p = sh.map(([dx, dy, R]) => { const X = x + dx * ca - dy * sa, Y = y + dx * sa + dy * ca; return { x: X, y: Y, px: X, py: Y - v, r: R }; }), d = [];
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) d.push([p[i], p[j], Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y)]);
    const b = { ...s, x, y, p, d, a: rond ? s.a * 0.5 : s.a, a0: FORME[s.k] ? Math.atan2(sh[1][1] - sh[0][1], sh[1][0] - sh[0][0]) : 0, vis: 0, vu: -9, lum: 0, no: 0, sq: 0, vy: v, pop: 0 };
    g.tas.push(b); g.couche[b.l].push(b); return b;
  }
  const reveil = l => { g.calme[l] = 0; };
  function pas(l) {
    const B = g.couche[l], sol = SOL - l * 11, xa = X0 + l * 4, xb = X1 - l * 4; let m = 0;
    for (const b of B) for (const p of b.p) { const vx = clamp((p.x - p.px) * 0.99, -9, 9), vy = clamp((p.y - p.py) * 0.995 + GRAV, -9, 10); p.px = p.x; p.py = p.y; p.x += vx; p.y += vy; }
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < B.length; i++) { const A = B[i]; for (let j = i + 1; j < B.length; j++) { const C = B[j]; if (Math.abs(A.x - C.x) > 120 || Math.abs(A.y - C.y) > 120) continue;
        for (const p of A.p) for (const q of C.p) {
          const dx = q.x - p.x, dy = q.y - p.y, R = p.r + q.r, D = dx * dx + dy * dy; if (D >= R * R || D < 1e-6) continue;
          const d = Math.sqrt(D), k = (R - d) / d * 0.46; p.x -= dx * k; p.y -= dy * k; q.x += dx * k; q.y += dy * k;
          if (it === 3) { const tx = -dy / d, ty = dx / d, s = ((p.x - p.px - q.x + q.px) * tx + (p.y - p.py - q.y + q.py) * ty) * 0.16; p.px += tx * s; p.py += ty * s; q.px -= tx * s; q.py -= ty * s; }
        } } }
      for (const b of B) {
        for (const [p, q, L] of b.d) { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, k = (d - L) / d * 0.5; p.x += dx * k; p.y += dy * k; q.x -= dx * k; q.y -= dy * k; }
        for (const p of b.p) { if (p.x < xa + p.r) p.x = xa + p.r; else if (p.x > xb - p.r) p.x = xb - p.r; if (p.y > sol - p.r) { p.y = sol - p.r; if (it === 3) p.px += (p.x - p.px) * 0.3; } }
      }
    }
    for (const b of B) {
      let x = 0, y = 0; for (const p of b.p) { x += p.x; y += p.y; } x /= b.p.length; y /= b.p.length;
      const vx = x - b.x, vy = y - b.y; m = Math.max(m, Math.abs(vx), Math.abs(vy));
      if (b.vy > 3.2 && vy < b.vy * 0.45) { b.sq = Math.min(1, b.vy / 9); b.choc = true; }     // il vient de cogner
      b.vy = vy; b.x = x; b.y = y;
      b.a = b.p.length === 1 ? clamp(b.a + vx / b.p[0].r * 0.8, -1.1, 1.1) * 0.9994 : Math.atan2(b.p[1].y - b.p[0].y, b.p[1].x - b.p[0].x) - b.a0;
    }
    g.calme[l] += m < 0.09 ? 1 / 120 : m < 0.5 ? 1 / 960 : 0;                                      // endormie quand plus rien ne bouge
    if (g.calme[l] > 0.3) for (const b of B) for (const p of b.p) { p.px = p.x; p.py = p.y; }
  }
  const PTS = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos(i * TAU / 6) * 0.72, Math.sin(i * TAU / 6) * 0.72])];
  function voir() {                        // part visible de chaque jouet : seules les couches de devant cachent
    for (const b of g.tas) {
      let n = 0, tot = 0; const D = g.tas.filter(o => o.l < b.l && Math.abs(o.x - b.x) < 120 && Math.abs(o.y - b.y) < 120);
      for (const p of b.p) for (const [u, v] of PTS) { const x = p.x + u * p.r, y = p.y + v * p.r; tot++; if (!D.some(o => o.p.some(q => (q.x - x) ** 2 + (q.y - y) ** 2 < q.r * q.r * 0.9))) n++; }
      const avant = libre(b); b.vis = b.y > SB - 8 ? n / tot : 0; if (b.vis >= SEUIL) b.vu = g.clock; if (!avant && libre(b) && g.clock > 0.1) b.pop = 1;
    }
  }
  const libre = b => b.vis >= SEUIL;

  /* ---------- Règles ---------- */
  function ouvre(i) {
    g.lv = i; g.ph = 'jeu'; g.pt = 0; g.trios = 0; g.suite = 0; g.froid = 0; g.givre = null; g.calme = Array(COUCHES).fill(0); g.tas = []; g.couche = Array.from({ length: COUCHES }, () => []); g.sel = null;
    const l = plans[i].slice().sort((a, b) => a.z - b.z); g.total = l.length; for (const s of l) corps(s, s.x, SB - 34 - s.h, 7);
    if (!i) { for (let k = 0; k < 420 && g.calme.some((c, l) => c <= 0.3 && g.couche[l].length); k++) for (let l = 0; l < COUCHES; l++) pas(l); for (const b of g.tas) { b.sq = 0; b.choc = false; } voir(); for (const b of g.tas) b.lum = +libre(b); commande(); }
    else g.cmdT = 1.3;
  }
  // Pépin réclame une sorte qu'on a le temps de servir : on compte les gestes (bloqueurs, glace, jouets manquants), et on préfère celles qui font creuser.
  const cache = (a, b) => a.l < b.l && a.p.some(p => b.p.some(q => Math.hypot(p.x - q.x, p.y - q.y) < (p.r + q.r) * 0.72));
  function devant(b, S = new Set()) { for (const o of g.tas) if (!S.has(o) && cache(o, b)) { S.add(o); devant(o, S); } return S; }
  function gestes(k) {
    const m = 3 - nb(k), l = g.tas.filter(b => b.k === k).map(b => ({ b, S: libre(b) ? new Set() : devant(b) })).sort((a, b) => a.S.size - b.S.size).slice(0, m); if (l.length < m) return null;
    const S = new Set(l.flatMap(o => [...o.S])); for (const o of l) S.delete(o.b); return { bloc: S.size, tot: S.size + m + l.reduce((a, o) => a + o.b.gel, 0) };
  }
  function commande() {
    const T = tasDe(g.lv, env.n).cmd, l = Array.from({ length: SORTES }, (_, k) => ({ k, ...gestes(k) })).filter(o => o.tot && o.bloc <= CREUSE && o.tot * 0.9 < T * 0.8).sort((a, b) => b.tot - a.tot || a.k - b.k), m = l.length > 1 ? l.filter(o => o.k !== g.last) : l; if (!m.length) return;
    const k = m[Math.floor(tirs[g.cmdN++ % 60] * Math.min(g.lv ? 4 : 9, m.length))].k; g.cmd = { k, t: 0, T, pop: 0 }; g.last = k;
  }
  function retire(b) { g.tas.splice(g.tas.indexOf(b), 1); const L = g.couche[b.l]; L.splice(L.indexOf(b), 1); reveil(b.l); if (g.sel === b) g.sel = null; }
  function range(b, retard = 0) {
    retire(b); const it = { k: b.k, x0: b.x, y0: b.y, x: b.x, y: b.y, a0: b.a, a: b.a, s: 1, t: -retard, sq: 0 };
    let i = g.tray.length; for (let j = 0; j < g.tray.length; j++) if (!g.tray[j].out && g.tray[j].k === b.k) i = j + 1;
    g.tray.splice(i, 0, it); g.pris++; add(10); const [f, to] = VOIX[b.k]; snd.tone(f, 0.11, { type: 'triangle', v: 0.13, to, at: retard }); snd.pop(live().length * 2); fx.burst(b.x, b.y, COL[b.k], 6, { sp: 130, r: 3.4, life: 0.35 });
  }
  function juge(k) {                       // après chaque geste : triplette, plateau plein, tas vidé
    if (nb(k) >= 3) {
      const it = live().filter(i => i.k === k).slice(0, 3), n = Math.min(g.suite, 3), val = vaut(k); it.forEach(i => { i.out = true; });
      const q = { it, k, val, n, ord: false }; if (g.cmd?.k === k) { q.ord = true; g.cmd = null; g.cmdT = 3; g.livre++; g.assis = g.vexe = false; }
      g.suite++; g.trios++; if (n) { g.doubles++; env.feat?.(); } g.mieux = Math.max(g.mieux, val); g.grp.push(q); add(val);
    } else g.suite = 0;
    const prets = [...new Set(live().map(i => i.k))].filter(k => nb(k) === 2 && g.tas.some(b => b.k === k && !b.gel && libre(b)));
    if (!g.conseil && !g.doubles && !g.suite && prets.length > 1) { g.conseil = true; say('Deux paires prêtes !', 'Finis-les d’affilée', 25, 1.9); }
    if (live().length >= places()) return perdu(k);
    if (!g.tas.some(b => b.k !== AIMANT)) { g.ph = 'vide'; g.pt = 0; g.cmd = null; g.cadeau = 100 * (g.lv + 1) + g.tas.length * 200; add(g.cadeau); if (g.lv === NB - 1) env.end(1.6); }
  }
  // Deux coups cassent la glace. Tant qu'il en reste, elle gagne un voisin toutes les quelques secondes.
  function fondre(b) {
    b.gel--; b.no = 0.3; fx.burst(b.x, b.y, ['#ffffff', '#bff0ff'], b.gel ? 7 : 18, { sp: 190, r: 4.5 }); snd.tone(b.gel ? 1500 : 1900, 0.12, { v: 0.06, to: 900 }); if (b.gel) return;
    g.glacons++; add(GLACON); snd.noise(0.2, { v: 0.09, f: 3800 }); snd.note(9, { at: 0.05 }); fx.ring(b.x, b.y, '#ffffff', 20, 66, 0.3, 7); fx.text(clamp(b.x, 60, 340), b.y - 20, '+' + nf(GLACON), '#bff0ff', 21, 0.8);
  }
  function geler(dt) {                     // le givre grimpe sur sa cible pendant GIVRE secondes : on peut encore prendre le jouet ou casser le bloc
    const v = g.givre;
    if (v) { if (!v.de.gel || !g.tas.includes(v.vers) || !g.tas.includes(v.de)) { g.givre = null; g.froid = 0; } else if ((v.t += dt) >= GIVRE) { v.vers.gel = 2; v.vers.no = 0.3; g.gelees++; g.givre = null; g.froid = 0; snd.tone(2100, 0.16, { v: 0.05, to: 1500 }); fx.burst(v.vers.x, v.vers.y, ['#ffffff', '#bff0ff'], 8, { sp: 120, r: 3.5 }); } return; }
    const l = g.tas.filter(b => b.gel && b.vis > 0.3); if (!l.length) { g.froid = 0; return; } if ((g.froid += dt) < FROID || g.tas.filter(b => b.gel).length > 6) return;
    let m = 1e9; for (const de of l) for (const b of g.tas) { const d = Math.hypot(b.x - de.x, b.y - de.y) + b.l * 0.1; if (!b.gel && b.k < SORTES && libre(b) && d < m && colle(de, b)) { m = d; g.givre = { de, vers: b, t: 0 }; } }
    if (g.givre) snd.noise(0.5, { v: 0.05, f: 2600, to: 4800 });
  }
  const colle = (a, b) => a.p.some(p => b.p.some(q => Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r + CONTACT));
  function cible() { const rang = k => nb(k) * 10 + (g.cmd?.k === k ? 5 : 0), l = [...live().map(i => i.k), ...g.tas.filter(o => o.k < SORTES).map(o => o.k)]; return l.length ? l.reduce((a, q) => rang(q) > rang(a) ? q : a) : undefined; }   // ce que l'aimant irait chercher
  function touche(b, x = -99, y = -99) {
    g.look = clamp((b.x - 200) / 120, -1, 1);
    if (!(libre(b) || g.clock - b.vu < 0.12)) { b.no = 0.35; snd.tone(190, 0.08, { type: 'triangle', v: 0.1, to: 150 }); env.vib(8); return; }
    env.vib(10); if (b.gel !== 2) g.garde = { x, y, t: g.clock + 0.2 }; if (b.gel) return fondre(b);
    if (b.k === CAISSE) {                  // la caisse éclate : trois jouets pareils, tout devant
      retire(b); snd.thud(0.32); snd.noise(0.25, { v: 0.12, f: 900, to: 200 }); fx.burst(b.x, b.y, ['#d98a3d', '#f0b36a', '#8c4f1f'], 18, { sp: 280, r: 6, up: 90 }); fx.ring(b.x, b.y, '#ffe45c', 20, 80, 0.35, 8); fx.shake(5);
      for (let i = -1; i < 2; i++) { const o = corps({ k: b.dans, l: 0, z: b.z, a: i * 0.4, gel: 0 }, b.x + i * 34, b.y - (i ? 0 : 30), 0); for (const p of o.p) { p.px = p.x - i * 2.4; p.py = p.y + 5.5; } o.lum = 1; }
      for (const o of g.tas) if (Math.hypot(o.x - b.x, o.y - b.y) < 110) for (const p of o.p) p.py += 1.6; for (let l = 0; l < COUCHES; l++) reveil(l); voir(); return;
    }
    if (b.k === AIMANT) {                  // l'aimant va chercher ce qui manque, même au fond du tas
      const k = cible(); if (k === undefined) return; retire(b); g.choix = { x: b.x, y: b.y, t: 0 };
      snd.tone(180, 0.35, { type: 'sawtooth', v: 0.06, to: 900 }); fx.ring(b.x, b.y, '#ff3d5c', 20, 150, 0.45, 10);
      g.tas.filter(o => o.k === k).sort((a, c) => a.l - c.l || a.z - c.z).slice(0, 3 - nb(k)).forEach((o, i) => range(o, 0.08 + i * 0.07)); juge(k); voir(); return;
    }
    range(b); juge(b.k); voir();
  }
  const pepX = () => lerp(44, slot(6)[0], g.pos);
  function perdu(dernier) {
    g.ph = 'fin'; g.pt = 0; g.bout = 1; env.end(1.6); fx.shake(4);
    const paires = [...new Set(live().map(i => i.k))].filter(k => nb(k) === 2 && k !== dernier); g.manque = g.tas.filter(b => libre(b) && !b.gel && paires.includes(b.k)).slice(0, 1);
    g.pep = { x: pepX(), y: PY - 55, vx: (237 - pepX()) / 0.98, vy: -430, a: 0 };
  }
  function temps() {
    g.ph = 'fin'; g.pt = 0; g.bout = 2; env.end(1.5); const n = g.tas.filter(b => b.k < SORTES).length + live().length;
    say('Temps écoulé !', g.doubles < 4 && n > 5 ? 'Finis deux paires d’affilée' : n < 16 ? `Plus que ${n} jouets` : `Meilleur coup : +${nf(g.mieux)}`, 30, 1.6); g.lv > 1 ? snd.win() : snd.bad();
  }

  /* ---------- Boucle ---------- */
  function update(dt) {
    g.clock += dt; g.pt += dt; g.joie = Math.max(0, g.joie - dt); if (g.choix && (g.choix.t += dt) > 0.4) g.choix = null;
    if (g.msg && (g.msg.t += dt) > g.msg.life) g.msg = null;
    let actif = false; for (let l = 0; l < COUCHES; l++) if (g.calme[l] <= 0.3 && g.couche[l].length) { pas(l); actif = true; }
    if (++g.tick % 5 === 0 && (actif || g.tick % 60 === 0)) voir();
    for (const b of g.tas) { b.lum = clamp(b.lum + (libre(b) ? dt : -dt) * 7, 0, 1); b.no = Math.max(0, b.no - dt); b.sq *= Math.exp(-dt * 12); b.pop = Math.max(0, b.pop - dt * 4); if (b.choc) { b.choc = false; if (g.clock > 0.2) { snd.thud(0.09 + b.sq * 0.12); if (g.lv && Math.abs(b.x - 200) < 70 && b.y > SOL - 230) g.hop = Math.max(g.hop, 0.6); } } }
    g.hop = Math.max(0, g.hop - dt * 3); g.cache += ((g.ph === 'vide' ? 0 : clamp(g.tas.length / 14, 0, 1) * 0.72) - g.cache) * Math.min(1, dt * 3);   // plus le tas baisse, plus on voit Octave
    g.tray.forEach((i, n) => {
      const [x, y] = slot(n); i.t += dt; const u = clamp(i.t / 0.24, 0, 1), e = ease(u);
      if (u < 1) { i.x = lerp(i.x0, x, e); i.y = lerp(i.y0, y, e) - Math.sin(u * Math.PI) * 26; i.s = lerp(1.12 * ECH, 0.64, u * u); i.a = lerp(i.a0, i.k === 1 ? -0.7 : i.k === 3 ? -0.5 : 0, u); }
      else { if (!i.la) { i.la = true; i.sq = 1; i.s = 0.64; if (!i.out) snd.tap(); } i.x += (x - i.x) * Math.min(1, dt * 20); i.y = y; }
      i.sq *= Math.exp(-dt * 11);
    });
    for (const q of g.grp) if (q.it.every(i => i.la)) {      // les trois sont posés : ils se rejoignent et éclatent
      q.t = (q.t || 0) + dt; if (q.t < 0.1) continue; q.fin = true;
      const x = q.it.reduce((a, i) => a + i.x, 0) / 3; g.tray = g.tray.filter(i => !q.it.includes(i));
      fx.burst(x, PY, [COL[q.k], light(COL[q.k], 0.5), '#ffffff'], 16 + q.n * 10, { sp: 230 + q.n * 60, r: 5, up: 60 }); fx.ring(x, PY, '#ffffff', 16, 56, 0.35, 8); if (g.gain) g.gain.t = 9; fx.text(clamp(x, 70, 330), PY + 100, '+' + nf(q.val), ['#ffffff', '#ffe45c', '#ffb04d', '#ff9ad5'][q.n], 22 + q.n * 7, 1); g.gain = fx.p.at(-1);   // un seul gain à la fois
      for (let j = 0; j < 3 + q.n; j++) snd.note(q.n * 3 + j * 2 + 2, { at: j * 0.05 }); g.hop = 1;
      if (q.n) { if (g.ph !== 'fin') say(MOT[q.n], '', 30 + q.n * 6); fx.shake(3 + q.n * 3); fx.freeze(0.04 + q.n * 0.02); env.vib(20 + q.n * 15); if (q.n > 1) { snd.win(); if (g.ph === 'jeu') { for (const o of g.tas) for (const p of o.p) p.py += 2.2 + q.n * 0.3; for (let l = 0; l < COUCHES; l++) reveil(l); } } }   // un Triplé fait sauter tout le tas
      if (q.ord) { g.joie = 1.2; fx.text(92, PY - 44, '×3', '#ffe45c', 30, 1.1); fx.burst(44, PY - 60, ['#ffe45c', '#ffffff', COL[q.k]], 14, { sp: 190, up: 90 }); snd.good(); }
    }
    g.grp = g.grp.filter(q => !q.fin);
    const n = live().length, juste = n >= places() - 1, sauve = juste && (g.tas.some(b => b.k === AIMANT && libre(b)) || g.tas.some(b => b.k < SORTES && libre(b) && !b.gel && nb(b.k) === 2)); g.danger = clamp(g.danger + (g.ph === 'jeu' && juste && !sauve ? dt : -dt) * 5, 0, 1); if (juste && !g.peur && g.ph === 'jeu') { snd.tone(130, 0.22, { type: 'triangle', v: 0.16, to: 98 }); snd.tone(130, 0.22, { type: 'triangle', v: 0.13, to: 98, at: 0.2 }); } g.peur = juste;
    if (g.vexe && !g.assis && n <= 4 && g.ph === 'jeu') { g.assis = true; g.vexe = false; snd.tone(420, 0.3, { type: 'triangle', v: 0.11, to: 210 }); if (!g.boudes++) say('Pépin boude !', 'Sers-le pour ravoir ta case', 30, 1.7); }
    const av0 = g.pos; g.pos = clamp(g.pos + (g.assis ? dt : -dt) / 0.42, 0, 1); if (g.assis && g.pos === 1 && av0 < 1) { snd.thud(0.3); fx.shake(3); }
    if (g.ph === 'jeu') {
      const av = Math.ceil(g.left); g.left -= dt; const s = Math.ceil(g.left); env.side(`${Math.max(0, s)} s`, g.left < 10); if (s < av && s < 6 && s > 0) snd.tone(660, 0.07, { v: 0.07 });
      if (g.cmd) { g.cmd.t += dt; g.cmd.pop = Math.min(1, g.cmd.pop + dt * 4); if (g.cmd.t >= g.cmd.T) { g.cmd = null; g.cmdT = 2.5; g.vexe = !g.assis; snd.tone(330, 0.2, { v: 0.06, to: 220 }); } }
      else if ((g.cmdT -= dt) <= 0) { commande(); if (g.cmd) snd.tone(700, 0.08, { v: 0.07, to: 940 }); else g.cmdT = 1; }
      geler(dt); if (g.left <= 0) temps();
    } else if (g.ph === 'vide') {
      if (g.pt > 0.4 && !g.fete) { g.fete = true; g.joie = 1.4; const fin = g.lv > 1; say(['Tas vidé !', 'Tas vidé !', 'Octave est libre !', 'Encore libre !'][Math.min(3, g.lv)], '+' + nf(g.cadeau), fin ? 28 : 34, 1.1); snd.win(); fx.burst(200, SOL - 150, ['#ffe45c', '#ff7fc0', '#ffffff', '#5fe3cf'], fin ? 60 : 30, { sp: 340, r: 6, up: 160, life: 0.9 }); }
      if (g.lv < NB - 1 && g.pt > (g.lv < 4 ? 1.55 : 1)) { g.fete = false; ouvre(g.lv + 1); snd.noise(0.5, { v: 0.07, f: 500, to: 1400 }); }
    } else if (g.bout === 1) {
      if (g.pt > 0.3 && !g.bascule) {      // l'étagère cède : Pépin décolle, les jouets retombent
        g.bascule = true; snd.bad(); snd.thud(0.4); fx.shake(9); env.vib(60); say('Plateau plein !', g.manque.length ? 'Celui-là te sauvait' : g.assis ? 'Pépin prenait ta place' : 'Trop de jouets différents', 30, 1.6);
        g.debris = g.tray.map((i, n) => ({ k: i.k, x: i.x, y: i.y, a: i.a, vx: (n - 3) * 26, vy: -230 - n * 32, va: (n - 3) * 2.4 })); g.tray = [];
      }
      if (g.bascule) { for (const d of g.debris) { d.vy += 1100 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt; if (d.y > SOL - 30 && d.vy > 0) { d.vy *= -0.45; d.va *= 0.6; } } const p = g.pep, y = SOL - 196; if (!p.pose) { p.vy += 1900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += 11.6 * dt; if (p.y > y && p.vy > 0) { p.pose = true; g.hop = 1; p.y = y; p.a = Math.PI * 0.94; snd.thud(0.4); fx.shake(6); fx.burst(p.x, y, ['#ffffff', '#ffe45c'], 14, { sp: 200, up: 80 }); } } }
    }
  }

  /* ---------- Décor ---------- */
  const ville = [[-60, 62, 92], [0, 46, 150], [44, 60, 84], [102, 40, 196], [140, 66, 118], [205, 44, 170], [248, 70, 96], [316, 42, 210], [356, 58, 132], [412, 60, 90]];
  function decor(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0; c.fillStyle = pal.bg; c.fillRect(x0, y0, w, y1 - y0);
    dot(c, 318, SB + 105, 74, mix(pal.bg, '#ffffff', 0.22)); c.save(); c.beginPath(); c.arc(318, SB + 105, 74, 0, TAU); c.clip(); dot(c, 303, SB + 90, 70, mix(pal.bg, '#ffffff', 0.36)); for (const [x, y, q] of [[290, 78, 12], [330, 118, 17], [345, 66, 8]]) dot(c, x, SB + y, q, mix(pal.bg, '#ffffff', 0.24)); c.restore();
    c.fillStyle = '#d8f1ff'; for (let i = 0; i < 16; i++) { const x = (i * 97 + 31) % 400, y = y0 + 12 + (i * 53) % 300, s = 1.6 + (i % 3) * 0.7 + Math.sin(t * 2 + i) * 0.5; c.beginPath(); c.moveTo(x, y - s * 2); c.lineTo(x + s * 0.6, y - s * 0.6); c.lineTo(x + s * 2, y); c.lineTo(x + s * 0.6, y + s * 0.6); c.lineTo(x, y + s * 2); c.lineTo(x - s * 0.6, y + s * 0.6); c.lineTo(x - s * 2, y); c.lineTo(x - s * 0.6, y - s * 0.6); c.fill(); }
    for (let i = 0; i < 4; i++) { const v = 5 + i * 3, x = x0 - 70 + ((i * 137 + t * v) % (w + 140)), y = [y0 + 60, SB + 60, SB + 128, PY - 104][i], s = [0.9, 1, 0.75, 0.6][i]; c.fillStyle = mix(pal.bg, '#ffffff', 0.55); rr(c, x - 42 * s, y, 84 * s, 20 * s, 10 * s, c.fillStyle); dot(c, x - 12 * s, y, 17 * s, c.fillStyle); dot(c, x + 14 * s, y + 3 * s, 12 * s, c.fillStyle); }
    // Ville de cubes : deux rangs, le petit train passe entre les deux.
    const f1 = mix(pal.bg, '#0d3f86', 0.34), f2 = mix(pal.bg, '#0d3f86', 0.62), base = SOL - 96;
    for (const [x, W1, h] of ville) { c.fillStyle = f1; c.beginPath(); c.roundRect(x + 14, base - h - 74, W1, h + 200, 5); c.fill(); c.beginPath(); c.moveTo(x + 10, base - h - 70); c.lineTo(x + 14 + W1 / 2, base - h - 74 - W1 * 0.55); c.lineTo(x + 18 + W1, base - h - 70); c.fill(); }
    const tx = x0 - 160 + (t * 46) % (w + 420); for (let k = 0; k < 4; k++) { const x = tx - k * 34; rr(c, x, base - 92 - (k ? 0 : 6), 29, k ? 16 : 22, 4, k ? ['#ffb27a', '#ffe45c', '#ff7fc0'][k - 1] : '#ff5d73'); dot(c, x + 7, base - 74, 4, f2); dot(c, x + 22, base - 74, 4, f2); } rr(c, tx + 18, base - 110, 7, 14, 2, '#ff5d73'); for (let k = 0; k < 3; k++) dot(c, tx + 20 - k * 10 - (t * 20) % 10, base - 118 - k * 8, 4 + k * 2, mix(pal.bg, '#ffffff', 0.6));
    c.fillStyle = f2; c.fillRect(x0, base - 70, w, 5); for (const [x, W1, h] of ville) { c.beginPath(); c.roundRect(x - 20, base - h * 0.62 - 6, W1 + 6, h + 200, 4); c.fill(); for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x - 14 + (k + 0.5) * (W1 - 6) / 3, base - h * 0.62 - 6, 5, Math.PI, TAU); c.fill(); } }
    c.fillStyle = mix(pal.bg, '#0d3f86', 0.42); for (const [x, W1, h] of ville) for (let k = 0; k < 2; k++) c.fillRect(x - 10 + k * 22, base - h * 0.62 + 12, 9, 12);
    c.fillStyle = NUIT; c.fillRect(x0, SOL - 62, w, 120); c.fillStyle = 'rgba(13,50,120,.3)'; c.fillRect(X0, SB, X1 - X0, SOL - SB);   // le fond du coffre
  }
  function jouet(c, b, sp, x, y, s, a, sx = 1, sy = 1) { c.save(); c.translate(x, y); c.scale(s * sx, s * sy); c.rotate(a); c.drawImage(sp, -44, -44, 88, 88); c.restore(); }
  // Un bloc de glace se peint en deux fois, derrière puis devant le jouet : on reconnaît toujours ce qui est pris dedans.
  function glace(c, b, dos) {
    const s = 38; c.save(); c.translate(b.x, b.y); c.scale(ECH, ECH); c.rotate(b.a * 0.4);
    c.globalAlpha = dos ? 0.5 : 0.24; rr(c, -s, -s, s * 2, s * 2, 13, b.lum > 0.5 ? '#bdeeff' : '#5b9cc9'); c.globalAlpha = 1; if (dos) return c.restore(); c.strokeStyle = b.lum > 0.5 ? '#ffffff' : '#8fc4e6'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.roundRect(-s, -s, s * 2, s * 2, 13); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(-26, -10); c.lineTo(-10, -26); c.moveTo(-26, 4); c.lineTo(-20, -2); c.stroke();
    if (b.gel < 2) { c.strokeStyle = '#2d7fb5'; c.lineWidth = 2.8; c.beginPath(); c.moveTo(36, -18); c.lineTo(18, -10); c.lineTo(12, 6); c.lineTo(22, 20); c.moveTo(12, 6); c.lineTo(-8, 12); c.lineTo(-20, 34); c.moveTo(18, -10); c.lineTo(4, -34); c.stroke(); }
    c.restore();
  }
  function tas(c, t) {
    c.save(); c.beginPath(); c.rect(X0 - 14, SB - 6, X1 - X0 + 28, 900); c.clip();
    for (let l = COUCHES - 1; l >= 0; l--) {
      for (const b of g.couche[l]) jouet(c, b, SP[b.k].om, b.x + 3, b.y + 5, 1.03 * ECH, b.a);
      for (const b of g.couche[l]) {
        const w = b.no ? Math.sin(b.no * 55) * 9 * b.no : 0, s = ECH * (1 + Math.sin(b.pop * Math.PI) * 0.12), sx = 1 + b.sq * 0.16, sy = 1 - b.sq * 0.18;
        if (b.gel) glace(c, b, true);
        if (b.lum < 1) jouet(c, b, SP[b.k].off, b.x + w, b.y, s, b.a, sx, sy); if (b.lum > 0) { c.globalAlpha = b.lum; jouet(c, b, SP[b.k].on, b.x + w, b.y, s, b.a, sx, sy); c.globalAlpha = 1; }
        if (b.gel) glace(c, b);
        if (b.k === AIMANT && b.lum > 0.5) { c.strokeStyle = '#ffe45c'; c.lineWidth = 3; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t, q = 42 + Math.sin(t * 5) * 2; c.beginPath(); c.moveTo(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q); c.lineTo(b.x + Math.cos(a) * (q + 6), b.y + Math.sin(a) * (q + 6)); c.stroke(); } }
        if (g.sel === b) { c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.beginPath(); c.arc(b.x, b.y, 46, 0, TAU); c.stroke(); }
      }
    }
    for (const b of g.tas) if (b.k === AIMANT && b.lum > 0.5 && g.ph === 'jeu') prix(c, t, b.x, b.y + 24, vaut(cible()));   // l'aimant finit une triplette d'un coup : même prix que les paires
    if (g.givre) {                         // des cristaux poussent sur le prochain jouet pris par la glace
      const { vers: b, t: u } = g.givre, k = Math.min(1, u / GIVRE); c.save(); c.translate(b.x, b.y); c.scale(ECH, ECH); c.beginPath(); c.roundRect(-38, -38, 76, 76, 13); c.clip(); c.globalAlpha = 0.75; c.fillStyle = '#e6faff'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, h = 8 + 20 * k + (i % 3) * 6 * k; c.beginPath(); c.moveTo(Math.cos(a - 0.26) * 56, Math.sin(a - 0.26) * 56); c.lineTo(Math.cos(a) * (56 - h), Math.sin(a) * (56 - h)); c.lineTo(Math.cos(a + 0.26) * 56, Math.sin(a + 0.26) * 56); c.fill(); }
      c.restore(); c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.roundRect(b.x - 43, b.y - 43, 86, 86, 15); c.setLineDash([340 * k, 400]); c.stroke(); c.setLineDash([]);
    }
    c.restore();
  }
  // Ce que vaudrait la triplette maintenant : jaune quand la suite est lancée. C'est là qu'on comprend l'enchaînement.
  function prix(c, t, x, y, v) { const hot = g.suite > 0, k = hot ? 1 + Math.sin(t * 12) * 0.05 : 1; const w = v < 1000 ? 60 : 72; rr(c, x - w / 2 * k, y - 10, w * k, 19, 9.5, hot ? '#ffe45c' : CREAM); label(c, '+' + nf(v), x, y + 0.2, 13.5 * k, INK, null); }
  function etagere(c, t) {
    const n = live().length, WOOD = pal.land, tremble = g.danger * Math.sin(t * 38) * 1.3; c.save();
    if (g.bascule) { const u = Math.min(1, (g.pt - 0.3) / 0.18); c.translate(392, PY + 20); c.rotate(-back(u) * 0.2); c.translate(-392, -PY - 20); } else c.translate(0, tremble);
    c.fillStyle = 'rgba(20,10,46,.22)'; c.fillRect(X0, SB - 2, X1 - X0, 9);
    rr(c, 2, PY - 31, 396, 78, 12, dark(WOOD, 0.38)); rr(c, 2, PY - 31, 396, 62, 12, mix(WOOD, RED, g.danger * 0.75)); rr(c, 8, PY - 28, 384, 5, 2.5, light(WOOD, 0.45));
    for (let i = 0; i < PLACES; i++) { const [x, y] = slot(i); rr(c, x - 23.5, y - 23, 47, 47, 10, mix(dark(WOOD, 0.5), '#7a1030', g.danger * 0.5)); rr(c, x - 23.5, y - 19, 47, 43, 10, mix(dark(WOOD, 0.34), '#a01838', g.danger * 0.5)); }
    if (g.peur && g.ph === 'jeu') { const [x, y] = slot(n), q = 23.5 * (1 + Math.sin(t * 2 * TAU) * 0.07); c.strokeStyle = CREAM; c.lineWidth = 4; c.beginPath(); c.roundRect(x - q, y - q + 0.5, q * 2, q * 2, 10); c.stroke(); }   // dernière case libre
    const vu = new Set(); g.tray.forEach((i, j) => { if (i.out || vu.has(i.k) || nb(i.k) !== 2 || g.ph !== 'jeu') return; vu.add(i.k); prix(c, t, slot(j + 0.5)[0], PY + 37, vaut(i.k)); });
    c.restore();
    for (const i of g.tray) if (i.la) { const j = nb(i.k) === 2 && !i.out ? Math.abs(Math.sin(t * 5)) * 2.5 : 0, q = i.out ? 1.14 : 1; jouet(c, i, SP[i.k].om, i.x + 2, i.y + 3 + tremble, i.s, i.a); jouet(c, i, SP[i.k].on, i.x, i.y - j + tremble, i.s * q, i.a, 1 + i.sq * 0.2, 1 - i.sq * 0.22); }
  }
  function client(c, t) {
    if (g.cmd && g.ph === 'jeu') {
      const q = g.cmd, u = 1 - q.t / q.T, s = back(Math.max(0.01, Math.max(q.pop, +!g.clock))), n = Math.min(3, nb(q.k)), Y = PY - 98; c.save(); c.translate(84, Y + 44); c.scale(s, s); c.translate(-84, -Y - 44);
      c.fillStyle = dark(CREAM, 0.3); c.beginPath(); c.roundRect(90, Y + 4, 296, 58, 18); c.fill(); c.fillStyle = '#fff8ec'; c.beginPath(); if (g.assis) { c.moveTo(338, Y + 52); c.lineTo(352, Y + 72); c.lineTo(362, Y + 52); } else { c.moveTo(94, Y + 30); c.lineTo(76, Y + 45); c.lineTo(98, Y + 48); } c.fill(); c.beginPath(); c.roundRect(90, Y, 296, 58, 18); c.fill();
      for (let i = 0; i < 3; i++) { rr(c, 101 + i * 47, Y + 4, 42, 40, 9, dark(pal.land, 0.34)); jouet(c, null, SP[q.k].on, 122 + i * 47, Y + 24, 0.56, q.k === 1 ? -0.7 : 0); }
      for (let i = 0; i < n; i++) { dot(c, 137 + i * 47, Y + 36, 7.5, '#16904a'); c.strokeStyle = '#ffffff'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(132.5 + i * 47, Y + 36); c.lineTo(135 + i * 47, Y + 38.6); c.lineTo(139.5 + i * 47, Y + 33); c.stroke(); }
      rr(c, 290, Y + 7, 66, 34, 11, '#ffe45c'); label(c, '×3', 323, Y + 24.6, 25, INK, null); rr(c, 104, Y + 47, 268, 6, 3, '#e3cdb0'); rr(c, 104, Y + 47, Math.max(6, 268 * u), 6, 3, u < 0.28 ? RED : '#16904a'); c.restore();
    }
  }
  function pep(c, t) {                     // Pépin sur l'étagère, ou assis dans la dernière case quand il boude
    if (g.bascule) return; const u = g.pos, mood = g.joie > 0 ? 'joie' : g.peur ? 'peur' : 'ok', j = g.joie > 0 && !u ? Math.abs(Math.sin(g.joie * 11)) * 13 : 0;
    c.save(); c.translate(pepX(), lerp(PY - 55, PY - 3, u) - Math.sin(u * Math.PI) * 60 - j); c.rotate(u > 0 && u < 1 ? (g.assis ? u : u - 1) * TAU : u ? Math.sin(t * 2.2) * 0.07 : 0); c.scale(1.12, 1.12 - (j < 2 && g.joie > 0 ? 0.08 : 0));
    pepin(c, { mood, t, flap: u ? (u < 1 ? 1 : 0) : g.joie > 0 ? 1 : g.cmd ? 0.35 + Math.sin(t * 5) * 0.25 : 0 });
    if (u === 1 && !g.peur) { c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-7, -15); c.lineTo(0, -12.5); c.moveTo(10, -15); c.lineTo(3, -12.5); c.stroke(); } c.restore();
  }
  function cercle(c, x, y, r, t) { for (const [col, w] of [[INK, 12], ['#ffe45c', 7]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r + Math.sin(t * 14) * 4, 0, TAU); c.stroke(); } }   // la faute
  function draw(c, t) {
    if (!SP) sprites(); decor(c, t);
    const haut = g.fete ? Math.abs(Math.sin(g.pt * 7)) * 24 : 0, guet = g.ph === 'vide' && g.pt > (g.lv < 4 ? 1.15 : 0.8) && g.lv < NB - 1;
    c.save(); c.translate(200, SOL - 92 - haut + g.hop * 3); c.scale(1.75 + g.hop * 0.04, 1.75 - g.hop * 0.06); octave(c, { t, look: g.look, col: mix('#ff5d73', NUIT, Math.round(g.cache * 40) / 40), mood: g.fete && !guet ? 'content' : guet || g.hop > 0.3 ? 'effort' : 'grogne', arms: g.fete && !guet ? i => [(i < 3 ? -1 : 1) * (52 + i % 3 * 7), -34 + i % 3 * 30 + Math.sin(t * 16 + i) * 6] : null }); c.restore();
    tas(c, t);
    // Coffre : deux montants et un rebord qui passe devant.
    for (const x of [X0 - 16, X1]) { rr(c, x, SB - 20, 16, SOL - SB + 60, 4, dark(pal.land, 0.36)); rr(c, x, SB - 20, 11, SOL - SB + 60, 4, pal.land); }
    const vx = view.x0, vw = view.x1 - vx, L = pal.land, bas = view.y1 - SOL;
    c.fillStyle = dark(L, 0.34); c.fillRect(vx, SOL - 4, vw, bas + 10); c.fillStyle = L; c.fillRect(vx, SOL - 4, vw, 46); c.fillStyle = light(L, 0.45); c.fillRect(vx, SOL - 4, vw, 5);
    const guette = clamp(Math.sin(t * 0.7) * 3 - 0.6, 0, 1) * 15;
    for (const s of [-1, 1]) { const x = 200 + s * 98 - 88, h = Math.max(46, bas - 66), by = SOL + 54 + h / 2 + (s > 0 ? guette * 0.45 : 0); rr(c, x, SOL + 54, 176, h, 10, dark(L, 0.5)); rr(c, x + 3, SOL + 54, 170, h - 6, 9, mix(L, '#c9744a', 0.35)); rr(c, x + 3, SOL + 54, 170, 4, 2, light(L, 0.25)); dot(c, x + 88, by, 9, dark(L, 0.55)); dot(c, x + 87, by - 2.5, 8, '#ffe45c'); dot(c, x + 84, by - 5, 2.4, '#fff8d8'); }
    if (guette > 1) {      // quelqu'un habite dans le tiroir de droite
      rr(c, 213, SOL + 54, 170, guette, 5, INK); c.save(); c.beginPath(); c.rect(213, SOL + 54, 170, guette); c.clip(); for (const s of [-1, 1]) { dot(c, 298 + s * 11 + Math.sin(t * 0.9) * 30, SOL + 63, 7, '#ffffff'); dot(c, 298 + s * 11 + Math.sin(t * 0.9) * 30 + g.look * 2.6, SOL + 61, 3.2, INK); } c.restore(); }
    for (let j = 0, d = Math.max(0, g.lv - 3); j < 4; j++) { const i = j + d, x = 200 + (j - 1.5) * 54, ok = i < g.lv || i === g.lv && g.ph === 'vide', on = i === g.lv; dot(c, x, SOL + 21, 15.5, dark(L, 0.5)); dot(c, x, SOL + 19.5, 13, ok ? '#ffe45c' : on ? '#ffffff' : dark(L, 0.24)); label(c, i + 1, x, SOL + 20.4, 15, ok || on ? INK : CREAM, null); }
    if (g.choix) { c.strokeStyle = '#ffffff'; c.lineWidth = 4 * (1 - g.choix.t / 0.4); for (const i of g.tray) if (!i.la) { c.beginPath(); c.moveTo(g.choix.x, g.choix.y); c.lineTo(i.x, i.y); c.stroke(); } }
    const p = g.bascule && g.pep; client(c, t); if (!g.pos) pep(c, t); etagere(c, t); if (g.pos) pep(c, t);
    if (g.bout === 1 && !g.bascule && g.assis && !g.manque.length) cercle(c, slot(6)[0], PY, 34, t);
    if (g.bout === 1 && g.bascule) for (const b of g.manque) cercle(c, b.x, b.y, 49, t);
    for (const d of g.debris) jouet(c, d, SP[d.k].on, d.x, d.y, 0.9, d.a);
    if (p) { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(1.35, 1.35); pepin(c, { mood: 'ko', t, flap: p.pose ? 0.5 + Math.sin(t * 18) * 0.5 : 1 }); c.restore(); }
    for (const i of g.tray) if (!i.la) jouet(c, i, SP[i.k].on, i.x, i.y, i.s, i.a);
    const m = g.msg; if (m) { const k = m.t < 0.18 ? back(m.t / 0.18) : 1, y = SB + 80; c.globalAlpha = clamp((m.life - m.t) * 4, 0, 1); label(c, m.s, 200, y, m.size * k); if (m.sub) label(c, m.sub, 200, y + 36, 20 * k, '#ffe45c'); c.globalAlpha = 1; }
  }

  /* ---------- Toucher ---------- */
  const ecart = (b, x, y) => Math.min(...b.p.map(p => Math.hypot(p.x - x, p.y - y) - p.r - 2));
  function vise(x, y) {                    // d'abord ce qui est dégagé sous le doigt, puis tout près, sinon le jouet caché qui proteste
    const ok = b => libre(b) || g.clock - b.vu < 0.12, sous = g.tas.filter(b => b.y > SB - 20 && ecart(b, x, y) < 0).sort((a, b) => a.l - b.l || ecart(a, x, y) - ecart(b, x, y)), direct = sous.find(ok); if (direct) return direct;
    const m = sous.length ? 6 : 16, l = g.tas.filter(b => ok(b) && ecart(b, x, y) < m).sort((a, b) => ecart(a, x, y) - ecart(b, x, y)); return l[0] || sous[0];
  }
  ouvre(0);
  const f = g.tas.filter(libre).sort((a, b) => (a.y > 530) - (b.y > 530) || (b.k === g.cmd.k) - (a.k === g.cmd.k) || a.y - b.y)[0];   // le plus haut : la consigne cache le bas du coffre
  return { g, update, draw, libre, vise, places, hint: [f.x, f.y],
    down(x, y) { if (g.ph !== 'jeu') return; if (g.sel && x === 200 && y === 360) return touche(g.sel); g.sel = null; if (g.garde && g.clock < g.garde.t && Math.hypot(x - g.garde.x, y - g.garde.y) < 24) return; const b = y > SB - 4 && vise(x, y); if (b) touche(b, x, y); },
    key(k) {                               // flèches : passer d'un jouet dégagé à l'autre. Entrée ou Espace : le prendre.
      if (k === 'Enter' && g.sel) { if (g.ph === 'jeu') touche(g.sel); return true; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (!d) return false;
      const o = g.sel || { x: 200, y: SOL - 120 }, l = g.tas.filter(b => b !== g.sel && libre(b)).map(b => { const u = (b.x - o.x) * d[0] + (b.y - o.y) * d[1], v = Math.abs((b.x - o.x) * d[1] + (b.y - o.y) * d[0]); return { b, n: u > 4 ? u + v * 2 : 1e6 - u }; }).sort((a, b) => a.n - b.n); if (l[0]?.n < 1e6 || !g.sel) g.sel = l[0]?.b || null; return true;
    } };
}
