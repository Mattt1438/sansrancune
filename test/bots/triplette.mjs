// Joueurs de Triplette. Le plan du bon joueur : charger des paires dont le troisième est déjà visible, puis tout finir d'affilée.
// flou : part du temps où il entame une sorte dont il ne voit que deux pareils.
// glace : casse les blocs dès que la suite est finie, sinon seulement quand il n'y a plus rien d'autre à faire. aim : garde l'aimant pour prolonger une suite. cmd : 0 ignore les commandes.
// pace : secondes par geste. plan : paires préparées avant de finir. err : part de gestes étourdis. vue : jouets dégagés regardés à la fois.
const AIMANT = 10, CAISSE = 11, VISE = [[0, 0], [0, -0.6], [-0.6, 0], [0.6, 0], [0, 0.6]];
export const joue = ({ pace = 0.7, plan = 3, err = 0, vue = 99, flou = 0, cmd = 1, glace = 1, aim = 1, mode = '' } = {}) => (game, t, act, mem) => {
  const g = game.g, voulu = cmd ? g.cmd?.k : undefined; if (g.ph !== 'jeu') { mem.next = t + pace; return; }
  if (t < (mem.next ?? pace)) return;
  const h = () => { mem.s = Math.imul((mem.s ?? 12345) ^ (mem.s ?? 12345) >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0; return ((mem.s ^ mem.s >>> 13) >>> 0) / 4294967296; };
  const tout = g.tas.filter(b => game.libre(b) && (mode || Math.abs(b.vy) < 1.5)), blocs = tout.filter(b => b.gel), P = game.places(); let l = tout.filter(b => !b.gel);
  while (l.length > vue) l.splice(Math.floor(h() * l.length), 1);
  const bout = b => { for (const p of b.p) for (const [u, v] of VISE) { const q = [p.x + u * p.r, p.y + v * p.r]; if (game.vise(...q) === b) return q; } return [b.x, b.y]; };   // on vise la partie visible
  const pris = Array(12).fill(0), vus = Array(12).fill(0); let n = 0; for (const i of g.tray) if (!i.out) { pris[i.k]++; n++; } for (const b of l) vus[b.k]++;
  const prend = b => { act.down(...bout(b)); mem.next = t + pace * (0.85 + 0.3 * h()); }, pres = b => glace && g.givre?.vers === b ? -9 : 0, un = k => prend(l.filter(b => b.k === k).sort((a, b) => pres(a) - pres(b) || a.l - b.l)[0]);
  if (!l.length) return blocs.length && mode !== 'avant' ? prend(blocs[0]) : mode === 'avant' ? avant() : undefined;
  const jouets = l.filter(b => b.k < AIMANT), aimant = l.find(b => b.k === AIMANT), caisse = l.find(b => b.k === CAISSE);
  if (mode === 'hasard' || h() < err) return prend(l[Math.floor(h() * l.length)]);
  if (mode === 'pire') { const q = jouets.filter(b => pris[b.k] < 2); return prend((q.length ? q : l).sort((a, b) => pris[a.k] - pris[b.k])[0]); }
  if (mode === 'avant') return avant();
  function avant() { const b = g.tas.filter(b => b.k !== AIMANT).sort((a, b) => a.z - b.z)[0]; if (b && game.libre(b)) return prend(b); const o = l.find(b => b.k === AIMANT); return g.calme.every((c, l) => c > 0.3 || !g.couche[l].length) && o && prend(o); }   // l'ordre prouvé ; l'aimant seulement s'il bouche le passage (il prend les suivants dans l'ordre)
  if (mode === 'navette' && t < 50) { const c = g.cmd?.k; return jouets.some(b => b.k === c) && n < P - 1 + (pris[c] === 2) ? un(c) : undefined; }   // ne sert que les commandes, sinon attend
  // La glace gagne du terrain : on sauve le jouet visé s'il sert, sinon on casse les blocs quand la suite est finie.
  if (glace && !g.suite && blocs.length) { const bl = blocs.sort((a, b) => a.gel - b.gel || pris[b.k] - pris[a.k])[0]; return prend(bl); }
  if (n >= P - 2 && aimant && !jouets.some(b => pris[b.k] === 2)) return prend(aimant);
  if (caisse && (n <= 2 || !jouets.length)) return prend(caisse);
  // Sortes qu'on peut finir avec ce qu'on voit. La commande passe devant, puis ce qui est déjà commencé.
  const urge = k => (voulu === k ? 5 : 0) + pris[k] * 2 + Math.min(vus[k], 4) * 0.1, bons = Array.from({ length: 10 }, (_, k) => k).filter(k => vus[k] && pris[k] + vus[k] >= (h() < flou ? 2 : 3)).sort((a, b) => urge(b) - urge(a));
  let place = n; const choix = []; for (const k of bons) if (choix.length < plan && place + Math.max(0, 2 - pris[k]) <= P - 1) { choix.push(k); place += Math.max(0, 2 - pris[k]); }
  if (choix.length) {
    const finir = bons.filter(k => pris[k] === 2).sort((a, b) => (a === voulu) - (b === voulu));   // la commande en dernier : elle double le plus gros maillon
    if (g.suite && finir.length) return un(finir[0]);
    if (g.suite && aim && aimant) return prend(aimant);
    const presse = voulu !== undefined && g.cmd.T - g.cmd.t < 3 && choix.includes(voulu), manque = !presse && choix.find(k => pris[k] < 2);
    if (manque !== undefined && manque !== false) return un(manque);
    return un(choix.at(-1) === voulu ? choix[0] : choix.at(-1));
  }
  if (g.suite && aim && aimant) return prend(aimant);
  const fini = bons.find(k => pris[k] === 2); if (fini !== undefined) return un(fini);
  const bloc = blocs.find(b => pris[b.k] === 2) || blocs[0]; if (bloc && pris[bloc.k]) return prend(bloc);
  if (aimant && n >= 1) return prend(aimant); if (!jouets.length) return prend(l[0]);
  // Rien à finir : on dégage ce qui cache le plus, de préférence une sorte déjà entamée.
  const cache = b => g.tas.filter(o => o.l > b.l && !game.libre(o) && Math.hypot(o.x - b.x, o.y - b.y) < 45).length; prend(jouets.sort((a, b) => pris[b.k] * 3 + cache(b) - pris[a.k] * 3 - cache(a))[0]);
};
export default joue({ pace: 0.62, plan: 2, err: 0.02 });
