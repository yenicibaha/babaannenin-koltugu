import { BAGS, LAMPS, TOOLS } from './config';
import type { Game } from './game';
import { MEMORIES, TYPE } from './items';
import { clamp } from './rng';

export const SAVE_KEY = 'babaannenin-koltugu:kayit';
interface SaveData {
  v: 1; money: number; earned: number; bag: string[]; level: { tool: number; bag: number; lamp: number };
  taken: string; terrain: string; memories: string[]; deepest: number; seenLayer: number; seenChamber: boolean;
  time: number; digs: number; lastDeep: [number, number, number] | null; count: number;
}
const b64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function serialize(g: Game): string {
  const taken = new Uint8Array(Math.ceil(g.items.length / 8));
  for (const it of g.items) if (it.state === 2) taken[it.id >> 3] |= 1 << (it.id & 7);
  const deep = g.pos.y < -3 ? g.pos : g.lastDeep;
  const d: SaveData = {
    v: 1, money: g.eco.money, earned: g.eco.earned, bag: g.eco.bag, level: g.eco.level,
    taken: b64(taken), terrain: b64(g.field.encodeDiff()), memories: g.memories, deepest: g.deepest,
    seenLayer: g.seenLayer, seenChamber: g.seenChamber, time: g.time, digs: g.digs, count: g.items.length,
    lastDeep: deep ? [deep.x, deep.y, deep.z] : null,
  };
  return JSON.stringify(d);
}

/** Kaydı yeni bir oyuna uygular. Bozuk ya da uyumsuz kayıtta false döner, oyuna dokunmaz. Oyuncu yüzeyde başlar. */
export function deserialize(g: Game, raw: string): boolean {
  try {
    const d = JSON.parse(raw) as SaveData;
    if (d.v !== 1 || d.count !== g.items.length) return false;
    const taken = unb64(d.taken), terrain = unb64(d.terrain);
    const num = (n: unknown) => { if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error('sayı'); return n; };
    const money = Math.max(0, num(d.money)), earned = Math.max(0, num(d.earned));
    const level = { tool: clamp(num(d.level.tool) | 0, 0, TOOLS.length - 1), bag: clamp(num(d.level.bag) | 0, 0, BAGS.length - 1), lamp: clamp(num(d.level.lamp) | 0, 0, LAMPS.length - 1) };
    const bag = d.bag.filter((id) => TYPE.has(id)).slice(0, BAGS[level.bag].slots);
    const memories = d.memories.filter((id) => MEMORIES.some((m) => m.id === id));
    const time = num(d.time), digs = num(d.digs), deepest = num(d.deepest), seenLayer = num(d.seenLayer);
    const lastDeep = d.lastDeep ? { x: num(d.lastDeep[0]), y: num(d.lastDeep[1]), z: num(d.lastDeep[2]) } : null;
    g.field.applyDiff(terrain);
    for (const it of g.items) {
      it.state = taken[it.id >> 3] & (1 << (it.id & 7)) ? 2 : 0;
      it.x = it.hx; it.y = it.hy; it.z = it.hz; it.vy = 0;
    }
    Object.assign(g, { memories, time, digs, deepest, seenLayer, seenChamber: !!d.seenChamber, lastDeep: null, finished: false });
    Object.assign(g.eco, { money, earned, level, bag });
    g.pullUp();
    g.lastDeep = lastDeep;
    return true;
  } catch { return false; }
}
