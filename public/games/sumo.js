// Sumo spatial : un ventre, de l'élan, et un astéroïde trop petit pour tout le monde. Glisser pousse, lâcher ancre.
import { W, TAU, clamp, lerp, ease, back, light, dark, label, nf, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#1b1035', WH = '#ffffff', OR = '#ff7a1a', JA = '#fff06a', RO = '#7b3fc4', CLAY = '#ffe9c4', PAILLE = '#f2b33d', ICE = '#bff0ff', RED = '#e5253f';
const DUR = 75, CX = 200, CY = 384, KY = 0.84, N = 20, RAD = [178, 148, 120], BOSS = 44, MAXL = 20, PARE = 0.55, FINALE = 62;
const ACC = 690, DRAG = 2.1, STIFF = 1000, LIP = 18;
const sx = x => CX + x, sy = y => CY + y * KY;
// Lutteurs : rayon, masse, marche, élan, préparation, repos, points
const TYPE = {
  L: { r: 30, m: 2.1, walk: 62, dash: 235, wind: 0.75, rest: 1.0, v: 100, col: '#3f7bf0', belt: '#ffffff' },
  P: { r: 17, m: 0.7, walk: 125, dash: 330, wind: 0.42, rest: 0.75, v: 140, col: '#ffcf33', belt: '#e5253f' },
  D: { r: 23, m: 1.25, walk: 78, dash: 250, wind: 0.6, rest: 0.9, v: 120, col: '#18b3a2', belt: '#ffd0ec' },
  B: { r: 46, m: 7.5, walk: 46, dash: 300, wind: 0.9, rest: 2.1, v: 600, col: '#ff5d73', belt: '#ffffff' },
};
const VAGUES = ['L', 'P', 'LP', 'DD', 'LLP', 'PPP', 'DDL', 'LPP', 'DDP', 'LLL', 'DDPP', 'LLPP', 'DDLP'];

/* ---------- Petits outils de dessin ---------- */
const el = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), r, 0, TAU); c.fill(); };
const re = (c, x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const po = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const li = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const arc = (c, col, w, x, y, r, a, b) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };

export function create(env) {
  const { fx, snd, pal, view, rng } = env, R = rng;
  let filet = 0, id = 0, slow = 0, slowCd = 0, cheer = 0, said = null, queue = [], base = null, dirty = true, lastBeep = 11, tipped = 0, waveT = 0, gap = 0, shards = [], bossFall = 0, combo = { n: 0, t: -9 };
  const joy = { on: false, x: 0, y: 0, kx: 0, ky: 0 }, touching = new Set(), rings = [], outs = [], splats = [], zoom = { z: 1, x: CX, y: CY };
  const body = (k, x, y, p) => ({ id: ++id, k, x, y, vx: 0, vy: 0, r: 20, m: 1, st: 'on', z: 0, vz: 0, fx: 0, fy: 1, sq: 0, sqv: 0, sa: 0, wb: 0, wbv: 0, bx: 0, bvx: 0, daze: 0, ph: (id * 0.37) % 1 * TAU, step: 0, by: -9, tee: 0, ai: 'walk', at: 0, ...p });
  const me = body('me', -84, 14, { fx: 1, fy: 0, lvl: 0, col: OR, plant: false, calm: 0, gl: 0, shove: 0, r: 20 });
  // Tirage du jour : tout est décidé ici, pour que chacun ait la même arène.
  const flip = R() < 0.5 ? 1 : -1, first = R.range(-0.16, 0.16);
  const spots = Array.from({ length: 60 }, () => [R.range(0, TAU), R.range(70, 108)]);
  const o0 = R.int(0, N - 1), step = R.pick([7, 9, 11, 13]), groups = [0, 1, 2, 3, 4].map(i => { const a = o0 + Math.round(((i * step) % 5) * 4); return [a, a + 1, a + 2].map(q => (q % N + N) % N); });
  const crumble = [12, 19, 27, 35, 41].map((t, i) => ({ t, l: groups[i] }));
  const melons = [15, 25, 36, 56, 65].map(t => ({ t, a: R.range(0, TAU), d: R.range(20, 80) }));
  const iceA = groups[2][1] / N * TAU + Math.PI + R.range(-0.4, 0.4), ice = { t: 22, on: false, x: Math.cos(iceA) * 72, y: Math.sin(iceA) * 72, r: 50 };
  const rough = Array.from({ length: N * 5 }, () => R.range(-1.6, 1.6));
  const sect = Array.from({ length: N }, () => ({ lv: 0, warn: 0 }));
  const g = { t: 0, me, foes: [], balls: [], outs, sect, ice, joy, score: 0, lives: 3, wave: 0, boss: null, bossT: 0, over: false, endT: 0, won: false, falls: [], sorties: 0, doubles: 0, bords: 0, seuls: 0, booms: 0, gardes: 0, contres: 0, axes: 0, beaux: 0, parades: 0, bossOut: false, why: '' };

  /* ---------- Arène ---------- */
  const secOf = (x, y) => ((Math.floor(Math.atan2(y, x) / TAU * N) % N) + N) % N;
  g.edge = (x, y, safe) => { const s = sect[secOf(x, y)]; return RAD[safe && s.warn > 0 ? Math.min(2, s.lv + 1) : s.lv]; };
  const edge = g.edge, onIce = b => ice.on && Math.hypot(b.x - ice.x, b.y - ice.y) < ice.r;
  function shakeRim(l, wait = 0) { l.forEach((i, k) => { const s = sect[i]; if (s.lv < 2 && !(s.warn > 0)) { s.warn = 1.8 + wait * k; s.w0 = s.warn; } }); snd.noise(1.2, { v: 0.1, f: 220, to: 120 }); dirty = true; }
  function dropRim(i) {
    const s = sect[i], a = (i + 0.5) / N * TAU, r0 = RAD[s.lv + 1], r1 = RAD[s.lv]; if (me.st === 'on' && secOf(me.x, me.y) === i && Math.hypot(me.x, me.y) > r0) me.croule = g.t; s.lv++; s.warn = 0; dirty = true;
    shards.push({ i, r0, r1, t: 0, a, back: Math.sin(a) < 0, spin: (i % 2 ? 1 : -1) * 0.8 });
    snd.thud(0.22); snd.noise(0.35, { v: 0.1, f: 500, to: 120 }); fx.burst(sx(Math.cos(a) * r0), sy(Math.sin(a) * r0), [CLAY, PAILLE, RO], 7, { sp: 110, r: 5, up: 40 });
  }

  /* ---------- Annonces, points ---------- */
  const say = (s, col = WH, now) => { const m = { s, col, t: 0 }; if (now || !said) { said = m; queue = now ? [] : queue; } else if (queue.length < 2) queue.push(m); };
  const mult = () => 1 + me.lvl * 0.1;
  const size = () => { me.r = 20 + 12 * (me.lvl / MAXL) ** 0.7; me.m = (me.r / 20) ** 2; };
  function slowmo(s) { if (slowCd <= 0) { slow = s; slowCd = 2.4; } }
  function taiko(v = 0.3) { snd.tone(96, 0.34, { v, to: 48 }); snd.noise(0.07, { v: v * 0.5, f: 300 }); }

  /* ---------- Vagues ---------- */
  function add(k, i, o = {}) {
    const T = TYPE[k], [a0, d] = spots[i % spots.length]; let a = o.a ?? a0, x = Math.cos(a) * (o.d ?? d), y = Math.sin(a) * (o.d ?? d);
    if (Math.hypot(x - me.x, y - me.y) < 80) { x = -x; y = -y; }
    const lim = edge(x, y, true) - T.r - 12, q = Math.hypot(x, y); if (q > lim) { x *= lim / q; y *= lim / q; }
    const b = body(k, x, y, { r: T.r, m: T.m, T, col: T.col, st: 'drop', z: 520 + (o.late || 0) * 300, vz: 0, dodge: 0, push: 0, side: i % 2 ? 1 : -1, at: 0.4 }); g.foes.push(b); return b;
  }
  function wave() {
    const s = g.wave < VAGUES.length ? VAGUES[g.wave] : VAGUES[7 + (g.wave - 7) % 6], n = g.wave++ * 4; waveT = g.t; let pair = null;
    [...s].forEach((k, i) => { const b = add(k, n + i, k === 'D' && pair ? { a: pair.a + 0.42, d: pair.d } : { late: i * 0.4 }); if (k === 'D') { if (pair) { b.pal = pair.b; pair.b.pal = b; b.col = '#8a56e8'; b.z = pair.b.z; pair = null; } else pair = { b, a: Math.atan2(b.y, b.x), d: Math.hypot(b.x, b.y) }; } });
    snd.tone(700, 0.5, { type: 'triangle', v: 0.05, to: 260 });
  }
  { const b = add('L', 0, { a: first, d: 104 }); b.st = 'on'; b.z = 0; b.ai = 'dodo'; b.at = 6; b.fx = -0.6; g.wave = 1; }

  /* ---------- Contacts ---------- */
  function strike(a, b, pow, nx, ny) {                                       // a frappe b
    if (b.k === 'melon') { if (b.fuse < 0) { b.fuse = 2.6; snd.tone(900, 0.2, { type: 'square', v: 0.03, to: 1300 }); } b.kick = a === me && pow > 130 ? 1 : b.kick; b.by = a === me ? g.t : b.by; return; }
    if (a.k === 'melon') { if (a.kick && b !== me && pow > 120) a.fuse = 0; return; }
    if (b === me) {
      if (a.ai === 'dash' && me.plant && me.calm < PARE) return parry(a);
      if (!me.plant && pow > 90) { const k = a.ai === 'dash' ? pow * 0.7 : 0; if (k) me.choc = { a, t: g.t, vx: me.vx, vy: me.vy }; me.vx += nx * k; me.vy += ny * k; me.shove = k ? 0.42 : 0.24; } return;
    }
    if (a === me) { if (pow > 85) { b.by = g.t; b.solo = true; } } else if (g.t - a.by < 2.2) { b.by = g.t; b.solo = false; }
    if (pow < 85) return;
    if (a === me && b.brace) { b.ai = 'walk'; b.at = Math.max(b.at, 0.35); b.push = 0.25; me.vx -= nx * 170; me.vy -= ny * 170; me.shove = 0.2; me.last = 'garde'; me.lastT = g.t; b.para = 1; snd.noise(0.06, { v: 0.2, f: 2600 }); snd.tone(340, 0.09, { type: 'square', v: 0.05, to: 200 }); g.gardes++; if (g.gardes === 2) say('Attends le « ! »'); return; }
    if (a === me && (b.ai === 'wind' || (b.ai === 'dash' && b.k !== 'B' && g.t - b.go < 0.14))) { g.contres++; b.fin = g.t; b.bloc = false; b.vx += me.vx * 0.22; b.vy += me.vy * 0.22; snd.note(9, { v: 0.1 }); }
    const big = b.k === 'B'; if (big && b.ai === 'dash') return;
    if (a === me && g.t - (b.pts || -9) > 0.6) { b.pts = g.t; g.score += b.ai === 'wind' ? 15 : 5; env.score(g.score); }   // tout coup franc rapporte un peu
    b.daze = Math.max(b.daze, lerp(0.3, 0.95, clamp((pow - 85) / 260, 0, 1)) * (big ? 0.6 : 1));
    if (!big || (pow > 240 && b.ai !== 'rest')) { b.ai = 'rest'; b.at = big ? 0.5 : 0.35; }
  }
  // Lâcher juste avant le choc : l'autre s'écrase sur le ventre et reste sonné.
  function parry(a) {
    a.daze = a.k === 'B' ? 0.9 : 1.25; a.ai = 'rest'; a.at = a.k === 'B' ? 1.9 : 0.5; a.by = g.t; a.solo = true; a.fin = g.t; a.bloc = true; a.vx *= -0.35; a.vy *= -0.35; g.parades++; g.score += Math.round(6 * mult()) * 5; env.score(g.score); me.wbv += 12; me.pop = 0.6;
    env.feat?.(); fx.text(clamp(sx(me.x), 60, W - 60), Math.max(248, sy(me.y) - me.r * 2.9), 'Bloqué !', JA, 21, 0.8); fx.ring(sx(me.x), sy(me.y) - 12, JA, me.r, me.r + 46, 0.32, 10); fx.freeze(0.06); fx.shake(6); snd.good(); snd.tone(130, 0.3, { v: 0.26, to: 300 }); env.vib(30);
  }
  const facing = (b, nx, ny) => b.fx * nx + b.fy * ny > 0.4 * (Math.hypot(b.fx, b.fy) || 1);
  g.guard = b => b.st === 'on' && b.k !== 'P' && b.k !== 'melon' && b.ai === 'walk' && !(b.daze > 0) && !(b.tee > 0) && facing(b, me.x - b.x, me.y - b.y);   // de face et mains levées : ça ne passe pas
  const cap = (b, nx, ny) => { const q = Math.hypot(b.x, b.y); return q < 12 ? 0.6 : (nx * b.x + ny * b.y) / q; };   // cosinus entre la poussée et le bord
  g.vise = () => {                                                   // le lutteur qu'on va toucher, et le bord où il partira
    const v = Math.hypot(me.vx, me.vy); if (me.st !== 'on' || !joy.on || v < 110) return null; const ux = me.vx / v, uy = me.vy / v; let best = 170, to = null;
    for (const b of g.foes) { if (b.st !== 'on' || b.held) continue; const dx = b.x - me.x, dy = b.y - me.y, al = dx * ux + dy * uy, h = Math.abs(dx * uy - dy * ux), R2 = b.r + me.r; if (al < 0 || al > best || h > R2 * 0.85) continue; best = al; const s = al - Math.sqrt(R2 * R2 - h * h); to = { b, nx: (dx - ux * s) / R2, ny: (dy - uy * s) / R2 }; }
    return to && cap(to.b, to.nx, to.ny) > 0.75 && !g.guard(to.b) ? to : null;
  };
  function hit(a, b, vn, nx, ny) {
    if (a === me && b.T) b.brace = g.guard(b);
    const pa = a.vx * nx + a.vy * ny, pb = -(b.vx * nx + b.vy * ny), mine = a === me || b === me;
    { const o = a === me ? b : a, il = a === me ? pb : pa, moi = a === me ? pa : pb; if (mine && o.T && il > 50 && il > moi) { me.last = o.k; me.lastT = g.t; } }   // qui a poussé l'autre : la phrase de défaite en dépend
    strike(a, b, Math.max(0, pa), nx, ny); strike(b, a, Math.max(0, pb), -nx, -ny);
    const p = clamp(vn / 420, 0, 1), X = sx((a.x * b.r + b.x * a.r) / (a.r + b.r)), Y = sy((a.y * b.r + b.y * a.r) / (a.r + b.r)) - 16;
    a.wbv += p * 9; b.wbv += p * 9;
    if (vn < 70) return;
    if (a === me && pa > 110 && b.k !== 'melon' && !b.brace) { const al = cap(b, nx, ny), k = pa * (0.08 + 0.34 * al); b.vx += nx * k; b.vy += ny * k; if (al > 0.75) g.axes++; }   // droit vers le bord, le coup porte plus loin ; vers le centre, il s'étouffe
    snd.thud(0.12 + p * 0.3); snd.tone(210 - p * 60, 0.16 + p * 0.14, { v: 0.05 + p * 0.09, to: 330 - p * 60 });   // « boing »
    if (vn > 130) snd.noise(0.09, { v: 0.05 + p * 0.1, f: 1500, to: 500 });
    fx.burst(X, Y + 12, [WH, CLAY], Math.round(3 + p * 9), { sp: 70 + p * 170, r: 3 + p * 3, g: 120, life: 0.4 });
    if (vn > 200) fx.ring(X, Y, WH, 8, 30 + p * 34, 0.26, 7);
    if (mine) { env.vib(8 + p * 26); if (vn > 190) { fx.freeze(0.025 + p * 0.045); fx.shake(3 + p * 8); } }
  }
  function contact(a, b, dt) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, ov = a.r + b.r - d, key = a.id * 4096 + b.id;
    if (ov <= 0) { touching.delete(key); return; }
    const nx = dx / d, ny = dy / d, vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (!touching.has(key)) { touching.add(key); if (vn > 25) hit(a, b, vn, nx, ny); }
    const ma = a.m * (a.plant ? 2.6 : a.ai === 'rest' && a.k === 'B' ? 0.6 : 1), mb = b.m * (b.ai === 'rest' && b.k === 'B' ? 0.6 : a === me && b.brace ? 2.6 : 1), f = STIFF * Math.min(ov, 22) + (b.k === 'B' && a === me ? 30 : 1.6) * vn;   // le ventre du champion avale l'élan au lieu de le renvoyer
    a.vx -= nx * f / ma * dt; a.vy -= ny * f / ma * dt; b.vx += nx * f / mb * dt; b.vy += ny * f / mb * dt;
    const an = Math.atan2(ny * KY, nx); for (const o of [a, b]) { o.sa = an; o.sq += (-Math.min(0.42, ov / o.r * 1.1) - o.sq) * Math.min(1, dt * 40); }
  }

  /* ---------- Sorties ---------- */
  function launch(b) {                                               // la chute, puis une place dans l'anneau des vaincus
    const a = Math.atan2(b.y, b.x), used = new Set(outs.map(o => o.slot)); let slot = 0, best = 9;
    const want = ((a - g.t * 0.32) % TAU + TAU) % TAU; for (let i = 0; i < 14; i++) { if (used.has(i)) continue; const d = Math.abs(Math.atan2(Math.sin(i / 14 * TAU - want), Math.cos(i / 14 * TAU - want))); if (d < best) { best = d; slot = i; } }
    if (used.size >= 14) { slot = outs[0].slot; outs.shift(); }
    outs.push({ b, slot, t: 0, x0: sx(b.x), y0: sy(b.y), vx: b.vx * 0.75, vy: b.vy * KY * 0.55, back: b.y < 0, spin: (b.vx < 0 ? -1 : 1) * (3 + Math.hypot(b.vx, b.vy) * 0.012) }); b.st = 'out';
  }
  function cry(b) { const f = b.k === 'P' ? 1150 : b.k === 'B' ? 330 : b.k === 'me' ? 900 : 560; snd.tone(f, 0.75, { type: 'triangle', v: 0.1, to: f * 0.28 }); snd.tone(f * 1.02, 0.75, { type: 'sine', v: 0.05, to: f * 0.3 }); }
  function gain(s, b, col, size) {                                   // le gain s'affiche hors du disque, là où l'autre est sorti, jamais sur Pépin
    const a = Math.atan2(b.y, b.x), e = edge(b.x, b.y) + 44, m = 26 + s.length * size * 0.36, mx = sx(me.x), my = sy(me.y) - me.r; let x = clamp(CX + Math.cos(a) * e, m, W - m), y = clamp(CY + Math.sin(a) * e * KY + 10, 250, 590);
    if (Math.abs(x - mx) < m + me.r && Math.abs(y - 17 - my) < me.r * 1.6 + 14) y = Math.min(600, my + me.r + 56);   // trop près de Pépin : sous ses pieds
    fx.text(x, y, s, col, size, 1.1);
  }
  function grip(b) {                                                 // Octave se rattrape au bord, puis remonte furieux
    const p = g.t - b.by < 2.6 ? Math.round(300 * mult() / 5) * 5 : 0; b.fury = true; b.m = 5.5; b.st = 'grip'; b.ga = Math.atan2(b.y, b.x); b.at = 1.5; b.vx = b.vy = b.tee = b.daze = b.sq = 0; b.ai = 'rest'; g.score += p; env.score(g.score); if (p) fx.text(clamp(sx(b.x), 70, W - 70), b.y < 0 ? sy(b.y) + 100 : sy(b.y) - 34, '+' + nf(p), JA, 24, 1.1); cheer = 1.5; slowmo(0.5); fx.shake(12); snd.good(); snd.tone(260, 0.5, { type: 'sawtooth', v: 0.06, to: 520 }); say('Il s’accroche !', JA, true);
  }
  function out(b) {
    if (b.k === 'B' && !b.fury) return grip(b);
    g.foes.splice(g.foes.indexOf(b), 1);
    const v = Math.hypot(b.vx, b.vy), X = sx(b.x), Y = sy(b.y), pal2 = b.pal; launch(b); cry(b);
    if (pal2 && pal2.st === 'on') { pal2.pal = null; if (pal2.daze <= 0.05 && !b.dropped) { b.pal = null; hang(b, pal2); return; } pal2.vx += b.vx * 0.35; pal2.vy += b.vy * 0.35; pal2.by = Math.max(pal2.by, b.by); }
    if (g.t - b.by > 2.6) { g.seuls++; g.score += 10; env.score(g.score); gain('Tout seul !', b, '#ffd0ec', 18); cheer = 0.5; return; }
    combo.n = g.t - combo.t < 1.5 ? combo.n + 1 : 1; combo.t = g.t; g.sorties++;
    const rim = me.st === 'on' ? edge(me.x, me.y) - Math.hypot(me.x, me.y) : 99, ras = b.solo && rim < 26, big = b.k === 'B';
    const bel = !big && g.t - (b.fin || -9) < 3; if (bel) { g.beaux++; snd.good(); } if (ras) g.bords++;
    const pts = Math.round(b.T.v * mult() * (1 + clamp((v - 90) / 300, 0, 1) * 0.5 + (combo.n - 1) * 0.5 + (bel ? 1 : 0) + (bel && b.bloc ? 2 : 0) + (ras ? 0.5 : 0)) / 5) * 5;   // les primes s'additionnent : un seul coup ne fait pas la partie
    g.score += pts; env.score(g.score); cheer = big ? 3 : 0.9 + combo.n * 0.4;
    gain((bel ? 'Ippon ' : '') + '+' + nf(pts), b, combo.n > 1 || ras || bel || big ? JA : WH, 20 + Math.min(11, pts / 90));
    snd.note(3 + Math.round(me.lvl * 0.4) + combo.n * 2, { v: 0.14 }); snd.noise(0.6, { v: 0.05 + combo.n * 0.02, f: 800, to: 1100, q: 0.6 });
    if (combo.n > 1) { g.doubles++; say(combo.n > 3 ? 'Strike !' : combo.n > 2 ? 'Triple !' : 'Double !', JA, true); snd.good(); fx.shake(8); slowmo(0.35); }
    else if (ras) { say('Ras du bord !', JA); snd.good(); }
    if (big) { g.bossOut = true; g.boss = null; say('Yokozuna !', JA, true); snd.win(); fx.freeze(0.1); fx.shake(18); slowmo(0.8); for (let i = 0; i < 3; i++) fx.ring(X, Y, [WH, JA, OR][i], 30, 150 + i * 60, 0.5 + i * 0.15, 14); gap = 1.2; }
    if (g.sorties === 1) filet = g.t + 1.6;                          // première victoire : le bord retient Pépin, le temps d'apprendre à lâcher
    grow(big ? 3 : 1);
  }
  function grow(n) { if (me.lvl >= MAXL) return; me.lvl = Math.min(MAXL, me.lvl + n); size(); me.wbv += 7; me.pop = 1; snd.tone(120 + me.lvl * 6, 0.3, { v: 0.14, to: 240 + me.lvl * 9, at: 0.12 }); }
  function hang(b, pal2) {                                           // le jumeau tombé reste pendu au bras de l'autre
    outs.splice(outs.findIndex(o => o.b === b), 1); const a = Math.atan2(b.y, b.x), e = edge(b.x, b.y); b.st = 'hang'; b.hx = Math.cos(a) * (e + 16); b.hy = Math.sin(a) * (e + 16);
    pal2.ai = 'hold'; pal2.at = 2.6; pal2.held = b; pal2.vx = pal2.vy = 0; pal2.by = b.by; snd.tone(300, 0.3, { type: 'sawtooth', v: 0.05, to: 420 }); if (!g.hung) { g.hung = true; say('Pousse l’autre !'); }
  }
  function unhang(p, save) {
    const b = p.held; p.held = null; if (save) { const a = Math.atan2(b.hy, b.hx), e = edge(b.hx, b.hy, true) - 34; b.st = 'on'; b.x = Math.cos(a) * e; b.y = Math.sin(a) * e; b.vx = b.vy = 0; b.ai = p.ai = 'rest'; b.at = p.at = 0.7; b.pal = p; p.pal = b; b.sqv = 6; g.foes.push(b); snd.tone(300, 0.25, { type: 'triangle', v: 0.09, to: 700 }); return; }
    p.ai = 'rest'; p.daze = 0.9; p.pal = null; p.by = g.t; const a = Math.atan2(p.y, p.x); p.vx = Math.cos(a) * 260; p.vy = Math.sin(a) * 260; b.x = b.hx; b.y = b.hy; b.vx = p.vx * 0.8; b.vy = p.vy * 0.8; b.by = g.t; b.dropped = true; g.foes.push(b); out(b);
  }
  function fall() {
    me.st = 'out'; me.vx *= 0.8; me.vy *= 0.8; launch(me); cry(me); g.lives--; g.falls.push(+g.t.toFixed(1)); snd.bad(); env.vib([50, 30, 80]); fx.shake(10); combo.n = 0; cheer = 0;
    const hurt = g.t - (me.lastT || -9) < 0.9, tard = me.plant && me.calm > PARE;
    g.why = g.t - (me.croule ?? -9) < 0.5 ? 'Fuis les bords orange' : hurt && me.last === 'melon' ? 'Fuis la pastèque qui clignote' : hurt && me.last === 'garde' ? 'Attends le « ! » pour frapper' : hurt && tard ? (me.calm > 3 ? 'Glisse, ne reste pas planté' : 'Lâche juste avant le choc') : hurt ? 'Lâche pour tenir le choc' : 'Lâche plus tôt pour freiner';
    me.lvl = Math.max(0, me.lvl - 2); me.back = 1.25;
    if (g.lives <= 0) return finish(false);
    say(g.lives > 1 ? 'Encore 2 vies' : 'Dernière vie !', '#ffd0ec', true);
  }
  function finish(won) {
    if (g.over) return; g.over = true; g.won = won; joy.on = false;
    g.fete = won && (g.bossOut || g.sorties >= 8);                   // survivre sans jouer n'est pas une victoire
    if (won) { taiko(0.4); snd.tone(330, 1.4, { type: 'triangle', v: 0.16, to: 300 }); if (g.fete) { snd.win(); cheer = 3; me.pop = 1; } say(g.bossOut ? 'Grand champion !' : g.fete ? 'Gong ! Toujours debout' : 'Gong ! Sors-en plus', g.fete ? JA : WH, true); }
    else say(g.why, WH, true);
    env.end(won ? 1.6 : 1.5);
  }
  function boom(b) {
    b.st = 'gone'; g.booms++; const X = sx(b.x), Y = sy(b.y) - 10; snd.thud(0.5); snd.noise(0.6, { v: 0.22, f: 900, to: 90 }); fx.freeze(0.05); fx.shake(15); env.vib([40, 20, 60]);
    fx.burst(X, Y, ['#ff3b5c', '#ff3b5c', '#ff8a9c', '#2fae4e', INK], 34, { sp: 330, r: 8, up: 130 }); fx.ring(X, Y, '#ff8a9c', 16, 118, 0.38, 18); splats.push({ x: b.x, y: b.y, t: 0, s: b.id }); if (splats.length > 4) splats.shift();
    for (const o of [me, ...g.foes]) { if (o.st !== 'on') continue; const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 1, q = 1 - (d - o.r) / 130; if (q <= 0) continue; const k = Math.min(1, q + 0.25) * 440 / Math.sqrt(o.m) * (o === me ? (me.plant ? 0.25 : 0.72) : 1); o.vx += dx / d * k; o.vy += dy / d * k; o.wbv += 8; if (o === me) { me.last = 'melon'; me.lastT = g.t; if (!me.plant) me.shove = 0.25; } else { if (o.held) { unhang(o, false); continue; } o.daze = 0.95; o.ai = 'rest'; o.at = 0.5; if (g.t - b.by < 4) { o.by = g.t; o.solo = false; if (b.kick) { o.fin = g.t; o.bloc = false; } } } }
  }
  function shock(b, r, pow) { rings.push({ x: b.x, y: b.y, r: b.r * 0.7, max: r, pow, hit: new Set([b]), t: 0 }); fx.shake(9); taiko(0.42); }

  /* ---------- Cerveaux ---------- */
  function think(b, dt) {
    const T = b.T, pr = Math.min(1, g.wave / 9), dx = me.x - b.x, dy = me.y - b.y, d = Math.hypot(dx, dy) || 1, q = Math.hypot(b.x, b.y) || 1, rim = edge(b.x, b.y, true) - q, alive = me.st === 'on'; b.at -= dt; b.dodge -= dt; b.push -= dt;
    let tx = 0, ty = 0, drag = 4.2;
    const face = (x, y, k = 8) => { const f = Math.min(1, dt * k); b.fx += (x - b.fx) * f; b.fy += (y - b.fy) * f; };
    if (b.ai === 'dodo') { if (b.at <= 0 || b.daze > 0) { b.ai = 'walk'; b.at = 1.5; } return [0, 0, 6]; }
    if (b.ai === 'hold') { const a = Math.atan2(b.held.hy, b.held.hx), e = edge(b.held.hx, b.held.hy) - b.r * 0.55; b.x += (Math.cos(a) * e - b.x) * dt * 7; b.y += (Math.sin(a) * e - b.y) * dt * 7; face(Math.cos(a), Math.sin(a)); if (b.at <= 0) unhang(b, true); return [0, 0, 9]; }
    if (b.k === 'P' && b.dodge <= 0 && alive && b.ai !== 'dash' && b.ai !== 'rest' && d < 104) {      // esquive : un pas de côté, puis il souffle
      const vn = -(me.vx * dx + me.vy * dy) / d; if (vn > 165) { let px = -dy / d, py = dx / d; if ((b.x + px * 60) ** 2 + (b.y + py * 60) ** 2 > (b.x - px * 60) ** 2 + (b.y - py * 60) ** 2) { px = -px; py = -py; } b.vx = px * 340; b.vy = py * 340; b.dodge = 1.7; b.ai = 'rest'; b.at = 0.95; b.vz = 150; b.z = 1; snd.tone(760, 0.13, { type: 'triangle', v: 0.09, to: 1500 }); return [0, 0, 1]; }
    }
    if (b.ai === 'walk') {
      face(dx / d, dy / d, b.k === 'P' ? 8 : 3.2); let ux = dx / d, uy = dy / d; if (b.k === 'P') { const o = clamp((d - 105) / 40, -1, 1); ux = ux * o - dy / d * b.side * 0.8; uy = uy * o + dx / d * b.side * 0.8; } else if (!alive) { ux = -b.x / q; uy = -b.y / q; }
      if (b.pal && b.pal.st === 'on') { const ex = b.pal.x - b.x, ey = b.pal.y - b.y, e = Math.hypot(ex, ey) || 1, s = clamp((e - 56) / 30, -1, 1); ux += ex / e * s; uy += ey / e * s; }
      if (rim < b.r + 22) { const k = clamp((b.r + 22 - rim) / 20, 0, rim < b.r ? 3 : 1.6); ux -= b.x / q * k; uy -= b.y / q * k; }
      const w = T.walk * (b.fury ? 1.6 : 1); tx = ux * w; ty = uy * w;
      if (b.at <= 0 && alive && d < 170 && rim > 10) { b.ai = b.k === 'B' && (b.turn = !b.turn) ? 'stomp' : 'wind'; b.at = T.wind * (1 - 0.3 * pr) * (b.fury ? 0.8 : 1); b.lx = dx / d; b.ly = dy / d; if (b.k === 'B') snd.tone(110, 0.6, { type: 'sawtooth', v: 0.06, to: 170 }); }
    } else if (b.ai === 'wind') { if (b.at > 0.16) { b.lx = dx / d; b.ly = dy / d; } face(b.lx, b.ly, 9); tx = -b.lx * 26; ty = -b.ly * 26; if (b.at <= 0) { b.ai = 'dash'; b.go = g.t; b.at = b.k === 'B' ? 0.95 : 0.7; snd.noise(0.2, { v: 0.06, f: 700, to: 1500 }); if (!g.astuce && !g.parades && d < 190) { g.astuce = true; say('Lâche pour bloquer !', JA, true); slow = 1; slowCd = 2; } } }
    else if (b.ai === 'dash') { const s = T.dash * (1 + 0.25 * pr); tx = b.lx * s; ty = b.ly * s; drag = 3.4; const out = (b.vx * b.x + b.vy * b.y) / q; if (b.at <= 0 || (rim < b.r * 0.7 + 12 && out > 30)) { b.ai = 'rest'; b.at = T.rest * (1 - 0.25 * pr); drag = 9; } }
    else if (b.ai === 'stomp') { if (b.at <= 0) { shock(b, 165, 300); b.sqv -= 9; b.ai = 'walk'; b.at = 1.1; } }
    else if (b.ai === 'rest') { drag = b.k === 'B' ? 3 : 5; if (b.at <= 0) { b.ai = 'walk'; b.at = (b.k === 'P' ? 0.9 : 1.4) * (1 - 0.35 * pr); } }
    return [tx * drag, ty * drag, drag];
  }

  /* ---------- Un pas ---------- */
  function wobble(b, dt) {
    b.sqv += (-b.sq * 520 - b.sqv * 9) * dt; b.sq = clamp(b.sq + b.sqv * dt, -0.5, 0.35); b.wbv += (-b.wb * 620 - b.wbv * 7) * dt; b.wb = clamp(b.wb + b.wbv * dt, -0.4, 0.4);
    const ax = clamp((b.vx - (b.pvx ?? b.vx)) / dt, -2600, 2600); b.pvx = b.vx; b.bvx += (-b.bx * 420 - b.bvx * 11 - ax) * dt; b.bx = clamp(b.bx + b.bvx * dt, -5, 5); b.step += Math.hypot(b.vx, b.vy) * dt * 0.09 + dt * 0.4;
  }
  function physics(dt) {
    const on = []; if (me.st === 'on') on.push(me); for (const b of g.foes) if (b.st === 'on') on.push(b); for (const b of g.balls) if (b.st === 'on') on.push(b);
    let jx = 0, jy = 0; if (joy.on) { jx = joy.kx - joy.x; jy = joy.ky - joy.y; const l = Math.hypot(jx, jy); if (l > 44) { joy.x += jx * (1 - 44 / l); joy.y += jy * (1 - 44 / l); } const p = l < 5 ? 0 : Math.min(1, l / 26) / l; jx *= p; jy *= p; }
    for (const b of on) { if (g.over) return;
      const cold = onIce(b); let ax = 0, ay = 0, drag = DRAG;
      if (b === me) {
        const l = Math.hypot(jx, jy); me.plant = l < 0.05 && me.z <= 0; if (me.plant) { me.calm += dt; me.gl = 0; } else if ((me.gl += dt) > 0.2) me.calm = 0;   // le blocage se recharge par 0,2 s de vraie poussée
         me.shove -= dt; const k = ACC * (me.shove > 0 ? 0.35 : 1) * (cold ? 0.5 : 1); ax = jx * k; ay = jy * k; drag = me.plant ? (cold ? 0.7 : 6.5) : cold ? 0.9 : DRAG;
        if (l > 0.05) { const f = Math.min(1, dt * 12); me.fx += (jx / l - me.fx) * f; me.fy += (jy / l - me.fy) * f; }
      } else if (b.k === 'melon') { drag = 1.2; const q = Math.hypot(b.x, b.y) || 1, vo = (b.vx * b.x + b.vy * b.y) / q; if (q > edge(b.x, b.y) - b.r - 4 && vo > 0 && vo < 230) { b.vx -= b.x / q * vo * 1.5; b.vy -= b.y / q * vo * 1.5; } }
      else if (b.daze > 0) { b.daze -= dt; drag = 0.75; b.at = Math.max(b.at, 0.1); if (b.ai === 'hold') [ax, ay, drag] = think(b, dt); } else { [ax, ay, drag] = think(b, dt); if (cold) { ax *= 0.3; ay *= 0.3; drag *= 0.3; } }
      b.vx += (ax - b.vx * drag) * dt; b.vy += (ay - b.vy * drag) * dt;
    }
    for (const b of on) if (b.pal && b.id < b.pal.id && b.pal.st === 'on') { const p = b.pal, dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1, s = d - 58; if (s > 0) { const f = s * 95 * dt / b.m; b.vx += dx / d * f; b.vy += dy / d * f; p.vx -= dx / d * f; p.vy -= dy / d * f; } }
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) contact(on[i], on[j], dt);
    for (const b of on) { if (g.over) return;
      if (b.st !== 'on') continue; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.z > 0 || b.vz > 0) { b.vz -= 900 * dt; b.z += b.vz * dt; if (b.z <= 0) { b.z = 0; b.vz = 0; } }
      if (b.held && Math.hypot(b.vx, b.vy) > 70 && b.daze > 0) { unhang(b, false); continue; }
      if (b === me && g.t < filet) { const q = Math.hypot(b.x, b.y), k = edge(b.x, b.y) + 5; if (q > k) { b.x *= k / q; b.y *= k / q; const vo = (b.vx * b.x + b.vy * b.y) / k; if (vo > 0) { b.vx -= b.x / k * vo; b.vy -= b.y / k * vo; } } }
      const q = Math.hypot(b.x, b.y) || 1, e = edge(b.x, b.y), nx = b.x / q, ny = b.y / q, vo = b.vx * nx + b.vy * ny;
      if (q > e - 2 && b.k !== 'melon' && !b.held) {
        if (!b.tee) { b.tee = 0.001; if (b === me) { snd.tone(620, 0.25, { type: 'triangle', v: 0.08, to: 980 }); if (vo > 60) slowmo(0.5); if (tipped < 2 && joy.on) { tipped++; say('Lâche pour freiner !'); } } else if (vo > 150 && b.by > g.t - 1) slowmo(0.22); }
        b.tee += dt; if (b === me && vo > -50 && (me.plant || jx * nx + jy * ny < -0.2)) { const k = (vo > 0 ? 1000 : 400) * dt; b.vx -= nx * k; b.vy -= ny * k; me.save = true; } else if (b !== me && !(b.daze > 0) && g.t - b.by > 1.2 && vo > 0) { b.vx -= nx * Math.min(vo, 2600 * dt); b.vy -= ny * Math.min(vo, 2600 * dt); } else if (vo < 130 && !(b.daze > 0) && !(b.k === 'B' && b.ai === 'rest')) { b.vx -= nx * (b === me ? 60 : 330) * dt; b.vy -= ny * (b === me ? 60 : 330) * dt; }
      } else if (q < e - 7) { if (b === me && me.save && b.tee > 0.12) { cheer = Math.max(cheer, 0.4); snd.note(7, { v: 0.08 }); } b.tee = 0; b.save = false; }
      if (q > e + (b === me ? LIP : 8)) { if (b === me) fall(); else if (b.k === 'melon') { launch(b); b.st = 'gone'; snd.tone(500, 0.4, { type: 'triangle', v: 0.06, to: 160 }); } else out(b); }
    }
  }
  function land(b) {
    b.st = 'on'; b.z = b.vz = b.vx = b.vy = 0; b.sqv = -8; b.sa = Math.PI / 2; b.wbv += 8; const X = sx(b.x), Y = sy(b.y), big = b.k === 'B'; taiko(big ? 0.5 : 0.16 + b.r * 0.004); fx.shake(big ? 22 : 2 + b.r * 0.12); fx.burst(X, Y, [CLAY, WH, PAILLE], big ? 26 : 8, { sp: big ? 260 : 110, r: big ? 7 : 4, g: 60, up: 20 }); fx.ring(X, Y, WH, b.r * 0.6, b.r * (big ? 4 : 1.9), 0.35, big ? 14 : 6);
    if (big) { fx.freeze(0.08); env.vib([60, 30, 90]); shock(b, 190, b.fury ? 200 : 330); if (b.fury) return say('Il est furieux !', '#ffd0ec', true); shakeRim(Array.from({ length: N }, (_, i) => (i * flip + o0 + N * 2) % N).filter(i => sect[i].lv === 0), 0.12); say('Octave !', '#ffd0ec', true); }
  }
  function update(real) {
    if (said && (said.t += real) > (g.over ? 9 : queue.length ? 0.85 : 1.3)) said = queue.shift() || null;
    cheer = Math.max(0, cheer - real); slowCd -= real; let dt = real; if (slow > 0) { slow -= real; dt *= 0.36; }
    for (let i = outs.length - 1; i >= 0; i--) if ((outs[i].t += dt) > 1.4 && outs[i].b.k === 'melon') outs.splice(i, 1); me.pop = Math.max(0, (me.pop || 0) - real * 2.5);
    for (let i = shards.length - 1; i >= 0; i--) if ((shards[i].t += dt) > 1.6) shards.splice(i, 1);
    for (const s of splats) s.t += dt;
    if (g.over) { g.endT += real; wobble(me, dt); if (me.st === 'on') { me.vx *= 0.95; me.vy *= 0.95; } for (const b of g.foes) { b.vx *= 0.96; b.vy *= 0.96; if (b.st === 'on' && Math.hypot(b.x, b.y) < 110) { b.x += b.vx * dt; b.y += b.vy * dt; } wobble(b, dt); } return; }
    g.t += real; const lt = Math.max(0, Math.ceil(DUR - g.t)); env.side(String(lt), lt <= 10); if (lt <= 10 && lt < lastBeep) { lastBeep = lt; if (lt) snd.tone(lt < 4 ? 980 : 740, 0.08, { type: 'square', v: 0.045 }); }
    if (g.t >= DUR) return finish(true);
    // Calendrier de l'arène
    while (crumble[0] && g.t > crumble[0].t) shakeRim(crumble.shift().l, 0.1);
    if (!g.shrunk && g.t > FINALE) { g.shrunk = true; shakeRim(Array.from({ length: N }, (_, i) => (i * -flip + o0 + N * 2) % N), 0.09); [0, 1, 2, 3].forEach(i => add('P', 40 + i, { late: i * 0.35 })); waveT = g.t; say('Ça rétrécit !'); }
    sect.forEach((s, i) => { if (s.warn > 0 && (s.warn -= dt) <= 0) dropRim(i); });
    if (!ice.on && g.t > ice.t) { ice.on = true; dirty = true; fx.burst(sx(ice.x), sy(ice.y), [ICE, WH], 26, { sp: 230, r: 6, up: 60 }); fx.ring(sx(ice.x), sy(ice.y), ICE, 10, 90, 0.5, 14); fx.shake(9); snd.noise(0.4, { v: 0.14, f: 3200, to: 1200 }); snd.note(12, { v: 0.1 }); say('Glace !', ICE); }
    while (melons[0] && g.t > melons[0].t) { const m = melons.shift(), k = Math.min(1, (edge(Math.cos(m.a), Math.sin(m.a), true) - 60) / 80); g.balls.push(body('melon', Math.cos(m.a) * m.d * k, Math.sin(m.a) * m.d * k, { r: 17, m: 0.45, st: 'drop', z: 520, fuse: -1, kick: 0, roll: 0 })); if (!g.mel) { g.mel = true; say('Pastèque !', '#ff8a9c'); } }
    for (const b of g.balls) { if (b.st !== 'on') continue; b.roll += b.vx * dt / b.r; if (b.fuse > 0) { const f = b.fuse; b.fuse -= dt; if (Math.ceil(f * 4) !== Math.ceil(b.fuse * 4)) snd.tone(880, 0.04, { type: 'square', v: 0.025 }); } if (b.fuse <= 0 && b.fuse !== -1) boom(b); }
    for (let i = g.balls.length - 1; i >= 0; i--) if (g.balls[i].st === 'gone') g.balls.splice(i, 1);
    // Vagues et patron
    if (!g.bossT && g.t > BOSS) { g.bossT = g.t; const b = add('B', 0, { a: Math.atan2(-me.y, -me.x), d: 40 }); b.z = 900; g.boss = b; snd.tone(80, 1, { type: 'sawtooth', v: 0.09, to: 60 }); }
    else if (g.boss) { if (g.t - waveT > 6.5 && g.foes.length < 3) { waveT = g.t; add(g.wave++ % 2 ? 'L' : 'P', g.wave * 3); } }
    else if (g.foes.length <= (g.wave > 3 ? 1 : 0)) { gap += dt; if (gap > 0.4) { gap = 0; wave(); } } else if (g.t - waveT > 11 && g.foes.length < 3) wave();
    // Chutes du ciel
    for (const b of [...g.foes, ...g.balls]) {
      if (b.st === 'grip') { const e = edge(Math.cos(b.ga), Math.sin(b.ga)) + 14; b.x = Math.cos(b.ga) * e; b.y = Math.sin(b.ga) * e; if ((b.at -= dt) <= 0) { b.st = 'drop'; b.z = 1; b.vz = 675; b.vx = (Math.cos(b.ga) * 25 - b.x) / 0.9; b.vy = (Math.sin(b.ga) * 25 - b.y) / 0.9; b.ai = 'walk'; b.at = 0.6; b.turn = false; snd.tone(120, 0.7, { type: 'sawtooth', v: 0.09, to: 330 }); } }
      else if (b.st === 'drop') { b.vz -= 1500 * dt; b.z += b.vz * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.z <= 0) land(b); }
    }
    if (me.st === 'out') { if ((me.back -= dt) <= 0) { outs.splice(outs.findIndex(o => o.b === me), 1); size(); Object.assign(me, { st: 'drop', x: 0, y: 0, vx: 0, vy: 0, z: 460, vz: 0, tee: 0, shove: 0 }); } }
    else if (me.st === 'drop') { me.vz -= 1500 * dt; me.z += me.vz * dt; if (me.z <= 0) { land(me); shock(me, 105, 230); me.lastT = 0; } }
    for (let i = rings.length - 1; i >= 0; i--) {
      const w = rings[i]; w.r += 330 * dt; w.t += dt; for (const o of [me, ...g.foes, ...g.balls]) { if (o.st !== 'on' || o.held || w.hit.has(o)) continue; const dx = o.x - w.x, dy = o.y - w.y, d = Math.hypot(dx, dy) || 1; if (Math.abs(d - w.r) > 12) continue; w.hit.add(o); if (o === me && w.hit.has(me) && w.r < 1) continue; const k = w.pow * (1 - 0.5 * d / w.max) / Math.sqrt(o.m) * (o === me && me.plant ? 0.25 : 1); o.vx += dx / d * k; o.vy += dy / d * k; o.wbv += 5; if (o === me) { me.last = 'B'; me.lastT = g.t; if (!me.plant) me.shove = 0.3; } }
      if (w.r > w.max) rings.splice(i, 1);
    }
    physics(dt);
    for (const b of g.foes) wobble(b, dt); wobble(me, dt);
    for (const b of g.foes) if (b.held) { b.held.vx = b.vx; wobble(b.held, dt); }
  }

  /* ---------- Rendu : personnages (unité : rayon 20, pieds en 0,0) ---------- */
  function jelly(c, x, y, rx, ry, o, grow = 0) {
    const n = 20, P = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = 1 + o.sq * Math.cos(2 * (a - o.sa)) + o.wb * 0.32 * Math.sin(3 * a + o.ph); P.push(x + Math.cos(a) * (rx * k + grow), y + Math.sin(a) * (ry * k + grow)); }
    c.beginPath(); for (let i = 0; i < n; i++) { const j = i * 2, l = (j + 2) % (n * 2), mx = (P[j] + P[l]) / 2, my = (P[j + 1] + P[l + 1]) / 2; if (!i) { const e = n * 2 - 2; c.moveTo((P[e] + P[0]) / 2, (P[e + 1] + P[1]) / 2); } c.quadraticCurveTo(P[j], P[j + 1], mx, my); } c.closePath();
  }
  function arm(c, x, y, hx, hy, w, col, hand) { li(c, dark(col, 0.14), w, x, y, (x + hx) / 2 + Math.sign(x) * 3, (y + hy) / 2 + 3, hx, hy); el(c, hx, hy, w * 0.62, w * 0.62, hand); }
  function eyes(c, b, mood, t, x, y, s = 1, gap = 5) {
    for (const q of [-1, 1]) { const X = x + q * gap * s;
      if (mood === 'ko') { li(c, INK, 2 * s, X - 2.4 * s, y - 2.4 * s, X + 2.4 * s, y + 2.4 * s); li(c, INK, 2 * s, X + 2.4 * s, y - 2.4 * s, X - 2.4 * s, y + 2.4 * s); }
      else if (mood === 'dodo') arc(c, INK, 2 * s, X, y - 1, 2.8 * s, 0.2, Math.PI - 0.2);
      else { const r = mood === 'peur' ? 4.6 : 3.6; el(c, X, y, r * s, r * s, WH); el(c, X + b.fx * 1.3 * s, y + b.fy * s, (mood === 'peur' ? 1.4 : 1.9) * s, (mood === 'peur' ? 1.4 : 2.1) * s, INK); } }
  }
  function hands(b, i, t, mood) {                                    // position d'une main selon l'action
    const s = i ? 1 : -1; if (mood === 'fall' || b.tee > 0) { const a = t * 17 * s + i * 2; return [s * 22 + Math.cos(a) * 9, -30 + Math.sin(a) * 9]; }
    if (b.daze > 0) return [s * 25, -27 + Math.sin(t * 20 + i) * 3]; if (b.ai === 'dodo') return [s * 14, -8];
    if (b.ai === 'wind' || b.ai === 'stomp') return [s * 20 - b.fx * 5, -12 - Math.abs(Math.sin(t * 16)) * 3];
    const push = b === me ? (joy.on && !me.plant) : b.ai === 'dash'; if (push) { const k = Math.sin(t * 22 + i * Math.PI) * 5; return [b.fx * (22 + k) + s * 10 * Math.abs(b.fy) + s * 3, -20 + b.fy * (11 + k * 0.6) - (1 - Math.abs(b.fy)) * i * 5]; }
    if (b === me && me.plant) return [s * 19, -4]; if (b !== me && b.k !== 'P' && b.ai === 'walk') { const k = b.push > 0 ? 7 : 0; return [b.fx * (15 + k) + s * 11 * Math.abs(b.fy) + s * 4, -21 + b.fy * (6 + k) - (1 - Math.abs(b.fy)) * i * 7]; } return [s * 23, -9 + Math.sin(b.step + i * 3) * 1.5];
  }
  function bloke(c, b, t, mood) {                                    // corps commun ; chaque lutteur ajoute sa tête
    const col = b.col, T = b.T, air = mood === 'fall' || b.st === 'drop', spd = Math.min(1, Math.hypot(b.vx, b.vy) / 120), low = b === me && me.plant && me.st === 'on' ? 2.5 : 0, wide = low ? 13 : 9, w = b === me ? 1 : 1;
    for (const s of [-1, 1]) { const k = Math.sin(b.step * 2.2 + (s > 0 ? Math.PI : 0)) * spd, y = air ? 3 + Math.sin(t * 18 + s) * 4 : -Math.max(0, k) * 6, raise = b.ai === 'wind' && s > 0 ? Math.abs(Math.sin(t * 9)) * 8 : 0; el(c, s * wide + b.fx * 2, -1 + y - raise, 7.5, 5, dark(col, 0.32)); el(c, s * wide + b.fx * 2.6, -2 + y - raise, 6, 3.6, dark(col, 0.1)); }
    const H = [0, 1].map(i => hands(b, i, t, mood)), front = b.fy > -0.35, hand = light(col, 0.45), aw = 8;
    const arms = f => H.forEach((h, i) => { if (f === front) arm(c, (i ? 1 : -1) * 15, -24 + low, h[0], h[1], aw, col, hand); });
    arms(false);
    const by = -16 + low, breath = Math.sin(t * 3 + b.ph) * 0.5;
    jelly(c, 0, by, 20 * w, 17.5 + breath, b); c.fillStyle = dark(col, 0.24); c.fill();
    c.save(); c.clip(); el(c, -3 + b.bx, by - 3, 19, 17, col); el(c, -8 + b.bx, by - 9, 6, 4, light(col, 0.42), -0.5);
    const X = b.fx * 5 + b.bx, belt = T ? T.belt : WH; c.lineCap = 'butt'; c.strokeStyle = dark(belt, 0.28); c.lineWidth = 8; c.beginPath(); c.moveTo(-24, by + 4); c.quadraticCurveTo(X, by + 17, 24, by + 4); c.stroke(); c.strokeStyle = belt; c.lineWidth = 6; c.beginPath(); c.moveTo(-24, by + 3); c.quadraticCurveTo(X, by + 15.5, 24, by + 3); c.stroke();
    if (b !== me) arc(c, dark(col, 0.42), 1.8, X, by + 2, 1.8, 0.1, Math.PI - 0.1); c.restore();
    re(c, X * 1.1 - 4.5, by + 8, 9, 9, dark(belt, 0.16), 2.5); re(c, X * 1.1 - 4.5, by + 7, 9, 7, belt, 2.5);
    arms(true);
  }
  function rival(c, b, t, mood) {
    bloke(c, b, t, mood); const col = b.col, fx1 = b.fx * 3.6 + b.bx * 0.5, fy1 = b.fy * 2.6, hy = -35 + (b.daze > 0 ? Math.sin(t * 24) : 0);
    if (b.k === 'P') { const w = Math.sin(t * 9 + b.ph) * 2; li(c, INK, 4, fx1 * 0.3, hy - 9, w, hy - 19); el(c, w, hy - 21, 4.4, 4.4, INK); } else { el(c, -fx1 * 0.4, hy - 10, 7, 4, INK); el(c, -fx1 * 0.8, hy - 14, 4.6, 3.6, INK); }
    el(c, 0, hy, 12.5, 11.5, dark(col, 0.24)); el(c, -1.2, hy - 1.2, 11.4, 10.4, light(col, 0.1)); c.save(); c.beginPath(); c.ellipse(0, hy, 12.5, 11.5, 0, 0, TAU); c.clip(); if (b.k !== 'P') el(c, -fx1 * 0.5, hy - 11.5, 12, 5.4, INK); else { c.fillStyle = RED; c.fillRect(-14, hy - 8.5, 28, 4.6); } c.restore();
    const ey = hy + fy1 * 0.8, ex = fx1; for (const s of [-1, 1]) el(c, ex + s * 8, ey + 4, 2.6, 1.8, mixPink(col));
    eyes(c, b, mood, t, ex, ey, b.k === 'P' ? 1.15 : 0.9);
    if (mood !== 'ko' && mood !== 'dodo' && b.k !== 'P') for (const s of [-1, 1]) li(c, INK, 2.8, ex + s * 1.8, ey - (mood === 'peur' ? 6 : 3), ex + s * 8, ey - (mood === 'peur' ? 5 : 6.2));
    if (b.k === 'D') { li(c, INK, 3.4, ex - 7, ey + 7.5, ex - 3, ey + 5.6, ex, ey + 6.6, ex + 3, ey + 5.6, ex + 7, ey + 7.5); }
    else if (mood === 'dodo') el(c, ex, ey + 6, 2 + Math.sin(t * 2.4), 2 + Math.sin(t * 2.4), INK);
    else if (mood === 'peur' || mood === 'ko') el(c, ex, ey + 6.4, 3, 2.6, INK); else if (b.k === 'P') arc(c, INK, 2, ex, ey + 4.6, 2.6, 0.2, Math.PI - 0.2); else arc(c, INK, 2, ex, ey + 8, 3, Math.PI * 1.15, Math.PI * 1.85);
    if (b.ai === 'rest' && !(b.daze > 0) && mood === 'ok') for (const s of [-1, 1]) { const u = (t * 2.2 + (s > 0 ? 0.5 : 0)) % 1; el(c, s * (14 + u * 8), hy - 4 - u * 7, 2 * (1 - u) + 0.6, 2.8 * (1 - u) + 0.6, ICE); }
  }
  const mixPink = col => light(dark('#ff6f8f', 0), col === '#ffcf33' ? 0.1 : 0.2);
  function hero(c, b, t, mood) {
    bloke(c, b, t, mood); const m = mood === 'fall' ? 'peur' : b.tee > 0 ? 'peur' : g.fete || (cheer > 0.5 && me.plant) ? 'joie' : 'ok', p = b.pop || 0;
    c.save(); c.translate(b.fx * 3.4 + b.bx * 0.4, -36 + b.fy * 1.6 + (me.plant ? 2.5 : 0)); c.scale(0.92 * (b.fx < -0.25 ? -1 : 1), 0.92);
    el(c, -1, -14.5, 6, 3.4, INK); el(c, -2, -18.5, 4.4, 3.6, INK);
    c.beginPath(); c.arc(0, 0, 15.2, 0, TAU); c.clip(); c.translate(0, 9); pepin(c, { mood: m, t }); c.restore();
    if (b.lvl || p) label(c, '×' + String(+mult().toFixed(1)).replace('.', ','), b.fx * 5 + b.bx, -13, 9.5, JA);
  }
  function chief(c, b, t, mood) {                                    // Octave en grand champion
    const q = b.ai === 'stomp' ? clamp(1 - b.at / 0.6, 0, 1) : 0, dizzy = b.ai === 'rest' || b.daze > 0, wind = b.ai === 'wind', dash = b.ai === 'dash', hop = q > 0.55 ? Math.sin((q - 0.55) / 0.45 * Math.PI) * 9 : 0;
    c.save(); c.translate(0, -23 - hop); c.scale(0.4, 0.4); const s = b.sq * 0.8; c.rotate(b.sa); c.scale(1 + s, 1 - s); c.rotate(-b.sa); c.scale(1 + b.wb * 0.2, 1 - b.wb * 0.2);
    el(c, 0, -50, 15, 9, INK); el(c, 3, -60, 10, 8, INK); el(c, 0, -36, 29, 14, INK);
    octave(c, { mood: mood === 'fall' ? 'grogne' : mood === 'pend' ? 'effort' : dizzy ? 'content' : wind || dash || q ? 'effort' : 'grogne', t: t * (dash ? 4 : 1), look: b.fx, col: b.fury ? '#e8324f' : '#ff5d73', arms: i => { const z = i < 3 ? -1 : 1, k = i % 3, a = t * 3 + i; if (mood === 'pend') return [z * (14 + k * 13), 50 - k * 5 + Math.sin(t * 13 + i) * 7]; if (mood === 'fall') return [z * (40 + k * 14), 20 - k * 22 + Math.sin(t * 20 + i) * 8]; if (k === 2 && (q || wind)) return [z * 56, 10 - Math.max(q, 0.35) * 60 + Math.sin(t * 14) * 4]; if (dash && k === 2) return [b.fx * 60 + z * 14, 14 + b.fy * 26]; return [z * (24 + k * 15), 50 - k * 5 + Math.sin(a) * (dash ? 7 : 2)]; } });
    if (b.fury && !dizzy) for (const z of [-1, 1]) for (let i = 0; i < 2; i++) { const u = (t * 1.7 + i * 0.5) % 1; c.globalAlpha = 1 - u; el(c, z * (40 + u * 26), -34 - u * 20, 5 + u * 9, 5 + u * 7, WH); c.globalAlpha = 1; }
    c.lineCap = 'butt'; c.strokeStyle = dark(WH, 0.24); c.lineWidth = 15; c.beginPath(); c.moveTo(-34, 14); c.quadraticCurveTo(b.bx, 38, 34, 14); c.stroke(); c.strokeStyle = WH; c.lineWidth = 11; c.beginPath(); c.moveTo(-34, 12); c.quadraticCurveTo(b.bx, 36, 34, 12); c.stroke();
    for (const k of [-1, 0, 1]) { const x = k * 17 + b.bx, y = 27 - Math.abs(k) * 5; po(c, WH, x - 4, y, x + 4, y, x + 1, y + 8, x + 6, y + 8, x, y + 19, x - 1, y + 11, x - 6, y + 11); }
    if (dizzy && mood !== 'fall' && mood !== 'pend') { c.strokeStyle = INK; for (const x of [-13, 13]) { el(c, x, -9, 11.4, 11.4, WH); c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * 0.7 + t * 9, r = 1 + i * 0.55; c.lineTo(x + Math.cos(a) * r, -9 + Math.sin(a) * r); } c.stroke(); } }
    c.restore();
  }
  function star(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
  function melon(c, b, t) {
    const hot = b.fuse > 0, blink = hot && Math.sin(b.fuse * 26) > 0, k = hot ? 1 + 0.07 * Math.sin(b.fuse * 26) : 1; c.save(); c.translate(0, -14); c.scale(k * (1 + b.sq * 0.6), k * (1 - b.sq * 0.6)); el(c, 0, 0, 18, 16, dark('#2fae4e', 0.3)); c.save(); c.clip(); el(c, -2, -2, 17, 15, blink ? '#ff5d73' : '#2fae4e');
    c.strokeStyle = blink ? RED : '#14663a'; c.lineWidth = 4; for (let i = -2; i < 4; i++) { const x = ((i * 9 + b.roll * 16) % 45 + 45) % 45 - 22; c.beginPath(); c.moveTo(x * 0.5, -17); c.quadraticCurveTo(x * 1.5, 0, x * 0.5, 17); c.stroke(); } el(c, -8, -8, 5, 3, 'rgba(255,255,255,.75)', -0.5); c.restore();
    li(c, INK, 3, 2, -15, 5, -21, 9, -22); if (hot) star(c, 10, -23, 6 + Math.sin(t * 40) * 2, JA); c.restore();
  }
  const moodOf = b => b.ai === 'dodo' ? 'dodo' : b.daze > 0.25 ? 'ko' : b.tee > 0 || b.held ? 'peur' : 'ok';
  function figure(c, b, t, mood) { if (b.k === 'me') hero(c, b, t, mood); else if (b.k === 'melon') melon(c, b, t); else if (b.k === 'B') chief(c, b, t, mood); else rival(c, b, t, mood); }
  function stand(c, b, t) {
    const X = sx(b.x), Y = sy(b.y), q = b.r / 20, lean = clamp(b.vx / 1500, -0.2, 0.2) + (b.tee > 0 ? Math.sin(t * 15) * 0.16 : 0) + (b.held ? -Math.sign(b.x) * 0.25 : 0);
    c.save(); c.translate(X, Y - b.z); c.rotate(lean); c.scale(b.k === 'melon' ? 1 : q, b.k === 'melon' ? 1 : q); figure(c, b, t, moodOf(b)); c.restore();
    if (b.k === 'me' || b.k === 'melon' || b.st !== 'on') return; const top = Y - b.r * (b.k === 'B' ? 2.25 : 2.75);
    if (b.daze > 0.2 || (b.k === 'B' && b.ai === 'rest')) for (let i = 0; i < 3; i++) { const a = t * 6 + i * TAU / 3; star(c, X + Math.cos(a) * b.r * 0.75, top + 6 + Math.sin(a) * 5, 5.5, JA); }
    if (b.ai === 'wind' || b.ai === 'stomp') { const s = 1 + Math.sin(t * 18) * 0.1; label(c, '!', X, top - 6, (b.k === 'B' ? 40 : 32) * s, '#ff6a3d'); }
    if (b.ai === 'dodo') for (let i = 0; i < 2; i++) { const u = (t * 0.5 + i * 0.5) % 1; c.globalAlpha = Math.sin(u * Math.PI); label(c, 'z', X + 14 + u * 16, top + 10 - u * 26, 13 + u * 9); c.globalAlpha = 1; }
  }

  /* ---------- Rendu : décor ---------- */
  function rim(c, i, r0, r1, dy = 0) { c.moveTo(CX + Math.cos(i / N * TAU) * r0, CY + Math.sin(i / N * TAU) * r0 * KY + dy); for (let j = 0; j <= 5; j++) { const a = (i + j / 5) / N * TAU, r = r1 + (j && j < 5 ? rough[i * 5 + j] : 0); c.lineTo(CX + Math.cos(a) * r, CY + Math.sin(a) * r * KY + dy); } for (let j = 5; j >= 0; j--) { const a = (i + j / 5) / N * TAU; c.lineTo(CX + Math.cos(a) * r0, CY + Math.sin(a) * r0 * KY + dy); } }
  const lvl = s => Math.min(2, s.lv + (s.warn > 0 ? 1 : 0));
  function plate(c, dy, grow = 0) { c.beginPath(); for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) { const a = (i + j / 5) / N * TAU, r = RAD[lvl(sect[i])] + grow + (j ? rough[i * 5 + j] : 0); if (!j) { const p = RAD[lvl(sect[(i + N - 1) % N])] + grow; c.lineTo(CX + Math.cos(a) * p, CY + Math.sin(a) * p * KY + dy); } c.lineTo(CX + Math.cos(a) * r, CY + Math.sin(a) * r * KY + dy); } c.closePath(); }
  function bales(c, i, r) { for (let j = 0; j < 3; j++) { const a = (i + (j + 0.5) / 3) / N * TAU, x = CX + Math.cos(a) * (r - 8), y = CY + Math.sin(a) * (r - 8) * KY; c.save(); c.translate(x, y); c.rotate(Math.atan2(Math.cos(a) * KY, -Math.sin(a))); const w = r * TAU / N / 3; re(c, -w / 2 + 0.8, -3.5, w - 1.6, 10, dark(PAILLE, 0.26), 4); re(c, -w / 2 + 0.8, -5, w - 1.6, 9, PAILLE, 4); re(c, -w / 2 + 3.5, -3.8, w * 0.45, 2.4, light(PAILLE, 0.45), 1.2); c.restore(); } }
  function build(c) {                                                // le rocher et l'argile, refaits quand un morceau tombe
    c.clearRect(-20, -20, 500, 500); c.save(); c.translate(230 - CX, 170 - CY);
    const D = dark(RO, 0.42), M = dark(RO, 0.2), b = CY + 62; // dessous en cône bosselé
    c.fillStyle = D; c.beginPath(); for (const [x, y] of [[-112, 60], [-116, 128], [-98, 176], [-76, 190], [-62, 224], [-26, 240], [2, 274], [30, 242], [64, 222], [80, 188], [104, 170], [116, 124], [112, 60]]) c.lineTo(CX + x, CY + y); c.closePath(); c.fill();
    po(c, M, CX - 112, CY + 60, CX - 116, CY + 128, CX - 98, CY + 176, CX - 76, CY + 190, CX - 62, CY + 224, CX - 40, CY + 178, CX - 34, CY + 60); po(c, dark(RO, 0.31), CX - 40, CY + 178, CX - 62, CY + 224, CX - 26, CY + 240, CX + 2, CY + 274, CX + 14, CY + 190, CX + 30, CY + 60);
    for (const [x, y, r] of [[-76, 172, 10], [48, 198, 9], [-14, 214, 7], [86, 164, 8]]) { el(c, CX + x, b + y - 62, r, r * 0.8, dark(RO, 0.55)); el(c, CX + x + 1, b + y - 59, r * 0.8, r * 0.5, RO); }
    for (let d = 30; d >= 0; d -= 2) { plate(c, d); c.fillStyle = d > 22 ? dark(RO, 0.4) : d > 12 ? dark(RO, 0.22) : d > 5 ? RO : dark(CLAY, 0.3); c.fill(); }
    plate(c, 0); c.fillStyle = CLAY; c.fill(); c.save(); c.clip();
    c.strokeStyle = '#f7d6a4'; c.lineWidth = 5; for (const r of [36, 64, 92, 118]) { c.beginPath(); c.ellipse(CX, CY, r, r * KY, 0, 0, TAU); c.stroke(); } el(c, CX, CY, 33, 33 * KY, '#ffdfae');
    re(c, CX - 27, CY - 14, 8, 28, WH, 3); re(c, CX + 19, CY - 14, 8, 28, WH, 3);
    if (ice.on) { const X = sx(ice.x), Y = sy(ice.y), q = ice.r; el(c, X + 2, Y + 4, q + 3, (q + 3) * KY, dark('#7fd4f2', 0.15)); el(c, X, Y, q + 2, (q + 2) * KY, WH); el(c, X, Y + 1, q - 3, (q - 3) * KY, ICE); for (const [x, y, w] of [[-20, -14, 26], [6, 8, 30], [-26, 20, 18]]) li(c, WH, 4, X + x, Y + y, X + x + w, Y + y - w * 0.35); li(c, '#7fd4f2', 2, X + 10, Y - 26, X + 18, Y - 12, X + 30, Y - 9); }
    c.restore(); for (let i = 0; i < N; i++) bales(c, i, RAD[lvl(sect[i])]); c.restore();
  }
  function chunk(c, i, r0, r1) { for (let d = 26; d > 0; d -= 4) { c.beginPath(); rim(c, i, r0, r1, d); c.fillStyle = d > 12 ? dark(RO, 0.24) : RO; c.fill(); } c.beginPath(); rim(c, i, r0, r1); c.fillStyle = CLAY; c.fill(); }
  const COLS = ['#3f7bf0', '#ffcf33', '#18b3a2', '#ff7a1a', '#8a56e8', '#ffffff']; let fans = null;
  function mkFans() { return COLS.map(col => sprite(30, (c, m) => { el(c, m, m + 10, 9, 8, dark(col, 0.22)); el(c, m - 1, m + 9, 8, 7.4, col); el(c, m, m - 2, 8.5, 8, WH); el(c, m, m - 1.5, 6.2, 5.6, INK); el(c, m - 2.2, m - 2, 1.1, 1.9, WH); el(c, m + 2.2, m - 2, 1.1, 1.9, WH); })); }
  const sky = Array.from({ length: 34 }, (_, i) => [(i * 137) % 460 - 30, (i * 211) % 880 - 80, 1.2 + i % 3 * 0.8]);
  function backdrop(c, t) {
    const x0 = view.x0, x1 = view.x1, y0 = view.y0, y1 = view.y1, B = pal.bg; c.fillStyle = B; c.fillRect(x0 - 10, y0 - 10, x1 - x0 + 20, y1 - y0 + 20);
    c.fillStyle = '#ea70ae'; for (let i = 0; i < 16; i += 2) { const a = i / 16 * TAU + t * 0.02; c.beginPath(); c.moveTo(CX, 330); c.lineTo(CX + Math.cos(a) * 800, 330 + Math.sin(a) * 800); c.lineTo(CX + Math.cos(a + TAU / 16) * 800, 330 + Math.sin(a + TAU / 16) * 800); c.fill(); }   // soleil levant
    el(c, 200, 262, 150, 150, '#f28cc0'); for (const [x, y, r] of sky) el(c, x, y, r, r, '#ffd0ec');
    for (const [x, y, r, s] of [[34, 622, 20, 0.5], [372, 664, 27, 0.4], [96, 712, 12, 0.7], [330, 582, 9, 0.9], [18, 748, 30, 0.35]]) { const Y = y + Math.sin(t * s + x) * 7; el(c, x, Y, r, r * 0.86, pal.sea); el(c, x - r * 0.12, Y - r * 0.14, r * 0.86, r * 0.7, '#cf4a90'); el(c, x + r * 0.2, Y, r * 0.22, r * 0.17, pal.sea); }
    // Tribune : trois rangs de supporters sur une plateforme en arc
    fans ||= mkFans(); const J = cheer > 0 ? Math.min(1, cheer * 1.6) : 0;
    for (let k = 0; k < 3; k++) { const y = 176 + k * 19, r = 330; c.fillStyle = k % 2 ? '#9a2f86' : '#86267a'; c.beginPath(); c.moveTo(18 - k * 4, y + 34); c.quadraticCurveTo(200, y - 14, 382 + k * 4, y + 34); c.lineTo(382 + k * 4, 262); c.lineTo(18 - k * 4, 262); c.fill();
      for (let i = 0; i < 13; i++) { const u = (i + 0.5 + (k % 2) * 0.5) / 13.5, x = 24 + u * 352, yy = y + 34 - 4 * u * (1 - u) * 24 - 10, h = Math.abs(Math.sin(t * (J ? 11 : 1.6) + i * 1.7 + k * 2.1)) * (1.5 + J * 13); c.drawImage(fans[(i * 5 + k * 3 + i * i) % 6], x - 15, yy - 15 - h, 30, 30); } }
    // Toit suspendu au-dessus de la tribune, avec ses quatre glands
    { const Y = Math.min(74, y0 + 128), sw = Math.sin(t * 0.8) * 2; for (const q of [-62, 62]) li(c, '#86267a', 3, CX + q, y0 - 10, CX + q * 0.9 + sw, Y - 30); c.save(); c.translate(CX + sw, Y);
      po(c, '#5b1a5e', -98, 6, -72, -34, 72, -34, 98, 6, 88, 14, -88, 14); po(c, '#86267a', -98, 4, -72, -36, 72, -36, 98, 4); for (let i = -4; i < 5; i++) li(c, '#9a2f86', 3, i * 16, -32, i * 21, 0); re(c, -78, -43, 156, 10, '#6d1f68', 5); re(c, -101, 1, 202, 8, WH, 4); re(c, -101, 6, 202, 4, dark(WH, 0.18), 2);
      ['#3f7bf0', '#18b3a2', '#ff5540', WH].forEach((q, i) => { const x = -84 + i * 56, a = Math.sin(t * 1.5 + i) * 0.1; c.save(); c.translate(x, 10); c.rotate(a); el(c, 0, 3, 5, 5, dark(q, 0.15)); po(c, q, -5, 6, 5, 6, 8, 27, -8, 27); po(c, dark(q, 0.18), 1, 6, 5, 6, 8, 27, 3, 27); c.restore(); }); c.restore(); }
    // Guirlande de lanternes
    li(c, '#86267a', 2.4, ...Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [-10 + u * 420, 118 + 4 * u * (1 - u) * 34]; }).flat());
    for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7, x = -10 + u * 420, y = 118 + 4 * u * (1 - u) * 34, a = Math.sin(t * 1.7 + i) * 0.1 + (J ? Math.sin(t * 9 + i) * 0.12 : 0), col = i % 2 ? '#ff5540' : JA; c.save(); c.translate(x, y); c.rotate(a); re(c, -4, 0, 8, 4, INK, 1); el(c, 0, 14, 11, 12, dark(col, 0.2)); el(c, -1.4, 13, 9.4, 11, col); c.strokeStyle = dark(col, 0.2); c.lineWidth = 1.4; for (const q of [-4, 2, 8]) { c.beginPath(); c.ellipse(0, 12 + q, 9, 2.5, 0, 0, Math.PI); c.stroke(); } re(c, -4, 24, 8, 3, INK, 1); c.restore(); }
  }
  const orbit = o => { const a = o.slot / 14 * TAU + g.t * 0.32 + (g.over ? g.endT * 0.32 : 0); return [CX + Math.cos(a) * 214, 446 + Math.sin(a) * 158, Math.sin(a)]; };
  function flyer(c, o, t) {
    const b = o.b, k = b.k === 'melon' ? 0 : ease(clamp((o.t - 0.45) / 1.1, 0, 1)), [ox, oy, s] = orbit(o), bx = o.x0 + o.vx * o.t, by = o.y0 + o.vy * o.t + (o.back ? -70 : -20) * o.t + 330 * o.t * o.t, X = lerp(bx, ox, k), Y = lerp(by, oy, k), q = lerp(b.r / 20, (b.r / 20) * lerp(0.44, 0.58, (s + 1) / 2), k); if (b.k === 'melon' && o.t > 1.4) return;
    c.save(); c.translate(X, Y); c.rotate(o.spin * Math.min(o.t, 1.2) + Math.max(0, o.t - 1.2) * Math.sign(o.spin) * 0.8); c.scale(q, q); c.translate(0, 18); b.tee = 0; b.daze = b.k === 'B' ? 0 : b.daze; figure(c, b, t + b.id, b.k === 'B' || b.k === 'me' ? 'fall' : k > 0.7 ? 'ko' : 'peur'); c.restore();
  }
  function draw(c, t) {
    const sl = slow > 0, f = sl ? 0.14 : 0.08; let tx = CX, ty = CY; if (sl) { const v = me.tee > 0 ? me : outs.length ? outs.at(-1).b : me; tx = lerp(CX, sx(v.x), 0.5); ty = lerp(CY, sy(v.y), 0.5); } zoom.z += ((sl ? 1.07 : 1) - zoom.z) * f; zoom.x += (tx - zoom.x) * f; zoom.y += (ty - zoom.y) * f;
    c.save(); c.translate(zoom.x, zoom.y); c.scale(zoom.z, zoom.z); c.translate(-zoom.x, -zoom.y);
    backdrop(c, t); const behind = o => { const k = clamp((o.t - 0.45) / 1.1, 0, 1); return k > 0.5 ? orbit(o)[2] < 0 : o.back; };
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2; c.setLineDash([2, 9]); c.lineCap = 'round'; c.beginPath(); c.ellipse(CX, 446, 214, 158, 0, 0, TAU); c.stroke(); c.setLineDash([]);
    for (const o of outs) if (behind(o)) flyer(c, o, t);
    const bit = (s, bk) => { if (s.back !== bk) return; c.save(); const X = CX + Math.cos(s.a) * s.r1, Y = CY + Math.sin(s.a) * s.r1 * KY; c.translate(X + Math.cos(s.a) * 40 * s.t, Y + 420 * s.t * s.t); c.rotate(s.spin * s.t); c.scale(1 - s.t * 0.3, 1 - s.t * 0.3); c.translate(-X, -Y); chunk(c, s.i, s.r0, s.r1); c.restore(); };
    for (const s of shards) bit(s, true);
    const hung = g.foes.filter(b => b.held), dangle = b => { const h = b.held; c.save(); c.translate(sx(h.hx), sy(h.hy) + (h.hy < 0 ? 6 : 24)); c.rotate(Math.sin(t * 5) * 0.22); c.scale(h.r / 20, h.r / 20); c.translate(0, 14); h.tee = 1; figure(c, h, t, 'peur'); c.restore(); };
    const pend = b => { c.save(); c.translate(sx(b.x), sy(b.y) + (b.y < 0 ? 44 : 64) + Math.sin(t * 9) * 3 - (1 - b.at / 1.5) * 12); c.rotate(Math.sin(t * 6) * 0.09); c.scale(b.r / 20, b.r / 20); b.tee = 1; chief(c, b, t, 'pend'); c.restore(); }, gr = g.foes.find(b => b.st === 'grip');
    if (gr && gr.y < 0) pend(gr);
    for (const b of hung) if (b.held.hy < 0) dangle(b);
    if (!base) { base = sprite(480, build); dirty = false; } else if (dirty) { build(base.getContext('2d')); dirty = false; }
    c.drawImage(base, CX - 230, CY - 170, 480, 480);
    sect.forEach((s, i) => { if (!(s.warn > 0)) return; const near = s.warn < 1.8, j = near ? 1.6 : 0; c.save(); c.translate(Math.sin(t * 60 + i) * j, Math.cos(t * 53 + i * 2) * j + (near ? (1.8 - s.warn) * 2 : 0)); chunk(c, i, RAD[s.lv + 1], RAD[s.lv]); const on = near && Math.sin(t * 16) > 0; c.beginPath(); rim(c, i, RAD[s.lv + 1] + 3, RAD[s.lv] - 3); c.fillStyle = on ? '#ff8a55' : '#ffc27a'; if (near) c.fill(); bales(c, i, RAD[s.lv]); const a = (i + 0.5) / N * TAU, r = RAD[s.lv + 1], X = q => CX + Math.cos(a + q[0]) * (r + q[1]), Y = q => CY + Math.sin(a + q[0]) * (r + q[1]) * KY; if (near) li(c, INK, 2.4, ...[[-0.1, 1], [-0.03, 7], [-0.06, 14], [0.03, 20]].flatMap(q => [X(q), Y(q)])); c.restore(); });
    for (const s of splats) { const a = clamp((9 - s.t) / 3, 0, 1); if (!a) continue; c.globalAlpha = a * 0.8; for (let i = 0; i < 7; i++) { const an = i * 0.9 + s.s, d = i ? 10 + (i * 37 + s.s * 13) % 26 : 0, q = i ? 3 + i % 3 * 3 : 17; if (Math.hypot(s.x + Math.cos(an) * d, s.y + Math.sin(an) * d) < edge(s.x, s.y) - 10) el(c, sx(s.x + Math.cos(an) * d), sy(s.y + Math.sin(an) * d), q, q * KY, '#ff7f93'); } c.globalAlpha = 1; }
    for (const w of rings) { const u = w.r / w.max; c.globalAlpha = 1 - u * u; c.strokeStyle = WH; c.lineWidth = 12 * (1 - u) + 3; c.beginPath(); c.ellipse(sx(w.x), sy(w.y), w.r, w.r * KY, 0, 0, TAU); c.stroke(); c.strokeStyle = '#ff8a55'; c.lineWidth = 3; c.beginPath(); c.ellipse(sx(w.x), sy(w.y) + 3, w.r * 0.94, w.r * KY * 0.94, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    if (gr) {                                                         // deux tentacules crispés sur la paille
      if (gr.y >= 0) pend(gr); for (const q of [-0.2, 0.2]) { const a = gr.ga + q, e = edge(gr.x, gr.y) - 12, X = CX + Math.cos(a) * e, Y = CY + Math.sin(a) * e * KY + Math.sin(t * 30 + q * 9) * 1.2, col = '#e8324f', x = CX + Math.cos(a) * (e + 24), y = CY + Math.sin(a) * (e + 24) * KY + 12; li(c, dark(col, 0.24), 13, x, y, X, Y); el(c, X, Y, 9, 7.5, light(col, 0.35)); for (const h of [-1, 1]) el(c, X + h * 3.4, Y, 1.7, 1.7, dark(col, 0.2)); }
    }
    const list = [...g.foes.filter(b => b.st !== 'grip'), ...g.balls]; if (me.st !== 'out') list.push(me); list.sort((a, b) => a.y - b.y);
    for (const b of list) { const k = b.st === 'drop' ? clamp(1 - b.z / 560, 0.15, 1) : 1; el(c, sx(b.x) + 4 * k, sy(b.y) + 2, b.r * 1.06 * k, b.r * 0.62 * k, `rgba(27,16,53,${b.st === 'drop' ? 0.34 : 0.24})`); if (b.st === 'drop') { c.strokeStyle = b === me ? OR : INK; c.lineWidth = 2.5; c.setLineDash([6, 6]); c.beginPath(); c.ellipse(sx(b.x), sy(b.y), b.r * 1.2, b.r * 1.2 * KY, t * 2, 0, TAU); c.stroke(); c.setLineDash([]); } }
    if (me.st === 'on' && me.plant && !g.over) {                      // jauge du blocage : l'anneau épais se referme, puis il ne reste que le frein
      const u = me.calm / PARE, X = sx(me.x), Y = sy(me.y) + 1, el2 = (k, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(X, Y, me.r * k, me.r * k * 0.72, 0, 0, TAU); c.stroke(); };
      if (u < 1) { const k = lerp(1.9, 1.15, u); el2(k, 9, INK); el2(k, 5.5, JA); } else { c.globalAlpha = 0.35; el2(1.15, 2.5, OR); c.globalAlpha = 1; }
    }
    if (me.st === 'on' && !g.over) for (const b of g.foes) {          // garde levée : un mur au sol, tourné vers Pépin ; il s'ouvre quand le coup porte
      if (b.st !== 'on') { b.mur = 0; continue; } b.mur = lerp(b.mur || 0, g.guard(b) && Math.hypot(b.x - me.x, b.y - me.y) < b.r + me.r + 95 ? 1 : 0, 0.22); b.para = Math.max(0, (b.para || 0) - 0.06); if (b.mur < 0.25) continue;
      const a = Math.atan2(b.fy, b.fx), q = b.r + 9 + b.para * 5, h = 0.75 * b.mur; for (const [w, col] of [[10, INK], [5.5, b.para > 0 ? JA : WH]]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.ellipse(sx(b.x), sy(b.y) - 2, q, q * KY, 0, a - h, a + h); c.stroke(); }
    }
    const vu = !g.over && g.vise(); if (vu) {                         // bon axe : le bord visé montre la sortie
      const R = vu.b, k = R.x * vu.nx + R.y * vu.ny, e = edge(R.x, R.y), l = -k + Math.sqrt(Math.max(0, k * k + e * e - R.x * R.x - R.y * R.y)), a = Math.atan2(R.y + vu.ny * l, R.x + vu.nx * l), E = edge(Math.cos(a), Math.sin(a));
      for (const [w, col] of [[12, INK], [7, JA]]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.ellipse(CX, CY, E - 5, (E - 5) * KY, 0, a - 0.24, a + 0.24); c.stroke(); }
      for (let i = 0; i < 2; i++) { const d = E + Math.min(12, 177 / Math.max(0.01, Math.abs(Math.cos(a))) - E) + i * 13 + (t * 30) % 6; c.save(); c.translate(CX + Math.cos(a) * d, CY + Math.sin(a) * d * KY); c.rotate(Math.atan2(Math.sin(a) * KY, Math.cos(a))); li(c, INK, 8.5, -5, -9, 4, 0, -5, 9); li(c, JA, 4.5, -5, -9, 4, 0, -5, 9); c.restore(); }
    }
    if (me.st === 'on' && joy.on && !g.over) { const v = Math.hypot(me.vx, me.vy), l = Math.hypot(me.fx, me.fy) || 1, q = me.r + 10 + v * 0.045, a = Math.atan2(me.fy * KY, me.fx), X = sx(me.x + me.fx / l * q), Y = sy(me.y + me.fy / l * q); c.save(); c.translate(X, Y); c.rotate(a); po(c, INK, 14, 0, -6, -11, -6, 11); po(c, WH, 9, 0, -3, -6.5, -3, 6.5); c.restore(); }
    for (const b of list) if (b.pal && b.id < b.pal.id && b.pal.st === 'on' && b.st === 'on') { const p = b.pal; li(c, dark(b.col, 0.14), 9, sx(b.x), sy(b.y) - 26, (sx(b.x) + sx(p.x)) / 2, (sy(b.y) + sy(p.y)) / 2 - 30, sx(p.x), sy(p.y) - 26); el(c, (sx(b.x) + sx(p.x)) / 2, (sy(b.y) + sy(p.y)) / 2 - 29, 7, 7, WH); }
    for (const b of list) { stand(c, b, t); if (b.held) li(c, dark(b.col, 0.14), 9, sx(b.x), sy(b.y) - 20, sx(b.held.hx), sy(b.held.hy) + (b.held.hy < 0 ? -20 : 0)); }
    for (const b of hung) if (b.held.hy >= 0) dangle(b);
    for (const s of shards) bit(s, false);
    for (const o of outs) if (!behind(o)) flyer(c, o, t);
    c.restore();
    for (let i = 0; i < 3; i++) { const x = 31 + i * 27, y = view.y0 + 92, on = i < g.lives; c.save(); c.translate(x, y); c.scale(0.74, 0.74); if (on) { el(c, 0, 0, 16.5, 16.5, INK); c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.clip(); c.translate(0, 9); pepin(c, { t: 0 }); } else { c.globalAlpha = 0.4; el(c, 0, 0, 13, 13, INK); } c.restore(); }
    if (joy.on) { c.globalAlpha = 0.24; el(c, joy.x, joy.y, 44, 44, INK); c.globalAlpha = 0.8; const l = Math.hypot(joy.kx - joy.x, joy.ky - joy.y), k = l > 28 ? 28 / l : 1; el(c, joy.x + (joy.kx - joy.x) * k, joy.y + (joy.ky - joy.y) * k, 18, 18, WH); c.globalAlpha = 1; }
    if (said) { const n = said.t, s = n < 0.18 ? back(n / 0.18) : !g.over && n > 1.15 ? clamp((1.3 - n) / 0.15, 0, 1) : 1; label(c, said.s, W / 2, 186, Math.min(34, 560 / said.s.length) * Math.max(0, s), said.col); }
  }
  return {
    g, update, draw, hint: [178, 520],
    down(x, y) { joy.on = true; joy.x = joy.kx = x; joy.y = joy.ky = y; },
    move(x, y) { joy.kx = x; joy.ky = y; },
    up() {
      joy.on = false; const k = me.choc; me.choc = null;               // 0,1 s de grâce : lâcher juste après le choc bloque encore
      if (k && me.gl > 0.2 && !g.over && me.st === 'on' && k.a.st === 'on' && g.t - k.t < 0.12) { me.vx = k.vx * 0.3; me.vy = k.vy * 0.3; me.shove = 0; parry(k.a); }
    },
  };
}
