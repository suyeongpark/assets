import * as THREE from 'three';
import { D, top } from './data.js';
import { LIFT } from './land.js';
import { ss, clamp } from './mission.js';
// 발사대의 움직임: 이송 차량이 길을 따라 오고, 기립 장치가 로켓을 세우고, 작업 발판과 엄빌리컬이 붙었다 떨어진다
const V = (...a) => new THREE.Vector3(...a), M4 = () => new THREE.Matrix4(), ROT = .134, turn = (x, y) => [x * Math.cos(ROT) - y * Math.sin(ROT), x * Math.sin(ROT) + y * Math.cos(ROT)];
// 지도의 길 위에서 두 곳을 잇는 가장 짧은 길
function route(a, b) {
  const P = [], E = []; for (const [, , , p] of D.road) p.forEach((q, i) => { const k = P.push(q) - 1; E.push([]); if (i) { E[k].push(k - 1); E[k - 1].push(k); } }); const cell = new Map(), key = (x, y) => Math.floor(x / 6) + ',' + Math.floor(y / 6); P.forEach((q, i) => { const k = key(q[0], q[1]); (cell.get(k) ?? cell.set(k, []).get(k)).push(i); });
  P.forEach((q, i) => { for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const j of cell.get(key(q[0] + u * 6, q[1] + v * 6)) ?? []) if (j !== i && Math.hypot(P[j][0] - q[0], P[j][1] - q[1]) < 5.5) E[i].push(j); });
  const best = p => { let k = 0, d = 1e9; P.forEach((q, i) => { const e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; k = i; } }); return k; }, s = best(a), t = best(b), dist = new Float64Array(P.length).fill(1e9), from = new Int32Array(P.length), done = new Uint8Array(P.length), open = new Set([s]); dist[s] = 0;
  while (open.size) { let u = -1; for (const i of open) if (u < 0 || dist[i] < dist[u]) u = i; open.delete(u); done[u] = 1; if (u === t) break; for (const v of E[u]) { const d = dist[u] + Math.max(.01, Math.hypot(P[u][0] - P[v][0], P[u][1] - P[v][1])); if (!done[v] && d < dist[v]) { dist[v] = d; from[v] = u; open.add(v); } } }
  const r = [t]; while (r[r.length - 1] !== s) r.push(from[r[r.length - 1]]); return r.reverse().map(i => P[i]);
}
class Track {      // 2m마다 자리를 구하고 이웃과 평균 내어 부드럽게 한다
  constructor(pts, soft = 9) { const A = [], step = 2; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / step)); for (let k = 0; k < n; k++) A.push([a + (c - a) * k / n, b + (d - b) * k / n]); } A.push(pts[pts.length - 1].slice(0, 2)); this.p = A.map((_, i) => { const r = Math.min(soft, i, A.length - 1 - i); let x = 0, y = 0; for (let k = -r; k <= r; k++) { x += A[i + k][0]; y += A[i + k][1]; } return [x / (2 * r + 1), y / (2 * r + 1)]; }); this.s = [0]; for (let i = 1; i < A.length; i++) this.s.push(this.s[i - 1] + Math.hypot(this.p[i][0] - this.p[i - 1][0], this.p[i][1] - this.p[i - 1][1])); this.L = this.s[A.length - 1]; }
  at(s) { const n = this.p.length; if (s <= 0 || s >= this.L) { const e = s <= 0 ? 0 : n - 1, f = s <= 0 ? 1 : n - 2, d = s <= 0 ? -s : s - this.L, L = Math.hypot(this.p[e][0] - this.p[f][0], this.p[e][1] - this.p[f][1]) || 1; return [this.p[e][0] + (this.p[e][0] - this.p[f][0]) / L * d, this.p[e][1] + (this.p[e][1] - this.p[f][1]) / L * d]; } let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; this.s[m] <= s ? a = m : b = m; } const u = (s - this.s[a]) / (this.s[b] - this.s[a] || 1); return [this.p[a][0] + (this.p[b][0] - this.p[a][0]) * u, this.p[a][1] + (this.p[b][1] - this.p[a][1]) * u]; }
}
const MID = 17, AX = 13;      // 차량의 가운데(노즐 끝에서 잰 거리)와 앞뒤 바퀴 묶음까지의 거리
export class Pad {
  constructor(root, rocket) {
    const N = n => root.getObjectByName(n); this.rocket = rocket; this.truck = N('Truck'); this.cradle = N('Cradle'); this.beam = N('Beam'); this.grip = N('Grip'); this.ram = N('Ram'); this.rod = N('RamRod'); this.frame = N('PadFrame'); this.door = N('MabDoor'); this.arms = [0, 1, 2, 3].map(i => N('Arm' + i)); this.booms = [0, 1, 2, 3].map(i => N('Boom' + i)); this.aim = Math.atan2(6.4, -9.1) - 2 * Math.PI; this.boomAim = this.booms.map(b => new THREE.Euler().setFromQuaternion(b.quaternion, 'YXZ').y);
    root.updateMatrixWorld(true); const mab = N('Mab').matrixWorld, h = x => { const p = V(x, 0, 0).applyMatrix4(mab); return [p.x, -p.z]; }, R = route([-30, 1127], [70, 115]).filter(q => !(q[1] > 1100 && q[0] < 8)); this.floor = V(0, 0, 0).applyMatrix4(mab).y + .03;
    this.A = new Track([h(-12), h(40), h(70), h(88), ...R.map(q => [q[0], q[1]])]); const ax = (y, x = 0) => turn(x, 5.85 + MID + y); this.B = new Track([ax(0), ax(40), ax(64), [2, 112], [24, 121], [70, 115]], 11);
    const east = route([70, 115], [178, 44]); this.C = new Track([ax(0), ax(40), ax(64), [2, 112], [24, 121], [70, 115], ...east.slice(4).map(q => [q[0], q[1]])], 11);
    // 로켓이 누웠을 때의 자리를 차량에 묶어 둔다
    this.pose(this.B, 0, 1); this.truck.updateMatrixWorld(true); const inv = this.truck.matrixWorld.clone().invert(); this.fr = this.frame.matrixWorld.clone(); this.lieR = inv.clone().multiply(this.up(0, true)); this.lieC = inv.clone().multiply(this.up(0, false)); this.m = M4(); this.hall = V(0, 0, 0); this.mid = V();
  }
  // 경첩 둘레로 세운 정도 k(0 누움, 1 섬)일 때의 자리
  up(k, rocket) { const H = V(0, .4, -5), q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2 * (1 - k)), m = M4().compose(H, q, V(1, 1, 1)); if (rocket) m.multiply(M4().makeTranslation(0, 1.25 - .4, 5)); return this.fr.clone().multiply(m); }
  pose(track, s, dir) {
    const y = (x, z) => { const t = top(x, z), k = ss(1090, 1130, -z) * +(x < -20 && z < -1000) ; return k > 0 && this.floor !== undefined && this.inHall(x, z) ? this.floor : t + (Math.hypot(x, z) < 150 && z < 0 ? .02 : LIFT); }, a = track.at(s - AX * dir), b = track.at(s + AX * dir), P = V(a[0], y(a[0], -a[1]), -a[1]), Q = V(b[0], y(b[0], -b[1]), -b[1]), f = Q.clone().sub(P).normalize(), r = V().crossVectors(f, V(0, 1, 0)).normalize(), u = V().crossVectors(r, f); this.truck.matrix.makeBasis(f, u, r).setPosition(P.add(Q).multiplyScalar(.5).addScaledVector(f, -MID)); this.truck.matrix.decompose(this.truck.position, this.truck.quaternion, this.truck.scale); this.truck.updateMatrixWorld(true);
  }
  inHall(x, z) { return Math.hypot(x + 119, z + 1093) < 78; }
  update(M, T) {
    const [r0, r1] = M.roll, u = (T - r0) / (r1 - r0), [l0, l1] = M.lift, up = ss(l0 + 600, l1, T), gone = ss(...M.leave, T), R = this.rocket.g, moving = this.speed = 0;
    this.door.position.y = 14.2 * ss(r0 - 230, r0 - 40, T) * (1 - ss(r0 + 1500, r0 + 1900, T));
    if (u < .74) this.pose(this.A, MID - 2 + (u < .15 ? 118 * ss(0, .3, u) * 2 : 118 + (this.A.L - 118 - MID) * ss(.13, .75, u) * 1), 1); else if (T < l1) this.pose(this.B, this.B.L * (1 - ss(.76, .985, u)), 1); else this.pose(this.C, (this.C.L - 24) * ss(l1 + 900, l1 + 4200, T), 1);
    this.mid.set(MID, 3, 0).applyMatrix4(this.truck.matrixWorld);
    const onTruck = u < 1 || T < l0 + 600, k = onTruck ? 0 : up, set = (o, m) => { o.parent.updateWorldMatrix(true, false); this.m.copy(o.parent.matrixWorld).invert().multiply(m).decompose(o.position, o.quaternion, o.scale); };
    if (onTruck) { set(R, this.m.clone().multiplyMatrices(this.truck.matrixWorld, this.lieR)); set(this.cradle, M4().multiplyMatrices(this.truck.matrixWorld, this.lieC)); } else { if (T <= 0) set(R, this.up(k, true)); set(this.cradle, this.up(k * (1 - gone), false)); }
    this.k = k; const bk = onTruck ? 0 : k * (1 - gone); this.beam.quaternion.setFromAxisAngle(V(1, 0, 0), -Math.PI / 2 * (1 - bk)); const g = ss(l0, l0 + 500, T); this.grip.scale.y = Math.max(.02, g); this.grip.visible = g > .02;
    { const a = -Math.PI / 2 * (1 - bk), p = V(0, 13.6, -1.4).applyAxisAngle(V(1, 0, 0), a).add(V(0, .4, -5)), b = V(0, -1.6, -13.5), d = p.sub(b), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(L)); this.ram.quaternion.copy(q); this.rod.quaternion.copy(q); this.rod.scale.y = L / 5.4; }
    const arm = i => ss(M.armsIn[0] + i * 500, M.armsIn[0] + 1700 + i * 500, T) * (1 - ss(M.armsOut[0] + (3 - i) * 220, M.armsOut[0] + 900 + (3 - i) * 220, T)), rest = -Math.PI / 2 - .03; this.arms.forEach((a, i) => { a.rotation.set(0, rest + (this.aim - rest) * arm(i), 0); });
    const plug = i => ss(M.armsIn[0] + 2000 + i * 200, M.armsIn[1] - 200 + i * 60, T) * (1 - ss(-.25 + i * .06, 2.1 + i * .06, T)); this.booms.forEach((b, i) => { b.rotation.set(0, this.boomAim[i] + 1.35 * (1 - plug(i)), 0); });
  }
}
