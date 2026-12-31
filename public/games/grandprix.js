// Grand Prix : la monoplace de Pépin suit la piste et accélère toute seule. On appuie pour freiner, on relâche pour repartir.
// Tout est vitesse : freiner tard et juste donne le turbo, trop tard c'est le gravier, trop tôt on se traîne. Le chrono se recharge à chaque secteur, de moins en moins.
// Monde : la voiture n'a qu'une abscisse `s` le long de la piste ; le tracé (x, y) ne sert qu'au dessin. 10 px = 1 m.
import { W, H, TAU, rng as graine, clamp, lerp, back, light, dark, mix, label, sprite, cyl } from '../core.js';
import { pepin, octave } from '../perso.js';

export const DEB = 640; const DS = 6, M = 10;                                            // ligne de départ ; un point de tracé tous les DS px
// Réglages mesurés au robot (test/bots/grandprix-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = {
  gaz: 560, vmax: 900, frein: 860, pas: 70,                                                   // moteur, freins, allure la plus lente
  pluie: 0.54, lat: 1.7, bord: 40, scrub: 320,                                                 // freins mouillés, dérive au large, bord de piste
  turbo: 1.2, tv: 0.16, td: 1.5, elan: 0.12, ev: 0.2,                                          // turbo après un freinage parfait, élan de la série
  aspi: 0.13, tot: 0.055, tard: 0.075, grav: 1.4, vgrav: 60,                                      // aspiration ; fenêtre parfaite (s d'avance, s de retard) ; gravier
  panneau: 105, boite: 88, file: 660, pile: 24, oct: 370, octl: 1000,                                                   // case du stand, file d'attente des rivales, voiture de sécurité
  temps: [1.58, 1.07, 0.99, 0.95, 0.93, 0.92, 0.92, 0.92, 0.91, 0.9, 0.85, 0.7, 0.5],              // secondes offertes par secteur, en part du temps idéal
};
export const VIRAGES = { epingle: { r: 125, v: 250, n: 3 }, virage: { r: 185, v: 400, n: 2 }, chicane: { r: 165, v: 440, n: 2 }, serre: { r: 135, v: 320, n: 1 }, courbe: { r: 560, n: 0 } };                                   // n : panneau où freiner, à allure normale

/* ---------- Le circuit du jour : tiré d'avance. Le cap reste entre -85 et 85 degrés, donc la piste ne se croise jamais ---------- */
const SECTEURS = [
  { k: 'depart', l: ['virage', 'epingle', 'courbe', 'virage'] },
  { k: 'stand', l: ['stand', 'epingle', 'chicane', 'virage'] },
  { k: 'pluie', l: ['epingle', 'virage', 'courbe', 'epingle'] },
  { k: 'octave', l: ['octave', 'virage', 'chicane', 'epingle'] },
  { k: 'huile', l: ['virage', 'epingle*', 'courbe', 'virage*', 'epingle'] },
];
export function circuit(r, sans = '') {
  const pts = [], virages = [], courbes = [], secteurs = [], huiles = [], mouille = [], rivaux = []; let x = 0, y = 0, h = 0, stand = null; const stands = [], octaves = [];
  const S = () => pts.length * DS, trace = (len, k) => { for (let n = Math.round(len / DS); n > 0; n--) { pts.push({ x, y, h, k }); h += k * DS; x += Math.sin(h) * DS; y += Math.cos(h) * DS; } };
  const deg = Math.PI / 180, arc = (genre, a, ex = {}) => {
    const T = VIRAGES[genre], d = Math.sign(a), s0 = S(); trace(Math.abs(a) * T.r, d / T.r); const s1 = S();
    if (!T.v) return courbes.push({ genre, d, a, s0, s1, n: 0 });                                // à fond : le piège, c'est d'y freiner
    virages.push({ i: virages.length, genre, d, a, s0, s1, corde: s0 + (s1 - s0) * 0.45, v: T.v, n: T.n, sec: secteurs.length, ...ex });
  };
  const libre = a => Math.abs(h + a) < 82 * deg;
  function pose(k) {
    const huile = k.endsWith('*'); k = k.replace('*', ''); const vers = h > 0 ? -1 : 1;
    if (k === 'epingle' && Math.abs(h) < 34 * deg) k = 'virage';
    if (k === 'epingle') { trace(r.range(430, 760), 0); arc(k, vers * (Math.abs(h) + r.range(62, 80) * deg)); }
    else if (k === 'virage') { trace(r.range(330, 640), 0); let a = r.range(58, 84) * deg * r.pick([-1, 1]); if (!libre(a)) a = -a; if (!libre(a)) a = vers * (Math.abs(h) + 12 * deg); arc(k, a); }
    else if (k === 'chicane') { trace(r.range(420, 700), 0); const a = r.range(38, 46) * deg; arc(k, vers * a); trace(130, 0); arc('serre', -vers * a, { suite: 1 }); }
    else if (k === 'courbe') { trace(r.range(130, 260), 0); arc(k, vers * r.range(20, 32) * deg); }
    else if (k === 'stand') { trace(r.range(640, 760), 0); stands.push({ s: S(), sec: secteurs.length }); trace(260, 0); }
    else if (k === 'octave') { trace(560, 0); const s = S(); trace(P.octl * 0.3, 0); trace(P.octl * 0.35, vers / 1100); trace(P.octl * 0.35, -vers / 1100); octaves.push({ s, f: S(), x: s, v: 0 }); trace(120, 0); }
    if (huile && sans !== 'huile') { const v = virages.at(-1); v.huile = 1; huiles.push({ s0: v.s0 - 175, s1: v.s0 - 85, d: r.range(-14, 14) }); }
  }
  trace(DEB + 470, 0); const milieu = r.shuffle([1, 2, 3, 4]);
  for (let n = 0; n < 15; n++) {
    const T = n < 5 ? SECTEURS[n] : SECTEURS[milieu[(n - 5) % 4]], s0 = S(), l = n < 5 ? T.l : [T.l[0], ...r.shuffle(T.l.slice(1))];
    for (const k of l) if (k !== sans) pose(k); trace(170, 0);
    if ((T.k === 'pluie' || n > 7 && n % 3 === 2) && sans !== 'pluie') mouille.push({ s0: s0 + 60, s1: S() });
    if (sans !== 'rivaux') for (let i = 0, q = stands.at(-1); i < 2; i++) { let s = s0 + 620 + i * (S() - s0) * 0.45 + r.range(0, 260); if (q && Math.abs(s - q.s) < 250) s = q.s + 250; rivaux.push({ s, c: r.int(0, 3), al: r.range(0.8, 0.88), vm: r.range(560, 640) }); }
    secteurs.push({ n, k: T.k, s0, s1: S() });
  }
  if (sans !== 'rivaux') [110, 200, 290].forEach((s, i) => rivaux.unshift({ s: DEB + s, c: i, al: 0.82, vm: 520 + i * 35, grille: 1 }));
  trace(3000, 0);
  // Plafond de vitesse en chaque point : tout ce qui permet encore de freiner à temps. Se remonte depuis la fin.
  const n = pts.length, plafond = new Float32Array(n).fill(2000), meute = new Float32Array(n), g = { pts, virages, courbes, secteurs, stands, octaves, huiles, mouille, rivaux, plafond, meute, long: n * DS };
  for (const v of virages) for (let i = Math.round(v.s0 / DS); i * DS < v.corde; i++) plafond[i] = v.v;
  const remonte = l => { for (let i = n - 2; i >= 0; i--) { const s = i * DS, a = huiles.some(q => s > q.s0 && s < q.s1) ? 0 : P.frein * (mouille.some(m => s > m.s0 && s < m.s1) ? P.pluie : 1); l[i] = Math.min(l[i], Math.sqrt(l[i + 1] ** 2 + 2 * a * DS)); } };
  meute.set(plafond); remonte(meute);                            // les rivaux, eux, ne s'arrêtent pas au stand
  for (const p of stands) plafond[Math.round(p.s / DS)] = 0; remonte(plafond);
  for (const p of stands) for (let i = Math.round(p.s / DS) - 1, s = 0; s < 3; s++, i--) plafond[i] = Math.max(plafond[i], 60);
  return g;
}
export const maxi = (C, s) => C.plafond[clamp(Math.round(s / DS), 0, C.plafond.length - 1)];

/* ---------- La conduite : pure, partagée par le jeu, les robots et le temps idéal ---------- */
export const neuve = C => ({ s: DEB, v: 0, t: 0, iv: 0, ip: 0, io: 0, off: 0, turbo: 0.8, elan: 0, aspi: 0, grav: 0, service: 0, course: 0, vrille: 0, patine: 0, serie: 0, presse: null, charge: 0, dep: 0, rivaux: C.rivaux.map(r => ({ ...r, v: 0 })), octs: C.octaves.map(o => ({ ...o })), dit: [] });
export const mouillee = (C, s) => C.mouille.some(m => s > m.s0 && s < m.s1);
export const suivant = (C, e) => C.virages[e.iv];
// Avance sur le point de freinage idéal, en secondes : positive tant qu'il est trop tôt.
export function avance(C, e) { let s = e.s; const fin = e.s + 900; while (s < fin && maxi(C, s) > e.v) s += DS; return (s - e.s) / Math.max(120, e.v); }
export function pas(C, e, dt, appui) {
  const dit = (k, o) => e.dit.push([k, o]); e.t += dt;
  const vi = C.virages[e.iv], st = C.stands[e.ip], oc = e.octs[e.io];
  if (e.service > 0) { if ((e.service -= dt) <= 0) { e.ip++; e.turbo = Math.max(e.turbo, 0.7 + 0.5 * e.note); e.presse = null; dit('reparti', e.note); } return; }
  const dans = vi && e.s >= vi.s0, avant = dans && e.s < vi.corde, eau = mouillee(C, e.s), hu = C.huiles.some(q => e.s > q.s0 && e.s < q.s1), auStand = st && e.s > st.s - 560;
  const frein = appui && e.course <= 0;
  // Aspiration : juste derrière un rival, en ligne droite
  let asp = 0; for (const r of e.rivaux) { const d = r.s - e.s; if (d > 24 && d < 250 && !dans) asp = 1; }
  e.aspi += (asp - e.aspi) * dt * (asp ? 3 : 1.6); e.turbo = Math.max(0, e.turbo - dt / P.td);
  const vm = P.vmax * (1 + P.tv * Math.min(1, e.turbo * 1.6) + P.ev * e.elan + P.aspi * e.aspi), ac = P.gaz * (1 + P.turbo * e.turbo + 0.5 * e.aspi) * (1 - e.v / vm) * (1 - 0.75 * clamp(e.off / P.bord, 0, 1));
  if (e.grav > 0) { e.v += (P.vgrav - e.v) * (1 - Math.exp(-dt * 5)); e.off += (88 - e.off) * dt * 5; if ((e.grav -= dt) <= 0) dit('sorti'); }
  else if (e.vrille > 0) { e.v += (150 - e.v) * dt * 2.6; e.vrille -= dt; }
  else if (e.course > 0) { e.v += (170 - e.v) * dt * 6; if ((e.course -= dt) <= 0) { e.ip++; dit('merci'); } }
  else {
    if (frein && hu) { e.patine += dt; if (e.patine > 0.13) { e.patine = 0; e.vrille = 0.85; e.serie = 0; e.elan = 0; e.turbo = 0; dit('huile'); } }
    else if (frein) e.v = Math.max(auStand ? 0 : P.pas, e.v - P.frein * (eau ? P.pluie : 1) * dt);
    else if (avant) e.v = e.v > vi.v ? e.v - P.scrub * dt : Math.min(vi.v, e.v + Math.max(0, ac) * dt);
    else if (!hu) e.v += Math.max(ac, -300) * dt;
    if (!hu) e.patine = 0;
    if (avant && e.v > vi.v) e.off += (e.v - vi.v) * P.lat * (vi.v / 440) ** 2 * dt; else e.off *= Math.exp(-dt * 2.4);
    if (avant && e.off > P.bord) { e.grav = P.grav; e.serie = 0; e.elan = 0; e.turbo = 0; e.arme = 0; vi.rate = 1; dit('gravier', vi); }
  }
  // Premier appui de l'approche : c'est lui qu'on note. Une petite pression loin du virage gâche le parfait, sans rien casser.
  if (!e.presse && !dans) { if (e.v <= maxi(C, e.s)) e.juste = e.t; if (frein) { e.presse = { s: e.s, v: e.v, a: avance(C, e) }; if (!e.presse.a) e.presse.a = e.juste - e.t; } } if (e.v > (e.pic || 0)) e.pic = e.v;
  const s0 = e.s; e.s += e.v * dt;
  if (vi && s0 < vi.s0 && e.s >= vi.s0) {                        // l'entrée du virage : le verdict
    const x = e.v - vi.v, p = e.presse, utile = e.pic > vi.v * 1.12; let q = 'passe';
    if (utile && p && p.a < P.tot && p.a > -P.tard && x < 45000 / vi.v && e.v > vi.v * 0.84) { q = 'parfait'; e.serie++; e.elan = Math.min(1, e.elan + P.elan); e.arme = 1.1 - 0.4 * Math.abs(p.a) / P.tard; }
    else if (utile && (!p || p.a <= -P.tard || x > 45000 / vi.v)) { q = 'tard'; if (!p && x > 60) e.off = P.bord + 1; if (p && p.a > -0.14) e.arme = 0.5; } else if (p && (p.a > 0.2 || e.v < vi.v * 0.72) && e.v < vi.v * 1.05) q = 'tot';
    if (q !== 'parfait') { e.serie = 0; e.elan = Math.max(0, e.elan - (q === 'tot' ? 0.25 : 0.12)); } vi.q = q; dit(q, vi); e.pic = 0;
  }
  if (e.arme && !frein) { e.turbo = Math.max(e.turbo, e.arme); e.arme = 0; dit('turbo', e.turbo); }
  if (vi && e.s >= vi.s1) { e.iv++; e.presse = null; e.pic = 0; }
  if (st) {
    if (frein && e.v < 2 && Math.abs(e.s - st.s) <= P.boite) { const d = Math.abs(e.s - st.s), u = clamp((d - P.pile) / (P.boite - P.pile), 0, 1); e.v = 0; e.note = d <= P.pile ? 1 : 0; e.service = 0.6 + 0.8 * u + (e.note ? 0 : 0.2); if (e.note) { e.serie++; e.elan = Math.min(1, e.elan + P.elan); } else e.serie = 0; dit('box', e.note); }
    else if (e.s > st.s + P.boite && e.course <= 0 && st === C.stands[e.ip]) { e.course = 2.2; e.serie = 0; e.elan = 0; e.turbo = 0; dit('brule'); }
  }
  if (oc) {                                                      // Octave en voiture de sécurité : rester collé sans toucher charge le turbo
    if (!oc.on && e.s > oc.s - 540) { oc.on = 1; dit('octave'); }
    if (oc.on) { oc.colere = Math.max(0, (oc.colere || 0) - dt); oc.v += ((oc.colere ? 0 : P.oct) - oc.v) * dt * (oc.colere ? 14 : 5); oc.x += oc.v * dt; const d = oc.x - e.s; oc.choc = Math.max(0, (oc.choc || 0) - dt); if (d < 150 && d > 40) e.charge = Math.min(1, e.charge + dt * 0.7);
      if (d < 62) { if (oc.choc <= 0) { oc.choc = 1.6; oc.colere = 0.9; e.charge = 0; e.serie = 0; e.elan = 0; dit('bing'); } e.v = Math.min(e.v, oc.v); e.turbo = 0; }
      if (oc.x > oc.f) { oc.fini = 1; e.io++; e.presse = null; e.turbo = Math.max(e.turbo, 1.3 * e.charge); dit('vert', e.charge); e.charge = 0; } }
  }
  let cote = 0; for (const r of e.rivaux) {
    if (r.s > e.s + 900 || r.s < e.s - 600) continue; let but = Math.min(r.vm, (C.meute[Math.round(r.s / DS)] || 300) * r.al); const d = r.s - e.s; for (const q of e.rivaux) { const u = q.s - r.s; if (u > 0 && u < 104) but = Math.min(but, q.v * Math.max(0, u - 60) / 44); } if (st && r.s < st.s) but = Math.min(but, Math.sqrt(1.6 * P.frein * Math.max(0, st.s - P.file - r.s - 106 * e.rivaux.filter(q => q.s > r.s && q.s < st.s).length)));   // les rivales font la queue avant le stand : la case reste libre
    r.v += clamp(but - r.v, -P.frein * dt, 330 * dt); if (oc && !oc.fini && oc.x > r.s && oc.x - r.s < 170) r.v = Math.min(r.v, oc.v); r.s += r.v * dt;
    if (Math.abs(d) < 95) cote = r.c % 2 ? -1 : 1; if (d <= 0 && !r.vu) { r.vu = 1; dit('double', r); }
  }
  if (e.service > 0) cote = 0; e.dep += (cote - e.dep) * Math.min(1, dt * 7);
}
// Le pilote idéal : il sert à offrir le même temps relatif chaque jour, quel que soit le tracé.
export function ideal(C, e) {
  const st = C.stands[e.ip], oc = e.octs[e.io]; if (e.service > 0) return true;
  if (oc?.on) { const d = oc.x - e.s - 85, dv = e.v - oc.v; if (dv > 0 && dv * dv / 2 / P.frein > d - 12 || d < 0) return true; }
  if (C.huiles.some(q => e.s > q.s0 - e.v * 0.02 && e.s < q.s1)) return false;
  return e.v > maxi(C, e.s + e.v * 0.014 + (st && st.s - e.s < 500 ? 6 : 0));
}
export function chronos(C) { const e = neuve(C), l = []; let t0 = 0, n = 0; while (n < C.secteurs.length && e.t < 400) { pas(C, e, 1 / 120, ideal(C, e)); e.dit.length = 0; if (e.s >= C.secteurs[n].s1) { l.push(e.t - t0); t0 = e.t; n++; } } for (const v of C.virages) { delete v.q; delete v.rate; } return l; }

const HERBE = '#8fd07a', SABLE = '#f0d9a4', PISTE = '#6f6a8e', MOUILLE = '#4c4c78', ENCRE = '#1b1035', ROUGE = '#e0284a', BLANC = '#ffffff', JAUNE = '#ffd23f', LIVREES = ['#2f6fe0', '#ffb81f', '#17a589', '#8a4fe0'];
const LR = 62, FO = 765, CY = 340, RECUL = 393, HAUT = 835, SN = Math.sin(0.907), CS = Math.cos(0.907);   // demi-largeur de piste ; caméra : focale, centre, recul, hauteur, plongée
let GOMME = { base: null, l: [] };                               // les traces de pneus restent sur la piste d'un essai à l'autre (dessin seulement)

export function create(env) {
  const { snd, fx, view, rng, pal, vib } = env, C = circuit(rng, env.sans), T = chronos(C), e = neuve(C), { pts, virages } = C;
  const bonus = T.map((x, n) => x * P.temps[Math.min(n, P.temps.length - 1)]);
  const g = { C, e, s: 'grille', temps: bonus[0], sec: 0, doigt: false, appui: false, tenu: 0, appuis: 0, compte: {}, tot: 0 };
  const d = { cap: 0, msg: null, joie: 0, peur: 0, ko: 0, fin: 0, feux: 0, bruit: 0, frein: 0, lacet: 0, tour: 0, pous: [], bon: false, vus: new Set(), quitte: null, roues: 0, saut: 0, lampe: 0, tr: null };
  if (GOMME.base !== env.base) GOMME = { base: env.base, l: [] }; const vieux = GOMME.l.slice(-60), neufs = []; GOMME.l = neufs;
  const dire = (s, col = BLANC, size = 26, l = 0.9) => { d.msg = { s, col, size, t: 0, d: l }; }, une = (k, ...a) => { if (!d.vus.has(k)) { d.vus.add(k); dire(...a); } };
  env.side(Math.ceil(g.temps) + ' s');

  /* ---------- Le tracé : position, caméra, projection ---------- */
  const ligne = (() => {                                         // trajectoire : extérieur, corde, extérieur, adoucie deux fois
    let l = new Float32Array(pts.length); const met = (a, b, v) => { for (let i = Math.max(0, Math.round(a / DS)); i * DS < b && i < l.length; i++) l[i] = v; };
    for (const v of virages) { if (!v.suite) met(v.s0 - 250, v.s0 - 20, -v.d * 32); met(v.s0 + 10, v.s1 - 10, v.d * 40); } for (const v of C.courbes) met(v.s0, v.s1, v.d * 26); for (const q of C.stands) met(q.s - 320, q.s + 160, 0);
    for (let k = 0; k < 2; k++) { const m = new Float32Array(l.length), R = 18; let a = 0; for (let i = -R; i < l.length; i++) { a += l[Math.min(l.length - 1, i + R)] - (i - R - 1 >= 0 ? l[i - R - 1] : 0); if (i >= 0) m[i] = a / (2 * R + 1); } l = m; } return l;
  })();
  const at = (s, o = 0) => { const q = clamp(s / DS, 0, pts.length - 2), i = q | 0, u = q - i, a = pts[i], b = pts[i + 1], h = a.h + a.k * u * DS; return { x: lerp(a.x, b.x, u) + Math.cos(h) * o, y: lerp(a.y, b.y, u) - Math.sin(h) * o, h, k: a.k, o }; };
  const lat = s => ligne[clamp(Math.round(s / DS), 0, ligne.length - 1)];
  const moi = () => { const v = virages[e.iv], dd = v && e.s > v.s0 - 4 ? v.d : d.dd || 1; if (e.off > 0.5) d.dd = dd; return at(e.s, clamp(lat(e.s) + e.dep * 28, -38, 38) - dd * e.off); };
  const rivale = r => { const w = clamp((190 - Math.abs(r.s - e.s)) / 90, 0, 1) * Math.abs(e.dep); return at(r.s, clamp(lerp(lat(r.s) * 0.7 + (r.grille && e.t < 1 ? (r.c % 2 ? 26 : -26) * (1 - e.t) : 0), clamp(lat(r.s) + e.dep * 28, -38, 38) - Math.sign(e.dep) * 52, w), -44, 44)); };   // une rivale s'écarte de la voiture du joueur
  let cx = 0, cy = 0, co = 1, si = 0; const vise = () => { const a = at(e.s), b = at(e.s + 330); return Math.atan2(b.x - a.x, b.y - a.y); };
  function camera() { const p = at(e.s, lat(e.s) * 0.5); cx = p.x; cy = p.y; co = Math.cos(d.cap); si = Math.sin(d.cap); }
  const FL = (x, y) => [(x - cx) * si + (y - cy) * co, (x - cx) * co - (y - cy) * si];               // devant, à droite
  function pr(x, y, z = 0) { const dx = x - cx, dy = y - cy, f = dx * si + dy * co + RECUL, u = dx * co - dy * si, q = Math.max(60, f * CS + (HAUT - z) * SN), k = FO / q; return [W / 2 + u * k, CY + ((HAUT - z) * CS - f * SN) * k, k]; }
  const sol = (X, Y) => { const r = (Y - CY) / FO, f = HAUT * (CS - r * SN) / (SN + r * CS), u = (X - W / 2) * (f * CS + HAUT * SN) / FO, q = f - RECUL; return [cx + q * si + u * co, cy + q * co - u * si]; };
  d.cap = vise(); camera(); g.moi = moi; g.rivale = rivale;

  /* ---------- Le jeu ---------- */
  const poudre = (n, col, sp = 120, o = {}) => { const p = moi(); for (let i = 0; i < n && d.pous.length < 130; i++) { const a = Math.random() * TAU, q = Math.random() * sp; d.pous.push({ x: p.x - Math.sin(p.h) * 34 + Math.cos(a) * 14, y: p.y - Math.cos(p.h) * 34 + Math.sin(a) * 14, z: 4, vx: Math.cos(a) * q, vy: Math.sin(a) * q, vz: 30 + Math.random() * 70, r: 5 + Math.random() * 8, col: Array.isArray(col) ? col[i % col.length] : col, t: 0, l: 0.4 + Math.random() * 0.4, ...o }); } };
  const ici = () => { const p = moi(), q = pr(p.x, p.y, 10); return [clamp(q[0], 90, 310), q[1]]; };
  function evt(k, o) {
    g.compte[k] = (g.compte[k] || 0) + 1; const [X, Y] = ici(), mot = (s, n, l) => { d.dit = e.t; fx.text(X, Y + 92, s, pal.high, n, l); };
    if (k === 'parfait') {
      d.joie = 0.6; d.bon = true; snd.note(Math.min(e.serie, 14) + 3); snd.tone(1300, 0.09, { type: 'square', v: 0.03, to: 800 }); vib(14); fx.ring(X, Y, JAUNE, 20, 80, 0.4, 9);
      mot(e.serie > 1 ? `Parfait ×${e.serie}` : 'Parfait !', Math.min(20 + e.serie, 30), 0.75); if (e.serie % 5 === 0) { snd.good(); dire(e.serie > 9 ? 'Intouchable !' : 'Quel pilotage !', BLANC, 28); }
    } else if (k === 'turbo') { if (o > 0.7) { snd.noise(0.4, { v: 0.11, f: 500, to: 2600 }); poudre(8, [JAUNE, '#ff8a2b'], 160, { l: 0.3 }); fx.shake(3); } }
    else if (k === 'tard') { d.peur = 0.6; snd.noise(0.35, { v: 0.09, f: 900, to: 400 }); if (e.presse && e.presse.a > -0.15) mot('Un peu tard', 19, 0.8); }
    else if (k === 'tot' || k === 'passe') { if (e.presse && e.presse.a >= P.tot) { g.tot++; mot(k === 'tot' ? 'Trop tôt !' : 'Un peu tôt', 19, 0.8); } snd.pop(3); }
    else if (k === 'gravier') { d.ko = 1.1; snd.bad(); snd.noise(0.6, { v: 0.16, f: 700, to: 250 }); vib([30, 20, 50]); fx.shake(11); fx.freeze(0.05); poudre(34, [SABLE, dark(SABLE, 0.16)], 330, { l: 0.8 }); dire(e.presse ? 'Freine plus tôt !' : 'Il fallait freiner !', BLANC, 25, 1.1); }
    else if (k === 'huile') { d.ko = 0.9; d.tour = 1; snd.tone(700, 0.7, { type: 'triangle', v: 0.1, to: 180 }); vib([20, 20, 20, 20]); fx.shake(7); dire('Lâche sur l’huile !', BLANC, 25, 1.1); }
    else if (k === 'box') { snd.thud(0.3); d.roues = 1; if (o) { snd.note(8); d.joie = 1; vib(14); dire('Pile dans la case !', BLANC, 26); fx.ring(X, Y, JAUNE, 20, 90, 0.4, 9); } }
    else if (k === 'reparti') { snd.good(); fx.shake(4); poudre(14, ['#cfc9e6', BLANC], 200); }
    else if (k === 'brule') { d.peur = 1.4; d.quitte = { t: 0 }; snd.bad(); vib(40); dire('Attends-nous !', BLANC, 28, 1.3); }
    else if (k === 'merci') { snd.good(); dire('Merci, les gars !', BLANC, 24); }
    else if (k === 'octave') une('octave', 'Colle Octave sans toucher !', BLANC, 21, 1.6);
    else if (k === 'bing') { d.ko = 0.6; snd.thud(0.5); snd.tone(330, 0.3, { type: 'square', v: 0.06, to: 260 }); snd.tone(415, 0.3, { type: 'square', v: 0.05, to: 330 }); fx.shake(10); fx.freeze(0.06); vib([40, 30, 40]); dire('Octave est furieux !', BLANC, 25, 1.1); fx.burst(X, Y - 50, [BLANC, JAUNE], 12, { sp: 220 }); }
    else if (k === 'vert') { snd.win(); if (o > 0.35) { d.joie = 0.8; dire('Drapeau vert !', BLANC, 28); } }
    else if (k === 'double') { snd.pop(6); snd.noise(0.18, { v: 0.06, f: 700, to: 1800 }); if (e.t > 3 && e.t - (d.dit || 0) > 1.2) mot('Dépassé !', 17, 0.6); }
  }
  function depart() { g.s = 'course'; d.feux = 0.01; snd.noise(0.7, { v: 0.14, f: 300, to: 1700 }); snd.note(9); fx.shake(5); poudre(16, ['#cfc9e6', BLANC], 200); }
  // Le premier toucher lance la course. Doigt encore posé une demi-seconde plus tard : c'est un freinage.
  function down() { if (g.fini) return; g.doigt = true; g.tenu = 0; if (g.s === 'grille') { depart(); g.tenu = 0.5; return; } g.appuis++; }
  function lache() { g.doigt = false; g.tenu = 0; }
  function finir() {
    g.fini = true; g.s = 'fin'; env.end(1.6); const k = g.compte, n = e.iv || 1; if (g.temps <= 0) g.temps = 0; snd.tone(520, 0.5, { type: 'triangle', v: 0.12, to: 300 }); vib([30, 40, 30]);
    g.verdict = e.s > 32000 ? 'Quelle course !' : !g.appuis ? 'Appuie avant les virages.' : (k.gravier || 0) > n * 0.2 ? 'Freine plus tôt.' : k.brule && n < 12 ? 'Arrête-toi dans la case.' : k.huile > 1 ? 'Lâche le frein sur l’huile.' : k.bing > 1 ? 'Laisse de l’air à Octave.' : g.tot > n * 0.3 ? 'Freine plus tard.' : (k.tard || 0) > n * 0.25 ? 'Un rien plus tôt au frein.' : 'Tout près du sans-faute !'; if (e.s > 14000) snd.win();
  }
  function update(dt) {
    if (g.fini) { d.fin += dt; e.v *= 1 - 1.8 * dt; e.s += e.v * dt; anime(dt); return; }
    if (g.s === 'grille') depart(); g.tenu = Math.max(0, g.tenu - dt); g.appui = g.doigt && g.tenu <= 0; const tr = g.appui && e.v > 90 && !e.service && !e.grav;
    pas(C, e, dt, g.appui); for (const [k, o] of e.dit) evt(k, o); e.dit.length = 0;
    if (tr) { if (!d.tr) neufs.push(d.tr = [e.s, e.s]); d.tr[1] = e.s; } else d.tr = null;
    while (g.sec < C.secteurs.length - 1 && e.s >= C.secteurs[g.sec].s1) { g.sec++; g.temps += bonus[g.sec]; snd.good(); fx.text(335, 122, `+${Math.round(bonus[g.sec])} s`, JAUNE, 26, 1.1); if (g.sec === 1) d.sans = 1; }
    g.temps -= dt; env.score((e.s - DEB) / M); env.side(Math.max(0, Math.ceil(g.temps)) + ' s', g.temps < 3);
    if (g.temps < 3 && g.temps > 0 && Math.ceil(g.temps) !== d.bip) { d.bip = Math.ceil(g.temps); snd.tone(880, 0.07, { type: 'square', v: 0.04 }); }
    const st = C.stands[e.ip], m = C.mouille.find(q => q.s1 > e.s), h = C.huiles.find(q => q.s1 > e.s);   // chaque élément neuf s'annonce une fois, juste avant
    if (st && st.s - e.s < 900) une('stand', 'Au stand ! Stoppe dans la case.', BLANC, 19, 1.5); if (m && m.s0 - e.s < 200) une('pluie', 'Pluie : freine plus tôt !', BLANC, 23, 1.4); if (h && h.s0 - e.s < 700) une('huile', 'Huile : pas de frein dessus !', BLANC, 20, 1.4);
    if (e.aspi > 0.5 && e.t > 4) une('aspi', 'Aspiration : freine plus tôt !', BLANC, 20, 1.2);
    if (g.temps <= 0) finir(); anime(dt);
  }
  function anime(dt) {
    let a = vise() - d.cap; a = Math.atan2(Math.sin(a), Math.cos(a)); d.cap += a * (1 - Math.exp(-dt * 4.2)); camera();
    if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null; for (const k of ['joie', 'peur', 'ko', 'lampe']) d[k] = Math.max(0, d[k] - dt); d.tour = Math.max(0, d.tour - dt * 1.2); if (d.feux) d.feux += dt; if (d.quitte) d.quitte.t += dt;
    const roule = g.appui && !g.fini, v = virages[e.iv], dedans = v && e.s > v.s0 && e.s < v.s1; d.frein += ((roule ? 1 : 0) - d.frein) * dt * 16; d.saut = e.service > 0 ? Math.min(1, d.saut + dt * 9) : Math.max(0, d.saut - dt * 7);
    d.lacet += (((dedans ? v.d * (0.1 + clamp((e.v - v.v) / 200, 0, 0.4)) : 0) + (e.grav > 0 ? Math.sin(e.t * 13) * 0.5 : 0)) - d.lacet) * dt * 9;
    const cible = v && !v.vuBon && roule && e.v > 60 && e.s > v.s0 - 420 && e.v <= v.v * 1.02; if (cible) { v.vuBon = 1; d.lampe = 0.35; const [X, Y] = ici(); fx.ring(X, Y, '#8dffb0', 50, 74, 0.3, 7); snd.tone(1050, 0.08, { type: 'triangle', v: 0.09, to: 1400 }); }   // « ting » : bonne vitesse, tu peux lâcher
    if ((d.bruit -= dt) < 0 && !g.fini) { d.bruit = 0.085; snd.tone(62 + e.v * 0.2 * (1 + e.turbo * 0.12), 0.12, { type: 'sawtooth', v: e.service > 0 ? 0.01 : 0.02 }); if (roule && e.v > 120 && !e.service) snd.noise(0.12, { v: 0.05, f: 1900 + Math.random() * 500, q: 3 }); }
    const eau = mouillee(C, e.s); if (e.v > 80 && Math.random() < dt * (e.grav > 0 ? 90 : roule ? 45 : eau ? 60 : e.turbo > 0.5 ? 30 : 0)) poudre(1, e.grav > 0 ? [SABLE] : eau ? ['#cfe4ff'] : roule ? ['#d9d5ea'] : [Math.random() < 0.5 ? JAUNE : '#ff8a2b'], 60);
    if (e.off > 16 && !e.grav && Math.random() < dt * 30) { poudre(1, [SABLE], 100); fx.shake(1.6); }
    for (const q of d.pous) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z = Math.max(2, q.z + q.vz * dt); q.vz -= 150 * dt; } d.pous = d.pous.filter(q => q.t < q.l);
  }

  /* ---------- Dessin : tout passe par `pr`, donc tout a du volume ---------- */
  const alea = n => { const q = Math.sin(n * 127.1 + 3.7) * 43758.5453; return q - Math.floor(q); }, dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
  const poly = (c, l, col) => { c.fillStyle = col; c.beginPath(); for (const q of l) c.lineTo(q[0], q[1]); c.closePath(); c.fill(); };
  const lot = (c, L, col) => { c.fillStyle = col; c.beginPath(); for (const l of L) { c.moveTo(l[0][0], l[0][1]); for (let i = 1; i < l.length; i++) c.lineTo(l[i][0], l[i][1]); c.closePath(); } c.fill(); };   // un seul remplissage pour cent carreaux
  const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], sym = (...l) => [...l, ...l.map(([x, y]) => [x, -y]).reverse()];
  function prisme(c, p, a, forme, z0, z1, col) {                 // forme : points (devant, droite) dans le repère de l'objet
    const S = Math.sin(a), K = Math.cos(a), h = [], b = []; for (const [f, r] of forme) { const x = p.x + S * f + K * r, y = p.y + K * f - S * r; h.push(pr(x, y, z1)); b.push(pr(x, y, z0)); }
    const n = h.length; let aire = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; aire += h[i][0] * h[j][1] - h[j][0] * h[i][1]; } const sg = Math.sign(aire), F = [[], [], []];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, ex = (h[j][0] - h[i][0]) * sg, ey = (h[j][1] - h[i][1]) * sg; if (ex < -0.3) F[ey > -ex * 0.5 ? 2 : ey < ex * 0.5 ? 0 : 1].push([h[i], h[j], b[j], b[i]]); }   // seules les faces tournées vers nous, plus sombres à droite
    for (let i = 0; i < 3; i++) if (F[i].length) lot(c, F[i], dark(col, 0.2 + i * 0.07));
    poly(c, h, light(col, 0.1));
  }
  const PNEU = '#3a3358', AILE = { av: rect(36, 47, -23, 23), nez: sym([44, 2.5], [14, 7]), corps: sym([16, 7], [2, 10], [-30, 6]), flanc: r => [[8, 9 * r], [4, 17 * r], [-20, 16 * r], [-26, 8 * r]], capot: sym([-4, 4], [-30, 2]), ar: rect(-46, -36, -20, 20) };
  function monoplace(c, p, a, col, o = {}) {
    const { z = 0, braque = 0, casque = BLANC, frein = 0, flamme = 0, roues = 1, t = 0, deux = light(col, 0.75) } = o, S = Math.sin(a), K = Math.cos(a), loc = (f, r) => ({ x: p.x + S * f + K * r, y: p.y + K * f - S * r }), ps = (f, r, h) => { const q = loc(f, r); return pr(q.x, q.y, h); };
    poly(c, sym([48, 14], [30, 26], [-34, 28], [-46, 20]).map(([f, r]) => { const q = loc(f - 3, r + 4); return pr(q.x, q.y, 0); }), 'rgba(20,10,46,.26)');
    const parts = [[2, 38, 0, () => prisme(c, p, a, AILE.av, z + 3, z + 7, deux)], [0, 30, 0, () => prisme(c, p, a, AILE.nez, z + 5, z + 13, col)], [1, -4, 0, () => prisme(c, p, a, AILE.corps, z + 4, z + 17, col)]];
    for (const r of [-1, 1]) {
      parts.push([0, 38, r * 22, () => prisme(c, p, a, rect(35, 49, r * 22 - 1.5, r * 22 + 1.5), z + 2, z + 12, col)], [0, -10, r * 12, () => prisme(c, p, a, AILE.flanc(r), z + 4, z + 14, col)]);
      if (roues) for (const [f, l, w, b] of [[27, 9, 5, braque], [-29, 10, 6.5, 0]]) parts.push([0, f, r * 21, () => { const q = loc(f, r * 21); prisme(c, q, a + b, sym([l, w * 0.8], [l - 3, w], [3 - l, w], [-l, w * 0.8]), z, z + 17, PNEU); const m = pr(q.x, q.y, z + 17); c.strokeStyle = JAUNE; c.lineWidth = 2.2 * m[2]; c.beginPath(); const u = loc(f + l * 0.7, r * 21), v = loc(f - l * 0.7, r * 21), A = pr(u.x, u.y, z + 17), B = pr(v.x, v.y, z + 17); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); }]);
    }
    const prof = (f, r) => { const q = loc(f, r); return FL(q.x, q.y)[0]; }; parts.map(q => [prof(q[1], q[2]), q[3]]).sort((A, B) => B[0] - A[0]).forEach(q => q[1]());
    const h = ps(2, 0, z + 24); dot(c, h[0], h[1] + 1.5, 10 * h[2], dark(casque, 0.3)); dot(c, h[0] - 0.6, h[1], 9.4 * h[2], casque); const vis = ps(8, 0, z + 24), dx = vis[0] - h[0], dy = vis[1] - h[1]; c.strokeStyle = ENCRE; c.lineWidth = 5.5 * h[2]; c.lineCap = 'round'; const L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; c.beginPath(); c.moveTo(h[0] + dx * 0.9 + nx * 5, h[1] + dy * 0.9 + ny * 5); c.quadraticCurveTo(h[0] + dx * 1.45, h[1] + dy * 1.45, h[0] + dx * 0.9 - nx * 5, h[1] + dy * 0.9 - ny * 5); c.stroke();
    { const A = ps(16, 0, z + 17), B = ps(9, 0, z + 31), G = ps(-6, -8, z + 29), D = ps(-6, 8, z + 29); c.strokeStyle = dark(col, 0.45); c.lineWidth = 3 * h[2]; c.lineJoin = 'round'; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.moveTo(G[0], G[1]); c.quadraticCurveTo(...ps(9, -9, z + 31).slice(0, 2), B[0], B[1]); c.quadraticCurveTo(...ps(9, 9, z + 31).slice(0, 2), D[0], D[1]); c.stroke(); }   // l'arceau
    prisme(c, p, a, AILE.capot, z + 17, z + 27, col); for (const r of [-1, 1]) prisme(c, p, a, rect(-47, -33, r * 20 - 1.5, r * 20 + 1.5), z + 6, z + 31, col); prisme(c, p, a, AILE.ar, z + 25, z + 30, deux);
    const f = ps(-48, 0, z + 12); if (flamme > 0.05) for (const [k, cl] of [[1, '#ff8a2b'], [0.6, JAUNE]]) poly(c, [ps(-46, -7 * k, z + 12), ps(-46 - (34 + Math.sin(t * 50) * 8) * flamme * k, 0, z + 12), ps(-46, 7 * k, z + 12)], cl);
    if (frein > 0.1) { dot(c, f[0], f[1], 6.5 * f[2] * frein, ROUGE); dot(c, f[0], f[1], 3 * f[2] * frein, '#ffd0d8'); }
  }
  let plages = [], SP = null, decor = null;
  function visibles() { plages = []; let deb = -1; for (let i = 0; i < pts.length; i += 3) { const p = pts[i], dy = p.y - cy; let v = false; if (Math.abs(dy) < 1900 && Math.abs(p.x - cx) < 1900) { const [f, u] = FL(p.x, p.y); v = f > -420 && f < 1650 && Math.abs(u) < 340 + (f + 420) * 0.2; } if (v && deb < 0) deb = i; if (!v && deb >= 0) { plages.push([deb, i]); deb = -1; } } }
  const vu = (a, b, f) => { for (const [i, j] of plages) { const u = Math.max(i, Math.floor(a / DS)), v = Math.min(j, Math.ceil(b / DS)); if (v > u) f(u, v); } };
  const bord = (i, o) => { const p = pts[Math.min(pts.length - 1, i)]; return pr(p.x + Math.cos(p.h) * o, p.y - Math.sin(p.h) * o); };
  function ruban(c, i, j, a, b, col, pasi = 3) { const g1 = [], d1 = []; for (let k = i; k < j; k += pasi) { g1.push(bord(k, a)); d1.push(bord(k, b)); } g1.push(bord(j, a)); d1.push(bord(j, b)); poly(c, [...g1, ...d1.reverse()], col); }
  function pelouse(c) {
    const { x0, y0, x1, y1 } = view; c.fillStyle = HERBE; c.fillRect(x0, y0, x1 - x0, y1 - y0); const Q = [sol(x0, y0), sol(x1, y0), sol(x1, y1), sol(x0, y1)];
    const coupe = (l, k, v, s) => { const o = []; for (let i = 0; i < l.length; i++) { const A = l[i], B = l[(i + 1) % l.length], a = (A[k] - v) * s, b = (B[k] - v) * s; if (a >= 0) o.push(A); if (a * b < 0) { const u = a / (a - b); o.push([lerp(A[0], B[0], u), lerp(A[1], B[1], u)]); } } return o; };
    c.globalAlpha = 0.5; for (const k of [0, 1]) { const A = [], mi = Math.min(...Q.map(q => q[k])), ma = Math.max(...Q.map(q => q[k])); for (let n = Math.floor(mi / 220); n * 220 < ma; n++) { const l = coupe(coupe(Q, k, n * 220, 1), k, n * 220 + 110, -1); if (l.length > 2) A.push(l.map(q => pr(q[0], q[1]))); } lot(c, A, '#80c56c'); } c.globalAlpha = 1;
  }
  const typique = v => (Math.min(760, 560 + 0.3 * 400) ** 2 - v.v ** 2) / 2 / P.frein;
  function piste(c, t) {
    for (const v of [...virages, ...C.courbes]) vu(v.s0 - 40, v.s1 + 110, (i, j) => { if (v.n) ruban(c, i, j, -v.d * (LR - 4), -v.d * (LR + 66), SABLE); });
    for (const q of C.stands) vu(q.s - 190, q.s + 190, (i, j) => ruban(c, i, j, -150, 150, '#c9c3e0'));
    for (const [i, j] of plages) { ruban(c, i, j, -LR - 6, LR + 6, BLANC); ruban(c, i, j, -LR, LR, PISTE); }
    for (const m of C.mouille) vu(m.s0, m.s1, (i, j) => { ruban(c, i, j, -LR, LR, MOUILLE); for (let k = Math.ceil(i / 14); k * 14 < j; k++) { const p = pts[k * 14], o = (alea(k) - 0.5) * 78, q = pr(p.x + Math.cos(p.h) * o, p.y - Math.sin(p.h) * o); c.fillStyle = '#7f8fd0'; c.beginPath(); c.ellipse(q[0], q[1], 20 * q[2], 9 * q[2], 0, 0, TAU); c.fill(); c.fillStyle = '#cfe0ff'; c.beginPath(); c.ellipse(q[0] - 5 * q[2], q[1] - 2 * q[2], 7 * q[2], 2.6 * q[2], 0, 0, TAU); c.fill(); } });
    for (const v of virages) if (!v.suite) { const L = typique(v); vu(v.s0 - L, v.s0 + 60, (i, j) => { for (const r of [-13, 13]) ruban(c, i, j, r + lat(i * DS) - 4, r + lat(i * DS) + 4, 'rgba(38,30,70,.16)'); }); }
    for (const [l, a] of [[vieux, 0.3], [neufs, 0.5]]) for (const [s0, s1] of l) vu(s0 - 30, s1, (i, j) => { for (const r of [-17, 17]) { const G = [], D = []; for (let k = i; k <= j; k += 3) { const o = lat(k * DS) + r; G.push(bord(k, o - 4)); D.push(bord(k, o + 4)); } if (G.length > 1) poly(c, [...G, ...D.reverse()], `rgba(27,16,53,${a})`); } });
    for (const v of [...virages, ...C.courbes]) for (const [o, x] of [[v.d, 34], [-v.d, 60]]) vu(v.s0 - x, v.s1 + x, (i, j) => { const a = o * (LR - 1), b = o * (LR + 11); const l = []; ruban(c, i, j, a, b, BLANC); for (let k = Math.ceil(i / 10) * 10; k + 5 <= j; k += 10) l.push([bord(k, a), bord(k + 5, a), bord(k + 5, b), bord(k, b)]); lot(c, l, v.n ? ROUGE : '#2f6fe0'); });   // vibreurs
    for (const v of virages) vu(v.s0 - 12, v.s0 + 12, i => { const i0 = Math.round(v.s0 / DS); const l = []; ruban(c, i0, i0 + 2, -LR, LR, BLANC, 2); for (let k = 0; k < 10; k++) { const u = k % 2, o = -LR + k * LR / 5; l.push([bord(i0 + u, o), bord(i0 + u, o + LR / 5), bord(i0 + u + 1, o + LR / 5), bord(i0 + u + 1, o)]); } lot(c, l, ROUGE); });          // la ligne avant laquelle il faut avoir freiné
    for (const q of C.huiles) vu(q.s0, q.s1, () => { const o = lat(q.s0 + 45), p = at(q.s0 + 45, o); for (const [f, r, R, col] of [[0, 0, 50, '#241a48'], [-24, 14, 28, '#241a48'], [22, -14, 30, '#241a48'], [-6, -8, 20, '#6b4fd0'], [10, 6, 13, '#29b6b0'], [-12, -14, 7, '#c9b8ff']]) { const S = Math.sin(p.h), K = Math.cos(p.h); poly(c, Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, F = f + Math.cos(a) * R, D = r + Math.sin(a) * R * 0.75; return pr(p.x + S * F + K * D, p.y + K * F - S * D); }), col); } });
    for (const q of C.stands) vu(q.s - 100, q.s + 100, () => { const p = at(q.s), pl = f => f.map(([a, b]) => pr(p.x + Math.sin(p.h) * a + Math.cos(p.h) * b, p.y + Math.cos(p.h) * a - Math.sin(p.h) * b)); poly(c, pl(rect(-58, 58, -34, 34)), JAUNE); poly(c, pl(rect(-51, 51, -27, 27)), PISTE); poly(c, pl(rect(-P.pile, P.pile, -27, 27)), '#8f89b4'); for (const s of [-1, 1]) for (const r of [-1, 1]) poly(c, pl(rect(s * 28 - 9, s * 28 + 9, r * 21 - 7, r * 21 + 7)), '#544f74'); });
    vu(DEB, DEB + 700, () => { for (let k = 0; k < 8; k++) { const p = at(DEB + 52 + k * 46), o = k % 2 ? 26 : -26, pl = f => f.map(([a, b]) => pr(p.x + a, p.y + b)); poly(c, pl([[o - 22, 0], [o + 22, 0], [o + 22, 5], [o - 22, 5]]), BLANC); } });
  }
  function tapis(c, t) {                                         // le tapis de freinage : sa pointe montre où tu seras à la bonne vitesse si tu freines maintenant
    if (e.service > 0 || e.course > 0 || e.grav > 0 || g.fini || e.octs[e.io]?.on) return; const v = virages[e.iv], st = C.stands[e.ip], box = st && st.s < (v?.s0 ?? 1e9), but = box ? st.s : v?.s0; if (!but || but - e.s > 700 || e.s > but) return;
    const pluie = mouillee(C, e.s), neuf = box ? e.ip === 0 : v.sec === 0 || pluie && C.mouille[0].s1 > e.s; if (!neuf) return; const vb = box ? 0 : v.v, L = Math.max(0, e.v * e.v - vb * vb) / 2 / P.frein / (pluie ? P.pluie : 1); if (L < 46) return;
    const bout = e.s + L, trop = bout > but + 30, pret = bout > but - 100, col = trop ? ROUGE : pret ? JAUNE : BLANC, i0 = Math.round((e.s + 46) / DS), i1 = Math.max(i0 + 1, Math.round(bout / DS)); c.globalAlpha = 0.42; for (let k = i0; k < i1; k += 5) { const a = lat(k * DS); poly(c, [bord(k, a - 21), bord(Math.min(i1, k + 3), a - 21), bord(Math.min(i1, k + 5), a), bord(Math.min(i1, k + 3), a + 21), bord(k, a + 21), bord(Math.min(i1, k + 2), a)], col); } c.globalAlpha = 1;
    const a = lat(bout); ruban(c, i1 - 1, i1 + 2, a - 48, a + 48, ENCRE, 3); ruban(c, i1 - 1, i1 + 1, a - 45, a + 45, col, 2);
  }
  const PLUS = { epingle: ROUGE, virage: '#ff7a1a', chicane: '#ffb81f', serre: '#ffb81f', courbe: '#1f9d63' };
  function fleche(c, v, r) {                                     // couleur, forme du panneau et flèche disent la sévérité
    const col = PLUS[v.genre]; c.fillStyle = dark(col, 0.35); const forme = o => { c.beginPath(); if (v.genre === 'epingle') for (let i = 0; i < 8; i++) c.lineTo(Math.cos((i + 0.5) * TAU / 8) * r * 1.06, Math.sin((i + 0.5) * TAU / 8) * r * 1.06 + o); else if (v.genre === 'virage') { c.moveTo(0, -r * 1.2 + o); c.lineTo(r * 1.2, o); c.lineTo(0, r * 1.2 + o); c.lineTo(-r * 1.2, o); } else if (v.genre === 'courbe') c.arc(0, o, r, 0, TAU); else c.roundRect(-r, -r + o, 2 * r, 2 * r, 4); c.closePath(); c.fill(); }; forme(3); c.fillStyle = col; forme(0);
    c.save(); c.scale(v.d * r / 24, r / 24); c.strokeStyle = BLANC; c.lineWidth = 6.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); let p; if (v.genre === 'epingle') { c.moveTo(-9, 13); c.lineTo(-9, -3); c.arc(0, -3, 9, Math.PI, TAU); c.lineTo(9, 5); p = [9, 12, Math.PI]; } else if (v.genre === 'virage') { c.moveTo(-9, 12); c.lineTo(-9, -4); c.lineTo(4, -4); p = [11, -4, Math.PI / 2]; } else if (v.genre === 'courbe') { c.moveTo(-5, 13); c.quadraticCurveTo(-5, 0, 3, -7); p = [7, -11, 0.6]; } else { c.moveTo(-8, 14); c.lineTo(-8, 5); c.lineTo(8, -2); c.lineTo(8, -7); p = [8, -14, 0]; } c.stroke();
    c.translate(p[0], p[1]); c.rotate(p[2]); c.fillStyle = BLANC; c.beginPath(); c.moveTo(0, -5); c.lineTo(9, 6); c.lineTo(-9, 6); c.fill(); c.restore();
  }
  const pique = (c, p, h, f) => { const b = pr(p.x, p.y), q = pr(p.x, p.y, h); c.strokeStyle = ENCRE; c.lineWidth = 4 * b[2]; c.lineCap = 'round'; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(q[0], q[1]); c.stroke(); c.save(); c.translate(q[0], q[1]); c.scale(q[2], q[2]); f(); c.restore(); };
  function arbre(c, m, col, rond) {
    c.fillStyle = '#8a5a3a'; c.fillRect(m - 5, m + 12, 10, 28); if (rond) { dot(c, m + 2, m - 4, 29, dark(col, 0.26)); dot(c, m - 2, m - 9, 27, col); dot(c, m - 11, m - 19, 9, light(col, 0.35)); } else for (const [y, l, h] of [[24, 25, 36], [4, 20, 32], [-14, 14, 26]]) { c.fillStyle = dark(col, 0.28); c.beginPath(); c.moveTo(m, m + y - h); c.lineTo(m + l, m + y); c.lineTo(m - l, m + y); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(m, m + y - h); c.lineTo(m + l * 0.3, m + y); c.lineTo(m - l, m + y); c.fill(); }
  }
  function plante() {                                            // le décor évite la piste et ses dégagements ; il a son propre hasard
    const r = graine((env.base || 1) ^ 0x51f15), l = [], loin = (x, y, m, s) => { for (let i = Math.max(0, Math.round(s / DS) - 330), n = Math.min(pts.length, Math.round(s / DS) + 330); i < n; i += 4) if ((pts[i].x - x) ** 2 + (pts[i].y - y) ** 2 < m * m) return false; return true; };
    for (let s = 60; s < pts.length * DS - 400; s += 62) for (const q of [-1, 1]) { const o = q * (118 + r() ** 1.6 * 420), p = at(s, o), k = r(); if (loin(p.x, p.y, 128, s)) l.push({ k: k < 0.5 ? 'rond' : k < 0.86 ? 'pin' : 'buis', x: p.x, y: p.y, e: r.range(0.85, 1.3), c: r.int(0, 2) }); }
    const pose = (s, o, x) => { const p = at(s, o); if (loin(p.x, p.y, 112, s)) { l.push({ ...p, ...x }); return true; } }; for (const s of [DEB + 60, DEB + 290]) for (const q of [-1, 1]) pose(s, q * 160, { k: 'tribune', q }); for (const v of virages) if (v.genre === 'epingle') { pose(v.s0 - 160, v.d * 165, { k: 'tribune', q: v.d }); for (let i = 0; i < 5; i++) l.push({ ...at(lerp(v.s0 + 20, v.s1, i / 4), -v.d * 138), k: 'pneus', i }); }
    for (let s = DEB + 900, i = 0; s < pts.length * DS - 3200; s += r.range(1300, 2000), i++) { const q = r.pick([-1, 1]); pose(s, q * r.range(230, 330), { k: 'ballon', c: i % 4, f: r() * 6 }); }
    for (const v of [...virages, ...C.courbes]) { const n = v.n || 1, q = v.suite ? 0 : 1; if (q) l.push({ ...at(v.s0 - n * P.panneau - 112, -v.d * 100), k: 'signal', v }); if (q && v.n) for (let j = 1; j <= n; j++) l.push({ ...at(v.s0 - j * P.panneau, -v.d * 86), k: 'dist', j }); if (v.n) for (const u of [0.3, 0.55, 0.8]) l.push({ ...at(lerp(v.s0, v.s1, u), -v.d * 112), k: 'chevron', v }); }
    const libre = l.filter(q => !['rond', 'pin', 'buis'].includes(q.k)); return l.filter(q => libre.includes(q) || !libre.some(p => Math.hypot(p.x - q.x, p.y - q.y) < (p.k === 'tribune' ? 110 : p.k === 'ballon' ? 0 : 52)) && !C.stands.some(z => Math.hypot(at(z.s).x - q.x, at(z.s).y - q.y) < 330));
  }
  function objet(c, q, t) {
    const [X, Y, k] = pr(q.x, q.y); if (['rond', 'pin', 'buis'].includes(q.k)) { const n = 96 * k * q.e * (q.k === 'buis' ? 0.6 : 1); c.fillStyle = 'rgba(20,40,30,.18)'; c.beginPath(); c.ellipse(X + n * 0.12, Y + 1, n * 0.32, n * 0.14, 0, 0, TAU); c.fill(); c.drawImage(SP[q.k][q.c], X - n / 2, Y - n * 0.9, n, n); }
    else if (q.k === 'signal') pique(c, q, 62, () => fleche(c, q.v, 28)); else if (q.k === 'dist') pique(c, q, 36, () => { c.fillStyle = dark('#cfc9e6', 0.2); c.beginPath(); c.roundRect(-17, -17, 34, 37, 5); c.fill(); c.fillStyle = BLANC; c.beginPath(); c.roundRect(-17, -19, 34, 36, 5); c.fill(); label(c, q.j, 0, 0, 27, ENCRE, null); });
    else if (q.k === 'chevron') pique(c, q, 26, () => { c.fillStyle = dark(ROUGE, 0.35); c.fillRect(-20, -12, 40, 27); c.fillStyle = ROUGE; c.fillRect(-20, -14, 40, 26); c.strokeStyle = BLANC; c.lineWidth = 7; c.lineCap = 'butt'; c.lineJoin = 'miter'; for (const u of [-8, 7]) { c.beginPath(); c.moveTo(u - q.v.d * 5, -10); c.lineTo(u + q.v.d * 5, -1); c.lineTo(u - q.v.d * 5, 8); c.stroke(); } });
    else if (q.k === 'pneus') c.drawImage(SP.pneus[q.i % 2], X - 30 * k, Y - 44 * k, 60 * k, 60 * k);
    else if (q.k === 'tribune') for (let i = 0; i < 3; i++) { const o = q.q * (i * 24 - 24), f = rect(-90, 90, o - 12, o + 12); prisme(c, q, q.h, f, 0, 16 + i * 19, i % 2 ? '#8a7be0' : '#6f5fd0'); for (let j = 0; j < 9; j++) { const a = j * 20 - 80, n = i * 9 + j, p = pr(q.x + Math.sin(q.h) * a + Math.cos(q.h) * o, q.y + Math.cos(q.h) * a - Math.sin(q.h) * o, 22 + i * 19 + Math.max(0, Math.sin(t * 6 + n * 1.9)) * 7); dot(c, p[0], p[1] + 5 * k, 6 * k, dark([ROUGE, JAUNE, '#17a589', '#ff8ac2'][n % 4], 0.12)); dot(c, p[0], p[1] - 3 * k, 5 * k, n % 3 ? '#ffd9b8' : '#c98a5e'); } }
    else if (q.k === 'ballon') { const z = 165 + Math.sin(t * 0.7 + q.f) * 12, [A, B, n] = pr(q.x, q.y, z), col = LIVREES[q.c]; c.fillStyle = 'rgba(20,40,30,.16)'; c.beginPath(); c.ellipse(X, Y, 34 * k, 17 * k, 0, 0, TAU); c.fill(); c.strokeStyle = ENCRE; c.lineWidth = 1.6; c.beginPath(); c.moveTo(A - 20 * n, B + 34 * n); c.lineTo(A - 7 * n, B + 66 * n); c.moveTo(A + 20 * n, B + 34 * n); c.lineTo(A + 7 * n, B + 66 * n); c.stroke(); c.fillStyle = '#9a6238'; c.beginPath(); c.roundRect(A - 9 * n, B + 62 * n, 18 * n, 14 * n, 3); c.fill(); dot(c, A, B, 45 * n, dark(col, 0.26)); c.save(); c.beginPath(); c.arc(A, B, 45 * n, 0, TAU); c.clip(); dot(c, A - 6 * n, B - 5 * n, 42 * n, col); c.fillStyle = BLANC; c.globalAlpha = 0.85; c.beginPath(); c.ellipse(A - 4 * n, B, 15 * n, 48 * n, 0, 0, TAU); c.fill(); c.globalAlpha = 1; c.restore(); }
  }
  const bonhomme = (c, x, y, z, k, o) => { const q = pr(x, y, z), s = pr(x, y); c.fillStyle = 'rgba(20,10,46,.2)'; c.beginPath(); c.ellipse(s[0], s[1], 15 * k * s[2], 6 * k * s[2], 0, 0, TAU); c.fill(); c.save(); c.translate(q[0], q[1] - 20 * k * q[2]); c.scale(k * q[2], k * q[2]); if (o.pench) c.rotate(o.pench); pepin(c, o); if (o.pneu) { dot(c, 0, 6, 11, PNEU); dot(c, 0, 6, 7.5, JAUNE); dot(c, 0, 6, 5.5, PNEU); } c.restore(); };
  function stand(c, q, i, t, L) {                                // le garage, et l'équipe de Pépins qui s'affaire
    const p = at(q.s), S = Math.sin(p.h), K = Math.cos(p.h), pl = (f, r) => ({ x: p.x + S * f + K * r, y: p.y + K * f - S * r }), ajoute = (o, f) => L.push([FL(o.x, o.y)[0], f]);
    for (const cote of [-1, 1]) for (let j = -1; j < 2; j++) { const o = pl(j * 110, cote * 178); ajoute(o, () => { const col = [ROUGE, '#6f5fd0', '#17a589'][(j + 1 + (cote + 1)) % 3]; prisme(c, o, p.h, rect(-54, 54, -30, 30), 0, 48, '#f3efff'); prisme(c, o, p.h, rect(-55, 55, -34, 34), 48, 58, col); for (let k = 0; k < 5; k++) { const A = { x: o.x + S * (k * 22 - 44), y: o.y + K * (k * 22 - 44) }; if (k % 2 === 0) poly(c, rect(-11, 11, -34, 34).map(([f, r]) => pr(A.x + S * f + K * r, A.y + K * f - S * r, 58)), BLANC); } }); }
    const ici = i === e.ip, serv = ici && e.service > 0, rate = d.quitte && d.quitte.t < 3.4 && i === e.ip - (e.course > 0 ? 0 : 1), me = moi();
    for (let n = 0; n < 6; n++) { const s = n % 2 ? 1 : -1, r = n >> 1, f0 = [44, -46, 0][r], suit = ['#ff7a1a', '#17a589', '#2f6fe0'][r]; let o = pl(f0, s * 88), z = Math.abs(Math.sin(t * 5 + n * 1.7)) * (ici && q.s - e.s < 700 ? 12 : 3), opt = { t: t + n, suit, mood: 'ok', flap: ici && !serv ? 0.5 + 0.5 * Math.sin(t * 9 + n) : 0.2, pneu: r < 2 };
      if (serv && r < 2) { const dedans = at(e.s, lat(e.s) + s * (r ? 40 : 38)); o = { x: dedans.x + S * f0 * 0.68, y: dedans.y + K * f0 * 0.68 }; z = Math.abs(Math.sin(t * 26 + n)) * 6; opt.pench = Math.sin(t * 40 + n) * 0.16; }
      if (rate) { const u = d.quitte.t, x = e.s - 66 - r * 34 + Math.sin(u * 7 + n) * 10 + (u > 2.2 ? -(u - 2.2) * 500 : 0); o = u < 0.35 ? o : at(Math.max(q.s, x), s * (r === 2 ? 14 : 40)); z = Math.abs(Math.sin(t * 17 + n)) * 13; opt = { ...opt, mood: 'peur', flap: 0.9, pench: Math.sin(t * 17 + n) * 0.2 }; } else if (i < e.ip) { opt.mood = 'joie'; opt.flap = 1; opt.pneu = 0; }
      ajoute(o, () => bonhomme(c, o.x, o.y, z, 1.15, opt)); }
  }
  function portique(c, s, texte, vert, feux) {
    const p = at(s), pl = r => ({ x: p.x + Math.cos(p.h) * r, y: p.y - Math.sin(p.h) * r }), col = vert ? '#1f9d63' : ENCRE; for (const r of [-84, 84]) prisme(c, pl(r), p.h, rect(-6, 6, -6, 6), 0, 104, BLANC); prisme(c, p, p.h, rect(-5, 5, -96, 96), 104, 140, col);
    const G = pr(...Object.values(pl(-88)).slice(0, 2), 122), D = pr(...Object.values(pl(88)).slice(0, 2), 122), a = Math.atan2(D[1] - G[1], D[0] - G[0]); c.save(); c.translate((G[0] + D[0]) / 2, (G[1] + D[1]) / 2 + 5); c.rotate(Math.abs(a) > 1.6 ? 0 : a); const k = G[2]; if (feux) for (let i = 0; i < 5; i++) { dot(c, (i - 2) * 30 * k, 0, 11.5 * k, '#000000'); dot(c, (i - 2) * 30 * k, 0, 9.5 * k, d.feux ? '#4a2540' : '#ff3b52'); if (!d.feux) dot(c, (i - 2) * 30 * k - 3 * k, -3 * k, 2.8 * k, '#ffc2ca'); } else label(c, texte, 0, 0, 23 * k, JAUNE); c.restore();
  }
  function securite(c, o, t) {                                   // Octave en voiture de sécurité : gyrophare, humeur de chien, drapeau vert
    const range = o.fini ? clamp((e.s + 900 - o.x) / 200, 0, 1) : 0, s = o.x; if (!o.fini && s > e.s + 1300) return null; const p = at(s, lat(s) * 0.4 + Math.sin(o.x * 0.012) * (o.on && !o.fini ? 14 : 0) + (o.fini ? 104 : 0)), a = p.h + Math.cos(o.x * 0.012) * 0.06, z = 0;
    return [p, () => {
      poly(c, sym([50, 24], [-48, 26]).map(([f, r]) => pr(p.x + Math.sin(a) * f + Math.cos(a) * (r + 5), p.y + Math.cos(a) * f - Math.sin(a) * (r + 5))), 'rgba(20,10,46,.25)'); const loc = (f, r) => ({ x: p.x + Math.sin(a) * f + Math.cos(a) * r, y: p.y + Math.cos(a) * f - Math.sin(a) * r });
      for (const f of [28, -28]) for (const r of [-24, 24]) prisme(c, loc(f, r), a, rect(-10, 10, -4, 4), 0, 16, PNEU); prisme(c, p, a, sym([48, 18], [42, 25], [-42, 25], [-47, 20]), 6, 22, '#ffb81f'); prisme(c, p, a, sym([20, 20], [-38, 21]), 22, 27, BLANC);
      const h = pr(loc(-8, 0).x, loc(-8, 0).y, 40); c.save(); c.translate(h[0], h[1] - 8 * h[2]); c.scale(0.56 * h[2], 0.56 * h[2]); if (o.colere) c.translate(Math.sin(t * 60) * 4, 0); octave(c, { t, mood: o.colere ? 'effort' : o.fini ? 'content' : 'grogne', look: 0 }); c.restore();
      for (const r of [-1, 1]) { const on = Math.sin(t * 14) * r > 0, q = pr(loc(-40, r * 15).x, loc(-40, r * 15).y, 30); dot(c, q[0], q[1], (on ? 9 : 6) * q[2], on ? '#ff8a2b' : '#b8641c'); if (on) dot(c, q[0] - 2, q[1] - 2, 3 * q[2], '#ffe9c4'); }
      if (o.fini) { const q = pr(loc(10, -20).x, loc(10, -20).y, 70); c.save(); c.translate(q[0], q[1]); c.rotate(Math.sin(t * 9) * 0.3); c.fillStyle = ENCRE; c.fillRect(-2, -30, 4, 50); c.lineWidth = 4; c.strokeStyle = BLANC; c.fillStyle = '#1f9d63'; c.beginPath(); c.moveTo(2, -30); c.quadraticCurveTo(18, -38, 36, -28); c.lineTo(36, -4); c.quadraticCurveTo(18, -14, 2, -6); c.closePath(); c.stroke(); c.fill(); c.restore(); }
    }];
  }
  function draw(c, t) {
    SP ??= { pneus: [0, 1].map(n => sprite(60, (x, m) => { for (let i = 0; i < 3; i++) cyl(x, m, m + 14 - i * 11, 17, 10, (i + n) % 2 ? BLANC : ROUGE); dot(x, m, m - 18, 6, PNEU); })), rond: ['#3fae62', '#2f9c74', '#6cc04a'].map(q => sprite(96, (x, m) => arbre(x, m, q, 1))), pin: ['#2f8f6a', '#2a7f7a', '#3f9c58'].map(q => sprite(96, (x, m) => arbre(x, m, q, 0))), buis: ['#ff8ac2', '#ffd23f', '#ffffff'].map(q => sprite(96, (x, m) => { dot(x, m + 2, m + 14, 28, dark('#3fae62', 0.26)); dot(x, m - 1, m + 9, 26, '#3fae62'); for (let i = 0; i < 7; i++) dot(x, m + Math.cos(i * 2.4) * (6 + i * 2.2), m + 6 + Math.sin(i * 2.4) * (5 + i * 2), 4.4, q); })) }; decor ??= plante();
    camera(); visibles(); pelouse(c); piste(c, t); tapis(c, t); const L = [], voit = (x, y, m = 0) => { const [f, u] = FL(x, y); return f > -330 - m && f < 1500 && Math.abs(u) < 240 + m + (f + 330) * 0.17 ? f : null; };
    for (const q of decor) { if (Math.abs(q.y - cy) > 1700) continue; const f = voit(q.x, q.y, 120); if (f !== null) L.push([f, () => objet(c, q, t)]); }
    C.stands.forEach((q, i) => { const p = at(q.s); if (voit(p.x, p.y, 300) !== null) stand(c, q, i, t, L); });
    const arche = (s, ...a) => { const p = at(s), f = voit(p.x, p.y, 100); if (f !== null) L.push([f, () => portique(c, s, ...a)]); }; arche(DEB + 400, '', 0, true); C.secteurs.forEach((q, n) => { if (n < 14 && n >= g.sec - 1) arche(q.s1, `+${Math.round(bonus[n + 1])} s`, 1); });
    for (const r of e.rivaux) if (Math.abs(r.s - e.s) < 1500) { const p = rivale(r), f = voit(p.x, p.y); if (f !== null) L.push([f, () => monoplace(c, p, p.h + p.k * 30, LIVREES[r.c], { casque: light(LIVREES[r.c], 0.6), braque: p.k * 40, frein: (C.meute[Math.round(r.s / DS) + 2] || 300) * r.al < r.v - 2 ? 1 : 0, t })]); }
    for (const o of e.octs) { if (Math.abs(o.x - e.s) > 1500) continue; const q = securite(c, o, t); if (q) { const f = voit(q[0].x, q[0].y); if (f !== null) L.push([f, q[1]]); } }
    const p = moi(), a = p.h + d.lacet + (d.tour > 0 ? (1 - (1 - d.tour) ** 2) * TAU * 2 : 0) + e.dep * 0, eau = mouillee(C, e.s);
    L.push([FL(p.x, p.y)[0], () => {
      if (e.aspi > 0.3) { c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const u = (t * 3 + i * 0.37) % 1, r = (i - 2.5) * 13, A = at(e.s + 130 - u * 210, p.o + r), B = at(e.s + 90 - u * 210, p.o + r), q = pr(A.x, A.y, 20), w = pr(B.x, B.y, 20); c.strokeStyle = BLANC; c.globalAlpha = 0.75 * e.aspi * Math.sin(u * Math.PI); c.lineWidth = 4; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(w[0], w[1]); c.stroke(); } c.globalAlpha = 1; }
      monoplace(c, p, a, ROUGE, { z: d.saut * 14 + (e.off > 16 || e.grav > 0 ? Math.abs(Math.sin(t * 40)) * 3 : 0), braque: clamp(p.k * 60 + d.lacet * 0.8, -0.5, 0.5), frein: d.frein, flamme: g.appui || g.fini || g.s === 'grille' ? 0 : clamp(e.turbo, 0, 1.2), roues: !(e.service > 0 && d.saut > 0.9 && Math.sin(t * 30) > 0.2), t });
      if (d.joie > 0 || d.peur > 0 || d.ko > 0) { const q = pr(p.x, p.y, 52); c.save(); c.translate(q[0], q[1]); c.scale(0.8, 0.8); if (d.ko > 0) for (let i = 0; i < 3; i++) { const u = t * 7 + i * TAU / 3; c.save(); c.translate(Math.cos(u) * 22, Math.sin(u) * 7); c.fillStyle = JAUNE; c.beginPath(); for (let j = 0; j < 10; j++) c.lineTo(Math.cos(j * TAU / 10) * (j % 2 ? 4 : 9), Math.sin(j * TAU / 10) * (j % 2 ? 4 : 9)); c.fill(); c.restore(); } c.restore(); }
    }]);
    for (const q of d.pous) { const f = FL(q.x, q.y)[0]; L.push([f - 20, () => { const w = pr(q.x, q.y, q.z), u = q.t / q.l; c.globalAlpha = 0.85 * (1 - u * u); dot(c, w[0], w[1], q.r * w[2] * (0.7 + u), q.col); c.globalAlpha = 1; }]); }
    L.sort((A, B) => B[0] - A[0]); for (const q of L) q[1]();
    const v = virages[e.iv], st = C.stands[e.ip], box = st && st.s < (v?.s0 ?? 1e9);                     // l'anneau se vide jusqu'à la bonne vitesse
    if (g.appui && !g.fini && e.v > 30 && !e.octs[e.io]?.on && !e.service && !e.grav && !e.course) { const q = pr(p.x, p.y, 8), vb = box ? 0 : v?.v ?? 0, u = clamp((e.v - vb) / 380, 0, 1); if (u > 0.01) { c.lineCap = 'butt'; c.strokeStyle = ENCRE; c.globalAlpha = 0.35; c.lineWidth = 11; c.beginPath(); c.arc(q[0], q[1], 58, 0, TAU); c.stroke(); c.globalAlpha = 1; c.strokeStyle = u > 0.5 ? ROUGE : u > 0.2 ? '#ff8a2b' : JAUNE; c.lineWidth = 8; c.beginPath(); c.arc(q[0], q[1], 58, -Math.PI / 2, -Math.PI / 2 + u * TAU); c.stroke(); } }
    const { x0, y0, x1, y1 } = view; if (eau) { c.strokeStyle = '#e3efff'; c.lineWidth = 2; c.globalAlpha = 0.6; c.beginPath(); for (let i = 0; i < 46; i++) { const x = x0 + (alea(i) * 1.2 - 0.1) * (x1 - x0), y = y0 + (alea(i + 50) + t * (1.7 + alea(i + 90))) % 1 * (y1 - y0); c.moveTo(x, y); c.lineTo(x - 5, y + 24); } c.stroke(); c.globalAlpha = 1; }
    if (g.fini) {                                                // Octave abaisse le drapeau à damier
      const u = back(clamp((d.fin - 0.15) / 0.35, 0, 1)), Y = y1 + 90 - u * 190; c.save(); c.translate(292, Y); c.scale(1.25, 1.25); const r = Math.sin(t * 7) * 0.22 - 0.35; octave(c, { t, mood: e.s > 14000 ? 'content' : 'grogne', arms: i => i === 0 ? [-52, -36 + Math.sin(t * 7) * 8] : null }); c.translate(-52, -36 + Math.sin(t * 7) * 8); c.rotate(r); c.fillStyle = '#7a4a34'; c.fillRect(-3, -96, 6, 112); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? ENCRE : BLANC; const w = Math.sin(t * 9 + i * 0.8) * i * 1.1; c.fillRect(-3 - (i + 1) * 15, -96 + j * 15 + w, 15.4, 15.4); } c.restore();
      if (d.fin > 0.4) { label(c, 'Temps écoulé', W / 2, 176, 28 * back(clamp((d.fin - 0.4) / 0.25, 0, 1)), BLANC); label(c, g.verdict, W / 2, 218, 18 * back(clamp((d.fin - 0.55) / 0.25, 0, 1)), pal.high); }
    } else if (d.msg) { const q = d.msg; c.globalAlpha = clamp((q.d - q.t) / 0.2, 0, 1); label(c, q.s, W / 2, 132, q.size * back(clamp(q.t / 0.18, 0, 1)), q.col); c.globalAlpha = 1; }
  }
  return { g, update, draw, down, up: lache, cancel: lache, lift() {}, hint: [W / 2, 588] };
}
