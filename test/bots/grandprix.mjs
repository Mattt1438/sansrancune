// Bon joueur : sent le point de freinage, à quelques centièmes près, et relâche quand la vitesse est bonne.
const { maxi, avance, suivant, P } = await import(typeof document === 'undefined' ? '../../public/games/grandprix.js' : '/games/grandprix.js');
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;   // écart type 1 environ
// tremble : erreur sur l'instant d'appui (s), biais : retard moyen (s), relache : erreur sur la vitesse au moment de relâcher (part),
// aveugle : ce qu'il ne voit pas ('huile', 'pluie', 'octave'), panneau : freine toujours au même panneau, sans regarder sa vitesse, hasard : se trompe de panneau
export const joue = ({ tremble = 0.045, biais = 0, relache = 0.06, retard = 0, aveugle = '', panneau = false, hasard = false, oubli = 0 } = {}) => (game, t, act, mem) => {
  const g = game.g, { e, C } = g; if (g.fini) return; const D = () => { if (!mem.d) { mem.d = 1; act.down(200, 610); } }, U = () => { if (mem.d) { mem.d = 0; act.up(200, 610); } };
  const demi = Math.min(0.03, (t - (mem.t ?? t)) / 2); mem.t = t;   // le robot ne joue que par à-coups : il anticipe d'un demi-pas
  if (e.service > 0 || e.course > 0 || e.grav > 0) { U(); mem.cle = null; return; }
  const vi = suivant(C, e), st = C.stands[e.ip], oc = e.octs[e.io], pit = st && st.s < (vi?.s0 ?? 1e9), but = pit ? st.s : vi?.s0 ?? 1e9, cle = pit ? 'p' + e.ip : 'v' + e.iv;
  if (mem.cle !== cle) { mem.cle = cle; mem.err = gauss() * tremble + biais; mem.rel = 1 + gauss() * relache; mem.fait = 0; mem.quand = null; mem.n = hasard ? 1 + Math.floor(Math.random() * 3) : 0; mem.oubli = Math.random() < oubli; }
  if (oc?.on && aveugle !== 'octave') { const d = oc.x - e.s, dv = Math.max(0, e.v - oc.v); mem.d ? (e.v < oc.v - 20 || d > 190) && U() : dv * dv / 1720 + dv * (0.05 + Math.abs(mem.err)) > d - 88 && D(); return; }
  const surHuile = q => e.s > q.s0 - e.v * (0.03 - mem.err * 0.5) && e.s < q.s1 + 4;
  if (aveugle !== 'huile' && C.huiles.some(surHuile)) return U();
  if (mem.oubli) return;
  if (mem.d) {                                                   // relâcher : la vitesse du virage est atteinte
    if (pit) { if (e.s > st.s + 88 || e.v < 2) { U(); mem.fait = 0; mem.quand = null; } return; }
    if (e.v <= vi.v * mem.rel) U(); return;
  }
  if (mem.fait) { if (e.v > maxi(C, e.s + e.v * 0.02) * 1.06 && e.s < but) D(); return; }
  if (panneau || hasard) { const n = hasard ? mem.n : pit ? 3 : vi.n; if (n && but - e.s < n * P.panneau - e.v * (mem.err + retard - demi) && e.v > (pit ? 5 : vi.v)) { mem.fait = 1; D(); } return; }
  let a = avance(C, e); if (aveugle === 'pluie' && C.mouille.some(m => e.s > m.s0 && e.s < m.s1)) a = (but - e.s - Math.max(0, e.v * e.v - (pit ? 0 : vi.v) ** 2) / 1720) / e.v;
  const x = mem.err + retard - demi; if (e.v <= (pit ? 5 : vi.v * 1.03)) return;            // x > 0 : en retard, x < 0 : en avance
  if (a <= Math.max(0.004, -x)) mem.quand ??= t + Math.max(0, x); if (mem.quand != null && t >= mem.quand - 1e-6) { mem.fait = 1; D(); }
};
export default joue();
