// 발밑의 옅은 그늘(blob)과 해가 드리우는 그림자(cast)
import * as THREE from 'three';
import { V, step01, DOWN, clamp } from './maths.js';

// 그림자의 윤곽을 그릴 때 동물만 보이게 하는 층
export const LAYER = 30;
const COL = new THREE.Color();

// ── 바닥에 드리우는 그림자. 해 쪽에서 본 동물의 윤곽을 작은 그림에 그리고, 햇빛이 가는 대로 바닥에 닿는 판에 입힌다. 페이지의 그림자 지도를 읽어
//   그늘에서는 사라진다
export class Shade {
  constructor(size, dark, N = 12, unit = 1) {
    this.size = size;
    this.N = N;
    const n = this.N;
    this.rt = new THREE.WebGLRenderTarget(160, 160, { type: THREE.HalfFloatType });
    this.cam = new THREE.OrthographicCamera(-size / unit, size / unit, size / unit, -size / unit, .1 / unit, 20 / unit);
    this.cam.layers.set(LAYER);
    const grid = n => {
        const g = new THREE.PlaneGeometry(1, 1, n, n);
        g.attributes.position.setUsage(THREE.DynamicDrawUsage);
        g.index.setUsage(THREE.DynamicDrawUsage);
        g.all = g.index.array.slice();
        return g;
      },
      U = (this.U = {
        tS: { value: this.rt.texture }, uD: { value: 0 }, uB: { value: 0 }, uW: { value: .004 },
        uY: { value: new THREE.Vector4(1, 0, 1, 1) },
      });
    const make = (n, code) => {
      const m = new THREE.ShadowMaterial({
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      });
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vS; void main() { vS=uv;');
        s.fragmentShader = s.fragmentShader
          .replace('void main() {', 'uniform sampler2D tS; uniform float uD,uB,uW; uniform vec4 uY; varying vec2 vS; void main() {')
          .replace(/gl_FragColor = vec4\([^;]*;/, code);
      };
      m.customProgramCacheKey = () => code;
      const o = new THREE.Mesh(grid(n), m);
      o.receiveShadow = true;
      o.frustumCulled = false;
      o.renderOrder = 2.5;
      return o;
    };
    this.cast = make(
      n,
      'float a=0.; for(int i=0;i<13;i++){ float r=sqrt(float(i)/13.)*uW, h=float(i)*2.399; a+=texture2D(tS,vS+vec2(cos(h),sin(h))*r).a; } vec2 e=abs(vS-.5)*2.; a=min(a/13.,1.)*smoothstep(1.,.85,max(e.x,e.y)); gl_FragColor=vec4(0.,0.,0.,a*uD*getShadowMask());',
    );
    this.blob = make(
      6,
      'vec2 q=(vS-.5)*2.; q=vec2(q.x*uY.x+q.y*uY.y,q.y*uY.x-q.x*uY.y)/uY.zw; float d=dot(q,q); gl_FragColor=vec4(0.,0.,0.,uB*exp(-d*3.2)*smoothstep(1.,.6,length(vS-.5)*2.));',
    );
    this.dark = dark;
    this.root = new THREE.Group();
    this.root.add(this.blob, this.cast);
    this.u = V();
    this.w = V();
    this.o = V();
    this.s = V();
    this.nn = V();
  }
  // 판의 점마다 햇빛 쪽에서 내려가며 바닥을 찾는다. 이웃한 점이 높이가 다른 바닥(다리 위와 아래, 벼랑의 위와 아래)에 닿은 칸은 허공에 서므로 그리지
  //   않는다
  lay(o, solid, c, dir, size, far, back) {
    const G = o.geometry, p = G.attributes.position, n = Math.sqrt(p.count) - 1, Z = (G.Z ??= new Float32Array(p.count)),
      step = ((((2 * size) / n) * Math.hypot(dir.x, dir.z)) / Math.max(.04, Math.abs(dir.y))) * 4 + .35, { u, w, o: q, s } = this;
    u.set(0, 1, 0);
    if (Math.abs(dir.y) > .95) u.set(1, 0, 0);
    u.crossVectors(u, dir).normalize();
    w.crossVectors(dir, u);
    let mid = 0;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        q.copy(c)
          .addScaledVector(u, (i / n - .5) * 2 * size)
          .addScaledVector(w, (j / n - .5) * 2 * size)
          .addScaledVector(dir, -back);
        let d = far + back;
        const h = solid.ray(q, dir, d, false);
        if (h) d = h.d;
        if (solid.ground && !(h && solid.ground(h.p.x, h.p.z) - h.p.y < solid.gap(h.p.x, h.p.z))) {
          const g = solid.ground(q.x, q.z), t = (q.y - g) / Math.max(.02, -dir.y);
          if (t > 0 && t < d) {
            const y2 = solid.ground(q.x + dir.x * t, q.z + dir.z * t), t2 = (q.y - y2) / Math.max(.02, -dir.y);
            d = Math.min(d, t2);
          }
        }
        s.copy(q).addScaledVector(dir, d - .012);
        Z[j * (n + 1) + i] = s.y > c.y + size && back ? NaN : d;
        p.setXYZ(j * (n + 1) + i, s.x, s.y, s.z);
        if (i === n >> 1 && j === n >> 1) mid = d - back;
      }
    const A = G.all, B = G.index.array;
    let k = 0;
    for (let i = 0; i < A.length; i += 6) {
      const a = Z[A[i]], b = Z[A[i + 1]], d = Z[A[i + 2]], e = Z[A[i + 4]];
      if (Math.max(a, b, d, e) - Math.min(a, b, d, e) < step) for (let j = 0; j < 6; j++) B[k++] = A[i + j];
    }
    G.index.needsUpdate = p.needsUpdate = true;
    G.setDrawRange(0, k);
    return mid;
  }
  update(C, solid) {
    const { renderer, scene, sun } = C, body = C.body.root, K = C.K, dir = this.s;
    this.cast.visible = false;
    const c = (this.cc ??= V());
    c.copy(C.pos);
    const wall = C.S.climb;
    if (wall) c.addScaledVector(wall.n, K.high);
    else c.y += K.high;
    const lit = C.sunless?.() ? 0 : 1;
    this.lit = (this.lit ?? lit) + (lit - (this.lit ?? lit)) * .15;
    const bright = sun.intensity > .02 && this.lit > .02 ? step01(.02, 1, sun.intensity) * this.lit : 0;
    dir.copy(sun.target.position).sub(sun.position).normalize();
    const D = (this.dd ??= V());
    D.copy(dir);
    const high = C.high;
    this.U.uB.value =
      C.mode === 'fly'
        ? .55 * step01(1.0, .05, high)
        : .62 * step01(.8, .05, high) * (wall ? (wall.ph === 'up' ? Math.min(1, wall.t * 4) : 0) : 1);
    this.blob.visible = this.U.uB.value > .01 && !C.over;
    if (this.blob.visible) {
      this.lay(this.blob, solid, c, wall ? this.nn.copy(wall.n).negate() : DOWN, K.blob?.[0] ?? .3, wall ? .4 : 2, 0);
      this.U.uY.value.set(wall ? 0 : Math.cos(C.yaw), wall ? 1 : Math.sin(C.yaw), 1, K.blob?.[1] ?? .55);
    }
    if (bright <= 0 || D.y > -.04 || high > 45) return;
    // 낮게 있으면 판의 아래쪽이 땅속에서 시작하지 않게 해 쪽으로 물러나 내려간다
    const mid = this.lay(this.cast, solid, c, D, this.size, 60, C.mode === 'fly' && high < .8 ? this.size * 1.4 : 0);
    if (mid > 58) return;
    this.U.uD.value = this.dark * bright * step01(45, 18, mid);
    this.U.uW.value = clamp((mid * .0095) / (2 * this.size), .004, .12);
    this.cast.visible = true;
    if (mid > 3 && (this.skip = !this.skip)) return;      // 멀리 드리운 그림자의 윤곽은 두 번에 한 번만 다시 그린다
    // 윤곽: 판과 같은 방향에서 본다
    const cam = this.cam;
    cam.position.copy(c).addScaledVector(D, -5);
    cam.up.copy(this.w);
    cam.lookAt(c);
    if (C.unit !== 1) cam.position.divideScalar(C.unit);
    cam.updateMatrixWorld();
    C.lights(true);
    const to = renderer.getRenderTarget(), need = renderer.shadowMap.needsUpdate,
      was = [renderer.getClearAlpha(), renderer.getClearColor(COL)], hide = this.root.visible;
    renderer.shadowMap.needsUpdate = false;
    this.root.visible = false;
    C.body.thin?.(true);
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(to);
    renderer.setClearColor(was[1], was[0]);
    C.body.thin?.(false);
    this.root.visible = hide;
    renderer.shadowMap.needsUpdate = need;
  }
}
