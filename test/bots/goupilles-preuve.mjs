// Preuve des tableaux, sans navigateur : node test/bots/goupilles-preuve.mjs [variantes] [tirages au hasard]
// 1. L'ordre prévu réussit toujours, prudent (tout est calme) ou pressé (attentes du gabarit). 2. Dès le tableau 2, le hasard échoue au moins quatre fois sur dix (vérifié à partir de 40 tirages).
// 3. Aucune règle fixe (« l'eau d'abord, le carburant à la fin, jamais la lave »...) ne réussit plus de 60 % des gabarits. 4. Aucune impasse muette : carburant lâché, plus rien à gagner, aucun message.
// 5. D'un essai à l'autre, jamais deux fois de suite le même gabarit au même niveau.
import { GABARITS, miroir, monde, pas, tire, pct, choix } from '../../public/games/goupilles.js';
import { rng, STEP } from '../../public/core.js';
export function essai(sp, ordre, attente = 1.6, max = 14) {       // ordre : [nom, attente, nom, ...] ou [nom, nom...]
  const m = monde(sp); let dt = 0.3; ordre = ordre.slice();
  for (let i = 0; i < max / STEP && !m.etat; i++) {
    if (ordre.length && (dt -= STEP) <= 0) { const id = ordre.shift(); tire(m, m.pins.find(p => p.id === id)); dt = typeof ordre[0] === 'number' ? ordre.shift() : attente; }
    pas(m); m.ev.length = 0;
  }
  return m;
}
const nom = (i, j) => `${i + 1}${'abcdefgh'[j]}`, avance = (m, s) => { for (let i = 0; i < s / STEP && !m.etat; i++) { pas(m); m.ev.length = 0; } return m; };
const copie = m => Object.assign(structuredClone({ ...m, sp: 0 }), { sp: m.sp });
// Tous les ordres possibles, une goupille par 1,1 s. fins : ordre -> 'gagne' | 'rate' | '' (rien ne se passe)
function arbre(sp) {
  const fins = {}, muets = [];
  const visite = (m, l) => { let bon = false; for (const { id, tire: deja } of m.pins) {
    if (deja) continue; const c = copie(m), k = [...l, id]; tire(c, c.pins.find(p => p.id === id)); avance(c, 1.1);
    if (c.etat) { fins[k] = c.etat; bon ||= c.etat === 'gagne'; continue; }
    const f = avance(copie(c), 9); fins[k] = f.etat; const g = visite(c, k) || f.etat === 'gagne'; bon ||= g;
    if (!g && !f.etat && c.pins.every(p => p.tire || !['a', 'b', 'mal'].includes(p.id))) muets.push(k.join('-'));
  } return bon; };
  visite(monde(sp), []); return { fins, muets };
}
const FAM = { noie: 'eau', b: 'a', mal: 'a', trappe: 'porte', grille: 'lave' }, perms = l => l.length < 2 ? [l] : l.flatMap((x, i) => perms(l.toSpliced(i, 1)).map(p => [x, ...p]));
function regle(o, { ids, fins }) { const l = []; let r; for (const f of o) for (const id of ids) if ((FAM[id] || id) === f) { l.push(id); const e = fins[l]; if (e === undefined) return r === 'gagne'; if ((r = e) === 'rate') return false; } return r === 'gagne'; }

if (import.meta.main) {
  const NV = +(process.argv[2] || 4), NH = +(process.argv[3] || 12); let mal = 0; const arbres = [];
  GABARITS.forEach((l, niv) => l.forEach((g, j) => {
    const noms = s => s.sol.filter(x => typeof x === 'string'); let ko = {}, tp = 0, tv = 0, pm = 1, h = 0, nh = 0, n = 0;
    for (let v = 0; v < NV; v++) {
      const r = rng(v * 977 + niv * 31 + j); let s = g(r); if (v & 1) s = miroir(s);
      const a = essai(s, noms(s), 1.9), b = essai(s, s.sol), c = essai(s, s.sol.map(x => x > 0 ? x + 0.6 : x)); n = a.pins.length;     // c : suivre l'aide clignotante avec 0,4 s de réaction
      for (const [k, m] of [['calme', a], ['pressé', b], ['aide', c]]) { if (m.etat !== 'gagne') { mal++; ko[k + ' : ' + (m.raison || 'blocage ' + m.dans + '/' + m.total)] = 1; } else pm = Math.min(pm, pct(m)); }
      tp += a.t / NV; tv += b.t / NV;
      for (let q = 0; q < NH / NV; q++) { nh++; if (essai(s, r.shuffle(s.pins.map(p => p[0])), 0.8 + r()).etat === 'gagne') h++; }
      if (v < 2) { const t = arbre(s); if (t.muets.length) { mal++; ko['impasse muette ' + t.muets.slice(0, 3).join(' ')] = 1; } if (niv) arbres.push({ nom: nom(niv, j), ids: s.pins.map(p => p[0]), fins: t.fins }); }
    }
    if (niv && nh >= 40 && h / nh > 0.6) { mal++; ko['le hasard réussit trop'] = 1; }
    console.log(`${nom(niv, j)}  goupilles ${n}  calme ${tp.toFixed(1)} s  pressé ${tv.toFixed(1)} s  pct mini ${pm.toFixed(2)}  hasard ${(100 * h / nh).toFixed(0)} %  ${Object.keys(ko).join(' | ')}`);
  }));
  const regles = perms(['eau', 'roc', 'pepin', 'porte', 'a', 'lave']).flatMap(o => [o, o.slice(0, 5)]).map(o => [arbres.filter(a => regle(o, a)).length / arbres.length, o]).sort((a, b) => b[0] - a[0]);
  console.log(`meilleure règle fixe : ${(100 * regles[0][0]).toFixed(0)} % des tableaux 2 à 8 (${regles[0][1].join(', ')})`); if (regles[0][0] > 0.6) { mal++; console.error('une règle fixe suffit'); }
  for (let niv = 0; niv < GABARITS.length; niv++) for (let e = 0, av = -1; e < 60; e++) { const c = choix(1234567 + e * 7919, niv); if (c === av) { mal++; console.error('gabarit répété, niveau', niv + 1, 'essai', e); } av = c; }
  if (mal) { console.error(mal + ' échec(s)'); process.exit(1); }
}
