// Tourneboule : on fait tourner la roue du doigt, et Pépin tombe d'anneau en anneau jusqu'à la sortie, puis dans la roue suivante.
// Pépin reste en bas, c'est le labyrinthe qui défile sous lui : à chaque anneau, partir à gauche ou à droite, puis ralentir pour tomber dans le trou.
// Repère : angles d'écran (0 à droite, PI / 2 en bas). Un angle « local » est écrit sur l'anneau ; à l'écran il vaut local + sens x tour.
import { TAU, FONT, clamp, lerp, ease, back, light, dark, label } from '../core.js';
import { pepin, octave } from '../perso.js';

// Réglages mesurés au robot (test/bots/tourneboule-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { cx: 200, cy: 392, D: 670, R: 176, b: 15, e: 4.5, g: 1900, rebond: 0.18, roule: 0.7, calme: 3, prise: 130, k: 20, vmax: 7.5, trou: 30, serre: 0.5, serremin: 25, pique: 15, chrono: 27, bonus: [4, 3, 3, 2, 2, 2, 2, 1], plafond: 80,
  suite: 1.1, paliers: [4, 10], tire: 0.5, elan: 2.1, lache: 3.2, vif: 3.4 };
export const BAS = Math.PI / 2;
const mod = a => { a %= TAU; return a < 0 ? a + TAU : a; }, tour = a => mod(a + Math.PI) - Math.PI;
const SORTIE = '#b8ff6a', TEINTES = [['#17808f', '#2fb9c6'], ['#6540c4', '#9a78f2'], ['#b0336f', '#f070a4'], ['#2c5cc0', '#6c9bff']].map(([sol, bord]) => ({ sol, sol2: light(sol, 0.09), bord, mur: light(bord, 0.78), ombre: dark(sol, 0.5) }));
const RAYONS = { 2: [106, 176], 3: [76, 126, 176], 4: [50, 92, 134, 176] };

/* ---------- Le labyrinthe ---------- */
// Ce qu'on rencontre en tournant dans le sens s, quand Pépin est posé sur l'anneau i : le premier trou, la première épine ou le premier rayon.
export function devant(w, i, th, s) {
  const A = w.anneaux[i], q = p => mod(s * ((BAS - p) * A.sens - th)), r = { quoi: '', d: 99 }, vu = (quoi, d, o) => { if (d < r.d) { r.quoi = quoi; r.d = d; r.o = o; } };
  for (const t of A.trous) { let d = q(t.a); if (d > TAU - t.h * 0.5) d = 0; vu('trou', d, t); }
  for (const p of A.piques) if (!p.casse) { let d = q(p.a) - p.h; if (d < 0 && d > -p.h * 2) d = 0; vu('pique', d < 0 ? d + TAU : d, p); }
  if (i) for (const m of w.rayons) if (m.i === i - 1) vu('mur', Math.max(0, mod(s * ((BAS - m.a) * w.anneaux[m.i].sens - th)) - (P.b + P.e) / (A.R - P.b)), m);
  return r;
}
// Tous les chemins vers la sortie : { d : tours à faire, s : sens à prendre }, ou null si on est coincé.
export function chemin(w, i, th, ch = 'court') {
  if (i >= w.anneaux.length) return { d: 0, s: 0 };
  let r = null; for (const s of [-1, 1]) { const v = devant(w, i, th, s); if (v.quoi !== 'trou') continue; const n = chemin(w, i + 1, th + s * v.d, ch); if (n && (!r || (ch === 'court') === (v.d + 0.35 + n.d < r.d))) r = { d: v.d + 0.35 + n.d, s, v }; }
  return r;
}
// Chaque endroit où l'on peut atterrir laisse au moins un trou à prendre, et jamais une épine juste sous les pieds.
function sain(w, i, th, vus) {
  if (i >= w.anneaux.length) return true; let ok = false;
  const [g, d] = [-1, 1].map(s => ({ ...devant(w, i, th, s), s })); if (Math.min(...[g, d].map(v => v.quoi === 'pique' ? v.d * w.anneaux[i].R : 99)) < 42) return false;
  if (g.quoi === 'trou' && d.quoi === 'trou' && g.o === d.o && w.anneaux[i].trous.length > 1) return false;
  for (const v of [g, d]) if (v.quoi === 'trou') { if (v.d > 0.06 && v.d * w.anneaux[i].R < 46) return false; ok = true; vus.push({ i, th, s: v.s, d: v.d }); if (!sain(w, i + 1, th + v.s * v.d, vus)) return false; }
  return ok;
}
// Ce que chaque roue apporte. n : anneaux, p : épines, m : rayons, e : étoiles, oct : Octave tire la roue, inv : un anneau tourne à l'envers.
const MENU = [{ n: 2, p: 0, m: 0, e: 0 }, { n: 2, p: 1, m: 0, e: 1 }, { n: 3, p: 2, m: 0, e: 1 }, { n: 3, p: 2, m: 1, e: 1, oct: 1 }, { n: 3, p: 2, m: 0, e: 1, inv: 1 }, { n: 4, p: 3, m: 2, e: 2 }, { n: 4, p: 3, m: 1, e: 2, inv: 1 }, { n: 4, p: 3, m: 1, e: 2, oct: 1 }];
const menu = k => k < MENU.length ? MENU[k] : { n: 4, p: 4, m: k % 3 === 2 ? 2 : 1, e: 2, oct: k % 3 === 1, inv: k % 3 !== 1 };
function roue(r, k, sans) {
  const M = menu(k), n = M.n, R = RAYONS[n], cible = n * 1.15 + 0.1; let mieux = null, note = 1e9;
  for (let essai = 0, bons = 0; essai < 900 && bons < 14; essai++) {
    const inv = M.inv && !sans.includes('envers') ? r.int(1, n - 2) : -1;
    const w = { k, n, anneaux: R.map((R, i) => ({ R, sens: i === inv ? -1 : 1, trous: [], piques: [] })), rayons: [], etoiles: [], th: 0, om: 0, but: 0, oct: null };
    for (const [i, A] of w.anneaux.entries()) { const h = Math.max(P.serremin, P.trou - k * P.serre) / A.R, a = r() * TAU, nb = i === n - 1 || k === 0 ? 1 : 2; for (let j = 0; j < nb; j++) A.trous.push({ a: a + j * (Math.PI + r.range(-0.9, 0.9)), h }); }
    if (!sans.includes('rayon')) for (let j = 0; j < M.m; j++) { const i = r.int(0, n - 2), a = r() * TAU, l = [w.anneaux[i], w.anneaux[i + 1]]; if (l.some(A => A.sens < 0) || l.some(A => A.trous.some(t => Math.abs(tour(t.a - a)) < t.h + 26 / A.R))) continue; w.rayons.push({ i, a }); }
    if (!sans.includes('pique')) for (let j = 0; j < M.p; j++) { const i = r.int(k > 5 ? 0 : 1, n - 1), A = w.anneaux[i], h = P.pique / A.R, a = r() * TAU; if (A.trous.some(t => Math.abs(tour(t.a - a)) < t.h + h + 16 / A.R) || A.piques.some(p => Math.abs(tour(p.a - a)) < 3 * h)) continue; A.piques.push({ a, h }); }
    const vus = []; if (!sain(w, 0, 0, vus)) continue;
    const c = chemin(w, 0, 0), l = chemin(w, 0, 0, 'long'), manque = M.p - w.anneaux.reduce((s, A) => s + A.piques.length, 0) + M.m - w.rayons.length;
    const q = Math.abs(c.d - cible) + Math.max(0, n * 0.75 - (l.d - c.d)) * 0.8 + (sans.length ? 0 : manque * 0.5); bons++;
    if (q < note) { note = q; mieux = w; w.vus = vus; w.c = c.d; }
  }
  const w = mieux;
  // Les étoiles attendent sur les détours : les prendre coûte du temps, les laisser coûte des points.
  const court = new Set(); { let th = 0; for (let i = 0; i < n; i++) { const c = chemin(w, i, th); court.add(i + '/' + c.s + '/' + th.toFixed(3)); th += c.s * c.v.d; } }
  const loin = r.shuffle(w.vus.filter(v => v.d > 0.9)), rang = v => (court.has(v.i + '/' + v.s + '/' + v.th.toFixed(3)) ? 1 : 0) + v.i * 0.1; if (!sans.includes('etoile')) for (const v of loin.sort((a, b) => k === 1 ? rang(b) - rang(a) : rang(a) - rang(b))) {
    if (w.etoiles.length >= M.e) break; const A = w.anneaux[v.i], a = (BAS - (v.th + v.s * v.d * 0.55) * A.sens); if (w.etoiles.some(e => e.i === v.i && Math.abs(tour(e.a - a)) < 0.7)) continue; w.etoiles.push({ i: v.i, a, t: 0 });
  }
  if (M.oct && !sans.includes('octave')) w.oct = { t: 0, s: r() < 0.5 ? 1 : -1, phase: 'guette', force: 0, x: 0, y: 0, rot: 0 };
  return w;
}

export function create(env) {
  const { snd, fx, view, rng: r, pal, vib } = env, sans = env.sans || [], roues = []; for (let k = 0; k < 34; k++) roues.push(roue(r, k, sans));
  // phase : attente > chute > joue > pique > fin. x, y : Pépin, par rapport au centre de la roue k. i : anneaux déjà franchis.
  const g = { s: 0, phase: 'attente', k: 0, w: roues[0], roues, x: 0, y: -P.D, vx: 0, vy: 0, i: 0, max: 0, t: 0, tp: 0, reste: P.chrono, pts: 0, suite: 0, depuis: 9, meilleure: 0, etoiles: 0, piques: 0, ejectes: 0, tirs: 0, fini: false, P };
  const va = p => { g.phase = p; g.tp = 0; };
  const d = { cam: 0, msg: null, vus: new Set(), cran: 0, langue: 0, ecrase: 0, mood: 'ok', fin: 0, mots: [], x0: 0, y0: 0, bip: 0, peur: 0, saut: 0 };
  const dire = (s, size = 26, l = 1.2) => { d.msg = { s, size, t: 0, d: l }; }, unefois = (k, f) => { if (!d.vus.has(k)) { d.vus.add(k); f(); } };
  const X = () => P.cx + g.x, Y = () => P.cy + g.k * P.D + g.y - d.cam;
  const mot = (x, y, s, col, size = 18, l = 0.8) => { if (d.mots.length > 6) d.mots.shift(); d.mots.push({ x, y, s, col, size, l, t: 0 }); };
  const points = n => { g.pts += Math.round(n); env.score(g.pts); };
  env.side(Math.ceil(g.reste) + ' s');

  function lance() { g.s++; va('chute'); g.x = 0; g.y = -P.D + 40; d.x0 = 0; d.y0 = g.y; g.vx = g.vy = 0; snd.tone(700, 0.4, { v: 0.09, to: 260 }); }
  function atterrit() {
    va('joue'); g.x = 0; g.y = 0; g.vx = 0; g.vy = 260; g.i = g.max = 0; g.w.but = g.w.th; d.ecrase = 0.25; snd.thud(0.3); snd.tap(); if (!g.k) points(10);
    fx.burst(X(), Y() + 10, ['#ffffff', TEINTES[g.k % 4].mur], 10, { sp: 150, r: 4 }); const w = g.w;
    if (g.k === 0) dire('Fais tourner la roue !', 25, 1.7); else if (w.oct) unefois('oct', () => dire('Octave tire la roue !', 25, 1.7)); else if (w.anneaux.some(A => A.sens < 0)) unefois('inv', () => dire('Lui tourne à l’envers !', 24, 1.8)); else if (g.k === 1) dire('Évite les épines !', 25, 1.4);
  }
  function franchit() {                                            // un anneau de passé
    const deja = g.i < g.max; g.i++; if (deja) return; g.max = g.i; g.suite = g.depuis < P.suite ? g.suite + 1 : 1; g.depuis = 0; g.meilleure = Math.max(g.meilleure, g.suite); const m = 1 + P.paliers.filter(q => g.suite >= q).length, n = 10 * m; points(n);
    snd.note(2 + g.suite, { v: 0.14 }); snd.pop(4 + g.suite * 2); vib(8); fx.ring(X(), Y(), '#ffffff', 10, 30 + m * 7, 0.35, 5); mot(clamp(X() + 46, 60, 345), Y() - 12, '+' + n, m > 1 ? '#ffe04d' : '#ffffff', 15 + m * 2);
    if (P.paliers.includes(g.suite)) { d.saut = 0.35; snd.good(); fx.shake(4); }
  }
  function sort() {
    const w = g.w, b = P.bonus[g.k] ?? 1, n = 50; points(n); g.reste = Math.min(g.reste + b, Math.max(g.reste, P.plafond - g.t)); env.side(Math.ceil(g.reste) + ' s', g.reste < 6);
    snd.good(); fx.shake(5); vib(18); fx.burst(X(), Y(), [TEINTES[g.k % 4].bord, '#ffe04d', '#ffffff'], 18, { sp: 240, r: 5, up: 80 }); mot(352, view.y0 + 106, `+${b} s`, '#b6ffd9', 23, 1.1); d.mots.at(-1).fixe = true;
    if (w.oct) w.oct.phase = 'boude'; if (g.k >= roues.length - 1) return finit(); d.x0 = g.x; d.y0 = g.y - P.D; g.k++; g.w = roues[g.k]; va('chute'); g.y = d.y0;
  }
  function pique(p) {                                              // l'épine casse : la même faute ne se paie qu'une fois
    va('pique'); p.casse = true; g.piques++; g.suite = 0; g.depuis = 9; d.x0 = g.x; d.y0 = g.y; fx.freeze(0.07); fx.shake(11); vib([25, 20, 45]); snd.bad(); snd.pop(22); snd.noise(0.15, { v: 0.14, f: 2600, to: 700 });
    fx.burst(X(), Y(), ['#ffffff', '#ff4d6d', '#cdf6ff'], 16, { sp: 240, r: 5 }); mot(clamp(X(), 80, 320), Y() - 34, 'Aïe !', '#ffffff', 22, 0.7);
  }
  function finit() {
    if (g.fini) return; g.fini = true; va('fin'); d.msg = null;
    g.verdict = g.k >= 11 ? 'Tourneboulé !' : g.piques > 3 ? 'Ralentis avant les épines.' : g.k < 3 ? 'Vise le trou le plus proche.' : g.meilleure < 4 ? 'Enchaîne sans t’arrêter.' : g.etoiles < 3 ? 'Prends les étoiles en route.' : 'Quelle dégringolade !';
    if (g.k >= 6) snd.win(); else snd.good(); fx.burst(X(), Y(), ['#ffffff', '#ffe04d', TEINTES[g.k % 4].mur], 22, { sp: 260, r: 5, up: 120 }); env.end(1.5);
  }

  /* ---------- Physique : une bille dans des anneaux qui tournent ---------- */
  function contact(nx, ny, pen, vx, vy) {                          // n : du mur vers Pépin, v : vitesse du mur à cet endroit
    g.x += nx * pen; g.y += ny * pen; const rx = g.vx - vx, ry = g.vy - vy, vn = rx * nx + ry * ny; if (vn >= 0) return;
    const e = vn < -90 ? 1 + P.rebond : 1; g.vx -= e * vn * nx; g.vy -= e * vn * ny; if (vn < -150) { d.ecrase = Math.min(0.3, -vn / 1600); d.choc = -vn; }
  }
  function murs(dt) {
    const w = g.w, om = w.om;
    for (const A of w.anneaux) {
      const rho = Math.hypot(g.x, g.y), m = P.b + P.e; if (Math.abs(rho - A.R) >= m) continue;
      const a = Math.atan2(g.y, g.x), o = om * A.sens, loc = a - w.th * A.sens, t = A.trous.find(t => Math.abs(tour(loc - t.a)) < t.h);
      if (t) { for (const s of [-1, 1]) { const q = t.a + s * t.h + w.th * A.sens, px = Math.cos(q) * A.R, py = Math.sin(q) * A.R, dx = g.x - px, dy = g.y - py, l = Math.hypot(dx, dy); if (l < m && l > 0) contact(dx / l, dy / l, m - l, -py * o, px * o); } continue; }
      const s = rho < A.R ? -1 : 1, nx = Math.cos(a) * s, ny = Math.sin(a) * s;
      const ep = s < 0 && A.piques.find(p => !p.casse && Math.abs(tour(loc - p.a)) < p.h * 0.9); if (ep) return pique(ep);
      contact(nx, ny, m - Math.abs(rho - A.R), -g.y * o, g.x * o);
      const f = 1 - Math.exp(-dt * P.roule), tx = -ny, ty = nx, vt = (-g.y * o - g.vx) * tx + (g.x * o - g.vy) * ty; g.vx += tx * vt * f; g.vy += ty * vt * f;   // la roue entraîne un peu Pépin
      const q = (g.vx * tx + g.vy * ty) * (1 - Math.exp(-dt * P.calme)); g.vx -= tx * q; g.vy -= ty * q;   // et le balancement se calme vite
    }
    for (const q of w.rayons) {
      const A = w.anneaux[q.i], B = w.anneaux[q.i + 1], a = q.a + w.th * A.sens, ux = Math.cos(a), uy = Math.sin(a), l = clamp(g.x * ux + g.y * uy, A.R, B.R), px = ux * l, py = uy * l, dx = g.x - px, dy = g.y - py, n = Math.hypot(dx, dy), m = P.b + P.e;
      if (n < m && n > 0) contact(dx / n, dy / n, m - n, -py * om * A.sens, px * om * A.sens);
    }
  }
  function tireOctave(w, dt) {
    const o = w.oct; o.t += dt; if (o.phase === 'boude' || o.phase === 'vole') { o.x += (o.vx || 0) * dt; o.y += (o.vy || 0) * dt; if (o.vy != null) { o.vy += 700 * dt; o.rot += 9 * dt; } return 0; }
    o.force = Math.abs(w.om) > P.vif ? o.force + Math.abs(w.om) * dt : Math.max(0, o.force - dt * 3);
    if (o.force > P.lache) { o.phase = 'vole'; o.vx = 260 * Math.sign(w.om); o.vy = -420; g.ejectes++; const n = 80; points(n); dire('Octave s’envole !', 27, 1.2); snd.win(); fx.shake(10); fx.freeze(0.06); vib([20, 20, 40]); mot(300, 250, '+' + n, '#ffe04d', 24, 1); fx.burst(318, 236, ['#ff5d73', '#ffffff'], 16, { sp: 240, r: 5 }); return 0; }
    if (o.phase === 'guette' && o.t > 0.95) { o.phase = 'effort'; o.t = 0; snd.tone(120, 0.35, { type: 'sawtooth', v: 0.05, to: 190 }); }
    else if (o.phase === 'effort' && o.t > 0.42) { o.phase = 'tire'; o.t = 0; g.tirs++; snd.noise(0.25, { v: 0.12, f: 500, to: 1400 }); fx.shake(4); }
    else if (o.phase === 'tire') { if (o.t > P.tire) { o.phase = 'guette'; o.t = 0; o.s = -o.s; return 0; } return o.s * P.elan * Math.sin(o.t / P.tire * Math.PI) * 1.57; }
    return 0;
  }
  function tourne(dt) {
    const w = g.w; const v = w.oct && g.phase !== 'chute' ? tireOctave(w, dt) : 0, av = w.th; w.but += v * dt; w.th += v * dt; w.th += clamp((w.but - w.th) * P.k, -P.vmax, P.vmax) * dt; w.but = clamp(w.but, w.th - 1.4, w.th + 1.4); w.om = (w.th - av) / dt;
    const c = Math.floor(w.th / (TAU / 20)); if (c !== d.cran) { d.cran = c; d.langue = Math.sign(w.om) * 0.6; snd.tone(900 + (c & 1) * 120, 0.025, { type: 'square', v: 0.03 }); }
  }
  function update(dt) {
    g.t += dt; g.tp += dt; anime(dt);
    if (g.phase === 'attente') { if (g.t > 2.5) lance(); return; }
    if (g.phase === 'fin') { g.w.th += g.w.om * dt; g.w.om *= Math.exp(-dt * 2); return; }
    tourne(dt);
    if (g.phase === 'chute') { const u = clamp(g.tp / 0.62, 0, 1); g.x = lerp(d.x0, 0, ease(u)); g.y = lerp(d.y0, 0, u ** 1.5); if (u >= 1) atterrit(); return; }
    g.reste -= dt; g.depuis += dt; const s = Math.ceil(g.reste); if (s !== d.bip) { d.bip = s; env.side(Math.max(0, s) + ' s', s < 6); if (s < 6 && s > 0) snd.tone(880, 0.07, { v: 0.09 }); } if (g.reste <= 0) return finit();
    if (g.phase === 'pique') { const u = clamp((g.tp - 0.35) / 0.4, 0, 1); g.x = lerp(d.x0, 0, ease(u)); g.y = lerp(d.y0, 0, ease(u)); if (u >= 1) { va('joue'); g.vx = g.vy = 0; g.i = 0; } return; }
    for (let q = 0; q < 2 && g.phase === 'joue'; q++) { const h = dt / 2; g.vy += P.g * h; g.x += g.vx * h; g.y += g.vy * h; murs(h); } if (g.phase !== 'joue') return;
    const w = g.w, rho = Math.hypot(g.x, g.y); if (g.i < w.n && rho > w.anneaux[g.i].R + 5) franchit(); else if (g.i && rho < w.anneaux[g.i - 1].R - 5) g.i--;
    for (const e of w.etoiles) if (!e.pris) { const A = w.anneaux[e.i], a = e.a + w.th * A.sens, q = A.R - P.e - P.b; if (Math.hypot(Math.cos(a) * q - g.x, Math.sin(a) * q - g.y) < P.b + 13) { e.pris = true; g.etoiles++; const n = 40; points(n); snd.good(); vib(12); fx.burst(X(), Y(), ['#ffe04d', '#ffffff'], 14, { sp: 200, r: 5 }); mot(clamp(X() - 46, 60, 340), Y() - 30, '+' + n, '#ffe04d', 21); } }
    if (rho > P.R + P.b + 8) sort();
  }
  function anime(dt) {
    const but = g.phase === 'attente' ? 0 : g.k * P.D; const av = d.cam; d.cam += (but - d.cam) * (1 - Math.exp(-dt * 6.5)); fx.shift(0, av - d.cam); for (const m of d.mots) if (!m.fixe) m.y += av - d.cam; if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null;
    for (const m of d.mots) m.t += dt; d.mots = d.mots.filter(m => m.t < m.l); d.langue *= Math.exp(-dt * 14); d.ecrase = Math.max(0, d.ecrase - dt); d.saut = Math.max(0, d.saut - dt); if (g.fini) d.fin += dt; if (d.choc) { snd.thud(Math.min(0.22, d.choc / 3000)); d.choc = 0; }
    if (g.phase === 'joue') { const v = [-1, 1].some(s => { const q = g.i < g.w.n && devant(g.w, g.i, g.w.th, s); return q && q.quoi === 'pique' && q.d < 0.55 && s * g.w.om > 0.6; }); d.peur = v ? 0.25 : Math.max(0, d.peur - dt); }
  }
  /* ---------- Le geste : on fait tourner la roue par où on la prend ---------- */
  let doigt = null;
  const down = (x, y) => { doigt = [x, y]; if (g.phase === 'attente') lance(); }, up = () => { doigt = null; };
  const move = (x, y) => { if (!doigt || g.fini) return; const px = (x + doigt[0]) / 2 - P.cx, py = (y + doigt[1]) / 2 - P.cy, l = Math.max(40, Math.hypot(px, py)); if (g.phase !== 'attente') g.w.but += ((x - doigt[0]) * -py + (y - doigt[1]) * px) / l / Math.min(l, P.prise); doigt = [x, y]; };
  /* ---------- Dessin ---------- */
  const arc = (c, R, a, b, w, col, dy = 0) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, dy, R, a, b); c.stroke(); };
  function etoile(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.5 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
  function texte(c, s, x, y, size, col = '#ffffff') { c.font = `700 ${size}px ${FONT}`; const l = c.measureText(s).width; label(c, s, x, y, l > 350 ? size * 350 / l : size, col); }
  // Deux plans de décor : des planètes lentes, et des engrenages plus proches qui tournent avec la roue.
  function decor(c, t) {
    const v = view, h = v.y1 - v.y0 + 160; c.fillStyle = pal.bg; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    for (let i = 0; i < 46; i++) { const x = v.x0 + ((i * 137.5) % (v.x1 - v.x0)), y = v.y0 + mod2(i * 83.7 - d.cam * 0.12, h) - 80; c.fillStyle = i % 3 ? light(pal.bg, 0.3) : pal.land; c.beginPath(); c.arc(x, y, 1.4 + i % 3 * 0.8 + (i % 5 ? 0 : Math.sin(t * 2 + i) * 0.7), 0, TAU); c.fill(); }
    for (let i = 0; i < 5; i++) { const x = [30, 372, 110, 318, 12][i], r = [46, 30, 20, 58, 26][i], y = v.y0 + mod2(i * 241 + 70 - d.cam * 0.3, h + 80) - 100; c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = dark(pal.bg, 0.2); c.fill(); c.clip(); c.beginPath(); c.arc(x - r * 0.2, y - r * 0.22, r, 0, TAU); c.fillStyle = light(pal.bg, 0.13); c.fill(); c.fillStyle = light(pal.bg, 0.22); for (const [u, w, q] of [[-0.4, -0.3, 0.2], [0.2, 0.1, 0.14], [-0.2, 0.4, 0.1]]) { c.beginPath(); c.arc(x + u * r, y + w * r, q * r, 0, TAU); c.fill(); } c.restore(); }
    for (const [x, y, r, s] of [[-6, 640, 74, -1], [404, 178, 60, -1], [398, 676, 50, 1]]) { const Y = v.y0 + mod2(y - v.y0 - d.cam * 0.6 + 100, h + 60) - 100; c.save(); c.translate(x, Y); c.rotate(g.w.th * 176 / r * s * 0.5 + r); c.fillStyle = dark(pal.bg, 0.3); c.beginPath(); for (let i = 0; i < 40; i++) { const q = i % 4 < 2 ? r : r * 0.84; c.lineTo(Math.cos(i * TAU / 40) * q, Math.sin(i * TAU / 40) * q); } c.closePath(); c.fill(); c.fillStyle = dark(pal.bg, 0.12); c.beginPath(); c.arc(0, 0, r * 0.62, 0, TAU); c.fill(); c.fillStyle = dark(pal.bg, 0.3); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(Math.cos(i * TAU / 5) * r * 0.36, Math.sin(i * TAU / 5) * r * 0.36, r * 0.12, 0, TAU); c.fill(); } c.restore(); }
  }
  const mod2 = (a, b) => ((a % b) + b) % b;
  function dessineRoue(c, w, t) {
    const T = TEINTES[w.k % 4], y = P.cy + w.k * P.D - d.cam; if (y > view.y1 + 230 || y < view.y0 - 230) return; const n = w.n, E = P.R + 13;
    c.save(); c.translate(P.cx, y);
    c.fillStyle = 'rgba(10,14,40,.28)'; c.beginPath(); c.arc(9, 15, E + 3, 0, TAU); c.fill();
    c.fillStyle = dark(T.bord, 0.4); c.beginPath(); c.arc(0, 7, E, 0, TAU); c.fill(); c.fillStyle = T.bord; c.beginPath(); c.arc(0, 0, E, 0, TAU); c.fill();
    c.fillStyle = T.sol; c.beginPath(); c.arc(0, 0, P.R, 0, TAU); c.fill();
    c.fillStyle = T.sol2; for (let i = 0; i < 6; i++) { const a = w.th + i * TAU / 6; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, P.R, a, a + TAU / 12); c.closePath(); c.fill(); }   // les parts disent dans quel sens ça tourne
    c.fillStyle = light(T.bord, 0.55); for (let i = 0; i < 20; i++) { const a = w.th + i * TAU / 20; c.beginPath(); c.arc(Math.cos(a) * (P.R + 7), Math.sin(a) * (P.R + 7), 3, 0, TAU); c.fill(); }
    // La sortie : une encoche claire et des flèches qui filent vers le dehors.
    const A = w.anneaux[n - 1], X0 = A.trous[0], a0 = X0.a + w.th * A.sens; c.save(); c.rotate(a0); c.fillStyle = pal.bg; c.beginPath(); c.arc(0, 0, E + 1, -X0.h, X0.h); c.arc(0, 0, P.R - 5, X0.h, -X0.h, true); c.closePath(); c.fill();
    c.lineCap = c.lineJoin = 'round'; for (let i = 0; i < 2; i++) { const u = (t * 1.3 + i * 0.5) % 1, x = P.R - 14 + u * 34; c.globalAlpha = Math.sin(u * Math.PI); c.strokeStyle = SORTIE; c.lineWidth = 6; c.beginPath(); c.moveTo(x - 6, -11); c.lineTo(x + 5, 0); c.lineTo(x - 6, 11); c.stroke(); } c.globalAlpha = 1; c.restore();
    // Murs : une tranche foncée décalée vers le bas, puis la face claire.
    const pan = (A, i, w2, col, dy) => { const th = w.th * A.sens, L = A.trous.slice().sort((p, q) => mod(p.a) - mod(q.a)); L.forEach((t0, j) => { const t1 = L[(j + 1) % L.length]; let a = t0.a + t0.h, b = t1.a - t1.h; b = a + mod(b - a); arc(c, A.R, a + th, b + th, w2, col, dy); }); };
    c.lineCap = 'round';
    const rayon = (m, dy, col, lw) => { const A = w.anneaux[m.i], B = w.anneaux[m.i + 1], a = m.a + w.th * A.sens; c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(Math.cos(a) * A.R, Math.sin(a) * A.R + dy); c.lineTo(Math.cos(a) * B.R, Math.sin(a) * B.R + dy); c.stroke(); };
    for (const m of w.rayons) rayon(m, 4, T.ombre, 10); w.anneaux.forEach((A, i) => pan(A, i, 11, A.sens < 0 ? '#8a4b00' : T.ombre, 4));
    for (const A of w.anneaux) for (const p of A.piques) { const N = 3, th = w.th * A.sens; for (let i = 0; i < N; i++) { const a = p.a + th + (i - 1) * p.h * 0.84, q = p.h * 0.42, r0 = A.R - 3, r1 = A.R - (p.casse ? 9 + i % 2 * 3 : 22); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(Math.cos(a - q) * r0, Math.sin(a - q) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); c.lineTo(Math.cos(a + q) * r0, Math.sin(a + q) * r0); c.closePath(); c.fill(); c.fillStyle = '#ff3b57'; c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); c.lineTo(Math.cos(a + q) * r0, Math.sin(a + q) * r0); c.closePath(); c.fill(); } }
    for (const m of w.rayons) rayon(m, 0, T.mur, 10); w.anneaux.forEach((A, i) => pan(A, i, 11, A.sens < 0 ? '#ffc23a' : T.mur, 0));
    for (const A of w.anneaux) if (A.sens < 0) { const nb = Math.round(A.R / 7); c.strokeStyle = '#5b2f00'; c.lineWidth = 2.6; for (let i = 0; i < nb; i++) { const a = i * TAU / nb + w.th * A.sens; if (A.trous.some(t => Math.abs(tour(i * TAU / nb - t.a)) < t.h + 0.06)) continue; c.save(); c.rotate(a); c.translate(A.R, 0); c.beginPath(); c.moveTo(-3.4, 2.4); c.lineTo(0, -2.4); c.lineTo(3.4, 2.4); c.stroke(); c.restore(); } }
    for (const e of w.etoiles) if (!e.pris) { const A = w.anneaux[e.i], a = e.a + w.th * A.sens, q = A.R - P.e - P.b, x = Math.cos(a) * q, y = Math.sin(a) * q, r = 11.5 + Math.sin(t * 5 + e.a) * 1.2; etoile(c, x, y + 2.5, r, '#7a4a00'); etoile(c, x, y, r, '#ffe04d'); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - 2.5, y - 3, 2.2, 0, TAU); c.fill(); }
    c.fillStyle = T.ombre; c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fill();
    c.restore();
    // Le cliquet, comme sur une roue de foire.
    c.save(); c.translate(P.cx, y - E - 9); c.fillStyle = dark(T.bord, 0.45); c.beginPath(); c.roundRect(-13, -13, 26, 14, 6); c.fill(); if (w === g.w) c.rotate(clamp(d.langue, -0.7, 0.7)); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-7, -7); c.lineTo(7, -7); c.lineTo(0, 15); c.closePath(); c.fill(); c.fillStyle = dark(T.bord, 0.1); c.beginPath(); c.arc(0, -7, 4, 0, TAU); c.fill(); c.restore();
  }
  function dessineOctave(c, w, t) {
    const o = w.oct; if (!o) return; const y0 = P.cy + w.k * P.D - d.cam; if (y0 > view.y1 + 260 || y0 < view.y0 - 260) return; const tire = o.phase === 'tire' ? o.s * Math.sin(o.t / P.tire * Math.PI) * 24 : o.phase === 'effort' ? -o.s * o.t * 26 : 0, dur = o.phase === 'guette' || o.phase === 'boude' ? 0 : 1;
    c.save(); c.translate(326 + o.x + tire * 0.7, y0 - 158 + o.y + tire * 0.7); c.rotate(o.rot + 0.5 + tire * 0.012); c.scale(0.62, 0.62); octave(c, { t, mood: o.phase === 'vole' ? 'effort' : dur ? 'effort' : 'grogne', arms: o.phase === 'vole' ? i => [(i < 3 ? -1 : 1) * (34 + i % 3 * 20), 30 - i * 8 + Math.sin(t * 20 + i) * 12] : null }); c.restore();
    if (o.phase === 'guette' || o.phase === 'effort' || o.phase === 'tire') { const f = clamp(o.force / P.lache, 0, 1); if (f > 0.02) { c.strokeStyle = 'rgba(20,10,46,.4)'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(326, y0 - 164, 44, -2.4, -0.7); c.stroke(); c.strokeStyle = '#ffe04d'; c.lineWidth = 5; c.beginPath(); c.arc(326, y0 - 164, 44, -2.4, -2.4 + 1.7 * f); c.stroke(); } }
  }
  function draw(c, t) {
    decor(c, t); for (const k of [g.k - 1, g.k, g.k + 1]) if (g.roues[k]) { dessineRoue(c, g.roues[k], t); dessineOctave(c, g.roues[k], t); }
    const x = X(), y = Y(), chute = g.phase === 'chute', joie = g.phase === 'fin' && g.k > 4, v = clamp(g.vx / 420, -0.7, 0.7), e = d.ecrase * 1.1;
    if (chute && g.tp > 0.05) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.lineCap = 'round'; for (const q of [-11, 0, 11]) { c.beginPath(); c.moveTo(x + q, y - 26 - Math.abs(q)); c.lineTo(x + q, y - 52 - Math.abs(q)); c.stroke(); } }
    const Y0 = g.phase === 'attente' ? 168 + Math.sin(t * 3) * 5 : y;
    c.save(); c.translate(x, Y0); c.rotate(chute ? Math.sin(g.tp * 14) * 0.35 : g.phase === 'pique' ? g.tp * 9 : v * 0.8); c.scale(0.72 * (1 + e), 0.72 * (1 - e)); pepin(c, { t, mood: g.phase === 'pique' ? 'ko' : joie || chute ? 'joie' : d.peur > 0 ? 'peur' : 'ok', flap: chute ? 1 : clamp(Math.abs(g.vx) / 300 + Math.abs(g.vy) / 500, 0, 1) }); c.restore();
    for (const m of d.mots) { const u = m.t / m.l; c.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1; label(c, m.s, m.x, m.y - 26 * ease(u), m.size * (u < 0.2 ? back(u / 0.2) : 1), m.col); c.globalAlpha = 1; }
    // La série : son multiplicateur, et le temps qu'il reste pour la garder.
    const m = 1 + P.paliers.filter(q => g.suite >= q).length; if (m > 1 && !g.fini) { label(c, '× ' + m, 50, 194, 28 * (1 + d.saut * 1.6), '#ffe04d'); c.lineCap = 'round'; c.strokeStyle = 'rgba(10,14,40,.45)'; c.lineWidth = 9; c.beginPath(); c.moveTo(24, 221); c.lineTo(72, 221); c.stroke(); const f = clamp(1 - g.depuis / P.suite, 0, 1); if (f > 0) { c.strokeStyle = '#ffe04d'; c.lineWidth = 5; c.beginPath(); c.moveTo(24, 221); c.lineTo(24 + 48 * f, 221); c.stroke(); } }
    if (d.msg && !g.fini) { const u = d.msg.t / d.msg.d; c.globalAlpha = u > 0.8 ? (1 - u) / 0.2 : 1; texte(c, d.msg.s, 200, 128, d.msg.size * (d.msg.t < 0.15 ? back(d.msg.t / 0.15) : 1)); c.globalAlpha = 1; }
    if (g.fini) { const u = back(clamp(d.fin / 0.3, 0, 1)); if (u > 0.05) { texte(c, 'Roue ' + (g.k + 1), 200, 118, 30 * u, '#ffe04d'); texte(c, g.verdict, 200, 158, 21 * u); } }
  }
  return { update, draw, down, move, up, hint: [200, 566], g };
}
