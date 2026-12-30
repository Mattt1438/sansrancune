// Carrousel : on met des piles de cubes en orbite, chaque quai cueille sa couleur au passage. Un anneau plein, et Octave explose.
import { TAU, clamp, lerp, ease, back, light, dark, mix, nf, rng, label, sprite } from '../core.js';
import { octave } from '../perso.js';

const COL = ['#ffc71f', '#2468ff', '#16b364', '#8b3dff', '#45e0ee', '#fff1dc'], INK = '#1b1035', CREAM = '#ffe9d2', RED = '#e5253f';
// Tranche d'une couleur : l'encre, sauf pour les crèmes, qui vireraient au gris.
const edge = (col, t = 0.42) => col === CREAM || col === COL[5] ? mix(col, '#a03c3c', t + 0.12) : dark(col, t);
const cave = k => k === 5 ? '#5b2338' : dark(COL[k], 0.72);
const CX = 200, CY = 334, RX = 166, RY = 94, V = 460, FLY = 0.26, TIME = 75, CHAIN = 3, LINE = 512, FLOOR = 706;

/* ---------- Anneau : ovale carré, paramétré à vitesse constante ---------- */
const M = 720, PATH = (() => {
  const raw = [], out = []; let len = 0;
  const at = a => { const c = Math.cos(a), s = Math.sin(a), e = 2 / 2.5; return [CX + RX * Math.sign(c) * Math.abs(c) ** e, CY + RY * Math.sign(s) * Math.abs(s) ** e]; };
  for (let i = 0; i <= 4 * M; i++) { const p = at(i / (4 * M) * TAU), q = raw[i - 1]; if (q) len += Math.hypot(p[0] - q[0], p[1] - q[1]); raw.push([p[0], p[1], len]); }
  for (let i = 0, j = 0; i < M; i++) { while (raw[j][2] < i / M * len) j++; out.push(raw[j]); }
  return Object.assign(out, { len });
})();
const at = u => PATH[Math.floor((u - Math.floor(u)) * M) % M];
const uOf = (x, top) => { let b = 0, d = 1e9; PATH.forEach((p, i) => { const e = Math.abs(p[0] - x); if ((p[1] < CY) === top && e < d) { d = e; b = i; } }); return b / M; };
const mod = (a, n) => (a % n + n) % n;

/* ---------- Tableaux ----------
   Chaque couleur n'a qu'un quai : l'état stable de l'anneau ne dépend donc que du nombre de groupes sortis de chaque pile.
   On peut parcourir TOUS les états (quelques centaines) et connaître exactement la place minimale nécessaire. L'anneau en a toujours au moins autant. */
const PLAN = [ // quais, navettes, piles, couleurs, places par navette, cubes en tout, taille de l'anneau, marge, réussite visée d'un joueur qui fonce, nouveautés
  { d: 2, s: 4, p: 3, col: 4, cap: [3, 5], sum: 16, N: 12, sl: 1, want: 0.85 },
  { d: 3, s: 6, p: 3, col: 6, cap: [3, 4], sum: 21, N: 12, sl: 3, want: 0.6, hide: 1, say: 'Surprise !' },
  { d: 3, s: 6, p: 4, col: 6, cap: [3, 6], sum: 25, N: 12, sl: 1, want: 0.5, ice: 2, say: 'Glace !' },
  { d: 3, s: 6, p: 4, col: 6, cap: [3, 5], sum: 24, N: 14, sl: 1, want: 0.4, rock: 3, rev: 1, say: 'Cailloux !' },
  { d: 4, s: 8, p: 4, col: 6, cap: [3, 5], sum: 29, N: 11, sl: 1, want: 0.4, hide: 1, say: 'Quatre quais !' },
  { d: 3, s: 6, p: 4, col: 6, cap: [4, 6], sum: 27, N: 13, sl: 1, want: 0.3, hide: 2, ice: 2 },
  { d: 3, s: 7, p: 5, col: 6, cap: [4, 6], sum: 30, N: 15, sl: 1, want: 0.25, hide: 1, ice: 2, rock: 2, say: 'Le dernier !' },
];
const MAX = 2500, load = new Uint8Array(MAX), gone = new Uint8Array(MAX), want = new Uint8Array(MAX), need = new Uint8Array(MAX), rush = new Float32Array(MAX), rel = new Uint8Array(6), dep = new Uint8Array(6);
function study(L, S) {                   // → place minimale exacte, puis chances de réussir en prenant toujours une couleur demandée
  const P = L.piles, w = []; let n = 1; for (const p of P) { w.push(n); n *= p.length + 1; } if (n > MAX) return null;
  dep.fill(0);
  for (let v = 0; v < n; v++) {
    let ld = 0, gn = 0, wt = 0; rel.fill(0);
    for (let i = 0; i < P.length; i++) for (let j = 0; j < dep[i]; j++) { rel[P[i][j].c] += P[i][j].n; ld += P[i][j].n; }
    for (const q of L.docks) { let k = 0; for (; k < q.length && rel[q[k].c] >= q[k].n; k++) { rel[q[k].c] -= q[k].n; ld -= q[k].n; gn++; } if (k < q.length) { ld -= rel[q[k].c]; wt |= 1 << q[k].c; } }
    load[v] = ld; gone[v] = gn; want[v] = wt;
    for (let i = 0; i < P.length && ++dep[i] > P[i].length; i++) dep[i] = 0;
  }
  const pass = f => { for (let v = n - 2; v >= 0; v--) { f(v, 0); const rk = L.rock && L.rock.at > gone[v] ? L.rock.n : 0; for (let i = 0; i < P.length; i++) { const g = P[i][Math.floor(v / w[i]) % (P[i].length + 1)]; if (g && !(g.ice > gone[v])) f(v, 1, g, v + w[i], load[v] + g.n + rk); } f(v, 2); } };
  let m = 0; need[n - 1] = 0; pass((v, k, g, u, l) => { if (!k) m = 255; else if (k === 1) m = Math.min(m, Math.max(l, need[u])); else need[v] = m; });
  const N = S.N, gap = N - S.sl - need[0]; if (gap < 0) return null;
  let a, an, b, bn;
  rush[n - 1] = 1; pass((v, k, g, u, l) => { if (!k) a = an = b = bn = 0; else if (k === 2) rush[v] = bn ? b / bn : an ? a / an : 0; else if (l <= N) { a += rush[u]; an++; if (want[v] >> g.c & 1) { b += rush[u]; bn++; } } });
  return { n, w, err: Math.abs(rush[0] - S.want) + 0.08 * gap };
}
const legal = p => p.length && p.reduce((a, g) => a + Math.ceil(g.n / 3), 0) < 10 && !p.some((g, i) => i && g.c === p[i - 1].c);
function deal(R, S) {
  const own = Array.from({ length: S.d }, () => []); R.shuffle([0, 1, 2, 3, 4, 5]).slice(0, S.col).forEach((c, i) => own[i % S.d].push(c));
  const docks = own.map(() => []), tot = new Map();
  const size = Array.from({ length: S.s }, () => R.int(...S.cap)); let d = S.sum - size.reduce((a, n) => a + n, 0);   // autant de cubes chaque jour
  while (d) { const i = R.int(0, S.s - 1), n = size[i] + Math.sign(d); if (n >= S.cap[0] && n <= S.cap[1]) { size[i] = n; d -= Math.sign(d); } }
  size.forEach((n, i) => { const q = docks[i % S.d], o = own[i % S.d], c = o[q.length % o.length]; q.push({ c, n }); tot.set(c, (tot.get(c) || 0) + n); });
  const gs = [], piles = Array.from({ length: S.p }, () => []);
  for (let [c, t] of tot) while (t) { const n = t < 4 || (t < 7 && R() < 0.35) ? t : R.int(2, Math.min(S.cap[1], t - 2)); gs.push({ c, n }); t -= n; }
  R.shuffle(gs).forEach((g, i) => { const l = piles.map((p, j) => piles[(i + j) % S.p]).filter(p => p.at(-1)?.c !== g.c); if (l.length) l.reduce((a, p) => p.length < a.length ? p : a).push(g); });
  const deep = R.shuffle(piles.flatMap(p => p.slice(1)));
  for (let i = 0; i < (S.hide || 0); i++) if (deep.length) deep.pop().hide = true;
  for (let i = 0; i < (S.ice || 0); i++) if (deep.length) deep.pop().ice = R.int(1, 4);
  return piles.flat().length === gs.length && piles.every(legal) ? { docks, piles, rock: S.rock ? { n: S.rock, at: R.int(2, 3) } : null } : null;
}
function swap(R, L) {                    // deux groupes échangent leur place : l'escalade vers la difficulté voulue
  const c = { ...L, piles: L.piles.map(p => p.map(g => ({ ...g }))) }, P = c.piles, i = R.int(0, P.length - 1), j = (i + R.int(1, P.length - 1)) % P.length, a = R.pick(P[i]), b = R.pick(P[j]);
  [a.c, b.c, a.n, b.n] = [b.c, a.c, b.n, a.n]; return P.every(legal) ? c : null;
}
// Un tirage par tableau, dérivé de la graine du jour : le même pour tous, quel que soit le moment où il est calculé.
// Générateur : un candidat par pas de simulation pendant le tableau précédent, donc aucun à-coup.
function* craft(seed, i) {
  const R = rng(seed + i * 0x9e3779b1 >>> 0), S = PLAN[i - 1];
  if (!i) { const [a, b] = R.shuffle([0, 1, 2, 3]); return { docks: [[{ c: a, n: 3 }], [{ c: b, n: 3 }]], piles: [[{ c: b, n: 3 }], [{ c: a, n: 3 }]], N: 12, dir: 1 }; }
  let best = null, L0 = null;
  for (let k = 0; k < 160 || !best; k++) {
    const L = best && k % 4 ? swap(R, L0) : deal(R, S), v = L && study(L, S);
    if (v && (!best || v.err < best.err)) { best = v; L0 = { ...L, need: need.slice(0, v.n), w: v.w }; if (v.err < 0.04) break; }
    yield;
  }
  return { ...L0, N: S.N, dir: S.rev ? -1 : 1, say: S.say };
}
const finish = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
export const tableau = (seed, i) => finish(craft(seed, i)), TABLEAUX = PLAN.length + 1;   // pour les tests

/* ---------- Dessins ---------- */
function symbol(c, k, x, y, r, col) {    // 0 étoile, 1 rond, 2 triangle, 3 losange, 4 croix, 5 lune
  c.fillStyle = col; c.beginPath();
  if (k === 0) for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - TAU / 4, q = i % 2 ? r * 0.52 : r * 1.18; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  else if (k === 1) c.arc(x, y, r * 0.9, 0, TAU);
  else if (k === 2) { c.moveTo(x, y - r); c.lineTo(x + r * 1.08, y + r * 0.85); c.lineTo(x - r * 1.08, y + r * 0.85); }
  else if (k === 3) { c.moveTo(x, y - r * 1.15); c.lineTo(x + r * 0.95, y); c.lineTo(x, y + r * 1.15); c.lineTo(x - r * 0.95, y); }
  else if (k === 4) { const q = r * 0.36; c.rect(x - r, y - q, r * 2, q * 2); c.rect(x - q, y - r, q * 2, r * 2); }
  else { c.arc(x - r * 0.1, y, r, 0.7, TAU - 0.7); c.quadraticCurveTo(x - r * 0.2, y, x + r * 0.67, y + r * 0.64); }
  c.fill();
}
const inkOf = k => k === 1 || k === 2 || k === 3 ? '#ffffff' : k === 5 ? '#8a3350' : cave(k);
const plain = (c, h, col) => {
  c.fillStyle = edge(col); c.beginPath(); c.roundRect(h - 14, h - 14, 28, 31, 6.5); c.fill();
  c.fillStyle = col; c.beginPath(); c.roundRect(h - 14, h - 14, 28, 27, 6.5); c.fill();
  c.fillStyle = light(col, 0.42); c.beginPath(); c.roundRect(h - 13, h - 13.4, 26, 7.5, 4); c.fill();
};
let SP = null;
function sprites() {
  const set = f => COL.map((col, k) => sprite(44, (c, h) => { plain(c, h, f(col)); symbol(c, k, h, h + 4, 7.6, f(inkOf(k))); }));
  SP = { on: set(x => x), dim: set(x => x === '#ffffff' ? '#cdbfe0' : x === COL[5] || x === COL[0] ? mix(x, x === COL[0] ? '#7a5200' : '#a03c3c', 0.36) : dark(x, 0.34)) };
  const q = col => sprite(44, (c, h) => { plain(c, h, col); label(c, '?', h, h + 4.5, 17, '#ffffff', null); });
  SP.q = q('#5a2f6b');
  SP.rock = sprite(44, (c, h) => {
    c.fillStyle = '#5a2b3a'; c.beginPath(); c.moveTo(h - 16, h + 10); c.lineTo(h - 13, h - 6); c.lineTo(h - 3, h - 14); c.lineTo(h + 10, h - 10); c.lineTo(h + 16, h + 4); c.lineTo(h + 12, h + 17); c.lineTo(h - 11, h + 17); c.fill();
    c.fillStyle = '#a8697a'; c.beginPath(); c.moveTo(h - 14, h + 6); c.lineTo(h - 12, h - 6); c.lineTo(h - 3, h - 13); c.lineTo(h + 9, h - 9); c.lineTo(h + 12, h + 4); c.lineTo(h + 4, h + 11); c.lineTo(h - 9, h + 11); c.fill();
    c.fillStyle = '#d79aa4'; c.beginPath(); c.moveTo(h - 12, h - 6); c.lineTo(h - 3, h - 13); c.lineTo(h + 5, h - 10); c.lineTo(h - 3, h - 4); c.fill();
  });
}
// Cube posé en (x, y), largeur s.
function cube(c, sp, x, y, s, rot = 0, sx = 1, sy = 1) {
  const k = s / 28;
  if (!rot && sx === 1 && sy === 1) return c.drawImage(sp, x - 22 * k, y - 39 * k, 44 * k, 44 * k);
  c.save(); c.translate(x, y - (rot ? 15 * k : 0)); if (rot) c.rotate(rot); c.scale(k * sx, k * sy); c.drawImage(sp, -22, rot ? -24 : -39, 44, 44); c.restore();
}
const seat = (n, i) => { const rows = Math.ceil(n / 3), r = Math.floor(i / 3), m = r === rows - 1 ? n - r * 3 : 3; return [(i % 3 - (m - 1) / 2) * 18.5, -12 - (rows - 1 - r) * 18.5 - (3 - rows) * 8]; };
function shuttle(c, x, y, s, got, t, { fire = 0, sq = 0 } = {}) {   // base en (x, y)
  const col = COL[s.c];
  c.save(); c.translate(x, y); c.scale(1 + sq * 0.1, 1 - sq * 0.12);
  if (fire) for (const k of [-20, 0, 20]) { const h = (k ? 26 : 44) * fire * (0.8 + 0.2 * Math.sin(t * 60 + k)); c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(k - 9, -2); c.quadraticCurveTo(k - 8, h * 0.6, k, h); c.quadraticCurveTo(k + 8, h * 0.6, k + 9, -2); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(k, h * 0.2, 4, h * 0.3, 0, 0, TAU); c.fill(); }
  c.fillStyle = edge(col, 0.45); for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 32, -34); c.quadraticCurveTo(k * 47, -22, k * 45, 2); c.lineTo(k * 30, -4); c.fill(); }
  const hull = o => { c.beginPath(); c.moveTo(-35, -8 + o); c.lineTo(-35, -56 + o); c.bezierCurveTo(-34, -78 + o, -16, -92 + o, 0, -92 + o); c.bezierCurveTo(16, -92 + o, 34, -78 + o, 35, -56 + o); c.lineTo(35, -8 + o); c.quadraticCurveTo(35, 0 + o, 27, 0 + o); c.lineTo(-27, 0 + o); c.quadraticCurveTo(-35, 0 + o, -35, -8 + o); c.fill(); };
  c.fillStyle = edge(col, 0.38); hull(0); c.fillStyle = col; hull(-5);
  c.fillStyle = light(col, 0.45); c.beginPath(); c.ellipse(-17, -76, 8, 4.5, -0.7, 0, TAU); c.fill();
  const hole = cave(s.c); c.fillStyle = hole; c.beginPath(); c.roundRect(-30, -63, 60, 56, 9); c.fill();
  for (let i = 0; i < s.n; i++) { const [a, b] = seat(s.n, i); if (i < got) cube(c, SP.on[s.c], a, b + 4, 17); else { c.fillStyle = mix(hole, col, 0.28); c.beginPath(); c.roundRect(a - 7.5, b - 13, 15, 15, 4); c.fill(); symbol(c, s.c, a, b - 5.5, 3.8, mix(hole, col, 0.8)); } }
  symbol(c, s.c, 0, -76, 7.5, inkOf(s.c));
  c.restore();
}

export function create(env) {
  const { fx, snd, pal, view } = env, levels = [tableau(env.seed, 0)];
  let next = craft(env.seed, 1);
  const g = { levels, lv: -1, L: null, N: 12, P: 0, slots: [], piles: [], docks: [], fly: [], ships: [], junk: [], ph: 'in', pt: 0, left: TIME, score: 0, gone: 0, chain: 0, chainT: 0, run: 0, runT: 0, side: 1, stuck: 0, mad: 0, fear: 0, msg: null, near: null, keys: false, joy: 0, no: 0, look: 0, free: 12, cubes: 0, rot: 1, clock: 0 };
  const stars = Array.from({ length: 46 }, () => [Math.random(), Math.random(), 1 + Math.random() * 1.8, Math.random() * TAU]);
  const add = (n, x, y, col = '#ffffff', size = 20, life) => { g.score += n; env.score(g.score); if (x) fx.text(x, y, '+' + nf(n), col, size, life); };

  const say = (s, size = 28, life = 1.1, sub = '') => { g.msg = { s, size, life, sub, t: 0 }; };   // une seule annonce à la fois
  const line = () => LINE + clamp((view.y1 - 720) * 0.6, 0, 50);
  function open(i) {
    const L = g.L = levels[g.lv = i] ||= finish(next); next = i + 1 < TABLEAUX && !levels[i + 1] ? craft(env.seed, i + 1) : null;
    const nd = L.docks.length, np = L.piles.length, pd = nd === 2 ? 130 : nd === 3 ? 112 : 95, pp = np === 2 ? 120 : np === 3 ? 104 : np === 4 ? 92 : 78;
    g.N = L.N; g.gone = 0; g.ph = 'in'; g.pt = 0; g.t0 = g.clock; g.stuck = 0; g.hot = g.dead = false; g.near = null; g.rot = L.dir;
    g.cubes = L.docks.flat().reduce((a, s) => a + s.n, 0);
    g.slots = Array.from({ length: L.N }, () => null);
    if (L.rock) for (let k = 0; k < L.rock.n; k++) g.slots[Math.floor((k + 0.5) * L.N / L.rock.n)] = { rock: true, on: true, sq: 0 };
    g.docks = L.docks.map((q, k) => { const x = CX + (k - (nd - 1) / 2) * pd; return { x, u: uOf(x, true), q, k: 0, got: 0, due: 0, ph: 'in', t: i ? -k * 0.08 : 0.24, sq: 0 }; });
    g.cw = Math.min(28, (pp - 7) / 3); g.rh = g.cw * 0.936;   // taille des cubes en pile, hauteur d'un rang
    g.piles = L.piles.map((q, k) => { const x = CX + (k - (np - 1) / 2) * pp; return { x, w: Math.min(pp, 100), u: uOf(clamp(x, 92, 308), false), q, d: 0, out: [], t: -k * 0.07, no: 0, hop: 0, seen: 1, b: lift(q) }; });
  }
  const high = q => q.reduce((a, s) => a + Math.ceil(s.n / 3) * g.rh + 6, 0);
  // Chaque pile est sur un vérin : son groupe du dessus reste toujours au même niveau, juste sous l'anneau.
  const lift = q => q.length ? Math.min(line() + high(q) - g.rh - 6, FLOOR - 8 + line() - LINE) : FLOOR + line() - LINE;
  // Place des cubes du groupe j : du haut vers le bas, comme on les prend.
  function cells(p, j) {
    const s = p.q[j]; let y = p.b; for (let k = p.q.length - 1; k > j; k--) y -= Math.ceil(p.q[k].n / 3) * g.rh + 6;
    const rows = Math.ceil(s.n / 3), m = s.n - (rows - 1) * 3, o = [];
    for (let i = 0; i < s.n; i++) { const r = i < m ? 0 : 1 + Math.floor((i - m) / 3), nb = r ? 3 : m, c = r ? (i - m) % 3 : i; o.push([p.x + (c - (nb - 1) / 2) * g.cw, y - (rows - 1 - r) * g.rh]); }
    return o;
  }
  const count = () => g.N - g.slots.reduce((a, s) => a + !!s, 0) - g.piles.reduce((a, p) => a + p.out.length, 0);
  // Ce que deviendra l'anneau une fois tout livré : l'alerte sonne quand il ne restera qu'une sortie.
  function forecast() {
    const rel = {}; let ld = 0, gn = 0; for (const p of g.piles) for (let j = 0; j < p.d; j++) { rel[p.q[j].c] = (rel[p.q[j].c] || 0) + p.q[j].n; ld += p.q[j].n; }
    for (const d of g.docks) for (const s of d.q) { const a = rel[s.c] || 0; if (a < s.n) { ld -= a; break; } rel[s.c] -= s.n; ld -= s.n; gn++; }
    const free = g.N - ld - (g.L.rock && g.L.rock.at > gn ? g.L.rock.n : 0), rest = g.piles.filter(p => p.q[p.d]), ok = rest.filter(p => !(p.q[p.d].ice > gn) && p.q[p.d].n <= free);
    g.hot = rest.length > 1 && free <= 6 && ok.length < 2;
    g.dead = !!g.L.need && g.L.need[g.piles.reduce((a, p, i) => a + p.d * g.L.w[i], 0)] > g.N;   // plus aucun ordre ne finit ce tableau
  }
  const icy = s => s && s.ice > g.gone;

  function tap(p) {
    const s = p.q[p.d]; if (!s || g.ph !== 'jeu' || p.hop > 0.2) return;
    if (icy(s)) { p.no = 1; snd.tone(1500, 0.08, { type: 'triangle', v: 0.08, to: 1100 }); env.vib(12); return; }
    if (count() < s.n) { p.no = g.no = 1; snd.bad(); env.vib([15, 30, 15]); return; }
    p.out.push(...cells(p, p.d).map(([x, y]) => ({ x, y, c: s.c }))); p.d++; p.hop = 1; p.seen = 0; forecast(); snd.tap(); env.vib(8);
  }
  function launch(p, i) {                // le cube vise la place qui passera devant lui dans FLY secondes
    const q = p.out.shift(), e = at(p.u); g.slots[i] = { c: q.c, on: false, sq: 0 }; g.look = clamp((p.x - CX) / 100, -1, 1);
    g.fly.push({ c: q.c, x0: q.x, y0: q.y, x1: e[0], y1: e[1] + 8, s0: g.cw, s1: 28, h: 46, t: 0, slot: g.slots[i], spin: Math.random() < 0.5 ? -1 : 1 });
    snd.tone(330 + Math.random() * 40, 0.05, { v: 0.05, to: 520 });
  }
  function grab(d, i) {
    const s = d.q[d.k], a = at(d.u), [x, y] = seat(s.n, d.due++); g.slots[i] = null; g.look = clamp((d.x - CX) / 100, -1, 1);
    g.fly.push({ c: s.c, x0: a[0], y0: a[1] + 8, x1: d.x + x, y1: 196 + y + 4, s0: 28, s1: 17, h: 34, t: 0, dock: d, spin: Math.sign(d.x - CX) || 1 });
  }
  function landed(f) {
    if (f.slot) { f.slot.on = true; f.slot.sq = 1; return; }
    const d = f.dock; d.got++; d.sq = 1; g.run = g.runT > 0 ? g.run + 1 : 0; g.runT = 0.9; snd.note(Math.min(g.run, 19), { d: 0.16 });
    add(10 + 3 * g.lv); fx.burst(f.x1, f.y1 - 8, light(COL[f.c], 0.4), 4, { sp: 80, r: 2.6, g: 120, life: 0.35 });
    if (d.got === d.q[d.k].n) { d.ph = 'full'; d.t = 0; }
  }
  function leave(d) {
    const s = d.q[d.k]; g.ships.push({ x: d.x, y: 196, s, t: 0, v: -60, w: (d.x - CX) * 0.25 });
    g.chain = g.chainT > 0 ? g.chain + 1 : 1; g.chainT = CHAIN; g.gone++; g.joy = 1;
    const n = Math.min(g.chain, 6), pts = (40 + 10 * g.lv) * n + 5 * Math.max(0, count());
    if (Math.abs(d.x - CX) > 20) g.side = Math.sign(d.x - CX); else g.side = -g.side;
    const sx = CX + g.side * 104; add(pts, sx, 352, '#ffffff', 17 + n, 0.9); if (g.chain > 1) fx.text(sx, 326, '×' + g.chain, '#ffe08a', 22 + n * 2, 0.9);
    fx.burst(d.x, 196, [CREAM, '#ffffff', '#ffd23f'], 16, { sp: 190, r: 7, g: -40, life: 0.6 }); fx.ring(d.x, 192, '#ffffff', 16, 62, 0.4, 8); fx.shake(3 + n);
    snd.noise(0.7, { v: 0.14, f: 300, to: 2400 }); [0, 2, 4].forEach((k, i) => snd.note(k + 3 + n * 2, { at: i * 0.055 })); env.vib(25);
    for (const p of g.piles) for (let j = p.d; j < p.q.length; j++) if (p.q[j].ice === g.gone) { for (const [x, y] of cells(p, j)) fx.burst(x, y - 10, ['#d8f7ff', '#ffffff', '#8fdcf2'], 4, { sp: 170, r: 4.5 }); [9, 12, 11].forEach((k, i) => snd.note(k, { at: 0.1 + i * 0.05, d: 0.12 })); }
    if (g.L.rock?.at === g.gone) { snd.thud(); fx.shake(7); g.slots.forEach((q, i) => { if (q?.rock) { const a = at((i + g.P) / g.N); fx.burst(a[0], a[1] - 8, ['#a8697a', '#d79aa4', '#5a2b3a'], 12, { sp: 200, r: 6 }); g.slots[i] = null; } }); }
    d.k++; d.got = d.due = 0; d.t = 0; d.ph = d.k < d.q.length ? 'in' : 'fin';
    if (g.docks.every(e => e.ph === 'fin')) clear();
  }
  function clear() {
    g.ph = 'out'; g.pt = 0; const fast = Math.max(0, Math.round((5 + g.cubes * 0.45 - (g.clock - g.t0)) * 20)), last = g.lv === TABLEAUX - 1;
    const pts = 150 * g.lv + 50 + fast; if (fast > 60) env.feat?.(); add(pts); say(last ? 'Tout est livré !' : fast > 60 ? 'Net et vite !' : 'Net !', 28, 1, '+' + nf(pts));
    for (let i = 0; i < 5; i++) fx.burst(CX + (i - 2) * 50, CY - 30, COL, 12, { sp: 300, r: 5.5, g: 420, up: 160, life: 1.1 });
    fx.freeze(0.05); snd.win(); env.vib([20, 40, 30]);
    if (last) { add(Math.round(g.left * 40)); env.end(1.6); }
  }
  function boom() {                      // Octave craque : tout l'anneau part dans le décor
    g.ph = 'boum'; g.pt = 0; env.end(1.4); fx.freeze(0.08); fx.shake(20); snd.thud(0.5); snd.noise(0.9, { v: 0.2, f: 1800, to: 120 }); snd.tone(420, 0.8, { type: 'sawtooth', v: 0.1, to: 60 }); env.vib([60, 30, 120]);
    fx.ring(CX, CY - 20, '#ffffff', 30, 300, 0.6, 26); fx.ring(CX, CY - 20, '#ffd23f', 10, 210, 0.7, 16); fx.burst(CX, CY - 20, ['#ffffff', '#ffd23f', RED], 40, { sp: 420, r: 8, g: 200, life: 0.9 });
    g.slots.forEach((s, i) => { if (!s) return; const a = at((i + g.P) / g.N), k = Math.atan2(a[1] - CY, a[0] - CX), v = 230 + Math.random() * 260; g.junk.push({ sp: s.rock ? 'rock' : s.c, x: a[0], y: a[1], vx: Math.cos(k) * v, vy: Math.sin(k) * v - 200, r: 0, w: (Math.random() - 0.5) * 16, s: 28, z: Math.random() * 60 }); g.slots[i] = null; });
  }

  function update(dt) {
    g.clock += dt; g.pt += dt;
    for (const k of ['joy', 'no']) g[k] = Math.max(0, g[k] - dt * 1.6);
    g.runT -= dt; g.chainT -= dt;
    const end = g.ph === 'boum' || g.ph === 'temps', vit = V / PATH.len * g.N * g.rot * (g.ph === 'temps' ? Math.max(0, 1 - g.pt) : g.ph === 'bloc' ? 0.25 : 1), P0 = g.P; g.P += vit * dt;
    const cross = (u, lead) => { const a = u * g.N - P0 - lead, b = u * g.N - g.P - lead; return Math.floor(a) !== Math.floor(b) ? mod(Math.floor(Math.max(a, b)), g.N) : -1; };
    if (g.ph === 'in' && g.pt > 0.45) g.ph = 'jeu';
    if (g.ph === 'jeu') {
      const a = Math.ceil(g.left); g.left -= dt; const b = Math.ceil(g.left);
      if (b !== a && b <= 5 && b > 0) snd.tone(880, 0.08, { type: 'square', v: 0.05 });
      if (g.left <= 0) { g.left = 0; g.ph = 'temps'; g.pt = 0; say('Temps !', 34, 2); if (g.lv > 2) snd.win(); else snd.tone(520, 0.5, { type: 'triangle', v: 0.14, to: 260 }); env.end(1.4); }
    }
    env.side(Math.ceil(g.left) + ' s', g.left <= 10);
    for (const s of g.slots) if (s) s.sq = Math.max(0, s.sq - dt * 5);
    if (!end) for (const p of g.piles) {
      p.t += dt; p.no = Math.max(0, p.no - dt * 3); p.hop = Math.max(0, p.hop - dt * 5); p.seen = Math.min(1, p.seen + dt * 4);
      if (!p.out.length) { const b = lift(p.q.slice(p.d)); p.b += (b - p.b) * Math.min(1, dt * 11); }
      if (p.out.length) { const i = cross(p.u, vit * FLY); if (i >= 0 && !g.slots[i]) launch(p, i); }
    }
    for (const d of g.docks) {
      d.t += dt; d.sq = Math.max(0, d.sq - dt * 7);
      if (d.ph === 'in' && d.t > 0.24) { d.ph = 'ok'; d.sq = 0.8; }
      else if (d.ph === 'full' && d.t > 0.2) leave(d);
      if (d.ph === 'ok' && d.due < d.q[d.k].n && !end) { const i = cross(d.u, 0), s = g.slots[i]; if (s?.on && s.c === d.q[d.k].c) grab(d, i); }
    }
    let j = 0; for (const f of g.fly) { f.t += dt / FLY; if (f.t < 1) g.fly[j++] = f; else landed(f); } g.fly.length = j;
    for (const s of g.ships) { s.t += dt; s.v -= dt * 900; s.y += s.v * dt; s.x += s.w * dt; } g.ships = g.ships.filter(s => s.y > view.y0 - 80);
    for (const q of g.junk) { q.vy += 520 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.w * dt; q.s += q.z * dt; }
    g.free = count();
    // Bloqué : plus rien ne bouge et aucune pile ne rentre.
    const fin = g.ph === 'bloc' || g.ph === 'boum', bad = fin || (g.ph === 'jeu' && g.hot);
    g.fear += ((bad ? 1 : 0) - g.fear) * Math.min(1, dt * 6);
    g.mad += ((fin ? 1.3 : g.ph !== 'jeu' ? 0 : g.hot ? 0.9 : clamp((1 - g.free / g.N - 0.4) * 0.7, 0, 0.35)) - g.mad) * Math.min(1, dt * 5);   // le rouge est réservé au vrai danger
    if (g.msg && (g.msg.t += dt) > g.msg.life) g.msg = null;
    if (next && g.ph !== 'in') { const v = next.next(); if (v.done) { levels.push(v.value); next = null; } }
    if (g.ph === 'jeu') {
      if (g.hot && Math.floor(g.clock * 2) !== Math.floor((g.clock - dt) * 2)) snd.tone(g.clock % 1 < 0.5 ? 300 : 240, 0.14, { type: 'square', v: 0.035 });
      const live = g.fly.length || g.piles.some(p => p.out.length || (p.q[p.d] && !icy(p.q[p.d]) && p.q[p.d].n <= g.free)) || g.docks.some(d => d.ph === 'in' || d.ph === 'full' || (d.ph === 'ok' && g.slots.some(s => s && s.c === d.q[d.k].c)));
      g.stuck = live ? 0 : g.stuck + dt;
      if (g.stuck > 0.35) { g.ph = 'bloc'; g.pt = 0; const l = g.piles.filter(p => p.q[p.d] && !icy(p.q[p.d])); g.near = l.length ? l.reduce((a, p) => p.q[p.d].n < a.q[a.d].n ? p : a) : null;
        const m = g.near && g.near.q[g.near.d].n - g.free; say('Bloqué !', 32, 9, m ? `Il manquait ${m} place${m > 1 ? 's' : ''}` : 'Tout est gelé'); snd.tone(180, 0.5, { type: 'sawtooth', v: 0.08, to: 90 }); snd.tone(180, 0.7, { type: 'sawtooth', v: 0.06, to: 700, at: 0.9 }); }
    } else if (g.ph === 'bloc' && g.pt > 1.6) boom();
    else if (g.ph === 'out' && g.pt > 1 && g.lv < TABLEAUX - 1) { open(g.lv + 1); say(g.L.say || 'Tableau ' + (g.lv + 1)); snd.noise(0.3, { v: 0.05, f: 500, to: 1500 }); }
  }

  /* ---------- Rendu ---------- */
  let ring = null;
  const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  function backdrop(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0, h = y1 - y0, B = mix(pal.bg, '#8c2440', Math.round(g.fear * 12) / 12 * 0.5);
    c.fillStyle = B; c.fillRect(x0, y0, w, h);
    disc(c, x1 - 30, y0 + h * 0.13, 128, light(B, 0.1)); disc(c, x1 - 74, y0 + h * 0.13 - 40, 20, B); disc(c, x1 - 20, y0 + h * 0.13 + 52, 32, B); disc(c, x1 - 96, y0 + h * 0.13 + 28, 11, B);
    for (const [a, b, r, p] of stars) disc(c, x0 + mod(a * w + t * r * 1.6, w), y0 + b * h * 0.72, r * (0.8 + 0.25 * Math.sin(t * 2 + p)), light(B, 0.6));
    for (const [a, b, l, v] of [[0.1, 0.09, 74, 5], [0.7, 0.2, 52, 8], [0.45, 0.6, 96, 6]]) { const x = x0 + mod(a * w + t * v, w + 200) - 100, y = y0 + b * h; c.fillStyle = light(B, 0.16); c.beginPath(); c.roundRect(x - l / 2, y, l, 9, 4.5); c.roundRect(x - l / 4, y - 7, l * 0.6, 9, 4.5); c.fill(); }
    const px = x0 + mod(t * 7, w + 160) - 80, py = y0 + h * 0.3 + Math.sin(t * 0.5) * 8; disc(c, px, py, 17, dark(B, 0.16)); disc(c, px - 3, py - 3, 13.5, light(B, 0.26));
    c.strokeStyle = light(B, 0.5); c.lineWidth = 3.4; c.beginPath(); c.ellipse(px, py, 29, 7, -0.3, -0.35, Math.PI + 0.35); c.stroke();
    const f = 640 + line() - LINE; c.fillStyle = dark(B, 0.13); c.beginPath(); c.moveTo(x0, y1); c.lineTo(x0, f - 34); c.quadraticCurveTo(x0 + w * 0.22, f - 86, CX, f - 32); c.quadraticCurveTo(x0 + w * 0.8, f + 10, x1, f - 58); c.lineTo(x1, y1); c.fill();
    c.fillStyle = dark(B, 0.24); c.beginPath(); c.moveTo(x0, y1); c.lineTo(x0, f + 6); c.quadraticCurveTo(CX, f - 26, x1, f + 6); c.lineTo(x1, y1); c.fill();
    for (const [a, b, r] of [[0.08, 62, 20], [0.9, 78, 26], [0.52, 96, 15], [0.3, 124, 24], [0.72, 138, 12], [0.97, 34, 9]]) { const x = x0 + a * w, y = f + b; c.fillStyle = dark(B, 0.34); c.beginPath(); c.ellipse(x, y, r, r * 0.42, 0, 0, TAU); c.fill(); c.fillStyle = dark(B, 0.16); c.beginPath(); c.ellipse(x + 1, y + r * 0.16, r * 0.84, r * 0.3, 0, 0, TAU); c.fill(); }
  }
  function track(c) {
    const hot = g.ph === 'bloc' || (g.ph === 'jeu' && g.hot), on = g.clock % 0.5 < 0.25, rim = hot ? on ? '#ffffff' : INK : CREAM, line = (dy, w, col) => { c.save(); c.translate(0, dy); c.lineWidth = w; c.strokeStyle = col; c.stroke(ring); c.restore(); };
    line(17, 50, 'rgba(20,10,46,.17)'); if (hot) line(4, 66, on ? INK : '#ffffff'); line(9, 48, hot ? dark(rim, 0.4) : edge(rim)); line(0, 48, rim); line(1, 38, '#3d1232'); line(3, 34, mix('#5c1d42', RED, clamp(g.mad, 0, 1) * 0.45));
    const k = g.ph === 'in' && g.lv ? ease(clamp(g.pt / 0.4, 0, 1)) : 1;
    for (let i = 0; i < g.N; i++) {
      const u = (i + g.P) / g.N, a = at(u), s = g.slots[i]; if (s?.on) continue;
      const b = at(u + 0.004 * g.rot), an = Math.atan2(b[1] - a[1], b[0] - a[0]);
      c.fillStyle = g.no > 0.4 ? '#ffffff' : '#34102c'; c.beginPath(); c.ellipse(a[0], a[1] + 1, 14 * k, 11 * k, 0, 0, TAU); c.fill();
      c.save(); c.translate(a[0], a[1] + 1.5); c.scale(1, 0.8); c.rotate(an); c.strokeStyle = '#a5527a'; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-2.5, -4.5 * k); c.lineTo(3 * k, 0); c.lineTo(-2.5, 4.5 * k); c.stroke(); c.restore();
    }
  }
  const heat = () => clamp(g.mad, 0, 1);
  function planet(c, t) {                // au creux de l'anneau, à moitié cachée par la piste
    const m = heat(), y = 383;
    c.save(); c.clip(ring); c.fillStyle = dark(pal.bg, 0.2); c.fillRect(0, 200, 400, 300); disc(c, 96, 330, 13, dark(pal.bg, 0.27)); disc(c, 312, 344, 9, dark(pal.bg, 0.27)); disc(c, 286, 306, 5, dark(pal.bg, 0.27)); disc(c, 122, 356, 5, dark(pal.bg, 0.27)); c.restore();
    const land = mix(pal.land, '#ff9a4a', m), sea = mix('#f2b65c', RED, m);
    disc(c, CX, y, 75, mix(land, '#a03c3c', 0.45)); c.save(); c.beginPath(); c.arc(CX, y, 75, 0, TAU); c.clip(); disc(c, CX - 7, y - 7, 75, land);
    for (const [a, b, q] of [[-52, -16, 14], [44, -40, 17], [62, -4, 11], [-34, -52, 7]]) { c.fillStyle = sea; c.beginPath(); c.ellipse(CX + a, y + b, q, q * 0.72, 0.2, 0, TAU); c.fill(); } c.restore();
  }
  function core(c, t) {                  // Octave, gardien de l'anneau, tient le compte des places libres
    const m = heat(), big = g.ph === 'boum' ? 1 + back(clamp(g.pt / 0.25, 0, 1)) * 0.7 : 1, j = m > 0.55 ? Math.sin(t * 70) * (m - 0.4) * 4 : 0;
    c.save(); c.translate(CX + j, 306 - Math.abs(Math.sin(g.joy * 9)) * 9 * g.joy); c.scale(0.78 * big, 0.78 * big);
    const mood = m > 0.7 ? 'effort' : g.dead && g.ph === 'jeu' && g.joy < 0.35 ? 'grogne' : 'content';   // il grimace dès que le tableau est condamné
    octave(c, { t: t * (1 + m), mood, look: g.look, col: mix('#ff7fa0', '#d3122f', m), arms: i => { const s = i < 3 ? -1 : 1, k = i % 3; if (k === 0) return [s * 40, 62]; const up = Math.max(g.ph === 'out' || g.ph === 'boum' ? 1 : 0, m > 0.7 ? 0.8 : 0, g.joy); return [s * (44 + k * 17), lerp(44 - k * 4 + Math.sin(t * 2.4 + i) * 2, -14 - k * 10 + Math.sin(t * 16 + i) * 6, clamp(up, 0, 1))]; } });
    c.restore();
    if (g.ph === 'boum') return;
    const w = g.no > 0 ? Math.sin(g.no * 40) * 5 * g.no : 0, no = g.no > 0, low = no || g.hot || g.ph === 'bloc';
    c.save(); c.translate(CX + w + j, 369); c.fillStyle = low ? dark(RED, 0.45) : edge(CREAM); c.beginPath(); c.roundRect(-35, -18, 70, 44, 10); c.fill(); c.fillStyle = low ? RED : '#fff8ee'; c.beginPath(); c.roundRect(-35, -20, 70, 42, 10); c.fill();
    label(c, Math.max(0, g.free), 0, -5, 23, low ? '#ffffff' : INK, null); label(c, no ? 'trop peu' : g.free > 1 ? 'places' : 'place', 0, 12.5, 10.5, low ? '#ffffff' : '#7a3b46', null); c.restore();
    for (const s of [-1, 1]) disc(c, CX + s * 33 + w + j, 356, 5.5, mix('#ffb0c2', '#ef4a5c', m));
  }
  function dock(c, d, t) {
    const x = d.x, s = d.q[d.k], n = d.q[d.k + 1], coming = d.ph === 'in' ? clamp(d.t / 0.24, 0, 1) : 1;
    c.fillStyle = edge(CREAM); c.beginPath(); c.roundRect(x - 40, 194, 80, 17, 7); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.roundRect(x - 40, 192, 80, 13, 6.5); c.fill();
    if (!s) { c.strokeStyle = '#16b364'; c.lineWidth = 9; c.lineCap = c.lineJoin = 'round'; const k = back(clamp(d.t * 3 - 1, 0, 1)); c.save(); c.translate(x, 160); c.scale(k, k); disc(c, 0, 3, 23, edge(CREAM, 0.35)); disc(c, 0, 0, 23, CREAM); c.strokeStyle = '#16b364'; c.lineWidth = 7; c.beginPath(); c.moveTo(-9, 1); c.lineTo(-2, 8); c.lineTo(10, -7); c.stroke(); c.restore(); return; }
    // La file : la suivante attend derrière, les autres en pastilles.
    if (n) { const k = d.ph === 'in' ? ease(coming) : 1, y = 92 - (1 - k) * 22, col = COL[n.c], wide = 25; c.globalAlpha = k;
      c.fillStyle = edge(col, 0.4); c.beginPath(); c.moveTo(x - wide, y + 20); c.lineTo(x - wide, y); c.bezierCurveTo(x - wide, y - 34, x + wide, y - 34, x + wide, y); c.lineTo(x + wide, y + 20); c.fill();
      c.fillStyle = mix(col, pal.bg, 0.12); c.beginPath(); c.moveTo(x - wide + 3, y + 20); c.lineTo(x - wide + 3, y); c.bezierCurveTo(x - wide + 3, y - 30, x + wide - 3, y - 30, x + wide - 3, y); c.lineTo(x + wide - 3, y + 20); c.fill();
      symbol(c, n.c, x - 9, y - 6, 6.5, inkOf(n.c)); label(c, n.n, x + 9, y - 5, 14, inkOf(n.c), null); c.globalAlpha = 1;
      for (let k = d.k + 2; k < d.q.length; k++) { const q = d.q[k], yy = y - 4 - (k - d.k - 2) * 19; disc(c, x + 36, yy + 1.5, 8.5, edge(COL[q.c], 0.45)); disc(c, x + 36, yy, 8.5, COL[q.c]); symbol(c, q.c, x + 36, yy, 4.6, inkOf(q.c)); } }
    const shake = d.ph === 'full' ? Math.sin(t * 90) * 2.5 * clamp(d.t * 5, 0, 1) : 0, k = back(coming), y = lerp(110, 196, coming > 0 ? k : 0), sc = lerp(0.6, 1, coming);
    if (coming < 1) { c.save(); c.translate(x, y); c.scale(sc, sc); shuttle(c, 0, 0, s, 0, t); c.restore(); } else shuttle(c, x + shake, 196, s, d.got, t, { sq: d.sq, fire: d.ph === 'full' ? 0.4 * d.t / 0.2 : 0 });
  }
  function ice(c, p, j, x0, y0, w, h, n) {
    c.fillStyle = 'rgba(170,234,250,.42)'; c.beginPath(); c.roundRect(x0, y0, w, h, 8); c.fill(); c.strokeStyle = '#e4fbff'; c.lineWidth = 3; c.stroke();
    c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0 + 9, y0 + h - 12); c.lineTo(x0 + 9, y0 + 11); c.lineTo(x0 + 14, y0 + 8); c.stroke();
    const cx = x0 + w - 22, cy = y0 + h / 2; c.fillStyle = '#14607e'; c.beginPath(); c.roundRect(cx - 22, cy - 11, 44, 22, 11); c.fill(); label(c, n, cx - 9, cy + 1, 14, '#ffffff', null);
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(cx + 9, cy - 9); c.quadraticCurveTo(cx + 15, cy - 4, cx + 13, cy + 2); c.lineTo(cx + 17, cy + 7); c.lineTo(cx + 12, cy + 5.5); c.lineTo(cx + 9, cy + 9); c.lineTo(cx + 6, cy + 5.5); c.lineTo(cx + 1, cy + 7); c.lineTo(cx + 5, cy + 2); c.quadraticCurveTo(cx + 3, cy - 4, cx + 9, cy - 9); c.fill();
  }
  function pile(c, p, n) {
    const k = clamp(p.t / 0.4, 0, 1), fall = p.t < 0 ? -400 : -(1 - ease(k)) * 260, wob = p.no ? Math.sin(p.no * 30) * 6 * p.no : 0; if (p.t < 0 && g.lv) return;
    const dy = g.lv ? fall : 0, C = g.cw, half = C * 1.5 + 3, top0 = C * 1.107, B = p.b, F = FLOOR + 14 + line() - LINE, lit = g.near === p && g.pt % 0.36 < 0.18 && g.ph === 'bloc';
    c.fillStyle = dark(pal.bg, 0.42); c.beginPath(); c.ellipse(p.x, F, 27, 8, 0, 0, TAU); c.fill();
    if (B < F - 14) {                      // vérin télescopique
      const m = lerp(F, B, 0.52); for (const [a, b, w] of [[B, F, 11], [m, F, 17]]) { c.fillStyle = '#a04a48'; c.beginPath(); c.roundRect(p.x - w, a, w * 2, b - a, 4); c.fill(); c.fillStyle = '#d98d7c'; c.beginPath(); c.roundRect(p.x - w, a, w * 0.9, b - a, 4); c.fill(); }
      c.fillStyle = '#7c3040'; c.beginPath(); c.roundRect(p.x - 21, m - 2, 42, 9, 4); c.fill(); c.beginPath(); c.roundRect(p.x - 23, F - 12, 46, 14, 5); c.fill();
    }
    if (lit) { c.fillStyle = '#ffffff'; const y = B - high(p.q.slice(p.d)) - 8; c.beginPath(); c.roundRect(p.x - half - 5, y, half * 2 + 10, cells(p, p.d).at(-1)[1] - y + 5, 12); c.fill(); }
    c.fillStyle = edge(CREAM); c.beginPath(); c.roundRect(p.x - half - 1, B - 2, half * 2 + 2, 16, 7); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.roundRect(p.x - half - 1, B - 5, half * 2 + 2, 12, 6); c.fill();
    c.save(); c.translate(wob, dy);
    for (let j = p.q.length - 1; j >= p.d; j--) {
      const s = p.q[j], top = j === p.d, l = cells(p, j), cold = icy(s), hid = s.hide && !(top && p.seen > 0.5), pop = top && s.hide ? Math.abs(p.seen * 2 - 1) : 1, rise = top ? p.hop * 3 : 0, yb = l.at(-1)[1], yt = l[0][1];
      for (let i = l.length - 1; i >= 0; i--) cube(c, hid ? SP.q : (top ? SP.on : SP.dim)[s.c], l[i][0], l[i][1] - rise, C, 0, pop, 1);
      if (j > p.d) { c.fillStyle = dark(pal.bg, 0.55); c.beginPath(); c.roundRect(p.x - half + 1, yt - top0 - 3.6, half * 2 - 2, 4.5, 2); c.fill(); }
      if (cold) ice(c, p, j, p.x - half, yt - top0 - 1, half * 2, yb - yt + top0 + 3, s.ice - g.gone);
      if (top && !cold) { const no = s.n > g.free, x = p.x + (s.n % 3 === 1 ? C : C * 1.45), y = yt - top0 + 1, R = 12 + 5 * p.no + (lit ? 4 : 0); disc(c, x, y + 2, R, dark(no ? RED : '#ffffff', 0.45)); disc(c, x, y, R, no ? RED : '#ffffff'); label(c, s.n, x, y + 0.5, R + 1, no ? '#ffffff' : INK, null); }
    }
    for (const q of p.out) cube(c, SP.on[q.c], q.x, q.y - 5 - p.hop * 5, C);
    if (g.keys) label(c, n + 1, p.x, B + 2, 13, INK, null);
    c.restore();
  }
  function draw(c, t) {
    if (!SP) sprites();
    backdrop(c, t);
    if (!ring) { ring = new Path2D(); PATH.forEach(p => ring.lineTo(p[0], p[1])); ring.closePath(); }
    planet(c, t); track(c); core(c, t);
    for (const d of g.docks) dock(c, d, t);
    for (const s of g.ships) shuttle(c, s.x, s.y, s.s, s.s.n, t, { fire: 1 + Math.min(1, s.t * 2) });
    const on = []; g.slots.forEach((s, i) => { if (s?.on) { const a = at((i + g.P) / g.N); on.push([a[1], a[0], s]); } }); on.sort((a, b) => a[0] - b[0]);
    for (const [y, x, s] of on) cube(c, s.rock ? SP.rock : SP.on[s.c], x, y + 8, s.rock ? 32 : 28, 0, 1 + s.sq * 0.25, 1 - s.sq * 0.32);
    if (g.L.rock && g.gone < g.L.rock.at) for (const [y, x, s] of on) if (s.rock) label(c, g.L.rock.at - g.gone, x - 1, y - 3, 14);
    g.piles.forEach((p, i) => pile(c, p, i));
    for (const f of g.fly) { const u = clamp(f.t, 0, 1), s = lerp(f.s0, f.s1, u); cube(c, SP.on[f.c], lerp(f.x0, f.x1, u), lerp(f.y0, f.y1, u) - Math.sin(u * Math.PI) * f.h, s * (1 + Math.sin(u * Math.PI) * 0.18), (f.spin * u * TAU / 4) % (TAU / 4) || 0.001); }
    for (const q of g.junk) cube(c, q.sp === 'rock' ? SP.rock : SP.on[q.sp], q.x, q.y, q.s, q.r || 0.001);
    const m = g.msg; if (m) { const k = m.t < 0.18 ? back(m.t / 0.18) : 1; c.globalAlpha = clamp((m.life - m.t) * 4, 0, 1); label(c, m.s, CX, m.sub ? 226 : 238, m.size * k); if (m.sub) label(c, m.sub, CX, 257, 20 * k, '#ffe08a'); c.globalAlpha = 1; }
  }
  open(0);
  return { g, update, draw, hint: [g.piles[0].x, line() + 20],
    down(x, y) { if (y < 450) return; let b = null; for (const p of g.piles) if (Math.abs(p.x - x) <= p.w / 2 + 4 && (!b || Math.abs(p.x - x) < Math.abs(b.x - x))) b = p; if (b) tap(b); },
    key(k) { const p = /^[1-5]$/.test(k) && g.piles[k - 1]; if (p) { g.keys = true; tap(p); } return !!p; } };
}
