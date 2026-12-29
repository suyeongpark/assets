import * as THREE from 'three';
import { std, named } from './look.js';
import { PATH } from './bridge.js';
import { People, crowd } from '../../../../shared/people.js';
import { Props } from '../../../../shared/props.js';
import { Mold, hook } from '../../../../shared/mold.js';
import { rng } from '../../../../shared/noise.js';
// 잠수교를 걷고 달리는 사람과 자전거. 2026년 10월 26일부터 차가 다니지 않는다. 가까이 갔을 때 처음 만들고, 멀리서는 셈하지도 그리지도 않는다
//   1:100이므로 뿌리(root)를 .01배로 줄이고 그 안에서는 모두 m로 셈한다. 길은 양 끝에서 되돌아오는 고리이고, 같은 줄은 빠르기가 같아 서로 부딪히지 않는다. 오른쪽으로 다닌다
const M = .01, MAKE = 24, FAR = 15, MID = 4, NEAR = .038;      // 만들기 시작하는 거리, 그리는 거리, 관절이 있는 사람으로 그리는 거리(그 밖은 작은 모형), 이보다 가까우면 숨긴다(화면에 잘린 몸이 보이지 않게)[100m]
const CURB = 4.2, STEP = .18, WALK = 6.1, END = 10;      // 차도의 반폭, 보도의 높이, 보도에서 걷는 줄의 가운데, 다리 끝에서 되돌아서는 자리[m]
const NIGHT = 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.72,.42)*uLamp*.62*(.45+.55*max(vN0.y,0.))+vec3(.5,.55,.8)*.10*uNight);';
const lit = (o, p) => std(o, { ...p, emit: NIGHT }), mix = (a, b, t) => a + (b - a) * t, ss = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t)), TAU = Math.PI * 2;
// 다니는 사람의 비율. 저녁이 가장 붐비고, 낮, 아침의 순서다. 새벽에는 드물다
const bump = (h, c, w) => { const d = Math.abs(((h - c) % 24 + 36) % 24 - 12); return Math.exp(-d * d / w / w); }, busy = h => Math.min(1, .05 + .30 * bump(h, 7.6, 1.6) + .55 * bump(h, 14, 4) + .85 * bump(h, 19.8, 2.4));

// 고리 하나: 곧은 길 D, 반지름 o로 도는 끝, 되돌아오는 길, 다시 끝. 끝에서는 turn까지 늦춘다
class Lap {      // ramp: 늦추고 다시 빨라지는 거리
  constructor(c, o, v, turn, D, ramp = 16) {
    Object.assign(this, { c, o, D }); const L = this.L = 2 * D + TAU * o, n = this.n = Math.ceil(L), t = this.t = new Float64Array(n + 1), half = L / 2;
    for (let i = 0; i < n; i++) { const d = (i + .5) / n * L % half, w = d < D ? (ramp ? ss(Math.min(d, D - d) / ramp) : 1) : 0; t[i + 1] = t[i] + L / n / mix(Math.min(v, turn), v, w); } this.T = t[n];
  }
  // 때 t에 고리의 어디에 있는지[m]
  far(t) { t %= this.T; const A = this.t; let a = 0, b = this.n; while (b - a > 1) { const m = a + b >> 1; A[m] <= t ? a = m : b = m; } this.v = this.L / this.n / (A[b] - A[a]); return (a + (t - A[a]) / (A[b] - A[a])) / this.n * this.L; }
  // 다리 방향의 자리 s와 가로 l, 나아가는 방향 (a, b)
  at(d, q) { const { D, o, c } = this, half = this.L / 2, k = d < half ? 1 : -1, e = d % half; if (e < D) { q.s = k > 0 ? e : D - e; q.l = c + k * o; q.a = k; q.b = 0; } else { const r = (e - D) / o; q.s = (k > 0 ? D : 0) + k * o * Math.sin(r); q.l = c + k * o * Math.cos(r); q.a = k * Math.cos(r); q.b = -k * Math.sin(r); } return q; }
}
// 두 마디가 (dx, 아래로 dy)에 닿게 굽힌다: [윗마디의 각, 굽힌 각]. dir: 1 무릎, -1 팔꿈치
const reach = (dx, dy, a, b, dir) => { const r = Math.min(Math.hypot(dx, dy), (a + b) * .998); return [Math.atan2(dx, dy) + dir * Math.acos((a * a + r * r - b * b) / (2 * a * r)), Math.PI - Math.acos((a * a + b * b - r * r) / (2 * a * b))]; };

// ── 자전거. 모양은 shared/props.js의 세워 둔 자전거를 쓰고, 바퀴와 페달을 가려내어 셰이더에서 돌린다
const R = .33, AXLE = [-.52, .53], CRANK = [-.09, .30], PEDAL = [.105, -.135], SEAT = .895, HIP = -.25, LEAN = .24, TALL = 1.70, k = TALL / 1.72, LOW = SEAT - .815 * k;      // 앞은 +x. HIP: 엉덩이의 앞뒤 자리, LOW: 탄 사람의 발밑 원점의 높이
function bicycle() {
  const P = new Props(new THREE.Scene(), named('Prop', lit), [{ kind: 'bike', at: [0, 0, 0] }], { cast: false }), q = P.sets[0].q[0], A = q.geometry.attributes, more = new Mold(), hx = HIP + Math.sin(LEAN) * .675 * k, hy = LOW + (.93 + Math.cos(LEAN) * .675) * k;
  more.box(.40, .44, .80, .84, -.03, .03, [1, .93, .78, 6]).box(-.66, -.63, .60, .65, -.025, .025, [1, .05, .03, 6]); const lamps = more.t.length; more.ball(hx - .005, hy + .035, 0, .135, .10, .108, [1, 1, 1, 0], 10); const B = more.done().attributes;
  const out = { position: [], normal: [], aP: [], aW: [], aQ: [] }, n = A.position.count, near = (p, x, y, r) => p.every(v => Math.hypot(v[0] - x, v[1] - y) < r);
  for (let i = 0; i < n + B.position.count; i += 3) {
    const S = i < n ? A : B, j = i < n ? i : i - n, p = [0, 1, 2].map(e => [S.position.getX(j + e), S.position.getY(j + e), S.position.getZ(j + e)]), z = Math.min(...p.map(v => Math.abs(v[2]))); let c = [0, 0, 0, 0];
    if (i >= n) c = j / 3 < lamps ? c : [0, 0, 4, 0]; else { if (p.some(v => v[1] < .03 && v[2] > .14)) continue; /* 받침다리 */ const w = AXLE.findIndex(x => near(p, x, R, .35)); if (w >= 0) c = [AXLE[w], R, 1, 0]; else if (z > .034 && near(p, ...CRANK, .125)) c = [...CRANK, 2, 0]; else if (z > .055 && near(p, ...CRANK, .24)) c = [...CRANK, 3, p[0][2] > 0 ? 1 : -1]; }
    for (let e = 0; e < 3; e++) { for (const [key, w] of [['position', 3], ['normal', 3], ['aP', 4], ['aW', 2]]) for (let u = 0; u < w; u++) out[key].push(S[key].getComponent(j + e, u)); out.aQ.push(...c); }
  }
  const g = new THREE.BufferGeometry(); for (const [key, w] of [['position', 3], ['normal', 3], ['aP', 4], ['aW', 2], ['aQ', 4]]) g.setAttribute(key, new THREE.Float32BufferAttribute(out[key], w));
  // aQ: 도는 가운데, 부위(1 바퀴, 2 크랭크, 3 발판, 4 헬멧), 발판이 어느 쪽인지. aS: 바퀴와 크랭크의 각, 헬멧을 썼는지
  hook(q.material, 'ride', {}, [[0, 'void main() {', 'attribute vec4 aQ; attribute vec3 aS; mat2 roll(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }\n', true], [0, '#include <beginnormal_vertex>', 'if(aQ.z>.5&&aQ.z<2.5) objectNormal.xy=roll(aQ.z<1.5?aS.x:aS.y)*objectNormal.xy;'],
    [0, '#include <begin_vertex>', `if(aQ.z>.5&&aQ.z<2.5) transformed.xy=aQ.xy+roll(aQ.z<1.5?aS.x:aS.y)*(transformed.xy-aQ.xy); else if(aQ.z>2.5&&aQ.z<3.5){ vec2 e=vec2(${PEDAL})*aQ.w; transformed.xy+=roll(aS.y)*e-e; } else if(aQ.z>3.5) transformed*=aS.z;`]]);
  return { g, mat: q.material, lamp: v => { P.lamp = v; } };
}
// 먼 곳에서 쓰는 작은 모형. aZ: 0 바지, 1 윗옷, 2 살, 3 검은 것
function tiny(ride) {
  const p = [], z = [], tri = (...v) => v.forEach(([q, c]) => { p.push(...q); z.push(c); }), tube = (Q, n = 6) => { for (let j = 1; j < Q.length; j++) for (let i = 0; i < n; i++) { const f = (q, i) => [[q[1] + Math.cos(i / n * TAU) * q[2], q[0], Math.sin(i / n * TAU) * q[3]], q[4]], a = f(Q[j - 1], i), b = f(Q[j - 1], i + 1), c = f(Q[j], i + 1), d = f(Q[j], i), w = Q[j][4]; for (const v of [a, b, c, d]) v[1] = w; tri(a, d, c); tri(a, c, b); } };
  const up = ride ? .10 : 0, x = ride ? HIP : 0, e = ride ? .13 : 0; tube([[ride ? .35 : 0, x + e, .07, .11, 0], [.88 + up, x, .11, .15, 0], [1.40 + up, x + e, .11, .20, 1], [1.47 + up, x + e, .04, .05, 1], [1.60 + up, x + e * 1.2, .10, .09, 2], [1.72 + up, x + e * 1.2, .02, .02, 3]]);
  if (ride) for (const a of AXLE) for (let i = 0; i < 8; i++) { const f = i => [a + Math.cos(i / 8 * TAU) * R, R + Math.sin(i / 8 * TAU) * R]; for (const w of [-.03, .03]) { const [u, v] = [f(i), f(i + 1)]; w > 0 ? tri([[a, R, w], 3], [[...u, w], 3], [[...v, w], 3]) : tri([[a, R, w], 3], [[...v, w], 3], [[...u, w], 3]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aZ', new THREE.Float32BufferAttribute(z, 1)); g.computeVertexNormals(); return g;
}
// 달리는 다리: 한 걸음(두 발)의 0~STAND에는 발이 땅에 붙어 몸의 빠르기만큼 뒤로 가고, 나머지는 공중에서 앞으로 온다. RUN: [때, 엉덩이, 무릎]
const STAND = .34, GAIT = .64 / STAND, RUN = [...[0, .25, .5, .75, 1].map(u => [u * STAND, ...reach(.28 - .64 * u, .765 - .02 * Math.sin(u * Math.PI) - .06 * u * u, .42, .40, 1)]), [.55, -.10, 1.60], [.75, .62, 1.25], [.90, .60, .55]]; RUN.push([1, RUN[0][1], RUN[0][2]]);
const run = (t, j) => { let i = 0; while (t > RUN[i + 1][0]) i++; const at = i => { const n = RUN.length - 1, w = Math.floor(i / n), K = RUN[(i % n + n) % n]; return [K[0] + w, K[j]]; }, [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)], h = b[0] - a[0], u = (t - a[0]) / h, m = (b[1] - p[1]) / (b[0] - p[0]) * h, n = (q[1] - a[1]) / (q[0] - a[0]) * h, u2 = u * u, u3 = u2 * u; return a[1] * (2 * u3 - 3 * u2 + 1) + m * (u3 - 2 * u2 + u) + b[1] * (3 * u2 - 2 * u3) + n * (u3 - u2); };
const BRIGHT = [[.62, .60, .56], [.55, .10, .03], [.05, .32, .42], [.45, .52, .06], [.50, .05, .16], [.03, .04, .09]], DARK = [[.02, .02, .025], [.03, .05, .11], [.10, .10, .11]], BIKES = [0x2f8f5b, 0xe6e4dc, 0x34507a, 0x9a2f2a, 0x2a2c30, 0xd8a437];

export class Stroll {
  constructor(scene, renderer, comp) { Object.assign(this, { scene, renderer, comp, path: PATH['잠수교'], t: 0, share: -1, state: 0 }); const q = this.path.q, n = q.length; this.line = new THREE.Line3(new THREE.Vector3(q[0], q[2], -q[1]), new THREE.Vector3(q[n - 3], q[n - 1], -q[n - 2])); this.eye = new THREE.Vector3(); this.v = new THREE.Vector3(); }
  make() {
    const r = rng(11), D = this.path.L / M - 2 * END, L = this.all = [], root = this.root = new THREE.Group(), pick = A => A[Math.floor(r() * A.length)], add = (lap, u, p) => L.push(Object.assign(p, { lap, u: u * lap.T, rank: r() })); root.scale.setScalar(M); this.line.getCenter(root.position).setY(0); this.scene.add(root);
    // 보도: 안쪽 두 줄은 걷는 사람(둘이 나란히 걷기도 한다), 바깥 줄은 달리는 사람. 차도: 자전거 두 줄
    for (const s of [-1, 1]) {
      const v = s > 0 ? 1.12 : 1.24, a = new Lap(s * WALK, .35, v, v * .35 / .97, D, 0), b = new Lap(s * WALK, .97, v, v, D, 0), c = new Lap(s * WALK, 1.58, 2.7, 1.5, D), n = 36, W = crowd(n * 2, { man: 4, woman: 4, dress: 1 }, 5 + s);
      for (let i = 0; i < n; i++) { const u = (i + .7 * r()) / n, w = r(); if (w < .82) add(a, u, { ...W[i], v }); if (w > .35) { add(b, u, w > .74 && w < .82 ? { kind: 'child', v } : { ...W[n + i], v }); if (w < .82) L.at(-1).rank = L.at(-2).rank; } }
      for (let i = 0; i < 9; i++) add(c, (i + .6 * r()) / 9, { kind: r() < .6 ? 'man' : 'woman', run: 1, top: pick(BRIGHT), bottom: pick(DARK) });
      // 난간에 기대거나 사진을 찍는 사람
      for (let i = 0; i < 13; i++) { const x = D * (.12 + .76 * (i + .6 * r()) / 13), act = pick(['lean', 'lean', 'photo', 'look']); L.push({ kind: r() < .5 ? 'man' : 'woman', act, fix: [x, s * 8.35, 0, s], rank: r() }); if (r() < .4) L.push({ kind: r() < .5 ? 'woman' : 'man', act: 'lean', fix: [x + .75, s * 8.35, 0, s], rank: L.at(-1).rank }); }
    }
    for (const [o, v, n] of [[3.15, 3.9, 22], [1.7, 4.7, 15]]) { const l = new Lap(0, o, v, 1.7, D); for (let i = 0; i < n; i++) add(l, (i + .6 * r()) / n, { kind: r() < .62 ? 'man' : 'woman', h: TALL, act: 'sit', seat: SEAT, ride: 1, helmet: r() < .6 ? 1 : 0, tint: new THREE.Color(pick(BIKES)), top: pick(BRIGHT), bottom: pick(DARK) }); }
    // 걷고 서 있는 사람은 people.js가 자세를 정하고, 달리는 사람과 자전거 탄 사람은 여기서 정한 자세(J)를 그대로 쓴다(시간을 0으로 넘긴다)
    const opt = { cast: false, blob: .42, far: 1e6, keep: 0 }; this.folk = new People(root, named('People', lit), L.filter(p => !p.run && !p.ride), opt); this.posed = new People(root, named('People', lit), L.filter(p => p.run || p.ride), opt);
    const B = this.bike = bicycle(), nb = L.filter(p => p.ride).length; this.bikes = new THREE.InstancedMesh(B.g, B.mat, nb); this.bikes.setColorAt(0, new THREE.Color()); B.g.setAttribute('aS', this.aS = new THREE.InstancedBufferAttribute(new Float32Array(nb * 3), 3)); root.add(this.bikes);
    const mat = lit({ name: 'People Bike', roughness: .9 }, { vpars: 'attribute float aZ; attribute vec3 aT,aB; varying vec3 vC;', vert: 'vC=aZ<.5?aB:aZ<1.5?aT:aZ<2.5?vec3(.55,.36,.27):vec3(.03);', pars: 'varying vec3 vC;', albedo: 'diffuseColor.rgb=vC;' });
    this.small = [0, 1].map(k => { const n = L.filter(p => !!p.ride === !!k).length, g = tiny(k), m = new THREE.InstancedMesh(g, mat, n); for (const a of ['aT', 'aB']) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); root.add(m); return m; });
    root.traverse(o => { if (o.isMesh) { o.layers.set(1); o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; } for (const k in o.geometry?.attributes) if (o.geometry.attributes[k].isInstancedBufferAttribute) o.geometry.attributes[k].setUsage(THREE.DynamicDrawUsage); });      // 1번 층: 물에 비치지 않는다(상판에 가려 거의 보이지 않는다)
    this.q = {}; this.o = {}; this.m = new THREE.Matrix4(); this.f = new THREE.Frustum(); this.ball = new THREE.Sphere(new THREE.Vector3(), .013);
  }
  // 처음에 이미 가까우면 바로 보이고(첫 화면의 warm이 준비한다), 다가가는 중이면 셰이더가 준비된 뒤에 보인다
  begin(now) {
    this.make(); this.state = 1; if (now) { this.state = 2; return; } this.root.visible = false; const { renderer, comp } = this, to = renderer.getRenderTarget(); renderer.setRenderTarget(comp.readBuffer); renderer.compileAsync(this.root, this.cam, this.scene).then(() => { this.state = 2; }); renderer.setRenderTarget(to);
  }
  update(dt, hour, cam, lamp) {
    this.t += dt; const e = this.eye.setFromMatrixPosition(cam.matrixWorld), d = this.line.closestPointToPoint(e, true, this.v).distanceTo(e); if (!this.state && d < MAKE) { this.cam = cam; this.begin(!dt || this.t < .05); } if (this.state < 2) return; this.root.visible = d < FAR; if (d >= FAR) { this.share = -1; return; }
    const share = busy(hour), jump = this.share < 0 || Math.abs(share - this.share) > .02, { q, o, m, f, ball, path, root, small, bikes } = this, C = root.position, walk = [], pose = [], n = [0, 0]; this.share = share; let nb = 0; f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.bike.lamp(lamp);
    for (const p of this.all) {
      const want = p.rank < share; if (!want && !p.on && !jump) continue; const lap = p.lap; let g = 0; if (lap) { g = lap.far(this.t + p.u); lap.at(g, q); } else [q.s, q.l, q.a, q.b] = p.fix;
      path.at((q.s + END) * M, o); const x = (o.x + o.dy * q.l * M - C.x) / M, z = (-(o.y - o.dx * q.l * M) - C.z) / M, y = o.z / M + (Math.abs(q.l) > CURB ? STEP : 0), hx = o.dx * q.a + o.dy * q.b, hz = -(o.dy * q.a - o.dx * q.b); ball.center.set(x * M + C.x, y * M + .009, z * M + C.z);
      const seen = f.intersectsSphere(ball), away = ball.center.distanceTo(e); if (jump || !seen || away > 6) p.on = want; if (!p.on || !seen || away > FAR || away < NEAR) continue; p.at[0] = x; p.at[1] = y; p.at[2] = z; p.face = Math.atan2(-hz, hx);
      if (away > MID) { const k = p.ride ? 1 : 0, S = small[k], i = n[k]++, s = p.h / 1.72 * ss((FAR - away) / 2); m.set(hx * s, 0, -hz * s, x, 0, s, 0, y, hz * s, 0, hx * s, z, 0, 0, 0, 1); S.setMatrixAt(i, m); S.geometry.attributes.aT.setXYZ(i, ...p.top); S.geometry.attributes.aB.setXYZ(i, ...p.bottom); continue; }
      if (p.ride) {
        const up = o.g * q.a, a = g / (R * 2.2), c = Math.cos(a), s = Math.sin(a), px = PEDAL[0] * c + PEDAL[1] * s, py = PEDAL[1] * c - PEDAL[0] * s, leg = w => reach(CRANK[0] + px * w - .085 - HIP, SEAT + .085 * k - CRANK[1] - py * w - .08, .42 * k, .40 * k, 1), [h0, b0] = leg(-1), [h1, b1] = leg(1), sx = HIP + Math.sin(LEAN) * .455 * k, sy = LOW + (.93 + Math.cos(LEAN) * .455) * k, [u, w] = reach(.08 - sx, sy - 1.05, .275 * k, .27 * k, -1);
        m.set(hx, 0, -hz, x, up, 1, 0, y, hz, 0, hx, z, 0, 0, 0, 1); bikes.setMatrixAt(nb, m); bikes.setColorAt(nb, p.tint); this.aS.setXYZ(nb++, g / R, a, p.helmet); p.at[0] += hx * HIP; p.at[2] += hz * HIP; p.at[1] += up * HIP; p.J = [h0, h1, b0, b1, u + LEAN, u + LEAN, w, w, LEAN, -.10, 0, -.17, 0, 0]; pose.push(p);
      } else if (p.run) {
        const s = p.h / 1.72, t = (p.f + g / (GAIT * s)) % 1, l = (t + .5) % 1, h0 = run(t, 1), h1 = run(l, 1), a = t % .5; p.J = [h0, h1, run(t, 2), run(l, 2), -h0 * .85 - .12, -h1 * .85 - .12, 1.55, 1.55, .11, -.02, 0, .05, .30, 0]; if (a > STAND) p.at[1] += .04 * Math.sin((a - STAND) / (.5 - STAND) * Math.PI); pose.push(p);
      } else { p.pace = lap ? p.v : 0; walk.push(p); }
    }
    const w = this.v.copy(e).sub(C).divideScalar(M); this.folk.list = walk; this.folk.update(dt, w); this.posed.list = pose; this.posed.update(0, w);
    bikes.count = nb; bikes.visible = nb > 0; if (nb) { bikes.instanceMatrix.needsUpdate = bikes.instanceColor.needsUpdate = this.aS.needsUpdate = true; } small.forEach((S, i) => { S.count = n[i]; S.visible = n[i] > 0; if (n[i]) S.instanceMatrix.needsUpdate = S.geometry.attributes.aT.needsUpdate = S.geometry.attributes.aB.needsUpdate = true; });
  }
}
