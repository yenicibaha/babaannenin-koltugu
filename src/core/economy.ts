import { BAGS, LAMPS, TOOLS } from './config';
import { TYPE } from './items';

export type UpgradeKind = 'tool' | 'bag' | 'lamp';
export const UPGRADES = { tool: TOOLS, bag: BAGS, lamp: LAMPS } as const;

/** Envanter ve düğme (para) hesabı. */
export class Economy {
  money = 0;
  earned = 0;
  bag: string[] = [];
  level: Record<UpgradeKind, number> = { tool: 0, bag: 0, lamp: 0 };

  get tool() { return TOOLS[this.level.tool]; }
  get lamp() { return LAMPS[this.level.lamp]; }
  get capacity() { return BAGS[this.level.bag].slots; }
  get full() { return this.bag.length >= this.capacity; }
  get bagValue() { return this.bag.reduce((s, id) => s + (TYPE.get(id)?.value ?? 0), 0); }

  add(id: string): boolean {
    if (this.full || !TYPE.has(id)) return false;
    this.bag.push(id);
    return true;
  }
  sellAll(): number {
    const v = this.bagValue;
    this.money += v; this.earned += v;
    this.bag = [];
    return v;
  }
  /** Çantadaki bir türden tek eşya satar. */
  sellOne(id: string): number {
    const i = this.bag.indexOf(id);
    if (i < 0) return 0;
    this.bag.splice(i, 1);
    const v = TYPE.get(id)!.value;
    this.money += v; this.earned += v;
    return v;
  }
  next(kind: UpgradeKind) { return UPGRADES[kind][this.level[kind] + 1] ?? null; }
  canBuy(kind: UpgradeKind) { const n = this.next(kind); return !!n && this.money >= n.cost; }
  buy(kind: UpgradeKind): boolean {
    const n = this.next(kind);
    if (!n || this.money < n.cost) return false;
    this.money -= n.cost;
    this.level[kind]++;
    return true;
  }
}
