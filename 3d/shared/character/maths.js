// 움직임과 동물의 모양이 함께 쓰는 셈
//   damp: s초에 63%씩 b로 다가간다   step01: x가 a에서 b로 갈 때 0에서 1로 부드럽게   wrap: 각도를 -π~π로
import * as THREE from 'three';

export const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t,
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, dt, s) => a + (b - a) * (1 - Math.exp(-dt / s)),
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  step01 = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
export const DOWN = V(0, -1, 0);
export const Y = V(0, 1, 0);
