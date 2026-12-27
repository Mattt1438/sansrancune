// Narguer : les grimaces de Pépin, et ce qu'on lui lance quand il perd la tête. Même repère que pepin() : casque centré en (0,-9), pieds vers y = 24.
import { TAU, clamp, lerp, ease, back, light, dark } from './core.js';
import { dot, limb, octave } from './perso.js';
const VX = 1.4, VY = -8.2, BL = '#ffffff', INK = '#1b1035';
const visiere = c => dot(c, VX, VY, 10.6, INK);
const trait = (c, w, col, f) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); f(); c.stroke(); };
const plein = (c, col, f) => { c.fillStyle = col; c.beginPath(); f(); c.fill(); };
const coeur = (c, x, y, r, col) => plein(c, col, () => { c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.4); c.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.2, x, y + r); });
const bras = (c, s, x, y, suit) => { limb(c, s * 9, 4, (s * 9 + x) / 2 + s * 4, (4 + y) / 2 + 4, x, y, 6.5, suit); dot(c, x, y, 4, BL); };
const corps = (c, suit) => {   // Pépin sans ses bras, pour les poser où on veut
  plein(c, dark(suit, 0.35), () => c.roundRect(-15, -1, 9, 17, 4));
  limb(c, -5, 13, -6, 18, -8, 21, 7, dark(suit, 0.2)); limb(c, 5, 13, 6, 18, 8, 21, 7, dark(suit, 0.2));
  plein(c, suit, () => c.roundRect(-10.5, -2, 21, 18, 8)); plein(c, light(suit, 0.55), () => c.roundRect(-5, 5, 10, 5, 2.5));
  dot(c, 0, -9, 14, BL); visiere(c); trait(c, 2, '#cfd6ee', () => c.arc(0, -9, 13, 0.35, 1.9));
};
const FACES = {
  langue(c, t, suit) {
    const w = Math.sin(t * 9) * 1.3, h = 7 + Math.sin(t * 4.5) * 0.8;
    corps(c, suit); for (const s of [-1, 1]) { bras(c, s, s * 17, -12 + Math.sin(t * 9 + s) * 1.5, suit); for (const a of [-0.7, 0, 0.7]) trait(c, 2, BL, () => { c.moveTo(s * 17, -13); c.lineTo(s * 17 + Math.sin(a + s * 0.3) * 7, -13 - Math.cos(a) * 7); }); }
    trait(c, 2.2, BL, () => { c.moveTo(-5.5, -13); c.lineTo(-1.6, -11.2); c.lineTo(-5.5, -9.4); }); plein(c, BL, () => c.ellipse(6, -11.2, 2.5, 3.3, 0, 0, TAU)); dot(c, 6.4, -10.6, 1.1, INK);
    trait(c, 2, BL, () => c.arc(1.6, -7.4, 5, 0.25, Math.PI - 0.25));
    plein(c, '#ff5f8f', () => { c.moveTo(-1.6, -3.2); c.lineTo(4.8, -3.2); c.bezierCurveTo(5.6 + w, h - 4, 4.4 + w, h, 1.6 + w, h); c.bezierCurveTo(-1.4 + w, h, -2.4 + w, h - 4, -1.6, -3.2); }); trait(c, 1, '#d63a6c', () => { c.moveTo(1.6, -2.4); c.lineTo(1.6 + w * 0.7, h - 4); });
  },
  lunettes(c, t, suit) {
    const y = Math.sin(t * 2) * 0.4; c.save(); c.rotate(-0.07);
    corps(c, suit); bras(c, -1, -13, 9, suit); bras(c, 1, 13, 9, suit);
    c.save(); c.translate(0, y);
    for (const x of [-4.6, 7]) { plein(c, '#ffc531', () => c.roundRect(x - 5.4, -14, 10.8, 8.6, [2, 2, 4.4, 4.4])); plein(c, '#35206b', () => c.roundRect(x - 4, -12.8, 8, 6.2, [1, 1, 3.4, 3.4])); c.save(); c.beginPath(); c.roundRect(x - 4, -12.8, 8, 6.2, [1, 1, 3.4, 3.4]); c.clip(); const g = (t * 0.45 % 2) * 26 - 14; trait(c, 2, '#8f7cff', () => { c.moveTo(x - 4 + g, -5); c.lineTo(x + g, -14); }); c.restore(); }
    trait(c, 2, '#ffc531', () => { c.moveTo(-13, -12.5); c.lineTo(13.6, -12.5); }); c.restore();
    trait(c, 2, BL, () => { c.moveTo(-1, -2.6); c.quadraticCurveTo(4, -1.4, 6.6, -4.2); }); c.restore();
  },
  baille(c, t, suit) {
    const k = 0.5 - 0.5 * Math.cos(t * 1.7), h = 1.6 + k * 4;
    corps(c, suit); bras(c, -1, -17, 7, suit);
    for (const x of [-3.4, 6.2]) trait(c, 2, BL, () => c.arc(x, -13.4 - k, 2.5, 0.2, Math.PI - 0.2));
    plein(c, BL, () => c.ellipse(1.4, -4.8, 3 + k * 1.2, h, 0, 0, TAU)); plein(c, '#e8435f', () => c.ellipse(1.4, -4.8 + h * 0.35, 2 + k * 0.8, h * 0.45, 0, 0, TAU));
    bras(c, 1, lerp(15, 10.5, k), lerp(3, -2.5, k), suit);
    c.fillStyle = '#a99be8'; for (let i = 0; i < 3; i++) { const u = (t * 0.4 + i / 3) % 1; c.globalAlpha = Math.min(1, 3 * (1 - u)); c.font = `800 ${5 + u * 7}px Unbounded, sans-serif`; c.fillText('z', 12 + u * 9, -18 - u * 16); } c.globalAlpha = 1;
  },
  boxeur(c, t, suit) {
    const saut = Math.abs(Math.sin(t * 7)) * 2.2, cyc = t % 1.8, jab = d => { const u = (cyc - d) / 0.26; return u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0; }, g = jab(0.5), h = jab(0.82);
    const gant = (s, x, y, k) => { limb(c, s * 9, 4, (s * 9 + x) / 2 + s * 3, y + 7, x, y + 3, 6.5, suit); c.save(); c.translate(x, y); c.scale(1 + k * 0.45, 1 + k * 0.45); plein(c, '#fff6e2', () => c.roundRect(-4.6, 4, 9.2, 4.4, 1.6)); dot(c, 0, 0, 7.4, '#a3172f'); dot(c, -0.5, -0.8, 6.6, '#ee3b4c'); plein(c, '#a3172f', () => c.ellipse(-s * 4.6, 1.2, 2.9, 4, s * 0.35, 0, TAU)); plein(c, '#ee3b4c', () => c.ellipse(-s * 4.8, 0.6, 2.2, 3.3, s * 0.35, 0, TAU)); plein(c, '#ff9aa2', () => c.ellipse(s * 1.5, -4, 2.4, 1.3, s * 0.5, 0, TAU)); c.restore(); };
    c.save(); c.translate(Math.sin(t * 3.5) * 2, -saut); c.rotate((g - h) * 0.12);
    corps(c, suit); plein(c, '#ee3b4c', () => { c.moveTo(-13.2, -17); c.quadraticCurveTo(0, -21.5, 13.2, -17); c.lineTo(14, -12.8); c.quadraticCurveTo(0, -17.4, -14, -12.8); }); for (const k of [0, 1]) limb(c, -13.5, -15, -19, -17 + k * 4, -22 - k, -14 + k * 5 + Math.sin(t * 9 + k) * 2, 2.8, k ? '#a3172f' : '#ee3b4c');
    for (const x of [-3.4, 6.2]) { const s = x < 0 ? -1 : 1; plein(c, BL, () => { c.moveTo(x - 3, -9 - (s < 0 ? 2.8 : 0.4)); c.lineTo(x + 3, -9 - (s < 0 ? 0.4 : 2.8)); c.quadraticCurveTo(x + 2.6, -5, x, -5); c.quadraticCurveTo(x - 2.6, -5, x - 3, -9 - (s < 0 ? 2.8 : 0.4)); }); dot(c, x - s * 0.5, -7.5, 1.2, INK); }
    trait(c, 1.9, BL, () => { c.moveTo(-1.2, -1.6); c.quadraticCurveTo(3, -0.4, 5.2, -3); });
    gant(-1, lerp(-13, -20, g), lerp(4, -8, g), g); gant(1, lerp(14, 21, h), lerp(3, -9, h), h);
    c.restore(); for (const [k, x] of [[g, -31], [h, 32]]) if (k > 0.75) for (const q of [-0.6, 0, 0.6]) { const s = Math.sign(x); trait(c, 2, '#ffc531', () => { c.moveTo(x + s * -1, -12 + q * 9); c.lineTo(x + s * 3.5, -13 + q * 16); }); }
  },
  reverence(c, t, suit) {
    const k = ease(clamp(Math.sin(t * 1.8) * 1.4 + 0.5, 0, 1));
    limb(c, -5, 13, -6, 18, -8, 21, 7, dark(suit, 0.2)); limb(c, 5, 13, 8, 18, 12, 21, 7, dark(suit, 0.2));
    c.save(); c.translate(0, 14); c.rotate(k * 0.62); c.translate(0, -14);
    limb(c, -9, 4, -17, 2, -21, -4 - k * 3, 6.5, suit); dot(c, -21, -4 - k * 3, 4, BL);
    plein(c, dark(suit, 0.35), () => c.roundRect(-15, -1, 9, 17, 4)); plein(c, suit, () => c.roundRect(-10.5, -2, 21, 18, 8)); plein(c, light(suit, 0.55), () => c.roundRect(-5, 5, 10, 5, 2.5));
    dot(c, 0, -9, 14, BL); visiere(c); trait(c, 2, '#cfd6ee', () => c.arc(0, -9, 13, 0.35, 1.9));
    for (const x of [-3, 6]) trait(c, 2.2, BL, () => c.arc(x, -8.5, 2.6, Math.PI, TAU)); trait(c, 2, BL, () => c.arc(1.6, -5, 3, 0.2, Math.PI - 0.2));
    const hx = lerp(3, 19, k), hy = lerp(-23, 7, k); limb(c, 9, 4, 17, lerp(-8, 6, k), hx + 5, hy + 2, 6.5, suit); c.save(); c.translate(hx, hy); c.rotate(k * 1.1); plein(c, '#35206b', () => c.roundRect(-6.5, -12, 13, 12, 2)); plein(c, '#e33a52', () => c.rect(-6.5, -4.4, 13, 2.8)); plein(c, '#35206b', () => c.roundRect(-11, -1.6, 22, 3.4, 1.7)); c.restore(); dot(c, hx + 5, hy + 2, 4, BL); c.restore();
  },
  bisou(c, t, suit) {
    const k = Math.max(0, Math.sin(t * 3)), s = 1 + k * 0.25;
    corps(c, suit); bras(c, -1, -17, 7, suit);
    for (const x of [-3.6, 6.4]) { trait(c, 2.2, BL, () => c.arc(x, -12, 2.7, 0.1, Math.PI - 0.1)); trait(c, 1.2, BL, () => { c.moveTo(x - 2.6, -10.2); c.lineTo(x - 4, -8.8); c.moveTo(x + 2.6, -10.2); c.lineTo(x + 4, -8.8); }); }
    c.save(); c.translate(1.4, -4); c.scale(s, s); plein(c, '#ff4f7b', () => { c.moveTo(-4.4, 0); c.quadraticCurveTo(-1.8, -3.8, 0, -1.7); c.quadraticCurveTo(1.8, -3.8, 4.4, 0); c.quadraticCurveTo(0, 5, -4.4, 0); }); trait(c, 0.9, '#b3204a', () => { c.moveTo(-3.4, 0); c.quadraticCurveTo(0, 1.4, 3.4, 0); }); c.restore();
    bras(c, 1, 15 - k * 2, 0 - k * 2, suit);
    for (let i = 0; i < 3; i++) { const u = (t * 0.42 + i / 3) % 1; c.globalAlpha = Math.min(1, 3 * (1 - u)); coeur(c, 16 + u * 10 + Math.sin(u * 8) * 2, -5 - u * 24, 2.4 + u * 2.6, i % 2 ? '#ff5f8f' : '#e33a52'); } c.globalAlpha = 1;
  },
};
export const grimace = (c, id, t, suit) => (FACES[id] || FACES.langue)(c, t, suit);

/* ---------- Ce qu'on lance au meneur détrôné (PROJECTILES) ---------- */
// CHOC : secondes entre le lancer et l'impact. Le bouquet arrive aussi vite, mais il a le temps d'être respiré.
export const CHOC = { tarte: 0.42, ballon: 0.42, octave: 0.5, bouquet: 1.7 };
function moule(c, x, y, a, s = 1, vide = false) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); if (vide) { for (const [x, r] of [[-9, 3], [-3, 2], [6, 3.4]]) dot(c, x, -1.5, r, '#fff6e2'); } else { plein(c, '#fff6e2', () => { c.moveTo(-13, 0); c.bezierCurveTo(-13, -7, -8, -6, -7, -9); c.bezierCurveTo(-3, -9, -3, -14, 0, -15); c.bezierCurveTo(3, -14, 3, -9, 7, -9); c.bezierCurveTo(8, -6, 13, -7, 13, 0); }); dot(c, 0, -15.5, 2.6, '#e33a52'); } plein(c, '#e39a45', () => c.roundRect(-15, -1.5, 30, 4, 2)); plein(c, '#b9c3e6', () => { c.moveTo(-13, 2); c.lineTo(13, 2); c.lineTo(9.5, 8); c.lineTo(-9.5, 8); }); c.restore(); }
const LATEX = '#2f8fe0', EAU = '#8fdcff';
function baudruche(c, x, y, a, s, t) {   // ballon d'eau : lourd du bas, il ballotte
  const w = Math.sin(t * 22) * 0.07; c.save(); c.translate(x, y); c.rotate(a); c.scale(s * (1 + w), s * (1 - w));
  plein(c, dark(LATEX, 0.3), () => { c.moveTo(-3, -13.5); c.lineTo(3, -13.5); c.lineTo(0, -9.5); }); plein(c, dark(LATEX, 0.25), () => { c.moveTo(0, -11); c.bezierCurveTo(9, -9, 12, -1, 11, 3); c.bezierCurveTo(9, 13, -9, 13, -11, 3); c.bezierCurveTo(-12, -1, -9, -9, 0, -11); });
  plein(c, LATEX, () => { c.moveTo(-0.5, -10.4); c.bezierCurveTo(7, -8.5, 9.8, -1, 8.8, 2.4); c.bezierCurveTo(7, 10.6, -8.6, 11, -10, 2.6); c.bezierCurveTo(-11, -1, -8, -8.6, -0.5, -10.4); }); plein(c, light(LATEX, 0.65), () => c.ellipse(-4.4, -3.6, 1.9, 3.6, 0.5, 0, TAU)); c.restore();
}
const pieuvre = (c, x, y, a, s, o) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); octave(c, o); c.restore(); };
const FLEURS = [[-7.5, -9, '#ff5f8f'], [7.5, -9.5, '#ffc531'], [0, -14.5, '#a98bff'], [0, -6.5, BL]];
function fleur(c, x, y, r, col, a = 0) { for (let i = 0; i < 5; i++) dot(c, x + Math.cos(a + i * TAU / 5) * r, y + Math.sin(a + i * TAU / 5) * r, r * 0.78, col); dot(c, x, y, r * 0.68, col === '#ffc531' ? '#e8663a' : '#ffb52e'); }
function gerbe(c, x, y, a, s, t, k = 0) {   // k : 0 calme, 1 sur le point d'exploser
  c.save(); c.translate(x, y); c.rotate(a + Math.sin(t * 60) * 0.12 * k); c.scale(s, s);
  for (const [X, Y] of FLEURS) limb(c, 0, 8, X * 0.4, 0, X, Y, 1.8, '#2f9e5b'); for (const q of [-1, 1]) plein(c, '#46bd74', () => c.ellipse(q * 8, -2.5, 5, 2.3, q * -0.6, 0, TAU));
  for (const [i, [X, Y, col]] of FLEURS.entries()) fleur(c, X, Y, 3.5 * (1 + k * 0.4), k > 0.5 && Math.sin(t * 40) > 0 ? '#ff3b57' : col, i + t * 0.6);
  plein(c, '#fff6e2', () => { c.moveTo(-9, -1); c.lineTo(9, -1); c.lineTo(2.6, 13); c.lineTo(-2.6, 13); }); plein(c, '#e8d9b8', () => { c.moveTo(9, -1); c.lineTo(2.6, 13); c.lineTo(-1, 13); }); plein(c, '#e33a52', () => c.roundRect(-5, 5, 10, 3, 1.5)); c.restore();
}
// L'objet seul, pour les boutons et le vol.
export function projectile(c, quoi, x, y, a = 0, s = 1, t = 0) {
  if (quoi === 'ballon') baudruche(c, x, y, a, s, t); else if (quoi === 'octave') pieuvre(c, x, y, a, s * 0.31, { t, mood: 'content' }); else if (quoi === 'bouquet') gerbe(c, x, y, a, s, t); else moule(c, x, y, a, s);
}
const yeux = (c, f) => { for (const x of [-3, 6]) f(x); };
// Après l'impact. h : secondes depuis, `seul` compris : à h = 2,5 l'image fixe doit déjà raconter la scène.
const APRES = {
  tarte(c, t, h, suit) {
    const rec = Math.sin(clamp(h / 0.5, 0, 1) * Math.PI); c.save(); c.translate(rec * 6, 0); c.rotate(rec * 0.22);
    corps(c, suit); const bat = Math.sin(t * 5) * 1; bras(c, -1, -18, 4 + bat, suit); bras(c, 1, 18, 4 - bat, suit);
    const g = back(clamp(h / 0.22, 0.05, 1)), P = [[0, 0, 11.5], [-9, -5, 5.5], [-9.5, 4, 5], [-3, -10.5, 5.5], [6, -10, 5], [11, -3, 5], [10, 5, 5], [2, 9, 5.5]];
    const coule = [[-7, 9, 0], [1, 14, 0.25], [8, 10, 0.12]].map(([x, l, d]) => [x, 6 + l * ease(clamp((h - 0.25 - d) / 1.6, 0, 1))]);
    for (const [o, col] of [[1.3, '#e8d9b8'], [0, '#fff9ea']]) { for (const [x, l] of coule) limb(c, VX + x, VY + 3, VX + x, VY + l / 2, VX + x, VY + l + o, 5.4, col); for (const [x, y, r] of P) dot(c, VX + x * g, VY + y * g + o, r * g, col); }
    if (h > 0.55) for (const x of [-4, 5]) { const cl = Math.sin(t * 3.1) > 0.94 ? 0.5 : 3; plein(c, INK, () => c.ellipse(VX + x, VY - 1, 3.6, Math.max(0.8, cl + 0.9), 0, 0, TAU)); if (cl > 1) dot(c, VX + x + 0.6, VY - 1.4, 1.5, BL); }
    dot(c, VX + 1, VY - 15 + Math.min(0, -4 + h * 8), 2.8, '#e33a52'); dot(c, VX, VY - 16 + Math.min(0, -4 + h * 8), 0.9, '#ffb3bf');
    if (h > 0.9) trait(c, 1.8, '#a3264a', () => { c.moveTo(VX - 2.6, VY + 5.6); c.quadraticCurveTo(VX, VY + 5.6 + (h > 2 ? 3 : -2), VX + 2.6, VY + 5.6); });
    c.restore();
    if (h < 0.9) { const k = h / 0.9; moule(c, -13 - k * 12, -9 + k * k * 34, Math.PI / 2 - k * 1.6, 1.1, true); }
    for (let i = 0; i < 16; i++) { const a = i * 2.39, v = 34 + (i * 37 % 30), x = VX + Math.cos(a) * v * h * 1.3, y = VY + Math.sin(a) * v * h - 22 * h + 90 * h * h; if (h < 0.8) dot(c, x, y, (2.8 - i % 3 * 0.6) * (1 - h / 0.8), i % 4 ? '#fff9ea' : '#e39a45'); }
  },
  ballon(c, t, h, suit) {
    const rec = Math.sin(clamp(h / 0.5, 0, 1) * Math.PI), froid = ease(clamp((h - 0.5) / 0.4, 0, 1)), g = Math.sin(t * 46) * 0.8 * froid, mou = dark(suit, 0.24), flaque = ease(clamp((h - 0.2) / 1.4, 0, 1));
    plein(c, '#5cb9ee', () => c.ellipse(1, 24.5, 26 * flaque, 4.2 * flaque, 0, 0, TAU)); plein(c, EAU, () => c.ellipse(-1, 24, 21 * flaque, 2.8 * flaque, 0, 0, TAU));
    c.save(); c.translate(rec * 6 + g, 0); c.rotate(rec * 0.22); corps(c, mou);
    if (froid > 0.4) { bras(c, -1, 5, 6 + g * 0.6, mou); bras(c, 1, -5, 9 - g * 0.6, mou); } else { bras(c, -1, -19, -1, mou); bras(c, 1, 19, -1, mou); }   // il se serre dans ses bras
    if (froid > 0.4) { yeux(c, x => { const s = x < 0 ? 1 : -1; trait(c, 2.1, BL, () => { c.moveTo(x - s * 2.4, -12.2); c.lineTo(x + s * 1.8, -10); c.lineTo(x - s * 2.4, -7.8); }); }); plein(c, BL, () => c.roundRect(-2.2, -5.4 + g * 0.5, 7.6, 3.6, 1.2)); trait(c, 0.8, INK, () => { c.moveTo(-2, -3.6 + g * 0.5); c.lineTo(5.2, -3.6 + g * 0.5); for (const x of [0.2, 2.8]) { c.moveTo(x, -5.2 + g * 0.5); c.lineTo(x, -2 + g * 0.5); } }); }
    else { yeux(c, x => { dot(c, x, -9, 3.6, BL); dot(c, x, -9, 1.2, INK); }); dot(c, 1.6, -2.4, 1.8, BL); }
    c.fillStyle = EAU; for (const [x, y, r] of [[-9, -17, 2.6], [7.5, -19, 2], [11.5, -9, 1.7], [-12.4, -7, 1.6]]) { c.beginPath(); c.ellipse(x, y, r * 0.8, r, 0, 0, TAU); c.fill(); }
    c.save(); c.translate(-1, -22); c.rotate(-0.25 + g * 0.05); plein(c, dark(LATEX, 0.25), () => { c.moveTo(-9, 2); c.quadraticCurveTo(-7, -5, -1, -3); c.quadraticCurveTo(5, -7, 9, 1); c.quadraticCurveTo(5, 0, 3.6, 4); c.quadraticCurveTo(0, 0.4, -3, 4.6); c.quadraticCurveTo(-5, 0.6, -9, 2); }); plein(c, LATEX, () => { c.moveTo(-7.6, 0.8); c.quadraticCurveTo(-6, -3.6, -1, -1.8); c.quadraticCurveTo(4.4, -5.4, 7.4, -0.2); c.quadraticCurveTo(0, 0.6, -7.6, 0.8); }); c.restore();   // le caoutchouc lui reste sur le casque
    c.restore();
    for (let i = 0; i < 6; i++) { const u = (t * 1.1 + i * 0.37) % 1, x = [-13, 12, -7, 9, -16, 3][i]; if (h > 0.5) plein(c, EAU, () => c.ellipse(x + g, lerp(i % 2 ? 2 : 9, 23, u * u), 1.2, 2, 0, 0, TAU)); }
    if (h < 0.24) { const k = h / 0.24; c.globalAlpha = 1 - k * 0.7; dot(c, VX - 6, VY, 10 + 18 * ease(k), EAU); dot(c, VX - 6, VY, 6 + 11 * ease(k), BL); c.globalAlpha = 1; }
    for (let i = 0; i < 26; i++) { const a = i * 2.39, v = 38 + i * 37 % 44; if (h < 0.9) plein(c, i % 3 ? EAU : i % 2 ? BL : LATEX, () => c.ellipse(VX - 4 + Math.cos(a) * v * h * 1.4, VY + Math.sin(a) * v * h - 26 * h + 95 * h * h, (3.4 - i % 3 * 0.7) * (1 - h / 0.9), (4 - i % 3 * 0.7) * (1 - h / 0.9), a, 0, TAU)); }
  },
  octave(c, t, h, suit) {
    const ec = Math.exp(-h * 5) * Math.cos(h * 24), tire = h > 0.8 ? Math.sin(t * 7) : 0, px = tire * 1.6;   // Pépin tire à gauche, à droite, et rien ne vient
    c.save(); c.translate(px, 0); c.translate(0, 24); c.scale(1 + ec * 0.16, 1 - ec * 0.16); c.translate(0, -24); c.rotate(tire * 0.05); corps(c, suit);
    yeux(c, x => { dot(c, x, -8, 3.5, BL); dot(c, x + tire * 0.6, -9.6, 1.4, INK); }); trait(c, 1.8, BL, () => { c.moveTo(-1.4, -1.6); c.quadraticCurveTo(0, -3, 1.4, -1.6); c.quadraticCurveTo(3, -0.4, 4.4, -1.6); });
    const b = (i, l) => Math.sin(t * 3 + i) * l, bout = [[-43, 58], [-60, 72], [-66, 98], [40, 34], [58, 62], [68, 92]];   // un tentacule en travers de la visière
    pieuvre(c, -tire * 1.2, -26.5 - Math.abs(ec) * 3, -tire * 0.07, 0.34, { t, mood: h > 0.5 && Math.sin(t * 1.7) > 0.4 ? 'effort' : 'content', look: Math.sin(t * 1.3), arms: i => [bout[i][0] + b(i, 4), bout[i][1] + b(i * 2, 3)] });
    if (h > 0.8) { bras(c, -1, -15 + tire, -23, suit); bras(c, 1, 15 + tire, -23, suit); } else { bras(c, -1, -19, -3, suit); bras(c, 1, 19, -3, suit); }
    c.restore(); if (h < 0.4) for (const q of [-1, 1]) for (const k of [0, 1, 2]) { const l = 6 + h * 30; trait(c, 2.4 * (1 - h / 0.4), BL, () => { c.moveTo(q * (18 + l), -20 + k * 9); c.lineTo(q * (23 + l * 1.4), -23 + k * 11); }); }
  },
  bouquet(c, t, h, suit) {
    const rec = Math.sin(clamp(h / 0.6, 0, 1) * Math.PI), noir = '#3a2a55', brule = dark(suit, 0.34);
    for (let i = 0; i < 4; i++) { const u = (t * 0.45 + i / 4) % 1; if (h > 0.35) { c.globalAlpha = 0.5 * (1 - u); dot(c, -7 + i * 5 + Math.sin(u * 6 + i) * 3, -22 - u * 14, 3 + u * 5, '#b9b0d6'); } } c.globalAlpha = 1;
    c.save(); c.translate(-rec * 6, 0); c.rotate(-rec * 0.24); corps(c, brule); bras(c, -1, -17, 8, brule); bras(c, 1, 18, 3, brule);
    c.save(); c.translate(18, 3); for (const [q, a] of [[-1, -0.5], [0, 0.1], [1, 0.8]]) limb(c, 0, 0, q * 2, -7, Math.sin(a) * 13, -9 + Math.abs(a) * 5, 1.7, '#2c6b45'); plein(c, noir, () => { c.moveTo(-4, -4); c.lineTo(-1, -2); c.lineTo(1, -5); c.lineTo(4, -3); c.lineTo(2, 7); c.lineTo(-2, 7); }); dot(c, 0, 1, 3.8, BL); c.restore();
    c.save(); c.beginPath(); c.arc(0, -9, 14, 0, TAU); c.clip(); for (const [x, y, r] of [[13, -16, 7], [9, -22, 5], [14, -4, 4.4], [-13, -18, 4], [-15, -6, 3.6], [2, 5, 4]]) { dot(c, x, y, r + 2, '#a79fc0'); dot(c, x, y, r, noir); } visiere(c); c.restore(); for (const [x, a] of [[4, -0.3], [8.5, 0.1], [12, 0.6]]) plein(c, noir, () => { const y = -9 - Math.sqrt(196 - x * x) + 1.5; c.moveTo(x - 2.4, y + 1); c.lineTo(x + a * 9, y - 6.5); c.lineTo(x + 2.2, y + 1.6); });   // de la suie partout, sauf les yeux
    const cl = Math.sin(t * 2.6) > 0.9 ? 0.6 : 4; yeux(c, x => { plein(c, BL, () => c.ellipse(x, -9, 3.7, cl, 0, 0, TAU)); if (cl > 1) dot(c, x, -8.6, 1.3, INK); }); trait(c, 1.8, BL, () => { c.moveTo(-1.6, -2.4); c.lineTo(4.6, -2.4); });
    fleur(c, -6, -24.5, 2.9, '#ff5f8f', 0.4 + Math.sin(t * 2) * 0.15); c.restore();   // une seule fleur a survécu
    if (h < 0.3) { const k = h / 0.3, r = 12 + 26 * ease(k); c.globalAlpha = 1 - k; plein(c, '#ffc531', () => { for (let i = 0; i < 20; i++) { const a = i * TAU / 20, q = i % 2 ? r * 0.62 : r; c.lineTo(9 + Math.cos(a) * q, -8 + Math.sin(a) * q); } }); dot(c, 9, -8, r * 0.5, BL); c.globalAlpha = 1; }
    for (let i = 0; i < 24; i++) { const a = i * 2.39, v = 30 + i * 31 % 40, fin = 1.5 + i % 4 * 0.2, f = Math.min(1, h * 2.2); if (h < fin) { c.save(); c.globalAlpha = Math.min(1, (fin - h) * 3); c.translate(9 + Math.cos(a) * v * f * 1.2 + Math.sin(h * 5 + i) * 3, -8 + Math.sin(a) * v * f * 0.7 + 17 * h * h); c.rotate(a + h * 4); plein(c, ['#ff5f8f', '#ffc531', '#a98bff', BL][i % 4], () => c.ellipse(0, 0, 3, 1.7, 0, 0, TAU)); c.restore(); } } c.globalAlpha = 1;
  },
};
// Le bouquet ne frappe pas : Pépin l'attrape, le respire, et c'est là que ça tourne mal.
function respire(c, t, u, suit) {
  const k = ease(clamp((u - 0.42) / 0.5, 0, 1)), fin = clamp((u - 1.2) / 0.5, 0, 1); corps(c, suit); bras(c, -1, -17, 7, suit);
  if (fin > 0.3) yeux(c, x => { dot(c, x, -9, 3.6, BL); dot(c, x + 1, -8.4, 1.2, INK); }); else { yeux(c, x => trait(c, 2.2, BL, () => c.arc(x, -8, 2.6, Math.PI, TAU))); trait(c, 1.8, BL, () => c.arc(1.6, -5, 3, 0.2, Math.PI - 0.2)); }
  gerbe(c, lerp(20, 15, k), lerp(-3, -5, k) + Math.sin(u * 9) * 0.6, lerp(0.3, -0.35, k), 1 + fin * 0.25, t, fin); bras(c, 1, lerp(20, 16, k), lerp(4, 5, k), suit);
  if (fin < 0.3) for (let i = 0; i < 3; i++) { const v = (u - 0.6 - i * 0.16) / 0.7; if (v > 0 && v < 1) { c.globalAlpha = 1 - v; coeur(c, -4 - i * 7, -23 - v * 10, 2.6, '#ff5f8f'); } } c.globalAlpha = 1;
}
// Toute la scène. id : la grimace d'avant, quoi : le projectile, u : secondes depuis le lancer.
export function frappe(c, quoi, id, t, u, suit) {
  if (!APRES[quoi]) quoi = 'tarte'; const h = u - CHOC[quoi], k = clamp(u / (quoi === 'bouquet' ? 0.42 : CHOC[quoi]), 0, 1), arc = Math.sin(k * Math.PI) * 14;
  c.save(); if (quoi === 'octave') { const z = lerp(1, 0.8, ease(k)); c.translate(0, 24); c.scale(z, z); c.translate(0, -24); }   // on recule un peu : à deux, ils sont hauts
  if (h >= 0) APRES[quoi](c, t, h, suit);
  else if (quoi === 'bouquet' && k >= 1) respire(c, t, u, suit);
  else {
    grimace(c, id, t, suit);
    if (quoi === 'tarte') moule(c, lerp(-70, -13, k), lerp(8, -9, k) - arc, lerp(-0.6, Math.PI / 2, k), 1.15); else if (quoi === 'ballon') baudruche(c, lerp(-70, -17, k), lerp(8, -10, k) - arc, lerp(0.3, 1.5, k), 1.1, t);
    else if (quoi === 'octave') pieuvre(c, lerp(-14, 0, k), lerp(-92, -27, k * k), lerp(-0.8, 0, k), 0.34, { t: t * 4, mood: 'content' }); else gerbe(c, lerp(70, 20, k), lerp(6, -3, k) - arc, lerp(2.4, 0.3, k), 1, t);
  }
  c.restore();
}

// Chaque joueur garde sa couleur, tirée de son nom.
const COMBIS = ['#ff7a1a', '#ffb52e', '#12a594', '#2f8fe0', '#8a5cf0', '#e85aa0'];
export const combi = name => COMBIS[[...name].reduce((h, q) => (h * 31 + q.codePointAt(0)) >>> 0, 7) % COMBIS.length];
