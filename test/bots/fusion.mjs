// Joueur à la carte. mode : hasard | pareil (vise une jumelle si elle est à nu) | plan (prépare la suite) | sim (imagine la physique) | presse.
// pace : secondes entre deux lancers. err : tremblement en radians. bof : part des lancers étourdis.
// Dans le navigateur (voir.mjs), le jeu est servi à la racine du site.
const { CX, CY, RAIL, RAY, OCT, BORD, VAL, PEPIN, etape, tire, depart, lies, meche } = await import(typeof document === 'undefined' ? '../../public/games/fusion.js' : '/games/fusion.js');
const TAU = Math.PI * 2, alea = m => (m.s = (m.s * 16807 + 11) % 2147483647) / 2147483647;
// Première planète touchée en tombant tout droit vers le centre.
export function touche(B, r, th) {
  const c = Math.cos(th), s = Math.sin(th); let d = 0, q = null;
  for (const b of B) { const x = b.x - CX, y = b.y - CY, u = x * c + y * s, v = Math.abs(y * c - x * s), R = b.r + r; if (v < R) { const h = u + Math.sqrt(R * R - v * v); if (h > d) { d = h; q = b; } } }
  return { q, d, x: CX + c * d, y: CY + s * d };
}
// Ce que vaut un angle, à l'oeil. plan : suit les étincelles, range à côté de la taille au-dessus, garde la suivante en tête.
function note(B, it, th, plan, suiv, o = {}) {
  const r = RAY[it.k], h = touche(B, r, th); if (!h.q) return 0; let v = -Math.max(0, h.d + r - BORD + 8) * 4 - h.d * 0.12;
  const moi = { k: it.k, x: h.x, y: h.y, r }, pres = B.filter(b => lies(moi, b, 7)), j = !it.gel && pres.find(b => b.k === it.k && !b.gel); if (j) v += 60 + (j === h.q ? 15 : 0);
  if (h.q.k === OCT && !o.sansOctave && !it.gel) v += plan ? 75 : 55;      // Octave se laisse frapper en plein
  if (!plan) return v;
  if (j) { const l = meche(B, [moi, j]); v += (l.length - 2) * (o.w1 || 45); if (B.some(b => (b.gel && !o.sansGlace || b.k === OCT && !o.sansOctave) && Math.hypot(b.x - j.x, b.y - j.y) < b.r + RAY[it.k + 1] + 5)) v += 70; }
  else if (!it.gel) { const s = pres.find(b => b.k === it.k + 1 && !b.gel); if (s) v += meche(B, [s]).length * (o.w2 || 22) + (suiv && suiv.k === it.k && !suiv.gel ? (o.w3 || 40) : 0); for (const b of pres) if (b.k < it.k) v -= 14 * (it.k - b.k); }
  return v;
}
const copie = B => B.map(b => ({ ...b })), colle = (a, b, e = 6) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + e;
// Ce que vaut une position : jumelles à nu pour la suivante, suites prêtes à s'enchaîner, place perdue.
function valeur(m, suiv) {
  let v = 0; const B = m.B; for (const b of B) { const h = Math.hypot(b.x - CX, b.y - CY) + b.r; if (h > BORD - 6) v -= (h - BORD + 6) * 5; v -= b.k === OCT ? 40 : 14 + (b.gel ? 8 : 0); }
  const suite = b => { let l = 0, q = b; for (;;) { const s = B.find(o => o.k === q.k + 1 && !o.gel && Math.hypot(o.x - b.x, o.y - b.y) < o.r + b.r + 10 + l * 8); if (!s) return l; l++; q = s; } };
  const vus = new Set(); for (let i = 0; i < 24; i++) { const h = touche(B, 14, i / 24 * TAU); if (h.q && h.q.k < 11 && !h.q.gel) vus.add(h.q); }
  const par = [0, 0, 0, 0, 0]; for (const b of vus) if (b.k < 5) par[b.k] = Math.max(par[b.k], 14 + suite(b) * 11); for (let k = 1; k < 5; k++) v += par[k] * (suiv && !suiv.com && !suiv.gel && suiv.k === k ? 2.2 : 0.7); return v;
}
function essai(B, w, it, th, suiv, o) { const m = { B: copie(B), ev: [], w }; let v = 0; tire(m, it, th); for (let i = 0; i < (o.loin || 100); i++) { etape(m, 1 / 120); for (const e of m.ev) if (e.t === 'fusion') v += (VAL[e.k] * 2.5 + 22) * e.ch * (e.net ? 1.5 : 0.7); m.ev.length = 0; } return v + valeur(m, suiv) * (o.soin || 1); }
export function choix(B, it, o, mem) {
  if (o.mode === 'hasard') return alea(mem) * TAU;
  if (it.com) { let best = -99, a = 0; for (let i = 0; i < 48; i++) { const th = i / 48 * TAU, c = Math.cos(th), s = Math.sin(th); let v = 0; for (const b of B) { const x = b.x - CX, y = b.y - CY; if (Math.abs(y * c - x * s) < b.r + 20) v += b.k === OCT ? 4 : b.k <= 5 ? 1 : 0; } if (o.rateComete) v = -v; if (v > best) { best = v; a = th; } } mem.v = o.rateComete ? -99 : best * 35 - 100 + (B.some(b => Math.hypot(b.x - CX, b.y - CY) + b.r > BORD) ? 120 : 0); return a; }
  const N = o.N || 60, ph = alea(mem), l = Array.from({ length: N }, (_, i) => { const th = (i + ph) / N * TAU; return { th, v: note(B, it, th, o.mode !== 'pareil', mem.suiv, o) * (o.pire ? -1 : 1) + alea(mem) * (o.flou || 0) }; }).sort((a, b) => b.v - a.v);
  mem.v = l[0].v; if (o.mode !== 'sim') return l[0].th;
  const c = []; for (const q of l) { if (c.every(p => Math.abs(Math.atan2(Math.sin(p.th - q.th), Math.cos(p.th - q.th))) > 0.12)) c.push(q); if (c.length >= (o.larg || 7)) break; }
  let best = -1e9, a = c[0].th; for (const q of c) { const v = essai(B, mem.w, it, q.th, mem.suiv, o); if (v > best) { best = v; a = q.th; } } return a;
}
export const joue = o => (game, t, act, mem) => {
  const g = game.g; mem.s ??= 12345; mem.t ??= 0.4; if (g.ph !== 'jeu') return;
  if (mem.but != null) { if (t < mem.leve) return; act.up(...mem.but); mem.but = null; mem.tt = t + 0.3; mem.t = t + o.pace * (0.75 + alea(mem) * 0.5); return; }
  if (mem.pep) { act.up(...PEPIN); mem.pep = false; mem.t = Math.max(mem.t, t + 0.2); return; }
  if (o.troc && t >= mem.tt && mem.vu !== g.tirs) {                 // pendant que la planète arrive : échanger avec Pépin si la suivante vaut nettement mieux
    mem.vu = g.tirs; mem.w = g.m.w; mem.suiv = g.file[1];
    choix(g.m.B, g.file[0], o, mem); const v0 = mem.v; mem.suiv = g.file[0]; choix(g.m.B, g.file[1], o, mem); mem.suiv = g.file[1];
    if (mem.v > v0 + o.troc) { act.down(...PEPIN); mem.pep = true; return; }
  }
  if (t < mem.t || g.cd > (o.geste || 0)) return;                   // il vise pendant que la planète arrive
  mem.suiv = g.file[1]; mem.w = g.m.w; let th = alea(mem) < (o.bof || 0) ? alea(mem) * TAU : choix(g.m.B, g.file[0], o, mem); th += (alea(mem) + alea(mem) - 1) * (o.err || 0) + g.m.w * (o.avance || 0);   // avance : le tas tourne pendant la chute
  mem.but = depart(th, RAIL + 20); act.down(...mem.but); mem.leve = t + (o.geste || 0);   // geste : temps entre la décision et le lâcher
};
export const bon = joue({ geste: 0.25, pace: 0.5, mode: 'plan', err: 0.07, bof: 0.04, flou: 6, avance: 0.45, troc: 30 });   // que des règles à portée d'un humain
export default bon;
