// Bouchon : un parking orbital bondé. On tape un vaisseau, il file tout droit dans le sens de sa flèche. Si la voie est prise, ça klaxonne.
import { TAU, clamp, lerp, ease, back, light, dark, mix, nf, rng, label } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#1b1035', CREAM = '#ffe9f6', RED = '#f0284a', GOLD = '#ffd23f', COL = ['#ffc71f', '#ff5a5f', '#35cdfa', '#ff8a2b', '#2fe0a8', '#ff8ed2', '#a9e63a'];
const CX = 200, CY = 374, LANE = 30, TIME = 75, TOP = 10, CASC = [1, 2, 4, 8], AIM = 3.2, hold = m => Math.max(0.58, 2.5 - 0.14 * m), DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], mod = (a, n) => (a % n + n) % n;

/* ---------- Parkings ----------
   Générés à rebours : chaque vaisseau posé a la voie libre parmi ceux déjà là. Donc, quel que soit l'ordre des départs, le dernier posé
   parmi ceux qui restent peut toujours sortir. Seuls les premiers posés peuvent dépendre de la barrière, ouverte quand il ne reste qu'eux.
   Les plaques tournent ensemble : il existe toujours un quart de tour qui libère quelqu'un, et elles tournent seules si tout est coincé. */
const PLAN = [ // colonnes, rangées, longueurs (6 = camion de 2 sur 3, 9 = limousine), libres visés en moyenne, nouveautés
  { C: 4, R: 5, z: [3, 2, 2, 2, 1, 2], free: 3, aim: 2.2 },
  { C: 5, R: 6, z: [6, 2, 3, 2, 2, 2, 1, 1], free: 2.6, say: 'Poids lourd !' },
  { C: 6, R: 7, z: [2, 9, 3, 2, 6, 2, 2, 2, 1, 1], free: 2.6, need: 5, say: 'Octave est pressé !' },
  { C: 6, R: 7, z: [4, 2, 3, 2, 2, 2, 2, 2, 1, 1], free: 2.5, turn: 3, say: 'Suis les flèches !' },
  { C: 6, R: 7, z: [3, 9, 6, 2, 2, 4, 2, 2, 1, 1], free: 2.5, need: 5, plate: 1, gate: 4, say: 'Barrière !' },
  { C: 6, R: 8, z: [4, 2, 6, 3, 3, 2, 2, 2, 2, 1, 1], free: 2.7, turn: 2, plate: 1, cop: 1, say: 'Police !' },
  { C: 7, R: 10, z: [4, 9, 6, 3, 2, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1], free: 3, need: 8, turn: 2, plate: 2, gate: 11, cop: 1, say: 'Heure de pointe !' },
];
export const PARKINGS = PLAN.length;
const cellsOf = (s, C) => { const o = [], p = s.d & 1; for (let j = 0; j < s.w; j++) for (let k = 0; k < s.n; k++) o.push((s.y - k * DY[s.d] + (p ? 0 : j)) * C + s.x - k * DX[s.d] + (p ? j : 0)); return o; };
// Suit la voie devant un vaisseau. → { out } s'il sort, sinon { by } : vaisseau, 'gate', 'sens' (flèche contraire), 'self' ou 'loop'. k = nombre de cases, turns = virages.
export function trace(L, s, ph = L.ph, left = L.gate ? L.gate.n - L.gone : 0) {
  const { C, R, occ, tile } = L, turns = []; let { x, y, d } = s; const px = d & 1, py = 1 - px;
  for (let k = 1; k < 50; k++) {
    x += DX[d]; y += DY[d];
    if (x < 0 || y < 0 || x >= C || y >= R) { const G = L.gate, a = d & 1 ? x : y, shut = G && left > 0 && G.d === d && a + s.w - 1 >= G.a && a <= G.b; return { out: !shut, by: shut ? 'gate' : null, k, d, x, y, turns, via: !!G && G.d === d && a + s.w - 1 >= G.a && a <= G.b }; }
    for (let j = 0; j < s.w; j++) { const o = occ[(y + j * py) * C + x + j * px]; if (o) return { by: o === s ? 'self' : o, k, d, x, y, turns }; }
    let T = tile[y * C + x]; if (T < 0) continue; if (s.w > 1) return { by: 'self', k, d, x, y, turns };
    if (T > 3) T = (T + ph) & 3; if (T === (d + 2) % 4) return { by: 'sens', k, d, x, y, turns };
    if (T !== d) { d = T; turns.push([k, x, y, d]); }
  }
  return { by: 'loop', k: 49, turns };
}
function deal(R, S) {
  const { C, R: H, z } = S, L = { C, R: H, occ: Array(C * H).fill(null), tile: new Int8Array(C * H).fill(-1), gate: null, ships: [], ph: 0, gone: 0, vip: null }, nt = (S.turn || 0) + (S.plate || 0), seen = [];
  for (let i = 0, k = 0; i < nt && k < 200; k++) {
    const x = R.int(1, C - 2), y = R.int(1, H - 2); if (seen.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 3 || (nt < 4 && a === x))) continue;
    seen.push([x, y]); L.tile[y * C + x] = i < (S.plate || 0) ? 4 + R.int(0, 3) : R.int(0, 3); i++;
  }
  if (seen.length < nt) return null;
  if (S.gate) { const d = R.int(0, 3), m = d & 1 ? C : H, w = Math.ceil(m * 0.6), a = R.int(0, m - w); L.gate = { d, a, b: a + w - 1, n: S.gate }; }
  const flow = new Int16Array(C * H), phs = S.plate ? [0, 1, 2, 3] : [0];
  for (let i = 0; i < z.length; i++) {
    const q = z[i], w = q === 6 ? 2 : 1, n = q === 6 || q === 9 ? 3 : q; let best = null, bv = -1e9;
    for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) for (let d = 0; d < 4; d++) {
      const s = { x, y, d, n, w }, bx = x - (n - 1) * DX[d], by = y - (n - 1) * DY[d]; if (bx < 0 || by < 0 || bx >= C || by >= H || (w > 1 && (d & 1 ? x + 1 >= C : y + 1 >= H))) continue;
      const cs = cellsOf(s, C); if (cs.some(c => L.occ[c] || L.tile[c] >= 0)) continue;
      let t = null, bad = false;
      for (const c of cs) L.occ[c] = s;
      for (const p of phs) { const r = trace(L, s, p, 0); if (r.by === 'loop' || r.by === 'self') bad = true; else if (r.out && !(r.via && i >= z.length - S.gate) && !(q === 9 && r.turns.length)) t = t || r; }
      for (const c of cs) L.occ[c] = null;
      if (bad || !t) continue;
      let v = R() * 2.4 + Math.min(t.k, 7) * (0.55 - i / z.length * 0.5) + t.turns.length * 2.2 + (t.via ? 1.5 : 0), f = 0, nb = 0;
      for (const c of cs) { f = Math.max(f, flow[c]); const a = c % C, b = (c - a) / C; nb += (a ? !!L.occ[c - 1] : 0.5) + (a < C - 1 ? !!L.occ[c + 1] : 0.5) + (b ? !!L.occ[c - C] : 0.5) + (b < H - 1 ? !!L.occ[c + C] : 0.5); }
      v += Math.min(f, 3) * 1.6 + nb * 0.5 / cs.length; if (v > bv) { bv = v; best = { s, cs }; }
    }
    if (!best) return null;
    const s = { ...best.s, kind: q, id: i }; for (const c of best.cs) L.occ[c] = s; L.ships.push(s); if (q === 9) L.vip = s;
    flow.fill(0); for (const o of L.ships) { const r = trace(L, o, 0, 0); if (!r.out) continue; let { x, y, d } = o; for (let k = 1; k < r.k; k++) { x += DX[d]; y += DY[d]; flow[y * C + x]++; const e = r.turns.find(e => e[0] === k); if (e) d = e[3]; } }
  }
  return L;
}
// Vaisseaux à faire partir avant de libérer `s` (plaques à l'arrêt).
export function blockers(L, s, set = new Set()) { const occ = L.occ.slice(); for (let k = 0; k < 40; k++) { const r = trace(L, s, L.ph, 0); if (r.out || typeof r.by === 'string') break; const b = r.by; if (!set.has(b)) { set.add(b); blockers(L, b, set); } L.occ = L.occ.map(o => o === b ? null : o); } L.occ = occ; return set; }
// La cascade : un vaisseau libéré par le départ précédent rapporte ×2, le suivant ×4, puis ×8. C'est elle qui donne de la valeur à l'ordre.
const spin = L => L.tile.some(v => v > 3), able = (L, l = L.ships) => l.filter(s => trace(L, s).out);
export function start(L, ships = L.ships, fresh = [], c = 0) { const M = { ...L, ships, fresh, c, v: 0, turns: spin(L) }; M.free = able(M); return M; }
export function after(L, s) {            // le parking une fois `s` parti (v : total des cascades)
  const M = { ...L, occ: L.occ.map(o => o === s ? null : o), gone: L.gone + 1, ph: L.turns ? L.ph + 1 & 3 : L.ph, ships: L.ships.filter(o => o !== s), c: L.fresh.includes(s) ? Math.min(CASC.length - 1, L.c + 1) : 0 };
  M.v = L.v + CASC[M.c]; M.free = able(M); for (let k = 0; k < 4 && M.ships.length && !M.free.length; k++) { M.ph = M.ph + 1 & 3; M.free = able(M); }
  M.fresh = M.free.filter(o => !L.free.includes(o)); return M;
}
export function best(L, w = 8) {         // recherche en faisceau : le premier départ du meilleur ordre trouvé, et ce que cet ordre rapporte en cascades
  const q = b => b.v + (b.fresh.length ? CASC[Math.min(CASC.length - 1, b.c + 1)] / 2 : 0); let B = [L];
  while (B[0].ships.length) { const n = []; for (const b of B) for (const s of b.free) { const e = after(b, s); e.first = b.first || s; e.q = q(e); n.push(e); } if (!n.length) break; B = n.sort((a, b) => b.q - a.q).slice(0, w); }
  return { s: B[0].first, v: B[0].v - L.v };
}
const play = (L, f) => { let n = 0, k = 0; for (L = start(L); L.ships.length; n++) { k += L.free.length; L = f(L, n); } return [L.v / n, k / n]; };
function toVip(L) { let n = 0; const need = blockers(L, L.vip); for (L = start(L); !L.free.includes(L.vip); n++) L = after(L, L.free.find(s => need.has(s)) || L.free[0]); return n; }   // départs avant qu'Octave puisse sortir, barrière comprise
// Un tirage par parking, dérivé de la graine du jour : le même pour tous, quel que soit le moment où il est calculé.
// Générateur : un candidat par pas de simulation pendant le parking précédent, donc aucun à-coup.
// Le tirage gardé est celui où prévoir rapporte le plus par rapport à suivre l'or au hasard, avec un total de cascades voisin d'un jour à l'autre.
const far = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
function* craft(seed, i, tries = 40) {
  const R = rng(seed + i * 0x9e3779b1 >>> 0), S = PLAN[i]; let win = null, bv = 1e9;
  for (let k = 0; k < tries || !win; k++) {
    const L = deal(R, S); yield; if (!L || !able(L).length) continue;
    const need = L.vip ? toVip(L) : 0, top = best(start(L)).v / L.ships.length; yield;
    const pick = q => (M, n) => { const l = M.fresh.length ? M.fresh : M.free; return after(M, l[(n * q + q) % l.length]); };
    let p = L.ships[0]; const [a, open] = play(L, pick(7)), [b] = play(L, M => { p = M.free.reduce((q, o) => far(o, p) < far(q, p) ? o : q); return after(M, p); });   // l'or au hasard, puis le plus proche
    const v = Math.abs(open - S.free) * 0.35 + (L.vip ? Math.abs(need - S.need) * 0.2 : 0) + Math.abs(top - (S.aim || AIM)) - (top - (a + b) / 2) * 1.3;
    if (v < bv) { bv = v; win = L; L.need = need; } yield; yield;
  }
  return Object.assign(win, { say: S.say, cop: !!S.cop });
}
const finish = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
export const parking = (seed, i) => finish(craft(seed, i));

/* ---------- Dessins (repère d'un vaisseau : nez vers +x, une case = 48) ---------- */
const U = 48, disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
let HULL = null;
function hulls() {
  const mk = f => { const p = new Path2D(); f(p); return p; };
  const nose = (a, b, q) => mk(p => { p.moveTo(-a + 7, -b); p.lineTo(a - q, -b); p.quadraticCurveTo(a - q * 0.1, -b * 0.86, a, 0); p.quadraticCurveTo(a - q * 0.1, b * 0.86, a - q, b); p.lineTo(-a + 7, b); p.quadraticCurveTo(-a, b, -a, b - 7); p.lineTo(-a, -b + 7); p.quadraticCurveTo(-a, -b, -a + 7, -b); p.closePath(); });
  const fins = (a, b, l, o) => mk(p => { for (const s of [-1, 1]) { p.moveTo(-a + 2, s * (b - 6)); p.lineTo(-a - 3, s * (b + o)); p.lineTo(-a + l * 0.5, s * (b + o)); p.lineTo(-a + l, s * (b - 4)); p.closePath(); } });
  HULL = { 1: nose(20, 18.5, 17), 2: nose(43, 18.5, 26), 3: nose(67, 19, 18), 4: nose(91, 19, 20), 6: nose(67, 42, 20), 9: nose(68, 17.5, 30) };
  HULL.f = { 1: fins(20, 18, 14, 3.5), 2: fins(43, 18, 24, 4), 3: fins(67, 19, 14, 2.5), 4: fins(91, 19, 14, 2.5), 6: fins(67, 42, 18, 3), 9: fins(68, 17, 34, 5) };
  HULL.a = mk(p => { p.moveTo(-10, -4.2); p.lineTo(0, -4.2); p.lineTo(0, -11); p.lineTo(12.5, 0); p.lineTo(0, 11); p.lineTo(0, 4.2); p.lineTo(-10, 4.2); p.closePath(); });
}
const ARROW = { 1: [8.5, 0.8], 2: [20, 1.02], 3: [42, 1.05], 4: [66, 1.05], 6: [40, 1.75], 9: [45, 1] }, SEAT = { 1: [[-9, 8.6]], 2: [[-13, 11.5]], 3: [[-46, 10], [-21, 10], [6, 11.5]], 4: [[36, 11]], 6: [[8, 0]], 9: [] };
// Tête de Pépin au volant, toujours à l'endroit même si le vaisseau tourne.
function head(c, r, mood, t, lx, ly) {
  disc(c, 0, 1.6, r, '#b9b3dc'); disc(c, 0, 0, r, '#ffffff'); disc(c, r * 0.06, r * 0.06, r * 0.77, INK);
  const e = r * 0.31, x = lx * r * 0.16, y = ly * r * 0.16; c.strokeStyle = c.fillStyle = '#ffffff'; c.lineWidth = r * 0.17; c.lineCap = 'round';
  for (const s of [-1, 1]) {
    const a = s * e + x, k = r * 0.2;
    if (mood === 'ko') { c.beginPath(); c.moveTo(a - k, y - k); c.lineTo(a + k, y + k); c.moveTo(a + k, y - k); c.lineTo(a - k, y + k); c.stroke(); }
    else if (mood === 'joie') { c.beginPath(); c.arc(a, y + k * 0.6, k * 1.05, Math.PI, TAU); c.stroke(); }
    else if (mood === 'peur') { disc(c, a, y, k * 1.45, '#ffffff'); disc(c, a, y, k * 0.5, INK); }
    else { c.beginPath(); c.ellipse(a, y, k * 0.8, Math.sin(t * 1.4) > 0.985 ? 0.6 : k * 1.35, 0, 0, TAU); c.fill(); if (mood === 'fache') { c.strokeStyle = INK; c.lineWidth = r * 0.26; c.beginPath(); c.moveTo(a - s * k * 1.7, y - k * 0.7); c.lineTo(a + s * k * 1.3, y - k * 2.1); c.stroke(); c.strokeStyle = '#ffffff'; } }
  }
}
function flame(c, k, t) { for (const y of k.w > 1 ? [-24, 24] : [-8, 8]) { const l = (k.kind === 1 ? 20 : 32) * (0.8 + 0.25 * Math.sin(t * 70 + y)); c.fillStyle = GOLD; c.beginPath(); c.moveTo(0, y - 6); c.quadraticCurveTo(-l * 0.6, y - 5, -l, y); c.quadraticCurveTo(-l * 0.6, y + 5, 0, y + 6); c.fill(); disc(c, -4, y, 3.4, '#ffffff'); } }
// Vaisseau vu de dessus : ombre, tranche vers le bas de l'écran, dessus. z : altitude, a : angle.
function ship(c, s, x, y, a, sc, { z = 0, mood = 'ok', t = 0, fire = 0, col = s.col, mad = 0, gold = 0 } = {}) {
  const k = s.kind, h = HULL[k], f = HULL.f[k], len = { 1: 20, 2: 43, 3: 67, 4: 91, 6: 67, 9: 68 }[k], vip = k === 9, body = vip ? '#3a1a66' : col, trim = vip ? GOLD : dark(col, 0.32);
  const at = (dx, dy, fn) => { c.save(); c.translate(x + dx * sc, y + dy * sc); c.rotate(a); c.scale(sc, sc); fn(); c.restore(); };
  c.fillStyle = 'rgba(20,10,46,.26)'; at(4 + z * 0.4, 8 + z * 0.8, () => c.fill(h));
  at(0, 4 - z, () => { c.fillStyle = dark(trim, 0.35); c.fill(f); c.fillStyle = dark(body, 0.4); c.fill(h); });
  at(0, -2 - z, () => {
    if (fire) { c.save(); c.translate(-len - 2, 0); flame(c, s, t); c.restore(); }
    c.fillStyle = trim; c.fill(f); c.fillStyle = light(body, vip ? 0.28 : 0.5); c.fill(h);
  });
  at(0.9, -0.7 - z, () => {
    c.fillStyle = body; c.save(); c.scale(0.975, 0.945); c.fill(h); c.restore();
    if (k === 2) { c.fillStyle = light(col, 0.32); c.beginPath(); c.roundRect(-38, -4, 12, 8, 3); c.fill(); }
    if (k === 3) { c.fillStyle = dark(col, 0.22); c.beginPath(); c.roundRect(-60, -13.5, 81, 27, 10); c.fill(); }
    if (k === 4) { c.fillStyle = dark(col, 0.45); c.beginPath(); c.roundRect(18, -19, 5, 38, 1); c.fill(); c.fillStyle = light(col, 0.3); for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-82 + i * 25, -14, 19, 28, 5); c.fill(); } }
    if (k === 6) { c.fillStyle = dark(col, 0.3); c.beginPath(); c.roundRect(-61, -35, 80, 70, 10); c.fill(); }
    if (vip) { c.fillStyle = GOLD; c.fillRect(-60, -14.5, 98, 2.6); c.fillRect(-60, 12, 98, 2.6); disc(c, 63, 0, 3.4, GOLD); }
    const [ax, as] = ARROW[k]; c.save(); c.translate(ax, 0); if (gold) { disc(c, 0, 0, Math.min(16, 12.5 * as) * gold, vip ? GOLD : INK); c.translate(-0.6, 0); c.scale(0.86 * gold, 0.86 * gold); } else c.scale(as, as); c.fillStyle = gold && vip ? INK : gold || vip ? GOLD : dark(col, 0.78); c.fill(HULL.a); c.restore();
  });
  const ca = Math.cos(a), sa = Math.sin(a), put = (u, v, dz, fn) => { c.save(); c.translate(x + (u * ca - v * sa) * sc, y + (u * sa + v * ca - 3 - z - dz) * sc); c.scale(sc, sc); fn(); c.restore(); };
  for (const [u, r] of SEAT[k]) if (r) { put(u, 0, 0, () => disc(c, 0, 1, r + 2.6, dark(col, 0.55))); put(u, 0, 2, () => head(c, r, mood, t + s.id * 1.7 + u, ca, sa)); }
  if (k === 6) put(-21, 0, 0, () => cargo(c, s.load));
  if (vip) { put(-14, 0, 0, () => { c.fillStyle = '#1c0b38'; c.beginPath(); c.ellipse(0, 4, 19, 15, 0, 0, TAU); c.fill(); }); put(-14, 0, 7, () => { c.scale(0.5, 0.5); c.translate(mad ? Math.sin(t * 60) * 3 * mad : 0, 0); octave(c, { t: t * (1 + mad), mood: mood === 'joie' ? 'content' : mad > 0.6 ? 'effort' : 'grogne', look: ca, col: mix('#ff7fa0', '#e0142f', clamp(mad, 0, 1)) }); }); }
}
function cargo(c, k) {                // le chargement des poids lourds
  if (k === 0) { disc(c, 0, 4, 27, '#c2437f'); disc(c, 0, 0, 27, '#ff8fc4'); disc(c, -2, -3, 23, '#ffb3d8'); disc(c, 0, 0, 9, '#7a2350'); ['#ffffff', GOLD, '#35cdfa', '#ff5a5f', '#2fe0a8', '#ffffff', GOLD].forEach((q, i) => { const a = i * 0.9; c.save(); c.translate(Math.cos(a) * 17, Math.sin(a) * 17); c.rotate(a * 2.3); c.fillStyle = q; c.beginPath(); c.roundRect(-3.6, -1.6, 7.2, 3.2, 1.6); c.fill(); c.restore(); }); }
  else if (k === 1) { disc(c, 2, 9, 23, '#c98600'); disc(c, 0, 5, 23, '#ffc71f'); disc(c, -3, 1, 18, '#ffdb5c'); disc(c, 0, -15, 14.5, '#dda000'); disc(c, 0, -17, 14, '#ffd23f'); c.fillStyle = '#ff7a1a'; c.beginPath(); c.ellipse(0, -11, 9, 4.6, 0, 0, TAU); c.fill(); disc(c, -5, -20, 2.5, INK); disc(c, 5, -20, 2.5, INK); }
  else { disc(c, 0, 4, 26, '#0f7a6c'); disc(c, 0, 0, 26, '#2fe0a8'); c.save(); c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.clip(); c.fillStyle = '#d5ffe9'; for (const [a, b, r] of [[-12, -10, 11], [13, 6, 9], [-4, 18, 8], [12, -18, 6]]) { c.beginPath(); c.ellipse(a, b, r, r * 0.7, 0.3, 0, TAU); c.fill(); } c.restore(); c.strokeStyle = CREAM; c.lineWidth = 5; c.beginPath(); c.ellipse(0, 0, 36, 10, -0.35, -0.1, Math.PI + 0.1); c.stroke(); }
}

export function create(env) {
  const { fx, snd, pal, view } = env;
  const g = { lv: -1, L: null, S: 48, ox: 0, oy: 0, ph: 'jeu', pt: 0, clock: 0, left: TIME, score: 0, mult: 1, hold: 0, chain: 0, best: 0, ships: [], old: null, msg: null, crashes: 0, plateT: 1, lastPh: 0, idle: 0, joy: 0, oops: 0, cops: [], gateT: 0, vips: 0, bump: 0, trace, late: 0, casc: 0, gateHit: 0, tileHit: 0, tileAt: -1, lost: null, first: true };
  let next = parking(env.seed, 0);
  const stars = Array.from({ length: 50 }, () => [Math.random(), Math.random(), 0.9 + Math.random() * 1.7, Math.random() * TAU]);
  const say = (s, sub = '', life = 1.3, y = 0) => { g.msg = { s, sub, life, y, t: 0 }; };
  const add = n => { g.score += Math.round(n); env.score(g.score); };
  const honk = (s, at = 0, v = 0.05) => { const f = [392, 330, 294, 0, 165, 0, 349][s.n * s.w % 7] || 220; for (const k of [1, 1.26]) snd.tone(f * k, 0.17, { type: 'square', v: v * 0.6, at }); };
  const booY = () => 686 + clamp((view.y1 - 720) * 0.45, 0, 34);
  const parked = () => g.ships.filter(s => s.st === 'park' || s.st === 'hit');

  function open(i) {
    const L = g.L = next.ships ? next : finish(next); g.lv = i; next = i + 1 < PARKINGS ? craft(env.seed, i + 1) : null;
    const S = g.S = Math.min(62, 330 / L.C, 482 / L.R); g.ox = CX - L.C * S / 2; g.oy = CY - L.R * S / 2;
    const cols = rng(env.seed + i * 31); let last = null;
    g.ships = L.ships; for (const s of g.ships) { const l = COL.filter(q => q !== last); last = s.col = cols.pick(l); Object.assign(s, { st: 'park', load: i % 3, u: 0, v: 0, kx: 0, ky: 0, k: 0, mood: 'ok', moodT: 0, hop: 0, cx: g.ox + (s.x + 0.5 - (s.n - 1) / 2 * DX[s.d] + (s.d & 1 ? (s.w - 1) / 2 : 0)) * S, cy: g.oy + (s.y + 0.5 - (s.n - 1) / 2 * DY[s.d] + (s.d & 1 ? 0 : (s.w - 1) / 2)) * S }); }
    g.ph = i ? 'in' : 'jeu'; g.pt = 0; g.lastPh = 0; g.plateT = 1; g.gateT = 0; g.idle = 0; g.t0 = g.left; g.casc = 0; L.free = able(L); L.fresh = [];
    g.vip = L.vip; if (g.vip) { g.vip.left = g.vip.max = 3.2 + L.need * 1.1; }
    g.cops = L.cop ? [{ q: 0.35, flash: 0 }, { q: 0.85, flash: 0 }] : [];
  }

  /* ----- Départs ----- */
  // Trajet du milieu du vaisseau, case par case, puis tout droit hors de l'écran.
  function route(s, r) {
    const S = g.S, p = [], o = s.d & 1 ? [(s.w - 1) / 2, 0] : [0, (s.w - 1) / 2]; let x = s.x - (s.n - 1) * DX[s.d], y = s.y - (s.n - 1) * DY[s.d], d = s.d;
    for (let k = 0; k < s.n + r.k; k++) { p.push([g.ox + (x + 0.5 + o[0]) * S, g.oy + (y + 0.5 + o[1]) * S]); const e = r.turns.find(e => e[1] === x && e[2] === y && k >= s.n); if (e) d = e[3]; x += DX[d]; y += DY[d]; }
    return { p, d0: s.d, d1: d };
  }
  function on(T, u) { const S = g.S, n = T.p.length - 1, i = Math.floor(u / S); if (u <= 0) return [T.p[0][0] + DX[T.d0] * u, T.p[0][1] + DY[T.d0] * u]; if (i >= n) { const w = u - n * S; return [T.p[n][0] + DX[T.d1] * w, T.p[n][1] + DY[T.d1] * w]; } const f = u / S - i, a = T.p[i], b = T.p[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; }
  function pose(s) {                     // [x, y, angle] à l'écran
    if (!s.T) return [s.cx, s.cy, s.d * TAU / 4];
    const S = g.S, a = on(s.T, s.u - 0.3 * S), b = on(s.T, s.u + (s.n - 1 + 0.3) * S); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0])];
  }
  // Ceux qui viennent d'être libérés : flèche d'or et petit saut.
  function refresh(keep) { const L = g.L, l = able(L, parked()); L.fresh = l.filter(o => keep && L.fresh.includes(o) || !L.free.includes(o)); for (const o of l) if (!L.free.includes(o)) { o.jump = 1; o.wait = 0.1; o.mood = 'joie'; o.moodT = 1; } L.free = l; }
  const commit = s => { const L = g.L; L.occ = L.occ.map(o => o === s ? null : o); L.gone++; refresh(); if (L.gate && L.gone === L.gate.n) { g.gateT = 0.001; snd.tone(300, 0.5, { type: 'triangle', v: 0.1, to: 900 }); const [x, y] = gatePos(); fx.burst(x, y, [GOLD, '#ffffff'], 16, { sp: 200 }); } };
  function go(s) {
    let r = trace(g.L, s); if (!r.out && g.plateT < 0.16) { const q = trace(g.L, s, g.lastPh); if (q.out) r = q; }   // une plaque qui vient de tourner ne piège personne
    s.T = route(s, r); s.u = 0; s.v = 200; s.k = r.k; s.r = r; s.hop = 1; s.at = g.clock; snd.noise(0.16, { v: 0.06, f: 500, to: 1500 }); snd.tone(190, 0.14, { type: 'triangle', v: 0.08, to: 420 }); env.vib(8);
    if (r.out) { s.st = 'go'; s.exit = on(s.T, (s.n - 1 + r.k - 0.5) * g.S + LANE / 2); const c = g.L.fresh.includes(s) ? Math.min(CASC.length - 1, g.casc + 1) : 0; s.casc = g.casc = c; commit(s); }
    else { s.st = 'hit'; s.stop = Math.max(5, (r.k - 1) * g.S + (r.by === 'gate' ? 0.06 : r.by === 'sens' ? 0.2 : 0.13) * g.S); s.back = 0; }
  }
  function drop() {                      // la série se brise, et ça s'entend d'autant plus qu'elle était haute
    if (g.mult > 1) { g.lost = { m: g.mult, t: 0 }; fx.burst(144, booY() + 5, [GOLD, RED], 4 + g.mult, { sp: 170, r: 4, up: 60 }); for (let i = 0; i < g.mult / 2; i++) snd.note(g.mult - i * 2, { d: 0.12, at: 0.12 + i * 0.06, v: 0.07 }); }
    g.mult = 1; g.hold = 0; g.chain = 0; g.casc = 0;
  }
  function penalty(s, x, y, sec) {
    g.left = Math.max(0.01, g.left - sec); drop(); g.oops = 1; g.crashes++;
    fx.text(clamp(346, 0, view.x1 - 40), view.y0 + 100, `-${sec} s`, '#ffb3bd', 24, 1.1); env.vib([20, 30, 40]);
  }
  function crash(s) {
    const [x, y, a] = pose(s), S = g.S, fxn = x + Math.cos(a) * s.n * S / 2, fyn = y + Math.sin(a) * s.n * S / 2, b = s.r.by, dx = Math.cos(a), dy = Math.sin(a);
    s.back = 0.001; s.mood = 'ko'; s.moodT = 1; penalty(s, fxn, fyn, 2); fx.freeze(0.05); fx.shake(b.w > 1 ? 11 : 7); snd.thud(0.36); honk(s, 0.05, 0.07);
    fx.burst(fxn, fyn, [GOLD, '#ffffff', s.col || GOLD], 14, { sp: 230, r: 5 }); fx.ring(fxn, fyn, '#ffffff', 6, 34, 0.25, 7);
    if (b === 'gate') g.gateHit = 1; else if (b === 'sens') { g.tileHit = 1; g.tileAt = s.r.y * g.L.C + s.r.x; }
    if (b.w) { b.kx = dx * 9; b.ky = dy * 9; b.k = 1; b.lit = 1; b.mood = 'fache'; b.moodT = 1.6; honk(b, 0.24, 0.07); fx.text(clamp(b.cx, 50, 350), b.cy - 12, ['Tut !', 'Pouet !', 'Hé !', 'Tuuut !'][g.crashes % 4], GOLD, 19, 0.9); }
    for (const o of parked()) { const q = Math.hypot(o.cx - fxn, o.cy - fyn); if (o !== s && o !== b && q < S * 3.2) { o.mood = 'fache'; o.moodT = 1.2; o.wait = q / 700; o.jump = 1; } }   // la vague de râleurs
  }
  function left(s) {                     // il a franchi la route : points
    s.done = true;
    g.mult = g.hold > 0 ? Math.min(TOP, g.mult + 1) : g.mult; g.hold = hold(g.mult); g.chain++; g.best = Math.max(g.best, g.mult); g.joy = 1; g.bump = 1;
    if (s.casc && g.first) { g.first = false; say('Cascade !', 'Suis la flèche d’or', 1.6); }
    const vip = s === g.vip, pts = (10 + g.lv * 2) * g.mult * CASC[s.casc], [x, y] = s.exit; add(pts); snd.note(Math.min(g.chain, 13) + s.casc, { d: 0.18 }); if (s.casc) snd.note(Math.min(g.chain, 13) + s.casc + 2, { d: 0.3, at: 0.06, v: 0.06 + s.casc * 0.015 });
    if (!vip) { const d = s.T.d1, w = 17 + nf(pts).length * 4.6; if (d & 1) fx.text(clamp(x, w + 6, 394 - w), y + (d === 1 ? 32 : 6), '+' + nf(pts), s.casc ? GOLD : '#ffffff', 16, 0.6); else fx.text(clamp(x + DX[d] * 14, view.x0 + w - 8, view.x1 - w + 8), y + 14, '+' + nf(pts), s.casc ? GOLD : '#ffffff', 13, 0.45); } fx.burst(x, y, s.casc ? [GOLD, '#ffffff'] : [light(s.col, 0.5), '#ffffff'], 6 + s.casc * 5, { sp: 120 + s.casc * 50, r: 5, g: 0, life: 0.4 });
    if (vip) { g.vips++; env.feat?.(); const b = 600 + 200 * g.lv + Math.round(s.left * 200); add(b); fx.text(clamp(x, 105, 295), clamp(y, 150, 600) - 24, 'VIP +' + nf(b + pts), GOLD, 27, 1.3); for (let i = 0; i < 3; i++) fx.burst(clamp(x, 30, 370), clamp(y, 120, 640), [GOLD, '#fff3c4', '#f5a300'], 14, { sp: 260 + i * 70, r: 6, g: 420, up: 140, life: 1 }); snd.good(); fx.shake(5); }
    if (spin(g.L)) turn();
  }
  function turn() { g.lastPh = g.L.ph; g.L.ph = g.L.ph + 1 & 3; g.L.spin = (g.L.spin || 0) + 1; g.plateT = 0; g.idle = 0; refresh(true); snd.tone(700, 0.05, { type: 'square', v: 0.025, to: 500 }); }
  function ram(s) {                      // Octave en a assez : il fonce dans le tas
    const occ = g.L.occ; g.L.occ = occ.map(() => null); const gate = g.L.gate, tile = g.L.tile; g.L.gate = null; g.L.tile = tile.map(() => -1); const r = trace(g.L, s); g.L.occ = occ; g.L.gate = gate; g.L.tile = tile;
    s.T = route(s, r); s.r = r; s.k = r.k; s.u = 0; s.v = 60; s.st = 'ram'; s.exit = on(s.T, (s.n - 0.5 + r.k) * g.S); s.back = 0; commit(s); g.late++; drop();
    say('Octave s’impatiente !', '', 1.2, 108); snd.tone(120, 0.7, { type: 'sawtooth', v: 0.1, to: 420 }); honk({ n: 4, w: 1 }, 0.1, 0.12); honk({ n: 4, w: 1 }, 0.35, 0.12);
  }
  function eject(o, s) { const [x, y, a] = pose(o); Object.assign(o, { st: 'fly', fx: x, fy: y, fa: a, vx: DX[s.d] * 170 + (Math.random() - 0.5) * 420, vy: DY[s.d] * 170 - 260 - Math.random() * 160, va: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 6), z: 0, mood: 'peur', moodT: 9 }); commit(o); fx.burst(x, y, [GOLD, '#ffffff', o.col], 12, { sp: 260, r: 6 }); fx.shake(9); snd.thud(0.34); honk(o, 0.03, 0.05); }

  function clear() {
    const last = g.lv === PARKINGS - 1, close = !last && g.left < 2, fast = Math.max(0, Math.round((g.L.ships.length * 1.1 - (g.t0 - g.left)) * 12)), pts = 60 + 60 * g.lv + fast * (1 + g.lv * 0.25);
    g.ph = 'out'; g.pt = 0; add(pts); say(last ? 'Route libre !' : close ? 'Juste à temps !' : fast > 20 ? 'Net et vite !' : 'Parking vide !', '+' + nf(pts), last || close ? 2 : 0.75, CY - 14); g.joy = 1.4; snd.win(); fx.freeze(0.04); env.vib([20, 40, 30]);
    for (let i = 0; i < 5; i++) fx.burst(CX + (i - 2) * 56, CY + 40, COL, 12, { sp: 320, r: 5.5, g: 440, up: 190, life: 1.1 });
    if (last || close) { g.end = true; add(Math.round(g.left * 60)); env.end(1.6); }
  }
  function timeUp() {                    // la fourrière embarque tout le monde
    g.ph = 'fin'; g.pt = 0; const n = parked().length; for (const s of parked()) { s.mood = 'peur'; s.moodT = 9; }
    say('Fourrière !', `Encore ${n} vaisseau${n > 1 ? 'x' : ''} coincé${n > 1 ? 's' : ''}`, 3, 0); env.end(1.6); if (g.lv > 2) snd.win(); else snd.tone(520, 0.5, { type: 'triangle', v: 0.14, to: 260 }); snd.tone(90, 1.5, { type: 'sawtooth', v: 0.06, to: 200 });
  }

  /* ----- Police : elle fait le tour du parking ----- */
  const lap = q => { const S = g.S, w = g.L.C * S + LANE, h = g.L.R * S + LANE, x = g.ox - LANE / 2, y = g.oy - LANE / 2; q = mod(q, 1) * 2 * (w + h); return q < w ? [x + q, y, 0] : q < w + h ? [x + w, y + q - w, 1] : q < 2 * w + h ? [x + w - (q - w - h), y + h, 2] : [x, y + h - (q - 2 * w - h), 3]; };
  const near = (p, s) => Math.hypot(p[0] - s.exit[0], p[1] - s.exit[1]), reach = s => g.S * (0.52 + (s.w - 1) * 0.5);
  function patrol(c, dt) {
    const len = 2 * ((g.L.C + g.L.R) * g.S + 2 * LANE), q = c.q + 84 * dt / len, a = lap(c.q), b = lap(q); c.flash = Math.max(0, c.flash - dt);
    if (c.flash > 0.2) return;
    for (const s of g.ships) if (s.st === 'go' && !s.gone && s.u < (s.n + s.k) * g.S + s.n * g.S) { const d = near(a, s), e = near(b, s); if (e < d && e < reach(s) + 12 && d >= reach(s)) return; }   // elle laisse passer
    c.q = q;
  }
  g.busy = s => { if (!g.cops.length) return false; const r = trace(g.L, s); if (!r.out) return false; const T = route(s, r), e = on(T, (s.n - 1 + r.k - 0.5) * g.S + LANE / 2); return g.cops.some(k => { const p = lap(k.q); return Math.hypot(p[0] - e[0], p[1] - e[1]) < reach(s) + 14; }); };
  g.look = w => best(start(g.L, parked(), g.L.fresh, g.casc), w).s;
  g.free = s => s.st === 'park' && !!trace(g.L, s).out;
  g.need = s => blockers(g.L, s);
  g.list = () => g.ships.filter(s => s.st === 'park');

  function update(dt) {
    g.clock += dt; g.pt += dt; const L = g.L;
    g.joy = Math.max(0, g.joy - dt * 1.5); g.oops = Math.max(0, g.oops - dt * 0.9); g.bump = Math.max(0, g.bump - dt * 5); g.plateT += dt; g.gateHit = Math.max(0, g.gateHit - dt * 1.8); g.tileHit = Math.max(0, g.tileHit - dt * 1.8); if (g.lost && (g.lost.t += dt) > 0.6) g.lost = null; if (g.gateT) g.gateT += dt;
    if (g.msg && (g.msg.t += dt) > g.msg.life) g.msg = null;
    if (g.ph === 'jeu') {
      const a = Math.ceil(g.left); g.left -= dt; const b = Math.ceil(g.left); if (b !== a && b <= 5 && b > 0) snd.tone(880, 0.08, { type: 'square', v: 0.05 });
      if (g.hold > 0 && (g.hold -= dt) <= 0 && g.mult > 1) { g.mult--; g.chain = Math.max(0, g.chain - 2); g.hold = g.mult > 1 ? hold(g.mult) * 0.4 : 0; }
      const v = g.vip; if (v && v.st === 'park' || v?.st === 'hit') { const p = v.left; v.left -= dt; if (v.left < 3 && Math.ceil(p) !== Math.ceil(v.left) && v.left > 0) honk({ n: 4, w: 1 }, 0, 0.06); if (v.left <= 0 && v.st === 'park') ram(v); }
      if (g.left <= 0) { g.left = 0; if (parked().length) timeUp(); }   // le tout dernier départ compte encore
    }
    env.side(Math.ceil(g.left) + ' s', g.left <= 10);
    if (next && !next.ships && g.ph !== 'in') { const v = next.next(); if (v.done) next = v.value; }
    if (g.ph === 'jeu' || g.ph === 'out') for (const k of g.cops) patrol(k, dt);
    let moving = false;
    for (const s of g.ships) {
      s.hop = Math.max(0, s.hop - dt * 4); if (s.moodT > 0 && (s.moodT -= dt) <= 0) s.mood = 'ok'; if (s.lit) s.lit = Math.max(0, s.lit - dt * 2.4);
      if (s.kx || s.ky) { s.ks = (s.ks || 0) + dt; const e = Math.exp(-s.ks * 9) * Math.cos(s.ks * 38); s.jx = s.kx * e; s.jy = s.ky * e; if (s.ks > 0.6) s.kx = s.ky = s.ks = s.jx = s.jy = 0; }
      if (s.jump) { if (s.wait > 0) s.wait -= dt; else { if (s.jump === 1 && s.mood === 'fache' && Math.random() < 0.5) honk(s, 0, 0.022); s.jump = Math.max(0, s.jump - dt * 3.4); } }
      if (s.st === 'go' || s.st === 'ram') {
        s.v = Math.min(1500, s.v + (s.st === 'ram' ? 1500 : 2700) * dt); s.u += s.v * dt; const nose = s.u + (s.n - 1) * g.S, lane = (s.n - 1 + s.k - 0.5) * g.S;
        if (!s.done) moving = true;
        if (s.st === 'ram') { const [x, y] = on(s.T, nose + g.S * 0.4); for (const o of g.ships) if (o !== s && (o.st === 'park' || o.st === 'hit') && Math.abs(o.cx - x) < g.S * (DX[o.d] ? o.n : o.w) / 2 + 6 && Math.abs(o.cy - y) < g.S * (DY[o.d] ? o.n : o.w) / 2 + 6) eject(o, s); }
        const cop = !s.done && nose >= lane && s.st === 'go' && g.cops.find(k => near(lap(k.q), s) < reach(s));
        if (cop) {   // contravention
          s.st = 'fine'; s.done = true; s.fa = pose(s)[2]; [s.fx, s.fy] = pose(s); s.vx = DX[s.T.d1] * 120; s.vy = DY[s.T.d1] * 120; s.mood = 'ko'; s.moodT = 9; cop.flash = 1.1;
          penalty(s, s.exit[0], s.exit[1], 3); fx.freeze(0.05); fx.shake(9); snd.thud(0.36); for (let i = 0; i < 4; i++) snd.tone(i % 2 ? 620 : 830, 0.14, { type: 'square', v: 0.04, at: 0.1 + i * 0.14 }); fx.burst(...s.exit, ['#ffffff', '#4a7bff', RED], 18, { sp: 240, r: 6 });
        } else if (!s.done && nose >= lane + LANE * 0.6) { if (s.st === 'ram') { s.done = true; if (spin(L)) turn(); } else left(s); }
        if (s.u > 1100) s.gone = true;
      } else if (s.st === 'hit') {
        moving = true;
        if (!s.back) { s.v = Math.min(1500, s.v + 2700 * dt); s.u += s.v * dt; if (s.u >= s.stop) { s.u = s.stop; crash(s); } }
        else { s.back += dt; const k = clamp((s.back - 0.06) / 0.36, 0, 1); s.u = s.stop * (1 - back(k)); if (k >= 1) { s.st = 'park'; s.T = null; s.u = 0; } }
      } else if (s.st === 'fly' || s.st === 'fine') { s.fx += s.vx * dt; s.fy += s.vy * dt; if (s.st === 'fly') { s.vy += 620 * dt; s.z += dt * 40; s.fa += s.va * dt; if (s.fy > view.y1 + 120) s.gone = true; } else { s.ft = (s.ft || 0) + dt; s.fa += dt * 16 * Math.max(0, 1 - s.ft); s.vx *= 1 + dt * 2.4; s.vy *= 1 + dt * 2.4; if (s.ft > 2.6) s.gone = true; } }
    }
    if (g.ph === 'jeu') {
      const l = g.ships.some(s => s.st === 'park' || s.st === 'hit'); if (!l && !moving) clear();
      else if (spin(L)) { g.idle += dt; if (g.idle > 0.7) { g.idle = 0; if (!moving && !g.ships.some(g.free)) turn(); } }   // jamais coincé
    } else if (g.ph === 'in' && g.pt > 0.5) { g.ph = 'jeu'; g.pt = 0; g.old = null; }
    else if (g.ph === 'out' && g.pt > 0.7 && !g.end) { g.old = { L, S: g.S, ox: g.ox, oy: g.oy }; open(g.lv + 1); if (g.L.say) say(g.L.say, '', 1.5, 0); snd.noise(0.4, { v: 0.05, f: 400, to: 1400 }); if (g.cops.length) for (let i = 0; i < 4; i++) snd.tone(i % 2 ? 620 : 830, 0.16, { type: 'square', v: 0.03, at: 0.2 + i * 0.16 }); }
  }

  /* ---------- Rendu ---------- */
  function backdrop(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0, h = y1 - y0, B = pal.bg;
    c.fillStyle = B; c.fillRect(x0, y0, w, h);
    const px = x0 + w * 0.9, py = y0 + h * 0.12; disc(c, px, py, 118, light(B, 0.1)); disc(c, px - 44, py - 22, 20, B); disc(c, px - 6, py + 50, 26, B); disc(c, px - 74, py + 34, 10, B);
    disc(c, x0 + w * 0.06, y1 - h * 0.06, 96, dark(B, 0.16)); disc(c, x0 + w * 0.06 - 8, y1 - h * 0.06 - 8, 90, light(B, 0.07)); disc(c, x0 + w * 0.06 + 30, y1 - h * 0.06 - 44, 15, dark(B, 0.08));
    for (const [a, b, r, p] of stars) disc(c, x0 + mod(a * w + t * r * 1.5, w), y0 + b * h, r * (0.8 + 0.25 * Math.sin(t * 2 + p)), light(B, 0.55));
    // Les voies rapides au loin : ceux qui sont déjà sortis du bouchon.
    for (const [b, a, v, n] of [[0.17, 0.09, 34, 4], [0.86, -0.1, -46, 5], [0.55, 0.16, 26, 3]]) {
      c.save(); c.translate(x0 + w / 2, y0 + b * h); c.rotate(a); c.fillStyle = dark(B, 0.13); c.fillRect(-w * 0.7, -9, w * 1.4, 18); c.fillStyle = light(B, 0.16); for (let i = -7; i < 8; i++) c.fillRect(i * 40, -1.2, 18, 2.4);
      for (let i = 0; i < n; i++) { const x = mod(i * w * 1.3 / n + t * v * (1 + i % 2 * 0.2), w * 1.4) - w * 0.7, s = Math.sign(v); c.fillStyle = mix(COL[i * 2 % 7], B, 0.35); c.beginPath(); c.roundRect(x - 10, s * 5 - 4.5, 20, 9, 4.5); c.fill(); disc(c, x + s * 3, s * 5, 2.6, light(B, 0.75)); } c.restore();
    }
  }
  function arrowTile(c, x, y, S, a, plate) {
    if (plate) { disc(c, x, y + 3.5, S * 0.46, '#b98200'); disc(c, x, y, S * 0.46, GOLD); disc(c, x, y, S * 0.38, '#ffe89a'); c.fillStyle = '#c98f00'; for (let i = 0; i < 4; i++) { const q = a + i * TAU / 4 + TAU / 8; disc(c, x + Math.cos(q) * S * 0.42, y + Math.sin(q) * S * 0.42, 2.2, '#8a5f00'); } }
    else { c.fillStyle = '#2bbf96'; c.beginPath(); c.roundRect(x - S * 0.42, y - S * 0.42 + 2.5, S * 0.84, S * 0.84, 9); c.fill(); c.fillStyle = pal.accent; c.beginPath(); c.roundRect(x - S * 0.42, y - S * 0.42, S * 0.84, S * 0.84, 9); c.fill(); }
    c.save(); c.translate(x, y); c.rotate(a); c.scale(S / 34, S / 34); c.fillStyle = plate ? '#6b4300' : '#06493a'; c.beginPath(); c.moveTo(-8, -8); c.lineTo(1, 0); c.lineTo(-8, 8); c.lineTo(-3, 8); c.lineTo(7, 0); c.lineTo(-3, -8); c.closePath(); c.fill(); c.restore();
  }
  function gatePos() { const { d, a, b } = g.L.gate, S = g.S, m = (a + b + 1) / 2; return d & 1 ? [g.ox + m * S, d === 1 ? g.oy + g.L.R * S + 3 : g.oy - 3] : [d === 0 ? g.ox + g.L.C * S + 3 : g.ox - 3, g.oy + m * S]; }
  function lot(c, o, live, t) {
    const { L, S, ox, oy } = o, w = L.C * S, h = L.R * S, x = ox - LANE, y = oy - LANE, W2 = w + LANE * 2, H2 = h + LANE * 2, rr = (dx, dy, g0, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x - g0 + dx, y - g0 + dy, W2 + g0 * 2, H2 + g0 * 2, r); c.fill(); };
    rr(6, 22, 3, 30, 'rgba(20,10,46,.2)'); rr(0, 13, 3, 30, '#8a4a9e'); rr(0, 0, 3, 30, CREAM); rr(0, 0, -1.5, 27, '#3b2490');
    c.strokeStyle = '#7a5fd6'; c.lineWidth = 2.4; c.setLineDash([11, 10]); c.beginPath(); c.roundRect(ox - LANE / 2, oy - LANE / 2, w + LANE, h + LANE, 15); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#7d5ff0'; c.beginPath(); c.roundRect(ox - 3, oy - 3, w + 6, h + 6, 8); c.fill();
    c.fillStyle = '#8b70f7'; for (let j = 0; j < L.R; j++) for (let i = 0; i < L.C; i++) if ((i + j) & 1) c.fillRect(ox + i * S, oy + j * S, S, S);
    c.fillStyle = '#a894ff'; for (let j = 0; j <= L.R; j++) for (let i = 0; i <= L.C; i++) { const a = ox + i * S, b = oy + j * S; c.fillRect(a - 5, b - 1.2, 10, 2.4); c.fillRect(a - 1.2, b - 5, 2.4, 10); }
    for (let i = 0; i < L.tile.length; i++) { const T = L.tile[i]; if (T < 0) continue; const X = ox + (i % L.C + 0.5) * S, Y = oy + (Math.floor(i / L.C) + 0.5) * S, pl = T > 3, k = pl && L.spin ? L.spin - 1 + (live ? back(clamp(g.plateT / 0.18, 0, 1)) : 1) : 0; const h = live && i === g.tileAt ? g.tileHit : 0; arrowTile(c, X + Math.sin(g.clock * 70) * 5 * h, Y, S, ((pl ? T - 4 : T) + k) * TAU / 4, pl); if (h && Math.sin(g.clock * 30) > -0.2) { c.globalAlpha = 0.75 * h; disc(c, X, Y, S * 0.5, '#ffffff'); c.globalAlpha = 1; } }
  }
  function gate(c) {
    const G = g.L.gate; if (!G) return; const S = g.S, [x, y] = gatePos(), n = G.n - g.L.gone, l = (G.b - G.a + 1) * S, op = g.gateT ? ease(clamp(g.gateT / 0.4, 0, 1)) : 0, v = !(G.d & 1);
    const hit = g.gateHit, sh = Math.sin(g.clock * 70) * 5 * hit; c.save(); c.translate(x + (v ? sh : 0), y + (v ? 0 : sh)); if (v) c.rotate(TAU / 4);
    for (const s of [-1, 1]) {           // deux bras qui se lèvent, vus de dessus ils se rétractent
      const L2 = l / 2 * (1 - op * 0.86); c.save(); c.translate(s * l / 2, 0); const x0 = s < 0 ? 0 : -L2;
      c.fillStyle = 'rgba(20,10,46,.25)'; c.fillRect(x0 + (v ? 6 : 3), v ? -8 : -1, L2, 12); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(x0, -6, L2, 12, 4); c.fill();
      c.save(); c.beginPath(); c.roundRect(x0, -6, L2, 12, 4); c.clip(); c.fillStyle = RED; for (let i = -1; i < L2 / 20; i++) { const q = x0 + i * 20; c.beginPath(); c.moveTo(q, 6); c.lineTo(q + 10, 6); c.lineTo(q + 18, -6); c.lineTo(q + 8, -6); c.fill(); } c.restore();
      disc(c, 0, 0, 9, INK); disc(c, 0, 0, 5, GOLD); c.restore();
    }
    c.restore();
    if (n > 0) { const k = 1 + g.bump * 0.18 + Math.min(1, hit * 1.6) * 0.6; disc(c, x, y + 2.5, 17 * k, dark(RED, 0.45)); disc(c, x, y, 17 * k, RED); label(c, n, x, y + 0.5, 18 * k, '#ffffff', null); }
  }
  function police(c, k, t) {
    const [x, y, d] = lap(k.q), f = Math.floor(t * 5) % 2, r = k.flash > 0 ? 1.25 : 1; c.save(); c.translate(x, y); c.scale(r, r);
    const car = (o, col) => { c.save(); c.translate(o === 7 ? 3 : 0, o - 1); c.rotate(d * TAU / 4); c.fillStyle = col; c.beginPath(); c.moveTo(-18, -13); c.lineTo(6, -13); c.quadraticCurveTo(21, -11, 26, 0); c.quadraticCurveTo(21, 11, 6, 13); c.lineTo(-18, 13); c.quadraticCurveTo(-22, 0, -18, -13); c.fill(); if (!o) { c.fillStyle = '#2f5bff'; c.fillRect(-15, -13, 6, 26); for (const s of [-1, 1]) disc(c, 18, s * 6.5, 3.4, GOLD); } c.restore(); };
    c.save(); c.rotate(d * TAU / 4); c.fillStyle = 'rgba(255,246,190,.62)'; c.beginPath(); c.moveTo(20, -6); c.lineTo(66, -14); c.lineTo(66, 14); c.lineTo(20, 6); c.fill(); c.restore();
    car(7, 'rgba(20,10,46,.26)'); car(4, '#9aa3d6'); car(0, '#ffffff');
    c.save(); c.translate(0, -5); head(c, 9.5, k.flash > 0 ? 'fache' : 'ok', t, DX[d], DY[d]); c.fillStyle = '#2f5bff'; c.beginPath(); c.ellipse(0, -8.5, 10, 5, 0, 0, TAU); c.fill(); c.fillStyle = '#1b3bb8'; c.fillRect(-10, -7.5, 20, 3); disc(c, 0, -10, 2, GOLD); c.restore();
    for (const s of [-1, 1]) disc(c, s * 16, -12, (s < 0) === !!f ? 6 : 4, s < 0 ? '#4a7bff' : RED); c.restore();
  }
  function fourriere(c, t, ships) {      // soucoupe géante qui aspire les retardataires
    const k = ease(clamp(g.pt / 0.35, 0, 1)), y = lerp(view.y0 - 120, 150, k), x = CX + Math.sin(t * 2) * 6;
    if (g.pt > 0.25) { const b = clamp((g.pt - 0.25) * 6, 0, 1); c.fillStyle = 'rgba(255,240,150,.34)'; c.beginPath(); c.moveTo(x - 60, y + 14); c.lineTo(x + 60, y + 14); c.lineTo(x + 60 + 130 * b, y + 500 * b); c.lineTo(x - 60 - 130 * b, y + 500 * b); c.fill(); }
    for (const [i, s] of ships.entries()) { const q = clamp((g.pt - 0.35 - (i * 7 % ships.length) / ships.length * 0.6) / 0.5, 0, 1), e = q * q, [a, b, r] = pose(s); if (q < 1) ship(c, s, lerp(a, x, e) + Math.sin(q * 20) * 5 * q, lerp(b, y + 12, e), r + q * (i % 2 ? 5 : -5), g.S / U * (1 - e * 0.8), { mood: 'peur', t, z: q * 14, mad: 1 }); }
    c.fillStyle = '#7a3aa8'; c.beginPath(); c.ellipse(x, y + 9, 104, 27, 0, 0, TAU); c.fill(); c.fillStyle = '#ff9ad5'; c.beginPath(); c.ellipse(x, y, 104, 27, 0, 0, TAU); c.fill(); c.fillStyle = '#ffc3e6'; c.beginPath(); c.ellipse(x - 8, y - 4, 84, 18, 0, 0, TAU); c.fill();
    c.fillStyle = '#b8fff0'; c.beginPath(); c.ellipse(x, y - 8, 42, 40, 0, Math.PI, TAU); c.fill(); c.save(); c.translate(x, y - 18); c.scale(0.72, 0.72); pepin(c, { mood: 'joie', t, suit: '#2f5bff', flap: 0.5 + 0.5 * Math.sin(t * 14) }); c.restore(); c.fillStyle = '#ff9ad5'; c.beginPath(); c.ellipse(x, y - 4, 43, 9, 0, 0, TAU); c.fill();
    for (let i = 0; i < 7; i++) disc(c, x + (i - 3) * 27, y + 8 - Math.abs(i - 3) * 3, 5, (i + Math.floor(t * 8)) % 2 ? GOLD : '#ffffff');
  }
  function booth(c, t) {                 // le gardien, la série, le numéro du parking
    const y = booY(), mood = g.oops > 0.3 ? 'peur' : g.joy > 0.2 || g.ph === 'out' ? 'joie' : 'ok', m = g.mult, f = g.ph === 'jeu' ? Math.max(g.joy * 0.9, g.oops > 0.3 ? 1 : 0.12 + 0.12 * Math.sin(t * 3)) : 0.9;
    c.fillStyle = '#8a4a9e'; c.beginPath(); c.roundRect(28, y + 16, 68, 22, 10); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.roundRect(28, y + 12, 68, 18, 9); c.fill();
    c.save(); c.translate(62, y - 7 - Math.abs(Math.sin(g.joy * 8)) * 7 * g.joy); c.scale(1.12, 1.12); pepin(c, { mood, flap: f, t, suit: '#2fe0a8' }); const hy = 6 - f * 13;
    for (const s of [-1, 1]) { c.save(); c.translate(s * 18, hy); c.rotate(s * (0.5 + (g.joy > 0 ? Math.sin(t * 18 + s) * 0.4 : Math.sin(t * 3) * 0.12))); c.fillStyle = INK; c.beginPath(); c.roundRect(-2.4, -6, 4.8, 9, 2); c.fill(); c.fillStyle = g.oops > 0.3 ? RED : GOLD; c.beginPath(); c.roundRect(-3.6, -24, 7.2, 19, 3.6); c.fill(); c.restore(); } c.restore();
    const x = 190, w = 104, k = clamp(g.hold / hold(m), 0, 1), col = m > 5 ? GOLD : pal.accent; c.fillStyle = dark(pal.bg, 0.5); c.beginPath(); c.roundRect(x, y - 5, w, 20, 10); c.fill();
    if (k > 0.02) { c.save(); c.beginPath(); c.roundRect(x + 4, y - 1, w - 8, 12, 6); c.clip(); c.fillStyle = col; c.fillRect(x + 4, y - 1, (w - 8) * k, 12); c.restore(); }
    if (!g.lost) label(c, '×' + m, 144, y + 5, 25 + m * 0.7 + g.bump * 7, m > 5 ? GOLD : '#ffffff');
    const q = g.lost; if (q) for (const s of [-1, 1]) { const u = q.t / 0.6; c.save(); c.translate(144 + s * u * 26, y + 5 - 30 * u + 90 * u * u); c.rotate(s * u * 0.9); c.beginPath(); c.rect(s < 0 ? -60 : 0, -40, 60, 80); c.clip(); label(c, '×' + q.m, 0, 0, 34, '#ff7a8c'); c.restore(); }
    if (g.casc && (g.L.fresh.length || g.joy > 0.3)) label(c, 'Cascade ×' + CASC[g.casc], 244, y - 20, 13 + g.casc * 0.5 + g.bump * 2, GOLD);
    c.fillStyle = '#1b46d8'; c.beginPath(); c.roundRect(309, y - 22, 62, 56, 12); c.fill(); c.fillStyle = '#3f74ff'; c.beginPath(); c.roundRect(309, y - 25, 62, 53, 12); c.fill(); label(c, 'P' + (g.lv + 1), 340, y - 5, 25, '#ffffff', null);
    for (let i = 0; i < PARKINGS; i++) disc(c, 319 + i * 7, y + 17, 2.5, i < g.lv + (g.ph === 'out') ? pal.accent : i === g.lv ? '#ffffff' : '#1b46d8');
  }
  function bubble(c, s, t) {             // le chrono d'Octave
    const k = clamp(s.left / s.max, 0, 1), hot = s.left < 3, x = s.cx - DX[s.d] * 49 * g.S / U, y = s.cy - DY[s.d] * 49 * g.S / U - 3, r = 12 + (hot ? Math.abs(Math.sin(t * 9)) * 3 : 0);
    disc(c, x, y, r + 3, hot ? RED : '#ffffff'); c.strokeStyle = hot ? '#ffffff' : '#ff8a2b'; c.lineWidth = 3.6; c.lineCap = 'butt'; c.beginPath(); c.arc(x, y, r, -TAU / 4, -TAU / 4 + TAU * k); c.stroke(); label(c, Math.max(0, Math.ceil(s.left)), x, y + 0.5, 15, hot ? '#ffffff' : INK, null);
  }
  function draw(c, t) {
    if (!HULL) hulls();
    backdrop(c, t);
    const dx = g.ph === 'in' ? (1 - ease(clamp(g.pt / 0.45, 0, 1))) * 470 : 0;
    if (g.old && g.ph === 'in') { c.save(); c.translate(dx - 470, 0); lot(c, g.old, false, t); c.restore(); }
    c.save(); c.translate(dx, 0); lot(c, g, true, t);
    const sc = g.S / U, still = [], air = []; for (const s of g.ships) if (!s.gone) (s.st === 'park' || s.st === 'hit' ? still : air).push(s); still.sort((a, b) => a.cy - b.cy);
    if (g.ph !== 'fin') {
      for (const s of still) {
        const [x, y, a] = pose(s), j = s.jump && !(s.wait > 0) ? Math.sin(s.jump * Math.PI) * 5 : 0, mad = s === g.vip ? clamp(1.15 - s.left / 5, 0, 1) : 0;
        if (s.lit) { c.save(); c.translate(x + (s.jx || 0), y - 1); c.rotate(a); c.scale(sc * 1.09, sc * 1.17); c.globalAlpha = Math.min(1, s.lit * 1.6); c.fillStyle = '#ffffff'; c.fill(HULL[s.kind]); c.globalAlpha = 1; c.restore(); }
        ship(c, s, x + (s.jx || 0), y + (s.jy || 0), a, sc, { z: j + (s.st === 'hit' ? 3 : 0.7 * Math.sin(t * 3 + s.id * 1.9)), mood: s.mood, t, fire: s.st === 'hit' && !s.back, mad, gold: g.L.fresh.includes(s) ? 1.12 + 0.1 * Math.sin(t * 9) : 0 });
      }
      gate(c);
      if (g.vip && (g.vip.st === 'park' || g.vip.st === 'hit') && g.vip.left > 0) bubble(c, g.vip, t);
    } else gate(c);
    for (const k of g.cops) police(c, k, t);
    for (const s of air) {
      if (s.st === 'fly' || s.st === 'fine') { ship(c, s, s.fx, s.fy, s.fa, sc * (1 + (s.z || 0) * 0.012), { z: 8 + (s.z || 0), mood: s.mood, t }); continue; }
      const [x, y, a] = pose(s), l = Math.min(s.u, 40 + s.v * 0.09), q = on(s.T, s.u - 0.4 * g.S), q2 = on(s.T, s.u - 0.4 * g.S - l), w = (s.w > 1 ? 34 : 13) * sc, vx = -Math.sin(a) * w, vy = Math.cos(a) * w;
      c.globalAlpha = 0.55; c.fillStyle = light(s === g.vip ? GOLD : s.col, 0.45); c.beginPath(); c.moveTo(q[0] + vx, q[1] + vy); c.lineTo(q2[0], q2[1]); c.lineTo(q[0] - vx, q[1] - vy); c.fill(); c.globalAlpha = 1;
      ship(c, s, x, y, a, sc * (1 + Math.min(0.12, s.u / 3000)), { z: Math.min(14, 2 + s.u * 0.04), mood: s.st === 'ram' ? 'fache' : 'joie', t, fire: 1, mad: s.st === 'ram' ? 1 : 0 });
    }
    c.restore();
    if (g.ph === 'fin') fourriere(c, t, still);
    booth(c, t);
    if (g.ph === 'out' && g.end) for (let i = 0, x = view.x0 - 90 + g.pt * 680; i < 6; i++) { const k = [9, 2, 3, 2, 1, 2][i], l = [68, 43, 67, 43, 20, 43]; ship(c, { kind: k, n: 2, w: 1, id: i, col: COL[i] }, x, 268 + Math.sin(g.pt * 9 + i) * 9, Math.cos(g.pt * 9 + i) * 0.12, 1, { mood: 'joie', t, fire: 1, z: 10 }); x -= l[i] + 40 + (l[i + 1] || 0); }
    const m = g.msg; if (m) { const k = m.t < 0.16 ? back(m.t / 0.16) : 1; c.globalAlpha = clamp((m.life - m.t) * 5, 0, 1); const y = m.y || (g.ph === 'fin' ? 330 : 106); label(c, m.s, CX, y, (g.ph === 'jeu' || g.ph === 'in' ? 25 : 32) * k); if (m.sub) label(c, m.sub, CX, y + 36, 19 * k, GOLD); c.globalAlpha = 1; }
  }
  function pick(x, y) {
    let b = null, bd = 13;               // un vaisseau qui vient de partir garde sa place un instant : une double tape ne touche pas le voisin
    for (const s of g.ships) { if (s.st !== 'park' && s.st !== 'hit' && !(s.st === 'go' && g.clock - s.at < 0.4)) continue; const dx = Math.max(0, Math.abs(x - s.cx) - (DX[s.d] ? s.n : s.w) * g.S / 2 + 3), dy = Math.max(0, Math.abs(y - s.cy) - (DY[s.d] ? s.n : s.w) * g.S / 2 + 3), q = Math.hypot(dx, dy); if (q < bd) { bd = q; b = s; } }
    return b?.st === 'park' ? b : null;
  }
  open(0);
  const h0 = best(start(g.L)).s, tail = (h0.n - 1) / 2 * g.S;   // la main montre l'arrière : la flèche reste visible
  return { g, update, draw, hint: [h0.cx - DX[h0.d] * tail, h0.cy - DY[h0.d] * tail + 8], down(x, y) { if (g.ph !== 'jeu') return; const s = pick(x, y); if (s) go(s); } };
}
