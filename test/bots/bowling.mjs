const { speedOf } = await import(typeof document === 'undefined' ? '../../public/games/bowling.js' : '/games/bowling.js');   // le même module que le jeu, dans Node comme dans Chrome

// Trace un glissé de `long` px qui finit à `dx` de côté, avec un ventre `bend` (px sur la piste) s'il faut une courbe.
export function trace(act, dx, long, bend = 0) {
  const ventre = bend ? (bend / 280 + Math.sign(bend) * 0.035) * long : 0, point = u => [200 + dx * u + 4 * ventre * u * (1 - u), 590 - long * u];
  act.down(200, 590);
  for (let i = 1; i <= 10; i++) act.move(...point(i / 10));
  act.up(...point(1));
}
// skill : part de la visée qui est juste. tremble : écart du doigt en px. retard : temps entre la décision et le lâcher. courbes : ventres essayés, dans l'ordre. regarde : évite ce qui bloque.
export function joue({ skill = 1, power = 142, delay = 0.55, regarde = true, courbes = [0, 45, -45, 60, -60], tremble = 0, retard = 0 } = {}) {
  return (game, t, act, mem) => {
    const { g } = game, r = mem.rng ? () => mem.rng() : Math.random, bruit = () => tremble * (r() + r() + r() + r() - 2) * 1.73;
    if (g.phase !== 'ready') { mem.ready = mem.coup = null; return; }
    mem.ready ??= t;
    if (t < mem.ready + delay) return;
    if (!mem.coup) {
      const front = g.pins.reduce((a, b) => a.y > b.y ? a : b), wobble = Math.sin(t * 6.7 + front.x) * (1 - skill) * 115;
      const target = 200 + (front.x - 200) * skill + wobble + (g.roll ? 0 : (front.x > 200 ? -12 : 12) * skill);
      const dx = (target - 200) * power / (590 - front.y), libre = bend => !game.danger({ slope: dx / power, bend, speed: speedOf(power) });
      const bend = regarde ? courbes.find(libre) : courbes[0];
      if (bend == null) return;
      mem.coup = { dx, bend, t };
    }
    if (t < mem.coup.t + retard) return;
    trace(act, mem.coup.dx + bruit(), power + bruit() * 1.5, mem.coup.bend && mem.coup.bend + bruit() * 2);
    mem.ready = mem.coup = null;
  };
}
export default joue({ tremble: 3, retard: 0.15 });
