// node test/bots/echeveau-preuve.mjs : preuve de la banque et des règles, sans navigateur.
// 1. Chaque tableau se finit en exactement `par` déplacements, chaque câble en croise un autre au départ, deux prises ne se touchent pas.
//    Tout le tableau peut partir d'un seul coup sans dépasser les déplacements gratuits : le conseil « Tout d'un coup » est jouable.
// 2. Aucun tableau ne revient avant que tous soient passés. 3. Le premier toucher, sans update, saisit ; lâcher à côté ou annuler ne coûte rien.
import assert from 'node:assert/strict';
import { PLAN, BANQUE, MARGE, tableau, create, dist } from '../../public/games/echeveau.js';
import { rng, Fx } from '../../public/core.js';
import { vue } from './echeveau.mjs';
const bits = x => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
function rafle(T, D) {                     // faisceau : combien de déplacements pour que tout parte ensemble (0 : pas trouvé)
  const V = vue(T), N = T.cab.length, vus = new Set(); let F = [[T.cab.map(c => c.a), T.cab.map(c => c.b)]];
  for (let d = 1; d <= D; d++) { const G = []; for (const [A, B] of F) for (const c of V.coups(A, B)) { const q = V.joue(A, B, c), k = q.A + '|' + q.B; if (q.n === N) return d; if (q.n || vus.has(k)) continue; vus.add(k); const l = [...q.g].map(bits), m = Math.max(...l); G.push([q.A, q.B, l.reduce((a, b) => a + b, 0) / 2 - m + (N - 1 - m) * 0.6]); } F = G.sort((a, b) => a[2] - b[2]).slice(0, 3000); } return 0;
}
PLAN.forEach((L, lv) => {
  assert.equal(new Set(BANQUE[lv]).size, BANQUE[lv].length); const mieux = [], raf = [];
  for (const code of BANQUE[lv]) {
    const T = tableau(lv, code), V = vue(T), A0 = T.cab.map(c => c.a), B0 = T.cab.map(c => c.b), memo = new Map(); assert.ok(V.lie(A0, B0).every(x => x), 'un câble est déjà libre');
    for (let i = 0; i < T.P.length - !L.bras; i++) for (let j = 0; j < i; j++) assert.ok(dist(T.P[i], T.P[j]) >= 60, `${code} : prises trop proches`);
    const f = (A, B, n) => { if (A.every(a => a < 0)) return 0; if (!n) return -1; const k = [A, B, n].join(); if (memo.has(k)) return memo.get(k); let b = -1; for (const c of V.coups(A, B)) { const q = V.joue(A, B, c); if (V.reste(q.g) > n - 1) continue; const v = f(q.A, q.B, n - 1); if (v >= 0) b = Math.max(b, v + 30 * q.n ** 3); } memo.set(k, b); return b; };
    for (let n = 1; n < L.par; n++) assert.equal(f(A0, B0, n), -1, `${code} : soluble en ${n}`); const v = f(A0, B0, L.par); assert.ok(v > 0, `${code} : pas soluble en ${L.par}`); mieux.push(v); const k = rafle(T, L.par + MARGE); assert.ok(k, `${code} : pas de rafle en ${L.par + MARGE}`); raf.push(k);
  }
  console.log(`tableau ${lv + 1} : ${BANQUE[lv].length} modèles, ${L.par} déplacements, au mieux ${Math.min(...mieux)} à ${Math.max(...mieux)} points, tout d'un coup en ${Math.min(...raf)} à ${Math.max(...raf)}`);
});
const muet = new Proxy({}, { get: () => () => {} }), jeu = n => create({ rng: rng(1), base: 1, n, fx: new Fx(), snd: muet, vib() {}, pal: { bg: '#37304a' }, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, score() {}, side() {}, end() {} });
const vus = new Set(); for (let n = 0; n < BANQUE[0].length * 2; n++) vus.add(jeu(n).g.T.P.join()); assert.equal(vus.size, BANQUE[0].length * 2);
const a = jeu(0), debut = a.g.T.P[a.premier.c.e[a.premier.e]]; assert.equal(a.premier.n, 3, 'le geste montré libère tout'); a.down(...debut); assert.ok(a.g.h, 'le premier toucher saisit une fiche'); a.move(5, 700); a.up(5, 700); assert.equal(a.g.coups, 0); a.down(...debut); a.cancel(); assert.ok(!a.g.h && !a.g.coups);
console.log('règles : bon');
