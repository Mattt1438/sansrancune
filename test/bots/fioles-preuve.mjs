// Preuve de la banque, sans navigateur : node test/bots/fioles-preuve.mjs [parties au hasard par paillasse]
// 1. Chaque paillasse se finit, commandes servies dans l'ordre, en exactement `par` versements, et plus vite si on les ignore (dès la 2e).
// 1 bis. Les éclairs explosent dans toute solution. 2. Une impasse est toujours tranchée (jamais « on ne sait pas »), et boucher ou faire exploser n'y mène jamais.
// 3. D'un essai à l'autre, aucun modèle ne revient avant que tous soient passés. 4. Le premier toucher, sans update, change l'état.
import assert from 'node:assert/strict';
import { PLAN, BANQUE, GAZ, visible, size, run, paillasse, court, coups, verse, soluble, fini, create } from '../../public/games/fioles.js';
import { rng, Fx } from '../../public/core.js';
const N = +(process.argv[2] || 30), r = rng(3); let etats = 0, morts = 0, ms = 0, msv = 0, surprises = 0;
PLAN.forEach((P, lv) => {
  const nb = BANQUE[lv].split(' ').length, vus = new Set(); let libre = 0;
  for (let n = 0; n < nb; n++) {
    const D = paillasse(12345, n, rng(n * 31 + lv), lv); vus.add(D.modele);
    assert.equal(court(D.s, D.file).length, P.par, `niveau ${lv + 1}, essai ${n}`); const l = court(D.s).length, z = D.s.slice(); let bang = 0; for (const [i, j] of court(D.s, D.file)) if (verse(z, i, j) === GAZ) bang++; assert.equal(bang, P.gaz || 0, 'les éclairs explosent toujours'); assert.ok(fini(z)); libre += l / nb; assert.ok(!lv || l < P.par);
    const vie = new Set(), mort = new Set();
    for (let q = 0; q < N; q++) { const s = D.s.slice(), H = D.H.slice(); for (let m = 0; m < 90 && !fini(s); m++) { const [i, j, k] = r.pick(coups(s)), s0 = s.slice(), H0 = H.slice(), x = verse(s, i, j, k), t0 = performance.now(), v = soluble(s, vie, mort); ms = Math.max(ms, performance.now() - t0); etats++; H[i] = Math.min(H[i], Math.max(0, size(s[i]) - run(s[i]))); assert.notEqual(v, undefined, 'recherche trop longue'); if (!v) { assert.equal(x, 0, 'boucher ou exploser ne condamne jamais'); morts++; const t1 = performance.now(), vu = visible(s0, H0, i, j, k); msv = Math.max(msv, performance.now() - t1); assert.ok(vu || H0.some(h => h), 'sans rien de caché, la faute est visible'); if (!vu) surprises++; break; } } }
  }
  assert.equal(vus.size, nb); console.log(`niveau ${lv + 1} : ${nb} paillasses, ${P.par} versements, ${libre.toFixed(1)} sans servir`);
});
const muet = new Proxy({}, { get: () => () => {} }), g = create({ rng: rng(1), base: 1, n: 0, fx: new Fx(), snd: muet, vib() {}, pal: { bg: '#123f46' }, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, score() {}, side() {}, end() {} });
g.down(...g.hint); assert.ok(g.g.sel >= 0, 'le premier toucher joue');
// 5. Gestes : reprendre une fiole déjà choisie et la glisser verse ; la retaper la repose ; un glisser interdit répond et garde le choix. 6. Une impasse ne coûte que ses secondes.
{ const { g: e, down, up, update } = g, [a, b] = court(e.s, e.file)[0], P = i => [e.V[i].x, e.V[i].y - 40], tape = i => { down(...P(i)); up(...P(i)); };
  up(...g.hint); assert.equal(e.sel, a); tape(a); assert.equal(e.sel, -1, 'retaper repose'); tape(a); down(...P(a)); up(...P(b)); assert.equal(e.pours, 1, 'glisser depuis la fiole choisie verse');
  const [i, j] = e.V.flatMap(v => e.V.map(w => [v.i, w.i])).find(([i, j]) => i !== j && size(e.s[i]) && size(e.s[j]) && !e.permis(i, j)); down(...P(i)); up(...P(j)); assert.ok(e.V[j].no > 0 && e.sel === i && e.pours === 1, 'glisser interdit : refus visible');
  let n = 0; for (let q = 0; q < 4000 && !n; q++) { const l = coups(e.s).filter(c => e.permis(c[0], c[1])), p = e.pours; if (e.ph === 'jeu' && l.length) { const c = r.pick(l); e.sel = -1; tape(c[0]); tape(c[1]); } if (e.ph === 'bloc') { n = 1; const av = e.left; for (let k = 0; k < 2000 && e.ph === 'bloc'; k++) update(1 / 120); assert.equal(e.pours, p, 'le versement repris ne compte pas'); } else for (let k = 0; k < 40; k++) update(1 / 120); } }
console.log(`${etats} coups au hasard, ${morts} impasses dont ${surprises} imprévisibles (gratuites), recherche la plus longue ${ms.toFixed(1)} ms, tri des surprises ${msv.toFixed(1)} ms`);
