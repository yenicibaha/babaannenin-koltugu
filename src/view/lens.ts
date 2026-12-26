import * as THREE from 'three';

const FRAG = `
uniform sampler2D tCol, tDep; uniform vec2 uPx; uniform float uNear, uFar, uFocus, uAperture, uTime, uGrade; varying vec2 vUv;
float dist(vec2 uv){ float d = texture2D(tDep, uv).r; return uNear*uFar/(uFar - d*(uFar - uNear)); }
float coc(float z){ return clamp(abs(z - uFocus)/z*uAperture, 0., 15.); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  float z = dist(vUv), size = coc(z), tot = 1., rad = 1.5; vec3 col = min(texture2D(tCol, vUv).rgb, vec3(9.));
  if (uAperture > 0.) {
    float a = hash(gl_FragCoord.xy)*6.283; vec3 acc = col;
    for (int i = 0; i < 76; i++) {
      if (rad > 15.) break; a += 2.39996;
      vec2 uv = vUv + vec2(cos(a), sin(a))*uPx*rad; float sz = dist(uv), s = coc(sz);
      if (sz > z) s = min(s, size*2.);
      acc += mix(acc/tot, min(texture2D(tCol, uv).rgb, vec3(9.)), smoothstep(rad-.75, rad+.75, s)); tot += 1.; rad += 1.5/rad;
    }
    col = acc/tot;
  }
  float l = dot(col, vec3(.3,.59,.11));
  // Film rengi: gölgeler petrol, ışıklar bal; kenarlar koyulur, ince gren.
  vec3 g = mix(col, vec3(l), .1); g *= mix(vec3(.8,.97,1.08), vec3(1.07,1.,.88), smoothstep(.0,.55,l)); g = mix(g, g*g*(3.-2.*min(g,vec3(1.)))*1.05, .22);
  vec2 q = vUv - .5; g *= 1. - .95*pow(dot(q,q)*1.7, 1.25);
  g *= 1. + (hash(gl_FragCoord.xy + fract(uTime)*913.) - .5)*.075;
  gl_FragColor = vec4(mix(col, g, uGrade), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Kamera merceği: sahneyi alan derinliği, film rengi, kenar karartma ve grenle çizer. */
export class Lens {
  readonly u: Record<string, { value: any }>; private rt: THREE.WebGLRenderTarget; private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.u = { tCol: { value: this.rt.texture }, tDep: { value: this.rt.depthTexture }, uPx: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 1 }, uFocus: { value: 3 }, uAperture: { value: 0 }, uTime: { value: 0 }, uGrade: { value: 1 } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG, depthTest: false, depthWrite: false }));
    m.frustumCulled = false; this.scene.add(m);
  }
  resize(w: number, h: number, ratio: number) { this.rt.setSize(Math.ceil(w * ratio), Math.ceil(h * ratio)); this.u.uPx.value.set(h / w / 720, 1 / 720); }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, t: number) {
    const out = r.getRenderTarget(); this.u.uNear.value = cam.near; this.u.uFar.value = cam.far; this.u.uTime.value = t;
    r.setRenderTarget(this.rt); r.render(scene, cam); r.setRenderTarget(out); r.render(this.scene, this.cam);
  }
}
