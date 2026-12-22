// Joueurs de Soute. Chaque coup : regarder (pace), tourner en tapant, prendre, porter, lâcher.
// plan : coups imaginés d'avance. large : pistes gardées à chaque coup. vue : bagages regardés parmi les six. err : part de gestes étourdis.
// mode : 'hasard', 'premier' (premier endroit libre), 'droit' (ne tourne jamais), 'sourd' (ignore les primes), 'primes' (ne charge que ce qui a une prime), 'preuve' (suit la solution).
let form, BAG;                             // prêtés par le jeu : le robot tourne aussi dans la page
const POUR = { fish: 2 };
export const joue = ({ pace = 0.7, plan = 1, large = 6, vue = 6, err = 0, mode = '', port = 0.35, tape = 0.12 } = {}) => {
  // Meilleures poses d'un bagage dans une soute G (0 vide, 1 plein, 2 aquarium).
  const poses = (G, p, L, sourd, exact) => {
    const W = L.w, H = L.h, out = [], vus = new Set(), pay = BAG[p.k].pay;
    for (let t = 0; t < (mode === 'droit' ? 1 : 4); t++) {
      const f = form(p.k, (p.r + t) % 4, p.m), sig = f.q.map(q => q.join()).sort().join(';'); if (vus.has(sig)) continue; vus.add(sig);
      const libre = (x, y) => y + f.h <= H && f.q.every(([a, b]) => !(y + b >= 0 && G[(y + b) * W + x + a]));
      for (let x = 0; x + f.w <= W; x++) {
        let y = -f.h; while (libre(x, y + 1)) y++; if (y < 0) continue;       // tout tombe du haut
        let s = 0, bad = false;
        const dans = (u, v) => f.q.some(([a, b]) => x + a === u && y + b === v), plein = (u, v) => u < 0 || u >= W || v >= H || G[v * W + u] > 0 || dans(u, v);
        for (const [a, b] of f.q) {
          const u = x + a, v = y + b; if (p.k === 'poisson' ? v > 0 && G[(v - 1) * W + u] : v + 1 < H && G[(v + 1) * W + u] === 2) { bad = true; break; }
          for (const [d, e] of [[-1, 0], [1, 0], [0, 1]]) if (!dans(u + d, v + e)) s += plein(u + d, v + e) ? 1 : 0;
          if (p.k !== 'poisson' && v && G[(v - 1) * W + u] > 0) s += 1.2;
          for (let w = v + 1; w < H && !plein(u, w); w++) s -= 4;                       // vide recouvert
          if (p.k === 'poisson' && !sourd) s -= v * 7; s += v * 0.35;
        }
        if (bad) continue; s = s / Math.sqrt(f.q.length) + f.q.length * 0.9;
        // Trous d'une case, presque impossibles à boucher
        for (let v = Math.max(0, y - 1); v <= Math.min(H - 1, y + f.h); v++) for (let u = Math.max(0, x - 1); u <= Math.min(W - 1, x + f.w); u++) if (!plein(u, v) && v && plein(u - 1, v) && plein(u + 1, v) && plein(u, v + 1) && plein(u, v - 1)) s -= 3;
        if (pay && !sourd) s += p.k === 'chat' ? (L.eye && dans(...L.eye) ? 9 : -3) : p.k === 'octave' ? 12 : p.k === 'glaciere' ? (L.cold ? (f.q.some(([a, b]) => L.cold.some(([u, v]) => Math.abs(u - x - a) + Math.abs(v - y - b) === 1)) ? 8 : -4) : 0) : 1;
        out.push({ p, t, f, x, y, s });
      }
    }
    return out;
  };
  const pose = (G, m, L) => { const N = G.slice(); for (const [a, b] of m.f.q) N[(m.y + b) * L.w + m.x + a] = m.p.k === 'poisson' ? POUR.fish : 1; return N; };
  return (game, t, act, mem) => {
    ({ form, BAG } = game); const g = game.g, h = () => { mem.s = Math.imul((mem.s ?? 12345) ^ (mem.s ?? 12345) >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0; return ((mem.s ^ mem.s >>> 13) >>> 0) / 4294967296; };
    if (mem.geste) {                       // un geste en cours
      const q = mem.geste; if (g.ph !== 'jeu') { mem.geste = null; act.up(-50, 900); return; }
      if (q.lv !== g.lv) { mem.geste = null; return; }
      const [x0, y0] = q.de;
      if (q.tours) { if (!q.bas) { act.down(x0, y0); q.bas = 1; q.t = t; } else if (t - q.t >= tape * 0.4) { act.up(x0, y0); q.tours--; q.bas = 0; q.t = t; if (q.tours) return; } return; }
      if (!q.pris) { if (t - q.t < tape * 0.5) return; act.down(x0, y0); q.pris = 1; q.t = t; return; }
      const u = port ? Math.min(1, (t - q.t) / port) : 1, [X, Y] = q.vers, e = u * u * (3 - 2 * u); act.move(x0 + (X - x0) * e, y0 + (Y - y0) * e);
      if (u >= 1) { act.up(X, Y); mem.geste = null; mem.next = t + pace * (0.75 + 0.5 * h()); } return;
    }
    if (g.ph !== 'jeu') { mem.next = t + pace; return; } if (t < (mem.next ?? pace)) return;
    const L = { ...g.L, cold: g.bags.filter(p => p.k === 'glaciere').flatMap(p => game.F(p).q.map(([a, b]) => [p.gx + a, p.gy + b])) }; if (!L.cold.length) L.cold = null;
    const G = g.grid.flat().map(p => p ? p.k === 'poisson' ? 2 : 1 : 0); let l = [...g.belt[0], ...g.belt[1]].filter(p => p.at === 'tapis' && Math.abs(p.x - game.rest(p)[0]) < 20);
    const joueCoup = m => { const [x, y] = [m.p.x, m.p.y], r = m.p.r; m.p.r = (r + m.t) % 4; const vers = game.finger(m.p, m.x, m.y, y); m.p.r = r; mem.geste = { lv: g.lv, de: [x, y], vers, tours: m.t, t: -9 }; };
    if (mode === 'preuve') { for (const p of l) { const q = p.sol; if (!q) continue; const f = form(q.k, q.r, q.m); if (f.q.every(([a, b]) => q.y + b + 1 >= L.h || G[(q.y + b + 1) * L.w + q.x + a] || f.q.some(([c, d]) => c === a && d === b + 1))) return joueCoup({ p, t: (q.r - p.r + 4) % 4, x: q.x, y: q.y }); } return; }
    if (mode === 'primes') l = l.filter(p => BAG[p.k].pay);
    while (l.length > vue) l.splice(Math.floor(h() * l.length), 1);
    let c = l.flatMap(p => poses(G, p, L, mode === 'sourd')); if (!c.length) { mem.next = t + 0.3; if (l.length === 6 || l.length === g.belt.flat().length) { mem.vide = (mem.vide || 0) + 1; if (mem.vide > 2 && g.free && mode !== 'hasard') { mem.vide = 0; act.down(...game.BTN()); act.up(...game.BTN()); } } return; } mem.vide = 0;
    if (mode === 'hasard' || h() < err) return joueCoup(c[Math.floor(h() * c.length)]);
    if (mode === 'premier') { const p = c[0].p; return joueCoup(c.filter(m => m.p === p && m.t === c[0].t).sort((a, b) => b.y - a.y || a.x - b.x)[0]); }
    // Recherche : on garde les meilleures pistes et on imagine les coups suivants.
    let pistes = c.sort((a, b) => b.s - a.s).slice(0, large).map(m => ({ m, s: m.s, G: pose(G, m, L), l: l.filter(p => p !== m.p) })), best = pistes[0];
    for (let d = 1; d < plan; d++) {
      const n = pistes.flatMap(q => q.l.flatMap(p => poses(q.G, p, L, mode === 'sourd')).sort((a, b) => b.s - a.s).slice(0, large).map(m => ({ m: q.m, s: q.s + m.s, q, k: m })));
      if (!n.length) break; pistes = n.sort((a, b) => b.s - a.s).slice(0, large * 2).map(o => ({ ...o, G: pose(o.q.G, o.k, L), l: o.q.l.filter(p => p !== o.k.p) })); best = pistes[0]; const plein = pistes.find(o => o.G.every(Boolean)); if (plein) { best = plein; break; }
    }
    joueCoup(best.m);
  };
};
export default joue({ pace: 0.85, plan: 2, vue: 5, err: 0.05 });
