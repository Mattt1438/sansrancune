// Narguer : les grimaces de Pépin et la tarte à la crème. Même repère que pepin() : casque centré en (0,-9), pieds vers y = 24.
import { TAU, clamp, lerp, ease, back, light, dark } from './core.js';
import { dot, limb } from './perso.js';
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

// La tarte, vue de profil puis écrasée. u : secondes depuis le lancer.
export const VOL = 0.42;
function moule(c, x, y, a, s = 1, vide = false) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); if (vide) { for (const [x, r] of [[-9, 3], [-3, 2], [6, 3.4]]) dot(c, x, -1.5, r, '#fff6e2'); } else { plein(c, '#fff6e2', () => { c.moveTo(-13, 0); c.bezierCurveTo(-13, -7, -8, -6, -7, -9); c.bezierCurveTo(-3, -9, -3, -14, 0, -15); c.bezierCurveTo(3, -14, 3, -9, 7, -9); c.bezierCurveTo(8, -6, 13, -7, 13, 0); }); dot(c, 0, -15.5, 2.6, '#e33a52'); } plein(c, '#e39a45', () => c.roundRect(-15, -1.5, 30, 4, 2)); plein(c, '#b9c3e6', () => { c.moveTo(-13, 2); c.lineTo(13, 2); c.lineTo(9.5, 8); c.lineTo(-9.5, 8); }); c.restore(); }
export function entarte(c, id, t, u, suit) {
  const avant = () => grimace(c, id, t, suit);
  const h = u - VOL;
  if (h < 0) { avant(); const k = u / VOL; return moule(c, lerp(-70, -13, k), lerp(8, -9, k) - Math.sin(k * Math.PI) * 14, lerp(-0.6, Math.PI / 2, k), 1.15); }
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
}

// Chaque joueur garde sa couleur, tirée de son nom.
const COMBIS = ['#ff7a1a', '#ffb52e', '#12a594', '#2f8fe0', '#8a5cf0', '#e85aa0'];
export const combi = name => COMBIS[[...name].reduce((h, q) => (h * 31 + q.codePointAt(0)) >>> 0, 7) % COMBIS.length];
