import * as THREE from 'three';
import { CHUNK, CX, CY, CZ, HALF, LAYERS, V, Y0 } from '../core/config';
import type { Field } from '../core/field';
import { meshChunk } from '../core/mesher';
import { burlapTex, foamTex, ninetiesTex, strawTex, velvetTex } from './textures';

let shared: Record<string, { value: THREE.Texture }> | null = null; // yeni oyunda dokular yeniden üretilmez
export class TerrainView {
  readonly group = new THREE.Group();
  readonly material: THREE.MeshStandardMaterial;
  private meshes: (THREE.Mesh | null)[] = new Array(CX * CY * CZ).fill(null);
  rebuilt = 0;

  constructor(readonly field: Field) {
    this.material = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 });
    const u = (shared ??= { tFoam: { value: foamTex() }, tNine: { value: ninetiesTex() }, tStraw: { value: strawTex() }, tVel: { value: velvetTex() }, tBur: { value: burlapTex() } });
    this.material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position; vWn = normal;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vWp; varying vec3 vWn;
uniform sampler2D tFoam, tNine, tStraw, tVel, tBur;
float gH;
vec3 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t,p.zy).rgb*w.x + texture2D(t,p.xz).rgb*w.y + texture2D(t,p.xy).rgb*w.z; }`)
        .replace('#include <color_fragment>', `
vec3 w = pow(abs(normalize(vWn)), vec3(4.0)); w /= w.x+w.y+w.z;
float wob = sin(vWp.x*1.3+vWp.z*.7)*.35 + sin(vWp.z*2.1)*.2;
float a = smoothstep(.25,-.25, vWp.y + ${(-LAYERS[0].bottom).toFixed(1)} + wob);
float b = smoothstep(.25,-.25, vWp.y + ${(-LAYERS[1].bottom).toFixed(1)} + wob);
vec3 q = vWp*.27;
vec3 base = vec3(0.);
if (a < 0.999) base = tri(tFoam,q,w);
if (a > 0.001 && b < 0.999) base = mix(base, tri(tNine,q*.9,w), a);
if (b > 0.001) base = mix(base, tri(tStraw,q,w), b);
// Katman sınırında dikişli astar
float seam = min(abs(vWp.y + ${(-LAYERS[0].bottom).toFixed(1)} + wob), abs(vWp.y + ${(-LAYERS[1].bottom).toFixed(1)} + wob));
float band = smoothstep(.34,.28,seam);
float st = step(.45, fract((vWp.x+vWp.z)*1.4)) * smoothstep(.09,.05,seam);
base = mix(base, mix(vec3(.62,.54,.42), vec3(.55,.09,.07), st), band);
float edge = smoothstep(${(HALF - 0.62).toFixed(2)}, ${(HALF - 0.45).toFixed(2)}, max(abs(vWp.x),abs(vWp.z)));
if (edge > 0.001) { float web = smoothstep(.16,.13,abs(fract(vWp.y*.16)-.5)); vec3 wl = vWp.y > -1.2 ? tri(tVel,vWp*.2,w)*.8 : mix(tri(tBur,vWp*.3,w), vec3(.55,.2,.14)*(.75+.35*step(.5,fract((vWp.x+vWp.z)*3.))), web*.85); base = mix(base, wl, edge); }
float n = sin(vWp.x*.8+vWp.y*1.1)*sin(vWp.z*.9-vWp.y*.6);
base *= .92 + .12*n;
gH = dot(base, vec3(.3,.6,.1));
diffuseColor.rgb = base;`)
        .replace('#include <normal_fragment_maps>', `
{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); float dist = length(vViewPosition);
  float k = .04 * smoothstep(9.,1.,dist);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(gH)*r1 + dFdy(gH)*r2) * k;
  normal = normalize(abs(det)*normal - g); }`);
    };
    field.markAll();
  }

  /** Değişen parçaları yeniler; ilk kurulumda iş karelere bölünür. */
  update(playerY: number, budgetMs = 6) {
    const d = this.field.dirty;
    if (d.size) {
      const t0 = performance.now();
      const order = d.size > 12 ? [...d].sort((a, b) => Math.abs(cy(a) - playerY) - Math.abs(cy(b) - playerY)) : [...d];
      for (const c of order) {
        d.delete(c);
        this.rebuild(c);
        if (performance.now() - t0 > budgetMs) break;
      }
    }
    for (let i = 0; i < this.meshes.length; i++) { const m = this.meshes[i]; if (m) m.visible = Math.abs(cy(i) - playerY) < 26; }
  }
  private rebuild(c: number) {
    this.rebuilt++;
    const data = meshChunk(this.field, c), old = this.meshes[c];
    old?.geometry.dispose();
    if (!data) { if (old) this.group.remove(old); this.meshes[c] = null; return; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(data.normal, 3));
    g.setIndex(new THREE.BufferAttribute(data.index, 1));
    g.computeBoundingSphere();
    if (old) old.geometry = g;
    else { const m = new THREE.Mesh(g, this.material); this.meshes[c] = m; this.group.add(m); }
  }
}
const cy = (c: number) => Y0 + (((c / (CX * CZ)) | 0) + 0.5) * CHUNK * V;
