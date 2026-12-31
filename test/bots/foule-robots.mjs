// Mesure des réglages : node test/bots/foule-robots.mjs [jours] [parties par jour] [robot,robot…] [sans=octave,nuit…]
// Preuve que chaque tableau a une seule réponse, visible et facile à toucher : node test/bots/foule-robots.mjs preuve
// Les scores viennent d'un MODÈLE de l'œil (voir foule.mjs), pas de vrais joueurs : ils classent les réglages, ils ne prédisent pas un score.
import { create, programme, tableau, place, pareil, eclaire, deDos, CHAPEAUX } from '../../public/games/foule.js';
import { rng, STEP } from '../../public/core.js';
import { joue } from './foule.mjs';
import { AS } from './foule-as.mjs';
import { MOYEN } from './foule-moyen.mjs';
import { NUL } from './foule-nul.mjs';
const rien = () => {}, muet = new Proxy({}, { get: () => rien });
export function partie(seed, bot, { max = 110, sans = [] } = {}) {
  let score = 0, over = 0, fini = false; const env = { rng: rng(seed), base: seed, n: 0, sans, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd: muet, fx: muet, vib: rien, score: n => { score = Math.round(n); }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: rien, up: rien }, mem = {}, dix = []; let t = 0, k = 0;
  while (!fini && t < max) { if (k++ % 6 === 0 && !over) bot(G, t, act, mem); G.update(STEP); if (!over) { t += STEP; dix[Math.floor(t / 10)] = score; } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix };
}
const xy = () => [20 + Math.random() * 360, 240 + Math.random() * 440], tous = p => (G, t, act, mem) => { if (t > (mem.n ?? 0.4)) { act.down(...p(mem, G)); mem.n = t + (mem.pas ?? 0.3); } };
const chapeau = (G, t, act, mem) => {                            // la recette : le premier qui porte le bon chapeau, sans regarder le reste
  const g = G.g; if (g.phase !== 'jeu') return; if (mem.v !== g.version) { mem.v = g.version; mem.n = t + 0.9; } if (t < mem.n) return; mem.n = t + 0.5; const l = g.b.gens.filter(p => !p.ko && !p.parti && p.look.h === g.cible.h), p = l[Math.floor(Math.random() * l.length)], [x, y] = place(g.b, p, g.T); act.down(x, y - 25 * g.b.s);
};
export const ROBOTS = {
  as: joue(AS), bon: joue(), moyen: joue(MOYEN), nul: joue(NUL), retard80: joue({ retard: 0.08 }), decale20: joue({ decale: 20 }), decale40: joue({ decale: 40 }), doubleTape: (G, t, act, mem) => { const b = mem.b2 ??= joue(), a = { down: (x, y) => { act.down(x, y); mem.re = [t + 0.1, x, y]; } }; if (mem.re && t >= mem.re[0]) { act.down(mem.re[1], mem.re[2]); mem.re = null; } b(G, t, a, mem); }, moyenRetard: joue({ ...MOYEN, retard: 0.08 }),
  jamaisOctave: joue({ octave: () => false }), toujoursOctave: joue({ octave: () => true }), pileOuFace: joue({ octave: () => Math.random() < 0.5 }), presse: joue({ confond: 0.6, c1: 0.06, lire: 0.3 }), prudent: joue({ confond: 0, rate: 0, c0: 0.06, c1: 0.3 }), chapeau,
  ...Object.fromEntries(['copie', 'danse', 'nuit', 'ronde', 'volte'].map(k => ['ignore-' + k, joue({ aveugle: [k] })])),
  devin: (G, t, act, mem) => { const g = G.g; if (g.phase !== 'jeu') return; if (mem.b !== g.b) { mem.b = g.b; mem.n = t + 0.45; } if (t < mem.n) return; const p = g.b.oct ? g.b.gens.find(q => q.oct && !q.parti) : g.b.gens.find(q => q.moi), [x, y] = place(g.b, p, g.T); act.down(x, y - 25 * g.b.s); mem.n = t + 0.3; },
  hasard: (G, t, act, mem) => { if (t > (mem.n || 0)) { act.down(...xy()); mem.n = t + 0.2 + Math.random() * 0.3; } }, metronome: tous(mem => { mem.i = (mem.i || 0) + 1; return [40 + (mem.i % 7) * 53, 270 + (Math.floor(mem.i / 7) % 7) * 65]; }), martele: (G, t, act) => act.down(200, 455), balaie: (G, t, act, mem) => { mem.i = (mem.i || 0) + 1; act.down(20 + (mem.i * 23) % 360, 250 + (mem.i * 7) % 430); },
  premier: (G, t, act, mem) => { if (!mem.f) { mem.f = 1; act.down(...G.hint); } }, inactif: rien,
};
function preuve() {                                              // unicité, distance au voisin, part visible de la cible
  let n = 0, faux = 0, pres = 1e9, cache = 1, bas = 0, haut = 1e9, noir = 0; const vis = [], loin = [];
  for (let e = 0; e < 60; e++) for (const q of programme(rng(e * 7919 + 5))) {
    const b = tableau(q), moi = b.gens.find(p => p.moi); n++; if (b.gens.filter(p => p.moi).length !== 1) faux++;
    if (b.k !== 'danse' && b.gens.some(p => !p.moi && !p.oct && pareil(p.look, b.cible))) faux++; if (b.k === 'copie' && b.gens.some(p => !p.moi && p.apres.h < 0)) faux++; let sombre = 0, suite = 0;
    for (let T = 0; T < 8; T += b.k === 'ronde' ? 0.4 : b.k === 'nuit' ? 0.1 : 8) {
      const [x, y] = place(b, moi, T), s = b.s, L = b.gens.filter(p => p !== moi).map(p => place(b, p, T)); if (eclaire(b, moi, T)) suite = 0; else sombre = Math.max(sombre, suite += 0.1); if (b.k === 'nuit' && T) continue;
      const d = Math.min(...L.map(p => Math.hypot(p[0] - x, p[1] - y))); pres = Math.min(pres, d); loin.push(d); bas = Math.max(bas, y); haut = Math.min(haut, y - 68 * s);
      // Points de la cible (chapeau, visage, objet) contre ceux qui sont devant : chapeau large, casque, corps
      const zone = [[0, -65, 11, 10], [0, -32, 13, 13], [(b.cible.o < 0 ? 0 : 21) * b.cible.m, -28, 8, 14]]; let v = 0, tot = 0;
      for (const [cx, cy, rx, ry] of zone) for (let i = 0; i < 40; i++) { const a = i * 2.4, r = Math.sqrt(i / 40), X = x + (cx + Math.cos(a) * r * rx) * s, Y = y + (cy + Math.sin(a) * r * ry) * s; tot++; if (!L.some(([u, w]) => w > y && (Math.hypot((X - u) / 20, (Y - w + 57 * s) / 15) < s || Math.hypot(X - u, Y - w + 32 * s) < 14 * s || (Math.abs(X - u) < 20 * s && Y > w - 28 * s && Y < w)))) v++; }
      vis.push(v / tot); cache = Math.min(cache, v / tot);
    }
    if (b.k === 'nuit') noir = Math.max(noir, sombre);
  }
  vis.sort((a, b) => a - b); loin.sort((a, b) => a - b); console.log(`${n} tableaux, réponses doubles ou absentes : ${faux} | voisin le plus proche : min ${pres.toFixed(0)} px, médiane ${loin[loin.length >> 1].toFixed(0)} | part visible : min ${(cache * 100).toFixed(0)} %, 1 % des cas sous ${(vis[Math.floor(vis.length * 0.01)] * 100).toFixed(0)} %, médiane ${(vis[vis.length >> 1] * 100).toFixed(0)} % | chapeau le plus haut y ${haut.toFixed(0)}, pieds les plus bas ${bas.toFixed(0)} | nuit : au plus ${noir.toFixed(1)} s de suite sans lumière`);
}
if (process.argv[1]?.endsWith('foule-robots.mjs')) {
  if (process.argv[2] === 'preuve') preuve(); else {
    const J = +(process.argv[2] || 12), N = +(process.argv[3] || 4), noms = process.argv[4]?.split(',').filter(Boolean) || Object.keys(ROBOTS), sans = (process.argv[5] || '').replace('sans=', '').split(',').filter(Boolean), q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
    for (const nom of noms.length ? noms : Object.keys(ROBOTS)) {
      const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let i = 0; i < N; i++) l.push(partie(20270101 * 7 + j * 7919 + (process.argv.includes('essais') ? i * 7919 * 31 : 0), ROBOTS[nom], { sans })); R.push(...l); jours.push(q(l.map(r => r.score).sort((a, b) => a - b), 0.5)); }
      const S = R.map(r => r.score).sort((a, b) => a - b), T = R.map(r => r.t).sort((a, b) => a - b), m = f => R.reduce((s, r) => s + f(r.g), 0) / R.length, ks = {};
      for (const r of R) for (const [k, u] of r.g.journal) (ks[k] ??= []).push(u);
      console.log(nom.padEnd(14), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(T, 0.1).toFixed(0), q(T, 0.5).toFixed(0), 'max', T.at(-1).toFixed(0), '| trouvés', m(g => g.n).toFixed(1), 'erreurs', m(g => g.erreurs).toFixed(1), 'Octave', m(g => g.octaves).toFixed(1), 'série', m(g => g.meilleure).toFixed(1), '| jours', Math.min(...jours), Math.max(...jours), R.every(r => r.fini) ? '' : 'PAS FINI',
        process.argv.includes('dix') ? '| dix ' + [...Array(9).keys()].map(i => Math.round(R.reduce((s, r) => s + ((r.dix[i] ?? r.score) - (i ? r.dix[i - 1] ?? r.score : 0)), 0) / R.length)).join(' ') : '', process.argv.includes('genres') ? '| ' + Object.entries(ks).map(([k, l]) => `${k} ${q(l.sort((a, b) => a - b), 0.5).toFixed(1)} s`).join(', ') : '');
    }
  }
}
