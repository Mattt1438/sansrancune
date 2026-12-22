// Joueur de Grand lavage : il va à la tache la plus rentable, à la vitesse que demande la matière. `joue(o)` fabrique tous les niveaux.
const yDoigt = y => y < 470 ? y + 70 : y < 610 ? (y + 610) / 2 : y;   // inverse de yJet : l'eau tape au-dessus du doigt
const rng = a => { const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; r.range = (b, c) => b + (c - b) * r(); return r; };
const CX = 200, CY = 304, C = 8, GW = 42, GH = 46, N = GW * GH, X = i => (i % GW - GW / 2 + 0.5) * C + CX, Y = i => (Math.floor(i / GW) - GH / 2 + 0.5) * C + CY;
// v : vitesse du doigt (px/s) sur la poussière, lent : sur la boue, err : imprécision, souffle : pression où il relâche (-1 jamais), savon : seconde où il comprend le savon (0 jamais), chat/limace : s'en occupe (limace 0 : seulement si elle bloque la cloche), fin : 90, 100, 'choix' ou une fonction (g) => 90 | 100 décidée à l'arrivée de l'engin
export function joue({ v = 520, lent = 150, err = 7, souffle = 0.27, savon = 1, chat = 1, limace = 1, agite = 0, fin = 'choix', pause = 0.12, taux = 135, seed = 1 } = {}) {
  const r = rng(seed);
  return (game, t, act, m) => {
    const g = game.g, k = g.v, { BELL, SAVON } = game, dt = 0.05; if (g.over) return;
    m.vu ||= new Float32Array(N).fill(-9);
    m.wait = (m.wait || 0) - dt;
    const pose = (x, y) => { m.x = x; m.y = y; if (m.on) act.move(x, yDoigt(y)); else { act.down(x, yDoigt(y)); m.on = 1; } }, leve = s => { if (m.on) act.up(m.x || 200, yDoigt(m.y || 300)); m.on = 0; m.wait = s; m.but = -1; };
    if (m.wait > 0) return;
    if (g.ph !== 'lave') { if (souffle >= 0) leve(0.05); return; }
    if (m.k !== g.k) { m.k = g.k; m.but = -1; m.dec = 0; if (souffle >= 0) return leve(pause); }
    if (souffle >= 0 && m.on && g.p < souffle) return leve(0.62);
    const p = game.pct();
    if (typeof fin === 'function' && m.arr !== g.k) { m.arr = g.k; m.vues = k.pierres.filter(b => !b.sous).length; m.prime0 = game.prime(); }
    const lim = k.lim.find(l => l.st === 1 && l.t > 0.35);
    if (p >= 0.9 && fin !== 100 && !lim) {
      if (m.regle !== g.k && typeof fin === 'function') { m.regle = g.k; m.fin = fin(g, k, m); } let livre = fin === 90 || m.sur === g.k || m.fin === 90;
      if (!livre && fin === 'choix' && (m.dec -= dt) <= 0) {                                              // fignoler vaut-il le temps que ça prend ?
        m.dec = 0.6; let gr = 0, or = 0, c = 0, n = 0; for (const q of k.ty) { n += q === 1 ? 0.012 : q === 2 ? 0.056 : 0; if (q === 3) gr = 1; }
        for (const b of k.pierres) if (!b.mort && k.ty.some((q, i) => q === 4 && k.qui[i] === k.pierres.indexOf(b) + 1)) { c++; if (b.tresor) or = 300; }   // il ignore ce que la boue cache encore
        const s = c * 1.25 + n + gr * 0.4 + (k.colle && !k.colle.fin ? 0.7 : 0), fo = k.or ? 2 : 1;
        livre = game.prime(k, k.age + s) + fo * ((1 - p) * 300 + or) < (g.left < 9 ? taux * 0.4 : taux) * fo * s || s > g.left + 0.3;   // à la toute fin, l'engin suivant ne sera pas livré
      }
      if (livre) { m.sur = g.k; if (m.on && m.y < 520) leve(0); m.wait = 0; pose(BELL[0] + r.range(-err, err), BELL[1]); return; }
    }
    // Savon : quand la graisse est tout ce qui reste d'important, ou qu'elle est sous la main.
    let gras = 0; const sait = savon && t >= savon; if (sait) for (let i = 0; i < N; i++) if (k.ty[i] === 3) gras++;
    if (sait && gras && g.savon <= 0.1 && (gras > k.left * 0.35 || p > 0.7)) { if (m.on) leve(0); m.wait = 0; return pose(SAVON[0] + r.range(-err, err), SAVON[1]); }
    if (limace > 0 || limace === 0 && p >= 0.9 && fin !== 100) { const l = lim; if (l) { if (m.on && Math.hypot(m.x - l.x - CX, m.y - l.y - CY) > 60) leve(0); m.wait = 0; m.but = -1; return pose(l.x + CX + r.range(-err, err), l.y + CY + r.range(-err, err)); } }
    // Cellule visée : proche, entourée de crasse, loin du chat.
    const x0 = m.x ?? 200, y0 = m.y ?? 300, c = k.chat, dort = c.st === 'dort' || c.st === 'alerte';
    const bon = i => { const q = k.ty[i]; return q && t - m.vu[i] > 0.3 && !(sait && q === 3 && g.savon <= 0); };
    if (!(m.but >= 0 && bon(m.but))) {
      let best = 1e9; m.but = -1;
      for (let i = 0; i < N; i++) if (bon(i)) { let n = 0; for (const q of [-GW * 2, GW * 2, -2, 2, -GW - 1, GW + 1, GW - 1, 1 - GW]) if (bon(i + q)) n++; const d = Math.hypot(X(i) - x0, Y(i) - y0) + (8 - n) * 5 + (k.ty[i] === 4 || k.ty[i] === 5 ? 130 : k.ty[i] === 2 ? 30 : 0) - (k.ty[i] === 3 ? 60 : 0) + r() * err; if (d < best) { best = d; m.but = i; } }
      if (m.but < 0) return leve(0.1);
      m.dx = r.range(-err, err); m.dy = r.range(-err, err);
      if (m.on && Math.hypot(X(m.but) - x0, Y(m.but) - y0) > 95 && souffle >= 0) return leve(pause);
      if (!m.on) { m.x = undefined; }
    }
    const T = k.ty[m.but], bloc = T === 4 ? k.pierres[k.qui[m.but] - 1] : null, co = k.colle;
    let bx = (bloc ? bloc.x + CX : X(m.but)) + m.dx, by = (bloc ? bloc.y + CY : Y(m.but)) + m.dy;
    if (T === 5) { bx = co.x + CX + co.s * co.w * (co.u - 0.5) + m.dx * 0.7; by = co.y + CY + m.dy * 0.7; }
    if (chat && dort) { const a = Math.atan2(by - c.y - CY, bx - c.x - CX), d = Math.hypot(by - c.y - CY, bx - c.x - CX), mi = 45 + (err > 12 ? -err * 0.7 : 0); if (d < mi) { bx = c.x + CX + Math.cos(a) * mi; by = c.y + CY + Math.sin(a) * mi; } }
    if (m.x === undefined) return pose(bx, by);
    const d = Math.hypot(bx - x0, by - y0), vit = ((T === 2 || T > 3) && d < 60 ? T === 2 ? lent : Math.max(lent, 200) : v) * dt; let nx = bx, ny = by; if (d > vit) { nx = x0 + (bx - x0) / d * vit; ny = y0 + (by - y0) / d * vit; }
    if (chat && dort) { const u = nx - c.x - CX, w = ny - c.y - CY, e = Math.hypot(u, w), mi = 44 - (err > 12 ? err * 0.7 : 0); if (e < mi) { nx = c.x + CX + u / e * mi; ny = c.y + CY + w / e * mi; } }
    if (d < 4) { m.reste = (m.reste || 0) + dt; if (m.reste > 1.2) { m.dx = r.range(-err, err) * 0.6; m.dy = r.range(-err, err) * 0.6; m.reste = 0; } } else m.reste = 0;
    if (agite) { nx += Math.sin(t * 13) * agite; ny += Math.cos(t * 9) * agite; pose(nx, ny); m.x = nx - Math.sin(t * 13) * agite; m.y = ny - Math.cos(t * 9) * agite; return; }
    pose(nx, ny);
    const ma = k.ty[m.but]; if (d >= 12 || m.vieux !== m.but) m.tient = 0; m.vieux = m.but;
    if (d < 12 && ma > 1 && (m.tient += dt) >= [0, 0, 0.2, 0.1, 1.4, 1.4][ma]) { m.tient = 0; for (let i = 0; i < N; i++) if (k.ty[i] === ma && Math.hypot(X(i) - nx, Y(i) - ny) < (ma > 3 ? 30 : 15)) m.vu[i] = t; }
    for (let i = 0; i < N; i++) if (k.ty[i] === 1 && Math.hypot(X(i) - nx, Y(i) - ny) < 24) m.vu[i] = t;   // il sait par où il vient de passer et regarde déjà plus loin
  };
}
export default joue();
