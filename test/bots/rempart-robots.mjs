// node test/bots/rempart-robots.mjs [jours] [parties] [robots] : joue sans écran et affiche le tableau.
import { create, epreuve, dessine, longueur } from '../../public/games/rempart.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { joue } from './rempart.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, bot, o = {}, lag = 0) {
  const fx = new Fx(), mem = { o }, q = [], act = {}; let sc = 0, over = 0, time = 0;
  const t0 = performance.now(), game = create({ rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.rempart.pal, view, score(n) { sc = Math.round(n); }, side() {}, end(d) { over ||= d; } }), cr = performance.now() - t0;
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a);
  for (let i = 0; i < 100 * 20 && !over; i++) { bot(game, i / 20, act, mem); for (let k = 0; k < 6 && !over; k++) { while (q.length && q[0][0] <= time) { const [, f, a] = q.shift(); game[f](...a); } game.update(1 / 120); time += 1 / 120; } }
  return { sc, time, cr, over, g: game.g };
}
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1], tient = (tab, c) => { const p = dessine(tab, c); if (p.L < 34) return 0; const s = epreuve(tab, p); while (s.etat === 'cours') s.pas(1 / 120); return s.etat === 'ok' ? p.L : 0; };
const cache = new Map();                                // l'as raccourcit la bonne idée tant qu'elle tient avec une main qui tremble
export function court(tab, essais = 24) {
  const k = tab.nom + JSON.stringify(tab.sol) + essais; if (cache.has(k)) return cache.get(k); const r = rng(99); let best = tab.sol, L = longueur(dessine(tab, best));
  for (let i = 0; i < essais; i++) { const z = r.range(0.75, 1), m = best.reduce((a, b) => [a[0] + b[0] / best.length, a[1] + b[1] / best.length], [0, 0]), dx = r.range(-14, 14), dy = r.range(-14, 14), c = best.map(([x, y]) => [m[0] + (x - m[0]) * z + dx + r.range(-6, 6), m[1] + (y - m[1]) * z + dy + r.range(-6, 6)]), l = tient(tab, c); if (l && l < L && [0, 1, 2, 3].every(() => tient(tab, c.map(([x, y]) => [x + r.range(-6, 6), y + r.range(-6, 6)])))) { best = c; L = l; } }
  cache.set(k, best); return best;
}
const ligne = f => g => f(g.tab.pep[0]), toit = p => [[p.x - 55, p.y - 52], [p.x + 55, p.y - 52]], cloche = p => [[p.x - 48, p.y + 18], [p.x - 36, p.y - 42], [p.x + 36, p.y - 42], [p.x + 48, p.y + 18]], bulle = p => Array.from({ length: 15 }, (_, i) => [p.x + Math.sin(i / 14 * 6.3) * 34, p.y + Math.cos(i / 14 * 6.3) * 36]);
// Le même dessin partout autour de Pépin, en miroir avec le tableau. `sauf` : jouer comme le bon là où ce dessin ne vaut rien.
const colle = f => g => { const p = g.tab.pep[0], m = g.tab.mir ? -1 : 1; return f.map(([x, y]) => [p.x + x * m, p.y + y]); }, CHAPEAU = [[-45, 2], [-8, -50], [30, 2]], CANNE = [[-14, 25], [-34, -46], [20, -56]], ARCHE = [[-44, 30], [-39, -58], [37, -56], [44, 32]];
const ouvert = f => g => ['averse', 'pente', 'abeilles', 'bourrasque', 'perchoir', 'duel'].includes(g.tab.nom) ? colle(f)(g) : null;
const seul = (plan, o = {}) => joue({ pense: 1.4, main: 4, vite: 420, ...o, plan });
export const ROBOTS = {
  hasard: [seul((g, m) => { const h = () => (m.s = m.s * 16807 % 2147483647) / 2147483647, p = g.tab.pep[0]; return Array.from({ length: 3 }, () => [p.x + h() * 260 - 130, p.y + h() * 220 - 160]); })],
  nul: [joue({ pense: 2.8, main: 15, idee: 0.25, vite: 260, large: 1.3 })], moyen: [joue({ pense: 2.4, main: 10, idee: 0.62, vite: 320, large: 1.2 })], bon: [joue({})], bon80: [joue({}), 0.08], as: [joue({ pense: 0.9, main: 2.5, idee: 1, vite: 620, plan: g => court(g.tab) })],
  toit: [seul(ligne(toit))], cloche: [seul(ligne(cloche))], bulle: [seul(ligne(bulle))], pointe: [seul(ligne(p => [[p.x - 14, p.y - 40], [p.x + 14, p.y - 40]]))],
  chapeau: [seul(colle(CHAPEAU))], canne: [seul(colle(CANNE))], arche: [seul(colle(ARCHE))], chapeauBon: [joue({ plan: ouvert(CHAPEAU), large: 1 })], archeBon: [joue({ plan: ouvert(ARCHE), large: 1 })],
  presse: [joue({ pense: 0, main: 12, idee: 0, vite: 4000 })], inactif: [() => {}], tenu: [({ g }, t, act) => { if (t === 0) act.down(100, 300); else act.move(100 + t * 37 % 200, 300); }], martele: [(_, t, act) => { act.down(200, 400); act.up(200, 400); }],
};
// Rejoue la même journée : garde le meilleur trait de chaque tableau et tente un peu plus court à chaque essai.
function memoire(day, essais) {
  const su = {}, r = rng(day), out = []; let cur = {}, e = 0;
  const bot = joue({ pense: 1.3, main: 1.5, idee: 1, large: 1, plan: g => { const b = su[g.i], base = b?.c || g.tab.sol, m = base.reduce((a, q) => [a[0] + q[0] / base.length, a[1] + q[1] / base.length], [0, 0]), ose = b && !g.essai && g.i % 4 === e % 4, z = ose ? r.range(0.8, 1) : 1, dx = ose ? r.range(-8, 8) : 0; return cur[g.i] = base.map(([x, y]) => [m[0] + (x - m[0]) * z + dx, m[1] + (y - m[1]) * z]); } });
  for (; e < essais; e++) { let vu = -1; cur = {}; const p = partie(day, (G, t, act, mem) => { const g = G.g; if (g.phase === 'gagne' && vu !== g.i) { vu = g.i; if (!su[g.i] || g.L < su[g.i].L) su[g.i] = { c: cur[g.i], L: g.L }; } bot(G, t, act, mem); }, { seed: 50 + e }); out.push(p.sc); }
  return out;
}
if (process.argv[1] === import.meta.filename && process.argv[4] === 'memoire') { for (let d = 0; d < +process.argv[2]; d++) { let best = 0; console.log('mémoire, jour', d, ':', memoire(numDay(dayNum(20261221) + d), +process.argv[3]).map(s => best = Math.max(best, s)).join(' ')); } }
else if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), Q = +(process.argv[3] || 3), choix = process.argv[4]?.split(',');
  for (const [k, [bot, lag]] of Object.entries(ROBOTS)) {
    if (choix && !choix.includes(k)) continue; const J = [], P = [], noms = {};
    for (let d = 0; d < N; d++) { const l = Array.from({ length: Q }, (_, q) => partie(numDay(dayNum(20261221) + d), bot, { seed: 7 + q * 1013 + d * 31 }, lag)); P.push(...l); J.push(med(l.map(r => r.sc))); }
    const v = f => P.map(f), m = J.reduce((a, b) => a + b) / N, sd = Math.sqrt(J.reduce((a, b) => a + (b - m) ** 2, 0) / N);
    for (const { g } of P) g.bilan.forEach((b, i) => { const n = noms[g.tabs[i].nom] ||= [0, 0]; n[0] += b >= 2; n[1]++; });
    console.log(k.padEnd(8), 'médiane', String(med(v(r => r.sc))).padStart(5), '|', Math.min(...v(r => r.sc)), 'à', Math.max(...v(r => r.sc)), '| durée', med(v(r => r.time)).toFixed(0), 'max', Math.max(...v(r => r.time + r.over)).toFixed(0), '| sauvés', med(v(r => r.g.sauves)), '| jours', m ? (sd / m * 100).toFixed(0) + ' %' : '-', '| create', Math.max(...v(r => r.cr)).toFixed(1), '|', P.every(r => r.over) ? '' : 'SANS FIN', Object.entries(noms).map(([n, [a, b]]) => n + ' ' + Math.round(a / b * 100)).join(' '));
  }
}
