// Goupilles : une fusée-aquarium vue en coupe. On tire les goupilles dans le bon ordre pour remplir la navette.
// Trois parties : le moteur (liquides, pierre, corps), les tableaux (gabarits dessinés à la main), puis la partie et son dessin.
import { STEP, TAU, clamp, lerp, ease, back, light, dark, mix, label, nf, rng } from '../core.js';
import { pepin, octave } from '../perso.js';

/* ---------- Moteur : relaxation de densité à deux noyaux, à pas fixe, sans hasard ---------- */
export const CAR = 0, EAU = 1, LAVE = 2, PIERRE = 3;
const RI = 18, ESP = 9, RP = 4.5, GRAV = 2000, VMAX = 900, RHO = 1.4, KD = 5000, KN = 16000;   // rayon d'influence, espacement, rayon d'une goutte
const MAXN = 620, GX = 23, GY = 42, SG = 24, SX = 18, SY = 31;
const NP = 14000, pI = new Int16Array(NP), pJ = new Int16Array(NP), pQ = new Float64Array(NP), pU = new Float64Array(NP), pV = new Float64Array(NP);   // paires, partagées
const tete = new Int16Array(GX * GY), suiv = new Int16Array(MAXN), rho = new Float64Array(MAXN), rhn = new Float64Array(MAXN);
const BASE = [34, 60, 34, 505, 124, 580, 124, 662, 138, 676, 262, 676, 276, 662, 276, 580, 366, 505, 366, 60];
export const CUVE = 588;                                // sous cette ligne, on est à bord

const dedansPoly = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) d = !d; return d; };
function proche(s, x, y) { const ux = s.bx - s.ax, uy = s.by - s.ay, l = ux * ux + uy * uy, k = l ? clamp(((x - s.ax) * ux + (y - s.ay) * uy) / l, 0, 1) : 0; proche.x = s.ax + ux * k; proche.y = s.ay + uy * k; return (x - proche.x) ** 2 + (y - proche.y) ** 2; }

export function monde(sp) {
  const f = () => new Float64Array(MAXN);
  const m = { sp, n: 0, t: 0, x: f(), y: f(), ox: f(), oy: f(), vx: f(), vy: f(), k: new Uint8Array(MAXN), age: f(), feu: f(), mort: new Uint8Array(MAXN), fixe: new Uint8Array(MAXN), bord: new Uint8Array(MAXN),
    segs: [], pins: [], corps: [], total: 0, dans: 0, eau: 0, lave: 0, brule: 0, bu: 0, calme: 0, tir: 0, tirees: 0, etat: '', raison: '', ev: [] };
  const mur = (p, o) => { for (let i = 0; i + 3 < p.length; i += 2) m.segs.push({ ax: p[i], ay: p[i + 1], bx: p[i + 2], by: p[i + 3], r: 5, on: true, ...o }); };
  mur(BASE); for (const p of sp.murs) mur(p); for (const p of sp.feles || []) mur(p, { fele: true });
  for (const [id, x1, y1, x2, y2] of sp.pins) { const s = { ax: x1, ay: y1, bx: x2, by: y2, r: 4, on: true }; m.segs.push(s); m.pins.push({ id, x1, y1, x2, y2, s, k: 0, tire: false, refus: 0 }); }
  for (const [t, x, y, dir = 0, porte] of sp.corps || []) m.corps.push({ t, x, y, dir, porte: m.pins.find(p => p.id === porte), vx: 0, vy: 0, r: t === 'octave' ? 25 : t === 'roc' ? 16 : 15, on: true, sol: false, dans: false, ko: 0, eveil: 0, touche: 0, bu: 0, rot: 0, saut: 0, bonds: 0, px: x, y0: y });
  // Cases des murs
  m.cases = Array.from({ length: SX * SY }, () => []);
  for (const s of m.segs) for (let j = Math.max(0, Math.floor((Math.min(s.ay, s.by) - 14) / SG)); j <= Math.min(SY - 1, Math.floor((Math.max(s.ay, s.by) + 14) / SG)); j++) for (let i = Math.max(0, Math.floor((Math.min(s.ax, s.bx) - 14) / SG)); i <= Math.min(SX - 1, Math.floor((Math.max(s.ax, s.bx) + 14) / SG)); i++) m.cases[j * SX + i].push(s);
  // Remplissage en quinconce, à l'intérieur des polygones
  for (const [k, ...p] of sp.liq) {
    let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    for (let y = y1 - RP, l = 0; y > y0; y -= ESP * 0.87, l++) for (let x = x0 + RP + (l & 1) * RP; x < x1; x += ESP) {
      if (m.n >= MAXN || !dedansPoly(p, x, y) || m.segs.some(s => proche(s, x, y) < (s.r + 4) ** 2) || m.corps.some(b => (b.x - x) ** 2 + (b.y - y) ** 2 < (b.r + 3) ** 2)) continue;
      const i = m.n++; m.x[i] = x; m.y[i] = y; m.k[i] = k; if (k === CAR) m.total++;
    }
  }
  return m;
}
export function tire(m, p) { if (p.tire) return false; p.tire = true; m.tirees++; m.calme = 0; m.tir = m.t; return true; }

const ev = (m, t, x, y) => { if (m.ev.length < 40) m.ev.push(t, x, y); };
function pierre(m, i) { m.k[i] = PIERRE; m.age[i] = 0.001; m.feu[i] = 0; ev(m, 'pierre', m.x[i], m.y[i]); }
function brule(m, i) { if (!m.feu[i] && !m.bord[i]) { m.feu[i] = 0.001; m.brule++; ev(m, 'feu', m.x[i], m.y[i]); } }

export function pas(m) {
  const dt = STEP, { x, y, ox, oy, vx, vy, k, age, feu, mort, fixe, bord, sp } = m;
  m.t += dt; m.calme += dt;
  for (const p of m.pins) if (p.tire && p.s.on) { p.k += dt / 0.14; if (p.k >= 1) p.s.on = false; else { p.s.ax = lerp(p.x1, p.x2, p.k); p.s.ay = lerp(p.y1, p.y2, p.k); } }
  let n = m.n;
  for (let i = 0; i < n; i++) {
    ox[i] = x[i]; oy[i] = y[i];
    if (k[i] === PIERRE) { age[i] += dt; if (fixe[i]) continue; }
    vy[i] += GRAV * dt; if (k[i] === LAVE) { vx[i] *= 0.985; vy[i] *= 0.995; }
    const v = vx[i] * vx[i] + vy[i] * vy[i]; if (v > VMAX * VMAX) { const q = VMAX / Math.sqrt(v); vx[i] *= q; vy[i] *= q; }
    x[i] += vx[i] * dt; y[i] += vy[i] * dt;
  }
  // Voisinage
  tete.fill(-1); let np = 0;
  for (let i = n - 1; i >= 0; i--) { const c = clamp(x[i] / RI | 0, 0, GX - 1) + clamp(y[i] / RI | 0, 0, GY - 1) * GX; suiv[i] = tete[c]; tete[c] = i; rho[i] = 0; rhn[i] = 0; }
  for (let cy = 0; cy < GY; cy++) for (let cx = 0; cx < GX; cx++) {
    const c = cy * GX + cx; if (tete[c] < 0) continue;
    for (let q = 0; q < 5; q++) {
      const ex = cx + (q === 1 ? 1 : q === 2 ? -1 : q === 4 ? 1 : 0), ey = cy + (q > 1 ? 1 : 0); if (ex < 0 || ex >= GX || ey >= GY) continue;
      for (let i = tete[c]; i >= 0; i = suiv[i]) for (let j = q ? tete[ey * GX + ex] : suiv[i]; j >= 0; j = suiv[j]) {
        const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy; if (d2 >= RI * RI || (fixe[i] && fixe[j])) continue;
        const d = Math.sqrt(d2) || 0.01, w = 1 - d / RI, w2 = w * w;
        rho[i] += w2; rho[j] += w2; rhn[i] += w2 * w; rhn[j] += w2 * w;
        if (np < NP) { pI[np] = i; pJ[np] = j; pQ[np] = w; pU[np] = dx / d; pV[np++] = dy / d; }
        if (d < 12.5 && (k[i] !== k[j] || feu[i] !== feu[j])) contact(m, k[i] < k[j] ? i : j, k[i] < k[j] ? j : i);
      }
    }
  }
  const d2t = dt * dt;
  for (let q = 0; q < np; q++) {
    const i = pI[q], j = pJ[q], w = pQ[q], P = KD * (Math.max(-0.2, rho[i] - RHO) + Math.max(-0.2, rho[j] - RHO)), N = KN * (rhn[i] + rhn[j]);
    let D = d2t * (P * w + N * w * w); if (D > 2.5) D = 2.5;
    const a = fixe[i] ? 0 : fixe[j] ? 1 : 0.5; x[i] -= D * pU[q] * a; y[i] -= D * pV[q] * a; x[j] += D * pU[q] * (1 - a); y[j] += D * pV[q] * (1 - a);
  }
  // La pierre prise est un mur : rien ne filtre entre ses grains
  const pente = (sp.pente || 0) * (m.dans > m.total * 0.4 ? 0.9 : 0.25);
  for (let q = 0; q < np; q++) {
    const i = pI[q], j = pJ[q]; if (fixe[i] === fixe[j] || pQ[q] < 0.35) continue;
    const a = fixe[i] ? j : i, b = fixe[i] ? i : j, dx = x[a] - x[b], dy = y[a] - y[b], d2 = dx * dx + dy * dy; if (d2 < 90.25) { const d = Math.sqrt(d2) || 0.01, e = (9.5 - d) / d; x[a] += dx * e; y[a] += dy * e; if (sp.pente && k[a] === CAR) x[a] += pente; }     // la pierre penche un peu vers la sortie, et de plus en plus : pas de longue fin au goutte à goutte
  }
  corps(m, dt);
  let dans = 0, eau = 0;
  for (let i = 0; i < n; i++) {
    if (!fixe[i]) {
      let mur = 0;
      for (const s of m.cases[clamp(y[i] / SG | 0, 0, SY - 1) * SX + clamp(x[i] / SG | 0, 0, SX - 1)]) if (s.on) {
        const R = s.r + RP, d2 = proche(s, x[i], y[i]); if (d2 >= R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), e = (R - d) / d; x[i] += (x[i] - proche.x) * e; y[i] += (y[i] - proche.y) * e; mur = 1;
      }
      vx[i] = (x[i] - ox[i]) / dt; vy[i] = (y[i] - oy[i]) / dt;
      if (k[i] === PIERRE) { if (age[i] > 1.3) mort[i] = 1; if (rho[i] > 0.9) { vx[i] *= 0.8; vy[i] *= 0.8; if (vx[i] * vx[i] + vy[i] * vy[i] < 3600) { fixe[i] = 1; vx[i] = vy[i] = 0; } } }
      if (y[i] > 760) mort[i] = 1;
    }
    if (feu[i]) { feu[i] += dt; if (k[i] === LAVE) { if (feu[i] > 0.045) pierre(m, i); } else if (feu[i] > 0.34) mort[i] = 1; }
    if (y[i] > CUVE && !mort[i]) { if (k[i] === CAR) { dans++; if (!bord[i]) { bord[i] = 1; m.calme = 0; ev(m, 'goutte', x[i], y[i]); } } else if (k[i] === EAU) eau++; else if (k[i] === LAVE) { m.lave++; if (!m.etat) { mort[i] = 1; ev(m, 'vapeur', x[i], y[i]); } } }
  }
  for (let i = n - 1; i >= 0; i--) if (mort[i]) { n--; for (const a of [x, y, ox, oy, vx, vy, k, age, feu, mort, fixe, bord]) a[i] = a[n]; mort[n] = 0; fixe[n] = 0; bord[n] = 0; feu[n] = 0; age[n] = 0; }
  m.n = n; m.dans = dans; m.eau = eau;
  if (!m.etat) juge(m);
}
// a a le plus petit genre : carburant < eau < lave < pierre
function contact(m, a, b) {
  const A = m.k[a], B = m.k[b];
  if (A === CAR) { if (B === LAVE) brule(m, a); else if (B === CAR && (m.feu[a] > 0.05 || m.feu[b] > 0.05)) { brule(m, a); brule(m, b); } }
  else if (A === EAU) { if (B === LAVE) { if (!m.feu[b]) m.feu[b] = 0.001; m.mort[a] = 1; ev(m, 'vapeur', m.x[a], m.y[a]); } else if (B === PIERRE && m.age[b] < 1.6) { m.mort[a] = 1; ev(m, 'vapeur', m.x[a], m.y[a]); } }
  else if (A === LAVE && B === PIERRE && !m.feu[a]) m.feu[a] = 0.001;     // la pierre gagne toute la lave voisine
}
const PLEIN = 0.85, tiree = (m, id) => m.pins.find(p => p.id === id).tire;     // part des gouttes qui remplit la navette
export const pct = m => clamp((m.dans - m.eau) / (m.total * PLEIN), 0, 1);
function rate(m, r, x, y) { if (m.etat) return; m.etat = 'rate'; m.raison = r; m.ou = [x, y]; }
function juge(m) {
  const pp = m.corps.filter(b => b.t === 'pepin'), tous = pp.every(b => b.dans); let vif = 0; for (let i = 0; i < m.n; i++) if (m.k[i] === CAR && !m.feu[i]) vif++;
  let agite = 0; for (let i = 0; i < m.n; i++) if (m.k[i] === CAR && !m.bord[i] && m.vx[i] * m.vx[i] + m.vy[i] * m.vy[i] > 1600) agite++;
  if (agite > m.total * 0.05 || pp.some(b => !b.dans && Math.abs(b.vx) + Math.abs(b.vy) > 60)) m.calme = 0;
  if (m.lave > 3) return rate(m, 'De la lave à bord !', 200, 600);
  if (m.eau > 20) return rate(m, 'Trop d’eau à bord !', 200, 600);
  if (m.brule > 7) return rate(m, 'Le carburant a flambé !', 200, 330);
  if (vif < m.total * 0.62) return rate(m, m.bu ? 'Octave a tout bu !' : 'Carburant perdu !', 200, 330);
  if (tous && m.dans >= m.total * PLEIN) return fini(m);
  if (m.calme > 1.2 && m.sp.bloque?.(m)) return rate(m, m.sp.feles ? 'Pépin est mal placé !' : 'Carburant coincé !', 200, 330);     // impasse : on le dit tout de suite
  const sol = m.sp.sol.every(id => typeof id === 'number' || tiree(m, id));
  if (sol && (m.calme > 0.8 || m.t - m.tir > 8)) { if (tous && m.dans >= m.total * 0.62) fini(m); else rate(m, tous ? 'Navette pas assez pleine !' : 'Pépin est resté coincé !', 200, 330); }
}
function fini(m) { if (pct(m) < 0.6) rate(m, 'Trop d’eau à bord !', 200, 600); else m.etat = 'gagne'; }

function corps(m, dt) {
  const { x, y, k, fixe, mort } = m;
  for (const b of m.corps) {
    if (!b.on) continue;
    if (b.t === 'octave') {
      for (let i = 0; i < m.n; i++) {
        const dx = x[i] - b.x, dy = y[i] - b.y, d2 = dx * dx + dy * dy, R = b.r + RP; if (d2 > R * R || k[i] === PIERRE) continue;
        if (k[i] === CAR) { if (!m.bord[i] && !m.feu[i]) { mort[i] = 1; m.bu++; b.bu++; ev(m, 'glou', x[i], y[i]); } continue; }
        const d = Math.sqrt(d2) || 1; x[i] = b.x + dx / d * R; y[i] = b.y + dy / d * R; if (++b.touche > 60 && !b.eveil) { b.eveil = 0.001; b.lave = k[i] === LAVE; ev(m, 'reveil', b.x, b.y); }
      }
      if (b.eveil && (b.eveil += dt) > 0.42) { b.on = false; b.part = m.t; ev(m, 'fuite', b.x, b.y); for (let i = 0; i < m.n; i++) if (k[i] === EAU && (x[i] - b.x) ** 2 + (y[i] - b.y) ** 2 < 95 * 95) { mort[i] = 1; ev(m, 'eclat', x[i], y[i]); } }
      continue;
    }
    if (b.dir && b.y > b.y0 + 40) b.dir = b.y > 440 ? 0 : m.sp.pente || 0;       // descendu de son perchoir, il suit la pente
    b.vy += GRAV * dt; if (b.dir && b.sol && (!b.porte || b.porte.tire) && b.vx * b.dir < 120) { b.vx += b.dir * 620 * dt; if (m.t - b.saut > 0.35) { b.saut = m.t; if (b.dir * (b.x - b.px) < 9) { b.vy = -240 - 80 * b.bonds++; b.vx = b.dir * 120; } else { b.bonds = 0; b.px = b.x; } } }     // coincé : petit bond
    let v = Math.sqrt(b.vx * b.vx + b.vy * b.vy); if (v > 800) { b.vx *= 800 / v; b.vy *= 800 / v; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.sol = false; b.rot += b.vx * dt / b.r;
    const cogne = (qx, qy, R, rebond) => {      // sort d'un cercle ou d'un mur, renvoie la vitesse d'impact
      const dx = b.x - qx, dy = b.y - qy, d = Math.sqrt(dx * dx + dy * dy) || 0.01; if (d >= R) return 0;
      const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = qx + nx * R; b.y = qy + ny * R; if (ny < -0.5) b.sol = true;
      if (vn < 0) { b.vx -= vn * nx * (1 + rebond); b.vy -= vn * ny * (1 + rebond); } return -vn;
    };
    for (const s of m.segs) if (s.on && proche(s, b.x, b.y) < (s.r + b.r) ** 2) {
      const imp = cogne(proche.x, proche.y, s.r + b.r, b.t === 'roc' ? 0.22 : 0.1);
      if (s.fele && b.t === 'roc' && imp > 90) { for (const o of m.segs) if (o.fele) o.on = false; b.on = false; ev(m, 'casse', b.x, b.y + b.r); break; }
      if (imp > 160) ev(m, b.t === 'roc' ? 'poum' : 'bing', b.x, b.y + b.r);
    }
    let mouille = 0;
    for (let i = 0; i < m.n; i++) {
      const dx = x[i] - b.x, dy = y[i] - b.y, R = b.r + RP, d2 = dx * dx + dy * dy; if (d2 >= R * R) continue;
      if (fixe[i]) { if (dy < 11) { mort[i] = 1; ev(m, 'pierre', x[i], y[i]); } else cogne(x[i], y[i], R, 0); continue; }      // il écarte les cailloux devant lui
      const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d, e = R - d; x[i] += nx * e; y[i] += ny * e; mouille++;
      const c = b.t === 'roc' ? 0.6 : 3.4; b.vx -= nx * e * c; b.vy -= ny * e * c;
      if (k[i] === LAVE && b.t === 'pepin' && ++b.touche > 5 && !b.ko) { b.ko = m.t; b.grille = true; rate(m, 'Pépin a grillé !', b.x, b.y); }
    }
    if (mouille > 2) b.sol = true;       // il nage
    if (mouille) { b.vx *= 0.985; b.vy *= 0.975; }
    for (const o of m.corps) if (o !== b && o.on) {
      const dx = o.x - b.x, dy = o.y - b.y, R = o.r + b.r; if (dx * dx + dy * dy >= R * R) continue;
      const imp = cogne(o.x, o.y, R, 0.2);
      if (b.t === 'roc' && o.t === 'octave') { b.on = false; o.eveil ||= 0.001; o.bosse = true; ev(m, 'casse', b.x, b.y); ev(m, 'reveil', o.x, o.y); break; }
      if (b.t === 'roc' && o.t === 'pepin' && imp > 60 && !o.ko) { o.ko = m.t; o.plat = true; o.r = 5; o.y += 9; rate(m, 'Pépin est aplati !', o.x, o.y); }
    }
    if (b.y > CUVE - 26 && !b.dans) { b.dans = true; m.calme = 0; ev(m, 'abord', b.x, b.y); if (b.t === 'roc') rate(m, 'Aïe, la navette !', 200, 600); }
  }
}

/* ---------- Tableaux : gabarits en coordonnées 400×720, plus une variante tirée au hasard ---------- */
// murs : lignes brisées. pins : [nom, bout, anneau]. liq : [genre, polygone]. corps : [type, x, y, sens]. sol : ordre qui marche et attente prudente (s) avant la suivante.
const cuve = (x0, x1, y0, yb, a, b, yv, yc) => [[x0, y0, x0, yb, a, yv, a, yc], [x1, y0, x1, yb, b, yv, b, yc]];     // réservoir en entonnoir : bords, haut, coude, goulot a-b, bas du goulot
const plein = (x0, x1, yt, yb, a, b, yv, yp) => [x0, yt, x1, yt, x1, yb, b, yv, b, yp, a, yp, a, yv, x0, yb];
// Petite réserve basse à droite, qui se vide droit dans la navette
const seau = () => coinD(380, 50, 44, 60);
const TROPTOT = m => tiree(m, 'a') && !tiree(m, 'lave');     // carburant versé dans l'eau : plus rien à faire
const plots = (...p) => p.map(([x, y]) => [x, y, x + 0.5, y]);
// Le grand bassin de lave que le carburant doit traverser, avec ou sans bonde
const bassin = (y, bonde) => [...bonde ? [[96, y - 25, 96, y, 146, y, 146, y + 26], [272, y - 44, 272, y, 194, y, 194, y + 26]] : [[96, y - 25, 96, y, 272, y, 272, y - 44]]];
const lac = (y, k = LAVE) => [k, 101, y - 30, 267, y - 30, 267, y - 5, 101, y - 5];
const BONDE = y => ['bonde', 190, y + 14, 102, y + 14];
// Réservoirs de coin : plancher incliné, goupille verticale
const coinG = (y, w, h, hp = h) => ({ murs: [[34, y, 34 + w, y + w * 0.3]], pin: [34 + w + 8, y + w * 0.3 + 5, 34 + w + 8, y - hp - 14], liq: [39, y - h, 34 + w + 4, y - h, 34 + w + 4, y + w * 0.3 - 5, 39, y - 5] });
const coinD = (y, w, h, hp) => { const a = coinG(y, w, h, hp), f = l => l.map((v, i) => i & 1 ? v : 400 - v); return { murs: a.murs.map(f), pin: f(a.pin), liq: f(a.liq) }; };
// Entonnoir où dort Octave
const NID = [[58, 296, 58, 334, 168, 372, 168, 440], [342, 296, 342, 334, 232, 372, 232, 440]], DODO = ['octave', 200, 408];
export const GABARITS = [
  /* 1 : on tire, ça coule */ [
    r => { const d = r.int(-14, 14); return { murs: [...cuve(122, 278, 150, 222, 174, 226, 252, 300), [96, 372 + d, 206, 402 + d], [304, 442 + d, 194, 472 + d]], pins: [['a', 178, 278, 282, 278]], liq: [[CAR, ...plein(122, 278, 186, 222, 174, 226, 252, 276)]], sol: ['a'] }; },
    r => { const d = r.int(-16, 16), a = coinG(250, 74, 58), b = coinD(250, 74, 58); return { murs: [...a.murs, ...b.murs, [156, 356 + d, 200, 332 + d, 244, 356 + d], ...plots([106, 408], [168, 428], [232, 428], [294, 408])], pins: [['a', ...a.pin], ['b', ...b.pin]], liq: [[CAR, ...a.liq], [CAR, ...b.liq]], sol: ['a', 0, 'b'] }; },
    r => { const d = r.int(-12, 12); return { murs: [...cuve(120, 280, 146, 206, 174, 226, 236, 424 + d), ...plots([96, 340], [304, 340], [130, 440], [270, 440])], pins: [['a', 178, 264, 282, 264], ['b', 222, 404 + d, 118, 404 + d]], liq: [[CAR, ...plein(120, 280, 172, 206, 174, 226, 236, 262)]], corps: [['pepin', 200, 384 + d]], sol: ['b', 0, 'a'] }; },
  ],
  /* 2 : la lave, à ne pas toucher */ [
    r => { const d = r.int(-10, 10); return { murs: [...cuve(112, 288, 122, 264, 174, 226, 294, 340), [110, 412 + d, 200, 392 + d, 290, 412 + d]], pins: [['lave', 116, 192, 326, 192], ['a', 178, 320, 284, 320]], liq: [[LAVE, 117, 144, 283, 144, 283, 188, 117, 188], [CAR, ...plein(112, 288, 234, 264, 174, 226, 294, 318)]], sol: ['a'] }; },
    r => { const d = r.int(-10, 10); return { murs: [[52, 146, 52, 232, 112, 262, 112, 306], [160, 306, 160, 262, 200, 236, 240, 262, 240, 306], [348, 146, 348, 232, 288, 262, 288, 306], [146, 404 + d, 200, 372 + d, 254, 404 + d]], pins: [['mix', 200, 230, 200, 132], ['lave', 156, 286, 62, 286], ['a', 244, 286, 338, 286]],
      liq: [[LAVE, 57, 190, 196, 190, 196, 234, 160, 258, 160, 282, 112, 282, 112, 262, 57, 232], [CAR, 204, 182, 343, 182, 343, 232, 288, 262, 288, 282, 240, 282, 240, 262, 204, 234]], sol: ['a'] }; },
    r => { const d = r.int(-8, 12); return { murs: [[140, 146, 140, 214, 174, 232, 174, 268, 70, 282], [260, 146, 260, 214, 226, 232, 226, 268, 330, 282], [70, 328, 200, 312, 330, 328], [34, 450 + d, 158, 450 + d], ...plots([300, 400], [250, 430])],
      pins: [['mal', 90, 320, 90, 236], ['a', 310, 320, 310, 236], ['lave', 152, 444 + d, 152, 372 + d]], liq: [[CAR, 145, 196, 255, 196, 255, 214, 226, 232, 226, 272, 304, 284, 304, 318, 200, 306, 96, 318, 96, 284, 174, 272, 174, 232, 145, 214], [LAVE, 39, 408 + d, 148, 408 + d, 148, 445 + d, 39, 445 + d]], sol: ['a'] }; },
    // Le même décor qu'au tableau 3, sans lave : ici l'eau ne fait que noyer la navette
    r => { const d = r.int(-12, 12), e = coinG(212, 74, 46), c = coinD(214, 100, 72); return { murs: [...e.murs, ...c.murs, [146, 396 + d, 200, 372 + d, 254, 396 + d], ...plots([110, 430 + d], [290, 430 + d])], pins: [['eau', ...e.pin], ['a', ...c.pin]], liq: [[EAU, ...e.liq], [CAR, ...c.liq]], sol: ['a'] }; },
  ],
  /* 3 : l'eau change la lave en pierre */ [
    r => { const y = 416 + r.int(-10, 14), e = coinG(212, 74, 46), c = coinD(214, 100, 72); return { pente: -1, murs: [...e.murs, ...c.murs, ...bassin(y)], pins: [['eau', ...e.pin], ['a', ...c.pin]], liq: [[EAU, ...e.liq], [CAR, ...c.liq], lac(y)], sol: ['eau', 1.1, 'a'] }; },
    r => { const y = 416 + r.int(-10, 14), e = coinG(212, 74, 46), c = coinD(214, 100, 72); return { pente: -1, murs: [...e.murs, ...c.murs, ...bassin(y, 1)], pins: [['eau', ...e.pin], ['a', ...c.pin], BONDE(y)], liq: [[EAU, ...e.liq], [CAR, ...c.liq], lac(y)], sol: ['eau', 1.1, 'a'] }; },
    r => { const y = 424 + r.int(-10, 10), l = { murs: [[34, 190, 112, 262]], pin: [120, 268, 120, 142], liq: [39, 172, 116, 172, 116, 257, 39, 188] }, c = coinD(216, 100, 72); return { pente: 1, murs: [...l.murs, ...c.murs, [126, y - 100, 126, y, 270, y, 270, y - 27]], pins: [['lave', ...l.pin], ['a', ...c.pin]], liq: [[LAVE, ...l.liq], [CAR, ...c.liq], [EAU, 131, y - 26, 265, y - 26, 265, y - 5, 131, y - 5]], sol: ['lave', 0.9, 'a'], bloque: TROPTOT }; },
    // Deux réserves d'eau : une seule tombe sur la lave
    r => { const y = 416 + r.int(-8, 14), e = coinG(212, 74, 46), c = coinD(214, 100, 72), n = seau(); return { pente: -1, murs: [...e.murs, ...c.murs, ...n.murs, ...bassin(y)], pins: [['eau', ...e.pin], ['a', ...c.pin], ['noie', ...n.pin]], liq: [[EAU, ...e.liq], [CAR, ...c.liq], [EAU, ...n.liq], lac(y)], sol: ['eau', 1.1, 'a'] }; },
  ],
  /* 4 : sauver Pépin */ [
    r => { const d = r.int(-6, 14); return { murs: [[134, 128, 134, 244], [266, 128, 266, 326], [34, 298, 128, 322], [134, 322, 134, 330], ...plots([110, 400 + d], [200, 420 + d], [290, 400 + d])], pins: [['a', 140, 236, 306, 236], ['pepin', 140, 326, 306, 326], ['lave', 134, 250, 134, 364]], liq: [[CAR, 139, 154, 261, 154, 261, 231, 139, 231], [LAVE, 39, 256, 128, 256, 128, 314, 39, 292]], corps: [['pepin', 200, 306]], sol: ['pepin', 0, 'a'] }; },
    r => { const y = 420 + r.int(-8, 12), c = coinD(214, 88, 82); return { pente: -1, murs: [[34, 262, 106, 266], ...cuve(140, 226, 128, 160, 164, 202, 176, 214), ...c.murs, ...bassin(y)], pins: [['pepin', 114, 274, 114, 178], ['eau', 168, 200, 240, 200], ['a', ...c.pin]], liq: [[EAU, ...plein(140, 226, 134, 160, 164, 202, 176, 196)], [CAR, ...c.liq], lac(y)], corps: [['pepin', 66, 244, 1, 'pepin']], sol: ['eau', 1, 'pepin', 0.2, 'a'] }; },
    r => { const h = r.int(52, 60), a = coinG(256, 74, h, 104), b = coinD(256, 74, h, 104), d = r.int(-8, 14); return { murs: [...a.murs, ...b.murs, [162, 118, 162, 240], [238, 118, 238, 240], [158, 396 + d, 211, 368 + d, 258, 396 + d], ...plots([96, 420 + d], [304, 420 + d])], pins: [['lave', 233, 178, 141, 178], ['pepin', 167, 234, 259, 234], ['a', ...a.pin], ['b', ...b.pin]], liq: [[LAVE, 167, 140, 233, 140, 233, 173, 167, 173], [CAR, ...a.liq], [CAR, ...b.liq]], corps: [['pepin', 200, 214]], sol: ['pepin', 0, 'a', 0, 'b'] }; },
    // Le tableau b, eau et lave échangées : cette fois il faut verser la lave
    r => { const y = 420 + r.int(-8, 12), c = coinD(214, 88, 82); return { pente: -1, murs: [[34, 262, 106, 266], ...cuve(140, 226, 112, 160, 164, 202, 176, 214), ...c.murs, ...bassin(y)], pins: [['pepin', 114, 274, 114, 178], ['lave', 168, 200, 240, 200], ['a', ...c.pin]], liq: [[LAVE, ...plein(140, 226, 118, 160, 164, 202, 176, 196)], [CAR, ...c.liq], lac(y, EAU)], corps: [['pepin', 66, 244, 1, 'pepin']], sol: ['lave', 1, 'pepin', 0.2, 'a'], bloque: TROPTOT }; },
    r => { const e = coinG(212, 66, 44, 72), c = coinD(214, 94, 76), d = r.int(-8, 14); return { murs: [...e.murs, ...c.murs, [164, 112, 164, 232], [236, 112, 236, 232], [158, 396 + d, 211, 368 + d, 258, 396 + d], ...plots([96, 420 + d], [304, 420 + d])], pins: [['eau', ...e.pin], ['lave', 231, 172, 132, 172], ['pepin', 231, 226, 132, 226], ['a', ...c.pin]], liq: [[EAU, ...e.liq], [CAR, ...c.liq], [LAVE, 169, 134, 231, 134, 231, 167, 169, 167]], corps: [['pepin', 200, 207]], sol: ['pepin', 0, 'a'] }; },
  ],
  /* 5 : le rocher casse les planchers fendus */ [
    r => { const d = r.int(-6, 12), n = seau(); return { murs: [...n.murs, [164, 116, 164, 186, 118, 204], [236, 116, 236, 186, 288, 204, 288, 276, 228, 302], [34, 262, 112, 278, 172, 302], [150, 402 + d, 200, 380 + d, 250, 402 + d]], feles: [[172, 302, 228, 302]], pins: [['roc', 169, 172, 288, 172], ['lave', 112, 270, 112, 172], ['noie', ...n.pin]], liq: [[CAR, 117, 238, 283, 238, 283, 276, 228, 297, 172, 297, 117, 276], [LAVE, 39, 222, 108, 222, 108, 272, 39, 258], [EAU, ...n.liq]], corps: [['roc', 200, 151]], sol: ['roc'] }; },
    r => { const d = r.int(-4, 10); return { murs: [[164, 112, 164, 236, 112, 250], [34, 290, 112, 304, 172, 326], [236, 112, 236, 168, 264, 172], [270, 236, 292, 250, 292, 304, 228, 326], ...plots([120, 410 + d], [200, 390 + d], [280, 410 + d])], feles: [[172, 326, 228, 326]], pins: [['porte', 264, 224, 264, 132], ['trappe', 266, 230, 112, 230], ['roc', 231, 158, 112, 158], ['lave', 112, 258, 112, 344]], liq: [[CAR, 117, 266, 287, 266, 287, 304, 228, 321, 172, 321, 117, 304], [LAVE, 39, 254, 107, 254, 107, 298, 39, 286]], corps: [['roc', 200, 137], ['pepin', 200, 210, 1, 'porte']], sol: ['porte', 0.5, 'trappe', 0, 'roc'], bloque: m => m.corps[1].y > 235 && m.corps[1].y < 330 }; },
    r => { const y = 424 + r.int(-8, 10), c = coinD(214, 96, 76), n = seau(); return { pente: -1, murs: [[92, 112, 92, 176, 76, 192, 76, 238, 108, 254], [164, 112, 164, 176, 190, 192, 190, 238, 158, 254], ...c.murs, ...n.murs, ...bassin(y)], feles: [[108, 254, 158, 254]], pins: [['roc', 97, 164, 210, 164], ['a', ...c.pin], ['noie', ...n.pin]], liq: [[EAU, 81, 208, 185, 208, 185, 238, 158, 249, 108, 249, 81, 238], [CAR, ...c.liq], [EAU, ...n.liq], lac(y)], corps: [['roc', 130, 143]], sol: ['roc', 1.4, 'a'] }; },
    // Rien à casser ici : le rocher tomberait droit sur la navette
    r => { const h = r.int(54, 62), a = coinG(222, 76, h, 92), b = coinD(222, 76, h, 92), d = r.int(-8, 14); return { murs: [...a.murs, ...b.murs, [168, 116, 168, 196], [232, 116, 232, 196], ...plots([104, 390 + d], [150, 420 + d], [250, 420 + d], [296, 390 + d])], pins: [['roc', 173, 180, 253, 180], ['a', ...a.pin], ['b', ...b.pin]], liq: [[CAR, ...a.liq], [CAR, ...b.liq]], corps: [['roc', 200, 155]], sol: ['a', 0, 'b'] }; },
    // Le rocher sert de bouchon : sans lui, le carburant tombe dans la lave
    r => { const d = r.int(-6, 10), c = coinD(206, 94, 80), e = coinG(212, 66, 44); return { murs: [...e.murs, ...c.murs, [172, 112, 172, 200], [228, 112, 228, 200], [342, 296 + d, 342, 326 + d, 222, 346 + d, 216, 362 + d], [96, 372 + d, 178, 352 + d, 184, 366 + d], [150, 414 + d, 150, 446 + d, 262, 446 + d, 262, 414 + d]], pins: [['eau', ...e.pin], ['roc', 223, 180, 139, 180], ['a', ...c.pin]], liq: [[EAU, ...e.liq], [CAR, ...c.liq], [LAVE, 155, 416 + d, 257, 416 + d, 257, 441 + d, 155, 441 + d]], corps: [['roc', 200, 155]], sol: ['roc', 0.7, 'a'] }; },
  ],
  /* 6 : Octave dort dans le passage, et il boit le carburant */ [
    r => { const e = coinG(212, 62, 32), c = coinD(214, 94, 76); return { murs: [...e.murs, ...c.murs, ...cuve(138, 222, 124, 164, 160, 200, 178, 214), ...NID], pins: [['eau', ...e.pin], ['lave', 164, 200, 238, 200], ['a', ...c.pin]], liq: [[EAU, ...e.liq], [CAR, ...c.liq], [LAVE, ...plein(138, 222, 134, 164, 160, 200, 178, 196)]], corps: [DODO], sol: ['eau', 1, 'a'] }; },
    r => { const c = coinD(214, 94, 76); return { murs: [[34, 214, 92, 230], ...c.murs, ...cuve(138, 222, 124, 164, 160, 200, 178, 214), ...NID], pins: [['roc', 100, 236, 100, 150], ['lave', 164, 200, 238, 200], ['a', ...c.pin]], liq: [[CAR, ...c.liq], [LAVE, ...plein(138, 222, 134, 164, 160, 200, 178, 196)]], corps: [DODO, ['roc', 62, 194]], sol: ['roc', 0.9, 'a'] }; },
    r => { const h = r.int(54, 62), a = coinG(222, 76, h, 92), b = coinD(222, 76, h, 92); return { murs: [...a.murs, ...b.murs, [168, 116, 168, 196], [232, 116, 232, 196], ...NID], pins: [['roc', 173, 180, 253, 180], ['a', ...a.pin], ['b', ...b.pin]], liq: [[CAR, ...a.liq], [CAR, ...b.liq]], corps: [DODO, ['roc', 200, 155]], sol: ['roc', 0.8, 'a', 0, 'b'] }; },
    // Deux sorties : à gauche, Octave. Et l'eau ne réveille personne
    r => { const d = r.int(-6, 10), n = coinD(150, 62, 40); return { murs: [...n.murs, [140, 146, 140, 214, 174, 232, 174, 268, 70, 282], [260, 146, 260, 214, 226, 232, 226, 268, 330, 282], [70, 328, 200, 312, 330, 328], [160, 414 + d, 160, 462 + d, 34, 462 + d], ...plots([300, 410], [250, 430])],
      pins: [['mal', 90, 274, 90, 366], ['a', 310, 274, 310, 366], ['eau', ...n.pin]], liq: [[CAR, 145, 196, 255, 196, 255, 214, 226, 232, 226, 272, 304, 284, 304, 318, 200, 306, 96, 318, 96, 284, 174, 272, 174, 232, 145, 214], [EAU, ...n.liq]], corps: [['octave', 100, 432 + d]], sol: ['a'] }; },
    // Octave dort à côté : le laisser tranquille
    r => { const c = coinD(214, 94, 76), d = r.int(-8, 8); return { murs: [[34, 214, 92, 230], ...c.murs, ...cuve(138, 222, 124, 164, 160, 200, 178, 214), [296, 372 + d, 296, 412 + d, 366, 412 + d], ...plots([110, 380 + d], [150, 410 + d])], pins: [['roc', 100, 236, 100, 150], ['lave', 164, 200, 238, 200], ['a', ...c.pin]], liq: [[CAR, ...c.liq], [LAVE, ...plein(138, 222, 134, 164, 160, 200, 178, 196)]], corps: [['octave', 332, 382 + d], ['roc', 62, 194]], sol: ['a'] }; },
  ],
  /* 7 : on mélange */ [
    r => { const y = 420 + r.int(-8, 12), c = coinD(214, 88, 82), n = seau(); return { pente: -1, murs: [[34, 262, 106, 266], ...cuve(140, 226, 128, 160, 164, 202, 176, 214), ...c.murs, ...n.murs, ...bassin(y)], pins: [['pepin', 114, 274, 114, 178], ['eau', 168, 200, 240, 200], ['a', ...c.pin], ['noie', ...n.pin]], liq: [[EAU, ...plein(140, 226, 134, 160, 164, 202, 176, 196)], [CAR, ...c.liq], [EAU, ...n.liq], lac(y)], corps: [['pepin', 66, 244, 1, 'pepin']], sol: ['eau', 1, 'pepin', 0.2, 'a'] }; },
    r => { const e = coinG(212, 62, 32, 72), c = coinD(214, 94, 76); return { murs: [...e.murs, ...c.murs, [164, 112, 164, 232], [236, 112, 236, 232], ...NID], pins: [['eau', ...e.pin], ['roc', 231, 172, 132, 172], ['pepin', 231, 226, 132, 226], ['a', ...c.pin]], liq: [[EAU, ...e.liq], [CAR, ...c.liq]], corps: [DODO, ['roc', 200, 151], ['pepin', 200, 207]], sol: ['eau', 1, 'pepin', 0.2, 'a'] }; },
    r => { const c = coinD(214, 88, 82); return { murs: [[60, 112, 60, 160, 44, 176, 44, 212, 72, 226], [124, 112, 124, 160, 146, 176, 146, 212, 118, 226], ...cuve(182, 242, 124, 160, 194, 228, 174, 214), ...c.murs, ...NID], feles: [[72, 226, 118, 226]], pins: [['roc', 65, 152, 148, 152], ['lave', 224, 200, 170, 200], ['a', ...c.pin]], liq: [[EAU, 49, 188, 141, 188, 141, 212, 118, 221, 72, 221, 49, 212], [CAR, ...c.liq], [LAVE, ...plein(182, 242, 130, 160, 194, 228, 174, 196)]], corps: [DODO, ['roc', 92, 131]], sol: ['roc', 1.4, 'a'] }; },
    // Le tableau a, eau et lave échangées
    r => { const y = 420 + r.int(-8, 12), c = coinD(214, 88, 82); return { pente: -1, murs: [[34, 262, 106, 266], ...cuve(140, 226, 112, 160, 164, 202, 176, 214), ...c.murs, ...bassin(y, 1)], pins: [['pepin', 114, 274, 114, 178], ['lave', 168, 200, 240, 200], ['a', ...c.pin], BONDE(y)], liq: [[LAVE, ...plein(140, 226, 118, 160, 164, 202, 176, 196)], [CAR, ...c.liq], lac(y, EAU)], corps: [['pepin', 66, 244, 1, 'pepin']], sol: ['lave', 1, 'pepin', 0.2, 'a'], bloque: TROPTOT }; },
    // Le tableau b, mais Octave dort à côté : l'eau et le rocher ne servent plus à rien
    r => { const e = coinG(212, 62, 40, 72), c = coinD(214, 94, 76), d = r.int(-8, 8); return { murs: [...e.murs, ...c.murs, [164, 112, 164, 232], [236, 112, 236, 232], [296, 372 + d, 296, 412 + d, 366, 412 + d], ...plots([110, 380 + d], [150, 410 + d])], pins: [['eau', ...e.pin], ['roc', 231, 172, 132, 172], ['pepin', 231, 226, 132, 226], ['a', ...c.pin]], liq: [[EAU, ...e.liq], [CAR, ...c.liq]], corps: [['octave', 332, 382 + d], ['roc', 200, 151], ['pepin', 200, 207]], sol: ['pepin', 0.2, 'a'] }; },
  ],
  /* 8 : retors */ [
    r => { const y = 424 + r.int(-8, 10), c = coinD(214, 82, 88); return { pente: -1, murs: [[34, 262, 106, 266], [112, 128, 112, 190], ...cuve(160, 240, 128, 158, 182, 218, 174, 212), ...c.murs, ...bassin(y, 1)], pins: [['lave', 39, 198, 134, 198], ['pepin', 112, 208, 112, 306], ['eau', 186, 198, 254, 198], ['a', ...c.pin], BONDE(y)], liq: [[LAVE, 39, 156, 107, 156, 107, 193, 39, 193], [EAU, ...plein(160, 240, 134, 158, 182, 218, 174, 194)], [CAR, ...c.liq], lac(y)], corps: [['pepin', 66, 244, 1, 'pepin']], sol: ['eau', 1, 'pepin', 0.2, 'a'] }; },
    r => { const e = coinG(206, 62, 32, 68), c = coinD(214, 94, 76); return { murs: [...e.murs, ...c.murs, [164, 112, 164, 232], [236, 112, 236, 232], [34, 292, 88, 304], [58, 344, 58, 358, 168, 392, 168, 456], [342, 316, 342, 354, 232, 392, 232, 456]], pins: [['eau', ...e.pin], ['roc', 231, 172, 132, 172], ['pepin', 231, 226, 132, 226], ['lave', 98, 250, 98, 330], ['a', ...c.pin]], liq: [[EAU, ...e.liq], [CAR, ...c.liq], [LAVE, 39, 250, 92, 250, 92, 299, 39, 287]], corps: [['octave', 200, 426], ['roc', 200, 151], ['pepin', 200, 207]], sol: ['eau', 1, 'pepin', 0.2, 'a'] }; },
    r => { const e = coinG(206, 58, 34, 74), d = r.int(-4, 6); return { murs: [...e.murs, [166, 114, 166, 184, 128, 202, 128, 274 + d, 172, 300], [234, 114, 234, 184, 272, 202, 272, 274 + d, 228, 300], [366, 262, 324, 265], [34, 292, 88, 304], [58, 344, 58, 358, 168, 392, 168, 456], [342, 316, 342, 354, 232, 392, 232, 456]], feles: [[172, 300, 228, 300]],
      pins: [['eau', ...e.pin], ['roc', 171, 172, 266, 172], ['pepin', 316, 273, 316, 196], ['lave', 98, 250, 98, 330]], liq: [[EAU, ...e.liq], [CAR, 133, 224, 267, 224, 267, 274, 228, 295, 172, 295, 133, 274], [LAVE, 39, 250, 92, 250, 92, 299, 39, 287]], corps: [['octave', 200, 426], ['roc', 200, 151], ['pepin', 344, 242, -1, 'pepin']], sol: ['eau', 1, 'pepin', 0.5, 'roc'] }; },
    // Deux réserves de lave : celle de gauche grille Pépin, l'autre fait le pont
    r => { const y = 424 + r.int(-8, 10), c = coinD(214, 82, 88); return { pente: -1, murs: [[34, 262, 106, 266], [112, 128, 112, 190], ...cuve(160, 240, 112, 158, 182, 218, 174, 212), ...c.murs, ...bassin(y, 1)], pins: [['grille', 39, 198, 134, 198], ['pepin', 112, 208, 112, 306], ['lave', 186, 198, 254, 198], ['a', ...c.pin], BONDE(y)], liq: [[LAVE, 39, 156, 107, 156, 107, 193, 39, 193], [LAVE, ...plein(160, 240, 118, 158, 182, 218, 174, 194)], [CAR, ...c.liq], lac(y, EAU)], corps: [['pepin', 66, 244, 1, 'pepin']], sol: ['lave', 1, 'pepin', 0.2, 'a'], bloque: TROPTOT }; },
    // Le bouchon, avec Pépin sous la lave
    r => { const d = r.int(-6, 8), c = coinD(206, 94, 80); return { murs: [...c.murs, [34, 262, 106, 266], [112, 128, 112, 190], [172, 100, 172, 172], [228, 100, 228, 172], [342, 296 + d, 342, 326 + d, 222, 346 + d, 216, 362 + d], [104, 392 + d, 178, 352 + d, 184, 366 + d], [150, 414 + d, 150, 446 + d, 262, 446 + d, 262, 414 + d]], pins: [['lave', 39, 198, 134, 198], ['pepin', 112, 208, 112, 306], ['roc', 223, 150, 139, 150], ['a', ...c.pin]], liq: [[LAVE, 39, 156, 107, 156, 107, 193, 39, 193], [CAR, ...c.liq], [LAVE, 155, 416 + d, 257, 416 + d, 257, 441 + d, 155, 441 + d]], corps: [['pepin', 66, 244, 1, 'pepin'], ['roc', 200, 125]], sol: ['roc', 0.7, 'pepin', 0.2, 'a'] }; },
  ],
];
// D'un essai à l'autre, app.js ajoute 7919 à la graine (perTry) : le numéro d'essai se lit donc dedans. À chaque niveau, tous les gabarits passent avant qu'un seul revienne.
export function choix(seed, niv) {
  const n = GABARITS[niv].length, q = Math.floor(seed / 7919), c = Math.floor(q / n), ordre = c => rng(c * 8 + niv).shuffle([...Array(n).keys()]), o = ordre(c);
  if (o[0] === ordre(c - 1)[n - 1]) [o[0], o[1]] = [o[1], o[0]];     // ni deux fois de suite d'un tour à l'autre
  return o[q % n];
}
export function tableaux(r, seed = r() * 2 ** 32) {
  return GABARITS.map((l, niv) => { const s = l[choix(seed, niv)](r); return r() < 0.5 ? miroir(s) : s; });
}
export function miroir(s) {
  const p = l => l.map((v, i) => i & 1 ? v : 400 - v);
  return { ...s, pente: -(s.pente || 0), murs: s.murs.map(p), feles: s.feles?.map(p), pins: s.pins.map(([id, ...q]) => [id, ...p(q)]), liq: s.liq.map(([k, ...q]) => [k, ...p(q)]), corps: s.corps?.map(([t, x, y, d = 0, q]) => [t, 400 - x, y, -d, q]) };
}

/* ---------- Dessin des liquides : contours d'un champ de densité, donc une vraie nappe et pas des ronds ---------- */
const CX = 5, FX = 82, FY = 132, Y0 = 50, champ = new Float32Array(FX * FY), RC = 15;
let bx0, bx1, by0, by1;
function etale(m, genre) {
  champ.fill(0); bx0 = FX; bx1 = 0; by0 = FY; by1 = 0; let n = 0;
  for (let i = 0; i < m.n; i++) {
    if (m.k[i] !== genre) continue; n++;
    const x = m.x[i], y = m.y[i] - Y0, i0 = Math.max(0, Math.ceil((x - RC) / CX)), i1 = Math.min(FX - 1, Math.floor((x + RC) / CX)), j0 = Math.max(0, Math.ceil((y - RC) / CX)), j1 = Math.min(FY - 1, Math.floor((y + RC) / CX));
    for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const w = 1 - ((q * CX - x) ** 2 + (j * CX - y) ** 2) / (RC * RC); if (w > 0) champ[j * FX + q] += w * w; }
    if (i0 < bx0) bx0 = i0; if (i1 > bx1) bx1 = i1; if (j0 < by0) by0 = j0; if (j1 > by1) by1 = j1;
  }
  return n;
}
function nappe(c, iso, col, dx = 0, dy = 0) {
  c.fillStyle = col; c.beginPath();
  for (let j = Math.max(0, by0 - 1); j <= by1 && j < FY - 1; j++) {
    const y = Y0 + j * CX + dy; let run = -1;
    for (let i = Math.max(0, bx0 - 1); i <= bx1 + 1 && i < FX; i++) {
      const o = j * FX + i, a = champ[o], b = i < FX - 1 ? champ[o + 1] : 0, e = i < FX - 1 ? champ[o + FX + 1] : 0, d = champ[o + FX], k = (a > iso) | (b > iso) << 1 | (e > iso) << 2 | (d > iso) << 3, x = i * CX + dx;
      if (k === 15) { if (run < 0) run = x; continue; }
      if (run >= 0) { c.moveTo(run, y); c.lineTo(x, y); c.lineTo(x, y + CX); c.lineTo(run, y + CX); run = -1; }
      if (!k) continue;
      const A = k & 1, B = k & 2, E = k & 4, D = k & 8; let p = 0; const pt = (u, v) => { if (p++) c.lineTo(u, v); else c.moveTo(u, v); };
      if (A) pt(x, y); if (!A !== !B) pt(x + CX * (iso - a) / (b - a), y); if (B) pt(x + CX, y); if (!B !== !E) pt(x + CX, y + CX * (iso - b) / (e - b));
      if (E) pt(x + CX, y + CX); if (!E !== !D) pt(x + CX * (iso - d) / (e - d), y + CX); if (D) pt(x, y + CX); if (!D !== !A) pt(x, y + CX * (iso - a) / (d - a));
    }
  }
  c.fill();
}

/* ---------- La partie ---------- */
const DUREE = 75, PTS = 300, PAR_S = 80, N = GABARITS.length;
const CREME = '#ffe9d2', TRANCHE = '#b9785f', MENTHE = '#3fe6ae', ENCRE = '#1b1035', FOND = '#26307f', CORAIL = '#ff8a55';
const TEINTES = [['#fff6bd', '#ffd22e', '#ffb11a'], ['#e2faff', '#58cdff', '#2fa9f2'], ['#ffc04d', '#ff4a2b', '#cf1f34'], ['#cdc8e6', '#8c86b5', '#6a6493']];
const mult = s => 1 + 0.25 * s,                          // série : +1 cran par tableau réussi, -2 par raté, entre × 0,5 et × 2
  dec = v => String(Math.round(v * 100) / 100).replace('.', ',');

export function create(env) {
  const { fx, snd, view, pal } = env, plan = env.plan || tableaux(env.rng, env.seed), PEPINS = plan.reduce((n, s) => n + (s.corps || []).filter(b => b[0] === 'pepin').length, 0);
  const g = { i: 0, m: monde(plan[0]), plan, tour: 'jeu', tt: 0, chrono: DUREE, pts: 0, serie: 0, essais: 0, fautes: 0, faits: 0, plein: 0, sauves: 0, pc: 0, vise: null, haut: 0, glisse: 0, saut: 0, tape: 0, bonus: 0, sauts: [], avant: 1 };
  for (let i = 0; i < 30; i++) pas(g.m);
  let vieux = null, sonV = 0, fuite = null, ferme = 0, monte = 0, secs = 0;
  const calme = m => { m.ev.length = 0; m.t = 0; };
  calme(g.m);
  const affiche = () => env.side(`${Math.ceil(g.chrono)} s`, g.chrono < 10 && g.tour !== 'fin'); affiche();

  function evenements(m) {
    const e = m.ev;
    for (let i = 0; i < e.length; i += 3) {
      const t = e[i], x = e[i + 1], y = e[i + 2];
      if (t === 'goutte') { g.vise = [x, 560]; if (m.dans % 3 === 0) snd.pop(2 + 22 * m.dans / m.total); g.saut = Math.min(1, g.saut + 0.08); }
      else if (t === 'vapeur') { if (Math.random() < 0.5) fx.burst(x, y - 4, ['#ffffff', '#d8efff'], 1, { sp: 50, r: 8, g: -260, life: 0.7, up: 40 }); if (g.tape - sonV > 0.09) { sonV = g.tape; snd.noise(0.28, { v: 0.09, f: 3600, to: 900 }); } }
      else if (t === 'pierre') { if (g.tape - sonV > 0.05) { sonV = g.tape; snd.tone(180 + Math.random() * 120, 0.05, { type: 'square', v: 0.035 }); } }
      else if (t === 'feu') { fx.burst(x, y, ['#fff3a6', '#ff8a2b', '#ff4a2b'], 3, { sp: 150, r: 7, g: -200, life: 0.5, up: 60 }); if (g.tape - sonV > 0.06) { sonV = g.tape; snd.noise(0.2, { v: 0.12, f: 700, to: 200 }); } }
      else if (t === 'glou') { if (g.tape - sonV > 0.075) { sonV = g.tape; snd.tone(210 + m.bu * 3, 0.08, { v: 0.16, to: 420 + m.bu * 5 }); } }
      else if (t === 'casse') { fx.burst(x, y, ['#d9a06b', '#8a5a3c', '#a79fce', '#6f679c'], 26, { sp: 300, r: 7, up: 120, g: 900 }); fx.ring(x, y, '#ffffff', 10, 60, 0.3); fx.shake(11); fx.freeze(0.05); snd.thud(0.4); snd.noise(0.25, { v: 0.15, f: 1400, to: 300 }); env.vib(30); }
      else if (t === 'poum') { fx.shake(5); snd.thud(0.3); fx.burst(x, y, '#c9c2ec', 5, { sp: 90, r: 4 }); }
      else if (t === 'bing') snd.tone(420, 0.07, { type: 'triangle', v: 0.06, to: 300 });
      else if (t === 'reveil') { fx.text(x, y - 46, 'Hein ?!', '#ffffff', 20, 0.7); snd.tone(170, 0.3, { type: 'sawtooth', v: 0.06, to: 330 }); }
      else if (t === 'fuite') { const o = m.corps.find(b => b.t === 'octave'); fuite = { x, y, vx: (x < 201 ? 1 : -1) * 70, vy: -760, t: 0, feu: o.lave }; fx.burst(x, y, ['#8fe0ff', '#ffffff'], 18, { sp: 260, up: 100 }); fx.shake(6); snd.tone(260, 0.4, { type: 'square', v: 0.05, to: 1100 }); }
      else if (t === 'eclat') fx.burst(x, y, '#8fe0ff', 1, { sp: 240, up: 140 });
      else if (t === 'abord') { fx.ring(x, y, '#ffffff', 8, 40, 0.3); g.saut = 1; snd.good(); }
    }
    e.length = 0;
  }
  function charge(i, m0) { vieux = m0; g.i = i; g.m = monde(plan[i]); g.vise = null; for (let q = 0; q < 24; q++) pas(g.m); calme(g.m); ferme = 0; }
  function gagne() {
    const m = g.m, p = pct(m), k = mult(g.serie), v = Math.round(PTS * p * k);
    g.serie = Math.min(4, g.serie + 1); if (g.faits >= 2) env.feat?.(); g.pts += v; g.faits++; g.plein += p; g.pc = p; g.sauves += m.corps.filter(b => b.t === 'pepin').length; env.score(g.pts); g.tour = 'gagne'; g.tt = 0;
    fx.text(200, 552, '+' + nf(v), '#ffffff', 30, 1); if (k > 1) fx.text(200, 520, 'Série × ' + dec(k), '#ffe14d', 17, 1);
    fx.burst(200, 575, ['#ffe14d', MENTHE, '#ffffff', CORAIL], 22, { sp: 260, up: 160, r: 5 }); fx.ring(200, 620, '#ffffff', 40, 120, 0.4, 8);
    [0, 2, 4].forEach((n, i) => snd.note(4 + g.i + n, { at: i * 0.06 })); env.vib(15);
  }
  function rate() {
    const m = g.m, [x, y] = m.ou; g.tour = 'rate'; g.tt = 0; g.raison = m.raison; g.essais++; g.fautes++; g.avant = mult(g.serie); g.serie = Math.max(-2, g.serie - 2);
    fx.shake(12); snd.bad(); env.vib([30, 40, 30]);
    if (m.brule > 7) { fx.ring(x, y, '#ffb347', 20, 190, 0.5, 18); snd.thud(0.45); for (let i = 0; i < m.n; i += 4) if (!m.k[i] && !m.bord[i]) fx.burst(m.x[i], m.y[i], ['#ffd22e', '#ff7a2b'], 2, { sp: 200, r: 8, g: -100, up: 60 }); }
    if (m.bu > 20) { const o = m.corps.find(b => b.t === 'octave'); fx.text(o.x, o.y - 100, 'Burp !', '#ffe14d', 30, 0.75); snd.tone(120, 0.5, { type: 'sawtooth', v: 0.12, to: 60, at: 0.15 }); }
  }
  function fin(tout) {
    const m = g.m, reste = N - g.i - (m.etat === 'gagne' ? 1 : 0); g.tour = 'fin'; g.tt = 0; g.tout = tout; g.vole = g.faits > 3; secs = g.chrono; affiche();
    if (!tout) { const p = Math.round(PTS * 0.5 * pct(m)); if (p && !m.etat) { g.pts += p; env.score(g.pts); } }
    else g.bonus = Math.round(secs * PAR_S * (g.faits / N) ** 4);
    fx.text(200, 250, !tout ? 'Temps écoulé !' : g.faits === N ? 'Décollage !' : `${g.faits} tableau${g.faits > 1 ? 'x' : ''} sur ${N}`, '#ffffff', tout ? 32 : 28, 1.7);
    const sous = !tout ? `Il restait ${reste} tableau${reste > 1 ? 'x' : ''}` : !g.vole ? 'Pas assez pour décoller' : g.bonus ? 'Temps +' + nf(g.bonus) : ''; if (sous) fx.text(200, 294, sous, '#ffe14d', 19, 1.7);
    if (g.vole) snd.win(); else snd.good(); env.end(tout ? 2 : 1.7);
  }
  const libres = () => g.tour === 'jeu' ? g.m.pins.filter(p => !p.tire) : [];
  function arrache(p) {
    tire(g.m, p); const [x, y] = [p.x2, p.y2]; g.vise = [p.x1, p.y1];
    snd.tone(700, 0.07, { type: 'triangle', v: 0.13, to: 1700 }); snd.noise(0.09, { v: 0.1, f: 4200, to: 1800 }); snd.tap(); env.vib(12);
    fx.burst(p.x1, p.y1, ['#ffffff', MENTHE], 6, { sp: 130, r: 3.5 }); fx.ring(x, y, '#ffffff', 10, 34, 0.25, 5);
  }

  const un = plan[0].pins.find(p => p[0] === plan[0].sol[0]);
  return {
    g, hint: [un[3] + 13, un[4] + 17],
    down(x, y) {
      let b = null, d = 40;
      for (const p of libres()) { const e = Math.min(Math.hypot(x - p.x2, y - p.y2), Math.sqrt(proche({ ax: p.x1, ay: p.y1, bx: p.x2, by: p.y2 }, x, y)) + 12); if (e < d) { d = e; b = p; } }
      if (b) arrache(b);
    },
    key(k) { const p = g.m.pins.slice().sort((a, b) => a.x2 - b.x2)[k - 1]; if (!p) return false; if (libres().includes(p)) arrache(p); return true; },     // clavier : 1, 2, 3... de gauche à droite
    update(dt) {
      g.tape += dt; g.tt += dt; g.saut = Math.max(0, g.saut - dt * 3);
      if (fuite) { fuite.t += dt; fuite.x += fuite.vx * dt; fuite.y += fuite.vy * dt; fuite.vy -= 300 * dt; if (fuite.y < -140) fuite = null; }
      if (g.tour === 'fin') {
        ferme = Math.max(0, ferme - dt / 0.2); const u = g.tt - 0.35;
        if (g.vole) monte += Math.max(0, 1500 * u) * dt;
        else if (u > 0) {                              // trop peu de carburant : elle tousse, décolle d'un mètre et retombe
          const h = 44 * Math.max(0, Math.sin(Math.PI * u / 0.7)) * (u < 0.7 ? 1 : 0); if (monte > 0 && !h) { fx.shake(9); snd.thud(0.4); fx.burst(200, 712, ['#ffffff', '#cdc8e6'], 16, { sp: 190, r: 9, g: -60, up: 20 }); env.vib(25); } monte = h;
          if ((g.tape * 120 | 0) % 14 === 0 && u < 0.7) { fx.burst(160 + 80 * (g.tape * 9 & 1), 716 - h, '#8c86b5', 2, { sp: 70, r: 9, g: -90 }); snd.noise(0.06, { v: 0.12, f: 260 }); }
        }
        if (g.bonus && g.tt > 0.2) { const k = Math.min(1, (g.tt - 0.2) / 0.9), v = Math.round(g.bonus * k); env.score(g.pts + v); env.side(`${Math.ceil(secs * (1 - k))} s`); if ((g.tt * 120 | 0) % 9 === 0 && k < 1) snd.note(4 + k * 14, { d: 0.1, v: 0.07 }); } if (!g.tout) pas(g.m), evenements(g.m); return; }
      g.chrono = Math.max(0, g.chrono - dt); affiche(); if (!g.chrono && g.tour !== 'gagne') return fin(false);
      const m = g.m; pas(m); evenements(m);
      if (g.tour === 'jeu') { if (m.etat === 'gagne') gagne(); else if (m.etat === 'rate') rate(); }
      else if (g.tour === 'gagne') {
        if (g.tt > 0.16) { let n = 3; for (let i = 0; i < m.n && n; i++) if (m.bord[i] && m.y[i] > 640 - g.tt * 60 && !m.mort[i]) { m.mort[i] = 1; n--; } for (const b of m.corps) if (b.dans) b.on = false; }
        if (g.tt > 0.5) { if (g.i + 1 >= N) return fin(true); if (!g.chrono) return fin(false); g.essais = 0; g.tour = 'glisse'; g.tt = 0; charge(g.i + 1, m); snd.noise(0.35, { v: 0.06, f: 500, to: 1600 }); }
      } else if (g.tour === 'glisse') { g.haut += dt / 0.36; if (g.tt >= 0.36) { g.tour = 'jeu'; vieux = null; g.haut = Math.round(g.haut); g.m.calme = 0; } }
      else if (g.tour === 'rate') {
        ferme = clamp(g.tt < 1.2 ? (g.tt - 0.72) / 0.16 : 1 - (g.tt - 1.3) / 0.2, 0, 1);
        if (g.tt > 0.88 && !g.neuf) { g.neuf = true; snd.thud(0.25); if (g.essais > 2) { g.essais = 0; g.sauts[g.i] = true; if (g.i + 1 >= N) { g.neuf = false; return fin(true); } charge(g.i + 1, null); g.haut++; } else charge(g.i, null); ferme = 1; }
        if (g.tt > 1.42) { g.tour = 'jeu'; g.neuf = false; ferme = 0; }
      }
    },
    draw(c, t) { rendu(c, t); },
  };

  /* ---------- Dessin ---------- */
  function rendu(c, t) {
    const s = g.tour === 'glisse' ? ease(clamp(g.tt / 0.36, 0, 1)) : 1, haut = (Math.floor(g.haut + 1e-6) + (g.tour === 'glisse' ? s : 0)) * 620;
    fond(c, t, haut);
    c.save(); c.beginPath(); c.rect(29, view.y0, 342, 640 - view.y0); c.clip();
    if (vieux) { c.save(); c.translate(0, s * 620); tableau(c, vieux, t, false); c.restore(); }
    c.save(); c.translate(0, (s - 1) * 620); tableau(c, g.m, t, true); c.restore();
    c.restore();
    portes(c); socle(c, t); navette(c, t);
    if (!g.i && !g.m.tirees && g.tour === 'jeu') for (let i = 0; i < 3; i++) {      // au départ, des chevrons montrent où tout doit finir
      const u = (t * 1.1 - i * 0.22 + 9) % 1; c.lineCap = c.lineJoin = 'round'; for (const [w, col, o] of [[13, ENCRE, 2], [7, '#ffe14d', 0]]) { c.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.sin(u * Math.PI)); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(182, 508 + i * 22 + o); c.lineTo(200, 521 + i * 22 + o); c.lineTo(218, 508 + i * 22 + o); c.stroke(); } c.globalAlpha = 1;
    }
    if (fuite) { c.save(); c.translate(fuite.x, fuite.y); c.rotate(fuite.t * 5 * Math.sign(fuite.vx)); c.scale(0.5, 0.5); octave(c, { mood: 'grogne', t: t * 4 }); bonnet(c); if (fuite.feu) for (const x of [-22, 0, 22]) { c.fillStyle = x ? '#ff7a2b' : '#ffd22e'; c.beginPath(); c.moveTo(x - 11, 40); c.lineTo(x, 78 + 14 * Math.sin(t * 40 + x)); c.lineTo(x + 11, 40); c.fill(); } c.restore(); }
    if (g.tour === 'rate') { const k = back(clamp(g.tt / 0.18, 0, 1)); label(c, g.raison, 200, 474, 21 * k); }
  }
  function fond(c, t, haut) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0, h = y1 - y0;
    c.fillStyle = pal.bg; c.fillRect(x0, y0, w, h);
    c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 40; i++) { const x = x0 + (i * 137.5 % w), y = y0 + ((i * 89.3 + haut * 0.1) % h); c.beginPath(); c.arc(x, y, 1 + i % 3 * 0.6, 0, TAU); c.fill(); }
    c.fillStyle = FOND; c.fillRect(24, y0, 352, h);
    // Aquarium en arrière-plan : hublots, poissons, tuyaux
    const L = 330, d = haut * 0.55 % L;
    for (let q = -1; q < 4; q++) {
      const y = y0 + q * L + d;
      c.fillStyle = dark(FOND, 0.22); c.fillRect(24, y, 352, 8); c.fillStyle = light(FOND, 0.07); c.fillRect(24, y + 8, 352, 3);
      for (const [hx, hy, r] of [[118, 120, 52], [296, 236, 38]]) {
        c.fillStyle = dark(FOND, 0.28); c.beginPath(); c.arc(hx + 3, y + hy + 5, r + 8, 0, TAU); c.fill(); c.fillStyle = light(FOND, 0.13); c.beginPath(); c.arc(hx, y + hy, r + 8, 0, TAU); c.fill(); c.fillStyle = '#1d2468'; c.beginPath(); c.arc(hx, y + hy, r, 0, TAU); c.fill();
        c.save(); c.clip(); for (let i = 0; i < 3; i++) { const v = i & 1 ? -1 : 1, u = (t * (9 + i * 5) + i * 70 + q * 40 + hx) % (r * 3) - r * 1.5, px = hx + v * u, py = y + hy + (i - 1) * r * 0.5 + Math.sin(t * 2 + i) * 4, z = r / 52 * (13 - i * 2.5); c.fillStyle = mix(FOND, ['#ff9a5c', '#7fd8ff', '#ff7fb0'][(i + q + 3) % 3], 0.5); c.beginPath(); c.ellipse(px, py, z, z * 0.6, 0, 0, TAU); c.moveTo(px - v * z * 0.7, py); c.lineTo(px - v * z * 1.7, py - z * 0.6); c.lineTo(px - v * z * 1.7, py + z * 0.6); c.fill(); } c.restore();
      }
    }
    // Coque
    for (const [a, b, sg] of [[Math.min(x0, 0) - 5, 29, 1], [371, Math.max(x1, 400) + 5, -1]]) {
      const l = Math.max(a, sg > 0 ? 0 : 371), r = Math.min(b, sg > 0 ? 29 : 400);
      c.fillStyle = dark(CREME, 0.12); c.fillRect(l, y0, r - l, h); c.fillStyle = CREME; c.fillRect(sg > 0 ? l + 4 : l + 9, y0, r - l - 13, h);
      for (let q = -1; q < h / 124 + 1; q++) { const y = y0 + q * 124 + haut % 124; c.fillStyle = CORAIL; c.fillRect(l, y, r - l, 34); c.fillStyle = dark(CORAIL, 0.22); c.fillRect(l, y + 34, r - l, 5); for (const e of [62, 104]) { c.fillStyle = TRANCHE; c.beginPath(); c.arc((l + r) / 2, y + e + 1.5, 3.6, 0, TAU); c.fill(); c.fillStyle = '#fff8ee'; c.beginPath(); c.arc((l + r) / 2, y + e, 3.2, 0, TAU); c.fill(); } }
    }
    c.fillStyle = 'rgba(20,10,46,.28)'; c.fillRect(39, y0, 7, h); trait(c, [[34, y0 - 20, 34, 505], [366, y0 - 20, 366, 505]]);
  }
  function chemin(c, l) { c.beginPath(); for (const p of l) { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); } }
  function trait(c, l, col = CREME, bord = TRANCHE) {
    c.lineCap = c.lineJoin = 'round'; chemin(c, l);
    c.strokeStyle = 'rgba(20,10,46,.3)'; c.lineWidth = 11; c.save(); c.translate(3, 6); c.stroke(); c.restore();
    c.strokeStyle = bord; c.lineWidth = 11.5; c.save(); c.translate(0.6, 1.6); c.stroke(); c.restore();
    c.strokeStyle = col; c.lineWidth = 9; c.stroke(); c.strokeStyle = light(col, 0.75); c.lineWidth = 2.6; c.save(); c.translate(-1.4, -1.8); c.stroke(); c.restore();
  }
  function liquides(c, m, t) {
    for (const k of [PIERRE, LAVE, EAU, CAR]) {
      if (!etale(m, k)) continue; const [a, b, d] = TEINTES[k];
      nappe(c, 0.55, k === PIERRE ? '#4d4775' : a); nappe(c, k === PIERRE ? 0.75 : 1.05, k === PIERRE ? a : b, 0.6, 1); nappe(c, k === PIERRE ? 1.15 : 2.5, k === PIERRE ? b : d, 0.8, 2.4);
      // Détails propres à chaque matière, pour les distinguer sans la couleur
      if (k === CAR) { c.fillStyle = '#fffbe0'; c.beginPath(); for (let i = 0; i < m.n; i++) if (m.k[i] === k && i % 7 === 0) { const r = 1.3 + i % 3 * 0.6; c.moveTo(m.x[i] + r, m.y[i]); c.arc(m.x[i], m.y[i], r, 0, TAU); } c.fill(); }
      else if (k === EAU) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < m.n; i++) if (m.k[i] === k && i % 6 === 0) { c.moveTo(m.x[i] - 4, m.y[i]); c.quadraticCurveTo(m.x[i] - 2, m.y[i] - 2.5, m.x[i], m.y[i]); c.quadraticCurveTo(m.x[i] + 2, m.y[i] + 2.5, m.x[i] + 4, m.y[i]); } c.stroke(); }
      else if (k === LAVE) for (let i = 0; i < m.n; i++) { if (m.k[i] !== k) continue; if (i % 5 === 0) { c.fillStyle = '#7d1436'; c.beginPath(); c.ellipse(m.x[i], m.y[i], 4.6, 2.6, i, 0, TAU); c.fill(); } else if (i % 11 === 1) { const u = (t * 0.9 + i * 0.37) % 1; c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(m.x[i], m.y[i] - u * 5, 2.8 * (1 - u), 0, TAU); c.fill(); } }
      else { c.strokeStyle = '#4d4775'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < m.n; i++) if (m.k[i] === k && i % 4 === 0) { c.moveTo(m.x[i] - 3, m.y[i] - 2); c.lineTo(m.x[i], m.y[i] + 1); c.lineTo(m.x[i] + 4, m.y[i] - 1); } c.stroke(); }
    }
    for (let i = 0; i < m.n; i++) if (m.k[i] === CAR && m.feu[i]) { const h = 10 + 9 * Math.sin(t * 40 + i); c.fillStyle = i & 1 ? '#ff7a2b' : '#ffb52b'; c.beginPath(); c.moveTo(m.x[i] - 7, m.y[i] + 3); c.quadraticCurveTo(m.x[i] - 5, m.y[i] - h * 0.6, m.x[i], m.y[i] - h - 6); c.quadraticCurveTo(m.x[i] + 5, m.y[i] - h * 0.6, m.x[i] + 7, m.y[i] + 3); c.fill(); }
  }
  function corpsD(c, m, t, fond) {
    for (const b of m.corps) {
      if (!b.on || (b.t === 'octave') !== fond) continue;
      c.save(); c.translate(b.x, b.y);
      if (b.t === 'roc') { c.rotate(b.rot); roc(c, b.r); }
      else if (b.t === 'pepin') {
        let peur = false; if (!b.dans) for (let i = 0; i < m.n; i += 3) if (m.k[i] === LAVE && Math.abs(m.x[i] - b.x) < 95 && Math.abs(m.y[i] - b.y) < 70) { peur = true; break; }
        const marche = b.sol && Math.abs(b.vx) > 30;
        if (b.plat) { c.scale(1.35, 0.32); } else c.rotate(clamp(b.vx * 0.0022, -0.5, 0.5) + (marche ? Math.sin(t * 22) * 0.12 : 0)); c.scale(0.8, 0.8); c.translate(0, b.plat ? -8 : -1);
        pepin(c, { mood: b.ko ? 'ko' : b.dans ? 'joie' : peur ? 'peur' : b.vy > 200 ? 'joie' : 'ok', flap: b.dans || b.vy > 200 ? 0.6 + 0.4 * Math.sin(t * 14) : peur ? 0.8 : 0, t: t + b.x, suit: b.grille ? '#3b2d49' : '#ff7a1a' });
        if (b.grille) for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; c.fillStyle = `rgba(60,45,75,${0.7 * (1 - u)})`; c.beginPath(); c.arc(Math.sin(u * 6 + i) * 7, -24 - u * 34, 4 + u * 8, 0, TAU); c.fill(); }
      } else dodo(c, b, m, t);
      c.restore();
    }
  }
  function dodo(c, b, m, t) {
    const gros = 1 + Math.min(0.2, b.bu / m.total) + (m === g.m && g.tour === 'rate' && b.bu > 20 ? 1.1 * back(clamp(g.tt / 0.25, 0, 1)) : 0), rep = Math.sin(t * 1.8) * 0.03, sec = b.eveil ? Math.sin(t * 60) * 3 : 0;
    c.translate(sec, -3); c.scale(0.53 * gros * (1 + rep), 0.53 * gros * (1 - rep)); octave(c, { mood: b.eveil ? 'grogne' : 'content', t: t * 0.6, arms: i => { const s = i < 3 ? -1 : 1, k = i % 3; return [s * (22 + k * 13), 40 - k * 9]; } });
    if (!b.eveil) {
      for (const x of [-13, 13]) { c.fillStyle = dark('#ff5d73', 0.1); c.beginPath(); c.arc(x, -9, 12, 0, TAU); c.fill(); c.strokeStyle = ENCRE; c.lineWidth = 3.4; c.beginPath(); c.arc(x, -10, 7, 0.3, Math.PI - 0.3); c.stroke(); }
      if (b.bu > 2) { c.lineCap = 'butt'; for (const [w, col, da] of [[9, '#ffffff', []], [9, '#ff5d73', [7, 7]]]) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(da); c.lineDashOffset = -t * 60; c.beginPath(); c.moveTo(4, 13); c.lineTo(38, 2); c.lineTo(42, -70); c.stroke(); } c.setLineDash([]); c.lineCap = 'round'; }
      else for (let i = 0; i < 3; i++) { const u = (t * 0.45 + i / 3) % 1; c.globalAlpha = Math.min(1, 3 * (1 - u)); label(c, 'z', 34 + Math.sin(u * 5 + i) * 7 + u * 16, -36 - u * 62, 18 + u * 14); c.globalAlpha = 1; }
    }
    bonnet(c);
  }
  function bonnet(c) {
    c.fillStyle = dark(MENTHE, 0.3); c.beginPath(); c.moveTo(-28, -36); c.quadraticCurveTo(-8, -92, 44, -58); c.quadraticCurveTo(26, -60, 24, -34); c.closePath(); c.fill(); c.fillStyle = MENTHE; c.beginPath(); c.moveTo(-28, -36); c.quadraticCurveTo(-10, -84, 38, -62); c.quadraticCurveTo(18, -58, 12, -36); c.closePath(); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-33, -43, 62, 13, 6.5); c.fill(); c.beginPath(); c.arc(46, -56, 9, 0, TAU); c.fill();
  }
  function roc(c, r) {
    const p = q => { c.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, z = q * (0.94 + 0.12 * ((i * 5) % 3) / 2); c.lineTo(Math.cos(a) * z, Math.sin(a) * z); } c.closePath(); };
    c.fillStyle = '#5a5288'; p(r * 1.08); c.fill(); c.save(); c.clip(); c.fillStyle = '#9a92c8'; c.translate(-3, -4); p(r); c.fill(); c.fillStyle = '#c2bce6'; c.beginPath(); c.ellipse(-5, -6, 6, 3.6, -0.6, 0, TAU); c.fill(); c.fillStyle = '#6f679c'; for (const [x, y, q] of [[6, 5, 3.6], [-4, 6, 2.4], [6, -6, 2]]) { c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); } c.restore();
  }
  function tableau(c, m, t, vif) {
    corpsD(c, m, t, true); liquides(c, m, t); corpsD(c, m, t, false);     // Octave trempe, Pépin et le rocher restent visibles
    if (m.sp.feles && m.segs.some(s => s.fele && s.on)) for (const p of m.sp.feles) { trait(c, [p], '#d79a62', '#7a4528'); c.strokeStyle = '#5a2f1c'; c.lineWidth = 2; c.beginPath(); const [a, b, d, e] = p; for (let i = 0; i <= 8; i++) { const x = lerp(a + 3, d - 3, i / 8), y = lerp(b, e, i / 8) + (i & 1 ? 4 : -4); c.lineTo(x, y); } c.stroke(); }
    const pins = m.pins.slice(); for (const p of pins) tige(c, p);
    trait(c, m.sp.murs);
    const q = m.sp.sol.findIndex(id => typeof id === 'string' && !tiree(m, id)), attente = m.tirees ? (+m.sp.sol[q - 1] || 0) + 0.2 : 0;     // l'aide respecte l'attente : obéir ne fait jamais rater
    const aide = vif && g.essais > 1 && g.tour === 'jeu' && m.t - m.tir >= attente && m.sp.sol[q];
    if (g.tour === 'rate' && m.bu > 20) corpsD(c, m, t, true);      // il a gonflé : il passe devant les murs
    for (const p of pins) anneau(c, p, t, p.id === aide || (vif && !g.i && !g.essais && !m.tirees && p.id === m.sp.sol[0]));
  }
  function recul(p) { const dx = p.x2 - p.x1, dy = p.y2 - p.y1, l = Math.hypot(dx, dy) || 1, k = p.k >= 1 ? 1 : p.k; return [dx / l, dy / l, l * k * 0.9]; }
  function tige(c, p) {
    if (p.k >= 1) return; const [ux, uy, r] = recul(p), x1 = p.x1 + ux * r, y1 = p.y1 + uy * r, x2 = p.x2 + ux * r, y2 = p.y2 + uy * r;
    c.lineCap = 'round'; c.globalAlpha = 1 - p.k * p.k;
    for (const [w, col, o] of [[10, '#5b6296', 1.4], [7.4, '#d9e0f7', 0], [2.4, '#ffffff', -1.5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1 + (uy ? o : 0), y1 + (ux ? o : 0)); c.lineTo(x2 + (uy ? o : 0), y2 + (ux ? o : 0)); c.stroke(); } c.globalAlpha = 1;
  }
  function anneau(c, p, t, aide) {
    if (p.k >= 1) return; const [ux, uy, r] = recul(p), z = aide ? 1 + 0.14 * Math.abs(Math.sin(t * 5)) : 1; c.save(); c.translate(p.x2 + ux * (r + 4), p.y2 + uy * (r + 4)); c.globalAlpha = 1 - p.k * p.k; c.scale(z, z);
    if (aide) { const u = t * 1.2 % 1; c.strokeStyle = `rgba(255,255,255,${1 - u})`; c.lineWidth = 4 * (1 - u) + 1; c.beginPath(); c.arc(0, 0, 14 + u * 20, 0, TAU); c.stroke(); }
    c.lineWidth = 9; c.strokeStyle = 'rgba(20,10,46,.3)'; c.beginPath(); c.arc(2, 5, 11, 0, TAU); c.stroke(); c.strokeStyle = dark(MENTHE, 0.42); c.beginPath(); c.arc(0, 2, 11, 0, TAU); c.stroke(); c.lineWidth = 7.5; c.strokeStyle = MENTHE; c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.stroke();
    c.lineWidth = 2.6; c.lineCap = 'round'; c.strokeStyle = '#d9fff0'; c.beginPath(); c.arc(0, 0, 12, Math.PI * 1.05, Math.PI * 1.6); c.stroke(); c.restore();
  }
  function portes(c) {
    if (ferme <= 0) return; const w = 171 * ferme, h = 490 - view.y0; c.save(); c.beginPath(); c.moveTo(29, view.y0); c.lineTo(371, view.y0); c.lineTo(371, 505); c.lineTo(276, 584); c.lineTo(124, 584); c.lineTo(29, 505); c.clip();
    for (const s of [-1, 1]) { const x = s < 0 ? 29 - 171 + w : 371 - w; c.fillStyle = '#4a56b8'; c.fillRect(x, view.y0, 171, h + 110); c.fillStyle = '#5c69cf'; c.fillRect(x + 8, view.y0, 155, h + 96); c.fillStyle = '#424da8'; for (let y = view.y0 + 40; y < 560; y += 110) c.fillRect(x + 22, y, 127, 8);
      const e = s < 0 ? x + 155 : x; for (let y = view.y0 - 20; y < 600; y += 32) { c.fillStyle = '#ffd22e'; c.fillRect(e, y, 16, 32); c.fillStyle = ENCRE; c.beginPath(); c.moveTo(e, y); c.lineTo(e + 16, y + 10); c.lineTo(e + 16, y + 26); c.lineTo(e, y + 16); c.fill(); } }
    c.restore();
  }
  function socle(c, t) {
    const y1 = view.y1 + 10; c.fillStyle = '#1a2160'; c.fillRect(119, 584, 162, y1 - 584);
    c.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 5; i++) c.fillRect(119, 600 + i * 44, 162, 6);
    for (const s of [-1, 1]) {
      const X = x => 200 + s * x; c.fillStyle = dark(CORAIL, 0.28); c.beginPath(); c.moveTo(X(171), 505); c.lineTo(X(76), 580); c.lineTo(X(76), y1); c.lineTo(X(171), y1); c.fill();
      c.fillStyle = CORAIL; c.beginPath(); c.moveTo(X(171), 512); c.lineTo(X(83), 584); c.lineTo(X(83), y1); c.lineTo(X(171), y1); c.fill();
      c.fillStyle = light(CORAIL, 0.35); c.beginPath(); c.moveTo(X(171), 512); c.lineTo(X(83), 584); c.lineTo(X(83), 590); c.lineTo(X(171), 518); c.fill();
      c.fillStyle = dark(CORAIL, 0.3); c.beginPath(); c.roundRect(X(126) - 37, 624, 74, 48, 12); c.fill(); c.fillStyle = '#2a1650'; c.beginPath(); c.roundRect(X(126) - 34, 627, 68, 42, 10); c.fill();
    }
    // La série : au raté, l'ancienne valeur se fend et tombe, la nouvelle prend sa place
    const u = g.tour === 'rate' ? g.tt : 9, k = mult(g.serie), col = v => v > 1 ? '#ffe14d' : v < 1 ? '#ffa3ad' : '#ffffff';
    if (u < 0.75) for (const s of [-1, 1]) { const w = Math.max(0, u - 0.2), y = 648 + 500 * w * w; c.save(); c.globalAlpha = 1 - w / 0.55; c.translate(74 + s * (u < 0.2 ? 0.8 : 1.5 + 30 * w), y); c.rotate(s * w * 0.9); c.beginPath(); c.moveTo(0, -20); c.lineTo(5, -6); c.lineTo(-5, 5); c.lineTo(2, 20); c.lineTo(s * 44, 20); c.lineTo(s * 44, -20); c.clip(); label(c, '× ' + dec(g.avant), 0, 0, 19, col(g.avant), null); c.restore(); }
    if (u > 0.5) label(c, '× ' + dec(k), 74, 648, 19 * back(clamp((u - 0.5) / 0.25, 0.01, 1)), col(k), null);
    for (let i = 0; i < N; i++) {                      // les tableaux : réussi (plein), passé (croix), en cours (anneau)
      const x = 302 + (i % 4) * 16, y = 639 + (i >> 2) * 18, la = i === g.i && g.tour !== 'fin', ok = i < g.i ? !g.sauts[i] : i === g.i && (g.tour === 'gagne' || (g.tour === 'fin' && g.m.etat === 'gagne'));
      c.fillStyle = ok ? MENTHE : '#6a3560'; c.beginPath(); c.arc(x, y, 6.2, 0, TAU); c.fill(); c.lineCap = 'round';
      if (ok) { c.fillStyle = '#d9fff0'; c.beginPath(); c.arc(x - 1.8, y - 2, 1.9, 0, TAU); c.fill(); }
      else if (g.sauts[i]) { c.strokeStyle = '#ffa3ad'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x - 3, y - 3); c.lineTo(x + 3, y + 3); c.moveTo(x + 3, y - 3); c.lineTo(x - 3, y + 3); c.stroke(); }
      if (la && !ok) { c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.beginPath(); c.arc(x, y, 5.6, 0, TAU); c.stroke(); }
    }
    for (let i = 0; i < Math.min(4, PEPINS); i++) {    // hublots : un par Pépin à sauver (grands écrans)
      const x = i & 1 ? 326 : 74, y = 730 + (i >> 1) * 62; if (y + 24 > view.y1) break; const la = i < g.sauves;
      c.fillStyle = dark(CORAIL, 0.3); c.beginPath(); c.arc(x, y + 2, 25, 0, TAU); c.fill(); c.fillStyle = CREME; c.beginPath(); c.arc(x, y, 24, 0, TAU); c.fill(); c.fillStyle = la ? '#3d4ab5' : '#2a1650'; c.beginPath(); c.arc(x, y, 18, 0, TAU); c.fill();
      if (la) { c.save(); c.clip(); c.translate(x, y + 9 + Math.sin(t * 5 + i * 2) * 1.5); c.scale(0.85, 0.85); pepin(c, { mood: 'joie', flap: 0.5 + 0.5 * Math.sin(t * 6 + i), t: t + i }); c.restore(); }
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, 13, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
    }
    trait(c, [[34, 505, 124, 580], [366, 505, 276, 580]]);
  }
  function navette(c, t) {
    const m = g.m, dec = g.tour === 'fin', y = -monte - (g.tour === 'gagne' ? Math.sin(clamp(g.tt / 0.4, 0, 1) * Math.PI) * 9 : 0), q = 1 + 0.035 * Math.sin(g.saut * Math.PI) - (dec ? 0.06 * Math.sin(clamp(g.tt / 0.35, 0, 1) * Math.PI) : 0);
    c.save(); c.translate(200, 712 + y); c.scale(2 - q, q); c.translate(-200, -712);
    if (dec && g.tt > 0.25 && (g.vole || g.tt < 1.05)) for (const x of [160, 240]) for (const [w, h, col] of [[20, 90, '#ff6a2b'], [13, 62, '#ffd22e'], [7, 34, '#ffffff']]) { const f = h * (0.85 + 0.15 * Math.sin(t * 50 + x)); c.fillStyle = col; c.beginPath(); c.moveTo(x - w, 716); c.quadraticCurveTo(x - w, 716 + f * 0.6, x, 716 + f); c.quadraticCurveTo(x + w, 716 + f * 0.6, x + w, 716); c.fill(); }
    const k = g.tour === 'gagne' ? back(clamp(g.tt / 0.16, 0, 1)) : dec ? 1 : g.tour === 'glisse' ? 1 - clamp(g.tt / 0.3, 0, 1) : 0, nez = dec ? back(clamp(g.tt / 0.25, 0, 1)) : 0;
    if (nez > 0) {                                     // au décollage, la navette sort son nez et ses ailerons
      for (const s of [-1, 1]) { c.fillStyle = s < 0 ? CORAIL : dark(CORAIL, 0.2); c.beginPath(); c.moveTo(200 + s * 76, 630); c.quadraticCurveTo(200 + s * (76 + 44 * nez), 660, 200 + s * (76 + 40 * nez), 722); c.lineTo(200 + s * 60, 700); c.fill(); }
      c.fillStyle = dark('#ff5f6d', 0.22); c.beginPath(); c.moveTo(124, 578); c.quadraticCurveTo(142, 578 - 78 * nez, 200, 578 - 104 * nez); c.quadraticCurveTo(258, 578 - 78 * nez, 276, 578); c.fill(); c.fillStyle = '#ff5f6d'; c.beginPath(); c.moveTo(124, 578); c.quadraticCurveTo(142, 578 - 78 * nez, 196, 578 - 102 * nez); c.quadraticCurveTo(240, 578 - 74 * nez, 258, 578); c.fill();
      c.fillStyle = light('#ff5f6d', 0.45); c.beginPath(); c.ellipse(162, 578 - 44 * nez, 6, 17 * nez, 0.6, 0, TAU); c.fill();
    }
    for (const s of [-1, 1]) { c.fillStyle = '#5b6296'; c.beginPath(); c.roundRect(200 + s * 40 - 17, 700, 34, 18, 5); c.fill(); c.fillStyle = '#8790c4'; c.beginPath(); c.roundRect(200 + s * 40 - 17, 700, 30, 8, 4); c.fill(); }
    c.fillStyle = dark('#ff5f6d', 0.22); c.beginPath(); c.roundRect(121, 574, 158, 132, [14, 14, 34, 34]); c.fill(); c.fillStyle = '#ff5f6d'; c.beginPath(); c.roundRect(121, 574, 153, 126, [14, 14, 32, 32]); c.fill();
    c.fillStyle = '#171c55'; c.beginPath(); c.roundRect(127, 570, 146, 104, [4, 4, 18, 18]); c.fill();
    c.save(); c.beginPath(); c.roundRect(127, 570, 146, 104, [4, 4, 18, 18]); c.clip();
    if (dec) {
      const h = 96 * g.plein / N; c.fillStyle = TEINTES[0][0]; for (const o of [0, 4]) { c.beginPath(); c.moveTo(127, 676); for (let i = 0; i <= 12; i++) c.lineTo(127 + i * 12.2, 674 - h + o + Math.sin(t * 9 + i * 0.9) * 3); c.lineTo(273, 676); c.fill(); c.fillStyle = TEINTES[0][1]; }
      for (let i = 0; i < Math.min(3, g.sauves); i++) { c.save(); c.translate(200 + (i - (Math.min(3, g.sauves) - 1) / 2) * 42, 612 + Math.sin(t * 9 + i * 2) * 4); c.scale(0.8, 0.8); pepin(c, { mood: 'joie', flap: 0.5 + 0.5 * Math.sin(t * 13 + i), t }); c.restore(); }
    } else if (g.tour !== 'glisse') { liquides(c, m, t); corpsD(c, m, t, false); }
    c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.roundRect(134, 584, 10, 66, 5); c.fill(); c.beginPath(); c.roundRect(149, 584, 5, 40, 2.5); c.fill(); c.restore();
    visage(c, t);
    c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(170, 677, 60, 20, 10); c.fill(); label(c, Math.round((g.tour === 'glisse' ? 0 : g.tour === 'gagne' ? g.pc : dec ? g.plein / N : pct(m)) * 100) + ' %', 200, 687.5, 13, ENCRE, null);
    if (k > 0) for (const s of [-1, 1]) { c.save(); c.translate(200 + s * 79, 575); c.rotate(-s * (1 - k) * 1.9); c.fillStyle = TRANCHE; c.beginPath(); c.roundRect(s > 0 ? -80 : 0, -6, 80, 14, 7); c.fill(); c.fillStyle = CREME; c.beginPath(); c.roundRect(s > 0 ? -80 : 0, -8, 80, 12, 6); c.fill(); c.restore(); }
    for (const s of [-1, 1]) { c.fillStyle = TRANCHE; c.beginPath(); c.arc(200 + s * 76, 582, 8.5, 0, TAU); c.fill(); c.fillStyle = CREME; c.beginPath(); c.arc(200 + s * 76, 580, 8, 0, TAU); c.fill(); }
    c.restore();
  }
  // La navette a deux yeux : elle suit ce qui arrive, s'inquiète et se régale
  function visage(c, t) {
    const rate = g.tour === 'fin' && !g.vole && g.tt > 1, gai = g.tour === 'gagne' || (g.tour === 'fin' && !rate), peur = g.tour === 'rate' || rate, v = g.vise || [200, 300], a = Math.atan2(v[1] - 648, v[0] - 200), cl = Math.sin(t * 1.1) > 0.985;
    for (const s of [-1, 1]) {
      const x = 200 + s * 21, y = 650;
      if (gai || cl) { c.strokeStyle = ENCRE; c.lineCap = 'round'; for (const [w, col] of [[9, ENCRE], [4.5, '#ffffff']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); if (gai) c.arc(x, y + 3, 7, Math.PI * 1.1, Math.PI * 1.9); else { c.moveTo(x - 6, y); c.lineTo(x + 6, y); } c.stroke(); } continue; }
      const r = peur ? 11.5 : 10; c.fillStyle = ENCRE; c.beginPath(); c.arc(x, y, r + 2, 0, TAU); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.fillStyle = ENCRE; c.beginPath(); c.arc(x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5, peur ? 2.6 : 4.6, 0, TAU); c.fill(); if (!peur) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + Math.cos(a) * 4.5 - 1.5, y + Math.sin(a) * 4.5 - 1.6, 1.5, 0, TAU); c.fill(); }
    }
    c.beginPath(); if (peur) c.ellipse(200, 666, 5, 3, 0, 0, TAU); else if (gai) { c.arc(200, 658, 8, 0, Math.PI); c.closePath(); } else if (g.saut > 0.1) c.ellipse(200, 662, 4 + g.saut * 2, 3 + g.saut * 3, 0, 0, TAU); else c.arc(200, 656, 6, 0.4, Math.PI - 0.4);
    c.lineCap = c.lineJoin = 'round'; c.strokeStyle = ENCRE; c.lineWidth = 7; c.stroke(); c.strokeStyle = c.fillStyle = '#ff9fb0'; c.lineWidth = 3; c.stroke(); if (peur || gai || g.saut > 0.1) c.fill();
  }
}
