// Joueurs de Balance. Chaque mobile : regarder et calculer (think), puis porter les objets un par un (port secondes par geste, pace entre deux).
// err : part de calculs faux, qui donnent un mobile à une unité près ou pire. mode : 'hasard', 'pente' (débutant : corrige le côté qui penche),
// 'prudent' (ne lit que l'écran : promène l'objet, lit le cadran, ne lâche le dernier que si tout est droit, sinon l'échange avec un autre),
// 'palpe' (promène l'objet devant n crochets, vue secondes chacun, garde le plus droit), 'presque' (prend la première pose à peu près), 'pire' (la pose la plus penchée), 'preuve' (solution connue, colis compris).
export const joue = ({ think = 2, per = 0.9, pace = 0.25, port = 0.4, err = 0.1, mode = '', attend = true, vue = 0.6, n = 3, aveugle = false } = {}) => {
  const rnd = mem => { mem.s = Math.imul((mem.s ?? 12345) ^ (mem.s ?? 12345) >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0; return ((mem.s ^ mem.s >>> 13) >>> 0) / 4294967296; };
  const cherche = (game, ws, ok) => { const l = []; game.every(game.g.m, ws, (p, e) => { if (ok(e)) l.push([e, p.slice()]); }); return l; };
  const m0 = g => g.m.beams.reduce((s, b) => s + Math.abs(b.T), 0);
  return (game, t, act, mem) => {
    const g = game.g, h = () => rnd(mem); if (mem.pr && (g.ph !== 'jeu' || mem.i !== g.i)) { mem.pr = null; act.up(-60, 900); }
    if (mem.geste) {
      const q = mem.geste; if (q.i !== g.i || g.ph !== 'jeu') { mem.geste = null; act.up(-60, 900); return; }
      if (!q.pris) { [q.x, q.y] = game.mid(q.o); act.down(q.x, q.y); q.pris = 1; q.t = t; return; }
      if (q.vus) {                         // palper : un crochet après l'autre, en lisant le cadran
        const k = q.vus[q.j], w = q.j < q.vus.length ? k : q.h, [X, Y] = w ? game.finger(w, q.o) : [200, 690]; q.fx ??= q.x; q.fy ??= q.y; const u = Math.min(1, (t - q.t) / (q.j ? port * 0.5 : port)); act.move(q.fx + (X - q.fx) * u, q.fy + (Y - q.fy) * u); if (u < 1 || t - q.t < (q.j ? port * 0.5 : port) + (q.j < q.vus.length ? vue : 0.05)) return;
        const suite = () => { q.fx = X; q.fy = Y; q.t = t; q.j++; };
        if (q.j < q.vus.length) { if (g.hand?.on === k) { const s = m0(g); q.bien ??= []; q.bien.push([s, k]); } suite(); if (q.j === q.vus.length) { const l = (q.bien || []).sort((a, b) => a[0] - b[0]), plein = g.m.objs.every(o => o.h || o === q.o); q.h = l[0]?.[1]; if (plein && l[0]?.[0] > 1 && l[0][1] === q.from) q.h = h() < 0.5 ? null : l[Math.floor(h() * l.length)][1]; } return; }
        act.up(X, Y); mem.geste = null; mem.next = t + pace * (0.7 + 0.6 * h()); return;
      }
      const u = port ? Math.min(1, (t - q.t) / port) : 1, e = u * u * (3 - 2 * u), [X, Y] = q.h ? game.finger(q.h, q.o) : [200, 690]; act.move(q.x + (X - q.x) * e, q.y + (Y - q.y) * e);
      if (mode === 'pente' && !aveugle && u >= 1 && g.tries && !(q.re > 1) && g.m.objs.every(o => o.h || o === q.o) && game.lamps(Math.max(...g.m.beams.map(b => Math.abs(b.T)))) > 3) {   // il a déjà vu un verdict : si ça penche fort sous ses yeux, il essaie ailleurs avant de lâcher
        const l = g.m.free.filter(k => k !== q.h && k !== q.o.h); q.re = (q.re || 0) + 1; q.h = l[Math.floor(h() * l.length)]; q.x = X; q.y = Y; q.t = t; return; }
      if (u >= 1) { act.up(X, Y); mem.geste = null; mem.next = t + pace * (0.7 + 0.6 * h()); } return;
    }
    if (g.ph !== 'jeu' || g.y < -120) return; const m = g.m, objs = m.objs, free = m.free;
    if (mem.i !== g.i) { mem.i = g.i; mem.plan = null; mem.next = t + (think + per * (objs.length - 2) * m.beams.length ** 0.5) * (0.75 + 0.5 * h()); mem.tries = g.tries; mem.etat = ''; }
    if (t < mem.next) return; if (g.pep.st === 'presque' && (g.i || !mode.match(/^(|pente|palpe)$/)) || attend && g.due) return;   // il regarde Pépin ; au premier mobile, le texte lui dit d'échanger
    if (g.pep.st === 'presque') { if (g.pep.t < 0.85) return; const [a, b] = objs; mem.geste = { i: g.i, o: a, h: b.h }; mem.plan = null; return; }
    const porte = (o, k) => { mem.geste = { i: g.i, o, h: k }; };
    if (mode === 'palpe') {                // prend le plus lourd qui reste, sinon un objet au hasard, et essaie des crochets sans lâcher
      const libre = objs.filter(o => !o.h).sort((a, b) => b.w - a.w), o = libre[0] || objs[Math.floor(h() * objs.length)], l = free.filter(k => libre.length < 1 || !k.o || h() < 0.3);
      for (let i = l.length; --i > 0;) { const j = Math.floor(h() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } mem.geste = { i: g.i, o, vus: l.slice(0, n), j: 0, from: o.h }; return;
    }
    if (mode === 'prudent') {
      const lu = () => m.beams.reduce((s, b) => s + (game.lamps ? game.lamps(b.T) : Math.min(8, Math.abs(b.T))), 0), q = mem.pr;
      if (!q) {
        const libre = objs.filter(o => !o.h).sort((a, b) => b.w - a.w), sac = l => { l = l.slice(); for (let i = l.length; --i > 0;) { const j = Math.floor(h() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
        let o = libre[0], l, but;          // le plus lourd de l'étagère vise les crochets libres ; le dernier passe devant tous les crochets
        if (libre.length === 1 && mem.rate === g.i) { const a = objs.filter(o => o.h), s = a.filter(o => !m.beams[o.h.b].flat); o = sac(s.length > 1 ? s : a)[0]; but = sac(a.filter(z => z !== o))[0]?.h; mem.rate = -1; if (!but) o = libre[0]; }   // rien de droit : il échange deux objets accrochés, au hasard
        o ??= objs[Math.floor(h() * objs.length)]; l = sac(libre.length > 1 ? free.filter(k => !k.o) : free.filter(k => k !== o.h)).slice(0, libre.length > 1 ? 3 : 5);
        const [x, y] = game.mid(o); act.down(x, y); mem.pr = { o, but, seul: libre.length < 2, l, j: 0, x, y, fx: x, fy: y, t, lus: [] }; return;
      }
      if (g.hand?.o !== q.o) { mem.pr = null; return; }
      const fini = k => { act.up(...(k ? game.finger(k, q.o) : [200, 690])); mem.pr = null; mem.next = t + (pace + (k ? 0 : think * 0.4)) * (0.7 + 0.6 * h()); };
      const k = q.but || q.l[q.j], [X, Y] = k ? game.finger(k, q.o) : [200, 690], d = q.j ? port * 0.6 : port, u = Math.min(1, (t - q.t) / d); act.move(q.fx + (X - q.fx) * u, q.fy + (Y - q.fy) * u); if (u < 1) return;
      if (q.but || !k) { if (!k) mem.rate = g.i; return fini(k); }
      if (t - q.t < d + vue) return;
      const e = lu(); if (q.seul && !e) return fini(k); q.lus.push([e, k]); q.fx = X; q.fy = Y; q.t = t;
      if (++q.j === q.l.length && !q.seul) q.but = q.lus.sort((a, b) => a[0] - b[0])[0][1]; return;
    }
    if (mode === 'hasard' || mode === 'pente') {
      if (mode === 'pente') {              // commence par le plus lourd, le pose du côté qui remonte, puis échange deux objets
        const libre = objs.filter(o => !o.h).sort((a, b) => b.w - a.w), o = libre[0];
        const gain = (o, k) => { let s = 0; k.c.forEach((d, b) => { if (k.b === b || d) s += Math.abs(m.beams[b].T + d * o.w); }); return s; };
        if (o) { const l = free.filter(k => !k.o).sort((a, b) => gain(o, a) - gain(o, b)); return porte(o, l[Math.min(l.length - 1, h() < 0.35 ? 1 : 0)]); }
        const o2 = objs[Math.floor(h() * objs.length)], b = m.beams[o2.h.b], cible = free.filter(k => k !== o2.h && (h() < 0.4 || Math.sign(k.d - o2.h.d) === -Math.sign(b.T))); if (cible.length) porte(o2, cible[Math.floor(h() * cible.length)]); return;
      }
      const l = objs.filter(o => !o.h); if (l.length) return porte(l[Math.floor(h() * l.length)], (a => a[Math.floor(h() * a.length)])(free.filter(k => !k.o)));
      const o = objs[Math.floor(h() * objs.length)], a = free.filter(k => k !== o.h); return porte(o, a[Math.floor(h() * a.length)]);
    }
    // Le colis se pèse : on le pose seul, et on lit le cadran.
    const c = objs.find(o => o.k === 'colis' && !o.known);
    if (c && mode !== 'preuve' && mem.poids?.i !== g.i) {
      if (c.h) { mem.poids = { i: g.i, w: c.w }; mem.next = t + 0.8 + think * 0.3; mem.plan = null; return; }
      if (!objs.some(o => o.h)) return porte(c, free.filter(k => !k.o).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0]);
    }
    const ws = objs.map(o => o.w), sig = g.tries + ws.join();
    if (!mem.plan || mem.sig !== sig) {
      if (mem.sig && mem.plan && mem.sig !== sig && objs.every(o => o.h)) mem.next = t + think * 0.6 * (0.7 + 0.6 * h()); mem.sig = sig;
      let l = cherche(game, ws, e => e === 0); if (mode === 'presque') l = cherche(game, ws, e => e === 1).concat(l).slice(0, 1); if (mode === 'pire') l = cherche(game, ws, e => e > 0).sort((a, b) => b[0] - a[0]).slice(0, 1);
      else if (h() < err) { const f = cherche(game, ws, e => e > 0 && e < 5); if (f.length) l = [f[Math.floor(h() * f.length)]]; }
      if (!l.length) return; mem.plan = l.sort((a, b) => a[1].filter((k, i) => free[k] !== objs[i].h).length - b[1].filter((k, i) => free[k] !== objs[i].h).length)[mode === 'pire' ? 0 : 0][1]; if (t < mem.next) return;
    }
    const i = objs.findIndex((o, i) => o.h !== free[mem.plan[i]]); if (i >= 0) porte(objs[i], free[mem.plan[i]]); else mem.plan = null;
  };
};
export default joue({ think: 2.1, per: 1.15, err: 0.22 });
