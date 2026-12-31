// Panier volant : chaque tape relance le ballon en l'air, vers le panier. Il doit retomber dedans par le dessus, puis le panier change de côté.
// Un panier net fait monter la série, donc la valeur de tous les suivants. Le cercle ou Octave la coupent en deux. Chaque panier rend un peu moins de temps.
// Monde : l'écran, sans caméra. Le ballon rebondit partout : sol, murs, cercle. Rien ne tue, tout coûte du temps.
import { W, TAU, clamp, lerp, back, nf, light, dark, label, sprite, shadow } from '../core.js';
import { pepin, octave } from '../perso.js';

// Bords du terrain, rayon du fer, hauteur du filet
export const MUR = 26, SOL = 642, HAUT = 92, FER = 4, FILET = 46;
// Réglages mesurés au robot (test/bots/basket-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { c0: 14, max: 14, max1: 9, serre: 0.25, r0: 3.6, r1: 0.075, rmin: 0.5, stop: 76, d0: 43, d1: 35, clear: 118, mur: 0.75, base: 10, monte: 1, centre: 10, serie: 10, or: 3, orl: 50, oct: 28, aide: 8, mob: 72 };
// Rayon, poids, élan vers le haut, vitesse, rebond : chaque ballon demande un autre rythme de tapes
export const BALLES = {
  orange: { r: 19, g: 1500, j: 560, v: 185, e: 0.74 },
  quille: { r: 20, g: 2150, j: 620, v: 175, e: 0.3 },
  plage: { r: 25, g: 620, j: 330, v: 150, e: 0.86 },
};
export const cercleY = (p, t) => p.y + (p.a ? p.a * Math.sin(t * p.w + p.f) : 0);
export const octY = (p, t) => cercleY(p, t) + 20 + 80 * Math.sin(t * 2 + p.fo), octX = p => p.x - p.s * 106;
// Une tape : le ballon repart vers le haut et vers le panier. S'il est coincé dessous ou contre le mur, il ressort d'abord.
export function tape(b, p) { const q = BALLES[p.k]; b.vy = -q.j; b.vx = (b.recul ? -p.s : p.s) * q.v; b.touche = false; b.planche = false; }
/* ---------- Le vol : pur, partagé par le jeu et les robots. b : { x, y, vx, vy, t, recul, touche, planche, or, ko }, p : le panier ---------- */
// Rend ce qui vient d'arriver : sol, plafond, mur, planche, anneau, dessous, filet, or, contre ou panier.
export function vole(b, p, dt) {
  const q = BALLES[p.k], c = p.s, r = q.r, y0 = b.y, x0 = b.x, h0 = cercleY(p, b.t); b.t += dt; const h = cercleY(p, b.t), vh = (h - h0) / dt; let ev = '';
  b.vy += q.g * dt; if (b.vy > 0 && y0 < h && y0 > h - 95 && Math.abs(x0 - p.x) < p.l) b.vx -= (x0 - p.x) * P.aide * dt; b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.y > SOL - r) { b.y = SOL - r; if (b.vy > 60) { ev = 'sol'; b.force = b.vy; } b.vy = b.vy > 60 ? -b.vy * q.e : 0; b.vx *= b.vy ? 0.9 : 1 - 2 * dt; }
  if (b.y < HAUT + r) { b.y = HAUT + r; if (b.vy < 0) { b.vy = -b.vy * 0.3; ev = 'plafond'; } }
  for (const s of [-1, 1]) { const m = s < 0 ? MUR + r : W - MUR - r; if ((b.x - m) * s > 0) { b.x = m; b.vx = -s * Math.max(60, Math.abs(b.vx) * P.mur); if (s === c) { b.recul = true; if (b.y < h) b.planche = b.y > h - 112; } ev = s === c && b.planche ? 'planche' : 'mur'; } }
  if (b.recul && (p.x - b.x) * c > P.clear) b.recul = false;
  const dx = b.x - p.x, av = y0 - h0, ap = b.y - h;
  if (av <= 0 && ap > 0 && Math.abs(dx) < p.l) { b.dx = dx; return 'panier'; }
  if (ap > 0 && ap < FILET + r && b.vy < vh && Math.abs(dx) < p.l && ap - r < 4) { b.vy = vh + Math.max(60, (vh - b.vy) * 0.35); b.recul = true; ev = 'dessous'; }
  else if (ap > 6 && ap < FILET && (b.x - (p.x - c * p.l)) * c > -r && (x0 - p.x) * c < 0 && b.vx * c > 0) { b.vx *= -0.5; b.recul = true; ev = 'filet'; }
  for (const s of [-1, 1]) {
    const nx = b.x - (p.x + s * p.l), ny = ap, d = Math.hypot(nx, ny); if (d >= r + FER || !d) continue;
    const ux = nx / d, uy = ny / d, v = b.vx * ux + (b.vy - vh) * uy; b.x += ux * (r + FER - d); b.y += uy * (r + FER - d);
    if (v < 0) { b.vx -= 1.5 * v * ux; b.vy -= 1.5 * v * uy; if (v < -50) { ev = 'anneau'; b.force = -v; } } b.touche = true;
  }
  if (p.or && !b.or && (y0 - p.or.y) * (b.y - p.or.y) <= 0 && Math.abs(b.x - p.or.x) < P.orl) { b.or = true; ev = 'or'; }
  if (p.oct && !b.ko) { const nx = b.x - octX(p), ny = b.y - octY(p, b.t), d = Math.hypot(nx, ny); if (d < r + P.oct) { b.ko = 0.5; b.vx = -c * 300; b.vy = ny < 0 ? -160 : 200; b.touche = b.planche = false; ev = 'contre'; } }
  if (b.ko) b.ko = Math.max(0, b.ko - dt);
  return ev;
}
/* ---------- Les paniers, tirés d'avance : un élément neuf tous les deux ou trois paniers, puis tout se mélange. ---------- */
function partie(r) {
  const l = []; let s = r.pick([-1, 1]), y = 0; const paquet = [], hauts = [];
  for (let n = 0; n < 90; n++) {
    const u = clamp(n / 30, 0, 1), p = { n, s, k: 'orange', l: lerp(P.d0, P.d1, u) };
    let genre = ['', '', 'quille', '', 'or', 'or', 'mobile', 'mobile', 'plage', 'or', 'oct', 'oct', 'quille'][n];
    if (genre == null) { if (!paquet.length) paquet.push(...r.shuffle(n < 24 ? ['mobile', 'oct', 'or oct', 'quille', 'or mobile', 'plage'] : ['mobile oct', 'or oct', 'or mobile', 'quille mobile', 'plage or', 'or oct'])); genre = paquet.pop(); }
    p.genre = genre; const a = x => genre.includes(x); if (a('quille')) p.k = 'quille'; if (a('plage')) { p.k = 'plage'; p.l += 7; }
    const y0 = y; if (!hauts.length) hauts.push(...r.shuffle([275, 320, 365, 410, 455, 500])); y = n ? hauts.pop() + r.range(-14, 14) : 560; if (Math.abs(y - y0) < 40) y += y < 390 ? 60 : -60; if (n === 2) y = 495;       // la première boule de quille, si lourde, a un panier bas
    p.y = y; p.x = s > 0 ? W - MUR - 10 - p.l : MUR + 10 + p.l; p.f = r() * TAU; p.w = 2.4; p.a = a('mobile') ? P.mob : 0; p.oct = a('oct'); p.fo = r() * TAU;
    if (a('or')) p.or = { x: W / 2 + r.range(-20, 20) - (p.oct ? s * 45 : 0), y: y < 388 ? r.range(440, 510) + (p.oct ? 25 : 0) : r.range(255, 320) };
    l.push(p); s = -s;
  }
  return l;
}
const VIOLET = '#5a2bc4', NUIT = '#341a80', FEU = ['#ffe14d', '#ff9a2e', '#f0362f'], OR = '#ffc21f', ENCRE = '#1b1035', CHAUD = 4;       // série à partir de laquelle le ballon flambe
const ANNONCES = { quille: 'Boule de quille !', or: 'Anneau d’or : ×3', mobile: 'Le panier bouge !', plage: 'Ballon de plage !', oct: 'Octave au contre !' };
export function create(env) {
  const { snd, fx, rng, view, vib, pal } = env, paniers = partie(rng), p0 = paniers[0];
  const b = { x: p0.x - p0.s * BALLES.orange.v * 0.9, y: 420, vx: 0, vy: 0, t: 0, recul: false, touche: false, planche: false, or: false, ko: 0 };
  const g = { b, paniers, i: 0, s: 0, t: 0, chrono: P.c0, serie: 0, nets: 0, pts: 0, dedans: 0, attend: false, parti: false, buzzer: 0, contres: 0, ors: 0, fers: 0, banques: 0 };
  const d = { rot: 0, vrot: 1, ecrase: 0, filet: 0, vf: 0, penche: 0, tremble: 0, neuf: 1, foule: 0, msg: null, trace: [], vieux: null, coach: { x: W / 2, v: 0, joie: 0 }, choc: 0, bip: 9, fin: 0, vus: new Set(), pan: 0 };
  const ici = () => paniers[g.i]; g.ici = ici;
  const dire = (s, col = '#ffffff', size = 25, l = 1) => { d.msg = { s, col, size, t: 0, d: l }; };
  env.side(P.c0 + ' s');

  function finit() {
    if (g.fini) return; g.fini = true; env.end(1.5); const n = g.i, r = g.nets / Math.max(1, n);
    g.verdict = g.dedans > 0 && g.buzzer ? 'Au buzzer ! Panier ×2' : !g.s ? 'Tape pour faire rebondir.' : n < 6 && g.s > g.t * 2.4 ? 'Tape moins, laisse-le retomber.' : n < 4 ? 'Passe par-dessus le cercle.' : g.contres > 3 && g.contres > n * 0.22 ? 'Passe par-dessus Octave.' : r < 0.65 ? 'Vise le milieu du cercle.' : n > 14 && g.ors < 3 ? 'Passe dans l’anneau d’or.' : n > 20 ? 'Quel toucher de balle !' : 'Arrête-toi juste au-dessus.';
    if (n > 11) snd.win(); else snd.tone(330, 0.5, { type: 'triangle', v: 0.1, to: 200 });
  }
  function marque() {
    const p = ici(), q = BALLES[p.k], net = !b.touche, avant = g.serie, X = clamp(p.x, 74, 326), y = cercleY(p, b.t);
    if (net) { g.nets++; g.serie = Math.min(P.serie, g.serie + 1); } else { g.fers++; g.serie >>= 1; } if (b.planche && net) g.banques++; if (b.or) g.ors++;
    const m = Math.max(1, g.serie), c = 1 - clamp(Math.abs(b.dx) / (p.l - q.r), 0, 1), v = Math.round((P.base + P.monte * g.i + (net ? P.centre * c : 0)) * m * (b.or ? P.or : 1) * (p.k === 'quille' ? 1.5 : 1) * (g.buzzer ? 2 : 1));
    g.pts += v; env.score(g.pts); if (!g.buzzer) g.chrono = Math.min(Math.max(P.max1, P.max - P.serre * g.i), g.chrono + Math.max(P.rmin, P.r0 - P.r1 * g.i) * clamp((P.stop - g.t) / 20, 0, 1));
    g.dedans = 0.14; d.vieux = { p, y, t: 0, feu: g.serie >= CHAUD, pose: 0, v: 0, a: 0 }; d.neuf = 0; d.filet = 0.2; d.vf = clamp(b.vy / 90, 3, 9); d.foule = 1; d.coach.joie = 0.9; d.pan = 1;
    fx.text(X, y < 330 ? y + 100 : y - 34, '+' + nf(v), b.or ? OR : '#ffffff', Math.min(20 + m * 1.6, 36), 0.85); vib(net ? 14 : 8);
    if (net) { snd.noise(0.22, { v: 0.13, f: 2600, to: 900 }); snd.note(g.serie + 3); if (g.serie > 2) snd.note(g.serie + 5, { at: 0.07 }); fx.shake(1.5 + m * 0.35); fx.burst(p.x, y + 34, ['#ffffff', light(VIOLET, 0.5)], 8 + m, { sp: 130 + m * 14, r: 4 }); }
    else { snd.pop(5); snd.noise(0.16, { v: 0.08, f: 1800, to: 800 }); }
    if (g.buzzer) { snd.win(); fx.shake(9); fx.ring(p.x, y, '#ffffff', 14, 130, 0.5, 12); }
    else if (p.k === 'quille') { dire('Pas prévu pour ça !', '#ffffff', 23, 1.3); snd.tone(900, 0.3, { type: 'square', v: 0.05, to: 180 }); snd.noise(0.3, { v: 0.16, f: 900, to: 200 }); fx.shake(9); fx.freeze(0.07); vib([30, 20, 50]); d.vieux.casse = true; d.vieux.v = 60; fx.burst(p.x + p.s * p.l, y - 30, ['#ffffff', '#d9cffa', VIOLET], 16, { sp: 240, r: 6 }); }
    else if (net && g.serie === CHAUD) { dire('En feu !', FEU[0], 31); snd.good(); fx.ring(p.x, y + 20, FEU[1], 12, 90, 0.4, 10); } else if (g.serie === P.serie && avant < P.serie) { dire('Intouchable ! ×10', FEU[0], 27); snd.win(); }
    if (!net && avant >= CHAUD && g.serie < CHAUD) eteint(b.x, y);
    if (g.buzzer) { g.i++; finit(); g.i--; }
  }
  function eteint(x, y) { snd.noise(0.5, { v: 0.1, f: 5000, to: 1500, q: 0.5 }); fx.text(clamp(x, 80, 320), y + 60, 'Pschitt', '#d9cffa', 19, 0.8); fx.burst(x, y, ['#ffffff', '#d9cffa'], 12, { sp: 80, r: 8, g: -160 }); }
  function gicle(b, p) { tape(b, p); d.ecrase = 1; d.vrot = Math.sign(b.vx) * (4 + Math.random() * 3); const h = clamp((SOL - b.y) / 520, 0, 1); snd.tone(230 + h * 260, 0.11, { type: 'triangle', v: 0.13, to: 420 + h * 420 }); if (p.k === 'quille') snd.thud(0.16); fx.burst(b.x, b.y + BALLES[p.k].r, '#ffffff', 4, { sp: 90, r: 3.5, up: -60, life: 0.3 }); vib(6); }
  function tapeIci() { if (g.fini || g.buzzer) return; g.s++; g.parti = true; if (g.dedans > 0) { g.attend = true; return; } gicle(b, ici()); }
  function suivant() {                                          // le ballon sort du filet, le panier d'en face est déjà là
    g.i++; const p = ici(); Object.assign(b, { vx: p.s * 40, vy: 250, t: 0, recul: false, touche: false, planche: false, or: false, ko: 0 }); d.trace.length = 0;
    if (p.k !== paniers[g.i - 1].k) { fx.burst(b.x, b.y, ['#ffffff', p.k === 'orange' ? '#ff8636' : p.k === 'quille' ? '#2f56c8' : '#ff5d8f'], 12, { sp: 170, r: 6, g: 60 }); snd.pop(p.k === 'quille' ? 0 : 9); }
    for (const k of ['quille', 'plage', 'oct', 'mobile', 'or']) if (p.genre.includes(k) && !d.vus.has(k)) { d.vus.add(k); dire(ANNONCES[k], '#ffffff', 24, 1.3); break; }
    if (g.attend) { g.attend = false; gicle(b, p); }
  }
  function choc(ev) {
    const p = ici(), y = cercleY(p, b.t);
    if (ev === 'panier') { if (g.fini) return; marque(); }
    else if (ev === 'sol') { if (b.force > 130) { snd.thud(clamp(b.force / 2600, 0.08, 0.4) * (p.k === 'quille' ? 1.6 : 1)); if (p.k === 'quille') fx.shake(5); d.ecrase = -clamp(b.force / 900, 0.2, 1); fx.burst(b.x, SOL, '#cbb6ff', 5, { sp: 90, r: 4, up: 40 }); } if (g.buzzer && !g.fini) finit(); }
    else if (ev === 'anneau') { if (b.force > 90) { const v = clamp(b.force / 6000, 0.02, 0.07); snd.tone(740, 0.16, { type: 'square', v, to: 690 }); snd.tone(1130, 0.24, { v }); d.tremble = 1; fx.burst(b.x, y, '#ffffff', 4, { sp: 120, r: 3 }); fx.shake(2); } }
    else if (ev === 'mur' || ev === 'planche') { snd.thud(0.16); d.ecrase = -0.4; if (ev === 'planche') d.pan = 0.6; fx.burst(b.x + Math.sign(-b.vx) * 18, b.y, '#ffffff', 4, { sp: 100, r: 3 }); }
    else if (ev === 'plafond') { snd.thud(0.12); d.ecrase = -0.4; } else if (ev === 'dessous' || ev === 'filet') { snd.noise(0.1, { v: 0.05, f: 1500 }); d.penche = p.s * 0.5; if (ev === 'dessous') d.vf = -4; }
    else if (ev === 'or') { snd.good(); fx.ring(p.or.x, p.or.y, OR, 20, 90, 0.4, 9); fx.burst(p.or.x, p.or.y, [OR, '#ffffff'], 14, { sp: 200, r: 5 }); fx.text(p.or.x, p.or.y - 26, '×3', OR, 30, 0.8); vib(16); }
    else if (ev === 'contre') { const a = g.serie; g.contres++; g.serie >>= 1; d.choc = 0.7; snd.thud(0.4); snd.tone(300, 0.3, { type: 'sawtooth', v: 0.07, to: 110 }); fx.shake(8); fx.freeze(0.05); vib([20, 20, 30]); fx.text(clamp(b.x, 90, 310), b.y - 40, 'Contré !', '#ffffff', 25, 0.8); fx.ring(b.x, b.y, '#ffffff', 10, 60, 0.3, 9); if (a >= CHAUD && g.serie < CHAUD) eteint(b.x, b.y); }
  }
  function update(dt) {
    anime(dt); if (g.fini) { d.fin += dt; if (g.dedans > 0) { g.dedans -= dt; b.y += 330 * dt; if (g.dedans <= 0) { g.i++; Object.assign(b, { vy: 250, vx: 0, t: 0, or: false }); } } else { const e = vole(b, { ...ici(), oct: false, or: null }, dt); if (e !== 'panier') choc(e); } return; }
    g.t += dt;
    if (!g.parti) { if (g.t > 2.5) g.parti = true; return; }     // le ballon flotte jusqu'à la première tape
    if (g.buzzer) { if ((g.buzzer -= dt) <= 0) { g.buzzer = 1e-6; finit(); return; } }
    else if ((g.chrono -= dt) <= 0) { g.chrono = 0; g.attend = false; g.buzzer = 1.3; env.side('0 s', true); snd.tone(196, 0.7, { type: 'sawtooth', v: 0.1 }); snd.tone(247, 0.7, { type: 'sawtooth', v: 0.07 }); if (b.y < SOL - 60) dire('Dernier tir…', '#ffffff', 24, 1.2); }
    else { const n = Math.ceil(g.chrono); env.side(n + ' s', n < 4); if (n < 4 && n < d.bip) snd.tone(880, 0.08, { type: 'square', v: 0.05 }); d.bip = n; }
    if (g.dedans > 0) { const p = d.vieux.p; g.dedans -= dt; b.x += (p.x - b.x) * dt * 18; b.y += 330 * dt; if (g.dedans <= 0) suivant(); return; }
    choc(vole(b, ici(), dt));
  }
  function anime(dt) {
    if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null;
    d.rot += d.vrot * dt * (g.parti ? 1 : 0.25); d.ecrase -= d.ecrase * dt * 9; d.neuf = Math.min(1, d.neuf + dt * 4); d.foule = Math.max(0, d.foule - dt * 0.9); d.tremble = Math.max(0, d.tremble - dt * 3); d.choc = Math.max(0, d.choc - dt); d.pan = Math.max(0, d.pan - dt * 3);
    d.vf += (-d.filet * 260 - d.vf * 9) * dt; d.filet += d.vf * dt; d.penche -= d.penche * dt * 6;
    const k = d.coach, dx = b.x - k.x; k.joie = Math.max(0, k.joie - dt); k.v += (clamp(dx * 2.4, -170, 170) - k.v) * dt * 5; k.x = clamp(k.x + k.v * dt, 60, 340);
    const v = d.vieux; if (v) { v.t += dt; if (v.casse && v.t > 0.12) { v.v += 1500 * dt; v.y += v.v * dt; if (v.y > SOL - 16) { v.y = SOL - 16; if (!v.pose) { v.pose = v.t; snd.thud(0.6); snd.noise(0.4, { v: 0.2, f: 700, to: 120 }); fx.shake(13); vib(50); fx.burst(v.p.x, SOL, ['#cbb6ff', '#ffffff', VIOLET], 20, { sp: 230, r: 7, up: 80 }); } v.v = v.v > 200 ? -v.v * 0.25 : 0; } v.a = Math.min(1, v.a + dt * 2.6); } if (v.t > (v.casse ? 2 : 0.6)) d.vieux = null; }
    if (g.parti && !(g.dedans > 0)) { d.trace.push(b.x, b.y); if (d.trace.length > 44) d.trace.splice(0, 2); }
  }

  /* ---------- Dessin ---------- */
  let SP = null; const im = (c, s, x, y, n) => c.drawImage(s, x - n / 2, y - n / 2, n, n), dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
  const rect = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }, poly = (c, col, ...l) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]); c.closePath(); c.fill(); };
  const alea = n => { const q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); };                                              // décor seulement
  function fan(c, m, i) {                                       // un supporteur, bras levés, teintes éteintes pour laisser la vedette au ballon
    const col = ['#d9839a', '#b87bc4', '#e09a72', '#9a83d6'][i % 4], o = '#4a2a63'; c.strokeStyle = dark(col, 0.1); c.lineWidth = 7; c.lineCap = 'round';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(m + s * 13, m + 6); c.quadraticCurveTo(m + s * 25, m - 2, m + s * 22, m - 18); c.stroke(); dot(c, m + s * 22, m - 19, 5, light(col, 0.2)); }
    c.fillStyle = dark(col, 0.18); c.beginPath(); if (i % 2) c.roundRect(m - 17, m - 16, 34, 50, 16); else { c.moveTo(m, m - 26); c.quadraticCurveTo(m + 21, m - 4, m + 18, m + 34); c.lineTo(m - 18, m + 34); c.quadraticCurveTo(m - 21, m - 4, m, m - 26); } c.fill(); c.save(); c.clip(); c.fillStyle = col; c.beginPath(); c.ellipse(m - 5, m + 4, 18, 34, 0, 0, TAU); c.fill(); c.restore();
    if (i % 4 === 1 || i % 4 === 2) { dot(c, m, m - 3, 8, '#fff3e2'); dot(c, m, m - 3, 3.6, o); } else for (const s of [-1, 1]) dot(c, m + s * 6.5, m - 3, 3.4, o); c.fillStyle = o; c.beginPath(); c.arc(m, m + 9, 5, 0, Math.PI); c.fill();
  }
  function decor(c, t) {
    const x0 = view.x0 - 24, x1 = view.x1 + 24, y0 = view.y0 - 24, y1 = view.y1 + 24, w = x1 - x0; c.fillStyle = pal.bg; c.fillRect(x0, y0, w, y1 - y0);
    dot(c, 290, 300, 330, '#ffdfb6'); dot(c, 290, 300, 215, '#ffe7c8');                                                                    // grand soleil bas, une planète à anneau
    c.save(); c.translate(104, 236); c.rotate(-0.28); const A = (a, z) => { c.strokeStyle = '#fff1dc'; c.lineWidth = 8; c.beginPath(); c.ellipse(0, 0, 84, 20, 0, a, z); c.stroke(); }; A(Math.PI, TAU); dot(c, 0, 0, 46, '#f3a78c'); c.save(); c.clip(); dot(c, -9, -10, 45, '#f9bb9b'); dot(c, -18, -16, 9, '#f3a78c'); dot(c, 10, 6, 12, '#f3a78c'); dot(c, 14, -24, 6, '#f3a78c'); c.restore(); A(0, Math.PI); c.restore();
    for (let i = 0; i < 3; i++) { const x = x0 - 60 + ((t * (5 + i * 2) + i * 190) % (w + 120)), y = 150 + i * 88; c.fillStyle = '#fff1dc'; c.beginPath(); c.roundRect(x - 34, y, 68, 14, 7); c.roundRect(x - 16, y - 10, 40, 16, 8); c.fill(); }
    for (const [col, vit, base, h0, l] of [['#f7bb93', '#ffd9a8', 560, 150, 52], ['#eb9f8b', '#ffd2a0', 590, 100, 64]]) for (let k = Math.floor(x0 / l) - 1; k * l < x1; k++) {      // la ville, deux plans
      const a = alea(k * 3.1 + h0), X = k * l, h = h0 * (0.45 + a), y = base - h; c.fillStyle = col; c.beginPath(); if (a > 0.62) { c.arc(X + l / 2, y + l / 2, l / 2, Math.PI, TAU); c.rect(X, y + l / 2 - 1, l, h + 60); } else c.roundRect(X, y, l - 5, h + 90, [8, 8, 0, 0]); c.fill(); if (a < 0.3) c.fillRect(X + l * 0.4, y - 22, 4, 24);
      c.fillStyle = vit; for (let q = 0; q < 6; q++) if (alea(k * 7 + q + h0) > 0.4) c.fillRect(X + 11 + (q % 2) * 18, y + 26 + (q >> 1) * 22, 9, 11);
    }
    for (const [y, dec, n] of [[568, 0, 62], [598, 23, 70]]) for (let k = Math.floor((x0 - 40) / 46); k * 46 < x1 + 40; k++) { const i = ((k * 3 + dec) % 4 + 4) % 4, s = Math.abs(Math.sin(t * (d.foule > 0 ? 9 : 2.2) + k * 1.9 + dec)); im(c, SP.fan[i], k * 46 + dec, y - s * (2 + d.foule * 16), n); }
    c.fillStyle = dark('#c2618b', 0.18); c.fillRect(x0, 611, w, 40); c.fillStyle = '#d9779a'; c.fillRect(x0, 607, w, 7);                                            // la rambarde et ses chevrons
    c.strokeStyle = '#e795ae'; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; for (let k = Math.floor(x0 / 66); k * 66 < x1; k++) { const X = k * 66 + 20; c.beginPath(); c.moveTo(X, 619); c.lineTo(X + 8, 626); c.lineTo(X, 633); c.moveTo(X + 13, 619); c.lineTo(X + 21, 626); c.lineTo(X + 13, 633); c.stroke(); }
    c.fillStyle = '#7a4adb'; c.fillRect(x0, 638, w, y1 - 638); c.fillStyle = '#8b5ee6'; c.fillRect(x0, 638, w, 6);                                                     // le parquet
    c.fillStyle = '#7142cf'; for (let k = -9; k < 10; k++) if (k % 2) poly(c, '#7142cf', 200 + k * 34, 644, 200 + (k + 1) * 34, 644, 200 + (k + 1) * 62, y1, 200 + k * 62, y1);
    c.strokeStyle = '#c6aefb'; c.lineWidth = 5; c.beginPath(); c.ellipse(200, 694, 78, 21, 0, 0, TAU); c.moveTo(200, 646); c.lineTo(200, y1); c.stroke();
  }
  function cadre(c, t) {                                         // murs matelassés, poutre et tableau suspendu
    const x0 = view.x0 - 24, x1 = view.x1 + 24, y0 = view.y0 - 24;
    for (const s of [-1, 1]) { const a = s < 0 ? x0 : W - MUR, l = s < 0 ? MUR - x0 : x1 - W + MUR; c.fillStyle = NUIT; c.fillRect(a, y0, l, 690 - y0); c.fillStyle = '#4a27a6'; for (let y = 104; y < 660; y += 62) { c.beginPath(); c.roundRect(s < 0 ? a - 8 : a + 4, y, l + 4, 54, 8); c.fill(); } c.fillStyle = '#26115f'; c.fillRect(s < 0 ? MUR - 3 : W - MUR, y0, 3, 690 - y0); c.fillStyle = 'rgba(20,10,46,.18)'; c.fillRect(a, 690, l, 9); }
const h = HAUT - 42; c.fillStyle = NUIT; c.fillRect(x0 - 30, h, x1 - x0 + 60, 42); c.fillStyle = '#4a27a6'; c.fillRect(x0 - 30, h, x1 - x0 + 60, 5); c.fillStyle = '#26115f'; c.fillRect(x0 - 30, HAUT - 5, x1 - x0 + 60, 5); c.strokeStyle = '#4a27a6'; c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath(); for (let k = -4; k < 22; k++) c.lineTo(k * 24, k % 2 ? HAUT - 9 : h + 9); c.stroke();
    for (const x of [82, 318]) { c.fillStyle = '#26115f'; c.beginPath(); c.moveTo(x - 9, HAUT - 2); c.lineTo(x + 9, HAUT - 2); c.lineTo(x + 17, HAUT + 15); c.lineTo(x - 17, HAUT + 15); c.fill(); c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(x, HAUT + 15, 17, 5, 0, 0, TAU); c.fill(); }
  }
  function tableau(c, t) {
    const u = g.chrono < 4 && g.parti, p = 1 + (u ? Math.max(0, Math.sin(t * 12)) * 0.06 : 0), n = Math.ceil(g.chrono); c.fillStyle = '#26115f'; c.fillRect(162, HAUT - 4, 5, 22); c.fillRect(233, HAUT - 4, 5, 22);
    rect(c, 137, 110, 126, 80, 14, dark(NUIT, 0.35)); rect(c, 137, 105, 126, 80, 14, NUIT); rect(c, 144, 112, 112, 44, 8, '#1b0d47'); const m = g.serie > 1; label(c, String(n), m ? 178 : 200, 135, 32 * p, u ? '#ff5a5a' : '#ffe14d', null); if (m) label(c, '×' + g.serie, 231, 136, 17 + 5 * d.foule, FEU[1], null);
    for (let i = 0; i < P.serie; i++) { const on = i < g.serie; dot(c, 151.5 + i * 10.8, 170, on ? 4.6 : 3.4, on ? FEU[i > 6 ? 0 : 1] : '#5b3bb5'); }      // une ampoule par panier net d'affilée
  }
  const filetX = (p, a, u) => p.x + Math.cos(a) * p.l * (1 - 0.4 * u + 0.35 * Math.max(0, d.filet) * Math.sin(u * 3.1)) + d.penche * u * 22, filetY = (y, a, u) => y + Math.sin(a) * 6 * (1 - u * 0.4) + u * FILET * clamp(1 + d.filet * 0.55, 0.5, 1.6);
  function filet(c, p, y, avant, col) {                          // mailles en losange, moitié arrière puis moitié avant
    const n = 5, a0 = avant ? 0 : Math.PI, A = i => a0 + i / n * Math.PI; c.lineCap = c.lineJoin = 'round';
    for (const [w, k] of avant ? [[5, '#8a62d8'], [2.6, col]] : [[3, '#b79be8']]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); for (const s of [0, 1]) for (let i = 0; i <= n; i++) for (let j = 0; j < 3; j++) { const i1 = i + ((j + s) % 2 ? 0.5 : 0), i2 = i + ((j + s) % 2 ? 0 : 0.5); if (i1 > n || i2 > n) continue; c.moveTo(filetX(p, A(i1), j / 3), filetY(y, A(i1), j / 3)); c.lineTo(filetX(p, A(i2), (j + 1) / 3), filetY(y, A(i2), (j + 1) / 3)); } c.stroke(); }
  }
  function planche(c, p, y, pan) {                               // vue de biais : bord proche au mur, bord lointain vers l'intérieur
    const s = p.s, X = s > 0 ? W - MUR : MUR, q = pan * 5 * s, a = X + s * 5 + q, z = X - s * 27 + q * 0.4; poly(c, dark(VIOLET, 0.4), a + s * 7, y - 108, a + s * 7, y + 12, a, y + 14, a, y - 106); poly(c, VIOLET, a, y - 106, a, y + 14, z, y - 8, z, y - 122); poly(c, '#ffffff', a - s * 4, y - 99, a - s * 4, y + 5, z + s * 4, y - 13, z + s * 4, y - 114); c.strokeStyle = VIOLET; c.lineWidth = 4; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(a - s * 11, y - 54); c.lineTo(a - s * 11, y - 8); c.lineTo(z + s * 10, y - 20); c.lineTo(z + s * 10, y - 64); c.closePath(); c.stroke();
    c.strokeStyle = dark(VIOLET, 0.35); c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x + s * p.l, y); c.lineTo(X - s * 6 + q, y - 4); c.stroke();
  }
  const cercle = (c, x, y, l, avant, col, w = 8) => { const a = avant ? 0 : Math.PI; c.lineCap = 'round'; c.strokeStyle = dark(col, 0.38); c.lineWidth = w; c.beginPath(); c.ellipse(x, y + 1.6, l, 7, 0, a, a + Math.PI); c.stroke(); c.strokeStyle = avant ? col : dark(col, 0.2); c.lineWidth = w - 2; c.beginPath(); c.ellipse(x, y, l, 7, 0, a, a + Math.PI); c.stroke(); if (avant) { c.strokeStyle = light(col, 0.5); c.lineWidth = 2.2; c.beginPath(); c.ellipse(x, y - 1, l, 7, 0, 1.9, 2.6); c.stroke(); } };
  const ROUGE = '#e8174f';
  function panier(c, p, y, avant, u, t, v) {                     // u : 0 rentré dans le mur, 1 en place
    c.save(); c.translate(p.s * (1 - u) * 150, 0); const col = '#ffffff', q = Math.sin(d.tremble * 26) * d.tremble * 3; if (!avant) { planche(c, p, y, v ? 0 : d.pan); cercle(c, p.x, y + q, p.l, false, ROUGE); filet(c, p, y + q, false, col); } else { filet(c, p, y + q, true, col); cercle(c, p.x, y + q, p.l, true, ROUGE); } c.restore();
  }
  function assis(c, p, y, t, mood) { c.save(); c.translate((p.s > 0 ? W - MUR - 8 : MUR + 8), y - 134); c.scale(1.05, 1.05); pepin(c, { t, mood, flap: mood === 'ko' ? 1 : 0.35 + Math.sin(t * 9) * 0.25 }); c.restore(); }
  function ballon(c, k, x, y, r, rot, t) {
    const v = Math.hypot(b.vx, b.vy), e = clamp(d.ecrase, -1, 1), a = Math.atan2(b.vy, b.vx), st = 1 + (g.parti ? clamp(v / 5200, 0, 0.13) : 0);
    c.save(); c.translate(x, y); if (e < 0) c.scale(1 - e * 0.16, 1 + e * 0.2); else { c.rotate(a); c.scale(st + e * 0.1, 1 / st - e * 0.06); c.rotate(-a); } const col = k === 'quille' ? '#2f56c8' : k === 'plage' ? '#ffffff' : '#f4641c';
    dot(c, 0, 0, r, dark(col, k === 'plage' ? 0.2 : 0.3)); c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip(); dot(c, -r * 0.13, -r * 0.15, r, col);
    c.save(); c.rotate(rot); if (k === 'plage') { for (const [i, q] of [[0, '#ff5d8f'], [2, '#ffc21f'], [4, '#22a7c9']]) { c.fillStyle = q; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r + 1, i * TAU / 6, (i + 1) * TAU / 6); c.fill(); } dot(c, 0, 0, r * 0.2, '#ffffff'); }
    else if (k === 'quille') for (const [X, Y] of [[-4, -8], [5, -8], [1, 1]]) dot(c, X, Y, 3.1, '#12205e');
    else { c.strokeStyle = ENCRE; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.moveTo(-r * 0.72, -r * 0.8); c.quadraticCurveTo(-r * 0.2, 0, -r * 0.72, r * 0.8); c.moveTo(r * 0.72, -r * 0.8); c.quadraticCurveTo(r * 0.2, 0, r * 0.72, r * 0.8); c.stroke(); } c.restore();
    c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-r * 0.42, -r * 0.5, r * 0.25, r * 0.15, -0.7, 0, TAU); c.fill(); c.restore(); c.restore();
  }
  function traine(c, t) {                                        // au-dessus de la série chaude, le ballon laisse des flammes
    const l = d.trace, n = l.length / 2, chaud = g.serie >= CHAUD && !g.fini, r = BALLES[ici().k].r; if (n < 3) return;
    if (!chaud) { c.lineCap = 'round'; c.strokeStyle = '#fff6e8'; for (let i = Math.max(1, n - 16); i < n; i++) { c.globalAlpha = (i - n + 17) / 17 * 0.55; c.lineWidth = r * 1.3 * (i - n + 17) / 17; c.beginPath(); c.moveTo(l[i * 2 - 2], l[i * 2 - 1]); c.lineTo(l[i * 2], l[i * 2 + 1]); c.stroke(); } c.globalAlpha = 1; return; }
    const f = 0.75 + 0.45 * g.serie / P.serie; for (const [k, z] of [[2, 1.24], [1, 0.95], [0, 0.6]]) { c.fillStyle = FEU[k]; c.beginPath(); for (let i = 0; i < n; i += 2) { const u = i / n, q = r * z * u * f * (0.85 + 0.3 * Math.sin(t * 30 + i * 2 + k)), x = l[i * 2] + Math.sin(t * 17 + i) * 3 * (1 - u), y = l[i * 2 + 1] - (1 - u) * 16; c.moveTo(x + q, y); c.arc(x, y, q, 0, TAU); } c.moveTo(b.x + r * z, b.y - 3); c.arc(b.x, b.y - 3, r * (k === 2 ? 1.3 : k ? 1.15 : 1), 0, TAU); c.fill(); }
  }
  function contreur(c, p, t) {                                   // Octave et son chapeau à hélice
    const x = octX(p) + p.s * (1 - back(d.neuf)) * 260, y = octY(p, b.t), v = Math.cos(b.t * 2 + p.fo), h = d.choc > 0; c.save(); c.translate(x, y + 3); c.rotate(h ? Math.sin(t * 30) * 0.12 : v * 0.08); c.scale(0.74, 0.74);
    octave(c, { t, mood: h ? 'content' : 'effort', look: clamp((b.x - x) / 90, -1, 1), arms: i => { const s = i < 3 ? -1 : 1, k = i % 3; return k === 2 ? [s * (54 + Math.sin(t * 7) * 3), -26 - Math.sin(t * 9 + i) * 10] : [s * (16 + k * 14), 50 - v * 8 + Math.sin(t * 6 + i) * 4]; } });
    c.strokeStyle = NUIT; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -52); c.lineTo(0, -66); c.stroke(); c.fillStyle = OR; c.beginPath(); c.arc(0, -40, 19, Math.PI, TAU); c.fill(); rect(c, -22, -43, 44, 7, 3, dark(OR, 0.25)); const w = Math.cos(t * 26) * 30; rect(c, -Math.abs(w) - 3, -70, Math.abs(w) * 2 + 6, 8, 4, w > 0 ? ROUGE : dark(ROUGE, 0.25)); c.restore();
  }
  function anneauOr(c, q, avant, t) { const y = q.y + Math.sin(t * 2.4) * 3; cercle(c, q.x, y, P.orl - 5, avant, OR, 11); if (avant) for (let i = 0; i < 3; i++) { const a = t * 1.6 + i * TAU / 3; etoile(c, q.x + Math.cos(a) * 54, y + Math.sin(a) * 12, 6, '#ffffff'); } }
  const etoile = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.48 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
  function coach(c, t) {                                         // Pépin court sous le ballon et vit le match
    const k = d.coach, m = g.fini ? g.i > 7 || k.joie > 0 ? 'joie' : 'ko' : k.joie > 0 ? 'joie' : g.chrono < 4 && g.parti ? 'peur' : 'ok', saut = k.joie > 0 ? Math.abs(Math.sin(k.joie * 9)) * 16 : Math.abs(Math.sin(t * 13)) * Math.min(4, Math.abs(k.v) / 30);
    shadow(c, k.x, 668, 21, 7); c.save(); c.translate(k.x, 642 - saut); c.rotate(clamp(k.v / 900, -0.16, 0.16)); c.scale(1.2, 1.2); pepin(c, { t, mood: m, flap: k.joie > 0 || !g.parti ? 0.9 : 0.25 }); rect(c, -12, -21, 26, 5, 2.5, ROUGE); c.restore();
  }
  function draw(c, t) {
    SP ??= { fan: [0, 1, 2, 3].map(i => sprite(80, (q, m) => fan(q, m, i))) };
    const p = ici(), v = d.vieux, y = cercleY(p, b.t), sous = g.dedans > 0, by = b.y + (g.parti ? 0 : Math.sin(t * 3) * 7), q = sous ? v.p : p, r = BALLES[q.k].r, u = back(d.neuf), quilleur = p.k === 'quille' && g.i === 2;
    decor(c, t); cadre(c, t); tableau(c, t); if (!(quilleur && !sous) && !(v?.casse && v.p.n === 2)) coach(c, t);
    if (!sous) { const e = clamp(1 - (SOL - b.y) / 560, 0.15, 1); c.fillStyle = `rgba(20,10,46,${0.12 + e * 0.16})`; c.beginPath(); c.ellipse(b.x, 652, r * (0.6 + e * 0.5), 5, 0, 0, TAU); c.fill(); }
    if (v && !sous) { if (v.casse) { c.save(); const X = v.p.x + v.p.s * 20; c.globalAlpha = clamp((2 - v.t) / 0.3, 0, 1); c.translate(X, v.y); c.rotate(-v.p.s * v.a * 0.5); c.translate(-X - v.p.s * v.a * 34, -v.y); panier(c, v.p, v.y, false, 1, t, true); panier(c, v.p, v.y, true, 1, t, true); c.restore(); if (v.p.n === 2) assis(c, v.p, Math.min(v.y + 44 * v.a, SOL + 116), t, 'ko'); } else { const w = 1 - clamp((v.t - 0.3) / 0.28, 0, 1); panier(c, v.p, v.y, false, w, t, true); panier(c, v.p, v.y, true, w, t, true); } }
    if (sous) { panier(c, v.p, v.y, false, 1, t, true); ballon(c, q.k, b.x, b.y, r, d.rot, t); panier(c, v.p, v.y, true, 1, t, true); if (v.p.n === 2) assis(c, v.p, v.y, t, 'peur'); }
    else {
      if (p.or && !b.or && !g.fini) anneauOr(c, p.or, false, t); panier(c, p, y, false, u, t); if (quilleur) assis(c, p, y - (1 - u) * 90, t, b.y < y ? 'peur' : 'ok'); if (p.oct && !g.fini) contreur(c, p, t); traine(c, t);
      ballon(c, p.k, b.x, by, r, d.rot, t); if (b.or) for (let i = 0; i < 3; i++) { const a = t * 6 + i * TAU / 3; etoile(c, b.x + Math.cos(a) * (r + 11), by + Math.sin(a) * (r + 11), 7, OR); }
      panier(c, p, y, true, u, t); if (p.or && !b.or && !g.fini) anneauOr(c, p.or, true, t);
    }
    if (g.fini) { if (d.fin > 0.3) label(c, g.verdict, W / 2, 216, 17 * back(clamp((d.fin - 0.3) / 0.25, 0, 1))); }
    else if (d.msg) { const q = d.msg; c.globalAlpha = clamp((q.d - q.t) / 0.2, 0, 1); label(c, q.s, W / 2, 218, q.size * back(clamp(q.t / 0.18, 0, 1)), q.col); c.globalAlpha = 1; }
  }
  return { g, update, draw, down: tapeIci, hint: [W / 2, 560] };
}
