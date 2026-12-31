// Bon joueur : lit la portée, tape chaque note avec un écart type de 40 ms, laisse dormir les bonnets, tient les roulements, ose le solo.
const { P } = await import(typeof document === 'undefined' ? '../../public/games/fanfare.js' : '/games/fanfare.js');
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r());
// sd : écart type (s) ; oubli : part des notes manquées ; croche : oublis en plus sur contretemps et doublés ; bonnet : part des bonnets tapés ; vide : part des coups dans le vide ;
// tient : garde appuyé ; solo : étoiles visées avant de s’arrêter (0 : jamais) ; noir : écart multiplié dans la panne ; panne : joue aussi dans le noir ; retard : décalage constant ; choix : tire au hasard où s’arrêter
export const joue = ({ sd = 0.04, oubli = 0.012, croche = 0.012, bonnet = 0.02, vide = 0.004, tient = true, solo = 11, noir = 1.5, retard = 0, panne = true, choix = null } = {}) => (game, t, act, mem) => {
  const g = game.g, r = mem.r || Math.random, plan = mem.plan ??= new Map(); if (g.fini) return;
  if (mem.leve != null && g.t >= mem.leve) { act.up(200, 480); mem.leve = null; }
  if (g.phase === 'attente') { if (t > 0.3) { act.down(200, 480); act.up(200, 480); } return; }
  if (mem.sid !== g.solo?.id) { mem.sid = g.solo?.id; mem.stop = choix ? choix(r) : solo; }
  for (const n of g.notes) {
    if (n.T < g.t - 0.4) continue; if (n.T > g.t + 0.6) break; if (plan.has(n.id)) continue;
    let ok = n.k === 'c' ? r() < bonnet : r() >= oubli + (n.lie || n.contre ? croche : 0); if (n.noir && !panne) ok = false;
    const e = gauss(r) * sd * (n.noir ? noir : 1) + retard; plan.set(n.id, ok ? n.T + e : null); if (r() < vide) (mem.faux ??= []).push(n.T + 0.15 + r() * 0.2);
  }
  const frappe = n => { act.down(200, 480); if (n?.k === 'h' && tient && g.tenu === n) mem.leve = n.T2 + gauss(r) * sd * 1.3; else act.up(200, 480); };
  for (const n of g.notes) {
    const q = plan.get(n.id); if (q == null || g.t < q - (typeof document === 'undefined' ? 0.004 : 0.025)) continue; plan.set(n.id, null);
    if (n.k === 'o') { const S = g.solo; if (!S || S.etat === 'fini' || S.n >= mem.stop) continue; }
    if (mem.leve == null) frappe(n);
  }
  if (mem.faux?.length && g.t > mem.faux[0]) { mem.faux.shift(); if (mem.leve == null) frappe(); }
};
export default joue();
