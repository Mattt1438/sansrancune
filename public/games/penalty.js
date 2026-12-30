// Penalty orbital : quinze tirs au but. Le ballon suit le trait du doigt, courbe comprise.
// Octave lit le départ du tir et laisse un gant là où il vient d'encaisser : il faut varier, courber, viser les trous.
// Sa longue-vue montre le côté qu'il guette : le ballon doit partir de l'autre, justement celui que garde le mur ou la planète.
// Trop de buts courbés de suite et il met ses lunettes : il lit les effets, mais un tir droit le prend à contre-pied.
// Monde : x latéral, y hauteur, z profondeur (0 au ballon, 1 au but). Unités : pixels d'écran dans le plan du but.
import { W, TAU, STEP, clamp, lerp, ease, back, light, dark, mix, label, nf, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

export const HW = 140, GH = 150, BR = 11;                       // demi-largeur et hauteur du but, rayon du ballon
const HOR = 280, CAM = 125, Z0 = 2.2, GY = HOR + CAM, TIRS = 15, POT = 4;   // horizon, hauteur de l'œil, grossissement au ballon, sol au but
const ZM = 0.45, ZP = 0.5, RP = 28;                  // profondeur du mur et de la planète, rayon de la planète
export const BY = HOR + CAM * Z0, droit = (B, lun) => Math.abs(B) < (lun ? 22 : 16);        // sol au ballon ; sous cet effet, le tir compte comme droit (l'arc naturel du pouce est pardonné face aux lunettes)
const sc = z => 1 / (1 / Z0 + (1 - 1 / Z0) * z), ex = (x, z) => W / 2 + x * sc(z), ey = (y, z) => HOR + (CAM - y) * sc(z);
// Réglages mesurés au robot (test/bots/penalty-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { v0: 60, v1: 180, react: 0.15, rx: 34, ry: 36, grav: 5.2e6, serie: 0.2, max: 3, su: 2.4, biais: 0.85, nc: 2, gant: 32, vif: 1.5, rd: 0.05, leurre: 60, mefie: [0, 0, 0, 2, 2, 2, 2, 2, 9, 9, 9], contre: 120, etoile: 40, facile: 0.5, base: 40, coin: 110, eff: 140, marche: 56, pas: 1.8, su2: 2.4, feinte: 0.4, fd: 0.25 };

/* ---------- Règles : pures, partagées par le jeu et les robots ---------- */
export const butX = (o, t) => o.marche ? o.marche[0] * Math.min(1, t / 0.5) * Math.sin(t * o.marche[1]) : 0;      // le but se promène
export const saut = (o, t) => o.mur && !o.mur[2] ? 46 * Math.sin(Math.PI * clamp((t - 0.03) / 0.62, 0, 1)) : 0;                // le mur saute quand le tir part, sauf derrière sa planche
export function etoile(o, t, q) {                                // étoile, dans le repère du but
  const e = o.etoile; if (!e) return null;
  q.x = e[2] ? Math.sin(t * 1.5 + e[3]) * 104 : e[0]; q.y = e[2] ? 96 + Math.sin(t * 3 + e[3] * 2) * 30 : e[1]; return q;
}
const pas1 = (o, t) => { let i = 0; while (i < o.sauts.length - 1 && o.sauts[i + 1][0] <= t) i++; return i; };
export const garde = o => ({ x: o.sauts[0][1], biais: 0, y: 36, vx: 0, vy: 0, cool: false, dort: !o.i });
// Octave. Avant le tir, il va de place en place. Après, il suit la tangente du ballon : un tir courbe l'envoie du mauvais côté.
function octa(k, o, t, b, dt) {
  const gx = butX(o, t); k.gx = gx; if (k.dort) { k.vx = k.vy = 0; if (o.marche) k.x = clamp(k.x, gx - 90, gx + 90); return; }   // endormi : premier tir, ou deux ratés de suite
  let but = gx + clamp(o.sauts[pas1(o, t)][1] + k.biais, -84, 84), v = 170, haut = 36;
  if (b && b.t > b.react && b.z < 1) {
    const r = 1 - b.z, vu = b.x + b.vx * b.T * r - 4 * b.esp * r * r; v = o.vk * b.vif;
    k.cool = Math.abs(vu - gx) > HW + 34 && r > 0.4;            // il croit que ça sort : il regarde passer
    if (k.cool) v = 40; else { but = clamp(vu, gx - HW + 20, gx + HW - 20); haut = clamp(b.ty, 34, 116); }
  } else if (b) { but = k.x; v = 60; }
  const ax = 2300 * dt; k.vx += clamp(clamp((but - k.x) * 11, -v, v) - k.vx, -ax, ax); k.x += k.vx * dt;
  k.vy += clamp(clamp((haut - k.y) * 11, -v * 0.9, v * 0.62) - k.vy, -ax, ax); k.y += k.vy * dt;
}
// Un tir : tx, ty point visé dans le plan du but, B flèche de la courbe, T durée du vol. t0 : heure du tir dans la manche.
export function lance(o, tir, t0, lun = false) {
  const A = 5 + clamp(tir.ty, 0, 200) * 0.09, { tx, ty, B, T } = tir, d = droit(B, lun), u = clamp(Math.abs(B) / 30, 0, 1), fut = o.i > 2, part = tx + 4 * B, guet = !lun && !!o.pen && part * o.pen > 24;   // il guettait le côté d'où part le ballon
  // Sans lunettes, plus le tir est droit, plus il le lit vite. Avec, il compte sur un effet, même s'il n'y en a pas.
  return { lun, guet, esp: guet ? B * 0.9 : !lun ? 0 : d ? P.leurre * Math.sign(tx || 1) : B * 0.9, react: guet || lun ? 0.03 : o.pen ? lerp(P.fd, P.feinte, u) : fut ? lerp(P.rd, o.react, u) : o.react, vif: guet ? P.su2 : lun ? d ? 1 : P.su : fut && !o.pen ? lerp(P.vif, 1, u) : 1,
    x: 0, y: 0, z: 0, vx: (tx + 4 * B) / T, vy: (ty + 4 * A) / T, ax: -8 * B / T / T, ay: -8 * A / T / T, T, ty, t: 0, t0, B, mx: 0, my: 0, mt: 0, pl: 9999, fin: '' };
}
// Un pas de vol. b.fin : mur, planete, puis au but : dehors, haut, poteau, corps, gant, but.
export function vole(b, k, o, gants, dt) {
  const z0 = b.z, t = b.t0 + b.t; b.t += dt; b.facile = k.dort && o.i > 0; octa(k, o, t, b, dt);
  if (o.planete) { const dx = o.planete[0] - b.x, dy = o.planete[1] - b.y, dz = (ZP - b.z) * 240, d = Math.hypot(dx, dy, dz), a = P.grav / (d * d + 2600) * (d < 170 ? 1 : 0); b.vx += dx / d * a * dt; b.vy += dy / d * a * dt; b.pl = Math.min(b.pl, d); if (d < RP + BR * 0.7) return b.fin = 'planete'; }
  b.vx += b.ax * dt; b.vy += b.ay * dt; b.x += b.vx * dt; b.y = Math.max(0, b.y + b.vy * dt); b.z += dt / b.T;
  if (z0 < 0.5 && b.z >= 0.5) { b.mx = b.x; b.my = b.y; }
  if (o.mur && z0 < ZM && b.z >= ZM) { const h = saut(o, b.t); if (Math.abs(b.x - o.mur[0]) < o.mur[1] * 13 + 6 && b.y + BR > h + 3 && b.y < h + 60) return b.fin = 'mur'; b.sous = !o.mur[2] && Math.abs(b.x - o.mur[0]) < o.mur[1] * 13 + 6 && b.y < h; }
  if (b.z < 1) return '';
  const x = b.x - k.gx, y = b.y, ax = Math.abs(x); b.rx = x;
  if (ax > HW + 9) return b.fin = 'dehors'; if (y > GH + 9) return b.fin = 'haut';
  if (ax > HW - 5 || y > GH - 5) return b.fin = 'poteau';
  const gi = gants.findIndex(q => Math.hypot(q.x - x, q.y - y) < P.gant + 6); if (gi >= 0) { b.gant = gi; return b.fin = 'gant'; }
  if (((b.x - k.x) / (P.rx + 6)) ** 2 + ((y - k.y) / (P.ry + 6)) ** 2 < 1) return b.fin = 'corps';
  return b.fin = 'but';
}
const rebond = u => Math.max(0, back(u)), Q = { x: 0, y: 0 };
export function note(b, o) {                                     // ce que vaut un but, avant la série
  const x = Math.abs(b.rx), coin = 1 - clamp(Math.min(Math.hypot(x - 122, b.y - 131), Math.hypot(x - 122, b.y - 14) * 1.15) / 105, 0, 1), eff = clamp((Math.abs(b.mx - b.x / 2) - 9) / 42, 0, 1), e = etoile(o, b.t0 + b.t, Q);
  const star = !!e && Math.hypot(e.x - b.rx, e.y - b.y) < P.etoile, contre = b.lun && droit(b.B, true);
  return { coin, eff, star, contre, pts: (P.base + P.coin * coin + P.eff * eff + (star ? 100 : 0) + (contre ? P.contre : 0) + (b.sous ? 40 : 0)) * (o.double ? 2 : 1) * (b.facile ? P.facile : 1) };
}
export function essai(o, k, gants, tir, t0, lun) {             // joue un tir à blanc, gardien compris
  const b = lance(o, tir, t0, lun), q = { ...k }; while (!vole(b, q, o, gants, STEP)); b.note = b.fin === 'but' ? note(b, o) : null; return b;
}
export const fois = s => 1 + Math.min(P.max - 1, s * P.serie);

/* ---------- La journée : cinq actes de trois tirs, le même contenu chaque jour dans un ordre différent ---------- */
function journee(r) {
  const actes = r.shuffle(['mur', 'planete', 'marche']), duo = r.shuffle([['mur', 'marche'], ['mur', 'planete']]), L = [], pile = r.int(0, 1);
  const stars = L.places = r.shuffle([[106, 122], [-106, 122], [112, 22], [-112, 22], [0, 126]]), r1 = [0, 0, 0, 0, 0].map(() => r.pick([-1, 1])), mef = r.shuffle(P.mefie), fly = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1];
  for (let i = 0, e = 0; i < TIRS; i++) {
    const a = Math.floor(i / 3), f = a === 0 ? [] : a < 4 ? a > 1 && i % 3 && actes[a - 1] === 'marche' ? ['marche', actes[a - 2]] : [actes[a - 1]] : i === 14 ? ['planete', 'marche'] : duo[i - 12], s = i % 3 === 2 ? r.pick([-1, 1]) : (i % 3 ? 1 : -1) * r1[a], o = { i, acte: a, f, pen: i > 1 ? -s : 0 };   // l'obstacle garde un côté, Octave guette l'autre
    // Au milieu, l'obstacle bloque les tirs droits et la courbe rentrante. Au large (un tir sur deux après la découverte), il bloque la grande courbe : il faut regarder.
    const large = (i % 3 || a > 3) && (a + i) % 2 === pile;
    if (f.includes('mur')) o.mur = [s * (large ? r.range(82, 88) : r.range(30, 42)), a > 3 && !large ? 3 : 4, large || i % 3 > 0 && r() < 0.5];
    if (f.includes('planete')) { const l = large && !o.mur || a === 4; o.planete = [(o.mur ? -s : s) * (l ? r.range(104, 122) : r.range(18, 40)), r.range(42, 72), r.int(0, 2)]; }
    if (f.includes('marche')) o.marche = [r.pick([-1, 1]) * P.marche, P.pas + a * 0.05];
    if (fly[i]) o.etoile = [0, 0, 1, r.range(0, TAU)]; else if (i % 3 === 1 || i === 2) o.etoile = [...stars[e++ % 5], 0];
    o.vk = i ? lerp(P.v0, P.v1, i / (TIRS - 1)) : 0; o.react = P.react; o.cap = a === 4 ? 3 : Math.min(POT, 1 + a); o.double = i === TIRS - 1; o.mefie = i < 3 ? 9 : i < 4 ? 2 : mef[i - 4];   // buts courbés de suite avant les lunettes : varie, donc il faut le regarder
   
    const base = r.pick([-1, 1]) * 26; o.sauts = [[0, i ? base + r.range(-20, 20) : 0]];
    if (i) for (let t = 0.75; t < 9; t += r.range(0.75, 1.1)) { const p = o.sauts.at(-1)[1], d = p > base + 24 ? -1 : p < base - 24 ? 1 : r.pick([-1, 1]); o.sauts.push([t, clamp(p + d * r.range(48, 88), -80, 80)]); }
    L.push(o);
  }
  return L;
}

export function create(env) {
  const { snd, fx, view, rng, pal, vib } = env, tirs = journee(rng);
  const g = { i: 0, o: tirs[0], phase: 'vise', t: 0, time: 0, k: garde(tirs[0]), b: null, gants: [], serie: 0, score: 0, bilan: [], effets: [], cotes: [], trait: null, fautes: {}, msg: null, tirs, slow: 1, reste: 6, butX, etoile, essai, fois };
  let doigt = null, gele = 0; const vus = new Set();
  const lunettes = () => { const n = g.o.mefie, l = n ? g.effets.slice(-n) : []; return !g.k.dort && l.length === n && l.every(x => x); };   // les derniers buts étaient courbés, peu importe le sens
  const biais = () => { const l = g.cotes.slice(-P.nc); return l.length === P.nc && l.every(x => x * l[0] > 0 && Math.abs(x) > 25) ? P.biais * l.reduce((a, b) => a + b) / P.nc : 0; };   // toujours le même côté : il s'y installe
  g.lunettes = lunettes;
  g.libre = () => g.phase === 'vise' && !g.fini;

  /* ---------- Le geste : la fin du trait est le point visé, son ventre est la courbe, sa durée la puissance ---------- */
  function lire(p) {
    // Le tir va où finit le doigt, d'où qu'il parte. Une pichenette qui s'arrête bien avant le but donne seulement sa direction.
    const a = p[0], b = p[p.length - 1], Y = b[1], f0 = clamp((Y - GY) / 80, 0, 1), X = b[0] + f0 * (200 - a[0]), h = lerp(BY - Y, a[1] - Y, f0); if (h < 42 || a[1] - b[1] < 32) return null;
    const lx = b[0] - a[0], ly = b[1] - a[1], L = Math.hypot(lx, ly) || 1; let s = 0, l = 0, arr = 0;
    for (let i = 1; i < p.length; i++) { const u = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), m = q => ((q[0] - a[0]) * -ly + (q[1] - a[1]) * lx) / L; s += u * (m(p[i]) + m(p[i - 1])) / 2; l += u; if (!arr && Math.hypot(p[i][0] - b[0], p[i][1] - b[1]) < 12) arr = p[i][2]; }
    const k = Y > GY ? (BY - GY) / Math.max(h, 60) : 1, f = 1.5 * s / (l || 1) * 0.85 * Math.min(k, 1.6), dur = Math.max((arr || b[2]) - a[2], b[2] - a[2] - 0.15);
    const tir = { tx: clamp((X - 200) * k, -330, 330), ty: Y > GY ? 5 : Math.min(GY - Y, 300), B: Math.sign(f) * clamp(Math.abs(f) - 3.5, 0, 72) * (1 - 0.45 * clamp((0.24 - dur) / 0.08, 0, 1)),   // trop vite, le ballon tourne moins
      T: lerp(1.05, 0.56, clamp((0.72 - dur) / 0.57, 0, 1)) };
    if (g.k.dort) { tir.tx = clamp(tir.tx, -HW + 18, HW - 18) * (Math.abs(tir.tx) > HW + 90 ? 1.4 : 1); if (tir.ty < GH + 60) tir.ty = Math.min(tir.ty, GH - 18); }   // il dort : le tir pardonne
    return tir;
  }
  const dire = (s, col = '#ffffff', size = 26, d = 1) => { g.msg = { s, col, size, t: 0, d }; };
  const debut = (x, y) => { g.courbe = false; g.trait = [[x, y, g.time]]; };
  // Un trait commencé avant la fin de la fête est gardé en entier : il vise là où le doigt voulait.
  function tire() {
    const tir = lire(g.trait); g.trait = null; doigt = null; if (!tir || g.phase !== 'vise') return;
    g.tir = tir; g.b = lance(g.o, tir, g.t, lunettes()); g.phase = 'vol'; g.vt = 0; g.msg = null; g.file = [];
    const p = (1.05 - tir.T) / 0.49; snd.thud(0.22 + p * 0.2); snd.noise(0.25 + Math.abs(tir.B) / 160, { v: 0.05 + p * 0.05, f: 500 + p * 700, to: 1500 + Math.abs(tir.B) * 24 }); vib(12); fx.burst(W / 2, BY, [pal.land, '#ffffff'], 7 + p * 8 | 0, { sp: 130 + p * 120, r: 4, up: 60 }); fx.shake(p * 4);
  }

  /* ---------- Fin d'un tir ---------- */
  const DIT = { dehors: 'À côté !', haut: 'Trop haut !', poteau: 'Poteau !', corps: 'Arrêté !', gant: 'Déjà vu !', mur: 'Dans le mur !', planete: 'Boum, planète !', tard: 'Trop tard !' };
  function fini(why) {
    const b = g.b, o = g.o; g.phase = 'fin'; g.vt = 0; g.why = why; g.slow = 1; if (why === 'tard') g.trait = null; g.leve = false; g.choc = 0; g.score0 = g.score;
    if (why === 'but') {
      const n = note(b, o), m = fois(g.serie), pts = Math.round(n.pts * m); g.n = n; g.score += pts; g.serie += n.star ? 2 : 1; g.rates = 0; env.score(g.score); g.bilan.push(n.star ? 2 : 1); if (g.bilan.length >= 10 && g.bilan.slice(-10).every(Boolean)) env.feat?.();
      g.beau = n.eff > 0.55 && n.coin > 0.35 || n.coin > 0.8 || n.star || n.contre; g.choc = b.cool || n.contre ? 2 : g.beau ? 1 : 0; apres(why);
      g.effets.push(droit(b.B, b.lun) ? 0 : b.B); g.cotes.push(b.rx); g.gants.push({ x: b.rx, y: clamp(b.y, 14, 134), t: 0 }); while (g.gants.length > (tirs[g.i + 1] || o).cap) g.gants.shift();
      const [X, Y] = S(ex(b.x, 1), ey(b.y, 1)); fx.text(X, Math.max(Y - 14, 190), '+' + nf(pts), pal.accent, 25, 1); fx.freeze(g.beau ? 0.08 : 0.045); fx.shake(g.beau ? 9 : 5); fx.burst(X, Y, [pal.accent, '#ffffff', '#ff5d73'], g.beau ? 26 : 12, { sp: 260 }); if (g.beau) fx.ring(X, Y, '#ffffff', 10, 90, 0.5, 9);
      dire(g.k.dort ? 'Il dormait !' : n.star ? 'Étoile, série +2 !' : n.contre ? 'Contre-pied !' : b.cool && (g.vus = (g.vus || 0) + 1) < 3 ? 'Il l’a vu dehors !' : b.sous ? 'Sous le mur !' : n.coin > 0.8 ? (b.y > 75 ? 'Lucarne !' : 'Petit filet !') : n.eff > 0.55 ? 'Quel effet !' : 'But !', g.beau ? pal.accent : '#ffffff', g.beau ? 32 : 26);
      snd.noise(0.22, { v: 0.12, f: 2600, to: 900 }); snd.noise(1, { v: 0.05 + g.serie * 0.006, f: 620, to: 880, q: 0.5 }); for (let q = 0; q < (g.beau ? 4 : 2); q++) snd.note(g.serie + q * 2, { at: q * 0.07 }); vib(g.beau ? [20, 30, 30] : 18);
    } else {
      apres(why); g.fautes[why] = (g.fautes[why] || 0) + 1; g.bilan.push(0); g.serie = 0; g.rates = (g.rates || 0) + (b?.lun && !droit(b.B, true) ? 0.5 : 1); g.beau = false; let s = DIT[why];
      if (why === 'corps' && b.guet) { s = 'Il guettait ce côté !'; g.guets = (g.guets || 0) + 1; }
      if (why === 'corps' && b.lun && !droit(b.B, true)) { s = 'Lunettes : tire droit !'; g.lus = (g.lus || 0) + 1; }
      dire(s, '#ffffff', 26); snd.noise(0.7, { v: 0.05, f: 700, to: 260, q: 0.6 });
      if (why === 'gant') { g.garde = g.gants.splice(b.gant, 1)[0]; snd.tone(190, 0.16, { type: 'square', v: 0.06, to: 120 }); }
      if (why === 'corps' || why === 'gant') { snd.thud(0.34); fx.shake(5); fx.freeze(0.05); fx.burst(...S(ex(b.x, 1), ey(b.y, 1)), '#ffffff', 8, { sp: 170 }); }
      else if (why === 'poteau') { for (const f of [1180, 1770, 2660]) snd.tone(f, 0.5, { v: 0.05 }); fx.shake(8); fx.freeze(0.05); vib(25); }
      else if (why === 'mur') { snd.thud(0.3); snd.tone(320, 0.9, { v: 0.07, to: 1500 }); fx.shake(5); }
      else if (why === 'planete') { snd.tone(110, 0.4, { v: 0.2, to: 260 }); fx.shake(4); }
      else if (why === 'tard') { for (let q = 0; q < 3; q++) snd.tone(2050, 0.09, { type: 'square', v: 0.035, at: q * 0.1 }); }
      vib(30);
    }
    if (g.i === TIRS - 1) fin();
  }
  function fin() {
    g.fini = true; env.end(1.7); const n = g.bilan.filter(Boolean).length; g.buts = n;
    const [f] = Object.entries(g.fautes).sort((a, b) => b[1] - a[1])[0] || [''];
    g.verdict = n >= 12 ? 'Octave rend ses gants !' : { corps: g.lus * 2 > g.fautes.corps ? 'Tire droit s’il a ses lunettes.' : g.guets * 2 > g.fautes.corps ? 'Pars du côté qu’il ne guette pas.' : 'Courbe pour le tromper.', gant: 'Évite les gants.', mur: 'Passe à côté du mur.', dehors: 'Finis ton trait plus dedans.', haut: 'Finis ton trait plus bas.', poteau: 'Une poussière trop loin !', planete: 'Contourne la planète.', tard: 'Tire plus vite.' }[f] || 'Bien joué !';
    if (n >= 8) { snd.win(); v.foule = 2.6; } else snd.bad();
  }
  function suivant() {
    g.i++; const o = g.o = tirs[g.i], x = g.k.x; g.k = garde(o); g.k.x = clamp(x, -90, 90); g.k.biais = biais(); if (g.rates >= 2) { g.gants.length = 0; g.k.dort = true; g.o = { ...o, mur: null, planete: null, marche: null, pen: 0 }; }   // deux ratés : il se rendort jusqu'au prochain but, lâche ses gants, et le chemin est libre
    g.k.lun = lunettes(); g.k.pen = g.k.lun || g.k.dort ? 0 : g.o.pen; if (g.k.lun) { snd.tone(1250, 0.07, { v: 0.05, at: 0.3 }); snd.tone(1680, 0.09, { v: 0.05, at: 0.38 }); }
    if (g.o.mur) for (const q of g.gants) if (Math.abs(ex(q.x, 1) - ex(g.o.mur[0], ZM)) < (g.o.mur[1] * 13 + 8) * sc(ZM)) q.y = Math.max(q.y, 50);   // jamais de gant caché derrière le mur
    g.b = null; g.phase = 'vise'; g.t = 0; g.garde = null; g.vt = 0; v.on = true; v.face = 0; v.ouf = 0;
    if (o.etoile && !o.etoile[2] && g.gants.some(q => Math.hypot(q.x - o.etoile[0], q.y - o.etoile[1]) < 46)) { const p = tirs.places.find(e => !g.gants.some(q => Math.hypot(q.x - e[0], q.y - e[1]) < 46)); o.etoile = g.o.etoile = p ? [...p, 0] : [0, 0, 1, o.i]; }   // jamais d'étoile derrière un gant
    const left = TIRS - g.i; g.reste = clamp((83 - g.time) / left - 1.9, 2.2, 4.2);
    env.side(`${g.i + 1}/${TIRS}`); snd.pop(2 + g.i);
    const neuf = [g.o.mur?.[2] ? 'planche' : '', ...o.f].find(f => (f === 'planche' || g.o[f]) && !vus.has(f)); if (neuf) vus.add(neuf);
    if (neuf) dire({ mur: 'Le mur saute !', planche: 'Pas par-dessous !', planete: 'La planète attire !', marche: 'Le but se sauve !' }[neuf], '#ffffff', 26, 1.3); else if (o.double) dire('Dernier tir, ×2 !', pal.accent, 28, 1.4); else if (g.k.dort) dire('Il se rendort !', '#ffffff', 26, 1.3); else if (g.k.lun && (g.lun = (g.lun || 0) + 1) < 3) dire(g.lun > 1 ? 'Encore ses lunettes !' : g.effets.some(x => x) ? 'Il lit tes courbes !' : 'Lunettes : tire droit !', '#ffffff', 26, 1.3); else if (g.k.pen && (g.guette = (g.guette || 0) + 1) < 3) dire(g.guette > 1 ? 'Pars de l’autre côté !' : g.k.pen < 0 ? 'Il guette à gauche !' : 'Il guette à droite !', '#ffffff', 26, 1.4); else if (o.i === 12) dire('Tout à la fois !', '#ffffff', 26, 1.3); else if (g.gants.length && !g.dit) { g.dit = 1; dire('Il garde ce coin !', '#ffffff', 26, 1.3); }
    if (g.leve) { g.leve = false; tire(); } else if (doigt && !g.trait) debut(...doigt);
  }

  function update(dt) {
    g.time += dt; if (g.msg && (g.msg.t += dt) > g.msg.d) g.msg = null; for (const q of g.gants) q.t += dt;
    if (g.phase === 'vise') {
      const r0 = g.reste; g.t += dt; g.reste -= dt; const i = pas1(g.o, g.t - dt); octa(g.k, g.o, g.t, null, dt); if (pas1(g.o, g.t) !== i) snd.tone(170, 0.08, { v: 0.05, to: 240 });
      if (g.reste < 1.4 && Math.floor(r0 / 0.35) !== Math.floor(g.reste / 0.35)) snd.tone(880, 0.05, { type: 'square', v: 0.03 });
      if (g.trait && g.reste <= 0) tire();
      if (g.phase === 'vise' && g.reste <= 0) fini('tard');
    } else if (g.phase === 'vol') {
      const b = g.b; g.vt += dt; if (b.z > 0.7 && g.slow === 1 && !gele) { const x = b.x + b.vx * b.T * (1 - b.z) + b.ax * (b.T * (1 - b.z)) ** 2 / 2 - butX(g.o, g.t + b.t), y = b.ty; gele = 1; if (Math.abs(x) < HW - 4 && y < GH && (Math.abs(b.B) > 24 || Math.abs(x) > 88 && y > 88)) { g.slow = 0.36; snd.tone(520, 0.45, { v: 0.05, to: 130 }); } }
      const f = vole(b, g.k, g.o, g.gants, dt * g.slow); b.cool ||= g.k.cool ; (g.file ||= []).push([b.x, b.y, b.z]); if (g.file.length > 34) g.file.shift();
      if (f) { gele = 0; g.t += b.t; fini(f); }
    } else if (g.phase === 'fin') {
      g.vt += dt; if (g.fini && g.buts >= 8 && Math.floor(g.vt * 7) !== Math.floor((g.vt - dt) * 7)) fx.burst(40 + Math.random() * 320, 210 + Math.random() * 60, [pal.accent, '#ffffff', '#ff5d73', '#8f7bff'], 12, { sp: 210, g: 260, up: 90, life: 1 }); const d = g.why === 'but' ? (g.beau ? 1.05 : 0.85) : 0.85;
      if (!g.fini) { g.gxf = g.k.gx; if (g.vt > d || (g.trait || doigt) && g.vt > 0.4) suivant(); }
    }
    anime(dt);
  }

  /* ---------- Ce qui bouge pour le plaisir : rien ici ne touche au score ---------- */
  const v = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, on: true, zoom: 1, foule: 0, filet: 0, fx: 0, fy: 0, a: 0, ko: null, coup: 0, elan: 0, rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], plane: 0, face: 0, ouf: 0, gx: 0 };
  const S = (x, y) => [(x - W / 2) * v.zoom + W / 2, (y - 330) * v.zoom + 330];
  function tourne(ax, ay) {                  // le ballon roule : matrice de rotation tenue à jour
    const m = v.rot, c1 = Math.cos(ax), s1 = Math.sin(ax), c2 = Math.cos(ay), s2 = Math.sin(ay);
    for (let j = 0; j < 3; j++) { const y = m[3 + j] * c1 - m[6 + j] * s1, z = m[3 + j] * s1 + m[6 + j] * c1, x = m[j] * c2 + z * s2; m[6 + j] = z * c2 - m[j] * s2; m[j] = x; m[3 + j] = y; }
  }
  function apres(why) {                      // où va le ballon, une fois le sort jeté
    const b = g.b; v.ouf = 0; if (!b) { v.vx = 60; return; } Object.assign(v, { x: b.x, y: b.y, z: b.z, vx: b.vx * 0.5, vy: b.vy * 0.4, vz: 1 / b.T });
    if (why === 'but') { v.filet = g.beau ? 1.5 : 1; v.fx = b.rx; v.fy = b.y; v.foule = g.beau ? 1.6 : 1; v.vz = 1.1; }
    else if (why === 'poteau') { v.vx = -b.rx * 1.3; v.vy = 210; v.vz = -0.75; v.filet = 0.25; v.fx = b.rx; v.fy = b.y; }
    else if (why === 'mur') { v.vx = (b.x - g.o.mur[0]) * 3 + 20; v.vy = 180; v.vz = -0.5; const n = g.o.mur[1]; v.ko = { i: clamp(Math.round((b.x - g.o.mur[0]) / 26 + (n - 1) / 2), 0, n - 1), t: 0 }; }
    else if (why === 'planete') { v.plane = 1; v.vx = (b.x - g.o.planete[0]) * 7; v.vy = 230; v.vz = -0.35; }
    else if (why === 'corps') v.face = Math.hypot(b.x - g.k.x, b.y - g.k.y - 6) < 24 ? 1 : 0;
  }
  function anime(dt) {
    const k = g.k, but = butX(g.o, g.t + (g.phase === 'vol' ? g.b.t : 0)); v.gx = g.phase === 'fin' ? v.gx : but + (v.gx - but) * Math.exp(-dt * (g.phase === 'vise' && g.t < 0.4 ? 9 : 60));
    v.zoom += ((g.slow < 1 ? 1.13 : 1) - v.zoom) * (1 - Math.exp(-dt * (g.slow < 1 ? 9 : 5))); v.foule = Math.max(0, v.foule - dt * 0.9); v.filet *= Math.exp(-dt * 2.6); v.plane = Math.max(0, v.plane - dt * 1.8); v.ouf += dt;
    v.elan += ((g.trait ? 1 : 0) - v.elan) * (1 - Math.exp(-dt * 14)); v.coup = g.phase === 'vol' ? Math.min(1, v.coup + dt * 5) : Math.max(0, v.coup - dt * 3); if (v.ko && (v.ko.t += dt) > 3) v.ko = null;
    if (g.phase === 'vise') { v.z = 0; const u = g.i ? 1 - Math.min(1, g.t / 0.28) : 0; v.x = -52 * u * u; v.y = 9 * Math.abs(Math.sin(u * 5)); if (u) tourne(0, 14 * u * dt); v.a += ((k.pen || 0) * 0.2 - v.a) * (1 - Math.exp(-dt * 8)); }   // Pépin fait rouler le ballon suivant
    else if (g.phase === 'vol') { const b = g.b, q = dt * g.slow; v.x = b.x; v.y = b.y; v.z = b.z; tourne(-13 * q, clamp(b.B * -0.4, -22, 22) * q); v.a = clamp(k.vx * 0.0042, -0.75, 0.75) * clamp((k.y - 30) / 26, 0.35, 1); }
    else if (!g.b) { v.x += 70 * dt; v.y = Math.abs(Math.sin(v.ouf * 16)) * 5; tourne(0, 3 * dt); }
    else {
      const w = g.why; v.vy -= 820 * dt; tourne(-5 * dt, 0);
      if (w === 'corps' || w === 'gant') { const p = w === 'gant' ? g.garde : null, u = Math.min(1, v.ouf * 6); v.x = p ? v.gx + p.x : lerp(v.x, k.x + (v.face ? 0 : 30), u); v.y = p ? p.y : lerp(v.y, k.y + (v.face ? 4 - v.ouf * 14 : 26 + Math.abs(Math.sin(v.ouf * 9)) * 26), u); }
      else {
        v.x += v.vx * dt; v.y += v.vy * dt; v.z += v.vz * dt; if (w === 'but') { if (v.z > 1.1) { v.z = 1.1; v.vz = 0; v.vx *= Math.exp(-dt * 9); } v.x = clamp(v.x, v.gx - HW + 13, v.gx + HW - 13); }
        else if (v.z > 1.55 && v.on) { v.on = false; v.foule = 0.7; const [X, Y] = S(ex(v.x, 1.5), Math.min(ey(v.y, 1.5), 330)); fx.burst(X, Y, ['#ffffff', pal.land], 9, { sp: 140 }); snd.pop(2); }
        if (v.y < 0) { v.y = 0; v.vy = v.vy < -60 ? v.vy * -0.52 : 0; v.vx *= 0.7; v.vz *= 0.7; }
      }
      k.y += ((w === 'but' && g.vt > 0.12 ? (g.choc ? 17 : 34) : w === 'but' ? k.y : 38) - k.y) * (1 - Math.exp(-dt * 8)); const s = Math.sign(k.vx) || 1; v.a += ((g.choc === 1 ? s * 1.35 : 0) - v.a) * (1 - Math.exp(-dt * 7));
    }
  }

  /* ---------- Dessin ---------- */
  const INK = '#1b1035', WH = '#ffffff', CIEL = pal.bg, HERBE = '#a9e45c', NUIT = dark(CIEL, 0.34);
  const ov = (c, x, y, a, b, col, q = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), q, 0, TAU); c.fill(); };
  const re = (c, x, y, w, h, col, q = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, q); c.fill(); };
  const li = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const po = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  const astre = (c, x, y, q, col, a = 0) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const e = i % 2 ? q * 0.5 : q, b = a - Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(b) * e, y + Math.sin(b) * e); } c.closePath(); c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = q * 0.28; c.stroke(); c.fill(); };
  const hash = i => { const q = Math.sin(i * 127.1) * 43758.5453; return q - Math.floor(q); };
  let gens = null;
  function peuple() {                        // six têtes de supporters, calmes ou bras levés
    const cols = ['#ff8a5c', '#8f7bff', '#ffd84a', '#5cc8ff', '#ff7fb0', '#d8ff9a'];
    gens = cols.flatMap((h, i) => [0, 1].map(j => sprite(54, (c, m) => {
      const col = mix(h, NUIT, 0.42), L = mix(h, NUIT, 0.26); if (j) for (const q of [-1, 1]) { li(c, col, 6, m + q * 12, m + 12, m + q * 19, m - 12); ov(c, m + q * 19, m - 14, 4.5, 4.5, L); }
      re(c, m - 16, m - 2, 32, 40, dark(col, 0.2), 14); if (i % 3 === 0) for (const q of [-7, 7]) { li(c, col, 3.4, m + q, m - 10, m + q * 1.3, m - 19); ov(c, m + q * 1.3, m - 20, 3.4, 3.4, L); } if (i % 3 === 1) po(c, L, m - 13, m - 9, m, m - 25, m + 13, m - 9);
      ov(c, m, m, 15, 14, col); ov(c, m - 3, m - 3, 11, 10, L); const e = dark(col, 0.72); if (i === 2 || i === 4) { ov(c, m, m - 2, 6, 6, '#e8fff2'); ov(c, m, m - 1, 2.8, 3, e); } else for (const q of [-5, 5]) ov(c, m + q, m - 2, 2.2, 3, e); if (j) ov(c, m, m + 7, 4.5, 3.6, e); else li(c, e, 2, m - 3, m + 6, m + 3, m + 6);
    })));
  }
  const cr = x => ((x - 200) / 200) ** 2 * 11;   // tout s'arrondit un peu : on joue sur une petite planète
  function ciel(c, t) {
    const x0 = view.x0 - 20, X = view.x1 - x0 + 20, y0 = view.y0 - 20; c.fillStyle = CIEL; c.fillRect(x0, y0, X, 480);
    for (const [q, k] of [[250, 0.06], [170, 0.12]]) ov(c, 96, 96, q, q, light(CIEL, k)); c.fillStyle = light(CIEL, 0.6);
    for (let i = 0; i < 30; i++) { c.beginPath(); c.arc(x0 + hash(i) * X, y0 + hash(i + 50) * (240 - y0), (1 + hash(i + 9) * 1.6) * (0.8 + 0.3 * Math.sin(t * 2 + i)), 0, TAU); c.fill(); }
    const P = light(CIEL, 0.42), D = light(CIEL, 0.2); ov(c, 96, 118, 47, 47, D); c.save(); c.beginPath(); c.arc(96, 118, 47, 0, TAU); c.clip(); ov(c, 86, 108, 47, 47, P); ov(c, 74, 124, 14, 8, D); ov(c, 108, 96, 9, 6, D); ov(c, 66, 96, 6, 4, D); c.restore(); c.strokeStyle = light(CIEL, 0.66); c.lineWidth = 7; c.beginPath(); c.ellipse(96, 118, 78, 17, -0.3, -0.4, Math.PI + 0.4); c.stroke();
    ov(c, 322 + Math.sin(t * 0.3) * 4, 128, 15, 15, light(CIEL, 0.3)); ov(c, 318 + Math.sin(t * 0.3) * 4, 124, 12, 12, light(CIEL, 0.45));
  }
  function tribune(c, t) {
    const x0 = view.x0 - 30, x1 = view.x1 + 30; if (!gens) peuple();
    if (view.x0 < -54) for (const x of [-22, 422]) {   // projecteurs : seulement si l'écran est assez large pour les montrer entiers
      li(c, NUIT, 9, x, 330, x, 150); re(c, x - 31, 128, 62, 36, NUIT, 8); for (let i = 0; i < 6; i++) ov(c, x - 19 + (i % 3) * 19, 138 + (i > 2 ? 16 : 0), 6.5, 6.5, '#f4ffe0'); }
    for (let r = 0; r < 4; r++) {
      const y = 222 + r * 38; c.fillStyle = mix(NUIT, CIEL, 0.36 - r * 0.12); c.beginPath(); c.moveTo(x0, 420); for (let x = x0; x <= x1; x += 24) c.lineTo(x, y - 8 + cr(x)); c.lineTo(x1, 420); c.fill();
      for (let i = Math.floor(x0 / 37); i <= x1 / 37; i++) {
        const h = hash(i * 13 + r * 71), x = i * 37 + (r % 2) * 18 + h * 7, olé = v.foule > 0.02 ? clamp(v.foule * 1.4 - Math.abs(x - 200 - v.gx) / 500, 0, 1) : 0, up = olé > 0.15 || Math.sin(t * 0.9 + h * 40) > 0.985, j = olé * Math.abs(Math.sin(t * 11 + h * 5)) * 15 + Math.sin(t * 2.2 + h * 9) * 1.4;
        if (h > 0.9) continue; c.drawImage(gens[(h * 97 | 0) % 6 * 2 + (up ? 1 : 0)], x - 23, y - 23 + cr(x) - j, 46, 46);
      }
    }
    for (let i = Math.floor(x0 / 96); i <= x1 / 96; i++) {     // panneaux au bord du terrain
      const x = i * 96 + 6, y = 353 + cr(x + 46), k = ((i % 3) + 3) % 3, col = ['#0b5d49', '#f4fff0', '#0e7a5e'][k], e = k === 1 ? '#0b7a58' : pal.accent; re(c, x, y + 4, 91, 34, dark(col, 0.35), 5); re(c, x, y, 91, 31, col, 5);
      if (k === 0) { ov(c, x + 45, y + 16, 9, 9, e); c.strokeStyle = e; c.lineWidth = 3; c.beginPath(); c.ellipse(x + 45, y + 16, 19, 4.5, -0.25, 0, TAU); c.stroke(); } else if (k === 1) for (const q of [22, 45, 68]) astre(c, x + q, y + 16, 6, e); else for (const q of [18, 36, 54, 72]) po(c, e, x + q - 5, y + 9, x + q + 3, y + 16, x + q - 5, y + 23, x + q + 1, y + 23, x + q + 9, y + 16, x + q + 1, y + 9);
    }
  }
  const sol = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(ex(p[i], p[i + 1]), ey(0, p[i + 1])); c.stroke(); };
  function pelouse(c) {
    const x0 = view.x0 - 20, x1 = view.x1 + 20, top = 386; c.fillStyle = HERBE; c.beginPath(); c.moveTo(x0, view.y1 + 30); for (let x = x0; x <= x1; x += 20) c.lineTo(x, top + cr(x)); c.lineTo(x1, view.y1 + 30); c.fill(); c.save(); c.clip();
    for (let i = 0; i < 9; i++) if (i % 2) { const a = ey(0, 1.16 - i * 0.19), b = ey(0, Math.max(-0.58, 1.16 - (i + 1) * 0.19)); c.fillStyle = '#97d64c'; c.fillRect(x0, a, x1 - x0, b - a); }
    for (const [x, z, q] of [[-190, 0.62, 21], [176, 0.42, 25], [-98, 0.24, 11], [92, -0.13, 15], [-205, 0.9, 12]]) { const s = sc(z), X = ex(x, z), Y = ey(0, z); ov(c, X, Y - 2, q * s, q * s * 0.4, '#c9f58a'); ov(c, X, Y + 1, q * s * 0.88, q * s * 0.33, '#7fbd3c'); ov(c, X + 2, Y + 3, q * s * 0.7, q * s * 0.22, '#6cab33'); }
    const B = '#f4ffe6'; sol(c, B, 5, -400, 1, 400, 1); sol(c, B, 5, -176, 1, -176, 0.66, 176, 0.66, 176, 1); c.strokeStyle = B; c.lineWidth = 5; c.beginPath(); c.ellipse(200, ey(0, 0.06), 118, 34, 0, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); ov(c, 200, BY + 3, 25, 9, 'rgba(20,10,46,.1)'); ov(c, 200, BY + 2, 21, 7, B);
    for (let i = 0; i < 26; i++) { const X = x0 + hash(i + 3) * (x1 - x0), Y = 430 + hash(i + 30) * (view.y1 - 430), s = (Y - 280) / 170; for (const q of [-1, 0, 1]) li(c, '#86c73f', 1.6 * s, X, Y, X + q * 3.2 * s, Y - (5 - Math.abs(q)) * s); if (i % 5 === 0) { ov(c, X + 9 * s, Y - 3 * s, 2.6 * s, 2.2 * s, WH); ov(c, X + 9 * s, Y - 3 * s, 1 * s, 1 * s, pal.accent); } }
    c.restore();
  }

  function cage(c, t) {                      // filet : une vague part du point d'impact
    const g0 = v.gx, zb = 1.17, n = 12, m = 7, P0 = (i, j, z) => { const x = -HW + i / n * HW * 2, y = j / m * GH * (z > 1 ? 0.94 : 1), d = Math.hypot(x - v.fx, y - v.fy), w = v.filet * Math.exp(-d * d / 3400) * (22 + Math.sin(t * 24 - d * 0.09) * 7) + Math.sin(t * 1.7 + i * 0.7) * 0.6, s = sc(z); return [200 + (g0 + x * 0.965) * s + (x - v.fx) * w * 0.004, HOR + (CAM - y) * s - w * 0.75]; };
    c.fillStyle = 'rgba(11,60,48,.34)'; c.beginPath(); c.rect(ex(g0 - HW, 1), ey(GH, 1), HW * 2, GH); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = 1.5; c.beginPath();
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const p = P0(i, j, zb); j ? c.lineTo(...p) : c.moveTo(...p); } for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const p = P0(i, j, zb); i ? c.lineTo(...p) : c.moveTo(...p); }
    for (let j = 0; j <= m; j++) for (const s of [0, n]) { const p = P0(s, j, zb); c.moveTo(ex(g0 + (s ? HW : -HW), 1), ey(j / m * GH, 1)); c.lineTo(...p); } for (let i = 0; i <= n; i++) { c.moveTo(ex(g0 - HW + i / n * HW * 2, 1), ey(GH, 1)); c.lineTo(...P0(i, m, zb)); } c.stroke();
  }
  function poteaux(c, t) {
    const l = ex(v.gx - HW, 1), q = ex(v.gx + HW, 1), h = ey(GH, 1), y = GY, m = g.o.marche; let a = 0, b = 0;
    if (m) { const w = Math.sin(t * 15); a = Math.max(0, w) * 7; b = Math.max(0, -w) * 7; for (const [x, u] of [[l, a], [q, b]]) { ov(c, x + 3, y + 9, 17, 5, 'rgba(20,10,46,.2)'); li(c, '#c43a55', 8, x, y - 8, x, y + 3 - u); const d = Math.sign(Math.cos(g.t * m[1]) * m[0]) || 1; ov(c, x + d * 5, y + 6 - u, 13, 7, '#8f2440'); ov(c, x + d * 4, y + 4 - u, 12, 6, '#ff5d73'); } }
    else for (const x of [l, q]) ov(c, x + 4, y + 2, 11, 4, 'rgba(20,10,46,.2)');
    for (const [col, w, o] of [['#93a5b8', 11, 1.6], [WH, 8, -0.6]]) li(c, col, w, l + o, y - (m ? 8 : 0), l + o, h + o, q + o, h + o, q + o, y - (m ? 8 : 0));
  }
  function gant(c, x, y, s, a, col = '#2f7df6', poing = 0) {
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate(a); re(c, -10, 11, 20, 12, WH, 4); re(c, -10, 17, 20, 5, dark(WH, 0.18), 3);
    for (const [w, k] of [[4, dark(col, 0.34)], [0, col]]) { c.fillStyle = c.strokeStyle = k; c.lineCap = 'round'; c.beginPath(); c.arc(0, 2, 13 + w / 2, 0, TAU); c.fill(); c.lineWidth = 9 + w; c.beginPath(); for (const q of [-9, 0, 9]) { c.moveTo(q * 0.8, -4); c.lineTo(q * 1.15, poing ? -9 : -19 + Math.abs(q) * 0.35); } c.moveTo(9, 6); c.lineTo(poing ? 14 : 20, poing ? 3 : -1); c.stroke(); }
    ov(c, -4, -1, 5, 4, light(col, 0.4)); c.restore();
  }
  function gardien(c, t) {
    const k = g.k, s = 0.86, fini = g.phase === 'fin', b = g.b, vol = g.phase === 'vol', bas = clamp(1 - (k.y - 34) / 120, 0.4, 1); if (g.phase === 'vise') v.gy = 0;
    const saute = g.phase === 'vise' ? Math.min(1, Math.abs(k.vx) / 150) * Math.abs(Math.sin(t * 13)) * 9 : 0, rage = fini && g.why === 'but' && !g.choc ? Math.abs(Math.sin(t * 17)) * 7 : 0, fete = fini && g.why !== 'but' ? Math.abs(Math.sin(v.ouf * 9)) * 12 : 0, X = ex(k.x, 1), Y = GY - k.y - saute - fete + 4;
    ov(c, X + 6, GY + 3, 46 * bas, 9 * bas, 'rgba(20,10,46,.24)');
    const pris = [], loc = (x, y) => { const dx = (x - X) / s, dy = (y - Y) / s, ca = Math.cos(-v.a), sa = Math.sin(-v.a); return [dx * ca - dy * sa, dx * sa + dy * ca]; }, G = g.garde && fini ? [...g.gants, { ...g.garde, t: 9 }] : g.gants;
    const chute = g.fini && g.buts >= 12 ? Math.max(0, g.vt - 0.3) : 0;   // il rend ses gants : ils tombent, le drapeau blanc sort
    const P = G.map(q => { const u = rebond(clamp((q.t - 0.25) / 0.4, 0, 1)); return [lerp(X, ex(v.gx + q.x, 1), u), chute ? ey(Math.max(9, q.y - 900 * chute * chute), 1) : lerp(Y, ey(q.y, 1), u) + Math.sin(t * 3 + q.x) * 2, q]; });
    const near = vol && b.z > 0.45 && !k.cool && !k.dort ? clamp((b.z - 0.45) / 0.4, 0, 1) : fini && g.why === 'corps' && !v.face ? 1 : 0, bx = ex(v.x, Math.max(v.z, 0.7)), by = ey(v.y, Math.max(v.z, 0.7)), D = Math.hypot(bx - X, by - Y) || 1, R = Math.min(D, 68);
    if (!chute) for (const p of P) { const l = p[0] < X ? [0, 1, 2, 3, 4, 5] : [3, 4, 5, 0, 1, 2]; for (const i of l) if (!pris[i]) { pris[i] = loc(p[0], p[1] + 14); break; } }
    if (near) { let n = 0; for (const i of bx < X ? [2, 1, 5] : [5, 4, 2]) if (!pris[i] && n < 2) { const a = Math.atan2(by - Y, bx - X) + (n ? 0.34 : -0.2), l = loc(X + Math.cos(a) * R, Y + Math.sin(a) * R); pris[i] = [lerp(l[0] < 0 ? -40 : 40, l[0], near), lerp(42, l[1], near)]; n++; } }
    const noeud = g.choc && fini, o = g.o, i = pas1(o, g.t + 0.36), look = g.phase === 'vise' ? k.pen ? k.pen * 1.5 : clamp((o.sauts[i][1] + k.biais + v.gx - k.x) / 26, -1.3, 1.3) : clamp((bx - X) / 60, -1.3, 1.3), sq = fini && g.why === 'corps' ? Math.exp(-v.ouf * 7) * 0.3 : 0;
    c.save(); c.translate(X, Y); c.rotate(v.a); c.scale(s * (1 + sq), s * (1 - sq) - rage * 0.012);
    for (const q of [-1, 1]) { c.strokeStyle = dark('#ff5d73', 0.3); c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(q * 22, 14); c.quadraticCurveTo(q * 52, 26, q * (54 + Math.sin(t * 3 + q) * 4), 4 + Math.cos(t * 3) * 5 - rage * 3); c.stroke(); ov(c, q * (54 + Math.sin(t * 3 + q) * 4), 4 + Math.cos(t * 3) * 5 - rage * 3, 6, 6, '#ff9aa8'); }
    octave(c, { t, mood: noeud || k.cool ? 'content' : fini && g.why !== 'but' ? 'content' : vol ? 'effort' : 'grogne', look, arms: q => pris[q] || (rage ? [(q < 3 ? -1 : 1) * (26 + q % 3 * 17), 46 - Math.abs(Math.sin(t * 17 + q)) * 22] : noeud ? [Math.sin(q * 2.2 + t * 5) * 46, 30 + Math.cos(q * 3 + t * 5) * 20] : null) });
    const yb = Math.sin(t * 2.4) * 1.5; if (noeud) { ov(c, 0, 12 + yb, 14, 9, '#ff5d73'); for (const q of [-13, 13]) { ov(c, q, -11 + yb, 14, 15, WH); ov(c, q, -11 + yb, 3.2, 3.2, INK); } ov(c, 0, 13 + yb, 6 + Math.sin(t * 30), 8, INK); for (const q of [-1, 1]) ov(c, q * (34 + (v.ouf * 40 % 14)), -38 + yb - (v.ouf * 30 % 10), 3.4, 5.4, '#bfe9ff', q * 0.6); }
    if (k.dort && !(fini && g.why !== 'tard')) { for (const q of [-13, 13]) { ov(c, q, -10 + yb, 13, 13, '#f0526a'); c.strokeStyle = INK; c.lineWidth = 3.4; c.beginPath(); c.arc(q, -10 + yb, 7, 0.3, Math.PI - 0.3); c.stroke(); } ov(c, 0, 13 + yb, 14, 9, '#ff5d73'); ov(c, 0, 12 + yb, 4 + Math.sin(t * 2.4) * 2, 4.5 + Math.sin(t * 2.4) * 2.5, INK); }   // au premier tir, il dort encore
    if (k.lun) { const u = g.phase === 'vise' ? rebond(clamp((g.t - 0.1) / 0.4, 0, 1)) : 1, vole = g.choc && fini ? v.ouf : 0; c.save(); c.translate(vole * 70, -10 + yb - (1 - u) * 130 - vole * 260 + vole * vole * 420); c.rotate(vole * 9); if (u > 0) lunette(c, 0, look); c.restore(); }   // il lit les effets ; un contre-pied les fait sauter
    if (k.pen && !(v.face && fini)) {          // sa longue-vue montre le côté qu'il guette ; trompé, il la lâche
      const u = g.phase === 'vise' ? rebond(clamp((g.t - 0.1) / 0.35, 0, 1)) : 1, jet = fini && g.why === 'but' ? v.ouf : 0, or = '#d99a2b'; c.save(); c.scale(k.pen, 1); c.translate(0, yb);
      if (!noeud) { ov(c, -13, -11, 13.5, 14, '#ff5d73'); li(c, INK, 4, -20, -10, -13, -7, -6, -10); if (!jet) { c.strokeStyle = dark('#ff5d73', 0.12); c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(26, 22); c.quadraticCurveTo(54, 30, 44, 2); c.stroke(); } }
      c.translate(12 + jet * 90, -11 - jet * 190 + jet * jet * 420); c.rotate(-0.1 + Math.sin(t * 3) * 0.05 + jet * 11); c.scale(u * 1.12, u * 1.12); if (u > 0) { for (const [e, a] of [[4, INK], [0, 0]]) for (const [x, y, w, col] of [[0, 8, 24, light(or, 0.3)], [20, 11, 24, or], [40, 15, 17, '#8f5a2a']]) re(c, x - e, -y - e, w + 2 * e, 2 * (y + e), a || col, 4 + e); ov(c, 57, 0, 5, 13, '#bfe9ff'); ov(c, 57, -5, 2, 4, WH); re(c, 22, -8, 20, 4, light(or, 0.5), 2); if (!jet) ov(c, 32, 9, 8, 7, '#ff9aa8'); } c.restore();
    }
    if (v.face && fini) { for (const q of [-13, 13]) { ov(c, q, -9 + yb, 11.5, 11.5, WH); li(c, INK, 3.4, q - 5, -14 + yb, q + 5, -4 + yb); li(c, INK, 3.4, q + 5, -14 + yb, q - 5, -4 + yb); } }
    if (g.fini && g.buts >= 12 && g.vt > 0.4) { const w = Math.sin(t * 9) * 0.35; c.save(); c.translate(44, 12); c.rotate(0.25 + w); li(c, '#8f5a2a', 5, 0, 10, 0, -74); c.fillStyle = WH; c.beginPath(); c.moveTo(1, -74); c.quadraticCurveTo(24, -86 + w * 12, 48, -72); c.lineTo(48, -42); c.quadraticCurveTo(24, -54 + w * 12, 1, -42); c.fill(); ov(c, 0, 8, 7, 7, '#ff9aa8'); c.restore(); }   // drapeau blanc
    c.restore();
    if (k.dort && !fini) for (let i = 0; i < 3; i++) { const u = (t * 0.4 + i / 3) % 1; c.globalAlpha = Math.min(1, 3 * u, 3 - 3 * u); label(c, 'z', X + 34 + u * 34 + Math.sin(u * 9) * 5, Y - 34 - u * 62, 12 + u * 13); c.globalAlpha = 1; }
    for (const p of P) { const e = p[2], u = clamp((e.t - 0.25) / 0.4, 0, 1), pris1 = fini && g.garde && e.t === 9; c.globalAlpha = !pris1 && (Math.hypot(p[0] - X, p[1] - Y + 10) < 46 || k.pen && g.phase === 'vise' && Math.hypot(p[0] - X - k.pen * 50, p[1] - Y + 8) < 42) ? 0.4 : 1; if (u > 0) gant(c, p[0], p[1], P_GANT * rebond(u) * (pris1 ? 1.18 : 1), clamp(e.x / 300, -0.5, 0.5) + (e.y < 50 ? Math.PI * 0.5 * Math.sign(e.x || 1) : 0) + Math.sin(t * 3 + e.x) * 0.06, '#2f7df6', pris1); } c.globalAlpha = 1;   // un gant ne cache jamais ses yeux, ses lunettes ni sa longue-vue
  }
  const P_GANT = 1.12, ICO = (() => { const f = (1 + Math.sqrt(5)) / 2, n = Math.hypot(1, f), L = []; for (const a of [-1, 1]) for (const b of [-f, f]) L.push([0, a / n, b / n], [a / n, b / n, 0], [b / n, 0, a / n]); return L; })();
  function ballon(c, x, y, q, or) {
    const col = or ? '#ffd84a' : WH, enc = or ? '#b3530a' : INK; ov(c, x, y, q, q, or ? '#c98a00' : '#a9b6cc'); c.save(); c.beginPath(); c.arc(x, y, q, 0, TAU); c.clip(); ov(c, x - q * 0.13, y - q * 0.15, q * 0.97, q * 0.97, col);
    const m = v.rot; for (const p of ICO) { const X = m[0] * p[0] + m[1] * p[1] + m[2] * p[2], Y = m[3] * p[0] + m[4] * p[1] + m[5] * p[2], Z = m[6] * p[0] + m[7] * p[1] + m[8] * p[2]; if (Z > 0.02) { c.save(); c.translate(x + X * q, y + Y * q); c.rotate(Math.atan2(Y, X)); c.scale(Math.max(0.12, Z), 1); c.fillStyle = enc; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(Math.cos(i * TAU / 5) * q * 0.36, Math.sin(i * TAU / 5) * q * 0.36); c.fill(); c.restore(); } }
    c.restore(); ov(c, x - q * 0.42, y - q * 0.5, q * 0.2, q * 0.13, WH, -0.6);
  }
  function balle(c, t) {
    if (!v.on) return; const s = sc(v.z), x = ex(v.x, v.z), y = ey(v.y + BR, v.z), q = BR * s, h = clamp(1 - v.y / 260, 0.35, 1), tard = g.phase === 'fin' && !g.b;
    if (v.z < 1.3) ov(c, ex(v.x, v.z) + q * 0.3, ey(0, v.z) + 1, q * 1.1 * h, q * 0.36 * h, 'rgba(20,10,46,.28)');
    if (g.phase === 'vol' && g.file?.length > 2) { const f = g.file, n = f.length; for (let i = 1; i < n; i++) { const [a, b, z] = f[i], [a0, b0, z0] = f[i - 1], u = i / n; c.globalAlpha = u * 0.75; c.strokeStyle = droit(g.b.B, g.b.lun) ? WH : pal.accent; c.lineCap = 'butt'; c.lineWidth = q * 1.7 * u * sc(z) / s; c.beginPath(); c.moveTo(ex(a0, z0), ey(b0 + BR, z0)); c.lineTo(ex(a, z), ey(b + BR, z)); c.stroke(); } c.globalAlpha = 1; }
    if (tard) for (const k of [-1, 1]) { const w = Math.sin(t * 16) * k * 7; li(c, '#ff7a1a', 5, x + k * 8, y + q - 6, x + k * 8 + w, y + q + 9); ov(c, x + k * 8 + w + 3, y + q + 11, 7, 4, INK); }
    const e = v.face && g.phase === 'fin' ? 1.25 : 1; c.save(); c.translate(x, y); if (e > 1) c.scale(e, 0.86); ballon(c, 0, 0, q, g.o.double); c.restore();
  }
  function mur(c, t) {
    const o = g.o; if (!o.mur) return; const [mx, n] = o.mur, s = sc(ZM), vit = g.phase === 'vol' ? g.b.t : g.phase === 'fin' && g.b ? 0.65 + g.vt : 0, j = g.phase === 'vise' ? 0 : saut(o, vit), arr = g.phase === 'vise' ? rebond(clamp(g.t / 0.35, 0, 1)) : 1;
    for (let i = 0; i < n; i++) {
      const w = mx + (i - (n - 1) / 2) * 26, X = ex(w, ZM), ko = v.ko?.i === i && g.phase === 'fin' ? v.ko.t : 0, pl = g.phase === 'vise' ? Math.abs(Math.sin(t * 5 + i * 0.4)) * 2 : 0; ov(c, X + 5, ey(0, ZM) + 2, 21 * (1 - j / 90), 6 * (1 - j / 90), 'rgba(20,10,46,.24)');
      c.save(); c.translate(X + ko * (i - 1) * 60, ey(j, ZM) - 34 - pl - (1 - arr) * 300 - ko * 620 + ko * ko * 160); c.rotate(ko * 13); c.scale(1.62, 1.62 * (g.phase === 'vise' ? 1 - pl * 0.015 : 1)); pepin(c, { t: t + i, suit: i % 2 ? '#8450e6' : '#6a3bd1', mood: ko ? 'ko' : g.phase === 'vol' ? 'peur' : g.phase === 'fin' && g.why === 'but' ? 'peur' : 'ok', flap: ko ? 1 : g.phase === 'vol' ? 0.15 : 0 }); c.restore();
    }
    if (o.mur[2]) { const l = ex(mx - n * 13 - 5, ZM), w = (n * 26 + 10) * s, y = ey(0, ZM) - (1 - arr) * 300, B = '#d9883f'; for (const q of [0.12, 0.88]) re(c, l + w * q - 5, y - 36, 10, 38, dark(B, 0.42), 3); for (const q of [0, 1]) { re(c, l, y - 32 + q * 16, w, 15, dark(B, 0.34), 4); re(c, l, y - 32 + q * 16, w, 11, q ? B : light(B, 0.14), 4); for (const k of [0.12, 0.88]) ov(c, l + w * k, y - 26 + q * 16, 2.2, 2.2, dark(B, 0.6)); } }   // la planche : rien ne passe dessous
  }
  function planete(c, t) {
    const o = g.o; if (!o.planete) return; const [px, py, k] = o.planete, s = sc(ZP), X = ex(px, ZP), a = rebond(clamp(g.t / 0.4, 0, 1)), Y = ey(py, ZP) + Math.sin(t * 1.8) * 2, q = RP * s * (g.phase === 'vise' ? a : g.phase === 'fin' && g.b && g.why !== 'planete' ? clamp(1 - g.vt * 6, 0, 1) : 1), passe = g.phase === 'vol' && v.z > ZP, col = ['#ff8a3c', '#8f7bff', '#ff6fa5'][k], e = v.plane * Math.sin(v.plane * 22) * 0.18;
    if (q < 0.5) return; let voile = 1; c.save(); if (passe || g.phase === 'fin' && q < RP * s) c.globalAlpha = 0.4;   // une fois doublée, elle s'efface : on voit le ballon arriver
    if (g.phase === 'vise' && [[g.k.x, g.k.y + 8, 62], [g.k.x + (g.k.pen || 0) * 50, g.k.y + 8, 40], ...g.gants.map(e => [v.gx + e.x, e.y, 34])].some(e => Math.hypot(ex(e[0], 1) - X, ey(e[1], 1) - Y) < e[2] + q)) voile = 0.4;   // elle cache Octave, sa longue-vue ou un gant : on voit à travers, seul son contour reste plein
    c.globalAlpha *= voile; ov(c, X, ey(0, ZP), q * 0.9, q * 0.24, 'rgba(20,10,46,.2)'); if (!passe && g.phase !== 'fin') for (let i = 0; i < 3; i++) { const u = 1 - (t * 0.55 + i / 3) % 1; c.globalAlpha = (1 - u) * 0.75; c.strokeStyle = WH; c.lineWidth = 3; c.setLineDash([7, 9]); c.beginPath(); c.arc(X, Y, q + 6 + u * 46, 0, TAU); c.stroke(); } c.setLineDash([]); if (!passe && g.phase !== 'fin') c.globalAlpha = voile;   // les anneaux rentrent : ça attire
    c.save(); c.translate(X, Y); c.scale(1 + e, 1 - e); ov(c, 0, 0, q, q, dark(col, 0.3)); c.beginPath(); c.arc(0, 0, q, 0, TAU); c.save(); c.clip(); ov(c, -q * 0.16, -q * 0.17, q * 0.96, q * 0.96, col); for (const [x, y, w, h] of [[-0.5, -0.3, 0.5, 0.1], [0.2, 0.05, 0.6, 0.12], [-0.3, 0.42, 0.55, 0.1]]) ov(c, x * q, y * q, w * q, h * q, light(col, 0.32)); c.restore(); if (voile < 1) { c.globalAlpha = 0.95; c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, q - 2, 0, TAU); c.stroke(); c.globalAlpha = voile; }
    c.strokeStyle = light(col, 0.6); c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, q * 1.5, q * 0.34, -0.25, -0.35, Math.PI + 0.35); c.stroke(); c.restore(); c.restore();
  }
  const lunette = (c, y, q) => { for (const x of [-15, 15]) { ov(c, x, y, 15.5, 15.5, 'rgba(191,233,255,.55)'); ov(c, x, y + 1, 9, 9, WH); ov(c, x + q * 3, y + 1, 5.4, 5.4, INK); ov(c, x + q * 3 - 2, y - 1, 1.9, 1.9, WH); for (const [k, w] of [[INK, 8], [pal.accent, 4.4]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.arc(x, y, 14.5, 0, TAU); c.stroke(); } } li(c, INK, 7, -3, y - 3, 3, y - 3); li(c, pal.accent, 4, -3, y - 3, 3, y - 3); };   // gros yeux derrière de gros verres
  const E = { x: 0, y: 0 };
  function cible(c, t) {
    const e = etoile(g.o, g.t + (g.phase === 'vol' ? g.b.t : 0), E); if (!e || g.phase === 'fin') return; const X = ex(v.gx + e.x, 1), Y = ey(e.y, 1); c.globalAlpha = Math.hypot(X - ex(g.k.x, 1), Y - GY + g.k.y + 6) < 44 ? 0.5 : 1; const a = rebond(clamp(g.t / 0.35, 0, 1)), p = 1 + Math.sin(t * 6) * 0.07; ov(c, X, Y, 24 * a, 24 * a, 'rgba(27,16,53,.4)'); astre(c, X + 1.5, Y + 2.5, 15 * a * p, '#c47a00', Math.sin(t * 2) * 0.2); astre(c, X, Y, 14.5 * a * p, pal.accent, Math.sin(t * 2) * 0.2); ov(c, X - 4, Y - 4, 3 * a, 2.2 * a, '#fff6cf', -0.6);
    if (g.o.etoile[2]) for (const q of [-1, 1]) { const f = Math.sin(t * 18) * 0.5; ov(c, X + q * 23, Y - 3, 12, 6, WH, q * (-0.4 + f)); } c.globalAlpha = 1;   // l'étoile ne cache jamais ses yeux
  }
  function tireur(c, t) {                    // Pépin de dos
    const K = g.phase === 'fin' && (g.why === 'but' || g.fini && g.buts >= 8), D = g.phase === 'fin' && !K, L = v.elan, F = v.coup, x = lerp(96 - L * 14, 150, F * (g.phase === 'vol' ? 1 : 0.4)), saute = K ? Math.abs(Math.sin(t * 9)) * 24 : 0, y = 640 + L * 5 - saute, O = '#ff7a1a', o2 = dark(O, 0.26);
    ov(c, x + 8, 672, 34 - saute * 0.4, 9 - saute * 0.1, 'rgba(20,10,46,.24)'); c.save(); c.translate(x, y); c.scale(1.12, 1.12); c.rotate((g.phase === 'vol' ? 0.14 * F : -0.12 * L) + (K ? Math.sin(t * 9) * 0.06 : 0));
    const j = g.phase === 'vol' ? Math.sin(Math.min(1, F) * Math.PI * 0.9) : -L * 0.7, pas = Math.sin(t * 2.6) * 1.2; li(c, o2, 13, -9, 6, -11, 26); ov(c, -12, 30, 11, 7, WH); li(c, o2, 13, 9, 6, 11 + j * 18, 26 - Math.max(0, j) * 16); ov(c, 12 + j * 24, 29 - Math.max(0, j) * 20, 11, 7, WH, -Math.max(0, j) * 0.5);
    const br = K ? -46 : D ? 14 : 4 - L * 10, bw = K ? Math.sin(t * 16) * 5 : 0; for (const q of [-1, 1]) { li(c, O, 12, q * 17, -16, q * 29, (br - 12) / 2, q * (K ? 30 : 31) + bw, br); ov(c, q * (K ? 30 : 31) + bw, br, 7, 7, WH); }
    re(c, -20, -27, 40, 40, O, 15); re(c, -20, -27, 16, 38, light(O, 0.16), 12); re(c, -13, -25, 26, 29, '#5d6b8a', 8); re(c, -13, -25, 11, 27, '#8291b0', 7); label(c, '10', 0, -10, 13, WH, null);
    const ty = -48 + pas * 0.5 + (D ? 5 : 0); c.save(); c.translate(0, ty); c.rotate(D ? 0.16 * Math.sin(t * 5) : 0.1 * Math.sin(t * 0.8)); ov(c, 0, 0, 25, 24, '#b9c4dd'); ov(c, -3, -3, 22.5, 21.5, WH); re(c, -4, -24, 8, 40, O, 4); ov(c, -11, -11, 5, 3.4, '#ffffff', -0.6); li(c, '#b9c4dd', 3, 14, -19, 18, -31); ov(c, 18, -33, 4, 4, '#ff4d5f'); c.restore(); c.restore();
  }
  function geste(c, t) {
    const p = g.trait; if (g.phase !== 'vise' && (g.phase !== 'fin' || !p)) return;
    if (!g.time) for (let i = 1; i < 13; i++) { const u = i / 13, w = clamp(1.6 - Math.abs((t * 0.75 % 1.35) - u) * 5, 0.75, 1.5), z = u; c.globalAlpha = 0.95; ov(c, ex(104 * u + 190 * u * (1 - u), z), ey(BR + 118 * u + 40 * u * (1 - u), z), 5.4 * w * sc(z) / 1.5, 5.4 * w * sc(z) / 1.5, WH); c.globalAlpha = 1; }
    if (!g.time) { const u = t * 0.62 % 1.25, w = ease(clamp(u, 0, 1)), X = ex(104 * w + 190 * w * (1 - w), w), Y = ey(BR + 118 * w + 40 * w * (1 - w), w), q = 1 - 0.18 * clamp(u * 8, 0, 1); c.globalAlpha = clamp((1.25 - u) * 6, 0, 1); ov(c, X, Y, 26 * q, 26 * q, INK); ov(c, X, Y, 19 * q, 19 * q, WH); c.globalAlpha = 1; }   // la main suit la courbe (celle du socle ne sait glisser qu'à l'horizontale)   // avant le premier toucher : la courbe à dessiner
    const u = g.reste; if (u < 1.8 && g.phase === 'vise') { c.strokeStyle = 'rgba(27,16,53,.35)'; c.lineWidth = 9; c.beginPath(); c.arc(200, BY - 24, 41, 0, TAU); c.stroke(); c.strokeStyle = u < 0.9 ? '#ff3b4e' : WH; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(200, BY - 24, 41, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(u / 1.8, 0, 1)); c.stroke(); }
    if (!p || p.length < 2) return; const tir = lire(p), plie = !!tir && !droit(tir.B, g.k.lun), encre = plie ? pal.accent : WH;   // blanc et fin : tir droit ; jaune et large : effet
    for (const [col, w] of plie ? [[INK, 18], [encre, 12]] : [[INK, 13], [encre, 7]]) { c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; for (let i = 1; i < p.length; i++) { c.lineWidth = w * (0.35 + 0.65 * i / p.length); c.beginPath(); c.moveTo(p[i - 1][0], p[i - 1][1]); c.lineTo(p[i][0], p[i][1]); c.stroke(); } }
    if (!tir || g.phase !== 'vise') return; const b = lance(g.o, tir, 0); c.fillStyle = encre; for (let i = 0; b.z < 0.97; i++) { const dt = 1 / 60; if (g.o.planete) { const dx = g.o.planete[0] - b.x, dy = g.o.planete[1] - b.y, d = Math.hypot(dx, dy, (ZP - b.z) * 240), a = P.grav / (d * d + 2600) * (d < 170 ? 1 : 0); b.vx += dx / d * a * dt; b.vy += dy / d * a * dt; } b.vx += b.ax * dt; b.vy += b.ay * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += dt / b.T; if (i % 3 === 2 && b.z < 0.62) { c.globalAlpha = 1 - b.z * 1.3; c.beginPath(); c.arc(ex(b.x, b.z), ey(b.y + BR, b.z), 4.4 * sc(b.z) / 1.6, 0, TAU); c.fill(); } } c.globalAlpha = 1;   // les premiers mètres seulement, planète comprise
  }
  function tableau(c, t) {                   // la feuille de match, en bas : étoile, but, raté
    const n = TIRS, y = Math.min(view.y1 - 24, 742), w = 23; re(c, 200 - n * w / 2 - 9, y - 15, n * w + 18, 30, 'rgba(27,16,53,.82)', 15);
    for (let i = 0; i < n; i++) { const x = 200 + (i - (n - 1) / 2) * w, r = g.bilan[i]; if (r === undefined) { const now = i === g.i && !g.fini; ov(c, x, y, now ? 6.5 + Math.sin(t * 6) : 4, now ? 6.5 + Math.sin(t * 6) : 4, now ? WH : '#6d6190'); } else if (r === 2) astre(c, x, y, 7.5, pal.accent); else if (r) { ov(c, x, y, 8, 8, '#5ee08a'); li(c, INK, 2.6, x - 3.4, y + 0.4, x - 0.8, y + 3, x + 3.8, y - 2.8); } else li(c, '#ff7d8c', 3.4, x - 4, y - 4, x, y, x + 4, y - 4, x, y, x + 4, y + 4, x, y, x - 4, y + 4); }
    if (g.serie > 0 && !g.fini) { const p = g.phase === 'fin' ? 1 + 0.35 * Math.max(0, 1 - g.vt * 4) : 1; label(c, '×' + fois(g.serie).toLocaleString('fr-CA', { maximumFractionDigits: 1 }), 330, 640, 31 * p, pal.accent); label(c, 'Série', 330, 668, 13, WH); }
  }
  function draw(c, t) {
    ciel(c, t); c.save(); c.translate(W / 2, 330); c.scale(v.zoom, v.zoom); c.translate(-W / 2, -330); tribune(c, t); pelouse(c); if (g.phase === 'fin' && v.z >= 1.2) balle(c, t); cage(c, t);
    const dedans = g.phase === 'fin' && g.why === 'but', devant = v.z < 1.2 && !dedans; if (dedans) balle(c, t); gardien(c, t); cible(c, t); poteaux(c, t);
    const z = v.z; if (devant && z > ZP) balle(c, t); planete(c, t); if (devant && z <= ZP && z > ZM) balle(c, t); mur(c, t);
    if (devant && z >= 0.1 && z <= ZM) balle(c, t); c.restore(); tireur(c, t); if (devant && z < 0.1) balle(c, t); geste(c, t);   // le premier plan ne zoome pas : Pépin reste au-dessus de la feuille de match
    tableau(c, t); if (g.fini && g.vt > 0.5) { label(c, `${g.buts} but${g.buts > 1 ? 's' : ''} sur ${TIRS}`, 200, 118, 27, pal.accent); label(c, g.verdict, 200, 152, 17); }
    else if (g.msg) { const m = g.msg, u = m.t < 0.18 ? Math.max(0.8, rebond(m.t / 0.18)) : 1; c.globalAlpha = clamp((m.d - m.t) / 0.2, 0, 1); label(c, m.s, 200, 138, Math.min(m.size, 640 / m.s.length) * u, m.col); c.globalAlpha = 1; }
  }

  env.side(`1/${TIRS}`);
  return {
    g, update, hint: [W / 2, -400],          // la main du socle reste hors de l'écran : le jeu dessine la sienne sur la courbe
    draw,
    down(x, y) { if (g.fini) return; doigt = [x, y]; g.leve = false; debut(x, y); },
    move(x, y) { doigt = [x, y]; const p = g.trait; if (!p) return; const l = p[p.length - 1]; if (p.length === 1 && Math.hypot(x - l[0], y - l[1]) < 5) { l[2] = g.time; return; } p.push([x, y, g.time]);
      if (g.phase === 'vise') { const tir = lire(p), c = !!tir && !droit(tir.B, g.k.lun); if (c && !g.courbe) snd.tone(660, 0.07, { type: 'triangle', v: 0.05, to: 990 }); g.courbe = c; } },
    up(x, y) {
      doigt = null; if (!g.trait) return; if (x !== undefined) g.trait.push([x, y, g.time]);
      if (g.phase === 'vise') tire(); if (g.phase === 'fin' && !g.fini && g.vt > 0.15 && lire(g.trait)) g.leve = true; else g.trait = null;   // lâché pendant la fête : le tir part dès que le suivant est en place
    },
    cancel() { doigt = null; g.trait = null; g.leve = false; },
  };
}
