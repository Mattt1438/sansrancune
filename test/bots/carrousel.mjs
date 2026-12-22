// Joueur qui réfléchit : simule l'effet de chaque pile quelques coups d'avance, avec ce qui est visible, et garde l'anneau léger.
const settle = (g, dep) => {              // charge de l'anneau une fois tout livré, si `dep` groupes sont sortis de chaque pile
  const rel = {}; let load = 0, gone = 0;
  g.piles.forEach((p, i) => { for (let j = 0; j < dep[i]; j++) { const s = p.q[j]; rel[s.c] = (rel[s.c] || 0) + s.n; load += s.n; } });
  for (const d of g.docks) for (const s of d.q) { const a = rel[s.c] || 0; if (a >= s.n) { rel[s.c] -= s.n; load -= s.n; gone++; } else { load -= a; break; } }
  return { load, gone };
};
const DEEP = 8;
function best(g, dep, n, memo) {          // → [note, pile]
  const key = dep.join(); return memo.get(key) || (memo.set(key, look(g, dep, n, memo)), memo.get(key));   // même état = même profondeur
}
function look(g, dep, n, memo) {
  const { load, gone } = settle(g, dep), rock = g.L.rock && g.L.rock.at > gone ? g.L.rock.n : 0;
  if (g.piles.every((p, i) => dep[i] >= p.q.length)) return [1000, -1];
  if (!n) return [gone * 6 - load, -1];
  let top = [-1000, -1];
  g.piles.forEach((p, i) => {
    const s = p.q[dep[i]]; if (!s || s.ice > gone || load + rock + s.n > g.N) return;
    if (s.hide && dep[i] > p.d) { const v = gone * 6 - load - 3; if (v > top[0]) top = [v, i]; return; }   // surprise : on ne sait pas
    dep[i]++; const v = best(g, dep, n - 1, memo)[0]; dep[i]--; if (v > top[0]) top = [v, i];
  });
  return top;
}
export default (game, t, act, mem) => {
  const g = game.g; if (g.ph !== 'jeu') { mem.next = t + 0.7; return; }     // le temps de regarder le nouveau tableau
  if (t < (mem.next ?? 1)) return;
  let [, i] = best(g, g.piles.map(p => p.d), DEEP, new Map());
  if (i < 0) i = g.piles.findIndex(p => p.q[p.d] && !(p.q[p.d].ice > g.gone) && p.q[p.d].n <= g.free);   // perdu : il tente quand même
  if (i < 0) return;
  const p = g.piles[i], s = p.q[p.d]; if (s.ice > g.gone || s.n > g.free || p.out.length) return;      // il attend que ça se libère
  act.down(p.x, 600); mem.next = t + (mem.pace ?? 1.1);
};
