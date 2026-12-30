import { S } from './day.js';
import { U, ZC, ZG, std } from './look.js';
import { ROOMS, flames } from './room.js';
import { People } from '../../../../shared/people.js';
import ROOM from './inside.json';
// 살아 움직이는 것: 불꽃과 향 연기, 스님과 절하는 사람과 관람객
// W: 집 안의 자리(방 번호, 방 가운데에서 잰 x, y, 마루에서 잰 높이)   Y: 마당의 자리
const N = Math.PI / 2, W = (r, x, y, h = 0) => [ROOMS[r].x + x, ROOMS[r].z + h, -(ROOMS[r].y + y)], Y = (x, y, z = ZC) => [x, z, -y], 
  face = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const RITE = [['stand', 2.5], ['greet', 3.5], ['bow', 6], ['stand', 1.6], ['bow', 6], ['stand', 1.6], ['bow', 6.5], ['greet', 4.5]], LONG = RITE.reduce((a, r) => a + r[1], 0);      // 합장하고 세 번 절한다
export function buildLife(scene) {
  const fire = flames(U, ROOM); scene.add(fire.root);
  const folk = [      // 앞의 여섯은 대웅전, 그다음 둘은 극락전 안에 있다
    { kind: 'monk', act: 'kneel', at: W(0, 0, -1.40, .085), face: N }, { kind: 'hanbokF', at: W(0, -1.75, -1.35, .085), face: N, rite: 2 }, { kind: 'man', at: W(0, 1.75, -1.35, .085), face: N, rite: 11 }, { kind: 'woman', at: W(0, 4.0, -1.5, .085), face: N, rite: 17 }, { kind: 'dress', at: W(0, -4.35, -3.3), face: 1.15, act: 'look' }, { kind: 'child', at: W(0, -3.75, -3.35), face: 1.3, act: 'greet' },
    { kind: 'hanbokF', at: W(1, -1.45, -2.35, .085), face: N, rite: 6 }, { kind: 'man', at: W(1, 1.45, -2.35, .085), face: N, act: 'greet' },
    { kind: 'man', at: Y(5.6, 9.2), face: face([5.6, 9.2], [11.25, 14.4]), act: 'photo' }, { kind: 'woman', at: Y(6.9, 10.6), face: face([6.9, 10.6], [5.6, 9.2]) }, { kind: 'dress', at: Y(-6.2, 10.4), face: face([-6.2, 10.4], [-11.25, 14.4]), act: 'look' }, { kind: 'child', at: Y(-5.7, 9.9), face: face([-5.7, 9.9], [-11.25, 14.4]), act: 'look' }, { kind: 'hiker', at: Y(-1.6, 20.6), face: N, act: 'photo' }, { kind: 'woman', at: Y(3.0, 20.2), face: N, act: 'greet' }, { kind: 'man', at: Y(-14.2, 21.6), face: .4, act: 'talk' }, { kind: 'woman', at: Y(-13.2, 21.9), face: Math.PI + .3, act: 'talk' },
    { kind: 'monk', path: [Y(-17, 23), Y(-5, 22.4), Y(5, 22.4), Y(18, 23)], speed: .9, off: 0 }, { kind: 'woman', path: [Y(-4.5, 5.6), Y(4.5, 6), Y(5.4, 20), Y(17.5, 21), Y(18, 7.5), Y(6, 6.4)], loop: true }, { kind: 'man', path: [Y(4, 6), Y(-4.6, 6.4), Y(-5.2, 20.6), Y(-17, 21), Y(-17.6, 7.4)], loop: true }, { kind: 'child', path: [Y(4, 6), Y(-4.6, 6.4), Y(-5.2, 20.6), Y(-17, 21), Y(-17.6, 7.4)], loop: true }, { kind: 'traveler', path: [Y(-17, 6), Y(17, 6.6)] },
    { kind: 'woman', path: [Y(-41, 8, ZG), Y(-41, 11.8, ZG), Y(-51, 11.8, ZG), Y(-51, 7, ZG)], loop: true }, { kind: 'man', path: [Y(-55, 6, ZG), Y(-38, 7, ZG)] },
    { kind: 'man', at: Y(-7.5, -24.5, 0), face: 1.2, act: 'photo' }, { kind: 'hanbokF', at: Y(-6.2, -21.6, 0), face: -1.9 }, { kind: 'hanbokM', at: Y(-5.5, -21.7, 0), face: -1.9 }, { kind: 'woman', path: [Y(-26, -23, 0), Y(24, -22, 0)] }, { kind: 'man', path: [Y(-24, -22.4, 0), Y(26, -23, 0)] }, { kind: 'child', path: [Y(-22, -22, 0), Y(20, -22.6, 0)] }, { kind: 'dress', path: [Y(-60, -21, 0), Y(-14, -22.5, 0)] }, { kind: 'hiker', path: [Y(-58, -22, 0), Y(-20, -21.5, 0)] },
  ];
  const people = new People(scene, std, folk, { near: 14, far: 170, cast: false });
  // inner: 집 안의 것(model.js). 그 방을 그리지 않을 때는 방 안의 사람도 숨긴다   cat: 고양이가 되어 있는지
  function update(dt, camera, inner, cat) {
    const p = camera.position, t = U.uT.value, shown = r => inner.some(([m, i]) => i === r && m.visible);
    for (const o of folk) if (o.rite !== undefined) { let k = (t + o.rite * 1.7) % LONG, i = 0; while (k > RITE[i][1]) k -= RITE[i++][1]; o.act = RITE[i][0]; }
    folk.forEach((o, i) => {
      o.hide = i < 6 ? !shown(0) : i < 8 ? !shown(1) : S.night > .6 && i % 3 !== 0;
      if (cat && Math.hypot(o.at[0] - p.x, o.at[2] - p.z) < .75) o.hide = true;      // 고양이를 따라가는 카메라에 다리가 걸리지 않게 한다
    });
    people.update(dt, p); fire.update(camera, inner);
  }
  return { fire, folk, people, update };
}
