// Bon joueur : lit la flèche avec un temps de retard, se place sur la trajectoire, avance pour les tirs et recule pour les lobes.
const { px, py, sc, P, LOIN, genre } = await import(typeof document === 'undefined' ? '../../public/games/hockey.js' : '/games/hockey.js');
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;                                            // écart type d'environ 0,57
// delai : temps de réaction (s) ; bruit : erreur de placement (unités) ; main : vitesse du doigt (px/s) ; prof : profondeur voulue selon l'attaque ;
// aveugle : attaques qu'il prend pour un simple tir ; suit : suit la rondelle sans lire la flèche ; decale : distance du doigt à Pépin ; miroir : va de l'autre côté ; bord : vise le bout de la jambière ; leve : repose souvent le pouce ; fige : croit la première direction des feintes
export const AVANT = { tir: 390, feinte: 250, passe: 330, tic: 330, lobe: 80, duo: 250, rafale: 210, geante: 390, retour: 300, repos: 200 };
export const joue = ({ delai = 0.24, bruit = 15, main = 480, prof = AVANT, suit = false, aveugle = [], decale = [0, 60], miroir = 1, fixe = null, hasardProf = false, surf = true, retard = 0, relais = true, bord = 0, leve = false, fige = false } = {}) => (game, t, act, mem) => {
  const g = game.g; if (g.fini) return; const D = delai + retard;
  if (!mem.on) { mem.on = true; mem.n = 0; mem.f = [px(g.x, g.z) + decale[0], py(g.z) + decale[1]]; mem.vu = new Map(); act.down(...mem.f); return; }
  // Ce qu'il sait : chaque attaque n'est lue qu'après son temps de réaction
  let best = null, suite = null;
  for (const s of g.tirs) {
    if (s.e === 0 || s.e >= 4) continue; const cle = s.id + (s.vu ? 'f' : '') + s.passes.length + (s.e === 2 ? 'v' : ''); let m = mem.vu.get(cle);
    if (!m) mem.vu.set(cle, m = { t, e: gauss() * bruit, ez: gauss() * bruit * 1.4, pr: 60 + Math.random() * 350 });
    if (t - m.t < D) { m = mem.der?.get(s.id); if (!m) continue; } else { (mem.der ??= new Map()).set(s.id, m); m.vise = s.f != null && (!s.vu || fige) ? s.f : s.cx; m.k = genre(s); }
    const pas = s.passes.length, T = s.e === 3 ? s.z / -s.vz : s.vol * s.z / LOIN + (s.e === 1 ? s.prep * (pas ? 0.7 : 1) * (1 - s.u) : s.dp - s.t + s.une) + (pas ? pas * (s.dp + s.une) : 0);
    const q = { s, m, T, pas }; if (!best || T < best.T) { suite = best; best = q; } else if (!suite || T < suite.T) suite = q;
  }
  let X = 0, Z = prof.repos;
  if (best) {
    const { s, m, pas } = best, k = aveugle.includes(m.k) ? 'tir' : m.k; Z = hasardProf ? m.pr : prof[k] ?? 300; let sx = s.x, sz = s.z, cx = m.vise ?? 0;
    if (pas && relais) { const A = g.att[s.passes[0]]; sx = A.x * 0.75 + s.x * 0.25; sz = A.z; cx = 0; }                                       // une passe se prépare : il glisse déjà vers le receveur
    else if (s.e === 2 && relais) { const A = g.att[s.a]; sx = A.x + A.m * 27; sz = A.z; }
    if (suit) cx = 0; if (s.e === 3 && (m.k !== 'lobe' || aveugle.includes('lobe'))) Z = Math.min(Z, Math.max(60, Math.max(g.z, s.z - 90)));
    X = cx + (sx - cx) * clamp01(Z / sz) + m.e; X = X * miroir + bord * (X > 0 ? -1 : 1); Z += m.ez;
    if (suite && suite.T - best.T < 0.75 && k !== 'lobe') Z = Math.min(Z, prof.duo ?? 250);
  }
  if (fixe != null) Z = fixe;
  if (surf && g.surf && Math.abs(g.surf.x - g.x) < 330 && g.surf.s * (g.surf.x - g.x) < 110) Z = Math.min(Z, g.surf.z - 85);
  const tx = px(X, Math.max(20, Z)), ty = py(Z), dx = (tx - g.X) / P.gain, dy = (ty - g.Y) / P.gain, l = Math.hypot(dx, dy), v = main * 0.05; if (l < 2) return;
  const q = Math.min(1, v / l) * 0.85; mem.f[0] += dx * q; mem.f[1] += dy * q; act.move(...mem.f);
  if (leve && ++mem.n % 8 === 0) { act.up(...mem.f); mem.f = [120 + Math.random() * 160, 480 + Math.random() * 160]; act.down(...mem.f); }                                 // relève et repose le pouce ailleurs
};
const clamp01 = v => Math.max(0, Math.min(1, v));
export default joue();
