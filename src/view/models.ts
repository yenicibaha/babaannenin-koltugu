import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTex } from './textures';

const mats = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: number, rough = 0.7, metal = 0, glow = 0): THREE.MeshStandardMaterial {
  const k = [color, rough, metal, glow].join();
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: color, emissiveIntensity: glow })));
  return m;
}
type M = THREE.Material | number;
const mk = (g: THREE.BufferGeometry, m: M) => new THREE.Mesh(g, typeof m === 'number' ? mat(m) : m);
export const at = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): T => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
export const box = (w: number, h: number, d: number, m: M, r = 0.02) => mk(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m);
/** Desen her yüzde aynı ölçekte dursun diye UV'yi yerel konumdan hesaplar. */
export function fabricBox(w: number, h: number, d: number, m: M, r: number, scale: number) {
  const o = box(w, h, d, m, r), p = o.geometry.attributes.position, n = o.geometry.attributes.normal, uv = o.geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ax > ay && ax > az ? [p.getZ(i), p.getY(i)] : ay > az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv.setXY(i, u * scale, v * scale);
  }
  return o;
}
export const cyl = (a: number, b: number, h: number, m: M, s = 18) => mk(new THREE.CylinderGeometry(a, b, h, s), m);
export const ball = (r: number, m: M, sx = 1, sy = 1, sz = 1) => { const o = mk(new THREE.SphereGeometry(r, 18, 12), m); o.scale.set(sx, sy, sz); return o; };
export const tor = (r: number, t: number, m: M, arc = Math.PI * 2) => mk(new THREE.TorusGeometry(r, t, 8, 28, arc), m);
export const tube = (pts: number[][], r: number, m: M) => mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...(p as [number, number, number])))), 40, r, 6), m);
export const grp = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };
export const plane = (w: number, h: number, t: THREE.Texture) => mk(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }));

const brass = mat(0xc98b3c, 0.35, 0.8, 0.06), silver = mat(0xc9ced4, 0.32, 0.8, 0.05), dark = mat(0x2a2c33, 0.55), cream = mat(0xf0e4c8, 0.8), copper = mat(0xc0683c, 0.3, 0.8, 0.06);

export const photoTex = (wedding: boolean) => canvasTex(160, 120, (c) => {
  c.fillStyle = '#efe6d0'; c.fillRect(0, 0, 160, 120); c.fillStyle = '#8d8371'; c.fillRect(10, 10, 140, 100);
  c.fillStyle = '#b9ae98'; c.fillRect(10, 10, 140, 55);
  const p = (x: number, dress: string, hair: string) => { c.fillStyle = dress; c.beginPath(); c.ellipse(x, 112, 22, 42, 0, Math.PI, 0); c.fill(); c.fillStyle = '#d8cbb2'; c.beginPath(); c.arc(x, 58, 11, 0, 7); c.fill(); c.fillStyle = hair; c.beginPath(); c.arc(x, 54, 12, Math.PI, 0); c.fill(); };
  p(62, '#39342c', '#2a261f');
  if (wedding) { p(98, '#f4eddc', '#f4eddc'); c.strokeStyle = '#2a261f'; c.lineWidth = 3; c.beginPath(); c.moveTo(62, 72); c.lineTo(62, 92); c.stroke(); } else p(98, '#6d6555', '#4b4436');
});
const letterTex = () => canvasTex(160, 110, (c) => {
  c.fillStyle = '#ead9b0'; c.fillRect(0, 0, 160, 110); c.strokeStyle = '#a98c58'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(80, 58); c.lineTo(160, 0); c.stroke();
  c.fillStyle = '#a63c30'; c.fillRect(128, 72, 24, 28); c.strokeStyle = '#3c4a6b'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(16, 74 + i * 11); c.lineTo(84 - i * 12, 72 + i * 11); c.stroke(); }
});
const labelTex = (a: string, col: string) => canvasTex(160, 90, (c) => {
  c.fillStyle = '#f3ead2'; c.fillRect(0, 0, 160, 90); c.fillStyle = col; c.fillRect(0, 62, 160, 12); c.fillStyle = '#33407a'; c.font = 'italic 24px Georgia'; c.textAlign = 'center'; c.fillText(a, 80, 38);
});
const cassette = (label: string, col: string, body: number) => grp(box(0.66, 0.42, 0.1, body), at(plane(0.54, 0.26, labelTex(label, col)), 0, 0.04, 0.054), at(plane(0.54, 0.26, labelTex(label, col)), 0, 0.04, -0.054, 0, Math.PI), at(cyl(0.05, 0.05, 0.12, cream, 8), -0.13, -0.04, 0, 1.57), at(cyl(0.05, 0.05, 0.12, cream, 8), 0.13, -0.04, 0, 1.57));
const remote = (wrap: boolean) => {
  const g = grp(box(0.3, 0.86, 0.12, dark, 0.05));
  for (let i = 0; i < 9; i++) g.add(at(cyl(0.03, 0.03, 0.04, i === 0 ? 0xd2453a : 0xb9bcc4, 10), -0.08 + (i % 3) * 0.08, 0.3 - ((i / 3) | 0) * 0.12, 0.07, 1.57));
  if (wrap) g.add(mk(new RoundedBoxGeometry(0.36, 0.92, 0.18, 2, 0.05), new THREE.MeshStandardMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.32, roughness: 0.1 })));
  return g;
};
const coin = (m: M, r = 0.24) => grp(at(cyl(r, r, 0.06, m, 24), 0, 0, 0, 1.57), at(tor(r * 0.72, 0.012, m), 0, 0, 0.032), at(box(r * 0.9, 0.03, 0.08, m), 0, 0, 0));

const BUILD: Record<string, () => THREE.Object3D> = {
  kirinti: () => grp(mk(new THREE.DodecahedronGeometry(0.17), 0xd9a75a), at(mk(new THREE.DodecahedronGeometry(0.1), 0xe9c27c), 0.16, 0.06, 0.04), at(ball(0.035, 0x4a2a18), 0.03, 0.13, 0.1)),
  cekirdek: () => grp(ball(0.2, 0x2b2a2c, 0.55, 1.15, 0.36), at(ball(0.2, 0xe9e2d3, 0.16, 1.1, 0.38), 0.02, 0, 0), at(ball(0.2, 0xe9e2d3, 0.1, 0.9, 0.37), -0.07, 0, 0)),
  toka: () => tube([[-0.3, 0.05, 0], [0.24, 0.07, 0], [0.32, 0, 0], [0.22, -0.05, 0], [0.05, -0.02, 0], [-0.08, -0.07, 0], [-0.26, -0.03, 0]], 0.025, mat(0x3b2a4a, 0.3, 0.6, 0.08)),
  pil: () => grp(cyl(0.12, 0.12, 0.4, 0x2f7d5b), at(cyl(0.122, 0.122, 0.12, copper), 0, 0.15), at(cyl(0.045, 0.045, 0.06, silver), 0, 0.23)),
  kulaklik: () => grp(ball(0.14, 0xf2f2f0, 1, 1, 0.8), at(box(0.09, 0.34, 0.09, 0xf2f2f0, 0.04), 0.05, -0.18), at(cyl(0.06, 0.07, 0.06, dark), -0.1, 0.02, 0, 0, 0, 1.57)),
  kablo: () => grp(tube([[-0.34, 0, 0], [-0.2, 0.2, 0.05], [0.1, 0.22, -0.04], [0.24, 0, 0.05], [0, -0.2, 0], [-0.2, -0.05, 0.06], [0.05, 0.1, 0.08], [0.38, 0.1, 0]], 0.032, 0xf0f0ec), at(box(0.13, 0.09, 0.05, 0xf0f0ec), 0.42, 0.1), at(box(0.07, 0.06, 0.03, silver), 0.51, 0.1), at(box(0.15, 0.12, 0.1, 0xf0f0ec), -0.38, 0)),
  kumanda: () => remote(false),
  jeton: () => coin(mat(0xb9924a, 0.35, 0.75, 0.07)),
  misket: () => grp(mk(new THREE.SphereGeometry(0.2, 24, 16), new THREE.MeshStandardMaterial({ color: 0x9fe0dc, transparent: true, opacity: 0.55, roughness: 0.05 })), tube([[-0.1, -0.1, 0], [0.03, 0, 0.06], [-0.02, 0.04, -0.05], [0.1, 0.11, 0]], 0.045, 0xe8743b)),
  kursun: () => grp(cyl(0.05, 0.05, 0.6, 0xe0b32e, 6), at(cyl(0.0, 0.05, 0.12, 0xe9cfa0, 6), 0, 0.36), at(cyl(0.052, 0.052, 0.07, silver, 10), 0, -0.3), at(cyl(0.05, 0.05, 0.08, 0xd9717a, 10), 0, -0.37)),
  kaset: () => cassette('karışık 2', '#e86a9a', 0x353947),
  pul: () => grp(at(cyl(0.22, 0.22, 0.1, 0x7a2f1e, 28), 0, 0, 0, 1.57), at(tor(0.14, 0.018, 0xc98b5a), 0, 0, 0.05), at(tor(0.14, 0.018, 0xc98b5a), 0, 0, -0.05)),
  elatari: () => grp(box(0.44, 0.7, 0.13, 0x9aa3ad, 0.05), at(box(0.32, 0.28, 0.02, mat(0x8fae5a, 0.4, 0, 0.35)), 0, 0.14, 0.066), at(box(0.13, 0.04, 0.05, dark), -0.1, -0.15, 0.07), at(box(0.04, 0.13, 0.05, dark), -0.1, -0.15, 0.07), at(cyl(0.045, 0.045, 0.05, 0xb8324f), 0.08, -0.18, 0.07, 1.57), at(cyl(0.045, 0.045, 0.05, 0xb8324f), 0.16, -0.11, 0.07, 1.57)),
  dugme: () => { const g = grp(tor(0.17, 0.04, mat(0xe9e3f0, 0.2, 0.2, 0.12)), at(cyl(0.17, 0.17, 0.04, mat(0xe9e3f0, 0.2, 0.2, 0.12), 24), 0, 0, 0, 1.57)); for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(at(cyl(0.022, 0.022, 0.06, dark, 8), x * 0.05, y * 0.05, 0, 1.57)); return g; },
  makara: () => grp(cyl(0.12, 0.12, 0.3, 0xa62f2f), at(cyl(0.19, 0.16, 0.07, 0xc99a5e), 0, 0.18), at(cyl(0.16, 0.19, 0.07, 0xc99a5e), 0, -0.18), ...[-0.09, -0.03, 0.03, 0.09].map((y) => at(tor(0.122, 0.012, 0xc4504a), 0, y, 0, 1.57))),
  yuksuk: () => grp(cyl(0.13, 0.18, 0.3, silver, 24), at(ball(0.13, silver, 1, 0.5, 1), 0, 0.15), at(tor(0.18, 0.02, silver), 0, -0.14, 0, 1.57)),
  zarf: () => grp(box(0.64, 0.44, 0.03, 0xead9b0), at(plane(0.62, 0.42, letterTex()), 0, 0, 0.018), at(plane(0.62, 0.42, letterTex()), 0, 0, -0.018, 0, Math.PI)),
  foto: () => grp(at(plane(0.64, 0.48, photoTex(false)), 0, 0, 0.008), at(box(0.64, 0.48, 0.01, 0xefe6d0), 0, 0, 0)),
  saat: () => grp(at(cyl(0.2, 0.2, 0.07, brass, 28), 0, 0, 0, 1.57), at(cyl(0.16, 0.16, 0.02, cream, 28), 0, 0, 0.036, 1.57), at(box(0.015, 0.12, 0.01, dark), 0, 0.05, 0.05), at(box(0.09, 0.015, 0.01, dark), 0.04, 0, 0.05), at(tor(0.05, 0.014, brass), 0, 0.25), tube([[0, 0.29, 0], [0.12, 0.36, 0.03], [0.28, 0.26, 0], [0.34, 0.05, 0.02], [0.28, -0.14, 0]], 0.016, brass)),
  // Anılar
  naylon: () => remote(true),
  telefon: () => grp(box(0.38, 0.78, 0.06, dark, 0.04), at(box(0.34, 0.68, 0.01, mat(0x9fd3e8, 0.3, 0, 0.6)), 0, 0, 0.031), at(ball(0.09, 0xe8b890), 0, 0.05, 0.03), at(ball(0.13, 0x5b7fb5, 1, 0.7, 0.4), 0, -0.14, 0.03)),
  gozluk: () => grp(at(tor(0.16, 0.022, 0x5a3a22), -0.2), at(tor(0.16, 0.022, 0x5a3a22), 0.2), at(box(0.1, 0.03, 0.03, 0x5a3a22), 0, 0.05), at(box(0.025, 0.03, 0.5, 0x5a3a22), -0.37, 0.05, -0.25), at(box(0.025, 0.03, 0.5, 0x5a3a22), 0.37, 0.05, -0.25)),
  seker: () => grp(ball(0.22, 0xf6eef2, 1, 0.9, 1), at(mk(new THREE.ConeGeometry(0.2, 0.26, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xf7f2f6, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })), 0, 0.27, 0, Math.PI), at(tor(0.07, 0.025, 0xd98aa6), 0, 0.17, 0, 1.57), at(ball(0.05, 0xd98aa6, 1.6, 1, 0.5), 0.1, 0.17, 0.05)),
  radyo: () => cassette('bizim şarkı', '#c99a3c', 0x6b4a34),
  uc: () => grp(at(coin(brass, 0.2), -0.18, -0.08, 0), at(coin(brass, 0.2), 0.18, -0.08, 0.05), at(coin(brass, 0.2), 0, 0.16, -0.03)),
  patik: () => grp(ball(0.2, 0x8fb8d8, 0.85, 0.62, 1.5), at(cyl(0.14, 0.15, 0.26, 0x8fb8d8), 0, 0.14, -0.13), at(tor(0.145, 0.035, 0xf4f0e6), 0, 0.26, -0.13, 1.57), at(ball(0.05, 0xf4f0e6), 0, 0.12, 0.12)),
  nikah: () => grp(box(0.74, 0.58, 0.05, 0x8a5a2c), at(plane(0.62, 0.46, photoTex(true)), 0, 0, 0.03), at(box(0.62, 0.46, 0.01, 0x4a3018), 0, 0, -0.028)),
  mektup: () => grp(box(0.66, 0.46, 0.03, 0xead9b0), at(plane(0.64, 0.44, letterTex()), 0, 0, 0.018), at(plane(0.64, 0.44, letterTex()), 0, 0, -0.018, 0, Math.PI), at(box(0.7, 0.03, 0.05, 0xa62f2f), 0, 0, 0), at(box(0.03, 0.5, 0.05, 0xa62f2f), 0.1, 0, 0)),
};
const cache = new Map<string, THREE.Object3D>();
/** Eşya modelleri bir kez kurulur, geometri ve malzeme kopyalar arasında ortaktır. */
export function itemModel(id: string): THREE.Object3D {
  let o = cache.get(id);
  if (!o) cache.set(id, (o = (BUILD[id] ?? BUILD.kirinti)()));
  return o.clone();
}

export const ringModel = () => grp(tor(0.3, 0.05, mat(0xd08648, 0.25, 0.75, 0.22)), at(box(0.13, 0.05, 0.12, mat(0xd99455, 0.25, 0.75, 0.22), 0.02), 0, 0.33, 0));

/** Elde tutulan aletler; sap +z'de, uç -z'de. */
export function toolModel(level: number): THREE.Group {
  const g = new THREE.Group();
  const handle = (m: M, r = 0.03) => g.add(at(cyl(r, r * 0.8, 0.85, m, 10), 0, 0, 0.02, 1.57));
  if (level === 0) { handle(silver); g.add(at(ball(0.13, silver, 0.8, 0.28, 1.25), 0, 0, -0.52)); }
  if (level === 1) { handle(silver, 0.034); g.add(at(box(0.2, 0.03, 0.13, silver), 0, 0, -0.44)); for (const x of [-0.08, 0, 0.08]) g.add(at(box(0.032, 0.026, 0.34, silver, 0.01), x, 0, -0.63)); }
  if (level === 2) {
    const b = (s: number) => grp(at(box(0.07, 0.025, 0.7, silver, 0.01), 0, 0, -0.42), at(tor(0.11, 0.028, 0x1f2126), s * 0.09, 0, 0.18, 1.57));
    const l = b(-1), r = b(1); l.rotation.y = 0.12; r.rotation.y = -0.12; l.name = 'l'; r.name = 'r'; g.add(l, r, at(cyl(0.03, 0.03, 0.06, brass), 0, 0, -0.12));
  }
  if (level === 3) { handle(0x7a4a28, 0.04); const bowl = mk(new THREE.SphereGeometry(0.24, 20, 10, 0, 6.3, 0, 1.6), new THREE.MeshStandardMaterial({ color: 0xc0683c, metalness: 0.75, roughness: 0.3, side: THREE.DoubleSide })); g.add(at(bowl, 0, 0.02, -0.6, Math.PI)); g.add(at(tor(0.24, 0.018, copper), 0, 0.02, -0.6, 1.57)); }
  if (level === 4) {
    g.add(at(box(0.26, 0.26, 0.62, 0xe8d9b8, 0.1), 0, 0.03, 0), at(box(0.09, 0.07, 0.5, 0xb8433a, 0.03), 0, 0.22, 0.02), at(box(0.28, 0.05, 0.4, 0xb8433a, 0.02), 0, 0.03, 0));
    for (const x of [-0.08, 0.08]) {
      const w = new THREE.Group(); w.name = 'whisk';
      w.add(at(cyl(0.014, 0.014, 0.3, silver), 0, 0, -0.1, 1.57));
      for (let i = 0; i < 3; i++) { const t = tor(0.085, 0.009, silver); t.scale.y = 1.7; w.add(at(grp(at(t, 0, 0, 0, 1.57)), 0, 0, -0.32, 0, 0, i * 1.05)); }
      g.add(at(w, x, 0, -0.38));
    }
  }
  return g;
}

/** Eskici Güve Nuri. */
export function moth(): THREE.Group {
  const fur = mat(0x9b7a55, 1), fur2 = mat(0xc9ab7e, 1);
  const wing = canvasTex(128, 128, (c) => {
    c.beginPath(); c.moveTo(4, 40); c.quadraticCurveTo(60, -20, 124, 24); c.quadraticCurveTo(118, 100, 40, 122); c.quadraticCurveTo(10, 90, 4, 40); c.fillStyle = '#b08d5e'; c.fill(); c.clip();
    for (let i = 0; i < 9; i++) { c.strokeStyle = i % 2 ? '#7a5a38' : '#dcc296'; c.lineWidth = 5; c.beginPath(); c.arc(4, 50, 20 + i * 13, -1, 1.4); c.stroke(); }
    c.fillStyle = '#3a2a1c'; c.beginPath(); c.arc(84, 50, 13, 0, 7); c.fill(); c.fillStyle = '#e8b45a'; c.beginPath(); c.arc(84, 50, 6, 0, 7); c.fill();
  });
  const wm = new THREE.MeshStandardMaterial({ map: wing, side: THREE.DoubleSide, transparent: true, alphaTest: 0.4, roughness: 1 });
  const w1 = mk(new THREE.PlaneGeometry(1.3, 1.3).translate(0.6, 0, 0), wm), w2 = w1.clone(); w2.scale.x = -1; w1.name = 'w1'; w2.name = 'w2';
  const g = grp(at(ball(0.42, fur, 0.9, 1.25, 0.8), 0, 0.55), at(ball(0.34, fur2, 1, 0.55, 0.95), 0, 1.02, 0.02), at(ball(0.3, fur), 0, 1.32, 0.05),
    at(w1, 0.12, 0.85, -0.2), at(w2, -0.12, 0.85, -0.2),
    at(cyl(0.31, 0.33, 0.12, 0x4b5a63), 0, 1.55, 0.03), at(cyl(0.34, 0.34, 0.03, 0x4b5a63), 0, 1.5, 0.14));
  for (const s of [-1, 1]) g.add(at(ball(0.085, mat(0x17130f, 0.15)), s * 0.12, 1.34, 0.29), at(tor(0.115, 0.014, brass), s * 0.12, 1.34, 0.34), tube([[s * 0.12, 1.6, 0.05], [s * 0.24, 1.9, 0.1], [s * 0.42, 2.0, 0.2]], 0.02, fur2), at(ball(0.07, fur), s * 0.34, 0.75, 0.3));
  return g;
}
