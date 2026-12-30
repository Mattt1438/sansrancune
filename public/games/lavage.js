// Grand lavage : une station spatiale, des engins crasseux, 75 secondes. Livrer dès 90 % ou fignoler ?
import { W, H, TAU, clamp, lerp, ease, back, light, dark, label, sprite, rng, nf } from '../core.js';
import { pepin, octave } from '../perso.js';

const INK = '#1b1035', WH = '#ffffff', CO = '#ff5a4a', BL = '#3f7bff', VI = '#8a55ea', JA = '#ffc93a', RO = '#ff7fbd', MI = '#22b88a', CY = '#4fd4ff';
const DUR = 75, CX = 200, CY0 = 304, C = 8, GW = 42, GH = 46, N = GW * GH, SPR = 372;
const DUST = 1, BOUE = 2, GRAS = 3, CROUTE = 4, COLLE = 5, HP = [0, 0.7, 4.6, 1.5, 18, 1];
const POW = 21, RJ = 32, VIDE = 3.6, PLEIN = 0.7, SEUIL = 0.25, PATIENCE = 17, KLAXON = 4, OK = 0.9, FINALE = 22;   // FINALE : tout engin qui arrive dans les 22 dernières secondes est en or
const BASE = 200, PENTE = 150, ECART = 450;                                          // la prime Nickel d'un engin
const BELL = [343, 606], SAVON = [57, 606];
const PTS = 250, LIVRE = 50, CHAT = 200, SERIE = 40, LIMACE = 25, TACHE = 20, REPOS = 0.4, TRESOR = 300, REVEIL = 0.2, VLIM = 45, SEC = 0.1;
const yJet = y => y < 540 ? y - 70 : y - Math.max(0, 610 - y);                    // l'eau tape au-dessus du doigt, et dessous sur la cloche et le savon
const cx = i => (i % GW - GW / 2 + 0.5) * C, cy = i => (Math.floor(i / GW) - GH / 2 + 0.5) * C;
const cell = (x, y) => { const a = Math.floor(x / C + GW / 2), b = Math.floor(y / C + GH / 2); return a < 0 || b < 0 || a >= GW || b >= GH ? -1 : b * GW + a; };
const AUTOUR = [-GW - 1, -GW, -GW + 1, -1, 1, GW - 1, GW, GW + 1];

/* ---------- Formes : les mêmes servent au dessin, à la crasse et à la logique ---------- */
function inside([k, ...p], x, y) {
  if (k === 'e') { const [a, b, rx, ry, r = 0] = p, u = x - a, v = y - b, cs = Math.cos(r), sn = Math.sin(r); return ((u * cs + v * sn) / rx) ** 2 + ((v * cs - u * sn) / ry) ** 2 < 1; }
  if (k === 'r') { const [a, b, w, h, r] = p, u = Math.max(a + r - x, x - a - w + r, 0), v = Math.max(b + r - y, y - b - h + r, 0); return x > a && x < a + w && y > b && y < b + h && u * u + v * v < r * r; }
  let o = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) o = !o;
  return o;
}
function trace(c, [k, ...p]) {
  c.beginPath();
  if (k === 'e') c.ellipse(p[0], p[1], p[2], p[3], p[4] || 0, 0, TAU);
  else if (k === 'r') c.roundRect(...p);
  else { for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
}
const bord = (b, a) => b.r * (1 + 0.16 * Math.sin(3 * a + b.p) + 0.09 * Math.sin(5 * a + b.p * 2.7));   // contour irrégulier d'une tache
const blob = (c, b, k = 1, dx = 0, dy = 0) => { c.beginPath(); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, r = bord(b, a) * k; c.lineTo(b.x + dx + Math.cos(a) * r, b.y + dy + Math.sin(a) * r); } c.closePath(); };

/* ---------- Pinceaux ---------- */
const el = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
const re = (c, x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const po = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const li = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const arc = (c, col, w, x, y, rx, ry, a, b) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, a, b); c.stroke(); };
const vol = (c, s, col, dx = -7, dy = -9, more) => { trace(c, s); c.fillStyle = dark(col, 0.27); c.fill(); c.save(); c.clip(); c.save(); c.translate(dx, dy); trace(c, s); c.fillStyle = col; c.fill(); c.restore(); more?.(c); c.restore(); };
const boule = (c, x, y, r, col) => vol(c, ['e', x, y, r, r], col, -r * 0.18, -r * 0.2, c => el(c, x - r * 0.36, y - r * 0.42, r * 0.26, r * 0.18, light(col, 0.6), -0.6));

/* ---------- Les engins : zone à laver, places du chat, dessin ---------- */
const ENGINS = {
  soucoupe: { nom: 'Soucoupe', cols: [VI, CO, BL], zone: [['e', 0, -48, 88, 84], ['e', 0, 78, 92, 38], ['e', 0, 32, 162, 62]], chats: [[-104, 6], [104, 6], [8, -112]],
    draw(c, k) {
      for (const s of [-1, 1]) { li(c, dark(k, 0.55), 11, s * 60, 90, s * 96, 150); el(c, s * 98, 154, 22, 9, INK); el(c, s * 98, 151, 20, 7, dark(k, 0.4)); }
      vol(c, this.zone[1], dark(k, 0.3)); el(c, 0, 92, 46, 17, JA); el(c, 0, 90, 36, 12, light(JA, 0.6));
      vol(c, this.zone[0], '#7fdcff', -8, -8, c => {
        el(c, 4, -10, 46, 50, '#52c94f'); el(c, 0, -36, 40, 34, '#7be35f');                                    // le pilote, révélé par le jet
        for (const s of [-1, 1]) { li(c, '#52c94f', 5, s * 14, -64, s * 22, -90); boule(c, s * 22, -94, 8, RO); el(c, s * 15, -38, 12, 14, WH); el(c, s * 15 + 2, -36, 6, 8, INK); }
        arc(c, INK, 4, 1, -22, 9, 6, 0.2, Math.PI - 0.2);
        el(c, -48, -88, 13, 30, 'rgba(255,255,255,.75)', 0.75);
      });
      vol(c, this.zone[2], k, -6, -12, c => { arc(c, light(k, 0.55), 9, 0, 16, 138, 40, Math.PI * 1.08, Math.PI * 1.45); arc(c, WH, 11, 0, 20, 158, 58, 0.25, Math.PI - 0.25); });
      for (let i = 0; i < 7; i++) { const a = Math.PI * (0.13 + i * 0.123); boule(c, Math.cos(a) * 128, 28 + Math.sin(a) * 34, 10, i % 2 ? JA : WH); }
    } },
  van: { nom: 'Van d’Octave', cols: [CO, BL, MI], zone: [['r', -122, -104, 252, 110, 40], ['r', -152, -26, 304, 128, 34]], chats: [[-104, -8], [104, -74], [-86, -78]],
    draw(c, k) {
      li(c, INK, 6, -78, -104, -78, -120, 92, -120, 92, -104); vol(c, ['r', -96, -138, 206, 20, 10], JA, 0, -7); re(c, -40, -138, 14, 13, CO); re(c, 40, -138, 14, 13, CO);
      for (const x of [-92, 92]) { re(c, x - 34, 84, 68, 44, INK, 14); vol(c, ['r', x - 28, 92, 56, 40, 12], WH, -6, -6); po(c, JA, x - 20, 132, x + 20, 132, x, 158); po(c, WH, x - 10, 132, x + 10, 132, x, 146); }
      vol(c, this.zone[0], '#fff4e2', -7, -8);
      vol(c, this.zone[1], k, -7, -10, c => { re(c, -160, 20, 330, 13, WH); re(c, -160, 38, 330, 6, light(k, 0.45)); });
      li(c, dark(k, 0.35), 3, 66, -20, 66, 82, 132, 82); re(c, 76, 52, 22, 8, WH, 4);
      re(c, -108, -86, 58, 56, INK, 14); re(c, -102, -80, 46, 44, CY, 10); po(c, light(CY, 0.65), -98, -40, -78, -80, -66, -80, -86, -40);
      re(c, -38, -90, 152, 66, INK, 16); re(c, -32, -84, 140, 54, '#2f8fd6', 11);
      c.save(); c.beginPath(); c.roundRect(-32, -84, 140, 54, 11); c.clip(); c.translate(38, -42); c.scale(0.92, 0.92); octave(c, { mood: this.mood || 'grogne', t: 0, col: k === CO ? VI : '#ff5d73', look: -0.8 }); c.restore();
      boule(c, -130, 60, 17, JA); el(c, -130, 60, 9, 9, WH); re(c, -150, 86, 300, 12, WH, 6);
      for (let i = 0; i < 5; i++) el(c, 6 + Math.cos(i * TAU / 5) * 9, 60 + Math.sin(i * TAU / 5) * 9, 7.5, 7.5, WH); el(c, 6, 60, 6, 6, JA);
    } },
  baleine: { nom: 'Baleine', cols: [BL, VI, '#19b5c9'], zone: [['e', 126, -76, 40, 17, 0.75], ['e', 88, -88, 38, 16, -0.55], ['e', 98, -18, 46, 66, 0.35], ['e', -22, 26, 134, 92]], chats: [[-70, -46], [38, -32], [-8, -46]], vole: 1,
    draw(c, k) {
      vol(c, this.zone[0], dark(k, 0.1), -5, -5); vol(c, this.zone[1], dark(k, 0.06), -5, -5); vol(c, this.zone[2], k, -8, -4);
      vol(c, this.zone[3], k, -5, -10, c => {
        el(c, -44, 104, 126, 62, dark('#e8f3ff', 0.1)); el(c, -50, 98, 122, 58, '#eef6ff'); for (let i = 0; i < 6; i++) arc(c, dark('#e8f3ff', 0.2), 4, -60, 62 + i * 13, 88 - i * 3, 14, 0.5, 2.4);
        for (const [x, y, r] of [[30, -20, 9], [60, 8, 13], [10, -44, 6], [74, 44, 7], [-6, -14, 5], [44, 34, 5]]) el(c, x, y, r, r, light(k, 0.35));
        el(c, -76, -34, 34, 13, light(k, 0.5), -0.5);
      });
      vol(c, ['e', 38, 92, 40, 19, 0.5], dark(k, 0.05), -4, -6);
      el(c, -96, 14, 17, 18, WH); el(c, -99, 16, 9, 11, INK); el(c, -102, 11, 3.6, 3.6, WH); el(c, -74, 42, 12, 7, RO);
      arc(c, INK, 6, -112, 34, 30, 22, 0.25, 1.6); re(c, -34, -76, 26, 12, dark(k, 0.35), 6);
    } },
  fusee: { nom: 'Fusée', cols: [CO, BL, VI], zone: [['p', -48, 40, -132, 112, -132, 158, -40, 126], ['p', 48, 40, 132, 112, 132, 158, 40, 126], ['e', 0, -12, 78, 158]], chats: [[-104, 118], [40, -52], [-38, 58]],
    draw(c, k) {
      re(c, -42, 122, 84, 34, INK, 8); re(c, -36, 126, 60, 24, dark(k, 0.4), 6); po(c, JA, -28, 156, 28, 156, 0, 182); po(c, WH, -14, 156, 14, 156, 0, 170);
      vol(c, this.zone[0], k, -6, -6); vol(c, this.zone[1], dark(k, 0.12), -6, -6);
      vol(c, this.zone[2], '#fff4e2', -12, -6, c => {
        c.fillStyle = k; c.beginPath(); c.ellipse(0, -12, 90, 170, 0, 0, TAU); c.rect(120, -96, -240, 400); c.fill('evenodd'); re(c, -90, -98, 180, 9, dark(k, 0.3)); c.fillStyle = dark(k, 0.25); c.beginPath(); c.ellipse(74, -120, 40, 62, 0.42, 0, TAU); c.fill();
        re(c, -90, 74, 180, 22, k); re(c, 40, 74, 60, 22, dark(k, 0.25)); re(c, -90, 100, 180, 8, JA); el(c, -30, -128, 7, 24, light(k, 0.6), 0.42);
      });
      el(c, 0, -28, 42, 42, dark(k, 0.2)); el(c, -2, -31, 39, 39, k); el(c, 0, -28, 30, 30, INK); c.save(); c.beginPath(); c.arc(0, -28, 30, 0, TAU); c.clip(); re(c, -40, -70, 80, 90, '#2f8fd6'); c.translate(0, -16); c.scale(1.45, 1.45); pepin(c, { mood: 'joie', suit: JA }); c.restore(); el(c, -14, -44, 7, 4, 'rgba(255,255,255,.8)', -0.7);
      boule(c, 0, 42, 11, JA); po(c, dark(k, 0.15), -11, 96, 11, 96, 13, 150, -13, 150); po(c, light(k, 0.2), -11, 96, -2, 96, -2, 150, -13, 150);
    } },
  canard: { nom: 'Canard géant', cols: [JA, RO, WH], zone: [['p', 100, 30, 158, -28, 152, 74, 108, 92], ['e', 22, 70, 134, 78], ['e', -44, -64, 74, 72]], chats: [[96, 22], [52, 18], [-28, -108]], vole: 1,
    draw(c, k) {
      const b = k === JA ? '#ff7a1a' : CO; vol(c, this.zone[0], dark(k, 0.06), -5, -5);
      vol(c, this.zone[1], k, -7, -12, c => { arc(c, light(k, 0.6), 8, 10, 52, 104, 50, Math.PI * 1.02, Math.PI * 1.25); });
      vol(c, ['e', 52, 72, 66, 40, -0.12], dark(k, 0.1), -6, -9); for (const i of [0, 1, 2]) arc(c, dark(k, 0.28), 4, 84 - i * 6, 82 - i * 3, 24, 16, 0.2 + i * 0.1, 1.5);
      vol(c, this.zone[2], k, -8, -9, c => el(c, -78, -108, 20, 10, light(k, 0.65), -0.6));
      vol(c, ['e', -122, -44, 36, 13], dark(b, 0.15), -2, -5); vol(c, ['e', -120, -56, 40, 15], b, -4, -6);
      el(c, -66, -82, 15, 18, WH); el(c, -69, -80, 9, 12, INK); el(c, -72, -86, 4, 4, WH); el(c, -44, -48, 13, 8, k === RO ? CO : RO);
      li(c, INK, 5, -34, -136, -30, -160); boule(c, -30, -164, 9, CO);
    } },
};

/* ---------- Plan du jour : tout est tiré ici, avant la partie ---------- */
function coque(E) {                                                                 // les cases de la coque, calculées une fois par modèle
  if (!E.dans) { E.dans = new Uint8Array(N); for (let k = 0; k < N; k++) if (E.zone.some(s => inside(s, cx(k), cy(k)))) E.dans[k] = 1; }
  return E.dans;
}
function engin(r, i, id, croutes, nickel, or) {
  const E = ENGINS[id], ty = new Uint8Array(N), de = new Uint8Array(N), hp = new Float32Array(N), vu = new Float32Array(N).fill(-9), dans = coque(E), qui = new Uint8Array(N), l = [];
  const chat = r.pick(E.chats), col = r.pick(E.cols), taches = [], pierres = [];
  for (let k = 0; k < N; k++) if (dans[k] && Math.hypot(cx(k) - chat[0], (cy(k) - chat[1]) * 1.3) > 25) { ty[k] = DUST; l.push(k); }
  const cote = l.filter(k => { const d = Math.hypot(cx(k) - chat[0], cy(k) - chat[1]); return d > 45 && d < 55; });   // une croûte tente le diable, tout près du chat
  const rocher = (b, sous) => { b.hp = HP[CROUTE]; b.vu = -9; b.sous = sous; pierres.push(b); for (const j of l) if (Math.hypot(cx(j) - b.x, cy(j) - b.y) < b.r * 1.12) { qui[j] = pierres.length; if (!sous) ty[j] = CROUTE; } };
  // Autocollant : il ne vient que par le côté corné (s).
  let colle = null;
  if (i === 3 || i > 5 && i % 2) for (let q = 0; q < 200 && !colle; q++) {
    const k = r.pick(l), x = cx(k), y = cy(k), w = 76, h = 46, ok = (a, b) => { const j = cell(x + a * w / 2, y + b * h / 2); return j >= 0 && dans[j]; };
    if (Math.hypot(x - chat[0], y - chat[1]) > 82 && ok(-1, -1) && ok(1, -1) && ok(-1, 1) && ok(1, 1)) { colle = { x, y, w, h, s: r.pick([-1, 1]), u: 0, t: 0 }; taches.push({ x, y, r: 46, t: COLLE }); for (const j of l) if (Math.abs(cx(j) - x) < w / 2 && Math.abs(cy(j) - y) < h / 2) ty[j] = COLLE; }
  }
  const pose = (t, part, r0, r1, near, max = 99) => {                                       // pose des taches jusqu'à la part voulue de la coque
    const but = t === CROUTE ? part : Math.round(l.length * part); let n = l.reduce((a, k) => a + (t !== CROUTE && ty[k] === t), 0), m = 0;
    for (let q = 0; q < 160 && n < but && m < max; q++) {
      const pres = near && !n, k = r.pick(pres ? cote : l), b = { x: cx(k), y: cy(k), r: r.range(r0, r1), p: r.range(0, TAU), t }, dc = Math.hypot(b.x - chat[0], b.y - chat[1]);
      if ((!pres && dc < b.r + 50) || AUTOUR.some(o => !dans[k + o * 2]) || taches.some(o => Math.hypot(o.x - b.x, o.y - b.y) < (o.r + b.r) * (t === CROUTE || o.t !== t ? 1.12 : 0.8))) continue;
      taches.push(b); m++; if (t === CROUTE) { n++; rocher(b); continue; }
      for (const j of l) if (ty[j] === DUST) { const u = cx(j) - b.x, v = cy(j) - b.y, d = u * u + v * v; if (d < b.r * b.r * 1.6 && d < bord(b, Math.atan2(v, u)) ** 2) { ty[j] = t; de[j] = taches.length; b.n = (b.n || 0) + 1; n++; } }
    }
  };
  const caches = croutes > 4 ? 2 : croutes > 2 ? 1 : 0;                              // une ou deux croûtes se cachent sous la boue
  const boue = i === 1 ? 0 : Math.min(0.2, 0.12 + i * 0.025), rc = croutes > 5 ? 11.5 : 13;   // le deuxième engin ne montre que la graisse
  pose(CROUTE, croutes - caches, rc, rc + 2, i > 0); pose(BOUE, boue, 24, 34, 0, caches); pose(GRAS, i ? Math.min(0.13, 0.08 + i * 0.02) : 0, 21, 29); pose(BOUE, boue, 24, 38);
  for (const b of taches.filter(b => b.t === BOUE).sort((a, b) => b.r - a.r).slice(0, caches)) { b.bosse = 1; rocher({ x: b.x, y: b.y, r: r.range(rc, rc + 2), p: r.range(0, TAU), t: CROUTE }, 1); }
  if (or && pierres.length) r.pick(pierres).tresor = 1;
  for (const k of l) hp[k] = HP[ty[k]];
  // Limaces : entrée, cap et virages connus d'avance.
  const lim = i < 2 ? [] : Array.from({ length: i < 4 ? 1 : 2 }, (_, q) => { const s = r.pick([-1, 1]), k = r.pick(l.filter(k => cx(k) * s > 50 && dans[k + AUTOUR[1]] && dans[k + AUTOUR[6]])); return { x: cx(k), y: cy(k), a: s > 0 ? Math.PI : 0, w: r.range(-0.5, 0.5), at: 2.4 + q * 3 + r.range(0, 1), st: 0, coup: 0, t: 0, s: -s }; });
  // Fuite du chat : des bonds sur la coque, jusqu'au bord opposé.
  const fuite = []; { const s = chat[0] > 0 ? -1 : 1; let x = chat[0], y = chat[1]; for (let q = 0; q < 11; q++) { x += s * 25; y += (r.range(20, 70) - y) * 0.22 + (q % 2 ? 9 : -9); if (dans[cell(x, y)]) fuite.push([x, y]); } }
  const ops = []; for (let k = 0; k < N; k++) if (dans[k] && !ty[k]) ops.push([0, k]);
  return { id, i, E, col, ty, de, hp, vu, dans, qui, sali: new Uint8Array(N), n: l.length, left: l.length, best: 0, age: 0, pat: PATIENCE, or: 0, nickel, croutes, taches, pierres, colle, lim, fuite, ops, chat: { x: chat[0], y: chat[1], st: 'dort', ex: 0, t: 0 }, graine: r.int(1, 1e6) };
}
const tient = (v, i, t) => Math.min(HP[v.ty[i]], v.hp[i] + Math.max(0, t - v.vu[i] - 0.12) * 25) / HP[v.ty[i]];   // la boue se referme si on ne s'attarde pas

export function create(env) {
  const { fx, snd, pal, view } = env, r = env.rng, ids = Object.keys(ENGINS), suite = ['soucoupe', ...r.shuffle(ids.slice(1))];
  while (suite.length < 17) { const l = r.shuffle(ids); if (l[0] !== suite.at(-1)) suite.push(...l); }   // jamais deux fois de suite le même engin
  // La prime suit de loin le nombre de croûtes, avec un écart tiré à part : ni l'une ni les autres ne suffisent pour décider. Par paires opposées, pour que chaque jour se vaille.
  const sac = l => [0, 1, 2].flatMap(() => r.shuffle(l).flatMap(p => r.shuffle(p))), cr = [1, 2, ...sac([[1, 7], [2, 6], [1, 6]])], ec = [0, 0, ...sac([[-1.4, 1.4], [-0.9, 0.9], [-0.4, 0.4]])];
  const pr = cr.map((n, i) => i ? clamp(Math.round((BASE + n * PENTE + ec[i] * ECART) / 50) * 50, 100, 1800) : 800);
  const file = suite.slice(0, 17).map((id, i) => engin(r, i, id, cr[i], pr[i], i > 3 && i % 2 === 0));
  const g = { t: 0, left: DUR, ph: 'lave', pt: 0, k: 0, v: file[0], file, sort: null, on: false, tx: 200, ty: 300, x: 200, y: 300, p: 1, leve: -9, serie: 0, manque: null, vide: false, savon: 0, coup: 0, sale: 0, cloche: 0, flacon: 0, score: 0, over: false, livres: 0, nickels: 0, rates: 0, reveils: 0, limaces: 0, forces: 0, tresors: 0, colles: 0, ors: 0, sonne: 0, saute: 0, joie: 0, peur: 0, klax: 0, recu: null, dit: null, gouttes: [], trainee: [], vus: {}, R: RJ };
  env.side(DUR + ' s');

  const pct = (v = g.v) => 1 - v.left / v.n;
  const fois = (v = g.v) => v.or ? 2 : 1;
  const prime = (v = g.v, age = v.age) => Math.round(fois(v) * lerp(v.nickel, v.nickel * 0.5, clamp((age - 4) / (PATIENCE - 4), 0, 1)) / 10) * 10;
  const gagne = n => { if (!g.over) { g.score += n; env.score(g.score); } };
  const dire = (s, x = 200, y = 580, d = 1.3) => { g.dit = { s, x, y, t: 0, d }; };
  const rappel = (k, s, pres, tous = 4) => { if (g.dit || g.t - (g.vus[k] ?? -9) < tous) return; g.vus[k] = g.t; if (pres) dire(s, clamp(g.x, 110, 290), g.y > 200 ? g.y - 66 : g.y + 66); else dire(s); };

  function finie(v, b) { const n = TACHE * fois(v); gagne(n); v.finis = (v.finis || 0) + 1; fx.text(b.x + CX, b.y + CY0 - 12, '+' + n, WH, 17, 0.7); snd.note(3 + v.finis, { v: 0.1 }); }   // chaque tache finie paie tout de suite, une seule fois
  function nettoie(v, i, seul) {
    if (!v.ty[i]) return; const x = cx(i), y = cy(i);
    if (v.ty[i] > DUST && v.ty[i] < COLLE && Math.random() < 0.3 && g.gouttes.length < 46) g.gouttes.push({ x: x + CX, y: y + CY0, v: 20 + Math.random() * 40, l: 0, t: 0, k: v.ty[i] });
    const de = v.taches[v.de[i] - 1]; v.de[i] = 0; if (de && !--de.n) finie(v, de);
    if (v.ty[i] === BOUE) { g.vain = 0; if (v.qui[i]) { v.ty[i] = CROUTE; v.ops.push([0, i]); return; } }   // il y avait une croûte dessous
    v.ty[i] = 0; v.left--; g.sale++; v.ops.push([0, i]);
    if (!seul) for (const o of AUTOUR) { const j = i + o; if (v.ty[j] === DUST && AUTOUR.reduce((n, q) => n + (v.ty[j + q] ? 1 : 0), 0) < 2) nettoie(v, j, 1); }   // une miette isolée part avec sa voisine
  }
  function brise(v, b) {                                                              // la croûte éclate d'un coup
    b.mort = 1; g.vain = 0; const n = v.pierres.indexOf(b) + 1, x = b.x + CX, y = b.y + CY0; for (let i = 0; i < N; i++) if (v.qui[i] === n) { v.qui[i] = 0; if (v.ty[i] === CROUTE) nettoie(v, i, 1); }
    fx.burst(x, y, ['#e6dcc2', '#a89c80', INK], 12, { sp: 260, r: 6.5, g: 700, up: 120, life: 0.6 }); snd.thud(0.2); env.vib(12);
    if (b.tresor) { const n = TRESOR * fois(v); gagne(n); g.tresors++; env.feat?.(); v.butin = { x: b.x, y: b.y, t: 0 }; fx.text(x, y - 46, 'Trésor +' + n, JA, 24, 1.2); fx.burst(x, y, [JA, WH, '#ff9f1a'], 26, { sp: 300, r: 6, g: 500, up: 160, life: 0.9 }); fx.ring(x, y, JA, 14, 90, 0.5, 9); snd.good(); snd.note(12, { at: 0.2 }); env.vib(30); } else finie(v, b);
  }
  function salit(v, x, y, rad, k) {                                                  // limace ou chat : la crasse revient, sans rapporter de points
    v.ops.push([k, x, y]);
    for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) { const i = cell(x + a * C, y + b * C); if (i >= 0 && v.dans[i] && !v.ty[i] && Math.hypot(cx(i) - x, cy(i) - y) < rad) { v.ty[i] = k === 1 ? BOUE : DUST; v.hp[i] = k === 1 ? HP[BOUE] : 2.5; v.vu[i] = -9; v.sali[i] = 1; v.left++; } }
  }
  function part(mode) {                                                             // mode : nickel, livre, rate
    const v = g.v, p = prime(), dort = v.chat.st === 'dort' || v.chat.st === 'alerte', l = [];
    const m = fois(v), c = v.pierres.filter(b => !b.mort).length, gain = mode === 'nickel' ? 140 * m * (v.age - v.pretT) - p : p - 160 * m * (c + 1);   // l'occasion manquée la plus chère, pour le conseil de fin
    if (mode !== 'rate' && v.age < v.pat - 3 && g.left > 4 && gain > (g.manque?.gain ?? 250)) g.manque = { gain, s: mode === 'nickel' ? 'Pour ' + nf(p) + ', livre plutôt' : 'Prime de ' + nf(p) + ' laissée' };
    if (v.or && mode !== 'rate') g.ors++;
    if (mode !== 'rate') { gagne(LIVRE * m); l.push(['Livré', LIVRE * m]); if (dort) { const n = (CHAT + SERIE * Math.min(4, g.serie++)) * m; gagne(n); l.push(['Chat au sec', n]); } g.livres++; }
    if (mode === 'nickel') { gagne(p); l.unshift(['Nickel', p]); g.nickels++; }
    if (mode === 'rate') { g.rates++; const q = [0, 0, 0, 0, 0, 0]; for (const k of v.ty) if (k) q[k] += k === DUST ? 0.5 : 1; g.reste = q.indexOf(Math.max(...q)); snd.tone(330, 0.2, { type: 'square', v: 0.05 }); snd.tone(262, 0.4, { type: 'square', v: 0.05, at: 0.2 }); }
    else { mode === 'nickel' ? snd.win() : snd.good(); fx.ring(CX, CY0, WH, 60, 230, 0.6, 14); fx.burst(CX, CY0, [WH, JA, CY, RO], mode === 'nickel' ? 46 : 18, { sp: 420, r: 6, g: 260, life: 0.9 }); env.vib(mode === 'nickel' ? 40 : 18); if (mode === 'nickel') { fx.freeze(0.06); fx.shake(5); } }
    g.joie = mode === 'rate' ? 0 : 1.4; g.recu = { l, mode, t: 0, pc: Math.floor(pct() * 100) }; v.mode = mode; g.ph = 'fete'; g.pt = 0; g.dit = null;
  }
  function suivant() { if (g.k === file.length - 1) return fin(); g.sort = { v: g.v, t: 0 }; g.k++; const v = g.v = file[g.k], L = g.left - 0.5; g.ph = 'entre'; g.pt = 0; snd.noise(0.5, { v: 0.05, f: 500, to: 1600 });
    if (L <= FINALE) { v.or = 1; v.pierres.forEach((b, i) => { b.tresor = !i; }); if (v.net) dore(v); [0, 4, 7].forEach((n, i) => snd.note(n + 5, { at: i * 0.09, d: 0.4 })); } else v.pat = Math.min(PATIENCE, L - FINALE + 12); }   // le dernier départ laisse au moins 10 s à l'engin en or
  function fin() { g.left = 0; if (g.ph === 'lave' && pct() >= OK) part('livre'); g.over = true; env.side('0 s'); g.on = false; g.finT = 0; if (g.livres) snd.win(); else snd.good(); env.end(1.6); }

  function mousse() { if (g.savon < 3) { snd.pop(8); snd.pop(14); fx.burst(...SAVON, [WH, RO, light(RO, 0.5)], 14, { sp: 190, r: 7, g: -120, up: 60 }); env.vib(10); } g.savon = 5; g.saute = 1; }

  function arrose(dt) {
    const v = g.v, dx = g.tx - g.x, dy = g.ty - g.y, d = Math.hypot(dx, dy), m = 1500 * dt; if (d > m) { g.x += dx / d * m; g.y += dy / d * m; } else { g.x = g.tx; g.y = g.ty; }
    g.p = Math.max(0, g.p - dt / VIDE); if (g.vide && (g.assoif = (g.assoif || 0) + dt) > 12) g.sec = 1; g.coup = Math.max(0, g.coup - dt); g.savon = Math.max(0, g.savon - dt);
    const f = g.p > SEUIL ? 1 : g.p / SEUIL, pw = lerp(0.65, 1, f) * (g.coup > 0 ? 1.4 : 1), R = g.R = RJ * lerp(0.8, 1, f) * (g.coup > 0 ? 1.18 : 1);
    if (g.p < SEUIL * 0.6 && !g.vide) { g.vide = true; g.tVide = g.t; snd.tone(420, 0.4, { type: 'triangle', v: 0.06, to: 110 }); }
    if (g.vide && g.t - g.tVide > 0.4) rappel('vide', 'Lève le doigt !', 1);
    // Cloche et savon se touchent au jet, comme le reste.
    if (Math.hypot(g.x - BELL[0], g.y - BELL[1]) < 44) { if (g.cloche >= 0 && (g.cloche += dt) > 0.09) { g.cloche = -1; g.sonne = 1; const lim = v.lim.some(m => m.st === 1); if (g.ph === 'lave' && pct() >= OK && !lim) { snd.note(9); snd.note(12, { at: 0.08 }); part('livre'); return; } snd.thud(0.12); if (g.ph === 'lave') dire(pct() >= OK ? 'Chasse la limace !' : 'Pas avant 90 %'); } } else g.cloche = 0;
    if (Math.hypot(g.x - SAVON[0], g.y - SAVON[1]) < 46) { if (g.savon < 4.6) mousse(); }
    if (g.ph !== 'lave') return;
    const X = g.x - CX, Y = g.y - CY0, a0 = Math.max(0, Math.floor((X - R) / C + GW / 2)), a1 = Math.min(GW - 1, Math.floor((X + R) / C + GW / 2)), b0 = Math.max(0, Math.floor((Y - R) / C + GH / 2)), b1 = Math.min(GH - 1, Math.floor((Y + R) / C + GH / 2));
    const av = g.sale, large = pct() > OK ? 1.5 : 1; let touche = 0, gras = 0, dur = 0, mou = 1;
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const i = b * GW + a; if (v.dans[i]) touche = 1; const t = v.ty[i]; if (!t) continue;
      const q = Math.hypot(cx(i) - X, cy(i) - Y) / R / (t === DUST ? large : 1); if (q > 1) continue;
      if (t === COLLE || t === CROUTE) continue;
      if (t === GRAS && g.savon <= 0) { gras++; if (gras === 6) { g.gx = cx(i) + CX; g.gy = cy(i) + CY0; } }
      if (t === BOUE) { dur++; v.hp[i] = tient(v, i, g.t) * HP[t]; v.vu[i] = g.t; mou = Math.min(mou, v.hp[i] / HP[t]); }
      if ((v.hp[i] -= pw * POW * dt * (t === GRAS && g.savon <= 0 ? SEC : 1) * (q < 0.6 ? 1 : 1 - (q - 0.6) * 1.9)) <= 0) nettoie(v, i);
    }
    // Croûtes : elles se fendent, puis éclatent. Autocollant : on suit le bord qui se soulève.
    for (const b of v.pierres) {
      if (b.mort) continue; const q = Math.hypot(b.x - X, b.y - Y) / R; if (q > 1) continue;
      if (b.sous) { let nu = 0, n = 0; const k = v.pierres.indexOf(b) + 1; for (let i = 0; i < N; i++) if (v.qui[i] === k) { n++; if (v.ty[i] === CROUTE) nu++; } if (nu < n * 0.6) continue; }
      dur++; const vieux = g.t - b.vu, cran = Math.ceil(b.hp / HP[CROUTE] * 4); if (vieux > 0.12) b.hp = Math.min(HP[CROUTE], b.hp + (vieux - 0.12) * 25); b.vu = g.t; mou = Math.min(mou, b.hp / HP[CROUTE]);
      if ((b.hp -= pw * POW * dt * (q < 0.6 ? 1 : 1 - (q - 0.6) * 1.9)) <= 0) brise(v, b); else if (Math.ceil(b.hp / HP[CROUTE] * 4) < cran) { snd.tone(340 + (4 - cran) * 130, 0.07, { type: 'square', v: 0.05 }); fx.burst(b.x + CX, b.y + CY0, ['#e6dcc2', '#a89c80'], 3, { sp: 150, r: 4, g: 600, up: 60, life: 0.4 }); }
    }
    const e = v.colle; if (e && !e.fin && Math.abs(X - e.x) < e.w / 2 + 18 && Math.abs(Y - e.y) < e.h / 2 + 14) {
      const f = e.x + e.s * e.w * (e.u - 0.5);
      if (Math.abs(X - f) < 24) {
        e.vu = g.t; const c0 = e.u * 7 | 0; e.u += pw * 1.9 * dt; if (e.u > 0.88) e.u = 1; const f1 = e.x + e.s * e.w * (e.u - 0.5); if ((e.u * 7 | 0) > c0) snd.noise(0.09, { v: 0.09, f: 1400 + e.u * 2200, q: 2 });
        for (let i = 0; i < N; i++) if (v.ty[i] === COLLE && (e.u >= 1 || (cx(i) - f1) * e.s < 0)) nettoie(v, i, 1);
        if (e.u >= 1) { e.fin = 1; e.t = 0; g.colles++; g.vain = 0; snd.tone(300, 0.3, { v: 0.14, to: 1300 }); snd.good(); env.vib(20); fx.ring(e.x + CX, e.y + CY0, WH, 20, 80, 0.4, 8); }
      } else if (Math.abs(X - e.x) < e.w / 2 && (e.mal = (e.mal || 0) + dt) > 0.5) { e.mal = 0; rappel('colle', 'Par le coin !', 1); }
    }
    if (dur) { if ((g.vain = (g.vain || 0) + dt) > 1.5) { g.vain = 0; rappel('dur', 'Reste dessus !', 1); } } else if (g.mou < 0.7) snd.tone(330, 0.13, { v: 0.09, to: 120 });   // ça se referme
    g.touche = touche; g.dur = dur; g.mou = dur ? mou : 1;
    if (gras > 5) { g.tGras = g.t; if ((g.sec1 = (g.sec1 || 0) + dt) > 3 && !g.vus.cadeau) { g.vus.cadeau = 1; mousse(); dire('Tiens, du savon !', 200, 580, 1.6); return; }   // une seule fois : qui s'acharne à sec voit ce que fait le savon
      g.glisse = (g.glisse || 0) + dt; if (g.glisse > 0.22) { g.glisse = -0.7; g.saute = 1; snd.tone(700, 0.12, { v: 0.05, to: 1100 }); rappel('gras', 'Il faut du savon !'); } }
    // Le chat : il ouvre un œil avant de se fâcher.
    const c = v.chat, dc = Math.hypot(X - c.x, Y - c.y);
    if (c.st === 'dort' || c.st === 'alerte') { if (dc < R * 0.55 + 23) { c.ex += dt; if (c.ex > 0.05 && c.st === 'dort') { c.st = 'alerte'; c.t = 0; snd.tone(620, 0.16, { type: 'triangle', v: 0.09, to: 880 }); } if (c.ex > REVEIL) reveil(c); } }
    for (const m of v.lim) if (m.st === 1 && Math.hypot(X - m.x, Y - m.y) < R * 0.6 + 12 && (m.coup += dt) > 0.07) { m.st = 2; m.t = 0; m.vx = (m.x - X) * 6 + m.s * -160; m.vy = -340; g.limaces++; gagne(LIMACE); fx.text(m.x + CX, m.y + CY0 - 16, '+' + LIMACE, JA, 18); snd.tone(900, 0.22, { v: 0.12, to: 1700 }); snd.tone(1500, 0.2, { v: 0.08, to: 500, at: 0.14 }); env.vib(14); }
    if (pct() > v.best) { const n = Math.floor(pct() * PTS) - Math.floor(v.best * PTS); v.best = pct(); if (n > 0) gagne(n * fois()); }
    if ((av / 14 | 0) !== (g.sale / 14 | 0)) snd.pop(pct() * 24);
    if (av < g.sale && Math.random() < 0.3) { const k = dur ? ['#6b4228', '#8a5a34'] : g.savon > 0 ? [WH, light(RO, 0.55)] : ['#b7986a', WH]; fx.burst(g.x, g.y, k, 2, { sp: 230, r: dur ? 5 : 3.6, g: 620, up: 90, life: 0.55 }); }
    if (!v.left) part('nickel'); else if (pct() >= OK && !v.pret) { v.pret = 1; v.pretT = v.age; g.sonne = 1; snd.note(7); snd.note(9, { at: 0.09 }); if (g.k < 2) dire('Sonne, ou fignole !', 200, 580, 1.8); }
  }
  function reveil(c) {
    c.st = 'fuit'; c.t = 0; c.q = 0; g.reveils++; g.serie = 0; g.peur = 1.2; fx.shake(7); fx.freeze(0.05); env.vib([20, 30, 40]);
    snd.tone(500, 0.5, { type: 'sawtooth', v: 0.1, to: 1150 }); snd.tone(1150, 0.35, { type: 'sawtooth', v: 0.08, to: 380, at: 0.3 }); fx.text(c.x + CX, c.y + CY0 - 20, 'MIAOU !', JA, 30, 1.1);
  }

  function update(dt) {
    g.t += dt; g.pt += dt; for (const k of ['sonne', 'saute', 'joie', 'peur', 'klax']) g[k] = Math.max(0, g[k] - dt * (k === 'sonne' || k === 'saute' ? 2.2 : 1));
    if (g.dit && (g.dit.t += dt) > g.dit.d) g.dit = null; if (g.recu && (g.recu.t += dt) > 1) g.recu = null;
    if (g.sort && (g.sort.t += dt) > 0.8) g.sort = null;
    let n = 0; for (const q of g.gouttes) { q.t += dt; q.y += q.v * dt; q.l = Math.min(16, q.l + q.v * dt); if (q.t < 1.4) g.gouttes[n++] = q; } g.gouttes.length = n;
    n = 0; for (const q of g.trainee) { q.t += dt; if (q.t < 0.5) g.trainee[n++] = q; } g.trainee.length = n;
    const v = g.v, c = v.chat; c.t += dt;
    if (g.over) { g.finT += dt; return; }
    if ((g.left -= dt) <= 0) return fin();
    const s = Math.ceil(g.left); if (s !== g.sec0) { g.sec0 = s; env.side(s + ' s', s <= 10); if (s <= 5) snd.tap(); }
    if (g.ph === 'entre' && g.pt > 0.5) {
      g.ph = 'lave'; g.pt = 0; snd.thud(0.16); if (v.or && !g.vus.or) { g.vus.or = 1; dire('En or : tout × 2 !', 200, 580, 2.2); }
      else if (g.k === 1) { g.saute = 1; dire('Graisse ? Savon !', 200, 580, 2); } else if (g.k === 3) dire('Décolle par le coin !', 200, 580, 2);
    }
    else if (g.ph === 'fete' && g.pt > 0.5) return suivant();
    if (g.ph === 'lave') {
      const av = v.pat - v.age; v.age += dt; if (av > KLAXON && av - dt <= KLAXON) { g.klax = 0.7; dire('Il va partir !', 200, 580, 1.4); for (const at of [0, 0.22]) { snd.tone(392, 0.16, { type: 'square', v: 0.05, at }); snd.tone(494, 0.16, { type: 'square', v: 0.05, at }); } }
      if (v.age > v.pat) {
        if (pct() >= 0.95 && !v.sursis) { v.sursis = 1; v.pat += 3; dire('Allez, 3 s de plus !', 200, 580, 1.6); snd.good(); }   // si près du but, il attend une fois
        else { const ok = pct() >= OK; if (ok) g.forces++; return part(ok ? 'livre' : 'rate'); }
      }
      if (v.colle?.fin) v.colle.t += dt; if (v.butin) v.butin.t += dt;
      for (const m of v.lim) {
        m.t += dt;
        if (!m.st && v.age > m.at) { m.st = 1; m.t = 0; m.pas = 0; snd.tone(260, 0.12, { v: 0.06, to: 390 }); snd.tone(260, 0.12, { v: 0.06, to: 390, at: 0.15 }); }
        else if (m.st === 1) {
          const sp = VLIM * dt, nx = m.x + Math.cos(m.a) * sp, ny = m.y + Math.sin(m.a) * sp, i = cell(nx + Math.cos(m.a) * 14, ny + Math.sin(m.a) * 14);
          if (i < 0 || !v.dans[i] || Math.hypot(nx - c.x, ny - c.y) < 44) m.a += 2.6 * dt * (m.w < 0 ? -1 : 1); else { m.a += Math.sin(m.t * 0.9 + m.w * 9) * m.w * dt; m.x = nx; m.y = ny; m.s = Math.cos(m.a) < 0 ? -1 : 1; if ((m.pas += sp) > 9) { m.pas = 0; salit(v, m.x, m.y, 9, 1); } }
        } else if (m.st === 2) { m.vy += 900 * dt; m.x += m.vx * dt; m.y += m.vy * dt; if (m.t > 1.2) m.st = 3; }
      }
    }
    if (c.st === 'alerte' && !(g.on && Math.hypot(g.x - CX - c.x, g.y - CY0 - c.y) < 40)) { c.ex -= dt * 0.35; if (c.ex <= 0) { c.ex = 0; c.st = 'dort'; } }
    if (c.st === 'fuit') { const k = Math.min(v.fuite.length, Math.floor(c.t / 0.085)); while (c.q < k) { const [x, y] = v.fuite[c.q++]; c.x = x; c.y = y; if (g.ph === 'lave') salit(v, x, y, 10, 2); snd.pop(c.q * 2); } if (c.t > 1.25) { c.st = 'boude'; c.t = 0; } }
    if (g.on) { arrose(dt); if (g.over) return; }
    else { if (g.t - g.leve > 0.1) g.p = Math.min(1, g.p + dt / PLEIN); if (g.p > SEUIL) g.vide = false; }
    // Bruit du jet : clair sur la tôle, grave dans la boue, essoufflé à vide.
    if (g.on && (g.bruit = (g.bruit || 0) - dt) <= 0) { g.bruit = 0.09; snd.noise(0.15, { v: g.vide ? 0.018 : 0.036, f: g.vide ? 3800 : g.dur ? 700 : g.touche ? 2100 : 1500, q: 0.6 }); if (g.touche && !g.dur && g.ph === 'lave') g.trainee.push({ x: g.x, y: g.y, r: g.R, t: 0 }); }
  }
  const vise = (x, y) => { g.tx = clamp(x, -30, W + 30); g.ty = yJet(y); };
  return {
    g, pct, prime, BELL, SAVON, hint: [200, 392], update,
    down(x, y) { if (g.over) return; vise(x, y); g.x = g.tx; g.y = g.ty; g.on = true; g.bruit = 0; if (!g.vus.debut) g.vus.debut = g.saute = g.sonne = 1; if (g.p > 0.95 && g.t - g.leve > REPOS) { g.coup = 0.3; snd.noise(0.25, { v: 0.09, f: 900, to: 2600 }); } },
    move(x, y) { if (g.on) vise(x, y); },
    up() { if (g.on) g.leve = g.t; g.on = false; if (g.dit?.s === 'Lève le doigt !') g.dit.t = Math.max(g.dit.t, g.dit.d - 0.15); g.cloche = 0; g.touche = 0; },
    draw: (c, t) => peint(c, t, g, { pal, view, pct, prime }),
  };
}

/* ---------- Dessin : personnages ---------- */
const etoile = (c, x, y, r, col = WH) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, k = i % 2 ? r * 0.24 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fill(); };
function matou(c, st, t, ex) {                                                      // centré sur le ventre, environ 60 px de long
  const F = '#fff1dc', O = '#ff9a3c', oeil = (x, y, r) => { el(c, x, y, r, r * 1.1, JA); el(c, x, y, r * 0.35, r * 0.9, INK); };
  if (st === 'fuit') {
    const k = Math.sin(t * 38); for (const [x, d] of [[-15, k], [-9, -k], [12, -k], [18, k]]) li(c, dark(F, 0.12), 6, x, 6, x + d * 12, 19);
    li(c, O, 7, -20, -2, -36, -16 + k * 3, -34, -30); vol(c, ['e', 0, 0, 25, 13], F, -3, -5, c => { el(c, 2, -8, 9, 9, O); el(c, -16, -6, 6, 9, O); });
    for (let i = 0; i < 5; i++) po(c, O, -18 + i * 8, -10, -12 + i * 8, -10, -17 + i * 8, -20);
    po(c, O, 18, -18, 22, -33, 29, -20); po(c, F, 29, -20, 38, -31, 39, -16); vol(c, ['e', 28, -10, 15, 13], F, -2, -3); el(c, 24, -12, 5, 6, WH); el(c, 35, -12, 5, 6, WH); el(c, 25, -12, 2, 2, INK); el(c, 36, -12, 2, 2, INK); el(c, 31, -2, 4, 5, INK); return;
  }
  if (st === 'boude') {
    li(c, O, 7, 14, 14, 28, 12, 27, 0 + Math.sin(t * 9) * 4); vol(c, ['e', 0, 6, 17, 19], F, -3, -4, c => el(c, 10, 4, 8, 12, O)); po(c, O, -13, -20, -12, -34, -2, -25); po(c, F, 3, -25, 12, -34, 14, -20); vol(c, ['e', 0, -13, 17, 14], F, -3, -3, c => el(c, 12, -20, 9, 9, O));
    for (const s of [-1, 1]) { oeil(s * 7, -13, 4.4); li(c, INK, 3.4, s * 2, -16, s * 12, -20); } arc(c, INK, 2.4, 0, -1, 4, 3, Math.PI * 1.1, Math.PI * 1.9); for (let i = 0; i < 3; i++) { const u = (t * 1.4 + i / 3) % 1; el(c, -14 + i * 14, 4 + u * 22, 2.2, 3.4, CY); } return;
  }
  const b = 1 + Math.sin(t * 2.2) * 0.035, al = st === 'alerte';
  c.fillStyle = 'rgba(20,10,46,.22)'; c.beginPath(); c.ellipse(4, 12, 32, 12, 0, 0, TAU); c.fill();
  c.save(); c.scale(1, b); vol(c, ['e', 3, 0, 27, 17], F, -3, -5, c => { el(c, 14, -10, 10, 8, O); el(c, 24, 4, 8, 9, O); el(c, 0, -14, 7, 6, O); }); c.restore();
  arc(c, dark(O, 0.12), 8, 4, 4, 25, 12, 0.15, 2.1); arc(c, O, 6, 3, 3, 25, 12, 0.15, 2.1);
  c.save(); c.translate(-17, al ? -7 : 2); po(c, O, -11, -7, -13, -21, -2, -12); po(c, F, 3, -12, 12, -20, 12, -6); vol(c, ['e', 0, 0, 14, 12], F, -2, -3, c => el(c, -9, -8, 8, 7, O));
  if (al) { oeil(-5, -1, 4.6 * clamp(ex * 5, 0.5, 1)); if (ex > 0.2) oeil(6, -1, 4.6); else arc(c, INK, 2.2, 6, -2, 3, 2.4, 0.2, Math.PI - 0.2); } else for (const x of [-5, 6]) arc(c, INK, 2.2, x, -2, 3, 2.4, 0.2, Math.PI - 0.2);
  el(c, 0.5, 4, 2, 1.5, RO); c.restore();
  if (al) { re(c, -49, -53, 14, 29, INK, 7); el(c, -42, -15, 8, 8, INK); re(c, -46, -50, 8, 23, JA, 4); el(c, -42, -15, 4.6, 4.6, JA); }
  else for (let i = 0; i < 3; i++) { const u = (t * 0.45 + i / 3) % 1, z = 3 + u * 5, x = -8 + u * 16 + i, y = -22 - u * 26; c.globalAlpha = Math.sin(u * Math.PI); li(c, WH, 2.6, x - z, y - z, x + z, y - z, x - z, y + z, x + z, y + z); c.globalAlpha = 1; }
}
function escargot(c, t, vole) {                                                     // regarde à droite
  const V = '#7ddc4a', k = Math.sin(t * 7) * 1.5;
  c.fillStyle = dark(V, 0.25); c.beginPath(); c.roundRect(-20, 3, 40 + k, 9, 5); c.fill(); re(c, -20, 2, 39 + k, 7, V, 4); el(c, 17 + k, 0, 7, 8, V);
  for (const x of [14, 21]) { li(c, V, 3, x + k, -4, x + 2 + k, -13); el(c, x + 2 + k, -15, 4.4, 4.6, WH); if (vole) li(c, INK, 1.6, x + k, -17, x + 4 + k, -13); else el(c, x + 3 + k, -15, 2, 2.4, INK); }
  boule(c, -4, -6, 13, RO); c.strokeStyle = dark(RO, 0.35); c.lineWidth = 2.6; c.beginPath(); for (let i = 0; i < 18; i++) { const a = i * 0.62, r = 1 + i * 0.56; c.lineTo(-4 + Math.cos(a) * r, -6 + Math.sin(a) * r); } c.stroke();
}

/* ---------- Dessin : la crasse, sur un calque qu'on efface cellule par cellule ---------- */
const TERRE = '#a18150';
function salir(c, v) {
  const r = rng(v.graine), at = f => { c.globalCompositeOperation = 'source-atop'; f(); };
  c.fillStyle = dark(TERRE, 0.3); for (const z of v.E.zone) { trace(c, z); c.fill(); }
  at(() => {
    for (const z of v.E.zone) { c.save(); trace(c, z); c.clip(); c.translate(-6, -8); trace(c, z); c.fillStyle = TERRE; c.fill(); c.restore(); }
    for (let i = 0; i < 90; i++) el(c, r.range(-165, 165), r.range(-170, 170), r.range(5, 30), r.range(3, 13), r.pick([light(TERRE, 0.14), dark(TERRE, 0.1), '#b08d5a', '#93744a']), r.range(-0.4, 0.4));
    for (let i = 0; i < 26; i++) { const x = r.range(-160, 160), y = r.range(-150, 90), h = r.range(18, 60); re(c, x, y, r.range(3, 7), h, dark(TERRE, 0.2), 3); }
    for (let i = 0; i < 90; i++) el(c, r.range(-165, 165), r.range(-170, 170), 1.8, 1.8, r() < 0.5 ? dark(TERRE, 0.4) : light(TERRE, 0.35));
    for (const b of v.taches) if (b.t === BOUE) {
      const k = '#6b4024'; c.fillStyle = dark(k, 0.55); blob(c, b, 1.06, 3, 6); c.fill(); c.fillStyle = k; blob(c, b, 1.04); c.fill(); c.fillStyle = light(k, 0.14); blob(c, b, 0.72, -4, -5); c.fill();
      for (let i = 0; i < 4; i++) { const a = b.p + i * 1.7, d = b.r * 0.55; el(c, b.x + Math.cos(a) * d + 1, b.y + Math.sin(a) * d + 2, 5, 4, dark(k, 0.5)); el(c, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 4.6, 3.6, light(k, 0.32)); } el(c, b.x - b.r * 0.4, b.y - b.r * 0.5, b.r * 0.24, b.r * 0.1, light(k, 0.55), -0.5);
      if (b.bosse) { po(c, INK, b.x - 2, b.y + 6, b.x + 3, b.y - 8, b.x + 14, b.y - 3, b.x + 12, b.y + 8); po(c, '#e6dcc2', b.x, b.y + 3, b.x + 4, b.y - 6, b.x + 11, b.y - 2, b.x + 9, b.y + 4); }   // un éclat de croûte dépasse de la boue
    } else if (b.t === GRAS) {
      const k = '#2b1658'; for (const [x, h] of [[-0.45, 1.35], [0.1, 1.55], [0.5, 1.25]]) re(c, b.x + x * b.r - 4, b.y, 8, b.r * h, k, 4); c.fillStyle = k; blob(c, b, 1.05); c.fill();
      c.fillStyle = '#4a2a94'; blob(c, b, 0.74, -2, -3); c.fill(); c.fillStyle = k; blob(c, b, 0.56, 1, 1); c.fill();
      arc(c, '#ff7fd0', 3, b.x, b.y, b.r * 0.72, b.r * 0.66, 0.5, 1.5); arc(c, CY, 3, b.x, b.y, b.r * 0.72, b.r * 0.66, 1.75, 2.6); el(c, b.x - b.r * 0.34, b.y - b.r * 0.46, b.r * 0.3, b.r * 0.13, WH, -0.5); el(c, b.x + b.r * 0.12, b.y - b.r * 0.58, 3, 2.4, WH);
    }
  });
  c.globalCompositeOperation = 'source-over';
}
// Croûte : quatre éclats qui s'écartent à mesure qu'elle cède. Un trésor luit entre eux.
function pierre(c, b, t, gt) {
  const k = b.tresor ? '#ffdf8a' : '#e6dcc2', hp = Math.min(HP[CROUTE], b.hp + Math.max(0, gt - b.vu - 0.12) * 25) / HP[CROUTE], u = 1 - hp, vif = u > 0 && gt - b.vu < 0.1 ? 1 : 0;
  const pt = (i, m) => { const a = i * TAU / 8 + b.p, r = b.r * m * (i % 2 ? 1.22 : 1.05); return [Math.cos(a) * r, Math.sin(a) * r]; };
  c.save(); c.translate(b.x + Math.sin(t * 90) * 1.8 * u * vif, b.y);
  c.fillStyle = INK; c.beginPath(); for (let i = 0; i < 8; i++) { const [x, y] = pt(i, 1.12 + u * 0.3); c.lineTo(x + 2, y + 4); } c.closePath(); c.fill();
  if (b.tresor || u > 0.02) { c.fillStyle = b.tresor ? JA : dark(k, 0.7); c.beginPath(); for (let i = 0; i < 8; i++) c.lineTo(...pt(i, 0.95 + u * 0.3)); c.closePath(); c.fill(); }
  for (let j = 0; j < 4; j++) {
    const a = (j * 2 + 1) * TAU / 8 + b.p, e = 0.9 + Math.ceil(u * 4) * 1.5, dx = Math.cos(a) * e, dy = Math.sin(a) * e;
    for (const [m, ox, oy, col] of [[1, 0, 0, dark(k, 0.3)], [0.85, -1.6, -2.6, j === (vif ? Math.floor(t * 20) % 4 : 9) ? WH : k]]) { c.fillStyle = col; c.beginPath(); c.moveTo(dx + ox, dy + oy); for (let i = 0; i < 3; i++) { const [x, y] = pt(j * 2 + i, m); c.lineTo(x + dx + ox, y + dy + oy); } c.closePath(); c.fill(); }
  }
  c.restore(); if (b.tresor) { const z = Math.sin(t * 5 + b.p); if (z > 0) etoile(c, b.x + 6, b.y - 7, 4 + z * 9); }
}
// Autocollant : la partie décollée se replie sur le reste.
function vignette(c, e, t) {
  if (e.fin) { if (e.t < 1) { c.save(); c.translate(e.x - e.s * e.t * 40, e.y - e.t * 190 + e.t * e.t * 260); c.rotate(e.t * 7 * -e.s); c.scale(Math.cos(e.t * 11) * 0.8 + 0.2, 1); re(c, -e.w / 2, -e.h / 2, e.w, e.h, INK, 8); re(c, -e.w / 2 + 3, -e.h / 2 + 3, e.w - 6, e.h - 6, WH, 6); c.restore(); } return; }
  const f = e.s * e.w * (e.u - 0.5), pli = 13 + e.u * 20 + Math.sin(t * 6) * 2.5, L = -e.w / 2, H2 = e.h / 2; c.save(); c.translate(e.x, e.y);
  c.save(); c.beginPath(); c.rect(e.s < 0 ? L - 4 : f, -H2 - 4, e.s < 0 ? f - L + 4 : e.w / 2 - f + 4, e.h + 10); c.clip();
  re(c, L + 2, -H2 + 4, e.w, e.h, 'rgba(20,10,46,.35)', 8); re(c, L, -H2, e.w, e.h, WH, 8); re(c, L + 4, -H2 + 4, e.w - 8, e.h - 8, '#ff5fa8', 5); re(c, L + 4, -H2 + 4, e.w - 8, 11, light('#ff5fa8', 0.25), 5);
  label(c, 'LAVE', 0, -6, 17); label(c, 'MOI', 0, 11, 17); c.restore();
  const g = f + e.s * pli, r = H2 + 3; po(c, 'rgba(20,10,46,.3)', f, -r + 5, g + e.s * 4, -r + 9, g + e.s * 4, r - 1, f, r + 3); po(c, INK, f - e.s * 2, -r, g + e.s * 2, -r + 6, g + e.s * 2, r - 6, f - e.s * 2, r); po(c, '#dfe6f5', f, -r + 3, g, -r + 8, g, r - 8, f, r - 3); po(c, WH, f, -r + 3, f + e.s * pli * 0.4, -r + 5, f + e.s * pli * 0.4, r - 5, f, r - 3);
  const z = (t * 1.6) % 1; if (e.u < 0.05) { c.globalAlpha = 1 - z; arc(c, INK, 7, f, 0, 14 + z * 16, 14 + z * 16, 0, TAU); arc(c, WH, 4, f, 0, 14 + z * 16, 14 + z * 16, 0, TAU); c.globalAlpha = 1; }
  c.restore();
}
function dore(v) {                                                                    // l'engin en or : une couche de métal, posée sur l'image une seule fois
  const c = v.cn, nu = sprite(SPR, c => c.drawImage(v.net, 0, 0, SPR, SPR)); c.save(); c.globalCompositeOperation = 'color'; c.fillStyle = '#ffb000'; c.fillRect(-SPR, -SPR, SPR * 2, SPR * 2);
  c.globalCompositeOperation = 'destination-in'; c.drawImage(nu, -SPR / 2, -SPR / 2, SPR, SPR); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,196,30,.42)'; c.fillRect(-SPR, -SPR, SPR * 2, SPR * 2); nu.width = 1;
  for (const [x, w] of [[-120, 26], [-78, 9], [30, 34], [84, 11]]) po(c, 'rgba(255,255,255,.42)', x, 190, x + w, 190, x + w + 130, -190, x + 130, -190); c.restore();
}
function calques(v) {
  if (v.net) return;
  v.net = sprite(SPR, (c, h) => { c.translate(h, h); v.cn = c; v.E.draw(c, v.col); }); if (v.or) dore(v);
  v.sale = sprite(SPR, (c, h) => { c.translate(h, h); v.cs = c; salir(c, v); });
  v.clip = new Path2D(); for (const [k, ...p] of v.E.zone) { const q = new Path2D(); if (k === 'e') q.ellipse(p[0], p[1], p[2], p[3], p[4] || 0, 0, TAU); else if (k === 'r') q.roundRect(...p); else { for (let i = 0; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.closePath(); } v.clip.addPath(q); }
}
const rond = (c, i) => { const j = i * 7919 % 13 / 13, x = cx(i) + j - 0.5, y = cy(i) + (i * 31 % 7) / 7 - 0.5, r = 6.8 + j * 1.6; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };   // un peu d'irrégularité : un bord d'eau, pas une grille
function efface(v) {
  if (!v.ops.length) return; const c = v.cs; let trou = 0;
  const fin = () => { if (trou) { c.globalCompositeOperation = 'destination-out'; c.fill(); c.globalCompositeOperation = 'source-over'; trou = 0; } };
  for (const [k, a, b] of v.ops) {
    if (!k) { if (!trou) { c.beginPath(); trou = 1; } rond(c, a); if (v.sali[a]) { c.moveTo(cx(a) + 11, cy(a)); c.arc(cx(a), cy(a), 11, 0, TAU); } for (const o of AUTOUR) if (!v.dans[a + o]) rond(c, a + o); continue; }
    fin(); c.save(); c.clip(v.clip);
    if (k === 1) { el(c, a, b, 10, 9, '#5f9a2e'); el(c, a - 1, b - 1.5, 7.5, 6, '#a6dc4c'); el(c, a - 3, b - 3.5, 2, 1.4, WH); }
    else { el(c, a, b, 12, 10.5, dark(TERRE, 0.25)); el(c, a, b + 2, 5.4, 4.6, '#4a2a18'); for (const q of [-1, 0, 1]) el(c, a + q * 5, b - 5 + Math.abs(q) * 2, 2.4, 2.8, '#4a2a18'); }
    c.restore();
  }
  fin(); v.ops.length = 0;
}

/* ---------- Dessin : la scène ---------- */
const FETE = {                                                                     // le tour de chaque engin quand il repart propre
  soucoupe: (c, u, t) => { for (let i = 0; i < 7; i++) { const a = Math.PI * (0.13 + i * 0.123); if ((i + (t * 12 | 0)) % 2) { el(c, Math.cos(a) * 128, 28 + Math.sin(a) * 34, 15, 15, WH); el(c, Math.cos(a) * 128, 28 + Math.sin(a) * 34, 9, 9, CO); } } },
  van: (c, u, t, k, or) => { c.save(); c.beginPath(); c.roundRect(-32, -84, 140, 54, 11); c.clip(); re(c, -32, -84, 140, 54, or ? '#c98a1e' : '#2f8fd6'); c.translate(38, -40 - Math.abs(Math.sin(t * 14)) * 8); c.scale(0.92, 0.92); octave(c, { mood: 'content', t, col: k === CO ? VI : '#ff5d73', look: -0.4 }); c.restore(); },
  baleine: (c, u, t) => { const h = 70 * back(clamp(u * 2.2, 0, 1)); for (const s of [-1, 1]) { li(c, CY, 15, -21, -74, -21 + s * 8, -74 - h * 0.8, -21 + s * 36, -74 - h, -21 + s * 50, -60 - h * 0.6); li(c, WH, 5, -21, -76, -21 + s * 7, -74 - h * 0.8, -21 + s * 33, -76 - h); } arc(c, INK, 6, -96, 20, 14, 13, Math.PI * 1.05, Math.PI * 1.95); },
  fusee: (c, u, t) => { const h = 46 + Math.sin(t * 60) * 10; po(c, CO, -34, 154, 34, 154, 12, 170 + h, 0, 200 + h * 1.4, -12, 170 + h); po(c, JA, -22, 154, 22, 154, 0, 176 + h); po(c, WH, -11, 154, 11, 154, 0, 156 + h * 0.6); },
  canard: (c, u, t, k) => { const o = Math.abs(Math.sin(t * 16)) * 12; const b = k === JA ? '#ff7a1a' : CO; el(c, -118, -46, 30, 6 + o, INK); vol(c, ['e', -118, -38 + o, 34, 12, -0.2], dark(b, 0.15), -2, -4); vol(c, ['e', -120, -58 - o * 0.4, 40, 14, 0.12], b, -4, -6); },
};
function vehicule(c, t, v, fete, u, gt) {
  c.drawImage(v.net, -SPR / 2, -SPR / 2, SPR, SPR);
  if (v.left && v.left < v.n * (1 - OK)) for (const [col, r] of [[INK, 11.5 + Math.sin(t * 7) * 1.5], [v.or || v.col === JA ? CY : JA, 9.5 + Math.sin(t * 7) * 1.5]]) {   // ce qui reste se cerne d'un halo battant
    c.fillStyle = col; c.beginPath(); for (let i = 0; i < N; i++) if (v.ty[i]) { c.moveTo(cx(i) + r, cy(i)); c.arc(cx(i), cy(i), r, 0, TAU); } c.fill();
  }
  if (v.left && v.left < v.n * (1 - OK)) { c.fillStyle = dark(TERRE, 0.2); c.beginPath(); for (let i = 0; i < N; i++) if (v.ty[i] === DUST) { c.moveTo(cx(i) + 6, cy(i)); c.arc(cx(i), cy(i), 6, 0, TAU); } c.fill(); }   // une miette reste visible même si ses voisines sont parties
  for (const b of v.pierres) if (b.sous && !b.mort) pierre(c, b, t, gt);
  if (v.left) c.drawImage(v.sale, -SPR / 2, -SPR / 2, SPR, SPR);
  for (const [m, bas, haut, r, col] of [[BOUE, 0.45, 0.85, 5.2, 'rgba(214,160,104,.55)'], [BOUE, -1, 0.45, 5.6, 'rgba(240,205,160,.8)'], [GRAS, -1, 0.6, 5.6, 'rgba(150,118,232,.75)']]) {   // la matière pâlit avant de céder, et la boue refonce si on la quitte
    c.fillStyle = col; c.beginPath(); for (let i = 0; i < N; i++) if (v.ty[i] === m && v.hp[i] < HP[m]) { const q = m === BOUE ? tient(v, i, gt) : v.hp[i] / HP[m]; if (q > bas && q <= haut) { c.moveTo(cx(i) + r, cy(i)); c.arc(cx(i), cy(i), r, 0, TAU); } } c.fill();
  }
  for (const b of v.pierres) if (!b.sous && !b.mort) pierre(c, b, t, gt);
  if (v.colle) vignette(c, v.colle, t);
  if (fete) FETE[v.id](c, u, t, v.col, v.or);
  const r = v.eclats ||= (() => { const q = rng(v.graine + 1), l = []; for (let i = 0; i < 400 && l.length < 9; i++) { const k = q.int(0, N - 1); if (v.dans[k]) l.push(k); } return l; })();
  r.forEach((k, i) => { if (v.ty[k] || !fete && i > 4) return; const s = Math.sin(t * (fete ? 9 : 2.4) + i * 1.9); if (s > 0.2) etoile(c, cx(k), cy(k), (s - 0.2) * (fete ? 24 : 12)); });
}
const bidule = (c, x, y, col) => { el(c, x + 4, y + 40, 32, 9, 'rgba(14,58,58,.28)'); re(c, x - 25, y - 14, 50, 54, dark(col, 0.28), 14); re(c, x - 25, y - 16, 46, 50, col, 13); };
function peint(c, t, g, { pal, view, pct, prime }) {
  const { x0, y0, x1, y1 } = view, v = g.v, bg = pal.bg, wash = g.ph === 'lave';
  /* Fond : ciel, planètes, bulles */
  c.fillStyle = bg; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  el(c, 330, 60, 190, 190, light(bg, 0.22)); el(c, 330, 60, 140, 140, light(bg, 0.36));
  boule(c, 74, 172, 30, '#ff9fc4'); c.save(); c.translate(74, 172); c.rotate(-0.3); arc(c, WH, 7, 0, 0, 48, 12, -0.35, Math.PI + 0.35); c.restore();
  boule(c, 318, 176, 15, '#ffd76a');
  for (let i = 0; i < 12; i++) { const s = 5 + i * 7 % 11, u = (t * (0.03 + i % 4 * 0.012) + i * 0.37) % 1, x = 50 + i * 83 % 300 + Math.sin(t + i) * 9, y = 500 - u * 420; arc(c, 'rgba(255,255,255,.75)', 2, x, y, s, s, 0, TAU); el(c, x - s * 0.35, y - s * 0.4, s * 0.24, s * 0.16, WH, -0.6); }
  for (let i = 0; i < 11; i++) { const q = 4 + i * 5 % 6 + Math.sin(t * 1.7 + i * 2) * 2; etoile(c, 22 + i * 137 % 365, 84 - i * 53 % 150, q); }
  /* Sol carrelé */
  const sol = pal.sea; c.fillStyle = sol; c.fillRect(x0, 440, x1 - x0, y1 - 440); c.fillStyle = light(sol, 0.18);
  for (let j = 0, y = 440, h = 11; y < y1; y += h, h *= 1.42, j++) for (let i = -9; i < 9; i++) if ((i + j) & 1) { const a = 1 + (y - 440) / 190, b = 1 + (y + h - 440) / 190; c.beginPath(); c.moveTo(200 + i * 38 * a, y); c.lineTo(200 + (i + 1) * 38 * a, y); c.lineTo(200 + (i + 1) * 38 * b, y + h); c.lineTo(200 + i * 38 * b, y + h); c.fill(); }
  c.fillStyle = dark(sol, 0.2); c.fillRect(x0, 437, x1 - x0, 5);
  /* Portique et rouleaux */
  if (v.or) { c.save(); c.translate(CX, CY0); c.rotate(t * 0.35); c.fillStyle = 'rgba(255,226,110,.75)'; for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.beginPath(); c.moveTo(0, 0); c.lineTo(-34, -230); c.lineTo(34, -230); c.fill(); } c.restore(); }
  const vite = g.ph === 'lave' ? 1.5 : 9; g.rot = (g.rot || 0) + (t - (g.vt ?? t)) * vite; g.vt = t;
  for (const s of [-1, 1]) {
    const x = 200 + s * 184; el(c, x, 503, 30, 10, 'rgba(14,58,58,.25)'); re(c, x - 5, 108, 10, 392, dark(sol, 0.6), 4);
    for (let i = 0; i < 15; i++) { const y = 140 + i * 24, k = (i + Math.floor(g.rot)) % 2 ? CO : WH, w = 21 + Math.sin(i * 2.1 + g.rot * 2.2) * 3; el(c, x + 2, y + 5, w, 15, dark(k, 0.26)); el(c, x, y, w, 13, k); el(c, x - w * 0.4, y - 5, 6, 3, light(k, 0.55)); }
    re(c, x - 24, 494, 48, 14, dark(sol, 0.6), 6);
  }
  re(c, 4, 106, 392, 30, dark(sol, 0.68), 12); re(c, 4, 100, 392, 28, dark(sol, 0.5), 12); 
  const reste = v.pat - v.age, presse = wash && !g.over && reste < KLAXON;   // les ampoules s'éteignent une à une : c'est l'heure du départ
  for (let i = 0; i < 9; i++) { const on = wash ? i < Math.ceil(reste / v.pat * 9) && !(presse && t * 5 % 1 > 0.6) : (i + Math.floor(t * 10)) % 3 === 0; el(c, 32 + i * 42, 114, 8.5, 8.5, dark(sol, 0.82)); if (on) { el(c, 32 + i * 42, 114, 7, 7, presse ? CO : JA); el(c, 30 + i * 42, 112, 2, 2, WH); } }
  /* Plateau */
  el(c, 200, 520, 186, 34, 'rgba(14,58,58,.28)'); re(c, 32, 494, 336, 52, dark(sol, 0.72), 24); el(c, 200, 494, 168, 27, dark(sol, 0.3)); el(c, 200, 490, 162, 24, light(sol, 0.42)); arc(c, light(sol, 0.7), 4, 200, 490, 138, 18, 2.4, 5);
  el(c, 200, 493, 118, 13, 'rgba(14,58,58,.3)');

  for (const q of g.file) if (q.net && q.mode && q !== v && q !== g.sort?.v) { if (q.mode !== 'rate') q.mini = sprite(64, c => c.drawImage(q.net, 0, 0, 64, 64)); q.net.width = q.sale.width = 1; q.net = 0; }   // une vignette pour la photo finale, et la mémoire est rendue
  /* Engin en place, et celui qui repart */
  calques(v); efface(v); if (!g.sort && g.ph === 'lave' && g.file[g.k + 1] && !g.file[g.k + 1].net && pct() > 0.4) calques(g.file[g.k + 1]);   // le suivant est préparé d'avance
  const e = g.ph === 'entre' ? 1 - ease(clamp(g.pt / 0.5, 0, 1)) : 0, pousse = g.on && g.touche && !g.vide, f = g.ph === 'fete' ? g.pt : 0;
  const flotte = v.E.vole ? Math.sin(t * 1.8) * 2 : 0, jx = pousse ? (Math.random() - 0.5) * 1.6 : 0;
  const tr = g.klax > 0 || wash && v.pat - v.age < 1 ? Math.sin(t * 70) * 2.2 : 0;
  c.save(); c.translate(CX + e * 470 + jx + tr, CY0 + flotte - Math.abs(Math.sin(f * 12)) * 16 * (v.mode === 'rate' ? 0 : 1)); c.rotate(e * 0.12 + (pousse ? clamp((g.x - CX) / 160, -1, 1) * 0.006 : 0));
  vehicule(c, t, v, g.ph === 'fete' && v.mode !== 'rate', f, g.t);
  if (wash) {
    c.save(); c.clip(v.clip);
    for (const q of g.trainee) { c.globalAlpha = 0.34 * (1 - q.t / 0.5); el(c, q.x - CX, q.y - CY0, q.r * 0.9, q.r * 0.9, WH); } c.globalAlpha = 1;
    for (const q of g.gouttes) { const k = q.k === GRAS ? '#4a2a94' : q.k === CROUTE ? '#cbbf9f' : '#6b4024'; c.globalAlpha = 1 - q.t / 1.4; re(c, q.x - CX - 2, q.y - CY0 - q.l, 4.4, q.l + 3, k, 2.2); el(c, q.x - CX, q.y - CY0 + 2, 3.6, 4, k); } c.globalAlpha = 1; c.restore();
  }
  betes(c, t, v); c.restore();
  if (g.sort) {
    const s = g.sort.v, u = g.sort.t / 0.8, w = u * u; c.save();
    if (s.mode === 'rate') { c.translate(CX - w * 480, CY0 + Math.sin(t * 40) * 2); for (let i = 0; i < 4; i++) el(c, 150 + i * 30 + u * 60, 90 - i * 14, 16 + i * 5, 14 + i * 5, dark('#6b5a80', 0.25)); } else if (s.id === 'van' || s.id === 'canard') { c.translate(CX - w * 520, CY0 - Math.abs(Math.sin(u * 9)) * 22); c.rotate(-0.06); } else { c.translate(CX + (s.id === 'soucoupe' ? Math.sin(u * 14) * 34 : 0), CY0 - w * 640); c.rotate(s.id === 'soucoupe' ? Math.sin(u * 14) * 0.16 : s.id === 'baleine' ? u * 0.5 : 0); }
    vehicule(c, t, s, s.mode !== 'rate', 1, g.t); if (s.chat.st !== 'boude') betes(c, t, s); c.restore();
    
  }
  /* Jauge sur le plateau, par-dessus le pointillé qui mène la graisse au savon */
  const sx = SAVON[0];
  if (wash && g.savon <= 0 && g.t - (g.tGras ?? -9) < 1.4) { c.setLineDash([3, 15]); c.lineDashOffset = -t * -60; for (const [w, k] of [[10, INK], [6, light(RO, 0.4)]]) li(c, k, w, g.gx, g.gy, sx, SAVON[1] - 34); c.setLineDash([]); }
  const p = pct(), pret = p >= OK && wash, X = 52, L = 250;
  re(c, X, 512, L, 24, INK, 12); if (p > 0.03) { re(c, X + 3, 515, (L - 6) * p, 18, pret ? JA : CY, 9); re(c, X + 8, 517, Math.max(0, (L - 16) * p), 4, 'rgba(255,255,255,.55)', 2); }
  re(c, X + L * OK - 2, 508, 4, 32, WH, 2); label(c, Math.floor(p * 100) + ' %', X + 34, 525, 15);
  etoile(c, X + L + 2, 524, 17 + (pret ? Math.sin(t * 9) * 2 : 0), INK); etoile(c, X + L + 2, 524, 12 + (pret ? Math.sin(t * 9) * 2 : 0), v.left ? JA : WH);
  if (!g.over && g.ph !== 'fete') { const z = wash ? clamp(1 - (v.age - 0.7) / 0.3, 0, 1) : 1; label(c, '+' + prime(), 340 - z * 6, 525 - z * 4, 15 + z * 9, JA); if (v.or) { el(c, 52, 484, 21, 21, INK); el(c, 52, 484, 17, 17, CO); label(c, '× 2', 52, 485, 15); } }   // la prime de l'engin s'annonce en grand à son arrivée
  /* Savon et cloche */
  const sy = SAVON[1] - Math.abs(Math.sin(g.saute * 9)) * 14 * g.saute, vaut = v.taches.some(q => q.t === GRAS) && wash && g.savon <= 0 && v.ty.includes(GRAS);
  if (vaut) arc(c, WH, 4, sx, SAVON[1] + 6, 44 + Math.sin(t * 6) * 3, 44 + Math.sin(t * 6) * 3, 0, TAU);
  bidule(c, sx, sy, RO); re(c, sx - 9, sy - 28, 18, 14, WH, 4); re(c, sx - 18, sy - 36, 32, 10, INK, 5); el(c, sx - 2, sy + 10, 15, 15, WH); arc(c, CY, 3, sx - 2, sy + 10, 9, 9, 0, TAU); el(c, sx + 2, sy + 6, 3, 3, RO); if (g.savon > 0) { arc(c, INK, 8, sx, SAVON[1] + 6, 42, 42, 0, TAU); arc(c, RO, 5, sx, SAVON[1] + 6, 42, 42, -Math.PI / 2, -Math.PI / 2 + TAU * g.savon / 5); }
  const bx = BELL[0], by = BELL[1], bk = pret ? JA : dark(JA, 0.45); el(c, bx + 4, by + 40, 34, 9, 'rgba(14,58,58,.28)');
  if (pret) for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t * 0.8; li(c, WH, 5, bx + Math.cos(a) * 42, by + Math.sin(a) * 42, bx + Math.cos(a) * (50 + Math.sin(t * 9) * 4), by + Math.sin(a) * (50 + Math.sin(t * 9) * 4)); }
  re(c, bx - 32, by + 26, 64, 14, dark(sol, 0.72), 7); c.save(); c.translate(bx, by - 24); c.rotate(Math.sin(t * 26) * 0.35 * Math.min(1, g.sonne * 1.6) + (pret ? Math.sin(t * 8) * 0.07 : 0)); el(c, 0, 50, 7, 7, INK); vol(c, ['p', -10, 0, 10, 0, 20, 14, 22, 34, 31, 46, -31, 46, -22, 34, -20, 14], bk, -6, -3); el(c, 0, -2, 7, 7, dark(bk, 0.2)); re(c, -13, 12, 6, 22, light(bk, 0.6), 3); c.restore();
  if (pret) label(c, 'Livrer', bx, by + 60, 17);

  /* Pépin et sa lance */
  const px = lerp(200, clamp(g.x, 130, 270), 0.7), py = 668, N0 = [px + 24, py - 26], an = Math.atan2(g.y - N0[1], g.x - N0[0]), bas = !g.on, a = bas ? -1.15 : an, rec = g.on && !g.vide ? Math.random() * 3 : 0, nx = N0[0] + Math.cos(a) * (40 - rec), ny = N0[1] + Math.sin(a) * (40 - rec);
  c.save(); c.translate(px, py + (g.joie > 0 ? -Math.abs(Math.sin(t * 11)) * 16 : 0)); el(c, 2, 38, 28, 8, 'rgba(14,58,58,.28)');
  re(c, -44, -16, 26, 48, dark(BL, 0.3), 10); re(c, -44, -18, 23, 46, BL, 10); re(c, -39, 22 - 34 * g.p, 11, 34 * g.p, g.p > SEUIL ? WH : CO, 4); re(c, -36, -25, 8, 8, INK, 2);
  c.scale(1.6, 1.6); pepin(c, { t, mood: g.peur > 0 ? 'peur' : g.joie > 0 || g.over && g.livres ? 'joie' : 'ok', flap: g.joie > 0 ? 1 : 0.35 }); c.restore();
  li(c, INK, 7, px - 32, py + 24, px - 4, py + 34, N0[0] - Math.cos(a) * 10, N0[1] - Math.sin(a) * 10);
  if (g.on) {                                                                        // le jet, puis la gerbe
    const w = g.vide ? 0.3 : 1, R = g.R || RJ, sav = g.savon > 0, q = sav ? light(RO, 0.35) : '#b9f0ff', ux = Math.cos(an + Math.PI / 2), uy = Math.sin(an + Math.PI / 2), k = 4 * w, m = 13 * w;
    if (Math.hypot(g.x - nx, g.y - ny) > 12) { po(c, q, nx + ux * k, ny + uy * k, g.x + ux * m, g.y + uy * m, g.x - ux * m, g.y - uy * m, nx - ux * k, ny - uy * k); c.setLineDash([26, 18]); c.lineDashOffset = -t * 1100; li(c, WH, 6 * w, nx, ny, g.x, g.y); c.setLineDash([]); }
    const fin = g.dur ? 0.5 : 1; c.globalAlpha = 0.6 * fin; for (let i = 0; i < 9; i++) { const b = i * TAU / 9 + t * 7, l = R * (0.55 + Math.random() * 0.5); po(c, i % 3 ? WH : q, g.x + Math.cos(b - 0.22) * R * 0.3, g.y + Math.sin(b - 0.22) * R * 0.3, g.x + Math.cos(b) * l, g.y + Math.sin(b) * l, g.x + Math.cos(b + 0.22) * R * 0.3, g.y + Math.sin(b + 0.22) * R * 0.3); } c.globalAlpha = 1;
    el(c, g.x, g.y, R * 0.34 * fin, R * 0.34 * fin, WH); if (sav) for (let i = 0; i < 6; i++) { const b = i * 1.1 + t * 5, d = R * (0.4 + (i * 0.37 + t * 2) % 0.6); el(c, g.x + Math.cos(b) * d, g.y + Math.sin(b) * d, 5, 5, i % 2 ? WH : light(RO, 0.55)); }
  }
  c.save(); c.translate(...N0); c.rotate(a); re(c, -14, -6, 40, 13, INK, 6); re(c, -14, -7, 38, 9, g.savon > 0 ? RO : CO, 5); re(c, 22, -8, 18, 16, INK, 5); re(c, 24, -7, 12, 6, JA, 3); el(c, 0, 6, 7, 7, WH); c.restore();
  if (bas && !g.over && g.p > 0.95 && g.t - g.leve > REPOS) { etoile(c, nx, ny, 17 + Math.sin(t * 9) * 3, INK); etoile(c, nx, ny, 12 + Math.sin(t * 9) * 3, CY); }   // reposée, la lance brille : le premier jet sera plus fort
  if (!g.over && g.p < 0.98) { const hx = g.x, hy = g.y; arc(c, INK, 9, hx, hy, 45, 45, Math.PI * 1.15, Math.PI * 1.85); arc(c, g.p > SEUIL ? CY : CO, 5, hx, hy, 45, 45, Math.PI * 1.15, Math.PI * (1.15 + 0.7 * Math.max(0.01, g.p))); }

  /* Annonces */
  if (g.recu && !g.over) { const q = g.recu, al = q.t > 0.78 ? (1 - q.t) / 0.22 : 1; c.globalAlpha = clamp(al, 0, 1); if (q.mode === 'rate') label(c, 'Reparti sale !', 200, 440, 27 * back(clamp(q.t / 0.2, 0.01, 1)), JA); else q.l.forEach(([s, n], i) => { const z = clamp((q.t - i * 0.12) / 0.18, 0, 1); if (z > 0) label(c, s + ' +' + n, 200, 424 + i * (i > 1 ? 31 : 34), (i ? 20 : q.mode === 'nickel' ? 35 : 29) * back(z), i ? WH : JA); }); c.globalAlpha = 1; }
  else if (g.dit && !g.over) { const q = g.dit, z = clamp(q.t / 0.15, 0.01, 1); label(c, q.s, q.x, q.y, 20 * back(z), WH); }
  if (g.over) {                                                                       // le tableau descend devant le portique, avec la photo de famille des engins propres
    const n = g.livres, y = lerp(-190, 0, back(clamp(g.finT / 0.35, 0.01, 1))), F = g.file.filter(q => q.mini || q === v && q.net && (q.mode === 'livre' || q.mode === 'nickel')), pas = Math.min(50, 264 / Math.max(1, F.length - 1)), cote = F.length > 7 ? 54 : 62;
    c.save(); c.translate(0, y); re(c, 24, 110, 352, 146, INK, 20); re(c, 29, 114, 342, 134, dark(sol, 0.55), 17);
    label(c, n ? n + (n > 1 ? ' engins livrés' : ' engin livré') : 'Aucun engin livré', 200, 137, 25, JA); label(c, conseil(g), 200, 166, 16, WH);
    F.forEach((q, i) => { const z = clamp((g.finT - 0.35 - i * 0.05) / 0.18, 0, 1); if (!z) return; const x = 200 + (i - (F.length - 1) / 2) * pas, h = cote * back(z), Y = 215 - Math.abs(Math.sin(t * 6 + i)) * 5; c.drawImage(q.mini || q.net, x - h / 2, Y - h / 2, h, h); if (q.mode === 'nickel') { etoile(c, x + 14, Y - 20, 12, INK); etoile(c, x + 14, Y - 20, 9, JA); } }); c.restore();
  }
}
const conseil = g => g.sec ? 'Lève le doigt plus souvent' : g.rates ? ['', 'Frotte plus large', 'Reste sur la boue', 'Pense au savon', 'Reste sur les croûtes', 'Décolle par le coin'][g.reste] : g.forces > 1 ? 'Sonne plus tôt' : g.reveils > 2 ? 'Contourne le chat' : g.manque ? g.manque.s : g.nickels ? g.nickels + ' nickel' + (g.nickels > 1 ? 's' : '') : 'Vise un nickel';
function betes(c, t, v) {
  if (v.butin && v.butin.t < 1) { const u = v.butin.t, y = v.butin.y - 56 * back(clamp(u * 2.2, 0, 1)), z = u > 0.8 ? (1 - u) * 5 : 1; c.save(); c.translate(v.butin.x, y); c.scale(z * Math.cos(u * 9) || 0.01, z); po(c, INK, -22, -8, -12, -20, 12, -20, 22, -8, 0, 22); po(c, CY, -18, -8, -10, -16, 10, -16, 18, -8, 0, 17); po(c, light(CY, 0.6), -18, -8, -10, -16, -4, -8, 0, 17); po(c, WH, -4, -8, 0, -16, 8, -8); c.restore(); }
  for (const m of v.lim) if (m.st === 1 || m.st === 2) { c.save(); c.translate(m.x, m.y); const k = m.st === 1 ? back(clamp(m.t / 0.25, 0.01, 1)) : 1; c.scale(k * m.s * 1.25, k * 1.25); if (m.st === 2) c.rotate(m.t * 15); escargot(c, t, m.st === 2); c.restore(); }
  const q = v.chat; c.save(); if (q.st === 'boude') { c.translate(-150, 172); c.scale(1.1, 1.1); } else { c.translate(q.x, q.y); if (q.st === 'fuit') { c.translate(0, -Math.abs(Math.sin(q.t * 18)) * 14); c.scale(v.fuite[0]?.[0] > v.fuite.at(-1)?.[0] ? -1.1 : 1.1, 1.1); } }
  matou(c, q.st, t, q.ex); c.restore();
}
