// Vitrine pour les captures : force les grands moments (soleil, comète, Octave, effondrement). Ne mesure rien.
const { CX, CY, corps } = await import(typeof document === 'undefined' ? '../../public/games/fusion.js' : '/games/fusion.js');
export default (game, t, act, mem) => {
  const g = game.g, une = (k, f) => { if (!mem[k]) { mem[k] = true; f(); } }, tir = a => { const p = [CX + Math.cos(a) * 180, CY + Math.sin(a) * 180]; act.down(...p); act.up(...p); };
  if (t > 1) une('soleil', () => { g.m.B = g.m.B.filter(b => b.k < 5); g.m.B.push(corps(9, CX - 57, CY), corps(9, CX + 57, CY)); });
  if (t > 6) une('comete', () => { for (let i = 0; i < 9; i++) g.m.B.push(corps(1 + i % 4, CX - 90 + i * 22, CY + (i % 2 ? 14 : -14), { gel: i === 4 })); g.file[0] = { k: 0, com: 1 }; });
  if (t > 6.6) une('tir', () => tir(0.05));
  if (t > 9) une('octave', () => g.m.B.push(corps(11, CX + 60, CY - 90)));
  if (t > 11) une('partis', () => { g.m.B = g.m.B.filter(b => b.k === 11); });
  if (t > 12) une('plein', () => { for (let i = 0; i < 17; i++) g.m.B.push(corps([6, 7, 5, 8][i % 4], CX + Math.cos(i * 2.4) * (30 + i * 4), CY + Math.sin(i * 2.4) * (30 + i * 4), { gel: i % 7 && 0.01 })); });
};
