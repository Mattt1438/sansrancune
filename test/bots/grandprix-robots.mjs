// Mesure des réglages : node test/bots/grandprix-robots.mjs [jours] [parties par jour] [robot,robot…] [élément retiré]. Contrôle du stand : … grandprix-robots.mjs stand
import { create } from '../../public/games/grandprix.js';
import { rng, STEP } from '../../public/core.js';
import { joue } from './grandprix.mjs';
import { debute } from './grandprix-nul.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(seed, bot, { sans = '', tous = 1, max = 110 } = {}) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(seed), base: seed, n: 0, sans, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = Math.round(n); }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: rien, up: (x, y) => G.up(x, y) }, mem = {}, dix = []; let t = 0, k = 0;
  while (!fini && t < max) { if (k++ % tous === 0 && !over) bot(G, t, act, mem); G.update(STEP); if (!over) { t += STEP; dix[Math.floor(t / 10)] = score; } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix };
}
const rythme = (p, d) => (G, t, act, mem) => { const on = t % p < d; if (on !== !!mem.on) { mem.on = on; on ? act.down(200, 610) : act.up(200, 610); } };
export const ROBOTS = {
  parfait: joue({ tremble: 0, relache: 0 }), as: joue({ tremble: 0.02, relache: 0.03 }), bon: joue(), moyen: joue({ tremble: 0.09, relache: 0.14 }), nul: debute(), retard80: joue({ retard: 0.08 }), avance80: joue({ biais: -0.08 }),
  panneau: joue({ panneau: true }), hasard3: joue({ hasard: true }), sansHuile: joue({ aveugle: 'huile' }), sansPluie: joue({ aveugle: 'pluie' }), sansOct: joue({ aveugle: 'octave' }),
  inactif: rien, serre: (G, t, act, mem) => { if (!mem.f && t > 0.3) { mem.f = 1; act.down(200, 610); } }, metro50: rythme(0.5, 0.25), metro100: rythme(1, 0.4), metro150: rythme(1.5, 0.5), metro200: rythme(2, 0.5), martele: rythme(0.2, 0.1),
  hasard: (G, t, act, mem) => { if (t > (mem.n || 0)) { mem.on = !mem.on; mem.on ? act.down(200, 610) : act.up(200, 610); mem.n = t + 0.15 + Math.random() * (mem.on ? 0.5 : 1.2); } },
};
// Contrôle du stand : images (60 par seconde) où une rivale chevauche la case ou le joueur, de l'approche (560 px) au redémarrage. Doit donner 0.
const coins = (p, a, f0, f1, l) => [[f0, -l], [f1, -l], [f1, l], [f0, l]].map(([f, r]) => [p.x + Math.sin(a) * f + Math.cos(a) * r, p.y + Math.cos(a) * f - Math.sin(a) * r]);
const touche = (A, B) => { for (const P of [A, B]) for (const i of [0, 1]) { const x = P[i + 1][0] - P[i][0], y = P[i + 1][1] - P[i][1], pr = l => l.map(q => q[0] * x + q[1] * y), a = pr(A), b = pr(B); if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false; } return true; };
export function auStand(nom, J = 12, N = 4) {
  let images = 0, surCase = 0, surJoueur = 0, arrets = 0;
  for (let j = 0; j < J; j++) for (let i = 0; i < N; i++) partie(20270101 * 7 + j * 7919, (G, t, act, mem) => {
    ROBOTS[nom](G, t, act, mem); if ((mem.pas = (mem.pas || 0) + 1) % 2) return; const { e, C } = G.g, q = C.stands[e.ip]; if (!q || e.s < q.s - 560) return; if (mem.ip !== e.ip) { mem.ip = e.ip; arrets++; }
    const k = Math.round(q.s / 6), p = C.pts[k], boite = coins(p, p.h, -58, 58, 34), m = G.g.moi(), moi = coins(m, m.h, -47, 49, 24); images++;
    const L = e.rivaux.filter(r => Math.abs(r.s - q.s) < 700).map(r => { const v = G.g.rivale(r); return coins(v, v.h + v.k * 30, -47, 49, 24); }); if (L.some(l => touche(l, boite))) surCase++; if (L.some(l => touche(l, moi))) surJoueur++;
  });
  return `${nom.padEnd(5)} ${arrets} passages au stand, ${images} images : ${surCase} sur la case, ${surJoueur} sur le joueur`;
}
if (process.argv[2] === 'stand') for (const nom of ['bon', 'nul']) console.log(auStand(nom));
else if (process.argv[1]?.endsWith('grandprix-robots.mjs')) {
  const J = +(process.argv[2] || 12), N = +(process.argv[3] || 4), noms = process.argv[4]?.split(',').filter(Boolean) || [], sans = process.argv[5] || '', q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
  for (const nom of noms.length ? noms : Object.keys(ROBOTS)) {
    const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 7919, ROBOTS[nom], { sans })); R.push(...l); jours.push(l.reduce((s, r) => s + r.score, 0) / N); }
    const S = R.map(r => r.score).sort((a, b) => a - b), D = R.map(r => r.t).sort((a, b) => a - b), m = k => (R.reduce((s, r) => s + (r.g.compte[k] || 0), 0) / R.length).toFixed(1);
    console.log(nom.padEnd(9), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(D, 0.1).toFixed(0), q(D, 0.5).toFixed(0), 'max', D.at(-1).toFixed(0), '| parfait', m('parfait'), 'passe', m('passe'), 'tôt', m('tot'), 'tard', m('tard'), 'gravier', m('gravier'), 'huile', m('huile'), 'brûlé', m('brule'), 'bing', m('bing'), '| jours', Math.round(Math.min(...jours)), Math.round(Math.max(...jours)), R.every(r => r.fini) ? '' : 'PAS FINI');
  }
}
