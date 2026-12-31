// Soute : on cale des bagages dans quatre navettes. Ils tombent, ils s'empilent, et tout ce qui reste vide ballotte au décollage.
// Les secondes gagnées ouvrent des soutes bonus, taillées pour le temps qui reste. « Décoller » s'allume quand plus rien ne rentre.
import { TAU, clamp, lerp, ease, back, light, dark, mix, nf, rng, label } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#1b1035', CREAM = '#fff3df', U = 44, BOT = 384;             // U : côté d'une case dans les dessins, BOT : plancher de la soute
const SLOT = [80, 200, 320], BS = 32, SEE = 6;         // deux tapis de trois places
const CELL = 2, ROW = 4, CALE = 0.85;                                     // points par case, par case d'une rangée pleine ; seuil du « presque »

/* ---------- Bagages : cases dans le sens de base ---------- */
export const BAG = {
  boite: { q: [[0, 0]], col: '#ffc531' },
  mallette: { q: [[0, 0], [1, 0]], col: '#b8703a' },
  tapis: { q: [[0, 0], [1, 0], [2, 0]], col: '#35a853' },
  skis: { q: [[0, 0], [1, 0], [2, 0], [3, 0]], col: '#2f6fe0' },
  valise: { q: [[0, 0], [1, 0], [0, 1], [1, 1]], col: '#e8433f' },
  malle: { q: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], col: '#8a4a2c' },
  botte: { q: [[0, 0], [0, 1], [1, 1]], col: '#ff7a1a' },
  hockey: { q: [[0, 0], [0, 1], [0, 2], [1, 2]], col: '#1f9e94' },
  chapeau: { q: [[1, 0], [0, 1], [1, 1], [2, 1]], col: '#8b4fd8' },
  canard: { q: [[1, 0], [2, 0], [0, 1], [1, 1]], col: '#ffd83d' },
  ukulele: { q: [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]], col: '#f0933a' },
  glaciere: { q: [[0, 0], [1, 0]], col: '#39b8ea', pay: 200, tag: 'à deux +200' },
  chat: { q: [[0, 0], [1, 0]], col: '#ff86b3', pay: 200, tag: 'hublot +200' },
  poisson: { q: [[0, 0], [1, 0]], col: '#bfeaf5', pay: 40, tag: 'rien dessus' },
  octave: { q: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], col: '#6a2fb5', pay: 200, tag: 'à bord +200' },
};
// Forme tournée de r quarts de tour (m : en miroir), calée en haut à gauche.
const FORM = new Map();
export function form(k, r = 0, m = 0) {
  const id = k + r + m; let f = FORM.get(id); if (f) return f;
  let q = BAG[k].q.map(([x, y]) => [m ? -x : x, y]); for (let i = 0; i < r; i++) q = q.map(([x, y]) => [-y, x]);
  const a = Math.min(...q.map(p => p[0])), b = Math.min(...q.map(p => p[1])); q = q.map(([x, y]) => [x - a, y - b]);
  f = { q, w: Math.max(...q.map(p => p[0])) + 1, h: Math.max(...q.map(p => p[1])) + 1 }; FORM.set(id, f); return f;
}

/* ---------- Les quatre soutes ----------
   Chaque soute est d'abord découpée en bagages, donc on sait qu'elle peut être pleine ; puis on vérifie que l'ordre d'arrivée le permet. */
const EASY = ['valise', 'malle', 'mallette', 'tapis', 'botte', 'skis'], TWICE = ['valise', 'mallette'], ALL = [...EASY, 'hockey', 'malle', 'chapeau', 'canard', 'ukulele'];
// small : boîtes d'une case ; max : bagages au plus ; extra : bagages en trop ; pay : ce que vaut la soute pleine, en centaines ; guide : première soute, presque tout arrive dans le bon sens.
export const PLAN = [
  { w: 4, h: 4, s: 54, T: 15, pay: 1, must: [], set: EASY, small: 1, max: 4, extra: 0, guide: 1 },
  { w: 5, h: 4, s: 52, T: 16, pay: 2, must: ['chat'], set: ALL, small: 1, max: 7, extra: 1, say: 'Le chat veut le hublot' },
  { w: 6, h: 5, s: 48, T: 20, pay: 3, must: ['poisson', 'glaciere', 'glaciere'], set: ALL, small: 1, max: 8, extra: 1, say: 'Rien sur l’aquarium' },
  { w: 7, h: 6, s: 41, T: 25, pay: 4, must: ['octave', 'chat', 'poisson', 'glaciere', 'glaciere'], set: ALL, small: 1, max: 11, extra: 1, say: 'Valise diplomatique !' },
];
// Soutes bonus : la plus grande que le temps restant permet de remplir (min : secondes).
export const BONUS = [
  { min: 18, w: 6, h: 6, s: 41, pay: 4, must: ['chat', 'glaciere', 'glaciere'], set: ALL, small: 1, max: 11, extra: 1, say: 'Grande soute bonus !' },
  { min: 12, w: 4, h: 4, s: 54, pay: 2, must: ['chat'], set: [...EASY, 'canard', 'chapeau'], small: 1, max: 5, extra: 1, say: 'Soute bonus !' },
  { min: 9, w: 4, h: 3, s: 54, pay: 1, must: [], set: EASY, small: 1, max: 4, extra: 0, guide: 1, say: 'Mini soute bonus !' },
];
const MAIN = 4, MAX = 7, TIME = 76, SERIE = 80;                             // soutes au programme, soutes en tout, secondes de jeu, prime de série
function cut(R, S) {                       // découpe la soute en bagages ; null si le tirage coince
  const G = Array.from({ length: S.h }, () => Array(S.w).fill(-1)), out = [], used = {};
  const ok = (f, x, y) => x >= 0 && y >= 0 && x + f.w <= S.w && y + f.h <= S.h && f.q.every(([a, b]) => G[y + b][x + a] < 0);
  const put = (k, r, m, x, y) => { form(k, r, m).q.forEach(([a, b]) => { G[y + b][x + a] = out.length; }); out.push({ k, r, m, x, y }); used[k] = (used[k] || 0) + 1; };
  const pop = () => { const p = out.pop(); form(p.k, p.r, p.m).q.forEach(([a, b]) => { G[p.y + b][p.x + a] = -1; }); used[p.k]--; };
  let eye = null;
  for (const k of S.must) {
    const l = []; for (let r = 0; r < (k === 'octave' ? 1 : 2); r++) { const f = form(k, r); for (let y = 0; y + f.h <= S.h; y++) for (let x = 0; x + f.w <= S.w; x++) if (ok(f, x, y) && (k !== 'poisson' || !y) && (k !== 'chat' || y)) l.push([r, x, y]); }
    const pair = k === 'glaciere' && out.find(p => p.k === k), near = pair ? l.filter(([r, x, y]) => touch(form(k, r).q, x, y, form(k, pair.r).q, pair.x, pair.y)) : l;
    if (!near.length) return null; const [r, x, y] = R.pick(near); put(k, r, 0, x, y);
    if (k === 'chat') { const [a, b] = R.pick(form(k, r).q); eye = [x + a, y + b]; }
  }
  let n = 0;
  const fill = () => {
    let x = -1, y = S.h - 1; for (; y >= 0; y--) if ((x = G[y].indexOf(-1)) >= 0) break;
    if (y < 0) return true; if (++n > 120 || out.length >= S.max) return false;
    for (const k of new Set(R.shuffle([...S.set, 'boite']))) {
      if ((used[k] || 0) >= (k === 'boite' ? S.small : S.guide && !TWICE.includes(k) ? 1 : 2)) continue;
      for (const v of R.shuffle([0, 1, 2, 3, 4, 5, 6, 7])) { const f = form(k, v % 4, v >> 2), [a, b] = f.q.filter(q => q[1] === f.h - 1).sort((p, q) => p[0] - q[0])[0]; if (ok(f, x - a, y - b)) { put(k, v % 4, v >> 2, x - a, y - b); if (fill()) return true; pop(); } }
    }
    return false;
  };
  return fill() ? { sol: out, G, eye } : null;
}
const touch = (p, x, y, q, u, v) => p.some(([a, b]) => q.some(([c, d]) => Math.abs(x + a - u - c) + Math.abs(y + b - v - d) === 1));
function* craft(seed, i, S = PLAN[i]) {                 // générateur : un essai par pas de simulation, donc aucun à-coup
  const R = rng(seed + i * 0x9e3779b1 >>> 0);
  for (;;) {
    yield; const L = cut(R, S); if (!L) continue;
    // Un bagage peut être posé quand tout ce qu'il a sous lui est en place.
    const under = L.sol.map((p, i) => new Set(form(p.k, p.r, p.m).q.map(([a, b]) => L.G[p.y + b + 1]?.[p.x + a] ?? i).filter(j => j !== i)));
    // Un peu plus d'un sur deux est à tourner, d'un seul coup le plus souvent. Dans une soute guidée, deux bagages seulement ; celui de la démonstration se pose sur le plancher.
    const demo = S.guide ? L.sol.findIndex((p, i) => !under[i].size && p.k !== 'valise' && p.k !== 'boite') : -1; if (S.guide && demo < 0) continue;
    const bags = L.sol.map((p, i) => ({ k: p.k, m: p.m, r: (p.r + 4 - (S.guide ? +(i === demo || i === (demo + 2) % L.sol.length) : R.pick([0, 0, 0, 1, 1, 1, 3]))) % 4, i })),
      rare = S.set.filter(k => L.sol.filter(p => p.k === k).length < 2), spare = Array.from({ length: S.extra }, () => ({ k: R.pick(rare), m: 0, r: R.int(0, 3), i: -1 }));
    for (let t = 0; t < 40; t++) {
      const list = [], done = new Set(), left = new Set(bags.keys()); while (left.size) { const l = [...left].filter(j => [...under[j]].every(u => done.has(u))); if (!l.length) break; const j = R.pick(l); left.delete(j); done.add(j); list.push(bags[j]); }
      if (left.size) break;                                                  // deux bagages imbriqués : aucun ordre possible
      for (let j = 0; j < list.length - 3; j++) if (R() < 0.6) { const u = j + R.int(1, 3); [list[j], list[u]] = [list[u], list[j]]; }
      for (const e of spare) list.splice(R.int(2, list.length), 0, e);
      const o = list.findIndex(b => b.k === 'octave'); if (o > 5) { const [b] = list.splice(o, 1); list.splice(R.int(1, 4), 0, b); }
      if (S.guide) { const [b] = list.splice(list.findIndex(b => b.i === demo), 1); list.splice(1, 0, b); }   // au milieu du tapis du haut
      if (opens(list, under)) return { ...S, bags: list, sol: L.sol, eye: L.eye };
    }
  }
}
const finish = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
export const soute = (seed, i, S) => finish(craft(seed, i, S));   // pour les tests
function opens(list, under) {              // en ne voyant que six bagages, peut-on finir ?
  const see = list.slice(0, SEE), rest = list.slice(SEE), done = new Set(); let go = true;
  while (go) { go = false; for (let j = 0; j < see.length; j++) { const b = see[j]; if (b.i >= 0 && [...under[b.i]].every(u => done.has(u))) { done.add(b.i); see.splice(j, 1); if (rest.length) see.push(rest.shift()); go = true; break; } } }
  return done.size === under.length;
}

/* ---------- Dessins des bagages ---------- */
const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
// Silhouette d'un ensemble de cases, d'un seul tenant. top et low : retrait en haut et en bas.
function mass(c, q, u, top, low, col, side = 1.5, r = 9) {
  const has = (x, y) => q.some(p => p[0] === x && p[1] === y); c.fillStyle = col; c.beginPath();
  for (const [x, y] of q) {
    const l = has(x - 1, y), e = has(x + 1, y), n = has(x, y - 1), s = has(x, y + 1), a = x * u + (l ? -0.5 : side), b = y * u + (n ? -0.5 : top), w = (x + 1) * u - (e ? -0.5 : side) - a, h = (y + 1) * u - (s ? -0.5 : low) - b;
    c.roundRect(a, b, w, h, [l || n ? 0 : r, e || n ? 0 : r, e || s ? 0 : r, l || s ? 0 : r]);
  }
  c.fill();
}
const shine = (c, q, u, col) => { for (const [x, y] of q) if (!q.some(p => p[0] === x && p[1] === y - 1)) { const l = q.some(p => p[0] === x - 1 && p[1] === y), e = q.some(p => p[0] === x + 1 && p[1] === y); rr(c, x * u + (l ? -0.5 : 8), y * u + 4, u - (l ? -0.5 : 8) - (e ? -0.5 : 8), 4, l || e ? 0 : 2, col); } };
const star = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - TAU / 4, q = i % 2 ? r * 0.5 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); };
const flake = (c, x, y, r, col, w = 2.6) => { for (let i = 0; i < 3; i++) { const a = i * TAU / 6 + 0.52, X = Math.cos(a) * r, Y = Math.sin(a) * r; line(c, col, w, x - X, y - Y, x + X, y + Y); } };
// Détails propres à chaque bagage, dessinés dans son sens de base (cases de 44, origine en haut à gauche).
const DECO = {
  boite(c, d) { rr(c, 14, 9, 16, 5, 2.5, d(0.45)); rr(c, 5, 18, 34, 3, 1.5, d(0.25)); rr(c, 18, 16, 8, 8, 2.5, '#ffffff'); disc(c, 14, 30, 2.4, INK); disc(c, 30, 30, 2.4, INK); c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.arc(22, 30, 4.5, 0.3, 2.84); c.stroke(); },
  mallette(c, d) { line(c, d(0.55), 4.5, 34, 12, 34, 8, 54, 8, 54, 12); rr(c, 5, 20, 78, 2.6, 1, d(0.35)); for (const x of [20, 60]) { rr(c, x, 15, 9, 11, 2.5, '#ffd97a'); rr(c, x + 3, 20, 3, 4, 1, d(0.5)); } line(c, light('#b8703a', 0.35), 1.8, 8, 34, 80, 34); },
  tapis(c, d) { for (const x of [36, 92]) { rr(c, x, 1, 9, 39, 2, d(0.4)); rr(c, x + 1, 17, 7, 8, 2, '#ffe08a'); } disc(c, 17, 21, 14, light('#35a853', 0.35)); c.strokeStyle = d(0.35); c.lineWidth = 2.6; c.beginPath(); for (let a = 0; a < 13; a += 0.3) c.lineTo(17 + Math.cos(a) * a, 21 + Math.sin(a) * a); c.stroke(); line(c, light('#35a853', 0.3), 3, 56, 32, 84, 32); },
  skis(c, d) { for (const [y, o] of [[13, 0], [28, 6]]) { rr(c, 12 + o, y - 4.5, 146, 9, 4.5, o ? '#ffd83d' : '#ffffff'); c.fillStyle = '#ff5a4d'; c.beginPath(); c.roundRect(134 + o, y - 4.5, 24, 9, 4.5); c.fill(); rr(c, 72, y - 6, 22, 12, 3, INK); } rr(c, 30, 3, 8, 36, 2, d(0.4)); rr(c, 116, 3, 8, 36, 2, d(0.4)); },
  valise(c, d) { for (const x of [17, 31, 45, 59]) rr(c, x, 12, 5, 60, 2.5, d(0.17)); line(c, d(0.55), 5, 33, 13, 33, 8, 55, 8, 55, 13); rr(c, 7, 77, 14, 8, 3, INK); rr(c, 67, 77, 14, 8, 3, INK); c.save(); c.translate(48, 48); c.rotate(-0.18); disc(c, 0, 0, 15, '#ffffff'); disc(c, 0, 0, 11, '#3aa0ff'); c.strokeStyle = '#ffd83d'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, 18, 5, 0.3, 0, TAU); c.stroke(); c.restore(); },
  malle(c, d) { rr(c, 2, 28, 128, 4, 0, d(0.45)); for (const x of [28, 94]) { rr(c, x, 2, 10, 80, 1, '#c98a4b'); rr(c, x + 1, 22, 8, 14, 2, '#ffd97a'); } for (const [x, y] of [[3, 3], [115, 3], [3, 68], [115, 68]]) rr(c, x, y, 14, 14, 4, '#ffd97a'); rr(c, 58, 22, 16, 18, 4, '#ffd97a'); disc(c, 66, 31, 3, INK); c.save(); c.translate(66, 60); c.rotate(0.12); rr(c, -17, -10, 34, 20, 3, CREAM); star(c, -7, 0, 7, '#e8433f'); rr(c, 3, -4, 10, 3, 1, '#2f6fe0'); rr(c, 3, 2, 8, 3, 1, '#2f6fe0'); c.restore(); },
  botte(c, d) { rr(c, 3, 3, 38, 13, 6, CREAM); for (const y of [27, 38, 49]) { line(c, '#ffffff', 3, 26, y, 38, y - 4); disc(c, 26, y, 2.2, INK); } rr(c, 2, 74, 84, 9, 3, INK); disc(c, 72, 60, 8, light('#ff7a1a', 0.3)); line(c, d(0.3), 3, 48, 52, 54, 72); },
  hockey(c, d) { line(c, '#ffd9a0', 9, 22, 14, 22, 104); line(c, '#c98a4b', 2, 25, 16, 25, 100); line(c, INK, 13, 24, 110, 68, 110); for (const x of [36, 48, 60]) line(c, '#5a4a78', 2.5, x, 105, x - 4, 115); rr(c, 15, 9, 14, 22, 5, INK); rr(c, 3, 52, 38, 9, 2, d(0.4)); rr(c, 3, 74, 38, 5, 2, '#ffffff'); },
  chapeau(c, d) { rr(c, 45, 2, 42, 40, [9, 9, 0, 0], '#8b4fd8'); rr(c, 52, 6, 6, 22, 3, light('#8b4fd8', 0.45)); rr(c, 45, 30, 42, 16, 0, '#ffd83d'); rr(c, 59, 31, 14, 14, 3, '#ffffff'); rr(c, 62, 34, 8, 8, 1.5, '#8b4fd8'); rr(c, 4, 50, 124, 7, 3.5, light('#8b4fd8', 0.35)); rr(c, 4, 70, 124, 9, 4, d(0.38)); for (const x of [26, 106]) star(c, x, 64, 6, '#ffd83d'); },
  canard(c, d) { rr(c, 88, 8, 40, 14, 7, '#ff8a2b'); rr(c, 86, 20, 36, 11, 5.5, '#e06a10'); rr(c, 79, 2, 10, 34, 0, '#ffd83d'); disc(c, 72, 17, 7.5, '#ffffff'); disc(c, 74, 18, 4, INK); c.fillStyle = light('#ffd83d', 0.5); c.beginPath(); c.ellipse(36, 62, 23, 12, -0.25, 0, TAU); c.fill(); line(c, d(0.28), 3, 26, 66, 40, 68, 54, 60); disc(c, 60, 32, 4, '#ffab91'); rr(c, 70, 74, 14, 6, 3, '#ff5a4d'); },
  ukulele(c, d) { disc(c, 42, 43, 13, d(0.6)); c.strokeStyle = '#ffe08a'; c.lineWidth = 3; c.beginPath(); c.arc(42, 43, 15.5, 0, TAU); c.stroke(); rr(c, 60, 57, 66, 17, 3, '#6b3518'); for (const x of [78, 92, 106]) rr(c, x, 57, 2, 17, 0, '#ffe08a'); rr(c, 114, 54, 14, 23, 5, INK); rr(c, 12, 50, 9, 26, 3, d(0.55)); for (const y of [61, 65.5, 70]) line(c, '#ffffff', 1.2, 17, y, 118, y); disc(c, 24, 18, 6, light('#f0933a', 0.4)); },
  glaciere(c, d) { rr(c, 2, 2, 84, 14, [8, 8, 2, 2], '#ffffff'); rr(c, 30, 5, 28, 5, 2.5, '#b9d4e6'); flake(c, 44, 28, 9, '#ffffff', 3.4); rr(c, 10, 22, 13, 5, 2.5, light('#39b8ea', 0.45)); rr(c, 65, 22, 13, 5, 2.5, light('#39b8ea', 0.45)); },
};
const SP = new Map();
function art(k, r, m) {                    // image d'un bagage dans une orientation ; la lumière reste en haut
  const id = k + r + m; let s = SP.get(id); if (s) return s;
  const f = form(k, r, m), b = form(k), col = BAG[k].col, z = 2.5; s = document.createElement('canvas'); s.width = f.w * U * z; s.height = f.h * U * z;
  const c = s.getContext('2d'); c.scale(z, z);
  mass(c, f.q, U, 1.5, 1, dark(col, 0.42)); mass(c, f.q, U, 1.5, 6, col); shine(c, f.q, U, light(col, 0.45));
  if (DECO[k]) { c.save(); c.translate(f.w * U / 2, f.h * U / 2 - 1.5); c.rotate(r * TAU / 4); if (m) c.scale(-1, 1); c.translate(-b.w * U / 2, -b.h * U / 2); DECO[k](c, a => dark(col, a)); c.restore(); }
  SP.set(id, s); return s;
}
function cat(c, w, h, t, glad, look) {     // caisse du chat, toujours à l'endroit ; (0, 0) au centre
  const x = -w / 2, y = -h / 2;
  rr(c, x + 6, y + 8, w - 12, h - 18, 8, '#5b1f3f'); const s = Math.min(1, h / 50), b = Math.sin(t * 2) * 0.8;
  c.save(); c.translate(0, h > 60 ? 10 : 2); c.scale(s, s); c.translate(0, b);
  c.fillStyle = '#ffa24d'; c.beginPath(); c.moveTo(-15, 2); c.lineTo(-15, -17); c.lineTo(-4, -11); c.lineTo(4, -11); c.lineTo(15, -17); c.lineTo(15, 2); c.fill(); c.beginPath(); c.ellipse(0, 1, 18, 13.5, 0, 0, TAU); c.fill();
  line(c, '#d9711c', 2.6, 0, -11, 0, -6); line(c, '#d9711c', 2.4, -5, -10, -4.4, -6.5); line(c, '#d9711c', 2.4, 5, -10, 4.4, -6.5);
  if (glad) { c.strokeStyle = INK; c.lineWidth = 2.6; for (const e of [-8, 8]) { c.beginPath(); c.arc(e, 1, 3.6, Math.PI, TAU); c.stroke(); } }
  else for (const e of [-8, 8]) { disc(c, e, -1, 4.6, '#ffffff'); disc(c, e + look[0] * 1.8, -1 + look[1] * 1.8, 2.6, INK); }
  disc(c, 0, 4, 2, '#ff5a7d'); c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); if (glad) { c.arc(-3, 5, 3, 0, Math.PI); c.arc(3, 5, 3, Math.PI, 0, true); } else c.arc(0, 11, 3.4, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  for (const e of [-1, 1]) { line(c, '#fff3df', 1.4, e * 11, 4, e * 20, 2); line(c, '#fff3df', 1.4, e * 11, 7, e * 20, 8); } c.restore();
  for (let i = 1; i < Math.round(w / 15); i++) { const X = x + 6 + (w - 12) * i / Math.round(w / 15); if (Math.abs(X) > 19) rr(c, X - 1.5, y + 8, 3, h - 18, 1.5, '#ffc2d9'); }
}
function fish(c, w, h, t, scared) {        // aquarium : l'eau reste à plat dans les deux sens
  const x = -w / 2 + 4, y = -h / 2 + 4, W = w - 8, H = h - 13;
  rr(c, x, y, W, H, 6, '#eafcff'); c.save(); c.beginPath(); c.roundRect(x, y, W, H, 6); c.clip();
  c.fillStyle = '#2aa9dc'; c.beginPath(); c.moveTo(x, y + H); for (let i = 0; i <= 8; i++) c.lineTo(x + W * i / 8, y + 9 + Math.sin(t * 3 + i * 1.3) * (scared ? 5 : 1.4)); c.lineTo(x + W, y + H); c.fill();
  rr(c, x, y + H - 5, W, 6, 0, '#ffe08a'); line(c, '#1f8a4c', 3, x + 8, y + H - 3, x + 6 + Math.sin(t * 2) * 2, y + H - 14);
  const a = t * (scared ? 6 : 1.1), X = Math.sin(a) * (W / 2 - 16), d = Math.cos(a) > 0 ? 1 : -1; c.translate(x + W / 2 + X, y + H * 0.6 + Math.sin(t * 2.3) * 1.5); c.scale(d, 1);
  c.fillStyle = '#ff6a2b'; c.beginPath(); c.moveTo(-7, 0); c.lineTo(-15, -6); c.lineTo(-15, 6); c.fill(); c.beginPath(); c.ellipse(0, 0, 10, 7, 0, 0, TAU); c.fill(); disc(c, 4, -1.5, 3, '#ffffff'); disc(c, 5, -1.5, 1.6, INK); c.restore();
  rr(c, x + 4, y + 3, 4, H * 0.45, 2, '#ffffff'); rr(c, x - 2, y - 2, W + 4, 5, 2.5, '#2f6fe0');
}
function trunk(c, w, h, t, open) {         // la valise d'Octave : deux yeux dans la fente
  const x = -w / 2, y = -h / 2;
  for (const s of [-1, 1]) { rr(c, s * 41 - 6, y + 2, 12, h - 10, 1, '#ffc531'); rr(c, s * 41 - 6, y + 2, 4, h - 10, 1, '#ffe08a'); }
  for (const [a, b] of [[x + 4, y + 4], [-x - 20, y + 4], [x + 4, -y - 26], [-x - 20, -y - 26]]) rr(c, a, b, 16, 16, 5, '#ffc531');
  rr(c, -30, y + 18, 60, 27, 9, INK); const up = Math.sin(t * 1.7) < 0.985;
  if (up) for (const e of [-12, 12]) { disc(c, e, y + 32, 8.5, '#ffffff'); disc(c, e + Math.sin(t * 1.4) * 3, y + 33, 3.8, INK); if (!open) line(c, '#ff5d73', 4.5, e - Math.sign(e) * 8, y + 27, e + Math.sign(e) * 8, y + 21); }
  disc(c, 0, 25, 21, '#ffc531'); disc(c, 0, 25, 17, '#e8433f'); star(c, 0, 25, 11, '#fff3df');
}

export function create(env) {
  const { fx, snd, pal, view } = env, bas = clamp((view.y1 - 720) * 0.5, 0, 40), RAIL = [548 + bas * 0.35, 664 + bas];   // un écran plus haut écarte un peu les tapis
  const g = { L: null, lv: 0, ph: 'jeu', pt: 0, left: 0, time: TIME, bank: 0, score: 0, grid: [], bags: [], rows: [], belt: [[], []], queue: [], hand: null, ghost: null, bye: [], msg: null, clock: 0, chain: 0, glad: 0, ry: 0, rx: 0, fill: 0, out: [], ox: 0, oy: 0, no: 0, roll: 0, over: false, serie: 0, poses: 0, tours: 0, reprises: 0 };
  const seed = env.seed ?? Math.floor(env.rng() * 2 ** 32); const made = []; let next = craft(seed, 0), at = 0;
  const prepare = () => { const v = next.next(); if (v.done) { made[at++] = v.value; next = at < MAIN ? craft(seed, at) : null; } };   // les soutes suivantes se préparent pendant qu'on joue
  const say = (s, sub = '', life = 1.2, size = 25, y = 522) => { g.msg = { s, sub, life, size, y, t: 0 }; };
  const F = p => form(p.k, p.r, p.m), num = p => F(p).q.length, special = k => BAG[k].pay;

  function open(i) {                       // une réserve trop courte pour une soute bonus rallonge la quatrième
    while (!made[i]) prepare(); const L = g.L = made[i]; g.lv = i; g.left = L.T && (i < MAIN - 1 || g.time - L.T >= BONUS.at(-1).min) ? L.T : g.time; g.pt = 0; g.ph = i ? 'in' : 'jeu'; g.ry = 0; g.rx = i ? 420 : 0; g.chain = 0; g.ghost = null; g.fill = 0; g.free = false;
    g.ox = 200 - L.w * L.s / 2; g.oy = BOT - L.h * L.s; g.grid = Array.from({ length: L.h }, () => Array(L.w).fill(null)); g.bags = []; g.rows = Array(L.h).fill(0);
    g.queue = L.bags.map(b => ({ ...b, a: 0, sq: 0, no: 0, s: BS, sol: b.i >= 0 ? L.sol[b.i] : null, ph: Math.random() * 9 })); g.belt = [[], []];
    for (let j = 0; j < SEE && g.queue.length; j++) feed(j < 3 ? 0 : 1, !i && j < 3);   // au départ, la consigne couvre le tapis du bas : il se remplit au premier toucher
    if (L.say) say(L.say, '', 1.9, 21, g.oy + L.s / 2);
  }
  // Place d'un bagage sur le tapis : posé sur le caoutchouc, rétréci s'il dépasse.
  const rest = p => { const f = F(p), s = Math.min(BS, 94 / f.h, 114 / f.w), b = g.belt[0].includes(p) ? 0 : 1; return [SLOT[g.belt[b].indexOf(p)], RAIL[b] - f.h * s / 2, s]; };
  function feed(b, now) { const p = g.queue.shift(); if (!p) return; g.belt[b].push(p); p.at = 'tapis'; const [x, y, s] = rest(p); p.x = now ? x : 470 + g.belt[b].length * 60; p.y = y; p.s = s; }
  const cx = p => g.ox + (p.gx + F(p).w / 2) * g.L.s, cy = p => g.oy + (p.gy + F(p).h / 2) * g.L.s;

  /* ---------- Règles de la soute ---------- */
  const cell = (x, y) => g.grid[y]?.[x], fits = (f, x, y) => x >= 0 && x + f.w <= g.L.w && y + f.h <= g.L.h && f.q.every(([a, b]) => !g.grid[y + b]?.[x + a]);
  const soft = (p, f, x, y) => f.q.some(([a, b]) => p.k === 'poisson' ? cell(x + a, y + b - 1) : cell(x + a, y + b + 1)?.k === 'poisson');   // rien au-dessus de l'aquarium
  function fall(p, f, x) { let y = -f.h; while (fits(f, x, y + 1)) y++; return y < 0 || soft(p, f, x, y) ? null : { x, y }; }   // toujours depuis le haut
  function aim(p, X, Y) {                  // où tombera le bagage tenu en (X, Y) : la colonne libre la plus proche
    const f = F(p), s = g.L.s; let u = (X - g.ox) / s - f.w / 2, v = (Y - g.oy) / s - f.h / 2; if (u < -1.3 || u > g.L.w - f.w + 1.3 || v > g.L.h - f.h + 1.4 || g.ph !== 'jeu') return null;
    u = clamp(u, 0, g.L.w - f.w); let best = null, bd = 9;
    for (let x = Math.max(0, Math.floor(u)); x <= Math.ceil(u); x++) {
      const e = fall(p, f, x); if (!e) continue; const d = Math.abs(x - u) - (g.ghost?.x === x ? 0.15 : 0); if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  const put = (p, v) => F(p).q.forEach(([a, b]) => { g.grid[p.gy + b][p.gx + a] = v; });
  const loose = p => F(p).q.every(([a, b]) => { for (let y = p.gy + b - 1; y >= 0; y--) { const q = cell(p.gx + a, y); if (q && q !== p) return false; } return true; });   // rien au-dessus : il peut ressortir
  // Ce que valent les bagages tels qu'ils sont posés : aucun aller-retour ne peut rapporter.
  const full = y => g.grid[y].every(Boolean);
  const happy = p => p.k === 'chat' ? F(p).q.some(([a, b]) => p.gx + a === g.L.eye?.[0] && p.gy + b === g.L.eye[1]) : p.k === 'glaciere' ? g.bags.some(q => q !== p && q.k === p.k && touch(F(p).q, p.gx, p.gy, F(q).q, q.gx, q.gy)) : !!special(p.k);
  function worth() {
    const n = g.bags.reduce((a, p) => a + num(p), 0), A = g.L.w * g.L.h; g.fill = n / A; let v = (n * CELL + g.grid.filter((r, y) => full(y)).length * ROW * g.L.w);
    for (const p of g.bags) if (special(p.k) && happy(p)) v += special(p.k) * (p.k === 'glaciere' ? 0.5 : 1);
    return v + (n === A ? 100 * g.L.pay : 0);
  }
  // Plus aucun bagage du quai ne rentre : le bouton de départ s'allume.
  const stuck = () => !g.belt.flat().some(p => [0, 1, 2, 3].some(r => { const f = form(p.k, r, p.m); for (let x = 0; x <= g.L.w - f.w; x++) if (fall(p, f, x)) return true; return false; }));
  function tally(p) { const v = g.bank + worth(), d = v - g.score; g.score = v; env.score(v); if (d > 0 && p) p.gain = d; }

  /* ---------- Gestes ---------- */
  function pick(x, y) {                    // bagage sous le doigt
    for (const b of [0, 1]) for (const p of g.belt[b]) if (Math.abs(x - p.x) < 58 && y > RAIL[b] - 98 && y < RAIL[b] + 14) return p;
    const p = cell(Math.floor((x - g.ox) / g.L.s), Math.floor((y - g.oy) / g.L.s)); return g.ph === 'jeu' && p?.at === 'soute' ? p : null;
  }
  const BTN = () => [g.ox + g.L.w * g.L.s - 62, BOT + 21];
  function take(p, x, y) { g.hand = { p, x, y, sx: x, sy: y, go: false, from: p.at, t: g.clock }; }
  const non = () => snd.tone(170, 0.1, { type: 'square', v: 0.05 });
  function lift() {                        // le doigt a bougé : le bagage quitte sa place
    const h = g.hand, p = h.p; h.go = true;
    if (h.from === 'soute') { if (!loose(p)) { p.no = 1; g.hand = null; non(); return; } put(p, null); g.bags.splice(g.bags.indexOf(p), 1); g.rows = g.rows.map((v, y) => +(v && full(y))); h.old = [p.gx, p.gy]; g.reprises++; }
    p.at = 'main'; p.sq = -0.6; snd.tone(300, 0.08, { type: 'triangle', v: 0.1, to: 560 }); env.vib(8);
  }
  // Le bagage flotte au-dessus du doigt et monte un peu plus vite que lui : il reste toujours visible.
  const float = h => [h.x, h.y - 34 - F(h.p).h * g.L.s / 2 - (h.from === 'tapis' ? Math.max(0, h.sy - h.y) * 0.25 : 0)];
  const finger = (p, x, y, sy) => { const Y = g.oy + y * g.L.s + F(p).h * g.L.s + 34, k = sy === undefined ? 0 : 0.25; return [g.ox + (x + F(p).w / 2) * g.L.s, (Y + k * (sy ?? 0)) / (1 + k)]; };   // pour les robots : où mettre le doigt
  function turn(p) { p.r = (p.r + 1) % 4; p.a = -TAU / 4; p.sq = 0.4; g.tours++; snd.tone(420, 0.09, { type: 'triangle', v: 0.1, to: 640 }); env.vib(6); }
  // Taper un bagage déjà posé : il pivote sur place et retombe, si rien ne repose dessus et s'il rentre encore dans sa colonne.
  function pivot(p) {
    const r = p.r, f = F(p), c = [p.gx, p.gy], X = cx(p), Y = cy(p), same = e => F(p).q.every(([a, b]) => f.q.some(([u, v]) => c[0] + u === e.x + a && c[1] + v === e.y + b));
    if (p.land && loose(p)) {
      put(p, null);
      for (let t = 1; t < 4; t++) {
        p.r = (r + t) % 4; const e = aim(p, X, Y); if (!e || same(e) || Math.abs(e.x + F(p).w / 2 - c[0] - f.w / 2) > 1) continue;
        p.gx = e.x; p.gy = e.y; put(p, p); p.land = false; p.v = 60; p.a = -TAU / 4; p.sq = 0.4; g.tours++; g.rows = g.rows.map((v, y) => +(v && full(y))); snd.tone(420, 0.09, { type: 'triangle', v: 0.1, to: 640 }); env.vib(6); tally(p); g.free = stuck(); return;
      }
      p.r = r; put(p, p);
    }
    p.no = 1; non();
  }
  function down(x, y) {
    if (g.over || g.ph === 'part') return; if (g.hand) return;
    const [bx, by] = BTN(); if (g.ph === 'jeu' && Math.abs(x - bx) < 62 && Math.abs(y - by) < 22) { if (g.free) { g.btn = true; snd.tap(); } else { g.no = 1; non(); if (!fx.p.some(q => q.k === 2)) fx.text(200, by + 26, 'Il reste de la place', '#ffffff', 16, 1.1); } return; }
    const p = pick(x, y); if (p) take(p, x, y); g.touch = true;
  }
  const onBtn = (x, y) => { const [a, b] = BTN(); return Math.abs(x - a) < 66 && Math.abs(y - b) < 30; };
  function move(x, y) {
    if (g.over || g.ph === 'part') return; const h = g.hand;
    if (g.btn) { g.btn = onBtn(x, y); return; }
    if (!h) { if (g.touch) { const p = pick(x, y); if (p?.at === 'tapis') take(p, x, y); } return; }
    h.x = x; h.y = y; if (!h.go && Math.hypot(x - h.sx, y - h.sy) > 10) lift(); if (g.hand?.go) g.ghost = aim(h.p, ...float(h));
  }
  function up(x, y) { if (g.btn) { g.btn = false; if (onBtn(x, y) && g.free) launch(); return; } if (g.hand && x !== undefined) move(x, y); g.touch = false; const h = g.hand; g.hand = null; if (!h) return; if (!h.go) { if (h.from === 'tapis') turn(h.p); else pivot(h.p); } else if (g.clock - h.t < 0.25 && Math.hypot(h.x - h.sx, h.y - h.sy) < 30 && (h.old || !g.ghost)) { g.ghost = null; h.y = 0; drop(h); if (h.old) { h.p.land = true; pivot(h.p); h.p.land = false; } else turn(h.p); } else drop(h); }
  function drop(h) {
    const p = h.p, e = g.ghost; g.ghost = null;
    if (e) {
      p.gx = e.x; p.gy = e.y; p.at = 'soute'; p.v = 260; p.land = false; put(p, p); g.bags.push(p); g.poses++; tally(p);
      if (h.from === 'tapis') { const b = g.belt[0].includes(p) ? 0 : 1, i = g.belt[b].indexOf(p); p.slot = [b, i]; g.belt[b].splice(i, 1); feed(b); }
    } else if (h.from === 'soute' && h.y > BOT + 40) {                       // rendu au quai : il reprend sa place, le dernier arrivé attend son tour
      let [b, i] = p.slot; if (g.belt[b].length > 2 && g.belt[1 - b].length < 3) b = 1 - b;
      if (g.belt[b].length > 2) { const q = g.belt[b].pop(); g.bye.push({ ...q, v: 60, d: 1 }); g.queue.unshift(q); }
      g.belt[b].splice(i, 0, p); p.at = 'tapis'; tally(); snd.tone(300, 0.14, { v: 0.08, to: 180 });
    } else if (h.old) { [p.gx, p.gy] = h.old; p.at = 'soute'; p.v = 260; p.land = false; put(p, p); g.bags.push(p); }
    else { p.at = 'tapis'; if (h.y < BOT + 20) p.no = 1; snd.tone(300, 0.14, { v: 0.08, to: 180 }); }
    const free = g.free; g.free = g.bags.length > 0 && stuck(); if (g.free && !free && g.fill < 1) { const [x, y] = BTN(); fx.ring(x, y, '#ffffff', 20, 74, 0.5, 6); snd.note(7, { at: 0.18 }); }
  }
  function cancel() { g.btn = false; const h = g.hand; g.touch = false; g.hand = null; if (h?.go) { g.ghost = null; h.y = 0; drop(h); } }

  /* ---------- Atterrissage d'un bagage, décollage de la navette ---------- */
  function landed(p) {
    p.land = true; p.sq = 1; const f = F(p), s = g.L.s, n = f.q.length, x = cx(p), y = cy(p) + f.h * s / 2; snd.thud(0.14 + n * 0.025); snd.note(Math.min(g.chain++, 14), { d: 0.2 }); env.vib(6 + n * 2); fx.shake(n * 0.5);
    fx.burst(x, y, ['#e9c79a', '#ffffff'], 4 + n, { sp: 70 + n * 8, r: 3.4, g: -30, life: 0.4 });
    if (p.gain) { fx.text(x, cy(p) - 6, '+' + nf(p.gain), '#ffffff', p.gain > 40 ? 22 : 16, 0.8); p.gain = 0; }
    if (special(p.k) && happy(p) && !p.told) {
      p.told = true; if (p.k === 'chat') { snd.tone(620, 0.16, { type: 'triangle', v: 0.1, to: 980 }); snd.tone(980, 0.24, { type: 'triangle', v: 0.09, to: 560, at: 0.16 }); }
      else if (p.k === 'octave') { snd.tone(95, 0.45, { type: 'sawtooth', v: 0.1, to: 60 }); fx.shake(9); fx.freeze(0.05); } else [9, 12].forEach((k, i) => snd.note(k, { at: i * 0.07, d: 0.2 }));
      fx.ring(x, cy(p), '#ffffff', 12, 60, 0.45, 6); fx.burst(x, cy(p), p.k === 'glaciere' ? ['#d8f7ff', '#ffffff'] : ['#ffd83d', '#ffffff'], 12, { sp: 170, r: 4.5 });
    }
    let k = 0; g.grid.forEach((r, j) => { const on = r.every(q => q?.land); if (on && !g.rows[j]) { g.rows[j] = 1; const yy = g.oy + (j + 0.5) * s; for (const e of [0, 0.5, 1]) fx.burst(g.ox + e * g.L.w * s, yy, ['#7dffb0', '#ffffff'], 5, { sp: 160, r: 4 }); [4, 6, 8].forEach((m, i) => snd.note(m + k * 2 + g.rows.filter(Boolean).length, { at: 0.05 + i * 0.06 })); g.glad = 1; k++; } else if (!on) g.rows[j] = 0; });
    if (g.fill === 1 && g.bags.every(q => q.land)) launch();
  }
  function launch() {
    if (g.ph !== 'jeu') return; g.btn = false; if (g.hand) { const h = g.hand; g.hand = null; if (h.go) { if (!g.ghost && !h.old) h.y = 0; drop(h); } } g.touch = false;
    for (const p of g.bags) { p.land = true; p.x = cx(p); p.y = cy(p); p.s = g.L.s; p.gain = 0; }
    g.ph = 'part'; g.pt = 0; const f = g.fill, A = g.L.w * g.L.h, hole = Math.round(A * (1 - f)), n = g.lv + 1, bonus = n >= MAIN && n < MAX && BONUS.find(b => g.time >= b.min), last = n >= MAIN && !bonus, serie = f === 1 ? g.serie + 1 : 0, prime = serie > 1 ? serie * SERIE : 0, fini = serie ? 0 : g.serie, fast = last ? Math.round(g.time * 4) * (g.out.filter(v => v === 1).length + (f === 1)) : 0;   // l'avance finale vaut 4 points par seconde et par soute pleine
    if (bonus) { at = n; next = craft(seed, n, bonus); }
    g.bank = g.score = g.bank + worth() + prime + fast; g.serie = serie; env.score(g.score); g.out.push(+f.toFixed(3)); g.jig = clamp((0.92 - f) * 2.2, 0, 1);
    if (f === 1) { env.feat?.(); say('Soute pleine !', prime ? (fast ? 'Série et avance : +' : 'Série de ' + serie + ' : +') + nf(prime + fast) : fast ? 'Avance : +' + nf(fast) : g.lv < MAIN - 1 && g.left > 1 ? '+' + Math.round(g.left) + ' s pour les bonus' : '', 1.3, 29); snd.win(); fx.freeze(0.06); for (let i = 0; i < 5; i++) fx.burst(g.ox + g.L.w * g.L.s * i / 4, 240, ['#ffd83d', '#ff5a4d', '#7dffb0', '#3aa0ff'], 12, { sp: 300, r: 5.5, up: 160, life: 1.1 }); }
    else { say(f >= CALE ? 'Presque !' : f > 0 ? 'Ça ballotte !' : 'Décollage à vide', hole + (hole > 1 ? ' cases vides' : ' case vide') + (fini > 1 ? ', série finie' : ''), 1.3, 27); if (f >= CALE) { snd.note(6); snd.note(4, { at: 0.14, d: 0.3 }); } else { snd.tone(200, 0.4, { type: 'triangle', v: 0.1, to: 120 }); for (let i = 0; i < 5; i++) snd.noise(0.06, { v: 0.12, f: 300 + i * 160, at: 0.12 + i * 0.11 }); } }
    snd.noise(1.3, { v: 0.16, f: 180, to: 1500, at: 0.25 }); env.vib([20, 40, 60]);
    if (last) { g.over = true; env.end(1.9); if (f < 1 && g.out.filter(v => v === 1).length > 1) snd.good(); }
  }

  function update(dt) {
    g.clock += dt; g.pt += dt; for (const k of ['no', 'glad']) g[k] = Math.max(0, g[k] - dt * (k === 'no' ? 3 : 0.8));
    if (g.ph === 'jeu') {
      const a = Math.ceil(g.left); g.left -= dt; g.time = Math.max(0, g.time - dt); const b = Math.ceil(g.left); if (a !== b && b < 5 && b > 0) snd.tone(880, 0.08, { type: 'square', v: 0.05 });
      if (g.left <= 0) { g.left = 0; launch(); }
    } else if (g.ph === 'in') { const u = clamp(g.pt / 0.45, 0, 1); g.rx = 420 * (1 - ease(u)); if (u >= 1) { g.ph = 'jeu'; g.rx = 0; snd.thud(0.2); } }
    else { const u = g.pt - 0.5; g.ry = u > 0 ? -1500 * u * u : 0; if (u < 0.55 && Math.random() < 0.5) fx.burst(200 + (Math.random() - 0.5) * g.L.w * g.L.s * 0.8, BOT + 62, [CREAM, '#ffffff', '#ffd9a0'], 2, { sp: 210, r: 13, g: -60, life: 0.6 });
      if (u < 0.4) fx.shake(3); if (u > 0.62 && !g.over) { for (const l of g.belt) for (const p of l) g.bye.push({ ...p, v: -60 }); open(g.lv + 1); snd.noise(0.35, { v: 0.05, f: 500, to: 1300 }); } }
    // À droite : le temps de la soute, puis la réserve gagnée pour les soutes bonus
    const vol = g.ph === 'part', more = g.lv < MAIN && !g.over ? Math.floor(g.time - PLAN.slice(g.lv, MAIN).reduce((a, l, i) => a + (i ? l.T : vol ? 0 : g.left), 0) + 0.01) : 0;
    env.side(vol && more > 0 ? '+' + more + ' s' : Math.ceil(g.left) + ' s' + (more > 0 ? ' +' + more : ''), g.ph === 'jeu' && g.left <= 5);
    const go = 1 - Math.exp(-dt * 16); g.moving = false;
    for (const b of [0, 1]) for (const p of g.belt[b]) if (p.at === 'tapis') { const [x, y, s] = rest(p); if (p.x > x + 2) g.moving = true; p.x += (x - p.x) * go * 0.75; p.y += (y - p.y) * go; p.s += (s - p.s) * go; }
    if (g.moving) g.roll += dt * 220;
    const h = g.hand; if (h?.go) { const p = h.p, [x, y] = float(h), k = 1 - Math.exp(-dt * 34); p.vx = (x - p.x) * 0.012; p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.s += (g.L.s - p.s) * k; }
    for (const p of g.bags) if (!p.land) { p.x += (cx(p) - p.x) * go * 2; p.s += (g.L.s - p.s) * go * 2; p.v += dt * 5200; p.y = Math.min(cy(p), p.y + p.v * dt); if (p.y >= cy(p) - 0.5) { p.x = cx(p); p.y = cy(p); p.s = g.L.s; landed(p); if (g.ph === 'part') break; } }
    for (const l of [g.bags, ...g.belt, h ? [h.p] : []]) for (const p of l) { p.sq *= Math.exp(-dt * 11); p.a *= Math.exp(-dt * 20); p.no = Math.max(0, p.no - dt * 3.5); }
    for (const p of g.bye) { p.v += dt * 1500 * (p.d || -1); p.x += p.v * dt; } g.bye = g.bye.filter(p => p.x > -120 && p.x < 520);
    if (next && g.ph !== 'in') prepare();
    if (g.msg && (g.msg.t += dt) > g.msg.life) g.msg = null;
  }

  /* ---------- Rendu ---------- */
  function bag(c, p, t, jig = 0) {
    const f = F(p), w = f.w * U, h = f.h * U, k = p.s / U, col = BAG[p.k].col; c.save();
    c.translate(p.x + (p.no ? Math.sin(p.no * 22) * 4 * p.no : 0) + Math.sin(t * 31 + p.ph) * jig * 7, p.y + Math.cos(t * 37 + p.ph * 2) * jig * 5 + p.sq * f.h * p.s * 0.05);
    c.rotate((p.at === 'main' ? clamp(p.vx || 0, -0.2, 0.2) : 0) + Math.sin(t * 26 + p.ph) * jig * 0.12); c.scale(k * (1 + p.sq * 0.09), k * (1 - p.sq * 0.1));
    if (DECO[p.k]) { c.rotate(p.a); c.drawImage(art(p.k, p.r, p.m), -w / 2, -h / 2, w, h); }
    else {
      const e = p.a ? 1 - Math.abs(Math.sin(p.a * 2)) * 0.15 : 1; c.scale(e, e); c.translate(-w / 2, -h / 2); mass(c, f.q, U, 1.5, 1, dark(col, 0.42)); mass(c, f.q, U, 1.5, 6, col); if (p.k !== 'poisson') shine(c, f.q, U, light(col, 0.45)); c.translate(w / 2, h / 2);
      const q = g.hand?.go && g.hand.p !== p ? g.hand.p : null, d = q ? Math.hypot(q.x - p.x, q.y - p.y) || 1 : 1;
      if (p.k === 'chat') cat(c, w, h, t + p.ph, p.at === 'soute' && happy(p) && jig < 0.3, q ? [(q.x - p.x) / d, (q.y - p.y) / d] : [Math.sin(t), 0.3]); else if (p.k === 'poisson') fish(c, w, h, t + p.ph, jig > 0.3); else trunk(c, w, h, t, p.at === 'soute');
    }
    c.restore();
  }
  function backdrop(c, t) {
    const { x0, y0, x1, y1 } = view, B = pal.bg, w = x1 - x0;
    c.fillStyle = B; c.fillRect(x0, y0, w, y1 - y0);
    disc(c, x1 - 40, y0 + 120, 104, light(B, 0.32)); disc(c, x1 - 40, y0 + 120, 74, light(B, 0.6));
    disc(c, x0 + 46, 196, 58, '#dba06c'); c.save(); c.beginPath(); c.arc(x0 + 46, 196, 58, 0, TAU); c.clip(); for (const [y, h] of [[160, 14], [190, 9], [214, 18]]) { c.fillStyle = '#c98a4b'; c.fillRect(x0 - 20, y, 140, h); } c.restore();
    c.strokeStyle = CREAM; c.lineWidth = 6; c.beginPath(); c.ellipse(x0 + 46, 196, 92, 20, -0.28, -0.35, Math.PI + 0.35); c.stroke();
    for (const [a, y, l, v] of [[0.1, 96, 80, 5], [0.62, 60, 58, 8], [0.4, 268, 100, 6]]) { const x = x0 + ((a * w + t * v) % (w + 220)) - 110; rr(c, x - l / 2, y, l, 10, 5, light(B, 0.55)); rr(c, x - l / 4, y - 8, l * 0.6, 10, 5, light(B, 0.55)); }
    c.fillStyle = '#d3a06a'; c.beginPath(); c.moveTo(x0, 372); for (const [a, y] of [[0, 330], [0.1, 326], [0.16, 356], [0.3, 360], [0.4, 338], [0.6, 340], [0.68, 362], [0.8, 350], [0.86, 312], [1, 308]]) c.lineTo(x0 + a * w, y); c.lineTo(x1, 460); c.lineTo(x0, 460); c.fill();
    // Tour de contrôle et petite navette garée, derrière la piste
    rr(c, x1 - 38, 318, 14, 120, 2, '#a86a3a'); rr(c, x1 - 52, 292, 42, 30, 7, '#fff3df'); rr(c, x1 - 48, 299, 34, 12, 4, '#1c5fae'); rr(c, x1 - 33, 276, 4, 16, 1, '#a86a3a'); disc(c, x1 - 31, 275, 4.5, Math.sin(t * 4) > 0 ? '#ff5a4d' : '#a83a2c');
    c.fillStyle = '#fff3df'; c.beginPath(); c.moveTo(x0 + 14, 438); c.quadraticCurveTo(x0 + 10, 386, x0 + 26, 366); c.quadraticCurveTo(x0 + 42, 386, x0 + 38, 438); c.fill(); disc(c, x0 + 26, 396, 6, '#1c5fae'); c.fillStyle = '#e8433f'; c.beginPath(); c.moveTo(x0 + 14, 414); c.lineTo(x0 + 2, 440); c.lineTo(x0 + 16, 436); c.moveTo(x0 + 38, 414); c.lineTo(x0 + 50, 440); c.lineTo(x0 + 36, 436); c.fill();
    c.fillStyle = '#b9793f'; c.fillRect(x0, 436, w, y1 - 436); c.fillStyle = '#c98a4b'; c.fillRect(x0, 436, w, 7);
    const T = x0 - 160 + (t * 46) % (w + 520);                               // un petit train de chariots passe au fond
    for (let i = 0; i < 3; i++) { const x = T - i * 42; rr(c, x, 418 - (i ? 8 : 12), 34, i ? 8 : 24, 3, i ? '#1c5fae' : '#e8433f'); if (i) { rr(c, x + 4, 398, 12, 12, 3, ['#ffc531', '#35a853'][i - 1]); rr(c, x + 17, 394, 13, 16, 3, ['#8b4fd8', '#ff86b3'][i - 1]); } else rr(c, x + 18, 410, 11, 9, 2, '#fff3df'); rr(c, x + 1, 426, 32, 5, 2, '#7a4522'); disc(c, x + 8, 433, 4.5, INK); disc(c, x + 26, 433, 4.5, INK); }
  }
  function belts(c, t) {
    const { x0, x1, y1 } = view, w = x1 - x0;
    c.fillStyle = '#7b4a63'; c.fillRect(x0, 454, w, y1 - 454); c.fillStyle = '#87546c'; for (let y = 462; y < y1; y += 28) for (let x = x0 - (Math.round(y / 28) % 2 ? 30 : 0); x < x1; x += 60) c.fillRect(x, y, 56, 24);
    c.fillStyle = '#5f3650'; c.fillRect(x0, 454, w, 7);
    if (y1 > 716) { c.fillStyle = '#4a2a44'; const Y = 704 + bas; c.fillRect(x0, Y, w, y1 - Y); c.fillStyle = '#563250'; c.fillRect(x0, Y + 22, w, 5); c.save(); c.translate(0, bas); c.beginPath(); c.rect(x0, 704, w, 9); c.clip(); c.fillStyle = '#ffc531'; for (let x = x0 - 12; x < x1; x += 26) { c.beginPath(); c.moveTo(x, 713); c.lineTo(x + 9, 704); c.lineTo(x + 22, 704); c.lineTo(x + 13, 713); c.fill(); } c.restore(); }
    for (const b of [0, 1]) {
      const y = RAIL[b]; c.fillStyle = 'rgba(20,10,46,.18)'; c.fillRect(x0, y + 22, w, 9);
      for (const x of [22, 140, 260, 378]) { rr(c, x - 6, y + 14, 12, b ? 40 : 90, 0, '#4a2a44'); rr(c, x - 6, y + 14, 4, b ? 40 : 90, 0, '#6a4263'); };
      c.fillStyle = '#4a3560'; c.fillRect(x0, y - 3, w, 9); c.fillStyle = '#2b1c42'; c.fillRect(x0, y + 5, w, 17);
      c.fillStyle = '#6a5284'; for (let x = x0 - (g.roll % 24); x < x1; x += 24) c.fillRect(x, y - 3, 3, 9);
      for (const p of g.belt[b]) if (BAG[p.k].tag && p.at === 'tapis' && g.ph !== 'part') label(c, BAG[p.k].tag, p.x, y + 13.5, 14.5, '#ffe08a', null);
    }
  }
  const TRIM = ['#e8433f', '#1c5fae', '#1f9e6e', '#7a3fc4', '#e0761a', '#c22f7d'];
  function rocket(c, t) {
    const { w, h, s } = g.L, x0 = g.ox, y0 = g.oy, x1 = x0 + w * s, l = x0 - 20, r = x1 + 20, m = 200, col = TRIM[g.lv % 6], B = BOT + 42, tip = y0 - (h > 4 ? 66 : g.lv < 2 ? 106 : 84);
    const fire = g.ph === 'part' ? clamp((g.pt - 0.2) * 3, 0, 1) : g.ph === 'in' ? 0.25 : 0, n = g.lv < 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const x = m + (i - (n - 1) / 2) * (w * s / n);
      if (fire) { const H = 120 * fire * (0.8 + 0.2 * Math.sin(t * 60 + i * 2)); c.fillStyle = '#ff8a2b'; c.beginPath(); c.moveTo(x - 22, B + 12); c.quadraticCurveTo(x - 22, B + H * 0.6, x, B + 12 + H); c.quadraticCurveTo(x + 22, B + H * 0.6, x + 22, B + 12); c.fill(); c.fillStyle = '#ffe27a'; c.beginPath(); c.moveTo(x - 12, B + 12); c.quadraticCurveTo(x - 12, B + H * 0.4, x, B + 12 + H * 0.6); c.quadraticCurveTo(x + 12, B + H * 0.4, x + 12, B + 12); c.fill(); }
      c.fillStyle = '#4a3560'; c.beginPath(); c.moveTo(x - 16, B - 2); c.lineTo(x + 16, B - 2); c.lineTo(x + 23, B + 15); c.lineTo(x - 23, B + 15); c.fill(); rr(c, x - 23, B + 11, 46, 5, 2, '#2b1c42');
    }
    for (const k of [-1, 1]) { const e = k < 0 ? l : r; c.fillStyle = k < 0 ? col : dark(col, 0.25); c.beginPath(); c.moveTo(e - k * 4, B - 88); c.quadraticCurveTo(e + k * 23, B - 60, e + k * 23, B + 14); c.quadraticCurveTo(e + k * 8, B - 6, e - k * 6, B - 4); c.fill(); }
    const hull = () => { c.beginPath(); c.moveTo(l, B - 12); c.lineTo(l, y0 - 4); c.bezierCurveTo(l + 4, y0 - 48, m - 60, tip, m, tip); c.bezierCurveTo(m + 60, tip, r - 4, y0 - 48, r, y0 - 4); c.lineTo(r, B - 12); c.quadraticCurveTo(r, B, r - 12, B); c.lineTo(l + 12, B); c.quadraticCurveTo(l, B, l, B - 12); };
    c.fillStyle = CREAM; hull(); c.fill(); c.save(); hull(); c.clip();
    c.fillStyle = '#e3c7a4'; c.fillRect(r - 13, tip, 20, 500); c.fillRect(l, B - 6, r - l, 8); c.fillStyle = col; c.fillRect(l, tip - 4, r - l, 26); c.fillStyle = dark(col, 0.25); c.fillRect(l, tip + 22, r - l, 4); c.restore();
    // Pépin aux commandes
    const py = y0 - 36; disc(c, m, py + 2, 28, '#d9b48c'); disc(c, m, py, 27, col); disc(c, m, py, 22, '#8fd8f5'); c.save(); c.beginPath(); c.arc(m, py, 22, 0, TAU); c.clip(); c.translate(m, py + 12 - g.glad * Math.abs(Math.sin(t * 12)) * 5); const bad = g.ph === 'part' ? g.jig > 0.3 : g.ph === 'jeu' && g.left < 4 && g.fill < CALE; pepin(c, { t, mood: bad ? 'peur' : g.glad > 0 || g.ph === 'part' ? 'joie' : 'ok', flap: g.glad > 0 ? 1 : 0 }); c.restore();
    for (let i = 0; i < g.serie; i++) star(c, m + (i % 2 ? 1 : -1) * (42 + (i >> 1) * 19), py + 4, 9, '#ffb400');   // une étoile par soute pleine d'affilée
    // La soute en coupe
    rr(c, x0 - 6, y0 - 6, w * s + 12, h * s + 12, 10, '#c9a27c'); rr(c, x0 - 3, y0 - 3, w * s + 6, h * s + 6, 7, '#2a1a40');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rr(c, x0 + x * s + 2, y0 + y * s + 2, s - 4, s - 4, 6, '#3b2857');
    const e = g.L.eye; if (e) { const X = x0 + (e[0] + 0.5) * s, Y = y0 + (e[1] + 0.5) * s, on = g.hand?.go && g.hand.p.k === 'chat' ? 1 + Math.sin(t * 10) * 0.07 : 1; disc(c, X, Y, s * 0.42 * on, '#ffc531'); disc(c, X, Y, s * 0.33 * on, '#3aa0ff'); disc(c, X + 4, Y + 5, s * 0.15, '#ffffff'); disc(c, X - 6, Y - 6, 2, '#ffffff'); disc(c, X + 5, Y - 8, 1.5, '#ffffff'); }
    for (const p of g.bags) if (p.k === 'poisson' && p.land) for (const [a, b] of F(p).q) { const X = p.gx + a, Y = p.gy + b - 1; if (Y >= 0 && !cell(X, Y)) { const u = x0 + X * s, v = y0 + Y * s; line(c, '#ff5a4d', 4.5, u + 14, v + 14, u + s - 14, v + s - 14); line(c, '#ff5a4d', 4.5, u + s - 14, v + 14, u + 14, v + s - 14); } }
    // Un voyant par rangée pleine
    for (let y = 0; y < h; y++) { const Y = y0 + (y + 0.5) * s, on = g.rows[y]; for (const X of [x0 - 13, x1 + 13]) { disc(c, X, Y, 6, on ? '#0f7a45' : '#c9a27c'); disc(c, X, Y - 1, on ? 5 : 4, on ? '#4be08a' : '#a37f5e'); } if (on) line(c, '#ffffff', 2, x0 - 16, Y - 1, x0 - 14, Y + 1.5, x0 - 10, Y - 3.5); }
    if (g.ghost) { const f = F(g.hand.p); c.save(); c.translate(x0 + g.ghost.x * s, y0 + g.ghost.y * s); mass(c, f.q, s, 1.5, 1.5, '#ffffff'); mass(c, f.q, s, 5, 5, mix(BAG[g.hand.p.k].col, '#3b2857', 0.45), 5, 6); c.restore(); }
    for (const p of g.bags) if (p.land) bag(c, p, t, g.ph === 'part' && g.pt > 0.15 ? g.jig : 0);
    for (const p of g.bags) if (p.k === 'glaciere' && p.land && happy(p)) { const q = g.bags.find(q => q !== p && q.k === p.k && q.land); if (q && g.bags.indexOf(q) > g.bags.indexOf(p)) { const X = (p.x + q.x) / 2, Y = (p.y + q.y) / 2; disc(c, X, Y, 11, '#ffffff'); disc(c, X, Y, 9, '#1c86c4'); flake(c, X, Y, 6, '#ffffff', 2); } }
    // Remplissage et bouton de départ
    const [bx, by] = BTN(), ready = g.free && g.ph === 'jeu' && g.fill < 1, k = g.no ? Math.sin(g.no * 22) * 4 * g.no : 0, ok = g.fill === 1;
    label(c, Math.floor(g.fill * 100) + ' %', x0 + (g.lv ? 42 : 34), by + 1, 19, ok ? '#0f7a45' : '#3b2010', null);
    rr(c, bx - 58 + k, by - 13, 116, 31, 11, ready ? dark(col, 0.4) : '#c9a27c'); const z = g.btn ? 3 : ready ? -Math.abs(Math.sin(t * 5)) * 5 : 0; rr(c, bx - 58 + k, by - 16 + z, 116, 30, 11, ready ? col : '#e3c7a4'); label(c, 'Décoller', bx + k, by + z, 15, ready ? '#ffffff' : '#a37f5e', null);
  }
  // Avant le premier toucher, une main montre les deux gestes : taper pour tourner, puis monter le bagage dans la soute.
  function demo(c, t) {
    const p = g.belt[0][1], q = p?.sol; if (!q) return; const n = (q.r - p.r + 4) % 4, u = t % (3 + n * 0.5), A = 0.5 + n * 0.5, S = u >= A, [x, y, s] = rest(p), m = { ...p, x, y, s, at: 'tapis' };
    m.r = (p.r + Math.min(n, Math.floor(u / 0.5))) % 4; const w = u % 0.5; if (!S && u >= 0.5) m.a = -TAU / 4 * Math.exp(-w * 20); let X = x, Y = y + 6, bas = !S && w > 0.36 ? 1 : 0;
    if (S) { const k = clamp((u - A) / 1.1, 0, 1), e = k * k * (3 - 2 * k), [a, b] = finger(m, q.x, q.y); X = lerp(x, a, e); Y = lerp(y + 6, b, e); bas = k < 1 ? 1 : 0; m.x = lerp(x, a, e); m.y = lerp(y, g.oy + (q.y + F(m).h / 2) * g.L.s, e); m.s = lerp(s, g.L.s, e); }
    if (S) { c.save(); c.globalAlpha = 0.35; c.translate(g.ox + q.x * g.L.s, g.oy + q.y * g.L.s); mass(c, F(m).q, g.L.s, 1.5, 1.5, '#ffffff'); c.restore(); }
    bag(c, m, t); const R = 21 - bas * 5; disc(c, X, Y, R, INK); disc(c, X, Y, R - 6, '#ffffff');
  }
  function draw(c, t) {
    backdrop(c, t); belts(c, t);
    c.fillStyle = '#8a5a34'; c.fillRect(view.x0, 444, view.x1 - view.x0, 6); c.fillStyle = '#6b3d22'; c.fillRect(view.x0, 450, view.x1 - view.x0, 4);
    for (const p of g.bye) bag(c, p, t);
    for (const l of g.belt) for (const p of l) if (p.at === 'tapis' && (g.clock || g.hand || p !== g.belt[0][1])) bag(c, p, t);
    if (!g.tours && g.lv < 2 && g.ph === 'jeu') for (const l of g.belt) for (const p of l) if (p.at === 'tapis' && p.k !== 'boite' && (g.clock || p !== g.belt[0][1])) { const f = F(p), X = p.x + f.w * p.s / 2 + 5, Y = p.y - f.h * p.s / 2 - 5; disc(c, X, Y, 11, '#ffffff'); c.strokeStyle = INK; c.lineWidth = 2.6; c.lineCap = 'round'; const a = t * 2 % TAU; c.beginPath(); c.arc(X, Y, 5.6, a, a + 4.4); c.stroke(); const e = a + 4.6, u = X + Math.cos(e) * 5.6, v = Y + Math.sin(e) * 5.6; c.fillStyle = INK; c.beginPath(); c.moveTo(u - Math.sin(e) * 4, v + Math.cos(e) * 4); c.lineTo(u + Math.cos(e) * 4.2, v + Math.sin(e) * 4.2); c.lineTo(u - Math.cos(e) * 4.2, v - Math.sin(e) * 4.2); c.fill(); }
    c.save(); c.translate(g.rx, g.ry); rocket(c, t); for (const p of g.bags) if (!p.land) bag(c, p, t);
    const o = g.ph === 'part' && g.bags.find(p => p.k === 'octave'); if (o) { const u = back(clamp((g.pt - 0.2) / 0.3, 0, 1)); c.save(); c.translate(o.x, o.y - 40); c.scale(u * 0.95, u * 0.95); octave(c, { t: t * 3, mood: 'content', arms: i => [(i < 3 ? -1 : 1) * (34 + i % 3 * 16), -20 + Math.sin(t * 14 + i) * 14 - i % 3 * 8] }); c.restore(); }
    c.restore();
    if (g.over) for (const l of g.belt) for (const p of l) if (p.k === 'octave') { const u = back(clamp((g.pt - 0.3) / 0.3, 0, 1)); c.save(); c.translate(p.x + Math.sin(t * 40) * 2, p.y - 34); c.scale(u * 0.85, u * 0.85); octave(c, { t: t * 3, mood: 'grogne', arms: i => [(i < 3 ? -1 : 1) * (36 + i % 3 * 16), -14 + Math.sin(t * 20 + i * 2) * 22] }); c.restore(); }
    if (g.hand?.go) { const p = g.hand.p; bag(c, p, t); } if (!g.clock && !g.hand) demo(c, t);
    if (g.msg) { const m = g.msg, a = m.t < 0.16 ? back(m.t / 0.16) : 1; c.globalAlpha = clamp((m.life - m.t) * 5, 0, 1); const X = 200 + (g.ph === 'in' ? g.rx : 0); label(c, m.s, X, m.y, m.size * a); if (m.sub) label(c, m.sub, X, m.y + 34, 17, '#ffe08a'); c.globalAlpha = 1; }
  }
  open(0);
  return { update, draw, down, move, up, cancel, key(k) { if (k !== 'r' && k !== 'R') return false; const p = g.hand?.p; if (p && !g.over) { turn(p); if (g.hand.go) g.ghost = aim(p, ...float(g.hand)); } return true; }, hint: [200, -400], g, form, BAG, F, fits, fall, finger, rest, BTN, worth };
}
