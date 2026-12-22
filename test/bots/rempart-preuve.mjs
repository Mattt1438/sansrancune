// node test/bots/rempart-preuve.mjs [jours] : chaque tableau est faisable, ne rien faire échoue, la bulle ne suffit pas,
// l'indice recopié à 10 px près réussit au moins 95 fois sur 100, un même dessin collé à Pépin ne règle pas plus de trois gabarits, le repère d'or est à la portée de la solution montrée,
// et la physique tient : pas de traversée du décor, pas de tremblement au repos. Puis les gestes : bloqué, trop court, effacé, clavier.
import assert from 'node:assert/strict';
import { journee, epreuve, dessine, sdf, gain, create } from '../../public/games/rempart.js';
import { rng, Fx } from '../../public/core.js';
import { seedOf, numDay, dayNum } from '../../public/games/index.js';
const N = +(process.argv[2] || 60), T = {}; let creux = 0, trem = 0, tremNom = '';
const CHAPEAUX = [[[-45, 2], [-8, -50], [30, 2]], [[-14, 25], [-34, -46], [20, -56]], [[-36, -6], [0, -48], [36, -6]], [[-44, 0], [-8, -48], [28, 0]], [[-44, 30], [-38, -62], [38, -62], [44, 30]]];   // le dernier : une arche collée à Pépin
const AUTOUR = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4) * 10, Math.sin(i * Math.PI / 4) * 10]);   // l'indice recopié par une main à 10 px près
const essai = (tab, geste, mesure) => {
  const s = epreuve(tab, geste && dessine(tab, geste)); while (s.etat === 'cours') { s.pas(1 / 120); if (mesure && s.trait) for (let i = 0; i < s.trait.p.length; i += 2) for (const q of tab.terr) { const d = sdf(q, s.trait.p[i], s.trait.p[i + 1]).d - 5; if (d < creux) creux = d; } }
  return s;
};
for (let d = 0; d < N; d++) for (const tab of journee(rng(seedOf(numDay(dayNum(20261221) + d))))) {
  const t = T[tab.nom] ||= { sol: 0, rien: 0, main: 0, bulle: 0, toit: 0, n: 0, or: 1e9, chap: CHAPEAUX.map(() => 0) }, p = tab.pep[0], s = essai(tab, tab.sol, true); t.n++; t.sol += s.etat === 'ok'; t.or = Math.min(t.or, gain(tab, dessine(tab, tab.sol).L, 0, 0)); if (s.etat !== 'ok') console.log('échec', tab.nom, 'jour', d, s.cause);
  if (tab.nom === 'chute' && s.etat === 'ok') { let v = 0; for (let i = 0; i < 60; i++) s.pas(1 / 120); for (let i = 0; i < 120; i++) { s.pas(1 / 120); v = Math.max(v, Math.hypot(s.trait.vx, s.trait.vy) + Math.abs(s.trait.w) * 60); } if (v > trem) { trem = v; tremNom = tab.nom + ' ' + d; } }
  if (d < 12) { t.m = (t.m || 0) + 1; const m = tab.mir ? -1 : 1; CHAPEAUX.forEach((f, i) => { t.chap[i] += essai(tab, f.map(([x, y]) => [p.x + x * m, p.y + y])).etat === 'ok'; }); t.rien += essai(tab, null).etat === 'ok'; for (const [a, b] of AUTOUR) t.main += essai(tab, tab.sol.map(([x, y]) => [x + a, y + b])).etat === 'ok'; t.bulle += essai(tab, Array.from({ length: 15 }, (_, i) => [p.x + Math.sin(i / 14 * 6.3) * 34, p.y + Math.cos(i / 14 * 6.3) * 36])).etat === 'ok'; t.toit += essai(tab, [[p.x - 50, p.y - 50], [p.x + 50, p.y - 50]]).etat === 'ok'; }
}
for (const [n, t] of Object.entries(T)) console.log(n.padEnd(11), 'solution', t.sol + '/' + t.n, '| à 10 px', Math.round(t.main / t.m / 8 * 100) + ' %', '| rien', t.rien, '| bulle', t.bulle, '| toit', t.toit, '| chapeaux', t.chap.join(' '), 'sur', t.m, '| solution', t.or, 'sur 300');
console.log('enfoncement le plus profond', creux.toFixed(2), 'px | vitesse au repos', trem.toFixed(2), 'px/s', tremNom);
const l = Object.values(T), part = k => l.reduce((a, t) => a + t[k], 0) / l.reduce((a, t) => a + t.m, 0);
assert.ok(l.every(t => t.sol === t.n), 'chaque tableau a une solution connue'); assert.equal(part('rien'), 0); for (const [n, t] of Object.entries(T)) assert.ok(t.main >= t.m * 8 * 0.95, `${n} : l'indice à 10 px près`); assert.ok(part('bulle') < 0.35, `la bulle résout ${(part('bulle') * 100).toFixed(0)} %`); assert.ok(part('toit') < 0.35); assert.ok(l.every(t => t.or >= 270), 'la solution montrée atteint le repère'); CHAPEAUX.forEach((_, i) => assert.ok(l.filter(t => t.chap[i] > t.m / 4).length <= 3, 'chapeau ' + i)); assert.ok(creux > -3); assert.ok(trem < 3);

// Les gestes, dans la vraie partie.
const muet = new Proxy({}, { get: () => () => {} }), jeu = () => { const o = { sc: 0, fin: 0 }, G = create({ rng: rng(5), fx: new Fx(), snd: muet, vib() {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, score(n) { o.sc = n; }, side() {}, end(d) { o.fin = d; } }); return Object.assign(o, { G, g: G.g, av(s) { for (let i = 0; i < s * 120; i++) G.update(1 / 120); } }); };
const vide = (o, quoi) => { assert.equal(o.g.phase, 'trace', quoi); assert.equal(o.g.essai, 0, quoi); assert.equal(o.g.pts, null, quoi); };
{ const o = jeu(); o.G.down(200, 300); o.G.move(228, 300); o.G.up(228, 300); vide(o, 'trop court'); }
{ const o = jeu(); o.G.down(200, 300); o.G.move(300, 300); o.G.move(300, 120); o.G.up(300, 120); vide(o, 'effacé'); }
{ const o = jeu(); o.G.down(200, 300); o.G.move(300, 300); o.G.cancel(); vide(o, 'repris par le téléphone'); }
{ const o = jeu(), [a, b] = o.g.tab.sol; o.G.down(...a); o.G.move(...b); o.G.up(...b); assert.equal(o.g.phase, 'sim'); while (o.g.phase === 'sim') o.av(0.05); assert.equal(o.g.phase, 'gagne'); o.av(0.15); o.G.down(200, 300); o.G.up(200, 300); o.av(0.05); assert.equal(o.g.i, 1, 'toucher pendant la joie passe à la suite'); assert.equal(o.sc, o.g.score); }
{ const o = jeu(), [a, b] = o.g.tab.sol; let v = null; const va = ([x, y]) => { v = [200, 432]; o.G.down(...v); const c = cur; v = [200 + x - c[0], 432 + y - c[1]]; o.G.move(...v); o.G.up(...v); cur = [x, y]; }; let cur = [200, 330]; va(a); assert.equal(o.G.key(' '), true); va(b); assert.ok(o.g.pts.L > 80); o.G.key(' '); assert.equal(o.g.phase, 'sim', 'clavier'); }
{ const joue = tenu => { const o = jeu(), [a, b] = o.g.tab.sol; o.G.down(...a); o.G.move(...b); o.G.up(...b); let n = 0; if (tenu) o.G.down(300, 500); while (o.g.phase === 'sim') { o.G.update(1 / 120); n++; } while (o.g.phase !== 'trace') o.G.update(1 / 120); if (tenu) { o.G.move(200, 300); o.G.up(200, 300); vide(o, 'le doigt qui accélérait ne trace pas'); } return [n, o.g.score, o.g.t]; }, [n, s, t] = joue(false), [n2, s2, t2] = joue(true); assert.ok(n2 < n * 0.52, 'doigt posé : deux fois plus vite'); assert.equal(s, s2); assert.ok(Math.abs(t - t2) < 0.02, 'sans avantage au chrono'); }
console.log('gestes : ok');
