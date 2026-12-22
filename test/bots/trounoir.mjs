// Bon joueur : calcule un chemin qui contourne les mines, puis vise le paquet le plus rentable pour le trajet.
const K = 0.68, S = 25, N = 41, far = (a, b, x, y) => Math.hypot(a - x, (b - y) / K);
export default (game, t, act, m) => {
  const g = game.g, R = g.R; if (!m.d) { m.d = new Float32Array(N * N); m.from = new Int16Array(N * N); m.next = 0; m.path = []; }
  if (t >= m.next || !m.path.length) {
    m.next = t + 0.3; const mines = g.objs.filter(o => o.k === 'mine' && !o.st), eat = g.objs.filter(o => !o.st && o.k !== 'mine' && o.c <= g.tier && !(o.z > 60));
    const lo = R - 14, hi = 1014 - R, lk = R * K - 14, hk = 1014 - R * K, free = (x, y) => x >= lo - 12 && x <= hi + 12 && y >= lk - 12 && y <= hk + 12 && !mines.some(q => far(x, y, q.x, q.y) < R + 7);
    const d = m.d.fill(1e9), at = Math.round(g.y / S) * N + Math.round(g.x / S), q = [at]; d[at] = 0; m.from.fill(-1);
    for (let h = 0; h < q.length; h++) { const c = q[h], cx = c % N, cy = c / N | 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const x = cx + i, y = cy + j, n = y * N + x, w = d[c] + Math.hypot(i, j) * S; if ((!i && !j) || x < 0 || y < 0 || x >= N || y >= N || w >= d[n] - 0.01 || !free(x * S, y * S)) continue; d[n] = w; m.from[n] = c; q.push(n); } }
    let best = 0, to = -1;
    for (let n = 0; n < N * N; n++) { if (d[n] > 1e8 || n === at) continue; const x = n % N * S, y = (n / N | 0) * S; let v = 0; for (const o of eat) if (Math.abs(o.x - x) < R && far(o.x, o.y, x, y) < R - o.r * 0.2 + 6) v += o === g.rocket ? 8000 : o.v; v /= d[n] + 40; if (n === m.to) v *= 1.25; if (v > best) { best = v; to = n; } }
    m.to = to; m.path = []; for (let n = to; n >= 0 && n !== at; n = m.from[n]) m.path.unshift(n);
  }
  while (m.path.length && Math.hypot(m.path[0] % N * S - g.x, (m.path[0] / N | 0) * S - g.y) < 14) m.path.shift();
  if (!m.path.length) return; const n = m.path[0], dx = n % N * S - g.x, dy = (n / N | 0) * S - g.y, l = Math.hypot(dx, dy) || 1;
  act.down(200, 520); act.move(200 + dx / l * 34, 520 + dy / l * 34);
};
