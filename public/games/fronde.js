// Fronde : Pépin tourne autour d'une planète, on tape pour le lâcher, la suivante le rattrape. Le Glouton monte et mange tout.
// Monde : x de 0 à 400, y vers le bas ; on grimpe vers les y négatifs, une rangée de planètes tous les 150 px.
import { W, TAU, clamp, lerp, back, nf, light, dark, mix, Fx, label, sprite } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#1b1035', PAS = 150, ZR = 14, N = 350, ORB = 26, HALO = 15, BORD = 13;    // hauteur de rangée, rangées par zone, orbite, marge de capture
// Réglages mesurés au robot (fronde-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
const P = { tan: 166, vol: 620, vite: 820, tot: 0.045, tard: 0.135, libre: 0.52, g: 950, h0: 28, h1: 1.25, h2: 0.016, h3: 0.34, sucre: 1.7 };
// Points : la hauteur paie peu, la capture ratée rien. Le détour (saut long, canapé, étoiles) paie bien plus que la cadence.
const PTS = { haut: 25, court: 8, long: 22, etoile: 14, canape: 150, brise: 30 };
const fois = m => '×' + String(m).replace('.', ',');
const mod = (v, n) => ((v % n) + n) % n, wrap = a => mod(a + Math.PI, TAU) - Math.PI;

// Un élément neuf par palier : biscuits (dès la rangée 8), cailloux en orbite, astéroïdes, planètes qui glissent (4), manèges (6), toupies (8).
// Chaque zone a exactement la même composition tous les jours : seuls l'ordre, les côtés et les écarts changent.
function monde(r) {
  const nodes = [], rocs = [], stars = [], rows = [];
  const planete = (x, y, z, i, petit = 0) => { const n = { k: 'p', x, y, r: Math.max(23, 35 - z * 1.7 - petit + r.range(-2.5, 2.5)), s: r() < 0.5 ? 1 : -1, i, vu: false, sucre: 0, look: 0, ph: r() * TAU, dx: 0, dy: 0, vx: 0, vy: 0, t0: -9 }; n.C = n.r + ORB + HALO; n.bx = x; n.by = y; n.tw = 1; nodes.push(n); return n; };
  for (let z = 0; z * ZR < N; z++) {
    const seul = r.shuffle(['c', 'c', 'c', 'c', 'c', 'g', 'd']), o = z * ZR < N - ZR ? [4] : [], y0 = -z * ZR * PAS;   // un canapé par zone, sur une rangée paire
    for (let j = 0; j < ZR; j++) {
      const i = z * ZR + j, y = y0 - j * PAS + (i ? r.range(-14, 14) : 0), row = rows[i] = [];
      if (i === 0) row.push(planete(200, 0, 0, 0));
      else if (o.includes(j)) { const c = { k: 'o', x: 200, y, C: 44, r: 30, i, vu: false, hit: -9 }; nodes.push(c); row.push(planete(68, y + r.range(-20, 20), z, i, 6), planete(332, y + r.range(-20, 20), z, i, 6)); rows[i].canape = c; }
      else if (j % 2 === 0) row.push(planete(r.range(82, 104), y, z, i), planete(r.range(296, 318), y - r.range(-12, 12), z, i));
      else { const k = o.includes(j - 1) || o.includes(j + 1) || i === 1 || o.includes(j - 5) ? 'c' : seul[j >> 1]; row.push(planete(k === 'c' ? r.range(182, 218) : k === 'g' ? r.range(100, 122) : r.range(278, 300), y, z, i)); }
    }
    const ici = nodes.filter(n => n.k === 'p' && n.i >= z * ZR + 1 && n.i < (z + 1) * ZR), duo = r.shuffle([0, 2, 6, 8, 12].map(j => rows[z * ZR + j]).filter(l => l.length > 1)), solo = r.shuffle([1, 3, 5, 7, 9, 11, 13].map(j => rows[z * ZR + j][0]));
    const m = j => rows[z * ZR + j];
    if (z >= 4) for (const j of [3, 7, 11]) m(j)[0].mob = 'glisse';
    if (z >= 6) for (const j of [8, 12]) { const y = (m(j)[0].y + m(j)[1].y) / 2, q = r() * TAU, v = r.pick([-1, 1]) * r.range(0.65, 0.8); m(j).forEach((n, i) => { n.mob = 'manege'; n.by = y; n.q = q + i * Math.PI; n.v = v; n.chef = !i; }); }
    if (z >= 8) for (const j of [1, 5, 9, 13]) m(j)[0].tw = 1.7;
    if (z === 0) r.pick(m(8)).sucre = P.sucre;
    if (z >= 1) { for (const l of duo.slice(0, 3)) r.pick(l).sucre = P.sucre; for (const n of solo.slice(0, z > 1 ? 2 : 1)) n.sucre = P.sucre; }
    if (z >= 2) for (const n of r.shuffle(ici.filter(n => !n.sucre && !n.mob && rows[n.i].canape === undefined)).slice(0, 4)) rocs.push({ p: n, a: r() * TAU, w: -n.s * r.range(1.5, 1.9), d: n.C + 13, r: 11, ko: 0 });
    if (z >= 3) for (const j of z >= 5 ? [1, 7, 10] : [1, 7]) { const y = y0 - (j + 0.5) * PAS, v = r.pick([-1, 1]) * r.range(52, 66), q = r() * 100; for (let k = 0; k < 4; k++) rocs.push({ y: y + r.range(-9, 9), a: q + k * 115 + r.range(-14, 14), v, r: r.range(10, 13), ko: 0 }); }
    const vals = r.shuffle([0, 1, 2, 3, 4, 5]); ici.forEach((n, q) => { n.look = vals[q % 6]; });
  }
  nodes[0].look = 1;
  // Étoiles : trois sur chaque grand saut possible (une rangée sautée), une colonne au-dessus de chaque canapé.
  const seg = (a, b, n, u0, u1) => { if (!a.mob && !b.mob) for (let q = 0; q < n; q++) { const u = lerp(u0, u1, n > 1 ? q / (n - 1) : 0.5); stars.push({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), ok: 0 }); } };
  for (let i = 0; i < N - 5; i++) {
    const c = rows[i].canape;
    if (c) { c.to = rows[i + 5][0]; seg(c, c.to, 9, 0.2, 0.88); }
    else if (i % 4 === 1 && ![-4, -3, -2, -1, 0, 1, 2].some(d => rows[i + d]?.canape)) seg(rows[i][0], rows[i + 2][0], 3, 0.42, 0.62);
    else if (i % 4 === 0 && rows[i].length > 1 && rows[i + 2].length > 1) { const q = r.int(0, 1); seg(rows[i][q], rows[i + 2][q], 3, 0.42, 0.62); }
  }
  const fond = { k: 'o', x: 200, y: 168, C: 60, r: 34, i: 0, vu: false, hit: -9, to: rows[2][0], fond: true }; nodes.push(fond);    // sous le départ : un premier lâcher vers le bas rebondit sur Octave
  return { nodes, rocs, stars, rows };
}

const ZONES = [['#1c2350', '#5b7dff'], ['#43215f', '#d264ff'], ['#0f4560', '#35e0c8'], ['#5a1f4a', '#ff7a6b'], ['#201a5c', '#4fc3ff']];
const NOMS = ['Petite couronne', 'Allée des biscuits', 'Rue des cailloux', 'Route des astéroïdes', 'Le grand large', 'Très loin de la maison', 'Le grand manège', 'Personne ne vient ici', 'Place des toupies', 'Beaucoup trop haut', 'Sérieusement ?', 'Le plafond de l’univers'];

export function create(env) {
  const { fx, snd, view } = env, { nodes, rocs, stars, rows } = monde(env.rng), w = new Fx();      // w : effets accrochés au monde
  const g = { phase: 'orbite', nodes, rocs, stars, on: nodes[0], a: 2.2, x: 0, y: 0, vx: 0, vy: 0, rad: nodes[0].r + ORB, ot: 0, ft: 0, t: 0, go: false, hy: 400, haut: 0, pts: 0, serie: 0, mult: 1, sauts: 0, parfaits: 0, rates: 0, longs: 0, etoiles: 0, canapes: 0, bandes: 0, chocs: 0, casses: 0, casse: 0, tours: 0, brise: 0, chaud: 0, top: 0, vies: 2, don: 0, w: 3.5 };
  // Seul le voisinage compte : listes courtes, refaites tous les 120 px.
  let ici = {}; const voisins = () => { ici = { y: g.y }; for (const [k, l] of [['n', nodes], ['r', rocs], ['s', stars]]) ici[k] = l.filter(q => Math.abs((q.p || q).y - g.y) < 950); };
  let msg = null, title = null, zone = 0;
  const say = (s, col = '#ffffff', size = 24) => { msg = { s, col, size, t: 0 }; };
  const allure = () => 1 + 0.35 * clamp(g.haut / 12000, 0, 1);                               // tout s'accélère un peu avec l'altitude
  const comete = () => g.chaud >= 8;                                                         // huit parfaits de suite ; un caillou brisé la consomme
  const total = () => env.score((g.haut - g.don) / PTS.haut + g.pts);
  const roc = (q, dt = 0) => q.p ? [q.p.x + Math.cos(q.a + q.w * dt) * q.d, q.p.y + Math.sin(q.a + q.w * dt) * q.d] : [mod(q.a + q.v * dt, 460) - 30, q.y];
  const libre = n => n.k === 'p' ? !n.casse && n.y < g.hy : n.hit < 0 && n.y < g.hy;

  // Première chose touchée en ligne droite depuis (x, y), avec les rebonds sur les cordes des bords.
  function trace(x, y, dx, dy, sauf, long = P.vol * allure() * P.libre + 40) {
    let bande = 0;
    for (let k = 0; k < 3 && long > 0; k++) {
      const mur = dx > 1e-6 ? (W - BORD - x) / dx : dx < -1e-6 ? (BORD - x) / dx : 1e9, L = Math.min(mur, long); let best = null, bt = L;
      for (const n of ici.n) {
        if (n === sauf || Math.abs(n.y - y) > long + 90 || !libre(n)) continue;
        const ex = n.x - x, ey = n.y - y, b = ex * dx + ey * dy, c = n.C * n.C - (ex * ex + ey * ey - b * b); if (c < 0 || b < 0) continue;
        const u = b - Math.sqrt(c); if (u < bt) { bt = Math.max(0, u); best = n; }
      }
      if (best) return { n: best, d: bt, bande };
      x += dx * L; y += dy * L; long -= L; dx = -dx; bande++;
    }
    return null;
  }
  // Retard (en secondes) sur l'instant où la tangente vise le centre de n ; négatif : trop tôt. Hors de portée : null.
  function retard(n) {
    const o = g.on, ex = n.x - o.x, ey = n.y - o.y, d = Math.hypot(ex, ey); if (d <= g.rad + 4 || d > P.vol * allure() * P.libre + 90) return null;
    return wrap(o.s * (g.a - Math.atan2(ey, ex)) + Math.acos(g.rad / d)) / g.w;
  }
  const neuf = n => n !== g.on && libre(n) && !n.vu;
  function lache() {
    const o = g.on, s = o.s; let ang = g.a + s * Math.PI / 2, cible = null, parf = false, e0 = 9;
    for (const n of ici.n) {                 // lâcher parfait : le centre d'une planète neuve est dans l'axe, ou l'était il y a un instant
      if (!neuf(n) || Math.abs(n.y - o.y) > 460) continue; const e = retard(n); if (e === null || e < -P.tot || e > P.tard || Math.abs(e - 0.02) > e0) continue;
      const a = g.a - s * e * g.w, h = trace(o.x + Math.cos(a) * g.rad, o.y + Math.sin(a) * g.rad, -Math.sin(a) * s, Math.cos(a) * s, o), q = Math.atan2(n.y - g.y, n.x - g.x);    // jugé depuis le point idéal, pas depuis le doigt en retard
      if (h?.n === n && !h.bande) { e0 = Math.abs(e - 0.02); ang = q; cible = n; parf = true; }
    }
    if (!parf) {                             // sinon on part droit ; si rien n'est en face, on pardonne un écart, large aux trois premiers sauts
      const large = g.sauts < 3 ? 2.4 : 0.5; let h = trace(g.x, g.y, Math.cos(ang), Math.sin(ang), o), best = h && libre(h.n) ? h : null;
      for (let q = 1; q <= 10 && !best; q++) for (const d of [-0.01 * q * large, q <= 6 ? 0.01 * q * large : 0]) { const b = ang + s * d * g.w, l = d && trace(g.x, g.y, Math.cos(b), Math.sin(b), o); if (l && !best) { best = l; ang = b + Math.sign(d) * s * 0.03; } }
      cible = best?.n || null;
    }
    const v = (parf ? P.vite : P.vol) * allure();
    Object.assign(g, { phase: 'vol', vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, ft: 0, from: o, x0: g.x, y0: g.y, parf, cible, tombe: P.libre, bande: 0, go: true });
    o.vx -= Math.cos(ang) * 150; o.vy -= Math.sin(ang) * 150; if (g.ot > TAU / g.w) { g.tours++; g.traine = g.t; }
    snd.noise(parf ? 0.34 : 0.22, { v: 0.12, f: 500, to: parf ? 3000 : 1700 }); snd.tone(parf ? 340 : 280, 0.2, { v: 0.09, to: parf ? 1050 : 620 }); env.vib(parf ? 16 : 8);
    w.burst(g.x, g.y, parf ? ['#ffe14d', '#ffffff'] : '#ffffff', parf ? 12 : 6, { sp: 170, g: 0, r: 4, life: 0.35 });
  }
  function attrape(n) {
    const d = g.from ? Math.hypot(n.x - g.from.x, n.y - g.from.y) : 0, v = Math.hypot(g.vx, g.vy) || 1, sale = g.tombe < 0;
    Object.assign(g, { phase: 'orbite', on: n, a: Math.atan2(g.y - n.y, g.x - n.x), rad: Math.hypot(g.x - n.x, g.y - n.y), rv: -v * 0.35, ot: 0, mal: '' }); n.vx += g.vx / v * 210; n.vy += g.vy / v * 210;
    snd.thud(0.12); g.sauts++;
    if (n.vu) { g.serie = g.chaud = 0; g.mult = 1; env.side('×1'); return; }
    n.vu = true; n.t0 = g.t; n.fa = g.a; const long = d > 235;
    if (g.parf) { serie(1); g.parfaits++; } else { if (g.from) g.mou = g.t; g.serie = sale ? 0 : Math.max(0, g.serie - 1); g.chaud = sale ? 0 : Math.max(0, g.chaud - 1); } if (sale) g.rates++;
    const feu = g.feu, plus = palier(); if (long) { g.longs++; g.loin = g.t; } if (g.bande) g.bandes++;
    if (g.parf) { gagne((long ? PTS.long : PTS.court) * g.mult + (g.bande ? 10 : 0), n.x, n.y - n.r - 14); snd.note(2 + Math.min(16, g.serie)); snd.note(4 + Math.min(16, g.serie), { at: 0.06 }); w.ring(n.x, n.y, '#ffe14d', n.r, n.C + 26, 0.42, 10); if (g.parfaits < 11 || plus) fx.freeze(0.03); env.vib(18); }
    else { snd.note(1); w.ring(n.x, n.y, '#ffffff', n.r, n.C, 0.3, 5); }
    if (g.dix) { say(`Série de ${g.dix} : +50`, '#ffe14d', 24); g.dix = 0; snd.good(); } else if (g.feu && !feu) { say('Comète !', '#ffe14d', 34); snd.good(); fx.shake(6); } else if (plus) return; else if (g.bande) say('Par la bande !', '#6be8ff'); else if (g.parf && g.parfaits < 4) say('Parfait !', '#ffe14d', 26); else if (long && g.parf && g.longs < 4) say('Grand saut !', '#ffffff');
  }
  const gagne = (p, x, y) => { g.pts += p; g.last = { x, y, s: '+' + p, t: 0, top: true }; };
  const serie = n => { const d = g.serie / 10 | 0; g.serie += n; if ((g.serie / 10 | 0) > d) { g.dix = (d + 1) * 10; g.pts += 50; } g.chaud += n; g.top = Math.max(g.top, g.serie); };
  // Multiplicateur : ×1, ×1,5, ×2 après 2 puis 8 parfaits. Chaque palier se voit sur Pépin et s'entend.
  function palier() {
    const m = g.mult; g.mult = g.serie >= 8 ? 2 : g.serie >= 2 ? 1.5 : 1; g.feu = comete(); if (g.feu) env.feat?.(); env.side(fois(g.mult)); if (g.mult <= m) return false;
    g.pal = 0; const k = g.mult * 2; snd.note(k + 6, { at: 0.12, v: 0.15 }); snd.note(k + 8, { at: 0.2, v: 0.15, d: 0.4 }); w.ring(g.x, g.y, TON(), 14, 66, 0.4, 8); return true;
  }
  const TON = () => ['#ffffff', '#6be8ff', '#ffe14d'][g.mult * 2 - 2];
  function rebond(c) {                       // le canapé d'Octave : un tremplin moelleux
    const n = c.to, d = Math.hypot(n.x - c.x, n.y - c.y); c.hit = g.t; c.vu = true; g.canapes++; g.loin = g.t; g.x = c.x; g.y = c.y - 24;
    Object.assign(g, { phase: 'bond', but: n, ft: 0, dur: d / 1050, x0: g.x, y0: g.y, from: null, go: true }); const p = g.parf; if (p) { serie(1); g.parfaits++; } gagne(c.fond ? 5 : p ? PTS.canape : 30, c.x + 78, c.y - 74);
    say('Pardon, Octave !', '#ffffff', 28); snd.tone(140, 0.35, { v: 0.2, to: 700 }); snd.noise(0.3, { v: 0.12, f: 400, to: 2400 }); [0, 2, 4, 7].forEach((q, i) => snd.note(q + 4, { at: 0.08 + i * 0.06 })); fx.shake(9); fx.freeze(0.07); env.vib([20, 20, 30]);
    w.burst(c.x, c.y - 20, ['#ffffff', '#ffe9a8', '#ffd36b'], 26, { sp: 320, up: 160, g: 500, r: 5, life: 0.9 });
  }
  // Avalé : les deux premières fois, Pépin est trop dur à mâcher, le Glouton le recrache.
  function avale() {
    g.serie = g.chaud = g.dix = 0; g.mult = 1; g.feu = false; env.side('×1');
    g.cause = g.mal === 'sucre' ? 'Un biscuit, ça casse vite.' : g.mal === 'choc' ? 'Laisse passer le caillou.' : g.phase !== 'orbite' ? 'Lâche quand les points visent.' : g.ot > TAU / g.w ? 'Ne fais pas un tour de trop.' : g.t - (g.traine ?? -9) < 6 ? 'Ne fais pas un tour de trop.' : g.t - (g.mou ?? -9) < 4 ? 'Vise le milieu, tu files plus vite.' : g.t - (g.loin ?? -9) > 3 ? 'Saute plus loin pour le semer.' : 'Affamé, il rattrape tout le monde.';
    (g.pertes ||= []).push(g.t); if (g.vies-- <= 0) return fini();
    Object.assign(g, { phase: 'avale', ft: 0, x0: g.x, y0: g.y }); g.gave = lerp(4, 1.5, clamp((g.dep || 0) / 60, 0, 1)); snd.tone(300, 0.3, { v: 0.16, to: 70 }); env.vib([20, 30, 40]); fx.shake(6);
  }
  function recrache() {
    const y = Math.min(g.hy, g.y0) - 330; let n = null; for (const q of nodes) if (q.k === 'p' && !q.casse && !q.sucre && q.y < y && (!n || q.y > n.y)) n = q;
    g.x = clamp(g.x0, 60, 340); g.y = g.hy + 10; g.burp = g.t; Object.assign(g, { phase: 'bond', but: n, ft: 0, dur: Math.hypot(n.x - g.x, n.y - g.y) / 900, x0: g.x, y0: g.y, from: null, parf: false, rot: true }); g.don += Math.max(0, -n.y - g.haut);
    say('Burp !', '#ffffff', 34); snd.tone(95, 0.45, { type: 'sawtooth', v: 0.14, to: 60 }); snd.noise(0.4, { v: 0.16, f: 260, to: 120 }); fx.shake(9); env.vib([30, 20, 50]);
    w.burst(g.x, g.hy, ['#b7f06b', '#ffffff', '#ff8a3c'], 26, { sp: 340, up: 260, g: 600, r: 6, life: 0.9 });
  }
  function fini() {
    if (g.phase === 'fin') return; Object.assign(g, { phase: 'fin', ft: 0, x0: g.x, y0: g.y }); total();
    g.bilan = g.top >= 8 ? `Meilleure série : ${nf(g.top)}` : `Terminus : ${NOMS[zone]}`;
    env.end(1.7); snd.tone(300, 0.6, { v: 0.16, to: 60 }); env.vib([30, 40, 60]); fx.shake(8);
    if (g.haut > 5000) snd.good();
  }
  // Glissades et manèges. Un lâcher parfait suit sa cible : on vise ce qu'on voit.
  function bouge(n) {
    const x = n.x, y = n.y;
    if (n.mob === 'glisse') n.x = clamp(n.bx, 105, 295) + Math.sin(g.t * 1.15 + n.ph) * 44; else { const a = n.q + g.t * n.v; n.x = 200 + Math.cos(a) * 108; n.y = n.by + Math.sin(a) * 40; }
    if (g.phase === 'vol' && g.parf && g.cible === n && g.tombe > 0 && Math.abs(n.x - x) < 9) { g.x += n.x - x; g.y += n.y - y; }
  }

  function update(dt) {
    w.update(dt); g.t += dt; if (Math.abs(g.y - ici.y) > 120) voisins(); if (msg && (msg.t += dt) > 1) msg = null; if (g.last && (g.last.t += dt) > 0.8) g.last = null; if (title && !msg && (title.t += dt) > 2) title = null;
    for (const q of rocs) q.a += (q.w || q.v) * dt;
    for (const n of ici.n) if (n.mob) bouge(n);
    for (const n of ici.n) if (n.vx || n.vy) { n.vx += (-n.dx * 260 - n.vx * 13) * dt; n.vy += (-n.dy * 260 - n.vy * 13) * dt; n.dx += n.vx * dt; n.dy += n.vy * dt; }
    if (g.phase === 'fin') { g.ft += dt; return; }
    if (g.phase === 'avale') { g.ft += dt; if (g.ft > 0.6) recrache(); return; }
    if (g.t > 4) g.go = true;
    if (g.go) {                              // le Glouton : lent d'abord, jamais semé, de plus en plus vite
      g.dep = (g.dep || 0) + dt; const t = g.dep; g.vh = P.h0 + P.h1 * t + P.h2 * t * t + P.h3 * Math.max(0, t - 40) ** 2; if (g.gave > 0) { g.gave -= dt; g.vh *= 0.15; } g.hy -= g.vh * dt; g.hy = Math.min(g.hy, -g.haut + lerp(340, 255, clamp((t - 8) / 30, 0, 1)));   // il se rapproche : sa gueule reste à l'écran
      const f = (t > 25) + (t > 45) + (t > 62); if (f > (g.faim || 0) && !msg) { g.faim = f; say(['Le Glouton a faim.', 'Il a très faim !', 'Il est affamé !'][f - 1], '#ff9ac4', 20 + f * 2); snd.tone(120 - f * 15, 0.7, { type: 'sawtooth', v: 0.1, to: 55 }); snd.noise(0.5, { v: 0.1, f: 200, to: 90 }); fx.shake(4); }
      g.danger = g.hy - g.y < 130;
    }
    if (g.phase === 'orbite') {
      const o = g.on; g.ot += dt; const R = o.r + ORB - 9 * clamp((g.ot - 1.3) / 2.4, 0, 1); g.rv = ((g.rv || 0) + (R - g.rad) * 420 * dt) * Math.exp(-dt * 26); g.rad += g.rv * dt; g.w = P.tan * allure() * o.tw / R; g.a += o.s * g.w * dt;
      g.x = o.x + o.dx + Math.cos(g.a) * g.rad; g.y = o.y + o.dy + Math.sin(g.a) * g.rad;
      if (o.sucre && (o.sucre -= dt) <= 0) {  // le biscuit casse : Pépin tombe
        o.casse = 1; g.casses++; const q = g.a + o.s * Math.PI / 2; Object.assign(g, { phase: 'vol', vx: Math.cos(q) * 150, vy: Math.sin(q) * 150, ft: 0, tombe: -1, mal: 'sucre', from: null, x0: g.x, y0: g.y, parf: false, cible: null, bande: 0 });
        say('Crac !', '#ffffff', 28); snd.noise(0.25, { v: 0.2, f: 900, to: 200 }); fx.shake(6); w.burst(o.x, o.y, ['#d99a4e', '#a8672a', '#5a2f16'], 24, { sp: 230, r: 7, g: 500, life: 0.8 }); env.vib(25);
      }
    } else if (g.phase === 'bond') {
      g.ft += dt; const u = Math.min(1, g.ft / g.dur), n = g.but, tx = n.x, ty = n.y + n.C * 0.9; g.x = lerp(g.x0, tx, u); g.y = lerp(g.y0, ty, u); g.vx = (tx - g.x0) / g.dur; g.vy = (ty - g.y0) / g.dur;
      if (u >= 1) { g.phase = 'vol'; g.tombe = 1; g.parf = false; if (!g.rot) serie(2); g.rot = false; g.bande = 0; g.x0 = g.x; g.y0 = g.y; attrape(n); }
    } else {
      g.ft += dt; g.tombe -= dt; if (g.tombe < 0) { g.vy += P.g * dt; g.vx *= 1 - 0.8 * dt; }
      g.x += g.vx * dt; g.y += g.vy * dt; if (g.vy > 620) g.vy = 620;
      if ((g.x < BORD && g.vx < 0) || (g.x > W - BORD && g.vx > 0)) { g.vx = -g.vx; g.bande = g.tombe > 0 ? 1 : 0; g.corde = { x: g.x < 200 ? 0 : 1, y: g.y, t: g.t }; snd.tone(190, 0.18, { v: 0.14, to: 420 }); env.vib(8); }
      for (const q of ici.r) {
        if (q.ko) continue; const [x, y] = roc(q); if (Math.abs(y - g.y) > 40) continue; const d = Math.hypot(g.x - x, g.y - y); if (d > q.r + 9) continue;
        q.ko = g.t; w.burst(x, y, ['#b9b3d9', '#8d86b8', '#ffffff'], 14, { sp: 220, r: 5 });
        if (comete()) { g.chaud = 2; g.feu = false; g.brise++; gagne(PTS.brise * g.mult, x, y - 16); snd.pop(12); snd.thud(0.25); fx.shake(6); say('Dans le tas !', '#ffe14d', 24); continue; }      // la comète s'use, pas la série
        const nx = (g.x - x) / (d || 1), ny = (g.y - y) / (d || 1); g.vx = nx * 170; g.vy = ny * 170; g.tombe = -1; g.parf = false; g.mal = 'choc'; g.serie = g.chaud = 0; g.mult = 1; env.side('×1'); g.chocs++; g.from = null; g.bobo = 0.7;
        say('Bonk !', '#ffffff', 28); snd.thud(0.3); snd.tone(620, 0.2, { v: 0.1, to: 260 }); fx.shake(7); fx.freeze(0.05); env.vib(30); break;
      }
      for (const n of ici.n) { if (Math.abs(n.y - g.y) > 90 || !libre(n) || (n === g.from && g.ft < 0.4) || (g.parf && g.tombe > 0 && n !== g.cible)) continue; if (Math.hypot(n.x - g.x, n.y - g.y) < n.C) { n.k === 'o' ? rebond(n) : attrape(n); break; } }
    }
    for (const n of ici.n) if (!n.mort && n.y + n.r > g.hy + 6) { n.mort = true; if (Math.abs(n.y - g.y) < 420) { g.miam = 1; w.burst(n.x, g.hy, ['#ff8a3c', '#ffffff', '#ff7ab8'], 9, { sp: 190, up: 120, r: 5 }); snd.noise(0.1, { v: 0.09, f: 320 }); snd.tone(120, 0.12, { v: 0.09, to: 70 }); } }
    g.bobo = Math.max(0, (g.bobo || 0) - dt); if (g.pal >= 0 && (g.pal += dt) > 0.7) g.pal = -1;
    if (g.phase !== 'orbite') for (const s of ici.s) if (!s.ok && Math.abs(s.y - g.y) < 30 && Math.hypot(s.x - g.x, s.y - g.y) < 29) { s.ok = g.t; g.etoiles++; g.pts += (g.parf || g.phase === 'bond' ? PTS.etoile : 3) * g.mult; g.ps = g.t - (g.pt || -9) < 0.5 ? (g.ps || 0) + 1 : 0; g.pt = g.t; snd.pop(6 + g.ps * 2); w.burst(s.x, s.y, ['#ffe14d', '#ffffff'], 6, { sp: 130, g: 0, r: 4, life: 0.4 }); }
    if (-g.y > g.haut) g.haut = -g.y; total();
    const z = Math.min(NOMS.length - 1, Math.floor((g.haut + 60) / (ZR * PAS))); if (z > zone) { zone = z; title = { z, t: 0 }; snd.note(5, { d: 0.4, v: 0.07 }); snd.note(7, { at: 0.1, d: 0.5, v: 0.07 }); }
    if (g.y + 8 > g.hy && g.phase !== 'bond') avale();
  }
  function down() { if (g.phase === 'orbite') { if (!g.go || g.ot > 0.03) { if (g.x === 0) place(); lache(); } } }
  const place = () => { g.x = g.on.x + Math.cos(g.a) * g.rad; g.y = g.on.y + Math.sin(g.a) * g.rad; g.w = P.tan / g.rad; };
  const n1 = rows[1][0], a0 = Math.atan2(n1.y, n1.x - 200) - g.on.s * Math.acos(g.rad / Math.hypot(n1.x - 200, n1.y)); g.a = a0;
  place(); voisins(); env.side('×1');
  for (const n of nodes) if (n.mob) bouge(n);
  Object.assign(g, { ici: () => ici, retard, neuf, roc, trace, comete, PTS });
  /* ---------- Dessin ---------- */
  const cam = { y: 0, a: 480 }, ov = (c, x, y, rx, ry, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), r, 0, TAU); c.fill(); };
  const line = (c, col, lw, ...p) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  let vise = null, S = null, trail = [], sky = ZONES[0][0], pt = 0;
  function pate(c, r, look) {               // une planète de rayon 40, lumière en haut à gauche
    const col = ['#ff7ab8', '#57cf6e', '#ffc53a', '#55c4ff', '#9a7dff', '#ff8646', '#dfa257'][look], D = dark(col, 0.2), L = light(col, 0.3);
    if (look === 2) { c.save(); c.rotate(-0.35); c.strokeStyle = dark('#ff9a5c', 0.15); c.lineWidth = 8; c.beginPath(); c.ellipse(0, 0, r * 1.42, r * 0.36, 0, Math.PI, TAU); c.stroke(); c.restore(); }
    ov(c, 0, 0, r, r, D); c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip(); ov(c, -r * 0.13, -r * 0.14, r * 0.95, r * 0.95, col);
    if (look === 0) { c.fillStyle = '#ffe0ad'; c.beginPath(); c.moveTo(-r, r); c.lineTo(-r, 6); for (let i = 0; i < 6; i++) c.quadraticCurveTo(-r + (i * 2 + 1) * r / 6, i % 2 ? -2 : 24, -r + (i + 1) * r / 3, 7); c.lineTo(r, r); c.fill(); for (let i = 0; i < 11; i++) { c.save(); c.translate(-26 + hash(i) * 52, -30 + hash(i + 30) * 30); c.rotate(hash(i + 60) * 3); c.fillStyle = ['#ffffff', '#ffe14d', '#6be8ff'][i % 3]; c.beginPath(); c.roundRect(-4, -1.5, 8, 3, 1.5); c.fill(); c.restore(); } }
    else if (look === 1) for (let i = -2; i < 3; i++) { c.strokeStyle = dark(col, 0.24); c.lineWidth = 7; c.beginPath(); c.moveTo(i * 5, -r); c.quadraticCurveTo(i * 25 + 5, -10, i * 21 - 5, 0); c.quadraticCurveTo(i * 25 + 5, 12, i * 5, r); c.stroke(); }
    else if (look === 2) { c.fillStyle = L; c.fillRect(-r, -23, r * 2, 9); c.fillStyle = dark(col, 0.13); c.fillRect(-r, 2, r * 2, 11); c.fillRect(-r, 21, r * 2, 6); }
    else if (look === 3) { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-r, -r); c.lineTo(-r, -12); for (let i = 0; i < 5; i++) c.quadraticCurveTo(-r + (i * 2 + 1) * r / 5, i % 2 ? -26 : -6, -r + (i + 1) * r * 0.4, -16); c.lineTo(r, -r); c.fill(); ov(c, 10, 12, 12, 5, light(col, 0.4)); ov(c, -16, 22, 9, 4, light(col, 0.4)); }
    else if (look === 4) for (const [x, y, q] of [[-12, -12, 10], [15, 4, 8], [-8, 20, 7], [12, -24, 5], [-28, 8, 4]]) { ov(c, x, y, q, q, dark(col, 0.26)); ov(c, x + 1.5, y + 2, q * 0.8, q * 0.8, dark(col, 0.12)); }
    else if (look === 5) { c.strokeStyle = light(col, 0.42); c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 26; i++) c.lineTo(4 + Math.cos(i * 0.4) * i * 1.05, 4 + Math.sin(i * 0.4) * i * 0.8); c.stroke(); }
    else { for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 7 + Math.sqrt(i) * 10; ov(c, Math.cos(a) * q, Math.sin(a) * q, 5.5, 4.6, '#5a2f16', a); ov(c, Math.cos(a) * q - 1.4, Math.sin(a) * q - 1.6, 2, 1.4, '#8a5230'); } }
    ov(c, -r * 0.48, -r * 0.55, r * 0.2, r * 0.12, light(col, 0.75), -0.7); c.restore();
    if (look === 6) for (let i = 0; i < 14; i++) ov(c, Math.cos(i * TAU / 14) * r, Math.sin(i * TAU / 14) * r, 5, 5, i > 7 && i < 13 ? col : D);
    if (look === 2) { c.save(); c.rotate(-0.35); c.strokeStyle = '#ff9a5c'; c.lineWidth = 8; c.beginPath(); c.ellipse(0, 0, r * 1.42, r * 0.36, 0, 0, Math.PI); c.stroke(); c.strokeStyle = '#ffd0a8'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(0, -1, r * 1.42, r * 0.36, 0, 0.3, Math.PI); c.stroke(); c.restore(); }
  }
  function caillou(c, v) {                  // dents, arêtes et sourcils : un danger se lit à sa forme
    const pts = q => { c.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9, r = (13 + hash(i + v * 20) * 6) * q; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); };
    c.fillStyle = INK; pts(1.2); c.fillStyle = '#8178ad'; pts(1); c.save(); c.translate(-2, -2.4); c.fillStyle = '#c3bce6'; pts(0.76); c.restore();
    for (const x of [-5, 5]) { ov(c, x, 1, 3.6, 3.9, '#ffffff'); ov(c, x + 0.3, 2, 1.7, 1.9, INK); line(c, INK, 2.8, x * 1.9, -5.5, x * 0.35, -1.8); } line(c, INK, 2, -3, 8, 0, 6.6, 3, 8);
  }
  const etoile = (c, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, q = i % 2 ? r * 0.5 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); };
  const prepare = () => { S = { p: [0, 1, 2, 3, 4, 5, 6].map(l => sprite(124, (c, h) => { c.translate(h, h); pate(c, 40, l); })), r: [0, 1, 2].map(v => sprite(48, (c, h) => { c.translate(h, h); caillou(c, v); })),
    e: sprite(32, (c, h) => { c.translate(h, h); c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = INK; etoile(c, 10); c.stroke(); c.fillStyle = '#ffd23f'; c.fill(); c.translate(-0.8, -1); c.fillStyle = '#fff3ae'; etoile(c, 5); c.fill(); }) }; };
  const pose = (c, s, x, y, k = 1, a = 0) => { const q = s.width / 3 * k; c.save(); c.translate(x, y); if (a) c.rotate(a); c.drawImage(s, -q / 2, -q / 2, q, q); c.restore(); };

  function fond(c, t) {
    const { x0, y0, x1, y1 } = view, wi = x1 - x0, h = y1 - y0, k = clamp((Math.max(0, -cam.y) / PAS / ZR) % 5, 0, 5), i = Math.floor(k) % 5, u = Math.round(clamp((k - Math.floor(k) - 0.86) / 0.14, 0, 1) * 24) / 24;
    sky = mix(ZONES[i][0], ZONES[(i + 1) % 5][0], u); const te = mix(ZONES[i][1], ZONES[(i + 1) % 5][1], u), ton = q => mix(sky, te, q); c.fillStyle = sky; c.fillRect(x0 - 20, y0 - 20, wi + 40, h + 40);
    const couche = (p, pas, f) => { const o = -cam.y * p, n0 = Math.floor((-o - 200) / pas); for (let n = n0; n * pas < h - o + 200; n++) f(y0 + n * pas + o, n); };
    couche(0.07, 300, (y, n) => { const x = x0 + hash(n + 3) * wi, r = 90 + hash(n + 9) * 80; ov(c, x, y, r, r, ton(0.1)); ov(c, x - r * 0.12, y - r * 0.14, r * 0.8, r * 0.8, ton(0.18)); if (n % 2) { c.strokeStyle = ton(0.26); c.lineWidth = 12; c.beginPath(); c.ellipse(x, y, r * 1.6, r * 0.36, -0.4, 0, Math.PI); c.stroke(); } });
    couche(0.13, 34, (y, n) => { const q = hash(n), x = x0 + hash(n + 50) * wi, r = 1 + q * 1.7, b = 0.35 + 0.3 * Math.sin(t * (1 + q * 2) + n); c.fillStyle = light(sky, Math.round((0.3 + b * 0.5) * 20) / 20); if (q > 0.8) { c.fillRect(x - 5, y - 0.8, 10, 1.6); c.fillRect(x - 0.8, y - 5, 1.6, 10); } else { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } });
    couche(0.3, 190, (y, n) => { const x = x0 + hash(n + 7) * wi, a = 60 + hash(n + 1) * 90; c.fillStyle = ton(0.15); c.beginPath(); c.roundRect(x - a, y, a * 2, 24, 12); c.roundRect(x - a * 0.4, y - 18, a * 1.7, 24, 12); c.fill(); });
    couche(0.55, 260, (y, n) => { const x = hash(n + 70) > 0.5 ? x0 + 14 : x1 - 14, a = t * 0.2 + n; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = ton(0.3); c.beginPath(); for (let q = 0; q < 7; q++) { const r = 11 + hash(n * 7 + q) * 13; c.lineTo(Math.cos(q * TAU / 7) * r, Math.sin(q * TAU / 7) * r); } c.fill(); c.restore(); });
    const v = g.phase === 'bond' ? 1 : g.phase === 'vol' ? clamp((-g.vy - 420) / 500, 0, 0.75) : 0;
    if (v > 0) for (let q = 0; q < 10; q++) { const x = x0 + hash(q + 5) * wi, y = y0 - 80 + mod(t * 1700 + hash(q + 20) * 1200, h + 160); line(c, `rgba(255,255,255,${(0.32 * v).toFixed(2)})`, 3, x, y, x, y + 70); }
  }
  function cordes(c, t) {
    for (const d of [0, 1]) {
      const x = d ? W - 3 : 3, k = g.corde?.x === d ? g.t - g.corde.t : 9, a = Math.exp(-k * 5) * Math.cos(k * 26) * 22 * (d ? 1 : -1), yy = g.corde?.y ?? 0, top = cam.y - cam.a + view.y0 - 20, bot = cam.y - cam.a + view.y1 + 20;
      for (const [col, lw] of [[INK, 7], ['#6be8ff', 3]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x, top); if (k < 1) { c.lineTo(x, yy - 75); c.quadraticCurveTo(x + a * 2, yy, x, yy + 75); } c.lineTo(x, bot); c.stroke(); }
      for (let y = Math.ceil(top / 100) * 100; y < bot; y += 100) { ov(c, x, y, 6.5, 6.5, INK); ov(c, x, y, 4, 4, '#ffffff'); }
    }
  }
  function decor(c, n, t) {                 // petites choses plantées sur la planète, qui tournent dans le sens de l'orbite
    for (let q = 0; q < 3; q++) {
      const a = n.ph + q * 2.1 + t * 0.55 * n.s; c.save(); c.rotate(a); c.translate(0, -n.r + 1); const k = (n.look + q) % 4;
      if (k === 0) { line(c, '#7a4a2a', 3, 0, 1, 0, -5); ov(c, 0, -9, 6, 6.5, '#2fae74'); ov(c, -1.6, -10.6, 2.6, 2.6, '#8ff0b4'); }
      else if (k === 1) { c.fillStyle = '#ffffff'; c.fillRect(-5, -8, 10, 9); c.fillStyle = '#ff5d73'; c.beginPath(); c.moveTo(-7.5, -7); c.lineTo(0, -14); c.lineTo(7.5, -7); c.fill(); c.fillStyle = INK; c.fillRect(-1.6, -5, 3.4, 6); }
      else if (k === 2) { c.fillStyle = '#fff3d6'; c.fillRect(-2.2, -7, 4.4, 8); c.fillStyle = '#ff5d73'; c.beginPath(); c.arc(0, -6, 6.5, Math.PI, TAU); c.fill(); ov(c, -2, -9, 1.4, 1.2, '#ffffff'); ov(c, 2.4, -8, 1.2, 1, '#ffffff'); }
      else { line(c, '#cfd6ee', 2, 0, 1, 0, -10); ov(c, 0, -11, 2.8, 2.8, Math.sin(t * 5 + q) > 0 ? '#ffe14d' : '#ff5d73'); }
      c.restore();
    }
  }
  function planete(c, n, t) {
    const ici = g.on === n && g.phase === 'orbite', x = n.x + n.dx, y = n.y + n.dy, R = n.r + ORB, sq = clamp(Math.hypot(n.dx, n.dy) / 90, 0, 0.16), an = Math.atan2(n.dy, n.dx);
    if (!n.vu || ici) {                     // orbite et sens de rotation ; une planète déjà visitée n'en a plus
      const hot = n === vise;
      ov(c, x, y, n.C, n.C, hot ? 'rgba(255,225,77,.2)' : 'rgba(255,255,255,.055)');
      c.strokeStyle = hot ? '#ffe14d' : ici ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.3)'; c.lineWidth = hot ? 5 : 2.4; c.setLineDash(hot ? [] : [3, 9]); c.lineCap = 'round'; c.lineDashOffset = -t * 22 * n.s; c.beginPath(); c.arc(x, y, ici ? g.rad : R, 0, TAU); c.stroke(); c.setLineDash([]);
      if (!ici) for (let q = 0; q < 3; q++) { const a = n.ph + q * TAU / 3 + t * 1.5 * n.s; c.save(); c.translate(x + Math.cos(a) * R, y + Math.sin(a) * R); c.rotate(a + n.s * Math.PI / 2); line(c, INK, 7, -4, -5.5, 3, 0, -4, 5.5); line(c, '#ffffff', 3.4, -4, -5.5, 3, 0, -4, 5.5); c.restore(); }
    }
    if (n.tw > 1) for (let q = 0; q < 3; q++) { const a = t * 7 * n.s + q * TAU / 3; for (const [col, lw] of [[INK, 8], ['#6be8ff', 4]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(x, y, n.r + 7, a, a + 0.9); c.stroke(); } }      // toupie
    const crac = n.sucre ? 1 - n.sucre / P.sucre : 0, tr = crac > 0.45 && ici ? Math.sin(t * 70) * 2.4 * crac : 0;
    c.save(); c.translate(x + tr, y); c.rotate(an); c.scale(1 - sq, 1 + sq); c.rotate(-an);
    if (!n.sucre && n.tw === 1) decor(c, n, t); if (n.tw > 1) c.rotate(t * 6 * n.s); const k = n.r / 40 * 124; c.drawImage(S.p[n.sucre ? 6 : n.look], -k / 2, -k / 2, k, k);
    if (crac > 0) { const u = clamp(crac * 1.3, 0, 1); for (let q = 0; q < 4; q++) { const a = q * 1.7 + 0.4, l = n.r * u; line(c, '#4a2410', 3.2, 0, 0, Math.cos(a + 0.35) * l * 0.4, Math.sin(a + 0.35) * l * 0.4, Math.cos(a - 0.1) * l * 0.7, Math.sin(a - 0.1) * l * 0.7, Math.cos(a + 0.1) * l, Math.sin(a + 0.1) * l); } }
    if (n.vu && n.t0 > 0) { const u = back(clamp((g.t - n.t0) / 0.25, 0, 1)); c.save(); c.rotate(n.fa + Math.PI / 2); c.translate(0, -n.r + 1); c.scale(u, u); line(c, INK, 5, 0, 1, 0, -17); line(c, '#ffffff', 2.4, 0, 1, 0, -17); c.fillStyle = INK; c.beginPath(); c.moveTo(-1, -20); c.lineTo(17, -14); c.lineTo(-1, -7); c.fill(); c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(1, -17); c.lineTo(12.5, -13.6); c.lineTo(1, -9.6); c.fill(); c.restore(); }
    c.restore();
  }
  function rail(c, n) {                      // ce qui bouge le montre : une barre pour les glissades, un manège pour les paires
    if (n.mob === 'glisse') { const x = clamp(n.bx, 105, 295), y = n.y; line(c, INK, 11, x - 44, y, x + 44, y); line(c, '#8f80c0', 5, x - 44, y, x + 44, y); for (const d of [-44, 44]) { ov(c, x + d, y, 8, 8, INK); ov(c, x + d, y, 5, 5, '#ffffff'); } return; }
    if (!n.chef) return;
    for (const [col, lw] of [[INK, 11], ['#ff7ab8', 5]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.ellipse(200, n.by, 108, 40, 0, 0, TAU); c.stroke(); }
  }
  function mat(c, y, t) {                    // le chapiteau au milieu du manège
    line(c, INK, 11, 200, y + 16, 200, y - 14); line(c, '#ffe9a8', 5, 200, y + 16, 200, y - 14); c.fillStyle = INK; c.beginPath(); c.moveTo(200, y - 39); c.lineTo(233, y - 11); c.lineTo(167, y - 11); c.fill();
    for (let q = 0; q < 6; q++) { c.fillStyle = q % 2 ? '#ffffff' : '#ff5d73'; c.beginPath(); c.moveTo(200, y - 34); c.lineTo(172 + q * 9.4, y - 14); c.lineTo(181.4 + q * 9.4, y - 14); c.fill(); ov(c, 176.7 + q * 9.4, y - 12, 4.7, 4, q % 2 ? '#ffffff' : '#ff5d73'); } ov(c, 200, y - 38, 4, 4, Math.sin(t * 6) > 0 ? '#ffe14d' : '#ff9d2e');
  }
  function canape(c, n, t) {
    const u = n.hit >= 0 ? g.t - n.hit : 0, on = n.hit < 0; if (u > 1.6) return;
    const x = n.x + (on ? 0 : u * 70), y = n.y + (on ? Math.sin(t * 1.7 + n.i) * 5 : (u < 0.16 ? Math.sin(u * 20) * 24 : u * u * 700 - 10));
    if (on && !n.fond) { const p = 0.5 + 0.5 * Math.sin(t * 4); line(c, INK, 9, n.x - 11, y - 66 - p * 5, n.x, y - 76 - p * 5, n.x + 11, y - 66 - p * 5); line(c, '#ffe14d', 4.5, n.x - 11, y - 66 - p * 5, n.x, y - 76 - p * 5, n.x + 11, y - 66 - p * 5); }
    c.save(); c.translate(x, y); c.rotate(on ? Math.sin(t * 1.1 + n.i) * 0.07 : u * 3.2 * clamp(u * 3, 0, 1)); const q = on ? 0 : Math.max(0, 0.3 - u) * 1.6; c.scale(1 + q * 0.5, 1 - q); const A = '#ff9d2e', D = dark(A, 0.32);
    c.fillStyle = INK; c.beginPath(); c.roundRect(-47, -29, 94, 55, 16); c.fill(); c.fillStyle = D; c.beginPath(); c.roundRect(-43, -25, 86, 47, 13); c.fill(); c.fillStyle = A; c.beginPath(); c.roundRect(-43, -25, 86, 34, 12); c.fill();
    c.save(); c.translate(-6, -10); c.scale(0.46, 0.46); octave(c, { t, mood: on ? 'content' : 'grogne', look: on ? clamp((g.x - n.x) / 90, -1, 1) : 1, arms: i => i < 3 ? [-34 - (i % 3) * 14, 26 + (i % 3) * 5] : [34 + (i % 3) * 16, (on ? 24 : -26) + (i % 3) * 6 + Math.sin(t * 9 + i) * (on ? 1 : 12)] }); c.restore();
    c.fillStyle = light(A, 0.22); c.beginPath(); c.roundRect(-42, 6, 40, 13, 6); c.roundRect(2, 6, 40, 13, 6); c.fill();
    for (const s of [-1, 1]) { c.fillStyle = D; c.beginPath(); c.roundRect(s * 42 - 9, -8, 18, 30, 8); c.fill(); c.fillStyle = light(A, 0.1); c.beginPath(); c.roundRect(s * 42 - 9, -9, 18, 22, 8); c.fill(); }
    if (on) { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(18, -8); c.lineTo(36, -8); c.lineTo(33, 8); c.lineTo(21, 8); c.fill(); c.fillStyle = '#ff5d73'; c.fillRect(23, -8, 3.4, 16); c.fillRect(29.5, -8, 3.4, 16); for (let q = 0; q < 5; q++) ov(c, 19 + q * 4, -9 - (q % 2) * 3, 3.4, 3.2, '#fff3c4'); }
    c.restore();
  }
  function glouton(c, t) {                  // une bouche large comme l'écran : lèvre rayée, dents, deux yeux sur tiges
    const y = g.hy, x0 = view.x0 - 20, x1 = view.x1 + 20, bot = cam.y + view.y1 - cam.a + 40, m = g.miam = Math.max(0, (g.miam || 0) - 0.03), fin = g.phase === 'fin' || g.phase === 'avale', re = g.t - (g.burp ?? -9);
    if (y - 70 > bot) return; const rim = x => y + Math.sin(x * 0.021 + t * 1.9) * 7 + Math.sin(x * 0.05 - t * 2.6) * 3 - (fin ? Math.exp(-(((x - g.x0) / 70) ** 2)) * 30 * clamp(g.ft * 5, 0, 1) : 0);
    const bande = (d, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x0, bot + 60); for (let x = x0; x <= x1 + 10; x += 14) c.lineTo(x, rim(x) + d); c.lineTo(x1, bot + 60); c.fill(); };
    for (const s of [-1, 1]) {              // yeux
      const ex = W / 2 + s * 118, ey = rim(ex) - (g.phase === 'fin' ? 20 : 34) + Math.sin(t * 3 + s) * 3, dx = clamp((g.x - ex) / 110, -1, 1), dy = clamp((g.y - ey) / 160, -1, 0.5);
      line(c, INK, 22, ex, y + 30, ex, ey); line(c, '#8a2be0', 14, ex, y + 30, ex, ey); ov(c, ex, ey, 25, 25, INK); ov(c, ex, ey, 21, 21, '#ffffff');
      if (fin || re < 0.8) { c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(ex, ey + 5, 11, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      else { ov(c, ex + dx * 9, ey + dy * 9, 9.5, 9.5, INK); ov(c, ex + dx * 9 - 3, ey + dy * 9 - 3.4, 3, 3, '#ffffff'); c.save(); c.beginPath(); c.arc(ex, ey, 25, 0, TAU); c.clip(); c.translate(ex, ey - 17); c.rotate(s * (g.danger ? 0.5 : 0.28 + (g.faim || 0) * 0.07)); c.fillStyle = INK; c.fillRect(-32, -14, 64, 17); c.fillStyle = '#8a2be0'; c.fillRect(-32, -14, 64, 13); c.restore(); }
    }
    const h = (fin ? 27 : 19 + (g.faim || 0) * 5) + Math.sin(t * 7) * 1.5 + m * 14; for (let i = Math.floor(x0 / 34); i * 34 < x1; i++) { const x = i * 34 + 17, q = rim(x) + 6, k = i % 2 ? 0.72 : 1; for (const [a, col] of [[4, INK], [0, i % 2 ? '#dfe3f7' : '#ffffff']]) { c.fillStyle = col; c.beginPath(); c.moveTo(x - 13 - a, q + 4); c.lineTo(x, q - h * k - a * 1.3); c.lineTo(x + 13 + a, q + 4); c.fill(); } }
    bande(-3, INK); bande(1, '#ff8a3c'); bande(11, '#ff3d8b'); bande(23, '#a02be0'); bande(37, '#5b1fa8'); bande(53, '#1a0b38');
    for (let q = 0; q < 9; q++) { const u = mod(t * 0.35 + hash(q), 1), x = lerp(x0, x1, hash(q + 9)) + Math.sin(u * 6 + q) * 14, yy = y + 70 + u * 150; ov(c, x, yy, 7 * (1 - u), 7 * (1 - u), '#8a2be0'); }
    if (fin && g.ft > 0.3) {                // Pépin dans le ventre, seul dans le noir
      const u = clamp((g.ft - 0.3) / 0.25, 0, 1), x = clamp(g.x0, 60, 340), yy = y + 50 + Math.sin(t * 2.2) * 4 - (1 - back(u)) * 60; ov(c, x, yy, 40 * u, 40 * u, '#3a1a78'); ov(c, x, yy, 31 * u, 31 * u, '#5b2bb0');
      c.save(); c.translate(x, yy); c.rotate(Math.sin(t * 1.5) * 0.25); c.scale(0.95, 0.95); pepin(c, { mood: g.phase === 'fin' ? 'ko' : 'peur', t, flap: g.phase === 'fin' ? 0 : 1 }); c.restore();
    }
    if (g.danger && g.phase === 'orbite' && !fin) { const u = 0.5 + 0.5 * Math.sin(t * 6), lx = g.x, ty = lerp(y + 8, g.y + 34, 0.35 + u * 0.3); for (const [col, lw] of [[INK, 28], ['#ff6f9f', 20]]) { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(lx * 0.7 + 60, y + 60); c.quadraticCurveTo(lx + Math.sin(t * 5) * 40, y + 10, lx, ty); c.stroke(); } bande(23, '#a02be0'); bande(37, '#5b1fa8'); bande(53, '#1a0b38'); }
  }
  function heros(c, t) {
    if (g.phase === 'avale' && g.ft > 0.32) return;
    const o = g.on; let r, k = 0.92, mood = g.bobo > 0 ? 'ko' : g.danger && g.phase === 'orbite' ? 'peur' : 'ok', flap = 0.35, e = 1, x = g.x, y = g.y;
    if (g.phase === 'orbite') {             // l'élastique de la fronde
      r = g.a + Math.PI / 2 + o.s * 0.45; const px = o.x + o.dx + Math.cos(g.a) * (o.r - 3), py = o.y + o.dy + Math.sin(g.a) * (o.r - 3), b = g.a - o.s * 0.35, qx = o.x + Math.cos(b) * (o.r + 14), qy = o.y + Math.sin(b) * (o.r + 14);
      for (const [col, lw] of [[INK, 6.5], ['#ffffff', 3]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(qx, qy, x, y); c.stroke(); }
      flap = 0.4 + Math.sin(t * 9) * 0.25; e = 1 + clamp(-(g.rv || 0) / 900, -0.15, 0.2);
    } else if (g.phase === 'fin' || g.phase === 'avale') { // spaghettifié : il s'étire et file entre les dents
      const u = clamp(g.ft / 0.32, 0, 1); if (u >= 1) return; r = Math.sin(t * 30) * 0.2; y = lerp(g.y0, g.hy + 60, u * u); x = g.x0; c.save(); c.translate(x, y); c.scale(0.8 * (1 - u * 0.5), 0.8 * (1 + u * 1.6)); pepin(c, { mood: 'peur', t, flap: 1 }); c.restore(); return;
    } else { r = Math.atan2(g.vy, g.vx) + Math.PI / 2; const v = Math.hypot(g.vx, g.vy); e = 1 + clamp(v / 4200, 0, 0.26); flap = 0.9; if (g.parf || g.phase === 'bond') mood = 'joie'; if (g.tombe < 0) { r = t * 9; mood = g.bobo > 0 ? 'ko' : 'peur'; e = 1; } }
    if (comete()) { const vx = g.phase === 'orbite' ? -Math.sin(g.a) * o.s : g.vx / 800, vy = g.phase === 'orbite' ? Math.cos(g.a) * o.s : g.vy / 800, n = Math.hypot(vx, vy) || 1; for (const [d, q, col] of [[26, 11, '#ff5d2e'], [17, 14, '#ff9d2e'], [8, 17, '#ffe14d']]) ov(c, x - vx / n * d + Math.sin(t * 40 + d) * 2, y - vy / n * d + Math.cos(t * 37 + d) * 2, q, q, col); }
    c.save(); c.translate(x, y); c.rotate(r); c.scale(k / Math.sqrt(e), k * e); pepin(c, { mood, t, flap }); c.restore();
    if (mood === 'ko') for (let q = 0; q < 3; q++) pose(c, S.e, x + Math.cos(t * 6 + q * 2.1) * 24, y - 22 + Math.sin(t * 6 + q * 2.1) * 7, 0.6);
  }
  function visee(c, t) {                    // la trajectoire des premiers instants : longue au début, courte ensuite
    if (g.phase !== 'orbite') return; const a = g.a + g.on.s * Math.PI / 2; let dx = Math.cos(a), dy = Math.sin(a), x = g.x, y = g.y; const long = P.vol * lerp(0.32, 0.13, clamp((g.sauts - 4) / 26, 0, 1)), h = trace(x, y, dx, dy, g.on), lim = Math.min(long, h && !h.bande ? h.d + 8 : 1e9);
    for (let d = 0; d < lim; d += 13) { x += dx * 13; y += dy * 13; if (x < BORD || x > W - BORD) { dx = -dx; x = clamp(x, BORD, W - BORD); } if (d < 13) continue; const q = 4.4 - d / long * 1.6; ov(c, x, y, q + 2, q + 2, INK); ov(c, x, y, q, q, '#ffffff'); }
  }

  function draw(c, t) {
    if (!S) prepare(); const dt = clamp(t - pt, 0, 0.05); pt = t; let vis = 480 + (view.y1 - 720) * 0.45, but = g.on.y;
    if (!g.go && g.t === 0) { g.a = a0 + Math.sin(t * 1.7) * 0.3; place(); }      // avant le premier toucher, Pépin se balance dans l'axe : on lâche ce qu'on voit
    if (g.phase === 'vol') but = Math.min(g.y - 30, lerp(g.y, g.cible ? g.cible.y : g.y, 0.55)); else if (g.phase === 'bond') but = g.y - 60; else if (g.phase === 'avale') but = g.y0 - 40;
    if (g.phase === 'fin') { vis = Math.max(view.y0 + 206, view.y1 - 560); but = g.hy; }      // la fiche de résultat couvre le bas : la gueule remonte
    cam.a = lerp(cam.a, vis, g.t ? 1 - Math.exp(-dt * 5) : 1); cam.y += (but - cam.y) * (1 - Math.exp(-dt * (g.phase === 'bond' ? 9 : 5.5)));
    fond(c, t); c.save(); c.translate(0, cam.a - cam.y); const haut = cam.y - cam.a + view.y0 - 90, bas = cam.y - cam.a + view.y1 + 90;
    vise = null; if (g.phase === 'orbite' && g.sauts < 8) { const b = g.a + g.on.s * Math.PI / 2, h = trace(g.x, g.y, Math.cos(b), Math.sin(b), g.on); if (h && !h.bande && neuf(h.n) && Math.abs(retard(h.n) ?? 9) < 0.11) vise = h.n; }     // les premiers sauts, la planète visée s'allume
    cordes(c, t); for (const s of ici.s) if (!s.ok && s.y > haut && s.y < bas && s.y < g.hy + 20) pose(c, S.e, s.x, s.y + Math.sin(t * 3 + s.x) * 2, 0.95 + Math.sin(t * 4 + s.y) * 0.07, Math.sin(t * 2 + s.y) * 0.2);
    for (const n of ici.n) if (n.mob && n.y > haut && n.y < bas) rail(c, n); for (const n of ici.n) if (n.chef && n.y > haut && n.y < bas) mat(c, n.by, t);
    for (const n of ici.n) if (n.y > haut && n.y < bas && !n.casse) n.k === 'o' ? canape(c, n, t) : planete(c, n, t);
    for (const q of ici.r) { if (q.ko) continue; const [x, y] = roc(q); if (y < haut || y > bas) continue; if (q.p) { c.strokeStyle = 'rgba(195,188,230,.28)'; c.lineWidth = 2; c.beginPath(); c.arc(q.p.x, q.p.y, q.d, 0, TAU); c.stroke(); } pose(c, S.r[(q.r * 10 | 0) % 3], x, y, q.r / 14, q.p ? Math.sin(t * 2 + q.d) * 0.25 : Math.sin(t * 2 + q.r) * 0.3); }
    visee(c, t);
    if (dt > 0) { trail.push(g.phase === 'vol' || g.phase === 'bond' ? { x: g.x, y: g.y, t, col: g.phase === 'bond' ? '#ffe14d' : TON() } : null); while (trail.length && (trail[0] === null || t - trail[0].t > 0.26)) trail.shift(); }
    for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; if (!a || !b) continue; const u = 1 - (t - b.t) / 0.26; line(c, mix(sky, b.col, Math.round(clamp(u, 0, 1) * 16) / 20), 3 + 15 * u, a.x, a.y, b.x, b.y); }
    heros(c, t); glouton(c, t); w.draw(c);
    if (g.last) { const u = g.last.t; c.globalAlpha = clamp((0.8 - u) / 0.25, 0, 1); label(c, g.last.s, clamp(g.last.x, 50, 350), g.last.y - 26 * u, (g.last.top ? 21 + g.mult * 2 : 17) * back(clamp(u / 0.14, 0, 1)), g.last.top ? '#ffe14d' : '#ffffff'); c.globalAlpha = 1; }
    if (g.pal >= 0) label(c, fois(g.mult), clamp(g.on.x, 60, 340), g.on.y + 76, 38 * back(clamp(g.pal / 0.18, 0, 1)) * (g.pal > 0.5 ? (0.7 - g.pal) / 0.2 : 1), TON());
    c.restore();
    c.fillStyle = 'rgba(27,16,53,.82)'; c.beginPath(); c.roundRect(view.x0 + 14, view.y0 + 75, 60, 30, 15); c.fill();
    for (let i = 0; i < 2; i++) { const u = i < g.vies; c.save(); c.translate(view.x0 + 30 + i * 27, view.y0 + 90); c.scale(0.62, 0.62); ov(c, 0, 0, 14, 14, u ? '#ffffff' : '#4b3d75'); ov(c, 1.4, 0.8, 10.6, 10.6, u ? INK : '#2c2150'); if (u) for (const x of [-3, 6]) ov(c, x, 0, 2, 3.1, '#ffffff'); else { line(c, '#8f80c0', 3, -4, -4, 5, 5); line(c, '#8f80c0', 3, 5, -4, -4, 5); } c.restore(); }
    const by = Math.min(view.y1 - 60, cam.a + 118);
    if (g.phase === 'fin') {
      if (g.ft > 0.35) {
        const u = back(clamp((g.ft - 0.35) / 0.25, 0, 1)), petit = view.y1 - view.y0 < 780, y = Math.max(view.y0 + (petit ? 88 : 98), view.y1 - 700); label(c, 'Gloups.', W / 2, y, (petit ? 30 : 42) * u);
        if (g.ft > 0.6) { c.fillStyle = 'rgba(27,16,53,.82)'; c.beginPath(); c.roundRect(28, y + (petit ? 20 : 28), 344, 52, 16); c.fill(); label(c, g.cause, W / 2, y + (petit ? 37 : 45), 15, '#ffffff', null); label(c, g.bilan, W / 2, y + (petit ? 57 : 65), 13, '#ffe14d', null); }
      }
    }
    else if (msg) { c.globalAlpha = clamp((1 - msg.t) / 0.25, 0, 1); label(c, msg.s, W / 2, by, msg.size * back(clamp(msg.t / 0.16, 0, 1)), msg.col); c.globalAlpha = 1; }
    else if (title) { const u = clamp(title.t / 0.25, 0, 1) * clamp((2 - title.t) / 0.3, 0, 1); c.globalAlpha = u; label(c, NOMS[title.z], W / 2, by + (1 - u) * 12, 21); c.globalAlpha = 1; }
  }
  return { update, draw, down, g, hint: [338, 535] };
}
