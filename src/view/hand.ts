import * as THREE from 'three';
import { bone, sculpt, smoothMin, type Bone } from './sculpt';
import { canvasTex } from './textures';

type P3 = [number, number, number];
interface Pose { fingers: Bone[][]; thumb: Bone[]; palm: Bone[]; nails: { p: P3; n: P3; d: P3; r: number }[]; wrist: P3; arm: P3 }

/** Sap z ekseninden geçer (yarıçap ~0,035). Parmaklar sapın üstünden dolanıp altta kapanır, başparmak sol üstte uzanır. */
function gripPose(): Pose {
  const fingers: Bone[][] = [], R = [0.0255, 0.028, 0.0285, 0.027];
  for (let i = 0; i < 4; i++) {
    const z = 0.084 - i * 0.058, r = R[i], q = 0.036 + r, s = z * 0.12;
    const k: P3 = [0.092 - s, 0.066, z + 0.006], a: P3 = [0.012, q + 0.03, z - 0.004], b: P3 = [-q - 0.006, 0.012, z - 0.006], c: P3 = [-0.02, -q + 0.002, z - 0.002];
    fingers.push([[k, a, r * 1.12, r * 1.04], [a, b, r * 1.04, r * 0.97], [b, c, r * 0.97, r * 0.86]]);
  }
  return {
    fingers,
    thumb: [[[0.075, -0.03, 0.17], [0.0, 0.035, 0.168], 0.04, 0.034], [[0.0, 0.035, 0.168], [-0.05, 0.068, 0.105], 0.034, 0.031], [[-0.05, 0.068, 0.105], [-0.052, 0.073, 0.045], 0.031, 0.025]],
    palm: [[[0.09, 0.03, 0.095], [0.09, 0.03, -0.075], 0.043, 0.037], [[0.1, -0.02, 0.13], [0.092, -0.03, -0.05], 0.05, 0.036], [[0.1, 0.0, 0.12], [0.135, -0.045, 0.235], 0.058, 0.05], [[0.135, -0.045, 0.235], [0.2, -0.12, 0.4], 0.049, 0.054]],
    nails: [{ p: [-0.056, 0.0975, 0.047], n: [-0.12, 1, -0.1], d: [0, -0.1, -1], r: 0.0165 }],
    wrist: [0.165, -0.08, 0.31], arm: [0.36, -0.42, 0.83],
  };
}
/** Uzanan el: -z yönüne, sırtı +y. curl parmak uçlarının kıvrımı. */
function reachPose(curl: number): Pose {
  const fingers: Bone[][] = [], nails: Pose['nails'] = [], X = [-0.078, -0.027, 0.027, 0.076];
  // -x tarafı serçe değil işaret olsun diye sıra: işaret, orta, yüzük, serçe
  const len = [0.158, 0.178, 0.163, 0.128], rad = [0.029, 0.03, 0.028, 0.0245];
  for (let i = 0; i < 4; i++) {
    const sp = (i - 1.4) * 0.09, l = len[i], r = rad[i]; let p: P3 = [X[i], 0.012 - Math.abs(i - 1.3) * 0.005, -0.075 + Math.abs(i - 1) * 0.01], ang = 0.1 + curl * 0.15; const seg: Bone[] = [];
    for (let k = 0; k < 3; k++) {
      const s = l * [0.44, 0.31, 0.25][k], q: P3 = [p[0] + Math.sin(sp) * s, p[1] - Math.sin(ang) * s, p[2] - Math.cos(ang) * s];
      seg.push([p, q, r * (1.06 - k * 0.07), r * (0.99 - k * 0.08)]);
      if (k === 2) nails.push({ p: [q[0], q[1] + Math.cos(ang) * r * 0.8, q[2] - Math.sin(ang) * r * 0.8 - 0.004], n: [0, Math.cos(ang), -Math.sin(ang)], d: [Math.sin(sp), -Math.sin(ang), -Math.cos(ang)], r: r * 0.6 });
      p = q; ang += 0.22 + curl * 0.42;
    }
    fingers.push(seg);
  }
  const t: P3[] = [[-0.06, -0.018, 0.06], [-0.125, -0.03, -0.005], [-0.158, -0.036, -0.068], [-0.163, -0.045, -0.12]];
  nails.push({ p: [-0.166, -0.0225, -0.122], n: [-0.25, 1, 0], d: [-0.1, -0.15, -1], r: 0.0165 });
  return {
    fingers, thumb: [[t[0], t[1], 0.043, 0.034], [t[1], t[2], 0.034, 0.03], [t[2], t[3], 0.03, 0.0245]],
    palm: [[[-0.066, 0.004, -0.07], [-0.045, 0, 0.09], 0.036, 0.041], [[-0.024, 0.007, -0.08], [-0.012, 0, 0.1], 0.036, 0.043], [[0.026, 0.006, -0.075], [0.016, 0, 0.1], 0.035, 0.043], [[0.068, 0, -0.062], [0.044, -0.004, 0.09], 0.033, 0.04], [[0, -0.002, 0.09], [0, -0.004, 0.2], 0.056, 0.05], [[0, -0.004, 0.2], [0, -0.004, 0.42], 0.05, 0.056]],
    nails, wrist: [0, -0.004, 0.29], arm: [0, 0, 1],
  };
}

const knit = new Map<number, THREE.MeshStandardMaterial>();
/** Babaanne işi: düz örgü dokusu. */
function knitMat(color: number) {
  let m = knit.get(color); if (m) return m;
  const base = new THREE.Color(color), dk = '#' + base.clone().multiplyScalar(0.55).getHexString(), md = '#' + base.getHexString(), lt = '#' + base.clone().lerp(new THREE.Color(0xffffff), 0.28).getHexString();
  const t = canvasTex(96, 96, (c) => { c.fillStyle = dk; c.fillRect(0, 0, 96, 96); c.lineCap = 'round'; for (let y = -1; y < 5; y++) for (let x = 0; x < 3; x++) for (const s of [-1, 1]) { const cx = x * 32 + 16, cy = y * 24 + 8; for (const [col, w, o] of [[md, 13, 0], [lt, 4, -2]] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(cx + s * 11 + o, cy); c.lineTo(cx + s * 3 + o, cy + 22); c.stroke(); } } }, true);
  t.repeat.set(9, 11);
  knit.set(color, (m = new THREE.MeshStandardMaterial({ map: t, roughness: 1 }))); return m;
}
function sleeve(p: Pose, color: number, len: number) {
  const g = new THREE.Group(), pts: THREE.Vector2[] = [];
  for (const [r, y] of [[0.05, 0.02], [0.068, -0.004], [0.079, 0.006], [0.082, 0.03], [0.078, 0.07], [0.08, 0.095], [0.074, 0.1]]) pts.push(new THREE.Vector2(r, y));
  const cuff = new THREE.LatheGeometry(pts, 60), cp = cuff.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), z = cp.getZ(i), k = 1 + 0.035 * Math.sin(Math.atan2(z, x) * 20); cp.setX(i, x * k); cp.setZ(i, z * k); } // lastik örgü
  cuff.computeVertexNormals();
  const s: THREE.Vector2[] = []; for (let i = 0; i <= 34; i++) { const y = 0.085 + (i / 34) * len, u = y - 0.085; s.push(new THREE.Vector2(0.076 + 0.05 * Math.min(1, u / 0.12) + u * 0.07 + Math.sin(u * 46) * 0.0055 * Math.exp(-u * 3), y)); }
  const arm = new THREE.LatheGeometry(s, 40), ap = arm.attributes.position;
  for (let i = 0; i < ap.count; i++) { const y = ap.getY(i), a = Math.atan2(ap.getZ(i), ap.getX(i)), k = 1 + 0.03 * Math.sin(a * 2 + y * 19) + 0.018 * Math.sin(a * 3 - y * 31); ap.setX(i, ap.getX(i) * k); ap.setZ(i, ap.getZ(i) * k); } // kırışıklar
  arm.computeVertexNormals();
  const uv = arm.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.15, (ap.getY(i) / 0.5) * 0.75);
  const m = knitMat(color), cm = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.8), roughness: 1, side: THREE.DoubleSide });
  g.add(new THREE.Mesh(cuff, cm), new THREE.Mesh(arm, m));
  g.position.set(...p.wrist); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...p.arm).normalize());
  return g;
}

const geo = new Map<string, THREE.BufferGeometry>();
/** Aynı duruşun ağı bir kez yoğrulur, ten rengi üstüne boyanır. */
const shape = new Map<string, THREE.BufferGeometry>();
function build(key: string, p: Pose, sleeveColor: number, skin: number, len: number, polish?: number): THREE.Group {
  const all = [...p.fingers.flat(), ...p.thumb, ...p.palm], lo: P3 = [9, 9, 9], hi: P3 = [-9, -9, -9];
  for (const [a, b, ra, rb] of all) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a[i] - ra, b[i] - rb); hi[i] = Math.max(hi[i], a[i] + ra, b[i] + rb); }
  const f = (x: number, y: number, z: number) => {
    let palm = 9, fin = 9; for (const b of p.palm) palm = smoothMin(palm, bone(x, y, z, b), 0.05);
    for (const s of p.fingers) { let d = 9; for (const b of s) d = smoothMin(d, bone(x, y, z, b), 0.008); fin = smoothMin(fin, d, 0.0035); }
    let th = 9; for (const b of p.thumb) th = smoothMin(th, bone(x, y, z, b), 0.014);
    return smoothMin(smoothMin(palm, fin, 0.016), th, 0.014);
  };
  const id = key + skin; let g = geo.get(id);
  if (!g) {
    const base = new THREE.Color(skin), warm = new THREE.Color(skin).lerp(new THREE.Color(0xd4513c), 0.34), joints = p.fingers.flatMap((s) => [s[0][0], s[1][0], s[2][1]]).concat([p.thumb[2][1], p.thumb[1][1]]);
    let s = shape.get(key); if (!s) shape.set(key, (s = sculpt(f, lo.map((v) => v - 0.02) as P3, hi.map((v) => v + 0.02) as P3, 0.0052, () => {})));
    const P = s.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) { let w = 0; for (const j of joints) w = Math.max(w, 1 - Math.hypot(P.getX(i) - j[0], P.getY(i) - j[1], P.getZ(i) - j[2]) / 0.05); c.copy(base).lerp(warm, w * 0.85).toArray(col, i * 3); }
    g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', s.attributes.normal); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(s.index);
    geo.set(id, g);
  }
  const out = new THREE.Group();
  out.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })), sleeve(p, sleeveColor, len));
  const nm = new THREE.MeshStandardMaterial({ color: polish ?? new THREE.Color(skin).lerp(new THREE.Color(0xffe3da), 0.6), roughness: 0.3 });
  for (const n of p.nails) {
    const o = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), nm), z = new THREE.Vector3(...n.d).normalize(), y = new THREE.Vector3(...n.n).normalize(), x = new THREE.Vector3().crossVectors(y, z).normalize(); y.crossVectors(z, x);
    o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); o.scale.set(n.r * 0.95, n.r * 0.34, n.r * 1.25); o.position.set(...n.p); out.add(o);
  }
  return out;
}
export const gripHand = (color: number, skin = 0xe3ab84) => build('grip', gripPose(), color, skin, 0.75);
export const reachHand = (color: number, skin = 0xe3ab84, polish?: number) => build('reach', reachPose(0.55), color, skin, 1.5, polish);
