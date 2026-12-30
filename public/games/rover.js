// Rover fou : on maintient pour accélérer, on lâche pour freiner. En l'air, les gaz lèvent le nez et le frein le baisse.
// Monde : x vers la droite, y vers le bas, 30 px = 1 m. Le relief est une hauteur tous les DX px, tirée dans `create`.
import { W, TAU, clamp, lerp, ease, back, nf, light, dark, mix, Fx, label } from '../core.js';
import { pepin, octave } from '../perso.js';

const M = 30, DX = 6, B = 900, INK = '#1b1035';
// Réglages mesurés au robot : débutant 450 m en 25 s, moyen 2 000, bon 2 300 en 58 s, as 2 600, jamais plus de 70 s. Tout bouge ensemble : remesurer avant de toucher.
export const P = {
  g: 760, r: 23, base: 37, rest: 29, k: 62, k2: 1.6, c: 5.2, inert: 1500,          // roues et suspension
  gaz: 640, vmax: 640, frein: 170, air: 0.05, lev: 3.2, aide: 40,                              // moteur
  omG: -8.2, omL: 7.4, kG: 7, kL: 12, red: 12, mou: 0.45,                                                // rotation en l'air
  bat: 5, tau: 30, pile: 20, eclair: 2.2, cap: 1000, serie: 40, dyn: 5, libre: 0.4,        // batterie, turbo, roue libre
  lecon: 5, react: 0.5, plat: 0.2, parf: 2,                                                   // entraîneur (saltos à réussir, temps de réaction), pose parfaite (écart, bonus)
};
const LR = 128, RH = 47;                               // looping : rayon du rail, hauteur du rover au-dessus

const ZONES = [
  { m: 0, sky: '#ff8f3f', far: '#ffa75f', mid: '#e8712c', top: '#ffe2ae', front: '#d0642a' },
  { m: 150, sky: '#ff7394', far: '#ff8faa', mid: '#d44a7a', top: '#ffd9c9', front: '#b03c6a' },
  { m: 340, sky: '#6f50e6', far: '#8468f2', mid: '#5236bb', top: '#ecd8ff', front: '#6a3fb0' },
  { m: 560, sky: '#241f60', far: '#38318a', mid: '#463ba6', top: '#a8ecff', front: '#3a62ac' },
  { m: 800, sky: '#14998f', far: '#30b0a2', mid: '#0c7a78', top: '#e2f7b0', front: '#1f7a68' },
  { m: 1080, sky: '#79b83a', far: '#93cc58', mid: '#55962c', top: '#fff3b0', front: '#4a7f2e' },
];
const TOUR = 1350, mod = (a, b) => (a % b + b) % b;
const zoneA = m => { m = mod(Math.max(0, m), TOUR); let i = ZONES.length - 1; while (m < ZONES[i].m) i--; return i; };
const hash = n => { n = Math.imul(n ^ n >>> 15, 2246822519) ^ n * 374761393; n = Math.imul(n ^ n >>> 13, 3266489917); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const ov = (c, x, y, rx, ry, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), r, 0, TAU); c.fill(); };
const poly = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const ECLAIR = [4, -15, -9, 3, -2, 3, -5, 15, 9, -4, 2, -4];

/* ---------- Relief ---------- */
function terrain(r) {
  const h = [], objs = [], trous = [], ponts = [], loops = []; let y = 0;
  const X = () => h.length * DX - B;
  const put = (len, f) => { const n = Math.max(1, Math.round(len / DX)), y0 = y; for (let i = 1; i <= n; i++) h.push(y0 + f(i / n)); y = h.at(-1); };
  const flat = len => put(len, () => 0), pente = (len, d) => put(len, u => d * (1 - Math.cos(Math.PI * u)) / 2), bosse = (len, d) => put(len, u => -d * (1 - Math.cos(TAU * u)) / 2);
  const pose = (k, x, y, o = {}) => objs.push({ k, x, y, ph: r() * 6, hit: 0, ...o });
  // Arc d'éclairs le long du vol attendu à la vitesse v, puis une pile vers la fin d'un saut un peu plus rapide. Vitesses relevées au bord avec les robots.
  const arc = (x, y, s, v, n, pile) => {
    const c = 1 / Math.hypot(1, s), at = (v, t) => [x + v * c * t, y - 44 - v * s * c * t + P.g * t * t / 2], T = v * s * c / P.g;
    for (let i = 0; i < n - !!pile; i++) pose('eclair', ...at(v, T * (0.25 + i * 1.7 / n)));
    if (pile) pose('pile', ...at(pile, pile * s * c / P.g * 1.7));
  };
  const kick = (len, d, n = 1) => { if (n) pose('signe', X() - 20, y, { n }); put(len, u => -d * u * u); return 2 * d / len; };  // tremplin annoncé par un panneau (n tours possibles) ; rend la pente au bord
  const lip = d => { h.push(y + d * 0.55, y + d); y += d; };
  const J = (a, b) => r.range(a, b);
  const F = {
    bosses(k) { const n = 2; for (let i = 0; i < n; i++) bosse(J(330, 380), J(23, 27) + k * 42); pose('pile', X() - 180, y - 60 - k * 130); },
    tremplin(k, d = J(92, 98) + k * 26, bas = 50, v = 535) {
      pente(240, 60); const s = kick(270, d), x = X(), y0 = y; lip(d + bas); arc(x, y0, s, v, 5, v + 25);
      flat(300 - k * 160); pente(660, 130 + k * 110); flat(120);
    },
    cuvette(k) { pente(300, 135 + k * 20); flat(60); const s = kick(280, 104 + k * 12), x = X(), y0 = y; lip(70); arc(x, y0, s, 520, 5, 500); flat(180); pente(460, 80); flat(120); },
    tole(k) { for (let i = 0; i < 5; i++) bosse(132, 17 + k * 4); pose('pile', X() + 60, y - 48); flat(150); },
    gouffre(k) {
      pente(260, 70); const s = kick(230, 58, 0), x = X(), y0 = y, w = J(230, 260) + k * 110; trou(w, 12); arc(x, y0, s, 600, 4, 0); pose('pile', x + w + 120, y0 - 128 - k * 20);
      flat(180); pente(420, 90); flat(100);
    },
    pont(k) { pente(260, 80); flat(90); const w = J(440, 480) + k * 160, x0 = X(); trou(w, 0); ponts.push({ x0, x1: X(), y: y, go: 0, front: x0 - 60 }); pose('pile', x0 + w * 0.72, y - 48); flat(160); pente(300, 50); },
    troupeau(k) {
      pente(220, 50); const s = kick(260, 88 + k * 10), x = X(), y0 = y; lip(88 + k * 10); arc(x, y0, s, 580, 4, 0); const n = k > 0.7 ? 4 : 3; for (let i = 0; i < n; i++) pose('vache', x + 185 + i * 58 + J(-6, 6), y, { id: i, n });
      flat(185 + n * 58 + 60); pente(380, 80); flat(90);
    },
    looping() { pente(300, 100); flat(260); pose('turbo', X() - 170, y); flat(60); loops.push({ x: X(), y, id: loops.length }); pose('pile', X(), y - 2 * LR + 46); flat(330); pente(260, 40); },
    grand(k) {                                                                          // la grande descente et son envol : deux ou trois tours possibles
      pente(560, 250); flat(40); const d = 150 + k * 10, s = kick(350, d, 2), x = X(), y0 = y; lip(d + 90); arc(x, y0, s, 630, 6, 650); flat(90); pente(820, 380); flat(260);
    },
  };
  const motifs = [], motif = (f, k, ...a) => { motifs.push({ f, x: X() }); F[f](k, ...a); };
  function trou(w, d) { const x0 = X(), y0 = y; y += 900; h.push(y); put(w - 2 * DX, () => 0); y = y0 + d; h.push(y); trous.push({ x0, x1: X(), y: y0, y1: y, t: 0 }); }
  // Chaque chapitre contient les mêmes motifs tous les jours : seuls l'ordre et de petits écarts changent.
  flat(B + 260); bosse(330, 34); motif('tremplin', 0, 120, 190, 455); motif('troupeau', 0); motif('bosses', 0);
  // Un motif à salto, puis un motif d'adresse, toujours en alternance. Deux ordres sont figés : mesurés au robot, les autres rendaient certains jours bien moins généreux.
  const bags = [[['tremplin'], ['gouffre', 'tole']], [['cuvette', 'troupeau'], ['looping']], [['grand'], ['pont', 'tole']], [['tremplin', 'troupeau'], ['gouffre', 'bosses']], [['grand', 'tremplin'], ['looping', 'tole']], [['cuvette', 'troupeau'], ['gouffre', 'pont']]]; let k = 0.2;
  for (let i = 0; X() < 78000; i++) {
    const [a, b] = bags[i < 6 ? i : 4 + i % 2].map((l, j) => j && i > 1 && i < 4 ? l : r.shuffle(l)), [u, v] = a.length < b.length ? [b, a] : [a, b];
    for (let j = 0; j < u.length; j++) { motif(u[j], k); if (v[j]) motif(v[j], k); } k = Math.min(1, k + 0.2);
  }
  // Courbe du centre d'une roue posée sur le relief : la roue devient un simple point.
  const n = h.length, c = new Float32Array(n), q = Math.floor(P.r / DX); let best;
  for (let i = 0; i < n; i++) { best = 1e9; for (let j = -q; j <= q; j++) { const v = h[clamp(i + j, 0, n - 1)] - Math.sqrt(P.r * P.r - j * j * DX * DX); if (v < best) best = v; } c[i] = best; }
  return { h: Float32Array.from(h), c, objs: objs.sort((a, b) => a.x - b.x), trous, ponts, loops, motifs };
}

export function create(env) {
  const { fx, snd, view } = env, T = terrain(env.rng), w = new Fx();              // w : effets accrochés au monde
  const g = { x: 0, y: -52, vx: 0, vy: 0, a: 0, om: 0, gas: false, bat: 100, t: 0, dist: 0, bonus: 0, total: 0, chain: 0, tours: 0, sol: 0, vol: 0, spun: 0, turbo: 0, mode: 'route', cause: '', T, P, hy, slope };
  const roues = [{ s: -1, pen: 6, p: 6, rot: 0, on: 1 }, { s: 1, pen: 6, p: 6, rot: 0, on: 1 }];
  const ev = [];                                     // journal pour les robots de mesure
  let bien = 0, tic = 0, lent = 0, nl = 0, choc0 = -9, meuh = -9, nv = 0, gazT = 9, tour = 0, moteur = 0, bip = 0, nf2 = 0;
  let ant = 0, antV = 0, tete = 0, teteV = 0, choc = 0, leve = 0, gain = 0, px = 0, py = 0;
  let vide = 0, libre = 0, bloque = 0, boucle = null, fosse = null, oi = 0, dit = 0, serie = 0, msg = null, chute = null, survole = 0, finT = 0;
  const say = (s, col = '#ffffff', size = 28) => { msg = { s, col, size, t: 0 }; };
  function look(arr, x) { const u = (x + B) / DX - 1, i = clamp(Math.floor(u), 0, arr.length - 2); return lerp(arr[i], arr[i + 1], clamp(u - i, 0, 1)); }
  const pontA = x => { for (const p of T.ponts) if (x > p.x0 && x < p.x1) return p; return null; };
  function sur(arr, x, off) { const p = pontA(x); return p && x > p.front ? Math.min(p.y - off, look(arr, x)) : look(arr, x); }
  function hy(x) { return sur(T.h, x, 0); }
  const cy = x => sur(T.c, x, P.r);
  function slope(x) { return (cy(x + 7) - cy(x - 7)) / 14; }
  const metres = () => Math.max(0, Math.floor(g.dist / M)) + g.bonus;

  const roche = () => ZONES[zoneA(g.x / M)].top;
  function gagne(n, s, col, size = 30) { if (g.mode !== 'route') return; g.bonus += n; if (s) say(s, col, size); fx.text(W * cam.ax + 46, AY() + (g.y - 112 - cam.y) * cam.z, '+' + n + ' m', '#ffe14d', 27, 1.1); }
  function casse() { g.chain = Math.max(0, g.chain - 2); env.side(g.chain > 1 ? '×' + g.chain : ''); }

  function prend(o) {
    o.hit = g.t || 1e-3;
    if (o.k === 'eclair') { g.bat = Math.min(100, g.bat + P.eclair); serie = g.t - dit < 0.8 ? serie + 1 : 0; dit = g.t; gain = Math.max(gain, 0.3); snd.note(5 + serie, { d: 0.14, v: 0.1 }); w.burst(o.x, o.y, ['#ffe14d', '#ffffff'], 6, { sp: 150, r: 4 }); }
    else if (o.k === 'pile') {
      if (g.bat <= 0) say('Sauvé !', '#ffe14d', 34); g.bat = Math.min(100, g.bat + P.pile); vide = 0; gain = 1; ev.push(['pile', g.t]); snd.pop(12); snd.note(7, { at: 0.05 }); snd.note(9, { at: 0.11 }); snd.note(12, { at: 0.17 }); env.vib(15);
      w.ring(o.x, o.y, '#ffffff', 20, 86, 0.4, 12); w.burst(o.x, o.y, ['#35d07f', '#ffffff', '#ffe14d'], 18, { sp: 280 });
    } else { boost(190, 0.9); snd.tone(200, 0.5, { type: 'sawtooth', v: 0.06, to: 900 }); snd.noise(0.5, { v: 0.12, f: 500, to: 2600 }); fx.shake(4); }
  }
  function boost(v, d) { const s = Math.hypot(g.vx, g.vy) || 1, n = Math.min(P.cap, s + v); if (g.vx > 0) { g.vx *= n / s; g.vy *= n / s; } else g.vx += v; g.turbo = Math.max(g.turbo, d); }
  function vache(o) {
    o.hit = g.t; o.vx = g.vx * (0.7 + hash(o.x | 0) * 0.5) + 60; const suite = g.t - choc0 < 0.4; choc0 = g.t; g.vx *= suite ? 0.9 : 0.72; if (suite) return; g.vy -= 60; g.om -= 0.6; g.bat = Math.max(0, g.bat - 3); casse(); choc = 0.6; ev.push(['vache', g.t]);
    if (g.t - meuh > 0.25) { meuh = g.t; const f = 150 + hash(o.x | 0) * 70; snd.tone(f, 0.28, { type: 'sawtooth', v: 0.09, to: f * 1.5 }); snd.tone(f * 1.5, 0.6, { type: 'sawtooth', v: 0.08, to: f * 0.8, at: 0.26 }); }
    snd.thud(0.3); fx.shake(9); fx.freeze(0.05); env.vib(30); w.burst(o.x, o.y - 30, ['#ffffff', INK, '#ff9ec4'], 14, { sp: 260 }); say(['Oh la vache !', 'Pardon !', 'Meuh !'][nv++ % 3], '#ffffff', 28);
  }
  function pose(err) { ev.push(['vol', g.t, g.vol, Math.abs(g.spun) / TAU]);                                // les roues retouchent le sol
    const n = Math.floor((Math.abs(g.spun) + 2.26) / TAU), plat = err < P.plat;
    if (n && err < 1.3 && g.mode === 'route') {
      g.chain = Math.min(8, g.chain + 1); g.tours += n; env.feat?.(); if (gazT > 0.15) bien++; g.bat = Math.min(100, g.bat + P.dyn * n); gain = 1; const m = Math.round(4 * n * (n + 1) * (plat ? P.parf : 1) * g.chain); ev.push(['salto', g.t, n, g.chain, plat]);
      gagne(m, (n > 2 ? 'Triple salto' : n > 1 ? 'Double salto' : plat ? 'Parfait' : 'Bien posé') + (g.chain > 1 ? ' ×' + g.chain : ' !'), plat ? '#ffe14d' : '#ffffff', plat ? 30 : 25); env.side(g.chain > 1 ? '×' + g.chain : ''); boost(70 + 60 * n, 0.6 + 0.3 * n);
      for (let i = 0; i < 2 + n; i++) snd.note(3 + g.chain * 2 + i * 2, { at: i * 0.05 }); snd.noise(0.45, { v: 0.12, f: 600, to: 2600 }); fx.shake(4 + n * 2); fx.freeze(plat ? 0.06 : 0.03); env.vib(30);
      w.ring(g.x, g.y + 40, '#ffe14d', 24, 130, 0.5, 14); w.burst(g.x, g.y + 40, ['#ffe14d', '#ffffff'], 18, { sp: 320, up: 80 });
    } else if (plat && g.vol > 0.55) { boost(40, 0.3); snd.note(4); }
    if (err > 0.6) g.vx *= 1 - clamp((err - 0.6) * 0.55, 0, 0.42);
    if (err > 0.9) { casse(); choc = 0.5; snd.tone(500, 0.18, { type: 'square', v: 0.04, to: 160 }); }
    snd.thud(clamp(g.vol * 0.24, 0.08, 0.32)); snd.tone(210, 0.16, { v: 0.08, to: 330, at: 0.05 }); fx.shake(clamp(g.vol * 5, 0, 7)); w.burst(g.x, g.y + 46, roche(), clamp(g.vol * 14, 4, 18) | 0, { sp: 190, r: 7, up: 60 });
  }
  function crash() {
    if (g.mode === 'crash') return; g.lache = 0;
    if (!g.fele) {                                    // le casque encaisse le premier coup, une seule fois par partie ; avant le premier salto réussi, un choc de plus est offert
      const doux = !bien && !g.doux; if (doux) g.doux = 1; else { g.fele = 1; bien = 0; } g.chain = 0; casse(); choc = 1.2; g.a = norm(g.a); g.vy = -430; g.vx = Math.max(240, g.vx * 0.75); g.om = 0; g.jete = 1; g.vol = 0.01; g.spun = 0; ev.push([doux ? 'doux' : 'fêlé', g.t]); say(doux ? 'Lâche plus tôt !' : 'Casque fêlé !', '#ffffff', doux ? 28 : 34);
      snd.thud(0.4); snd.tone(1400, 0.16, { type: 'square', v: 0.07, to: 500 }); snd.noise(0.18, { v: 0.12, f: 3200 }); fx.shake(12); fx.freeze(0.08); env.vib([40, 30, 40]); if (doux) return; w.burst(g.x + 48 * Math.sin(g.a), g.y - 48 * Math.cos(g.a), ['#ffffff', '#bfeaff'], 18, { sp: 300, r: 4 }); return;
    }
    g.mode = 'crash'; const n = Math.abs(g.spun) > 4; g.cause = gazT < 0.16 ? 'Lâche avant de te poser.' : n ? 'Un tour de trop.' : 'Garde les roues en bas.'; finT = 0; ev.push(['crash', g.t, g.x / M, norm(g.a - Math.atan(slope(g.x))), g.vol, g.spun / TAU, gazT, g.om]); env.end(1.6);
    chute = { x: g.x, y: g.y - 20, vx: clamp(g.vx * 0.7 + 90, 160, 460), vy: -380, r: g.a, om: 9, n: 0 }; g.vx *= 0.55; g.gas = false; casse(); say('Bonk.', '#ffffff', 44);
    snd.thud(0.4); snd.tone(620, 0.3, { v: 0.14, to: 180 }); snd.noise(0.3, { v: 0.14, f: 900 }); snd.bad(); fx.shake(16); fx.freeze(0.09); env.vib([40, 40, 40]); w.burst(g.x, g.y, ['#ffffff', '#2f6bff', '#ffd23f', INK], 26, { sp: 360, r: 5 });
  }
  function fini() { g.mode = 'fini'; finT = 0; g.cause = metres() > 1200 ? 'Quelle virée !' : 'Vise les piles.'; ev.push(['batterie', g.t]); env.end(1.6); say('Batterie à plat', '#ffffff', 28); if (metres() > 700) snd.good(); else snd.tone(330, 0.7, { type: 'triangle', v: 0.12, to: 110 }); }
  function vole(dt) {                                 // Pépin continue sans le rover : son casque rebondit très bien
    const p = chute; p.vy += P.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.om * dt; const s = hy(p.x) - 22;
    if (p.y > s && s - p.y > -120) { p.y = s; const v = p.vy; if (v > 60) { snd.tone(300 + p.n * 90, 0.12, { v: 0.12, to: 520 + p.n * 90 }); w.burst(p.x, s + 20, roche(), 6, { sp: 120, r: 6 }); p.n++; } p.vy = v > 60 ? -v * 0.62 : 0; p.vx *= v > 60 ? 0.8 : 1 - 2 * dt; p.om = p.vx / 22; }
  }

  // Contact d'un point rigide du châssis : ressort raide et frottement.
  function frotte(px, py, k) {
    const wx = g.x + px * Math.cos(g.a) - py * Math.sin(g.a), wy = g.y + px * Math.sin(g.a) + py * Math.cos(g.a), s = (hy(wx + 5) - hy(wx - 5)) / 10, q = 1 / Math.hypot(1, s), pen = Math.min(26, (wy - hy(wx)) * q);
    if (pen <= 0 || Math.abs(s) > 8) return 0;
    const nx = s * q, ny = -q, rx = wx - g.x, ry = wy - g.y, ux = g.vx - g.om * ry, uy = g.vy + g.om * rx, vn = ux * nx + uy * ny, vt = ux * -ny + uy * nx, F = Math.max(0, k * pen - 9 * vn), R = -clamp(vt * 3, -F * 0.4, F * 0.4);
    const fxx = F * nx - R * ny, fyy = F * ny + R * nx; g.vx += fxx * DT; g.vy += fyy * DT; g.om += (rx * fyy - ry * fxx) / P.inert * DT; return pen;
  }
  let DT = 1 / 120;

  function air(o, gaz, dt) {
    let e = norm(Math.atan2(o.vy, Math.max(150, o.vx)) * 0.8 - o.a); if (e < -2.2 && o.om > -1) e += TAU; else if (e > 2.2 && o.om < -1) e -= TAU;
    const k = gaz ? P.kG * clamp(o.vol / P.mou, 0.12, 1) : P.kL; o.om += ((gaz ? P.omG : clamp(e * P.red, -P.omL, P.omL)) - o.om) * (1 - Math.exp(-k * dt));
  }
  // L'entraîneur : tant que quelques saltos n'ont pas été posés en lâchant, il imagine la suite et crie « Lâche ! » à la dernière chance. Les trois premières fois, au ralenti.
  function prevu(d) { const o = { x: g.x, y: g.y, vx: g.vx, vy: g.vy, a: g.a, om: g.om, vol: g.vol }, h = 1 / 60; let t = 0; for (; t < 3 && o.y + 48 < hy(o.x); t += h) { air(o, t < d, h); o.vy += P.g * h; o.x += o.vx * h; o.y += o.vy * h; o.a += o.om * h; o.vol += h; } return [t, Math.abs(norm(o.a - Math.atan(slope(o.x))))]; }
  function coach(gaz) {
    if (bien >= P.lecon || !gaz || g.lache || g.jete) return; const [T, err] = prevu(9); if (err < 1) return; for (let d = P.react; d < T + 0.12; d += 0.12) if (prevu(d)[1] < 1) return;
    g.lache = 1; if (bien < 2 && nl++ < 3) { lent = 0.7; snd.tone(300, 0.4, { v: 0.1, to: 120 }); } snd.note(9);
  }

  function roule(dt) {
    DT = dt; const mort = g.mode !== 'route' || g.bat <= 0, gaz = g.gas && !mort, ca = Math.cos(g.a), sa = Math.sin(g.a); let sol = 0, sl = 0;
    g.vy += P.g * dt;
    for (const u of roues) {
      const wx = g.x + u.s * P.base * ca - P.rest * sa, wy = g.y + u.s * P.base * sa + P.rest * ca, s = slope(wx), q = 1 / Math.hypot(1, s); let pen = (wy - cy(wx)) * q; u.on = 0;
      if (pen > 0 && g.mode !== 'fosse' && pen < 160 && ca > -0.25) {
        const nx = s * q, ny = -q, rx = wx - g.x, ry = wy - g.y, vn = (g.vx - g.om * ry) * nx + (g.vy + g.om * rx) * ny; let F = Math.max(0, P.k * pen + P.k2 * pen * pen - P.c * vn);
        if (pen > 26) { const z = (pen - 26) * 0.35; g.x += nx * z; g.y += ny * z; if (vn < 0) F += -vn * 34; }                      // talonnage
        const ax = F * nx, ay = F * ny; g.vx += ax * dt; g.vy += ay * dt; g.om += (rx * ay - ry * ax) / P.inert * dt; u.on = 1; sol++; sl += s;
        const vt = (g.vx * -ny + g.vy * nx); u.rot += vt / P.r * dt;
      } else { pen = 0; u.rot += (gaz ? 26 : 5) * dt; }
      u.pen += (pen - u.pen) * (1 - Math.exp(-dt * 40));
    }
    const corps = frotte(-46, 4, 90) + frotte(48, 2, 90) + (ca < 0.3 ? frotte(-34, -24, 90) + frotte(36, -20, 90) : 0);
    if (sol) {
      const s = sl / sol, q = 1 / Math.hypot(1, s), tx = q, ty = s * q, v = g.vx * tx + g.vy * ty; let acc = 0;
      if (gaz) acc = P.gaz * clamp(1.15 - v / (P.vmax + P.serie * Math.min(5, g.chain)), 0, 1) * (v < 120 ? 1.35 : 1) * (g.turbo > 0 ? 1.4 : 1);
      else if (!mort) acc = -Math.sign(v) * Math.min(Math.abs(v) / dt, P.frein); else acc = -v * P.libre;
      g.vx += tx * acc * dt; g.vy += ty * acc * dt; if (gaz) g.om -= P.lev * dt * (sol === 2 ? 1 : 0.9);
      if (g.vol > 0.22) { const d = norm(Math.atan(s) - g.a); pose(Math.max(0, Math.abs(d) - (d * g.om > 0 ? 0.3 : 0))); }                  // le nez revient déjà vers la pente : 80 ms de retard pardonnées
      if (g.vol) { g.vol = 0; g.spun = 0; } g.sol += dt; g.om *= 1 - 1.2 * dt;
      const e = norm(Math.atan(s) - g.a); if (Math.abs(e) < 2 && Math.abs(e) > 0.5) g.om += e * P.aide * dt;                          // une roue au sol aide à se redresser
    } else {
      g.sol = 0; g.vol += dt; g.spun += g.om * dt;
      if (g.mode === 'route' && !corps) {             // gaz : salto arrière. Lâcher : le rover se remet dans le sens de sa course, ou finit son tour s'il a passé la moitié
        air(g, gaz, dt); if (!(++tic % 6)) coach(gaz);
      }
    }
    const n = Math.floor((Math.abs(g.spun) + 0.5) / TAU); if (g.vol && n > tour && g.mode === 'route') { say(['', 'Salto !', 'Double !', 'Triple !', 'Quadruple !'][Math.min(4, n)], '#ffffff', 26 + n * 4); snd.note(5 + n * 3); snd.note(7 + n * 3, { at: 0.06 }); } tour = g.vol ? n : 0;
    if (!gaz || !g.vol) g.lache = 0;
    g.turbo = Math.max(0, g.turbo - dt); g.vx *= 1 - P.air * dt; g.om = clamp(g.om, -9, 9);
    const sp = Math.hypot(g.vx, g.vy); if (sp > P.cap) { g.vx *= P.cap / sp; }
    g.x += g.vx * dt; g.y += g.vy * dt; g.a += g.om * dt;
    if (g.x < -150) { g.x = -150; g.vx = Math.abs(g.vx) * 0.4; }
    if (g.mode !== 'route') return;
    const tx = g.x + 48 * sa * 0.98, ty = g.y - 48 * ca; if (ty + 13 > hy(tx) && ca < 0.45 && !g.jete) return crash();                             // casque au sol
    if (gaz && Math.abs(g.vx) < 22 && (sol || corps)) { if ((bloque += dt) > 0.9) { bloque = 0; g.vy = -260; g.vx += 60; g.om = -norm(g.a) * 2.2; } } else bloque = 0;   // jamais coincé
  }
  const norm = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

  function tourne(dt) {                               // dans le looping, le rover suit le rail : v perd en montant, gagne en descendant
    const l = boucle, R = LR - RH; l.v += ((g.gas && g.bat > 0 ? 330 : -90) - P.g * 0.86 * Math.sin(l.f)) * dt; l.f += l.v / R * dt;
    if (l.f >= TAU || l.f <= 0) {
      const ok = l.f > 0; g.x = l.x + (ok ? 46 : -4); g.y = l.y - RH; g.a = g.om = 0; g.vx = ok ? Math.max(380, l.v * 1.25) : -Math.min(260, Math.abs(l.v)); g.vy = 0; boucle = null; g.spun = 0; g.vol = 0;
      if (ok) { gagne(15, 'Looping !', '#ffe14d', 34); boost(60, 0.7); snd.good(); ev.push(['looping', g.t]); } else { say('Prends de l’élan !', '#ffffff', 24); ev.push(['raté', g.t]); } return;
    }
    g.x = l.x + 46 * l.f / TAU + Math.sin(l.f) * R; g.y = l.y - LR + Math.cos(l.f) * R; g.a = -l.f; g.vx = Math.cos(l.f) * l.v; g.vy = -Math.sin(l.f) * l.v; for (const u of roues) { u.on = 1; u.rot += l.v * 1.4 / P.r * dt; u.pen += (9 - u.pen) * 0.1; }
  }
  function lance(dt) {                                // au fond du gouffre, Octave renvoie le rover de l'autre côté
    const f = fosse; f.t += dt; const u = f.t;
    if (u < 0.55) { g.x += (f.x - g.x) * (1 - Math.exp(-dt * 12)); g.y += (f.y - 66 + Math.sin(clamp(u / 0.55, 0, 1) * Math.PI) * 26 - g.y) * (1 - Math.exp(-dt * 16)); g.a += (0 - norm(g.a)) * (1 - Math.exp(-dt * 10)); g.vx = g.vy = g.om = 0; return; }
    const d = f.h.x1 + 150 - g.x, vy = -Math.sqrt(2 * P.g * (g.y - f.h.y + 190)), T = (-vy + Math.sqrt(vy * vy + 2 * P.g * (f.h.y1 - 60 - g.y))) / P.g;
    snd.tone(160, 0.4, { v: 0.2, to: 760 }); snd.note(6, { at: 0.05 }); fx.shake(8); env.vib(30); f.h.t = g.t; w.burst(g.x, g.y + 40, ['#ff5d73', '#ffffff'], 16, { sp: 300, up: 120 });
    g.vy = vy; g.vx = d / T; g.a = -0.1; g.om = 0; g.mode = 'route'; g.jete = 1; fosse = null; vide = 0; g.vol = 0.01; g.spun = 0;
  }

  function update(dt) {
    w.update(dt); if (msg && (msg.t += dt) > 1.1) msg = null;
    g.t += dt; const vivant = g.mode === 'route' || g.mode === 'fosse';
    if (vivant) g.bat = Math.max(0, g.bat - P.bat * (1 + (g.t / P.tau) ** 2) * dt);
    gazT = g.gas ? 0 : gazT + dt; if (chute) vole(dt);
    if (boucle || fosse) g.lache = 0;
    if (boucle) tourne(dt); else if (fosse) lance(dt); else {
      const x0 = g.x; roule(dt);
      if (g.jete && g.vol) { g.om *= 1 - 6 * dt; g.a *= 1 - 4.5 * dt; } else g.jete = 0;
      if (g.mode === 'route') {
        for (const l of T.loops) if (x0 < l.x && g.x >= l.x && g.y > l.y - 90 && Math.cos(g.a) > 0.6) { boucle = { ...l, f: 0.001, v: Math.max(160, g.vx) * 0.9 }; break; }
        for (const h of T.trous) if (g.x > h.x0 - 10 && g.x < h.x1 + 10 && g.y > h.y + 74 && g.vy > 0) { fosse = { h, t: 0, x: clamp(g.x, h.x0 + 80, h.x1 - 80), y: h.y + 176 }; g.mode = 'fosse'; g.bat = Math.max(0, g.bat - 10); casse(); say(nf2++ ? 'Encore toi ?' : 'Octave te relance !', '#ffffff', 26); snd.thud(0.35); snd.tone(420, 0.3, { v: 0.12, to: 90 }); fx.shake(9); env.vib(40); ev.push(['fosse', g.t]); break; }
      }
    }
    for (const p of T.ponts) if (g.x > p.x0 + 20 && p.front < p.x1) { if (!p.go) p.go = g.t; if (g.t - p.go > 0.35) p.front += (330 + 90 * clamp(g.t / 60, 0, 1)) * dt; if (p.go) p.front = Math.max(p.front, g.x - 92);
      if (p.go && p.front - (p.bruit || p.x0) > 40) { p.bruit = p.front; snd.tone(260 + hash(p.front | 0) * 160, 0.09, { type: 'triangle', v: 0.1, to: 130 }); snd.noise(0.08, { v: 0.07, f: 900 }); w.burst(p.front, p.y, ['#e9a24b', '#a86a28'], 4, { sp: 150, r: 5 }); } }
    if (vivant) {
      while (oi < T.objs.length && T.objs[oi].x < g.x - 400) oi++;
      for (let i = oi; i < T.objs.length; i++) {
        const o = T.objs[i]; if (o.x > g.x + 120) break; if (o.hit) continue; const dx = o.x - g.x, dy = o.y - g.y;
        if (o.k === 'vache') { if (Math.abs(dx) < 58 && dy < 78 && g.mode === 'route') vache(o); else if (dx < -58 && !o.vu) { o.vu = 1; if (o.id === 0) survole = 0; if (g.vol) survole++; if (o.id === o.n - 1 && survole === o.n) { gagne(4 * o.n, 'Saute-vache !', '#ffffff', 28); snd.note(6); snd.note(8, { at: 0.07 }); ev.push(['troupeau', g.t]); } } }
        else if (o.k === 'signe') continue; else if (o.k === 'turbo') { if (Math.abs(dx) < 40 && dy < 70) prend(o); }
        else if (dx * dx + (dy + 8) ** 2 < (o.k === 'pile' ? 66 : 54) ** 2) prend(o);
      }
      g.dist = Math.max(g.dist, g.x); env.score(g.total = metres());
      if (g.bat <= 0) { if (!libre && !fosse) { libre = 1; say('En roue libre…', '#ffffff', 26); snd.tone(420, 0.8, { type: 'sawtooth', v: 0.05, to: 60 }); } if (g.mode === 'route' && !boucle && !g.vol) { vide += dt; if ((vide > 0.6 && Math.hypot(g.vx, g.vy) < 40) || vide > 7) fini(); } } else vide = libre = 0;
    } else finT += dt;
  }

  /* ---------- Dessin ---------- */
  const cam = { x: 0, y: -40, z: 1, ax: 0.36, fond: -40 }; let elan = 0;
  const teinte = k => {                               // couleurs fondues entre deux zones, sur 40 m
    const m = Math.max(0, cam.x / M), i = zoneA(m), j = zoneA(m + 40); if (i === j) return ZONES[i][k];
    const f = ZONES[j].m || TOUR, u = clamp((mod(m, TOUR) - f + 40) / 40, 0, 1); return mix(ZONES[i][k], ZONES[j][k], Math.round(u * 16) / 16);
  };
  function suis(dt) {
    const v = clamp((boucle ? 500 : g.vx) / 700, 0, 1), sol = hy(g.x), alt = clamp((sol - g.y - 60) / 420, 0, 1), k = 1 - Math.exp(-dt * 2.6);
    if (!g.vol) elan = clamp(-2.4 * slope(g.x), 0, 1) * v;                                                // une rampe se prend de plus loin : on voit où l'on va retomber
    const z = lerp(1, 0.66, v) - Math.max(alt * 0.14, elan * 0.12); cam.z += (z - cam.z) * Math.min(1, k * 1.7) * (g.t ? 1 : 0); const p = pontA(g.x), q = boucle || (p && p.go); cam.ax += ((q ? 0.52 : lerp(0.36, 0.18, v) - elan * 0.03) - cam.ax) * (q ? 1 - Math.exp(-dt * 4.5) : k);   // sur un pont on regarde derrière, et le looping se voit en entier
    if (chute) cam.x += (Math.max(g.x, chute.x - 60) - cam.x) * (1 - Math.exp(-dt * 5)); else cam.x = g.x;
    cam.fond += (cam.y - cam.fond) * (1 - Math.exp(-dt * 0.5)); cam.y += (lerp(lerp(sol, hy(g.x + 200), 0.4) - 45, g.y, 0.42) - cam.y) * (1 - Math.exp(-dt * 7));
    cam.y = Math.min(cam.y, g.y + (AY() - view.y0 - 240) / cam.z);                                                     // jamais caché sous la batterie ni sous l'annonce
  }
  const AY = () => lerp(view.y0, view.y1, 0.6);
  function ciel(c, t) {
    const X = view.x1 - view.x0, Y = view.y1 - view.y0, sky = teinte('sky'); c.fillStyle = sky; c.fillRect(view.x0 - 20, view.y0 - 20, X + 40, Y + 40);
    const px = 296, py = view.y0 + 250; for (const [r, k] of [[330, 0.05], [220, 0.1], [132, 0.16]]) ov(c, px, py, r, r, light(sky, k));
    c.fillStyle = light(sky, 0.6); for (let i = 0; i < 34; i++) { const s = 1 + hash(i * 3) * 1.6; c.beginPath(); c.arc(view.x0 + mod(hash(i) * X - cam.x * 0.012, X), view.y0 + hash(i + 99) * Y * 0.55, s * (0.8 + 0.3 * Math.sin(t * 2 + i)), 0, TAU); c.fill(); }
    // La Terre, avec ses continents qui défilent
    ov(c, px, py, 52, 52, dark(light(sky, 0.42), 0.18)); c.save(); c.beginPath(); c.arc(px, py, 52, 0, TAU); c.clip(); ov(c, px - 11, py - 11, 52, 52, light(sky, 0.46));
    for (let i = 0; i < 4; i++) { const u = mod(i * 62 + t * 3, 248) - 124; ov(c, px + u, py - 18 + hash(i) * 44, 20 + hash(i + 5) * 14, 11, light(sky, 0.7), hash(i + 9)); } c.restore();
  }
  function crete(c, p, base, h, col, pas, sd) {       // une ligne de collines : bosses rondes, pas de pointes
    const k = 0.5 + cam.z * 0.5, off = cam.x * p, y0 = AY() + base - (cam.y - cam.fond) * p * 1.2; c.fillStyle = col; c.beginPath(); c.moveTo(view.x0 - 30, view.y1 + 30);
    for (let sx = view.x0 - 30; sx <= view.x1 + 40; sx += 10) { const x = (sx + off) / k; c.lineTo(sx, y0 - h * k * (0.5 + 0.32 * Math.sin(x / pas + sd) + 0.18 * Math.sin(x / pas * 2.3 + sd * 3))); } c.lineTo(view.x1 + 40, view.y1 + 30); c.closePath(); c.fill();
    return x => { const u = (x + off) / k; return y0 - h * k * (0.5 + 0.32 * Math.sin(u / pas + sd) + 0.18 * Math.sin(u / pas * 2.3 + sd * 3)); };
  }
  function lointain(c, t) {
    const f = teinte('far'), m = teinte('mid'), fy = crete(c, 0.1, 10, 210, f, 90, 1); poses(c, 0.1, 300, fy, f, 0, t); const my = crete(c, 0.26, 74, 190, m, 120, 4); poses(c, 0.26, 330, my, m, 1, t);
  }
  function poses(c, p, pas, sol, col, plan, t) {      // la base lunaire : coupoles, antennes, fusées, derricks
    const off = cam.x * p; for (let i = Math.floor((off + view.x0 - 80) / pas); i * pas < off + view.x1 + 80; i++) {
      const h = hash(i * 7 + plan * 991), x = i * pas + h * 130 - off, y = sol(x) + 8, k = (i + plan * 2) % 5, L = light(col, 0.2), D = dark(col, 0.16), s = plan ? 1.15 : 0.85; c.save(); c.translate(x, y); c.scale(s, s);
      if (k === 0) { rr(c, -46, -26, 92, 34, 6, D); c.fillStyle = L; c.beginPath(); c.arc(-14, -22, 30, Math.PI, TAU); c.arc(28, -22, 19, Math.PI, TAU); c.fill(); for (const q of [-26, -10, 6]) rr(c, q, -15, 9, 9, 4, light(col, 0.5)); }
      else if (k === 1) { line(c, D, 7, 0, 4, 0, -56); line(c, D, 5, -20, 6, 0, -30, 20, 6); c.save(); c.translate(0, -60); c.rotate(-0.6 + Math.sin(t * 0.5 + i) * 0.3); c.fillStyle = L; c.beginPath(); c.arc(0, 0, 31, 0, Math.PI); c.fill(); line(c, D, 4, 0, 4, 0, -20); ov(c, 0, -22, 5, 5, light(col, 0.5)); c.restore(); }
      else if (k === 2) { poly(c, D, -26, 6, -12, -34, 12, -34, 26, 6); c.fillStyle = L; c.beginPath(); c.moveTo(-15, -10); c.quadraticCurveTo(-24, -70, 0, -108); c.quadraticCurveTo(24, -70, 15, -10); c.closePath(); c.fill(); ov(c, 0, -64, 8, 8, light(col, 0.5)); poly(c, D, 0, -108, 15, -10, 5, -10); }
      else if (k === 3) { const a = Math.sin(t * 1.6 + i) * 0.22; line(c, D, 7, -22, 6, 0, -48, 22, 6); c.save(); c.translate(0, -48); c.rotate(a); line(c, L, 9, -34, 0, 34, 0); ov(c, 38, 6, 10, 15, L); rr(c, -46, -8, 16, 20, 4, D); c.restore(); }
      else { for (const [q, r2] of [[-30, 17], [4, 26], [36, 14]]) { ov(c, q, 0, r2, r2 * 1.2, L); ov(c, q + r2 * 0.3, 2, r2 * 0.68, r2, D); } }
      c.restore();
    }
  }
  function sol(c, x0, x1, yb) {
    const top = teinte('top'), fr = teinte('front'), i0 = Math.max(1, Math.floor((x0 + B) / DX)), i1 = Math.min(T.h.length - 1, Math.ceil((x1 + B) / DX));
    const nappe = (d, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x0 - 10, yb); c.lineTo(x0 - 10, T.h[i0] + d); for (let i = i0; i <= i1; i++) c.lineTo((i + 1) * DX - B, T.h[i] + d); c.lineTo(x1 + 20, yb); c.closePath(); c.fill(); };
    nappe(0, light(fr, 0.28)); nappe(7, top); nappe(30, light(fr, 0.14)); nappe(38, fr); nappe(120, dark(fr, 0.12)); nappe(220, dark(fr, 0.24));
    const dansTrou = x => T.trous.some(h => x > h.x0 - 34 && x < h.x1 + 34);
    for (let i = Math.floor(x0 / 86) - 1; i * 86 < x1 + 60; i++) {
      const h = hash(i + 77), h2 = hash(i + 7777), x = i * 86 + h * 52; if (dansTrou(x)) continue; const y = look(T.h, x), s = Math.atan(slope(x));
      c.save(); c.translate(x, y); c.rotate(clamp(s, -0.8, 0.8));
      rr(c, -16, 20, 34 + h * 22, 22 + h2 * 16, 11, top);                                                            // coulures
      if (h < 0.35) { ov(c, 0, 13, 20 + h * 20, 5, dark(top, 0.14)); ov(c, 1, 14.5, 16 + h * 18, 3.4, dark(top, 0.24)); } else if (h < 0.6) { ov(c, 0, 1, 10 + h * 8, 8, dark(top, 0.2)); ov(c, -2, -1, 8 + h * 7, 6, light(top, 0.35)); } else rr(c, -12, 12, 22, 5, 3, dark(top, 0.13));
      if (h2 < 0.42) ov(c, 6, 84 + h * 50, 15 + h * 12, 9 + h * 6, light(fr, 0.12)); else if (h2 > 0.74) enfoui(c, 0, 128 + h * 40, (h2 * 997 | 0) % 4, fr, h); c.restore();
    }
  }
  function enfoui(c, x, y, k, f, h) {
    const d = light(f, 0.38), e = dark(f, 0.4); c.save(); c.translate(x, y); c.rotate((h - 0.5) * 1.1);
    if (k === 0) { line(c, d, 9, -18, 0, 18, 0); for (const [q, r] of [[-21, -6], [-21, 6], [21, -6], [21, 6]]) ov(c, q, r, 7.5, 7.5, d); }
    else if (k === 1) { rr(c, -20, -13, 40, 26, 6, d); rr(c, 20, -6, 6, 12, 2, d); poly(c, e, ...ECLAIR.map(v => v * 0.75)); }
    else if (k === 2) { ov(c, 0, 0, 22, 22, d); for (let j = 0; j < 8; j++) { const a = j * TAU / 8; ov(c, Math.cos(a) * 22, Math.sin(a) * 22, 5, 5, d); } ov(c, 0, 0, 9, 9, e); }
    else { ov(c, -6, 0, 17, 14, d); rr(c, -17, 5, 20, 15, 5, d); ov(c, -12, -1, 4.6, 5, e); ov(c, 1, -1, 4.6, 5, e); line(c, d, 7, 16, 12, 38, 4); }
    c.restore();
  }
  function gouffre(c, h, t) {                         // le trou et son locataire
    const fr = teinte('front'), ww = h.x1 - h.x0, mx = fosse?.h === h ? fosse.x : (h.x0 + h.x1) / 2, up = fosse?.h === h, u = up ? fosse.t : 0;
    c.fillStyle = dark(fr, 0.52); c.fillRect(h.x0 - 4, h.y + 5, ww + 8, 1000); c.fillStyle = dark(fr, 0.42); for (let i = 0; i < 4; i++) c.fillRect(h.x0, h.y + 46 + i * 74, ww, 14);
    const y = h.y + 190 - (up && u > 0.5 ? (u - 0.5) * 320 : 0), jet = !up && h.t && g.t - h.t < 0.9, haut = jet ? Math.sin((g.t - h.t) / 0.9 * Math.PI) * 46 : 0;
    c.save(); c.translate(mx, y - haut); c.scale(1.1, up ? 1.1 - Math.sin(clamp(u / 0.55, 0, 1) * Math.PI) * 0.22 : 1.1); octave(c, { t, col: '#ff5d73', mood: up ? 'effort' : jet ? 'content' : 'grogne', look: clamp((g.x - mx) / 300, -1, 1), arms: up || jet ? i => [(i < 3 ? -1 : 1) * (18 + (i % 3) * 20), -78 + (i % 3) * 16 + Math.sin(t * 20 + i) * 2] : null }); c.restore();
  }
  function pont(c, p, t) {
    const n = Math.round((p.x1 - p.x0) / 26), l = (p.x1 - p.x0) / n, bois = '#e9a24b', v = 340;
    for (const x of [p.x0 - 8, p.x1 + 8]) { line(c, INK, 13, x, p.y + 6, x, p.y - 58); line(c, '#ffffff', 7, x, p.y + 4, x, p.y - 57); }
    const corde = f => { c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.beginPath(); const a = Math.max(p.x0 - 8, Math.min(p.front, p.x1)); c.moveTo(a, p.y - (p.go ? 26 : 54)); c.quadraticCurveTo((a + p.x1) / 2, p.y - 26, p.x1 + 8, p.y - 54); c.stroke(); };
    if (p.front < p.x1) corde();
    for (let i = 0; i < n; i++) {
      const x = p.x0 + (i + 0.5) * l, q = Math.max(0, (p.front - x) / v); if (q > 1.6) continue; const lourd = Math.abs(x - g.x) < 60 && !g.vol ? 5 : 0, tr = p.go && !q ? Math.sin(t * 50 + i * 2) * 1.6 : 0;
      c.save(); c.translate(x, p.y + 7 + q * q * 640 + lourd + tr); c.rotate(q * (hash(i) - 0.5) * 9); rr(c, -l / 2 + 1, -7, l - 2, 17, 4, dark(bois, 0.32)); rr(c, -l / 2 + 1, -7, l - 2, 11, 4, bois); ov(c, -l / 2 + 6, -2, 1.8, 1.8, dark(bois, 0.4)); ov(c, l / 2 - 6, -2, 1.8, 1.8, dark(bois, 0.4)); c.restore();
    }
  }
  const arcL = (c, l, a, b, R, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); for (let f = a; f <= b + 0.001; f += (b - a) / 26) c.lineTo(l.x + 46 * f / TAU + Math.sin(f) * R, l.y - LR + Math.cos(f) * R); c.stroke(); };
  function rail(c, l, a, b) {
    c.save(); c.beginPath(); c.rect(l.x - 300, l.y - 400, 700, 408); c.clip();
    arcL(c, l, a, b, LR + 14, 30, INK); arcL(c, l, a, b, LR + 18, 14, '#ff5a2a'); arcL(c, l, a, b, LR + 14, 5, '#ff8f66'); arcL(c, l, a, b, LR + 4, 9, '#ffd23f');
    for (let f = Math.ceil(a / 0.2618) * 0.2618; f < b; f += 0.2618) { const x = l.x + 46 * f / TAU, q = Math.sin(f), r2 = Math.cos(f); ov(c, x + q * (LR + 18), l.y - LR + r2 * (LR + 18), 4.5, 4.5, '#ffe9c2'); }
    c.restore();
  }
  function pile(c, x, y, s, t) {
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate(Math.sin(t * 2.4) * 0.14); rr(c, -21, -31, 42, 64, 11, INK); rr(c, -9, -38, 18, 12, 4, INK); rr(c, -6, -35, 12, 8, 2, '#ffffff');
    rr(c, -17, -27, 34, 56, 8, '#1f9e5c'); rr(c, -17, -27, 24, 56, 8, '#35d07f'); rr(c, -17, -27, 34, 11, 5, '#ffffff'); c.translate(0, 7); poly(c, '#ffffff', ...ECLAIR.map(v => v * 1.05)); c.restore();
  }
  function eclair(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); for (let i = 0; i < 12; i += 2) c.lineTo(ECLAIR[i], ECLAIR[i + 1]); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ffe14d'; c.fill(); c.restore(); }
  function signe(c, o) {                              // panneau avant un tremplin : une flèche ronde par tour possible
    const h = 118, L = o.n > 1 ? 34 : 0; c.save(); c.translate(o.x, o.y + 4); line(c, INK, 11, 0, 0, 0, -h); line(c, '#ffffff', 5, 0, -2, 0, -h); c.translate(0, -h - 12);
    rr(c, -29 - L, -29, 58 + 2 * L, 58, 20, INK); rr(c, -24 - L, -24, 48 + 2 * L, 48, 16, o.n > 1 ? '#ff5a2a' : '#2f6bff');
    for (let i = 0; i < o.n; i++) { c.save(); c.translate(o.n > 1 ? i * 50 - 25 : 0, 0); c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.lineCap = 'butt'; c.beginPath(); c.arc(0, 0, 12, -0.6, -TAU + 0.5, true); c.stroke(); poly(c, '#ffffff', 2, -2, 21, -1, 13, -17); c.restore(); }
    c.restore();
  }
  function vacheD(c, o, t) {
    let x = o.x, y = o.y, r = 0, pat = 0; const hit = o.hit;
    if (hit) { const u = g.t - o.hit; x += o.vx * u * Math.exp(-u * 0.4); y += -150 * u - 90 * (1 - Math.exp(-u * 3)); r = u * 2.4 * (o.id % 2 ? 1 : -1); pat = Math.sin(t * 18) * 8; } else y += -Math.max(0, Math.sin(t * 3 + o.ph) - 0.93) * 60;
    const peur = !hit && o.x - g.x < 420 && o.x > g.x; c.save(); c.translate(x, y); if (!hit) { ov(c, 4, 1, 30, 5, 'rgba(20,10,46,.2)'); c.rotate(Math.atan(slope(o.x))); } else { c.translate(0, -26); c.rotate(r); c.translate(0, 26); } c.scale(-1.12, 1.12);       // elles regardent le rover arriver
    for (const q of [-17, -8, 9, 18]) { line(c, q % 2 ? '#cfc8ea' : '#ffffff', 6.5, q * 0.95, -14, q + pat, -3); line(c, INK, 6.5, q + pat, -2.5, q + pat, -2); }
    line(c, '#cfc8ea', 4, -24, -30, -33, -26 + Math.sin(t * 5 + o.ph) * 5); ov(c, -34, -23 + Math.sin(t * 5 + o.ph) * 5, 4, 5, INK);
    rr(c, -26, -40, 52, 29, 14, '#cfc8ea'); rr(c, -26, -40, 50, 24, 12, '#ffffff'); ov(c, -12, -32, 9, 6.5, INK, 0.3); ov(c, 9, -26, 7, 5, INK, -0.4); ov(c, -2, -11, 6, 4, '#ff9ec4');
    const tx = 33, ty = -46 + (peur || hit ? 0 : Math.sin(t * 2 + o.ph) * 3); ov(c, tx - 11, ty - 5, 7, 4, '#ffffff', 0.5); ov(c, tx + 12, ty - 5, 7, 4, '#ffffff', -0.5); line(c, '#ffd23f', 4, tx - 6, ty - 10, tx - 8, ty - 15); line(c, '#ffd23f', 4, tx + 6, ty - 10, tx + 8, ty - 15);
    rr(c, tx - 10, ty - 11, 20, 24, 9, '#ffffff'); rr(c, tx - 11, ty + 3, 22, 13, 6.5, '#ff9ec4'); ov(c, tx - 4, ty + 9, 1.8, 2.4, '#b8477c'); ov(c, tx + 4, ty + 9, 1.8, 2.4, '#b8477c');
    for (const q of [-4.5, 4.5]) { if (peur || hit) ov(c, tx + q, ty - 3, 4.4, 5, INK); ov(c, tx + q, ty - 3, peur || hit ? 3 : 2.2, peur || hit ? 3.6 : 3, peur || hit ? '#ffffff' : INK); if (peur || hit) ov(c, tx + q, ty - 3, 1.3, 1.3, INK); }
    c.globalAlpha = 0.28; ov(c, tx, ty, 23, 23, '#ffffff'); c.globalAlpha = 1; c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.beginPath(); c.arc(tx, ty, 23, 0, TAU); c.stroke(); ov(c, tx - 11, ty - 13, 4.5, 2.6, '#ffffff', -0.7);
    c.restore();
  }
  function roue(c, x, y, rot, r, loin) {
    c.save(); c.translate(x, y); c.rotate(rot); const pn = loin ? '#120a26' : INK; for (let i = 0; i < 9; i++) { c.rotate(TAU / 9); rr(c, -4.5, -r - 1.5, 9, 8, 2.5, pn); } ov(c, 0, 0, r - 1.5, r - 1.5, pn);
    if (!loin) { ov(c, 0, 0, r - 6, r - 6, '#3a2f63'); ov(c, 0, 0, r - 9.5, r - 9.5, '#ffd23f'); for (let i = 0; i < 5; i++) { c.rotate(TAU / 5); ov(c, 0, -7.4, 2.9, 3.6, INK); } ov(c, 0, 0, 3.6, 3.6, '#ffffff'); } c.restore();
  }
  function rover(c, t) {
    const idle = g.t ? 0 : 1, tr = idle ? Math.sin(t * 38) * 0.5 : 0, L = '#ffffff', D = '#c9d2f2', bl = '#2f6bff', bd = '#1c3fae'; c.save(); c.translate(g.x, g.y + tr); c.rotate(g.a);
    const wy = u => P.rest - u.pen; for (const u of roues) roue(c, u.s * P.base + 9, wy(u) - 5, u.rot + 1, P.r - 1, true);
    if (g.turbo > 0) { const f = 26 + Math.random() * 16 + g.turbo * 16; poly(c, '#ff5a2a', -50, -14, -50 - f, -4, -50, 6); poly(c, '#ffe14d', -50, -10, -50 - f * 0.6, -4, -50, 2); }
    line(c, INK, 3, -34, -16, -40 + ant * 0.4, -40, -44 + ant, -58); ov(c, -44 + ant, -60, 6, 6, INK); ov(c, -44.6 + ant, -60.6, 4.2, 4.2, g.bat < 22 && Math.sin(t * 16) > 0 ? '#ff2f4e' : '#ffe14d');
    if (g.mode !== 'crash') {                          // Pépin, la tête à l'air
      const vole = g.vol > 0.25 && g.mode !== 'fini', mood = g.mode === 'fini' ? 'ko' : g.mode === 'fosse' || choc > 0 ? 'peur' : vole ? (Math.cos(g.a) < 0.2 ? 'peur' : 'joie') : g.t ? 'ok' : 'joie'; leve += ((vole ? 1 : idle ? 0.5 + Math.sin(t * 7) * 0.5 : 0) - leve) * 0.2;
      c.save(); c.translate(3, -17); c.rotate(tete); c.translate(0, -12 - Math.abs(tete) * 2); c.scale(1.08, 1.08); pepin(c, { mood, flap: leve, t }); if (g.fele) fele(c); c.restore();
    }
    for (const u of roues) { const y = wy(u); line(c, INK, 9, u.s * 22, 2, u.s * P.base, y); line(c, '#8d9ad0', 4.5, u.s * 22, 2, u.s * P.base, y); }
    // Coque : bac bleu, capot blanc, arrière avec la batterie
    c.fillStyle = bd; c.beginPath(); c.moveTo(-50, -6); c.lineTo(52, -6); c.quadraticCurveTo(56, 8, 42, 11); c.lineTo(-42, 11); c.quadraticCurveTo(-54, 8, -50, -6); c.fill(); c.fillStyle = bl; c.beginPath(); c.moveTo(-50, -6); c.lineTo(52, -6); c.quadraticCurveTo(54, 2, 46, 4); c.lineTo(-46, 4); c.quadraticCurveTo(-52, 2, -50, -6); c.fill();
    c.fillStyle = D; c.beginPath(); c.moveTo(16, -24); c.quadraticCurveTo(48, -24, 57, -4); c.lineTo(-52, -4); c.lineTo(-50, -20); c.quadraticCurveTo(-30, -26, -18, -22); c.quadraticCurveTo(-2, -10, 16, -24); c.fill();
    c.fillStyle = L; c.beginPath(); c.moveTo(16, -24); c.quadraticCurveTo(44, -24, 53, -9); c.lineTo(-52, -9); c.lineTo(-50, -20); c.quadraticCurveTo(-30, -26, -18, -22); c.quadraticCurveTo(-2, -10, 16, -24); c.fill();
    line(c, bl, 5, 24, -15, 44, -13); ov(c, 52, -9, 5, 6.5, '#ffb01f'); ov(c, 51.4, -10, 3.2, 4.4, '#fff3b0');
    rr(c, -49, -34, 24, 20, 5, INK); const q = g.bat / 100; rr(c, -46, -31, 18, 14, 3, '#3a2f63'); rr(c, -46, -31, Math.max(2, 18 * q), 14, 3, q < 0.22 ? '#ff2f4e' : '#35d07f'); line(c, INK, 3.4, 16, -24, 23, -35);
    for (const u of roues) { const y = wy(u); roue(c, u.s * P.base, y, u.rot, P.r, false); c.strokeStyle = bd; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(u.s * P.base, 26, 32, -Math.PI * 0.76, -Math.PI * 0.24); c.stroke(); c.strokeStyle = bl; c.lineWidth = 3; c.beginPath(); c.arc(u.s * P.base, 25, 32, -Math.PI * 0.76, -Math.PI * 0.3); c.stroke(); }
    c.restore();
  }
  function jauge(c, t) {
    const x = W / 2 - 78, y = view.y0 + 92, low = g.bat < 22 && g.t > 0, z = low ? 1 + Math.sin(t * 14) * 0.03 : 1 + gain * 0.1; c.save(); c.translate(W / 2, y + 15); c.scale(z, z); c.translate(-W / 2, -y - 15);
    rr(c, x, y, 156, 30, 10, INK); rr(c, x + 154, y + 8, 9, 14, 4, INK); const n = 10, col = low ? '#ff3b55' : gain > 0.3 ? '#ffffff' : '#35d07f';
    for (let i = 0; i < n; i++) { const u = clamp(g.bat / 10 - i, 0, 1); rr(c, x + 6 + i * 14.5, y + 6, 12.5, 18, 3.5, '#3a2f63'); if (u > 0) { rr(c, x + 6 + i * 14.5, y + 6, Math.max(3, 12.5 * u), 18, 3.5, col); } }
    c.restore(); eclair(c, x - 13, y + 15, 0.8 * z);
  }
  function draw(c, t) {
    ciel(c, t); lointain(c, t); const ay = AY(), wx = s => (s - W * cam.ax) / cam.z + cam.x, x0 = wx(view.x0) - 30, x1 = wx(view.x1) + 30, yb = (view.y1 - ay) / cam.z + cam.y + 40, vu = (a, b) => b > x0 && a < x1;
    c.save(); c.translate(W * cam.ax, ay); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
    if (x0 < 60) depart(c, t);
    for (const h of T.trous) if (vu(h.x0, h.x1)) gouffre(c, h, t);
    for (const l of T.loops) if (vu(l.x - 180, l.x + 220)) { rail(c, l, 0, Math.PI); if (!(boucle && boucle.id === l.id && boucle.f > Math.PI) && g.x > l.x + 60) rail(c, l, Math.PI, TAU); }
    sol(c, x0, x1, yb); for (const p of T.ponts) if (vu(p.x0 - 20, p.x1 + 20)) pont(c, p, t);
    const devant = [];
    for (let i = Math.max(0, oi - 6); i < T.objs.length; i++) {
      const o = T.objs[i]; if (o.x > x1 + 60) break; if (finT > 0.5 && o.k !== 'vache' && o.k !== 'turbo') continue; if (o.hit && o.k !== 'vache' && o.k !== 'turbo') continue;
      if (o.k === 'signe') { signe(c, o); continue; }
      if (o.k === 'vache') { if (o.hit) devant.push(o); else vacheD(c, o, t); }
      else if (o.k === 'eclair') eclair(c, o.x, o.y + Math.sin(t * 4 + o.x * 0.02) * 4, 1.05); else if (o.k === 'pile') pile(c, o.x, o.y + Math.sin(t * 3 + o.ph) * 5, 1, t + o.ph);
      else { const y = o.y; for (let j = 0; j < 3; j++) { const u = mod(t * 2.5 - j / 3, 1), x = o.x - 60 + j * 40; poly(c, u > 0.5 ? '#ffffff' : '#ff5a2a', x, y + 3, x + 16, y + 3, x + 30, y + 12, x + 16, y + 21, x, y + 21, x + 14, y + 12); } }
    }
    rover(c, t); if (chute) pepinVole(c, t);
    for (const l of T.loops) if (vu(l.x - 180, l.x + 220) && !(g.x > l.x + 60 && !(boucle && boucle.id === l.id && boucle.f > Math.PI) )) rail(c, l, Math.PI, TAU);
    for (const o of devant) vacheD(c, o, t); w.draw(c); c.restore();
    if (g.vx > 560 || g.turbo > 0) for (let j = 0; j < 7; j++) { const x = view.x1 + 60 - mod(t * 1500 + hash(j) * 900, view.x1 - view.x0 + 200), y = view.y0 + 150 + hash(j + 40) * 380; line(c, 'rgba(255,255,255,.32)', 3, x, y, x + 60, y); }
    jauge(c, t);
    if (finT > 0.55) { const u = back(clamp((finT - 0.55) / 0.25, 0, 1)), y = view.y0 + 160; label(c, nf(g.total) + ' m', W / 2, y, 52 * u, '#ffe14d'); label(c, g.cause, W / 2, y + 43, 20 * u); }
    if (g.lache) label(c, 'Lâche !', W / 2, view.y0 + 162, 46 + Math.sin(t * 22) * 3, '#ffe14d');
    else if (msg && finT < 0.55) { const y = view.y0 + 158; c.globalAlpha = clamp((1.1 - msg.t) / 0.25, 0, 1); label(c, msg.s, W / 2, y, msg.size * back(clamp(msg.t / 0.16, 0, 1)), msg.col); c.globalAlpha = 1; }
  }
  function depart(c, t) {                             // le module d'où sort le rover
    c.save(); c.translate(-190, 0); for (const [a, b] of [[-52, -78], [52, 78]]) { line(c, INK, 10, a * 0.6, -60, b, -4); line(c, '#e8ecff', 5, a * 0.6, -60, b, -4); ov(c, b, -2, 16, 5, INK); }
    rr(c, -52, -96, 104, 44, 9, '#c98a00'); rr(c, -52, -96, 76, 44, 9, '#ffc93a'); rr(c, -40, -160, 80, 68, 24, '#c9d2f2'); rr(c, -40, -160, 60, 68, 24, '#ffffff'); ov(c, -4, -126, 17, 17, INK); ov(c, -6, -128, 12, 12, '#7fd4ff'); line(c, INK, 4, 20, -158, 30, -186); ov(c, 30, -188, 6, 6, '#ff5a2a'); c.restore();
  }
  function fele(c) { line(c, '#ffffff', 1.8, 9, -18, 6, -13, 10, -11, 7, -6); line(c, '#ffffff', 1.8, 6, -13, 2, -14); c.save(); c.translate(-7, -19); c.rotate(-0.6); rr(c, -7, -2.6, 14, 5.2, 2.4, '#ff9d6b'); rr(c, -2.6, -7, 5.2, 14, 2.4, '#ffbd96'); c.restore(); }
  function pepinVole(c, t) { c.save(); c.translate(chute.x, chute.y); c.rotate(chute.r); c.scale(1.08, 1.08); pepin(c, { mood: 'ko', flap: 0.6 + Math.sin(t * 20) * 0.4, t }); fele(c); c.restore(); for (let j = 0; j < 3; j++) { const a = t * 5 + j * TAU / 3; ov(c, chute.x + Math.cos(a) * 28, chute.y - 30 + Math.sin(a) * 8, 4.5, 4.5, '#ffe14d'); } }

  const base = update;
  function ambiance(dt) {
    if (g.mode !== 'route') return; const sol = roues[0].on, gaz = g.gas && g.bat > 0;
    if ((moteur -= dt) < 0) {
      const v = clamp(Math.abs(g.vx) / 700, 0, 1.3); moteur = gaz ? 0.075 - v * 0.025 : 0.13; if (g.bat > 0) snd.tone((gaz ? 74 : 56) + v * 62 + (sol ? 0 : 34), 0.07, { type: 'sawtooth', v: gaz ? 0.032 : 0.014, to: (gaz ? 60 : 50) + v * 50 });
      if (gaz && sol && !boucle) w.burst(g.x - 44, g.y + 48, roche(), 2, { sp: 110, r: 7, up: 70, life: 0.5 }); if (g.turbo > 0) w.burst(g.x - 54 * Math.cos(g.a), g.y - 54 * Math.sin(g.a), ['#ff5a2a', '#ffe14d', '#ffffff'], 2, { sp: 70, r: 7, g: -60, life: 0.45 });
    }
    if (g.bat < 22 && g.bat > 0 && (bip -= dt) < 0) { bip = 0.5; snd.tone(980, 0.07, { type: 'square', v: 0.03 }); }
  }
  function anime(dt) {                                // ressorts décoratifs : tête, antenne ; et la caméra
    const ax = clamp((g.vx - px) / dt, -3000, 3000), ay = clamp((g.vy - py) / dt, -4000, 4000); px = g.vx; py = g.vy;
    teteV += (-tete * 210 - teteV * 7 - ax * 0.012 - g.om * 5) * dt; tete = clamp(tete + teteV * dt, -0.55, 0.55); if (Math.abs(tete) >= 0.55) teteV *= -0.3;
    antV += (-ant * 260 - antV * 5 - ax * 0.35 - ay * 0.1) * dt; ant = clamp(ant + antV * dt, -22, 22); choc = Math.max(0, choc - dt); gain = Math.max(0, gain - dt * 3); suis(dt); ambiance(dt);
  }
  return { update(dt) { if (g.lache && lent > 0) { lent -= dt; dt *= 0.3; } base(dt); anime(dt); }, draw, down() { g.gas = true; }, up() { g.gas = false; }, g, ev, hint: [255, 556] };
}
