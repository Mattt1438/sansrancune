// Essaim : guide une nuée de drones sur une piste suspendue. Portails à calculer, scies, escouades, puis le rempart d'Octave.
// Repère : x en travers (-HW..HW), z vers l'avant, h en hauteur. L'essaim est à g.z ; la caméra le suit.
import { TAU, clamp, lerp, ease, back, light, dark, mix, label, sprite, nf } from '../core.js';
import { octave } from '../perso.js';

const HW = 150, D = 520, HOR = 222, CAM = 334;        // demi-piste, focale, horizon, hauteur de caméra
const SEC = 1120, NB = 11, L = 420 + NB * SEC, PAS = 250, RANGS = 16, R1 = L + 670, FIN = R1 + RANGS * PAS;
const VUS = 110, RAY = 74, OR = Math.PI * (3 - Math.sqrt(5));   // drones affichés au plus, angle d'or
const JAUNE = '#ffd23f', OCRE = '#e08a12', ROUGE = '#ff3f55', AMBRE = '#ffb52b', GUEULE = '#331466', VIF = '#a55cf5', PISTE = '#4b3fb3', CREME = '#fff3dc', ACIER = '#e6ecf8', ENCRE = '#1b1035';
const TONS = ['#ff8a4c', '#ff6a5e', '#f2559a', '#b25cf0', '#7a6cff', '#3f9bff', '#1fc7b6', '#5ccf5a'];
const calc = (o, n) => Math.max(1, o.s === '×' ? Math.round(n * o.v) : o.s === '+' ? n + o.v : o.s === '−' ? n - o.v : Math.ceil(n / o.v));
const bon = o => o.s === '×' || o.s === '+', ecrit = o => o.s + (o.v % 1 ? String(o.v).replace('.', ',') : nf(o.v));

/* ---------- Le parcours du jour, tiré d'avance ---------- */
// A : effectif d'un joueur moyen, G : d'un bon joueur. Les opérations se jouent entre les deux, les ennemis se règlent sur A.
const PASSE = { scie: 0.98, mur: 0.9, barre: 1.01, couloir: 0.87, scies: 0.95, barres: 0.97, chicane: 0.79 };   // part d'un bon joueur qui passe chaque obstacle, mesurée au robot
function parcours(r) {
  const ev = [], amis = []; let A = 8, G = 8, B = 8;
  const s = () => r() < 0.5 ? -1 : 1, d1 = r.shuffle(['scie', 'mur']), d2 = r.shuffle(['barre', 'couloir']), d3 = r.shuffle(['scies', 'barres', 'chicane']);
  const plan = ['', d1[0], d1[1], 'escouade', d2[0], d2[1], 'ligne', d3[0], 'choix', d3[1], d3[2]];
  // Une seule paire bon contre mauvais, une seule à double perte : partout ailleurs, il faut calculer ou oser.
  const portes = ['depart', ...r.shuffle(['piege', 'demi']), 'risque', ...r.shuffle(['double', 'malus', 'risque']), ...r.shuffle(['demi', 'risque', 'demi']), 'double'], dangers = r.shuffle(['scie', 'barre', 'mur']);
  for (let i = 0; i < NB; i++) {
    const z0 = 420 + i * SEC, zh = z0 + 430, c = s(), v = i < 4 ? 1 : i < 9 ? 2 : 3, hp = Math.max(4, Math.round(Math.sqrt(A * B) * 0.42));
    let p = r.range(-70, 70);
    const add = o => ev.push({ z: zh, hp, max: hp, ...o });
    const scie = (z, x, amp, w) => add({ k: 'scie', z, x0: x, amp, w: w * s(), ph: r() * TAU, r: 34 });
    const mur = (z, a, b) => add({ k: 'mur', z, a, b });
    const barre = (z, x, lg, w) => add({ k: 'barre', z, x, lg, w, ph: r() * TAU });
    const esc = (x, n, large, part = 0) => add({ k: 'esc', x, n: Math.max(3, Math.round(n)), large, part });   // part : renforts, en fraction de l'essaim qui arrive
    switch (plan[i]) {
      case 'scie': scie(zh, 0, 105, 1.5); p = c * 60; break;
      case 'mur': mur(zh, c < 0 ? -HW : -20, c < 0 ? 20 : HW); p = -c * 62; break;
      case 'escouade': esc(c * 78, Math.sqrt(A * B) * 0.36); p = -c * 98; break;
      case 'barre': barre(zh, c * 45, 92, 1.7 * s()); p = -c * 100; break;
      case 'couloir': mur(zh, -HW, c * 45 - 58); mur(zh, c * 45 + 58, HW); p = c * 45; break;
      case 'ligne': esc(0, Math.sqrt(A * B) * 0.28, true, 0.24); break;
      case 'scies': scie(zh - 60, -70, 62, 1.7); scie(zh + 90, 70, 62, 2); p = 0; break;
      case 'barres': barre(zh - 70, -88, 74, 1.9); barre(zh + 110, 88, 74, -1.9); p = c * 20; break;
      case 'chicane': mur(zh - 110, c < 0 ? -HW : -30, c < 0 ? 30 : HW); mur(zh + 130, c < 0 ? -30 : -HW, c < 0 ? HW : 30); p = 0; break;
      case 'choix': const m = Math.sqrt(A * B) * 0.3; esc(-80, m * (c < 0 ? 0.55 : 1.1), false, c < 0 ? 0.17 : 0.34); esc(80, m * (c < 0 ? 1.1 : 0.55), false, c < 0 ? 0.34 : 0.17); p = c * 80; break;
    }
    const pris = ev.filter(e => e.k === 'esc' && e.z === zh).map(e => e.n), lo = Math.min(...pris), hi = Math.max(...pris);
    if (plan[i] === 'ligne') { A -= Math.max(lo, A * 0.24); G -= Math.max(lo, G * 0.17); B -= Math.max(lo, B * 0.24); } else if (plan[i] === 'choix') { A -= Math.max((lo * 2 + hi) / 3, A * 0.25); G -= Math.max(lo, G * 0.11); B -= Math.max((lo + hi) / 2, B * 0.3); } else if (plan[i] === 'escouade') { A -= lo * 0.4; B -= lo * 0.6; } else if (i) { A *= 0.88; G *= PASSE[plan[i]]; B *= 0.72; }
    B = Math.max(4, B);
    // La file de drones isolés passe par le bon endroit, puis tire vers l'un des portails.
    const xa = r.range(-105, 105), xb = s() * r.range(60, 112), nb = i ? 8 : 7;
    for (let j = 0; j < nb; j++) {
      const z = z0 + (i ? 110 : 60) + j * (i ? 92 : 78), u = (z - z0 - 110) / 322, q = u < 1 ? lerp(xa, p, (1 - Math.cos(clamp(u, 0, 1) * Math.PI)) / 2) : lerp(p, xb, (1 - Math.cos(clamp(u - 1, 0, 1) * Math.PI)) / 2);
      if (ev.some(e => e.k !== 'porte' && Math.abs(e.z - z) < (e.k === 'esc' ? 75 : 34))) continue;
      amis.push({ z, x: q, v, ph: j * 0.5 }); A += v * 0.5; G += v * 0.93; B += v * 0.25;
    }
    // Les deux résultats restent proches (10 à 25 %) : le bon choix dépend de l'effectif du moment.
    const M = lerp(A, G, r.range(0.35, 0.75)), t = portes[i], R = Math.round, zp = z0 + 1010; let a, b, o;
    const f = n => { const u = calc(a, n), w = calc(b, n); return [Math.max(u, w), Math.min(u, w)]; };
    if (t === 'depart') { a = { s: '×', v: 2 }; b = { s: '+', v: r.int(11, 13) }; }
    else if (t === 'double') { a = { s: '×', v: 2 }; b = { s: '+', v: R(M * r.pick([0.65, 0.75, 1.3, 1.45])) }; }
    else if (t === 'demi') { a = { s: '×', v: 1.5 }; b = { s: '+', v: R(M * r.pick([0.24, 0.3, 0.72, 0.84])) }; }
    else if (t === 'malus') { a = { s: '÷', v: 2 }; b = { s: '−', v: R(M * r.pick([0.38, 0.42, 0.58, 0.62])) }; }
    else if (t === 'risque') { a = { s: '+', v: Math.max(6, R(M * r.range(0.2, 0.26))) }; b = { s: '+', v: Math.max(14, R(M * r.range(0.55, 0.65))) }; }
    else { a = { s: '+', v: Math.max(8, R(M * 0.35)) }; b = { s: '÷', v: 2 }; }
    if (t === 'risque') {                                // petit gain libre, gros gain derrière un danger
      const d = dangers.pop(), q = xb > 0 ? 1 : -1, z = zp - 135, h = Math.max(6, R(M * 0.36)), base = { z, hp: h, max: h, risque: q };
      if (d === 'scie') add({ ...base, k: 'scie', x0: q * 76, amp: 44, w: 2.4 * s(), ph: r() * TAU, r: 34 });
      else if (d === 'barre') add({ ...base, k: 'barre', x: q * 76, lg: 66, w: 2.6 * s(), ph: r() * TAU });
      else add({ ...base, k: 'mur', a: q > 0 ? 6 : -84, b: q > 0 ? 84 : -6 });
      o = q > 0 ? [a, b] : [b, a]; for (let j = amis.length; j-- && amis[j].z > z0;) if (Math.abs(amis[j].z - z) < 40) amis.splice(j, 1);
      A += (a.v + b.v) / 2 - h * 0.35; G += b.v - h * 0.75; B += (a.v + b.v) / 2 - h * 0.5; B = Math.max(4, B);
    } else {
      o = t === 'piege' ? (xb > 0 ? [a, b] : [b, a]) : r.shuffle([a, b]);   // piège : la file mène au mauvais portail
      A = f(A)[0] * 0.68 + f(A)[1] * 0.32; G = f(G)[0]; B = f(B)[0] * 0.45 + f(B)[1] * 0.55;
    }
    ev.push({ k: 'porte', z: zp, o, lie: t === 'risque', mob: i > 6 && t !== 'risque' ? r.range(38, 50) : 0, w: r.range(1.2, 1.7), ph: r() * TAU });
  }
  // Rempart : un débutant perce 3 ou 4 rangs, un joueur ordinaire 8, un bon 11 ou 12. Trois panneaux par rang, un seul est fragile.
  const C = k => 0.85 * G * (k / 11.5) ** 1.2, rangs = [];
  for (let k = 1; k <= RANGS; k++) {
    const b = Math.max(2, C(k) - C(k - 1)), pv = r.shuffle([1, 1.5, 2.2]).map(m => Math.max(2, Math.round(b * m * r.range(0.95, 1.05))));
    const w = { k: 'rang', z: R1 + (k - 1) * PAS, i: k, pv, max: pv.slice(), don: [0, 0, 0], cx: [-100, 0, 100], col: TONS[(k - 1) % TONS.length], ph: r() * TAU }, moy = pv.indexOf(pv.slice().sort((a, b) => a - b)[1]);
    if (k === 4 || k === 12) w.don[moy] = Math.max(1, Math.round(pv[moy] * r.range(0.22, 0.75)));   // le panneau moyen rend des drones : à recalculer
    if (k === 8 || k === 12) w.ech = [pv.indexOf(Math.min(...pv)), pv.indexOf(Math.max(...pv))];     // le faible et le fort s'échangent
    rangs.push(w);
  }
  return { ev: ev.sort((a, b) => a.z - b.z), amis, rangs, A, G, B };
}

// Même générosité chaque jour : on retire le parcours tant que l'effectif prévu à l'arrivée sort de la fourchette,
// pour un bon joueur comme pour un moyen (80 tirages au plus, le plus proche sinon ; 4 ms au pire).
const VISE_G = 780, VISE_A = 520;
function equitable(r) {
  let best, ec = 1e9; for (let i = 0; i < 80 && ec > 0.07; i++) { const p = parcours(r), e = Math.max(Math.abs(p.G / VISE_G - 1), Math.abs(p.A / VISE_A - 1) / 1.2); if (e < ec) { ec = e; best = p; } }
  return best;
}

export function create(env) {
  const { fx, snd, pal, view } = env, C = equitable(env.rng);
  const g = { x: 0, tx: 0, vx: 0, z: 0, v: 0, n: 8, R: 30, t: 0, dr: [], ev: C.ev, amis: C.amis, rangs: C.rangs, A: C.A, G: C.G, B: C.B, L, duel: null, mur: null, rang: 0, serie: 0, perte: false, pts: 0, fin: '', bump: 0, kick: 0, file: 0 };
  const deb = [];                                       // épaves et morceaux, en 3D
  const oct = { x: 0, z: 0, h: 0, r: 0, s: 1, u: 1, a: null, b: null, mood: 'grogne' };
  let camX = 0, camZ = 0, bend = 0, hill = 0, spr = null, lastX = 0;

  const file = [], jetons = Array.from({ length: VUS }, () => ({ k: 'dr', z: 0, d: null }));

  /* ---------- Projection ---------- */
  const P = { x: 0, y: 0, s: 1 };
  const pr = (x, z, h = 0) => { const d = Math.max(z - camZ, 90 - D), s = D / (D + d), q = d > 0 ? (d / 1000) ** 2 : 0; P.x = 200 + (x - camX + bend * q) * s; P.y = HOR + (CAM - h + hill * q) * s; P.s = s; return P; };
  const cam = () => { camX = g.x * 0.3; camZ = g.z - 270 * (1 - ease(Math.min(1, g.t / 1.1))); bend = 62 * Math.sin(g.z / 1900) + 26 * Math.sin(g.z / 830 + 1); hill = 7 * Math.sin(g.z / 1500 + 2); };

  /* ---------- Essaim ---------- */
  const place = (i, n) => { const c = Math.min(13, RAY / Math.sqrt(n)), r = c * Math.sqrt(i + 0.4), a = i * OR; return [Math.cos(a) * r, Math.sin(a) * r * 0.92]; };
  function sync(x = g.x, z = 0) {                       // aligne les drones affichés sur l'effectif réel
    const k = Math.min(VUS, g.n);
    while (g.dr.length > k) epave(g.dr.pop());
    while (g.dr.length < k) { const i = g.dr.length, [sx, sz] = place(i, k); g.dr.push({ x: x + sx * 0.35, z: z + sz * 0.35, vx: 0, vz: 0, a: -(i % 24) * 0.008, ph: i * 1.7 }); }
    g.R = Math.min(13, RAY / Math.sqrt(Math.max(1, k))) * Math.sqrt(k);
  }
  function epave(d, dx = 0, dz = 0) { if (deb.length < 90) deb.push({ k: 'deb', q: 0, x: d.x, z: g.z + d.z, h: 16, vx: dx + (Math.random() - 0.5) * 190, vz: dz + g.v * 0.5 + (Math.random() - 0.5) * 120, vh: 170 + Math.random() * 190, r: 0, vr: (Math.random() - 0.5) * 18, t: 0 }); }
  function brise(x, z, h, col, n, w = 40) { for (let i = 0; i < n && deb.length < 130; i++) deb.push({ k: 'deb', q: 1, col, x: x + (Math.random() - 0.5) * w * 2, z, h: Math.random() * h, vx: (Math.random() - 0.5) * 420, vz: 120 + Math.random() * 380, vh: 120 + Math.random() * 380, r: Math.random() * 6, vr: (Math.random() - 0.5) * 16, w: 9 + Math.random() * 15, t: 0 }); }
  function perd(i, dx, dz) {                            // un drone affiché en vaut plusieurs au-delà de 110
    const d = g.dr[i], w = Math.max(1, Math.round(g.n / g.dr.length)); epave(d, dx, dz);
    g.dr[i] = g.dr[g.dr.length - 1]; g.dr.pop(); g.n = Math.max(0, g.n - w); sync(); g.bump = Math.max(g.bump, 0.5); return w;
  }
  const avant = l => { let b = 0; for (let i = 1; i < l.length; i++) if (l[i].z > l[b].z) b = i; return b; };
  const tais = () => { if (Array.isArray(fx.p)) fx.p = fx.p.filter(q => q.k !== 2); };   // une seule annonce à la fois
  function meurt(motif) {
    if (g.fin) return; g.fin = g.rang ? 'rempart' : 'mort'; g.duel = null; pr(g.x, g.z, 20);
    if (g.rang > 1) {                                    // au moins un rang percé : c'est une réussite
      const k = Math.min(g.rang, 14); for (let i = 0; i < k; i++) snd.note(i + 1, { at: i * 0.055, d: 0.24 }); [0, 2, 4].forEach(i => snd.note(k + 1 + i, { at: k * 0.055, d: 0.6, v: 0.1 }));
      for (let i = 0; i < 20 + k * 3; i++) deb.push({ k: 'deb', q: 1, col: TONS[i % TONS.length], x: (Math.random() - 0.5) * 560, z: g.z - 40 + Math.random() * 420, h: 260 + Math.random() * 420, vx: (Math.random() - 0.5) * 80, vz: 0, vh: 60, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, w: 11 + Math.random() * 13, t: -0.35 });
      fx.ring(P.x, P.y, JAUNE, 10, 170, 0.6, 12); tais(); fx.text(200, 262, 'Mur ' + g.rang + ' !', JAUNE, 50 + k, 1.7); fx.shake(6); env.vib([20, 30, 20, 30, 40]); oct.mood = 'effort'; return env.end(1.8);
    }
    snd.bad(); snd.thud(0.4); fx.shake(14); env.vib([40, 40, 90]); fx.ring(P.x, P.y, CREME, 10, 110, 0.5, 10); oct.mood = 'content';
    tais(); fx.text(200, 262, motif, '#ffffff', 23, 1.6); env.end(1.6);
  }
  const total = () => env.score(g.pts + Math.floor(Math.min(g.z, L) / 250) * 5);
  const texte = (x, z, h, s, col, size) => { pr(x, z, h); fx.text(clamp(P.x, 60, 340), Math.max(120, P.y), s, col, size); };

  /* ---------- Rencontres ---------- */
  const px = e => e.x0 + e.amp * Math.sin(e.w * g.t + e.ph), pa = e => e.w * g.t + e.ph, pm = e => e.mob * Math.sin(e.w * g.t + e.ph);
  const bords = (e, i) => e.mob ? [pm(e) + (i ? 3 : -104), pm(e) + (i ? 104 : -3)] : [i ? 3 : -HW + 4, i ? HW - 4 : -3];
  function forme(e) {                                    // l'escouade se forme en entrant dans la vue ; vers la fin, elle appelle des renforts selon l'essaim qui arrive
    e.n = Math.max(e.n, Math.round(g.n * e.part)); const k = Math.min(e.n, 44); e.R = e.large ? 26 : Math.min(13, 58 / Math.sqrt(k)) * Math.sqrt(k); e.u = [];
    for (let i = 0; i < k; i++) { const col = Math.min(k, 11), a = e.large ? [(i % col - (col - 1) / 2) * 25, (i / col | 0) * 19] : place(i, k).map(v => v * Math.min(1.08, e.R / 58 + 0.5)); e.u.push({ x: a[0], z: a[1], ph: i * 2.1 }); }
  }
  const recrute = () => { for (const e of g.ev) if (e.k === 'esc' && !e.u && e.z < g.z + 2750) forme(e); }; recrute();
  function porte(e) {
    e.fait = g.t; let c = -1; for (const i of [0, 1]) { const [a, b] = bords(e, i); if (g.x >= a - 3 && g.x <= b + 3) c = i; }
    e.pris = c; if (c < 0) { texte(g.x, g.z + 60, 60, 'À côté', CREME, 20); snd.tap(); return; }
    const o = e.o[c], n = calc(o, g.n), dn = n - g.n, autre = calc(e.o[1 - c], g.n) - g.n, ok = dn > 0;
    g.n = n; sync(g.x, 10); g.bump = 1; e.juste = dn >= autre;
    const loin = L - g.z > 400;                          // près du rempart, plus rien ne doit couvrir les chiffres
    if (loin) texte((bords(e, c)[0] + bords(e, c)[1]) / 2, g.z + 20, 120, (ok ? '+' : '−') + nf(Math.abs(dn)), ok ? JAUNE : '#e3b8ff', 34);
    if (loin && (!e.mob || dn < autre)) texte((bords(e, 1 - c)[0] + bords(e, 1 - c)[1]) / 2, g.z + 20, 96, (autre > 0 ? '+' : '−') + nf(Math.abs(autre)), '#b9b2ea', 19);   // ce que l'autre aurait donné
    pr(g.x, g.z, 30);
    if (ok) { g.kick = 1; g.pts += e.juste ? 10 : 0; fx.ring(P.x, P.y, '#ffffff', 20, 130, 0.4, 12); fx.burst(P.x, P.y, [JAUNE, '#ffffff', AMBRE], 18, { sp: 260, up: 120 }); const k = Math.min(7, 2 + Math.log2(1 + dn) | 0); for (let i = 0; i < k; i++) snd.note(i + (e.juste ? 5 : 2), { at: i * 0.045, d: 0.2 }); env.vib(18); }
    else { snd.bad(); fx.shake(9); env.vib([20, 30, 20]); fx.burst(P.x, P.y, [VIF, JAUNE, '#ffffff'], 14, { sp: 220 }); }
  }
  function touche(e, i, dx, dz) {                       // un obstacle prend un drone, et finit par céder
    const d = g.dr[i]; pr(d.x, g.z + d.z, 20); fx.burst(P.x, P.y, [JAUNE, '#ff9a3d', '#ffffff'], 5, { sp: 190, r: 4 }); snd.pop(4 - (g.choc = (g.choc || 0) + 1) % 4); snd.noise(0.07, { v: 0.05, f: 2600 });
    e.hp -= perd(i, dx, dz); e.sec = 1; g.perte = true; fx.shake(4);
    if (e.hp <= 0 && !e.mort) { e.mort = g.t; const x = e.k === 'scie' ? px(e) : e.k === 'mur' ? (e.a + e.b) / 2 : e.x; brise(x, e.z, 40, e.k === 'scie' ? ACIER : ROUGE, 12, e.k === 'mur' ? (e.b - e.a) / 2 : 30); snd.thud(0.4); fx.shake(12); fx.freeze(0.05); }
    if (!g.n) meurt(e.k === 'scie' ? 'Laisse passer la scie' : e.k === 'mur' ? 'Contourne les murs' : 'Contourne la barre');
  }
  function obstacle(e) {
    if (e.mort || Math.abs(e.z - g.z) > 200) return;
    const c = e.k === 'barre' ? Math.cos(pa(e)) : 0, s = e.k === 'barre' ? Math.sin(pa(e)) : 0, x = e.k === 'scie' ? px(e) : 0;
    for (let i = g.dr.length - 1; i >= 0 && !e.mort && !g.fin; i--) {
      const d = g.dr[i]; if (!d) continue; const z = g.z + d.z - e.z;
      if (e.k === 'scie') { if (Math.abs(z) < 11 && Math.abs(d.x - x) < e.r - 1) touche(e, i, Math.sign(d.x - x) * 220, -60); }
      else if (e.k === 'mur') { if (Math.abs(z) < 13 && d.x > e.a - 4 && d.x < e.b + 4) touche(e, i, 0, -260); }
      else { const X = d.x - e.x, u = X * c + z * s, w = X * -s + z * c; if (Math.abs(u) < e.lg && Math.abs(w) < 9) touche(e, i, -s * e.w * u * 2, c * e.w * u * 2); }
    }
  }
  function duel(e, dt) {
    e.acc = (e.acc || 0) + dt * e.debit; g.tx = lerp(g.tx, clamp(e.large ? g.x : e.x, -100, 100), 1 - Math.exp(-dt * 5));
    while (e.acc >= 1 && e.n > 0 && g.n > 0) {
      e.acc--; e.n--; e.k0 = (e.k0 || 0) + 1; g.pts++;
      const a = avant(g.dr), d = g.dr[a]; pr(d.x, g.z + d.z + 8, 18); fx.burst(P.x, P.y, [ROUGE, JAUNE, '#ffffff'], 4, { sp: 230, r: 5, up: 60 });
      g.dr[a] = g.dr[g.dr.length - 1]; g.dr.pop(); epave(d, 0, -160); g.n--; sync();
      if (e.u.length > e.n) { let b = 0; for (let i = 1; i < e.u.length; i++) if (e.u[i].z < e.u[b].z) b = i; e.u.splice(b, 1); }
      for (let i = 0; i < 5; i++) { const q = g.dr[(e.k0 * 7 + i * 13) % (g.dr.length || 1)]; if (q) q.vz += 170; }
      snd.pop(e.k0 * 0.5); g.bump = Math.max(g.bump, 0.35);
    }
    if (!g.n) { e.rire = 1; return meurt('Il manquait ' + nf(e.n) + ' drone' + (e.n > 1 ? 's' : '')); }
    if (!e.n) { g.duel = null; env.feat?.(); e.mort = g.t; g.kick = 0.8; pr(e.x, e.z, 30); fx.ring(P.x, P.y, ROUGE, 14, 120, 0.45, 12); fx.burst(P.x, P.y, [ROUGE, '#ffffff', '#ff9aa6'], 26, { sp: 320, r: 6, up: 90 }); fx.freeze(0.05); fx.shake(10); snd.thud(0.35); snd.good(); env.vib(30); }
  }
  function rempart(dt) {
    const w = g.rangs[g.rang - 1 + (g.mur ? 0 : 1)];
    if (!w) return;
    if (!g.mur && w.z - g.z < g.R * 0.8 + 14) { g.mur = w; w.c = 0; for (const i of [1, 2]) if (Math.abs(w.cx[i] - g.x) < Math.abs(w.cx[w.c] - g.x)) w.c = i; w.acc = 0; w.base = g.pts; w.debit = w.pv[w.c] / (0.2 + w.i * 0.012); g.rang = w.i; if (w === oct.b) oct.mood = 'effort'; }
    if (!g.mur) return;
    const c = w.c, X = w.cx[c]; g.tx = lerp(g.tx, X, 1 - Math.exp(-dt * 6)); w.acc += dt * w.debit; let k = 0;
    while (w.acc >= 1 && w.pv[c] > 0 && g.n > 0) {
      w.acc--; w.pv[c]--; g.n--; k++;
      if (g.dr.length > g.n || g.dr.length && k === 1) { const a = avant(g.dr), d = g.dr[a]; g.dr[a] = g.dr[g.dr.length - 1]; g.dr.pop(); epave(d, 0, -240); pr(d.x, w.z, 22); fx.burst(P.x, P.y, [w.col, JAUNE, '#ffffff'], 3, { sp: 240, r: 5, up: 50 }); }
    }
    if (k) { sync(); w.sec = 1; snd.pop(w.i + 6 * (1 - w.pv[c] / w.max[c])); g.bump = Math.max(g.bump, 0.3); for (const d of g.dr) if (Math.random() < 0.12) d.vz += 220; }
    g.pts = w.base + Math.floor(20 * w.i * (1 - w.pv[c] / w.max[c]));
    if (w.pv[c] <= 0) {
      g.mur = null; w.mort = g.t; g.kick = 1; brise(X, w.z, 60, w.col, 16, 50); for (const o of [0, 1, 2]) if (o !== c) brise(w.cx[o], w.z, 55, dark(w.col, 0.15), 5, 45);
      snd.thud(0.45); snd.note(w.i + 1, { v: 0.16, d: 0.3 }); snd.note(w.i + 3, { v: 0.1, d: 0.3, at: 0.05 }); fx.shake(Math.min(10, 6 + w.i * 0.35)); fx.freeze(0.045); env.vib(25);
      if (w.don[c]) { g.n += w.don[c]; sync(X, 20); g.bump = 1; snd.good(); pr(X, w.z, 30); fx.ring(P.x, P.y, JAUNE, 14, 120, 0.45, 12); }
      fx.text(200, 205, '+' + nf(20 * w.i), '#ffffff', 24 + w.i, 0.6); saute(g.rangs[w.i]);
      if (w.i === RANGS && g.n) { g.fin = 'gagne'; g.pts += g.n * 10; fx.text(200, 262, '+' + nf(g.n * 10), JAUNE, 50, 1.8); snd.win(); fx.shake(20); env.end(2.2); }
    }
    if (!g.n && !g.fin) meurt('Il manquait ' + nf(w.pv[c]) + ' drone' + (w.pv[c] > 1 ? 's' : ''));
  }
  function saute(w) { oct.a = { x: oct.x, z: oct.z, h: oct.h }; oct.b = w || null; oct.u = 0; oct.mood = 'effort'; }
  const perche = w => ({ x: w.i & 1 ? 200 : -200, z: w.z + 30, h: 92 });   // sur un mât, au bord de la piste, un côté puis l'autre : il ne cache aucun chiffre
  Object.assign(oct, perche(g.rangs[0])); oct.b = g.rangs[0];

  sync(); g.dr.forEach((d, i) => { const [a, b] = place(i, 8); d.x = a; d.z = b; d.a = 1; }); cam();

  function monde(dt) {                                  // tout ce qui bouge, même après la fin
    const n = g.dr.length;
    for (let i = 0; i < n; i++) {
      const d = g.dr[i], [sx, sz] = place(i, n), x = clamp(g.x + sx, -HW + 9, HW - 9);
      d.vx += ((x - d.x) * 150 - d.vx * 17) * dt; d.vz += ((sz - d.z) * 130 - d.vz * 15) * dt; d.x += d.vx * dt; d.z += d.vz * dt; d.a = Math.min(1, d.a + dt * 4);
    }
    let j = 0;
    for (const q of deb) {
      q.t += dt; q.vh -= 1000 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.h += q.vh * dt; q.r += q.vr * dt;
      if (q.h < 6 && q.vh < 0 && Math.abs(q.x) < HW && !q.reb) { q.reb = 1; q.h = 6; q.vh *= -0.45; }
      if (q.t < 1.3 && q.z > g.z - 260) deb[j++] = q;
    }
    deb.length = j;
    if (oct.u < 1) {                                    // Octave rebondit d'un rang à l'autre
      const b = oct.b ? perche(oct.b) : { x: 60, z: FIN + 2600, h: 900 }, u = oct.u = Math.min(1, oct.u + dt / (oct.b ? 0.55 : 1.9));
      oct.x = lerp(oct.a.x, b.x, u); oct.z = lerp(oct.a.z, b.z, u); oct.h = lerp(oct.a.h, b.h, u) + Math.sin(u * Math.PI) * (oct.b ? 150 : 260); oct.r = u * TAU * (oct.b ? 1 : 3);
      if (u === 1 && oct.b) { oct.r = 0; oct.mood = 'grogne'; oct.ec = 1; }
    }
    oct.ec = Math.max(0, (oct.ec || 0) - dt * 4); g.bump = Math.max(0, g.bump - dt * 4.5); g.kick = Math.max(0, g.kick - dt * 1.6);
    for (const l of [g.ev, g.rangs]) for (const e of l) if (e.sec) e.sec = Math.max(0, e.sec - dt * 7);
  }

  /* ---------- Dessin ---------- */
  function dessins() {
    const ell = (c, x, y, a, b, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); }, rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
    const corps = (c, col, omb) => { ell(c, 0, 2, 12, 11.4, dark(omb, 0.5)); ell(c, 0, 1.5, 10.5, 10, omb); c.save(); c.beginPath(); c.ellipse(0, 1.5, 10.5, 10, 0, 0, TAU); c.clip(); ell(c, -1.6, -1.8, 10.4, 9.6, col); ell(c, -4, -5.4, 3.6, 2.2, light(col, 0.6)); c.restore(); };
    const nac = c => { for (const s of [-1, 1]) { rr(c, s * 12.5 - 4.4, -5.2, 8.8, 13.6, 4.4, dark('#b85a1a', 0.45)); rr(c, s * 12.5 - 3.2, -4, 6.4, 11, 3, '#b85a1a'); rr(c, s * 12.5 - 3.2, -4, 6.4, 6, 3, '#ff9a3d'); } };
    const pics = (c, col) => { c.fillStyle = col; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 3, -6); c.lineTo(s * 12.5, -14); c.lineTo(s * 10, -1); c.fill(); c.beginPath(); c.moveTo(s * 8, 0); c.lineTo(s * 15.5, 5); c.lineTo(s * 7, 9); c.fill(); } };
    const roc = (col, n, f) => sprite(80, (c, m) => { c.translate(m, m); const p = i => { const a = i / n * TAU + f, r = 33 * (0.82 + 0.18 * Math.sin(i * 2.4 + f * 5)); return [Math.cos(a) * r, Math.sin(a) * r]; }; c.lineJoin = 'round'; const forme = () => { c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(...p(i)); c.closePath(); }; forme(); c.fillStyle = c.strokeStyle = dark(col, 0.34); c.lineWidth = 8; c.stroke(); c.fill(); c.save(); c.clip(); c.translate(-7, -8); c.fillStyle = col; forme(); c.fill(); ell(c, -10, -12, 11, 7, light(col, 0.3)); ell(c, 10, 6, 6, 5, dark(col, 0.2)); ell(c, -6, 14, 4, 3, dark(col, 0.2)); c.restore(); });
    return {
      dos: sprite(36, (c, m) => { c.translate(m, m); nac(c); corps(c, JAUNE, OCRE); rr(c, -1.5, -6.5, 3, 7, 1.5, OCRE); rr(c, -5, 4.4, 10, 5, 2.5, ENCRE); rr(c, -3.4, 5.6, 6.8, 2.6, 1.3, '#ff7a1a'); }),
      face: sprite(36, (c, m) => { c.translate(m, m); nac(c); corps(c, JAUNE, OCRE); rr(c, -8, -4, 16, 9.5, 4.7, ENCRE); ell(c, -3.4, 0.6, 1.9, 2.7, '#ffffff'); ell(c, 3.4, 0.6, 1.9, 2.7, '#ffffff'); }),
      rouge: sprite(36, (c, m) => { c.translate(m, m); pics(c, dark(ROUGE, 0.4)); corps(c, ROUGE, dark(ROUGE, 0.3)); for (const s of [-1, 1]) { ell(c, s * 4, 0, 3.4, 3.4, '#ffffff'); ell(c, s * 3.4, 0.8, 1.6, 1.6, ENCRE); c.strokeStyle = ENCRE; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(s * 1, -2.4); c.lineTo(s * 8, -5.4); c.stroke(); } rr(c, -4, 6, 8, 2.4, 1.2, ENCRE); }),
      rocs: [roc('#ff9d6b', 9, 0.3), roc('#7d6be0', 7, 1.4), roc('#ffe2a3', 10, 2.6)],
      deco: Array.from({ length: 30 }, (_, i) => ({ k: 'roc', x: (i % 2 ? 1 : -1) * (270 + 560 * (i * 0.618 % 1)), h: -190 + 470 * (i * 0.7548 % 1), z0: 3400 * (i * 0.5698 % 1), w: 26 + 110 * (i * 0.382 % 1) ** 2, i: i * 7 % 3, vr: ((i % 5) - 2) * 0.2 })),
    };
  }
  const poly = (c, col, ...p) => { c.fillStyle = c.strokeStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 3) { pr(p[i], p[i + 1], p[i + 2]); c.lineTo(P.x, P.y); } c.closePath(); c.fill(); };
  function bloc(c, a, b, z, e, h0, h1, col, r = 5) {   // pavé : dessus clair, flanc visible, face avant
    const s = pr(a, z).s; c.lineJoin = 'round'; c.lineWidth = r * s; const m = r / 2, A = a + m, B = b - m, h = h1 - m, l = h0 + m;
    const q = (k, ...p) => { poly(c, k, ...p); c.stroke(); };
    if (a > camX) q(dark(col, 0.42), A, z, l, A, z + e, l, A, z + e, h, A, z, h); else if (b < camX) q(dark(col, 0.42), B, z, l, B, z + e, l, B, z + e, h, B, z, h);
    q(light(col, 0.3), A, z, h, B, z, h, B, z + e, h, A, z + e, h); q(col, A, z, l, B, z, l, B, z, h, A, z, h);
  }
  const bande = (c, a, ha, b, hb, d0, d1, col) => { c.fillStyle = col; c.beginPath(); const n = 22, f = i => camZ + d0 + (d1 - d0) * (i / n) ** 2; for (let i = 0; i <= n; i++) { pr(a, f(i), ha); c.lineTo(P.x, P.y); } for (let i = n; i >= 0; i--) { pr(b, f(i), hb); c.lineTo(P.x, P.y); } c.fill(); };
  const image = (c, im, x, y, w, r, sy = 1) => { c.save(); c.translate(x, y); if (r) c.rotate(r); if (sy !== 1) c.scale(2 - sy, sy); c.drawImage(im, -w / 2, -w / 2, w, w); c.restore(); };
  function plaque(c, x, y, n, col, k) { const s = typeof n === 'number' ? nf(n) : n, w = 22 * k + s.length * 15 * k; c.fillStyle = dark(col, 0.45); c.beginPath(); c.roundRect(x - w / 2, y - 15 * k + 4 * k, w, 30 * k, 15 * k); c.fill(); c.fillStyle = col; c.beginPath(); c.roundRect(x - w / 2, y - 15 * k, w, 30 * k, 15 * k); c.fill(); label(c, s, x, y + k, 21 * k); }

  function ciel(c, t) {
    const { x0, y0, x1, y1 } = view, bg = pal.bg; c.fillStyle = bg; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    const dx = -bend * 0.55 - g.z * 0.004, px = 118 + dx, py = 238, disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
    disc(px, py, 430, mix(bg, '#0b7285', 0.3)); disc(px, py, 320, mix(bg, '#0b7285', 0.62));
    c.fillStyle = '#d9fff2'; for (let i = 0; i < 46; i++) { const x = x0 + ((i * 137.5 + dx * 0.3) % (x1 - x0) + (x1 - x0)) % (x1 - x0), y = y0 + (i * 89.3) % (y1 - y0), r = 0.8 + (i % 4) * 0.45 + 0.4 * Math.sin(t * 2 + i); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    // Grosse planète rayée, avec son anneau
    const R = 176, corail = '#ff8a66', anneau = (a, b) => { c.lineCap = 'butt'; for (const [r, w, col] of [[262, 15, '#ffe2a3'], [240, 9, '#ffc46b']]) { c.strokeStyle = b > 4 ? dark(col, 0.18) : col; c.lineWidth = w; c.beginPath(); c.ellipse(px, py, r, r * 0.23, -0.2, a, b); c.stroke(); } }; anneau(Math.PI, TAU); disc(px, py, R, dark(corail, 0.34));
    c.save(); c.beginPath(); c.arc(px, py, R, 0, TAU); c.clip(); disc(px - 22, py - 24, R * 0.985, corail);
    c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const y = py - 128 + i * 40, o = ((t * (6 + i % 3 * 3) + i * 90) % 520) - 260; c.strokeStyle = i % 2 ? light(corail, 0.28) : dark(corail, 0.1); c.lineWidth = 13 + i % 3 * 6; c.beginPath(); c.moveTo(px + o - 90, y); c.quadraticCurveTo(px + o, y + 12, px + o + 80 + i * 12, y); c.stroke(); }
    c.fillStyle = 'rgba(20,10,46,.2)'; c.beginPath(); c.arc(px, py, R, 0, TAU); c.arc(px - 34, py - 36, R * 1.02, 0, TAU, true); c.fill('evenodd'); c.restore();
    anneau(0, Math.PI);
    const lx = 322 + dx * 0.5, ly = 128; disc(lx, ly, 25, dark(CREME, 0.24)); c.save(); c.beginPath(); c.arc(lx, ly, 25, 0, TAU); c.clip(); disc(lx - 5, ly - 5, 24, CREME); disc(lx - 6, ly + 3, 5, dark(CREME, 0.14)); disc(lx + 6, ly - 9, 3.4, dark(CREME, 0.14)); c.restore();
  }
  function piste(c, t) {
    const d1 = Math.min(5200, FIN + 90 - camZ), d0 = -280, loin = 2900;
    for (const s of [-1, 1]) { bande(c, s * (HW + 30), -12, s * (HW + 66), -46, d0, d1, dark(PISTE, 0.56)); bande(c, s * (HW + 13), 10, s * (HW + 33), -14, d0, d1, dark(PISTE, 0.3)); }
    bande(c, -HW - 2, 0, HW + 2, 0, d0, d1, PISTE);
    const T = 130, k0 = Math.floor((camZ + d0) / T), k1 = Math.floor((camZ + Math.min(d1, loin)) / T);
    for (let k = k1; k >= k0; k--) {
      const a = k * T, b = a + T, f = clamp((camZ + loin - a) / 900, 0, 1);
      if (k & 1) poly(c, mix(PISTE, '#6a5cd6', Math.round(f * 6) / 10), -HW, a, 0, HW, a, 0, HW, b, 0, -HW, b, 0);
      if (f > 0.3 && a < L - 60) { const j = mix(PISTE, '#8f83f0', Math.round(f * 5) / 10); if (k % 3 === 0) poly(c, j, -34, a + 30, 0, 0, a + 78, 0, 34, a + 30, 0, 34, a + 56, 0, 0, a + 104, 0, -34, a + 56, 0); else for (const x of [-52, 50]) poly(c, j, x, a + 34, 0, x + 3, a + 34, 0, x + 3, a + 96, 0, x, a + 96, 0); }
      for (const s of [-1, 1]) {
        const col = k & 1 ? CREME : '#ff7a59'; poly(c, dark(col, 0.32), s * HW, a, 0, s * HW, b, 0, s * HW, b, 11, s * HW, a, 11); poly(c, col, s * HW, a, 11, s * (HW + 14), a, 11, s * (HW + 14), b, 11, s * HW, b, 11);
        if (!(k & 3)) { pr(s * (HW + 48), a + 40, -28); const q = P.s; c.fillStyle = dark('#ffb03a', 0.3); c.beginPath(); c.ellipse(P.x, P.y + 4 * q, 15 * q, 11 * q, 0, 0, TAU); c.fill(); c.fillStyle = '#ffb03a'; c.beginPath(); c.ellipse(P.x, P.y, 15 * q, 10 * q, 0, 0, TAU); c.fill(); c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(P.x, P.y, 7 * q, 4.6 * q, 0, 0, TAU); c.fill(); }
      }
    }
    if (d1 > loin) for (const s of [-1, 1]) bande(c, s * HW, 8, s * (HW + 14), 8, loin, d1, mix(CREME, '#ff7a59', 0.5));
    if (L - camZ < 2900 && L > camZ - 200) for (let r = 0; r < 2; r++) for (let i = 0; i < 10; i++) poly(c, (i + r) & 1 ? ENCRE : '#ffffff', -HW + i * 30, L + r * 26, 0, -HW + i * 30 + 30, L + r * 26, 0, -HW + i * 30 + 30, L + r * 26 + 26, 0, -HW + i * 30, L + r * 26 + 26, 0);
  }
  const naît = z => { const u = clamp((camZ + 2700 - z) / 380, 0, 1); return u <= 0 ? 0 : u < 1 ? back(u) : 1; };

  // Bon portail : arche de station, crème, lampes qui courent. Mauvais : une gueule d'encre, dents en haut et en bas.
  function dPorte(c, e, t) {
    const a = e.fait ? 1 - (g.t - e.fait) / 0.22 : 1, k = naît(e.z); if (a <= 0 || !k) return;
    const z = e.z;
    for (const i of [0, 1]) {
      const o = e.o[i], ok = bon(o), [x0, x1] = bords(e, i), up = e.fait ? (i === e.pris ? 1 : -1) * (1 - a) * 40 : 0, h0 = 50 * k + up, m = (x0 + x1) / 2, w = (x1 - x0) / 2;
      const arc = (q, H, bas) => { const l = []; for (let j = 0; j <= 14; j++) { const u = Math.PI * j / 14, C = Math.cos(u), S = Math.sin(u); l.push(m - Math.sign(C) * Math.abs(C) ** 0.55 * (w - q), z, bas + S ** 0.7 * H * k); } return l; };
      c.globalAlpha = a * (ok ? 0.3 : 0.5); poly(c, ok ? '#fff0b8' : '#1d0a40', x0 + 6, z, 0, x1 - 6, z, 0, x1 - 6, z, h0, x0 + 6, z, h0); c.globalAlpha = a; c.lineJoin = 'round';
      if (ok) {
        for (const x of [x0, x1 - 12]) { bloc(c, x, x + 12, z, 12, 0, h0 + 6, CREME, 4); bloc(c, x - 2, x + 14, z - 1, 14, 0, 9, '#ff7a59', 3); }
        pr(m, z); c.lineWidth = 5 * P.s; const s = P.s;
        poly(c, dark(CREME, 0.42), x0, z, h0 - 6, ...arc(0, 74, h0 - 6), x1, z, h0 - 6); c.stroke(); poly(c, CREME, x0, z, h0, ...arc(0, 74, h0), x1, z, h0); c.stroke();
        poly(c, dark(AMBRE, 0.36), ...arc(12, 56, h0 + 5)); poly(c, AMBRE, ...arc(12, 53, h0 + 5));
        for (let j = 1; j < 8; j++) { const l = arc(5.5, 67, h0), q = j * 2 - 1; pr(l[q * 3], z, l[q * 3 + 2]); c.fillStyle = (Math.floor(t * 7) + j) % 4 ? '#ff7a59' : '#ffffff'; c.beginPath(); c.arc(P.x, P.y, 3.1 * s, 0, TAU); c.fill(); }
      } else {
        const nd = e.mob ? 5 : 6, l = w * 2 / nd, corps = d => [x0, z, h0 - 4 + d, x0 + 1, z, h0 + 44 * k + d, x0 + 12, z, h0 + 58 * k + d, m, z, h0 + 52 * k + d, x1 - 12, z, h0 + 58 * k + d, x1 - 1, z, h0 + 44 * k + d, x1, z, h0 - 4 + d];
        for (const x of [x0, x1 - 11]) bloc(c, x, x + 11, z, 12, 0, h0 + 4, GUEULE, 4);
        for (let j = 0; j < nd; j++) { const X = x0 + j * l; poly(c, CREME, X + 1, z, h0, X + l - 1, z, h0, X + l / 2, z, h0 - 21 * k); poly(c, dark(CREME, 0.25), X + l * 0.55, z, h0, X + l - 1, z, h0, X + l / 2, z, h0 - 21 * k); poly(c, CREME, X + 4, z, 0, X + l - 4, z, 0, X + l / 2, z, 13 * k); }
        pr(m, z); c.lineWidth = 8 * P.s; const s = P.s; poly(c, VIF, ...corps(3)); c.stroke(); c.lineWidth = 3 * s; poly(c, GUEULE, ...corps(0)); c.stroke();
        for (const q of [-1, 1]) { pr(m + q * w * 0.5, z, h0 + 62 * k); const X = P.x, Y = P.y; c.fillStyle = VIF; c.beginPath(); c.arc(X, Y, 14 * s, 0, TAU); c.fill(); c.fillStyle = CREME; c.beginPath(); c.arc(X, Y, 10 * s, 0, TAU); c.fill(); c.fillStyle = ENCRE; c.beginPath(); c.arc(X + clamp((g.x - m) * 0.03, -3, 3) * s, Y + 3 * s, 4.6 * s, 0, TAU); c.fill(); c.strokeStyle = GUEULE; c.lineWidth = 6 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(X - q * 11 * s, Y - 3 * s); c.lineTo(X + q * 11 * s, Y - 11 * s); c.stroke(); }
      }
      const T = ecrit(o); pr(m, z, h0 + (ok ? 29 : 24) * k); label(c, T, P.x, P.y, Math.round(Math.max(e.z - camZ < 1500 ? 14 : 0, Math.min(43, (x1 - x0 - (ok ? 30 : 16)) / (0.78 * T.length)) * P.s) * Math.min(1, k)));
    }
    c.globalAlpha = 1;
  }
  function dScie(c, e, t) {
    if (e.mort) return; const k = naît(e.z), x = px(e); if (!k) return;
    poly(c, dark(PISTE, 0.6), e.x0 - e.amp - 12, e.z - 5, 0.5, e.x0 + e.amp + 12, e.z - 5, 0.5, e.x0 + e.amp + 12, e.z + 5, 0.5, e.x0 - e.amp - 12, e.z + 5, 0.5);
    pr(x, e.z, 0); const s = P.s * k, X = P.x + (e.sec || 0) * 3 * Math.sin(t * 90), Y = P.y, r = e.r + 4; c.save(); c.beginPath(); c.rect(X - 60 * s, Y - 90 * s, 120 * s, 90 * s); c.clip(); c.translate(X, Y - 16 * s); c.scale(s, s);
    const dents = (ox, oy, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + t * 9 * Math.sign(e.w), R = i & 1 ? r - 9 : r; c.lineTo(ox + Math.cos(a) * R, oy + Math.sin(a) * R); } c.closePath(); c.fill(); };
    dents(4, 3, dark(ACIER, 0.55)); dents(0, 0, ACIER); c.fillStyle = dark(ACIER, 0.16); c.beginPath(); c.arc(0, 0, r - 13, 0, TAU); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, r - 15, 3.4, 4.9); c.lineTo(0, 0); c.fill();
    c.fillStyle = dark(ROUGE, 0.3); c.beginPath(); c.arc(1.5, 1.5, 11, 0, TAU); c.fill(); c.fillStyle = ROUGE; c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.fill(); c.fillStyle = CREME; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill(); c.restore();
  }
  function dMur(c, e, t) {
    if (e.mort) return; const k = naît(e.z); if (!k) return; const h = 42 * k, sh = (e.sec || 0) * 3 * Math.sin(t * 80), a = e.a + sh, b = e.b + sh, n = Math.max(2, Math.round((b - a) / 28)), w = (b - a) / n;
    bloc(c, a, b, e.z - 10, 22, 0, h, ROUGE);
    for (let i = 0; i < n; i++) { const x = a + i * w; poly(c, '#ffffff', x + w * 0.1, e.z - 11, 5, x + w * 0.42, e.z - 11, 5, x + w * 0.9, e.z - 11, h - 5, x + w * 0.58, e.z - 11, h - 5); }
    for (let i = 0; i < n; i++) { const x = a + (i + 0.5) * w; poly(c, dark(ACIER, 0.35), x - 8, e.z, h, x + 8, e.z, h, x, e.z, h + 20 * k); poly(c, ACIER, x - 8, e.z, h, x + 2, e.z, h, x, e.z, h + 20 * k); }
  }
  function dBarre(c, e, t) {
    if (e.mort) return; const k = naît(e.z); if (!k) return; const a = pa(e), C = Math.cos(a), S = Math.sin(a), n = 6;
    const bras = () => { for (let i = 0; i < n * 2; i++) { const j = S > 0 ? n * 2 - 1 - i : i, u0 = -e.lg + j * e.lg / n, u1 = u0 + e.lg / n, col = j & 1 ? '#ffffff' : ROUGE; for (const [h, q] of [[10, dark(col, 0.42)], [17, col]]) { pr(e.x + C * u0, e.z + S * u0, h * k); const x = P.x, y = P.y; pr(e.x + C * u1, e.z + S * u1, h * k); c.strokeStyle = q; c.lineWidth = 13 * P.s; c.lineCap = i === 0 || i === n * 2 - 1 ? 'round' : 'butt'; c.beginPath(); c.moveTo(x, y); c.lineTo(P.x, P.y); c.stroke(); } } };
    bras(); pr(e.x, e.z); const s = P.s * k, X = P.x, Y = P.y; c.fillStyle = '#b85a1a'; c.beginPath(); c.roundRect(X - 13 * s, Y - 30 * s, 26 * s, 34 * s, 9 * s); c.fill(); c.fillStyle = '#ff9a3d'; c.beginPath(); c.ellipse(X, Y - 28 * s, 13 * s, 9 * s, 0, 0, TAU); c.fill(); c.fillStyle = CREME; c.beginPath(); c.ellipse(X - 2 * s, Y - 30 * s, 5 * s, 3 * s, 0, 0, TAU); c.fill();
  }
  function dRang(c, e, t) {
    if (e.mort) return; const k = naît(e.z), d = e.z - camZ; if (!k) return;
    if (e === oct.b) for (let i = 0; i < 5; i++) { const m = perche(e), h = (m.h + 40) / 5 * k; bloc(c, m.x - 6, m.x + 6, m.z, 10, i * h - 40, (i + 1) * h - 40, i & 1 ? CREME : '#ff5d73', 2); }
    const [v, f] = e.ech || [], dz = e.ech ? Math.sin((e.gl || 0) * Math.PI) * 24 : 0;
    for (const i of [0, 2, 1].sort((a, b) => (a === v) - (b === v))) {
      const p = 1 - e.pv[i] / e.max[i], sh = i === e.c ? (e.sec || 0) * 4 * Math.sin(t * 90) : 0, a = e.cx[i] - 48 + sh, b = a + 96, h = (54 - p * 12) * k, fort = e.max[i] === Math.max(...e.max), z = e.z + p * 14 + (i === f ? dz : i === v ? -dz : 0), col = e.ech && (i === v || i === f) ? light(e.col, 0.22) : e.col;
      bloc(c, a, b, z, 26, 0, h, i === e.c ? light(col, Math.round((e.sec || 0) * 5) / 10) : col, 7);
      for (const q of fort ? [0, 1, 2, 3] : [0, 3]) bloc(c, a + 3 + q * 23.5, a + 20 + q * 23.5, z + 3, 18, h, h + (fort ? 13 : 8) * k, col, 4);
      if (p > 0.15) { c.strokeStyle = dark(e.col, 0.6); c.lineJoin = 'round'; for (let j = 0; j < 1 + p * 4; j++) { c.beginPath(); for (let q = 0; q < 4; q++) { pr(a + 14 + j * 19 + (q & 1) * 9, z - 1, h * (1 - q * 0.3) - 3); c.lineTo(P.x, P.y); } c.lineWidth = 3 * P.s; c.stroke(); } }
      if (d < 1000) { const T = nf(Math.max(0, e.pv[i])); pr((a + b) / 2, z, h / 2 + 2); label(c, T, P.x, P.y, Math.round(Math.max(13, Math.min(34, 88 / (0.8 * T.length)) * P.s))); }
      if (e.don[i] && d < 1250) { pr((a + b) / 2, z, h + 21); plaque(c, P.x, P.y, '+' + nf(e.don[i]), AMBRE, Math.max(0.5, 0.95 * P.s)); }
    }
  }
  function dEsc(c, e, t) {
    const k = naît(e.z); if (!k || !e.u?.length) return; const u = e.u, gai = e.rire; let top = 1e9;
    c.fillStyle = 'rgba(20,10,46,.34)'; c.beginPath(); for (const q of u) { pr(e.x + q.x, e.z + q.z); c.moveTo(P.x + 10 * P.s, P.y); c.ellipse(P.x, P.y, 10 * P.s, 5 * P.s, 0, 0, TAU); } c.fill();
    u.sort((a, b) => b.z - a.z);
    for (const q of u) { const b = Math.abs(Math.sin(t * (gai ? 9 : 5) + q.ph)); pr(e.x + q.x, e.z + q.z, (12 + b * (gai ? 26 : 6)) * k); image(c, spr.rouge, P.x, P.y, 36 * P.s * k, Math.sin(t * 5 + q.ph) * 0.12); top = Math.min(top, P.y - 16 * P.s); }
    pr(e.x, e.z); if (e.n > 0) plaque(c, P.x, top - 20 * Math.max(0.6, P.s), e.n, ROUGE, clamp(P.s * 1.15, 0.62, 1.2) * Math.min(1, k));
  }
  function dessine(c, e, t) {
    switch (e.k) {
      case 'porte': return dPorte(c, e, t); case 'scie': return dScie(c, e, t); case 'mur': return dMur(c, e, t); case 'barre': return dBarre(c, e, t); case 'esc': return dEsc(c, e, t); case 'rang': return dRang(c, e, t);
      case 'roc': pr(e.x, e.z, e.h); if (P.x > view.x0 - 90 && P.x < view.x1 + 90) image(c, spr.rocs[e.i], P.x, P.y, e.w * P.s * clamp((camZ + 3300 - e.z) / 500, 0, 1), t * e.vr + e.i); return;
      case 'deb': pr(e.x, e.z, e.h); if (e.q) { const w = e.w * P.s * (1 - Math.max(0, e.t - 0.8) * 2); if (w > 0) { c.save(); c.translate(P.x, P.y); c.rotate(e.r); c.fillStyle = dark(e.col, 0.35); c.beginPath(); c.roundRect(-w / 2, -w / 2, w, w, w * 0.22); c.fill(); c.fillStyle = light(e.col, 0.15); c.beginPath(); c.roundRect(-w / 2, -w / 2, w * 0.76, w * 0.76, w * 0.2); c.fill(); c.restore(); } } else image(c, spr.dos, P.x, P.y, 30 * P.s * clamp((1.3 - e.t) * 3, 0, 1), e.r); return;
      case 'oct': pr(e.x, e.z, e.h); { const s = 0.78 * P.s * naît(e.z), q = 1 - (e.ec || 0) * 0.25 * Math.sin((e.ec || 0) * 9), rit = g.fin === 'rempart' ? Math.abs(Math.sin(t * 9)) * 16 : 0; if (s < 0.02) return; c.save(); c.translate(P.x, P.y - (44 + rit) * s); c.rotate(e.r); c.scale(s * (2 - q), s * q); octave(c, { mood: e.mood, t, col: '#ff5d73', look: clamp((g.x - e.x) / 100, -1, 1) }); c.restore(); } return;
      case 'ami': { const b = Math.abs(Math.sin(t * 4 + e.ph)), n = e.v, k = naît(e.z); for (let i = n - 1; i >= 0; i--) { pr(e.x + (n === 1 ? 0 : n === 2 ? (i ? 9 : -9) : [0, -12, 12][i]), e.z + (i ? 8 : -4), 15 + b * 7); image(c, spr.face, P.x, P.y, 33 * P.s * k, Math.sin(t * 4 + e.ph) * 0.16, 1 - (1 - b) * 0.08); } return; }
      case 'dr': { const d = e.d; pr(d.x, e.z, 17 + (g.fin === 'gagne' ? Math.abs(Math.sin(t * 6 + d.ph)) * 30 : Math.sin(t * 7 + d.ph) * 2.6) + tas * Math.max(0, 1 - ((d.x - g.x) ** 2 + d.z * d.z) / (g.R * g.R))); const a = d.a <= 0 ? 0 : d.a < 1 ? back(d.a) : 1; image(c, spr.dos, P.x, P.y, 33 * P.s * a, clamp(d.vx * 0.0028, -0.6, 0.6), 1 + clamp(d.vz * 0.0012, -0.18, 0.18)); }
    }
  }
  let tas = 0;                                          // au-delà de 110, l'essaim s'empile
  function rendu(c, t) {
    tas += (clamp(Math.log2(Math.max(1, g.n) / VUS), 0, 3) * 17 - tas) * 0.12;
    ciel(c, t); file.length = 0;
    for (const r of spr.deco) { r.z = camZ - 200 + ((r.z0 - camZ) % 3400 + 3400) % 3400; file.push(r); }
    file.sort((a, b) => b.z - a.z); for (const r of file) if (r.h < 0) dessine(c, r, t);          // débris sous la piste
    piste(c, t);
    let j = 0; for (const r of file) if (r.h >= 0) file[j++] = r; file.length = j;
    for (const e of g.ev) if (e.z > camZ - 150 && e.z < camZ + 2700) file.push(e);
    for (const e of g.rangs) if (e.z > camZ - 150 && e.z < camZ + 2700) file.push(e);
    // Ombres et marques au sol, d'un seul tracé
    c.fillStyle = 'rgba(20,10,46,.34)'; c.beginPath(); const om = (x, z, r) => { pr(x, z); c.moveTo(P.x + r * P.s, P.y); c.ellipse(P.x, P.y, r * P.s, r * 0.5 * P.s, 0, 0, TAU); };
    for (const d of g.dr) om(d.x + 3, g.z + d.z, 11); c.fill();
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,243,196,.75)'; c.beginPath();
    for (const a of g.amis) if (!a.pris && a.z > camZ - 120 && a.z < camZ + 2500) { om(a.x, a.z, a.v > 1 ? 21 : 15); a.k = 'ami'; file.push(a); } c.stroke();
    for (const e of g.ev) if (e.k === 'barre' && !e.mort && Math.abs(e.z - camZ - 1100) < 1500) { pr(e.x, e.z); c.fillStyle = 'rgba(20,10,46,.22)'; c.beginPath(); c.ellipse(P.x, P.y, e.lg * P.s, e.lg * P.s * P.s * CAM / D, 0, 0, TAU); c.fill(); }
    g.dr.forEach((d, i) => { const q = jetons[i]; q.d = d; q.z = g.z + d.z; file.push(q); });
    for (const d of deb) file.push(d);
    if (oct.z > camZ - 100 && oct.z < camZ + 3600 && camZ + 2700 > g.rangs[0].z) { oct.k = 'oct'; file.push(oct); }
    file.sort((a, b) => b.z - a.z); for (const e of file) dessine(c, e, t);
    if (g.v > 200) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const z = camZ - 200 + ((i * 311 - g.z * 0.9) % 1500 + 1500) % 1500, x = (i % 2 ? 1 : -1) * (215 + i * 23), h = 30 + (i * 67 % 170); pr(x, z, h); const X = P.x, Y = P.y; pr(x, z + 40 + g.v * 0.22 + g.kick * 90, h); c.lineWidth = 2.6 * P.s; c.beginPath(); c.moveTo(X, Y); c.lineTo(P.x, P.y); c.stroke(); } }
    if (g.n > 0) { pr(g.x, g.z - g.R * 0.92, 0); plaque(c, P.x, P.y + 14, g.n, '#ff8a00', 1.02 * (1 + ease(g.bump) * 0.28)); }
  }

  return {
    g, hint: [200, 522],
    down(x) { lastX = x; }, up() {},
    move(x) { if (!g.fin) g.tx += (x - lastX) * (g.duel || g.mur ? 0.4 : 1.3); lastX = x; },
    update(dt) {
      g.t += dt; const lim = HW - Math.min(g.R, 30), stop = g.duel || g.mur || (g.fin && g.fin !== 'gagne');
      g.tx = clamp(g.tx, -lim, lim); const x0 = g.x; g.x += (g.tx - g.x) * (1 - Math.exp(-dt * 15)); g.vx = lerp(g.vx, (g.x - x0) / dt, 0.12);
      const vmax = g.rang || g.z > L ? lerp(440, 560, Math.min(1, g.rang / 12)) : lerp(268, 350, g.z / L);
      g.v += ((stop ? 0 : vmax + g.kick * 90) - g.v) * (1 - Math.exp(-dt * (stop ? 14 : 4))); g.z = Math.min(FIN + 60, g.z + g.v * dt); cam();
      if (g.fin) return monde(dt);
      recrute(); if (g.duel) duel(g.duel, dt);
      for (const e of g.ev) {
        if (e.z > g.z + 900) break; if (e.passe) continue;
        if (e.k === 'porte') { if (e.z <= g.z) { e.passe = 1; porte(e); } continue; }
        if (e.k === 'esc') {
          if (e.mort) { e.passe = 1; continue; }
          if (e !== g.duel) { e.z -= 45 * dt; const dx = e.large ? 0 : e.x - g.x; if (!g.duel && e.z - g.z > -e.R && Math.hypot(dx, e.z - g.z) < g.R + e.R - 5) { g.duel = e; e.debit = Math.max(30, Math.min(g.n, e.n) / 0.95); g.perte = true; snd.thud(0.3); fx.shake(8); fx.freeze(0.03); env.vib(20); } }
          else e.z += (g.z + g.R + e.R * 0.75 - e.z) * (1 - Math.exp(-dt * 10));
        } else obstacle(e);
        if (g.fin) return;
        if (e.z < g.z - 80) {
          e.passe = 1; if (e.k === 'esc' && e.large || g.ev.some(o => o !== e && !o.passe && o.k !== 'porte' && o.z < e.z + 300)) continue;
          if (g.perte) g.serie = 0; else if (!e.risque || e.risque * g.x > 0) { g.serie++; const b = 10 * g.serie; g.pts += b; texte(g.x, g.z + 40, 90, 'Intact +' + b, '#ffffff', 22); snd.note(6 + g.serie, { v: 0.12 }); snd.note(8 + g.serie, { v: 0.1, at: 0.07 }); }
          g.perte = false;
        }
      }
      for (const a of g.amis) {
        if (a.z > g.z + 90) break; if (a.pris || a.z < g.z - 40) continue;
        if (Math.abs(a.z - g.z) < g.R * 0.7 + 12 && Math.abs(a.x - g.x) < Math.min(g.R, 36) + 13) {
          a.pris = 1; g.file = g.t - (g.der || 0) < 1.1 ? g.file + 1 : 0; g.der = g.t; g.n += a.v; g.pts += 2 * a.v; sync(a.x, a.z - g.z); g.bump = Math.max(g.bump, 0.7);
          const d = g.dr[g.dr.length - 1]; if (g.n <= VUS) { d.x = a.x; d.z = a.z - g.z; d.a = 0.7; } snd.pop(3 + g.file * 2); pr(a.x, a.z, 20); fx.burst(P.x, P.y, [JAUNE, '#ffffff'], 6, { sp: 150, up: 60 });
        }
      }
      if (g.z > L && !g.arrive) { g.arrive = 1; const b = g.n * 3; g.pts += b; g.kick = 1; tais(); fx.text(200, 190, '+' + nf(b), JAUNE, 46, 0.9); snd.good(); snd.thud(0.25); pr(g.x, g.z, 30); fx.ring(P.x, P.y, JAUNE, 20, 190, 0.6, 14); fx.burst(P.x, P.y, TONS, 36, { sp: 380, r: 6, up: 160 }); fx.shake(6); }
      for (const w of g.rangs) if (w.ech && !w.mort && w !== g.mur) { const u = clamp(0.5 + Math.sin(g.t * 2.1 + w.ph) * 0.95, 0, 1), k = u * u * (3 - 2 * u), [a, b] = w.ech; w.gl = k; w.cx[a] = lerp(a - 1, b - 1, k) * 100; w.cx[b] = lerp(b - 1, a - 1, k) * 100; }
      if (g.arrive) rempart(dt);
      env.side(g.arrive ? 'Mur ' + Math.max(1, g.rang) : Math.floor(g.z / L * 100) + ' %'); total(); monde(dt);
    },
    draw(c, t) { spr ||= dessins(); cam(); rendu(c, t); },
  };
}
