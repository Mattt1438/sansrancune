// Coup de peinture : la boule file tout droit jusqu'au mur et peint le sol. Plateau couvert, il se retourne et devient un tableau.
import { TAU, clamp, lerp, ease, back, light, dark, mix, nf, rng, label, FONT } from '../core.js';
import { octave, pepin } from '../perso.js';

const INK = '#1b1035', FLOOR = '#fffafd', TIME = 68, HW = 15, SPEED = 27, CX = 200;
// Peinture, lettres de tableau trop proches d'elle, murs qui la font ressortir, et ce qui la noie (murs ou deuxième peinture : écart Lab sous 40).
export const PAINT = [['#ff3d8b', 'rp', '#a58bf5', ''], ['#2f7bff', 'b', '#ffc65c', '#a58bf5 #6f97f7'], ['#ff7a1a', 'on', '#58c4cf', '#ffb000'], ['#12b368', 'gd', '#f79aca', '#9ad672'], ['#8b3dff', 'v', '#9ad672', ''], ['#ffb000', 'yo', '#6f97f7', '#ffc65c #ff7a1a']];
const PX = { k: INK, w: '#ffffff', r: '#ff3b4e', o: '#ff8a1f', y: '#ffd23f', g: '#22b866', d: '#0e7a46', b: '#2f7bff', c: '#8fe6ff', p: '#ff9ecb', v: '#8b4dff', n: '#9a5a33', s: '#ffd9b0' };
// Tableaux cachés sous les plateaux : « . » laisse voir la peinture du joueur.
const ART = {
  5: ['.r.r.rrrrrrwrrrrrrrr.rrr...r..', '..y....y..yyyyy.yyy..yyy.y...y', '.vvv.vwvvvvvvwv.sss..sks..sss.', '..w....wr...wrr..n..nnnnn.nnn.',
    '..y....g...ggg..gdg.ggggg..n..', 'k...kkk.kkkkkkkkykykkkpkk.kkk.', '.yyy.yyy..yy...yy..yyyyyy.yyy.', '.y.y...y..rryrryyyyyrryrrrryrr'],
  6: ['.yyyy.yyyyyyykyykyyyyyyyykyykyyykkyy.yyyy.', '..rr...rrrr.rrrrrr.wwww..wcwn..wwwn.gggggg', '..pp...pwpw.pppppp...k.....k...k.k....kk..', '...n....ng...rrrr.rwrrrrrrrrrr.rrrr...rr..',
    '.o..o..oooo.okookookookoowppwo.oooo...oo..', 'gg.gg..ggg...ooo...owo...ooo....o.....o...', '.kkkk..kyyk..kyyk.kyyyykkyyyykkkkkkk..yy..'],
  7: ['...r.....rrr....www....wbw....www...rwwwr..r.o.r....y...', '.........rrr...rrrrr..rwrwr..rkrkr..rrrrr.rrrrrrrr.r.r.r', '..www...wwwww..wkkkw..kwkwk..wkkkw..ooooo.w.ooo.w..o.o..', '...ggg...g..g..g...g..rr..rrrrrrrrrrwrrwrrrrr.rrr.......',
    '.........yyy...yykyy.ooyyyy...yyy...yyyyyy.yyyyy...o.o..', '..ppp...ppppp..pwppp..ppppp..nynyn...yny....nyn.....y...', '.........vvv...vvpvv..vvvvvy.vvyyy.yyyvvv...vvv.........', '...g....g.g....g.g.g..ggg.g....ggg....g....ooooo...ooo..',
    '..r.r...rryrr...yyy...rryrr...r.r.....g....g.g.g...ggg..', '...y......k....ccccc..ckckc..ccccc..cwwwc..ccccc...k.k..', '.........ooo.o.oooooookoooo..oooooo..ooo.o..............'],
};

// Plateaux trouvés et triés par recherche (test/bots/peinture-banque.mjs) : meilleur nombre de coups connu, glouton nettement plus cher, jamais bloqués.
export const BANK = [
  ['......###..##1......####.####.', '##.##..1..##.#.##.#.##.#.##...', '1...####.###..###..###..###...', '......###..###..###.....1#....', '####..1##.#.##.#.##.#.##.#....',
    '###.####.####.1......##.#....#', '....#.##.#.##.#1...#.####.....', '##...##.#.##.#.##.#.####.....1', '##...##.#.##.#..1...##.####.##', '....#.##.#.##.#..1..###.####.#',
    '###.....1#.##.#.##.#.##.#....#', '......####.####1...#.##.#....#', '......###..###..1##...##.####.', '.####.####.1###......###......', '....#.##.#.##.#....1.####.####',
    '##...##.#.##.#.##1..##.##...##', '.....#.1#.#.##.#.##.#.##.#....', '#....#.##.#.##.#.##.1.###..###', '......###..###..##1......####.', '#....#.##.#.##..1....####.####',
    '##...##.#.##.#.##.#.##.1....##', '#....#.##.#.##.1.##......#.###', '....#.##.#...1####.####.####..', '#....#.##.#.##.#.##.#.##..1##.'],
  ['###.##.......##1#..##.#..##.#..##.#..<..#.', '.......#####..1..#.###.#.###.#.###.#...<.#', '....##.##.#.<##1#..##.#..##.#..####.......',
    '#.....#####....1v..##.##.##.##.##.##....##', '...###<#.##..#.##..#.##..1.##..####.......', '#....##.##.##.##.##.##.#..##.#..##.#>1....',
    '###...###.#..##.#..##.#.1.....^##.##....##', '###...###.#..##.#..##.#v.##.#.1...#.#####.', '#....1#.###.#.###.#.###.#.###..v......####',
    'v.....#.###.#..##.#..##.#1.##.##.##.##....', '.......##.##.#..##.#..##.#..##.#.1##.v.###', '......1.###.#.###.#.###.#<###.#.....#####.',
    '.#.###.#.###.#.###.#.###1#.....####.>.....', '>......####..##.#..##1#.....#.#####.#####.', '#.....#####.1...#..####..####..####...v...',
    '#.....#.#####.#####.####>1...##.##.##....#', '...1##.#####.#####......#.###.#.###.#v....', '.......####..####...1....#####.#####....v#',
    '.....#####.#####.1####.........###.#....^#', '#..###..1...##.##.##.##.##.##.##v##.##....', '#.#####.#####.....#.###.#.###.1.###.....^.',
    '.#####.......####.........####^.####.1####', '###.##......1.<.#.###.#.###.#.###.#.###...', '####.#####.#####.##....1..##^#.###.#.....#'],
  ['##..x.##.##..#.##..#.##..#1##..#.##...x...', '......#####.1....x.####..####..####..x....', '.#####..x...#1###.#x###.#.###.#.###.#.....',
    '......#####.#####....x1..####..####......x', '......#####.##.1.x##.##.##.##x##.##.##....', '......x##1.#.###x#.###.#.###.#.###.#.....#',
    '....##.##.##.##x##.##1##.##.##......###x##', '##x.#.##..#.1..x#.###.#.###.#.###.#.###...', '#x....#.###.#.###......x#.#####1#####.####',
    '###...###.#.###.#.###.#.###.#....x..#1x.##', '....##.##.##.##x.1.....####.#####.#####x##', '......##1.#.###.#.###x#.###.#.###.#.###.x.',
    '1#####..####.x####..####x.....#.###.#.....', '......#####.#####.#....x#.##x.#1##..####..', '....x..####..####..####..####.....x..1####',
    '#..x..#.###.#.###.#.###x......#1#####.####', '1...#####.#####.#####.##.......##x##x...##', '..x###.#.....#.##..#.##..#.##..#.##..x.1..',
    '##....#####.#####.#####..1..xx.####.......', '.......####..####..##1#..##.#.x........x##', '#1..x.#.###.#.###...###...###...###..x....',
    '####1#......x###.#.###.#.###.#.###......x.', '......1..##.##x##.##.##.##.##.##.##.##.x..', '...###.#.###.#.###.#.##..#x##..#1##x......'],
  ['##@...###.##.#........#.##@#.#.##.#.#.##.#.1.##.#......#', '.....@#.####.#@..##.##.###.##1###.##.###..#.####.#......', '##........@.##.#.#.##.#.#.##.#.#.##.#.#.##.#.#1##@...###',
    '######.######.#.1..#.####.#.........###.##.###@#@.......', '..1.....######.######.#...@#.#.##.#.#.##.#..@##.######..', '######.###..#.###..#.@....#..##1##..##...@.##.###....###',
    '@....##.###.##.......####@1.#.####.#.####.#.####.#......', '.....@#.####.1@....##.###.##.###.##.###.##.....##.######', '....###.#@.....#.###..#.###..#.###.@#.....#####1.######.',
    '###...1###.###........##.##..##.#...##.###.##@###@...###', '##.######1######.#@##.......##.###.........#.@###...####', '######......#..###1.@......@####.#.####.#.####.#.####...',
    '........#@###..#####..#####..##.....##1#@.....##.######.', '......@.#####..#####..#.1....##.##.@...##.###.##.###.###', '#@.....#...@#.##1###......#.####.#.####.#.####.#.####...',
    '#..1@##.@......###.##.###.##.###.##.###.##......#.######', '........####.#.####.#.####.#....@.#.1###.#.##@..#....###', '#.........@##..#####..#####..#@.....######.###.##....1##',
    '#@...#########......@.#####..1.......#####..#####..#####', '1..####.#.#...@@.#.###..#.###..#.###..#.####.#.####...##', '........#####......#.####.#.####.#.####.#.##1@.#.###.@##',
    '...####.#@.....#####..#####.....1...######.....@######.#', '.####@#.@.....1...#.#.####.#.####.#.####.#.####.#......#', '1....##.###.##.##@.##.###.##.###.##.......###@.#.##.....',
    '.######.#.#...1#.#.#..#.#.#..#.#.#..#..@#..#####.@......', '.1#####........#####..##.##@.##.##..##.##..##.##.@##....'],
  ['2..####.#.#....#.#.#..###.#..###.#..#...#..#.###.1......', '.##...#....#2#.##.#.#.##.#.#.##.#.#....#.#.####........1', '.#####.1#...#..#2#.#........#.##.###.##.###.....#####..#',
    '#........#.##...#.##.2.#.#..#.#.#..#.#.#.##.#1..##.###.#', '#......#.#.##.#...##.######.#...#..#.#.#.2#.1.#.#......#', '#.....##.###.#..1.#.####.2..#.#.#..#.#.#..#.#.####...###',
    '#..####....##2#.#.##.#.#....#.1#####.....##.###.##.....#', '###....#...##.#.####.#.###2........#.#.#.##.#...##...1##', '####..##.....##.###..#.####.#....2.#.####.1###........##',
    '###...####.#.###.2.......##..#......##.#.#.##.#.#1.....#', '##...##.....##.#.#...1#.#.#.##.#.#.##.#...#....###2.####', '#....##1.######.#..###.#..2.#.#..#.#.#.##.#...##.###....',
    '.......####.#.#2.#.#.##.#1#....#....###.##.###.##.....##', '#.######.##...#....#.######2.##.....##.#.#.##.#.#1.....#', '........######.#......#.###..#.###..#.###..#.#..1.2.#...',
    '....###.#1.###.....######.##......#.####2#......######..', '......#.####.#........2####.#......#.###..#.###..#.##1.#', '####...##....###.##2.#......#..##.##.###.#.1....#.######',
    '####....###.#......#...####...#.1#2#.#..#.#...##.######.', '######......2.####.#.####.#......#.1###.#...##.#........', '#.######..#####......##.###2....1...#.#.##.#...##...####',
    '#2.....#.####.#......#.#####.....##.######.....##.1.####', '##..2##...#.##.#.####.#.####.#......#.###..1.....##.####', '##...####.#.####.....2#.#.#....#.#.##1....####...#....##'],
  ['#...####.#....#.####.#.#..#.#..1.#.#v#..#.####.#......2.', '..######2....##.###..#.#.#..#<#.#..#1#.#..#...##.###....', '..######...>..#.###.##.....##.##.###.##.1##.....#####.2#',
    '####..#...#..#.###.>#.####.#....#.#.##.#.#...1#..###.2..', '......#1..##.#.#.##...#<.##..##.##......#..2##.#.####...', '#......#.1###.#.####.#.#2.#.#....#...#>##..##.....######',
    '.....##.###.#2.#......#...##..######.##.v.#.##.#.#....1.', '....###.#....1.#.####..<..##.##...#.####2#.........#####', '#.#####.........####.2.#....#.###..#.....####.#.####.1^#',
    '.######.#.v....#.#.#1.#.#.#..###.#..###....##2..#.....##', '.....##.###.##.....##v2##.##....####1#....#.####.#......', '##.....######.#..###1#......##.#.#.##.#.#..#.#.^..2.####',
    '#......#.####.#.#..1.#.#2.#....^.#.###....###.#.###....#', '##..<.#.#2##.#.#.##...#......#..###.######.......1.#####', '......####.#1.#...##.#2####.#....#.#..###.##.###.##....v',
    '###.>..###.##.#...#..#.2##.##...#..##..##.######.1......', '#...2.>..##..#......######.###....###.##.###...1###.####', '#...####.#.>###.#..##.....##.#.#.2#.#....#.##.###.##...1',
    '......##.###.#..#...#.##.###.##.##1.>...#.###....####2..', '.######.##...#.##.#.#.##.#.#..2..1###..#####.#...#...>..', '.....##.#......#####2.^.###..#.###..#.###..#....1...####',
    '#####..........#####...####.......#.1###.##.###2##....^#', '........####.2.####.#.#.##.#1..#..#.#.#.##...#.####..v##', '.....##.###.##.###2##.##.....1...#...##.#....###.##v....'],
];
/* ---------- Règles ----------
   Un plateau est une chaîne : # mur, . sol, 1 et 2 boules, x mur fissuré, @ téléporteurs, > v < ^ Octave et le côté où il marche.
   Un coup ne dépend que de la configuration (boules, Octave, murs tombés), jamais de la peinture : tout se vérifie par recherche. */
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
export function parse(s, w) {
  const h = s.length / w, B = { w, h, wall: [], crack: [], gate: [], floor: [], nb: [], b: [], o: -1, od: 0 };
  [...s].forEach((k, i) => {
    B.wall[i] = k === '#'; if (k === 'x') B.crack.push(i); if (k === '@') B.gate.push(i); else if (k !== '#') B.floor.push(i);
    if (k === '1') B.b[0] = i; if (k === '2') B.b[1] = i; const o = '>v<^'.indexOf(k); if (o >= 0) { B.o = i; B.od = o; }
    for (let d = 0; d < 4; d++) { const x = i % w + DX[d], y = Math.floor(i / w) + DY[d]; B.nb.push(x < 0 || y < 0 || x >= w || y >= h ? -1 : x + y * w); }
  });
  return B;
}
export const first = B => ({ b: B.b.slice(), o: B.o, od: B.od, br: 0 });
const solid = (B, S, c) => c < 0 || B.wall[c] || (B.crack.includes(c) && !(S.br >> B.crack.indexOf(c) & 1));
// Joue le coup d. → nouvelle configuration, trajet de chaque boule, Octave touché, murs brisés, case salie. null : rien ne bouge.
export function play(B, S, d) {
  const N = { b: S.b.slice(), o: S.o, od: S.od, br: S.br }, way = S.b.map(c => [c]), smash = [], pos = c => (c % B.w) * DX[d] + Math.floor(c / B.w) * DY[d];
  let hit = -1, dirt = -1;
  for (const i of S.b.map((c, i) => i).sort((a, b) => pos(S.b[b]) - pos(S.b[a]))) {   // la boule de tête d'abord : l'autre s'arrête derrière elle
    let c = S.b[i];
    for (let k = 0; ; k++) {
      if (k > 60) return null;
      const n = B.nb[c * 4 + d]; if (solid(B, S, n)) { const j = B.crack.indexOf(n); if (n >= 0 && j >= 0 && !(N.br >> j & 1)) { N.br |= 1 << j; smash.push([i, n]); } break; }
      if (N.b.some((q, j) => j !== i && q === n)) break;
      c = n; way[i].push(c); if (c === N.o) { N.o = -1; hit = i; }
      const g = B.gate.indexOf(c); if (g >= 0) { c = B.gate[1 - g]; way[i].push(c); }
    }
    N.b[i] = c;
  }
  if (way.every(w => w.length < 2) && !smash.length) return null;
  if (N.o >= 0) {                        // Octave fait un pas, ou demi-tour s'il est coincé
    const no = c => solid(B, N, c) || N.b.includes(c) || B.gate.includes(c); let n = B.nb[N.o * 4 + N.od];
    if (no(n)) { N.od = (N.od + 2) % 4; n = B.nb[N.o * 4 + N.od]; } if (!no(n)) N.o = n; dirt = N.o;
  }
  return { S: N, way, hit, smash, dirt };
}
export const SLOTS = [
  { w: 5, h: 6, cw: 58, ch: 53, opt: 5 },
  { w: 6, h: 7, cw: 53, ch: 49, opt: 6, say: 'Percute Octave, il salit !' },
  { w: 6, h: 7, cw: 53, ch: 49, opt: 7, say: 'Casse les murs fissurés !' },
  { w: 7, h: 8, cw: 47, ch: 45, opt: 7, say: 'Téléporteurs !' },
  { w: 7, h: 8, cw: 47, ch: 45, opt: 7, say: 'Deux boules à la fois !' },
  { w: 7, h: 8, cw: 47, ch: 45, opt: 8, say: 'Dernier tableau !' },
];
const flip = (s, w, k) => {              // quatre symétries : chaque plateau de la banque en vaut quatre
  let r = s.match(new RegExp(`.{${w}}`, 'g')); const m = { '>': '<', '<': '>' }, n = { v: '^', '^': 'v' };
  if (k & 1) r = r.map(l => [...l].reverse().map(c => m[c] || c).join('')); if (k & 2) r = r.reverse().map(l => [...l].map(c => n[c] || c).join(''));
  return r.join('');
};
// Les six plateaux d'une partie : toute la banque défile avant la première répétition, dans un ordre propre au jour.
export const deal = (base, n, seed) => SLOTS.map((s, k) => { const l = rng(base + k * 977 >>> 0).shuffle(BANK[k]); return { ...s, str: flip(l[n % l.length], s.w, rng(seed + k * 31 >>> 0).int(0, 3)) }; });
// Premier coup du plus court chemin vers une case à peindre (ou vers Octave). Montré seulement quand le parfait est déjà perdu : ce n'est pas le meilleur coup.
export function guide(B, S, dry) {
  const id = s => s.b + '|' + s.o + '|' + s.od + '|' + s.br, seen = new Set([id(S)]), q = [[S, -1]];
  for (let i = 0; i < q.length && i < 400; i++) for (let d = 0; d < 4; d++) {
    const r = play(B, q[i][0], d); if (!r) continue; const f = q[i][1] < 0 ? d : q[i][1];
    if (r.hit >= 0 || r.way.some(w => w.some(c => dry(c)))) return f; const k = id(r.S); if (!seen.has(k)) { seen.add(k); q.push([r.S, f]); }
  }
  return -1;
}

/* ---------- Dessins ---------- */
const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
const rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const hash = i => (Math.imul(i + 7, 2654435761) >>> 0) / 4294967296;
function drop(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - r * 1.5); c.bezierCurveTo(x + r * 0.5, y - r * 0.7, x + r, y - r * 0.3, x + r, y + r * 0.2); c.arc(x, y + r * 0.2, r, 0, Math.PI); c.bezierCurveTo(x - r, y - r * 0.3, x - r * 0.5, y - r * 0.7, x, y - r * 1.5); c.fill(); }
// Mosaïque à plat, centrée en (x, y), pixels de pw × ph.
function mosaic(c, I, x, y, pw, ph) {
  const { w, h, art } = I, l = x - w * pw / 2, t = y - h * ph / 2; c.fillStyle = I.col[0]; c.fillRect(l, t, w * pw, h * ph);
  for (let i = 0; i < art.length; i++) if (art[i] !== '.') { c.fillStyle = PX[art[i]]; c.fillRect(l + i % w * pw, t + Math.floor(i / w) * ph, pw + 0.4, ph + 0.4); }
}
// Boule : ses yeux roulent vraiment avec elle.
function ball(c, x, y, r, b, t) {
  const roll = b.roll, ax = b.d % 2, sg = b.d < 2 ? 1 : -1, st = b.st, sq = b.sq, a = ax ? 1 + sq * 0.22 - st * 0.08 : 1 - sq * 0.28 + st * 0.12, e = ax ? 1 - sq * 0.28 + st * 0.12 : 1 + sq * 0.22 - st * 0.08;
  oval(c, x + r * 0.2, y + r * 0.26, r * a, r * 0.6, 'rgba(20,10,46,.26)');
  c.save(); c.translate(x, y - r * 0.5); c.scale(a, e);
  disc(c, 0, 0, r, dark(b.col, 0.42)); c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
  disc(c, -r * 0.1, -r * 0.13, r * 0.96, b.col); disc(c, -r * 0.24, -r * 0.3, r * 0.62, light(b.col, 0.22));
  const put = (px, py, f) => { const pz = Math.sqrt(Math.max(0, 1 - px * px - py * py)), A = roll * sg, k = Math.cos(A), s = Math.sin(A); const X = ax ? px : px * k + pz * s, Y = ax ? py * k + pz * s : py, Z = ax ? pz * k - py * s : pz * k - px * s; if (Z > -0.15) f(X * r, Y * r, clamp(Z + 0.25, 0, 1)); };
  for (const [px, py] of [[-0.8, 0.3], [0.7, 0.55], [0.1, 0.85]]) put(px, py, (X, Y, z) => oval(c, X, Y, r * 0.13 * z, r * 0.13 * z, dark(b.col, 0.22)));
  const blink = Math.sin(t * 1.7 + b.id * 2) > 0.985 ? 0.15 : 1, big = 1 + st * 0.16 + sq * 0.1;
  for (const px of b.id ? [0] : [-0.36, 0.36]) put(px, -0.12, (X, Y, z) => { const q = r * (b.id ? 0.46 : 0.32) * big; oval(c, X, Y, q * z, q * blink, '#ffffff'); if (blink === 1) disc(c, X + b.lx * q * 0.3, Y + b.ly * q * 0.3 + q * 0.08, q * 0.52 * z, INK); });
  c.restore(); oval(c, -r * 0.42, -r * 0.56, r * 0.24, r * 0.14, 'rgba(255,255,255,.85)', -0.6); c.restore();
}

export function create(env) {
  const { fx, snd, pal, view } = env, boards = deal(env.base ?? 1, env.n || 0, env.seed ?? env.base ?? 1), R = rng((env.seed ?? 1) + 5 >>> 0);
  const arts = { 5: 0, 6: 0, 7: 0 }, look = {}; for (const w in ART) look[w] = rng((env.base ?? 1) + +w >>> 0).shuffle(ART[w]);
  let lastP = null;
  boards.forEach((b, k) => { const l = look[b.w], per = { 5: 1, 6: 2, 7: 3 }[b.w]; b.art = l[((env.n || 0) * per + arts[b.w]++) % l.length]; const ok = PAINT.filter(p => p !== lastP && ![...p[1]].some(c => b.art.split(c).length > 5)); b.p = lastP = R.pick(ok); b.p2 = R.pick(PAINT.filter(p => p !== b.p && !p[3].includes(b.p[2]) && !p[3].includes(b.p[0]))); });
  const g = { play, k: 0, B: null, S: null, I: null, old: null, balls: [], mv: null, q: -1, ph: 'jeu', pt: 0, left: TIME, score: 0, strokes: 0, t0: 0, clock: 0, hung: [], msg: null, help: -1, dry: 0, idle: 0, joy: 0, sad: 0, over: false, parfaits: 0, done: 0, rest: 0, fin: 0, oc: { on: false, x: 62, y: 660, s: 0.52, r: 0, fly: 0, wet: 0, col: '#ff5d73', hop: 0 } };
  const off = () => clamp((view.y1 - 720) * 0.35, 0, 26), sy = () => 126 + off() * 0.4, low = () => 652 + off() * 1.6;
  const add = (n, x, y, col = '#ffffff', size = 20, life) => { if (g.over || n <= 0) return; g.score += Math.round(n); env.score(g.score); if (x) fx.text(x, y, '+' + nf(n), col, size, life); };
  const say = (s, sub = '', life = 1.2, size = 25) => { g.msg = { s, sub, life, size, t: 0 }; };
  const stop = d => { g.over = true; env.end(d); };
  const pos = (I, c, d) => [I.x + (c % I.w + 0.5) * I.cw + (d || 0), I.y + (Math.floor(c / I.w) + 0.5) * I.ch];

  function open(k) {
    const b = boards[k], B = g.B = parse(b.str, b.w); g.k = k; g.S = first(B); g.strokes = 0; g.t0 = g.clock; g.mv = null; g.q = -1; g.help = -1; g.dry = g.idle = 0;
    const n = b.w * b.h, hh = b.h * b.ch;
    g.I = { ...b, k, B, col: [b.p[0], b.p2[0]], wall: b.p[2], x: CX - b.w * b.cw / 2, y: sy() + (375 - hh) / 2 + 18, hh, ww: b.w * b.cw, paint: new Uint8Array(n), pt: new Float32Array(n).fill(9), ever: new Uint8Array(n), dirty: new Float32Array(n), gone: new Float32Array(n), blobs: [], deco: Array(n).fill(-1) };
    const free = R.shuffle(b.str.split('').map((c, i) => i).filter(i => i >= b.w && B.wall[i] && [0, 1, 2, 3].every(d => { const q = B.nb[i * 4 + d]; return q < 0 || B.wall[q]; }))), kinds = R.shuffle([0, 1, 2, 3]); let nd = 0; for (const q of free) if (nd < 4 && !free.some(p => g.I.deco[p] >= 0 && [p - 1, p + 1, p - b.w, p + b.w].includes(q))) g.I.deco[q] = kinds[nd++];
    g.balls = B.b.map((c, i) => ({ id: i, c, x: c % b.w, y: Math.floor(c / b.w), col: g.I.col[i], roll: 0, d: 0, sq: 0, st: 0, lx: 0, ly: 0.2, no: 0, warp: 0 }));
    B.b.forEach((c, i) => coat(c, i, true)); g.rest = B.floor.length - g.I.paint.reduce((a, v) => a + !!v, 0);
    const o = g.oc; if (B.o >= 0) { const [x, y] = pos(g.I, B.o); Object.assign(o, { on: true, fly: 0, jump: 0.0001, fx: o.x, fy: o.y, x, y, cx: B.o % b.w, cy: Math.floor(B.o / b.w) }); } else o.on = false;
  }
  function coat(c, i, quiet) {           // une case passe sous la boule
    const I = g.I; if (g.B.gate.includes(c)) return; const old = I.paint[c]; I.paint[c] = i + 1; if (old) { if (old !== i + 1) I.pt[c] = 0.09; return; }
    I.pt[c] = quiet ? 9 : 0; I.dirty[c] = 0; if (quiet) { I.ever[c] = 1; return; }
    const n = g.B.floor.length, done = I.paint.reduce((a, v) => a + !!v, 0); g.mv.fresh++;
    if (!I.ever[c]) { I.ever[c] = 1; add(1); }
    snd.note(done / n * 17, { d: 0.1, v: 0.08 }); const [x, y] = pos(I, c); fx.burst(x, y, light(I.col[i], 0.15), 2, { sp: 90, r: 3.4, g: 260, up: 60, life: 0.35 });
  }
  function go(d) {
    const r = play(g.B, g.S, d); g.idle = 0;
    if (!r) { for (const b of g.balls) { b.no = 1; b.d = d; b.lx = [1, 0, -1, 0][d]; b.ly = [0, 1, 0, -1][d]; } snd.tone(170, 0.07, { type: 'triangle', v: 0.1, to: 120 }); env.vib(6); return; }
    g.strokes++; g.help = -1;
    const gate = c => g.B.gate.includes(c), tr = r.way.map(w => { const cum = [0]; for (let i = 1; i < w.length; i++) cum.push(cum[i - 1] + (gate(w[i]) && gate(w[i - 1]) && Math.abs(w[i] - w[i - 1]) !== [1, g.B.w][d % 2] ? 0.8 : 1)); return { w, cum, i: 0, end: false }; });
    g.mv = { d, r, t: 0, tr, fresh: 0, oc: g.S.o }; for (const b of g.balls) { b.d = d; b.roll = 0; b.no = 0; b.lx = [1, 0, -1, 0][d]; b.ly = [0, 1, 0, -1][d]; }
    snd.noise(0.12, { v: 0.035, f: 700, to: 1700 }); env.vib(5);
  }
  function push(d) { if (g.over || g.left <= 0 || g.ph === 'out' || g.ph === 'temps' || (g.ph === 'in' && g.pt < 0.18)) return; if (g.mv || g.ph === 'in') g.q = d; else go(d); }
  function kick(i, d) {                  // Octave valdingue, trempé, jusqu'au bas de l'écran
    const o = g.oc; if (!o.on) return; o.on = false; o.fly = 0.0001; o.fx = o.x; o.fy = o.y; o.d = d; o.wet = 1; o.col2 = g.I.col[i];
    fx.freeze(0.06); fx.shake(11); fx.ring(o.x, o.y - 10, '#ffffff', 10, 74, 0.35, 12); fx.burst(o.x, o.y - 12, [g.I.col[i], '#ffffff', light(g.I.col[i], 0.4)], 26, { sp: 330, r: 7.5, up: 120, life: 0.8 });
    add(40, o.x, o.y - 40, '#ffffff', 20); snd.thud(0.4); snd.tone(210, 0.55, { type: 'square', v: 0.07, to: 1250 }); snd.noise(0.3, { v: 0.12, f: 900, to: 240 }); env.vib([20, 20, 60]); g.joy = 1;
  }
  function land(b, T) {                  // contre le mur
    const I = g.I, d = g.mv.d, n = T.w.length - 1, [x, y] = pos(I, T.w[n]), ux = [1, 0, -1, 0][d], uy = [0, 1, 0, -1][d]; b.sq = Math.min(1, 0.4 + n * 0.12); b.st = 0; b.roll = 0;
    if (n) { fx.burst(x + ux * I.cw * 0.45, y + uy * I.ch * 0.4 - 8, I.col[b.id], 5 + n, { sp: 90 + n * 18, r: 4, g: 380, up: 50, life: 0.45 }); snd.thud(0.09 + n * 0.02); env.vib(6 + n);
      const q = g.B.nb[T.w[n] * 4 + d]; for (let i = 0; i < 2 + n / 2; i++) I.blobs.push([x + ux * (I.cw * 0.5 + 3 + Math.random() * 15) + uy * (Math.random() - 0.5) * 34, y - HW + uy * (I.ch * 0.5 + (uy < 0 ? 2 : 6) + Math.random() * 12) + ux * (Math.random() - 0.5) * 30, 1.6 + Math.random() * 3.6, b.id, q]); if (I.blobs.length > 90) I.blobs.splice(0, 10); }
    for (const [i, c] of g.mv.r.smash) if (i === b.id) { const [X, Y] = pos(I, c); I.gone[c] = 1; fx.burst(X, Y - 10, ['#fff1d6', '#e0b98c', '#a8764e'], 18, { sp: 240, r: 7.5, up: 90, life: 0.7 }); fx.shake(8); fx.freeze(0.04); snd.thud(0.4); snd.noise(0.25, { v: 0.16, f: 700, to: 200 }); env.vib(30); }
  }
  function settle() {
    const { r, fresh } = g.mv, I = g.I, B = g.B; g.S = r.S; g.mv = null;
    if (fresh > 5) { const b = g.balls[0], [x, y] = pos(I, b.c); fx.ring(x, y - 6, light(b.col, 0.4), 12, 50, 0.35, 7); }
    if (r.S.o >= 0) { const o = g.oc, c = r.S.o; if (c !== o.cy * B.w + o.cx) { o.px = o.cx; o.py = o.cy; o.cx = c % B.w; o.cy = Math.floor(c / B.w); o.hop = 1; } if (I.paint[c]) { I.paint[c] = 0; snd.tone(330, 0.13, { type: 'square', v: 0.035, to: 130 }); g.sad = 0.7; } I.dirty[c] = 1; }
    g.rest = B.floor.length - B.floor.reduce((a, c) => a + !!I.paint[c], 0); g.dry = fresh ? 0 : g.dry + 1;
    if (!g.rest) return clear();
    if (g.strokes >= I.opt + 3 && g.dry > 1) g.help = guide(B, g.S, c => !I.paint[c] && B.floor.includes(c));
    if (g.q >= 0 && g.ph === 'jeu') { const d = g.q; g.q = -1; go(d); }
  }
  // Un plateau parfait vaut tout, un coup de trop un tiers de moins, cinq coups de trop un cinquième. La vitesse paie au carré de la qualité : bâcler vite ne rapporte pas.
  function clear() {
    const I = g.I, e = Math.max(0, g.strokes - I.opt), q = 1 / (1 + 0.5 * e + 0.08 * e * e), T = 10 + I.opt * 2.4, fast = clamp(1.35 - (g.clock - g.t0) / T, 0, 1), V = 160 + 56 * g.k, last = g.k === SLOTS.length - 1;
    g.parfaits = e ? 0 : g.parfaits + 1; const pts = V * q * (1 + fast * q * 0.5) + (e ? 0 : 30 * g.parfaits);
    g.ph = 'out'; g.pt = 0; g.q = -1; I.out = g.balls[0].c; I.e = e; g.hung.push(I); g.done++; g.joy = e < 4 ? 1.2 : 0;
    add(pts); say(e ? e === 1 ? 'Un coup de trop' : e + ' coups de trop' : g.parfaits > 1 ? 'Parfait ×' + g.parfaits : 'Parfait !', '+' + nf(pts), 1.15, e ? 21 : 29);
    g.fin += q; if (last) add(g.left * 16 * (g.fin / SLOTS.length) ** 3);
    fx.freeze(0.05); if (!e) { snd.win(); env.feat?.(); for (let i = 0; i < 4; i++) fx.burst(CX + (i - 1.5) * 80, I.y + 60, [...I.col, '#ffffff', '#ffd23f'], 11, { sp: 300, r: 6, up: 180, g: 420, life: 1 }); } else if (e < 4) snd.good(); else snd.note(4); env.vib(e ? 20 : [20, 40, 30]);
  }

  function update(dt) {
    g.clock += dt; g.pt += dt; g.joy = Math.max(0, g.joy - dt); g.sad = Math.max(0, g.sad - dt);
    const I = g.I, o = g.oc;
    if (g.ph === 'in' && g.pt > 0.42) { g.ph = 'jeu'; g.old = null; fx.shake(4); snd.thud(0.16); if (g.q >= 0 && !g.mv) { const d = g.q; g.q = -1; go(d); } }
    if (g.ph === 'jeu') {
      const a = Math.ceil(g.left); g.left = Math.max(0, g.left - dt); g.idle += dt; const b = Math.ceil(g.left); if (a !== b && b <= 5 && b > 0) snd.tone(880, 0.08, { type: 'square', v: 0.05 });
      if (g.idle > 8 && g.strokes >= I.opt && g.help < 0 && !g.mv) g.help = guide(g.B, g.S, c => !I.paint[c] && g.B.floor.includes(c));
      if (!g.left) g.q = -1; if (!g.left && !g.mv) { g.ph = 'temps'; g.pt = 0; say('Temps !', g.rest ? `Il restait ${g.rest} case${g.rest > 1 ? 's' : ''}` : '', 3, 32); if (g.done > 3) snd.win(); else snd.tone(520, 0.5, { type: 'triangle', v: 0.14, to: 260 }); stop(1.5); }
    }
    env.side(Math.ceil(g.left) + ' s', g.left <= 10);
    for (let i = 0; i < I.pt.length; i++) I.pt[i] += dt;
    const m = g.mv;
    if (m && g.ph === 'jeu') {
      m.t += dt; let all = true;
      for (const [i, T] of m.tr.entries()) {
        const b = g.balls[i], n = T.w.length - 1, D = T.cum[n], s = Math.min(D, m.t * SPEED * Math.min(1, 0.45 + m.t * 9)); if (T.end) continue;
        while (T.i < n && T.cum[T.i + 1] <= s + 0.4) { T.i++; coat(T.w[T.i], i); if (T.w[T.i] === m.oc && m.r.hit === i) kick(i, m.d); }
        let j = 0; while (j < n - 1 && T.cum[j + 1] < s) j++;
        const u = n ? clamp((s - T.cum[j]) / (T.cum[j + 1] - T.cum[j]), 0, 1) : 0, A = T.w[j], C = T.w[Math.min(n, j + 1)], warp = n && T.cum[j + 1] - T.cum[j] < 0.9;
        if (warp) { b.warp = 1 - Math.abs(u * 2 - 1); const c = u < 0.5 ? A : C; b.x = c % I.w; b.y = Math.floor(c / I.w); if (!T.zap) { T.zap = 1; snd.tone(420, 0.2, { v: 0.12, to: 1500 }); for (const q of [A, C]) { const p = pos(I, q); fx.ring(p[0], p[1], '#ffffff', 8, 40, 0.35, 8); } } }
        else { b.warp = 0; b.x = lerp(A % I.w, C % I.w, u); b.y = lerp(Math.floor(A / I.w), Math.floor(C / I.w), u); }
        b.roll = s / Math.max(1, D) * TAU * Math.max(1, Math.round(D / 2.6)); b.st = Math.min(1, m.t * 12); b.c = T.w[T.i];
        if (s >= D) { T.end = true; b.x = T.w[n] % I.w; b.y = Math.floor(T.w[n] / I.w); b.warp = 0; land(b, T); } else all = false;
      }
      if (all) settle();
    }
    for (const b of g.balls) { b.sq = Math.max(0, b.sq - dt * 7); b.no = Math.max(0, b.no - dt * 6); if (!g.mv) { b.lx *= 1 - dt * 3; b.ly += (0.2 - b.ly) * dt * 3; } }
    // Octave : saut sur le plateau, pas, ou vol plané
    if (o.jump) { o.jump += dt / 0.5; if (o.jump >= 1) { o.jump = 0; snd.thud(0.2); fx.shake(5); o.sq = 1; } }
    o.sq = Math.max(0, (o.sq || 0) - dt * 4); o.hop = Math.max(0, o.hop - dt * 7); if (o.on) { const h = o.hop, q = pos(I, o.cy * I.w + o.cx), p = h ? pos(I, o.py * I.w + o.px) : q; o.x = lerp(q[0], p[0], h); o.y = lerp(q[1], p[1], h); }
    if (o.fly) { o.fly += dt / 0.85; const u = Math.min(1, o.fly); o.x = lerp(o.fx, 62, u); o.y = lerp(o.fy, low(), u) - Math.sin(u * Math.PI) * 190 * (1 - u * 0.35); if (u >= 1) { o.fly = 0; o.sq = 1; snd.thud(0.3); fx.burst(62, low() + 10, o.col2, 14, { sp: 200, r: 6, up: 90 }); } } else if (!o.on) { o.x = 62; o.y = low(); }
    if (!o.on && !o.fly) o.wet = Math.max(0, o.wet - dt * 0.05);
    if (g.msg && (g.msg.t += dt) > g.msg.life) g.msg = null;
    if (g.ph === 'out') {
      const w = Math.floor(g.pt / 0.045); if (w !== g.wave && w < 13) { g.wave = w; snd.note(w + 3, { d: 0.12, v: 0.08 }); }
      if (g.pt > 1.05) { if (g.k < SLOTS.length - 1 && g.left) { g.old = I; open(g.k + 1); g.ph = 'in'; g.pt = 0; say(g.I.say, '', 2.2, 20); snd.noise(0.35, { v: 0.06, f: 400, to: 1600 }); } else { g.ph = 'fin'; g.pt = 0; g.old = I; say(g.done < SLOTS.length ? 'Pile à temps !' : 'Expo complète !', '', 3, 27); snd.win(); for (let i = 0; i < 6; i++) fx.burst(60 + i * 56, 200, PAINT.map(p => p[0]), 12, { sp: 320, r: 6, up: 200, g: 380, life: 1.3 }); stop(2.2); } }
    }
  }

  /* ---------- Rendu ---------- */
  const puffs = Array.from({ length: 9 }, (_, i) => [i / 9 + Math.random() * 0.06, Math.random(), 26 + Math.random() * 30]);
  function rock(c, x, y, w, h, col, fall, t) {   // îlot : dessus rond, dessous taillé
    c.fillStyle = dark(col, 0.3); c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.8, y + h * 0.5, x - w * 0.3, y + h * 0.6); c.lineTo(x - w * 0.08, y + h); c.lineTo(x + w * 0.22, y + h * 0.62); c.quadraticCurveTo(x + w * 0.8, y + h * 0.5, x + w, y); c.fill();
    c.fillStyle = dark(col, 0.14); c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.8, y + h * 0.5, x - w * 0.3, y + h * 0.6); c.lineTo(x - w * 0.08, y + h); c.lineTo(x - w * 0.02, y + h * 0.4); c.lineTo(x + w * 0.2, y); c.fill();
    if (fall) { c.fillStyle = dark(fall, 0.1); c.beginPath(); c.roundRect(x + w * 0.3, y - 2, w * 0.34, 400, 6); c.fill(); c.fillStyle = light(fall, 0.35); for (let i = 0; i < 4; i++) { const v = (t * 0.55 + i / 4) % 1; c.beginPath(); c.roundRect(x + w * 0.38 + (i % 2) * w * 0.12, y + v * 330, w * 0.06, 26, 3); c.fill(); } }
    oval(c, x, y, w, w * 0.32, dark(col, 0.08)); oval(c, x, y - 3, w * 0.98, w * 0.3, col); if (fall) oval(c, x + w * 0.4, y - 3, w * 0.42, w * 0.16, fall);
  }
  function backdrop(c, t) {
    const { x0, y0, x1, y1 } = view, w = x1 - x0, h = y1 - y0, B = pal.bg; c.fillStyle = B; c.fillRect(x0, y0, w, h);
    disc(c, x0 + 40, y0 + h * 0.2, 150, light(B, 0.42)); for (const [a, b, r] of [[-30, -40, 26], [46, 24, 17], [-8, 70, 12], [70, -56, 10]]) disc(c, x0 + 40 + a, y0 + h * 0.2 + b, r, B);
    disc(c, x1 - 8, y0 + h * 0.56, 62, '#ffc6e2'); disc(c, x1 - 14, y0 + h * 0.56 - 8, 56, '#ffcfe7');
    for (let i = 0; i < 26; i++) { const a = hash(i), b = hash(i + 60); disc(c, x0 + (a * w + t * (1 + b)) % w, y0 + b * h * 0.8, 1.4 + 1.2 * hash(i + 9) + 0.4 * Math.sin(t * 2 + i), '#ffffff'); }
    const f = Math.sin(t * 0.6) * 5; rock(c, x0 + 34, y0 + h * 0.47 + f, 40, 60, '#f7b3d3', '#7fd6f2', t); rock(c, x1 - 30, y0 + h * 0.27 - f, 32, 48, '#f7b3d3', '#ffd76b', t + 3);
    for (const [k, col, y, s] of [[0, '#f9bcd9', y1 - 118, 7], [1, '#f5a9cd', y1 - 62, 13]]) { c.fillStyle = col; c.fillRect(x0, y, w, y1 - y); c.beginPath(); for (const [a, b, r] of puffs) { const x = x0 - 60 + ((a + k * 0.37) * (w + 120) + t * s) % (w + 120); c.moveTo(x + r, y + b * 10); c.arc(x, y + b * 10, r, 0, TAU); } c.fill(); }
  }
  function block(c, x, y, w, h, col, r, top = HW) { rr(c, x, y + h - top - 8, w, top + 8, [0, 0, r[2], r[3]], dark(col, 0.34)); rr(c, x, y - top, w, h, r, col); }
  function island(c, I, t) {
    const { B, w, h, cw, ch, x, y, ww, hh, wall } = I, side = dark(wall, 0.34), out = g.ph === 'out' || g.ph === 'fin', cy = y + hh;
    // Le dessous de l'îlot, puis la caisse et son rebord
    c.fillStyle = dark(wall, 0.52); c.beginPath(); c.moveTo(x - 2, cy + 44); c.quadraticCurveTo(x + ww * 0.12, cy + 74, x + ww * 0.3, cy + 72); c.lineTo(x + ww * 0.42, cy + 98); c.lineTo(x + ww * 0.6, cy + 74); c.quadraticCurveTo(x + ww * 0.9, cy + 76, x + ww + 2, cy + 44); c.fill();
    c.fillStyle = dark(wall, 0.42); c.beginPath(); c.moveTo(x - 2, cy + 44); c.quadraticCurveTo(x + ww * 0.12, cy + 74, x + ww * 0.3, cy + 72); c.lineTo(x + ww * 0.42, cy + 98); c.lineTo(x + ww * 0.46, cy + 44); c.fill();
    rr(c, x - 12, y - 12 - HW, ww + 24, hh + 24 + HW + 38, 20, side); rr(c, x - 12, y - 14 - HW, ww + 24, hh + 24, 20, light(wall, 0.38)); rr(c, x - 12, y - 11 - HW, ww + 24, hh + 21, 18, wall);
    const solidV = q => q < 0 || B.wall[q] || (B.crack.includes(q) && !I.gone[q]), P = q => q >= 0 && !solidV(q) ? I.paint[q] : 0;
    for (let q = 0; q < w * h; q++) if (!solidV(q)) {
      const X = x + q % w * cw, Y = y + Math.floor(q / w) * ch; c.fillStyle = FLOOR; c.fillRect(X, Y, cw + 0.5, ch + 0.5);
      if (B.gate.includes(q)) continue;
      if (!I.paint[q]) { const few = (g.rest <= 4 || g.ph === 'temps') && I === g.I && !out, k = few ? 1 + 0.35 * Math.sin(t * 7) : 1; rr(c, X + 5, Y + 5, cw - 10, ch - 10, 8, few && Math.sin(t * 7) > 0 ? '#ffd9ec' : '#f3e3f0'); if (I.dirty[q]) { for (const [a, b, r] of [[-9, -5, 6.5], [8, 5, 7.5], [4, -11, 4], [-7, 10, 4.5]]) oval(c, X + cw / 2 + a, Y + ch / 2 + b, r, r * 0.75, '#6b4a86'); oval(c, X + cw / 2 + 7, Y + ch / 2 + 4, 3, 2.2, '#a98cc2'); } else drop(c, X + cw / 2, Y + ch / 2 + 2, 5.5 * k, '#dcbfd8'); }
    }
    // Ombres courtes des murs sur le sol nu, puis la peinture : une seule flaque aux bords ronds
    c.fillStyle = 'rgba(60,20,90,.13)'; for (let q = 0; q < w * h; q++) if (!solidV(q) && solidV(B.nb[q * 4 + 2])) c.fillRect(x + q % w * cw, y + Math.floor(q / w) * ch, 6, ch);
    for (const pass of [0, 1]) for (let q = 0; q < w * h; q++) { const k = P(q); if (!k) continue; const X = x + q % w * cw, Y = y + Math.floor(q / w) * ch, n = [0, 1, 2, 3].map(d => { const z = B.nb[q * 4 + d]; return P(z) > 0 || (z >= 0 && B.gate.includes(z)); }), u = clamp(I.pt[q] / 0.3, 0, 1), R = 15, base = I.col[k - 1], col = u < 1 ? mix(base, '#ffffff', Math.round((1 - u) * 8) / 16) : base;
      const l = n[2] ? 0 : 1.5, rt = n[0] ? 0 : 1.5, tp = n[3] ? 0 : 1, bt = n[1] ? 0 : 1.5, rad = [n[2] || n[3] ? 0 : R, n[0] || n[3] ? 0 : R, n[0] || n[1] ? 0 : R, n[2] || n[1] ? 0 : R];
      rr(c, X + l, Y + tp + (pass ? 0 : 3), cw - l - rt + 0.6, ch - tp - bt + (pass ? 0.6 : 0), rad, pass ? col : dark(base, 0.26));
      if (pass) { const z = hash(q + g.k * 50); if (z < 0.6) { c.fillStyle = light(I.col[k - 1], 0.45); c.beginPath(); c.roundRect(X + 8 + z * 14, Y + 9 + z * 12, z < 0.3 ? 15 : 7, 4.5, 2.3); c.fill(); if (z < 0.3) disc(c, X + 28 + z * 14, Y + 11 + z * 12, 2.3, light(I.col[k - 1], 0.45)); } }
    }
    B.gate.forEach((q, i) => { const X = x + (q % w + 0.5) * cw, Y = y + (Math.floor(q / w) + 0.5) * ch, r = Math.min(cw, ch) * 0.46; oval(c, X, Y + 3, r, r * 0.92, '#120c2c'); oval(c, X, Y, r, r * 0.92, '#ffd23f'); oval(c, X, Y, r * 0.76, r * 0.7, '#2a1758'); c.save(); c.translate(X, Y); c.scale(1, 0.92); c.rotate(-t * 3.4); c.strokeStyle = '#8fe6ff'; c.lineWidth = 3.6; c.lineCap = 'round'; for (const a of [0, TAU / 3, TAU * 2 / 3]) { c.beginPath(); for (let j = 0; j <= 8; j++) c.lineTo(Math.cos(a + j * 0.3) * r * (0.08 + j * 0.072), Math.sin(a + j * 0.3) * r * (0.08 + j * 0.072)); c.stroke(); } c.restore(); });
    const o = g.oc, live = I === g.I && !out;
    if (live && o.on && g.S.o >= 0) { const no = q => solidV(q) || B.gate.includes(q) || g.S.b.includes(q); let d = g.S.od; if (no(B.nb[g.S.o * 4 + d])) d = (d + 2) % 4; if (!no(B.nb[g.S.o * 4 + d])) chevrons(c, ...pos(I, g.S.o), d, Math.min(cw, ch), '#6b4a86', 1, t, 0.62); }
    if (live && g.help >= 0 && !g.mv) for (const b of g.balls) chevrons(c, x + (b.x + 0.5) * cw, y + (b.y + 0.5) * ch, g.help, Math.min(cw, ch), INK, 3, t, 0.8);
    for (let r = -1; r < h; r++) {
      const Y = y + r * ch;
      if (r >= 0) for (let q = r * w; q < (r + 1) * w; q++) if (solidV(q)) {
        const X = x + q % w * cw, e = [0, 1, 2, 3].map(d => { const z = B.nb[q * 4 + d]; return z < 0 || solidV(z); }), R = 9, cr = B.crack.includes(q), col = cr ? '#f3cf9c' : wall;
        if (cr) { rr(c, X, Y, cw, ch, 0, FLOOR); block(c, X + 1.5, Y + 1, cw - 3, ch - 2, col, [7, 7, 7, 7], HW + 3); const mx = X + cw / 2, my = Y + ch / 2 - HW - 3; c.strokeStyle = '#8a5230'; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(mx - 15, my - 11); c.lineTo(mx - 5, my - 3); c.lineTo(mx - 8, my + 5); c.lineTo(mx + 3, my + 3); c.lineTo(mx + 9, my + 13); c.moveTo(mx - 5, my - 3); c.lineTo(mx + 7, my - 9); c.lineTo(mx + 15, my - 7); c.moveTo(mx + 3, my + 3); c.lineTo(mx + 14, my + 3); c.stroke(); c.fillStyle = '#fff1d6'; c.fillRect(X + 7, Y - HW - 1, cw - 18, 3); continue; }
        if (!e[1]) { c.fillStyle = side; c.fillRect(X, Y + ch - HW - 9, cw + 0.4, HW + 9); c.fillStyle = 'rgba(60,20,90,.13)'; c.fillRect(X, Y + ch, cw, 5); }
        rr(c, X - 0.3, Y - HW, cw + 0.6, ch + 0.4, [e[2] || e[3] ? 0 : R, e[0] || e[3] ? 0 : R, e[0] || e[1] ? 0 : R, e[2] || e[1] ? 0 : R], wall);
        c.fillStyle = light(wall, 0.38); if (!e[3]) c.fillRect(X + (e[2] ? 0 : 6), Y - HW, cw - (e[2] ? 0 : 6) - (e[0] ? 0 : 6), 3); if (!e[2]) c.fillRect(X, Y - HW + (e[3] ? 0 : 6), 3, ch - (e[3] ? 0 : 6) - (e[1] ? 0 : 6));
        if (I.deco[q] < 0) { const mx = X + cw / 2, my = Y + ch / 2 - HW; oval(c, mx, my + 2.5, 9, 7.5, dark(wall, 0.2)); oval(c, mx, my, 9, 7.5, light(wall, 0.2)); } else prop(c, X + cw / 2, Y + ch / 2 - HW + 9, I.deco[q], I, t);
      }
      if (r < 0) { c.fillStyle = side; for (let q = 0; q < w; q++) if (!solidV(q)) { c.fillRect(x + q * cw, y - HW, cw + 0.4, HW); } }
      if (live && r >= 0) {
        if (o.on && !o.jump && Math.round((o.y - y) / ch - 0.5) === r) boardOctave(c, t);
        for (const b of g.balls) if (Math.round(b.y) === r) { const k = 1 - (b.warp || 0) * 0.9, n = b.no ? Math.sin(b.no * Math.PI) * 5 : 0; ball(c, x + (b.x + 0.5) * cw + [1, 0, -1, 0][b.d] * n, y + (b.y + 0.5) * ch + [0, 1, 0, -1][b.d] * n, Math.min(cw, ch) * 0.42 * k, b, t); }
      }
    }
    for (const [a, b, r, k, q] of I.blobs) if (q < 0 || solidV(q)) oval(c, a, b, r, r * 0.85, I.col[k]);
    // La jauge : une goutte par coup du meilleur chemin
    if (g.msg) notice(c, cy + 31, ww - 6, dark(wall, 0.62)); else if (!out) { const n = I.opt, used = I === g.I ? g.strokes : 0, over = used - n, sp = Math.min(31, (ww - 60) / n), x0 = CX - (n - 1) * sp / 2 - (over > 0 ? 22 : 0), Y = cy + 31; rr(c, x0 - 19, Y - 14, (n - 1) * sp + 38, 28, 14, dark(wall, 0.62)); for (let i = 0; i < n; i++) drop(c, x0 + i * sp, Y + 2.5, 7.4, i < n - used ? I.col[0] === '#8b3dff' ? '#b98aff' : I.col[0] : dark(wall, 0.45)); if (over > 0) { const X = x0 + (n - 1) * sp + 44; rr(c, X - 20, Y - 14, 40, 28, 14, '#ffffff'); label(c, '+' + over, X, Y + 1, 15, INK, null); } }
    if (out) flipping(c, I);
  }
  function prop(c, x, y, k, I, t) {      // accessoires d'atelier, posés sur les murs
    c.save(); c.translate(x, y + 4); c.scale(1.35, 1.35); x = y = 0; oval(c, 4, 1, 16, 7, 'rgba(20,10,46,.2)'); const a = I.col[0], b = I.p2[0];
    if (k === 0) { rr(c, x - 13, y - 22, 26, 25, [4, 4, 9, 9], '#c3cbe6'); rr(c, x - 13, y - 22, 9, 25, [4, 0, 0, 9], '#e6ebfa'); rr(c, x - 13, y - 15, 26, 11, 0, a); oval(c, x, y - 22, 13, 6.5, '#8d97bb'); oval(c, x, y - 22, 10.5, 4.8, a); rr(c, x + 3, y - 22, 6, 13, 3, a); }
    else if (k === 1) { const s = Math.sin(t * 1.4 + x) * 0.05; c.save(); c.translate(x, y - 10); c.rotate(s); rr(c, -7, -28, 14, 32, 7, '#159a5b'); rr(c, -7, -28, 7, 32, [7, 0, 0, 7], '#22b866'); rr(c, 6, -17, 11, 6, 3, '#159a5b'); rr(c, 11, -24, 6, 13, 3, '#22b866'); disc(c, 0, -29, 4.6, '#ff9ecb'); disc(c, 0, -29, 2, '#ffd23f'); c.restore(); c.fillStyle = '#b3552d'; c.beginPath(); c.moveTo(x - 12, y - 11); c.lineTo(x + 12, y - 11); c.lineTo(x + 8, y + 3); c.lineTo(x - 8, y + 3); c.fill(); rr(c, x - 13, y - 13, 26, 6, 3, '#e07a45'); }
    else if (k === 2) { for (const [d, r, e] of [[-6, -0.28, a], [1, 0.03, '#ffd23f'], [7, 0.32, b]]) { c.save(); c.translate(x + d * 0.6, y - 12); c.rotate(r); rr(c, -2, -22, 4, 26, 2, '#9a5a33'); rr(c, -3.6, -32, 7.2, 12, [6, 6, 1, 1], e); c.restore(); } rr(c, x - 11, y - 17, 22, 20, [3, 3, 8, 8], '#ff9ecb'); rr(c, x - 11, y - 17, 8, 20, [3, 0, 0, 8], '#ffc4e0'); }
    else { c.fillStyle = '#d9861a'; c.beginPath(); c.moveTo(x - 1, y - 30); c.lineTo(x + 16, y + 2); c.lineTo(x + 9, y + 3); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(x - 11, y - 28); c.lineTo(x + 3, y - 30); c.lineTo(x + 9, y + 3); c.lineTo(x - 15, y + 3); c.fill(); drop(c, x - 3, y - 10, 5.4, INK); }
    c.restore();
  }
  function chevrons(c, x, y, d, s, col, n, t, from) { c.save(); c.translate(x, y); c.rotate(d * TAU / 4); c.strokeStyle = col; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round'; const m = (t * 1.6 % 1) * (n > 1 ? 7 : 4); for (let i = 0; i < n; i++) { const X = s * (from + i * 0.3) + m; c.beginPath(); c.moveTo(X - 3.5, -7); c.lineTo(X + 3.5, 0); c.lineTo(X - 3.5, 7); c.stroke(); } c.restore(); }
  function boardOctave(c, t) {
    const o = g.oc, h = Math.sin(o.hop * Math.PI) * 13, q = o.sq || 0; oval(c, o.x + 4, o.y + 11, 20, 9, 'rgba(20,10,46,.28)');
    c.save(); c.translate(o.x, o.y - 7 - h); c.scale(0.42 * (1 + q * 0.2), 0.42 * (1 - q * 0.25)); octave(c, { t: t * 1.5, mood: g.sad > 0 ? 'content' : 'grogne', col: o.col, look: [1, 0, -1, 0][g.S.od] }); c.restore();
  }
  function flipping(c, I) {              // vague de cases qui se retournent depuis la boule
    const { w, h, cw, ch, x, y } = I, ox = I.out % w, oy = Math.floor(I.out / w), T = g.ph === 'fin' ? 9 : g.pt;
    for (let q = 0; q < w * h; q++) { const a = q % w, b = Math.floor(q / w), f = clamp((T - Math.hypot(a - ox, b - oy) * 0.05) / 0.3, 0, 1); if (!f) continue;
      const k = Math.abs(Math.cos(f * Math.PI)), hop = Math.sin(f * Math.PI) * 30, X = x + a * cw, Y = y + b * ch, z = I.art[q], col = f < 0.5 ? I.paint[q] ? I.col[I.paint[q] - 1] : I.wall : z === '.' ? I.col[0] : PX[z];
      c.fillStyle = dark(f < 0.5 ? I.wall : col, 0.4); c.fillRect(X, Y - HW, cw + 0.5, ch + 0.5 + (b === h - 1 ? HW : 0));
      const H = ch * Math.max(0.08, k), top = Y - HW - hop + (ch - H) / 2; rr(c, X + 0.6, top + 3, cw - 1.2, H + 2, 5, dark(col, 0.3)); rr(c, X + 0.6, top, cw - 1.2, H - 1, 5, col); if (f === 1) { c.fillStyle = light(col, 0.3); c.beginPath(); c.roundRect(X + 5, top + 4, cw * 0.36, 3.4, 1.7); c.fill(); } }
  }
  const grid = (i, bot) => {             // place du tableau i dans l'expo, entre le score et `bot` : deux rangées, ou une seule quand la place manque
    const top = view.y0 + 72 / view.sc, room = bot - top, two = room > 160, m = two ? 3 : SLOTS.length, h = two ? Math.min(122, (room / 2 - 5) / 1.17) : 60, w = h * 0.857;
    return [CX + (i % m - (m - 1) / 2) * (w * 1.2 + 4), top + room / 2 + (two ? (Math.floor(i / 3) - 0.5) * (h * 1.17 + 5) : 0), w, h];
  };
  const frame = (i, k) => {              // bandeau du haut, puis grande expo, puis rangée au-dessus de la fiche de résultat (430 px au plus)
    const mv = (a, b, u) => a.map((v, j) => lerp(v, b[j], u)), a = [CX + (i - (SLOTS.length - 1) / 2) * 41, (view.y0 + 60 + sy() - 6) / 2, 26, 31];
    return k ? mv(mv(a, grid(i, low() - 90), k), grid(i, view.y1 - 430 / view.sc), ease(clamp((g.pt - 1.65) / 0.45, 0, 1))) : a;
  };
  function picture(c, I, x, y, w, h, star = 0) { const e = w * 0.09; rr(c, x - w / 2 - e, y - h / 2 - e + 2.5 + e * 0.4, w + e * 2, h + e * 2, e * 1.3, '#a85a86'); rr(c, x - w / 2 - e, y - h / 2 - e, w + e * 2, h + e * 2, e * 1.3, '#ffffff'); mosaic(c, I, x, y, w / I.w, h / I.h); if (!I.e && star) { c.save(); c.translate(x + w * 0.35, y + h * 0.4); c.scale(star, star); spark(c, w * 0.26 + 2, '#7a3b00'); spark(c, w * 0.26, '#ffd23f'); c.restore(); } }
  function spark(c, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - TAU / 4, q = i % 2 ? r * 0.55 : r * 1.1; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); }
  function gallery(c) {
    const k = g.ph === 'fin' ? ease(clamp(g.pt / 0.6, 0, 1)) : 0; 
    for (let i = 0; i < SLOTS.length; i++) { const [x, y, w, h] = frame(i, k), I = g.hung[i], fly = I === g.old && g.ph === 'in' || (g.ph === 'out' && I === g.I);
      if (I && !fly) picture(c, I, x, y, w, h, 1); else { const now = i === g.k && g.ph !== 'out'; rr(c, x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 6, now ? pal.ink : '#eeb1d0'); if (now) rr(c, x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2, 4, '#ffffff'); label(c, i + 1, x, y + 1, 13, now ? pal.ink : '#b0688f', null); } }
    if (g.ph === 'in' && g.old) { const I = g.old, u = clamp(g.pt / 0.42, 0, 1), e = u * u, z = ease(u), [x, y, w, h] = frame(I.k, 0), a = I.x + I.ww / 2, b = I.y + I.hh / 2 - HW; c.save(); c.translate(lerp(a, x, e), lerp(b, y, e) - Math.sin(u * Math.PI) * 20); c.rotate(Math.sin(u * Math.PI) * 0.35); picture(c, I, 0, 0, lerp(I.ww, w, z), lerp(I.hh, h, z), u); c.restore(); }
  }
  function crew(c, t) {                  // Pépin tient le pinceau, Octave attend son tour
    const y = low(), col = g.I.col[0], fin = g.ph === 'fin', j = g.joy > 0 || fin ? Math.abs(Math.sin((fin ? t : g.joy) * 9)) * 15 : 0, o = g.oc;
    rock(c, 340, y + 24 + Math.sin(t) * 3, 42, 46, '#ffffff'); rock(c, 62, y + 24 + Math.sin(t + 2) * 3, 42, 46, '#ffffff');
    c.save(); c.translate(336, y - 1 - j + Math.sin(t) * 3); c.save(); c.translate(20, 2); c.rotate(0.3 + Math.sin(t * 2.2) * 0.07 + (j ? Math.sin(t * 16) * 0.5 : 0)); rr(c, -2.5, -34, 5, 46, 2.5, '#9a5a33'); rr(c, -7, -40, 14, 9, 3, '#cfd6ee'); c.fillStyle = col; c.beginPath(); c.moveTo(-7, -39); c.lineTo(-7, -48); c.quadraticCurveTo(-3, -58, 2, -61); c.quadraticCurveTo(8, -52, 7, -39); c.fill(); c.restore(); c.scale(1.12, 1.12); pepin(c, { t, mood: g.ph === 'temps' ? 'ko' : j ? 'joie' : g.sad > 0 ? 'peur' : 'ok', flap: j ? 0.8 : 0 }); c.restore();
    if (o.on && !o.jump) return; const wet = o.wet, oc = wet > 0 && o.col2 ? mix(o.col, o.col2, Math.round(clamp(wet * 2, 0, 1) * 10) / 10) : o.col;
    let x = o.x, Y = o.y + Math.sin(t + 2) * 3 - 3 - (fin ? Math.abs(Math.sin(t * 8 + 1)) * 13 : 0), s = 0.56, a = 0;
    if (o.jump) { const u = o.jump; x = lerp(o.fx, o.x, u); Y = lerp(o.fy, o.y - 7, u) - Math.sin(u * Math.PI) * 120; s = lerp(0.56, 0.42, u); a = Math.sin(u * Math.PI) * -0.6; } else if (o.fly) { s = 0.45 + Math.sin(o.fly * Math.PI) * 0.75; a = o.fly * TAU * 2; }
    const q = o.sq || 0; c.save(); c.translate(x, Y); c.rotate(a); c.scale(s * (1 + q * 0.22), s * (1 - q * 0.28)); octave(c, { t: o.fly ? t * 5 : t, col: oc, mood: o.fly ? 'effort' : g.ph === 'fin' ? 'content' : wet > 0 || g.k > 2 && g.joy ? 'grogne' : 'content', look: wet > 0 ? 0 : 1, arms: o.fly ? i => { const k = i * TAU / 6 + t * 9; return [Math.cos(k) * 62, 8 + Math.sin(k) * 56]; } : null }); 
    if (wet > 0.35 && !o.fly) for (const [dx, k] of [[-30, 0], [4, 0.4], [29, 0.75]]) { const v = (t * 0.8 + k) % 1; drop(c, dx, 24 + v * 30, 6 * (1 - v * 0.6), o.col2); } c.restore();
  }
  function draw(c, t) {
    backdrop(c, t); const u = g.ph === 'in' ? clamp(g.pt / 0.42, 0, 1) : 1, dy = u < 1 ? (1 - back(u)) * 520 : 0;
    if (g.ph === 'temps') { crew(c, t); island(c, g.I, t); } else { if (g.ph !== 'fin') { c.save(); c.translate(0, dy); island(c, g.I, t); c.restore(); } else { c.globalAlpha = ease(clamp(g.pt / 0.6, 0, 1)) * 0.5; c.fillStyle = '#7a2f7d'; c.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0); c.globalAlpha = 1; } crew(c, t); }
    gallery(c);
    if (g.ph === 'fin' && g.msg) notice(c, low(), 186);
  }
  function notice(c, y, max, back0) {    // annonce ou bilan, sur le socle à la place de la jauge : jamais sous le pouce ni sur le plateau
    const m = g.msg, k = m.t < 0.18 ? back(m.t / 0.18) : 1, fit = (s, z) => { c.font = `700 ${z}px ${FONT}`; const w = c.measureText(s).width; return [Math.min(z, z * (max - 26) / w), Math.min(w, max - 26)]; }, [z, w] = fit(m.s, m.size), [z2, w2] = m.sub ? fit(m.sub, 18) : [0, 0], W = Math.max(w, w2) + 26, H = m.sub ? 58 : 34;
    c.globalAlpha = clamp((m.life - m.t) * 5, 0, 1); if (back0) rr(c, CX - W * k / 2, y - 17, W * k, H, 15, back0); label(c, m.s, CX, y + 1, z * k); if (m.sub) label(c, m.sub, CX, y + 26, z2 * k, '#ffe45c'); c.globalAlpha = 1;
  }
  open(0);
  // Un glissé joue dès 14 px ; sans lever le doigt, tourner franchement en joue un autre.
  let px = 0, py = 0, dir = -2;
  return { g, update, draw, hint: [CX, Math.min(view.y1 - 164, 592 + off())],
    down(x, y) { px = x; py = y; dir = -1; },
    move(x, y) {
      if (dir === -2) return; const dx = x - px, dy = y - py, a = Math.max(Math.abs(dx), Math.abs(dy)), b = Math.min(Math.abs(dx), Math.abs(dy)); if (a < 14) return;
      const d = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 0 : 2 : dy > 0 ? 1 : 3; if (d === dir) { px = x; py = y; return; }
      if (dir >= 0 ? a < 28 || a < b * 1.5 : a < 30 && a < b * 1.2) return; px = x; py = y; dir = d; push(d);
    },
    up() { dir = -2; }, cancel() { dir = -2; } };
}
