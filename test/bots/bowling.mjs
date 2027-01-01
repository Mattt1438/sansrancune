const { speedOf } = await import(typeof document === 'undefined' ? '../../public/games/bowling.js' : '/games/bowling.js');   // le même module que le jeu, dans Node comme dans Chrome

export function joue({ skill = 1, power = 142, delay = 0.55, avoid = true } = {}) {
  return (game, t, act, mem) => {
    const { g } = game;
    if (g.phase !== 'ready') { mem.ready = null; return; }
    mem.ready ??= t;
    if (t < mem.ready + delay) return;
    const front = g.pins.reduce((a, b) => a.y > b.y ? a : b);
    const wobble = Math.sin(t * 6.7 + front.x) * (1 - skill) * 115;
    const target = 200 + (front.x - 200) * skill + wobble;
    const pocket = g.roll ? 0 : (front.x > 200 ? -12 : 12) * skill;
    const dx = (target + pocket - 200) * power / (590 - front.y);
    if (avoid && game.danger(dx / power, speedOf(power))) return;
    mem.ready = null;
    act.down(200, 590);
    act.move(200 + dx, 590 - power);
    act.up(200 + dx, 590 - power);
  };
}
export default joue({ skill: 0.92, power: 135 });
