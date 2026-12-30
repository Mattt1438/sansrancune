// Notifications Web Push sans dépendance : contenu chiffré (RFC 8291) et expéditeur signé (RFC 8292).
import { GRIMACES } from '../public/grimaces.js';
const C = crypto.subtle, te = new TextEncoder(), P256 = { name: 'ECDH', namedCurve: 'P-256' };
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...a) => Uint8Array.from(a.flatMap(x => [...new Uint8Array(x)]));
const hkdf = async (salt, key, info, n) => C.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await C.importKey('raw', key, 'HKDF', false, ['deriveBits']), n * 8);

export async function encrypt(sub, text, eph, salt = crypto.getRandomValues(new Uint8Array(16))) {
  eph ||= await C.generateKey(P256, true, ['deriveBits']);
  const ua = raw(sub.p256dh), as = await C.exportKey('raw', eph.publicKey);
  const secret = await C.deriveBits({ name: 'ECDH', public: await C.importKey('raw', ua, P256, false, []) }, eph.privateKey, 256);
  const ikm = await hkdf(raw(sub.auth), secret, cat(te.encode('WebPush: info\0'), ua, as), 32);
  const key = await C.importKey('raw', await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  return cat(salt, [0, 0, 16, 0, 65], as, await C.encrypt({ name: 'AES-GCM', iv }, key, cat(te.encode(text), [2])));
}
const jwk = env => JSON.parse(env.VAPID);   // secret du Worker, jamais dans le dépôt
export const publicKey = env => b64(cat([4], raw(jwk(env).x), raw(jwk(env).y)));
async function vapid(env, aud, sub) {
  const part = o => b64(te.encode(JSON.stringify(o))), data = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud, sub, exp: Math.floor(Date.now() / 1000) + 43200 })}`;
  const { kty, crv, x, y, d } = jwk(env), key = await C.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${data}.${b64(await C.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(data)))}, k=${publicKey(env)}`;
}
// Seuls les services de notification des navigateurs : sinon n'importe qui ferait appeler n'importe quelle adresse au Worker.
export const allowed = u => { try { const { protocol, host } = new URL(u); return protocol === 'https:' && /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(host); } catch (e) { return false; } };

// list : [{ endpoint, p256dh, auth, msg: { title, body, tag } }]
export async function send(env, list) {
  const signed = {}, dead = [];   // urgency high : en « normal », Android peut retarder l'envoi quand le téléphone dort
  await Promise.all(list.map(async s => {
    try {
      const aud = new URL(s.endpoint).origin;
      const res = await fetch(s.endpoint, { method: 'POST', body: await encrypt(s, JSON.stringify(s.msg)), headers: { authorization: await (signed[aud] ||= vapid(env, aud, env.SITE)), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '14400', urgency: 'high' } });
      if (res.status === 404 || res.status === 410) dead.push(s.endpoint); else if (!res.ok) console.error('push', aud, res.status, (await res.text()).slice(0, 200));
    } catch (e) { console.error('push', e); }
  }));
  if (dead.length) await env.DB.batch(dead.map(e => env.DB.prepare('DELETE FROM subs WHERE endpoint = ?').bind(e)));
}
const nf = n => n.toLocaleString('fr-FR');
// Jour (AAAAMMJJ) et heure chez le joueur.
export function local(tz, at = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(at).map(x => [x.type, x.value]));
  return { day: +(p.year + p.month + p.day), hour: +p.hour };
}
// `me` vient de passer de `old` à `best` : prévenir ceux qu'il double, si c'est encore ce jour-là chez eux.
// `proie` : le meneur détrôné. Ce qu'il reçoit n'est pas encore choisi, donc la notification garde la surprise.
export async function beaten(env, me, { name, grimace }, { day, game, old, best, proie }) {
  const { results } = await env.DB.prepare(`SELECT u.endpoint, u.p256dh, u.auth, u.tz, s.best, s.player FROM scores s JOIN subs u ON u.player = s.player
    WHERE s.day = ? AND s.game = ? AND s.player <> ? AND s.best >= ? AND s.best < ? ORDER BY s.best DESC LIMIT 40`).bind(day, game, me, old, best).all();
  await send(env, results.filter(r => local(r.tz).day === day).map(r => ({ ...r, msg: r.player === proie ? { title: `${name} te détrône 👑`, body: `Viens voir ce qui t’attend… ${nf(best)} contre ${nf(r.best)} pour toi.`, tag: 'score' } : { title: `${name} t’a dépassé ${GRIMACES[grimace]?.[1] || ''}`.trim(), body: `${nf(best)} contre ${nf(r.best)} pour toi. Sans rancune ?`, tag: 'score' } })));
}
// Chaque heure : ceux chez qui il est 18 h passées et qui n'ont pas joué. Une seule fois par jour.
// ponytail: 40 envois par passage (limite de l'offre gratuite : 50 appels), trois passages par soir ; file d'attente au-delà de 120 abonnés par fuseau.
export async function remind(env, at = new Date()) {
  const { results } = await env.DB.prepare('SELECT * FROM subs').all();
  const due = results.map(s => ({ ...s, ...local(s.tz, at) })).filter(s => s.hour >= 18 && s.hour <= 20 && s.reminded !== s.day);
  if (!due.length) return 0;
  const rows = (await env.DB.prepare('SELECT s.day, s.player, s.best, p.name FROM scores s JOIN players p ON p.id = s.player WHERE s.day >= ? ORDER BY s.best DESC').bind(Math.min(...due.map(s => s.day))).all()).results;
  const list = due.filter(s => !rows.some(r => r.player === s.player && r.day === s.day)).slice(0, 40).map(s => {
    const [top, second] = rows.filter(r => r.day === s.day);
    return { ...s, msg: { title: 'Le jeu du jour t’attend', body: top && second?.best === top.best ? `Égalité en tête à ${nf(top.best)}. À toi de jouer !` : top ? `${top.name} mène avec ${nf(top.best)}. Tu laisses passer ça ?` : 'Personne n’a encore joué. À toi l’honneur.', tag: 'jour' } };
  });
  if (!list.length) return 0;
  await env.DB.batch(list.map(s => env.DB.prepare('UPDATE subs SET reminded = ? WHERE endpoint = ?').bind(s.day, s.endpoint)));
  await send(env, list); return list.length;
}
