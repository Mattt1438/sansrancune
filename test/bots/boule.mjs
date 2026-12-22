// Bon joueur : cherche la meilleure trajectoire sur une grille devant la boule (manger, éviter, neige fraîche, bord de l'avalanche).
// joue({ hor, pas, sig, rate, peur, riche, neige, bord, saut, lag }) fabrique les autres niveaux.
const N = 23, DX = 14, X0 = -154, DS = 45, X = i => X0 + i * DX;
export const joue = (o = {}) => (game, t, act, m) => {
  const g = game.g, mu = 0.5 + g.m / 2, { hor = 1300, pas = 0.1, sig = 5, rate = 0.02,  peur = 1, riche = 1, neige = 1, bord = 1, saut = 1, lag = 0, graine = 1, pire = 0 } = o;
  if (!m.r) { let s = graine * 7919 + 13; m.r = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9E3779B9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }; m.next = 0; m.x = 200; m.q = []; m.vu = new Map(); act.down(200, 600); }
  if (g.phase !== 'run') return;
  if (t >= m.next) {
    m.next = t + pas; const R = g.r * g.z, big = g.r * 2, rows = Math.ceil(hor / DS), gain = Array.from({ length: rows }, () => new Float32Array(N));
    const p0 = g.p + (g.v * lag);
    for (const q of g.obs) {
      const d = q.p - p0; if (q.st || d < -10 || d > hor) continue; if (!m.vu.has(q)) m.vu.set(q, m.r() < rate); if (m.vu.get(q)) continue;   // objet pas remarqué
      const pp = q.va ? d / (1 - q.va / g.v) : d, k = Math.round(pp / DS); if (k >= rows || k < 0) continue;
      const mange = q.h <= big * (1 + pp * 0.00004), air = g.sauts.some(s => q.p > s.p && q.p < s.p + 520 && Math.abs(q.x - s.x) < 130), vol = g.alt > 0 && pp < 200;
      for (let i = 0; i < N; i++) {
        const dx = Math.abs(X(i) - q.x);
        if (q.k === 'gondole') { const s = g.sauts.find(s => s.x === q.x && q.p - s.p < 700 && q.p > s.p); if (dx < R + 22 && s) gain[k][i] += 160 * mu * riche * saut; }
        else if (mange) { if (dx < R * 0.92 + q.rp * 0.7 - 4) gain[k][i] += (q.v * g.m + q.h * 1.2) * riche * (pire ? -1 : 1); }
        else if (!air && !vol && dx < R * 0.62 + q.rp * 0.62 + 6) for (const j of [k - 1, k, k + 1]) if (j >= 0 && j < rows) gain[j][i] -= 420 * mu * peur;
      }
    }
    for (let k = 0; k < rows; k++) {
      const p = p0 + k * DS, V = g.vagues.find(v => p > v.a - 40 && p < v.b), ps = g.pistes.filter(l => p > l.a && p < l.b), lv = g.laves.filter(l => p > l.a - 20 && p < l.b + 10), sa = g.sauts.find(s => p > s.p && p < s.p + 560), fin = p > g.end - 60;
      for (let i = 0; i < N; i++) {
        const x = X(i); let w = -Math.max(0, Math.abs(x) - (g.HW - R * 0.55)) * 9 - Math.abs(x) * 0.02; if (neige && !ps.some(l => Math.abs(x - l.x(p)) < l.w)) w += 7 * neige;
        if (V) { const s = V.s * x - V.e(p); if (s + R * 0.3 > 0) w -= 260 * mu * peur; else if (s + R > -38) w += 30 * mu * bord; }
        if (lv.length && !(sa && Math.abs(x - sa.x) < 90) && !(g.alt > 30 && k < 5)) for (const l of lv) if (x > l.x0 - R * 0.3 + 6 && x < l.x1 + R * 0.3 - 6) w -= 130 * mu * peur;
        if (sa && p < sa.p + 60 && Math.abs(x - sa.x) < 55) w += 60 * saut;
        if (fin) w -= Math.abs(x - g.octX(g.end)) * 6 * (o.vise ?? 1);
        gain[k][i] += w;
      }
    }
    const val = Array.from({ length: rows + 1 }, () => new Float32Array(N)), to = Array.from({ length: rows }, () => new Int8Array(N)), J = Math.max(1, Math.round((o.vif ?? 400) * DS / g.v / DX));
    for (let k = rows - 1; k >= 0; k--) for (let i = 0; i < N; i++) { let b = -1e9, a = i; for (let j = Math.max(0, i - J); j <= Math.min(N - 1, i + J); j++) { const v = val[k + 1][j] - Math.abs(j - i) * 1.6; if (v > b) { b = v; a = j; } } val[k][i] = gain[k][i] + b; to[k][i] = a; }
    let i = Math.max(0, Math.min(N - 1, Math.round((g.x + 154) / DX))); for (let k = 0; k < (o.av ?? 2) && k < rows; k++) i = to[k][i]; m.q.push([t + lag, X(i) + (m.r() + m.r() + m.r() - 1.5) * 2 * sig]);
  }
  while (m.q.length && m.q[0][0] <= t) { const w = m.q.shift()[1]; m.x += (w - g.tx) / 1.3; act.move(m.x, 600); }
};
export default joue();
