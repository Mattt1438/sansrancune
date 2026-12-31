// Gardien givré : Pépin garde le but, vu de derrière le filet. Le doigt le déplace en tous sens, au même rythme, où qu'il se pose.
// Avancer ferme l'angle et paie plus (×1, ×2, ×3 peints sur la glace), mais un lobe passe au-dessus et une passe prend à contre-pied.
// La flèche devant la rondelle dit tout : où ça part, à qui, et quand. Arrêt au centre : bloquée. Arrêt du bord : elle revient.
// Monde : x en travers (0 au centre du but), z profondeur (0 sur la ligne du but), h hauteur. Trois buts encaissés et c'est fini.
import { W, TAU, clamp, lerp, ease, back, light, dark, mix, label, sprite, shadow } from '../core.js';
import { pepin, octave } from '../perso.js';

const D = 1213, HH = 825, HOR = -265;                            // recul de la caméra, hauteur de l'œil, horizon
export const sc = z => D / (D + z), px = (x, z) => W / 2 + x * sc(z), py = (z, h = 0) => HOR + (HH - h * 0.85) * sc(z), pz = y => D * HH / (y - HOR) - D;
export const BUT = 88, GR = 38, RR = 9, ZMAX = 430, ZMIN = 34, XMAX = 165, LOIN = 750;   // demi-largeur du but et du gardien, rayon d'une rondelle, terrain du gardien, distance type d'un tir
// Réglages mesurés au robot (test/bots/hockey-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = { gain: 1.5, vmax: 1150, vif: 20, z2: 150, z3: 290, net: 15, bord: 27, haut: 66, lobe: 128, pousse: 215, prep: [0.12, 0.85, 14], vol: [0.22, 0.78, 15], pause: [0.02, 0.6, 12], buts: 3, sirene: 78, lap: 13, cache: 14, leve: 0.4, serie: 0.05,
  base: { tir: 10, feinte: 12, passe: 14, tic: 18, lobe: 32, duo: 12, rafale: 12, geante: 24, retour: 5 } };
export const genre = s => s.cache && !s.vu ? 'tir' : s.k;          // ce que le tireur laisse voir
export const zone = (x, z) => { const r = Math.hypot(x, z); return r < P.z2 ? 1 : r < P.z3 ? 2 : 3; };
export const hLobe = (z, z0) => { const p = clamp((z0 - z) / (z0 - 40), 0, 1); return 4 * P.lobe * p * (1 - p); };

/* ---------- Le match : tiré d'avance. On découvre une attaque à la fois, puis tout se mélange et s'accélère ---------- */
// Un tir : { k, a tireur (3 : Octave), cx où il entre, f fausse direction, passes, w attente, prep, vol, off }
function match(r, sans) {
  const vagues = [], cou = ([a, b, n], i) => a + b * Math.exp(-i / n); let cote = r.pick([-1, 1]);
  const sac = l => { let q = []; return () => { q = q.length ? q : r.shuffle(l); return q.pop(); }; }, bord = sac([-1, 1, -1, 1]), qui = sac([0, 1, 2]);   // tirés d'un sac : chaque jour a la même dose de chaque chose
  const coin = (s = 0) => (s || bord()) * r.range(48, 74), POS = () => [[-r.range(140, 230), r.range(640, 760)], [r.range(-50, 50), r.range(740, 860)], [r.range(140, 230), r.range(640, 760)]];
  const FAIT = {
    tir: (T, i) => [T('tir', qui(), coin())],
    feinte: T => { const c = coin(); return [T('feinte', qui(), c, { f: -Math.sign(c) * r.range(50, 74), saute: r.range(150, 200) })]; },         // il part d'un côté, puis traverse et tire de l'autre
    passe: T => { cote = -cote; const a = r.pick([1, 1, 0]); return [a ? T('passe', cote > 0 ? 0 : 2, coin(cote * r.pick([1, 1, -1])), { passes: [cote > 0 ? 2 : 0] }) : T('passe', 1, coin(cote), { passes: [cote > 0 ? 2 : 0] })]; },
    tic: T => { cote = -cote; const a = cote > 0 ? 0 : 2; return [T('tic', a, coin(), { passes: [2 - a, r.pick([1, a])] })]; },
    lobe: (T, i) => [T('lobe', qui(), coin() * 0.9, { cache: i >= P.cache })],                                        // plus tard, il ne lève la rondelle qu'au dernier moment
    duo: (T, i) => { cote = -cote; const a = cote > 0 ? 0 : 2; return [T('duo', a, coin()), T(i > 24 && r() < 0.4 ? 'lobe' : 'duo', 2 - a, coin(), { w: r.range(0.42, 0.55) })]; },
    rafale: T => { const l = r.shuffle([-1, 0, 1]); return l.map((o, i) => T('rafale', 3, i === 1 ? coin(-(o || 1)) : coin(o), { off: o * 62, w: i * 0.46 })); },
    geante: T => [T('geante', 3, r.range(-26, 26))],
  };
  const vus = new Set(), pose = (k, surf) => {
    const i = vagues.length, neuf = !vus.has(k); vus.add(k); const prep = cou(P.prep, i) + (neuf ? 0.3 : 0), vol = cou(P.vol, i) * (neuf && i > 3 ? 1.12 : 1);
    const T = (k, a, cx, o = {}) => ({ k, a, cx, w: 0, prep: prep * (k === 'feinte' ? 1.15 : 1), vol: vol * (k === 'lobe' ? 1.45 : k === 'geante' ? 1.9 : 1), dp: 0.15 + vol * 0.24, une: 0.1 + prep * 0.35, ret: -coin(), ...o });
    vagues.push({ k, i, neuf, surf, pos: POS(), oct: [r.range(-70, 70), 760], pause: cou(P.pause, i) + (k === 'geante' || k === 'rafale' ? 0.35 : 0), tirs: FAIT[k](T, i) });
  };
  const autre = k => sans.has(k) ? 'tir' : k, L = r.shuffle(['tir', 'passe', 'feinte']);
  pose('tir'); vagues[0].tirs[0] = { ...vagues[0].tirs[0], a: 1, cx: 0 }; vagues[0].pos[1] = [0, 760];                       // le premier tir arrive droit dessus
  for (const k of ['tir', 'tir', 'passe', 'geante', 'tir', 'lobe', 'feinte', L[0], 'duo', 'lobe']) pose(autre(k));
  pose(autre('tir'), !sans.has('surf')); for (const k of ['lobe', 'tic', L[1], 'rafale']) pose(autre(k));
  while (vagues.length < 120) {                                  // Octave ne peut pas tirer et conduire la surfaceuse : ses tirs restent loin d'elle
    const l = r.shuffle(['tir', 'feinte', 'feinte', 'passe', 'passe', 'tic', 'lobe', 'lobe', 'duo', 'duo']), o = r.shuffle(['rafale', 'geante']); l.splice(r.int(1, 3), 0, o[0]); l.push(o[1]); l.forEach((k, i) => pose(autre(k), !sans.has('surf') && i === 5));
  }
  return vagues;
}

const GLACE = '#e2f3ff', BLEU = '#2f6fe0', ROUGE = '#e0284a', ENCRE = '#10203f', NUIT = '#0c2447', JAUNE = '#ffd23f', ORANGE = '#ff7a1a', VIOLET = '#7a48dc';
export function create(env) {
  const { snd, fx, view, rng, pal, vib } = env, vagues = match(rng, new Set(env.sans || [])), dep = py(215);
  const att = [[-170, 700], [0, 800], [170, 700], [0, 1500]].map(([x, z], i) => ({ i, x, z, tx: x, tz: z, arme: 0, tape: 0, m: i === 2 ? -1 : 1 }));
  const g = { s: 0, x: 0, z: 215, vx: 0, X: W / 2, Y: dep, t: 0, i: 0, tv: 0, tirs: [], att, vagues, vies: P.buts, points: 0, serie: 0, arrets: 0, nets: 0, retours: 0, chocs: 0, bouge: 0, buts: [], pousse: null, sonne: 0, surf: null, zone, sc, px, py, pz, hLobe, P, score: 0 };
  const d = { msg: null, joie: 0, choc: 0, ecrase: 0, foule: 0, lampe: 0, fin: 0, filet: 0, fx: 0, ouvre: 0, mitaine: 0, glis: [], z: 2, vz: 0, cri: 0, saut: 0 };
  let doigt = null, id = 0;
  const dire = (s, col = '#ffffff', size = 25, l = 1.1) => { d.msg = { s, col, size, t: 0, d: l }; }, pastille = () => env.side(g.vies + (g.vies > 1 ? ' vies' : ' vie'), g.vies === 1);
  const eclats = (x, z, n, h = 4, col = ['#ffffff', '#ffffff', pal.high]) => fx.burst(px(x, z), py(z, h), col, n, { sp: 190, r: 4, g: 420, up: 60 });
  pastille(); vague(0);

  /* ---------- Déroulement ---------- */
  function vague(i) {
    const w = vagues[i]; g.i = i; g.w = w; g.tv = -w.pause; const gros = w.tirs[0].a === 3;
    w.pos.forEach(([x, z], k) => { att[k].tx = gros ? [-235, 160, 240][k] : x; att[k].tz = gros ? [880, 1010, 870][k] : z; }); att[3].tx = gros ? w.oct[0] : att[3].x; att[3].tz = gros ? w.oct[1] : 1700;
    if (gros && att[3].z > 1180) { att[3].z = 1180; att[3].x = w.oct[0] * 0.5; }
    g.tirs = g.tirs.filter(s => s.e !== 4).concat(w.tirs.map(q => ({ ...q, passes: (q.passes || []).slice(), id: id++, e: 0, t: 0, r: q.k === 'geante' ? 40 : RR, x: 0, z: 0, h: 0, vise: q.f ?? q.cx })));
    if (w.surf && !g.surf) { const s = i % 2 ? 1 : -1; g.surf = { x: -s * 520, s, z: 310, v: 235 }; snd.tone(196, 0.5, { type: 'square', v: 0.05 }); snd.tone(247, 0.5, { type: 'square', v: 0.05 }); dire('Place à la surfaceuse !', '#ffffff', 22, 1.5); }
    else if (w.neuf) { const m = { geante: 'Rondelle géante : avance !', lobe: 'Lobe : recule !', duo: 'Deux rondelles !', rafale: 'Octave a trois bâtons !', feinte: 'Attention, feinte !', passe: 'Il fait la passe !' }[w.k]; if (m) dire(m, '#ffffff', m.length > 20 ? 20 : 24, 1.5); }
  }
  const spot = (s, a = s.a) => { const A = att[a]; return a === 3 ? [A.x + (s.off || 0), A.z - 95] : [A.x + A.m * 27, A.z - 16]; };       // rondelle au bout du bâton
  function tir(s) {
    const T = s.vol * s.z / LOIN; s.e = 3; s.z0 = s.z; s.vx = (s.cx - s.x) / T; s.vz = -s.z / T; att[s.a].tape = 1; s.vise = s.cx;
    if (s.k === 'geante') { snd.thud(0.6); snd.tone(90, 0.6, { type: 'square', v: 0.07, to: 60 }); fx.shake(6); } else { snd.noise(0.09, { v: 0.16, f: 2300, to: 700 }); snd.tone(330, 0.07, { type: 'square', v: 0.06, to: 130 }); }
    eclats(s.x, s.z, s.k === 'geante' ? 14 : 5);
  }
  function pas(s, dt) {
    if (s.e === 4) return; s.t += dt;
    if (s.e < 2) [s.x, s.z] = spot(s);
    if (s.e === 0) { if (g.tv >= s.w) { s.e = 1; s.t = 0; } return; }
    if (s.e === 1) {                                             // il arme : la flèche se remplit
      const but = s.passes.length ? s.prep * (s.relais ? 0.45 : 0.7) : s.prep, u = clamp(s.t / but, 0, 1); att[s.a].arme = Math.max(att[s.a].arme, u); s.u = u;
      if (s.cache && !s.vu && u > P.leve) { s.vu = true; snd.tone(500, 0.12, { type: 'triangle', v: 0.07, to: 1000 }); }
      if (s.f != null && u > 0.5) { if (!s.vu) { s.vu = true; const A = att[s.a]; A.tx = clamp(A.tx + (A.tx > 60 ? -1 : A.tx < -60 ? 1 : Math.sign(s.cx)) * s.saute, -225, 225); snd.tone(700, 0.08, { type: 'triangle', v: 0.05, to: 1100 }); } s.vise = lerp(s.f, s.cx, ease(clamp((u - 0.5) / 0.16, 0, 1))); }
      if (u < 1) return; if (!s.passes.length) return tir(s);
      s.e = 2; s.t = 0; s.de = s.a; s.a = s.passes.shift(); s.x0 = s.x; s.z0 = s.z; s.relais = true; att[s.de].tape = 1; snd.noise(0.06, { v: 0.09, f: 1500 }); snd.pop(6);
    } else if (s.e === 2) {                                      // la rondelle file vers un coéquipier
      const [x, z] = spot(s), u = clamp(s.t / s.dp, 0, 1); s.x = lerp(s.x0, x, u); s.z = lerp(s.z0, z, u); s.u = 0; if (u >= 1) { s.e = 1; s.t = 0; if (!s.passes.length) s.prep = s.une; snd.pop(9); }
    } else {                                                     // elle vient vers le but
      const av = s.z - g.z; s.x += s.vx * dt; s.z += s.vz * dt; if (s.k === 'lobe') s.h = hLobe(s.z, s.z0);
      const S = g.surf; if (S && s.h < 60 && s.k !== 'geante' && Math.abs(s.z - S.z) < 26 && Math.abs(s.x - S.x) < 78) { s.e = 4; snd.thud(0.3); eclats(s.x, S.z - 20, 10); fx.text(px(s.x, S.z), py(S.z, 90), 'Merci !', pal.high, 18, 0.8); return; }
      if (s.k === 'geante') { if (av < 26 && Math.abs(s.x - g.x) < GR + 34 && !g.pousse) return choc(s); if (s.z < -10) return but(s); return; }
      for (const q of [av, s.z - g.z]) if (q * (s.cotez ?? 1) <= 0) {   // elle croise le gardien, dans un sens ou dans l'autre
        s.cotez = Math.sign(q) || -1; const dx = s.x - g.x, large = Math.abs(dx) < GR + RR; if (large && s.h < P.haut) return arret(s, dx); s.pres = large ? 'haut' : 'cote'; break; }
      if (s.z < -14) but(s);
    }
  }
  function points(s, prec, z) {
    g.serie++; g.arrets++; const n = Math.round(P.base[s.k] * z * (0.5 + 0.7 * prec) * (1 + P.serie * Math.min(g.serie, 20))); g.points += n; g.score = g.points; env.score(g.points); (g.par ??= {})[s.k] = (g.par[s.k] || 0) + n;
    const X = clamp(px(g.x, g.z), 70, 330), Y = py(g.z, 100); fx.text(X, Y, '+' + n, z > 2 ? JAUNE : z > 1 ? '#ffffff' : pal.high, 17 + z * 3 + prec * 3, 0.85); snd.note(Math.min(g.serie, 16) + 2);
    if (g.serie % 8 === 0) { dire(g.serie > 20 ? 'Infranchissable !' : g.serie > 12 ? 'Un vrai mur !' : 'Quel gardien !', JAUNE, 26); snd.good(); d.foule = 1; }
  }
  function arret(s, dx) {
    const e = Math.abs(dx), z = zone(g.x, g.z), prec = 1 - clamp((e - 6) / (GR - 6), 0, 1); d.ecrase = 1; d.mitaine = dx; s.e = 4; vib(12);
    if (s.k === 'lobe' && e < P.bord) d.saut = 1;
    if (e < P.bord || s.k === 'retour') {
      points(s, prec, s.k === 'retour' ? 1 : z);
      if (e < P.net) { g.nets++; d.joie = 0.55; snd.thud(0.28); fx.freeze(0.035); fx.ring(px(s.x, g.z), py(g.z, 30), '#ffffff', 8, 46, 0.35, 7); fx.shake(3); eclats(s.x, g.z, 9, 20); } else { snd.thud(0.18); eclats(s.x, g.z, 5, 20); }
      d.foule = Math.max(d.foule, 0.35 + z * 0.12);
    } else {                                                     // du bout de la jambière : la rondelle revient à un tireur
      points(s, prec, z); g.retours++; snd.tone(520, 0.12, { type: 'square', v: 0.06, to: 260 }); eclats(s.x, g.z, 6, 14); const a = dx > 0 ? 2 : 0;
      fx.text(clamp(px(s.x, g.z), 80, 320), py(g.z, 60), 'Retour !', pal.accent, 18, 0.7); att[3].tz = 1700;
      const n = { k: 'retour', a, cx: s.ret, passes: [], id: id++, e: 2, t: 0, r: RR, x: s.x, z: g.z + 12, x0: s.x, z0: g.z + 12, h: 0, dp: 0.34, prep: Math.max(0.34, s.prep * 0.7), une: Math.max(0.34, s.prep * 0.7), vol: s.vol / (s.k === 'lobe' ? 1.45 : 1), vise: s.ret, w: 0, relais: true };
      att[a].tx = clamp(att[a].x, -200, 200); att[a].tz = Math.min(att[a].tz, 760); g.tirs.push(n);
    }
  }
  function choc(s) {                                             // la géante l'emporte : il faut de la place derrière soi
    g.pousse = { s, z0: g.z, zone: zone(g.x, g.z), t: 0 }; s.e = 5; g.x += clamp(s.x - g.x, -26, 26) * 0.6; snd.thud(0.7); fx.shake(9); fx.freeze(0.06); vib([20, 20, 30]); eclats(s.x, g.z, 16, 26);
  }
  function glissade(dt) {
    const q = g.pousse; q.t += dt; const u = clamp(q.t / 0.62, 0, 1); g.z = q.z0 - P.pousse * ease(u); q.s.z = g.z + 24; q.s.x += (g.x - q.s.x) * dt * 6; if (Math.random() < dt * 60) eclats(g.x + (Math.random() - 0.5) * 50, g.z, 1, 2);
    if (g.z < 4) { g.pousse = null; g.z = ZMIN; q.s.pres = 'geante'; recale(); return but(q.s); }
    if (u >= 1) { g.pousse = null; q.s.e = 4; recale(); points(q.s, 1, q.zone); d.joie = 0.8; d.foule = 1; snd.good(); fx.ring(px(q.s.x, g.z), py(g.z, 30), '#ffffff', 20, 110, 0.5, 11); eclats(q.s.x, g.z + 20, 22, 30, [ENCRE, '#43548a', '#ffffff']); }
  }
  const recale = () => { g.X = px(g.x, g.z); g.Y = py(clamp(g.z, ZMIN, ZMAX)); };
  function but(s) {
    s.e = 4; g.vies--; g.serie = 0; pastille(); const cause = s.pres === 'geante' || s.k === 'geante' ? 'geante' : s.k === 'lobe' && s.pres === 'haut' ? 'lobe' : s.k === 'retour' ? 'retour' : s.k === 'passe' || s.k === 'tic' ? 'passe' : g.sonneA && g.t - g.sonneA < 1.2 ? 'surf' : 'cote';
    g.buts.push({ k: s.k, cause, t: g.t, i: g.i, z: g.z }); d.lampe = 1.3; d.filet = 1; d.fx = s.x; d.choc = 0.9; d.cri = 1; vib([40, 30, 60]); fx.shake(13); fx.freeze(0.07);
    snd.tone(233, 0.6, { type: 'sawtooth', v: 0.08 }); snd.tone(294, 0.6, { type: 'sawtooth', v: 0.06 }); snd.thud(0.5); eclats(s.x, -20, 14, 10);
    if (g.vies <= 0) return fini(); g.tv -= 0.45; g.repos = 0.55;
    dire({ geante: 'Dans le but avec !', lobe: 'Par-dessus !', retour: 'But sur le retour !', passe: 'But sur la passe !', surf: 'But !', cote: 'But !' }[cause], '#ffffff', 27, 1);
  }
  function fini(gagne) {
    g.fini = true; g.gagne = gagne; env.end(1.6); const n = {}; for (const b of g.buts) n[b.cause] = (n[b.cause] || 0) + 1; const c = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
    g.verdict = gagne ? 'Sirène ! Quel match !' : g.bouge < 60 ? 'Glisse pour bouger.' : { geante: 'Avance contre la géante.', lobe: 'Recule sur les lobes.', retour: 'Arrête-la bien au centre.', passe: 'Suis la passe, vite.', surf: 'Évite la surfaceuse.', cote: 'La flèche montre le coin.' }[c];
    if (gagne || g.points > 1500) snd.win(); d.msg = null;
  }

  function update(dt) {
    if (g.fini) { d.fin += dt; d.cri = d.foule = 1; anime(dt); return; }
    g.t += dt; g.tv += dt;
    for (const A of att) { const k = 1 - Math.exp(-dt * (A.i === 3 ? 5 : 8)); A.x += (A.tx - A.x) * k; A.z += (A.tz - A.z) * k; }
    // Le gardien rejoint le doigt, vite mais pas d'un coup
    const x0 = g.x, z0 = g.z;
    if (g.pousse) glissade(dt); else if (g.sonne > 0) { g.sonne -= dt; g.x = clamp(g.x + g.sv * dt, -XMAX, XMAX); if (g.sonne <= 0) recale(); }
    else { const Z = pz(g.Y), X = (g.X - W / 2) / sc(Z), dx = (X - g.x) * P.vif, dz = (Z - g.z) * P.vif, v = Math.hypot(dx, dz), q = v > P.vmax ? P.vmax / v : 1; g.x += dx * q * dt; g.z += dz * q * dt; }
    g.vx = (g.x - x0) / dt; g.vz = (g.z - z0) / dt;
    const S = g.surf; if (S) {
      S.x += S.s * S.v * dt; if (Math.abs(S.x) > 560) g.surf = null;
      else if (!(g.sonne > 0) && !g.pousse && Math.abs(g.z - S.z) < 46 && Math.abs(g.x - S.x) < 104) { g.sonne = 0.8; g.sonneA = g.t; g.sv = S.s * 330; g.z = g.z > S.z ? S.z + 48 : S.z - 48; g.chocs++; d.choc = 0.8; snd.thud(0.5); snd.tone(420, 0.4, { type: 'triangle', v: 0.1, to: 140 }); fx.shake(8); vib([25, 25]); eclats(g.x, g.z, 12, 20); fx.text(clamp(px(g.x, g.z), 80, 320), py(g.z, 100), 'Pouet !', '#ffffff', 20, 0.8); }
    }
    for (const s of g.tirs.slice()) { pas(s, dt); if (g.fini) return anime(dt); }
    const N = zone(g.x, g.z); if (N !== d.z) { if (N > d.z) snd.tap(); d.z = N; d.vz = 1; }
    const libre = g.tirs.every(s => s.e === 4), suite = g.i >= P.lap && g.w.k !== 'geante' && g.tirs.every(s => s.e === 4 || s.e === 3);   // plus tard, l'attaque suivante se prépare pendant que la rondelle vole
    if (libre && g.t > P.sirene) return fini(true); if ((libre || suite) && g.t < P.sirene && (g.repos = (g.repos || 0) - dt) <= 0) vague(g.i + 1);
    anime(dt);
  }
  function anime(dt) {
    if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null; for (const k of ['joie', 'choc', 'lampe']) d[k] = Math.max(0, d[k] - dt);
    d.ecrase = Math.max(0, d.ecrase - dt * 5); d.foule = Math.max(0, d.foule - dt * 0.7); d.filet = Math.max(0, d.filet - dt * 2.2); d.vz = Math.max(0, d.vz - dt * 4); d.saut = Math.max(0, d.saut - dt * 2.6); d.cri = Math.max(0, d.cri - dt * 0.7);
    for (const A of att) { A.tape = Math.max(0, A.tape - dt * 3.4); if (!g.tirs.some(s => s.a === A.i && s.e === 1)) A.arme = Math.max(0, A.arme - dt * 7); }
    const pres = !g.fini && g.tirs.some(s => s.e === 3 && s.z - g.z < 210 && s.z > g.z - 20); d.ouvre += ((pres || g.pousse ? 1 : 0) - d.ouvre) * Math.min(1, dt * 14);
    const l = d.glis.at(-1); if (!l || Math.hypot(l[0] - g.x, l[1] - g.z) > 9) { d.glis.push([g.x, g.z]); if (d.glis.length > 46) d.glis.shift(); }
  }

  /* ---------- Le doigt : il pousse Pépin sans se poser dessus, et reprend où il en était ---------- */
  function down(x, y) { g.s = 1; doigt = [x, y]; }
  function move(x, y) {
    if (!doigt) return down(x, y); const dx = x - doigt[0], dy = y - doigt[1]; doigt = [x, y]; if (g.fini || g.pousse || g.sonne > 0) return; g.bouge += Math.abs(dx) + Math.abs(dy);
    g.Y = clamp(g.Y + dy * P.gain, py(ZMAX), py(ZMIN)); const m = XMAX * sc(pz(g.Y)); g.X = clamp(g.X + dx * P.gain, W / 2 - m, W / 2 + m);
  }
  const up = () => { doigt = null; };

  /* ---------- Dessin ---------- */
  const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); }, ov = (c, x, y, a, b, col, q = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), q, 0, TAU); c.fill(); };
  const re = (c, x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }, li = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const sol = (c, pts, h = 0) => { c.beginPath(); for (const [x, z] of pts) c.lineTo(px(x, z), py(z, h)); }, alea = n => { const q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); };                       // points de la glace, hasard de décor
  const arc = (r, a, b, x = 0, z = 0, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const q = lerp(a, b, i / n); return [x + Math.cos(q) * r, z + Math.sin(q) * r]; });
  const B = 335, FOND = 1150, PRES = -118, bande = [[-B, PRES - 60], ...arc(210, Math.PI, Math.PI / 2, -B + 210, FOND - 210, 10), ...arc(210, Math.PI / 2, 0, B - 210, FOND - 210, 10), [B, PRES - 60]];
  const FANS = ['#ff8a5c', '#8f7bff', '#ffd84a', '#5cc8ff', '#ff7fb0', '#7fe0b0']; let gens = null;
  function peuple() {                                            // spectateurs à tuque : six couleurs, assis ou bras levés, de face puis de dos
    const un = (h, i, j, dos) => sprite(60, (c, m) => {
      const q = dos ? 0.5 : 0.42, col = mix(h, NUIT, q), L = mix(h, NUIT, q - 0.16), T = mix(FANS[(i + 2) % 6], NUIT, q); if (j) for (const s of [-1, 1]) { li(c, col, 7, m + s * 13, m + 15, m + s * 20, m - 10); dot(c, m + s * 20, m - 12, 5, T); }
      re(c, m - 17, m + 4, 34, 40, dark(col, 0.2), 14); dot(c, m, m, 15, col); dot(c, m - 3, m - 2, 11.5, L); re(c, m - 14, m + 11, 28, 7, T, 3.5); re(c, m + 5, m + 13, 7, 14, dark(T, 0.15), 3);
      c.fillStyle = T; c.beginPath(); c.arc(m, m - 4, 15.5, Math.PI, TAU); c.fill(); re(c, m - 17, m - 8, 34, 6.5, light(T, 0.3), 3); dot(c, m, m - 21, 5.5, light(T, 0.45));
      if (!dos) { for (const s of [-5.5, 5.5]) ov(c, m + s, m + 2.5, 2.2, 2.8, dark(col, 0.75)); if (j) ov(c, m, m + 8, 4, 2.6, dark(col, 0.75)); }
    });
    gens = [false, true].map(dos => FANS.map((h, i) => [0, 1].map(j => un(h, i, j, dos))));
  }
  const foule = (c, x, y, n, h, t, dos) => { const up = d.foule > 0.02 && h < d.foule * 1.3 || d.cri > 0.2 && h > 0.7 || Math.sin(t * 0.9 + h * 40) > 0.98, j = (d.foule * Math.abs(Math.sin(t * 11 + h * 5)) * 12) + Math.sin(t * 2.1 + h * 9) * 1.3; c.drawImage(gens[+dos][(h * 97 | 0) % 6][+up], x - n / 2, y - n / 2 - j, n, n); };
  function tribune(c, t) {
    const { x0, x1, y0 } = view; c.fillStyle = NUIT; c.fillRect(x0 - 20, y0 - 20, x1 - x0 + 40, 420); if (!gens) peuple();
    for (let i = Math.floor((x0 - 20) / 80); i < (x1 + 20) / 80; i++) { c.fillStyle = mix(NUIT, pal.bg, 0.9); c.beginPath(); c.moveTo(i * 80 + 20, y0 - 20); c.lineTo(i * 80 + 56, y0 - 20); c.lineTo(i * 80 + 38 + (i * 80 + 38 - 200) * 0.5, 160); c.lineTo(i * 80 + 24 + (i * 80 - 162) * 0.5, 160); c.fill(); }          // rais des projecteurs
    for (let r = 0; r < 9; r++) {
      const y = 126 - (8 - r) * 27; if (y < y0 - 30) continue; c.fillStyle = mix('#1c4a86', NUIT, clamp(0.75 - r * 0.07, 0, 1)); c.fillRect(x0 - 20, y + 10, x1 - x0 + 40, 34);
      for (let i = Math.floor(x0 / 34); i <= x1 / 34 + 1; i++) { const h = alea(i * 13 + r * 71); if (h < 0.93) foule(c, i * 34 + (r % 2) * 17 + h * 6, y, 44, h, t, false); }
    }
    for (let r = 0; r < 5; r++) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const y = 156 + r * 34, X = W / 2 + s * ((y - HOR) / HH * B + 34 + i * 36 + (r % 2) * 14); if (X < x0 - 30 || X > x1 + 30) break; foule(c, X, y, 46, alea(r * 7 + i * 3 + s), t, false); }
  }
  function glace(c) {
    const cote = [...bande].reverse(); c.beginPath(); for (const [x, z] of bande) c.lineTo(px(x, z), py(z, 66)); for (const [x, z] of cote) c.lineTo(px(x, z), py(z)); c.fillStyle = '#ffffff'; c.fill(); sol(c, bande, 60); c.strokeStyle = BLEU; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke();
    sol(c, bande); c.fillStyle = GLACE; c.fill(); c.strokeStyle = JAUNE; c.lineWidth = 4; c.stroke(); c.save(); c.clip();
    for (let i = 0; i < 9; i++) { const x = -300 + i * 88, k = i % 2; if (k) { sol(c, [[x, PRES - 60], [x + 60, PRES - 60], [x + 240, FOND], [x + 180, FOND]]); c.fillStyle = '#ecf8ff'; c.fill(); } }          // reflets
    const trait = (pts, col, w) => { sol(c, pts); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    sol(c, [[-B, 905], [B, 905], [B, 935], [-B, 935]]); c.fillStyle = '#8db4f2'; c.fill(); for (const s of [-1, 1]) { trait(arc(118, 0, TAU, s * 205, 560), '#f3a6b4', 4); sol(c, arc(13, 0, TAU, s * 205, 560, 12)); c.fillStyle = '#f3a6b4'; c.fill(); }
    // Le terrain du gardien : trois arcs, trois tarifs
    const Z = !g.fini && !g.pousse && zone(g.x, g.z); for (const [r, n, col] of [[446, 3, '#cfe8ff'], [P.z3, 2, '#b2d8ff'], [P.z2, 1, '#93c8ff']]) { const on = Z === n; sol(c, [[r, 0], ...arc(r, 0, Math.PI), [-r, 0]]); c.fillStyle = on ? mix('#63abfa', '#ffffff', d.vz * 0.5) : col; c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = on ? 6 : 3.5; c.stroke(); }
    if (g.surf) { const S = g.surf, a = S.x - S.s * 60, b = S.x - S.s * 420; sol(c, [[a, S.z - 22], [b, S.z - 22], [b, S.z + 22], [a, S.z + 22]]); c.fillStyle = '#ffffff'; c.fill(); }                                      // glace fraîche derrière la surfaceuse
    for (const s of [-1, 1]) for (const [n, r, a] of [[1, 128, 0.28], [2, 218, 0.62], [3, 364, 1.03]]) { const x = s * Math.cos(a) * r, z = Math.sin(a) * r, on = Z === n; c.save(); c.translate(px(x, z), py(z)); c.scale(1, 0.72); label(c, '×' + n, 0, 0, (on ? 28 + d.vz * 6 : 22) * sc(z) * 1.12, '#ffffff', on ? '#1d4fb0' : '#6eabea'); c.restore(); }
    trait([[-B, 0], [B, 0]], ROUGE, 5);
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.lineCap = 'round'; for (const q of [-1, 1]) { c.beginPath(); for (const [x, z] of d.glis) c.lineTo(px(x + q * 12, z), py(z)); c.stroke(); }
    c.restore();
  }
  // La flèche : pleine et rouge pour un tir, bleue en pointillé pour une passe, jaune et par bonds pour un lobe. Elle se remplit jusqu'au départ.
  function chute(c, x, t) { const X = px(x, 72), Y = py(72), n = 1 + Math.sin(t * 12) * 0.08; c.beginPath(); c.ellipse(X, Y, 25 * n, 17 * n, 0, 0, TAU); c.strokeStyle = dark(JAUNE, 0.5); c.lineWidth = 8; c.stroke(); c.strokeStyle = JAUNE; c.lineWidth = 4.5; c.stroke(); }   // là où le lobe retombe
  function fleche(c, s, t) {
    if (s.e === 3 && s.k === 'lobe' && s.z > 72) return chute(c, s.x + s.vx * (72 - s.z) / s.vz, t);
    if (s.e !== 1 && s.e !== 2) return; let x = s.x, z = s.z, u = s.u || 0, X = s.vise, Z = 0; const passe = s.passes.length > 0;
    if (s.e === 2) { if (passe) return; [x, z] = spot(s); u = 0; } else if (passe) { [X, Z] = spot(s, s.passes[0]); }
    const k = genre(s), dx = X - x, dz = Z - z, l = Math.hypot(dx, dz), a = dx / l, b = dz / l, r0 = k === 'geante' ? 52 : 20, L = passe ? l - 30 : k === 'geante' ? 330 : 290;
    const pt = (q, o) => [px(x + a * q - b * o, z + b * q + a * o), py(z + b * q + a * o)];
    if (passe) { li(c, '#ffffff', 9, ...pt(r0, 0), ...pt(L, 0)); c.setLineDash([9, 10]); c.lineDashOffset = -t * 60; li(c, BLEU, 6, ...pt(r0, 0), ...pt(L, 0)); c.setLineDash([]); c.fillStyle = BLEU; c.beginPath(); for (const q of [pt(L + 24, 0), pt(L - 8, 17), pt(L - 8, -17)]) c.lineTo(...q); c.fill(); return; }
    if (k === 'lobe') {
      for (let i = 0; i < 9; i++) { const q = lerp(r0 + 12, l - 70, i / 8), w = z + b * q, H = hLobe(w, z), on = u >= i / 9, X = px(x + a * q, w); dot(c, X, py(w, H), on ? 7.5 : 6, dark(JAUNE, 0.55)); dot(c, X, py(w, H), on ? 5.5 : 3.6, on ? JAUNE : '#fff0b8'); }
      return chute(c, x + a * (z - 72) / -b, t);
    }
    const w = k === 'geante' ? 24 : 11, corps = (A, B2, W2, col) => { c.fillStyle = col; c.beginPath(); for (const q of [pt(A, -W2), pt(A, W2), pt(B2, W2), pt(B2, W2 * 2.5), pt(B2 + W2 * 3.4, 0), pt(B2, -W2 * 2.5), pt(B2, -W2)]) c.lineTo(...q); c.closePath(); c.fill(); };
    corps(r0 - 4, L, w + 4, '#ffffff'); corps(r0, L, w, '#ffb9c2'); if (u > 0.02) corps(r0, r0 + 4 + (L - r0 - 4) * u, w, ROUGE);
  }
  function rondelle(c, s) {
    if (s.e === 0 && g.tv < s.w - 0.5 || s.e === 4) return; const S = sc(s.z), h = s.h || 0, R = s.r * S * (s.r > 20 ? 1 : 1.3) * (1 + h / 170), x = px(s.x, s.z), y = py(s.z, h), e = R * (s.r > 20 ? 0.75 : 0.62);
    c.fillStyle = 'rgba(16,32,63,.25)'; c.beginPath(); c.ellipse(px(s.x, s.z) + R * 0.2, py(s.z) + R * 0.2, R * (1.1 - h / 400), R * 0.7, 0, 0, TAU); c.fill();
    if (s.e === 3) { const q = 0.075, z = Math.min(s.z0, s.z - s.vz * q), X = px(s.x - s.vx * q, z), Y = py(z, s.k === 'lobe' ? hLobe(z, s.z0) : 0); c.fillStyle = s.k === 'lobe' ? JAUNE : '#ff8d9b'; const n = Math.hypot(x - X, y - Y) || 1, a = -(y - Y) / n * R * 0.85, b = (x - X) / n * R * 0.85; c.beginPath(); c.moveTo(X, Y); c.lineTo(x + a, y + b); c.lineTo(x - a, y - b); c.fill(); }
    const roule = s.r > 20 && s.e === 3 ? Math.sin(s.z * 0.05) * 0.08 : 0; c.save(); c.translate(x, y); c.rotate(roule); ov(c, 0, 0, R, R * 0.7, ENCRE); re(c, -R, -e, R * 2, e, ENCRE); ov(c, 0, -e, R, R * 0.7, '#33446e'); ov(c, 0, -e, R * 0.72, R * 0.48, '#43548a'); ov(c, -R * 0.35, -e - R * 0.2, R * 0.2, R * 0.1, '#93a5d8');
    if (s.r > 20) for (const q of [-1, 1]) { dot(c, q * 9, -e - 1, 6, '#ffffff'); dot(c, q * 9, -e + 1, 2.8, ENCRE); li(c, ENCRE, 4, q * 15, -e - 9, q * 5, -e - 5); }          // la géante n'est pas commode
    c.restore();
  }
  function baton(c, x0, y0, x1, y1, s, k = 1) { li(c, dark('#ffb35c', 0.45), 5.4 * k, x0, y0 + 1, x1, y1 + 1); li(c, '#ffb35c', 3.4 * k, x0, y0, x1, y1); li(c, ENCRE, 6.4 * k, x1, y1, x1 + s * 13 * k, y1 + 2 * k); li(c, '#ffffff', 2 * k, x1 + s * 4 * k, y1 + 0.5 * k, x1 + s * 8 * k, y1 + 1.2 * k); }
  function tireur(c, A, t) {
    const k = 1.62 * sc(A.z), x = px(A.x, A.z), y = py(A.z), m = A.m, col = VIOLET, v = clamp((A.tx - A.x) / 130, -0.35, 0.35), h = A.arme, porte = g.tirs.some(s => s.a === A.i && s.e < 3), T = A.tape;
    shadow(c, x, y, 17 * k, 8 * k); c.save(); c.translate(x, y - 21 * k); c.scale(k, k); c.rotate(v - m * h * 0.16 + m * T * 0.25); for (const s of [-1, 1]) li(c, '#c4d2ea', 3, s * 8 - 5, 24, s * 8 + 5, 24);
    pepin(c, { t: t + A.i * 1.7, suit: col, mood: d.cri > 0 ? 'joie' : 'ok', flap: d.cri > 0 && !porte ? 0.6 + 0.4 * Math.sin(t * 13 + A.i) : h * 0.5 }); c.fillStyle = col; c.beginPath(); c.arc(0, -10, 14.6, Math.PI * 1.03, TAU * 0.985); c.fill(); re(c, -2.4, -25, 4.8, 13, light(col, 0.55), 2.4); re(c, -15, -13, 30, 4, dark(col, 0.25), 2);
    c.save(); c.translate(m * 11, 3); c.rotate(-m * (h * 1.75 - T * 0.7)); baton(c, -m * 7, -13, m * 6, 17, m, 1); c.restore(); dot(c, m * 13, 4, 4.4, '#ffffff'); c.restore();
  }
  function pieuvre(c, A, t) {
    const S = sc(A.z), k = 1.02 * S * 1.35, x = px(A.x, A.z), y = py(A.z), L = g.tirs.filter(s => s.a === 3), gros = L.some(s => s.k === 'geante'), y0 = y - 47 * k; shadow(c, x, y, 50 * k, 22 * k); c.save(); c.translate(x, y0); c.scale(k, k);
    const but = q => { const [X, Z] = [A.x + q * 62, A.z - 95]; return [(px(X, Z) - x) / k, (py(Z) - y0) / k]; }, main = [], bat = (q, a, T) => { const [X, Y] = but(q), h = a * 46 - T * 8; main[q + 1] = [X * 0.86, Y - 34 - h * 0.7]; baton(c, X * 0.86, Y - 40 - h * 0.7, X + a * 22 - T * 14, Y - 8 - h, 1, gros ? 1.9 : 1.15); };
    const de = q => L.find(s => Math.sign(s.off || 0) === q && s.e < 4); if (gros) bat(0, A.arme, A.tape); else for (const q of [-1, 0, 1]) { const s = de(q); bat(q, s?.e === 1 ? s.u : 0, s?.e === 3 ? 1 - clamp((s.z0 - s.z) / 200, 0, 1) : 0); }
    octave(c, { t, mood: d.cri > 0 ? 'content' : 'effort', look: clamp((g.x - A.x) / 160, -1, 1), arms: i => gros ? (i === 0 || i === 3 ? [main[1][0] + (i ? 4 : -4), main[1][1] + (i ? 8 : -6)] : null) : i === 0 ? main[0] : i === 3 ? main[2] : i === 1 ? main[1] : null });
    c.fillStyle = JAUNE; c.beginPath(); c.ellipse(0, -30, 35, 25, 0, Math.PI, TAU); c.fill(); re(c, -38, -34, 76, 8, dark(JAUNE, 0.22), 4); for (const q of [-14, 0, 14]) re(c, q - 2.5, -51 + Math.abs(q) * 0.25, 5, 12, dark(JAUNE, 0.35), 2.5); c.restore();
  }
  function surfaceuse(c, S, t) {
    const k = sc(S.z), x = px(S.x, S.z), y = py(S.z), v = Math.sin(t * 30) * 0.8; shadow(c, x, y, 92 * k, 26 * k); c.save(); c.translate(x, y + v); c.scale(k * S.s, k);
    re(c, -82, -14, 24, 14, ENCRE, 4); for (const q of [-42, 40]) { dot(c, q, -13, 17, ENCRE); dot(c, q, -13, 8, '#a9bcdc'); } re(c, -80, -56, 158, 42, dark('#28b39a', 0.3), 10); re(c, -80, -62, 158, 40, '#28b39a', 10); re(c, 6, -86, 72, 46, dark('#28b39a', 0.12), 9); re(c, 6, -90, 72, 42, light('#28b39a', 0.2), 9); re(c, -72, -46, 142, 8, '#ffffff', 4); dot(c, 76, -44, 7, JAUNE);
    for (let i = 0; i < 3; i++) dot(c, 24 + i * 18, -91 - Math.abs(Math.sin(i * 2.1)) * 5, 13, '#ffffff'); c.save(); c.translate(-36, -78); c.scale(0.52 * S.s, 0.52); octave(c, { t, mood: 'content', look: S.s }); c.fillStyle = ROUGE; c.beginPath(); c.ellipse(0, -32, 34, 23, 0, Math.PI, TAU); c.fill(); re(c, S.s > 0 ? -6 : -52, -37, 58, 9, dark(ROUGE, 0.25), 4); c.restore(); re(c, -78, -58, 74, 12, '#28b39a', 5); c.restore();
  }
  // Pépin en gardien, de dos : jambières, mitaine à gauche, bouclier et bâton à droite. Il se retourne pour fêter ou pleurer.
  function gardien(c, t) {
    const k = sc(g.z) * 1.04, x = px(g.x, g.z), y = py(g.z), o = Math.max(d.ouvre, g.pousse ? 1 : 0), e = d.ecrase, face = d.joie > 0 || d.choc > 0 || g.fini, pen = clamp(g.vx / 2600, -0.3, 0.3), tour = g.sonne > 0 ? (0.8 - g.sonne) / 0.8 * TAU * Math.sign(g.sv) : g.fini && !g.gagne ? -1.45 * back(clamp((d.fin - 0.25) / 0.4, 0, 1)) : 0, sj = Math.sin(clamp(d.saut, 0, 1) * Math.PI) * 14, B0 = '#ffffff';
    shadow(c, x, y, 38 * k, 13 * k); c.save(); c.translate(x, y - sj); c.scale(k * (1 + e * 0.1), k * (1 - e * 0.12)); c.translate(0, -30); c.rotate(pen + tour); c.translate(0, 30);
    baton(c, 34, -38, 8, -3, -1, 1.25);
    for (const s of [-1, 1]) { c.save(); c.translate(s * (12 + o * 7), -2); c.rotate(-s * o * 0.42); re(c, -10, -35, 20, 37, dark(B0, 0.24), 7); re(c, -10, -37, 18, 36, B0, 7); re(c, -10, -29, 18, 6, ORANGE, 2); re(c, -10, -15, 18, 6, ORANGE, 2); c.restore(); }
    const by = o * 7; re(c, -22, -64 + by, 44, 38, dark(ORANGE, 0.28), 14); re(c, -22, -66 + by, 41, 36, ORANGE, 14);
    const mx = clamp(-37 + (d.mitaine < -4 ? d.mitaine * 0.25 * e : 0), -50, -30), my = -44 - o * 5 + by - (d.joie > 0 ? 24 : 0), bx = 36, b2 = -40 + by - (d.joie > 0 ? 18 : 0);
    li(c, dark(ORANGE, 0.12), 12, -18, -54 + by, mx + 6, my); li(c, dark(ORANGE, 0.12), 12, 18, -54 + by, bx - 4, b2); dot(c, mx, my + 2, 14, dark('#b5642c', 0.35)); dot(c, mx, my, 13.5, '#b5642c'); dot(c, mx - 2, my - 2, 8, '#d98745'); if (d.joie > 0) ov(c, mx - 1, my - 2, 8, 6, ENCRE); re(c, bx - 8, b2 - 13, 17, 26, dark(B0, 0.24), 5); re(c, bx - 9, b2 - 14, 16, 25, B0, 5); re(c, bx - 9, b2 - 5, 16, 6, ORANGE, 2);
    label(c, '1', 0, -47 + by, 17, B0, dark(ORANGE, 0.35)); const hy = -76 + by; dot(c, 0, hy + 1.5, 17, '#c3cee6'); dot(c, 0, hy, 16.5, B0);
    if (face) { dot(c, 0, hy + 1, 12.5, ENCRE); const ko = d.choc > 0 || g.fini && !g.gagne; c.strokeStyle = B0; c.lineWidth = 2.4; c.lineCap = 'round'; for (const q of [-5, 5]) { c.beginPath(); if (ko) { c.moveTo(q - 2.6, hy - 1.6); c.lineTo(q + 2.6, hy + 3.6); c.moveTo(q + 2.6, hy - 1.6); c.lineTo(q - 2.6, hy + 3.6); } else c.arc(q, hy + 2, 3, Math.PI, TAU); c.stroke(); } c.strokeStyle = '#c3cee6'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-11, hy + 7); c.lineTo(11, hy + 7); c.stroke(); }
    else { re(c, -3.6, hy - 15.5, 7.2, 27, ORANGE, 3.6); li(c, '#c3cee6', 2.6, -13, hy + 7, 13, hy + 7); }
    c.restore(); if (g.sonne > 0) for (let i = 0; i < 3; i++) { const a = t * 7 + i * 2.1; dot(c, x + Math.cos(a) * 26, y - 92 * k + Math.sin(a) * 7, 4, JAUNE); }
  }
  function filet(c, t) {                                         // vu de derrière : cadre rouge, mailles légères
    const L = BUT + 7, H = 78, b = d.filet * 26, P3 = (x, z, h) => [px(x, z), py(z, h)], r = 9; li(c, dark(ROUGE, 0.35), r + 1, ...P3(-L, 0, -2), ...P3(-L, 0, H - 2), ...P3(L, 0, H - 2), ...P3(L, 0, -2)); li(c, ROUGE, r - 2, ...P3(-L, 0, 0), ...P3(-L, 0, H), ...P3(L, 0, H), ...P3(L, 0, 0));
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.7; c.beginPath();
    const M = (u, v) => { const x = lerp(-L, L, u), q = b * Math.exp(-(((x - d.fx) / 34) ** 2)) * Math.sin(v * Math.PI); return P3(x, lerp(-14, -66, v) - q, lerp(H, 0, v)); };
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 6; j++) { const q = M(i / 12, j / 6); j ? c.lineTo(...q) : c.moveTo(...q); } for (let j = 1; j < 6; j++) for (let i = 0; i <= 12; i++) { const q = M(i / 12, j / 6); i ? c.lineTo(...q) : c.moveTo(...q); } c.stroke();
    for (const s of [-1, 1]) { c.beginPath(); for (let j = 0; j <= 3; j++) { c.moveTo(...P3(s * L, 0, H * j / 3)); c.lineTo(...P3(s * L, lerp(-66, -14, j / 3), H * j / 3)); } c.stroke(); li(c, ROUGE, 5, ...P3(s * L, 0, H), ...P3(s * L, -14, H), ...P3(s * L, -66, 0)); } li(c, dark(ROUGE, 0.3), 7, ...P3(-L, -66, 0), ...P3(L, -66, 0)); li(c, ROUGE, 4.5, ...P3(-L, -66, 1), ...P3(L, -66, 1));
  }
  function devant(c, t) {                                        // la bande et les spectateurs de dos, sous le pouce ; la lampe rouge s'allume au but
    const { x0, x1, y1 } = view, Y = py(PRES), w = x1 - x0 + 40; re(c, x0 - 20, Y, w, 40, '#ffffff'); re(c, x0 - 20, Y + 26, w, 14, JAUNE); re(c, x0 - 20, Y - 5, w, 9, BLEU); for (let i = Math.floor(x0 / 74); i < x1 / 74 + 1; i++) { const X = i * 74 + 37, k = ((i % 3) + 3) % 3; if (k === 0) ov(c, X, Y + 15, 9, 6, ENCRE); else if (k === 1) for (const q of [-12, 0, 12]) re(c, X + q - 3, Y + 9, 6, 12, ROUGE, 3); else { dot(c, X, Y + 15, 6, ORANGE); li(c, ORANGE, 2.5, X - 13, Y + 18, X + 13, Y + 12); } }
    c.fillStyle = NUIT; c.fillRect(x0 - 20, Y + 40, w, y1 - Y + 40); const on = d.lampe > 0 && Math.sin(d.lampe * 24) > -0.2; for (const X of [70, 330]) { re(c, X - 13, Y - 12, 26, 9, ENCRE, 3); if (on) for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t * 5; li(c, '#ff9aa6', 5, X + Math.cos(a) * 21, Y - 17 + Math.sin(a) * 21, X + Math.cos(a) * 30, Y - 17 + Math.sin(a) * 30); } c.fillStyle = on ? '#ff3b55' : dark(ROUGE, 0.35); c.beginPath(); c.ellipse(X, Y - 11, 10, 14, 0, Math.PI, TAU); c.fill(); dot(c, X - 3, Y - 19, 2.6, on ? '#ffffff' : ROUGE); }
    for (let r = 0; r < 3; r++) for (let i = Math.floor(x0 / 62); i <= x1 / 62 + 1; i++) { const h = alea(i * 31 + r * 17 + 5), y = Y + 66 + r * 50; if (h < 0.86 && y < y1 + 40) foule(c, i * 62 + (r % 2) * 31, y, 86, h, t, true); }
  }
  function draw(c, t) {
    tribune(c, t); glace(c); const L = [];
    for (const A of att) if (A.i < 3) L.push([A.z, () => tireur(c, A, t)]); else if (A.z < 1230) L.push([A.z, () => pieuvre(c, A, t)]);
    for (const s of g.tirs) if (s.e < 4 || s.e === 5) L.push([s.z, () => rondelle(c, s)]); if (g.surf) L.push([g.surf.z, () => surfaceuse(c, g.surf, t)]); L.push([g.z, () => gardien(c, t)]);
    for (const s of g.tirs) fleche(c, s, t); L.sort((a, b) => b[0] - a[0]); for (const q of L) q[1](); if (d.lampe > 0.3 || g.fini && !g.gagne) rondelle(c, { e: 9, x: d.fx, z: -40, r: RR }); filet(c, t); devant(c, t);
    if (g.fini) { const u = back(clamp((d.fin - 0.35) / 0.25, 0, 1)); if (u > 0) label(c, g.verdict, W / 2, 128, 21 * u); }
    else if (d.msg) { const q = d.msg; c.globalAlpha = clamp((q.d - q.t) / 0.2, 0, 1); label(c, q.s, W / 2, 116, q.size * back(clamp(q.t / 0.18, 0, 1)), q.col); c.globalAlpha = 1; }
  }
  return { g, update, draw, down, move, up, cancel: up, hint: [W / 2, 610] };
}
