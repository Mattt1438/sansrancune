// API de Sans rancune. Les fichiers du jeu sont servis directement par Cloudflare ; seul /api/* passe ici.
import { GRIMACES, PROJECTILES } from '../public/grimaces.js';
import { auxPoints, bilan, couronne, prix, ptsOf } from '../public/points.js';
import { dayNum as jour, numDay, seasonOf } from '../public/saisons.js';
import { allowed, beaten, publicKey, raw, remind, send } from './push.js';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sans I, O, 0, 1 : un code se dicte sans erreur
const MAX_CREW = 50, GAME = /^[a-z]{2,20}$/, OPENING = 20261221;
class Refus extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const same = n => n.normalize('NFKD').replace(/[\p{M}\s]/gu, '').toLowerCase();   // « Élodie » et « elodie » sont le même nom
const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const int = (v, lo, hi) => { if (!Number.isInteger(v) || v < lo || v > hi) throw new Refus(400, 'Score invalide.'); return v; };
const dayNum = d => Date.UTC(Math.floor(d / 1e4), Math.floor(d / 100) % 100 - 1, d % 100) / 864e5;
const isDay = d => { const t = new Date(dayNum(d) * 864e5); return t.getUTCFullYear() * 1e4 + (t.getUTCMonth() + 1) * 100 + t.getUTCDate() === d; };
function text(v, max, what) {
  const s = typeof v === 'string' ? v.normalize('NFC').replace(/\s+/g, ' ').replace(/(?!\u200d)\p{C}/gu, '').trim() : '';
  if (!s.replace(/\u200d/g, '') || [...s].length > max) throw new Refus(400, `${what} : entre 1 et ${max} caractères.`);
  return s;
}
async function body(req) {
  const s = await req.text(); if (s.length > 12000) throw new Refus(413, 'Trop long.');
  try { const d = JSON.parse(s); if (d && typeof d === 'object') return d; } catch (e) {}
  throw new Refus(400, 'Demande illisible.');
}
const code = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => ALPHA[b & 31]).join('');

const rangs = async (q, s) => (await q('SELECT r.*, p.name, p.grimace FROM rangs r JOIN players p ON p.id = r.player WHERE r.day BETWEEN ? AND ? ORDER BY r.day', s.from, s.to).all()).results;

function sobriquet({ tries, wins, lasts, feat }) {
  if (wins >= 5) return { name: 'Terreur du podium', goal: 'Gagner cinq journées' };
  if (tries >= 100) return { name: 'Encore un essai', goal: 'Cumuler cent parties' };
  if (lasts >= 3) return { name: 'Ferme la marche', goal: 'Finir trois journées à la dernière place en solo' };
  if (feat) return { name: 'As dans sa manche', goal: 'Réussir un défi de jeu' };
  if (wins) return { name: 'Vole la vedette', goal: 'Gagner une journée' };
  return null;
}

async function route(req, env, path, ctx) {
  const token = /^Bearer ([0-9a-f]{48})$/.exec(req.headers.get('authorization') || '')?.[1];
  if (!(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || 'local' })).success) throw new Refus(429, 'Doucement. Réessaie dans une minute.');
  // Ce que les joueurs pensent des jeux : des totaux, aucun nom. Public, pour préparer la saison suivante.
  if (req.method + ' ' + path === 'GET /gouts') return { jeux: (await env.DB.prepare('SELECT game, pour, contre FROM jeux_aimes').all()).results };
  if (!token) throw new Refus(401, 'Joueur inconnu.');
  const device = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a), key = req.method + ' ' + path;
  const me = (await q('SELECT player FROM devices WHERE id = ?', device).first())?.player || device;
  let m;

  // Un nom = un joueur. Reprendre un nom existant demande `claim` : l'appareil rejoint ce joueur et y verse ses propres scores.
  // Sans mot de passe, c'est un choix : on se fait confiance entre amis. ponytail: lit tous les noms, indexer un nom normalisé au-delà de quelques milliers de joueurs.
  if (key === 'PUT /me') {
    const b = await body(req), name = text(b.name, 16, 'Surnom');
    const twin = (await q('SELECT id, name FROM players WHERE id <> ? ORDER BY created', me).all()).results.find(p => same(p.name) === same(name));
    if (twin && b.claim !== true) throw new Refus(409, 'Ce nom est déjà pris.');
    if (twin) {
      await env.DB.batch([
        q(`INSERT INTO scores (day, player, game, first, best, tries, time, feat) SELECT day, ?1, game, first, best, tries, time, feat FROM scores WHERE player = ?2
          ON CONFLICT (day, player) DO UPDATE SET feat = max(feat, excluded.feat), best = max(best, excluded.best), tries = tries + excluded.tries, time = time + excluded.time WHERE game = excluded.game`, twin.id, me),
        q('DELETE FROM scores WHERE player = ?', me), q('UPDATE feedback SET player = ? WHERE player = ?', twin.id, me),
        q('UPDATE ideas SET player = ? WHERE player = ?', twin.id, me), q('UPDATE comments SET player = ? WHERE player = ?', twin.id, me), q('UPDATE OR IGNORE votes SET player = ? WHERE player = ?', twin.id, me), q('DELETE FROM votes WHERE player = ?', me), q('UPDATE OR IGNORE gouts SET player = ? WHERE player = ?', twin.id, me), q('DELETE FROM gouts WHERE player = ?', me),
        q('UPDATE devices SET player = ? WHERE player = ?', twin.id, me), q('UPDATE subs SET player = ? WHERE player = ?', twin.id, me),
        q('UPDATE tartes SET victim = ? WHERE victim = ?', twin.id, me), q('UPDATE tartes SET player = ? WHERE player = ?', twin.id, me), q('DELETE FROM tartes WHERE victim = player'), q('DELETE FROM players WHERE id = ?', me), q('INSERT OR REPLACE INTO devices (id, player) VALUES (?, ?)', device, twin.id)]);
      return { name: twin.name };
    }
    await q('INSERT INTO players (id, name) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name', me, name).run();
    return { name };
  }
  // Un avis n'exige ni nom ni équipage.
  if (key === 'POST /feedback') {
    const b = await body(req), kind = b.kind, game = b.game ?? null, rating = b.rating ?? null;
    if (!['jeu', 'idee', 'bug'].includes(kind)) throw new Refus(400, 'Type d’avis invalide.');
    if (game !== null && !(typeof game === 'string' && GAME.test(game))) throw new Refus(400, 'Jeu invalide.');
    if (rating !== null && ![1, 2, 3].includes(rating)) throw new Refus(400, 'Note invalide.');
    const msg = kind === 'jeu' && rating && !String(b.text || '').trim() ? '' : text(b.text, 1000, 'Message');
    const context = kind === 'bug' && b.context ? text(b.context, 300, 'Contexte') : '';
    if ((await q('SELECT count(*) AS n FROM feedback WHERE player = ? AND created > unixepoch() - 86400', me).first()).n >= 30) throw new Refus(429, 'Merci, c’est noté. Reviens demain pour la suite.');
    await q('INSERT INTO feedback (player, kind, game, rating, text, context) VALUES (?, ?, ?, ?, ?, ?)', me, kind, game, kind === 'jeu' ? rating : null, msg, context).run();
    return { ok: true };
  }
  const player = await q('SELECT name, grimace FROM players WHERE id = ?', me).first();
  if (!player) throw new Refus(401, 'Joueur inconnu.');
  if ((m = /^GET \/badges\/(\d{8})$/.exec(key))) {
    const day = +m[1];
    if (!isDay(day) || jour(day) > Date.now() / 864e5 + 0.6) throw new Refus(400, 'Jour invalide.');
    const [social, standings, history] = await Promise.all([
      q(`SELECT (SELECT count(*) FROM votes v JOIN ideas i ON i.id=v.idea WHERE v.player=?1 AND i.player<>?1) AS votes,
        EXISTS(SELECT 1 FROM idees WHERE player=?1 AND statut IN ('acceptee','faite')) AS idea,
        EXISTS(SELECT 1 FROM scores a JOIN scores b ON a.day=b.day AND a.game=b.game AND a.best=b.best+1
          WHERE a.player=?1 AND a.day<?2) AS edge`, me, day).first(),
      q(`SELECT r.game, sum(r.rang=1) AS wins, max(r.rang<=3 AND r.n>=5) AS podium,
          max(r.rang=1 AND rival.best>0 AND 4*mine.best>=5*rival.best) AS dominant
        FROM rangs r JOIN scores mine ON mine.day=r.day AND mine.player=r.player
        JOIN (SELECT day, max(best) AS best FROM scores WHERE player<>?1 AND day<?2 GROUP BY day) rival ON rival.day=r.day
        WHERE r.player=?1 AND r.day<?2 AND r.n>1 GROUP BY r.game`, me, day).all(),
      q('SELECT * FROM rangs WHERE day>=? AND day<? ORDER BY day', OPENING, seasonOf(day).from).all(),
    ]);
    const seasons = new Map();
    for (const row of history.results) {
      const s = seasonOf(row.day);
      if (!seasons.has(s.no)) seasons.set(s.no, { s, rows: [] });
      seasons.get(s.no).rows.push(row);
    }
    const crown = [...seasons.values()].some(({ s, rows }) => couronne(bilan(rows, s)).some(p => p.player === me));
    const byGame = key => Object.fromEntries(standings.results.filter(r => r[key]).map(r => [r.game, r[key]]));
    return { ...social, crown, wins: byGame('wins'), podium: byGame('podium'), dominant: byGame('dominant') };
  }
  if (key === 'GET /me') { const [d, g] = await Promise.all([q('SELECT day, game, first, best, tries, time, feat FROM scores WHERE player = ?', me).all(), q('SELECT game, up FROM gouts WHERE player = ?', me).all()]); return { ...player, days: d.results, gouts: Object.fromEntries(g.results.map(r => [r.game, !!r.up])) }; }

  // « Ce jeu te plaît ? » : { gouts: { jeu: true | false } }. Un nouvel avis remplace l'ancien.
  if (key === 'PUT /gouts') {
    const { gouts } = await body(req), l = gouts && typeof gouts === 'object' ? Object.entries(gouts) : [];
    if (!l.length || l.length > 100 || l.some(([g, up]) => !GAME.test(g) || typeof up !== 'boolean')) throw new Refus(400, 'Avis invalide.');
    await env.DB.batch(l.map(([g, up]) => q('INSERT INTO gouts (player, game, up) VALUES (?, ?, ?) ON CONFLICT (player, game) DO UPDATE SET up = excluded.up, created = unixepoch()', me, g, +up))); return { ok: true };
  }

  // Narguer : la grimace du meneur, ce qu'on lui lance, et ce qu'on a reçu, marqué une fois vu.
  if (key === 'PUT /grimace') {
    const { grimace } = await body(req); if (typeof grimace !== 'string' || !Object.hasOwn(GRIMACES, grimace)) throw new Refus(400, 'Grimace inconnue.');
    await q('UPDATE players SET grimace = ? WHERE id = ?', grimace, me).run(); return { ok: true };
  }
  // Le score part avant le choix : la ligne existe déjà (une tarte), on dit seulement ce qui vole. Trop tard si le détrôné l'a déjà vue.
  if (key === 'PUT /tarte') {
    const { day, quoi } = await body(req); if (typeof quoi !== 'string' || !Object.hasOwn(PROJECTILES, quoi) || !Number.isInteger(day)) throw new Refus(400, 'Projectile inconnu.');
    await q('UPDATE tartes SET quoi = ?1 WHERE seen = 0 AND id = (SELECT max(id) FROM tartes WHERE player = ?2 AND day = ?3)', quoi, me, day).run(); return { ok: true };
  }
  if (key === 'DELETE /tarte') { await q('UPDATE tartes SET seen = 1 WHERE victim = ? AND seen = 0', me).run(); return { ok: true }; }

  // Notifications. PUT sert aussi à rattacher un navigateur déjà abonné au joueur actuel.
  if (key === 'GET /push') return { key: publicKey(env) };
  if (key === 'PUT /push') {
    const b = await body(req), s = [b.endpoint, b.p256dh, b.auth, b.tz]; let ok = s.every(v => typeof v === 'string' && v.length < 1000) && allowed(b.endpoint);
    try { ok &&= raw(b.p256dh).length === 65 && raw(b.auth).length === 16 && !!new Intl.DateTimeFormat('fr', { timeZone: b.tz }); } catch (e) { ok = false; }
    if (!ok) throw new Refus(400, 'Notifications impossibles sur ce navigateur.');
    await q('INSERT INTO subs (endpoint, player, p256dh, auth, tz) VALUES (?, ?, ?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET player = excluded.player, p256dh = excluded.p256dh, auth = excluded.auth, tz = excluded.tz', b.endpoint, me, b.p256dh, b.auth, b.tz).run();
    // `test` : à l'activation, un essai différé laisse le temps de fermer l'app.
    if (b.test === true && env.VAPID) ctx.waitUntil(new Promise(r => setTimeout(r, 10000)).then(() => send(env, [{ endpoint: b.endpoint, p256dh: b.p256dh, auth: b.auth, msg: { title: 'Les notifications marchent', body: 'On te prévient si on te bat, et vers 18 h si tu n’as pas joué.', tag: 'essai' } }])).catch(e => console.error(e)));
    return { ok: true };
  }
  if (key === 'DELETE /push') { await q('DELETE FROM subs WHERE endpoint = ? AND player = ?', String((await body(req)).endpoint), me).run(); return { ok: true }; }

  if (key === 'POST /scores') {
    const list = (await body(req)).scores, now = Date.now() / 864e5;
    if (!Array.isArray(list) || !list.length || list.length > 50) throw new Refus(400, 'Scores invalides.');
    const seen = new Set();
    const line = b => {
      // Un jour local peut être en avance sur UTC. Les jours passés sont acceptés : on garde les records d'avant l'équipage.
      if (!Number.isInteger(b?.day) || !isDay(b.day) || b.day < OPENING || dayNum(b.day) > now + 0.6 || seen.has(b.day)) throw new Refus(400, 'Jour invalide.');
      seen.add(b.day);
      if (typeof b.game !== 'string' || !GAME.test(b.game)) throw new Refus(400, 'Jeu invalide.');
      const first = int(b.first, 0, 1e7);
      // Idempotent : renvoyer un résultat ne change rien, et le premier score est définitif.
      return q(`INSERT INTO scores (day, player, game, first, best, tries, time, feat) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (day, player) DO UPDATE SET feat = max(feat, excluded.feat), best = max(best, excluded.best), tries = max(tries, excluded.tries), time = max(time, excluded.time)
        WHERE game = excluded.game AND (excluded.best > best OR excluded.tries > tries OR excluded.time > time OR excluded.feat > feat)`, b.day, me, b.game, first, int(b.best, first, 1e7), int(b.tries, 1, 1e5), int(b.time, 0, 172800), b.feat ? 1 : 0);
    };
    // Une journée refusée (horloge déréglée) ne doit pas bloquer les autres : on dit lesquelles sont gardées.
    const rows = [], kept = []; let refus;
    for (const b of list) try { rows.push(line(b)); kept.push(b.day); } catch (e) { if (!(e instanceof Refus)) throw e; refus = e; }
    if (!rows.length) throw refus;
    const last = list.filter(b => kept.includes(b.day)).reduce((a, b) => b.day > a.day ? b : a);   // seul le jour en cours peut doubler quelqu'un
    const old = (await q('SELECT best FROM scores WHERE day = ? AND player = ?', last.day, me).first())?.best ?? -1;
    // Seul en tête après un dépassement, on peut viser l’unique rival détrôné.
    const tete = q('SELECT r.player, p.name, p.grimace FROM rangs r JOIN players p ON p.id = r.player WHERE r.day = ? AND r.rang = 1', last.day);
    const res = await env.DB.batch([tete, ...rows, tete]), avant = res[0].results, apres = res.at(-1).results;
    const pris = apres.length === 1 && apres[0].player === me && !(avant.length === 1 && avant[0].player === me);
    const doubles = avant.filter(r => r.player !== me);
    const proie = pris && doubles.length === 1 && dayNum(last.day) > now - 2 ? doubles[0] : null;
    if (pris) await q('UPDATE tartes SET seen = 1 WHERE victim = ? AND day = ?', me, last.day).run();   // déjà vengé
    if (proie) await q('INSERT INTO tartes (victim, day, player) VALUES (?, ?, ?)', proie.player, last.day, me).run();
    if (last.best > old && env.VAPID) ctx.waitUntil(beaten(env, me, player, { ...last, old, proie: proie?.player }).catch(e => console.error(e)));
    return { kept, tarte: proie && { day: last.day, name: proie.name, grimace: proie.grimace } };
  }
  // Classement commun à tous les joueurs. ponytail: 100 premiers seulement, ajouter la ligne du joueur s'il est au-delà.
  if ((m = /^GET \/board\/(\d{8}|records\/[a-z]{2,20})$/.exec(key))) {
    const { results } = m[1].startsWith('records/') ? await q(`SELECT p.name, s.game, max(s.best) AS best, s.day, sum(s.tries) AS tries, sum(s.time) AS time, s.player = ?1 AS me
      FROM scores s JOIN players p ON p.id = s.player WHERE s.game = ?2 GROUP BY s.player ORDER BY best DESC, s.day LIMIT 100`, me, m[1].slice(8)).all()
      : await q(`SELECT p.name, p.grimace, s.game, s.first, s.best, s.tries, s.time, s.player = ?1 AS me, r.rang
      FROM rangs r JOIN scores s ON s.day = r.day AND s.player = r.player JOIN players p ON p.id = r.player
      WHERE r.day = ?2 ORDER BY r.rang, p.name LIMIT 100`, me, +m[1]).all();
    // `votes` : idées qui attendent le vote du joueur (pastille de l'accueil). `idea` : la plus ancienne, proposée en fin de partie.
    const cursor = Number(new URL(req.url).searchParams.get('after')), after = Number.isSafeInteger(cursor) ? cursor : 0;
    const { n = 0, ...idea } = await q('SELECT i.id, de AS name, texte AS text, count(*) OVER () AS n FROM idees i WHERE statut = ?1 AND player <> ?2 AND NOT EXISTS (SELECT 1 FROM votes WHERE idea = i.id AND player = ?2) ORDER BY (i.id > ?3) DESC, i.id LIMIT 1', 'vote', me, after).first() || {};
    // `wins` : victoires des journées finies avant celle-ci. `last` : la dernière. ponytail: relit tous les scores, garder un total par joueur au-delà de quelques milliers de lignes.
    const wins = m[1].startsWith('records/') ? [] : (await q(`SELECT p.name, count(*) AS n, max(v.day) AS last, v.player = ?1 AS me FROM victoires v JOIN players p ON p.id = v.player
      WHERE v.day < ?2 GROUP BY v.player ORDER BY n DESC, last DESC`, me, +m[1]).all()).results;
    if (m[1].startsWith('records/')) return { rows: results.map(r => ({ ...r, me: !!r.me })), votes: n, idea: n && idea.id > after ? idea : null, wins: [] };
    // `crown` et `prix` : la saison d'avant. `race` : la course en cours, sans la journée du jour. Les règles sont dans points.js.
    // ponytail: relit deux saisons à chaque fois, garder le résultat des saisons finies au-delà de quelques dizaines de joueurs.
    const day = +m[1], s = seasonOf(day), old = s.no > 1 ? seasonOf(numDay(jour(s.from) - 1)) : null, court = l => l.map(p => ({ name: p.name, n: p.n, me: p.player === me }));
    const [avant, encours] = await Promise.all([old ? rangs(q, old) : [], rangs(q, s)]), crown = old ? court(couronne(bilan(avant, old))) : [], race = bilan(encours, s, day - 1).filter(p => p.n).map(p => ({ name: p.name, n: p.n, rang: p.rang, me: p.player === me }));
    const gagnes = old && auxPoints(old) && crown.length ? prix(avant, (await q('SELECT victim AS player, count(*) AS n FROM tartes WHERE day BETWEEN ? AND ? GROUP BY victim', old.from, old.to).all()).results, { ...old, mi: numDay(jour(old.from) + (old.total >> 1) - 1) }).map(p => ({ id: p.id, n: p.n, qui: court(p.qui) })) : [];
    const tarte = await q('SELECT p.name, t.quoi FROM tartes t JOIN players p ON p.id = t.player WHERE t.victim = ? AND t.day = ? AND t.seen = 0 ORDER BY t.id DESC LIMIT 1', me, day).first();
    return { rows: results.map(r => ({ ...r, me: !!r.me })), votes: n, idea: n && idea.id > after ? idea : null, wins: wins.map(w => ({ ...w, me: !!w.me })), crown, race, tarte, prix: gagnes };
  }
  // Classement de la saison en cours. `move` : places gagnées hier. `auj` : points de la journée en cours, provisoires.
  if ((m = /^GET \/saison\/(\d{8})$/.exec(key))) {
    if (!isDay(+m[1])) throw new Refus(400, 'Jour invalide.');
    const day = +m[1], s = seasonOf(day), hier = numDay(jour(day) - 1);
    const [all, honors] = await Promise.all([rangs(q, s), q(`SELECT r.player, sum(s.tries) AS tries, max(s.feat) AS feat,
      sum(r.day < ?2 AND r.n > 1 AND r.rang = 1) AS wins,
      sum(r.day < ?2 AND r.n > 1 AND r.rang = r.n) AS lasts
      FROM rangs r JOIN scores s ON s.day = r.day AND s.player = r.player
      WHERE r.day BETWEEN ?1 AND ?2 GROUP BY r.player`, OPENING, day).all()]);
    const titles = new Map(honors.results.map(h => [h.player, sobriquet(h)]));
    const list = bilan(all, s, hier), avant = new Map(bilan(all, s, numDay(jour(day) - 2)).filter(p => p.jours).map(p => [p.player, p.rang])), auj = new Map(all.filter(r => r.day === day).map(r => [r.player, auxPoints(s) ? ptsOf(r.rang, r.n, day === s.to) : +(r.rang === 1 && r.n > 1)]));
    return { rows: list.slice(0, 100).map(p => ({ name: p.name, grimace: p.grimace, me: p.player === me, rang: p.rang, n: p.n, wins: p.wins, jours: p.jours, move: avant.has(p.player) ? avant.get(p.player) - p.rang : 0, auj: auj.get(p.player) ?? null, sobriquet: titles.get(p.player) ?? null })), mine: list.find(p => p.player === me)?.days ?? [] };
  }
  // Boîte à idées. La règle du vote est dans la vue `idees`. ponytail: 50 idées au plus, paginer au-delà.
  if (key === 'GET /ideas') {
    const [ideas, comments] = await env.DB.batch([
      q(`SELECT i.id, de AS name, texte AS text, pour, contre, statut, ends - unixepoch() AS "left", i.player = ?1 AS me, v.yes AS vote
        FROM idees i LEFT JOIN votes v ON v.idea = i.id AND v.player = ?1 ORDER BY (statut = 'vote' AND i.player <> ?1 AND v.yes IS NULL) DESC, statut = 'vote' DESC, i.id DESC LIMIT 50`, me),
      q('SELECT c.idea, p.name, c.text FROM comments c JOIN players p ON p.id = c.player ORDER BY c.id')]);
    return { ideas: ideas.results.map(i => ({ ...i, me: !!i.me, comments: comments.results.filter(c => c.idea === i.id).map(({ name, text }) => ({ name, text })) })) };
  }
  if (key === 'POST /ideas') {
    const msg = text((await body(req)).text, 500, 'Idée');
    if ((await q('SELECT count(*) AS n FROM ideas WHERE player = ? AND created > unixepoch() - 86400', me).first()).n >= 5) throw new Refus(429, 'Cinq idées par jour, c’est déjà beaucoup. Reviens demain.');
    return q('INSERT INTO ideas (player, text) VALUES (?, ?) RETURNING id', me, msg).first();
  }
  if ((m = /^(PUT|POST) \/ideas\/(\d{1,9})\/(vote|comments)$/.exec(key))) {
    const id = +m[2], b = await body(req), idea = await q('SELECT player, statut FROM idees WHERE id = ?', id).first();
    if (!idea) throw new Refus(404, 'Cette idée n’existe plus.');
    if (m[1] === 'PUT' && m[3] === 'vote') {
      if (typeof b.yes !== 'boolean') throw new Refus(400, 'Vote invalide.');
      if (idea.player === me) throw new Refus(403, 'On ne vote pas pour sa propre idée.');
      if (idea.statut !== 'vote') throw new Refus(409, 'Le vote est terminé.');
      const result = await q(`INSERT INTO votes (idea, player, yes) SELECT id, ?, ? FROM idees WHERE id = ? AND statut = 'vote' ON CONFLICT (idea, player) DO UPDATE SET yes = excluded.yes`, me, +b.yes, id).run();
      if (!result.meta.changes) throw new Refus(409, 'Le vote est terminé.');
      return { ok: true };
    }
    if (m[1] === 'POST' && m[3] === 'comments') {
      const msg = text(b.text, 300, 'Commentaire');
      if ((await q('SELECT count(*) AS n FROM comments WHERE player = ? AND created > unixepoch() - 86400', me).first()).n >= 50) throw new Refus(429, 'Tu as beaucoup commenté aujourd’hui. Reviens demain.');
      await q('INSERT INTO comments (idea, player, text) VALUES (?, ?, ?)', id, me, msg).run();
      return { ok: true };
    }
  }
  // Équipages (classements privés) : prêts et testés, mais l'app ne les propose pas pour l'instant.
  if (key === 'POST /crews') {
    const name = text((await body(req)).name, 20, 'Nom'), c = code();
    await env.DB.batch([q('INSERT INTO crews (code, name) VALUES (?, ?)', c, name), q('INSERT INTO members (crew, player) VALUES (?, ?)', c, me)]);
    return { code: c, name };
  }
  if ((m = /^POST \/crews\/([A-Z0-9]{6})\/join$/.exec(key))) {
    const crew = await q('SELECT code, name, (SELECT count(*) FROM members WHERE crew = code) AS n FROM crews WHERE code = ?', m[1]).first();
    if (!crew) throw new Refus(404, 'Aucun équipage avec ce code.');
    if (crew.n >= MAX_CREW) throw new Refus(409, 'Cet équipage est complet.');
    await q('INSERT OR IGNORE INTO members (crew, player) VALUES (?, ?)', m[1], me).run();
    return { code: crew.code, name: crew.name };
  }
  if ((m = /^DELETE \/crews\/([A-Z0-9]{6})\/me$/.exec(key))) { await q('DELETE FROM members WHERE crew = ? AND player = ?', m[1], me).run(); return { ok: true }; }
  if ((m = /^GET \/crews\/([A-Z0-9]{6})\/(\d{8}|records\/[a-z]{2,20})$/.exec(key))) {
    const crew = await q('SELECT name, (SELECT count(*) FROM members WHERE crew = code) AS n FROM crews WHERE code = ? AND EXISTS (SELECT 1 FROM members WHERE crew = code AND player = ?)', m[1], me).first();
    if (!crew) throw new Refus(403, 'Tu ne fais pas partie de cet équipage.');
    // Records de tous les temps : la meilleure journée de chacun sur ce jeu (avec max(), SQLite rend le `day` de cette ligne).
    const { results } = m[2].startsWith('records/') ? await q(`SELECT p.name, s.game, max(s.best) AS best, s.day, sum(s.tries) AS tries, sum(s.time) AS time, s.player = ?1 AS me
      FROM members m JOIN scores s ON s.player = m.player AND s.game = ?3 JOIN players p ON p.id = m.player WHERE m.crew = ?2 GROUP BY s.player ORDER BY best DESC, s.day`, me, m[1], m[2].slice(8)).all()
      : await q(`SELECT p.name, s.game, s.first, s.best, s.tries, s.time, s.player = ?1 AS me FROM members m JOIN scores s ON s.player = m.player AND s.day = ?3 JOIN players p ON p.id = m.player
      WHERE m.crew = ?2 ORDER BY s.best DESC, s.first DESC, s.tries, s.time`, me, m[1], +m[2]).all();
    return { name: crew.name, members: crew.n, rows: results.map(r => ({ ...r, me: !!r.me })) };
  }
  throw new Refus(404, 'Introuvable.');
}

export default {
  async scheduled(event, env) { await remind(env, new Date(event.scheduledTime)); },
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return json(await route(req, env, pathname.slice(4), ctx)); }
    catch (e) { if (e instanceof Refus) return json({ error: e.message }, e.status); console.error(e); return json({ error: 'Erreur du serveur.' }, 500); }
  },
};
