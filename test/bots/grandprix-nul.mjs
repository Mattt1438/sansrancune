// Débutant : freine quand le virage lui semble proche, sans tenir compte de sa vitesse ni de la courbe, et garde le doigt un peu au hasard.
export const debute = ({ loin = 0.42, flou = 0.17, tient = 0.42 } = {}) => (game, t, act, mem) => {
  const { e, C, fini } = game.g; if (fini) return; const st = C.stands[e.ip], vi = C.virages[e.iv], cb = C.courbes.find(c => c.s0 > e.s), piege = cb && Math.sin(cb.s0) > 0.4 ? cb.s0 : 1e9, but = Math.min(st?.s ?? 1e9, vi?.s0 ?? 1e9, piege), oc = e.octs[e.io];
  if (mem.but !== but) { mem.but = but; mem.a = loin + (Math.random() + Math.random() - 1) * 2 * flou; mem.d = tient * (0.6 + Math.random() * 0.8); mem.fait = 0; }
  if (mem.j) { if (t >= mem.j && (!(st && st.s === but) || e.v < 2 || e.s > but + 88)) { mem.j = 0; act.up(200, 610); } return; }
  const pres = oc?.on ? (oc.x - e.s - 70) / Math.max(80, e.v) : (but - e.s) / Math.max(80, e.v); if (e.service > 0) return;
  if ((!mem.fait || oc?.on) && pres < mem.a && pres > 0 && e.v > 150) { mem.fait = !oc?.on; mem.j = t + mem.d; act.down(200, 610); }
};
export default debute();
