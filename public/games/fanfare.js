// La fanfare : Octave dirige, Pépin tient le tambour. Les notes défilent sur la portée, on tape quand elles sautent sur la peau.
// Bien jouer fait entrer des musiciens : ils enrichissent la musique ET multiplient les points. Se tromper les fait fuir ; plus personne, rideau.
// Tout est calé sur g.t (pas fixe). Le son n'est qu'un reflet : muet, tout se lit sur la portée. Ne jamais utiliser fx.freeze ici, la musique se décalerait.
import { W, TAU, clamp, lerp, back, ease, light, dark, label, sprite, cyl, box } from '../core.js';
import { pepin, octave } from '../perso.js';

// Réglages mesurés au robot (test/bots/fanfare-robots.mjs). Tout bouge ensemble : remesurer avant de toucher.
export const P = {
  pile: 0.028, parfait: 0.062, bien: 0.14, loin: 0.2, or: [0.095, 0.05],   // fenêtres en secondes, de part et d'autre du temps ; or : première et dernière étoile du solo
  e0: 3.8, places: 6, gain: [0.04, 0.06, 0.08], manque: 0.5, frole: 0.5, vide: 0.55, reveil: 2.4, tenue: 0.3, dur0: 0.1, pente: 2, durv: 1, durr: 0.35, dur1: 1.4,      // public : un musicien vaut 1
  base: 3, solo: 1.5, soloPile: 1.9, comp: 0.1, vue: 2.1,                // part du solo, compensation maximale du retard, avance de lecture
};
/* ---------- La partition : une case par croche. x : tape, c : bonnet de nuit (ne pas taper), h--- : roulement tenu, o : solo facultatif ---------- */
// Dans une même liste, toutes les mesures ont autant de coups et la même difficulté : les jours se valent.
const M = {
  noires: ['x.x...x.', 'x...x.x.', 'x.x.x...'],
  chut: ['x.x.c.x.', 'x.c.x.x.', 'x.x.x.c.', 'c.x.x.x.'],
  syncope: ['x..x..x.', 'x..xx...', 'x.x..x..', 'x...x..x'],
  file: ['x.xxx...', 'x.x.xx..', 'xx..x.x.', 'x.xx..x.'],
  contre: ['..x..xx.', '.x..x.x.', '..x.x..x', 'x..x...x'],
  roule: ['h---..x.', '..x.h---', 'x.h---..'],
  melee: ['x.c.xxx.', 'x..xc.xx', 'xx.xc.x.', 'x.xxc..x'],
  dense: ['x.xxx.x.', 'xx.xx.x.', 'x..xxxx.', 'xxx..x.x'],
};
const PLAN = [                                                   // [tempo, mesures, nom] : quatre mesures par tableau
  [104, ['x...x...', 'noires', 'noires', 'noires'], 'noires'],
  [108, ['chut', 'chut', 'syncope', 'chut'], 'chut'],
  [112, ['syncope', 'noires', 'oooooooo', 'oooooooo'], 'solo'],
  [140, ['file', 'file', 'noires', 'file'], 'emballe'],
  [118, ['roule', 'contre', 'roule', 'contre'], 'roule'],
  [124, ['A:syncope', 'B:contre', 'A', 'B'], 'noir'],
  [152, ['file', 'melee', 'file', 'melee'], 'emballe'],
  [132, ['chut', 'roule', 'oooooooo', 'oooooooo'], 'solo'],
  [144, ['melee', 'dense', 'roule', 'dense', 'x.x.h---'], 'final'],
];
const ACCORDS = [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 3], [5, 3, 0, 4], [0, 3, 0, 4], [3, 0, 4, 5]], GAMME = [0, 2, 4, 5, 7, 9, 11];
const hz = m => 440 * 2 ** ((m - 69) / 12);

export function partition(r, sans = []) {
  const notes = [], tableaux = [], sons = [], ton = 60 + r.pick([-2, 0, 2, 3, 5]), T = [0]; let b = 0, t = 0, solo = -1;
  // Tempo : change d'un tableau à l'autre, en glissant sur les deux derniers temps
  const total = PLAN.reduce((s, p) => s + p[1].length * 8, 0) + 8, bpm = []; for (const [q, m] of PLAN) for (let i = 0; i < m.length * 8; i++) bpm.push(q);
  while (bpm.length <= total) bpm.push(PLAN.at(-1)[0]);
  const lisse = bpm.map((q, i) => { let s = 0; for (let k = 0; k < 4; k++) s += bpm[Math.min(bpm.length - 1, i + k)]; return s / 4; });
  for (let i = 0; i < total; i++) T.push(t += 30 / (sans.includes('emballe') && lisse[i] > 124 ? 118 : lisse[i]));
  // Mélodie : deux phrases de quatre mesures, sur la gamme du jour. Le joueur en joue les notes, donc un tambour juste sonne juste.
  const deg = d => ton + GAMME[(d % 7 + 7) % 7] + 12 * Math.floor(d / 7), triade = c => [0, 2, 4].map(k => ((c + k) % 7));
  const phrase = () => { let d = r.int(8, 11); return Array.from({ length: 32 }, (_, i) => d = clamp(d + r.pick([-2, -1, -1, 1, 1, 2]) + (d > 12 ? -1 : d < 8 ? 1 : 0), 7, 14)); };
  const themes = [phrase(), phrase()], suites = r.shuffle(ACCORDS).slice(0, 2);
  const chante = (d, c, fort) => { const ok = q => { const p = deg(q) % 12, a = triade(c).map(k => deg(k) % 12); return a.includes(p) || !fort && a.every(z => { const e = Math.abs(z - p); return Math.min(e, 12 - e) > 1; }); }; for (let e = 0; e < 7; e++) for (const s of [1, -1]) if (ok(d + e * s)) return d + e * s; return d; };
  PLAN.forEach(([, mesures, nom], k) => {
    const memo = {}, suite = suites[k % 3 === 2 ? 1 : 0], th = themes[k % 3 === 2 ? 1 : 0], tab = { nom, k, i0: b, t0: T[b], notes: [] }; let der = '';
    mesures.forEach((m, j) => {
      let [cle, liste] = m.includes(':') ? m.split(':') : [m, M[m] ? m : null], s = memo[cle];
      if (!s) { s = liste ? r.pick(M[liste].filter(q => q !== der)) : m; memo[cle] = M[cle] ? null : s; } der = s;
      const c = suite[j % 4], noir = nom === 'noir' && j > 1 && !sans.includes('noir'), v = (at, n, f, d, vol, type, to) => sons.push({ t: T[b + at], n, f, d, v: vol, type, to, noir }), d8 = T[b + 1] - T[b];
      if (sans.includes('chut')) s = s.replace(/c/g, '.'); if (sans.includes('roule')) s = s.replace(/h-+/g, q => 'x' + '.'.repeat(q.length - 1)); if (sans.includes('solo')) s = s.replace(/o/g, '.');
      if (s[0] === 'o' && tab.solo == null) { solo++; tab.solo = solo; tab.s0 = T[b]; tab.s1 = T[b + 16]; }
      for (let i = 0; i < 8; i++) {
        const g = s[i]; if (g === '.' || g === '-') continue; const n = { id: notes.length, T: T[b + i], k: g, f: hz(deg(g === 'o' ? chante(7 + (j % 2 * 8 + i) % 8 + (i >> 2), c, false) : chante(th[(j % 4) * 8 + i], c, i % 2 === 0))), tab: k, demi: d8 / 2, contre: i % 2 === 1, noir };
        if (g === 'h') { let l = 1; while (s[i + l] === '-') l++; n.T2 = T[b + i + l] - d8 * 0.35; } if (g === 'o') { n.solo = solo; n.rang = tab.rang = (tab.rang ?? -1) + 1; } const p = notes.at(-1); if (g === 'x' && p?.k === 'x' && p.idx === b + i - 1) n.lie = true; n.idx = b + i; notes.push(n); tab.notes.push(n);
      }
      // L'orchestre : chaque musicien (n) a sa partie, jouée seulement s'il est en scène
      const [a0, a1, a2] = [c, c + 2, c + 4], bas = q => hz(deg(q) - (deg(c) > ton + 7 ? 24 : 12));
      v(0, 1, bas(a0), d8 * 1.5, 0.15, 'triangle'); v(4, 1, bas(a2) / (deg(c) > ton + 7 ? 1 : 2), d8 * 1.4, 0.13, 'triangle');
      for (const p of [2, 6]) for (const q of triade(c)) v(p, 2, hz(deg(q)), d8 * 0.8, 0.034, 'triangle');
      for (const p of [2, 6]) sons.push({ t: T[b + p], n: 3, bruit: 5200, d: 0.06, v: 0.035, noir }); if (j % 4 === 0) sons.push({ t: T[b], n: 3, bruit: 3800, d: 0.5, v: 0.05, noir });
      v(0, 4, hz(deg(a1)), d8 * 1.6, 0.036, 'sawtooth'); v(3, 4, hz(deg(a2)), d8 * 0.9, 0.032, 'sawtooth');
      for (const p of [0, 1, 3, 4, 5, 7]) v(p, 5, hz(deg(triade(c)[[0, 1, 2, 1, 2, 0, 1, 2][p]]) + 24), 0.13, 0.03, 'sine');
      v(0, 6, hz(deg(triade(c)[j % 2 ? 1 : 2]) + 12), d8 * 7, 0.016, 'sawtooth');
      v(5, 6, hz(deg(triade(c)[2]) + 12), d8 * 0.8, 0.03, 'sine'); v(6, 6, hz(deg(triade(c)[0]) + 24), d8 * 1.6, 0.03, 'sine');
      if (j % 2) { v(4, 4, hz(deg(a0) - 12), d8 * 1.8, 0.05, 'square'); v(7, 4, hz(deg(a2) - 12), d8 * 0.8, 0.045, 'square'); }
      b += 8;
    }); tab.t1 = T[b]; tableaux.push(tab);
  });
  for (const q of [0, 2, 4, 7, 9]) sons.push({ t: T[b], n: q ? 2 : 1, f: hz(deg(q)), d: 1.3, v: 0.07, type: 'triangle', fin: true });
  return { notes, tableaux, sons: sons.sort((p, q) => p.t - q.t), T, fin: T[b], ton };
}

/* ---------- La portée : un ruban qui descend du pupitre d'Octave jusqu'au tambour ---------- */
const TX = W / 2, TY = 551, PTS = [[196, 306], [262, 321], [330, 337], [354, 375], [312, 409], [200, 415], [92, 421], [47, 462], [60, 518], [116, 546], [TX, TY]];
const RUBAN = (() => {
  const l = []; for (let i = 0; i < PTS.length - 1; i++) { const [a, p, q, z] = [PTS[Math.max(0, i - 1)], PTS[i], PTS[i + 1], PTS[Math.min(PTS.length - 1, i + 2)]]; for (let k = 0; k < 16; k++) { const u = k / 16, f = j => 0.5 * (2 * p[j] + (q[j] - a[j]) * u + (2 * a[j] - 5 * p[j] + 4 * q[j] - z[j]) * u * u + (3 * p[j] - a[j] - 3 * q[j] + z[j]) * u ** 3); l.push([f(0), f(1)]); } } l.push([TX, TY]);
  let s = 0; l.forEach((p, i) => { if (i) s += Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]); p[2] = s; }); return l;
})(), LONG = RUBAN.at(-1)[2];
export function place(u) {                                      // u : 0 sur la peau du tambour, 1 au pupitre
  const s = (1 - clamp(u, 0, 1)) * LONG; let a = 0, b = RUBAN.length - 1; while (b - a > 1) { const m = a + b >> 1; if (RUBAN[m][2] <= s) a = m; else b = m; }
  const p = RUBAN[a], q = RUBAN[b], k = (s - p[2]) / Math.max(0.01, q[2] - p[2]); return [lerp(p[0], q[0], k), lerp(p[1], q[1], k), Math.atan2(q[1] - p[1], q[0] - p[0])];
}

const ENCRE = '#1b1035', OR = '#ffc93c', PAPIER = '#fff3d9', ROUGE = '#d42a4a', RIDEAU = '#a3173c', NUIT = '#2d2a72', BOIS = '#a55338', BLEU = '#2f6fe0', TEAL = '#12a594', MAUVE = '#a99be8';
const TENUES = ['#2f9e6e', '#e0284a', '#7a5cf0', '#ff7a1a', '#2f8fe0', '#e85aa0'], SIEGES = [[112, 262], [288, 262], [46, 258], [354, 258], [80, 176], [320, 176]];

export function create(env) {
  const { snd, fx, view, rng, pal, vib } = env, part = partition(rng, env.sans), { notes, tableaux, sons, T } = part;
  const g = { t: 0, s: 0, e: P.e0, mult: Math.ceil(P.e0), phase: 'attente', notes, tableaux, sons, part, tab: 0, serie: 0, pile: 0, solo: null, tenu: null, dec: 0, errs: [], fini: false, P, n: { pile: 0, parfait: 0, bien: 0, manque: 0, vide: 0, reveil: 0, couac: 0, tot: 0, tard: 0, roule: 0 }, soloPts: 0 };
  const d = { w: 0, son: 0, o: null, msg: null, coup: 0, main: 1, joie: 0, choc: 0, noir: 0, saut: 0, fin: 0, partis: [], tomates: [], foule: 3, vus: new Set(), sieges: SIEGES.map((_, i) => ({ v: i < Math.ceil(P.e0) ? 1 : 0 })), der: -9, fou: 0, tache: [], ryt: 0, manque: -9 };
  let i0 = 0;                                                    // première note pas encore jugée
  const dire = (s, size = 24, l = 1.7, col = '#ffffff') => { d.msg = { s, col, size, t: 0, d: l }; }, dur = () => lerp(P.dur0, P.dur1, clamp(g.t / part.fin, 0, 1) ** P.pente);
  const avis = (s, col, size, l) => { d.avis = { s, col, size, l, t: 0 }; };
  const points = p => { g.s += Math.round(p); env.score(g.s); }, cote = () => env.side('×' + g.mult, g.e <= 1.2);
  env.side('×' + g.mult);

  /* ---------- Le son ---------- */
  const bat = (f, q, v = 1) => { snd.tone(150, 0.13, { v: 0.2 * v, to: 62 }); snd.noise(0.05, { v: 0.05 * v, f: 900 }); snd.tone(f, 0.24, { type: 'triangle', v: 0.13 * v }); if (q === 2) snd.tone(f * 2, 0.16, { v: 0.05 }); };
  const couine = () => { snd.tone(196, 0.3, { type: 'sawtooth', v: 0.07, to: 139 }); snd.tone(311, 0.12, { type: 'square', v: 0.025, to: 420, at: 0.04 }); };
  function musique() {                                           // les notes partent un peu d'avance, calées sur l'horloge du son quand elle existe
    const c = snd.ac?.currentTime, vrai = typeof c === 'number'; if (vrai) { const o = c - g.t; d.o = d.o == null || Math.abs(o - d.o) > 0.06 ? o : d.o + (o - d.o) * 0.01; }
    const lat = vrai ? clamp(+snd.ac.outputLatency || 0, 0, 0.09) : 0;
    for (; d.son < sons.length && sons[d.son].t < g.t + 0.13; d.son++) {
      const q = sons[d.son]; if (vrai && g.t > 0.5 && snd.ac.state !== 'running') continue; if (q.n > g.mult || q.noir && q.n > 1 && q.n !== 3) continue; const at = Math.max(0, vrai ? q.t + d.o - c - lat : q.t - g.t);
      if (q.bruit) snd.noise(q.d, { v: q.v, f: q.bruit, q: 0.6, at }); else snd.tone(q.f, q.d, { type: q.type, v: q.v, at });
    }
  }

  /* ---------- Le public et l'orchestre ---------- */
  function humeur(de) {
    const av = g.mult; g.e = Math.min(P.places, g.e + de); g.mult = clamp(Math.ceil(g.e), 1, P.places);
    if (g.mult > av) { const [x, y] = SIEGES[g.mult - 1]; d.sieges[g.mult - 1].v = 0; d.sieges[g.mult - 1].der = 0; fx.burst(x, y - 10, [OR, '#ffffff', TENUES[g.mult - 1]], 14, { sp: 170 }); fx.text(x, y + (g.mult > 4 ? 6 : -18), '×' + g.mult, OR, 26, 0.9); snd.good(); }
    else if (g.mult < av) { const k = av - 1, [x, y] = SIEGES[k]; d.partis.push({ k, x, y, vx: (x < TX ? -1 : 1) * 190, vy: -300, t: 0 }); }
    cote(); if (g.e <= 0) fini(false);
  }
  function faute(de, quoi, texte) {
    g.n[quoi]++; g.serie = 0; g.pile = 0; d.choc = 0.45; couine(); vib(28); fx.shake(4); if (texte) avis(texte, '#ffffff', 19, 0.75);
    const s = Math.random() < 0.5 ? -1 : 1; d.tomates.push({ s, y: 214 + Math.random() * 40, x: TX + s * (8 + Math.random() * 22), t: 0 }); humeur(-de * (quoi === 'vide' ? Math.max(P.durv * clamp(0.3 + g.t / 11, 0, 1), dur()) : quoi === 'reveil' ? Math.max(P.durr, dur()) : dur()));
  }
  function fini(gagne) {
    if (g.fini) return; if (g.solo?.etat === 'joue') encaisse(); g.fini = true; g.gagne = gagne; g.phase = 'fin'; env.end(1.6); const n = g.n;
    if (gagne) { snd.win(); vib([20, 30, 20, 30, 60]); for (let i = 0; i < 6; i++) fx.burst(50 + i * 60, 130 + (i % 2) * 40, [OR, '#ffffff', ROUGE, TEAL, BLEU], 14, { sp: 260, r: 5, life: 1.4, up: 60 }); }
    else { snd.tone(220, 0.9, { type: 'sawtooth', v: 0.09, to: 70 }); snd.thud(0.5); fx.shake(12); vib([40, 30, 70]); }
    g.verdict = gagne ? g.mult > 5 ? 'Ovation debout !' : g.mult > 3 ? 'Le public en redemande !' : 'Sauvé de justesse !' : n.reveil > 2 ? 'Laisse dormir les bonnets.' : n.vide > n.manque * 1.4 ? 'Tape seulement sur les notes.' : n.manque + n.vide > 0 && n.tard + n.tot > 6 && Math.abs(n.tard - n.tot) > 4 ? n.tard > n.tot ? 'Tape un peu plus tôt.' : 'Tape un peu plus tard.' : 'Tape quand la note touche la peau.';
  }

  /* ---------- Taper ---------- */
  function apprend(e) {                                          // le retard habituel du joueur (écran, son, doigt) se corrige en douceur : la moyenne de ses dix derniers coups, presque ignorée s'ils sont dispersés
    g.errs.push(e); if (g.errs.length > 10) g.errs.shift(); const n = g.errs.length, m = g.errs.reduce((a, b) => a + b, 0) / n; const v = g.errs.reduce((a, b) => a + (b - m) ** 2, 0) / n / n; g.dec = clamp(n < 3 ? 0 : m * m * m / (m * m + 2 * v + 1e-9), -P.comp, P.comp);
  }
  function touche(n, brut, retient = true) {
    const e = brut - g.dec, a = Math.abs(e), q = a <= P.pile ? 2 : a <= P.parfait ? 1 : 0; n.fait = q + 1; n.tf = g.t; g.serie++; d.joie = 0.35; bat(n.f, q); if (retient) apprend(brut); g.n[['bien', 'parfait', 'pile'][q]]++; if (!q) g.n[e < 0 ? 'tot' : 'tard']++;
    g.pile = q === 2 ? g.pile + 1 : q ? g.pile >> 1 : 0; points((P.base + q + (q === 2 ? Math.min(3, g.pile / 3 | 0) : 0)) * g.mult * (n.noir ? 2 : 1));
    avis(q === 2 ? g.pile > 2 ? `Pile ×${g.pile}` : 'Pile !' : q ? 'Parfait' : e < 0 ? 'Un peu tôt' : 'Un peu tard', q === 2 ? OR : '#ffffff', q === 2 ? 22 : q ? 19 : 16, 0.55);
    fx.ring(TX, TY, q === 2 ? OR : '#ffffff', 20, q === 2 ? 84 : 56, 0.35, q === 2 ? 9 : 5); fx.burst(TX, TY - 4, q === 2 ? [OR, '#ffffff'] : '#ffffff', 4 + q * 4, { sp: 170, up: 90 }); fx.shake(1 + q); vib(8 + q * 5);
    if (n.k === 'h') { g.tenu = n; n.der = n.T; } humeur(P.gain[q]);
  }
  function dore(n, brut) {                                       // solo : la cagnotte grossit à chaque étoile juste, une fausse note emporte tout
    const S = g.solo, a = Math.abs(brut - g.dec); if (!S || S.etat === 'fini') return;
    if (a > lerp(P.or[0], P.or[1], n.rang / 15)) { if (S.etat === 'joue') { S.etat = 'fini'; S.rate = true; g.n.couac++; couine(); d.choc = 0.5; fx.shake(6); vib(30); fx.burst(318, 505, [OR, '#ffffff'], 18, { sp: 220 }); avis('Couac !', '#ffffff', 26, 1); } else snd.tap(); return; }
    n.fait = a <= P.pile ? 3 : 2; n.tf = g.t; S.etat = 'joue'; S.n++; S.pot += Math.round(S.n * g.mult * (a <= P.pile ? P.soloPile : P.solo)); S.pop = 1; apprend(brut); d.joie = 0.4; bat(n.f, n.fait - 1, 0.9);
    fx.ring(TX, TY, OR, 16, 52 + S.n * 3, 0.32, 7); fx.burst(TX, TY - 4, [OR, '#ffffff'], 5 + S.n / 2, { sp: 160 + S.n * 8, up: 90 }); vib(10);
  }
  function encaisse() { const S = g.solo; S.etat = 'fini'; if (!S.pot) return; points(S.pot); g.soloPts += S.pot; snd.good(); fx.text(312, 520, '+' + S.pot, OR, 30, 1.1); fx.burst(312, 510, [OR, ROUGE, '#ffffff'], 16, { sp: 200 }); d.joie = 0.8; }
  function demarre(tape) { g.phase = 'jeu'; if (tape) touche(notes[0], 0, false); else notes[0].fait = -1; }
  function down() {
    if (g.fini) return; if (g.phase === 'attente') { d.coup = 1; return demarre(true); }
    if (g.t - d.der < 0.08 || g.tenu) return; d.der = g.t; d.coup = 1; d.main = -d.main;
    let n = null, m = 9; for (let i = i0; i < notes.length && notes[i].T < g.t + 0.4; i++) if (!notes[i].fait) { const e = Math.abs(g.t - notes[i].T - g.dec); if (e < m) { m = e; n = notes[i]; } }
    if (n?.k === 'o') { if (m <= n.demi) return dore(n, g.t - n.T); if (g.solo && g.solo.etat !== 'libre') return; }
    if (!n || m > P.bien) {                                      // une faute, un seul prix : trop tôt use la note, trop tard a déjà été payé
      const S = g.solo; if (S && g.t > S.s0 - 0.15 && g.t < S.s1) return snd.tap(); if (d.manque > g.t - 0.16) { d.manque = -9; avis('Trop tard !', '#ffffff', 18, 0.7); humeur(P.manque * (1 - P.frole) * dur()); return snd.tap(); }
      if (n && n.k !== 'c' && m < P.loin) { n.fait = -1; n.tf = g.t; g.n.tot++; return faute(P.manque * P.frole, 'manque', 'Trop tôt !'); } return faute(P.vide, 'vide', 'À vide !');
    }
    if (n.k === 'c') { n.fait = -2; n.tf = g.t; d.saut = 1; snd.noise(0.7, { v: 0.16, f: 4200, q: 0.5 }); return faute(P.reveil, 'reveil', 'Réveillé !'); }
    touche(n, g.t - n.T);
  }
  function up() {
    const n = g.tenu; if (!n) return; g.tenu = null; n.lache = g.t; if (g.t > n.T2 - 0.17) { g.n.roule++; points(3 * g.mult); snd.good(); avis('Roulement !', OR, 18, 0.8); fx.burst(TX, TY, [TEAL, '#ffffff'], 14); d.joie = 0.7; } else avis('Lâché trop tôt', '#ffffff', 16, 0.7);
  }

  function update(dt) {
    if (g.fini) { d.fin += dt; if (g.gagne) { g.t += dt; musique(); } anime(dt); return; }
    if (g.phase === 'attente') { if ((d.w += dt) > 2.6) demarre(false); anime(dt); return; }
    g.t += dt; musique();
    while (g.tab < tableaux.length - 1 && g.t >= tableaux[g.tab + 1].t0) g.tab++;
    // Chaque nouveauté s'annonce quand ses notes entrent sur la portée
    const pro = tableaux.find(q => q.t0 > g.t && q.t0 - g.t < P.vue * 0.8) || tableaux[g.tab], an = (k, tt, s, z) => { if (tt != null && !d.vus.has(k) && g.t > tt - P.vue * 0.8) { d.vus.add(k); dire(s, z); } };
    for (const q of [tableaux[g.tab], pro]) { const f = k => q.notes.find(n => n.k === k)?.T; if (!d.vus.has('c')) an('c', f('c'), 'Chut ! Ne tape pas les bonnets', 19); if (!d.vus.has('h')) an('h', f('h'), 'Roulement : garde appuyé', 21); if (q.nom === 'emballe') an('e' + q.k, q.t0, 'Octave s’emballe !', 27); if (q.nom === 'noir') an('n', q.t0 + (q.t1 - q.t0) / 2 + 0.6, 'Panne ! Même rythme, ×2', 22); if (q.nom === 'final') an('f', q.t0, 'Grand final !', 27); if (q.solo != null) an('s' + q.k, q.s0, q.k < 4 ? 'Solo ! Arrête-toi avant le couac' : 'Solo ! Jusqu’où iras-tu ?', 19); }
    const S = tableaux.find(q => q.solo != null && g.t > q.s0 - 0.2 && g.t < q.s1 + 0.1); if (S && g.solo?.id !== S.solo) g.solo = { id: S.solo, etat: 'libre', pot: 0, n: 0, s0: S.s0, s1: S.s1 - notes.find(n => n.solo === S.solo).demi };
    if (g.solo?.etat === 'joue' && g.t > g.solo.s1) encaisse();
    for (let i = i0; i < notes.length && notes[i].T < g.t; i++) {
      const n = notes[i]; if (n.fait) { if (i === i0) i0++; continue; } if (g.t - n.T - g.dec <= (n.k === 'o' ? n.demi : P.bien)) continue;
      n.fait = -1; n.tf = g.t; if (n.k === 'o') { if (g.solo?.etat === 'joue') encaisse(); } else if (n.k === 'x' || n.k === 'h') { d.manque = g.t; faute(P.manque, 'manque', 'Manquée !'); if (g.fini) return; }
    }
    if (g.tenu) {
      const n = g.tenu; while (n.der + n.demi < Math.min(g.t, n.T2)) { n.der += n.demi; points(g.mult); snd.tone(150, 0.06, { v: 0.1, to: 90 }); snd.tone(n.f * (n.der > n.T2 - n.demi * 2 ? 1.5 : 1), 0.08, { type: 'triangle', v: 0.06 }); d.coup = 1; d.main = -d.main; fx.burst(TX, TY - 4, TEAL, 2, { sp: 130, up: 60 }); }
      if (g.t - g.dec > n.T2 + 0.24) { g.tenu = null; faute(P.tenue, 'vide', 'Trop long !'); if (g.fini) return; }
    }
    if (g.t > part.fin + 0.35) return fini(true);
    anime(dt);
  }
  function anime(dt) {
    if (d.msg && (d.msg.t += dt) > d.msg.d) d.msg = null; if (d.avis && (d.avis.t += dt) > d.avis.l) d.avis = null; d.coup = Math.max(0, d.coup - dt * 7); d.joie = Math.max(0, d.joie - dt); d.choc = Math.max(0, d.choc - dt); d.saut = Math.max(0, d.saut - dt * 1.6); if (g.solo?.pop) g.solo.pop = Math.max(0, g.solo.pop - dt * 5);
    const q = tableaux[g.tab], noir = !g.fini && q.nom === 'noir' && !env.sans?.includes('noir') && g.t > (q.t0 + q.t1) / 2 - 0.15 && g.t < q.t1 - 0.1; d.noir = clamp(d.noir + (noir ? 4 : -4) * dt, 0, 1); d.fou = clamp(d.fou + (q.nom === 'emballe' && !g.fini ? 3 : -3) * dt, 0, 1);
    d.sieges.forEach((s, i) => { s.v = i < g.mult ? Math.min(1, s.v + dt * 2.2) : 0; }); d.foule += (3 + g.mult * 2.4 - d.foule) * dt * 1.5;
    for (const p of d.partis) { p.t += dt; p.vy += 800 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } if (d.partis.length) d.partis = d.partis.filter(p => p.t < 1.3);
    for (const p of d.tomates) if ((p.t += dt * 2.6) >= 1) { fx.burst(p.x, p.y, '#ff4b3a', 9, { sp: 130, r: 5 }); d.tache.push({ x: p.x, y: p.y, t: 0 }); snd.tone(300, 0.08, { v: 0.05, to: 90 }); } if (d.tomates.length) d.tomates = d.tomates.filter(p => p.t < 1); for (const p of d.tache) p.t += dt; if (d.tache.length) d.tache = d.tache.filter(p => p.t < 1.6);
    // Le battement affiché : temps écoulés, à partir de la table des croches
    while (d.ryt < T.length - 2 && T[d.ryt + 1] <= g.t) d.ryt++; g.temps = (d.ryt + clamp((g.t - T[d.ryt]) / (T[d.ryt + 1] - T[d.ryt]), 0, 1)) / 2;
  }

  /* ---------- Dessin ---------- */
  let SP = null, CH = null; const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }, oval = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
  const trait = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  const alea = n => { const q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); };
  function decor(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0; c.fillStyle = NUIT; c.fillRect(x0, y0, w, 330 - y0);
    dot(c, 200, 196, 104, '#3a3789'); dot(c, 200, 196, 82, '#4a46a0');                                                                 // toile peinte : le halo de scène est un disque de carton
    for (let i = 0; i < 26; i++) dot(c, x0 + alea(i) * w, 84 + alea(i + 0.4) * 200, 1.2 + alea(i + 0.8) * 1.8, i % 3 ? '#8f8ae0' : '#ffe9a8');
    for (const [x, l, r, col, a] of [[142, 126, 13, '#ff9d5c', 0], [258, 116, 10, '#7fd8c8', 2]]) { const q = Math.sin(t * 0.9 + a) * 5; trait(c, '#6a66bd', 1.6, [x, y0], [x + q, l]); dot(c, x + q, l, r, dark(col, 0.25)); dot(c, x + q - 1.5, l - 1.5, r - 1.5, col); if (!a) { c.strokeStyle = OR; c.lineWidth = 3; c.beginPath(); c.ellipse(x + q, l, r + 8, 5, -0.3, 0.1, Math.PI - 0.1); c.stroke(); } }
    c.fillStyle = dark(BOIS, 0.35); c.fillRect(x0, 205, w, 76); c.fillStyle = dark(BOIS, 0.12); c.fillRect(x0, 199, w, 14);               // gradin du fond
    c.fillStyle = BOIS; c.fillRect(x0, 280, w, y1 - 280); c.fillStyle = light(BOIS, 0.14); c.fillRect(x0, 280, w, 5);
    c.strokeStyle = dark(BOIS, 0.2); c.lineWidth = 2.5; c.lineCap = 'butt'; for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(200 + i * 46, 285); c.lineTo(200 + i * 70, 625); c.stroke(); } for (let i = 0; i < 22; i++) { const y = 300 + alea(i) * 310, k = Math.floor(alea(i + 5) * 12) - 6, e = lerp(46, 70, (y - 285) / 340); c.beginPath(); c.moveTo(200 + k * e, y); c.lineTo(200 + (k + 1) * e, y); c.stroke(); }
    c.fillStyle = 'rgba(255,214,140,.16)'; c.beginPath(); c.ellipse(200, 560, 150, 62, 0, 0, TAU); c.fill();
  }
  function rideaux(c, t) {
    const { x0, y0, x1 } = view, plis = (a, b, s) => { const n = Math.max(2, Math.round((b - a) / 17)), l = (b - a) / n; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? RIDEAU : dark(RIDEAU, 0.22); c.beginPath(); c.moveTo(a + i * l, y0); c.lineTo(a + (i + 1) * l + 0.6, y0); c.lineTo(a + (i + 1) * l + 0.6, 300 + Math.sin(t + i) * 2); c.quadraticCurveTo(a + (i + 0.5) * l, 310, a + i * l, 300 + Math.sin(t + i) * 2); c.fill(); } };
    plis(Math.min(x0, -4), 16); plis(384, Math.max(x1, 404));
    const n = 7, l = (x1 - x0) / n, h = 88; for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * l; oval(c, x, h - 14, l * 0.56, 27, OR); oval(c, x, h - 19, l * 0.56, 27, i % 2 ? RIDEAU : dark(RIDEAU, 0.14)); } c.fillStyle = dark(RIDEAU, 0.14); c.fillRect(x0, y0, x1 - x0, h - 20 - y0); c.fillStyle = dark(RIDEAU, 0.3); for (let i = 0; i <= n; i++) c.fillRect(x0 + i * l - 3, y0, 6, h - 22 - y0);
  }
  const LAITON = '#ffc93c', LD = '#c98a16';
  function instrument(c, k, b, f) {                              // b : 0 à 1, juste après son coup ; f : temps écoulés
    if (k === 0) { trait(c, LD, 13, [12, 14], [20, 6], [20, -20]); trait(c, LAITON, 9, [-9, 6], [2, 16], [16, 14], [20, 4], [20, -18]); c.fillStyle = LD; c.beginPath(); c.moveTo(13, -14); c.lineTo(27, -14); c.lineTo(40 + b * 3, -40 - b * 3); c.lineTo(4 - b * 3, -40 - b * 3); c.fill(); oval(c, 22, -40 - b * 3, 18 + b * 3, 7, LAITON); oval(c, 22, -40 - b * 3, 12 + b * 2, 4.4, dark(LD, 0.45)); }
    if (k === 1) { const w = 15 + b * 9; c.fillStyle = '#fff3d9'; c.fillRect(-w + 5, -2, w * 2 - 10, 20); c.fillStyle = '#b9a7d8'; for (let i = 0; i < 5; i++) c.fillRect(-w + 6 + i * (w * 2 - 14) / 4.4, -2, 2.4, 20); for (const s of [-1, 1]) { c.fillStyle = dark('#7a1fd0', 0.2); c.beginPath(); c.roundRect(s * w - 5, -5, 10, 27, 3); c.fill(); c.fillStyle = '#7a1fd0'; c.beginPath(); c.roundRect(s * w - 5, -6, 10, 24, 3); c.fill(); for (let i = 0; i < 3; i++) dot(c, s * w, -1 + i * 7, 1.9, '#ffffff'); } }
    if (k === 2) { const e = 6 + (1 - b) * 13; for (const s of [-1, 1]) { oval(c, s * e, 1.6, 7, 17, LD, s * 0.2); oval(c, s * e - 1, 0, 6, 16, LAITON, s * 0.2); oval(c, s * e, 0, 2.4, 5, LD); } }
    if (k === 3) { trait(c, LD, 6, [8, 5], [36, -2]); trait(c, LAITON, 3.6, [8, 4], [36, -3]); trait(c, LAITON, 3, [16, 3], [18, 12], [28, 9], [27, 0]); c.fillStyle = LAITON; c.beginPath(); c.moveTo(34, -5); c.lineTo(46 + b * 3, -16 - b * 2); c.lineTo(49 + b * 3, 8 + b * 2); c.fill(); oval(c, 47 + b * 3, -4, 4, 12 + b * 2, LD, -0.15); }
    if (k === 4) { c.fillStyle = dark(BOIS, 0.45); c.beginPath(); c.roundRect(-30, 12, 60, 12, 3); c.fill(); ['#e0284a', '#ff9d2e', '#ffd23f', '#3fc48a', '#3a8fe8', '#a06bf0'].forEach((q, i) => { c.fillStyle = dark(q, 0.25); c.beginPath(); c.roundRect(-29 + i * 10, 5 + i, 8.4, 17 - i * 2, 2.5); c.fill(); c.fillStyle = q; c.beginPath(); c.roundRect(-29 + i * 10, 3 + i, 8.4, 16 - i * 2, 2.5); c.fill(); }); const p = Math.floor(f * 2) % 2 ? 1 : -1; for (const s of [-1, 1]) { const y = s === p ? 6 - (1 - b) * 12 : -6; trait(c, '#ffffff', 2.4, [s * 18, -2], [s * 10, y]); dot(c, s * 10, y, 3.6, ROUGE); } }
    if (k === 5) { trait(c, '#7f8fb5', 6.4, [-6, -1], [34, 3]); trait(c, '#e8efff', 4, [-6, -2], [34, 2]); for (let i = 0; i < 4; i++) dot(c, 8 + i * 6, -0.5 + i * 0.6, 1.4, '#53618c'); }
  }
  function musicien(c, k, t) {
    const s = d.sieges[k], [x, y] = SIEGES[k], la = k < g.mult, f = g.temps || 0, bt = 1 - (f * (k % 2 ? 2 : 1) + (k === 2 ? 0.5 : 0)) % 1, joue = g.phase === 'jeu' && la, dort = k === 2 && joue && d.saut <= 0 && part.notes.some(n => n.k === 'c' && !n.fait && n.T - g.t < 2.4 && n.T > g.t - 0.1);
    oval(c, x + 5, y + 27, 26, 9, 'rgba(20,10,46,.25)');
    if (!la) { c.fillStyle = dark(BOIS, 0.42); c.beginPath(); c.roundRect(x - 15, y + 5, 30, 8, 3); c.fill(); trait(c, dark(BOIS, 0.42), 4, [x - 11, y + 10], [x - 12, y + 26]); trait(c, dark(BOIS, 0.42), 4, [x + 11, y + 10], [x + 12, y + 26]); c.fillStyle = '#5c57a8'; c.beginPath(); c.roundRect(x - 14, y - 19, 28, 20, 4); c.fill(); return; }   // chaise vide
    const u = back(clamp(s.v, 0, 1)), saut = d.saut > 0.3 ? Math.sin((d.saut - 0.3) / 0.7 * Math.PI) * 26 : 0; c.save(); c.translate(x, y - (1 - clamp(s.v * 1.6, 0, 1)) * 150 - saut - (joue ? Math.abs(Math.sin(f * Math.PI)) * 4 : 0)); c.scale(1.34 * lerp(1.15, 1, u), 1.34 * u + 0.001); if (dort) c.rotate(0.22 + Math.sin(t * 2) * 0.05); else if (joue) c.rotate(Math.sin(f * Math.PI + k) * 0.06);
    const G = SIEGES[k][0] > TX && (k === 0 || k === 3 || k === 5); if (G) c.scale(-1, 1);
    pepin(c, { t: dort ? 0.02 : t + k, suit: TENUES[k], mood: d.saut > 0 ? 'peur' : d.choc > 0.2 ? 'peur' : g.gagne ? 'joie' : 'ok', flap: g.gagne ? 0.5 + 0.5 * Math.sin(t * 9 + k) : 0 }); instrument(c, k, joue && !dort ? clamp(bt, 0, 1) ** 2 : 0, f); if (dort) bonnet(c, 0, -20, 1); c.restore();
    if (dort) for (let i = 0; i < 2; i++) { const v = (t * 0.7 + i * 0.5) % 1; label(c, 'z', x + (x < TX ? 18 : -18) + v * 8, y - 40 - v * 20, 12 + v * 6, '#ffffff'); }
  }
  function bonnet(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = dark(BLEU, 0.2); c.beginPath(); c.moveTo(-13, 4); c.quadraticCurveTo(-6, -20, 12, -12); c.quadraticCurveTo(24, -8, 22, 6); c.quadraticCurveTo(16, -4, 12, 4); c.fill(); c.fillStyle = BLEU; c.beginPath(); c.moveTo(-13, 3); c.quadraticCurveTo(-8, -18, 9, -12); c.quadraticCurveTo(14, -6, 10, 3); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-15, 1, 28, 6.5, 3.2); c.fill(); dot(c, 22, 7, 4.6, '#ffffff'); c.restore(); }
  function chef(c, t) {
    const f = g.temps || 0, jeu = g.phase === 'jeu', p = f % 1, k = Math.floor(f) % 4, b = jeu ? 1 - p : 0, F = d.fou, x = TX, y = 208 - (jeu ? Math.abs(Math.sin(f * Math.PI)) * (3 + F * 6) : 0);
    box(c, x, 297, 84, 34, 30, '#7c3fb0', 6); c.fillStyle = OR; c.fillRect(x - 42, 262, 84, 4);
    const V = [[0, 26], [-30, 6], [34, 0], [6, -34]], a = V[(k + 3) % 4], z = V[k], q = ease(clamp(p * 1.6, 0, 1)), bx = lerp(a[0], z[0], q), by = lerp(a[1], z[1], q);   // battue à quatre temps
    c.save(); c.translate(x, y); c.scale(0.86, 0.86); const col = F > 0 ? `rgb(255,${Math.round(93 - 40 * F)},${Math.round(115 - 60 * F)})` : '#ff5d73', C = F > 0.5 ? '#ff3b4e' : '#ff5d73';
    if (F > 0) for (const s of [-1, 1]) for (const e of [0, 1]) { const w = t * 13 + e * 2 + s; trait(c, dark(C, 0.16), 11, [s * 24, 4 + e * 8], [s * (50 + e * 8) * F, -12 + e * 26 + Math.sin(w) * 14], [s * (70 + e * 4) * F, -30 + e * 34 + Math.sin(w + 0.6) * 24 * F]); dot(c, s * (70 + e * 4) * F, -30 + e * 34 + Math.sin(w + 0.6) * 24 * F, 6, light(C, 0.3)); }
    const main = i => { const s = i < 3 ? -1 : 1, m = i % 3; if (g.gagne) return m ? [s * (24 + m * 16), 44] : [s * 56, -40 + Math.sin(t * 9 + i) * 10]; if (F > 0.2) { const w = t * 12 + i * 1.7; return [s * (34 + m * 13), 14 + m * 8 + Math.sin(w) * 26 * F]; } if (i === 3) return jeu ? [52 + bx * 0.5, -8 + by] : [56, -34 + Math.sin(t * 2) * 3]; if (i === 0) return jeu ? [-52 - bx * 0.3, 4 + by * 0.5] : [-54, -20 + Math.sin(t * 2) * 3]; return [s * (22 + m * 12), 42]; };
    octave(c, { t, col: C, mood: g.gagne ? 'content' : g.phase === 'fin' ? 'grogne' : F > 0.3 ? 'effort' : d.choc > 0 ? 'grogne' : jeu && g.mult > 3 ? 'content' : 'grogne', arms: main, look: Math.sin(t * 1.1) * 0.6 });
    const m = main(3), wa = -0.7 + (jeu ? b * 0.6 : 0); c.save(); c.translate(m[0], m[1]); c.rotate(wa); trait(c, '#ffffff', 4, [-4, 0], [34, 0]); dot(c, -4, 0, 5, OR); c.restore();
    c.fillStyle = ENCRE; c.beginPath(); c.moveTo(0, 27); c.lineTo(-15, 19); c.lineTo(-15, 35); c.closePath(); c.moveTo(0, 27); c.lineTo(15, 19); c.lineTo(15, 35); c.closePath(); c.fill(); dot(c, 0, 27, 4, OR);
    if (g.phase === 'fin' && !g.gagne) for (const [i, j] of [[-18, -34], [14, -44], [26, -14]]) { dot(c, i, j, 9, '#ff4b3a'); dot(c, i - 2, j - 2, 4, '#ff8f6b'); } c.restore();
  }
  function portee(c) {
    if (!CH) { CH = [0, -14, -7, 0, 7, 14].map((e, k) => { const p = new Path2D(); RUBAN.slice(0, -6).forEach(([x, y], i) => { const n = RUBAN[Math.min(RUBAN.length - 1, i + 1)], m = RUBAN[Math.max(0, i - 1)], a = Math.atan2(n[1] - m[1], n[0] - m[0]), X = x - Math.sin(a) * (k ? e : 0), Y = y + Math.cos(a) * (k ? e : 0); i ? p.lineTo(X, Y) : p.moveTo(X, Y); }); return p; }); }
    c.lineCap = 'butt'; c.lineJoin = 'round'; c.save(); c.translate(3, 7); c.strokeStyle = 'rgba(20,10,46,.28)'; c.lineWidth = 48; c.stroke(CH[0]); c.restore(); c.strokeStyle = '#d9b98a'; c.lineWidth = 50; c.stroke(CH[0]); c.strokeStyle = PAPIER; c.lineWidth = 44; c.stroke(CH[0]); c.strokeStyle = '#e3cda4'; c.lineWidth = 1.8; for (let k = 1; k < 6; k++) c.stroke(CH[k]);
    // Les temps avancent avec les notes : grande barre au début de la mesure, petite sur chaque temps
    for (let i = Math.max(0, d.ryt - 1); i < T.length && T[i] < g.t + P.vue; i++) { if (i % 2) continue; const u = (T[i] - g.t) / P.vue; if (u < 0.06) continue; const [x, y, a] = place(u), h = i % 8 ? 9 : 20; trait(c, i % 8 ? '#cfae78' : '#b98f52', i % 8 ? 3 : 4, [x - Math.sin(a) * h, y + Math.cos(a) * h], [x + Math.sin(a) * h, y - Math.cos(a) * h]); }
  }
  function tete(c, x, y, r, col, oeil, t) {                      // une tête de note : ovale penché, deux yeux
    oval(c, x + 1, y + 3, r * 1.18, r * 0.92, dark(col, 0.42), -0.3); oval(c, x, y, r * 1.18, r * 0.92, col, -0.3); oval(c, x - r * 0.45, y - r * 0.42, r * 0.34, r * 0.17, light(col, 0.45), -0.4);
    if (oeil) for (const q of [-4.4, 4.4]) { dot(c, x + q, y - 0.5, 3.4, '#ffffff'); dot(c, x + q + 0.7, y + 0.4, 1.7, ENCRE); }
  }
  function etoile(c, x, y, r, col, a = 0) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const q = -Math.PI / 2 + a + i * Math.PI / 5, l = i % 2 ? r * 0.52 : r; c.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); } c.closePath(); c.fill(); }
  function dessineNotes(c, t) {
    const L = []; for (let i = Math.max(0, i0 - 3); i < notes.length && notes[i].T < g.t + P.vue; i++) { const n = notes[i]; if (n.fait || n.k === 'o' && g.solo?.id === n.solo && g.solo.etat === 'fini') continue; L.push(n); }
    const f = (g.temps || 0) * 2, saute = Math.abs(Math.sin(f * Math.PI / 2)) * 5, ou = n => { const u = (n.T - g.t) / P.vue, [x, y] = place(u), e = clamp((1 - u) * 9, 0, 1); return [x + Math.min(0, u) * -240, y - saute - (u < 0.07 ? Math.sin(clamp(u / 0.07, 0, 1) * Math.PI) * 16 : 0), e]; };
    if (g.tenu) L.unshift(g.tenu);
    for (const n of L) if (n.k === 'h') { const a = clamp((n.T - g.t) / P.vue, 0, 1), b = clamp((n.T2 - g.t) / P.vue, 0, 1); for (const [w, col, o] of [[27, dark(TEAL, 0.42), 3], [25, TEAL, 0], [7, light(TEAL, 0.45), -5]]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let k = 0; k <= 16; k++) { const [x, y] = place(lerp(a, b, k / 16)); c.lineTo(x, y + o); } c.stroke(); } if (n.T2 - g.t < P.vue) { const [x, y] = place(b); dot(c, x, y, 15, '#ffffff'); dot(c, x, y, 9, TEAL); } }
    for (let i = L.length - 1; i >= 0; i--) {
      const n = L[i], [x, y, e] = ou(n); if (e < 0.05 || n === g.tenu) continue; const s = e;
      if (n.k === 'o') { const r = lerp(21, 14.5, n.rang / 15); etoile(c, x + 1, y + 3, r * s, dark(OR, 0.5), Math.sin(t * 5 + n.id) * 0.15); etoile(c, x, y, r * s, OR, Math.sin(t * 5 + n.id) * 0.15); etoile(c, x - 1, y - 1, r * s * 0.5, '#fff3c4', Math.sin(t * 5 + n.id) * 0.15); continue; }
      if (n.k === 'c') { c.save(); c.translate(x, y + saute); c.scale(s, s); oval(c, 1, 4, 20, 15, dark(MAUVE, 0.45)); oval(c, 0, 1, 20, 15, MAUVE); c.strokeStyle = ENCRE; c.lineWidth = 2.6; c.lineCap = 'round'; for (const q of [-7, 6]) { c.beginPath(); c.arc(q, 0, 3.8, 0.25, Math.PI - 0.25); c.stroke(); } dot(c, -0.5, 8, 2.4, ENCRE); bonnet(c, 1, -11, 1.05); c.restore(); const v = (t * 0.8 + n.id * 0.3) % 1; label(c, 'z', x + 20 + v * 5, y - 24 - v * 12, (10 + v * 5) * s, '#ffffff'); continue; }
      const cr = n.contre || n.lie || L.some(q => q.lie && q.idx === n.idx + 1), col = n.k === 'h' ? TEAL : cr ? '#e8480c' : '#3a1f78', r = 14.5 * s, hx = x + r * 1.02, hy = y - 34 * s;
      const pas = Math.sin(f * Math.PI) * 4; for (const q of [-5, 5]) trait(c, dark(col, 0.35), 3.4 * s, [x + q, y + r * 0.7], [x + q + (q > 0 ? pas : -pas), y + r * 0.7 + 8 * s]);
      if (n.k !== 'h') { trait(c, dark(col, 0.25), 4.4 * s, [hx, y - 3], [hx, hy]); const suiv = L.find(q => q.lie && q.idx === n.idx + 1); if (suiv) { const [X, Y, E] = ou(suiv); if (E > 0.6) trait(c, dark(col, 0.25), 8, [hx, hy + 2], [X + 14.8 * E, Y - 32 * E]); } else if (cr && !n.lie) { c.fillStyle = dark(col, 0.25); c.beginPath(); c.moveTo(hx - 1, hy - 2); c.quadraticCurveTo(hx + 4, hy + 9, hx + 13, hy + 13); c.quadraticCurveTo(hx + 14, hy + 21, hx + 8, hy + 26); c.quadraticCurveTo(hx + 9, hy + 15, hx - 1, hy + 11); c.fill(); } }
      tete(c, x, y, r, col, s > 0.7, t);
    }
    for (let i = Math.max(0, i0 - 8); i < notes.length && notes[i].T < g.t + 0.4; i++) {   // jugées : la bonne s'envole vers l'orchestre, la ratée roule en bas de la peau
      const n = notes[i]; if (!n.fait || n.k === 'o' && n.fait < 0) continue; const q = g.t - n.tf; if (q > 0.6 || q < 0) continue;
      if (n.fait > 0) { const u = q / 0.45; if (u < 1) { const x = lerp(TX + 20, 384, u), y = TY - Math.sin(u * 2) * 90, r = 12 * (1 - u); if (n.k === 'o') etoile(c, x, y, r * 1.3, OR, u * 5); else tete(c, x, y, r, n.k === 'h' ? TEAL : n.contre ? '#e8480c' : '#3a1f78', false, t); } }
      else { const X = TX + 34 + q * 130, Y = TY + 10 + q * q * 260; c.save(); c.globalAlpha = 1 - q / 0.6; c.translate(X, Y); c.rotate(q * 9); tete(c, 0, 0, 13, '#8d83ad', false, t); c.restore(); }
    }
  }
  function tambour(c, t) {
    const x = TX, b = d.coup, m = g.phase === 'fin' ? g.gagne ? 'joie' : 'ko' : d.choc > 0 ? 'ko' : d.joie > 0 ? 'joie' : 'ok', dy = b * 3;
    // Pépin se tient derrière le tambour, un peu à droite : la portée arrive par la gauche
    oval(c, x + 8, 594, 62, 22, 'rgba(20,10,46,.3)'); c.save(); c.translate(x + 26, 497 + dy); c.rotate(0.05 - b * 0.05 * d.main); c.scale(1.4, 1.4 - b * 0.07); pepin(c, { t, mood: m, flap: g.gagne && g.fini ? 0.6 + 0.4 * Math.sin(t * 10) : 0.15 });
    c.fillStyle = dark(BLEU, 0.25); c.beginPath(); c.roundRect(-11, -36, 22, 17, 3); c.fill(); c.fillStyle = BLEU; c.beginPath(); c.roundRect(-11, -37, 16, 17, 3); c.fill(); c.fillStyle = OR; c.fillRect(-12, -23, 24, 4); dot(c, 0, -38, 3.6, '#ffffff'); dot(c, 0, -30, 3.2, OR); c.restore();
    cyl(c, x, 582, 50, 26, ROUGE); trait(c, OR, 2.6, ...[-46, -30, -14, 2, 18, 34, 46].map((q, i) => [x + q, (i % 2 ? 596 : 572) + Math.sqrt(Math.max(0, 1 - (q / 50) ** 2)) * 20]));
    oval(c, x, 556, 51, 34, OR); oval(c, x, 553 + b * 2, 47, 31, '#fff8ea'); oval(c, x, 553 + b * 2, 27, 18, '#f3dcb0'); oval(c, x, 553 + b * 2, 21, 14, '#fff8ea');
  }
  function baguettes(c) { for (const s of [-1, 1]) { const b = s === d.main ? d.coup : 0, hx = TX + 26 + s * 25, hy = 506, tx = TX + 24 + s * (24 - b * 14), ty = lerp(528, 548, b); trait(c, '#8a4b22', 6, [hx, hy + 1], [tx, ty + 1]); trait(c, '#ffd9a0', 4, [hx, hy], [tx, ty]); dot(c, tx, ty, 6.5, ROUGE); dot(c, tx - 1.6, ty - 1.8, 2.2, '#ff8b9d'); dot(c, hx, hy, 5.6, '#ffffff'); } }
  function salle(c, t) {                                         // le public, de dos : la salle se remplit quand la fanfare grossit
    const { x0, x1, y1 } = view, n = Math.ceil((x1 - x0) / 50); c.fillStyle = '#35071a'; c.fillRect(x0, 628, x1 - x0, y1 - 628); c.fillStyle = OR; c.fillRect(x0, 622, x1 - x0, 7); c.fillStyle = dark(OR, 0.35); c.fillRect(x0, 629, x1 - x0, 5);
    for (let i = 0; i < 6; i++) { const x = 30 + i * 68; c.fillStyle = dark(RIDEAU, 0.35); c.beginPath(); c.arc(x, 625, 13, Math.PI, TAU); c.fill(); c.fillStyle = '#fff0b8'; c.beginPath(); c.arc(x, 625, 8, Math.PI, TAU); c.fill(); }
    let k = 0; for (const [r, y, e] of [[0, 684, 1], [1, 738, 1.2], [2, 800, 1.4]]) { if (y - 40 > y1) break; for (let i = 0; i <= n; i++) {
      const x = x0 + (i + (r % 2 ? 0 : 0.5)) * 50, q = (i * 7 + r * 5) % 11 / 11 * 17 + r * 0.6; c.fillStyle = '#5a1030'; c.beginPath(); c.roundRect(x - 23, y + 4, 46, 60, 9); c.fill(); if (q > d.foule) continue; const h = Math.abs(Math.sin(((g.temps || t * 0.5) + (k++ % 2) * 0.5) * Math.PI)) * (g.gagne ? 16 : 1 + g.mult * 1.1) + (g.gagne ? 8 : 0);
      c.drawImage(SP.tetes[(i * 3 + r) % SP.tetes.length], x - 36 * e, y - h - 34 * e, 72 * e, 72 * e); } }
  }
  function spectateur(c, m, i) {
    const col = ['#8a4fd0', '#2f8f7a', '#d06a3a', '#3a72c8', '#c04a80'][i], o = i % 5; c.lineCap = 'round';
    if (o === 0) for (const s of [-1, 1]) { trait(c, dark(col, 0.2), 4, [m + s * 7, m - 14], [m + s * 13, m - 27]); dot(c, m + s * 13, m - 28, 4.5, light(col, 0.35)); } if (o === 1) for (const s of [-1, 1]) dot(c, m + s * 14, m - 13, 8, dark(col, 0.12));
    c.fillStyle = dark(col, 0.35); c.beginPath(); c.roundRect(m - 21, m + 9, 42, 30, 13); c.fill(); dot(c, m + 1, m + 1, 18.5, dark(col, 0.32)); dot(c, m - 1, m - 1, 17.5, dark(col, 0.12)); oval(c, m - 7, m - 9, 6, 4, light(col, 0.12), -0.5);
    if (o === 2) { c.fillStyle = ENCRE; c.beginPath(); c.roundRect(m - 12, m - 30, 24, 18, 3); c.fill(); c.fillRect(m - 18, m - 15, 36, 5); c.fillStyle = ROUGE; c.fillRect(m - 12, m - 19, 24, 4); } if (o === 3) { trait(c, dark(col, 0.2), 5, [m, m - 16], [m + 3, m - 26], [m + 9, m - 27]); } if (o === 4) { dot(c, m, m - 19, 8, dark(col, 0.25)); oval(c, m, m - 13, 9, 3, OR); }
  }
  function draw(c, t) {
    SP ??= { tetes: [0, 1, 2, 3, 4].map(i => sprite(72, (q, m) => spectateur(q, m, i))) }; const { x0, y0, x1, y1 } = view;
    decor(c, t); for (const k of [4, 5]) musicien(c, k, t); chef(c, t); for (const k of [2, 3, 0, 1]) musicien(c, k, t);
    for (const p of d.partis) { c.save(); c.translate(p.x, p.y); c.rotate(p.t * 7 * Math.sign(p.vx)); c.scale(1.2, 1.2); pepin(c, { t, mood: 'ko', suit: TENUES[p.k], flap: 1 }); c.restore(); }
    for (const p of d.tache) { c.globalAlpha = clamp((1.6 - p.t) / 0.5, 0, 1); dot(c, p.x, p.y + p.t * 6, 8, '#ff4b3a'); dot(c, p.x + 6, p.y + 5 + p.t * 9, 5, '#e02f22'); c.globalAlpha = 1; }
    for (const p of d.tomates) { const x = lerp(TX + p.s * 230, p.x, p.t), y = p.y - Math.sin(p.t * Math.PI) * 34; dot(c, x + 1, y + 2, 9, '#b32318'); dot(c, x, y, 8.5, '#ff4b3a'); oval(c, x, y - 7, 5, 2.4, '#3f9e4d'); }
    rideaux(c, t); if (d.noir > 0) { c.globalAlpha = 0.45 * d.noir; c.fillStyle = '#150a33'; c.fillRect(x0, 88, x1 - x0, 197); c.globalAlpha = 1; } portee(c); if (d.noir < 0.5) salle(c, t); tambour(c, t); dessineNotes(c, t); baguettes(c);
    if (d.noir > 0) {                                            // panne : le bas de la portée disparaît, seule reste la lampe du tambour
      if (d.noir >= 0.5) salle(c, t); c.globalAlpha = d.noir; c.fillStyle = '#150a33'; c.beginPath(); c.moveTo(x0, y1); c.lineTo(x0, 372); for (let i = 0, l = (x1 - x0) / 9; i < 9; i++) c.quadraticCurveTo(x0 + (i + 0.5) * l, 346 + (i % 2) * 12 + Math.sin(t * 1.5 + i) * 3, x0 + (i + 1) * l, 372); c.lineTo(x1, y1); c.closePath(); c.moveTo(TX + 62, 545); c.ellipse(TX, 545, 62, 60, 0, 0, TAU); c.fill('evenodd'); c.globalAlpha = 1; c.globalAlpha = d.noir; for (const x of [70, 330]) { const k = Math.sin(t * 1.7 + x) > 0.97 ? 0.15 : 1; for (const q of [-7, 7]) oval(c, x + q, 660, 4, 5 * k, '#ffe9a8'); } c.globalAlpha = 1;
    }
    const A = d.avis; if (A && !g.fini) { const u = A.t / A.l; c.globalAlpha = u > 0.7 ? clamp((1 - u) / 0.3, 0, 1) : 1; label(c, A.s, 324, 578 - 10 * ease(clamp(u * 2, 0, 1)), A.size * back(clamp(u / 0.18, 0, 1)), A.col); c.globalAlpha = 1; }
    const S = g.solo; if (S?.etat === 'joue') { const q = 1 + (S.pop || 0) * 0.25; label(c, 'Solo', 330, 474, 15, '#ffffff'); label(c, '' + S.pot, 330, 500, Math.min(26 + S.n, 38) * q, OR); }
    if (g.fini) {
      if (!g.gagne) { const u = ease(clamp((d.fin - 0.15) / 0.7, 0, 1)), Y = lerp(y0 - 30, 612, u); c.fillStyle = dark(RIDEAU, 0.2); c.fillRect(x0, y0, x1 - x0, Math.max(0, Y - y0)); const n = Math.round((x1 - x0) / 26), l = (x1 - x0) / n; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? RIDEAU : dark(RIDEAU, 0.2); c.beginPath(); c.rect(x0 + i * l, y0, l + 0.6, Math.max(0, Y - y0)); c.arc(x0 + (i + 0.5) * l, Y, l / 2, 0, Math.PI); c.fill(); } c.fillStyle = OR; c.fillRect(x0, Y - 14, x1 - x0, 6); }
      if (d.fin > 0.45) label(c, g.verdict, W / 2, g.gagne ? 122 : 300, 20 * back(clamp((d.fin - 0.45) / 0.25, 0, 1)));
    } else if (d.msg) { const q = d.msg; c.globalAlpha = clamp((q.d - q.t) / 0.2, 0, 1); label(c, q.s, W / 2, 112, q.size * back(clamp(q.t / 0.18, 0, 1)), q.col); c.globalAlpha = 1; }
  }
  return { g, update, draw, down, up, cancel: up, hint: [W / 2, 640] };
}
