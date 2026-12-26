// Chemin de lune : un bout de lune saute de dalle en dalle, puis Pépin refait son chemin de tête pour l'attraper.
// Le vrai choix : le bout de lune recommence tant qu'on n'est pas parti. Partir au premier passage paie ×3, regarder encore ×2, puis ×1.
// Tout est temps : la grosse lune décroît sans arrêt, un chemin réussi la regonfle (de moins en moins), une chute l'entame.
// Deux surprises entre le premier passage et le départ : le plateau pivote, ou Octave échange des dalles. L'ordre suit alors les dessins, pas les places.
// Une étoile aperçue à côté du chemin vaut autant que le chemin, pour qui se souvient de sa dalle.
import { W, TAU, clamp, lerp, ease, back, light, dark, label, sprite, shadow, cyl } from '../core.js';
import { pepin, octave } from '../perso.js';

export const CX = 84, CY = 77, MIL = 424, PAD = [W / 2, 634];      // pas de la grille, centre du plateau, tambour de départ
// Réglages mesurés au robot (test/bots/dalles-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { lune: 28, plein: 34, gain: [5.2, 0.27], chute: 4, pas: [0.33, 0.21, 9], repos: 1.1, entre: 0.24, gagne: 0.34, double: 10, rate: 1.15, pivot: 0.55, troc: 0.58, attrape: 2, etoile: 2, baisse: 0.5, niv: 3, monte: 0.75, max: 12 };
const VOIS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

/* ---------- Les plateaux : tirés d'avance, avec un chemin de 12 dalles dont on ne joue que le début, selon le niveau ---------- */
function chemin(r, n, long) {                                    // voisin en voisin, sans repasser, sans se croiser, sans longue ligne droite
  for (;;) {
    const q = [[n === 3 ? 1 : r.int(0, n - 1), n - 1]], pris = new Set([q[0].join()]), traits = new Set(); let v = -1, droit = 0, diag = 0, coudes = 0;
    while (q.length < long) {
      const [x, y] = q.at(-1), l = VOIS.map(([a, b], i) => [x + a, y + b, i]).filter(([a, b, i]) => a >= 0 && b >= 0 && a < n && b < n && !pris.has([a, b].join()) && !(i % 2 && traits.has((x + a) + ',' + (y + b))) && !(i === v && (droit > 0 || r() < 0.6)));
      if (!l.length) break; const [a, b, i] = r.pick(l); if (i % 2) { traits.add((x + a) + ',' + (y + b)); if (q.length < 8) diag++; } droit = i === v ? droit + 1 : 0; if (i !== v && q.length < 8) coudes++; v = i; q.push([a, b]); pris.add([a, b].join());
    }
    if (q.length === long && (n === 3 || diag >= 2 && diag <= 4 && coudes >= 5)) return q;   // même dose de diagonales et de coudes : difficulté égale d'un essai à l'autre
  }
}
function plateaux(r, sans) {
  const L = [], suite = ['', '', 'etoile', '', 'pivot', 'etoile', 'troc']; let sac = [];
  for (let i = 0; i < 60; i++) {
    const n = i < 3 ? 3 : 4, long = n === 3 ? 6 : P.max, q = chemin(r, n, long), id = ([x, y]) => q.findIndex(p => p[0] === x && p[1] === y), dessins = r.shuffle([...Array(16).keys()]), dalles = [];
    if (i >= suite.length && !sac.length) sac = r.shuffle(['pivot', 'troc', 'pivot etoile', 'troc etoile', 'etoile']);
    const genre = (suite[i] ?? sac.pop()).split(' ').filter(k => !sans.has(k)); let trous = n === 3 ? 0 : r.int(1, 3);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = id([x, y]); if (k < 0 && trous > 0 && r() < 0.6) { trous--; continue; } dalles.push({ u: x - (n - 1) / 2, v: y - (n - 1) / 2, k, d: dessins[y * n + x], note: (n - 1 - y) * 3 + x + 1 }); }
    L.push({ i, n, genre, dalles, ordre: r.shuffle(dalles.map((_, j) => j)), route: q.map((_, k) => dalles.findIndex(p => p.k === k)), sens: r.pick([-1, 1]), h: [r(), r(), r(), r()] });
  }
  return L;
}

const BRUN = '#43281e', CREME = '#fff0d2', MENTHE = '#7df0c8', ENCRE = '#24150f', OR = '#ffcf4a', BOIS = '#c99a6b', NUAGE = '#a86f4a';
const COUL = ['#ff7a5c', '#5fb0f5', '#f7b538', '#b487f2', '#6cc46a', '#f583b0'];
export function create(env) {
  const { snd, fx, view, rng, pal, vib } = env, plats = plateaux(rng, new Set(env.sans || []));
  const g = { s: 0, score: 0, t: 0, i: -1, niv: P.niv, L: 3, lune: P.lune, phase: 'montre', T: 0, tour: 1, k: 0, lit: -1, mult: 3, dalles: [], route: [], etoile: -1, prise: false, reussis: 0, chutes: [], relus: 0, etoiles: 0, tapes: 0, actif: 0, bouges: [], P, pos, genre: () => plats[g.i].genre };
  const d = { hops: [], x: PAD[0], y: PAD[1], z: 0, sur: -1, joie: 0, choc: 0, msg: null, fin: 0, ang: 0, non: 0, bat: 0, vus: new Set(), eclat: null, retour: 0, oct: 0, reveil: 0 };
  const dire = (s, col = '#ffffff', size = 25, l = 1.2) => { d.msg = { s, col, size, t: 0, d: l }; };
  const a = k => plats[g.i].genre.includes(k), pas = () => lerp(P.pas[1], P.pas[0], Math.exp(-g.i / P.pas[2])), ech = () => plats[g.i].n === 3 ? 1.14 : 1;
  function pos(j) {                                              // centre de la dalle j à l'écran, pivot et échange compris
    const p = g.dalles[j], c = Math.cos(d.ang), s = Math.sin(d.ang), e = ech(); return [W / 2 + (p.u * c - p.v * s) * CX * e, MIL + (p.u * s + p.v * c) * CY * e];
  }
  const pastille = () => env.side(Math.max(0, Math.ceil(g.lune)) + ' s', g.lune < 6);
  plateau(0); g.phase = 'montre'; pastille();

  function plateau(i) {
    const p = plats[i], neuf = p.genre.find(k => !d.vus.has(k)); g.i = i; g.dalles = p.dalles.map(q => ({ ...q, ok: 0, bas: 0, vif: 0 }));
    g.L = clamp(Math.floor(g.niv) - (neuf && neuf !== 'etoile' ? 1 : 0), 3, p.route.length); g.route = p.route.slice(0, g.L); g.k = 0; g.lit = -1; g.tour = 1; g.mult = 3; g.prise = false; g.T = 0; g.phase = 'entre'; g.bouges = []; d.ang = 0;
    const pres = j => g.route.some(k => Math.hypot(g.dalles[k].u - g.dalles[j].u, g.dalles[k].v - g.dalles[j].v) < 1.5); g.etoile = a('etoile') ? p.ordre.find(j => !g.route.includes(j) && pres(j)) ?? -1 : -1; g.quand = 1 + Math.floor(p.h[2] * (g.L - 2));
    d.hops = []; d.sur = -1;
    if (neuf) { d.vus.add(neuf); g.annonce = { etoile: 'Retiens aussi l’étoile !', pivot: 'Attention, ça tourne !', troc: 'Octave va tricher…' }[neuf]; } else g.annonce = null;
  }
  const truc = () => g.tour === 1 && (a('pivot') || a('troc'));   // la surprise n'a lieu qu'au premier passage : regarder encore, c'est revoir le chemin tel qu'il est maintenant
  const ouvert = () => g.i === 0 || g.phase === 'joue' || g.phase === 'libre' || g.phase === 'montre' && (g.tour > 1 || g.lit === g.L - 1 && !truc());

  /* ---------- La démonstration : une note et une dalle à la fois, puis la surprise, puis un temps pour partir ---------- */
  function montre(dt) {
    g.T += dt; const k = Math.floor(g.T / pas());
    if (k !== g.lit && k < g.L) { g.lit = k; const j = g.route[k], p = g.dalles[j]; p.vif = 1; snd.note(p.note, { d: 0.3 }); fx.ring(...pos(j), CREME, 20, 50, 0.35, 6); if (k === g.quand && g.etoile >= 0) { d.eclat = { t: 0 }; snd.tone(1320, 0.18, { type: 'triangle', v: 0.09, to: 1980 }); } }
    if (g.T < g.L * pas()) return;
    g.T = 0; if (!truc()) { g.phase = 'libre'; return; }
    g.phase = 'bouge'; g.troc = null; g.tr = 0;
    g.fois = g.i >= P.double ? 2 : 1;                    // plus tard : demi-tour, ou deux échanges de suite
    if (a('pivot')) { snd.noise(0.5, { v: 0.09, f: 300, to: 900 }); g.duree = P.pivot * (1 + g.fois) / 2; } else { g.duree = P.troc; troque(); }
  }
  function troque() {                                            // une dalle du chemin contre une autre : l'ordre suit les dessins, pas les places
    const p = plats[g.i], h = p.h[g.tr], x = g.route[g.tr ? g.L - 2 : 1 + Math.floor(h * (g.L - 2))], y = p.ordre.find((j, n) => j !== x && j !== g.route.at(-1) && j !== g.etoile && (n + g.tr) % 2 === 0 && Math.hypot(g.dalles[j].u - g.dalles[x].u, g.dalles[j].v - g.dalles[x].v) > 1.2) ?? g.route[0];
    const A = g.dalles[x], B = g.dalles[y]; g.troc = { x, y, a: [A.u, A.v], b: [B.u, B.v] }; g.bouges.push(x, y); snd.tone(300, 0.3, { type: 'square', v: 0.04, to: 520 }); snd.thud(0.16);
  }
  function bouge(dt) {
    g.T += dt; const u = clamp(g.T / g.duree, 0, 1), e = u * u * (3 - 2 * u), p = plats[g.i];
    if (a('pivot')) d.ang = p.sens * g.fois * Math.PI / 2 * e;
    if (g.troc) { const { x, y, a, b } = g.troc, A = g.dalles[x], B = g.dalles[y], m = Math.sin(u * Math.PI) * 0.42, nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny); A.u = lerp(a[0], b[0], e) + nx / l * m; A.v = lerp(a[1], b[1], e) + ny / l * m; B.u = lerp(b[0], a[0], e) - nx / l * m; B.v = lerp(b[1], a[1], e) - ny / l * m; }
    if (u < 1) return;
    if (a('pivot')) { d.ang = 0; for (let n = 0; n < g.fois; n++) for (const q of g.dalles) [q.u, q.v] = [-p.sens * q.v, p.sens * q.u]; snd.thud(0.25); fx.shake(3); }
    if (g.troc && ++g.tr < g.fois) { g.T = 0; return troque(); }
    if (g.troc) snd.thud(0.2); g.troc = null; g.T = 0; g.phase = 'libre';
  }

  /* ---------- Refaire le chemin ---------- */
  function down(x, y) {
    if (g.fini || !g.dalles.length) return; g.tapes++; let j = -1, m = 50 * ech(); g.dalles.forEach((p, i) => { const [a, b] = pos(i), q = Math.hypot(a - x, (b - y) * 1.05); if (q < m && !p.bas) { m = q; j = i; } }); if (j < 0) return;
    if (!ouvert()) { if (g.phase === 'montre' || g.phase === 'bouge') { d.non = 0.35; if (g.phase === 'montre') snd.tone(200, 0.07, { v: 0.05 }); } return; }
    const p = g.dalles[j]; if (p.ok) return; const bon = j === g.route[g.k];
    if (!g.i && !bon) { d.non = 0.35; p.bat = 1; return; }          // premier plateau : on apprend, on ne tombe pas
    if (g.phase !== 'joue') { g.phase = 'joue'; g.T = 0; g.lit = -1; if (g.tour > 1) g.relus++; }
    g.s++;
    if (bon) pose(j, p); else if (j === g.etoile && !g.prise) {
      g.prise = true; g.etoiles++; p.ok = 2; const n = Math.round(P.etoile * g.L * g.L) * g.mult; points(n); d.hops.push({ j }); const [a, b] = pos(j); fx.text(clamp(a, 60, 340), b - 40, '+' + n, OR, 24, 0.6); fx.burst(a, b, [OR, '#ffffff'], 16, { sp: 210, r: 5 }); fx.ring(a, b, OR, 14, 64, 0.45, 8); snd.good(); vib(16);
    } else tombe(j);
  }
  const points = n => { g.score += n; env.score(g.score); };
  function pose(j, p) {
    p.ok = 1; p.vif = 1; g.k++; points(g.k * g.mult); d.hops.push({ j }); snd.note(p.note + 2, { d: 0.26, v: 0.16 }); vib(8); const [x, y] = pos(j); fx.text(clamp(x + 26, 40, 360), y - 22, '+' + g.k * g.mult, g.mult === 3 ? OR : CREME, 13 + Math.min(g.k, 9), 0.55); fx.burst(x, y + 8, [MENTHE, '#ffffff'], 6, { sp: 120, r: 3.5 });
    if (g.k < g.L) return;
    const n = Math.round(P.attrape * g.L * (g.L - 2)) * g.mult, i = g.i; points(n); g.reussis++; g.phase = 'gagne'; g.T = 0; const t = Math.max(0.6, P.gain[0] - P.gain[1] * i); d.plus = t; g.lune = Math.min(P.plein, g.lune + t); g.niv = Math.min(P.max, g.niv + (g.tour === 1 ? P.monte : P.monte * 0.6));
    snd.good(); d.joie = 0.8; d.reveil = 1; fx.freeze(0.035); fx.ring(x, y, OR, 16, 92, 0.5, 11); fx.burst(x, y, [OR, CREME, MENTHE], 20, { sp: 240, r: 5 }); fx.text(76, 176, '+' + n, OR, 27, 1); vib([12, 20, 12]);
    if (g.tour === 1 && g.L >= 5) dire(g.L > 8 ? 'Mémoire d’éléphant !' : g.L > 6 ? 'Quelle tête !' : 'Du premier coup !', '#ffffff', 25, 0.9);
  }
  function tombe(j) {
    const c = a('pivot') && g.tour === 1 ? 'pivot' : a('troc') && g.tour === 1 ? 'troc' : g.tour === 1 ? 'vite' : 'long'; g.chutes.push({ c, L: g.L, k: g.k, i: g.i, t: g.t, etoile: g.etoile >= 0 && !g.prise });
    g.phase = 'rate'; g.T = 0; g.faux = j; d.hops.push({ j, faux: true }); g.lune -= P.chute; g.niv = Math.max(P.niv, Math.floor(g.niv) - P.baisse); vib([30, 30, 50]);
  }
  function ecroule(j) {
    const p = g.dalles[j], [x, y] = pos(j); p.bas = 0.01; d.choc = 1.2; d.chuteT = 0.01; snd.bad(); snd.thud(0.5); fx.shake(9); fx.burst(x, y, [COUL[p.d % 6], dark(COUL[p.d % 6], 0.3)], 18, { sp: 190, r: 6, g: 500 }); fx.text(318, 172, '-' + P.chute + ' s', '#ff9a86', 24, 1); fx.freeze(0.05);
    snd.tone(700, 0.6, { type: 'triangle', v: 0.08, to: 140 });
  }
  function fini() {
    g.fini = true; g.lune = 0; pastille(); env.end(1.5); d.msg = null; d.hops = []; d.sur = -1; const n = g.chutes.length, c = {}; for (const q of g.chutes) c[q.c] = (c[q.c] || 0) + 1; const pire = Object.keys(c).sort((x, y) => c[y] - c[x])[0];
    g.verdict = !g.reussis ? 'Refais le chemin de la lune.' : n < 2 && g.relus > g.reussis * 0.5 ? 'Pars plus tôt : ça paie triple.' : n < 2 ? 'La lune dort, bravo !' : { pivot: 'Ça tourne : retiens les dessins.', troc: 'Suis les dessins échangés.', vite: 'Dans le doute, regarde encore.', long: 'Retiens les dessins.' }[pire];
    if (g.reussis > 5) snd.win(); else [7, 4, 2, 0].forEach((q, i) => snd.note(q, { at: i * 0.16, d: 0.4 }));
  }

  function update(dt) {
    if (g.fini) { d.fin += dt; anime(dt); return; }
    g.t += dt; g.lune -= dt; pastille(); if (g.lune <= 0) return fini(); if (g.lune < 6 && Math.floor(g.lune * 1.5) !== d.tic) { d.tic = Math.floor(g.lune * 1.5); snd.tone(880, 0.05, { type: 'triangle', v: 0.05 }); }
    if (g.phase === 'entre') { g.T += dt; if (g.T >= P.entre) { g.phase = 'montre'; g.T = 0; if (g.annonce) dire(g.annonce, '#ffffff', 23, 1.9); } }
    else if (g.phase === 'montre') montre(dt);
    else if (g.phase === 'bouge') bouge(dt);
    else if (g.phase === 'libre') { g.T += dt; g.actif += dt; if (g.T >= P.repos) { g.tour++; g.mult = Math.max(1, 4 - g.tour); g.phase = 'montre'; g.T = 0; g.lit = -1; snd.tone(300, 0.12, { v: 0.07, to: 220 }); } }
    else if (g.phase === 'joue') { g.T += dt; g.actif += dt; }
    else if (g.phase === 'gagne') { g.T += dt; if (g.T >= P.gagne && !d.hops.length) plateau(g.i + 1); }
    else if (g.phase === 'rate') { if (!d.hops.length) g.T += dt; if (g.T >= P.rate) plateau(g.i + 1); }
    anime(dt);
  }
  function anime(dt) {
    if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null; for (const k of ['joie', 'choc', 'non']) d[k] = Math.max(0, d[k] - dt); d.reveil = Math.max(0, d.reveil - dt * 1.6);
    for (const p of g.dalles) { p.vif = Math.max(0, p.vif - dt * 2.6); p.bat = Math.max(0, (p.bat || 0) - dt * 3); if (p.bas) p.bas += dt; }
    if (d.eclat && (d.eclat.t += dt) > 0.85) d.eclat = null; d.oct += ((a('troc') && g.tour === 1 && (g.phase === 'montre' || g.phase === 'bouge') ? 1 : 0) - d.oct) * Math.min(1, dt * 9);
    const h = d.hops[0]; if (h) {                                // les bonds suivent les tapes, plus vite s'il y en a en attente
      if (h.t == null) { h.t = 0; h.de = [d.x, d.y]; } h.t += dt * (1 + d.hops.length * 0.9) / 0.27; const u = Math.min(1, h.t), [x, y] = pos(h.j); d.x = lerp(h.de[0], x, u); d.y = lerp(h.de[1], y - 8, u); d.z = Math.sin(u * Math.PI) * (26 + Math.hypot(x - h.de[0], y - h.de[1]) * 0.14);
      if (u >= 1) { d.hops.shift(); d.z = 0; d.sur = h.j; d.bat = 1; const p = g.dalles[h.j]; if (p) p.bat = 1; if (h.faux) ecroule(h.j); }
    } else if (d.sur >= 0 && !d.chuteT) { const [x, y] = pos(d.sur); d.x = x; d.y = y - 8; }
    d.bat = Math.max(0, d.bat - dt * 5);
    if (d.chuteT) { d.chuteT += dt; if (d.chuteT > 0.6) { d.chuteT = 0; d.retour = 0.01; d.sur = -1; } }
    else if (d.retour) { d.retour += dt; const u = clamp(d.retour / 0.6, 0, 1); d.x = lerp(80, PAD[0], u); d.y = lerp(740, PAD[1], u); d.z = Math.sin(u * Math.PI) * 110; if (u >= 1) { d.retour = 0; d.z = 0; d.bat = 1; snd.pop(3); } }
    else if (d.sur < 0 && !h && (d.x !== PAD[0] || d.y !== PAD[1])) { d.v ??= [d.x, d.y, 0]; d.v[2] += dt / 0.22; const u = Math.min(1, d.v[2]); d.x = lerp(d.v[0], PAD[0], u); d.y = lerp(d.v[1], PAD[1], u); d.z = Math.sin(u * Math.PI) * 60; if (u >= 1) { d.v = null; d.z = 0; d.bat = 1; } }   // nouveau plateau : il redescend sur son tambour
  }

  /* ---------- Dessin ---------- */
  const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); }, ov = (c, x, y, a, b, col, q = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), q, 0, TAU); c.fill(); };
  const re = (c, x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }, li = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }, poly = (c, col, ...p) => { c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); c.stroke(); };
  const alea = n => { const q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); };                       // décor seulement
  const astre = (c, x, y, r, col, q = 0) => { c.fillStyle = c.strokeStyle = col; c.lineWidth = r * 0.24; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 10; i++) { const A = q - Math.PI / 2 + i * Math.PI / 5, R = i % 2 ? r * 0.5 : r; c.lineTo(x + Math.cos(A) * R, y + Math.sin(A) * R); } c.closePath(); c.fill(); c.stroke(); };
  // Seize dessins francs, tous différents par la silhouette (c'est eux qu'on retient quand le plateau bouge). f : couleur, t : trait en creux
  const DESSINS = [
    (c, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, 14); c.bezierCurveTo(-24, -2, -14, -19, 0, -7); c.bezierCurveTo(14, -19, 24, -2, 0, 14); c.fill(); },                       // cœur
    (c, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, -16); c.bezierCurveTo(5, -6, 12, 0, 12, 5); c.arc(0, 4, 12, 0.08, Math.PI - 0.08); c.bezierCurveTo(-12, 0, -5, -6, 0, -16); c.fill(); },   // goutte
    (c, f) => poly(c, f, 4, -15, -10, 2, -1, 2, -4, 15, 10, -3, 1, -3),                                                      // éclair
    (c, f, t) => { for (let i = 0; i < 5; i++) { const A = i * TAU / 5 - 1.57; dot(c, Math.cos(A) * 9, Math.sin(A) * 9, 6.6, f); } dot(c, 0, 0, 5, t); },                                      // fleur
    (c, f, t) => { re(c, -5, -1, 10, 15, f, 4); c.fillStyle = f; c.beginPath(); c.ellipse(0, 0, 16, 14, 0, Math.PI, TAU); c.fill(); dot(c, -6, -6, 3, t); dot(c, 5, -8, 2.6, t); },            // champignon
    (c, f, t) => { ov(c, -3, 0, 12, 9, f); poly(c, f, 6, 0, 15, -8, 15, 8); dot(c, -8, -2, 2.2, t); },                          // poisson
    (c, f, t) => { dot(c, -8, 0, 8, f); dot(c, -8, 0, 3.4, t); re(c, -2, -3, 18, 6, f, 2); re(c, 7, 0, 4, 9, f, 1.5); re(c, 12, 0, 4, 8, f, 1.5); },                                       // clé
    (c, f) => { poly(c, f, -13, 10, -14, -8, -6, 0, 0, -12, 6, 0, 14, -8, 13, 10); for (const x of [-14, 0, 14]) dot(c, x, x ? -10 : -14, 3, f); },                                          // couronne
    (c, f, t) => { dot(c, 0, 0, 10.5, f); c.strokeStyle = t; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 1, 17, 5, -0.35, 0.05, Math.PI - 0.05); c.stroke(); c.strokeStyle = f; c.lineWidth = 3.6; c.beginPath(); c.ellipse(0, 1, 17, 5, -0.35, -0.5, Math.PI + 0.5); c.stroke(); },   // planète
    (c, f) => { dot(c, -8, 3, 7, f); dot(c, 1, -4, 9, f); dot(c, 9, 3, 7, f); re(c, -9, 1, 19, 9, f, 4); },                                                                             // nuage
    (c, f, t) => { c.fillStyle = f; c.beginPath(); c.moveTo(-12, 13); c.quadraticCurveTo(-15, -12, 14, -14); c.quadraticCurveTo(14, 14, -12, 13); c.fill(); li(c, t, 2.4, -12, 13, 5, -5); },                                                                                    // feuille
    (c, f) => { dot(c, -7, 7, 7, f); dot(c, 8, 8, 7, f); li(c, f, 3, -6, 2, 2, -13, 8, 3); ov(c, 8, -12, 6, 3, f, 0.3); },                                                            // cerises
    (c, f, t) => { c.fillStyle = f; c.beginPath(); c.arc(0, 0, 15, Math.PI, TAU); c.fill(); li(c, f, 3.2, 0, 0, 0, 11); c.beginPath(); c.arc(4, 11, 4, 0, Math.PI); c.stroke(); for (const x of [-10, 0, 10]) dot(c, x, 1.5, 4, t); li(c, f, 3.2, 0, -14, 0, 11); },            // parapluie
    (c, f, t) => { poly(c, f, -14, -1, 0, -14, 14, -1); re(c, -10, -2, 20, 15, f, 2); re(c, -3.5, 4, 7, 9.5, t, 2); },                                                                    // maison
    (c, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(-13, 8); c.quadraticCurveTo(-8, 3, -8, -4); c.arc(0, -5, 8, Math.PI, TAU); c.quadraticCurveTo(8, 3, 13, 8); c.closePath(); c.fill(); dot(c, 0, 11.5, 4, f); dot(c, 0, -14, 3, f); },                                                               // cloche
    (c, f) => { ov(c, -7, 9, 6, 4.6, f, -0.3); ov(c, 8, 6, 6, 4.6, f, -0.3); li(c, f, 3, -2.4, 9, -2.4, -11); li(c, f, 3, 12.6, 6, 12.6, -14); li(c, f, 5.5, -2, -11, 12, -13.4); },                            // notes
  ];
  // Dalle : 0 au repos, 1 éclairée, 2 refaite, 3 étoile prise
  const TOILES = new Map(), dalle = (k, e) => { const id = k * 4 + e; let s = TOILES.get(id); if (s) return s;
    s = sprite(104, (c, m) => {
      const col = [COUL[k % 6], CREME, '#1f9e82', OR][e], f = [CREME, dark(COUL[k % 6], 0.18), '#d8fff1', '#8a5200'][e]; c.translate(m, m);
      poly(c, dark(BOIS, 0.62), -13, 30, 13, 30, 0, 45); re(c, -36, -28, 72, 71, dark(col, 0.42), 17); re(c, -36, -29, 72, 58, light(col, e === 1 ? 0.6 : 0.34), 17); re(c, -36, -26, 72, 56, col, 16); c.globalAlpha = 0.35; re(c, -28, -21, 24, 5, '#ffffff', 2.5); c.globalAlpha = 1;
      c.translate(0, 2); c.scale(1.18, 1.18); if (e !== 1) { c.save(); c.translate(0, 2.2); DESSINS[k](c, dark(col, 0.38), dark(col, 0.38)); c.restore(); } DESSINS[k](c, f, col);
    }); TOILES.set(id, s); return s; };
  function ciel(c, t) {                                          // un mobile de chambre d'enfant suspendu dans la nuit, des îlots au loin
    const { x0, y0, x1, y1 } = view, w = x1 - x0, dy = Math.sin(t * 0.3) * 4; c.fillStyle = BRUN; c.fillRect(x0 - 20, y0 - 20, w + 40, y1 - y0 + 40);
    ov(c, W / 2, 150, 230, 200, '#523225'); ov(c, W / 2, 150, 150, 128, '#633e2d');
    for (let i = 0; i < 46; i++) { const x = x0 + alea(i) * w, y = y0 + alea(i + 0.5) * (y1 - y0) * 0.86, r = 1 + alea(i + 0.2) * 1.8, q = 0.6 + 0.4 * Math.sin(t * 1.4 + i * 2); dot(c, x, y, r * q, '#a37659'); }
    for (const [x, y, r, k] of [[28, 236, 26, 0], [376, 268, 21, 1], [14, 520, 17, 2], [392, 486, 24, 0]]) { const X = x < 200 ? x + x0 * 0.6 : x + (x1 - W) * 0.6, Y = y + Math.sin(t * 0.7 + x) * 5; poly(c, '#5a3729', X - r * 0.7, Y + 4, X + r * 0.7, Y + 4, X + 2, Y + r * 1.2); ov(c, X, Y, r, r * 0.36, '#8a5a40'); if (k === 1) { re(c, X - 6, Y - 15, 12, 15, '#5a4032', 3); re(c, X - 2.5, Y - 10, 5, 6, OR, 1); } else for (let i = 0; i < 2 + k; i++) dot(c, X - 7 + i * 8, Y - 7 - i % 2 * 3, 6, '#5a4032'); }
    for (let i = 0; i < 6; i++) { const x = [46, 98, 138, 268, 312, 356][i], l = [150, 206, 112, 118, 214, 160][i], q = Math.sin(t * 0.8 + i * 1.3) * 0.035, X = x + Math.sin(q) * l, Y = l + dy; li(c, '#7d533e', 1.6, x, y0 - 10, X, Y - 9); if (i % 3 === 1) { dot(c, X, Y, 9, '#a8714c'); c.strokeStyle = '#c48f63'; c.lineWidth = 3; c.beginPath(); c.ellipse(X, Y, 15, 4.5, -0.3, 0, TAU); c.stroke(); } else astre(c, X, Y, 9 - i % 2, i % 2 ? '#c48f63' : '#a8714c', q * 6); }
  }
  function lune(c, t) {                                          // le chrono : elle décroît, ses paupières tombent, et elle ronfle à la fin
    const x = W / 2, y = 152 + Math.sin(t * 0.9) * 3, r = 50 * (1 + Math.sin(d.reveil * Math.PI) * 0.12), f = clamp(g.lune / P.lune, 0, 1), dodo = d.reveil > 0 ? 0 : clamp(1.1 - f * 1.5, 0, 1), peu = g.lune < 6 && !g.fini, o = peu ? Math.sin(t * 9) * 2 : 0;
    dot(c, x + 3 + o, y + 5, r, ENCRE); dot(c, x + o, y, r, '#7a5a47'); c.save(); c.translate(x + o, y);
    if (f > 0) { c.fillStyle = CREME; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(1 - 2 * f) * r, r, 0, Math.PI / 2, Math.PI * 1.5, f < 0.5); c.fill(); }
    c.globalAlpha = 0.16; for (const [a, b, q] of [[-26, -20, 8], [27, 20, 9], [-18, 30, 6], [22, -30, 5]]) dot(c, a, b, q, '#8a4a20'); c.globalAlpha = 1;
    for (const s of [-1, 1]) { const X = s * 15; ov(c, X, -3, 8, 9.5, '#ffffff'); dot(c, X + clamp((d.x - W / 2) / 60, -3, 3), 0, 4.6, ENCRE); if (dodo > 0) { c.save(); c.beginPath(); c.ellipse(X, -3, 9, 10.5, 0, 0, TAU); c.clip(); c.fillStyle = '#d9b98f'; c.fillRect(X - 10, -14, 20, 22 * dodo); c.restore(); li(c, ENCRE, 2.6, X - 8, -14 + 21 * dodo, X + 8, -14 + 21 * dodo); } ov(c, s * 27, 11, 6, 4, '#ff9d86'); }
    if (g.fini || d.choc > 0) ov(c, 0, 17, 5, 5 + Math.sin(t * 4) * 2, ENCRE); else { c.strokeStyle = ENCRE; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(0, 11, 7, 0.4, Math.PI - 0.4); c.stroke(); }
    c.rotate(-0.12 + Math.sin(t * 1.1) * 0.04); c.fillStyle = dark('#ff7a5c', 0.25); c.beginPath(); c.moveTo(-34, -36); c.quadraticCurveTo(-8, -86, 44, -66); c.quadraticCurveTo(66, -56, 62, -32); c.quadraticCurveTo(50, -56, 36, -36); c.closePath(); c.fill(); c.fillStyle = '#ff7a5c'; c.beginPath(); c.moveTo(-36, -36); c.quadraticCurveTo(-8, -84, 42, -65); c.quadraticCurveTo(20, -58, 30, -38); c.closePath(); c.fill(); re(c, -41, -43, 80, 13, CREME, 6.5); dot(c, 62, -30, 8, '#ffffff'); c.restore();
    if (g.fini) for (let i = 0; i < 3; i++) { const u = (d.fin * 0.7 + i / 3) % 1; c.globalAlpha = 1 - u; label(c, 'z', x + 44 + u * 34 + Math.sin(u * 7) * 5, y - 8 - u * 60, 12 + u * 14, CREME); c.globalAlpha = 1; }
  }
  function bout(c, x, y, t, e = 1) {                             // le bout de lune, à attraper
    c.save(); c.translate(x, y); c.scale(e, e); c.rotate(-0.3 + Math.sin(t * 5) * 0.12); for (const [q, col] of [[1.6, ENCRE], [0, OR]]) { c.fillStyle = col; c.beginPath(); c.arc(0, q, 15 + q, 0.55, TAU - 1.25); c.quadraticCurveTo(-5, q - 2, Math.cos(0.55) * 15, q + Math.sin(0.55) * 15); c.fill(); } dot(c, -8, -1, 2.2, ENCRE); c.restore();
  }
  function badge(c, t) {                                         // ce que paie un départ maintenant, et le temps qu'il reste pour en profiter
    if (g.fini || !g.i && !g.s) return; const u = g.phase === 'libre' ? 1 - g.T / P.repos : g.phase === 'joue' || g.phase === 'gagne' ? 1 : g.phase === 'rate' || g.phase === 'entre' ? 0 : 1, vif = g.phase === 'libre' && g.mult > 1, x = 318, y = 158, r = 25, col = g.mult === 3 ? OR : g.mult === 2 ? '#ffffff' : '#c9a98e', e = 1 + (vif ? Math.sin(t * 14) * 0.05 : 0);
    if (!u) return; c.save(); c.translate(x, y); c.scale(e, e); dot(c, 0, 2, r + 5, ENCRE); dot(c, 0, 0, r + 4, '#5a4032'); c.strokeStyle = col; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.01, u)); c.stroke(); label(c, '×' + g.mult, 0, 1, 20, col); c.restore();
  }
  function plat(c, t, T) {
    const p = plats[g.i], e = ech(), fin = g.fini ? d.fin : 0, ent = g.phase === 'entre' ? clamp(g.T / P.entre, 0, 1) : 1, sort = g.phase === 'gagne' ? clamp((g.T - P.gagne + 0.22) / 0.22, 0, 1) : g.phase === 'rate' ? clamp((g.T - P.rate + 0.22) / 0.22, 0, 1) : 0, pre = !g.t;
    let on = -1, u = 0, dem = g.phase === 'montre'; const pp = pas();                                   // dalle éclairée et place du bout de lune
    const bT = pre ? t % (g.L * pp + 0.9) : dem ? g.T : 0; if (pre || dem) { on = Math.min(g.L - 1, Math.floor(bT / pp)); u = (bT / pp) % 1; if (bT >= g.L * pp) u = 1; }
    if (!g.i && g.phase === 'joue') { const q = g.T % ((g.L - g.k) * pp + 0.7); on = Math.min(g.L - 1, g.k + Math.floor(q / pp)); u = 1; }
    const lit = on < 0 ? -1 : g.route[on], montree = pre || dem && !(g.i === 0 && g.s);
    const L = g.dalles.map((q, j) => ({ q, j, p: pos(j) })).sort((A, B) => A.p[1] - B.p[1]);
    for (const { q, j, p: [x, y] } of L) {
      const flot = Math.sin(t * 1.6 + q.d * 1.9) * 1.6, dl = clamp(ent * 1.6 - alea(q.d) * 0.6, 0, 1), chut = Math.max(0, fin - 0.12 - alea(q.d + 0.3) * 0.5), Y = y + flot - (1 - back(dl)) * 60 + chut * chut * 900, vif = Math.max(q.vif, j === lit ? 1 : 0), st = q.ok === 2 ? 3 : q.ok ? 2 : j === lit ? 1 : 0;
      let S = e * (1 + (st === 1 ? 0.09 : 0) + q.vif * 0.05) * Math.min(1, dl * 1.4) * (1 - sort); if (q.bas) S *= Math.max(0, 1 - q.bas * 2.2); if (S <= 0.02) continue; const troc = g.troc && (g.troc.x === j || g.troc.y === j);
      const n = 104 * S; c.drawImage(dalle(q.d, st), x - n / 2, Y - n / 2 - (st === 1 ? 5 : 0) + (q.bat || 0) * 5 - (troc ? 7 : 0), n, n);
    }
    // Le ruban : les deux derniers pas du bout de lune, ou la suite du chemin après une chute
    if (sort > 0.5 || fin) return; const pt = k => { const [x, y] = pos(g.route[k]); return [x, y - 6]; };
    if (montree && on >= 0) for (let k = Math.max(1, on - 2); k <= on; k++) { const v = clamp(1 - (on - k + u) / 3, 0, 1), [a1, b1] = pt(k - 1), [a2, b2] = pt(k), q = k === on ? Math.min(1, u * 3) : 1; c.globalAlpha = v * 0.95; li(c, ENCRE, 11, a1, b1, lerp(a1, a2, q), lerp(b1, b2, q)); li(c, OR, 6, a1, b1, lerp(a1, a2, q), lerp(b1, b2, q)); c.globalAlpha = 1; }
    if (g.phase === 'rate' && g.T > 0) {                         // où il fallait aller
      const n = Math.min(g.L - 1, g.k + Math.floor(g.T / 0.09)), pts = []; if (g.k) pts.push(...pt(g.k - 1)); for (let k = g.k; k <= n; k++) pts.push(...pt(k)); li(c, ENCRE, 11, ...pts); li(c, OR, 6, ...pts); const [x, y] = pt(g.k), q = 1 + Math.sin(t * 12) * 0.1; c.strokeStyle = ENCRE; c.lineWidth = 9; c.beginPath(); c.ellipse(x, y + 8, 41 * q, 33 * q, 0, 0, TAU); c.stroke(); c.strokeStyle = OR; c.lineWidth = 5; c.stroke();
    }
    if (d.eclat && g.etoile >= 0 && !g.prise) { const [x, y] = pos(g.etoile), q = d.eclat.t / 0.85, s = back(clamp(q / 0.25, 0, 1)) * clamp((1 - q) / 0.2, 0, 1); astre(c, x, y - 9 - Math.sin(q * Math.PI) * 14, 21 * s, ENCRE, t * 2); astre(c, x, y - 11 - Math.sin(q * Math.PI) * 14, 17 * s, '#ffffff', t * 2); astre(c, x, y - 11 - Math.sin(q * Math.PI) * 14, 12 * s, OR, t * 2); }
    // Le bout de lune
    if (g.phase === 'gagne') { const q = clamp(g.T / P.gagne, 0, 1), [x, y] = pt(g.L - 1); if (!d.hops.length || q > 0.3) return bout(c, lerp(x, W / 2, ease(q)), lerp(y - 32, 152, q) - Math.sin(q * Math.PI) * 30, t, 1.1 - q * 0.6); return bout(c, x, y - 32, t); }
    if (ent < 1) return;
    if (montree && on >= 0) { const A = pt(Math.max(0, on - 1)), B = pt(on), q = on ? Math.min(1, u * 3) : 1; return bout(c, lerp(A[0], B[0], q), lerp(A[1], B[1], q) - 34 - Math.sin(q * Math.PI) * 14, t, 1.1); }
    const [x, y] = pt(g.L - 1); bout(c, x, y - 32 - Math.abs(Math.sin(t * 4)) * 5, t);
  }
  function bas(c, t) {                                           // nuages du bas : Pépin y rebondit avant de revenir
    const { x0, x1, y1 } = view, w = x1 - x0; for (const [k, Y, col, r] of [[0, 700, '#7d4f38', 40], [1, 734, NUAGE, 44]]) { c.fillStyle = col; c.beginPath(); c.rect(x0 - 20, Y, w + 40, Math.max(0, y1 - Y + 30)); for (let i = -1; i < w / 58 + 2; i++) { const X = x0 + i * 58 + k * 26 + Math.sin(t * 0.4 + i + k) * 6, q = r * (0.72 + alea(i + k * 9) * 0.4); c.moveTo(X + q, Y); c.arc(X, Y, q, 0, TAU); } c.fill(); }
    for (let i = Math.floor(x0 / 66); i < x1 / 66 + 1; i++) for (let j = 0; j < 2; j++) astre(c, i * 66 + 18 + j * 33, 734 + j * 40, 6, '#bb8159', i + j);
  }
  function draw(c, t) {
    ciel(c, t); lune(c, t); badge(c, t); bas(c, t);
    const [px, py] = PAD; cyl(c, px, py + 38, 35, 24, '#e2573d', 35); ov(c, px, py + 14, 31, 20, CREME); c.save(); c.translate(px, py + 27); for (let i = -2; i < 3; i++) li(c, OR, 3, i * 14 - 5, -1 - Math.abs(i) * 4, i * 14, 19 - Math.abs(i) * 5, i * 14 + 5, -1 - Math.abs(i) * 4); c.restore();
    plat(c, t);
    if (d.oct > 0.03) {                                          // Octave surgit en bas à droite et allonge le bras jusqu'aux dalles
      const x = 338, y = lerp(790, 650, d.oct), k = 0.72, A = g.troc && [pos(g.troc.x), pos(g.troc.y)]; c.save(); c.translate(x, y); c.scale(k, k); octave(c, { t, mood: g.troc ? 'effort' : 'content', look: -1, arms: i => A && (i === 0 || i === 3) ? [(A[i ? 1 : 0][0] - x) / k, (A[i ? 1 : 0][1] + 6 - y) / k] : null }); c.restore();
    }
    // Pépin, toujours au-dessus de ce sur quoi il saute
    const tombe = d.chuteT ? clamp(d.chuteT / 0.55, 0, 1) : 0, e = 1.02 * (1 - tombe * 0.85), sq = d.bat * 0.2, hx = d.hops.length ? 0.6 : 0, non = d.non > 0 ? Math.sin(d.non * 40) * 4 : 0; if (tombe < 1) {
      if (!tombe && !d.retour) { c.globalAlpha = 0.9; shadow(c, d.x, d.y + 14, 13); c.globalAlpha = 1; }
      c.save(); c.translate(d.x + non, d.y - d.z - 9 + tombe * 30); c.scale(e * (1 + sq), e * (1 - sq)); c.rotate(tombe * 7 + (d.retour ? d.retour * 10 : 0)); pepin(c, { t, mood: d.choc > 0 ? tombe ? 'peur' : 'ko' : g.phase === 'gagne' || d.joie > 0 ? 'joie' : 'ok', flap: d.choc > 0 || d.joie > 0 ? 1 : hx }); c.restore();
    }
    if (g.fini) { const u = back(clamp((d.fin - 0.35) / 0.25, 0, 1)); if (u > 0) label(c, g.verdict, W / 2, 264, 18 * u); }
    else if (d.msg) { const q = d.msg; c.globalAlpha = clamp((q.d - q.t) / 0.2, 0, 1); label(c, q.s, W / 2, 238, q.size * back(clamp(q.t / 0.18, 0, 1)), q.col); c.globalAlpha = 1; }
  }
  return { g, update, draw, down, hint: pos(g.route[0]) };
}
