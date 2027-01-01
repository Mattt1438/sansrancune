// node --test test/            (calendrier et sauvegarde)
// API=http://localhost:8787 node --test test/   (ajoute l'API, avec `wrangler dev` lancé)
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { GAMES, SEASONS, gameOf, seasonOf, enEssai, dayNum, numDay } from '../public/games/index.js';
import { challenges, achievements, collection } from '../public/badges.js';
import { AIDE } from '../public/aide.js';
import { load, record, ever, place, clock, today } from '../public/store.js';

test('calendrier : stable, équitable, sans répétition', () => {
  const s = SEASONS.at(-1), n = s.games.length, days = Array.from({ length: n * 40 }, (_, i) => numDay(dayNum(s.from) + i)), l = days.map(gameOf);
  for (let i = 1; i < l.length; i++) assert.notEqual(l[i], l[i - 1], `répétition le ${days[i]}`);
  for (const g of s.games) assert.equal(l.filter(x => x === g).length, 40);
  for (const { games } of SEASONS) for (const g of games) assert.ok(GAMES[g]?.load && GAMES[g].pal, `${g} n'est pas jouable`);
  for (let i = 1; i < SEASONS.length; i++) assert.ok(SEASONS[i].from > SEASONS[i - 1].from);
  // Une liste à la semaine a assez de jeux, et la suivante commence un lundi : sinon une semaine serait coupée en deux saisons
  SEASONS.forEach((s, i) => { if (s.semaine) { assert.ok(s.games.length >= 18); if (SEASONS[i + 1]) assert.equal(new Date(dayNum(SEASONS[i + 1].from) * 864e5).getUTCDay(), 1); } });
});
test('saison : numéro, durée et jeux à venir', () => {
  const s = d => { const { no, total, left } = seasonOf(d); return [no, total, left]; };
  assert.deepEqual(s(20261221), [1, 30, 29]); assert.deepEqual(s(20261224), [1, 30, 26]); assert.deepEqual(s(20261225), [1, 30, 25]); assert.deepEqual(s(20270119), [1, 30, 0]);
  for (const d of [20261221, 20261224, 20261225, 20270119]) assert.deepEqual([seasonOf(d).from, seasonOf(d).to], [20261221, 20270119]);
  // Le jeu de chaque journée est figé, même quand le décompte de la saison change
  assert.equal([20261221, 20261222, 20261223, 20261224, 20261225, 20261226, 20261227, 20270119, 20270120].map(gameOf).join(), 'essaim,lancer,carrousel,trounoir,goupilles,tour,rover,fronde,lancer');
  // Puis une saison par semaine, du lundi au dimanche. La saison 2 commence un mercredi : 5 jours.
  assert.deepEqual(s(20270120), [2, 5, 4]); assert.deepEqual(s(20270124), [2, 5, 0]); assert.deepEqual(s(20270125), [3, 7, 6]); assert.deepEqual(s(20270131), [3, 7, 0]); assert.deepEqual(s(20270201), [4, 7, 6]);
  assert.deepEqual([20270120, 20270124, 20270125, 20270131].map(d => [seasonOf(d).from, seasonOf(d).to]), [[20270120, 20270124], [20270120, 20270124], [20270125, 20270131], [20270125, 20270131]]);
  for (let i = 0, d = 20261221; i < 600; i++, d = numDay(dayNum(d) + 1)) { const q = seasonOf(d), l = new Set(); for (let k = dayNum(q.from); k <= dayNum(q.to); k++) l.add(gameOf(numDay(k))); assert.equal(l.size, q.total, `un jeu revient dans la saison du ${d}`); }
});
// Un jeu neuf tourne sans navigateur, le premier toucher joue déjà et la partie finit toute seule.
test('jeux à l’essai : partie complète sans rien faire', async () => {
  const { rng, STEP } = await import('../public/core.js'), muet = new Proxy({}, { get: () => () => {} });
  for (const id of Object.keys(GAMES).filter(enEssai)) for (const seed of [1, 2, 3]) {
    let fin = 0, score = 0, t = 0; const env = { rng: rng(seed), base: seed, n: 0, fx: muet, snd: muet, vib() {}, pal: GAMES[id].pal, view: { x0: 0, y0: 0, x1: 400, y1: 720 }, score: n => { score = n; }, side() {}, end: d => { fin ||= d; } }, G = (await GAMES[id].load()).create(env);
    const avant = JSON.stringify(G.g);
    G.down(...G.hint);
    assert.notEqual(JSON.stringify(G.g), avant, `${id} : premier toucher sans effet`);
    if (id === 'bowling') {
      const [x, y] = G.hint;
      G.move(x, y - 145);
      G.up(x, y - 145);
    }
    while (!fin && t < 90) { G.update(STEP); t += STEP; } assert.ok(fin > 0.8 && fin < 2 && score > 0, `${id} : ${t.toFixed(0)} s, ${score}`);
  }
});
test('Badaboum : rotation, annulation, cascade à la jonction des colonnes et dernier tir', async () => {
  const { create, centre, groupe } = await GAMES.demolition.load();
  const { rng, STEP } = await import('../public/core.js');
  const muet = new Proxy({}, { get: () => () => {} });
  const partie = () => {
    let fin = false;
    return create({ rng: rng(41), fx: muet, snd: muet, vib() {}, side() {},
      score(n) { assert(!fin && n > 0); }, end() { assert(!fin); fin = true; } });
  };
  const avance = (jeu, temps) => { for (let i = 0; i < Math.round(temps / STEP); i++) jeu.update(STEP); };
  const jeu = partie(), { g, hint } = jeu;
  assert(enEssai('demolition'));
  const avant = structuredClone(g.p);
  jeu.down(...hint); jeu.cancel(); jeu.up(...hint);
  jeu.down(...hint); jeu.move(290, hint[1]); jeu.up(290, hint[1]);
  avance(jeu, 3);
  assert(g.angle > 1); assert.equal(g.tirs, 0); assert.deepEqual(g.p, avant);
  const faux = centre(g, g.p[8][0]);
  jeu.down(...faux); jeu.up(...faux);
  assert.equal(g.rate, 1); assert.equal(g.s, 0);
  const b = g.p[9][2], tir = centre(g, b);
  assert.deepEqual([...groupe(g.p, b)].map(q => q.i).sort(), [0, 1, 9]);
  jeu.down(...tir); jeu.up(...tir); avance(jeu, 2);
  assert.equal(g.combo, 2); assert.equal(g.nb, g.total - 9); assert.equal(g.phase, 'pret');
  assert(g.p.flat().some(q => q.col === g.col));
  for (const pile of g.p) pile.forEach((q, j) => {
    assert.equal(q.j, j); assert.equal(q.h, avant[q.i][j].h); assert.equal(q.v, 0);
  });
  const dernier = partie();
  avance(dernier, 54.95); dernier.down(...hint); dernier.up(...hint); avance(dernier, 2);
  assert.equal(dernier.g.phase, 'fin'); assert.equal(dernier.g.s, g.s);
  dernier.down(...hint); dernier.up(...hint); avance(dernier, 1);
  assert.equal(dernier.g.s, g.s);
});
// Une partie de bowling menée jusqu'à la manche voulue. `tir` : un glissé de 147 px, avec un ventre en px s'il est courbe.
async function bowling() {
  const { create } = await GAMES.bowling.load(), { rng, STEP } = await import('../public/core.js'), muet = new Proxy({}, { get: () => () => {} });
  const avance = (jeu, seconds) => { for (let i = 0; i < Math.round(seconds / STEP); i++) jeu.update(STEP); };
  const tir = (jeu, pente, ventre = 0) => {
    const point = u => [200 + pente * 147 * u + 4 * ventre * u * (1 - u), 590 - 147 * u];
    jeu.down(200, 590); for (let i = 1; i <= 10; i++) jeu.move(...point(i / 10)); jeu.up(...point(1));
  };
  const jeu = (graine, manche) => {
    const j = create({ rng: rng(graine), fx: muet, snd: muet, vib() {}, pal: GAMES.bowling.pal, score() {}, side() {}, end() {} });
    for (let i = 0; j.g.frame < manche && i < 8; i++) { tir(j, 0); avance(j, 3.57); }
    assert.equal(j.g.frame, manche); return j;
  };
  return { jeu, avance, tir };
}
test('bowling : Octave dévie la boule s’il est sur sa route, et la même passe quand il s’écarte', async () => {
  const { jeu: ouvre, avance, tir } = await bowling();
  for (const graine of [41, 42, 43, 44, 45]) for (const obstacle of ['octave', '']) {
    const jeu = ouvre(graine, 1), pente = (jeu.g.pins[0].x - 200) / 280;
    for (let i = 0; jeu.danger({ slope: pente, bend: 0, speed: 507 }) !== obstacle; i++) { assert.ok(i < 1200, `graine ${graine} : Octave ne change jamais de place`); avance(jeu, 1 / 120); }
    avance(jeu, 1 / 120);
    tir(jeu, pente);
    avance(jeu, 0.6);
    assert.equal(jeu.g.ball.swatAt != null, obstacle === 'octave', `graine ${graine}`);
  }
});
test('bowling : tout droit, la boule cogne le seau ; en traçant une courbe, elle le contourne et atteint les quilles', async () => {
  const { jeu: ouvre, avance, tir } = await bowling();
  for (const graine of [41, 42, 43, 44, 45, 46]) for (const ventre of [0, 30, -30]) {
    const jeu = ouvre(graine, 2), pente = (jeu.g.pins[0].x - 200) / 280;
    tir(jeu, pente, ventre);
    avance(jeu, 1);
    assert.equal(!!jeu.g.ball.splash, !ventre, `graine ${graine}, ventre ${ventre}`);
    if (ventre) assert.ok(jeu.g.pins.filter(p => p.fallen).length >= 5, `graine ${graine}, ventre ${ventre} : ${jeu.g.pins.filter(p => p.fallen).length} quilles`);
  }
});
test('bowling : ajuster sa visée de côté au bout du glissé fait pivoter le tir sans le courber', async () => {
  const { jeu: ouvre } = await bowling(), jeu = ouvre(41, 0);
  jeu.down(200, 590);
  for (let y = 580; y >= 448; y -= 6) jeu.move(200, y);
  for (let x = 201; x <= 225; x++) jeu.move(x, 448);
  const { slope, bend } = jeu.shot(225, 448);
  assert.ok(Math.abs(bend) < 0.001);
  assert.ok(Math.abs(slope - 25 / 142) < 0.001);
});
test('bowling : doser bat lancer à fond, et deux strikes d’affilée paient plus que deux strikes', async () => {
  const { create, FOUL } = await GAMES.bowling.load();
  const { rng, STEP } = await import('../public/core.js');
  const muet = new Proxy({}, { get: () => () => {} });
  const partie = (graine, long) => {
    let fin = false; const jeu = create({ rng: rng(graine), fx: muet, snd: muet, vib() {}, pal: GAMES.bowling.pal, score() {}, side() {}, end() { fin = true; } });
    for (let t = 0; !fin && t < 90; t += STEP) {
      const { g } = jeu;
      if (g.phase === 'ready' && g.frame < 2 && (g.frame < 1 || !jeu.danger({ slope: (g.pins[0].x - 200) / 280, bend: 0, speed: 615 }) && !jeu.danger({ slope: (g.pins[0].x - 200) / 280, bend: 0, speed: 499 }))) {   // quand Octave laisse passer
        const tete = g.pins.reduce((a, b) => a.y > b.y ? a : b), dx = (tete.x + (g.roll ? 0 : tete.x > 200 ? -12 : 12) - 200) * long / (FOUL - tete.y);
        jeu.down(200, FOUL); jeu.up(200 + dx, FOUL - long);
      }
      jeu.update(STEP);
    }
    return jeu.g.results;
  };
  for (const graine of [1, 2, 3, 4, 5, 6]) {
    const dosé = partie(graine, 142), fond = partie(graine, 260), somme = l => l.reduce((t, r) => t + r.points, 0);
    assert.deepEqual(dosé.map(r => r.mark), ['×', '×'], `graine ${graine}`);
    assert.ok(dosé[1].points > dosé[0].points, `graine ${graine} : ${dosé.map(r => r.points)}`);
    assert.ok(somme(fond) < somme(dosé) * 0.8, `graine ${graine} : à fond ${somme(fond)}, dosé ${somme(dosé)}`);
  }
});
// Mêmes couleurs que style.css : voile = 22 % de teinte, texte atténué = 88 % d'encre.
test('palettes : textes lisibles (contraste 4,5)', () => {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => v * t + b[i] * (1 - t));
  const lum = c => c.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const { id, pal } of Object.values(GAMES).filter(g => g.load)) {
    const bg = rgb(pal.ui || pal.bg), ink = rgb(pal.ink), tint = rgb(pal.ink === '#ffffff' ? '#140a2e' : '#ffffff'), dim = mix(ink, bg, 0.88), veil = mix(tint, bg, 0.22), veil2 = mix(tint, veil, 0.22);
    for (const [what, a, b] of [['texte', ink, bg], ['atténué', dim, bg], ['panneau', dim, veil], ['onglet', dim, veil2], ['onglet actif', bg, ink], ['bouton doux', ink, mix(bg, tint, 0.7)], ['bouton', rgb(pal.on), rgb(pal.accent)]])
      assert.ok(ratio(a, b) >= 4.5, `${id}, ${what} : ${ratio(a, b).toFixed(2)}`);
  }
});
test('son : le moteur s’endort après 3 s de silence et se réveille à la demande', async () => {
  const { Snd } = await import('../public/core.js'), journal = [];
  Object.assign(Snd, { muted: false, dort: false, fin: 0, ac: { currentTime: 10, state: 'running', suspend: async () => { journal.push('dort'); }, resume: async () => { journal.push('joue'); } } });
  Snd.fin = 12; Snd.ac.currentTime = 14.9; Snd.rest(); assert.deepEqual(journal, []);          // un son vient de finir
  Snd.ac.currentTime = 15.1; Snd.rest(); Snd.rest(); assert.deepEqual(journal, ['dort']);      // une seule mise en veille
  Snd.ensure(); assert.deepEqual(journal, ['dort', 'joue']);                                   // `state` dit encore « running » : le réveil part quand même
  Snd.rest(); assert.equal(journal.length, 2); Snd.ac = null;                                  // réveillé : 3 s de répit
});
test('chaque jeu a une explication du score et une astuce', () => {
  assert.deepEqual(Object.keys(AIDE).sort(), Object.keys(GAMES).sort());
  for (const { id, rule } of Object.values(GAMES)) {
    const [score, astuce] = AIDE[id];
    for (const texte of [rule, score, astuce]) assert.ok(typeof texte === 'string' && texte.trim(), id);
    assert.equal(new Set([rule, score, astuce]).size, 3, id);
  }
});
test('service worker : tous les fichiers servis sont en cache', () => {
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  for (const { id: g } of Object.values(GAMES).filter(g => g.load)) assert.ok(sw.includes(`'${g}'`), g);
  for (const f of readdirSync(new URL('../public/', import.meta.url))) if (/\.(js|css|html)$/.test(f) && f !== 'sw.js') assert.ok(sw.includes(`'${f}'`), f);
});
test('premier score définitif, meilleur score, essais et temps cumulés', () => {
  const s = load('{}'), p = { day: 20261221, game: 'essaim' };
  assert.equal(record(s, { ...p, score: 50, time: 10 }).first, true);
  assert.equal(record(s, { ...p, score: 40, time: 5 }).record, false);
  assert.deepEqual(record(s, { ...p, score: 90, time: 7 }), { first: false, record: true, prev: 50, absolute: false });
  assert.deepEqual(s.days[20261221], { game: 'essaim', first: 50, best: 90, tries: 3, time: 22, sent: false });
});
test('le record absolu survit au retour du jeu', () => {
  const s = load('{}'), play = (day, score, game = 'essaim') => record(s, { day, game, score, time: 5 });
  play(20261221, 300); play(20261222, 9999, 'lancer');
  assert.equal(play(20270110, 200).absolute, false);
  assert.equal(play(20270110, 250).record, true);
  assert.equal(play(20270110, 400).absolute, true);
  assert.equal(play(20270110, 350).absolute, false);
  assert.deepEqual(ever(load(JSON.stringify(s)), 'essaim'), { best: 400, day: 20270110 });
  assert.equal(ever(s, 'fronde'), null);
});
test('place du jour : le rival juste devant, sinon le poursuivant', () => {
  const rows = [{ name: 'A', best: 90 }, { name: 'B', best: 50 }, { name: 'Moi', best: 10, me: true }];   // la ligne du serveur peut être en retard : seul `best` compte
  assert.deepEqual(place(rows, 40), { rank: 3, of: 3, next: 'B', gap: 10 }); assert.deepEqual(place(rows, 60), { rank: 2, of: 3, next: 'A', gap: 30 });
  assert.deepEqual(place(rows, 100), { rank: 1, of: 3, next: 'A', gap: 10 }); assert.deepEqual(place(rows, 90), { rank: 1, of: 3, next: 'A', gap: 0 });
  assert.deepEqual(place(rows, 50), { rank: 2, of: 3, next: 'B', gap: 0 });
  assert.equal(place(rows.slice(2), 10), null);
});
test('sauvegarde abîmée réparée', () => {
  assert.deepEqual(load('{"gouts":{"tour":{"up":true},"golf":3,"arc":null}}').gouts, { tour: { up: true, sent: false } });
  assert.deepEqual(load('pas du json').days, {});
  const s = load('{"days":{"20261221":{"game":"essaim","first":30,"best":"x"},"zut":1},"crews":5,"open":3}');
  assert.equal(s.days[20261221].best, 30); assert.equal(s.days[20261221].tries, 1); assert.deepEqual(s.crews, []); assert.equal(s.open, null);
  assert.equal(s.news, 0); assert.equal(load('{"news":8}').news, 8);   // nouveautés déjà vues
  assert.equal(clock(65), '1 min 05'); assert.equal(clock(3700), '1 h 01');
});

test('notifications : chiffrement conforme à la RFC 8291, adresses filtrées, heure locale', async () => {
  const { encrypt, b64, raw, allowed, local } = await import('../worker/push.js'), P = { name: 'ECDH', namedCurve: 'P-256' };
  const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', k = raw(pub);
  const eph = { publicKey: await crypto.subtle.importKey('raw', k, P, true, []), privateKey: await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64(k.slice(1, 33)), y: b64(k.slice(33)), d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, P, false, ['deriveBits']) };
  const out = await encrypt({ p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, 'When I grow up, I want to be a watermelon', eph, raw('DGv6ra1nlYgDCS1FRnbzlw'));
  assert.equal(b64(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  assert.ok(allowed('https://fcm.googleapis.com/fcm/send/x') && allowed('https://web.push.apple.com/x') && allowed('https://wns2-by3p.notify.windows.com/w'));
  for (const u of ['http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.com/', 'https://localhost/', 'zut']) assert.ok(!allowed(u), u);
  assert.deepEqual(local('America/Toronto', new Date('2026-12-22T23:00:00Z')), { day: 20261222, hour: 18 });
  assert.deepEqual(local('Asia/Tokyo', new Date('2026-12-22T15:00:00Z')), { day: 20261223, hour: 0 });
});

test('notifications : priorité haute, abonnement mort supprimé', async () => {
  const { send } = await import('../worker/push.js'), { privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']), real = globalThis.fetch, seen = [], gone = [];
  const env = { SITE: 'https://x.test', VAPID: JSON.stringify(await crypto.subtle.exportKey('jwk', privateKey)), DB: { prepare: () => ({ bind: e => e }), batch: async l => gone.push(...l) } };
  globalThis.fetch = async (u, o) => { seen.push(o.headers); return new Response(null, { status: u.endsWith('mort') ? 410 : 201 }); };
  try { await send(env, ['vif', 'mort'].map(e => ({ endpoint: 'https://fcm.googleapis.com/' + e, p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg', msg: {} }))); } finally { globalThis.fetch = real; }
  assert.deepEqual(seen.map(h => h.urgency), ['high', 'high']); assert.deepEqual(gone, ['https://fcm.googleapis.com/mort']);
});

test('idées : verdict à la fin du vote, sans la voix de l’auteur', () => {
  const db = new DatabaseSync(':memory:'), dir = new URL('../worker/migrations/', import.meta.url); for (const f of readdirSync(dir).sort()) db.exec(readFileSync(new URL(f, dir), 'utf8'));
  for (const id of ['moi', 'p0', 'p1', 'p2', 'p3', 'p4', 'p5']) db.prepare('INSERT INTO players (id,name) VALUES (?,?)').run(id,id);
  const verdict = (pour, contre, { fini = true, auteur = false, done = 0 } = {}) => {
    const { id } = db.prepare('INSERT INTO ideas (player, text, done, ends) VALUES (?, ?, ?, unixepoch() + ?) RETURNING id').get('moi', 'x', done, fini ? 0 : 60), v = db.prepare('INSERT INTO votes VALUES (?, ?, ?)');
    for (let i = 0; i < pour + contre; i++) v.run(id, 'p' + i, +(i < pour)); if (auteur) v.run(id, 'moi', 1);
    return db.prepare('SELECT statut FROM idees WHERE id = ?').get(id).statut;
  };
  assert.equal(verdict(6, 0, { fini: false }), 'acceptee');
  assert.equal(verdict(3, 3, { fini: false }), 'refusee');
  db.exec("INSERT INTO players (id,name) VALUES ('nouveau','Nouveau')");
  assert.equal(db.prepare('SELECT statut FROM idees WHERE id = 1').get().statut, 'acceptee');
  assert.equal(verdict(5, 0, { fini: false }), 'vote'); assert.equal(verdict(2, 1), 'acceptee'); assert.equal(verdict(2, 2), 'refusee');
  assert.equal(verdict(1, 1), 'refusee'); assert.equal(verdict(0, 2), 'refusee');
  assert.equal(verdict(1, 0), 'acceptee'); assert.equal(verdict(0, 1), 'refusee');
  assert.equal(verdict(0, 0), 'vote'); assert.equal(verdict(0, 0, { auteur: true }), 'vote');
  assert.equal(verdict(1, 0, { fini: false }), 'vote');
  assert.equal(verdict(0, 0, { done: 1 }), 'faite'); assert.equal(verdict(2, 0, { done: 1 }), 'faite');
  assert.equal(db.prepare("INSERT INTO ideas (player, text) VALUES ('a', 'b') RETURNING ends - created AS d").get().d, 3 * 86400);
});

test('victoires : ancien départage avant le 29 décembre', () => {
  const db = new DatabaseSync(':memory:'), dir = new URL('../worker/migrations/', import.meta.url); for (const f of readdirSync(dir).sort()) db.exec(readFileSync(new URL(f, dir), 'utf8'));
  const s = db.prepare("INSERT INTO scores (day, player, game, first, best, tries, time) VALUES (?, ?, 'essaim', ?, ?, ?, 9)");
  for (const r of [[1, 'a', 5, 90, 9], [1, 'b', 80, 80, 1], [2, 'a', 5, 90, 1], [2, 'b', 6, 90, 9], [3, 'a', 5, 90, 3], [3, 'b', 5, 90, 2], [4, 'a', 9, 9, 1]]) s.run(...r);
  assert.deepEqual(db.prepare('SELECT day, player FROM victoires ORDER BY day').all().map(r => r.day + r.player), ['1a', '2b', '3b']);   // égalité : premier score, puis essais ; le jour 4, joué seul, ne compte pas
});

test('ex æquo du 29 décembre : rangs, points et victoires se partagent', async () => {
  const { bilan } = await import('../public/points.js');
  const db = new DatabaseSync(':memory:'), dir = new URL('../worker/migrations/', import.meta.url);
  for (const f of readdirSync(dir).sort()) db.exec(readFileSync(new URL(f, dir), 'utf8'));
  const add = db.prepare("INSERT INTO scores (day, player, game, first, best, tries, time) VALUES (?, ?, 'boule', ?, ?, ?, ?)");
  for (const day of [20261228, 20261229]) {
    add.run(day, 'a', 7097, 9682, 45, 2333);
    add.run(day, 'b', 3531, 9682, 36, 2053);
    add.run(day, 'c', 4000, 9000, 2, 130);
  }
  const wins = day => db.prepare('SELECT player FROM victoires WHERE day = ? ORDER BY player').all(day).map(r => r.player);
  assert.deepEqual(wins(20261228), ['a']);
  assert.deepEqual(wins(20261229), ['a', 'b']);
  const scores = () => bilan(db.prepare('SELECT * FROM rangs WHERE day = 20261229 ORDER BY player').all(), seasonOf(20261229))
    .map(p => [p.days[0].rang, p.n, p.wins]);
  assert.deepEqual(scores(), [[1, 5, 1], [1, 5, 1], [3, 2, 0]]);
  db.exec("UPDATE scores SET best = 9900 WHERE day = 20261229 AND player = 'c'");
  assert.deepEqual(scores(), [[1, 5, 1], [2, 3, 0], [2, 3, 0]]);
  assert.deepEqual(wins(20261229), ['c']);
  db.close();
});

test('couronne : le plus de points de la saison d’avant, lancement compris, sans la journée en cours', async t => {
  const { default: worker } = await import('../worker/index.js'), db = new DatabaseSync(':memory:'), dir = new URL('../worker/migrations/', import.meta.url); for (const f of readdirSync(dir).sort()) db.exec(readFileSync(new URL(f, dir), 'utf8'));
  // D1 imité par SQLite : juste ce que le classement utilise.
  const DB = { prepare: sql => ({ bind: (...a) => { const p = Object.fromEntries(a.map((v, i) => [i + 1, v])), all = () => /\?1/.test(sql) ? db.prepare(sql).all(p) : db.prepare(sql).all(...a); return { all: async () => ({ results: all() }), first: async () => all()[0] ?? null }; } }), batch: l => Promise.all(l.map(q => q.all())) };
  const tok = 'a'.repeat(48), hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tok)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const pl = db.prepare('INSERT INTO players (id, name) VALUES (?, ?)'), sc = db.prepare("INSERT INTO scores (day, player, game, first, best, tries, time) VALUES (?, ?, 'essaim', 1, ?, 1, 9)"); for (const [id, n] of [[hash, 'Ana'], ['b', 'Bob'], ['c', 'Cam']]) pl.run(id, n);
  const gagne = (day, qui) => { for (const p of [hash, 'b', 'c']) sc.run(day, p, p === qui ? 90 : 10); };
  gagne(20261221, 'b'); for (const [d, q] of [[20261225, hash], [20261226, 'c'], [20270118, 'c'], [20270119, hash], [20270120, 'b'], [20270121, 'b'], [20270122, 'c']]) gagne(d, q);
  const get = async path => { const r = await worker.fetch(new Request(`https://x.test/api/${path}`, { headers: { authorization: 'Bearer ' + tok } }), { DB, LIMIT: { limit: async () => ({ success: true }) } }, {}), j = await r.json(); assert.equal(r.status, 200, j.error); return j; };
  const vu = async d => { const { crown, race } = await get(`board/${d}`); return [crown, race].map(l => l.map(w => w.name + w.n + (w.me ? '*' : '')).join(' ')); };
  assert.deepEqual(await vu(20261222), ['', 'Bob5 Ana3* Cam2']); assert.deepEqual(await vu(20261226), ['', 'Ana8* Bob8 Cam4']); assert.deepEqual(await vu(20270119), ['', 'Cam14 Ana14* Bob13']);
  assert.deepEqual(await vu(20270120), ['Ana24*', '']); assert.deepEqual(await vu(20270122), ['Ana24*', 'Bob10 Ana6* Cam6']); assert.deepEqual(await vu(20270125), ['Bob13', '']);   // la finale du 19 janvier compte double
  await t.test('sobriquets : chacun le sien selon ses journées finies de la saison, un titre à voler ne va qu’au premier', async () => {
    const jours = [20270222, 20270223, 20270224, 20270225, 20270226, 20270227], noms = ['Ana', 'Bob', 'Cam', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal', 'Iva', 'Jo'];
    const ids = [hash, 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'], titres = async d => Object.fromEntries((await get(`saison/${d}`)).rows.map(p => [p.name, p.sobriquet]));
    ids.slice(3).forEach((id, i) => pl.run(id, noms[i + 3]));
    const ajoute = db.prepare("INSERT INTO scores (day, player, game, first, best, tries, time) VALUES (?, ?, 'essaim', 1, ?, ?, ?)");
    jours.forEach((d, k) => ids.forEach((id, i) => {
      const nom = noms[i], premier = ['Ana', 'Ana', 'Ana', 'Dan', 'Iva', 'Ana'][k], dernier = k < 4 ? 'Eve' : 'Hal';
      ajoute.run(d, id, nom === premier ? 90 : nom === 'Cam' ? 80 : nom === dernier ? 5 : 20 + i, nom === 'Bob' ? 12 : nom === 'Gus' || (nom === 'Iva' && k === 4) ? 1 : 2, nom === 'Jo' ? 900 : 9);
    }));
    for (const d of jours.slice(0, 3)) db.prepare("INSERT INTO tartes (day, victim, player) VALUES (?, 'f', 'b')").run(d);
    assert.deepEqual(new Set(Object.values(await titres(jours[0]))), new Set([null]), 'premier jour de la saison');
    assert.deepEqual(await titres(20270228), { Ana: 'Boss final', Bob: 'Try-harder', Cam: 'Médaille en chocolat', Dan: 'Coup de bol', Eve: 'Loser de tous les temps', Fay: 'Tête à tartes', Gus: 'Touriste', Hal: 'PNJ', Iva: 'Les doigts dans le nez', Jo: 'No-life' });
    db.exec("DELETE FROM scores WHERE day >= 20270222; DELETE FROM tartes; DELETE FROM players WHERE id IN ('d','e','f','g','h','i','j')");
  });
  t.mock.method(Date, 'now', () => Date.UTC(2027, 0, 20));
  db.prepare('UPDATE scores SET best = 89 WHERE player = ? AND day = 20270119').run('b');
  db.prepare('INSERT INTO ideas (player, text, ends) VALUES (?, ?, 0)').run(hash, 'Un défi');
  db.exec("INSERT INTO votes VALUES (1, 'b', 1)");
  const honors = async () => (await worker.fetch(new Request('https://x.test/api/badges/20270120', { headers: { authorization: 'Bearer ' + tok } }), { DB, LIMIT: { limit: async () => ({ success: true }) } }, {})).json();
  assert.deepEqual(await honors(), { votes: 0, idea: 1, edge: 1, crown: true, wins: { essaim: 2 }, podium: {}, dominant: { essaim: 1 } });
  const put = db.prepare("INSERT INTO scores (day, player, game, first, best, tries, time) VALUES (20270110, ?, 'golf', 0, ?, 1, 1)");
  for (const [id, score] of [[hash, 100], ['b', 120], ['c', 110], ['d', 100]]) put.run(id, score);
  assert.equal((await honors()).podium.golf, undefined);
  put.run('e', 80);
  assert.equal((await honors()).podium.golf, 1); // troisième ex æquo
  for (const [best, expected] of [[149, undefined], [150, 1], [120, undefined]]) {
    db.prepare('UPDATE scores SET best=? WHERE day=20270110 AND player=?').run(best, hash);
    assert.equal((await honors()).dominant.golf, expected);
  }
  db.exec("UPDATE scores SET best=0 WHERE day=20270110 AND player IN ('b','c','d','e')");
  assert.equal((await honors()).dominant.golf, undefined);

});

test('saison aux points : barème, pires journées effacées, finale double, égalités, prix', async () => {
  const { bilan, couronne, prix, ptsOf, CASSE, garde } = await import('../public/points.js'), s = { ...seasonOf(20261221), mi: 20270104 }, jour = i => numDay(dayNum(20261221) + i);
  assert.deepEqual([ptsOf(1, 4), ptsOf(2, 4), ptsOf(3, 4), ptsOf(4, 4), ptsOf(9, 9), ptsOf(1, 1), ptsOf(1, 2, true), ptsOf(4, 4, true)], [5, 3, 2, 1, 1, 1, 10, 2]);
  assert.deepEqual([...CASSE].sort(), Object.keys(GAMES).filter(g => GAMES[g].family === 'Casse-tête').sort()); assert.equal(garde(s), 25);
  const journee = (i, qui) => qui.map((player, k) => ({ day: jour(i), player, name: player, game: gameOf(jour(i)), rang: k + 1, n: qui.length })), tot = l => l.map(p => p.rang + p.player + p.n).join(' ');
  // Ana gagne 30 jours : 25 comptent, dont la finale. Bob rate 5 jours et ne perd rien.
  const plein = Array.from({ length: 30 }, (_, i) => journee(i, i < 5 ? ['ana'] : ['ana', 'bob'])).flat(); assert.equal(tot(bilan(plein, s)), '1ana130 2bob78');   // 24 x 5 + 10 ; 24 x 3 + 6
  assert.equal(bilan(plein, s)[0].days.filter(d => !d.compte).length, 5); assert.equal(tot(bilan(plein, s, jour(4))), '1ana5 2bob0');
  // Une semaine : la pire des 7 journées s'efface, le dimanche double. Rater un jour ne coûte rien.
  const w = seasonOf(20270125), sem = Array.from({ length: 7 }, (_, i) => (i ? ['ana', 'bob'] : ['ana']).map((player, k, l) => ({ day: numDay(dayNum(w.from) + i), player, name: player, game: 'golf', rang: k + 1, n: l.length }))).flat();
  assert.equal(tot(bilan(sem, w)), '1ana35 2bob21');   // 5 x 5 + 10 ; 5 x 3 + 6
  // Égalité de points : les victoires départagent, sinon la couronne se partage
  assert.equal(tot(bilan([...journee(0, ['ana', 'bob', 'cam']), ...journee(1, ['cam', 'bob', 'ana'])], s)), '1ana7 1cam7 3bob6'); assert.equal(couronne(bilan([...journee(0, ['ana', 'cam']), ...journee(1, ['cam', 'ana'])], s)).length, 2);
  assert.equal(tot(bilan([...journee(0, ['ana', 'x', 'bob']), ...journee(1, ['x', 'bob', 'y', 'ana']), ...journee(2, ['y', 'z', 'x', 'bob'])], s)).split(' ').slice(0, 2).join(' '), '1x10 2y7');
  assert.deepEqual(couronne(bilan(journee(0, ['ana']), s)), []);   // seul de toute la saison : pas de couronne
  // Avant DEBUT : des victoires, rien ne s'efface
  assert.equal(tot(bilan(plein, { ...s, no: 0 })), '1ana25 2bob0');
  // Prix : Bob dernier à la mi-saison, premier à la fin
  const tour = [...Array(5).keys()].flatMap(i => journee(i, ['ana', 'cam', 'bob'])).concat([...Array(14).keys()].flatMap(i => journee(16 + i, ['bob', 'cam', 'ana']))), p = prix(tour, [{ player: 'cam', n: 3 }, { player: 'ana', n: 1 }], s);
  assert.deepEqual(p.map(x => [x.id, x.n, x.qui.map(q => q.player).join()]).slice(0, 2), [['entarte', 3, 'cam'], ['remontee', 2, 'bob']]); assert.equal(p[2].id, 'casse');
});

const API = process.env.API;
test('API', { skip: !API }, async t => {
  // Une adresse par joueur, comme en vrai : la limite est de 90 demandes par minute et par adresse. En ligne, Cloudflare impose la vraie.
  const call = async (tok, method, path, body) => { const r = await fetch(API + '/api' + path, { method, headers: { authorization: 'Bearer ' + tok, 'cf-connecting-ip': tok }, body: body && JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
  const tok = () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
  const [a, b, x] = [tok(), tok(), tok()], day = today(), g = { day, game: 'essaim' }, u = tok().slice(0, 6), Ana = 'Ana ' + u, Bob = 'Bob ' + u;
  assert.equal((await call('nul', 'GET', '/crews/ABCDEF/20261221')).status, 401);
  assert.equal((await call(a, 'POST', '/crews', { name: 'x' })).status, 401);
  await call(a, 'PUT', '/me', { name: ` ${Ana}\u0000 ` }); await call(b, 'PUT', '/me', { name: Bob }); await call(x, 'PUT', '/me', { name: 'Intrus ' + u });
  assert.equal((await call(a, 'PUT', '/me', { name: 'x'.repeat(17) })).status, 400);
  const c = await call(a, 'POST', '/crews', { name: 'Les Quasars' });
  assert.match(c.code, /^[A-Z2-9]{6}$/);
  assert.equal((await call(b, 'POST', `/crews/${c.code}/join`)).name, 'Les Quasars');
  assert.equal((await call(b, 'POST', '/crews/ZZZZZZ/join')).status, 404);
  assert.equal((await call(a, 'POST', '/scores', { scores: [{ ...g, first: 50, best: 90, tries: 3, time: 22 }] })).status, 200);
  await call(a, 'POST', '/scores', { scores: [{ ...g, first: 999, best: 80, tries: 2, time: 10 }] });      // rejeu périmé : sans effet
  await call(a, 'POST', '/scores', { scores: [{ ...g, game: 'lancer', first: 1, best: 9999, tries: 1, time: 1 }] });  // autre jeu : ignoré
  await call(b, 'POST', '/scores', { scores: [{ ...g, first: 95, best: 95, tries: 1, time: 9 }] });
  for (const bad of [{ best: 10, first: 20 }, { tries: 0 }, { best: 1.5 }, { best: 1e9 }, { day: 20261399 }, { day: numDay(dayNum(day) + 3) }, { day: 20261220 }, { game: "x'; --" }])
    assert.equal((await call(a, 'POST', '/scores', { scores: [{ ...g, first: 1, best: 90, tries: 3, time: 22, ...bad }] })).status, 400, JSON.stringify(bad));
  // Une journée refusée ne bloque pas les autres
  assert.deepEqual((await call(a, 'POST', '/scores', { scores: [{ ...g, day: 20261220, first: 1, best: 1, tries: 1, time: 1 }, { ...g, first: 50, best: 90, tries: 3, time: 22 }] })).kept, [day]);
  assert.equal((await call(a, 'POST', '/feedback', { kind: 'idee', game: ['essaim'], text: 'x' })).status, 400);
  const l = await call(a, 'GET', `/crews/${c.code}/${day}`);
  assert.equal(l.members, 2);
  assert.deepEqual(l.rows, [{ name: Bob, ...{ game: 'essaim', first: 95, best: 95, tries: 1, time: 9, me: false } }, { name: Ana, game: 'essaim', first: 50, best: 90, tries: 3, time: 22, me: true }]);
  assert.equal((await call(x, 'GET', `/crews/${c.code}/${day}`)).status, 403);
  // Records : meilleure journée de chacun, toutes dates confondues
  const old = numDay(dayNum(day) - 1), past = old >= 20261221;
  if (past) await call(a, 'POST', '/scores', { scores: [{ ...g, day: old, first: 10, best: 500, tries: 2, time: 8 }] });
  const r = (await call(a, 'GET', `/crews/${c.code}/records/essaim`)).rows.map(x => [x.name, x.best, x.day, x.tries, x.me]);
  assert.deepEqual(r, past ? [[Ana, 500, old, 5, true], [Bob, 95, day, 1, false]] : [[Bob, 95, day, 1, false], [Ana, 90, day, 3, true]]);
  assert.equal((await call(x, 'GET', `/crews/${c.code}/records/essaim`)).status, 403);
  // Classement commun : tout joueur connu le voit, avec sa ligne marquée. La base locale contient d'autres joueurs, on filtre.
  const ours = rows => rows.filter(r => r.me || r.name === Bob).map(r => [r.name, r.me]);
  assert.equal((await call(tok(), 'GET', `/board/${day}`)).status, 401);
  assert.ok((await call(a, 'GET', `/board/${day}`)).rows.some(r => r.me && r.best === 90 && r.first === 50));
  assert.deepEqual((await call(x, 'GET', `/board/${day}`)).rows.filter(r => r.me), []);
  const br = (await call(a, 'GET', '/board/records/essaim')).rows; assert.ok(ours(br).length >= 2); assert.ok(br.every((r, i) => !i || br[i - 1].best >= r.best));
  // Victoires : seulement les journées finies avant celle demandée
  const wins = async d => (await call(a, 'GET', `/board/${d}`)).wins; assert.deepEqual(await wins(20261221), []); assert.ok((await wins(day)).every(w => w.n > 0 && w.last < day && w.name));
  assert.ok((await wins(day)).every(w => !("week" in w)));
  // Couronne : le lendemain de la saison en cours, elle revient au meilleur total d'aujourd'hui
  const apres = await call(a, 'GET', `/board/${numDay(dayNum(seasonOf(day).to) + 1)}`); assert.ok(apres.crown.length && apres.crown.every(w => w.n === apres.crown[0].n)); assert.deepEqual(apres.race, []);
  // Avis : sans compte, avec validation
  const n = tok();
  assert.equal((await call(n, 'POST', '/feedback', { kind: 'jeu', game: 'essaim', rating: 3, text: '' })).status, 200);
  assert.equal((await call(n, 'POST', '/feedback', { kind: 'idee', text: 'Un jeu de pêche' })).status, 200);
  for (const bad of [{ kind: 'zut', text: 'a' }, { kind: 'bug', text: ' ' }, { kind: 'jeu', text: '' }, { kind: 'jeu', rating: 9, text: 'a' }, { kind: 'idee', text: 'x'.repeat(1001) }])
    assert.equal((await call(n, 'POST', '/feedback', bad)).status, 400, JSON.stringify(bad).slice(0, 60));
  // Un joueur qui ne vote pas garde le scrutin ouvert pour tester les modifications.
  await call(tok(), 'PUT', '/me', { name: 'Autre ' + u });
  // Goûts : un pouce par joueur et par jeu, modifiable ; des totaux publics, sans nom
  const jeu = 'jeu' + [...u].map(c => String.fromCharCode(97 + c.charCodeAt() % 26)).join('').slice(0, 12), total = async () => (await (await fetch(`${API}/api/gouts`, { headers: { 'cf-connecting-ip': 'gouts' + u } })).json()).jeux.find(j => j.game === jeu);
  assert.equal((await call(tok(), 'PUT', '/gouts', { gouts: { [jeu]: true } })).status, 401);
  for (const bad of [{}, { gouts: {} }, { gouts: { [jeu]: 1 } }, { gouts: { 'X;': true } }]) assert.equal((await call(a, 'PUT', '/gouts', bad)).status, 400);
  await call(a, 'PUT', '/gouts', { gouts: { [jeu]: true } }); await call(b, 'PUT', '/gouts', { gouts: { [jeu]: true } }); await call(b, 'PUT', '/gouts', { gouts: { [jeu]: false } });
  assert.deepEqual(await total(), { game: jeu, pour: 1, contre: 1 }); assert.equal((await call(b, 'GET', '/me')).gouts[jeu], false);
  // Idées : proposer, voter (pas pour soi, un seul vote modifiable), commenter
  assert.equal((await call(n, 'GET', '/ideas')).status, 401);
  const { id } = await call(a, 'POST', '/ideas', { text: ' Un jeu\nde pêche ' }), idea = async t => (await call(t, 'GET', '/ideas')).ideas.find(i => i.id === id), todo = async t => (await call(t, 'GET', `/board/${day}`)).votes;
  assert.equal((await call(a, 'POST', '/ideas', { text: 'x'.repeat(501) })).status, 400);
  assert.equal((await call(a, 'PUT', `/ideas/${id}/vote`, { yes: true })).status, 403);
  assert.equal((await call(b, 'PUT', `/ideas/${id}/vote`, { yes: 1 })).status, 400);
  assert.equal((await call(b, 'PUT', '/ideas/999999999/vote', { yes: true })).status, 404);
  const before = await todo(b), ask = (await call(b, 'GET', `/board/${day}`)).idea; assert.ok(ask.id <= id && ask.name && ask.text);
  const { id: own } = await call(b, 'POST', '/ideas', { text: 'Mon idée' });
  const pending = (await call(b, 'GET', '/ideas')).ideas;
  assert.equal(pending[0].id, id); // avant sa propre idée, pourtant plus récente
  assert.ok(pending.some(i => i.id === own));
  const deferred = await call(b, 'GET', `/board/${day}?after=${id}`);
  assert.equal(deferred.votes, before); assert.equal(deferred.idea, null);
  assert.equal((await call(b, 'GET', `/board/${day}?after=${id - 1}`)).idea.id, id);
  assert.notEqual((await call(a, 'GET', `/board/${day}`)).idea?.id, id);   // jamais sa propre idée
  await call(b, 'PUT', `/ideas/${id}/vote`, { yes: false }); await call(b, 'PUT', `/ideas/${id}/vote`, { yes: true }); await call(x, 'PUT', `/ideas/${id}/vote`, { yes: false });
  assert.equal(await todo(b), before - 1);
  assert.equal((await call(b, 'POST', `/ideas/${id}/comments`, { text: ' ' })).status, 400);
  await call(b, 'POST', `/ideas/${id}/comments`, { text: 'Oui !' });
  // Saison : chacun y est, avec ses propres journées
  const sais = await call(a, 'GET', `/saison/${day}`); assert.equal(sais.rows.filter(r => r.me).length, 1); assert.ok(sais.rows.every((r, i, l) => r.rang <= i + 1 && (!i || l[i - 1].n >= r.n))); assert.ok(Array.isArray(sais.mine)); assert.equal((await call(a, 'GET', '/saison/20261399')).status, 400);
  const { left, ...seen } = await idea(b); assert.ok(left > 259100 && left <= 259200);
  assert.deepEqual(seen, { id, name: Ana, text: 'Un jeu de pêche', pour: 1, contre: 1, statut: 'vote', me: false, vote: 1, comments: [{ name: Bob, text: 'Oui !' }] });
  assert.equal((await idea(a)).me, true); assert.equal((await idea(a)).vote, null);
  // Notifications : abonnement valide seulement, et seulement vers un vrai service de notification
  const P = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/test-' + u, p256dh: P, auth: 'BTBZMqHH6r4Tts7J_aSIgg', tz: 'America/Toronto' };
  assert.match((await call(b, 'GET', '/push')).key, /^B[\w-]{86}$/);
  assert.equal((await call(b, 'PUT', '/push', sub)).ok, true);
  for (const bad of [{ endpoint: 'https://evil.com/x' }, { auth: 'zut' }, { tz: 'Mars/Phobos' }, { p256dh: 4 }]) assert.equal((await call(b, 'PUT', '/push', { ...sub, ...bad })).status, 400);
  assert.equal((await call(b, 'DELETE', '/push', { endpoint: sub.endpoint })).ok, true);
  // Un nom = un joueur : un nouvel appareil qui reprend le nom retrouve les scores et verse les siens
  const a2 = tok(), mien = async t => (await call(t, 'GET', '/me')).days?.find(r => r.day === day), avant = await mien(a);
  assert.equal((await call(a2, 'PUT', '/me', { name: Ana.toUpperCase().replace('A', 'À') })).status, 409);
  assert.equal((await call(a2, 'GET', '/me')).status, 401);
  await call(a2, 'PUT', '/me', { name: 'Tmp ' + u }); await call(a2, 'POST', '/scores', { scores: [{ ...g, first: 700, best: 800, tries: 2, time: 5, feat: true }] }); await call(a2, 'PUT', '/gouts', { gouts: { [jeu]: false } });
  await call(a2, 'PUT', `/ideas/${id}/vote`, { yes: true }); assert.equal((await idea(a)).pour, 2);
  assert.equal((await call(a2, 'PUT', '/me', { name: Ana, claim: true })).name, Ana); assert.deepEqual(await total(), { game: jeu, pour: 1, contre: 1 });   // un seul avis par joueur
  assert.equal((await call(b, 'GET', `/badges/${day}`)).votes, 1);
  assert.equal((await idea(a2)).me, true); assert.equal((await idea(a)).pour, 1);   // devenu l'auteur, son vote ne compte plus
  assert.deepEqual(await mien(a2), { ...avant, feat: 1, best: 800, tries: avant.tries + 2, time: avant.time + 5 });
  assert.deepEqual(await mien(a), await mien(a2));
  assert.equal((await call(a, 'GET', `/board/${day}`)).rows.filter(r => r.name.endsWith(u) && r.name !== Bob).length, 1);
  assert.equal((await call(a2, 'PUT', '/me', { name: Ana })).status, 200);
  await call(b, 'DELETE', `/crews/${c.code}/me`);
  assert.equal((await call(a, 'GET', `/crews/${c.code}/${day}`)).rows.length, 1);
  // Narguer : qui prend la tête entarte l'ancien meneur, une seule fois, et sa grimace se voit au classement
  const [m1, m2] = [tok(), tok()], haut = Math.max(0, ...(await call(a, 'GET', `/board/${day}`)).rows.map(r => r.best)), joue = (t, n) => call(t, 'POST', '/scores', { scores: [{ ...g, first: haut + n, best: haut + n, tries: 1, time: 5 }] }), tarte = async t => (await call(t, 'GET', `/board/${day}`)).tarte;
  await call(m1, 'PUT', '/me', { name: 'Moi ' + u }); await call(m2, 'PUT', '/me', { name: 'Lui ' + u });
  assert.equal((await call(m1, 'PUT', '/grimace', { grimace: 'boxeur' })).ok, true); for (const bad of ['zut', 'toString', 3, null]) assert.equal((await call(m1, 'PUT', '/grimace', { grimace: bad })).status, 400);
  await joue(m1, 1); assert.equal((await call(m1, 'GET', `/board/${day}`)).rows[0].grimace, 'boxeur'); assert.equal((await call(m1, 'GET', '/me')).grimace, 'boxeur');
  if (day >= 20261229) {
    assert.equal((await joue(m2, 1)).tarte, null);
    assert.equal(await tarte(m1), null);
    assert.deepEqual((await call(m1, 'GET', `/board/${day}`)).rows.slice(0, 3).map(r => r.rang), [1, 1, 3]);
    assert.deepEqual((await call(m1, 'GET', `/saison/${day}`)).rows.filter(r => r.me || r.name === 'Lui ' + u).map(r => r.auj), Array(2).fill(day === seasonOf(day).to ? 10 : 5));
  }
  assert.deepEqual((await joue(m2, 2)).tarte, { day, name: 'Moi ' + u, grimace: 'boxeur' }); assert.equal((await joue(m2, 3)).tarte, null);   // déjà en tête : pas de deuxième tarte
  assert.deepEqual(await tarte(m1), { name: 'Lui ' + u, quoi: 'tarte' }); assert.equal(await tarte(m2), null);
  // Le lanceur choisit ensuite : seul son dernier lancer change, et plus rien une fois vu
  for (const quoi of ['zut', 'toString', 3, null]) assert.equal((await call(m2, 'PUT', '/tarte', { day, quoi })).status, 400); assert.equal((await call(m2, 'PUT', '/tarte', { quoi: 'octave' })).status, 400);
  await call(m1, 'PUT', '/tarte', { day, quoi: 'ballon' }); assert.equal((await tarte(m1)).quoi, 'tarte');
  assert.equal((await call(m2, 'PUT', '/tarte', { day, quoi: 'octave' })).ok, true); assert.deepEqual(await tarte(m1), { name: 'Lui ' + u, quoi: 'octave' });
  await call(m1, 'DELETE', '/tarte'); assert.equal(await tarte(m1), null);
  await joue(m1, 4); assert.equal((await tarte(m2)).quoi, 'tarte'); await joue(m2, 5); assert.equal(await tarte(m2), null);   // vengé avant de l'avoir vue : elle disparaît
});

test('badges : essais cumulés, classement et sauvegarde', () => {
  const s = load('{}'), game = 'lancer', day = 20261221;
  const earned = state => achievements(state, game).filter(b => b.earned).map(b => b.name);
  record(s, { day: 20261222, game: 'essaim', score: 100, time: 1800 });
  assert.deepEqual(earned(s), []);
  for (const score of [0, 10, 19]) record(s, { day, game, score, time: 100 });
  assert.deepEqual(earned(s), ['Premier pas']);
  record(s, { day, game, score: 20, time: 100, feat: true });
  for (let i = 0; i < 6; i++) record(s, { day: 20270126, game, score: 1, time: i ? 1 : 195 });
  assert.deepEqual(earned(s), ['Premier pas', 'Accro', 'En rythme', 'Angle idéal']);
  s.honors = { podium: { lancer: 1 }, dominant: { lancer: 1 } };
  assert.deepEqual(earned(load(JSON.stringify(s))), ['Premier pas', 'Accro', 'En rythme', 'Sur le podium', 'Domination', 'Angle idéal']);
});

test('400 badges : le dernier exige les 399 autres', () => {
  const s = load('{}'), all = () => Object.values(collection(s)).flat();
  assert.deepEqual(Object.keys(challenges).sort(), Object.keys(GAMES).filter(id => !enEssai(id)).sort());
  assert.equal(all().length, 400);
  assert.equal(all().some(b => b.earned), false);
  s.honors = { wins: {}, podium: {}, dominant: {}, edge: true, crown: true, idea: true, votes: 9 };
  for (let i = 0; i < 30; i++) {
    const d = numDay(dayNum(20261221) + i), game = gameOf(d);
    s.days[d] = { game, tries: 100, time: 3600, first: 1, best: 100000, feat: true };
    s.honors.wins[game] = 3; s.honors.podium[game] = s.honors.dominant[game] = 1;
    assert.equal(achievements(s, game).length, 13);
    assert.match(readFileSync(new URL('../public/games/' + game + '.js', import.meta.url), 'utf8'), /env\.feat/);
  }
  assert.deepEqual(all().filter(b => !b.earned).map(b => b.name), ['Citoyen', 'Sans rancune']);
  s.honors.votes++;
  assert.equal(all().filter(b => b.earned).length, 400);
  delete s.days[20270101];
  assert.ok(collection(s).global.slice(0, 3).every((b, i) => b.earned === (i === 1)));
  // Explorateur : les 30 jeux se jouent aussi à cheval sur plusieurs saisons d'une semaine
  const t = load('{}'); for (let i = 0; i < 30; i++) { const d = numDay(dayNum(20270120) + i); t.days[d] = { game: gameOf(d), tries: 1, time: 1, first: 1, best: 1 }; }
  assert.equal(collection(t).global.find(b => b.name === 'Explorateur').earned, true);
});

test('démarrage : le navigateur peut analyser le script principal', () => {
  execFileSync(process.execPath, ['--check', 'public/app.js']);
});

test('mobile : toucher Jouer ouvre le jeu du jour, et le résultat ne montre aucune valeur vide', { skip: !process.env.CI && !process.env.CHROME }, () => {
  execFileSync(process.execPath, ['test/voir.mjs', 'demarrage'], { timeout: 75000 });
});
