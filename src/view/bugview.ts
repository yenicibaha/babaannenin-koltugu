import * as THREE from 'three';
import { BUG_KINDS, type Bug } from '../core/bugs';
import { sculpt } from './sculpt';

const COL = [[0xc2703a, 0x7d3a1c], [0x9a3b22, 0x4f170f], [0x6e1f1f, 0x2b0c10]];
let body: THREE.BufferGeometry[] | null = null;
const legG = new THREE.CapsuleGeometry(0.045, 0.42, 3, 6).translate(0, 0.21, 0), shinG = new THREE.CapsuleGeometry(0.032, 0.46, 3, 6).translate(0, 0.23, 0), ballG = new THREE.SphereGeometry(1, 14, 10);
const dark = new THREE.MeshStandardMaterial({ color: 0x2b1310, roughness: 0.6 }), white = new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.3 }), black = new THREE.MeshStandardMaterial({ color: 0x120808, roughness: 0.2 });
/** Yassı, boğumlu oval gövde; -z ileri. */
function bodies() {
  return (body ??= COL.map(([a, b]) => {
    const A = new THREE.Color(a), B = new THREE.Color(b), band = (z: number) => Math.sin(z * 17);
    return sculpt((x, y, z) => {
      const w = 0.72 - Math.max(0, -z) * 0.28, ab = Math.hypot(x / w, y / (y > 0 ? 0.4 : 0.22), (z - 0.18) / 0.86), head = Math.hypot(x / 0.3, y / 0.24, (z + 0.76) / 0.26);
      return Math.min((ab - 1) * 0.36 - (z > -0.35 ? 0.018 * band(z) : 0), (head - 1) * 0.24);
    }, [-0.85, -0.35, -1.12], [0.85, 0.55, 1.15], 0.055, ([x, , z], c) => { c.copy(A).lerp(B, z < -0.5 ? 0.75 : 0.5 - 0.5 * band(z) * 0.9 + Math.abs(x) * 0.25); }, 2.2);
  }));
}
export function bugModel(kind: number): THREE.Group {
  const g = new THREE.Group(), b = new THREE.Mesh(bodies()[kind], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, emissive: 0xffffff, emissiveIntensity: 0 })); b.name = 'govde'; g.add(b);
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, row = (i / 2) | 0, hip = new THREE.Group(), thigh = new THREE.Mesh(legG, dark), shin = new THREE.Mesh(shinG, dark);
    hip.name = 'bacak'; hip.position.set(s * 0.5, 0, -0.35 + row * 0.38); hip.rotation.y = s * (row - 1) * -0.5; thigh.rotation.z = -s * 1.05; shin.position.set(s * 0.38, 0.22, 0); shin.rotation.z = -s * 2.6; hip.add(thigh, shin); hip.userData = { s, row }; g.add(hip);
  }
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(ballG, white), p = new THREE.Mesh(ballG, black), br = new THREE.Mesh(legG, dark), an = new THREE.Mesh(shinG, dark);
    e.scale.setScalar(0.12); e.position.set(s * 0.19, 0.14, -0.88); p.scale.setScalar(0.06); p.position.set(s * 0.18, 0.15, -0.98); br.scale.set(0.8, 0.5, 0.8); br.position.set(s * 0.32, 0.31, -0.93); br.rotation.z = s * 1.95 - (s > 0 ? 0 : Math.PI) * 0; an.position.set(s * 0.12, 0.1, -0.95); an.rotation.set(-0.9, 0, -s * 0.6);
    br.rotation.z = s * 1.2; br.position.set(s * 0.08, 0.2, -0.95); g.add(e, p, br, an);
  }
  return g;
}
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
export class BugViews {
  readonly group = new THREE.Group(); private live = new Map<number, THREE.Group>(); private pool: THREE.Group[][] = [[], [], []];
  update(bugs: Bug[], alpha: number, t: number, dt: number) {
    for (const [id, o] of this.live) if (!bugs.some((b) => b.id === id)) { this.group.remove(o); this.live.delete(id); this.pool[o.userData.kind].push(o); }
    for (const b of bugs) {
      let o = this.live.get(b.id); const fresh = !o;
      if (!o) { o = this.pool[b.kind].pop() ?? bugModel(b.kind); o.userData.kind = b.kind; this.live.set(b.id, o); this.group.add(o); }
      const k = alpha; o.position.set(b.prev.x + (b.p.x - b.prev.x) * k, b.prev.y + (b.p.y - b.prev.y) * k, b.prev.z + (b.p.z - b.prev.z) * k);
      Z.set(-b.f.x, -b.f.y, -b.f.z); Y.set(b.n.x, b.n.y, b.n.z); if (b.state === 'atla') Y.lerp(X.set(0, 1, 0), 0.7);
      X.crossVectors(Y, Z); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y).normalize(); Y.crossVectors(Z, X);
      Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); if (fresh) o.quaternion.copy(Q); else o.quaternion.slerp(Q, 1 - Math.exp(-dt * 11));
      const r = BUG_KINDS[b.kind].r * 1.15, sq = b.state === 'gerin' ? Math.min(1, b.t / 0.3) * 0.3 : b.hit * 0.35; o.scale.set(r * (1 + sq * 0.4), r * (1 - sq), r * (1 + (b.state === 'atla' ? 0.12 : 0)));
      const run = b.state === 'yuru' || b.state === 'kac' ? 24 : b.state === 'cikis' ? 30 : 6;
      for (const c of o.children) if (c.name === 'bacak') { const { s, row } = c.userData as { s: number; row: number }, w = Math.sin(t * run + row * 2.1 + (s > 0 ? Math.PI : 0)); c.rotation.y = s * ((row - 1) * -0.5 + w * 0.32); c.rotation.z = b.state === 'atla' ? s * 0.5 : Math.max(0, w) * s * 0.22; }
      else if (c.name === 'govde') ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = b.hit * 0.7;
    }
  }
}
