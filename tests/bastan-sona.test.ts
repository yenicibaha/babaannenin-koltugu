import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { deserialize, serialize } from '../src/core/save';
import { Bot } from '../src/dev/bot';

describe('baştan sona', () => {
  it('bot ışınlanmadan kaz-sat-geliştir döngüsüyle yüzüğe ulaşır', () => {
    const g = new Game(), b = new Bot(g);
    let raw = '', ko = 0, bites = 0;
    while (!g.finished && g.time < 1500) {
      const w = b.think(1 / 60);
      if (w === 'up') { g.pullUp(); b.shop(); if (b.trips === 4) raw = serialize(g); g.goDown(); }
      if (w === 'ring') g.takeRing();
      g.tick(1 / 60 + 1e-9);
      if (g.events.some((e) => e.t === 'batteryDead' || e.t === 'ko')) g.pullUp();
      ko += g.events.filter((e) => e.t === 'ko').length; bites += g.events.filter((e) => e.t === 'bugBite').length;
      g.events = [];
    }
    console.log(b.log.join('\n') + `\nböcek ${g.kills} öldü, ${bites} ısırık, ${ko} bayılma\nbitiş ${(g.time / 60).toFixed(1)} dk, anı ${g.memories.length}/9, kayıt ${(raw.length / 1024).toFixed(0)} KB, son kayıt ${(serialize(g).length / 1024).toFixed(0)} KB`);
    expect(g.finished).toBe(true);
    expect(g.kills).toBeGreaterThan(3);
    expect(g.memories.length).toBeGreaterThanOrEqual(5);
    expect(deserialize(new Game(), raw)).toBe(true);
  });
});
