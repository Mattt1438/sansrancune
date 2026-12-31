// Badaboum ! Les briques glissent sur dix rails verticaux autour de la tour.
// Une colonne est une pile du bas vers le haut. Les colonnes 9 et 0 se touchent.
import { TAU, clamp, lerp, dark, light, label, sprite, rng, nf } from '../core.js';
import { dot, octave, pepin } from '../perso.js';

const N = 10, A = TAU / N, R = 119, H = 42, SOL = 484, K = 0.24;
const D = R * Math.cos(A / 2), L = 2 * R * Math.sin(A / 2);
const INK = '#211944', OR = '#ffda4d', BLANC = '#fffbea';
const couleurs = ['#ff4967', '#22d7ed', OR, '#8ae546', '#c182ff'];
const angle = (g, i) => g.angle + i * A;
const boucle = (i, n = N) => (i % n + n) % n;
const proj = (a, h, r = D) => [200 + Math.sin(a) * r, SOL + K * Math.cos(a) * r - h];
export const centre = (g, b) => proj(angle(g, b.i), b.h + H / 2);
const voisines = (p, b) => [p[b.i][b.j - 1], p[b.i][b.j + 1], p[boucle(b.i - 1)][b.j], p[boucle(b.i + 1)][b.j]].filter(Boolean);

export function groupe(p, b) {
  const tas = new Set([b]);
  for (const q of tas) for (const v of voisines(p, q)) if (v.col === b.col) tas.add(v);
  return tas;
}

// Rejouable à l'identique. Un petit pont au premier tir montre l'effet d'une chute.
function plan(r, no) {
  const hauteur = Math.min(7, 5 + no), n = Math.min(5, 3 + Math.floor(no / 2));
  const teintes = r.shuffle(couleurs.slice(0, n).map((_, i) => i));
  const p = Array.from({ length: N }, (_, i) => Array.from({ length: hauteur }, (_, j) =>
    ({ i, j, h: j * H, v: 0, col: r.int(0, n - 1), feu: false })));
  // Limiter les nappes qui feraient tout le travail à elles seules.
  for (const pile of p) for (const b of pile) {
    if (groupe(p, b).size > 6) b.col = (b.col + 1) % n;
  }
  if (no === 1) {
    // Deux rangées identiques séparées par la cible. Les flancs isolent la cascade d'initiation.
    const [a, b, c] = teintes;
    for (const i of [9, 0, 1]) {
      const motif = i ? [c, b, a, b, a, b] : [a, b, a, b, c, a];
      p[i].forEach((bloc, j) => { bloc.col = motif[j]; });
    }
    for (const i of [8, 2]) {
      p[i][0].col = b; p[i][1].col = c; p[i][2].col = c;
      p[i][3].col = r.pick([b, c]); p[i][4].col = r.pick([a, c]);
    }
  }
  if (no >= 2) for (const i of [0, 2, 4, 6, 8]) {
    p[i][r.int(1, hauteur - 2)].feu = true;
  }
  return { p, sac: Array.from({ length: hauteur * N }, () => r.shuffle(teintes)) };
}

// Inverse de la projection de la face extérieure. Les côtés sombres et l'intérieur ne tirent jamais.
function cible(g, x, y) {
  let choix, min = Infinity;
  for (const pile of g.p) {
    if (!pile.length) continue;
    const a = angle(g, pile[0].i), cos = Math.cos(a);
    if (cos < 0.16) continue;
    const dx = x - (200 + D * Math.sin(a)), pente = -K * Math.sin(a) / cos;
    for (const b of pile) {
      const dy = y - centre(g, b)[1] - clamp(dx, -cos * L / 2, cos * L / 2) * pente;
      const ecart = Math.hypot(Math.max(0, Math.abs(dx) - cos * L / 2), Math.max(0, Math.abs(dy) - H / 2));
      const d = ecart + (b.col === g.col ? 0 : 5);
      if (ecart < 10 && d < min) { min = d; choix = b; }
    }
  }
  return choix;
}

export function create(env) {
  const { snd, vib, fx } = env;
  // Au moins 1,12 s de décollage par tour, même en un seul tir.
  const graines = Array.from({ length: 50 }, () => env.rng.int(0, 0xffffffff));
  const g = { t: 0, reste: 55, s: 0, no: 0, angle: 0, vise: 0, phase: '', combo: 0, tirs: 0, rate: 0, record: 0 };
  let doigt, tir, annonce, attente = 0, recul = 0, alerte = 0, debris = [], saut = 0;
  function tour() {
    g.no++;
    const { p, sac } = plan(rng(graines[g.no - 1]), g.no);
    g.valeur = g.no * (g.no + 1) / 2;
    g.p = p; g.total = p.length * p[0].length; g.nb = g.total;
    g.but = Math.ceil(g.total * 0.72); g.sac = sac; g.col = p[0][2].col;
    g.angle = g.vise = 0; g.phase = 'pret'; g.combo = 0; g.sommet = p[0].length * H;
    doigt = annonce = null; alerte = 0; saut = 0;
  }
  tour();
  env.side('55 s');
  const hint = centre(g, g.p[0][2]);
  function gagne(n) { g.s += n; env.score(g.s); }
  function morceaux(b, entier) {
    const a = angle(g, b.i);
    for (let k = 0; k < (entier ? 1 : 3); k++) {
      const dir = a + Math.random() - 0.5, v = 100 + Math.random() * 300;
      debris.push({ x: Math.sin(a) * 92, z: Math.cos(a) * 92, h: b.h + H / 2, col: b.col,
        vx: v * Math.sin(dir), vz: v * Math.cos(dir), vh: 100 + Math.random() * 330,
        a, spin: (Math.random() - 0.5) * 18, r: entier ? 19 : 5 + Math.random() * 7, t: 0 });
    }
  }
  function casse(tas) {
    // La précision du tir décide du bonus, avant que les explosifs agrandissent le trou.
    const groupeVise = tas.size;
    for (const b of tas) if (b.feu) {
      for (let i = b.i - 1; i <= b.i + 1; i++) for (const v of g.p[boucle(i)]) if (Math.abs(b.j - v.j) <= 1) tas.add(v);
      fx.ring(...centre(g, b), OR, 8, 85);
    }
    g.combo++; g.record = Math.max(g.record, g.combo);
    const n = tas.size;
    const direct = g.combo === 1 ? groupeVise * groupeVise * (groupeVise >= 3 ? 12 : 6) : 0;
    const pts = (direct + n * 3 * g.combo) * g.valeur;
    gagne(pts); g.nb -= n;
    for (const b of tas) morceaux(b, false);
    // Conserver les anciens rangs pour distinguer un nouveau contact d'un groupe déjà en place.
    g.p = g.p.map(pile => pile.filter(b => !tas.has(b)));
    for (const pile of g.p) pile.forEach((b, j) => { b.avant = b.j; b.j = j; });
    const [x, y] = centre(g, tas.values().next().value);
    fx.burst(x, y, [BLANC, OR], 9); fx.shake(Math.min(6, n * 0.6));
    annonce = { t: g.t, texte: (g.combo > 1 ? 'Cascade ×' + g.combo : n + (n > 1 ? ' blocs' : ' bloc')) + '  +' + nf(pts) };
    snd.thud(0.17); snd.pop(n); snd.note(Math.min(13, 2 * g.combo + Math.floor(n / 2))); vib(Math.min(38, n * 5));
    g.phase = 'chute'; attente = 0.17; saut = 0.38;
  }
  function pose() {
    if (g.total - g.nb >= g.but) {
      const prime = 125 * g.valeur;
      gagne(prime); snd.win(); fx.shake(7); vib(45);
      for (const pile of g.p) for (const b of pile) morceaux(b, true);
      g.p = []; g.phase = 'boum'; attente = 1.12;
      fx.text(200, 336, 'Badaboum !  +' + nf(prime), OR, 27, 1);
      return;
    }
    const tas = new Set();
    for (const pile of g.p) for (const b of pile) {
      if (b.j === b.avant || tas.has(b)) continue;
      // Une chute doit avoir réuni deux morceaux de même couleur.
      if (voisines(g.p, b).some(v => v.col === b.col && v.avant - v.j !== b.avant - b.j)) {
        const amas = groupe(g.p, b);
        if (amas.size >= 4) for (const v of amas) tas.add(v);
      }
    }
    if (tas.size) return casse(tas);
    const dispos = new Set(g.p.flat().map(b => b.col));
    g.col = g.sac.pop().find(k => dispos.has(k) && (k !== g.col || dispos.size === 1));
    g.phase = 'pret';
  }
  function lance() {
    const b = doigt.b;
    doigt = null;
    if (!b || g.phase !== 'pret' || g.reste <= 0) return;
    if (b.col !== g.col) {
      if (alerte > 0.4) return;
      g.rate++; alerte = 0.65; snd.bad(); vib(12); fx.ring(...centre(g, b), '#ff8060', 6, 26);
      return;
    }
    g.tirs++; g.combo = 0; g.phase = 'vol'; alerte = 0;
    tir = { b, t: 0, col: g.balles.pop() }; recul = 0.28; snd.tone(180, 0.17, { to: 700 }); snd.noise(0.15);
  }
  function down(x, y) {
    if (g.reste <= 0 || g.phase === 'boum') return;
    g.vise = g.angle;
    doigt = { x, y, a: g.angle, t: 0, b: g.phase === 'pret' ? cible(g, x, y) : null };
    g.balles = [g.col]; // Un seul boulet dans le canon, même en gardant le doigt posé.
  }
  function move(x, y) {
    if (!doigt) return;
    if (Math.abs(x - doigt.x) > 10) doigt.glisse = true;
    if (Math.abs(y - doigt.y) > 16) doigt.b = null;
    if (doigt.glisse) g.angle = g.vise = doigt.a + (x - doigt.x) / 72;
  }
  function up(x, y) {
    if (!doigt) return;
    move(x, y);
    if (doigt.glisse) {
      const pas = g.angle - doigt.a;
      g.vise = Math.round((doigt.a + Math.sign(pas) * Math.max(Math.abs(pas), A * 0.6)) / A) * A;
    } else if (Math.abs(doigt.x - 200) > 134 && Math.abs(doigt.y - 384) < 46) {
      g.vise += Math.sign(doigt.x - 200) * 2 * A; snd.tap();
    } else lance();
    doigt = null;
  }
  function update(dt) {
    g.t += dt; recul -= dt; alerte -= dt; saut -= dt;
    for (const d of debris) {
      d.t += dt; d.x += dt * d.vx; d.z += dt * d.vz; d.vh -= dt * 1230; d.h += dt * d.vh;
      if (d.h < d.r && d.vh < 0 && Math.hypot(d.x, d.z) < 153) { d.h = d.r; d.vh *= -0.44; }
    }
    if (debris.length) debris = debris.filter(d => d.t < 0.88 && d.h > -330);
    if (g.phase === 'fin') return;
    g.reste = Math.max(0, 55 - g.t);
    env.side(Math.ceil(g.reste) + ' s', g.reste <= 6);
    g.angle = lerp(g.angle, g.vise, 1 - Math.exp(-dt * 21));
    // Un appui immobile tire aussi. Un glissement n'envoie jamais de boulet.
    if (doigt?.b && !doigt.glisse && (doigt.t += dt) > 0.38) lance();
    attente -= dt;
    if (g.phase === 'vol') {
      if ((tir.t += dt) >= 0.19) { casse(groupe(g.p, tir.b)); tir = null; }
    } else if (g.phase === 'chute') {
      let calme = true;
      for (const pile of g.p) for (const b of pile) {
        const sol = b.j ? pile[b.j - 1].h + H : 0;
        if (b.h === sol && !b.v) continue;
        b.v -= dt * 2150; b.h += b.v * dt;
        if (b.h <= sol) {
          b.h = sol;
          if (b.v < -180) { b.v *= -0.19; snd.thud(0.09); }
          else b.v = 0;
        }
        if (b.v || b.h !== sol) calme = false;
      }
      g.sommet = Math.max(...g.p.map(p => p.length ? p.at(-1).h + H : 0));
      if (calme && attente <= 0) pose();
    } else if (g.phase === 'boum' && attente <= 0 && g.reste > 0) tour();
    if (g.reste <= 0 && (g.phase === 'pret' || g.phase === 'boum' && attente <= 0)) {
      g.phase = 'fin'; doigt = null; env.end(1.1);
      if (g.s) snd.good();
    }
  }
  function draw(c, t) {
    const boum = !g.p.length, u = boum ? 1 - Math.max(0, attente) / 1.12 : 0;
    ciel(c, t, env.view, g.angle);
    socle(c, g.angle);
    for (const d of debris) if (d.z < 0) fragment(c, d);
    // Peindre du fond vers l'avant, avec le mât entre les deux demi-cylindres.
    const ordre = g.p.map((_, i) => ({ i, a: angle(g, i), z: Math.cos(angle(g, i)) })).sort((a, b) => a.z - b.z);
    for (const q of ordre) if (q.z <= 0) colonne(c, g, q, t);
    const y = SOL - g.sommet - 10 - u * (790 - 320 * u);
    if (!boum) {
      rect(c, 160, y, 80, SOL - y, 10, '#332853');
      rect(c, 169, y, 18, SOL - y, 7, '#574780');
      for (let j = SOL - 20; j > y; j -= H) rect(c, 154, j, 92, 10, 4, '#211a45');
    }
    for (const q of ordre) if (q.z > 0) colonne(c, g, q, t);
    c.save(); c.translate(200 + Math.sin(u * 6) * 80, y);
    if (boum) {
      c.rotate(-u * 6);
      for (const x of [-29, 29]) { ovale(c, x, 26, 10, 22 + 8 * Math.sin(t * 46), '#ff714b'); ovale(c, x, 19, 6, 18, OR); }
    }
    ovale(c, 0, 4, 64, 15, INK); ovale(c, 0, 0, 64, 14, '#8a73d8'); ovale(c, 0, -3, 62, 13, '#c5bdff');
    c.translate(0, -32 - (saut > 0 ? 13 * Math.sin(saut / 0.38 * Math.PI) : 0));
    c.scale(0.71, 0.71); octave(c, { t, mood: saut > 0 || boum ? 'effort' : 'grogne', look: Math.sin(t * 2) });
    c.rotate(0.17 * Math.sin(t * 3)); c.translate(0, -48);
    poly(c, OR, [-20, 5, -23, -14, -10, -5, 0, -20, 10, -5, 23, -14, 20, 5]);
    rect(c, -22, 1, 44, 6, 3, '#ff982d'); dot(c, 0, -3, 4, BLANC);
    c.restore();
    for (const d of debris) if (d.z >= 0) fragment(c, d);
    const pret = g.phase === 'pret', cache = pret && !ordre.some(q => q.z > 0.3 && g.p[q.i].some(b => b.col === g.col));
    if (!boum) for (const sens of [-1, 1]) {
      c.save(); c.translate(200 + sens * (161 + Math.sin(t * 4) * 3), 384); c.scale(sens, 1);
      dot(c, 0, 0, 20, cache ? OR : '#2b1b54');
      poly(c, cache ? INK : BLANC, [-7,-10, 0,-10, 10,0, 0,10, -7,10, 3,0]); c.restore();
    }
    // L'appui montre quelle face partira au relâchement.
    if (pret && doigt?.b && !doigt.glisse) {
      const [x, y] = centre(g, doigt.b);
      c.strokeStyle = BLANC; c.lineWidth = 3; c.beginPath();
      c.arc(x, y, 17, -TAU / 4, -TAU / 4 + TAU * doigt.t / 0.38); c.stroke();
    }
    const charge = Math.max(0, recul / 0.28);
    canon(c, t, g.col, charge, pret, saut > 0 || boum);
    if (tir) {
      const [x, y] = centre(g, tir.b), f = tir.t / 0.19;
      for (let i = 3; i >= 0; i--) {
        const k = Math.max(0, f - i * 0.06);
        const bx = lerp(200, x, k), by = lerp(574, y, k) - Math.sin(k * Math.PI) * 28;
        if (i) dot(c, bx, by, 14 - i * 3, BLANC);
        else balle(c, bx, by, lerp(25, 13, k), tir.col);
      }
    }
    if (pret && (cache || alerte > 0)) label(c, cache ? 'Fais tourner !' : 'Même symbole !', 200, 673, 20, OR);
    else if (g.phase === 'fin') label(c, 'Temps écoulé !', 200, 360, 30, OR);
    else if (!boum && annonce && g.t - annonce.t < 0.64) {
      label(c, annonce.texte, 200, 673 - 12 * (g.t - annonce.t), 22, g.combo > 1 ? OR : BLANC);
    } else if (pret && g.tirs > 0 && g.no === 1) label(c, 'Vise 3 blocs ou plus !', 200, 673, 17);
    else if (pret && g.no === 2) label(c, 'Les blocs rayés explosent !', 200, 673, 17);
    c.save(); c.translate(0, env.view.y0 - 12);
    rect(c, 118, 74, 164, 35, 17, INK);
    label(c, 'Tour ' + g.no, 158, 92, 15, BLANC, null);
    rect(c, 194, 87, 74, 10, 5, '#53488a');
    const w = 74 * clamp((g.total - g.nb) / g.but, 0, 1);
    if (w) rect(c, 194, 87, w, 10, 5, OR);
    c.restore();
  }
  return { g, hint, down, move, up, cancel() { doigt = null; }, update, draw };
}

function rect(c, x, y, w, h, r, col) {
  c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
function ovale(c, x, y, rx, ry, col) {
  c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
}
function poly(c, col, pts) {
  c.fillStyle = col; c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i+1]);
  c.closePath(); c.fill();
}

function signe(c, k, col) {
  if (!k) dot(c, 0, 0, 8, col);
  if (k === 1) poly(c, col, [0,-10, 10,0, 0,10, -10,0]);
  if (k === 2) poly(c, col, [0,-10, 10,8, -10,8]);
  if (k === 3) { rect(c, -10, -3, 20, 6, 2, col); rect(c, -3, -10, 6, 20, 2, col); }
  if (k === 4) poly(c, col, [0,-11, 3,-4, 11,-3, 5,2, 7,10, 0,6, -7,10, -5,2, -11,-3, -3,-4]);
}

const faces = new Map();
function face(k, actif, feu) {
  const cle = k * 4 + 2 * actif + Number(feu);
  if (!faces.has(cle)) faces.set(cle, sprite(76, (c, m) => {
    c.translate(m, m);
    const col = couleurs[k], ombre = dark(col, 0.5);
    rect(c, -37, -22, 74, 44, 6, dark(col, 0.68));
    rect(c, -36, -21, 72, 39, 6, light(col, 0.44));
    rect(c, -36, -17, 72, 35, 6, col);
    rect(c, -29, -18, 17, 3, 2, light(col, 0.77));
    if (actif) {
      c.strokeStyle = BLANC; c.lineWidth = 3; c.beginPath(); c.roundRect(-34, -19, 68, 36, 5); c.stroke();
    }
    if (feu) {
      for (const x of [-25, 25]) for (const y of [-7, 0, 7]) poly(c, INK, [x-4,y, x+4,y-4, x+4,y, x-4,y+4]);
      dot(c, 0, -1, 15, INK);
    }
    signe(c, k, feu ? col : actif ? INK : ombre);
  }));
  return faces.get(cle);
}

// Chaque brique est un prisme trapézoïdal. Les arêtes projetées servent aussi à la visée.
function colonne(c, g, { i, a, z }, t) {
  const gauche = a - A / 2, droite = a + A / 2;
  const ext = [proj(gauche, 0, R), proj(droite, 0, R)], int = [proj(gauche, 0, 73), proj(droite, 0, 73)];
  const pret = g.phase === 'pret';
  for (const b of g.p[i]) {
    const col = couleurs[b.col], actif = pret && b.col === g.col && z > 0.16;
    c.save(); c.translate(0, -b.h - H);
    const paroi = ([x, y], [u, v], teinte) => poly(c, teinte, [x,y,u,v,u,v+H,x,y+H]);
    if (Math.sin(gauche) > 0) paroi(ext[0], int[0], dark(col, 0.29));
    if (Math.sin(droite) < 0) paroi(ext[1], int[1], dark(col, 0.49));
    if (z < 0) {
      paroi(int[0], int[1], dark(col, 0.59));
      c.lineWidth = 2; c.strokeStyle = dark(col, 0.74); c.stroke();
      for (const x of [-0.17, 0.17]) ovale(c, ...proj(a + x, -H / 2, 70), -z * 2.5, 2.5, dark(col, 0.76));
    }
    if (z > 0) {
      c.save(); c.transform(z, -K * Math.sin(a), 0, 1, 200 + Math.sin(a) * D, SOL + K * D * z + H / 2);
      c.drawImage(face(b.col, actif, b.feu), -38, -38, 76, 76);
      if (z < 0.96) rect(c, -37, -22, 74, H, 4, 'rgba(27,12,65,' + (1 - z) * 0.55 + ')');
      if (b.feu) dot(c, 12, -13, 3 + Math.sin(t * 12), BLANC);
      c.restore();
    }
    if (b === g.p[i].at(-1) || g.p[i][b.j + 1].h - b.h > H + 1) {
      poly(c, z > 0 ? light(col, 0.39) : dark(col, 0.25), [...ext[0], ...ext[1], ...int[1], ...int[0]]);
    }
    c.restore();
  }
}

function fragment(c, d) {
  const r = d.r * (1 - (d.t / 0.88) ** 3), col = couleurs[d.col];
  c.save(); c.translate(200 + d.x, SOL - d.h + K * d.z); c.rotate(d.a + d.spin * d.t);
  c.scale(1, 0.42 + Math.abs(Math.sin(d.spin * d.t)) * 0.58);
  rect(c, -r, -r, r * 2, r * 2, 3, dark(col, 0.4)); rect(c, -r, -r, r * 2, r * 1.5, 3, col); c.restore();
}

function balle(c, x, y, r, k) {
  const col = couleurs[k];
  dot(c, x, y, r, dark(col, 0.43)); dot(c, x - r * 0.09, y - r * 0.12, r * 0.88, col);
  c.save(); c.translate(x, y); c.scale(r / 21, r / 21);
  signe(c, k, INK); ovale(c, -8, -13, 5, 2.8, BLANC); c.restore();
}
function canon(c, t, k, recul, pret, joie) {
  c.save(); c.translate(200, 581 + recul * 12);
  ovale(c, 0, 37, 89, 11, '#1a103b');
  rect(c, -53, -1, 106, 41, 16, INK);
  rect(c, -46, 1, 92, 31, 13, '#7d77cd');
  for (const x of [-48, 48]) {
    dot(c, x, 14, 17, INK); dot(c, x, 12, 13, '#bbb9fb'); dot(c, x, 12, 7, '#585999');
  }
  dot(c, 0, 0, 42, INK); dot(c, 0, -4, 39, '#9586e7'); dot(c, 0, -7, 37, '#f4eeff'); dot(c, 0, -6, 32, INK);
  if (pret) balle(c, 0, -7 + Math.sin(t * 5) * 1.3, 28, k);
  c.translate(-77, 7); c.rotate(0.27); c.scale(1.24, 1.24);
  pepin(c, { t, mood: joie ? 'joie' : 'ok', flap: joie ? 1 : 0.35 }); c.restore();
}
function socle(c, a) {
  for (const [r, y, col] of [[156,24,INK],[155,17,'#8c73de'],[155,13,INK],[155,4,'#6653aa'],[155,0,'#cec4ff'],[148,0,'#8174c1'],[132,0,'#413874']]) {
    ovale(c, 200, SOL + y, r, r * K, col);
  }
  for (let j = 0; j < 30; j++) {
    const b = j * TAU / 30 + a;
    const [x, y] = proj(b, 0, 140);
    ovale(c, x, y, 4.5, 1.7, j % 3 ? '#483b85' : BLANC);
    if (Math.cos(b) > 0) ovale(c, ...proj(b, -10, 155), 7 * Math.cos(b), 2.4, j % 3 ? '#8274e8' : OR);
  }
}
const rand = rng(121), etoiles = Array.from({ length: 85 }, () => [rand.range(-100, 500), rand.range(-220, 460), rand.range(0.5, 2.1)]);
function ciel(c, t, v, a) {
  const w = v.x1 - v.x0, h = v.y1 - v.y0;
  c.fillStyle = '#34256c'; c.fillRect(v.x0, v.y0, w, h);
  for (const [x, y, r] of etoiles) {
    const xx = boucle(x - a * 5, 600) - 100;
    dot(c, xx, y, r * (0.85 + 0.22 * Math.sin(x + t * 3)), '#b7a4fa');
    if (r > 1.9) rect(c, xx - 0.7, y - 5, 1.4, 10, 1, BLANC);
  }
  c.save(); c.translate(45 - Math.sin(a) * 15, 194 + Math.sin(t) * 4); c.rotate(-0.4);
  dot(c, 0, 0, 45, '#ac5298'); c.save(); c.clip();
  dot(c, -10, -9, 45, '#ff837f');
  rect(c, -48, -28, 90, 8, 4, '#ffaa80'); rect(c, -35, -16, 40, 4, 2, '#ffbe93');
  rect(c, -40, 20, 64, 6, 3, '#dc618d'); c.restore();
  c.strokeStyle = '#ffcc8f'; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, 73, 13, 0, -0.95, Math.PI + 0.95); c.stroke(); c.restore();
  dot(c, 362, 280, 14, '#8670d5'); dot(c, 358, 275, 10, '#ac97ed');
  for (let j = 0; j < 3; j++) {
    const col = ['#6743ac', '#493189', '#291d5c'][j], y = 446 + j * 53;
    for (let i = -2; i < 12; i++) {
      const x = i * 74 - 115 - (10 + j * 5) * Math.sin(a + t * 0.16);
      dot(c, x, y, 56 + Math.cos(i * 7.5 + j) * 24, col);
    }
    c.fillStyle = col; c.fillRect(v.x0, y, w, v.y1 - y);
  }
  ovale(c, 200, 555, 135, 19, '#20174c');
}
