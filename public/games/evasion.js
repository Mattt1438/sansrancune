// La grande évasion : Pépin a chipé la couronne d'Octave et détale dans les couloirs de la station. Trois voies, quatre gestes.
// Repère : z vers l'avant et h en hauteur, en mètres ; voies -1, 0, 1. Tout le parcours est tiré dans `create`, l'espacement se compte en secondes de course.
// Frôler paie : esquiver au dernier moment rapporte plus que se mettre à l'abri tôt.
import { TAU, clamp, lerp, ease, back, light, dark, mix, label } from '../core.js';
import { pepin, octave, dot, limb } from '../perso.js';

// Réglages mesurés au robot (test/bots/evasion-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { L: 1500, v0: 14, v1: 30, voie: 2.2, pas: 0.15, saut: 1.75, air: [0.7, 0.54], roule: [0.6, 0.48], rang: [1.32, 0.68], frole: 0.33, proche: [2.8, 5], invul: 1.2, freine: 0.5, haut: 1.9, plafond: 3.7, piece: 4, frolee: 12, fin: 250, paliers: [4, 10, 18] };
export const vit = z => lerp(P.v0, P.v1, clamp(z / P.L, 0, 1));
const LV = P.voie;

/* ---------- Le parcours ---------- */
// Obstacles : haie (sauter), poutre (rouler), bloc (changer de voie), wagon (long, on court dessus ; rampe : on y monte), caisse (lancée par Octave), roc (en apesanteur, niv 0 en bas, 1 au plafond).
function plan(r, sans) {
  const obs = [], pieces = [], zones = [], ajoute = (k, l, z, o = {}) => { if (!sans.includes(k)) obs.push({ k, l, z, z1: z + 0.5, ...o }); };
  const T = z => lerp(P.rang[0], P.rang[1], clamp(z / P.L, 0, 1)), file = (l, a, b, h = 0.7, h1 = h) => { const n = Math.floor((b - a) / (vit(a) * 0.085)); for (let i = 0; i < n; i++) pieces.push({ l, z: a + (b - a) * i / Math.max(1, n - 1), h: lerp(h, h1, i / Math.max(1, n - 1)) }); };
  const arche = (l, z) => { const v = vit(z), t = lerp(P.air[0], P.air[1], z / P.L); for (let i = -2; i <= 2; i++) pieces.push({ l, z: z + i * v * t * 0.17, h: 0.7 + 1.65 * (1 - (i * 0.34) ** 2) }); };
  let z = 34, p = 0; const voisin = l => l === 0 ? r.pick([-1, 1]) : r() < 0.75 ? 0 : l;
  // Un rang ordinaire : `p` est une voie qui passe toujours, à un geste de la précédente.
  function rang(genres, dur) {
    const v = vit(z), avant = p, q = r() < 0.62 ? voisin(p) : p, k = r.pick(genres); p = q;
    const ici = {}; for (const l of [-1, 0, 1]) { const x = r(); if (l === p) { if (dur > 0.75 && x < 0.55 || avant === p) ici[l] = k; } else ici[l] = x < 0.3 + dur * 0.35 ? 'bloc' : x < 0.86 ? r.pick(genres) : null; }
    if (avant !== p && !ici[avant]) ici[avant] = 'bloc'; for (const l of [-1, 0, 1]) if (ici[l]) ajoute(ici[l], l, z);
    // L'appât : les pièces filent droit sur l'obstacle, jusqu'à l'instant où il faut bouger.
    const L = v * T(z), x = r(); if (x < 0.55) file(avant, z - L * 0.72, z - v * 0.2); if (ici[p] === 'haie' && r() < 0.6) arche(p, z); else if (x > 0.8 && !ici[p]) file(p, z - v * 0.12, z + v * 0.3);
    z += L;
  }
  const couloir = (n, genres, dur) => { for (let i = 0; i < n; i++) rang(genres, dur); };
  // Wagonnets : une rampe mène sur les toits, pleins de pièces ; en bas, une voie reste libre, avec ses obstacles.
  function wagons(n) {
    const a = z; z += vit(z) * 0.5; const libre = p === 0 ? r.pick([-1, 1]) : p, toits = [-1, 0, 1].filter(l => l !== libre), riche = r.pick(toits), pauvre = toits.find(l => l !== riche); let q = z;
    for (let i = 0; i < n; i++) { const v = vit(z), l = v * 1.25; ajoute('wagon', riche, z, { z1: z + l, rampe: i === 0 }); file(riche, z + v * 0.1, z + l - v * 0.12, P.haut + 0.7); const g = v * 0.34; if (i < n - 1) for (let j = 0; j < 3; j++) pieces.push({ l: riche, z: z + l + g * (j + 0.5) / 3, h: P.haut + [1.7, 2.1, 1.8][j] }); if (i % 2 || n < 3) ajoute('wagon', pauvre, z + v * 0.2, { z1: z + l - v * 0.1 }); else { ajoute('bloc', pauvre, z + l * 0.3); ajoute('bloc', pauvre, z + l); } z += l + g; }
    for (q += vit(q) * 0.3; q < z - vit(z) * 0.3; q += vit(q) * T(q) * 1.02) { const k = r.pick(['haie', 'poutre']); ajoute(k, libre, q); if (r() < 0.35) file(libre, q - vit(q) * 0.45, q - vit(q) * 0.2); }
    zones.push({ k: 'wagon', a, b: z }); p = libre; z += vit(z) * 0.55;
  }
  // Octave passe devant : une caisse vise la voie où l'on court, l'autre est fixée d'avance.
  function lancers(n) {
    const a = z; z += vit(z) * 0.9; for (let i = 0; i < n; i++) { const v = vit(z), l = r.int(-1, 1); ajoute('caisse', 9, z, { vise: true }); ajoute('caisse', l, z + v * 0.02); const q = r.int(-1, 1); if (r() < 0.75) file(q, z - v * T(z) * 0.6, z - v * 0.16); if (i > n / 2 && l && r() < 0.6) ajoute('poutre', -l, z); z += v * T(z) * 1.04; }
    if (!sans.includes('caisse')) zones.push({ k: 'octave', a, b: z - vit(z) * 0.5 }); p = 0; z += vit(z) * 0.4;
  }
  // Apesanteur : six cases, on vole au sol ou au plafond.
  function flotte(n) {
    const a = z, zone = { k: 'flotte', a, b: 0 }; z += vit(z) * 1.1; let h = 0; if (p === undefined) p = 0;
    for (let i = 0; i < n; i++) { const v = vit(z), L = v * T(z) * 1.02, av = [p, h]; if (r() < 0.55) h = 1 - h; else p = voisin(p); const nb = 3 + (r() < 0.3 + i / n * 0.5 ? 1 : 0), autres = r.shuffle([[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].filter(c => !(c[0] === p && c[1] === h) && !(c[0] === av[0] && c[1] === av[1]))).slice(0, nb - 1);
      for (const [l, niv] of [av, ...autres]) ajoute('roc', l, z, { niv }); if (r() < 0.7) file(av[0], z - L * 0.7, z - v * 0.2, av[1] ? P.plafond + 0.7 : 0.8); z += L; }
    zone.b = z; if (!sans.includes('roc')) zones.push(zone); p = 0; z += vit(z) * 1;
  }
  couloir(4, ['haie'], 0.05); couloir(4, ['poutre', 'haie'], 0.35); wagons(3); const x = r() < 0.5;
  if (x) { lancers(7); couloir(3, ['poutre', 'haie'], 0.6); flotte(8); } else { flotte(7); couloir(3, ['poutre', 'haie'], 0.6); lancers(8); }
  couloir(5, ['poutre', 'haie'], 0.8); wagons(3); if (x) flotte(8); else lancers(8); couloir(4, ['poutre', 'haie'], 0.9); if (x) lancers(8); else flotte(8);
  while (z < P.L - 75) rang(['poutre', 'haie'], 1);
  const fin = P.L; const garde = l => l.filter(o => (o.z1 || o.z) < fin - 45).sort((a, b) => a.z - b.z); file(0, fin - 40, fin - 8);
  return { obs: garde(obs), pieces: [...garde(pieces), ...pieces.filter(q => q.z >= fin - 45 && q.z < fin - 6 && q.l === 0)].sort((a, b) => a.z - b.z), zones: zones.filter(q => q.a < fin - 60).map(q => ({ ...q, b: Math.min(q.b, fin - 40) })), fin };
}

export function create(env) {
  const { snd, fx, view, rng: r, pal, vib } = env, C = plan(r, env.sans || []);
  // phase : attente > course > fin. l : voie visée, x : position réelle (en voies), y : hauteur des pieds, proche : secondes pendant lesquelles un second choc est fatal.
  const g = { s: 0, phase: 'attente', C, z: 0, l: 0, av: 0, x: 0, y: 0, vy: 0, roule: 0, niv: 0, flotte: false, proche: 0, invul: 0, lent: 0, t: 0, tp: 0, prime: 0, pts: 0, suite: 0, frolees: 0, pieces: 0, chocs: 0, sauts: 0, fini: false, sauve: false, v: P.v0, cause: '', P };
  let io = 0, ip = 0, tampon = null, metres = -1; const u = () => clamp(g.z / P.L, 0, 1), air = () => lerp(P.air[0], P.air[1], u()), G = () => 8 * P.saut / air() ** 2;
  const d = { msg: null, vus: new Set(), pres: 0, foule: 0, penche: 0, ecrase: 0, lig: 0, gam: 0, tg: 0, camh: 0, camx: 0, trebuche: 0, fin: 0, mots: [], pas: 0, saut: 0, oct: 0, lance: 0 };
  const dire = (s, size = 25, l = 1.3) => { d.msg = { s, size, t: 0, d: l }; }, unefois = (k, f) => { if (!d.vus.has(k)) { d.vus.add(k); f(); } };
  const mult = () => 1 + P.paliers.filter(q => g.suite >= q).length, total = () => { const n = Math.floor(Math.min(g.z, C.fin)) + g.prime; if (n !== g.pts) { g.pts = n; env.score(n); } };
  const mot = (x, y, s, col, size = 18, l = 0.7) => { if (d.mots.length > 5) d.mots.shift(); d.mots.push({ x, y, s, col, size, l, t: 0 }); };
  const cote = () => { const m = Math.max(0, Math.ceil((C.fin - g.z) / 10) * 10); if (m !== metres || d.cp !== g.proche > 0) { metres = m; d.cp = g.proche > 0; env.side(m + ' m', g.proche > 0); } }; cote();
  const zone = k => C.zones.find(q => q.k === k && g.z > q.a - (k === 'octave' ? 0 : 0) && g.z < q.b);
  // Hauteur du sol sous une voie : toit d'un wagon, ou sa rampe.
  const sol = (l, z = g.z) => { for (let i = io; i < C.obs.length; i++) { const o = C.obs[i]; if (o.z - 5 > z) break; if (o.k !== 'wagon' || o.l !== l) continue; if (z >= o.z && z <= o.z1) return P.haut; if (o.rampe && z >= o.z - 4.5 && z < o.z) return P.haut * (z - o.z + 4.5) / 4.5; } return 0; };
  const lc = () => clamp(Math.round(g.x), -1, 1), ausol = () => !g.flotte && g.y <= sol(lc()) + 0.02;

  function choc(o, cote = 0) {
    if (g.invul > 0 || g.fini) return false; g.chocs++; g.suite = 0; if (o) { o.casse = g.t; o.cote = Math.sign(o.l - g.x) || 1; } const [x, y] = ecran(); g.cause = o?.k || 'wagon';
    fx.shake(12); vib([30, 20, 50]); snd.thud(0.4); snd.bad(); fx.burst(x + cote * 24, y - 34, [COUL[o?.k] || '#ffffff', '#ffffff', '#ffe45c'], 18, { sp: 260, r: 6, up: 80 });
    if (g.proche > 0) return finit(false), true; g.proche = lerp(P.proche[0], P.proche[1], clamp(g.z / 500, 0, 1)); g.invul = P.invul; g.lent = 1; d.trebuche = 0.7; fx.freeze(0.07); unefois('proche', () => dire('Octave te talonne !', 26, 1.5)); return true;
  }
  function finit(ok) {
    if (g.fini) return; g.fini = true; g.sauve = ok; g.phase = 'fin'; g.tp = 0; d.msg = null; if (ok) { g.prime += P.fin; } total(); const [x, y] = ecran();
    g.verdict = ok ? g.suite >= 18 ? 'Évasion parfaite !' : 'La couronne est à toi !' : { haie: 'Saute les barrières.', poutre: 'Roule sous les poutres.', bloc: 'Change de voie plus tôt.', wagon: 'Prends la rampe du wagon.', caisse: 'Bouge quand la cible t’éclaire.', roc: 'Haut, bas : change d’étage.' }[g.cause] || 'Attrapé !';
    if (ok) { snd.win(); fx.burst(x, y - 60, ['#ffe45c', '#ffffff', '#ff7a1a'], 26, { sp: 300, r: 6, up: 140 }); vib(40); } else { if (g.z > 700) snd.win(); snd.tone(300, 0.5, { type: 'triangle', v: 0.12, to: 90 }); fx.freeze(0.1); } env.end(1.6);
  }
  /* ---------- Les gestes ---------- */
  const calme = () => g.phase === 'course' && d.trebuche < 0.45;
  function geste(q) {
    if (g.phase !== 'course') return; g.gestes = (g.gestes || 0) + 1;
    if (q === 'g' || q === 'd') { const l = clamp(g.l + (q === 'd' ? 1 : -1), -1, 1); if (l === g.l) { d.penche = (q === 'd' ? 1 : -1) * 0.5; snd.tone(180, 0.06, { v: 0.05 }); return; } g.av = lc(); g.l = l; snd.noise(0.09, { v: 0.05, f: 900, to: 1700 }); return; }
    if (g.flotte) { const n = q === 'h' ? 1 : 0; if (n !== g.niv) { g.niv = n; snd.tone(n ? 320 : 620, 0.2, { v: 0.09, to: n ? 620 : 300 }); } return; }
    if (q === 'h') { if (ausol()) saute(); else tampon = { q, t: g.t }; } else { if (!ausol()) { g.vy = -16; tampon = { q, t: g.t }; } else roule(); }
  }
  function saute() { g.vy = 4 * P.saut / air(); g.y += 0.03; g.roule = 0; g.sauts++; snd.tone(330, 0.18, { type: 'triangle', v: 0.1, to: 700 }); d.ecrase = -0.2; }
  function roule() { g.roule = lerp(P.roule[0], P.roule[1], u()); snd.noise(0.16, { v: 0.07, f: 700, to: 300 }); }
  /* ---------- Une image de simulation ---------- */
  // Est-ce que, sans rien faire de plus, on va percuter o ? Sert à savoir si l'esquive s'est jouée au dernier moment.
  function menace(o, dt) {
    if (o.l !== g.l) return false; if (o.k === 'bloc') return true; if (o.k === 'roc') return o.niv === g.niv; if (o.k === 'wagon') return !o.rampe && g.y < 1.4;
    if (o.k === 'poutre') return !(g.roule > dt); const y = Math.max(0, g.y + g.vy * dt - G() * dt * dt / 2); return y < 0.6;
  }
  const touche = o => {                                            // au moment où l'obstacle est à notre hauteur
    if (Math.abs(g.x - o.l) > 0.42) return false; if (o.k === 'haie' || o.k === 'caisse') return g.y < 0.62; if (o.k === 'poutre') return !(g.roule > 0) && g.y < 2.4; if (o.k === 'roc') return Math.abs(g.y - o.niv * P.plafond) < 1.3; if (o.k === 'wagon') return !o.rampe && g.y < P.haut - 0.5; return g.y < 1.5;
  };
  function passe(o) {
    if (o.k === 'wagon' && o.rampe) return; const dt = g.t - (o.tm ?? -9); if (o.casse || dt > P.frole || g.invul > 0) return;
    g.suite++; g.frolees++; const m = mult(), n = P.frolee * m, [x, y] = ecran(); g.prime += n; snd.note(3 + Math.min(g.suite, 22), { v: 0.13 }); vib(9); fx.ring(x, y - 30, '#ffffff', 14, 40 + m * 6, 0.3, 5); mot(clamp(x + (g.x > 0 ? -72 : 72), 60, 340), y - 62, (dt < 0.2 ? 'Rasé ! +' : 'Frôlé +') + n, m > 1 ? '#ffe45c' : '#ffffff', 16 + m * 1.5);
    if (P.paliers.includes(g.suite)) { d.saut = 0.35; snd.good(); }
  }
  function update(dt) {
    g.t += dt; g.tp += dt; anime(dt); if (g.phase === 'attente') { if (g.t > 4) pars(); return; }
    if (g.phase === 'fin') { if (g.sauve) { g.z += g.v * dt * Math.max(0, 1 - g.tp * 0.8); g.x += (0 - g.x) * dt * 8; g.y += (Math.max(0, 2.2 * Math.sin(Math.min(1, g.tp * 1.5) * Math.PI)) - g.y) * dt * 20; } else g.z += g.v * dt * Math.max(0, 0.5 - g.tp); return; }
    g.lent = Math.max(0, g.lent - dt / 1.1); g.v = vit(g.z) * (1 - g.lent * (1 - P.freine)); g.z += g.v * dt; g.invul = Math.max(0, g.invul - dt); if (g.proche > 0 && (g.proche -= dt) <= 0) { g.proche = 0; snd.tone(400, 0.2, { v: 0.05, to: 600 }); }
    // Voie : un pas de côté bref. Contre un wagon, on rebondit d'où l'on vient.
    const avant = lc(), pas = dt / P.pas; g.x += clamp(g.l - g.x, -pas, pas); const l = lc(); if (l !== avant && !g.flotte && sol(l) > g.y + 0.95) { if (g.invul > 0) g.y = sol(l); else { const q = C.obs.find(o => o.k === 'wagon' && o.l === l && g.z <= o.z1 && g.z > o.z - 5); g.x = avant; g.l = avant; if (choc(null, Math.sign(l - avant))) { g.cause = 'wagon'; if (q) q.tm = -9; } if (g.fini) return; } }
    // Hauteur
    const F = C.zones.find(q => q.k === 'flotte' && g.z > q.a && g.z < q.b), dedans = !!F; if (dedans !== g.flotte) { g.flotte = dedans; g.niv = dedans && g.y > 2 ? 1 : 0; g.vy = 0; g.roule = 0; tampon = null; if (dedans) { snd.tone(200, 0.6, { v: 0.1, to: 900 }); dire('Apesanteur ! Haut, bas', 25, 1.6); } else snd.tone(900, 0.5, { v: 0.08, to: 200 }); }
    if (g.flotte) { const but = g.niv * P.plafond; g.y += clamp(but - g.y, -dt * P.plafond / 0.17, dt * P.plafond / 0.17); }
    else { const h = sol(lc()); g.vy -= G() * dt; g.y += g.vy * dt; if (g.y <= h) { if (g.vy < -5) { d.ecrase = 0.22; snd.tap(); } g.y = h; g.vy = 0; if (tampon && g.t - tampon.t < (tampon.q === 'b' ? 0.5 : 0.16)) { const q = tampon.q; tampon = null; q === 'h' ? saute() : roule(); } } }
    if (g.roule > 0) g.roule = Math.max(0, g.roule - dt);
    // Obstacles
    while (io < C.obs.length && C.obs[io].z1 < g.z - 8) io++;
    for (let i = io; i < C.obs.length; i++) {
      const o = C.obs[i], q = (o.z - g.z) / g.v; if (q > 1.6) break; if (o.vise && o.l === 9 && q < 1.3) { o.l = g.l; o.pose = true; } if (o.k === 'caisse' && !o.vu && q < 1.3) { o.vu = true; d.lance = 0.3; snd.tone(500, 0.3, { v: 0.05, to: 250 }); }
      if (o.passe) continue; if (q > 0) { if (menace(o, q)) o.tm = g.t; } if (!o.casse && Math.abs(o.z + 0.25 - g.z) < 0.55 && touche(o)) { if (choc(o) && o.k === 'wagon') { g.y = P.haut; g.vy = 0; } if (g.fini) return; if (g.invul > 0) o.casse ||= g.t; }
      if (g.z > o.z + 0.8) { o.passe = true; passe(o); }
      if (q < 1.5 && q > 0.4) { if (o.k === 'haie') unefois('haie', () => dire('Vers le haut : saute !', 25, 1.4)); if (o.k === 'poutre') unefois('poutre', () => dire('Vers le bas : roule !', 25, 1.4)); if (o.k === 'wagon' && o.rampe) unefois('wagon', () => dire('Monte sur les wagons !', 25, 1.4)); }
    }
    // Pièces
    while (ip < C.pieces.length && C.pieces[ip].z < g.z - 1) ip++;
    for (let i = ip; i < C.pieces.length && C.pieces[i].z < g.z + 0.9; i++) { const q = C.pieces[i]; if (q.pris || Math.abs(q.l - g.x) > 0.5 || Math.abs(g.y + (g.roule > 0 ? 0.4 : 0.75) - q.h) > 1.05) continue; q.pris = true; g.pieces++; g.prime += P.piece * mult(); d.gam = g.t - d.tg < 0.35 ? d.gam + 1 : 0; d.tg = g.t; snd.pop(5 + Math.min(d.gam, 16)); const [x, y] = ecran(); fx.burst(x, y - 34, ['#ffe45c', '#ffffff'], 3, { sp: 120, r: 3, life: 0.35 }); }
    total(); cote(); if (zone('octave')) unefois('octave', () => dire('Il lance des caisses !', 25, 1.5)); if (g.z >= C.fin) finit(true);
  }
  function pars() { if (g.phase !== 'attente') return; g.s++; g.phase = 'course'; g.tp = 0; snd.tone(300, 0.3, { type: 'triangle', v: 0.1, to: 800 }); dire('Glisse pour changer de voie !', 24, 1.6); }
  function anime(dt) {
    if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null; for (const m of d.mots) m.t += dt; d.mots = d.mots.filter(m => m.t < m.l); d.ecrase *= Math.exp(-dt * 11); d.trebuche = Math.max(0, d.trebuche - dt); d.saut = Math.max(0, d.saut - dt); d.lance = Math.max(0, d.lance - dt); if (g.fini) d.fin += dt;
    const k = 1 - Math.exp(-dt * 7); d.penche += ((g.l - g.x) * 0.9 - d.penche) * k * 1.6; d.pres += ((g.fini && !g.sauve ? 1.5 : g.proche > 0 ? 1 : 0) - d.pres) * (1 - Math.exp(-dt * (g.proche > 0 || g.fini ? 6 : 2))); d.camx += (g.x * LV * 0.62 - d.camx) * k; d.camh += ((g.flotte ? g.y * 0.42 : sol(lc()) * 0.75) - d.camh) * k * 0.7;
    d.oct += ((zone('octave') ? 1 : 0) - d.oct) * (1 - Math.exp(-dt * 2.6)); const av = d.pas; d.pas += g.phase === 'course' ? dt * (2.1 + g.v * 0.045) : 0; if (Math.floor(d.pas * 2) !== Math.floor(av * 2) && ausol() && !g.roule) snd.noise(0.03, { v: 0.025, f: 500 });
  }
  let ancre = null;
  const down = (x, y) => { ancre = { x, y, q: '' }; pars(); }, up = () => { ancre = null; };
  // Un geste part dès 24 px, sans attendre qu'on lève le doigt ; le même doigt peut enchaîner une autre direction.
  const move = (x, y) => {
    if (!ancre) return; const dx = x - ancre.x, dy = y - ancre.y, q = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'd' : 'g' : dy > 0 ? 'b' : 'h', n = Math.max(Math.abs(dx), Math.abs(dy));
    if (q === ancre.q) { ancre.x = x; ancre.y = y; return; } if (n < (ancre.q ? 40 : 24)) return; ancre = { x, y, q }; geste(q);
  };

  /* ---------- Dessin ---------- */
  // Caméra derrière Pépin, haute en course, à mi-hauteur en apesanteur. zk resserre la profondeur avec la vitesse : on voit toujours assez loin.
  const D0 = 9, F = 414, BROUME = '#6a5fc4', T = { sol: '#39408f', sol2: '#424aa0', bord: '#ffd8a8', ligne: '#7f8be0', cote: '#20245c' };
  const COUL = { haie: '#3fe0a0', poutre: '#ff5d73', bloc: '#b98cff', wagon: '#ff9d3c', caisse: '#ffc94d', roc: '#ff8fb8' }, WAG = ['#ff9d3c', '#3fc4ff', '#ff7fb0'];
  const cam = { z: 0, k: 1, hor: 235, ch: 7.4, x: 0 }, cache = new Map();
  const cadre = () => { const f = ease(clamp(d.tun || 0, 0, 1)); cam.z = g.z; cam.k = lerp(1, 0.64, u()); cam.hor = lerp(235, 384, f); cam.ch = lerp(7.4, 4.15, f) + d.camh * (1 - f); cam.x = d.camx; };
  const ech = z => F / Math.max(0.35, (z - cam.z) * cam.k + D0), px = (X, s) => 200 + (X - cam.x) * s, py = (h, s) => cam.hor + (cam.ch - h) * s, PRES = () => cam.z - 7.4 / cam.k, RAS = () => cam.z - 8.6 / cam.k;
  const ecran = () => { cadre(); const s = ech(g.z); return [px(g.x * LV, s), py(g.y, s)]; };
  const loin = (col, z) => { const q = Math.round(clamp(((z - cam.z) * cam.k - 26) / 48, 0, 1) * 8); if (!q) return col; const k = col + q; let v = cache.get(k); if (!v) cache.set(k, v = mix(col, BROUME, q / 8)); return v; };
  const quad = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  // Bande horizontale à la hauteur h, de z0 à z1.
  const bande = (c, col, X0, X1, h, z0, z1) => { z0 = Math.max(z0, h > cam.ch ? RAS() : PRES()); if (z1 <= z0) return; const a = ech(z0), b = ech(z1), ya = py(h, a), yb = py(h, b); quad(c, col, px(X0, a), ya, px(X1, a), ya, px(X1, b), yb, px(X0, b), yb); };
  function boite(c, X0, X1, h0, h1, z0, z1, col, rond = 0.14) {
    const av = z0 > PRES(); z0 = Math.max(z0, PRES()); if (z1 <= z0) return null; const C1 = loin(col, z0), a = ech(z0), b = ech(z1), xa = px(X0, a), xb = px(X1, a), ya = py(h1, a), yb = py(h0, a);
    if (X0 > cam.x) quad(c, dark(C1, 0.32), xa, ya, px(X0, b), py(h1, b), px(X0, b), py(h0, b), xa, yb); if (X1 < cam.x) quad(c, dark(C1, 0.32), xb, ya, px(X1, b), py(h1, b), px(X1, b), py(h0, b), xb, yb);
    if (h1 < cam.ch) quad(c, light(C1, 0.32), xa, ya + 1, xb, ya + 1, px(X1, b), py(h1, b), px(X0, b), py(h1, b)); if (h0 > cam.ch) quad(c, dark(C1, 0.4), xa, yb - 1, xb, yb - 1, px(X1, b), py(h0, b), px(X0, b), py(h0, b));
    if (av) { c.fillStyle = C1; c.beginPath(); c.roundRect(xa, ya, xb - xa, yb - ya, Math.min(rond * a, (yb - ya) / 2)); c.fill(); } return { s: a, x: (xa + xb) / 2, y0: yb, y1: ya, w: xb - xa };
  }
  const chevron = (c, x, y, r, sens, col) => { c.strokeStyle = col; c.lineWidth = r * 0.55; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - r, y + sens * r * 0.45); c.lineTo(x, y - sens * r * 0.45); c.lineTo(x + r, y + sens * r * 0.45); c.stroke(); };
  const ombre = (c, X, h, z, r) => { const s = ech(z), n = r * s; c.fillStyle = 'rgba(16,14,58,.34)'; c.beginPath(); c.ellipse(px(X, s), py(h, s), n, n * 0.4, 0, 0, TAU); c.fill(); };
  const couronne = (c, x, y, r) => { c.fillStyle = '#ffd23c'; c.strokeStyle = '#8a4b00'; c.lineWidth = r * 0.16; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x - r * 1.15, y - r * 1.1); c.lineTo(x - r * 0.5, y - r * 0.55); c.lineTo(x, y - r * 1.35); c.lineTo(x + r * 0.5, y - r * 0.55); c.lineTo(x + r * 1.15, y - r * 1.1); c.lineTo(x + r, y); c.closePath(); c.fill(); c.stroke(); dot(c, x, y - r * 0.32, r * 0.2, '#ff5d73'); };
  const etoiles = Array.from({ length: 46 }, (_, i) => [(i * 137.5) % 440 - 20, (i * 71.3) % 330 - 60, 0.8 + (i % 4) * 0.45]);
  function decor(c, t) {
    const y0 = view.y0, h = cam.hor, q = c.createLinearGradient(0, y0, 0, h + 30); q.addColorStop(0, '#1b1550'); q.addColorStop(0.6, '#3b2f8c'); q.addColorStop(1, BROUME); c.fillStyle = q; c.fillRect(view.x0, y0, view.x1 - view.x0, view.y1 - y0);
    for (const [x, y, r] of etoiles) if (y + 60 < h) dot(c, x - cam.x * 2, y, r, 'rgba(255,255,255,.55)');
    const X = 304 - cam.x * 5, Y = h - 78; dot(c, X, Y, 56, '#ff8f6b'); c.save(); c.beginPath(); c.arc(X, Y, 56, 0, TAU); c.clip(); c.fillStyle = '#ffb27a'; for (const [dy, e] of [[-34, 11], [-4, 15], [28, 9]]) { c.beginPath(); c.ellipse(X - 8, Y + dy, 70, e, 0.12, 0, TAU); c.fill(); } dot(c, X + 26, Y + 24, 62, 'rgba(60,20,90,.22)'); c.restore();
    c.strokeStyle = '#ffe0b0'; c.lineWidth = 6; c.beginPath(); c.ellipse(X, Y + 4, 88, 17, -0.18, -0.25, Math.PI + 0.25); c.stroke();
    // Le vide sous la piste, puis la piste.
    const n = c.createLinearGradient(0, h, 0, view.y1); n.addColorStop(0, BROUME); n.addColorStop(0.35, '#352c80'); n.addColorStop(1, '#17123f'); c.fillStyle = n; c.fillRect(view.x0, h, view.x1 - view.x0, view.y1 - h);
    const Z1 = cam.z + 84 / cam.k, W = 3.62, p = 5; for (let i = Math.floor(Z1 / 21); i >= Math.floor(PRES() / 21); i--) for (const s of [-1, 1]) { const z = i * 21 + (s > 0 ? 9 : 0), k = ((i * 7 + s) % 5 + 5) % 5, x = s * (8 + k * 0.7); if (z < PRES() + 3 || z > Z1) continue; const H = 1 + k * 0.75, w = 1.2 + k * 0.2, b = boite(c, x - w, x + w, -9, H, z, z + 4, ['#4c55b8', '#5a4fb5', '#3f6fc4', '#7a55b8', '#4a48a0'][k], 0.4); if (b && b.s > 7) { c.fillStyle = loin('#ffe9a8', z); for (let j = 0; j < 6; j++) if ((i * 3 + j * 5 + k) % 4) { c.beginPath(); c.roundRect(b.x + (j % 2 ? 0.2 : -0.62) * b.s, b.y1 + (0.6 + (j >> 1) * 1.1) * b.s, 0.42 * b.s, 0.5 * b.s, 0.1 * b.s); c.fill(); } } }
    const Zn = PRES(), a = ech(Zn), y = py(0, a); quad(c, T.cote, px(-W, a), y, px(-W, ech(Z1)), py(0, ech(Z1)), px(-W, ech(Z1)), py(-0.9, ech(Z1)), px(-W, a), py(-0.9, a)); quad(c, T.cote, px(W, a), y, px(W, ech(Z1)), py(0, ech(Z1)), px(W, ech(Z1)), py(-0.9, ech(Z1)), px(W, a), py(-0.9, a));
    sols(c, 0, Zn, Z1, W, p, T.sol, T.sol2);
    for (const q of C.zones) if (q.k === 'flotte' && q.a < Z1 && q.b > Zn) { const A = Math.max(q.a, RAS()), B = Math.min(q.b, Z1), H = 5.55; c.globalAlpha = cam.ch > H ? 0.5 : 1; sols(c, H, A, B, W, p, '#2d2a72', '#353184'); c.globalAlpha = 0.32; for (const s of [-1, 1]) { const m = ech(A), o = ech(B); quad(c, '#8fd8ff', px(s * W, m), py(0, m), px(s * W, o), py(0, o), px(s * W, o), py(H, o), px(s * W, m), py(H, m)); } c.globalAlpha = 1; for (let z = Math.ceil(A / 10) * 10; z < B; z += 10) portique(c, z, W, H, loin('#8fd8ff', z)); if (q.a > Zn) portique(c, q.a, W, H, '#ffffff', 2); }
  }
  const portique = (c, z, W, H, col, n = 1) => { const s = ech(z); if (s > 90) return; c.strokeStyle = col; c.lineWidth = Math.max(1, 0.13 * n * s); c.lineJoin = 'round'; c.beginPath(); c.moveTo(px(-W, s), py(0, s)); c.lineTo(px(-W, s), py(H, s)); c.lineTo(px(W, s), py(H, s)); c.lineTo(px(W, s), py(0, s)); c.stroke(); };
  function sols(c, h, z0, z1, W, p, A, B) {
    const G1 = c.createLinearGradient(0, py(h, ech(z0)), 0, py(h, ech(z1))); G1.addColorStop(0, A); G1.addColorStop(0.72, A); G1.addColorStop(1, BROUME); bande(c, G1, -W, W, h, z0, z1);
    for (let z = Math.floor(z0 / (2 * p)) * 2 * p; z < Math.min(z1, cam.z + 46 / cam.k); z += 2 * p) bande(c, loin(B, z), -W, W, h, Math.max(z, z0), Math.min(z + p, z1));
    for (const X of [-1.1, 1.1]) bande(c, T.ligne, X - 0.05, X + 0.05, h, z0, z1); for (const s of [-1, 1]) bande(c, T.bord, s * W - 0.1, s * W + 0.1, h, z0, z1);
  }
  function objet(c, o, t) {
    if (o.l === 9) return; let X = o.l * LV, h = 0; if (o.casse) { const q = g.t - o.casse; if (q > 0.7) return; X += (o.cote || 1) * q * 9; h = q * 9 - q * q * 14; } const z = o.z, q = (o.z - g.z) / g.v;
    if (o.k === 'haie') { ombre(c, X, 0, z, 1); for (const s of [-0.85, 0.85]) boite(c, X + s - 0.1, X + s + 0.1, h, h + 0.95, z, z + 0.3, '#ffffff', 0.08); const b = boite(c, X - 0.98, X + 0.98, h + 0.28, h + 0.92, z - 0.05, z + 0.3, COUL.haie); if (b && b.s > 9) chevron(c, b.x, (b.y0 + b.y1) / 2, 0.24 * b.s, 1, '#0b5a3c'); }
    else if (o.k === 'poutre') { ombre(c, X, 0, z, 1); for (const s of [-0.95, 0.95]) boite(c, X + s - 0.09, X + s + 0.09, h, h + 2.5, z, z + 0.3, '#ffffff', 0.08); const b = boite(c, X - 1.06, X + 1.06, h + 1.2, h + 2.55, z - 0.05, z + 0.35, COUL.poutre, 0.2); if (b && b.s > 9) chevron(c, b.x, (b.y0 + b.y1) / 2, 0.36 * b.s, -1, '#ffffff'); }
    else if (o.k === 'bloc') { ombre(c, X, 0, z, 1.15); const b = boite(c, X - 0.96, X + 0.96, h, h + 2.7, z, z + 0.9, COUL.bloc, 0.3); if (b && b.s > 9) { const e = b.s, C1 = loin('#6b3fc0', z); c.strokeStyle = C1; c.lineWidth = 0.2 * e; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(b.x - 0.42 * e, b.y1 + (1.2 - s * 0.42) * e); c.lineTo(b.x + 0.42 * e, b.y1 + (1.2 + s * 0.42) * e); c.stroke(); } c.fillStyle = C1; c.beginPath(); c.roundRect(b.x - 0.7 * e, b.y0 - 0.45 * e, 1.4 * e, 0.2 * e, 0.1 * e); c.fill(); } }
    else if (o.k === 'caisse') { const f = clamp((1.3 - q) / 0.62, 0, 1), H = 7 * (1 - f * f), s = ech(z); if (f <= 0) return; if (!o.casse) { const r = (1.35 - f * 0.25) * s; c.strokeStyle = '#ffe04d'; c.lineWidth = Math.max(1.5, 0.13 * s); c.beginPath(); c.ellipse(px(X, s), py(0, s), r, r * 0.42, 0, 0, TAU); c.stroke(); ombre(c, X, 0, z, 0.5 + f * 0.6); } const b = boite(c, X - 0.72, X + 0.72, h + H, h + H + 1.25, z, z + 0.6, COUL.caisse); if (b && b.s > 9) { c.fillStyle = loin('#a35b00', z); c.beginPath(); c.roundRect(b.x - 0.72 * b.s, (b.y0 + b.y1) / 2 - 0.11 * b.s, 1.44 * b.s, 0.22 * b.s, 2); c.fill(); chevron(c, b.x, (b.y0 + b.y1) / 2, 0.24 * b.s, 1, '#7a3f00'); } }
    else if (o.k === 'roc') { const s = ech(z), b = o.niv * P.plafond + 0.85 + h + Math.sin(t * 2 + o.z) * 0.06, x = px(X, s), y = py(b, s), r = 0.95 * s, C1 = loin(COUL.roc, z); ombre(c, X, o.niv ? 5.55 : 0, z, 0.8); dot(c, x, y, r, dark(C1, 0.28)); c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); dot(c, x - r * 0.16, y - r * 0.18, r * 0.92, C1); for (const [a, e, n] of [[-0.35, -0.3, 0.24], [0.3, 0.12, 0.3], [-0.25, 0.42, 0.18]]) dot(c, x + a * r, y + e * r, n * r, dark(C1, 0.2)); c.restore(); }
    else if (o.k === 'wagon') {
      const col = WAG[Math.abs(Math.round(o.z)) % 3], w = 0.98, C1 = loin(col, z); if (o.rampe) { const z0 = Math.max(z - 4.5, PRES()), h0 = P.haut * (z0 - z + 4.5) / 4.5, a = ech(z0), b = ech(Math.max(z, z0 + 0.01)); for (const s of [-1, 1]) if (s * (cam.x - X) > w) quad(c, dark(C1, 0.4), px(X + s * w, a), py(0, a), px(X + s * w, a), py(h0, a), px(X + s * w, b), py(P.haut, b), px(X + s * w, b), py(0, b)); if (z > PRES()) { quad(c, '#ffffff', px(X - w, a), py(h0, a), px(X + w, a), py(h0, a), px(X + w, b), py(P.haut, b), px(X - w, b), py(P.haut, b)); for (let i = 0; i < 3; i++) { const e = z - 3.7 + i * 1.3; if (e < PRES()) continue; const m = ech(e); if (m > 8) chevron(c, px(X, m), py(P.haut * (e - z + 4.5) / 4.5, m), 0.34 * m, 1, C1); } } }
      const b = boite(c, X - w, X + w, 0.25, P.haut, z, o.z1, col, 0.18); if (!b) return; bande(c, light(C1, 0.62), X - 0.62, X + 0.62, P.haut + 0.01, z + 0.5, o.z1 - 0.5); for (let e = Math.ceil(z / 5) * 5; e < o.z1 - 0.6; e += 5) bande(c, C1, X - 0.62, X + 0.62, P.haut + 0.015, e, e + 0.35);
      if (z > PRES() && b.s > 8 && !o.rampe) { const e = b.s; for (const s of [-0.45, 0.45]) { dot(c, b.x + s * e, b.y1 + 0.72 * e, 0.27 * e, '#fff6cf'); dot(c, b.x + s * e, b.y1 + 0.72 * e, 0.14 * e, '#ffc94d'); } c.fillStyle = dark(C1, 0.45); c.beginPath(); c.roundRect(b.x - 0.6 * e, b.y0 - 0.42 * e, 1.2 * e, 0.24 * e, 0.1 * e); c.fill(); }
    }
  }
  function piece(c, q, t) { const s = ech(q.z), x = px(q.l * LV, s), y = py(q.h, s), r = 0.36 * s, w = Math.max(0.28, Math.abs(Math.cos(t * 4 + q.z * 0.35))); c.fillStyle = '#a35b00'; c.beginPath(); c.ellipse(x, y + r * 0.12, r * w + r * 0.1, r * 1.06, 0, 0, TAU); c.fill(); c.fillStyle = '#ffd23c'; c.beginPath(); c.ellipse(x, y, r * w, r, 0, 0, TAU); c.fill(); if (s > 14) { c.fillStyle = '#fff3b8'; c.beginPath(); c.ellipse(x - r * 0.15 * w, y - r * 0.15, r * w * 0.5, r * 0.55, 0, 0, TAU); c.fill(); } }
  // Pépin de dos, centré sur sa taille, dans l'échelle de perso.js.
  function dos(c, t, col = '#ff7a1a') {
    if (g.roule > 0) { c.save(); c.translate(0, 9); c.rotate(-0.12); dot(c, 0, 0, 15, dark(col, 0.2)); dot(c, -1.5, -2, 13, col); const f = (g.roule * 4.4) % 1; c.save(); c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.clip(); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(0, -22 + f * 44, 13, 8, 0, 0, TAU); c.fill(); c.restore(); c.restore(); couronne(c, 0, -13 - Math.abs(Math.sin(t * 16)) * 4, 6.5); return; }
    const vol = g.flotte || g.y > sol(lc()) + 0.05, m = Math.sin(d.pas * TAU), k = g.phase === 'course' ? 1 : 0, a = vol ? 5 : Math.max(0, m) * 10 * k, b = vol ? 8 : Math.max(0, -m) * 10 * k, y = vol ? 0 : -Math.abs(m) * 2.4 * k; c.translate(0, y);
    limb(c, -5, 13, -6, 17 - a * 0.4, -6, 21 - a - y, 7.5, dark(col, 0.24)); limb(c, 5, 13, 6, 17 - b * 0.4, 6, 21 - b - y, 7.5, dark(col, 0.24));
    const e = vol ? -11 : m * 6 * k, f = vol ? -11 : -m * 6 * k; limb(c, -9, 4, -16, 7, -17, 7 + e, 6.5, col); limb(c, 9, 4, 16, 7, 17, 7 + f, 6.5, col); dot(c, -17, 7 + e, 4, '#ffffff'); dot(c, 17, 7 + f, 4, '#ffffff');
    c.fillStyle = col; c.beginPath(); c.roundRect(-10.5, -2, 21, 18, 8); c.fill(); dot(c, 0, -9, 14, '#d5daf2'); dot(c, -1.5, -10.5, 12, '#ffffff'); c.strokeStyle = '#c3cbe8'; c.lineWidth = 2; c.beginPath(); c.arc(0, -9, 9, 0.5, Math.PI - 0.5); c.stroke();
    c.fillStyle = dark(col, 0.42); c.beginPath(); c.roundRect(-8, -1, 16, 14, 5); c.fill(); c.fillStyle = light(col, 0.5); c.beginPath(); c.roundRect(-5, 2, 10, 4, 2); c.fill(); couronne(c, 0, -20.5 - (vol ? 3 : Math.abs(m) * 1.6 * k), 7);
  }
  function heros(c, t) {
    const s = ech(g.z), X = g.x * LV, x = px(X, s), h = g.flotte ? (g.y > P.plafond / 2 ? 5.55 : 0) : sol(lc()); if (!g.flotte) ombre(c, X, h, g.z, 0.72 * (1 - clamp((g.y - h) / 5, 0, 0.6)));
    if (g.invul > 0 && !g.fini && Math.sin(t * 34) > 0.35) return; const e = d.ecrase * 1.2, n = s * 0.037, y = py(g.y + 0.82, s), v = g.flotte || g.y > P.plafond - 1.5 && d.tun > 0.4 ? clamp(g.y / P.plafond, 0, 1) : 0;
    c.save(); c.translate(x, y); if (v) c.rotate(Math.PI * v * (g.x > 0 ? -1 : 1)); c.rotate(clamp(d.penche * 0.34, -0.4, 0.4) + (d.trebuche > 0 ? Math.sin(d.trebuche * 24) * 0.3 * d.trebuche : 0)); c.scale(n * (1 + e), n * (1 - e));
    if (g.fini) { const f = clamp(d.fin / 0.35, 0, 1); if (!g.sauve) c.translate(0, -34 * ease(f)); pepin(c, { t, mood: g.sauve ? 'joie' : 'ko', flap: g.sauve ? 1 : 0.5 }); if (g.sauve) couronne(c, 0, -21, 7.5); } else dos(c, t); c.restore();
  }
  // Octave derrière : il surgit du bas de l'écran quand il est à un choc de t'attraper.
  function poursuivant(c, t) {
    const p = g.phase === 'attente' ? 0.55 + Math.sin(t * 3) * 0.05 : d.pres; if (p < 0.03) return; const [x, y] = ecran(), q = !g.sauve && g.fini ? clamp(d.fin / 0.35, 0, 1) : 0, X = lerp(200, x, 0.75), Y = Math.max(view.y1, y + 170) + 66 - p * 78 - q * 30, n = 1.45, b = i => { const s = i < 3 ? -1 : 1, k = i % 3; return k === 2 ? [(x - X) / n + s * lerp(30, 15, q), (y - Y) / n + lerp(8, -44, q) + Math.sin(t * 9 + i) * 5 * (1 - q)] : [s * (40 + k * 26), 8 - k * 16 + Math.sin(t * 7 + i) * 7]; };
    c.save(); c.translate(X, Y); c.scale(n, n); octave(c, { t, mood: q ? 'content' : 'effort', arms: b, look: clamp((x - X) / 40, -1, 1) }); if (q > 0.6) couronne(c, 0, -46, 13); c.restore();
  }
  function lanceur(c, t) {
    if (d.oct < 0.02) return; const k = 1 - d.oct, s = F / (14 + D0), X = Math.sin(t * 1.3) * 2, x = px(X, s) + k * 260, y = py(5.4, s) - k * 70 + Math.sin(t * 3) * 4, b = d.lance > 0 ? Math.sin(d.lance / 0.3 * Math.PI) : 0;
    c.save(); c.translate(x, y); c.rotate(b * 0.16); c.scale(0.68, 0.68); octave(c, { t, mood: b ? 'effort' : 'grogne', arms: i => [(i < 3 ? -1 : 1) * (30 + i % 3 * 20), 46 - i % 3 * 8 + Math.sin(t * 8 + i) * 5 - b * 34] }); c.restore();
  }
  function sortie(c) {
    const z = C.fin, s = ech(z); if (z > cam.z + 80 / cam.k || z < PRES() + 1) return; for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) bande(c, (i + j) % 2 ? '#ffffff' : '#1b1550', -3.6 + i * 0.6, -3 + i * 0.6, 0.01, z + j * 0.7, z + j * 0.7 + 0.7);
    for (const q of [-1, 1]) boite(c, q * 3.9 - 0.4, q * 3.9 + 0.4, 0, 6.2, z, z + 1, '#ffffff', 0.2); const b = boite(c, -4.4, 4.4, 5, 6.7, z - 0.1, z + 1, '#3fe0a0', 0.4); if (b && b.s > 5) label(c, 'SORTIE', b.x, (b.y0 + b.y1) / 2 + 0.05 * b.s, 1.1 * b.s, '#ffffff', '#0b5a3c');
  }
  const texte = (c, s, x, y, size, col) => { const n = s.length * size * 0.68; label(c, s, x, y, n > 366 ? size * 366 / n : size, col); };
  function draw(c, t) {
    d.tun = d.tun || 0; const T1 = C.zones.some(q => q.k === 'flotte' && g.z > q.a - g.v * 0.45 && g.z < q.b - g.v * 0.05); d.tun += clamp((T1 ? 1 : 0) - d.tun, -clamp(t - (d.td ?? t), 0, 0.05) / 0.45, clamp(t - (d.td ?? t), 0, 0.05) / 0.45); d.td = t; cadre(); decor(c, t);
    const Z1 = cam.z + 80 / cam.k, Z0 = PRES(), L = []; for (let i = io; i < C.obs.length && C.obs[i].z < Z1 + 5; i++) { const o = C.obs[i]; if (o.z1 > Z0) L.push([o.k === 'wagon' ? Math.max(o.z1, g.z + 0.1) + Math.abs(o.l) * 0.01 : o.z, 0, o]); }
    for (let i = ip; i < C.pieces.length && C.pieces[i].z < cam.z + 62 / cam.k; i++) if (!C.pieces[i].pris) L.push([C.pieces[i].z, 1, C.pieces[i]]); L.push([g.z, 2], [C.fin, 3], [cam.z + 14 / cam.k, 4]);
    L.sort((a, b) => b[0] - a[0]); for (const [, k, o] of L) k === 0 ? objet(c, o, t) : k === 1 ? piece(c, o, t) : k === 2 ? heros(c, t) : k === 3 ? sortie(c) : lanceur(c, t); poursuivant(c, t);
    for (const m of d.mots) { const q = m.t / m.l; c.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1; label(c, m.s, m.x, m.y - 26 * ease(q), m.size * (q < 0.2 ? back(q / 0.2) : 1), m.col); c.globalAlpha = 1; }
    const m = mult(); if (m > 1 && !g.fini) { label(c, '× ' + m, 48, 178, 28 * (1 + d.saut * 1.6), '#ffe04d'); label(c, g.suite + ' frôlés', 48, 202, 11, '#ffffff'); }
    if (d.msg && !g.fini) { const q = d.msg.t / d.msg.d; c.globalAlpha = q > 0.8 ? (1 - q) / 0.2 : 1; texte(c, d.msg.s, 200, 140, d.msg.size * (d.msg.t < 0.15 ? back(d.msg.t / 0.15) : 1), '#ffffff'); c.globalAlpha = 1; }
    if (g.fini) { const q = back(clamp(d.fin / 0.3, 0, 1)); if (q > 0.05) { texte(c, g.sauve ? 'Évadé !' : Math.floor(g.z) + ' m', 200, 128, 32 * q, '#ffe04d'); texte(c, g.verdict, 200, 170, 21 * q, '#ffffff'); } }
  }
  return { update, draw, down, move, up, hint: [200, 600], g };
}
