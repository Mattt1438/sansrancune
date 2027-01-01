// La piste est vue en perspective. Les chocs se calculent au sol, dans les mêmes unités partout.
import { TAU, clamp, lerp, ease, light, dark, label, dome } from '../core.js';

export const FOUL = 590, HEAD = 310;
const CENTER = 200, BALL = 16, PIN = 12, HALF = 145, FRAMES = 5, LIMIT = 46;
const WOOD = '#ffd396', GUTTER = '#754b88', STARS = '#ffe2aa';

const scale = y => lerp(0.67, 1, clamp((y - 230) / (FOUL - 230), 0, 1));
export const screenX = (x, y) => CENTER + (x - CENTER) * scale(y);
const disk = (c, x, y, rx, ry, color) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
};

export function create(env) {
  const { rng, pal, view, fx, snd } = env;
  // Le premier triangle est centré. Les suivants alternent de côté, puis se mettent en biais.
  const side = rng.pick([-1, 1]);
  const decks = [0, -side * rng.range(30, 44), side * rng.range(34, 49), -side * rng.range(38, 48), side * rng.range(40, 48)]
    .map((offset, frame) => {
      const angle = frame < 2 ? 0 : rng.pick([-1, 1]) * (frame - 1) * 0.11;
      const pins = [];
      for (let row = 0; row < 4; row++) for (let col = 0; col <= row; col++) {
        const x = (col - row / 2) * 25, y = -row * 22;
        pins.push({ x: CENTER + offset + x * Math.cos(angle) - y * Math.sin(angle), y: HEAD + x * Math.sin(angle) + y * Math.cos(angle) });
      }
      return pins;
    });
  const g = { frame: 0, roll: 0, time: 0, wait: 0, score: 0, phase: 'ready', aim: null, ball: null, pins: [], results: [], call: '' };

  function rack() {
    g.pins = decks[g.frame].map(p => ({ ...p, homeX: p.x, homeY: p.y, vx: 0, vy: 0, fall: 0, fallen: false }));
  }
  rack();

  // Un glissé court suffit. La longueur joue sur la vitesse, la pente sur la direction.
  function shot(x, y) {
    const dx = x - g.aim.x, dy = g.aim.y - y;
    const slope = clamp(dx / Math.max(dy, 40), -0.85, 0.85);
    const speed = lerp(300, 615, clamp((dy - 22) / 125, 0, 1));
    return { slope, speed };
  }
  function down(x, y) {
    if (g.phase === 'ready' && Math.abs(x - CENTER) <= 105 && Math.abs(y - FOUL) <= 95) g.aim = { x, y, toX: x, toY: y };
  }
  function move(x, y) {
    if (g.aim) { g.aim.toX = x; g.aim.toY = y; }
  }
  function up(x, y) {
    if (!g.aim) return;
    const { slope, speed } = shot(x, y);
    const valid = g.aim.y - y >= 22;
    g.aim = null;
    if (!valid) return;
    const front = g.pins.reduce((a, b) => a.y > b.y ? a : b);
    const impact = CENTER + (FOUL - front.y) * slope;
    const aim = clamp(1 - Math.abs(Math.abs(impact - front.x) - 12) / 17, 0, 1);
    const precision = Math.round(120 * aim * clamp((speed - 300) / 270, 0, 1));
    g.ball = { x: CENTER, y: FOUL, vx: slope * speed, vy: -speed, spin: 0, gutter: false, precision };
    g.phase = 'rolling';
    g.wait = 0;
    snd.tap();
  }

  function hit(a, b, radius, ball = false) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const gap = Math.hypot(dx, dy);
    if (gap >= radius || gap < 0.001) return;
    const nx = dx / gap, ny = dy / gap;
    const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (speed < 25) return;
    const kick = speed * (ball ? 0.82 : 0.55);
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
    const points = fallen * 10 + (strike ? 230 + g.ball.precision : spare ? 65 : 0);
    g.score += points;
    g.call = strike ? 'STRIKE !' : spare ? 'SPARE !' : fallen ? fallen + (fallen === 1 ? ' QUILLE' : ' QUILLES') : g.ball.gutter ? 'GOULOTTE' : 'RATÉ';
    if (strike || spare) {
      snd.good();
      fx.burst(CENTER, 255, [pal.accent, '#ffffff', '#ff7d78'], strike ? 42 : 24, { sp: 165, g: 180 });
      fx.ring(CENTER, 254, pal.accent, 25, 160, 0.65);
      env.vib(strike ? 30 : 18);
    } else if (!fallen) snd.bad();
    if (points) fx.text(CENTER, 430, '+' + points, pal.accent, 24);
    env.score(g.score);
    const result = g.results[g.frame] ||= { rolls: [] };
    result.rolls.push(fallen);
    result.mark = strike ? '×' : spare ? '/' : '';
    g.phase = 'result';
    g.wait = 0;
  }

  function next() {
    const { rolls, mark } = g.results[g.frame];
    g.ball = null;
    if (mark || rolls.length === 2) {
      if (g.frame === FRAMES - 1) { finish(); return; }
      g.frame++;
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
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.spin += Math.hypot(b.vx, b.vy) * dt / BALL;
    if (Math.abs(b.x - CENTER) > HALF - BALL) {
      b.x = CENTER + Math.sign(b.x - CENTER) * (HALF - 5);
      b.vx = 0;
      b.gutter = true;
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

  function strip(c, lo, hi, top, bottom, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(screenX(lo, top), top);
    c.lineTo(screenX(hi, top), top);
    c.lineTo(screenX(hi, bottom), bottom);
    c.lineTo(screenX(lo, bottom), bottom);
    c.closePath();
    c.fill();
  }
  function pin(c, p) {
    const x = screenX(p.x, p.y), s = scale(p.y);
    c.save();
    c.translate(x, p.y);
    c.scale(s, s);
    disk(c, 3, 0, 12 + 8 * p.fall, 5, '#a76c5c');
    c.rotate((p.vx < 0 ? -1 : 1) * p.fall * 1.45);
    disk(c, 0, -10, 12, 14, '#e6cbed');
    disk(c, -2, -12, 9, 12, '#fff7ef');
    disk(c, 0, -24, 6, 10, '#e6cbed');
    disk(c, -1.5, -27, 5, 8, '#fff7ef');
    c.fillStyle = '#bd3270';
    c.fillRect(-6, -24, 12, 4);
    c.restore();
  }
  function ball(c, b, t) {
    const x = screenX(b.x, b.y), s = scale(b.y), r = BALL * s;
    disk(c, x + 4 * s, b.y + 2, r * 1.2, r * 0.44, '#935f63');
    dome(c, x, b.y - r * 0.57, r, b.gutter ? '#795d8d' : '#5d4de5');
    const spin = b.spin || 0, cy = b.y - (0.68 + 0.23 * Math.cos(spin)) * r;
    disk(c, x + r * 0.25, cy, r * 0.12, r * 0.11, '#251947');
    disk(c, x + r * 0.48, cy + r * 0.13, r * 0.11, r * 0.1, '#251947');
    disk(c, x + r * 0.15, cy + r * 0.27, r * 0.1, r * 0.09, '#251947');
    if (b === g.ball || g.phase !== 'ready') return;
    c.strokeStyle = light(pal.accent, 0.45);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, b.y - r * 0.6, r + 7 + Math.sin(t * 4) * 2, 0, TAU);
    c.stroke();
  }
  function draw(c, t) {
    c.fillStyle = pal.bg;
    c.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    const stars = [[34, 143], [77, 98], [325, 113], [368, 147], [29, 262], [369, 258], [42, 474], [350, 453], [17, 565], [384, 572]];
    for (const [x, y] of stars) disk(c, x, y, 1.8, 1.8, light(pal.bg, 0.42 + 0.18 * Math.sin(x + t * 2)));
    disk(c, CENTER, 190, 164, 43, '#362654');
    disk(c, CENTER, 184, 152, 30, '#503376');
    for (let i = -3; i <= 3; i++) {
      const x = CENTER + i * 36;
      disk(c, x, 173 + i * i * 0.7, 5, 5, i === g.frame - 2 ? pal.accent : '#9f73ba');
    }
    strip(c, 29, 371, 199, view.y1, '#281c48');
    strip(c, 41, 359, 199, view.y1, GUTTER);
    strip(c, CENTER - HALF, CENTER + HALF, 199, view.y1, WOOD);
    for (let i = -6; i < 6; i++) {
      const x = CENTER + i * 24;
      strip(c, x + 1, x + 23, 200, view.y1, i % 2 ? '#ffdca5' : '#f6c186');
    }
    strip(c, CENTER - HALF, CENTER + HALF, FOUL + 10, FOUL + 14, '#c4776f');
    for (let i = -2; i <= 2; i++) {
      const x = screenX(CENTER + i * 36, 457);
      c.fillStyle = '#ad6961';
      c.beginPath();
      c.moveTo(x, 451);
      c.lineTo(x + 5, 462);
      c.lineTo(x - 5, 462);
      c.fill();
    }

    for (let i = 0; i < FRAMES; i++) {
      const x = 88 + 56 * i, res = g.results[i];
      c.fillStyle = i === g.frame ? '#6d468d' : '#3e285e';
      c.beginPath();
      c.roundRect(x - 24, 109, 48, 36, 11);
      c.fill();
      const result = res?.mark || res?.rolls.join(' · ');
      label(c, result || String(i + 1), x, 127, result ? 15 : 13, i === g.frame ? STARS : '#dbc3ef', null);
    }

    if (g.aim && g.aim.y - g.aim.toY > 16) {
      const { slope } = shot(g.aim.toX, g.aim.toY);
      for (let y = FOUL - 30; y >= HEAD + 15; y -= 21) {
        const x = CENTER + (FOUL - y) * slope;
        if (Math.abs(x - CENTER) > HALF - BALL) break;
        disk(c, screenX(x, y), y, 3.6, 3, '#6c46a5');
      }
    }
    for (const p of g.pins.slice().sort((a, b) => a.y - b.y)) {
      if (p.y > 186) pin(c, p);
    }
    if (g.ball ? g.ball.y > 190 : g.phase === 'ready') ball(c, g.ball || { x: CENTER, y: FOUL }, t);
    if (g.phase === 'ready' && !g.frame && !g.roll && !g.aim) {
      const u = ease((t % 1.6) / 1.6);
      const y = 545 - 36 * u;
      c.strokeStyle = dark(GUTTER, 0.35);
      c.lineWidth = 4;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(CENTER - 8, y + 8);
      c.lineTo(CENTER, y);
      c.lineTo(CENTER + 8, y + 8);
      c.stroke();
    }
    if (g.call) label(c, g.call, CENTER, 373, 30, pal.accent);
  }
  return { g, hint: [CENTER, FOUL + 32], keyboardStart: [CENTER, FOUL], down, move, up, cancel: () => { g.aim = null; }, update, draw };
}
