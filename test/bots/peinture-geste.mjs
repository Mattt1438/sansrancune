// node test/bots/peinture-geste.mjs : le doigt. Premier toucher, mémoire d'un coup, mur sans pénalité, glissé courbe, virage sans lever, pause. Puis la fin du chrono, l'aide et les couleurs.
import assert from 'node:assert/strict';
import { create, play, PAINT } from '../../public/games/peinture.js';
import { Fx } from '../../public/core.js';
import { glisse, graph, solve } from './peinture.mjs';
const muet = new Proxy({}, { get: () => () => {} }), neuf = (n = 0) => create({ seed: 5 + n * 7919, base: 5, n, fx: new Fx(), snd: muet, vib() {}, pal: { bg: '#ffffff' }, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, score() {}, side() {}, end() {} });
const libre = g => [0, 1, 2, 3].filter(d => play(g.B, g.S, d)), V = [[1, 0], [0, 1], [-1, 0], [0, -1]], calme = G => { for (let i = 0; i < 90; i++) G.update(1 / 120); };
for (let n = 0; n < 24; n++) {
  let G = neuf(n), g = G.g; const d = libre(g)[0], mur = [0, 1, 2, 3].find(d => !play(g.B, g.S, d));
  assert.ok(libre(g).some(d => d % 2 === 0), 'la main de départ montre un glissé possible');
  if (mur !== undefined) { glisse(G, mur); assert.equal(g.strokes, 0, 'un mur ne coûte rien'); }
  glisse(G, d); assert.equal(g.strokes, 1, 'premier toucher, sans update'); assert.ok(g.mv);
  const r = play(g.B, g.S, d), e = [0, 1, 2, 3].find(d => play(g.B, r.S, d)); glisse(G, e); assert.equal(g.strokes, 1); assert.equal(g.q, e, 'coup gardé en mémoire'); calme(G); assert.equal(g.strokes, 2, 'puis joué');
  // Glissé long et courbe (25° de dérive, doigt tremblant) : un seul coup.
  G = neuf(n); g = G.g; let x = 200, y = 600; G.down(x, y); for (let i = 0; i < 30; i++) { const a = d * Math.PI / 2 + i / 30 * 0.44; x += Math.cos(a) * 6 + (i % 3 - 1); y += Math.sin(a) * 6 + (i % 2 - 0.5); G.move(x, y); } G.up(x, y); assert.equal(g.strokes, 1); assert.equal(g.q, -1, 'glissé courbe');
  // Virage franc sans lever le doigt : deux coups.
  G = neuf(n); g = G.g; x = 200; y = 600; G.down(x, y); for (const k of [d, e]) for (let i = 0; i < 12; i++) { x += V[k][0] * 5; y += V[k][1] * 5; G.move(x, y); } calme(G); if (e !== d) assert.equal(g.strokes, 2, 'virage');
  G = neuf(n); G.down(200, 600); G.cancel(); G.move(300, 600); assert.equal(G.g.strokes, 0, 'pause : rien ne part');
}
// Le chrono n'arrête jamais une boule en route : le dernier coup compte, et la partie finit quand même.
for (let n = 0; n < 24; n++) for (const gagne of [true, false]) {
  let G = neuf(n), g = G.g; const { path } = solve(graph(play, g.B, g.S), g.I.opt); for (const d of gagne ? path.slice(0, -1) : []) { glisse(G, d); calme(G); }
  g.left = 0.01; glisse(G, path[gagne ? path.length - 1 : 0]); glisse(G, 0); G.update(1 / 60); assert.ok(g.mv || g.done, 'le coup lancé continue'); for (let i = 0; i < 360; i++) G.update(1 / 120);
  assert.ok(g.over && !g.mv, 'fin'); assert.equal(g.done, +gagne, 'dernier coup compté'); assert.equal(g.rest, gagne ? 0 : g.B.floor.filter(c => !g.I.paint[c]).length, 'reste juste');
}
// L'aide ne parle jamais tant que le parfait est possible.
{ const G = neuf(), g = G.g; for (let i = 0; i < 120 * 30; i++) G.update(1 / 120); assert.equal(g.help, -1, 'pas de conseil avant le premier coup'); }
// La peinture se détache des murs et de l'autre boule (écart Lab).
const lab = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), q = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, X = q((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), Y = q(0.2126 * r + 0.7152 * g + 0.0722 * b), Z = q((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; }, ecart = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
for (const p of PAINT) { assert.ok(ecart(p[0], p[2]) >= 39); const l = PAINT.filter(q => q !== p && !q[3].includes(p[2]) && !q[3].includes(p[0])); assert.ok(l.length > 1); for (const q of l) assert.ok(ecart(q[0], p[2]) >= 39 && ecart(q[0], p[0]) >= 39, `${q[0]} près de ${p[2]} ou ${p[0]}`); }
console.log('geste, chrono, aide, couleurs : tout passe');
