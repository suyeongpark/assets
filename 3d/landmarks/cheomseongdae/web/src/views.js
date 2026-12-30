import * as THREE from 'three';
import { flight, glide, polarAbove } from '../../../../shared/stage.js';
import { $ } from '../../../../shared/ui.js';
import { GY } from './land.js';
import { FENCE, keepOut } from './solid.js';
// 시점과 카메라의 움직임
export const EYE = [104, -34];                          // 꽃밭 시점의 자리 (x, 북쪽 y)
// 가까이 다가갈 수 있는 거리
const NEAR = { '창 앞': 3, '올려다보기': 4, '정자석': 3.4, '고분': 16, '꽃밭': 9, '전체': 5.5 };
// 시점: [카메라, 바라볼 곳, 화각]. '별 보기'는 제자리에서 고개만 돌린다.
export const VIEWS = {
  '전체': [[8.6, 1.75, 15.4], [0, 4.45, 0], 43],
  '창 앞': [[2.35, 3.9, 6.6], [.25, 5.05, 1.0], 36],
  '올려다보기': [[-2.6, .75, 5.7], [-.1, 6.9, .2], 54],
  '정자석': [[3.7, 13.1, 5.0], [0, 8.75, 0], 34],
  '고분': [[15.5, 2.4, -23], [-9.5, 4.7, 3.2], 42],
  '꽃밭': [[EYE[0], 2.1, -EYE[1]], [0, 6.6, 0], 21],
  '별 보기': [[4.9, 1.45, 14.2], [1.0, 9.6, 1.2], 68]
};
// '꽃밭'에서 한 바퀴를 돌면 소나무, 고분, 기와집 속을 지나므로 자동 회전은 이 각도(라디안)만 좌우로 오간다
const SWING = { '꽃밭': .3 };
export const STAR = '별 보기';

export class Views {
  // fly: 옮기는 중인 길(없으면 null)   view: 지금 시점   fov: 시점의 화각   zoom: '별 보기'의 확대   base: 좌우로 도는 가운데 방향   dir: 도는 쪽   kept: 고양이로 걷기 전의 [카메라, 바라볼 곳]   drag: 끄는 중
  // walking: 고양이로 걷는 중인지
  constructor({ camera, ctl, dom, walking }) {
    Object.assign(this, { camera, ctl, walking, fly: null, view: '전체', fov: 34, zoom: 1, base: 0, dir: -1, kept: null, drag: false });
    dom.addEventListener('wheel', e => { if (this.view === STAR && !walking()) { this.zoom = THREE.MathUtils.clamp(this.zoom * Math.exp(e.deltaY * .001), .35, 1.25); this.lens(); } }, { passive: true });
    dom.addEventListener('pointerdown', () => { this.drag = true; }); addEventListener('pointerup', () => { this.drag = false; });
  }
  // 화각은 시점과 '별 보기'의 확대에 따라 달라진다. 별을 볼 때는 화면을 덜 올린다
  angle() { const t = Math.tan(this.fov * this.zoom * Math.PI / 360); return 2 * Math.atan(innerWidth < innerHeight ? Math.min(t * 1.55, 1.1) : t) * 180 / Math.PI; }
  lens() {
    const { camera } = this; if (this.walking()) return;
    camera.fov = this.angle(); camera.setViewOffset(innerWidth, innerHeight, 0, $('#panel').offsetHeight * (this.view === STAR ? .2 : .42), innerWidth, innerHeight); camera.updateProjectionMatrix();
  }
  go(n, instant) {
    const { camera, ctl } = this, [p, t, f] = VIEWS[n], st = n === STAR; this.view = n; this.base = Math.atan2(p[0] - t[0], p[2] - t[2]);
    ctl.enableZoom = !st; ctl.minDistance = st ? .1 : NEAR[n]; ctl.rotateSpeed = st ? -.35 : .6; this.zoom = 1;
    this.fly = { ...flight(camera, ctl.target, new THREE.Vector3(...p), new THREE.Vector3(...t), instant), f0: this.fov, f1: f };
  }
  // 옮기는 중인 시점으로 바로 간다
  land() { const [p, t, f] = VIEWS[this.view]; this.fov = f; this.camera.position.set(...p); this.ctl.target.set(...t); this.fly = null; }
  // 화면마다: 시점을 옮기고, 돌고, 키보드로 걷는다
  move(dt, keys) {
    const { camera, ctl } = this;
    if (this.fly) { const f = this.fly, k = glide(f, dt, 2.2, camera, ctl.target); this.fov = f.f0 + (f.f1 - f.f0) * k; this.lens(); if (k < 1) keepOut(camera.position); if (f.u >= 1) this.fly = null; }
    const { fly } = this, st = this.view === STAR; if (st) ctl.maxPolarAngle = Math.PI; else { const p = camera.position, g = GY(p.x, p.z) + .55; ctl.maxPolarAngle = polarAbove(camera, ctl.target, g); }
    const lim = SWING[this.view]; if (lim) { const a = ctl.getAzimuthalAngle() - this.base, d = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(d) > lim) this.dir = Math.sign(d); } else this.dir = -1;
    ctl.autoRotateSpeed = this.dir * (lim ? .3 : .6); const ar = ctl.autoRotate; if (fly || st) ctl.autoRotate = false; ctl.enabled = !fly; keys.move(dt); ctl.update(); ctl.autoRotate = ar;
    if (st && !fly) {      // 제자리에서 고개만 돌린다
      const t = ctl.target.clone().sub(camera.position); if (ar && !this.drag) t.applyAxisAngle(camera.up, -dt * .012);
      camera.position.set(...VIEWS[STAR][0]); ctl.target.copy(camera.position).add(t); camera.lookAt(ctl.target);
    } else if (!fly) keepOut(camera.position);
  }
  // 고양이를 켤 때 울타리 안이나 바로 앞에서 보고 있었으면 같은 쪽 울타리 밖으로 물러나 첨성대를 본다. 끄면 back()으로 되돌아온다
  outside() {
    const { ctl } = this, p = this.camera.position, r = Math.hypot(p.x, p.z); if (r > FENCE + (p.x * (ctl.target.x - p.x) + p.z * (ctl.target.z - p.z) < 0 ? 15 : 1.4)) return;
    this.kept = [p.clone(), ctl.target.clone()]; const a = r > .5 ? Math.atan2(p.z, p.x) : 1.06;
    p.set(Math.cos(a) * (FENCE + 15), 1.5, Math.sin(a) * (FENCE + 15)); ctl.target.set(0, 1.2, 0); this.camera.lookAt(ctl.target); this.camera.updateMatrixWorld(); return true;
  }
  back() { if (this.kept) { this.camera.position.copy(this.kept[0]); this.ctl.target.copy(this.kept[1]); this.kept = null; } if (this.view === STAR) this.lens(); }
}
