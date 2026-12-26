import { describe, expect, it } from 'vitest';
import { CHUNK, CX, CY, CZ, FLOOR_Y, HALF, LAYERS, TOOLS, V, yearAt } from '../src/core/config';
import { Economy } from '../src/core/economy';
import { Field } from '../src/core/field';
import { Game } from '../src/core/game';
import { ITEM_TYPES, MEMORIES, generateItems } from '../src/core/items';
import { meshChunk } from '../src/core/mesher';
import { deserialize, serialize } from '../src/core/save';

const run = (g: Game, s: number) => { for (let i = 0; i < s * 60; i++) g.tick(1 / 60 + 1e-9); };

describe('envanter', () => {
  it('kapasiteyi aşmaz, dolunca reddeder', () => {
    const e = new Economy();
    for (let i = 0; i < 6; i++) expect(e.add('toka')).toBe(true);
    expect(e.full).toBe(true);
    expect(e.add('toka')).toBe(false);
    expect(e.bag.length).toBe(6);
  });
  it('bilinmeyen eşyayı almaz', () => expect(new Economy().add('yok')).toBe(false));
});

describe('ekonomi', () => {
  it('satış değerleri doğru toplanır', () => {
    const e = new Economy();
    e.add('kumanda'); e.add('toka'); e.add('toka');
    expect(e.sellOne('toka')).toBe(4);
    expect(e.sellOne('kaset')).toBe(0);
    expect(e.sellAll()).toBe(19);
    expect(e.money).toBe(23);
    expect(e.bag).toEqual([]);
  });
  it('parasız alamaz, alınca düşer, son seviyede durur', () => {
    const e = new Economy();
    expect(e.buy('tool')).toBe(false);
    e.money = 30;
    expect(e.buy('tool')).toBe(true);
    expect(e.money).toBe(4);
    e.money = 1e6;
    while (e.buy('tool'));
    expect(e.level.tool).toBe(TOOLS.length - 1);
    expect(e.next('tool')).toBeNull();
    while (e.buy('bag'));
    expect(e.capacity).toBe(26);
  });
});

describe('arazi', () => {
  it('kazmak boşluk açar, uzağa dokunmaz', () => {
    const f = new Field();
    expect(f.sample(2, -3, 2)).toBeGreaterThan(0);
    const far = f.sample(-4, -3, -2);
    expect(f.carve(2, -3, 2, 1)).toBeGreaterThan(1);
    expect(f.sample(2, -3, 2)).toBeLessThan(0);
    expect(f.sample(-4, -3, -2)).toBe(far);
    expect(f.carve(2, -3, 2, 1)).toBe(0);
  });
  it('yalnızca etkilenen parçaları işaretler', () => {
    const f = new Field();
    f.carve(0, -10, 0, 1);
    expect(f.dirty.size).toBeGreaterThan(0);
    expect(f.dirty.size).toBeLessThan(9);
  });
  it('dış kılıf, tezgâh altı ve taban kazılamaz', () => {
    const f = new Field();
    f.carve(HALF + 1, -10, 0, 2); f.carve(0, -1.5, -6, 1.5); f.carve(0, FLOOR_Y - 1, 0, 2);
    expect(f.sample(HALF + 1, -10, 0)).toBeGreaterThan(0);
    expect(f.sample(0, -1.5, -6)).toBeGreaterThan(0);
    expect(f.sample(0, FLOOR_Y - 1, 0)).toBeGreaterThan(0);
  });
  it('ağ kapalı ve normaller boşluğa bakar; parça sınırında delik yok', () => {
    const f = new Field();
    const wx = (CHUNK - (CX * CHUNK) / 2) * V; // tam parça sınırı
    f.data.fill(255); f.carve(wx, -30, wx, 1.4);
    const edges = new Map<string, number>();
    let tris = 0;
    for (let c = 0; c < CX * CY * CZ; c++) {
      const m = meshChunk(f, c);
      if (!m) continue;
      const key = (i: number) => [0, 1, 2].map((k) => m.position[i * 3 + k].toFixed(4)).join();
      for (let i = 0; i < m.index.length; i += 3) {
        const t = [m.index[i], m.index[i + 1], m.index[i + 2]];
        tris++;
        const P = t.map((q) => [0, 1, 2].map((k) => m.position[q * 3 + k]));
        const u = P[1].map((v, k) => v - P[0][k]), w = P[2].map((v, k) => v - P[0][k]);
        const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const to = [wx - P[0][0], -30 - P[0][1], wx - P[0][2]];
        expect(n[0] * to[0] + n[1] * to[1] + n[2] * to[2]).toBeGreaterThan(-1e-4);
        for (let k = 0; k < 3; k++) { const a = key(t[k]), b = key(t[(k + 1) % 3]); const e = a < b ? a + '|' + b : b + '|' + a; edges.set(e, (edges.get(e) ?? 0) + 1); }
      }
    }
    expect(tris).toBeGreaterThan(100);
    expect([...edges.values()].every((v) => v === 2)).toBe(true);
  });
  it('sert katmanda aynı alet daha az söker', () => {
    const dig = (y: number) => {
      const g = new Game();
      g.eco.level.tool = 2;
      g.field.carve(2, y, 2, 1.6);
      Object.assign(g.pos, { x: 2, y: y - 0.5, z: 2 });
      g.input.pitch = -1.5; run(g, 1);
      g.input.dig = true; g.events = []; run(g, 1.5);
      return g.events.reduce((s, e) => s + (e.t === 'dig' ? e.removed : 0), 0);
    };
    const [a, b, c] = [dig(-12), dig(-31), dig(-56)];
    expect(a).toBeGreaterThan(b * 1.3);
    expect(b).toBeGreaterThan(c * 1.3);
    expect(c).toBeGreaterThan(0);
  });
});

describe('oyuncu', () => {
  it('zeminde durur, dibe düşmez', () => { const g = new Game(); run(g, 3); expect(g.grounded).toBe(true); expect(Math.abs(g.pos.y)).toBeLessThan(0.4); });
  it('kendi kuyusundan boşluk tuşuyla tırmanarak çıkar', () => {
    const g = new Game();
    for (let y = 0; y > -8; y -= 0.4) g.field.carve(3, y, 2, 0.9);
    Object.assign(g.pos, { x: 3, y: -8, z: 2 }); run(g, 0.5);
    g.input.up = true; g.input.fwd = 1; run(g, 8);
    expect(g.pos.y).toBeGreaterThan(-0.8);
  });
  it('sıkışınca ip yüzeye çeker ve kaldığı yere indirir', () => {
    const g = new Game();
    g.field.carve(0, -30, 0, 1.5); Object.assign(g.pos, { x: 0, y: -31, z: 0 });
    g.pullUp();
    expect(g.atSurface).toBe(true);
    expect(g.goDown()).toBe(true);
    expect(g.pos.y).toBe(-31);
  });
  it('pil bitince olay üretir', () => {
    const g = new Game();
    g.field.carve(0, -10, 0, 1.5); Object.assign(g.pos, { x: 0, y: -11, z: 0 });
    g.events = []; run(g, 80);
    expect(g.events.filter((e) => e.t === 'batteryDead').length).toBe(1);
  });
});

describe('içerik', () => {
  it('her katmanın kendi eşyaları var ve yerleşim tekrarlanabilir', () => {
    const f = new Field(), a = generateItems(f), b = generateItems(f);
    expect(a.map((i) => i.type + i.x)).toEqual(b.map((i) => i.type + i.x));
    for (const it of a) if (!it.memory) {
      const L = LAYERS[ITEM_TYPES.find((t) => t.id === it.type)!.layer];
      expect(it.y).toBeLessThan(L.top); expect(it.y).toBeGreaterThan(L.bottom);
    }
  });
  it('anılar derine indikçe eskir ve kuyudaki yılla uyuşur', () => {
    for (let i = 1; i < MEMORIES.length; i++) { expect(MEMORIES[i].year).toBeLessThan(MEMORIES[i - 1].year); expect(MEMORIES[i].y).toBeLessThan(MEMORIES[i - 1].y); }
    for (const m of MEMORIES) expect(Math.abs(yearAt(m.y) - m.year)).toBeLessThanOrEqual(2);
  });
});

describe('kayıt', () => {
  it('arazi, çanta, para ve anılar aynen döner', () => {
    const g = new Game();
    g.field.carve(1, -4, 1, 1.2); g.field.carve(2, -20, 1, 1.2);
    g.eco.money = 41; g.eco.add('toka'); g.eco.level.tool = 2; g.items[0].state = 2; g.items[40].state = 2; g.memories = ['naylon'];
    Object.assign(g.pos, { x: 2, y: -20, z: 1 });
    const raw = serialize(g), h = new Game();
    expect(deserialize(h, raw)).toBe(true);
    expect(h.field.data).toEqual(g.field.data);
    expect([h.eco.money, h.eco.bag, h.eco.level.tool, h.memories]).toEqual([41, ['toka'], 2, ['naylon']]);
    expect([h.items[0].state, h.items[40].state, h.items[41].state]).toEqual([2, 2, 0]);
    expect(h.atSurface).toBe(true);
    expect(h.lastDeep?.y).toBe(-20);
  });
  it('bozuk kaydı reddeder, oyunu bozmaz', () => {
    const g = new Game(), before = g.field.data.slice();
    for (const r of ['', '{}', 'null', '{"v":1}', serialize(g).replace(/"terrain":"[^"]*"/, '"terrain":"////"')]) expect(deserialize(g, r)).toBe(false);
    expect(g.field.data).toEqual(before);
  });
});
