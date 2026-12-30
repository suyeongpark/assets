import * as THREE from 'three';
import { flight, glide } from '../../../../shared/stage.js';
import { P } from './look.js';
import { roomAt } from './room.js';
import { ground, blocked } from './solid.js';
// 시점과 카메라의 움직임
// 시점: [카메라, 바라볼 곳, 거리 범위, 좌우로 도는 폭(도). 0 이면 한 바퀴 돈다]
export const VIEWS = {
  '석단 앞': [[-13, -42, 5.2], [-3.5, 0, 7.6], [12, 62], 22], '청운교·백운교': [[11.5, -26, 3.4], [.8, -7, 5.4], [9, 40], 40], '하늘에서': [[-58, -66, 66], [-14, 27, 5], [45, 230], 0], '두 탑': [[-24, -10, 21.5], [1.2, 18, 9.2], [12, 60], 20],
  '다보탑': [[-5.96, 9.64, 8.8], [11.25, 14.9, 11.8], [4, 22], 5], '석가탑': [[7.88, 9.05, 13.6], [-11.25, 14.9, 12.2], [4, 24], 5], '극락전 쪽': [[-36.5, -24.5, 4.6], [-46.2, 0, 6.6], [10, 60], 16],
  '대웅전 안': [[.75, 28.2, 9.95], [0, 36.9, 10.95], [3, 9.2], 7, 0], '삼존불 앞': [[1.5, 32.2, 10.3], [0, 36.9, 11.7], [3, 6.2], 12, 0], '문밖 두 탑': [[0, 29.35, 10.0], [0, 20, 10.6], [6, 10.8], 1.5, 0, 66], '극락전 안': [[-45.8, 17.0, 7.05], [-46.1, 22.7, 7.45], [2.6, 6.0], 8, 1]
};
const DOOR = [[0, 21, 10.2], [-46.1, 11, 7]], tall = () => innerWidth < innerHeight;      // 집 안으로는 문 앞을 거쳐 드나든다

export class Views {
  // fly: 옮기는 중인 길(없으면 null)   view: 지금 시점   base: 좌우로 도는 가운데 방향   dir: 도는 쪽   reach: 막힌 곳 앞까지 다가간 정도(1이면 제자리)
  constructor({ camera, ctl }) { Object.assign(this, { camera, ctl, fly: null, view: '석단 앞', base: 0, dir: -1, reach: 1, kept: new THREE.Vector3(), at: new THREE.Vector3() }); }
  // 집 안 시점이면 그 방의 번호
  room(n) { return VIEWS[n][4]; }
  // 화각. 집 안에서는 넓게 본다. free: 키보드로 걷는 중인지   within: 카메라가 있는 방
  fov(free, within) { return (free ? within >= 0 : this.room(this.view) !== undefined) ? tall() ? 72 : free ? 52 : VIEWS[this.view][5] ?? 52 : tall() ? 58 : 38; }
  // pose: 명장면의 [카메라, 바라볼 곳]   over: 연등에 탑이 가리지 않게 등 위에서 본다
  go(n, { instant, pose, over }) {
    const { camera, ctl } = this; let [p, t, [a, b]] = pose ? [...pose, [12, 62]] : VIEWS[n];
    if (over) { p = [p[0], 6.6, 17]; t = [t[0], t[1], 11]; }
    if (n === '문밖 두 탑' && tall()) { p = [-1.3, 30.4, 10.05]; t = [5.4, 21.4, 10.6]; }      // 세로 화면에서는 한쪽 탑을 바라본다
    const was = roomAt(camera.position); this.view = pose ? '석단 앞' : n; ctl.minDistance = 1; ctl.maxDistance = 400;
    const p1 = P(...p), t1 = P(...t); if (!pose && tall() && n !== '두 탑' && this.room(n) === undefined) p1.sub(t1).multiplyScalar(n.endsWith('탑') ? 1.12 : 1.35).add(t1);
    const to = this.room(this.view) ?? -1, mid = i => { const q = P(...DOOR[i]); return [q, P(DOOR[i][0], DOOR[i][1] + 9, DOOR[i][2])]; }, way = [];
    if (!instant && was !== to) { if (was >= 0) way.push(mid(was)); if (to >= 0) way.push(mid(to)); }
    way.push([p1, t1]); const [c, d] = way.shift();
    this.fly = { ...flight(camera, ctl.target, c, d, instant), a, b, way, secs: way.length ? 2.7 / (way.length + 1) : 2.4 }; this.base = Math.atan2(p1.x - t1.x, p1.z - t1.z);
  }
  // 옮기는 중인 자리로 바로 간다
  land() { const { camera, ctl, fly } = this; camera.position.copy(fly.p1); ctl.target.copy(fly.t1); ctl.minDistance = fly.a; ctl.maxDistance = fly.b; this.fly = null; }
  // 화면마다: 시점을 옮기고, 좌우로 오가며 돌고, 키보드로 걷는다. within: 카메라가 있는 방
  move(dt, keys, within) {
    const { camera, ctl } = this;
    if (this.fly) {
      const f = this.fly; glide(f, dt, f.secs, camera, ctl.target, d => within >= 0 || roomAt(f.p1) >= 0 ? 0 : Math.min(24, d * .35));
      if (f.u >= 1 && f.way.length) { const [c, d] = f.way.shift(); this.fly = { ...f, ...flight(camera, ctl.target, c, d) }; } else if (f.u >= 1) { ctl.minDistance = f.a; ctl.maxDistance = f.b; this.fly = null; }
    }
    const fly = this.fly, arc = VIEWS[this.view][3];
    if (arc) { let d = ctl.getAzimuthalAngle() - this.base; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d > arc * Math.PI / 180) this.dir = 1; if (d < -arc * Math.PI / 180) this.dir = -1; } else this.dir = -1;
    ctl.autoRotateSpeed = this.dir * (arc ? .32 : .8); ctl.maxPolarAngle = 1.88; const ar = ctl.autoRotate; if (fly) ctl.autoRotate = false; ctl.enabled = !fly;
    const g0 = ground(camera.position.x, -camera.position.z), low = camera.position.y - g0; keys.move(dt); ctl.update();
    if (keys.free && low < 1) { const g = ground(camera.position.x, -camera.position.z) - g0; if (g && Math.abs(g) < .6) { camera.position.y += g; ctl.target.y += g; } }      // 계단에서는 땅을 따라 오르내린다
    ctl.autoRotate = ar;
  }
  // 바라볼 곳에서 카메라까지 가다가 막히면 그 앞에 멈춘다. 그리고 나서 back()으로 되돌린다. still: 그대로 둘 때
  press(still) {
    const { camera, ctl, at: v, kept } = this; kept.copy(camera.position); if (still || this.fly || this.room(this.view) !== undefined) return;
    let ok = 1;
    for (let i = 14; i <= 60; i++) {
      v.lerpVectors(ctl.target, kept, i / 60); if (!(i / 60 * kept.distanceTo(ctl.target) > 3.2 && blocked(v))) continue;
      let free = false; for (let j = i + 1; j <= 60 && !free; j++) { v.lerpVectors(ctl.target, kept, j / 60); free = j === 60 && !blocked(v); }
      if (!free) ok = (i - 1) / 60; break;
    }
    this.reach += (ok - this.reach) * (ok < this.reach ? .5 : .06); camera.position.lerpVectors(ctl.target, kept, this.reach);
  }
  back() { this.camera.position.copy(this.kept); }
}
