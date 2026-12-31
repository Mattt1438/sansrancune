// Chamboule-tout : dix piles, trois balles par pile. On tape où lancer, et ce qui tombe d'un seul coup rapporte de plus en plus.
// Le vrai choix : quelle boîte enlever pour que le reste s'écroule. Les lourdes ne partent pas, Octave attrape la balle, le pétard souffle tout.
// La pile vit dans le plan de l'écran (vraies boîtes qui basculent) ; la balle arrive de face et emporte vers le fond ce qu'elle touche.
import { W, TAU, STEP, clamp, lerp, ease, back, light, dark, label, nf, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

export const SOL = 470, EAU = 576, PILES = 10, BALLES = 3;      // dessus du socle, surface du bassin
// Réglages mesurés au robot (test/bots/chamboule-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { vol: 0.3, temps: 6.5, g: 1500, mu: 0.25, bord: 4, souffle: 48, pousse: 300, petard: 135, boum: 620, base: 10, expo: 1.3, cap: 12, table: [50, 200, 450], octave: 100 };
export const Z = 1.25, ex = x => W / 2 + x * Z, ey = y => SOL + (y - SOL) * Z, ix = x => (x - W / 2) / Z, iy = y => SOL + (y - SOL) / Z;   // la pile est dessinée 1,25 fois plus grande que dans la simulation
const CW = 34, CH = 42, PAS = 36;                               // une boîte, et l'écart entre deux voisines

/* ---------- Physique : des boîtes qui tournent, s'empilent et glissent (impulsions successives) ---------- */
let NUM = 0;
function corps(k, x, y, w, h, m) { return { id: ++NUM, k, x, y, a: 0, vx: 0, vy: 0, w: 0, hw: w / 2, hh: h / 2, im: m ? 1 / m : 0, ii: m ? 12 / (m * (w * w + h * h)) : 0, r: Math.hypot(w, h) / 2 }; }
const face = (A, i) => { const c = Math.cos(A.a), s = Math.sin(A.a); return i === 0 ? [c, s] : i === 1 ? [-s, c] : i === 2 ? [-c, -s] : [s, -c]; };
// Contacts entre deux boîtes : la face la moins enfoncée sert de référence, on rogne la face d'en face.
function contacts(A, B) {
  let best = -1e9, R = null, I = null, fi = 0;
  for (const [X, Y, biais] of [[A, B, 0], [B, A, 0.02]]) {
    const dx = Y.x - X.x, dy = Y.y - X.y, c = Math.abs(Math.cos(Y.a - X.a)), s = Math.abs(Math.sin(Y.a - X.a));
    for (let i = 0; i < 2; i++) {
      const [nx, ny] = face(X, i), d = nx * dx + ny * dy, sep = Math.abs(d) - (i ? X.hh : X.hw) - (i ? Y.hh * c + Y.hw * s : Y.hw * c + Y.hh * s);
      if (sep > 0) return null; if (sep - biais > best + 0.05) { best = sep - biais; R = X; I = Y; fi = d < 0 ? i + 2 : i; }
    }
  }
  const n = face(R, fi), t = [-n[1], n[0]], hn = fi % 2 ? R.hh : R.hw, ht = fi % 2 ? R.hw : R.hh;
  let bi = 0, bd = 1e9; for (let i = 0; i < 4; i++) { const f = face(I, i), d = f[0] * n[0] + f[1] * n[1]; if (d < bd) { bd = d; bi = i; } }
  const f = face(I, bi), g = [-f[1], f[0]], fn = bi % 2 ? I.hh : I.hw, ft = bi % 2 ? I.hw : I.hh, mx = I.x + f[0] * fn, my = I.y + f[1] * fn;
  let p = [[mx - g[0] * ft, my - g[1] * ft], [mx + g[0] * ft, my + g[1] * ft]];
  for (const q of [1, -1]) {
    const d = p.map(v => q * ((v[0] - R.x) * t[0] + (v[1] - R.y) * t[1]) - ht); if (d[0] > 0 && d[1] > 0) return null;
    if (d[0] > 0 || d[1] > 0) { const u = d[0] / (d[0] - d[1]), v = [lerp(p[0][0], p[1][0], u), lerp(p[0][1], p[1][1], u)]; if (d[0] > 0) p = [v, p[1]]; else p = [p[0], v]; }
  }
  const s = R === A ? 1 : -1, out = [];
  p.forEach((v, i) => { const sep = (v[0] - R.x) * n[0] + (v[1] - R.y) * n[1] - hn; if (sep <= 0) out.push({ x: v[0], y: v[1], nx: n[0] * s, ny: n[1] * s, sep, id: (R === A ? 0 : 100) + fi * 10 + bi + i * 1000, pn: 0, pt: 0 }); });
  return out.length ? out : null;
}
export function pas(m, dt) {
  const L = m.corps, N = L.length, vus = new Map(), paires = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const A = L[i], B = L[j]; if (!A.im && !B.im) continue; const dx = A.x - B.x, dy = A.y - B.y, r = A.r + B.r; if (dx * dx + dy * dy > r * r) continue;
    const C = contacts(A, B); if (!C) continue; const k = A.id * 4096 + B.id, old = m.cache.get(k); vus.set(k, C);
    for (const c of C) {
      const o = old?.find(q => q.id === c.id); if (o) { c.pn = o.pn; c.pt = o.pt; }
      c.ax = c.x - A.x; c.ay = c.y - A.y; c.bx = c.x - B.x; c.by = c.y - B.y; const tx = -c.ny, ty = c.nx;
      const an = c.ax * c.ny - c.ay * c.nx, bn = c.bx * c.ny - c.by * c.nx, at = c.ax * ty - c.ay * tx, bt = c.bx * ty - c.by * tx, im = A.im + B.im;
      c.mn = 1 / (im + A.ii * an * an + B.ii * bn * bn); c.mt = 1 / (im + A.ii * at * at + B.ii * bt * bt); c.biais = Math.min(260, 0.18 / dt * Math.max(0, -c.sep - 0.35));
    }
    paires.push([A, B, C]);
  }
  m.cache = vus;
  for (const b of L) if (b.im) b.vy += P.g * dt;
  const pousse = (A, B, c, px, py) => { A.vx -= px * A.im; A.vy -= py * A.im; A.w -= A.ii * (c.ax * py - c.ay * px); B.vx += px * B.im; B.vy += py * B.im; B.w += B.ii * (c.bx * py - c.by * px); };
  for (const [A, B, C] of paires) for (const c of C) pousse(A, B, c, c.nx * c.pn - c.ny * c.pt, c.ny * c.pn + c.nx * c.pt);
  for (let it = 0; it < 10; it++) for (const [A, B, C] of paires) for (const c of C) {
    let rx = B.vx - B.w * c.by - A.vx + A.w * c.ay, ry = B.vy + B.w * c.bx - A.vy - A.w * c.ax;
    const o = c.pn; c.pn = Math.max(0, o + c.mn * (c.biais - rx * c.nx - ry * c.ny)); pousse(A, B, c, c.nx * (c.pn - o), c.ny * (c.pn - o));
    rx = B.vx - B.w * c.by - A.vx + A.w * c.ay; ry = B.vy + B.w * c.bx - A.vy - A.w * c.ax;
    const q = c.pt, lim = P.mu * c.pn; c.pt = clamp(q - c.mt * (ry * c.nx - rx * c.ny), -lim, lim); pousse(A, B, c, -c.ny * (c.pt - q), c.nx * (c.pt - q));
  }
  let vif = 0; for (const b of L) if (b.im) { b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; b.w *= 1 - 0.4 * dt; vif = Math.max(vif, Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.w) * 14); }
  m.calme = vif < 16 ? m.calme + dt : 0;
}
export const copie = m => ({ ...m, corps: m.corps.map(b => ({ ...b })), cache: new Map([...m.cache].map(([k, C]) => [k, C.map(c => ({ ...c }))])) });
const loin = (b, x, y) => { const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y; return Math.hypot(Math.max(0, Math.abs(dx * c + dy * s) - b.hw), Math.max(0, Math.abs(dy * c - dx * s) - b.hh)); };
export const compte = b => b.k !== '=' && b.im > 0;             // les planches ne rapportent rien et ne gênent pas
function choc(b, x, y, dx, dy, j) { const l = Math.hypot(dx, dy) || 1, px = dx / l * j, py = dy / l * j; b.vx += px; b.vy += py; b.w += ((x - b.x) * py - (y - b.y) * px) / (b.im * b.r * b.r) * b.im * 0.8; }
// La balle arrive en (x, y), dans le repère du socle. Rend ce qu'elle a emporté, et ce qui s'est passé.
export function frappe(m, x, y) {
  const L = m.corps.filter(b => b.im), pres = L.map(b => [loin(b, x, y), b]).sort((a, b) => a[0] - b[0]), out = { pris: [], quoi: 'rate', boum: null };
  if (!pres.length || pres[0][0] > 13) return out; m.reveil = true; m.calme = 0;
  const [, b0] = pres[0]; out.touche = b0; out.quoi = b0.k;
  if (b0.k === 'O') return out;                                 // attrapée au vol : rien ne bouge
  for (const [d, b] of pres) if (d <= Math.max(P.bord, pres[0][0]) && 'nB'.includes(b.k)) { out.pris.push(b); if (b.k === 'B') out.boum = b; }
  m.corps = m.corps.filter(b => !out.pris.includes(b));
  for (const [d, b] of pres) {
    if (out.pris.includes(b) || d > P.souffle) continue; const u = 1 - d / P.souffle, l = b.k === 'L' ? 0.62 : b.k === 'O' ? 0.35 : 1;
    choc(b, x, y, b.x - x, (b.y - y) * 0.5, P.pousse * u * l);
  }
  if (out.boum) { const q = out.boum; for (const b of m.corps) if (b.im) { const d = Math.max(0, loin(b, q.x, q.y)); if (d < P.petard) choc(b, q.x, q.y, b.x - q.x, b.y - q.y - 26, P.boum * (1 - d / P.petard) * (b.k === 'L' || b.k === 'O' ? 0.7 : 1)); } }
  return out;
}
// Avance d'un pas et rend les boîtes qui viennent de quitter le socle.
export function vit(m, dt) {
  if (m.reveil) pas(m, dt); const out = m.corps.filter(b => b.im && !b.bas && b.y > SOL + 34); for (const b of out) b.bas = true; return out;
}
export const reste = m => m.corps.filter(b => compte(b) && !b.bas).length;
export function essai(m, x, y) {                                 // joue une balle à blanc : combien tombent ?
  const q = copie(m), f = frappe(q, x, y); let n = f.pris.length, o = 0;
  for (let t = 0; t < 1.9 && q.reveil && q.calme < 0.2; t += STEP) { for (const b of vit(q, STEP)) if (compte(b)) { n++; if (b.k === 'O') o++; } q.corps = q.corps.filter(b => b.y < EAU); }
  return { n, o, m: q, quoi: f.quoi };
}

/* ---------- Les piles : de haut en bas. n boîte, L lourde, B pétard, O Octave, _ vide, =4 planche de 4 boîtes ---------- */
const MODELES = {
  trois: { l: ['n', 'nn', 'nnn'], w: 112 },
  perche: { l: ['O', 'nn', 'nnn'], w: 112 },
  quatre: { l: ['n', 'nn', 'nnn', 'nnnn'], w: 148 },
  table: { l: ['nn', 'nnn', '=4', 'n__L'], w: 144 },
  enclume: { l: ['n', 'nn', 'nnn', 'nLLn'], w: 148 },
  meche: { l: ['nn', 'nBn', 'nnnn'], w: 150 },
  etages: { l: ['n_n', '=4', 'n_L', '=4', 'L_n'], w: 138 },
  jumelles: { l: ['n__n', 'n__n', 'nn_nn', 'nn_nn'], w: 72, x: [-54, 54] },
  trone: { l: ['O', '=3', 'nLn', 'nnnn'], w: 148 },
  balcon: { l: ['nnn', '=5', 'nLn', '=4', 'nn'], w: 78 },
  mine: { l: ['n', 'LL', 'nnn', 'nBnn'], w: 148 },
  grand: { l: ['O', 'nn', 'nLn', '=5', 'nBnLn', 'nnnnn'], w: 184 },
};
const miroir = s => s[0] === '=' ? s : [...s].reverse().join('');
export function pile(id, mir = false) {
  const M = MODELES[id], m = { id, corps: [], cache: new Map(), calme: 0, reveil: false, plats: M.x || [0], larg: M.w }; let y = SOL;
  for (const x of m.plats) m.corps.push(corps('S', x, SOL + 9, M.w, 18, 0));
  for (const r of M.l.slice().reverse()) {
    const s = mir ? miroir(r) : r;
    if (s[0] === '=') { m.corps.push(corps('=', 0, y - 5, s[1] * PAS + 6, 10, 1.1)); y -= 10; continue; }
    if (s === 'O') { m.corps.push(corps('O', 0, y - 25, 56, 50, 1.6)); y -= 50; continue; }
    [...s].forEach((k, i) => { if (k !== '_') { const b = corps(k, (i - (s.length - 1) / 2) * PAS, y - CH / 2, CW, CH, k === 'L' ? 3.2 : 1); b.c = (m.corps.length * 7 + i) % 3; m.corps.push(b); } }); y -= CH;
  }
  m.haut = y; return m;
}
// Même menu chaque jour, dans un ordre différent : on découvre, puis ça bouge, puis tout se mélange.
function journee(r) {
  const A = r.shuffle(['table', 'enclume', 'meche']), B = r.shuffle(['etages', 'jumelles', 'trone', 'balcon', 'mine']), ids = ['trois', 'perche', A[0], A[1], A[2], ...B.slice(0, 4), 'grand'], mv = r.pick([3, 4]), vo = r.shuffle([0, 1, 2, 3]);
  return ids.map((id, i) => {
    const m = pile(id, r() < 0.5), s = r.pick([-1, 1]); m.i = i;
    if (i === mv || i > 4 && i < 9 && vo[i - 5] < 2) m.marche = [s * (id === 'jumelles' ? 56 : r.range(64, 76)), r.range(1.8, 2) + i * 0.05, r.range(0, TAU)];
    else if (i > 4 && i < 9) m.volet = [s * r.range(112, 124), r.range(1.45, 1.7), r.range(0, TAU), 156];
    return m;
  });
}
export const socle = (m, t) => m.marche ? m.marche[0] * Math.sin(t * m.marche[1] + m.marche[2]) : 0;
export const volet = (m, t) => m.volet ? W / 2 + m.volet[0] * Math.sin(t * m.volet[1] + m.volet[2]) : null;
export const HV = [SOL - 128, SOL + 5];                           // le volet cache le bas de la pile
export const cache = (m, t, x, y) => m.volet && Math.abs(x - volet(m, t)) < m.volet[3] / 2 + 5 && y > HV[0] - 5;

const COL = ['#ffd23f', '#38c6b4', '#ff8fb0'], ROUGE = '#e8433f', CREME = '#fff3d6', NUIT = '#2c1a4d', PLOMB = '#7a86a8', BOIS = '#c9824a';
export function create(env) {
  const { snd, fx, view, rng, pal, vib } = env, piles = journee(rng);
  const g = { i: 0, m: piles[0], piles, phase: 'jeu', t: 0.5, time: 0, balles: BALLES, vol: [], chaine: 0, score: 0, reste: P.temps, bilan: [], file: null, dernier: 9, socle, volet, cache, P };
  const deco = { fond: [], onde: [], visee: [], bras: 0, joie: 0, peur: 0, eclat: 0, sorti: null, coin: 0, msg: null, prise: 0, lampe: 0 };
  const dire = (s, col = '#ffffff', size = 28, d = 1.1) => { deco.msg = { s, col, size, t: 0, d }; };
  g.prete = () => g.phase === 'jeu' && g.balles > 0 && !g.vol.length && !g.fini;
  const px = () => W / 2 + socle(g.m, g.t);
  env.side(`1/${PILES}`);

  function gagne(b, x, y) {                                      // une boîte de moins : la n-ième du même lancer vaut n fois plus
    g.chaine++; const oct = b.k === 'O', pts = Math.round(P.base * Math.min(g.chaine, P.cap) ** P.expo / 5) * 5 + (oct ? P.octave : 0);
    g.score += pts; env.score(g.score); snd.note(g.chaine + 2); snd.pop(g.chaine * 2);
    fx.text(clamp(x, 50, 350), Math.min(y, SOL + 60), '+' + nf(pts), g.chaine > 5 ? pal.accent : '#ffffff', Math.min(17 + g.chaine, 30), 0.8);
    if (oct) { dire('Plouf, Octave !', pal.accent, 32, 1.2); deco.joie = 1.4; fx.shake(9); snd.good(); vib([20, 30, 30]); g.plouf = (g.plouf || 0) + 1; }
  }
  function lance(x, y) {
    g.balles--; g.vol.push({ x, y, t: 0, x0: W / 2 + 34, a: Math.random() * TAU }); deco.bras = 1; deco.visee.push({ x, y, t: 0 });
    snd.noise(0.2, { v: 0.08, f: 600, to: 2400 }); vib(8);
  }
  function arrive(b) {
    const m = g.m, cx = socle(m, g.t); g.dernier = 0;
    if (cache(m, g.t, b.x, b.y)) { deco.coin = 1; snd.thud(0.3); snd.tone(210, 0.2, { type: 'square', v: 0.05, to: 150 }); fx.shake(4); fx.burst(b.x, b.y, [CREME, ROUGE], 8, { sp: 150 }); g.vole = (g.vole || 0) + 1; dire('Le volet !', '#ffffff', 26, 0.8); return retombe(b, 0.3); }
    const f = frappe(m, ix(b.x - cx), iy(b.y));
    if (f.quoi === 'rate') { g.rates = (g.rates || 0) + 1; snd.noise(0.25, { v: 0.06, f: 500, to: 200 }); deco.fond.push({ k: 'balle', x: b.x, y: b.y, vx: 0, vy: 40, a: 0, w: 5, t: 0 }); return; }
    g.chaine = 0;
    if (f.quoi === 'O') { deco.prise = 1.6; g.prises = (g.prises || 0) + 1; dire('Attrapée !', '#ffffff', 28); snd.bad(); vib(25); return; }
    fx.burst(b.x, b.y, ['#ffffff', pal.accent], 9, { sp: 210 }); fx.ring(b.x, b.y, '#ffffff', 8, 40, 0.25, 6); fx.freeze(0.045); fx.shake(5); vib(16);
    if (f.quoi === 'L') { for (const q of [620, 930, 1510]) snd.tone(q, 0.4, { v: 0.05 }); g.lourdes = (g.lourdes || 0) + 1; if (g.lourdes < 3) dire('Trop lourde !', '#ffffff', 26, 0.9); }
    else { snd.thud(0.34); snd.tone(980, 0.12, { type: 'square', v: 0.04, to: 520 }); }
    for (const q of f.pris) { const x = ex(q.x) + cx, y = ey(q.y); deco.fond.push({ k: q.k, c: q.c, x, y, vx: (x - b.x) * 5 + (Math.random() - 0.5) * 60, vy: -250, a: q.a, w: (x < b.x ? -1 : 1) * (5 + Math.random() * 5), t: 0 }); gagne(q, x, y - 14); }
    if (f.boum) { const x = ex(f.boum.x) + cx, y = ey(f.boum.y); deco.eclat = 1; fx.freeze(0.08); fx.shake(16); fx.ring(x, y, pal.accent, 14, 150, 0.45, 16); fx.ring(x, y, '#ffffff', 6, 96, 0.3, 10); fx.burst(x, y, [pal.accent, '#ff8a2b', '#ffffff'], 30, { sp: 380, r: 7 }); snd.thud(0.6); snd.noise(0.5, { v: 0.2, f: 900, to: 90 }); vib([30, 20, 40]); dire('Boum !', pal.accent, 36, 0.9); }
    if (!f.pris.length) retombe(b, 0.5);
  }
  const retombe = (b, u) => deco.onde.push({ balle: 1, x: b.x, y: b.y, vx: (b.x - W / 2) * u + (Math.random() - 0.5) * 80, vy: -190, t: 0 });
  function plouf(x, gros) { fx.burst(x, EAU, ['#bff2ff', '#ffffff', '#6fd0ea'], gros ? 30 : 8, { sp: gros ? 330 : 190, r: gros ? 7 : 4.5, up: gros ? 210 : 120, g: 700 }); deco.onde.push({ x, y: EAU, t: 0, gros }); snd.noise(gros ? 0.5 : 0.16, { v: gros ? 0.16 : 0.05, f: gros ? 700 : 1300, to: 300 }); }
  function boucle(tout) {
    g.phase = 'fin'; g.ft = 0; g.bilan.push(tout ? BALLES - g.balles : 0);
    if (tout) { const n = g.balles, pts = P.table[n]; g.score += pts; env.score(g.score); deco.joie = 1; snd.good(); if (deco.msg?.s !== 'Plouf, Octave !') dire(n === 2 ? 'Du premier coup !' : 'Table rase !', n === 2 ? pal.accent : '#ffffff', n === 2 ? 32 : 28); fx.text(W / 2, SOL + 74, '+' + nf(pts), pal.accent, 26, 1); if (n === 2) { fx.shake(6); fx.burst(W / 2, 250, [pal.accent, '#ffffff', '#ff8fb0', '#38c6b4'], 26, { sp: 300, g: 380, life: 1 }); } }
    else { const n = reste(g.m); g.restes = (g.restes || 0) + n; deco.peur = 1; dire(g.reste <= 0 && g.balles ? 'Trop tard !' : `Il en reste ${n}`, '#ffffff', 26, 0.9); snd.tone(300, 0.25, { type: 'triangle', v: 0.09, to: 190 }); }
    if (g.i === PILES - 1) {
      g.fini = true; env.end(1.6); const n = g.bilan.filter(Boolean).length;
      g.verdict = n >= 8 ? 'Le stand est à toi !' : (g.prises || 0) > 1 ? 'Enlève ce qui porte Octave.' : (g.lourdes || 0) > 3 ? 'Vise à côté des lourdes.' : (g.vole || 0) > 1 ? 'Attends que le volet passe.' : (g.rates || 0) > 3 ? 'Vise où la pile va être.' : 'Vise la boîte qui porte tout.';
      if (n >= 5) snd.win(); else snd.bad();
    }
  }
  function suivante() { deco.sorti = { m: g.m, x: socle(g.m, g.t) }; g.i++; g.m = piles[g.i]; g.t = 0; g.balles = BALLES; g.reste = P.temps; g.phase = 'jeu'; g.chaine = 0; g.dernier = 9; env.side(`${g.i + 1}/${PILES}`); snd.noise(0.3, { v: 0.05, f: 400, to: 900 });
    const neuf = [['marche', 'Ça bouge !'], ['volet', 'Attention au volet !']].find(([k]) => g.m[k] && !vus.has(k)); if (neuf) { vus.add(neuf[0]); dire(neuf[1], '#ffffff', 28, 1.2); } else if (g.i === PILES - 1) dire('La grande pile !', pal.accent, 32, 1.3); else if (g.m.id === 'perche') dire('Fais-le tomber !', '#ffffff', 28, 1.2); }
  const vus = new Set();

  function update(dt) {
    g.time += dt; g.t += dt; g.dernier += dt; const m = g.m;
    for (const b of g.vol) if ((b.t += dt) >= P.vol) { b.fini = true; arrive(b); } g.vol = g.vol.filter(b => !b.fini);
    for (const b of vit(m, dt)) if (compte(b) && g.phase === 'jeu') gagne(b, ex(b.x) + socle(m, g.t), ey(b.y));
    for (const b of m.corps) if (b.im && ey(b.y) > EAU + 14) { b.mort = true; plouf(ex(b.x) + socle(m, g.t), b.k === 'O'); } if (m.corps.some(b => b.mort)) m.corps = m.corps.filter(b => !b.mort);
    if (g.phase === 'jeu') {
      const n = reste(m); if (g.balles && n) { const r0 = g.reste; g.reste -= dt; if (g.reste < 2 && Math.floor(r0 / 0.4) !== Math.floor(g.reste / 0.4)) snd.tone(880, 0.05, { type: 'square', v: 0.03 }); }
      if (!n) boucle(true); else if (!g.vol.length && (g.reste <= 0 || !g.balles) && (g.dernier > 1.9 || !m.reveil && g.dernier > 0.4 || m.calme > 0.25)) boucle(false);
      else if (g.file && g.t > 0.16 && g.balles && g.reste > 0 && !g.vol.length) { const [x, y] = g.file; g.file = null; lance(x, y); }
    } else if ((g.ft += dt) > (g.bilan.at(-1) ? 0.85 : 0.7) && !g.fini) suivante();
    anime(dt);
  }
  function anime(dt) {
    const d = deco; if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null;
    d.bras = Math.max(0, d.bras - dt * 4); d.joie = Math.max(0, d.joie - dt); d.peur = Math.max(0, d.peur - dt); d.eclat = Math.max(0, d.eclat - dt * 5); d.coin = Math.max(0, d.coin - dt * 3); d.prise = Math.max(0, d.prise - dt);
    for (const q of d.fond) { q.t += dt; q.vy += 1050 * dt; q.x += q.vx * dt * 0.6; q.y += q.vy * dt; q.a += q.w * dt; } d.fond = d.fond.filter(q => q.t < 1.4 && q.y < EAU + 30);
    for (const q of d.onde) { q.t += dt; if (q.balle) { q.vy += 1200 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > EAU) { q.t = 9; plouf(q.x); } } } d.onde = d.onde.filter(q => q.t < (q.balle ? 3 : 0.7));
    for (const q of d.visee) q.t += dt; d.visee = d.visee.filter(q => q.t < P.vol);
  }

  /* ---------- Dessin ---------- */
  let SP = null;
  function boite(c, k, col) {
    const w = CW, h = CH, x = -w / 2, y = -h / 2, corps = k === 'L' ? PLOMB : k === 'B' ? '#ff5a3c' : col;
    c.save(); c.beginPath(); c.roundRect(x, y, w, h, 5); c.fillStyle = corps; c.fill(); c.clip();
    c.fillStyle = dark(corps, 0.26); c.fillRect(x + w * 0.76, y, w, h); c.fillStyle = light(corps, 0.42); c.fillRect(x + 5, y, 4.5, h);
    if (k === 'L') { c.fillStyle = dark(PLOMB, 0.45); c.fillRect(x, -10, w, 20); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-9, 7); c.lineTo(9, 7); c.lineTo(5.5, -4); c.lineTo(-5.5, -4); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.beginPath(); c.arc(0, -5, 3, Math.PI, TAU); c.stroke(); }
    else if (k === 'B') { c.fillStyle = CREME; c.fillRect(x, -9, w, 19); c.fillStyle = NUIT; c.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 4 : 9; c.lineTo(Math.cos(i * TAU / 16) * r, 0.5 + Math.sin(i * TAU / 16) * r); } c.fill(); }
    else { c.fillStyle = CREME; c.fillRect(x, -8, w, 17); c.fillStyle = dark(corps, 0.12); c.beginPath(); c.arc(0, 0.5, 5.5, 0, TAU); c.fill(); }
    c.fillStyle = light(corps, 0.6); c.fillRect(x, y, w, 4); c.fillStyle = dark(corps, 0.4); c.fillRect(x, y + h - 4, w, 4); c.restore();
  }
  const im = (c, s, n) => c.drawImage(s, -n / 2, -n / 2, n, n);
  function balle(c, x, y, r, a = 0) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = dark(ROUGE, 0.3); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = CREME; c.beginPath(); c.arc(-r * 0.1, -r * 0.1, r * 0.88, 0, TAU); c.fill(); c.strokeStyle = ROUGE; c.lineWidth = r * 0.2; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 1.15, 0, r * 0.8, s < 0 ? -0.9 : Math.PI - 0.9, s < 0 ? 0.9 : Math.PI + 0.9); c.stroke(); } c.restore(); }
  function stand(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0;
    c.fillStyle = NUIT; c.fillRect(x0, y0, w, y1 - y0);
    c.fillStyle = light(NUIT, 0.07); for (let x = Math.floor(x0 / 66) * 66; x < x1; x += 66) c.fillRect(x, y0, 33, y1 - y0);   // toile du fond
    for (let i = 0; i < 26; i++) { const x = x0 + (i * 137.5 % 1000) / 1000 * w, y = 150 + i * 97 % 330, s = 1.4 + (Math.sin(t * 1.6 + i * 2) + 1) * 0.9; c.fillStyle = light(NUIT, 0.45); c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); }
    for (const [x, y, r, col] of [[x0 + 44, 330, 22, '#ff8fb0'], [x1 - 40, 268, 30, '#38c6b4']]) { const yy = y + Math.sin(t * 0.8 + x) * 5; c.fillStyle = dark(col, 0.45); c.beginPath(); c.arc(x, yy, r, 0, TAU); c.fill(); c.save(); c.clip(); c.fillStyle = dark(col, 0.25); c.beginPath(); c.arc(x - r * 0.25, yy - r * 0.25, r, 0, TAU); c.fill(); c.restore(); }
  }
  function auvent(c, t) {
    const { x0, y0, x1 } = view, n = 9, l = (x1 - x0) / n, y = 104;
    for (let i = 0; i < n; i++) { const col = i % 2 ? CREME : ROUGE, x = x0 + i * l; c.fillStyle = dark(col, 0.3); c.beginPath(); c.arc(x + l / 2, y + 5, l / 2, 0, Math.PI); c.fill(); c.fillStyle = col; c.beginPath(); c.rect(x, y0, l + 0.5, y - y0 + 0.5); c.arc(x + l / 2, y, l / 2, 0, Math.PI); c.fill(); }
    c.fillStyle = 'rgba(20,10,46,.18)'; c.fillRect(x0, y - 8, x1 - x0, 8);
    for (let i = 0; i <= n * 2; i++) { const x = x0 + i * l / 2, yy = y + l / 2 + 17 + Math.sin(i * 1.57) * 4, on = deco.joie > 0 ? (Math.floor(t * 10) + i) % 2 : (Math.floor(t * 1.5) + i) % 3; c.fillStyle = on ? pal.accent : dark(pal.accent, 0.5); c.beginPath(); c.arc(x, yy, 5, 0, TAU); c.fill(); }
  }
  function monte(c, m, x, t) {                               // un socle et sa pile
    c.save(); c.translate(x, SOL); c.scale(Z, Z); c.translate(0, -SOL);
    for (const p of m.plats) { const l = m.larg; c.fillStyle = dark(BOIS, 0.55); c.fillRect(p - 13, SOL + 14, 26, 130); c.fillStyle = dark(BOIS, 0.35); c.fillRect(p - 13, SOL + 14, 17, 130); c.fillStyle = dark(ROUGE, 0.35); c.beginPath(); c.roundRect(p - l / 2, SOL, l, 22, 6); c.fill(); c.fillStyle = light(ROUGE, 0.12); c.beginPath(); c.roundRect(p - l / 2, SOL, l, 10, 5); c.fill(); }
    for (const b of m.corps) {
      if (!b.im) continue; c.save(); c.translate(b.x, b.y); c.rotate(b.a);
      if (b.k === '=') { c.fillStyle = dark(BOIS, 0.35); c.beginPath(); c.roundRect(-b.hw, -5, b.hw * 2, 10, 3); c.fill(); c.fillStyle = BOIS; c.beginPath(); c.roundRect(-b.hw, -5, b.hw * 2, 6, 3); c.fill(); }
      else if (b.k === 'O') { const tombe = b.bas || Math.abs(b.a) > 0.25 || Math.abs(b.vy) > 90; c.scale(0.66, 0.66); c.translate(0, 2); octave(c, { mood: deco.prise > 0 ? 'content' : tombe ? 'effort' : 'grogne', t, look: Math.sin(t * 1.4), arms: i => { const s = i < 3 ? -1 : 1, q = i % 3; return tombe ? [s * (34 + q * 14), -34 + q * 20 + Math.sin(t * 24 + i) * 9] : deco.prise > 0 && i === 5 ? [44, -46] : [s * (18 + q * 11), 35 - q * 3]; } }); if (deco.prise > 0) balle(c, 46, -54, 13); }
      else im(c, SP[b.k + (b.k === 'n' ? b.c : '')], 50);
      c.restore();
    }
    for (const b of m.corps) if (b.k === 'B') { c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = Math.sin(t * 14) > 0 ? '#ffffff' : pal.accent; c.beginPath(); c.arc(CW / 2 - 6, -CH / 2 + 1, 3 + Math.sin(t * 20) * 1.2, 0, TAU); c.fill(); c.restore(); }
    c.restore();
  }
  function bassin(c, t) {
    const { x0, x1, y1 } = view, w = x1 - x0, eau = '#3fb4da';
    c.fillStyle = dark(eau, 0.2); c.fillRect(x0, EAU - 8, w, 20);
    c.fillStyle = eau; c.beginPath(); c.moveTo(x0, EAU + 60); for (let x = x0; x <= x1 + 8; x += 8) c.lineTo(x, EAU + Math.sin(x * 0.05 + t * 2.2) * 2.6); c.lineTo(x1, EAU + 60); c.fill();
    for (const q of deco.onde) if (!q.balle) { const u = q.t / 0.7; c.strokeStyle = '#ffffff'; c.globalAlpha = 1 - u; c.lineWidth = 3; c.beginPath(); c.ellipse(q.x, EAU + 6, (q.gros ? 30 : 12) + u * (q.gros ? 70 : 26), 3 + u * 5, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    c.fillStyle = dark(ROUGE, 0.3); c.fillRect(x0, EAU + 18, w, y1 - EAU); c.fillStyle = ROUGE; c.fillRect(x0, EAU + 18, w, 40);
    c.fillStyle = CREME; for (let x = Math.floor(x0 / 40) * 40; x < x1; x += 40) { c.beginPath(); c.moveTo(x, EAU + 58); c.lineTo(x + 20, EAU + 24); c.lineTo(x + 40, EAU + 58); c.fill(); }
    c.fillStyle = dark(BOIS, 0.3); c.fillRect(x0, EAU + 58, w, y1 - EAU); c.fillStyle = BOIS; c.fillRect(x0, EAU + 58, w, 16); c.fillStyle = light(BOIS, 0.3); c.fillRect(x0, EAU + 58, w, 4);
  }
  function comptoir(c, t) {
    const y = EAU + 58, vis = Math.max(0, g.balles - (g.file ? 1 : 0));
    // La corde du temps, juste sous le bord du comptoir
    const u = clamp(g.reste / P.temps, 0, 1), bas = g.reste < 2 && g.phase === 'jeu' && g.balles; c.fillStyle = dark(BOIS, 0.6); c.beginPath(); c.roundRect(60, y + 57, 280, 12, 6); c.fill(); if (u > 0.02) { c.fillStyle = bas ? '#ffffff' : pal.accent; c.beginPath(); c.roundRect(62, y + 59, 276 * u, 8, 4); c.fill(); }
    for (let i = 0; i < BALLES; i++) { const x = 212 + i * 44; c.fillStyle = dark(BOIS, 0.5); c.beginPath(); c.ellipse(x, y + 42, 17, 7, 0, 0, TAU); c.fill(); if (i < vis) balle(c, x, y + 29 - (g.phase === 'jeu' && g.t < 0.4 ? Math.abs(Math.sin(g.t * 8 + i)) * 8 : 0), 15, 0.4 + i); }
    c.save(); c.translate(118, y + 18 - Math.abs(Math.sin(t * 9)) * 12 * Math.min(1, deco.joie)); c.rotate(-deco.bras * 0.35 + 0.05); c.scale(1.35, 1.35); pepin(c, { t, mood: deco.joie > 0 ? 'joie' : deco.peur > 0 ? 'peur' : 'ok', flap: deco.joie > 0 ? 1 : deco.bras }); c.restore();
  }
  function draw(c, t) {
    SP ??= Object.fromEntries([...COL.map((col, i) => ['n' + i, 'n', col]), ['L', 'L'], ['B', 'B']].map(([id, k, col]) => [id, sprite(50, (q, m) => { q.translate(m, m); boite(q, k, col); })]));
    const m = g.m, a = ease(clamp(g.t / 0.42, 0, 1)), x = px();
    stand(c, t);
    for (const q of deco.fond) { const s = lerp(Z, 0.65, clamp(q.t * 2.2, 0, 1)); c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.scale(s, s); if (q.k === 'balle') balle(c, 0, 0, 13); else im(c, SP[q.k + (q.k === 'n' ? q.c : '')], 50); c.restore(); }
    if (g.i && g.t < 0.42) monte(c, deco.sorti.m, W / 2 + deco.sorti.x - ease(g.t / 0.42) * 460, t);
    monte(c, m, x + (g.i ? (1 - a) * 460 : 0), t);
    if (m.volet) { const v = volet(m, g.t) + (1 - a) * 460, l = m.volet[3], h = HV[1] - HV[0]; c.save(); c.translate(v, HV[1]); c.rotate(Math.sin(t * 40) * 0.05 * deco.coin); c.fillStyle = dark(BOIS, 0.5); c.fillRect(-6, 0, 12, 130); c.fillStyle = dark(CREME, 0.35); c.beginPath(); c.roundRect(-l / 2, -h, l, h + 4, 9); c.fill(); c.save(); c.beginPath(); c.roundRect(-l / 2, -h, l, h, 9); c.clip(); c.fillStyle = CREME; c.fillRect(-l / 2, -h, l, h); c.fillStyle = ROUGE; for (let i = -4; i < 6; i++) { c.beginPath(); c.moveTo(i * 28 - 10, 0); c.lineTo(i * 28 + 4, 0); c.lineTo(i * 28 + 44, -h); c.lineTo(i * 28 + 30, -h); c.fill(); } c.restore(); c.restore(); }
    for (const q of deco.visee) { const u = q.t / P.vol; c.strokeStyle = '#ffffff'; c.lineWidth = 3.5; c.beginPath(); c.arc(q.x, q.y, 30 - 17 * u, 0, TAU); c.stroke(); }
    for (const q of deco.onde) if (q.balle) balle(c, q.x, q.y, 13, q.t * 8);
    bassin(c, t); comptoir(c, t);
    for (const b of g.vol) { const u = b.t / P.vol, X = lerp(b.x0, b.x, u), Y = lerp(EAU + 80, b.y, u) - Math.sin(Math.PI * u) * 46; balle(c, X, Y, lerp(27, 13.5, u), b.a + b.t * 16); }
    if (deco.eclat > 0) { c.fillStyle = `rgba(255,243,214,${deco.eclat * 0.45})`; c.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0); }
    auvent(c, t);
    if (g.fini && g.ft > 0.35) label(c, g.verdict, W / 2, 200, 19 * back(clamp((g.ft - 0.35) / 0.25, 0, 1)), '#ffffff');
    if (deco.msg && !(g.fini && g.ft > 0.35)) { const q = deco.msg, u = clamp(q.t / 0.18, 0, 1), o = clamp((q.d - q.t) / 0.2, 0, 1); c.globalAlpha = o; label(c, q.s, W / 2, 190, q.size * back(u), q.col); c.globalAlpha = 1; }
  }
  return { g, update, draw, hint: [W / 2, SOL - 20],
    // Un doigt trop tôt n'est pas perdu : le lancer part dès que la pile est là. Une seule balle en l'air à la fois.
    down(x, y) { if (g.fini || y > EAU + 40) return; if (g.phase === 'jeu' && g.t > 0.16 && g.balles && !g.vol.length && g.reste > 0) lance(x, y); else if (g.phase === 'fin' && g.ft > 0.35 || g.phase === 'jeu' && g.vol.length && g.balles || g.phase === 'jeu' && g.t <= 0.16) g.file = [x, y]; } };
}
