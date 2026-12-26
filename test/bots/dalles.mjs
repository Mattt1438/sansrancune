// Bon joueur, avec une mémoire humaine modélisée : il ne lit jamais la réponse, seulement ce qu'il a retenu de chaque passage.
//  - empan C : longueur refaite sans faute une fois sur deux après un seul passage. L'erreur par pas croît vite au-delà.
//  - un pas mal retenu est senti comme douteux 3 fois sur 4 ; sinon il se trompe avec assurance.
//  - un pivot pèse comme un ou deux pas de plus à retenir (voir pivot), une dalle échangée se perd de vue parfois (troc),
//    sauf si on regarde un deuxième passage, montré à la bonne place.
// Les scores mesurés dépendent de ces hypothèses, pas de vrais joueurs.
export const BON = { C: 6.5, tape: 0.36, part: 0.45, pivot: 1.2, troc: 0.15, doute: 0.5, relit: 3, etoile: true, sent: 0.75, oubli: 0.012 };
export const joue = (o = {}) => {
  const J = { ...BON, ...o };
  return (game, t, act, mem) => {
    const g = game.g; if (g.fini) return; const tap = j => { const [x, y] = g.pos(j), b = J.bruit ?? 8; act.down(x + (J.dx || 0) + (Math.random() - 0.5) * 2 * b, y + (J.dy || 0) + (Math.random() - 0.5) * 2 * b); };
    if (mem.i !== g.i) Object.assign(mem, { i: g.i, vu: 0, su: [], quand: null, relire: J.fixe ?? null, et: 0 });
    const genre = k => g.genre().includes(k), L = g.L;
    // Fin d'un passage : ce qui entre en mémoire
    const passe = g.phase === 'libre' ? g.tour : g.phase === 'montre' && !g.i && g.lit === L - 1 ? 1 : g.tour - 1;
    if (passe > mem.vu) {
      const premier = mem.vu === 0; mem.vu = passe; mem.tv = t; if (J.auHasard && premier) { J.fixe = 1 + Math.floor(Math.random() * 3); J.etoile = Math.random() < 0.5; }
      const charge = L + (g.etoile >= 0 && J.etoile ? 0.6 : 0) + (premier && genre('pivot') ? J.pivot : 0), e = Math.min(0.9, 0.11 * Math.exp((charge - J.C) * 0.9));
      for (let k = 0; k < L; k++) {
        const s = mem.su[k], bord = k === 0 || k === L - 1 ? 0.4 : 1;                    // début et fin se retiennent mieux
        if (premier || !s.ok) { const rate = Math.random() < e * bord * (premier ? 1 : 0.7), ignore = premier && k > 0 && (J.ignore || []).some(genre), vole = premier && g.bouges?.includes(g.route[k]) && Math.random() < J.troc; mem.su[k] = { ok: !rate && !ignore && !vole, sent: !ignore && Math.random() < J.sent }; }
      }
      if (g.etoile >= 0 && (premier || !mem.et)) mem.et = Math.random() < 1 - Math.min(0.9, e * 1.3) ? 2 : Math.random() < 0.3 ? 1 : 0;      // 2 : bien vue, 1 : mal placée, 0 : oubliée
      const doutes = mem.su.filter(s => !s.ok && s.sent).length; mem.relire = J.fixe ? passe < J.fixe : doutes > 0 && passe < J.relit && Math.random() < (J.patience ?? 1); mem.quand = t + J.part * (0.8 + Math.random() * 0.4) + (J.retard || 0); mem.pasEt = g.L > 3 ? Math.floor(Math.random() * (L - 1)) : 1;
    }
    if (!g.i && !g.s && t > 0.6 && !mem.vu) return tap(g.route[0]);
    if (g.phase !== 'joue' && (mem.relire || !mem.vu || g.phase !== 'libre' && !(g.phase === 'montre' && g.tour > 1))) return;
    if (g.phase === 'joue' && mem.quand == null) mem.quand = t + J.tape; if (t < mem.quand) return; mem.quand = t + J.tape * (0.75 + Math.random() * 0.5);
    const libre = j => !g.dalles[j].ok && !g.dalles[j].bas;
    if (J.etoile && mem.et && g.etoile >= 0 && !g.prise && g.k > mem.pasEt) { const m = mem.et; mem.et = 0; if (m === 2) return tap(g.etoile); const v = voisins(g, g.etoile).filter(j => libre(j) && j !== g.route[g.k]); if (v.length) return tap(v[Math.floor(Math.random() * v.length)]); }
    const s = !g.i ? { ok: true } : mem.su[g.k] || { ok: false, sent: true }; if (s.ok && Math.random() < J.oubli * (t - mem.tv)) { s.ok = false; s.sent = true; }
    if (s.ok) return tap(g.route[g.k]);
    if (s.sent && !s.hes) { s.hes = true; mem.quand = t + J.doute; return; }              // il hésite, puis tente une voisine
    const de = g.k ? g.route[g.k - 1] : g.route[0], v = voisins(g, de).filter(libre); if (!g.k) v.push(de); tap(v.length ? v[Math.floor(Math.random() * v.length)] : g.route[g.k]);
  };
};
export const voisins = (g, j) => g.dalles.map((p, i) => i).filter(i => i !== j && Math.max(Math.abs(g.dalles[i].u - g.dalles[j].u), Math.abs(g.dalles[i].v - g.dalles[j].v)) < 1.2);
export default joue();
