// Fabrique la banque de paillasses de Fioles : node test/bots/fioles-banque.mjs [par niveau] [niveau] > banque.txt
// Chaque paillasse a exactement le même nombre de versements à la meilleure solution qui sert toutes les commandes (par), et une solution plus courte
// qui les ignore : servir est un vrai choix. Entre plusieurs ordres possibles, on garde celui qu'un joueur sourd aux commandes sert le moins (`sourd`, dès la 2e). Une paillasse : fioles séparées par « . » (fond d'abord, * gelée, n étroite), puis « / » et l'ordre des commandes.
import { rng } from '../../public/core.js';
import { choisit } from './fioles.mjs';
import { ICE, THIN, GAZ, coups, verse, soluble, court, fini, PLAN } from '../../public/games/fioles.js';
const N = +(process.argv[2] || 20), SEUL = +process.argv[3], cpu = () => process.cpuUsage().user / 1e6, code = s => s.map(v => (v & ICE ? '*' : '') + (v & THIN ? 'n' : '') + (v & 0xffff ? (v & 0xffff).toString(16).split('').reverse().join('') : '')).join('.');
const runs = l => l.reduce((a, c, i) => a + (i % 4 === 0 || l[i - 1] !== c), 0);
function donne(r, o) {
  const l = r.shuffle([...Array.from({ length: o.col * 4 }, (_, i) => 1 + (i >> 2)), ...o.gaz ? [GAZ, GAZ] : []]);
  for (let k = 0; k < 400 && runs(l) > o.runs; k++) { const a = r.int(0, l.length - 1), b = r.int(0, l.length - 1), z = runs(l); [l[a], l[b]] = [l[b], l[a]]; if (runs(l) > z) [l[a], l[b]] = [l[b], l[a]]; }
  const s = []; while (l.length) s.push(l.splice(0, 4).reduce((a, c, i) => a | c << 4 * i, 0));
  if (s.some(v => (v & 0xffff) === (v & 15) * 0x1111 || /88/.test(v.toString(16)))) return null;
  for (const i of r.shuffle(s.map((v, i) => i).filter(i => s[i] > 0xfff)).slice(0, o.glace || 0)) s[i] |= ICE;
  for (let k = 0; k < o.vides; k++) s.push(0); if (o.fin) s.push(THIN); return s;
}
// Part des parties jouées au hasard qui tombent dans une impasse.
function piege(s0, r, n = 24) { const vie = new Set(), mort = new Set(); let d = 0; for (let q = 0; q < n; q++) { const s = s0.slice(); for (let m = 0; m < 80 && !fini(s); m++) { const l = coups(s); if (!l.length) { d++; break; } const [i, j, a] = r.pick(l); verse(s, i, j, a); const v = soluble(s, vie, mort, 700); if (v === undefined) return 9; if (!v) { d++; break; } } } return d / n; }
// Part des commandes servies dans l'ordre par quelqu'un qui verse bien sans jamais les regarder, plus la moitié de ses chances de servir tôt le client pressé.
const SOURD = [1, 0.36, 0.36, 0.36, 0.36, 0.36, 0.36], TETE = { prof: 1, bruit: 2.5, sert: 0 };
function chance(s0, f, r, vip, n = 14) { let ok = 0, tot = 0; for (let q = 0; q < n; q++) { const g = { s: s0.slice(), H: s0.map(() => 0), file: f.slice(), permis: () => 1 }; for (let m = 0; m < 40 && !fini(g.s); m++) { const l = choisit(g, TETE, r); if (!l) break; const x = verse(g.s, l[1], l[2]); if (x && x !== GAZ) { if (vip && x === f[1] && g.file.length > f.length - 2) tot++; if (g.file[0] === x && g.file.length > 1) ok++; g.file = g.file.filter(c => c !== x); } } } return ok / n / (f.length - 1) + tot / n * 0.5; }
PLAN.forEach((o, niv) => {
  if (SEUL && SEUL !== niv + 1) return;
  const r = rng(977 + niv * 31), out = new Set(); let tours = 0, P = 0, C = 0, t0 = cpu();
  while (out.size < N && cpu() - t0 < 40) {
    tours++; const s = donne(r, o); if (!s || !soluble(s, new Set(), new Set(), 700)) continue;
    const libre = court(s, null, 4e4)?.length; if (!libre || libre > o.par - o.prix[0] || libre < o.par - o.prix[1]) continue;
    const d = piege(s, r); if (d < o.piege[0] || d > o.piege[1]) continue;
    let best = SOURD[niv], file; for (let q = 0; q < 14; q++) { const f = r.shuffle(Array.from({ length: o.col }, (_, i) => i + 1)); if (court(s, f, 4e4)?.length !== o.par) continue; const c = chance(s, f, r, o.vip); if (c <= best) { best = c; file = f; } }
    if (file) { out.add(code(s) + '/' + file.join('')); P += d; C += best; }
  }
  console.error(`niveau ${niv + 1} : ${out.size} paillasses, ${tours} donnes, impasses au hasard ${(P / out.size * 100).toFixed(0)} %, servies sans regarder ${(C / out.size * 100).toFixed(0)} %, ${(cpu() - t0).toFixed(0)} s`);
  console.log(`  '${[...out].join(' ')}',`);
});
