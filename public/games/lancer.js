// Lancer de Pépin : Octave fait le moulinet, on tape pour lâcher, puis on rebondit le plus loin possible.
// Trois lancers sur le même terrain, le meilleur compte. Monde : x vers la droite, sol à y = 0, 12 px = 1 m.
import { W, TAU, clamp, lerp, ease, back, nf, light, dark, mix, Fx, label } from '../core.js';
import { pepin, octave } from '../perso.js';

const M = 12, GR = 470, SOL = -20, OY = -222, R = 96, FILET = -146, THROWS = 3;
const INK = '#1b1035', IDEAL = 42, PERF = 9, GOOD = 24, GRACE = 0.09, PILE = 0.045;      // degrés d'élévation au lâcher
const ZONES = [
  { m: 0, nom: 'Plaine de neige', sky: '#3aa0ff', far: '#6fbcff', mid: '#a8d8ff', top: '#f6faff', front: '#8fbbe8', deco: '#c9e2fb' },
  { m: 100, nom: 'Désert framboise', sky: '#ff86a8', far: '#f56c97', mid: '#c9427a', top: '#ffe3a6', front: '#cf7a4c', deco: '#f2bd74' },
  { m: 230, nom: 'Jungle molle', sky: '#1fbfa8', far: '#17a898', mid: '#0f8a85', top: '#c4f08c', front: '#3f9a58', deco: '#93d66a' },
  { m: 400, nom: 'Mine de cristal', sky: '#7a58ec', far: '#8f70f5', mid: '#5a3cc4', top: '#ffc4ea', front: '#a9508f', deco: '#f095cf' },
  { m: 620, nom: 'Face cachée', sky: '#241f60', far: '#38318a', mid: '#4a3fae', top: '#a8ecff', front: '#3d6fb5', deco: '#76c8ea' },
];
const FAR = 620, LAST = 300;                         // après la dernière zone, on reprend le tour des décors
const zi = m => { if (m >= FAR + LAST) return Math.floor((m - FAR) / LAST) % 5 === 0 ? 4 : (Math.floor((m - FAR) / LAST) + 4) % 5; let i = 0; while (i < 4 && m >= ZONES[i + 1].m) i++; return i; };
// Réglages mesurés au robot : débutant 35 s, bon 73 s, as 80 s ; bon = 3 fois débutant, as = 1,5 fois bon. Tout bouge ensemble : remesurer avant de toucher.
const P = { rest: 0.71, kick: 92, bas: 0.2, ex: 4.7, sg: 0.6, top: 0.75, lach: 0.45, mou: 0.39, frein: 0.45, k0: 1.11, kmax: 1.62, kup: 0.07, fin: 0.033, g0: 12.5, g1: 11, v: 702, cap: 1110 };
const hash = n => { n = Math.imul(n ^ n >>> 15, 2246822519) ^ n * 374761393; n = Math.imul(n ^ n >>> 13, 3266489917); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const lourd = t => 1 + Math.max(0, t - P.g0) / P.g1;         // la gravité grandit avec la durée du vol : chacun a à peu près le même temps, la vitesse fait la distance
const mod = (a, b) => (a % b + b) % b;
const elv = a => { const e = mod(-a * 360 / TAU - 90 + 180, 360) - 180; return e; };   // angle du bras -> élévation du départ
const ov = (c, x, y, rx, ry, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), r, 0, TAU); c.fill(); };
const poly = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };

// r : demi-largeur de contact, top : hauteur de contact
const KIND = { champi: { r: 58, top: 58 }, flaque: { r: 78, top: 0 }, mouton: { r: 46, top: 56 }, geyser: { r: 36, top: 0 }, ver: { r: 56, top: 0 }, cactus: { r: 34, top: 74 }, ballon: { r: 50 }, satellite: { r: 56 }, soucoupe: { r: 74 } };
// Composition par zone, en parts. Chaque jour a exactement les mêmes objets par zone : seuls l'ordre et l'écart changent.
const SOLS = [{ champi: 3, flaque: 2 }, { champi: 2, flaque: 2, mouton: 2, geyser: 1 }, { champi: 1, flaque: 2, mouton: 1, geyser: 1, ver: 2 }, { champi: 1, flaque: 2, mouton: 1, geyser: 1, ver: 1, cactus: 2 }, { champi: 1, flaque: 3, mouton: 1, geyser: 1, ver: 1, cactus: 1 }];
const AIRS = [{ ballon: 1 }, { ballon: 1, satellite: 1 }, { ballon: 1, satellite: 1, soucoupe: 1 }, { ballon: 2, satellite: 1, soucoupe: 1 }, { ballon: 2, satellite: 2, soucoupe: 1 }];
function terrain(r) {
  const out = [];
  // ponytail: terrain tiré jusqu'à 6 km ; au-delà le sol est nu, personne n'y va
  const pose = (parts, x, pas, flou, haut) => {
    const slots = ZONES.map(() => []); for (; x < 6000 * M; x += pas) slots[Math.min(4, ZONES.findLastIndex(z => z.m * M <= x))].push(x);
    let last = '';
    slots.forEach((l, z) => {
      const cycle = Object.entries(parts[z]).flatMap(([k, n]) => Array(n).fill(k)), n = cycle.length;
      for (let i = 0; i < l.length; i += n) {
        let sac = r.shuffle(cycle.slice(0, Math.min(n, l.length - i))); if (sac[0] === last) sac.push(sac.shift());
        for (let j = 1; j < sac.length; j++) if (sac[j] === sac[j - 1]) { const q = sac.findIndex((k, w) => w > j && k !== sac[j]); if (q > 0) [sac[j], sac[q]] = [sac[q], sac[j]]; }
        sac.forEach((k, j) => out.push({ k, x: l[i + j] + r.range(-flou, flou), y: haut ? -r.range(200, 440) : undefined, ph: r() * 6, hit: -9, go: 0, off: 0 })); last = sac.at(-1);
      }
    });
  };
  pose(SOLS, 52 * M, 340, 55, false); pose(AIRS, 84 * M, 560, 110, true);
  for (const i of out) { i.r = KIND[i.k].r; i.top = KIND[i.k].top; }
  return out.sort((a, b) => a.x - b.x);
}

export function create(env) {
  const { fx, snd, view, pal } = env, items = terrain(env.rng), w = new Fx();     // w : effets accrochés au monde, pas à l'écran
  const cam = { x: 0, y: 0, z: 1.08, ax: 0.5, g: 588 };
  const bas = () => clamp(view.y1 - 150, 560, 650), pres = () => 1.08 + clamp(view.y1 - 720, 0, 73) * 0.0022;      // sol et cadrage de départ selon la hauteur d'écran
  cam.g = bas(); cam.z = pres();
  const g = { phase: 'moulin', n: 1, best: 0, dist: 0, marks: [], items, a: Math.PI / 2, om: 0, st: 0, ft: 0, x: 0, y: 0, vx: 0, vy: 0, flaps: 4, tg: 9, win: 0.19, e: 0, pow: 0, dizzy: 0 };
  let rot = 0, spin = 0, sq = 0, sqv = 0, flap = 0, hurt = 0, chain = 0, streak = 0, pile = 0, perf = false, lock = 0, slide = false, fin = '', finT = 0, late = null, real = 0, ride = null, landT = 0, pose = '', trail = [], ghosts = [], zone = 0, title = null, fall = false, cage = 0, squash = 0, oa = 0, ow = 0, sc = 0, record = false, gain = 0, nets = 0, cause = '', appris = 0, net = 0, sky1 = false, armed = 0, lastE = 0, mx = 0, dust = 0, from = 0, trT = 0, msg = null;
  const seen = new Set();
  const say = (s, col = '#ffffff', size = 28, fort = false) => { msg = { s, col, size, fort, t: 0 }; };   // une seule annonce à la fois
  const boing = (n, v = 0.16) => { snd.tone(150 + n * 14, 0.26, { v, to: 520 + n * 40 }); snd.note(4 + n, { at: 0.03 }); };
  const hop = v => { sq = v; sqv = 0; };

  function next() {
    Object.assign(g, { phase: 'moulin', a: Math.PI / 2, om: 0, st: 0, ft: 0, flaps: 4, dist: 0, tg: 9, dizzy: 0, pow: 0 });
    chain = streak = pile = 0; perf = slide = false; ride = late = null; pose = fin = cause = ''; nets = 0; trail = []; zone = 0; fall = false; record = false; lock = hurt = spin = 0;
    for (const i of items) { i.hit = -9; i.go = i.off = 0; }
    Object.assign(cam, { x: 0, y: 0, z: pres(), ax: 0.5 }); env.side(`${g.n}/${THROWS}`);
  }

  function release() {
    let e = elv(g.a); if (e < IDEAL - GOOD && e > IDEAL - GOOD - g.om * GRACE * 360 / TAU) { e = IDEAL - GOOD; g.a = -(90 + e) * TAU / 360; }   // un poil trop tard : on garde le bord de l'arc
    const v = lerp(330, P.v, g.pow), d = Math.abs(e - IDEAL), p = d < PERF;
    g.phase = 'vol'; g.e = e; g.ft = 0; g.x = Math.cos(g.a) * R; g.y = OY + Math.sin(g.a) * R;
    const k = p ? 1.1 : 1, r = e * TAU / 360; g.vx = Math.cos(r) * v * k * (1 + P.lach * clamp(1.15 - d / GOOD, 0, 1) ** 2 * g.pow); g.vy = -Math.sin(r) * v * k;
    rot = g.a + Math.PI / 2; oa = g.a; ow = g.om; flap = 1; mx = (g.x - cam.x) * cam.z + W * 0.5; trail = [g.x, g.y];
    cause = d < GOOD + 1 ? '' : Math.abs(e) > 74 ? 'Lâche dans l’arc vert.' : e > IDEAL ? 'Lâche plus tard.' : 'Lâche plus tôt.';
    sky1 = e > 74 && e < 116;               // trop à la verticale : il retombe sur la tête d'Octave
    say(p ? 'Parfait !' : d < GOOD + 1 ? 'Bien lâché !' : sky1 ? 'Tout droit !' : e > 100 || e < -100 ? 'Oups…' : e > IDEAL ? 'Trop tôt !' : 'Trop tard !', p ? '#ffe14d' : '#ffffff', p ? 38 : 26);
    snd.noise(0.5, { v: 0.12, f: 500, to: 2400 }); snd.tone(260, 0.4, { v: 0.12, to: 900 }); env.vib(p ? 30 : 15);
    w.burst(g.x, g.y, ['#ffffff', '#ffd0d8'], p ? 22 : 10, { sp: 260, g: 60 });
    if (p) { env.feat?.(); snd.good(); fx.freeze(0.07); fx.shake(9); w.ring(g.x, g.y, '#ffe14d', 10, 120, 0.5, 14); }
  }

  function flapNow() {
    if (g.phase !== 'vol' || ride) return;
    if (late) {                             // tapé juste après l'impact : on rend le rebond parfait, ou on ignore la tape s'il est déjà acquis
      const l = late; late = null; if (l.ok) return;
      if (l.obj) { g.vy *= 1.12; net = precis(-l.t); elan(); snd.note(8); w.ring(g.x, g.y, '#ffe14d', 14, 90, 0.4, 12); return; }
      if (!lock) { chain = l.chain; streak = l.streak; pile = l.pile; g.vx = l.vx; g.y = SOL; fin = ''; slide = false; net = precis(-l.t); return parfait(l.imp); }
    }
    if (g.tg < g.win && !lock && !slide) { if (!perf) { perf = true; net = precis(g.tg / g.k); snd.tone(1200, 0.05, { v: 0.07 }); } return; }   // tapé juste avant l'impact
    if (g.flaps <= 0) { lock = 0.32; snd.tone(170, 0.09, { type: 'triangle', v: 0.08, to: 120 }); hop(-0.15); return; }
    g.flaps--; g.vy = Math.min(g.vy - 60, Math.min(g.vy, 0) * 0.35 - 225); g.vx += 12; flap = 1; slide = false; fall = false; hop(-0.22);
    snd.noise(0.13, { v: 0.12, f: 700, to: 1700 }); snd.pop(6 + (4 - g.flaps) * 2); env.vib(8);
    w.burst(g.x, g.y + 24, '#ffffff', 9, { sp: 130, r: 6, g: -40, life: 0.45 }); w.ring(g.x, g.y + 20, '#ffffff', 8, 46, 0.3, 6);
  }

  // Précision d'une tape, de 0 à 1, selon l'écart en secondes réelles avec l'instant où l'anneau se ferme.
  const precis = d => clamp(1.2 - Math.abs(d - PILE) / P.fin, 0, 1);
  // La précision donne de la vitesse, pas de la hauteur : un rebond de justesse sauve la série, un rebond pile la fait accélérer.
  const elan = () => {
    const top = net > P.top; nets++; cause = ''; streak++; if (top) pile++;      // pile : parfaits de la série ; un « Bien » la garde sans l'allonger
    g.vx = Math.min(P.cap, g.vx + P.kick * (P.bas + net ** P.ex * (1 + P.sg * Math.max(0, pile - 1))));
    say(top ? 'Parfait' + (pile > 1 ? ' ×' + pile : ' !') : 'Bien !', top ? '#ffe14d' : '#ffffff', top ? 25 : 21);
  };
  function parfait(imp) {
    chain++; perf = false; g.vy = -(imp * P.rest + 18); elan(); spin = 11; hop(0.5); hurt = 0; fall = false; late = { ok: true, t: 0 };
    snd.note(3 + pile * 2); snd.note(6 + pile * 2, { at: 0.06 }); snd.thud(0.16); fx.shake(3); fx.freeze(0.035); env.vib(18);
    w.ring(g.x, -4, '#ffe14d', 14, 100, 0.45, 14); w.burst(g.x, -4, ['#ffe14d', '#ffffff'], 16, { sp: 260, up: 100 });
  }
  const lift = (vy, vx) => { g.vy = -Math.min(900, vy); g.vx = clamp(vx, 140, P.cap); slide = false; fall = false; perf = false; hurt = 0; spin = 9; };
  function touch(i) {                       // un élément du terrain ; rend false si on doit rebondir normalement
    const b = perf ? 1.12 : 1, imp = Math.abs(g.vy), avant = { imp, vx: g.vx, chain, streak, pile, t: 0 }; i.hit = g.ft; const y = -(i.top || 0);
    if (i.k === 'champi') { lift(Math.max(430, imp * 0.86) * b, g.vx + 12); chain++; boing(chain); hop(0.45); w.burst(i.x, y, ['#ffffff', '#ff5d73'], 12, { sp: 240 }); }
    else if (i.k === 'mouton') { lift(Math.max(330, imp * 0.74) * b, g.vx + 85); chain++; boing(chain, 0.1); for (const q of [0, 1, 2]) snd.tone(330 - q * 12, 0.09, { type: 'sawtooth', v: 0.05, at: 0.05 + q * 0.09, to: 300 - q * 14 }); hop(0.4); w.burst(i.x, y, '#ffffff', 16, { sp: 200, r: 8, g: 120, life: 0.8 }); }
    else if (i.k === 'flaque') {
      if (perf) { cause = ''; return false; }               // un rebond parfait sauve de la flaque
      g.vx *= 0.36; g.vy = -Math.min(120, imp * 0.2); chain = streak = pile = 0; late = avant; cause = 'Évite les flaques.'; hurt = 0.7; fx.shake(5); hop(0.5); env.vib(25);
      snd.tone(300, 0.3, { v: 0.16, to: 70 }); snd.noise(0.25, { v: 0.1, f: 300 }); w.burst(g.x, -4, ['#8a3ffc', '#b98aff'], 18, { sp: 230, r: 7, up: 80 });
    } else if (i.k === 'ver') { ride = { i, t: 0, d: 0.75 }; g.x = i.x; g.y = 30; chain++; fx.shake(5); snd.tone(220, 0.2, { v: 0.16, to: 80 }); w.burst(i.x, -6, ['#ff9ec4', '#ffffff'], 14, { sp: 200, up: 120 }); say('Miam.', '#ffffff', 26); }
    else if (i.k === 'cactus') { lift(520 * b, g.vx * (b > 1 ? 1 : 0.72)); hurt = 0.8; chain++; hop(-0.35); fx.shake(8); snd.tone(500, 0.4, { type: 'square', v: 0.06, to: 1500 }); w.burst(i.x, y, ['#ffffff', '#1f8a5a'], 14, { sp: 260, r: 3 }); say('Aïe !', '#ffffff', 30, true); env.vib([20, 30, 20]); }
    else if (i.k === 'geyser') { lift(590, g.vx); chain++; boing(chain + 2); snd.noise(0.5, { v: 0.14, f: 600, to: 2600 }); w.burst(i.x, -40, ['#ffffff', '#bfeaff'], 18, { sp: 240, up: 260 }); }
    else if (i.k === 'ballon') { g.flaps = Math.min(5, g.flaps + 1); g.vy = Math.min(g.vy - 90, -60); snd.pop(14); snd.note(8, { at: 0.04 }); snd.note(10, { at: 0.1 }); w.burst(i.x, i.y, ['#ff5d73', '#ffe14d', '#ffffff'], 18, { sp: 260 }); gain = 1; }
    else if (i.k === 'satellite') { lift(Math.max(300, imp * 0.6), g.vx + 95); chain++; boing(chain, 0.1); snd.tone(900, 0.3, { type: 'square', v: 0.04, to: 1500 }); fx.shake(6); fx.freeze(0.04); w.burst(i.x, i.y, ['#ffe14d', '#ffffff'], 16, { sp: 320 }); }
    else if (i.k === 'soucoupe') { ride = { i, t: 0, d: 1.5 }; i.go = 0; chain++; [0, 3, 1, 4, 2, 5, 7].forEach((n, q) => snd.note(n + 5, { at: q * 0.11, d: 0.14 })); say('Bon voyage !', '#ffffff', 28); }
    if (i.top) late = b > 1 ? { ok: true, t: 0 } : { obj: true, t: 0 };
    if (b > 1 && i.top) elan(); else if (chain > 1 && !ride && !msg?.fort && i.k !== 'flaque' && i.k !== 'ballon') say('×' + chain, '#ffe14d', 20 + Math.min(chain, 8));
    perf = false;
    env.vib(12); return true;
  }
  function ground() {
    const imp = g.vy; g.y = SOL; const slow = g.vx < 90;
    if (perf) return parfait(imp);
    late = { imp, vx: g.vx, chain, streak, pile, t: 0 };
    streak = chain = pile = 0; g.vy = -imp * P.mou; g.vx *= P.frein; spin = 7 * Math.sign(g.vx || 1); hurt = 0.35; fall = false; hop(clamp(imp / 1100, 0.12, 0.6));
    snd.thud(clamp(imp / 1800, 0.1, 0.34)); fx.shake(clamp(imp / 90, 1, 8)); w.burst(g.x, -4, [ZONES[zi(g.x / M)].top, ZONES[zi(g.x / M)].deco], clamp(imp / 45, 4, 16) | 0, { sp: clamp(imp * 0.5, 80, 280), r: 6, up: 60 });
    if (-g.vy < 130 || slow) { g.vy = 0; slide = true; if (g.vx < 150) { fin = imp > 170 || hash(g.n * 31 + (g.x | 0)) < 0.5 ? 'plante' : 'assis'; finT = 0; } rot = mod(rot + Math.PI, TAU) - Math.PI; }
  }
  function land(p) {
    pose = p; g.phase = 'pose'; landT = 0; g.y = SOL; g.dist = Math.max(1, Math.round(g.x / M)); const top = g.dist > g.best; g.best = Math.max(g.best, g.dist); env.score(g.best);
    g.marks.push({ x: g.x, n: g.n }); ghosts.push(trail); fx.shake(p === 'plante' ? 9 : 4); hop(0.5); w.burst(g.x, -4, ZONES[zi(g.x / M)].top, 20, { sp: 200, r: 7, up: 90 }); snd.thud(0.32); env.vib(40);
    if (p === 'plante') snd.tone(420, 0.5, { v: 0.1, to: 90, at: 0.05 });
    if (g.n > 1 && top) { snd.good(); w.burst(g.x, -60, ['#ffe14d', '#ff5d73', '#ffffff', '#3ad6a0'], 40, { sp: 380, up: 200, life: 1.1 }); }
    if (g.n >= THROWS) { env.end(1.7); if (g.best >= 300 && !top) snd.good(); }
  }

  const tally = dt => { if ((sc += dt) > 0.12) { sc = 0; if (g.x / M > g.best) env.score(g.x / M); } };
  function fly(dt) {
    g.ft += dt; if (late && (late.t += real) > GRACE) late = null;
    flap = Math.max(0, flap - dt * 3.4); lock = Math.max(0, lock - real); gain = Math.max(0, gain - real * 2.5); hurt = Math.max(0, hurt - dt);
    g.q = lourd(g.ft);
    if (ride) {
      const i = ride.i; ride.t += dt;
      if (i.k === 'soucoupe') { const u = clamp(ride.t / 0.3, 0, 1); i.go = 640 * Math.max(0, ride.t - 0.25) * clamp(ride.t, 0, 1); g.x = lerp(g.x, i.x + i.go, u); g.y = lerp(g.y, i.y + 78 + Math.sin(ride.t * 9) * 5, u * 0.3); rot += dt * 5; }
      tally(dt);
      if (ride.t >= ride.d) {
        if (i.k === 'ver') { g.x = i.x + 4; g.y = -46; ride = null; lift(560, Math.max(340, g.vx)); fx.shake(8); boing(chain + 1, 0.2); snd.noise(0.2, { v: 0.16, f: 260 }); w.burst(i.x, -50, ['#ff9ec4', '#ffffff'], 20, { sp: 300, up: 160 }); i.hit = g.ft; }
        else { ride = null; lift(180, Math.max(420, g.vx)); i.off = g.ft; snd.tone(900, 0.3, { v: 0.1, to: 300 }); }
      }
      return;
    }
    if (fin && (finT += real) > GRACE) return land(fin);      // on laisse 90 ms pour une tape en retard avant de planter
    if (slide) {
      g.vx -= 300 * dt; g.y = SOL; g.vy = 0; rot = lerp(rot, 1.75, 1 - Math.exp(-dt * 12)); g.tg = 9;
      if ((dust += dt) > 0.05) { dust = 0; w.burst(g.x - 14, -2, ZONES[zi(g.x / M)].deco, 2, { sp: 90, r: 6, up: 50 }); snd.noise(0.07, { v: 0.03, f: 500 + g.vx }); }
      if (g.vx < 16 && !fin) return land(hash(g.x | 0) < 0.6 ? 'plat' : 'assis');
    } else { g.vy += GR * g.q * dt; g.y += g.vy * dt; }
    if (sky1) g.vx = -g.x * 1.6;
    g.vx *= 1 - 0.18 * dt; g.x += g.vx * dt;      // un peu d'air : même un as finit par retomber
    if (g.x < FILET + 14 && g.vx < 0) { g.vx = Math.abs(g.vx) * 0.45 + 170; g.vy = -330; cage = 1; g.x = FILET + 14; spin = 12; boing(1, 0.2); snd.noise(0.2, { v: 0.1, f: 900 }); say('Dans le filet !', '#ffffff', 26); hop(0.4); }
    if (g.vy > 0 && g.y > OY - 62 && g.y < OY && Math.abs(g.x) < 46 && g.ft > 0.4) { sky1 = false; g.vy = -470; g.vx = 250; squash = 1; spin = 12; hop(0.5); boing(2, 0.2); say('Pardon, Octave !', '#ffffff', 26); fx.shake(6); }
    if (g.vx < 0 && g.x > 0 && g.x < 86 && g.y > OY + 74 && !sky1) { g.vx = 150 - g.vx * 0.4; g.vy = -300; spin = 12; hurt = 0.6; hop(0.5); fx.shake(7); snd.thud(0.3); snd.tone(620, 0.2, { v: 0.1, to: 300 }); say('Bonk.', '#ffffff', 28); w.burst(g.x, g.y, ['#ff7a1a', '#ffffff'], 14, { sp: 240 }); }
    if (g.vx < 60 && !sky1 && g.x < 60 && g.y > OY + 50) g.vx = 60;          // ne jamais finir coincé dans le socle
    for (const i of items) {
      if (i.x < g.x - 300) continue; if (i.x > g.x + 300) break;
      if (i.y ? i.hit >= 0 : g.ft - i.hit < 0.45) continue;
      const ix = i.k === 'mouton' ? i.x + Math.sin(g.ft * 0.9 + i.ph) * 46 : i.x, dx = Math.abs(g.x - ix);
      if (i.y) { if (dx < i.r && Math.abs(g.y - i.y) < i.r) { touch(i); return; } }
      else if (i.k === 'geyser') { if (dx < i.r && g.y > -250 && blow(i)) { touch(i); return; } }
      else if (dx < i.r && g.vy >= 0 && g.y >= SOL - i.top && (i.top || g.y >= SOL)) { if (touch(i)) return; }
    }
    if (!slide && g.y >= SOL && g.vy > 0) { ground(); if (g.phase !== 'vol') return; }
    // Prochain contact : sert à l'anneau au sol et à la fenêtre du rebond parfait.
    if (!slide) {
      const till = top => (-g.vy + Math.sqrt(Math.max(0, g.vy * g.vy + 2 * GR * g.q * (SOL - top - g.y)))) / (GR * g.q); g.tg = till(0); g.lx = g.x + g.vx * g.tg; g.on = null;
      const x0 = g.lx, au = i => i.k === 'mouton' ? i.x + Math.sin((g.ft + till(i.top)) * 0.9 + i.ph) * 46 : i.x;
      for (const i of items) {                // on peut aussi prendre un objet par le côté : l'anneau doit l'annoncer
        if (i.x < x0 - 400) continue; if (i.x > x0 + 160) break; if (i.y || i.k === 'geyser' || g.ft - i.hit < 0.45) continue;
        const ix = au(i), tt = Math.max(till(i.top), (ix - i.r - g.x) / Math.max(1, g.vx)); if (tt <= g.tg && Math.abs(g.x + g.vx * tt - ix) < i.r + 1) { g.tg = tt; g.lx = g.x + g.vx * tt; g.on = i; }
      }
      g.win = Math.max(0.13, 0.19 * 0.94 ** streak) * Math.max(1, g.k / 1.25);
    }
    if (!appris && !slide && g.vy > 0 && g.tg < g.win) appris = 1; else if (appris === 1 && (perf || g.tg > g.win || slide)) appris = 2;   // une seule fois : ralenti et « Tape ! »
    const alt = -g.y; if (!fall && g.vy > 40 && alt > 380) { fall = true; snd.tone(1250, clamp(g.tg * 0.9, 0.3, 1.6), { v: 0.035, to: 380 }); }
    rot += spin * dt; spin *= Math.exp(-dt * 1.5);
    if (!slide) { let d = mod(Math.atan2(g.vy, g.vx) + Math.PI / 2 - rot + Math.PI, TAU) - Math.PI; rot += d * (1 - Math.exp(-dt * clamp(5 - Math.abs(spin), 0, 5))); }
    if ((trT += dt) > 0.07) { trT = 0; trail.push(g.x, g.y); }
    tally(dt); const m = g.x / M;
    if (!record && g.best && m > g.best) { record = true; snd.good(); say('Devant !', '#ffe14d', 30); w.burst(g.x, g.y, ['#ffe14d', '#ff5d73', '#ffffff'], 24, { sp: 300 }); }
    const z = zi(m); if (z !== zone) { zone = z; if (!seen.has(z)) title = { s: ZONES[z].nom, t: 0, q: g.q > 1.05 && 'Gravité ×' + g.q.toLocaleString('fr-CA', { maximumFractionDigits: 1 }) }; seen.add(z); snd.note(5, { d: 0.4, v: 0.07 }); snd.note(7, { at: 0.1, d: 0.5, v: 0.07 }); }
  }
  const blow = i => mod(g.ft + i.ph, 2.6) < 1.45;

  function update(dt) {
    w.update(dt); if (msg && (msg.t += dt) > 1.1) msg = null; if (title && !msg && appris !== 1 && (title.t += dt) > 2.2) title = null;
    sqv += (-sq * 420 - sqv * 15) * dt; sq += sqv * dt; cage = Math.max(0, cage - dt * 1.6); squash = Math.max(0, squash - dt * 2.4);
    if (g.phase !== 'pose') cam.g = bas();
    if (g.phase === 'moulin') {
      const s0 = g.st; g.st += dt; const ramp = clamp(g.st / 1.6, 0, 1); g.dizzy = clamp((g.st - 3.2) / 2.4, 0, 1);
      const rev = 0.42 + 1.02 * (1 - (1 - ramp) ** 2) + Math.sin((g.st - 3.2) * 3.4) * 0.34 * g.dizzy - 0.34 * g.dizzy;
      g.om = rev * TAU * clamp(g.st / 0.35, 0, 1); g.pow = clamp((rev - 0.42) / 1.02, 0, 1); const a0 = g.a; g.a += g.om * dt;
      if (s0 === 0) env.side(`${g.n}/${THROWS}`);
      const e = elv(g.a); if (lastE > IDEAL + GOOD && e <= IDEAL + GOOD && lastE < 120) { armed = 1; snd.tone(330 + g.pow * 330, 0.06, { type: 'triangle', v: 0.09 }); }
      lastE = e; armed = Math.max(0, armed - dt * 5);
      if (mod(a0, TAU) > mod(g.a, TAU)) { snd.noise(0.2, { v: 0.05 + g.pow * 0.07, f: 260 + g.pow * 700, to: 500 + g.pow * 1300 }); if (g.dizzy) snd.tone(220, 0.3, { v: 0.05, to: 160 }); }
      if (g.st > 7.5 && e < 118 && e > 100) { say('Plus de jus…'); release(); }
    } else if (g.phase === 'vol') {
      ow *= Math.exp(-dt * 3); oa += ow * dt; g.k = Math.min(P.kmax, P.k0 + Math.max(0, g.ft - 5) * P.kup); real = dt; if (appris === 1) g.k = 0.3; fly(dt * g.k);          // le vol s'accélère peu à peu : mêmes trajectoires, plus de nerf
      if (g.phase === 'vol') {
        const h = -g.y, z = clamp((cam.g - view.y0 - 218) / (h + 40), 0.4, clamp(0.9 - g.vx / 3200, 0.6, 0.86));
        cam.z += (z - cam.z) * (1 - Math.exp(-dt * (z < cam.z ? 5 : 1.6))); mx += (118 - mx) * (1 - Math.exp(-dt * 2.2)); cam.ax = mx / W; cam.x = g.x;
        cam.y = -Math.max(0, h - (cam.g - view.y0 - 218) / cam.z);
      }
    } else if (g.phase === 'pose') {
      landT += dt; const k = 1 - Math.exp(-dt * 6); cam.z += ((g.n >= THROWS && view.y1 < 760 ? 1.1 : 1.25) - cam.z) * k;
      if (g.n >= THROWS) cam.g += (clamp(view.y1 - 463, 250, 330) - cam.g) * k;   // la fiche de résultat couvre le bas : l'arrivée remonte
      cam.ax += (0.5 - cam.ax) * k; cam.y *= 1 - k; cam.x += (g.x - cam.x) * k;
      if (landT > 1.35 && g.n < THROWS) back2();
    } else if (g.phase === 'retour') {
      landT += dt; const u = clamp(landT / 0.85, 0, 1), s = u * u * (3 - 2 * u); cam.x = lerp(from, 0, s); cam.z = lerp(lerp(1.25, 0.55, Math.sin(u * Math.PI)), pres(), s); cam.ax = 0.5;
      if (u >= 1) { g.n++; next(); snd.pop(4); w.burst(0, OY + R, '#ffffff', 10, { sp: 170, r: 6, g: 0, life: 0.4 }); }
    }
  }
  const back2 = () => { g.phase = 'retour'; landT = 0; from = g.x; w.p.length = 0; msg = title = null; snd.noise(0.8, { v: 0.1, f: 2200, to: 400 }); snd.tone(700, 0.75, { v: 0.05, to: 180 }); };
  function down() {
    if (g.phase === 'moulin') { if (g.st > 0.3) release(); }
    else if (g.phase === 'vol') flapNow();
    else if (g.phase === 'pose' && landT > 0.45 && g.n < THROWS) back2();
  }

  /* ---------- Dessin ---------- */
  const sx = x => (x - cam.x) * cam.z + W * cam.ax, wx = s => (s - W * cam.ax) / cam.z + cam.x;
  const borne = m => m < FAR ? ZONES[zi(m) + 1].m * M : (FAR + (Math.floor((m - FAR) / LAST) + 1) * LAST) * M;   // fin de la zone, en pixels du monde

  function hill(c, z, h, lo, hi, s) {       // silhouettes de décor, une famille par zone ; base en (0,0)
    const L = light(lo, 0.14), D = dark(lo, 0.1);
    if (z === 0) { ov(c, 0, 20, 190 * s, (90 + h * 90) * s, lo); ov(c, -50 * s, 20, 90 * s, (60 + h * 74) * s, L); for (const q of [-120, 104]) { const y = -10 * s; for (let k = 0; k < 3; k++) poly(c, k % 2 ? D : dark(lo, 0.16), (q - 30 + k * 7) * s, y - k * 26 * s, q * s, y - (52 + k * 26) * s, (q + 30 - k * 7) * s, y - k * 26 * s); } }
    else if (z === 1) { const a = 130 * s, b = (120 + h * 150) * s; c.fillStyle = lo; c.beginPath(); c.roundRect(-a * 0.8, -b, a * 1.6, b + 40, 26 * s); c.fill(); c.fillStyle = L; c.beginPath(); c.roundRect(-a * 0.8, -b, a * 0.7, b + 40, 26 * s); c.fill(); c.fillStyle = D; c.fillRect(-a * 0.8, -b * 0.62, a * 1.6, 12 * s); c.fillRect(-a * 0.8, -b * 0.36, a * 1.6, 7 * s); c.fillStyle = lo; c.beginPath(); c.roundRect(-a * 1.25, -b * 0.4, a * 2.5, b, 20 * s); c.fill(); }
    else if (z === 2) { const b = (140 + h * 190) * s, r = (74 + h * 40) * s; c.fillStyle = D; c.beginPath(); c.roundRect(-15 * s, -b, 30 * s, b + 30, 10 * s); c.fill(); c.fillStyle = lo; c.beginPath(); c.ellipse(0, -b, r, r * 0.8, 0, Math.PI, TAU); c.ellipse(0, -b, r, r * 0.18, 0, 0, Math.PI); c.fill(); ov(c, -r * 0.4, -b - r * 0.4, r * 0.24, r * 0.15, L, -0.5); ov(c, r * 0.3, -b - r * 0.3, r * 0.14, r * 0.1, L); ov(c, 90 * s, 20, 110 * s, 60 * s, lo); }
    else if (z === 3) { const b = (130 + h * 200) * s; for (const [q, k, r] of [[-60, 0.55, -0.3], [52, 0.66, 0.26], [0, 1, 0.03]]) { c.save(); c.translate(q * s, 30); c.rotate(r); const a = 34 * s * (0.6 + k * 0.6), y = b * k; poly(c, D, 0, 0, a, 0, a, -y, 0, -y - a * 1.3); poly(c, L, 0, 0, -a, 0, -a, -y, 0, -y - a * 1.3); poly(c, lo, -a * 0.35, 0, a, 0, a, -y, -a * 0.35, -y - a * 0.8); c.restore(); } }
    else { const b = (90 + h * 210) * s; c.fillStyle = lo; c.beginPath(); c.roundRect(-36 * s, -b, 72 * s, b + 40, [36 * s, 36 * s, 0, 0]); c.roundRect(-110 * s, -b * 0.45, 90 * s, b, [40 * s, 40 * s, 0, 0]); c.fill(); c.fillStyle = D; c.beginPath(); c.roundRect(4 * s, -b + 8 * s, 32 * s, b + 40, [0, 30 * s, 0, 0]); c.fill(); c.fillStyle = hi; for (let k = 0; k < 4; k++) if (hash(k + (h * 999 | 0)) > 0.4) c.fillRect((-22 + (k % 2) * 24) * s, (-b + 44 * s + k * 30 * s), 10 * s, 13 * s); }
  }
  function layer(c, z, p, wd, s, y, col, kz) {
    const k = 1 + (cam.z - 0.8) * kz, sc = cam.x * p, ax = W * cam.ax, hi = '#ffe08a', yb = cam.g + y - cam.y * cam.z * p * 1.3;
    for (let i = Math.floor((sc + (view.x0 - ax) / k) / wd) - 1; i <= Math.ceil((sc + (view.x1 - ax) / k) / wd) + 1; i++) {
      const h = hash(i * 7 + (p * 100 | 0)); c.save(); c.translate(ax + (i * wd + h * wd * 0.4 - sc) * k, yb); c.scale(k, k); hill(c, z, h, col, hi, s); c.restore();
    }
    c.fillStyle = col; c.fillRect(view.x0 - 20, yb + 8, view.x1 - view.x0 + 40, 400);
  }
  function sky(c, t, z) {
    const high = clamp((-cam.y) / 700, 0, 1), base = mix(ZONES[z].sky, '#140a2e', Math.round(high * 12) / 20), X = view.x1 - view.x0, Y = view.y1 - view.y0; c.fillStyle = base; c.fillRect(view.x0 - 20, view.y0 - 20, X + 40, Y + 40);   // marge pour la secousse
    const px = 316 - mod(cam.x * 0.012, 60), py = 205; for (const [r, k] of [[330, 0.05], [225, 0.1], [140, 0.16]]) ov(c, px, py, r, r, light(base, k));
    const n = z === 4 ? 1 : 0.3 + high; c.fillStyle = light(base, 0.55);
    for (let i = 0; i < 46 * n; i++) { const s = 1 + hash(i * 3) * 1.7; c.beginPath(); c.arc(view.x0 + mod(hash(i) * X - cam.x * 0.02, X), view.y0 + hash(i + 99) * (cam.g - view.y0 - 120), s * (0.8 + 0.3 * Math.sin(t * 2 + i)), 0, TAU); c.fill(); }
    const P = light(base, 0.4); ov(c, px, py, 58, 58, dark(P, 0.16)); c.save(); c.beginPath(); c.arc(px, py, 58, 0, TAU); c.clip(); ov(c, px - 13, py - 13, 58, 58, P); ov(c, px - 20, py + 12, 15, 9, light(base, 0.28)); ov(c, px + 14, py - 22, 9, 6, light(base, 0.28)); c.restore();
    c.strokeStyle = light(base, 0.7); c.lineWidth = 9; c.beginPath(); c.ellipse(px, py, 96, 22, -0.3, -0.35, Math.PI + 0.35); c.stroke();
  }
  function clouds(c, z) {
    const p = 0.55, wd = 420, k = 0.4 + cam.z * 0.6, col = light(ZONES[z].sky, z === 4 ? 0.2 : 0.45), lo = light(ZONES[z].sky, z === 4 ? 0.1 : 0.28);
    for (let i = Math.floor((cam.x * p - 700) / wd); i < (cam.x * p + 1100) / wd; i++) {
      const h = hash(i + 500), x = W * cam.ax + (i * wd - cam.x * p) * k, y = cam.g - (330 + h * 620) * k - cam.y * cam.z * 0.8, s = (0.7 + h * 0.5) * k; if (x < view.x0 - 130 || x > view.x1 + 130 || y < view.y0 - 60) continue;
      for (const [cc, d] of [[lo, 8], [col, 0]]) { c.fillStyle = cc; c.beginPath(); c.roundRect(x - 80 * s, y - 18 * s + d * s, 160 * s, 36 * s, 18 * s); c.arc(x - 22 * s, y - 20 * s + d * s, 34 * s, 0, TAU); c.arc(x + 28 * s, y - 14 * s + d * s, 25 * s, 0, TAU); c.fill(); }
    }
  }
  function scene(c, t, z) { sky(c, t, z); layer(c, z, 0.12, 250, 0.8, -46, ZONES[z].far, 0.3); clouds(c, z); layer(c, z, 0.3, 330, 0.62, -14, ZONES[z].mid, 0.5); }
  function buried(c, x, y, k, f, h) {        // trouvailles enfouies
    const d = light(f, 0.4), e = dark(f, 0.35); c.save(); c.translate(x, y); c.rotate((h - 0.5) * 0.9);
    if (k === 0) { line(c, d, 8, -17, 0, 17, 0); for (const [q, r] of [[-20, -6], [-20, 6], [20, -6], [20, 6]]) ov(c, q, r, 7, 7, d); }
    else if (k === 1) { ov(c, -22, 0, 13, 11, d); ov(c, -25, -2, 3.4, 3.4, e); line(c, d, 5, -10, 0, 26, 0); for (const q of [-2, 8, 18]) line(c, d, 4, q, -9 + q * 0.2, q + 3, 0, q, 9 - q * 0.2); poly(c, d, 24, 0, 37, -10, 34, 0, 37, 10); }
    else if (k === 2) { poly(c, '#ff5d73', -16, -4, -8, -14, 8, -14, 16, -4, 0, 15); poly(c, '#ff9fae', -16, -4, -8, -14, 0, -14, -5, -4, 0, 15); }
    else if (k === 3) { c.fillStyle = d; c.beginPath(); c.roundRect(-14, -22, 19, 34, 5); c.roundRect(-14, -2, 34, 16, 8); c.fill(); c.fillStyle = e; c.fillRect(-14, 11, 32, 4); c.fillRect(-14, -16, 19, 4); }
    else { ov(c, 0, 0, 34, 20, e); ov(c, 4, 5, 20, 11, d); ov(c, -13, 3, 10, 9, d); line(c, e, 2.4, -18, 3, -12, 4); line(c, d, 5, 20, 10, 27, 2); }
    c.restore();
  }
  function soil(c) {                        // dans le repère du monde
    const x0 = wx(view.x0) - 40, x1 = wx(view.x1) + 40, yb = (view.y1 - cam.g) / cam.z + 60; let a = x0;
    while (a < x1) {
      const m = a / M, i = zi(m), z = ZONES[i], end = borne(m), b = Math.min(x1, end), W2 = b - a;
      c.fillStyle = z.front; c.fillRect(a, 0, W2 + 1, yb); c.fillStyle = dark(z.front, 0.16); c.fillRect(a, 104, W2 + 1, yb); c.fillStyle = dark(z.front, 0.3); c.fillRect(a, 196, W2 + 1, yb);
      c.fillStyle = z.top; c.fillRect(a, -14, W2 + 1, 42); c.fillStyle = light(z.front, 0.24); c.fillRect(a, 28, W2 + 1, 7);
      if (b === end && end < x1) { const n = ZONES[zi(end / M + 1)]; for (let q = 0; q < 3; q++) ov(c, end, -7 + q * 14, 13, 7, n.top); }
      a = b + 0.01;
    }
    for (let i = Math.floor(x0 / 74) - 1; i * 74 < x1 + 60; i++) {
      const h = hash(i + 77), h2 = hash(i + 7777), x = i * 74 + h * 50, z = ZONES[zi(Math.max(0, x / M))];
      c.fillStyle = z.deco; if (h < 0.5) { c.beginPath(); c.roundRect(x, 2 + h2 * 14, 22 + h * 40, 6, 3); c.fill(); } else for (const q of [-7, 0, 7]) line(c, z.deco, 4, x + q * 0.5, -8, x + q, -15 - (q ? 0 : 5));
      c.fillStyle = z.top; c.beginPath(); c.roundRect(x - 20, 14, 40 + h * 24, 24 + h2 * 16, 11); c.fill();      // coulures du dessus sur la tranche
      if (h2 < 0.3) ov(c, x + 10, 76 + h * 60, 13 + h * 10, 8 + h * 5, light(z.front, 0.13)); else if (h2 > 0.8) buried(c, x, 130 + h * 26, (h2 * 1000 | 0) % 5, z.front, h);
    }
    for (let i = Math.max(1, Math.floor(x0 / (25 * M))); i * 25 * M < x1; i++) {        // bornes de distance peintes sur la tranche
      const x = i * 25 * M, z = ZONES[zi(x / M)], big = i % 2 === 0; c.fillStyle = light(z.front, 0.65); c.beginPath(); c.roundRect(x - 3, 40, 6, big ? 16 : 10, 3); c.fill();
      if (big) label(c, nf(i * 25), x, 80, 31, '#ffffff', dark(z.front, 0.62));
    }
  }

  function thing(c, i, t) {
    const dt = g.ft - i.hit, hit = dt >= 0 && dt < 0.9 && i.hit >= 0, s = hit ? Math.exp(-dt * 5) * Math.cos(dt * 26) : 0;
    c.save();
    if (i.k === 'champi') {
      c.translate(i.x, 6); c.scale(1 + s * 0.3, 1 - s * 0.45 + Math.sin(t * 2.2 + i.ph) * 0.015); ov(c, 8, 2, 40, 9, 'rgba(20,10,46,.2)');
      c.fillStyle = '#e8c9a8'; c.beginPath(); c.roundRect(-19, -44, 38, 48, 13); c.fill(); c.fillStyle = '#fff1dc'; c.beginPath(); c.roundRect(-19, -44, 25, 48, 13); c.fill();
      const col = '#ff4d5f'; c.fillStyle = dark(col, 0.3); c.beginPath(); c.ellipse(0, -36, 60, 13, 0, 0, Math.PI); c.ellipse(0, -36, 60, 36, 0, Math.PI, TAU); c.fill(); c.save(); c.clip(); ov(c, -7, -42, 60, 32, col); for (const [x, y, r] of [[-30, -48, 9], [2, -58, 11], [32, -44, 8], [-4, -34, 6]]) ov(c, x, y, r * 1.2, r * 0.8, '#ffffff'); c.restore();
      for (const q of [-7, 7]) { if (hit) ov(c, q, -14, 3.4, 4.4, INK); else { c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.arc(q, -15, 3.4, 0.2, Math.PI - 0.2); c.stroke(); } }
    } else if (i.k === 'flaque') {
      c.translate(i.x, 0); const a = '#8a3ffc', b = '#b07bff', wv = Math.sin(t * 2 + i.ph) * 2 + s * 8; c.fillStyle = dark(a, 0.25); c.beginPath(); c.ellipse(0, 6, 86, 15, 0, 0, TAU); for (const [x, h] of [[-52, 34], [-18, 54 + wv], [20, 40], [54, 28 - wv]]) c.roundRect(x - 10, 6, 20, h, 10); c.fill();
      ov(c, -3, 2, 80, 10, a); ov(c, -34, -1, 22, 4, b); ov(c, 26, 3, 12, 3, b); for (const q of [0, 1, 2]) { const u = mod(t * 0.6 + q * 0.37 + i.ph, 1); ov(c, -40 + q * 40, -2 - u * 8, 9 * u, 8 * u, u > 0.9 ? b : a); if (u > 0.4 && u <= 0.9) ov(c, -43 + q * 40, -5 - u * 8, 2.4, 2, '#ffffff'); }
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(-9, 20, 7, 0, TAU); c.arc(9, 20, 7, 0, TAU); c.fill(); ov(c, -7, 21, 3, 3, INK); ov(c, 7, 21, 3, 3, INK);
    } else if (i.k === 'mouton') {
      const v = Math.cos(g.ft * 0.9 + i.ph), x = i.x + Math.sin(g.ft * 0.9 + i.ph) * 46, d = v < 0 ? -1 : 1, st = Math.sin(t * 9 + i.ph) * 4; c.translate(x, 6); ov(c, 6, 1, 40, 8, 'rgba(20,10,46,.2)'); c.scale(d * (1 + s * 0.35), 1 - s * 0.5);
      for (const [q, k] of [[-20, 1], [-8, -1], [10, 1], [21, -1]]) line(c, INK, 7, q, -16, q + st * k, -1);
      const wool = (col, ox, oy) => { c.fillStyle = col; c.beginPath(); for (const [q, y, r] of [[-26, -30, 16], [-12, -43, 17], [10, -44, 17], [25, -32, 16], [12, -20, 15], [-12, -20, 15], [0, -32, 20]]) { c.moveTo(q + ox + r, y + oy); c.arc(q + ox, y + oy, r, 0, TAU); } c.fill(); };
      wool('#c9c2ea', 0, 2); wool('#ffffff', -2, -2); ov(c, 38, -36, 14, 16, INK); ov(c, 29, -45, 9, 5, INK, -0.6); ov(c, 42, -39, hit ? 5.5 : 4, hit ? 6 : 4.5, '#ffffff'); ov(c, 43.5, -38, 2, 2.4, INK); ov(c, 47, -28, 3, 2, '#ff9ec4');
    } else if (i.k === 'geyser') {
      const on = blow(i), u = mod(g.ft + i.ph, 2.6), col = '#7a6a9c', H = on ? 250 * ease(clamp(u / 0.18, 0, 1)) * (u > 1.2 ? clamp((1.45 - u) / 0.25, 0, 1) : 1) : 0, near = !on && u > 2; c.translate(i.x, 4);
      if (H > 4) { for (const [ww, cc, o] of [[25, '#7fcfff', 0], [15, '#dff5ff', -3]]) { c.fillStyle = cc; c.beginPath(); c.roundRect(o - ww * 0.7, -26 - H, ww * 1.4, H + 6, 8); c.fill(); ov(c, o - ww * 0.8, -26 - H + Math.sin(t * 22) * 4, ww * 0.9, ww * 0.9, cc); ov(c, o + ww * 0.8, -28 - H - Math.sin(t * 19) * 4, ww * 0.85, ww * 0.85, cc); ov(c, o, -38 - H, ww, ww, cc); } for (let q = 0; q < 5; q++) { const k = mod(t * 1.7 + q * 0.2, 1); ov(c, (q - 2) * 17 * (0.5 + k), -30 - H + k * k * H, 5 * (1 - k * 0.5), 6 * (1 - k * 0.5), '#ffffff'); } }
      const j = near ? Math.sin(t * 60) * 1.6 : 0; poly(c, dark(col, 0.25), -42 + j, 2, -18 + j, -28, 18 + j, -28, 42 + j, 2); poly(c, light(col, 0.12), -42 + j, 2, -18 + j, -28, 0 + j, -28, -8 + j, 2); ov(c, j, -28, 18, 5.5, dark(col, 0.6)); if (near || on) for (const q of [-8, 5]) ov(c, q + j, -31 - Math.abs(Math.sin(t * 12 + q)) * 7, 5, 5, '#dff5ff');
    } else if (i.k === 'ver') {
      const eat = ride?.i === i, u = eat ? ride.t / ride.d : 0, out = eat ? 1 : hit ? 1 - dt / 0.9 : 0, pk = eat ? 0 : clamp(Math.sin(t * 1.4 + i.ph) * 2, 0, 1) * 14, col = '#ff8fbd', y = eat ? -34 + Math.sin(u * 30) * 5 : out ? -50 * out : 6 - pk, z = ZONES[zi(i.x / M)]; c.translate(i.x, 4);
      ov(c, 0, 0, 68, 17, z.front); ov(c, 0, -3, 66, 14, light(z.top, 0.3)); ov(c, 0, 0, 54, 10, dark(z.front, 0.62));
      c.save(); c.beginPath(); c.rect(-90, -200, 180, 200); c.ellipse(0, 0, 54, 10, 0, 0, Math.PI); c.clip(); const f = eat ? 1 + Math.sin(u * 30) * 0.12 : 1; c.scale(f, 1);
      c.fillStyle = dark(col, 0.24); c.beginPath(); c.roundRect(-34, y - 14, 68, 120, 32); c.fill(); c.fillStyle = col; c.beginPath(); c.roundRect(-34, y - 14, 52, 120, 30); c.fill(); for (const q of [26, 44]) line(c, dark(col, 0.24), 4, -30, y + q, 30, y + q);
      for (const q of [-12, 12]) { ov(c, q, y, 9, eat ? 3 : 10, '#ffffff'); if (!eat) ov(c, q + 2, y - 3, 4, 5, INK); } if (eat) ov(c, 0, y + 14, 10 + Math.sin(u * 40) * 4, 4, INK); else if (out > 0.3) ov(c, 0, y + 15, 12, 9, INK); c.restore();
    } else if (i.k === 'cactus') {
      const a = '#1f9a63', b = dark(a, 0.28), L = light(a, 0.22); c.translate(i.x, 6); ov(c, 8, 1, 30, 7, 'rgba(20,10,46,.2)'); c.rotate(s * 0.25);
      line(c, b, 19, 18, -30, 36, -34, 37, -52); line(c, b, 17, -16, -24, -33, -28, -34, -42); c.fillStyle = b; c.beginPath(); c.roundRect(-20, -80, 40, 84, 20); c.fill(); c.fillStyle = a; c.beginPath(); c.roundRect(-20, -80, 29, 84, 16); c.fill(); line(c, L, 4, -12, -62, -12, -20);
      for (const [q, y, d] of [[-22, -60, -1], [-21, -12, -1], [21, -66, 1], [22, -14, 1], [46, -46, 1], [-43, -36, -1], [-6, -82, -0.3], [10, -80, 0.6]]) line(c, '#ffffff', 3, q, y, q + d * 8, y - 5); for (const q of [-5, 8]) ov(c, q, -52, 3.2, 4, INK); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(2, -34, 5, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); ov(c, -2, -82, 7, 5, '#ff7ab8'); ov(c, 6, -83, 6, 4, '#ffb3d9');
    } else if (i.k === 'ballon') {
      if (i.hit >= 0) { c.restore(); return; } const y = Math.sin(t * 1.6 + i.ph) * 7; c.translate(i.x, i.y + y); for (const [q, yy, col] of [[-19, -18, '#ff5d73'], [19, -16, '#ffd23f'], [0, -34, '#ffffff']]) { line(c, INK, 2, q, yy + 22, 0, 30); ov(c, q, yy, 20, 24, dark(col, 0.2)); ov(c, q - 2.5, yy - 3, 17, 20.5, col); ov(c, q - 8, yy - 10, 4, 6, light(col, 0.7), 0.5); }
      wing(c, 0, 38, 1.5, true);
    } else if (i.k === 'satellite') {
      const a = i.hit >= 0 ? dt * 9 : Math.sin(t * 0.8 + i.ph) * 0.25, y = i.hit >= 0 ? dt * dt * 500 : 0; if (y > 1200) { c.restore(); return; } c.translate(i.x, i.y + y); c.rotate(a - 0.3); line(c, '#cfd6ee', 7, -70, 0, 70, 0);
      for (const q of [-1, 1]) { c.fillStyle = dark('#3b5bdb', 0.35); c.beginPath(); c.roundRect(q * 50 - 25, -17, 50, 38, 5); c.fill(); c.fillStyle = '#4f7bff'; c.beginPath(); c.roundRect(q * 50 - 25, -20, 50, 35, 5); c.fill(); c.fillStyle = '#a9c1ff'; c.fillRect(q * 50 - 25, -4, 50, 3); c.fillRect(q * 50 - 2, -20, 3, 35); }
      c.fillStyle = '#c98a00'; c.beginPath(); c.roundRect(-21, -22, 42, 46, 10); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.roundRect(-21, -24, 42, 40, 10); c.fill(); ov(c, -7, -6, 3.4, 5, INK); ov(c, 8, -6, 3.4, 5, INK); line(c, '#cfd6ee', 4, 0, -24, 0, -40); ov(c, 0, -42, 6, 6, Math.sin(t * 6) > 0 ? '#ff4d5f' : '#ffffff');
    } else {
      const go = i.hit >= 0, x = i.x + (i.go || 0), gone = i.off ? g.ft - i.off : 0; if (go && (!ride || ride.i !== i) && gone > 2) { c.restore(); return; } c.translate(x + gone * 300, i.y - gone * gone * 500 + Math.sin(t * 2 + i.ph) * 6); c.rotate(go ? 0.12 : 0);
      if (!go || ride?.i === i) { c.globalAlpha = 0.45; poly(c, '#d9ff8a', -26, 10, 26, 10, 54, 122, -54, 122); c.globalAlpha = 1; }
      ov(c, 0, -14, 34, 32, '#bff3ff'); ov(c, -10, -26, 9, 6, '#ffffff', -0.6); ov(c, 0, -14, 15, 17, '#6bd66b'); for (const q of [-6, 6]) ov(c, q, -17, 4.2, 6, INK, q * 0.04); ov(c, 0, 8, 76, 21, dark('#c65bff', 0.32)); ov(c, -4, 2, 72, 16, '#c65bff'); ov(c, -26, -4, 24, 4, light('#c65bff', 0.45)); for (let q = -2; q < 3; q++) ov(c, q * 28, 12 - Math.abs(q) * 3, 5.5, 5, (Math.floor(t * 6) + q) % 2 ? '#ffe14d' : '#ffffff');
    }
    c.restore();
  }
  function wing(c, x, y, s, on) {           // réserve de battements : une petite aile chacun
    c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(-10, 8); c.quadraticCurveTo(-12, -9, 12, -10); c.quadraticCurveTo(11, -4, 6, -3); c.quadraticCurveTo(8, 1.5, 1.5, 2.5); c.quadraticCurveTo(2, 7, -10, 8); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.fillStyle = on ? '#ffffff' : '#4b3d75'; c.fill(); c.restore();
  }


  function drum(c, y, r, r2, h, col) {      // cylindre vu presque de profil : base en y, rayon r en bas, r2 en haut
    const k = 0.2; c.fillStyle = dark(col, 0.28); c.beginPath(); c.ellipse(0, y, r, r * k, 0, 0, Math.PI); c.ellipse(0, y - h, r2, r2 * k, 0, Math.PI, TAU); c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath(); c.ellipse(0, y, r, r * k, 0, 1.25, Math.PI); c.lineTo(-r2, y - h); c.lineTo(r2 * 0.32, y - h); c.closePath(); c.fill(); ov(c, 0, y - h, r2, r2 * k, light(col, 0.22));
  }
  function stand(c, t) {                    // socle, filet, Octave
    const bend = Math.sin(cage * 14) * cage * 30;
    line(c, '#ffffff', 9, FILET, 8, FILET, -400); line(c, '#cfe0f5', 3, FILET + 3, 4, FILET + 3, -396); c.strokeStyle = '#ffffff'; c.lineWidth = 2.4; c.beginPath(); for (let q = 0; q <= 10; q++) { const y = -q * 39 - 4, k = Math.sin(q / 10 * Math.PI); c.moveTo(FILET - 40, y - 20); c.quadraticCurveTo(FILET - 20 - bend * k, y - 10, FILET, y); if (q < 10) { c.moveTo(FILET - 40, y - 20); c.lineTo(FILET, y - 39); } } c.stroke(); line(c, '#ffffff', 7, FILET - 40, -12, FILET - 40, -414); ov(c, FILET, -404, 9, 9, '#ff4d5f');
    ov(c, 14, 8, 92, 17, 'rgba(20,10,46,.18)'); drum(c, 6, 80, 80, 20, '#7b6be0'); drum(c, -16, 60, 50, 112, '#ff7a1a'); drum(c, -128, 72, 76, 18, '#7b6be0');
    c.save(); c.translate(0, -62); ov(c, 0, 2, 41, 41, dark('#ff7a1a', 0.5)); ov(c, 0, 0, 38, 38, '#fff6e6');     // cadran de puissance
    const A = u => Math.PI * (0.85 + u * 1.3); for (const [a, b, col] of [[0, 0.36, '#bfe3ff'], [0.38, 0.76, '#3ad6a0'], [0.78, 1, '#ff4d5f']]) { c.strokeStyle = col; c.lineWidth = 10; c.lineCap = 'butt'; c.beginPath(); c.arc(0, 0, 28, A(a), A(b)); c.stroke(); }
    const u = g.phase === 'moulin' ? clamp(g.pow * 0.74 * (1 - g.dizzy) + g.dizzy * (0.9 + Math.sin(t * 17) * 0.06), 0, 1) : 0, an = A(u); line(c, INK, 6, 0, 0, Math.cos(an) * 27, Math.sin(an) * 27); ov(c, 0, 0, 7, 7, INK); c.restore();
    const spinU = g.phase === 'moulin', a = spinU ? g.a + swing(t) : g.phase === 'retour' ? Math.PI / 2 : oa + Math.sin(t * 6) * 0.16, hx = Math.cos(a), hy = Math.sin(a), wob = g.dizzy * 9, bx = -hx * (4 + g.pow * 12) * (spinU ? 1 : 0.3) + Math.sin(t * 5) * wob, by = -Math.max(0, -hy) * 5 + squash * 26;
    if (spinU) {                            // piste : la bonne fenêtre est épaisse et fléchée, le reste pointillé
      c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 6; c.lineCap = 'round'; c.setLineDash([1, 17]); c.beginPath(); c.arc(0, OY, R, 0, TAU); c.stroke(); c.setLineDash([]);
      const q = d => (-90 - d) * TAU / 360, k = armed * 5; for (const [d, ww, col] of [[GOOD, 38 + k, INK], [GOOD, 29 + k, '#3ad6a0'], [PERF, 29 + k, '#ffe14d']]) { c.strokeStyle = col; c.lineWidth = ww; c.lineCap = 'butt'; const o = col === INK ? 0.05 : 0; c.beginPath(); c.arc(0, OY, R, q(IDEAL + d) - o, q(IDEAL - d) + o); c.stroke(); }
      const m = q(IDEAL), dir = -IDEAL * TAU / 360; c.save(); c.translate(Math.cos(m) * R, OY + Math.sin(m) * R); c.rotate(dir); for (let j = 0; j < 4; j++) { const v = mod(t * 1.4 - j * 0.25, 1); c.globalAlpha = 0.35 + 0.65 * v; line(c, '#ffffff', 6, 34 + j * 20, -8, 42 + j * 20, 0, 34 + j * 20, 8); } c.globalAlpha = 1; line(c, INK, 5, -5, -8, 4, 0, -5, 8); c.restore();
    }
    const tx = hx * (R - (spinU ? 22 : 6)), ty = OY + hy * (R - (spinU ? 22 : 6)), lag = spinU ? 10 + g.pow * 20 : 26, cx = tx * 0.45 + hy * lag, cy = lerp(OY + 10, ty, 0.45) - hx * lag, ok = spinU ? g.dizzy > 0.6 || (g.dizzy > 0.12 && Math.sin(t * 14) > 0) ? '#86cf57' : '#ff5d73' : '#ff5d73';
    c.lineCap = 'round'; for (const [col, ww] of [[dark(ok, 0.3), 21], [dark(ok, 0.1), 15]]) { c.strokeStyle = col; c.lineWidth = ww; c.beginPath(); c.moveTo(bx * 0.6, OY + 6 + by); c.quadraticCurveTo(cx, cy, tx, ty); c.stroke(); }
    for (let j = 1; j < 5; j++) { const v = 0.35 + j * 0.13, p = (1 - v) ** 2, r = 2 * v * (1 - v), s = v * v; ov(c, p * bx * 0.6 + r * cx + s * tx, p * (OY + 6 + by) + r * cy + s * ty, 3.6, 3.6, light(ok, 0.45)); }
    c.save(); c.translate(bx, OY + 30 + by); c.rotate(-hx * 0.1 * (spinU ? 1 + g.pow : 0.4) + Math.sin(t * 6) * 0.12 * g.dizzy); c.scale(1 + squash * 0.25, 1 - squash * 0.32); octave(c, { t, col: ok, mood: spinU ? (g.st ? 'effort' : 'grogne') : squash ? 'effort' : 'content', look: spinU ? hx : 1 });
    if (g.dizzy > 0.15) for (const q of [-13, 13]) { const yy = -9 + Math.sin(t * 2.4) * 1.5; ov(c, q, yy, 11.5, 11.5, '#ffffff'); c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); for (let j = 0; j < 22; j++) c.lineTo(q + Math.cos(j * 0.62 + t * 9) * j * 0.42, yy + Math.sin(j * 0.62 + t * 9) * j * 0.42); c.stroke(); }
    c.restore(); ov(c, tx, ty, 9, 9, light(ok, 0.3));
  }
  const swing = t => Math.sin(t * 2.3) * 0.42 * Math.exp(-g.st * 9);

  function flag(c, x, s, col, t, h = 74) {
    line(c, INK, 8, x, 6, x, -h); line(c, '#ffffff', 4, x, 6, x, -h); const v = Math.sin(t * 5 + x) * 4; for (const [cc, o] of [[INK, 3], [col, 0]]) { c.fillStyle = cc; c.beginPath(); c.moveTo(x - o * 0.5, -h - 2 - o); c.quadraticCurveTo(x + 22, -h - 8 + v - o, x + 42 + o, -h + 2 + v - o); c.lineTo(x + 42 + o, -h + 26 + v + o); c.quadraticCurveTo(x + 22, -h + 18 + v + o, x - o * 0.5, -h + 24 + o); c.fill(); }
    label(c, s, x + 21, -h + 11 + v * 0.7, 17, '#ffffff');
  }
  function hero(c, t) {
    const k = g.phase === 'moulin'; let x = g.x, y = g.y, r = rot, s = clamp(1.15 / cam.z, 1.3, 2.7), mood = hurt > 0 ? 'ko' : g.vy < -30 || slide ? 'joie' : g.tg < 0.9 ? 'peur' : 'ok', f = flap;
    if (k) { const a = g.a + swing(t); x = Math.cos(a) * R; y = OY + Math.sin(a) * R; r = a - Math.PI / 2 + Math.PI; s = 1.2 * (g.n > 1 ? back(clamp(g.st / 0.28, 0, 1)) : 1); mood = g.st || Math.sin(t * 0.9) > 0 ? 'peur' : 'ok'; f = 0.5 + Math.sin(t * 13) * 0.5; if (g.pow > 0.25) for (let j = 1; j < 4; j++) { const b = a - j * 0.2 * (0.5 + g.pow); c.globalAlpha = 0.3 - j * 0.07; ov(c, Math.cos(b) * (R + 8), OY + Math.sin(b) * (R + 8), 20 - j * 3, 20 - j * 3, '#ffffff'); } c.globalAlpha = 1; }
    else if (g.phase === 'retour' || (ride && ride.i.k === 'ver')) return;
    else if (g.phase === 'pose') {
      const h = Math.abs(Math.sin(Math.min(landT * 7, Math.PI))) * 16 * Math.exp(-landT * 2); s = 1.35; mood = 'ko';
      if (pose === 'plante') { // tête dans le sol, jambes qui gigotent
        c.save(); c.beginPath(); c.rect(x - 90, -200, 180, 202); c.clip(); c.translate(x, -10 - h); c.rotate(Math.PI + 0.16 + Math.sin(t * 15) * 0.09 * Math.exp(-landT * 0.5)); c.scale(s * (1 + sq * 0.4), s * (1 - sq * 0.4)); c.translate(0, 2); pepin(c, { mood, t, flap: 0.6 + Math.sin(t * 13) * 0.4 });
        for (const q of [-1, 1]) { const k = Math.sin(t * 15 + q) * 5; line(c, '#c7611f', 7.5, q * 5, 14, q * 8 + k, 22, q * 9 + k * 1.6, 29); ov(c, q * 9 + k * 1.6, 31, 6, 4.5, '#ffffff'); } c.restore();
        const z = ZONES[zi(x / M)]; for (const [q, w2] of [[-27, 17], [25, 18], [0, 23]]) ov(c, x + q, 2, w2, w2 * 0.5, z.deco); ov(c, x - 5, -2, 22, 8, z.top); return;
      }
      if (pose === 'plat') { r = 1.62; y = -13 - h; } else { r = 0.08 + Math.sin(t * 3) * 0.05; y = -28 - h; mood = landT > 0.8 && g.dist >= g.best ? 'joie' : 'ko'; if (mood === 'joie') f = 0.5 + Math.sin(t * 14) * 0.5; }
    }
    if (g.phase !== 'moulin' && !ride && g.y < -30) { const u = clamp(1 + g.y / 1400, 0.35, 1); ov(c, x, 4, 26 * u * s, 6 * u * s, 'rgba(20,10,46,.28)'); }
    c.save(); c.translate(x, y); if (g.phase === 'vol' || g.phase === 'pose') c.scale(1 + sq * 0.7, 1 - sq * 0.7); c.rotate(r); const v = g.phase === 'vol' && !ride ? clamp(Math.hypot(g.vx, g.vy) / 7500, 0, 0.14) : 0; c.scale(s * (1 - v), s * (1 + v)); pepin(c, { mood, t, flap: f }); c.restore();
    if (g.phase === 'pose' && mood === 'ko') for (let j = 0; j < 3; j++) { const a = t * 4 + j * TAU / 3, px = x + (pose === 'plat' ? 14 : 0) + Math.cos(a) * 32, py = y - 44 + Math.sin(a) * 9; c.save(); c.translate(px, py); c.rotate(t * 3); c.fillStyle = '#ffe14d'; c.beginPath(); for (let q = 0; q < 10; q++) c.lineTo(Math.cos(q * TAU / 10) * (q % 2 ? 4 : 9), Math.sin(q * TAU / 10) * (q % 2 ? 4 : 9)); c.fill(); c.restore(); }
  }

  env.side(`1/${THROWS}`);
  function draw(c, t) {
    const mg = Math.max(0, wx(view.x0) / M), cut = sx(borne(mg)); scene(c, t, zi(mg));
    if (cut < view.x1 + 30) {               // changement de zone : une coupe franche qui traverse l'écran, comme une case de BD
      const edge = () => { for (let y = view.y0 - 10; y <= cam.g + 30; y += 12) c.lineTo(cut + Math.sin(y * 0.03 + 1) * 12, y); };
      c.save(); c.beginPath(); edge(); c.lineTo(view.x1 + 40, cam.g + 30); c.lineTo(view.x1 + 40, view.y0 - 10); c.closePath(); c.clip(); scene(c, t, zi(borne(mg) / M + 1)); c.restore();
      c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); edge(); c.stroke();
    }
    c.save(); c.translate(W * cam.ax, cam.g); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
    const x0 = wx(view.x0) - 130, x1 = wx(view.x1) + 130; soil(c); if (x0 < 200) stand(c, t);
    ghosts.forEach((p, n) => { c.fillStyle = 'rgba(255,255,255,.5)'; for (let j = 0; j < p.length; j += 4) if (p[j] > x0 && p[j] < x1) { c.beginPath(); c.arc(p[j], p[j + 1], (n ? 2.6 : 3.4) / cam.z ** 0.5, 0, TAU); c.fill(); } });
    for (const i of items) if (!i.y && i.x > x0 && i.x < x1) thing(c, i, t);
    for (const m of g.marks) if (m.x > x0 && m.x < x1 && (g.phase !== 'pose' || m.n !== g.n || landT > 0.35)) flag(c, m.x + (m.n === g.n ? 34 : 0), m.n, Math.round(m.x / M) >= g.best ? '#ff7a1a' : '#7b6be0', t, m.n === g.n && g.phase === 'pose' ? 74 * back(clamp((landT - 0.35) / 0.25, 0, 1)) : 74);
    const fly1 = g.phase === 'vol' && !ride && !slide;
    if (fly1 && g.vy > -160 && g.lx < x1 && g.lx > 110) {  // l'anneau se referme sur la cible : taper quand les deux se touchent
      const y = g.on ? -g.on.top + 2 : 2, hot = g.tg < g.win, k = 1 / cam.z ** 0.6, r = (24 + clamp(g.tg - PILE * (g.k || 1), 0, 1.1) * 74) * k; for (const [col, ww] of [[INK, 9], [hot || perf ? '#ffe14d' : '#ffffff', 5]]) { c.strokeStyle = col; c.lineWidth = ww * k; c.beginPath(); c.ellipse(g.lx, y, 22 * k, 7 * k, 0, 0, TAU); c.stroke(); c.lineWidth = ww * 0.7 * k; c.beginPath(); c.ellipse(g.lx, y, r, r * 0.32, 0, 0, TAU); c.stroke(); }
    }
    if (g.phase === 'vol') for (let j = Math.max(0, trail.length - 28); j < trail.length; j += 2) { const u = 1 - (trail.length - j) / 30; c.globalAlpha = 0.75 * u; ov(c, trail[j], trail[j + 1], (3 + 6 * u) / cam.z ** 0.5, (3 + 6 * u) / cam.z ** 0.5, '#ffffff'); } c.globalAlpha = 1;
    for (const i of items) if (i.y && i.x + (i.go || 0) > x0 && i.x < x1) thing(c, i, t);
    hero(c, t); w.draw(c); c.restore();

    if (g.phase === 'vol') {
      if (g.vx > 620) for (let j = 0; j < 7; j++) { const x = view.x1 + 60 - mod(t * 1500 + hash(j) * 900, view.x1 - view.x0 + 200), y = 120 + hash(j + 40) * 400; line(c, 'rgba(255,255,255,.35)', 3, x, y, x + 60, y); }
      if (!ride) { const x = sx(g.x), y = cam.g + (g.y - cam.y) * cam.z - 64, n = Math.max(4, g.flaps); for (let j = 0; j < n; j++) wing(c, x + (j - (n - 1) / 2) * 25, y - (1 - Math.abs(j - (n - 1) / 2) / n * 2) * 7, 0.92 + (j === g.flaps ? flap * 0.7 : j === g.flaps - 1 ? gain * 0.9 : 0), j < g.flaps); }
      if (g.n > 1) label(c, nf(Math.max(0, g.x / M)) + ' m', W / 2, view.y1 - 36, 29, record ? '#ffe14d' : '#ffffff');
    }
    if (g.phase === 'pose') { const u = clamp(landT / 0.25, 0, 1), y = Math.max(view.y0 + 100, cam.g - 205); label(c, nf(g.dist) + ' m', W / 2, y, 58 * back(u), g.dist >= g.best && g.n > 1 ? '#ffe14d' : '#ffffff'); if (landT > 0.3) label(c, g.dist >= g.best && g.n > 1 ? 'Meilleur lancer !' : cause || (nets < 4 ? 'Tape quand l’anneau se ferme.' : 'Enchaîne les parfaits.'), W / 2, y + 46, 18); }
    if (title && !msg && appris !== 1) {
      const u = clamp(title.t / 0.3, 0, 1) * clamp((2.2 - title.t) / 0.3, 0, 1), y = view.y0 + 106 - (1 - u) * 14; c.globalAlpha = u; label(c, title.s, W / 2, y, 24); if (title.q) label(c, title.q, W / 2, y + 28, 15); c.globalAlpha = 1;
    }
    if (appris === 1) { const x = sx(g.lx), y = cam.g + ((g.on?.top ? -g.on.top : 0) - cam.y) * cam.z; label(c, 'Tape !', clamp(x + 108, view.x0 + 80, view.x1 - 74), y - 74 + Math.sin(t * 20) * 3, 34, '#ffe14d'); }
    else if (msg) {                         // accrochée à l'écran au-dessus de Pépin, ou dessous s'il vole haut
      const p = g.phase === 'vol', w2 = msg.s.length * msg.size * 0.36 + 12, py = cam.g + (g.y - cam.y) * cam.z, x = p ? clamp(sx(g.x) + 24, view.x0 + w2, view.x1 - w2) : W / 2, y = p ? (py - 104 > view.y0 + 96 ? py - 104 : py + 66) : view.y0 + 112;
      c.globalAlpha = clamp((1.1 - msg.t) / 0.25, 0, 1); label(c, msg.s, x, y, msg.size * back(clamp(msg.t / 0.16, 0, 1)), msg.col); c.globalAlpha = 1;
    }
  }
  return { update, draw, down, g, hint: [326, 420] };
}
