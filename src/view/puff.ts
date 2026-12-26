import * as THREE from 'three';

/** Şişkin yastık: köşeleri yumuşak bir üst-elipsoit. n büyüdükçe kutuya, küçüldükçe topa yaklaşır. */
export interface Puff { w: number; h: number; d: number; n: number; seam?: 'yatay' | 'dik'; tufts?: [number, number][]; fold?: number }
const cache = new Map<string, THREE.BufferGeometry>();
export function puff(o: Puff, scale = 0.95): THREE.BufferGeometry {
  const key = JSON.stringify([o, scale]), old = cache.get(key); if (old) return old;
  const { w, h, d, n, seam, tufts = [], fold = 0.006 } = o, S = 34, g = new THREE.BoxGeometry(2, 2, 2, S, S, S), p = g.attributes.position, face = g.attributes.normal.clone(), uv = g.attributes.uv, ids = new Map<string, number>(), id: number[] = [];
  for (let i = 0; i < p.count; i++) {
    // Köşelere sık örnek: yuvarlaklık pürüzsüz kalsın.
    const e = (v: number) => Math.sin((v * Math.PI) / 2) * 0.55 + v * 0.45, x = e(p.getX(i)), y = e(p.getY(i)), z = e(p.getZ(i)), k = (Math.abs(x) ** n + Math.abs(y) ** n + Math.abs(z) ** n) ** (-1 / n);
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 500)).join(); if (!ids.has(key)) ids.set(key, ids.size); id.push(ids.get(key)!);
    let X = (x * k * w) / 2, Y = (y * k * h) / 2, Z = (z * k * d) / 2;
    const pinch = seam ? 0.022 * Math.exp(-(((seam === 'yatay' ? Y : Z) / 0.028) ** 2)) : 0, wr = fold * (Math.sin(X * 9 + Math.sin(Z * 7 + Y * 5) * 1.6) * Math.sin(Y * 11 + Z * 8 + X * 2) + 0.5 * Math.sin(X * 21 + Y * 17 - Z * 13)), s = 1 + (wr - pinch) / (Math.min(w, h, d) * 0.5);
    if (seam === 'yatay') { X -= Math.sign(X) * pinch * Math.min(1, Math.abs(X) / (w * 0.4)); Z -= Math.sign(Z) * pinch * Math.min(1, Math.abs(Z) / (d * 0.4)); Y *= 1 + wr / (h * 0.5); } else { X *= s; Y *= s; Z *= 1 + wr / (d * 0.5); }
    if (Z > 0) for (const [tx, ty] of tufts) { const r = Math.hypot(X - tx, Y - ty); Z -= 0.075 * Math.exp(-((r / 0.075) ** 2)) + 0.028 * Math.exp(-((r / 0.2) ** 2)); }
    p.setXYZ(i, X, Y, Z);
  }
  const N = new Float32Array(ids.size * 3), ix = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; a.fromBufferAttribute(p, t[0]); b.fromBufferAttribute(p, t[1]).sub(a); c.fromBufferAttribute(p, t[2]).sub(a); b.cross(c); for (const v of t) { N[id[v] * 3] += b.x; N[id[v] * 3 + 1] += b.y; N[id[v] * 3 + 2] += b.z; } }
  for (let i = 0; i < p.count; i++) {
    a.set(N[id[i] * 3], N[id[i] * 3 + 1], N[id[i] * 3 + 2]).normalize(); g.attributes.normal.setXYZ(i, a.x, a.y, a.z);
    const fx = Math.abs(face.getX(i)) > 0.5, fy = Math.abs(face.getY(i)) > 0.5; // Desen ana yüzden yanlara kesilmeden katlanır (üst ya da ön yüz ana yüzdür).
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 2 ** (-1 / n) / 2, top = seam === 'yatay', D = top ? y : z, E = (top ? h : d) * q - D, V = top ? z : y, vh = top ? d : h;
    if (fx) uv.setXY(i, Math.sign(x) * (w * q + E) * scale, V * scale); else if (top ? !fy : fy) uv.setXY(i, x * scale, Math.sign(V) * (vh * q + E) * scale); else uv.setXY(i, x * scale, V * scale);
  }
  cache.set(key, g); return g;
}
/** Yastığın üst yüzünün yüksekliği (merkeze göre). */
export const puffTop = (o: Puff, x: number, z: number) => (o.h / 2) * Math.max(0, 1 - Math.abs((2 * x) / o.w) ** o.n - Math.abs((2 * z) / o.d) ** o.n) ** (1 / o.n);
/** Dikiş boyunca dönen fitil. */
export function welt(o: Puff, r = 0.015): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [], q = 2 / o.n, f = (v: number) => Math.sign(v) * Math.abs(v) ** q, up = o.seam === 'dik';
  for (let i = 0; i < 96; i++) { const t = (i / 96) * Math.PI * 2, u = f(Math.cos(t)) * (o.w / 2 - 0.012), v = f(Math.sin(t)) * ((up ? o.h : o.d) / 2 - 0.012); pts.push(up ? new THREE.Vector3(u, v, 0) : new THREE.Vector3(u, 0, v)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 220, r, 7, true);
}
/** Yastığın önünden tepesine örtülen dantel. */
export function drape(o: Puff, size: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 24, 30), p = g.attributes.position, q = 2 / o.n, f = (v: number) => Math.sign(v) * Math.abs(v) ** q;
  // Kesit eğrisini yay uzunluğuna göre yürü: desen gerilmesin.
  const arc: [number, number, number][] = []; let L = 0; for (let i = 0; i <= 400; i++) { const t = -1.2 + (i / 400) * 3.2, y = f(Math.sin(t)) * (o.h / 2), z = f(Math.cos(t)) * (o.d / 2); if (i) L += Math.hypot(y - arc[i - 1][1], z - arc[i - 1][2]); arc.push([L, y, z]); }
  const mid = arc.findIndex((a) => a[1] > o.h * 0.12), s0 = arc[mid][0];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) * size, s = s0 + p.getY(i) * size, a = arc.find((q2) => q2[0] >= s) ?? arc[400], k = (1 - Math.abs((2 * x) / o.w) ** o.n) ** (1 / o.n), l = 1 + 0.016 / Math.hypot(a[1], a[2]); p.setXYZ(i, x, a[1] * k * l, a[2] * k * l); }
  g.computeVertexNormals(); return g;
}
