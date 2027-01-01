// Incrémenter VERSION à chaque déploiement, sinon les téléphones installés gardent l'ancien cache.
const VERSION = 'sansrancune-38';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'aide.js', 'core.js', 'perso.js', 'store.js', 'badges.js', 'saisons.js', 'points.js', 'grimaces.js', 'narguer.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'games/index.js', ...['lancer', 'essaim', 'trounoir', 'carrousel', 'tremplin', 'golf', 'rover', 'goupilles', 'passerelle', 'tour', 'boulons', 'bouchon',
    'penalty', 'sumo', 'alunissage', 'rempart', 'cascade', 'boule', 'fioles', 'triplette', 'curling',
    'arc', 'fronde', 'lavage', 'peinture', 'echeveau', 'soute', 'aiguillage', 'fusion', 'balance',
    'demolition', 'chamboule', 'bowling', 'slalom', 'hockey', 'basket', 'grandprix',
    'peche', 'moitie', 'foule', 'fanfare', 'dalles', 'tourneboule', 'evasion'].map(g => `games/${g}.js`)];

const FONTS = 'https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Unbounded:wght@600;700;800&display=swap';

// Polices de marque : au mieux, sans jamais bloquer l'installation. On ne garde que l'alphabet latin.
async function fonts(c) {
  const res = await fetch(FONTS), css = await res.clone().text(); await c.put(FONTS, res);
  const urls = [...css.matchAll(/\/\* latin(?:-ext)? \*\/[^}]*?url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g)].map(m => m[1]);
  await Promise.all([...new Set(urls)].map(u => c.add(u)));
}
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => Promise.all([fonts(c).catch(() => {}), c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));

// Notifications : « X t'a dépassé » et rappel du soir. Le texte vient de worker/push.js.
self.addEventListener('push', e => { const { title, body, tag } = e.data.json(); e.waitUntil(self.registration.showNotification(title, { body, tag, renotify: true, icon: 'icon-192.png', lang: 'fr' })); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs[0] ? cs[0].focus() : self.clients.openWindow('./'))); });

// Fichiers du jeu : cache d'abord. Polices : mises en cache au premier chargement. API : toujours le réseau.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url), own = url.origin === location.origin;
  if (req.method !== 'GET' || (own && url.pathname.startsWith('/api/'))) return;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!own && !font) return;
  e.respondWith(caches.match(req, { ignoreSearch: own }).then(hit => hit || fetch(req).then(res => {
    if (font && res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});
