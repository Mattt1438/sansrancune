// La tour : Pépin en armure de casseroles choisit dans quel ordre vider les salles. Chaque tour est résolue d'avance : l'ordre fait tout.
import { TAU, clamp, lerp, ease, back, light, dark, mix, nf, rng, label } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#1b1035', STEEL = '#aebbe0', RED = '#e5253f', GOLD = '#ffd23f', TIME = 55, EXTRA = 4, PITCH = 560, HOP = 0.17, X0 = 74, XW = 306;
const HIGH = [0, 0, 150, 124, 107, 88];    // hauteur d'un étage selon le nombre d'étages

/* ---------- Règles ----------
   Chaque étage est une file : on prend sa première salle encore pleine. Le nombre de tours joués ne dépend que des salles vidées,
   et plus de force n'est jamais pire. Le meilleur nombre par état (quelques centaines d'états) donne donc l'ordre parfait exact.
   Salles : m monstre, g levure (grossit), v pingouin (vole), c coffre, p potion, t piège, k clé. f : salles par étage, S : nombre final parfait, b : force d'Octave. */
export const PLAN = [
  { f: [2, 2], n: 5, S: 30, b: 0.4, bag: '', want: 1 },
  { f: [2, 2, 2], n: 6, S: 70, b: 0.42, bag: 'p', want: 0.7, say: 'Potion : double ton nombre' },
  { f: [2, 2, 2], n: 8, S: 100, b: 0.45, bag: 'ptc', want: 0.55, say: 'Piège : coupe ton nombre en deux' },
  { f: [2, 2, 2], n: 8, S: 130, b: 0.45, bag: 'pxc', want: 0.75, say: 'Fissures : l’étage va tomber' },
  { f: [2, 3, 2], n: 12, S: 165, b: 0.5, bag: 'ptv', want: 0.55, say: 'Pingouin : te vole à chaque coup' },
  { f: [2, 3, 2], n: 10, S: 200, b: 0.5, bag: 'ptkl', want: 0.55, say: 'Clé : ouvre le cadenas' },
  { f: [2, 2, 2, 2], n: 9, S: 240, b: 0.52, bag: 'pptg', inc: 4, want: 0.5, say: 'Levure : grossit à chaque coup' },
  { f: [2, 3, 3, 2], n: 12, S: 290, b: 0.55, bag: 'pptgvx', want: 0.45, say: 'La dernière !' },
];
const val = new Float64Array(1024), still = r => r.k === 'p' || r.k === 'k' || r.k === 't';
const worth = (r, t) => r.v + (r.g || 0) * t;
const hit = (r, n, t) => r.k === 'p' ? n * 2 : r.k === 't' ? Math.ceil(n / 2) : r.k === 'k' ? n : r.k === 'c' ? n + r.v : n > worth(r, t) ? n + worth(r, t) : 0;   // 0 : trop fort
const sum = d => d.reduce((a, k) => a + k, 0);
const open1 = (L, d, i, t) => { const f = L.f[i], r = f.r[d[i]]; return r && !(r.lock && d[L.key[0]] <= L.key[1]) && !(f.crack && t >= f.crack) ? r : null; };
// Joue la première salle de l'étage i : le nouveau nombre, ou 0 si le monstre gagne. Le pingouin se sert après chaque coup, tant qu'il est là.
function play(L, d, i, n, t) {
  const r = open1(L, d, i, t), m = r ? hit(r, n, t) : 0, v = L.thief;
  return m && v && r.k !== 'v' && d[v[0]] <= v[1] ? Math.max(1, m - L.f[v[0]].r[v[1]].g) : m;
}
export function study(L, d0 = null, n0 = L.n) {   // le plus grand nombre possible avant Octave
  const F = L.f, w = [], d = F.map(() => 0); let N = 1, best = n0;
  for (const f of F) { w.push(N); N *= f.r.length + 1; }
  val.fill(0, 0, N); val[d0 ? d0.reduce((a, k, i) => a + k * w[i], 0) : 0] = n0;
  for (let v = 0; v < N; v++) {
    const n = val[v];
    if (n) { const t = sum(d); best = Math.max(best, n); for (let i = 0; i < F.length; i++) { const m = play(L, d, i, n, t); if (m > val[v + w[i]]) val[v + w[i]] = m; } }
    for (let i = 0; i < F.length && ++d[i] > F[i].r.length; i++) d[i] = 0;
  }
  return best;
}
function rule(L, cost) {                   // ce que donne une règle toute faite, appliquée sans réfléchir
  const d = L.f.map(() => 0); let n = L.n, top = n;   // il monte voir Octave au meilleur moment
  for (let t = 0; ; t++) { let b = -1, c = 1e9; for (let i = 0; i < d.length; i++) if (play(L, d, i, n, t)) { const q = cost(L.f[i].r[d[i]], t); if (q < c) { c = q; b = i; } } if (b < 0) return top; top = Math.max(top, n = play(L, d, b, n, t)); d[b]++; }
}
const RULES = [
  (r, t) => r.k === 't' ? 1e6 : r.k === 'p' || r.k === 'k' ? 0 : worth(r, t),           // le plus petit d'abord
  (r, t) => r.k === 't' ? 1e6 : r.k === 'p' ? 1e5 : worth(r, t),                       // les potions à la fin
  (r, t) => r.k === 't' ? 1e6 : r.k === 'p' ? 1e5 : -worth(r, t),                      // le plus gros d'abord
  (r, t) => r.k === 't' || r.k === 'k' || r.k === 'v' ? 0 : r.k === 'p' ? 1e5 : r.k === 'g' ? 1e4 : worth(r, t),   // les pièges d'abord, potions et levure à la fin
];
function deal(R, S) {
  const F = S.f.map(n => ({ r: Array(n).fill(null) })), L = { n: S.n, f: F }, d = F.map(() => 0);
  for (const k of [...S.bag].sort((a, b) => 'lxkvgtpc'.indexOf(a) - 'lxkvgtpc'.indexOf(b))) {
    if (k === 'x') { L.x = R.pick(d.map((_, i) => i).filter(i => i !== L.lock?.[0])); F[L.x].crack = R.int(3, 5); continue; }
    const l = []; F.forEach((f, i) => f.r.forEach((r, j) => { const last = j === f.r.length - 1; if (!r && (k === 'l' ? last : k === 'k' ? i !== L.lock[0] && i !== L.x : k === 'v' ? i !== L.x && j : k === 't' ? !last : k === 'p' ? !last || R() < 0.3 : true)) l.push([i, j]); }));
    if (!l.length) return null;
    const p = R.pick(l), r = F[p[0]].r[p[1]] = { k: k === 'l' ? R() < 0.5 ? 'c' : 'm' : k, v: 0 };
    if (k === 'l') { L.lock = p; r.lock = true; } else if (k === 'k') L.key = p; else if (k === 'v') { L.thief = p; r.g = Math.max(1, Math.round(S.n / 5)); } else if (k === 'g') r.g = S.inc || Math.round(S.S / 70);
  }
  for (const f of F) f.r = f.r.map(r => r || { k: 'm', v: 0 });
  const nb = k => S.bag.split(k).length - 1, mon = F.flatMap(f => f.r).filter(r => !still(r)).length, u = (S.S / S.n / 2 ** (nb('p') - nb('t') * 0.5)) ** (1 / mon) - 1;
  // Un ordre au hasard, chaque monstre réglé juste sous Pépin : la tour est toujours faisable.
  for (let n = S.n, t = 0; ; t++) {
    const l = d.flatMap((_, i) => { const r = open1(L, d, i, t); return r ? Array(r.k === 'p' ? 1 : r.k === 't' ? 6 : 3).fill(i) : []; }); if (!l.length) break;
    const i = R.pick(l), r = F[i].r[d[i]]; if (!still(r) && (r.v = clamp(Math.round(n * u * R.range(0.5, 1.6)), 1, n - 1) - (r.g || 0) * t) < 1) return null;
    if (!(n = play(L, d, i, n, t))) return null; d[i]++;
  }
  for (const f of F) for (const r of f.r) if (!still(r) && !r.v) r.v = Math.round(S.S * R.range(0.05, 0.2));
  return L;
}
function twist(R, L) {
  const M = { ...L, f: L.f.map(f => ({ ...f, r: f.r.map(r => ({ ...r })) })) }, l = M.f.flatMap(f => f.r).filter(r => r.v), a = R.pick(l), b = R.pick(l);
  if (R() < 0.4) [a.v, b.v] = [b.v, a.v]; else a.v = Math.max(1, Math.round(a.v * R.range(0.6, 1.5))); return M;
}
// Tirage du jour : on garde la tour qui atteint le nombre visé (même générosité chaque jour) et où les règles toutes faites échouent.
// Générateur : un candidat par pas de simulation pendant la tour précédente, donc aucun à-coup.
function* forge(seed, i) {
  const S = PLAN[i], R = rng(seed + i * 0x9e3779b1 >>> 0); let b = null, e = 1e9;
  for (let k = 0; (k < 600 && e > 0.02) || !b; k++) {
    yield; const L = b && k % 5 ? twist(R, b) : deal(R, S); if (!L) continue;
    L.top = study(L); L.boss = Math.max(3, Math.round(L.top * S.b)); L.best = L.top + L.boss; L.rules = RULES.map(q => rule(L, q) / L.top);
    let v = 3 * Math.abs(L.best - S.S) / S.S + 2 * Math.max(0, L.rules[0] - S.want) + 2.5 * Math.max(0, Math.max(...L.rules) - (S.want + 1) / 2) + (i > 1 && Math.max(...L.rules) >= 1 ? 0.5 : 0) + Math.max(0, 0.25 - L.rules[0]);
    // Fissure ou cadenas qui ne changent rien à l'ordre parfait : tour refusée. Premier coup qui condamne la tour : refusée aussi.
    if (v < e && L.x !== undefined && study({ ...L, f: L.f.map(f => ({ r: f.r })) }) === L.top) v += 0.5;
    if (v < e && L.lock && study({ ...L, f: L.f.map((f, i) => i === L.lock[0] ? { ...f, r: f.r.slice(0, L.lock[1]) } : f) }) === L.top) v += 0.5;
    if (v < e) L.f.forEach((_, i) => { const d = L.f.map((_, k) => +(k === i)), m = play(L, d.map(() => 0), i, L.n, 0); if (m && study(L, d, m) <= L.boss) v += 10; });
    if (v < e) { e = v; b = L; }
  }
  b.f.forEach(f => f.r.forEach(r => { r.sp = R.int(0, 5); r.deco = R.int(0, 5); r.wall = R.int(0, 5); })); return b;
}
const finish = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
export const craft = (seed, i) => finish(forge(seed, i));

/* ---------- Dessins ---------- */
const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
const rect = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const poly = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const HUE = ['#22b36b', '#f0562f', '#8b3dff', '#2b4fd8', '#12a5b0', '#d42f6b'];
// Yeux : méchant, peur (petites pupilles), rire, ko. La forme change, pas la couleur.
function eyes(c, y, gap, r, mood, t, one = false) {
  for (const s of one ? [0] : [-1, 1]) {
    const x = s * gap;
    if (mood === 'ko') { line(c, INK, 2.6, x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7); line(c, INK, 2.6, x + r * 0.7, y - r * 0.7, x - r * 0.7, y + r * 0.7); continue; }
    if (mood === 'rire') { c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(x, y + r * 0.4, r * 0.8, Math.PI, TAU); c.stroke(); continue; }
    const p = mood === 'peur'; disc(c, x, y, r * (p ? 1.15 : 1), '#ffffff'); disc(c, x - (p ? 0 : r * 0.25), y + (p ? 0 : r * 0.15), r * (p ? 0.28 : 0.52), INK);
    if (!p) line(c, INK, 3, x - (s || 1) * r * 1.05, y - r * 0.75 - (one ? 2 : 0), x + (s || 1) * r * 1.05, y - r * (one ? 0.9 : 1.35));
  }
}
function mouth(c, y, w, mood) {
  if (mood === 'rire') { c.fillStyle = INK; c.beginPath(); c.arc(0, y - 1, w, 0, Math.PI); c.fill(); oval(c, 0, y + w * 0.55, w * 0.5, w * 0.28, '#ff7f9a'); }
  else if (mood === 'peur') { c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo((i / 3 - 1) * w * 0.8, y + (i % 2 ? 1.8 : -1.8)); c.stroke(); }
  else if (mood === 'ko') oval(c, 0, y + 1, w * 0.4, w * 0.5, INK);
  else { c.fillStyle = INK; c.beginPath(); c.roundRect(-w, y - 2, w * 2, 5.5, 2.5); c.fill(); poly(c, '#ffffff', -w * 0.7, y - 2, -w * 0.2, y - 2, -w * 0.45, y + 3); poly(c, '#ffffff', w * 0.7, y - 2, w * 0.2, y - 2, w * 0.45, y + 3); }
}
// Un monstre posé en (0, 0), environ 42 de haut.
function beast(c, r, mood, t) {
  const k = r.k === 'm' ? r.sp : r.k, col = HUE[k], b = Math.sin(t * 5 + (r.deco || 0)) * 1.3;
  if (k === 0) {                           // gelée
    const p = (q, x, y) => { c.fillStyle = q; c.beginPath(); c.moveTo(-23 + x, y); c.bezierCurveTo(-26, -20, -17 + x, -39 - b + y, x, -39 - b + y); c.bezierCurveTo(17 + x, -39 - b + y, 26, -20, 23 + x, y); c.closePath(); c.fill(); };
    p(dark(col, 0.28), 0, 0); c.save(); c.clip(); oval(c, -3, -20, 22, 21, col); oval(c, -10, -31, 6, 3.5, light(col, 0.6), -0.5); c.restore(); eyes(c, -21, 8, 5.6, mood, t); mouth(c, -9, 7, mood);
  } else if (k === 1) {                    // cornu
    for (const s of [-1, 1]) { oval(c, s * 9, -3, 7, 4, dark(col, 0.4)); c.fillStyle = '#ffeccb'; c.beginPath(); c.moveTo(s * 9, -34); c.quadraticCurveTo(s * 24, -34, s * 21, -48 - b); c.quadraticCurveTo(s * 15, -40, s * 6, -39); c.fill(); }
    disc(c, 0, -21, 19, dark(col, 0.28)); c.save(); c.clip(); disc(c, -3, -24, 18.5, col); oval(c, 0, -6, 11, 8, light(col, 0.4)); c.restore(); eyes(c, -25, 7.5, 5.4, mood, t); mouth(c, -13, 7, mood);
  } else if (k === 2) {                    // cyclope
    for (const s of [-1, 1]) { oval(c, s * 7, -2.5, 6, 3.5, dark(col, 0.4)); line(c, dark(col, 0.2), 6, s * 14, -18, s * 21, -10 - b * 2); }
    rect(c, -16, -44, 32, 42, 15, dark(col, 0.28)); c.save(); c.clip(); rect(c, -17, -46, 28, 42, 14, col); c.restore(); line(c, dark(col, 0.2), 3, 0, -43, 2 + b, -50); disc(c, 2 + b, -51, 3.4, GOLD); eyes(c, -29, 0, 9.5, mood, t, true); mouth(c, -11, 7, mood);
  } else if (k === 3) {                    // chauve-souris
    const f = Math.sin(t * 13 + r.deco) * 9; c.translate(0, -9 + b * 2);
    for (const s of [-1, 1]) { c.fillStyle = dark(col, 0.3); c.beginPath(); c.moveTo(s * 10, -24); c.quadraticCurveTo(s * 22, -40 + f, s * 32, -26 + f); c.quadraticCurveTo(s * 27, -22 + f * 0.6, s * 25, -14 + f * 0.6); c.quadraticCurveTo(s * 20, -18, s * 17, -9); c.lineTo(s * 8, -10); c.fill(); poly(c, dark(col, 0.12), s * 4, -32, s * 14, -43, s * 14, -26); }
    disc(c, 0, -19, 15.5, dark(col, 0.25)); c.save(); c.clip(); disc(c, -3, -22, 15.5, light(col, 0.1)); c.restore(); eyes(c, -21, 6.5, 5.2, mood, t); mouth(c, -11, 5.5, mood);
  } else if (k === 4) {                    // boîte de conserve
    line(c, INK, 2.6, 4, -38, 9, -48 - b); disc(c, 9, -49 - b, 3.6, RED); for (const s of [-1, 1]) rect(c, s * 10 - 5, -7, 10, 7, 2, dark(col, 0.5));
    rect(c, -20, -38, 40, 34, 5, dark(col, 0.3)); rect(c, -20, -38, 40, 29, 5, col); rect(c, -17, -36, 34, 4, 2, light(col, 0.5)); for (const s of [-1, 1]) disc(c, s * 20, -21, 4.5, dark(col, 0.45)); eyes(c, -24, 8, 5.4, mood, t); mouth(c, -13, 8, mood);
  } else if (k === 5) {                    // champignon
    rect(c, -13, -24, 26, 23, 9, '#e3bd94'); rect(c, -13, -24, 21, 21, 8, '#fff0d6'); eyes(c, -14, 5.5, 4.4, mood, t); mouth(c, -5, 5, mood);
    const cap = (q, dy) => { c.fillStyle = q; c.beginPath(); c.moveTo(-26, -20 + dy); c.bezierCurveTo(-25, -50 - b, 25, -50 - b, 26, -20 + dy); c.quadraticCurveTo(0, -13 + dy, -26, -20 + dy); c.fill(); }; cap(dark(col, 0.28), 1); cap(col, -3); oval(c, -11, -31, 5, 4, '#ffffff'); oval(c, 7, -36, 4, 3, '#ffffff'); oval(c, 15, -26, 4, 3, '#ffffff');
  } else if (k === 'g') {                  // levure : une pâte qui lève
    const p = 1 + Math.sin(t * 4) * 0.03; c.scale(p, 2 - p); for (const [x, y, q, e] of [[-13, -12, 13, 0.24], [13, -12, 13, 0.24], [0, -20, 19, 0.24], [-14, -14, 12, 0], [11, -15, 12, 0], [-2, -23, 18, 0]]) disc(c, x, y, q, e ? '#c98a52' : '#ffd9a3');
    oval(c, -9, -34, 5, 3, '#fff6e2', -0.5); oval(c, -14, -13, 4, 2.6, '#ff9d8a'); oval(c, 13, -13, 4, 2.6, '#ff9d8a'); eyes(c, -22, 7, 5.2, mood, t); mouth(c, -11, 6, mood);
  } else if (k === 'v') {                  // pingouin voleur, bandeau et sac
    oval(c, 17, -10, 12, 11, '#a3622a'); oval(c, 15, -12, 10, 9, '#d18b3f'); line(c, '#7a4316', 3, 11, -22, 20, -21); disc(c, 20, -25, 4, GOLD);
    for (const s of [-5, 5]) line(c, '#ff9a1f', 3, s - 3, -7, s - 3, -1, s - 8, 0); oval(c, -4, -19, 16, 17, '#2a2352'); oval(c, -7, -14, 10, 11, '#ffffff'); disc(c, -5, -33, 12, '#3a3170'); rect(c, -18, -39, 26, 9, 4, RED); poly(c, RED, 5, -37, 15, -42 + b, 13, -32 + b);
    c.save(); c.translate(-5, 0); eyes(c, -34, 5, 4, mood, t); c.restore(); poly(c, '#ff9a1f', -13, -31, -27, -26 + b, -12, -24); poly(c, '#5a4fb0', 4, -22, 16, -12 + b * 2, 1, -10);
  }
}
const metal = (c, f) => { f(dark(STEEL, 0.38), 0); f(STEEL, -1.5); };
// Pépin, pieds en (0, 0). arm : pièces d'armure restantes (couvercle, marmite, casserole). pan : angle de la poêle.
function hero(c, { arm = 3, mood = 'ok', flap = 0, pan = 0.5, t = 0 }) {
  c.save(); c.translate(0, -24.5); pepin(c, { mood, flap, t }); const hy = 6 - flap * 13;
  if (arm > 1) { for (const s of [-1, 1]) { c.strokeStyle = dark(STEEL, 0.38); c.lineWidth = 3; c.beginPath(); c.arc(s * 12.5, 6, 4, 0, TAU); c.stroke(); } metal(c, (q, o) => rect(c, -12.5, 0, 25, 16 + o, 6, q)); rect(c, -13.5, -1, 27, 4.5, 2.2, light(STEEL, 0.55)); rect(c, -9, 5.5, 3.5, 6, 1.7, light(STEEL, 0.55)); }
  if (arm > 0) { line(c, '#4a2f6b', 5.5, -15, -15, -33, -19); line(c, dark(STEEL, 0.2), 4, -14, -15, -19, -16); metal(c, (q, o) => { c.fillStyle = q; c.beginPath(); c.moveTo(-15, -13 + o); c.lineTo(-13.5, -28); c.quadraticCurveTo(-13, -31, -9, -31); c.lineTo(9, -31); c.quadraticCurveTo(13, -31, 13.5, -28); c.lineTo(15, -13 + o); c.fill(); }); rect(c, -17, -17, 34, 4.8, 2.4, light(STEEL, 0.55)); rect(c, -9, -28, 4, 8, 2, light(STEEL, 0.55)); }
  if (arm > 2) { disc(c, -20, hy + 2, 11, dark(RED, 0.4)); disc(c, -20.5, hy + 0.5, 11, RED); disc(c, -20.5, hy + 0.5, 7.5, light(RED, 0.22)); disc(c, -20.5, hy + 0.5, 3.2, INK); }
  c.translate(18, hy); c.rotate(pan); line(c, '#4a2f6b', 4.5, 0, 2, 0, -12); disc(c, 0, -21, 10.5, INK); disc(c, -0.6, -21.8, 8.6, '#4d3b7d'); c.restore();
}
function pot(c, k, x, y, s, on) {          // pastille d'armure : couvercle, marmite, casserole
  c.save(); c.translate(x, y); c.scale(s, s); const a = on ? STEEL : 'rgba(60,20,40,.28)', q = on ? light(STEEL, 0.55) : a, e = on ? dark(STEEL, 0.38) : a, m = on ? '#4a2f6b' : a;
  if (k === 2) { disc(c, 0, 1.5, 11, on ? dark(RED, 0.4) : a); if (on) { disc(c, 0, 0, 11, RED); disc(c, 0, 0, 7.5, light(RED, 0.22)); disc(c, 0, 0, 3.2, INK); } }
  else if (k) { if (on) { rect(c, -15, -4, 30, 5, 2.5, e); rect(c, -10, -7, 20, 17, 5, e); } rect(c, -10, -7, 20, 15, 5, a); if (on) rect(c, -11.5, -9, 23, 4.5, 2.2, q); }
  else { rect(c, -23, 3, 15, 4.5, 2, m); if (on) rect(c, -10, -8, 20, 17, 5, e); rect(c, -10, -9, 20, 16, 5, a); if (on) rect(c, -12, 4.5, 24, 4.5, 2.2, q); }
  c.restore();
}
const star = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.48 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
const WALL = ['#ffd9a0', '#bfe3ff', '#ffc6cf', '#c6efc6', '#dccfff', '#ffec9c'], STONE = ['#7a3ff2', '#ef5a4c', '#148f8c', '#2f6fe0', '#d9488f', '#35924a', '#d06a14', '#5b3fc0', '#b8324a', '#3a48b0'];
const SKY = ['#f3e3c3', '#f7dcae', '#ffd096', '#ffb984', '#ff9f82', '#ee8296', '#c66fae', '#8f5fc0', '#5e4cae', '#3a3488'];

export function create(env) {
  const { fx, snd, view } = env, BY = 628;
  const g = { lv: -1, L: null, n: 0, nv: 0, t: 0, d: [], arm: 3, ph: 'jeu', pt: 0, left: TIME, score: 0, act: null, next: null, clock: 0, cam: 0, ko: [], bits: [], gains: [], perfect: 0, wins: 0, msg: null, keys: false, step: 0, big: 1, hat: 0, laugh: 0, bossNo: 0, res: [], bad: null, why: '', rise: view.y1 < 740 ? 70 : 0, play, study, open: open1, worth, seen: 0 };
  const h = { x: 45, y: BY - 6, s: 1, r: 0, sq: 0, pan: 0.5, flap: 0, mood: 'ok', bump: 0, sx: 1 }, stars = Array.from({ length: 40 }, () => [Math.random(), Math.random(), 1 + Math.random() * 1.6, Math.random() * TAU]);
  let next = forge(env.seed, 0), ready = null, old = null; g.h = h;
  const gain = (s, x, y, size = 25, col = '#ffffff') => g.gains.push({ s, x, y, size, col, t: 0 });   // ce que Pépin absorbe file dans son nombre
  const say = (s, sub = '', life = 1.3, col = '#ffffff', y = 0) => { g.msg = { s, sub, life, col, y, t: 0 }; };
  const FH = L => HIGH[L.f.length], size = L => clamp(FH(L) / 88, 1, 1.42);
  const room = (L, i, j) => { const f = L.f[i], w = XW / f.r.length; return { x: X0 + j * w, w, y: f.y }; };   // y : bas de l'étage
  const roof = L => L.f.reduce((a, f) => Math.min(a, f.y - (f.gone || L.crush ? 12 : FH(L))), BY);
  const spot = (L, i, j, beast) => { const q = room(L, i, j); return [q.x + q.w * (beast ? 0.64 : 0.27), q.y - 9]; };
  g.at = i => { const q = room(g.L, i, g.d[i]); return [q.x + q.w / 2, q.y - FH(g.L) / 2]; }; g.bossAt = () => [200, roof(g.L) - 40];
  const goal = (L, i) => BY - L.f.slice(0, i).reduce((a, f) => a + (f.gone ? 12 : FH(L)), 0);

  function open(i) {
    if (i) { old = { L: g.L, k: g.lv, d: g.d, crush: g.crush, boss: g.boss }; g.from = { x: h.x - PITCH, y: h.y, s: h.s, n: g.nv }; }
    const L = g.L = ready || finish(next); ready = null; next = i + 1 < PLAN.length ? forge(env.seed, i + 1) : null;
    g.lv = i; g.d = L.f.map(() => 0); g.n = L.n; g.t = 0; g.act = g.next = null; g.ph = i ? 'in' : 'jeu'; g.pt = 0; g.crush = 0; g.boss = null; g.reach = L.top; g.hush = 0; g.on = -1; g.bad = g.grid = null;
    if (!i) { g.nv = g.n; h.s = size(L) * 0.92; } else { h.x = g.from.x; }
    L.f.forEach((f, k) => { f.y = goal(L, k); f.v = 0; f.r.forEach(r => { r.pop = 0; r.no = 0; r.lit = i || !k0(r, f) ? 0 : 1; }); });
  }
  const k0 = (r, f) => r === f.r[0];
  const base = () => size(g.L) * lerp(0.92, 1.2, clamp(g.n / g.L.top, 0, 1));
  const cash = (n, x, y) => { g.score += n; env.score(g.score); if (x) fx.text(x, y, '+' + nf(n), GOLD, 30, 1.1); };

  /* ---------- Coups ---------- */
  function tap(i, j) {
    if (g.ph !== 'jeu' || g.reach <= g.L.boss) return;
    if (g.act) { if (g.act.t > 0.03 && !g.act.back) g.next = [i, j]; return; }      // un coup d'avance est gardé en mémoire
    const L = g.L, x0 = h.x, y0 = h.y;
    if (i < 0) { const win = g.n > L.boss, y1 = roof(L) - 12; g.act = { boss: true, win, t: 0, x0, y0, x1: win ? 176 : 150, y1, lift: 34, st: g.step % 4 }; snd.tone(300, 0.16, { type: 'triangle', v: 0.09, to: 760 }); return; }
    const f = L.f[i]; if (f.gone || j < g.d[i] || j >= f.r.length) return;
    const r = f.r[j];
    if (j > g.d[i] || !open1(L, g.d, i, g.t)) { r.no = 1; snd.tone(190, 0.07, { type: 'square', v: 0.05, to: 150 }); env.vib(10); return; }   // porte close : rien à perdre
    const [x1, y1] = spot(L, i, j), m = hit(r, g.n, g.t);
    g.act = { i, j, r, win: m > 0, t: 0, x0, y0, x1, y1, lift: 26 + Math.abs(x1 - x0) * 0.1, st: g.step % 4 };
    snd.tone(360, 0.14, { type: 'triangle', v: 0.07, to: 640 });
  }
  const clang = (v = 1) => { for (const [f, k] of [[523, 0.09], [1318, 0.05], [2093, 0.03]]) snd.tone(f * (0.96 + Math.random() * 0.08), 0.3, { type: 'triangle', v: k * v }); snd.noise(0.05, { v: 0.1 * v, f: 2600 }); };
  function impact(a) {
    if (a.boss) return a.win ? triumph() : bonk(a);
    if (!a.win) return bonk(a);
    const L = g.L, r = a.r, [bx, by] = spot(L, a.i, a.j, true), s = size(L), v = worth(r, g.t), n0 = g.n, th = L.thief, thief = th && r.k !== 'v' && g.d[th[0]] <= th[1];
    g.n = play(L, g.d, a.i, g.n, g.t); g.d[a.i]++; g.t++; g.step++; h.bump = 1; h.sq = 1; const up = by - 34 * s;
    if (r.k === 'p') { gain('×2', bx, up, 36, '#ff9df0'); fx.burst(bx, up + 14, ['#ff4fc3', '#ffc2f0', '#ffffff'], 18, { sp: 190, r: 6, g: -60 }); fx.ring(bx, up + 10, '#ff4fc3', 8, 60, 0.4, 9); [0, 3, 6, 9].forEach((k, i) => snd.note(k + 3, { at: i * 0.045, d: 0.2 })); snd.tone(180, 0.3, { v: 0.12, to: 620 }); fx.freeze(0.04); }
    else if (r.k === 't') { fx.text(bx + 8, up, 'Aïe !', '#ff9d8a', 22, 0.6); fx.shake(6); clang(0.8); snd.tone(420, 0.35, { type: 'square', v: 0.05, to: 130 }); fx.burst(bx, by - 8, ['#ffffff', RED], 10, { sp: 150, r: 4 }); h.ouch = 0.5; }
    else if (r.k === 'k') { const [i, j] = L.lock, q = room(L, i, j); L.unlock = g.clock; fx.burst(bx, up + 10, [GOLD, '#ffffff'], 12, { sp: 150, r: 4 }); [7, 9, 12].forEach((k, i) => snd.note(k, { at: i * 0.06 })); snd.noise(0.12, { v: 0.12, f: 1500, at: 0.22 }); fx.burst(q.x + q.w / 2, q.y - 40, [GOLD, STEEL], 12, { sp: 170, r: 5 }); }
    else if (r.k === 'c') { gain('+' + nf(v), bx, up, 28, GOLD); fx.burst(bx, by - 18, [GOLD, '#fff3b0', '#ffb01f'], 20, { sp: 230, r: 5, up: 120 }); [5, 7, 9, 10].forEach((k, i) => snd.note(k + 2, { at: i * 0.04, d: 0.14 })); }
    else {
      gain('+' + nf(v), bx, up - 8, 25 + Math.min(9, v / 12)); fx.freeze(0.045); fx.shake(3 + Math.min(7, 9 * v / n0)); clang(0.7); snd.thud(0.2); snd.note(Math.min(g.step, 18), { d: 0.22 }); env.vib(14);
      const col = r.k === 'g' ? '#ffd9a3' : r.k === 'v' ? '#3a3170' : HUE[r.sp]; fx.burst(bx, by - 20 * s, [col, light(col, 0.5), '#ffffff'], 12, { sp: 210, r: 5 }); fx.ring(bx, by - 20 * s, '#ffffff', 6, 44 * s, 0.25, 8);
      if (r.k === 'v') fx.burst(bx, by - 20, [GOLD, '#fff3b0'], 22, { sp: 240, r: 5, up: 140 });
      // Cinq sorties : contre la vitre, dans le décor, en crêpe, dégonflé, en toupie.
      const md = r.k === 'g' ? 3 : r.k === 'v' ? 1 : [2, 0, 1, 4, 0, 2][(r.sp + (g.step % 3 ? 0 : 1)) % 6], w = md === 1 ? 420 : md === 0 ? 120 : md === 3 ? 0 : md === 4 ? 300 : 0;
      g.ko.push({ r, md, x: bx, y: by, y0: by, s: s * grow(r, L), t: 0, vx: w, vy: md === 1 ? -520 : md === 0 ? -330 : md === 4 ? -60 : 0, a: 0 }); r.stain = md === 2 || md === 3; if (md === 3) snd.tone(700, 0.45, { type: 'sawtooth', v: 0.05, to: 120 });
    }
    if (thief) { const q = spot(L, th[0], th[1], true), e = L.f[th[0]].r[th[1]]; e.pop = 1; g.bits.push({ x0: a.x1, y0: a.y1 - 50, x1: q[0], y1: q[1] - 24, t: -0.05 }); fx.text(a.x1 - 4, a.y1 - 84 * s, '−' + e.g, '#ff9d8a', 19, 0.8); snd.tone(1500, 0.07, { type: 'square', v: 0.03, to: 2100, at: 0.1 }); }
    L.f.forEach((f, i) => { f.r.forEach((q, j) => { if (q.k === 'g' && j >= g.d[i] && !f.gone) q.pop = 1; }); if (f.crack && !f.gone && g.t >= f.crack) fall(f, i); });
    const was = g.reach; g.reach = study(L, g.d, g.n); if (was > L.boss && g.reach <= L.boss) blame(a, n0);
  }
  // Ce coup a rendu Octave imbattable : on montre la potion ou le piège mal joué, sinon la salle qu'il fallait vider avant.
  function blame(a, n0) {
    const L = g.L, d = g.d.map((k, i) => k - (i === a.i)); let i = a.i, top = 0; g.laugh = 1;
    if (a.r.k !== 'p' && a.r.k !== 't') d.forEach((_, k) => { const m = k === a.i ? 0 : play(L, d, k, n0, g.t - 1), v = m && study(L, d.map((q, j) => q + (j === k)), m); if (v > top) { top = v; i = k; } });
    const k = L.f[i].r[d[i]].k; g.bad = [i, d[i]];
    g.why = i === a.i ? k === 'p' ? 'Potion : trop tôt !' : 'Piège : trop cher !' : k === 't' ? 'Piège : trop tard !' : i === L.x ? 'Fissures : trop tard !' : k === 'g' ? 'Levure : trop tard !' : k === 'v' ? 'Pingouin : trop tard !' : k === 'k' ? 'Clé : trop tard !' : 'Il fallait passer ici !';
  }
  const grow = (r, L) => clamp(0.8 + 0.5 * Math.sqrt(worth(r, g.t) / L.top), 0.8, 1.22);
  function fall(f, i) {                    // l'étage fissuré cède, tout le haut descend d'un cran
    const L = g.L; g.grid = { t: g.clock + 0.3, y: L.f.map(f => f.y), top: roof(L) }; f.gone = g.clock || 0.001; if (g.act && g.act.i === i) g.act.sink = true; snd.thud(0.5); snd.noise(0.6, { v: 0.2, f: 500, to: 90 }); fx.shake(13); env.vib([40, 20, 60]);
    for (let k = 0; k < 7; k++) fx.burst(60 + k * 48, f.y - 20, ['#ffffff', '#e9d3b0', STONE[g.lv]], 7, { sp: 190, r: 9, g: 60, life: 0.8 });
    f.r.forEach((r, j) => { if (j >= g.d[i] && !still(r) && r.k !== 'c') { const [x, y] = spot(L, i, j, true); g.ko.push({ r, md: 0, x, y, y0: y, s: size(L), t: 0, vx: (j - 1) * 120, vy: -300, a: 0 }); } });
    if (h.y <= f.y + 2 && h.y > f.y - FH(L)) h.fall = true;
  }
  function bonk(a) {                       // trop fort : Pépin rebondit et perd une pièce d'armure
    const L = g.L, m = a.boss ? L.boss : worth(a.r, g.t), lost = --g.arm; a.back = true; a.lack = m - g.n + 1; if (a.boss) g.laugh = 1; else a.r.no = a.r.ha = 1;
    clang(1.2); snd.bad(); snd.thud(0.35); fx.shake(9); fx.freeze(0.06); env.vib([30, 20, 40]); fx.burst(a.x1 + 14, a.y1 - 24, ['#ffffff', GOLD], 12, { sp: 220, r: 5 });
    g.ko.push({ piece: lost, x: a.x1, y: a.y1 - 30, y0: 0, s: 1.3, t: 0, md: 0, vx: -130, vy: -360, a: 0 }); [0, 1, 2].forEach(k => snd.tone(1200 - k * 180, 0.12, { type: 'triangle', v: 0.05, at: 0.3 + k * 0.11 }));
    g.note = { s: `Trop fort ! Il te manquait ${nf(a.lack)}`, t: 0 }; g.next = null;
  }
  function triumph() {                     // Octave s'envole, Pépin gonfle de tout ce qu'il a gagné
    const L = g.L, y = roof(L), perfect = g.lv > 0 && g.n >= L.top; g.n += L.boss;   // la tour 1, facile exprès, ne compte pas comme un ordre parfait
    g.res.push(perfect ? 2 : 1); g.q = g.n / L.best; g.ph = 'gagne'; g.pt = 0; g.act = g.next = null; g.wins++; g.step++; h.bump = 1; g.super = perfect;
    g.boss = { x: 200, y: y - 48, vx: 260, vy: -760, a: 0, s: 1, t: 0 }; fx.freeze(0.08); fx.shake(12); clang(1.4); snd.thud(0.4); snd.tone(500, 0.8, { type: 'triangle', v: 0.09, to: 2400, at: 0.05 }); env.vib([20, 30, 50]);
    fx.burst(200, y - 50, [GOLD, '#ffffff', '#ff5d73'], 26, { sp: 340, r: 7 }); fx.ring(200, y - 50, '#ffffff', 20, 130, 0.4, 16); 
    // L'ordre multiplie la tour : ×3 s'il est parfait, sinon de ×1 à ×1,6. Il rend aussi du temps : bâcler ne paie pas.
    const m = perfect ? 3 : 1 + Math.round(clamp((g.q - 0.7) * 2, 0, 0.6) * 10) / 10; cash(Math.round(g.n * m)); if (!perfect) snd.good();
    if (perfect) { g.perfect++; env.feat?.(); g.left += EXTRA; fx.text(view.x1 - 52, view.y0 + 112, `+${EXTRA} s`, GOLD, 26, 1.3); if (g.arm < 3) g.arm++; snd.win(); }
    say(perfect ? 'Ordre parfait ×3' : (g.lv && g.q > 0.85 ? 'Presque parfait' : g.q > 0.65 ? 'Bien joué' : 'Ouf') + (m > 1 ? ' ×' + String(m).replace('.', ',') : ''), perfect ? '+' + nf(g.n * 3) : g.lv ? `${nf(g.n)} sur ${nf(L.best)}` : '+' + nf(Math.round(g.n * m)), perfect ? 1.35 : 1.15, perfect ? GOLD : '#ffffff', 566);
  }
  // Où écrire sans rien cacher : l'étage le plus haut où il n'y a ni Pépin ni la salle fautive.
  const quiet = () => { const L = g.L, i = L.f.findLastIndex((f, i) => !f.gone && !L.crush && i !== g.bad?.[0] && (h.y > f.y + 2 || h.y < f.y - FH(L))); return i < 0 ? 0 : L.f[i].y - FH(L) / 2; };
  function lost() {                        // plus aucun ordre ne bat Octave : il balaie Pépin d'un tentacule
    g.ph = 'coince'; g.pt = 0; g.next = null; g.res.push(0); say('Coincé !', g.why, 1.6, '#ffffff', quiet() || 440); g.msg.band = true; snd.tone(300, 0.5, { type: 'sawtooth', v: 0.06, to: 120 });
  }
  function over(s, sub, paid = true) {     // le bandeau reste au-dessus de la fiche de résultat, qui couvre le bas des petits écrans
    const y = quiet(); g.ph = 'fin'; g.pt = 0; g.act = g.next = null; say(s, sub, 9, '#ffffff', y && y < 330 ? Math.min(y, view.y1 < 740 ? 240 : 330) : view.y0 + 122); g.msg.band = true;
    if (paid) cash(g.n, clamp(h.x, 60, 340), h.y - 62 * h.s - 44); env.end(1.6); if (g.wins > 3) snd.win(); else snd.tone(520, 0.5, { type: 'triangle', v: 0.14, to: 260 });
  }
  const tally = () => g.perfect ? `${g.perfect} ordre${g.perfect > 1 ? 's' : ''} parfait${g.perfect > 1 ? 's' : ''}` : `${g.wins} tour${g.wins > 1 ? 's' : ''} gagnée${g.wins > 1 ? 's' : ''}`;

  /* ---------- Simulation ---------- */
  function update(dt) {
    g.clock += dt; g.pt += dt; g.rise = Math.max(0, g.rise - dt * 420); const L = g.L;
    if (next && !ready) { const v = next.next(); if (v.done) ready = v.value; }
    if (g.ph !== 'fin') {
      const a = Math.ceil(g.left); g.left = Math.max(0, g.left - dt); const b = Math.ceil(g.left); if (b !== a && b <= 5 && b > 0) snd.tone(880, 0.08, { type: 'square', v: 0.05 });
      if (!g.left && g.ph === 'jeu') over('Temps !', `Ordre parfait : ${nf(L.best)}`);   // en vol, il se pose d'abord
    }
    env.side(Math.ceil(g.left) + ' s', g.left <= 10);
    for (const k of ['bump', 'sq', 'ouch', 'laugh', 'bossNo']) h[k] !== undefined ? h[k] = Math.max(0, h[k] - dt * 5) : g[k] = Math.max(0, (g[k] || 0) - dt * 1.2);
    g.nv += (g.n - g.nv) * Math.min(1, dt * 16); if (Math.abs(g.n - g.nv) < 0.5) g.nv = g.n;
    L.f.forEach((f, i) => { const y = goal(L, i) + (g.crush ? (BY - goal(L, i)) * 0.86 : 0); if (f.y < y) { f.v += 2600 * dt; f.y += f.v * dt; if (f.y >= y) { f.y = y; if (f.v > 200) { snd.thud(0.3); fx.shake(6); } f.v = f.v > 160 ? -f.v * 0.22 : 0; } } else if (f.v < 0) { f.v += 2600 * dt; f.y += f.v * dt; } else { f.y = y; f.v = 0; }
      f.r.forEach((r, j) => { r.pop = Math.max(0, r.pop - dt * 3.4); r.no = Math.max(0, r.no - dt * 3); r.ha = Math.max(0, (r.ha || 0) - dt); r.lit = clamp(r.lit + (j <= g.d[i] && !(r.lock && !L.unlock) ? 1 : -1) * dt * 6, 0, 1); }); });
    let j = 0; for (const q of g.ko) { q.t += dt; q.x += q.vx * dt; if (q.md === 0 || q.md === 1 || q.md === 4) { q.vy += (q.md === 4 ? 0 : 1050) * dt; q.y += q.vy * dt; } q.a += dt * (q.md === 4 ? 30 : 11); if (q.t < (q.md === 0 ? 1.5 : 0.75)) g.ko[j++] = q; } g.ko.length = j;
    g.gains = g.gains.filter(q => (q.t += dt) < 0.42); g.bits = g.bits.filter(b => (b.t += dt * 3) < 1);
    if (g.note && (g.note.t += dt) > 1.7) g.note = null;
    if (g.msg && (g.msg.t += dt) > g.msg.life) g.msg = null;
    if (g.boss) { const b = g.boss; b.t += dt; b.vy += 500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += 13 * dt; b.s = Math.max(0, 1 - b.t * 1.15); if (!b.done && b.s <= 0) { b.done = true; fx.ring(b.x, b.y, '#ffffff', 2, 26, 0.3, 5); fx.burst(b.x, b.y, ['#ffffff', GOLD], 6, { sp: 90, r: 3, g: 0 }); snd.tone(2600, 0.3, { v: 0.06, to: 3100 }); } }
    if (g.ph === 'jeu') turn(dt);
    else if (g.ph === 'gagne') {
      const big = Math.min(size(L) * lerp(1.5, 3, g.q ** 2), Math.max(1.4, (roof(L) - Math.max(view.y0 + 62, 62)) / 96)); h.s += (big - h.s) * Math.min(1, dt * 9); h.mood = 'joie'; h.flap = 1; h.r = 0; h.x += (200 - h.x) * Math.min(1, dt * 8);
      const top = roof(L) - 12;
      if (g.super) { const u = g.pt / 0.62; if (u < 1) h.y = top - Math.sin(u * Math.PI) * 60; else { if (!g.crush) { g.crush = L.crush = 1; fx.shake(18); snd.thud(0.6); snd.noise(0.8, { v: 0.22, f: 420, to: 80 }); h.sq = 1; for (let k = 0; k < 9; k++) fx.burst(30 + k * 42, BY - 30 - (k % 3) * 60, ['#ffffff', STONE[g.lv], light(STONE[g.lv], 0.5)], 8, { sp: 260, r: 10, g: 100, life: 0.9 }); } h.y = top; } } else h.y = top - Math.abs(Math.sin(g.pt * 9)) * 12 * Math.max(0, 1 - g.pt);
      if (g.pt > (g.super ? 1.12 : 0.85)) leave();
    } else if (g.ph === 'coince') {
      h.mood = 'peur'; h.r = 0; if (g.pt > 1.2 && !g.swat) { g.swat = 1; g.arm--; clang(1.3); snd.thud(0.4); fx.shake(10); fx.burst(h.x, h.y - 25, ['#ffffff', GOLD], 14, { sp: 240 }); g.ko.push({ piece: g.arm, x: h.x, y: h.y - 30, s: 1.3, t: 0, md: 0, vx: -120, vy: -340, a: 0 }); }
      if (g.pt > 1.5) { g.swat = 0; if (g.arm <= 0) over('K.-O. !', g.why); else { cash(g.n); leave(true); } }
    } else if (g.ph === 'in') {
      const u = clamp(g.pt / 0.72, 0, 1), e = u * u * (3 - 2 * u), F = g.from; g.cam = lerp(g.lv - 1, g.lv, ease(u)) * PITCH;
      h.x = lerp(F.x, 45, e) + Math.sin(u * TAU * 1.5) * 34 * (1 - u); h.y = lerp(F.y, BY - 6, e * e) - Math.sin(u * Math.PI) * 90 + Math.sin(u * TAU * 2.5) * 26 * (1 - u); h.s = lerp(F.s, size(L) * 0.92, Math.min(1, u * 1.3)); h.r = Math.sin(u * 19) * 1.1 * (1 - u) + (g.kicked ? u * TAU * 2 : 0); h.mood = g.kicked ? 'peur' : 'joie'; h.flap = 1 - u; g.nv = g.left ? lerp(F.n, L.n, u) : F.n;
      if (Math.floor(g.clock * 50) !== Math.floor((g.clock - dt) * 50) && u < 0.85) fx.burst(h.x, h.y - 8, '#ffffff', 2, { sp: 60, r: 6, g: 0, life: 0.35 });
      if (u >= 1) { g.ph = 'jeu'; g.pt = 0; old = null; g.kicked = false; h.r = 0; h.sq = 1; h.mood = 'ok'; h.flap = 0; g.n = g.nv = g.left ? L.n : F.n; snd.thud(0.15); if (!g.left) over('Temps !', tally(), false); }
    } else { h.flap = g.arm > 0 ? Math.abs(Math.sin(g.pt * 6)) : 0; h.mood = g.arm > 0 ? 'joie' : 'ko'; if (g.arm <= 0) { h.r += (-1.5 - h.r) * Math.min(1, dt * 9); h.x += (96 - h.x) * Math.min(1, dt * 5); } }
  }
  function leave(kick = false) {
    if (!g.left && g.lv < PLAN.length - 1) return over('Temps !', tally(), false);
    if (g.lv === PLAN.length - 1) { const b = Math.round(g.left * 20); g.score += b; env.score(g.score); g.ph = 'fin'; g.pt = 0; say('Toutes les tours !', '+' + nf(b), 9, GOLD); snd.win(); env.end(1.6); return; }
    g.kicked = kick; open(g.lv + 1); for (let i = 0; i < 9; i++) snd.tone(kick ? 260 : 190 - i * 6, 0.07, { type: 'sawtooth', v: 0.05, to: kick ? 900 : 150, at: i * 0.06 }); if (!kick) snd.noise(0.6, { v: 0.08, f: 900, to: 300 });
  }
  function turn(dt) {
    const a = g.act, L = g.L; h.s += (base() - h.s) * Math.min(1, dt * 12); h.mood = h.ouch ? 'peur' : 'ok'; h.flap = 0; h.pan += (0.5 - h.pan) * Math.min(1, dt * 14);
    if (!a) {
      if (h.fall || h.air) { h.fall = false; h.air = true; h.vy = (h.vy || 0) + 2400 * dt; h.y += h.vy * dt; const f = L.f.findLast(q => !q.gone && q.y - 9 >= h.y - 14 && q.y - 9 - h.y < 60) ; const y = f ? f.y - 9 : BY - 6; if (h.y >= y) { h.y = y; h.air = false; h.vy = 0; h.sq = 1; } }
      else { const i = g.on; if (i >= 0 && !L.f[i].gone) h.y = L.f[i].y - 9; }
      h.r += (0 - h.r) * Math.min(1, dt * 16);
      if (g.reach <= L.boss && (g.hush += dt) > 0.4) return lost();
      if (g.next) { const q = g.next; g.next = null; tap(...q); }
      return;
    }
    a.t += dt; const u = clamp(a.t / HOP, 0, 1);
    if (!a.done) {
      h.x = lerp(a.x0, a.x1, u); h.y = lerp(a.y0, a.y1, u * u * (3 - 2 * u)) - Math.sin(u * Math.PI) * a.lift; h.flap = 1; g.on = -1;
      if (a.st === 1) h.r = u * TAU; else if (a.st === 2) h.r = u * 0.9; else if (a.st === 3) { h.sx = Math.cos(u * TAU); h.r = 0; } else h.r = -0.25 * u; h.pan = a.st === 0 ? lerp(-1.4, 0.2, u) : 0.2;
      if (u >= 1) { a.done = true; h.sx = 1; h.air = h.fall = false; impact(a); if (g.act !== a) return; h.pan = 1.9; if (a.back) { a.x0 = h.x; a.y0 = h.y; a.x1 = 45; a.y1 = BY - 6; } else { g.on = a.i; } }
      return;
    }
    if (a.back) {
      const v = clamp((a.t - HOP) / 0.42, 0, 1); h.x = lerp(a.x0, a.x1, v); h.y = lerp(a.y0, a.y1, v * v) - Math.sin(v * Math.PI) * 60; h.r = -v * TAU * 2; h.mood = 'ko';
      if (v >= 1) { h.sq = 1; h.r = 0; g.act = null; snd.thud(0.25); if (g.arm <= 0) { if (!a.boss) g.bad = [a.i, a.j]; over('K.-O. !', `Il te manquait ${nf(a.lack)}`); } }
      return;
    }
    if (a.st === 2 || a.st === 1) h.r = 0;
    const f = L.f[a.i]; if (!f.gone) { h.y = f.y - 9; const q = room(L, a.i, a.j); h.x += (q.x + q.w * 0.35 - h.x) * Math.min(1, dt * 10); } if (a.t > 0.36 || (g.next && a.t > 0.3)) { g.act = null; if (f.gone) { h.air = true; g.on = -1; } }
  }

  /* ---------- Rendu ---------- */
  function backdrop(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0, k = clamp(g.cam / PITCH, 0, 9), a = Math.floor(k), B = mix(SKY[a], SKY[Math.min(9, a + 1)], Math.round((k - a) * 20) / 20), wrap = (x, m) => ((x % m) + m) % m;
    c.fillStyle = B; c.fillRect(x0, y0, w, y1 - y0);
    if (k > 5) for (const [p, q, r, z] of stars) disc(c, x0 + p * w, y0 + q * 420, r * clamp(k - 5, 0, 1) * (0.8 + 0.3 * Math.sin(t * 2 + z)), light(B, 0.75));
    const sy = 190 + k * 34, sun = mix('#fff6dc', '#ffb347', clamp(k / 6, 0, 1)); disc(c, 306, sy, 92, light(B, 0.22)); disc(c, 306, sy, 62, sun); if (k > 0) disc(c, 288, sy - 16, 8, dark(sun, 0.06));
    for (const [p, q, l, v] of [[0.1, 0.15, 96, 5], [0.62, 0.26, 74, 8], [0.36, 0.42, 116, 4]]) { const x = x0 + wrap(p * w + t * v - g.cam * 0.08, w + 240) - 120, y = y0 + q * (BY - y0); rect(c, x - l / 2, y, l, 17, 8.5, light(B, 0.45)); rect(c, x - l * 0.2, y - 12, l * 0.46, 26, 13, light(B, 0.45)); }
    const ax = x0 + wrap(w * 0.2 + t * 9 - g.cam * 0.2, w + 260) - 130, ay = lerp(y0, BY, 0.2) + Math.sin(t * 0.7) * 7, fade = k > 3 ? 0.75 : 0.5, R = mix('#e8604f', B, fade), W0 = mix('#fff1d6', B, fade);   // un dirigeable passe
    poly(c, dark(R, 0.25), ax - 50, ay, ax - 78, ay - 20, ax - 72, ay, ax - 78, ay + 20); oval(c, ax, ay, 62, 27, dark(R, 0.22)); c.save(); c.clip(); oval(c, ax - 3, ay - 5, 62, 26, R); for (const q of [-30, 6]) { c.fillStyle = W0; c.fillRect(ax + q, ay - 30, 15, 60); } c.restore(); line(c, dark(R, 0.3), 2, ax - 14, ay + 25, ax - 10, ay + 36, ax + 16, ay + 36, ax + 20, ay + 25); rect(c, ax - 16, ay + 33, 38, 12, 5, dark(R, 0.35)); for (const q of [-8, 2, 12]) disc(c, ax + q, ay + 38, 2.6, W0); oval(c, ax - 22, ay + 39, 2.5, 9 * Math.abs(Math.sin(t * 12)) + 1, W0);
    // Deux rangs de tours au loin : celles d'hier et de demain.
    for (const [pl, st, col, hh, ww] of [[0.12, 74, mix(B, '#7a3ff2', 0.17), 150, 40], [0.3, 118, mix(B, '#5a2fa8', 0.32), 92, 56]]) {
      for (let n = Math.floor((x0 + g.cam * pl) / st) - 1; n * st - g.cam * pl < x1 + st; n++) { const x = n * st - g.cam * pl, e = Math.abs(Math.sin(n * 12.9898) * 43758.5) % 1, H = hh + e * hh * 0.9, W2 = ww * (0.7 + e * 0.5), y = BY - 24 - H; c.fillStyle = col; c.fillRect(x, y, W2, H + 40); if (e < 0.4) poly(c, col, x - 5, y + 1, x + W2 / 2, y - W2 * 0.8, x + W2 + 5, y + 1); else for (let q = 0; q < 3; q++) c.fillRect(x + q * W2 * 0.4, y - 8, W2 * 0.2, 9);
        for (let q = 0; q < 4; q++) rect(c, x + W2 * (q % 2 ? 0.6 : 0.2), y + 18 + q * 25, 7, 11, 3, k > 4 && (n + q) % 3 ? GOLD : light(col, 0.3)); }
    }
    const land = mix('#e0a84f', '#6b3f9a', clamp(k / 11, 0, 1)); c.fillStyle = dark(land, 0.14); c.beginPath(); c.moveTo(x0, y1); for (let i = 0; i <= 12; i++) { const x = x0 + i * w / 12; c.lineTo(x, BY - 20 + Math.sin((x + g.cam * 0.55) * 0.017) * 13); } c.lineTo(x1, y1); c.fill();
    c.fillStyle = land; c.fillRect(x0, BY - 3, w, y1 - BY + 3); c.fillStyle = light(land, 0.3); c.fillRect(x0, BY - 3, w, 5); c.fillStyle = dark(land, 0.1); c.fillRect(x0, BY + 66, w, y1);
    // Sous terre, pour les écrans hauts : une couche, des trouvailles, un ver curieux
    if (y1 > BY + 100) { const S1 = dark(land, 0.24); c.fillStyle = S1; c.beginPath(); c.moveTo(x0, y1); for (let i = 0; i <= 16; i++) { const x = x0 + i * w / 16; c.lineTo(x, BY + 104 + Math.sin((x + g.cam) * 0.031) * 7); } c.lineTo(x1, y1); c.fill();
      for (let n = Math.floor((x0 + g.cam) / 140) - 1; n * 140 - g.cam < x1 + 60; n++) { const X = n * 140 - g.cam + 30, Y = BY + 130, e = ((n % 4) + 4) % 4, a = mix(land, '#fff1d6', 0.55), b = dark(land, 0.4);
        if (e === 0) { line(c, a, 5, X - 15, Y, X + 15, Y + 5); for (const [p, q] of [[-17, -3], [-16, 4], [16, 2], [15, 9]]) disc(c, X + p, Y + q, 4.4, a); }
        else if (e === 1) { const k = Math.sin(t * 1.6 + n) * 5; line(c, '#ff8fa0', 10, X - 18, Y + 16, X - 9, Y + 2, X, Y + 9, X + 9, Y - 3 + k); disc(c, X + 9, Y - 5 + k, 6.5, '#ff8fa0'); disc(c, X + 6.5, Y - 7 + k, 1.7, INK); disc(c, X + 12, Y - 7 + k, 1.7, INK); }
        else if (e === 2) { disc(c, X, Y, 14, b); disc(c, X, Y, 9, S1); for (let q = 0; q < 6; q++) { const u = q * TAU / 6; disc(c, X + Math.cos(u) * 14, Y + Math.sin(u) * 14, 4, b); } }
        else { oval(c, X - 14, Y + 4, 13, 9, b); oval(c, X + 10, Y - 2, 8, 6, b); oval(c, X + 27, Y + 9, 5, 4, b); } } }
    for (let n = Math.floor((x0 + g.cam) / 66) - 1; n * 66 - g.cam < x1 + 40; n++) { const x = n * 66 - g.cam, e = Math.abs(Math.sin(n * 7.13)) * 40; oval(c, x, BY + 24 + e * 1.3, 9 + e * 0.2, 4, dark(land, 0.16)); line(c, dark(land, 0.3), 3, x + 28, BY + 78, x + 25, BY + 69); line(c, dark(land, 0.3), 3, x + 30, BY + 78, x + 34, BY + 67); }
  }
  function deco(c, k, x, y, w, col) {      // au mur, peu contrasté
    const a = dark(col, 0.16), b = light(col, 0.5);
    if (k === 0) { rect(c, x - 13, y, 26, 24, 12, a); rect(c, x - 10, y + 3, 20, 21, 9, '#fff6dc'); line(c, a, 3, x, y + 3, x, y + 24); }
    else if (k === 1) { rect(c, x - 14, y, 28, 22, 3, a); rect(c, x - 11, y + 3, 22, 16, 2, b); disc(c, x, y + 11, 5, a); line(c, a, 2.4, x - 6, y + 18, x + 6, y + 18); }
    else if (k === 2) { line(c, a, 2.6, x, y - 8, x, y + 6); poly(c, a, x - 12, y + 16, x - 6, y + 5, x + 6, y + 5, x + 12, y + 16); disc(c, x, y + 17, 4, '#fff6dc'); }
    else if (k === 3) { rect(c, x - 18, y + 16, 36, 5, 2, a); rect(c, x - 14, y + 4, 6, 12, 1, b); rect(c, x - 6, y + 7, 6, 9, 1, a); disc(c, x + 9, y + 10, 6, b); }
    else if (k === 4) { disc(c, x, y + 11, 12, a); disc(c, x, y + 11, 9, b); line(c, a, 2.4, x, y + 5, x, y + 11, x + 5, y + 13); }
    else { line(c, a, 2.6, x - 18, y + 2, x + 18, y + 2); for (let i = 0; i < 3; i++) poly(c, i % 2 ? b : a, x - 16 + i * 12, y + 3, x - 7 + i * 12, y + 3, x - 11 + i * 12, y + 14); }
  }
  // Les opérations sont en pastille, les forces des monstres en chiffres nus. Le signe ÷ est dessiné : celui de la police se lit « + ».
  function op(c, k, s, x, y, z, lit) {
    const w = s.length * z * 0.78 + 15, bg = k === 'p' ? '#b0127f' : k === 't' ? '#c81e36' : '#ffc526', fg = k === 'c' ? INK : '#ffffff'; rect(c, x - w / 2, y - z * 0.68, w, z * 1.5, z * 0.75, dark(bg, 0.45)); rect(c, x - w / 2, y - z * 0.72, w, z * 1.4, z * 0.7, lit ? bg : mix(bg, '#5a3aa8', 0.4));
    if (k !== 't') return label(c, s, x, y + 0.5, z, fg, null);
    label(c, '2', x + z * 0.42, y + 0.5, z, fg, null); const X = x - z * 0.42; line(c, fg, z * 0.17, X - z * 0.3, y, X + z * 0.3, y); disc(c, X, y - z * 0.33, z * 0.13, fg); disc(c, X, y + z * 0.33, z * 0.13, fg);
  }
  function prop(c, L, r, x, y, s, t, live) {   // ce que contient la salle, posé en (x, y)
    const v = worth(r, live.t); let top = 50, tag = '';
    c.save(); c.translate(x, y); oval(c, 2, 1, 19 * s, 5 * s, 'rgba(20,10,46,.18)');
    if (r.k === 'p') { const b = Math.sin(t * 4) * 1.5; c.scale(s, s); c.rotate(Math.sin(t * 2.2) * 0.07); oval(c, 0, -14, 16, 14.5, '#a3107a'); c.save(); c.beginPath(); c.ellipse(0, -14, 13.5, 12.5, 0, 0, TAU); c.clip(); c.fillStyle = '#ffd6f4'; c.fillRect(-20, -34, 40, 40); c.fillStyle = '#ff3fbf'; c.fillRect(-20, -16 + b, 40, 30); disc(c, -4, -8, 2.6, '#ffc2f0'); disc(c, 5, -11 + b, 1.8, '#ffc2f0'); c.restore(); rect(c, -5.5, -36, 11, 12, 3, '#ffd6f4'); rect(c, -7.5, -40, 15, 7, 3, '#a3622a'); top = 48; tag = '×2'; }
    else if (r.k === 't') { const o = 0.9 + Math.sin(t * 3) * 0.08; c.scale(s, s); rect(c, -25, -6, 50, 6, 3, dark(STEEL, 0.5)); for (const q of [-1, 1]) { c.save(); c.translate(q * 3, -4); c.rotate(q * o); c.fillStyle = dark(STEEL, 0.3); c.beginPath(); c.arc(0, -4, 21, -Math.PI / 2 - 0.95, -Math.PI / 2 + 0.95); c.arc(0, 4, 21, -Math.PI / 2 + 0.7, -Math.PI / 2 - 0.7, true); c.fill(); for (let i = -2; i <= 2; i++) { c.save(); c.rotate(i * 0.36); poly(c, '#ffffff', -4, -22, 4, -22, 0, -32); c.restore(); } c.restore(); } disc(c, 0, -5, 6, RED); top = 46; tag = '÷2'; }
    else if (r.k === 'c') { c.scale(s, s); rect(c, -20, -19, 40, 19, 3, '#8f4a17'); rect(c, -20, -19, 40, 15, 3, '#c9742a'); c.fillStyle = '#a3581c'; c.beginPath(); c.moveTo(-21, -18); c.bezierCurveTo(-21, -36, 21, -36, 21, -18); c.fill(); c.fillStyle = '#e8953f'; c.beginPath(); c.moveTo(-19, -20); c.bezierCurveTo(-19, -34, 19, -34, 19, -20); c.fill(); for (const q of [-13, 13]) rect(c, q - 2.5, -31, 5, 31, 1, GOLD); rect(c, -5, -22, 10, 10, 2.5, GOLD); disc(c, 0, -17, 2, INK); top = 44; tag = '+' + nf(v); }
    else if (r.k === 'k') { c.scale(s, s); c.translate(0, -24 + Math.sin(t * 3) * 3); c.rotate(-0.5); for (const [o, q] of [[1.8, '#b5790c'], [0, GOLD]]) { c.strokeStyle = q; c.lineWidth = 6; c.beginPath(); c.arc(-9, o, 8, 0, TAU); c.stroke(); line(c, q, 6, 0, o, 19, o, 19, o + 8); line(c, q, 5, 11, o, 11, o + 6); } }
    else {
      const w = live.act?.r === r && live.act.done && live.act.back, z = s * grow(r, L), scared = live.lit && live.n > v, mood = r.ha ? 'rire' : scared ? 'peur' : 'mechant', p = 1 + Math.sin(r.pop * Math.PI) * 0.2, tr = scared ? Math.sin(t * 46 + x) * 1.1 : 0;
      c.translate(tr, r.ha ? -Math.abs(Math.sin(t * 15)) * 6 : 0); c.scale(-z * p * (w ? 1.15 : 1), z * p); c.scale(-1, 1); beast(c, r, mood, t + x); top = 53 * (z / s) + (r.sp === 3 && r.k === 'm' ? 1 : 0); tag = nf(v);
      if (scared) { const q = t * 1.3 % 1; c.save(); c.globalAlpha = 1 - q; oval(c, 19, -36 + q * 14, 2.6, 4, '#57c8ff'); c.restore(); }
    }
    c.restore(); return [tag, top * s];
  }
  function tower(c, L, k, t, live) {
    const st = STONE[k], H = FH(L), s = size(L), dk = dark(st, 0.38), lt = light(st, 0.16), sq = live.crush, top = roof(L);
    c.fillStyle = 'rgba(20,10,46,.16)'; c.beginPath(); c.ellipse(212, BY + 4, 206, 13, 0, 0, TAU); c.fill();
    L.f.forEach((f, i) => {
      const y = f.y, h0 = f.gone || sq ? 13 : H;
      if (f.gone || sq) { for (let q = 0; q < 9; q++) rect(c, 18 + q * 41, y - 9 - (q * 7 % 5), 40, 15, 4, q % 2 ? st : dk); return; }
      rect(c, 16, y - h0, 372, h0 + 5, 6, dk); rect(c, 16, y - h0, 366, h0, 6, st);
      // Cage d'échelle
      rect(c, 24, y - h0 + 5, 42, h0 - 10, 5, dark(st, 0.62)); for (const q of [33, 57]) line(c, '#e8a860', 4, q, y - 4, q, y - h0 + 6); for (let q = 0; q < Math.floor(h0 / 17); q++) line(c, '#c9853f', 4, 33, y - 12 - q * 17, 57, y - 12 - q * 17);
      f.r.forEach((r, j) => {
        const q = room(L, i, j), x = q.x + 3, w = q.w - 5, yy = y - h0 + 5, hh = h0 - 14, lit = clamp(r.lit, 0, 1), W1 = mix(WALL[r.wall], '#5a3aa8', Math.round((1 - lit) * 10) / 10 * 0.72), done = j < live.d[i], no = r.no && !r.ha ? Math.sin(r.no * 34) * 4 * r.no : 0;
        c.save(); c.beginPath(); c.roundRect(x, yy, w, hh + 1, 5); c.clip();
        c.fillStyle = W1; c.fillRect(x, yy, w, hh); c.fillStyle = light(W1, 0.35); if (r.wall % 3 === 0) for (let e = 6; e < w; e += 18) c.fillRect(x + e, yy, 8, hh); else if (r.wall % 3 === 1) for (let a = 0; a < w; a += 17) for (let b = 0; b < hh; b += 16) { c.beginPath(); c.arc(x + a + (b / 16 % 2 ? 9 : 2), yy + b + 5, 2.4, 0, TAU); c.fill(); } else c.fillRect(x, yy, w, hh * 0.4);
        c.fillStyle = dark(W1, 0.13); c.fillRect(x, yy + hh - 12, w, 12); c.fillStyle = dark(W1, 0.24); c.fillRect(x, yy + hh - 13, w, 2.5);
        deco(c, r.deco, x + w * 0.22, yy + 13 * s, w, W1);
        if (r.stain) { const a = r.k === 'g' ? '#e8b878' : HUE[r.sp]; for (const [e, b, z] of [[0, 0, 13], [-13, 6, 6], [12, -8, 7], [9, 10, 5], [-7, -12, 4]]) disc(c, x + w * 0.66 + e, yy + hh * 0.42 + b, z, a); rect(c, x + w * 0.66 - 4, yy + hh * 0.42, 6, 25, 3, a); }
        const seen = done && live === g && g.bad && g.ph !== 'jeu' && g.bad[0] === i && g.bad[1] === j;   // l'objet mal joué réapparaît
        let g0 = null; if (!done || seen) g0 = prop(c, L, r, q.x + q.w * 0.64, y - 9, s, t, { ...live, lit: lit > 0.5 });
        else if (r.k === 'c') { rect(c, x + w * 0.7 - 18, y - 9 - 15 * s, 36, 15 * s, 3, '#a3581c'); rect(c, x + w * 0.7 - 15, y - 9 - 15 * s, 30, 5, 2, INK); }
        else if (r.k === 't') rect(c, x + w * 0.72 - 16, y - 16, 32, 7, 3, dark(STEEL, 0.3));
        if (lit < 1) { c.fillStyle = `rgba(62,30,140,${0.34 * (1 - lit)})`; c.fillRect(x, yy, w, hh + 1); }
        if (!done && lit < 1 && !r.lock) { const e = lit * hh; c.fillStyle = dark(st, 0.5); for (let a = 5; a < 17; a += 7) c.fillRect(x + a - 5, yy - e, 4, hh); c.fillStyle = dark(st, 0.35); for (let b = 10; b < hh; b += 22) c.fillRect(x - 1, yy + b - e, 14, 4); }   // grille : la salle d'avant est encore pleine
        if (r.lock && lit < 1) { const e = lit * hh * 1.1; for (let a = 4; a < w; a += 15) { c.fillStyle = dark(STEEL, 0.45); c.fillRect(x + a, yy - e, 6, hh); c.fillStyle = STEEL; c.fillRect(x + a, yy - e, 3, hh); } c.fillStyle = dark(STEEL, 0.45); c.fillRect(x, yy + hh * 0.8 - e, w, 6); }
        c.restore();
        if (g0 && !'mgvk'.includes(r.k)) op(c, r.k, g0[0], q.x + q.w * 0.64 + no, Math.max(y - 9 - g0[1] - 5 * s, y - H + 18), 17 * s ** 0.5, lit > 0.5);
        else if (g0 && g0[0]) label(c, g0[0], q.x + q.w * 0.64 + no, Math.max(y - 9 - g0[1] - 6 * s, y - H + 16), 19 * s ** 0.5 * (1 + 0.3 * Math.sin(r.pop * Math.PI)), lit > 0.5 ? '#ffffff' : '#d8caf2');
        if (!done && r.g) { const a = r.k === 'v' ? '−' + r.g : '+' + r.g, X = q.x + q.w - 23, Y = y - 19; rect(c, X - 17, Y - 9, 35, 18, 9, INK); label(c, a, X + 5, Y + 1, 12, r.k === 'v' ? '#ff9d8a' : GOLD, null); if (r.k === 'g') poly(c, GOLD, X - 13, Y + 4, X - 8.5, Y - 5, X - 4, Y + 4); else { disc(c, X - 9, Y, 4.6, GOLD); disc(c, X - 9, Y, 2, '#b5790c'); } }
        if (r.lock && lit < 0.5) { const X = q.x + 20 + no, Y = y - 24; c.strokeStyle = STEEL; c.lineWidth = 5; c.beginPath(); c.arc(X, Y - 7, 7.5, Math.PI, TAU); c.stroke(); rect(c, X - 12, Y - 6, 24, 20, 5, '#b5790c'); rect(c, X - 12, Y - 6, 24, 17, 5, GOLD); disc(c, X, Y + 1, 3.2, INK); rect(c, X - 1.5, Y + 1, 3, 7, 1, INK); }
      });
      rect(c, 16, y - 7, 366, 7, 3, lt);
      if (f.crack) {
        const z = f.crack - live.t, w = z < 2 ? Math.sin(t * 40) * 1.4 : 0; for (const [a, b, e] of [[80, 0, 1], [178, 1, -1], [262, 0, -1], [366, 1, 1]]) { const Y = b ? y - 3 : y - h0 + 3, d = b ? -1 : 1; line(c, INK, 3.4, a, Y, a + 8 * e, Y + 9 * d, a + 3 * e, Y + 16 * d, a + 13 * e, Y + 27 * d); line(c, INK, 2.4, a + 3 * e, Y + 16 * d, a - 6 * e, Y + 23 * d); }
        poly(c, INK, 45 + w, y - h0 / 2 - 24, 72 + w, y - h0 / 2 + 19, 18 + w, y - h0 / 2 + 19); poly(c, z < 2 ? RED : GOLD, 45 + w, y - h0 / 2 - 17, 66 + w, y - h0 / 2 + 15, 24 + w, y - h0 / 2 + 15); label(c, z, 45 + w, y - h0 / 2 + 5, 17, z < 2 ? '#ffffff' : INK, null);
      }
      if (g.keys && live === g) label(c, i + 1, 45, y - h0 + 18, 14);
    });
    // Toit et créneaux
    rect(c, 10, top - 12, 384, 17, 5, dk); rect(c, 10, top - 12, 378, 12, 5, lt); for (let q = 0; q < 8; q++) if (q < 2 || q > 5) { rect(c, 12 + q * 49, top - 27, 29, 17, 4, dk); rect(c, 12 + q * 49, top - 27, 25, 15, 4, st); }
    c.save(); c.translate(372, top - 24); line(c, '#e8a860', 4, 0, 0, 0, -58); c.fillStyle = RED; c.beginPath(); c.moveTo(1, -58); for (let q = 0; q <= 6; q++) c.lineTo(1 - q * 5, -58 + Math.sin(t * 6 + q) * 1.6 + q * 0.6); for (let q = 6; q >= 0; q--) c.lineTo(1 - q * 5, -38 + Math.sin(t * 6 + q) * 1.6 - q * 0.6); c.fill(); c.restore();
  }
  function hatOn(c, k) {
    if (k === 0) { poly(c, GOLD, -24, -42, -27, -66, -13, -54, 0, -72, 13, -54, 27, -66, 24, -42); rect(c, -25, -47, 50, 8, 3, '#f0a51c'); disc(c, 0, -43, 3.5, RED); }
    else if (k === 1) { poly(c, '#2f6fe0', -19, -42, 0, -82, 19, -42); for (const [a, b] of [[-8, -48], [4, -58], [8, -47], [0, -70]]) disc(c, a, b, 3, GOLD); disc(c, 0, -83, 6, '#ffffff'); }
    else if (k === 2) { rect(c, -22, -58, 44, 20, 5, '#d8d2f0'); for (const [a, b, r] of [[-17, -62, 13], [17, -62, 13], [0, -68, 15]]) disc(c, a, b, r, '#ffffff'); }
    else if (k === 3) { c.fillStyle = INK; c.beginPath(); c.moveTo(-42, -42); c.quadraticCurveTo(-30, -60, -20, -58); c.quadraticCurveTo(0, -82, 20, -58); c.quadraticCurveTo(30, -60, 42, -42); c.quadraticCurveTo(0, -56, -42, -42); c.fill(); disc(c, 0, -60, 6, '#ffffff'); disc(c, -2, -61, 1.4, INK); disc(c, 2, -61, 1.4, INK); }
    else { metal(c, (q, o) => { rect(c, -26, -68, 52, 28 + o, 6, q); }); rect(c, -30, -45, 60, 7, 3, light(STEEL, 0.55)); line(c, '#4a2f6b', 7, 28, -43, 52, -48); }
  }
  function boss(c, L, k, t, live) {        // Octave, propriétaire des tours. Il tremble dès que Pépin le dépasse.
    const b = live.boss, z = 0.84 * size(L) ** 0.7, y = roof(L) - 3 - 51 * z, scared = live.n > L.boss && live === g && g.ph === 'jeu', S = Math.sin(t * 50) * (scared ? 1.6 : 0);
    c.save(); if (b) { c.translate(b.x, b.y); c.rotate(b.a); c.scale(b.s * z, b.s * z); } else { c.translate(200 + S, y - (live.laugh ? Math.abs(Math.sin(t * 14)) * 9 : 0)); c.scale(z, z); }
    if (!b || b.s > 0.02) { const swat = live === g && g.ph === 'coince' && g.pt > 0.8 ? clamp((g.pt - 0.8) / 0.4, 0, 1) : 0;
      octave(c, { t, mood: b || scared ? 'effort' : live.laugh || swat || (live === g && g.ph === 'fin' && g.arm <= 0) ? 'content' : 'grogne', look: clamp((h.x - 200) / 160, -1, 1), col: ['#ff5d73', '#ff8a3d', '#19b3a6', '#e055c9', '#5b8cff'][k % 5], arms: i => swat && i === 2 ? [lerp(-60, (h.x - 200) / z, ease(swat)), lerp(20, (h.y - 24 - y) / z, ease(swat))] : null }); c.translate(0, Math.sin(t * 2.4) * 1.5); hatOn(c, k % 5); }
    c.restore();
    if (!b && !(live === g && (g.ph === 'coince' || g.ph === 'fin'))) label(c, nf(L.boss), 200 + 100 * z, y + 4, 31 * (1 + 0.12 * (scared ? Math.sin(t * 8) : 0)), '#ffffff');
  }
  function draw(c, t) {
    c.save(); c.translate(0, -g.rise); backdrop(c, t); const L = g.L;   // rise : au départ, la consigne d'un petit écran ne cache pas le bas de la tour
    c.save(); if (old) { c.translate(old.k * PITCH - g.cam, 0); tower(c, old.L, old.k, t, { d: old.d, t: 99, crush: old.crush, n: 0 }); if (!old.boss) boss(c, old.L, old.k, t, { n: 0, laugh: 1 }); c.translate(PITCH, 0); } else c.translate(g.lv * PITCH - g.cam, 0);
    tower(c, L, g.lv, t, g); boss(c, L, g.lv, t, g); c.restore();
    if (g.bad && g.ph !== 'jeu' && Math.sin(g.pt * 16) > -0.4) { const [i, j] = g.bad, q = room(L, i, j), H = L.f[i].gone ? 16 : FH(L) - 9; for (const [col, w] of [[INK, 9], [GOLD, 5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.roundRect(q.x + 3, q.y - H - 4, q.w - 5, H, 6); c.stroke(); } }
    // Panneau au sol : armure restante, avancée, nouveauté
    for (let k = 0; k < 3; k++) { const on = k < g.arm; pot(c, k, 34 + k * 41, BY + 29, 1.15, on); }
    for (let k = 0; k < PLAN.length; k++) {   // une pastille par tour : étoile si l'ordre était parfait, croix si coincé
      const x = 172 + k * 28, y = BY + 30, v = g.res[k], now = k === g.lv; disc(c, x, y, now ? 11.5 : 9.5, now && v === undefined ? '#ffffff' : INK);
      if (v === 2) star(c, x, y, 8.5, GOLD); else if (v === 1) line(c, '#ffffff', 3, x - 4, y, x - 1, y + 3.5, x + 4.5, y - 3.5); else if (v === 0) { line(c, '#ff9d8a', 3, x - 3.3, y - 3.3, x + 3.3, y + 3.3); line(c, '#ff9d8a', 3, x + 3.3, y - 3.3, x - 3.3, y + 3.3); } else label(c, k + 1, x, y + 0.5, 11, now ? INK : '#b9a9e6', null);
    }
    const S = g.note?.s || PLAN[g.lv].say; if (S && (g.note || g.t < 2) && g.ph !== 'fin') { const k = g.ph === 'in' ? clamp(g.pt * 2 - 0.4, 0, 1) : 1; c.globalAlpha = k; rect(c, 24, BY + 47, 352, 26, 13, INK); label(c, S, 200, BY + 61, 14, g.note ? '#ffffff' : GOLD, null); c.globalAlpha = 1; }
    for (const q of g.ko) {
      c.save(); c.translate(q.x, q.y); const u = q.t;
      if (q.piece !== undefined) { c.rotate(-q.a); pot(c, q.piece, 0, 0, q.s, true); }
      else if (q.md === 0) { const z = q.s * (1 + u * 1.3); c.translate(0, -20 * z); c.rotate(q.a * 0.7); c.translate(0, 20 * z); c.scale(z, z); beast(c, q.r, 'ko', t); }                                                      // vers nous
      else if (q.md === 1) { const z = q.s * Math.max(0, 1 - u * 1.3); c.rotate(q.a); c.scale(z, z); beast(c, q.r, 'ko', t); }                                                       // au loin
      else if (q.md === 2) { const k = clamp(u / 0.08, 0, 1); c.globalAlpha = clamp((0.6 - u) * 6, 0, 1); c.scale(q.s * lerp(1, 1.7, k), q.s * lerp(1, 0.16, k)); beast(c, q.r, 'ko', t); }                    // en crêpe
      else if (q.md === 3) { const z = q.s * Math.max(0, 1 - u * 1.5); c.translate(Math.sin(u * 26) * 34, -u * 110); c.rotate(Math.sin(u * 30)); c.scale(z, z); beast(c, q.r, 'ko', t); }                     // se dégonfle
      else { const z = q.s * Math.max(0, 1 - u * 0.9); c.scale(Math.cos(q.a) * z, z); beast(c, q.r, 'ko', t); }                                                       // en toupie
      c.restore();
    }
    for (const b of g.bits) if (b.t > 0) { const x = lerp(b.x0, b.x1, b.t), y = lerp(b.y0, b.y1, b.t) - Math.sin(b.t * Math.PI) * 40; disc(c, x, y + 1.5, 7, '#b5790c'); disc(c, x, y, 7, GOLD); disc(c, x, y, 3.4, '#fff3b0'); }
    // Pépin et son nombre
    const br = g.act || g.ph !== 'jeu' ? 0 : Math.sin(t * 5) * 0.018, sq = h.sq * 0.24, air = g.act && !g.act.done ? 1 + Math.sin(clamp(g.act.t / HOP, 0, 1) * Math.PI) * 0.22 : 1;
    if (!g.act || g.act.done) oval(c, h.x + 2, h.y + 1, 17 * h.s, 4 * h.s, 'rgba(20,10,46,.22)');
    c.save(); c.translate(h.x, h.y - 24 * h.s); c.rotate(h.r); c.translate(0, 24 * h.s); c.scale(h.s * air * (1 + sq) * h.sx, h.s * air * (1 - sq + br)); hero(c, { arm: g.arm, mood: h.mood, flap: h.flap, pan: h.pan, t }); c.restore();
    const txt = nf(g.nv), fs = clamp(21 * (h.s / 1.1) ** 0.6, 19, 34) * (1 + 0.28 * Math.sin(h.bump * Math.PI)), pw = txt.length * fs * 0.76 + 15, px = clamp(h.x, view.x0 + pw / 2 + 4, view.x1 - pw / 2 - 4), py = h.y - 59 * h.s - fs * 0.62;
    rect(c, px - pw / 2 - 3, py - fs * 0.72 - 3, pw + 6, fs * 1.44 + 6, fs * 0.8, '#ffffff'); poly(c, '#ffffff', px - 8, py + fs * 0.7, px + 8, py + fs * 0.7, px, py + fs * 0.7 + 10); rect(c, px - pw / 2, py - fs * 0.72, pw, fs * 1.44, fs * 0.72, '#6a2fe0'); label(c, txt, px, py + 1, fs, '#ffffff', null);
    for (const q of g.gains) { const u = clamp((q.t - 0.13) / 0.27, 0, 1), e = u * u; label(c, q.s, lerp(q.x, px, e), lerp(q.y, py, e) - Math.sin(e * Math.PI) * 14, q.size * (q.t < 0.1 ? back(q.t / 0.1) : 1 - e * 0.5), q.col); }
    const m = g.msg; if (m) { const k = m.t < 0.18 ? back(m.t / 0.18) : 1; let y = m.y || Math.max(view.y0 + 118, 98); c.globalAlpha = clamp((m.life - m.t) * 5, 0, 1); if (m.band) { rect(c, 30, y - 37, 340, 78, 18, INK); y -= 12; } label(c, m.s, 200, y, 29 * k, m.col); if (m.sub) label(c, m.sub, 200, y + 32, 19 * k); c.globalAlpha = 1; }
    c.restore();
  }
  open(0); g.on = 1; h.y = g.L.f[1].y - 9;   // sur l'échelle : la consigne ne le cache pas
  let first = 0; g.L.f.forEach((f, i) => { if (f.r[0].v < g.L.f[first].r[0].v) first = i; }); const hq = room(g.L, first, 0);
  return { g, update, draw, hint: [hq.x + 42, hq.y - 38 - g.rise],
    down(x, y) {
      y += g.rise; const L = g.L, G = g.grid && g.clock < g.grid.t ? g.grid : null, top = G ? G.top : roof(L);   // pendant un écroulement, la tape vise l'étage qu'on voyait
      if (y < top + 2) { if (y < top - 8 && y > top - 116 && x > 100 && x < 335) tap(-1); return; }
      const i = L.f.findIndex((f, i) => { const b = G ? G.y[i] : f.y; return (G || !f.gone) && y <= b + 2 && y > b - FH(L) + 2; }); if (i < 0 || x < 70) return;
      tap(i, clamp(Math.floor((x - X0) / (XW / L.f[i].r.length)), 0, L.f[i].r.length - 1));
    },
    key(k) { const up = k === 'ArrowUp', i = k - 1; if (!up && !(i >= 0 && i < g.L.f.length)) return false; g.keys = true; if (up) tap(-1); else if (g.d[i] < g.L.f[i].r.length) tap(i, g.d[i]); return true; } };
}
