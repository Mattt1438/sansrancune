// Banc d'essai visuel, sans dépendance : joue une partie avec un robot dans Chrome sans fenêtre et prend des captures.
//   node test/voir.mjs <jeu> [--at 0,3,10,30] [--day 20261221] [--out dossier] [--size 390x844] [--bot autre.mjs]
// Robot : test/bots/<jeu>.mjs, `export default (game, t, act, mem) => {}`, appelé 20 fois par seconde simulée.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';
const id = process.argv[2], opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const at = opt('at', '0,3,10,25').split(',').map(Number), day = +opt('day', 20261221), out = opt('out', join(tmpdir(), 'orbis-voir')), [w, h] = opt('size', '390x844').split('x').map(Number);
const root = join(import.meta.dirname, '..'), bot = opt('bot', `${id}.mjs`);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => {
  if (id === 'demarrage' && q.url.startsWith('/api/board/')) {
    const race = ['Alex', 'Sam', 'Simon', 'Test'].map((name, i) => ({ name, rang: i + 1, n: 42 - i * 4, me: i === 3 }));
    r.writeHead(200, { 'content-type': 'application/json' });
    return r.end(JSON.stringify({ rows: [], race, wins: [], votes: 0 }));
  }
  const p = normalize(decodeURIComponent(q.url.split('?')[0])), f = p.startsWith('/test/') ? join(root, p) : join(root, 'public', p === '/' ? 'index.html' : p);
  try { const b = await readFile(f); r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise(r => srv.once('listening', r));
const chrome = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
const prof = await mkdtemp(join(tmpdir(), 'orbis-chrome-')), errors = [];
const ch = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let code = 0;
try {
  const ws0 = await new Promise((ok, ko) => { let s = ''; const to = setTimeout(() => ko(new Error('Chrome ne démarre pas')), 15000); ch.stderr.on('data', d => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) { clearTimeout(to); ok(m[0]); } }); });
  const page = (await (await fetch(`http://127.0.0.1:${new URL(ws0).port}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(); let n = 0;
  await new Promise(r => { ws.onopen = r; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const [ok, ko] = wait.get(m.id); wait.delete(m.id); m.error ? ko(new Error(m.error.message)) : ok(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || '')); };
  const cdp = (method, params = {}) => new Promise((ok, ko) => { wait.set(++n, [ok, ko]); ws.send(JSON.stringify({ id: n, method, params })); });
  const run = async f => { const r = await cdp('Runtime.evaluate', { expression: f, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await cdp('Runtime.enable'); if (id !== 'demarrage') await cdp('Log.enable'); await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.vibrate = () => true; window.__bench = true' });   // bloqué par Chrome sans vrai toucher
  if (id === 'demarrage') {
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('sansrancune.v1', JSON.stringify({ name: 'Test', news: 9999, sentName: 'Test' }))` });
  }
  await cdp('Page.navigate', { url: `http://localhost:${srv.address().port}/` });
  for (let i = 0; i < 100 && !(await run('!!window.__orbis').catch(() => 0)); i++) await new Promise(r => setTimeout(r, 100));
  await mkdir(out, { recursive: true });
  await run('document.fonts.ready.then(() => 1)');
  const shot = async name => { const r = await cdp('Page.captureScreenshot', { format: 'png' }), f = join(out, name + '.png'); await writeFile(f, Buffer.from(r.data, 'base64')); console.log(f); };
  if (id === 'demarrage') {
    if (!await run('!!window.__orbis')) throw new Error('Initialisation de l’application bloquée');
    for (let i = 0; i < 50 && await run("document.querySelector('#podium').hidden"); i++) await new Promise(r => setTimeout(r, 100));
    const summary = await run("document.querySelector('#podium').innerText");
    if (!summary.includes('Alex') || !summary.includes('4ᵉ · 30 pts') || !summary.includes('12 points')) throw new Error('Podium incomplet ' + summary);
    if (process.argv.includes('--out')) await shot('podium');
    const point = await run(`(() => {
      const { x, y, width, height } = document.querySelector('#play').getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    })()`);
    await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const started = "!!window.__orbis.run?.game && !document.querySelector('#stage').hidden && document.querySelector('#home').hidden";
    for (let i = 0; i < 50 && !await run(started); i++) await new Promise(r => setTimeout(r, 100));
    if (!await run(started)) throw new Error('Le bouton Jouer ne lance pas la partie');
    // Du jeu au résultat : une valeur vide passée à la fenêtre s'y affiche en toutes lettres (« null »).
    const finir = async (cas, badge) => {
      await run("if (!__orbis.run.on) __orbis.begin(); document.querySelector('#pause').click(); [...document.querySelectorAll('#dlg button')].find(b => b.textContent === 'Abandonner').click()");
      const vu = await run("({ texte: document.querySelector('#dlg').innerText, badge: !!document.querySelector('#dlg .newBadges') })");
      if (!vu.texte.includes('Rejouer') || vu.badge !== badge || /null|undefined|NaN|\[object/.test(vu.texte)) throw new Error(`Résultat incorrect, ${cas} (badge : ${vu.badge})\n${vu.texte}`);
      if (process.argv.includes('--out')) await shot('resultat ' + cas);
    };
    await finir('premier essai', true);
    // La fermeture de la fenêtre est signalée après coup : sans l'attendre, elle viserait la partie suivante, déjà finie.
    const relancer = action => run(`(async () => { const ferme = new Promise(ok => document.querySelector('#dlg').addEventListener('close', ok, { once: true })); await ${action}; await ferme; while (!__orbis.run?.game) await new Promise(ok => setTimeout(ok, 20)); })()`);
    await relancer("[...document.querySelectorAll('#dlg button')].find(b => b.textContent === 'Rejouer').click()"); await finir('essai sans badge', false);
    await relancer('__orbis.start(undefined, undefined, true)'); await finir('entraînement', false);
  }
  else if (id === 'accueil') { await new Promise(r => setTimeout(r, 800)); await shot('accueil'); }
  else {
    // La boucle réelle est figée (paused) : seul le robot fait avancer le temps, donc le résultat est reproductible.
    await run(`(async () => { const O = __orbis; await O.start(O.GAMES[${JSON.stringify(id)}], ${day}, true); if (!O.run) throw new Error('jeu non chargé'); const b = await import('/test/bots/${bot}').catch(() => null);
      document.getElementById('ready').style.transition = 'none'; await new Promise(r => setTimeout(r, 60));   // laisse passer la fermeture de la fenêtre d'accueil, qui relance la boucle
      window.B = { t: 0, sim: 0, dr: 0, k: 0, mem: {}, bot: b?.default }; O.run.paused = true; O.step(0); })()`);
    for (const s of at.sort((a, b) => a - b)) {
      if (s > 0) await run(`(async () => { const O = __orbis, r = O.run; if (!r || r.done) return; if (!r.on) O.begin();
        const act = { down: (x, y) => r.game.down?.(x, y), move: (x, y) => r.game.move?.(x, y), up: (x, y) => r.game.up?.(x, y) };
        while (B.t < ${s} && !r.done) { if (!r.over) B.bot?.(r.game, B.t, act, B.mem); let t0 = performance.now(); O.step(0.05); B.sim += performance.now() - t0; B.k++; B.t += 0.05; } })()`);
      await new Promise(r => setTimeout(r, 80)); await shot(`${id}-${String(s).padStart(3, '0')}s`);
      if (await run('__orbis.run?.done')) { await new Promise(r => setTimeout(r, 900)); await shot(`${id}-fin`); break; }
    }
    console.log(await run(`JSON.stringify({ score: __orbis.run.score, duree: +__orbis.run.time.toFixed(1), fini: !!__orbis.run.done, robot: !!B.bot, msParPas50ms: +(B.sim / Math.max(1, B.k)).toFixed(2) })`));
  }
} catch (e) { errors.push(e.stack); }
ch.kill(); srv.close(); await new Promise(r => setTimeout(r, 200)); await rm(prof, { recursive: true, force: true }).catch(() => {});
if (errors.length) { console.error('ERREURS\n' + [...new Set(errors)].join('\n')); code = 1; }
process.exit(code);
