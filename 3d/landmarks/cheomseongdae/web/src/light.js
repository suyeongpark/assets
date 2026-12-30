import * as THREE from 'three';
import { S } from './day.js';
import { U } from './look.js';
// 해와 달과 투광기. 해가 비추는 때와 투광기가 비추는 때는 빛의 수가 달라 셰이더가 따로 필요하다. 첫 화면에 쓰는 쪽을 먼저 만들고, 다른 쪽은 화면이 나온 뒤에 만든다
export const COL = { 호박: [1, .56, .17], 하양: [1, .86, .70], 하늘: [.04, .37, 1], 분홍: [1, .07, .34], 보라: [.58, .16, 1], 빨강: [1, .09, .05] };
const names = Object.keys(COL), want = new THREE.Vector3(...COL.호박), tw = U.uTw.value;
const tint = (color, hour) => COL[color ?? names[Math.floor(((hour + 6) % 24) / 2) % 6]];      // 고른 색이 없으면 두 시간마다 바뀐다
export class Lights {
  // spots: 투광기 빛(model.js가 채운다)   both: 두 쪽의 셰이더가 다 되었는지   day: 지금 해 쪽인지   late: 쪽을 바꾼 뒤 서서히 밝아진 정도   warm: 셰이더를 만드는 일(stage.js의 warm)
  // shadowH: 해 그림자를 구운 시각   spotDone: 투광기 그림자를 구웠는지
  constructor(scene, renderer) {
    Object.assign(this, { renderer, spots: [], both: false, day: null, late: 1, warm: null, shadowH: -9, spotDone: false });
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 40, bottom: -40, near: 20, far: 420 });
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.target.position.set(0, 3, 0); scene.add(sun, sun.target);
    const moon = this.moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.52, .7, .42); scene.add(moon);
  }
  // 해 그림자를 다시 굽게 한다
  redraw() { this.shadowH = -99; }
  // 다른 쪽으로 잠깐 바꾼다. 돌려주는 함수를 부르면 되돌아온다
  swap() { const { sun, spots } = this, was = [sun, ...spots].map(l => [l, l.visible]), night = sun.visible; sun.visible = !night; for (const l of spots) l.visible = night; return () => was.forEach(([l, v]) => { l.visible = v; }); }
  // 밤에 무지개를 고르면 낮으로 옮겨 간다. 맑을 때의 셰이더는 두 쪽이 다 있으므로, 날씨가 셰이더를 만들기 전에 빛부터 해 쪽으로 바꾸어 낮의 것을 바로 만들게 한다. 맑을 때의 것도 덜 되었으면 그것을 기다리게 한다
  dawn(weather) {
    if (weather.name !== 'rainbow' || this.day !== false) return; if (!this.both) { this.warm?.rush(); return this.warm?.rest; }
    this.day = true; this.late = 0; this.sun.visible = true; for (const l of this.spots) l.visible = false;
  }
  // 다른 쪽 빛의 셰이더가 아직 덜 되었을 때(both가 거짓) 해가 지거나 뜨면, 될 때까지 처음 쪽에 머물렀다가 서서히 밝힌다(late)
  side(dt, weather) {
    const day = S.elev >= 0; if (this.both && weather.both) this.day = day; this.day ??= day;
    if (this.day !== day) { this.late = 0; this.warm?.rush(); } else this.late += (1 - this.late) * (1 - Math.exp(-dt * 2));
  }
  // 해와 달. 그림자 지도는 첨성대를 담고, 고양이로 걸을 때는 고양이를 따라간다
  daylight(hour, hero, through) {
    const { sun, moon, renderer } = this, p = sun.target.position, x = hero.on ? hero.pos.x : 0, z = hero.on ? hero.pos.z : 0;
    if (hero.on ? Math.hypot(p.x - x, p.z - z) > 12 : p.x || p.z) { p.set(x, 3, z); sun.target.updateMatrixWorld(); this.redraw(); }
    sun.intensity = S.power * .95 * this.late; sun.visible = this.day; sun.position.copy(S.sun).multiplyScalar(200).add(sun.target.position); moon.intensity = .11 * S.night * through;
    if (sun.visible ? Math.abs(hour - this.shadowH) > .03 : !this.spotDone) { renderer.shadowMap.needsUpdate = true; if (sun.visible) this.shadowH = hour; else this.spotDone = true; }      // 투광기 그림자는 움직이지 않으니 한 번만 그린다
  }
  // 투광기의 색을 서서히 바꾼다. ease: 이번 화면에 다가갈 만큼
  flood(color, hour, ease) {
    want.set(...tint(color, hour)); tw.lerp(want, ease);
    for (const l of this.spots) { l.visible = !this.day; l.color.setRGB(tw.x, tw.y, tw.z, THREE.LinearSRGBColorSpace); l.intensity = 88 * this.late * S.spot * U.uDim.value / (.32 + .68 * (tw.x * .2126 + tw.y * .7152 + tw.z * .0722)); }
  }
  // 처음의 색
  open(color, hour) { tw.set(...tint(color, hour)); }
}
