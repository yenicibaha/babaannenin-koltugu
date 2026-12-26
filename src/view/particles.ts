import * as THREE from 'three';
import type { Vec } from '../core/field';
import { glowTex } from './textures';

const N = 420, D = 90;
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; life: number; rx: number; ry: number; w: number }
/** Kırıntılar tek çizim çağrısıyla (InstancedMesh), toz bulutları noktalarla çizilir. */
export class Particles {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh; private ps: P[] = []; private i = 0;
  private dust: THREE.Points; private dp = new Float32Array(D * 3); private dc = new Float32Array(D * 4); private dv: { v: Vec; life: number; max: number; a: number }[] = []; private di = 0;
  private o = new THREE.Object3D(); private col = new THREE.Color();
  constructor(private solid: (x: number, y: number, z: number) => number) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.8, 0), new THREE.MeshStandardMaterial({ roughness: 0.9 }), N);
    this.mesh.frustumCulled = false;
    this.o.scale.setScalar(0); this.o.updateMatrix();
    for (let i = 0; i < N; i++) { this.ps.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, life: 0, rx: 0, ry: 0, w: 0 }); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, this.col); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.dp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.dc, 4));
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, map: glowTex(), vertexColors: true, transparent: true, depthWrite: false }));
    this.dust.frustumCulled = false;
    for (let i = 0; i < D; i++) this.dv.push({ v: { x: 0, y: 0, z: 0 }, life: 0, max: 1, a: 0 });
    this.group.add(this.mesh, this.dust);
  }
  burst(p: Vec, n: Vec, colors: number[], count: number, speed = 3.2, size = 0.06) {
    for (let k = 0; k < count; k++) {
      const q = this.ps[this.i], r = () => Math.random() - 0.5;
      q.x = p.x + r() * 0.5; q.y = p.y + r() * 0.5; q.z = p.z + r() * 0.5;
      const sp = speed * (0.4 + Math.random());
      q.vx = n.x * sp + r() * 3; q.vy = n.y * sp + r() * 3 + 1.2; q.vz = n.z * sp + r() * 3;
      q.s = size * (0.25 + Math.random() ** 2 * 0.8); q.life = 0.9 + Math.random() * 1.1; q.rx = Math.random() * 6; q.ry = Math.random() * 6; q.w = r() * 16;
      this.mesh.setColorAt(this.i, this.col.setHex(colors[(Math.random() * colors.length) | 0]));
      this.i = (this.i + 1) % N;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  puff(p: Vec, n: Vec, color: number, count = 3, a = 0.2) {
    this.col.setHex(color);
    for (let k = 0; k < count; k++) {
      const i = this.di, d = this.dv[i], r = () => Math.random() - 0.5;
      this.dp.set([p.x + n.x * 0.2 + r() * 0.5, p.y + n.y * 0.2 + r() * 0.5, p.z + n.z * 0.2 + r() * 0.5], i * 3);
      this.dc.set([this.col.r, this.col.g, this.col.b, a], i * 4);
      d.v.x = n.x * 0.7 + r(); d.v.y = n.y * 0.7 + r() + 0.25; d.v.z = n.z * 0.7 + r(); d.life = d.max = 0.7 + Math.random() * 0.8; d.a = a;
      this.di = (this.di + 1) % D;
    }
  }
  update(dt: number) {
    for (let i = 0; i < N; i++) {
      const q = this.ps[i];
      if (q.life <= 0) continue;
      q.life -= dt; q.vy -= 12 * dt;
      const nx = q.x + q.vx * dt, ny = q.y + q.vy * dt, nz = q.z + q.vz * dt;
      if (this.solid(nx, ny, nz) > 0.03) { q.vx *= 0.4; q.vz *= 0.4; q.vy = -q.vy * 0.25; q.w *= 0.5; } else { q.x = nx; q.y = ny; q.z = nz; }
      q.rx += q.w * dt; q.ry += q.w * 0.7 * dt;
      this.o.position.set(q.x, q.y, q.z); this.o.rotation.set(q.rx, q.ry, 0); this.o.scale.setScalar(q.life <= 0 ? 0 : q.s * Math.min(1, q.life * 3)); this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < D; i++) {
      const d = this.dv[i];
      if (d.life <= 0) continue;
      d.life -= dt; const k = Math.exp(-dt * 2.2); d.v.x *= k; d.v.y *= k; d.v.z *= k;
      this.dp[i * 3] += d.v.x * dt; this.dp[i * 3 + 1] += d.v.y * dt; this.dp[i * 3 + 2] += d.v.z * dt;
      this.dc[i * 4 + 3] = Math.max(0, d.a * (d.life / d.max));
    }
    this.dust.geometry.attributes.position.needsUpdate = true; this.dust.geometry.attributes.color.needsUpdate = true;
  }
}
