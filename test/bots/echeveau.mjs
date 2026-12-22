// Bon joueur : regarde deux déplacements à l'avance, garde le câble coupable pour la fin quand il le voit. Environ un déplacement toutes les 2 s.
// joue({ pas, prof, bruit, rate }) : la même tête à d'autres vitesses et d'autres profondeurs (echeveau-robots.mjs).
const racine = globalThis.document ? '/' : '../../public/';   // même robot dans Chrome (voir.mjs) et dans Node
const { noeud, dist, COURT } = await import(racine + 'games/echeveau.js'), { rng } = await import(racine + 'core.js');
// Le tableau réduit à l'essentiel : bouts A et B de chaque câble (-1 : libéré), table des croisements à la demande.
const tables = new WeakMap();
export function vue(T) {
  if (tables.has(T)) return tables.get(T); const m = T.P.length, N = T.cab.length, X = new Int8Array(m ** 4).fill(-1);
  const cr = (a, b, c, d) => { const k = ((a * m + b) * m + c) * m + d; return X[k] < 0 ? (X[k] = noeud(T.P[a], T.P[b], T.P[c], T.P[d]) ? 1 : 0) : X[k]; };
  const lie = (A, B) => { const g = new Int32Array(N); for (let i = 0; i < N; i++) if (A[i] >= 0) for (let j = i + 1; j < N; j++) if (A[j] >= 0 && cr(A[i], B[i], A[j], B[j])) { g[i] |= 1 << j; g[j] |= 1 << i; } return g; };
  const reste = g => { let u = 0, n = 0; for (let i = 0; i < N; i++) if (!(u >> i & 1)) { const r = g[i] & ~u & -(1 << i + 1); if (r) { u |= 1 << i | (r & -r); n++; } } return n; };   // déplacements encore nécessaires, au moins
  const coups = (A, B) => { const o = new Uint8Array(m), l = []; o[T.base] = 1; for (let i = 0; i < N; i++) if (A[i] >= 0) o[A[i]] = o[B[i]] = 1;
    for (let i = 0; i < N; i++) if (A[i] >= 0) for (const e of [0, 1]) if (T.cab[i].k !== 1 || e) for (let s = 0; s < m; s++) if (!o[s] && (T.res[s] < 0 || T.res[s] === i) && (T.cab[i].k !== 2 || dist(T.P[e ? A[i] : B[i]], T.P[s]) <= COURT)) l.push([i, e, s]); return l; };
  const joue1 = (A, B, [i, e, s]) => { A = A.slice(); B = B.slice(); (e ? B : A)[i] = s; const g = lie(A, B); let n = 0; for (let j = 0; j < N; j++) if (A[j] >= 0 && !g[j]) { A[j] = B[j] = -1; n++; } return { A, B, g, n }; };
  const v = { N, lie, reste, coups, joue: joue1 }; tables.set(T, v); return v;
}
export const lit = g => [g.cab.map(c => c.on ? c.e[0] : -1), g.cab.map(c => c.on ? c.e[1] : -1)];
const noeuds = g => { let n = 0; for (let x of g) while (x) { x &= x - 1; n++; } return n / 2; };
// Valeur d'une suite : n câbles d'un coup valent n×n, chaque déplacement coûte du temps, et ce qui reste vaut ce qu'une fin correcte rapporterait.
function pense(V, A, B, prof, o) {
  const l = V.coups(A, B).map(c => { const q = V.joue(A, B, c); q.c = c; q.k = V.reste(q.g); q.v0 = q.n * 2.5 - q.k * 3 - noeuds(q.g) * 0.4; return q; }).sort((a, b) => b.v0 - a.v0); let best = -1e9, coup = null;
  for (const q of l.slice(0, o.large)) { const m = q.A.filter(a => a >= 0).length, s = m && prof > 1 ? pense(V, q.A, q.B, prof - 1, o).v : m ? (m * m) * o.foi - q.k * 1.2 : 0, v = q.n * q.n - 0.8 + s; if (v > best) { best = v; coup = q.c; } }
  return { v: best, c: coup };
}
export function choisit(g, o, r) {
  if (g.coups > g.T.L.par + 1) o = { ...o, foi: 0.12 };   // il a trop attendu : il prend ce qui vient
  const V = vue(g.T), [A, B] = lit(g), L = V.coups(A, B); if (!L.length) return null; if (o.rate && r() < o.rate) return r.pick(L);
  const l = L.map(c => { const q = V.joue(A, B, c), m = q.A.filter(a => a >= 0).length, k = V.reste(q.g); let v = o.prof === 1 ? q.n * 3 - noeuds(q.g) * 1.1 : q.n * q.n - k * 1.5 - noeuds(q.g) * 0.4; return { c, q, m, k, v }; }).sort((a, b) => b.v - a.v);
  if (o.prof > 1) { for (const x of l.slice(0, o.large)) x.v = x.q.n * x.q.n + (x.m ? pense(V, x.q.A, x.q.B, o.prof - 1, o).v : 0) + 100; }
  const z = g.cab.find(c => c.on && c.k === 3); if (z && z.z < 5) for (const x of l) if (x.q.A[z.i] < 0) x.v += 14;   // la décharge approche : ce câble d'abord
  for (const x of l) x.v += (r() - 0.5) * o.bruit; return l.sort((a, b) => b.v - a.v)[0].c;
}
export const joue = (o = {}) => { o = { pas: 2, prof: 2, large: 12, foi: 0.45, bruit: 3, rate: 0, lit: 1.2, graine: 1, ...o }; return ({ g }, t, act, mem) => {
  mem.r ||= rng(o.graine * 7919 + 3);
  if (g.ph !== 'jeu') { if (mem.m) { act.up(...mem.a); mem.m = null; } mem.next = t + o.pas * o.lit; return; }
  if (mem.m) { const u = Math.min(1, (t - mem.t0) / o.main), [a, b] = mem.m; mem.a = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; act.move(...mem.a); if (u >= 1 && t > mem.t0 + o.main + 0.05) { act.up(...mem.a); mem.m = null; mem.next = t + (o.pas - o.main) * (0.75 + 0.5 * mem.r()); } return; }
  if (t < (mem.next ??= o.pas * o.lit)) return;
  const m = (o.choix || choisit)(g, o, mem.r); if (!m) return; const [i, e, s] = m, a = g.T.P[g.cab[i].e[e]], b = g.T.P[s], q = () => (mem.r() - 0.5) * o.main * 20;
  act.down(...a); mem.m = [a, [b[0] + q(), b[1] + 14 + q()]]; mem.a = a; mem.t0 = t;
}; };
const main = f => (o = {}) => f({ main: Math.min(0.45, (o.pas ?? 2) * 0.25), ...o });
export const robot = main(joue);
export default robot();
