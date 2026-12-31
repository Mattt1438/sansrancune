// Fioles : le laboratoire d'Octave. On verse, on trie, on bouche. Les Pépins boivent ce qu'on leur sert, et ça se voit.
import { TAU, clamp, lerp, ease, back, light, dark, mix, nf, rng, label } from '../core.js';
import { pepin, octave } from '../perso.js';

/* ---------- Règle ----------
   Une fiole = un entier, 4 bits par dose, du fond vers le haut. ICE : gelée. THIN : étroite (2 doses). GONE : bouchée et servie. */
export const ICE = 1 << 20, THIN = 1 << 21, GONE = -1, GAZ = 8, FULL = [0, 1, 0x11, 0x111, 0x1111];
export const size = v => { v &= 0xffff; return v > 0xfff ? 4 : v > 0xff ? 3 : v > 0xf ? 2 : v ? 1 : 0; };
export const dose = (v, k) => v >> 4 * k & 15;
export const top = v => dose(v, Math.max(0, size(v) - 1));
export const run = v => { const n = size(v), c = top(v); let k = 0; while (k < n && dose(v, n - 1 - k) === c) k++; return k; };
export const cap = v => v & THIN ? 2 : 4;
// Combien de doses passent de i à j (0 : interdit).
export function passe(s, i, j) {
  const a = s[i], b = s[j]; if (i === j || a < 0 || b < 0 || (a | b) & ICE || !size(a) || (size(b) && top(b) !== top(a))) return 0;
  return Math.min(run(a), cap(b) - size(b));
}
// Joue le coup sur place. Rend la couleur bouchée, GAZ si ça explose, sinon 0. Une fiole bouchée dégèle tout.
export function verse(s, i, j, n = passe(s, i, j)) {
  const c = top(s[i]), k = size(s[j]), keep = (v, m) => v & ~0xffff | v & (1 << 4 * m) - 1;
  s[i] = keep(s[i], size(s[i]) - n); s[j] |= FULL[n] * c << 4 * k;
  if (c === GAZ) { const r = run(s[j]); if (r < 2) return 0; s[j] = keep(s[j], size(s[j]) - r); return GAZ; }
  if ((s[j] & 0xffff) !== FULL[4] * c) return 0;
  s[j] = GONE; for (let q = 0; q < s.length; q++) if (s[q] > 0) s[q] &= ~ICE;
  return c;
}
export const fini = s => s.every(v => v < 0 || !size(v));   // les éclairs aussi doivent partir
const cle = s => s.slice().sort((a, b) => a - b).join();
// Coups qui changent vraiment quelque chose : [de, vers, doses, vers une vide].
export function coups(s) {
  const o = [];
  for (let i = 0; i < s.length; i++) for (let j = 0, e = 0; j < s.length; j++) {
    const n = passe(s, i, j); if (!n) continue; const vide = !size(s[j]), b = s[j] & THIN ? 2 : 1;
    if (vide) { if (e & b || (run(s[i]) === size(s[i]) && !((s[i] ^ s[j]) & THIN))) continue; e |= b; }
    o.push([i, j, n, vide]);
  }
  return o;
}
// Reste-t-il une solution ? Tout est parcouru avant de dire non. vie, mort : états déjà tranchés. Au-delà de `max` états, on ne sait pas (undefined) :
// la banque écarte les paillasses où ça arrive, sinon la recherche se verrait à l'écran.
export function soluble(s0, vie, mort, max = 2500) {
  const k0 = cle(s0); if (vie.has(k0)) return true; if (mort.has(k0)) return false;
  const vu = new Set([k0]), pile = [[s0, null, k0]];
  while (pile.length) {
    if (vu.size > max) return undefined;
    const nd = pile.pop(); if (fini(nd[0]) || vie.has(nd[2])) { for (let q = nd; q; q = q[1]) vie.add(q[2]); return true; }
    for (const [i, j, n] of coups(nd[0]).sort((a, b) => b[3] - a[3] || a[2] - b[2])) { const t = nd[0].slice(); verse(t, i, j, n); const k = cle(t); if (!vu.has(k) && !mort.has(k)) { vu.add(k); pile.push([t, nd, k]); } }
  }
  for (const k of vu) mort.add(k); return false;
}
// Meilleure solution (A* : un versement réunit au mieux deux couches, éclairs compris). file : couleurs à servir dans cet ordre exact, ou null.
const reste = s => { let r = 0; const c = new Set(); for (const v of s) for (let k = 0; v > 0 && k < size(v); k++) { const d = dose(v, k); c.add(d); if (!k || dose(v, k - 1) !== d) r++; } return r - c.size; };
// Ce que le joueur voyait condamnait-il le coup ? On redistribue les doses cachées : si une seule version reste jouable, il ne pouvait pas savoir.
export function visible(s0, H, i, j, n) {
  const pos = [], r = rng(n + 7 * i + 71 * j); s0.forEach((v, q) => { for (let k = 0; v > 0 && k < H[q]; k++) pos.push([q, k]); }); if (!pos.length) return true;
  const vals = pos.map(([q, k]) => dose(s0[q], k));
  for (let z = 0; z < 40; z++) {
    const s = s0.slice(), w = r.shuffle(vals); pos.forEach(([q, k], x) => { s[q] = s[q] & ~(15 << 4 * k) | w[x] << 4 * k; });
    if (H.some((h, q) => h && s[q] > 0 && dose(s[q], h) === dose(s[q], h - 1))) continue;   // la dose cachée diffère toujours de celle qui la couvre
    verse(s, i, j, n); if (soluble(s, new Set(), new Set()) !== false) return false;
  }
  return true;
}
// Les fioles qui ne se videront plus, quoi qu'on joue : c'est ce qu'on montre quand la paillasse est condamnée.
export function coincees(s0) {
  const bouge = new Set(), vu = new Set([s0.join()]), pile = [s0], pleines = f => s0.map((v, i) => i).filter(i => s0[i] > 0 && size(s0[i]) && f(i));
  while (pile.length && vu.size < 1500) { const s = pile.pop(); for (const [i, j, n] of coups(s)) { bouge.add(i); const t = s.slice(); verse(t, i, j, n); const k = t.join(); if (!vu.has(k)) { vu.add(k); pile.push(t); } } }
  const l = pleines(i => !bouge.has(i)); return l.length ? l : pleines(i => !coups(s0).some(c => c[0] === i));
}
export function court(s0, file = null, max = 2e5) {
  const b = [], vu = new Map([[cle(s0), 0]]), put = (f, e) => (b[f] ||= []).push(e); put(reste(s0), [s0, null, null, 0, 0]);
  for (let f = 0; f < b.length && f < 60; f++) while (b[f]?.length) {
    const nd = b[f].pop(), [s, , , q, d] = nd; if (d > vu.get(cle(s))) continue;
    if (fini(s)) { const p = []; for (let z = nd; z[1]; z = z[1]) p.unshift(z[2]); return p; }
    if (vu.size > max) return undefined;
    for (const [i, j, n] of coups(s)) {
      const t = s.slice(), r = verse(t, i, j, n), c = r && r !== GAZ; if (c && file && q < file.length - 1 && file[q] !== r) continue;
      const k = cle(t); if (vu.get(k) <= d + 1) continue; vu.set(k, d + 1); put(d + 1 + reste(t), [t, nd, [i, j], q + (c ? 1 : 0), d + 1]);
    }
  }
  return null;
}

/* ---------- Paillasses ----------
   par : versements de la meilleure solution qui sert toutes les commandes. vip : le deuxième client est pressé, il attend tant de secondes. Les autres champs guident test/bots/fioles-banque.mjs, qui a fabriqué et prouvé la banque. */
export const PLAN = [
  { col: 3, vides: 2, runs: 8, par: 5, prix: [0, 0], piege: [0, 1] },
  { col: 4, vides: 2, glace: 1, runs: 11, par: 8, prix: [1, 3], piege: [0, 0.6] },
  { col: 4, vides: 1, fin: 1, gaz: 1, runs: 12, par: 9, prix: [1, 3], piege: [0.1, 0.8] },
  { col: 5, vides: 1, fin: 1, runs: 12, par: 10, prix: [1, 3], piege: [0.1, 0.9], cache: 3 },
  { col: 5, vides: 1, fin: 1, glace: 1, gaz: 1, runs: 12, par: 8, prix: [1, 3], piege: [0.1, 0.95], vip: 9 },
  { col: 6, vides: 1, fin: 1, gaz: 1, runs: 17, par: 13, prix: [1, 3], piege: [0.2, 0.95], cache: 4, vip: 11 },
  { col: 7, vides: 1, fin: 1, glace: 1, runs: 21, par: 18, prix: [2, 4], piege: [0.2, 1], cache: 4, vip: 13 },
];
export const BANQUE = [
  '2221.1133.3312../213 2233.3122.1113../213 1211.3331.2223../321 1112.1322.3332../321 2211.3223.1133../123 3332.1112.3221../123 2223.1133.2113../132 3112.3222.1133../213 1222.1333.3112../231 3323.3111.1222../123 2111.3322.1332../231 2333.1112.3122../132 3332.1132.1122../321 2332.1122.3311../132 3322.1233.1112../321 2233.3321.1112../123 2223.1233.1113../231 3111.2233.3221../123 2221.1123.1333../321 2231.1122.1333../321',
  '*4411.1123.3343.2224../2314 3412.4222.*3334.1114../2341 *2244.3311.2213.4413../3214 *2212.1114.4423.3334../4123 3114.*1222.2441.4333../3412 1123.3344.3222.*1144../3214 *3444.3223.2231.4111../2143 3441.1322.1144.*2233../4132 1113.2334.4431.*4222../1432 1113.*2221.4443.2433../4213 4331.*2244.3322.4111../3241 1113.4443.*2332.2214../4231 3422.4122.*1333.1144../4321 3411.*4422.3343.2211../3124 2223.3311.*4442.1143../1342 *1113.4443.4233.2221../4123 4433.2211.*2442.1133../1243 2113.3344.*4222.3411../3124 *1141.2444.3332.1322../2314 2231.2444.*1112.3334../3124',
  '2113.1128.2233.3444.84..n/4123 2211.3312.1444.8433.82..n/4312 4322.2111.8442.3331.48..n/3241 1433.2218.2211.4443.83..n/2341 8144.3348.1112.4222.33..n/3124 4222.1131.1833.8444.32..n/2413 3334.4222.3821.1144.18..n/1432 2233.8223.3441.1144.81..n/3142 3111.8144.2333.2244.82..n/1324 3322.1114.2234.3844.81..n/4231 1822.3144.2233.8443.11..n/3412 4443.8223.1133.1481.22..n/4312 4111.3334.8144.2322.28..n/4123 4331.1428.3311.8222.44..n/2314 1333.4422.8413.2211.84..n/1243 4811.4441.3322.8322.13..n/1324 2433.8111.3222.3148.44..n/1342 8443.2214.4223.8111.33..n/2143 8331.4442.3822.2111.34..n/1324 2228.1133.2131.8444.34..n/4132',
  '4422.2211.5133.3443.5551..n/52413 3344.4411.2522.3352.5511..n/52134 2243.4415.2211.5554.1333..n/32145 4452.5222.3443.1155.3311..n/13542 5541.4333.2223.1115.2445..n/43215 4222.4411.3332.1513.5554..n/51243 3511.2233.4445.1122.4553..n/23145 2223.2551.3441.1155.4433..n/34251 1155.2335.4445.2211.3324..n/14253 4433.1225.3443.1122.5551..n/45312 2122.2111.3334.5534.5544..n/51432 5511.4422.4431.1553.2233..n/31542 2555.1144.1433.2225.3314..n/23415 5411.5551.2223.3321.4443..n/54123 1442.3355.4222.5433.1115..n/21453 4122.1113.2444.2533.3555..n/43152 1344.1333.2555.2522.4411..n/35214 5533.2244.5541.2111.3324..n/31524 2335.5511.4443.5311.4222..n/52314 5554.3322.2214.1114.3354..n/15432',
  '5444.3111.5558.*8333.1224.22..n/14235 4455.1144.1155.*3338.2223.28..n/51342 5558.*3332.2225.1113.4418.44..n/45231 5811.1144.4433.2233.*5558.22..n/32451 8555.2224.*1113.5444.3332.81..n/43215 *1155.2283.1122.8444.4333.55..n/42513 4441.*5333.2111.8555.8222.34..n/23514 1183.5511.*2228.4333.2444.55..n/45321 1338.5558.1115.3322.*2244.44..n/53421 2333.8115.4448.3555.*2224.11..n/14352 *1555.8333.5444.1112.2228.43..n/21345 *2833.1444.5111.2224.5558.33..n/15423 *4411.2255.3855.4422.3338.11..n/23514 3322.8111.4418.*2255.3344.55..n/12453 8222.5544.4411.1182.*3355.33..n/23145 5558.*4433.5222.2111.8441.33..n/14253 1155.5542.*2228.3444.8333.11..n/54321 3322.*4455.5533.1118.1822.44..n/31542 3332.4448.5551.8222.*1114.53..n/21354 *1152.2224.8333.5558.4443.11..n/35142',
  '3855.5411.1333.4445.2122.6682.66..n/236415 8435.1122.3448.2255.3311.6665.46..n/526314 6644.3223.2844.1133.2665.5511.58..n/431265 4448.4655.8253.6511.2221.1333.66..n/613452 3445.4422.6633.2283.8155.6111.56..n/561342 2215.8113.1444.2248.6333.5556.66..n/165423 3441.2244.3338.6551.8226.5511.66..n/341265 5311.1551.3335.4484.2286.4666.22..n/156243 2255.1133.4426.4248.1155.6663.83..n/523641 5228.8466.1333.5522.6111.5444.63..n/123654 6644.6115.3385.5538.2244.1122.36..n/165423 8665.1555.3336.3422.2811.4441.26..n/612453 2221.1551.3855.6661.4844.3336.42..n/216453 1555.1166.2414.3663.8222.8335.44..n/534216 8466.5338.1466.2221.2334.4555.11..n/536124 8444.3112.3363.6485.5551.2221.66..n/315462 5611.5544.4663.2226.1158.3338.24..n/356421 6118.1226.2333.3444.8145.5552.66..n/365412 3566.8166.3445.2228.5544.3312.11..n/214635 4466.1138.8422.4535.1122.6655.33..n/534621',
  '7112.*5411.4665.4272.2733.3355.6674..n/3654721 1334.*6777.5222.5525.4176.3361.1644..n/4372561 7717.2612.3726.1443.3321.*4455.6655..n/2763451 1133.2415.7772.6231.3664.*4462.7555..n/7152436 6665.6242.*1135.2275.3431.5777.4413..n/4317256 4473.7667.*2733.6221.1321.6551.5544..n/5261743 3225.7444.*6233.2665.5341.1777.6151..n/1476253 5411.*4222.2434.6677.3161.7755.3635..n/7631254 *2215.5463.3324.5523.4477.7761.6611..n/3125476 4331.5544.1425.*6651.2671.7722.3367..n/7321546 2255.*6636.1442.3777.5433.1141.2576..n/7216345 1171.7615.2265.7446.3322.6544.*5733..n/2643517 3355.4755.6324.1426.*1364.7776.2211..n/2536471 2116.2665.1277.7455.4441.3533.*6732..n/5324176 4773.3164.*5522.1117.6334.5622.7546..n/4265371 2226.1644.3334.7115.5537.6715.*7624..n/5247631 6441.7522.5777.2115.3364.*2663.4531..n/1254736 1177.5511.*6323.7452.3722.4466.5364..n/1635247 6577.5111.*4333.7425.6662.1227.3454..n/6543721 2373.7266.1144.*4457.7662.3113.5552..n/1465237',
];

const TIME = 67, TIP = 4, UNDO = 2, FAUTE = [3, 5, 8], INK = '#1b1035', WOOD = '#f2c48c';
//            jaune      bleu       vert       violet     rouge      cyan       rose       instable
const COL = [, '#ffcb1f', '#2b6bff', '#22c065', '#9a4bff', '#ff4048', '#4fe3f2', '#ff9ad2', '#ff7a1a'], DARKSYM = [, 1, 0, 0, 0, 0, 1, 1, 1];
const SAY = ['Sers dans l’ordre', 'Bouche-en une, ça dégèle', 'Réunis les deux éclairs', 'Couleurs cachées', 'Pressé : payé double', 'La grande commande', 'Bonus : dernier service'];
const base = lv => 15 + 5 * lv;

// Paillasse du jour : un modèle prouvé de la banque, couleurs et fioles redistribuées. Tous les modèles passent avant d'en revoir un.
export function paillasse(graine, n, r, lv) {
  const l = BANQUE[lv].split(' '), [f, q] = rng(graine + lv * 7717 >>> 0).shuffle(l)[n % l.length].split('/'), teint = [0, ...r.shuffle([1, 2, 3, 4, 5, 6, 7]), GAZ];
  const s = f.split('.').map(x => { const d = x.replace(/\D/g, ''); let v = (x[0] === '*' ? ICE : 0) | (x[0] === 'n' ? THIN : 0); for (let k = 0; k < d.length; k++) v |= teint[d[k]] << 4 * k; return v; });
  const plein = r.shuffle(s.filter(size)), tout = [...plein, ...s.filter(v => !size(v))], H = tout.map(() => 0), P = PLAN[lv];
  for (const i of r.shuffle(plein.map((_, i) => i).filter(i => !(plein[i] & ICE) && size(plein[i]) - run(plein[i]) > 1)).slice(0, P.cache || 0)) H[i] = size(plein[i]) - run(plein[i]);
  return { s: tout, H, file: [...q].map(d => teint[d]), par: P.par, modele: f };
}

/* ---------- Le liquide ----------
   Section d'une fiole : largeur w, hauteur h, l'origine au milieu du goulot. La surface reste horizontale quand le verre penche, à volume constant. */
const U = 27, TUBE = [{ w: 40, u: U, h: 4 * U + 15 }, { w: 27, u: 40, h: 2 * 40 + 15 }];
function aire({ w, h }, sx, sy, d) {       // aire du verre sous la ligne x·sx + y·sy = d
  let a = 0, p = null, f = null; const q = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h], [-w / 2, 0]]; let px, py, x0, y0;
  for (const [x, y] of q) {
    const e = x * sx + y * sy - d;
    const add = (X, Y) => { if (f) a += px * Y - X * py; else { x0 = X; y0 = Y; f = 1; } px = X; py = Y; };
    if (p && (p[2] < 0) !== (e < 0)) { const k = p[2] / (p[2] - e); add(p[0] + (x - p[0]) * k, p[1] + (y - p[1]) * k); }
    if (e >= 0) add(x, y); p = [x, y, e];
  }
  return f ? Math.abs(a + px * y0 - x0 * py) / 2 : 0;
}
function surface(T, a, vol) {              // niveau (distance le long de la verticale) pour `vol` doses
  if (Math.abs(a) < 0.004) return T.h - vol * T.u;
  const sx = Math.sin(a), sy = Math.cos(a), g = vol * T.w * T.u; let lo = -T.w, hi = T.h + T.w;
  for (let i = 0; i < 13; i++) { const m = (lo + hi) / 2; if (aire(T, sx, sy, m) > g) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
// Angle auquel le liquide atteint tout juste la lèvre, selon ce qu'il reste : le verre se couche à mesure qu'il se vide.
const PENTE = TUBE.map(T => Array.from({ length: 65 }, (_, k) => { let lo = 0, hi = 1.5; for (let i = 0; i < 14; i++) { const a = (lo + hi) / 2; if (aire(T, Math.sin(a), Math.cos(a), T.w / 2 * Math.sin(a)) > k / 16 * T.w * T.u) lo = a; else hi = a; } return Math.min(1.42, lo + 0.03); }));
const pente = (th, vol) => PENTE[th][clamp(Math.round(vol * 16), 0, 64)];

/* ---------- Dessins ---------- */
const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
function signe(c, k, x, y, r, col) {       // une forme par couleur : étoile, rond, triangle, losange, croix, goutte, cœur, éclair
  c.fillStyle = col; c.beginPath();
  if (k === 1) for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - TAU / 4, q = i % 2 ? r * 0.52 : r * 1.2; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  else if (k === 2) c.arc(x, y, r * 0.92, 0, TAU);
  else if (k === 3) { c.moveTo(x, y - r); c.lineTo(x + r * 1.1, y + r * 0.85); c.lineTo(x - r * 1.1, y + r * 0.85); }
  else if (k === 4) { c.moveTo(x, y - r * 1.2); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.2); c.lineTo(x - r, y); }
  else if (k === 5) { const q = r * 0.38; c.rect(x - r, y - q, r * 2, q * 2); c.rect(x - q, y - r, q * 2, r * 2); }
  else if (k === 6) { c.moveTo(x, y - r * 1.3); c.bezierCurveTo(x + r * 0.5, y - r * 0.5, x + r, y - r * 0.1, x + r * 0.9, y + r * 0.35); c.arc(x, y + r * 0.3, r * 0.9, 0.05, Math.PI - 0.05); c.bezierCurveTo(x - r, y - r * 0.1, x - r * 0.5, y - r * 0.5, x, y - r * 1.3); }
  else if (k === 7) { c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.9, y - r * 0.35, x - r * 0.75, y - r * 1.5, x, y - r * 0.45); c.bezierCurveTo(x + r * 0.75, y - r * 1.5, x + r * 1.9, y - r * 0.35, x, y + r); }
  else { c.moveTo(x + r * 0.45, y - r * 1.25); c.lineTo(x - r * 0.85, y + r * 0.2); c.lineTo(x - r * 0.05, y + r * 0.2); c.lineTo(x - r * 0.45, y + r * 1.25); c.lineTo(x + r * 0.85, y - r * 0.25); c.lineTo(x + r * 0.05, y - r * 0.25); }
  c.fill();
}
const encre = k => DARKSYM[k] ? dark(COL[k], 0.7) : '#ffffff';
// Fiole : lay = couches du fond vers le haut { c, v, hid }. L'origine est au milieu du goulot, déjà placée par l'appelant.
function verre(c, th, lay, t, { a = 0, sl = 0, rip = 0, cork = 0, lit = 0, ice = 0, pop = 0 } = {}) {
  const T = TUBE[th], { w, h, u } = T, R = th ? 4 : 15, phi = a + sl, sx = Math.sin(phi), sy = Math.cos(phi);
  c.fillStyle = 'rgba(190,255,240,.17)'; c.beginPath(); c.roundRect(-w / 2, 0, w, h, [0, 0, R, R]); c.fill();
  let tot = 0; for (const l of lay) tot += l.v;
  if (tot > 0.01) {
    c.save(); c.clip(); let cum = tot; const G = 2.4 * rip + 0.35;
    for (let i = lay.length - 1; i >= 0; i--) {
      const l = lay[i], d = surface(T, phi, cum), first = i === lay.length - 1, amp = first ? G : G * 0.35, col = l.hid ? '#2a2f55' : COL[l.c]; cum -= l.v;
      const line = () => { for (let k = -80; k <= 80; k += amp > 0.6 ? 8 : 80) { const e = d + Math.sin(k * 0.21 + t * 13 + i) * amp; c.lineTo(sx * e + sy * k, sy * e - sx * k); } };
      c.fillStyle = col; c.beginPath(); line(); c.lineTo(sx * 260 + sy * 80, sy * 260 - sx * 80); c.lineTo(sx * 260 - sy * 80, sy * 260 + sx * 80); c.fill();
      if (l.hid && lay[i + 1]?.hid) continue;   // une ligne trahirait le changement de couleur
      c.strokeStyle = light(col, first ? 0.5 : 0.22); c.lineWidth = first ? 6 : 2.5; c.beginPath(); line(); c.stroke();
      if (l.c === GAZ && !l.hid) for (let b = 0; b < 5; b++) { const z = (t * 0.7 + b * 0.37) % 1, y = d + (1 - z) * l.v * u; disc(c, Math.sin(b * 2.4 + t * 2) * w * 0.32, y, 1.5 + b % 3, light(col, 0.55)); }
    }
    c.fillStyle = 'rgba(20,10,46,.17)'; c.fillRect(w / 2 - 8, 0, 8, h);
    c.restore();
    const up = clamp(1 - Math.abs(a) * 2.2, 0, 1); cum = 0;
    if (up) { c.globalAlpha = up; for (const l of lay) { for (let k = 0; k < l.v - 0.45; k++) { const y = h - (cum + k + 0.5) * u + 2; if (l.hid) label(c, '?', 0, y, 15, '#9aa6e8', null); else signe(c, l.c, 0, y, 7.2 * (1 + pop * 0.6), encre(l.c)); } cum += l.v; } c.globalAlpha = 1; }
  }
  rr(c, -w / 2 + 5, 14, 4.5, h - 34, 2.2, 'rgba(255,255,255,.42)');
  c.strokeStyle = lit ? '#ffffff' : '#a9ddd4'; c.lineWidth = lit ? 5 : 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-w / 2, 2); c.lineTo(-w / 2, h - R); c.arcTo(-w / 2, h, 0, h, R); c.arcTo(w / 2, h, w / 2, h - R, R); c.lineTo(w / 2, 2); c.stroke();
  if (th) { rr(c, -w / 2 - 9, h - 3, w + 18, 9, 4, lit ? '#ffffff' : '#7dbdb2'); rr(c, -w / 2 - 9, h - 4, w + 18, 6, 3, lit ? '#ffffff' : '#dcfff7'); c.strokeStyle = '#dcfff7'; c.lineWidth = 3; c.beginPath(); for (const k of [1, 2]) { c.moveTo(w / 2, h - k * u); c.lineTo(w / 2 - 11, h - k * u); } c.stroke(); }
  if (cork) { const y = -14 * (cork < 1 ? 1 + (1 - cork) * 3 : 1); rr(c, -w / 2 + 1, y - 2, w - 2, 22, 5, '#a9683a'); rr(c, -w / 2 + 1, y - 4, w - 2, 15, 5, '#dfa066'); }
  rr(c, -w / 2 - 6, -3, w + 12, 9, 4.5, lit ? '#ffffff' : '#7dbdb2'); rr(c, -w / 2 - 6, -5, w + 12, 8, 4, lit ? '#ffffff' : '#dcfff7');
  if (th) { c.fillStyle = lit ? '#ffffff' : '#dcfff7'; c.beginPath(); c.moveTo(w / 2, -5); c.lineTo(w / 2 + 15, -9); c.lineTo(w / 2 + 6, 6); c.lineTo(w / 2 - 4, 4); c.fill(); }
  if (ice) {
    c.fillStyle = 'rgba(150,222,255,.36)'; c.beginPath(); c.moveTo(-w / 2 - 9, h + 6); c.lineTo(-w / 2 - 12, 26); c.lineTo(-w / 2 - 5, -8); c.lineTo(w / 2 + 6, -11); c.lineTo(w / 2 + 12, 30); c.lineTo(w / 2 + 8, h + 6); c.closePath(); c.fill(); c.strokeStyle = '#e9fbff'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4; c.beginPath(); c.moveTo(-w / 2 - 4, 40); c.lineTo(w / 2 - 14, 4); c.moveTo(-w / 2 - 2, 62); c.lineTo(-w / 2 + 12, 48); c.stroke();
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-w / 2 - 12, 4); for (let k = 0; k < 5; k++) c.lineTo(-w / 2 - 12 + (k + 0.5) * (w + 24) / 5, 12 + (k % 2) * 9), c.lineTo(-w / 2 - 12 + (k + 1) * (w + 24) / 5, 4); c.quadraticCurveTo(w / 2 + 4, -20, 0, -17); c.quadraticCurveTo(-w / 2 - 6, -18, -w / 2 - 12, 4); c.fill();
  }
}

export function create(env) {
  const { fx, snd, pal, view } = env, R = env.rng, donnes = PLAN.map((_, i) => paillasse(env.base, env.n, R, i));
  const g = { donnes, lv: -1, s: [], H: [], V: [], ops: [], vol: [], file: [], par: 0, pours: 0, sel: -1, ph: 'jeu', pt: 0, left: TIME, score: 0, chain: 0, paye: null, hist: [], acteurs: [], faits: 0, parfaits: 0, fautes: 0, pieges: 0, servis: 0, hors: 0, perdu: 0, vip: 0, vips: 0, hate: 0, msg: null, suie: 0, joie: 0, colere: 0, look: 0, no: 0, culs: 0, keys: false, clock: 0, t0: 0, off: 0, low: 0, booms: 0 };
  let vie = new Set(), mort = new Set(), vus = new Set(), drag = false, lache = -1, vy1 = 0;
  const say = (s, size = 26, life = 1.4, sub = '', y = 256) => { g.msg = { s, size, life, sub, y, t: 0 }; };
  const affiche = () => env.score(g.ph === 'fin' ? g.score - g.bonus : g.score);   // la prime attend le bravo
  const etoiles = Array.from({ length: 26 }, () => [Math.random(), Math.random(), 0.8 + Math.random() * 1.6, Math.random() * TAU]);
  const calque = i => { const v = g.s[i], o = []; for (let k = 0; v > 0 && k < size(v); k++) { const c = dose(v, k), hid = k < g.H[i], l = o.at(-1); if (l && l.c === c && l.hid === hid) l.v++; else o.push({ c, v: 1, hid }); } return o; };

  // Une rangée jusqu'à 5 fioles, sinon deux. Les grands écrans descendent un peu la paillasse.
  function place() {
    const n = g.V.length, rows = n > 5 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n]; vy1 = view.y1; g.low = clamp((view.y1 - 720) * 0.6, 0, 42); g.rows = [];
    let i = 0; rows.forEach((m, r) => {
      const k = m > 4 || rows.length > 1 && rows[0] > 4 ? 1 : rows.length > 1 ? 1.1 : 1.36, pitch = Math.min(98, 384 / rows[0]), y = rows.length > 1 ? (r ? 612 + g.low : 440 + g.low * 0.35) : 520 + g.low * 0.5; g.rows.push({ y, w: m * pitch - 6 });
      for (let j = 0; j < m; j++, i++) Object.assign(g.V[i], { x: 200 + (j - (m - 1) / 2) * pitch, y, k, pitch });
    });
  }
  function open(lv) {
    const D = donnes[g.lv = lv]; g.s = D.s.slice(); g.H = D.H.slice(); g.file = D.file.slice(); g.par = D.par; g.pours = g.bien = g.culs = 0; g.vip = PLAN[lv].vip ? g.file[1] : 0; g.hate = PLAN[lv].vip; g.left0 = g.left; g.sel = -1; g.ops = []; g.hist = []; g.paye = new Set(); g.chain = 0; vie = new Set(); mort = new Set(); vus = new Set();
    g.V = g.s.map((v, i) => ({ i, th: v & THIN ? 1 : 0, lay: calque(i), ice: !!(v & ICE), mx: 0, my: 0, a: 0, sl: 0, sv: 0, rip: 0, lift: 0, no: 0, cork: 0, gone: false, pop: 0, hop: 0, coul: 0 }));
    place(); g.ph = 'jeu'; g.pt = 0; g.t0 = g.clock; g.off = lv ? 460 : 0; for (const v of g.V) repos(v);
    g.acteurs = g.acteurs.filter(a => a.st !== 'file'); g.file.forEach((c, i) => g.acteurs.push({ c, st: 'file', t: 0, x: -40 - i * 40, y: 0, hop: 0 }));
    if (!lv) g.acteurs.forEach((a, i) => { a.x = i ? i > 1 ? -40 : 62 : 142; });
  }
  const T = v => TUBE[v.th], goulot = v => v.y - T(v).h * v.k;
  function repos(v) { v.mx = v.x + g.off + (v.no ? Math.sin(v.no * 32) * 6 * v.no : 0); v.my = goulot(v) - v.lift * 20 - v.hop * 34; v.a = v.lift * Math.sin(g.clock * 5) * 0.03; }

  /* ---------- Règle du jeu ---------- */
  // La série : chaque commande servie dans l'ordre vaut plus que la précédente, une couleur servie hors commande la casse. Un client pressé paie double, même servi avant son tour.
  const mult = c => TIP * (g.chain + 1) * (c === g.vip ? 2 : 1);
  // Une impasse déjà montrée ne se rejoue pas : le coup est barré, il ne coûte plus rien.
  const suite = (i, j, n) => { const t = g.s.slice(); verse(t, i, j, n); return cle(t); };
  const permis = g.permis = (i, j) => { const n = passe(g.s, i, j); return n && !(vus.size && vus.has(suite(i, j, n))) ? n : 0; };
  function jouer(i, j) {
    const n = permis(i, j); if (!n) return false;
    const c = top(g.s[i]), H = g.H.slice(), snap = { s: g.s.slice(), i, j, n, c, r: 0, file: g.file.slice() }, op = { i, j, n, c, ph: 'wait', t: 0, v0: size(g.s[i]) }, r = verse(g.s, i, j, n); snap.r = r;
    g.sel = -1; g.pours++; if (!g.lv && !g.hist.length && !g.dejaDit) { g.dejaDit = true; say(SAY[0], 23, 1.9); } g.hist.push(snap); g.ops.push(op); snd.tap(); env.vib(6);
    g.H[i] = Math.min(g.H[i], Math.max(0, size(g.s[i]) - run(g.s[i])));
    if (r === GAZ) { op.boom = true; gagne(op, base(g.lv) * 6, 'gaz'); }
    else if (r) {
      const ok = g.file[0] === r || r === g.vip, tip = ok && g.file.length > 1, m = tip ? mult(r) : 1; g.file = g.file.filter(x => x !== r);
      if (tip) { g.servis++; g.bien++; g.chain++; if (r === g.vip) g.vips++; } else if (!ok) { g.hors++; g.chain = 0; }
      if (r === g.vip) g.vip = 0; op.cork = { ok, tip }; gagne(op, base(g.lv) * m, r);
    }
    if (fini(g.s)) return fin(), true;
    if (soluble(g.s, vie, mort) === false) {
      g.ph = 'bloc'; g.pt = 0; vus.add(cle(g.s)); g.coince = coincees(g.s); g.cout = visible(snap.s, H, i, j, n) ? FAUTE[Math.min(g.culs++, 2)] : 0; if (g.cout) g.fautes++; else g.pieges++;
    }
    return true;
  }
  // Au-delà du compte de la meilleure solution, chaque versement évente la paillasse : verser au hasard ne paie pas.
  const frais = () => clamp(1 - Math.max(0, g.pours - g.par - 1) / g.par * 3, 0.1, 1);
  const gagne = (op, n, k) => { if (g.paye.has(k)) return; g.paye.add(k); n = Math.round(n * frais()); g.score += n; op.pts = n; };   // une couleur ne paie qu'une fois par paillasse
  // Rejoue le dernier coup à l'envers. force : c'est Octave qui corrige une impasse. Le prix est en secondes, et seulement celui qui s'affiche. Gratuit si le joueur ne pouvait pas savoir.
  // Boucher une fiole ou faire exploser les éclairs ne mène jamais à une impasse (fioles-preuve.mjs) : ces coups-là ne s'annulent pas.
  function annule(force) {
    const h = g.hist.at(-1); if (!h || (!force && (h.r || g.ph !== 'jeu'))) { if (!force) { g.no = 1; snd.tone(200, 0.12, { type: 'square', v: 0.05 }); } return; }
    g.hist.pop(); g.s = h.s; g.file = h.file; g.sel = -1; const cout = force ? g.cout : UNDO; g.pours--; g.perdu += force ? cout : 0;
    if (cout) { g.left = Math.max(0, g.left - cout); fx.text(332, 128, `−${cout} s`, '#ff8f7a', 24, 1.1); } snd.tone(760, 0.22, { v: 0.09, to: 300 });
    g.ops.push({ i: h.j, j: h.i, n: h.n, c: h.c, ph: 'wait', t: 0, dos: true });
  }
  function fin() {
    const t = g.left0 - g.left, P = g.par, B = base(g.lv) * 2 * PLAN[g.lv].col, eff = clamp(1 - (g.pours - P) / (P * 0.6), 0, 1), vite = clamp(1.15 - t / (P * 2), 0, 1), q = g.bien / Math.max(1, PLAN[g.lv].col - 1);
    g.bonus = Math.round(B * q * q * (6 * eff * q + vite * frais())); g.parfait = g.pours <= P && g.bien === PLAN[g.lv].col - 1; g.score += g.bonus; g.faits++; if (g.parfait) { g.parfaits++; env.feat?.(); } g.ph = 'fin'; g.pt = 0;
  }
  const repose = () => { g.sel = -1; snd.tone(500, 0.05, { type: 'triangle', v: 0.06, to: 380 }); }, refus = i => { g.V[i].no = 1; snd.tone(200, 0.12, { type: 'square', v: 0.05 }); };
  function pick(i, doigt) {
    const v = g.V[i], s = g.s[i]; if (g.ph !== 'jeu' || s === GONE) return;
    if (g.sel === i) { if (doigt) { lache = i; drag = true; } else repose(); return; }   // au doigt, on ne repose qu'au lever : le geste peut encore devenir un glisser
    if (g.sel >= 0 && jouer(g.sel, i)) return;
    if (g.sel >= 0 && passe(g.s, g.sel, i)) return refus(i);
    if (s & ICE) { v.no = 1; snd.tone(1500, 0.08, { type: 'triangle', v: 0.08, to: 1100 }); env.vib(12); return; }
    if (!size(s)) { v.no = 1; snd.tone(300, 0.07, { type: 'triangle', v: 0.06, to: 240 }); return; }
    if (g.sel >= 0) g.V[g.sel].no = 0.6;
    g.sel = i; drag = true; v.sv += 2.2; v.rip = Math.max(v.rip, 0.5); snd.tone(520 + 40 * size(s), 0.06, { type: 'triangle', v: 0.09, to: 760 }); env.vib(6);
  }
  function sous(x, y) { let b = -1; for (const v of g.V) if (g.s[v.i] !== GONE && Math.abs(x - v.x) < v.pitch / 2 + 2 && y > goulot(v) - 36 && y < v.y + 24 && (b < 0 || Math.abs(x - v.x) < Math.abs(x - g.V[b].x))) b = v.i; return b; }
  const bouton = () => [62, 682 + g.low];

  /* ---------- Mise en scène : les gestes suivent la règle, sans jamais la faire attendre ---------- */
  const occupe = (op, k) => { for (const o of g.ops) { if (o === op) return false; if (o.i === k ? !(o.ph === 'back' && op.i === k) : o.j === k && o.ph !== 'back') return true; } };
  const prend = (v, n) => { while (n > 1e-6 && v.lay.length) { const l = v.lay.at(-1), m = Math.min(n, l.v); l.v -= m; n -= m; if (l.v < 1e-6) v.lay.pop(); } };
  const met = (v, c, n) => { const l = v.lay.at(-1); if (l && l.c === c && !l.hid) l.v += n; else v.lay.push({ c, v: n, hid: false }); };
  const volume = v => v.lay.reduce((a, l) => a + l.v, 0);
  function verseVers(op, vol) {            // pose du verre qui verse : la lèvre reste au-dessus du goulot d'arrivée
    const a = g.V[op.i], b = g.V[op.j], an = pente(a.th, vol) * op.dir, w = T(a).w / 2 * a.k * op.dir; return [b.x - op.dir * 5 - Math.cos(an) * w, goulot(b) - 15 - Math.sin(an) * w, an];
  }
  function joue(op, dt) {
    const a = g.V[op.i], b = g.V[op.j]; op.t += dt;
    if (op.ph === 'wait') {
      if (g.off > 2 || occupe(op, op.i) || occupe(op, op.j)) return;
      for (const o of g.ops) if (o !== op && o.i === op.i && o.ph === 'back') o.fini = true;
      const L = T(a).h * a.k - 12; op.dir = b.x < L ? -1 : b.x > 400 - L ? 1 : a.x < b.x ? 1 : -1; if (b.x < L && b.x > 400 - L) op.dir = b.x < 200 ? -1 : 1; op.ph = 'go'; op.t = 0; op.p0 = [a.mx, a.my, a.a]; op.v0 = volume(a); op.fait = 0; a.bouge = true;
    }
    if (op.ph === 'go') { const u = Math.min(1, op.t / 0.2), p = verseVers(op, op.v0), e = u * u * (3 - 2 * u); a.mx = lerp(op.p0[0], p[0], e); a.my = lerp(op.p0[1], p[1], e) - Math.sin(u * Math.PI) * 16; a.a = lerp(op.p0[2], p[2], u * u); if (u >= 1) { op.ph = 'flow'; op.t = 0; snd.noise(0.14 + op.n * 0.08, { v: 0.05, f: 500, to: 1300 }); } }
    else if (op.ph === 'flow') {
      const D = 0.1 + op.n * 0.075, u = Math.min(1, op.t / D), n = u * op.n - op.fait; op.fait += n; prend(a, n); met(b, op.c, n); b.rip = 1; b.coul = op.fait; [a.mx, a.my, a.a] = verseVers(op, op.v0 - op.fait);
      if (Math.floor(op.fait * 2) !== Math.floor((op.fait - n) * 2)) snd.tone(280 + volume(b) * 130, 0.07, { v: 0.09, to: 380 + volume(b) * 170 });
      if (Math.random() < 0.12) fx.burst(b.x, b.y - volume(b) * T(b).u * b.k, light(COL[op.c], 0.35), 1, { sp: 70, r: 3, g: 380, life: 0.35, up: 60 });
      if (u >= 1) { op.ph = 'back'; op.t = 0; op.p0 = [a.mx, a.my, a.a]; b.sv += op.dir * 1.6; arrive(op, a, b); }
    } else if (op.ph === 'back') { const u = Math.min(1, op.t / 0.22), e = ease(u); a.mx = lerp(op.p0[0], a.x + g.off, e); a.my = lerp(op.p0[1], goulot(a), e); a.a = op.p0[2] * (1 - back(u)); if (u >= 1) { op.fini = true; a.sv -= op.dir * 2.4; a.rip = Math.max(a.rip, 0.6); snd.tone(1250, 0.05, { type: 'triangle', v: 0.035, to: 900 }); } }
  }
  function arrive(op, a, b) {
    const l = a.lay.at(-1); if (l?.hid) { for (let k = a.lay.length - 1, c = l.c; k >= 0 && a.lay[k].c === c; k--) a.lay[k].hid = false; a.pop = 1; snd.note(9, { d: 0.12 }); fx.burst(a.x, goulot(a) + T(a).h * a.k * 0.6, '#c9d2ff', 6, { sp: 90, r: 3, g: 60 }); }
    if (op.boom) boum(op, b); else if (op.cork) { b.cork = 0.01; b.op = op; }
  }
  function boum(op, b) {
    b.lay = b.lay.filter(l => l.c !== GAZ); b.hop = 1; b.sv += 5; g.suie = 1; g.booms++; affiche(); const y = goulot(b); for (const v of g.V) if (v !== b) { v.sv += v.x < b.x ? 4 : -4; v.rip = 1; }
    fx.freeze(0.06); fx.shake(13); snd.thud(0.5); snd.noise(0.6, { v: 0.2, f: 1600, to: 140 }); env.vib([40, 30, 80]);
    fx.ring(b.x, y, '#ffffff', 12, 110, 0.45, 18); fx.ring(b.x, y, COL[GAZ], 6, 74, 0.5, 12); fx.burst(b.x, y, ['#ffffff', '#ffd23f', COL[GAZ]], 26, { sp: 330, r: 7, g: 260, life: 0.8, up: 60 }); fx.burst(b.x, y - 8, ['#3b3554', '#5a5274'], 14, { sp: 120, r: 15, g: -170, life: 1 });
    if (op.pts) fx.text(b.x, y - 26, '+' + nf(op.pts), '#ffd9a8', 22);
  }
  function part(v) {                       // la fiole bouchée quitte la paillasse
    const { cork, pts } = v.op, c = v.lay[0].c, x = v.mx, y = v.my; v.gone = true; v.lay = []; affiche();
    const A = g.acteurs.find(q => q.c === c && q.st === 'file'); if (A) { A.st = cork.ok ? 'attend' : 'part'; A.t = 0; }
    g.vol.push({ c, th: v.th, x0: x, y0: y, k: v.k, t: 0, A: cork.ok ? A : null, pts, tip: cork.tip });
    for (const w of g.V) if (w.ice && !(g.s[w.i] > 0 && g.s[w.i] & ICE)) { w.ice = false; w.hop = 0.5; w.sv += 3; fx.burst(w.x, goulot(w) + 50, ['#ffffff', '#bfeeff', '#8fd8f7'], 22, { sp: 230, r: 7, g: 420, up: 80, life: 0.7 }); [12, 11, 13, 10].forEach((n, i) => snd.note(n, { at: 0.05 + i * 0.045, d: 0.12 })); }
  }
  function sert(f) {                       // la fiole arrive au comptoir
    if (f.pts) fx.text(f.A ? 214 : 312, (f.A ? 120 : 146) - lev(), `+${nf(f.pts)}`, f.tip ? '#ffe08a' : '#ffffff', f.tip ? 25 : 20, 1);
    if (!f.A) { snd.thud(0.15); g.colere = Math.max(g.colere, f.pts ? 0.7 : 0); return; }
    f.A.st = 'boit'; f.A.t = 0; g.joie = 1; [0, 1, 2].forEach(i => snd.tone(210 + i * 45, 0.07, { v: 0.12, to: 150, at: i * 0.075 }));
  }
  const EFFET = [, () => { for (let i = 0; i < 6; i++) snd.tone(i % 2 ? 900 : 1300, 0.05, { type: 'square', v: 0.04, at: i * 0.07 }); }, () => { snd.tone(1700, 0.3, { type: 'triangle', v: 0.09, to: 700 }); }, () => { snd.tone(160, 0.6, { v: 0.13, to: 620 }); },
    () => { snd.tone(900, 0.45, { v: 0.11, to: 2300 }); }, () => { snd.noise(0.9, { v: 0.16, f: 300, to: 2200 }); }, () => { snd.tone(640, 0.6, { v: 0.09, to: 320 }); }, () => { [0, 0.1, 0.2].forEach((at, i) => snd.tone(420 + i * 110, 0.09, { v: 0.12, to: 700 + i * 150, at })); }];

  function update(dt) {
    g.clock += dt; g.pt += dt; if (g.msg && (g.msg.t += dt) > g.msg.life) { g.msg = null; if (g.annonce) { say(g.annonce, 23, 1.7); g.annonce = ''; } }
    for (const k of ['suie', 'joie', 'colere', 'no']) g[k] = Math.max(0, g[k] - dt * (k === 'suie' ? 0.45 : k === 'no' ? 3 : 1.3));
    if (g.ph === 'jeu' || g.ph === 'bloc') {
      const a = Math.ceil(g.left); g.left = Math.max(0, g.left - dt); const b = Math.ceil(g.left); if (b < a && b <= 5 && b > 0) snd.tone(880, 0.08, { type: 'square', v: 0.05 });
      if (!g.left) {
        const n = g.s.filter(v => v !== GONE && size(v)).length && g.file.length; g.ph = 'temps'; g.pt = 0; g.sel = -1; affiche(); const pl = n > 1 ? 's' : '';
        say(!g.score ? 'Tape une fiole, puis une autre' : g.faits > 5 ? 'Labo rangé, bravo !' : g.hors > g.servis ? `${g.hors} commandes ratées` : g.fautes ? `${g.fautes} cul${g.fautes > 1 ? 's' : ''}-de-sac : −${g.perdu} s` : `Il restait ${n} couleur${pl}`, 21, 3);
        if (g.faits > 2) snd.win(); else snd.tone(520, 0.5, { type: 'triangle', v: 0.14, to: 260 }); env.end(1.5);
      }
    }
    if (g.ph === 'jeu' && g.vip) { const a = Math.ceil(g.hate); if ((g.hate -= dt) <= 0) { g.vip = 0; snd.tone(330, 0.3, { type: 'triangle', v: 0.1, to: 190 }); } else if (Math.ceil(g.hate) < a) snd.tone(1100, 0.04, { type: 'square', v: 0.03 }); }
    env.side(Math.ceil(g.left) + ' s', g.left <= 10);
    // La paillasse suivante glisse en place, mais elle se joue dès qu'elle paraît. Le bravo part au bouchon posé, sans attendre la livraison.
    if (g.ph !== 'out' && g.off) g.off = 460 * (1 - ease(Math.min(1, (g.clock - g.t0) / 0.35)));
    if (g.ph === 'out') { const u = clamp((g.pt - 0.2) / 0.28, 0, 1); g.off = -460 * u * u; if (u >= 1 && g.lv + 1 < PLAN.length) { open(g.lv + 1); g.annonce = SAY[g.lv]; snd.noise(0.35, { v: 0.05, f: 500, to: 1500 }); } }
    else if (g.ph === 'fin' && g.ops.every(o => o.ph === 'back') && g.V.every(v => !v.cork || v.cork >= 1)) bravo();
    else if (g.ph === 'bloc') {
      if (!g.ops.length && !g.dit) { g.dit = true; g.pt = 0; if (g.cout) { say(`Plus de place ! −${g.cout} s`, 24, 1.1); snd.bad(); env.vib([15, 30, 15]); } else { say('Surprise ! On reverse', 25, 1.1); snd.tone(420, 0.25, { type: 'triangle', v: 0.1, to: 700 }); } for (const k of g.coince) g.V[k].no = 1; }
      if (g.dit && g.pt > (g.cout ? 0.85 : 0.6)) { g.dit = false; g.ph = 'jeu'; annule(true); }
    }
    const vite = dt * (1 + 0.7 * Math.max(0, g.ops.length - 1)); for (const op of g.ops) joue(op, vite);
    if (g.ops.some(o => o.fini)) { g.ops = g.ops.filter(o => !o.fini); for (const v of g.V) if (!g.ops.some(o => o.i === v.i || o.j === v.i)) { v.bouge = false; if (!v.cork && !v.gone) v.lay = calque(v.i); } else v.bouge = g.ops.some(o => o.i === v.i && o.ph !== 'wait'); }
    for (const v of g.V) {
      v.lift += ((g.sel === v.i ? 1 : 0) - v.lift) * Math.min(1, dt * 20); v.no = Math.max(0, v.no - dt * 3); v.pop = Math.max(0, v.pop - dt * 3); v.hop = Math.max(0, v.hop - dt * 3.2); v.rip *= Math.exp(-dt * 2.6);
      const x = v.mx; if (!v.bouge) repos(v); v.sv += (-150 * v.sl - 4.5 * v.sv) * dt - clamp(v.mx - x, -8, 8) * 0.05; v.sl = clamp(v.sl + v.sv * dt, -0.32, 0.32);
      if (v.cork && !v.gone) { const o = v.cork; v.cork += dt * 6; if (o < 1 && v.cork >= 1) { snd.pop(8 + g.chain * 2); fx.burst(v.x, goulot(v) - 6, ['#ffffff', COL[v.lay[0]?.c || 1]], 12, { sp: 170, r: 5, up: 60 }); fx.ring(v.x, goulot(v) + 40, '#ffffff', 20, 66, 0.35, 7); [0, 2, 4].forEach((n, i) => snd.note(n + 4 + Math.min(g.chain, 6) * 2, { at: i * 0.05 })); env.vib(18); fx.shake(3); v.sv += 3; } if (v.cork > 2.1) part(v); }
    }
    let j = 0; for (const f of g.vol) { f.t += dt / 0.36; if (f.t < 1) g.vol[j++] = f; else sert(f); } g.vol.length = j;
    // Les clients : le premier au comptoir, le suivant derrière, les autres hors champ.
    let rang = 0; for (const a of g.acteurs) {
      a.t += dt;
      if (a.st === 'file') { const w = g.ph === 'fin' ? 3 : g.file.indexOf(a.c), tx = [142, 62][w] ?? -40, d = tx - a.x; a.x += clamp(d * 9, -420, 420) * dt; a.hop = Math.abs(d) > 4 ? a.hop + dt * 13 : 0; rang++; }
      else if (a.st === 'attend' || a.st === 'boit') { const e = Math.min(1, dt * 15); a.x += (PX - a.x) * e; a.y += (PY - a.y) * e; a.hop = 0; if (a.st === 'boit' && a.t > 0.3) { a.st = 'effet'; a.t = 0; EFFET[a.c](); } }
      else if (a.st === 'part') { a.x -= 260 * dt; a.hop += dt * 13; }
      else if (a.st === 'effet') { const v = g.acteurs.some(b => b !== a && (b.st === 'attend' || b.st === 'boit')) ? 2.5 : 1; a.t += dt * (v - 1); effet(a, dt * v); }   // le suivant arrive : la scène se dépêche
    }
    g.acteurs = g.acteurs.filter(a => !(a.st === 'part' && a.x < -50) && !(a.st === 'effet' && a.t > 1.5));
    const f = g.sel >= 0 ? g.V[g.sel] : g.ops[0] && g.V[g.ops[0].j]; g.look += ((f ? clamp((f.x - 312) / 160, -1, 0.6) : -0.7) - g.look) * Math.min(1, dt * 8);
  }
  function effet(a, dt) {                  // sept boissons, sept surprises
    const y = 208 - lev() + (a.y || 0), r = Math.random();
    if (a.c === 1 && a.t > 0.75) a.x -= 900 * dt; else if (a.c === 2 && a.t > 0.45) a.x -= 330 * (a.t - 0.45) * dt * 3;
    else if (a.c === 3) a.y -= 230 * Math.max(0, a.t - 0.3) * dt; else if (a.c === 4 && a.t > 0.5) a.x -= 210 * dt;
    else if (a.c === 5) { if (a.t > 0.3) a.y -= 900 * (a.t - 0.3) * dt; if (r < 0.35) fx.burst(a.x, y + 22, ['#ffd23f', '#ff7a1a', '#ffffff'], 2, { sp: 90, r: 7, g: 260, life: 0.45 }); }
    else if (a.c === 6 && a.t > 0.6) a.x -= 120 * dt;
  }
  function bravo() {
    g.ph = 'out'; g.pt = g.V.some(v => v.hop > 0.5) ? -0.2 : 0; const last = g.lv === PLAN.length - 1, fete = g.parfait || g.lv > 4, n = PLAN[g.lv].col - 1, peu = g.bien < n / 2;   // peu : la note parle de ce qui a coûté
    g.joie = 1.6; env.score(g.score); if (g.lv > 4) snd.win(); else snd.good();   // après la grande commande, le reste est un bonus
    say(`${g.lv > 4 ? 'Labo rangé !' : g.parfait ? 'Parfait !' : peu ? `${g.bien}/${n} dans l’ordre` : g.pours <= g.par * 1.3 ? 'Bien versé !' : 'Trié !'}${g.bonus ? ` +${nf(g.bonus)}` : ''}`, peu && g.lv < 5 ? 23 : 28, 0.95);
    for (let i = 0; i < (fete ? 5 : 2); i++) fx.burst(200 + (i - (fete ? 2 : 0.5)) * 66, 460, COL.slice(1, 8), 11, { sp: 260, r: 5.5, g: 430, up: 60, life: 1 });
    if (last) { g.score += Math.round(g.left * 12 * g.parfaits); env.score(g.score); env.end(1.6); }
  }

  /* ---------- Rendu ---------- */
  const lev = () => clamp(-view.y0 * 0.35, 0, 26), COMPTOIR = 236, PX = 116, PY = -78;   // PX, PY : la soucoupe où l'on boit, au-dessus de la file
  function fond(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0, B = pal.bg, Y = COMPTOIR - lev();
    c.fillStyle = B; c.fillRect(x0, y0, w, y1 - y0);
    for (let y = Y + 26, k = 0; y < y1; y += 58, k++) { c.fillStyle = light(B, 0.035); for (let x = x0 - 30 + (k % 2) * 52; x < x1; x += 104) { c.beginPath(); c.roundRect(x + 3, y + 3, 98, 52, 8); c.fill(); } }   // carrelage
    rr(c, x0 - 10, y0 - 10, w + 20, Y - y0 + 10, 0, light(B, 0.08));
    // Hublot : l'espace, une planète, une soucoupe qui passe.
    const hx = 118, hy = Y - 92, hr = 82; disc(c, hx, hy + 5, hr + 11, dark(B, 0.35)); disc(c, hx, hy, hr + 11, '#3f8f8c'); disc(c, hx, hy, hr + 3, '#2c6d6e');
    c.save(); c.beginPath(); c.arc(hx, hy, hr, 0, TAU); c.clip(); c.fillStyle = '#0c1a3d'; c.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
    for (const [a, b, r, p] of etoiles) disc(c, hx - hr + a * hr * 2, hy - hr + b * hr * 2, r * (0.8 + 0.3 * Math.sin(t * 2 + p)), '#a9c4ff');
    disc(c, hx + 44, hy - 44, 30, '#d9668a'); disc(c, hx + 40, hy - 48, 27, '#ff8fa8'); disc(c, hx + 48, hy - 40, 6, '#d9668a'); disc(c, hx + 32, hy - 58, 4, '#d9668a');
    const sx = hx - 130 + (t * 26) % 400, sy = hy - 24 + Math.sin(t * 2) * 5; c.fillStyle = '#9fd8ff'; c.beginPath(); c.arc(sx, sy, 9, Math.PI, TAU); c.fill(); c.fillStyle = '#e8edff'; c.beginPath(); c.ellipse(sx, sy + 1, 19, 6, 0, 0, TAU); c.fill(); for (const k of [-10, 0, 10]) disc(c, sx + k, sy + 2, 1.8, Math.sin(t * 8 + k) > 0 ? '#ffc857' : '#ff5d73');
    c.restore(); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 9; c.beginPath(); c.arc(hx, hy, hr - 14, 3.5, 4.4); c.stroke();
    // Étagère à bocaux, avec quelque chose dedans.
    const ex = 312, ey = Y - 108; rr(c, ex - 74, ey + 7, 148, 7, 3, '#8f5b36'); rr(c, ex - 74, ey, 148, 9, 3, WOOD);
    [[-50, '#4fd1b5', 32, 0], [-8, '#c77dff', 40, 2.1], [34, '#ff9d5c', 28, 4]].forEach(([dx, col, h, p]) => { const x = ex + dx, yy = ey - h; rr(c, x - 15, yy, 30, h, 7, 'rgba(210,255,246,.3)'); rr(c, x - 12, yy + 9, 24, h - 12, 5, col); const by = yy + 9 + (h - 12) / 2 + Math.sin(t * 1.6 + p) * 2.5, bl = Math.sin(t * 0.9 + p) > 0.96 ? 0.15 : 1;
      for (const k of [-5, 5]) { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x + k, by, 4, 4 * bl, 0, 0, TAU); c.fill(); if (bl === 1) disc(c, x + k + g.look * 1.4, by + 0.6, 1.8, INK); } rr(c, x - 13, yy - 5, 26, 7, 3, '#dfa066'); });
    // Tuyau et bulles, le long du bord.
    for (const x of [x0 + 5, x1 - 5]) { rr(c, x - 7, Y + 14, 14, y1 - Y, 0, light(B, 0.12)); c.fillStyle = light(B, 0.25); c.fillRect(x - 4, Y + 14, 3, y1 - Y); for (let k = 0; k < 6; k++) disc(c, x, y1 - ((t * 46 + k * 97) % (y1 - Y - 24)), 2.5 + k % 2, '#4fd1b5'); }
  }
  function comptoir(c) {
    const { x0, x1 } = view, Y = COMPTOIR - lev(), w = x1 - x0 + 20;
    rr(c, x0 - 10, Y + 8, w, 25, 0, '#8f5b36'); rr(c, x0 - 10, Y - 4, w, 15, 0, WOOD); c.fillStyle = '#ffdfb3'; c.fillRect(x0 - 10, Y - 4, w, 4);
    c.fillStyle = 'rgba(20,10,46,.22)'; c.fillRect(x0 - 10, Y + 33, w, 7);
  }
  function client(c, a, t) {
    const S = a.st === 'attend' || a.st === 'boit' || a.st === 'effet', Y = COMPTOIR - lev() + (a.st === 'effet' ? PY : S ? a.y : 0), k = a.st === 'file' ? lerp(1.12, 1.42, clamp((a.x - 62) / 80, 0, 1)) : 1.42, u = a.t, f = a.st === 'effet', col = f || a.st === 'boit' && u > 0.2 ? COL[a.c] : '#ff7a1a';
    let mood = f ? 'peur' : a.st === 'boit' ? 'joie' : a.st === 'part' ? 'peur' : 'ok', x = a.x, y = Y - 21 * k + (a.st === 'effet' ? a.y - PY : 0) - Math.abs(Math.sin(a.hop)) * 7, sx = k, sy = k, rot = 0, flap = a.st === 'attend' ? 1 : 0, al = 1, copies = [0];
    if (a.st === 'file' && a.c === g.vip && g.ph === 'jeu') { mood = 'peur'; flap = 0.5 + Math.sin(t * 16) * 0.5; y -= Math.abs(Math.sin(t * 11)) * 7; }   // il trépigne
    if (f) {
      if (a.c === 1) { x += Math.sin(t * 90) * 4; flap = Math.sin(t * 70) > 0 ? 1 : 0; }
      else if (a.c === 2) { mood = 'ko'; flap = 0.5; }
      else if (a.c === 3) { const e = 1 + back(clamp(u / 0.5, 0, 1)) * 0.75; sx = k * e * (1 + Math.sin(t * 14) * 0.04); sy = k * e * 0.92; rot = Math.sin(t * 4) * 0.2; flap = 0.7; }
      else if (a.c === 4) { const e = lerp(1, 0.36, back(clamp(u / 0.4, 0, 1))); sx = sy = k * e; y = Y - 21 * sy - (u > 0.5 ? Math.abs(Math.sin(u * 26)) * 9 : 0); }
      else if (a.c === 5) { flap = 1; x += Math.sin(t * 60) * 2; }
      else if (a.c === 6) { al = clamp(1 - u * 1.3, 0.13, 1) + (Math.sin(u * 40) > 0.6 && u < 0.7 ? 0.3 : 0); }
      else { mood = 'joie'; const e = ease(clamp((u - 0.1) / 0.9, 0, 1)); copies = [-1, 0, 1].map(q => q * 45 * e - Math.max(0, u - 0.8) * 420); y -= Math.abs(Math.sin(u * 13)) * 16; flap = Math.abs(Math.sin(u * 13)); if (u < 0.12) copies = [0]; }
    } else if (a.st === 'boit') { rot = -0.16 * Math.sin(clamp(u / 0.3, 0, 1) * Math.PI); flap = 0.6; }
    if (S) {
      const vol = f && (a.c === 3 || a.c === 5) ? Math.max(0, u - 0.7) * 520 : 0, X = x + copies[copies.length >> 1] - vol, r = f && a.c === 7 ? 34 + (copies.at(-1) - copies[0]) / 2 : 36, l = Y + 5;
      c.fillStyle = '#7f8fd0'; c.beginPath(); c.ellipse(X, l + 4, r, 10, 0, 0, TAU); c.fill(); c.fillStyle = '#e8edff'; c.beginPath(); c.ellipse(X, l, r, 8, 0, 0, TAU); c.fill(); for (const q of [-0.62, 0, 0.62]) disc(c, X + q * r, l + 9 - Math.abs(q) * 4, 2.6, Math.sin(t * 9 + q * 5) > 0 ? '#ffc857' : '#ff5d73');
    }
    if (!f || a.c !== 5 || u < 0.3) { c.fillStyle = 'rgba(20,10,46,.2)'; for (const q of copies) { c.beginPath(); c.ellipse(x + q + 3, Y + 1, 17 * sx * (a.c === 3 && f ? 0.6 : 0.9), 4.5, 0, 0, TAU); c.fill(); } }
    if (f && a.c === 5) for (const q of [-8, 8]) { const h = 26 + Math.sin(t * 50 + q) * 7; c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(x + q - 7, y + 26); c.quadraticCurveTo(x + q, y + 26 + h * 1.6, x + q + 7, y + 26); c.fill(); }
    c.globalAlpha = al; for (const q of copies) { c.save(); c.translate(x + q, y); c.rotate(rot); c.scale(sx, sy); pepin(c, { mood, t, flap, suit: col }); c.restore(); } c.globalAlpha = 1;
    if (f && a.c === 6) for (const q of [-4, 9]) { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x + q, y - 12, 3, 4.4, 0, 0, TAU); c.fill(); }
    if (f && a.c === 1) { c.strokeStyle = Math.sin(t * 60) > 0 ? '#ffffff' : '#ffe14d'; c.lineWidth = 4; c.lineJoin = 'round'; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(x + q * 26, y - 40); c.lineTo(x + q * 38, y - 22); c.lineTo(x + q * 27, y - 14); c.lineTo(x + q * 42, y + 8); c.stroke(); } }
    if (f && a.c === 2) { const e = back(clamp(u / 0.25, 0, 1)); c.save(); c.translate(x, Y); c.scale(e, e); rr(c, -34, -76, 68, 76, 10, 'rgba(150,222,255,.55)'); c.strokeStyle = '#ffffff'; c.lineWidth = 3.5; c.stroke(); c.beginPath(); c.moveTo(-24, -44); c.lineTo(-4, -66); c.moveTo(-24, -28); c.lineTo(-14, -39); c.stroke(); c.restore(); }
    if (a.st === 'boit') { c.save(); c.translate(x + 15, y - 6); c.rotate(-1.9 * ease(clamp(u / 0.2, 0, 1))); c.scale(0.42, 0.42); verre(c, 0, [{ c: a.c, v: 4 * (1 - clamp(u / 0.3, 0, 1)) }], t, { a: 0 }); c.restore(); }
  }
  const presse = (c, x, y, r) => { const k = clamp(g.hate / PLAN[g.lv].vip, 0, 1); c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = '#e4d3c4'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.strokeStyle = g.hate < 3 ? '#ff4048' : '#ff9d1f'; c.beginPath(); c.arc(x, y, r, -TAU / 4, -TAU / 4 + TAU * k); c.stroke(); };
  function commande(c, t) {                // la bulle : ce que veut le client, puis le suivant
    const Y = COMPTOIR - lev(), [k, n] = g.file, a = g.acteurs.find(q => q.st === 'file' && q.c === k); if (!k || g.ph === 'fin' || g.ph === 'out' || g.ph === 'temps') return;
    if (a && Math.abs(a.x - 142) < 30) {
      const y = Y - 74 + Math.sin(t * 2.2) * 1.5, x = 213; c.fillStyle = '#c9dcd8'; c.beginPath(); c.roundRect(x - 30, y - 31, 60, 66, 17); c.fill(); c.beginPath(); c.moveTo(x - 27, y + 6); c.lineTo(x - 45, y + 21); c.lineTo(x - 20, y + 24); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(x - 30, y - 34, 60, 65, 17); c.fill(); c.beginPath(); c.moveTo(x - 28, y + 3); c.lineTo(x - 45, y + 18); c.lineTo(x - 20, y + 21); c.fill();
      const seul = g.file.length === 1, yy = seul ? y - 1 : y - 9; disc(c, x, yy + 2, 18.5, dark(COL[k], 0.35)); disc(c, x, yy, 18.5, COL[k]); signe(c, k, x, yy, 10, encre(k)); if (!seul) label(c, '×' + mult(k), x, y + 20, 13.5, INK, null); if (k === g.vip) presse(c, x, yy, 21.5);
    }
    const b = n && g.acteurs.find(q => q.st === 'file' && q.c === n); if (b && Math.abs(b.x - 62) < 26) { const v = n === g.vip, y = Y - 74 - (v ? 6 : 0), x = 46, r = v ? 21 : 16; disc(c, x + 7, y + r + 1, 4, '#ffffff'); disc(c, x, y + 1.5, r, '#c9dcd8'); disc(c, x, y, r, '#ffffff'); if (v) presse(c, x, y, 16.5); disc(c, x, y, 11.5, COL[n]); signe(c, n, x, y, 6.2, encre(n)); }
  }
  function chef(c, t) {
    const Y = COMPTOIR - lev(), bad = g.ph === 'bloc' && g.dit && g.cout, s = g.suie, j = clamp(g.joie, 0, 1), up = Math.max(j, bad ? 0.8 : 0, g.ph === 'temps' ? 0.4 : 0), mood = bad ? 'effort' : g.colere > 0 || s > 0.55 ? 'grogne' : 'content';
    c.save(); c.translate(312 + (bad ? Math.sin(t * 60) * 2.5 : 0), Y - 38 - Math.abs(Math.sin(j * 9)) * 9 * j); c.scale(0.86, 0.86);
    octave(c, { t, mood, look: g.look, col: s > 0.1 ? mix('#ff7fa0', '#3a3350', Math.round(clamp(s * 1.6, 0, 1) * 10) / 10) : bad ? '#ff4458' : '#ff7fa0', arms: i => { const q = i < 3 ? -1 : 1, k = i % 3; return [q * (32 + k * 15), lerp(43 - k * 3 + Math.sin(t * 2.4 + i) * 2, -18 - k * 10 + Math.sin(t * 16 + i) * 6, k ? up : 0)]; } });
    // Lunettes de labo, remontées sur le front.
    const by = Math.sin(t * 2.4) * 1.5 - 39; c.strokeStyle = '#4a2c1c'; c.lineWidth = 6; c.beginPath(); c.moveTo(-33, by + 6); c.quadraticCurveTo(0, by - 9, 33, by + 6); c.stroke();
    for (const x of [-12, 12]) { disc(c, x, by, 11, '#8f5b36'); disc(c, x, by - 1, 10.5, WOOD); disc(c, x, by - 1, 7.4, '#7fe9ff'); disc(c, x - 2.4, by - 3.4, 2.4, '#ffffff'); }
    if (s > 0.35) for (let k = 0; k < 3; k++) { const z = (t * 0.9 + k / 3) % 1; c.globalAlpha = (1 - z) * 0.7; disc(c, (k - 1) * 14 + Math.sin(t * 3 + k) * 4, -56 - z * 34, 5 + z * 7, '#5a5274'); c.globalAlpha = 1; }
    c.restore();
  }
  function jet(c, op, t) {
    const a = g.V[op.i], b = g.V[op.j], col = COL[op.c], w = T(a).w / 2 * a.k * op.dir, x = a.mx + Math.cos(a.a) * w, y = a.my + Math.sin(a.a) * w, X = b.x + op.dir * 2, y1 = Math.min(b.y - 6, b.y - volume(b) * T(b).u * b.k + 5), u = clamp(op.t / 0.05, 0, 1), Yb = lerp(y, y1, u), q = 5.5 + Math.sin(t * 40) * 0.7;
    c.fillStyle = col; c.beginPath(); c.moveTo(x - op.dir * 7, y - 2); c.quadraticCurveTo(X + op.dir * q, y - 1, X + op.dir * q, y + 16); c.lineTo(X + op.dir * (q - 1), Yb); c.lineTo(X - op.dir * (q - 1), Yb); c.lineTo(X - op.dir * q, y + 18); c.quadraticCurveTo(X - op.dir * q, y + 6, x - op.dir * 7, y + 5); c.fill();
    c.strokeStyle = light(col, 0.5); c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(X - 1.5, y + 12); c.lineTo(X - 1.5, Yb - 5); c.stroke();
  }
  function fiole(c, v, t) {
    if (v.gone) return; c.save(); c.translate(v.mx, v.my); c.rotate(v.a);
    const q = v.cork >= 1 ? Math.max(0, 1 - (v.cork - 1) * 1.6) * 0.12 : 0, f = g.ph === 'bloc' && g.dit && g.coince.includes(v.i); c.translate(0, T(v).h * v.k * q); c.scale(v.k * (1 + q), v.k * (1 - q));
    verre(c, v.th, v.lay, t, { a: v.a, sl: v.sl, rip: v.rip, cork: v.cork, lit: g.sel === v.i || (f && g.pt % 0.24 < 0.12), ice: v.ice, pop: v.pop }); c.restore();
    if (f) { const y = v.my + T(v).h * v.k * 0.5, r = 13 * back(clamp(g.pt / 0.16, 0, 1)); c.lineCap = 'round'; for (const [w, col] of [[15, INK], [8, '#ff6b5e']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(v.mx - r, y - r); c.lineTo(v.mx + r, y + r); c.moveTo(v.mx + r, y - r); c.lineTo(v.mx - r, y + r); c.stroke(); } }
  }
  function guide(c, t) {                   // tout premier coup : de cette fiole à celle-là
    const a = g.V[h0[0]], b = g.V[h0[1]], x0 = a.x, x1 = b.x, y0 = goulot(a) - 22, y1 = goulot(b) - 26, m = Math.min(y0, y1) - 44; c.lineCap = c.lineJoin = 'round';
    for (const [w, col] of [[13, INK], [6.5, '#ffffff']]) {
      c.strokeStyle = col; c.lineWidth = w; c.setLineDash([1, 14]); c.lineDashOffset = -t * 34; c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(x0, m, x1, m, x1, y1 - 12); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.moveTo(x1 - 11, y1 - 9); c.lineTo(x1, y1 + 3); c.lineTo(x1 + 11, y1 - 9); c.stroke();
    }
  }
  function draw(c, t) {
    if (vy1 !== view.y1) { place(); g.V.forEach(repos); }
    fond(c, t); chef(c, t);
    for (const a of g.acteurs) if (a.st !== 'effet' && a.x > view.x0 - 40) client(c, a, t);
    comptoir(c); for (const a of g.acteurs) if (a.st === 'effet') client(c, a, t); commande(c, t);
    for (const r of g.rows) { const x = 200 + g.off - r.w / 2; rr(c, x + 5, r.y + 8, r.w, 24, 9, 'rgba(20,10,46,.28)'); rr(c, x, r.y + 2, r.w, 20, 8, '#9c643b'); rr(c, x, r.y - 6, r.w, 17, 8, WOOD); }
    for (const v of g.V) { c.fillStyle = '#c98f58'; c.beginPath(); c.ellipse(v.x + g.off, v.y + 1, T(v).w / 2 * v.k + 5, 5, 0, 0, TAU); c.fill(); }
    const neuf = !env.n && !g.lv && !g.dejaDit && (g.sel < 0 || g.sel === h0[0]), src = v => g.ops.some(o => o.i === v.i && o.ph !== 'wait');
    for (const o of g.ops) if (o.ph === 'flow') jet(c, o, t);
    for (const v of g.V) if (!src(v) && g.sel !== v.i) fiole(c, v, t);
    if (g.sel >= 0) {
      for (const v of g.V) if (!neuf && passe(g.s, g.sel, v.i)) {
        const ok = permis(g.sel, v.i), y = goulot(v) - 20 + (ok ? Math.sin(t * 9) * 3 : 0); c.lineJoin = c.lineCap = 'round';
        for (const [w, col] of [[10, INK], [5, ok ? '#ffffff' : '#ff6b5e']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(v.x - 8, y - 5); if (ok) { c.lineTo(v.x, y + 3); c.lineTo(v.x + 8, y - 5); } else { c.lineTo(v.x + 6, y + 9); c.moveTo(v.x + 6, y - 5); c.lineTo(v.x - 8, y + 9); } c.stroke(); }
      }
      fiole(c, g.V[g.sel], t);
    }
    for (const v of g.V) if (src(v)) fiole(c, v, t);
    if (neuf) guide(c, t);
    if (g.keys) for (const v of g.V) if (!v.gone) label(c, v.i + 1, v.x + g.off, v.y + 12, 12, INK, null);
    for (const f of g.vol) { const u = f.t, X = f.A ? PX + 15 : 306, Y = COMPTOIR - lev() - 34 + (f.A ? PY : 0), k = lerp(f.k, 0.42, u); c.save(); c.translate(lerp(f.x0, X, u), lerp(f.y0, Y, u) - Math.sin(u * Math.PI) * 70); c.rotate(Math.sin(u * Math.PI) * -0.5 + u * TAU * (X < f.x0 ? -1 : 1)); c.scale(k, k); verre(c, f.th, [{ c: f.c, v: 4 }], t, { cork: 1 }); c.restore(); }
    // Bas de l'écran : revenir d'un coup, et le compte des versements, sur le devant de la paillasse.
    { const y = 646 + g.low, w = view.x1 - view.x0 + 20; rr(c, view.x0 - 10, y + 6, w, view.y1 - y, 0, '#8f5b36'); rr(c, view.x0 - 10, y, w, 11, 0, WOOD); c.fillStyle = '#ffdfb3'; c.fillRect(view.x0 - 10, y, w, 3.5); c.fillStyle = '#7b4c2c'; c.fillRect(view.x0 - 10, y + 11, w, 5); for (const x of [158, 238]) c.fillRect(x, y + 16, 3, view.y1 - y); disc(c, 199, y + 38, 7, '#5d371f'); disc(c, 198, y + 36, 6, WOOD); }
    const [bx, by] = bouton(), can = g.ph === 'jeu' && g.hist.length && !g.hist.at(-1).r, no = Math.sin(g.no * 30) * 4 * g.no; c.save(); c.translate(bx + no, by); c.globalAlpha = can ? 1 : 0.45;
    rr(c, -46, -17, 92, 40, 17, '#9b6a12'); rr(c, -46, -20, 92, 38, 17, pal.accent); c.strokeStyle = INK; c.lineWidth = 4.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.arc(-23, 1, 8, -2.4, 1.9); c.stroke(); c.fillStyle = INK; c.beginPath(); c.moveTo(-36, -1); c.lineTo(-33, -13); c.lineTo(-24, -5); c.fill(); label(c, `−${UNDO} s`, 14, 0, 14.5, INK, null); c.restore();
    c.globalAlpha = 1; const over = g.pours > g.par, X = 318; rr(c, X - 70, by - 17, 140, 40, 17, dark(pal.bg, 0.5)); rr(c, X - 70, by - 20, 140, 38, 17, dark(pal.bg, 0.25)); label(c, `${g.pours} / ${g.par}`, X - 32, by, 16, over ? '#ffb3a1' : '#ffffff', null); label(c, frais() < 1 ? `−${Math.round(100 - frais() * 100)} %` : 'versés', X + 32, by, 12.5, over ? '#ffb3a1' : '#a9ddd4', null);
    const m = g.msg; if (m) { const k = m.t < 0.18 ? back(m.t / 0.18) : 1; c.globalAlpha = clamp((m.life - m.t) * 4, 0, 1); const y = m.y - lev(); label(c, m.s, 200, y, m.size * k); if (m.sub) label(c, m.sub, 200, y + 36, 19 * k, '#ffe08a'); c.globalAlpha = 1; }
  }
  open(0); const h0 = court(g.s, g.file)[0];
  return { g, update, draw, hint: [g.V[h0[0]].x, g.V[h0[0]].y + 14], pick, annule,
    down(x, y) { drag = false; lache = -1; const [bx, by] = bouton(); if (Math.abs(x - bx) < 54 && Math.abs(y - by) < 28) return annule(); const i = sous(x, y); if (i >= 0) pick(i, true); },
    up(x, y) { const i = sous(x, y); if (drag && g.sel >= 0 && g.ph === 'jeu') { if (i >= 0 && i !== g.sel) { if (!jouer(g.sel, i)) refus(i); } else if (i === g.sel && i === lache) repose(); } drag = false; }, cancel() { drag = false; },   // on peut aussi glisser d'une fiole à l'autre
    key(k) { if (k === 'Backspace') return annule(), true; const i = /^[1-9]$/.test(k) ? k - 1 : -1; if (!g.V[i]) return false; g.keys = true; pick(i); return true; } };
}
