// Écheveau : des câbles emmêlés. Un câble qui n'en touche plus aucun est libre, et Octave l'avale comme un spaghetti.
import { W, H, TAU, clamp, lerp, ease, back, light, dark, mix, nf, rng, label } from '../core.js';
import { octave, pepin } from '../perso.js';

export const TIME = 60, COURT = 162, GAP = 25, PRIME = 300, MARGE = 3, PEINE = 15;
const INK = '#1b1035', OCT = '#ff5d73', COL = ['#ffc93c', '#3fd0f5', '#3ddc84', '#ff8ad0', '#fff1dc', '#6d8dff', '#ff9440', '#b98cff'], NO = 14, LIFT = 26, SNAP = 50, GRILLE = '#6f6680';
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* ---------- Tableaux ----------
   Cherchés hors ligne, puis résolus par une recherche complète : `par` est le plus petit nombre de déplacements possible (echeveau-preuve.mjs le revérifie).
   Un code = la graine des prises, puis une lettre par bout de câble, puis les prises libres (les réservées d'abord). */
export const PLAN = [ // câbles, rangées de prises, hauteurs, prises, déplacements au mieux, nouveautés (secondes avant la décharge pour elec)
  { n: 3, rows: [3, 2, 3], y: [282, 500], sock: 8, par: 1 },
  { n: 4, rows: [3, 4, 3, 4], y: [272, 590], sock: 10, par: 2, bras: 1, say: 'Oh, mon bras !' },
  { n: 5, rows: [4, 3, 4, 3], y: [268, 600], sock: 13, par: 3, court: 1, say: 'Câble court !' },
  { n: 5, rows: [3, 4, 3, 4, 3], y: [264, 620], sock: 12, par: 3, elec: 10, say: 'Ça va sauter !' },
  { n: 6, rows: [4, 3, 4, 3, 4], y: [262, 624], sock: 14, par: 4, res: 2, bras: 1, say: 'Prises réservées !' },
  { n: 7, rows: [4, 3, 4, 3, 4], y: [262, 624], sock: 17, par: 4, court: 1, elec: 11, say: 'Quel fouillis !' },
  { n: 8, rows: [4, 3, 4, 3, 4, 3], y: [258, 630], jy: 9, sock: 18, par: 5, res: 1, bras: 1, elec: 12, say: 'Le dernier !' },
];
export const BANQUE = [
  '6452cdfeahbg 7729cdfegbah 9103efcdahbg 4445gdcfeabh 9938efahdgbc 8120haefdcgb 9330dgfchabe 3319ahefcdgb 636cdefahgb 2956hdfcaebg 3920fedcahgb 492bgcdefah',
  '3932lhgmfndkjc 9198mglhnfkdjc 5803hdjamlgknf 9321ilgdjhfake 3456khfangidbj 8974elfnbghmak 9010kghenfmiba 7369ilgjanehkm 3887mfdljhcgnk 2403hnakglfmjb 4533gjdnecmilh 4851melndgkbaj',
  '6470hnebjafmdlkgi 4558lkgcnehdmbjai 1618mcfbagejdihln 918nibegamcdljhk 9098bmfchdiknealg 3586lgeihcbmajdkn 7308hdgjkelacnmbi 8534bmcgnaedlkjhi 3450jhebcmgaldfnk 534gaebnhldmcfjk 2947cmbenhldagfik 8928mcgfnaidjlkhb',
  '9457ndjokgqhpfec 8282eqfohgcpkjnd 6955fmgkdnpeqhcj 7252hngkbpojleqd 6773pemkqbndofag 2873ejpbqdnoflak 3420ofbmepjhqkng 3450elckqdnopbgj 2857gkapjhonqfde 2329dqpfobgkjalh 2840epjdglhnkfoa 2324dnbqkfjpalog',
  '1626qbprledagkhonm 3421qonriecajpfhkg 7279qlrogbmpnhkdea 5226plrgafqedojikn 6654qcapehklfgornd 5476phdarqljoegkib 140qpjonaglcrekdh 6953mnicqdegaklrho 6833kcpgqlrondehij 8640phdenqjrlbmgka 5171lakenhdgqpcrom 2051pqigldebjonahr',
  '1630rlgjbkdoepqfhnaic 4668renqcpdhgabjmoilk 1621naieqjoglbfphrdck 3725hgomanlkpbcjfqrde 699igmjlbdekapcnhqor 2761aklpremcgoibdhqnj 1129ajnqhdbipcreklgmo 1997lkindhajcpgemorqb 7578lbnmapqfghrecjiok 2288nomigelrcpjahdbkq 6378cjnmlgbpkorehfaqd 2914ncimklgaqbhdjerop',
  '383nbopetglkidufhmasr 5644tafblqhkpgonidesum 2450ptjqsbihregnakodul 7366irhctgqluedoknpsaf 1350tpnhsufgaojecrldkq 6954mcsqlpndegafukiroh 1740qsnhdpujtkaglemroc 6329ndeagupctmhklsiorq 1738hfdneagjtpbkolrusq 9630sulrgoqbkdeithnajf 1096jhuridekogasqbtnfp 9415qulpikotjhrgaedbns',
].map(s => s.split(' '));
const near = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], u = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy); };
// Deux câbles se croisent si leurs segments se coupent, ou si l'un passe sur la fiche de l'autre. Rend le point, ou null.
export function noeud(p, q, r, s) {
  const ax = q[0] - p[0], ay = q[1] - p[1], bx = s[0] - r[0], by = s[1] - r[1], d = ax * by - ay * bx;
  if (d) { const u = ((r[0] - p[0]) * by - (r[1] - p[1]) * bx) / d, v = ((r[0] - p[0]) * ay - (r[1] - p[1]) * ax) / d; if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return [p[0] + u * ax, p[1] + u * ay, 0]; }
  for (const [e, a, b] of [[p, r, s], [q, r, s], [r, p, q], [s, p, q]]) if (near(e, a, b) < GAP) return [e[0], e[1], 1];
  return null;
}
export function tableau(lv, code, flip = false) {
  const L = PLAN[lv], [, seed, l] = /^(\d+)(\D+)$/.exec(code), r = rng(seed * 7 + lv), G = [], cab = [], res = Array(L.sock + 1).fill(-1); let n = 0;
  L.rows.forEach((k, j) => { for (let i = 0; i < k; i++) G.push([(k === 4 ? 50 + 100 * i : k === 3 ? (lv ? 100 + i * 100 : 68 + i * 132) : 130 + 140 * i) + r.range(-15, 15), L.y[0] + (L.y[1] - L.y[0]) * j / (L.rows.length - 1) + r.range(-1, 1) * (L.jy || 16)]); });
  const P = [...l].map(c => G[c.charCodeAt(0) - 97]); P.push([r() < 0.5 ? 122 : 278, 226]);
  if (flip) for (const p of P) p[0] = 400 - p[0];
  for (let i = 0; i < L.n; i++) cab.push(i === 0 && L.bras ? { k: 1, a: L.sock, b: n++ } : { k: L.court && i === 1 ? 2 : L.elec && i === 2 ? 3 : 0, a: n++, b: n++ });   // k : 0 simple, 1 bras, 2 court, 3 électrifié
  for (let i = 0; i < (L.res || 0); i++) res[n + i] = L.n - 1 - i;
  return { lv, L, P, cab, res, base: L.sock };
}

export function create(env) {
  const { fx, snd, view, pal } = env, base = env.base ?? 1, n0 = env.n ?? 0;
  const pick = PLAN.map((_, lv) => { const l = BANQUE[lv].flatMap(c => [[c, false], [c, true]]), o = rng(base + lv * 131 >>> 0).shuffle(l); return tableau(lv, ...o[n0 % o.length]); });
  const teint = PLAN.map((_, lv) => rng(base + n0 * 7919 + lv * 17 >>> 0).shuffle([0, 1, 2, 3, 4, 5, 6, 7]));
  const g = { ph: 'jeu', pt: 0, clock: 0, lv: 0, left: TIME, score: 0, T: null, cab: [], marks: [], deg: [], h: null, coups: 0, bt: 0, eat: [], belly: 0, gulp: 0, wave: 0, xray: 0, no: null, msg: null, look: 0, zaps: 0, libres: 0, best: 0, lit: 0, faits: 0, jauge: 0, pre: 0, suite: [], rafles: 0, guide: n0 === 0 && {}, conseil: null, tint: null, coupable: null, stats: [] };
  const oy = () => { const s = 0.9 * (1 + 0.22 * g.belly); return [198 - 44 * s, s]; }, mouth = () => { const [y, s] = oy(); return [200, y + 9 * s]; };
  const say = (s, size, life, sub) => { g.msg = { s, size, life, sub, t: 0 }; };
  const add = n => { g.score += Math.round(n); env.score(g.score); };
  const prime = () => g.coups > g.T.L.par + MARGE ? 0 : Math.max(0, PRIME - 8 * g.bt);
  const vaut = n => 30 * n * n;       // un câble libéré vaut d'autant plus que d'autres partent avec lui
  const bonus = q => q.k === 3 ? 300 + Math.ceil(q.z) * 60 : 0, reste = () => g.cab.filter(q => q.on && !q.mort).length;
  const sac = l => { const n = l.filter(q => !q.mort).length; return n * vaut(n) + l.reduce((a, q) => a + bonus(q), 0); };   // ce que rapportent des câbles qui partent ensemble

  function open(lv) {
    const T = g.T = pick[lv]; g.lv = lv; g.coups = 0; g.bt = 0; g.h = null; g.suite = []; g.ph = lv ? 'in' : 'jeu'; g.pt = 0; g.burp = false;
    const m = mouth();
    g.cab = T.cab.map((d, i) => { const sh = teint[lv][i], c = { i, k: d.k, e: [d.a, d.b], on: true, sh, col: d.k === 1 ? OCT : COL[sh], p: [], X: new Float64Array(NO + 1), Y: new Float64Array(NO + 1), U: new Float64Array(NO + 1), V: new Float64Array(NO + 1), sag: d.k === 2 ? 0 : 1, w: i % 2 ? 1 : -1, z: d.k === 3 ? T.L.elec : 0, hot: 0, amp: 0, tw: 0 };
      for (const e of [0, 1]) c.p.push(lv && !(d.k === 1 && !e) ? m.slice() : T.P[c.e[e]].slice());
      for (let j = 0; j <= NO; j++) { const q = rest(c, j); c.X[j] = q[0]; c.Y[j] = q[1]; } return c; });
    trie();
  }
  // Forme au repos : presque droite, pour que l'image dise la même chose que la règle.
  function rest(c, j) { const u = j / NO, [a, b] = c.p, s = c.sag, l = Math.min(1, dist(a, b) / 200); return [lerp(a[0], b[0], u) + Math.sin(u * TAU) * 2.5 * c.w * s * l, lerp(a[1], b[1], u) + 4 * u * (1 - u) * 4 * s * l]; }

  /* ---------- Règle ---------- */
  const occupe = s => g.cab.some(c => c.on && c.e.includes(s));
  const permis = (c, e, s) => s !== g.T.base && !occupe(s) && (g.T.res[s] < 0 || g.T.res[s] === c.i) && (c.k !== 2 || dist(g.T.P[c.e[1 - e]], g.T.P[s]) <= COURT);
  const bout = (c, e) => { const h = g.h; return h && h.c === c && h.e === e ? (h.s >= 0 ? g.T.P[h.s] : [h.x, h.y]) : g.T.P[c.e[e]]; };
  function trie() {                        // tous les croisements, sur les segments droits
    const l = g.cab.filter(c => c.on), old = g.marks; g.marks = []; g.deg = g.cab.map(() => 0);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j], x = noeud(bout(a, 0), bout(a, 1), bout(b, 0), bout(b, 1)); if (!x) continue;
      const k = a.i * 10 + b.i, o = old.find(m => m.k === k), top = g.h ? g.h.c === a ? a : g.h.c === b ? b : null : null;
      g.deg[a.i]++; g.deg[b.i]++; g.marks.push({ k, a, b, x: x[0], y: x[1], f: x[2], t: o ? o.t : g.clock ? 0 : 1, top: top || o?.top || ((a.i * 5 + b.i * 3 + g.lv) % 4 < 2 ? a : b) });
    }
    for (const c of l) c.libre = !g.deg[c.i]; g.pre = l.filter(c => c.libre && !c.mort).length;
  }
  // Le déplacement permis qui libère le plus de câbles (puis qui laisse le moins de croisements).
  function meilleur() {
    const { marks, deg } = g; let b = null, v = -1e9;
    for (const c of g.cab) if (c.on) for (const e of [0, 1]) if (c.k !== 1 || e) for (let s = 0; s < g.T.P.length; s++) if (permis(c, e, s)) { const o = c.e[e]; c.e[e] = s; trie(); const q = g.pre * 100 - g.marks.length; if (q > v) { v = q; b = { c, e, s, n: g.pre }; } c.e[e] = o; }
    trie(); g.marks = marks; g.deg = deg; return b;
  }
  function pose(c, e, s) {
    const avant = g.nb; c.e[e] = s; g.h = null; g.coups++; trie(); snd.thud(0.22); snd.tap(); env.vib(12); fx.ring(...g.T.P[s], '#ffffff', 16, 34, 0.3, 5);
    for (let j = 1; j < NO; j++) c.V[j] += Math.sin(j) * 60;
    const f = g.cab.filter(q => q.on && !g.deg[q.i]), n = f.filter(q => !q.mort).length; g.stats.push(n);
    if (g.coups > g.T.L.par + MARGE) { g.left = Math.max(0.01, g.left - 3); fx.text(g.T.P[s][0], g.T.P[s][1] - 30, '−3 s', '#ff8a9a', 21, 1); snd.tone(300, 0.14, { type: 'square', v: 0.05, to: 170 }); }   // au-delà de la marge, s'agiter coûte du temps
    if (!f.length) { if (g.marks.length >= avant) snd.tone(200, 0.16, { type: 'triangle', v: 0.1, to: 130 }); else snd.note(3); return; }
    add(sac(f)); f.sort((a, b) => (b === c) - (a === c) || dist(a.p[0], c.p[0]) - dist(b.p[0], c.p[0]));
    f.forEach((q, k) => { g.eat.push({ c: q, k, n, t: -0.09 * k, q: null, pts: q.mort ? 0 : vaut(n) + bonus(q) }); q.on = false; q.lit = true; });
    if (n) g.suite.push(n); g.libres += n; g.best = Math.max(g.best, n); trie();
    if (n > 1) { say('×' + n, 34 + n * 3, 0.75 + n * 0.05); fx.shake(n * 1.6); env.vib(20 + n * 6); } if (n > 2) fx.freeze(0.05);
    if (!g.cab.some(q => q.on)) vide();
  }
  const rafle = () => Math.max(0, ...g.suite) === g.T.L.n;   // tout le tableau d'un coup
  function vide() {
    const p = Math.round(prime()); g.faits++; if (g.lv && rafle()) { g.rafles++; env.feat?.(); } if (p) { add(p); fx.text(312, 128, 'Rapide +' + p, '#ffe08a', 14, 1.2); }
    if (g.lv === PLAN.length - 1) { const b = Math.ceil(g.left) * 30; add(b); g.ph = 'gagne'; g.pt = 0; g.fin = `+${nf(b)} pour ${Math.ceil(g.left)} s`; env.side(Math.ceil(g.left) + ' s'); env.end(2.7); }
    else { g.ph = 'out'; g.pt = 0; }
  }
  function decharge(c) {                   // le câble grillé reste à démêler, mais ne vaut plus rien
    c.mort = true; c.k = 0; c.col = GRILLE; g.zaps++; g.left = Math.max(0.01, g.left - PEINE); g.bt += 99; g.xray = 0.9; fx.shake(11); fx.freeze(0.07); env.vib([40, 30, 60]); trie();
    say(`Bzzzt ! −${PEINE} s`, 27, 1.3); snd.noise(0.5, { v: 0.2, f: 2600, to: 300, q: 0.5 }); snd.tone(90, 0.5, { type: 'sawtooth', v: 0.12, to: 55 }); snd.tone(1400, 0.3, { type: 'square', v: 0.04, to: 200 });
    for (let j = 1; j < NO; j++) { c.U[j] += (Math.random() - 0.5) * 900; c.V[j] += (Math.random() - 0.5) * 900; } for (const p of c.p) fx.burst(...p, ['#ffffff', '#ffe14d'], 9, { sp: 230 });
  }

  /* ---------- Geste ---------- */
  function saisit(x, y, R) {
    let b = null, d = R; for (const c of g.cab) if (c.on) for (const e of [0, 1]) { if (c.k === 1 && !e) continue; const q = dist([x, y], g.T.P[c.e[e]]); if (q < d) { d = q; b = [c, e]; } }
    if (!b) return false; g.guide = null; const [c, e] = b, P = g.T.P[c.e[e]]; g.nb = g.marks.length;
    g.h = { c, e, o: c.e[e], s: c.e[e], x: P[0], y: P[1], fx: x, fy: y, dx: P[0] - x, dy: P[1] - y, l: 0 }; snd.note(c.i + 2, { d: 0.14, v: 0.1 }); env.vib(6); return true;
  }
  function suit(x, y) {
    const h = g.h, P = g.T.P, k = Math.min(1, h.l / 60); h.l += Math.hypot(x - h.fx, y - h.fy); h.fx = x; h.fy = y;
    let px = x + h.dx * (1 - k), py = y + lerp(h.dy, -LIFT, k); const o = P[h.c.e[1 - h.e]];
    if (h.c.k === 2) { const d = dist([px, py], o); h.max = d > COURT; if (h.max) { const q = COURT + 14 * (1 - Math.exp((COURT - d) / 60)); px = o[0] + (px - o[0]) * q / d; py = o[1] + (py - o[1]) * q / d; } }
    let s = -1, d = SNAP; for (let i = 0; i < P.length; i++) { const q = dist([px, py], P[i]) - (i === h.s ? 7 : 0); if (q < d && (i === h.o || permis(h.c, h.e, i))) { d = q; s = i; } }
    const was = h.s; h.x = px; h.y = py; h.s = s; trie();
    if (s !== was && s >= 0 && s !== h.o) { const n = g.pre; n ? snd.note(4 + n * 2, { d: 0.12, v: 0.09 }) : snd.tone(330, 0.04, { type: 'triangle', v: 0.06 }); }   // la prise « sonne » d'autant plus haut qu'elle libère
  }
  function pince(x, y) {                   // on peut jouer de la harpe sur les câbles
    for (const c of g.cab) if (c.on) { let b = -1, d = 13; for (let j = 1; j < NO; j++) { const q = Math.hypot(c.X[j] - x, c.Y[j] - y); if (q < d) { d = q; b = j; } } if (b > 0 && g.clock - c.tw > 0.25) { c.tw = g.clock; const a = Math.atan2(c.p[1][1] - c.p[0][1], c.p[1][0] - c.p[0][0]) + TAU / 4; for (let j = 1; j < NO; j++) { const k = 520 * Math.exp(-((j - b) ** 2) / 5); c.U[j] += Math.cos(a) * k; c.V[j] += Math.sin(a) * k; } snd.note(c.i + 5, { d: 0.35, v: 0.08 }); } }
  }
  function lache() {
    const h = g.h; if (!h) return; g.h = null;
    if (h.s >= 0 && h.s !== h.o) return pose(h.c, h.e, h.s);
    trie(); let b = -1, d = SNAP; g.T.P.forEach((p, i) => { const q = dist([h.fx, h.fy - LIFT], p); if (q < d) { d = q; b = i; } });
    if (h.max || (b >= 0 && b !== h.o && b !== g.T.base)) { g.no = { s: h.max ? -1 : b, c: h.c, t: 0.5 }; snd.bad(); env.vib(25); } else snd.tap();
  }

  /* ---------- Simulation ---------- */
  function corde(c, dt) {                  // points reliés par des ressorts, rappelés vers la forme au repos : une onde amortie, toujours stable
    const { X, Y, U, V, p } = c, f = Math.exp(-dt * (c.sag < 0.5 ? 9 : 4.5)); X[0] = p[0][0]; Y[0] = p[0][1]; X[NO] = p[1][0]; Y[NO] = p[1][1];
    for (let j = 1; j < NO; j++) { const q = rest(c, j); U[j] = (U[j] + (((X[j - 1] + X[j + 1]) / 2 - X[j]) * 4600 + (q[0] - X[j]) * 260) * dt) * f; V[j] = (V[j] + (((Y[j - 1] + Y[j + 1]) / 2 - Y[j]) * 4600 + (q[1] - Y[j]) * 260) * dt) * f; }
    for (let j = 1; j < NO; j++) { X[j] += U[j] * dt; Y[j] += V[j] * dt; }
  }
  const at = (q, d) => { if (d <= 0) return q.pts[0]; let i = 1; while (i < q.pts.length - 1 && q.d[i] < d) i++; const u = clamp((d - q.d[i - 1]) / (q.d[i] - q.d[i - 1] || 1), 0, 1); return [lerp(q.pts[i - 1][0], q.pts[i][0], u), lerp(q.pts[i - 1][1], q.pts[i][1], u)]; };
  function mange(o, dt) {
    const c = o.c; o.t += dt; if (o.t < 0) return true;
    if (!o.on) { o.on = true; c.sag = 0; snd.note(3 + o.k * 2, { d: 0.3 }); const m = [(c.p[0][0] + c.p[1][0]) / 2, (c.p[0][1] + c.p[1][1]) / 2]; fx.text(clamp(m[0], 50, 350), Math.max(250, m[1]), o.pts ? '+' + nf(o.pts) : 'grillé', '#ffffff', 15 + Math.min(o.n, 6) * 1.5, 0.6); for (const p of c.p) fx.burst(...p, [c.col, '#ffffff'], 6, { sp: 150 }); }
    if (o.t > 0.17 && !o.q) {              // le câble se débranche et file, un bout devant l'autre
      const bras = c.k === 1, m = bras ? g.T.P[g.T.base] : mouth(), rev = !bras && dist(c.p[1], m) < dist(c.p[0], m), l = []; for (let j = 0; j <= NO; j++) { const i = rev ? NO - j : j; l.push([c.X[i], c.Y[i]]); }
      if (!bras) l.unshift(m);
      const d = [0]; for (let i = 1; i < l.length; i++) d.push(d[i - 1] + dist(l[i], l[i - 1])); o.q = { pts: l, d, D: bras ? 0 : d[1], len: d.at(-1), rev };
      if (!bras) { snd.noise(0.32, { v: 0.1, f: 380 + o.k * 60, to: 2600, q: 2.5 }); snd.tone(240 + o.k * 30, 0.3, { type: 'sine', v: 0.07, to: 760 + o.k * 60 }); }
    }
    if (o.q) { const u = (o.t - 0.17) / 0.32, sh = u * u * (3 - 2 * u) * o.q.len; for (let j = 0; j <= NO; j++) { const q = at(o.q, o.q.D + (o.q.len - o.q.D) * j / NO - sh), w = Math.sin(j * 1.1 - o.t * 60) * 5 * Math.sin(Math.PI * clamp(u, 0, 1)) * (j ? 1 : 0), i = o.q.rev ? NO - j : j; c.X[i] = q[0] + w; c.Y[i] = q[1]; } c.p[0] = [c.X[0], c.Y[0]]; c.p[1] = [c.X[NO], c.Y[NO]];
      if (u >= 1) { if (c.k === 1) { g.wave = 1; snd.pop(14); } else { g.belly = Math.min(1, g.belly + 1 / g.T.L.n); g.gulp = 1; g.tint = c.col; snd.pop(o.k * 3); snd.tone(170, 0.09, { v: 0.13, to: 90 }); } return false; } }
    else corde(c, dt);
    return true;
  }
  function update(dt) {
    g.clock += dt; g.pt += dt;
    if (g.ph === 'in' && g.pt > 0.6) g.ph = 'jeu';
    if (g.ph === 'jeu') {
      const a = Math.ceil(g.left); g.left -= dt; g.bt += dt; if (Math.ceil(g.left) !== a && a <= 6 && a > 1) snd.tone(880, 0.08, { type: 'square', v: 0.05 });
      for (const c of g.cab) if (c.on && c.k === 3) { const z = Math.ceil(c.z); c.z -= dt; if (c.z <= 0) decharge(c); else if (Math.ceil(c.z) !== z && z <= 6) snd.tone(z % 2 ? 620 : 520, 0.07, { type: 'square', v: 0.045 }); }
      if (g.left <= 0) {
        g.left = 0; g.h = null; trie(); g.ph = 'temps'; g.pt = 0; const m = g.conseil = meilleur(); g.coupable = m?.n ? m.c : g.cab.filter(c => c.on).reduce((a, c) => g.deg[c.i] > g.deg[a.i] ? c : a);
        say('Temps !', 34, 9, !m?.n ? 'Le plus emmêlé, c’est lui' : g.rafles ? `Il restait ce ×${m.n}` : 'Garde le coupable pour la fin'); if (g.lv > 3) snd.win(); else snd.tone(520, 0.5, { type: 'triangle', v: 0.14, to: 240 }); env.end(2.1);
      }
      env.side(Math.ceil(g.left) + ' s', g.left <= 10);
    }
    if (g.fin && g.pt > 1.15) { say('Tout démêlé !', 34, 3, g.fin); g.fin = ''; snd.win(); }   // d'abord la dernière bouchée, ensuite la fête
    if (g.ph === 'out') {
      if (g.pt > 0.85 && !g.burp && !g.eat.length) { g.burp = true; g.gulp = 1; const m = mouth(); fx.text(268, m[1] - 12, 'Burp !', '#ffe08a', 17, 0.7); fx.burst(m[0], m[1], ['#c8f27a', '#ffffff'], 9, { sp: 130, g: -90, r: 7 }); for (let i = 0; i < 4; i++) snd.tone(128 - i * 14, 0.09, { type: 'sawtooth', v: 0.1, to: 88 - i * 8, at: i * 0.065 }); }
      if (g.pt > (rafle() ? 1.2 : 1.5) && g.burp) { open(g.lv + 1); say(g.T.L.say, 27, 1.1); snd.noise(0.35, { v: 0.09, f: 2200, to: 400 }); }
    }
    if (g.ph === 'in' || (g.ph === 'jeu' && g.pt < 0.9)) g.belly = Math.max(0, g.belly - dt * 2.2);
    for (const c of g.cab) if (c.on) {
      for (const e of [0, 1]) {
        const h = g.h && g.h.c === c && g.h.e === e, q = h ? bout(c, e) : g.T.P[c.e[e]], p = c.p[e];
        if (g.ph === 'in') { if (c.k === 1 && !e) continue; const u = clamp((g.pt - (c.i * 2 + e) * 0.02) / 0.32, 0, 1), m = mouth(), k = ease(u); p[0] = lerp(m[0], q[0], k); p[1] = lerp(m[1], q[1], k) - Math.sin(u * Math.PI) * 26; if (u >= 1 && !c['a' + e]) { c['a' + e] = 1; fx.ring(...q, c.col, 10, 26, 0.25, 4); snd.pop(c.i * 2 + e); } }
        else { const k = 1 - Math.exp(-dt * (h ? 42 : 24)); p[0] += (q[0] - p[0]) * k; p[1] += (q[1] - p[1]) * k; }
      }
      c.hot += ((c.libre && g.h ? 1 : 0) - c.hot) * Math.min(1, dt * 14); corde(c, dt); if (c.mort && Math.random() < dt * 4) { const j = 1 + Math.floor(Math.random() * (NO - 1)); fx.burst(c.X[j], c.Y[j], '#b9b0cc', 1, { sp: 16, g: -110, r: 5, life: 0.9 }); }
    }
    if (g.h) for (const m of g.marks) { const o = m.a === g.h.c ? m.b : m.b === g.h.c ? m.a : null; if (!o) continue; const f = g.h.c, j = clamp(Math.round(dist([m.x, m.y], o.p[0]) / dist(o.p[0], o.p[1]) * NO), 1, NO - 1); o.U[j] += f.U[NO >> 1] * dt * 7; o.V[j] += f.V[NO >> 1] * dt * 7; }   // le câble tiré frotte sur les autres
    for (const m of g.marks) if (g.ph !== 'in' && (!g.lv || g.pt > 0.8)) m.t = Math.min(1, m.t + dt * 7);
    g.eat = g.eat.filter(o => mange(o, dt));
    for (const k of ['gulp', 'wave', 'xray']) g[k] = Math.max(0, g[k] - dt * (k === 'gulp' ? 4 : 1));
    if (g.no && (g.no.t -= dt) <= 0) g.no = null;
    g.look += (clamp(g.h ? (g.h.x - 200) / 120 : 0, -1, 1) - g.look) * Math.min(1, dt * 8); g.jauge += ((g.ph === 'jeu' && g.h ? g.pre : 0) - g.jauge) * Math.min(1, dt * 16);
    g.lit += ((g.faits + (g.cab.length ? 1 - g.cab.filter(c => c.on).length / g.cab.length : 0) * (g.ph === 'jeu')) / PLAN.length - g.lit) * Math.min(1, dt * 4);
    if (g.msg && (g.msg.t += dt) > g.msg.life) g.msg = null;
  }

  /* ---------- Rendu ---------- */
  const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const PAN = '#494064';
  function symbole(c, k, x, y, r, col) {   // une forme par câble : la couleur ne suffit jamais
    c.fillStyle = col; c.beginPath();
    const poly = (n, a, q = 1) => { for (let i = 0; i < n; i++) { const b = a + i * TAU / n, d = i % 2 ? r * q : r; c.lineTo(x + Math.cos(b) * d, y + Math.sin(b) * d); } };
    if (k === 0) poly(10, -TAU / 4, 0.48); else if (k === 1) c.arc(x, y, r * 0.8, 0, TAU); else if (k === 2) poly(3, -TAU / 4); else if (k === 3) { c.moveTo(x, y + r * 0.95); c.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.35); c.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.7, y - r * 0.2, x, y + r * 0.95); }
    else if (k === 4) poly(4, TAU / 8); else if (k === 5) { c.arc(x, y, r * 0.95, 0.9, TAU - 0.9); c.quadraticCurveTo(x - r * 0.35, y, x + Math.cos(0.9) * r * 0.95, y + Math.sin(0.9) * r * 0.95); }
    else if (k === 6) { const q = r * 0.34; for (const [a, b] of [[-q, -r], [q, -r], [q, -q], [r, -q], [r, q], [q, q], [q, r], [-q, r], [-q, q], [-r, q], [-r, -q], [-q, -q]]) c.lineTo(x + a, y + b); } else { c.moveTo(x, y - r); c.lineTo(x + r * 0.75, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.75, y); }
    c.fill();
  }
  function roue(c, x, y, r, n, a, col, trou) {
    c.fillStyle = col; c.beginPath(); for (let i = 0; i < n; i++) { const b = a + i * TAU / n, w = TAU / n; for (const [u, q] of [[0, 1], [0.12, 1.13], [0.4, 1.13], [0.52, 1]]) c.lineTo(x + Math.cos(b + u * w) * r * q, y + Math.sin(b + u * w) * r * q); } c.closePath(); c.fill();
    disc(c, x, y, r * 0.72, trou); c.strokeStyle = col; c.lineWidth = r * 0.17; c.beginPath(); for (let i = 0; i < 3; i++) { const b = a + i * TAU / 6; c.moveTo(x - Math.cos(b) * r * 0.8, y - Math.sin(b) * r * 0.8); c.lineTo(x + Math.cos(b) * r * 0.8, y + Math.sin(b) * r * 0.8); } c.stroke(); disc(c, x, y, r * 0.24, col);
  }
  function tuyau(c, pts, w, col) { for (const [q, d, l] of [[dark(col, 0.35), 0, w], [col, -w * 0.12, w * 0.7], [light(col, 0.22), -w * 0.24, w * 0.16]]) { c.strokeStyle = q; c.lineWidth = l; c.lineJoin = 'round'; c.lineCap = 'butt'; c.beginPath(); for (const p of pts) c.lineTo(p[0] + d, p[1] + d); c.stroke(); } }
  // Tout ce qui ne bouge pas est peint une fois, puis repris tel quel tant que la lumière et l'écran ne changent pas.
  let fond = null, cle = '';
  function decor(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0, h = y1 - y0, L = Math.round(g.lit * 20) / 20, B = mix(pal.bg, '#6b5590', L * 0.55), Q = mix(PAN, '#6a5c8e', L * 0.6), T = g.clock * (0.25 + g.lit * 0.9), z = c.getTransform().a, k = [L, x0, y0, x1, y1, z].join();
    if (k !== cle) { cle = k; fond ||= document.createElement('canvas'); fond.width = Math.ceil(w * z); fond.height = Math.ceil(h * z); const f = fond.getContext('2d'); f.setTransform(z, 0, 0, z, -x0 * z, -y0 * z); fixe(f, L, B, Q); }
    c.fillStyle = B; c.fillRect(x0, y0, w, h);
    roue(c, x0 + 66, 128, 74, 12, T, light(B, 0.09), B); roue(c, x1 - 40, 96, 62, 10, -T * 1.2 + 0.2, light(B, 0.07), B);
    c.drawImage(fond, x0, y0, fond.width / z, fond.height / z);
    roue(c, 196, 764, 24, 8, T * 1.6, light(B, 0.1), dark(B, 0.25));
    for (let i = 0; i < 4; i++) { const u = (t * 0.45 + i / 4) % 1, x = 340 + Math.sin(u * 7 + i) * 9; c.globalAlpha = (1 - u) * 0.28; disc(c, x, 684 - u * 34, 5 + u * 13, '#ffffff'); } c.globalAlpha = 1;
  }
  function fixe(c, L, B, Q) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0;
    c.fillStyle = light(B, 0.08 + L * 0.1); c.beginPath(); const yl = Math.max(y0 + 118, 0); c.moveTo(178, yl); c.lineTo(222, yl); c.lineTo(302, 200); c.lineTo(98, 200); c.fill();      // la lampe d'Octave
    if (y0 < -40) { const l = y0 + 92; rr(c, 197, y0 - 10, 6, 105, 0, dark(B, 0.5)); c.fillStyle = '#e9734a'; c.beginPath(); c.moveTo(166, l + 26); c.quadraticCurveTo(172, l, 200, l); c.quadraticCurveTo(228, l, 234, l + 26); c.fill(); rr(c, 176, l + 23, 48, 6, 3, '#ffe9b8'); }
    const P = '#7a6aa6'; tuyau(c, [[x0 - 10, y0 + 88], [x0 + 24, y0 + 88], [x0 + 24, 210]], 17, P); tuyau(c, [[x1 + 10, y0 + 104], [x1 - 22, y0 + 104], [x1 - 22, 210]], 17, '#5f7fae'); for (const [x, y] of [[x0 + 24, 142], [x1 - 22, 138]]) { rr(c, x - 12, y, 24, 9, 3, dark(P, 0.4)); rr(c, x - 12, y - 2, 24, 7, 3, light(P, 0.15)); }
    // Sol : tuyaux, vapeur, bande de sécurité
    c.fillStyle = dark(B, 0.25); c.fillRect(x0, 660, w, y1 - 660); tuyau(c, [[x0 - 10, 694], [x1 + 10, 694]], 18, '#5f7fae'); for (const x of [60, 200, 340]) { rr(c, x - 7, 682, 14, 25, 3, dark('#5f7fae', 0.35)); rr(c, x - 7, 681, 14, 22, 3, light('#5f7fae', 0.1)); }
    tuyau(c, [[x0 - 10, 736], [120, 736], [120, y1 + 10]], 20, P); tuyau(c, [[x1 + 10, 744], [270, 744], [270, y1 + 10]], 20, '#c26a4e');
    // Tableau
    rr(c, 9, 214, 382, 456, 20, dark(B, 0.6)); rr(c, 9, 210, 382, 452, 20, '#2b2340'); rr(c, 14, 212, 372, 445, 16, Q);
    c.save(); c.beginPath(); c.roundRect(14, 212, 372, 445, 16); c.clip(); roue(c, 88, 372, 92, 14, 0, light(Q, 0.05), Q); roue(c, 282, 522, 112, 16, 0.1, light(Q, 0.05), Q); roue(c, 322, 306, 58, 10, 0.2, light(Q, 0.05), Q);
    c.fillStyle = dark(Q, 0.22); c.fillRect(14, 648, 372, 9); c.fillStyle = '#ffb43c'; for (let x = 4; x < 400; x += 26) { c.beginPath(); c.moveTo(x, 657); c.lineTo(x + 9, 648); c.lineTo(x + 22, 648); c.lineTo(x + 13, 657); c.fill(); } c.restore();
    for (const [x, y] of [[26, 240], [374, 240], [26, 636], [374, 636]]) { disc(c, x, y + 1.5, 4.5, dark(Q, 0.4)); disc(c, x, y, 4, light(Q, 0.25)); }
  }
  // Poutre : à gauche les déplacements gratuits qui restent, à droite ce que vaut la prise. Au repos, tout le tableau d'un coup ; fiche en main, ce que le lâcher libère.
  function poutre(c, t) {
    rr(c, 2, 203, 396, 27, 8, dark('#8a78b8', 0.45)); rr(c, 2, 197, 396, 27, 8, '#8a78b8'); rr(c, 6, 199, 388, 6, 3, light('#8a78b8', 0.22));
    const n = g.T.L.par + MARGE, w = Math.min(13, 86 / n), vides = g.coups >= n;
    rr(c, 8, 205, n * w + 11, 16, 8, '#2b2340'); if (vides) label(c, '−3 s', 13.5 + n * w / 2, 213.5, 11, '#ff8a9a', null); else for (let i = 0; i < n; i++) disc(c, 20 + i * w, 213, 4.3, i < n - g.coups ? '#ffe08a' : '#574a78');
    const N = Math.max(1, g.ph === 'in' || g.ph === 'jeu' || g.ph === 'temps' ? reste() : g.T.L.n), tient = g.ph === 'jeu' && g.h, k = tient ? g.pre : 0, tout = k === N, x = 338, y = 164, r = 31 * (tout ? 1.08 + 0.04 * Math.sin(t * 14) : 1);
    const v = k ? sac(g.cab.filter(q => q.on && !g.deg[q.i])) : sac(g.cab.filter(q => q.on)), s = (k ? '+' : 'tout : ') + nf(v); if (v) { rr(c, 274, 202, 120, 21, 10.5, '#2b2340'); label(c, s, 334, 213, k ? 15 : 13, k ? '#ffe08a' : '#cfc4ea', null); }
    disc(c, x, y + 4, r, dark('#8a78b8', 0.5)); disc(c, x, y, r, '#cfc4ea'); disc(c, x, y, r - 4, '#2b2340');
    c.lineWidth = 6; c.lineCap = 'butt'; for (let i = 0; i < N; i++) { const a = i / N * TAU - TAU / 4, e = N > 1 ? 0.09 : 0, z = clamp(g.jauge - i, 0, 1); for (const [q, u] of [['#574a78', 1], [tout ? '#3ddc84' : '#ffc93c', z]]) if (u > 0.02) { c.strokeStyle = q; c.beginPath(); c.arc(x, y, r - 8.5, a + e, a + e + (TAU / N - 2 * e) * u); c.stroke(); } }
    label(c, '×' + (tient ? k : N), x, y + 0.5, k ? 18 : 16, k ? '#ffffff' : '#b9abdb', null);
  }
  // Tableau vidé : la suite obtenue et, si elle a été morcelée, ce qu'aurait donné la rafle.
  function bilan(c) {
    if (g.ph !== 'out' && g.ph !== 'gagne' || g.eat.length || !g.suite.length) return; const u = clamp((g.pt - 0.5) / 0.2, 0, 1), k = back(u), N = g.T.L.n; if (!u || g.ph === 'gagne' && g.pt > 1.15) return;
    c.save(); c.translate(200, 424); c.scale(k, k); const l = g.suite, d = Math.min(74, 330 / l.length), ok = rafle(); rr(c, -166, -46, 332, 104, 24, '#2b2340');
    l.forEach((n, i) => label(c, '×' + n, (i - (l.length - 1) / 2) * d, -11, ok ? 44 : Math.min(32, d * 0.48), n === Math.max(...l) ? '#ffe08a' : '#cfc4ea', null));
    label(c, ok ? 'Tout d’un coup !' : `Tout d’un coup : ×${N}, ${nf(N * vaut(N))}`, 0, 32, ok ? 19 : 16, ok ? '#8df0b4' : '#ffffff', null); c.restore();
  }
  // Le geste à faire, en pointillé : au tout premier départ, puis sur l'écran de fin.
  function trajet(c, m, t, main) {
    const a = g.T.P[m.c.e[m.e]], b = g.T.P[m.s], u = ease(clamp((t % 1.7) / 1.1, 0, 1)), x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u); c.lineCap = 'round';
    c.setLineDash([1, 13]); for (const [w, q] of [[9, INK], [5, '#ffffff']]) { c.lineWidth = w; c.strokeStyle = q; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); } c.setLineDash([]);
    c.lineWidth = 4; c.beginPath(); c.arc(...b, 25 + Math.sin(t * 7) * 2, 0, TAU); c.stroke();
    if (main) { disc(c, x + 7, y + 13, 20, INK); disc(c, x + 7, y + 13, 15, '#ffffff'); } else { c.globalAlpha = 0.8; disc(c, x, y, 17, m.c.col); if (m.c.k !== 1) symbole(c, m.c.sh, x, y, 9, dark(m.c.col, 0.74)); c.globalAlpha = 1; }
  }
  function rayons(c, s, t) {               // Octave vu aux rayons X : des os, alors qu'une pieuvre n'en a pas
    const j = Math.sin(t * 90) * 2; c.save(); c.translate(200 + j, 198 - 44 * s); c.scale(s, s); c.lineCap = 'round';
    c.fillStyle = '#ffe14d'; c.beginPath(); for (let i = 0; i < 28; i++) { const a = i * TAU / 28 + Math.floor(t * 9), r = i % 2 ? 62 : 84; c.lineTo(Math.cos(a) * r, -2 + Math.sin(a) * r * 0.85); } c.fill();
    const bras = i => { const q = i < 3 ? -1 : 1, k = i % 3; return [q * (10 + k * 11), 16, q * (30 + k * 15), 24 - k * 6, q * (40 + k * 17), 2 - k * 12 + Math.sin(t * 60 + i) * 4]; };
    for (let i = 0; i < 6; i++) { const [a, b, x, y, m, n] = bras(i); c.strokeStyle = INK; c.lineWidth = 17; c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.lineTo(m, n); c.stroke(); }
    c.fillStyle = INK; c.beginPath(); c.ellipse(0, -10, 45, 44, 0, 0, TAU); c.fill();
    for (let i = 0; i < 6; i++) { const [a, b, x, y, m, n] = bras(i); for (const [p, q, r, z] of [[a, b, x, y], [x, y, m, n]]) { c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.beginPath(); c.moveTo(lerp(p, r, 0.2), lerp(q, z, 0.2)); c.lineTo(lerp(p, r, 0.8), lerp(q, z, 0.8)); c.stroke(); for (const u of [0.18, 0.82]) { disc(c, lerp(p, r, u) - 1.6, lerp(q, z, u) + 1.6, 2.8, '#ffffff'); disc(c, lerp(p, r, u) + 1.6, lerp(q, z, u) - 1.6, 2.8, '#ffffff'); } } }
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(0, -16, 31, 29, 0, 0, TAU); c.fill(); rr(c, -17, 4, 34, 15, 5, '#ffffff'); disc(c, -12, -12, 9, INK); disc(c, 12, -12, 9, INK); disc(c, -12, -12, 3, '#ffffff'); disc(c, 12, -12, 3, '#ffffff'); c.fillStyle = INK; c.beginPath(); c.moveTo(0, -3); c.lineTo(4, 3); c.lineTo(-4, 3); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); for (const x of [-9, -3, 3, 9]) { c.moveTo(x, 8); c.lineTo(x, 17); } c.stroke(); c.restore();
  }
  function perso(c, t) {
    const [y, s] = oy(), T = g.T, b = g.cab.find(q => q.k === 1), pris = b && (b.on || g.eat.some(o => o.c === b)), bx = T.P[T.base][0], q = bx < 200 ? 1 : 4, chaud = g.cab.some(q => q.on && q.k === 3 && q.z < 5);
    const mal = g.ph === 'temps', gai = g.ph === 'gagne' || g.wave > 0, fuite = g.eat.length > 0, saut = g.ph === 'gagne' ? Math.abs(Math.sin(t * 8)) * 12 : g.eat.some(o => o.n > 3) ? Math.abs(Math.sin(t * 14)) * 5 : 0;
    // Pépin compte les coups
    c.save(); c.translate(54, 174 - saut * 0.8); c.scale(1.1, 1.1); pepin(c, { t, mood: g.xray > 0 ? 'ko' : chaud || mal ? 'peur' : gai || saut || g.gulp ? 'joie' : 'ok', flap: gai || saut ? 0.6 + 0.4 * Math.sin(t * 16) : chaud ? 0.5 : 0 }); c.restore();
    if (g.xray > 0) return rayons(c, s, t);
    const k = Math.sin(g.gulp * Math.PI) * 0.12, col = OCT;
    c.save(); c.translate(200, 198 - saut); c.scale(s * (1 + k), s * (1 - k * 0.7)); c.translate(0, -44);
    octave(c, { t, look: g.look, col, mood: mal ? 'grogne' : chaud ? 'effort' : gai || fuite || !pris ? 'content' : 'grogne', arms: i => { const z = i < 3 ? -1 : 1, m = i % 3; if (pris && i === q) return [(bx - 200) / s, 62]; const up = gai || (g.ph === 'gagne') ? 1 : 0; return [z * (30 + m * 17), lerp(48 - m * 5 + Math.sin(t * 2.4 + i) * 2, -28 - m * 7 + Math.sin(t * 18 + i * 2) * 7, up)]; } });
    if (g.belly > 0.25) { c.fillStyle = light(col, 0.28); c.beginPath(); c.ellipse(0, 29, 25 * g.belly + 5, 9 * g.belly + 2, 0, 0, TAU); c.fill(); }
    if (fuite || g.burp && g.ph === 'out' || g.ph === 'in') { for (const z of [-1, 1]) disc(c, z * 22, 9, 8.5 + g.gulp * 3, g.gulp && g.tint ? g.tint : light(col, 0.22)); c.fillStyle = INK; c.beginPath(); c.ellipse(0, 9, 9, 10.5 + Math.sin(t * 40) * 1.5, 0, 0, TAU); c.fill(); }
    c.restore();
  }
  const pt = (o, u) => { const f = clamp(u, 0, 1) * NO, i = Math.min(NO - 1, f | 0), k = f - i; return [lerp(o.X[i], o.X[i + 1], k), lerp(o.Y[i], o.Y[i + 1], k)]; };
  const lg = o => { let l = 0; for (let j = 1; j <= NO; j++) l += Math.hypot(o.X[j] - o.X[j - 1], o.Y[j] - o.Y[j - 1]); return l || 1; };
  function trace(c, o, a, b, ressort) {
    c.beginPath(); const n = ressort ? Math.ceil((b - a) * 128) : Math.max(3, Math.ceil((b - a) * NO * 2));
    for (let i = 0; i <= n; i++) { const u = lerp(a, b, i / n), p = pt(o, u); if (ressort) { const q = pt(o, Math.min(1, u + 0.03)), r = pt(o, Math.max(0, u - 0.03)), d = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1, w = Math.sin(u * TAU * 15) * 8 * clamp(Math.min(u, 1 - u) * 14, 0, 1); p[0] -= (q[1] - r[1]) / d * w; p[1] += (q[0] - r[0]) / d * w; } c.lineTo(p[0], p[1]); }
  }
  function cable(c, o, a = 0, b = 1) {
    const col = o.lit && o.sag === 0 && !o.vole ? light(o.col, 0.6) : o.hot > 0.05 ? light(o.col, Math.round(o.hot * 5) / 10) : o.col, st = (w, q, dx = 0) => { c.lineWidth = w; c.strokeStyle = q; if (dx) { c.save(); c.translate(dx, dx); } c.stroke(); if (dx) c.restore(); };
    c.lineCap = a > 0 || b < 1 ? 'butt' : 'round'; c.lineJoin = 'round'; const len = lg(o);
    if (o.k === 1) {                       // le bras d'Octave : épais à la base, avec des ventouses
      const m = Math.max(2, Math.ceil((b - a) * NO)); for (const [q, w, d] of [[dark(col, 0.34), 1, 1.5], [col, 0.8, -0.6]]) { c.strokeStyle = q; c.lineCap = 'round'; for (let i = 0; i < m; i++) { const u = lerp(a, b, i / m), p = pt(o, u), r = pt(o, lerp(a, b, (i + 1) / m)); c.lineWidth = lerp(21, 12, u) * w; if (a > 0 || b < 1) c.lineCap = 'butt'; c.beginPath(); c.moveTo(p[0] + d, p[1] + d); c.lineTo(r[0] + d, r[1] + d); c.stroke(); } }
      for (let i = 1; i < 12; i++) { const u = i / 12; if (u > a && u < b) { const p = pt(o, u); disc(c, p[0] + 1, p[1] + 1, lerp(4, 2.4, u), light(col, 0.42)); } } return;
    }
    if (o.k === 2) { trace(c, o, a, b); st(4, dark(col, 0.6)); trace(c, o, a, b, true); st(8.5, dark(col, 0.45)); st(4.6, col); return; }
    trace(c, o, a, b); st(13.5, dark(col, 0.45)); st(10, col);
    if (o.mort) return;
    if (o.k === 3) { c.setLineDash([10, 12]); c.lineDashOffset = a * len - g.clock * 46; st(10, INK); c.setLineDash([]); st(2, '#ffffff', -2.2); return; }
    c.setLineDash([2.4, 8]); c.lineDashOffset = a * len; st(9, dark(col, 0.2)); c.setLineDash([]); st(2.4, light(col, 0.5), -2);
  }
  function fiche(c, o, e, t) {
    const [x, y] = o.p[e], h = g.h && g.h.c === o && g.h.e === e, R = h ? 21 : 18, up = h ? 5 : 0, col = o.lit ? light(o.col, 0.4) : o.col, s = 1 + 0.12 * o.hot;
    if (o.k === 1 && !e) { disc(c, x, y + 2, 15, '#2b2340'); c.strokeStyle = '#cfc4ea'; c.lineWidth = 4; c.beginPath(); c.arc(x, y + 2, 14, 0, TAU); c.stroke(); disc(c, x, y + 2, 10.5, OCT); return; }
    c.fillStyle = 'rgba(20,10,46,.34)'; c.beginPath(); c.arc(x + 3 + up, y + 4 + up * 2, R * s, 0, TAU); c.fill();
    c.save(); c.translate(x, y - up); c.scale(s, s);
    if (o.k === 1) { disc(c, 0, 2.5, R, dark(col, 0.4)); disc(c, 0, 0, R, col); disc(c, 0, 0, R * 0.62, light(col, 0.42)); disc(c, 0, 0, R * 0.34, dark(col, 0.25)); }
    else { disc(c, 0, 3.5, R, dark(col, 0.5)); disc(c, 0, 0, R, col); disc(c, 0, 0, R * 0.72, light(col, 0.32)); symbole(c, o.sh, 0, 0.3, R * 0.5, dark(col, 0.74)); }
    c.restore();
  }
  function prises(c, t) {
    const T = g.T, h = g.h, on = back(clamp(g.ph === 'in' ? g.pt / 0.25 : 1, 0, 1)) * (g.ph === 'out' ? clamp(1 - (g.pt - 0.75) / 0.25, 0, 1) : 1); if (on <= 0) return;
    T.P.forEach(([x, y], s) => {
      if (s === T.base) return; const r = T.res[s], q = r >= 0 && g.cab[r], ok = h && (s === h.o || permis(h.c, h.e, s)), pris = g.cab.some(o => o.on && o.e.includes(s)), non = g.no?.s === s ? Math.sin(g.no.t * 50) * 6 * g.no.t : 0;
      c.save(); c.translate(x + non, y); c.scale(on, on);
      if (q) { rr(c, -25, -22, 50, 50, 13, dark(q.col, 0.55)); rr(c, -25, -25, 50, 50, 13, q.on ? q.col : mix(q.col, PAN, 0.6)); }
      disc(c, 0, 2.5, 19.5, '#231b36'); disc(c, 0, 0, 19.5, h && !pris && !ok ? '#6d6189' : '#cfc4ea'); disc(c, 0, 0, 14, '#231b36');
      if (q) symbole(c, q.sh, 0, 0, 9, q.on ? q.col : mix(q.col, PAN, 0.6)); else { rr(c, -6.5, -4.5, 4, 9, 2, '#6d6189'); rr(c, 2.5, -4.5, 4, 9, 2, '#6d6189'); }
      if (ok && !pris) { c.strokeStyle = '#ffffff'; c.lineWidth = 3.5; c.beginPath(); c.arc(0, 0, 25 + Math.sin(t * 7) * 2, 0, TAU); c.stroke(); }
      c.restore();
    });
    if (h?.c.k === 2) { const o = T.P[h.c.e[1 - h.e]]; c.save(); c.beginPath(); c.roundRect(14, 230, 372, 418, 8); c.clip(); c.strokeStyle = h.max ? '#ff8a9a' : 'rgba(255,255,255,.6)'; c.lineWidth = h.max ? 5 : 3; c.setLineDash([9, 9]); c.lineDashOffset = -t * 14; c.beginPath(); c.arc(...o, COURT + 22, 0, TAU); c.stroke(); c.setLineDash([]); c.restore(); }
  }
  // Où deux câbles dessinés se coupent vraiment, au plus près du croisement calculé.
  function coupe(m) {
    let b = null, d = 40; const { a: p, b: q } = m; if (m.f) return null;
    for (let i = 0; i < NO; i++) for (let j = 0; j < NO; j++) { const ax = p.X[i + 1] - p.X[i], ay = p.Y[i + 1] - p.Y[i], bx = q.X[j + 1] - q.X[j], by = q.Y[j + 1] - q.Y[j], D = ax * by - ay * bx; if (!D) continue; const rx = q.X[j] - p.X[i], ry = q.Y[j] - p.Y[i], u = (rx * by - ry * bx) / D, v = (rx * ay - ry * ax) / D; if (u < 0 || u > 1 || v < 0 || v > 1) continue; const x = p.X[i] + u * ax, y = p.Y[i] + u * ay, e = Math.hypot(x - m.x, y - m.y); if (e < d) { d = e; b = { x, y, u: ((m.top === p ? i + u : j + v)) / NO }; } }
    return b;
  }
  function compte(c, o, t) {               // décharge : le compte à rebours reste loin des croisements
    let b = 0.5, d = -1; for (const u of [0.5, 0.42, 0.58, 0.33, 0.67, 0.25, 0.75]) { const p = pt(o, u), q = Math.min(50, ...g.marks.map(m => Math.hypot((m.vx ?? m.x) - p[0], (m.vy ?? m.y) - p[1])), ...g.cab.filter(a => a.on).flatMap(a => a.p.map(z => dist(z, p)))); if (q > d + 3) { d = q; b = u; } }
    if (o.bu === undefined) o.bu = b; o.bu += (b - o.bu) * 0.2; const [x, y] = pt(o, o.bu), z = Math.ceil(o.z), low = o.z < 5, r = low ? 17 + Math.abs(Math.sin(t * 9)) * 3 : 16;
    disc(c, x, y + 2.5, r, INK); disc(c, x, y, r, low ? '#ff3d55' : '#ffe14d'); c.strokeStyle = low ? '#ffffff' : INK; c.lineWidth = 3.5; c.lineCap = 'butt'; c.beginPath(); c.arc(x, y, r - 2, -TAU / 4, -TAU / 4 + TAU * o.z / g.T.L.elec); c.stroke(); label(c, z, x, y + 0.5, 14, low ? '#ffffff' : INK, null);
    c.strokeStyle = '#fff7b0'; c.lineWidth = 2.4; c.lineJoin = 'miter'; for (let i = 0; i < 2; i++) { const p = pt(o, (Math.floor(t * 8) * 0.37 + i * 0.5) % 0.9 + 0.05); if (dist(p, [x, y]) < 34) continue; c.beginPath(); for (let k = 0; k < 5; k++) c.lineTo(p[0] + (k - 2) * 6, p[1] - 12 + (k % 2 ? 6 : -5)); c.stroke(); }
  }
  function draw(c, t) {
    decor(c, t); poutre(c, t); perso(c, t); prises(c, t);
    const l = g.cab.filter(o => o.on), h = g.h?.c, tous = l.filter(o => o !== h).concat(h || []);
    for (const o of tous) { c.save(); c.translate(3, o === h ? 9 : 5); trace(c, o, 0, 1); c.lineWidth = 13; c.lineCap = 'round'; c.strokeStyle = 'rgba(20,10,46,.3)'; c.stroke(); c.restore(); }
    for (const o of tous) { if (o.hot > 0.05 || (g.coupable === o && g.pt % 0.4 < 0.22)) { trace(c, o, 0, 1); c.lineWidth = 20; c.strokeStyle = '#ffffff'; c.lineCap = 'round'; c.stroke(); } cable(c, o); }
    for (const m of g.marks) { const x = coupe(m); m.vx = x?.x ?? m.x; m.vy = x?.y ?? m.y; if (!x) continue; const d = 15 / lg(m.top), a = Math.max(0, x.u - d), b = Math.min(1, x.u + d); trace(c, m.top, a, b); c.lineCap = 'butt'; c.lineWidth = 21; c.strokeStyle = '#2b2340'; c.stroke(); cable(c, m.top, Math.max(0, a - 0.02), Math.min(1, b + 0.02)); }
    for (const o of tous) for (const e of [0, 1]) fiche(c, o, e, t);
    for (const m of g.marks) if (m.t) { c.globalAlpha = h && m.a !== h && m.b !== h ? 0.35 : 1; const serre = !m.f && g.marks.some(o => o !== m && Math.hypot(o.vx - m.vx, o.vy - m.vy) < 30), r = (m.f ? 23 : serre ? 9 : 14) * back(clamp(m.t, 0, 1)) + Math.sin(t * 4 + m.x) * 0.7; for (const [w, q] of [[6.5, INK], [3.2, '#ffffff']]) { c.lineWidth = w; c.strokeStyle = q; c.beginPath(); c.arc(m.vx, m.vy, Math.max(0.1, r), 0, TAU); c.stroke(); } c.globalAlpha = 1; }
    if (g.ph !== 'in') for (const o of l) if (o.k === 3) compte(c, o, t);
    if (h) fiche(c, h, g.h.e, t);
    for (const o of g.eat) { const q = o.c; q.vole = !!o.q; cable(c, q); for (const e of [0, 1]) if (dist(q.p[e], mouth()) > 14 && !(q.k === 1 && !e)) fiche(c, q, e, t); }
    if (g.eat.some(o => o.q && o.c.k !== 1)) { const m = mouth(); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(m[0], m[1], 9, 0.2, Math.PI - 0.2); c.stroke(); }
    if (g.guide && g.guide.c) trajet(c, g.guide, t, true); if (g.ph === 'temps' && g.conseil?.n) trajet(c, g.conseil, g.pt, false); bilan(c);
    const m = g.msg; if (m) { const k = m.t < 0.18 ? back(m.t / 0.18) : 1; c.globalAlpha = clamp((m.life - m.t) * 5, 0, 1); label(c, m.s, 200, 90, m.size * k); if (m.sub) label(c, m.sub, 200, 92 + m.size * 0.9, 17 * k, '#ffe08a'); c.globalAlpha = 1; }   // au-dessus d'Octave : jamais sur les prises
  }
  open(0); const premier = meilleur(); if (g.guide) g.guide = premier;
  // Un doigt posé dans le vide ne fait que pincer les cordes jusqu'au prochain toucher. Le doigt virtuel du clavier part toujours du même point : lui attrape la fiche qu'il survole.
  let clavier = false;
  return { g, update, draw, permis, premier, hint: [200, 2000],   // la main du socle balaie de côté : trajet() montre le vrai geste
    down(x, y) { if (g.ph !== 'jeu' || g.h) return; clavier = x === W / 2 && y === H * 0.6; if (!saisit(x, y, 42)) pince(x, y); },
    move(x, y) { if (g.ph !== 'jeu') return; if (g.h) suit(x, y); else if (!clavier || !saisit(x, y, 15)) pince(x, y); },
    up() { if (g.ph === 'jeu') lache(); }, cancel() { g.h = null; trie(); } };
}
