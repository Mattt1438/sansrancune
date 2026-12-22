// Joueur humain simulé : décide une fois par objet, réagit en retard, vise à peu près. Graine : --bot essaim-moyen.mjs?3
export const calc = (o, n) => Math.max(1, o.s === '×' ? Math.round(n * o.v) : o.s === '+' ? n + o.v : o.s === '−' ? n - o.v : Math.ceil(n / o.v));
const bon = o => o.s === '×' || o.s === '+', cx = (w, i) => w.cx ? w.cx[i] : (i - 1) * 100, net = (w, i) => w.pv[i] - (w.don?.[i] || 0);
// p : vue (distance de décision), juste (bon calcul), forme (bon plutôt que mauvais portail), evite, file (suit les isolés), mur, flou (erreur de visée), vite
export const joueur = (url, p) => {
  let a = 7 + +(new URL(url).search.slice(1) || 0) * 101; const r = () => (a = a * 16807 % 2147483647) / 2147483647; r();
  return (game, t, act, m) => {
    const g = game.g; if (!m.on) { m.on = 1; m.x = 200; m.but = 0; m.vu = new Set(); act.down(200, 600); }
    if (g.arrive) {
      const w = g.rangs.find(w => !w.mort && w !== g.mur);
      if (w && w.z - g.z < 330 && !m.vu.has(w)) { m.vu.add(w); const i = [0, 1, 2].sort((x, y) => net(w, x) - net(w, y))[0]; m.but = cx(w, r() < p.mur ? i : Math.floor(r() * 3)) + (r() - 0.5) * p.flou * 0.4; }
    } else {
      const e = g.ev.find(e => !e.passe && !e.mort && e.z > g.z), d = e ? e.z - g.z : 1e9;
      const vise = q => { const x = calc(q.o[0], g.n), y = calc(q.o[1], g.n), nets = bon(q.o[0]) !== bon(q.o[1]), i = r() < (nets ? p.forme : p.juste) === x >= y ? 0 : 1; m.but = (i ? 1 : -1) * 65 + (r() - 0.5) * p.flou * 0.4; };
      if (e && d < p.vue && !m.vu.has(e)) {
        m.vu.add(e);
        if (e.k === 'porte') { if (!e.lie) vise(e); }
        else if (e.risque) vise(g.ev.find(q => q.k === 'porte' && q.z > e.z));
        else if (r() < p.evite) {
          let b = 1e9; for (let x = -110; x <= 110; x += 20) { let c = 0; for (const o of g.ev) if (o.z === e.z && !o.passe) { if (o.k === 'mur') c += Math.max(0, Math.min(x + 40 - o.a, o.b - x + 40)); else if (o.k === 'esc') c += o.large ? 0 : Math.max(0, 130 - Math.abs(x - o.x)) * o.n; else if (o.k === 'barre') c += Math.max(0, o.lg + 30 - Math.abs(x - o.x)); else c += Math.max(0, 70 - Math.abs(x - o.x0 - o.amp * Math.sin(o.w * g.t + o.ph))); } if (c < b) { b = c; m.but = x; } }
          m.but += (r() - 0.5) * p.flou;
        }
      } else if (!e || d > p.vue) { const q = g.amis.find(a => !a.pris && a.z > g.z + 10 && a.z < g.z + 260); if (q && !m.vu.has(q)) { m.vu.add(q); if (r() < p.file) m.but = q.x + (r() - 0.5) * p.flou * 1.3; } }
    }
    m.x += Math.max(-p.vite, Math.min(p.vite, (m.but - g.tx) / 1.3)); act.move(m.x, 600);
  };
};
export default joueur(import.meta.url, { vue: 380, juste: 0.68, forme: 0.95, evite: 1, file: 1, mur: 0.7, flou: 70, vite: 14 });
