import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise } from '../../../../shared/noise.js';
import { SEC, FACS, X0, Y0, height, onWall, wallAt, inGap } from './data.js';
import { std as plain } from './look.js';
import { ROADS, PATHS, along, roofs } from './land.js';
import { Cars, traffic, flow } from '../../../../shared/cars.js';
import { People, crowd } from '../../../../shared/people.js';
const std = (o, p) => plain({ name: 'Life', ...o }, p);      // 움직이는 것은 날씨에 젖기만 하고 눈은 쌓이지 않는다(weather.js)
// 움직이는 것들: 차, 걷는 사람, 깃발, 플라잉수원 열기구, 연
const R = rng(21), o = new THREE.Object3D(), PI2 = Math.PI * 2, add = (scene, m, l = 1) => { m.layers.set(l); m.frustumCulled = false; scene.add(m); return m; };
// 물에 비치지 않는 1번 층에 넣고, 밤에는 가로등과 성곽등의 빛을 받게 한다
const lay = P => P.root.traverse(m => m.layers.set(1)), lit = (k, name = 'Life') => (o, p = {}) => std({ ...o, name }, { ...p, emit: `vec2 lm=lamps(vW); totalEmissiveRadiance+=diffuseColor.rgb*uLamp*(${k});` });
const flat = (P, s0 = P[0]) => Math.hypot(P.at(-1)[0] - s0[0], P.at(-1)[1] - s0[1]);
// 다리 위: 땅보다 높이 지나는 길의 토막. 나머지는 땅의 높이를 따른다
const decks = (L, w) => L.flatMap(r => r.p.slice(1).flatMap((b, i) => { const a = r.p[i]; return a[2] - height(a[0], a[1]) > .25 || b[2] - height(b[0], b[1]) > .25 ? [[a, b, w ?? r.w / 2 + 1]] : []; }));
const over = (T, x, y, h = height(x, y)) => { let z = h + .02; for (const [a, b, w] of T) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, u = ((x - a[0]) * dx + (y - a[1]) * dy) / l; if (u > -.5 && u < l + .5 && Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / l < w) z = Math.max(z, a[2] + (b[2] - a[2]) * Math.min(1, Math.max(0, u / l))); } return z; };

// ── 차: 지도에서 토막 난 길을 곧게 이어지는 것끼리 잇고, 노면의 차선에 맞춰 오른쪽으로 달린다
function streets() {
  const L = ROADS.filter(r => flat(r.p) > 3).map(r => ({ w: r.w, one: r.one, p: r.p })), ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), rev = r => ({ ...r, p: [...r.p].reverse() });
  for (let go = true; go;) {
    go = false; let best = .7, hit = null; for (const a of L) for (const b of L) if (a !== b && a.w === b.w && a.one === b.one) for (const A of a.one ? [a] : [a, rev(a)]) for (const B of a.one ? [b] : [b, rev(b)]) { if (flat(A.p, B.p[0]) > 1.5) continue; const d = ang(B.p[0], B.p[1]) - ang(A.p.at(-2), A.p.at(-1)), e = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (e < best) { best = e; hit = [a, b, A, B]; } }
    if (hit) { const [a, b, A, B] = hit; L.splice(L.indexOf(a), 1); L.splice(L.indexOf(b), 1); L.push({ ...A, p: [...A.p, ...B.p.slice(1)] }); go = true; }
  }
  return L.map(r => { const lanes = r.one ? r.w > 13 ? 4 : Math.round(r.w / 3.3) : r.w > 12 ? 2 : 1; return { path: r.p.map(q => [q[0], q[2], -q[1]]), two: !r.one, lanes, lw: r.w / (r.one ? 1 : 2) / lanes, speed: 9.5, round: 8 }; }).filter(r => r.path.reduce((a, p, i, P) => i ? a + Math.hypot(p[0] - P[i - 1][0], p[2] - P[i - 1][2]) : 0, 0) > 60);
}

// ── 걷는 사람: 성벽 윗길과 산책길. 낮에 많고 밤에는 드문드문
// 성벽 윗길에서 누각이 길을 막지 않는 구간 [구간, 처음, 끝]. 그 안을 오간다
const RUN = [[0, 5, 1682], [0, 1700, 1876], [1, 6, 536], [2, 6, 41], [2, 52, 359], [3, 62, 735], [3, 749, 934], [4, 10, 1184], [4, 1198, 1244]];
// 윗면이 성벽선보다 높은 곳 [구간, 처음, 끝, 높이]와 여장 모서리나 계단을 비켜 가는 곳 [구간, 자리, 안쪽으로 비키는 거리]
const LIFT = [[0, 39, 84, .16], [0, 119, 126, .21], [0, 126, 145, .12], [0, 164, 209, .2], [0, 209, 240, .09], [0, 240, 255, .21], [0, 255, 263, .09], [0, 263, 269, .22], [0, 269, 293, .1], [0, 522, 529, .09], [0, 535.2, 538.4, .4], [0, 751.5, 755.3, .26], [0, 1274, 1338, .14], [0, 1372, 1441, .135], [0, 1507, 1519, .12], [0, 1548.7, 1570, .1], [4, 817.5, 821.5, .09]];
const BEND = [[0, 200.5, 2.6], [0, 354, 1.45], [0, 1471.5, 2.3], [1, 304, 2.2], [1, 496.3, 2.6], [2, 213.7, 2.2], [3, 826, 2.2], [4, 525, 2.2]], mixed = { man: 5, woman: 5, dress: 1.2, child: 1, hiker: 1.2, hanbokF: .5, hanbokM: .3 };
// 산책길에서 걸을 수 있는 토막: 성벽 속, 건물과 시설, 행궁의 담을 지나는 곳은 뺀다
const BLOCK = FACS.filter(f => !/문$|옹성|여민각/.test(f.n) || /암문$/.test(f.n)).map(f => ({ p: f.p, h: f.n === '화성행궁' ? [66, 64] : f.h, c: Math.cos(f.r), s: Math.sin(f.r) }));
const roofAt = (x, y) => roofs[Math.max(0, Math.min(1023, Math.floor((y - Y0) / 2.5))) * 1024 + Math.max(0, Math.min(1023, Math.floor((x - X0) / 2.5)))];
const SHUT = [[431, -721, 30], [990, 340, 9], [-20, -395, 12], [540, -662, 28]];      // 남수문 옆 계단, 창룡문 옹성, 행궁 앞 담, 동삼치 밖 비탈 [x, y, 반지름]
function open(x, y, z) {
  if (SHUT.some(c => Math.hypot(c[0] - x, c[1] - y) < c[2])) return false;
  const w = wallAt(x, y); if (w && !inGap(w.k, w.s)) { const p = onWall(w.k, w.s), d = (p.x - x) ** 2 + (p.y - y) ** 2; if (w.out > -4.8 && w.out < 1.6 && d - w.out ** 2 < 6) return false; }
  for (const f of BLOCK) { const dx = x - f.p[0], dy = y - f.p[1]; if (Math.abs(dx * f.c + dy * f.s) < f.h[0] + 1.2 && Math.abs(dy * f.c - dx * f.s) < f.h[1] + 1.2) return false; }
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (roofAt(x + i, y + j) > z + 1) return false; return true;
}
function trails() { const L = []; for (const p of PATHS) { if (p.L < 40) continue; let a = -1; for (let s = 1; s <= p.L; s += 1) { const [x, y, z] = along(p, s), ok = s < p.L - 1 && open(x, y, z); if (ok && a < 0) a = s; if (!ok && a >= 0) { if (s - a > 25) L.push({ p, a, b: s - 1 }); a = -1; } } } return L; }
class Walkers {
  constructor(scene) {
    this.decks = [...decks(PATHS, 2), ...decks(ROADS)]; const L = this.l = [], kinds = crowd(900, mixed, 11); let n = 0; const who = child => { const k = kinds[n++].kind; return !child && k === 'child' ? 'woman' : k; };
    // 성벽 윗길: 혼자이거나 둘이 나란히. 둘째 사람은 mate를 따라간다
    for (const [k, a, b] of RUN) for (let s = a + R() * 20; s < b; s += 14 + R() * 40) { const v = (R() < .5 ? -1 : 1) * (1 + R() * .35), q = { kind: who(), k, a, b, s, v, off: 0 }; L.push(q); if (R() < .5) L.push(q.pal = { kind: who(true), k, mate: q, lag: 0, off: 0 }); }
    const T = trails(), sum = T.reduce((a, t) => a + t.b - t.a, 0); for (const t of T) for (let i = 0, c = 170 * (t.b - t.a) / sum, m = Math.floor(c + R()); i < m; i++) L.push({ kind: who(), t, a: t.a, b: t.b, s: t.a + R() * (t.b - t.a), v: (R() < .5 ? -1 : 1) * (1 + R() * .4), side: .35 + R() * .4 });
    for (const q of L) q.pace = q.mate ? Math.abs(q.mate.v) : Math.abs(q.v); this.P = new People(scene, lit('wl(0.)*lm.r*1.6+vec3(1.,.74,.46)*lm.g*1.3+.05'), L, { near: 24, far: 500, keep: 1.1, cast: false, seed: 5 }); lay(this.P); this.place(0, null, null);
  }
  // cam: 카메라의 자리, look: 보는 쪽(뒤에 있는 사람은 그리지 않는다), tour: 성벽을 따라 걷는 시점이면 앞의 사람이 여장 쪽으로 한 줄로 비켜선다
  // cat: 돌아다니는 고양이의 자리. 앞을 막고 있으면 멈춰 서서 기다리고, 5초가 지나도 그대로면 돌아서 간다
  place(dt, cam, look, tour, cat) {
    const L = this.l, soft = v => 1 - Math.exp(-dt * v), near = (q, r) => cam && Math.hypot(cam.x - q.at[0], cam.z - q.at[2]) < r;
    const meet = o => { if (!cat || !o) return false; const x = cat.x - o.at[0], z = cat.z - o.at[2], d = Math.hypot(x, z); return d < 1.3 && Math.abs(cat.y - o.at[1]) < 1 && x * Math.cos(o.face) - z * Math.sin(o.face) > .25 * d; };
    for (const q of L) {
      if (q.mate) { q.v = q.mate.v; q.lag += ((q.mate.tight ? .95 : 0) - q.lag) * soft(1.6); q.s = Math.min(q.mate.b, Math.max(q.mate.a, q.mate.s - Math.sign(q.v) * q.lag)); q.tight = q.mate.tight; }
      else { const halt = meet(q) || meet(q.pal); q.wait = halt ? (q.wait ?? 0) + dt : 0; if (q.wait > 5) q.v = -q.v; q.pace = halt ? 0 : Math.abs(q.v); if (q.pal) q.pal.pace = q.pace; if (!halt) q.s += q.v * dt; if (q.s > q.b) { q.s = q.b; q.v = -Math.abs(q.v); } else if (q.s < q.a) { q.s = q.a; q.v = Math.abs(q.v); } if (q.k !== undefined) { q.aside = tour && near(q, 45) || !!cat && near(q, 12) && Math.abs(cat.y - q.at[1]) < 2; q.tight = q.aside || L.some(o => o.k === q.k && o.v * q.v < 0 && Math.abs(o.s - q.s) < 5); } }
      let x, y, z, a; if (q.t) { const r = along(q.t.p, q.s), d = q.v > 0 ? 1 : -1, off = q.side * d; a = r[3] + (d < 0 ? Math.PI : 0); x = r[0] + Math.sin(r[3]) * off; y = r[1] - Math.cos(r[3]) * off; z = over(this.decks, x, y, cat && Math.hypot(x - cat.x, y + cat.z) < 90 ? this.floor(x, -y) : undefined); }
      else {
        // 마주 오는 사람과는 서로 오른쪽으로, 걷는 시점의 카메라가 다가오면 여장 쪽으로 붙는다
        const w = onWall(q.k, q.s), u = onWall(q.k, q.s + .5), aside = (q.mate ?? q).aside; let e = aside ? q.v > 0 ? 1.45 : 1.6 : q.tight ? q.v > 0 ? 1.45 : 2.15 : q.mate ? 2.15 : 1.5; for (const [k, s, m] of BEND) if (k === q.k) { const t = Math.max(0, 1 - Math.max(0, Math.abs(q.s - s) - 2.2) / 5); if (t) e += (m > 2 ? Math.max(0, m - e) : m - e) * t * t * (3 - 2 * t); }
        q.off += (e - q.off) * (q.off ? soft(2) : 1); a = Math.atan2(u.y - w.y, u.x - w.x) + (q.v < 0 ? Math.PI : 0); x = w.x - w.mx * q.off; y = w.y - w.my * q.off; z = w.z; for (const [k, s0, s1, h] of LIFT) if (k === q.k && q.s > s0 && q.s < s1) z += h;
      }
      const k = q.on ? Math.min(1, dt * 6) : 1, d = a - q.face; q.at[0] += (x - q.at[0]) * k; q.at[2] += (-y - q.at[2]) * k; q.at[1] = q.t || !q.on ? z : q.at[1] + (z - q.at[1]) * Math.min(1, dt * 9); q.face += Math.atan2(Math.sin(d), Math.cos(d)) * (q.on ? Math.min(1, dt * 5) : 1); q.on = true;
      q.hide = !!look && (q.at[0] - cam.x) * look.x + (q.at[1] - cam.y) * look.y + (q.at[2] - cam.z) * look.z < -3;
    }
  }
  // 둘레 r 안에서 보이는 사람 [x, 발 높이, z]
  near(x, z, r) { return this.l.filter((q, i) => (i * .618) % 1 < this.P.share && Math.hypot(q.at[0] - x, q.at[2] - z) < r).map(q => q.at); }
  update(dt, hour, camera, tour, cat) { camera.getWorldDirection(LOOK); this.P.share = Math.min(1, Math.max(.16, 1 - Math.abs(hour - 14.5) / 8)); this.place(dt, camera.position, LOOK, tour, cat); this.P.keep = tour ? 2.2 : cat ? .75 : 1.1; this.P.update(dt, camera.position); }
}
const LOOK = new THREE.Vector3();
// ── 깃발: 성벽을 따라 26m마다, 창룡문 앞과 연무대 둘레에는 더 많이. 동 파랑, 서 하양, 남 빨강, 북 검정
export const poles = [];      // 깃대 [x, 밑의 높이, z, 길이]
function flags(scene) {
  const L = [], put = (x, y, z, h, w) => { const a = Math.atan2(y + 230, x - 245), c = Math.abs(a) < Math.PI / 4 ? [.035, .10, .42] : a >= Math.PI / 4 && a < Math.PI * .75 ? [.035, .035, .04] : a > -Math.PI * .75 && a <= -Math.PI / 4 ? [.55, .035, .03] : [.78, .78, .74]; L.push([x, y, z, h, w, c]); };
  SEC.forEach((P, k) => { for (let s = 12; s < P.at(-1).s - 6; s += 26) if (!inGap(k, s)) { const p = onWall(k, s); if (Math.hypot(p.x - 363, p.y - 282) < 13) continue; put(p.x - p.mx * 1.02, p.y - p.my * 1.02, p.z, 4.4, 1.35); } });
  const c = FACS.find(f => f.n === '창룡문').p, y = FACS.find(f => f.n === '연무대').p, row = (x, yy, h) => put(x, yy, height(x, yy), h, 2.0); for (let i = 0; i < 9; i++) { row(c[0] - 14 - i * 5.5, c[1] - 9.5, 6.2); row(c[0] - 14 - i * 5.5, c[1] + 9.5, 6.2); } for (let i = 0; i < 7; i++) row(c[0] + 30, c[1] - 24 + i * 8, 6.2); for (let i = 0; i < 8; i++) row(y[0] + 14 + i * 2.6, y[1] - 19 + i * 1.6, 5.6);
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.032, .05, 1, 6).translate(0, .5, 0), std({ color: 0x6a1410, roughness: .6 }, { thin: .035, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.35;' }), L.length), g = new THREE.PlaneGeometry(1, 1, 10, 3).translate(.5, -.5, 0), at = new Float32Array(L.length * 3);
  const cloth = new THREE.InstancedMesh(g, std({ side: THREE.DoubleSide, roughness: .85 }, { vpars: 'attribute vec3 aQ; varying vec2 vQ;', pars: 'varying vec2 vQ;', emit: 'float bd=step(.08,vQ.x)*step(vQ.x,.86)*step(.09,vQ.y)*step(vQ.y,.91); diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.55,.10,.06),.75),diffuseColor.rgb,bd); totalEmissiveRadiance+=diffuseColor.rgb*uLamp*(wl(0.)*(lamps(vW).r*1.2+.22)+.05);', vert: 'vQ=vec2(position.x,-position.y);' }), L.length);
  const was = cloth.material.onBeforeCompile; cloth.material.onBeforeCompile = (s, r) => { was(s, r); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float t=uT*3.4+aQ.x, k=position.x; transformed.z+=(sin(k*5.5-t)*.13+sin(k*9.-t*1.7+position.y*2.)*.05)*k*aQ.y; transformed.y-=k*k*.13*(1.+.5*sin(t*.4)); transformed.x*=.95; }').replace('attribute vec3 aQ;', 'attribute vec3 aQ; uniform float uT;'); };
  L.forEach(([x, yy, z, h, w, col], i) => { o.position.set(x, z - .1, -yy); o.rotation.set(0, 0, 0); o.scale.set(1, h + .2, 1); o.updateMatrix(); pole.setMatrixAt(i, o.matrix); poles.push([x, z, -yy, h]); o.position.set(x, z + h - .05, -yy); o.rotation.set(0, -.35 + noise(x * .01, yy * .01) * .5, 0); o.scale.set(w, w * .9, 1); o.updateMatrix(); cloth.setMatrixAt(i, o.matrix); cloth.setColorAt(i, new THREE.Color(...col)); at.set([R() * 9, 1 / Math.max(.5, w * .7), 0], i * 3); }); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(at, 3)); add(scene, pole); add(scene, cloth).castShadow = false; pole.castShadow = true;
}
// ── 플라잉수원: 줄에 매인 헬륨 열기구. 창룡문 밖 광장에서 약 150m까지 천천히 오르내린다
export const BASE = [1088, 352];
class Balloon {
  constructor(scene) {
    this.g0 = height(...BASE); const grp = this.o = new THREE.Group(), prof = [[.01, -13.2], [1.3, -13], [3.6, -10.6], [6.6, -7.2], [9.1, -3.4], [10.6, .6], [10.9, 3.4], [10.1, 6.6], [7.8, 9.3], [4.4, 11], [.01, 11.6]].map(a => new THREE.Vector2(...a)), skin = std({ roughness: .55 }, { pars: 'varying vec3 vL;', vpars: 'varying vec3 vL;', vert: 'vL=position;', albedo: `float a=atan(vL.z,vL.x), y=vL.y-23., seam=smoothstep(.035,.0,abs(fract(a/6.2832*24.+.5)-.5)); vec3 c=vec3(.80,.78,.72); float band=step(-2.2,y)*step(y,4.6); vec2 g=vec2(a*3.2,y+.0);
      c=mix(c,vec3(.44,.045,.035),step(4.6,y)*step(y,5.6)+step(-3.2,y)*step(y,-2.2)); c=mix(c,vec3(.035,.10,.30),step(6.8,y)*step(y,7.3)+step(-4.6,y)*step(y,-4.1));
      float m=mod(a+.4,1.5708)-.7854, wx=m*10.8; float wl0=step(abs(wx),5.6)*step(-1.4,y)*step(y,.6), par=step(abs(wx),5.6)*step(.6,y)*step(y,1.4)*step(.28,fract(wx/1.4)); float arch=step(length(vec2(wx,max(y+.55,0.))),.75)*step(-1.4,y); float rf=step(1.5,y)*step(y,3.0)*step(abs(wx),3.7-(y-1.5)*1.0+.6*smoothstep(1.9,1.5,y)); c=mix(c,vec3(.10,.13,.20),clamp(wl0*(1.-arch)+par+rf,0.,1.)); diffuseColor.rgb=c*(1.-.18*seam);`,
      emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*uLamp*(.75+.55*smoothstep(31.,11.,vL.y));' }), dark = std({ color: 0x2f3338, roughness: .6 }, {}); const ball = new THREE.Mesh(new THREE.LatheGeometry(prof, 48).translate(0, 23, 0), skin), ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, .75, 8, 28).rotateX(Math.PI / 2).scale(1, 1.1, 1).translate(0, 1.0, 0), std({ color: 0xb9b2a0, roughness: .7 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.55;' })); grp.add(ball, ring);
    const ropes = mergeGeometries([...Array(12)].map((_, i) => { const a = i / 12 * PI2, A = new THREE.Vector3(2.6 * Math.cos(a), 1.7, 2.6 * Math.sin(a)), B = new THREE.Vector3(3.6 * Math.cos(a), 12.4, 3.6 * Math.sin(a)), g = new THREE.CylinderGeometry(.02, .02, A.distanceTo(B), 4); return g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1))); })); grp.add(new THREE.Mesh(ropes, dark)); grp.traverse(m => { m.layers.set(1); m.castShadow = m.isMesh; });
    this.wire = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1, 5).translate(0, .5, 0), std({ color: 0x3a3d40 }, { thin: .03 })); this.wire.layers.set(1); const pad = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10, 2.2, 40), std({ color: 0x9a948a, roughness: .9 }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.5)*uLamp*.3;' })); pad.position.set(BASE[0], this.g0 - .5, -BASE[1]); pad.layers.set(1); pad.receiveShadow = true; scene.add(grp, this.wire, pad); this.t = .30; this.h = 0;
  }
  // 오르고, 머물고, 내려와 손님을 태운다
  update(dt, T, hold) { if (!hold) this.t = (this.t + dt / 80) % 1; const u = this.t, s = v => v * v * (3 - 2 * v), h = u < .32 ? s(u / .32) : u < .62 ? 1 : u < .92 ? 1 - s((u - .62) / .30) : 0; this.h = 1.2 + 148 * h; const sw = h * 7, x = BASE[0] + Math.sin(T * .13) * sw, y = BASE[1] + Math.sin(T * .17 + 1) * sw; this.o.position.set(x, this.g0 + this.h, -y); this.o.rotation.y = T * .02; this.wire.position.set(BASE[0], this.g0, -BASE[1]); const d = new THREE.Vector3(x - BASE[0], this.h, -(y - BASE[1])); this.wire.scale.set(1, d.length(), 1); this.wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
}
// ── 연: 창룡문과 연무대 사이 잔디밭에서 날린다. 낮에만 보인다
class Kites {
  constructor(scene) {
    this.l = [[905, 372], [928, 340], [893, 335], [915, 398], [945, 380]].map(([x, y], i) => ({ x, y, z: height(x, y), h: 30 + i * 9, p: i * 2.1 })); const s = new THREE.Shape([[-.55, -.7], [.55, -.7], [.55, .7], [-.55, .7]].map(a => new THREE.Vector2(...a))); s.holes.push(new THREE.Path().absarc(0, 0, .2, 0, PI2)); this.m = add(scene, new THREE.InstancedMesh(new THREE.ShapeGeometry(s, 14).scale(1.5, 1.5, 1), std({ side: THREE.DoubleSide, roughness: .8 }, { pars: 'varying vec3 vL;', vpars: 'varying vec3 vL;', vert: 'vL=position;', albedo: 'diffuseColor.rgb=mix(vec3(.82,.80,.74),diffuseColor.rgb,step(.25,vL.y)+step(vL.y,-.45));' }), this.l.length)); [[.6, .05, .04], [.05, .15, .5], [.05, .35, .2], [.75, .5, .06], [.1, .1, .12]].forEach((c, i) => this.m.setColorAt(i, new THREE.Color(...c)));
    this.w = add(scene, new THREE.InstancedMesh(new THREE.CylinderGeometry(.012, .012, 1, 4).translate(0, .5, 0), std({ color: 0xcfcabd }, { thin: .012 }), this.l.length));
  }
  update(T, day) { this.m.visible = this.w.visible = day > .3; this.l.forEach((k, i) => { const x = k.x + k.h * .75 + Math.sin(T * .5 + k.p) * 6, y = k.y + Math.sin(T * .37 + k.p * 2) * 9, z = k.z + k.h + Math.sin(T * .8 + k.p) * 3; o.position.set(x, z, -y); o.rotation.set(-.35 + Math.sin(T * 1.7 + k.p) * .12, -1.1, Math.sin(T * 1.3 + k.p) * .25); o.scale.setScalar(1); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); const d = new THREE.Vector3(x - k.x, z - k.z - 1.2, -(y - k.y)); o.position.set(k.x, k.z + 1.2, -k.y); o.scale.set(1, d.length(), 1); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.updateMatrix(); this.w.setMatrixAt(i, o.matrix); }); this.m.instanceMatrix.needsUpdate = this.w.instanceMatrix.needsUpdate = true; }
}
export class Life {
  constructor(scene, sun) {
    const roads = streets(), len = roads.reduce((a, r) => a + r.lanes * (r.two ? 2 : 1) * r.path.reduce((t, p, i, P) => i ? t + Math.hypot(p[0] - P[i - 1][0], p[2] - P[i - 1][2]) : 0, 0), 0), D = decks(ROADS);
    this.cars = new Cars(scene, lit('vec3(1.,.80,.56)*(lm.g*1.4+.12)', 'Vehicle'), traffic(roads, { gap: len / 330, seed: 21 }), { sun, ground: (x, z) => over(D, x, -z), haze: 6000 }); lay(this.cars);
    this.people = new Walkers(scene); flags(scene); this.balloon = new Balloon(scene); this.kites = new Kites(scene);
  }
  // 카메라가 자리를 잡은 뒤에 부른다
  update(dt, hour, camera, lamp, tour, cat) { this.cars.lamp = lamp; this.cars.share = flow(hour); this.cars.update(dt, camera); this.people.update(dt, hour, camera, tour, cat); }
  fly(dt, T, day, hold) { this.balloon.update(dt, T, hold); this.kites.update(T, day); }
}
