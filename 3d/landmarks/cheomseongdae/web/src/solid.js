import * as THREE from 'three';
import { pack, herd, split } from '../../../../shared/character/chunks.js';
import LAY from './layout.json';
// 고양이가 부딪힐 것과 다닐 곳. 첨성대 둘레의 마당과 잔디밭, 산책로, 꽃밭, 고분 사이, 기와집 앞을 다닌다. 울타리 안의 첨성대와 고분에는 들어가지 않는다. 좌표는 화면(x 동쪽, z 남쪽)
export const AREA = [-135, 125, -118, 120], RIM = AREA.map((v, i) => v + (i % 2 ? 20 : -20)), CELL = 8, FENCE = 19;
function* parts(land, sets) { yield* split(land.geometry, new THREE.Matrix4(), CELL, { area: RIM }); yield* herd(sets, CELL, { area: RIM }); }
export const chunks = (land, sets) => pack(parts(land, sets), CELL, RIM);
// 기와집 아홉 채는 벽을 타고 지붕에 오른다. 울타리와 나무, 가로등은 타지 않는다
export const roofs = tile => tile.flatMap(m => Array.from({ length: m.count }, (_, i) => { const M = new THREE.Matrix4(); m.getMatrixAt(i, M); return [m.geometry, M]; }));
export const climb = (x, y, z) => LAY.hanok.some(([a, b]) => Math.hypot(x - a, z + b) < 7.6);
export const ban = (x, z) => Math.hypot(x, z) < FENCE + .32 || LAY.mounds.some(([a, b, r]) => Math.hypot(x - a, -z - b) < r * 1.05 + .2);      // 울타리와 고분 앞에서 멈춘다
// 멀리서 보다가 켤 때 서는 길: 첨성대를 바라보고 다가가는 길과 산책로. p: 카메라의 자리. 첨성대 너머에 등지고 서지 않게 카메라 쪽 길만 준다
export const paths = p => { const l = Math.hypot(p.x, p.z) || 1, mine = ([x, , z]) => (x * p.x + z * p.z) / l > 8 && x > AREA[0] + 6 && x < AREA[1] - 6 && z > AREA[2] + 6 && z < AREA[3] - 6, seg = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, 0, -a[1] - (b[1] - a[1]) * i / n]).filter(mine); };
  return [...Array.from({ length: 24 }, (_, i) => { const c = Math.cos(i * Math.PI / 12), k = Math.sin(i * Math.PI / 12); return seg([c * 48, k * 48], [c * 24, k * 24]); }), ...LAY.paths.map(([a, b]) => seg(a, b))].filter(P => P.length > 1); };
// 둥근 것 [x, y, z, 옆 반지름, 위아래 반지름]: 떨기나무. 나무 줄기는 그린 모양 그대로 부딪힌다
export const rounds = () => { const L = LAY.trees.Bush.map(([x, y, z, s]) => [x, z + .45 * s, -y, .8 * s, .62 * s]); return (x, z, r) => L.filter(t => Math.abs(t[0] - x) < r && Math.abs(t[2] - z) < r); };
// ── 카메라가 돌 속으로 들어가지 않게 한다. 탑의 반지름은 높이에 따라 다르고, 꼭대기 위로는 지나갈 수 있다
export const keepOut = p => { const h = Math.hypot(p.x, p.z), m = p.y > 9.6 ? 0 : p.y > 8.2 ? 2.9 : 3.4; if (h < m) { const k = m / Math.max(h, .01); p.x *= k; p.z *= k; } };
export const blocked = p => Math.hypot(p.x, p.z) < (p.y > 9.6 ? 0 : p.y > 8.2 ? 2.85 : 3.35);
