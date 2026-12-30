import { flight, glide, polarAbove } from '../../../../shared/stage.js';
import { V3 } from './look.js';
import { GY, base } from './land.js';
import { EYE, floorAt } from './walk.js';
import { EYEPOINT } from './garden.js';
// 시점과 카메라의 움직임
// 시점: [카메라, 바라볼 곳, 가장 가까이, 가장 멀리, 좌우로 돌 수 있는 각(라디안, 0이면 제한 없음), 그 가운데 방향, 1이면 제자리에서 둘러보는 방 안]
export const VIEWS = {
  '전체': [[-92, 50, 172], [2, 17, -70], 70, 900, 0, .13],
  '광화문': [[-24.5, 3.4, 66], [0, 9.6, 0], 24, 130, .5, -.05],
  '처마 아래': [[-13, 2.2, 25], [-1.5, 12.6, 2], 15, 40, .7],
  '근정전': [[-21, 3.6, -224], [1.5, 10.2, -291.5], 30, 74, .54, 0],
  '경회루': [[-181, 3.4, -357.8], [-101, 7.2, -416], 40, 100, .12, -1.0],
  '하늘에서': [[-430, 440, 300], [-20, 0, -365], 120, 1300, 0],
  '근정전 안': [[-2.3, 5.2, -283.6], [-1.55, 5.21, -286.9], 3.4, 3.4, .5, undefined, 1],
  '경회루 2층': [[-108.45, 7.4, -410.4], [-108.8, 7.34, -413.78], 3.4, 3.4, .5, undefined, 1],
  '민속박물관': [[136, 2.8, -545], [159.5, 17, -612], 50, 110, .24, -.20],
  '향원정': [[EYEPOINT[0], 2.1, -EYEPOINT[1]], [-11.4, 4.2, -717.9], 34, 58, .27, .10]
};
export class Views {
  // fly: 옮기는 중인 길(없으면 null)   view: 지금 시점   mid: 좌우로 도는 가운데 방향   dir: 도는 쪽   auto: 자동 회전   drag: 끄는 중   foot: 땅에 붙어 걷는 중
  constructor({ camera, ctl, dom }) {
    Object.assign(this, { camera, ctl, fly: null, view: '전체', mid: 0, dir: -1, auto: true, drag: false, foot: false });
    dom.addEventListener('pointerdown', () => { this.drag = true; }); addEventListener('pointerup', () => { this.drag = false; });
  }
  // 좌우로 도는 각의 제한을 푼다
  free() { const { ctl } = this; ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; }
  // pose: 명장면의 [카메라, 바라볼 곳]
  go(n, pose, instant) {
    const { camera, ctl } = this, [p, t, a, b, lim, mid] = pose ? [...pose, 30, 100, .12] : VIEWS[n]; this.view = pose ? '경회루' : n;
    this.fly = flight(camera, ctl.target, V3(...p), V3(...t), instant); this.free(); ctl.minDistance = 1; ctl.maxDistance = 4000; ctl.maxPolarAngle = Math.PI;
    this.fly.end = () => { this.mid = mid ?? Math.atan2(p[0] - t[0], p[2] - t[2]); ctl.minDistance = a; ctl.maxDistance = b; if (lim) { ctl.minAzimuthAngle = this.mid - lim; ctl.maxAzimuthAngle = this.mid + lim; } };
  }
  end() { this.fly.end(); this.fly = null; }
  // 옮기는 중인 자리로 바로 간다. jump: 장면을 바꿀 때   land: 처음 열 때
  jump() { glide(this.fly, 1, 1, this.camera, this.ctl.target); this.end(); this.ctl.update(); }
  land() { this.camera.position.copy(this.fly.p1); this.ctl.target.copy(this.fly.t1); this.end(); this.ctl.update(); }
  // 눈높이로 디딜 바닥
  ground(x, z) { return floorAt(x, -z, this.camera.position.y - EYE, base(x, z)) + EYE; }
  // 화면마다: 시점을 옮기고, 좌우로 오가며 돌고, 키보드로 걷는다. room: 카메라가 있는 방
  move(dt, keys, room) {
    const { camera, ctl, view } = this, p = camera.position;
    if (this.fly) { glide(this.fly, dt, 2.6, camera, ctl.target, d => Math.min(70, d * .32)); if (this.fly.u >= 1) this.end(); }
    // 땅속으로 들어가지 않게 내려다보는 각도를 제한한다
    const g = (room ? this.ground(p.x, p.z) - EYE : Math.max(0, GY(p.x, p.z))) + (view === '하늘에서' || view === '전체' ? 24 : .9); ctl.maxPolarAngle = import.meta.env.VITE_TEST && window.__free ? Math.PI : polarAbove(camera, ctl.target, g);
    // 땅에 선 시점은 담과 행각에 부딪히지 않게 좌우로 오가고, '하늘에서'는 한 바퀴 돈다. '전체'는 서남쪽과 동남쪽의 높은 건물 속을 지나지 않게 그 사이만 오간다(끌어서 돌리는 것은 막지 않는다)
    const lim = VIEWS[view][4] || (view === '전체' ? .76 : 0); ctl.autoRotate = this.auto && !this.fly && !this.drag;
    if (lim) { let a = ctl.getAzimuthalAngle() - this.mid; a = Math.atan2(Math.sin(a), Math.cos(a)); if (a > lim * .7) this.dir = 1; if (a < -lim * .7) this.dir = -1; } else this.dir = -1;
    ctl.autoRotateSpeed = this.dir * (lim ? .32 : .55); ctl.enabled = !this.fly; if (!this.fly) { this.step(dt, keys); ctl.update(); } else camera.lookAt(ctl.target);
  }
  // 땅에 붙어 걸을 때는 계단과 비탈을 따라 내려간다. 높이 키를 누르거나 높은 데서 나서면 그대로 떠 있다
  step(dt, keys) {
    const { ctl } = this, p = this.camera.position, y0 = p.y, g0 = this.ground(p.x, p.z); keys.move(dt); if (!keys.free) { this.foot = false; return; }
    const g = this.ground(p.x, p.z); if (p.y - y0 > Math.max(0, g - g0) + 1e-4 || p.y - g > 1.2) this.foot = false; else if (p.y - g < .12) this.foot = true;
    if (this.foot && p.y > g) { const d = (g - p.y) * (1 - Math.exp(-dt * 14)); p.y += d; ctl.target.y += d; }
  }
}
