import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { flock, pose, birdMove } from '../../../../shared/flock.js';
import { People, crowd } from '../../../../shared/people.js';
// 관람객과 수문장이 다니는 길과 설 자리, 월대의 깃발, 지붕 위를 도는 새
const TAU = Math.PI * 2;
const part = (g, c, k = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, k], i * 4); g.setAttribute('aC', new THREE.BufferAttribute(a, 4)); return g; }, box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), ball = (r, sx, sy, sz, x, y, z, a = 9, b = 6) => new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z);
// 거니는 길: [자리들, 사람 수, 좌우로 벌어지는 폭]. 모델 좌표(x, y)
const WALK = [
  [[[0, 14], [0, 60], [0, 106]], 34, 15], [[[-38, 30], [-20, 62], [34, 66], [44, 30]], 14, 5], [[[-40, 126], [38, 128], [40, 144], [-38, 146]], 14, 3], [[[0, 146], [0, 196]], 18, 6],
  [[[0, 211], [0, 252]], 30, 26], [[[-34, 214], [-36, 300]], 14, 5], [[[34, 214], [36, 300]], 14, 5], [[[0, 334], [16, 340], [18, 360]], 5, 2], [[[-55, 365], [-57, 400], [-57, 470]], 16, 2], [[[-100, 352], [-190, 354]], 10, 1.6],
  [[[116, 236], [146, 262], [150, 330], [145, 400], [141, 440], [134, 495]], 22, 2], [[[62, 568], [55, 600], [54, 650], [46, 690], [41, 734], [10, 762], [-60, 765]], 22, 1.8], [[[141, 554.5], [175, 554], [206, 554.5]], 16, 1.5], [[[122, 566], [133, 580], [122, 604]], 8, 3], [[[188, 566], [200, 590], [210, 606]], 8, 3],
  [[[-120, -14], [-40, -30], [-18, -58]], 14, 3], [[[18, -56], [44, -34], [100, -11]], 12, 2.5], [[[-46, -20], [46, -20]], 12, 5], [[[-100, 798], [-112, 812], [-130, 812]], 6, 2], [[[-122, 655], [-122, 684], [-140, 790]], 8, 1.5], [[[-108, 60], [-94, 66], [-92, 140], [-150, 166]], 12, 2]
];
// 멈춰 선 사람: [x, y, 바라보는 곳 x, y, 동작, 종류]
const STAND = [
  [-3.2, 236, 0, 280, 'photo', 'woman'], [-1.8, 243, -3.2, 236, 'stand', 'hanbokF'], [-.6, 243.2, -3.2, 236, 'stand', 'hanbokM'], [12, 228, 0, 285, 'look', 'man'], [13.1, 227.6, 0, 285, 'look', 'child'], [-15, 246, 0, 285, 'photo', 'traveler'], [22, 240, 23, 241, 'talk', 'woman'], [23, 241, 22, 240, 'talk', 'dress'],
  [-58, 392, -94, 418, 'photo', 'man'], [-58.2, 402, -94, 418, 'look', 'woman'], [-59, 409, -58.6, 404, 'photo', 'hanbokF'], [-120, 356, -96, 410, 'photo', 'woman'], [-122, 355.6, -96, 410, 'look', 'child'], [-146, 355, -96, 410, 'look', 'hiker'],
  [150, 553, 159, 620, 'photo', 'man'], [166, 554, 150, 553, 'stand', 'hanbokF'], [178, 556, 159, 620, 'look', 'woman'], [179, 556.4, 159, 620, 'look', 'child'], [8, 66, 0, 0, 'photo', 'traveler'], [-9, 72, 0, 110, 'look', 'man'], [-30, 757, -11, 718, 'photo', 'woman'], [-24, 756, -30, 757, 'stand', 'hanbokF'], [16, 744, -11, 718, 'look', 'man'],
  [3.0, 674.9, -11, 718, 'photo', 'hanbokF'], [4.0, 675.2, -11, 718, 'look', 'hanbokF'], [-14, 671.3, -11, 718, 'look', 'man'], [-13.1, 671.5, -11, 718, 'photo', 'woman'], [-30, 668.8, -11, 718, 'look', 'hiker'], [27.5, 679, -11, 718, 'photo', 'traveler'],
  [-8.5, -57.5, 0, 0, 'photo', 'man'], [-6, -52, -8.5, -57.5, 'stand', 'hanbokF'], [-4.8, -51.8, -8.5, -57.5, 'stand', 'hanbokF'], [20.5, -58, 24, -50, 'photo', 'woman'], [-30, -40, -24, -50, 'look', 'child'], [-31, -39.5, -24, -50, 'look', 'woman'], [74, 508.6, 82, 511, 'look', 'man']
];
export function buildPeople({ std, scene, floor }) {
  const r = rng(77), list = [], total = WALK.reduce((a, w) => a + w[1], 0), who = crowd(total, { man: 5, woman: 5, dress: 2, child: 2, hiker: 1, traveler: 1, hanbokF: 5, hanbokM: 2 }, 12); let n = 0;
  for (const [p, m, w] of WALK) { const path = p.map(([x, y]) => [x, 0, -y]); for (let i = 0; i < m;) { const two = r() < .6 ? 2 : 1, off = (r() * 2 - 1) * w, speed = (r() < .5 ? -1 : 1) * (.8 + r() * .4), s = r() * 400; for (let k = 0; k < two && i < m; k++, i++) { const q = { ...who[n++], path, off: off + k * .75, speed, s }; list.push(q); } } }
  for (const q of list) { let L = 0; for (let i = 1; i < q.path.length; i++) L += Math.hypot(q.path[i][0] - q.path[i - 1][0], q.path[i][2] - q.path[i - 1][2]); q.s %= L; if (q.kind === 'child') q.speed /= .85; }
  const stand = (x, y, face, act, kind, more) => { const q = { kind, at: [x, 0, -y], face, act, ...more }; list.push(q); return q; };
  for (const [x, y, a, b, act, kind] of STAND) stand(x, y, Math.atan2(b - y, a - x), act, kind);
  // 수문장: 문 앞을 지키는 군사와, 월대를 오가는 교대 행렬
  const RED = { top: [.34, .03, .03] }, BLUE = { top: [.04, .09, .30] }, S = -Math.PI / 2; for (const s of [-1, 1]) { for (const x of [3.7, 5.9]) stand(s * x, -7.7, S, 'guard', 'guard', { spear: true, ...RED }); for (const y of [-15, -25, -35, -45]) stand(s * 12.9, y, s > 0 ? Math.PI : 0, 'guard', 'guard', { spear: true, ...(y % 20 ? RED : BLUE) }); stand(s * 3.6, 106.6, S, 'guard', 'guard', { spear: true, ...BLUE }); }
  const troop = Array.from({ length: 13 }, (_, i) => Object.assign(stand(0, -30, S, 'stand', 'guard', i ? { spear: i > 2, ...(i > 6 ? BLUE : RED) } : { ...BLUE }), { row: i ? Math.ceil(i / 2) * 1.7 : -1.2, side: i ? (i % 2 ? .9 : -.9) : 0 }));
  const lit = (o, p = {}) => std(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=max(diffuseColor.rgb,vec3(.11,.10,.10))*vec3(1.,.70,.42)*uLamp*(.16+.10*max(normalize(vN0).y,0.));' }), P = new People(scene, lit, list, { ground: (x, z) => floor(x, -z), near: 24, far: 330, cast: false, seed: 9 }); P.root.traverse(m => { m.layers.set(1); m.layers.enable(3); });
  // 월대 양옆에 세운 깃발
  const cloth = new THREE.PlaneGeometry(1.15, 1.5, 10, 1).translate(.62, 3.15, 0), FL = [[.03, .10, .42], [.58, .04, .03], [.70, .50, .06], [.62, .60, .55], [.03, .03, .035]], spots = []; for (const s of [-1, 1]) [-12, -20, -30, -40, -50].forEach((y, i) => spots.push([s * 14.1, y, FL[(i + (s > 0 ? 2 : 0)) % 5]]));
  const pole = mergeGeometries([new THREE.CylinderGeometry(.022, .03, 4.1, 8).translate(0, 2.05, 0), new THREE.CylinderGeometry(.16, .20, .22, 12).translate(0, .11, 0), new THREE.SphereGeometry(.05, 8, 6).scale(1, 1.6, 1).translate(0, 4.16, 0)]), F = new THREE.InstancedMesh(cloth, std({ roughness: .85, side: THREE.DoubleSide }, { pre: 'float fw=max(transformed.x-.05,0.); transformed.z+=sin(transformed.x*4.5-uT*3.4+instanceMatrix[3].z)*.10*fw; transformed.y-=fw*fw*.10;', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.40)*uLamp*.35;' }), spots.length), Q = new THREE.InstancedMesh(pole, std({ color: 0x4a1c14, roughness: .6 }, {}), spots.length);
  spots.forEach(([x, y, c], i) => { const z = floor(x, y); pose(F, i, x, z, -y, .5, 1); pose(Q, i, x, z, -y, 0, 1); F.setColorAt(i, new THREE.Color(...c)); }); for (const m of [F, Q]) { m.layers.set(1); m.receiveShadow = true; m.castShadow = m === Q; m.frustumCulled = false; scene.add(m); }
  // 새: 까치 몇 무리
  const wing = s => { const g = new THREE.BufferGeometry(), v = [[.10, 0, s * .04], [.13, 0, s * .24], [.02, 0, s * .46], [-.09, 0, s * .24], [-.08, 0, s * .04]], p = []; for (let i = 1; i < 4; i++) p.push(...v[0], ...v[i], ...v[i + 1]); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return g; };
  const bird = mergeGeometries([part(ball(.075, 2.1, .85, .85, .03, 0, 0, 8, 6), [28, 28, 34]), part(ball(.05, 1.1, 1, 1, .19, .03, 0, 7, 5), [18, 18, 22]), part(ball(.06, 1.2, .6, .8, .02, -.03, 0, 7, 5), [226, 224, 216]), part(box(.26, .012, .06, -.24, .01, 0), [24, 30, 46]), part(wing(-1), [30, 34, 46], 1), part(wing(1), [30, 34, 46], 2)]);
  const B = 26, birds = flock(std, bird, B, birdMove(false), { bird: true, emit: '' }); birds.castShadow = false; birds.layers.set(1); scene.add(birds); const BC = [[-93, 24, -418, 46], [0, 34, -291, 40], [10, 27, -20, 36], [-11, 17, -718, 30], [159, 48, -624, 34]], bs = Array.from({ length: B }, (_, i) => { birds.geometry.attributes.aP.setXYZ(i, r() * TAU, .55, 0); return { c: BC[i % 5], a: r() * TAU, r: .7 + r() * .6, h: r() * 9, v: .15 + r() * .08 }; });
  let T = 20; const walk = (dt, cam, night, close) => {      // close: 동물이 되어 낮은 데서 볼 때
    // 교대 행렬: 문 쪽에서 월대 끝까지 갔다가 돌아온다
    T += dt; const t = T % 124, out = t < 62, u = Math.min(1, Math.max(0, out ? (t - 8) / 46 : (t - 70) / 46)), lead = out ? -20 - u * 28 : -40 + u * 28, d = out ? 1 : -1; for (const q of troop) { q.at[0] = q.side * d; q.at[2] = -(lead + q.row * d); q.face = d > 0 ? S : -S; q.pace = u > 0 && u < 1 ? 28 / 46 : 0; }
    P.share = 1 - .5 * night; P.keep = close ? .75 : cam.y < 6 ? 4.5 : .8; P.update(dt, cam);
    birds.visible = night < .6; bs.forEach((b, i) => { b.a += dt * b.v; const [x, y, z, R] = b.c, e = R * b.r * (1 + .2 * Math.sin(b.a * 3 + i)); pose(birds, i, x + Math.cos(b.a) * e, y + b.h + Math.sin(b.a * 2 + i) * 1.5, z + Math.sin(b.a) * e, -b.a - Math.PI / 2, 1.15, 0, .25); }); birds.instanceMatrix.needsUpdate = true;
  };
  // 둘레 r 안의 사람 [x, 발 높이, z]
  walk.near = (x, z, r) => list.filter((q, i) => (i * .618) % 1 < P.share && Math.hypot(q.at[0] - x, q.at[2] - z) < r).map(q => [q.at[0], floor(q.at[0], -q.at[2]), q.at[2]]); return walk;
}
