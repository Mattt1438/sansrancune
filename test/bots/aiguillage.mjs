// Bon joueur : règle d'abord l'aiguillage le plus pressé. Devant la boucle, il se demande si faire patienter ce train rapporte plus
// (partie jumelle simulée quelques secondes). `joue(réglages)` sert à tous les autres robots.
const { create, intrus, FOIS } = await import(globalThis.document ? '/games/aiguillage.js' : '../../public/games/aiguillage.js');
const { rng, Fx } = await import(globalThis.document ? '/core.js' : '../../public/core.js');
const muet = new Proxy({}, { get: () => () => {} }), CARRES = [0, ...FOIS.map((_, i) => FOIS.slice(0, i + 1).reduce((a, b) => a + b))];
// Premier train attendu à un aiguillage, sa distance, et la sortie qui mène à sa gare.
function juste(g, s) {
  const { E, S } = g.net; let b = null;
  for (const tr of g.trains) { if (tr.in >= 0) continue; let e = tr.e, d = -tr.s; for (let i = 0; i < 9; i++) { d += E[e].len; const n = E[e].b; if (n.sw >= 0) { if (S[n.sw] === s && (!b || d < b.d)) b = { tr, d }; break; } if (n.c >= 0) break; e = n.out[0]; } }
  if (b) b.out = Math.max(0, s.n.out.findIndex(o => E[o].r >> b.tr.c & 1 && E[o].b.k !== 'M')); return b;
}
function jumelle(g) {
  const t = create({ rng: rng(1), fx: new Fx(), snd: muet, vib() {}, pal: { bg: '#ffffff' }, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, score() {}, side() {}, end() {} });
  g.levels.forEach((L, i) => { t.g.levels[i] = { ...L, net: { ...L.net, S: L.net.S.map(s => ({ ...s })) } }; }); return t;
}
function essai(g, T, plan, fin) {        // plan : un bit par train qui se présente à la boucle (1 = il patiente), puis tout droit
  const G = T.g, st = g.st, vus = new Set(); let k = 0;
  for (const c of ['st', 'S', 'q', 'qi', 'ev', 'ph', 'pt', 'left', 'score', 'serie', 'over', 'shut', 'bis', 'id']) G[c] = g[c];
  G.net = G.levels[st].net; g.net.S.forEach((s, i) => Object.assign(G.net.S[i], { st: s.st, pend: s.pend, busy: s.busy })); G.msg = G.oct = null; G.junk = []; G.cow = g.cow && { ...g.cow };
  G.trains = g.trains.map(t => ({ ...t, cars: t.cars.slice(), hist: t.hist.slice(), aim: null }));
  for (let i = 0; i < fin * 40 && G.st === st && !G.over; i++) {
    for (const s of G.net.S) { const f = juste(G, s); if (!f) continue; if (!s.spring) { if (!s.busy && !(f.tr.hide > 0)) s.st = f.out; continue; } const c = f.tr.id + ':' + f.tr.hist.length; if (f.d < 26 && !vus.has(c)) { vus.add(c); const b = plan >> k++ & 1; if (s.busy) s.pend = !!b; else s.st = b; } }
    if (G.cow?.ph === 'broute') G.cow.taps = 2; T.update(1 / 40);
  }
  return G.trains.reduce((v, t) => v + (t.bad ? 0 : (9.5 + Math.min(G.serie, 10)) * CARRES[t.cars.length]), G.score) + (G.left - g.left) * 30;
}
export const joue = ({ pace = 0.55, react = 0.45, seen = 2.8, err = 0.04, boucle = 2, plans = 2, fin = 7, slap = true } = {}) => (game, t, act, mem) => {
  const g = game.g, { E, S } = g.net, rnd = () => { let x = mem.s = (mem.s ?? 1) + 0x6D2B79F5 | 0; x = Math.imul(x ^ x >>> 15, 1 | x); x ^= x + Math.imul(x ^ x >>> 7, 61 | x); return ((x ^ x >>> 14) >>> 0) / 2 ** 32; };
  if (g.ph !== 'jeu') { mem.next = t + react; return; } if (t < (mem.next ?? react)) return;
  const vu = mem.vu ??= new Map(), go = (x, y) => { act.down(x, y); act.up?.(x, y); mem.next = t + pace * (0.7 + 0.6 * rnd()); };
  for (const tr of g.trains) if (!vu.has(tr.id)) vu.set(tr.id, t);
  const v = g.cow; if (v?.ph === 'broute' && g.trains.some(tr => tr.e === v.e && tr.wait > 0.3)) return go(v.x, v.y - 14);
  const cand = [];
  for (const s of S) {
    const f = juste(g, s); if (!f || t - vu.get(f.tr.id) < react || f.tr.bad) continue;
    const eta = f.d / Math.max(40, f.tr.vv); let veut = f.out;
    if (s.spring) {
      if (!boucle || f.d > 64) continue;
      if (f.tr.hide > f.d + 60) veut = 1; else if (boucle < 2) veut = 0; else if (boucle === 3) veut = f.tr.hist.includes(g.net.loop.i) ? 0 : 1; else if (boucle === 4) veut = intrus(g) === f.tr && !f.tr.hist.includes(g.net.loop.i) ? 1 : 0;
      else if (boucle === 5) { const k = g.st + ':' + f.tr.id + ':' + f.tr.hist.length; veut = mem.plan[k] ??= intrus(g) === f.tr ? 1 : 0; }   // rejoue le plan retenu des essais passés
      else { const cle = f.tr.id + ':' + f.tr.hist.length + ':' + f.tr.cars.length; if (mem.cle !== cle) { const T = mem.T ??= jumelle(g); let b = -1e9; mem.cle = cle; for (let i = 0; i < plans; i++) { const n = essai(g, T, i, fin) - (i & 1) * 4; if (n > b) { b = n; mem.veut = i & 1; } } } veut = mem.veut; }
    } else if (f.tr.hide > 0 || eta > seen) continue;
    if (veut !== (s.spring && s.busy ? +s.pend : s.st ^ +s.pend)) cand.push({ s, eta });
  }
  if (!cand.length) { if (g.oct?.ph === 'tend' && slap && g.oct.t > 0.6) return go(S[g.oct.sw].x, S[g.oct.sw].y); if (v?.ph === 'broute' && slap) go(v.x, v.y - 14); return; }
  const c = rnd() < err ? S[Math.floor(rnd() * S.length)] : cand.sort((a, b) => a.eta - b.eta)[0].s; go(c.x, c.y);   // parfois le doigt se trompe de bouton
};
export default joue();
