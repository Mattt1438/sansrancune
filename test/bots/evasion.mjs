// Bon joueur : lit le prochain rang, choisit la voie qui rapporte, et attend un peu avant d'esquiver pour frôler.
const { vit, P } = await import(typeof document === 'undefined' ? '../../public/games/evasion.js' : '/games/evasion.js');
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;   // écart type 1 environ
// vise : secondes avant l'impact où il esquive, tremble : erreur sur cet instant, retard : tout part plus tard (s), oubli : part des rangs mal lus, voit : distance de lecture (s),
// avide : poids des pièces, choix : meilleur | hasard | reste (ne change de voie que s'il le faut), sans : geste qu'il ne fait jamais (saut, roule, cote)
export const joue = ({ vise = 0.3, tremble = 0.05, retard = 0, oubli = 0.035, voit = 1.3, avide = 1, choix = 'meilleur', sans = '' } = {}) => (G, t, act, mem) => {
  const g = G.g; if (g.phase === 'attente') { act.down(200, 600); act.up(200, 600); return; } if (g.fini) return;
  const file = mem.file ||= [], fait = q => { if (!(sans === 'saut' && q === 'h' || sans === 'roule' && q === 'b' || sans === 'cote' && 'gd'.includes(q))) file.push({ t: t + retard, q }); }, glisse = q => { const [x, y] = { g: [-50, 0], d: [50, 0], h: [0, -50], b: [0, 50] }[q]; act.down(200, 560); act.move(200 + x, 560 + y); act.up(200 + x, 560 + y); };
  while (file.length && file[0].t <= t + 1e-6) glisse(file.shift().q);
  const dt = Math.min(0.1, t - (mem.t ?? t)); mem.t = t; const O = g.C.obs, tt = o => (o.z - g.z) / g.v, toit = g.y > 1.4 && !g.flotte;
  // Les wagons d'abord : rejoindre la rampe à temps, puis sauter d'un toit à l'autre.
  if (!g.flotte) {
    const W = O.filter(o => o.k === 'wagon' && o.z1 > g.z - g.v * 0.7 && o.z < g.z + g.v * 1.6), sous = W.find(o => o.l === g.l && g.z > o.z - (o.rampe ? 4.5 : 0) && g.z < o.z1), suit = o => O.find(n => n.k === 'wagon' && n.l === o.l && n.z > o.z1 && n.z < o.z1 + g.v * 0.6);
    if (sous && (toit || sous.rampe)) { if (suit(sous) && mem.bout !== sous.z1) { mem.err2 ??= gauss() * tremble * 0.6; if ((sous.z1 - g.z) / g.v < 0.11 + mem.err2) { mem.bout = sous.z1; mem.err2 = null; fait('h'); } } mem.cle = null; return; }
    if (toit && W.some(o => o.l === g.l && o.z > g.z && o.z < g.z + g.v * 0.6)) return;
    const R = W.find(o => o.rampe && o.z - 4.5 > g.z + g.v * 0.15); if (R && !O.some(o => o.k !== 'wagon' && !o.passe && o.z > g.z - 0.6 && o.z < R.z - 4.5)) { mem.monte ??= {}; mem.monte[R.z] ??= Math.random() < 0.25 + avide * 0.6; if (mem.monte[R.z]) { if (R.l !== g.l && !file.length) fait(R.l > g.l ? 'd' : 'g'); return; } }
  }
  const rang = O.find(o => !o.passe && o.z > g.z + 0.1 && o.l !== 9 && !(o.k === 'wagon' && o.rampe)); if (!rang || tt(rang) > voit) return;
  const cle = rang.k + rang.z; if (mem.cle !== cle) { mem.cle = cle; mem.fait = 0; mem.err = gauss() * tremble; mem.dort = Math.random() < oubli; mem.plan = null; }
  if (mem.dort) return; const R = O.filter(o => Math.abs(o.z - rang.z) < g.v * 0.12 && o.l !== 9), long = l => O.find(o => o.k === 'wagon' && o.l === l && o.z < rang.z + 1 && o.z1 > g.z);
  // Ce qu'il faut faire dans une voie pour passer le rang : null impossible, '' rien, 'h' sauter, 'b' rouler, 'e' changer d'étage
  const besoin = l => {
    if (g.flotte || rang.k === 'roc') { const r0 = R.some(o => o.l === l && o.niv === g.niv), r1 = R.some(o => o.l === l && o.niv === 1 - g.niv); return !r0 ? '' : !r1 ? 'e' : null; }
    const w = long(l); if (w && g.z > w.z - 4.5) { if (l !== g.l && !toit && !(w.rampe && g.z < w.z - 2.5)) return null; if (w.rampe || toit) { const n = O.find(o => o.l === l && o.z > g.z && o.k === 'wagon' && o !== w && o.z - w.z1 < g.v * 0.6); return n && rang === n ? 'h' : ''; } }
    const ici = R.filter(o => o.l === l); if (ici.some(o => o.k === 'bloc')) return null; if (ici.some(o => o.k === 'wagon' && !o.rampe)) return toit && l === g.l ? 'h' : null; if (ici.some(o => o.k === 'poutre')) return ici.length > 1 && ici.some(o => o.k === 'caisse') ? null : 'b'; return ici.length ? 'h' : '';
  };
  const T = tt(rang); if (!mem.plan || (mem.vus !== R.length && !mem.fait) || besoin(mem.plan.l) === null && !mem.fait) {
    mem.vus = R.length; const val = l => { const b = besoin(l); if (b === null || Math.abs(l - g.l) > 1 && besoin(0) === undefined) return -99; const p = g.C.pieces.filter(q => !q.pris && q.l === l && q.z > g.z && q.z < rang.z + g.v * 0.8).length; return p * avide * 0.4 - Math.abs(l - g.l) * 0.8 - (choix === 'reste' && l !== g.l ? 20 : 0) - (b ? 0.1 : 0) + (choix === 'hasard' ? Math.random() * 30 : 0); };
    const L = [-1, 0, 1].map(l => [l, val(l)]).sort((a, b) => b[1] - a[1]); mem.plan = { l: L[0][1] < -60 ? g.l : L[0][0] };
  }
  const l = mem.plan.l, menace = besoin(g.l) !== '', q = Math.max(0.09, vise + mem.err), pas = 0.025;
  if (l !== g.l) { const n = Math.abs(l - g.l); if (!file.length && (T - pas < q + (n - 1) * 0.16 || !menace)) fait(l > g.l ? 'd' : 'g'); return; }
  const b = besoin(l); if (!b || mem.fait || file.length) return; const S = b === 'h' && toit && rang.k === 'wagon' ? (O.find(o => o.k === 'wagon' && o.l === l && o.z1 > g.z && o.z < g.z)?.z1 - g.z) / g.v + 0.1 : T, w = b === 'h' ? Math.max(0.15, q) : q;
  if (S - pas < w) { mem.fait = 1; fait(b === 'e' ? g.niv ? 'b' : 'h' : b); }
};
export default joue();
