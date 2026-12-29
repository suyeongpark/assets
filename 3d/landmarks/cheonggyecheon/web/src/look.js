import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, thicken, makePatch } from '../../../../shared/shader.js';
import { waterNormals } from '../../../../shared/noise.js';
import { D, P, PATH, FN, FS, TN, TS, WATER, at, BR } from './geo.js';
// 모든 재질이 함께 쓰는 값. uTw: 물빛 조명의 빛깔, uFes: 등불을 켠 정도, uLowA: 물길 안의 등, uLowB: 등불이 비추는 빛
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// ── 물길 안의 빛 지도: 가로 1100m, 세로 180m를 0.5m 화소로. a는 그 자리 산책로의 높이
const X0 = 60, Z0 = -32, W = 2200, H = 360, Q = .5, A = new Float32Array(W * H * 3), B = new Float32Array(W * H * 3);
function put(T, x, z, r, c, k) { const i0 = Math.max(0, Math.ceil((x - r - X0) / Q)), i1 = Math.min(W - 1, (x + r - X0) / Q), j0 = Math.max(0, Math.ceil((z - r - Z0) / Q)), j1 = Math.min(H - 1, (z + r - Z0) / Q); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(X0 + i * Q - x, Z0 + j * Q - z) / r; if (d >= 1) continue; const v = (1 - d * d) ** 2 / (1 + 7 * d * d) * k, o = (j * W + i) * 3; T[o] += v * c[0]; T[o + 1] += v * c[1]; T[o + 2] += v * c[2]; } }
export const WARM = [1, .70, .38], ORANGE = [1, .42, .10], COOL = [.55, .72, 1];
for (const [s, o] of D.lamps) put(A, ...P(s, o * ((o > 0 ? at(FN, s) : at(FS, s)) - .9)), 7, WARM, 1.35);
for (let s = D.mural[0]; s < D.mural[1]; s += 3) put(A, ...P(s, at(FN, s) - .8), 4.2, [1, .86, .66], .8);
const under = ([a, b], c, k) => { for (let s = a + 1.5; s < b - .5; s += 3) for (const t of [-9.2, -4.5, 0, 4.5, 9.2]) put(A, ...P(s, t), 5, c, k); }; under(BR.gwanggyo, ORANGE, .62); under(BR.samil, COOL, .42); under(BR.mojeon, WARM, .40); under(BR.gwangtong, [1, .62, .30], .55); under(BR.jangtong, WARM, .4);
for (let t = -5; t < 8; t += 2.6) put(A, ...P(6, t), 11, [.55, .72, 1], .34);
for (let s = 6; s < 1080; s += 6) for (const t of [-5, 5]) put(A, ...P(s, t), 13, [.95, .74, .52], .10);
for (const r of D.rows) for (const t of [-3.4, 0, 3.4]) put(A, ...P(r, t), 5.5, [1, .82, .58], .42);
for (let s = 190; s < 242; s += 5.5) for (const t of [1, 5.5, 10]) put(A, ...P(s, t), 7.5, [1, .74, .44], s < 204 || s > 220 ? .34 : .18);
export const lanternLight = L => { for (const [x, z, r, c, k] of L) put(B, x, z, r, c, k); lowB.image.data.set(pack(B)); lowB.needsUpdate = true; };
const HP = new Uint8Array(W * H).fill(255); for (let s = 0; s < 1090; s += .5) for (let t = -14; t <= 14; t += .45) { const [x, z] = P(s, t), i = Math.round((x - X0) / Q), j = Math.round((z - Z0) / Q); if (i >= 0 && i < W && j >= 0 && j < H) HP[j * W + i] = Math.round((-at(PATH, s) - 4) / 1.4 * 255); }
function pack(T) { const D = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) D[i * 4 + k] = 255 * (1 - Math.exp(-T[i * 3 + k] * .8)); D[i * 4 + 3] = HP[i]; } return D; }
const tex = T => { const t = new THREE.DataTexture(pack(T), W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }; const lowA = tex(A), lowB = tex(B);
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uTw: { value: v3(.05, .4, 1) }, uFes: { value: 0 }, uSunC: { value: v3() }, uSkyC: { value: v3() }, uPx: { value: .001 }, uLowA: { value: lowA }, uLowB: { value: lowB }, uNear: { value: 1 } };
export const HEAD = `uniform sampler2D uN,uWN,uLowA,uLowB; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw,uSunC,uSkyC; uniform float uNight,uLamp,uCity,uT,uPx,uFes;
${H21}${haze('3600.', '1.3', '.80')}
vec3 low(vec3 w, float up){ vec2 q=(w.xz-vec2(${X0}.,${Z0}.))/vec2(${W * Q}.,${H * Q}.); if(w.y>-.7||q.x<0.||q.x>1.||q.y<0.||q.y>1.||uLamp<.01) return vec3(0.); vec4 a=texture2D(uLowA,q); vec3 b=texture2D(uLowB,q).rgb; float p=-4.-a.a*1.4, h=w.y-p, k=exp(-max(0.,h-.5)*.42)*smoothstep(-.7,-1.5,w.y); return (a.rgb*a.rgb*1.25*k*up+b*b*2.2*uFes*exp(-max(0.,h-1.)*.30))*uLamp; }
`;
// thin: 부재 반지름. 멀리서 한 화소보다 가늘어지면 부풀리고 그만큼 옅게 한다. 모든 재질이 물길 안의 등불을 받는다
const LOW = 'totalEmissiveRadiance+=diffuseColor.rgb*low(vW,.62+.38*normalize(vN0).y);';
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vThin;', vhead: 'uniform float uPx,uT; uniform sampler2D uN;', wrap: ({ thin = 0, px = .5, most, ...o }) => ({ ...o, emit: LOW + (o.emit || ''), pre: (o.pre || '') + thicken(thin, px, most) }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
// 고양이: 밤에는 산책로의 낮은 등과 거리의 등불에서 되비친 빛을 조금 더 받는다
export const fur = (o, p = {}) => std(o, { ...p, emit: (p.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*vec3(.15,.125,.10);' });
