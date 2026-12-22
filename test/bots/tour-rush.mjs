// Pressé : ne cherche jamais l'ordre parfait, prend le plus court chemin vers Octave. Garde-fou : il doit rester sous 60 % du bon robot.
function short(g) {
  let F = [{ d: g.d, n: g.n, t: g.t, i: -1 }];
  while (F.length) {
    const H = new Map();
    for (const s of F) { if (s.n > g.L.boss) return s.i; s.d.forEach((_, i) => { const m = g.play(g.L, s.d, i, s.n, s.t); if (!m) return; const d = s.d.slice(); d[i]++; const k = d.join(); if ((H.get(k)?.n ?? 0) < m) H.set(k, { d, n: m, t: s.t + 1, i: s.i < 0 ? i : s.i }); }); }
    F = [...H.values()];
  }
  return -1;
}
export default (game, t, act, mem) => {
  const g = game.g; if (g.ph !== 'jeu') { mem.next = t + (mem.look ?? 1.2); return; }
  if (g.act || t < (mem.next ?? 1.2)) return;
  const i = short(g); mem.next = t + (mem.pace ?? 1.2); if (i >= 0) act.down(...g.at(i)); else if (g.n > g.L.boss) act.down(...g.bossAt());
};
