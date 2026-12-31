// Slalom géant : Pépin dévale la piste, chaque tape change de carre. Frôler le piquet donne de l'élan, manquer une porte en coûte.
// Tout est vitesse : l'avalanche accélère sans arrêt, et c'est elle qui arrête la partie. La distance fait le score.
// Monde : x en travers de la piste (0 à 400), y vers le bas de la montagne, 10 px = 1 m. La caméra ne suit que y.
import { W, TAU, clamp, lerp, back, light, dark, label, sprite, shadow } from '../core.js';
import { pepin, octave } from '../perso.js';

export const SY = 250, M = 10, BORD = 30;                       // hauteur de Pépin à l'écran, pixels par mètre, largeur du talus
// Réglages mesurés au robot (test/bots/slalom-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { om: 2.7, carre: 16, max: 0.9, v0: 280, v1: 580, relance: 0.9, use: 0.035, porte: 0.01, frole: 0.17, elan: 30, rate: 0.3, creux: -0.28, frein: 0.3, zone: 52, glace: 0.12, chute: 0.45, large: 122, etroit: 106, a0: 150, a1: 4.1, a2: 0.034, depart: 215, avance: 900 };

/* ---------- La glisse : pure, partagée par le jeu et les robots. e : { x, y, th, w, s, v, elan } ---------- */
export function glisse(e, dt, glaces = []) {
  const sur = glaces.some(q => e.y > q.y && e.y < q.y + q.h), but = e.s * P.om * clamp((P.max - e.s * e.th) / 0.35, 0, 1);
  e.glace = sur; e.w += (but * (sur ? P.glace : 1) - e.w) * (1 - Math.exp(-dt * (sur ? 30 : P.carre))); e.th = clamp(e.th + e.w * dt, -1.35, 1.35);
  const talus = e.x < BORD + 8 || e.x > W - BORD - 8, vt = lerp(P.v0, P.v1, e.elan) * (0.55 + 0.45 * Math.cos(e.th)) * (talus ? 0.5 : 1);
  e.v += (vt - e.v) * dt * (talus ? 5 : P.relance); e.elan = e.elan > 0 ? Math.max(0, e.elan - P.use * dt) : Math.min(0, e.elan + P.use * dt); e.talus = talus;
  e.x += e.v * Math.sin(e.th) * dt; e.y += e.v * Math.cos(e.th) * dt;
  if (e.x < BORD || e.x > W - BORD) { const d = e.x < BORD ? 1 : -1; e.x = clamp(e.x, BORD, W - BORD); e.th = d * 0.3; e.s = d; e.w = 0; e.v *= 0.7; return true; }   // le talus renvoie vers la piste
}
export const ecart = (p, x) => (x - p.x) * p.s;                 // distance au piquet qu'on contourne, positive du bon côté
export const passe = (p, x) => { const d = ecart(p, x); return d > -20 && d < p.l + 6; };
export const octX = (o, t) => o.x + Math.sin(t * 1.3 + o.f) * o.a;

/* ---------- La piste : tirée d'avance, par passages. On découvre, puis tout se resserre et se mélange ---------- */
function piste(r) {
  const portes = [], glaces = [], octs = []; let y = 370, s = r.pick([-1, 1]), n = 0;
  let genre = 'debut'; const porte = (cote, off, l, dy) => { s = cote; portes.push({ i: n++, genre, y, s, x: W / 2 + s * off, l, choc: 0 }); y += dy; };
  const u = () => clamp((n - 4) / 40, 0, 1), L = () => lerp(P.large, P.etroit, u()), D = () => lerp(275, 375, u()) + r.range(-28, 28), O = () => r.range(24, 42) + 12 * u();
  const alterne = k => { for (let i = 0; i < k; i++) porte(-s, O(), L(), D()); };
  const PASSAGES = {
    alterne: () => alterne(r.int(3, 4)),
    double: () => { alterne(1); porte(s, r.range(26, 52), L(), D() * 0.92); alterne(1); },                       // deux portes du même côté : le rythme casse
    grand: () => { porte(-s, r.range(44, 60), L() * 0.92, D() * 1.32); porte(-s, r.range(44, 60), L() * 0.92, D() * 1.25); },          // d'un bord à l'autre
    chicane: () => { porte(-s, r.range(24, 32), L(), lerp(195, 240, u())); porte(-s, r.range(24, 32), L(), lerp(195, 240, u())); porte(-s, r.range(24, 32), L(), D()); },   // trois portes serrées
    glace: () => { porte(-s, r.range(26, 42), L(), D() * 1.1); glaces.push({ y: y - 205, h: 104 + 40 * u() }); porte(-s, r.range(26, 46), L(), D()); },
    octave: () => { porte(-s, O(), L(), D() * 1.12); octs.push({ y0: y - 120, x: W / 2, a: r.range(48, 74), f: r.range(0, TAU), v: 0 }); porte(-s, O(), L(), D() * 1.12); },
  };
  for (let i = 0; i < 4; i++) porte(i ? -s : s, i ? r.range(24, 32) : 0, P.large + 26, 285);
  const intro = ['glace', 'octave', 'double', 'chicane', 'grand']; for (const k of intro) { genre = k; PASSAGES[k](); genre = 'alterne'; if (k !== 'octave') alterne(1); }
  while (n < 190) for (const k of r.shuffle([...intro, 'alterne', 'glace', 'double', 'octave'])) { genre = k; PASSAGES[k](); }
  return { portes, glaces, octs };
}

const NEIGE = '#efe8ff', OMBRE = '#cdbdf3', ENCRE = '#2a1660', ROUGE = '#e0284a', BLEU = '#2f6fe0', SAPIN = '#3a8f7a', GLACE = '#a9dcff';
export function create(env) {
  const { snd, fx, view, rng, pal, vib } = env, { portes, glaces, octs } = piste(rng);
  const g = { x: W / 2, y: 0, th: 0, w: 0, s: 0, v: 230, elan: 0, t: 0, av: -P.depart, portes, glaces, octs, i: 0, serie: 0, frolees: 0, ratees: 0, chutes: 0, tapes: 0, phase: 'jeu', glisse, octX, P };
  const d = { trace: [], neige: [], msg: null, joie: 0, choc: 0, gronde: 0, vire: 0, tour: 0, fin: 0, cam: 0, talus: false, vus: new Set() };
  const dire = (s, col = '#ffffff', size = 26, l = 0.9) => { d.msg = { s, col, size, t: 0, d: l }; };
  const ey = y => y - g.y + SY;
  env.side(Math.ceil(P.depart / M) + ' m');
  const poudre = (x, y, n, sp = 150, dx = 0) => { for (let i = 0; i < n && d.neige.length < 170; i++) { const a = Math.random() * TAU, q = sp * (0.3 + Math.random() * 0.7); d.neige.push({ x, y, vx: Math.cos(a) * q + dx, vy: Math.sin(a) * q * 0.6 - 40, r: 2.5 + Math.random() * 4.5, t: 0, l: 0.35 + Math.random() * 0.35 }); } };

  function porte(p) {                                            // Pépin croise la ligne d'une porte
    const e = ecart(p, g.x), X = clamp(p.x, 60, 340); g.i++; p.vu = true;
    if (passe(p, g.x)) {                                         // un peu trop dedans : le piquet se couche, ça passe sans élan
      const f = e < -8 ? 0 : clamp(1 - Math.max(0, e - 6) / P.zone, 0, 1); if (e < -8) { p.choc = 1.3; snd.thud(0.2); } g.elan = Math.min(1, g.elan + P.porte + P.frole * f); g.v += P.elan * (0.5 + f); p.ok = f > 0.62 ? 2 : 1;
      if (f > 0.62) {
        g.serie++; g.frolees++; p.choc = 1; d.joie = 0.5; snd.note(Math.min(g.serie, 14) + 3); snd.tone(1500, 0.07, { type: 'square', v: 0.03, to: 700 }); vib(12); fx.shake(2.5); fx.burst(p.x, SY - 16, ['#ffffff', p.s < 0 ? ROUGE : BLEU], 9, { sp: 200, r: 4 });
        fx.text(X, SY - 60, g.serie > 1 ? `Frôlé ×${g.serie}` : 'Frôlé !', pal.high, Math.min(18 + g.serie, 28), 0.7);
        if (g.serie % 5 === 0) { fx.ring(g.x, SY, '#ffffff', 14, 90, 0.45, 10); snd.good(); dire(g.serie > 9 ? 'Intouchable !' : 'Quelle trajectoire !', '#ffffff', 28); }
      } else { g.serie = 0; snd.pop(4 + (g.i % 4)); }
    } else {
      g.serie = 0; g.ratees++; g.elan = Math.max(P.creux, g.elan - P.rate); g.v *= P.frein; d.choc = 0.5; p.ok = -1; snd.bad(); vib(30); fx.shake(5); poudre(g.x, SY + 10, 16, 190); g.trop = (g.trop || 0) + (e > 0 ? 1 : -1);
      dire('Porte manquée !', '#ffffff', 26);
    }
  }
  function culbute(o) {
    g.chutes++; g.serie = 0; g.elan = Math.max(P.creux, g.elan - P.rate); g.v *= P.chute; o.ko = 0.01; d.tour = 1; d.choc = 0.9; snd.thud(0.5); snd.tone(420, 0.5, { type: 'triangle', v: 0.1, to: 120 }); fx.shake(11); fx.freeze(0.06); vib([25, 25, 40]); poudre(g.x, SY, 26, 260); dire('Priorité à la pieuvre !', '#ffffff', 21, 1.2);
  }
  function avale() {
    g.phase = 'fin'; g.fini = true; env.end(1.8); const n = g.i || 1; snd.thud(0.7); snd.noise(1.3, { v: 0.22, f: 500, to: 70, q: 0.5 }); fx.shake(18); fx.freeze(0.07); vib([40, 30, 70]);
    g.verdict = g.y > 26000 ? 'La montagne te salue !' : !g.tapes ? 'Tape pour tourner.' : g.ratees > n * 0.3 ? g.trop > 0 ? 'Tourne plus tôt.' : 'Passe du côté du fanion.' : g.chutes > 1 ? 'Laisse passer la pieuvre.' : g.frolees < n * 0.4 ? 'Frôle les piquets, ça accélère.' : 'Elle a fini par t’avoir !';
    if (g.y > 11000) snd.win();
  }
  function tape() {
    if (g.fini) return; g.tapes++; g.v *= 0.975; g.s = g.s ? -g.s : portes[0].s; d.vire = 1; snd.noise(0.13, { v: 0.07 + g.elan * 0.05, f: 1500, to: 3400 }); poudre(g.x - g.s * 10, SY + 16, 5, 110, -g.s * 130);
  }

  function update(dt) {
    if (g.fini) { d.fin += dt; g.av += (g.y + 420 - g.av) * dt * 1.6; anime(dt); return; }
    const y0 = g.y; g.t += dt;
    if (glisse(g, dt, glaces)) { snd.thud(0.25); fx.shake(4); poudre(g.x, SY + 8, 14, 180); g.serie = 0; g.bords = (g.bords || 0) + 1; }
    fx.shift(0, y0 - g.y);
    while (portes[g.i] && portes[g.i].y <= g.y) porte(portes[g.i]);
    for (const o of octs) {
      if (o.y0 > g.y + 700) break; if (o.y == null) { o.y = o.y0; o.t = 0; } o.t += dt; if (o.ko) { o.ko += dt; continue; } if (o.y < g.y - 500) continue; o.y += 78 * dt;
      const dx = octX(o, o.t) - g.x, dy = o.y - g.y; if (Math.abs(dy) < 28 && Math.abs(dx) < 40) { o.px = octX(o, o.t); culbute(o); }
      else if (!o.fr && dy < -26 && dy > -60) { o.fr = 1; if (Math.abs(dx) < 78) { g.elan = Math.min(1, g.elan + P.frole); snd.good(); fx.text(clamp(g.x, 70, 330), SY - 60, 'De justesse !', pal.high, 21, 0.8); } }
    }
    g.av = Math.max(g.av + (P.a0 + P.a1 * g.t + P.a2 * g.t * g.t) * Math.min(1, 0.3 + g.t / 9) * dt, g.y - P.avance); const lead = g.y - g.av;
    env.score(g.y / M); env.side(Math.max(0, Math.ceil(lead / M)) + ' m', lead < 230);
    if (lead < 12) { env.score(g.y / M); avale(); }
    if ((d.gronde -= dt) < 0) { d.gronde = 0.24; const u = clamp(1 - lead / 620, 0, 1); if (u > 0) snd.noise(0.34, { v: 0.015 + 0.09 * u * u, f: 130 + 90 * u, q: 0.6 }); if (lead < 170) fx.shake(2.2); }
    // Chaque élément neuf s'annonce une fois, juste avant d'arriver
    const an = (k, y, s) => { if (!d.vus.has(k) && y < g.y + 430) { d.vus.add(k); dire(s, '#ffffff', 26, 1.2); } }; if (glaces[0]) an('glace', glaces[0].y, 'Glace : tout droit !'); if (octs[0]) an('oct', octs[0].y0, 'Octave skie aussi !');
    anime(dt);
  }
  function anime(dt) {
    if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null; const dy = g.y - d.cam; d.cam = g.y;
    d.joie = Math.max(0, d.joie - dt); d.choc = Math.max(0, d.choc - dt); d.vire = Math.max(0, d.vire - dt * 5); d.tour = Math.max(0, d.tour - dt * 1.5);
    for (const p of portes) if (p.choc) p.choc = Math.max(0, p.choc - dt * 1.4);
    for (const q of d.neige) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt - dy; q.vx *= 1 - 3 * dt; } d.neige = d.neige.filter(q => q.t < q.l);
    if (g.fini) return;
    const l = d.trace.at(-1); if (!l || g.y - l[1] > 7 || Math.abs(g.x - l[0]) > 7) { d.trace.push([g.x, g.y, g.th]); if (d.trace.length > 70) d.trace.shift(); }
    if (Math.random() < Math.abs(g.w) * g.v * dt * 0.05 * (g.glace ? 0 : 1)) poudre(g.x - Math.sign(g.w) * 9, SY + 18, 1, 90, -Math.sign(g.w) * 120);
    if (g.talus && Math.random() < dt * 40) poudre(g.x, SY + 14, 2, 120);
  }

  /* ---------- Dessin ---------- */
  let SP = null; const im = (c, s, x, y, n) => c.drawImage(s, x - n / 2, y - n / 2, n, n), dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const alea = n => { const q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); };                                              // décor seulement
  function sapin(c, m, col) {
    c.fillStyle = 'rgba(42,22,96,.16)'; c.beginPath(); c.ellipse(m + 9, m + 38, 25, 9, 0, 0, TAU); c.fill(); c.fillStyle = '#7a4a34'; c.fillRect(m - 4, m + 24, 8, 15);
    for (const [y, l, h] of [[28, 25, 34], [10, 20, 30], [-6, 14, 27]]) { c.fillStyle = dark(col, 0.28); c.beginPath(); c.moveTo(m, m + y - h); c.lineTo(m + l, m + y); c.lineTo(m - l, m + y); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(m, m + y - h); c.lineTo(m + l * 0.35, m + y); c.lineTo(m - l, m + y); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(m, m + y - h); c.lineTo(m + l * 0.42, m + y - h * 0.56); c.lineTo(m, m + y - h * 0.44); c.lineTo(m - l * 0.42, m + y - h * 0.56); c.fill(); }
  }
  function sol(c) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0; c.fillStyle = NEIGE; c.fillRect(x0, y0, w, y1 - y0);
    // Vagues de la dameuse : elles donnent la vitesse
    c.strokeStyle = '#e2d7fb'; c.lineWidth = 5; for (let k = Math.floor((g.y - SY + y0) / 64); k * 64 < g.y - SY + y1 + 40; k++) { const y = ey(k * 64), a = alea(k) * 40; c.beginPath(); c.moveTo(BORD + 14, y); c.quadraticCurveTo(W / 2, y + 16 + a * 0.4, W - BORD - 14, y - 4); c.stroke(); }
    for (let k = Math.floor((g.y - SY + y0) / 46); k * 46 < g.y - SY + y1 + 20; k++) dot(c, 60 + alea(k + 0.3) * 280, ey(k * 46 + alea(k) * 30), 2 + alea(k + 0.7) * 2.5, '#ffffff');
    for (const q of glaces) { const y = ey(q.y); if (y > y1 || y + q.h < y0) continue; c.fillStyle = dark(GLACE, 0.18); c.beginPath(); c.roundRect(BORD + 4, y, W - 2 * BORD - 8, q.h + 5, 26); c.fill(); c.fillStyle = GLACE; c.beginPath(); c.roundRect(BORD + 4, y, W - 2 * BORD - 8, q.h, 26); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.lineCap = 'round'; for (let i = 0; i < 5; i++) { const x = 74 + i * 62 + alea(q.y + i) * 20, yy = y + 24 + alea(q.y - i) * (q.h - 66); c.beginPath(); c.moveTo(x, yy + 26); c.lineTo(x + 22, yy); c.stroke(); } }
  }
  function talus(c) {                                            // bords de piste et forêt
    const { x0, y0, x1, y1 } = view;
    for (const s of [-1, 1]) { const b = s < 0 ? BORD : W - BORD; c.fillStyle = OMBRE; c.beginPath(); c.moveTo(s < 0 ? x0 : x1, y0); for (let y = y0; y <= y1 + 20; y += 20) c.lineTo(b + 5 - s * 3 + Math.sin((y + g.y) * 0.021 + s) * 6, y); c.lineTo(s < 0 ? x0 : x1, y1 + 20); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(s < 0 ? x0 : x1, y0); for (let y = y0; y <= y1 + 20; y += 20) c.lineTo(b + s * 7 + Math.sin((y + g.y) * 0.021 + s) * 6, y); c.lineTo(s < 0 ? x0 : x1, y1 + 20); c.fill(); }
  }
  function trace(c) {
    if (d.trace.length < 2) return; c.strokeStyle = OMBRE; c.lineWidth = 3.4; c.lineCap = c.lineJoin = 'round';
    for (const q of [-1, 1]) { c.beginPath(); for (const [x, y, th] of d.trace) c.lineTo(x + q * 7 * Math.cos(th), ey(y) + 18 - q * 5 * Math.sin(th)); c.lineTo(g.x + q * 7 * Math.cos(g.th), SY + 18 - q * 5 * Math.sin(g.th)); c.stroke(); }
  }
  function piquet(c, x, y, col, h, plie) {
    c.fillStyle = 'rgba(42,22,96,.18)'; c.beginPath(); c.ellipse(x + 5, y + 2, 9, 4, 0, 0, TAU); c.fill(); c.save(); c.translate(x, y); c.rotate(plie); c.strokeStyle = dark(col, 0.3); c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(0.8, 0); c.lineTo(0.8, -h); c.stroke(); c.strokeStyle = col; c.lineWidth = 4.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h); c.stroke();
  }
  function dessinePorte(c, p, t) {                               // le fanion pointe vers le passage ; couleur et forme changent avec le côté
    const y = ey(p.y), col = p.ok === -1 ? '#8d83ad' : p.s < 0 ? ROUGE : BLEU, X = p.x + p.s * p.l, proche = !p.vu && p.i === g.i, plie = Math.sin(p.choc * 16) * p.choc * 0.75;
    c.strokeStyle = col; c.globalAlpha = proche ? 0.85 : 0.4; c.lineWidth = proche ? 5 : 4; c.setLineDash([9, 9]); c.beginPath(); c.moveTo(p.x + p.s * 8, y); c.lineTo(X, y); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    piquet(c, X, y, light(col, 0.35), 34, 0); c.restore();
    piquet(c, p.x, y, col, 62, plie); const f = Math.sin(t * 7 + p.i) * 3; c.fillStyle = dark(col, 0.28); c.beginPath(); c.moveTo(0, -61); c.lineTo(p.s * 42, -43 + f); c.lineTo(0, -25); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(0, -63); c.lineTo(p.s * 42, -46 + f); c.lineTo(0, -29); c.fill();
    c.fillStyle = '#ffffff'; if (p.s < 0) { c.beginPath(); c.arc(-12, -46 + f * 0.3, 5, 0, TAU); c.fill(); } else c.fillRect(6, -50.5 + f * 0.3, 11, 9); c.restore();
  }
  function dessineOct(c, o, t) {
    if (o.y == null) return; const x = o.ko ? o.px : octX(o, o.t), y = ey(o.y), r = o.ko ? Math.min(o.ko, 1.2) : 0; if (y > view.y1 + 80 || y < view.y0 - 80) return;
    shadow(c, x, y + 20, 34); c.save(); c.translate(x, y - Math.sin(Math.min(r, 0.8) / 0.8 * Math.PI) * 60); c.rotate(o.ko ? ease2(r / 1.2) * TAU * 2 : Math.cos(o.t * 1.3 + o.f) * 0.16); c.scale(0.7, 0.7);
    for (const s of [-1, 1]) for (const k of [0, 1]) { c.save(); c.translate(s * (18 + k * 24), 42 - k * 4); c.rotate(-s * 0.35); c.strokeStyle = dark('#ffd23f', 0.3); c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, 24); c.stroke(); c.strokeStyle = '#ffd23f'; c.lineWidth = 6; c.stroke(); c.restore(); }
    octave(c, { t, mood: o.ko ? 'grogne' : 'effort', look: clamp((g.x - x) / 90, -1, 1), arms: o.ko ? i => { const a = i * TAU / 6 + 0.5; return [Math.cos(a) * 58, Math.sin(a) * 48]; } : null });
    c.fillStyle = ROUGE; c.beginPath(); c.arc(0, -34, 25, Math.PI, TAU); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-28, -38, 56, 9, 4); c.fill(); dot(c, 0, -60, 7, '#ffffff'); c.restore();
  }
  const ease2 = u => 1 - (1 - clamp(u, 0, 1)) ** 2;
  function skieur(c, t) {
    const pench = clamp(g.w * 0.13, -0.5, 0.5), tour = d.tour > 0 ? d.tour * TAU : 0; shadow(c, g.x, SY + 18, 18);
    c.save(); c.translate(g.x, SY); for (const q of [-1, 1]) { c.save(); c.translate(q * 7 * Math.cos(g.th), 17 - q * 5 * Math.sin(g.th)); c.rotate(-g.th * 0.92); c.lineCap = 'round'; for (const [w, col, o] of [[7.5, dark('#ffd23f', 0.35), 1.6], [5.4, '#ffd23f', 0]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(0, -21 + o); c.lineTo(0, 25 + o); c.stroke(); } dot(c, 0, 25, 3.6, ROUGE); c.restore(); }
    c.rotate(tour - pench); c.scale(1.12, 1.12); c.translate(0, -5 + Math.abs(pench) * 5);
    for (const q of [-1, 1]) { c.strokeStyle = ENCRE; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(q * 18, 2); c.lineTo(q * (24 + d.vire * 5), 24 - d.vire * 8); c.stroke(); }
    c.fillStyle = ROUGE; c.beginPath(); const e = Math.sin(t * 13) * 4; c.moveTo(-9, 1); c.quadraticCurveTo(-16, -8, -14 - g.th * 16, -22 - g.elan * 12 + e); c.lineTo(-6 - g.th * 14, -20 - g.elan * 12 + e * 0.6); c.quadraticCurveTo(-6, -4, 6, 1); c.fill();                                       // l'écharpe flotte derrière lui
    pepin(c, { t, mood: d.choc > 0 ? 'ko' : d.joie > 0 ? 'joie' : g.y - g.av < 210 ? 'peur' : 'ok', flap: d.joie > 0 ? 0.8 : 0.15 + d.vire * 0.3 });
    c.fillStyle = ROUGE; c.beginPath(); c.roundRect(-10, 0, 20, 5.5, 2.7); c.fill(); c.restore();
  }
  function avalanche(c, t) {
    const y = ey(g.av), { x0, x1, y0 } = view; if (y < y0 - 90) return;
    c.fillStyle = OMBRE; c.fillRect(x0, y0 - 40, x1 - x0, Math.max(0, y - y0 + 20)); const n = 11, l = (x1 - x0) / (n - 1);
    for (const [dy, col, r, k] of [[16, dark(OMBRE, 0.12), 40, 0], [2, OMBRE, 42, 1], [-14, '#ffffff', 44, 2]]) { c.fillStyle = col; c.beginPath(); c.rect(x0, y0 - 40, x1 - x0, Math.max(0, y + dy - y0 + 38)); for (let i = 0; i < n; i++) { const X = x0 + i * l, q = r * (0.8 + 0.28 * Math.sin(t * (5 + k) + i * 2.3 + k)); c.moveTo(X + q, y + dy); c.arc(X, y + dy + Math.sin(t * 6 + i * 1.7) * 7, q, 0, TAU); } c.fill(); }
    c.fillStyle = NEIGE; for (let i = 0; i < 9; i++) { const X = x0 + alea(i) * (x1 - x0), Y = y - 60 - alea(i + 9) * 130 + Math.sin(t * 4 + i) * 9; c.beginPath(); c.arc(X, Y, 18 + alea(i + 4) * 16, 0, TAU); c.fill(); }
    for (let i = 0; i < 3; i++) { const X = 60 + i * 140 + Math.sin(t * 2 + i) * 14; c.save(); c.translate(X, y - 26 + Math.sin(t * 7 + i * 2) * 10); c.rotate(t * (i % 2 ? 2.6 : -2.1) + i); im(c, SP.sapin, 0, 0, 74); c.restore(); }
  }
  function draw(c, t) {
    SP ??= { sapin: sprite(96, (q, m) => sapin(q, m, SAPIN)), sapin2: sprite(96, (q, m) => sapin(q, m, '#5a78c8')) };
    const haut = g.y - SY + view.y0 - 90, bas = g.y - SY + view.y1 + 90, L = [];
    sol(c); trace(c); talus(c);
    for (const p of portes) if (p.y > haut && p.y < bas) L.push([p.y, () => dessinePorte(c, p, t)]);
    for (const o of octs) if (o.y != null && o.y > haut && o.y < bas) L.push([o.y + 20, () => dessineOct(c, o, t)]); if (!g.fini) L.push([g.y + 4, () => skieur(c, t)]);
    for (let k = Math.floor(haut / 74); k * 74 < bas; k++) for (const s of [-1, 1]) { const a = alea(k * 2 + s * 0.31), y = k * 74 + a * 40, e = Math.max(0, -view.x0), n = 1 + Math.floor(e / 60); for (let i = 0; i < n; i++) L.push([y - 40 + i * 9, () => im(c, a > 0.55 ? SP.sapin : SP.sapin2, (s < 0 ? 2 - i * 58 : W - 2 + i * 58) - s * -1 * a * 8, ey(y) - 40, 78 + a * 24)]); }
    L.sort((a, b) => a[0] - b[0]); for (const q of L) q[1]();
    for (const q of d.neige) { const u = q.t / q.l; dot(c, q.x, q.y, q.r * (1 - u * u) + 1.4, OMBRE); dot(c, q.x - 0.8, q.y - 1.2, q.r * (1 - u * u), '#ffffff'); }
    avalanche(c, t);
    if (g.fini) {                                                // Pépin en boule de neige, skis en l'air
      const u = back(clamp((d.fin - 0.25) / 0.35, 0, 1)); if (u > 0) { c.save(); c.translate(clamp(g.x, 90, 310), 430 + Math.sin(t * 3) * 4); c.rotate(Math.sin(t * 2.2) * 0.13); c.scale(u * 1.35, u * 1.35); for (const q of [-1, 1]) { c.strokeStyle = '#ffd23f'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(q * 14, 20); c.lineTo(q * 40, 72); c.stroke(); } dot(c, 4, 5, 44, dark(OMBRE, 0.1)); dot(c, 0, 0, 44, NEIGE); dot(c, -14, -16, 13, '#ffffff'); c.save(); c.translate(0, 8); pepin(c, { t, mood: 'ko', flap: 1 }); c.restore(); c.fillStyle = NEIGE; c.beginPath(); c.arc(0, 0, 44, 0.35, Math.PI - 0.35); c.fill(); c.restore(); }
      if (d.fin > 0.45) label(c, g.verdict, W / 2, 210, 18 * back(clamp((d.fin - 0.45) / 0.25, 0, 1)));
    } else if (d.msg) { const q = d.msg; c.globalAlpha = clamp((q.d - q.t) / 0.2, 0, 1); label(c, q.s, W / 2, 128, q.size * back(clamp(q.t / 0.18, 0, 1)), q.col); c.globalAlpha = 1; }
  }
  return { g, update, draw, down: tape, hint: [W / 2, 455] };
}
