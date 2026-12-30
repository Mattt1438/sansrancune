// Sauvegarde locale.
const KEY = 'sansrancune.v1';
const num = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.round(v) : d;
export function load(raw) {
  let s = {}; try { s = JSON.parse(raw ?? localStorage.getItem(KEY)) || {}; } catch (e) {}
  const days = {}, gouts = {};
  for (const [g, r] of Object.entries(s.gouts || {})) if (typeof r?.up === 'boolean') gouts[g] = { up: r.up, sent: !!r.sent };   // « Ce jeu te plaît ? »
  for (const [d, r] of Object.entries(s.days || {})) if (/^\d{8}$/.test(d) && r && r.game)
    days[d] = { game: String(r.game), first: num(r.first), best: Math.max(num(r.best), num(r.first)), tries: Math.max(1, num(r.tries, 1)), time: num(r.time), sent: !!r.sent };
  return {
    name: typeof s.name === 'string' ? s.name : '', sentName: typeof s.sentName === 'string' ? s.sentName : '', token: typeof s.token === 'string' ? s.token : '', muted: !!s.muted, news: num(s.news), crown: num(s.crown), grimace: typeof s.grimace === 'string' ? s.grimace : '', days, gouts,
    crews: Array.isArray(s.crews) ? s.crews.filter(c => c && c.code && c.name) : [], crew: s.crew || '',
    open: s.open && s.open.day && s.open.game ? s.open : null,
  };
}
export const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };

// Un essai compte dès le premier toucher. `open` garde le score en cours : fermer l'app ne l'efface pas.
export function record(s, { day, game, score, time }) {
  score = num(score); time = num(time);
  const old = ever(s, game, day);
  const r = s.days[day], first = !r || r.game !== game;
  const prev = first ? null : r.best;
  s.days[day] = first ? { game, first: score, best: score, tries: 1, time, sent: false }
    : { ...r, best: Math.max(r.best, score), tries: r.tries + 1, time: r.time + time, sent: false };
  s.open = null;
  // absolute : bat aussi les passages précédents de ce jeu
  return { first, record: prev !== null && score > prev, prev, absolute: !!old && score > Math.max(old.best, prev ?? 0) };
}
// Record de tous les temps sur un jeu. Les journées ne sont jamais effacées, donc il survit au retour du jeu.
export function ever(s, game, except) {
  let r = null;
  for (const d in s.days) if (s.days[d].game === game && +d !== except && (!r || s.days[d].best > r.best)) r = { best: s.days[d].best, day: +d };
  return r;
}
// Ta place parmi les autres : `next` est le rival juste devant, ou le premier poursuivant si personne n'est devant. `gap` : l'écart, 0 à égalité.
export function place(rows, best) {
  const others = rows.filter(r => !r.me).sort((a, b) => b.best - a.best), ahead = others.filter(r => r.best > best), next = others.find(r => r.best === best) || ahead.at(-1) || others[0];
  return next ? { rank: ahead.length + 1, of: others.length + 1, next: next.name, gap: Math.abs(next.best - best) } : null;
}
export function today(d = new Date()) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
export function clock(s) { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min ${String(s % 60).padStart(2, '0')}` : `${s} s`; }

// Les badges se recalculent aussi après restauration des scores sur un autre appareil.
export function achievements(s, game) {
  let tries = 0, time = 0, best = 0, improved = false;
  for (const r of Object.values(s.days)) if (r.game === game) {
    tries += r.tries; time += r.time; best = Math.max(best, r.best);
    if (r.best > r.first) improved = true;
  }
  return [
    ['Décollage', 'Marquer un premier point', best, 1],
    ['Revanche', 'Battre ton premier score du jour', +improved, 1],
    ['Encore une', 'Faire 5 essais', tries, 5],
    ['Insatiable', 'Faire 25 essais', tries, 25],
    ['En rythme', 'Jouer 5 minutes', time, 300],
    ['Marathon', 'Jouer 30 minutes', time, 1800],
  ].map(([name, goal, value, max]) => ({ name, goal, value, max, earned: value >= max }));
}
