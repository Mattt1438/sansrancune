// Curling lunaire : six pierres, six questions. On lance d'un trait, puis on frotte la glace devant la pierre.
// Le trait donne la direction, l'effet et la force : plus il est long, moins il reste à frotter ; passé la ligne rouge, c'est la frappe.
// Frotter allonge la course et redresse la courbe ; frotter à côté la fait tourner et repose un balayeur sur deux. Le souffle part avec le carré de l'effort et la vitesse de la pierre : frotter doucement mène deux fois plus loin, et le souffle sert à toutes les pierres.
// L'anneau annonce l'arrêt jusqu'aux deux tiers de la piste, puis s'efface : la fin se joue à l'œil, là où un coup de balai compte le plus.
// Monde : x latéral, z le long de la piste (0 au départ, LZ au centre de la maison). Une unité = un pixel à l'échelle 1.
import { TAU, clamp, lerp, ease, back, light, dark, mix, label, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

export const LZ = 800, R = 100, SR = 17, HW = 135, N = 6;       // centre et rayon de la maison, rayon d'une pierre, demi-largeur de la piste
const INK = '#1b1035', MOI = '#ffc21f', LUI = '#8a4bef', Y0 = 535;
// Réglages mesurés au robot (test/bots/curling-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { a: 75, fro: 0.36, fin: 0.9, courbe: 0.3, droit: 0.6, tour: 0.4, seul: 0.6, sat: 1000, cout: 1.05, repos: 0.05, gain: 0.6, reste: 0.1, ko: 2.6, sucre: 0.95, bosse: 85, fissure: 0.27, rest: 0.92, expo: 1.8, sortie: 100, garde: 25, bouton: 150, oeuf: 110, un: 0.86, mou: 0.76, pose: 0.92, frappe: 1.25, net: 285, long: 330, voile: 620 };
const vers = (d, a = P.a) => Math.sqrt(2 * a * Math.max(0, d));  // vitesse de départ pour mourir à la distance d

/* ---------- Le monde : pur, partagé par le jeu, l'anneau de prévision et les robots ---------- */
export const surObs = (o, x, z, av = 0) => o.k === 'sucre' ? Math.abs(x - o.x) < o.rx + 8 && z > o.z - o.rz - av && z < o.z + o.rz : o.k === 'fissure' && Math.abs(x - o.x) < o.r && z > o.z + (x - o.x) * o.m - 38 - av && z < o.z + (x - o.x) * o.m + 4;   // là où il faut frotter
export const maisonX = w => w.mob ? w.mob[0] * Math.sin(w.t * w.mob[1] + w.mob[2]) : 0;
export const dist = (w, s) => Math.hypot(s.x - w.hx, s.z - LZ);
export const clone = w => ({ ...w, sts: w.sts.map(s => ({ ...s })), ev: null });
const vit = s => Math.sqrt(s.vx * s.vx + s.vz * s.vz);
// Fait avancer toutes les pierres. w.me : la pierre qui vient de partir ; w.hL, w.hR : chaleur de la glace à gauche et à droite.
export function pas(w, dt) {
  w.t += dt; const hx = maisonX(w), dh = hx - w.hx; w.hx = hx; let bouge = false;
  for (const s of w.sts) {
    if (s.out) continue; let v = s.vx || s.vz ? vit(s) : 0; s.va = v >= 0.5;
    if (!s.va) { s.vx = s.vz = 0; if (dh && Math.hypot(s.x - hx, s.z - LZ) < R + SR) s.x += dh; continue; }   // au repos sur la maison, elle voyage avec
    bouge = true; let a = P.a, tour = 0;
    if (s === w.me) {
      const h = w.hL + w.hR; a *= 1 - P.fro * (1 + P.fin * clamp((130 - v) / 90, 0, 1)) * h; tour = w.spin * P.courbe * (1 - P.droit * h) + (w.hR - w.hL) * P.tour;
      for (const o of w.obs) {
        const dx = s.x - o.x, dz = s.z - o.z;
        if (o.k === 'sucre') { if ((dx / o.rx) ** 2 + (dz / o.rz) ** 2 < 1) { const c = Math.max(0, 1 - 1.7 * h); a += P.a * P.sucre * c; w.ev?.('sucre', c); } }
        else if (o.k === 'bosse') { const r = Math.hypot(dx, dz); if (r < o.r && r > 0.1) { const f = P.bosse * Math.sin(Math.PI * r / o.r) / r * dt; s.vx += dx * f; s.vz += dz * f * 0.4; w.ev?.('bosse', 1 - r / o.r); } }
        else if (!w.fendu && Math.abs(dx) < o.r) { const zc = o.z + dx * o.m; if (s.z >= zc) { w.fendu = 1; const c = Math.max(0, 1 - 1.7 * h); if (s.z - zc < 20) { tourne(s, o.s * P.fissure * c); w.ev?.('fissure', c); } } }
      }
      if (tour) tourne(s, tour * dt);
      v = vit(s);
    }
    const n = Math.max(0, v - a * dt) / v; s.vx *= n; s.vz *= n; s.x += s.vx * dt; s.z += s.vz * dt; s.rot += (s === w.me ? w.spin * 1.6 : s.rs || 0) * dt;
    if (!s.me && !s.mort && dist(w, s) < R) s.dedans = true;
    if (Math.abs(s.x) > HW + 4 || s.z > LZ + R + 48) { s.out = true; w.ev?.('dehors', s); }
    else if (!s.me && s.dedans && dist(w, s) > R + SR * 0.7) { s.dedans = false; s.mort = true; w.ev?.('sortie', s); }
  }
  for (let i = 0; i < w.sts.length; i++) for (let j = i + 1; j < w.sts.length; j++) {
    const p = w.sts[i], q = w.sts[j]; if (p.out || q.out || p.mort || q.mort || !p.va && !q.va) continue;
    const dx = q.x - p.x, dz = q.z - p.z; if (Math.abs(dz) >= SR * 2 || Math.abs(dx) >= SR * 2) continue; const d = Math.sqrt(dx * dx + dz * dz); if (d >= SR * 2 || d < 0.01) continue;
    const nx = dx / d, nz = dz / d, rel = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz, c = (SR * 2 - d) / 2;
    p.x -= nx * c; p.z -= nz * c; q.x += nx * c; q.z += nz * c; if (rel <= 0) continue;
    if (p.oeuf || q.oeuf) { const e = p.oeuf ? p : q; if (rel > P.oeuf) { e.out = e.casse = true; if (e === w.me) w.choc = true; w.ev?.('casse', e); continue; } }
    const k = rel * (1 + P.rest) / 2; p.vx -= k * nx; p.vz -= k * nz; q.vx += k * nx; q.vz += k * nz; p.rs = -1; q.rs = 2; if (p === w.me || q === w.me) { w.spin *= 0.3; w.choc = true; }
    w.ev?.('choc', p, q, rel);
  }
  return bouge;
}
const tourne = (s, a) => { const c = Math.cos(a), n = Math.sin(a), x = s.vx; s.vx = x * c + s.vz * n; s.vz = s.vz * c - x * n; };   // a > 0 : vers la droite
export function refroidit(w, e, cote, dt) { for (const [k, b] of [['hL', e * (1 - cote)], ['hR', e * cote]]) w[k] += (b - w[k]) * Math.min(1, dt * (b > w[k] ? 9 : 4.5)); }
// tir : { x: point visé à hauteur de la maison, d: portée en fraction de la piste, spin: -1 à 1 }. La pierre part de biais pour revenir au point visé.
export function lance(w, tir, oeuf = false) {
  const v = vers(tir.d * LZ), T = v / P.a, t = tir.d <= 1 ? T : (v - Math.sqrt(v * v - 2 * P.a * LZ)) / P.a, z = Math.min(LZ, tir.d * LZ), k = tir.spin * P.courbe;
  const th = Math.atan2(tir.x * z / LZ, z) - k * (v * t * t / 2 - P.a * t ** 3 / 3) / z;
  w.spin = tir.spin; w.hL = w.hR = 0; w.fendu = 0; w.choc = false; w.me = { x: 0, z: 0, vx: Math.sin(th) * v, vz: Math.cos(th) * v, rot: 0, me: true, oeuf, h: 0 }; w.sts.push(w.me); return w.me;
}
// Où la pierre mourra si on ne frotte plus que sur le sucre et la fissure : une fois au centre, l'anneau y reste si on obéit à « Frotte ! ». L'écart de la maison entre maintenant et l'arrêt est compensé : l'anneau se lit sur la maison qu'on voit.
export function prevoit(w0) {
  const w = clone(w0), i = w0.sts.indexOf(w0.me), pts = []; w.me = w.sts[i]; let n = 0, last = -99;
  while (n++ < 700 && !w.me.out && vit(w.me) > 0.5 && !w.choc) { refroidit(w, w.obs.some(o => surObs(o, w.me.x, w.me.z)) ? 1 : 0, 0.5, 1 / 60); pas(w, 1 / 60); if (w.me.z - last > 34) { last = w.me.z; pts.push(w.me.x, w.me.z); } }
  return { x: w.me.x + (w0.hx - w.hx) * clamp((w.me.z - 300) / 300, 0, 1), z: w.me.z, choc: w.choc, out: w.me.out, pts, t: n / 60 };
}
export const force = L => L > P.long ? P.frappe : L < 120 ? lerp(0.55, P.mou, (L - 55) / 65) : lerp(P.mou, P.pose, clamp((L - 120) / (P.net - 120), 0, 1));   // hauteur du trait, jamais sa vitesse : un geste vif et un geste posé font le même lancer
const VD = 560, VH = 100, VS = 1.35;                              // caméra de visée : recul, horizon, échelle de la pierre
export const VX = (Y0 - VH) * LZ / (VS * VD);                      // pente du trait -> point visé dans la maison (vue de départ)
export function lire(p, un = false) {                            // trait du doigt [x, y] -> tir, ou null si ce n'est pas un lancer. un : première pierre, celle qu'on ne peut pas rater
  const a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dy = a[1] - b[1], L = Math.hypot(dx, dy); if (dy < 55 || Math.abs(dx) > dy) return null;
  let q = 0; for (const m of p) { const u = ((m[0] - a[0]) * dy + (m[1] - a[1]) * dx) / L; if (Math.abs(u) > Math.abs(q)) q = u; }
  let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (l > L * 1.7) return null;   // un gribouillis n'est pas un lancer
  const f = Math.abs(q / L), m = un ? 45 : 150; return { x: clamp(dx / dy * VX * (un ? 0.5 : 1), -m, m), d: un ? P.un : force(dy), spin: -Math.sign(q) * clamp((f - 0.035) / 0.15, 0, 1) };
}
export const vaut = (w, s) => { const d = dist(w, s); return d > R + 8 ? 0 : 25 + 75 * (1 - d / (R + 8)) ** P.expo + P.bouton * clamp((40 - d) / 36, 0, 1); };
export function compte(w) {                                      // ce que rapporte la pierre du joueur, là où elle est
  const s = w.me, d = s.out ? 999 : dist(w, s); if (d > R + 8) return { d, pts: 0, x2: 1 };
  return { d, pts: Math.round(vaut(w, s)) + (s.oeuf ? 100 : 0), x2: w.sts.some(o => !o.me && !o.out && !o.mort && dist(w, o) < d) ? 1 : 2 };
}

/* ---------- La journée : six pierres. Une libre, un obstacle, puis un passage, une frappe et une maison mobile tirés parmi huit questions, et l'œuf ---------- */
// Chaque question du milieu a au moins deux bons plans : passage étroit ou détour qui coûte du souffle, poser à ×2 ou frapper. voie : l'effet qui marche à coup sûr, montré après un échec (0 : la frappe).
export function questions(r) {
  const G = (x, z) => ({ x, z }), pose = (d, a) => G(Math.sin(a) * d, LZ + Math.cos(a) * d), j = v => r.range(-v, v);   // angle 0 : derrière le centre
  const ob = (k, x, z) => k === 'bosse' ? { k, x, z, r: 56 } : k === 'sucre' ? { k, x, z, rx: 46, rz: 52 } : { k, x, z, r: 70, s: -Math.sign(x), m: -Math.sign(x) * 0.4 };
  return {
    bosse: c => ({ dit: 'Une bosse !', lui: [pose(48, c + j(0.3))], obs: [ob('bosse', c * r.range(10, 15), r.range(420, 440))] }),
    sucre: c => ({ dit: 'Du sucre, ça freine !', lui: [pose(48, c + j(0.3))], obs: [ob('sucre', c * r.range(4, 10), r.range(420, 440))] }),
    fissure: c => ({ dit: 'Une fissure !', lui: [pose(48, c + j(0.3))], obs: [ob('fissure', c * r.range(5, 11), r.range(420, 440))] }),
    fourche: c => ({ dit: 'Deux routes !', voie: -c * 0.6, lui: [pose(44, c + j(0.2)), pose(60, -c * 1.2)], mur: [G(c * 2, 400 + j(6)), G(c * 100, 335 + j(5))], obs: [ob('sucre', -c * 62, 430 + j(6))] }),
    porte: c => ({ dit: 'Une porte !', voie: c, lui: [pose(40, -c * 1.2 + j(0.2)), pose(56, c * 0.8 + j(0.2))], mur: [G(-42, 400 + j(5)), G(42, 400 + j(5))] }),
    rang: c => ({ dit: 'Un mur !', voie: -c * 0.4, lui: [pose(44, c + j(0.2))], mur: [G(0, 340 + j(4)), G(-c * 94, 395 + j(4)), G(c * 98, 395 + j(4))] }),
    bouton: c => ({ dit: 'Octave tient le centre !', voie: 0, lui: [pose(r.range(0, 3), 0), pose(52, c * (1.7 + j(0.15)))] }),
    biais: c => ({ dit: 'Deux d’un coup ?', voie: 0, lui: [G(-c * 24, LZ - 14 + j(1)), G(c * 26, LZ + 16 + j(1))] }),
    serre: c => ({ dit: 'Ils se serrent !', voie: 0, lui: [pose(18, -c * 1.5), pose(20, c * 1.6), pose(60, c * 0.2)] }),
    navette: c => ({ dit: 'La maison bouge !', voie: c, lui: [pose(44, c + j(0.3))], mur: [G(c * 10, 335 + j(5)), G(c * 51, 395 + j(4)), G(c * 104, 410 + j(5))], mob: [c * 30, 0.55] }),
    ronde: c => ({ dit: 'La maison bouge !', voie: 0, lui: [G(-c * 25, LZ - 12 + j(1)), G(c * 27, LZ + 18 + j(1))], mob: [c * 30, 0.55] }),
    oeuf: (c, k) => ({ dit: 'Œuf fragile +100', voie: -c * 0.6, oeuf: true, lui: [pose(46, c + j(0.2))], mur: [G(c * 2, 400 + j(6)), G(c * 100, 335 + j(5))], obs: [ob(k, -c * 60, 430 + j(6))], mob: [c * 24, 0.5] }),
  };
}
function journee(r) {
  const K = questions(r), c = () => r.pick([-1, 1]), [a, b] = r.shuffle(['bosse', 'sucre', 'fissure']), nom = [a, ...r.shuffle([r.pick(['fourche', 'porte', 'rang']), r.pick(['bouton', 'biais', 'serre'])]), r.pick(['navette', 'ronde'])];
  return [{ lui: [{ x: c() * 30, z: LZ + 38 }] }, ...nom.map(k => ({ nom: k, ...K[k](c()) })), { nom: 'oeuf', ...K.oeuf(c(), b) }].map(o => ({ obs: [], mur: [], mob: null, oeuf: false, ...o }));
}

export function create(env) {
  const { snd, fx, view, rng: r, vib } = env, jour = journee(r);
  const w = { t: 0, hx: 0, sts: [], obs: [], me: null, hL: 0, hR: 0, spin: 0, mob: null, fendu: 0, choc: false, ev: null };
  const g = { w, i: 0, o: jour[0], jour, phase: 'vise', t: 0, time: 0, lim: 7, souffle: 1, ko: 0, effort: 0, cote: 0.5, trait: null, vue: null, score: 0, bilan: [], x2: 0, sorties: 0, doubles: 0, coups: [], frotte: 0, fini: false, msg: null, lent: 1, ecran: (x, z) => proj(x, z).X, sim: { LZ, VX, P, clone, lance, pas, compte, force, surObs, prevoit, dist } };
  let px = 200, py = 0, milieu = 200, rub = 0, vf = 0, bal = 0, doigt = false, prevT = 0, serie = 0, bloque = false, sonT = 0, roulT = 0, avance = 0, trace = [], du = null, octM = 'grogne', octT = 0, foule = 0, coeur = 0, oeufX = null, bonk = 0, jambe = 0, sucreT = 0, bosseT = 0, dernier = '';
  const vols = [], q = { X: 0, Y: 0, k: 1 }, cam = { cz: 0, d: 400, sr: 1.35, Yr: Y0, H: 100 };
  const proj = (x, z, y = 0) => { const k = cam.sr * cam.d / Math.max(40, cam.d + z - cam.cz); q.k = k; q.X = 200 + x * k; q.Y = cam.H + (cam.Yr - cam.H) * k / cam.sr - y * k; return q; };
  const say = (s, col = '#ffffff', size = 26) => { g.msg = { s, col, size, t: 0 }; };          // une seule annonce à la fois
  const oct = (m, t = 1.4) => { octM = m; octT = t; };
  const eclat = (x, z, col, n, o) => { proj(x, z, 6); fx.burst(q.X, q.Y, col, n, o); };

  function prepare() {                                             // chaque pierre a sa question : les anciennes s'envolent, les pierres d'Octave tombent du ciel, doucement, on est sur la Lune
    g.o = jour[g.i]; g.phase = 'vise'; g.t = 0; w.me = null; w.obs = g.o.obs; g.souffle = g.i > 1 ? Math.min(1, g.souffle + P.gain) : 1; g.ko = 0; g.trait = null; g.vue = null; trace = []; serie = 0; bloque = false; g.obstacle = false; g.frotteCe = 0; avance = 0; g.lent = 1; oeufX = null; dernier = ''; vu = 0; fx.shift(0, -2000);
    g.lim = clamp(85 - g.time - (N - g.i) * 9.6 - 2.2 * (N - 1 - g.i), 2.2, 7);     // celui qui traîne a moins de temps pour la suite : la partie finit toujours
    for (const s of w.sts) if (!s.me && !s.out && !s.mort) vols.push({ s, h: 0, vh: 210, vx: s.x < 0 ? -260 : 260, vz: 0, t: 2.8 });
    w.hx = 0; w.mob = g.o.mob && [...g.o.mob, -w.t * g.o.mob[1]]; w.sts.length = 0;
    [...g.o.lui, ...g.o.mur].forEach((p, i) => w.sts.push({ x: p.x, z: p.z, vx: 0, vz: 0, rot: i * 2.1, me: false, h: 260 + i * 60, vh: 0, dedans: Math.hypot(p.x, p.z - LZ) < R, id: i, garde: p.z < LZ - 150 }));
    env.side(`${g.i + 1}/${N}`); if (g.i) say(g.o.dit, '#ffffff', 22);
  }
  g.lancer = tir => {
    if (g.phase !== 'vise' || g.fini) return; lance(w, tir, g.o.oeuf); g.phase = 'glisse'; g.t = 0; g.trait = null; g.tir = tir; g.auto = !!tir.auto; g.vue = prevoit(w); g.coups.push(tir); bal = vf = rub = 0; jambe = 1;
    snd.noise(0.5, { v: 0.1, f: 300, to: 900 }); snd.tone(180, 0.35, { v: 0.12, to: 120 + tir.d * 160 }); vib(14); eclat(0, 0, ['#ffffff', '#cfe8ff'], 12, { sp: 190, g: 200 }); oct('grogne', 0);
  };

  w.ev = (k, a, b, c) => {
    if (k === 'choc') {
      if ((a === w.me || b === w.me) && (a.garde || b.garde)) bloque = true;
      const v = clamp(c / 260, 0.08, 1); snd.tone(620 + v * 320, 0.16, { type: 'triangle', v: 0.1 + v * 0.14, to: 330 }); snd.thud(0.1 + v * 0.26); fx.shake(2 + v * 9); if (v > 0.35) fx.freeze(0.05); vib(10 + v * 30);
      eclat((a.x + b.x) / 2, (a.z + b.z) / 2, ['#ffffff', '#ffe14d', '#cfe8ff'], 6 + v * 16 | 0, { sp: 130 + v * 260 }); for (const s of [a, b]) if (!s.me) s.peur = 1.2;
    } else if (k === 'sortie') sortie(a);
    else if (k === 'dehors') { if (!a.me && !a.mort) sortie(a); vols.push({ s: a, h: 0, vh: 150 + r01() * 90, vx: a.vx * 0.55, vz: a.vz * 0.45, t: 0 }); snd.tone(500, 0.5, { v: 0.07, to: 1100 }); if (a === w.me && !serie) { dernier = 'Trop fort'; snd.tone(330, 0.5, { v: 0.1, to: 110 }); oct('content', 2); } }
    else if (k === 'casse') { oeufX = { x: a.x, z: a.z, t: 0 }; dernier = 'Œuf cassé'; snd.noise(0.25, { v: 0.16, f: 2400, to: 600 }); snd.tone(300, 0.4, { v: 0.12, to: 80 }); fx.shake(7); fx.freeze(0.08); eclat(a.x, a.z, ['#ffffff', '#ffd23f', '#fff3c4'], 26, { sp: 260, r: 6 }); oct('effort', 2); vib([30, 40, 30]); }
    else if (k === 'fissure') { if (a > 0.25) { snd.thud(0.3); snd.tone(900, 0.12, { type: 'square', v: 0.05, to: 300 }); fx.shake(6); vib(25); eclat(w.me.x, w.me.z, ['#ffffff', '#9fd0ff'], 14, { sp: 200 }); say('Déviée !'); } else { snd.good(); say('Fissure soudée !', '#ffe14d', 22); eclat(w.me.x, w.me.z, ['#ffe14d', '#ffffff'], 12, { sp: 170 }); } }
    else if (k === 'sucre') { if ((sucreT -= 1 / 120) < 0) { sucreT = 0.05; eclat(w.me.x, w.me.z, a > 0.4 ? ['#ffffff', '#ffc4de'] : ['#cfe8ff'], 3, { sp: 130, r: 4, up: 50 }); if (a > 0.4) snd.noise(0.07, { v: 0.07, f: 2600 }); } }
    else if (k === 'bosse' && w.t - bosseT > 1) { bosseT = w.t; snd.tone(240, 0.3, { v: 0.12, to: 420 }); vib(12); }
  };
  const r01 = Math.random;                                         // décoratif seulement
  function sortie(s) {
    s.mort = true; if (!s.garde) serie++, g.sorties++; if (!s.garde && serie > 1) g.doubles++; const n = s.garde ? P.garde : P.sortie * serie; ajoute(n); proj(s.x, s.z, 30); fx.text(clamp(q.X, 50, 350), Math.max(130, q.Y), '+' + n, '#ffe14d', 20 + serie * 4, 0.8);
    for (let i = 0; i < 2 + serie; i++) snd.note(2 + serie * 2 + i, { at: 0.05 + i * 0.05 }); if (s.garde) return; foule = 1; oct('effort', 1.6); if (serie > 1) say(serie > 2 ? 'Triplé !' : 'Doublé !', '#ffe14d', 34);
  }
  function ajoute(n) { g.score += n; if (!g.fini) env.score(g.score); }

  /* ---------- Fin d'un lancer ---------- */
  function pose() {
    const m = w.me, c = compte(w), d = c.d; g.phase = 'pose'; g.t = 0; g.lent = 1; du = c.pts ? c : null; let mot = '';
    if (d > R + 8 && serie) { if (serie < 2) say('Dégagée !', '#ffe14d', 28); oct('effort', 1.8); }
    else if (d > R + 8) {
      mot = dernier || (m.z < LZ ? 'Trop court' : 'Trop long');
      if (bloque) g.echec = 1; if (g.auto) mot = 'Trop tard !'; else if (bloque && mot !== 'Œuf cassé') mot = 'Bloquée : contourne !'; else if (mot === 'Trop court') mot = Math.abs(m.x - w.hx) > LZ - m.z ? 'À côté !' : g.frotteCe < 0.8 ? 'Trop court : frotte !' : 'Trop court'; else if (mot !== 'Œuf cassé') mot = Math.abs(m.x - w.hx) > HW - 20 && m.z < LZ + R ? 'À côté !' : g.tir.d > 1.2 ? 'Frappe ratée !' : 'Trop frotté !';
      if (!m.out && m.z < LZ) { m.out = true; m.pouf = 1; eclat(m.x, m.z, ['#ffffff', '#cfe8ff'], 16, { sp: 150, r: 7, g: 60 }); snd.tone(300, 0.3, { v: 0.1, to: 120 }); }
      say(mot, '#ffffff', 26); if (!g.auto) oct('content', 1.8);
    } else {
      if (d < 7) env.feat?.();
      const top = d < 12, n = d < 7 ? 8 : top ? 5 : 2; say(d < 7 ? 'En plein centre !' : top ? 'Superbe !' : d < 45 ? 'Pas mal' : d < 72 ? 'Dans la maison' : 'Sur le bord', top ? '#ffe14d' : '#ffffff', d < 7 ? 32 : 26);
      for (let i = 0; i < n; i += 2) snd.note(3 + i, { at: i * 0.05 }); foule = top ? 1 : 0.4; oct(top ? 'effort' : 'grogne', 1.6); vib(top ? 40 : 15); proj(m.x, m.z); fx.ring(q.X, q.Y, top ? '#ffe14d' : '#ffffff', 16, top ? 110 : 60, 0.5, 10); if (d < 7) { fx.shake(5); eclat(m.x, m.z, ['#ffe14d', '#ff5a4d', '#ffffff', '#3ad6a0'], 40, { sp: 340, up: 160, life: 1 }); }
      if (m.oeuf) { oeufX = { x: m.x, z: m.z, t: 0, ne: true }; m.eclos = true; snd.tone(900, 0.12, { v: 0.1, to: 1500, at: 0.3 }); snd.tone(1100, 0.12, { v: 0.1, to: 1700, at: 0.45 }); }
    }
    g.bilan.push(Math.round(d)); g.x2 += du?.x2 === 2;
  }
  function paie() {                                                // les points tombent en deux temps : la distance, puis le double si Octave est derrière
    const m = w.me, deux = du.n; if (g.t < (deux ? 0.5 : 0.15)) return; ajoute(du.pts); proj(m.x, m.z, 34); fx.text(clamp(q.X, 60, 340), q.Y - (deux ? 40 : 0), `+${du.pts}`, deux ? '#ffe14d' : '#ffffff', deux ? 32 : 25, 0.8);
    for (let i = 0; i < 3; i++) snd.note(4 + (deux ? 4 : 0) + i * 2, { at: i * 0.05 }); vib(20);
    if (deux) { say('Devant Octave ×2', '#ffe14d', 24); proj(m.x, m.z); fx.ring(q.X, q.Y, '#ffe14d', 14, 80, 0.5, 8); foule = 1; oct('effort', 1.6); } if (deux || du.x2 < 2) du = null; else du.n = 1;
  }
  function suite() {
    if (++g.i < N) return prepare();
    g.i = N - 1; g.fini = true; g.phase = 'fin'; g.t = 0; env.end(1.4); const bon = g.score > 900; say(bon ? 'Octave boude' : 'Octave jubile', '#ffffff', 28); oct(bon ? 'effort' : 'content', 9); if (bon) { snd.good(); foule = 1; }
  }

  function frotte(dt) {                                            // du doigt à la chaleur de la glace, contre du souffle
    // le côté : rien à moins de 65 px de la pierre, un pouce posé à droite pour mieux voir ne doit pas la dévier ; et seulement à partir de la 3e pierre
    proj(w.me.x, w.me.z); const ec = milieu - q.X; g.cote += ((g.i < 2 ? 0.5 : 0.5 + Math.sign(ec) * clamp((Math.abs(ec) - 65) / 110, 0, 0.5)) - g.cote) * (1 - Math.exp(-dt * 12));
    // première pierre : trop frotter coûte des points, jamais la pierre
    vf += (rub / dt - vf) * Math.min(1, dt / 0.1); rub = 0; g.ko = Math.max(0, g.ko - dt); const u = vf / P.sat, e = g.ko || u < 0.04 ? 0 : Math.min(1, u) ** 0.6; g.effort = e; g.sur = e ? clamp(u - 1, 0, 1) : 0;   // un frottage lent compte déjà ; trop vite, on dérape et on fatigue un peu plus
    if (e > 0.08) { g.souffle -= P.cout * (g.i ? 1 : 0.5) * (1 - P.seul * Math.abs(2 * g.cote - 1)) * e * e * (0.25 + vit(w.me) / 200) * (1 + 0.3 * g.sur) * dt; g.frotte += e * dt; g.frotteCe += e * dt; } else if (!g.ko) g.souffle = Math.min(1, g.souffle + P.repos * dt);
    if (g.souffle <= 0) { g.souffle = P.reste; g.ko = P.ko; g.kos = (g.kos || 0) + 1; say('À bout de souffle !', '#ffffff', 22); snd.tone(420, 0.5, { v: 0.1, to: 130 }); snd.thud(0.2); vib([20, 30, 20]); }
    refroidit(w, !g.i && g.vue?.z > LZ + 48 ? 0 : e, g.cote, dt); bal += (vf > 30 ? clamp((px - q.X) / 50, -1, 1) - bal : 0) * Math.min(1, dt * 30);
    if (e > 0.12 && (sonT -= dt) < 0) { sonT = 0.055; if (g.sur > 0.4) snd.tone(900 + r01() * 500, 0.05, { type: 'square', v: 0.018 }); snd.noise(0.09, { v: 0.03 + e * 0.07, f: 700 + e * 900 + Math.abs(bal) * 700, to: 500 + e * 1500 }); if (r01() < 0.8) { proj(w.me.x + bal * 26, w.me.z + 34); fx.burst(q.X, q.Y, ['#ffffff', '#e4f5ff'], 2, { sp: 70, r: 3 + e * 4, g: -60, life: 0.4 }); } }
  }
  function update(dt) {
    camera(dt); if (!g.fini) g.time += dt; g.t += dt; foule = Math.max(0, foule - dt * 0.8); jambe = Math.max(0, jambe - dt * 1.4); bonk = Math.max(0, bonk - dt); if (octT > 0 && (octT -= dt) <= 0) octM = 'grogne'; if (g.msg && (g.msg.t += dt) > 1.5) g.msg = null; if (oeufX) { oeufX.t += dt; if (w.mob && Math.hypot(oeufX.x - w.hx, oeufX.z - LZ) < R) oeufX.x += w.hx - (oeufX.hx ?? w.hx); oeufX.hx = w.hx; }
    for (const s of w.sts) { s.peur = Math.max(0, (s.peur || 0) - dt); if (s.mort) s.fane = (s.fane || 0) + dt; if (s.h > 0) { s.vh -= 900 * dt; s.h += s.vh * dt; if (s.h <= 0) { if (s.vh < -120) { snd.thud(0.12); s.vh *= -0.32; s.h = 0.1; } else s.h = s.vh = 0; } } }
    for (const v of vols) { v.t += dt; v.vh -= 130 * dt; v.h += v.vh * dt; v.s.x += v.vx * dt; v.s.z += v.vz * dt; v.s.rot += dt * 5; if (!v.bonk && v.s.z > LZ + 150 && Math.abs(v.s.x) < 60 && v.t > 0.2) { v.bonk = true; bonk = 0.7; v.vx = (v.s.x < 0 ? -1 : 1) * 130; v.vz = 30; v.vh = 130; snd.tone(700, 0.2, { v: 0.14, to: 260 }); snd.thud(0.2); fx.shake(6); say('Bonk.', '#ffffff', 30); oct('effort', 1.6); } }
    if (g.phase === 'vise') {
      pas(w, dt); if (g.fini) return; const reste = g.lim - g.t; if (reste < 3 && !g.trait) env.side(`${Math.ceil(Math.max(0, reste))} s`, true); else env.side(`${g.i + 1}/${N}`);
      if (reste <= (g.trait ? -1 : 0)) { const tir = g.trait && lire(g.trait, !g.i); if (tir) return g.lancer(tir); g.lancer({ x: 0, d: 0.36, spin: 0, auto: true }); say('Pépin s’endort…', '#ffffff', 22); }
    } else if (g.phase === 'glisse') {
      const m = w.me, d = dist(w, m), v = vit(m); g.obstacle = !m.out && w.obs.some(o => !(o.k === 'fissure' && w.fendu) && surObs(o, m.x, m.z, v * 0.22));
      g.lent = !m.out && v < 40 && v > 0.5 && d < 60 && !w.choc ? 0.5 : 1; if (g.lent < 1 && (coeur -= dt) < 0) { coeur = 0.36; snd.tone(70, 0.14, { v: 0.2, to: 50 }); }   // la pierre meurt près du centre : tout le monde retient son souffle
      if (m.out) { g.effort = 0; vf = rub = 0; } else frotte(dt);
      const bouge = pas(w, dt * g.lent); avance *= Math.exp(-dt * 2.5);
      if (!m.out) { const t = trace.at(-1); if (!t || m.z - t.z > 9) trace.push({ x: m.x, z: m.z, h: w.hL + w.hR }); if ((roulT -= dt) < 0) { roulT = 0.13; snd.noise(0.2, { v: 0.012 + v * 0.00009, f: 130 + v * 0.7 }); } }
      if ((prevT -= dt) < 0) { prevT = 0.08; g.vue = !m.out && !w.choc && v > 0.5 ? prevoit(w) : null; }
      if (!g.i && !g.lu && m.z > P.voile) { g.lu = 1; say('Finis à l’œil !', '#ffffff', 24); }
      if (!bouge || g.t > 9 || bloque && v < 50 && m.z < LZ - R - 60) pose();   // une pierre bloquée loin de la maison ne fait pas attendre
    } else if (g.phase === 'pose') { pas(w, dt); if (du) paie(); else if (g.t > (w.me.out ? 0.9 : 1.05)) suite(); }
    else pas(w, dt);
  }

  const down = (x, y) => { if (g.fini) return; px = x; py = y; doigt = true; vieux = false; if (g.phase === 'vise') { g.trait = [[x, y]]; snd.tap(); } };
  let vieux = false;                                               // doigt resté posé depuis le frottage : il faut un vrai trait pour lancer
  const jette = () => { const tir = lire(g.trait, !g.i), h = g.trait[0][1] - py; g.trait = null; if (!tir || vieux && h < 150) return; g.lancer(tir); avance = clamp(h * 0.25, 0, 50); };
  function move(x, y) {
    if (!doigt || g.fini) return; const dx = x - px, dy = y - py; px = x; py = y;
    if (g.phase === 'vise') {                                      // un doigt posé trop tôt, ou resté là après le frottage, commence son trait ici ; un élan vers le bas aussi
      if (!g.trait) vieux = true; if (!g.trait || y > g.trait[0][1]) g.trait = [[x, y]]; else { g.trait.push([x, y]); if (g.trait.length > 400) g.trait.splice(1, 1); }
      const f = !!g.i && lire(g.trait)?.d > 1.2; if (f && !g.long) { snd.tone(300, 0.15, { v: 0.1, to: 700 }); vib(12); } g.long = f; return;
    }
    if (g.phase !== 'glisse' || w.me.out) return; rub += Math.min(160, Math.hypot(dx, dy)); milieu = x - dx / 2;
  }
  const up = (x, y) => { if (!doigt) return; if (g.trait) { move(x, y); if (g.trait) jette(); } doigt = false; };
  const cancel = () => { doigt = false; g.trait = null; };
  /* ---------- Caméra : derrière le lanceur, puis au-dessus de la pierre, puis au-dessus de la maison ---------- */
  const VISE = [0, VD, VS, Y0, VH], sm = u => u * u * (3 - 2 * u); let cb = 0, fz = 0, ecart = 0, vu = 1;
  function camera(dt) {
    const m = w.me; cb = clamp(cb + dt * (g.phase === 'vise' ? -2.2 : 1.7), 0, 1);
    if (g.phase === 'glisse' && !m.out) fz = Math.min(m.z, LZ); else if (g.phase !== 'vise') fz += (LZ - fz) * Math.min(1, dt * 4); else if (cb <= 0) fz = 0;
    const u = sm(clamp((fz - 300) / (LZ - 360), 0, 1)), s = [lerp(fz, LZ, u), lerp(500, 900, u), lerp(1.2, 1.15, u), lerp(505, 385, u), lerp(100, -270, u)], b = sm(cb), v = i => lerp(VISE[i], s[i], b);
    cam.cz = v(0); cam.d = v(1); cam.sr = v(2); cam.Yr = v(3); cam.H = v(4);
  }
  const asp = z => clamp((cam.Yr - cam.H) / (cam.sr * Math.max(40, cam.d + z - cam.cz)), 0.2, 0.86);

  /* ---------- Dessin ---------- */
  const COSTUMES = ['#ff5d73', '#3ad6a0', '#ffc21f', '#4f7df0'], deco = Array.from({ length: 44 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * r.range(215, 760), z: -250 + i * 60 + r.range(-20, 20), r: r.range(16, 52), k: r.int(0, 2) })).sort((a, b) => b.z - a.z);
  let fans = null;
  const el = (c, x, y, rx, ry, col, a0 = 0, a1 = TAU) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, a0, a1); c.fill(); };
  const disque = (c, x, z, rad, col, rz = rad) => { proj(x, z + rz); const y1 = q.Y; proj(x, z - rz); const y2 = q.Y; proj(x, z); el(c, q.X, (y1 + y2) / 2, rad * q.k, (y2 - y1) / 2, col); };
  const bande = (c, z1, z2, a, b, col, a2 = a, b2 = b) => { c.fillStyle = col; c.beginPath(); proj(a, z1); c.moveTo(q.X, q.Y); proj(b, z1); c.lineTo(q.X, q.Y); proj(b2, z2); c.lineTo(q.X, q.Y); proj(a2, z2); c.lineTo(q.X, q.Y); c.fill(); };
  const trait = (c, col, l, ...p) => { c.strokeStyle = col; c.lineWidth = l; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };

  function fondDecor(c, t) {
    const h = cam.H, x0 = view.x0 - 8, x1 = view.x1 + 8, y0 = view.y0 - 8;
    c.fillStyle = '#2f79cf'; c.fillRect(x0, y0, x1 - x0, view.y1 - y0 + 16); if (h < y0 - 60) return;
    for (let i = 0; i < 26; i++) { const x = (i * 97.3) % 430 - 15, y = h - 24 - (i * 61.7) % 210; el(c, x, y, i % 4 ? 1.5 : 2.6, i % 4 ? 1.5 : 2.6, '#cfe6ff'); }
    const X = 268, Y = h - 46;                                      // la Terre, avec son anneau de satellites
    el(c, X, Y, 46, 46, '#1f5fa8'); c.save(); c.beginPath(); c.arc(X, Y, 46, 0, TAU); c.clip(); el(c, X - 8, Y - 8, 46, 46, '#4db4ff'); for (const [a, b, e, f] of [[-20, -18, 20, 13], [14, 6, 24, 15], [-26, 22, 15, 9], [22, -30, 12, 7]]) el(c, X + a + Math.sin(t * 0.05) * 6, Y + b, e, f, '#7be08a'); el(c, X - 18, Y - 27, 10, 5, '#ffffff'); c.restore();
    const n = t * 0.35 % TAU; if (Math.sin(n) > -0.2) { const sx = X + Math.cos(n) * 66, sy = Y + Math.sin(n) * 17; c.fillStyle = '#ffffff'; c.fillRect(sx - 3, sy - 3, 6, 6); c.fillStyle = '#ffc21f'; c.fillRect(sx - 12, sy - 2, 7, 4); c.fillRect(sx + 5, sy - 2, 7, 4); }
    for (const [col, a, b, s] of [['#5b9ee6', 30, 17, 0.02], ['#7fb8f0', 17, 11, 0.034]]) { c.fillStyle = col; c.beginPath(); c.moveTo(x0, h + 40); for (let x = x0; x <= x1 + 12; x += 12) c.lineTo(x, h - a * 0.4 - Math.abs(Math.sin(x * s + a)) * b); c.lineTo(x1, h + 40); c.fill(); }
  }
  function sol(c, t, zn) {
    const y = Math.max(view.y0 - 8, cam.H + 1); c.fillStyle = '#a9cdf3'; c.fillRect(view.x0 - 8, y, view.x1 - view.x0 + 16, view.y1 - y + 16);
    for (const o of deco) { if (o.z - o.r < zn) continue; proj(o.x, o.z); if (q.X < -90 || q.X > 490) continue; if (o.k < 2) { disque(c, o.x, o.z, o.r, '#c9e1fa'); disque(c, o.x + 3, o.z - o.r * 0.12, o.r * 0.78, '#83b2e6'); } else { const k = q.k, s = o.r * 0.6 * k; el(c, q.X + s * 0.2, q.Y, s * 1.1, s * 0.4, 'rgba(20,10,46,.18)'); el(c, q.X, q.Y - s * 0.4, s, s * 0.72, '#7aa9dd'); el(c, q.X - s * 0.18, q.Y - s * 0.52, s * 0.78, s * 0.54, '#d3e7fb'); } }
  }
  function sillage(c, zn, sur) {                                   // la glace chauffée brille ; sur le sucre, elle se voit parce qu'il a fondu
    for (let i = 1; i < trace.length; i++) { const p = trace[i - 1], o = trace[i]; if (p.z < zn || sur && (Math.abs(o.z - sur.z) > sur.rz || o.h < 0.3)) continue; const l = 11 + o.h * 7, n = 11 + p.h * 7; bande(c, p.z, o.z, p.x - n, p.x + n, o.h > 0.25 ? '#a9dcff' : '#d3e8fb', o.x - l, o.x + l); }
  }
  function piste(c, t, zn) {
    const zf = LZ + 150, B = HW + 12; bande(c, zn, zf, -B - 15, B + 15, '#6f9fd6'); bande(c, zn, zf, -HW - 4, HW + 4, '#f0f8ff');
    for (let z = Math.floor(zn / 100) * 100; z < zf; z += 100) if ((z / 100 & 1) === 0) bande(c, Math.max(zn, z), Math.min(zf, z + 100), -HW - 4, HW + 4, '#e0effd');
    for (const s of [-1, 1]) for (let z = Math.floor(zn / 50) * 50, i = z / 50; z < zf; z += 50, i++) { const a = Math.max(zn, z), b = Math.min(zf, z + 50); if (b > a) bande(c, a, b, s * (HW + 2), s * (HW + 13), i & 1 ? '#ffffff' : '#ff5a4d'); }
    bande(c, zf, zf + 13, -B, B, '#ff5a4d');
    bande(c, Math.max(zn, 92), Math.max(zn, 98), -HW, HW, '#ff5a4d'); bande(c, zn, zf, -1.2, 1.2, '#b9d8f5'); if (P.voile > zn) bande(c, P.voile - 3, P.voile + 3, -HW, HW, '#ff5a4d');
    sillage(c, zn, null);
  }
  function maison(c, t) {
    const x = w.hx, k = foule > 0.6 ? 1 + 0.02 * Math.sin(t * 30) : 1;
    if (w.mob) { bande(c, LZ - 7, LZ + 7, -HW, HW, '#6f9fd6'); bande(c, LZ - 3, LZ + 3, -HW, HW, '#3f6fae'); disque(c, x + 3, LZ - 10, R + 4, 'rgba(20,10,46,.22)'); disque(c, x, LZ - 5, R + 2, '#1c4f9c'); }
    disque(c, x, LZ, R * k, '#2f7de0'); disque(c, x, LZ, R * 0.68 * k, '#ffffff'); disque(c, x, LZ, R * 0.4 * k, '#ff5a4d'); disque(c, x, LZ, 12, '#ffe14d'); proj(x, LZ); trait(c, 'rgba(27,16,53,.55)', 1.6, q.X - 4 * q.k, q.Y, q.X + 4 * q.k, q.Y);
    if (w.mob) for (const s of [-1, 1]) { proj(x + s * (R + 12), LZ); const a = 7 * q.k, on = Math.cos((w.t + 0) * w.mob[1] + w.mob[2]) * w.mob[0] * s > 0; trait(c, on ? '#1b1035' : 'rgba(27,16,53,.25)', 4 * q.k, q.X - s * a * 0.4, q.Y - a, q.X + s * a * 0.6, q.Y, q.X - s * a * 0.4, q.Y + a); }
  }
  function obstacles(c, t, zn) {
    for (const o of w.obs) {
      if (o.z < zn) continue;
      if (o.k === 'sucre') { disque(c, o.x + 3, o.z - 5, o.rx + 3, '#f59ac0', o.rz + 3); disque(c, o.x, o.z, o.rx, '#ffd3e6', o.rz); disque(c, o.x - 6, o.z + 6, o.rx * 0.72, '#fff0f7', o.rz * 0.7);
        for (let i = 0; i < 11; i++) { const a = i * 2.4, d = Math.sqrt((i + 0.5) / 11) * 0.86; proj(o.x + Math.cos(a) * o.rx * d, o.z + Math.sin(a) * o.rz * d); const s = (5 + i % 3 * 1.6) * q.k; c.fillStyle = '#f59ac0'; c.fillRect(q.X - s / 2, q.Y - s * 0.7, s, s); c.fillStyle = '#ffffff'; c.fillRect(q.X - s / 2, q.Y - s, s, s * 0.62); } sillage(c, zn, o); }
      else if (o.k === 'bosse') { disque(c, o.x + 5, o.z - 6, o.r + 3, '#a5c8ec'); disque(c, o.x, o.z, o.r, '#c4def7'); proj(o.x, o.z); const h = 15 * q.k; for (const [f, col] of [[0.8, '#d8eafb'], [0.55, '#ecf6ff'], [0.28, '#ffffff']]) el(c, q.X - (1 - f) * 8 * q.k, q.Y - h * (1 - f), o.r * f * q.k, o.r * f * q.k * asp(o.z), col);
        for (const s of [-1, 1]) { const x = q.X + s * o.r * 0.62 * q.k, a = 6 * q.k; trait(c, '#4f86c6', 3.4 * q.k, x - s * a * 0.4, q.Y - a * 0.7, x + s * a * 0.5, q.Y, x - s * a * 0.4, q.Y + a * 0.7); } }
      else { const p = [], n = 9; for (let i = 0; i <= n; i++) { const x = lerp(-o.r, o.r, i / n), j = (i % 2 ? 7 : -7) * (i && i < n ? 1 : 0); proj(o.x + x, o.z + x * o.m + j); p.push(q.X, q.Y); } proj(o.x, o.z); trait(c, '#ffffff', 15 * q.k, ...p); trait(c, w.fendu ? '#8fc4f2' : '#2a5fa8', 7.5 * q.k, ...p); if (!w.fendu) trait(c, INK, 3 * q.k, ...p); }
    }
  }
  function anneau(c, t) {                                          // où la pierre mourra si on arrête de frotter ; il s'efface avant la maison, la fin se joue à l'œil
    const v = g.vue, m = w.me; if (g.phase !== 'glisse' || !v || !m || m.out) return; const a = clamp((P.voile + 20 - m.z) / 80, 0, 1); if (!a) return;
    c.globalAlpha = a * 0.75; for (let i = 0; i < v.pts.length; i += 2) if (v.pts[i + 1] > m.z + 44) disque(c, v.pts[i], v.pts[i + 1], 3, '#4f86c6');
    if (v.choc || !v.out) cible(c, t, v, a); c.globalAlpha = 1;
  }
  function cible(c, t, v, a) {                                      // l'anneau, ou l'étoile quand la pierre va en cogner une autre
    c.globalAlpha = a; proj(v.x, v.z); const k = Math.max(0.55, q.k), e = asp(v.z), R0 = (SR + 6 + Math.sin(t * 7) * 1.5) * k;
    if (v.choc) { c.beginPath(); for (let i = 0; i < 16; i++) { const f = (i % 2 ? 0.9 : 1.55) * R0, u = i / 16 * TAU + t; c.lineTo(q.X + Math.cos(u) * f, q.Y + Math.sin(u) * f * e); } c.closePath(); c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.fillStyle = '#ffe14d'; c.fill(); }
    else { for (const [col, l] of [[INK, 8], ['#ffe14d', 4]]) { c.strokeStyle = col; c.lineWidth = l * Math.max(0.6, k); c.beginPath(); c.ellipse(q.X, q.Y, R0, R0 * e, 0, 0, TAU); c.stroke(); } }
    const y = q.Y - (16 + Math.abs(Math.sin(t * 5)) * 6) * Math.max(0.7, k) - R0 * e, s = 8 * Math.max(0.8, k); c.beginPath(); c.moveTo(q.X - s, y - s); c.lineTo(q.X + s, y - s); c.lineTo(q.X, y + s * 0.5); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ffe14d'; c.fill(); c.globalAlpha = 1;
  }
  function pierre(c, s, t, vol = 0) {
    const m = s === w.me, z = s.z + (m && g.phase === 'glisse' ? avance : 0) + (m ? 0 : 0); if (s.casse || s.pouf) return; proj(s.x, z); const k = q.k, x = q.X, y0 = q.Y, a = asp(z), h = (s.h || 0) + vol, y = y0 - h * k, r0 = SR * k; if (y0 > view.y1 + 60) return;
    if (s.mort && !s.out) c.globalAlpha = clamp(1.6 - (s.fane || 0) * 0.9, 0, 1); if (!c.globalAlpha) return void (c.globalAlpha = 1);
    const f = clamp(1 - h / 300, 0.25, 1); el(c, x + r0 * 0.2, y0 + r0 * 0.12, r0 * 1.12 * f, r0 * a * 1.12 * f, 'rgba(20,10,46,.25)');
    if (s.oeuf) { oeuf(c, s, x, y, k, t); c.globalAlpha = 1; return; }
    const H = 11 * k, body = s.me ? '#54689e' : '#4a3a86', col = s.me ? MOI : LUI;
    c.fillStyle = dark(body, 0.3); c.beginPath(); c.ellipse(x, y, r0, r0 * a, 0, 0, Math.PI); c.ellipse(x, y - H, r0, r0 * a, 0, Math.PI, TAU); c.fill(); c.fillStyle = body; c.beginPath(); c.ellipse(x - r0 * 0.12, y - H * 0.45, r0 * 0.86, r0 * a * 0.98, 0, 0, TAU); c.fill();
    el(c, x, y - H, r0, r0 * a, light(body, 0.35)); el(c, x, y - H, r0 * 0.8, r0 * a * 0.8, dark(col, 0.22)); el(c, x, y - H - 2 * k, r0 * 0.78, r0 * a * 0.78, col); el(c, x - r0 * 0.34, y - H - 2 * k - r0 * a * 0.36, r0 * 0.2, r0 * a * 0.13, light(col, 0.6));
    if (s.me) { const u = s.rot + 0.5, X = Math.cos(u) * 11 * k, Y = Math.sin(u) * 11 * k * a, yy = y - H - 2 * k; trait(c, dark('#ff5a4d', 0.35), 7 * k, x - X, yy - Y, x - X, yy - Y - 5 * k, x + X, yy + Y - 6 * k); trait(c, '#ff5a4d', 5.6 * k, x - X, yy - Y - 7 * k, x + X * 0.9, yy + Y * 0.9 - 8 * k); }
    else {                                                         // les pierres d'Octave ont sa tête, et peur de toi
      const l = w.me && !w.me.out ? w.me : { x: 0, z: 0 }, dx = l.x - s.x, dz = l.z - s.z, n = Math.hypot(dx, dz) || 1, peur = s.peur > 0 || g.phase === 'glisse' && w.me && !w.me.out && n < 190 && vit(w.me) > 60, ko = s.mort, yy = y - H - 3 * k, tr = peur && !ko ? Math.sin(t * 60 + s.id) * 1.2 * k : 0;
      for (const e of [-1, 1]) { const X = x + e * 5.6 * k + tr, Y = yy - 1 * k; if (ko) { trait(c, INK, 1.8 * k, X - 3 * k, Y - 3 * k, X + 3 * k, Y + 3 * k); trait(c, INK, 1.8 * k, X + 3 * k, Y - 3 * k, X - 3 * k, Y + 3 * k); continue; } el(c, X, Y, (peur ? 5.4 : 4.7) * k, (peur ? 5.8 : 4.3) * k, '#ffffff'); el(c, X + dx / n * 2 * k, Y - dz / n * 1.6 * k, (peur ? 1.4 : 2.2) * k, (peur ? 1.4 : 2.2) * k, INK); if (!peur) trait(c, INK, 2.2 * k, X - e * 4.4 * k, Y - 3 * k, X + e * 4.4 * k, Y - 6 * k); }
      if (peur && !ko) el(c, x + tr, yy + 7 * k, 2.6 * k, 2.8 * k, INK); else trait(c, INK, 1.8 * k, x - 3 * k, yy + 7 * k, x + 3 * k, yy + 7 * k);
    }
    c.globalAlpha = 1;
  }
  function oeuf(c, s, x, y, k, t) {
    const u = s.eclos && oeufX ? oeufX.t : 0, v = vit(s), tilt = Math.sin(t * 9) * Math.min(0.1, v * 0.0004) + (u > 0 && u < 0.45 ? Math.sin(t * 50) * 0.12 : 0);
    if (u > 0.45) { const n = back(Math.min(1, (u - 0.45) / 0.35)), j = Math.abs(Math.sin(t * 7)) * 5; c.save(); c.translate(x, y - (12 + j + n * 5) * k); c.scale(0.33 * k * n, 0.33 * k * n); octave(c, { mood: 'content', t: t * 3, col: '#ff8fb0' }); c.restore(); el(c, x, y - 2 * k, 15 * k, 9 * k, '#ffffff'); c.fillStyle = '#ffffff'; c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(x + (i / 4 - 1) * 15 * k, y - (i % 2 ? 11 : 4) * k); c.lineTo(x + 13 * k, y); c.lineTo(x - 13 * k, y); c.fill(); return; }
    c.save(); c.translate(x, y); c.rotate(tilt); el(c, 0, -16 * k, 16 * k, 20 * k, '#b8436f'); el(c, -1.6 * k, -17.5 * k, 14.4 * k, 18.2 * k, '#ff8fb0'); for (const [a, b, e] of [[-7, -26, 3.4], [6, -30, 2.4], [8, -12, 3.2], [-9, -9, 2.6]]) el(c, a * k, b * k, e * k, e * k, '#ffffff');
    for (const e of [-1, 1]) { el(c, (e * 4.4 - 1) * k, -18 * k, 3.4 * k, 4 * k, '#ffffff'); el(c, (e * 4.4 - 1) * k, -18.6 * k, 1.9 * k, 2.6 * k, INK); } el(c, -1 * k, -11.5 * k, 2 * k, (v > 60 ? 2.6 : 1.2) * k, INK); c.restore();
  }
  function heros(c, x, z, s, o, rot = 0, hop = 0) { proj(x, z); el(c, q.X, q.Y, 15 * q.k * s, 5 * q.k * s, 'rgba(20,10,46,.22)'); c.save(); c.translate(q.X, q.Y - (20 * s + hop) * q.k); c.rotate(rot); c.scale(q.k * s, q.k * s); pepin(c, o); c.restore(); }
  function balayeur(c, t, e) {
    const m = w.me, glisse = g.phase === 'glisse' && m && !m.out, bz = m ? Math.min(m.out ? LZ - 60 : m.z + avance, LZ + 60) : 0, v = glisse ? vit(m) : 0, col = e < 0 ? '#ff5a4d' : '#3ad6a0', ko = g.ko > 0 && glisse, fini = g.phase === 'pose' || g.phase === 'fin', joie = fini && foule > 0.05;
    ecart += ((glisse && m.z > LZ - 130 && g.effort < 0.1 || fini && !m?.out ? 1 : 0) - ecart) * 0.06; let x = (m ? m.x : 0) + e * (glisse ? 47 + ecart * 44 : m && !m.out ? 91 : 60), z = bz + (m ? 20 - ecart * 34 : 34);   // au moment du suspense, ils s'écartent pour laisser voir
    if (m?.out && fini) x = e * (HW + 24);
    const mood = ko ? 'ko' : joie ? 'joie' : glisse && (g.souffle < 0.35 || v < 60) ? 'peur' : 'ok', hop = joie ? Math.abs(Math.sin(t * 9 + e)) * 16 : glisse && v > 30 && !ko ? Math.abs(Math.sin(t * (g.effort > 0.1 ? 17 + g.sur * 14 : 11) + e)) * 4 : 0;
    if (ko) { x += e * 10; z -= 8; }
    heros(c, x, z, 0.92, { mood, flap: joie ? 1 : g.effort > 0.1 ? 0.35 : 0.1, t: t + e, suit: col }, ko ? e * 1.35 : glisse ? -e * 0.12 + bal * 0.12 * g.effort : 0, hop);
    const a = [q.X - e * 14 * q.k, q.Y - (22 + hop) * q.k], actif = glisse && g.effort > 0.08 && !ko && (e < 0 ? 1 - g.cote : g.cote) > 0.22; let bx, by, k = q.k;                                     // le balai suit ton doigt ; d'un seul côté, un seul balayeur travaille et l'autre souffle
    if (actif) { proj(m.x + e * 13 + bal * 26, bz + 36 + e * 3); bx = q.X; by = q.Y - 2 * q.k; k = q.k; } else if (ko) { bx = a[0] - e * 26 * k; by = q.Y; } else { bx = q.X - e * 24 * k; by = q.Y - 8 * k - hop * k; }
    trait(c, '#8a4a1f', 3.6 * k, a[0], a[1], bx, by); c.fillStyle = dark(col, 0.3); c.beginPath(); c.roundRect(bx - 13 * k, by - 3 * k, 26 * k, 8 * k, 3 * k); c.fill(); c.fillStyle = '#ffe9a8'; c.fillRect(bx - 11 * k, by + 1.5 * k, 22 * k, 5 * k);
    if (glisse && (g.souffle < 0.4 || g.sur > 0.4) && !ko) { const u = t * 1.8 % 1; proj(x, z); c.globalAlpha = 1 - u; el(c, q.X + e * (14 + u * 10) * k, q.Y - (38 + u * 14 - u * u * 26) * k, 3 * k, 4 * k, '#4db4ff'); c.globalAlpha = 1; }
  }
  function souffle(c, t) {                                         // le souffle entoure la pierre, là où on regarde
    const m = w.me || { x: 0, z: 0 }; if (g.phase !== 'glisse' && (g.phase !== 'vise' || !g.i) || m.out) return; vu += ((g.effort > 0.05 || g.ko || m.z < LZ - 130 ? 1 : 0) - vu) * 0.08; if (vu < 0.03) return; proj(m.x, m.z + avance); if (g.sur > 0.4 || g.effort > 0.05 && g.souffle < 0.25) q.X += Math.sin(t * 70) * 2.5; const k = q.k, e = asp(m.z), rx = 33 * k, ry = 33 * k * e, s = g.ko ? P.reste * (1 - g.ko / P.ko) : g.souffle, col = g.ko ? '#ff5a4d' : s > 0.5 ? '#25b884' : s > 0.25 ? '#ffb21f' : '#ff5a4d';
    c.globalAlpha = vu; c.lineCap = 'round'; c.strokeStyle = 'rgba(27,16,53,.28)'; c.lineWidth = 9 * k; c.beginPath(); c.ellipse(q.X, q.Y, rx, ry, 0, 0, TAU); c.stroke(); if (g.ko && Math.sin(t * 22) > 0) return void (c.globalAlpha = 1);
    if (s > 0.02) { c.strokeStyle = col; c.lineWidth = 6 * k; c.beginPath(); c.ellipse(q.X, q.Y, rx, ry, 0, Math.PI / 2, Math.PI / 2 + TAU * s); c.stroke(); } c.globalAlpha = 1;
  }
  function chef(c, t) {                                            // Octave garde la maison
    proj(0, LZ + 185); const k = q.k, y = q.Y, sq = bonk > 0 ? 1 - 0.35 * Math.sin(Math.PI * bonk / 0.7) : 1; el(c, q.X, y + 4 * k, 78 * k, 18 * k, 'rgba(20,10,46,.2)'); c.fillStyle = '#1f5fa8'; c.beginPath(); c.roundRect(q.X - 70 * k, y - 16 * k, 140 * k, 22 * k, 8 * k); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(q.X - 70 * k, y - 22 * k, 140 * k, 14 * k, 7 * k); c.fill();
    const j = octM === 'content' ? Math.abs(Math.sin(t * 8)) * 10 : 0; c.save(); c.translate(q.X, y - (66 + j) * k); c.scale(k * (2 - sq), k * sq); octave(c, { mood: octM, t: octM === 'grogne' ? t : t * 3, look: w.me && !w.me.out ? clamp(w.me.x / 70, -1, 1) : Math.sin(t * 0.7) * 0.6, arms: octM === 'effort' ? i => { const s = i < 3 ? -1 : 1, n = i % 3; return n ? null : [s * 38, -34 + Math.sin(t * 20 + i) * 3]; } : octM === 'content' ? i => i % 3 ? null : [(i < 3 ? -1 : 1) * 62, -22 + Math.sin(t * 14 + i) * 12] : null }); c.restore();
  }
  function gradins(c, t) {
    if (!fans) fans = COSTUMES.map((suit, i) => sprite(64, (d, h) => { d.translate(h, h + 4); pepin(d, { suit, t: 1, flap: i % 2 ? 1 : 0.15, mood: i % 2 ? 'joie' : 'ok' }); }));
    proj(0, LZ + 470); const yh = q.Y, kh = q.k; if (yh < view.y0 - 60) return;
    proj(0, LZ + 520); c.fillStyle = '#2b67b4'; c.beginPath(); c.roundRect(200 - 580 * q.k, q.Y - 330 * q.k, 1160 * q.k, 330 * q.k, 14 * q.k); c.fill();
    for (let l = 5; l >= 0; l--) { const z = LZ + 330 + l * 30, h = 20 + l * 40; proj(0, z); const k = q.k, y = q.Y; c.fillStyle = l & 1 ? '#3577c9' : '#3f86dc'; c.beginPath(); c.roundRect(200 - 520 * k, y - h * k, 1040 * k, h * k + 26 * k, 6 * k); c.fill();
      for (let i = -9; i <= 9; i++) { const n = (i * 7 + l * 3 + 90) % 4, X = 200 + (i * 52 + l * 20) * k, s = 58 * k; if (X < -30 || X > 430) continue; const u = foule > 0 ? Math.abs(Math.sin(t * 9 + i * 1.7 + l)) * 14 * foule * k : Math.sin(t * 1.6 + i * 2 + l) * 1 * k; c.globalAlpha = 0.86 - l * 0.12; c.drawImage(fans[n], X - s / 2, y - h * k - s * 0.74 - u, s, s); } c.globalAlpha = 1; }
  }
  function cotes(c, t, zn, loin) {                                 // spectateurs et lampions le long de la piste
    for (let i = 13; i >= 0; i--) { const z = 40 + i * 62, s = i % 2 ? 1 : -1; if (z < zn + 16) continue; proj(s * (HW + 48), z); const k = q.k, x = q.X, y = q.Y; if (x < -40 || x > 440) continue; const pres = w.me && !w.me.out && g.phase === 'glisse' && Math.abs(w.me.z - z) < 110, u = pres || foule > 0.2 ? Math.abs(Math.sin(t * 11 + i)) * 14 * k : 0, d = 56 * k; el(c, x, y, 13 * k, 4.5 * k, 'rgba(20,10,46,.2)'); c.drawImage(fans[(pres ? 1 : 0) + (i * 2) % 4 & 3], x - d / 2, y - d * 0.88 - u, d, d); }
  }

  function panneau(c, s, taille, col) { label(c, s, 200, 114, taille, col); const l = c.measureText(s).width / 2 + 18, h = taille * 0.5 + 11; c.fillStyle = INK; c.beginPath(); c.roundRect(200 - l, 114 - h, l * 2, h * 2, h); c.fill(); label(c, s, 200, 115, taille, col, null); }

  function trace2(c, t, p, tir, al = 1) {                          // le trait, et le lancer exact qu'il donne : la route, puis l'anneau ou l'étoile
    const fort = tir?.d > 1.2, col = fort ? '#ff5a4d' : '#ffe14d'; trait(c, INK, fort ? 14 : 10, ...p); trait(c, col, fort ? 8 : 5, ...p); if (!tir) return;
    const f = clone(w); lance(f, tir); const v = prevoit(f); for (let i = 0; i < v.pts.length; i += 2) if (v.pts[i + 1] > 60) disque(c, v.pts[i], v.pts[i + 1], fort ? 6 : 4.5, '#ff5a4d'); if (v.choc || !v.out) cible(c, t, v, al);
  }
  function ligne(c, y0, py) {                                     // au-delà de cette ligne, le trait devient une frappe
    const y = y0 - P.long; if (!g.i || y0 - py < 60) return; const on = py < y; c.globalAlpha = on ? 1 : 0.85; for (const [col, l] of [[INK, 9], ['#ff5a4d', 5]]) for (const x of [24, 50, 76, 102, 285, 311, 337, 363]) trait(c, col, l, x, y, x + 13, y); label(c, 'FRAPPE', 70, y - 18, 15, on ? '#ffe14d' : '#ffffff'); c.globalAlpha = 1;
  }
  function cotesChauds(c) {                                        // de part et d'autre de la pierre : frotter là la fait tourner
    const m = w.me; if (g.phase !== 'glisse' || g.i < 2 || !m || m.out || w.choc || g.ko || ecart > 0.3) return; proj(m.x, m.z + avance);
    for (const e of [-1, 1]) { const f = clamp((g.cote - 0.5) * 2 * e, 0, 1) * (g.effort > 0.05), x = q.X + e * (92 + f * 8), y = q.Y + 6, s = 9 + f * 5; for (const [col, l] of [[INK, 9], [f > 0.15 ? '#ffe14d' : '#ffffff', 4.5]]) trait(c, col, l, x - e * s * 0.5, y - s, x + e * s * 0.5, y, x - e * s * 0.5, y + s); }
  }
  function draw(c, t) {
    const zn = cam.cz - cam.d + cam.d * (cam.Yr - cam.H) / (view.y1 + 14 - cam.H), m = w.me; fondDecor(c, t); sol(c, t, zn); gradins(c, t); piste(c, t, zn); maison(c, t); obstacles(c, t, zn); anneau(c, t);
    if (oeufX && !oeufX.ne) { const o = oeufX; disque(c, o.x, o.z, 30 * Math.min(1, o.t * 7), '#ffffff', 26 * Math.min(1, o.t * 7)); disque(c, o.x + 14, o.z - 12, 14, '#ffffff'); disque(c, o.x - 3, o.z + 3, 11, '#ffb21f'); disque(c, o.x - 6, o.z + 7, 4, '#ffe9a8'); }
    cotes(c, t, zn); chef(c, t); souffle(c, t);
    const L = w.sts.filter(s => !s.out).map(s => [s.z, () => pierre(c, s, t)]);
    if (g.phase === 'vise') L.push([0, () => pierre(c, { x: 0, z: 0, rot: 0.3, me: true, oeuf: g.o.oeuf, vx: 0, vz: 0, h: g.i || g.t ? Math.max(0, 1 - g.t * 3) * 90 : 0 }, t)]);
    const bz = m ? (m.out ? LZ - 60 : m.z + avance + 20) : 34; L.push([bz + 2, () => { balayeur(c, t, -1); balayeur(c, t, 1); }]);
    if (oeufX && !oeufX.ne && oeufX.t > 0.25) L.push([oeufX.z, () => { proj(oeufX.x, oeufX.z); const n = back(Math.min(1, (oeufX.t - 0.25) / 0.3)); c.save(); c.translate(q.X, q.Y - 14 * q.k); c.scale(0.34 * q.k * n, 0.34 * q.k * n); octave(c, { mood: 'grogne', t: t * 2, col: '#ff8fb0' }); c.restore(); }]);
    const lz = g.phase === 'vise' ? -34 + (g.trait ? 0 : 0) : 30 * ease(Math.min(1, g.t * 2)); if (lz > zn && (g.phase === 'vise' || g.phase === 'glisse' && g.t < 2)) L.push([lz, () => { const u = g.phase === 'vise' ? 0 : Math.min(1, g.t * 4); heros(c, g.phase === 'vise' ? -40 : -44 - u * 16, lz, 1, { mood: g.phase === 'vise' && g.lim - g.t < 2 && g.i + g.t > 0.1 ? 'peur' : u ? 'joie' : 'ok', flap: u ? 1 : 0.3, t }, u ? u * 1.3 : 0.18); }]);
    L.sort((a, b) => b[0] - a[0]); for (const [z, f] of L) if (z > zn - 20) f();
    for (const v of vols) if (v.t < 4) pierre(c, { ...v.s, mort: v.s.mort, out: true, h: 0 }, t, v.h);
    if (g.trait && g.trait.length > 1) { const p = []; for (const o of g.trait) p.push(o[0], o[1]); ligne(c, p[1], py); trace2(c, t, p, lire(g.trait, !g.i)); }
    else if (g.phase === 'vise' && !g.trait && (!g.time || !g.i && g.t > 1 || g.o.voie !== undefined && g.t > (g.echec ? 1 : 3))) {   // la main montre le vrai geste au départ, puis seulement après un échec ou une longue hésitation
      const vo = g.i ? g.o.voie : 0, fr = g.i && !vo, L = fr ? 375 : 230, b = vo ? -Math.sign(vo) * L * (0.035 + 0.15 * Math.abs(vo)) : 0, u = (g.i ? g.t : t) * 0.62 % 1, k = ease(clamp((u - 0.12) / 0.5, 0, 1)), n = Math.ceil(k * 16), p = [], y0 = fr ? 610 : Y0 - 10; let x = 200, y = y0;
      for (let i = 0; i <= n; i++) { const f = Math.min(k, i / 16); x = 200 + b * 4 * f * (1 - f); y = y0 - f * L; p.push(x, y); } const al = clamp(u * 9, 0, 1) * clamp((0.92 - u) * 9, 0, 1); c.globalAlpha = al;
      if (fr) ligne(c, y0, y); c.globalAlpha = al; if (k > 0.03) trace2(c, t, p, k > 0.3 ? { x: 0, d: g.i ? force(k * L) : P.un, spin: vo } : null, al); c.globalAlpha = al; el(c, x, y, 23, 23, INK); el(c, x, y, 17, 17, '#ffffff'); c.globalAlpha = 1;
    }
    cotesChauds(c); const v = g.vue; let s = g.msg, aide = ''; if (g.phase === 'glisse' && v && !g.auto && !g.ko && !m.out) aide = g.obstacle ? 'Frotte !' : g.i > 1 || v.choc || m.z > P.voile || g.tir.d > 1.2 ? '' : g.souffle < 0.5 && g.effort > 0.85 ? 'Doucement !' : v.z < LZ - 30 ? g.souffle > 0.3 ? 'Frotte !' : g.effort > 0.15 ? 'Repose !' : '' : v.z > LZ - 12 && g.effort > 0.15 && Math.abs(v.x - w.hx) < 45 && !w.obs.some(o => surObs(o, m.x, m.z, 140)) ? 'Stop !' : '';
    if (aide) panneau(c, aide, 30 + Math.sin(t * 12) * 2, '#ffe14d'); else if (s) { const u = s.t < 0.16 ? lerp(0.6, 1, back(s.t / 0.16)) : 1; c.globalAlpha = s.t > 1.2 ? Math.max(0, (1.5 - s.t) / 0.3) : 1; panneau(c, s.s, s.size * u, s.col); c.globalAlpha = 1; }
  }
  prepare(); g.msg = null;
  return {   // hint hors champ : la main partagée glisse de côté, celle du jeu pousse vers le haut
    g, hint: [200, -400], update, draw, down, move, up, cancel,
  };
}
