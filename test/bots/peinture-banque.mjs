// Cherche et vérifie les plateaux du Coup de peinture (hors du jeu : la banque est recopiée dans peinture.js).
//   node test/bots/peinture-banque.mjs                      vérifie la banque : optimum exact, glouton nettement plus cher, jamais bloqué
//   node test/bots/peinture-banque.mjs <plateau> <secondes> [graine]   cherche de nouveaux plateaux
import assert from 'node:assert/strict';
import { parse, first, play, SLOTS, BANK } from '../../public/games/peinture.js';
import { graph, solve, pop } from './peinture.mjs';
import { rng } from '../../public/core.js';
// Jamais bloqué : de toute configuration atteignable, on peut encore se débarrasser d'Octave et passer sur chaque case.
export function safe(G) {
  const N = G.conf.length, cov0 = new Int32Array(N), cov1 = new Int32Array(N), fr = new Uint8Array(N), fr0 = G.conf.map(c => c.o < 0); let ch = true;
  for (let i = 0; i < N; i++) fr[i] = +fr0[i];
  while (ch) { ch = false; for (let i = N - 1; i >= 0; i--) { let a = cov0[i], b = cov1[i], f = fr[i]; for (const t of G.next(i)) { if (fr0[i]) { a |= t.p0 | cov0[t.to]; b |= t.p1 | cov1[t.to]; } f |= fr[t.to]; } if (a !== cov0[i] || b !== cov1[i] || f !== fr[i]) { cov0[i] = a; cov1[i] = b; fr[i] = f; ch = true; } } }
  for (let i = 0; i < N; i++) if (!fr[i] || (fr0[i] && ((cov0[i] | G.s0) !== G.f0 && (cov0[i] & G.f0) !== G.f0 || (cov1[i] & G.f1) !== G.f1))) return false;
  return true;
}
// Glouton : le coup qui peint le plus ; à égalité au hasard ; sinon, le chemin le plus court vers du neuf.
export function greedy(G, R, lim = 60) {
  let c = 0, a = G.s0, b = G.s1, n = 0;
  const go = t => { a = (a | t.p0) & t.k0; b = (b | t.p1) & t.k1; c = t.to; n++; };
  while (n < lim && !(a === G.f0 && b === G.f1)) {
    let best = 0, l = []; for (const t of G.next(c)) { const v = pop(t.p0 & ~a) + pop(t.p1 & ~b) + (t.hit ? 3 : 0); if (v > best) { best = v; l = [t]; } else if (v === best && v) l.push(t); }
    if (best) { go(l[Math.floor(R() * l.length)]); continue; }
    const seen = new Set([c]), q = [[c, null]]; let f = null;
    for (let i = 0; i < q.length && !f; i++) for (const t of G.next(q[i][0])) { if ((t.p0 & ~a) || (t.p1 & ~b)) { f = q[i][1] || t; break; } if (!seen.has(t.to)) { seen.add(t.to); q.push([t.to, q[i][1] || t]); } }
    if (!f) return lim; go(f);
  }
  return n;
}
export const SPEC = [
  { w: 5, h: 6, opt: 5, cells: [13, 20], g: [1.1, 9], dead: 2, ww: 5 },
  { w: 6, h: 7, opt: 6, cells: [18, 24], g: [1.25, 9], dead: 2, oct: 1, ww: 7 },
  { w: 6, h: 7, opt: 7, cells: [18, 26], g: [1.2, 9], dead: 3, x: 2, ww: 9 },
  { w: 7, h: 8, opt: 7, cells: [24, 32], g: [1.35, 9], dead: 3, at: 1, ww: 9 },
  { w: 7, h: 8, opt: 7, cells: [27, 35], g: [1.5, 9], dead: 2, two: 1, ww: 7 },
  { w: 7, h: 8, opt: 8, cells: [27, 35], g: [1.5, 9], dead: 2, two: 1, oct: 1, ww: 8 },
];
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
export function carve(R, S) {
  const { w, h } = S, g = new Int8Array(w * h), F = 1, Wl = 2, at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? Wl : g[x + y * w];
  const run = (x, y, legs) => { let pd = -1; for (let k = 0, tr = 0; k < legs && tr < 40; tr++) { const d = R.int(0, 3); if (pd >= 0 && d % 2 === pd % 2) continue; const len = R.int(1, 6); let nx = x, ny = y, l = 0; while (l < len && at(nx + DX[d], ny + DY[d]) !== Wl) { nx += DX[d]; ny += DY[d]; l++; }
    if (!l) continue; if (at(nx + DX[d], ny + DY[d]) === F) { while (at(nx + DX[d], ny + DY[d]) === F) { nx += DX[d]; ny += DY[d]; } } const ex = nx + DX[d], ey = ny + DY[d]; let a = x, b = y; while (a !== nx || b !== ny) { a += DX[d]; b += DY[d]; g[a + b * w] = F; } if (at(ex, ey) === 0) g[ex + ey * w] = Wl; x = nx; y = ny; pd = d; k++; } };
  const p = [R.int(0, w - 1), R.int(0, h - 1)]; g[p[0] + p[1] * w] = F; run(p[0], p[1], R.int(S.opt, S.opt * 2 + 4));
  const fl = []; g.forEach((v, i) => { if (v === F) fl.push(i); });
  const s = Array.from(g, v => v === F ? '.' : '#'), st = p[0] + p[1] * w; s[st] = '1';
  const free = R.shuffle(fl.filter(i => i !== st));
  if (S.two) { const c = free.pop(); if (c === undefined) return null; s[c] = '2'; }
  if (S.oct) { const c = free.pop(); if (c === undefined) return null; s[c] = '>v<^'[R.int(0, 3)]; }
  if (S.at) { const [a, b] = free; if (b === undefined) return null; s[a] = s[b] = '@'; }
  if (S.x) { let n = S.x; for (const c of free) { if (n && s[c] === '.') { s[c] = 'x'; n--; } } }
  return s.join('');
}
// Énergie : 0 quand toutes les contraintes sont tenues ; on grimpe par petites retouches.
export function judge(s, S, R, lim = 1e9) {
  const B = parse(s, S.w), n = B.floor.length; let E = 0, sq = 0, ww = 0, dead = 0;
  for (let i = 0; i < s.length; i++) if (i % S.w < S.w - 1 && i + S.w < s.length) { const k = [i, i + 1, i + S.w, i + S.w + 1].filter(c => B.wall[c]).length; if (!k) sq++; if (k === 4) ww++; }
  for (const c of B.floor.concat(B.gate)) { let k = 0; for (let d = 0; d < 4; d++) { const q = B.nb[c * 4 + d]; if (q >= 0 && !B.wall[q]) k++; } if (k < 2) dead++; if (!k) return null; }
  const xs = B.floor.map(c => c % S.w), ys = B.floor.map(c => Math.floor(c / S.w)), span = S.w - 1 - Math.max(...xs) + Math.min(...xs) + S.h - 1 - Math.max(...ys) + Math.min(...ys);
  E += Math.max(0, S.cells[0] - n, n - S.cells[1]) * 0.5 + Math.max(0, ww - S.ww) * 0.5 + Math.max(0, sq - (S.sq ?? 3)) * 0.7 + Math.max(0, dead - S.dead) * 0.5 + span;
  if (E > lim) return { E };
  const G = graph(play, B, first(B), 2500); if (!G.all()) return null; const ok = safe(G); if (!ok) E += 1.5;
  let gr = 0; const N = 16; for (let k = 0; k < N; k++) gr += greedy(G, R); gr /= N; E += Math.max(0, S.opt * S.g[0] - gr) * 0.6; if (E > lim) return { E };
  const r = solve(G, S.opt + 3, 150000); E += r.opt === S.opt ? 0 : r.opt ? Math.abs(r.opt - S.opt) * 0.8 : 1.6 + Math.max(0, gr * 0.6 - S.opt) * 0.4; if (r.over) return null;
  return { E, s, opt: r.opt, ways: r.ways, path: r.path, gr, ww, dead, conf: G.conf.length, n, sq };
}
export function tweak(s, S, R) {
  const l = [...s], k = R.int(1, 3);
  for (let i = 0; i < k; i++) { const c = R.int(0, l.length - 1); if (l[c] === '#') l[c] = '.'; else if (l[c] === '.') l[c] = '#'; else { const q = R.int(0, l.length - 1); if (l[q] === '#' || l[q] === '.') [l[c], l[q]] = ['.', l[c]]; } }
  return l.join('');
}
if (process.argv[1] === import.meta.filename) {
  const k = +process.argv[2];
  if (process.argv[2] === undefined) BANK.forEach((l, k) => {
    const S = SLOTS[k], R = rng(k + 1), all = l.map(s => { assert.equal(s.length, S.w * S.h); const B = parse(s, S.w), G = graph(play, B, first(B)); assert.ok(G.all()); assert.ok(safe(G), `plateau ${k + 1} bloquant : ${s}`); const r = solve(G, S.opt, 3e6); assert.equal(r.opt, S.opt, `plateau ${k + 1} : ${s}`); let g = 0; for (let i = 0; i < 60; i++) g += greedy(G, R) / 60; return { g: g / S.opt, n: B.floor.length }; });
    assert.equal(new Set(l).size, l.length); console.log(`plateau ${k + 1} : ${l.length} en banque, optimum ${S.opt}, glouton ×${(all.reduce((a, r) => a + r.g, 0) / l.length).toFixed(2)} (min ${Math.min(...all.map(r => r.g)).toFixed(2)}), ${Math.min(...all.map(r => r.n))} à ${Math.max(...all.map(r => r.n))} cases`);
  });
  else { const S = SPEC[k], R = rng(+(process.argv[4] || 1) * 1000 + k), t0 = Date.now(), on = () => Date.now() - t0 < (+process.argv[3] || 20) * 1000;
    while (on()) { let cur = null; for (let i = 0; i < 400 && !cur?.s && on(); i++) { const s = carve(R, S); if (s) cur = judge(s, S, R); } if (!cur?.s) continue;
      const M = 1200; for (let i = 0; i < M && on(); i++) { const T = 0.45 * (1 - i / M) ** 2 + 0.02, j = judge(tweak(cur.s, S, R), S, R, cur.E + T * 4); if (!j?.s) continue; if (j.E <= cur.E || R() < Math.exp((cur.E - j.E) / T)) cur = j; if (cur.E < 1e-6) { console.log(JSON.stringify({ k, ...cur })); break; } } } }
}
