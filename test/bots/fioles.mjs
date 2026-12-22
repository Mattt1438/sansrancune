// Bon joueur : regarde trois versements à l'avance, sert les commandes, ne voit pas ce qui est caché. Environ un versement toutes les 1,15 s.
// joue({ pas, prof, bruit, sert }) : la même tête à d'autres vitesses et d'autres profondeurs (fioles-robots.mjs).
const racine = globalThis.document ? '/' : '../../public/';   // même robot dans Chrome (voir.mjs) et dans Node (fioles-robots.mjs)
const { verse, coups, size, run, top, dose, fini, GAZ, ICE } = await import(racine + 'games/fioles.js'), { rng } = await import(racine + 'core.js');
// Note d'une paillasse telle que le joueur la voit : couches à réunir, fioles vides, fonds déjà purs, doses cachées.
function note(s, H, file, serv, o) {
  let v = 0; const fonds = {};
  for (let i = 0; i < s.length; i++) { const x = s[i]; if (x < 0) { v += 9; continue; } const n = size(x); if (!n) { v += 2.6; continue; }
    for (let k = Math.max(1, H[i]); k < n; k++) if (dose(x, k) !== dose(x, k - 1)) v -= 1.7;
    if (H[i]) v -= H[i] * 0.5; if (!H[i] && run(x) === n) { const c = top(x); v += fonds[c] ? -1 : 0.7; fonds[c] = 1; } if (x & ICE) v -= 0.8; }
  return v + serv * o.sert;
}
const paie = (f, r, o) => f.length > 1 && (r === o.vip ? 1.6 : f[0] === r ? 1 : 0);   // le client pressé paie double, même avant son tour
function voit(s, H, file, n, o, serv) {
  if (fini(s)) return 60 + serv * o.sert + n * 3; let best = note(s, H, file, serv, o); if (!n) return best; best = -1e9;
  for (const [i, j, k] of coups(s)) { if (size(s[i]) - H[i] < k) continue; const t = s.slice(), r = verse(t, i, j, k), h = H.slice(); let f = file, sv = serv; h[i] = Math.min(h[i], Math.max(0, size(t[i]) - run(t[i])));
    if (r && r !== GAZ) { sv += paie(f, r, o); f = f.filter(c => c !== r); } const u = h[i] && h[i] < H[i] ? 0 : n - 1;
    best = Math.max(best, voit(t, h, f, u, o, sv) - 0.9 + (r === GAZ ? 2 : 0)); }
  return best === -1e9 ? -40 : best;
}
export const libres = g => coups(g.s).filter(([i, j]) => g.permis(i, j));   // les coups barrés ne se jouent pas
export function choisit(g, o, r) {
  o = { ...o, vip: g.vip };
  const l = libres(g).map(([i, j, k]) => { const t = g.s.slice(), x = verse(t, i, j, k), h = g.H.slice(); let f = g.file, sv = 0; h[i] = Math.min(h[i], Math.max(0, size(t[i]) - run(t[i]))); if (x && x !== GAZ) { sv += paie(f, x, o); f = f.filter(c => c !== x); }
    return [voit(t, h, f, o.prof - 1, o, sv) + (x === GAZ ? 2 : 0) + (r() - 0.5) * o.bruit, i, j]; });
  return l.sort((a, b) => b[0] - a[0])[0];
}
export const joue = (o = {}) => { o = { pas: 1.15, prof: 3, bruit: 1.2, sert: 5, regarde: 1.1, graine: 1, ...o }; return ({ g }, t, act, mem) => {
  mem.r ||= rng(o.graine * 7919 + 3); if (g.ph !== 'jeu') { mem.next = t + o.regarde; return; }
  if (mem.vers != null && t >= mem.tv) { const v = g.V[mem.vers]; act.down(v.x, v.y - 40); act.up(v.x, v.y - 40); mem.vers = null; return; }
  if (t < (mem.next ?? o.regarde)) return; const m = (o.choix || choisit)(g, o, mem.r); if (!m) return; const [, i, j] = m, a = g.V[i];
  if (g.sel !== i) { act.down(a.x, a.y - 40); act.up(a.x, a.y - 40); } mem.vers = j; mem.tv = t + Math.min(0.35, o.pas * 0.35); mem.next = t + o.pas * (0.8 + 0.4 * mem.r());
}; };
export default joue();
export { coups };
