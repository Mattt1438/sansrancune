// Bon joueur : regarde les deux côtés, choisit le chemin le plus court jusqu'à la sortie, tourne vite et ralentit à l'approche du trou.
const { devant, chemin, P } = await import(typeof document === 'undefined' ? '../../public/games/tourneboule.js' : '/games/tourneboule.js');
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;   // écart type 1 environ
// vite : vitesse de croisière (rad/s), pense : temps de lecture à chaque anneau (s), vise : erreur sur l'endroit du trou (rad), retard : l'image vue date d'autant (s),
// choix : court | hasard | proche (le trou le plus près, sans regarder plus loin, ni les épines si aveugle) | gauche, oct : fait lâcher Octave, etoile : prend celles qui coûtent peu, decale : doigt décalé (px)
export const joue = ({ vite = 3.4, pense = 0.24, vise = 0.05, retard = 0, choix = 'court', aveugle = '', oct = true, etoile = 0.6, frein = 6, decale = 0, erreur = 0.04, pas = 0.05 } = {}) => (G, t, act, mem) => {
  const g = G.g, dt = Math.min(0.1, t - (mem.t ?? t - pas)); mem.t = t; mem.a ??= 0.9;
  const doigt = (a, r = 130) => [P.cx + Math.cos(a) * r + decale, P.cy + Math.sin(a) * r];
  if (!mem.bas) { mem.bas = 1; act.down(...doigt(mem.a)); return; } if (g.fini || g.phase === 'attente') return;
  (mem.film ||= []).push({ t, k: g.k, i: g.i, th: g.w.th, phase: g.phase, om: g.w.om, x: g.x, y: g.y }); while (mem.film.length > 1 && mem.film[1].t <= t - retard + 1e-6) mem.film.shift();
  const v = { ...mem.film[0] }, w = g.roues[v.k]; let om = 0; if (v.phase === 'joue' && v.i < w.n) v.th -= Math.max(-0.6, Math.min(0.6, Math.atan2(v.y, v.x) - Math.PI / 2 || 0)) * w.anneaux[v.i].sens;   // il vise Pépin, pas le bas de la roue
  if (v.phase === 'joue' && v.i < w.n) {
    const cle = v.k + '/' + v.i + '/' + g.piques; if (mem.cle !== cle) { mem.cle = cle; mem.quand = t + pense * (0.6 + Math.random() * 0.8) * (v.i ? 1 : 1.5); mem.s = 0; mem.err = gauss() * vise; }
    const o = w.oct; if (oct && o && v.i === 0 && !['vole', 'boude'].includes(o.phase)) om = 7;
    else if (t >= mem.quand) {
      const L = [-1, 1].map(s => ({ s, ...devant(w, v.i, v.th, s) }));
      if (!mem.s) {
        const ok = L.filter(q => q.quoi === 'trou'), c = chemin(w, v.i, v.th); mem.s = c?.s || 1;
        const l0 = aveugle ? L.filter(q => q.quoi !== 'mur') : ok; if (choix === 'hasard') mem.s = l0.length ? l0[Math.floor(Math.random() * l0.length)].s : 1; if (choix === 'proche') { const l = l0.sort((a, b) => a.d - b.d); mem.s = l[0]?.s || 1; } if (choix === 'gauche') mem.s = 1;
        if (Math.random() < erreur) mem.s = -mem.s;
        if (etoile && choix === 'court') for (const q of ok) if (q.s !== mem.s && w.etoiles.some(e => { if (e.pris || e.i !== v.i) return false; const A = w.anneaux[e.i], x = ((q.s * ((Math.PI / 2 - e.a) * A.sens - v.th)) % 6.2832 + 6.2832) % 6.2832; return x < q.d; })) { const n = chemin(w, v.i + 1, v.th + q.s * q.d); if (n && q.d + 0.35 + n.d - c.d < etoile) mem.s = q.s; }
      }
      let q = L[mem.s < 0 ? 0 : 1]; if (q.quoi === 'mur' || q.quoi === 'pique' && !aveugle) { const p = L[mem.s < 0 ? 1 : 0]; if (p.quoi === 'trou') { mem.s = -mem.s; q = p; } }
      // S'il hésite au bord du trou, il finit par bien viser.
      const but = q.quoi === 'trou' ? q.d + (t - mem.quand > 2 ? 0 : mem.err) : 1; om = mem.s * Math.min(vite, Math.max(0.5, Math.abs(but) * frein)) * (but < -0.05 ? -0.4 : 1);
    }
  }
  mem.om = (mem.om || 0) + (om - (mem.om || 0)) * Math.min(1, dt * 22); mem.a += mem.om * dt; act.move(...doigt(mem.a));
};
export default joue();
