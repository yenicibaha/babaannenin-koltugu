import * as THREE from 'three';
import { BEAMS, BEAM_R, FLOOR_Y, LAYERS, RING_POS, SHOP_POS, SPRINGS, SPRING_H, SPRING_R, layerAt } from '../core/config';
import { EYE, type Game } from '../core/game';
import { clamp, lerp } from '../core/rng';
import { ITEM_TYPES, MEMORIES } from '../core/items';
import { BugViews, bugModel } from './bugview';
import { gripHand } from './hand';
import { at, ball, box, cyl, fabricBox, grp, itemModel, mat, moth, plane, ringModel, toolModel, tor, tube } from './models';
import { Particles } from './particles';
import { TerrainView } from './terrain';
import { canvasTex, glowTex, velvetTex, woodTex } from './textures';

const SURF_FOG = new THREE.Color(0x5a4028), CHAMBER_FOG = new THREE.Color(0x3a1c10);
/** Koltuğun içi: arazi, eşyalar, dükkân, yüzük odası ve eldeki alet. */
export class WorldView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(74, 1, 0.05, 90);
  readonly parts: Particles; readonly terrain: TerrainView;
  readonly ring = ringModel();
  private hud = new THREE.Scene(); private hudCam = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
  private lamp = new THREE.SpotLight(0xffe2b0, 60, 16, 0.62, 0.75, 0.9); private fill = new THREE.PointLight(0xffd9a0, 1, 7, 0.8);
  private hemi = new THREE.HemisphereLight(0xffe8c4, 0x4a3018, 1); private hudHemi = new THREE.HemisphereLight(0xfff0d8, 0x5a4028, 1.6); private hudSun = new THREE.DirectionalLight(0xffe6c0, 1.8);
  private views = new Map<number, THREE.Object3D>(); private glints: THREE.Sprite[] = [];
  private toolRoot = new THREE.Group(); private tool: THREE.Group | null = null; private toolLevel = -1;
  readonly bugs = new BugViews(); private springs: { o: THREE.Object3D; k: number; v: number }[] = []; private sun!: THREE.PointLight; private camY = 0;
  private moth = moth(); private motes!: THREE.Points;
  trauma = 0; swing = 1; private kick = 0; private bob = 0; private dip = 0; shake = true;

  constructor(readonly g: Game) {
    this.terrain = new TerrainView(g.field);
    this.parts = new Particles((x, y, z) => g.field.sample(x, y, z));
    const s = this.scene;
    s.fog = new THREE.FogExp2(0x5a4028, 0.03); s.background = new THREE.Color(0x5a4028);
    this.camera.rotation.order = 'YXZ';
    this.camera.add(this.lamp, this.lamp.target, this.fill);
    this.lamp.position.set(0.3, 0.25, 1.5); this.fill.position.set(0, 0.3, 0.8); this.lamp.target.position.set(0, -0.05, -4);
    s.add(this.camera, this.hemi, this.terrain.group, this.parts.group, this.bugs.group);
    this.buildFrame(); this.buildRoom(); this.buildChamber();
    const gt = glowTex();
    for (let i = 0; i < 18; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.visible = false; this.glints.push(sp); s.add(sp); }
    this.hudSun.position.set(-1, 2, 1); this.hud.add(this.hudHemi, this.hudSun, this.toolRoot);
    this.toolRoot.rotation.order = 'YXZ';
  }

  /** Koltuğun iskeleti: kirişler, köşe dikmeleri, yaylar ve kovuklarda sarkan iplikler. */
  private buildFrame() {
    const s = this.scene, wt = woodTex(), wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.85 }), nail = mat(0xc9a24a, 0.35, 0.8, 0.05);
    for (const b of BEAMS) {
      const m = fabricBox(17, BEAM_R * 2.1, BEAM_R * 2.1, wm, 0.09, 0.28); s.add(b.axis === 'x' ? at(m, 0, b.y, b.c) : at(m, b.c, b.y, 0, 0, Math.PI / 2));
      for (let i = -3; i <= 3; i++) s.add(b.axis === 'x' ? at(ball(0.1, nail, 1, 0.5, 1), i * 2.1, b.y + BEAM_R * 1.06, b.c) : at(ball(0.1, nail, 1, 0.5, 1), b.c, b.y + BEAM_R * 1.06, i * 2.1));
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (let k = 0; k < 4; k++) s.add(at(fabricBox(17.8, 1.3, 1.3, wm, 0.14, 0.24), x * 7.75, -11.2 - k * 17.8, z * 7.75, 0, 0, Math.PI / 2));
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 110; i++) { const u = i / 110, a = u * Math.PI * 2 * 5.5, r = SPRING_R * (0.72 + 0.28 * Math.abs(u * 2 - 1)); pts.push(new THREE.Vector3(Math.cos(a) * r, u * SPRING_H, Math.sin(a) * r)); }
    const sg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.055, 7), sm = new THREE.MeshStandardMaterial({ color: 0xa9afb5, metalness: 0.75, roughness: 0.34, emissive: 0x30343a }), top = tor(SPRING_R, 0.06, sm);
    for (const [x, y, z] of SPRINGS) { const o = new THREE.Group(); o.add(new THREE.Mesh(sg, sm), at(top.clone(), 0, SPRING_H, 0, Math.PI / 2)); s.add(at(o, x, y, z)); this.springs.push({ o, k: 0, v: 0 }); }
    this.g.field.caves.forEach((c, i) => { for (let k = 0; k < 4; k++) { const a = i * 1.3 + k * 1.7, r = c.r * 0.5, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, h = c.r * (0.7 + (k % 3) * 0.3); s.add(tube([[x, c.y + c.r, z], [x + 0.08, c.y + c.r - h * 0.5, z - 0.06], [x - 0.05, c.y + c.r - h, z + 0.05], [x + 0.1, c.y + c.r - h - 0.1, z + 0.1]], 0.016, [0xb8362c, 0xe8dcc0, 0x4c7f8c, 0xe2b64a][(i + k) % 4])); } });
  }
  springHit(i: number) { this.springs[i].v = -9; }

  private buildRoom() {
    const s = this.scene, vel = velvetTex();
    const vm = new THREE.MeshStandardMaterial({ map: vel, roughness: 1 });
    // Minderler gözün seçemediği yere kadar yükselir ve yukarıda birbirine yaklaşır.
    const LEAN = 0.04, H = 90, mid = 40, face = (y: number) => 7.72 - y * LEAN;
    for (const k of [-1, 1]) {
      s.add(at(fabricBox(8, H, 40, vm, 0.4, 0.2), k * (face(mid) + 4), mid, 0, 0, 0, k * LEAN));
      s.add(at(fabricBox(40, H, 8, vm, 0.4, 0.2), 0, mid, k * (face(mid) + 4), -k * LEAN));
      for (let y = 9.8; y < 80; y += 10) { const f = face(y) + 0.02; s.add(at(cyl(0.17, 0.17, f * 2, 0xd8b25e, 10), k * f, y, 0, Math.PI / 2), at(cyl(0.17, 0.17, f * 2, 0xd8b25e, 10), 0, y, k * f, 0, 0, Math.PI / 2)); }
    }
    // Kapitone düğmeleri ve gömülü dikiş (tek çizim çağrısı)
    const bt = new THREE.MeshStandardMaterial({ map: vel, roughness: 1, color: 0xd8c9a8 }), dimple = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 14, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); c.stroke(); } }), transparent: true, depthWrite: false });
    const spots: THREE.Matrix4[] = [], o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    for (let w = 0; w < 4; w++) for (let row = 0; row < 24; row++) for (let i = -1; i <= 1; i++) {
      const y = 3.6 + row * 2.6 + Math.floor((row * 2.6 + 0.4) / 10) * 0.3, u = (i * 4.6 + (row % 2 ? 2.3 : 0)) * (1 - y * 0.0055), f = face(y) - 0.05;
      if (Math.abs(u) > f - 1.2 || (w === 2 && row < 2 && Math.abs(u) < 3)) continue;
      o.rotation.set(LEAN, [Math.PI / 2, -Math.PI / 2, 0, Math.PI][w], 0); o.position.set(w === 0 ? -f : w === 1 ? f : u, y, w === 2 ? -f : w === 3 ? f : u); o.updateMatrix(); spots.push(o.matrix.clone());
    }
    const dm = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 3), dimple, spots.length), bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 16, 10).scale(1, 1, 0.42), bt, spots.length);
    spots.forEach((m, i) => { dm.setMatrixAt(i, m); bm.setMatrixAt(i, m); }); s.add(dm, bm);
    // Çok yukarıda, minderlerin arasından sızan oda ışığı
    s.add(at(new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0xffe2a4, fog: false })), 0, 84, 0, Math.PI / 2));
    this.sun = new THREE.PointLight(0xffdca0, 62, 24, 1.4); s.add(at(this.sun, 0, 8.5, 1));
    const news = canvasTex(512, 256, (c) => {
      c.fillStyle = '#e3dac2'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#2b2722'; c.font = '700 44px Georgia'; c.textAlign = 'center'; c.fillText('MİNDER POSTASI', 256, 50); c.fillRect(20, 62, 472, 3);
      c.font = '700 25px Georgia'; c.fillText('KOLTUKTA YER YARILDI, İÇİNE TORUN GİRDİ', 256, 98); c.fillRect(24, 116, 146, 100); c.fillStyle = '#8c8270'; for (let i = 0; i < 9; i++) { c.fillRect(186, 118 + i * 12, 144, 5); c.fillRect(346, 118 + i * 12, 144 - (i % 3) * 22, 5); }
    });
    s.add(at(plane(14.6, 3.7, news), 0, 0.045, -6.05, -Math.PI / 2));
    // Eskicinin tezgâhı
    const sign = canvasTex(512, 128, (c) => { c.fillStyle = '#7c2f27'; c.fillRect(0, 0, 512, 128); c.strokeStyle = '#ecd9a8'; c.setLineDash([14, 9]); c.lineWidth = 4; c.strokeRect(12, 12, 488, 104); c.fillStyle = '#f6e8c3'; c.font = '700 58px Georgia'; c.textAlign = 'center'; c.fillText('ESKİCİ NURİ', 256, 82); });
    const x = SHOP_POS.x, z = SHOP_POS.z;
    s.add(grp(at(box(3.6, 0.95, 0.8, 0x9a6a3c, 0.05), x, 0.5, z + 0.7), at(box(3.8, 0.1, 1, 0xc99a5e, 0.04), x, 1.0, z + 0.7), at(plane(3.4, 0.85, sign), x, 3.2, z + 0.6), at(box(3.5, 0.95, 0.06, 0x4a2a18), x, 3.2, z + 0.55),
      at(cyl(0.05, 0.05, 3.6, 0xe8c98d, 6), x - 1.75, 1.8, z + 0.5), at(cyl(0.05, 0.05, 3.6, 0xe8c98d, 6), x + 1.75, 1.8, z + 0.5), at(ball(0.1, 0xb8362c), x - 1.75, 3.65, z + 0.5), at(ball(0.1, 0xb8362c), x + 1.75, 3.65, z + 0.5)));
    const cols = [0xb8362c, 0x3f7a78, 0xe2b64a, 0xefe6d0, 0x6a5aa8];
    for (let i = 0; i < 12; i++) s.add(at(cyl(0.16, 0.16, 0.05, cols[i % 5], 16), x + 1.25 + (i % 3) * 0.13, 1.08 + ((i / 3) | 0) * 0.055, z + 0.7 + ((i * 7) % 5) * 0.05));
    s.add(at(this.moth, x, 0.3, z - 0.15));
    s.add(at(ball(0.13, mat(0xffd27a, 0.5, 0, 1.6)), x - 1.3, 2.45, z + 1), at(new THREE.PointLight(0xffc06a, 9, 8, 1.5), x - 1.3, 2.4, z + 1.2));
    // İp yumağı
    const yarn = new THREE.Group(); yarn.add(ball(0.6, 0xb03a48)); for (let i = 0; i < 9; i++) yarn.add(at(tor(0.6, 0.035, i % 2 ? 0xc9505c : 0x8f2b3a), 0, 0, 0, i * 0.7, i * 1.1, i * 0.4));
    s.add(at(yarn, 4.6, 0.6, -6), tube([[4.2, 0.25, -5.6], [3.6, 0.08, -5], [3.1, 0.07, -5.3], [2.6, 0.08, -5]], 0.035, 0xb03a48));
    s.add(at(itemModel('makara'), -5, 1, -6.4).rotateY(0.4)); s.children[s.children.length - 1].scale.setScalar(4);
  }

  private buildChamber() {
    const s = this.scene, y = FLOOR_Y, vel = velvetTex('#7a1f2b', '#d8a35a', '#a0503c');
    s.add(at(fabricBox(2.2, 0.75, 2.2, new THREE.MeshStandardMaterial({ map: vel, roughness: 1 }), 0.32, 0.6), 0, y + 0.3, 0));
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.add(at(ball(0.12, 0xe2b64a), a * 1.05, y + 0.38, b * 1.05));
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, m = itemModel('makara'); m.scale.setScalar(3.4); s.add(at(m, Math.cos(a) * 4.7, y + 0.75, Math.sin(a) * 4.7, 0, a)); }
    this.ring.scale.setScalar(1.35);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffb050, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.scale.setScalar(2.6); this.ring.add(halo);
    s.add(at(this.ring, RING_POS.x, RING_POS.y, RING_POS.z));
    const p = new Float32Array(150 * 3); for (let i = 0; i < 150; i++) { p[i * 3] = (Math.random() - 0.5) * 11; p[i * 3 + 1] = y + Math.random() * 5; p[i * 3 + 2] = (Math.random() - 0.5) * 11; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.motes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffd28a, size: 0.07, map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.add(this.motes);
  }

  resize(w: number, h: number) { for (const c of [this.camera, this.hudCam]) { c.aspect = w / h; c.updateProjectionMatrix(); } }
  onSwing() { this.swing = 0; }
  onHit(power: number) { this.kick = Math.min(1, this.kick + power); this.trauma = Math.min(1, this.trauma + power * 0.45); }
  onLand(v: number) { this.dip = Math.min(0.5, v * 0.03); this.trauma = Math.min(1, this.trauma + v * 0.018); }

  update(dt: number, t: number) {
    const { g, camera: c } = this, p = g.view, y = p.y;
    this.camY = g.grounded && Math.abs(y - this.camY) < 0.6 ? this.camY + (y - this.camY) * (1 - Math.exp(-dt * 24)) : y; // çıkıntılarda kamera sıçramaz
    // Tek gezici ışık: yüzeyde minder arası, dipte yüzük odası
    if (y < -50) { this.sun.position.set(0, FLOOR_Y + 2.6, 0); this.sun.color.setHex(0xffb45e); this.sun.intensity = 34; this.sun.distance = 13; } else { this.sun.position.set(0, 8.5, 1); this.sun.color.setHex(0xffdca0); this.sun.intensity = 62; this.sun.distance = 24; }
    // Kamera
    const sp = g.grounded ? Math.hypot(g.vel.x, g.vel.z) : 0;
    this.bob += sp * dt * 2.1; this.trauma = Math.max(0, this.trauma - dt * 2.2); this.kick *= Math.exp(-dt * 12); this.dip *= Math.exp(-dt * 9);
    const sh = this.shake ? this.trauma * this.trauma : 0, n = (k: number) => Math.sin(t * (41 + k * 13) + k * 5) * sh;
    c.position.set(p.x + n(1) * 0.07, this.camY + EYE + Math.abs(Math.sin(this.bob)) * 0.05 * Math.min(1, sp) - this.dip + n(2) * 0.07, p.z + n(3) * 0.07);
    c.rotation.set(g.input.pitch - this.kick * 0.018 * (this.shake ? 1 : 0) + n(4) * 0.03, g.input.yaw + n(5) * 0.03, n(6) * 0.035);
    const fov = 74 + clamp(-g.vel.y - 6, 0, 11) * 1.1; if (Math.abs(fov - c.fov) > 0.1) { c.fov = lerp(c.fov, fov, Math.min(1, dt * 6)); c.updateProjectionMatrix(); }
    // Işık ve sis
    const k = clamp(1 + y / 7, 0, 1), L = layerAt(y), ch = g.inChamber ? 1 : 0;
    const fog = this.scene.fog as THREE.FogExp2, target = tmp.setHex(L.fog).lerp(SURF_FOG, k); if (ch) target.lerp(CHAMBER_FOG, 0.8);
    fog.color.lerp(target, Math.min(1, dt * 4)); (this.scene.background as THREE.Color).copy(fog.color); fog.density = lerp(0.075, 0.018, Math.max(k, ch * 0.8));
    this.hemi.intensity = lerp(0.32, 0.95, k) + ch * 0.35;
    const low = g.batteryRatio < 0.22 && !ch ? 0.45 + 0.4 * Math.abs(Math.sin(t * 7) * Math.sin(t * 3.1)) : 1, dead = g.battery <= 0 ? 0.08 : 1, R = g.eco.lamp.range;
    this.lamp.distance = R * 1.6; this.lamp.intensity = (6.5 + R * 0.75) * low * dead * (1 - k * 0.7); this.fill.intensity = (0.35 + R * 0.03) * low * dead * (1 - k * 0.6);
    this.hudHemi.intensity = 1.1 + k; this.hudSun.intensity = 1.2 * low + k;
    this.terrain.update(y);
    this.parts.update(dt);
    this.bugs.update(g.bugs, g.alpha, t, dt);
    for (const q of this.springs) { if (Math.abs(q.k) + Math.abs(q.v) < 0.001) continue; q.v += (-q.k * 260 - q.v * 7) * dt; q.k = clamp(q.k + q.v * dt, -0.6, 0.5); q.o.scale.y = 1 + q.k; }
    this.updateItems(t);
    this.updateTool(dt, t);
    // Süs
    this.moth.position.y = 0.3 + Math.sin(t * 2) * 0.05; const f = Math.sin(t * 9) * 0.12 + (Math.sin(t * 0.7) > 0.8 ? Math.sin(t * 40) * 0.4 : 0);
    this.moth.children.forEach((o) => { if (o.name === 'w1') o.rotation.y = -0.5 - f; if (o.name === 'w2') o.rotation.y = 0.5 + f; });
    if (y < 1 && y > -4) this.moth.rotation.y = lerp(this.moth.rotation.y, clamp(Math.atan2(p.x - SHOP_POS.x, p.z - SHOP_POS.z), -1, 1), dt * 3);
    this.ring.rotation.y = t * 0.9; this.ring.position.y = RING_POS.y + Math.sin(t * 1.6) * 0.07; this.ring.visible = !g.finished; this.motes.rotation.y = t * 0.03;
  }

  private updateItems(t: number) {
    const p = this.g.pos, sense = this.g.eco.lamp.sense; let gi = 0;
    for (const it of this.g.items) {
      const d = it.state === 2 ? 99 : Math.hypot(it.x - p.x, it.y - p.y - 0.8, it.z - p.z);
      let v = this.views.get(it.id);
      if (d > 11) { if (v) { this.scene.remove(v); this.views.delete(it.id); } continue; }
      if (!v) { v = itemModel(it.type); v.rotation.set(it.spin, it.spin * 1.7, 0); this.views.set(it.id, v); this.scene.add(v); }
      v.position.set(it.x, it.y, it.z);
      if (it.state === 1) v.rotation.set(0.25, t * 2 + it.spin, 0.1);
      // Pırıltı: yakındaki gömülü eşya dolgunun içinden göz kırpar
      const reach = it.memory ? sense + 3 : sense;
      if (d < reach && gi < this.glints.length && this.g.pos.y < 1) {
        const s = this.glints[gi++], tw = 0.45 + 0.55 * Math.pow(Math.abs(Math.sin(t * 2.1 + it.spin * 3)), 3), fade = clamp((reach - d) / 1.2, 0, 1);
        s.visible = true; s.position.copy(v.position); s.scale.setScalar((it.memory ? 1.1 : 0.55) * (0.6 + tw * 0.5));
        s.material.color.setHex(it.memory ? 0xffb347 : 0xfff0c8); s.material.opacity = tw * fade * (it.memory ? 0.75 : 0.5);
      }
    }
    while (gi < this.glints.length) this.glints[gi++].visible = false;
  }

  private updateTool(dt: number, t: number) {
    const lv = this.g.eco.level.tool;
    if (lv !== this.toolLevel) {
      this.toolLevel = lv; this.toolRoot.clear();
      this.tool = toolModel(lv);
      const h = gripHand(0x3f7a78); h.position.set(0, 0, 0.14); h.rotation.z = 0.5;
      if (lv === 2) h.position.set(0, 0, 0.18);
      if (lv === 4) h.position.set(0, 0.225, 0.06);
      this.toolRoot.add(this.tool, h); this.toolRoot.scale.setScalar(lv === 4 ? 0.78 : 1); this.swing = 1;
    }
    const rate = this.g.eco.tool.rate; this.swing = Math.min(1, this.swing + dt * rate * 0.95);
    const mix = lv === 4, s = mix ? 0 : Math.sin(Math.min(1, this.swing * 1.5) * Math.PI) * (this.swing < 0.67 ? 1 : 0), b = Math.sin(this.bob) * 0.012;
    const on = mix && this.g.input.dig ? 1 : 0;
    this.toolRoot.position.set(0.29 - s * 0.14 + b + (on && Math.sin(t * 90) * 0.006), -0.225 - s * 0.03 + Math.abs(b) - this.dip * 0.3 + (on && Math.sin(t * 77) * 0.006), -0.86 - s * 0.26 - on * 0.12 + this.kick * 0.06);
    this.toolRoot.rotation.set(0.42 - s * 0.7 - on * 0.25, 0.32 - s * 0.1, -s * 0.25);
    this.tool?.traverse((o) => { if (o.name === 'whisk') o.rotation.z += dt * (on ? 34 : 1); if (o.name === 'l') o.rotation.y = 0.12 + s * 0.3; if (o.name === 'r') o.rotation.y = -0.12 - s * 0.3; });
  }

  /** Bütün eşya, böcek ve alet malzemelerini önceden derler; oyun sırasında ilk görüşte donma olmaz. */
  prewarm(r: THREE.WebGLRenderer, also: () => void = () => {}) {
    const g = new THREE.Group(), h = new THREE.Group();
    for (const id of [...ITEM_TYPES, ...MEMORIES]) g.add(itemModel(id.id));
    for (let i = 0; i < 3; i++) g.add(bugModel(i));
    for (let i = 0; i < 5; i++) h.add(toolModel(i));
    g.position.set(0, 2, -3); h.position.set(0, 0, -3); g.traverse((o) => (o.frustumCulled = false)); h.traverse((o) => (o.frustumCulled = false));
    this.scene.add(g); this.hud.add(h); this.scene.traverse((o) => { if (o.parent !== this.terrain.group && !g.getObjectById(o.id) && o.frustumCulled) { o.frustumCulled = false; o.userData.on = 1; } });
    for (const q of this.glints) q.visible = true;
    this.terrain.update(0, 60); this.updateTool(0, 0); this.render(r); also();
    for (const q of this.glints) q.visible = false;
    this.scene.remove(g); this.hud.remove(h); this.scene.traverse((o) => { if (o.userData.on) { o.frustumCulled = true; delete o.userData.on; } });
  }

  render(r: THREE.WebGLRenderer) {
    r.autoClear = true; r.render(this.scene, this.camera);
    if (this.g.finished) return;
    r.autoClear = false; r.clearDepth(); r.render(this.hud, this.hudCam); r.autoClear = true;
  }
  layerColors(l: number) { return LAYERS[l].crumbs; }
}
const tmp = new THREE.Color();
