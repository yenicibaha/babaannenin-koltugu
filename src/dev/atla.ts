import type { Game } from '../core/game';
/** Yalnızca geliştirme modu: görsel denetim için belli bir derinlikte küçük bir oda açıp oraya koyar. */
export function derinlige(g: Game, y: number, tool = 0, lamp = 1) {
  g.eco.level.tool = tool; g.eco.level.lamp = lamp; g.battery = g.eco.lamp.seconds;
  for (let i = 0; i < 5; i++) g.field.carve(1.5 - i * 0.9, y + 0.8 + (i % 2) * 0.3, 1.5 - i * 0.7, 1.3);
  Object.assign(g.pos, { x: 1.6, y, z: 1.6 }); g.vel.y = 0; g.input.yaw = 0.95; g.input.pitch = -0.12;
}
