import * as THREE from 'three';
import { foamTex, ninetiesTex, strawTex, velvetTex } from './textures';

const FRAG = `
uniform sampler2D tA, tB, tVel, tFoam, tNine, tStraw;
uniform float uIn, uOut, uT, uAspect, uDir, uEra, uTime;
varying vec2 vUv;
const float PI = 3.14159265;
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
vec3 view(sampler2D t, vec2 p){ return texture2D(t, vec2(p.x/uAspect, p.y) + .5).rgb; }
// Sonsuz koltuk: iç içe minder halkaları, merkeze doğru burularak akar.
vec3 tunnel(vec2 p){
  p += .05*vec2(sin(uTime*1.3), cos(uTime*1.7));
  float r = max(length(p), .004), z = .42/r + uT*uDir, turn = atan(p.y,p.x)/(2.*PI) + .11*z*uDir + uTime*.05;
  float ring = floor(z), seg = turn*6. + .5*mod(ring, 2.);
  vec2 c = vec2(fract(seg), fract(z)), q = c*2. - 1.;
  float bulge = pow(max(0., (1. - pow(abs(q.x), 6.)) * (1. - pow(abs(q.y), 6.))), .55);
  float lod = clamp(log2(.42/(r*r)*2.2), 0., 7.);
  vec2 uv = vec2(turn*3., z*.5);
  vec3 col = textureLod(tVel, uv, lod).rgb;
  float e = uEra*3. - .12/r + .35;
  col = mix(col, textureLod(tFoam, uv, lod).rgb, smoothstep(.3,.8,e));
  col = mix(col, textureLod(tNine, uv, lod).rgb, smoothstep(1.2,1.7,e));
  col = mix(col, textureLod(tStraw, uv, lod).rgb, smoothstep(2.1,2.6,e));
  float light = .22 + .9*bulge*(.72 - .4*q.y*uDir + .22*q.x);
  col *= light;
  float btn = length(q*vec2(1.15,1.)); // kapitone düğmesi
  col *= mix(1., .28, smoothstep(.42,.12,btn)); col = mix(col, vec3(.75,.5,.2)*(.7 - .5*q.y), smoothstep(.15,.12,btn));
  col = mix(col, vec3(.8,.52,.18)*(.55 + .45*sin(seg*60.)), smoothstep(.93,.97,abs(q.y))*.8); // fitil
  float far = smoothstep(.0,.42,r);
  col = mix(vec3(.05,.02,.01), col, far);
  return col + vec3(1.,.55,.18)*.35*exp(-r*22.);
}
void main(){
  vec2 p = (vUv - .5)*vec2(uAspect, 1.); float r = length(p), wob = .035*sin(atan(p.y,p.x)*5. + uTime*7. - r*16.);
  vec3 col;
  // Eski sahne burularak ortadaki deliğe akar
  float hole = uIn*uIn*1.55 - .04;
  if (uIn < 1. && r + wob > hole - .05) {
    float tw = uIn*uIn*9.*exp(-r*2.3), pull = uIn*uIn*.75*exp(-max(0., r-hole)*1.7);
    vec2 q = rot(p, tw*uDir) * (1. + pull/max(r,.12)*.55);
    float k = smoothstep(hole-.05, hole+.02, r+wob);
    vec3 a = view(tA, q); a *= mix(.25, 1., smoothstep(hole, hole+.26, r+wob)); 
    col = k < 1. ? mix(tunnel(p), a, k) : a;
  } else col = tunnel(p);
  // Yeni sahne tünelin ucundan açılır, dönüşü yavaşlayarak durur
  if (uOut > 0.) {
    float o = 1. - pow(1. - uOut, 2.4), R = o*1.75, k = smoothstep(R+.02, R-.12, r + wob*(1.-o));
    if (k > 0.) { float s = 1. - uOut; vec2 q = rot(p, -s*s*(3.2 + 2.*exp(-r*2.))*uDir) * mix(2.6, 1., 1. - pow(s, 2.2)); vec3 b = view(tB, q); col = mix(col, b*mix(1.35,1.,o), k); }
  }
  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Bütün geçişler: A sahnesi girdapta yutulur, sonsuz koltuk tüneli akar, B sahnesi dönerek açılır. */
export class Vortex {
  active = false; readonly u: Record<string, { value: any }>;
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private ta = this.target(); private tb = this.target();
  constructor() {
    this.u = { tA: { value: this.ta.texture }, tB: { value: this.tb.texture }, tVel: { value: velvetTex('#8a3d34', '#e2a552', '#6f8f62') }, tFoam: { value: foamTex() }, tNine: { value: ninetiesTex() }, tStraw: { value: strawTex() }, uIn: { value: 0 }, uOut: { value: 0 }, uT: { value: 0 }, uAspect: { value: 1 }, uDir: { value: 1 }, uEra: { value: 0 }, uTime: { value: 0 } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG, depthTest: false, depthWrite: false }));
    m.frustumCulled = false; this.scene.add(m);
  }
  private target() { return new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping }); }
  resize(w: number, h: number, ratio: number) { this.ta.setSize(Math.ceil(w * ratio), Math.ceil(h * ratio)); this.tb.setSize(Math.ceil(w * ratio), Math.ceil(h * ratio)); this.u.uAspect.value = w / h; }
  render(r: THREE.WebGLRenderer, dt: number, a: () => void, b: () => void) {
    const u = this.u; u.uTime.value += dt; u.uT.value += dt * (1.2 + 2.2 * u.uIn.value * (1 - u.uOut.value));
    if (u.uIn.value < 1) { r.setRenderTarget(this.ta); a(); }
    if (u.uOut.value > 0) { r.setRenderTarget(this.tb); b(); }
    r.setRenderTarget(null); r.render(this.scene, this.cam);
  }
  /** Ara hedeflerin ve girdabın gölgelendiricilerini önceden derler. */
  prewarm(r: THREE.WebGLRenderer, a: () => void, b: () => void) { this.u.uIn.value = 0.5; this.u.uOut.value = 0.5; this.render(r, 0, a, b); this.u.uIn.value = this.u.uOut.value = 0; }
}
