// Balance : un cirque dans l'espace. On accroche des poids à un mobile, et loin du pivot un poids compte plus.
// Quand tout est accroché, Pépin y va : à plat il danse, un peu penché il passe de justesse, sinon il glisse.
import { TAU, clamp, lerp, ease, back, light, dark, nf, rng, label } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#451420', CREAM = '#fff0d9', RED = '#c2334d', OR = '#ffc531', VERT = '#1c9a5b';
const TIME = 74, TOP = 206, SEAT = 82, FLOOR = 618, NET = 506, LAMP = [1, 2, 3, 4, 6, 9, 13, 18];    // SEAT : hauteur du trapèze de Pépin au-dessus du pivot
const PAY = [0, 0.3, 0.6, 1], NEAR = 0.25, PART = 0.1;                             // parts des points selon les étoiles restantes (le multiplicateur gagne 1 par mobile sans faute et perd 1 par étoile perdue) ; passage de justesse ; petit fléau droit
const TOPX = 3, FALL = 3, CLIMB = 1.8;                                                       // une chute de Pépin : secondes au chrono, et temps pour regrimper
// Où tombe un écart sur le cadran : un voyant par unité jusqu'à 4, puis 6, 9, 13 et 18. Précis près de l'équilibre, jamais muet quand c'est loin.
const place = v => { const a = Math.abs(v), k = LAMP.findIndex(l => l >= a), i = k < 0 ? LAMP.length + Math.min(0.5, (a - 18) / 14) : k ? k + (a - LAMP[k - 1]) / (LAMP[k] - LAMP[k - 1]) : a; return Math.sign(v) * i; };
const lamps = v => LAMP.filter(l => l <= Math.abs(v)).length + (Math.abs(v) > 18);
const S = 24, BOX = 29, HIGH = 78;                                                 // fil court, demi-largeur et hauteur d'un objet accroché
const KIND = ['', 'plume', 'chat', 'cactus', 'pingouin', 'vache', 'piano', 'octave', 'enclume'];   // le rang est le poids : il s'apprend

/* ---------- Les mobiles ----------
   Un fléau est une liste de crochets { d : distance au pivot, len : fil, sub : fléau suspendu, fix : objet cadenassé }.
   Chaque mobile est tiré au sort puis résolu en entier : on connaît toutes ses solutions et sa part de coups chanceux. */
export const PLAN = [                      // free : objets à poser ; fix : objets déjà posés et cadenassés
  { n: 1, free: 2, V: 150 },
  { n: 1, free: 3, V: 130, max: 6, luck: 0.17, say: 'Loin du centre, ça pèse plus' },
  { n: 2, free: 3, fix: 1, V: 140, max: 6, luck: 0.17, say: 'Chaque fléau doit être droit' },
  { n: 1, free: 3, V: 140, max: 6, luck: 0.17, sp: ['ballon'], say: 'Le ballon tire vers le haut' },
  { n: 3, free: 3, fix: 2, V: 150, max: 7, luck: 0.17, say: 'Le grand mobile' },
  { n: 1, free: 3, V: 150, max: 7, luck: 0.17, sp: ['glacon'], say: 'Le glaçon fond : 3, puis 2' },
  { n: 2, free: 4, V: 160, max: 7, sp: ['colis'], say: 'Colis mystère : pèse-le' },
];
const EXTRA = [{ n: 3, fix: 1 }, { n: 2, sp: ['ballon', 'colis'] }, { n: 1, sp: ['glacon', 'ballon'] }, { n: 3, fix: 1, sp: ['ballon'] }, { n: 2, free: 5, sp: ['colis'] }];   // au-delà du septième, les idées se mélangent
// Ouverture : un objet cadenassé, deux crochets voisins, deux poids voisins. Une pose est parfaite, l'autre à une unité près : le jeu montre l'échange à faire.
const OPEN = []; for (let D = 1; D < 4; D++) for (let p = 1; p < 4; p++) for (let x = 1; x < 9; x++) for (const y of [x - 1, x + 1]) { const f = (p * x + (p + 1) * y) / D; if (y && y < 9 && f > 2 && f < 9 && Number.isInteger(f) && f !== x && f !== y && D + p < 6) OPEN.push([D, p, f, x, y]); }
export const BIS = 90, SHORT = 14;         // sous 14 s au chrono, un petit mobile (rangs 90 et plus) : la fin de partie sert encore
export const spec = i => PLAN[i] || (i >= BIS ? { n: 1, free: 3, V: 60, max: 6, luck: 0.17, say: 'Un petit, vite !' } : { free: 4, V: 170, max: 8, say: i === 7 ? 'Et ça continue !' : '', ...EXTRA[(i - 7) % 5] });
const MELT = 14;                           // une seule fonte : 3 points pendant 14 s, puis 2 pour de bon

// Toutes les poses possibles : fn(pose, écart), pose[i] = rang du crochet de l'objet i, écart = pire déséquilibre d'un fléau.
export function every(m, ws, fn) {
  const n = ws.length, F = m.free, T = m.base.slice(), used = Array(F.length).fill(false), p = Array(n);
  (function go(i) {
    if (i === n) { let w = 0; for (const t of T) w = Math.max(w, Math.abs(t)); return fn(p, w); }
    for (let k = 0; k < F.length; k++) { if (used[k]) continue; used[k] = true; p[i] = k; const c = F[k].c; for (let b = 0; b < T.length; b++) T[b] += c[b] * ws[i]; go(i + 1); for (let b = 0; b < T.length; b++) T[b] -= c[b] * ws[i]; used[k] = false; }
  })(0);
}
const arms = (R, l, r, max) => { const pick = n => R.shuffle(Array.from({ length: max }, (_, i) => i + 1)).slice(0, n); return [...pick(l).map(v => -v), ...pick(r)].sort((a, b) => a - b); };
function shape(R, sp, i) {                 // un squelette de mobile, ou null
  const all = sp.free + (sp.fix || 0), hk = d => ({ d, len: S, sub: 0, fix: null }), B = [];
  if (i === 0) { const o = R.pick(OPEN), B = [[hk(-o[0]), hk(o[1]), hk(o[1] + 1)]]; B.o = o; return B; }
  if (sp.n === 1) { const l = R.int(1, all - 1), a = arms(R, l, all - l, 4); if (a.at(-1) - a[0] > 7) return null; return [a.map(hk)]; }
  const pair = () => R.pick([[-1, 2], [-2, 1], [-1, 3], [-3, 1], [-2, 3], [-3, 2]]).map(hk), rest = all - 2 * (sp.n - 1);
  if (sp.n === 2) { const n = rest + 1, l = R.int(1, n - 1), a = arms(R, l, n - l, 4).map(hk); if (a.at(-1).d - a[0].d > 6) return null; const q = R.pick(a); q.sub = 1; B.push(a, pair()); }
  else { const n = rest + 2, l = R.int(1, n - 1), a = arms(R, l, n - l, 4).map(hk), [p, q] = R.shuffle(a); if (a.at(-1).d - a[0].d > 6) return null; p.sub = 1;
    if (R() < 0.5) { q.sub = 2; B.push(a, pair(), pair()); } else { const b = pair(); q.sub = 0; R.pick(b).sub = 2; B.push(a, b, pair()); } }
  return B;
}
function hang(B, high, k0) {                   // choisit la longueur des fils pour que rien ne se touche ; null si ça ne passe pas
  const all = B.flat(), n = all.length; let best = null;
  const walk = (u, q) => { const bars = [], box = [], str = [];
    (function beam(b, x, y) { bars.push([x + Math.min(0, B[b][0].d * u) - 6, y - (b ? 40 : 6), x + B[b].at(-1).d * u + 6, y + 8, b]);
      for (const h of B[b]) { const X = x + h.d * u, Y = y + h.len; str.push([X - 3, y + 9, X + 3, Y - 2, h]); if (h.sub) beam(h.sub, X, Y + 8); else box.push([X - BOX * q, Y, X + BOX * q, Y + HIGH * q, h]); } })(0, 0, 0); return { bars, box, str }; };
  const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  for (const [u, q] of [[58, 1.25], [50, 1.25], [50, 1.12], [44, 1.12], [44, 1], [39, 1], [35, 1], [31, 1]]) {
    if (q > k0) continue;
    for (let k = 0; k < 1 << n; k++) {
      let sum = 0; all.forEach((h, i) => { const l = k >> i & 1; h.len = h.sub ? (high ? 58 + 28 * q : 58) + l * 66 * q : l ? 26 + HIGH * q : S; sum += h.len; }); if (best && sum >= best.sum) continue;
      const { bars, box, str } = walk(u, q), x0 = Math.min(...box.map(b => b[0])), x1 = Math.max(...box.map(b => b[2])); if (x1 - x0 > 386 || Math.max(...box.map(b => b[3])) > (B.length > 2 ? 296 : 312)) continue;
      if (box.some((a, i) => box.some((b, j) => j > i && hit(a, b)) || bars.some(b => hit(a, b)) || str.some(s => s[4] !== a[4] && hit(a, s)))) continue;
      if (bars.some((a, i) => bars.some((b, j) => j > i && hit(a, b)) || str.some(s => !(s[4].sub === a[4]) && !B[a[4]].includes(s[4]) && hit(a, s)))) continue;
      best = { sum, u, q, lens: all.map(h => h.len), off: -(x0 + x1) / 2 };
    }
    if (best) { all.forEach((h, i) => { h.len = best.lens[i]; }); return best; }
  }
  return null;
}
export function* craft(seed, i) {          // générateur : quelques tirages par pas de simulation, donc aucun à-coup
  const R = rng(seed + (i + 1) * 0x9e3779b1 >>> 0), sp = spec(i);
  for (let turn = 1; ; turn++) {
    if (turn % 300 === 0) yield null;
    const B = shape(R, sp, i); if (!B) continue;
    const m = { beams: B.map((h, b) => ({ h, b, x: 0, y: 0, a: 0, v: 0, T: 0, W: 0, flat: false })), free: [], base: B.map(() => 0), sp, i };
    // Bras de levier de chaque crochet sur chaque fléau
    (function walk(b, c) { for (const h of B[b]) { const k = c.slice(); k[b] = h.d; h.b = b; if (h.sub) walk(h.sub, k); else { h.c = k; m.free.push(h); } } })(0, B.map(() => 0));
    let ws, ks;
    if (i === 0) { const [, , f, a, b] = B.o; ws = R.shuffle([a, b]); ks = ws.map(w => KIND[w]); const h = m.free.shift(); h.fix = f; m.base = h.c.map(d => d * f); }
    else {
      // On construit une solution du bas vers le haut : le dernier crochet de chaque fléau fixe le poids qu'il lui faut.
      const live = R.shuffle(sp.sp || []), val = { ballon: -2, glacon: 3, colis: R.int(1, 5) }, slot = R.shuffle(m.free).slice(0, live.length), seen = new Set(), W = []; let ok = true;
      for (let b = B.length; ok && b--;) {
        let T = 0, sum = 0; const l = R.shuffle(B[b].filter(h => !h.sub)), last = l.at(-1); for (const h of B[b]) if (h.sub) { T += h.d * W[h.sub]; sum += W[h.sub]; }
        for (const h of l) { const s = slot.indexOf(h); if (s >= 0) { h.k = live[s]; h.w = val[h.k]; if (h === last && T + h.w * h.d) ok = false; } else { h.w = h === last ? -T / h.d : R.int(1, sp.max); if (!(h.w > 0 && h.w <= sp.max && Number.isInteger(h.w)) || seen.has(h.w)) { ok = false; break; } seen.add(h.w); h.k = KIND[h.w]; } T += h.w * h.d; sum += h.w; }
        W[b] = sum;
      }
      if (!ok) continue; 
      for (let n = sp.fix || 0; ok && n--;) {   // cadenas : jamais sur un objet spécial, et chaque fléau garde un crochet à remplir
        const l = m.free.filter(h => !slot.includes(h) && (B[h.b].some(q => q.sub) || m.free.some(q => q !== h && q.b === h.b))); if (!l.length) { ok = false; break; }
        const h = R.pick(l); m.free = m.free.filter(q => q !== h); h.fix = h.w; h.c.forEach((d, b) => { m.base[b] += d * h.w; });
      }
      if (!ok) continue;
      const o = R.shuffle(m.free); ks = o.map(h => h.k); ws = o.map(h => h.w);
    }
    // Assez de solutions pour y croire, trop peu pour la chance
    const ice = ks.indexOf('glacon'), stage = ice < 0 ? [0] : [3, 2]; let ok = true, tot = 0, good = 0, near = 0;
    for (const w of stage) { if (w) ws[ice] = w; let P = 0, N = 0, A = 0, X = 0; every(m, ws, (_, e) => { A++; if (!e) P++; else if (e === 1) N++; else if (e > LAMP.at(-1)) X++; }); if (!P || X / A > 0.34 || i === 1 && N !== 1 || i && (P / A > (sp.luck || 0.09) || (P + N) / A > (sp.luck || 0.1) * 2)) { ok = false; break; } tot += A; good += P; near += N; }
    if (!ok) continue; if (ice >= 0) ws[ice] = 3;
    if (ks.includes('colis') && !m.free.some(h => Math.abs(h.d) === 1)) continue;   // il faut un crochet où le peser facilement
    const fit = hang(B, ks.includes('ballon'), ks.length + (sp.fix || 0) < 5 ? 1.25 : 1.12); if (!fit) { yield null; continue; }   // ranger les fils coûte cher : une tentative par pas
    if (R() < 0.5) { for (const h of B.flat()) { h.d = -h.d; h.c = h.c?.map(v => -v); } m.base = m.base.map(v => -v); fit.off = -fit.off; }
    return void (yield Object.assign(m, { u: fit.u, k: fit.q, off: fit.off, ks, ws, locks: B.flat().filter(h => h.fix), turn, luck: good / tot, almost: near / tot }));
  }
}

const build = (gen, all) => { for (;;) { const m = gen.next().value; if (m || !all) return m; } };

/* ---------- Dessins : tout pend à un point d'accroche en (0, 0) ---------- */
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
const bar = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const poly = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const curve = (c, col, w, x, y, a, b, u, v) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(a, b, u, v); c.stroke(); };
const N8 = '#1b1035', NUIT = '#9c5f6b';
// fear : 0 (tranquille) à 1 (yeux écarquillés)
const eyes = (c, x, gap, y, r, fear, t, white = '#ffffff') => { const shut = !fear && Math.sin(t * 1.7 + gap) > 0.985; for (const s of [-1, 1]) { if (shut) { line(c, N8, 2, x + s * gap - r * 0.8, y, x + s * gap + r * 0.8, y); continue; } dot(c, x + s * gap, y, r * (1 + fear * 0.3), white); dot(c, x + s * gap + 0.4, y + 0.4, r * (0.56 - fear * 0.24), N8); } };
const TALL = { plume: 66, chat: 62, cactus: 60, pingouin: 58, vache: 56, piano: 58, octave: 58, enclume: 54, colis: 54, glacon: 52, ballon: 20 };
const DRAW = {
  plume(c) {
    c.save(); c.translate(0, 4); c.rotate(0.16); curve(c, '#ffffff', 3, 0, -4, 2, 30, -2, 64);
    c.fillStyle = '#5cc4f5'; c.beginPath(); c.moveTo(0, 2); c.bezierCurveTo(-24, 16, -24, 44, -4, 60); c.lineTo(1, 30); c.closePath(); c.fill();
    c.fillStyle = '#2f94cf'; c.beginPath(); c.moveTo(0, 2); c.bezierCurveTo(24, 14, 22, 40, -4, 60); c.lineTo(1, 30); c.closePath(); c.fill();
    for (const [x, y] of [[-15, 24], [-15, 38]]) line(c, '#2f94cf', 2.2, 0, y + 10, x, y); for (const [x, y] of [[14, 20], [13, 34]]) line(c, '#1f6f9f', 2.2, 0, y + 10, x, y);
    curve(c, '#ffffff', 2.6, 0, -4, 3, 28, -5, 63); c.restore();
  },
  chat(c, t, f) {
    const w = Math.sin(t * 3) * 6, col = '#4b3a86', d = dark(col, 0.25);
    curve(c, d, 6, 6, 52, 24, 60, 21 + w * 0.4, 40 + w); for (const s of [-1, 1]) { curve(c, d, 7, s * 6, 50, s * 9, 58, s * 7 + Math.sin(t * 5 + s) * (1 + f * 4), 63); curve(c, col, 7, s * 9, 36, s * 21, 18, s * 5, 2); dot(c, s * 5, 2, 4.4, '#ffffff'); }
    oval(c, 0, 42, 13, 17, d); oval(c, -1.5, 41, 11.5, 15.5, col); oval(c, 0, 45, 7, 10, light(col, 0.45));
    for (const s of [-1, 1]) { poly(c, col, s * 13, 24, s * 13, 5, s * 3, 13); poly(c, '#ff9ab5', s * 11, 18, s * 11, 10, s * 6, 14); }
    oval(c, 0, 24, 15.5, 12.5, d); oval(c, -0.8, 23, 14.5, 11.5, col); eyes(c, 0, 6.4, 22, 4.6, f, t, '#ffe36b'); oval(c, 0, 28, 2, 1.5, '#ff9ab5');
    if (f) oval(c, 0, 32, 2.6, 3, N8); else for (const s of [-1, 1]) curve(c, N8, 1.4, 0, 29.4, s * 2, 32.5, s * 4, 30.4);
    for (const s of [-1, 1]) line(c, '#ffffff', 1.1, s * 10, 28, s * 18, 27 + s);
  },
  cactus(c, t, f) {
    const g = '#169a63', d = dark(g, 0.28), a = '#d9572f'; line(c, INK, 2.4, 0, 0, 0, 8);
    curve(c, d, 9, -8, 34, -20, 36, -19, 22); curve(c, d, 9, 8, 29, 21, 31, 20, 15); curve(c, g, 6, -9, 33, -20, 34, -20, 22); curve(c, g, 6, 9, 28, 20, 29, 19, 15);
    bar(c, -11, 7, 22, 42, 11, d); bar(c, -11, 7, 18, 42, 9, g); for (const [x, y] of [[-6, 14], [4, 13], [-7, 36], [5, 37], [0, 40]]) line(c, CREAM, 1.6, x, y, x, y + 3.4);
    for (let i = 0; i < 5; i++) dot(c, Math.cos(i / 5 * TAU - 1.57) * 5, 6 + Math.sin(i / 5 * TAU - 1.57) * 5, 3.8, '#ff5fa0'); dot(c, 0, 6, 3, OR);
    eyes(c, 0, 5, 23, 3.8, f, t); if (!f) for (const s of [-1, 1]) line(c, N8, 2.2, s * 2, 19.5, s * 8.5, 17); curve(c, N8, 1.8, -3.4, 31, 0, f ? 34 : 28, 3.4, 31);
    poly(c, dark(a, 0.28), -16, 46, 16, 46, 12, 60, -12, 60); poly(c, a, -16, 46, 9, 46, 6, 60, -12, 60); bar(c, -19, 41, 38, 8, 3, light(a, 0.14));
  },
  pingouin(c, t, f) {
    const b = '#22336b', w = f ? Math.sin(t * 22) * 7 : Math.sin(t * 2) * 2; curve(c, RED, 5, 5, 26, 10, 10, 0, 1); curve(c, dark(RED, 0.2), 6, 6, 28, 16, 34, 15, 44);
    for (const s of [-1, 1]) { curve(c, dark(b, 0.2), 8, s * 14, 32, s * 24, 34 - w, s * 25, 44 - w * 2); oval(c, s * 8, 57, 8, 3.6, '#ff8a1f'); }
    oval(c, 0, 34, 18, 23, dark(b, 0.25)); oval(c, -1.6, 33, 16.4, 21.4, b); oval(c, 0, 41, 12, 14.5, '#ffffff'); oval(c, -6, 21, 7, 7, '#ffffff'); oval(c, 6, 21, 7, 7, '#ffffff');
    eyes(c, 0, 5.4, 20, 3.4, f, t); poly(c, '#ff8a1f', -5, 23.5, 5, 23.5, 0, f ? 32 : 29); bar(c, -15, 28, 30, 6.5, 3, RED);
  },
  vache(c, t, f) {
    const w = '#ffffff', sh = '#d9cfe6', p = '#3a2440', k = i => Math.sin(t * (f ? 16 : 3) + i * 1.9) * (f ? 4 : 1.2);
    curve(c, sh, 3, 26, 26, 34, 28, 30 + k(5), 42); dot(c, 30 + k(5), 43, 3, p);
    for (const [i, x] of [-13, -4, 13, 21].entries()) { line(c, i % 2 ? sh : w, 7, x, 38, x + k(i), 51); line(c, p, 7, x + k(i), 52, x + k(i), 53); }
    oval(c, 6, 45, 6, 4.5, '#ff9ab5'); bar(c, -21, 19, 49, 27, 12, sh); bar(c, -21, 19, 49, 23, 11, w); oval(c, 17, 26, 8, 6, p); oval(c, 1, 38, 7, 4.5, p);
    line(c, RED, 4, -2, 44, -5, 20, 0, 2, 11, 20, 11, 44);
    for (const s of [-1, 1]) { oval(c, -19 + s * 12, 19, 5.5, 3.2, s < 0 ? p : sh, s * 0.4); curve(c, OR, 3, -19 + s * 6, 12, -19 + s * 10, 10, -19 + s * 8, 5); }
    oval(c, -19, 21, 10.5, 11.5, w); oval(c, -14, 16, 4.4, 5.4, p); eyes(c, -19, 4.4, 18, 3.2, f, t); oval(c, -19, 28, 9, 6, '#ff9ab5'); for (const s of [-1, 1]) oval(c, -19 + s * 3.4, 27, 1.3, 1.8, '#a13b62'); if (f) oval(c, -19, 31.5, 3, 2.4, N8);
  },
  piano(c, t) {
    const p = '#1d7f86', d = dark(p, 0.32); line(c, INK, 2.6, -22, 16, 0, 1, 22, 16);
    for (const x of [-21, 16]) bar(c, x, 42, 6, 16, 2, d); bar(c, -27, 14, 54, 38, 5, d); bar(c, -27, 14, 54, 33, 5, p); bar(c, -29, 11, 58, 6, 3, light(p, 0.25)); bar(c, -20, 20, 40, 10, 3, d); bar(c, -8, 19, 16, 10, 1.5, CREAM);
    for (let i = 0; i < 3; i++) line(c, N8, 1, -5, 21.5 + i * 2.6, 5, 21.5 + i * 2.6); bar(c, -30, 35, 60, 11, 3, d); bar(c, -27, 34, 54, 9, 2, '#ffffff');
    for (let i = 1; i < 9; i++) line(c, '#b9aecb', 1, -27 + i * 6, 35, -27 + i * 6, 42); for (let i = 0; i < 8; i++) if (i % 4 !== 2) bar(c, -23 + i * 6, 34, 4, 5.4, 1, N8);
    if (Math.sin(t * 0.8) > 0.4) label(c, '♪', 20, 4 - Math.sin(t * 4) * 2, 13, CREAM, INK);
  },
  octave(c, t, f) {
    c.save(); c.translate(0, 34); c.scale(0.5, 0.5); const w = Math.sin(t * 2.4);
    octave(c, { mood: f ? 'effort' : 'grogne', t, arms: i => i === 0 ? [-9, -66] : i === 3 ? [9, -66] : i % 3 === 1 ? [(i < 3 ? -1 : 1) * 50, 26 + w * 4] : [(i < 3 ? -1 : 1) * 26, 48 + w * 3] }); c.restore();
  },
  enclume(c) {
    const b = '#56638f', d = dark(b, 0.35); line(c, INK, 3, -11, 16, 0, 1, 11, 16);
    c.fillStyle = d; c.beginPath(); c.moveTo(-31, 16); c.lineTo(28, 14); c.lineTo(28, 29); c.lineTo(13, 31); c.quadraticCurveTo(8, 40, 20, 46); c.lineTo(20, 54); c.lineTo(-20, 54); c.lineTo(-20, 46); c.quadraticCurveTo(-7, 40, -12, 31); c.quadraticCurveTo(-26, 30, -31, 16); c.fill();
    c.fillStyle = b; c.beginPath(); c.moveTo(-31, 16); c.lineTo(28, 14); c.lineTo(28, 23); c.lineTo(8, 25); c.quadraticCurveTo(2, 40, 13, 45); c.lineTo(13, 49); c.lineTo(-20, 49); c.lineTo(-20, 46); c.quadraticCurveTo(-7, 40, -12, 27); c.quadraticCurveTo(-25, 26, -31, 16); c.fill();
    bar(c, -20, 13.6, 48, 4.6, 2, light(b, 0.4)); bar(c, 14, 20, 7, 5, 1, d);
  },
  colis(c, t, f, o) {
    const p = '#7b3ff2', k = o?.open || 0, j = k ? 0 : Math.max(0, Math.sin(t * 2.1)) ** 24 * Math.sin(t * 60) * 1.6; line(c, INK, 2.4, 0, 0, 0, 8);
    if (k) { c.save(); c.translate(0, 26 - back(Math.min(1, k * 2.4)) * 26); c.scale(0.5, 0.5); pepin(c, { mood: 'joie', flap: 1, t, suit: '#1fb6b0' }); c.restore(); }
    c.save(); c.translate(j, 0); bar(c, -24, 16, 48, 38, 5, dark(p, 0.3)); bar(c, -24, 16, 48, 33, 5, p); bar(c, -5, 16, 10, 38, 0, OR);
    c.translate(k * 34, -k * 26); c.rotate(k * 1.2); bar(c, -27, 11, 54, 11, 4, light(p, 0.2)); bar(c, -5, 11, 10, 11, 0, light(OR, 0.25)); for (const s of [-1, 1]) oval(c, s * 8, 8, 8, 4.6, OR, s * 0.5); dot(c, 0, 9, 3.6, dark(OR, 0.15)); c.restore();
  },
  glacon(c, t, f, o) {
    const k = 0.58 + (o?.w > 2 ? 2 + o.melt / MELT : 2) * 0.14, s = 21 * k, y = 9 + s; line(c, INK, 2.4, 0, 0, 0, 10); c.save(); c.translate(Math.sin(t * 34) * 0.5, y);
    bar(c, -s, -s, s * 2, s * 2, 7 * k, '#6fbfe8'); bar(c, -s, -s, s * 2 - 3, s * 2 - 5, 7 * k, '#c9f1ff'); poly(c, '#ffffff', -s + 5, -s + 14 * k, -s + 14 * k, -s + 4, -s + 21 * k, -s + 4, -s + 5, -s + 21 * k); eyes(c, 1, 6.4 * k, 1, 4.4 * k, f, t); line(c, N8, 1.8, -5 * k, 9 * k, -2 * k, 7.6 * k, k, 9 * k, 4 * k, 7.6 * k, 7 * k, 9 * k); c.restore();
    const u = t * 0.9 % 1; oval(c, s * 0.5, y + s + u * u * 16, 2.6 * (1 - u * 0.4), 3.6, '#c9f1ff'); oval(c, -s * 0.6, y + s, 4, 3.4, '#c9f1ff');
  },
  ballon(c, t) {
    const w = Math.sin(t * 1.9) * 3; curve(c, INK, 2, 0, 0, w, -9, w, -17); c.save(); c.translate(w, -40); c.rotate(w * 0.03); poly(c, dark(OR, 0.2), -4, 26, 4, 26, 0, 20);
    oval(c, 0, 0, 20, 23.5, dark(OR, 0.18)); oval(c, -2, -2, 17.5, 21, OR); oval(c, -8, -10, 4, 6.5, light(OR, 0.6), 0.5); c.restore();
  },
};
// Étiquette : un point par unité de poids, une flèche vers le haut pour ce qui allège.
const DICE = [[], [[0, 0]], [[-1, 0], [1, 0]], [[-2, 0], [0, 0], [2, 0]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-2, -1], [0, -1], [2, -1], [-1, 1], [1, 1]], [[-2, -1], [0, -1], [2, -1], [-2, 1], [0, 1], [2, 1]], [[-3, -1], [-1, -1], [1, -1], [3, -1], [-2, 1], [0, 1], [2, 1]], [[-3, -1], [-1, -1], [1, -1], [3, -1], [-3, 1], [-1, 1], [1, 1], [3, 1]]];
function tag(c, o, y, lit = 0) {
  const n = Math.abs(o.w), q = o.k === 'colis' && !o.known, two = !q && o.w > 3, w = q ? 24 : o.w < 0 ? 34 : [0, 20, 28, 37, 28, 37, 37, 46, 46][n], h = two ? 25 : 19;
  bar(c, -w / 2, y - h / 2 + 2, w, h, 7, o.fix ? '#8d7f78' : '#b98a72'); bar(c, -w / 2, y - h / 2, w, h, 7, o.fix ? '#d9cdc0' : lit ? '#ffffff' : CREAM);
  if (q) return label(c, '?', 0, y + 1, 16, '#7b3ff2', null);
  if (o.w < 0) { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 14; poly(c, '#1f6fd1', x - 5.4, y + 1, x, y - 6, x + 5.4, y + 1); bar(c, x - 1.8, y, 3.6, 6, 1, '#1f6fd1'); } return; }
  const soon = o.k === 'glacon' && n > 2 && o.melt < 4;   // le point qui va partir pâlit
  DICE[n].forEach(([x, z], i) => dot(c, x * 4.7, y + z * 5, 3.7, soon && i === n - 1 ? '#c9ab96' : INK));
  if (o.k === 'glacon') for (let i = n; i < 3; i++) { c.strokeStyle = '#c9ab96'; c.lineWidth = 1.4; c.beginPath(); c.arc(w / 2 + 6 + (i - n) * 8, y, 2.6, 0, TAU); c.stroke(); }
}
const VOICE = {
  plume: s => s.noise(0.25, { v: 0.03, f: 2600, to: 900 }), chat: s => { s.tone(640, 0.13, { type: 'triangle', v: 0.1, to: 980 }); s.tone(960, 0.24, { type: 'triangle', v: 0.09, to: 520, at: 0.12 }); },
  cactus: s => s.tone(420, 0.09, { type: 'square', v: 0.03, to: 300 }), pingouin: s => { s.tone(500, 0.07, { type: 'square', v: 0.035, to: 720 }); s.tone(560, 0.09, { type: 'square', v: 0.035, to: 800, at: 0.1 }); },
  vache: s => s.tone(196, 0.5, { type: 'sawtooth', v: 0.045, to: 128 }), piano: s => [0, 2, 4, 6].forEach((n, i) => s.note(n, { at: i * 0.012, d: 0.5, v: 0.07 })), octave: s => s.tone(210, 0.3, { type: 'sawtooth', v: 0.05, to: 90 }),
  enclume: s => { s.tone(1180, 0.5, { type: 'triangle', v: 0.08 }); s.tone(1770, 0.35, { v: 0.05 }); }, colis: s => { s.noise(0.05, { v: 0.09, f: 900 }); s.noise(0.05, { v: 0.09, f: 700, at: 0.08 }); }, glacon: s => { s.tone(1500, 0.06, { v: 0.07 }); s.tone(1900, 0.06, { v: 0.05, at: 0.05 }); }, ballon: s => s.tone(300, 0.16, { v: 0.07, to: 720 }),
};

/* ---------- La partie ---------- */
export function create(env) {
  const { fx, snd, vib, view, pal } = env;
  const g = { i: -1, m: null, ph: 'jeu', t: 0, left: TIME, sc: 0, mult: 1, up: 0, hand: null, stars: 3, y: 0, joy: 0, out: [], tries: 0, say: null, pep: { st: 'assis', t: 0, x: 0, y: 0, a: 0, mood: 'ok', flap: 0, s: 1 } };
  let gen = craft(env.seed, 0), next = build(gen, true), clock = 0, tick = 11, rank = 0, bis = null, nb = 0, genB = craft(env.seed, BIS);
  gen = craft(env.seed, 1);

  /* ----- Le mobile ----- */
  const seat = () => [200 + g.m.off, TOP + g.y - SEAT];
  function geo(dt) {                       // positions des fléaux, puis des fils, du haut vers le bas
    const m = g.m; m.beams[0].x = 200 + m.off; m.beams[0].y = TOP + g.y;
    for (const b of m.beams) { const cs = Math.cos(b.a), sn = Math.sin(b.a);
      for (const h of b.h) {
        const x = b.x + h.d * m.u * cs, y = b.y + h.d * m.u * sn + 7;
        if (dt) { const vx = (x - h.x) / dt, ax = clamp((vx - h.vx) / dt, -4000, 4000), q = h.len + 30; h.vx = vx; h.vp += (-1500 / q * h.p - 3.2 * h.vp - ax / q * 0.8) * dt; h.p = clamp(h.p + h.vp * dt, -0.7, 0.7); h.vs += (-420 * h.s - 13 * h.vs) * dt; h.s += h.vs * dt; }
        h.x = x; h.y = y; const l = h.len + h.s; h.ex = x + Math.sin(h.p) * l; h.ey = y + Math.cos(h.p) * l; if (h.sub) { const s = m.beams[h.sub]; s.x = h.ex; s.y = h.ey + 8; }
      } }
  }
  // Un objet tenu près d'un crochet pèse déjà : le cadran donne l'écart exact, le fléau penche à moitié. On compare avec la main, sans calculer.
  // Devant un crochet pris, l'objet délogé file déjà vers l'autre crochet (alt) : le dernier objet montre donc toutes ses poses d'un seul geste.
  const seen = h => { const H = g.hand; return !H?.on ? h.o : h === H.on ? H.o : h === H.alt ? H.on.o : h.o; };
  function weigh() {                       // couples exacts : ce sont eux qui décident, l'oscillation ne fait que les montrer. T : avec l'objet en main, R : sans
    const B = g.m.beams;
    for (let b = B.length; b--;) {
      let T = 0, W = 0, R = 0, V = 0; for (const h of B[b].h) { const w = h.sub ? B[h.sub].W : seen(h)?.w || 0, v = h.sub ? B[h.sub].V : h.o?.w || 0; T += w * h.d; W += w; R += v * h.d; V += v; }
      const f = !T && B[b].h.every(h => h.sub ? B[h.sub].flat : h.o && h.o === seen(h) || g.m.free.length > g.m.objs.length); if (f && !B[b].flat && g.ph === 'jeu' && !g.hand) snd.note(6 + b * 2, { v: 0.08 }); Object.assign(B[b], { T, W, R, V, flat: f });
    }
  }
  const home = o => [o.sx, FLOOR - (o.k === 'ballon' ? 15 : TALL[o.k]) * g.m.k];
  function load() {
    const small = bis && g.left < SHORT, m = g.m = small ? bis : next || build(gen, true); g.i++; if (small) { bis = null; genB = craft(env.seed, BIS + ++nb); } else { next = null; gen = craft(env.seed, ++rank); }
    g.due = 0; g.stars = 3; g.ph = 'jeu'; g.t = 0; g.hand = null; g.y = -470; g.vy = 0; g.clk = 0;
    for (const h of m.beams.flatMap(b => b.h)) Object.assign(h, { x: 0, y: 0, vx: 0, ex: 0, ey: 0, p: 0, vp: 0, s: 0, vs: 0, o: null });
    const n = m.ks.length, gap = Math.min(88, 356 / n);
    m.objs = m.ks.map((k, i) => ({ k, w: m.ws[i], i, h: null, sx: 200 + (i - (n - 1) / 2) * gap, x: 0, y: 0, ox: 0, oy: 120 + i * 26, p: 0, melt: MELT, known: false, pop: 0 }));
    for (const h of m.locks) h.o = { k: KIND[h.fix], w: h.fix, fix: true, h, ox: 0, oy: 0, x: 0, y: 0, p: 0, pop: 0 }; m.all = m.objs.concat(m.locks.map(h => h.o));
    weigh(); for (const b of m.beams) { b.a = b.T ? 0 : (b.b ? -0.1 : 0.12); b.v = b.q = b.bad = 0; } geo(0); for (const o of m.objs) [o.x, o.y] = home(o); for (const h of m.locks) { h.o.x = h.ex; h.o.y = h.ey; }
    Object.assign(g.pep, { st: 'assis', t: 0, mood: 'ok' }); g.say = m.sp.say ? { s: m.sp.say, t: -0.4 } : null; if (m.beams.length > 2) g.joy = 0.6; snd.noise(0.4, { v: 0.05, f: 300, to: 900 });
  }
  const full = () => g.m.objs.every(o => o.h), worst = () => g.m.beams.reduce((a, b) => Math.abs(b.T) > Math.abs(a.T) ? b : a);
  const add = n => { g.sc += Math.round(n); env.score(g.sc); };

  /* ----- Le verdict : dès que tout est accroché, Pépin y va. S'il est en train de remonter, on l'attend ----- */
  function settle() {
    if (g.ph !== 'jeu') return; const m = g.m;
    for (const b of m.beams) if (b.b && b.flat && !b.paid) { b.paid = true; const v = Math.round(m.sp.V * PART); add(v); if (!full() || worst().T) fx.text(b.x, b.y - 58, '+' + v, CREAM, 20, 0.9); fx.ring(b.x, b.y, CREAM, 12, 60, 0.4, 6); }   // un petit fléau rendu droit : acquis, une seule fois
    g.due = full() ? g.clk + 0.001 : 0; if (g.pep.st === 'presque' && !g.due) back2(); if (g.due && ready()) judge();
  }
  const ready = () => g.pep.st === 'assis' || g.pep.st === 'presque';
  function judge() {
    const b = worst(), e = Math.abs(b.T), m = g.m, at = g.due, paid = g.fee; g.due = 0; g.fee = false; g.tries++;
    if (!e) {
      const v = m.sp.V * g.mult * (PAY[g.stars] + (g.stars > 2 ? 0.5 * clamp(1 - at / 22, 0, 1) : 0)); if (g.stars > 2 && g.mult < TOPX) { g.mult++; g.up = 1; } g.ph = 'bravo'; g.t = 0; m.done = true; add(v); g.out.push(g.stars); g.gain = Math.round(v); go('danse', m.beams[0]); g.joy = 1; g.say = g.up === 1 ? { s: `Sans faute : ×${g.mult}`, t: 0 } : null;
      snd.good(); vib(20); for (const b of m.beams) fx.ring(b.x, b.y, CREAM, 14, 84, 0.45, 9); for (const o of m.objs) { o.known = true; o.pop = 1; }
    } else if (e === 1) { m.near = true; go('presque', b); g.say = { s: !g.i ? 'Presque ! Échange-les' : g.stars > 1 ? `Presque ! Corriger : −1 étoile${g.mult > 1 ? `, ×${g.mult - 1}` : ''}` : 'Presque ! Tu peux corriger', t: 0, vu: true }; snd.tone(330, 0.5, { type: 'triangle', v: 0.07, to: 392 }); }
    else { b.bad = 1.1; g.say = { s: `${m.beams.length > 1 ? 'Ce fléau' : 'Ça'} penche à ${b.T > 0 ? 'droite' : 'gauche'}`, t: 0, vu: true }; for (const o of m.objs) if (o.k === 'colis') o.known = true; if (!paid) lose(); g.left -= FALL; fx.text(338, 112, `-${FALL} s`, '#ffffff', 24, 1.1); go('glisse', b); }
  }
  function lose() { g.stars--; g.mult = Math.max(1, g.mult - 1); fx.burst(starX(g.stars), starY(), [OR, '#ffffff'], 9, { sp: 130, r: 3.4 }); snd.bad(); vib(30); if (!g.stars) { g.ph = 'rate'; g.t = 0; } }
  function soso() { const m = g.m, v = Math.round(m.sp.V * g.mult * NEAR); m.done = true; add(v); g.out.push(0.5); g.gain = v; g.soso = true; }   // le passage de justesse, payé une seule fois et jamais repris
  const starX = i => 200 + g.m.off + (i - 1) * 27, starY = () => TOP + g.y - SEAT - 36;
  function go(st, b) { Object.assign(g.pep, { st, t: 0, b, side: Math.sign(b.T) || 1, fx: g.pep.x, fy: g.pep.y, vx: 0, vy: 0, u: 0, wait: 0, n: 0 }); snd.tone(360, 0.14, { v: 0.07, to: 640 }); }
  function back2() { const p = g.pep; if (p.st === 'assis' || p.st === 'rentre') return; Object.assign(p, { st: 'rentre', dur: p.st === 'glisse' ? CLIMB : 0.42, t: 0, fx: p.x, fy: p.y }); }
  function show() {                        // manche perdue : les objets vont se ranger là où il fallait
    const m = g.m; let best = null; every(m, m.objs.map(o => o.w), (p, e) => { if (!e && !best) best = p.slice(); }); if (!best) return;
    for (const o of m.objs) { const x = o.x, y = o.y; o.h = null; o.fromx = x; o.fromy = y; } for (const f of m.free) f.o = null;
    m.objs.forEach((o, i) => { const h = m.free[best[i]]; o.h = h; h.o = o; o.ox = o.fromx - h.ex; o.oy = o.fromy - h.ey; }); weigh(); g.say = { s: 'Il fallait faire ça', t: 0 }; snd.noise(0.3, { v: 0.06, f: 500, to: 1500 });
  }

  /* ----- Pépin ----- */
  const on = (b, u, k = 0) => [b.x + Math.cos(b.a) * u + Math.sin(b.a) * (27 + k), b.y + Math.sin(b.a) * u - Math.cos(b.a) * (27 + k)];
  const reach = (b, s) => Math.max(...b.h.map(h => h.d * s)) * g.m.u;
  const hop = (p, q, k, h) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k) - Math.sin(k * Math.PI) * h];
  function acrobat(dt) {
    const p = g.pep, b = p.b, held = p.st === 'presque' && (g.hand && p.t > 0.28 || !g.i && p.t > 0.9 && (p.wait += dt) < 2); if (!held) p.t += dt;   // un objet repris en main : il s'arrête et attend
     p.a *= Math.exp(-dt * 10); p.flap *= Math.exp(-dt * 6);
    if (p.st === 'assis') { [p.x, p.y] = seat(); if (g.ph === 'fin' && g.won) p.flap = 0.5 + 0.5 * Math.sin(clock * 16); p.mood = g.ph === 'fin' ? g.won ? 'joie' : 'ko' : g.ph === 'rate' ? 'ko' : Math.abs(g.m.beams[0].a) > 0.24 ? 'peur' : 'ok'; }
    else if (p.st === 'rentre') {
      if (g.due && !worst().T) p.t += dt * 4;   // la pose est bonne : il se dépêche
      const k = Math.min(1, p.t / p.dur), S = seat(); if (p.dur > 0.5) { const j = clamp(k * 5, 0, 1), q = (k - 0.2) / 0.8, X = S[0] + (p.fx < S[0] ? -20 : 20); [p.x, p.y] = q < 0 ? hop([p.fx, p.fy], [X, p.fy - 30], j, 30) : [lerp(X, S[0], clamp(q * 6 - 5, 0, 1)), lerp(p.fy - 30, S[1], q + Math.sin(q * 38) * 0.02)]; p.a = Math.sin(k * 30) * 0.16; p.flap = 0.5 + 0.5 * Math.sin(k * 30); }   // après une chute, il regrimpe à la corde
      else { [p.x, p.y] = hop([p.fx, p.fy], S, ease(k), 46); p.a = (1 - k) * 3; } p.mood = 'ok'; if (k >= 1) p.st = 'assis'; }
    else if (p.st === 'danse') {
      const a = -Math.min(reach(b, -1), 110), k = p.t; p.mood = 'joie';
      if (k < 0.26) { [p.x, p.y] = hop([p.fx, p.fy], on(b, a), k / 0.26, 26); p.flap = 1; } else if (k < 0.62) { const q = (k - 0.26) / 0.36; [p.x, p.y] = on(b, lerp(a, -44, q), Math.abs(Math.sin(q * 9.4)) * 5); p.a = Math.sin(q * 18) * 0.16; p.flap = 0.8; }
      else { const q = Math.min(1, (k - 0.62) / 0.2), top = on(b, 0, 43); [p.x, p.y] = q < 1 ? hop(on(b, -44), top, q, 22) : top; const d = k - 0.82; if (d > 0) { p.a = Math.sin(d * 15) * 0.34; p.y -= Math.abs(Math.sin(d * 15)) * 11; p.flap = 0.5 + 0.5 * Math.sin(d * 30); if (!p.hit) { p.hit = 1; snd.note(9); snd.note(12, { at: 0.12 }); fx.burst(p.x, p.y - 10, [OR, '#ffffff', RED, '#5cc4f5'], 26, { sp: 260, r: 4.6, up: 120, life: 0.8 }); } } }
      if (k < 0.3) p.hit = 0;
    } else if (p.st === 'presque') {
      const s = -p.side, a = s * Math.min(reach(b, s), 110), k = p.t; p.mood = 'peur';
      if (k < 0.28) { [p.x, p.y] = hop([p.fx, p.fy], on(b, a), k / 0.28, 26); p.flap = 1; } else if (k < 1.5) { const q = (k - 0.28) / 1.22; [p.x, p.y] = on(b, lerp(a, s * 44, q), Math.abs(Math.sin(q * 16)) * 2); p.a = Math.sin(clock * 13) * 0.42; p.flap = 0.5 + 0.5 * Math.sin(clock * 26); if (!held) b.v += Math.cos(clock * 13) * dt * 1.4; }
      else { const q = Math.min(1, (k - 1.5) / 0.2); [p.x, p.y] = hop(on(b, s * 44), on(b, 0, 43), q, 20); if (q >= 1 && g.ph === 'jeu') { g.ph = 'bravo'; g.t = 0.95; p.mood = 'joie'; g.say = null; soso(); g.joy = 0.4; snd.note(4); snd.note(5, { at: 0.1 }); } if (q >= 1) p.mood = 'ok'; }
    } else if (p.st === 'glisse') {
      const s = p.side, end = reach(b, s) + 12; p.mood = 'peur'; p.flap = 0.5 + 0.5 * Math.sin(p.t * 40);
      if (p.t < 0.2) [p.x, p.y] = hop([p.fx, p.fy], on(b, s * 40), p.t / 0.2, 18), p.u = 40;
      else if (p.u < end) { p.vu = Math.min(520, (p.vu || 60) + 1500 * dt); p.u += p.vu * dt; [p.x, p.y] = on(b, s * p.u, -5); p.a = s * -0.9; if (snd.ok?.('gl', 90)) snd.tone(900 - p.u * 3, 0.1, { v: 0.05, to: 500 }); if (p.u >= end) { p.vu = 0; p.vx = s * 120; p.vy = 40; snd.tone(760, 0.5, { v: 0.07, to: 190 }); } }
      else { p.vy += 1500 * dt; p.x = clamp(p.x + p.vx * dt, 24, 376); p.y += p.vy * dt; p.a = p.t * 9 * s; if (p.y > NET - 14 && p.vy > 0) { p.y = NET - 14; g.net = { x: p.x, t: 0 }; snd.tone(120, 0.3, { v: 0.16, to: 330 }); fx.ring(p.x, NET, CREAM, 8, 46, 0.35, 6); g.joy = Math.max(g.joy, 0.5); if (g.ph !== 'fin') back2(); else { p.vy = p.n++ < 4 ? -520 * 0.6 ** p.n : 0; p.vx *= 0.5; } }
        if (p.n) { p.mood = g.won ? 'joie' : 'ko'; p.a = Math.sin(p.t * 9) * 0.3; } }
    }
  }

  /* ----- Gestes ----- */
  const mid = o => [o.x, o.y + (o.k === 'ballon' ? -30 : 34) * g.m.k];
  function aim() {                         // crochet visé : le point d'accroche, le corps ou le doigt, au plus proche. Celui qu'on tient déjà est un peu collant
    const H = g.hand, e = [[H.rx, H.ry], [H.rx, H.ry + (H.o.k === 'ballon' ? -30 : 34) * g.m.k], [H.x, H.y]]; let best = null, bd = 56;
    for (const h of g.m.free) { let d = 1e9; e.forEach(([x, y], i) => { d = Math.min(d, Math.hypot(x - h.ex, y - h.ey) * (i ? 1.15 : 1), Math.hypot(x - h.ex, (y - h.ey - 34) * 0.9) * 1.2); }); if (h === H.on) d -= H.glue; if (d < bd) { bd = d; best = h; } }
    return best;
  }
  const pick = (x, y) => { let best = null, bd = 44; for (const o of g.m.all) { const [a, b] = mid(o), d = Math.hypot(x - a, (y - b) * 0.85); if (d < bd) { bd = d; best = o; } } return best; };
  function put(o, h) { const x = o.x, y = o.y; o.sw = 0; if (o.h && o.h.o === o) o.h.o = null; o.h = h; if (h) { h.o = o; o.ox = x - h.ex; o.oy = y - h.ey; } else { const [a, b] = home(o); o.ox = x - a; o.oy = y - b; } }
  function drop(o, h, v = 0) {             // le choc : le fléau part tout de suite, d'autant plus fort que c'est lourd et loin
    put(o, h); const w = Math.abs(o.w), b = g.m.beams[h.b]; h.vs += 70 + w * 34; h.vp += clamp(v * 0.004, -3, 3); b.v += Math.sign(o.w) * h.d * (0.12 + w * 0.035); o.pop = 0.6; weigh();
    VOICE[o.k](snd); if (w > 1) snd.thud(0.1 + w * 0.035); if (o.w > 5) fx.shake(w * 0.7); vib(8 + w * 2); fx.burst(h.ex, h.ey + 6, [CREAM, '#ffffff'], 4 + w, { sp: 60 + w * 14, r: 2.6, g: 200, life: 0.4 });
  }
  const live = () => g.ph === 'jeu' && g.y > -240;
  const game = {
    g, plan: PLAN, every, KIND, lamps, hint: null,
    finger: (h, o) => [h.ex, h.ey + (o.k === 'ballon' ? 26 : 74 * g.m.k)], mid,
    down(x, y) {
      if (!live() || g.hand) return; const o = pick(x, y); if (!o) return;
      if (o.fix) { o.h.vp += 2.4; snd.tone(210, 0.07, { type: 'square', v: 0.04 }); snd.tone(170, 0.09, { type: 'square', v: 0.04, at: 0.08 }); return; }
      g.hand = { o, from: o.h, x, y, t: 0, dx: o.x - x, dy: o.y - y, rx: o.x, ry: o.y, glue: 24, vx: 0, due: g.due, on: o.h, mag: o.h ? 1 : 0 }; { const l = g.m.free.filter(h => !h.o); g.hand.alt = o.h || (l.length === 1 ? l[0] : null); } g.due = 0; if (o.h) { o.h.vs -= 60; o.h.o = null; o.h = null; } weigh(); snd.tap(); vib(6);
    },
    move(x, y) { const H = g.hand; if (H) { H.glue = Math.max(24, H.glue - Math.hypot(x - H.x, y - H.y)); H.vx = lerp(H.vx, (x - H.x) * 60, 0.4); H.x = x; H.y = y; } },
    up(x, y) {
      const H = g.hand; if (!H) return; H.x = x; H.y = y; hold(H); const h = aim(), o = H.o, near = g.pep.st === 'presque'; g.hand = null;
      if (h && h === H.from) { put(o, h); weigh(); g.due = H.due; if (!near && Math.abs(worst().T) < 2) settle(); return; }   // reposé au même endroit : rien n'a changé, rien n'est dû
      if (g.say?.vu) g.say = null;         // il a déjà corrigé : le reproche ne tient plus
      if (near && g.i && g.stars > 1) { g.fee = true; lose(); }   // le prix annoncé, seulement quand l'objet a vraiment bougé, et jamais la dernière étoile
      if (!h) { put(o, null); weigh(); snd.noise(0.12, { v: 0.05, f: 700, to: 300 }); g.fee = false; return settle(); }
      const q = h.o; h.o = null; if (q) { q.h = null; if (H.alt) drop(q, H.alt); else put(q, null); }
      drop(o, h, H.vx); settle(); if (!full()) g.fee = false;
    },
    cancel() { const H = g.hand; if (!H) return; g.hand = null; put(H.o, H.from); weigh(); g.due = H.due; if (g.pep.st !== 'presque' && Math.abs(worst().T) < 2) settle(); },
  };
  function hold(H) {
    const o = H.o, k = ease(Math.min(1, H.t / 0.13)); H.rx = H.x + lerp(H.dx, 0, k); H.ry = H.y + lerp(H.dy, o.k === 'ballon' ? -26 : -74 * g.m.k, k);
    if (H.on) { H.hx = H.on.ex; H.hy = H.on.ey; } const m = (H.hx === undefined ? 0 : H.mag) * (H.on?.o ? 0.35 : 0.7); o.x = lerp(H.rx, H.hx ?? 0, m); o.y = lerp(H.ry, H.hy ?? 0, m);   // le crochet attire l'objet
  }

  /* ----- Le temps ----- */
  function finale() {                      // les fils lâchent, tout tombe dans le filet
    if (g.hand) game.cancel(); if (g.due && !worst().T) judge();   // une pose juste compte, même si Pépin n'a pas eu le temps de partir
    if (g.m.near && !g.m.done) soso();
    const straight = g.ph === 'bravo'; g.ph = 'fin'; g.t = 0; const n = g.out.filter(Boolean).length, p = g.out.filter(v => v >= 1).length;
    g.won = n; if (p >= 2) env.feat?.(); for (const o of g.m.all) o.fall = o.h ? { vx: (Math.random() - 0.5) * 120, vy: -60, r: (Math.random() - 0.5) * 5, n: 0 } : null;
    g.end = [`${n} mobile${n > 1 ? 's' : ''}`, p > 1 && p === g.out.length ? 'tous parfaits !' : p > 1 ? `dont ${p} parfaits` : p ? 'dont 1 parfait' : g.tries ? 'vise l’équilibre parfait' : 'accroche tout pour jouer']; g.joy = n ? 0.4 + 0.2 * Math.min(3, p) : 0; if (p > 2) snd.win(); else { snd.note(4); snd.note(2, { at: 0.14 }); snd.note(0, { at: 0.28 }); }
    // Mobile pas droit au gong : le fléau bascule et Pépin finit dans le filet, comme tout le monde
    const b = g.m.beams[0], P = g.pep; if (!straight) { const s = Math.sign(b.T) || 1; b.T = b.R = s * 16; b.flat = false; if (P.st === 'rentre' && P.dur > 0.5) Object.assign(P, { st: 'glisse', b, side: s, u: 1e3, n: 0, vx: 0, vy: 0 }); else if (P.st !== 'glisse') go('glisse', b); }
    env.end(1.9);
  }
  game.update = dt => {
    clock += dt; g.t += dt; g.clk += dt; const m = g.m;
    if (!next) next = build(gen, false); else if (!bis) bis = build(genB, false);
    if (g.ph !== 'fin') {
      g.left -= dt; const s = Math.max(0, Math.ceil(g.left)); env.side(s + ' s', s <= 10); if (s < tick && s <= 5) { tick = s; snd.tone(s ? 660 : 880, 0.07, { type: 'square', v: 0.035 }); } if (g.left <= 0) return finale();
    }
    g.joy = Math.max(0, g.joy - dt * 0.8); g.up = Math.max(0, g.up - dt * 1.6); if (g.net) { g.net.t += dt; if (g.net.t > 0.7) g.net = null; } if (g.say && (g.say.t += dt) > 2.6) g.say = null;
    // Arrivée et départ du mobile
    if (g.ph === 'bravo' && g.t > 1.08) { if (!g.told) { g.told = true; snd.noise(0.35, { v: 0.05, f: 900, to: 300 }); } g.vy -= 5200 * dt; g.y += g.vy * dt; if (g.y < -560) { g.told = g.soso = false; load(); return; } }
    else if (g.ph === 'rate' && g.t > 2.7) { g.vy -= 5200 * dt; g.y += g.vy * dt; if (g.y < -560) { load(); return; } }
    else if (g.ph !== 'fin') { g.vy += (-g.y * 170 - g.vy * 19) * dt; g.y += g.vy * dt; }
    if (g.ph === 'rate' && g.t > 1.05 && !m.shown) { m.shown = true; if (m.near && !m.done) { soso(); fx.text(200, FLOOR - 14, '+' + nf(g.gain), CREAM, 24, 1); g.gain = 0; g.soso = false; } else g.out.push(0); show(); }
    // Fléaux : ressort vers l'inclinaison d'équilibre, plus lent quand c'est chargé
    for (const b of m.beams) { const w = 9 / Math.sqrt(1 + b.W / 26), tilt = v => 0.4 * Math.tanh(v / 9), k = lerp(tilt(b.R), tilt(b.T), g.hand ? 0.45 : 1), to = k, z = b.flat ? 0.5 : 0.3; b.v += ((to - b.a) * w * w - 2 * z * w * b.v) * dt; b.a = clamp(b.a + b.v * dt, -0.55, 0.55); b.q = lerp(b.q, b.T - 9 * Math.atanh(clamp(to / 0.4, -0.99, 0.99)), 1 - Math.exp(-dt * 16)); b.bad = Math.max(0, b.bad - dt); }
    geo(dt);
    for (const o of m.objs) {
      if (o.k === 'glacon' && g.ph === 'jeu' && g.y > -100 && o.w > 2 && g.pep.st !== 'presque' && (o.melt -= dt) <= 0) { o.w--; weigh(); snd.tone(1200, 0.12, { v: 0.07, to: 500 }); fx.burst(o.x, o.y + 40, '#c9f1ff', 9, { sp: 90, r: 3.4 }); if (full() && Math.abs(worst().T) < 2) settle(); }
      if (g.ph === 'bravo' && o.k === 'colis') o.open = Math.min(1, (o.open || 0) + dt * 2);
    }
    for (const o of m.all) {
      o.pop = Math.max(0, o.pop - dt * 3); const f = o.fall;
      if (f) { f.vy += 1500 * dt * (o.k === 'ballon' ? -0.3 : o.k === 'plume' ? 0.12 : 1); o.x += f.vx * dt; o.y += f.vy * dt; o.p += f.r * dt; if (o.k !== 'ballon' && o.y > NET - 46 && f.vy > 0 && f.n < 9) { f.vy *= -0.52; f.r *= -0.6; if (!f.n++) { snd.thud(0.12 + o.w * 0.03); fx.shake(o.w); fx.burst(o.x, NET, CREAM, 6, { sp: 120, r: 3 }); } } continue; }
      if (g.hand?.o === o) { g.hand.t += dt; g.hand.vx *= Math.exp(-dt * 8); hold(g.hand); o.p = lerp(o.p, clamp(-g.hand.vx * 0.0011, -0.5, 0.5), 1 - Math.exp(-dt * 14)); continue; }
      const e = Math.exp(-dt * (g.ph === 'rate' ? 9 : o.h ? 26 : 13)), H = g.hand; o.ox *= e; o.oy *= e; let [x, y] = o.h ? [o.h.ex, o.h.ey] : home(o);
      if (H?.alt && H.on !== H.alt && H.on?.o === o) { o.vers = H.alt; o.sw = lerp(o.sw || 0, 1, 1 - Math.exp(-dt * 16)); } else if (o.sw) o.sw = o.sw < 0.01 ? 0 : o.sw * Math.exp(-dt * 20);   // délogé : il montre déjà où il ira
      if (o.sw) { x = lerp(x, o.vers.ex, o.sw); y = lerp(y, o.vers.ey, o.sw); } o.x = x + o.ox; o.y = y + o.oy - (g.ph === 'fin' && g.won ? Math.abs(Math.sin(clock * 8 + o.i)) * 16 : 0); o.p = o.h ? -o.h.p * 1.1 : o.p * e;
    }
    if (g.hand) {
      const H = g.hand, h = aim(); H.mag = clamp(H.mag + (h ? dt : -dt) * 9, 0, 1);
      if (h !== H.on) { H.on = h; H.glue += 24; weigh(); if (h) { H.mag = Math.min(H.mag, 0.3); if (snd.ok?.('soupese', 60)) snd.note(9 - lamps(worst().T), { v: 0.06, d: 0.12 }); } }   // plus c'est droit, plus la note est haute
    } else if (g.due && ready() && g.ph === 'jeu') judge();
    acrobat(dt);
    if (g.ph === 'bravo' && !g.told && g.t > 0.3 && g.gain) { fx.text(200, FLOOR - 14, '+' + nf(g.gain), g.soso ? CREAM : OR, g.soso ? 24 : 32, 1); g.gain = 0; }
  };

  /* ----- Dessin ----- */
  const bg = pal.bg, folk = Array.from({ length: 17 }, (_, i) => { const r = rng(77 + i * 31); return { x: (i % 9) * 50 + (i > 8 ? 25 : 0) - 0 + r.range(-6, 6), row: i > 8 ? 1 : 0, r: r.range(16, 21), k: i * 7 % 5, ph: r() * 6, sp: r.range(5, 9) }; });
  function decor(c, t) {
    const { x0, y0, x1, y1 } = view, cx = 200, cy = Math.min(y0, 0) - 40;
    c.fillStyle = bg; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.fillStyle = light(bg, 0.16); for (let i = 0; i < 9; i++) { const a = 0.16 + i * 0.34, b = a + 0.17; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 1200, cy + Math.sin(a) * 1200); c.lineTo(cx + Math.cos(b) * 1200, cy + Math.sin(b) * 1200); c.fill(); }
    // Hublots du chapiteau : dehors, c'est la nuit
    for (const [x, y, r, k] of [[34, 330, 30, 0], [372, 262, 38, 1]]) { dot(c, x + 2, y + 4, r + 7, dark(bg, 0.16)); dot(c, x, y, r + 7, light(bg, 0.45)); dot(c, x, y, r, NUIT); c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); for (let i = 0; i < 6; i++) dot(c, x - r + (i * 37 + t * 2) % (r * 2), y - r + (i * 53) % (r * 2), 1.6, light(bg, 0.6)); if (k) { dot(c, x - 6, y + 10, 17, '#e88a84'); dot(c, x - 9, y + 7, 14, '#f7b9a8'); curve(c, CREAM, 3, x - 32, y + 16, x - 2, y + 20, x + 18, y); } else { dot(c, x + 6, y - 2, 13, '#fff0d9'); dot(c, x + 12, y - 6, 12, NUIT); } c.restore(); }
    for (let i = 0; i < 2; i++) { const a = 1.57 + (i ? 1 : -1) * (0.34 + Math.sin(t * 0.5 + i * 2) * 0.14), X = i ? x1 + 10 : x0 - 10, d = i ? a + 0.35 : a - 0.35; c.fillStyle = 'rgba(255,240,217,.17)'; c.beginPath(); c.moveTo(X, y0 + 30); c.lineTo(X + Math.cos(d) * 900 - 90, y0 + 900); c.lineTo(X + Math.cos(d) * 900 + 90, y0 + 900); c.fill(); }
    // Le public
    for (const row of [0, 1]) {
      const y = 440 + row * 40, col = dark(bg, 0.2 + row * 0.12);
      for (const f of folk) { if (f.row !== row) continue; const j = Math.abs(Math.sin(t * f.sp + f.ph)) * 20 * Math.min(1, g.joy * 1.4), sc = g.pep.st === 'glisse' ? 3 : 0, X = f.x + Math.sin(t * 0.8 + f.ph) * 1.5, Y = y - 6 - j;
        bar(c, X - f.r, Y - f.r, f.r * 2, 60, f.r, col);
        if (f.k === 0) { line(c, col, 3, X, Y - f.r, X + 3, Y - f.r - 11); dot(c, X + 3, Y - f.r - 12, 4, col); } else if (f.k === 1) for (const s of [-1, 1]) poly(c, col, X + s * f.r, Y - 4, X + s * (f.r - 1), Y - f.r - 9, X + s * 3, Y - f.r + 1); else if (f.k === 2) for (const s of [-1, 1]) oval(c, X + s * 7, Y - f.r - 7, 4.5, 11, col, s * 0.2); else if (f.k === 3) bar(c, X - 9, Y - f.r - 9, 18, 14, 3, col);
        if (g.joy > 0.3) for (const s of [-1, 1]) line(c, col, 6, X + s * f.r, Y + 10, X + s * (f.r + 5), Y - 12);
        const one = f.k === 0, w = light(bg, 0.5); for (const s of one ? [0] : [-1, 1]) { dot(c, X + s * 6.5, Y, (one ? 6.5 : 4.4) + sc * 0.4, w); dot(c, X + s * 6.5 + clamp((g.pep.x - X) * 0.02, -2, 2), Y - 1, one ? 3 : 2.1, col); } }
      c.fillStyle = dark(bg, 0.26 + row * 0.12); c.beginPath(); c.moveTo(x0, y1); c.lineTo(x0, y + 14); c.quadraticCurveTo(200, y + 30, x1, y + 14); c.lineTo(x1, y1); c.fill();
    }
    // Guirlande du haut
    for (let x = Math.floor(x0 / 44) * 44, i = Math.round(x / 44); x < x1; x += 44, i++) { const y = y0 + 8; c.fillStyle = i & 1 ? dark(bg, 0.1) : light(bg, 0.5); c.beginPath(); c.rect(x, y0, 44, y - y0); c.arc(x + 22, y, 22, 0, Math.PI); c.fill(); }
  }
  function net(c) {
    const { x0, x1 } = view, n = g.net, d = n ? Math.sin(Math.min(1, n.t / 0.5) * Math.PI * 3) * 22 * (1 - Math.min(1, n.t / 0.6)) : 0, X = n?.x ?? 200;
    c.lineWidth = 2.2; c.strokeStyle = CREAM; const at = x => NET + d * Math.exp(-(((x - X) / 60) ** 2));
    for (const k of [0, 10, 20]) { c.beginPath(); for (let x = x0; x <= x1 + 12; x += 12) c.lineTo(x, at(x) * (1 - k / 20) + (NET + 20) * k / 20 + (k === 10 ? 1 : 0)); c.stroke(); }
    c.lineWidth = 1.3; c.beginPath(); for (let x = Math.floor(x0 / 14) * 14; x < x1 + 14; x += 14) { c.moveTo(x, at(x)); c.lineTo(x + 14, NET + 20); c.moveTo(x + 14, at(x + 14)); c.lineTo(x, NET + 20); } c.stroke();
  }
  function counter(c) {                    // le bord de piste, où attendent les objets
    const { x0, x1, y1 } = view, y = FLOOR - 8; c.fillStyle = dark(bg, 0.55); c.fillRect(x0, NET + 21, x1 - x0, y1);
    c.fillStyle = dark(bg, 0.48); for (let x = Math.floor(x0 / 60) * 60; x < x1; x += 60) c.fillRect(x, NET + 21, 30, 120);
    c.fillStyle = RED; c.fillRect(x0, y, x1 - x0, y1 - y); c.fillStyle = dark(RED, 0.22); for (let x = Math.floor(x0 / 80) * 80; x < x1; x += 80) c.fillRect(x, y, 40, y1 - y);
    for (let x = Math.floor(x0 / 80) * 80 + 20; x < x1 + 40; x += 40) star(c, x, y + 92, 9, x / 40 & 1 ? light(RED, 0.25) : dark(RED, 0.05));
    c.fillStyle = dark(CREAM, 0.2); c.fillRect(x0, y, x1 - x0, 25); c.fillStyle = CREAM; c.fillRect(x0, y, x1 - x0, 17);
    for (const o of g.m.objs) if (!o.h && g.ph !== 'fin' && o.oy > -30) oval(c, o.sx + 2, FLOOR, 24, 5, 'rgba(69,20,32,.2)');
  }
  function star(c, x, y, r, col, a = 0) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const q = i & 1 ? r * 0.5 : r, w = a - 1.571 + i * TAU / 10; c.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q); } c.closePath(); c.fill(); }
  function beam(c, b, t) {
    const u = g.m.u, d = b.h.map(h => h.d), a = Math.min(0, ...d), z = Math.max(0, ...d), aim = g.hand?.on, gold = aim && aim.b === b.b ? aim.d : 0;
    c.save(); c.translate(b.x, b.y); c.rotate(b.a);
    bar(c, a * u - 9, -5, (z - a) * u + 18, 17, 8, INK);
    for (let i = a; i < z; i++) { const k = i < 0 ? -i : i + 1, lit = gold && (gold < 0 ? i < 0 && i >= gold : i >= 0 && i < gold), col = b.flat ? (k & 1 ? '#38c97e' : CREAM) : lit ? OR : k & 1 ? RED : CREAM; bar(c, i * u + 1.5, -6, u - 3, 13, 4, col); bar(c, i * u + 4, -4, u - 8, 3, 1.5, light(col, 0.4)); }
    for (const h of b.h) { dot(c, h.d * u, 3, 6, INK); dot(c, h.d * u, 2, 3, CREAM); } c.restore();
  }
  function dial(c, b, t) {                 // le cadran dit de combien ça penche
    const N = LAMP.length, s = Math.sign(b.T), n = Math.min(N, lamps(b.T)), ok = b.flat, over = Math.abs(b.T) > LAMP[N - 1], st = 0.176, Y = b.y - 7, bad = b.bad > 0 ? Math.abs(Math.sin(b.bad * 5.7)) : 0, hot = full() ? '#e8481f' : '#d08410';   // rouge seulement quand tout est accroché
    c.fillStyle = bad ? RED : INK; c.beginPath(); c.arc(b.x, Y, 42 + bad * 7, Math.PI, TAU); c.closePath(); c.fill(); c.fillStyle = ok ? '#d6ffe6' : CREAM; c.beginPath(); c.arc(b.x, Y, 38, Math.PI, TAU); c.fill();
    for (let i = -N; i <= N; i++) {
      const a = i * st - 1.571, k = Math.abs(i), on = i && Math.sign(i) === s && k <= n, x = b.x + Math.cos(a) * 31, y = Y + Math.sin(a) * 31; if (!i) { poly(c, ok ? VERT : '#c9ab96', x - 4.5, y - 4.5, x + 4.5, y - 4.5, x, y + 4); continue; }
      if (over && i === s * N) poly(c, hot, x - 6, y - 3, x + 6, y - 3, x, y + 5); else dot(c, x, y, k > 4 ? on ? 4.4 : 2.9 : on ? 3.4 : 2.1, on ? hot : '#dcc2ab');   // les gros voyants valent plusieurs unités ; une flèche au bout : il y en a encore plus
    }
    if (ok) line(c, VERT, 5, b.x - 9, Y - 14, b.x - 3, Y - 8, b.x + 9, Y - 20);
    else { const v = 9 * Math.atanh(clamp(b.a / 0.4, -0.97, 0.97)) + b.q, a = clamp(place(v) * st, -1.5, 1.5) - 1.571; line(c, INK, 3.4, b.x, Y + 2, b.x + Math.cos(a) * 25, Y + 2 + Math.sin(a) * 25); }
  }
  const hub = (c, b) => { dot(c, b.x, b.y, 10, INK); dot(c, b.x - 0.5, b.y - 1, 7, OR); dot(c, b.x - 2.4, b.y - 3, 2.2, '#ffffff'); };
  function thing(c, o, t) {
    const m = g.m, s = o.h && !o.fall ? Math.max(0, Math.min(1, (Math.max(Math.abs(g.m.beams[o.h.b].a), Math.abs(o.h.p) * 0.6) - 0.2) * 9)) : o.fall ? 1 : g.hand?.o === o ? 0.5 : 0, q = 1 + Math.sin(o.pop * 9) * o.pop * 0.16;
    c.save(); c.translate(o.x, o.y); c.rotate(o.p); c.scale((2 - q) * m.k, q * m.k); DRAW[o.k](c, t + (o.i || 0), s > 0.3 ? 1 : 0, o); if (o.fix) lock(c); c.restore();
    if (!o.fall && !(o.k === 'colis' && o.open)) { c.save(); c.translate(o.x, o.y); c.rotate(o.p); c.scale(m.k, m.k); tag(c, o, o.k === 'ballon' ? 7 : TALL[o.k] + 8, g.hand?.o === o); c.restore(); }
  }
  const lock = c => { c.strokeStyle = '#8d7f78'; c.lineWidth = 4; c.beginPath(); c.arc(0, -6, 6, Math.PI, TAU); c.stroke(); bar(c, -9, -7, 18, 14, 4, '#5e4a57'); bar(c, -9, -7, 18, 11, 4, OR); dot(c, 0, -2, 2.4, INK); };
  game.draw = (c, t) => {
    const m = g.m, { y0 } = view, p = g.pep; decor(c, t); net(c); counter(c);
    const X = 200 + m.off, sy = TOP + g.y - SEAT, B0 = m.beams[0], cut = g.ph === 'fin';
    line(c, INK, 4, X, y0 - 20, X, B0.y); for (const s of [-1, 1]) line(c, INK, 2, X + s * 20, y0 - 20, X + s * 20, sy + 19); bar(c, X - 25, sy + 17, 50, 7, 3.5, INK); bar(c, X - 25, sy + 16, 50, 5, 2.5, OR);
    bar(c, X - 46, starY() - 15, 92, 32, 16, INK); for (let i = 0; i < 3; i++) star(c, starX(i), starY() + 1, 11.5, i < g.stars ? OR : '#7a4050', i < g.stars && g.ph === 'bravo' ? Math.sin(t * 8 + i) * 0.3 : 0);
    if (g.mult > 1) label(c, '×' + g.mult, X + 68, starY() + 1, 21 + Math.sin(g.up * Math.PI) * 9, OR);
    for (const b of m.beams) for (const h of b.h) { if (cut) continue; const col = INK; line(c, h.fix ? '#5e4a57' : col, h.fix ? 4.5 : 2.6, h.x, h.y - 4, h.ex, h.ey);
      if (!h.sub && !h.o) { const hot = g.hand?.on === h, r = hot ? 15 + Math.sin(t * 14) * 2 : g.hand ? 11 + Math.sin(t * 6) * 1.2 : 9; dot(c, h.ex, h.ey + 7, r + 2.6, INK); dot(c, h.ex, h.ey + 7, r, hot ? OR : CREAM); dot(c, h.ex, h.ey + 7, r * 0.42, INK); } }
    for (const b of m.beams) { c.save(); if (cut && b.b) c.translate(0, g.t * g.t * 900); dial(c, b, t); beam(c, b, t); hub(c, b); c.restore(); }
    const hot = g.hand?.on; if (hot?.o) { c.strokeStyle = OR; c.lineWidth = 5; c.beginPath(); c.ellipse(hot.ex, hot.ey + 36 * m.k, 36 * m.k, 42 * m.k, 0, 0, TAU); c.stroke(); }
    for (const o of m.all) if (g.hand?.o !== o) { c.globalAlpha = hot?.o === o ? g.hand.alt ? 0.8 : 0.45 : 1; thing(c, o, t); } c.globalAlpha = 1;   // celui qui repartirait à l'étagère s'efface
    c.save(); c.translate(p.x, p.y); c.rotate(p.a); if (p.st !== 'glisse') line(c, INK, 3, -34, 9 - p.flap * 7, 34, 9 - p.flap * 7); pepin(c, { mood: p.mood, flap: p.flap, t }); c.restore();
    if (g.hand) thing(c, g.hand.o, t);
    if (cut) { label(c, 'Temps !', 200, 318, 40, OR); label(c, g.end[0], 200, 366, 27); label(c, g.end[1], 200, 400, 18, CREAM); }
    else if (g.say?.t > 0) { const u = g.say.t, k = u < 0.25 ? back(u / 0.25) : u > 2.3 ? Math.max(0.01, (2.6 - u) / 0.3) : 1; label(c, g.say.s, 200, FLOOR + 54, Math.min(19, 540 / g.say.s.length) * k, '#ffffff'); }
  };
  load(); g.y = 0; g.vy = 0; for (const b of g.m.beams) b.a = 0.4 * Math.tanh(b.T / 9); geo(0); for (const h of g.m.locks) { h.o.x = h.ex; h.o.y = h.ey; } acrobat(0);
  if (!env.n) for (const o of g.m.objs) { o.oy = NET - FLOOR; o.y += o.oy; }   // au tout premier essai, la consigne couvre l'étagère : les objets attendent sur le filet
  game.hint = mid(g.m.objs[0]);
  return game;
}
