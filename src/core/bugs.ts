import { layerAt } from './config';
import type { Field, Vec } from './field';
import { clamp } from './rng';

export interface BugKind { name: string; hp: number; r: number; speed: number; reward: number }
/** Her katmanın kendi tahtakurusu: indikçe irileşir, düğmesi de artar. */
export const BUG_KINDS: BugKind[] = [
  { name: 'Yavru tahtakurusu', hp: 2, r: 0.3, speed: 2.5, reward: 3 },
  { name: 'Tahtakurusu', hp: 4.5, r: 0.38, speed: 2.7, reward: 8 },
  { name: 'Koca tahtakurusu', hp: 9, r: 0.5, speed: 2.5, reward: 20 },
];
/** Aletin böceğe verdiği hasar. */
export const TOOL_DAMAGE = [1, 1.5, 2.3, 3.6, 1];
export type BugState = 'cikis' | 'yuru' | 'gerin' | 'atla' | 'kac';
export interface Bug {
  id: number; kind: number; hp: number; state: BugState; t: number; age: number; stuck: number;
  p: Vec; prev: Vec; v: Vec; n: Vec; f: Vec; hit: number; from: Vec; bit: boolean;
}
export interface BugWorld { field: Field; target: Vec; rnd: () => number }

/** Oyuncunun çevresinde, duvarın içinden çıkılabilecek bir nokta arar. */
export function spawnPoint(w: BugWorld): { p: Vec; n: Vec } | null {
  let best: { p: Vec; n: Vec } | null = null, bd = 1.1;
  for (let i = 0; i < 26; i++) {
    const a = w.rnd() * 6.283, y = w.rnd() * 1.7 - 0.8, c = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y)));
    const d = { x: Math.cos(a) * c, y: clamp(y, -1, 1), z: Math.sin(a) * c }, p = w.field.raycast(w.target, d, 7);
    if (!p || p.y > -1) continue;
    const l = Math.hypot(p.x - w.target.x, p.y - w.target.y, p.z - w.target.z) * (0.7 + w.rnd() * 0.6);
    if (l > bd) { bd = l; best = { p, n: { ...w.field.normal(p.x, p.y, p.z, { x: 0, y: 1, z: 0 }) } }; }
  }
  return best;
}

export function makeBug(id: number, s: { p: Vec; n: Vec }): Bug {
  const kind = layerAt(s.p.y).id;
  return { id, kind, hp: BUG_KINDS[kind].hp, state: 'cikis', t: 0, age: 0, stuck: 0, p: { ...s.p }, prev: { ...s.p }, v: { x: 0, y: 0, z: 0 }, n: { ...s.n }, f: { x: 1, y: 0, z: 0 }, hit: 0, from: { ...s.p }, bit: false };
}

/** Yüzeye yapışarak yürür, yaklaşınca gerinir ve sıçrar. Isırdığı adımda true döner. */
export function stepBug(b: Bug, w: BugWorld, h: number): boolean {
  const K = BUG_KINDS[b.kind], { p, v } = b, T = w.target;
  b.prev.x = p.x; b.prev.y = p.y; b.prev.z = p.z;
  b.t += h; b.age += h; b.hit = Math.max(0, b.hit - h * 5);
  let dx = T.x - p.x, dy = T.y - p.y, dz = T.z - p.z;
  const d = Math.hypot(dx, dy, dz) || 1e-3; dx /= d; dy /= d; dz /= d;
  const go = (s: BugState) => { b.state = s; b.t = 0; };
  if (b.state === 'cikis') { // duvardan sıyrılıp çıkar
    const k = Math.min(1, b.t / 0.7) * (K.r * 1.7) - K.r * 0.8;
    p.x = b.from.x + b.n.x * k; p.y = b.from.y + b.n.y * k; p.z = b.from.z + b.n.z * k;
    if (b.t > 0.7) go('yuru');
    return false;
  }
  if (b.state === 'atla') {
    v.y -= 9 * h;
    p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    let bite = false;
    if (!b.bit && d < K.r + 0.5) { b.bit = true; bite = true; v.x *= -0.6; v.z *= -0.6; v.y = 2.4; }
    if (push(b, w.field, K.r) && b.t > 0.18) go('kac');
    else if (b.t > 1.4) go('kac');
    return bite;
  }
  // Yüzey boyunca hareket
  const s = w.field.sample(p.x, p.y, p.z), n = b.n, q = w.field.normal(p.x, p.y, p.z, { x: 0, y: 1, z: 0 }), k = 1 - Math.exp(-h * 12);
  n.x += (q.x - n.x) * k; n.y += (q.y - n.y) * k; n.z += (q.z - n.z) * k;
  const nl = Math.hypot(n.x, n.y, n.z) || 1; n.x /= nl; n.y /= nl; n.z /= nl;
  const away = b.state === 'kac' ? -1 : 1, dn = dx * n.x + dy * n.y + dz * n.z;
  let tx = (dx - dn * n.x) * away, ty = (dy - dn * n.y) * away, tz = (dz - dn * n.z) * away;
  const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
  const sp = b.state === 'gerin' ? 0 : K.speed * (b.state === 'kac' ? 0.8 : 1), a = 1 - Math.exp(-h * 9);
  v.x += (tx * sp - v.x) * a; v.y += (ty * sp - v.y) * a; v.z += (tz * sp - v.z) * a;
  p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
  const gap = -s - K.r * 0.62; // yüzeye yapış
  const pull = clamp(gap, -0.2, 0.2) * Math.min(1, h * 16); p.x -= q.x * pull; p.y -= q.y * pull; p.z -= q.z * pull;
  if (gap > 0.5) p.y -= 4 * h;
  push(b, w.field, K.r * 0.5);
  if (sp > 0) { b.f.x += (tx - b.f.x) * a; b.f.y += (ty - b.f.y) * a; b.f.z += (tz - b.f.z) * a; }
  const moved = Math.hypot(p.x - b.prev.x, p.y - b.prev.y, p.z - b.prev.z);
  b.stuck = b.state === 'yuru' && moved < K.speed * h * 0.3 ? b.stuck + h : Math.max(0, b.stuck - h);
  if (b.state === 'yuru' && d < 2.3 && b.t > 0.5 && !w.field.raycast(p, { x: dx, y: dy, z: dz }, d - 0.3)) go('gerin');
  else if (b.state === 'gerin') { b.f.x = dx; b.f.y = dy; b.f.z = dz; if (b.t > 0.42) { go('atla'); b.bit = false; v.x = dx * 6.6; v.y = dy * 6.6 + 1.3; v.z = dz * 6.6; } }
  else if (b.state === 'kac' && b.t > 1.1) go('yuru');
  return false;
}
function push(b: Bug, f: Field, r: number): boolean {
  const d = f.sample(b.p.x, b.p.y, b.p.z) + r;
  if (d <= 0) return false;
  const q = f.normal(b.p.x, b.p.y, b.p.z, { x: 0, y: 1, z: 0 });
  b.p.x += q.x * d; b.p.y += q.y * d; b.p.z += q.z * d;
  return true;
}
