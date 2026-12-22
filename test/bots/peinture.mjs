// Robot du Coup de peinture : le bon joueur. Prévoit quelques coups, se trompe un peu. Sans import : il tourne aussi dans la page.
// Graphe des configurations (boules, Octave, murs tombés), la peinture en deux masques de 30 bits.
export function graph(play, B, start, max = 20000) {
  const bit = new Map(B.floor.map((c, i) => [c, i])), conf = [], ids = new Map(), next = [];
  const id = S => { const k = S.b.join() + '|' + S.o + '|' + S.od + '|' + S.br; let i = ids.get(k); if (i === undefined) { i = conf.length; ids.set(k, i); conf.push(S); } return i; };
  const m = l => { let a = 0, b = 0; for (const c of l) { const i = bit.get(c); if (i === undefined) continue; if (i < 30) a |= 1 << i; else b |= 1 << i - 30; } return [a, b]; };
  const G = { B, conf, n: B.floor.length, id, m, next: i => next[i] ||= [0, 1, 2, 3].map(d => { const r = play(B, conf[i], d); if (!r) return null; const p = m(r.way.flat()), q = m(r.dirt < 0 ? [] : [r.dirt]); return { to: id(r.S), d, p0: p[0], p1: p[1], k0: ~q[0], k1: ~q[1], hit: r.hit >= 0 }; }).filter(Boolean) };
  id(start); const s = m(start.b), f = m(B.floor); Object.assign(G, { s0: s[0], s1: s[1], f0: f[0], f1: f[1] });
  G.all = () => { for (let i = 0; i < conf.length; i++) { if (conf.length > max) return false; G.next(i); } return true; }; return G;
}
export const pop = v => { v -= v >> 1 & 0x55555555; v = (v & 0x33333333) + (v >> 2 & 0x33333333); return Math.imul(v + (v >> 4) & 0x0f0f0f0f, 0x01010101) >>> 24; };
// Optimum par largeur ; borne : cases restantes / plus grand coup.
export function solve(G, max, cap = 400000, at = [0, G.s0, G.s1]) {
  const K = 2 ** 30, key = (c, a, b) => b * K + (a >>> 0) + c * 2 ** (30 + Math.max(0, G.n - 30)), big = G.big ||= (() => { G.all(); let b = 1; G.conf.forEach((_, i) => { for (const t of G.next(i)) b = Math.max(b, pop(t.p0) + pop(t.p1)); }); return b; })();
  let layer = [{ c: at[0], a: at[1], b: at[2], w: 1, up: null, d: -1 }], tot = 1; const seen = new Set([key(...at)]);
  for (let k = 1; k <= max; k++) {
    const m = new Map(); let win = 0, path = null;
    for (const s of layer) for (const t of G.next(s.c)) {
      const a = (s.a | t.p0) & t.k0, b = (s.b | t.p1) & t.k1;
      if (a === G.f0 && b === G.f1) { win += s.w; if (!path) { path = [t.d]; for (let u = s; u.up; u = u.up) path.unshift(u.d); } continue; }
      if (pop(G.f0 & ~a) + pop(G.f1 & ~b) > (max - k) * big) continue;
      const q = key(t.to, a, b); if (seen.has(q)) { const o = m.get(q); if (o) o.w += s.w; continue; }
      seen.add(q); m.set(q, { c: t.to, a, b, w: s.w, up: s, d: t.d }); if (++tot > cap) return { opt: 0, over: true };
    }
    if (win) return { opt: k, ways: win, path, tot }; layer = [...m.values()]; if (!layer.length) return { opt: 0 };
  }
  return { opt: 0 };
}
const V = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// Joueur : depth coups d'avance, err part de coups au hasard, pace secondes entre deux coups, think secondes devant un plateau neuf.
export const joueur = ({ depth = 6, err = 0.03, pace = 0.55, think = 3, plan = false, pire = false } = {}) => (game, t, act, mem) => {
  const g = game.g, rnd = mem.r ||= (() => { let a = (mem.s || 7) * 48271 % 2147483647; return () => (a = a * 48271 % 2147483647) / 2147483647; })();
  if (mem.k !== g.k) { mem.k = g.k; mem.at = t + think * (0.8 + rnd() * 0.4) * (g.k ? 1 + g.k * 0.05 : 0.6); mem.G = graph(g.play, g.B, g.S); mem.path = null; }
  if (g.ph !== 'jeu' || g.mv || t < mem.at) return; mem.at = t + pace * (0.8 + rnd() * 0.4);
  const G = mem.G, c = G.id(g.S), [a, b] = G.m(g.B.floor.filter(q => g.I.paint[q])), l = G.next(c); let d = -1;
  if (rnd() < err) { d = l[Math.floor(rnd() * l.length)].d; mem.path = null; }
  else if (plan) { mem.path ||= solve(G, g.I.opt + 4, 400000, [c, a, b]).path || null; if (mem.path?.length) d = mem.path.shift(); }
  if (d < 0) {
    const val = (c, a, b, k) => { if (a === G.f0 && b === G.f1) return 6 + k * 3; if (!k) return 0; let m = pire ? 99 : -1; for (const t of G.next(c)) { const A = (a | t.p0) & t.k0, B = (b | t.p1) & t.k1, v = pop(A) + pop(B) - pop(a) - pop(b) + (t.hit ? 4 : 0) + 0.92 * val(t.to, A, B, k - 1); m = pire ? Math.min(m, v) : Math.max(m, v); } return m; };
    let best = -1e9, L = []; for (const t of l) { const A = (a | t.p0) & t.k0, B = (b | t.p1) & t.k1; let v = pop(A) + pop(B) - pop(a) - pop(b) + (t.hit ? 4 : 0) + (depth > 1 ? 0.92 * val(t.to, A, B, depth - 1) : 0); if (pire) v = -v; if (v > best + 1e-9) { best = v; L = [t]; } else if (Math.abs(v - best) < 1e-9) L.push(t); }
    if (best <= 0.01 && !pire) { const q = [[c, -1]], seen = new Set([c]); find: for (const [i, f] of q) for (const t of G.next(i)) { const e = f < 0 ? t.d : f; if (t.hit || (t.p0 & ~a) || (t.p1 & ~b)) { d = e; break find; } if (!seen.has(t.to)) { seen.add(t.to); q.push([t.to, e]); } } }
    if (d < 0) d = L[Math.floor(rnd() * L.length)].d;
  }
  glisse(act, d);
};
export const glisse = (act, d) => { act.down(200, 600); act.move(200 + V[d][0] * 22, 600 + V[d][1] * 22); act.up(200 + V[d][0] * 40, 600 + V[d][1] * 40); };
export default joueur();
