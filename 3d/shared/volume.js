import * as THREE from 'three';
import { rng } from './noise.js';
// 화면 뒤에서 빛줄기를 따라가며 그리는 구름과 안개에 쓰는 것들
// 이음매 없는 3차원 뭉게 무늬: 점까지의 거리로 만든 덩어리를 세 겹 겹친다. n: 한 변의 칸, cells: 겹마다 한 변의 점
export function volume(n = 64, cells = [4, 8, 16]) {
  const R = rng(91), d = new Uint8Array(n * n * n), F = new Float32Array(n * n * n); let lo = 9, hi = -9;
  cells.forEach((c, l) => { const a = [.58, .28, .14][l], P = new Float32Array(c * c * c * 3).map(() => R()), s = n / c; for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const X = Math.floor(x / s), Y = Math.floor(y / s), Z = Math.floor(z / s); let m = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let q = -1; q < 2; q++) { const e = (((Z + k + c) % c) * c + (Y + j + c) % c) * c + (X + q + c) % c, u = X + q + P[e * 3] - x / s, v = Y + j + P[e * 3 + 1] - y / s, w = Z + k + P[e * 3 + 2] - z / s, r = u * u + v * v + w * w; if (r < m) m = r; } F[i] += a * (1 - Math.min(1, Math.sqrt(m))); } });
  for (const v of F) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < F.length; i++) d[i] = 255 * (F[i] - lo) / (hi - lo);
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
// 화면을 덮는 네모의 정점 셰이더
export const SCREEN = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,1.,1.); }';
// ray(화면 자리, 방향): 그 자리에 그려진 물체까지의 거리. 하늘이면 2e5
export const RAY = 'varying vec2 vU; uniform sampler2D tDepth; uniform mat4 uPI,uCW; float ray(vec2 uv, out vec3 rd){ float z=texture2D(tDepth,uv).r; vec4 p=uPI*vec4(uv*2.-1.,min(z,.9999999)*2.-1.,1.); p/=p.w; float L=length(p.xyz); rd=normalize(mat3(uCW)*p.xyz); return z>.9999999?2e5:L; }\n';
