// Pêche aux comètes : Pépin lance l'hameçon dans sa bulle. À la descente on évite tout ; au premier contact la bulle éclate, la ligne remonte et on attrape.
// Trois lancers. Les prises se suivent sur la ligne : chaque prise de la même espèce que la précédente vaut plus, une autre espèce coupe la série.
// Repère : y = profondeur en pixels (0 = surface, 10 px = 1 m), x de 0 à 400. L'hameçon reste à hauteur fixe à l'écran, la caméra suit y.
import { W, TAU, clamp, lerp, ease, back, rng, light, dark, mix, label, nf, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

// Réglages mesurés au robot (test/bots/peche-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { gain: 1.25, k: 15, vx: 640, vlourd: 430, bord: 24, d0: 208, d1: 318, m0: 225, m1: 275, rb: 11, rh: 15, rlourd: 25, serie: [5, 15, 25, 40, 60, 85, 110, 130, 150, 170], legende: [100, 130, 190],
  des: -14, trois: 0.8, perd: 3, fuite: 125, curieux: 42, courant: 100, croque: 0.62, grace: 0.7, faim: 5, bras: 4 };
export const prix = k => P.serie[Math.min(k, P.serie.length) - 1];   // ce que vaut la k-ième prise d'affilée de la même espèce
export const xDe = (o, t) => o.b ? o.b.x + o.b.dx + o.ox + Math.sin(t * 3 + o.f) * 3 : o.x + Math.sin(t * o.w + o.f) * o.a;
// La ligne suit le doigt, avec une vitesse limite. Partagé avec les robots. h : { x, tx, vx }
export function suis(h, dt, pousse = 0, lourd = false) {
  const m = lourd ? P.vlourd : P.vx, v = clamp((h.tx - h.x) * P.k, -m, m); h.vx = v; h.x = clamp(h.x + (v + pousse) * dt, P.bord, W - P.bord); h.tx = clamp(h.tx + pousse * dt, P.bord, W - P.bord);
}
export const vitesse = (g, y) => g.phase === 'descend' ? lerp(P.d0, P.d1, clamp(y / 3000, 0, 1)) : lerp(P.m1, P.m0, clamp(y / 3000, 0, 1));
// Pardon au bord : ce qui sert la série s'accroche de loin, ce qui la couperait doit être touché pour de vrai
export const tolere = (o, e) => o.k === 'our' ? -5 : e == null || o.e === e ? 8 : -10;
export const suite = l => { let n = 0; while (n < l.length && l[l.length - 1 - n].e === l.at(-1).e) n++; return n; };

/* ---------- La mer du jour : trois colonnes d'eau, tirées d'avance ---------- */
// Mers choisies au robot parmi quelques centaines, parce que le bon robot et le débutant y gagnent autant (peche-robots.mjs graines). À refaire si une règle change. Le jour en tire trois, en miroir ou non, avec ses espèces.
const GRAINES = [[264, 283, 26, 282, 250, 104, 62, 92, 67, 57, 46, 70, 13, 41, 76, 8], [92, 73, 280, 59, 244, 90, 240, 262, 3, 248, 271, 81], [284, 96, 66, 48, 229, 249, 58, 262, 49, 109, 251, 204, 260, 110, 305, 87]];
const RANGS = ['duo garde garde ronde banc duo', 'duo trio garde garde garde ronde ronde banc banc', 'duo trio trio trio garde garde garde garde ronde ronde banc banc'];
function colonne(r, n, noms, miroir, sans) {
  const objs = [], bancs = [], courants = [], X = [52, 126, 200, 274, 348]; let y = 500, abs = 0; const especes = [0, 1, 2];
  const nb = [0, 0, 0, 0], com = (e, x, yy, a = r.range(5, 20)) => nb[e]++ + objs.push({ k: 'com', e, x, y: yy, a, w: r.range(1, 1.9), f: r.range(0, TAU), r: 19 });
  const our = (x, yy, a = 0) => objs.push({ k: 'our', x, y: yy, a, w: 1.2, f: r.range(0, TAU), r: 18 });
  const u = () => clamp((y - 500) / 2600, 0, 1) * 0.75 + n * 0.12, dy = () => lerp(180, 126, u()), jx = i => X[i] + r.range(-9, 9), jy = () => y + r.range(-17, 17);
  // Dans un filon, une espèce sur trois manque presque toujours : tôt ou tard, il faut changer de série au bon moment
  const deux = () => { const l = [0, 1, 2].filter(i => i !== abs || r() < P.trois); return r.shuffle(l).map(i => especes[i]); };
  const RANG = {
    duo: () => { const c = r.shuffle([0, 1, 2, 3, 4]), e = deux(); e.slice(0, 2).forEach((q, i) => com(q, jx(c[i]), jy())); },
    trio: () => { const c = r.shuffle([0, 1, 2, 3, 4]), e = deux(); for (let i = 0; i < 3; i++) com(e[i % e.length], jx(c[i]), jy(), r.range(3, 12)); },
    garde: () => { const c = r.shuffle([0, 1, 2, 3, 4]), e = deux(); com(e[0], jx(c[0]), jy()); com(e[1], jx(c[1]), jy()); if (!sans.includes('oursin')) our(X[c[2]], y); },
    ronde: () => { const e = deux(); com(e[0], 200, y - 22, r.range(95, 125)); if (!sans.includes('oursin')) our(X[r.pick([0, 4])], y + 30); com(e[1], r.pick([110, 290]), y + 34); y += 26; },
    banc: () => {
      if (sans.includes('banc')) return RANG.trio(); const e = especes.slice().sort((p, q) => nb[p] - nb[q])[0], b = { x: r.pick([95, 150, 250, 305]), y: y + 40, dx: 0, l: 34 }; bancs.push(b);
      nb[e] += 5; const x = r.int(2, 3), autre = r.pick(especes.filter(q => q !== e)); for (const [i, [ox, oy]] of [[0, -44], [-25, -16], [25, -12], [-12, 18], [16, 24], [-2, 52]].entries()) objs.push({ k: 'com', e: i === x ? autre : e, b, ox, y: b.y + oy, f: r.range(0, TAU), r: 14, petit: true });
      y += 90;
    },
  };
  com(especes[r.int(0, 2)], 200, y, 0); y += 165; com(especes[r.int(0, 2)], r.pick([90, 310]), y); com(especes[r.int(0, 2)], 200, y + 10); y += 150;
  // Toujours les mêmes rangs, dans un autre ordre
  const rangs = r.shuffle(RANGS[n].split(' ')), manque = r.shuffle([0, 1, 2]); let courant = n ? 900 : 1e9;
  if (rangs[0] === 'banc') rangs.push(rangs.shift());
  for (const [i, q] of rangs.entries()) {
    abs = manque[Math.floor(i / 3) % 3];
    if (y > courant && courants.length < 2 && !sans.includes('courant')) { courants.push({ y: y - 60, h: 430, s: r.pick([-1, 1]) }); courant = y + 850; }
    RANG[q](); y += dy();
  }
  for (const o of objs) { if (o.k === 'com') o.e = noms[o.e]; if (miroir) { if (o.b) o.ox = -o.ox; else { o.x = W - o.x; o.a = -o.a; } } } if (miroir) { for (const b of bancs) b.x = W - b.x; for (const c of courants) c.s = -c.s; }
  objs.sort((a, b) => a.y - b.y); return { L: Math.round(y + 90), objs, bancs, courants, oct: 400 };
}

export function create(env) {
  const { snd, fx, view, rng: r, pal, vib } = env, sans = env.sans || [], ordre = r.shuffle([0, 1, 2, 3]);
  const mers = RANGS.map((_, n) => colonne(rng(env.graines?.[n] ?? r.pick(GRAINES[n])), n, r.shuffle([0, 1, 2].map(i => ordre[(n + i) % 4])), r() < 0.5, sans));
  // s : lancers partis, phase : attente > lance > descend > mord > remonte > fete > fin, tp : temps dans la phase, tl : temps depuis le lancer (il fait bouger les comètes)
  const g = { s: 0, n: 0, phase: 'attente', x: W / 2, tx: W / 2, vx: 0, y: 0, t: 0, tl: 0, tp: 0, m: mers[0], mers, prises: [], leg: false, oct: null, banque: 0, fonds: 0, fond: 0, pris: 0, coupes: 0, piques: 0, volees: 0, secousses: 0, meilleure: 0, prof: [], gains: [], fini: false, P };
  const va = p => { g.phase = p; g.tp = 0; };
  const pousseA = y => { for (const c of g.m.courants) if (y > c.y && y < c.y + c.h) return c.s * P.courant * Math.min(1, (y - c.y) / 50, (c.y + c.h - y) / 50); return 0; };
  g.pousseA = pousseA;
  const d = { sy: 400, cam: -400, msg: null, vus: new Set(), trace: [], fuit: [], mots: [], tas: [], joie: 0, clac: 0, miam: 0, gele: 0, seau: 0, bip: 0, fin: 0, lag: W / 2, lx: 118, ly: 330 };
  const dire = (s, size = 28, l = 1, y = 0) => { d.msg = { s, size, t: 0, d: l, y }; }, ey = y => y - g.y + d.sy, unefois = (k, f) => { if (!d.vus.has(k)) { d.vus.add(k); f(); } };
  const mot = (x, y, s, col, size, l) => { if (d.mots.length > 7) d.mots.shift(); d.mots.push({ x, y, s, col, size, l, t: 0 }); };   // texte accroché à l'écran, pas à l'eau qui défile
  const COUL = ['#ff9a3c', '#ff7fb0', '#ffe04d', '#8df5cf'];
  env.side('0 m');
  function fxLance() { d.trace = []; snd.noise(0.3, { v: 0.09, f: 700, to: 2600 }); snd.tone(300, 0.3, { type: 'triangle', v: 0.08, to: 900 }); if (g.n === 2) dire('Dernier lancer !', 28, 1.1); }
  function fxPlouf() { snd.noise(0.35, { v: 0.2, f: 900, to: 260 }); snd.tone(520, 0.2, { v: 0.12, to: 130 }); fx.burst(g.x, d.sy, ['#ffffff', '#bff3ff'], 18, { sp: 240, r: 5, up: 130, g: 700 }); fx.shake(3); unefois('evite', () => dire('Évite tout !', 32, 1.3)); }
  function fxFrole() { d.gele = 0.35; snd.tone(900, 0.09, { type: 'triangle', v: 0.06, to: 1500 }); vib(6); for (const s of [-1, 1]) fx.burst(g.x + s * 14, d.sy, '#ffffff', 2, { sp: 120, r: 3, g: -200 }); }   // passé au ras : la bulle tremblote, sans plus
  function fxMord(o) {
    d.bip = 0; fx.freeze(0.08); fx.shake(9); vib(35); snd.pop(20); snd.noise(0.18, { v: 0.16, f: 2400, to: 700 }); [0, 1, 2, 3].forEach(i => snd.note(3 + i * 2, { at: 0.12 + i * 0.05 }));
    const y = d.sy; fx.ring(g.x, y, '#ffffff', 12, 62, 0.4, 7); fx.burst(g.x, y, ['#ffffff', '#bff3ff'], 14, { sp: 230, r: 5, g: -120 }); if (o) { const X = xDe(o, g.tl); fx.ring(X, ey(o.y), o.k === 'our' ? '#ff4d6d' : '#ffe04d', 20, 46, 0.7, 8); }
    if (!o) { fx.shake(14); fx.burst(g.x, y + 20, ['#f3d9a8', '#ffffff', '#ffe04d'], 26, { sp: 280, r: 6, up: 160 }); snd.win(); dire(g.leg ? 'La Doyenne mord !' : 'Le fond !', 25, 1.3, 610); }
    else dire(g.n || d.vus.has('attrape') ? `${Math.round(g.y / 10)} m, remonte !` : 'Attrape !', g.n ? 24 : 34, 1, 600); d.vus.add('attrape');
  }
  function fxAttrape(p, l, k) {
    p.s = -0.6; for (const q of g.prises) if (q !== p) q.s -= 1; d.clac = 0.18; const y = ey(p.y); vib(8); snd.pop(6 + k); snd.note(Math.min(k, 12) + 3);
    fx.burst(p.x, y, [COUL[p.e], '#ffffff'], 7 + Math.min(k, 8), { sp: 170 + k * 12, r: 4 }); mot(clamp(p.x + (p.x < 200 ? 34 : -34), 50, 350), y + 44 - (k % 3) * 17, '+' + p.v, k > 1 ? COUL[p.e] : '#ffffff', Math.min(15 + k * 2, 32), 0.7);
    if (k === 3) unefois('serie', () => dire('Même espèce, ça paie plus !', 19, 1.7, 596));
    if (k === 5 || k === 8 || k === 11) { fx.ring(g.x, d.sy, COUL[p.e], 16, 96, 0.5, 10); snd.good(); fx.shake(4); } if (k === 1 && l > 2) { snd.tone(420, 0.16, { type: 'triangle', v: 0.08, to: 210 }); if (!d.msg) mot(clamp(g.x, 70, 330), d.sy + 110, 'Série coupée', '#ffffff', 15, 0.8); }
  }
  const seSauve = (l, n = 1) => l.forEach((p, i) => { const s = i % 2 ? 1 : -1; d.fuit.push({ e: p.e, petit: p.petit, x: g.x, y: g.y + 20 + i * 14, vx: s * (190 + i * 40), vy: -60 + i * 50, t: 0, l: n }); });
  function fxPique(o, l, leg) { seSauve(l, 1.2); fx.freeze(0.08); fx.shake(13); vib([30, 20, 50]); snd.bad(); snd.thud(0.4); fx.burst(xDe(o, g.tl), ey(o.y), ['#ff4d6d', '#ffffff'], 18, { sp: 260, r: 5 }); if (leg) { d.fuit.push({ leg: true, x: g.x, y: g.y + 40, vx: g.x < 200 ? 230 : -230, vy: 120, t: 0, l: 1.6 }); mot(200, d.sy + 60, 'La Doyenne s’échappe !', '#ffffff', 20, 1.2); } else mot(clamp(g.x, 60, 340), d.sy + 48, l.length ? `${l.length} prise${l.length > 1 ? 's' : ''} en moins` : 'Aïe !', '#ffffff', 17, 1); }
  function fxOct(k, p) {
    const y = d.sy + 40;
    if (k === 'vient') { snd.tone(90, 0.5, { type: 'sawtooth', v: 0.1, to: 210 }); snd.noise(0.4, { v: 0.12, f: 300, to: 900 }); }
    else if (k === 'tient') { snd.thud(0.45); fx.shake(10); vib(40); dire('Secoue-le !', 34, 9, 330); }
    else if (k === 'secoue') { snd.tone(260 + (P.bras - g.oct.bras) * 130, 0.12, { type: 'square', v: 0.07, to: 520 + (P.bras - g.oct.bras) * 130 }); vib(14); fx.shake(5); fx.burst(g.x, y, ['#ff5d73', '#ffffff'], 7, { sp: 220, r: 4 }); }
    else if (k === 'croque') { d.miam = 0.35; snd.noise(0.09, { v: 0.16, f: 1800, to: 500 }); snd.tone(200, 0.16, { type: 'square', v: 0.07, to: 90 }); vib(20); mot(clamp(g.x + 66, 60, 340), y - 10, p ? '−' + p.v : 'Miam', '#ff9fb0', 20, 0.7); }
    else { d.msg = null; if (k === 'part') { d.joie = 0.8; snd.good(); fx.ring(g.x, y, '#ffffff', 20, 90, 0.4, 9); fx.shake(8); mot(200, 330, g.oct.mange ? 'Lâche ça !' : 'Rien pour toi !', pal.high, 26, 0.9); } else { snd.tone(140, 0.4, { type: 'sine', v: 0.12, to: 90 }); mot(200, 330, 'Il n’a plus faim.', '#ffffff', 22, 1.1); } }
  }
  function fxSurface() { d.msg = null; d.joie = 3; fx.shake(8); snd.noise(0.5, { v: 0.22, f: 700, to: 2400 }); fx.burst(g.x, d.sy, ['#ffffff', '#bff3ff'], 26, { sp: 320, r: 6, up: 220, g: 800 }); g.lot.forEach(p => { p.x = g.x; }); }
  function fxCompte(p) {
    const i = g.compte, x = 306, y = d.sy - 62; d.tas.push(p); if (d.tas.length > 26) d.tas.shift(); d.seau = 1; if (p.leg) { snd.win(); fx.shake(14); fx.freeze(0.06); vib([30, 20, 60]); fx.burst(x, y, ['#ffe04d', '#ffffff', '#c9a0ff'], 30, { sp: 340, r: 6, up: 160 }); mot(200, d.sy - 262, 'La Doyenne : +' + p.v, '#ffe04d', 24, 1.3); }
    else { snd.note(i + 2, { d: 0.18 }); snd.pop(i); fx.burst(x, y, COUL[p.e], 4, { sp: 130, r: 3.5, up: 70 }); } vib(6);
  }
  function fxFin() {
    g.verdict = g.fonds > 2 && !g.volees ? 'Pêche royale !' : g.volees > 6 ? 'Secoue Octave plus vite !' : g.piques > 2 ? 'Contourne les oursins.' : g.fond < 1100 ? 'Faufile-toi plus creux.' : g.coupes > 9 ? 'Suis une seule espèce.' : g.fonds < 2 ? 'La Doyenne dort au fond.' : 'Belle pêche !';
    if (g.banque > 700) snd.win(); else snd.good(); for (let i = 0; i < 3; i++) fx.burst(90 + i * 110, d.sy - 170, COUL, 12, { sp: 260, r: 5, up: 80 });
  }
  function anime(dt) {
    const but = g.phase === 'descend' ? lerp(235, 430, clamp((g.y - g.m.L) / 380 + 1, 0, 1)) : g.phase === 'mord' || g.phase === 'remonte' ? lerp(400, 470, clamp(g.y / 260, 0, 1)) : 400; d.sy += (but - d.sy) * (1 - Math.exp(-dt * (g.phase === 'mord' ? 4 : 3.2)));
    const cam = g.y - d.sy; fx.shift(0, d.cam - cam); d.cam = cam; if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null;
    for (const k of ['joie', 'clac', 'miam', 'gele']) d[k] = Math.max(0, d[k] - dt); d.seau = Math.max(0, d.seau - dt * 6); if (g.fini) d.fin += dt; d.lag += (g.x - d.lag) * (1 - Math.exp(-dt * 5));
    g.prises.forEach((p, i) => { p.t += dt; const s = g.prises.length - 1 - i; p.s += (s - p.s) * (1 - Math.exp(-dt * 12)); });
    for (const q of d.mots) q.t += dt; d.mots = d.mots.filter(q => q.t < q.l);
    for (const q of d.fuit) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; } d.fuit = d.fuit.filter(q => q.t < q.l);
    if (g.phase === 'descend' || g.phase === 'remonte') {
      env.side(Math.round(g.y / 10) + ' m'); const l = d.trace.at(-1); if (!l || Math.hypot(g.x - l[0], g.y - l[1]) > 5) { d.trace.push([g.x, g.y]); if (d.trace.length > 130) d.trace.shift(); }
      const b = Math.floor(g.y / 250); if (b !== d.bip) { d.bip = b; if (b) snd.tone(g.phase === 'descend' ? 420 / (1 + b * 0.12) : 300 + (12 - b) * 26, 0.12, { v: 0.05 }); }
      for (const c of g.m.courants) if (g.y > c.y - 230 && g.y < c.y + c.h) unefois('courant', () => dire('Courant : tiens bon !', 24, 1.3, g.phase === 'remonte' ? 590 : 0));
    }
  }
  function lance() { g.s++; va('lance'); g.y = 0; g.x = g.tx = W / 2; g.leg = false; g.oct = null; g.octFait = sans.includes('octave'); fxLance(); }
  function mord(o) {                                               // la bulle éclate : tout se retourne
    g.prof.push(Math.round(g.y / 10)); va('mord'); if (!o) { g.fonds++; g.leg = !sans.includes('legende'); } fxMord(o); if (o?.k === 'com') attrape(o); else if (o) o.pris = true;
  }
  function attrape(o) {
    const avant = g.prises.at(-1), l = suite(g.prises); o.pris = true; const p = { e: o.e, petit: o.petit, v: 0, x: xDe(o, g.tl), y: o.y, t: 0 }; g.prises.push(p); g.pris++;
    const k = suite(g.prises); g.meilleure = Math.max(g.meilleure, k); if (avant && k === 1 && l > 1) g.coupes++; p.k = k; p.v = prix(k); fxAttrape(p, l, k);
  }
  const lache = n => { const l = g.prises.splice(Math.max(0, g.prises.length - n)); g.perdues = (g.perdues || 0) + l.length; return l; };
  function pique(o) { o.pris = true; g.piques++; const l = lache(P.perd), leg = g.leg; g.leg = false; fxPique(o, l, leg); }

  function octaveTire(dt) {                                        // il s'accroche au bout de la ligne et croque les prises : on le secoue
    const o = g.oct; o.t += dt; if (o.phase === 'vient') { if (o.t > 0.55) { o.phase = 'tient'; o.t = 0; o.x0 = g.x; o.sens = 0; fxOct('tient'); } return; }
    if (o.phase !== 'tient') return;
    if (o.sens * (g.x - o.x0) > 0) o.x0 = g.x;
    if (Math.abs(g.x - o.x0) > 34) { o.sens = Math.sign(g.x - o.x0); o.x0 = g.x; o.bras--; g.secousses++; fxOct('secoue'); if (o.bras <= 0) { o.phase = 'part'; o.t = 0; fxOct('part'); return; } }
    if (o.t > P.croque * (o.mange + 1) + P.grace) { o.mange++; g.volees++; const l = lache(1); fxOct('croque', l[0]); if (o.mange >= P.faim || !g.prises.length) { o.phase = 'part'; o.t = 0; o.repu = true; fxOct('repu'); } }
  }
  function touche() {
    const des = g.phase === 'descend', rr = des ? P.rb : g.leg ? P.rlourd : P.rh, espece = g.prises.at(-1)?.e;
    for (const o of g.m.objs) {
      if (o.pris || o.y < g.y - 60) continue; if (o.y > g.y + 60) break;
      const dx = xDe(o, g.tl) - g.x, dy = o.y - g.y, r = rr + o.r + (des ? P.des : tolere(o, espece)); if (dx * dx + dy * dy > r * r) { if (des && !o.frole && dx * dx + dy * dy < 1100) { o.frole = true; fxFrole(o); } continue; }
      if (des) return mord(o); if (o.k === 'com') attrape(o); else pique(o);
    }
  }
  function bancs(dt) {
    for (const b of g.m.bancs) {
      const dy = b.y - g.y, dx = b.x + b.dx - g.x; if (g.phase === 'descend' ? dy < 0 || dy > 330 : dy > 60 || dy < -250) continue;
      b.dx += (g.phase === 'descend' ? -P.curieux : P.fuite) * Math.sign(dx || 1) * (Math.abs(dx) < 150 ? 1 : 0) * dt; b.dx = clamp(b.dx, 24 + b.l - b.x, W - 24 - b.l - b.x);
    }
  }
  function update(dt) {
    g.t += dt; g.tl += dt; g.tp += dt; anime(dt);
    if (g.phase === 'attente') { if (g.t > 2.5) lance(); return; }
    if (g.phase === 'lance') { if (g.tp > 0.52) { va('descend'); fxPlouf(); } return; }
    if (g.phase === 'fete') return fete(dt); if (g.phase === 'fin') return;
    if (g.phase === 'mord') { if (g.tp > 0.36) va('remonte'); return; }
    suis(g, dt, pousseA(g.y), g.leg); bancs(dt);
    if (g.phase === 'descend') { g.y += vitesse(g, g.y) * Math.min(1, 0.45 + g.tp) * dt; g.fond = Math.max(g.fond, g.y); if (g.y >= g.m.L) { g.y = g.m.L; return mord(null); } return touche(); }
    const tient = g.oct?.phase === 'tient'; g.y -= (tient ? -26 : vitesse(g, g.y) * Math.min(1, 0.3 + g.tp * 1.4)) * dt;
    if (!g.octFait && g.y < g.m.oct && g.prises.length > 1) { g.octFait = true; g.oct = { phase: 'vient', t: 0, bras: P.bras, mange: 0, cote: g.x < W / 2 ? 1 : -1 }; fxOct('vient'); }
    if (g.oct) octaveTire(dt); if (g.phase === 'remonte') touche(); if (g.y <= 0) surface();
  }
  function surface() { g.y = 0; va('fete'); g.lot = g.prises.map((p, i) => ({ ...p, i })); if (g.leg) g.lot.push({ leg: true, v: P.legende[g.n], i: g.lot.length }); g.prises = []; g.pas = clamp(1.5 / Math.max(1, g.lot.length), 0.05, 0.13); g.compte = 0; g.gain = 0; g.gains.push(g.lot.reduce((s, p) => s + p.v, 0)); fxSurface(); }
  function fete(dt) {                                              // tout saute hors de l'eau et se compte, une prise à la fois
    while (g.compte < g.lot.length && g.tp > 0.42 + g.compte * g.pas + (g.lot[g.compte].leg ? 0.3 : 0)) { const p = g.lot[g.compte++]; g.gain += p.v; g.banque += p.v; env.score(g.banque); fxCompte(p); }
    if (g.compte < g.lot.length || g.tp < 0.42 + g.lot.length * g.pas + (g.lot.at(-1)?.leg ? 0.3 : 0) + 0.45) return;
    if (g.n === 2) { va('fin'); g.fini = true; fxFin(); env.end(1.5); return; }
    g.n++; g.m = mers[g.n]; g.tl = 0; lance();
  }
  let doigt = null;
  const down = x => { doigt = x; if (g.phase === 'attente') lance(); }, move = x => { if (doigt == null || g.fini) return; g.tx = clamp(g.tx + (x - doigt) * P.gain, P.bord, W - P.bord); doigt = x; }, up = () => { doigt = null; };
  /* ---------- Dessin ---------- */
  let SP = null; const ENCRE = '#1b1035', im = (c, s, x, y, n) => c.drawImage(s, x - n / 2, y - n / 2, n, n), dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const alea = n => { const q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); }, poly = (c, col, pts) => { c.fillStyle = col; c.beginPath(); for (const p of pts) c.lineTo(...p); c.closePath(); c.fill(); };
  // Chaque lancer a son heure : midi, couchant, nuit. Et l'eau change de couleur avec la profondeur.
  const EAU = [['#35c3cf', '#1c97c2', '#2169ac', '#33418f', '#30256b', '#23164f'], ['#3fb79b', '#1f8f9b', '#28648f', '#463c88', '#51256c', '#36144c'], ['#4474cf', '#3c50ac', '#45398f', '#532a78', '#4a1a56', '#2e0f3c']];
  const CIEL = [['#a5e8f7', '#d3f5fb', '#ffffff'], ['#ffb98d', '#ffd9a6', '#fff0d0'], ['#2c2a72', '#3f3a92', '#8f86dd']];
  const teinte = y => { const l = EAU[g.n], q = clamp(y / 560, 0, 4.99), i = Math.floor(q); return mix(l[i], l[i + 1], Math.round((q - i) * 20) / 20); };

  // Une comète, tournée vers la droite, R = rayon. La forme dit l'espèce : ronde, pointue, à anneau, carrée. humeur : fache | faim | prise
  function comete(c, e, R, humeur) {
    const col = COUL[e], som = dark(col, 0.26); c.lineJoin = 'round';
    for (const [k, q] of [[1, som], [0.62, light(col, 0.45)]]) poly(c, q, [[-R * 0.3, -R * 0.75 * k], [-R * (0.5 + 1.25 * k), -R * 0.72 * k], [-R * (0.5 + 0.7 * k), -R * 0.25 * k], [-R * (0.5 + 1.75 * k), R * 0.05], [-R * (0.5 + 0.7 * k), R * 0.35 * k], [-R * (0.5 + 1.15 * k), R * 0.8 * k], [-R * 0.3, R * 0.75 * k]]);
    const corps = (dx, dy, k) => { const r = R * k; c.beginPath(); if (e === 1) { c.moveTo(r * 0.98 + dx, dy); c.quadraticCurveTo(-r * 0.1 + dx, -r * 0.5 + dy, -r * 0.62 + dx, -r * 0.98 + dy); c.quadraticCurveTo(-r * 0.3 + dx, dy, -r * 0.62 + dx, r * 0.98 + dy); c.quadraticCurveTo(-r * 0.1 + dx, r * 0.5 + dy, r * 0.98 + dx, dy); c.closePath(); } else if (e === 3) c.roundRect(-r * 0.88 + dx, -r * 0.88 + dy, r * 1.76, r * 1.76, r * 0.34); else c.arc(dx, dy, r * (e === 2 ? 0.88 : 1), 0, TAU); };
    if (e === 1) { c.strokeStyle = som; c.lineWidth = R * 0.42; corps(0, 0, 0.94); c.stroke(); }
    c.fillStyle = som; corps(0, 0, 1); c.fill(); c.save(); if (e !== 1) c.clip(); c.fillStyle = c.strokeStyle = col; corps(-R * 0.07, -R * 0.13, e === 1 ? 0.9 : 0.96); c.fill(); if (e === 1) { c.lineWidth = R * 0.34; c.stroke(); } c.restore();
    c.fillStyle = light(col, 0.55); c.beginPath(); c.ellipse(-R * 0.36, -R * (e === 1 ? 0.5 : 0.55), R * 0.2, R * 0.12, -0.6, 0, TAU); c.fill();
    if (e === 2) { c.strokeStyle = '#8a5cff'; c.lineWidth = R * 0.24; c.beginPath(); c.ellipse(0, R * 0.12, R * 1.32, R * 0.4, -0.28, -0.15, Math.PI + 0.15); c.stroke(); c.strokeStyle = '#c3a8ff'; c.lineWidth = R * 0.09; c.beginPath(); c.ellipse(0, R * 0.09, R * 1.32, R * 0.4, -0.28, 0.1, Math.PI - 0.1); c.stroke(); }
    if (e === 3) { c.fillStyle = dark(col, 0.14); for (const x of [-0.5, -0.12]) { c.beginPath(); c.roundRect(R * x, R * 0.3, R * 0.2, R * 0.42, R * 0.1); c.fill(); } }
    const ox = e === 1 ? -0.12 : 0.12, oy = e === 1 ? -0.1 : -0.22, w = e === 1 ? 0.24 : 0.29;
    for (const q of [-1, 1]) { const x = R * (ox + 0.12 + q * w * 1.12), y = R * oy; dot(c, x, y, R * w, '#ffffff'); if (humeur === 'prise') { c.strokeStyle = ENCRE; c.lineWidth = R * 0.12; c.beginPath(); c.arc(x, y + R * 0.05, R * 0.13, 0, TAU); c.stroke(); } else dot(c, x + R * 0.07, y + R * 0.03, R * 0.14, ENCRE);
      if (humeur === 'fache') { c.strokeStyle = ENCRE; c.lineWidth = R * 0.17; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - q * R * 0.2, y - R * 0.12); c.lineTo(x + q * R * 0.26, y - R * 0.4); c.stroke(); } }
    const mx = R * (ox + 0.14), my = R * (oy + (e === 1 ? 0.42 : 0.56)); c.fillStyle = ENCRE;
    if (humeur === 'fache') { c.beginPath(); c.roundRect(mx - R * 0.26, my - R * 0.11, R * 0.52, R * 0.22, R * 0.06); c.fill(); poly(c, '#ffffff', [[mx - R * 0.2, my - R * 0.1], [mx - R * 0.02, my - R * 0.1], [mx - R * 0.11, my + R * 0.07]]); poly(c, '#ffffff', [[mx + R * 0.02, my - R * 0.1], [mx + R * 0.2, my - R * 0.1], [mx + R * 0.11, my + R * 0.07]]); }
    else { c.beginPath(); c.ellipse(mx, my, R * (humeur === 'faim' ? 0.24 : 0.13), R * (humeur === 'faim' ? 0.24 : 0.16), 0, 0, TAU); c.fill(); if (humeur === 'faim') dot(c, mx, my + R * 0.1, R * 0.12, '#ff6b81'); }
  }
  function oursin(c, m) {                                          // tout en pointes : on ne le confond avec rien
    for (const [k, col] of [[0, '#ffffff'], [0.36, '#ffb3c4']]) for (let i = 0; i < 12; i++) { const a = i * TAU / 12, l = i % 2 ? 26 : 31; poly(c, col, [[m + Math.cos(a - 0.2 * (1 - k)) * 13, m + Math.sin(a - 0.2 * (1 - k)) * 13], [m + Math.cos(a) * l * (1 - k * 0.3), m + Math.sin(a) * l * (1 - k * 0.3)], [m + Math.cos(a + 0.2) * 13, m + Math.sin(a + 0.2) * 13]]); }
    dot(c, m, m, 17, '#7d0f34'); c.save(); c.beginPath(); c.arc(m, m, 17, 0, TAU); c.clip(); dot(c, m - 2, m - 3, 16, '#d81f4f'); dot(c, m - 7, m - 9, 3.5, '#ff8fa8'); c.restore();
    for (const q of [-1, 1]) { dot(c, m + q * 6, m, 4.6, '#ffffff'); dot(c, m + q * 5, m + 1, 2, ENCRE); c.strokeStyle = ENCRE; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(m + q * 2, m - 3); c.lineTo(m + q * 10, m - 8); c.stroke(); } c.strokeStyle = ENCRE; c.lineWidth = 2.4; c.beginPath(); c.arc(m, m + 11, 4, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
  }
  function doyenne(c, t, dort) {                                   // la légende du fond : couronne, moustache, sourcils blancs. Environ 100 px
    const col = '#c79bff', q = Math.sin(t * 3) * 4; for (const [k, h] of [[1, '#ff9a3c'], [0.7, '#ffe04d']]) poly(c, h, [[-22, -26 * k], [-40 - 26 * k, -30 * k + q], [-44, -10 * k], [-46 - 38 * k, 2 - q], [-44, 14 * k], [-40 - 24 * k, 32 * k + q], [-22, 26 * k]]);
    dot(c, 0, 0, 38, dark(col, 0.3)); c.save(); c.beginPath(); c.arc(0, 0, 38, 0, TAU); c.clip(); dot(c, -3, -5, 37, col); dot(c, -20, 16, 6, dark(col, 0.14)); dot(c, -26, 2, 3.5, dark(col, 0.14)); c.fillStyle = light(col, 0.5); c.beginPath(); c.ellipse(-16, -24, 9, 5, -0.6, 0, TAU); c.fill(); c.restore();
    for (const s of [-1, 1]) { const x = 8 + s * 12; if (dort) { c.strokeStyle = ENCRE; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.arc(x, -6, 6, 0.2, Math.PI - 0.2); c.stroke(); } else { dot(c, x, -6, 9, '#ffffff'); dot(c, x + 2, -5, 4, ENCRE); } c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 7, -17 - (s < 0 ? 0 : 2)); c.lineTo(x + 7, -17 - (s < 0 ? 2 : 0)); c.stroke(); poly(c, '#ffffff', [[8, 8], [8 + s * 14, 6], [8 + s * 27, 17], [8 + s * 12, 18], [8, 13]]); }
    c.save(); c.translate(-4, -34); c.rotate(-0.12); poly(c, '#d98a00', [[-20, 5], [-22, -17], [-10, -6], [0, -22], [10, -6], [22, -17], [20, 5]]); poly(c, '#ffc93c', [[-20, 1], [-22, -19], [-10, -8], [0, -24], [10, -8], [22, -19], [20, 1]]); for (const x of [-22, 0, 22]) dot(c, x, x ? -20 : -25, 3.4, '#ff5d73'); c.restore();
  }

  const houle = (x, t) => Math.sin(x * 0.045 + t * 2) * 5;
  function eau(c, t) {                                             // couches d'eau ondulées, puis des silhouettes à demi-vitesse, puis les parois
    const { x0, x1, y0, y1 } = view, H0 = 170, haut = g.y - d.sy + y0, bas = g.y - d.sy + y1;
    for (let k = Math.max(0, Math.floor(haut / H0) - 1); k * H0 < bas + 20; k++) { c.fillStyle = teinte(k * H0); c.beginPath(); { c.moveTo(x0, y1 + 5); for (let x = x0; x <= x1 + 24; x += k ? 24 : 12) c.lineTo(x, ey(k * H0) + (k ? Math.sin(x * 0.014 + k * 1.9 + t * 0.35) * 17 : houle(x, t))); c.lineTo(x1 + 24, y1 + 5); } c.fill(); }
    if (haut < 90) { c.save(); c.beginPath(); c.rect(x0, ey(8), x1 - x0, 300); c.clip(); const m = ey(6) + Math.sin(t * 1.4) * 3, l = mix(EAU[g.n][0], '#fff6e0', 0.42); dot(c, 78, m, 76, dark(l, 0.12)); c.beginPath(); c.arc(78, m, 76, 0, TAU); c.clip(); dot(c, 70, m - 10, 76, l); c.restore(); }          // le bas de la lune, vu sous l'eau
    if (haut < 900) { c.save(); c.beginPath(); c.rect(x0, Math.max(y0, ey(8)), x1 - x0, y1); c.clip(); for (let i = 0; i < 4; i++) { const x = 40 + i * 110 + Math.sin(t * 0.4 + i) * 16, h = 620 + i * 60, Y = ey(0); c.fillStyle = `rgba(255,255,255,${g.n === 2 ? 0.05 : 0.09})`; c.beginPath(); c.moveTo(x, Y); c.lineTo(x + 34 + i * 7, Y); c.lineTo(x - 70, Y + h); c.lineTo(x - 130, Y + h); c.fill(); } c.restore(); }
    // Arrière-plan : récifs, épaves, puis cristaux et vieux os. Ton sur ton, jamais plus clair que ce qu'il faut lire
    const p = (g.y - 200) * 0.5, sy = y => y - p + 200; for (let k = Math.max(0, Math.floor((p - 460) / 210)); k * 210 < p + 820; k++) {
      const a = alea(k + g.n * 40), cote = k % 2 ? 1 : -1, X = W / 2 + cote * (84 + a * 70), Y = sy(150 + k * 210); if (Y < y0 - 170 || Y > y1 + 170 || Y - 110 < ey(0)) continue;
      const fond = teinte(g.y + Y - d.sy), col = dark(fond, 0.2), clair = dark(fond, 0.1), z = Math.min(2, Math.floor((150 + k * 210) / 480)); c.save(); c.translate(X, Y); c.scale(cote * (1 + a * 0.3), 1 + a * 0.3);
      if (z === 0) { for (const [x, h, w] of [[-52, 96, 13], [-26, 132, 15], [4, 84, 12]]) { c.strokeStyle = clair; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, 40); c.bezierCurveTo(x - 24, 40 - h * 0.35, x + 26 + Math.sin(t + x) * 8, 40 - h * 0.7, x + Math.sin(t * 0.8 + x) * 14, 40 - h); c.stroke(); } c.fillStyle = col; c.beginPath(); c.ellipse(-20, 46, 78, 30, 0, 0, TAU); c.fill(); dot(c, -48, 40, 8, clair); dot(c, 6, 48, 11, clair); }
      else if (z === 1 && a < 0.55) { c.rotate(0.5); c.fillStyle = col; c.beginPath(); c.moveTo(0, -100); c.quadraticCurveTo(44, -50, 32, 46); c.lineTo(-32, 46); c.quadraticCurveTo(-44, -50, 0, -100); c.fill(); poly(c, col, [[30, 10], [60, 66], [30, 46]]); poly(c, col, [[-30, 10], [-60, 66], [-30, 46]]); dot(c, 0, -32, 17, clair); dot(c, 0, -32, 10, col); c.fillStyle = clair; c.fillRect(-32, 18, 64, 9); }
      else if (z === 1) { c.rotate(-0.3); c.fillStyle = col; c.beginPath(); c.roundRect(-26, -34, 52, 68, 9); c.fill(); for (const s of [-1, 1]) { c.fillStyle = col; c.fillRect(s < 0 ? -100 : 36, -24, 64, 46); c.fillStyle = clair; for (const x of [0, 21, 42]) c.fillRect((s < 0 ? -97 : 39) + x, -20, 16, 38); c.fillStyle = col; c.fillRect(-40, -4, 80, 8); } dot(c, 0, -4, 13, clair); }
      else if (a < 0.5) { for (const [x, h, q] of [[-44, 70, -0.35], [-14, 118, -0.08], [20, 84, 0.25], [44, 50, 0.5]]) { c.save(); c.translate(x, 50); c.rotate(q); poly(c, col, [[-14, 0], [-14, -h + 18], [0, -h], [14, -h + 18], [14, 0]]); poly(c, clair, [[-14, 0], [-14, -h + 18], [0, -h], [-2, 0]]); c.restore(); } }
      else { c.strokeStyle = clair; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-90, 0); c.quadraticCurveTo(0, -22, 70, 0); c.stroke(); for (let i = 0; i < 6; i++) { const h = 46 - Math.abs(i - 3) * 8, x = -66 + i * 22; c.beginPath(); c.moveTo(x, -h - 6); c.quadraticCurveTo(x + 16, 0, x, h); c.stroke(); } c.fillStyle = clair; c.beginPath(); c.ellipse(92, 0, 34, 26, 0, 0, TAU); c.fill(); dot(c, 100, -6, 7, col); }
      c.restore();
    }
    for (let k = Math.floor(haut / 60); k * 60 < bas; k++) if (k > 0) { const a = alea(k + 0.5); dot(c, 20 + a * 360 + Math.sin(t + k) * 6, ey(k * 60 + alea(k) * 40), 1.6 + a * 1.8, light(teinte(k * 60), 0.32)); }
  }
  function courants(c, t) {
    for (const q of g.m.courants) {
      const Y = ey(q.y); if (Y > view.y1 || Y + q.h < view.y0) continue; c.save(); c.beginPath(); c.moveTo(view.x0, Y); for (let x = view.x0; x <= view.x1 + 20; x += 20) c.lineTo(x, Y + Math.sin(x * 0.03 + t * 3 * q.s) * 7); for (let x = view.x1 + 20; x >= view.x0; x -= 20) c.lineTo(x, Y + q.h + Math.sin(x * 0.03 + t * 3 * q.s + 2) * 7); c.clip();
      c.fillStyle = 'rgba(255,255,255,.13)'; c.fillRect(view.x0, Y - 10, view.x1 - view.x0, q.h + 20); c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round';
      const l = view.x1 - view.x0 + 160; for (let i = 0; i < 11; i++) { const x = view.x0 - 80 + ((alea(i) * l + q.s * t * (190 + alea(i + 5) * 90)) % l + l) % l, y = Y + 26 + i * (q.h - 52) / 10, s = q.s; c.beginPath(); c.moveTo(x - s * 46, y); c.lineTo(x, y); c.moveTo(x - s * 11, y - 9); c.lineTo(x, y); c.lineTo(x - s * 11, y + 9); c.stroke(); } c.restore();
    }
  }
  function parois(c) {                                             // la roche borde l'eau ; elle grossit et noircit avec la profondeur
    const { x0, x1, y0, y1 } = view, a = Math.max(ey(0) + 26, y0 - 20); if (a > y1) return;
    for (const s of [-1, 1]) { const b = s < 0 ? 0 : W, m = s < 0 ? x0 - 10 : x1 + 10; for (const [q, k] of [[13, 0.24], [4, 0.42]]) { c.fillStyle = dark(teinte(g.y + 60), k); c.beginPath(); c.moveTo(m, a); for (let y = Math.floor((a - d.sy + g.y) / 34) * 34; ey(y) < y1 + 40; y += 34) { const u = clamp(y / 160, 0, 1), r = alea(y * 0.13 + s * 3 + k); c.lineTo(b - s * (q + r * 9 - 7) * u - s * (u - 1) * -14, Math.max(a, ey(y))); } c.lineTo(m, y1 + 40); c.fill(); } }
  }
  function lit(c, t) {                                             // le fond : sable, coffre et la Doyenne qui dort
    const Y = ey(g.m.L + 26); if (Y > view.y1 + 90) return; const { x0, x1, y1 } = view, sab = mix('#e8bd86', teinte(3000), 0.35);
    for (const [dy, k, f] of [[-14, 0.3, 1], [8, 0, 2.4]]) { c.fillStyle = dark(sab, k); c.beginPath(); c.moveTo(x0, y1 + 9); for (let x = x0; x <= x1 + 20; x += 20) c.lineTo(x, Y + dy + Math.sin(x * 0.02 + f) * 11); c.lineTo(x1 + 20, y1 + 9); c.fill(); if (f === 2.4) { for (let i = 0; i < 9; i++) { const x = x0 + 20 + alea(i + 3) * (x1 - x0 - 40), yy = Y + 46 + i * 24; c.fillStyle = dark(sab, i % 3 ? 0.14 : 0.24); c.beginPath(); c.ellipse(x, yy, 14 + alea(i) * 22, 6 + alea(i + 7) * 5, 0, 0, TAU); c.fill(); } } else { c.save(); c.translate(326, Y - 12); c.rotate(0.1); c.fillStyle = '#6d3b2a'; c.beginPath(); c.roundRect(-30, -24, 60, 36, 5); c.fill(); c.fillStyle = '#a45f3a'; c.beginPath(); c.roundRect(-32, -42, 64, 22, 10); c.fill(); c.fillStyle = '#ffc93c'; c.fillRect(-6, -30, 12, 16); c.restore(); } }
    if (!g.leg && !sans.includes('legende') && (g.phase === 'descend' || g.phase === 'lance')) { c.save(); c.translate(200, Y - 16 + Math.sin(t * 1.5) * 3); doyenne(c, t * 0.5, true); c.restore(); for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; c.globalAlpha = 1 - u; label(c, 'z', 250 + u * 26, Y - 50 - u * 60, 12 + u * 12, '#ffffff', null); } c.globalAlpha = 1; }
  }

  function ciel(c, t) {
    const Y = ey(0), { x0, x1, y0, y1 } = view, [a, b, e] = CIEL[g.n]; if (Y < y0 - 60) return; const w = x1 - x0;
    c.fillStyle = a; c.fillRect(x0, y0, w, Y - y0 + 4); c.fillStyle = b; c.beginPath(); c.ellipse(W / 2, Y + 20, w * 0.85, 190, 0, 0, TAU); c.fill();
    if (g.n === 2) for (let i = 0; i < 26; i++) dot(c, x0 + alea(i) * w, y0 + alea(i + 50) * (Y - y0 - 60), 1.4 + alea(i + 9) * 1.6 + Math.sin(t * 2 + i) * 0.5, '#fff6d0');
    const P2 = ['#ffd36b', '#ff7f6b', '#f4e9ff'][g.n], px = [306, 292, 312][g.n], py = Y - [248, 196, 236][g.n]; if (g.n === 0) { c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.beginPath(); c.ellipse(px, py, 62, 17, -0.3, Math.PI * 0.95, TAU * 1.02); c.stroke(); } dot(c, px, py, 36, dark(P2, 0.1)); c.save(); c.beginPath(); c.arc(px, py, 36, 0, TAU); c.clip(); dot(c, px - 6, py - 6, 35, P2); dot(c, px - 13, py - 12, 7, light(P2, 0.35)); dot(c, px + 12, py + 9, 5, dark(P2, 0.12)); c.restore(); if (g.n === 0) { c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.beginPath(); c.ellipse(px, py, 62, 17, -0.3, 0.02, Math.PI * 0.98); c.stroke(); }
    c.fillStyle = e; for (const [x, y, s] of [[60, 250, 1], [214, 150, 0.8], [372, 128, 1.1]]) { const X = x0 + ((x - x0 + t * 5 * s) % (w + 120)) - 60; c.globalAlpha = g.n === 2 ? 0.3 : 0.9; c.beginPath(); c.roundRect(X - 38 * s, Y - y, 76 * s, 17 * s, 9); c.roundRect(X - 20 * s, Y - y - 12 * s, 40 * s, 22 * s, 11); c.fill(); } c.globalAlpha = 1;
    for (const [x, h, k] of [[20, 30, 1], [150, 18, 1.4], [268, 34, 1.2], [390, 22, 1.5]]) { c.fillStyle = mix(b, EAU[g.n][0], 0.45); c.beginPath(); c.ellipse(x, Y + 4, 60 * k, h, 0, Math.PI, TAU); c.fill(); }
  }
  const arc = (x0, y0, x1, y1, h, u) => [lerp(x0, x1, u), lerp(y0, y1, u) - Math.sin(u * Math.PI) * h];
  function saut(c, t) {                                            // avant de commencer : deux comètes jouent à saute-mouton
    if (g.phase !== 'attente') return; for (const [i, e] of [[0, 0], [1, 2]]) { const u = (t * 0.42 + i * 0.5) % 1; if (u > 0.72) continue; const v = u / 0.72, [x, y] = arc(i ? 360 : 226, ey(16), i ? 250 : 344, ey(16), 128, v); c.save(); c.translate(x, y); if (i) c.scale(-1, 1); c.rotate((v - 0.5) * 1.9); im(c, SP.faim[e], 0, 0, 96); c.restore(); }
  }
  function lune(c, t) {                                            // la petite lune de Pépin et sa canne
    const b = Math.sin(t * 1.4) * 3, Y = ey(0) + b; if (Y < view.y0 - 130) return; const X = 78, col = g.n === 2 ? '#d9cdf7' : '#f7ead2';
    dot(c, X, Y + 6, 76, dark(col, 0.28)); c.save(); c.beginPath(); c.arc(X, Y + 6, 76, 0, TAU); c.clip(); dot(c, X - 8, Y - 4, 76, col); for (const [x, y, r] of [[-44, -20, 13], [34, -14, 10], [-14, -48, 8], [6, 6, 12]]) { dot(c, X + x, Y + y, r, dark(col, 0.16)); dot(c, X + x + 1.5, Y + y + 2, r * 0.8, dark(col, 0.08)); } c.restore();
    c.save(); c.translate(X - 48, Y - 58); c.rotate(-0.16); c.fillStyle = '#7a4a34'; c.fillRect(-2.5, -14, 5, 34); c.fillStyle = '#5a3224'; c.beginPath(); c.roundRect(-25, -36, 50, 25, 6); c.fill(); c.fillStyle = '#b87446'; c.beginPath(); c.roundRect(-25, -38, 50, 24, 6); c.fill();                    // les lancers qui restent, sur la pancarte
    for (let i = 0; i < 3; i++) { const pris = i < g.s, x = -16 + i * 15; c.strokeStyle = pris ? '#8a5230' : '#ffffff'; c.lineWidth = 3.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 3, -33); c.lineTo(x + 3, -25); c.arc(x - 0.5, -24.5, 3.6, 0, Math.PI * 0.95); c.stroke(); } c.restore();
    const f = g.phase === 'fete' || g.phase === 'fin', tire = g.phase === 'lance' ? Math.sin(clamp(g.tp / 0.26, 0, 1) * Math.PI) * 0.7 : 0, px = X + 10, py = Y - 92; d.lx = 176 - tire * 60; d.ly = Y - 142 - tire * 26 + (f ? Math.sin(t * 18) * 3 : 0);
    c.strokeStyle = '#8a4b2c'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(px + 16, py + 4); c.quadraticCurveTo(px + 44, py - 32, d.lx, d.ly); c.stroke(); dot(c, px + 23, py - 2, 5, '#ffc93c');
    c.save(); c.translate(px, py); c.rotate(-tire * 0.25); c.scale(1.25, 1.25); pepin(c, { t, mood: f || g.phase === 'lance' || d.joie > 0 ? 'joie' : g.oct?.phase === 'tient' || g.oct?.phase === 'vient' ? 'peur' : 'ok', flap: f ? 0.6 + Math.sin(t * 14) * 0.4 : 0.25 + tire }); poly(c, '#2f9e6e', [[-13, -18], [13, -18], [9, -27], [-9, -27]]); c.fillStyle = '#23795a'; c.beginPath(); c.roundRect(-18, -20, 36, 5, 2.5); c.fill(); c.restore();
  }
  function seau(c, t) {                                            // tout ce qu'on a pêché s'y empile, d'un lancer à l'autre
    const Y = ey(0) + Math.sin(t * 1.4 + 2) * 3, X = 306; if (Y < view.y0 - 60) return; const s = 1 + d.seau * 0.08;
    c.fillStyle = '#6d3b2a'; c.beginPath(); c.roundRect(X - 62, Y - 6, 124, 20, 8); c.fill(); c.fillStyle = '#b87446'; c.beginPath(); c.roundRect(X - 62, Y - 11, 124, 14, 6); c.fill();
    c.save(); c.translate(X, Y - 10); c.scale(2 - s, s); const l = [...d.tas.filter(p => p.leg), ...d.tas.filter(p => !p.leg).slice(-13)]; let i = 0; for (let r = 0; r < 6 && i < l.length; r++) { const n = Math.max(1, 5 - r); for (let k = 0; k < n && i < l.length; k++, i++) { const p = l[i]; c.save(); c.translate((k - (n - 1) / 2) * 17, -50 - r * 15); c.rotate(-Math.PI / 2 + alea(i) - 0.5); if (p.leg) { c.rotate(Math.PI / 2); c.scale(0.55, 0.55); doyenne(c, t); } else im(c, SP.prise[p.e], 0, 0, p.petit ? 58 : 74); c.restore(); } }
    poly(c, '#4457b8', [[-44, -52], [44, -52], [35, 0], [-35, 0]]); poly(c, '#6f86ea', [[-44, -52], [12, -52], [8, 0], [-35, 0]]); c.fillStyle = '#93a7ff'; c.beginPath(); c.roundRect(-49, -58, 98, 11, 5); c.fill(); poly(c, '#ffffff', [[-16, -26], [6, -36], [2, -26], [16, -34], [16, -18], [2, -26], [6, -16]]); c.restore();
  }
  function ecume(c, t) { const Y = ey(0), { x0, x1 } = view; if (Y < view.y0 - 20) return; c.strokeStyle = light(EAU[g.n][0], 0.6); c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath(); for (let x = x0 - 12; x <= x1 + 12; x += 12) c.lineTo(x, Y + houle(x, t)); c.stroke(); }

  function hamecon(c, t, x, y) {
    const des = g.phase === 'descend' || g.phase === 'lance' || g.phase === 'attente'; c.save(); c.translate(x, y); c.rotate(clamp(g.vx * (des ? -0.0007 : 0.0007), -0.5, 0.5));
    if (des) {                                                     // plongée : bulle fermée, plomb pointu vers le bas
      for (let i = 0; i < 4; i++) { const u = (t * 2.2 + i / 4) % 1; c.globalAlpha = g.phase === 'descend' ? 0.7 * (1 - u) : 0; dot(c, Math.sin(i * 9 + t * 5) * 7, -20 - u * 62, 4 - u * 2.4, '#ffffff'); } c.globalAlpha = 1;
      const w = Math.sin(d.gele * 40) * d.gele * 0.5; c.scale(1 + w, 1 - w); poly(c, '#5b6486', [[-11, 13], [11, 13], [0, 34]]); poly(c, '#9aa5cc', [[-11, 11], [2, 11], [0, 32]]); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.fill(); crochet(c, 0.62); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.stroke(); c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 11.5, 3.5, 4.4); c.stroke();
    } else { const s = 1.15 + d.clac * 1.6; c.scale(s, s); crochet(c, 1); }                                                                                  // remontée : grand crochet ouvert
    c.restore();
  }
  function crochet(c, s) { c.save(); c.scale(s, s); for (const [w, col, o] of [[9, '#a86300', 1.5], [6, '#ffc93c', 0]]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(5, -18 + o); c.lineTo(5, 4 + o); c.arc(-4, 4 + o, 9, 0, Math.PI * 0.98); c.lineTo(-8, 1 + o); c.stroke(); } c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.arc(5, -21, 4, 0, TAU); c.stroke(); c.restore(); }
  const surLigne = l => { let x = g.x, y = g.y; for (let i = d.trace.length - 1; i >= 0 && l > 0; i--) { const [a, b] = d.trace[i], q = Math.hypot(a - x, b - y); if (q >= l) return [lerp(x, a, l / q), lerp(y, b, l / q)]; l -= q; x = a; y = b; } return [x, y + l]; };
  function ligne(c, t) {
    if (g.phase === 'attente' || g.phase === 'lance') return; const y = d.sy, haut = view.y0 - 10, hors = ey(0) > view.y0 - 40, x0 = hors ? d.lx : lerp(200, d.lag, 0.35), y0 = hors ? d.ly : haut, xh = g.x + 5;
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(lerp(x0, d.lag, 0.8), lerp(y0, y - 24, 0.62), xh, y - 26); c.stroke();
    const n = g.prises.length, serie = suite(g.prises), pas = Math.min(23, (view.y1 - 40 - y - (g.leg ? 90 : 0)) / Math.max(1, n)), deb = g.leg ? 82 : 24; if (g.phase !== 'remonte' && g.phase !== 'mord') return;
    if (n) { c.beginPath(); c.moveTo(g.x, y); for (let l = 10; l < deb + n * pas; l += 10) { const [a, b] = surLigne(l); c.lineTo(a, ey(b)); } c.stroke(); }
    for (let i = 0; i < n; i++) { const p = g.prises[i], l = Math.max(0, deb + p.s * pas), [a, b] = surLigne(l), k = i >= n - serie ? 1 : 0.8, u = clamp(p.t / 0.16, 0, 1); c.save(); c.translate(lerp(p.x, a, ease(u)) + (i % 2 ? 7 : -7), lerp(p.y, b, ease(u)) - g.y + d.sy); c.rotate(-Math.PI / 2 + (i % 2 ? 0.45 : -0.45) + Math.sin(t * 9 + i) * 0.12); im(c, SP.prise[p.e], 0, 0, (p.petit ? 62 : 80) * k); c.restore(); }
    if (g.leg) { const [a, b] = surLigne(44); c.save(); c.translate(a, ey(b) + 6); c.rotate(clamp(-g.vx * 0.0008, -0.35, 0.35)); c.scale(0.92, 0.92); doyenne(c, t); c.restore(); }
    const k = serie; if (k > 1 && !(g.oct && g.oct.phase !== 'part')) { const s = g.x > 300 ? -1 : 1, X = g.x + s * (g.leg ? 86 : 46), Y = y + 30; label(c, k, X, Y - 4, 24 + Math.min(k, 9) + d.clac * 50, COUL[g.prises.at(-1).e]); label(c, 'de suite', clamp(X, 46, 354), Y + 19, 11); }
  }
  function monOctave(c, t) {
    const o = g.oct, cote = o ? -o.cote : g.x < W / 2 ? 1 : -1; let x, y, s = 0.72, r = 0, mood = 'grogne', bras = null;
    if (!o) { if (g.octFait || g.phase === 'attente') return; d.guet = (d.guet ?? 372) + ((g.phase === 'remonte' ? (g.x < 200 ? 372 : 28) : 372) - (d.guet ?? 372)) * 0.04; x = d.guet; y = ey(g.m.oct - 40) + Math.sin(t * 2) * 5; if (y > view.y1 + 70 || y < view.y0 - 70) return; }                         // il guette, bien visible
    else if (o.phase === 'vient') { const u = ease(clamp(o.t / 0.55, 0, 1)); o.gx ??= d.guet ?? 372; x = lerp(o.gx, g.x, u); y = lerp(ey(g.m.oct - 40), d.sy + 52, u); r = (1 - u) * cote * 0.5; mood = 'effort'; }
    else if (o.phase === 'tient') { x = g.x + Math.sin(t * 20) * 2; y = d.sy + 52; r = clamp(-g.vx * 0.0011, -0.6, 0.6); mood = d.miam > 0 ? 'content' : 'effort'; const tenus = [2, 5, 1, 4].slice(0, o.bras); bras = i => tenus.includes(i) ? [(i < 3 ? -1 : 1) * 10, -62 - (i % 3) * 8] : [(i < 3 ? -1 : 1) * (60 + Math.sin(t * 14 + i) * 9), 20 + Math.cos(t * 12 + i) * 16]; }
    else { const u = o.t; x = clamp(g.x + o.cote * u * (o.repu ? 120 : 430), -200, 600); y = d.sy + 52 + u * u * 500 - (o.repu ? 0 : u * 260); r = o.repu ? 0 : u * o.cote * 9; mood = o.repu ? 'content' : 'grogne'; if (u > 1.6) return; }
    const dessus = o?.phase === 'tient'; c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); octave(c, { t, mood, look: clamp((g.x - x) / 90, -1, 1), }); if (dessus) for (let i = 0; i < 6; i++) { const q = bras(i), sg = i < 3 ? -1 : 1; c.strokeStyle = i % 2 ? '#d14a63' : '#e8536b'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(sg * 34, 4); c.quadraticCurveTo(sg * 66, -30, q[0], q[1]); c.stroke(); dot(c, q[0], q[1], 6.5, '#ff9fb0'); } c.restore();
    if (dessus) { const q = Math.sin(t * 13) * 9; for (const sg of [-1, 1]) { const X = clamp(g.x, 110, 290) + sg * (84 + q * sg); poly(c, ENCRE, [[X - sg * 15, d.sy - 23], [X + sg * 17, d.sy], [X - sg * 15, d.sy + 23]]); poly(c, '#ffffff', [[X - sg * 11, d.sy - 15], [X + sg * 10, d.sy], [X - sg * 11, d.sy + 15]]); } }
  }
  function draw(c, t) {
    if (!SP) { const fait = h => COUL.map((_, e) => sprite(96, (q, m) => { q.translate(m + 8, m); comete(q, e, 19, h); })); SP = { fache: fait('fache'), faim: fait('faim'), prise: fait('prise'), oursin: sprite(72, oursin) }; }
    const remonte = g.phase === 'mord' || g.phase === 'remonte', haut = g.y - d.sy + view.y0 - 60, bas = g.y - d.sy + view.y1 + 60;
    ciel(c, t); if (ey(0) > view.y0 - 200) { seau(c, t); saut(c, t); lune(c, t); } eau(c, t); ecume(c, t); lit(c, t); courants(c, t); parois(c);
    if (!g.oct) monOctave(c, t);
    if (g.phase !== 'fete' && g.phase !== 'fin') {
      for (const o of g.m.objs) {
        if (o.pris || o.y < haut) continue; if (o.y > bas) break; const x = xDe(o, g.tl), y = ey(o.y) + Math.sin(t * 2 + o.f) * 2;
        if (o.k === 'our') { c.save(); c.translate(x, y); c.rotate(Math.sin(t * 0.8 + o.f) * 0.35); const n = 72 * (1 + Math.sin(t * 5 + o.f) * 0.035); im(c, SP.oursin, 0, 0, n); c.restore(); continue; }
        const v = o.b ? o.b.x + o.b.dx - g.x : Math.cos(g.tl * o.w + o.f) * o.a, dir = o.b ? (remonte ? Math.sign(v) || 1 : -Math.sign(v) || 1) : v > 0 ? 1 : -1; o.sens = clamp((o.sens ?? dir) + dir * 0.14, -1, 1); const e = o.r / 19 * 1.06;
        c.save(); c.translate(x, y); c.scale((o.sens < 0 ? -1 : 1) * Math.max(0.35, Math.abs(o.sens)) * e, e * (1 + Math.sin(t * 8 + o.f) * 0.03)); c.rotate(Math.sin(t * 3 + o.f) * 0.07); im(c, (remonte ? SP.faim : SP.fache)[o.e], -8, 0, 96); c.restore();
      }
      ligne(c, t); const u = g.phase === 'lance' ? clamp((g.tp - 0.18) / 0.34, 0, 1) : 1, repos = g.phase === 'attente'; const [hx, hy] = repos ? [d.lx + 4, ey(0) - 46 + Math.sin(t * 2) * 4] : g.phase === 'lance' ? arc(d.lx, d.ly + 30, g.x, d.sy, 60, u) : [g.x, d.sy]; if (g.phase === 'lance' || repos) { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(d.lx, d.ly); c.lineTo(hx, hy - 14); c.stroke(); }
      hamecon(c, t, hx, hy); if (g.oct) monOctave(c, t);
    } else if (g.phase === 'fete') for (const p of g.lot) {                                // la fête : tout saute dans le seau
      const u = (g.tp - p.i * g.pas - (p.leg ? 0.3 : 0)) / 0.42; if (u < 0 || u >= 1) continue; const [x, y] = arc(p.x, d.sy + 20, 306, d.sy - 62, p.leg ? 230 : 150 + (p.i % 3) * 26, u); c.save(); c.translate(x, y); c.rotate(-1.2 + u * (p.leg ? 2.4 : 7)); if (p.leg) doyenne(c, t); else im(c, SP.prise[p.e], 0, 0, 92); c.restore();
    }
    for (const q of d.fuit) { c.save(); c.translate(q.x, ey(q.y)); c.scale(q.vx < 0 ? -1 : 1, 1); c.globalAlpha = clamp((q.l - q.t) / 0.3, 0, 1); if (q.leg) doyenne(c, t); else im(c, SP.faim[q.e], -8, 0, q.petit ? 72 : 96); c.restore(); }
    if ((g.phase === 'fete' || g.phase === 'fin') && !g.fini && g.compte) label(c, '+' + nf(g.gain), 306, d.sy - 218, 28 + d.seau * 5, '#ffffff');
    for (const q of d.mots) { const u = q.t / q.l; c.globalAlpha = u > 0.65 ? (1 - u) / 0.35 : 1; label(c, q.s, q.x, q.y - 34 * ease(u), q.size * (u < 0.2 ? back(u / 0.2) : 1), q.col); c.globalAlpha = 1; }
    if (g.fini && d.fin > 0.1) label(c, g.verdict, W / 2, 150, 22 * back(clamp((d.fin - 0.1) / 0.25, 0, 1)), pal.high);
    else if (d.msg) { const q = d.msg; c.globalAlpha = clamp((q.d - q.t) / 0.2, 0, 1); label(c, q.s, W / 2, q.y || 130, q.size * back(clamp(q.t / 0.18, 0, 1))); c.globalAlpha = 1; }
  }
  return { g, update, draw, down, move, up, cancel: up, hint: [W / 2, 560] };
}
