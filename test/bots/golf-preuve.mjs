// node test/bots/golf-preuve.mjs : chaque trou, chaque variante, chaque miroir se joue en un coup, avec de la marge.
// Trou mobile ou barre : on vérifie six instants du cycle, au moins quatre doivent offrir un coup direct tolérant.
import assert from 'node:assert/strict';
import { TROUS, LIGNE, trou, essai } from '../../public/games/golf.js';
const D = Math.PI / 180, NA = 120, NP = 14; let pire = [9, ''], n = 0;
for (const id in TROUS) for (const v of [0, 1, 2]) for (const flip of [false, true]) {
  const h = trou(id, v, flip), per = h.va ? h.va[2] : h.or ? Math.PI * 2 / Math.abs(h.or[3]) : h.ba ? Math.PI / Math.abs(h.ba[3]) : 0, [a, p] = LIGNE[id][v];
  if (!per) assert.equal(essai(h, ...h.tee, (flip ? 180 - a : a) * D, p).fin, 1, `${id} ${v} : la ligne des étoiles rate`);
  let bons = 0; const essais = per ? 6 : 1;
  for (let k = 0; k < essais; k++) {
    const ok = new Set(), T = per * k / 6; let best = 0;
    for (let i = 0; i < NA; i++) for (let j = 3; j <= NP; j++) if (essai(h, ...h.tee, i * 360 / NA * D, j / NP, T).fin === 1) ok.add(i * 50 + j);
    for (const q of ok) { let m = 0; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) m += ok.has(((Math.floor(q / 50) + x + NA) % NA) * 50 + q % 50 + y); best = Math.max(best, m); }
    if (best >= 4) { bons++; if (best < pire[0]) pire = [best, `${id} ${v}`]; }
  }
  n++; assert.ok(bons >= (per ? 4 : 1), `${id} ${v} ${flip ? 'miroir' : ''} : ${bons} instants jouables sur ${essais}`);
}
console.log(`${n} trous faisables en un coup. La plus serrée : ${pire[1]}, ${pire[0]} voisins sur 9.`);
