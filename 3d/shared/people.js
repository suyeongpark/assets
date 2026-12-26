import * as THREE from 'three';
import { rng } from './noise.js';
// 사람. 종류마다 몸을 한 번 만들고, 관절의 각도를 사람마다 넘겨 셰이더에서 굽힌다. 1 단위 = 1m, 앞은 +x, 오른손은 +z, 발밑이 y = 0
//   const P = new People(scene, std, [...누구], { ground, near });   화면마다 P.update(dt, camera.position)
//   누구: { kind, act, at: [x, y, z], face: 바라보는 방향(라디안. 0은 +x, 양수는 -z 쪽으로 돈다) }  또는  { kind, path: [[x, y, z], ...], speed, off: 길 가운데에서 비켜 걷는 거리, loop: 고리 길, s: 처음 자리 }
//   그 밖의 값: h 키[m], top, bottom, extra 옷 빛깔(선형 RGB), seat 앉는 자리의 높이, spear: true 창(수문장)
//   std는 페이지의 재질 함수 (옵션, patch 옵션) => MeshStandardMaterial. ground(x, z)를 주면 y 대신 쓴다
// P.list[i]의 at, face, act, path는 언제든 바꿔도 된다. 자세는 부드럽게 이어진다. 스스로 옮길 때는 at을 바꾸고 pace[m/s]에 걸음의 빠르기를 준다
export const KINDS = ['man', 'woman', 'dress', 'child', 'hiker', 'traveler', 'hanbokM', 'hanbokF', 'guard', 'monk'];
export const ACTS = ['stand', 'sit', 'photo', 'look', 'talk', 'lean', 'greet', 'bow', 'guard', 'kneel'];      // greet 합장하고 허리 숙이기, bow 엎드려 절하기, look 올려다보기, lean 난간에 기대기, kneel 꿇어앉기
const HIP = .90, KNEE = .48, ANK = .08, SHO = 1.385, ELB = 1.11, NECK = 1.47, TAU = Math.PI * 2;

// ── 몸 만들기. 조각마다 부위(움직임)와 감(빛깔)을 적는다
const P = { body: 0, legL: 1, legR: 2, armL: 3, armR: 4, head: 5, skirt: 6, root: 7, phone: 8, spear: 9 };
const M = { top: 0, bottom: 1, skin: 2, headM: 3, shoe: 4, extra: 5, hair: 6, black: 7, white: 8, gold: 9, jeogori: 10, chima: 11, robe: 12, kasa: 13, headF: 14, headB: 15, red: 16, headC: 17 };
class Body {
  constructor(q) { this.q = q; this.p = []; this.n = []; this.k = []; this.i = []; }
  add(pos, idx, part, mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const b = this.p.length / 3; this.p.push(...pos); this.n.push(...g.attributes.normal.array); for (let i = 0; i < pos.length / 3; i++) this.k.push(part, mat); for (const j of idx) this.i.push(b + j); return this; }
  // 고리를 쌓은 관. 고리 [y, 앞뒤 반지름, 옆 반지름, 앞뒤 자리, 옆 자리]. fold(각, y): 주름의 반지름 비율
  tube(R, part, mat, { seg = 14, fold, ends = 3 } = {}) {
    const s = Math.max(5, Math.round(seg * this.q)), pos = [], idx = [], n = R.length;
    for (const [y, a, b, x = 0, z = 0] of R) for (let i = 0; i < s; i++) { const t = i / s * TAU, f = fold && this.q > .8 ? fold(t, y) : 1; pos.push(x + a * f * Math.cos(t), y, z + b * f * Math.sin(t)); }
    const down = R[0][0] > R[n - 1][0], tri = (a, b, c) => down ? idx.push(a, b, c) : idx.push(a, c, b);
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < s; i++) { const a = j * s + i, b = j * s + (i + 1) % s; tri(a, b, a + s); tri(b, b + s, a + s); }
    for (const [bit, j] of [[1, 0], [2, n - 1]]) if (ends & bit) { const c = pos.length / 3; pos.push(R[j][3] || 0, R[j][0], R[j][4] || 0); for (let i = 0; i < s; i++) { const a = j * s + i, b = j * s + (i + 1) % s; j ? tri(a, b, c) : tri(b, a, c); } }
    return this.add(pos, idx, part, mat);
  }
  // 공을 눌러 만든 덩어리. f(d): 방향 -> 자리
  ball(f, part, mat, w = 16, h = 12) {
    w = Math.max(6, Math.round(w * this.q)); h = Math.max(4, Math.round(h * this.q)); const pos = [...f([0, 1, 0])], idx = [];
    for (let j = 1; j < h; j++) for (let i = 0; i < w; i++) { const a = j / h * Math.PI, t = i / w * TAU; pos.push(...f([Math.sin(a) * Math.cos(t), Math.cos(a), Math.sin(a) * Math.sin(t)])); }
    const e = pos.length / 3, at = (j, i) => 1 + (j - 1) * w + i % w; pos.push(...f([0, -1, 0]));
    for (let i = 0; i < w; i++) { idx.push(0, at(1, i + 1), at(1, i)); for (let j = 1; j < h - 1; j++) idx.push(at(j, i), at(j, i + 1), at(j + 1, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i)); idx.push(at(h - 1, i), at(h - 1, i + 1), e); }
    return this.add(pos, idx, part, mat);
  }
  blob(x, y, z, a, b, c, part, mat, w = 8, h = 6) { return this.ball(d => [x + a * d[0], y + b * d[1], z + c * d[2]], part, mat, w, h); }
  // 모서리를 둥글린 상자
  block(x0, x1, y0, y1, z0, z1, part, mat) { const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], r = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]; return this.ball(d => d.map((v, i) => c[i] + r[i] * Math.sign(v) * Math.min(1, Math.abs(v) ** .45 * 1.12)), part, mat, 16, 10); }
  done() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 2)); g.setIndex(this.i); return g; }
}
const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HC = [.012, 1.598, 0], HAIR = { 3: [-.42, .50, -.15, .72], 17: [-.42, .50, -.15, .72], 14: [-.95, .52, .10, .62] };      // 머리의 가운데, 머리카락의 아랫선(뒤, 이마, 옆에서 이마로 넘어가는 곳)
function head(b, mat, k = 1) {
  const H = HAIR[mat], up = y => NECK + (y - NECK) * k;
  b.ball(d => { const [x, y, z] = d, j = y < 0 ? y * y : 0, on = H ? ss(0, .16, y - mix(H[0], H[1], ss(H[2], H[3], x))) * .013 : 0; return [HC[0] + x * ((x > 0 ? .094 : .098) * (1 - .10 * j) + on) * k + .012 * j, up(HC[1] + y * (.122 + on)), z * (.076 * (1 - .30 * j) + on) * k]; }, P.head, mat, 22, 18);
  b.tube([[1.53, .046, .044, -.012], [1.47, .047, .046, -.012], [1.41, .056, .062, -.012]], P.head, M.skin, { ends: 0, seg: 10 });
  if (b.q < .8) return; b.tube([[1.618, .003, .004, .096], [1.596, .008, .007, .101], [1.578, .013, .012, .102], [1.569, .010, .011, .100], [1.565, .003, .004, .098]].map(([y, a, c, x]) => [up(y), a * k, c * k, HC[0] + (x - HC[0]) * k]), P.head, M.skin, { seg: 10 }); for (const s of [-1, 1]) b.blob(HC[0] - .004, up(1.592), s * .080 * k, .016, .027, .009, P.head, M.skin);
}
// 팔: 소매의 굵기 [어깨, 팔꿈치, 손목], 손
function arms(b, mat, w = [.050, .043, .034], { wide = 0, cuff = .85, bare = 0 } = {}) {
  for (const s of [-1, 1]) { const p = s < 0 ? P.armL : P.armR, z = y => s * (mix(.176, .214, Math.max(0, SHO - y) / .55) - .55 * Math.max(0, y - SHO)), r = [];
    for (const [y, a] of [[1.438, w[0] * .30], [1.430, w[0] * .62], [1.412, w[0] * .88], [SHO, w[0]], [1.28, mix(w[0], w[1], .45)], [1.17, w[1] * 1.03], [ELB, w[1]], [1.05, w[1] * .99], [.96, mix(w[1], w[2], .6)], [cuff, w[2]]]) { const v = wide * ss(1.3, .95, y); r.push([y - v * .25 * ss(1.0, cuff, y), a + v, a * .92 + v * .15, -v * .6, z(y)]); }
    if (bare) { b.tube(r.slice(0, 6), p, mat, { seg: 10 }); b.tube(r.slice(4).map(q => [q[0], q[1] * .82, q[2] * .82, q[3], q[4]]), p, M.skin, { seg: 10 }); } else b.tube(r, p, mat, { seg: 10 });
    b.blob(.006, .800, z(.8), .032, .062, .018, p, M.skin, 10, 8); if (b.q > .8) b.blob(.032, .822, z(.8) - s * .008, .012, .032, .012, p, M.skin); }
}
function legs(b, mat, { w = 1, shoe = M.shoe, puff = 0, boot = 0, bare = 0 } = {}) {
  for (const s of [-1, 1]) { const p = s < 0 ? P.legL : P.legR, z = s * .082, v = y => puff * ss(.95, .6, y) * ss(.10, .22, y), R = [[.95, .076, .066], [.84, .088, .078], [.70, .078, .074], [.56, .064, .062], [KNEE, .060, .058], [.40, .058, .056], [.28, .054, .052], [.16, .050, .048], [.085, .052, .049]].map(([y, a, c]) => [y, a * w + v(y), c * w + v(y) * .7, y < .5 ? -.008 : 0, z]);
    b.tube(bare ? R.map(q => [q[0], q[1] * .8, q[2] * .8, q[3], q[4]]) : R, p, bare ? M.skin : mat, { seg: 10 }); if (boot) b.tube([[.36, .062, .060, -.006, z], [.2, .061, .058, -.007, z], [.06, .065, .057, -.005, z]], p, shoe, { seg: 10 });
    b.ball(d => [.040 + .140 * d[0] * (1 - .12 * d[0] * (d[1] > 0)), Math.max(.004, .042 + d[1] * (d[0] > .1 ? .040 : .058)), z * 1.04 + .050 * d[2] * (1 - .15 * d[0])], p, shoe, 12, 8); }
}
const torso = (b, mat, w = 1, hem = .82, waist = 1) => b.tube([[1.475, .045, .050, -.012], [1.458, .056, .076, -.010], [1.438, .072, .118, -.006], [1.415, .086, .152 * w], [1.38, .100, .176 * w], [1.30, .114, .184 * w], [1.20, .114, .172 * w], [1.10, .104, .156 * w * waist], [1.02, .102, .154 * w * waist], [.93, .116, .174 * w], [hem, hem < .9 ? .126 : .098, (hem < .9 ? .186 : .146) * w]].filter((r, i, a) => r[0] > hem + .02 || i === a.length - 1), P.body, mat, { seg: 18 });
const pleats = (n, k) => (t, y) => 1 + k * Math.sin(t * n) * ss(1.2, .5, y);
const skirt = (b, mat, R, n = 16, k = .05) => b.tube(R, P.skirt, mat, { seg: 40, fold: pleats(n, k), ends: 0 });
const hat = (b, mat, brim, r, h, y = 1.665, lift = 0) => { b.tube([[y + h, r * .5, r * .5, -.004], [y + h - .006, r * .92, r * .92, -.004], [y, r * 1.04, r * 1.04, -.004]], P.head, mat, { seg: 20 }); b.tube([[y + .004, r * .98, r * .98, -.004], [y + .001 + lift, brim, brim, -.004], [y - .008 + lift, brim, brim, -.004], [y - .008, r * .98, r * .98, -.004]], P.head, mat, { seg: 28, ends: 0 }); };
const MAKE = {
  man(b) { torso(b, M.top); arms(b, M.top); legs(b, M.bottom); head(b, M.headM); },
  woman(b) { torso(b, M.top, .90, .80, .90); arms(b, M.top, [.046, .039, .031]); legs(b, M.bottom, { w: .92 }); head(b, M.headF); b.tube([[1.67, .050, .070, -.062], [1.58, .050, .084, -.074], [1.48, .042, .086, -.082], [1.38, .034, .080, -.100], [1.29, .016, .060, -.108]], P.head, M.hair, { seg: 12 }); },
  dress(b) { torso(b, M.top, .88, .96, .86); arms(b, M.top, [.046, .038, .030], { bare: 1 }); skirt(b, M.bottom, [[1.05, .106, .142], [.95, .124, .172], [.80, .150, .196], [.62, .190, .226], [.50, .212, .244]], 12, .04); legs(b, M.skin, { bare: 1 }); head(b, M.headF); b.blob(-.115, 1.66, 0, .042, .050, .042, P.head, M.hair, 10, 8); b.tube([[1.65, .020, .022, -.13], [1.52, .030, .034, -.142], [1.40, .012, .016, -.128]], P.head, M.hair, { seg: 8 }); },
  child(b) { torso(b, M.top, .92, .82); arms(b, M.top, [.054, .046, .038]); legs(b, M.bottom, { w: 1.02 }); head(b, M.headC, 1.30); b.block(-.215, -.105, 1.04, 1.36, -.125, .125, P.body, M.extra); },
  hiker(b) { torso(b, M.top, 1.02); arms(b, M.top, [.056, .047, .037]); legs(b, M.bottom, { boot: 1 }); head(b, M.headM); b.block(-.275, -.095, .98, 1.47, -.15, .15, P.body, M.extra); b.block(-.315, -.24, 1.02, 1.22, -.10, .10, P.body, M.extra); hat(b, M.extra, .165, .108, .085, 1.668, -.012); if (b.q > .8) for (const s of [-1, 1]) b.tube([[1.455, .012, .022, -.06, s * .115], [1.44, .014, .022, .05, s * .118], [1.36, .012, .022, .102, s * .122], [1.22, .012, .020, .118, s * .125], [1.08, .010, .018, .08, s * .150]], P.body, M.black, { seg: 6 }); },
  traveler(b) { MAKE.man(b); b.block(-.55, -.31, .06, .66, .10, .50, P.root, M.extra); for (const z of [.17, .43]) for (const x of [-.52, -.34]) b.blob(x, .035, z, .035, .035, .018, P.root, M.black); for (const z of [.24, .36]) b.tube([[.98, .008, .008, -.30, z], [.64, .008, .008, -.36, z]], P.root, M.black, { seg: 5 }); b.tube([[.995, .014, .075, -.297, .30], [.97, .014, .075, -.301, .30]], P.root, M.black, { seg: 8 }); },
  hanbokM(b) { torso(b, M.jeogori, 1.04, .98); skirt(b, M.jeogori, [[1.06, .108, .162], [.92, .128, .186], [.70, .160, .214], [.45, .192, .238], [.30, .206, .248]], 9, .025); arms(b, M.jeogori, [.060, .056, .050], { wide: .035 }); legs(b, M.white, { puff: .03, shoe: M.black }); head(b, M.headM); hat(b, M.black, .235, .083, .135, 1.668); b.blob(-.01, 1.735, 0, .038, .04, .038, P.head, M.hair); },
  hanbokF(b) { torso(b, M.jeogori, .90, 1.165); skirt(b, M.chima, [[1.26, .098, .132], [1.175, .112, .152], [1.10, .142, .178], [1.0, .184, .218], [.75, .246, .272], [.45, .296, .312], [.20, .326, .338], [.035, .336, .346]], 20, .045); arms(b, M.jeogori, [.050, .050, .040], { wide: .045 }); legs(b, M.white, { shoe: M.white }); head(b, M.headF); b.blob(-.100, 1.525, 0, .036, .042, .052, P.head, M.hair, 10, 8); b.tube([[1.542, .007, .100, -.105], [1.528, .007, .100, -.105]], P.head, M.gold, { seg: 6 }); },
  guard(b) { torso(b, M.robe, 1.06, .96); skirt(b, M.robe, [[1.05, .112, .166], [.94, .130, .186], [.72, .186, .232], [.45, .226, .262], [.24, .246, .276]], 22, .05); b.tube([[1.055, .124, .178], [.985, .130, .186]], P.body, M.black, { seg: 18 }); b.blob(.126, 1.02, 0, .014, .030, .034, P.body, M.gold); arms(b, M.robe, [.064, .062, .056], { wide: .045 }); legs(b, M.white, { boot: 1, shoe: M.black }); head(b, M.headM); hat(b, M.black, .205, .092, .105, 1.655, .014); b.tube([[1.80, .012, .012, -.004], [1.765, .020, .020, -.004], [1.755, .010, .010, -.004]], P.head, M.gold, { seg: 8 }); b.blob(-.075, 1.715, 0, .070, .022, .030, P.head, M.red);
    b.tube([[1.10, .012, .017, .20, -.225], [.92, .013, .020, .05, -.232], [.62, .013, .020, -.22, -.242], [.42, .010, .016, -.42, -.248]], P.body, M.black, { seg: 6 }); b.tube([[1.0, .024, .026, .118, -.229], [.985, .024, .026, .105, -.229]], P.body, M.gold, { seg: 8 });
    b.tube([[2.05, .014, .014, .405, .305], [0, .015, .015, .405, .305]], P.spear, M.red, { seg: 6 }); b.tube([[2.36, .002, .002, .405, .305], [2.18, .006, .028, .405, .305], [2.05, .010, .012, .405, .305]], P.spear, M.gold, { seg: 6 }); b.blob(.405, 2.02, .305, .035, .055, .035, P.spear, M.red); },
  monk(b) { torso(b, M.kasa, 1.03, .98); skirt(b, M.kasa, [[1.06, .110, .162], [.92, .134, .190], [.70, .170, .220], [.42, .202, .244], [.16, .220, .256]], 10, .03); arms(b, M.top, [.060, .058, .052], { wide: .085, cuff: .86 }); legs(b, M.top, { puff: .02, shoe: M.white }); head(b, M.headB); }
};
const build = (kind, q) => { const b = new Body(q); MAKE[kind](b); if (q > .8) b.block(.030, .042, .735, .885, .180, .256, P.phone, M.black); return b.done(); };

// ── 셰이더. aJ: 엉덩이 좌우, 무릎 좌우 | aA: 어깨 좌우, 팔꿈치 좌우 | aB: 허리, 고개 숙임, 고개 돌림, 팔 벌림 | aG: 땅의 높이, 손에 든 것(1 전화기, 2 창), 두 손 모음, 머리카락의 밝기
const VERT = `attribute vec2 aK; attribute vec4 aJ,aA,aB,aG,aTop,aBot,aExt; varying vec3 vRest,vTop,vBot,vExt; varying vec4 vTone; varying float vMat;
mat2 pr(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
void turnXY(inout vec3 p, inout vec3 n, float y, float a){ mat2 m=pr(a); p.y-=y; p.xy=m*p.xy; p.y+=y; n.xy=m*n.xy; }
void bend(inout vec3 p, inout vec3 n){ float k=aK.x, y=p.y; vRest=p; vMat=aK.y; vTop=aTop.rgb; vBot=aBot.rgb; vExt=aExt.rgb; vTone=vec4(aTop.w,aBot.w,aExt.w,step(2.5,k)*step(k,4.5));
  if(k>6.5&&k<7.5) return; if(k>8.5){ if(aG.y<1.5) p=vec3(0.); return; } if(k>7.5&&abs(aG.y-1.)>.5){ p=vec3(0.); return; }
  bool leg=k>.5&&k<2.5, skt=k>5.5&&k<6.5;
  if(leg||skt){ float t=leg?step(1.5,k):smoothstep(-.12,.12,p.z), h=mix(aJ.x,aJ.y,t), b=mix(aJ.z,aJ.w,t);
    if(skt){ float m=(aJ.x+aJ.y)*.5, still=smoothstep(.9,1.3,m); h=mix(m+(h-m)*.45,h,still); b*=mix(.25,1.,smoothstep(.9,1.4,b)); }
    else turnXY(p,n,.08,-(h-b)*.85*smoothstep(.13,.07,y)*(1.-smoothstep(1.7,2.2,b)));
    turnXY(p,n,.48,-b*smoothstep(.55,.41,y)); turnXY(p,n,.90,h*smoothstep(.98,.82,y)); if(skt) p.y=max(p.y,aG.x+.012+.02*fract(vRest.z*7.)); }
  if((k>2.5&&k<4.5)||k>7.5){ float r=step(3.5,k), s=r*2.-1., z0=s*.186, w=smoothstep(1.17,1.05,y); p.z-=z0; turnXY(p,n,1.11,mix(aA.z,aA.w,r)*w); { mat2 m=pr(-s*aG.z*w); p.xz=m*p.xz; n.xz=m*n.xz; }
    turnXY(p,n,1.385,mix(aA.x,aA.y,r)*smoothstep(1.46,1.34,y)); { mat2 m=pr(-s*aB.w*smoothstep(1.46,1.34,y)); p.y-=1.385; p.zy=m*p.zy; p.y+=1.385; n.zy=m*n.zy; } p.z+=z0; }
  if(k>4.5&&k<5.5){ float w=smoothstep(1.43,1.53,y); if(y<1.45&&vMat>5.5&&vMat<6.5) w=.55; mat2 m=pr(-aB.z*w); p.xz=m*p.xz; n.xz=m*n.xz; turnXY(p,n,1.47,-aB.y*w); }
  if(!leg) turnXY(p,n,.93,-aB.x*(k<.5||skt?smoothstep(.86,1.16,y):1.)); }`;
const FRAG = `varying vec3 vRest,vTop,vBot,vExt; varying vec4 vTone; varying float vMat;
float ln(float d, float w){ float f=fwidth(d); return 1.-smoothstep(w,w+max(f,.0015),abs(d)); }
vec3 dressed(){ vec3 r=vRest; float m=floor(vMat+.5), ang=atan(r.z,r.x), front=step(0.,r.x), near=1.-smoothstep(.004,.02,fwidth(r.y)); vec3 skin=mix(vec3(.72,.48,.36),vec3(.50,.31,.21),vTone.x), hair=mix(vec3(.012,.010,.009),vec3(.30,.29,.28),vTone.y), c=vTop;
  if(m==0.){ c=vTop*mix(1.,.72,ln(r.z,.004)*front*step(r.y,1.44)*step(abs(r.z),.05)); c*=mix(1.,.80,ln(r.y-.86,.012)); c=mix(c,vTop*.6,smoothstep(1.440,1.455,r.y)); }
  else if(m==1.) c=vBot*(1.-.18*ln(abs(r.z)-.082,.002)*front);
  else if(m==2.) c=skin;
  else if(m==3.||m==14.||m==15.||m==17.){ if(m==17.){ r.y=1.47+(r.y-1.47)/1.3; r.x=.012+(r.x-.012)/1.3; r.z/=1.3; m=3.; } vec3 d=normalize((r-vec3(.012,1.598,0.))/vec3(.095,.122,.077)); vec4 H=m==3.?vec4(-.42,.50,-.15,.72):vec4(-.95,.52,.10,.62); float e=d.y-mix(H.x,H.y,smoothstep(H.z,H.w,d.x))+.016*sin(d.z*31.)*step(.4,d.x), z=abs(d.z), f=step(.35,d.x)*near; c=skin; c=mix(c,vec3(.55,.24,.18),.25*exp(-40.*(pow(z-.48,2.)+pow(d.y+.22,2.)))*f);
    c=mix(c,vec3(.75,.72,.68),(1.-smoothstep(.8,1.2,length(vec2((z-.40)/.135,(d.y-.02)/.055))))*f); c=mix(c,vec3(.02,.014,.01),(1.-smoothstep(.75,1.15,length(vec2((z-.40)/.062,(d.y-.02)/.060))))*f); c=mix(c,hair,(1.-smoothstep(.6,1.2,length(vec2((z-.40)/.17,(d.y-.215+.05*z)/.026))))*f*.8); c=mix(c,vec3(.020,.012,.010),(1.-smoothstep(.5,1.2,length(vec2((z-.40)/.150,(d.y-.075)/.018))))*f*.9);
    c=mix(c,vec3(.42,.13,.11),(1.-smoothstep(.7,1.2,length(vec2(d.z/.21,(d.y+.47-.45*d.z*d.z)/.036))))*f); if(m<15.) c=mix(c,hair,smoothstep(-.01,.03,e)); else c=mix(c,skin*.82,smoothstep(.0,.35,d.y-.35*d.x)); }
  else if(m==4.) c=mix(mix(vExt*.5+.02,vec3(.035,.024,.018),vTone.z),mix(vec3(.55),vec3(.05),vTone.z),step(r.y,.016));
  else if(m==5.) c=vExt*(1.-.35*ln(r.y-1.22,.004)); else if(m==6.) c=hair; else if(m==7.) c=vec3(.014); else if(m==8.) c=vec3(.66,.64,.59); else if(m==9.) c=vec3(.55,.38,.12); else if(m==16.) c=vec3(.40,.03,.02);
  else if(m==10.){ float u=(1.455-r.y)*.62-.062, a=r.z-u, b=-r.z-u, on=front*(1.-vTone.w)*step(abs(r.z),.125); c=mix(c,vExt,(1.-smoothstep(.013,.016,abs(b)))*on*step(r.z,0.)*step(1.36,r.y)); c=mix(c,vExt,(1.-smoothstep(.013,.016,abs(a)))*on*step(1.17,r.y)); c=mix(c,vec3(.75,.73,.68),(1.-smoothstep(.005,.007,abs(a+.010)))*on*step(1.27,r.y));
    float g=r.z-.045; c=mix(c,vExt,max(1.-smoothstep(.010,.013,abs(g+(1.24-r.y)*.10)),1.-smoothstep(.010,.013,abs(g-.032-(1.24-r.y)*.05)))*front*(1.-vTone.w)*step(r.y,1.245)*step(1.0,r.y)); c*=1.-.12*ln(r.y-1.0,.004)*(1.-vTone.w); if(vTone.w>.5) c=mix(c,vec3(.72,.70,.66),step(r.y,.885)); }
  else if(m==11.){ c=vBot*(.86+.14*sin(ang*20.)); c=mix(c,vec3(.55,.40,.12),.55*ln(r.y-.115,.018)*near); c=mix(c,vec3(.72,.70,.66),step(1.235,r.y)); }
  else if(m==12.){ c=vTop*(1.-.16*(.5-.5*sin(ang*22.))*smoothstep(1.,.8,r.y)*(1.-vTone.w)); float u=(1.455-r.y)*.62-.062, a=r.z-u, b=-r.z-u, on=front*(1.-vTone.w)*step(abs(r.z),.125); c=mix(c,vec3(.72,.70,.66),max((1.-smoothstep(.008,.011,abs(b)))*step(r.z,0.)*step(1.36,r.y),(1.-smoothstep(.008,.011,abs(a)))*step(1.07,r.y))*on); if(vTone.w>.5) c=mix(c,vExt,step(r.y,.91)); }
  else if(m==13.){ float v=r.y-1.16-r.z*1.05*sign(r.x+.0001); c=mix(vTop,vExt,smoothstep(-.004,.004,-v)*step(.40,r.y)); c*=1.-.35*(ln(v,.006)+ln(fract(r.y*5.)-.5,.03)*step(v,0.)*step(.40,r.y))*near; }
  return c*(1.-.35*smoothstep(1.0,.80,r.y)*step(abs(m-1.),.5)*step(abs(r.z),.03)); }`;
function dress(m, depth) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (s, r) => {
    old?.call(m, s, r); const put = (k, a, b) => { s[k] = s[k].replace(a, () => b); };
    put('vertexShader', 'void main() {', VERT + '\nvoid main() {\nvec3 gP=position, gN=normal; bend(gP,gN);'); if (!depth) put('vertexShader', '#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=gN;'); put('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\ntransformed=gP;');
    if (!depth) { put('fragmentShader', 'void main() {', FRAG + '\nvoid main() {'); put('fragmentShader', '#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=dressed();'); }
  }; m.customProgramCacheKey = () => 'people' + (key ? key() : ''); return m;
}

// ── 자세. 관절 14개: 엉덩이 좌우, 무릎 좌우, 어깨 좌우, 팔꿈치 좌우, 허리, 고개 숙임, 고개 돌림, 팔 벌림, 두 손 모음, 몸을 앞뒤로 옮길 거리
const REST = () => [.02, -.02, .03, .03, .02, .02, .16, .16, 0, .04, 0, .06, 0, 0], KNEEL = [1.40, 1.40, 2.86, 2.86, .22, .22, .82, .82, .05, .12, 0, .02, .35, 0], UP = [.02, .02, 1.50, 1.50, .36, .36, 2.05, 2.05, .05, .1, 0, -.02, .82, 0], PRAY = [0, 0, .03, .03, .34, .34, 2.10, 2.10, 0, .10, 0, -.02, .82, 0], DOWN = [1.62, 1.62, 2.86, 2.86, 2.35, 2.35, .45, .45, 1.22, .10, 0, .04, .25, 0];
const seq = (t, K) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, A] = K[i], [b, B] = K[i + 1], u = ss(a, b, t); return A.map((v, j) => mix(v, B[j], u)); };
const BOW = [[0, PRAY], [1.2, PRAY], [2.6, UP], [3.6, KNEEL], [5.2, DOWN], [6.8, DOWN], [8.2, KNEEL], [9.4, UP], [11, PRAY], [14, PRAY]];
function posture(p, t) {
  const e = p.seed, J = REST(), w = Math.sin(t * .45 + e * 40), g = ss(.2, .9, Math.sin(t * .23 + e * 17)) - ss(.2, .9, Math.sin(t * .19 + e * 31));
  J[10] = g * .55; J[8] += Math.sin(t * 1.5 + e * 9) * .006;
  switch (p.act) {
    case 'sit': { const up = Math.max(0, (p.seat ?? .42) - .42), b = 1.5 - up * .6; return [1.48, 1.44, b, b - .08, .52, .48, .78, .84, .03 + .02 * w, .12, g * .5, .02, .30, 0]; }
    case 'photo': J[4] = 1.12; J[5] = 1.18; J[6] = 1.02; J[7] = .96; J[12] = .42; J[9] = -.02 + .04 * w; J[10] = 0; J[11] = -.02; break;
    case 'look': J[9] = -.42 + .08 * w; J[8] = -.08; J[10] = g * .3; if (e > .6) { J[5] = 2.25; J[7] = 1.75; J[11] = .02; J[12] = .5; } break;
    case 'talk': { const a = ss(-.2, .6, Math.sin(t * .7 + e * 30)); J[4] = .25 * a; J[6] = .35 + 1.1 * a + .22 * a * Math.sin(t * 3.4 + e * 9); J[7] = .3 + .3 * (1 - a); J[9] = .05 * Math.sin(t * 2.1 + e * 5); J[10] = .22 * Math.sin(t * .5 + e * 8); break; }
    case 'lean': J[8] = .30; J[4] = J[5] = .82; J[6] = J[7] = .72; J[12] = .5; J[0] = J[1] = -.06; J[9] = -.18 + .06 * w; break;
    case 'greet': { const a = ss(0, 1, Math.sin(t * .8 + e * 12) * 1.6 - .4); return PRAY.map((v, j) => j === 8 ? .72 * a : j === 9 ? .1 + .25 * a : v); }
    case 'bow': return seq((t * .9 + e * 14) % 14, BOW);
    case 'kneel': return KNEEL.map((v, j) => j === 8 ? v + .02 * w : v);
    case 'guard': J[9] = .02; J[10] = 0; if (p.spear) { J[5] = .42; J[7] = .95; J[11] = .16; } else { J[4] = J[5] = .30; J[6] = J[7] = 1.25; J[12] = .72; J[11] = 0; } break;
  }
  if (!p.act || p.act === 'stand' || p.act === 'talk') { J[0] = .05 * w; J[1] = -.05 * w; J[3] = .05 + .05 * Math.max(0, w); J[2] = .05 + .05 * Math.max(0, -w); } return J;
}
function stride(p, f, v) {
  const A = .43 * Math.min(1.25, .35 + v / 1.9), k = f => .07 + .92 * A / .43 * Math.max(0, Math.cos(f + .45)) ** 1.6, s = Math.sin(f), J = [A * s, -A * s, k(f), k(f + Math.PI), -A * .85 * s, A * .85 * s, .22 + .16 * Math.max(0, -s), .22 + .16 * Math.max(0, s), .04, .03, 0, .05, 0, 0];
  if (p.kind === 'traveler') { J[5] = -.44; J[7] = .10; J[11] = .10; } if (p.kind === 'guard') { J[4] *= .5; J[5] = p.spear ? .42 : J[5] * .5; if (p.spear) J[7] = .95; } if (p.kind === 'hanbokF') { for (let i = 0; i < 4; i++) J[i] *= .7; J[4] = J[5] = .28; J[6] = J[7] = 1.15; J[12] = .6; } if (p.kind === 'monk') { J[4] = J[5] = .30; J[6] = J[7] = 1.35; J[12] = .7; } return J;
}
// 발이나 무릎이 땅에 닿도록 몸을 내릴 높이
const drop = J => { let m = 9; for (const i of [0, 1]) { const h = J[i], b = J[i + 2], y = HIP - (HIP - KNEE) * Math.cos(h); m = Math.min(m, y - .055, y - (KNEE - ANK) * Math.cos(h - b) - mix(ANK, .045, ss(1.7, 2.2, b))); } return m; };

// ── 옷 빛깔(선형 RGB)
const TOP = [[.62, .60, .56], [.03, .04, .09], [.10, .10, .11], [.40, .05, .04], [.05, .14, .30], [.30, .33, .36], [.48, .34, .16], [.06, .17, .12], [.55, .42, .38], [.02, .02, .025], [.30, .12, .20], [.16, .28, .40]], BOTTOM = [[.03, .05, .11], [.02, .02, .025], [.07, .10, .17], [.20, .17, .13], [.10, .10, .11], [.34, .30, .24]];
const JEO = [[.72, .70, .64], [.60, .30, .34], [.62, .52, .20], [.24, .42, .36], [.40, .48, .62], [.66, .56, .50]], CHI = [[.42, .04, .08], [.05, .10, .30], [.30, .09, .26], [.06, .24, .20], [.55, .24, .28], [.24, .30, .50]], OUT = [[.55, .10, .03], [.04, .18, .32], [.36, .40, .06], [.30, .03, .08], [.05, .22, .12], [.06, .06, .07]];
const pick = (a, r) => a[Math.floor(r() * a.length)];
function clothe(p, r) {
  const k = p.kind, H = { man: 1.74, woman: 1.62, dress: 1.62, child: 1.18, hiker: 1.70, traveler: 1.72, hanbokM: 1.73, hanbokF: 1.62, guard: 1.76, monk: 1.70 }[k]; p.h ??= H * (.95 + .10 * r()); p.tone = [r() * .7, ['child', 'guard'].includes(k) ? 0 : r() < .16 ? .4 + .6 * r() : r() * .06];
  p.top ??= k === 'monk' ? [.20, .21, .22] : k === 'guard' ? pick([[.34, .03, .03], [.04, .09, .30]], r) : k.startsWith('hanbok') ? pick(JEO, r) : k === 'hiker' ? pick(OUT, r) : pick(TOP, r);
  p.bottom ??= k === 'hanbokF' || k === 'dress' ? pick(CHI, r) : pick(BOTTOM, r); p.extra ??= k === 'monk' ? [.26, .09, .04] : k === 'guard' ? [.50, .36, .10] : k === 'hanbokM' ? [.05, .07, .16] : k === 'hanbokF' ? pick(CHI, r) : k === 'man' || k === 'woman' || k === 'dress' ? pick([[.03, .03, .03], [.55, .53, .50], [.12, .07, .04]], r) : pick(OUT, r);
}
// 거리의 사람을 n명 고른다. mix: { 종류: 비율 }
export const crowd = (n, mixd = { man: 4, woman: 4, dress: 1, child: 1 }, seed = 7) => { const r = rng(seed), E = Object.entries(mixd), T = E.reduce((a, e) => a + e[1], 0); return Array.from({ length: n }, () => { let x = r() * T; for (const [k, v] of E) if ((x -= v) <= 0) return { kind: k }; return { kind: E[0][0] }; }); };

const PLAIN = new Set(['man', 'woman', 'dress']), NAMES = { aJ: 4, aA: 4, aB: 4, aG: 4, aTop: 4, aBot: 4, aExt: 4 }, O = new THREE.Object3D(), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
export class People {
  // near: 이보다 멀면 성긴 모양으로 그린다[m]   far: 이보다 멀면 그리지 않는다   keep: 카메라에 이만큼 가까운 사람은 숨긴다   cast: 그림자 지도에 그린다   blob: 발밑 어둠의 세기   max: 나중에 더할 사람까지 한 종류의 자리 수
  constructor(scene, std, list, { ground, near = 28, far = 1500, keep = .8, cast = true, blob = .5, seed = 3, max = 0 } = {}) {
    Object.assign(this, { ground, near, far, keep, list, seed, t: 0, share: 1, r: rng(seed) }); this.root = new THREE.Group(); scene.add(this.root);
    const mat = dress(std({ roughness: .86 }, {})), deep = dress(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), true); this.sets = {}; for (const p of list) this.enter(p);
    for (const k of new Set(list.map(p => p.kind))) { const n = Math.max(max, list.filter(p => p.kind === k).length); this.sets[k] = [1, .5].map(q => { const g = build(k, q); for (const a in NAMES) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = deep; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.count = 0; this.root.add(m); return m; }); }
    if (blob) { const n = Math.max(1, Object.values(this.sets).reduce((a, s) => a + s[0].instanceMatrix.count, 0)); this.spot = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; void main(){ float r=length(v); gl_FragColor=vec4(0.,0.,0.,${blob.toFixed(2)}*pow(max(0.,1.-r),1.4)); }` }), n); this.spot.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.spot.frustumCulled = false; this.root.add(this.spot); }
    this.update(0, new THREE.Vector3(1e6, 0, 0)); this.update(0);
  }
  enter(p) {      // 새로 온 사람의 빠진 값을 채운다
    const r = this.r; p.kind ??= 'man'; p.seed = r(); clothe(p, r); p.f = r() * TAU; p.at = p.at ? [...p.at] : [0, 0, 0]; p.face ??= 0; p.dir = p.speed < 0 || (!p.loop && p.speed === undefined && r() < .5) ? -1 : 1; p.speed = Math.abs(p.speed ?? .95 + .45 * r()) * (p.kind === 'child' ? .85 : 1); p.first = true; if (p.path) this.route(p); return p;
  }
  route(p) { const A = p.path = p.loop && p.path[0] !== p.path[p.path.length - 1] ? [...p.path, p.path[0]] : p.path; p.cum = [0]; for (let i = 1; i < A.length; i++) p.cum.push(p.cum[i - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][2] - A[i - 1][2])); p.long = p.cum[p.cum.length - 1] || 1e-3; p.s ??= this.r() * p.long; p.way = p.path; p.off ??= .3 + .5 * this.r(); }
  walk(p, dt) {
    if (p.way !== p.path) { p.s = 0; p.dir = 1; this.route(p); } p.s += p.speed * p.dir * dt; if (p.loop) p.s = (p.s % p.long + p.long) % p.long; else if (p.s > p.long) { p.s = p.long; p.dir = -1; if (p.once) { p.path = null; p.done?.(p); return 0; } } else if (p.s < 0) { p.s = 0; p.dir = 1; }
    let i = 0; while (i < p.cum.length - 2 && p.s > p.cum[i + 1]) i++; const a = p.path[i], b = p.path[i + 1], L = p.cum[i + 1] - p.cum[i] || 1, u = (p.s - p.cum[i]) / L, dx = (b[0] - a[0]) / L * p.dir, dz = (b[2] - a[2]) / L * p.dir, off = p.off, first = p.first, x = mix(a[0], b[0], u) - dz * off, z = mix(a[2], b[2], u) + dx * off, k = first ? 1 : Math.min(1, dt * 4);
    p.at[0] = mix(p.at[0], x, k); p.at[2] = mix(p.at[2], z, k); p.at[1] = mix(a[1], b[1], u); p.face = turn(p.face, Math.atan2(-dz, dx), first ? 1 : dt * 5); return p.speed;
  }
  update(dt, eye) {
    this.t += dt; for (const k in this.sets) for (const m of this.sets[k]) m.count = 0; let ns = 0; this.busy = 0;
    this.list.forEach((p, i) => {
      if (p.hide || (i * .618) % 1 >= this.share) return; const v = p.path ? this.walk(p, dt) : p.pace || 0, [x, , z] = p.at, y = this.ground ? this.ground(x, z) ?? p.at[1] : p.at[1], d = eye ? Math.hypot(x - eye.x, y + 1.2 - eye.y, z - eye.z) : 0; if (d > this.far || (eye && d < this.keep)) return;
      const s = p.h / 1.72; if (v > .05) p.f = (p.f + v * dt / (1.36 * s * Math.min(1.2, .45 + v / 2.2)) * TAU) % TAU; const J = v > .05 ? stride(p, p.f, v) : posture(p, this.t), q = p.J && !p.first ? p.J : J.slice(), k = v > .05 && p.amp ? Math.min(1, dt * 14) : Math.min(1, dt * 6); p.amp = v > .05; for (let j = 0; j < 14; j++) q[j] += (J[j] - q[j]) * k; p.J = q; p.first = false;
      const set = this.sets[p.kind]; if (!set) return; const m = set[d > this.near ? 1 : 0], n = m.count; if (n >= m.instanceMatrix.count) return; m.count++; const g = drop(q), sit = p.act === 'sit' && !v && p.seat !== undefined ? p.seat - (HIP - .085 - g) * s : 0, kn = ss(1.2, 2.2, Math.min(q[2], q[3])) * -.42 * Math.sin(q[0]);
      O.position.set(x + Math.cos(p.face) * kn * s, y - g * s + sit, z - Math.sin(p.face) * kn * s); O.rotation.set(0, p.face, 0); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(n, O.matrix);
      const A = m.geometry.attributes; A.aJ.setXYZW(n, q[0], q[1], q[2], q[3]); A.aA.setXYZW(n, q[4], q[5], q[6], q[7]); A.aB.setXYZW(n, q[8], q[9], q[10], q[11]); A.aG.setXYZW(n, g - sit / s, p.spear ? 2 : p.act === 'photo' && !v ? 1 : 0, q[12], 0); A.aTop.setXYZW(n, ...p.top, p.tone[0]); A.aBot.setXYZW(n, ...p.bottom, p.tone[1]); A.aExt.setXYZW(n, ...p.extra, PLAIN.has(p.kind) ? 0 : 1);
      if (this.spot && d < this.near * 4) { O.position.set(x, y + .012, z); O.scale.set(.95 * s, 1, .80 * s); O.updateMatrix(); this.spot.setMatrixAt(ns++, O.matrix); }
    });
    for (const k in this.sets) for (const m of this.sets[k]) { m.visible = m.count > 0; if (!m.count) continue; m.instanceMatrix.needsUpdate = true; for (const a in NAMES) m.geometry.attributes[a].needsUpdate = true; } if (this.spot) { this.spot.count = ns; this.spot.visible = ns > 0; this.spot.instanceMatrix.needsUpdate = true; }
  }
}
