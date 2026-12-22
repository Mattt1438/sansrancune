// node test/bots/soute-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau, vérifie les règles.
import assert from 'node:assert/strict';
import { create } from '../../public/games/soute.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import bon, { joue } from './soute.mjs';
import moyen from './soute-moyen.mjs';
import nul from './soute-nul.mjs';
import as from './soute-as.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, n, bot, { lag = 0, freq = 20, s = 1 } = {}) {
  const fx = new Fx(), mem = { s: s * 7919 + n * 31 + day }, q = [], seed = seedOf(day) + n * 7919 >>> 0; let sc = 0, over = 0, time = 0, fige = -1, haut = 0; const t0 = performance.now();
  const game = create({ seed, rng: rng(seed), fx, snd: muet, vib() {}, pal: GAMES.soute.pal, view, score(v) { sc = v; assert.ok(Number.isInteger(v), 'score entier'); }, side() {}, end(d) { if (!over) { over = d; fige = sc; } } }), cr = performance.now() - t0, g = game.g;
  const lisse = new Set();
  const act = Object.fromEntries(['down', 'move', 'up'].map(k => [k, (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a)])); const t1 = performance.now(); let k = 0;
  while (!over && time < 200) { if (k++ % (120 / freq) === 0) bot(game, time, act, mem); while (q.length && q[0][0] <= time) { const [, m, a] = q.shift(); game[m](...a); } if (over) break; game.update(1 / 120); time += 1 / 120; for (const p of g.bags) if (!lisse.has(p)) { lisse.add(p); assert.ok(game.F(p).q.every(([a, b]) => g.grid.slice(0, p.gy + b).every(l => !l[p.gx + a] || l[p.gx + a] === p)), 'aucun bagage ne passe sous un autre'); } haut = Math.max(haut, sc); }
  const ms = (performance.now() - t1) / time / 20; for (let i = 0; i < 220; i++) { game.update(1 / 120); game.down(80, 520); game.move(200, 300); game.up(200, 300); } assert.equal(sc, fige, 'score figé après la fin');
  return { sc, time: time + over, cr, ms, out: g.out, poses: g.poses, tours: g.tours };
}
const fou = (g, t, act, mem) => { mem.n = (mem.n ?? 0) + 1; const x = 30 + mem.n * 71 % 340, y = 120 + mem.n * 137 % 580; mem.n % 2 ? act.down(x, y) : act.up(x, y); };
const navette = (game, t, act, mem) => { mem.n = (mem.n ?? 0) + 1; const g = game.g, p = mem.p; if (g.ph !== 'jeu') { mem.p = null; return; }   // pose et reprend sans fin le même bagage
  if (!p || p.lv !== g.lv) { const b = g.belt[0][0]; if (b) mem.p = { b, lv: g.lv }; return; } const b = p.b, s = mem.n % 4; if (s === 1) act.down(b.x, b.y); else if (s === 2) act.move(200, 330 - (mem.n % 8) * 5); else if (s === 3) act.up(200, 330 - (mem.n % 8) * 5); };
export const LISTE = {
  hasard: [joue({ pace: 1.9, port: 0.7, tape: 0.25, mode: 'hasard' })], nul: [nul], moyen: [moyen], bon: [bon], bon80: [bon, { lag: 0.08 }], as: [as],
  premier: [joue({ pace: 0.85, mode: 'premier' })], choixhasard: [joue({ pace: 0.85, mode: 'hasard' })], lent: [joue({ pace: 1.5, plan: 1, vue: 4, err: 0.1, port: 0.55, tape: 0.25 })], droit: [joue({ pace: 0.85, plan: 2, vue: 5, err: 0.05, mode: 'droit' })], sourd: [joue({ pace: 0.85, plan: 2, vue: 5, err: 0.05, mode: 'sourd' })],
  primes: [joue({ pace: 0.85, plan: 1, mode: 'primes' })], presse: [joue({ pace: 0, port: 0, tape: 0, mode: 'premier' }), { freq: 120 }], bacle: [joue({ pace: 0.1, port: 0.18, tape: 0.1, mode: 'premier' })], vite: [joue({ pace: 0.1, port: 0.2, tape: 0.1, plan: 1, vue: 2, mode: 'sourd' })], navette: [navette], martele: [fou], inactif: [() => {}],
  h12: [joue({ pace: 1.2, plan: 2, err: 0.05, port: 0.5, tape: 0.25 })], h16: [joue({ pace: 1.6, plan: 2, vue: 5, err: 0.08, port: 0.6, tape: 0.25 })],   // gestes humains, 1,2 et 1,6 s de réflexion
  plan1: [joue({ pace: 0.85, plan: 1, large: 10 })], plan4: [joue({ pace: 0.85, plan: 4, large: 10 })], fusee: [joue({ pace: 0.1, port: 0.2, tape: 0.1, plan: 1 })],   // profondeur à cadence égale ; très rapide sans prévoir
  bouton: [(game, t, act) => { act.down(...game.BTN()); act.up(...game.BTN()); }, { freq: 120 }],
};
const cent = (l, p) => l.slice().sort((a, b) => a - b)[Math.floor(l.length * p)], bonus = T => { const l = T.flatMap(r => r.out.slice(4)); return l.length ? (l.filter(v => v === 1).length / l.length * 100).toFixed(0) + '%' : '-'; };
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), G = +(process.argv[3] || 16), choix = process.argv[4]?.split(','), M = {}, D = Array.from({ length: N }, (_, d) => numDay(dayNum(20261221) + d));
  if (!choix || choix.includes('preuve')) { let n = 0; for (const d of D) for (let e = 0; e < G; e++) {
    const suit = joue({ pace: 0, port: 0, tape: 0, mode: 'preuve' }), r = partie(d, e, (game, t, act, mem) => { if (game.g.lv > 2 && game.g.ph === 'jeu') game.g.time = game.g.left = [40, 14, 10][e % 3]; suit(game, t, act, mem); }, { freq: 120 });   // les trois tailles de soute bonus
    assert.ok(r.out.length === 7 && r.out.every(v => v === 1), `jour ${d}, essai ${e} : ${r.out}`); n += 7;
  } console.log(`preuve : ${n} soutes, toutes remplies à ras bord par le chemin connu, en ne voyant que six bagages`); }
  if (!choix || choix.includes('gestes')) {
    const neuf = (seed = 7) => { const o = { sc: 0, fin: 0 }; o.j = create({ seed, rng: rng(seed), fx: new Fx(), snd: muet, vib() {}, pal: GAMES.soute.pal, view, score(v) { o.sc = v; }, side() {}, end() { o.fin++; } }); o.pas = n => { for (let i = 0; i < n; i++) o.j.update(1 / 120); }; o.pose = (p, x, y) => { const Y = p.y, f = o.j.finger(p, x, y, Y); o.j.down(p.x, Y); o.j.move(...f); o.j.up(...f); }; return o; };
    let o = neuf(), g = o.j.g, p = g.belt[0][0], r = p.r; o.j.down(p.x, p.y); assert.equal(g.hand.p, p, 'direct : le premier toucher prend'); o.j.up(p.x + 5, p.y + 4); assert.equal(p.r, (r + 1) % 4, 'taper tourne');
    r = p.r; o.j.down(p.x, p.y); o.j.move(p.x + 18, p.y + 8); o.j.up(p.x + 18, p.y + 8); assert.equal(p.r, (r + 1) % 4, 'taper en tremblant tourne aussi'); assert.equal(p.at, 'tapis');
    o.pose(p, 0, g.L.h - o.j.F(p).h); assert.equal(p.at, 'soute'); const v = o.sc; assert.ok(v > 0); o.pas(60); assert.ok(p.land);
    const cx = p.x, cy = p.y; o.j.down(cx, cy); o.j.move(cx + 40, cy - 60); o.j.cancel(); assert.equal(p.at, 'soute', 'geste interrompu : le bagage retourne à sa place'); assert.equal(o.sc, v); o.pas(60);
    o.j.down(p.x, p.y); o.j.move(200, 600); o.j.up(200, 640); assert.ok(!g.bags.includes(p) && o.sc === 0, 'rendu au quai, points retirés');
    const n = g.belt.flat().length + g.queue.length; assert.equal(n, g.L.bags.length, 'aucun bagage perdu ni doublé');
    o = neuf(); g = o.j.g; p = g.belt[1][0]; o.j.down(p.x, p.y); o.j.move(...o.j.finger(p, 0, 0, p.y)); assert.ok(g.ghost); g.left = 0.01; o.pas(3); assert.equal(g.ph, 'part'); assert.ok(g.bags.includes(p), 'temps écoulé en main : le bagage est posé'); assert.equal(g.hand, null);
    o = neuf(); o.j.down(...o.j.BTN()); o.j.up(...o.j.BTN()); assert.equal(o.j.g.ph, 'jeu', 'on ne décolle pas tant que ça rentre');
    // Taper un bagage posé : il pivote dans sa colonne, sans se perdre ni se superposer ; quatre fois de suite, les points ne montent pas.
    let ok = 0, refus = 0; for (let s = 1; s <= 60; s++) {
      o = neuf(s * 977); g = o.j.g; const mem = { s }; for (let i = 0; g.bags.length < 2 && i < 1200 && !g.lv; i++) { if (i % 6 === 0) moyen(o.j, i / 120, { down: o.j.down, move: o.j.move, up: o.j.up }, mem); o.pas(1); } if (g.lv || g.bags.length < 2) continue; o.pas(60);
      const p = g.bags.at(-1), r = p.r, n = p.gx; let haut = o.sc; o.j.down(p.x, p.y); o.j.up(p.x, p.y); p.r === r ? refus++ : ok++; o.pas(60);
      assert.equal(g.grid.flat().filter(q => q === p).length, o.j.F(p).q.length); assert.equal(new Set(g.bags).size, g.bags.length); assert.ok(p.land && Math.abs(p.gx - n) <= 3);
      for (let i = 0; i < 8 && !g.lv && g.ph === 'jeu'; i++) { o.j.down(p.x, p.y); o.j.up(p.x, p.y); o.pas(60); haut = Math.max(haut, o.sc); } assert.ok(haut <= 16 * 6 + 100, 'pivoter ne crée pas de points');
    }
    assert.ok(ok > 25, `pivot : ${ok} réussis, ${refus} refusés`);
    // Le même tapotement avec un doigt qui tremble (13 unités, 80 ms) donne la même chose, et ne déplace jamais le bagage.
    let nets = 0; for (let s = 1; s <= 60; s++) {
      const essai = d => { const o = neuf(s * 977), g = o.j.g, mem = { s }; for (let i = 0; g.bags.length < 2 && i < 1200 && !g.lv; i++) { if (i % 6 === 0) moyen(o.j, i / 120, { down: o.j.down, move: o.j.move, up: o.j.up }, mem); o.pas(1); } if (g.lv || g.bags.length < 2) return null; o.pas(60); const p = g.bags.at(-1), a = p.r, X = p.x, Y = p.y; o.j.down(X, Y); if (d) { o.j.move(X + d, Y + 3); o.pas(10); } o.j.up(X + d, Y + 3 * !!d); o.pas(90); assert.ok(p.land && p.at === 'soute'); return [a !== p.r, p.r, p.gx, p.gy].join(); };
      const a = essai(0); if (!a) continue; assert.equal(essai(13), a, 'taper en tremblant sur un bagage posé'); assert.equal(essai(-13), a); nets += a.startsWith('true');
    } assert.ok(nets > 25);
    // Rendre un bagage : il reprend sa place ; un voyant de rangée s'éteint quand on la vide ; un bouton tenu ne fait pas partir la soute suivante.
    o = neuf(); g = o.j.g; p = g.belt[0][1]; const s0 = p.sol; for (let i = 0; i < (s0.r - p.r + 4) % 4; i++) { o.j.down(p.x, p.y); o.j.up(p.x, p.y); } o.pas(30); o.pose(p, s0.x, s0.y); o.pas(60); assert.deepEqual([p.gx, p.gy], [s0.x, s0.y], 'le coup de la démonstration est jouable');
    o.j.down(p.x, p.y); o.j.move(200, 600); o.j.up(200, 600); assert.equal(g.belt[0][1], p, 'rendu à sa place');
    for (let i = 0, mem = { s: 3 }; !g.free && i < 9000; i++) { if (i % 6 === 0) nul(o.j, i / 120, { down: o.j.down, move: o.j.move, up: o.j.up }, mem); o.pas(1); if (g.ph === 'jeu') g.rows.forEach((v, y) => v && assert.ok(g.grid[y].every(Boolean), 'voyant juste')); }
    if (g.ph === 'jeu' && !g.hand) { g.left = 0.1; const n = g.out.length; o.j.down(...o.j.BTN()); o.pas(260); o.j.up(...o.j.BTN()); assert.equal(g.out.length, n + 1, 'bouton tenu'); }
    console.log(`pivot : ${ok} réussis, ${refus} refusés (bloqué ou sans place)`); console.log('gestes : tout est bon');
  }
  for (const [k, [bot, o]] of Object.entries(LISTE)) {
    if (choix && !choix.includes(k)) continue; const J = [], T = [];
    for (const d of D) { const l = Array.from({ length: G }, (_, e) => partie(d, e, bot, { ...o, s: e + 1 })); T.push(...l); J.push(med(l.map(r => r.sc))); }
    const v = f => T.map(f), moy = l => l.reduce((a, b) => a + b, 0) / l.length, m = moy(J), sd = Math.sqrt(moy(J.map(b => (b - m) ** 2))); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(11), 'méd', String(M[k]).padStart(5), `[${Math.min(...v(r => r.sc))}, ${Math.max(...v(r => r.sc))}]`.padEnd(13), '| durée', med(v(r => r.time)).toFixed(0), Math.max(...v(r => r.time)).toFixed(1), '| remplies', [0, 1, 2, 3].map(i => (moy(v(r => r.out[i] || 0)) * 100).toFixed(0)).join('/'), 'pleines', [0, 1, 2, 3].map(i => (moy(v(r => +(r.out[i] === 1))) * 100).toFixed(0)).join('/'),
      '| bonus', moy(v(r => r.out.length - 4)).toFixed(1), 'pleines', bonus(T), '| sans soute pleine', (moy(v(r => +!r.out.includes(1))) * 100).toFixed(0) + '%', 'finit sous 85 %', (moy(v(r => +(r.out.at(-1) < 0.85))) * 100).toFixed(0) + '%', '| p10/p90', cent(v(r => r.sc), 0.1), cent(v(r => r.sc), 0.9), '| poses', moy(v(r => r.poses)).toFixed(0), 'tours', moy(v(r => r.tours)).toFixed(0), '| jours', (sd / m * 100).toFixed(0) + '%', '| soutes', moy(v(r => r.out.length)).toFixed(1), '| create', Math.max(...v(r => r.cr).slice(1)).toFixed(0), 'ms', moy(v(r => r.ms)).toFixed(2));
    for (const r of T) assert.ok(r.time < 90, `${k} : fin à ${r.time}`);
  }
  const sous = (a, b, x, s) => { if (M[a] !== undefined && M[b]) assert.ok(M[a] <= M[b] * x, `${s} : ${(M[a] / M[b] * 100).toFixed(0)} %`); };
  sous('nul', 'bon', 1 / 3, 'le bon joueur triple le débutant'); sous('hasard', 'nul', 0.95, 'le hasard reste sous le débutant'); sous('premier', 'bon', 0.67, 'premier endroit libre'); sous('droit', 'bon', 0.67, 'ne jamais tourner');
  sous('primes', 'bon', 0.6, 'ne chercher que les primes'); sous('navette', 'nul', 1, 'navette'); sous('choixhasard', 'bon', 0.6, 'coup valide au hasard'); sous('plan1', 'plan4', 1 / 1.15, 'prévoir quatre coups doit payer'); sous('fusee', 'as', 0.95, 'la vitesse seule ne bat pas la réflexion');
}
