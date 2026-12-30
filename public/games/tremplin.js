// Tremplin : maintenir pour s'accroupir, relâcher au bord, tenir l'équilibre en vol, se redresser avant le sol.
// Trois sauts, le total compte. Monde : bord du tremplin en (0,0), x vers la droite, y vers le bas, 12 px = 1 m. (g.x, g.y) = les pieds.
import { W, TAU, clamp, lerp, back, nf, light, dark, Fx, label, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

const M = 12, INK = '#1b1035', JAUNE = '#ffe14d', VERT = '#3ad6a0', ROUGE = '#ff4d5f', D2R = TAU / 360;
const HILLS = [
  { nom: 'Tremplin-école', L: 540, s0: 1.05, s: 0.5, A: 205, sky: '#b44ac0', far: '#c56bd0', mid: '#93389f', top: '#fff6fd', snow: '#f5d6f3', deep: '#e2b0e4', pin: '#6d2a86', deck: '#ffb02e' },
  { nom: 'Grand tremplin', L: 700, s0: 1.1, s: 0.53, A: 215, sky: '#ff8a5c', far: '#ffa57a', mid: '#d9583f', top: '#fffaf0', snow: '#ffe3c9', deep: '#ffc6a3', pin: '#a33a4c', deck: '#3f7bff' },
  { nom: 'Tremplin géant', L: 880, s0: 1.15, s: 0.56, A: 245, sky: '#2c2a7c', far: '#403c9e', mid: '#211c63', top: '#f3fbff', snow: '#c9e0fb', deep: '#9fbdf0', pin: '#2f3f9c', deck: '#ff5d73' },
];
// Réglages mesurés au robot. Tout bouge ensemble : remesurer avant de toucher.
// rend : part de l'élan d'envol qu'un ballon redonne. souffle : chute gardée après un satellite frôlé. plafond, rare : l'air porte moins en altitude.
// coeur : la portance est pleine à ±plat degrés et reste au-dessus de 0,9 dans tout le jaune (±coeur) ; dans le vert (±zone), elle tombe vite.
// vue, tot : un obstacle apparaît entre 1,9 et 1,35 s devant (ecart : un satellite, plus tôt encore).
const P = { g: 330, lift: 0.7, cible: 60, large: 27, plat: 4, fine: 8, part: 0.55, serie: 0.35, boing: 190, rend: 0.95, chocX: 0.8, chocY: 80, souffle: 0.4, lourd: 5, plafond: 300, rare: 0.85, porte: 0.5, avant: 170, arriere: 205, tau: 0.13, inst: 4.2, zone: 13, coeur: 7, flip: 112, saut: 190, base: 10, elan: 130, vue: 1.9, tot: 1.35, ecart: 1.2, chute: 0.3, chuteS: 0.15, tard: 30, sous: 165, cadeau: 110, win: 130, coyote: 0.1, freinH: 0.03, freinD: 0.15, lent: 0.55, mot: 66 };
const mod = (a, b) => (a % b + b) % b, hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const ov = (c, x, y, rx, ry, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), r, 0, TAU); c.fill(); };
const poly = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const rr = (c, col, x, y, w, h, r) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

// Profil de la piste d'élan : pente raide, courbe, puis table qui remonte un peu. Tables calculées une fois.
for (const h of HILLS) {
  h.C = h.L * 0.62; const n = Math.ceil(h.L / 4); h.ys = new Float32Array(n + 2); let y = 0;
  h.sl = x => { const u = clamp((x + 95) / (95 - h.C), 0, 1); return lerp(-0.1, h.s0, u * u * (3 - 2 * u)); };
  for (let i = 0; i < n + 2; i++) { h.ys[i] = y; y -= h.sl(-i * 4 - 2) * 4; }
  h.ramp = x => { const i = clamp(-x / 4, 0, n), k = i | 0; return lerp(h.ys[k], h.ys[k + 1], i - k); };
}
// Ce qui attend en l'air : une suite tirée par saut et par jour, parmi des suites qui valent la même chose (mesurées au robot, à 5 % près).
// Mètres, puis longueur pour les vents. h : ascendance, a : vent dans le dos, o : oies, s : satellite sur la route (se redresser pour passer dessous),
// b : ballon en contrebas (se redresser pour tomber dessus), B : le même, plus facile, pour apprendre.
const SEQ = [
  [''],
  ['a19-16 B62 b160 h210-14 b275 a310-18 b380',
    'h23-15 B64 h127-15 b206 b281 b356',
    'B60 a100-17 b160 b259 h299-16 b360',
    'B62 a120-15 b177 a200-15 b245 h286-17 b352',
    'h24-15 B63 a113-17 b166 h204-13 b246 a286-14 b360'],
  ['o41 s144 h168-13 b206 a235-17 s267 b361 h392-16 b428 h452-16 s485 h512-18 b544 s622 h658-16 b698 s780 b850',
    'o40 s145 b246 s319 b390 h426-18 b489 a529-14 s596 h639-15 b701 a743-17 s814 b908',
    'o43 h83-13 B156 h195-18 s259 b373 a424-18 b481 s533 h557-18 b586 s637 b730 b838 s892',
    'o43 h66-14 B98 s167 h196-16 b248 a275-15 s305 a348-18 b398 h443-14 b500 h531-15 s570 a623-17 b679 s779 b860',
    'o39 s127 h167-17 b214 a244-18 s283 b358 b428 s518 b616 h634-15 s662 h685-15 b711 s789 b860'],
];
const QUOI = { h: 'haut', a: 'avant', o: 'oies', s: 'satellite', b: 'ballon', B: 'ballon' };
const ciel = r => SEQ.map(l => r.pick(l).split(' ').filter(Boolean).map(s => {
  const [m, len = 0] = s.slice(1).split('-').map(Number), off = { s: -40, b: P.sous, B: P.cadeau }[s[0]] ?? 0;
  return { k: QUOI[s[0]], x: (m + r.range(-1.5, 1.5)) * M, off: off + r.range(-4, 4), len: len * M, y: null, hit: -1, vu: false, ph: r() * 6 };
}));

export function create(env) {
  const { fx, snd, view } = env, plan = ciel(env.rng), w = new Fx();    // w : effets accrochés au monde
  const g = { phase: 'porte', n: 0, x: 0, y: 0, v: 0, vx: 0, vy: 0, th: 0, om: 0, hold: false, p: 0, total: 0, dist: 0, tg: 9, sol: false, flow: 0, bell: 0, marks: [], sauts: [], t: 0, k: 1, flip: false, oie: false, h: 0, items: [] };
  const cam = { hx: 62, hy: 230, z: 0.5 };
  let h = HILLS[0], fin = Infinity, off = 0, cr = 0, crv = 0, msg = null, sq = 0, sqv = 0, glSum = 0, glN = 0, issue = '', bonus = 0, tick = 0, trail = [], stop = 0, x0 = 0, T = 1, foule = 0, cause = '', appris = 0, conf = 0, lineK = false, tard = 9, style = 0, conseil = '', tenu = 0, shown = 0, jete = 0, ballR = 0, spin = 0, rid = 0, swoosh = 0, pret = false, rebonds = 0, vif = 0, v0 = 0, tenue = 0.8, proche = false;
  const say = (s, col = '#ffffff', size = 28) => { msg = { s, col, size, t: 0 }; };
  // Pente de réception sans fin tant qu'il vole ; l'arrivée se pose devant lui quand il touche le sol. Aucun plafond pour les as.
  const F = 320, pente = x => x < 0 ? 0.06 : x < fin ? h.s * (1 - Math.exp(-x / 150)) : h.s * clamp(1 - (x - fin) / F, 0, 1) ** 2;
  const sol0 = x => x < 0 ? 78 + x * 0.06 : 78 + h.s * (x - 150 * (1 - Math.exp(-x / 150)));
  const sol = x => x < fin ? sol0(x) : sol0(fin) + h.s * F / 3 * (1 - clamp(1 - (x - fin) / F, 0, 1) ** 3);
  const crowd = (v, d = 0.9) => { snd.noise(d, { v: v * 0.12, f: 900, to: 1500, q: 0.6 }); snd.noise(d * 0.8, { v: v * 0.08, f: 500, to: 800, q: 1.4, at: 0.05 }); foule = Math.max(foule, v); };
  const honk = (at = 0) => { snd.tone(310, 0.13, { type: 'sawtooth', v: 0.07, to: 250, at }); snd.tone(420, 0.1, { type: 'square', v: 0.03, to: 330, at }); };

  function prep(n) {
    h = HILLS[n]; Object.assign(g, { phase: 'porte', n, lx: 0, x: -h.L, y: h.ramp(-h.L), v: 0, vx: 0, vy: 0, th: 0, om: 0, p: 0, dist: 0, tg: 9, sol: false, flow: 0, bell: 0, marks: [], t: 0, k: 1, flip: false, oie: false, items: plan[n].map(i => ({ ...i, y: null, hit: -1 })) });
    fin = Infinity; off = cr = crv = glSum = glN = bonus = tick = shown = jete = ballR = spin = foule = 0; issue = cause = conseil = ''; tard = 9; style = rebonds = tenu = vif = 0; tenue = 0.8; trail = []; lineK = pret = false; w.p.length = 0; msg = null;
    env.side(`${n + 1}/3`); cadre(1);
  }
  const partir = () => { g.phase = 'elan'; g.t = 0; g.v = 70; snd.noise(0.3, { v: 0.1, f: 900, to: 300 }); snd.tap(); w.burst(g.x + 10, g.y, h.top, 10, { sp: 130, r: 5, up: 40 }); };

  function envol() {                        // au bord : l'impulsion dépend de la précision du relâchement
    const s = h.sl(0), c = 1 / Math.hypot(1, s); g.phase = 'vol'; g.t = 0; g.x = 0; g.y = 0; g.vx = v0 = g.v * c; g.vy = g.v * s * c - P.base; g.h = 78; g.th = 14; g.om = 0; off = 0;
    if (g.p > 0) impulsion();
  }
  function impulsion() {
    g.vy -= P.saut * g.p; g.vx += P.elan * g.p; v0 = g.vx; crv = 9; sq = -0.35; off = 9; const top = g.p > 0.86; conseil = 'Relâche plus près du bord.';
    say(top ? 'Parfait !' : g.p > 0.5 ? 'Bien !' : 'Trop tôt !', top ? JAUNE : '#ffffff', top ? 36 : 26);
    snd.noise(0.45, { v: 0.12, f: 500, to: 2600 }); snd.tone(240, 0.35, { v: 0.13, to: 820 }); env.vib(top ? 30 : 14);
    w.burst(g.x, g.y, [h.top, h.deep], top ? 26 : 12, { sp: 260, r: 6, up: 60 });
    if (top) { snd.good(); fx.freeze(0.06); fx.shake(8); w.ring(g.x, g.y, JAUNE, 12, 130, 0.5, 14); crowd(0.5); }
  }
  const juge = x => { const d = -x - 8; return d <= 0 ? 1 : clamp(1 - d / P.win, 0.12, 1); };

  function elan(dt) {
    g.t += dt; if (g.hold) tenu += dt; const s = h.sl(g.x), c = 1 / Math.hypot(1, s), k = clamp(s / h.s0, 0, 1);
    g.v += (g.hold ? h.A * k : h.A * 0.42 * k - g.v * 0.22) * dt; g.v = Math.max(g.v, 90); g.x += g.v * c * dt; g.y = h.ramp(g.x);
    if ((tick += dt) > 0.075) { tick = 0; snd.noise(0.1, { v: 0.02 + g.v * 0.00009, f: 300 + g.v * 2.4, q: 0.7 }); w.burst(g.x - 14, g.y, h.top, g.hold ? 2 : 1, { sp: 60 + g.v * 0.2, r: 4, up: 40, life: 0.4 }); }
    if (g.x >= 0) envol();
  }
  function lacher() {                       // un seul relâchement compte dans la bande : le premier. Avant elle, il est gratuit
    if (g.phase === 'elan' && g.x > -P.win * 1.05) { if (!g.p) { g.p = juge(g.x); g.lx = g.x; crv = 5; snd.tone(420, 0.08, { type: 'triangle', v: 0.09, to: 700 }); } }
    else if (g.phase === 'vol' && !off && g.t < P.coyote + 0.02) { g.p = 1 - Math.max(0, g.t - 0.02) / P.coyote * 0.3; impulsion(); }
  }

  const lourd = t => 1 + Math.max(0, t - 4) / P.lourd;    // la gravité grandit avec le temps de vol : personne n'y passe la journée
  // Accélération verticale. L'air se raréfie en altitude (la pente reste à l'écran) et, couché, la vitesse de chute porte : un plongeon se rattrape.
  function tire(bell, flow, zone, haut, vy, t) {
    const l = P.lift * bell * (1 - P.serie + P.serie * flow) + (zone === 'haut' ? 0.32 * bell : 0);
    return P.g * (1 - l * (1 - P.rare * clamp((haut - P.plafond) / 600, 0, 1))) * lourd(t) - bell * P.porte * Math.max(0, vy - 170);
  }
  const vent = x => { for (const i of g.items) if (i.len && x > i.x && x < i.x + i.len) return i.k; return null; };
  function plane(X, points) {                       // hauteur où il serait en X s'il continuait de planer comme il plane
    const d = 1 / 30; let x = g.x, y = g.y, vx = g.vx, vy = g.vy, s = 0;
    while (x < X && s < 3) { s += d; const b = lerp(Math.min(g.bell, tenue), tenue, Math.min(1, s / 0.4)); vy += tire(b, Math.min(1, g.flow + s / 2.6), vent(x), sol(x) - y, vy, g.t + s) * d; vx *= 1 - lerp(P.freinD, P.freinH, b) * d; x += vx * d; y += vy * d; points?.push(x, y - 24); }
    return y - 24;
  }
  function vol(dt) {
    g.t += dt; const m = g.x / M; if (!off && g.t > P.coyote + 0.03) { off = 1; conseil = g.hold ? 'Relâche avant le bord.' : tenu > 0.3 ? 'Relâche plus près du bord.' : 'Maintiens pour accélérer.'; say(g.hold ? 'Trop tard !' : 'Oups…', '#ffffff', 26); }
    // Équilibre : maintenir couche, relâcher redresse, et plus on vole longtemps moins ça tient tout seul.
    const zone = vent(g.x);
    if (g.flip) { g.th += 400 * dt; g.om = 0; if (g.th >= 360) { g.th = 0; g.flip = false; } }
    else {
      const e = g.th - P.cible, inst = P.inst * clamp(g.t / 5, 0.25, 1.5);
      g.om += ((g.hold ? P.avant : -P.arriere) - g.om) * (1 - Math.exp(-dt / P.tau)) + (g.th > 38 ? clamp(e, -22, 40) * inst * 6 * dt : 0) + ((zone === 'avant' ? 420 : zone === 'haut' ? -240 : 0) + (g.oie ? 130 : 0)) * dt * clamp(g.th / 30, 0, 1);
      g.th += g.om * dt; if (g.th < 0) { g.th = 0; g.om = Math.max(0, g.om); }
      if (g.th > P.flip) { g.flip = true; cause = 'Relâche avant la zone rouge.'; say('Salto !', '#ffffff', 32); snd.tone(300, 0.7, { v: 0.12, to: 1100 }); env.vib(20); if (g.oie) { g.oie = false; honk(); w.burst(g.x, g.y - 50, '#ffffff', 12, { sp: 180, g: 60 }); } }
    }
    const d = Math.max(0, Math.abs(g.th - P.cible) - P.plat); g.bell = g.flip ? 0 : (1 - P.part) * Math.exp(-((d / P.large) ** 2)) + P.part * Math.exp(-((d / P.fine) ** 2)); const ecart = g.flip ? 99 : Math.abs(g.th - P.cible), dedans = ecart < P.coeur;
    if (g.th > 38 && !g.flip) tenue += (g.bell - tenue) * (1 - Math.exp(-dt / 0.8));
    g.flow = clamp(g.flow + (dedans ? dt / 2.6 : ecart < P.zone ? 0 : -dt / 0.7), 0, 1);     // le jaune fait monter l'élan, le vert le garde, ailleurs il se perd
    if (dedans && (swoosh += dt) > 0.36) { swoosh = 0; snd.note(2 + Math.round(g.flow * 11), { v: 0.05 + g.flow * 0.03, d: 0.18 }); }
    g.vy += tire(g.bell, g.flow, zone, g.h, g.vy, g.t) * dt;
    g.vx *= 1 - lerp(P.freinD, P.freinH, g.bell) * dt; g.x += g.vx * dt; g.y += g.vy * dt;
    if (!g.sol && (g.th > 38 || !proche)) { glSum += g.bell * dt; glN += dt; }     // se redresser pour un ballon ou un satellite ne coûte rien à la note de vol
    if ((tick += dt) > 0.11) { tick = 0; snd.noise(0.16, { v: 0.018 + g.bell * 0.03, f: 500 + g.vx + g.flow * 700, q: 0.6 }); }
    trail.push(g.x, g.y, g.flow); if (trail.length > 240) trail.splice(0, 3);
    g.h = sol(g.x) - g.y; const a = P.g * 0.7 * lourd(g.t), b = g.vy - g.vx * pente(g.x + g.vx * 0.3);     // temps avant le sol, s'il se redresse un peu
    g.tg = (-b + Math.sqrt(Math.max(0, b * b + 2 * a * g.h))) / a; const b0 = proche && g.items.find(i => i.k === 'ballon' && i.y !== null && i.hit < 0 && i.x > g.x);
    g.sol = g.t > 0.5 && g.tg < 0.85 && !(b0 && (b0.x - g.x) / g.vx < g.tg); if (g.sol && g.th > 40 && !g.flip) tard = g.tg;     // une consigne à la fois : le ballon passe avant le sol
    proche = false;
    for (const i of g.items) {
      if (i.len || i.x < g.x - 300) continue;
      if (i.y === null) {                   // un seul à la fois, annoncé au moins 1,35 s d'avance, par rapport au plané qu'il ferait sans rien changer
        const u = i.k === 'satellite' ? P.ecart : 1; if (g.t < 0.35 || i.x - g.x > P.vue * u * g.vx) break; i.x = Math.max(i.x, g.x + P.tot * u * g.vx);
        const y = plane(i.x), lim = sol(i.x) - 100; i.y = Math.min(y + i.off + (i.k === 'satellite' ? Math.max(0, g.vy) * P.chuteS - (lourd(g.t) - 1) * P.tard : Math.max(0, g.vy) * P.chute), lim); if (y + Math.min(i.off, 70) > lim) i.x = -1e6;     // trop près du sol : plus rien, il faut se poser
      }
      if (i.hit < 0) touche(i); else i.hit += dt;
      if (i.k === 'satellite' && i.hit < 0 && !i.vu && g.x > i.x) { i.vu = true; if (Math.abs(i.y - g.y + 24) < 230) { style += 10; g.flow = 1; g.vy *= P.souffle; g.vx = Math.max(g.vx, v0 * 0.9); say('Frôlé ! +10', JAUNE, 28); snd.note(10); snd.note(13, { at: 0.07 }); crowd(0.4); } }
      if (i.hit < 0 && i.x > g.x - 130) { proche = true; break; }
    }
    if (!lineK && m > ligne()) { lineK = true; crowd(0.8); [0, 1, 2, 3].forEach(q => snd.tone(1500 + (q % 2) * 380, 0.12, { v: 0.05, at: q * 0.08 })); w.burst(g.x, sol(g.x), [ROUGE, '#ffffff', JAUNE], 26, { sp: 340, up: 180 }); }
    if (m >= vif + 10) { vif = Math.floor(m / 10) * 10; env.score(g.total + vif); }
    if (g.h <= 0) poser();
  }
  const ligne = () => [55, 100, 150][g.n];
  const gros = () => clamp((0.75 / cam.z) ** 0.5, 1, 1.25);     // vus de loin, les obstacles gardent une taille lisible (dessin et contact ensemble)
  function touche(i) {
    const dx = i.x - g.x, dy = i.y + (i.k === 'ballon' ? -8 : 0) - (g.y - 24), r = (i.k === 'oies' ? 100 : i.k === 'ballon' ? 72 : 68) * gros(); if (dx * dx * (i.k === 'satellite' ? 2 : 1) + dy * dy > r * r) return; i.hit = 0;
    if (i.k === 'ballon') { g.vy = Math.min(g.vy, 0) * 0.4 - P.boing * (1 - 0.8 * clamp((g.h - 400) / 700, 0, 1)); g.vx = Math.max(g.vx, v0 * P.rend); g.flow = 1; rebonds++; sq = 0.45; [150, 300].forEach((f, q) => snd.tone(f, 0.28, { v: 0.16, to: 620, at: q * 0.05 })); snd.note(7 + rebonds * 2, { at: 0.08 }); w.ring(i.x, i.y - 20, '#ffffff', 20, 100, 0.4, 10); w.burst(g.x, g.y, [ROUGE, '#ffffff'], 12, { sp: 220 }); say('Boing !', '#ffffff', 28); env.vib(15); }
    else if (i.k === 'oies') { g.oie = true; honk(); honk(0.17); w.burst(g.x, g.y - 40, '#ffffff', 18, { sp: 220, g: 50, r: 5, life: 1 }); say('Dépose-la : +10', '#ffffff', 26); env.vib(15); sq = 0.3; }
    else { g.om += 230; g.vx *= P.chocX; g.vy = Math.max(g.vy, 0) + P.chocY; g.flow = 0; cause ||= 'Passe sous les satellites.'; fx.shake(9); fx.freeze(0.05); snd.thud(0.3); snd.tone(900, 0.3, { type: 'square', v: 0.04, to: 300 }); w.burst(i.x, i.y, [JAUNE, '#ffffff', '#4f7bff'], 18, { sp: 300 }); say('Bonk !', '#ffffff', 32); env.vib([20, 30, 20]); sq = 0.4; }
  }

  function poser() {
    const a = g.flip ? 180 : Math.max(0, g.th + Math.min(0, g.om) * 0.09), d = g.x / M;      // un redressement en cours vaut comme s'il était fini 90 ms plus tard
    issue = a <= 14 ? 'parfait' : a <= 34 ? 'bien' : a <= 58 ? 'limite' : 'boule';
    const vus = g.items.filter(i => i.k !== 'oies' && !i.len && i.y !== null && i.x > 0 && (i.hit >= 0 || i.x < g.x)), rates = vus.filter(i => (i.k === 'ballon') === (i.hit < 0)), lu = vus.length ? 1 - rates.length / vus.length : 1;     // ballons attrapés et satellites évités
    const q = glSum / Math.max(0.3, glN), plane = q > 0.15, tenir = clamp(q ** 0.7 * 1.07, 0, 1), cran = plane ? clamp((0.62 - tard) / 0.32, 0, 1) : 0;    // du cran : être resté couché jusqu'au dernier moment
    if (a <= 14 && !plane) issue = 'bien';      // rester droit du début à la fin n'est pas un exploit
    if (g.oie && issue !== 'boule') style += 10; if (issue === 'boule') style = 0;
    bonus = style + d * (a <= 14 ? (plane ? 0.08 + 0.22 * cran : 0) : a <= 34 ? 0.05 : a <= 58 ? lerp(0, -0.12, (a - 34) / 24) : -0.3);
    g.marks = [Math.round(g.p * 10), Math.round(tenir * (0.5 + 0.5 * lu) * 10), a <= 14 ? plane ? 8 + Math.round(cran * 2) : 6 : Math.round(clamp(1 - (a - 6) / 60, 0, 1) * 8)];
    const bas = g.marks.indexOf(Math.min(...g.marks)); cause = g.marks[bas] > 9 ? '' : [conseil, plane ? cause || (0.5 * (1 - lu) > 1 - tenir ? rates[0].k === 'ballon' ? 'Tombe sur les ballons.' : 'Passe sous les satellites.' : 'Garde la tête dans le jaune.') : 'Maintiens en vol pour planer.', a > 14 ? 'Redresse-toi plus tôt.' : 'Ose te redresser plus tard.'][bas];
    g.dist = Math.max(1, Math.round(d)); bonus = Math.round(bonus); g.total += Math.max(1, g.dist + bonus); g.sauts.push({ d: g.dist, b: bonus, a: Math.round(a), marks: g.marks, t: +g.t.toFixed(2) }); env.score(g.total);
    g.y = sol(g.x); g.phase = 'glisse'; g.t = 0; g.k = 1; x0 = g.x; fin = Math.max(wx(view.x1) + 30, g.x + 330); stop = fin + 400; T = (issue === 'boule' ? 2.1 : 1.8) * (g.n < 2 ? 0.64 : 1); g.h = 0;
    sq = issue === 'boule' ? 0.7 : 0.5; msg = null; const pf = issue === 'parfait', ose = pf && cran > 0.7; if (pf) env.feat?.();
    snd.noise(0.35, { v: 0.16, f: 1800, to: 400 }); snd.thud(pf ? 0.18 : 0.32); fx.shake(pf ? 5 : issue === 'boule' ? 12 : 7); env.vib(pf ? 25 : 45);
    w.burst(g.x, g.y, [h.top, h.snow], 30, { sp: 330, r: 7, up: 130 });
    if (pf) { fx.freeze(0.07); snd.good(); w.ring(g.x, g.y, JAUNE, 14, 150, 0.5, 14); say(ose ? 'Culotté !' : 'Posé droit !', JAUNE, ose ? 38 : 30); crowd(ose ? 1 : 0.6, 1.4); if (ose) { snd.note(12, { at: 0.2 }); w.ring(g.x, g.y, '#ffffff', 10, 220, 0.6, 10); } }
    else if (issue === 'boule') { ballR = 20; say('Tonneau !', '#ffffff', 34); snd.tone(520, 0.9, { v: 0.12, to: 110 }); if (g.oie) { g.oie = false; honk(); } }
    else say(issue === 'limite' ? 'Ouh là…' : 'Posé !', '#ffffff', 28), crowd(plane ? 0.5 : 0.2);
  }
  function glisse(dt) {
    g.t += dt; const u = clamp(g.t / T, 0, 1), px = g.x; g.x = lerp(x0, stop, 1 - (1 - u) ** 1.9); g.y = sol(g.x); const v = (g.x - px) / dt; g.v = v;
    if (issue === 'boule') { ballR = lerp(20, 50, u); spin += v / ballR * dt; }
    if ((tick += dt) > 0.05 && v > 40) { tick = 0; w.burst(g.x - 16, g.y, h.top, issue === 'boule' ? 4 : 2, { sp: 60 + v * 0.18, r: 6, up: 70, life: 0.5 }); snd.noise(0.08, { v: 0.02 + v * 0.00006, f: 400 + v }); if (issue === 'boule' && Math.random() < 0.3) snd.thud(0.12); }
    if (u >= 1) {
      g.phase = 'juge'; g.t = 0;
      if (issue === 'boule') { w.burst(g.x, g.y - 40, [h.top, h.snow], 34, { sp: 320, r: 9, up: 80 }); snd.thud(0.3); snd.pop(3); sq = 0.6; fx.shake(8); }
      if (issue === 'limite') { w.burst(g.x + 34, g.y - 40, [h.top, h.snow, '#ff8a2b'], 40, { sp: 360, r: 9, up: 120 }); snd.thud(0.34); fx.shake(8); sq = 0.6; }
      if (g.n === 2) env.end(2.1);
    }
  }
  const quand = i => g.n < 2 ? 0.12 + i * 0.17 : 0.2 + i * 0.26;     // rythme des pancartes, cérémonie complète au dernier saut
  function notes(dt) {
    const t0 = g.t; g.t += dt; const hit = s => t0 < s && g.t >= s;
    for (let i = 0; i < 3; i++) if (hit(quand(i))) { shown = i + 1; const n = g.marks[i]; n > 4 ? snd.note(n + i) : snd.tone(200 - i * 20, 0.2, { type: 'sawtooth', v: 0.06, to: 120 }); snd.tap(); env.vib(8); }
    if (hit(quand(3))) {
      const s = g.marks[0] + g.marks[1] + g.marks[2];
      if (s >= 24) { crowd(1, 1.6); conf = 1.2; s === 30 ? snd.win() : snd.good();  } else if (s >= 14) crowd(0.5); else [0, 1, 2].forEach(q => snd.tone(233 - q * 20, 0.24, { type: 'triangle', v: 0.1, at: q * 0.2, to: 222 - q * 24 }));
      if (g.oie) honk(0.3);
    }
    if (hit(quand(3) + 0.35) && g.marks[0] + g.marks[1] + g.marks[2] === 30) { jete = 0.01; snd.noise(0.4, { v: 0.1, f: 700, to: 2600 }); }      // vexé, Octave jette ses pancartes
    if (g.n < 2 && g.t > 1.7) rideau();
  }
  const rideau = () => { g.phase = 'rideau'; rid = 0; snd.noise(0.6, { v: 0.1, f: 400, to: 2200 }); };

  // Cadrage : (hx, hy) = place de Pépin à l'écran, z = zoom.
  function cadre(k) {
    const m = 360; let hx, hy, z;
    if (g.phase === 'porte' || g.phase === 'elan' || !g.marks.length && g.phase === 'rideau') { z = clamp(292 / (-g.x + 60), 0.4, 1.05); hx = 64; hy = m + 10 + g.y * z * 0.5; }
    else if (g.phase === 'vol') { z = clamp(410 / (g.h + 130), 0.3, 0.88); hx = 118; hy = Math.max(view.y0 + 280, 425 - g.h * z * 0.5); }
    else if (g.phase === 'glisse') { z = 0.86; hx = lerp(125, 86, clamp(g.t / T, 0, 1)); hy = 440; }
    else { const last = g.n === 2 && g.t > 1.2, court = view.y1 < 770;   // la fiche de résultat couvre le bas : l'arrivée remonte à la fin
      z = !last ? 0.98 : court ? 0.72 : clamp((view.y1 - 330) / 440, 0.84, 0.95); hx = 86; hy = !last ? clamp(view.y1 - 238, 470, 555) : court ? 272 : clamp(view.y1 - 400, 310, 395); }
    cam.z += (z - cam.z) * k; cam.hx += (hx - cam.hx) * k; cam.hy += (hy - cam.hy) * k;
  }
  const wx = s => (s - cam.hx) / cam.z + g.x, wy = s => (s - cam.hy) / cam.z + g.y, sx = x => (x - g.x) * cam.z + cam.hx, sy = y => (y - g.y) * cam.z + cam.hy;

  function update(dt) {
    w.update(dt); if (msg && (msg.t += dt) > 1) msg = null; sqv += (-sq * 420 - sqv * 16) * dt; sq += sqv * dt; foule = Math.max(0, foule - dt * 0.45);
    const want = (g.phase === 'elan' || g.phase === 'porte') && g.hold ? 1 : 0; crv += ((want - cr) * 260 - crv * 24) * dt; cr += crv * dt;
    if (conf > 0) { conf -= dt; if (Math.random() < dt * 26) w.burst(g.x + 60 + (Math.random() - 0.5) * 380, g.y - 420, [JAUNE, ROUGE, '#ffffff', VERT, '#4f7bff'], 4, { sp: 90, g: 190, r: 5, life: 1.9 }); }
    if (jete) jete += dt;
    if (g.phase === 'porte') { g.t += dt; if (g.t > 4) partir(); else if ((g.hold || pret) && g.t > 0.12) partir(); }
    else if (g.phase === 'elan') { g.k = g.x > -P.win ? g.n ? P.lent : P.lent * 0.8 : 1; elan(dt * g.k); }          // le temps se retient au bord : la fenêtre se voit et se joue
    else if (g.phase === 'vol') {
      if (g.n === 0 && !appris && g.sol && g.th > 18 && g.hold) appris = 1; if (appris === 1 && !g.hold) appris = 2;
      g.k = appris === 1 ? 0.35 : 1; vol(dt * g.k);
    } else if (g.phase === 'glisse') glisse(dt);
    else if (g.phase === 'juge') notes(dt);
    else if (g.phase === 'rideau') { const a = rid; rid += dt / 0.7; if (a < 0.5 && rid >= 0.5) { prep(g.n + 1); g.phase = 'rideau'; } if (rid >= 1) { g.phase = 'porte'; g.t = 0; rid = 0; } }
    cadre(1 - Math.exp(-dt * (g.phase === 'vol' ? 3.2 : g.phase === 'elan' ? 5 : 4)));
  }
  function down() { g.hold = true; pret = g.phase === 'porte'; if (g.phase === 'juge' && g.n < 2 && g.t > 0.5) rideau(); else if (g.phase === 'porte' || g.phase === 'elan') snd.tone(300, 0.07, { type: 'triangle', v: 0.07, to: 200 }); }
  function up() { if (!g.hold) return; g.hold = false; lacher(); }

  prep(0);
  /* ---------- Dessin ---------- */
  let S = null;                             // sprites, créés à la première image
  const lutins = ['#ff5d73', '#ffd23f', '#3ad6a0', '#4f7bff', '#ff9a3f'];
  function sprites() {
    const pin = (col, k = 1) => sprite(120 * k, c => {     // k : les sapins du fond, plus petits, n'ont pas besoin de toute la finesse
      c.scale(k, k);
      rr(c, dark(col, 0.45), 54, 92, 12, 20, 4); ov(c, 64, 111, 26, 5, 'rgba(20,10,46,.18)');
      for (const [y, r, q] of [[98, 34, 40], [74, 28, 36], [50, 21, 34]]) { poly(c, dark(col, 0.2), 60 - r, y, 60, y - q, 60 + r, y); poly(c, col, 60 - r, y, 60, y - q, 60 + r * 0.25, y); poly(c, '#ffffff', 60 - r * 0.42, y - q * 0.58, 60, y - q - 3, 60 + r * 0.42, y - q * 0.58, 60 + r * 0.14, y - q * 0.44, 60 - r * 0.1, y - q * 0.62); }
    });
    const fan = col => sprite(48, c => {
      rr(c, dark(col, 0.22), 9, 14, 30, 34, 14); rr(c, col, 9, 14, 24, 34, 12); ov(c, 24, 25, 11, 9, '#ffe9d6'); ov(c, 20, 25, 2, 2.8, INK); ov(c, 28, 25, 2, 2.8, INK); rr(c, light(col, 0.55), 11, 11, 26, 7, 3.5); ov(c, 24, 8, 5, 5, '#ffffff');
    });
    S = { pins: HILLS.map(z => pin(z.pin)), loin: HILLS.map(z => pin(dark(z.mid, 0.14), 0.5)), fans: lutins.map(fan) };
  }
  const saute = (i, t) => foule > 0.05 ? -Math.abs(Math.sin(t * 9 + i * 1.7)) * 15 * Math.min(1, foule * 1.4) : -Math.abs(Math.sin(t * 1.7 + i * 2.1)) * 1.5;

  function ciel2(c, t) {
    const X = view.x1 - view.x0 + 40, Y = view.y1 - view.y0 + 40, nuit = g.n === 2; c.fillStyle = h.sky; c.fillRect(view.x0 - 20, view.y0 - 20, X, Y);
    c.fillStyle = light(h.sky, nuit ? 0.75 : 0.5); for (let i = 0; i < (nuit ? 60 : 26); i++) { c.beginPath(); c.arc(view.x0 + mod(hash(i) * X - g.x * 0.006, X), view.y0 + hash(i + 99) * 430, (1 + hash(i * 3) * 1.6) * (0.8 + 0.3 * Math.sin(t * 2 + i)), 0, TAU); c.fill(); }
    if (nuit) for (let k = 0; k < 3; k++) { c.fillStyle = ['rgba(58,214,160,.32)', 'rgba(95,240,210,.24)', 'rgba(176,123,255,.3)'][k]; c.beginPath(); for (let x = view.x0 - 20; x <= view.x1 + 20; x += 12) c.lineTo(x, 150 + k * 44 + Math.sin(x * 0.012 + t * 0.35 + k * 2) * 26); for (let x = view.x1 + 20; x >= view.x0 - 20; x -= 12) c.lineTo(x, 210 + k * 44 + Math.sin(x * 0.015 + t * 0.5 + k) * 30); c.fill(); }
    const px = 318 - g.x * 0.012, py = 205, a = light(h.sky, nuit ? 0.82 : 0.42), b = light(h.sky, nuit ? 0.6 : 0.26);     // géante rayée
    ov(c, px, py, 70, 70, b); c.save(); c.beginPath(); c.arc(px, py, 70, 0, TAU); c.clip(); ov(c, px - 10, py - 9, 68, 68, a); for (const [y, q] of [[-34, 9], [-6, 14], [28, 10]]) { c.save(); c.translate(px, py + y); c.rotate(-0.16); rr(c, b, -80, -q / 2, 160, q, q / 2); c.restore(); } ov(c, px + 18, py + 12, 12, 7, a); c.restore();
    for (let i = 0; i < 5; i++) { const s = 0.6 + hash(i + 7) * 0.5, x = view.x0 - 90 + mod(hash(i + 20) * 700 - g.x * 0.05 * s - t * 4, X + 160), y = 130 + hash(i + 31) * 230; for (const [col, d] of [[light(h.sky, 0.14), 7], [light(h.sky, nuit ? 0.24 : 0.36), 0]]) { c.fillStyle = col; c.beginPath(); c.roundRect(x - 70 * s, y - 15 * s + d * s, 140 * s, 30 * s, 15 * s); c.arc(x - 20 * s, y - 15 * s + d * s, 28 * s, 0, TAU); c.arc(x + 24 * s, y - 11 * s + d * s, 21 * s, 0, TAU); c.fill(); } }
  }
  // Petites planètes : le décor tourne sous Pépin au lieu de défiler.
  function rondes(c, t) {
    const lift = clamp((g.phase === 'vol' ? g.h : 80) * 0.06, 0, 40);
    const disque = (R, y, pas, vit, f) => { const a0 = g.x * vit, n0 = Math.ceil((a0 - 0.55) / pas), n1 = Math.floor((a0 + 0.55) / pas); for (let i = n0; i <= n1; i++) { c.save(); c.translate(200, y + R); c.rotate(i * pas - a0); c.translate(0, -R); f(i, hash(i + R)); c.restore(); } };
    const y1 = 385 + lift, y2 = 480 + lift * 1.6; let R = 560;
    disque(R, y1, 0.15, 0.00012, (i, q) => { const a = 70 + q * 60, b = 90 + q * 110; poly(c, dark(h.far, 0.1), -a, 30, 0, -b, a, 30); poly(c, h.far, -a, 30, 0, -b, a * 0.2, 30); poly(c, light(h.far, 0.5), -a * 0.3, -b * 0.66, 0, -b, a * 0.3, -b * 0.66, a * 0.1, -b * 0.56, -a * 0.06, -b * 0.7, -a * 0.18, -b * 0.55); });
    ov(c, 200, y1 + R, R, R, h.far); ov(c, 110, y1 + 60, 34, 9, light(h.far, 0.14)); ov(c, 290, y1 + 90, 48, 11, light(h.far, 0.14));
    R = 760;
    disque(R, y2, 0.052, 0.00028, (i, q) => {
      if (q < 0.7) { const s = 60 + q * 60; c.drawImage(S.loin[g.n], -s / 2, -s + 6, s, s); }
      else { rr(c, light(h.mid, 0.2), -19, -24, 38, 30, 3); poly(c, light(h.mid, 0.75), -27, -22, 0, -44, 27, -22); rr(c, JAUNE, -10, -16, 8, 9, 2); rr(c, JAUNE, 4, -16, 8, 9, 2); }
    });
    ov(c, 200, y2 + R, R, R, h.mid);
    disque(R, y2, 0.09, 0.00028, (i, q) => { const l = light(h.mid, 0.1); for (const [d, w1] of [[70, 40], [150, 62], [250, 80]]) { const v = hash(i * 5 + d); if (v > 0.45) rr(c, l, v * 50 - 40, d + q * 40, w1 * v, 9, 4.5); else if (v < 0.2) { const z = 40 + d * 0.22; c.drawImage(S.loin[g.n], -z / 2 + v * 90, d + q * 30 - z * 0.9, z, z); } } });
    const cable = x => y2 - 92 + (x - 200) ** 2 * 0.0006; c.strokeStyle = light(h.mid, 0.4); c.lineWidth = 2; c.beginPath(); for (let x = view.x0; x <= view.x1 + 20; x += 20) c.lineTo(x, cable(x)); c.stroke();
    for (let i = 0; i < 3; i++) { const x = view.x0 - 30 + mod(i * 170 + t * 16 - g.x * 0.12, 510), y = cable(x), col = lutins[i + 1]; line(c, light(h.mid, 0.4), 3, x, y, x, y + 14); rr(c, dark(col, 0.25), x - 13, y + 13, 26, 21, 6); rr(c, col, x - 13, y + 13, 20, 21, 6); rr(c, light(h.sky, 0.75), x - 9, y + 17, 18, 7, 2); }
  }

  function neige(c, t) {                    // le flanc de la montagne, vu un peu de trois quarts : plus bas = plus proche
    const a = wx(view.x0) - 40, b = wx(view.x1) + 40, bas = wy(view.y1) + 60, pas = 13 / cam.z;
    const bord = (d, o) => { c.beginPath(); c.moveTo(a, bas); for (let x = a; x <= b + pas; x += pas) c.lineTo(x, sol(x) + d + (o ? Math.sin(x * 0.006 + o) * o * 12 : 0)); c.lineTo(b + pas, bas); c.closePath(); };
    c.fillStyle = h.snow; bord(0, 0); c.fill(); c.fillStyle = light(h.deep, 0.34); bord(250, 2); c.fill(); c.fillStyle = h.deep; bord(560, 3); c.fill();
    c.strokeStyle = h.top; c.lineWidth = 26; c.lineJoin = 'round'; c.beginPath(); for (let x = a; x <= b + pas; x += pas) c.lineTo(x, sol(x) + 12); c.stroke();
    c.strokeStyle = h.deep; c.lineWidth = 3; for (const d of [9, 17]) { c.beginPath(); for (let x = Math.max(60, a); x <= b + pas; x += pas) c.lineTo(x, sol(x) + d); c.stroke(); }     // traces de skis
    const K = ligne() * M; if (K > a - 200 && K < b) { const s = pente(K); c.save(); c.translate(K, sol(K)); c.fillStyle = ROUGE; c.beginPath(); c.moveTo(-7, -2); c.lineTo(9, 9 * s); c.lineTo(-51, 230); c.lineTo(-75, 226); c.closePath(); c.fill(); drapeau(c, 0, 0, ROUGE, t); c.restore(); }
    for (let m = 25; m * M < b; m += 25) { const x = m * M; if (x < a - 60 || x > fin) continue; const k = 1 / cam.z; c.save(); c.translate(x, sol(x) + 40 + 20 * k); c.rotate(Math.atan(pente(x))); rr(c, dark(h.pin, 0.1), -30 * k, -15 * k, 60 * k, 30 * k, 9 * k); label(c, nf(m), 0, 1.5 * k, 17 * k, '#ffffff', null); c.restore(); }
    for (let r = 0; r < 3; r++) {
      const e = [130, 190, 260][r]; for (let i = Math.floor(a / e) - 1; i * e < b + 100; i++) {
        const q = hash(i * 3 + r * 41), v = hash(i * 7 + r * 17 + 5), x = i * e + q * e * 0.7, y = sol(x) + [105, 270, 520][r] + v * [60, 130, 200][r], s = [0.8, 1.35, 2][r]; if (y > bas) continue;
        if (r && v < 0.62) { const z = 105 * s; c.drawImage(S.pins[g.n], x - z / 2, y - z * 0.94, z, z); }
        else if (q < 0.5) { c.strokeStyle = r === 0 ? h.deep : light(h.deep, 0.6); c.lineWidth = 7 * s; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, 26 * s, Math.PI * 1.2, Math.PI * 1.75); c.stroke(); }
        else if (v > 0.86 && r) { ov(c, x + 5, y + 2, 46 * s, 9 * s, 'rgba(20,10,46,.12)'); c.fillStyle = light(h.deep, 0.5); c.beginPath(); c.arc(x, y, 38 * s, Math.PI, TAU); c.fill(); c.fillStyle = h.top; c.beginPath(); c.arc(x - 5 * s, y, 32 * s, Math.PI, TAU); c.fill(); ov(c, x + 14 * s, y - 6 * s, 9 * s, 12 * s, dark(h.pin, 0.35)); }
        else { ov(c, x, y, 17 * s, 9 * s, dark(h.deep, 0.16)); ov(c, x - 3 * s, y - 4 * s, 14 * s, 7 * s, h.top); }
      }
    }
  }
  function drapeau(c, x, y, col, t, hh = 84) { line(c, INK, 8, x, y + 4, x, y - hh); line(c, '#ffffff', 4, x, y + 4, x, y - hh); const v = Math.sin(t * 6 + x) * 4; poly(c, dark(col, 0.25), x + 2, y - hh, x + 46, y - hh + 14 + v, x + 2, y - hh + 30); poly(c, col, x + 2, y - hh, x + 46, y - hh + 14 + v, x + 2, y - hh + 15); }
  function crete(c, t) {                    // plantés derrière la ligne de réception : sapins et supporteurs
    const a = wx(view.x0) - 80, b = Math.min(wx(view.x1) + 80, fin - 40);
    for (let i = Math.floor(a / 74); i * 74 < b; i++) {
      const q = hash(i + 300), x = i * 74 + q * 40, y = sol(x) + 8; if (Math.abs(x - ligne() * M) < 70 || i === 0 || i === 1) continue;
      if (q < 0.5) { const z = 90 + q * 90; c.drawImage(S.pins[g.n], x - z / 2, y - z * 0.9, z, z); }
      else if (q < 0.8) for (let k = 0; k < 3; k++) { const X = x + k * 27 - 20; c.drawImage(S.fans[mod(i + k, 5)], X - 21, sol(X) - 34 + saute(i * 3 + k, t) * (Math.abs(X - g.x) < 500 ? 1 : 0.3), 42, 42); }
      else drapeau(c, x, y, lutins[mod(i, 5)], t, 60);
    }
  }
  function tremplin(c, t) {
    const L = h.L, top = -L - 78, col = h.deck, os = dark(col, 0.42), Y = x => h.ramp(Math.max(-L, x));
    const pieds = []; for (let x = -26; x > top + 20; x -= 104) pieds.push(x); pieds.push(top + 26);
    pieds.forEach((x, i) => { const y = Y(x) + 16, s = sol(x) + 12; line(c, os, 13, x, y, x, s); if (i) { const p = pieds[i - 1], n = Math.max(1, Math.round((s - y) / 130)); for (let k = 0; k < n; k++) { const u = k / n, v = (k + 1) / n, f = (q, w) => lerp(Y(q) + 16, sol(q) + 12, w); line(c, dark(col, 0.3), 6, x, f(x, u), p, f(p, v)); line(c, dark(col, 0.3), 6, p, f(p, u), x, f(x, v)); line(c, os, 7, x, f(x, u), p, f(p, u)); } } });
    const trace = (o, w0, cc, x0 = top, x1 = 0) => { c.strokeStyle = cc; c.lineWidth = w0; c.lineCap = 'butt'; c.lineJoin = 'round'; c.beginPath(); for (let x = x0; x < x1; x += 10) c.lineTo(x, Y(x) + o); c.lineTo(x1, Y(x1) + o); c.stroke(); };
    trace(23, 28, dark(col, 0.28)); trace(17, 18, col); trace(5, 12, h.top); trace(3, 2.5, h.deep);
    const e = 1 / cam.z ** 0.5, hot = g.phase === 'elan' && g.x > -P.win;      // la fenêtre de saut, même langage que l'arc en vol
    trace(6, 25 * e, INK, -P.win - 5, 4); trace(6, 15 * e, VERT, -P.win, 0); trace(6, 15 * e, JAUNE, -30, 0);
    for (let i = 0; i < 3; i++) { const x = -P.win + 22 + i * 33, u = mod(t * 1.8 - i * 0.33, 1); c.globalAlpha = 0.4 + 0.6 * u; line(c, INK, 5, x - 5, Y(x) - 0.5, x + 3, Y(x) + 6, x - 5, Y(x) + 12.5); } c.globalAlpha = 1;
    if (g.lx) { ov(c, g.lx, Y(g.lx) + 6, 13 * e, 13 * e, INK); ov(c, g.lx, Y(g.lx) + 6, 9 * e, 9 * e, '#ffffff'); }      // là où tu as relâché
    drapeau(c, -4, 30, hot ? JAUNE : col, t, 0);
    const y = Y(-L); rr(c, dark('#7b6be0', 0.3), top - 26, y - 112, 72, 116, 8); rr(c, '#7b6be0', top - 26, y - 112, 52, 116, 8); rr(c, dark('#7b6be0', 0.6), top + 2, y - 66, 30, 68, [15, 15, 0, 0]); poly(c, dark(h.top, 0.12), top - 44, y - 104, top + 10, y - 154, top + 62, y - 104); poly(c, h.top, top - 44, y - 110, top + 10, y - 158, top + 62, y - 110);
    const go = g.phase === 'elan' || g.x > -L; line(c, INK, 8, top + 66, y + 2, top + 66, y - 74); rr(c, INK, top + 53, y - 118, 26, 48, 10); ov(c, top + 66, y - 105, 8, 8, go ? '#4a2d55' : ROUGE); ov(c, top + 66, y - 83, 8, 8, go ? VERT : '#2d4a55');
  }

  function arrivee(c, t) {
    if (fin === Infinity) return; const y = sol(stop) + 6, X = stop + 20;
    for (let r = 2; r >= 0; r--) { const yy = y - 42 - r * 44, l = 470 - r * 24; for (let k = 0; k < 15 - r; k++) { const i = k + r * 20; c.drawImage(S.fans[(i * 7 + r) % 5], X - l / 2 + 8 + k * 31, yy - 40 + saute(i, t), 46, 46); if (foule > 0.5 && i % 4 === 0) { const v = Math.sin(t * 11 + i) * 9; poly(c, lutins[(i + 2) % 5], X - l / 2 + 26 + k * 31, yy - 62 + saute(i, t), X - l / 2 + 48 + k * 31 + v, yy - 72 + saute(i, t), X - l / 2 + 44 + k * 31 + v, yy - 50 + saute(i, t)); } } rr(c, dark(h.deck, 0.3), X - l / 2, yy, l, 48, 6); rr(c, r % 2 ? light(h.deck, 0.2) : h.deck, X - l / 2, yy, l, 36, 6); }
    for (const q of [-250, 262]) drapeau(c, X + q, y, lutins[q > 0 ? 2 : 1], t, 210);
    if (issue !== 'boule' && !(issue === 'limite' && g.phase !== 'glisse')) bonhomme(c, stop + 78, y, t);
    else if (issue === 'limite') { ov(c, stop + 72, y - 2, 40, 13, h.snow); ov(c, stop + 66, y - 8, 28, 12, h.top); }
    jury(c, stop + 196, y, t);
  }
  function bonhomme(c, x, y, t) {
    const b = Math.sin(t * 2) * 0.03; c.save(); c.translate(x, y); c.rotate(b); for (const [q, r] of [[-20, 24], [-52, 17]]) { ov(c, 1.5, q, r, r, dark(h.deep, 0.14)); ov(c, -1.5, q - 1.5, r - 2, r - 2, '#ffffff'); }
    line(c, '#7a4a2a', 4, -15, -54, -30, -66 + Math.sin(t * 5) * 4); line(c, '#7a4a2a', 4, 15, -54, 30, -64); ov(c, -6, -57, 2.4, 3, INK); ov(c, 5, -57, 2.4, 3, INK); poly(c, '#ff8a2b', -2, -53, 14, -49, -2, -47); ov(c, -1, -26, 2.6, 2.6, INK); ov(c, -1, -14, 2.6, 2.6, INK); chapeau(c, 0, -67); c.restore();
  }
  const chapeau = (c, x, y) => { rr(c, INK, x - 17, y - 2, 34, 6, 3); rr(c, INK, x - 11, y - 20, 22, 20, 3); rr(c, ROUGE, x - 11, y - 7, 22, 5, 0); };
  function jury(c, x, y, t) {
    const on = g.phase === 'juge' || g.phase === 'rideau', s = g.marks.reduce((a, b) => a + b, 0), fini = on && shown === 3 && g.t > quand(3), fl = jete ? jete * 420 : 0;
    const place = [[-64, -104], [0, -132], [64, -104]], arm = { 0: 0, 1: 1, 3: 2 };
    c.save(); c.translate(x, y - 74); octave(c, { t, mood: fini ? s >= 22 ? 'effort' : s < 14 ? 'content' : 'grogne' : 'grogne', look: -1, arms: i => { const k = arm[i]; if (k === undefined || !on || k >= shown) return null; return [place[k][0], place[k][1] + 34 + (jete ? Math.sin(t * 20 + k) * 8 : 0)]; } }); c.restore();
    rr(c, dark('#7b6be0', 0.35), x - 66, y - 46, 132, 50, 10); rr(c, '#7b6be0', x - 66, y - 46, 132, 38, 10); rr(c, light('#7b6be0', 0.3), x - 72, y - 52, 144, 13, 6); label(c, 'JURY', x, y - 24, 19, '#ffffff', null);
    if (on) for (let k = 0; k < shown; k++) {
      const u = clamp((g.phase === 'rideau' ? 9 : g.t - quand(k)) / 0.18, 0, 1), n = g.marks[k]; c.save(); c.translate(x + place[k][0] + fl * (k - 1) * 0.5, y - 74 + place[k][1] - fl * 1.6 + jete * jete * 160); c.rotate((k - 1) * 0.09 + jete * 7 * (k - 0.6)); c.scale(back(u), back(u));
      rr(c, INK, -33, -38, 66, 78, 12); rr(c, n >= 9 ? JAUNE : n >= 5 ? '#ffffff' : '#ffb3c0', -29, -34, 58, 70, 9); label(c, n, 0, 10, 36, INK, null); label(c, ['Envol', 'Vol', 'Pose'][k], 0, -21, 13, INK, null); c.restore();
    }
  }

  function oie(c, t, ph, vole) {            // oie de l'espace, avec son bocal ; regarde à droite
    const f = vole ? Math.sin(t * 11 + ph) : Math.sin(t * 16) * 0.25;
    if (vole) poly(c, '#c9d2f0', -4, -2, -22, -20 * f - 4, 8, 0);
    ov(c, -2, 0, 19, 11, '#dfe5fa'); ov(c, -3, -2, 17, 9, '#ffffff'); poly(c, '#ffffff', -16, -3, -30, -9, -16, 4); line(c, '#ffffff', 7, 11, -3, 18, -13, 22, -17); ov(c, 24, -19, 6.5, 6, '#ffffff'); poly(c, '#ff8a2b', 29, -21, 39, -18, 29, -15.5); ov(c, 25, -20.5, 1.6, 2, INK);
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.4; c.beginPath(); c.arc(26, -19, 14, 0, TAU); c.stroke();
    if (vole) { poly(c, '#eef1ff', -8, -3, -18, -30 * f - 6, 10, -2); } else { line(c, '#ff8a2b', 3.5, -5, 9, -5, 15); line(c, '#ff8a2b', 3.5, 4, 9, 4, 15); ov(c, -4, -1, 12, 6, '#dfe5fa', 0.2); }
  }
  function chose(c, i, t, seul) {
    if (i.y === null) return; c.save(); const u = i.hit;
    if (i.k === 'ballon') {
      const s = u >= 0 ? Math.exp(-u * 5) * Math.cos(u * 24) : 0; c.translate(i.x, i.y + Math.sin(t * 1.5 + i.ph) * 5 + (u > 0 ? Math.min(u, 1) * 40 : 0)); c.scale(gros(), gros()); c.scale(1.15 + s * 0.25, 1.15 - s * 0.35);
      line(c, INK, 2.5, -22, 34, -11, 62); line(c, INK, 2.5, 22, 34, 11, 62); rr(c, '#a8623a', -14, 60, 28, 20, 5); rr(c, '#c98a4a', -14, 60, 20, 16, 5);
      c.beginPath(); c.moveTo(-14, 46); c.bezierCurveTo(-34, 30, -50, 14, -50, -8); c.arc(0, -8, 50, Math.PI, 0); c.bezierCurveTo(50, 14, 34, 30, 14, 46); c.closePath(); c.fillStyle = ROUGE; c.fill(); c.save(); c.clip(); for (const q of [-1, 1]) { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(q * 27, 0, 10, 66, q * 0.05, 0, TAU); c.fill(); } c.fillStyle = 'rgba(20,10,46,.16)'; c.beginPath(); c.rect(-60, -70, 130, 130); c.ellipse(-9, -14, 50, 54, 0, 0, TAU, true); c.fill(); c.restore();
      for (const q of [-9, 9]) { c.strokeStyle = INK; c.lineWidth = 3.4; c.beginPath(); c.arc(q, u >= 0 ? -2 : -6, 4.5, u >= 0 ? Math.PI : 0, u >= 0 ? TAU : Math.PI); c.stroke(); } ov(c, 0, 9, 5, u >= 0 ? 6 : 2.5, INK);
    } else if (i.k === 'oies') {
      for (let k = 0; k < 7; k++) { if (seul ? k !== 3 : u >= 0 && k === 3) continue; const r = Math.abs(k - 3), dir = k < 3 ? -1 : 1; c.save(); c.translate(i.x - r * 38 + 26 + Math.max(0, u) * 120, i.y + dir * r * 26 + Math.sin(t * 3 + k) * 5 - Math.max(0, u) * dir * r * 36 - Math.max(0, u) * 60); c.scale(1.15, 1.15); oie(c, t, k, true); c.restore(); }
    } else {
      c.translate(i.x, i.y + (u > 0 ? u * u * 420 : Math.sin(t * 1.3 + i.ph) * 6)); c.rotate(u >= 0 ? u * 8 : Math.sin(t * 0.7 + i.ph) * 0.3); c.scale(1.05 * gros(), 1.05 * gros());
      for (const [q, a] of [[-46, 16], [-46, -20], [40, 26]]) line(c, '#dfe5fa', 5, 0, 0, q, a); for (const q of [-1, 1]) { rr(c, dark('#4f7bff', 0.35), -14, q * 40 - 15, 28, 32, 5); rr(c, '#4f7bff', -14, q * 40 - 17, 28, 30, 5); rr(c, '#a9c1ff', -14, q * 40 - 3, 28, 3, 0); } line(c, '#dfe5fa', 7, 0, -26, 0, 26);
      ov(c, 0, 0, 23, 23, '#a9b3d8'); c.save(); c.beginPath(); c.arc(0, 0, 23, 0, TAU); c.clip(); ov(c, -5, -5, 23, 23, '#f1f4ff'); c.restore(); ov(c, -7, -1, 4, 5, INK); ov(c, 7, -1, 4, 5, INK); line(c, INK, 3.5, -13, -10, -4, -6); line(c, INK, 3.5, 13, -10, 4, -6); line(c, INK, 3, -5, 11, 5, 11); ov(c, 40, 26, 6, 6, Math.sin(t * 7) > 0 ? ROUGE : '#ffffff');
    }
    c.restore();
  }
  function vents(c, t) {                    // courants d'air : la forme des flèches dit où le vent pousse
    if (g.phase !== 'vol' && g.phase !== 'elan') return;     // posé : plus rien devant la tribune et le jury
    for (const i of g.items) {
      if (!i.len || i.x > wx(view.x1) + 20 || i.x + i.len < wx(view.x0) - 20) continue; const up = i.k === 'haut', haut = wy(view.y0 + 172), k = 1 / cam.z ** 0.5, x2 = i.x + i.len;
      c.save(); c.beginPath(); c.moveTo(i.x, sol(i.x)); for (let q = 0; q <= 1; q += 0.125) c.lineTo(i.x + i.len * q, haut - Math.sin(q * Math.PI) * 40 * k + Math.sin(t * 4 + q * 12) * 5 * k); for (let q = 0; q <= 1; q += 0.25) c.lineTo(x2 - i.len * q, sol(x2 - i.len * q)); c.closePath(); c.fillStyle = up ? g.n === 1 ? 'rgba(255,250,220,.4)' : 'rgba(58,214,160,.34)' : 'rgba(255,255,255,.2)'; c.fill(); c.clip();
      if (up) for (let r = 0; r < 2; r++) for (let q = Math.floor(haut / 190) - 1; q * 190 < sol(x2) + 190; q++) { c.save(); c.translate(i.x + i.len * (r * 0.44 + 0.28), q * 190 + r * 95 - mod(t * 280, 190)); c.scale(k, k); for (const [col, w] of [[INK, 5], [VERT, 0]]) { const f = [-17, 6, 0, -16, 17, 6, 7, 6, 7, 26, -7, 26, -7, 6]; if (w) line(c, col, w, ...f, -17, 6); else poly(c, col, ...f); } c.restore(); }
      else for (let q = Math.floor(haut / 95) - 1; q * 95 < sol(x2) + 190; q++) { c.save(); c.translate(i.x - 40 + mod(hash(q) * i.len + t * 420, i.len + 80), q * 95 + mod(t * 420, 95)); c.rotate(0.8); c.scale(k, k); line(c, 'rgba(255,255,255,.55)', 6, -64, 0, -18, 0); poly(c, '#ffffff', -14, -11, 12, 0, -14, 11); c.restore(); }
      c.restore();
    }
  }

  // Pépin sur ses skis. (0,0) = les pieds, penche = angle du corps, ski = angle des skis, en degrés.
  function skieur(c, t, penche, ski, o) {
    for (const [q, col] of [[5, dark(JAUNE, 0.35)], [0, JAUNE]]) { c.save(); c.translate(q * 0.6, -q * 0.7); c.rotate(ski * D2R); c.strokeStyle = col; c.lineWidth = 5.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-34, 0); c.lineTo(32, 0); c.quadraticCurveTo(41, 0, 45, -8); c.stroke(); c.restore(); }
    c.save(); c.rotate(penche * D2R); c.scale(1 + sq * 0.5, 1 - sq * 0.5 - o.cr * 0.24); c.translate(0, -23);
    const v = o.vent, a = (180 - penche) * D2R + (o.va || 0); c.lineCap = c.lineJoin = 'round';     // écharpe : la vitesse se lit dessus
    for (const [col, ww] of [[dark(ROUGE, 0.25), 9], [ROUGE, 6]]) { c.strokeStyle = col; c.lineWidth = ww; c.beginPath(); c.moveTo(-3, 3); for (let i = 1; i < 6; i++) { const d = i * 8 * (0.35 + v * 0.65), wv = Math.sin(t * (6 + v * 12) - i * 1.1) * i * 1.3; c.lineTo(-3 + Math.cos(a) * d - Math.sin(a) * wv, 3 + Math.sin(a) * d + Math.cos(a) * wv + (1 - v) * i * 3); } c.stroke(); }
    pepin(c, { mood: o.mood, flap: o.flap, t }); line(c, ROUGE, 6, -8, 3.5, 0, 5.5, 8, 3.5);
    if (o.chapeau) { c.save(); c.rotate(-0.25); chapeau(c, 0, -23); c.restore(); poly(c, '#ff8a2b', 1, -7, 19, -3, 1, -1); }
    if (g.oie) { c.save(); c.translate(-10, -31 + Math.sin(t * 9) * 1.2); c.rotate(-penche * D2R * 0.45); c.scale(0.7, 0.7); oie(c, t, 0, false); c.restore(); }
    c.restore();
  }
  function heros(c, t) {
    const X = cam.hx, Y = cam.hy, ph = g.phase, sl = Math.atan(pente(g.x)) / D2R, s = ph === 'vol' ? 1.3 * clamp(0.55 + cam.z * 0.7, 0.8, 1) : ph === 'elan' || ph === 'porte' || ph === 'rideau' && !g.marks.length ? lerp(1.05, 1.3, clamp((cam.z - 0.4) / 0.5, 0, 1)) : 1.3 * cam.z / 0.9, z = cam.z;
    if (ph === 'vol') { const u = clamp(1 - g.h / 900, 0.3, 1); c.save(); c.translate(X, sy(sol(g.x)) + 5 * z); c.rotate(sl * D2R); ov(c, 0, 0, 40 * u, 7 * u, 'rgba(20,10,46,.32)'); c.restore(); }
    c.save(); c.translate(X, Y);
    if (issue === 'boule' && ph !== 'vol') {
      if (ph === 'glisse') {                // il roule, la boule grossit, les membres dépassent
        const r = ballR * z; c.translate(0, -r * 0.9); c.rotate(spin); for (const [a, col] of [[0.4, JAUNE], [2.6, JAUNE]]) line(c, col, 6, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, Math.cos(a) * (r + 24), Math.sin(a) * (r + 24)); for (const a of [1.5, 4.4]) { line(c, '#ff7a1a', 8, 0, 0, Math.cos(a) * (r + 9), Math.sin(a) * (r + 9)); ov(c, Math.cos(a) * (r + 11), Math.sin(a) * (r + 11), 5.5, 5.5, '#ffffff'); }
        ov(c, 0, 0, r, r, h.deep); ov(c, -r * 0.08, -r * 0.08, r * 0.9, r * 0.9, '#ffffff'); for (let k = 0; k < 4; k++) ov(c, Math.cos(k * 1.7) * r * 0.55, Math.sin(k * 1.7) * r * 0.55, r * 0.14, r * 0.09, h.snow, k); const a = -1; c.save(); c.translate(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75); c.scale(1.05, 1.05); c.translate(0, 9); c.beginPath(); c.rect(-30, -40, 60, 40); c.clip(); pepin(c, { mood: 'ko', t }); c.restore();
      } else {                              // et finit en bonhomme de neige
        c.scale(s * (1 + sq * 0.3), s * (1 - sq * 0.3)); c.rotate(Math.sin(t * 3) * 0.04); line(c, JAUNE, 5.5, -10, -46, -46, -72); line(c, JAUNE, 5.5, 10, -46, 46, -66); c.save(); c.translate(0, -66); pepin(c, { mood: 'ko', t }); c.restore();
        for (const [q, r] of [[-44, 20], [-17, 27]]) { ov(c, 1.5, q, r, r * 0.95, h.deep); ov(c, -1.5, q - 1.5, r - 2.5, r * 0.95 - 2.5, '#ffffff'); } for (const q of [-48, -38, -20]) ov(c, 0, q, 2.6, 2.6, INK); poly(c, '#ff8a2b', 1, -76, 22, -72, 1, -69);
        for (let j = 0; j < 3; j++) { const a = t * 4 + j * TAU / 3; ov(c, Math.cos(a) * 30, -99 + Math.sin(a) * 7, 4, 4, JAUNE); }
      }
      c.restore(); return;
    }
    c.scale(s, s); let pen, ski, mood = 'ok', flap = 0, vent = 0;
    if (ph === 'vol') {
      const th = g.th; pen = th; ski = th < 62 ? lerp(sl, -10, th / 62) : -10 + (th - 62); if (!g.flip && th < 30) flap = 0.25 + 0.3 * Math.sin(t * 15) ** 2; if (g.flip) flap = 1;
      mood = g.flip || th > 92 ? 'peur' : Math.abs(th - P.cible) < P.coeur ? 'joie' : g.sol && th > 35 ? 'peur' : 'ok'; vent = 1; if (g.t < 0.35 && g.p > 0.5) { mood = 'joie'; flap = 1 - g.t * 2.5; }
    } else if (ph === 'glisse' || ph === 'juge' || ph === 'rideau' && g.marks.length) {
      const pf = issue === 'parfait', u = ph === 'glisse' ? clamp(g.t / T, 0, 1) : 1; ski = sl; vent = 1 - u; pen = sl * 0.5 + (pf ? 4 : issue === 'bien' ? 10 : 24 * (1 - u) + Math.sin(t * 17) * 13 * (1 - u)); mood = pf ? 'joie' : issue === 'limite' ? u < 1 ? 'peur' : 'ko' : 'ok'; flap = pf ? 0.75 + 0.25 * Math.sin(t * 12) : issue === 'limite' ? 0.5 + 0.5 * Math.sin(t * 23) : 0.2;
      if (ph !== 'glisse' && g.marks[0] + g.marks[1] + g.marks[2] >= 24 && g.t > quand(3)) { mood = 'joie'; flap = 0.6 + 0.4 * Math.sin(t * 14); c.translate(0, -Math.abs(Math.sin(t * 8)) * 12); }
    } else {
      const a = Math.atan(h.sl(g.x)) / D2R * (g.x <= -h.L ? 0 : 1); ski = a; pen = a * 0.55 + 6 + Math.max(0, cr) * 34; vent = clamp(g.v / 420, 0, 1); mood = ph === 'porte' ? Math.sin(t * 0.9) > 0.2 ? 'peur' : 'ok' : g.v > 330 ? 'peur' : 'ok'; flap = ph === 'porte' && !g.hold ? 0.12 + 0.12 * Math.sin(t * 5) : 0;
      if (ph === 'porte' && !g.hold) c.translate(Math.sin(t * 22) * 0.5, 0);
    }
    skieur(c, t, pen, ski, { mood, flap, vent, cr: ph === 'elan' || ph === 'porte' ? clamp(cr, -0.4, 1.2) : 0, chapeau: issue === 'limite' && ph !== 'glisse' && ph !== 'vol', va: ph === 'vol' ? Math.atan2(g.vy, g.vx) * 0.5 : ski * D2R }); c.restore();
  }
  function jauge(c, t) {                    // l'arc autour de Pépin : pointer la tête dans la zone pleine, toujours la même règle
    if (g.phase !== 'vol' || g.flip) return; const X = cam.hx, Y = cam.hy, R = g.oie ? 120 : 106, A = d => (d - 90) * D2R, th = clamp(g.th, 0, 118);
    const arc = (a, b, ww, col) => { c.strokeStyle = col; c.lineWidth = ww; c.lineCap = 'butt'; c.beginPath(); c.arc(X, Y, R, A(a), A(b)); c.stroke(); };
    c.globalAlpha = clamp((g.t - 0.05) * 6, 0, 1); arc(-6, 118, 9, 'rgba(27,16,53,.55)');
    if (g.sol) { const k = 3 + Math.sin(t * 22) * 3, ok = th <= 14, vite = g.tg < 0.5; arc(-9, 17, 24 + k, INK); arc(-7, 15, 16 + k, ok || vite && Math.sin(t * 40) > -0.4 ? JAUNE : VERT);     // vert : tu peux te redresser. Jaune : maintenant, et le bonus est plein
      if (!ok) for (let j = 0; j < 3; j++) { const a = A(th - 10 - mod(t * 60 + j * 14, 42)); if (a > A(18)) { c.save(); c.translate(X + Math.cos(a) * R, Y + Math.sin(a) * R); c.rotate(a); line(c, '#ffffff', 4, -5, 4, 0, -3, 5, 4); c.restore(); } } }
    else { const d = Math.abs(th - P.cible) < P.coeur; arc(P.cible - P.zone - 2, P.cible + P.zone + 2, 18, INK); arc(P.cible - P.zone, P.cible + P.zone, 10, VERT); arc(P.cible - P.coeur - 2, P.cible + P.coeur + 2, d ? 34 : 29, INK); arc(P.cible - P.coeur, P.cible + P.coeur, d ? 26 : 21, JAUNE); if (g.flow > 0.05) arc(P.cible - P.coeur * g.flow, P.cible + P.coeur * g.flow, 8, '#ff8a2b'); arc(94, 119, 18, INK); for (let j = 0; j < 4; j++) arc(96 + j * 6, 99 + j * 6, 12, ROUGE); }
    const a = A(th), x = X + Math.cos(a) * R, y = Y + Math.sin(a) * R; ov(c, x, y, 12, 12, INK); ov(c, x, y, 8, 8, '#ffffff'); c.globalAlpha = 1;
  }

  const TITRE = () => { const y = view.y0 + 128; label(c0, h.nom, W / 2, y, 25); label(c0, g.n === 0 ? 'Saut 1 sur 3' : `Saut ${g.n + 1} sur 3`, W / 2, y + 27, 15); };
  let c0 = null;
  function draw(c, t) {
    if (!S) sprites(); c0 = c; ciel2(c, t); rondes(c, t);
    c.save(); c.translate(cam.hx, cam.hy); c.scale(cam.z, cam.z); c.translate(-g.x, -g.y);
    crete(c, t); if (wx(view.x0) < 60) tremplin(c, t); neige(c, t); vents(c, t); arrivee(c, t);
    if (g.phase === 'vol') {                // sillage : blanc, puis doré quand la zone est tenue
      const n = trail.length, k = 1 / cam.z; for (let j = Math.max(0, n - 135); j < n - 3; j += 3) { const u = 1 - (n - j) / 138, f = trail[j + 2]; line(c, f > 0.35 ? JAUNE : '#ffffff', (1.5 + 5 * u * (0.5 + f)) * k, trail[j], trail[j + 1] - 4, trail[j + 3], trail[j + 4] - 4); }
      if (g.sol) { const x = g.x + g.vx * g.tg, r = (26 + g.tg * 90) * k; c.save(); c.translate(x, sol(x) + 4); c.rotate(Math.atan(pente(x))); for (const [col, ww] of [[INK, 9], [g.th < 15 ? JAUNE : '#ffffff', 5]]) { c.strokeStyle = col; c.lineWidth = ww * k; c.beginPath(); c.ellipse(0, 0, r, r * 0.24, 0, 0, TAU); c.stroke(); } c.restore(); }
    }
    if (g.phase === 'vol' && proche && !g.flip) {     // pointillé : où il ira s'il se recouche maintenant. Il se lit comme une visée : se redresser le fait descendre
      const i = g.items.find(i => !i.len && i.y !== null && i.hit < 0 && i.x > g.x), q = [], k = 1 / cam.z; if (i) { plane(i.x + 40, q); for (let j = 14; j < q.length; j += 6) { const u = 0.55 + 0.45 * j / q.length; ov(c, q[j], q[j + 1], 9 * k * u, 9 * k * u, INK); ov(c, q[j], q[j + 1], 6 * k * u, 6 * k * u, '#ffffff'); } }
    }
    for (const i of g.items) if (!i.len && i.x > wx(view.x0) - 160 && i.x < wx(view.x1) + 160) chose(c, i, t);
    c.restore();
    if (g.phase === 'vol' && g.flow > 0.4 || g.phase === 'elan' && g.v > 330) for (let j = 0; j < 7; j++) { const x = view.x1 + 60 - mod(t * 1400 + hash(j) * 900, view.x1 - view.x0 + 220), y = 170 + hash(j + 40) * 420; line(c, 'rgba(255,255,255,.4)', 3, x, y, x + 56, y + 14); }
    if (g.phase === 'juge' || g.phase === 'glisse' || g.phase === 'rideau') { heros(c, t); } else { heros(c, t); jauge(c, t); }
    c.save(); c.translate(cam.hx, cam.hy); c.scale(cam.z, cam.z); c.translate(-g.x, -g.y); w.draw(c); c.restore();

    if (g.phase === 'vol') label(c, nf(Math.max(0, g.x / M)) + ' m', W / 2, view.y0 + 128, 32, lineK ? JAUNE : '#ffffff');
    if (g.phase === 'glisse' || g.phase === 'juge') {
      const y = view.y0 + 130, u = clamp(g.t / 0.25, 0, 1), j = g.phase === 'juge'; if (j && g.n === 2 && view.y1 < 770) c.globalAlpha = clamp((1.35 - g.t) / 0.15, 0, 1); label(c, nf(g.dist) + ' m', W / 2 - 54, y, 42 * (j ? 1 : back(u))); if (bonus && (j || g.t > 0.3)) label(c, (bonus < 0 ? '−' : '+') + nf(Math.abs(bonus)), W / 2 + (g.dist > 99 ? 100 : 76), y, 32 * (j ? 1 : back(clamp((g.t - 0.3) / 0.25, 0, 1))), bonus < 0 ? '#ff9fae' : JAUNE);
      if (j || g.t > T * 0.55) label(c, cause || 'Rien à redire !', W / 2, y + 40, 17); c.globalAlpha = 1;
    }
    if (g.phase === 'vol') for (const i of g.items) {     // ce qui arrive s'annonce au bord droit, à sa hauteur
      if (i.len || i.y === null || i.hit >= 0 || sx(i.x) < view.x1 + 30) continue; const X = view.x1 - 32, Y = clamp(sy(i.y), view.y0 + 200, view.y1 - 60), k = 1 + Math.sin(t * 12) * 0.05;
      ov(c, X, Y, 29 * k, 29 * k, INK); ov(c, X, Y, 25 * k, 25 * k, i.k === 'satellite' ? '#ffb3c0' : i.k === 'oies' ? '#7f9cf0' : '#dff6ff'); const e = i.k === 'oies' ? 0.68 : 0.34 / gros(); c.save(); c.translate(X - (i.k === 'oies' ? 20 : 0), Y + (i.k === 'oies' ? 5 : 0)); c.scale(e, e); c.translate(-i.x, -i.y); chose(c, i, 0, true); c.restore(); poly(c, INK, X + 25, Y - 9, X + 35, Y, X + 25, Y + 9);
    }
    const titre = g.phase === 'porte' || g.phase === 'elan' && g.t < 1.1 || g.phase === 'rideau' && rid > 0.5; if (titre) TITRE();
    let aide = ''; if (g.n === 0) { if (g.phase === 'elan') aide = g.hold ? g.x > -P.mot ? 'Relâche !' : g.x > -P.win ? 'Attends…' : '' : g.x < -P.win && g.t > 0.4 ? 'Maintiens !' : ''; else if (g.phase === 'vol' && !g.flip) { if (g.sol) aide = g.th > 24 && g.hold ? 'Relâche !' : ''; else if (g.t > 0.3 && g.th < 40 && !g.hold) aide = 'Maintiens !'; else if (g.th > 84 && g.hold) aide = 'Relâche !'; else if (g.t > 0.7 && g.t < 2.6 && g.flow < 0.25) aide = 'Vise le jaune !'; } } else if (g.phase === 'porte' && g.t > 1) aide = 'Maintiens !';
    else if (g.phase === 'vol' && !g.flip && !g.sol && !(msg && msg.t < 0.7)) { const i = g.items.find(i => i.k === (g.n === 1 ? 'ballon' : 'satellite')); if (i && i.y !== null && i.hit < 0 && i.x > g.x) aide = g.n === 1 ? 'Tombe dessus !' : 'Passe dessous !'; }
    const bord = aide.length > 11 ? 146 : 116, hx = clamp(cam.hx + 40, view.x0 + bord, view.x1 - bord), hy = g.phase === 'vol' && cam.hy < view.y0 + 326 ? cam.hy + 86 : Math.max(view.y0 + 178, cam.hy - (g.phase === 'vol' ? 148 : 96));     // écran court : ne pas cacher la zone à viser
    if (aide) label(c, aide, hx, hy + Math.sin(t * 16) * 2, aide.length > 11 ? 27 : 30, JAUNE);
    else if (msg && !titre) { const u = msg.t; c.globalAlpha = clamp((1 - u) / 0.25, 0, 1); label(c, msg.s, hx + 14, hy, msg.size * back(clamp(u / 0.16, 0, 1)), msg.col); c.globalAlpha = 1; }
    if (g.phase === 'rideau') {             // rideau de neige entre deux sauts
      const X = view.x1 - view.x0 + 120, a = view.x0 - 60 + (rid < 0.5 ? -0.05 : (rid - 0.5) * 2) * X, b = view.x0 - 60 + Math.min(1, rid * 2) * X;
      for (const [col, o] of [[h.deep, 16], ['#ffffff', 0]]) { c.fillStyle = col; c.beginPath(); c.rect(a, view.y0 - 20, Math.max(0, b - a) + o, view.y1 - view.y0 + 40); for (let y = view.y0; y < view.y1 + 40; y += 54) { c.moveTo(b + o + 34, y); c.arc(b + o, y, 34, 0, TAU); if (rid > 0.5) { c.moveTo(a - o + 34, y + 27); c.arc(a - o, y + 27, 34, 0, TAU); } } c.fill(); }
      if (rid > 0.5) TITRE();
    }
  }
  return { update, draw, down, up, g, plan: plane, hint: [300, view.y1 - 200] };
}
