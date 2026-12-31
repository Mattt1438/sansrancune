// Mesure : node test/bots/fanfare-robots.mjs [jours] [parties par jour] [robot,robot…] [sans=chut,noir…] ; robot « son » : vérifie les notes jouées.
import { create, P } from '../../public/games/fanfare.js';
import { rng, STEP } from '../../public/core.js';
import { joue } from './fanfare.mjs';
import { MOYEN } from './fanfare-moyen.mjs';
import { NUL } from './fanfare-nul.mjs';
import { AS } from './fanfare-as.mjs';
if (process.env.P) Object.assign(P, JSON.parse(process.env.P));   // essayer un réglage sans toucher au jeu
const rien = () => {}, muet = new Proxy({}, { get: (_, k) => k === 'ac' ? null : rien });
export function partie(seed, bot, { max = 100, sans = [], k = 0, snd = muet } = {}) {
  let score = 0, over = 0, fini = false, t = 0; const env = { rng: rng(seed), base: seed, n: 0, sans, pal: {}, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, snd, fx: muet, vib: rien, score: n => { score = Math.round(n); }, side: rien, end: d => { over ||= d; } };
  const G = create(env), act = { down: (x, y) => { if (!over) G.down(x, y); }, move: rien, up: (x, y) => { if (!over) G.up(x, y); } }, mem = { r: rng(seed * 31 + k * 7907 + 5) }, dix = [];
  while (!fini && t < max) { if (!over) bot(G, t, act, mem); G.update(STEP); if (!over) { t += STEP; dix[Math.floor(t / 10)] = score; } else if ((over -= STEP) <= 0) fini = true; }
  return { score, t, fini, g: G.g, dix };
}
const bat = act => { act.down(200, 480); act.up(200, 480); }, rythme = f => (G, t, act, m) => { if (t >= (m.p ?? 0.3)) { m.p = t + f(m.r, G.g); bat(act); } };
const temps = (f, sd = 0.01) => (G, t, act, m) => { const g = G.g; if (g.phase === 'attente') return bat(act); const T = g.part.T; m.i ??= 1; while (T[m.i] < g.t - 0.05) m.i++; if (g.t >= T[m.i] - 0.004) { if (f(m.i, g)) bat(act); m.i++; } };
export const ROBOTS = {
  parfait: joue({ sd: 0, oubli: 0, croche: 0, bonnet: 0, vide: 0, solo: 16 }), as: joue(AS), bon: joue(), moyen: joue(MOYEN), nul: joue(NUL),
  bon60: joue({ retard: 0.06 }), bon80: joue({ retard: 0.08 }), moyen80: joue({ ...MOYEN, retard: 0.08 }), nul80: joue({ ...NUL, retard: 0.08 }), avance60: joue({ retard: -0.06 }), doubleTape: (G, t, act, m) => { const b = joue(), n = t; if (m.d && n >= m.d) { m.d = 0; act.down(200, 480); act.up(200, 480); } (m.b ??= b)(G, t, { ...act, down: (x, y) => { act.down(x, y); m.d = n + 0.05; } }, m); },
  sansSolo: joue({ solo: 0 }), solo4: joue({ solo: 4 }), solo8: joue({ solo: 8 }), solo16: joue({ solo: 16 }), moyenSolo16: joue({ ...MOYEN, solo: 16 }), moyenSolo0: joue({ ...MOYEN, solo: 0 }), nulSolo16: joue({ ...NUL, solo: 16 }), nulSolo0: joue({ ...NUL, solo: 0 }),
  ignoreBonnet: joue({ bonnet: 1 }), bonnetHasard: joue({ bonnet: 0.5 }), lacheTout: joue({ tient: false }), ignorePanne: joue({ panne: false }), auHasard: joue({ bonnet: 0.5, choix: r => Math.floor(r() * 17) }), sansCroche: joue({ croche: 1 }),
  inactif: (G, t, act, m) => { if (!m.a) { m.a = 1; bat(act); } }, jamais: rien, appuye: (G, t, act, m) => { if (!m.a) { m.a = 1; act.down(200, 480); } },
  martele: rythme(() => 0.1), martele6: rythme(() => 0.16), metro500: rythme(() => 0.5), metro300: rythme(() => 0.3), hasard: rythme(r => 0.2 + r() * 0.3), hasardLent: rythme(r => 0.3 + r() * 0.7),
  chaqueTemps: temps(i => i % 2 === 0), chaqueCroche: temps(() => true), unTempsSurDeux: temps(i => i % 4 === 0), tempsFort: temps(i => i % 8 === 0),
};
const q = (l, p) => l[Math.min(l.length - 1, Math.floor(l.length * p))];
// Écoute sans oreille : voix simultanées, volume cumulé, demi-tons frottés entre deux notes qui se chevauchent.
export function ecoute(seed, bot) {
  let G = null; const V = [], snd = new Proxy({}, { get: (_, k) => k === 'ac' ? null : k === 'tone' ? (f, d, o = {}) => V.push({ f, d, v: o.v ?? 0.12, t: (G?.t ?? 0) + (o.at || 0), to: o.to, type: o.type }) : k === 'noise' ? (d, o = {}) => V.push({ d, v: o.v ?? 0.08, t: (G?.t ?? 0) + (o.at || 0) }) : rien });
  const r = partie(seed, (J, ...a) => { G = J.g; bot(J, ...a); }, { snd }), pas = 0.02; let mv = 0, mg = 0, frot = 0, paires = 0, sv = 0, c = 0; const son = V.filter(v => v.f && !v.to);
  for (let t = 0; t < r.t; t += pas) { const l = V.filter(v => v.t <= t && v.t + v.d * 0.7 > t); mv = Math.max(mv, l.length); sv += l.length; c++; mg = Math.max(mg, l.reduce((s, v) => s + v.v * (1 - (t - v.t) / v.d), 0)); }
  for (let i = 0; i < son.length; i++) for (let j = i + 1; j < son.length; j++) { const a = son[i], b = son[j], o = Math.min(a.t + a.d * 0.6, b.t + b.d * 0.6) - Math.max(a.t, b.t); if (o < 0.05) continue; paires++; const e = Math.abs(12 * Math.log2(a.f / b.f)) % 12, k = Math.min(e, 12 - e); if (k > 0.5 && k < 1.5) frot++; }
  const f = son.map(v => v.f); return { notes: V.length, voixMax: mv, voixMoy: +(sv / c).toFixed(1), gainMax: +mg.toFixed(2), frottements: `${frot}/${paires}`, grave: Math.round(Math.min(...f)), aigu: Math.round(Math.max(...f)) };
}
if (process.argv[1]?.endsWith('fanfare-robots.mjs')) {
  const J = +(process.argv[2] || 12), N = +(process.argv[3] || 4), noms = process.argv[4]?.split(',') || Object.keys(ROBOTS), sans = (process.argv[5] || '').replace('sans=', '').split(',').filter(Boolean), graine = j => 20270101 * 7 + j * 7919;
  if (noms[0] === 'son') { for (let j = 0; j < J; j++) console.log('jour', j, 'as', JSON.stringify(ecoute(graine(j), ROBOTS.as)), j < 2 ? 'débutant ' + JSON.stringify(ecoute(graine(j), ROBOTS.nul)) : ''); process.exit(); }
  for (const nom of noms) {
    const R = [], jours = []; for (let j = 0; j < J; j++) { const l = []; for (let k = 0; k < N; k++) l.push(partie(graine(j), ROBOTS[nom], { sans, k })); R.push(...l); jours.push(q(l.map(r => r.score).sort((a, b) => a - b), 0.5)); }
    const S = R.map(r => r.score).sort((a, b) => a - b), D = R.map(r => r.t).sort((a, b) => a - b), m = f => (R.reduce((s, r) => s + f(r.g), 0) / R.length).toFixed(1);
    console.log(nom.padEnd(13), 'score', q(S, 0.1), q(S, 0.5), q(S, 0.9), 'max', S.at(-1), '| durée', q(D, 0.1).toFixed(0), q(D, 0.5).toFixed(0), 'max', D.at(-1).toFixed(0), '| finis', Math.round(R.filter(r => r.g.gagne).length / R.length * 100) + '%', '×' + m(g => g.mult), '| pile', m(g => g.n.pile), 'parf', m(g => g.n.parfait), 'bien', m(g => g.n.bien), 'manq', m(g => g.n.manque), 'vide', m(g => g.n.vide), 'révl', m(g => g.n.reveil), 'couac', m(g => g.n.couac), 'roul', m(g => g.n.roule), 'solo', m(g => g.soloPts), '| jours', Math.min(...jours), Math.max(...jours), R.every(r => r.fini) ? '' : 'PAS FINI', '| dix', [...Array(8).keys()].map(i => Math.round(R.reduce((s, r) => s + ((r.dix[i] ?? r.score) - (i ? r.dix[i - 1] ?? r.score : 0)), 0) / R.length)).join(' '));
  }
}
