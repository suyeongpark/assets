import * as THREE from 'three';
import { S } from './day.js';
import { U, V3 } from './look.js';
// 해와 달과 밤 조명의 색. 자동은 초저녁 노을빛, 야간 개장 금빛, 자정 뒤 달빛으로 바뀐다
export const COL = { 금빛: [1, .56, .16], 노을빛: [1, .40, .14], 한지빛: [1, .78, .52], 달빛: [.46, .62, 1], 청사초롱: [1, .20, .16], 비취빛: [.24, .95, .58] };
const tw = U.uTw.value, want = V3(...COL.금빛);
export class Lights {
  // shadowH: 그림자를 구운 시각   shadowR, shadowC: 그림자가 덮는 범위의 반지름과 가운데
  constructor(scene, renderer) {
    Object.assign(this, { renderer, shadowH: -9, shadowR: 0, shadowC: V3(1e9, 0, 0) });
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .12;
    scene.add(sun, sun.target);
    const moon = this.moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.55, .5, -.3); scene.add(moon); for (const l of [sun, moon]) l.layers.enable(3);
  }
  // 그림자를 다시 굽게 한다
  redraw() { this.shadowH = -9; }
  // 그림자 범위를 보고 있는 곳에 맞춘다
  aim(camera, target) {
    const { sun } = this, dist = camera.position.distanceTo(target), R = Math.min(330, Math.max(56, dist * .95)); if (Math.abs(R - this.shadowR) <= this.shadowR * .18 && this.shadowC.distanceTo(target) <= R * .15) return;
    this.shadowR = R; this.shadowC.copy(target); const c = sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 50; c.far = 1700; c.updateProjectionMatrix();
    sun.shadow.bias = -.00025 - R * 1.2e-6; this.renderer.shadowMap.needsUpdate = true;
  }
  daylight(hour, through) {
    const { sun, shadowC, renderer } = this, move = () => sun.position.copy(S.sun).multiplyScalar(850).add(shadowC); sun.target.position.copy(shadowC); sun.intensity = S.power * .98;
    if (Math.abs(hour - this.shadowH) > .045) { renderer.shadowMap.needsUpdate = true; this.shadowH = hour; move(); } else if (renderer.shadowMap.needsUpdate) move();
    this.moon.intensity = .32 * S.night * through;
  }
  // 고른 색(없으면 시각에 맞는 색)으로 서서히 바꾼다
  tint(color, hour, dt) { want.set(...COL[color ?? (hour > 12 && hour < 19 ? '노을빛' : hour < 7 ? '달빛' : '금빛')]); tw.lerp(want, 1 - Math.exp(-dt * 2)); }
  // 고른 색으로 바로 바꾼다
  set(color) { tw.set(...COL[color]); }
}
