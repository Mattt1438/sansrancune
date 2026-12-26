// Où est Pépin ? Concours de sosies sur la grand-place : l'affiche montre qui trouver, une seule personne lui ressemble en tout.
// Une seule monnaie, le temps. Trouver en rend, déranger un sosie coûte 3 s (chrono et prime fondent d'autant). Le temps rendu diminue, donc la partie finit toujours.
// La couleur ne dit rien : tous portent la même combinaison, et chapeaux, objets et mines se distinguent par la forme.
import { W, H, TAU, clamp, lerp, back, light, dark, label, sprite, rng } from '../core.js';
import { pepin, octave } from '../perso.js';

// Réglages mesurés au robot (test/bots/foule-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { chrono: 18, rendu: 2.7, use: 0.935, faute: 3, base: 30, monte: 2, fonte: 6, reste: 0.4, eclair: 2.6, serie: 3, serieMax: 15, copie: 0.95, face: 1.5, dos: 0.75, impatient: 6.5, zone: 34, lampe: 98, battement: 1.9 };
export const CHAPEAUX = ['couronne', 'casquette', 'haut', 'toque', 'viking', 'fleur', 'helice', 'paille'], OBJETS = ['fanion', 'glace', 'etoile', 'valise'], MINES = ['ok', 'moustache', 'dort', 'borgne', 'langue', 'surpris'];

/* ---------- Qui ressemble à qui. Un look : h chapeau, o objet, f mine (-1 : rien), m côté (1 ou -1) ---------- */
export const pareil = (a, b) => a.h === b.h && a.o === b.o && a.f === b.f && (a.m === b.m || a.o < 0);
// 0 : rien à voir, 1 : identique. Ce qui est gros compte plus que ce qui est petit.
export const ressemble = (a, b) => (a.h === b.h ? 0.45 : 0) + (a.o === b.o ? 0.27 : 0) + (a.f === b.f ? 0.16 : 0) + (a.m === b.m || a.o < 0 ? 0.12 : 0);

/* ---------- Les tableaux : tirés d'avance, une graine chacun ---------- */
const GRILLES = [[3, 3], [4, 3], [4, 4], [4, 4], [4, 4], [5, 4], [5, 4], [5, 5], [5, 5], [6, 5], [6, 5], [6, 5], [6, 6], [6, 6], [6, 6], [6, 6], [7, 6], [7, 6], [7, 6], [7, 6], [7, 7]];
const DEBUT = ['debut', 'simple', 'copie', 'simple', 'danse', 'simple', 'nuit', 'simple', 'ronde', 'volte'], PRIMES = [0.5, 1.5, 4];
export function programme(r, sans = []) {
  const l = DEBUT.map((k, i) => ({ k, oct: i === 3 ? 3 : i === 7 ? 0.5 : i === 8 ? 4 : 0 }));
  while (l.length < 80) { const p = r.shuffle([0, 0, 0, ...PRIMES]), ks = r.shuffle(['simple', 'copie', 'danse', 'nuit', 'ronde', 'volte']); ks.forEach((k, i) => l.push({ k, oct: k === 'copie' ? 0 : p[i] })); }
  return l.map((q, i) => ({ ...q, k: sans.includes(q.k) ? 'simple' : q.k, oct: sans.includes('octave') ? 0 : q.oct, seed: Math.floor(r() * 2 ** 31), i }));
}
export function tableau({ k, oct, seed, i }) {
  const r = rng(seed), u = clamp((i - 2) / 22, 0, 1), [cols, rangs] = GRILLES[Math.min(i, GRILLES.length - 1)], places = [];
  let s, cx = W / 2;
  if (k === 'ronde') {                                          // des rondes qui tournent en sens contraire
    const n = i < 14 ? [1, 6, 11] : [1, 6, 11, 16]; s = i < 14 ? 1.3 : 1.06; const pas = i < 14 ? 72 : 55; n.forEach((c, j) => { const a0 = r.range(0, TAU); for (let q = 0; q < c; q++) places.push({ j, a: a0 + q * TAU / c, R: j * pas }); });
  } else {
    const L = 372 / cols; s = Math.min(1.5, L / 54, 430 / rangs / 58); const y0 = 233 + 71 * s, dy = (690 - y0) / (rangs - 1), jx = Math.max(0, (L - 47) / 2) * 0.8, jy = Math.min(9, dy * 0.12);
    for (let b = 0; b < rangs; b++) for (let a = 0; a < cols; a++) places.push({ x: 14 + L * (a + 0.5) + (b % 2 ? 1 : -1) * Math.min(6, jx / 2) + r.range(-jx, jx) * 0.5, y: y0 + b * dy + r.range(-jy, jy) });
  }
  // Le look à trouver, de plus en plus chargé
  const cible = { h: i ? r.int(0, 7) : 0, o: i > 2 ? r.int(0, 3) : -1, f: i > 6 || k === 'nuit' ? r.int(0, 5) : 0, m: r.pick([-1, 1]) }; if (k === 'danse') { cible.f = 0; if (i < 9) cible.o = -1; } if (k === 'volte') cible.f = r.int(1, 5);
  const autre = (v, n) => (v + 1 + r.int(0, n - 2)) % n, looks = [], proche = lerp(0.25, 0.72, u);
  while (looks.length < 11) {
    const l = { ...cible };
    if (k === 'danse') { looks.push(l); continue; }
    if (k === 'debut') l.h = -1;
    else if (i < 3) l.h = autre(l.h, 8);
    else if (k === 'volte') { l.f = autre(l.f, 6); if (r() > 0.75) l.h = autre(l.h, 8); }
    else if (r() < proche) { const c = r.pick(k === 'nuit' ? ['h', 'o', 'f', 'f', 'f'] : i > 12 ? ['h', 'o', 'f', 'f', 'm'] : i > 6 ? ['h', 'o', 'f'] : ['h', 'o']); if (c === 'm') l.m = -l.m; else l[c] = autre(l[c], c === 'h' ? 8 : c === 'o' ? 4 : 6); }
    else { l.h = autre(l.h, 8); l.o = r.int(-1, 3); l.m = r.pick([-1, 1]); if (i > 6) l.f = r.int(0, 5); }
    if (!pareil(l, cible)) looks.push(l);
  }
  // Première foule : au milieu, sous la main qui montre le geste et loin de la consigne. Ensuite, toutes les places se valent
  const moi = k === 'debut' ? 4 : r.int(0, places.length - 1), gens = places.map((p, j) => ({ ...p, look: j === moi ? cible : r.pick(looks), moi: j === moi, ph: r.range(0, TAU), ko: 0, vu: 0 }));
  let po = null; if (oct) { const j = r.pick(gens.filter(p => !p.moi)); j.oct = true; j.look = { h: r.int(0, 7), o: -1, f: 0, m: 1 }; po = j; }
  if (k === 'copie') for (const p of gens) if (!p.moi) p.apres = { ...p.look, h: cible.h };
  return { k, i, s, cx, gens, cible, oct: po, mult: oct, base: P.base + P.monte * i, lampes: [r.range(0, TAU), r.range(0, TAU)] };
}
// Où est quelqu'un à l'instant T du tableau (pieds). Partagé par le jeu, le dessin et les robots.
export function place(b, p, T) {
  if (p.R == null) return [p.x, p.y]; const a = p.a + (p.j % 2 ? 1 : -1) * T * (0.62 - p.j * 0.06);
  return [W / 2 + Math.cos(a) * p.R, 478 + b.s * 23 + Math.sin(a) * p.R * 1.08];
}
export const lampe = (b, j, T) => { const a = b.lampes[0] + j * Math.PI + T * 1.9; return [W / 2 + (j ? 97 : -97) * (1 - 0.42 * Math.sin(a)), 462 + Math.cos(a) * 178]; };   // chacune sa moitié : personne ne reste plus de 2 s dans le noir
export const eclaire = (b, p, T) => b.k !== 'nuit' || [0, 1].some(j => { const [x, y] = lampe(b, j, T), q = place(b, p, T); return Math.hypot(x - q[0], y - q[1] + 25 * b.s) < P.lampe; });
export const deDos = (b, T) => b.k === 'volte' && T > 0.8 && (T - 0.8) % (P.face + P.dos) < P.dos;

const ENCRE = '#2b0f3a', COMBI = '#ff7a1a', PAPIER = '#fff3d6', SOLS = ['#2fb0ac', '#7a63e6', '#3b8be0', '#1f7f9c'];
export function create(env) {
  const { snd, fx, view, rng: hasard, pal, vib } = env, prog = programme(hasard, env.sans);
  const g = { s: 0, n: 0, t: 0, T: 0, chrono: P.chrono, serie: 0, meilleure: 0, erreurs: 0, octaves: 0, vides: 0, phase: 'jeu', b: tableau(prog[0]), version: 0, cible: null, P, journal: [] }; g.cible = g.b.cible;
  const d = { u: 9, gagne: 0, sort: 0, msg: null, fin: 0, tic: 0, affiche: 9, vus: new Set(), envol: null, bond: null, choc: 0, sol: 0, tours: 0 };
  const dire = (s, size = 21, l = 1.5) => { d.msg = { s, size, t: -0.3, d: l }; };
  const prime = () => Math.round(g.b.base * lerp(1, P.reste, clamp((g.T - 0.6) / P.fonte, 0, 1))), primeOct = () => Math.round(g.b.base * g.b.mult);
  Object.assign(g, { prime, primeOct });
  const pastille = () => env.side(Math.max(0, Math.ceil(g.chrono)) + ' s', g.chrono < 5.5); pastille();

  function suivant() {
    g.b = tableau(prog[Math.min(g.n, prog.length - 1)]); g.cible = g.b.cible; g.version++; g.T = 0; g.phase = 'jeu'; d.u = 0; d.affiche = 0; d.envol = null; snd.noise(0.12, { v: 0.05, f: 2200, to: 900 });
    const an = { copie: '', danse: 'Un seul danse à l’envers !', nuit: 'Panne de courant !', ronde: 'Tournez !', volte: 'Demi-tour !' }[g.b.k];
    if (an && !d.vus.has(g.b.k)) { d.vus.add(g.b.k); dire(an, 20, 1.9); } else if (g.b.oct && !d.vus.has('oct')) { d.vus.add('oct'); dire('Octave se déguise aussi !', 20, 2); }
  }
  function trouve(p, x, y) {
    const eclair = g.T < P.eclair; g.serie = eclair ? g.serie + 1 : 0; g.meilleure = Math.max(g.meilleure, g.serie);
    const pts = prime() + P.serie * Math.min(P.serieMax, Math.max(0, g.serie - 1)), dt = P.rendu * P.use ** g.n; g.journal.push([g.b.k, g.T, pts, !!g.b.oct]); g.s += pts; g.chrono += dt; g.n++; g.phase = 'gagne'; d.gagne = 0; d.bond = p; env.score(g.s); pastille(); fx.text(view.x1 - 48, Math.max(view.y0, 0) + 126, `+${dt.toFixed(1).replace('.', ',')} s`, '#ffffff', 16, 0.8);
    snd.note(Math.min(g.serie, 15) + 2); snd.note(Math.min(g.serie, 15) + 4, { at: 0.07 }); vib(12); const Y = y - 34 * g.b.s; fx.ring(x, Y + 8, '#ffffff', 16, 74, 0.4, 9); fx.burst(x, Y, ['#ffffff', '#ffe14d', '#ff5d9e', '#5de0ff'], 16, { sp: 240, r: 5, up: 60 }); fx.shake(2);
    const X = clamp(x, 64, 336), haut = y - 92 * g.b.s, ty = haut > 285 ? haut : y + 52; fx.text(X, ty, '+' + pts, '#ffe14d', Math.min(25 + g.serie, 34), 0.56); if (g.serie > 1) fx.text(X, ty + 25, `Éclair ×${g.serie}`, '#ffffff', 16, 0.56);
    if (g.serie && g.serie % 5 === 0) { snd.good(); fx.shake(5); fx.burst(W / 2, 330, ['#ffe14d', '#ffffff', '#ff5d9e'], 26, { sp: 380, r: 6 }); }
  }
  function demasque(p, x, y) {
    const pts = primeOct(); g.s += pts; g.octaves++; p.parti = true; g.b.oct = null; d.envol = { x, y, t: 0, v: x < W / 2 ? 1 : -1 }; env.score(g.s); snd.tone(300, 0.5, { type: 'square', v: 0.05, to: 900 }); snd.good(); vib([15, 20, 30]); fx.freeze(0.05); fx.shake(7);
    fx.burst(x, y - 30, [ENCRE, '#5b2a78'], 18, { sp: 260, r: 8 }); fx.text(clamp(x, 70, 330), Math.max(292, y - 70), '+' + pts, '#ff9ab0', 31, 1);
  }
  function derange(p, x, y) {
    g.erreurs++; g.chrono -= P.faute; g.T += P.faute; p.ko = 0.01; d.choc = 0.35; snd.bad(); vib(35); fx.shake(6); fx.text(clamp(x, 60, 340), Math.max(292, y - 62), `−${P.faute} s`, '#ffffff', 27, 0.9); pastille();
  }
  function down(x, y) {
    if (g.phase !== 'jeu' || (g.n && d.u < 0.12) || d.choc > 0.1) return;                                         // un double tap ne coûte pas deux fois
    let m = null, md = 1e9;
    for (const p of g.b.gens) { if (p.ko || p.parti) continue; const [px, py] = place(g.b, p, g.T), e = Math.hypot(px - x, (py - 25 * g.b.s - y) * 0.9), q = p.moi || p.oct ? e - 12 : e; if (e < P.zone * Math.max(1, g.b.s * 0.95) && q < md) { md = q; m = p; } }   // au bord, le doute profite au joueur
    if (!m) { g.vides++; snd.tap(); fx.ring(x, y, '#ffffff', 4, 22, 0.25, 3); return; }
    const [px, py] = place(g.b, m, g.T); if (m.moi) trouve(m, px, py); else if (m.oct) demasque(m, px, py); else derange(m, px, py);
  }
  function copie() {                                             // la foule vole son chapeau : l'affiche change avec Pépin
    const b = g.b; b.copie = true; for (const p of b.gens) if (p.apres) p.look = p.apres; b.gens.find(p => p.moi).look = g.cible = { ...b.cible, h: -1 }; g.version++; d.affiche = 0; d.pouf = 0.3; snd.pop(3); snd.pop(9); snd.tone(500, 0.25, { type: 'triangle', v: 0.1, to: 1100 }); fx.shake(3);
    dire(d.vus.has('copie') ? 'Encore !' : 'Ils ont tous copié son chapeau !', d.vus.has('copie') ? 21 : 17, 1.6); d.vus.add('copie');
  }
  function fini() {
    g.phase = 'fin'; g.fini = true; g.chrono = 0; pastille(); env.end(1.5); const bon = g.n >= 18; bon ? snd.win() : snd.bad(); snd.noise(0.5, { v: 0.12, f: 900, to: 200 }); fx.shake(8); vib([40, 30, 60]);
    g.verdict = !g.n ? 'Regarde bien l’affiche.' : g.erreurs > 3 && g.erreurs > g.n * 0.3 ? 'Trop de sosies dérangés.' : bon ? 'Quel œil de lynx !' : 'Il était juste là !';
  }
  function update(dt) {
    if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null; d.u += dt; d.affiche += dt; d.choc = Math.max(0, d.choc - dt); d.pouf = Math.max(0, (d.pouf || 0) - dt); if (d.envol) d.envol.t += dt; for (const p of g.b.gens) if (p.ko) p.ko += dt;
    if (g.fini) { d.fin += dt; return; }
    g.t += dt; if (g.phase === 'gagne') { if (g.t > 58) g.chrono = Math.max(0.05, g.chrono - dt); if ((d.gagne += dt) > 0.46) suivant(); return; }
    const T0 = g.T; g.T += dt; g.chrono -= dt; pastille(); const b = g.b;
    if (b.k === 'copie' && !b.copie && g.T > P.copie) copie();
    if (b.k === 'danse' && Math.floor(T0 * P.battement) !== Math.floor(g.T * P.battement)) snd.tone(Math.floor(g.T * P.battement) % 2 ? 110 : 82, 0.12, { v: 0.12, to: 55 });
    if (b.k === 'volte' && deDos(b, T0) !== deDos(b, g.T)) snd.noise(0.09, { v: 0.05, f: 700 });
    if (g.chrono < 5 && Math.ceil(g.chrono) !== d.tic) { d.tic = Math.ceil(g.chrono); snd.tone(880, 0.06, { type: 'square', v: 0.045 }); }
    if (g.chrono <= 0) fini();
  }

  /* ---------- Dessin ---------- */
  const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }, rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const poly = (c, col, ...l) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]); c.closePath(); c.fill(); }, trait = (c, col, w, ...l) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]); c.stroke(); };
  const etoile = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
  const alea = n => { const q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); };
  const CHAP = {
    couronne: c => { poly(c, '#c98a00', -13, -18, -15, -35, -7, -27, 0, -39, 7, -27, 15, -35, 13, -18); poly(c, '#ffd23f', -13, -20, -15, -35, -7, -27, 0, -39, 7, -27, 8, -20); rr(c, -13.5, -22, 27, 5, 2, '#ffe88a'); for (const [x, y] of [[-15, -35], [0, -39], [15, -35]]) dot(c, x, y, 2.6, '#ff4d7e'); },
    casquette: c => { c.fillStyle = '#1f4fc4'; c.beginPath(); c.arc(0, -17, 14.5, Math.PI, TAU); c.fill(); c.fillStyle = '#3b78ff'; c.beginPath(); c.ellipse(-3, -19, 11, 11, 0, Math.PI, TAU); c.fill(); rr(c, 2, -20.5, 25, 6, 3, '#173c99'); rr(c, 2, -21.5, 25, 4.5, 2.2, '#3b78ff'); dot(c, 0, -31, 2.4, '#ffffff'); },
    haut: c => { rr(c, -19, -23, 38, 6, 3, '#160a26'); rr(c, -11, -44, 22, 24, 3, '#2b1845'); rr(c, -11, -44, 8, 24, 3, '#4a2f70'); rr(c, -11, -28, 22, 5, 1, '#5de0ff'); },
    toque: c => { rr(c, -11, -29, 22, 11, 3, '#d5daf0'); dot(c, -9, -33, 8, '#e4e8fa'); dot(c, 9, -33, 8, '#d5daf0'); dot(c, 0, -37, 9.5, '#ffffff'); dot(c, -7, -35, 6, '#ffffff'); rr(c, -11, -24, 22, 5, 2, '#ffffff'); },
    viking: c => { for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#fff6df' : '#e6d3a8'; c.beginPath(); c.moveTo(s * 11, -19); c.quadraticCurveTo(s * 26, -20, s * 25, -40); c.quadraticCurveTo(s * 18, -29, s * 9, -28); c.fill(); } c.fillStyle = '#6d7894'; c.beginPath(); c.arc(0, -17, 14.5, Math.PI, TAU); c.fill(); c.fillStyle = '#a9b4cf'; c.beginPath(); c.ellipse(-3, -18.5, 10, 11, 0, Math.PI, TAU); c.fill(); rr(c, -15, -21, 30, 5, 2, '#4d5670'); },
    fleur: c => { trait(c, '#1d8a4a', 3.4, 0, -21, 2, -29); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; dot(c, 2 + Math.cos(a) * 7.5, -36 + Math.sin(a) * 7.5, 5.2, i < 3 ? '#e0419a' : '#ff7ec4'); } dot(c, 2, -36, 4.8, '#ffe14d'); },
    helice: c => { c.fillStyle = '#1d8a4a'; c.beginPath(); c.arc(0, -17, 14, Math.PI, TAU); c.fill(); c.fillStyle = '#ffe14d'; c.beginPath(); c.moveTo(0, -31); c.quadraticCurveTo(-9, -28, -7, -17); c.lineTo(7, -17); c.quadraticCurveTo(9, -28, 0, -31); c.fill(); trait(c, ENCRE, 2.6, 0, -31, 0, -37); for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#ff5d73' : '#c93350'; c.beginPath(); c.ellipse(s * 9.5, -38, 9.5, 3.7, s * 0.16, 0, TAU); c.fill(); } dot(c, 0, -38, 2.6, ENCRE); },
    paille: c => { c.fillStyle = '#b57b1e'; c.beginPath(); c.ellipse(0, -18, 25, 6.5, 0, 0, TAU); c.fill(); c.fillStyle = '#f0c15a'; c.beginPath(); c.ellipse(0, -19.5, 25, 6, 0, 0, TAU); c.fill(); c.fillStyle = '#d9a63e'; c.beginPath(); c.ellipse(0, -21, 12.5, 12, 0, Math.PI, TAU); c.fill(); c.fillStyle = '#f0c15a'; c.beginPath(); c.ellipse(-2.5, -22, 9, 10, 0, Math.PI, TAU); c.fill(); rr(c, -12.5, -24.5, 25, 4, 1, '#7a2bd1'); },
  };
  const OBJ = {                                                  // tenu dans la main, en (20, 0)
    fanion: c => { trait(c, '#7a4a20', 2.8, 18, 13, 18, -25); poly(c, '#6a1fd0', 19, -26, 34, -19, 19, -11); poly(c, '#9a5cff', 19, -26, 34, -19, 19, -17); },
    glace: c => { poly(c, '#c98a45', 14.5, -7, 27.5, -7, 21, 9); poly(c, '#e8b06a', 14.5, -7, 22, -7, 21, 9); dot(c, 21, -10, 7.4, '#ff9ed0'); dot(c, 21, -18, 5.6, '#fff3d6'); },
    etoile: c => { trait(c, '#f4f0ff', 2.8, 17, 11, 21, -12); etoile(c, 22, -17, 10, '#d98f00'); etoile(c, 21.4, -17.6, 8.2, '#ffe14d'); },
    valise: c => { c.strokeStyle = '#4a2413'; c.lineWidth = 2.6; c.beginPath(); c.arc(22, 8, 4.5, Math.PI, TAU); c.stroke(); rr(c, 12, 8, 21, 15, 3, '#6b3518'); rr(c, 12, 8, 21, 12.5, 3, '#a85a2c'); rr(c, 20.5, 8, 4, 12.5, 1, '#ffd23f'); },
  };
  function mine(c, f) {                                          // sur la visière, yeux de Pépin en (-3, -9) et (6, -9)
    const v = () => { c.fillStyle = '#1b1035'; c.beginPath(); c.arc(1.4, -8.2, 10.2, 0, TAU); c.fill(); }, oeil = x => { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x, -9, 2, 3.1, 0, 0, TAU); c.fill(); };
    if (f === 'moustache') { c.fillStyle = '#ffd9a0'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(1.5, -5.4); c.quadraticCurveTo(1.5 + s * 6, -7.6, 1.5 + s * 12, -2.4); c.quadraticCurveTo(1.5 + s * 6, 1.6, 1.5, -2); c.fill(); } }
    else if (f === 'dort') { v(); c.strokeStyle = '#ffffff'; c.lineWidth = 2.3; c.lineCap = 'round'; for (const x of [-3.4, 6.4]) { c.beginPath(); c.arc(x, -9.6, 3, 0.25, Math.PI - 0.25); c.stroke(); } dot(c, 1.6, -2.6, 1.9, '#ffffff'); }
    else if (f === 'borgne') { v(); oeil(-3); trait(c, '#ff4d7e', 2.4, -5, -17, 10.5, -5); dot(c, 6, -8.8, 4.8, '#ff4d7e'); }
    else if (f === 'langue') { v(); oeil(-3); oeil(6); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(1.5, -5, 4.6, 0, Math.PI); c.fill(); c.fillStyle = '#ff4d7e'; c.beginPath(); c.roundRect(-0.9, -4.6, 5, 8, 2.5); c.fill(); }
    else if (f === 'surpris') { v(); for (const x of [-3.2, 6.2]) { dot(c, x, -10, 4.2, '#ffffff'); dot(c, x, -10, 1.5, '#1b1035'); } c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(1.5, -2, 1.9, 2.6, 0, 0, TAU); c.fill(); }
  }
  function perso(c, l, { dos = false, mood = null, flap = 0, t = 0.2, oct = false } = {}) {
    c.save(); if (l.m < 0 !== dos) c.scale(-1, 1); c.lineCap = 'round';
    if (oct) {                                                   // Octave : faux casque, vrais tentacules
      const r = '#ff5d73'; for (const s of [-1, 1]) { for (const [a, b, w] of [[14, 21, 7.5], [5, 23, 7]]) { c.strokeStyle = dark(r, 0.15); c.lineWidth = w; c.beginPath(); c.moveTo(s * 4, 10); c.quadraticCurveTo(s * a, 16, s * (a + 5), b - 3); c.stroke(); dot(c, s * (a + 5), b - 4, w / 2 - 0.4, light(r, 0.4)); } c.strokeStyle = r; c.lineWidth = 7; c.beginPath(); c.moveTo(s * 8, 3); c.quadraticCurveTo(s * 17, 9, s * 19, -2); c.stroke(); dot(c, s * 19, -3, 3.4, light(r, 0.4)); }
      rr(c, -10.5, -2, 21, 17, 8, COMBI); rr(c, -5, 5, 10, 5, 2.5, light(COMBI, 0.55)); dot(c, 0, -9, 14, '#ffffff'); dot(c, 1.4, -8.2, 10.6, '#1b1035'); for (const x of [-3, 6]) { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x, -8, 2.5, 3.1, 0, 0, TAU); c.fill(); const s = x < 0 ? -1 : 1; trait(c, light(r, 0.25), 2.6, x - s * 2.4, -10.6, x + s * 3.4, -14); }
    } else if (dos) {
      for (const s of [-1, 1]) { trait(c, dark(COMBI, 0.2), 7, s * 5, 13, s * 8, 21); trait(c, COMBI, 6.5, s * 9, 4, s * 18, 6); dot(c, s * 18, 6, 4, '#ffffff'); }
      rr(c, -10.5, -2, 21, 18, 8, COMBI); dot(c, 0, -9, 14, '#dfe4f7'); dot(c, -1.6, -10.4, 12, '#ffffff'); rr(c, -8, 0, 16, 15, 4, dark(COMBI, 0.42)); rr(c, -8, 0, 7, 15, 3.5, dark(COMBI, 0.22)); trait(c, '#cfd6ee', 2.4, -8, -8, 8, -8);
    } else pepin(c, { mood: mood || 'ok', flap, t });
    if (!dos && !oct && !mood) mine(c, MINES[l.f]); if (l.h >= 0) CHAP[CHAPEAUX[l.h]](c); if (l.o >= 0) { c.save(); if (flap) c.translate(0, -flap * 13); OBJ[OBJETS[l.o]](c); dot(c, 18, 5.5, 4, '#ffffff'); c.restore(); }
    c.restore();
  }
  let SP = new Map(), fond = null;
  const image = (l, dos, oct) => { const k = `${l.h},${l.o},${l.f},${l.m},${dos ? 1 : 0},${oct ? 1 : 0}`; let s = SP.get(k); if (!s) { if (SP.size > 70) SP = new Map(); s = sprite(78, (c, m) => { c.translate(m, m + 10); perso(c, l, { dos, oct }); }); SP.set(k, s); } return s; };

  function decor(col) {                                          // la grand-place, dessinée une fois par couleur de sol
    const { x0, y0, x1, y1 } = view, w = x1 - x0, h = y1 - y0, q = document.createElement('canvas'); q.width = Math.ceil(w * 2); q.height = Math.ceil(h * 2); const c = q.getContext('2d'); c.scale(2, 2); c.translate(-x0, -y0);
    c.fillStyle = pal.bg; c.fillRect(x0, y0, w, h); c.fillStyle = light(pal.bg, 0.18); for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.25) * Math.PI / 9; c.beginPath(); c.moveTo(200, 230); c.lineTo(200 + Math.cos(a) * 700, 230 + Math.sin(a) * 700); c.lineTo(200 + Math.cos(a + 0.17) * 700, 230 + Math.sin(a + 0.17) * 700); c.fill(); }
    // Chapiteaux et immeubles ronds, deux plans
    for (let i = 0; i < 9; i++) { const x = -20 + i * 55, hh = 60 + alea(i + 3) * 62; rr(c, x, 226 - hh, 46, hh + 20, [23, 23, 0, 0], dark(pal.bg, 0.16)); for (let k = 0; k < 6; k++) rr(c, x + 10 + (k % 2) * 16, 226 - hh + 22 + (k >> 1) * 20, 9, 11, 3, light(pal.bg, 0.3)); }
    for (const [x, l, col2] of [[42, 92, '#8b5cf0'], [358, 92, '#2f9be0']]) { rr(c, x - l / 2 + 8, 182, l - 16, 50, 2, '#fff3d6'); for (let k = 0; k < 4; k++) if (k % 2) rr(c, x - l / 2 + 8 + k * 19, 182, 19, 50, 0, col2); c.fillStyle = dark(col2, 0.25); c.beginPath(); c.moveTo(x, 132); c.quadraticCurveTo(x + 16, 172, x + l / 2, 184); c.lineTo(x - l / 2, 184); c.quadraticCurveTo(x - 16, 172, x, 132); c.fill(); c.fillStyle = col2; c.beginPath(); c.moveTo(x, 132); c.quadraticCurveTo(x + 2, 172, x + 8, 184); c.lineTo(x - l / 2, 184); c.quadraticCurveTo(x - 16, 172, x, 132); c.fill(); for (let k = 0; k < 6; k++) dot(c, x - l / 2 + 8 + k * 15.2, 185, 7.6, k % 2 ? '#fff3d6' : dark(col2, 0.1)); }
    // Le sol : disques concentriques, dalles
    c.fillStyle = dark(col, 0.22); c.fillRect(x0, 219, w, y1 - 219); c.fillStyle = col; c.fillRect(x0, 224, w, y1 - 224);
    for (const [r, k] of [[330, 0.07], [255, 0], [180, 0.09], [104, 0], [40, 0.12]]) { c.fillStyle = k ? light(col, k) : col; c.beginPath(); c.ellipse(200, 478, r, r * 0.98, 0, 0, TAU); c.save(); c.beginPath(); c.rect(x0, 224, w, y1 - 224); c.clip(); c.beginPath(); c.ellipse(200, 478, r, r * 0.98, 0, 0, TAU); c.fill(); c.restore(); }
    c.strokeStyle = dark(col, 0.1); c.lineWidth = 2.5; c.save(); c.beginPath(); c.rect(x0, 226, w, y1 - 226); c.clip(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; c.beginPath(); c.moveTo(200 + Math.cos(a) * 40, 478 + Math.sin(a) * 40); c.lineTo(200 + Math.cos(a) * 620, 478 + Math.sin(a) * 620); c.stroke(); } c.restore();
    for (let i = 0; i < 46; i++) { const x = x0 + alea(i) * w, y = 236 + alea(i + 60) * (y1 - 236); c.save(); c.translate(x, y); c.rotate(alea(i + 9) * 6); rr(c, -3, -1.6, 6, 3.2, 1, [light(col, 0.4), light(col, 0.25), dark(col, 0.16)][i % 3]); c.restore(); }
    if (y1 > 752) { const y = Math.min(y1 - 14, 772); rr(c, x0, y - 26, w, 7, 3, dark(col, 0.42)); rr(c, x0, y - 28, w, 6, 3, '#fff3d6'); for (let i = 0; i < 9; i++) { const x = -16 + i * 54; rr(c, x - 17, y - 12, 34, 40, 6, '#8b5cf0'); rr(c, x - 17, y - 12, 13, 40, 6, '#a884ff'); for (let k = 0; k < 5; k++) { const X = x - 16 + k * 8, Y = y - 19 - alea(i * 5 + k) * 11; dot(c, X, Y + 3, 7, '#1d8a4a'); dot(c, X, Y, 5.6, ['#ff7ec4', '#ffe14d', '#ffffff'][(i + k) % 3]); dot(c, X, Y, 2, ENCRE); } } }
    return { q, col };
  }
  function ciel(c, t) {                                          // ce qui vit derrière : planète, ballons, guirlandes
    const { x0, x1, y0 } = view; c.save(); c.translate(318, Math.max(y0 + 128, 66)); c.rotate(-0.3); dot(c, 0, 0, 27, dark('#ffe08a', 0.22)); c.save(); c.beginPath(); c.arc(0, 0, 27, 0, TAU); c.clip(); dot(c, -5, -5, 26, '#ffe08a'); for (let i = 0; i < 3; i++) dot(c, ((t * 5 + i * 26) % 78) - 39, -8 + i * 8, 5, '#f2bf5a'); c.restore(); c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.beginPath(); c.ellipse(0, 0, 42, 10, 0, 0.1, Math.PI - 0.1); c.stroke(); c.restore();
    for (let i = 0; i < 3; i++) { const u = (t * 0.035 + i * 0.37) % 1, x = [28, 92, 382][i] + Math.sin(t * 0.8 + i) * 7, y = lerp(215, y0 - 40, u), col = ['#5de0ff', '#ffe14d', '#8b5cf0'][i]; trait(c, dark(pal.bg, 0.3), 1.6, x, y + 13, x + Math.sin(t * 2 + i) * 3, y + 32); c.fillStyle = dark(col, 0.2); c.beginPath(); c.ellipse(x, y, 11, 13.5, 0, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.ellipse(x - 1.6, y - 1.8, 9, 11, 0, 0, TAU); c.fill(); }
    for (const s of [0, 1]) { const X0 = s ? x1 + 6 : x0 - 6, X1 = s ? 262 : 138, Y0 = Math.max(y0 + 84, 84), n = 6; c.strokeStyle = ENCRE; c.lineWidth = 2; c.beginPath(); c.moveTo(X0, Y0); c.quadraticCurveTo((X0 + X1) / 2, Y0 + 48, X1, Y0 + 20); c.stroke(); for (let i = 0; i < n; i++) { const u = (i + 0.6) / n, x = (1 - u) ** 2 * X0 + 2 * u * (1 - u) * (X0 + X1) / 2 + u * u * X1, y = (1 - u) ** 2 * Y0 + 2 * u * (1 - u) * (Y0 + 48) + u * u * (Y0 + 20), b = Math.sin(t * 2.6 + i) * 2; poly(c, ['#ffe14d', '#5de0ff', '#ffffff'][i % 3], x - 7, y - 1, x + 7, y + 1, x + b, y + 15); } }
  }
  function affiche(c, x, y, l, h, u, f) {                        // une feuille punaisée, qui se retourne à chaque nouveau visage
    const s = u < 0.24 ? Math.abs(Math.cos(clamp(u / 0.24, 0, 1) * Math.PI)) * 0.9 + 0.1 : 1; c.save(); c.translate(x, y); c.scale(s, 1); rr(c, -l / 2 + 3, 4, l, h, 7, 'rgba(43,15,58,.3)'); rr(c, -l / 2, 0, l, h, 7, dark(PAPIER, 0.16)); rr(c, -l / 2, 0, l, h - 4, 7, PAPIER); f(); c.restore(); dot(c, x + 0.8, y + 5.6, 5, '#8d1238'); dot(c, x, y + 4.5, 4.4, '#ff4d7e');
  }
  const pasDanse = (T, moi) => { const a = T * P.battement * Math.PI + (moi ? Math.PI : 0); return [Math.cos(a) * 0.24, Math.abs(Math.sin(a)) * 7]; };
  function affiches(c, t) {
    const b = g.b, y = 82, T = g.phase === 'fin' ? 0 : g.T;
    affiche(c, 200, y, 112, 122, d.affiche, () => {
      rr(c, -49, 11, 98, 86, 5, '#ffcf8f'); c.save(); c.beginPath(); c.roundRect(-49, 11, 98, 86, 5); c.clip(); dot(c, -30, 32, 18, '#ffdcab'); c.translate(0, 67); if (b.k === 'danse') { const [r, h] = pasDanse(T, true); c.translate(0, 28 - h * 0.6); c.rotate(r); c.translate(0, -28); } c.scale(1.18, 1.18); perso(c, g.cible); c.restore();
      const u = clamp(prime() / b.base, 0, 1), vif = g.T < P.eclair && g.phase !== 'fin'; rr(c, -49, 100, 98, 15, 7, dark(PAPIER, 0.25)); rr(c, -49, 100, Math.max(15, 98 * (u - P.reste * 0.6) / (1 - P.reste * 0.6)), 15, 7, vif ? '#ffb01f' : '#c9a5c9'); c.font = '800 12px Unbounded, Manrope, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ENCRE; c.fillText('+' + prime(), 0, 108);
    });
    if (b.oct || (d.envol && d.envol.t < 0.6)) affiche(c, 82, y + 22, 68, 84, d.affiche - 0.12, () => {
      rr(c, -28, 13, 56, 46, 4, '#e6c3ff'); c.save(); c.beginPath(); c.roundRect(-28, 13, 56, 46, 4); c.clip(); c.translate(0, 38); perso(c, { h: -1, o: -1, f: 0, m: 1 }, { oct: true }); c.restore(); c.font = '800 13px Unbounded, Manrope, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#b3123f'; c.fillText('+' + primeOct(), 0, 69); if (!b.oct) { trait(c, '#b3123f', 6, -22, 20, 22, 54); trait(c, '#b3123f', 6, 22, 20, -22, 54); }
    });
  }
  function foule(c, t) {
    const b = g.b, s = b.s, L = [], T = g.T, dos = deDos(b, T), im = 78 * s; let phase = 1; if (b.k === 'volte' && T > 0.68) { const q = (T - 0.8) % (P.face + P.dos), m = P.face + P.dos, e = Math.min(Math.abs(q), Math.abs(q - P.dos), Math.abs(q - m)); phase = clamp(e / 0.09, 0.12, 1); }
    const O = d.bond && g.phase === 'gagne' ? place(b, d.bond, T) : null;
    for (const p of b.gens) { if (p.parti || p.ko > 0.55) continue; const [x, y] = place(b, p, T); let e = p.ko ? 1 - clamp((p.ko - 0.35) / 0.2, 0, 1) : 1; if (g.n && d.u < 0.5) e = back(clamp((d.u - alea(p.ph) * 0.12) / 0.2, 0, 1)); if (!p.moi) { if (O) e = 1 - clamp((d.gagne - 0.12 - Math.hypot(x - O[0], y - O[1]) / 1900) / 0.14, 0, 1); if (g.fini) e = 1 - clamp((d.fin - 0.15 - alea(p.ph) * 0.25) / 0.2, 0, 1); } if (e > 0.01) L.push([y, x, p, e]); }
    L.sort((a, q) => a[0] - q[0]);
    c.fillStyle = 'rgba(20,10,46,.26)'; c.beginPath(); for (const [y, x, , e] of L) { c.moveTo(x + 27 * s * e, y - s * e); c.ellipse(x + 3 * s * e, y - s * e, 24 * s * e, 9.6 * s * e, 0, 0, TAU); } c.fill();   // une seule tache : les ombres ne se cumulent pas
    for (const [y, x, p, e] of L) {
      const fete = p.moi && (g.phase === 'gagne' || g.fini), bo = Math.sin(t * 2.2 + p.ph) * 0.9; let h = 0, r = 0, sx = 1, sy = 1 + bo * 0.012;
      if (b.k === 'danse' && !fete) { [r, h] = pasDanse(T, p.moi); }
      if (p.ko) { r = Math.sin(p.ko * 38) * 0.22; h = Math.sin(clamp(p.ko / 0.3, 0, 1) * Math.PI) * 12; }                                                                // vexé, il s'en va sans tomber sur personne
      if (p.moi && !fete && T > P.impatient) { const q = ((T - P.impatient) * 1.5) % 1; h = Math.sin(Math.min(1, q * 2) * Math.PI) * 20; }                         // trop long : il saute sur place
      if (d.pouf > 0 && b.copie) { sy *= 1 + 0.25 * Math.sin(d.pouf / 0.3 * Math.PI); }
      if (!fete) sx *= phase;
      c.save(); c.translate(x, y - h * s); if (r) c.rotate(r); c.scale(e * sx, e * sy);
      if (fete) { const q = g.fini ? (d.fin * 1.6) % 1 : d.gagne / 0.46, z = s * 1.2; c.translate(0, -Math.sin(q * Math.PI) * 26 - 24 * z); c.scale(z, z); perso(c, p.look, { mood: 'joie', flap: 1 }); }
      else if (p.ko) { c.translate(0, -23 * s); c.scale(s, s); perso(c, { ...p.look, f: 5 }, { mood: 'ko' }); } else c.drawImage(image(p.look, dos, p.oct), -im / 2, -im * 0.923, im, im);
      c.restore();
    }
  }
  function nuit(c) {                                             // panne : la silhouette montre le chapeau et l'objet, la mine ne se lit que sous un projecteur
    const b = g.b; if (b.k !== 'nuit') return; const a = (g.phase === 'jeu' ? clamp(d.u / 0.25, 0, 1) : 1 - clamp((d.gagne + d.fin) / 0.15, 0, 1)) * 0.84; if (a <= 0) return; const { x0, y0, x1, y1 } = view;
    const l = [0, 1].map(j => lampe(b, j, g.T)), trou = j => { c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.arc(l[j][0], l[j][1], P.lampe, 0, TAU, true); };
    c.save(); c.globalAlpha = a; c.fillStyle = '#12092b'; trou(0); c.clip('evenodd'); trou(1); c.fill('evenodd'); c.restore();
    c.strokeStyle = '#ffe9a8'; c.lineWidth = 3; c.globalAlpha = a; for (const [x, y] of l) { c.beginPath(); c.arc(x, y, P.lampe, 0, TAU); c.stroke(); } c.globalAlpha = 1;
  }
  function envol(c, t) {
    const o = d.envol; if (!o || o.t > 1.1) return; const u = o.t / 1.1; c.save(); c.translate(o.x + o.v * u * 60, o.y - 40 - u * 620 + u * u * 120); c.rotate(o.v * u * 5); const z = 0.45 + 0.35 * back(clamp(o.t / 0.2, 0, 1)); c.scale(z, z); octave(c, { t, mood: 'grogne' }); c.restore();
  }
  function draw(c, t) {
    const col = SOLS[Math.floor(g.n / 6) % SOLS.length]; if (!fond || fond.col !== col || fond.x !== view.x0 || fond.y !== view.y0) { fond = decor(col); fond.x = view.x0; fond.y = view.y0; }
    c.drawImage(fond.q, view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0); ciel(c, t); foule(c, t); nuit(c); affiches(c, t); envol(c, t);
    if (d.choc > 0) { c.globalAlpha = d.choc * 0.7; c.strokeStyle = '#ff2d55'; c.lineWidth = 16; c.strokeRect(view.x0 + 4, view.y0 + 4, view.x1 - view.x0 - 8, view.y1 - view.y0 - 8); c.globalAlpha = 1; }
    if (g.fini) { const p = g.b.gens.find(q => q.moi), [, y] = place(g.b, p, g.T); if (d.fin > 0.35) label(c, g.verdict, W / 2, y > 440 ? 300 : 600, 24 * back(clamp((d.fin - 0.35) / 0.25, 0, 1))); }
    else if (d.msg) { const q = d.msg; c.globalAlpha = clamp((q.d - q.t) / 0.2, 0, 1); label(c, q.s, W / 2, 216, q.size * back(clamp(q.t / 0.18, 0, 1))); c.globalAlpha = 1; }
  }
  const [hx, hy] = place(g.b, g.b.gens.find(p => p.moi), 0);
  return { g, update, draw, down, hint: [hx, hy + 2] };
}
