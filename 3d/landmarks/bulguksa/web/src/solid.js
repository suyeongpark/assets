import * as THREE from 'three';
import { smooth } from '../../../../shared/noise.js';
import { ROOMS, roomAt } from './room.js';
import TREES from './trees.json';
// 카메라와 고양이가 부딪힐 것
// ── 카메라가 건물과 땅 속으로 들어가지 않게 한다: [x0, x1, y0, y1, 아래, 위] (모델 좌표 x 동, y 북, z 위)
const SOLID = [
  [-7.6, 7.6, -5.9, 6.1, 6.5, 16.2], [-51.6, -40.4, -5.2, 5.4, 3.8, 12.2], [-27.5, -20, -7.2, 8.6, 6.8, 15.2], [21.2, 28.6, -7.2, 8.6, 6.8, 15.2], [-16.8, 16.2, 56, 74, 6.8, 17.5], [-20.5, 21.5, -3.2, 4.1, 0, 12.3], [21.2, 28.6, 8, 67, 0, 12.3], [-27.4, -20, 8, 67, 0, 12.3], [-20, 21.3, 28.4, 35.8, 9.4, 12.3], [-66.6, -27.4, -3.4, 4.1, 0, 9.5], [-66.6, -59.2, 0, 42, 0, 9.5], [-66, -27.4, 34.9, 42.4, 0, 9.5],
  ...ROOMS.flatMap(o => o.solid),
  [-29, 29.2, -8.6, -2, 0, 3.9], [-29, -19, -9.8, -2, 0, 4.2], [-7.6, 7.6, -11.4, -4, 0, 4.4], [-2.8, 2.8, -20.5, -11, 0, 3.4], [-27.6, 29.2, -2.2, 74, 0, 7.5], [-66.6, -27.6, -2.2, 42.6, 0, 4.7]
];
const step = (x, y) => { for (const o of ROOMS) { const f = o.floor(x, y); if (f !== undefined) return f; } };      // 집 안의 마루와 앞 계단
export const ground = (x, y) => step(x, y) !== undefined ? step(x, y) + 1.2 : Math.max(.6 - smooth(-34, -110, y) * 7, y > 110 || x > 40 ? 9 + Math.max(0, y - 100, (x - 40) * .8) * .42 : 0) + .7;
export function blocked(v) {
  const x = v.x, y = -v.z, z = v.y, r = roomAt(v);
  if (r >= 0) return ROOMS[r].solid.some(b => x > b[0] && x < b[1] && y > b[2] && y < b[3] && z > b[4] && z < b[5]);
  if (z < ground(x, y)) return true;
  for (const b of SOLID) if (x > b[0] && x < b[1] && y > b[2] && y < b[3] && z > b[4] && z < b[5]) return true;
  return false;
}

// ── 고양이가 다닐 곳과 부딪힐 것 (화면 좌표 x, 위, -북)
export const AREA = [-90, 60, -104, 62], LIMIT = [-84, 54, -98, 56];
// 석단을 멀리서 보다가 켜면 앞마당에서 청운교와 백운교를 올려다보며 시작한다
export const YARD = { at: [7, .1, 40], yaw: 1.74, op: -.42 };
// 보이지 않는 벽 [x0, x1, y0, y1, 아래, 위] (모델 좌표). 불단에는 오르지 못하고, 백운교 옆벽 속의 좁은 틈과 아래 석단의 바위 틈은 메운다
const FILL = [
  ...ROOMS.map(o => o.solid[o.solid.length - 2]), [-2.36, -1.94, -10.55, -6.7, -1, 3.75], [1.94, 2.36, -10.55, -6.7, -1, 3.75],
  ...[[-19.4, -7.35, -8.28, -8], [7.35, 29, -8.28, -8], [-28.9, -19.4, -9.58, -9.3], [-29.18, -28.9, -9.3, -2.4], [-19.4, -19.12, -9.3, -8], [29, 29.28, -8, 14]].map(b => [...b, -.2, 1.62])
];
export const shapes = walls => [...walls, ...FILL.map(([a, b, c, d, e, f]) => [new THREE.BoxGeometry(b - a, f - e, d - c).translate((a + b) / 2, (e + f) / 2, -(c + d) / 2), new THREE.Matrix4(), Infinity, null])];
// 나무줄기와 사람은 둥근 기둥으로 부딪힌다 [x, y, z, 옆 반지름, 위아래 반지름]
const trunks = TREES.map(([, x, y, z, h]) => [x, z + 1, -y, .10 + h * .016, 2.2]);
export const rounds = folk => (x, z, r) => [
  ...trunks.filter(t => Math.hypot(t[0] - x, t[2] - z) < r),
  ...folk.filter(o => !o.hide && Math.hypot(o.at[0] - x, o.at[2] - z) < 6).map(o => [o.at[0], o.at[1] + .8, o.at[2], .22, 1.1])
];
// 집 안의 벽과 불단, 석탑과 석등(holy)은 타지 않는다. 극락전 앞의 툇간은 바깥으로 본다
export const climber = holy => (x, y, z, n) => { const p = new THREE.Vector3(x, y, z), q = p.clone().addScaledVector(n, .3), r = roomAt(q); return (r < 0 || r === 1 && q.z > -20.4) && !holy.some(b => b.containsPoint(p)); };
export const onHoly = holy => (x, y, z) => holy.some(b => b.containsPoint(new THREE.Vector3(x, y - .05, z)));
