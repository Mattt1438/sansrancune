import { challenges, collection } from './badges.js';
import { W, H, STEP, TAU, clamp, lerp, nf, rng, light, dark, fbm, label, Snd, Fx, vib } from './core.js';
import { GAMES, SEASONS, gameOf, seasonOf, enEssai, seedOf, dayNum, numDay } from './games/index.js';
import { AIDE } from './aide.js';
import { GRIMACES, PROJECTILES } from './grimaces.js';
import { grimace, frappe, projectile, combi, CHOC } from './narguer.js';
import { BAREME, JOUE, SOBRIQUETS, auxPoints, garde, oubli } from './points.js';
import { load, save, record, ever, place, today, clock } from './store.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const S = load(); Snd.muted = S.muted;
const persist = () => save(S);
const VERSION = '39';
const TAB = Math.random();               // distingue les onglets ouverts en même temps
let day = today(), game = GAMES[gameOf(day)], boardDay = day, vue = 'jour', records = false;   // vue : jour, saison ou records
const val = (n, g = game) => nf(n) + (g.unit ? ' ' + g.unit : '');   // espace insécable

/* ---------- Réseau ---------- */
async function api(method, path, body) {
  const r = await fetch('/api' + path, { method, headers: { authorization: 'Bearer ' + S.token, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout?.(8000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Le classement ne répond pas.'), { status: r.status });
  return d;
}
const token = () => { if (!S.token) { S.token = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join(''); persist(); } };
// Aucun score ne part au serveur tant que le joueur n'a pas choisi un nom.
let syncing = null;
const sync = () => syncing ||= (async () => {
  if (!S.name) return;
  if (S.sentName !== S.name) { token(); const { name } = await api('PUT', '/me', { name: S.name }); S.name = S.sentName = name; persist(); }   // nom choisi hors ligne
  await push(); if (!pulled) { await pull(); pulled = true; bell && bind().catch(() => {}); }
})().catch(e => { if (e.status === 409 && !run && !dlg.open) itsMe(S.name); }).finally(() => { syncing = null; });
let pulled = false;
async function push() {
  const all = Object.entries(S.days).filter(([, r]) => !r.sent);
  for (let i = 0; i < all.length; i += 50) {
    const todo = all.slice(i, i + 50), { kept, tarte } = await api('POST', '/scores', { scores: todo.map(([d, { sent, ...r }]) => ({ day: +d, ...r })) }).catch(e => { if (e.status === 400) return { kept: [] }; throw e; });
    for (const [d, r] of todo) if (kept.includes(+d) && S.days[d]?.tries === r.tries) S.days[d].sent = true;   // une partie finie entre-temps repartira
    if (tarte) proie = tarte;
    persist();
  }
  const g = Object.entries(S.gouts).filter(([, r]) => !r.sent); if (!g.length) return;
  await api('PUT', '/gouts', { gouts: Object.fromEntries(g.map(([id, r]) => [id, r.up])) });
  for (const [id, r] of g) if (S.gouts[id] === r) r.sent = true;   // un avis changé entre-temps repartira
  persist();
}
// Le serveur fait foi : il connaît les parties jouées sur un autre appareil, ou avant que ce navigateur soit vidé.
async function pull() {
  const { name, days, grimace: g, gouts } = await api('GET', '/me'); S.name = S.sentName = name; S.grimace = g;
  for (const [id, up] of Object.entries(gouts)) if (S.gouts[id]?.sent !== false) S.gouts[id] = { up, sent: true };
  for (const { day: d, ...r } of days) {
    const l = S.days[d]; if (l && l.game !== r.game) continue;
    S.days[d] = !l || l.sent ? { ...r, sent: true } : { game: r.game, first: r.first, feat: r.feat || l.feat, best: Math.max(r.best, l.best), tries: Math.max(r.tries, l.tries), time: Math.max(r.time, l.time), sent: false };
  }
  persist(); if (!run) stats();
}

/* ---------- Planète du jour ---------- */
const PR = 300, PS = 720;
const planet = { tex: null, map: null, img: null, id: '', t: 0, rot: -1 };   // t : dernière image dessinée ; rot : dernière rotation calculée
function buildPlanet() {
  const p = game.pal, id = game.id + day; if (planet.id === id) return; planet.id = id; planet.rot = -1;
  const tw = 1024, th = 512, tex = planet.tex = new Uint32Array(tw * th), o = seedOf(day) & 63, hex = h => { const n = parseInt(h.slice(1), 16); return 0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >> 16; };
  const pal = [dark(p.sea, 0.14), p.sea, p.land, light(p.land, 0.3), p.high].map(hex), band = (seedOf(day) >> 8) % 3 === 0;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    const v = band ? fbm(x / tw * 4, y / th * 9 + fbm(x / tw * 8, y / th * 8, 2, 8, o) * 1.6, 2, 4, o) : fbm(x / tw * 8, y / th * 5, 4, 8, o);
    tex[y * tw + x] = pal[v < 0.4 ? 0 : v < 0.51 ? 1 : v < 0.6 ? 2 : v < 0.69 ? 3 : 4];
  }
  if (!planet.map) {                       // projection sphérique précalculée : une image = une simple lecture de table
    const d = PR * 2, m = planet.map = new Int32Array(d * d).fill(-1), sh = planet.sh = new Uint8Array(d * d), tilt = 0.38, ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) {
      const x0 = (i + 0.5 - PR) / PR, y0 = (j + 0.5 - PR) / PR, q = x0 * x0 + y0 * y0; if (q >= 1) continue;
      const z = Math.sqrt(1 - q), x = x0 * ct + y0 * st, y = y0 * ct - x0 * st;
      m[j * d + i] = Math.min(th - 1, Math.floor((Math.asin(y) / Math.PI + 0.5) * th)) * tw + (Math.floor((Math.atan2(x, z) / TAU + 0.5) * tw) & tw - 1);
      const l = -0.55 * x0 - 0.62 * y0 + 0.56 * z; sh[j * d + i] = l > 0.3 ? 0 : l > -0.05 ? 1 : 2;
    }
    planet.off = document.createElement('canvas'); planet.off.width = planet.off.height = d;
    planet.img = planet.off.getContext('2d').createImageData(d, d); planet.px = new Uint32Array(planet.img.data.buffer);
  }
}
function drawPlanet(t) {
  const c = $('planet').getContext('2d'), { tex, map, sh, px, off, img } = planet, rot = Math.floor(t * 22) & 1023;
  if (rot !== planet.rot) { planet.rot = rot; for (let i = 0; i < map.length; i++) {
    const m = map[i]; if (m < 0) continue;
    const v = tex[(m & ~1023) | (m + rot & 1023)], s = sh[i];
    if (!s) { px[i] = v; continue; }
    const k = s === 1 ? 210 : 150, a = 256 - k;   // ombre franche en deux tons, teintée d'encre
    px[i] = 0xff000000 | ((v >> 16 & 255) * k + 46 * a >> 8) << 16 | ((v >> 8 & 255) * k + 10 * a >> 8) << 8 | ((v & 255) * k + 20 * a >> 8);
  } off.getContext('2d').putImageData(img, 0, 0); }
  c.clearRect(0, 0, PS, PS); c.save(); c.translate(PS / 2, PS / 2);
  const a = t * 0.5, mx = Math.cos(a) * 335, my = Math.sin(a) * 95 - Math.cos(a) * 70, back = Math.sin(a) < 0;
  const moon = () => { c.fillStyle = dark(game.pal.high, 0.25); c.beginPath(); c.arc(mx, my, 24, 0, TAU); c.fill(); c.save(); c.clip(); c.fillStyle = game.pal.high; c.beginPath(); c.arc(mx - 7, my - 8, 23, 0, TAU); c.fill(); c.restore(); };
  if (back) moon();
  c.save(); c.beginPath(); c.arc(0, 0, 272, 0, TAU); c.clip(); c.drawImage(off, -274, -274, 548, 548); c.restore();
  if (!back) moon();
  if (meneur) {                            // le meneur du jour nargue tout le monde, debout sur la planète
    const z = clamp(190 / ($('planet').clientHeight || 190), 1, 2.3); c.save(); c.translate(0, -190 + (z - 1) * 120); c.scale(3.4 * z, 3.4 * z);   // petite planète : il grossit, sans son nom c.fillStyle = 'rgba(20,10,46,.3)'; c.beginPath(); c.ellipse(1, 25, 17, 4, 0, 0, TAU); c.fill();
    grimace(c, meneur.me ? S.grimace : meneur.grimace, t, combi(meneur.name)); c.restore(); if (z < 1.4) label(c, meneur.me ? 'Toi' : meneur.name, 0, -72, 42);
  }
  c.restore();
}

/* ---------- Narguer : le meneur montre sa grimace. Qui le détrône choisit ce qu'il lui lance. ---------- */
let meneur = null, proie = null;         // proie : { day, name, grimace }, le meneur que je viens de détrôner, qui n'a encore rien reçu
const seul = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Une petite scène animée tant qu'elle est affichée. `u()` : secondes depuis le lancer, négatif sinon. `quoi()` : ce qui vole.
function scene(name, id, { u = () => -1, quoi = () => 'tarte', large = 1.8 } = {}) {
  const v = el('canvas', { className: 'pepin', width: 330 * large, height: 330 }), c = v.getContext('2d'), k = 330 / 62, suit = combi(name); v.setAttribute('aria-hidden', 'true');
  const draw = n => {
    const t = seul ? 0.9 : n / 1000, q = u(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, v.width, v.height); c.setTransform(k, 0, 0, k, v.width / 2, 35 * k);
    c.fillStyle = 'rgba(20,10,46,.28)'; c.beginPath(); c.ellipse(1, 23.5, 17, 3.2, 0, 0, TAU); c.fill(); if (q < 0) grimace(c, id(), t, suit); else frappe(c, quoi(), id(), t, seul ? CHOC[quoi()] + 2.5 : q, suit);
  };
  draw(performance.now()); requestAnimationFrame(function f(n) { if (!v.isConnected) return; draw(n); requestAnimationFrame(f); }); return v;
}
const moi = () => S.grimace || 'langue';
const IMPACT = {
  tarte() { Snd.noise(0.3, { v: 0.22, f: 900, to: 300 }); Snd.thud(0.3); },
  ballon() { Snd.tone(900, 0.06, { type: 'square', v: 0.09, to: 200 }); Snd.noise(0.55, { v: 0.24, f: 2600, to: 420 }); for (const i of [0, 1, 2]) Snd.tone(620 - i * 90, 0.1, { v: 0.07, to: 1150, at: 0.4 + i * 0.13 }); },
  octave() { Snd.thud(0.36); Snd.tone(190, 0.3, { type: 'triangle', v: 0.15, to: 420 }); Snd.tone(420, 0.24, { type: 'triangle', v: 0.1, to: 230, at: 0.3 }); },
  bouquet() { Snd.noise(0.6, { v: 0.32, f: 1500, to: 90 }); Snd.thud(0.45); [7, 9, 11].forEach((n, i) => Snd.note(n, { at: 0.35 + i * 0.09, v: 0.06 })); },
};
function impact(quoi) { if (document.hidden) return; if (Snd.ac) Snd.ensure(); IMPACT[quoi](); vib([20, 30, 40]); }
function envol(quoi) { if (quoi === 'octave') Snd.tone(1100, 0.45, { v: 0.07, to: 260 }); else Snd.noise(0.25, { v: 0.06, f: 500, to: 1600 }); if (quoi === 'bouquet') [4, 6, 8].forEach((n, i) => Snd.note(n, { at: 0.5 + i * 0.16, v: 0.07 })); }
const icone = quoi => { const v = el('canvas', { width: 180, height: 150 }), c = v.getContext('2d'); v.setAttribute('aria-hidden', 'true'); c.translate(90, 75); c.scale(4, 4); projectile(c, quoi, 0, { tarte: 4, ballon: 1, octave: -1, bouquet: 1.5 }[quoi], quoi === 'bouquet' ? 0.15 : 0, 1, 1); return v; };
// Un toucher sur un projectile, et il part ; puis `fini` met ma grimace à la place de la proie.
function lancer(p, fini) {
  let t0 = 0, quoi = 'tarte'; const say = el('p', { className: 'place', role: 'status', textContent: `Tu détrônes ${p.name}. Tu lui lances quoi ?` });
  const cible = scene(p.name, () => p.grimace, { u: () => t0 ? (performance.now() - t0) / 1000 : -1, quoi: () => quoi });
  const choix = el('div', { className: 'projectiles', role: 'group', ariaLabel: `Lancer à ${p.name}` }, ...Object.entries(PROJECTILES).map(([id, nom]) => el('button', { type: 'button', onclick: () => {
    if (t0) return; t0 = performance.now(); quoi = id; if (proie === p) proie = null; choix.inert = true; say.style.minHeight = say.offsetHeight + 'px'; choix.classList.add('parti'); Snd.ensure(); envol(id);
    if (id !== 'tarte') api('PUT', '/tarte', { day: p.day, quoi: id }).catch(() => {});   // sans réseau, il recevra une tarte : elle est déjà enregistrée
    setTimeout(() => { impact(id); say.textContent = `Sans rancune, ${p.name} !`; }, seul ? 0 : CHOC[id] * 1000); setTimeout(() => { if (cible.isConnected) fini(); }, CHOC[id] * 1000 + 3200);
  } }, icone(id), nom)));
  return [cible, say, choix];
}
// Le détrôné découvre ce qu'il a reçu à l'ouverture de l'app : une seule fois, et le serveur l'oublie.
const RECU = { tarte: ['t’a lancé une tarte', 'Ta première place vient de partir avec la crème.'], ballon: ['t’a lancé un ballon d’eau', 'Ta première place vient de tomber à l’eau.'], octave: ['t’a lancé Octave', 'Ta première place est entre ses tentacules.'], bouquet: ['t’offre des fleurs', 'Tu y as cru. Ta première place vient d’exploser.'] };
function entarteMoi({ name, quoi }) {
  if (!RECU[quoi]) quoi = 'tarte'; const t0 = performance.now() + 700, chute = el('p', { className: 'chute', textContent: RECU[quoi][1] }), choc = 700 + CHOC[quoi] * 1000;
  if (!seul) { chute.style.animationDelay = choc + 'ms'; setTimeout(() => { if (chute.isConnected && dlg.open) impact(quoi); }, choc); }   // la phrase attend l'impact
  sheet(scene(S.name, moi, { u: () => (performance.now() - t0) / 1000, quoi: () => quoi }), el('h2', { textContent: `${name} ${RECU[quoi][0]}` }), chute,
    el('div', { className: 'stack' }, btn('Me venger', () => start()), btn('Sans rancune', close, 'link')));
  api('DELETE', '/tarte').catch(() => {});
}
function detrone(p) { sheet(el('h2', { textContent: 'Tu prends la tête' }), ...lancer(p, () => { close(); home(); }), btn('Fermer', close, 'link')); }
// Choisir sa grimace : enregistrée tout de suite, montrée aux autres quand on mène.
function choisir(back) {
  const err = el('p', { className: 'err', role: 'alert' }), list = el('div', { id: 'moues' }, ...Object.entries(GRIMACES).map(([id, [nom]]) => {
    const b = el('button', { type: 'button', onclick: async () => {
      const old = S.grimace; err.textContent = ''; mark(id); try { await api('PUT', '/grimace', { grimace: id }); S.grimace = id; persist(); } catch (x) { mark(old || 'langue'); err.textContent = x.status ? x.message : 'Pas de réseau. Réessaie dans un instant.'; }
    } }, scene(S.name, () => id, { large: 1.2 }), nom); b.dataset.id = id; return b;
  })), mark = id => { for (const b of list.children) b.setAttribute('aria-pressed', b.dataset.id === id); };
  mark(moi()); sheet(el('h2', { textContent: 'Ta grimace' }), el('p', { textContent: 'Tout le monde la voit quand tu mènes. Mais qui te bat peut lui lancer une tarte, ou pire.' }), list, err, btn('C’est bon', back));
}

/* ---------- Couronne : le plus de points de la saison d'avant. La règle est au serveur (/board/<jour>). ---------- */
let kings = [];   // noms couronnés cette saison
const crown = (cls = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 28 22'); s.setAttribute('class', 'crown ' + cls); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Couronne'); p.setAttribute('d', 'M2 5l6.5 5.5L14 1l5.5 9.5L26 5l-2.2 12H4.2zM4.2 18.8h19.6V22H4.2z'); p.setAttribute('fill', 'currentColor'); s.append(p); return s; };
const named = (name, as = name) => kings.includes(name) ? [crown(), as] : [as];
const tous = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l.at(-1) : l[0];
const unit = (n, s) => `${nf(n)} ${auxPoints(s) ? 'point' : 'victoire'}${n > 1 ? 's' : ''}`;
function podium(list, s) {
  const card = $('podium'), me = list.find(w => w.me);
  card.hidden = !list.length;
  if (card.hidden) return;
  const gap = list[0].n - (me?.n || 0);
  const hint = gap ? `À ${unit(gap, s)} de la tête` : me.rang !== 1 ? 'Départage aux victoires' :
    list[1]?.rang === 1 ? 'En tête à égalité' : 'Tu es en tête !';
  const score = n => auxPoints(s) ? `${n} pt${n > 1 ? 's' : ''}` : unit(n, s);
  const mine = !me ? score(0) : list.indexOf(me) >= 3 ? `${me.rang}ᵉ · ${score(me.n)}` : '';
  card.replaceChildren(
    el('b', { textContent: `Saison ${s.no} · Jour ${s.total - s.left}/${s.total}${!s.left && auxPoints(s) ? ' · Finale ×2' : ''}` }),
    el('span', { className: 'leaders' }, ...list.slice(0, 3).map((w, i) =>
      el('span', { className: w.me ? 'mine' : '' },
        el('span', { textContent: `${['🥇', '🥈', '🥉'][(w.rang || i + 1) - 1]} ${w.me ? 'Toi' : w.name}` }),
        el('strong', { textContent: score(w.n) })))),
    el('small', { textContent: mine ? `${mine} · ${hint}` : hint }));
}
function race(list) {                      // la course à la prochaine couronne, sous le classement du jour
  const s = seasonOf(day), top = list.filter((w, i) => i < 3 || w.me), r = $('race'); r.hidden = vue !== 'jour' || boardDay !== day; if (r.hidden) return;
  podium(list, s);
  r.replaceChildren(el('b', { textContent: `Couronne de la saison ${s.no}` }), (top.length ? top.map(w => `${w.me ? 'toi' : w.name} ${w.n}`).join(', ') : `Aucun${auxPoints(s) ? ' point' : 'e victoire'} pour l’instant`) + `. Remise après le ${shortOf(s.to)}.`, el('u', { textContent: 'Voir la saison' }));
}
// Annoncée une fois à chaque joueur, à sa première ouverture de la nouvelle saison. S.crown : premier jour de la dernière saison annoncée.
const PRIX = { entarte: ['La cible préférée', n => `${n} projectile${n > 1 ? 's' : ''} en pleine visière`], remontee: ['La plus belle remontée', n => `${n} place${n > 1 ? 's' : ''} depuis la mi-saison`], casse: ['L’as des casse-têtes', n => `${n} point${n > 1 ? 's' : ''}`] };
function crowning(list, gagnes = []) {
  const { no: cur, from } = seasonOf(day), no = cur - 1; if (no < 1 || S.crown >= from || !list.length || run || dlg.open || ranks.open) return;
  S.crown = from; persist(); const me = list.some(w => w.me), others = list.filter(w => !w.me).map(w => w.name), n = unit(list[0].n, { no }), more = list.length > 1;
  sheet(crown('big'), el('h2', { textContent: me ? 'À toi la couronne' : `La couronne va à ${tous(others)}` }), el('p', { textContent: `${me && more ? `Partagée avec ${tous(others)} : ` : ''}${n}${more ? ' chacun' : ''} pendant la saison ${no}. ${me ? 'Elle reste à côté de ton nom toute la saison. Garde-la.' : 'Elle est à prendre à la fin de cette saison.'}` }),
    gagnes.length ? el('ul', { className: 'how' }, ...gagnes.map(p => el('li', {}, el('b', { textContent: PRIX[p.id][0] }), `${tous(p.qui.map(w => w.me ? 'Toi' : w.name))}, ${PRIX[p.id][1](p.n)}`))) : '', btn(me ? 'Merci, merci' : 'Compris', close));
}

/* ---------- Classement de la saison : le calcul est au serveur, les règles dans points.js ---------- */
let mine = [];                             // mes journées de la saison, pour l'aide
async function season() {
  const s = seasonOf(day), id = ++boardReq, pts = auxPoints(s);
  $('boardT').replaceChildren(`Saison ${s.no}`, el('small', { textContent: s.left ? `Encore ${s.left + 1} jeux, jusqu’au ${shortOf(s.to)}` : pts ? 'Finale : points doublés' : 'Dernier jeu' }));
  $('race').hidden = true; $('rows').replaceChildren(); $('boardMsg').textContent = S.name ? 'Chargement…' : 'Choisis un nom pour entrer dans le classement.'; if (!S.name) return;
  try {
    await sync(); const d = await api('GET', `/saison/${day}`); if (id !== boardReq) return; mine = d.mine;
    $('rows').replaceChildren(...d.rows.map((r, i, l) => {
      const q = l.slice(0, i).findLast(x => x.n > r.n), egal = l.find(x => x !== r && x.rang === r.rang), bits = [];
      if (r.move) bits.push(el('span', { className: r.move > 0 ? 'monte' : 'baisse', textContent: `${r.move > 0 ? '▲' : '▼'} ${Math.abs(r.move)}`, title: r.move > 0 ? 'Places gagnées hier' : 'Places perdues hier' }));
      if (r.n) bits.push(egal ? `à égalité avec ${egal.me ? 'toi' : egal.name}` : q ? `à ${unit(q.n - r.n, s)} ${q.me ? 'de toi' : (/^[aeiouyhàâéèêëîïôùûœ]/i.test(q.name) ? 'd’' : 'de ') + q.name}` : pts ? unit(r.wins, {}) : `${r.jours} journée${r.jours > 1 ? 's' : ''}`);
      if (r.auj) bits.push(`+${r.auj} aujourd’hui`); if (!bits.length) bits.push(`${r.jours || 1} journée${r.jours > 1 ? 's' : ''}`);
      if (r.sobriquet) bits.unshift(el('button', { className: 'sobriquet', textContent: r.sobriquet, onclick: sobriquets }));
      return el('li', { className: r.me ? 'me' : '' }, el('span', { className: 'rk' }, !i && !egal && r.n && l.length > 1 ? scene(r.name, () => r.me ? moi() : r.grimace, { large: 1 }) : r.rang), el('span', { className: 'nm' }, ...named(r.name)), el('span', { className: 'bs', textContent: nf(r.n) }), el('span', { className: 'dt' }, ...bits.flatMap((b, k) => k ? [', ', b] : [b])));
    }));
    $('boardMsg').textContent = !d.rows.length ? 'La saison commence. À toi l’honneur.' : `En ${pts ? 'points' : 'victoires'}. Aujourd’hui est provisoire et s’ajoute demain.`;
  } catch (e) { if (id === boardReq) $('boardMsg').textContent = navigator.onLine && e.status ? e.message : 'Hors ligne. La saison revient avec le réseau.'; }
}
const sobriquets = () => sheet(el('h2', { textContent: 'Les sobriquets', tabIndex: -1, autofocus: true }), el('p', { textContent: 'Ta réputation de la saison, mise à jour chaque matin. Le plus haut de la liste s’affiche sous ton nom.' }),
  el('ul', { className: 'how' }, ...SOBRIQUETS.map(s => el('li', {}, el('b', { textContent: s.name }), s.goal))), btn('Compris', close));
// L'aide : le barème, puis mes journées une par une, pour que chacun puisse refaire l'addition.
function aide() {
  const s = seasonOf(day), rate = oubli(s), li = (a, b) => el('li', {}, el('b', { textContent: a }), b), sum = mine.reduce((t, d) => t + (d.compte ? d.pts : 0), 0);
  const regles = [el('ul', { className: 'bareme' }, ...[...BAREME, JOUE].map((n, i) => el('li', {}, el('b', { textContent: n }), ['1er', '2e', '3e', 'Les autres'][i]))),
    el('ul', { className: 'how' }, li('Chaque journée rapporte', 'Ta place au classement du jour donne tes points. Si personne d’autre ne joue, tu en as 1.'), li('Même score, même place', 'Depuis le 29 décembre, les ex æquo gagnent les mêmes points. Deux premiers gagnent chacun une victoire et le suivant est troisième.'), li(rate > 1 ? `Tes ${rate} pires journées s’effacent` : 'Ta pire journée s’efface', `Seules tes ${garde(s)} meilleures comptent. Une journée ratée vaut 0, donc tu peux t’absenter ${rate} jour${rate > 1 ? 's' : ''} sans rien perdre.`),
      li('La finale compte double', `Le dernier jour de la saison : ${[...BAREME, JOUE].map(n => n * 2).join(', ')} points.`), li('Le plus de points gagne la couronne', 'À égalité, le plus de victoires l’emporte. Encore à égalité, elle se partage.'), li('Trois autres prix', 'Le plus de projectiles reçus, le plus de places gagnées depuis la mi-saison, et le plus de points aux casse-têtes.'))];
  const moi = mine.length ? [el('details', { className: 'addition' }, el('summary', {}, 'Ton addition', el('b', { textContent: unit(sum, s) })), el('ul', { className: 'compte' }, ...mine.map(d => el('li', { className: d.compte ? '' : 'non' }, `${shortOf(d.day)}, ${GAMES[d.game]?.name || d.game} : ${d.n > 1 ? `${d.rang}${d.rang > 1 ? 'e' : 'er'} sur ${d.n}` : 'personne d’autre'}${d.day === s.to ? ', finale' : ''}`, el('b', { textContent: `+${d.pts}` }))), el('li', { className: 'total' }, 'Total', el('b', { textContent: unit(sum, s) }))),
    mine.some(d => !d.compte) ? el('p', { className: 'note', textContent: 'Les journées barrées sont tes moins bonnes : elles ne comptent pas.' }) : '')] : [];
  sheet(el('h2', { textContent: 'Comment on compte', tabIndex: -1, autofocus: true }), regles[0], ...moi, regles[1], btn('Compris', close));
}

/* ---------- Accueil ---------- */
const DATE = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const SHORT = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long', timeZone: 'UTC' }), shortOf = d => SHORT.format(new Date(dayNum(d) * 864e5));
const dateOf = d => DATE.format(new Date(dayNum(d) * 864e5));
function paint(g) {
  const r = document.documentElement.style, p = g.pal;
  r.setProperty('--bg', p.ui || p.bg); r.setProperty('--tint', p.ink === '#ffffff' ? '#140a2e' : '#ffffff'); r.setProperty('--ink', p.ink); r.setProperty('--accent', p.accent); r.setProperty('--on', p.on);
  document.querySelector('meta[name=theme-color]').content = p.ui || p.bg;
}
function statsOf(r) { return [['1er score', val(r.first, GAMES[r.game])], ['Meilleur', val(r.best, GAMES[r.game])], ['Essais', nf(r.tries)], ['Temps', clock(r.time)]].map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }))); }
function home() {
  if (today() !== day) { $('podium').hidden = true; day = today(); game = GAMES[gameOf(day)]; boardDay = day; meneur = null; }
  paint(game); buildPlanet();
  const s = seasonOf(day), bar = $('season').lastElementChild; $('season').firstElementChild.textContent = `Saison ${s.no} : ${s.left > 1 ? s.left + ' jeux à venir' : s.left ? 'plus qu’un jeu à venir' : auxPoints(s) ? 'finale, points doublés' : 'dernier jeu'}`; bar.max = s.total; bar.value = s.total - s.left;
  $('date').textContent = dateOf(day); $('title').textContent = game.name; $('rule').textContent = game.rule;
  stats();
  $('sound').innerHTML = `<svg width="22" height="20" viewBox="0 0 20 18" aria-hidden="true"><path d="M2.5 6.5h3l4-3.5v12l-4-3.5h-3z" fill="currentColor"/><path d="${S.muted ? 'M13 6.5l5 5m0-5l-5 5' : 'M12.5 6a4.2 4.2 0 0 1 0 6M15 3.5a7.6 7.6 0 0 1 0 11'}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  $('sound').setAttribute('aria-label', S.muted ? 'Activer le son' : 'Couper le son');
  board();
}
function album(selected = game.id, back = close) {
  const select = el('select', { ariaLabel: 'Jeu', className: 'badgeGame' }), list = el('div');
  const summary = el('p'), status = el('small', { className: 'badgeStatus' });
  const games = Object.keys(challenges).sort((a, b) => GAMES[a].name.localeCompare(GAMES[b].name, 'fr'));
  function render(id) {
    const groups = collection(S), all = Object.values(groups).flat();
    const count = badges => badges.filter(b => b.earned).length;
    summary.textContent = `${count(all)} sur ${all.length} · Parties du jour uniquement`;
    select.replaceChildren(...['global', ...games].map(key => {
      const name = key === 'global' ? 'Badges globaux' : GAMES[key].name;
      return el('option', { value: key, selected: key === id, textContent: `${name} · ${count(groups[key])}/${groups[key].length}` });
    }));
    const show = () => list.replaceChildren(...groups[select.value].map((b, i) => {
      const progress = b.unit === 's' ? clock(b.value) : `${b.value}/${b.max}`;
      const title = i === 10 ? el('h3', {}, 'Défis du jeu') : null;
      return el('div', {}, title, el('div', { className: 'medal ' + b.rarity + (b.earned ? ' earned' : '') },
        el('span', { ariaHidden: 'true' }, b.earned ? '★' : '☆'),
        el('div', {}, el('strong', {}, b.name), el('small', {}, b.goal),
          b.earned ? null : el('progress', { value: b.value, max: b.max, ariaLabel: b.goal })),
        el('b', {}, b.earned ? 'Gagné' : progress, el('small', {}, b.rarity))));
    }));
    select.onchange = show; show();
  }
  render(selected);
  const exit = () => { if (back !== close) dlg.scrollTop = 0; back(); };
  sheet(el('div', { className: 'badgeHead' }, el('h2', {}, 'Mes badges'), btn(back === close ? 'Fermer' : 'Retour', exit, 'link')),
    summary, select, status, list);
  dlg.scrollTop = 0;
  if (S.name) sync().then(() => api('GET', '/badges/' + day)).then(h => {
    S.honors = h; persist();
    if (list.isConnected) render(select.value);
  }).catch(() => { status.textContent = 'Hors ligne · Derniers résultats connus'; });
}
$('medals').onclick = () => album();

function stats() {
  const r = S.days[day], played = r && r.game === game.id, old = ever(S, game.id, day);
  $('play').textContent = played ? 'Rejouer' : 'Jouer';
  $('stats').hidden = !played; if (played) $('stats').replaceChildren(...statsOf(r));
  $('record').hidden = !old; if (old) $('record').textContent = `Ton record : ${val(old.best)}, le ${shortOf(old.day)}`;
}
let boardReq = 0;
async function board() {
  $('wins').hidden = true;
  records = vue === 'records'; const enSaison = vue === 'saison' && ranks.open;
  for (const [b, v] of [['modeDay', 'jour'], ['modeSeason', 'saison'], ['modeAll', 'records']]) $(b).setAttribute('aria-pressed', vue === v);
  $('dayPrev').style.visibility = enSaison ? 'hidden' : ''; $('dayNext').hidden = enSaison; $('aide').hidden = !enSaison; if (enSaison) return season();
  const n = dayNum(day) - dayNum(boardDay), id = ++boardReq, now = !n && !records;
  const gid = S.days[boardDay]?.game || gameOf(boardDay), local = records ? ever(S, gid) : S.days[boardDay];
  const me = local && { name: S.name || 'Toi', me: !!S.name, game: gid, ...local, ...(records && Object.values(S.days).filter(r => r.game === gid).reduce((a, r) => ({ tries: a.tries + r.tries, time: a.time + r.time }), { tries: 0, time: 0 })) };
  $('boardT').replaceChildren(...records ? [GAMES[gid].name, el('small', { textContent: 'Records de tous les temps' })] : [n === 0 ? 'Aujourd’hui' : n === 1 ? 'Hier' : shortOf(boardDay), el('small', { textContent: GAMES[gid].name })]);
  if (!now) $('race').hidden = true;
  $('dayNext').disabled = n === 0; $('dayPrev').disabled = boardDay <= SEASONS[0].from;
  const show = (rows, msg) => { $('rows').replaceChildren(...rows.map(rowOf)); $('boardMsg').textContent = msg; };
  if (now) $('teaser').textContent = 'Les scores du jour';
  show(me ? [me] : [], me || !S.name ? '' : 'Chargement…');
  if (!S.name) return;
  try {
    await sync(); let { rows, votes, wins, crown: rois = [], race: course = [], tarte, prix: gagnes } = await api('GET', `/board/${records ? 'records/' + gid : boardDay}`), msg = ''; if (id !== boardReq) return;
    badge(votes); if (now) { kings = rois.map(w => w.name); victories(wins || []); race(course); crowning(rois, gagnes); }
    if (me && !S.days[boardDay]?.sent && !records) { if (!rows.some(r => r.me)) rows = [me, ...rows].sort((a, b) => b.best - a.best).map(r => ({ ...r, rang: undefined })); msg = 'Ton score n’est pas encore parti. Vérifie la date de ton téléphone.'; }
    else if (!rows.length) msg = n || records ? 'Personne n’a joué ce jour-là.' : 'Personne n’a encore joué. À toi l’honneur.';
    show(rows, msg); if (now) { $('teaser').textContent = teaser(rows); meneur = meneurSeul(rows); const libre = !run && !dlg.open && !ranks.open; if (tarte && libre) entarteMoi(tarte); else if (proie && libre) { const p = proie; proie = null; if (p.day === day) detrone(p); } }
  } catch (e) { if (id === boardReq) show(me ? [me] : [], navigator.onLine && e.status ? e.message : 'Hors ligne. Ton score partira au retour du réseau.'); }
}
// Les gagnants d'hier, puis les trois premiers au total, et toi.
function victories(list) {
  const hier = list.filter(v => v.last === numDay(dayNum(day) - 1)), w = hier[0];
  const titre = hier.length > 1 ? `Hier, 1ers ex æquo · ${hier.map(v => v.me ? 'toi' : v.name).join(' et ')}` : w?.me ? 'Tu as gagné hier' : `${w?.name} a gagné hier`;
  $('wins').hidden = !list.length;
  $('wins').replaceChildren(...w ? [el('b', { textContent: titre })] : [], el('span', {}, 'Victoires : ', ...list.filter((v, i) => i < 3 || v.me).flatMap((v, i) => [i ? ', ' : '', ...named(v.name, `${v.me ? 'toi' : v.name} ${v.n}`)])));
}
// Une ligne sur l'accueil : où tu en es aujourd'hui.
// Le serveur fournit le rang historique. Pour un score local en attente, compter les scores strictement supérieurs.
const rangJour = (rows, i) => rows[i].rang ?? rows.findIndex(r => r.best === rows[i].best) + 1;
const meneurSeul = rows => rows.length > 1 && rangJour(rows, 1) > 1 ? rows[0] : null;
function teaser(rows) {
  const i = rows.findIndex(r => r.me);
  if (!rows.length) return 'Personne n’a encore joué';
  if (rows.length > 1 && !meneurSeul(rows) && (i < 0 || rangJour(rows, i) === 1)) return `Égalité en tête à ${val(rows[0].best)}`;
  if (i > 0 && rows.some((r, j) => j !== i && r.best === rows[i].best)) return `Tu es ${rangJour(rows, i)}e ex æquo`;
  if (i < 0) return `${rows[0].name} mène : ${val(rows[0].best)}`;
  return rows.length === 1 ? 'Aucun rival pour l’instant' : i ? `Tu es ${rangJour(rows, i)}e sur ${rows.length}` : `Tu mènes, sur ${rows.length} joueurs`;
}
function rowOf(r, i, l) {
  const g = GAMES[r.game] || game, rang = records ? i + 1 : rangJour(l, i), roi = !records && !i && meneurSeul(l);
  return el('li', { className: r.me ? 'me' : '' }, el('span', { className: 'rk' }, roi ? scene(r.name, () => r.me ? moi() : r.grimace, { large: 1 }) : rang), el('span', { className: 'nm' }, ...named(r.name)), el('span', { className: 'bs', textContent: val(r.best, g) }),
    el('span', { className: 'dt', textContent: `${r.day ? 'Le ' + shortOf(r.day) : '1er essai ' + val(r.first, g)}, ${r.tries} essai${r.tries > 1 ? 's' : ''}, ${clock(r.time)}` }));
}

/* ---------- Fenêtres ---------- */
const dlg = $('dlg'), ranks = $('ranks');
function sheet(...kids) { dlg.replaceChildren(...kids.filter(k => k != null)); dlg.setAttribute('aria-label', dlg.querySelector('h2').textContent); if (!dlg.open) dlg.showModal(); retour(); }
const btn = (textContent, onclick, cls = '') => el('button', { textContent, onclick, className: 'btn ' + cls });
const close = () => dlg.close();
dlg.addEventListener('click', e => { if (e.target === dlg && !run && !dlg.querySelector('form')) close(); });   // un toucher à côté n'efface pas un texte
// Échap ou retour Android : Chrome peut fermer la fenêtre malgré tout, donc on réagit à la fermeture elle-même.
dlg.addEventListener('close', () => { if (run?.done) quit(); else if (run?.paused) resume(); retour(); });
// Le retour du téléphone ferme la fenêtre, ou met la partie en pause, au lieu de quitter l'app : une fenêtre ou une partie vaut une étape d'historique, une seule.
let etape = !!history.state?.fenetre, recule = false;
function retour() {
  const open = dlg.open || ranks.open || !!run && !run.done; if (recule || open === etape) return;   // un recul est en cours : `popstate` reprendra d'ici
  etape = open; if (open) history.pushState({ fenetre: true }, ''); else { recule = true; history.back(); }
}
addEventListener('popstate', e => {
  if (recule) recule = false; else { etape = !!e.state?.fenetre; if (!etape) dlg.open ? dlg.close() : ranks.open ? ranks.close() : run && !run.done && (run.on ? pause() : quit()); }
  retour();
});
// `popover` : sinon le message passe derrière la fenêtre ouverte.
function toast(s) { const t = $('toast'); t.hidePopover?.(); t.showPopover?.(); t.textContent = s; void t.offsetWidth; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), Math.max(2600, s.length * 60)); }
async function share(text, url) {
  try { if (navigator.share) return await navigator.share({ text, url }); await navigator.clipboard.writeText(text + ' ' + url); toast('Copié. Colle-le à tes amis.'); }
  catch (e) { if (e.name !== 'AbortError') toast('Partage impossible ici.'); }
}
const link = () => location.origin + location.pathname;

// Nom déjà pris : soit c'est la même personne (navigateur vidé, autre appareil), soit elle en choisit un autre.
function itsMe(name) {
  const err = el('p', { className: 'err', role: 'alert' });
  const yes = btn('Oui, c’est moi', async () => {
    yes.disabled = true; err.textContent = '';
    try { await push().catch(() => {}); S.name = S.sentName = (await api('PUT', '/me', { name, claim: true })).name; persist(); await pull(); close(); home(); toast(`Content de te revoir, ${S.name}.`); }
    catch (x) { err.textContent = x.status ? x.message : 'Pas de réseau. Réessaie dans un instant.'; yes.disabled = false; }
  });
  sheet(el('h2', { textContent: `${name}, c’est toi ?` }), el('p', { textContent: 'Ce nom joue déjà. Si c’est toi, tu retrouves tes scores, et ceux de cet appareil s’y ajoutent.' }), el('div', { className: 'stack' }, yes, btn('Choisir un autre nom', () => { if (S.sentName !== S.name) S.name = ''; welcome(); }, 'soft'), err));
}
// Première visite : le concept et le nom. La même fenêtre sert ensuite à changer de nom.
function welcome() {
  const old = S.name, err = el('p', { className: 'err', role: 'alert' }), ok = btn(old ? 'Enregistrer' : 'C’est parti');
  const input = el('input', { autocomplete: 'nickname', required: true, maxLength: 16, placeholder: 'Ton nom', ariaLabel: 'Ton nom', value: old, enterKeyHint: 'done' });
  const f = el('form', { className: 'stack', onsubmit: async e => {
    e.preventDefault(); const name = input.value.trim(); if (!name) { err.textContent = 'Écris ton nom.'; return input.focus(); }
    ok.disabled = true; err.textContent = ''; token();
    try { S.name = S.sentName = (await api('PUT', '/me', { name })).name; }
    catch (x) { if (x.status === 409) return itsMe(name); if (x.status === 400) { err.textContent = x.message; ok.disabled = false; return; } S.name = name; }   // sans réseau, le nom partira avec le premier score
    persist(); close(); home();
  } }, input, el('p', { className: 'note', textContent: 'Ton nom et tes scores sont visibles par tous les joueurs.' }), ok, err);
  const h = el('h2', { textContent: old ? 'Changer de nom' : 'Sans rancune', tabIndex: -1, autofocus: true });   // évite d'ouvrir le clavier par-dessus l'explication
  if (old) return sheet(h, f, btn('Annuler', close, 'link'));
  sheet(el('img', { src: 'icon.svg', alt: '', className: 'logo' }), h, el('ul', { className: 'how' }, ...[['Un jeu par jour', 'Le même pour tous. Demain, un autre.'], ['Autant d’essais que tu veux', 'Ton meilleur score te classe.'], ['Bats tes amis', 'Envoie-leur ton score, sans rancune.']].map(([a, b]) => el('li', {}, el('b', { textContent: a }), b))), f);
}

/* ---------- Quoi de neuf : montré une fois à chaque joueur après une mise à jour ---------- */
// Une ligne par nouveauté, la plus récente en haut : [VERSION qui l'apporte, titre, explication]. Qui a sauté des versions voit tout ce qu'il a manqué.
const NEWS = [
  [39, 'Une saison par semaine', 'La saison 1 se joue jusqu’au 19 janvier, comme prévu. Ensuite, une nouvelle couronne chaque semaine, du lundi au dimanche. Ta pire journée s’efface, et le dimanche compte double. Pour commencer, une saison éclair du 20 au 24 janvier.'],
  [38, 'Bowling et sobriquets', 'Dose ton lancer, trace des courbes et évite Octave sur sa planche, dans S’entraîner. Au classement de la saison, tes exploits et tes ratés te valent un sobriquet. Touche-le pour voir la liste.'],
  [35, 'La saison sur l’accueil', 'Retrouve le trio de tête, tes points et ton écart avec la première place. Touche le podium pour voir toute la saison.'],
  [33, 'Vote accéléré', 'Le vote peut se terminer dès que tout le monde a voté.'],
  [32, 'À toi de voter', 'Retrouve les idées qui attendent ton vote sur l’accueil. Après une partie, « Plus tard » te permet de passer à la suivante au prochain essai.'],
  [31, '400 badges à gagner', 'Touche la médaille pour découvrir 13 badges par jeu et 10 badges communs. Les défis de précision comptent dès cette mise à jour.'],
  [28, 'Boîte à idées', 'Après 3 jours, une seule voix suffit pour trancher. Seules les idées sans vote restent ouvertes.'],
  [27, 'La boîte à idées', 'Vote sur les propositions des autres, suis tes idées et retrouve les résultats dans l’historique.'],
  [26, 'Victoire partagée', 'Dès le 29 décembre, même score, même place ! Deux premiers gagnent chacun 5 points et une victoire. Le joueur suivant est troisième.'],
  [25, 'Comment battre ton record ?', 'Tape sur « ? » avant de jouer pour découvrir comment marquer des points et une astuce pour chaque jeu. Retrouve aussi l’aide en pause et après ta partie.'],
  [24, 'Badaboum !', 'Dans « S’entraîner », fais tourner la tour d’Octave et vise la couleur du boulet. Réunis quatre blocs en les faisant tomber pour déclencher une cascade !'],
  [22, 'Une saison de 30 jours, aux points', 'Du 21 décembre au 19 janvier, et tes journées déjà jouées comptent. 5 points au premier, 3 au deuxième, 2 au troisième, 1 aux autres : tout est dans l’onglet « Saison » du classement.'],
  [22, 'Nargue à tes risques', 'Quand tu mènes, ta grimace nargue tout le monde. Choisis-la dans le classement. Et qui te détrône te lance une tarte, un ballon d’eau, Octave ou un bouquet pas très net.'],
  [22, 'Dix jeux à essayer', 'Commence par « La grande évasion » : cours, saute, roule, Octave est derrière. Hockey, basket, course, labyrinthe et les autres sont aussi dans « S’entraîner », hors classement.'],
  [22, 'Ce jeu te plaît ?', 'Un pouce en fin de partie, et c’est noté. Les jeux les plus aimés reviendront, les autres céderont leur place.'],
  [11, 'Deux jeux à essayer', 'Chamboule-tout et Slalom géant sont dans « S’entraîner », hors classement. Joue, puis donne ton avis.'],
  [11, 'La couronne', 'Une saison, c’est un tour de tous les jeux, et l’accueil montre combien il en reste. Qui a le plus de victoires à la fin porte la couronne toute la saison suivante.'],
  [10, 'Les victoires', 'Le meilleur score de la journée donne une victoire. L’accueil montre qui a gagné hier et le total de chacun. Touche la ligne pour voir le classement d’hier.'],
  [9, 'Ta place en fin de partie', 'Après chaque partie, tu vois ton rang et ce qu’il te manque pour passer devant. S’il y a une idée à voter, elle est là aussi.'],
  [8, 'La boîte à idées', 'Propose un jeu ou un changement. Les autres ont 3 jours pour voter et commenter. Touche la bulle en haut de l’accueil.'],
];
function news() {
  const fresh = NEWS.filter(([v]) => v > S.news); if (!fresh.length || dlg.open) return;
  S.news = NEWS[0][0]; if (!S.name) S.crown = seasonOf(day).from; persist(); if (!S.name) return;   // un nouveau joueur n'a rien manqué
  sheet(el('h2', { textContent: 'Quoi de neuf', tabIndex: -1, autofocus: true }), el('ul', { className: 'how' }, ...fresh.map(([, a, b]) => el('li', {}, el('b', { textContent: a }), b))), btn('Compris', () => { close(); board(); }));
}

/* ---------- Avis : sur un jeu, une idée, un bug ---------- */
const KINDS = { jeu: ['Ce jeu', 'Ce qui te plaît, ce qui t’énerve'], idee: ['Les idées', 'Un jeu, un changement, une folie…'], bug: ['Un bug', 'Que faisais-tu, et que s’est-il passé ?'] };
const chips = (list, on, pick) => { const d = el('div', { className: 'seg' }); d.append(...list.map(([v, t]) => { const b = el('button', { type: 'button', textContent: t, onclick: () => { pick(v); for (const x of d.children) x.setAttribute('aria-pressed', x === b); } }); b.setAttribute('aria-pressed', v === on); return b; })); return d; };
const kinds = (on, pick) => chips(Object.entries(KINDS).map(([k, v]) => [k, v[0]]), on, pick);
// « Ce jeu te plaît ? » : un pouce par jeu, gardé ici et envoyé avec les scores. Le changer passe par « Donner mon avis ».
function aime(g, up) { if (S.gouts[g.id]?.up === up) return; S.gouts[g.id] = { up, sent: false }; persist(); Promise.resolve(syncing).then(sync); }   // un envoi déjà parti ne l'emporte pas
function gout(g, back) {
  const avis = t => btn(t, () => feedback(g, 'jeu', back), 'link'); if (S.gouts[g.id]) return avis('Donner mon avis');
  const vote = up => el('button', { type: 'button', textContent: up ? '👍' : '👎', ariaLabel: up ? 'J’aime' : 'Bof', onclick: () => { aime(g, up); const b = avis('C’est noté. Dire pourquoi ?'); box.replaceWith(b); b.focus({ preventScroll: true }); } });
  const box = el('div', { className: 'gout', role: 'group', ariaLabel: 'Ce jeu te plaît ?' }, 'Ce jeu te plaît ?', vote(true), vote(false)); return box;
}
// `draft` : le texte déjà écrit suit d'un onglet à l'autre.
function feedback(g, kind = 'jeu', back = close, draft = '') {
  let up = S.gouts[g.id]?.up;
  const area = el('textarea', { rows: 4, maxLength: 1000, value: draft }), err = el('p', { className: 'err', role: 'alert' }), ok = btn('Envoyer'), note = el('p', { className: 'note' });
  const rate = chips([[true, '👍 J’aime'], [false, '👎 Bof']], up, v => { up = v; });
  const set = k => { kind = k; rate.hidden = k !== 'jeu'; area.placeholder = area.ariaLabel = KINDS[k][1]; note.textContent = k === 'bug' ? 'On joint la version du jeu et le modèle de ton appareil.' : ''; note.hidden = k !== 'bug'; };
  const f = el('form', { className: 'stack', onsubmit: async e => {
    e.preventDefault(); const text = area.value.trim(); err.textContent = '';
    const pouce = kind === 'jeu' && up !== undefined; if (!text && !pouce) { err.textContent = kind === 'jeu' ? 'Choisis un pouce ou écris un mot.' : 'Écris quelques mots.'; return; }
    ok.disabled = true; token(); if (pouce) aime(g, up);
    try { if (text) await api('POST', '/feedback', { kind, game: g.id, rating: pouce ? up ? 3 : 1 : null, text, ...(kind === 'bug' && { context: `${VERSION} ${innerWidth}x${innerHeight} ${navigator.userAgent}`.slice(0, 300) }) }); back(); toast('Merci, c’est noté.'); }
    catch (x) { err.textContent = x.status ? x.message : 'Pas de réseau. Ton texte reste ici, réessaie dans un instant.'; }
    ok.disabled = false;
  } }, kinds(kind, k => k === 'idee' ? ideas(g, text => feedback(g, kind, back, text), area.value) : set(k)), rate, area, note, err, ok);
  set(kind); sheet(el('h2', { textContent: 'Ton avis' }), el('p', { textContent: g.name }), f, btn('Annuler', back, 'link'));
}
function badge(n) {
  const b = $('pendingVotes');
  b.hidden = !n;
  b.textContent = n === 1 ? '1 idée à voter' : n + ' idées à voter';
  $('fbBtn').classList.toggle('new', n > 0);
  $('fbBtn').ariaLabel = n ? 'Voter pour une idée' : 'Donner un avis';
}
$('pendingVotes').onclick = () => ideas(game);
const VERDICT = { acceptee: 'Acceptée', refusee: 'Refusée', faite: 'C’est en ligne' };
const ideaIcons = {
  back: 'M20 12H4m7-7-7 7 7 7',
  time: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  talk: 'M7 19l-4 3 1-6A9 8 0 1 1 7 19Z',
  thumb: 'M7 10H3v11h4zm0 0 5-8q4 0 2 7h5q3 0 2 4l-2 7q-.3 1-2 1H7',
};
function ideaIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', ideaIcons[name]); svg.append(path); return svg;
}
const leftOf = s => s >= 86400 ? `${Math.round(s / 86400)} j` : s >= 3600 ? `${Math.round(s / 3600)} h` : s > 0 ? '< 1 h' : 'Vote prolongé';
function ideaResults(i) {
  const n = i.pour + i.contre;
  if (!n) return el('p', { textContent: 'Aucun vote pour le moment.' });
  const fill = el('div'); fill.style.width = 100 * i.pour / n + '%';
  return el('div', { className: 'result' }, el('div', {}, fill), el('span', {}, i.pour + ' pour'), el('span', {}, i.contre + ' contre'));
}
// Le serveur compte et rend le verdict. Filtrer sans détruire les brouillons.
async function ideas(g, back = close, draft = '') {
  if (!S.name) return welcome();
  const err = el('p', { className: 'err', role: 'alert' }), list = el('ul', { className: 'ideas' }, el('li', { textContent: 'Chargement…' }));
  const area = el('textarea', { rows: 4, maxLength: 500, placeholder: KINDS.idee[1], ariaLabel: 'Ton idée', value: draft });
  // Un seul envoi à la fois ; en cas d'échec, le texte reste.
  const send = async (b, ...req) => { b.disabled = true; err.textContent = ''; try { await api(...req); return true; } catch (x) { err.textContent = x.status ? x.message : 'Pas de réseau. Réessaie dans un instant.'; err.scrollIntoView({ block: 'nearest' }); } finally { b.disabled = false; } };
  const card = (i, open) => {
    const vote = yes => {
      const b = el('button', { type: 'button', onclick: async () => {
        if (await send(b, 'PUT', `/ideas/${i.id}/vote`, { yes })) refresh(`[data-id="${i.id}"] [aria-pressed=true]`);
      } }, ideaIcon('thumb'), yes ? `Pour ${i.pour}` : `Contre ${i.contre}`);
      b.setAttribute('aria-pressed', i.vote === +yes); return b;
    };
    const say = el('input', { maxLength: 300, required: true, placeholder: 'Ton commentaire', ariaLabel: 'Ton commentaire', enterKeyHint: 'send', autocomplete: 'off' }), ok = btn('Envoyer', null, 'soft');
    const talk = el('details', { open }, el('summary', {}, ideaIcon('talk'), i.comments.length ? `${i.comments.length} commentaire${i.comments.length > 1 ? 's' : ''}` : 'Commenter'), ...i.comments.map(c => el('p', {}, el('b', { textContent: c.name }), ' ' + c.text)),
      el('form', { onsubmit: async e => { e.preventDefault(); if (await send(ok, 'POST', `/ideas/${i.id}/comments`, { text: say.value })) { say.value = ''; refresh(`[data-id="${i.id}"] input`); } } }, say, ok));
    const active = i.statut === 'vote', name = i.me ? 'Toi' : i.name;
    const avatar = el('span', { className: 'initial', ariaHidden: 'true' }, [...name][0]?.toUpperCase());
    avatar.style.background = i.me ? '#dfcbff' : ['#afd7ff', '#ffcfb3', '#bdebd7'][name.codePointAt(0) % 3];
    const status = active ? el('span', { className: 'deadline' + (i.left > 0 && i.left < 86400 ? ' soon' : '') }, ideaIcon('time'), leftOf(i.left))
      : el('b', { className: 'verdict ' + i.statut }, VERDICT[i.statut]);
    const li = el('li', {}, el('div', { className: 'author' }, avatar, el('b', {}, name), status),
      el('p', { className: 'txt', textContent: i.text }),
      active && !i.me ? el('div', { className: 'votes' }, vote(true), vote(false)) : ideaResults(i), talk);
    li.dataset.id = i.id; return li;
  };
  let all = [], tab = 0, request = 0;
  const empty = el('p'), tabs = chips([[0, 'En vote'], [1, 'Mes idées'], [2, 'Historique']], tab, k => { tab = k; filter(); list.scrollTop = 0; });
  function filter() {
    let count = 0;
    all.forEach((i, j) => {
      const show = tab === 1 ? i.me : tab === 0 ? i.statut === 'vote' : i.statut !== 'vote';
      list.children[j].hidden = !show; if (show) count++;
    });
    tabs.firstChild.textContent = 'En vote · ' + all.filter(i => i.statut === 'vote').length;
    empty.hidden = !f.hidden || count > 0;
    empty.textContent = ['Aucun vote en cours. Lance une idée !', 'Tu n’as pas encore proposé d’idée.', 'Aucun vote terminé.'][tab];
  }
  const refresh = async focus => {
    try {
      const id = ++request; await sync(); const data = await api('GET', '/ideas');
      if (!list.isConnected || id !== request) return;
      all = data.ideas;
      badge(all.filter(i => i.statut === 'vote' && !i.me && i.vote === null).length);
      const drafts = {}; for (const li of list.querySelectorAll('li[data-id]')) drafts[li.dataset.id] = [li.querySelector('details').open, li.querySelector('input').value];   // rien de ce qui est ouvert ou écrit ne se perd
      list.replaceChildren(...all.map(i => { const [open, txt] = drafts[i.id] || [false, ''], li = card(i, open); li.querySelector('input').value = txt; return li; })); filter();
      if (focus) list.querySelector(focus)?.focus({ preventScroll: true });
    } catch (x) { if (!list.querySelector('[data-id]')) list.replaceChildren(); err.textContent = x.status ? x.message : 'Hors ligne. Les idées reviendront avec le réseau.'; }
  };
  const rules = el('p', { hidden: true, className: 'note' }, 'Le vote se termine après 3 jours, ou plus tôt si tout le monde a voté et qu’il y a au moins deux voix. Sans vote, le délai se prolonge jusqu’à la première voix. Pour être acceptée, une idée doit avoir plus de pour que de contre.');
  const help = el('button', { ariaLabel: 'Règles du vote', ariaExpanded: 'false', onclick: () => {
    rules.hidden = !rules.hidden; help.ariaExpanded = String(!rules.hidden);
  } }, '?');
  function compose(on) {
    f.hidden = !on; list.hidden = tabs.hidden = add.hidden = on;
    empty.hidden = on || !!list.querySelector('li:not([hidden])');
    title.textContent = on ? 'Proposer une idée' : 'La boîte à idées';
    dlg.setAttribute('aria-label', title.textContent);
    err.textContent = ''; (on ? area : add).focus();
  }
  const title = el('h2', {}, 'La boîte à idées');
  const exit = el('button', { ariaLabel: 'Retour', onclick: () => f.hidden ? back(area.value) : compose(false) }, ideaIcon('back'));
  const add = btn('＋ Proposer une idée', () => compose(true));
  const ok = btn('Proposer au vote'), f = el('form', { hidden: true, className: 'stack', onsubmit: async e => {
    e.preventDefault(); const text = area.value.trim(); if (!text) { err.textContent = 'Écris ton idée.'; return area.focus(); }
    if (await send(ok, 'POST', '/ideas', { text }) && f.isConnected) {
      area.value = ''; compose(false); tabs.firstChild.click();
      toast('C’est parti. Les autres ont 3 jours pour voter.'); refresh();
    }
  } }, area, ok);
  empty.hidden = true;
  sheet(el('div', { className: 'ideaBox' }, el('div', { className: 'ideaHead' }, exit, title, help), rules, tabs, err, f, list, empty, add));
  if (draft) compose(true);
  await refresh();
}

/* ---------- Partie ---------- */
const cv = $('cv'), ctx = cv.getContext('2d');
const view = { sc: 1, ox: 0, oy: 0, dpr: 1, x0: 0, y0: 0, x1: W, y1: H };
let run = null, labTries = 0, stale = false;
function resize() {                       // jamais plus large que 3:4 : un écran large ne montre pas plus de jeu qu'un téléphone
  const w = $('stage').clientWidth, h = $('stage').clientHeight; view.left = $('stage').offsetLeft;
  const d = view.dpr = Math.min(devicePixelRatio || 1, 2.5);
  cv.width = Math.round(w * d); cv.height = Math.round(h * d);
  view.sc = Math.min(w / W, h / H); view.ox = (w - W * view.sc) / 2; view.oy = (h - H * view.sc) / 2;
  if (run) run.fige = false;               // le canvas vient d'être vidé
  view.x0 = -view.ox / view.sc; view.y0 = -view.oy / view.sc; view.x1 = W - view.x0; view.y1 = H - view.y0;
}
// `lab` : entraînement, hors classement.
async function start(g = game, d = day, lab = false) {
  if (!lab && !S.name) return welcome();
  if (!lab && d !== today()) { quit(); return toast('Nouveau jour, nouveau jeu.'); }
  Snd.ensure();
  let mod; try { mod = await g.load(); } catch (e) { return toast('Ce jeu n’a pas pu être chargé. Vérifie ta connexion.'); }
  if (stale && !lab) return location.reload();
  Snd.ensure();                            // le chargement a pu durer assez pour endormir le son
  const again = lab ? run?.g === g : S.days[d]?.game === g.id;
  run = null; held.clear(); if (dlg.open) close();
  $('home').hidden = true; $('stage').dataset.game = g.id; $('stage').hidden = false; scrollTo(0, 0);
  paint(g); resize(); cv.style.visibility = '';
  const tries = lab ? labTries++ : S.days[d]?.game === g.id ? S.days[d].tries : 0;
  const base = lab && !window.__bench ? Math.random() * 2 ** 32 : seedOf(d);   // l'entraînement ne révèle pas la carte du jour
  const seed = g.perTry ? base + tries * 7919 >>> 0 : base >>> 0;   // jeux de mémoire : nouvelle donne à chaque essai, la même pour tous
  const fx = new Fx(), r = run = { g, day: d, lab, n: tries + 1, score: 0, time: 0, t: 0, on: false, over: 0, paused: false, acc: 0, fx, saved: 0 };
  r.env = {
    seed, base: base >>> 0, n: tries, rng: rng(seed), fx, snd: Snd, vib, pal: g.pal, view,
    feat() { r.feat = true; },
    score(n) { n = Math.max(0, Math.round(n)); if (n === r.score) return; if (n > r.score) { const s = $('score'); s.classList.remove('up'); void s.offsetWidth; s.classList.add('up'); } r.score = n; $('score').textContent = nf(n); },
    side(s, low = false) { if (r.side === s + low) return; r.side = s + low; $('side').textContent = s; $('side').classList.toggle('low', low); },
    end(delay = 0.9) { if (!r.over) { r.over = Math.max(0.01, delay); keep(r); } },
  };
  $('score').textContent = '0'; r.env.side('');
  r.game = mod.create(r.env);
  $('guide').hidden = false;
  const rd = $('ready'); rd.dataset.gesture = g.hand || g.gesture || 'tape'; rd.classList.remove('off'); rd.classList.toggle('again', again); rd.querySelector('p').textContent = g.rule;
  const h = rd.querySelector('.hand'), at = r.game.hint; h.classList.toggle('at', !!at);   // hint : [x, y] où montrer le geste
  h.style.cssText = at ? `left:${view.left + view.ox + at[0] * view.sc}px;top:${view.oy + at[1] * view.sc}px` : '';
  r.born = performance.now();
  retour();
  if (again && g.gesture === 'tape') begin();   // relance immédiate dès le deuxième essai
}
function begin() { run.on = true; $('guide').hidden = true; $('ready').classList.add('off'); if (run.lab) return;
  if (S.open?.tab === TAB) record(S, { ...S.open, time: Math.max(1, S.open.time) });
  S.open = { day: run.day, game: run.g.id, score: 0, time: 0, tab: TAB }; persist();
  const r = run; navigator.locks?.request('sansrancune-partie', { mode: 'shared' }, () => new Promise(ok => { r.free = ok; })).catch(() => {});
}
const keep = r => { if (S.open && !r.lab) { S.open.feat = r.feat; S.open.score = r.score; S.open.time = Math.ceil(r.time); persist(); } };
function finish() {
  const r = run; if (!r || r.done) return; r.done = true; r.free?.();
  if (r.lab) return result(r, { lab: true });
  const before = collection(S);
  const out = record(S, { day: r.day, game: r.g.id, score: r.score, feat: r.feat, time: Math.max(1, r.time) }); persist(); sync();
  const after = collection(S);
  const unlocked = id => after[id].filter((b, i) => b.earned && !before[id][i].earned);
  const global = unlocked('global');
  out.unlocked = [...unlocked(r.g.id), ...global];
  out.album = global.length ? 'global' : r.g.id;
  result(r, out);
}
// Sous le score : ta place du jour, puis une idée à voter. La fenêtre grandit vers le haut, donc les boutons bougent le moins possible.
let asked = 0;   // une idée n'est proposée qu'une fois par ouverture de l'app
async function rivals(r, spot, back) {
  try {
    await sync();
    const { rows, votes, idea } = await api('GET', `/board/${r.day}?after=${asked}`);
    if (run !== r || !dlg.open || !spot.isConnected) return;
    badge(votes); r.rows = rows;
    if (idea && idea.id > asked) r.idea = idea;
  } catch (e) { return; }
  spot.replaceChildren(...standing(r, back, spot)); if (r.idea || r.proie) hush();   // petit écran : le vote peut arriver sous un doigt qui visait « Rejouer »
}
function standing(r, back, spot) {
  if (!r.rows) return [];
  if (proie && proie.day === r.day && S.days[r.day].sent) { r.proie = proie; proie = null; }
  if (r.proie) { const q = r.proie; return lancer(q, () => { r.proie = null; if (dlg.contains(spot)) spot.replaceChildren(...standing(r, back, spot)); }); }
  const p = place(r.rows, S.days[r.day].best), i = r.idea, n = p && val(p.gap, r.g);
  const line = el('p', { className: 'place', textContent: !p ? 'Personne d’autre n’a encore joué aujourd’hui.' : !p.gap ? `${p.rank === 1 ? 'En tête' : p.rank + 'e'} ex æquo avec ${p.next}.` : p.rank > 1 ? `Tu es ${p.rank}e sur ${p.of}. ${p.next} est devant de ${n}.` : `Tu mènes, avec ${n} d’avance sur ${p.next}.` });
  const roi = meneurSeul(r.rows), mienne = roi?.me && el('button', { type: 'button', className: 'cible', ariaLabel: 'Changer de grimace', onclick: () => choisir(back) }, scene(roi.name, moi), el('small', { textContent: 'Changer de grimace' }));
  if (roi && p?.rank > 2) line.prepend(`${roi.name} mène. `);
  const tete = mienne || (roi ? scene(roi.name, () => roi.grimace) : null), haut = tete ? [tete, line] : [line];
  if (!i) return haut;   // avec une idée à voter, un petit écran n'a pas la place pour la grimace
  const seen = () => { asked = Math.max(asked, i.id); };
  const vote = yes => el('button', { type: 'button', textContent: yes ? 'Pour' : 'Contre', onclick: async () => {
    seen(); for (const b of seg.children) b.disabled = true;
    try { await api('PUT', `/ideas/${i.id}/vote`, { yes }); r.idea = null; box.replaceChildren(el('p', { className: 'by', textContent: 'C’est voté, merci.' })); }
    catch (x) { if (x.status) { r.idea = null; box.remove(); } for (const b of seg.children) b.disabled = false; toast(x.status ? x.message : 'Pas de réseau. Réessaie dans un instant.'); }
  } });
  const later = el('button', { type: 'button', textContent: 'Plus tard', onclick: () => {
    seen(); r.idea = null;
    box.replaceChildren(el('p', { className: 'by' }, 'Tu peux voter depuis l’accueil.'));
  } });
  const seg = el('div', { className: 'seg' }, vote(true), vote(false), later);
  const box = el('div', { className: 'ask' }, el('p', { className: 'by', textContent: `${i.name} propose` }), el('button', { type: 'button', className: 'txt', textContent: i.text, onclick: () => { seen(); r.idea = null; ideas(r.g, () => back()); } }), seg);
  // Laisser le temps aux boutons de devenir actifs avant de compter la présentation.
  setTimeout(() => {
    if (run === r && dlg.open && dlg.contains(box) && !document.hidden && box.getBoundingClientRect().top < innerHeight) seen();
  }, 550);
  return [...innerHeight < 700 ? [line] : haut, box];
}
function guide(g) {
  const [score, astuce] = AIDE[g.id];
  return el('div', { className: 'guide' }, el('p', { textContent: g.rule }),
    el('h3', { textContent: 'Le score' }), el('p', { textContent: score }),
    el('h3', { textContent: 'L’astuce' }), el('p', { textContent: astuce }));
}
function guidePliant(g) {
  return el('details', { className: 'addition', ontoggle() { if (this.open) this.scrollIntoView({ block: 'nearest' }); } },
    el('summary', {}, 'Règles et astuces'), guide(g));
}
const hush = () => { dlg.classList.add('wait'); clearTimeout(hush.t); hush.t = setTimeout(() => dlg.classList.remove('wait'), 550); };
function result(r, out) {
  const d = S.days[r.day], big = el('p', { className: 'big', textContent: val(0, r.g) }), fresh = out.first || out.record;
  const old = out.lab ? null : ever(S, r.g.id, r.day);
  const title = out.lab ? 'Entraînement' : out.absolute ? 'Record absolu' : out.first ? 'Premier score' : out.record ? 'Record du jour' : r.score === d.best ? 'Égalité' : 'Pas cette fois';
  const line = out.lab ? 'Hors classement.' : out.absolute ? 'Ton meilleur score de tous les temps à ce jeu.' : out.first ? (old ? `Il est gravé. Ton record absolu : ${val(old.best, r.g)}.` : 'Il est gravé. Maintenant, fais mieux.') : out.record ? `${val(r.score - out.prev, r.g)} de mieux qu’avant.` : `Ton record : ${val(d.best, r.g)}.`;
  const back = () => result(r, out), spot = out.lab ? null : el('div'); spot?.append(...standing(r, back, spot));
  sheet(el('h2', { textContent: title }), big, el('p', { textContent: line }), out.unlocked?.length
      ? btn('★ ' + out.unlocked.map(b => b.name).join(' · '), () => album(out.album, back), 'newBadges') : null, spot,
    el('div', { className: 'stack' }, btn('Rejouer', () => start(r.g, r.day, r.lab)), el('div', { className: 'pair' }, btn(r.lab ? 'Autre jeu' : 'Accueil', quit, 'soft'), r.lab ? null : btn('Défier', () => {
      share(`${r.g.name} : ${val(d.best, r.g)} en ${d.tries} essai${d.tries > 1 ? 's' : ''}. Sans rancune.`, link());
    }, 'soft')), fresh && (apple || bell === false && Notification.permission === 'default') ? btn('Me prévenir si on me bat', e => { e.currentTarget.remove(); toggleBell(); }, 'link') : null, guidePliant(r.g), gout(r.g, back)));
  if (spot && !r.sung) rivals(r, spot, back);
  if (!r.sung) hush();   // un tapotage de fin de partie ne saute pas le résultat
  if (fresh && !r.sung) Snd.win(); r.sung = true;
  const t0 = performance.now(), dur = 700; (function up(t) { const k = clamp((t - t0) / dur, 0, 1); big.textContent = val(r.score * (1 - (1 - k) ** 3), r.g); if (k < 1 && big.isConnected) requestAnimationFrame(up); })(t0);
}
function quit() {
  if (stale) return location.reload();
  const lab = run?.lab; run = null; if (dlg.open) close(); $('stage').hidden = true; $('home').hidden = false; home(); if (lab) training(); else $('play').focus({ preventScroll: true }); retour();
}
function pause() {
  if (!run || run.paused || run.done) return;
  if (!run.on) return;
  if (run.over) return keep(run);
  if (held.size) { const [id] = held; held.clear(); held.add(id); lift(id, spot, true); }
  run.paused = true; Snd.sleep(); keep(run); cv.style.visibility = 'hidden';   // la pause ne sert pas à étudier le jeu
  sheet(el('h2', { textContent: 'En pause' }), el('p', { textContent: run.lab ? 'Hors classement.' : 'Abandonner compte comme un essai, avec ton score actuel.' }), el('div', { className: 'stack' }, btn('Reprendre', resume), btn('Abandonner', () => { run.paused = false; cv.style.visibility = ''; Snd.ensure(); finish(); }, 'soft'), guidePliant(run.g)));
}
function resume() { run.paused = false; cv.style.visibility = ''; if (dlg.open) close(); last = performance.now(); Snd.ensure(); }

let last = performance.now(), idle = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!run && !dlg.open && ++idle % 200 === 0 && today() !== day) home();   // minuit passe pendant que l'accueil est affiché
  if (!run || run.done) Snd.rest();
  if (!run) { if (planet.id && scrollY < 500 && !document.hidden && now - planet.t > 30) { planet.t = now; drawPlanet(now / 1000); } return; }   // 30 images par seconde suffisent, même sur un écran à 120 Hz
  const r = run;
  if (r.paused) return;                    // le terrain est caché
  if (r.done) { if (r.fige) return; r.fige = true; r.fx.sh = 0; } else advance(r, dt);   // partie finie : une dernière image, puis plus rien ne bouge
  if (run) render(r);
}
function advance(r, dt) {
  r.t += dt; r.fx.update(dt);
  if (!r.on) return;
  if (r.fx.hold > 0) { r.fx.hold -= dt; return; }
  if (!r.over) { r.time += dt; steer(r, dt); }
  r.acc += dt; while (r.acc >= STEP) { r.acc -= STEP; r.game.update(STEP); }
  if (r.time - r.saved > 1) { r.saved = r.time; keep(r); }
  if (r.over && (r.over -= dt) <= 0) finish();
}
function render(r) {
  const { dpr, sc, ox, oy } = view, s = r.fx.sh;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = r.g.pal.bg; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(sc * dpr, 0, 0, sc * dpr, (ox + (Math.random() - 0.5) * s) * dpr, (oy + (Math.random() - 0.5) * s) * dpr);
  r.game.draw(ctx, r.t); r.fx.draw(ctx);
}
// Clavier, jeux à glisser : les flèches déplacent un doigt virtuel.
const keys = new Set(); let vf = null;
function steer(r, dt) {
  const x = keys.has('ArrowRight') - keys.has('ArrowLeft'), y = keys.has('ArrowDown') - keys.has('ArrowUp');
  if (!x && !y) { if (vf) { r.game.up?.(...vf); vf = null; } return; }
  if (!vf) { vf = [...(r.game.keyboardStart || [W / 2, H * 0.6])]; r.game.down?.(...vf); }
  vf[0] += x * 340 * dt; vf[1] += y * 340 * dt; r.game.move?.(...vf);
}
const pt = e => [(e.clientX - view.left - view.ox) / view.sc, (e.clientY - view.oy) / view.sc];
// Doigts posés (et Espace). Un jeu de tape reçoit `up` quand le dernier se lève (`lift` pour les autres) ; un jeu à glisser ne suit que le premier.
const held = new Set(); let spot = [0, 0];
function press(id, at) {
  if (held.size && run.g.gesture !== 'tape') return;
  held.add(id); spot = at; Snd.ensure();
  if (!run.on) { begin(); if (run.g.gesture === 'tape' && !run.g.direct) return; }   // au premier toucher, un jeu de tape démarre sans jouer le coup
  run.game.down?.(...at);
}
function lift(id, at = spot, cancel = false) {
  if (!held.delete(id) || !run?.on) return;
  if (held.size) return run.game.lift?.(...at);
  if (cancel && run.game.cancel) run.game.cancel(); else run.game.up?.(...at);   // cancel : geste repris par le téléphone ou pause, le coup ne part pas
}
cv.addEventListener('pointerdown', e => {
  if (!run || run.paused || run.done || run.over || performance.now() - run.born < 280) return;   // double tape sur « Jouer »
  try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  press(e.pointerId, pt(e));
});
cv.addEventListener('pointermove', e => { if (held.has(e.pointerId) && run?.on && !run.paused) { spot = pt(e); run.game.move?.(...spot); } });
cv.addEventListener('pointerup', e => lift(e.pointerId, pt(e))); cv.addEventListener('pointercancel', e => lift(e.pointerId, spot, true));
addEventListener('keydown', e => {       // clavier : Espace tape au centre
  if (!run || dlg.open || e.repeat) return;
  if (e.key === 'Escape') { e.preventDefault(); return run.on ? pause() : quit(); }
  if (run.g.gesture === 'glisse' && e.key.startsWith('Arrow')) { e.preventDefault(); if (!run.on) begin(); return keys.add(e.key); }
  if (run.game.key?.(e.key)) { if (!run.on) begin(); return e.preventDefault(); }
  if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); if (!run.over && !run.done) press('espace', [W / 2, H / 2]); }
});

addEventListener('keyup', e => { keys.delete(e.key); run?.game.keyUp?.(e.key); if (e.code === 'Space') lift('espace'); });
addEventListener('blur', () => { keys.clear(); for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) run?.game.keyUp?.(k); lift('espace', spot, true); });

/* ---------- Notifications : « on t'a dépassé » et rappel du soir ---------- */
let bell = null;   // null : impossible ici, false : coupées, true : actives
const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const apple = !canPush && navigator.maxTouchPoints > 1 && /iPhone|iPad|Macintosh/.test(navigator.userAgent);   // sur iPhone, seulement une fois l'app installée
const subOf = async () => (await navigator.serviceWorker.ready).pushManager;
async function bind(test) {
  const s = await (await subOf()).getSubscription(); if (!s) return;
  const { endpoint, keys } = s.toJSON(); await api('PUT', '/push', { endpoint, ...keys, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(test && { test }) });
}
function showBell() { const b = $('notif'); b.hidden = bell === null && !apple; b.textContent = bell ? 'Notifications activées' : 'Me prévenir si on me bat'; b.setAttribute('aria-pressed', !!bell); }
async function toggleBell() {
  if (apple) { if (ranks.open) ranks.close(); return sheet(el('h2', { textContent: 'Sur iPhone et iPad' }), el('p', { textContent: 'Installe d’abord le jeu : touche Partager, puis « Sur l’écran d’accueil ». Ouvre-le de là, remets ton nom et active les notifications.' }), btn('Compris', close)); }
  try {
    if (bell) {
      const s = await (await subOf()).getSubscription(); await s?.unsubscribe(); bell = false; showBell();
      if (s) await api('DELETE', '/push', { endpoint: s.endpoint }); return toast('Notifications coupées.');
    }
    if (await Notification.requestPermission() !== 'granted') return toast('Les notifications sont bloquées dans les réglages du navigateur.');
    const pm = await subOf(), { key } = await api('GET', '/push'); await (await pm.getSubscription())?.unsubscribe();
    await pm.subscribe({ userVisibleOnly: true, applicationServerKey: key }); await bind(true); bell = true; showBell();
    toast('C’est activé. Ferme l’app : une notification d’essai arrive dans 10 secondes.');
  } catch (e) { toast(e.status ? e.message : 'Impossible d’activer les notifications pour l’instant.'); }
}
if (canPush) subOf().then(pm => pm.getSubscription()).then(s => { bell = !!s && Notification.permission === 'granted'; showBell(); if (bell && pulled) bind().catch(() => {}); }).catch(() => {});

/* ---------- Entraînement : tous les jeux, hors classement. L'adresse #labo l'ouvre directement. ---------- */
function training() {
  const list = Object.values(GAMES).filter(g => g.load).sort((a, b) => enEssai(b.id) - enEssai(a.id)).map(g => {   // les jeux à l'essai d'abord
    const b = el('button', { onclick: () => { run = null; start(g, day, true); } }, enEssai(g.id) ? el('small', { textContent: 'À l’essai' }) : '', el('b', { textContent: g.name }), g.rule);
    b.style.cssText = `background:${g.pal.ui || g.pal.bg};color:${g.pal.ink}`; return b;
  });
  sheet(el('h2', { textContent: 'Entraînement' }), el('p', { textContent: 'Hors classement, avec une nouvelle partie à chaque fois.' }), el('div', { id: 'lab' }, ...list), btn('Fermer', close, 'link'));
}

/* ---------- Démarrage ---------- */
$('play').onclick = () => start();
$('guide').onclick = () => {
  if (!run || run.on) return;
  sheet(el('h2', { textContent: run.g.name }), guide(run.g), btn('Compris', close));
};
$('pause').onclick = () => run?.on ? pause() : quit();
$('pause').addEventListener('pointerup', () => { if (run?.on) pause(); });   // un deuxième doigt ne produit pas de clic
$('sound').onclick = () => { S.muted = Snd.muted = !S.muted; persist(); if (S.muted) Snd.sleep(); else { Snd.ensure(); Snd.good(); } home(); };
$('dayPrev').onclick = () => { boardDay = numDay(dayNum(boardDay) - 1); board(); };
$('dayNext').onclick = () => { boardDay = numDay(dayNum(boardDay) + 1); board(); };
$('ranksBtn').onclick = () => { ranks.showModal(); retour(); board(); };
$('podium').onclick = () => { vue = 'saison'; ranks.showModal(); retour(); board(); };
$('wins').onclick = () => { boardDay = numDay(dayNum(day) - 1); board(); };
$('ranksClose').onclick = () => ranks.close();
$('invite').onclick = () => share('Un nouveau mini-jeu chaque jour, le même pour tout le monde. Viens te mesurer à moi.', link());
$('notif').onclick = toggleBell; showBell();
$('rename').onclick = () => { ranks.close(); welcome(); };
$('moue').onclick = () => { ranks.close(); S.name ? choisir(() => { close(); home(); }) : welcome(); };
ranks.addEventListener('click', e => { if (e.target === ranks) ranks.close(); });
ranks.addEventListener('close', () => { boardDay = day; vue = 'jour'; board(); retour(); });
$('modeDay').onclick = () => { vue = 'jour'; board(); };
$('modeSeason').onclick = $('race').onclick = () => { vue = 'saison'; board(); ranks.scrollTop = 0; };
$('aide').onclick = aide;
$('modeAll').onclick = () => { vue = 'records'; board(); };
$('fbBtn').onclick = () => $('fbBtn').classList.contains('new') ? ideas(game) : feedback(game);
$('trainBtn').onclick = training;
addEventListener('resize', () => { if (run) resize(); });
addEventListener('online', () => { run ? sync() : board(); });
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden) { if (run?.on) pause(); Snd.sleep(); } else if (!run) home(); else run.fige = false; });   // en arrière-plan, le téléphone peut vider le canvas
cv.addEventListener('contextrestored', () => { if (run) run.fige = false; });
const route = () => { if (location.hash === '#labo') { history.replaceState(history.state, '', location.pathname); training(); } };
addEventListener('hashchange', route);
// Partie interrompue : l'essai compte, sauf si un autre onglet est justement en train de la jouer.
(async () => {
  if (!S.open) return;
  if ((await navigator.locks?.query())?.held.some(l => l.name === 'sansrancune-partie')) return;
  if (S.open && S.open.tab !== TAB) { record(S, { ...S.open, time: Math.max(1, S.open.time) }); persist(); if (!run) home(); }
})();
// Un autre onglet a écrit : on reprend sa version, sans perdre la partie en cours ici.
addEventListener('storage', e => { if (e.key !== 'sansrancune.v1') return; const o = S.open; Object.assign(S, load()); if (run?.on && !run.done && !run.lab) S.open = o; if (!run && !dlg.open) home(); });
home(); route(); news(); if (!S.name && !dlg.open) welcome(); retour(); requestAnimationFrame(frame);
if ('serviceWorker' in navigator) {
  // Nouvelle version installée : recharger, sinon anciens et nouveaux modules se mélangent. Jamais en pleine partie.
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { stale = true; if (!run && !dlg.open) location.reload(); });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// Banc d'essai (test/) : piloter une partie sans attendre le temps réel.
window.__orbis = { S, GAMES, start, begin, get run() { return run; }, step(s) { for (let i = 0; i < s * 60 && run && !run.done; i++) advance(run, 1 / 60); if (run) render(run); } };
