import { describe, expect, it } from 'vitest';
import { BEAMS, BEAM_R, SPRINGS, SPRING_H } from '../src/core/config';
import { Field } from '../src/core/field';
import { Game } from '../src/core/game';
import { deserialize, serialize } from '../src/core/save';
import { MEMORIES, generateItems } from '../src/core/items';

/** Oyuncuyu verilen derinlikte küçük bir odaya koyar ve böcek çıkana dek bekler. */
function room(y = -13) {
  const g = new Game();
  g.field.carve(0, y + 1, 0, 2.6); Object.assign(g.pos, { x: 0, y: y - 1, z: 0 });
  g.battery = 1e4; for (const i of g.items) i.state = 2; return g;
}
const until = (g: Game, f: () => boolean, s = 60) => { const seen: string[] = []; for (let i = 0; i < s * 60 && !f(); i++) { g.tick(1 / 60 + 1e-9); seen.push(...g.events.map((e) => e.t)); g.events = []; } return seen; };

describe('tahtakuruları', () => {
  it('uyarıdan sonra duvardan çıkar, yaklaşır ve ısırır', () => {
    const g = room(), seen = until(g, () => g.hp < 5);
    expect(seen.indexOf('bugWarn')).toBeGreaterThanOrEqual(0);
    expect(seen.indexOf('bugSpawn')).toBeGreaterThan(seen.indexOf('bugWarn'));
    expect(g.hp).toBe(4);
  });
  it('vurunca ölür ve düğme bırakır', () => {
    const g = room(); until(g, () => g.bugs.length > 0 && g.bugs[0].state !== 'cikis');
    g.input.dig = true;
    const money = g.eco.money;
    until(g, () => {
      const b = g.bugs[0]; if (!b) return true;
      const e = g.eye, x = b.p.x - e.x, y = b.p.y - e.y, z = b.p.z - e.z; g.input.yaw = Math.atan2(-x, -z); g.input.pitch = Math.atan2(y, Math.hypot(x, z)); return false;
    }, 20);
    expect(g.kills).toBe(1); expect(g.eco.money).toBe(money + 3);
  });
  it('karşı koymazsan bayılırsın: en çok üç eşya gider, gerisi kalır', () => {
    const g = room(); g.eco.bag = ['toka', 'toka', 'pil', 'pil', 'kablo'];
    expect(until(g, () => g.hp <= 0, 400)).toContain('ko');
    expect(g.eco.bag).toEqual(['toka', 'toka']);
    g.pullUp(); expect(g.hp).toBe(5);
  });
  it('yüzeyde ve yüzük odasında baskın olmaz', () => {
    const a = new Game(); expect(until(a, () => false, 100)).not.toContain('bugWarn');
    const b = new Game(); Object.assign(b.pos, { x: 2, y: -71, z: 2 }); expect(until(b, () => false, 100)).not.toContain('bugWarn');
  });
});
describe('koltuğun iskeleti', () => {
  it('kirişler kazılamaz ama anıların yolunu kapatmaz', () => {
    const f = new Field();
    for (const b of BEAMS) { const [x, z] = b.axis === 'x' ? [1, b.c] : [b.c, 1]; f.carve(x, b.y, z, 1.5); expect(f.sample(x, b.y, z)).toBeGreaterThan(0); }
    for (const m of MEMORIES) expect(f.beamSdf(m.x, m.y, m.z)).toBeLessThan(-0.8);
  });
  it('kirişler gelmeden tutulmuş kayıt açılır ve iskelet yerine oturur', () => {
    const g = new Game(), b = BEAMS[3]; g.eco.money = 77;
    // Eski sürümde kirişin yeri kazılabiliyordu: o boşluğu elle kur.
    for (let x = -1.2; x <= 1.2; x += 0.4) for (let y = -1.2; y <= 1.2; y += 0.4) for (let z = -1.2; z <= 1.2; z += 0.4) g.field.data[g.field.idx(Math.round((b.c + x + 9.6) / 0.4), Math.round((b.y + y + 74.4) / 0.4), Math.round((z + 9.6) / 0.4))] = 0;
    expect(g.field.sample(b.c, b.y, 0)).toBeLessThan(0);
    const h = new Game(); expect(deserialize(h, serialize(g))).toBe(true);
    expect(h.eco.money).toBe(77); expect(h.field.sample(b.c, b.y, 0)).toBeGreaterThan(0);
  });
  it('hiçbir eşya kirişin içinde kalmaz', () => {
    const f = new Field(); for (const i of generateItems(f)) expect(f.beamSdf(i.x, i.y, i.z)).toBeLessThan(-0.2);
    expect(BEAM_R).toBeGreaterThan(0);
  });
  it('yay üstüne düşeni zıplatır', () => {
    const g = new Game(), [x, y, z] = SPRINGS[0]; Object.assign(g.pos, { x, y: y + SPRING_H + 3, z });
    expect(until(g, () => g.vel.y > 3, 3)).toContain('spring');
  });
});
