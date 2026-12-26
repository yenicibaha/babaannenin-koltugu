import * as THREE from 'three';

type P3 = [number, number, number];
export type Bone = [P3, P3, number, number]; // iki uç ve iki yarıçap
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smoothMin = smin;
/** Ucu ucuna konik kapsül mesafesi. */
export function bone(x: number, y: number, z: number, [a, b, ra, rb]: Bone): number {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}
/** Mesafe işlevinden tek parça, pürüzsüz ağ üretir (el gibi organik biçimler için). steep: f'nin en büyük eğimi; yüzeyden uzak bloklar tek örnekle geçilir. */
export function sculpt(f: (x: number, y: number, z: number) => number, lo: P3, hi: P3, h: number, color: (p: P3, c: THREE.Color) => void, steep = 1.1): THREE.BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  const B = 4, far = 3.7 * h * steep; // blok yarıçapı (1,5·√3) ve bir komşu hücre payı
  for (let bz = 0; bz < nz; bz += B) for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
    const m = f(lo[0] + (bx + 1.5) * h, lo[1] + (by + 1.5) * h, lo[2] + (bz + 1.5) * h), skip = Math.abs(m) > far;
    for (let z = bz; z < Math.min(nz, bz + B); z++) for (let y = by; y < Math.min(ny, by + B); y++) for (let x = bx; x < Math.min(nx, bx + B); x++) D[id(x, y, z)] = skip ? m : f(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
  }
  const vid = new Int32Array(D.length).fill(-1), pos: number[] = [], nor: number[] = [], col: number[] = [], ind: number[] = [], c = new THREE.Color();
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let sx = 0, sy = 0, sz = 0, k = 0;
    for (let q = 0; q < 8; q++) for (let ax = 1; ax < 8; ax <<= 1) {
      if (q & ax) continue;
      const g = (m: number) => D[id(x + (m & 1), y + ((m >> 1) & 1), z + ((m >> 2) & 1))], a = g(q), b = g(q | ax);
      if (a < 0 === b < 0) continue;
      const t = a / (a - b); sx += (q & 1) + (ax === 1 ? t : 0); sy += ((q >> 1) & 1) + (ax === 2 ? t : 0); sz += ((q >> 2) & 1) + (ax === 4 ? t : 0); k++;
    }
    if (!k) continue;
    const p: P3 = [lo[0] + (x + sx / k) * h, lo[1] + (y + sy / k) * h, lo[2] + (z + sz / k) * h], e = h * 0.6;
    const g = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)], l = Math.hypot(g[0], g[1], g[2]) || 1;
    vid[id(x, y, z)] = pos.length / 3; pos.push(...p); nor.push(g[0] / l, g[1] / l, g[2] / l); color(p, c); col.push(c.r, c.g, c.b);
  }
  const quad = (a: number, b: number, e: number, d: number, s: boolean) => { if (a < 0 || b < 0 || e < 0 || d < 0) return; if (s) ind.push(a, b, e, a, e, d); else ind.push(a, e, b, a, d, e); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const s = D[id(x, y, z)] < 0, v = (i: number, j: number, k: number) => vid[id(x - i, y - j, z - k)];
    if (s !== D[id(x + 1, y, z)] < 0) quad(v(0, 1, 1), v(0, 0, 1), v(0, 0, 0), v(0, 1, 0), s);
    if (s !== D[id(x, y + 1, z)] < 0) quad(v(1, 0, 1), v(1, 0, 0), v(0, 0, 0), v(0, 0, 1), s);
    if (s !== D[id(x, y, z + 1)] < 0) quad(v(1, 1, 0), v(0, 1, 0), v(0, 0, 0), v(1, 0, 0), s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ind);
  return g;
}
