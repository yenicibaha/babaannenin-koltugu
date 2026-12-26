import { CHUNK, CX, CZ, NX, NY, NZ, V, X0, Y0, Z0 } from './config';
import type { Field } from './field';

export interface MeshData { position: Float32Array; normal: Float32Array; index: Uint32Array }
const S = CHUNK + 1; // komşudan bir hücre payı
const vid = new Int32Array(S * S * S);
const c = new Float32Array(8);

/** Yüzey ağı (naive surface nets). Köşe ve normal yalnızca hücrenin kendi 8 noktasından çıkar; parçalar arası dikiş görünmez. */
export function meshChunk(f: Field, chunk: number): MeshData | null {
  const ox = (chunk % CX) * CHUNK, oz = (((chunk / CX) | 0) % CZ) * CHUNK, oy = ((chunk / (CX * CZ)) | 0) * CHUNK;
  const d = f.data, dx = f.idx(1, 0, 0), dy = f.idx(0, 1, 0), dz = f.idx(0, 0, 1);
  const pos: number[] = [], nor: number[] = [], ind: number[] = [];
  vid.fill(-1);
  for (let j = 0; j < S; j++) for (let k = 0; k < S; k++) for (let i = 0; i < S; i++) {
    const x = ox + i - 1, y = oy + j - 1, z = oz + k - 1;
    if (x < 0 || y < 0 || z < 0 || x >= NX || y >= NY || z >= NZ) continue;
    const b = f.idx(x, y, z);
    let mask = 0;
    for (let q = 0; q < 8; q++) {
      c[q] = d[b + (q & 1 ? dx : 0) + (q & 2 ? dy : 0) + (q & 4 ? dz : 0)] - 128;
      if (c[q] > 0) mask |= 1 << q;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let q = 0; q < 8; q++) for (let ax = 1; ax < 8; ax <<= 1) {
      if (q & ax) continue;
      const a = c[q], e = c[q | ax];
      if (a > 0 === e > 0) continue;
      const t = a / (a - e);
      sx += (q & 1) + (ax === 1 ? t : 0); sy += ((q >> 1) & 1) + (ax === 2 ? t : 0); sz += ((q >> 2) & 1) + (ax === 4 ? t : 0);
      n++;
    }
    sx /= n; sy /= n; sz /= n;
    let gx = 0, gy = 0, gz = 0;
    for (let q = 0; q < 8; q++) {
      const wx = q & 1 ? sx : 1 - sx, wy = q & 2 ? sy : 1 - sy, wz = q & 4 ? sz : 1 - sz;
      gx -= (q & 1 ? 1 : -1) * wy * wz * c[q]; gy -= (q & 2 ? 1 : -1) * wx * wz * c[q]; gz -= (q & 4 ? 1 : -1) * wx * wy * c[q];
    }
    const l = Math.hypot(gx, gy, gz) || 1;
    vid[i + S * (k + S * j)] = pos.length / 3;
    pos.push(X0 + (x + sx) * V, Y0 + (y + sy) * V, Z0 + (z + sz) * V);
    nor.push(gx / l, gy / l, gz / l);
  }
  const quad = (a: number, b: number, e: number, g: number, flip: boolean) => {
    if (a < 0 || b < 0 || e < 0 || g < 0) return;
    if (flip) ind.push(a, e, b, a, g, e); else ind.push(a, b, e, a, e, g);
  };
  const at = (i: number, j: number, k: number) => vid[i + S * (k + S * j)];
  for (let j = 1; j < S; j++) for (let k = 1; k < S; k++) for (let i = 1; i < S; i++) {
    const x = ox + i - 1, y = oy + j - 1, z = oz + k - 1, b = f.idx(x, y, z), s = d[b] > 128;
    if (s !== d[b + dx] > 128) quad(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), !s);
    if (s !== d[b + dy] > 128) quad(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), !s);
    if (s !== d[b + dz] > 128) quad(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), !s);
  }
  if (!ind.length) return null;
  return { position: Float32Array.from(pos), normal: Float32Array.from(nor), index: Uint32Array.from(ind) };
}
