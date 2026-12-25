import * as THREE from 'three';
import { waterNormals, rng, noise } from '../../../../shared/noise.js';
import { S } from './day.js';
import { D, A, G, tex, hMid, lerpGrid, ab } from './data.js';
import { baseUniforms, H21, makePatch } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. 시각과 계절이 바뀌면 이것만 고친다. (짜임은 백록담의 look.js에서 가져옴)
const v3 = () => new THREE.Vector3();
// ── 숲의 바탕: 나무 한 그루가 들어가는 칸(CELL)마다 자리, 색조, 종류를 정한 난수표. 가까운 나무(forest.js)와 땅에 그리는 먼 수관이 같은 표를 읽어 같은 자리에 선다
export const CELL = 6.4, HN = 256, HASH = new Uint8Array(HN * HN * 4); { const R = rng(77); for (let i = 0; i < HASH.length; i++) HASH[i] = R() * 256; }
const hash = new THREE.DataTexture(HASH, HN, HN); hash.wrapS = hash.wrapT = THREE.RepeatWrapping; hash.needsUpdate = true;
// 소나무가 많은 자리: 산등성이, 바위벽 둘레, 바닷가 낮은 언덕, 높은 산. 80m 표고에서 둘레보다 솟은 곳을 찾는다
const [mx, my, ms, mw, mh] = G.hM, PINE = new Uint8Array(mw * mh); { const B = Float32Array.from(hMid); for (let q = 0; q < 6; q++) { const c = B.slice(); for (let j = 1; j < mh - 1; j++) for (let i = 1; i < mw - 1; i++) { const k = j * mw + i; B[k] = (c[k] * 2 + c[k - 1] + c[k + 1] + c[k - mw] + c[k + mw]) / 6; } } for (let k = 0; k < PINE.length; k++) { const r = hMid[k] - B[k], z = hMid[k]; const [a, b] = ab(mx + k % mw * ms, my + (k / mw | 0) * ms), wall = Math.exp(-((b / 330) ** 2) - Math.max(0, Math.abs(a) - 850) ** 2 / 90000); PINE[k] = 255 * Math.min(.86, Math.max(.12, .22 + r * .020 + .34 * wall + .34 * Math.min(1, Math.max(0, (300 - z) / 170)) + .26 * Math.min(1, Math.max(0, (z - 750) / 450)))); } }
// 공용 노이즈 텍스처는 8비트라 가까이서 요철로 쓰면 등고선 같은 계단이 보인다. 같은 방식의 무늬를 실수로 다시 굽는다
const N = 512, F = new Float32Array(N * N), fine = new Uint16Array(N * N * 4); { let lo = 9, hi = -9; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = .5; for (let o = 0, p = 4; o < 6; o++, p *= 2, a *= .55) s += a * noise(x / N * p, y / N * p, p); F[y * N + x] = s; lo = Math.min(lo, s); hi = Math.max(hi, s); } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 4; k++) fine[(y * N + x) * 4 + k] = THREE.DataUtils.toHalfFloat((F[((y + k * 149) % N) * N + (x + k * 211) % N] - lo) / (hi - lo)); }
const fineTex = new THREE.DataTexture(fine, N, N, THREE.RGBAFormat, THREE.HalfFloatType); fineTex.wrapS = fineTex.wrapT = THREE.RepeatWrapping; fineTex.magFilter = THREE.LinearFilter; fineTex.minFilter = THREE.LinearMipmapLinearFilter; fineTex.generateMipmaps = true; fineTex.anisotropy = 2; fineTex.needsUpdate = true;
export const pineAt = lerpGrid(PINE, G.hM);
// 무리: 이웃한 나무끼리 빛깔과 종류가 비슷하게 모인다. [빛깔, 소나무가 더 많은 정도]. 아래 셰이더의 stand()와 같은 식이다
const mott = (x, y, s, c) => { x /= s; y /= s; const i = Math.floor(x), j = Math.floor(y), m = v => ((v % HN) + HN) % HN, h = (a, b) => HASH[(m(b) * HN + m(a)) * 4 + c] / 255; let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return .5 + ((h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v - .5) * .62; };
export const stand = (x, y) => [.5 + (mott(x, y, 58, 0) * .5 + mott(x + 31, y + 31, 210, 1) * .5 - .5) * 1.9, .5 + (mott(x, y, 58, 2) * .55 + mott(x + 31, y + 31, 210, 2) * .45 - .5) * 1.9];
export const U = { ...baseUniforms(S), uN: { value: fineTex }, uWN: { value: waterNormals }, uEq: { value: S.eq }, uSunC: { value: v3() }, uLow: { value: 0 }, uPx: { value: .001 }, uSnow: { value: 0 }, uSea: { value: new THREE.Vector4(0, 1, 0, 0) }, uTree: { value: new THREE.Vector2(760, 900) },
  uHash: { value: hash }, uPine: { value: tex(PINE, mw, mh) }, uRoad: { value: tex(A('roadD'), G.road[3], G.road[4]) }, uPath: { value: tex(A('pathD'), G.path[3], G.path[4]) }, uTown: { value: tex(A('townD'), G.town[3], G.town[4]) }, uBareT: { value: tex(A('bare'), G.bare[3], G.bare[4]) }, uStream: { value: tex(A('stream'), G.bare[3], G.bare[4]) } };
const f = v => Number(v).toFixed(3), at = (t, g, p = 'p') => `texture2D(${t},(${p}-vec2(${f(g[0])},${f(g[1])}))/${f(g[2])}/vec2(${f(g[3])},${f(g[4])})+vec2(${f(.5 / g[3])},${f(.5 / g[4])})).r`;
export const HEAD = `uniform sampler2D uN,uWN,uHash,uPine,uRoad,uPath,uTown,uBareT,uStream; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform vec4 uSea; uniform vec2 uTree; uniform float uNight,uLamp,uCity,uLow,uT,uPx,uSnow; uniform mat3 uEq;
${H21}vec3 airCol(vec3 v){ vec2 sh=normalize(uSun.xz+1e-5), vh=normalize(v.xz+1e-5); float a=max(dot(vh,sh),0.); return mix(uHor,uGlow,(pow(a,5.)*.34+pow(a,40.)*.22)*(.35+.65*uLow))*.90; }
vec3 finite(vec3 c){ return c.r>=0.&&c.g>=0.&&c.b>=0.&&c.r<1e4&&c.g<1e4&&c.b<1e4?min(c,8.):vec3(.04); }
// 맑은 날의 공기: 가까운 바위는 또렷하고, 먼 산줄기만 차례로 푸르게 묻힌다
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/(34000.-13000.*uLow),1.25)); return mix(c,mix(airCol(v/d),uZen*1.5+uHor*.35,.40*smoothstep(40000.,5000.,d)*(1.-uLow)),f); }
float inBox(vec2 p, vec4 b){ return step(b.x,p.x)*step(p.x,b.y)*step(b.z,p.y)*step(p.y,b.w); }
float pineP(vec2 p){ return ${at('uPine', G.hM)}; } float roadD(vec2 p){ return inBox(p,vec4(-8950.,11950.,-11950.,8950.))>.5?${at('uRoad', G.road)}*42.5:42.; } float pathD(vec2 p){ return inBox(p,vec4(${f(G.path[0] + 4)},${f(G.path[0] + G.path[2] * G.path[3] - 6)},${f(G.path[1] + 4)},${f(G.path[1] + G.path[2] * G.path[4] - 6)}))>.5?${at('uPath', G.path)}*25.5:25.; } float townD(vec2 p){ return inBox(p,vec4(${f(G.town[0] + 60)},${f(G.town[0] + G.town[2] * G.town[3] - 90)},${f(G.town[1] + 60)},${f(G.town[1] + G.town[2] * G.town[4] - 90)}))>.5?${at('uTown', G.town)}:0.; }
float nearBox(vec2 p){ return inBox(p,vec4(${f(G.bare[0] + 9)},${f(G.bare[0] + 8 * G.bare[3] - 18)},${f(G.bare[1] + 9)},${f(G.bare[1] + 8 * G.bare[4] - 18)})); } float bareD(vec2 p){ return nearBox(p)>.5?${at('uBareT', G.bare)}:0.; } float streamD(vec2 p){ return nearBox(p)>.5?${at('uStream', G.bare)}*31.9:30.; }
// 되풀이되지 않는 얼룩(한 바퀴가 칸 256개). s: 칸 크기 [m]
vec3 mott(vec2 p, float s){ vec2 q=p/s, i=floor(q), f=fract(q); f=f*f*(3.-2.*f); vec3 a=texelFetch(uHash,ivec2(mod(i,256.)),0).xyz, b=texelFetch(uHash,ivec2(mod(i+vec2(1.,0.),256.)),0).xyz, c=texelFetch(uHash,ivec2(mod(i+vec2(0.,1.),256.)),0).xyz, d=texelFetch(uHash,ivec2(mod(i+1.,256.)),0).xyz; return .5+(mix(mix(a,b,f.x),mix(c,d,f.x),f.y)-.5)*.62; }
vec2 stand(vec2 p){ vec3 a=mott(p,58.), b=mott(p+31.,210.); return .5+(vec2(a.x*.5+b.y*.5,a.z*.55+b.z*.45)-.5)*1.9; }
vec3 autumn(float k){ vec3 c=mix(vec3(.190,.050,.028),vec3(.215,.098,.036),smoothstep(0.,.24,k)); c=mix(c,vec3(.225,.155,.056),smoothstep(.22,.46,k)); c=mix(c,vec3(.135,.128,.046),smoothstep(.46,.70,k)); return mix(c,vec3(.064,.086,.030),smoothstep(.70,.95,k)); }
// 철마다 다른 넓은잎나무의 색. k: 나무마다 다른 값. uSea: 봄, 여름, 가을, 겨울
vec3 decid(float k){ vec3 s=mix(vec3(.095,.165,.030),vec3(.215,.270,.058),k); s=mix(s,vec3(.52,.40,.40),step(.955,k)*.7); vec3 m=mix(vec3(.030,.068,.016),vec3(.072,.122,.028),k), a=autumn(k), w=mix(vec3(.115,.092,.074),vec3(.170,.140,.115),k); return s*uSea.x+m*uSea.y+a*uSea.z+w*uSea.w; }
vec3 decAvg(){ return vec3(.155,.215,.045)*uSea.x+vec3(.051,.095,.022)*uSea.y+vec3(.185,.118,.044)*uSea.z+vec3(.142,.116,.095)*uSea.w; }
vec3 pineC(float k){ return mix(vec3(.018,.040,.016),vec3(.046,.078,.026),k)*(1.-.12*uSea.w); }
vec3 litter(){ return vec3(.105,.095,.045)*uSea.x+vec3(.060,.062,.026)*uSea.y+vec3(.130,.084,.044)*uSea.z+vec3(.135,.100,.068)*uSea.w; }
`;
// bump: hg 높이, hs 세기. 무늬를 입히는 쪽이 바뀌어 높이가 뚝 끊기는 점(기울기가 터무니없이 큰 점)은 건너뛴다
export const patch = makePatch({ uniforms: U, head: HEAD, vhead: 'uniform float uT,uSnow; uniform vec4 uSea; uniform vec2 uTree;', wrap: ({ bump, ...o }) => ({ ...o, edit: s => s.replace('clamp(gl_FragColor.rgb,0.,8.)', 'finite(gl_FragColor.rgb)'), bump: bump ? `{ float hg=0., hs=1.; ${bump} vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition); vec2 lm=1.1*vec2(length(dpx),length(dpy)), dg=vec2(dFdx(hg),dFdy(hg)), dq=abs(dg)/lm, dh=hs*clamp(dg,-lm,lm)*smoothstep(2.2,1.2,max(dq.x,dq.y))*smoothstep(.04,.42,abs(dot(normal,normalize(vViewPosition)))); vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-gr*(gl_FrontFacing?1.:-1.)+1e-9*normal); }` : '' }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
export const NIGHTL = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.13,.22)*uNight*.38;';
