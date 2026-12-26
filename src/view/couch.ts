import * as THREE from 'three';
import { clamp, lerp } from '../core/rng';
import { at, ball, box, cyl, grp, fabricBox, plane, ringModel } from './models';
import { reachHand } from './hand';
import { Lens } from './lens';
import { drape, puff, puffTop, welt, type Puff } from './puff';
import { canvasTex, velvetTex, woodTex } from './textures';

export type Era = 'bugun' | 'gecmis';
/** Tek bir kamera kuruluşu. focus: netlik uzaklığı; yoksa f noktasına, o da yoksa hedefe netlenir. ap: diyafram açıklığı. */
export interface Shot { p: [number, number, number]; t: [number, number, number]; fov: number; focus: number | null; f?: [number, number, number]; ap: number; roll: number; shake: number }
/** Pencereden düşen ışığın biçimi: altı cam, araya giren dal gölgesi. */
const windowTex = () => canvasTex(160, 160, (c) => { // küçük çizilir, büyürken kenarları yumuşar
  c.fillStyle = '#000'; c.fillRect(0, 0, 160, 160); c.fillStyle = '#fff';
  for (let x = 0; x < 2; x++) for (let y = 0; y < 3; y++) c.fillRect(30 + x * 52, 12 + y * 46, 48, 42);
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (const [x0, y0, a0] of [[24, 6, 0.5], [40, 0, 1.0], [136, 20, 2.5]]) { let x = x0, y = y0, a = a0; for (let i = 0; i < 11; i++) { a += (rnd() - 0.45) * 0.5; x += Math.cos(a) * 6; y += Math.sin(a) * 6; for (const q of [-1, 1]) { c.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.35})`; c.beginPath(); c.ellipse(x + Math.cos(a + q) * 5, y + Math.sin(a + q) * 5, 5 + rnd() * 2, 1.8 + rnd(), a + q * 0.9, 0, 7); c.fill(); } } }
});
/** Düğün fotoğrafı: açılış yakın planda durduğu için ayrıntılı, sepya, hafif solgun. */
const weddingTex = () => canvasTex(860, 640, (c) => {
  const G = (x: number, y: number, r0: number, r1: number, a: string, b: string) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }, E = (x: number, y: number, rx: number, ry: number, f: string | CanvasGradient, a = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, 7); c.fill(); };
  const P = (f: string | CanvasGradient, d: string) => { c.fillStyle = f; c.fill(new Path2D(d)); }, L = (s: string, w: number, d: string) => { c.strokeStyle = s; c.lineWidth = w; c.lineCap = 'round'; c.stroke(new Path2D(d)); };
  c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, 860, 640); c.save(); c.beginPath(); c.rect(44, 44, 772, 552); c.clip();
  c.fillStyle = G(430, 250, 40, 560, '#b7a488', '#4f4232'); c.fillRect(0, 0, 860, 640);
  for (let i = 0; i < 7; i++) { c.fillStyle = `rgba(60,46,32,${i % 2 ? 0.1 : 0.05})`; c.fillRect(44 + i * 116, 44, 58, 552); }
  // Damat
  P('#2b241d', 'M150 640 C150 470 215 425 300 405 L372 405 C440 425 500 470 505 640Z'); P('#e6dac0', 'M306 404 L338 500 L368 404Z'); P('#1d1813', 'M326 420 L350 420 L346 436 L356 500 L338 520 L322 500 L330 436Z'); P('#3a3128', 'M300 404 L338 520 L268 470Z'); P('#3a3128', 'M374 404 L338 520 L410 470Z');
  P('#bfa888', 'M306 340 h64 v66 c-14 22 -50 22 -64 0Z'); E(338, 292, 58, 74, G(320, 270, 10, 95, '#dcc7a6', '#a88f6e')); E(281, 300, 10, 17, '#b39a78'); E(395, 300, 10, 17, '#a48b6a');
  P('#211a14', 'M278 286 C268 210 312 192 346 196 C392 198 408 232 398 288 C390 250 376 240 340 242 C306 240 290 252 278 286Z'); L('rgba(150,130,100,.5)', 3, 'M300 222 C320 206 356 204 380 220');
  for (const x of [316, 360]) { E(x, 292, 8, 4.5, '#33281d'); L('#33281d', 5, `M${x - 13} 277 q13 -8 26 0`); } L('rgba(110,85,60,.7)', 4, 'M338 294 L333 320 L342 322'); P('#2a2119', 'M314 334 C326 326 350 326 362 334 C350 340 326 340 314 334Z'); L('rgba(120,80,62,.8)', 3.5, 'M326 346 q12 6 24 0');
  // Gelin
  P('#f0e6d0', 'M400 640 C405 500 440 452 508 432 L574 432 C650 452 690 510 700 640Z'); P('rgba(246,239,222,.62)', 'M470 270 C440 380 420 520 392 640 L724 640 C690 520 650 380 622 270 C600 190 494 190 470 270Z'); P('#cdb592', 'M518 372 h56 v62 c-14 20 -42 20 -56 0Z');
  E(546, 326, 50, 64, G(532, 306, 8, 82, '#ead7b9', '#bda17d')); P('#2f241a', 'M494 330 C484 252 518 236 548 238 C584 238 608 258 599 332 C592 300 582 282 548 280 C514 282 502 300 494 330Z'); for (let i = 0; i < 9; i++) E(502 + i * 11, 250 - Math.sin((i / 8) * 3.14) * 16, 8, 8, i % 2 ? '#f6efdf' : '#ddcfb2');
  for (const x of [527, 566]) { E(x, 326, 7, 4.5, '#3a2c1f'); L('#4a3828', 3.5, `M${x - 11} 313 q11 -7 22 0`); } L('rgba(130,100,72,.6)', 3, 'M546 328 L542 350 L549 352'); P('#8d5646', 'M532 366 C540 361 544 364 547 364 C550 364 554 361 561 366 C554 374 540 374 532 366Z');
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 5 + i * 2.1; E(486 + Math.cos(a) * r, 560 + Math.sin(a) * r * 0.8, 13, 12, ['#f4ead4', '#d9c3a2', '#c7a98a', '#efe0c4'][i % 4]); E(486 + Math.cos(a) * r, 560 + Math.sin(a) * r * 0.8, 4, 4, 'rgba(120,90,60,.5)'); }
  c.fillStyle = G(430, 300, 220, 560, 'rgba(0,0,0,0)', 'rgba(40,26,12,.62)'); c.fillRect(0, 0, 860, 640);
  let r = 11; const n = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { c.fillStyle = n() < 0.5 ? 'rgba(255,240,210,.07)' : 'rgba(40,25,10,.08)'; c.fillRect(n() * 860, n() * 640, 2, 2); } L('rgba(250,238,212,.35)', 1.5, 'M620 44 C628 160 612 300 626 420'); c.restore();
});
const wallpaper = (a: string, b: string, c2: string) => { const t = canvasTex(128, 128, (c) => { c.fillStyle = a; c.fillRect(0, 0, 128, 128); c.fillStyle = b; c.fillRect(0, 0, 20, 128); c.fillRect(64, 0, 20, 128); c.fillStyle = c2; for (const [x, y] of [[42, 30], [106, 94]]) { for (let i = 0; i < 5; i++) { const q = i * 1.257; c.beginPath(); c.arc(x + Math.cos(q) * 6, y + Math.sin(q) * 6, 4.5, 0, 7); c.fill(); } } }, true); t.repeat.set(7, 4); return t; };
const lace = () => canvasTex(256, 256, (c) => { c.strokeStyle = c.fillStyle = '#fbf5e6'; c.lineWidth = 5; for (let r = 18; r < 112; r += 18) { c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); const n = Math.round(r / 3); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; c.beginPath(); c.arc(128 + Math.cos(a) * (r + 9), 128 + Math.sin(a) * (r + 9), 5.5, 0, 7); c.stroke(); } } for (let i = 0; i < 12; i++) { const a = i * 0.5236; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); c.stroke(); } });

// Bol dolgulu Amerikan koltuğu: kalın minder, iki katlı sırt, üstü yastıklı geniş kolçak.
const SEAT: Puff = { w: 1.8, h: 0.52, d: 1.46, n: 4.6, seam: 'yatay', fold: 0.005 }, SEAT_X = 0.91, SEAT_Y = 0.655, SEAT_Z = 0.14;
const LUMBAR: Puff = { w: 1.82, h: 0.66, d: 0.56, n: 3.6, tufts: [[-0.52, 0.02], [0, 0.02], [0.52, 0.02]] }, HEAD: Puff = { w: 1.88, h: 0.62, d: 0.64, n: 3.1, seam: 'dik' };
const ARM: Puff = { w: 0.62, h: 0.98, d: 1.72, n: 4.4 }, ARM_PAD: Puff = { w: 0.8, h: 0.46, d: 1.84, n: 2.9, seam: 'yatay', fold: 0.008 }, FRONT: Puff = { w: 1.86, h: 0.46, d: 0.44, n: 3.8, seam: 'dik' }, SHELL: Puff = { w: 4.3, h: 1.55, d: 0.5, n: 6 };

/** Salon: açılış ve final. Aynı koltuk, iki ayrı zaman. */
export class CouchView {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(42, 1, 0.02, 40);
  readonly ring = ringModel(); readonly myHand = reachHand(0x3f7a78); readonly halil = reachHand(0x4a5468, 0xd59a70); readonly nermin = reachHand(0xc9506a, 0xecbd9b, 0xb3263a); readonly nana = reachHand(0x86638f, 0xdcae92, 0xc58a80);
  private eras: Record<Era, THREE.Group> = { bugun: new THREE.Group(), gecmis: new THREE.Group() };
  private hemi = new THREE.HemisphereLight(0xffe9cc, 0x5a3a24, 0.9); private key = new THREE.SpotLight(0xffd9a0, 55, 14, 0.7, 0.8, 1.4);
  private sun = new THREE.SpotLight(0xffc27a, 150, 16, 0.4, 0.25, 1.4); private dust!: THREE.Points; readonly ceiling = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); readonly lens = new Lens(); shot: Shot | null = null;
  private seats: THREE.Mesh[] = []; private pits: THREE.Mesh[] = []; gulp = 0; view = { x: 0, y: 1.75, z: 5.4, tx: 0, ty: 0.75, tz: 0 }; private sway = 1;
  constructor() {
    this.scene.background = new THREE.Color(0x2a1a10);
    this.key.position.set(1.8, 4.2, 3.2); this.key.target.position.set(0, 0.6, 0); this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.bias = -0.002; this.key.shadow.radius = 5;
    const front = new THREE.PointLight(0xffe6c8, 7, 9, 1.5); front.position.set(-0.8, 2.2, 3.4);
    this.scene.add(front, this.hemi, this.key, this.key.target, this.ring, this.myHand, this.halil, this.nermin, this.nana);
    this.sun.position.set(-4.4, 4.7, 4.3); this.sun.target.position.set(0.15, 0.95, -0.25); this.sun.map = windowTex(); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.012; this.sun.shadow.radius = 3; this.sun.shadow.camera.near = 1;
    this.scene.add(this.sun, this.sun.target, at(this.ceiling, 0, 4.6, 0, Math.PI / 2)); this.ceiling.visible = false; this.buildAir();
    this.build('bugun', velvetTex('#5d7d74', '#c08a78', '#93a683'), wallpaper('#d9c6a2', '#cfb98f', '#b98f6a'));
    this.build('gecmis', velvetTex('#1f5f57', '#d8604a', '#8fb070'), wallpaper('#a9bfa6', '#9ab296', '#e6d8b0'));
    this.ring.scale.setScalar(0.17); this.ring.visible = false;
    for (const h of [this.myHand, this.halil, this.nermin, this.nana]) { h.scale.setScalar(1.35); h.visible = false; h.rotation.order = 'YXZ'; }
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh && !o.userData.air) o.castShadow = o.receiveShadow = true; });
    this.setEra('bugun');
  }
  /** Işık huzmeleri ve havada asılı toz. */
  private buildAir() {
    const g = canvasTex(64, 256, (c) => { const a = c.createLinearGradient(0, 0, 0, 256); a.addColorStop(0, 'rgba(255,214,150,.0)'); a.addColorStop(0.3, 'rgba(255,214,150,.9)'); a.addColorStop(1, 'rgba(255,214,150,0)'); c.fillStyle = a; c.fillRect(0, 0, 64, 256); const b = c.createLinearGradient(0, 0, 64, 0); b.addColorStop(0, '#000'); b.addColorStop(0.5, 'rgba(0,0,0,0)'); b.addColorStop(1, '#000'); c.fillStyle = b; c.fillRect(0, 0, 64, 256); });
    const dir = this.sun.target.position.clone().sub(this.sun.position).normalize(), y = dir.clone().negate(), x = new THREE.Vector3().crossVectors(y, new THREE.Vector3(0, 0, 1)).normalize(), z = new THREE.Vector3().crossVectors(x, y), m = new THREE.MeshBasicMaterial({ map: g, transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) { const o = new THREE.Mesh(new THREE.PlaneGeometry(0.55 + (i % 2) * 0.35, 7.5), m); o.userData.air = true; o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); o.position.copy(this.sun.target.position).addScaledVector(dir, -2.6).addScaledVector(x, (i - 2) * 0.62).addScaledVector(z, (i % 3 - 1) * 0.35); this.scene.add(o); }
    const n = 420, p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { const r = (k: number) => { const v = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return v - Math.floor(v); }; p.set([r(1) * 5 - 2.5, r(2) * 2.6 + 0.6, r(3) * 4 - 1], i * 3); s[i] = 0.5 + r(4) ** 3 * 2.6; }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(p, 3)); bg.setAttribute('s', new THREE.BufferAttribute(s, 1));
    this.dust = new THREE.Points(bg, new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, h: { value: 700 }, f: { value: 3 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float s; uniform float t,h,f; varying float a; void main(){ vec3 q = position + vec3(sin(t*.17+position.y*5.)*.16, sin(t*.11+position.x*7.)*.12, cos(t*.14+position.z*4.)*.16); vec4 m = modelViewMatrix*vec4(q,1.); float z = -m.z, b = abs(z-f)/z*.035; gl_Position = projectionMatrix*m; gl_PointSize = clamp((s*.0034 + b*s*.5)*h/z, 1.5, 70.); a = (.35 + .65*sin(t*.6+position.x*30.)*sin(t*.6+position.x*30.)) * min(1., .0034/(.0034+b*.5)*1.6 + .05) * smoothstep(.12,.5,z); }',
      fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(vec3(1.,.8,.5)*a*smoothstep(1.,.55,r)*.8, 1.); }' })); this.dust.frustumCulled = false; this.scene.add(this.dust);
  }
  private build(e: Era, vel: THREE.Texture, wp: THREE.Texture) {
    const g = this.eras[e], old = e === 'bugun'; this.scene.add(g);
    const v = new THREE.MeshPhysicalMaterial({ map: vel, roughness: 1, sheen: 1, sheenRoughness: 0.42, sheenColor: new THREE.Color(old ? 0x9fb8a0 : 0x5fa595) });
    const cord = new THREE.MeshStandardMaterial({ color: old ? 0xb99b62 : 0xd8a850, roughness: 0.8 }), pad = (o: Puff) => { const m = new THREE.Mesh(puff(o), v); if (o.seam) m.add(new THREE.Mesh(welt(o), cord)); return m; };
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshStandardMaterial({ map: wp, roughness: 1 })); g.add(at(wall, 0, 2.6, -1.3));
    const wood = woodTex(); wood.repeat.set(5, 9);
    g.add(at(box(14, 0.22, 0.05, 0x6d4526), 0, 0.05, -1.26), at(box(14, 0.03, 0.08, 0x7f5430), 0, 0.17, -1.25), at(new THREE.Mesh(new THREE.PlaneGeometry(14, 9), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, color: old ? 0xc9a07a : 0x9a7050 })), 0, -0.055, 2.5, -Math.PI / 2));
    g.add(at(cyl(2.6, 2.6, 0.02, old ? 0x8a3b34 : 0x2f4f6a, 48), 0, -0.04, 2.2), at(cyl(2.3, 2.3, 0.022, old ? 0xb06a52 : 0x486f8c, 48), 0, -0.037, 2.2));
    const pit = at(new THREE.Mesh(new THREE.PlaneGeometry(1, 1.12), new THREE.MeshBasicMaterial({ color: 0x050302 })), 0, 0.556, 0.04, -Math.PI / 2); this.pits.push(pit); g.add(pit); // aralığın dibi görünmez
    // Koltuk
    g.add(at(fabricBox(4.1, 0.42, 1.36, v, 0.1, 0.95), 0, 0.33, -0.06), at(pad(SHELL), 0, 0.98, -0.88, -0.1));
    for (const s of [-1, 1]) {
      const seat = at(pad(SEAT), s * SEAT_X, SEAT_Y, SEAT_Z); this.seats.push(seat);
      const lumbar = at(pad(LUMBAR), s * 0.92, 1.12, -0.5, -0.12), head = at(pad(HEAD), s * 0.93, 1.6, -0.6, -0.16);
      for (const [x, y] of LUMBAR.tufts!) lumbar.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 10).scale(1, 1, 0.5), v), x, y, LUMBAR.d / 2 - 0.095));
      if (old) { const lm = new THREE.MeshStandardMaterial({ map: lace(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 }); head.add(new THREE.Mesh(drape(HEAD, 0.72), lm)); }
      g.add(seat, lumbar, head, at(pad(FRONT), s * 0.93, 0.31, 0.66), at(pad(ARM), s * 2.12, 0.56, 0.02), at(pad(ARM_PAD), s * 2.15, 1.0, 0.04, 0, 0, -s * 0.05));
      for (const z of [0.6, -0.6]) g.add(at(cyl(0.1, 0.075, 0.12, 0x4a2c18), s * 2.1, 0.02, z));
    }
    if (old) {
      // Babaannenin örgüsü, sol taraf boş
      g.add(at(ball(0.13, 0xb03a48), 1.45, 1.025, 0.2), at(ball(0.1, 0xe2b64a), 1.25, 1.0, 0.32), at(cyl(0.012, 0.012, 0.6, 0xd9d9d9), 1.42, 1.055, 0.25, 0.3, 0, 1.2));
      // Kolçakta ince belli çay
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, roughness: 0.05 }), prof = [[0.03, 0], [0.052, 0.01], [0.056, 0.05], [0.04, 0.1], [0.045, 0.14], [0.058, 0.18]].map(([a, b]) => new THREE.Vector2(a, b));
      g.add(grp(at(cyl(0.11, 0.07, 0.018, 0xf3ead8, 32), 0, 0.009, 0), at(cyl(0.085, 0.085, 0.004, 0xb03a48, 32), 0, 0.019, 0), at(new THREE.Mesh(new THREE.LatheGeometry(prof, 32), glass), 0, 0.02, 0), at(new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0.012), ...prof.slice(1, 5).map((p) => new THREE.Vector2(p.x * 0.92, p.y + 0.004)), new THREE.Vector2(0, 0.144)], 32), new THREE.MeshStandardMaterial({ color: 0xa8380f, roughness: 0.2, emissive: 0x7a1f04, emissiveIntensity: 0.5 })), 0, 0.02, 0)).translateX(-2.13).translateY(1.222).translateZ(0.3));
      g.add(at(box(1.0, 0.78, 0.04, 0x6b4426), -0.2, 2.45, -1.24), at(plane(0.86, 0.64, weddingTex()), -0.2, 2.45, -1.21));
    } else g.add(grp(at(box(0.95, 0.55, 0.36, 0x7a4a28, 0.08), 0, 0, 0), at(box(0.5, 0.36, 0.02, 0xc9a86a), -0.17, 0.02, 0.18), at(cyl(0.06, 0.06, 0.05, 0xefe6d0), 0.28, 0.1, 0.19, 1.57), at(cyl(0.06, 0.06, 0.05, 0xefe6d0), 0.28, -0.1, 0.19, 1.57)).translateX(-3.4).translateY(1.2), at(box(1.2, 0.08, 0.6, 0x5a3820), -3.4, 0.88, 0), at(box(0.07, 0.9, 0.5, 0x5a3820), -3.9, 0.43, 0), at(box(0.07, 0.9, 0.5, 0x5a3820), -2.9, 0.43, 0));
    // Lambader
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 0.5, 28, 1, true), new THREE.MeshStandardMaterial({ color: old ? 0xf0cf92 : 0xd9785a, emissive: old ? 0xe0a050 : 0xc05a30, emissiveIntensity: 0.7, side: THREE.DoubleSide }));
    g.add(at(cyl(0.025, 0.025, 2.1, 0x6b4a2a), 3.05, 1.05, -0.5), at(cyl(0.25, 0.28, 0.06, 0x6b4a2a), 3.05, 0, -0.5), at(shade, 3.05, 2.25, -0.5), at(new THREE.PointLight(old ? 0xffc878 : 0xff9a60, 7, 7, 1.6), 3.05, 2.1, -0.2));
  }
  setEra(e: Era) {
    this.eras.bugun.visible = e === 'bugun'; this.eras.gecmis.visible = e === 'gecmis';
    this.hemi.color.setHex(e === 'bugun' ? 0xffe9cc : 0xffd0a0); this.hemi.intensity = e === 'bugun' ? 0.5 : 0.45; this.key.intensity = 16; this.sun.color.setHex(e === 'bugun' ? 0xffc27a : 0xffa860); this.key.color.setHex(e === 'bugun' ? 0xffd9a0 : 0xffb878);
    (this.scene.background as THREE.Color).setHex(e === 'bugun' ? 0x2a1a10 : 0x2b140a);
  }
  /** Yüzüğün minderde, verilen x'te durduğu yükseklik. */
  ringY(x: number, z = 0.42) { const R = 0.059; let y = 0; for (let i = -8; i <= 8; i++) { const d = (i / 8) * R; y = Math.max(y, SEAT_Y + puffTop(SEAT, Math.abs(x + d) - SEAT_X, z - SEAT_Z) + Math.sqrt(R * R - d * d)); } return y; }
  /** Yüzüğün minderde sekip araya kaçışı, t: 0–1. */
  dropRing(t: number, from = 1.35) {
    const r = this.ring; r.visible = t < 1;
    const x = lerp(from, 0.02, Math.min(1, t / 0.86)), top = this.ringY(x), b = t < 0.25 ? lerp(1.75, top, (t / 0.25) ** 2) : t < 0.5 ? top + Math.sin(((t - 0.25) / 0.25) * Math.PI) * 0.34 : t < 0.68 ? top + Math.sin(((t - 0.5) / 0.18) * Math.PI) * 0.12 : t < 0.86 ? top : lerp(top, 0.55, (t - 0.86) / 0.14);
    r.position.set(x, b, 0.42); r.rotation.set(t * 9, t * 4, -t * 16);
  }
  /** El, dar aralığa sığsın diye yan döner ve bıçak gibi girer. k: 0 dışarıda, 1 içeride. side 0 ise oyuncunun kendi kolu. */
  placeHand(h: THREE.Group, side: number, k: number, edge = 1) {
    h.visible = k > 0; const e = k * k * (3 - 2 * k), turn = Math.min(1, k * 1.7) * edge;
    h.scale.setScalar(1.35);
    h.position.set(side * lerp(1.1, 0.12, e), lerp(1.62, 0.99, e), lerp(2.15, 0.62, e) - Math.abs(side) * 0.12);
    h.rotation.set(lerp(-0.25, -1.02, e), side * lerp(0.7, 0.3, e), -1.5 * turn);
  }
  /** Finalde el, parmak ucunda yüzükle geri çıkar. */
  showRing(k: number, t: number) {
    this.placeHand(this.myHand, k, 1 - k * 0.42, 1 - k * 0.8); this.ring.visible = true; this.myHand.updateMatrixWorld();
    this.myHand.localToWorld(this.ring.position.set(-0.115, -0.045, -0.19)); this.ring.rotation.set(-0.35, Math.sin(t) * 0.25, 0);
  }
  look(v: Partial<CouchView['view']>, sway = 1) { Object.assign(this.view, v); this.sway = sway; }
  resize(w: number, h: number) { this.camera.aspect = w / h; this.dust.material instanceof THREE.ShaderMaterial && (this.dust.material.uniforms.h.value = h); }
  /** Dar ekranda kadrajın yanları kesilmesin diye dikey açı büyür. */
  private setFov(f: number) { const c = this.camera, k = Math.max(1, 1.6 / c.aspect), v = (2 * Math.atan(Math.tan((f * Math.PI) / 360) * k) * 180) / Math.PI; if (Math.abs(c.fov - v) > 1e-3 || c.userData.a !== c.aspect) { c.fov = v; c.userData.a = c.aspect; c.updateProjectionMatrix(); } }
  render(r: THREE.WebGLRenderer) { this.lens.render(r, this.scene, this.camera, this.now); }
  private now = 0;
  update(t: number) {
    const v = this.view, q = clamp(this.gulp, 0, 1);
    this.now = t; const u = this.lens.u, dm = (this.dust.material as THREE.ShaderMaterial).uniforms; dm.t.value = t;
    for (const o of this.pits) o.scale.x = 0.26 + q * 0.36;
    this.seats.forEach((s, i) => { const d = i % 2 ? 1 : -1; s.position.x = d * (SEAT_X + q * 0.17); s.rotation.z = -d * q * 0.22 + Math.sin(t * 22) * Math.max(0, q - 0.45) * 0.03; });
    if (this.shot) {
      const h = this.shot, c = this.camera, a = h.shake * 0.006, n = (k: number) => Math.sin(t * 0.9 + k * 2.1) * 0.6 + Math.sin(t * 2.3 + k * 4.7) * 0.28 + Math.sin(t * 5.1 + k) * 0.12 * Math.min(4, h.shake * 2);
      c.position.set(h.p[0] + n(1) * a, h.p[1] + n(2) * a, h.p[2] + n(3) * a); c.up.set(Math.sin(h.roll), Math.cos(h.roll), 0); if (Math.abs(h.t[0] - h.p[0]) + Math.abs(h.t[2] - h.p[2]) < 0.35) c.up.set(0, 0, -1); c.lookAt(h.t[0] + n(4) * a, h.t[1] + n(5) * a, h.t[2]); this.setFov(h.fov);
      const f = h.f ?? h.t, V = c.getWorldDirection(new THREE.Vector3()); u.uFocus.value = dm.f.value = h.focus ?? Math.max(0.1, (f[0] - c.position.x) * V.x + (f[1] - c.position.y) * V.y + (f[2] - c.position.z) * V.z); u.uAperture.value = h.ap; return;
    }
    this.setFov(42); this.camera.up.set(0, 1, 0); u.uFocus.value = dm.f.value = Math.hypot(v.x - v.tx, v.y - v.ty, v.z - v.tz) - 0.4; u.uAperture.value = 8;
    this.camera.position.set(v.x + Math.sin(t * 0.23) * 0.14 * this.sway + Math.sin(t * 60) * q * 0.012, v.y + Math.sin(t * 0.31) * 0.05 * this.sway + Math.cos(t * 53) * q * 0.012, v.z);
    this.camera.lookAt(v.tx, v.ty, v.tz);
  }
}
