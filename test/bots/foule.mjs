// Bon joueur. Un robot connaît la réponse : celui-ci fait semblant de chercher, comme un œil humain.
// MODÈLE (tous les chiffres en dépendent) : il lit l'affiche, puis examine les gens un par un, ceux qui ressemblent d'abord ; plus on ressemble à la cible, plus l'examen est long,
// plus la confusion est possible. Il peut passer sur la cible sans la voir. Il ne revient sur personne avant d'avoir fait le tour.
const { place, ressemble, eclaire, deDos } = await import(typeof document === 'undefined' ? '../../public/games/foule.js' : '/games/foule.js');
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
// lire : lecture de l'affiche (s) ; c0, c1 : durée d'un regard, sans et avec ressemblance ; rate : passe sur la cible sans la voir ; confond : prend un sosie parfait pour elle ; main : temps du geste ; bruit : erreur du doigt (px)
// guide : attirance de l'œil vers ce qui ressemble ; octave(prime relative, part de foule déjà vue) : faut-il encore le chercher ? ; aveugle : joue ce genre de tableau comme si de rien n'était ; retard : s'ajoute au geste
export const BON = { lire: 0.42, c0: 0.035, c1: 0.17, rate: 0.1, confond: 0.05, main: 0.34, bruit: 7, guide: 1.1, octave: (m, vu) => m * (0.35 + vu) > 1.2, retard: 0, decale: 0, aveugle: [] };
export const joue = (o = {}) => { const J = { ...BON, ...o }; return (game, t, act, mem) => {
  const g = game.g, b = g.b, sourd = J.aveugle.includes(b.k); if (g.fini || g.phase !== 'jeu') return;
  if (mem.b !== b) Object.assign(mem, { b, v: g.version, vus: new Map(), libre: t + J.lire * (0.8 + Math.random() * 0.4) + (g.n ? 0.12 : 0) + (b.k === 'danse' ? 0.45 : 0), vise: null, oct: null, pepin: null, tour: 0, der: null });
  else if (mem.v !== g.version) { mem.v = g.version; if (!mem.vise && !mem.pepin && !sourd) { mem.vus.clear(); mem.der = null; mem.libre = t + J.lire * 0.75; } }   // l'affiche a changé : s'il l'avait repéré, il le tient encore
  if (mem.vise) { if (t < mem.tape) return; const [x, y] = place(b, mem.vise, g.T - (sourd ? J.main : J.retard)), a = Math.random() * 6.28; act.down(x + gauss() * J.bruit + Math.cos(a) * J.decale, y - 25 * b.s + gauss() * J.bruit + Math.sin(a) * J.decale); if (mem.vise === mem.pepin) mem.pepin = null; mem.vise = null; mem.libre = t + 0.15; return; }
  const vise = p => { mem.vise = p; mem.tape = t + J.main * (0.85 + Math.random() * 0.3) + J.retard; }, la = b.gens.filter(p => !p.ko && !p.parti);
  while (mem.libre <= t) {
    const part = mem.vus.size / la.length, chasse = b.oct && J.octave(b.mult, part);
    if (mem.der) {                                               // fin d'un regard
      const { p, s } = mem.der; mem.der0 = chasse; mem.der = null; if (b.k !== 'ronde' || Math.random() < 0.75) mem.vus.set(p, 1);                                                                    // dans la ronde, on perd le fil de qui on a déjà vu
     
      if (sourd && b.k === 'danse') { if (Math.random() < 0.3) return vise(p); }                                                                      // tous pareils : il en prend un
      else if (p.moi && !(sourd && b.k === 'copie' && b.copie)) { if (Math.random() > J.rate / (1 + mem.tour)) { mem.pepin = p; if (!chasse) return vise(p); } }
      else if (p.oct) { if (J.octave(b.mult, 1) && Math.random() < (mem.der0 ? 0.85 : 0.4)) return vise(p); }   // sans le chercher, on le remarque moins souvent
      else if (Math.random() < (sourd && s > 0.99 ? 1 : sourd && b.k === 'volte' && deDos(b, g.T) && p.look.h === g.cible.h ? 0.4 : J.confond) * s ** 4) return vise(p);
    }
    if (mem.pepin && !(b.oct && J.octave(b.mult, mem.vus.size / la.length) && mem.vus.size < la.length)) return vise(mem.pepin);
    const suspect = p => b.k === 'nuit' && !eclaire(b, p, g.T) && p.look.h === g.cible.h && p.look.o === g.cible.o && p.look.m === g.cible.m;   // dans le noir, sa silhouette convient : à confirmer sous la lumière
    if (sourd && b.k === 'nuit') { const p = la.find(p => suspect(p) && !mem.vus.has(p)); if (p && Math.random() < 0.3) return vise(p); }
    const tout = la.filter(p => !mem.vus.has(p)), reste = tout.filter(p => !suspect(p)); if (tout.length && !reste.length) { mem.libre = t + 0.05; return; }
    if (!reste.length) { mem.vus.clear(); mem.tour++; continue; }
    if (b.k === 'volte' && deDos(b, g.T) && !sourd) { mem.libre = t + 0.05; return; }                                            // de dos, on ne voit pas les mines
    let q = null, m = -1e9; for (const p of reste) {
      const s = b.k === 'danse' ? 0.35 : p.oct ? 0.5 : ressemble(p.look, sourd ? b.cible : g.cible), sombre = !eclaire(b, p, g.T), saut = p.moi && g.T > 6.5 ? 3 : 0, d = mem.la ? Math.hypot(...place(b, p, g.T).map((v, i) => v - mem.la[i])) / 420 : 0, n = J.guide * s + gauss() * 0.45 - d - (sombre ? 0.7 : 0) + saut;
      if (n > m) { m = n; q = { p, s, sombre }; }
    }
    mem.la = place(b, q.p, g.T); mem.der = q; mem.libre += (J.c0 + J.c1 * q.s ** 2) * (0.7 + Math.random() * 0.6) * (q.sombre && !sourd ? 2.2 : 1) * (b.k === 'ronde' && !sourd ? 1.35 : 1) * (chasse && !mem.pepin ? 1.3 : 1);
  }
}; };
export default joue();
