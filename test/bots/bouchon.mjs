// Joueur : cherche un vaisseau libre, d'autant plus longtemps que le parking est plein et qu'il y a peu de choix. Une flèche d'or se trouve plus vite.
// plan : 0 = au plus proche, 1 = suit l'or, 2 et plus = prévoit l'ordre des départs, de mieux en mieux (et réfléchit `pense` secondes avant d'entamer une cascade). Dégage Octave quand son chrono presse.
export const joueur = ({ base, cherche, erreur = 0, vip = true, police = true, plan = 1, pense = 0.3, fixe = 0 }) => (game, t, act, mem) => {
  const g = game.g, R = () => (mem.s = ((mem.s ?? 7) * 1103515245 + 12345) % 2147483648) / 2147483648;
  if (mem.late?.length && mem.late[0][0] <= t) { const [, s] = mem.late.shift(); act.down(s.cx, s.cy); }
  if (g.ph !== 'jeu') { mem.next = t + base * 0.8; return; }
  if (t < (mem.next ?? 0.8)) return;
  const near = l => l.reduce((a, b) => Math.hypot(b.cx - (mem.x ?? 200), b.cy - (mem.y ?? 370)) < Math.hypot(a.cx - (mem.x ?? 200), a.cy - (mem.y ?? 370)) ? b : a);
  const all = g.list().filter(s => !mem.late?.some(l => l[1] === s)), free = all.filter(g.free), ok = police ? free.filter(s => !g.busy(s)) : free; if (!all.length || (!ok.length && !(R() < erreur))) return;
  const or = ok.filter(s => g.L.fresh.includes(s)); let s = ok.length ? near(plan && or.length ? or : ok) : null, quick = plan && or.length;
  if (plan > 1 && ok.length) { const b = g.look(plan - 1); if (ok.includes(b)) { s = b; quick = or.includes(b); } }
  if (vip && g.vip?.st === 'park') { const need = g.need(g.vip); if (g.vip.left < (need.size + 1) * (base + cherche * 4) + 3) { const l = ok.filter(o => o === g.vip || need.has(o)); if (l.length) s = l.find(o => o === g.vip) || near(l); } }
  if (!s || R() < erreur) s = all[Math.floor(R() * all.length)];
  mem.next = t + (fixe || (base + cherche * (quick ? Math.min(2, all.length / Math.max(1, free.length)) : all.length / Math.max(1, free.length)) + (plan > 1 && ok.length > 1 && !quick ? pense : 0)) * (0.8 + R() * 0.4)); mem.x = s.cx; mem.y = s.cy;
  if (mem.retard) (mem.late ||= []).push([t + mem.retard, s]); else act.down(s.cx, s.cy);
};
export default joueur({ base: 0.42, cherche: 0.055, erreur: 0.02, plan: 3 });
