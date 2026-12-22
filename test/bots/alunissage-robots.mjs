// node test/bots/alunissage-robots.mjs [jours] [parties] [robots] : joue sans écran, vérifie les gestes, affiche le tableau et vérifie les règles de fin.
// node test/bots/alunissage-robots.mjs salles [jours] [parties] : impose chaque cible salle par salle, puis fait ignorer le vent et le geyser.
import assert from 'node:assert/strict';
import { create } from '../../public/games/alunissage.js';
import { rng, Fx } from '../../public/core.js';
import { GAMES, seedOf, numDay, dayNum } from '../../public/games/index.js';
import { pilote, BON } from './alunissage.mjs';
const muet = new Proxy({}, { get: () => () => {} }), view = { x0: 0, y0: 0, x1: 400, y1: 720, sc: 1, dpr: 1 };
export const bon = BON, moyen = { vue: 14, vmax: 175, marge: 0.72, nerf: 0.8, pas: 3, choix: 'malin' }, nul = { vue: 26, vmax: 210, marge: 0.95, nerf: 0.62, pas: 5, choix: 'large' }, as = { vue: 1.5, vmax: 290, marge: 0.6, nerf: 1, plonge: 400, chasse: 1, prudent: 1 };
const tape = f => (o) => (game, t, act, m) => { m.r ??= rng(o.graine); f(game, t, act, m); };
const hasard = tape((g, t, act, m) => { if (t >= (m.n || 0)) { m.n = t + 0.1 + m.r() * 0.5; if (m.r() < 0.45) act.up(200, 600); else { act.up(200, 600); act.down(m.r() * 400, 600); } } });
export const L = {
  rien: [() => () => {}], tenu: [tape((g, t, act, m) => { if (!m.d) { m.d = 1; act.down(200, 600); } })], gauche: [tape((g, t, act, m) => { if (!m.d) { m.d = 1; act.down(60, 600); } })],
  marteau: [tape((g, t, act, m) => { m.k = !m.k; m.k ? act.down(200, 600) : act.up(200, 600); })], alterne: [tape((g, t, act, m) => { m.k = (m.k || 0) + 1; if (m.k % 4 === 0) act.up(0, 600); if (m.k % 4 === 2) act.down(m.k % 8 > 4 ? 60 : 340, 600); })],
  hasard: [hasard], nul: [o => pilote({ ...nul, ...o })], moyen: [o => pilote({ ...moyen, ...o })], bon: [o => pilote({ ...bon, ...o })], bon80: [o => pilote({ ...bon, ...o }), 0.08], as: [o => pilote({ ...as, ...o })],
  presse: [o => pilote({ ...bon, ...o, vmax: 420, marge: 1.25 })], navette: [o => pilote({ ...bon, ...o, choix: 'large' })], etroit: [o => pilote({ ...bon, ...o, choix: 'etroit' })], tirage: [o => pilote({ ...bon, ...o, choix: 'hasard' })],
  direct: [o => pilote({ ...bon, ...o, chasse: 0 })], fonce: [o => pilote({ ...bon, ...o, prudent: 0 })],
  moyL: [o => pilote({ ...moyen, ...o, choix: 'large' })], moyE: [o => pilote({ ...moyen, ...o, choix: 'etroit' })], nulE: [o => pilote({ ...nul, ...o, choix: 'etroit' })],
};
export function partie(day, bot, graine, lag = 0) {
  const fx = new Fx(), mem = {}, q = [], act = {}; let sc = 0, over = 0, time = 0; const t0 = performance.now();
  const game = create({ rng: rng(seedOf(day)), fx, snd: muet, vib() {}, pal: GAMES.alunissage.pal, view, n: 0, base: seedOf(day), score(n) { sc = n; }, side() {}, end(d) { over ||= d; } }), cr = performance.now() - t0, b = bot({ graine });
  for (const k of ['down', 'move', 'up']) act[k] = (...a) => lag ? q.push([time + lag, k, a]) : game[k](...a);
  for (let i = 0; i < 20 * 130 && !over; i++) { b(game, i / 20, act, mem); for (let k = 0; k < 6 && !over; k++) { while (q.length && q[0][0] <= time) { const [, f, a] = q.shift(); game[f](...a); } game.update(1 / 120); time += 1 / 120; } }
  return { sc, time, cr, over, g: game.g };
}
const med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
if (process.argv[1] === import.meta.filename) {
  // Gestes : le premier toucher joue déjà ; deux pouces poussent droit ; un doigt qui glisse change de côté ; dès la fin, le score ne bouge plus.
  const jeu = (graine = 1) => { let sc = 0, fin = 0; const j = create({ rng: rng(graine), fx: new Fx(), snd: muet, vib() {}, view, n: 0, score(n) { sc = n; }, side() {}, end() { fin = 1; } }); return { ...j, va: s => { for (let i = 0; i < s * 120; i++) j.update(1 / 120); }, get sc() { return sc; }, get fin() { return fin; } }; };
  let j = jeu(); j.down(330, 600); assert.equal(j.g.mode, 'vol', 'le premier toucher lâche la capsule'); j.va(0.4); assert.ok(j.g.a > 0.3 && j.g.vx > 10, 'à droite, on part à droite');
  j.down(70, 600); j.va(0.6); assert.ok(Math.abs(j.g.a) < 0.05, 'les deux pouces poussent droit'); j.move(80, 600); j.up(80, 600); j.va(0.5); const v = j.g.vy; j.va(0.1); assert.ok(j.g.vy > v, 'lâcher coupe les réacteurs');
  j = jeu(); j.down(70, 600); j.va(0.4); assert.ok(j.g.a < -0.3); j.move(330, 600); j.va(0.5); assert.ok(j.g.a > 0.3, 'un seul doigt passe d’un côté à l’autre'); j.move(200, 600); j.va(0.5); assert.ok(Math.abs(j.g.a) < 0.05, 'au centre, tout droit');
  j = jeu(); j.va(90); assert.ok(j.fin); const sc = j.sc; j.down(200, 600); j.va(5); assert.equal(j.sc, sc, 'score figé après la fin');
  // Le premier geste, tel que la main le montre (hint) puis à gauche et à droite : jamais un morceau perdu avant la première livraison, quelle que soit la durée.
  for (let d = 0; d < 12; d++) for (const x of [0, 60, 340]) for (const s of [0.1, 0.3, 0.5, 0.8, 1, 1.5]) {
    j = jeu(seedOf(numDay(dayNum(20261221) + d))); j.down(x || j.hint[0], 600); j.va(s); j.up(0, 600); for (let i = 0; i < 100 && j.g.mode === 'vol' && !j.g.log.length; i++) j.va(0.1);
    if (!x) assert.equal(j.g.log[0]?.[1], 'pose', `suivre la main ${s} s livre (jour ${d})`); assert.equal(j.g.coque, 3, `premier appui en ${x || 'hint'}, ${s} s : rien ne casse`);
  }
  // Deux pouces avec les règles de doigts d'app.js, une fois `lift` transmis : poser le droit avant de lever le gauche doit pencher à droite.
  const doigts = j => { const h = new Map(); return { pose(id, x) { h.set(id, x); j.down(x, 600); }, leve(id) { const x = h.get(id); h.delete(id); h.size ? j.lift(x, 600) : j.up(x, 600); } }; };
  j = jeu(); let m = doigts(j); m.pose(1, 60); j.va(0.4); m.pose(2, 340); j.va(0.1); m.leve(1); j.va(0.5); assert.ok(j.g.a > 0.4, 'relais gauche vers droite'); m.pose(1, 60); j.va(0.5); assert.ok(Math.abs(j.g.a) < 0.05); m.leve(2); j.va(0.5); assert.ok(j.g.a < -0.4, 'relais droite vers gauche'); m.leve(1); assert.equal(j.g.mode, 'vol');
  // Clavier : une flèche pousse tant qu'elle est tenue, et deux flèches poussent droit.
  j = jeu(); j.key('ArrowRight'); j.va(0.8); assert.ok(j.g.a > 0.4, 'flèche tenue'); j.key('ArrowLeft'); j.va(0.5); assert.ok(Math.abs(j.g.a) < 0.05, 'deux flèches poussent droit'); j.keyUp('ArrowRight'); j.va(0.5); assert.ok(j.g.a < -0.4); j.keyUp('ArrowLeft');
  console.log('gestes : ok');
  if (process.argv[2] === 'salles') {
    const N = +(process.argv[3] || 12), G = +(process.argv[4] || 4), moy = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);
    const passe = (o, nom) => { const pts = [], tot = [], ratés = []; for (let d = 0; d < N; d++) for (let q = 0; q < G; q++) { const { g, sc } = partie(numDay(dayNum(20261221) + d), a => pilote({ ...o, ...a }), 7 + q * 1013 + d * 31), i = g.salles.findIndex(s => s.nom === nom); tot.push(sc); if (g.n < i) continue; pts.push(g.log.filter(e => e[1] === 'pose')[i]?.[6] || 0); ratés.push(g.log.filter(e => e[2] === nom).length); } return { pts: moy(pts), tot: moy(tot), casse: moy(ratés) }; };
    for (const nom of ['surface', 'mobile', 'vent', 'geyser', 'lac', 'coeur']) for (const [k, o] of Object.entries({ nul, moyen, bon, as })) console.log(nom.padEnd(8), k.padEnd(6), [0, 1, ...nom === 'coeur' ? [2] : []].map(c => { const r = passe({ ...o, force: { [nom]: c } }, nom); return `${r.pts.toFixed(0).padStart(4)} pts, ${r.casse.toFixed(2)} casse, partie ${r.tot.toFixed(0)}`; }).join(' | '));
    for (const [nom, sans, max] of [['vent', { contre: 0, sourd: 1 }, 0.92], ['geyser', { sansjet: 1 }, 0.98]]) { const a = passe(bon, nom).pts, b = passe({ ...bon, ...sans }, nom).pts; console.log(`${nom} ignoré : ${a.toFixed(0)} → ${b.toFixed(0)}`); assert.ok(b < a * max, `ignorer ${nom} coûte`); }
    process.exit();
  }
  const N = +(process.argv[2] || 12), G = +(process.argv[3] || 6), choix = process.argv[4]?.split(','), M = {};
  for (const [k, [bot, lag]] of Object.entries(L)) {
    if (choix && !choix.includes(k)) continue; const J = [], R = [];
    for (let d = 0; d < N; d++) { const l = Array.from({ length: G }, (_, q) => partie(numDay(dayNum(20261221) + d), bot, 7 + q * 1013 + d * 31, lag)); R.push(...l); J.push(med(l.map(r => r.sc))); }
    const v = f => R.map(f), m = J.reduce((a, b) => a + b) / N, sd = Math.sqrt(J.reduce((a, b) => a + (b - m) ** 2, 0) / N); M[k] = med(v(r => r.sc)); const poses = R.flatMap(r => r.g.log.filter(e => e[1] === 'pose')), casses = {}; for (const r of R) for (const e of r.g.log) if (e[1] !== 'pose' && e[1] !== 'fin') casses[e[1]] = (casses[e[1]] || 0) + 1;
    const moy = i => (poses.reduce((a, e) => a + e[i], 0) / Math.max(1, poses.length)).toFixed(2), salles = [0, 1, 2, 3, 4, 5, 6].map(i => v(r => r.g.log.filter(e => e[1] === 'pose').length).filter(n => n === i).length);
    console.log(k.padEnd(8), 'méd', String(M[k]).padStart(5), '|', Math.min(...v(r => r.sc)), 'à', Math.max(...v(r => r.sc)), '| s', med(v(r => r.time)).toFixed(0), Math.max(...v(r => r.time)).toFixed(0), '| posés 0..6', salles.join(' '), '| doux', moy(3), 'centre', moy(4), 'jus', moy(5), 'm', moy(2), '| jours', (sd / m * 100).toFixed(0) + '%', '| alarme', (v(r => (r.g.alarme || 0) / r.time).reduce((a, b) => a + b) / R.length * 100).toFixed(0) + '%', JSON.stringify(casses), 'gouttes', (v(r => r.g.prises).reduce((a, b) => a + b) / Math.max(1, v(r => r.g.n).reduce((a, b) => a + b)) / 3 * 100).toFixed(0) + '%', 'trios', (v(r => r.g.trios).reduce((a, b) => a + b) / R.length).toFixed(1), 'portés', v(r => r.g.portes).reduce((a, b) => a + b), 'create', Math.max(...v(r => r.cr)).toFixed(0));
    for (const r of R) assert.ok(r.over && r.time < 86, `${k} : la partie finit (${r.time})`);
  }
  if (M.nul && M.hasard != null) assert.ok(M.hasard < M.nul * 0.7, 'le hasard reste sous le débutant');
  if (M.nul && M.bon) assert.ok(M.bon > M.nul * 3, 'le bon joueur triple le débutant');
  if (M.bon && M.bon80) assert.ok(M.bon80 > M.bon * 0.8, '80 ms de retard coûtent peu');
}
