import * as THREE from 'three';
import { U, HEAD, std } from './look.js';
import { lightMap, A, D, BOARD, BRIDGE, RIVER, height, kindAt, bundAt, wetAt, woodAt, reedAt } from './ground.js';
import { rng } from '../../../../shared/noise.js';
import glb from '../../suncheonman.glb?gz';
import { loadGlb } from '../../../../shared/stage.js';
import { glow as points, setGlow } from '../../../../shared/glow.js';
import { People, crowd } from '../../../../shared/people.js';
import { giveWay } from '../../../../shared/character.js';
import { Animals } from '../../../../shared/animals.js';
// 모델(.glb)에서 가져온 것들과 그 움직임: 탐방로와 다리, 탐조선, 사람, 새, 짱뚱어와 게, 밤의 불빛. 움직임은 분위기를 위해 만든 것이다
const gltf = await loadGlb(glb, true), json = gltf.parser.json, GEO = {};
for (let i = 0; i < json.meshes.length; i++) { const m = await gltf.parser.getDependency('mesh', i); GEO[json.meshes[i].name] = m.geometry; }
const R = rng(21), V = (x, y, z) => new THREE.Vector3(x, z, -y), WARM = 'vec3(1.,.66,.34)';
// SPOT: '흑두루미' 시점의 자리와 바라보는 쪽(d)
export const MUD = [-300, -250], FIELD = [70, 440], SPOT = { x: 20, y: 480, d: [.866, -.5] };

// 길을 거리로 따라간다. at(s) -> 자리와 방향
export class Path {
  constructor(p, closed) { this.p = p; this.closed = closed; this.d = [0]; const n = closed ? p.length + 1 : p.length; for (let i = 1; i < n; i++) { const a = p[i - 1], b = p[i % p.length]; this.d.push(this.d[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } this.L = this.d[n - 1]; }
  at(s, o = {}) { s = this.closed ? ((s % this.L) + this.L) % this.L : Math.min(this.L - .01, Math.max(0, s)); let a = 0, b = this.d.length - 1; while (b - a > 1) { const m = (a + b) >> 1; this.d[m] <= s ? a = m : b = m; } const p = this.p[a], q = this.p[(a + 1) % this.p.length], l = this.d[a + 1] - this.d[a] || 1, f = (s - this.d[a]) / l; o.x = p[0] + (q[0] - p[0]) * f; o.y = p[1] + (q[1] - p[1]) * f; o.z = (p[2] || 0) + ((q[2] || 0) - (p[2] || 0)) * f; o.a = Math.atan2(q[1] - p[1], q[0] - p[0]); return o; }
}
const resample = (p, st) => { const q = new Path(p), n = Math.max(2, Math.round(q.L / st)); return Array.from({ length: n + 1 }, (_, i) => { const o = q.at(i / n * q.L); return [o.x, o.y, o.z]; }); }, blur = (p, n) => { for (let k = 0; k < n; k++) p = p.map((v, i) => i && i < p.length - 1 ? v.map((x, c) => (p[i - 1][c] + 2 * x + p[i + 1][c]) / 4) : v); return p; };
// 뱃길: 지도의 강줄기를 물이 깊은 쪽으로 옮긴다. 오른쪽으로 내려갔다가 돌아온다
export const LANE = (() => {
  let p = resample(RIVER.filter(v => v[1] < 915 && v[1] > -1900), 18); for (let r = 0; r < 3; r++) p = blur(p.map((v, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; let W = 0, S = 0; for (let t = -75; t <= 75; t += 5) { const h = height(v[0] + nx * t, v[1] + ny * t), w = Math.max(0, -1.4 - h) ** 2 * Math.exp(-t * t / 4000); W += w; S += w * t; } const t = W > .01 ? S / W : 0; return [v[0] + nx * t, v[1] + ny * t, 0]; }), 6);
  const side = s => p.map((v, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [v[0] - (b[1] - a[1]) / l * s, v[1] + (b[0] - a[0]) / l * s, 0]; }), c = new THREE.CatmullRomCurve3([...side(-7), ...side(7).reverse()].filter((_, i) => i % 2 === 0).map(v => new THREE.Vector3(v[0], v[1], 0)), true, 'centripetal'); return new Path(c.getSpacedPoints(1100).slice(0, -1).map(v => [v.x, v.y, 0]), true);
})();
export const WALK = new Path(blur(resample([...BRIDGE.slice(-16), ...BOARD[0].slice(1)], 1), 5));

const PAINT = (o = {}, rough = .75) => std({ vertexColors: true, roughness: rough }, o), GLOW = k => ({ emit: `totalEmissiveRadiance+=diffuseColor.rgb*${WARM}*uLamp*${k};` });
const PLANK = { pars: 'varying vec2 vP;', vpars: 'varying vec2 vP;', vert: 'vP=uv;', albedo: `float cd=distance(vW,cameraPosition), b=vP.y/.145, i=floor(b), f=fract(b), k=smoothstep(90.,18.,cd); float r=h21(vec2(i,floor(vP.x/2.4+h21(vec2(i,3.))*2.))); float gr=texture2D(uN,vec2(vP.y*1.9,vP.x*.12+r*7.)).r, st=texture2D(uN,vW.xz*.23).g; diffuseColor.rgb*=mix(1.,(.72+.42*r)*(.72+.55*gr),k*smoothstep(.8,.3,fwidth(b)))*(.80+.38*st); float w=fwidth(b); diffuseColor.rgb*=1.-.80*k*smoothstep(.95,.40,w)*smoothstep(.055+w,.02,min(f,1.-f)); float nl=length(vec2(min(vP.x,abs(vP.x-3.))-.14,(f-.5)*.145)); diffuseColor.rgb*=1.-.5*smoothstep(14.,5.,cd)*smoothstep(.014,.008,nl);`, rough: 'roughnessFactor=.82;' };
const GRAIN = 'float g0=texture2D(uN,vec2((vW.x+vW.z)*.9,vW.y*1.7)).r, g1=texture2D(uN,vW.xz*.31+vW.y*.6).g; diffuseColor.rgb*=.72+.34*g0+.24*g1;';
// 집: 벽에 창을 그리고 밤에는 일부만 켠다 (성산일출봉 페이지의 방법)
const HOUSE = { pars: 'float wLit; vec3 wCol;', albedo: `vec3 fn=normalize(vN0); wLit=0.; vec2 wc=vec2(dot(vW.xz,normalize(vec2(-fn.z,fn.x)+1e-5))/2.9,vW.y/2.8), wi=floor(wc), wf=abs(fract(wc)-.5); float wall=step(abs(fn.y),.4), hs=h21(wi+floor(fn.xz*7.)), wn=smoothstep(.30,.26,wf.x)*smoothstep(.26,.22,wf.y)*step(.30,hs)*wall; diffuseColor.rgb*=.8+.4*texture2D(uN,vW.xz*.2+vW.y*.3).r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.045,.055),wn*.85); wLit=wn*step(.55,h21(wi*1.7+3.)); wCol=mix(vec3(1.,.62,.28),vec3(.95,.92,.82),step(.62,h21(wi+9.)));`, emit: 'totalEmissiveRadiance+=wCol*wLit*uCity*1.2+diffuseColor.rgb*vec3(1.,.70,.42)*uCity*.18;' };

// 빛점: 멀리서는 작은 점, 가까이서는 번진 빛 (성산일출봉 페이지에서 가져옴)
// L: [x, y, z, 빛깔 셋, 반지름]
function glow(L) { const g = points(L.length, { uniforms: U, head: HEAD, wide: false, min: '2.2', dim: '.24', fade: ['17000.', '1.3'], core: ['a*a*a', '.8', '.34', '1.4'] }); L.forEach(([x, y, z, r, gr, b, R], i) => setGlow(g, i, x, y, z, r, gr, b, 0, R)); return g; }

export class Life {
  constructor(scene) {
    this.scene = scene; this.o = new THREE.Object3D(); this.t = 0; this.w = new THREE.Object3D(); this.season = '가을';
    const add = (n, m) => { const M = new THREE.Mesh(GEO[n], m); M.castShadow = M.receiveShadow = true; M.matrixAutoUpdate = false; scene.add(M); return M; }, wood = PAINT({ albedo: GRAIN }, .8);
    this.built = [add('Planks', PAINT(PLANK)), ...['Boardwalk', 'Trail', 'MujinBridge', 'Observatory'].map(n => add(n, wood))]; this.fixed = [...this.built, add('Pier', wood), add('Visitor', PAINT(GLOW('.55'), .5)), add('Houses', PAINT(HOUSE, .85)), add('Greenhouses', PAINT({ ...GLOW('.05'), albedo: 'float gh=abs(fract(dot(vW.xz,vec2(.37,.31)))-.5); diffuseColor.rgb*=(.46+.22*texture2D(uN,vW.xz*.11).r)*vec3(1.18,1.04,.88);' }, .35))];
    const inst = (n, c, m, cast = true) => { const I = new THREE.InstancedMesh(GEO[n], m, c); I.frustumCulled = false; I.castShadow = cast; I.receiveShadow = true; I.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(I); return I; };
    // 탐조선 세 척
    this.boats = [0, 1, 2].map(i => { const m = new THREE.Mesh(GEO.Boat, this.boatMat ??= PAINT(GLOW('.5'), .45)); m.castShadow = m.receiveShadow = true; scene.add(m); return { m, s: [.105, .30, .80][i] * LANE.L, v: [4.6, 4.2, 4.4][i], p: {}, a: 0 }; });
    // 탐방객: 탐방로와 다리를 천천히 오간다. 오른쪽으로 걷고, 빠른 사람이 왼쪽으로 앞지른다. e: 난간에 닿지 않고 비켜설 수 있는 끝
    const men = crowd(245, { man: 4, woman: 4, dress: 1.2, child: 1, hiker: 2 }, 6), xyz = p => p.map(v => [v[0], v[2] || 0, -v[1]]), routes = [[WALK.p, .92], [blur(BOARD[3], 1), .88], [blur(BOARD[2], 1), .62], [BRIDGE, 1.2]].map(([p, e]) => [xyz(p), new Path(p).L, e]);
    for (let i = 0; i < 230; i++) { const [path, L, e] = routes[[0, 0, 1, 1, 2, 3][i % 6]], dir = R() < .5 ? 1 : -1, s = R() * L, u = R(), k = R(); R(); R(); Object.assign(men[i], { path, s, speed: dir * (.75 + .5 * u), e, off0: Math.min(e, .80 - .5 * u + .08 * k), walk: path === routes[0][0] }); }
    // 전망대에 서 있는 사람들. 오른 사람은 저마다 쉬거나 사진을 찍는다
    const [ox, oy, oz] = D.obs, f = [-.905, -.425]; for (let i = 0; i < 15; i++) { const side = (i % 2 ? 1 : -1) * (2.6 + R() * 8), back = Math.abs(side) ** 2 * .035 + .3 + R() * 3.2 * (i % 3 ? 1 : 0); Object.assign(men[230 + i], { at: [ox - f[0] * back - f[1] * side, oz, -(oy - f[1] * back + f[0] * side)], face: Math.atan2(f[1], f[0]) + (R() - .5), act: ['photo', 'stand', 'look', 'stand', 'talk'][i % 5] }); R(); }
    this.men = new People(scene, std, men, { near: 24, far: 420, seed: 9 }); for (let i = 0; i < 735; i++) R();       // 뒤에 놓는 새의 자리가 전과 같게 난수의 차례를 맞춘다
    // 흑두루미: 들에 내려앉은 무리와 줄지어 나는 무리(겨울, 늦가을에는 조금)
    this.stand = [[7.4, -1.9, 0, 2.7], [9.2, 1.0, 1, .3], [8.3, 3.3, 0, 3.4], [12.5, -4.2, 1, 2.1], [13.5, -.8, 0, .4], [14.5, 3.0, 1, 3.6], [12.0, 5.8, 0, 2.9], [17, -6.5, 0, .8], [18, 1.2, 1, 2.2], [19, 7.2, 0, 3.3], [21, -2.4, 0, 3.0]].map(([f, s, k, a]) => { const x = SPOT.x + SPOT.d[0] * f - SPOT.d[1] * s, y = SPOT.y + SPOT.d[1] * f + SPOT.d[0] * s; return [x, y, height(x, y), a, k, 1]; }); let guard = 0; while (this.stand.length < 330 && guard++ < 2e4) { const g = R(), x = FIELD[0] + (R() + R() + R() - 1.5) * 210, y = FIELD[1] + (R() + R() + R() - 1.5) * 130; if (kindAt(x, y) > 30 && kindAt(x, y) < 250 && bundAt(x, y) > 1.2 && Math.hypot(x - SPOT.x, y - SPOT.y) > 21) this.stand.push([x, y, height(x, y), R() * 6.28, g < .42 ? 1 : 0, .92 + .14 * R()]); }
    const bird = () => PAINT({ albedo: 'diffuseColor.rgb*=.70+.38*texture2D(uN,vec2(vW.x+vW.z,vW.y*1.7)*1.3).r+.34*texture2D(uN,vec2(vW.x-vW.z,vW.y*2.6)*4.1).g;' }, .85); this.st = [0, 1].map(k => inst(k ? 'CraneFeed' : 'CraneStand', this.stand.filter(b => b[4] === k).length, bird())); [0, 1].forEach(k => { let i = 0; for (const b of this.stand) if (b[4] === k) this.put(this.st[k], i++, b[0], b[1], b[2], b[3], b[5]); this.st[k].instanceMatrix.needsUpdate = true; });
    this.fly = []; this.tails = []; const flock = (n, cx, cy, rx, ry, z, ph) => { for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, k = (i + 1) >> 1; this.fly.push({ cx, cy, rx, ry, z: z + (R() - .5) * 1.4, ph, back: k * 2.7 + R() * .8, side: s * k * 2.1 + (R() - .5) * .9, f: R() * 6 }); } const k = n + 1 >> 1, small = ry < 100; this.tails.push({ cx, cy, rx, ry, z, ph, back: small ? 9 : k * 2.7 + .4, side: small ? 0 : (n % 2 ? 1 : -1) * k * 2.1, f: 0, last: this.fly.length }); };      // tails: 무리마다 비워 둔 자리. 줄 끝이고, 작게 도는 무리는 줄 끝이 너무 급히 돌아 두 줄의 사이다. last: 그 무리가 날고 있을 때의 마리 수(nFly)
     flock(27, SPOT.x + 104, SPOT.y - 60, 110, 60, 19, 1.75); flock(41, -260, 190, 330, 260, 34, 0); flock(29, -200, 60, 420, 330, 52, 2.1); flock(35, -420, 380, 300, 210, 24, 4.0); flock(23, -100, -100, 560, 360, 70, 5.2);
    this.body = inst('CraneFly', this.fly.length, bird(), false); this.wing = inst('CraneWing', this.fly.length * 2, std({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }, {}), false);
    // 갯벌의 백로, 강의 오리: 자리
    this.egrets = []; guard = 0; while (this.egrets.length < 46 && guard++ < 2e4) { const x = -1500 + R() * 2000, y = -900 + R() * 900, h = height(x, y); if (wetAt(x, y) && h > -.6 && h < 1.1 && reedAt(x, y) < -3) this.egrets.push([x, y, h, R() * 6.28, .85 + .3 * R()]); }
    // 백로는 물이 얕은 갯벌을 거닐며 쪼고, 오리는 물 위에 떠 있다. 둘 다 배나 카메라가 다가오면 날아오른다. 오리의 자리는 강가에서 물이 깊은 쪽으로 당긴다
    const wade = (x, z) => { const h = height(x, -z); return h > U.uTide.value - .10 && h < 1.1 && reedAt(x, -z) < -3; }, afloat = (x, z) => height(x, -z) < U.uTide.value - .15; this.ducks = [];
    for (let i = 0; i < 64; i++) { const s = [.04, .13, .20, .27][i % 4] * LANE.L, p = LANE.at(s + R() * 46), at = w => [p.x + Math.sin(p.a) * w, p.y - Math.cos(p.a) * w]; let w = 16 + R() * 14; while (w > 11 && height(...at(w)) > -.9) w -= 1; const [x, y] = at(w); this.ducks.push({ kind: 'duck', act: 'swim', at: [x, 0, -y], r: 7, face: R() * 6.28, keep: afloat }); R(); }
    this.egrets = this.egrets.map(([x, y, h, a, k]) => ({ kind: 'egret', at: [x, h, -y], r: 9, face: a, k: Math.min(1.1, k), keep: wade })); this.birds = new Animals(scene, std, [...this.egrets, ...this.ducks], { ground: (x, z) => height(x, -z) });
    // 짱뚱어와 게: '갯벌 생물' 시점의 둘레에만 산다
    const near = n => Array.from({ length: n }, () => { const a = R() * 6.28, d = .5 + 6.5 * Math.pow(R(), .8); return { x: MUD[0] + Math.cos(a) * d, y: MUD[1] + Math.sin(a) * d, a: R() * 6.28, t: R() * 5, w: 1 + R() * 4, k: .85 + .4 * R(), j: 0 }; });
    this.gobies = near(66); this.crabs = near(46); this.gb = inst('Goby', this.gobies.length, PAINT({ albedo: 'diffuseColor.rgb*=.95+.6*texture2D(uN,vW.xz*9.).r;', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.6)*uSunC*.05;' }, .30)); this.cb = inst('Crab', this.crabs.length, PAINT({}, .45));
    // 밤의 불빛: 마을의 집, 선착장, 다리 어귀, 먼 들의 마을
    const L = [], h = A('house'); for (let i = 0; i < h.length; i += 3) if (i % 2) L.push([h[i] + 5, h[i + 2] + 3.4, -h[i + 1], 1, .62, .30, .42]); BRIDGE.forEach((p, i) => { if (i % 6 === 2) L.push([p[0], p[2] + 1.0, -p[1], 1.0, .62, .30, .25]); }); BOARD[0].forEach((p, i) => { if (i % 6 === 2) L.push([p[0], p[2] + .62, -p[1], 1.0, .60, .27, .18]); }); BOARD[3].forEach((p, i) => { if (i % 6 === 2) L.push([p[0], p[2] + .62, -p[1], 1.0, .60, .27, .18]); }); L.push([-101, 8, -904, 1.2, 1.05, .8, .6], [ox + 3.4, oz + 2.3, -oy, 1, .66, .34, .5]);
    const town = [[1500, 6500, 2600, 420], [-3600, 3300, 900, 60], [-300, 1900, 500, 45], [-2300, -1150, 220, 22], [1100, -3300, 380, 34], [-2700, -3400, 420, 26], [1300, 500, 380, 40], [5200, 3600, 1500, 90], [-6200, -3600, 1500, 60], [3600, -5200, 1600, 60], [-9000, -7600, 1700, 80]]; for (const [cx, cy, r, n] of town) for (let i = 0; i < n * 1.8; i++) { const x = cx + (R() + R() - 1) * r * 1.5, y = cy + (R() + R() - 1) * r * 1.5, z = height(x, y); if (z > 1.3 && z < 60 && woodAt(x, y) < 90 && !wetAt(x, y)) { const c = R(); L.push([x, z + 5, -y, 1.1, c < .7 ? .68 : 1, c < .7 ? .34 : .86, .9]); } }
    scene.add(this.glow = glow(L)); lightMap(L.filter(l => l[0] < 1700 && l[0] > -2880 && -l[2] > -3080 && -l[2] < 1480).map(l => [l[0], -l[2], l[6] < .3 ? 4.6 : l[6] < .5 ? 15 : 24, l[6] < .3 ? 1.15 : .75])); this.far = [this.gb, this.cb];
  }
  put(I, i, x, y, z, a, k = 1, pitch = 0, roll = 0, sy = 1) { const o = this.o; o.position.set(x, z, -y); o.rotation.set(roll, a, pitch, 'YZX'); o.scale.set(k, k, k * sy); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }
  // 줄지어 나는 두루미 b의 때 t의 자리 [동, 북, 높이, 향한 쪽, 날갯짓의 때]
  at(b, t) { const L = (b.rx + b.ry) / 2, w = 11 / L * t + b.ph, u = w - b.back / L, dx = -b.rx * Math.sin(u), dy = b.ry * Math.cos(u), l = Math.hypot(dx, dy); return [b.cx + b.rx * Math.cos(u) - dy / l * b.side, b.cy + b.ry * Math.sin(u) + dx / l * b.side, b.z + 5 * Math.sin(w * 1.7 + b.ph), Math.atan2(dy, dx), t * 5.2 - b.back * .5 + b.f * .25]; }
  // 흑두루미가 되었을 때 끼어들 자리: p에서 15m 안에서 yaw와 비슷한 쪽으로 나는 무리의 빈자리. d: 거기까지의 거리[m]. character.js의 join에 넘긴다
  tail(p, yaw) { let best = null; for (const b of this.tails) { if (b.last > this.nFly) continue; const [x, y, z, a, beat] = this.at(b, this.now), d = Math.hypot(x - p.x, y + p.z, z - p.y); if (d > (best?.d ?? 15) || Math.cos(a - yaw) < .6) continue; const q = this.at(b, this.now + .1); best = { x, y: z, z: -y, vx: (q[0] - x) * 10, vy: (q[2] - z) * 10, vz: (y - q[1]) * 10, beat, look: -.45 * Math.sign(b.side), d }; } return best; }
  // 나는 두루미의 자리. 갈매기가 5m(흑두루미면 1.8m) 안으로 다가오면 옆과 위아래로 비켰다가 천천히 줄로 돌아온다
  part(b, dt, x, y, z, bird, room) { if (!bird && !b.o) return [x, y, z]; const o = b.o ??= [0, 0, 0], X = bird ? x - bird.x : 9, Y = bird ? y + bird.z : 9, Z = bird ? z - bird.y : 9, d = Math.hypot(X, Y, Z) || 1, k = Math.max(0, room - d) / d; let sum = 0; [X, Y, Z].forEach((v, i) => { o[i] += (v * k - o[i]) * (1 - Math.exp(-dt / (k ? .25 : .9))); sum += Math.abs(o[i]); }); if (!bird && sum < .002) b.o = null; return [x + o[0], y + o[1], z + o[2]]; }
  setSeason(s) { this.season = s; const w = s === '겨울'; this.st.forEach(m => m.visible = w); this.nFly = w ? this.fly.length : s === '가을' ? 27 : 0; this.body.visible = this.wing.visible = this.nFly > 0; this.gb.visible = this.cb.visible = !w; }
  // eye: 카메라   walk: 탐방로를 함께 걷는 중   free: 키보드로 다니는 중   bird: 갈매기가 되었을 때 갈매기의 자리. 바로 앞의 사람은 멈추고, 나는 두루미는 비켜 가고, 백로와 오리는 가까이 가면 날아오른다   kin: 흑두루미가 되었을 때. 나는 두루미가 자리를 지킨다
  update(dt, t, hour, eye, wakes, walk, free, bird, kin) {
    this.now = t;     const day = hour > 6.2 && hour < 19.4, tide = U.uTide.value, o = this.o, cx = eye.x, cy = -eye.z;
    this.boats.forEach((b, i) => { b.s += b.v * dt; LANE.at(b.s, b.p); const q = LANE.at(b.s + 7); let d = Math.atan2(q.y - b.p.y, q.x - b.p.x); b.a += Math.atan2(Math.sin(d - b.a), Math.cos(d - b.a)) * (b.on ? Math.min(1, dt * 1.6) : 1); b.on = true; b.m.position.set(b.p.x, tide + .06 + .035 * Math.sin(t * 1.1 + i * 2), -b.p.y); b.m.rotation.set(.012 * Math.sin(t * .9 + i), b.a, .010 * Math.sin(t * 1.3 + i), 'YXZ'); wakes[i].set(b.p.x, -b.p.y, Math.cos(b.a) * b.v, -Math.sin(b.a) * b.v); });
    // 사람. 시점을 보는 동안에는 바로 앞을 막는 사람을 지우고(keep), 함께 걸을 때는 지우지 않고 가까운 사람이 길가로 비켜선다
    if (this.men.root.visible = day) { giveWay(this.men.list, bird); this.men.keep = bird ? .35 : walk ? .9 : free ? 1.2 : 5; for (const m of this.men.list) { m.hide = this.season === '겨울' && m.kind === 'dress'; if (!m.path) continue; const near = walk && m.walk && Math.hypot(m.at[0] - eye.x, m.at[2] - eye.z) < 16; m.off += ((near ? m.e : m.off0) - m.off) * (1 - Math.exp(-dt * 1.5)); } this.men.update(dt, eye); }
    for (let i = 0; i < this.nFly; i++) { const b = this.fly[i], [x0, y0, z0, a, beat] = this.at(b, t), fl = Math.sin(beat), [x, y, z] = this.part(b, dt, x0, y0, z0 + .05 * fl, bird, kin ? 1.8 : 5); this.put(this.body, i, x, y, z, a, 1.12); for (const s of [1, -1]) this.put(this.wing, i * 2 + (s > 0 ? 0 : 1), x, y, z + .05, a, 1.12, 0, -s * (.10 + .50 * fl), -s); }
    if (this.nFly) { this.body.count = this.nFly; this.wing.count = this.nFly * 2; this.body.instanceMatrix.needsUpdate = this.wing.instanceMatrix.needsUpdate = true; }
    for (const b of this.egrets) b.hide = !b.air && tide > height(b.at[0], -b.at[2]) + .22; for (const b of this.ducks) { b.y0 = tide; b.hide = this.season === '여름' || !b.air && !b.keep(b.at[0], b.at[2]); } this.birds.update(dt, bird ?? eye);
    const close = this.gb.visible && Math.hypot(cx - MUD[0], cy - MUD[1]) < 60; if (this.season !== '겨울') this.gb.visible = this.cb.visible = true;
    if (close || !this.once) { this.once = true;
      this.gobies.forEach((g, i) => { g.t -= dt; if (g.t < 0) { g.t = g.w * (.6 + R()); if (Math.hypot(g.x - MUD[0], g.y - MUD[1]) > 6.5) g.a = Math.atan2(MUD[1] - g.y, MUD[0] - g.x); else g.a += (R() - .5) * 1.8; g.j = R() < .3 ? 1 : .35; g.u = 0; } let z = height(g.x, g.y) - .002, pitch = 0; if (g.j > 0) { g.u += dt / (g.j > .5 ? .38 : .3); const u = Math.min(1, g.u), v = g.j > .5 ? .75 : .14; g.x += Math.cos(g.a) * v * dt; g.y += Math.sin(g.a) * v * dt; if (g.j > .5) { z += .13 * 4 * u * (1 - u); pitch = (.5 - u) * 1.1; } if (u >= 1) g.j = 0; } this.put(this.gb, i, g.x, g.y, z, g.a + .10 * Math.sin(t * 9 + i) * (g.j > 0), tide > z + .01 || Math.hypot(g.x - cx, g.y - cy) < .8 ? 0 : g.k * 1.25, pitch); }); this.gb.instanceMatrix.needsUpdate = true;
      this.crabs.forEach((g, i) => { g.t -= dt; if (g.t < 0) { g.t = g.w * (.4 + R()); g.j = g.j ? 0 : R() < .5 ? 1 : -1; if (Math.hypot(g.x - MUD[0], g.y - MUD[1]) > 6.5) g.a = Math.atan2(MUD[1] - g.y, MUD[0] - g.x) + 1.57 * (g.j || 1); } if (g.j) { g.x += Math.cos(g.a + 1.57) * g.j * .13 * dt; g.y += Math.sin(g.a + 1.57) * g.j * .13 * dt; } const z = height(g.x, g.y); this.put(this.cb, i, g.x, g.y, z + (g.j ? .0015 * Math.sin(t * 38 + i) : 0), g.a, tide > z + .01 || Math.hypot(g.x - cx, g.y - cy) < .75 ? 0 : g.k * 1.0); }); this.cb.instanceMatrix.needsUpdate = true; }
  }
}
