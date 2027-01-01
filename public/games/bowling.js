import { TAU, clamp, lerp, ease, label } from '../core.js';
import { octave } from '../perso.js';

export const FOUL = 590, HEAD = 310;
const CENTER = 200, BALL = 16, PIN = 12, HALF = 145, FRAMES = 5, LIMIT = 46;
const INK = '#10282e', BRASS = '#cb9654', IVORY = '#fff2d2';
const DECK = 205, LINE = FOUL + 11;
const MAPLE = ['#edb573', '#f4c486', '#e8a668', '#f0bb7f', '#eab178', '#f6c88c'];
const OCTAVE_Y = 394, OCTAVE_R = 20, BUCKET_Y = 470, BUCKET_R = 15, CORAL = '#ec7359';
const LENGTH = FOUL - HEAD;

// Réglages de la force : dosée, elle donne la pleine précision. Au-delà, les quilles volent sans s'entraîner.
const SOFT = 0.5, IDEAL = 0.72;
const REACH = [HEAD + 12, 405, 425, 440, 425];   // jusqu'où va le pointillé, manche par manche
// Octave, manche par manche : vitesse de ses trajets et durée de ses arrêts. null : il regarde depuis le bord.
const RIDES = [null, { v: [80, 150], stop: [0.35, 0.8] }, null, { v: [150, 290], stop: [0.3, 0.7] }, { v: [110, 230], stop: [0.3, 0.8] }];
const BUCKETS = [false, false, true, false, true];
export const speedOf = length => lerp(300, 615, clamp((length - 22) / 190, 0, 1));
const STEADY = 0.035;   // un doigt qui tremble lance quand même droit
const powerOf = speed => clamp((speed - 300) / 315, 0, 1);
const excess = power => clamp((power - IDEAL) / (1 - IDEAL), 0, 1);

const scale = y => lerp(0.67, 1, clamp((y - 230) / (FOUL - 230), 0, 1));
export const screenX = (x, y) => CENTER + (x - CENTER) * scale(y);
// Le trajet de la boule : tout droit vers la cible, plus un ventre `bend` au milieu si le doigt a tracé une courbe.
export const route = ({ slope, bend }, s) => s < LENGTH ? CENTER + slope * s + 4 * bend * s / LENGTH * (1 - s / LENGTH)
  : CENTER + slope * s - 4 * bend * (s / LENGTH - 1);
const disk = (c, x, y, rx, ry, color) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
};

export function create(env) {
  const { rng, pal, view, fx, snd } = env;
  // Le premier triangle est centré. Les suivants changent de côté, puis se mettent en biais.
  const side = rng.pick([-1, 1]), far = (a, b) => rng.pick([-1, 1]) * rng.range(a, b);
  const decks = [0, side * rng.range(26, 46), -side * rng.range(20, 49), far(34, 50), far(15, 50)]
    .map((offset, frame) => {
      const angle = frame < 2 ? 0 : rng.pick([-1, 1]) * (frame - 1) * 0.11;
      const pins = [];
      for (let row = 0; row < 4; row++) for (let col = 0; col <= row; col++) {
        const x = (col - row / 2) * 25, y = -row * 22;
        pins.push({ x: CENTER + offset + x * Math.cos(angle) - y * Math.sin(angle), y: HEAD + x * Math.sin(angle) + y * Math.cos(angle) });
      }
      return pins;
    });
  // Le tir droit croise Octave en `line`. Il passe d'un côté à l'autre, feinte du même côté ou se plante au milieu. Tiré d'avance, donc pareil pour tous.
  const rides = decks.map((pins, frame) => {
    const ride = RIDES[frame], off = pins[0].x - CENTER, line = CENTER + off * (FOUL - OCTAVE_Y) / LENGTH;
    const out = CENTER + (Math.sign(off) || side) * (HALF + 28);
    if (!ride) return { out, legs: [] };
    const legs = [];
    let from = out, way = Math.sign(out - CENTER);
    for (let at = -rng.range(0, 0.5); at < LIMIT + 4;) {
      const mood = legs.length ? rng.range(0, 1) : 1, park = mood < 0.2;
      if (mood > 0.4) way = -way;
      const to = clamp(line + (park ? rng.range(-10, 10) : way * rng.range(44, 112)), CENTER - 112, CENTER + 112);
      const stop = rng.range(...ride.stop), dur = Math.max(0.4, Math.abs(to - from) / rng.range(...ride.v));
      legs.push({ at, stop, dur, from, to });
      at += stop + dur;
      from = to;
    }
    return { out, legs };
  });
  const buckets = decks.map((pins, frame) => BUCKETS[frame] ? { x: CENTER + (pins[0].x - CENTER) * (FOUL - BUCKET_Y) / LENGTH + rng.range(-7, 7), y: BUCKET_Y } : null);
  const g = { frame: 0, roll: 0, time: 0, wait: 0, score: 0, streak: 0, phase: 'ready', aim: null, ball: null, pins: [], results: [], call: '', frameStart: 0 };

  function rack() {
    g.pins = decks[g.frame].map(p => ({ ...p, homeX: p.x, homeY: p.y, vx: 0, vy: 0, fall: 0, fallen: false }));
  }
  rack();

  // Où est Octave à un moment donné. `next` : sa prochaine étape, montrée sur la piste avant qu'il parte.
  function octaveAt(time) {
    const { out, legs } = rides[g.frame], since = time - g.frameStart;
    const leg = legs.findLast(l => l.at <= since);
    if (!leg) return { x: out, next: null, go: 0 };
    const u = clamp((since - leg.at - leg.stop) / leg.dur, 0, 1);
    return { x: lerp(leg.from, leg.to, u * u * (3 - 2 * u)), next: leg.to, way: Math.sign(leg.to - leg.from), go: u };
  }

  // Ce que la boule va toucher en chemin : 'seau', 'octave' ou ''. Sert aux robots et aux tests : à l'écran, c'est au joueur de juger.
  function danger(throwing) {
    const bucket = buckets[g.frame];
    for (let s = 0; s < FOUL - OCTAVE_Y + 40; s += 4) {
      const x = route(throwing, s), y = FOUL - s;
      if (Math.abs(x - CENTER) > HALF - BALL) return 'goulotte';
      if (bucket && Math.hypot(x - bucket.x, y - bucket.y) < BALL + BUCKET_R) return 'seau';
      if (rides[g.frame].legs.length && Math.hypot(x - octaveAt(g.time + s / throwing.speed).x, y - OCTAVE_Y) < BALL + OCTAVE_R) return 'octave';
    }
    return '';
  }

  // Un glissé court suffit. La longueur donne la vitesse, l'arrivée donne la direction, et la boule suit la courbe tracée.
  function shot(x, y) {
    const { aim } = g, dx = x - aim.x, dy = aim.y - y;
    let area = 0;   // entre le tracé et la ligne droite : plus fiable que le seul point le plus écarté
    const gap = p => p.x - aim.x - dx * (aim.y - p.y) / Math.max(dy, 1);
    for (let i = 1; i < aim.path.length; i++) {
      const a = aim.path[i - 1], b = aim.path[i];
      area += (gap(a) + gap(b)) / 2 * (a.y - b.y);
    }
    const curve = 1.5 * area / Math.max(dy, 40) ** 2;
    return {
      slope: clamp(dx / Math.max(dy, 40), -0.85, 0.85),
      bend: Math.sign(curve) * clamp((Math.abs(curve) - STEADY) * LENGTH, 0, 75),
      speed: speedOf(dy),
    };
  }
  function down(x, y) {
    if (g.phase === 'ready' && Math.abs(x - CENTER) <= 105 && Math.abs(y - FOUL) <= 95) g.aim = { x, y, toX: x, toY: y, path: [{ x, y }] };
  }
  function move(x, y) {
    const { aim } = g;
    if (!aim) return;
    const dx = x - aim.toX, rise = aim.toY - y, done = aim.y - aim.toY;
    // Glisser de côté au bout du tracé fait pivoter toute la visée, sans la tordre. Redescendre efface.
    if (Math.abs(rise) < Math.abs(dx) * 0.35 && done > 1) for (const p of aim.path) p.x += dx * clamp((aim.y - p.y) / done, 0, 1);
    while (aim.path.length > 1 && aim.path.at(-1).y <= y) aim.path.pop();
    if (y < aim.y) aim.path.push({ x, y });
    aim.toX = x;
    aim.toY = y;
  }
  function up(x, y) {
    if (!g.aim) return;
    move(x, y);
    const throwing = shot(x, y), { slope, speed, bend } = throwing;
    const valid = g.aim.y - y >= 22;
    g.aim = null;
    if (!valid) return;
    const front = g.pins.reduce((a, b) => a.y > b.y ? a : b);
    const impact = route(throwing, FOUL - front.y);
    const aim = clamp(1 - Math.abs(Math.abs(impact - front.x) - 12) / 17, 0, 1);
    const power = powerOf(speed), over = excess(power);
    const precision = Math.round(200 * aim * clamp(power / SOFT, 0, 1) * (1 - over));
    g.ball = { x: CENTER, y: FOUL, vx: (slope + 4 * bend / LENGTH) * speed, vy: -speed, ax: -8 * bend * (speed / LENGTH) ** 2, spin: 0, gutter: false, precision, over };
    g.phase = 'rolling';
    g.wait = 0;
    snd.tap();
  }

  // La boule rebondit sur un obstacle et continue vers le fond, de travers.
  function bounce(b, x, y, push, slow) {
    const nx = (b.x - x) / Math.max(1, Math.hypot(b.x - x, b.y - y));
    b.vx = b.vx * 0.3 + (nx < 0 ? -1 : 1) * push * Math.max(0.55, Math.abs(nx));
    b.vy = -Math.abs(b.vy) * slow;
    b.ax = 0;
    b.precision = 0;
    fx.shake(4);
    env.vib(18);
  }

  function hit(a, b, radius, ball = false) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const gap = Math.hypot(dx, dy);
    if (gap >= radius || gap < 0.001) return;
    const nx = dx / gap, ny = dy / gap;
    const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (speed < 25) return;
    const kick = speed * (ball ? 0.82 : 0.55 * (1 - 0.6 * g.ball.over));
    a.vx -= kick * nx * (ball ? 0.21 : 1);
    a.vy -= kick * ny * (ball ? 0.21 : 1);
    b.vx += kick * nx;
    b.vy += kick * ny;
    b.x += nx * (radius - gap);
    b.y += ny * (radius - gap);
    if (b.fallen || (!ball && speed < 65)) return;
    b.fallen = true;
    const x = screenX(b.x, b.y);
    fx.burst(x, b.y - 9, ['#ffffff', pal.accent, '#ff7d78'], ball ? 12 : 5, { sp: 85, g: 135 });
    snd.pop(g.pins.filter(p => p.fallen).length * 2);
    if (ball) {
      snd.thud();
      fx.shake(3);
      env.vib(12);
    }
  }

  function finish() {
    g.phase = 'done';
    g.aim = null;
    snd.win();
    env.end(1.1);
  }

  function settle() {
    const fallen = g.pins.filter(p => p.fallen).length;
    const cleared = fallen === g.pins.length && fallen > 0;
    const strike = cleared && g.roll === 0, spare = cleared && g.roll === 1;
    if (strike) g.streak++;
    else if (!g.roll) g.streak = 0;
    const points = fallen * 10 + (strike ? 150 + g.ball.precision + 60 * (g.streak - 1) : spare ? 65 : 0);
    g.score += points;
    g.call = strike ? g.streak > 1 ? 'STRIKE ×' + g.streak : 'STRIKE !' : spare ? 'SPARE !' : fallen ? fallen + (fallen === 1 ? ' QUILLE' : ' QUILLES')
      : g.ball.bumpAt != null ? 'DÉVIÉ !' : g.ball.gutter ? 'GOULOTTE' : 'RATÉ';
    if (strike || spare) {
      snd.good();
      if (strike && g.streak > 1) snd.note(8 + g.streak * 2, { at: 0.2, d: 0.4 });
      fx.burst(CENTER, 255, [pal.accent, '#ffffff', '#ff7d78'], strike ? 42 : 24, { sp: 165, g: 180 });
      fx.ring(CENTER, 254, pal.accent, 22, 92, 0.6);
      env.vib(strike ? 30 : 18);
    } else if (!fallen) snd.bad();
    env.score(g.score);
    const result = g.results[g.frame] ||= { rolls: [] };
    result.rolls.push(fallen);
    result.mark = strike ? '×' : spare ? '/' : '';
    result.points = points;
    g.phase = 'result';
    g.wait = 0;
  }

  function next() {
    const { rolls, mark } = g.results[g.frame];
    g.ball = null;
    if (mark || rolls.length === 2) {
      if (g.frame === FRAMES - 1) { finish(); return; }
      g.frame++;
      g.frameStart = g.time;
      g.roll = 0;
      rack();
    } else {
      g.roll = 1;
      g.pins = g.pins.filter(p => !p.fallen).map(p => ({ ...p, x: p.homeX, y: p.homeY, vx: 0, vy: 0 }));
    }
    g.call = '';
    g.phase = 'ready';
  }

  function update(dt) {
    if (g.phase === 'done') return;
    g.time += dt;
    g.wait += dt;
    env.side(Math.max(0, Math.ceil(LIMIT - g.time)) + ' s', g.time > LIMIT - 8);
    if (g.phase === 'ready') {
      if (g.time >= LIMIT) finish();
      return;
    }
    if (g.phase === 'result') {
      if (g.wait >= 1.5) {
        if (g.time >= LIMIT) finish();
        else next();
      }
      return;
    }
    const b = g.ball;
    b.x += b.vx * dt + b.ax * dt * dt / 2;
    b.vx += b.ax * dt;
    b.y += b.vy * dt;
    if (b.y < HEAD) b.ax = 0;
    b.spin += Math.hypot(b.vx, b.vy) * dt / BALL;
    if (Math.abs(b.x - CENTER) > HALF - BALL) {
      b.x = CENTER + Math.sign(b.x - CENTER) * (HALF - 5);
      b.vx = b.ax = 0;
      b.gutter = true;
    }
    const bucket = buckets[g.frame];
    if (!b.gutter && bucket && !b.splash && Math.hypot(b.x - bucket.x, b.y - bucket.y) < BALL + BUCKET_R) {
      b.splash = true;
      b.bumpAt = bucket.hit = g.time;
      bounce(b, bucket.x, bucket.y, 210, 0.7);
      fx.burst(screenX(bucket.x, bucket.y), bucket.y - 24, ['#ffffff', '#9adbe0'], 20, { sp: 130, g: 260 });
      snd.thud(0.2);
    }
    const rider = octaveAt(g.time);
    if (!b.gutter && b.swatAt == null && rides[g.frame].legs.length && Math.hypot(b.x - rider.x, b.y - OCTAVE_Y) < BALL + OCTAVE_R) {
      b.swatAt = b.bumpAt = g.time;
      bounce(b, rider.x, OCTAVE_Y, 250, 0.84);
      fx.burst(screenX(rider.x, OCTAVE_Y), OCTAVE_Y - 24, [CORAL, IVORY], 18, { sp: 110, g: 160 });
      snd.thud(0.2);
    }
    if (!b.gutter) for (const p of g.pins) if (b.y >= 195) hit(b, p, BALL + PIN, true);
    for (let i = 0; i < g.pins.length; i++) {
      const p = g.pins[i];
      if (p.fallen) {
        p.fall = Math.min(1, p.fall + dt * 4.5);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      p.vx *= Math.exp(-5 * dt);
      p.vy *= Math.exp(-5 * dt);
      if (p.fallen) for (const q of g.pins) if (!q.fallen) hit(p, q, PIN * 2);
    }
    if (g.wait >= 2.05) settle();
  }

  function rect(c, x, y, w, h, radius, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fill();
  }

  function strip(c, lo, hi, top, bottom, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(screenX(lo, top), top);
    c.lineTo(screenX(hi, top), top);
    const deckJoint = top < 230 && bottom > 230, foulJoint = top < FOUL && bottom > FOUL;
    if (deckJoint) c.lineTo(screenX(hi, 230), 230);
    if (foulJoint) c.lineTo(hi, FOUL);
    c.lineTo(screenX(hi, bottom), bottom);
    c.lineTo(screenX(lo, bottom), bottom);
    if (foulJoint) c.lineTo(lo, FOUL);
    if (deckJoint) c.lineTo(screenX(lo, 230), 230);
    c.closePath();
    c.fill();
  }

  function alley(c) {
    c.fillStyle = pal.bg;
    c.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);

    // Panneaux du fond. Le portique et ses pieds encadrent la piste.
    c.fillStyle = '#1a4147';
    c.fillRect(view.x0, 175, view.x1 - view.x0, 150);
    c.fillStyle = '#163239';
    c.fillRect(view.x0, 308, view.x1 - view.x0, view.y1 - 308);
    c.fillStyle = '#245059';
    c.fillRect(view.x0, 206, view.x1 - view.x0, 3);
    for (const x of [30, 370]) {
      rect(c, x - 7, 217, 14, 63, 7, '#123239');
      rect(c, x - 3, 224, 6, 43, 3, '#4b7978');
    }

    rect(c, 60, 170, 280, 79, [22, 22, 4, 4], INK);
    rect(c, 99, 143, 9, 26, 3, INK);
    rect(c, 292, 143, 9, 26, 3, INK);
    rect(c, 68, 165, 264, 68, [18, 18, 4, 4], BRASS);
    rect(c, 74, 170, 252, 61, [14, 14, 2, 2], '#3d6a69');
    rect(c, 83, 184, 234, 50, [10, 10, 0, 0], '#0b2229');
    rect(c, 90, 189, 220, 48, [6, 6, 0, 0], '#264247');
    c.fillStyle = '#9eb0a2';
    c.fillRect(91, 191, 218, 2);

    strip(c, 20, 380, DECK, view.y1, INK);
    strip(c, 26, 374, DECK, view.y1, '#436765');
    strip(c, 32, 368, DECK, view.y1, '#203e42');
    strip(c, 40, 360, DECK, view.y1, '#142f36');
    strip(c, 49, 351, DECK, view.y1, BRASS);
    strip(c, 52, 348, DECK, LINE, '#d18e59');
    strip(c, 52, 348, LINE, view.y1, '#365e5f');
    strip(c, 56, 344, LINE + 4, view.y1, '#477270');

    for (let i = 0; i < 16; i++) {
      const left = 55 + i * 18.125;
      strip(c, left, left + 17.45, DECK, LINE, MAPLE[i % MAPLE.length]);
      // Des joints décalés et quelques traits fins animent le parquet sans gêner les repères.
      const seam = 325 + (i * 59) % 239;
      strip(c, left + 0.8, left + 17.1, seam, seam + 1.2, '#c78957');
      strip(c, left + 3, left + 3.65, 253 + (i * 41) % 170, 278 + (i * 41) % 170, '#f8ce99');
      strip(c, left + 12, left + 12.65, 398 + (i * 31) % 132, 439 + (i * 31) % 132, '#d9a16c');
    }
    strip(c, 54, 346, LINE - 3, LINE + 3, '#a55c47');
    strip(c, 54, 346, LINE - 3, LINE - 1, '#ffdcaa');

    for (let i = -3; i <= 3; i++) {
      const y = 440 + Math.abs(i) * 11, x = screenX(CENTER + i * 28, y);
      c.fillStyle = '#a96a4d';
      c.beginPath();
      c.moveTo(x, y - 5);
      c.lineTo(x + 4, y + 3);
      c.lineTo(x, y + 2);
      c.lineTo(x - 4, y + 3);
      c.closePath();
      c.fill();
      disk(c, CENTER + i * 28, LINE + 34, i ? 1.8 : 2.5, 1.4, '#a1bbb0');
    }
  }

  // Octave sur sa planche à roulettes. Au bord, il patiente sur son socle.
  function rider(c, t) {
    const { x: at, next, way, go } = octaveAt(g.time), y = OCTAVE_Y, x = screenX(at, y), s = scale(y);
    const bonk = g.ball?.swatAt != null ? clamp((g.time - g.ball.swatAt) / 0.7, 0, 1) : 1;
    const riding = next != null, moving = riding && go > 0 && go < 1;
    if (!riding) {
      disk(c, x, y + 11, 29, 9, INK);
      rect(c, x - 28, y, 56, 13, 6, '#346368');
    }
    if (riding && go < 1) {   // deux chevrons au sol : là où il va s'arrêter
      const to = screenX(next, y);
      c.strokeStyle = '#9a5442';
      c.lineWidth = 3;
      c.lineCap = 'round';
      c.beginPath();
      for (const k of [-4, 4]) {
        c.moveTo(to + k - way * 3, y + 3);
        c.lineTo(to + k + way * 3, y + 8);
        c.lineTo(to + k - way * 3, y + 13);
      }
      c.stroke();
    }
    c.save();
    c.translate(x, y);
    c.scale(s / 0.84, s / 0.84);
    if (moving) for (let i = 0; i < 3; i++) rect(c, -way * (34 + i * 3) - 5, -22 + i * 9, 10, 2, 1, '#fff2d2');
    disk(c, 2, 9, 29, 6, riding ? '#a56848' : '#1f4a50');
    c.rotate(moving ? way * 0.1 : riding ? way * -0.07 : 0);
    for (const k of [-16, 16]) { disk(c, k, 6, 5, 5, INK); disk(c, k - 1, 5, 2, 2, '#f5cb84'); }
    rect(c, -28, -4, 56, 7, 3.5, '#1d6f78');
    rect(c, -28, -4, 56, 4, 2, '#3fa5a5');
    c.translate(0, -20 - 14 * Math.sin(Math.PI * bonk));
    c.rotate(bonk < 1 ? TAU * ease(bonk) : 0);
    c.scale(0.42, 0.42);
    octave(c, { t, mood: bonk < 1 ? 'effort' : moving ? 'content' : 'grogne', col: '#ed8162', look: way || Math.sign(CENTER - at) });
    c.restore();
  }

  function bucket(c, b) {
    const x = screenX(b.x, b.y), y = b.y, s = scale(b.y), since = b.hit != null ? g.time - b.hit : 9;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    disk(c, 3, 2, 25, 8, '#a56848');
    c.rotate(since < 0.6 ? Math.sin(since * 26) * 0.16 * (1 - since / 0.6) : 0);
    c.strokeStyle = '#4b6f78';
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(0, -25, 19, 25, 0, Math.PI, 0);
    c.stroke();
    for (const [color, inset] of [['#5f8fae', 0], ['#8fc1dc', 5]]) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-20, -25);
      c.lineTo(20 - inset, -25);
      c.lineTo(15 - inset, 2);
      c.quadraticCurveTo(0, 7, -15, 2);
      c.closePath();
      c.fill();
    }
    rect(c, -18, -15, 33, 3, 1, '#5f8fae');
    disk(c, 0, -25, 20.5, 7.5, '#d8ecf5');
    disk(c, 0, -25, 17, 5.5, '#3f7f9c');
    for (const [dx, dy, size] of [[-8, -26, 5], [2, -28, 6], [10, -25, 4]]) disk(c, dx, dy, size, size * 0.8, '#ffffff');
    c.restore();
  }

  function scoreboard(c) {
    rect(c, 51, 100, 298, 58, 13, '#0c242a');
    rect(c, 51, 96, 298, 57, 13, '#77948a');
    rect(c, 54, 98, 292, 53, 11, '#203f44');

    for (let i = 0; i < FRAMES; i++) {
      const x = 61 + i * 56, active = i === g.frame, result = g.results[i];
      rect(c, x, 103, 54, 42, 6, active ? '#f5cb84' : '#193238');
      label(c, String(i + 1), x + 27, 114, 10, active ? '#704323' : '#a2bbb5', null);
      c.fillStyle = active ? '#daad69' : '#395b5e';
      c.fillRect(x + 5, 122, 44, 1);
      c.fillRect(x + 27, 124, 1, 16);

      const strike = result?.mark === '×';
      const rolls = strike ? ['×', null] : [result?.rolls[0], result?.mark || result?.rolls[1]];
      for (let roll = 0; roll < 2; roll++) {
        const value = rolls[roll], left = x + 14 + roll * 26;
        if (value != null) label(c, String(value), left, 133, 13, active ? INK : IVORY, null);
        else if (active && g.phase === 'ready' && roll === g.roll) disk(c, left, 133, 2.4, 2.4, '#74472c');
        else if (!strike) disk(c, left, 133, 1.4, 1.4, active ? '#bb8e54' : '#54777a');
      }
    }
  }

  function pin(c, p) {
    const x = screenX(p.x, p.y), s = scale(p.y);
    c.save();
    c.translate(x, p.y);
    c.scale(s, s);
    disk(c, 4 + 9 * p.fall, 0, 12 + 10 * p.fall, 4.6, '#bc7a55');
    c.rotate((p.vx < 0 ? -1 : 1) * p.fall * 1.43);
    c.beginPath();
    c.moveTo(-7, -1);
    c.bezierCurveTo(-13, -6, -13, -16, -8, -21);
    c.bezierCurveTo(-3, -25, -8, -29, -6, -35);
    c.bezierCurveTo(-4, -42, 5, -42, 7, -35);
    c.bezierCurveTo(9, -29, 4, -25, 9, -21);
    c.bezierCurveTo(14, -16, 13, -5, 7, -1);
    c.quadraticCurveTo(0, 2, -7, -1);
    c.fillStyle = '#c3cec5';
    c.fill();
    c.clip();
    disk(c, -3.5, -23.5, 12.5, 23.5, '#fff6df');
    rect(c, -10, -28, 20, 2.4, 1, '#c94b37');
    rect(c, -10, -24.5, 20, 2.4, 1, '#a2382d');
    disk(c, -6, -13, 2.8, 5.2, '#ffffff');
    c.restore();
  }

  function ball(c, b) {
    const x = screenX(b.x, b.y), s = scale(b.y);
    const r = BALL * s, y = b.y - r;
    const spin = b.spin || 0;
    if (b === g.ball && g.phase === 'rolling' && !b.gutter && b.swatAt == null) {
      for (const delay of [0.065, 0.038]) {
        const from = b.y - b.vy * delay;
        if (from < FOUL) disk(c, screenX(b.x - b.vx * delay, from), from - 4, r * 0.63, r * 0.25, '#10282e24');
      }
    }
    disk(c, x + 4 * s, b.y + 1.5, r * 1.25, r * 0.33, '#a56848');
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = b.gutter ? '#294956' : '#155d65';
    c.fill();
    c.clip();
    disk(c, x - r * 0.34, y - r * 0.38, r * 1.05, r * 1.05, b.gutter ? '#4c747a' : '#2d9292');
    c.translate(x, y);
    c.rotate(spin * 0.65);
    c.scale(r, r);
    c.strokeStyle = '#81bbb0';
    c.lineWidth = 0.086;
    c.beginPath();
    c.moveTo(-1.1, 0.5);
    c.bezierCurveTo(-0.15, 0.12, -0.75, -0.26, 1.1, -0.62);
    c.moveTo(-1.1, 0.38);
    c.bezierCurveTo(-0.32, 0.05, -0.86, -0.45, 0.96, -0.76);
    c.stroke();
    disk(c, 0.18, -0.43, 0.13, 0.12, INK);
    disk(c, 0.48, -0.32, 0.13, 0.12, INK);
    disk(c, 0.21, -0.1, 0.16, 0.14, INK);
    c.restore();
    disk(c, x - r * 0.51, y - r * 0.51, r * 0.21, r * 0.12, '#b8e1cc');
  }

  function guide(c) {
    if (!g.aim || g.aim.y - g.aim.toY < 16) return;
    const throwing = shot(g.aim.toX, g.aim.toY);
    const power = powerOf(throwing.speed), over = excess(power) > 0;
    for (let y = FOUL - 31; y >= REACH[g.frame]; y -= 19) {
      const x = route(throwing, FOUL - y);
      if (Math.abs(x - CENTER) >= HALF - BALL) break;
      const size = scale(y) * lerp(2.6, 4.3, power);
      disk(c, screenX(x, y), y, size, size * 0.7, '#18545b');
    }
    // La force : viser la zone claire.
    const left = CENTER - 62, width = 124;
    rect(c, left - 4, 611, width + 8, 15, 7.5, INK);
    rect(c, left, 615, width, 7, 3.5, '#48696a');
    rect(c, left + width * SOFT, 613, width * (IDEAL - SOFT), 11, 4, '#f5cb84');
    rect(c, left + width * power - 3, 608, 6, 21, 3, over ? CORAL : IVORY);
  }

  // La nouveauté de la manche, le temps de la lire. Au seau, le tracé à faire est dessiné.
  function notice(c) {
    const b = g.frame === 2 && buckets[2];
    if (!b && g.frame !== 1) return;
    rect(c, 98, 636, 204, 28, 9, INK);
    label(c, b ? 'Trace une courbe !' : 'Octave est sur la piste !', CENTER, 650, 12, IVORY, null);
    if (!b) return;
    const way = b.x > CENTER ? -1 : 1, throwing = { slope: (decks[2][0].x - CENTER) / LENGTH, bend: way * 55 };
    const lead = (g.time - g.frameStart) * 190 % 300;
    for (let s = 34; s < LENGTH - 20; s += 15) disk(c, screenX(route(throwing, s), FOUL - s), FOUL - s, 3.4, 2.4, Math.abs(s - lead) < 30 ? '#ffffff' : '#b4673f');
  }

  function draw(c, t) {
    alley(c);
    scoreboard(c);
    if (g.phase === 'ready') guide(c);
    let drawBall = g.ball && g.ball.y > DECK;
    for (const p of g.pins.slice().sort((a, b) => a.y - b.y)) {
      if (drawBall && g.ball.y < p.y) {
        ball(c, g.ball);
        drawBall = false;
      }
      if (p.y > DECK) pin(c, p);
    }
    const things = [[OCTAVE_Y, () => rider(c, t)], [BUCKET_Y, () => buckets[g.frame] && bucket(c, buckets[g.frame])]];
    if (drawBall) things.push([g.ball.y, () => ball(c, g.ball)]);
    for (const [, paint] of things.sort((a, b) => a[0] - b[0])) paint();
    if (g.phase === 'ready') ball(c, { x: CENTER, y: FOUL });
    if (g.phase === 'ready' && !g.roll && g.time - g.frameStart < 2.6 && !g.aim) notice(c);
    if (g.phase === 'rolling' && g.ball.bumpAt != null && g.time - g.ball.bumpAt < 0.7) {
      rect(c, 147, 528, 106, 25, 8, '#9b4637');
      label(c, 'Dévié !', CENTER, 540, 13, IVORY, null);
    } else if (g.phase === 'rolling' && g.ball.over > 0.3 && g.wait > 0.15 && g.wait < 1.1) {
      rect(c, 143, 528, 114, 25, 8, INK);   // derrière la boule, déjà partie
      label(c, 'Trop fort !', CENTER, 540, 13, IVORY, null);
    }

    if (g.call) {
      const { mark, points } = g.results[g.frame];
      const y = 490 + 5 * (1 - ease(clamp(g.wait / 0.18, 0, 1)));
      const width = points ? 212 : 154;
      const x = CENTER - width / 2;
      rect(c, x, y, width, 42, 12, '#ba7b50');
      rect(c, x, y - 4, width, 42, 12, mark ? IVORY : INK);
      label(c, g.call, points ? CENTER - 29 : CENTER, y + 17, mark ? 19 : 15, mark ? INK : IVORY, null);
      if (points) {
        rect(c, x + width - 68, y + 3, 60, 28, 8, mark ? '#f1c381' : '#355a5c');
        label(c, '+' + points, x + width - 38, y + 17, 15, mark ? INK : IVORY, null);
      }
    }
  }
  return { g, hint: [CENTER, FOUL + 32], keyboardStart: [CENTER, FOUL], danger, shot, obstacle: () => buckets[g.frame], down, move, up, cancel: () => { g.aim = null; }, update, draw };
}
