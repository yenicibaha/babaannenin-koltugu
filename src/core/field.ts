import { BEAMS, BEAM_R, CHUNK, chamberDist, CX, CY, CZ, FLOOR_Y, HALF, NX, NY, NZ, SHOP_SLAB, V, X0, Y0, Y_TOP, Z0 } from './config';
import { clamp, mulberry } from './rng';

export interface Vec { x: number; y: number; z: number }
const SX = NX + 1, SY = NY + 1, SZ = NZ + 1;
const K = 80; // 1 birim mesafe kaç bayt adımı
const REACH = 1.6; // kırpılmış mesafe alanının menzili

/**
 * Arazi: işaretli mesafe alanı (pozitif = dolu) bayt olarak tutulur.
 * Kazmak, alandan küre çıkarmaktır; yüzey bu yüzden her darbede pürüzsüz kalır.
 */
export class Field {
  readonly data = new Uint8Array(SX * SY * SZ);
  readonly original: Uint8Array;
  readonly dirty = new Set<number>();
  readonly caves: { x: number; y: number; z: number; r: number }[] = [];

  constructor(seed = 1964) {
    const rnd = mulberry(seed);
    for (let i = 0; i < 16; i++) {
      this.caves.push({ x: (rnd() - 0.5) * 11, y: -7 - i * 3.5 - rnd() * 1.5, z: (rnd() - 0.5) * 11, r: 1.1 + rnd() * 1.1 });
    }
    for (let y = 0; y < SY; y++) for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
      this.data[this.idx(x, y, z)] = toByte(this.initial(X0 + x * V, Y0 + y * V, Z0 + z * V));
    }
    this.original = this.data.slice();
  }

  idx(x: number, y: number, z: number) { return x + SX * (z + SZ * y); }

  /** İskelet kirişleri (pozitif = tahtanın içi). */
  beamSdf(x: number, y: number, z: number): number {
    let s = -9;
    for (const b of BEAMS) {
      const dy = Math.abs(y - b.y);
      if (dy > 3) continue;
      s = Math.max(s, BEAM_R - Math.max(dy, Math.abs((b.axis === 'x' ? z : x) - b.c)));
    }
    return s;
  }

  /** Hiçbir aletin açamadığı yerler: yan kılıf, tezgâhın altı ve en dip taban. */
  protectedSdf(x: number, y: number, z: number): number { return Math.max(this.shellSdf(x, y, z), this.beamSdf(x, y, z)); }
  /** Kirişler hariç sabit kabuk. */
  shellSdf(x: number, y: number, z: number): number {
    const wob = 0.25 * Math.sin(y * 0.9 + x * 0.7) + 0.18 * Math.sin(z * 1.1 + y * 0.35);
    const wall = Math.max(Math.abs(x), Math.abs(z)) - HALF + wob;
    const slab = Math.min(SHOP_SLAB.z - z, 0.02 - y, y - SHOP_SLAB.yMin);
    return Math.max(wall, slab, FLOOR_Y - y);
  }

  private initial(x: number, y: number, z: number): number {
    const flat = clamp((z - SHOP_SLAB.z) / 2, 0, 1);
    const h = flat * (0.22 * Math.sin(x * 0.9) * Math.cos(z * 0.8) + 0.12 * Math.sin(x * 2.1 + z * 1.7));
    let d = h - y;
    for (const c of this.caves) d = Math.min(d, Math.hypot(x - c.x, (y - c.y) * 1.25, z - c.z) - c.r);
    d = Math.min(d, (chamberDist(x, y, z) - 1) * 3.8);
    return Math.max(d, this.protectedSdf(x, y, z));
  }

  /** Dünya noktasında dolu(+)/boş(−) mesafesi. */
  sample(px: number, py: number, pz: number): number {
    if (py >= Y_TOP - 1e-4) return Math.max(this.protectedSdf(px, Y_TOP, pz), -py);
    const fx = clamp((px - X0) / V, 0, NX - 1e-4), fy = clamp((py - Y0) / V, 0, NY - 1e-4), fz = clamp((pz - Z0) / V, 0, NZ - 1e-4);
    const x = fx | 0, y = fy | 0, z = fz | 0, tx = fx - x, ty = fy - y, tz = fz - z;
    const i = this.idx(x, y, z), d = this.data, sy = SX * SZ;
    const a = (d[i] * (1 - tx) + d[i + 1] * tx) * (1 - tz) + (d[i + SX] * (1 - tx) + d[i + SX + 1] * tx) * tz;
    const j = i + sy;
    const b = (d[j] * (1 - tx) + d[j + 1] * tx) * (1 - tz) + (d[j + SX] * (1 - tx) + d[j + SX + 1] * tx) * tz;
    return (a * (1 - ty) + b * ty - 128) / K;
  }

  /** Yüzeyden boşluğa bakan birim normal. */
  normal(x: number, y: number, z: number, out: Vec): Vec {
    const e = 0.2;
    let nx = this.sample(x - e, y, z) - this.sample(x + e, y, z);
    let ny = this.sample(x, y - e, z) - this.sample(x, y + e, z);
    let nz = this.sample(x, y, z - e) - this.sample(x, y, z + e);
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-5) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
    out.x = nx; out.y = ny; out.z = nz;
    return out;
  }

  raycast(o: Vec, d: Vec, max: number): Vec | null {
    let t = 0;
    while (t < max) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      const s = this.sample(x, y, z);
      if (s >= -0.02) return { x, y, z };
      t += clamp(-s * 0.7, 0.04, 0.6);
    }
    return null;
  }

  /** Küre oyar; çıkarılan yaklaşık hacmi (birim³) döndürür ve etkilenen parçaları işaretler. */
  carve(cx: number, cy: number, cz: number, r: number): number {
    const R = r + REACH;
    const x0 = Math.max(0, Math.ceil((cx - R - X0) / V)), x1 = Math.min(NX, Math.floor((cx + R - X0) / V));
    const y0 = Math.max(0, Math.ceil((cy - R - Y0) / V)), y1 = Math.min(NY, Math.floor((cy + R - Y0) / V));
    const z0 = Math.max(0, Math.ceil((cz - R - Z0) / V)), z1 = Math.min(NZ, Math.floor((cz + R - Z0) / V));
    let removed = 0;
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const wx = X0 + x * V, wy = Y0 + y * V, wz = Z0 + z * V;
      const i = this.idx(x, y, z), old = this.data[i];
      if (old === 0) continue;
      const s = Math.hypot(wx - cx, wy - cy, wz - cz) - r;
      if (s > REACH) continue;
      const v = toByte(Math.max(s, this.protectedSdf(wx, wy, wz)));
      if (v >= old) continue;
      this.data[i] = v;
      removed += clamp((old - 88) / 80, 0, 1) - clamp((v - 88) / 80, 0, 1);
      this.touch(x, y, z);
    }
    return removed * V * V * V;
  }

  private touch(x: number, y: number, z: number) {
    const a = (p: number, n: number) => [clamp(((p - 1) / CHUNK) | 0, 0, n - 1), clamp(((p + 1) / CHUNK) | 0, 0, n - 1)];
    const [xa, xb] = a(x, CX), [ya, yb] = a(y, CY), [za, zb] = a(z, CZ);
    for (let j = ya; j <= yb; j++) for (let k = za; k <= zb; k++) for (let i = xa; i <= xb; i++) this.dirty.add(i + CX * (k + CZ * j));
  }

  markAll() { for (let i = 0; i < CX * CY * CZ; i++) this.dirty.add(i); }

  /** Yalnızca değişen vokselleri yazar: [atla:varint][say:varint][baytlar…]. */
  encodeDiff(): Uint8Array {
    const out: number[] = [];
    const vi = (n: number) => { while (n > 127) { out.push((n & 127) | 128); n >>>= 7; } out.push(n); };
    const d = this.data, o = this.original;
    let i = 0, last = 0;
    while (i < d.length) {
      if (d[i] === o[i]) { i++; continue; }
      const s = i;
      while (i < d.length && d[i] !== o[i]) i++;
      vi(s - last); vi(i - s);
      for (let k = s; k < i; k++) out.push(d[k]);
      last = i;
    }
    return Uint8Array.from(out);
  }

  applyDiff(b: Uint8Array) {
    const next = this.original.slice();
    let p = 0, i = 0;
    const vi = () => { let n = 0, s = 0, c: number; do { if (p >= b.length) throw new Error('bozuk arazi kaydı'); c = b[p++]; n |= (c & 127) << s; s += 7; } while (c & 128); return n; };
    while (p < b.length) {
      i += vi();
      const n = vi();
      if (i + n > next.length || p + n > b.length) throw new Error('bozuk arazi kaydı');
      next.set(b.subarray(p, p + n), i);
      p += n; i += n;
    }
    // Kirişler gelmeden önce tutulmuş kayıtlarda da iskelet yerinde dursun.
    for (let y = 0; y < SY; y++) {
      const wy = Y0 + y * V;
      if (!BEAMS.some((m) => Math.abs(m.y - wy) < BEAM_R + 0.8)) continue;
      for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) { const s = this.beamSdf(X0 + x * V, wy, Z0 + z * V); if (s > -0.8) { const q = this.idx(x, y, z), v = toByte(s); if (v > next[q]) next[q] = v; } }
    }
    this.data.set(next);
    this.markAll();
  }
}

function toByte(s: number) { return clamp(Math.round(128 + s * K), 0, 255); }
