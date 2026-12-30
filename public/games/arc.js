// Vent solaire : tir à l'arc entre îlots. Un soleil souffle de travers, on lit le vent et on vise à côté. 75 secondes.
import { W, TAU, STEP, clamp, lerp, back, ease, light, dark, mix, label, nf } from '../core.js';
import { pepin, octave } from '../perso.js';

const DUR = 75, PULL = 120, MORT = 14, TEND = 0.2;                              // recul du doigt : plein arc, zone morte, temps pour tendre la corde
const V0 = 190, V1 = 450, G = 330, VENT = 84;                       // vitesse de départ, chute, poussée d'un cran de vent
const NEZ = 34, OR_ = 0.3;                                          // pointe de la flèche au départ ; zone dorée (part du rayon)
export const vit = p => V0 + V1 * p;
const D = Math.PI / 180, mod = (a, n) => (a % n + n) % n;

/* ---------- Règles pures, partagées avec les robots ---------- */
// Un tableau `o` : k (genre), c [x, y] le but, dans le repère de l'archer, r son rayon, n l'angle vers lequel regarde la cible, vents [[angle, force]...], raf (rafales)
export function off(o, T) {                                          // ce qui bouge, bouge pour la physique et pour l'image
  if (o.k === 'fuite') { const q = (1 - Math.cos(T * TAU / o.per)) / 2 * o.fuit; return [Math.cos(o.dir) * q, Math.sin(o.dir) * q]; }
  if (o.k === 'pomme') return [Math.sin(T * 1.5) * o.pas, -Math.abs(Math.sin(T * 3)) * o.pas * 0.12];
  if (o.k === 'piano') return [Math.sin(T * 1.7) * o.pas, 0];
  if (o.k === 'ballons') return [Math.sin(T * 1.2) * 4, Math.sin(T * 1.9) * 3];
  return [0, 0];
}
export const souffle = (o, T) => o.raf ? 0.55 + 0.45 * Math.sin(T * TAU / 2.6 + 1.2) : 1;
export const marche = (o, T) => Math.sin(T * 1.25 + o.ph) * 50;      // Octave fait les cent pas sous le piano
export const fleche = (a, p) => ({ x: Math.cos(a) * NEZ, y: Math.sin(a) * NEZ, vx: Math.cos(a) * vit(p), vy: Math.sin(a) * vit(p), t: 0, pop: 0, pops: [], q: 0, pres: 1e9, px: 0, py: 0 });
// Avance d'un pas. Renvoie 0 en vol, sinon ce que la pointe a touché : but, dos, octave, bois, sol, lune, vide, rate (elle ne peut plus toucher).
export function pas(b, o, v, T) {
  const f = VENT * v[1] * souffle(o, T), x0 = b.x, y0 = b.y, [ox, oy] = off(o, T), cx = o.c[0] + ox, cy = o.c[1] + oy;
  b.vx += Math.cos(v[0]) * f * STEP; b.vy += (G + Math.sin(v[0]) * f) * STEP; b.x += b.vx * STEP; b.y += b.vy * STEP; b.t += STEP;
  const x = b.x, y = b.y, V = Math.hypot(b.vx, b.vy), d = Math.hypot(x - cx, y - cy);
  if (d < b.pres) { b.pres = d; b.px = x - cx; b.py = y - cy; }
  if (o.roc && Math.hypot(x - o.roc[0], y - o.roc[1]) < o.roc[2] + 2) return 'roc';
  if (o.k === 'ronde' || o.k === 'fuite' || o.k === 'puits') {
    const nx = Math.cos(o.n), ny = Math.sin(o.n), d0 = (x0 - cx) * nx + (y0 - cy) * ny, d1 = (x - cx) * nx + (y - cy) * ny;
    if (d0 * d1 <= 0 && d0 !== d1) { const k = d0 / (d0 - d1), u = (x0 + (x - x0) * k - cx) * -ny + (y0 + (y - y0) * k - cy) * nx; if (Math.abs(u) <= o.r + 2) { b.q = Math.min(1, Math.abs(u) / o.r); b.x = x0 + (x - x0) * k; b.y = y0 + (y - y0) * k; return d0 > 0 ? 'but' : 'dos'; } }
    if (o.k === 'puits') { const e = Math.abs(Math.abs(x - cx) - o.r - 8); if (e < 7 && y > cy - o.mur && y < cy + 14) return 'sol'; }
  } else if (o.k === 'pomme') {
    if (d < o.r + 2) { b.q = Math.min(1, Math.abs((cx - x) * b.vy - (cy - y) * b.vx) / V / o.r); return 'but'; }
    if (((x - cx) / 25) ** 2 + ((y - cy - 21 - o.r) / 24) ** 2 < 1) return 'octave';
  } else if (o.k === 'ballons') {
    o.b.forEach((q, i) => { if (!b.pops.includes(i) && Math.hypot(x - cx - q[0], y - cy - q[1]) < o.r + 2) { b.pops.push(i); b.pop++; b.neuf = i; } });
  } else if (o.k === 'piano') {
    if (((x - cx) / 48) ** 2 + ((y - o.haut + 26) / 23) ** 2 < 1) return 'toile';
    if ((x0 - cx) * (x - cx) <= 0 && y > o.haut && y < cy + o.r) { b.q = Math.min(1, Math.abs(y - cy) / o.r); return 'but'; }
    if (Math.abs(x - cx) < 36 && y > cy + o.r && y < cy + o.r + 50) return 'bois';
    if (((x - o.sol[0] - marche(o, T)) / 25) ** 2 + ((y - o.sol[1] + 28) / 24) ** 2 < 1) return 'octave';
  }
  if (((x - o.sol[0]) / o.sol[2]) ** 2 + ((y - o.sol[1] - 10) / 15) ** 2 < 1) return 'sol';
  if (b.t > 0.08 && Math.hypot(x + 4, y - 90) < 60) return 'lune';
  if (b.t > 0.15 && b.vx * (cx - x) + b.vy * (cy - y) < 0 && d > (o.k === 'ballons' ? 95 : 70) && (b.vy > 0 || y < cy)) return b.pop ? 'but' : 'rate';
  return b.t > 3 ? 'vide' : 0;
}
export function essai(o, a, p, T, k = 0, vent) {                     // tire à blanc ; `vent` remplace le vrai vent (un robot qui le lit mal)
  const b = fleche(a, p); let r; while (!(r = pas(b, o, vent || o.vents[k], T + b.t))); return { r, q: b.q, pop: b.pop, t: b.t, b };
}
// Ce que vaut une touche, avant distance et série. Partout dans l'or, au moins 90 % du maximum.
export const valeur = (o, b) => (o.k === 'puits' || o.roc ? 2.6 : o.k === 'pomme' ? 1.6 : 1) * (o.k === 'ballons' ? [0, 30, 65, 120, 200, 280, 340, 400][b.pop] : b.q < OR_ ? 200 - 20 * b.q / OR_ : lerp(100, 20, (b.q - OR_) / (1 - OR_)));
export const loin = (o, T) => { const [x, y] = off(o, T); return clamp(Math.hypot(o.c[0] + x, o.c[1] + y) / 270, 0.8, 1.5); };
export const TARIF = [1, 0.7, 0.45];                                // une cible touchée du premier coup vaut plus
export const centre = (o, b) => o.k === 'ballons' ? b.pop >= 3 : b.q < OR_;

// Compte les durées de vol qui mettent une flèche au centre avec ce vent. Sert à écarter les vents injouables sans rien simuler.
export function jouable(o, v) {
  const f = VENT * v[1] * (o.raf ? 0.6 : 1), ax = Math.cos(v[0]) * f, ay = G + Math.sin(v[0]) * f; let n = 0;
  for (let T = 0.25; T < 2.3; T += 0.075) {
    const m = off(o, o.per / 2), d = Math.hypot(...o.c), q = 1 - NEZ / d, x = (o.c[0] + (m[0] || 0)) * q, y = (o.c[1] + (m[1] || 0)) * q, vx = x / T - ax * T / 2, vy = y / T - ay * T / 2, V = Math.hypot(vx, vy); if (V < 205 || V > 600) continue;
    const X0 = vx / V * NEZ, Y0 = vy / V * NEZ;
    if (o.k === 'puits') { const h = vy + ay * T; if (h <= 0 || Math.abs(vx + ax * T) / h * o.mur > o.r * 0.75) continue; }
    if (o.roc) { let ok = true; for (let t = 0; t < T; t += T / 14) if (Math.hypot(X0 + vx * t + ax * t * t / 2 - o.roc[0], Y0 + vy * t + ay * t * t / 2 - o.roc[1]) < o.roc[2] + 13) ok = false; if (!ok) continue; }
    n++;
  }
  return n;
}

/* ---------- Les tableaux du jour ---------- */
export function tableaux(R) {
  const l = [], vus = {}, h0 = R(), sac = () => R.shuffle(['ronde', 'puits', 'ballons', 'pomme', 'fuite', 'piano', 'roc']), suite = ['ronde', 'ronde', 'pomme', 'ballons', 'piano', 'puits', 'fuite']; while (suite.length < 56) suite.push(...sac());
  suite.forEach((k, i) => {
    const garde = k === 'roc', h = (h0 + i * 0.618) % 1; if (garde) k = 'ronde'; const nb = vus[k] = (vus[k] || 0) + 1;   // hasard bien étalé : chaque jour a sa part de tirs hauts et de tirs plats
    const lv = clamp(i / 20, 0, 1), s = i ? lerp(1.14, 0.78, lv) : 1.25, o = { k, i, s, pas: 0, ph: R() * 6.28, raf: i > 7 && i % 3 === 2, seed: R.int(1, 999) };
    const [e0, e1] = { ronde: [-64, -14], fuite: [-58, -22], ballons: [-60, -24], pomme: [-32, -4], puits: [-6, 5], piano: [-32, -18] }[k], e = (garde ? lerp(-36, -14, h) : i ? lerp(e0, e1, h) : -42) * D;
    o.ax = i ? 78 : 92; o.ay = Math.round(lerp(400, 548, clamp(-e / D / 42, 0, 1))) + (k === 'puits' ? 40 : 0) - (i ? 0 : 50);
    const L = Math.min(({ piano: 246, ronde: 236 }[k] || 262) / Math.cos(e), (o.ay - 205) / Math.max(0.01, -Math.sin(e))) * (i ? R.range(0.92, 1) : 0.74) / s;
    o.dir = e; o.c = [Math.cos(e) * L, Math.sin(e) * L]; o.r = { ronde: 30, fuite: 30, ballons: 15, pomme: nb < 3 ? 17 : 14, puits: 35, piano: nb < 2 ? 46 : 30 }[k] * (i ? k === 'puits' && i < 7 ? 1.2 : 1 : 1.55); o.n = e + Math.PI;
    const [x, y] = o.c;
    if (k === 'ronde' || k === 'fuite') o.sol = [x + Math.cos(e) * 46 + 16, y + 34, 40];
    if (garde) { o.roc = [x * 0.52, y * 0.52, 24]; o.ay += 20; }
    if (k === 'fuite') { o.fuit = L * 0.4; o.per = lerp(5.2, 3.8, lv); o.c = [x * 0.6, y * 0.6]; o.sol = [9e3, 0, 1]; }
    if (k === 'puits') { o.n = -Math.PI / 2; o.mur = i < 7 ? 17 : lerp(22, 32, lv); o.sol = [x, y + 22, o.r + 27]; }
    if (k === 'pomme') { o.pas = i < 8 ? 0 : 16; o.sol = [x, y + 59 + o.r, 50]; }
    if (k === 'ballons') { const a = e + R.range(-14, 14) * D, z = R() < 0.5 ? 1 : -1; o.b = [-2, -1, 0, 1, 2].map(j => [Math.cos(a) * j * 29, Math.sin(a) * j * 29 + j * j * 1.5]); for (const j of [-1, 1]) o.b.push([Math.cos(a) * j * 15 - Math.sin(a) * 27 * z, Math.sin(a) * j * 15 + Math.cos(a) * 27 * z]); o.sol = [9e3, 0, 1]; }
    if (k === 'piano') { o.haut = Math.max((196 - o.ay) / s, nb < 2 ? -1e9 : y - o.r - 12); o.pas = i < 8 ? 0 : 12; o.sol = [x, (600 - o.ay) / s, 74]; }
    // Le vent prend toujours la flèche par le travers : dans l'axe du tir, il ne changerait rien.
    const F = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : i < 11 ? 3 : i < 17 ? 4 : 5, sens = R() < 0.5 ? 1 : -1, z = R() < 0.5 ? 15 : -15, max = k === 'puits' ? (i < 7 ? 1 : 3) : garde ? 3 : 6, mini = garde ? 6 : 5;
    let v = [k === 'puits' ? (sens > 0 ? 0 : 180) + R.int(-1, 1) * 15 : Math.round((e / D + 90 * sens + R.range(-32, 32)) / 15) * 15, F && clamp(Math.min(k === 'puits' ? (i < 7 ? 1 : 2) : max, F) + (F > 1 ? [0, 1, -1][i % 3] : 0), 1, max)];
    const ok = ([a, f]) => f > 0 && f <= max && jouable(o, [a * D, f]) >= mini;
    for (let j = 0; F && !ok(v) && j < 12; j++) v = v[1] > 2 ? [v[0], v[1] - 1] : [v[0] + 45, v[1]];
    // Entre deux flèches sur la même cible, le vent ne bouge que d'un cran : la correction du dernier raté reste bonne.
    const v2 = i && [[v[0], v[1] + 1], [v[0], v[1] - 1], [v[0] + z, v[1]], [v[0] - z, v[1]]].find(ok) || v, v3 = i && [[v2[0] + z, v2[1]], [v2[0] - z, v2[1]], [v2[0], v2[1] - 1]].find(ok) || v2;
    o.vents = [v, v2, v3].map(([a, f]) => [a * D, f]);
    l.push(o);
  });
  return l;
}

/* ---------- Dessin ---------- */
const INK = '#1b1035', WH = '#ffffff', ROUGE = '#e0245e', OR = '#ffd23f', VI = '#7440d8', TEAL = '#1fb5a0', ROC = '#a24b7f', ROC2 = '#74305f', BOIS = '#c9773a', BL = '#2f7df6', CREME = '#fff3dc';
const el = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
const re = (c, x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const po = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const li = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const BALLON = [ROUGE, OR, BL, TEAL, VI, '#ff8a2b', '#ffffff'];

export function create(env) {
  const { rng: R, fx, snd, pal, view } = env, L = tableaux(R);
  const g = { i: 0, o: L[0], phase: 'vise', t: 0, T: 0, k: 0, w: 0, b: null, score: 0, serie: 0, best: 0, centres: 0, touches: 0, faits: 0, aie: 0, concerts: 0, enfilades: 0, fautes: {}, over: false, endT: 0, vise: null, tirs: 0, L, essai, res: null };
  const A = g.A = { x: L[0].ax, y: L[0].ay, s: L[0].s };
  let u = 0, attente = 0, dit = null, lastS = 99, tenue = 0, cran = 0, gong = 0, trace = [], vieille = null, morte = null, lache = 9, sens = -0.7, humeur = 'ok', humT = 0, dT = 0, cam = 0, prevO = null, fige = 0, change = 0, gonfle = 0, forceAvant = 0;
  const vent = () => g.o.vents[g.w], Wv = { x: 0, y: 0, f: 0 };
  const X = x => A.x + x * A.s, Y = y => A.y + y * A.s;
  const libre = g.libre = () => g.phase === 'vise';
  const dire = (s, col = WH) => { dit = { s, col, t: 0 }; };
  const mult = () => (1 + Math.min(10, g.serie) * 0.15) * TARIF[g.k];
  const moral = (m, t) => { humeur = m; humT = t; };
  const plus = (n, x, y, col = WH, z = 20) => { n = Math.round(n); g.score = Math.max(0, g.score + n); env.score(g.score); fx.text(clamp(x, 56, 344), Math.max(170, y), (n < 0 ? '−' : '+') + nf(Math.abs(n)), col, z, 0.95); };
  const tremble = p => { const h = (p > 0.93 ? 1.2 : 0) + Math.max(0, tenue - 1.7); return h <= 0 ? 0 : Math.min(1, h / 1.6) * 4.2 * D * (Math.sin(tenue * 43) * 0.7 + Math.sin(tenue * 27) * 0.5); };
  function tir() {
    const w = g.vise; if (!w) return null; const dx = w.x0 - w.x, dy = w.y0 - w.y, l = Math.hypot(dx, dy); if (l < MORT) return null;
    const p = clamp((l - MORT) / (PULL - MORT), 0, 1); return { a: Math.atan2(dy, dx) + tremble(p), p };
  }

  /* ---------- Coups ---------- */
  function part(a, p) {
    g.b = fleche(a, p); g.b.a0 = a; g.phase = 'vol'; g.tirs++; g.res = null; vieille = null; trace = []; lache = 0; sens = a; tenue = 0; forceAvant = p;
    snd.tone(210 + p * 190, 0.13, { type: 'triangle', v: 0.2, to: 90 }); snd.noise(0.22, { v: 0.05 + p * 0.07, f: 1400 + p * 1400, to: 600 }); env.vib(10);
  }
  function plante(on) {                                              // la ventouse colle et vibre
    const b = g.b, [ox, oy] = on === 'sol' || on === 'lune' || on === 'roc' ? [0, 0] : off(g.o, g.T); (g.o.colle ||= []).push({ x: b.x - ox, y: b.y - oy, a: Math.atan2(b.vy, b.vx), t: 0, on, gr: on === 'lune' });
    snd.tone(130, 0.1, { v: 0.2, to: 70 }); for (let i = 0; i < 5; i++) snd.tone(i % 2 ? 250 : 330, 0.06, { type: 'triangle', v: 0.09 * (1 - i / 6), at: 0.03 + i * 0.045 });
  }
  function fini(ok, delai) { g.phase = 'fin'; u = 0; attente = delai; vieille = trace; g.b = null; g.gagne = ok; if (ok) g.faits++; }
  function serie(bon) { if (!bon) g.serie >>= 1; else { g.serie++; g.centres++; g.best = Math.max(g.best, g.serie); } }
  function touche() {
    const o = g.o, b = g.b, x = X(b.x), y = Y(b.y), bon = centre(o, b), val = valeur(o, b) * loin(o, g.T), m = mult(); g.touches++;
    serie(bon); plus(val * m, x, y - 58, bon ? '#ffe27a' : WH, bon ? 26 : 19);
    const n = Math.min(8, g.serie);
    if (o.k !== 'ballons' && o.k !== 'piano') {
      plante('but'); const mm = Math.round(b.q * o.r); if (o.k !== 'pomme') fx.text(clamp(x, 56, 344), Math.max(196, y - 32), mm ? mm + ' mm' : 'pile !', WH, 14, 0.95);
      if (bon) dire(o.k === 'puits' ? 'En cloche !' : o.roc ? 'Bien contourné !' : mm < 1 ? 'Pile au milieu !' : g.serie > 2 ? `${g.serie} centres de suite !` : 'Plein centre !', '#ffe27a');
    }
    if (bon) { [0, 2, 4].forEach((k, i) => snd.note(k + n, { at: 0.03 + i * 0.05 })); fx.ring(x, y, WH, 8, 70, 0.4, 9); fx.burst(x, y, [OR, ROUGE, WH, TEAL], 22, { sp: 240, r: 4.4, up: 90, g: 420, life: 0.8 }); fx.freeze(0.05); fx.shake(4); env.vib([15, 25, 30]); moral('joie', 0.9); }
    else { snd.note(2 + n); fx.ring(x, y, WH, 6, 34, 0.3, 5); fx.burst(x, y, [WH, OR], 8, { sp: 130, r: 3 }); env.vib(12); }
    if (o.k === 'pomme') { o.pris = 0.001; dire(bon ? 'En plein cœur !' : 'Pomme !', '#ffe27a'); fx.burst(x, y, ['#ff4d4d', CREME, TEAL], 16, { sp: 220, r: 4, up: 60 }); return fini(true, 0.5); }
    if (o.k === 'piano') {
      o.coupe = 0.001; o.x0 = off(o, g.T)[0] + o.c[0]; o.chute = Math.sqrt(2 * Math.max(20, o.sol[1] - 50 - o.c[1] - o.r) / 1500);
      snd.tone(900, 0.07, { type: 'square', v: 0.05, to: 300 }); snd.tone(1300, o.chute, { v: 0.12, to: 180, at: 0.05 }); return fini(true, o.chute + 0.85);
    }
    if (o.k === 'ballons') { if (b.pop >= 5) { g.enfilades++; env.feat?.(); dire(`Brochette de ${b.pop} !`, '#ffe27a'); snd.good(); } else if (bon) dire(`${b.pop} d’un coup !`, '#ffe27a'); return fini(true, 0.42); }
    fini(true, 0.36);
  }
  function rate(r) {
    const o = g.o, b = g.b, v = vent(), f = v[1] * souffle(o, g.T), w = b.px * Math.cos(v[0]) + b.py * Math.sin(v[0]), d = Math.max(1, b.pres);
    g.serie >>= 1; g.derniereFaute = r;
    if (r === 'octave') {
      g.aie++; plante('oct'); o.colere = 0.001; if (g.aie > 1) g.serie = 0; dire(['Aïe ! Pas moi !', 'Encore ?!', 'Tu le fais exprès ?'][Math.min(2, g.aie - 1)], '#ffb3c4'); plus(-100, X(b.x), Y(b.y) - 30, '#ff9db4', 24);
      snd.tone(170, 0.3, { type: 'square', v: 0.09, to: 560 }); snd.tone(640, 0.2, { type: 'square', v: 0.07, to: 200, at: 0.16 }); fx.burst(X(b.x), Y(b.y), [INK, VI], 18, { sp: 210, r: 6, up: 60 }); fx.shake(7); fx.freeze(0.06); env.vib([40, 40, 60]); moral('peur', 1.1); return fini(false, 0.95);
    }
    const vente = f > 0.6 && Math.abs(w) > d * 0.55, faute = r === 'roc' || r === 'bois' || r === 'toile' ? null : vente ? (w > 0 ? 'vent' : 'trop') : b.py > 0 ? 'bas' : 'haut'; if (faute) g.fautes[faute] = (g.fautes[faute] || 0) + 1;
    dire(r === 'dos' ? 'Par derrière !' : r === 'roc' ? 'Contourne la lune !' : r === 'bois' ? 'Plonk ! Vise la corde' : r === 'toile' ? 'Boing ! Vise la corde' : o.k === 'puits' && r === 'sol' && b.a0 > -0.7 ? 'Tire en cloche !' : r === 'vide' ? 'Perdue dans l’espace' : vente ? (w > 0 ? 'Le vent l’a poussée' : 'Trop compensé') : b.py > 0 ? 'Trop bas' : 'Trop haut');
    if (r === 'bois') [0, 1, 6].forEach((n, i) => snd.tone(196 * 2 ** (n / 12), 0.5, { type: 'triangle', v: 0.1, at: i * 0.03 }));
    if (r !== 'rate' && r !== 'vide') { plante(r); if (r === 'roc' || r === 'toile') snd.tone(420, 0.3, { type: 'triangle', v: 0.1, to: 150, at: 0.1 }); fx.burst(X(b.x), Y(b.y), r === 'roc' ? [BL, WH] : [ROC, TEAL], 7, { sp: 110, r: 3, up: 30 }); } else { snd.tone(330, 0.22, { type: 'triangle', v: 0.07, to: 170 }); morte = { ...b, t: 0 }; }
    moral('peur', 0.6); g.k++; if (g.k > 2) { g.k = 2; g.serie = 0; if (g.i > 6) plus(-30, X(o.c[0]), Y(o.c[1]) - 40, '#ff9db4', 17); snd.tone(300, 0.4, { type: 'triangle', v: 0.09, to: 120, at: 0.1 }); return fini(false, 0.8); }   // passé les sept premières, une cible manquée coûte : tirer à l'aveugle ne paie pas
    change = 0.6;                                                    // l'ancien vent reste affiché le temps de lire ce qui a raté
    g.phase = 'fin'; u = 0; attente = 0.22; vieille = trace; g.b = null; g.gagne = false; g.encore = true;
  }
  function suivant() {
    if (gong || g.i + 1 >= L.length) return finir();
    prevO = g.o; g.i++; g.o = L[g.i]; g.k = g.w = 0; g.T = 0; gonfle = 1; forceAvant = 0; g.phase = 'glisse'; u = 0; vieille = morte = null; snd.noise(0.4, { v: 0.09, f: 500, to: 1700 });
    if (g.o.raf && !L.slice(0, g.i).some(o => o.raf)) dire('Le vent respire !', '#ffe27a');
  }
  function finir() { g.over = true; g.phase = 'fini'; g.vise = null; dit = null; g.endT = 0; snd.tone(880, 0.3, { type: 'square', v: 0.05 }); snd.tone(660, 0.45, { type: 'square', v: 0.05, at: 0.26 }); env.end(2); }
  function fracas(o) {                                               // le piano arrive en bas
    const x = X(o.x0), y = Y(o.sol[1]) - 14, dx = o.x0 - o.sol[0] - marche(o, g.T); o.casse = 0.001; o.dessus = Math.abs(dx) < 26;
    snd.thud(0.4); [0, 1, 4, 6, 9, 11, 14, 17].forEach((n, i) => snd.tone(110 * 2 ** (n / 12), 0.9, { type: i % 2 ? 'triangle' : 'square', v: i % 2 ? 0.1 : 0.03, at: i * 0.018 })); snd.noise(0.35, { v: 0.16, f: 900, to: 300 });
    fx.burst(x, y, [WH, INK, WH, '#6b2f86'], 34, { sp: 330, r: 5, up: 190, g: 620, life: 1 }); fx.ring(x, y, WH, 20, 110, 0.4, 11); fx.shake(13); fx.freeze(0.07); env.vib([60, 30, 40]);
    if (o.dessus) { g.concerts++; o.fige = marche(o, g.T); dire('Concerto pour Octave !', '#ffe27a'); plus(400 * mult(), x, y - 70, '#ffe27a', 28); snd.good(); }
  }

  function update(dt) {
    g.T += dt; lache += dt; gonfle = Math.max(0, gonfle - dt * 2.4); if (dit && (dit.t += dt) > 1.15) dit = null; if (humT > 0 && (humT -= dt) <= 0) humeur = 'ok';
    for (const o of [g.o, prevO]) if (o) { for (const f of o.colle || []) f.t += dt; for (const k of ['coupe', 'casse', 'colere', 'pris']) if (o[k]) o[k] += dt; }
    if (g.vise) { const w = g.vise, k = 1 - Math.exp(-dt / 0.028); w.age += dt; w.x += (w.rx - w.x) * k; w.y += (w.ry - w.y) * k; }   // le tremblement du doigt qui se lève ne dévie pas le tir
    if (g.over) { const a = g.endT; g.endT += dt; if (a < 0.35 && g.endT >= 0.35) { snd.tone(120, 0.3, { v: 0.2, to: 400 }); fx.shake(6); } if (a < 0.7 && g.endT >= 0.7) (g.centres > 4 ? snd.win() : snd.good()); return; }
    g.t += dt; const s = Math.max(0, Math.ceil(DUR - g.t)); env.side(String(s), s <= 10); if (s <= 10 && s < lastS) { lastS = s; if (s) snd.tone(s < 4 ? 980 : 740, 0.08, { type: 'square', v: 0.04 }); }
    if (g.t >= DUR && !gong) { gong = 0.001; if (g.phase !== 'fin') dire('Dernière flèche !', '#ffe27a'); }
    if (gong && g.phase === 'vise') { const w = tir() || g.res; if ((gong += dt) > (w ? 2.6 : 1.5)) return w ? part(w.a, w.p) : finir(); }   // de quoi tirer une dernière fois
    if (g.w < g.k && (change -= dt) <= 0 && g.phase === 'vise' && !tir() && !g.res) { g.w++; change = 0.6; gonfle = 1; snd.noise(0.35, { v: 0.1, f: 500, to: 1500 }); }   // jamais pendant que l'arc est bandé
    if (morte && (morte.t += dt) < 1.2) { const v = vent(), f = VENT * v[1]; morte.vx += Math.cos(v[0]) * f * dt; morte.vy += (G + Math.sin(v[0]) * f) * dt; morte.x += morte.vx * dt; morte.y += morte.vy * dt; } else morte = null;
    if (g.phase === 'vise') { const w = tir(); if (w) { tenue += dt; const c = Math.floor(w.p * 7); if (c > cran) snd.tone(170 + c * 38, 0.04, { type: 'triangle', v: 0.05 }); cran = c; if (w.a) sens = w.a; } else { tenue = 0; cran = 0; } }
    if (g.res) { const r = g.res; r.min -= dt; if (libre()) { if (r.min <= 0) part(r.a, r.p); } else if ((r.t -= dt) <= 0) g.res = null; }
    if (g.phase === 'vol') {
      const b = g.b, n = b.pop, r = pas(b, g.o, vent(), g.T); if (trace.length < 200 && (trace.length === 0 || b.t * 40 > trace.length)) trace.push([b.x, b.y]);
      if (b.pop > n) { const q = g.o.b[b.neuf], [ox, oy] = off(g.o, g.T), x = X(g.o.c[0] + q[0] + ox), y = Y(g.o.c[1] + q[1] + oy); q.off = true; snd.pop(b.pop * 3); snd.noise(0.05, { v: 0.12, f: 2200 }); fx.burst(x, y, BALLON[b.neuf], 9, { sp: 190, r: 4 }); fx.ring(x, y, WH, 8, 30, 0.22, 4); fx.freeze(0.02); env.vib(8); }
      if (r === 'but') touche(); else if (r) rate(r);
    } else if (g.phase === 'fin') {
      u += dt; if (g.o.coupe && !g.o.casse && g.o.coupe >= g.o.chute) fracas(g.o);
      if (u >= attente) { if (g.encore) { g.encore = false; if (gong) return finir(); g.phase = 'vise'; u = 0; } else suivant(); }
    } else if (g.phase === 'glisse') {
      u += dt / 0.42; const e = u < 1 ? u * u * (3 - 2 * u) : 1, o = g.o; cam = g.i - 1 + e; A.x = lerp(prevO.ax, o.ax, e); A.y = lerp(prevO.ay, o.ay, e) - Math.sin(e * Math.PI) * 16; A.s = lerp(prevO.s, o.s, e);
      if (u >= 1) { A.x = o.ax; A.y = o.ay; A.s = o.s; cam = g.i; g.phase = 'vise'; prevO = null; }
    }
  }

  /* ---------- Décor ---------- */
  const NU = Array.from({ length: 30 }, (_, i) => ({ x: i * 137 % 400, y: i * 211 % 760, k: 0.6 + (i * 7 % 10) / 10, c: i % 5 === 0 }));
  const CIEL = [pal.bg, '#ffc56e', '#a3c9ff'];                       // trois ciels le long du voyage
  function nuage(c, x, y, k, col) { c.fillStyle = col; c.beginPath(); for (const [a, b, r] of [[-52, 4, 20], [-26, -10, 28], [8, -16, 34], [40, -4, 25], [62, 6, 16]]) { c.moveTo(x + a * k + r * k, y + b * k); c.arc(x + a * k, y + b * k, r * k, 0, TAU); } c.fill(); re(c, x - 72 * k, y, 150 * k, 24 * k, col, 12 * k); }
  function fond(c, t, dt) {
    const x0 = view.x0 - 14, x1 = view.x1 + 14, y0 = view.y0 - 14, y1 = view.y1 + 14, w = x1 - x0, h = y1 - y0;
    const j = Math.floor(cam / 6) % 3, k = clamp((cam % 6) - 5, 0, 1), BG = mix(CIEL[j], CIEL[(j + 1) % 3], Math.round(k * 12) / 12), LOIN = light(BG, 0.3), LOIN2 = dark(BG, 0.1), LOIN3 = dark(BG, 0.2);
    c.fillStyle = BG; c.fillRect(x0, y0, w, h);
    for (let i = 0; i < 22; i++) { const x = x0 + mod(i * 97 - cam * 12, w), y = y0 + i * 173 % h, r = 1.6 + i % 3 * 0.7, z = 1 + Math.sin(t * 2 + i) * 0.4; if (i % 4) el(c, x, y, r, r, LOIN); else po(c, LOIN, x - 7 * z, y, x, y - 1.8, x + 7 * z, y, x, y + 1.8), po(c, LOIN, x, y - 7 * z, x + 1.8, y, x, y + 7 * z, x - 1.8, y); }
    { const x = x0 + mod(330 - cam * 26, w + 340) - 170, y = 330; el(c, x, y, 104, 104, LOIN3); c.save(); c.clip(); el(c, x - 16, y - 18, 102, 102, LOIN2); for (const [a, b, r] of [[-40, -30, 18], [22, 12, 25], [-20, 50, 13], [52, -46, 11]]) { el(c, x + a, y + b, r, r * 0.86, LOIN3); } c.restore(); c.strokeStyle = LOIN; c.lineWidth = 9; c.beginPath(); c.ellipse(x, y, 154, 34, -0.3, -0.3, Math.PI + 0.3); c.stroke(); }
    for (let i = 0; i < 3; i++) nuage(c, x0 + mod(i * 240 + 60 - cam * 60 + t * (4 + i), w + 260) - 130, [250, 420, 600][i], [0.8, 1.05, 1.3][i], light(BG, 0.2 + i * 0.05));
    for (let i = 0; i < 2; i++) {                                    // éoliennes lointaines : elles tournent à la force du vent
      const x = x0 + mod(i * 290 + 210 - cam * 105, w + 160) - 80, y = [505, 645][i] + Math.sin(t * 0.8 + i * 2) * 4, k = 0.9 + i * 0.25, q = roue + i;
      po(c, LOIN3, x - 46 * k, y, x + 46 * k, y, x + 18 * k, y + 34 * k, x - 6 * k, y + 48 * k, x - 28 * k, y + 26 * k); el(c, x, y, 47 * k, 10 * k, light(TEAL, 0.35)); po(c, CREME, x - 3 * k, y, x + 3 * k, y, x + 1.6 * k, y - 58 * k, x - 1.6 * k, y - 58 * k);
      for (let j = 0; j < 3; j++) { const a = q + j * TAU / 3; po(c, WH, x, y - 58 * k, x + Math.cos(a + 0.22) * 14 * k, y - 58 * k + Math.sin(a + 0.22) * 14 * k, x + Math.cos(a) * 34 * k, y - 58 * k + Math.sin(a) * 34 * k); } el(c, x, y - 58 * k, 4 * k, 4 * k, ROUGE);
    }
    for (let j = 0; j < 2; j++) { c.fillStyle = [light(BG, 0.42), light(BG, 0.66)][j]; const Y0 = 706 + j * 42, q = 92 - j * 14; c.beginPath(); for (let i = -1; i < 7; i++) { const X0 = x0 + i * q - mod(cam * (130 + j * 70) - t * (6 + j * 5), q * 2), n = mod(i, 2); c.moveTo(X0 + 60, Y0 + 6); c.ellipse(X0, Y0 + n * 12 + Math.sin(t + i % 2 * 2) * 2, 62 - n * 8, 34 - n * 6, 0, 0, TAU); } c.rect(x0, Y0 + 6, w, y1 - Y0); c.fill(); }
    const f = Math.hypot(Wv.x, Wv.y), dx = f ? Wv.x / f : 1, dy = f ? Wv.y / f : 0; roue += (0.4 + f * 1.6) * dt * (Wv.x < 0 ? -1 : 1);
    c.lineCap = 'round';
    for (const p of NU) {                                            // filets de vent : leur sens, leur longueur et leur vitesse disent la force
      p.x = x0 + mod(p.x + Wv.x * p.k * 110 * dt - x0, w); p.y = y0 + mod(p.y + Wv.y * p.k * 110 * dt - y0, h); if (f < 0.2) continue; const l = f * 13 * p.k + 6, b = Math.sin(t * 2.4 + p.x * 0.02) * 5;
      c.globalAlpha = 0.3 + Math.min(0.5, f * 0.12); c.strokeStyle = WH; c.lineWidth = 1.6 + p.k; c.beginPath(); c.moveTo(p.x - dx * l, p.y - dy * l); c.quadraticCurveTo(p.x - dx * l * 0.5 - dy * b, p.y - dy * l * 0.5 + dx * b, p.x, p.y);
      if (p.c && f > 1.4) { const r = 5 + f; for (let i = 0; i < 9; i++) { const a = i * 0.62; c.lineTo(p.x + dx * Math.sin(a) * r * (1 - i / 12) + dy * (1 - Math.cos(a)) * r * 0.8, p.y + dy * Math.sin(a) * r * (1 - i / 12) - dx * (1 - Math.cos(a)) * r * 0.8); } } c.stroke();
    } c.globalAlpha = 1;
  }
  let roue = 0;
  function fanion(c, x, y, h, col, t) {                              // il suit le vrai vent, et pend quand il n'y en a pas
    const f = Math.hypot(Wv.x, Wv.y), a = Math.atan2(Wv.y * 1.2 + 1.1, Wv.x * 1.2 + 0.15), k = Math.min(1, 0.35 + f * 0.25), l = 27, ca = Math.cos(a), sa = Math.sin(a), pt = (u, v) => { const o = Math.sin(t * (6 + f * 2) - u * 5) * 4 * u * k; return [x + ca * l * u - sa * (v + o), y - h + sa * l * u + ca * (v + o)]; };
    li(c, INK, 4.4, x, y, x, y - h); li(c, WH, 2, x, y, x, y - h); po(c, dark(col, 0.25), ...pt(0, -5), ...pt(0.35, -6), ...pt(0.7, -4), ...pt(1.08, 1), ...pt(0.7, 6.5), ...pt(0.35, 9), ...pt(0, 9)); po(c, col, ...pt(0, -7), ...pt(0.35, -6), ...pt(0.7, -4), ...pt(1, 0), ...pt(0.7, 4), ...pt(0.35, 6), ...pt(0, 7)); el(c, x, y - h, 3, 3, OR);
  }
  function herbe(c, x, y, w, ry, t, n, s) { const b = clamp(Wv.x * 3.4, -14, 14), up = clamp(-Wv.y * 1.4, -5, 5); for (let i = 0; i < n; i++) { const q = (i + 0.5) / n * 2 - 1, X0 = x + q * w * 0.92, Y0 = y - Math.sqrt(1 - q * q * 0.84) * ry * 0.7 + (i * 7 % 5) * 0.7, h = 9 + (i * 13 + s) % 6 + up; li(c, i % 3 ? dark(TEAL, 0.16) : light(TEAL, 0.35), 2.6, X0, Y0 + 2, X0 + b * 0.35, Y0 - h * 0.6, X0 + b + Math.sin(t * (4 + Math.abs(Wv.x)) + i) * 1.6, Y0 - h + Math.abs(b) * 0.3); } }
  function ilot(c, x, y, w, t, s) {
    po(c, ROC2, x - w * 0.94, y + 2, x + w * 0.94, y + 2, x + w * 0.62, y + w * 0.42, x + w * 0.2, y + w * 0.72, x - w * 0.3, y + w * 0.6, x - w * 0.7, y + w * 0.32); po(c, ROC, x - w * 0.94, y + 2, x + w * 0.24, y + 2, x + w * 0.04, y + w * 0.46, x - w * 0.3, y + w * 0.6, x - w * 0.7, y + w * 0.32);
    po(c, light(ROC, 0.2), x - w * 0.66, y + 12, x - w * 0.3, y + 12, x - w * 0.38, y + w * 0.3, x - w * 0.56, y + w * 0.26); el(c, x, y + 4, w, 12, dark(TEAL, 0.3)); el(c, x, y, w, 12, TEAL); el(c, x - w * 0.16, y - 2.4, w * 0.72, 7, light(TEAL, 0.24)); herbe(c, x, y + 2, w, 12, t, Math.round(w / 6), s);
  }
  // Cible vue de trois quarts : la tranche, puis les anneaux. L'or est la zone qui paie.
  function cible(c, x, y, r, n, e = 0.34) { c.save(); c.translate(x, y); c.rotate(n); el(c, -5, 0, r * e, r + 1, dark(ROUGE, 0.45)); [[1.03, INK], [0.97, ROUGE], [0.76, WH], [0.53, ROUGE], [OR_ + 0.03, WH], [OR_, OR]].forEach(([k, col]) => el(c, 0, 0, r * e * k, r * k, col)); el(c, r * e * 0.2, 0, 1.5, 1.7, INK); c.restore(); }
  function trait(c, a, l = 40, k = 1) {                              // la flèche ventouse, pointe en (0,0)
    c.save(); c.rotate(a); li(c, INK, 5.6, -4, 0, -l, 0); li(c, CREME, 2.8, -4, 0, -l, 0); po(c, INK, -l + 9, 0, -l - 1, -8, -l - 9, -8, -l, 0, -l - 9, 8, -l - 1, 8); po(c, OR, -l + 6, -1.2, -l - 1, -6.4, -l - 6, -6.4, -l + 1, -1.2); po(c, '#ff9a2e', -l + 6, 1.2, -l - 1, 6.4, -l - 6, 6.4, -l + 1, 1.2);
    c.scale(k, 1 / k); po(c, INK, -9, -3.4, -3, -5.4, 1.4, -8, 1.4, 8, -3, 5.4, -9, 3.4); po(c, '#ff3b30', -7.6, -2.4, -3, -3.8, 0, -6, 0, 6, -3, 3.8, -7.6, 2.4); c.restore();
  }
  function collees(c, o, on, ox = 0, oy = 0) { for (const f of o.colle || []) if (on.includes(f.on)) { c.save(); c.translate(f.x + ox, f.y + oy); const v = Math.sin(f.t * 52) * 0.42 * Math.exp(-f.t * 5); trait(c, f.a + v, 40, 1 + Math.exp(-f.t * 12) * 0.5); c.restore(); } }
  function dormeuse(c, o, t) {                                       // petite lune qui dort en travers du tir : on passe au-dessus, ou le vent fait le tour
    const [x, y0, r] = o.roc, y = y0, f = (o.colle || []).find(f => f.on === 'roc'), z = f && f.t < 1.6, sq = f ? Math.sin(f.t * 34) * 0.14 * Math.exp(-f.t * 6) : Math.sin(t * 2) * 0.025; c.save(); c.translate(x, y); c.scale(1 + sq, 1 - sq); el(c, 0, 0, r + 2, r + 2, INK); el(c, 0, 0, r, r, dark(BL, 0.34)); el(c, -2.4, -2.6, r - 3.4, r - 3.4, BL); el(c, 10, -13, 5, 4, dark(BL, 0.2)); el(c, -13, 9, 4, 3.2, dark(BL, 0.2)); el(c, -9, -13, 4.4, 2.8, light(BL, 0.6), -0.6);
    if (z) { for (const s of [-1, 1]) { el(c, s * 8, -1, 5.4, 5.8, WH); el(c, s * 8 - 1.6, 0, 2.4, 2.6, INK); li(c, INK, 3, s * 13, -10, s * 4, -6); } el(c, 0, 11, 4, 3, INK); } else { for (const s of [-1, 1]) { c.strokeStyle = INK; c.lineWidth = 2.8; c.lineCap = 'round'; c.beginPath(); c.arc(s * 8, -2, 4.4, 0.3, Math.PI - 0.3); c.stroke(); } el(c, 0, 10, 2.4, 2 + Math.sin(t * 2), INK); }
    c.restore(); if (!z) for (let i = 0; i < 2; i++) { const u = (t * 0.45 + i * 0.5) % 1; c.globalAlpha = Math.sin(u * Math.PI); label(c, 'z', x + 18 + u * 16, y - 20 - u * 26, 11 + u * 7, WH); } c.globalAlpha = 1; collees(c, o, ['roc']);
  }
  function poulpe(c, o, x, y, t, face) {                             // y : le sol sous ses tentacules
    const vise = g.vise && o === g.o && !o.colere && !o.pris && !o.casse, m = o.colere ? 'grogne' : o.pris || o.dessus ? 'content' : vise ? 'effort' : 'grogne', sq = o.colere && o.colere < 0.5 ? Math.sin(o.colere * 40) * 0.16 * (1 - o.colere * 2) : 0; c.save(); c.translate(x, y - 27); if (o.colere) c.translate(Math.sin(t * 40) * 2 * Math.max(0, 1 - o.colere), 0); c.scale(0.6 * (1 + sq), 0.6 * (1 - sq)); octave(c, { mood: m, t, col: o.colere ? '#e02a4f' : VI, look: face }); c.restore();
  }
  const pomme = (c, x, y, r) => { el(c, x, y, r + 1.6, r + 1.2, INK); el(c, x, y, r, r * 0.96, '#c81e3a'); el(c, x - r * 0.12, y - r * 0.12, r * 0.84, r * 0.8, '#ff3d4e'); el(c, x - r * 0.42, y - r * 0.4, r * 0.22, r * 0.3, WH, 0.6); li(c, INK, 3, x, y - r * 0.8, x + 2, y - r * 1.5); el(c, x + 8, y - r * 1.35, 6, 3, TEAL, -0.5); };
  function pianoD(c, x, y, a, casse) {
    c.save(); c.translate(x, y); c.rotate(a); if (casse) c.scale(1.08, 0.72); re(c, -36, 0, 72, 48, INK, 5); re(c, -34, 2, 68, 44, '#6b2f86', 4); re(c, -34, 2, 68, 9, '#9a53b8', 4); re(c, -34, 38, 68, 8, '#45195c', 3); re(c, -30, 21, 60, 14, WH, 2); for (let i = 1; i < 9; i++) re(c, -30 + i * 6.7 - 0.6, 21, 1.2, 14, '#c9bfe0'); for (const i of [1, 2, 4, 5, 6, 8]) re(c, -30 + i * 6.7 - 2, 21, 4, 8, INK, 1); el(c, -15, 6.5, 2, 1.6, OR); el(c, 15, 6.5, 2, 1.6, OR); if (casse) { li(c, INK, 2.4, -8, 2, -2, 12, -9, 19); li(c, INK, 2.4, 20, 46, 15, 38); } c.restore();
  }
  function scene(c, o, t, T, dx) {
    c.save(); c.translate(o.ax + dx, o.ay); c.scale(o.s, o.s); const [mx, my] = off(o, o.fini ?? T), [x, y] = [o.c[0] + mx, o.c[1] + my], S = o.sol;
    if (o.k === 'ronde') { ilot(c, S[0], S[1], S[2], t, o.seed); li(c, INK, 9, S[0], S[1] - 2, x + Math.cos(o.dir) * 7, y + Math.sin(o.dir) * 7); li(c, BOIS, 5, S[0], S[1] - 2, x + Math.cos(o.dir) * 7, y + Math.sin(o.dir) * 7); fanion(c, S[0] + 20, S[1] - 2, 42, OR, t); cible(c, x, y, o.r, o.n); collees(c, o, ['but', 'dos', 'sol']); if (o.roc) dormeuse(c, o, t); }
    if (o.k === 'fuite') {                                           // elle fuit sur une petite fusée, puis revient
      const v = Math.sin(T * TAU / o.per); c.save(); c.translate(x, y); c.rotate(o.dir); const l = 15 + Math.max(0, v) * 14 + Math.sin(t * 50) * 3; po(c, '#ff8a2b', 6, -20, 6 - l, -26, 6, -31); po(c, '#ff8a2b', 6, 20, 6 - l, 26, 6, 31); po(c, OR, 6, -22, 6 - l * 0.55, -26, 6, -29); po(c, OR, 6, 22, 6 - l * 0.55, 26, 6, 29);
      for (const s of [-1, 1]) { re(c, 3, s * 26 - 8, 30, 16, INK, 8); re(c, 5, s * 26 - 6, 26, 12, BL, 6); re(c, 8, s * 26 - 5, 14, 3.6, light(BL, 0.5), 2); } li(c, INK, 9, 10, -20, 10, 20); li(c, BOIS, 5, 10, -20, 10, 20); c.restore(); cible(c, x, y, o.r, o.n); collees(c, o, ['but', 'dos'], mx, my);
    }
    if (o.k === 'puits') {                                           // cible couchée au fond d'une cheminée : il faut tomber dedans
      const h = o.mur, r = o.r; po(c, ROC2, x - r - 24, y + 24, x - r - 15, y - h, x + r + 15, y - h, x + r + 24, y + 24); ilot(c, S[0], S[1], S[2], t, o.seed); po(c, dark(ROC2, 0.45), x - r - 2, y - h, x + r + 2, y - h, x + r + 2, y + 12, x - r - 2, y + 12); el(c, x, y - h, r + 9, 6, dark(ROC2, 0.6)); cible(c, x, y + 1, r, o.n, 0.3); collees(c, o, ['but', 'dos']);
      for (const s of [-1, 1]) { po(c, s < 0 ? ROC : ROC2, x + s * (r + 1), y - h, x + s * (r + 15), y - h, x + s * (r + 25), y + 26, x + s * (r + 1), y + 26); re(c, x + s * (r + 8) - 10, y - h - 5, 20, 9, s < 0 ? light(ROC, 0.3) : light(ROC2, 0.2), 4); } po(c, dark(ROC2, 0.1), x - r - 1, y + 13, x + r + 1, y + 13, x + r + 1, y + 26, x - r - 1, y + 26); collees(c, o, ['sol']); fanion(c, x + r + 9, y - h - 2, 34, OR, t);
      if (o === g.o && g.phase === 'vise') { const q = y - h - 34 + Math.abs(Math.sin(t * 4)) * 9; for (const [cc, e] of [[INK, 9], [WH, 4.6]]) li(c, cc, e, x - 11, q - 9, x, q, x + 11, q - 9); }   // on entre par le haut
    }
    if (o.k === 'pomme') { ilot(c, S[0], S[1], S[2], t, o.seed); fanion(c, S[0] + 40, S[1], 36, ROUGE, t); const sad = o.colere ? Math.min(1, o.colere * 2.4) : 0; poulpe(c, o, x, y + 57 + o.r - (o.pris ? Math.abs(Math.sin(t * 9)) * 9 : 0), t, -1); if (!o.pris) pomme(c, x + sad * 34, y + 1 - Math.sin(sad * Math.PI) * 24 + sad * 58, o.r); else { pomme(c, x + o.pris * 170, y - o.pris * 120 + o.pris * o.pris * 330, o.r); } collees(c, o, ['oct', 'sol']); if (o.pris) { c.save(); c.translate(o.pris * 170 + mx, -o.pris * 120 + o.pris * o.pris * 330); collees(c, o, ['but']); c.restore(); } }
    if (o.k === 'ballons') {
      const fin = o === g.o && g.phase === 'fin' && g.gagne || o !== g.o, k = fin ? (o.vol = (o.vol || 0) + dT) : 0, base = [x + clamp(Wv.x * -4, -18, 18), y + 96]; if (!fin) for (const [i, q] of o.b.entries()) if (!q.off) li(c, INK, 1.6, x + q[0], y + q[1] + 14, (x + q[0] + base[0]) / 2, y + 62, ...base);
      const B = base[1] + k * k * 700; re(c, base[0] - 14, B - 2, 28, 22, INK, 4); re(c, base[0] - 12, B, 24, 18, BOIS, 3); re(c, base[0] - 12, B + 6, 24, 3, dark(BOIS, 0.3)); re(c, base[0] - 3, B, 6, 18, dark(BOIS, 0.2));
      o.b.forEach((q, i) => { if (q.off) return; const X0 = x + q[0] + Wv.x * k * 26, Y0 = y + q[1] - k * k * 420 + Math.sin(t * 3 + i) * 1.4; po(c, INK, X0 - 5, Y0 + 20, X0, Y0 + 13, X0 + 5, Y0 + 20); el(c, X0, Y0, 16.4, 17.4, INK); el(c, X0, Y0, 14.8, 15.8, dark(BALLON[i], 0.22)); el(c, X0 - 1.6, Y0 - 1.8, 12.6, 13.4, BALLON[i]); el(c, X0 - 6, Y0 - 7, 2.8, 4, i === 6 ? '#e4dcf5' : WH, 0.6); });
    }
    if (o.k === 'piano') {
      const top = o.haut, m = marche(o, o.dessus ? 0 : T), ch = o.coupe ? Math.min(o.coupe, o.chute) : 0, yp = o.c[1] + o.r + ch * ch * 750, px = o.coupe ? o.x0 : x, sx = S[0] + (o.dessus ? o.fige : marche(o, T)), a = o.casse ? 0.12 : o.coupe ? ch * 0.3 : -my;
      ilot(c, S[0], S[1], S[2], t, o.seed); fanion(c, S[0] + 62, S[1], 36, TEAL, t); if (!o.dessus) poulpe(c, o, sx, S[1] + 2 - (o.casse ? Math.abs(Math.sin(t * 16)) * 12 : 0), t, o.coupe ? 0 : -1);
      el(c, x, top - 26, 50, 25, INK); el(c, x, top - 26, 47.6, 22.6, dark(ROUGE, 0.25)); c.save(); c.beginPath(); c.ellipse(x, top - 26, 47.6, 22.6, 0, 0, TAU); c.clip(); el(c, x - 4, top - 31, 46, 21, ROUGE); for (const s of [-24, 14]) re(c, x + s, top - 52, 13, 60, WH); el(c, x - 24, top - 38, 9, 3.4, light(ROUGE, 0.6), -0.3); c.restore(); re(c, x - 13, top - 4, 26, 10, INK, 4); re(c, x - 11, top - 3, 22, 7, BOIS, 3);
      const yk = y, bas = o.c[1] + o.r; if (!o.coupe) { li(c, INK, 6, x, top + 4, x, bas); li(c, CREME, 3, x, top + 4, x, bas); el(c, x, yk, 9.5, 11, INK); el(c, x, yk, 7.6, 9, ROUGE); el(c, x, yk, 5, 5.6, OR); } else { li(c, INK, 5, x, top + 4, x + Math.sin(t * 14) * 7, lerp(top, yk, 0.6)); li(c, CREME, 2.4, x, top + 4, x + Math.sin(t * 14) * 7, lerp(top, yk, 0.6)); }
      const yb = o.casse ? S[1] - 38 : Math.min(yp, S[1] - 48); if (o.dessus) { const z = back(clamp((o.casse - 0.18) / 0.25, 0, 1)); pianoD(c, px, yb + 4, a, true); if (z > 0) { c.save(); c.translate(px, yb - 10 * z); c.scale(z, z); poulpe(c, { dessus: 1 }, 0, 20, t, 0); re(c, -15, 2, 30, 13, INK, 4); re(c, -13, 4, 26, 9, WH, 2); for (let i = 1; i < 5; i++) re(c, -13 + i * 5.2 - 1.3, 4, 2.6, 5, INK); c.restore(); } } else pianoD(c, px, yb, a, !!o.casse);
      collees(c, o, ['bois', 'toile'], mx, my); collees(c, o, ['sol']); collees(c, o, ['oct']);
    }
    c.restore();
  }

  /* ---------- Pépin ---------- */
  function archer(c, t, w) {
    const p = w ? w.p : 0, a = w ? w.a : sens, s = A.s, ga = Math.cos(a) < 0 ? -1 : 1, aa = ga < 0 ? Math.PI - a : a, ca = Math.cos(aa), sa = Math.sin(aa); c.save(); c.translate(A.x, A.y); c.scale(s, s);
    c.save(); c.translate(0, -8); c.beginPath(); c.arc(-4, 98, 62, 0, TAU); c.fillStyle = ROC2; c.fill(); c.clip(); el(c, -14, 88, 60, 60, ROC); for (const [x, y, r] of [[-34, 84, 10], [8, 104, 14], [-20, 126, 8], [34, 76, 7]]) { el(c, x, y, r, r * 0.8, dark(ROC, 0.22)); el(c, x + 1.5, y + 2, r * 0.8, r * 0.6, ROC2); } c.strokeStyle = TEAL; c.lineWidth = 17; c.beginPath(); c.arc(-4, 98, 61, -2.5, -0.64); c.stroke(); c.strokeStyle = light(TEAL, 0.24); c.lineWidth = 5; c.beginPath(); c.arc(-4, 98, 59, -2.4, -1.2); c.stroke(); c.restore();
    if (w || forceAvant && g.phase === 'vise') {                       // cadran de force sur la lune ; le trait clair rappelle le tir raté
      const an = q => (-155 + q * 130) * D, arc = (col, lw, q0, q1, cap = 'round') => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = cap; c.beginPath(); c.arc(-4, 98, 43, an(q0), an(q1)); c.stroke(); };
      arc(INK, 15, 0, 1); arc('#e0245e', 9, 0.93, 1); arc('#5b3a78', 9, 0, 0.93, 'butt'); if (p > 0.01) arc(p > 0.93 ? '#ff9db4' : OR, 9, 0, p);
      for (const [q, col, l] of [[0.93, INK, 4.5], [forceAvant, WH, 9]]) if (q) { const a = an(q); li(c, col, 2.6, -4 + Math.cos(a) * (43 - l), 98 + Math.sin(a) * (43 - l), -4 + Math.cos(a) * (43 + l), 98 + Math.sin(a) * (43 + l)); }
      if (w) label(c, String(Math.round(p * 100)), -4, 84, 17, p > 0.93 ? '#ff9db4' : WH);
    }
    herbe(c, -4, 35, 44, 12, t, 11, 3); fanion(c, -44, 44, 52, OR, t);
    const saut = humeur === 'joie' ? Math.abs(Math.sin(t * 11)) * 9 : 0; c.translate(0, -saut); c.scale(ga, 1); const ux = Wv.x * ga, f = Math.hypot(Wv.x, Wv.y), va = Math.atan2(Wv.y * 1.1 + 1.5, ux * 1.2 - 0.5);   // la cape flotte dans le vent
    { const g0 = [], d0 = []; for (let i = 0; i <= 5; i++) { const k = i / 5, o = Math.sin(t * (5 + f * 2.4) - k * 5) * (1.5 + f * 1.3) * k, an = lerp(1.7, va, Math.min(1, k * 1.5)), x = -6 + Math.cos(an) * 38 * k, y = -4 + Math.sin(an) * 36 * k, q = 6 + k * 7; g0.push(x - Math.sin(an) * (q + o), y + Math.cos(an) * (q + o)); d0.unshift(x + Math.sin(an) * (q - o), y - Math.cos(an) * (q - o)); } po(c, dark(ROUGE, 0.35), ...g0.map((v, i) => v + (i % 2 ? 2.4 : 0)), ...d0); po(c, ROUGE, ...g0, ...d0); }
    c.save(); c.translate(-1, -6); c.rotate(-p * 0.1 + sa * 0.08); c.scale(1.3, 1.3); c.beginPath(); c.arc(0, -9, 14.6, 0, TAU); c.rect(-13, -2, 26, 30); c.clip(); pepin(c, { mood: humeur !== 'ok' ? humeur : tenue > 1.9 ? 'peur' : 'ok', t }); c.restore();
    { const b = t * (3 + f), x = -9, y = -19; c.save(); c.translate(-1, -7); c.rotate(-p * 0.1 + sa * 0.08); c.scale(1.06, 1.06); po(c, INK, -20, -17.5, 21, -17.5, 15, -25, 3, -36, -12, -29); po(c, '#138a5b', -17, -19.5, 18, -19.5, 13, -25, 3, -33, -10.5, -27.4); po(c, '#25b57a', -14, -21, 4, -21, 3, -32, -9.5, -26.6); re(c, -21, -21, 43, 5, INK, 2.5); re(c, -19, -20.4, 39, 3.6, '#0d6b46', 1.8); const pl = -2.4 + clamp(ux * 0.3, -0.7, 0.9) + Math.sin(b) * 0.09; c.translate(-7, -26); c.rotate(pl); po(c, INK, -2, -1.5, 6, -6.5, 17, -7, 25, -2, 16, 4, 6, 4, -2, 1.5); po(c, ROUGE, 0, -0.6, 7, -4.6, 16.5, -5, 22, -1.8, 15, 2, 6, 2.2, 0, 0.8); li(c, light(ROUGE, 0.6), 1.3, 2, 0, 19, -2); c.restore(); }
    // L'arc : la poignée devant, la corde reculée avec le doigt, puis un claquement au départ
    const gr = 25, cl = w ? 0 : Math.sin(lache * 60) * 5 * Math.exp(-lache * 9), re_ = 9 - p * 27, hx = ca * gr, hy = sa * gr, bx = ca * (w ? re_ : 9 + cl), by = sa * (w ? re_ : 9 + cl), fl = 9 + p * 13, tx = [-1, 1].map(k => [hx - ca * fl - sa * k * (33 - p * 5), hy - sa * fl + ca * k * (33 - p * 5)]);
    li(c, INK, 8, -6, 8, bx - 1, by + 1); li(c, '#e85f00', 5.4, -6, 8, bx - 1, by + 1);
    li(c, INK, 2.8, ...tx[0], bx, by, ...tx[1]); li(c, WH, 1.3, ...tx[0], bx, by, ...tx[1]);
    for (const [col, lw] of [[INK, 8.6], [BOIS, 5]]) { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; for (const k of [0, 1]) { const z = k ? 1 : -1; c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo(hx + ca * 7 - sa * z * 20, hy + sa * 7 + ca * z * 20, ...tx[k]); c.stroke(); } }
    li(c, '#ffb27a', 1.8, hx - ca - sa * 14 + ca * 2, hy + ca * 14 + sa * 2, hx + ca * 2, hy + sa * 2, hx + sa * 14 + ca * 2, hy - ca * 14 + sa * 2);
    if (w || g.phase !== 'vol' && lache > 0.22) { c.save(); c.translate(bx + ca * 43, by + sa * 43); trait(c, aa, 41); c.restore(); }
    li(c, INK, 8, 5, 8, hx * 0.6 + 1, hy * 0.6 + 6, hx, hy); li(c, '#ff7a1a', 5.4, 5, 8, hx * 0.6 + 1, hy * 0.6 + 6, hx, hy); el(c, hx, hy, 5.8, 5.8, INK); el(c, hx, hy, 4.4, 4.4, WH); el(c, bx, by, 5.4, 5.4, INK); el(c, bx, by, 4, 4, WH);
    if (w && tenue > 1.7 && Math.sin(t * 9) > 0) for (const q of [-1, 1]) el(c, q * 20 - 2, -26 + (t * 40) % 9, 2.4, 3.6, '#8fe3ff', q * 0.5);
    c.restore();
  }
  // La girouette du jeu : le soleil se place du côté d'où vient le vent, et la flèche lui sort de la bouche.
  let sx = 60, sy = 150;
  function soleil(c, t) {
    const v = vent(), a = v[1] ? v[0] : 0.6, dx = Math.cos(a), dy = Math.sin(a), gr = g.o.raf ? souffle(g.o, g.T) : 1, z = Math.sin(gonfle * Math.PI) * 0.2, k = (1 + (1 - gr) * 0.1) * (1 + z), r = 26 * k, fort = v[1] >= 5, col = fort ? '#ff8a2b' : OR, q0 = 1 - Math.exp(-dT * 9);
    sx += ((v[1] ? 88 - dx * 38 : 60) - sx) * q0; sy += ((v[1] ? 192 - dy * 38 : 150) - sy) * q0; const x = sx, y = sy;
    for (let i = 0; i < 10; i++) { const q = i * TAU / 10 + t * 0.35, l = r + 10 + (i % 2) * 4 + Math.sin(t * 3 + i) * 1.5; if (v[1] && Math.cos(q - a) > 0.82) continue; po(c, INK, x + Math.cos(q - 0.26) * r, y + Math.sin(q - 0.26) * r, x + Math.cos(q) * (l + 3), y + Math.sin(q) * (l + 3), x + Math.cos(q + 0.26) * r, y + Math.sin(q + 0.26) * r); po(c, fort ? OR : '#ffae2e', x + Math.cos(q - 0.2) * r, y + Math.sin(q - 0.2) * r, x + Math.cos(q) * l, y + Math.sin(q) * l, x + Math.cos(q + 0.2) * r, y + Math.sin(q + 0.2) * r); }
    el(c, x, y, r + 2, r + 2, INK); el(c, x, y, r, r, dark(col, 0.16)); el(c, x - 2, y - 2.4, r - 2.6, r - 2.6, col);
    const j = v[1] ? 3.4 + v[1] * 0.9 * (0.6 + 0.4 * (g.o.raf ? 1 - gr : 1)) + z * 14 : 3, mx = x + dx * 11, my = y + 3 + dy * (dy < 0 ? 4 : 11); for (const s of [-1, 1]) { const ex = x + dx * 6 + s * 8.4, ey = y - 7 + dy * (dy < 0 ? 7 : 4); if (v[1] && gr > 0.4) li(c, INK, 2.8, ex - 3.4, ey + (s < 0 ? -1.6 : 1), ex, ey + 1.4, ex + 3.4, ey + (s < 0 ? 1 : -1.6)); else { el(c, ex, ey, 3, 4, INK); el(c, ex - 1, ey - 1.4, 1.1, 1.3, WH); } el(c, mx + s * (5 + j), my + 1, j + 1, j, '#ff7043'); }
    if (v[1]) { el(c, mx, my + 1, 3.2 + gr * 1.6, 3.2 + gr * 1.6, INK); } else { c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.arc(x + 2, y + 5, 7, 0.3, 2.6); c.stroke(); }
    if (v[1]) { const d0 = 26 + 12 + z * 46, d1 = d0 + (6 + v[1] * 6) * (0.35 + 0.65 * gr), px = -dy, py = dx, X0 = x + dx * d0, Y0 = y + dy * d0, X1 = x + dx * d1, Y1 = y + dy * d1; for (const [cc, e, m] of [[INK, 15, 3.4], [fort ? '#ffe27a' : WH, 8, 0]]) { li(c, cc, e, X0, Y0, X1, Y1); po(c, cc, X1 + dx * (16 + m), Y1 + dy * (16 + m), X1 + px * (13 + m) - dx * m, Y1 + py * (13 + m) - dy * m, X1 - px * (13 + m) - dx * m, Y1 - py * (13 + m) - dy * m); } }
    const cote = v[1] && dy > 0.3; label(c, v[1] ? 'Vent ' + v[1] : 'Calme', x + (cote ? 76 : 0), y + (cote ? -12 : 53), 15, WH);   // jamais sous la flèche
  }

  function draw(c, t) {
    dT = clamp(t - (draw.t ?? t), 0, 0.05); fige = t === draw.t ? fige + 1 : 0; draw.t = t; const v = vent(), q = v[1] * souffle(g.o, g.T), k = 1 - Math.exp(-dT * 9); Wv.x += (Math.cos(v[0]) * q - Wv.x) * k; Wv.y += (Math.sin(v[0]) * q - Wv.y) * k; Wv.f = q;
    fond(c, t, dT); const e = g.phase === 'glisse' ? cam - g.i + 1 : 1; if (prevO) scene(c, prevO, t, g.T, -e * 470); if (!g.over) soleil(c, t); scene(c, g.o, t, g.T, (1 - e) * 470);
    const demo = !g.t, cy = t % 2.2 / 2.2, o = g.o, w = g.phase !== 'vol' && (tir() || libre() && g.res) || (demo && cy < 0.72 ? { a: -0.86, p: 0.66 * ease(clamp((cy - 0.08) / 0.45, 0, 1)) } : null);
    if (vieille && !g.gagne && g.phase !== 'glisse') { c.globalAlpha = 0.6; for (let i = 1; i < vieille.length; i += 1) el(c, X(vieille[i][0]), Y(vieille[i][1]), 2.1, 2.1, INK); c.globalAlpha = 1; }
    archer(c, t, w); { c.save(); c.translate(A.x, A.y); c.scale(A.s, A.s); if (g.phase !== 'glisse') collees(c, g.o, ['lune']); c.restore(); }
    if (w && g.phase !== 'glisse') {                                 // tout début de la trajectoire seulement : le reste se devine au vent
      const b = fleche(w.a, w.p); for (let i = 1; i < 25; i++) { pas(b, FANTOME, v, g.T); if (i % 4 === 0) { const r = 3.6 - i * 0.075; el(c, X(b.x), Y(b.y), r + 1.6, r + 1.6, INK); el(c, X(b.x), Y(b.y), r, r, tenue > 1.7 || w.p > 0.93 ? '#ff9db4' : WH); } }   // un point tous les 1/30 s : plus c'est fort, plus ils s'écartent
    }
    for (const b of [g.b, morte]) if (b) { const s = A.s, a = Math.atan2(b.vy, b.vx), n = trace.length; if (b === g.b) for (let i = Math.max(1, n - 14); i < n; i++) { const z = (i - n + 14) / 14; c.globalAlpha = z * 0.8; c.lineCap = 'butt'; c.strokeStyle = g.serie > 2 ? OR : WH; c.lineWidth = 1 + z * 6; c.beginPath(); c.moveTo(X(trace[i - 1][0]), Y(trace[i - 1][1])); c.lineTo(X(trace[i][0]), Y(trace[i][1])); c.stroke(); } c.globalAlpha = b === morte ? clamp(1.2 - b.t, 0, 1) : 1; c.save(); c.translate(X(b.x), Y(b.y)); c.scale(s, s); trait(c, a, 40, 1.12); c.restore(); c.globalAlpha = 1; if (Y(b.y) < view.y0 + 70) po(c, WH, clamp(X(b.x), 20, 380) - 8, 124, clamp(X(b.x), 20, 380) + 8, 124, clamp(X(b.x), 20, 380), 112); }
    if (g.vise && !demo && !g.over) { const z = g.vise; c.globalAlpha = 0.28; el(c, z.x0, z.y0, 12, 12, INK); li(c, INK, 5, z.x0, z.y0, z.x, z.y); c.globalAlpha = 0.7; el(c, z.x, z.y, 16, 16, WH); c.globalAlpha = 1; }
    if (demo) doigt(c, cy, w?.p ?? 0); if (g.over) finale(c, t); else bandeau(c);
  }
  const FANTOME = { k: '', c: [9e3, 0], sol: [9e3, 0, 1], get raf() { return g.o.raf; } };
  function doigt(c, k, p) {                                          // avant le premier toucher : le doigt recule, puis lâche
    const x = 236, y = 420, d = 104 * p, X1 = x - Math.cos(-0.86) * d, Y1 = y - Math.sin(-0.86) * d, l = clamp((k - 0.72) / 0.28, 0, 1); if (l) { c.save(); c.translate(X(o0(l)[0]), Y(o0(l)[1])); c.scale(A.s, A.s); trait(c, -0.72, 40); c.restore(); }
    if (!l) { li(c, INK, 11, x, y, X1, Y1); li(c, WH, 5, x, y, X1, Y1); el(c, x, y, 8, 8, INK); el(c, x, y, 5, 5, WH); } c.globalAlpha = Math.min(1, k * 10) * (1 - l); const X2 = l ? x - Math.cos(-0.86) * 69 : X1, Y2 = l ? y - Math.sin(-0.86) * 69 : Y1; el(c, X2, Y2, 23 + l * 14, 23 + l * 14, INK); el(c, X2, Y2, 17 + l * 14, 17 + l * 14, WH); c.globalAlpha = 1;
  }
  const o0 = l => { const [x, y] = L[0].c; return [x * l, y * l - Math.sin(l * Math.PI) * 16]; };
  function bandeau(c) {                                              // une seule ligne : l'annonce, sinon les flèches qui restent et la série
    const y = 97; if (dit) { const n = dit.t, s = n < 0.16 ? back(n / 0.16) : n > 1.03 ? clamp((1.15 - n) / 0.12, 0, 1) : 1; if (s > 0) label(c, dit.s, W / 2 + 16, y, Math.min(26, 440 / dit.s.length) * s, dit.col); return; }
    const u = Math.round(mult() * 100) / 100, m = u !== 1, X0 = W / 2 + 16 - (m ? 32 : 0); re(c, X0 - 44, y - 15, m ? 158 : 88, 30, 'rgba(27,16,53,.82)', 15); for (let i = 0; i < 3; i++) { c.save(); c.translate(X0 - 12 + i * 23, y - 5); c.scale(0.5, 0.5); c.globalAlpha = i < 3 - g.k - (g.phase === 'vol' ? 1 : 0) ? 1 : 0.25; trait(c, -0.7, 34); c.restore(); } c.globalAlpha = 1; if (m) label(c, '×' + String(u).replace('.', ','), X0 + 76, y + 1, 16, u < 1 ? '#ff9db4' : '#ffe27a', null);
  }
  function finale(c, t) {                                            // Octave remonte du bas avec, collées sur lui, les flèches qu'il a prises
    const e = back(clamp((g.endT - 0.35) / 0.45, 0, 1)), y = 640 - 130 * e, k = 1.5, n = Math.min(7, g.aie), gai = !g.aie; if (e > 0) { c.save(); c.translate(232, y); c.scale(k, k * (1 + Math.sin(g.endT * 15) * 0.05 * Math.max(0, 1.4 - g.endT))); octave(c, { mood: gai ? 'content' : 'grogne', t, col: VI, look: 0 }); if (gai) pomme(c, 0, -60, 12); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.42 + 0.1; c.save(); c.translate(Math.cos(a) * 30, -14 + Math.sin(a) * 30); trait(c, a + Math.PI + Math.sin(t * 9 + i) * 0.06, 34); c.restore(); } c.restore(); }
    const s = back(clamp((g.endT - 0.4) / 0.2, 0, 1)); if (s <= 0) return label(c, 'Terminé !', W / 2, 97, 29 * back(clamp(g.endT / 0.16, 0, 1)), WH); 
    const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, [f, nb] = Object.entries(g.fautes).sort((a, b) => b[1] - a[1])[0] || ['', 0], bas = nb > 2 ? { vent: `Le vent t’a pris ${nb} flèches`, trop: `${nb} tirs trop compensés`, bas: `${nb} tirs trop bas`, haut: `${nb} tirs trop hauts` }[f] : g.concerts ? pl(g.concerts, 'concerto') + ' pour Octave' : g.aie ? 'Octave s’en souviendra' : 'Octave n’a rien senti';
    re(c, W / 2 - 170 * s, 110 - 33 * s, 340 * s, 66 * s, INK, 25 * s); label(c, !g.centres ? `${pl(g.touches, 'touche')}, aucun centre` : g.best > 1 ? `${pl(g.centres, 'centre')}, ${g.best} de suite` : `${pl(g.centres, 'centre')} sur ${pl(g.i + 1, 'cible')}`, W / 2, 99, 20 * s, g.centres ? '#ffe27a' : WH, null); label(c, bas, W / 2, 125, 14 * s, WH, null);
  }

  const lire = (x, y) => { const w = g.vise; w.rx = x; w.ry = y; if (Math.hypot(x - w.x, y - w.y) > 26) { w.x = x; w.y = y; } };
  return {
    g, update, draw, hint: [200, 2000],                              // la main du socle descend tout droit : doigt() montre le vrai geste
    down(x, y) { if (!g.over) { g.vise = { x0: x, y0: y, x, y, rx: x, ry: y, age: 0 }; tenue = 0; } },
    move(x, y) { const w = g.vise; if (!w) return; const dx = x - w.x0, dy = y - w.y0, l = Math.hypot(dx, dy); if (l > PULL + 24) { const k = 1 - (PULL + 24) / l; w.x0 += dx * k; w.y0 += dy * k; } lire(x, y); },   // l'ancre suit le doigt
    up() { const w = tir(), age = g.vise?.age; g.vise = null; if (!w || g.over || fige > 2) return; if (libre() && age >= TEND) part(w.a, w.p); else if (!g.res || !libre()) g.res = { ...w, t: 0.3, min: TEND - age }; },   // lâché un rien trop tôt, le tir attend
    cancel() { g.vise = null; tenue = 0; },
  };
}
