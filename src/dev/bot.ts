import { FLOOR_Y, RING_POS } from '../core/config';
import type { UpgradeKind } from '../core/economy';
import type { Game } from '../core/game';
import type { Item } from '../core/items';

/** Yalnızca test ve geliştirme modu: oyunu ışınlanmadan, oyuncunun girdileriyle oynar. */
export class Bot {
  trips = 0; log: string[] = [];
  private target: Item | null = null; private tTime = 0; private skip = new Set<number>(); private turn = 0;
  constructor(readonly g: Game) {}

  /** Dükkân ziyareti; tarayıcıda olduğu gibi sat-al-in. */
  shop() {
    const { eco } = this.g;
    this.trips++;
    eco.sellAll();
    const order: UpgradeKind[] = ['tool', 'bag', 'lamp'];
    let bought = true;
    while (bought) {
      bought = false;
      order.sort((a, b) => (eco.next(a)?.cost ?? 1e9) - (eco.next(b)?.cost ?? 1e9));
      for (const k of order) if (eco.buy(k)) { bought = true; break; }
    }
    this.log.push(`${(this.g.time / 60).toFixed(1)} dk | sefer ${this.trips} | derinlik ${(-this.g.deepest).toFixed(0)} | alet ${eco.level.tool} çanta ${eco.level.bag} fener ${eco.level.lamp} | ${eco.money} düğme`);
  }

  /** Bir karelik girdi üretir. 'up' dönerse bot yüzeye çıkmak istiyor, 'ring' dönerse yüzüğün yanında. */
  think(dt: number): 'up' | 'ring' | null {
    const { g } = this, { input } = g, e = g.eye;
    input.up = false; input.fwd = 0; input.side = 0; input.dig = true;
    if (g.pos.y < FLOOR_Y + 5) {
      input.dig = !g.inChamber;
      if (g.nearRing) { input.fwd = 0; return 'ring'; }
      this.aim(RING_POS.x - e.x, RING_POS.y - e.y, RING_POS.z - e.z); input.fwd = 1;
      return null;
    }
    const bug = g.bugs.map((b) => ({ b, d: Math.hypot(b.p.x - e.x, b.p.y - e.y, b.p.z - e.z) })).sort((a, c) => a.d - c.d)[0];
    if (bug && bug.d < 4 && bug.b.state !== 'cikis') { this.aim(bug.b.p.x - e.x, bug.b.p.y - e.y, bug.b.p.z - e.z); return null; }
    if (!g.atSurface && (g.eco.full || g.batteryRatio < 0.08)) return 'up';
    if (g.atSurface && g.pos.z < -3.2) { this.aim(-g.pos.x, 0, 8); input.fwd = 1; input.dig = false; return null; }
    this.tTime += dt;
    if (this.target && (this.target.state === 2 || this.tTime > 9)) { this.skip.add(this.target.id); this.target = null; }
    if (!this.target) {
      let bd = 99;
      for (const it of g.items) {
        if (it.state === 2 || this.skip.has(it.id)) continue;
        const dx = it.x - e.x, dy = it.y - e.y, dz = it.z - e.z, d = Math.hypot(dx, dy, dz);
        if (dy > 0.3 || d > (it.memory ? 6 : g.eco.lamp.sense)) continue;
        const s = it.memory ? d * 0.4 : d;
        if (s < bd) { bd = s; this.target = it; }
      }
      this.tTime = 0;
    }
    if (this.target) {
      const t = this.target, dx = t.x - e.x, dy = t.y - e.y, dz = t.z - e.z, h = Math.hypot(dx, dz);
      this.aim(dx, dy, dz);
      if (h > 0.4) input.fwd = 1;
      if (this.tTime > 5 && Math.sin(this.tTime * 5) > 0.3) input.up = true;
    } else {
      this.turn += dt;
      this.aim(Math.sin(this.turn * 0.8) * 0.5, -1.3, Math.cos(this.turn * 0.8) * 0.5);
      if (Math.sin(this.turn * 2) > 0.4) input.fwd = 0.5;
    }
    return null;
  }
  private aim(dx: number, dy: number, dz: number) {
    const h = Math.hypot(dx, dz);
    if (h > 0.05) this.g.input.yaw = Math.atan2(-dx, -dz);
    this.g.input.pitch = Math.max(-1.5, Math.min(1.5, Math.atan2(dy, h)));
  }
}
