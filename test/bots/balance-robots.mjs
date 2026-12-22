// node test/bots/balance-robots.mjs [jours] [parties] [robots] : joue sans écran, affiche le tableau, vérifie les règles.
import assert from 'node:assert/strict';
import { create, craft, every, PLAN } from '../../public/games/balance.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import bon, { joue } from './balance.mjs';
import moyen from './balance-moyen.mjs';
import nul from './balance-nul.mjs';
import as from './balance-as.mjs';
import curieux from './balance-curieux.mjs';
import prudent from './balance-prudent.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export function partie(day, n, bot, { lag = 0, freq = 20, s = 1, seed = seedOf(day) + n * 7919 >>> 0 } = {}) {
  const fx = new Fx(), mem = { s: s * 7919 + n * 31 + day }, q = []; let sc = 0, over = 0, time = 0, fige = -1, dernier = 0, sec = 0; const t0 = performance.now();
  const game = create({ seed, rng: rng(seed), fx, snd: muet, vib() {}, pal: GAMES.balance.pal, view, score(v) { if (v > sc) dernier = time; sc = v; assert.ok(Number.isInteger(v), 'score entier'); }, side() {}, end(d) { if (!over) { over = d; fige = sc; } } }), cr = performance.now() - t0, g = game.g;
  const act = Object.fromEntries(['down', 'move', 'up'].map(k => [k, (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a)])); const t1 = performance.now(); let k = 0, pic = 0;
  while (!over && time < 200) { if (k++ % (120 / freq) === 0) bot(game, time, act, mem); while (q.length && q[0][0] <= time) { const [, m, a] = q.shift(); game[m](...a); } if (over) break; const u = performance.now(); game.update(1 / 120); pic = Math.max(pic, performance.now() - u); time += 1 / 120; }
  sec = time - dernier; const ms = (performance.now() - t1) / time / 20; for (let i = 0; i < 230; i++) { game.update(1 / 120); game.down(80, 590); game.move(200, 300); game.up(200, 300); } assert.equal(sc, fige, 'score figé après la fin');
  return { sc, time: time + over, cr, ms, pic, out: g.out, tries: g.tries, vus: g.i + 1, sec };
}
const fou = (g, t, act, mem) => { mem.n = (mem.n ?? 0) + 1; const x = 30 + mem.n * 71 % 340, y = 160 + mem.n * 137 % 460; mem.n % 2 ? act.down(x, y) : act.up(x, y); };
const navette = (game, t, act, mem) => { mem.n = (mem.n ?? 0) + 1; const g = game.g, o = g.m.objs[0], h = g.m.free[mem.n >> 2 & 1]; if (mem.n % 4 === 1) act.down(...game.mid(o)); else if (mem.n % 4 === 3) act.up(...game.finger(h, o)); };   // accroche et décroche sans fin
const SOIN = { think: 2.1, per: 1.15, err: 0.22 };
export const LISTE = {
  aveugle: [joue({ mode: 'pente', aveugle: true, think: 1.8, per: 0.5, pace: 1, port: 0.7 })], hasard: [joue({ mode: 'hasard', think: 1.8, per: 0.5, pace: 1, port: 0.7 })], nul: [nul], moyen: [moyen], bon: [bon], bon80: [bon, { lag: 0.08 }], as: [as],
  choixhasard: [joue({ ...SOIN, mode: 'hasard' })], hasardvif: [joue({ mode: 'hasard', attend: false, think: 0, per: 0, pace: 0.05, port: 0.2 })], presque: [joue({ ...SOIN, mode: 'presque' })], pire: [joue({ ...SOIN, mode: 'pire' })],
  prudent: [prudent], prudentlent: [joue({ mode: 'prudent', think: 2.6, pace: 0.6, port: 0.8, vue: 0.6 })], curieux: [curieux], palpevif: [joue({ mode: 'palpe', think: 0.4, per: 0.1, pace: 0.15, port: 0.25, vue: 0.15, n: 9 })], humain: [joue({ think: 4, per: 2, pace: 0.4, port: 0.6, err: 0.25 })], humainlent: [joue({ think: 5, per: 2.6, pace: 0.5, port: 0.7, err: 0.3 })],
  hatif: [joue({ mode: 'hasard', attend: false, think: 0.3, per: 0, pace: 0.15, port: 0.3 })],
  presse: [joue({ mode: 'hasard', attend: false, think: 0, per: 0, pace: 0, port: 0 }), { freq: 120 }], preuve: [joue({ mode: 'preuve', think: 0, per: 0, pace: 0, port: 0, err: 0 }), { freq: 120 }], navette: [navette], martele: [fou], inactif: [() => {}],
};
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
if (process.argv[1] === import.meta.filename) {
  const N = +(process.argv[2] || 12), G = +(process.argv[3] || 16), choix = process.argv[4]?.split(','), M = {}, D = Array.from({ length: N }, (_, d) => numDay(dayNum(20261221) + d));
  if (!choix || choix.includes('niveaux')) {
    const L = {}; for (const d of D) for (let e = 0; e < G; e++) for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 90, 91]) {
      let m; for (m of craft(seedOf(d) + e * 7919 >>> 0, i)) if (m) break; let n = 0, w = m.ks.indexOf('glacon');
      for (const p of w < 0 ? [0] : [3, 2]) { const ws = m.ws.slice(); if (p) ws[w] = p; let k = 0; every(m, ws, (_, x) => { k += !x; }); assert.ok(k, `mobile ${i} insoluble, jour ${d}, essai ${e}`); n += k; }
      (L[i] ??= []).push([m.luck, m.almost, n]);
    }
    for (const i in L) { const f = k => L[i].reduce((a, b) => a + b[k], 0) / L[i].length; console.log(`mobile ${+i + 1} : ${L[i].length} tirages, tous solubles, ${f(2).toFixed(1)} solutions en moyenne, au hasard ${(f(0) * 100).toFixed(1)} % parfait, ${(f(1) * 100).toFixed(1)} % de justesse`); }
  }
  if (!choix || choix.includes('gestes')) {
    const neuf = (seed = 7) => { const o = { sc: 0, fin: 0 }; o.j = create({ seed, rng: rng(seed), fx: new Fx(), snd: muet, vib() {}, pal: GAMES.balance.pal, view, score(v) { o.sc = v; }, side() {}, end() { o.fin++; } }); o.pas = n => { for (let i = 0; i < n; i++) o.j.update(1 / 120); };
      o.porte = (p, h) => { o.j.down(...o.j.mid(p)); assert.equal(o.j.g.hand?.o, p, 'prise en main'); o.pas(30); const f = h ? o.j.finger(h, p) : [200, 700]; o.j.move(...f); o.pas(20); o.j.up(...f); o.pas(2); }; o.sol = e => { let r; o.j.every(o.j.g.m, o.j.g.m.objs.map(q => q.w), (p, w) => { if (w === e) r ??= p.slice(); }); return r; }; return o; };
    let o = neuf(), g = o.j.g, [a, b] = g.m.objs, F = g.m.free; o.j.down(...o.j.mid(a)); assert.equal(g.hand.o, a, 'direct : le premier toucher prend'); o.j.cancel(); assert.equal(a.h, null); assert.equal(g.hand, null, 'geste interrompu : retour au départ');
    o.porte(a, F[0]); assert.equal(a.h, F[0]); assert.equal(F[0].o, a); o.porte(a, null); assert.equal(a.h, null, 'lâché dans le vide : retour à l’étagère'); assert.equal(F[0].o, null);
    o.porte(a, F[0]); o.j.down(...o.j.mid(b)); o.pas(30); o.j.move(...o.j.finger(F[0], b)); o.pas(20); assert.equal(g.hand.alt, F[1]); assert.equal(g.m.beams[0].T, g.m.base[0] + F[0].d * b.w + F[1].d * a.w, 'l’aperçu compte l’objet délogé au crochet libre'); o.j.up(...o.j.finger(F[0], b)); o.pas(2); assert.equal(b.h, F[0]); assert.equal(a.h, F[1], 'crochet pris : l’ancien file au dernier crochet libre');
    o = neuf(); g = o.j.g; [a, b] = g.m.objs; F = g.m.free; const p1 = o.sol(1), JUSTE = Math.round(PLAN[0].V * 0.25); o.porte(a, F[p1[0]]); o.porte(b, F[p1[1]]); assert.equal(g.pep.st, 'presque'); assert.equal(o.sc, 0); o.porte(a, F[p1[1]]); assert.equal(b.h, F[p1[0]], 'échange de deux objets accrochés'); assert.equal(g.stars, 3, 'au premier mobile, corriger est gratuit'); assert.equal(g.ph, 'bravo'); assert.ok(o.sc >= 200); assert.equal(g.mult, 2, 'sans faute : le multiplicateur monte');
    // À partir du deuxième mobile, corriger un « presque » coûte une étoile et un cran de multiplicateur
    while (g.i < 1) o.pas(1); o.pas(120); { const q1 = o.sol(1), q0 = o.sol(0), sc = o.sc; g.m.objs.forEach((q, i) => o.porte(q, g.m.free[q1[i]])); assert.equal(g.pep.st, 'presque'); assert.equal(g.mult, 2); g.m.objs.forEach((q, i) => { if (q.h !== g.m.free[q0[i]]) o.porte(q, g.m.free[q0[i]]); }); assert.equal(g.stars, 2, 'corriger coûte une étoile'); assert.equal(g.mult, 1); o.pas(240); assert.equal(o.sc, sc + Math.round(PLAN[1].V * 0.6), 'deux étoiles'); }
    // Glaçon : si la fonte amène le mobile à une unité, Pépin y va
    { let vus = 0; for (let e = 0; e < 60; e++) { o = neuf(1000 + e * 77); g = o.j.g; while (g.i < 5) { g.ph = 'bravo'; g.t = 2; g.left = 70; o.pas(20); } while (g.y < -100) o.pas(1); const m = g.m, ic = m.objs.findIndex(q => q.k === 'glacon'); let c; o.j.every(m, m.objs.map(q => q.w), (p, x) => { const T = m.base[0] + p.reduce((s, f, i) => s + m.free[f].d * (i === ic ? 2 : m.objs[i].w), 0); if (x > 1 && Math.abs(T) === 1) c ??= p.slice(); });
      if (!c) continue; vus++; c.forEach((h, i) => o.porte(m.objs[i], m.free[h])); let ok = 0; for (let i = 0; i < 120 * 20 && !ok; i++) { o.pas(1); ok = g.pep.st === 'presque'; } assert.ok(ok, 'glaçon fondu à une unité : Pépin passe'); } assert.ok(vus > 5, 'cas du glaçon vus : ' + vus); }
    // Gong sur un mobile penché : Pépin glisse dans le filet
    o = neuf(); g = o.j.g; g.left = 0.005; o.pas(2); assert.equal(g.pep.st, 'glisse'); o.pas(200); assert.ok(g.pep.n > 0, 'il rebondit dans le filet');
    // Toucher sans déplacer ne coûte jamais rien, à chaque état du jeu
    const touche = (o, quand) => { const g = o.j.g, avant = [g.stars, o.sc, g.ph, g.tries].join(); for (const q of g.m.objs) { o.j.down(...o.j.mid(q)); o.pas(3); o.j.up(...o.j.mid(q)); o.j.down(...o.j.mid(q)); o.pas(3); o.j.cancel(); } assert.equal([g.stars, o.sc, g.ph, g.tries].join(), avant, 'toucher ne coûte rien : ' + quand); };
    for (const etoiles of [3, 1]) {
      o = neuf(); g = o.j.g; F = g.m.free; touche(o, 'étagère'); g.stars = etoiles; g.m.objs.forEach((q, i) => o.porte(q, F[p1[i]])); assert.equal(g.pep.st, 'presque'); o.pas(60); touche(o, 'passage de justesse'); assert.equal(g.pep.st, 'presque'); assert.ok(g.m.objs.every(q => q.h)); o.pas(480); assert.equal(o.sc, JUSTE, 'le passage reprend après le toucher');
      while (g.i < 1) o.pas(1); o.pas(120); touche(o, 'mobile 2');
    }
    // Dernière étoile : corriger est gratuit, et rater garde les 40 %
    o = neuf(9); g = o.j.g; o.j.g.m.near = true; g.stars = 1; { let r; o.j.every(g.m, g.m.objs.map(q => q.w), (p, w) => { if (w === 1) r = p.slice(); }); r.forEach((h, i) => o.porte(g.m.objs[i], g.m.free[h])); assert.equal(g.pep.st, 'presque'); o.porte(g.m.objs[0], null); assert.equal(g.stars, 1, 'jamais la dernière étoile'); assert.equal(g.ph, 'jeu'); g.left = 0.005; o.pas(4); assert.equal(o.sc, JUSTE, 'gong : le passage reste acquis'); }
    // Gong juste après un passage payé : pas de second paiement
    o = neuf(); g = o.j.g; F = g.m.free; g.m.objs.forEach((q, i) => o.porte(q, F[p1[i]])); o.pas(470); assert.equal(o.sc, JUSTE); g.left = 0.005; o.pas(4); assert.equal(o.sc, JUSTE, 'payé une seule fois'); assert.deepEqual(g.out, [0.5]);
    // Un doigt immobile ne fait pas clignoter le crochet visé
    { let pire = 0; for (let e = 0; e < 30; e++) { o = neuf(100 + e); g = o.j.g; for (let i = 0; i < 6; i++) { g.left = 60; o.pas(120); const q = g.m.objs[e % g.m.objs.length]; o.j.down(...o.j.mid(q)); for (let k = 0; k < 14; k++) { o.j.move(30 + (k * 97 + e * 31) % 340, 200 + (k * 61 + e * 17) % 280); o.pas(120); let n = 0, on = g.hand.on; for (let z = 0; z < 60; z++) { o.pas(1); if (g.hand.on !== on) { n++; on = g.hand.on; } } pire = Math.max(pire, n); } o.j.cancel(); g.ph = 'bravo'; g.t = 1.2; o.pas(200); } } console.log('crochet visé, doigt immobile : au plus', pire, 'changement en 0,5 s, une fois calmé'); assert.ok(pire <= 1); }
    o = neuf(); g = o.j.g; F = g.m.free; g.m.objs.forEach((q, i) => o.porte(q, F[p1[i]])); o.pas(470); assert.equal(o.sc, JUSTE, 'de justesse : une part des points'); assert.equal(g.stars, 3);
    o = neuf(); g = o.j.g; F = g.m.free; const p0 = o.sol(0); g.m.objs.forEach((q, i) => o.porte(q, F[p0[i]])); assert.equal(g.ph, 'bravo'); assert.ok(o.sc >= 180); o.pas(300); assert.equal(g.i, 1, 'mobile suivant');
    for (let k = 0, l; k < 3; k++) { let r; o.j.every(g.m, g.m.objs.map(q => q.w), (p, w) => { if (w > 1 && (l ? p.join() !== l : true)) r = r && k % 2 ? r : p.slice(); }); l = r.join(); o.pas(260); for (const q of g.m.objs) if (q.h) { o.porte(q, null); } r.forEach((h, i) => o.porte(g.m.objs[i], g.m.free[h])); } assert.equal(g.ph, 'rate', 'trois chutes : manche perdue'); o.pas(200); assert.ok(g.m.beams.every(b => !b.T), 'la solution est montrée'); o.pas(250); assert.equal(g.i, 2);
    g.left = 0.005; o.pas(4); assert.equal(o.fin, 1); assert.equal(g.ph, 'fin'); console.log('gestes : tout est bon');
  }
  for (const [k, [bot, o]] of Object.entries(LISTE)) {
    if (choix && !choix.includes(k)) continue; const J = [], T = [];
    for (const d of D) { const l = Array.from({ length: G }, (_, e) => partie(d, e, bot, { ...o, s: e + 1 })); T.push(...l); J.push(med(l.map(r => r.sc))); }
    const v = f => T.map(f), moy = l => l.reduce((a, b) => a + b, 0) / l.length, m = moy(J), sd = Math.sqrt(moy(J.map(b => (b - m) ** 2))); M[k] = med(v(r => r.sc));
    console.log(k.padEnd(11), 'méd', String(M[k]).padStart(5), `[${Math.min(...v(r => r.sc))}, ${Math.max(...v(r => r.sc))}]`.padEnd(13), '| durée', med(v(r => r.time)).toFixed(0), Math.max(...v(r => r.time)).toFixed(1), '| mobiles', moy(v(r => r.out.length)).toFixed(1), 'parfaits', moy(v(r => r.out.filter(x => x >= 1).length)).toFixed(1), 'justesse', moy(v(r => r.out.filter(x => x === 0.5).length)).toFixed(1), 'ratés', moy(v(r => r.out.filter(x => !x).length)).toFixed(1), '| réussite', PLAN.map((_, i) => { const l = T.filter(r => r.out.length > i); return l.length ? (moy(l.map(r => +(r.out[i] >= 1))) * 100).toFixed(0) : '-'; }).join('/'), '| voit 5/6/7', [5, 6, 7].map(x => (moy(v(r => +(r.vus >= x))) * 100).toFixed(0)).join('/'), '| fin sans gain', med(v(r => r.sec)).toFixed(0) + ' s', '| jours', (sd / (m || 1) * 100).toFixed(0) + '%', '| create', Math.max(...v(r => r.cr).slice(1)).toFixed(0), 'pic', Math.max(...v(r => r.pic).slice(1)).toFixed(0), 'ms', moy(v(r => r.ms)).toFixed(2));
    if (k === 'prudent') { assert.ok(moy(v(r => +(r.vus >= 5))) > 0.7, 'qui lit l’écran sans calculer voit le grand mobile'); assert.ok(med(v(r => r.sec)) < 15, 'et ne finit pas sur un long temps sans gain'); }
    for (const r of T) assert.ok(r.time < 90, `${k} : fin à ${r.time}`);
  }
  const sous = (a, b, x, s) => { if (M[a] !== undefined && M[b]) assert.ok(M[a] <= M[b] * x, `${s} : ${(M[a] / M[b] * 100).toFixed(0)} %`); };
  sous('nul', 'bon', 1 / 3, 'le bon joueur triple le débutant'); sous('hasard', 'nul', 0.8, 'le hasard reste sous le débutant'); sous('choixhasard', 'bon', 0.6, 'pose au hasard'); sous('presque', 'bon', 0.8, 'se contenter de peu'); sous('pire', 'bon', 0.5, 'pire coup');
  for (const k of ['hasardvif', 'hatif', 'presse']) sous(k, 'nul', 0.8, 'essayer très vite, ' + k); sous('hasardvif', 'bon', 0.3, 'essayer très vite'); sous('palpevif', 'bon', 0.6, 'promener sans réfléchir'); sous('presse', 'bon', 0.6, 'pressé'); sous('navette', 'nul', 1, 'navette'); sous('bon', 'as', 0.8, 'as devant bon'); if (M.bon80 && M.bon) assert.ok(M.bon80 > M.bon * 0.85, '80 ms de retard');
}
