// Outils partagés par tous les mini-jeux : hasard, couleurs, son, effets, volumes.
export const W = 400, H = 720;           // terrain virtuel, identique sur tous les écrans (équité)
export const STEP = 1 / 120;             // pas de simulation fixe : même jeu à 60, 90 ou 120 Hz
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => 1 - (1 - t) ** 3;
export const back = t => Math.max(0, 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);   // jamais négatif : sert de rayon
export const nf = n => Math.round(n).toLocaleString('fr-CA');

export function rng(a) {
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = l => l[Math.floor(r() * l.length)];
  r.shuffle = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return r;
}

/* ---------- Couleurs ---------- */
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const memo = new Map();
export function mix(a, b, t) {
  const k = a + b + t; let v = memo.get(k);
  if (!v) { const x = rgb(a), y = rgb(b); v = '#' + x.map((c, i) => Math.round(lerp(c, y[i], t)).toString(16).padStart(2, '0')).join(''); if (memo.size > 4000) memo.clear(); memo.set(k, v); }
  return v;
}
export const light = (h, t) => mix(h, '#ffffff', t);
export const dark = (h, t) => mix(h, '#140a2e', t);   // les ombres tirent vers l'encre, jamais vers le gris

/* ---------- Son (synthétisé, aucun fichier) ---------- */
const PENTA = [0, 2, 4, 7, 9];
export const Snd = {
  ac: null, out: null, nb: null, muted: false, last: {}, dort: false, fin: 0,   // fin : quand le dernier son se termine
  ensure() {
    try {
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        this.ac = new AC(); this.out = this.ac.createGain(); this.out.gain.value = 0.6;
        const comp = this.ac.createDynamicsCompressor(); this.out.connect(comp); comp.connect(this.ac.destination);
      }
      this.fin = Math.max(this.fin, this.ac.currentTime);
      if (!this.muted && (this.dort || this.ac.state !== 'running')) { this.dort = false; this.ac.resume().catch(() => {}); }  // iOS : « interrupted » après un appel
    } catch (e) { this.ac = null; }
  },
  // `dort` et non `state` : l'état change en différé, et un réveil juste après la mise en veille serait perdu.
  sleep() { if (this.ac && !this.dort) { this.dort = true; this.ac.suspend().catch(() => {}); } },
  rest() { if (this.ac && !this.dort && this.ac.currentTime > this.fin + 3) this.sleep(); },   // hors partie : le moteur audio use la batterie même en silence
  ok(k, ms) { const n = performance.now(); if (n - (this.last[k] || -1e9) < ms) return false; this.last[k] = n; return true; },
  tone(f, d, { type = 'sine', v = 0.12, to = 0, at = 0 } = {}) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime + at, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + 0.03); this.fin = Math.max(this.fin, t + d);
  },
  noise(d, { v = 0.08, f = 1200, to = 0, q = 0.9, at = 0 } = {}) {
    if (!this.ac || this.muted) return;
    const ac = this.ac;
    if (!this.nb) { const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; this.nb = b; }
    const t = ac.currentTime + at, s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.nb; s.loop = true; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f, t); if (to) bp.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(bp); bp.connect(g); g.connect(this.out); s.start(t); s.stop(t + d + 0.03); this.fin = Math.max(this.fin, t + d);
  },
  // Note `n` d'une gamme pentatonique : les enchaînements montent et sonnent toujours juste.
  note(n, o = {}) { n = Math.max(0, n | 0); this.tone(262 * 2 ** ((PENTA[n % 5] + 12 * Math.floor(n / 5)) / 12), o.d || 0.22, { type: 'triangle', v: 0.13, ...o }); },
  pop(n = 0) { if (this.ok('pop', 28)) { const f = 300 * 2 ** (Math.min(n, 26) / 13); this.tone(f, 0.09, { v: 0.16, to: f * 1.9 }); } },
  tap() { this.tone(520, 0.06, { type: 'triangle', v: 0.09, to: 760 }); },
  thud(v = 0.3) { if (this.ok('thud', 50)) { this.tone(150, 0.22, { v, to: 46 }); this.noise(0.12, { v: v * 0.35, f: 420 }); } },
  bad() { this.tone(240, 0.28, { type: 'sawtooth', v: 0.07, to: 90 }); this.noise(0.16, { v: 0.07, f: 500 }); },
  good() { [0, 2, 4].forEach((n, i) => this.note(n + 5, { at: i * 0.055 })); },
  win() { [0, 2, 3, 5, 7, 10].forEach((n, i) => this.note(n + 2, { at: i * 0.075, d: 0.5, v: 0.11 })); },
};
export const vib = p => { try { if (!Snd.muted) navigator.vibrate?.(p); } catch (e) {} };

/* ---------- Effets ---------- */
const REDUCED = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
export const FONT = 'Unbounded, Manrope, sans-serif';
export class Fx {
  constructor() { this.p = []; this.sh = 0; this.hold = 0; }
  burst(x, y, col, n = 10, { sp = 160, r = 4, g = 320, life = 0.55, up = 0 } = {}) {
    if (REDUCED) n = Math.ceil(n / 3);
    if (this.p.length > 420) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = sp * (0.35 + Math.random() * 0.65);
      this.p.push({ k: 0, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, g, r: r * (0.5 + Math.random() * 0.7), col: Array.isArray(col) ? col[i % col.length] : col, t: 0, life: life * (0.6 + Math.random() * 0.5) });
    }
  }
  ring(x, y, col, r0, r1, life = 0.4, w = 6) { this.p.push({ k: 1, x, y, col, r0, r1, w, t: 0, life }); }
  text(x, y, s, col = '#ffffff', size = 20, life = 0.9) { this.p.push({ k: 2, x, y, s: String(s), col, size, t: 0, life }); }
  shift(dx, dy) { for (const q of this.p) { q.x += dx; q.y += dy; } }   // jeux à caméra mobile
  shake(a) { if (!REDUCED) this.sh = Math.max(this.sh, a); }
  freeze(s) { if (!REDUCED) this.hold = Math.max(this.hold, s); }
  update(dt) {
    this.sh = this.sh > 0.2 ? this.sh * Math.exp(-dt * 9) : 0;
    let j = 0;
    for (const q of this.p) { q.t += dt; if (q.t >= q.life) continue; if (q.k === 0) { q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; } this.p[j++] = q; }
    this.p.length = j;
  }
  draw(c) {
    for (const q of this.p) {
      const u = q.t / q.life;
      if (q.k === 0) { c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, Math.max(0, q.r * (1 - u * u)), 0, TAU); c.fill(); }
      else if (q.k === 1) { c.strokeStyle = q.col; c.globalAlpha = 1 - u; c.lineWidth = q.w * (1 - u) + 0.5; c.beginPath(); c.arc(q.x, q.y, lerp(q.r0, q.r1, ease(u)), 0, TAU); c.stroke(); c.globalAlpha = 1; }
      else { const s = u < 0.2 ? back(u / 0.2) : 1; c.globalAlpha = u > 0.65 ? (1 - u) / 0.35 : 1; label(c, q.s, q.x, q.y - 34 * ease(u), q.size * s, q.col); c.globalAlpha = 1; }
    }
  }
}
// Texte de jeu : gros, centré, cerné d'encre pour rester lisible sur n'importe quel décor.
export function label(c, s, x, y, size, col = '#ffffff', edge = '#1b1035') {
  c.font = `700 ${Math.max(1, size)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  if (edge) { c.lineJoin = 'round'; c.lineWidth = size * 0.26; c.strokeStyle = edge; c.strokeText(s, x, y); }
  c.fillStyle = col; c.fillText(s, x, y);
}

/* ---------- Volumes « jouet » en vue oblique : base au sol en (x, y), hauteur h vers le haut ---------- */
export const K = 0.68;                   // écrasement vertical du sol
export function shadow(c, x, y, rx, ry = rx * K) { c.fillStyle = 'rgba(20,10,46,.2)'; c.beginPath(); c.ellipse(x + rx * 0.22, y + ry * 0.2, rx * 1.08, ry * 1.08, 0, 0, TAU); c.fill(); }
export function box(c, x, y, w, d, h, col, r = 3) {
  d *= K; const l = x - w / 2, t = y - d / 2 - h;
  c.fillStyle = dark(col, 0.3); c.beginPath(); c.roundRect(l, t, w, d + h, r); c.fill();
  c.fillStyle = light(col, 0.12); c.beginPath(); c.roundRect(l, t, w, d, r); c.fill();
}
export function cyl(c, x, y, r, h, col, r2 = r) {
  const k = K;
  c.fillStyle = dark(col, 0.28); c.beginPath(); c.ellipse(x, y, r, r * k, 0, 0, Math.PI); c.lineTo(x - r2, y - h); c.ellipse(x, y - h, r2, r2 * k, 0, Math.PI, TAU); c.closePath(); c.fill();
  c.fillStyle = dark(col, 0.08); c.beginPath(); c.moveTo(x - r, y); c.ellipse(x, y, r, r * k, 0, Math.PI, 1.75, true); c.lineTo(x - r2 * 0.18, y - h); c.lineTo(x - r2, y - h); c.closePath(); c.fill();
  c.fillStyle = light(col, 0.16); c.beginPath(); c.ellipse(x, y - h, r2, r2 * k, 0, 0, TAU); c.fill();
}
export function dome(c, x, y, r, col, h = r * 0.95) {
  c.fillStyle = dark(col, 0.24); c.beginPath(); c.ellipse(x, y, r, r * K, 0, 0, Math.PI); c.ellipse(x, y, r, h, 0, Math.PI, TAU); c.fill();
  c.save(); c.clip();
  c.fillStyle = col; c.beginPath(); c.ellipse(x - r * 0.2, y - h * 0.22, r * 0.94, h * 0.98, 0, 0, TAU); c.fill();
  c.fillStyle = light(col, 0.42); c.beginPath(); c.ellipse(x - r * 0.38, y - h * 0.55, r * 0.26, h * 0.17, -0.5, 0, TAU); c.fill();
  c.restore();
}
export function sprite(size, draw) {     // carré size×size en unités virtuelles, rendu à 3× et réutilisé
  const s = document.createElement('canvas'); s.width = s.height = size * 3;
  const c = s.getContext('2d'); c.scale(3, 3); draw(c, size / 2); return s;
}

/* ---------- Bruit fractal (texture des planètes) ---------- */
const NOISE = (() => { const r = rng(1337), a = new Float32Array(4096); for (let i = 0; i < 4096; i++) a[i] = r(); return a; })();
export function fbm(x, y, oct, per, ox) { // périodique en x (`per` cases)
  let v = 0, amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const p = per << o, xa = (x0 % p + ox + o * 17) & 63, xb = ((x0 + 1) % p + ox + o * 17) & 63, ya = (y0 & 63) << 6, yb = ((y0 + 1) & 63) << 6;
    const a = NOISE[ya | xa], b = NOISE[ya | xb], d = NOISE[yb | xa], e = NOISE[yb | xb];
    v += amp * (a + (b - a) * sx + (d - a + (a - b - d + e) * sx) * sy); tot += amp; amp *= 0.5; x *= 2; y *= 2;
  }
  return v / tot;
}
