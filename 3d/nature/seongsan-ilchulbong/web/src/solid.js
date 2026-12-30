import * as THREE from 'three';
import { U } from './look.js';
import { tiles } from '../../../../shared/character/chunks.js';
// 새가 되었을 때 부딪힐 것. S는 land.js의 build가 돌려준 solid, life는 사람과 배
export const LIMIT = [-2350, 1500, -1150, 1150, 600], AREA = [-2650, 1800, -1450, 1450];      // 나는 범위와 부딪힘을 보는 범위 [x0, x1, z0, z1, 천장]
// 큰 땅은 칸으로 나누고, 너덜은 하나씩 넣는다
export function meshes(S) {
  const I = new THREE.Matrix4(), M = new THREE.Matrix4(), L = S.ground.flatMap((m, i) => tiles(m.geometry, i > 3 && i < 6 ? 8 : i ? 48 : 24, AREA).map(g => [g, I])); L.push(...S.hard.flatMap(m => tiles(m.geometry, 24, AREA).map(g => [g, I])));
  for (const m of S.lumps) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); L.push([m.geometry, M.clone()]); } return L;
}
// 물의 높이: 그리는 바다는 평평하므로, 떠 있는 새가 조금씩 오르내릴 만큼만 흔든다
export const water = (x, z) => U.uTide.value + .022 * Math.sin(U.uT.value * 1.3 + x * .21 + z * .13) + .014 * Math.sin(U.uT.value * .83 - x * .11 + z * .27);
// 배를 감싸는 둥근 모양 [앞뒤, 높이, 옆 반지름, 위아래 반지름]. 배의 종류(life.boats의 kind)마다
const HULL = { ferry: [...[-18, -9, 0, 9, 17].map(u => [u, 3.5, 7, 6]), [-11, 9, 7, 5], [0, 9, 7, 5]], fish: [[-6, 1, 3.4, 2.6], [-2.5, 2.4, 3.4, 4], [1, 2.4, 3.2, 5.8], [5, 2.4, 3, 5.6], [7.6, 1.6, 1.6, 2]], skiff: [[-1.8, .5, 1.6, 1.5], [.4, .5, 1.6, 1.5], [2.3, .5, 1.3, 1.3]] };
// 둥근 것: 해송, 덤불, 풀숲, 가로등 기둥, 탐방객, 배. [x, y, z, 옆 반지름, 위아래 반지름, 잎인지, 움직이는지]
export function rounds(S, life) {
  const G = new Map(), T = new THREE.Vector3(), key = (i, j) => i * 4096 + j, put = b => { const k = key(Math.floor(b[0] / 16), Math.floor(b[2] / 16)); G.has(k) ? G.get(k).push(b) : G.set(k, [b]); };
  for (const [x, y, z, s] of S.trees) put([x, z + s * .62, -y, s * .36, s * .44]); for (const [x, y, z, s] of S.bush) put([x, z + s * .10, -y, s * .50, s * .46]); for (const [x, y, z] of S.poles) put([x, z - 3, -y, .3, 3.6]);
  return (x, z, r) => {
    const L = [], in_ = (a, b, m = 0) => Math.abs(a - x) < r + m && Math.abs(b - z) < r + m; for (let i = Math.floor((x - r) / 16); i <= Math.floor((x + r) / 16); i++) for (let j = Math.floor((z - r) / 16); j <= Math.floor((z + r) / 16); j++) { const c = G.get(key(i, j)); if (c) for (const b of c) if (in_(b[0], b[2])) L.push(b); }
    if (life.men.root.visible) for (const { at: p } of life.men.list) if (in_(p[0], p[2])) L.push([p[0], p[1] + .9, p[2], .42, 1]);
    for (const { m, kind } of life.boats) if (m.visible && in_(m.position.x, m.position.z, 30)) for (const [u, v, a, h] of HULL[kind]) { T.set(u, v, 0).applyMatrix4(m.matrixWorld); L.push([T.x, T.y, T.z, a, h, 0, 1]); } return L;
  };
}
// 우거진 풀(유채꽃, 억새)의 촘촘한 정도 0~1. 새가 내려앉을 때 되도록 피한다. 철이 아니면 비어 있다
export function lush(S) {
  const [A, B] = S.soft.map(l => { const M = new Map(); for (const [x, y] of l) { const k = Math.floor(x / 2) * 4096 + Math.floor(-y / 2); M.set(k, (M.get(k) ?? 0) + 1); } return M; });
  return (x, z) => { const k = Math.floor(x / 2) * 4096 + Math.floor(z / 2); return Math.min(1, ((A.get(k) ?? 0) * U.uFlower.value + (B.get(k) ?? 0) * +(U.uSilver.value > .1)) / 3); };
}
