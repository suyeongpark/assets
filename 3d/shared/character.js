import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
// 동물이 되어 돌아다니기: 움직임, 부딪힘, 따라가는 카메라, 키보드와 조이스틱, 발밑 그림자. 동물의 모양은 hero.js에 있다. 1 단위 = 1m
//   Hero의 KIND.mode가 'fly'면 날고(fly) 'walk'면 걷는다(walk). 자세한 쓰는 법은 docs/shared/character.md
//   import { Kestrel, Cat } from './hero.js';      three-mesh-bvh를 페이지에 설치하고 vite.config.js의 dedupe에 더한다
//   const hero = new Character({ Hero: Kestrel, label: '새가 되어 날기', box: '#scenes', scene, camera, renderer, ctl, sun, std, comp, solid: { meshes, ground, round }, start, limit, onStart, onStop });
//   첫 화면 뒤에 한 번: hero.prepare()      화면마다: if (hero.on) hero.update(dt); else 원래의 카메라 움직임      시점 단추에서: hero.leave()
//   fitWindow의 fov는 hero.on일 때 hero.fov를 돌려주게 한다. 그러지 않으면 창 크기가 바뀔 때 화각이 한 번 튄다
//     Hero: 동물의 모양(hero.js의 클래스)   label, box: 단추의 글과 붙일 곳   float: 단추를 늘 조작판 위에 띄운다(줄이 늘어나 조작판이 높아질 때)   comp: 합성(다시 그릴 판의 종류를 미리 데운다)   emit: 밤에도 어렴풋이 보이게 더할 빛의 코드
//     solid.meshes: 부딪힐 Mesh, 또는 [도형, 행렬] 목록(돌려주는 함수도 된다)   solid.cell: 주면 작은 도형들을 이 크기[m]의 칸으로 합친다   solid.area: [x0, x1, z0, z1] 밖의 도형은 버린다(cell이 있을 때)
//     solid.ground(x, z): 땅의 높이. 도형만으로 충분하면 뺀다   solid.round(x, z, r): 둘레의 둥근 것(나무, 바위덩이) [x, y, z, 옆 반지름, 위아래 반지름] 목록
//     start(): 처음 자리 { at: [x, y, z], yaw }. yaw는 0이 +x, 양수가 -z 쪽   limit: [x0, x1, z0, z1, 천장]. 가까워지면 부드럽게 돌려세운다
//     onStart(), onStop(): 켜고 끌 때 페이지가 할 일   fall: 이 높이 밑으로 떨어지면 안전한 자리로 되돌린다   dim(): 어두운 방 안이면 true(고양이의 눈동자가 커진다)
// 주소에 ch를 붙이면 켠 채로 연다(?ch=1, 동물의 눈으로 보려면 ?ch=2)
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, dt, s) => a + (b - a) * (1 - Math.exp(-dt / s)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), step01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pause = ms => new Promise(r => setTimeout(r, ms)), DOWN = V(0, -1, 0), LAYER = 30;

// ── 부딪히는 것. 도형마다 찾아보기 나무(BVH)를 만드는데, 가까이 갔을 때 하나씩 만든다
export class Solid {
  constructor({ meshes = [], ground, round, cell, area }) { this.src = meshes; this.ground = ground; this.round = round; this.cell = cell; this.area = area; this.items = null; this.balls = []; this.c = V(); this.q = V(); this.box = new THREE.Box3(); this.sph = new THREE.Sphere(); this.ray_ = new THREE.Ray(); this.hit = { d: Infinity, n: V(), p: V() }; }
  // 목록을 읽어 칸으로 나눈다. 조금씩 하는 생성기
  *load() {
    if (this.items) return; const items = [], L = (typeof this.src === 'function' ? this.src() : this.src).map(m => Array.isArray(m) ? m : [m.geometry, (m.updateWorldMatrix(true, false), m.matrixWorld)]), cells = new Map(), v = V(), I4 = new THREE.Matrix4();
    for (const [g, M] of L) {
      const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, same = M.equals(I4); if (!this.cell) { let P = p.array; if (!same || p.isInterleavedBufferAttribute || !(P instanceof Float32Array)) { P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; } } if (!ix) continue; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setIndex(new THREE.BufferAttribute(ix.array, 1)); const b = new THREE.Box3(); for (let i = 0; i < n; i++) { const a = ix.array[i] * 3; v.set(P[a], P[a + 1], P[a + 2]); b.expandByPoint(v); } items.push({ g: q, box: b, n: n / 3 }); yield; continue; }
      const P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
      for (let i = 0; i < n; i += 3) { const a = (ix ? ix.getX(i) : i) * 3, b = (ix ? ix.getX(i + 1) : i + 1) * 3, c = (ix ? ix.getX(i + 2) : i + 2) * 3, x = (P[a] + P[b] + P[c]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, A = this.area; if (i % 12000 === 11997) yield; if (A && (x < A[0] || x > A[1] || z < A[2] || z > A[3])) continue; const k = Math.floor(x / this.cell) * 8192 + Math.floor(z / this.cell); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]); } yield;
    }
    for (const l of cells.values()) { const q = new THREE.BufferGeometry(), P = Float32Array.from(l), b = new THREE.Box3().setFromArray(P); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: l.length / 3 }, (_, i) => i), 1)); items.push({ g: q, box: b, n: l.length / 9 }); yield; }
    this.items = items;
  }
  bvh(o) { return o.bvh ??= new MeshBVH(o.g, { indirect: true }); }
  // 가까운 것을 미리 하나씩 준비한다. 만든 것이 있으면 true
  near(p, R) { let best = null, d0 = R; for (const o of this.items) if (!o.bvh) { const d = o.box.distanceToPoint(p); if (d < d0) { d0 = d; best = o; } } if (best) this.bvh(best); if (this.round) this.balls = this.round(p.x, p.z, 34); return !!best; }
  // 공을 막힌 곳 밖으로 밀어낸다. n: 밀린 방향. 밀린 거리를 돌려준다
  push(c, r, n) {
    const { q, sph, c: o } = this; o.copy(c); n?.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      let moved = 0; for (const it of this.items) { if (it.box.distanceToPoint(c) >= r) continue; sph.center.copy(c); sph.radius = r; this.bvh(it).shapecast({ intersectsBounds: b => b.intersectsSphere(sph), intersectsTriangle: t => { t.closestPointToPoint(c, q); const d = q.distanceTo(c); if (d >= r || d < 1e-7) return false; q.subVectors(c, q).multiplyScalar(1 / d); const e = r - d; c.addScaledVector(q, e); n?.addScaledVector(q, e); sph.center.copy(c); moved += e; return false; } }); }
      for (const b of this.balls) { const x = (c.x - b[0]) / (b[3] + r), y = (c.y - b[1]) / (b[4] + r), z = (c.z - b[2]) / (b[3] + r), l = Math.hypot(x, y, z); if (l >= 1 || l < 1e-5) continue; const u = x / (b[3] + r), v = y / (b[4] + r), w = z / (b[3] + r), g = Math.hypot(u, v, w), e = Math.min((1 - l) * l / g, .5); c.x += u / g * e; c.y += v / g * e; c.z += w / g * e; if (n) { n.x += u / g * e; n.y += v / g * e; n.z += w / g * e; } moved += e; }
      if (moved < 1e-4) break;
    }
    if (n && n.lengthSq() > 0) n.normalize(); return o.distanceTo(c);
  }
  // o에서 d(길이 1) 쪽으로 far까지. 맞으면 { d, n, p }, 아니면 null   balls: 둥근 것도 볼지
  ray(o, d, far, balls = true) {
    const R = this.ray_, H = this.hit; R.origin.copy(o); R.direction.copy(d); H.d = far; H.ball = false; let ok = false; for (const it of this.items) { if (!it.box.containsPoint(o)) { if (!R.intersectBox(it.box, this.q) || this.q.distanceTo(o) > H.d) continue; } const h = this.bvh(it).raycastFirst(R, THREE.DoubleSide, 0, H.d); if (h && h.distance < H.d) { H.d = h.distance; H.n.copy(h.face.normal); if (H.n.dot(d) > 0) H.n.negate(); ok = true; } }
    if (balls) for (const b of this.balls) { const x = (o.x - b[0]) / b[3], y = (o.y - b[1]) / b[4], z = (o.z - b[2]) / b[3], u = d.x / b[3], v = d.y / b[4], w = d.z / b[3], A = u * u + v * v + w * w, B = x * u + y * v + z * w, C = x * x + y * y + z * z - 1; if (C < 0) continue; const D = B * B - A * C; if (D < 0) continue; const t = (-B - Math.sqrt(D)) / A; if (t > 0 && t < H.d) { H.d = t; H.n.set((x + u * t) / b[3], (y + v * t) / b[4], (z + w * t) / b[3]).normalize(); H.ball = ok = true; } }
    if (!ok) return null; H.p.copy(o).addScaledVector(d, H.d); return H;
  }
  // (x, y, z)에서 아래로 가장 가까운 바닥의 높이. 없으면 -Infinity. 법선은 this.hit.n
  floor(x, y, z, far = 60, balls = false) { this.c.set(x, y, z); const h = this.ray(this.c, DOWN, far, balls); let g = h ? h.p.y : -Infinity; if (this.ground) { const e = this.ground(x, z); if (e > g && e <= y + .5) { g = e; this.hit.ball = false; this.hit.n.set(this.ground(x - .5, z) - this.ground(x + .5, z), 1, this.ground(x, z - .5) - this.ground(x, z + .5)).normalize(); } } return g; }
}

// ── 바닥에 드리우는 그림자. 해 쪽에서 본 동물의 윤곽을 작은 그림에 그리고, 햇빛이 가는 대로 바닥에 닿는 판에 입힌다. 페이지의 그림자 지도를 읽어 그늘에서는 사라진다
class Shade {
  constructor(size, dark, N = 12) {
    this.size = size; this.N = N; const n = this.N; this.rt = new THREE.WebGLRenderTarget(160, 160, { type: THREE.HalfFloatType }); this.cam = new THREE.OrthographicCamera(-size, size, size, -size, .1, 20); this.cam.layers.set(LAYER);
    const grid = n => { const g = new THREE.PlaneGeometry(1, 1, n, n); g.attributes.position.setUsage(THREE.DynamicDrawUsage); return g; }, U = this.U = { tS: { value: this.rt.texture }, uD: { value: 0 }, uB: { value: 0 }, uW: { value: .004 }, uY: { value: new THREE.Vector4(1, 0, 1, 1) } };
    const make = (n, code) => { const m = new THREE.ShadowMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vS; void main() { vS=uv;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D tS; uniform float uD,uB,uW; uniform vec4 uY; varying vec2 vS; void main() {').replace(/gl_FragColor = vec4\([^;]*;/, code); }; m.customProgramCacheKey = () => code; const o = new THREE.Mesh(grid(n), m); o.receiveShadow = true; o.frustumCulled = false; o.renderOrder = 2.5; return o; };
    this.cast = make(n, 'float a=0.; for(int i=0;i<13;i++){ float r=sqrt(float(i)/13.)*uW, h=float(i)*2.399; a+=texture2D(tS,vS+vec2(cos(h),sin(h))*r).a; } vec2 e=abs(vS-.5)*2.; a=min(a/13.,1.)*smoothstep(1.,.85,max(e.x,e.y)); gl_FragColor=vec4(0.,0.,0.,a*uD*getShadowMask());');
    this.blob = make(6, 'vec2 q=(vS-.5)*2.; q=vec2(q.x*uY.x+q.y*uY.y,q.y*uY.x-q.x*uY.y)/uY.zw; float d=dot(q,q); gl_FragColor=vec4(0.,0.,0.,uB*exp(-d*3.2)*smoothstep(1.,.6,length(vS-.5)*2.));'); this.dark = dark; this.root = new THREE.Group(); this.root.add(this.blob, this.cast); this.u = V(); this.w = V(); this.o = V(); this.s = V();
  }
  lay(o, solid, c, dir, size, far, back) {      // 판의 점마다 햇빛 쪽에서 내려가며 바닥을 찾는다
    const p = o.geometry.attributes.position, n = Math.sqrt(p.count) - 1, { u, w, o: q, s } = this; u.set(0, 1, 0); if (Math.abs(dir.y) > .95) u.set(1, 0, 0); u.crossVectors(u, dir).normalize(); w.crossVectors(dir, u); let mid = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { q.copy(c).addScaledVector(u, (i / n - .5) * 2 * size).addScaledVector(w, (j / n - .5) * 2 * size).addScaledVector(dir, -back); let d = far + back; const h = solid.ray(q, dir, d, false); if (h) d = h.d; if (solid.ground) { const g = solid.ground(q.x, q.z), t = (q.y - g) / Math.max(.02, -dir.y); if (t > 0 && t < d) { const y2 = solid.ground(q.x + dir.x * t, q.z + dir.z * t), t2 = (q.y - y2) / Math.max(.02, -dir.y); d = Math.min(d, t2); } } s.copy(q).addScaledVector(dir, d - .012); p.setXYZ(j * (n + 1) + i, s.x, s.y, s.z); if (i === n >> 1 && j === n >> 1) mid = d - back; }
    p.needsUpdate = true; return mid;
  }
  update(C, solid) {
    const { renderer, scene, sun } = C, body = C.body.root, K = C.K, dir = this.s; this.cast.visible = false; const c = this.cc ??= V(); c.copy(C.pos); c.y += K.high; const bright = sun.intensity > .02 ? step01(.02, 1, sun.intensity) : 0; dir.copy(sun.target.position).sub(sun.position).normalize(); const D = this.dd ??= V(); D.copy(dir); const high = C.high;
    this.U.uB.value = C.mode === 'fly' ? .55 * step01(1.0, .05, high) : .62 * step01(.8, .05, high); this.blob.visible = this.U.uB.value > .01; if (this.blob.visible) { this.lay(this.blob, solid, c, DOWN, K.blob?.[0] ?? .30, 2, 0); this.U.uY.value.set(Math.cos(C.yaw), Math.sin(C.yaw), 1, K.blob?.[1] ?? .55); }
    if (bright <= 0 || D.y > -.04 || high > 45) return; const mid = this.lay(this.cast, solid, c, D, this.size, 60, 0); if (mid > 58) return;
    this.U.uD.value = this.dark * bright * step01(45, 18, mid); this.U.uW.value = clamp(mid * .0095 / (2 * this.size), .004, .12); this.cast.visible = true; if (mid > 3 && (this.skip = !this.skip)) return;      // 멀리 드리운 그림자의 윤곽은 두 번에 한 번만 다시 그린다
    // 윤곽: 판과 같은 방향에서 본다
    const cam = this.cam; cam.position.copy(c).addScaledVector(D, -5); cam.up.copy(this.w); cam.lookAt(c); cam.updateMatrixWorld(); C.lights(true); const to = renderer.getRenderTarget(), need = renderer.shadowMap.needsUpdate, was = [renderer.getClearAlpha(), renderer.getClearColor(COL)], hide = this.root.visible; renderer.shadowMap.needsUpdate = false; this.root.visible = false; C.body.thin?.(true); renderer.setRenderTarget(this.rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(to); renderer.setClearColor(was[1], was[0]); C.body.thin?.(false); this.root.visible = hide; renderer.shadowMap.needsUpdate = need;
  }
}
const COL = new THREE.Color();

const CSS = `@layer page{#hero-pad{position:fixed;inset:0;pointer-events:none;display:none;z-index:2;user-select:none;-webkit-user-select:none}body.hero #hero-pad{display:block}body.hero #keys{display:none}
#hero-tip{margin-top:8px;font-size:12px;line-height:1.6;color:var(--ink);text-shadow:0 0 4px #000b,0 1px 10px #000a;max-width:250px;display:none}body.hero #hero-tip{display:block}#hero-pad button{position:absolute;pointer-events:auto;touch-action:none;background:#12151c99;border:1px solid #ffffff55;border-radius:50%;width:60px;height:60px;padding:0;font-size:13px;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}#hero-pad button.dn{background:var(--ink);color:#12151c}
#hero-stick{position:absolute;pointer-events:auto;touch-action:none;width:118px;height:118px;border-radius:50%;background:#12151c66;border:1px solid #ffffff55}#hero-stick i{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px;border-radius:50%;background:#f3efe6cc;box-shadow:0 2px 10px #0006}
#hero-stick,#hero-pad button{display:none}@media(pointer:coarse),(max-width:640px){#hero-stick{display:block}#hero-pad button{display:block}#hero-tip{display:none!important}}
.hero-btn.up{position:absolute;right:0;top:-40px;background:var(--panel)}@media(max-width:1000px){.hero-btn{position:absolute;right:0;top:-40px;background:var(--panel)}}.hero-btn[aria-pressed=true]{background:var(--ink)!important}}`;      // 좁은 화면에서는 단추를 조작판 위에 띄워 조작판의 높이를 바꾸지 않는다
const el = (t, id, up) => { const e = document.createElement(t); if (id) e.id = id; up.append(e); return e; };

export class Character {
  constructor({ start, ...o }) {
    Object.assign(this, { fall: -Infinity, emit: '' }, o); this.from = start; this.K = o.Hero.KIND; this.mode = this.K.mode; this.solid = new Solid(o.solid); this.on = false; this.eyes = false; this.fov = this.K.fov; this.pos = V(); this.vel = V(); this.yaw = 0; this.high = 0; this.t = 0; this.S = {}; this.I = { x: 0, y: 0, up: false, down: false, run: false }; this.held = new Set(); this.st = { x: 0, y: 0 }; this.pad = {}; this.cam = { yaw: 0, pitch: 0, oy: 0, op: 0, idle: 9, dist: this.K.dist, free: this.K.dist, at: V(), look: V(), roll: 0, zoom: 1 }; this.body = new o.Hero(o.std, { emit: o.emit ?? '' });
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); const b = document.createElement('button'); b.className = o.float ? 'hero-btn up' : 'hero-btn'; b.textContent = o.label; b.setAttribute('aria-pressed', false); b.title = `${this.K.name}의 몸으로 돌아다니기. 다시 누르거나 Esc를 누르면 돌아온다`; b.onclick = () => { b.blur(); this.on ? this.stop() : this.start(); }; document.querySelector(o.box).append(b); this.button = b; const c = new URLSearchParams(location.search).get('ch'); this.want = c && c !== '0' ? c : null; this.keys();
  }
  // ── 준비: 첫 화면이 나온 뒤 조금씩. 끝나기 전에 단추를 누르면 끝나는 대로 켠다
  prepare(rush) {
    if (rush) this.rush = true; return this.ready ??= (async () => {
      const go = async g => { let t = performance.now(); for (const _ of g) if (performance.now() - t > (this.rush ? 24 : 5)) { await pause(this.rush ? 1 : 12); t = performance.now(); } };
      await go(this.body.build()); await go(this.solid.load()); this.body.root.traverse(o => { o.layers.enable(LAYER); }); this.shade = new Shade(this.K.cast ?? .5, this.K.shade, this.K.grid); this.body.root.visible = this.shade.root.visible = false; this.scene.add(this.body.root, this.shade.root);
      const r = this.renderer, T = [this.comp.renderTarget1, this.comp.renderTarget2]; for (const o of [this.body.root, this.shade.root]) { const to = r.getRenderTarget(); r.setRenderTarget(T[0]); const p = r.compileAsync(o, this.camera, this.scene); r.setRenderTarget(to); await p; await pause(20); }
      this.shade.root.traverse(o => { if (o.isMesh) o.layers.enable(LAYER); });      // 작은 그림에 한 번 그려 두면 처음 보일 때 멈추지 않는다
      for (const rt of new Set(T)) { const t = rt.clone(); t.setSize(4, 4); const cam = this.camera.clone(false); cam.layers.set(LAYER); cam.position.set(0, 0, 3); cam.rotation.set(0, 0, 0); cam.updateMatrixWorld(); const to = r.getRenderTarget(), need = r.shadowMap.needsUpdate; this.lights(true); r.shadowMap.needsUpdate = false; for (const g of [this.body.root, this.shade.root]) { g.visible = true; r.setRenderTarget(t); r.render(this.scene, cam); g.visible = false; await pause(16); } r.setRenderTarget(to); r.shadowMap.needsUpdate = need; t.dispose(); }
      this.shade.root.traverse(o => { if (o.isMesh) o.layers.disable(LAYER); }); this.pos.set(...this.from().at); for (let i = 0; i < 60 && this.solid.near(this.pos, 150); i++) await pause(this.rush ? 1 : 16); this.done = true;
    })();
  }
  lights(on) { this.scene.traverseVisible(o => { if (o.isLight) o.layers.enable(LAYER); }); }
  async start(eyes = false) {
    if (this.on || this.busy) return; if (!this.done) { this.busy = true; const t = this.button.textContent; this.button.textContent = '준비 중'; await this.prepare(true); this.button.textContent = t; this.busy = false; }
    const { camera: c, ctl } = this; this.onStart?.(); this.back = { p: c.position.clone(), t: ctl.target.clone(), near: c.near, fov: c.fov, auto: ctl.autoRotate, min: ctl.minDistance, max: ctl.maxDistance }; ctl.enabled = false; const s = this.from(); this.pos.set(...s.at); this.yaw = s.yaw ?? 0; this.vel.set(0, 0, 0); this.S = {}; this.safe = []; for (const k in this.st) this.st[k] = 0; this.held.clear(); this.pad = {}; this.eyes = eyes; this.solid.near(this.pos, 40); const g = this.solid.floor(this.pos.x, this.pos.y + .3, this.pos.z, 80); if (this.mode === 'walk' || s.perch) { if (g > -1e9) this.pos.y = g; this.S.perch = this.mode === 'fly'; } if (this.mode === 'fly' && !s.perch) this.S.speed = this.K.speed?.[0] ?? 9;
    Object.assign(this.cam, { yaw: this.yaw, pitch: 0, oy: 0, op: 0, idle: 9, free: this.K.dist, roll: 0, zoom: 1, first: true }); this.on = true; this.body.root.visible = this.shade.root.visible = true; this.body.reset?.(); this.button.setAttribute('aria-pressed', true); document.body.classList.add('hero'); this.ui(); this.update(1 / 60);
  }
  // 원래 시점으로 돌아간다. leave()는 돌아가지 않고 끄기만 한다(시점 단추를 눌렀을 때)
  stop() { if (!this.on) return; const { camera: c, ctl, back: b } = this; this.leave(); c.position.copy(b.p); ctl.target.copy(b.t); c.lookAt(b.t); this.onStop?.(); }
  leave() { if (!this.on) return; this.on = false; const { camera: c, ctl, back: b } = this; this.body.root.visible = this.shade.root.visible = false; c.near = b.near; c.fov = b.fov; c.up.set(0, 1, 0); c.updateProjectionMatrix(); ctl.enabled = true; ctl.autoRotate = b.auto; ctl.minDistance = b.min; ctl.maxDistance = b.max; this.button.setAttribute('aria-pressed', false); document.body.classList.remove('hero'); this.held.clear(); }

  // ── 조작. 켰을 때만 페이지의 키보다 먼저 받는다
  keys() {
    const M = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', Space: 'up', KeyE: 'up', KeyQ: 'down', KeyC: 'down', KeyV: 'eye', Escape: 'esc' };
    addEventListener('keydown', e => { if (!this.on || e.metaKey || e.ctrlKey || e.altKey) return; this.run = e.shiftKey; const k = M[e.code]; if (!k) return; const t = e.target.tagName; if (t === 'SELECT' || t === 'INPUT' && e.code.startsWith('Arrow')) return; e.preventDefault(); e.stopImmediatePropagation(); if (k === 'esc') return this.stop(); if (k === 'eye') { if (!e.repeat) this.look(); return; } if (k === 'up' && !e.repeat) this.tap = true; this.held.add(k); }, true);
    addEventListener('keyup', e => { this.run = e.shiftKey; const k = M[e.code]; if (!k) return; this.held.delete(k); if (this.on && e.code === 'Space') { e.preventDefault(); } }, true); addEventListener('blur', () => { this.held.clear(); this.run = false; });
    const c = this.renderer.domElement, C = this.cam, P = new Map(); let gap = 0; c.addEventListener('pointerdown', e => { if (this.on) { P.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; } }); addEventListener('pointerup', e => P.delete(e.pointerId)); addEventListener('pointercancel', e => P.delete(e.pointerId));
    addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p || !this.on) return; const x = e.clientX - p[0], y = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (P.size > 1) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) C.zoom = clamp(C.zoom * gap / d, .55, 2.6); gap = d; return; } C.oy -= x * .0052 * (this.eyes ? -.7 : 1); C.op = clamp(C.op + y * .0038 * (this.eyes ? -.7 : 1), -1.0, 1.25); C.idle = 0; C.drag = true; }); addEventListener('pointerup', () => { if (!P.size) C.drag = false; });
    c.addEventListener('wheel', e => { if (!this.on) return; e.preventDefault(); C.zoom = clamp(C.zoom * Math.exp(e.deltaY * .0012), .55, 2.6); }, { passive: false });
  }
  look() { this.eyes = !this.eyes; this.cam.first = true; this.cam.oy = this.cam.op = 0; this.eyeBtn?.classList.toggle('dn', this.eyes); }
  ui() {
    if (this.box_) { this.place(); return; } const box = this.box_ = el('div', 'hero-pad', document.body), st = el('div', 'hero-stick', box), k = el('i', '', st), fly = this.mode === 'fly'; let id = null;
    const move = e => { const r = st.getBoundingClientRect(), x = (e.clientX - r.left - 59) / 48, y = (e.clientY - r.top - 59) / 48, l = Math.max(1, Math.hypot(x, y)); this.st.x = x / l; this.st.y = -y / l; k.style.transform = `translate(${x / l * 38}px,${y / l * 38}px)`; }; st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); move(e); e.preventDefault(); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); }); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; this.st.x = this.st.y = 0; k.style.transform = ''; });
    const hold = (t, key) => { const b = el('button', '', box); b.textContent = t; b.type = 'button'; b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('dn'); this.pad[key] = true; if (key === 'up') this.tap = true; b.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { b.classList.remove('dn'); this.pad[key] = false; }); return b; }; this.pads = [hold(fly ? '오르기' : '뛰기', 'up'), hold(fly ? '내려가기' : '앉기', 'down')]; const e = this.eyeBtn = el('button', '', box); e.type = 'button'; e.textContent = '눈'; e.title = '동물의 눈으로 보기'; e.onclick = () => this.look(); this.pads.push(e);
    const tip = el('div', 'hero-tip', document.getElementById('clock')); tip.innerHTML = fly ? 'W 날갯짓 · A D 방향 · S 제자리 날기<br>Space 오르기 · Q 내려가기 · Shift 빠르게<br>V 새의 눈 · 끌면 둘러보기 · Esc 나가기' : 'W A S D 걷기 · Shift 달리기 · Space 뛰어오르기<br>C 앉기 · V 고양이의 눈 · 끌면 둘러보기<br>Esc 나가기'; addEventListener('resize', () => this.place()); this.place();
  }
  place() { const y = document.getElementById('panel').offsetHeight + (innerWidth > 1000 && !this.float ? 22 : 62), s = document.getElementById('hero-stick').style; s.left = '14px'; s.bottom = y + 'px'; const P = [[14, 0], [82, 0], [14, 68]]; this.pads.forEach((b, i) => { b.style.right = P[i][0] + 'px'; b.style.bottom = y + P[i][1] + 'px'; }); }
  input() { const I = this.I, h = this.held, k = (a, b) => (h.has(a) ? 1 : 0) - (h.has(b) ? 1 : 0), s = this.st, l = Math.hypot(s.x, s.y); I.x = clamp(k('d', 'a') + (Math.abs(s.x) > .12 ? s.x : 0), -1, 1); I.y = clamp(k('w', 's') + (Math.abs(s.y) > .12 ? s.y : 0), -1, 1); I.up = h.has('up') || !!this.pad.up; I.down = h.has('down') || !!this.pad.down; I.run = !!this.run || l > .93 && s.y > .5; I.tap = !!this.tap; this.tap = false; return I; }

  update(dt) { this.step(dt, this.input()); this.film(dt); this.shade.update(this, this.solid); }
  // 한 걸음. 그리지 않고 이것만 되풀이해 시험할 수 있다
  step(dt, I) { this.t += dt; this.tick = (this.tick ?? 0) + 1; this.solid.near(this.pos, this.tick % 6 ? 0 : this.mode === 'fly' ? 400 : 60); (this.mode === 'fly' ? fly : walk)(this, I, dt); const b = this.body.root; b.position.copy(this.pos); if (this.mode === 'fly') b.position.y += this.K.high; this.ctl.target.copy(this.pos); }

  // ── 카메라: 뒤에서 따라가거나 동물의 눈으로 본다
  film(dt) {
    const c = this.camera, C = this.cam, K = this.K, S = this.S, fly = this.mode === 'fly', moving = Math.hypot(this.vel.x, this.vel.z) > .15, calm = matchMedia('(prefers-reduced-motion:reduce)').matches; C.idle += C.drag ? 0 : dt; if (C.first) { C.at.copy(this.pos); C.yaw = this.yaw; C.roll = 0; C.free = K.dist * C.zoom; }
    if (fly || this.eyes) { C.yaw += wrap(this.yaw - C.yaw) * (1 - Math.exp(-dt / (this.eyes ? .09 : .26))); if (moving && C.idle > 1.2 || this.eyes && moving && C.idle > .5) { const k = Math.exp(-dt / .7); C.oy *= k; C.op *= k; } } else { C.yaw += C.oy; C.oy = 0; if (moving && C.idle > 1.5) { const d = wrap(this.yaw - C.yaw), k = Math.abs(d) > 2.4 ? 0 : .55; C.yaw += clamp(d, -1.2, 1.2) * k * dt; C.op *= Math.exp(-dt / 3); } }
    const want = this.eyes ? (fly ? 58 : 62) : K.fov + (fly ? 9 * step01(14, 34, S.speed ?? 0) : 0), tall = innerWidth < innerHeight ? 12 : 0; this.fov = C.first ? want + tall : damp(this.fov, want + tall, dt, .5); if (Math.abs(c.fov - this.fov) > .01) c.fov = this.fov;
    const pitch = fly ? clamp((this.vel.y ?? 0) * .028, -.5, .4) : 0; C.pitch = C.first ? pitch : damp(C.pitch, pitch, dt, .35); const yaw = C.yaw + C.oy; this.body.root.visible = !this.eyes;
    if (this.eyes) {
      const e = this.body.eye(E); this.toWorld(e); if (C.first) C.at.copy(e); C.at.x = damp(C.at.x, e.x, dt, .02); C.at.z = damp(C.at.z, e.z, dt, .02); C.at.addScaledVector(this.vel, dt * .0); C.at.y = damp(C.at.y, e.y, dt, fly ? .05 : .12); const far = C.at.distanceTo(e); if (far > .12) C.at.lerp(e, 1 - .12 / far); this.peek(C.at, fly ? Math.max(K.high, .12) : .18, fly ? .20 : .05);
      const a = clamp(C.pitch * .8 - C.op * 1 - (fly ? .10 : .02), -1.35, 1.35); c.position.copy(C.at); LK.set(Math.cos(yaw) * Math.cos(a), Math.sin(a), -Math.sin(yaw) * Math.cos(a)).add(c.position); C.roll = damp(C.roll, fly && !calm ? (S.bank ?? 0) * .30 : 0, dt, .2);
    } else {
      // 몸을 조금 늦게 따라간다. 높이는 더 천천히 따라가 계단에서 덜컥거리지 않는다
      const hgt = K.look ?? .1, k = 1 - Math.exp(-dt / (fly ? .05 : .07)); C.at.addScaledVector(this.vel, dt); C.at.x += (this.pos.x - C.at.x) * k; C.at.z += (this.pos.z - C.at.z) * k; if (!fly) { C.vy = C.first ? 0 : damp(C.vy, clamp((this.pos.y - C.py) / Math.max(dt, .001), -6, 6), dt, .14); C.py = this.pos.y; C.at.y += (C.vy - this.vel.y) * dt; } C.at.y += (this.pos.y - C.at.y) * (1 - Math.exp(-dt / (fly ? .06 : .16))); if (!fly) C.at.y = Math.max(C.at.y, this.pos.y - .12); if (C.at.distanceTo(this.pos) > .6) C.at.lerp(this.pos, 1 - .6 / C.at.distanceTo(this.pos));
      const dip = fly && !S.perch ? Math.max(0, -(S.pitch ?? 0)) * 1.1 : 0; C.dip = C.first ? dip : damp(C.dip, dip, dt, .3);      // 내려갈 때는 위로 올라가, 배가 아니라 등과 내려앉을 곳이 보이게 한다
      const a = clamp((K.tilt ?? .20) + C.op - Math.max(0, C.pitch) * .55 + C.dip, -1.0, 1.35), dist = K.dist * C.zoom * (fly ? 1 + .35 * step01(10, 34, S.speed ?? 0) : 1); LK.copy(C.at); LK.y += hgt; B.set(-Math.cos(yaw) * Math.cos(a), Math.sin(a), Math.sin(yaw) * Math.cos(a)); C.roll = damp(C.roll, fly && !calm ? (S.bank ?? 0) * .10 : 0, dt, .3);
      // 사이에 벽이 있으면 당긴다(지나가는 사람과 나무줄기에는 당기지 않는다). 네 귀퉁이까지 보아 모서리가 화면을 가리지 않게 한다
      const see = p => { B.set(-Math.cos(yaw) * Math.cos(p), Math.sin(p), Math.sin(yaw) * Math.cos(p)); const h = this.solid.ray(LK, B, dist + .25, fly); return h ? Math.max(.12, h.d - (fly ? .22 : .10)) : dist; };
      if (!fly) { C.see = (C.see ?? 0) - dt; if (C.see < 0 || C.first) { C.see = .06; const wide = p => Math.min(see(p), see(p - .16)); let best = 0, top = wide(a); for (const p of [.3, .6, .9]) { if (top > dist * .8) break; const f = a + p > 1.35 ? 0 : wide(a + p); if (f > top * 1.12) { top = f; best = p; } } C.want = best; } C.lift = C.first ? C.want : damp(C.lift, C.want, dt, C.want > C.lift ? .16 : .5); }      // 뒤가 막히면 카메라를 위로 들어 넘겨다본다
      let free = see(a + (fly ? 0 : C.lift)); const hd = free < dist ? free : Infinity; R1.set(Math.sin(yaw), 0, Math.cos(yaw)); for (const s of [-1, 1]) { T1.copy(B).multiplyScalar(dist).addScaledVector(R1, s * dist * .16); const l = T1.length(); T1.multiplyScalar(1 / l); const q = this.solid.ray(LK, T1, l, fly); if (q) free = Math.min(free, Math.max(.16, q.d - .12)); } C.free = C.first ? free : free < C.free ? damp(C.free, free, dt, .045) : damp(C.free, free, dt, .55); if (C.free > hd) C.free = hd;
      c.position.copy(LK).addScaledVector(B, C.free); const g = this.solid.ground?.(c.position.x, c.position.z); if (g !== undefined && c.position.y < g + .25) c.position.y = g + .25; this.body.root.visible = C.free > (K.hide ?? .3);
    }
    c.up.set(0, 1, 0); if (Math.abs(C.roll) > 1e-4) { T1.subVectors(LK, c.position).normalize(); c.up.applyAxisAngle(T1, C.roll); } c.lookAt(LK); c.near = this.eyes ? (fly ? .12 : .03) : fly ? S.perch ? .08 : .20 : clamp(C.free * .15, .03, .12); c.updateProjectionMatrix(); c.updateMatrixWorld(); C.first = false;
  }
  // 눈이 벽을 뚫지 않게 한다: 몸 가운데(높이 h)에서 눈까지 훑어 벽 앞에서 멈추고, 벽에서 r만큼 뗀다
  peek(e, h, r) { const o = T1.copy(this.pos), s = this.solid; o.y += h; for (let i = 0; i < 2; i++) { const l = T2.subVectors(e, o).length(); if (l < 1e-4) return; const q = s.ray(o, T2.multiplyScalar(1 / l), l + .02, true); if (q) e.copy(o).addScaledVector(T2, Math.max(0, q.d - .02)); if (!i) s.push(e, r); } }
  toWorld(v) { return v.applyQuaternion(this.body.root.quaternion).add(this.body.root.position); }
}
const E = V(), LK = V(), B = V(), R1 = V(), T1 = V(), T2 = V(), T3 = V(), N1 = V(), EU = new THREE.Euler(0, 0, 0, 'YZX');

// ── 날기. 가만히 두면 활공하며 천천히 가라앉고, 바닥에 가까워지면 날개를 세워 내려앉는다
function fly(C, I, dt) {
  const s = C.S, K = C.K, p = C.pos, v = C.vel, solid = C.solid, L = C.limit; s.speed ??= 0; s.bank ??= 0; s.turn ??= 0; s.vy ??= 0; s.wait = Math.max(0, (s.wait ?? 0) - dt); s.air ??= s.perch ? 0 : 1; const pose = C.P ??= {};
  if (s.perch) {
    // 앉아 있을 때
    const g = solid.floor(p.x, p.y + .25, p.z, 3); if (g > -1e9 && Math.abs(g - p.y) < .4) p.y = damp(p.y, g, dt, .05); C.high = 0; v.set(0, 0, 0); s.speed = 0; s.vy = 0; s.bank = damp(s.bank, 0, dt, .1); s.turn = damp(s.turn, -I.x * 2.2, dt, .12); C.yaw += s.turn * dt; const n = solid.hit.n, tilt = g > -1e9 ? Math.atan2(-(n.x * Math.cos(C.yaw) - n.z * Math.sin(C.yaw)), n.y) : 0; s.pitch = damp(s.pitch ?? .3, .34 + clamp(tilt, -.6, .6) * .75, dt, .12); s.seen = (s.seen ?? 0) - dt; if (s.seen < 0) { const r = Math.sin(C.t * 12.9898) * 43758.5453, q = r - Math.floor(r); s.lk = [(q - .5) * 2.4, (((q * 7) % 1) - .4) * .5]; s.seen = .7 + ((q * 13) % 1) * 2.2; }
    if (I.tap || I.up || I.y > .4) { s.perch = false; s.wait = 1.1; s.vy = 3.4; s.speed = 3.2; s.flap = 1.25; s.nrm = null; }
  } else {
    // 앞으로 내다보고 벽을 피한다
    const hover = I.y < -.3 && !I.down, fast = I.run; T1.set(Math.cos(C.yaw), 0, -Math.sin(C.yaw)); const low = solid.floor(p.x, p.y + .1, p.z, 40, true); C.high = low > -1e9 ? p.y - low : 99; const n = N1.copy(solid.hit.n), leafy = solid.hit.ball;
    const settle = s.wait <= 0 && !I.up && I.y < .4 && C.high < 3.2 && n.y > .74 && !leafy; let go = hover ? 1.2 : fast ? (I.down ? 38 : 27) : I.y > .2 ? 15 : 10; if (settle && !hover) go = mix(1.6, go * .6, step01(.5, 3.2, C.high)); s.speed = damp(s.speed, go, dt, go > s.speed ? .9 : settle || hover ? .42 : 1.6);
    let up = I.up ? (fast ? 9 : 6) : I.down ? (fast ? -24 : -8) : hover ? 0 : I.y > .2 ? 0 : -.75; if (settle && !hover) up = -clamp(C.high * .9, .55, 1.6); else if (!I.up && (I.y > .2 || leafy) && C.high < 1.6) up = (1.6 - C.high) * 3;
    const far = 1.4 + s.speed * .95; T2.copy(T1).multiplyScalar(Math.max(s.speed, 1)).setY(s.vy).normalize(); let dodge = 0; const h = settle ? null : solid.ray(p, T2, far, true); if (h) { const k = (1 - h.d / far) ** 1.5; let a = far, b = far; for (const q of [-.55, .55]) { T3.copy(T2).applyAxisAngle(Y, q); const r = solid.ray(p, T3, far, true); if (r) q < 0 ? a = r.d : b = r.d; } s.side = Math.abs(a - b) > .4 ? (b > a ? 1 : -1) : s.side || 1; dodge = s.side * k * 2.6; up = Math.max(up, k * 7); s.speed = damp(s.speed, Math.min(s.speed, 9), dt, .5 / Math.max(.05, k)); }
    // 바깥으로 나가면 안쪽으로 부드럽게 돌려세운다
    let turn = -I.x * mix(2.1, .95, step01(8, 30, s.speed)); if (L) { const dx = Math.max(L[0] - p.x, 0, p.x - L[1]) * Math.sign(L[0] - p.x > 0 ? 1 : -1), dz = Math.max(L[2] - p.z, 0, p.z - L[3]) * Math.sign(L[2] - p.z > 0 ? 1 : -1), o = Math.hypot(dx, dz); if (o > 0) { const e = wrap(Math.atan2(-dz, dx) - C.yaw), k = Math.min(1, o / 60); turn = mix(turn, clamp(e * 1.6, -1.5, 1.5), k); if (o > 160) { p.x += dx * dt; p.z += dz * dt; } } up = Math.min(up, clamp((L[4] - p.y) / 12, -3, 9)); }
    if (Math.abs(dodge) > .05 && dodge * turn >= 0 || Math.abs(turn) < .3) turn += dodge; s.turn = damp(s.turn, turn, dt, .22); C.yaw += s.turn * dt; s.vy = damp(s.vy, up, dt, up < s.vy ? .55 : .38);
    v.set(Math.cos(C.yaw) * s.speed, s.vy, -Math.sin(C.yaw) * s.speed);
    // 빠를 때는 한 화면을 여러 번으로 나누어 움직여 얇은 것도 지나치지 않는다
    const r = settle ? mix(.08, K.r, step01(.2, 1.2, C.high)) : K.r, m = Math.ceil(v.length() * dt / (.12)) || 1, x0 = p.x, y0 = p.y, z0 = p.z; for (let i = 0; i < m; i++) { p.addScaledVector(v, dt / m); T3.copy(p); T3.y += K.high; const e = solid.push(T3, r, N1); if (e > 1e-5) { p.copy(T3); p.y -= K.high; const d = v.dot(N1); if (d < 0) v.addScaledVector(N1, -d); s.bump = .3; } const g = solid.ground?.(p.x, p.z); if (g !== undefined && p.y < g + .02) { p.y = g + .02; if (v.y < 0) v.y = 0; } }
    if ((s.bump = Math.max(0, (s.bump ?? 0) - dt)) > 0 && dt > 0) { const w = Math.hypot(p.x - x0, p.z - z0) / dt; if (w > .8) { const a = wrap(Math.atan2(z0 - p.z, p.x - x0) - C.yaw); C.yaw += clamp(a, -2.6 * dt, 2.6 * dt); } else s.turn += s.side * 3 * dt; s.speed = damp(s.speed, Math.max(2.5, w), dt, .25); s.vy = damp(s.vy, (p.y - y0) / dt, dt, .2); }
    if (settle) { const g = solid.floor(p.x, p.y + .2, p.z, 2); if (g > -1e9 && p.y - g < .16 && solid.hit.n.y > .74) { s.perch = true; s.seen = 1; } }
    const a = Math.atan(s.speed * -s.turn / 9.8); s.bank = damp(s.bank, clamp(a, -1.05, 1.05), dt, .16); s.brake = damp(s.brake ?? 0, hover ? .75 : settle ? step01(3.2, .7, C.high) : 0, dt, .2); s.pitch = damp(s.pitch ?? 0, mix(clamp(Math.atan2(s.vy, Math.max(s.speed, 3)) * (s.vy < 0 ? .5 : .8), -.95, .7), .62, s.brake), dt, .18);
    // 날갯짓: 오를 때, 앞으로 갈 때, 멈춰 날 때. 활공하다가도 가끔 몇 번 친다
    const cruise = I.y > .2 && !I.down ? (Math.sin(C.t * 1.1) + .35 * Math.sin(C.t * 2.7) > -.25 ? .75 : 0) : 0; s.flap = damp(s.flap ?? 0, I.up ? 1.1 : hover ? .62 : settle ? .7 * step01(2.4, .6, C.high) : s.vy > 1.2 ? .8 : I.down ? 0 : fast ? .95 : Math.max(cruise, s.wait > 0 ? 1.1 : 0), dt, .14);
  }
  s.air = damp(s.air, s.perch ? 0 : 1, dt, .10); pose.air = s.perch ? 0 : 1; pose.speed = s.speed; pose.flap = s.perch ? 0 : s.flap; pose.bank = s.bank; pose.brake = s.perch ? 0 : s.brake; pose.low = C.high < 2.4 ? 1 : 0; pose.dive = s.perch ? 0 : clamp((-s.vy - 5) / 14, 0, 1); pose.level = -s.pitch * (s.perch ? .75 : .8); pose.look = s.perch ? s.lk ?? [0, 0] : [clamp(s.turn * .28, -.5, .5), -.08];
  const q = s.pitch; pose.legA = [.30 - q * .9, -.62, .32 - q * .1]; C.body.pose(dt, pose); C.body.root.quaternion.setFromEuler(EU.set(s.bank, C.yaw, q, 'YZX'));
}
const Y = V(0, 1, 0);

// ── 걷기. 물리 엔진 없이 중력을 직접 센다. 몸은 머리, 가슴, 배, 엉덩이의 공 넷이고, 앞뒤 발밑의 높이를 따로 재어 계단을 탄다
const UP = .34, G = 9.8, BODY = [[.225, .270, .058], [.105, .180, .074], [-.015, .180, .074], [-.130, .185, .070]], WAS = BODY.map(() => V()), NOW = BODY.map(() => V()), P0 = V(), P1 = V(), P2 = V(), F1 = V();
function walk(C, I, dt) {
  const s = C.S, p = C.pos, v = C.vel, solid = C.solid, pose = C.P ??= {}; if (s.speed === undefined) Object.assign(s, { speed: 0, turn: 0, vy: 0, hf: 0, hb: 0, lift: [-1, -1, -1, -1], air: false, wait: 0, sit: false, still: 0, jam: 0, mark: 0, fell: 0, lk: [0, 0], seen: 1 }); pose.land = 0; pose.jumped = false; pose.ready = 0;
  // 디딜 바닥. 올라설 곳은 위로 몸이 들어갈 만큼 비어 있어야 한다(난간의 가로대를 사다리처럼 밟지 않게)
  const f = (x, z, y = p.y, up = UP) => { const g = solid.floor(x, y + up, z, up + 1.6); return g > p.y + .05 && solid.ray(P1.set(x, g + .015, z), Y, .22, false) ? -Infinity : g; }, eyes = C.eyes, cy = C.cam.yaw + (eyes ? C.cam.oy : 0);
  // 가고 싶은 쪽과 빠르기
  let mag = Math.min(1, Math.hypot(I.x, I.y)), back = false, err = 0; if (mag > .12) { s.sit = false; s.still = 0; } else { mag = 0; s.still += dt; } if (I.down && !s.air) s.sit = true; if (s.still > 14 && !s.air) s.sit = true;
  if (mag) { if (eyes) { err = -I.x * 1.1; back = I.y < -.3; mag = Math.abs(I.y) > .1 ? Math.abs(I.y) : 0; } else err = wrap(cy + Math.atan2(-I.x, I.y) - C.yaw); } const run = I.run && !back, max = back ? -.35 : run ? 3.7 : mix(.35, 1.05, mag);
  const rate = clamp(err * (run ? 6 : 7), -5.5, 5.5); s.turn = damp(s.turn, s.air ? rate * .25 : rate, dt, .06); C.yaw += s.turn * dt; const tight = (s.block ?? 0) > .3; s.block = mag && !s.air && Math.abs(err) > .7 && (s.real ?? 1) < .07 && !tight ? (s.block ?? 0) + dt : tight && Math.abs(err) > .5 && s.block < 1.2 ? s.block + dt : 0;      // 막다른 구석에서는 뒷걸음치며 돌아선다
  let go = tight ? -.38 : mag ? max * (eyes ? 1 : clamp(Math.cos(err) * 1.15, .12, 1)) : 0; if (s.wait > 0 || pose.sit > .5) go = 0; if (!s.air) s.speed = damp(s.speed, go, dt, Math.abs(go) > Math.abs(s.speed) ? run ? .28 : .14 : .10); else if (s.hop && mag && s.vy > -2.5) s.speed = 1.25; else if (go > s.speed) s.speed = damp(s.speed, Math.min(go, 1.6), dt, .5); if (!go && Math.abs(s.speed) < .02) s.speed = 0;
  // 무릎 높이의 턱에 막히면 스스로 뛰어오른다. 얇은 난간에는 뛰지 않는다
  s.shut = go > .3 && !s.air && s.wait <= 0 && Math.abs(err) < .5 && (s.real ?? 1) < .12 ? (s.shut ?? 0) + dt : 0; let hop = 0; if (s.shut > .22) { s.shut = -.5; const c = Math.cos(C.yaw), k = -Math.sin(C.yaw), top = q => { const x = p.x + c * q, z = p.z + k * q, g = solid.floor(x, p.y + .72, z, 1); return g > p.y + .2 && !solid.ray(P1.set(x, g + .02, z), Y, .34, false) ? g - p.y : 0; }, a = top(.36), b = top(.50); if (a && b && Math.abs(a - b) < .3 && !solid.ray(P1.set(p.x, p.y + .2, p.z), Y, Math.max(a, b) + .15, false)) hop = Math.max(a, b); }
  // 뛰어오르기: 잠깐 웅크렸다가 뛴다
  if ((I.tap || hop) && !s.air && s.wait <= 0) { s.wait = s.sit ? .16 : .09; s.sit = false; s.still = 0; s.hop = I.tap ? 0 : hop; } if (s.wait > 0) { pose.ready = 1; s.wait -= dt; if (s.wait <= 0 && !s.air) { s.air = true; s.vy = s.hop ? Math.sqrt(2 * G * (s.hop + .14)) : 4.25; s.fell = 0; if (s.hop) s.speed = 1.25; else if (I.y > .3 && !eyes || eyes && I.y > .3) s.speed = Math.max(s.speed, run ? 3.4 : 1.7); } }
  s.twist = mag && !eyes && !s.air && Math.abs(err) > .6 ? (s.twist ?? 0) + dt : Math.max(0, (s.twist ?? 0) - dt * 2);
  const m = Math.max(1, Math.ceil(Math.max(Math.abs(s.speed), Math.abs(s.vy)) * dt / .035)), h = dt / m; P0.copy(p); P2.copy(p); let hit = 0;
  const place = o => { const c = Math.cos(C.yaw), k = Math.sin(C.yaw); for (let i = 0; i < 4; i++) { const [a, b, r] = BODY[i], t = (a + .130) / .235, y = mix(s.hb, s.hf, t); o[i].set(p.x + c * a, p.y + b + Math.max(y, s.lift[i]), p.z - k * a); } };      // 앞에 턱이 있으면 몸의 그 부분을 턱 위로 든다
  if (!s.was) { place(WAS); s.was = true; }
  for (let j = 0; j < m; j++) {
    const c = Math.cos(C.yaw), k = -Math.sin(C.yaw); p.x += c * s.speed * h; p.z += k * s.speed * h; if (s.air) { s.vy = Math.max(-13, s.vy - G * h); p.y += s.vy * h; s.fell += h; const q = Math.exp(-h / .10); s.hf *= q; s.hb *= q; for (let i = 0; i < 4; i++) s.lift[i] = Math.min(s.lift[i], mix(-.25, s.lift[i], q)); }
    if (!s.air) {
      // 발밑: 앞은 가는 쪽으로 조금 내다본다. 너무 높거나 낮은 곳은 딛지 않는다
      const U = UP, F = (q, u = UP) => f(p.x + c * q, p.z + k * q, p.y, u), mid = F(0), a = F(.115, U), a2 = s.speed > .05 ? F(.20, U) : -Infinity, b = F(-.135), ok = (y, u = UP) => y > p.y - .38 && y < p.y + u; let g = -Infinity; for (const y of [mid, a, b]) if (ok(y, y === a ? U : UP) && y > g) g = y;
      s.over = Math.min(...[mid, a, b].map(y => ok(y) ? y : 1e9)) > p.y + .15 ? (s.over ?? 0) + h : 0; if (g === -Infinity || !ok(mid) && !(ok(a, U) && ok(b)) || s.over > .16) { s.air = true; s.vy = 0; s.fell = 0; s.speed = Math.max(s.speed, s.speed > .1 ? .6 : 0); }
      else { const lo = g; let hf = ok(a, U) ? a : lo, hb = ok(b) ? b : lo; if (ok(a2, U) && a2 > hf + .03) hf = mix(hf, a2, .7); const go = s.speed > .05, m2 = go ? F(.065) : -Infinity, b2 = go ? F(-.055) : -Infinity, a3 = go ? F(.29, .56) : -Infinity, T = [Math.max(a2, a3), Math.max(a, a2), Math.max(mid, m2), Math.max(b, b2)]; for (let i = 0; i < 4; i++) s.lift[i] = damp(s.lift[i], T[i] > p.y - .8 && T[i] < p.y + (i ? U : .56) ? T[i] - p.y + BODY[i][2] + .014 - BODY[i][1] : -1, h, .035); const y = Math.max((hf + hb) / 2, ok(mid) ? mid - .03 : -Infinity), d = clamp(hf - hb, -.24, .24), e = damp(p.y, y, h, .055), q = 1 - Math.exp(-h / .055); p.y = e; s.hf += (d / 2 - s.hf) * q; s.hb += (-d / 2 - s.hb) * q; }
    } else if (s.vy <= 0) {
      let g = -Infinity; for (const o of [0, .10, -.12]) { const y = solid.floor(p.x + c * o, p.y + Math.max(.13, -s.vy * h * 2), p.z + k * o, 1.2); if (y > g) g = y; } if (p.y <= g + .004) { pose.land = clamp(-s.vy / 6, .15, 1); p.y = g; s.air = false; s.vy = 0; }
    }
    // 벽: 공을 밀어낸 만큼 몸을 옮기고, 머리나 엉덩이만 밀리면 몸을 돌린다. 땅에서는 옆으로만 밀린다
    let left = 0, held = false, roof = 0; for (let n = 0; n < 5; n++) { place(NOW); let x = 0, y = 0, z = 0, w = 0, spin = 0; roof = 0; const tx = -Math.sin(C.yaw), tz = -Math.cos(C.yaw); for (let i = 0; i < 4; i++) { F1.copy(NOW[i]); const e = solid.push(F1, BODY[i][2], N1); if (e < 1e-4) continue; const dy = F1.y - NOW[i].y; if (!s.air && dy > .75 * e) continue; let dx = F1.x - NOW[i].x, dz = F1.z - NOW[i].z; if (!s.air && dy < -.5 * e) { roof = Math.max(roof, -dy); const q = Math.min(2.5, e / Math.max(.001, Math.hypot(dx, dz))); dx *= q; dz *= q; } const u = BODY[i][0], t = Math.abs(u) > .09 ? (dx * tx + dz * tz) * .6 : 0; if (t) { spin += t / u; dx -= tx * t; dz -= tz * t; } if (Math.abs(dx) > Math.abs(x)) x = dx; if (Math.abs(dz) > Math.abs(z)) z = dz; if (Math.abs(dy) > Math.abs(y)) y = dy; w = Math.max(w, Math.hypot(dx, dz, s.air ? dy : 0)); } left = w; if (!w) break; hit = Math.max(hit, w); p.x += x; p.z += z; C.yaw += clamp(spin, -.12, .12); if (s.air) { p.y += y; if (y > 0 && s.vy < 0) held = true; if (y < 0 && s.vy > 0) s.vy *= .4; } }
    // 그래도 얇은 벽을 넘어갔거나 좁은 틈에 끼면 바로 앞의 자리로 되돌린다
    place(NOW); let cross = left > .012 || roof > Math.max(.012, (s.roof ?? 0) + .001); for (let i = 0; i < 4 && !cross; i++) { F1.subVectors(NOW[i], WAS[i]); const l = F1.length(); if (l > 1e-4) cross = !!solid.ray(WAS[i], F1.multiplyScalar(1 / l), l, false); }
    if (cross) { p.copy(P0); C.yaw = s.yaw0 ?? C.yaw; if (s.h0) { [s.hf, s.hb] = s.h0; s.lift = s.h0[2].slice(); } if (s.air) { held = s.vy <= 0; if (s.vy > 0) s.vy *= .8; } s.speed *= .5; s.jam += h * .5; hit = 1; place(NOW); } for (let i = 0; i < 4; i++) WAS[i].copy(NOW[i]); P0.copy(p); s.yaw0 = C.yaw; if (!cross) s.roof = roof; s.h0 = [s.hf, s.hb, s.lift.slice()];
    // 모서리에 걸려 떨어지지 못하면 조금씩 밀어 내린다
    if (s.air && held) { s.vy = Math.max(s.vy, -1.2); s.hang = (s.hang ?? 0) + h; if (s.hang > .15) { s.speed = Math.cos(s.hang * 3.1) * 1.1; if (s.hang > .5) C.yaw += 2.6 * h; } } else if (s.air) s.hang = Math.max(0, (s.hang ?? 0) - h * .3); else s.hang = 0;
  }
  // 벽에 밀리면 빠르기를 줄이고, 벽을 따라 몸을 돌린다. s.real: 떨림을 뺀, 정말 나아간 빠르기
  const L = C.limit; if (L) { const x = clamp(p.x, L[0], L[1]), z = clamp(p.z, L[2], L[3]); if (x !== p.x || z !== p.z) { p.x = damp(p.x, x, dt, .05); p.z = damp(p.z, z, dt, .05); s.speed = damp(s.speed, 0, dt, .08); } }
  const dx = p.x - (s.x0 ?? p.x), dz = p.z - (s.z0 ?? p.z), real = dt > 0 ? Math.hypot(dx, dz) / dt : 0; s.mx = damp(s.mx ?? 0, dx / Math.max(dt, .001), dt, .12); s.mz = damp(s.mz ?? 0, dz / Math.max(dt, .001), dt, .12); s.real = Math.hypot(s.mx, s.mz); s.x0 = p.x; s.z0 = p.z; if (hit > .0004 && s.speed > .05) { s.speed = Math.min(s.speed, Math.max(real, .10)); if (real > .08 && !s.air) C.yaw += clamp(wrap(Math.atan2(-dz, dx) - C.yaw), -3.5 * dt, 3.5 * dt); }
  v.set(Math.cos(C.yaw) * s.speed, s.vy, -Math.sin(C.yaw) * s.speed);
  // 좁은 틈에 걸리면 둘레에서 몸이 들어갈 자리를 찾아 비켜난다
  if (s.hang > .5 || s.jam > .5 || s.twist > 1.6) {
    const y0 = p.y, w0 = C.yaw, m0 = V().copy(WAS[2]); P0.copy(p); let ok = false; for (let i = 0; i < 48 && !ok; i++) { const a = i * 2.4, r = .12 + (s.hang > 1.1 ? .8 : s.twist > 1.6 ? .5 : .30) * i / 48; C.yaw = w0 + (i % 3 - 1) * .9; p.set(P0.x + Math.cos(a) * r, y0 + (i % 2) * .12, P0.z + Math.sin(a) * r); place(NOW); ok = true; for (let k = 0; k < 4 && ok; k++) { F1.copy(NOW[k]); if (solid.push(F1, BODY[k][2], N1) > .002) ok = false; } for (let k = 0; k < 3 && ok; k++) { F1.subVectors(NOW[k + 1], NOW[k]); const l = F1.length(); ok = !solid.ray(NOW[k], F1.multiplyScalar(1 / l), l, false); } if (ok) { for (const u of [0, 1, 2]) { u > 1 ? P1.copy(P2).setY(P2.y + .24) : u ? P1.copy(P0).setY(y0 + .24) : P1.copy(m0); u ? F1.copy(p).setY(p.y + .24) : F1.copy(NOW[2]); F1.sub(P1); const l = F1.length(); if (solid.ray(P1, F1.multiplyScalar(1 / l), l, false)) ok = false; } ok = ok && f(p.x, p.z, p.y, .1) > -1e9; } }
    if (ok) { place(WAS); s.yaw0 = C.yaw; s.x0 = p.x; s.z0 = p.z; s.h0 = null; s.speed = s.hang = s.jam = s.block = s.twist = 0; C.slip = (C.slip ?? 0) + 1; } else { p.copy(P0); C.yaw = w0; }
  }
  // 안전한 자리를 기억해 두고, 떨어지거나 끼면 돌아간다
  s.jam = mag && s.real < .04 && !s.air ? s.jam : Math.max(0, s.jam - dt * 3); s.mark += dt; if (!s.air && !hit && s.mark > .4) { const q = C.safe[C.safe.length - 1]; if (!q || q.distanceTo(p) > .25) { C.safe.push(p.clone()); if (C.safe.length > 12) C.safe.shift(); } s.mark = 0; }
  if (p.y < C.fall || s.air && (s.fell > 6 || s.hang > 2.5) || s.jam > 1.6 || s.twist > 3) { C.why = s.jam > 1.6 || s.twist > 3 ? 'jam' : s.hang > 2.5 ? 'hang' : 'fall'; const q = C.safe.length > 3 ? C.safe.splice(-3)[0] : C.safe[0] ?? P0.set(...C.from().at); p.copy(q); s.air = false; s.vy = s.speed = s.jam = s.fell = s.hang = s.twist = s.hf = s.hb = 0; s.was = false; s.h0 = null; s.lift = [-1, -1, -1, -1]; C.lost = (C.lost ?? 0) + 1; C.cam.first = true; pose.jumped = true; }
  // 몸짓
  const g = s.air ? solid.floor(p.x, p.y + .1, p.z, 12) : p.y; C.high = g > -1e9 ? Math.max(0, p.y - g) : 9; s.seen -= dt; if (s.seen < 0) { const r = Math.sin(C.t * 12.9898) * 43758.5453, q = r - Math.floor(r); s.lk = q < .25 ? [0, 0] : [(q - .6) * 2.0, (((q * 7) % 1) - .45) * .5]; s.seen = .9 + ((q * 13) % 1) * 2.6; }
  pose.speed = s.air ? 0 : Math.abs(s.speed) * (back ? .6 : 1); pose.turn = s.turn * step01(.05, .8, Math.abs(s.speed)); pose.air = s.air; pose.vy = s.vy; pose.sit = s.sit && !s.air ? 1 : 0; pose.hf = s.hf; pose.hb = s.hb; pose.look = Math.abs(s.speed) > .1 ? [clamp(s.turn * .14, -.45, .45), 0] : s.lk; pose.at = p; pose.yaw = C.yaw; pose.light = clamp(C.sun.intensity * .9, 0, 1) * (C.dim?.() ? .45 : 1);
  pose.foot ??= (x, z, y) => { const q = C.solid.floor(x, y + .38, z, .85); return q > -1e9 ? q : y; }; const r = C.body.root; r.position.copy(p); r.quaternion.setFromAxisAngle(Y, C.yaw); r.updateMatrixWorld(true); C.body.pose(dt, pose);
}

