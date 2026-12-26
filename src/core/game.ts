import { BUG_KINDS, makeBug, spawnPoint, stepBug, TOOL_DAMAGE, type Bug } from './bugs';
import { SPRING_H, SPRING_R, SPRINGS, chamberDist, FLOOR_Y, HALF, LAYERS, RING_POS, SHOP_POS, SPAWN, layerAt } from './config';
import { Economy } from './economy';
import { Field, type Vec } from './field';
import { generateItems, type Item } from './items';
import { clamp, mulberry } from './rng';

export type GameEvent =
  | { t: 'dig'; p: Vec; n: Vec; layer: number; removed: number; bite: number }
  | { t: 'clang'; p: Vec; n: Vec; layer: number; wall: boolean }
  | { t: 'swing' }
  | { t: 'loose' | 'collect' | 'bagFull' | 'memory'; item: Item }
  | { t: 'layer'; layer: number }
  | { t: 'land'; speed: number }
  | { t: 'bugWarn' } | { t: 'bugSpawn' | 'bugBite' | 'bugKill' | 'bugLeap'; bug: Bug } | { t: 'bugHit'; bug: Bug; p: Vec }
  | { t: 'ko'; lost: string[] } | { t: 'spring'; i: number; speed: number }
  | { t: 'step' } | { t: 'climb' } | { t: 'lowBattery' } | { t: 'batteryDead' } | { t: 'chamber' } | { t: 'ring' };

export const EYE = 1.3, BODY_R = 0.4, REACH = 2.7;
const G = 17, SPEED = 5, JUMP = 6.6, TERMINAL = 17;
const SPHERES = [BODY_R, 1.02];

/** Oyunun çizimden bağımsız tamamı; testteki bot da tarayıcı da bunu çalıştırır. */
export class Game {
  readonly field: Field;
  readonly items: Item[];
  readonly eco = new Economy();
  readonly input = { fwd: 0, side: 0, up: false, dig: false, yaw: Math.PI, pitch: 0 };
  readonly pos: Vec = { ...SPAWN };
  readonly vel: Vec = { x: 0, y: 0, z: 0 };
  readonly prev: Vec = { ...SPAWN };
  bugs: Bug[] = []; hp = 5; kills = 0;
  private bugId = 0; private waveT = 20; private pending = 0; private inv = 0; private regen = 0; private rnd = mulberry(4242); private coyote = 0;
  events: GameEvent[] = [];
  grounded = false; onWall = false;
  battery: number;
  memories: string[] = [];
  deepest = 0; seenLayer = 0; seenChamber = false; finished = false;
  time = 0; digs = 0;
  lastDeep: Vec | null = null;
  private cool = 0; private acc = 0; private stride = 0; private lowWarned = false; private dead = false; private fullCool = 0;
  private n: Vec = { x: 0, y: 0, z: 0 };

  constructor() {
    this.field = new Field();
    this.items = generateItems(this.field);
    this.battery = this.eco.lamp.seconds;
  }

  get eye(): Vec { return { x: this.pos.x, y: this.pos.y + EYE, z: this.pos.z }; }
  get dir(): Vec {
    const { yaw, pitch } = this.input, c = Math.cos(pitch);
    return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
  }
  get atSurface() { return this.pos.y > -1.2; }
  get nearShop() { return this.atSurface && Math.hypot(this.pos.x - SHOP_POS.x, this.pos.z - SHOP_POS.z) < 3.4; }
  get inChamber() { return chamberDist(this.pos.x, this.pos.y + 0.8, this.pos.z) < 1; }
  get nearRing() { return Math.hypot(this.pos.x - RING_POS.x, this.pos.y + 0.8 - RING_POS.y, this.pos.z - RING_POS.z) < 2.6; }
  get batteryRatio() { return this.battery / this.eco.lamp.seconds; }

  tick(dt: number) {
    this.acc = Math.min(this.acc + dt, 0.12);
    const h = 1 / 60;
    while (this.acc >= h) { this.acc -= h; this.step(h); }
  }
  /** Son iki fizik adımı arasındaki çizim oranı ve konumu: 60'tan hızlı ekranlarda titremeyi önler. */
  get alpha() { return this.acc * 60; }
  get view(): Vec {
    const a = this.pos, b = this.prev, k = this.alpha;
    if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 1.5) return a;
    return { x: b.x + (a.x - b.x) * k, y: b.y + (a.y - b.y) * k, z: b.z + (a.z - b.z) * k };
  }

  private step(h: number) {
    this.time += h;
    this.prev.x = this.pos.x; this.prev.y = this.pos.y; this.prev.z = this.pos.z;
    this.move(h);
    this.dig(h);
    this.updateBugs(h);
    this.updateItems(h);
    this.updateProgress(h);
  }

  private move(h: number) {
    const { input: i, pos: p, vel: v } = this;
    const len = Math.hypot(i.fwd, i.side) || 1, f = i.fwd / Math.max(1, len), s = i.side / Math.max(1, len);
    const sin = Math.sin(i.yaw), cos = Math.cos(i.yaw);
    const tx = (-sin * f + cos * s) * SPEED, tz = (-cos * f - sin * s) * SPEED;
    const k = 1 - Math.exp(-h * (this.grounded ? 14 : 6));
    v.x += (tx - v.x) * k; v.z += (tz - v.z) * k;
    v.y = Math.max(-TERMINAL, v.y - G * h);
    this.coyote = this.grounded ? 0.1 : this.coyote - h;
    if (i.up && this.coyote > 0) { v.y = JUMP; this.grounded = false; this.coyote = 0; }
    else if (i.up && this.onWall && v.y < 3.1) {
      v.y = 3.1;
      this.stride += h * 3.1;
      if (this.stride > 1.3) { this.stride = 0; this.events.push({ t: 'climb' }); }
    }
    const fall = v.y, was = this.grounded;
    p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    this.grounded = false; this.onWall = false;
    for (let it = 0; it < 3; it++) for (const off of SPHERES) {
      const y = p.y + off, d = this.field.sample(p.x, y, p.z) + BODY_R;
      if (d <= -0.06) continue;
      const n = this.field.normal(p.x, y, p.z, this.n);
      if (Math.abs(n.y) < 0.6) this.onWall = true;
      if (d <= 0) { if (n.y > 0.55 && off === BODY_R && v.y <= 0.5) this.grounded = true; continue; }
      if (n.y > 0.55 && off === BODY_R) {
        p.y += Math.min(d / n.y, 0.35);
        if (v.y < 0) v.y = 0;
        this.grounded = true;
      } else {
        p.x += n.x * d; p.y += n.y * d; p.z += n.z * d;
        const vn = v.x * n.x + v.y * n.y + v.z * n.z;
        if (vn < 0) { v.x -= vn * n.x; v.y -= vn * n.y; v.z -= vn * n.z; }
      }
    }
    p.x = clamp(p.x, -HALF, HALF); p.z = clamp(p.z, -HALF, HALF); p.y = clamp(p.y, FLOOR_Y - 0.5, 4.5);
    if (v.y < -5 || (fall < -5 && this.grounded)) for (let s = 0; s < SPRINGS.length; s++) {
      const [sx, sy, sz] = SPRINGS[s], top = sy + SPRING_H;
      if (Math.hypot(p.x - sx, p.z - sz) > SPRING_R + 0.2 || p.y > top + 0.1 || p.y < top - 0.6) continue;
      v.y = Math.min(11, -fall * 0.8 + (i.up ? 4.5 : 0)); this.grounded = false; p.y = Math.max(p.y, top);
      this.events.push({ t: 'spring', i: s, speed: v.y });
      break;
    }
    if (this.grounded && !was && fall < -4) this.events.push({ t: 'land', speed: -fall });
    if (this.grounded) {
      this.stride += Math.hypot(v.x, v.z) * h;
      if (this.stride > 1.7) { this.stride = 0; this.events.push({ t: 'step' }); }
    }
  }

  private dig(h: number) {
    this.cool -= h;
    if (!this.input.dig || this.cool > 0) return;
    const tool = this.eco.tool, dir = this.dir;
    this.cool = 1 / tool.rate;
    this.digs++;
    this.events.push({ t: 'swing' });
    const p = this.field.raycast(this.eye, dir, REACH);
    if (this.strike(dir, p)) return;
    if (!p) return;
    const n = { ...this.field.normal(p.x, p.y, p.z, this.n) };
    const L = layerAt(p.y);
    const wall = this.field.protectedSdf(p.x, p.y, p.z) > -0.12;
    const bite = tool.power / L.hardness;
    if (wall || bite < 0.045) { this.events.push({ t: 'clang', p, n, layer: L.id, wall }); return; }
    // Oyuk yüzey normaliyle bakış yönünün arasına açılır: nişan alınan yöne ilerler.
    let ax = n.x * 0.5 - dir.x, ay = n.y * 0.5 - dir.y, az = n.z * 0.5 - dir.z;
    const l = Math.hypot(ax, ay, az) || 1;
    ax /= l; ay /= l; az /= l;
    const back = tool.radius - Math.min(bite, tool.radius * 0.8);
    const removed = this.field.carve(p.x + ax * back, p.y + ay * back, p.z + az * back, tool.radius);
    this.events.push({ t: 'dig', p, n, layer: L.id, removed, bite });
  }

  /** Nişandaki böceğe vurur; arada duvar varsa vurmaz. */
  private strike(dir: Vec, wall: Vec | null): boolean {
    const e = this.eye, max = wall ? Math.hypot(wall.x - e.x, wall.y - e.y, wall.z - e.z) + 0.5 : REACH + 0.3;
    let hit: Bug | null = null, bd = Math.min(max, REACH + 0.3);
    for (const b of this.bugs) {
      const x = b.p.x - e.x, y = b.p.y - e.y, z = b.p.z - e.z, t = x * dir.x + y * dir.y + z * dir.z;
      if (t < 0.1 || t - BUG_KINDS[b.kind].r > bd) continue;
      if (Math.hypot(x - dir.x * t, y - dir.y * t, z - dir.z * t) < BUG_KINDS[b.kind].r + 0.34) { bd = t; hit = b; }
    }
    if (!hit) return false;
    hit.hp -= TOOL_DAMAGE[this.eco.level.tool]; hit.hit = 1;
    if (hit.hp <= 0) {
      this.bugs.splice(this.bugs.indexOf(hit), 1); this.kills++;
      const r = BUG_KINDS[hit.kind].reward; this.eco.money += r; this.eco.earned += r;
      this.events.push({ t: 'bugKill', bug: hit });
    } else {
      if (this.eco.level.tool < 4 || hit.state === 'gerin') { hit.state = 'atla'; hit.t = 0.05; hit.bit = true; hit.v.x = dir.x * 5; hit.v.y = 2.6; hit.v.z = dir.z * 5; }
      this.events.push({ t: 'bugHit', bug: hit, p: { ...hit.p } });
    }
    return true;
  }

  /** Baskınlar aralıklıdır: önce tıkırtı, sonra duvardan çıkan birkaç böcek, sonra uzun sessizlik. */
  private updateBugs(h: number) {
    this.inv -= h;
    const p = this.pos, deep = p.y < -4.5 && !this.inChamber && p.y > FLOOR_Y + 6;
    if (this.atSurface || this.inChamber) { if (this.bugs.length) this.bugs = []; this.pending = 0; this.hp = Math.max(this.hp, 5); }
    const w = { field: this.field, target: { x: p.x, y: p.y + 0.85, z: p.z }, rnd: this.rnd };
    if (deep) {
      this.waveT -= h;
      if (this.waveT <= 0 && !this.bugs.length && !this.pending) {
        this.pending = this.kills === 0 ? 1 : 2 + ((this.rnd() * (1.2 + layerAt(p.y).id)) | 0);
        this.waveT = 2.6; this.events.push({ t: 'bugWarn' });
      } else if (this.waveT <= 0 && this.pending) {
        const s = spawnPoint(w);
        if (s) { const b = makeBug(this.bugId++, s); this.bugs.push(b); this.pending--; this.events.push({ t: 'bugSpawn', bug: b }); }
        this.waveT = this.pending ? 0.9 : 48 + this.rnd() * 28;
      }
    }
    for (let i = this.bugs.length - 1; i >= 0; i--) {
      const b = this.bugs[i], st = b.state;
      const bite = stepBug(b, w, h);
      if (st === 'gerin' && b.state === 'atla') this.events.push({ t: 'bugLeap', bug: b });
      if (bite && this.inv <= 0) {
        this.hp--; this.inv = 0.9; this.regen = 0;
        const l = Math.hypot(p.x - b.p.x, p.z - b.p.z) || 1; this.vel.x += ((p.x - b.p.x) / l) * 3.5; this.vel.z += ((p.z - b.p.z) / l) * 3.5;
        this.events.push({ t: 'bugBite', bug: b });
        if (this.hp <= 0) { const lost = this.eco.bag.splice(Math.max(0, this.eco.bag.length - 3), 3); this.bugs = []; this.pending = 0; this.waveT = 30; this.events.push({ t: 'ko', lost }); return; }
      }
      if (b.stuck > 5 || b.age > 45 || Math.hypot(b.p.x - p.x, b.p.y - p.y, b.p.z - p.z) > 14) this.bugs.splice(i, 1);
    }
    if (this.hp < 5 && !this.bugs.length && (this.regen += h) > 6) { this.regen = 0; this.hp++; }
  }

  private updateItems(h: number) {
    this.fullCool -= h;
    const p = this.pos, cy = p.y + 0.8;
    for (const it of this.items) {
      if (it.state === 2) continue;
      const dy = it.y - cy;
      if (dy > 7 || dy < -7) continue;
      const dx = it.x - p.x, dz = it.z - p.z, d = Math.hypot(dx, dy, dz);
      if (d > 7) continue;
      const s = this.field.sample(it.x, it.y, it.z);
      if (it.state === 0) {
        if (s < 0.05) { it.state = 1; it.vy = 1.5; this.events.push({ t: 'loose', item: it }); }
        continue;
      }
      const wants = d < 2.3 && (it.memory || !this.eco.full);
      if (wants) {
        const sp = Math.min(1, ((9 - d * 2) * h) / Math.max(d, 0.01));
        it.x -= dx * sp; it.y -= dy * sp; it.z -= dz * sp; it.vy = 0;
        if (d < 0.75) this.take(it);
        continue;
      }
      if (d < 1.6 && this.eco.full && this.fullCool <= 0) { this.fullCool = 4; this.events.push({ t: 'bagFull', item: it }); }
      it.vy = Math.max(-10, it.vy - 12 * h);
      const ny = it.y + it.vy * h;
      if (this.field.sample(it.x, ny - it.r * 0.7, it.z) < 0) it.y = ny;
      else it.vy = it.vy < -2 ? -it.vy * 0.35 : 0;
    }
  }

  private take(it: Item) {
    if (it.memory) { this.memories.push(it.type); it.state = 2; this.events.push({ t: 'memory', item: it }); }
    else if (this.eco.add(it.type)) { it.state = 2; this.events.push({ t: 'collect', item: it }); }
  }

  private updateProgress(h: number) {
    const y = this.pos.y;
    this.deepest = Math.min(this.deepest, y);
    const L = layerAt(y).id;
    if (L > this.seenLayer) { this.seenLayer = L; this.events.push({ t: 'layer', layer: L }); }
    if (this.inChamber && !this.seenChamber) { this.seenChamber = true; this.events.push({ t: 'chamber' }); }
    if (this.atSurface) { this.battery = this.eco.lamp.seconds; this.lowWarned = false; this.dead = false; return; }
    // Yüzük odası kendi ışığını taşır; orada pil harcanmaz.
    if (this.inChamber) { this.battery = Math.max(this.battery, 5); return; }
    this.battery = Math.max(0, this.battery - h);
    if (!this.lowWarned && this.batteryRatio < 0.22) { this.lowWarned = true; this.events.push({ t: 'lowBattery' }); }
    if (this.battery === 0 && !this.dead) { this.dead = true; this.events.push({ t: 'batteryDead' }); }
  }

  /** Beldeki yün ip: her zaman, bedelsiz yüzeye çeker. */
  pullUp() {
    if (this.pos.y < -3) this.lastDeep = { ...this.pos };
    Object.assign(this.pos, SPAWN);
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.battery = this.eco.lamp.seconds; this.dead = false; this.lowWarned = false;
    this.bugs = []; this.pending = 0; this.hp = 5; this.waveT = Math.max(this.waveT, 15);
  }
  /** İple en son kaldığın yere iner. */
  goDown(): boolean {
    if (!this.lastDeep || !this.atSurface) return false;
    Object.assign(this.pos, this.lastDeep);
    this.vel.x = this.vel.y = this.vel.z = 0;
    return true;
  }
  takeRing(): boolean {
    if (!this.nearRing || this.finished) return false;
    this.finished = true;
    this.events.push({ t: 'ring' });
    return true;
  }
  /** Yakındaki en yakın alınmamış anı (müzik kutusu sesi için). */
  nearestMemory(max: number): { item: Item; d: number } | null {
    let best: Item | null = null, bd = max;
    for (const it of this.items) {
      if (!it.memory) break;
      if (it.state === 2) continue;
      const d = Math.hypot(it.x - this.pos.x, it.y - this.pos.y - 0.8, it.z - this.pos.z);
      if (d < bd) { bd = d; best = it; }
    }
    return best && { item: best, d: bd };
  }
  get layerName() { return LAYERS[layerAt(this.pos.y).id].name; }
}
