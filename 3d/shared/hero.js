import * as THREE from 'three';
import { rng } from './noise.js';
// 주인공 동물의 모양과 몸짓. 가까이서 보므로 배경용인 animals.js보다 자세하다. character.js가 만들고 움직인다. 1 단위 = 1m, 앞은 +x
//   const body = new Kestrel(std, { emit });  for (const _ of body.build()) …;  scene.add(body.root)      build()는 조금씩 만드는 생성기다. 다 돌려야 쓸 수 있다
//   화면마다 body.pose(dt, 상태)   상태는 character.js가 만든다
//   std: 페이지의 재질 함수 (옵션, patch 옵션) => 재질   emit: 밤에도 어렴풋이 보이게 더할 빛의 코드(페이지의 것)
// 새 동물은 { build, root, pose, eye(위치), KIND(움직임과 크기) }를 갖추면 된다
const TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), step01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (a, b, dt, s) => a + (b - a) * (1 - Math.exp(-dt / s)), mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ── 살: 굵기가 변하는 둥근 막대를 매끈하게 이어 붙인 거리 함수를 그물로 뜬다. 막대마다 뼈가 있어 이은 곳의 뼈 가중치도 저절로 나온다
//   막대: [뼈, [x, y, z], [x, y, z], 굵기, 굵기, 옆으로 넓은 정도, 앞뒤로 넓은 정도]   cuts: 파낼 공 [x, y, z, 반지름] 또는 막대 { a, b, r, s, w: 앞뒤로 얇은 정도 }   h: 그물눈, k: 잇는 부드러움, kw: 뼈 가중치의 부드러움
const field = (B, k, cuts = []) => {
  const n = B.length, P = new Float64Array(n * 11); B.forEach(([, a, b, r, s, w = 1, l = 1], i) => P.set([...a, (b[0] - a[0]) / l, b[1] - a[1], (b[2] - a[2]) / w, r, s - r, w, 0, l], i * 11)); for (let i = 0; i < n; i++) { const o = i * 11; P[o + 9] = 1 / Math.max(1e-12, P[o + 3] ** 2 + P[o + 4] ** 2 + P[o + 5] ** 2); }
  const D = new Float64Array(n), f = (x, y, z) => {
    let m = 1e9; for (let i = 0, o = 0; i < n; i++, o += 11) { const w = P[o + 8], e = P[o + 10], u = (x - P[o]) / e, v = y - P[o + 1], q = (z - P[o + 2]) / w; let t = (u * P[o + 3] + v * P[o + 4] + q * P[o + 5]) * P[o + 9]; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = u - P[o + 3] * t, b = v - P[o + 4] * t, c = q - P[o + 5] * t, d = (Math.sqrt(a * a + b * b + c * c) - P[o + 6] - P[o + 7] * t) * Math.min(1, w, e); D[i] = d; if (d < m) m = d; }
    let s = 0; for (let i = 0; i < n; i++) { const e = (D[i] - m) / k; if (e < 9) s += Math.exp(-e); } let d = m - k * Math.log(s);
    for (const c of cuts) { let e; if (c.a) { const { a, b, r, s, w } = c, u = (x - a[0]) / w, p = (b[0] - a[0]) / w, q = b[1] - a[1], g = b[2] - a[2], t = clamp((u * p + (y - a[1]) * q + (z - a[2]) * g) / (p * p + q * q + g * g), 0, 1); e = mix(r, s, t) - Math.hypot(u - p * t, y - a[1] - q * t, z - a[2] - g * t); e *= e > 0 ? w : 1; } else e = c[3] - Math.hypot(x - c[0], y - c[1], z - c[2]); const h = clamp(.5 + .5 * (e - d) / .003, 0, 1); d = mix(d, e, h) + .003 * h * (1 - h); } return d;
  }; f.D = D; return f;
};
function* flesh(B, { h, k, kw = k * 2.2, cuts }) {
  const f = field(B, k, cuts), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const [, a, b, r, s, w = 1] of B) for (const p of [a, b]) for (let i = 0; i < 3; i++) { const q = Math.max(r, s) * (i === 2 ? Math.max(1, w) : 1) + k * 2 + h * 2; lo[i] = Math.min(lo[i], p[i] - q); hi[i] = Math.max(hi[i], p[i] + q); }
  const N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h / 4) * 4 + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz).fill(9), at = (i, j, l) => (l * ny + j) * nx + i, far = h * 4 * .87 + k * 2.5;
  // 네 칸씩 묶어 겉에서 먼 곳은 건너뛴다
  for (let l = 0; l < nz; l += 4) { for (let j = 0; j < ny; j += 4) for (let i = 0; i < nx; i += 4) { const d = f(lo[0] + (i + 2) * h, lo[1] + (j + 2) * h, lo[2] + (l + 2) * h); for (let c = l; c < Math.min(nz, l + 4); c++) for (let b = j; b < Math.min(ny, j + 4); b++) for (let a = i; a < Math.min(nx, i + 4); a++) F[at(a, b, c)] = Math.abs(d) > far ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h); } yield; }
  const id = new Int32Array(nx * ny * nz).fill(-1), p = [], I = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float32Array(8);
  for (let l = 0; l < nz - 1; l++) { if (l % 6 === 5) yield; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { c[q] = F[at(i + (q & 1), j + (q >> 1 & 1), l + (q >> 2))]; if (c[q] < 0) m |= 1 << q; } if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, s = 0; for (const [a, b] of E) if ((m >> a & 1) !== (m >> b & 1)) { const t = c[a] / (c[a] - c[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); s++; } id[at(i, j, l)] = p.length / 3; p.push(lo[0] + (i + x / s) * h, lo[1] + (j + y / s) * h, lo[2] + (l + z / s) * h);
  } } yield;
  const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; flip ? I.push(a, d, b, a, e, d) : I.push(a, b, d, a, d, e); };
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = F[at(i, j, l)] < 0; if (s !== F[at(i + 1, j, l)] < 0) quad(id[at(i, j - 1, l - 1)], id[at(i, j, l - 1)], id[at(i, j, l)], id[at(i, j - 1, l)], !s); if (s !== F[at(i, j + 1, l)] < 0) quad(id[at(i - 1, j, l - 1)], id[at(i - 1, j, l)], id[at(i, j, l)], id[at(i, j, l - 1)], !s); if (s !== F[at(i, j, l + 1)] < 0) quad(id[at(i - 1, j - 1, l)], id[at(i, j - 1, l)], id[at(i, j, l)], id[at(i - 1, j, l)], !s); } yield;
  // 겉면에 붙이고 법선과 뼈 가중치를 구한다
  const n = p.length / 3, nr = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), bones = Math.max(...B.map(b => b[0])) + 1, W = new Float64Array(bones), e = h * .35;
  for (let i = 0; i < n; i++) {
    let x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a, b, g, l; for (let q = 0; q < 2; q++) { a = f(x + e, y, z) - f(x - e, y, z); b = f(x, y + e, z) - f(x, y - e, z); g = f(x, y, z + e) - f(x, y, z - e); l = Math.hypot(a, b, g) || 1; a /= l; b /= l; g /= l; if (!q) { const d = clamp(f(x, y, z), -h, h); x -= a * d; y -= b * d; z -= g * d; } } p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; nr[i * 3] = a; nr[i * 3 + 1] = b; nr[i * 3 + 2] = g;
    f(x, y, z); let m = 1e9; for (const d of f.D) m = Math.min(m, d); W.fill(0); for (let q = 0; q < B.length; q++) W[B[q][0]] = Math.max(W[B[q][0]], Math.exp(-(f.D[q] - m) / kw)); let s = 0; for (let q = 0; q < 4; q++) { let j = 0; for (let r = 1; r < bones; r++) if (W[r] > W[j]) j = r; si[i * 4 + q] = j; sw[i * 4 + q] = W[j]; s += W[j]; W[j] = 0; } for (let q = 0; q < 4; q++) sw[i * 4 + q] /= s; if (i % 400 === 399) yield;
  }
  return { p: Float32Array.from(p), n: nr, i: I, si, sw, f };
}
// 뼈 하나에 붙은 조각들(부리, 눈, 발톱, 수염)을 한 덩이로 모은다. aK = 빛깔(rgb)과 부위의 번호, aL = 부위 안에서의 자리
class Parts {
  constructor() { this.p = []; this.n = []; this.k = []; this.l = []; this.si = []; this.sw = []; this.i = []; }
  add(g, bone, color, kind = 0, local) { const o = this.p.length / 3, { position: p, normal: n } = g.attributes; for (let i = 0; i < p.count; i++) { this.p.push(p.getX(i), p.getY(i), p.getZ(i)); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); const q = [p.getX(i), p.getY(i), p.getZ(i)], c = typeof color === 'function' ? color(...q) : color; this.k.push(c[0], c[1], c[2], kind); this.l.push(...(local ? local(...q) : q)); this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); } for (let i = 0; i < g.index.count; i++) this.i.push(o + g.index.getX(i)); return this; }
  // 마디 [x, y, z, 굵기, 옆 굵기]를 이은 관
  tube(S, bone, color, kind = 0, n = 10, sub = 3) {
    const c = new THREE.CatmullRomCurve3(S.map(s => V(...s))), m = (S.length - 1) * sub, P = [], I = [], t = V(), u = V(), w = V(); for (let i = 0; i <= m; i++) { const q = i / m, e = q * (S.length - 1), j = Math.min(S.length - 2, e | 0), r = mix(S[j][3], S[j + 1][3], e - j), s = mix(S[j][4] ?? S[j][3], S[j + 1][4] ?? S[j + 1][3], e - j), a = c.getPoint(q); c.getTangent(q, t); u.set(0, 0, 1).addScaledVector(t, -t.z); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); w.crossVectors(u, t); for (let k = 0; k < n; k++) { const h = k / n * TAU; P.push(a.x + u.x * Math.cos(h) * s + w.x * Math.sin(h) * r, a.y + u.y * Math.cos(h) * s + w.y * Math.sin(h) * r, a.z + u.z * Math.cos(h) * s + w.z * Math.sin(h) * r); } }
    for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; I.push(a, a + n, b, b, a + n, b + n); } for (const [e, s] of [[0, 1], [m, -1]]) { const a = c.getPoint(e / m), o = P.length / 3; P.push(a.x, a.y, a.z); for (let k = 0; k < n; k++) { const x = e * n + k, y = e * n + (k + 1) % n; s > 0 ? I.push(o, x, y) : I.push(o, y, x); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, bone, color, kind);
  }
  done() { const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', this.p, 3], ['normal', this.n, 3], ['aK', this.k, 4], ['aL', this.l, 3], ['skinWeight', this.sw, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setIndex(this.i); return g; }
}
const ball = (x, y, z, r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b).translate(x, y, z);
// 뼈: [이름, 어미, [x, y, z]] (쉬는 자세의 자리)
function rig(L) { const at = {}, bones = L.map(([n, up, p]) => { const b = new THREE.Bone(); b.name = n; b.rest = V(...p); if (up) { at[up].add(b); b.position.copy(b.rest).sub(at[up].rest); } else b.position.copy(b.rest); b.home = b.position.clone(); at[n] = b; return b; }); bones[0].updateMatrixWorld(true); return { at, bones, skeleton: new THREE.Skeleton(bones), id: Object.fromEntries(L.map((l, i) => [l[0], i])) }; }
const skinned = (g, m, R) => { const o = new THREE.SkinnedMesh(g, m); o.bind(R.skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.receiveShadow = true; return o; };

// ── 새의 매끈한 몸과 날개. 표에 hull, skin, vane이 있는 새가 쓴다
// 통: 마디 [앞, 위, 위로, 아래로, 옆으로의 굵기, 뼈의 차례]를 부드럽게 이은 몸. 뼈의 차례는 chain에서 몇 번째인지이고, 1.4면 둘째와 셋째 뼈가 6:4로 끈다
function hull(T, chain, sub = 4, seg = 28) {
  const n = (T.length - 1) * sub, rows = [], P = [], I = [], si = [], sw = [], at = (e, k) => { const i = Math.min(T.length - 2, e | 0), t = e - i, a = (T[i - 1] ?? T[i])[k] ?? 0, b = T[i][k] ?? 0, c = T[i + 1][k] ?? 0, d = (T[i + 2] ?? T[i + 1])[k] ?? 0; return k === 5 ? mix(b, c, t) : b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  for (let i = 0; i <= n; i++) rows.push([0, 1, 2, 3, 4, 5].map(k => at(i / sub, k)));
  rows.forEach((r, i) => { const a = rows[Math.max(0, i - 1)], b = rows[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, f = tx < 0 || !tx && ty > 0 ? 1 : -1, ux = ty * f, uy = -tx * f; for (let k = 0; k < seg; k++) { const h = k / seg * TAU, c = Math.cos(h), q = c * Math.max(0, c > 0 ? r[2] : r[3]); P.push(r[0] + ux * q, r[1] + uy * q, Math.sin(h) * Math.max(0, r[4])); if (chain) { const e = clamp(r[5], 0, chain.length - 1.001), j = e | 0; si.push(chain[j], chain[j + 1], 0, 0); sw.push(1 - e + j, e - j, 0, 0); } } });
  for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; I.push(a, b, a + seg, b, b + seg, a + seg); } for (const [e, f] of [[0, 1], [n, 0]]) for (let k = 1; k < seg - 1; k++) f ? I.push(e * seg, e * seg + k + 1, e * seg + k) : I.push(e * seg, e * seg + k, e * seg + k + 1);
  if (T[0][0] > T[T.length - 1][0]) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return { g, rows, p: g.attributes.position.array, n: g.attributes.normal.array, i: I, si: Uint16Array.from(si), sw: Float32Array.from(sw) };
}
// 자리 x에서 몸통의 둘레 [위, 위로, 아래로, 옆으로]
const girth = (rows, x) => { let i = 0; const s = rows[0][0] > rows[rows.length - 1][0] ? 1 : -1; while (i < rows.length - 2 && (rows[i + 1][0] - x) * s > 0) i++; const a = rows[i], b = rows[i + 1], t = clamp((x - a[0]) / (b[0] - a[0] || 1), 0, 1); return [1, 2, 3, 4].map(k => mix(a[k], b[k], t)); };
// 매끈한 몸, 부리, 눈, 다리. aK.w: 0 몸(표의 skin이 그린다)  1 뿔  2 비늘이 있는 발  6 부리(표의 horn)  7 새의 눈(표의 iris)
function birdMat(std, emit, F) {
  return std({ roughness: .5 }, { vpars: 'attribute vec4 aK; attribute vec3 aL; varying vec4 vK; varying vec3 vP; varying vec3 vN1;', vert: 'vK=aK; vP=aL; vN1=normal;', pars: `varying vec4 vK; varying vec3 vP; varying vec3 vN1;
  // 작은 깃의 비늘무늬. 칸이 몇 화소가 안 되면 사라진다. q: 뒤쪽, 둘레[m]   s: 깃의 크기[m]
  float scales(vec2 q, float s){ q/=s*vec2(1.,.8); float k=smoothstep(.42,.16,max(fwidth(q.x),fwidth(q.y))), o=mod(floor(q.x),2.)*.5, f=fract(q.x), v=fract(q.y+o)-.5, e=f-(1.-1.9*v*v)*.62; if(k<=0.) return 0.; return k*(smoothstep(.0,.03,e)*exp(-max(e,0.)*7.)-.35*smoothstep(-.35,0.,e)*step(e,0.)); }`,
    albedo: `{ vec3 c=vK.rgb, p=vP; float k=floor(vK.w+.5); if(k<.5){ float az=abs(p.z), ny=vN1.y, n1=texture2D(uN,p.xy*5.+p.z*3.).r-.5, n2=texture2D(uN,vec2(p.x*9.,atan(p.z,p.y)*.6)).g-.5; ${F.skin ?? ''} }
    else if(k==2.){ float s=p.y*1500.+p.x*900., f=smoothstep(2.,.6,fwidth(s)); c*=1.-.28*f*smoothstep(.2,1.,sin(s)); } else if(k==6.){ ${F.horn ?? ''} } else if(k==7.){ float r=length(p.xy); c=mix(vec3(.003),vec3(${F.iris ?? '.05,.02,.008'})*mix(1.,.55,smoothstep(.55,.95,r)),smoothstep(.46,.52,r)); } diffuseColor.rgb=c; }`,
    rough: '{ float k=floor(vK.w+.5); roughnessFactor=k==0.?.88:k==1.?.34:k==2.?.55:k==6.?.30:.05; }', occ: '{ float k=floor(vK.w+.5); if(k==0.){ reflectedLight.directSpecular*=.2; reflectedLight.indirectSpecular*=.2; } }', emit });
}
// 날개와 꼬리는 두께가 있는 막 하나씩이다. 막의 가로는 깃의 차례, 세로 q는 앞날(0)에서 깃 끝(1)까지이고, 깃 사이의 금과 덮깃의 층, 깃 끝의 모양은 셰이더가 그린다
//   aW = 깃의 차례, q, 부위(0 날개 아래 1 날개 위 2 꼬리 아래 3 꼬리 위), 깃의 길이   aO = 깃 끝이 파이는 깊이, 파임의 날카로움, 날개를 따라간 자리 u(0 어깨 2 손목 3 손끝)
const TOPQ = [1, .88, .75, .62, .49, .37, .26, .165, .09, .04, .012, 0], LOWQ = [.012, .045, .11, .21, .35, .52, .70, .86, 1], ROWS = TOPQ.length + LOWQ.length;
const sheetMat = (std, emit, F) => { const v = F.vane, G = x => x.toFixed(4), rows = (R, u) => R.map(([a, b, n, s], i) => `{ float x=${u}*${G(n / 3)}+${G(i * .37)}, z=fract(x)*2.-1., e=mix(${G(a)},${G(b)},smoothstep(1.7,2.3,u))-${G(s)}*z*z, g=q-e, w=smoothstep(.55,.2,fwidth(x)); if(g<0.){ row=${G(i + 1)}; rf=fract(x); rl=-g*len; rid=floor(x)+${G(i * 40)}; } edge+=w*step(0.,g)*exp(-g*len/.0022); rim+=w*step(g,0.)*exp(g*len/.0013); }`).join('\n');
  return std({ roughness: .62 }, { vpars: 'attribute vec4 aW; attribute vec3 aO; varying vec4 vS; varying vec3 vO;', vert: 'vS=aW; vO=aO;', pars: 'varying vec4 vS; varying vec3 vO; float hs1(float x){ return fract(sin(x*12.9898)*43758.5453); }', albedo: `{
    float q=vS.y, k=floor(vS.z+.5), len=vS.w, tail=step(1.5,k), top=mod(k,2.), u=vO.z, num=tail>.5?${G(v.tail.n)}:${G(v.n[0] + v.n[1])}, id=min(floor(vS.x),num-1.), ff=vS.x-id, px=fwidth(vS.x), z=ff*2.-1.;
    float end=1.-vO.x*pow(abs(z),vO.y)*smoothstep(.7,.3,px), tip=(end-q)*len, h=clamp((id+.5-${G(v.n[0])})/${G(v.n[1])},0.,1.), hand=step(${G(v.n[0])},id)*(1.-tail); if(q>end) discard;
    // row: 0 날개깃  1부터 덮깃의 줄(1이 큰덮깃)   rf, rid: 그 줄에서 깃의 가로 자리와 차례   rl: 그 깃의 끝까지 남은 길이   edge: 위 깃이 드리우는 그늘, rim: 깃 끝의 밝은 테
    float row=0., rl=tip, rf=ff, rid=id, edge=0., rim=0.; if(tail<.5){ if(top>.5){ ${rows(v.rows, 'u')} } else { ${rows(v.lining ?? v.rows, 'u')} } }
    float rn=hs1(rid+3.), n1=texture2D(uN,vec2(u*.9+tail,q*.7)).r-.5; vec3 c; ${v.paint}
    // 깃 사이의 금: 앞쪽 깃의 가장자리가 뒤쪽 깃 위에 얹힌다
    float w0=step(row,.5)*smoothstep(.6,.25,px); c*=1.-w0*${G(v.seam ?? .22)}*exp(-ff*(1.-.5*tail)*9.)*smoothstep(.05,.3,q); c*=1.+w0*.05*z;
    float sh=fwidth(rf)<.5?mix(.96,1.05,smoothstep(0.,1.,rf)):1.; c*=row>.5?sh:1.; c*=(1.-${G(v.layer ?? .24)}*min(edge,1.))*(1.+.10*min(rim,1.))*(1.+(rn-.5)*${G(v.mottle ?? .07)});
    float bq=(q*len+abs(z)*.004)*3000.; c*=1.+.05*sin(bq)*smoothstep(1.3,.4,fwidth(bq)); diffuseColor.rgb=c; }`, occ: 'reflectedLight.directSpecular*=.22; reflectedLight.indirectSpecular*=.22;', emit }); };
const NA = 20, NTIP = 3;      // 팔을 나누는 수, 첫째날개깃 하나를 나누는 수

// ── 새. 몸의 막대, 부리와 발, 깃의 자리와 무늬는 종마다 표(FORM)에 적고, 여기서는 그것으로 만들고 움직인다. 표의 길이에 size를 곱한 것이 실제 크기이다
// 깃 한 장. aF = 길이, 너비, 끝의 뾰족함(클수록 둥글다), 휘어진 정도   aT = 무늬의 번호, 밝기, 난수, 앞날 쪽으로 치우친 정도   aA, 색은 instanceColor
//   무늬: 0 밋밋한 깃  1 적갈색에 검은 점  2 길쭉한 얼룩  3 첫째날개깃  4 꼬리깃  5 둘째날개깃과 큰날개덮깃  6 아랫날개덮깃
const PLUME = (kinds, shaft = '.55+vec3(.05,.04,.03)', [root, edge, gaps] = ['.80', '.86', '.35']) => `float fw=fwidth(vF.x*vF.z)*1.; float u=vF.y, t=vF.x, au=abs(u), side=gl_FrontFacing?1.:0., k=floor(vT.x+.5), rn=vT.z, dk=0.;
  vec3 c=vFc, blk=vec3(.030,.024,.022);
  ${kinds}
  c=mix(c,blk,dk);
  // 깃가지의 결: 가운데 축에서 비스듬히 뻗는다. 한 화소보다 잘아지면 옅게 한다
  float bq=(t*vF.z+au*vF.w*.9)*3400.; float fine=smoothstep(1.2,.35,fwidth(bq)/3.14); c*=1.+.06*sin(bq)*fine; float gap=smoothstep(.985,1.,sin((t*vF.z+au*vF.w*.8)*95.+rn*40.+sin(t*9.+rn*9.)*1.4))*smoothstep(.35,.9,au); c*=1.-${gaps}*gap;
  c=mix(c,c*${shaft},smoothstep(.075,.03,au)*(1.-t*.6)*step(.02,vF.z)*.7); c*=mix(${root},1.,smoothstep(0.,.45,t)); c*=mix(1.,${edge},smoothstep(.72,1.,au)); diffuseColor.rgb=c*vT.y;`;
const PLUMEV = 'varying vec4 vF; varying vec4 vT; varying vec3 vFc;';
const NIGHT = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.13,.22)*uNight*.5;';
class Bird {
  constructor(std, { emit = '' } = {}) { this.std = std; this.emit = emit; this.root = new THREE.Group(); this.root.visible = false; this.F = this.constructor.FORM; this.root.scale.setScalar(this.F.size); this.s = { flap: 0, amp: 0, fold: 0, fan: .1, leg: 0, pitch: 0, bank: 0, head: V(), t: 0, tw: 0, sw: 0 }; }
  *build() {
    const { F, std } = this, { lay } = F, soft = F.soft ?? 1, under = F.under ?? .62, matte = F.matte && { occ: `reflectedLight.directSpecular*=${F.matte}; reflectedLight.indirectSpecular*=${F.matte};` }, side = (p, s) => [p[0], p[1], p[2] * s], R = this.R = rig((F.bones ?? (l => l))([['body', null, [0, 0, 0]], ['neck', 'body', F.neck], ['head', 'neck', F.head], ['tail', 'body', F.tail], ...[1, -1].flatMap(s => { const q = s > 0 ? 'L' : 'R'; return [['thigh' + q, 'body', side(F.thigh, s)], ['tarsus' + q, 'thigh' + q, side(F.tarsus, s)], ['foot' + q, 'tarsus' + q, side(F.foot, s)], ['lid' + q, 'head', side(F.eye, s)]]; })])), J = R.id, Rn = rng(12);
    // 몸
    const f = F.hull ? hull(F.hull, (F.chain ?? ['tail', 'body', 'neck', 'head']).map(n => J[n])) : yield* flesh(F.rods(J), { h: .0042, k: .0045, kw: .010, cuts: F.cuts, ...F.mesh }); this.rows = f.rows; this.hard = F.skin ? birdMat(std, this.emit, F) : hardMat(std, this.emit);
    const paint = F.paint?.(Rn), [ex, ey, ez] = F.bald ?? F.eye, bald = (p, r) => Math.hypot(p[0] - ex, p[1] - ey, Math.abs(p[2]) - ez) < r;      // [색, 무늬, 크기]
    if (!F.skin) {      // 겉깃: 겉면에 고르게 뿌린 작은 깃. 꼬리 쪽으로 눕고 조금씩 겹친다
    const area = [], P = f.p, N = f.n, I = f.i; let tot = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k]); tot += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); area.push(tot); }
    const cell = new Map(), key = (x, y, z) => Math.floor(x / .012) * 4096 + Math.floor(y / .012) * 64 + Math.floor(z / .012), picks = []; yield;
    for (let tr = 0; tr < (F.tries ?? 24000); tr++) { if (tr % 1200 === 1199) yield; const r = Rn() * tot; let lo = 0, hi = area.length - 1; while (lo < hi) { const m = lo + hi >> 1; area[m] < r ? lo = m + 1 : hi = m; } let a = Rn(), b = Rn(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const t = [I[lo * 3], I[lo * 3 + 1], I[lo * 3 + 2]], w = [1 - a - b, a, b], g = A => [0, 1, 2].map(k => A[t[0] * 3 + k] * w[0] + A[t[1] * 3 + k] * w[1] + A[t[2] * 3 + k] * w[2]), p = g(P), n = g(N);
      if (bald(p, .0070) || p[0] > F.face) continue; const [c, kind, size] = paint(...p, n[1]), d = size * .40, near = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) near.push(...(cell.get(key(p[0] + x * .012, p[1] + y * .012, p[2] + z * .012)) ?? [])); if (near.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < d)) continue; const k = key(...p); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(p); picks.push({ p, n, c, kind, size, v: t[w.indexOf(Math.max(...w))] }); }
    { const pos = [], nor = [], F = [], T = [], C = [], si = [], sw = [], idx = [], n = V(), d = V(), s = V(), up = V(), q = V(), M = 3, K = 2;
      let done = 0; for (const { p, n: nn, c, kind, size, v } of picks) { if (++done % 90 === 0) yield; n.set(...nn).normalize(); const leg = p[1] < -.040 && p[0] > -.03; d.set(leg ? -.35 : -1, leg ? -1 : 0, 0); lay?.(p, nn, d); d.addScaledVector(n, -d.dot(n)).normalize(); s.crossVectors(d, n).normalize(); const L = size * (1.05 + .3 * Rn()), W = size * (.36 + .06 * Rn()), o = pos.length / 3, rn = Rn(), tone = 1 + (.26 * Rn() - .14) * soft, sk = (Rn() - .5) * .25; d.addScaledVector(s, sk).normalize(); s.crossVectors(d, n).normalize();
        for (let i = 0; i <= M; i++) for (let j = -K; j <= K; j++) { const t = i / M, e = j / K, w = W * Math.min(1, .45 + t * 2.2) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 3.2))); q.set(...p).addScaledVector(d, t * L - L * .16).addScaledVector(s, e * w).addScaledVector(n, .0007 + t * (1 - t * .6) * L * .115 * soft - e * e * w * .20); pos.push(q.x, q.y, q.z); up.copy(n).addScaledVector(d, .13 * (t - .35) * soft).addScaledVector(s, e * .20 * soft).normalize(); nor.push(up.x, up.y, up.z); F.push(t, e, L, W); T.push(kind, tone, rn, 1); C.push(...c); for (let k = 0; k < 4; k++) { si.push(f.si[v * 4 + k]); sw.push(f.sw[v * 4 + k]); } }
        for (let i = 0; i < M; i++) for (let j = 0; j < K * 2; j++) { const a = o + i * (K * 2 + 1) + j, b = a + K * 2 + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
      const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', pos, 3], ['normal', nor, 3], ['aF', F, 4], ['aT', T, 4], ['aC', C, 3], ['skinWeight', sw, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setIndex(idx); yield;
      const m = std({ roughness: .78, side: THREE.DoubleSide }, { vpars: 'attribute vec4 aF,aT; attribute vec3 aC; ' + PLUMEV, vert: 'vF=aF; vT=aT; vFc=aC;', ...matte, pars: PLUMEV, albedo: PLUME(this.F.kinds, this.F.shaft, this.F.shade), emit: 'normal*=gl_FrontFacing?1.:-1.;' + this.emit }); this.coat = skinned(g, m, R); this.root.add(this.coat); }
    }
    { // 깃 밑의 살: 틈으로 보일 때 같은 빛깔이 되게 한다
      const n = f.p.length / 3, k = new Float32Array(n * 4); for (let i = 0; i < n; i++) { if (F.skin) break; const [c] = paint(f.p[i * 3], f.p[i * 3 + 1], f.p[i * 3 + 2], f.n[i * 3 + 1]), d = bald(f.p.subarray(i * 3, i * 3 + 3), .0075); k.set(d ? [...F.lid, 0] : [c[0] * under, c[1] * under, c[2] * under, 0], i * 4); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(f.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(f.n, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 4)); g.setAttribute('aL', new THREE.BufferAttribute(f.p.slice(), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(f.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(f.sw, 4)); g.setIndex(f.i); this.root.add(skinned(g, this.hard, R)); }
    yield;
    // 부리, 눈, 다리와 발톱
    const S = new Parts(); F.parts(S, J);
    this.root.add(skinned(S.done(), this.hard, R)); yield;
    if (F.vane) { this.sheet(); yield; }
    if (F.feathers) {      // 날개와 꼬리의 깃. 자리는 화면마다 셈한다. row: 줄(0 첫째날개깃 1 둘째날개깃 …), u: 팔을 따라간 자리(0 어깨, 1 팔꿈치, 2 손목, 3 손끝)
    const L = this.L = []; const put = (o, len, wid, tip, bend, kind, tone, c, lead = 1) => L.push({ ...o, F: [len, wid, tip, bend], T: [kind, tone * (.93 + .14 * Rn()), Rn(), lead], c });
    F.feathers(put);
    const g = new THREE.BufferGeometry(), pos = [], idx = [], M = 7, K = 2; for (let i = 0; i <= M; i++) for (let j = -K; j <= K; j++) pos.push(1 - (1 - i / M) ** 1.35, 0, j / K); for (let i = 0; i < M; i++) for (let j = 0; j < K * 2; j++) { const a = i * (K * 2 + 1) + j, b = a + K * 2 + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); g.setAttribute('aF', new THREE.InstancedBufferAttribute(Float32Array.from(L.flatMap(l => l.F)), 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(Float32Array.from(L.flatMap(l => l.T)), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(Float32Array.from(L.flatMap(l => l.c)), 3)); this.bend = new THREE.InstancedBufferAttribute(new Float32Array(L.length), 1); this.bend.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aB', this.bend);
    const quill = std({ roughness: .62, side: THREE.DoubleSide }, { vpars: 'attribute vec4 aF,aT; attribute vec3 aC; attribute float aB; ' + PLUMEV, pre: '{ float t=position.x, s=position.z, w=aF.y*min(1.,.42+t*3.5)*sqrt(max(0.,1.-pow(t,aF.z))); float lead=s*aT.w>0.?1.12:mix(.62,.40,step(2.5,aT.x)*step(aT.x,3.5)*smoothstep(.2,.7,t)); if(' + F.long + ') lead=1.; transformed=vec3(t*aF.x,(aB*t*t-aF.w*t*t*.6)*aF.x-s*s*w*.16,s*w*lead); }', vert: 'vF=vec4(position.x,position.z,aF.x,aF.y); vT=aT; vFc=aC;', ...matte, pars: PLUMEV, albedo: PLUME(this.F.kinds, this.F.shaft, this.F.shade), emit: 'normal=normalize(normal+(gl_FrontFacing?1.:-1.)*0.);' + this.emit });
    this.wing = new THREE.InstancedMesh(g, quill, L.length); this.wing.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.wing.frustumCulled = false; this.wing.receiveShadow = true; this.root.add(this.wing); }
    this.root.add(R.bones[0]); this.pose(0, { speed: 10, air: 1 }); yield;
  }
  // 상태: stand 앉은 몸(높이, 각, 바닥의 기울기, 걷는 두 발의 자리), tuck 내리꽂으며 날개를 접은 정도, speed 빠르기, climb 오르는 빠르기, bank 기울기, air 떠 있는 정도(0 앉음), flap 날갯짓의 세기(0 활공), brake 멈추려 날개를 세움, look [돌림, 끄덕임], t
  // 날개와 꼬리의 상태를 옮긴다
  tick(dt, S) {
    const s = this.s, { F } = this, air = S.air ?? 1, flap = S.flap ?? 0; s.t += dt; s.amp = ease(s.amp, flap, dt, .10); s.rate = mix(...F.beat, clamp(flap, 0, 1)); s.flap += dt * s.rate * TAU * (1 + (F.snap ?? 0) * Math.cos(s.flap)) * (s.amp > .02 || Math.sin(s.flap) > .05 ? 1 : 0); const tk = s.tuck = S.tuck ?? 0; s.fold = ease(s.fold, air > .5 ? mix(clamp((S.dive ?? 0) * .42, 0, 1), .5, tk) : 1, dt, air > .5 ? .09 : .16); s.fan = ease(s.fan, air > .5 ? (1 - tk) * clamp(.10 + (S.brake ?? 0) * .9 + Math.abs(S.bank ?? 0) * .35, 0, 1) : .04, dt, .14); s.leg = ease(s.leg, air > .5 ? clamp(S.brake ?? 0, 0, 1) * (S.low ?? 0) : 1, dt, .13); s.brake = ease(s.brake ?? 0, S.brake ?? 0, dt, .15);
  }
  pose(dt, S) {
    const s = this.s, { F } = this, R = this.R.at, air = S.air ?? 1; this.tick(dt, S);
    // 몸
    const t = s.t, idle = 1 - air, st = F.stance, sk = st ? s.sk = ease(s.sk ?? idle, idle, dt, .14) : 0, qe = st ? st.q * sk : 0, hi = st ? st.h * sk : 0, tl = s.tl = st ? st.tail * sk : 0, breath = Math.sin(t * 2.6) * .004 * idle; R.body.scale.set(1, 1 + breath, 1 + breath); R.tail.rotation.set(0, 0, mix(mix(.02, -.45, s.brake), .13, s.fold * idle) + tl); if (st) { const q = S.stand?.q ?? 0; R.body.rotation.z = qe; R.body.position.set(Math.sin(q) * hi, Math.cos(q) * hi, 0); }
    this.nape(R, s, S, dt, idle, qe); this.perch(R, s, S, qe, hi);
    F.move?.(R, s, S, dt); if (F.vane) this.spread(s, S); if (F.feathers) this.plume(s, S); this.R.bones[0].updateMatrixWorld(true);
  }
  // 목과 머리. qe: stance로 몸을 더 세운 각
  nape(R, s, S, dt, idle, qe) {
    const { F } = this, [ly, lp] = S.look ?? [0, 0];
    s.ly = ease(s.ly ?? 0, ly, dt, .07); s.lp = ease(s.lp ?? 0, lp, dt, .07); const np = (S.level ?? 0) - qe * .85; R.neck.rotation.set(0, s.ly * .4, mix(-.05, .55, idle) * .5 + np * .45); R.head.rotation.set(0, s.ly * .6, -mix(-.05, .55, idle) * .5 + np * .55 + s.lp); R.neck.position.copy(R.neck.home).addScaledVector(F.up, idle);
  }
  perch(R, s, S, qe, hi) {
    const { F } = this;
    // 앉아 있을 때는 발을 바닥에 붙이고 엉덩이에서 발목까지를 굽혀 맞춘다. stand: { h 몸의 높이, q 몸이 들린 각, tilt 바닥의 기울기, up 뛰어오른 높이 }
    if (S.stand) { const { tilt } = S.stand, q = S.stand.q + qe, h = S.stand.h / F.size + hi, up = S.stand.up / F.size, T = F.thigh, K = F.tarsus, G = F.foot, A = Math.hypot(K[0] - T[0], K[1] - T[1]), B = Math.hypot(G[0] - K[0], G[1] - K[1]), c = Math.cos(q), k = Math.sin(q); for (const [i, n] of [[0, 'L'], [1, 'R']]) { const W = S.stand.walk?.[i], X = .002 + (W ? W[0] / F.size : 0), Y = F.sole - h - Math.min(up, .012) + (W ? W[1] / F.size : 0), tx = X * c + Y * k - T[0], ty = Y * c - X * k - T[1], D = clamp(Math.hypot(tx, ty), .02, A + B - .0004), g = Math.acos(clamp((A * A + D * D - B * B) / (2 * A * D), -1, 1)), a = Math.atan2(ty, tx) + g * (F.hock ?? 1), kx = Math.cos(a) * A, ky = Math.sin(a) * A, l = Math.hypot(tx, ty) || 1, b = Math.atan2(ty / l * D - ky, tx / l * D - kx), th = a - Math.atan2(K[1] - T[1], K[0] - T[0]), ta = b - Math.atan2(G[1] - K[1], G[0] - K[0]) - th; (this.legs ??= {})[n] = [th, wrap(ta), tilt - q - th - wrap(ta)]; } }
    for (const q of ['L', 'R']) { const k = s.leg, L = S.stand ? this.legs[q] : S.legA, T = F.tuck; R['thigh' + q].rotation.set(0, 0, mix(T[0], L?.[0] ?? .30, k)); R['tarsus' + q].rotation.set(0, 0, mix(T[1], L?.[1] ?? -.62, k)); R['foot' + q].rotation.set(0, 0, mix(T[2], L?.[2] ?? .10, k)); R['tarsus' + q].scale.setScalar(mix(T[3], 1, k)); }
  }
  // 막의 그물을 만든다. 접은 날개의 자리는 몸의 둘레(girth)에 얹어 미리 셈해 둔다
  sheet() {
    const { F } = this, v = F.vane, nu = NA + v.n[1] * NTIP + 1, nt = v.tail.n * 2 + 1, W = [], O = [], I = [], C = this.C = [];
    const grid = (s, n, f) => { const base = W.length / 4; C.push({ s, n, base }); for (let i = 0; i < n; i++) for (let j = 0; j < ROWS; j++) { const top = j < TOPQ.length, q = top ? TOPQ[j] : LOWQ[j - TOPQ.length]; f(i / (n - 1), i, q, top); if (i < n - 1 && j < ROWS - 1) { const a = base + i * ROWS + j, b = a + ROWS; s > 0 ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); } } };
    const U = this.U = []; for (let i = 0; i < nu; i++) { const u = i <= NA ? i / NA * 2 : 2 + (i - NA) / (nu - 1 - NA), t = Math.min(1, u / 2), h = Math.max(0, u - 2); U.push({ u, t, h, n: u <= 2 ? t * v.n[0] : v.n[0] + h * v.n[1], len: v.len(t, h), lead: v.lead(t, h), notch: v.notch(t, h), curve: v.curve(t, h), camb: v.camber(t, h), thick: v.thick(t, h), rise: v.rise?.(t, h) ?? 0 }); }
    for (const s of [1, -1]) grid(s, nu, (_, i, q, top) => { const e = U[i]; W.push(e.n, q, top ? 1 : 0, e.len + e.lead); O.push(e.notch[0], e.notch[1], e.u); });
    grid(1, nt, (t, i, q, top) => { W.push(t * v.tail.n, q, top ? 3 : 2, v.tail.len(Math.abs(t * 2 - 1))); O.push(...v.tail.notch, 0); });
    const n = W.length / 4, P = this.P = new Float32Array(n * 3), Z = this.Z = new Float32Array(n * 3), G = new Float32Array(n * 3), ring = this.rows, m = nu * ROWS;
    for (const c of C.slice(0, 2)) for (let i = 0; i < nu; i++) for (let j = 0; j < ROWS; j++) {
      const { t, h } = U[i], top = j < TOPQ.length, q = top ? TOPQ[j] : LOWQ[j - TOPQ.length], [x, th, r] = h > 0 ? v.fold.hand(h, q) : v.fold.arm(t, q), [y, a, b, w] = v.fold.body?.(x) ?? (ring ? girth(ring, x) : [0, .029, .029, .029]), o = r + (top ? .0012 : -.0010) * Math.min(1, q * 8), cy = Math.cos(th), cz = Math.sin(th), k = (c.base + i * ROWS + j) * 3;
      G[k] = x; G[k + 1] = y + cy * ((cy > 0 ? a : b) + o) + (v.fold.cross?.[0] ?? 0) * c.s * step01(-.055, -.085, x); G[k + 2] = c.s * (cz * (w + o) - (v.fold.cross?.[1] ?? 0) * step01(-.10, -.20, x));
    } this.folded = G.subarray(0, m * 6);
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', Z]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 4)); g.setAttribute('aO', new THREE.Float32BufferAttribute(O, 3)); g.setIndex(I); this.skin = new THREE.Mesh(g, sheetMat(this.std, this.emit, F)); this.skin.frustumCulled = false; this.skin.receiveShadow = true; this.R.bones[0].add(this.skin);
  }
  // 날갯짓: 어깨, 팔꿈치, 손목의 자리를 구해 앞날의 곡선을 긋고, 그 곡선에서 깃을 뒤로 뻗는다. 접을 때는 관절을 오므린 뒤(shut) 몸에 얹은 자리(folded)로 잇는다
  spread(s, S) {
    const { F, P, U, C } = this, W = F.wing, v = F.vane, ph = s.flap, amp = s.amp, up = Math.max(0, Math.cos(ph)), f = s.fold, tk = step01(0, 1, s.tuck), k = step01(0, .75, f) * (1 - tk), g = step01(.40, 1, f), gust = Math.sin(s.t * 1.7) * .015 * (1 - f), di = .16 * clamp(S.dive ?? 0, 0, 1) * (1 - tk), lift = mix(W.lift, W.beat ?? .06, amp) + gust, shut = v.shut ?? [-1.15, 1.10, -1.35];
    if (g < 1 || this.kept !== 1) for (const c of [C[0], C[1]]) {
      const d = c.s, turn = clamp((S.bank ?? 0) * d, -1, 1), flex = amp * up * (W.flex ?? .34) + di * 2.2, e1 = lift * (1 - tk) + amp * W.swing * Math.sin(ph) + s.brake * .22 - turn * .05, e2 = e1 * .80 + amp * .12 * Math.sin(ph - .6) - W.sag[0] * (1 - amp * W.stiff), e3 = e1 * .62 + amp * (W.whip ?? .36) * Math.sin(ph - 1.0) - W.sag[1] * (1 - amp * W.stiff), yaw = (i, a) => mix(mix(W.yaw[i] + a, [-1.38, 1.28, -1.46][i], tk), shut[i], k), y1 = yaw(0, -flex * .60), y2 = yaw(1, flex * .80 - s.brake * .12), y3 = yaw(2, -flex * 1.05 + s.brake * .20), g3 = (p, l, y, e) => [p[0] + l * Math.sin(y), p[1] + l * Math.sin(e) * Math.cos(y), p[2] + l * Math.cos(y) * Math.cos(e)];
      const P0 = W.root, P1 = g3(P0, W.arm[0], y1, e1), P2 = g3(P1, W.arm[1], y2, e2), P3 = g3(P2, W.arm[2], y3, e3), M = P0.map((a, i) => mix((a + P2[i]) / 2, P1[i], .35)), D0 = M.map((a, i) => a - P0[i]), D1 = P2.map((a, i) => (a - P0[i]) / 2), D2 = P3.map((a, i) => (a - M[i]) / 2 * (v.wrist ?? 1)), D3 = P3.map((a, i) => a - P2[i]), ya = Math.atan2(P2[0] - P0[0], Math.max(.02, P2[2] - P0[2]));
      const tw = amp * (v.twist ?? .22) * Math.cos(ph) - s.brake * .45, bend = (amp * -(v.whip ?? .30) * Math.cos(ph - .4) + (v.droop ?? -.06) * (1 - amp) + s.brake * .10) * (1 - k);
      for (let i = 0; i < U.length; i++) {
        const { u, t, h, len, lead, curve, camb, thick, rise } = U[i], [a, b, m, n, z] = u < 1 ? [P0, M, D0, D1, u] : u < 2 ? [M, P2, D1, D2, u - 1] : [P2, P3, D2, D3, u - 2], z2 = z * z, z3 = z2 * z, H0 = 2 * z3 - 3 * z2 + 1, H1 = z3 - 2 * z2 + z, H2 = 3 * z2 - 2 * z3, H3 = z3 - z2, B0 = a[0] * H0 + m[0] * H1 + b[0] * H2 + n[0] * H3, B1 = a[1] * H0 + m[1] * H1 + b[1] * H2 + n[1] * H3, B2 = a[2] * H0 + m[2] * H1 + b[2] * H2 + n[2] * H3;
        const e = u < 1.5 ? mix(e1, e2, step01(.2, 1.5, u)) : mix(e2, e3, step01(1.5, 2.8, u)), ce = Math.cos(e), se = Math.sin(e), y = mix(ya, y3, step01(1.4, 2.7, u)), fx = Math.cos(y), fo = -Math.sin(y), base = mix(mix(v.an[0], v.an[1], t), Math.PI / 2 + y3 + v.an[2], h > 0 ? Math.pow(h, v.an[3]) : 0), pit = (tw * (.25 + .28 * u) - (v.pitch ?? .05) * (1 - h));
        for (let j = 0; j < ROWS; j++) {
          const top = j < TOPQ.length, q = top ? TOPQ[j] : LOWQ[j - TOPQ.length], an = base - curve * q * q * .5, ca = Math.cos(an), sa = Math.sin(an), l = len * q, r = lead * (1 - q) ** 3, th = thick * 3.2 * Math.sqrt(q) * Math.exp(-4.6 * q) + .00035 * Math.min(1, q * 9), y = camb * len * 4 * q * (1 - q) * (1 - .4 * q) + (top ? th : -th * .55) + (bend * (.25 + .75 * h) + rise * (1 - k)) * q * q * len + pit * ca * l, o = fo * r + sa * l, x = (c.base + i * ROWS + j) * 3;
          P[x] = B0 + fx * r - ca * l; P[x + 1] = B1 + o * se + y * ce; P[x + 2] = d * (B2 + o * ce - y * se);
        }
      }
    }
    const n = this.folded.length; if (g >= 1) { if (this.kept !== 1) P.set(this.folded); } else if (g > 0) for (let i = 0; i < n; i++) P[i] += (this.folded[i] - P[i]) * g;
    // 꼬리
    const T = v.tail, c = C[2], fan = mix(T.fan[0], T.fan[1], s.fan), r = mix(mix(.02, T.drop ?? -.45, s.brake), .13, s.fold * (1 - (S.air ?? 1))) + s.tl, cr = Math.cos(r), sr = Math.sin(r);
    for (let i = 0; i < c.n; i++) { const a = i / (c.n - 1) * 2 - 1, l = T.len(Math.abs(a)), an = a * fan; for (let j = 0; j < ROWS; j++) { const top = j < TOPQ.length, q = top ? TOPQ[j] : LOWQ[j - TOPQ.length], x = -Math.cos(an) * l * q, z = a * T.base + Math.sin(an) * l * q, y = (T.arch ?? -.004) * a * a * (.4 + q) + (.05 * s.brake + (T.bend ?? 0)) * q * q * l + (top ? .0004 : -.0004) * Math.min(1, q * 9), k = (c.base + i * ROWS + j) * 3; P[k] = T.at[0] + x * cr - y * sr; P[k + 1] = T.at[1] + x * sr + y * cr; P[k + 2] = z; } }
    // 법선
    const Z = this.Z; for (const c of C) { if (g >= 1 && this.kept === 1 && c !== C[2]) continue; const d = c.s; for (let i = 0; i < c.n; i++) for (let j = 0; j < ROWS; j++) { const o = c.base + i * ROWS + j, a = (i < c.n - 1 ? o + ROWS : o) * 3, b = (i > 0 ? o - ROWS : o) * 3, e = (j < ROWS - 1 ? o + 1 : o) * 3, m = (j > 0 ? o - 1 : o) * 3, ux = P[a] - P[b], uy = P[a + 1] - P[b + 1], uz = P[a + 2] - P[b + 2], vx = P[e] - P[m], vy = P[e + 1] - P[m + 1], vz = P[e + 2] - P[m + 2], x = (uy * vz - uz * vy) * d, y = (uz * vx - ux * vz) * d, z = (ux * vy - uy * vx) * d, l = Math.sqrt(x * x + y * y + z * z); if (l > 1e-12) { Z[o * 3] = x / l; Z[o * 3 + 1] = y / l; Z[o * 3 + 2] = z / l; } } }
    this.kept = g >= 1 ? 1 : 0; const A = this.skin.geometry.attributes; A.position.needsUpdate = A.normal.needsUpdate = true;
  }
  // 날개: 어깨, 팔꿈치, 손목의 자리를 구하고 깃을 부채처럼 편다. 접은 자리는 몸 옆에 따로 정해 두고 그 사이를 잇는다
  plume(s, S) {
    const o = A, { F } = this, W = F.wing, side = (p, d) => [p[0], p[1], p[2] * d], ph = s.flap, beat = Math.sin(ph), up = Math.max(0, Math.cos(ph)), amp = s.amp, gust = Math.sin(s.t * 1.7) * .02, f = step01(0, 1, s.fold), I = this.wing.instanceMatrix.array, bd = this.bend.array, tk = step01(0, 1, s.tuck), di = mix(0, .16, clamp(S.dive ?? 0, 0, 1)) * (1 - tk), lift = mix(W.lift, .02, amp) + gust; const chain = this.chain ??= { 1: null, [-1]: null };
    for (const d of [1, -1]) {
      const turn = clamp((S.bank ?? 0) * d, -1, 1), flex = amp * up * .34 + di * 2.2, e1 = lift * (1 - tk) + amp * (.12 + W.swing * beat) + s.brake * .22 - turn * .05, e2 = e1 * .82 + amp * .10 * Math.sin(ph - .5) - W.sag[0] * (1 - amp * W.stiff), e3 = e1 * .70 + amp * .36 * Math.sin(ph - 1.0) - W.sag[1] * (1 - amp * W.stiff), y1 = mix(W.yaw[0] - flex * .60, -1.38, tk), y2 = mix(W.yaw[1] + flex * .80 - s.brake * .12, 1.28, tk), y3 = mix(W.yaw[2] - flex * 1.05 + s.brake * .20, -1.46, tk), S0 = side(W.root, d), g = (p, l, y, e) => [p[0] + l * Math.sin(y) * Math.cos(e * .6), p[1] + l * Math.sin(e), p[2] + d * l * Math.cos(y) * Math.cos(e)], P1 = g(S0, W.arm[0], y1, e1), P2 = g(P1, W.arm[1], y2, e2), P3 = g(P2, W.arm[2], y3, e3); chain[d] = { P: [S0, P1, P2, P3], E: [e1, e2, e3], y3, tw: amp * (-.30 * Math.cos(ph)) + s.brake * .75 };
    }
    for (let i = 0; i < this.L.length; i++) {
      const l = this.L[i], d = l.s; let b = 0;
      if (l.row === 13) { const an = d * (l.t * mix(F.fan, .62, s.fan) + .015), q = s.tailQ; o.x.set(-Math.cos(an), 0, Math.sin(an)); o.y.set(0, 1, d * -.10 * l.t).normalize(); o.p.set(F.rump, .0085 + .0022 * (1 - l.t), d * .0050 * (1 + l.t)); const r = mix(mix(.02, -.45, s.brake), .13, s.fold * (1 - (S.air ?? 1))) + s.tl; turnZ(o.x, r); turnZ(o.y, r); b = .05 * s.brake + .02; }
      else {
        const { P, E, y3, tw } = chain[d], u = l.u, k = Math.min(2, u | 0), w = u - k, a = P[k], c = P[k + 1], e = u < 1.5 ? mix(E[0], E[1], clamp(u - .5, 0, 1)) : mix(E[1], E[2], clamp(u - 1.5, 0, 1)), hand = u > 2 ? (u - 2) : 0, prim = l.row === 0 || l.row >= 6 && l.row <= 8 || l.under && u > 2;
        // 깃이 뻗는 방향: 몸 쪽은 뒤로, 손끝은 손을 따라 바깥으로
        const an = prim ? mix(.10, 1.10 + y3 * 1.0, Math.pow(hand, .72)) : mix(-.16, .10, clamp(u / 2, 0, 1)), le = l.row >= 1 && l.row < 6 || l.under && u <= 2 ? 0 : 0; o.x.set(-Math.cos(an), 0, d * Math.sin(an)); const ce = Math.cos(e), se = Math.sin(e); o.y.set(0, ce, -d * se); o.x.set(o.x.x, o.x.z * d * se, o.x.z * ce); const pit = tw * (.35 + .3 * u) - .03; o.x.y += pit * -.35 * Math.abs(o.x.x); o.x.normalize(); o.y.addScaledVector(o.x, -o.y.dot(o.x)).normalize();
        const v = l.lift ?? 0, ahead = l.row === 0 || l.row === 1 ? .002 : .008 + .0045 * ((l.row - 2) % 4) * (l.row > 5 && l.row < 9 ? .7 : 1); o.p.set(mix(a[0], c[0], w) + ahead * (l.under ? -.35 : 1), mix(a[1], c[1], w), mix(a[2], c[2], w)).addScaledVector(o.y, v + (l.row === 0 ? -.0010 * l.t * 3 : l.row === 1 ? .0008 * (1 - l.t) : 0)); b = (amp * -.34 * Math.cos(s.flap - .4) * (prim ? 1 : .35) + .10 * (1 - amp) * (prim ? hand : .2)) * (l.row < 2 ? 1 : .4) + s.brake * .10;
        if (f > .001) { // 접은 날개
          const q = l.row, len = l.F[0], out = (x, th, r, v) => { r += F.girth * Math.max(.0290, x > .03 ? mix(.0365, .0300, step01(.03, .06, x)) : mix(.0290, .0365, step01(-.11, .0, x))) - (F.taper ?? 0) * step01(-.06, -.17, x); return v.set(x, .001 + r * Math.cos(th), d * r * Math.sin(th)); }; let x, th, lay, xt, tt, rt;
          if (q === 0) { x = F.wrist - .004 * l.t; th = 1.62 + .10 * l.t; lay = .0024 - .0012 * l.t; xt = x - len; tt = mix(1.45, 1.12, l.t); rt = mix(-.004, -.013, l.t); } else if (q === 1) { x = mix(-.012, .004, l.t); th = mix(.50, 1.50, l.t); lay = .0034 + .0006 * Math.sin(i); xt = x - len; tt = mix(.52, 1.36, l.t); rt = -.004; } else if (l.under) { x = .02; th = 1.5; lay = -.010; xt = x - len; tt = 1.5; rt = -.012; }
          else { const row = q > 5 && q < 9 ? q - 4 : q === 12 ? 2 : q, hh = q > 5 ? 1 : l.t, fr = (row - 2) / 3; x = mix(.008, .045, fr) + .010 * Math.sin(hh * 2.6) - .006; th = mix(.42, 1.78, q > 5 ? mix(.86, 1, l.t) : l.t * .94); lay = .0044 + .0012 * (row - 2) - (q > 5 ? .004 : 0); xt = x - len; tt = th * .97; rt = lay - .0030; }
          out(x, th, lay, o.q); out(xt, tt, rt, o.u).sub(o.q).normalize(); o.v.set(0, Math.cos(th), d * Math.sin(th)); o.v.addScaledVector(o.u, -o.v.dot(o.u)).normalize(); o.p.lerp(o.q, f); o.x.lerp(o.u, f).normalize(); o.y.lerp(o.v, f); o.y.addScaledVector(o.x, -o.y.dot(o.x)).normalize(); b *= 1 - f; b -= .015 * f;
        }
      }
      o.z.crossVectors(o.x, o.y); const m = i * 16; I[m] = o.x.x; I[m + 1] = o.x.y; I[m + 2] = o.x.z; I[m + 4] = o.y.x; I[m + 5] = o.y.y; I[m + 6] = o.y.z; I[m + 8] = o.z.x; I[m + 9] = o.z.y; I[m + 10] = o.z.z; I[m + 12] = o.p.x; I[m + 13] = o.p.y; I[m + 14] = o.p.z; I[m + 15] = 1; bd[i] = b;
    }
    this.wing.instanceMatrix.needsUpdate = this.bend.needsUpdate = true;
  }
  eye(out) { return out.set(...this.F.look).multiplyScalar(this.F.size); }
}
// 새의 표에 적는 것. 자리는 [앞, 위, 옆][m]이고 size를 곱하기 전의 값이다
//   size 전체의 배율   neck head tail thigh tarsus foot 관절   eye 눈알   look 눈으로 볼 때의 카메라   bald 깃을 심지 않는 눈둘레   lid 눈둘레의 색   face 깃이 끝나는 부리 앞   up 앉아 있을 때 목을 빼는 만큼   sole 발목에서 바닥까지   cuts 깃이 눈을 덮지 않게 비우는 공 [자리, 반지름]
//   tuck 날 때 접은 다리의 각도(넓적다리, 정강이, 발)와 정강이를 줄이는 배율   beat 초당 날갯짓 [느릴 때, 세게 칠 때]   rump 꼬리깃이 나는 자리   fan 꼬리를 접었을 때 벌어진 정도
//   girth 접은 날개를 얹는 몸통의 굵기   taper 그 굵기가 꼬리 쪽에서 줄어드는 만큼   wrist 접은 날개의 끝깃이 시작하는 자리   long 앞날 쪽으로 치우치지 않는 깃을 고르는 셰이더의 조건
//   wing 날개: root 어깨, arm 위팔 아래팔 손의 길이, yaw 폈을 때 꺾인 각도, lift 들린 각도, sag 활공할 때 끝이 처지는 각도, stiff 세게 칠 때 펴지는 정도, swing 치는 폭
//   rods(J) 살의 막대   paint(Rn) 자리마다 [색, 깃의 무늬, 깃의 크기]   kinds 깃의 무늬를 그리는 셰이더   shaft shade 깃대의 색과 깃의 그늘   soft 깃마다의 밝기 차이   under 깃 밑 살의 밝기   matte 윤기   parts 부리와 눈과 발   feathers(put) 날개와 꼬리의 깃
//   골라 쓰는 것: mesh 살의 그물눈   tries 깃을 심어 보는 횟수   lay(p, n, d) 겉깃이 눕는 쪽 d를 고친다   stance { q, h, tail } 앉았을 때 몸을 더 세우고 들고 꼬리를 드는 값   hock -1이면 앉았을 때 발목이 뒤로 꺾인다   snap 올려 칠 때 빨라지는 정도   bones(목록) 뼈를 더하거나 바꾼다   move(R, s, S, dt) 관절을 다 돌린 뒤 덧붙이는 몸짓
//   매끈한 몸: hull 머리에서 꼬리까지의 마디(rods 대신)   chain hull의 여섯째 값이 가리키는 뼈의 차례   skin 몸을 칠하는 셰이더(paint와 겉깃 대신)   horn 부리를 칠하는 셰이더   iris 홍채의 색
//   막 날개: vane(feathers 대신). t 어깨 0 손목 1, h 손목 0 손끝 1, q 앞날 0 깃 끝 1. 길이는 [m], 각은 라디안
//     n [팔의 깃, 첫째날개깃]의 수   len lead 뼈에서 깃 끝까지, 앞날까지의 길이   an [어깨, 손목, 손끝(손뼈에서 벗어나는 각), 부채가 펴지는 빠르기]   curve 뒤로 휘는 각   camber thick 단면의 휨과 두께   notch [깃 끝 사이가 파이는 깊이(길이의 배수), 날카로움]   rise 깃 끝이 위로 휘는 정도
//     rows lining 윗면과 아랫면의 덮깃 줄 [팔에서 끝나는 q, 손에서 끝나는 q, 깃의 수, 둥근 정도]   paint 깃을 칠하는 셰이더   seam layer mottle 깃 사이의 금, 덮깃의 그늘, 깃마다의 밝기 차이   shut 접을 때 오므리는 각   droop twist pitch wrist 끝의 처짐, 칠 때의 비틀림, 들린 각, 손목이 둥근 정도
//     fold 접은 자리: arm(t, q) hand(h, q)가 [앞, 몸 둘레의 각(0 등, π 배), 몸에서 뜬 높이]를, body(x)가 그 자리의 둘레 [위, 위로, 아래로, 옆으로]를 준다(null이면 hull에서). cross [왼쪽을 얹는 높이, 끝을 가운데로 모으는 만큼]
//     tail { n 깃의 수, at 뿌리의 자리, base 뿌리의 반너비, len(가운데 0 가장자리 1), fan [접었을 때, 폈을 때], notch, arch, bend, drop 멈출 때 기우는 각 }
// ── 황조롱이(수컷). 몸길이 약 34cm, 날개를 펴면 약 76cm. 등은 검은 점이 있는 적갈색, 머리와 꼬리는 청회색, 꼬리 끝에 검은 띠
const YEL = [.720, .440, .030], RUST = [.270, .108, .046], GREY = [.185, .203, .236], BUFF = [.600, .420, .260], CREAM = [.700, .570, .400], CERE = [.780, .470, .020];
// 접은 날개를 얹을 몸통의 둘레: 앞, 가운데의 높이, 위로, 아래로, 옆으로. 허리 뒤는 앉아서 들어 올린 꼬리의 윗면을 따라간다
const KBODY = [[.070, 0, .039, .025, .031], [.050, 0, .0415, .038, .0385], [.030, 0, .0400, .041, .0400], [.000, 0, .0365, .038, .0360], [-.030, 0, .0355, .036, .0385], [-.060, 0, .0250, .022, .0295], [-.085, .002, .0165, .010, .0175], [-.110, .010, .0070, .006, .0150], [-.225, .043, .0045, .005, .0130]];
const KESTREL = {
  size: 1, neck: [.050, .008, 0], head: [.086, .016, 0], tail: [-.098, .006, 0], thigh: [-.012, -.018, .017], tarsus: [-.022, -.054, .019], foot: [-.012, -.0945, .019], eye: [.1062, .0222, .0122], look: [.125, .022, 0], bald: [.1080, .0212, .0138], lid: [.115, .125, .145], face: .1205, tries: 15000, under: .86, stance: { q: .24, h: .016, tail: -.41 }, up: V(-.006, .010, 0), sole: .0050, hock: -1, tuck: [-1.08, -.82, -1.33, .36], beat: [4.6, 7.2],
  wing: { root: [.040, .015, .018], arm: [.058, .076, .074], yaw: [-.30, .30, -.34], lift: .13, sag: [.05, .10], stiff: .3, swing: .58 },
  // 날개와 꼬리의 막
  vane: {
    n: [15, 10], len: (t, h) => h > 0 ? .088 + .112 * Math.pow(h, 1.12) - .012 * step01(.82, 1, h) : mix(.078, .088, step01(0, .7, t)), lead: (t, h) => h > 0 ? mix(.011, .002, step01(0, 1, h)) : mix(.014, .011, t), an: [-.10, .10, -.10, .85], curve: (t, h) => .22 * h, camber: (t, h) => h > 0 ? mix(.060, .014, h) : .065, thick: (t, h) => h > 0 ? mix(.0046, .0010, Math.sqrt(h)) : mix(.0075, .0046, t), notch: (t, h) => [h > 0 ? mix(.040, .085, h) : .040, 2.4],
    rows: [[.60, .46, 24, .06], [.43, .32, 28, .055], [.30, .22, 33, .045], [.19, .14, 40, .035], [.10, .07, 46, .025]], lining: [[.54, .42, 24, .06], [.36, .28, 30, .05], [.21, .15, 38, .04]],
    paint: `vec3 rust=vec3(.270,.108,.046)*(1.+n1*.25), dark=vec3(.040,.031,.028)*(1.+n1*.3), cream=vec3(.66,.55,.40), ink=vec3(.022,.018,.017);
      if(tail>.5){ c=top>.5?vec3(.185,.203,.236)*(1.+n1*.15):vec3(.40,.41,.42); c=mix(c,ink,smoothstep(.0085,.0097,tip)*smoothstep(.0350,.0335,tip)); c=mix(c,vec3(.80,.76,.71),smoothstep(.0097,.0085,tip)); }
      else { float sp=smoothstep(1.,.72,length(vec2((rf-.5)*mix(2.0,4.6,smoothstep(.004,.009,rl)),(rl-.0052)/.0036)))*step(mod(rid+row,2.),.5)*step(.10,hs1(rid+7.));
        if(top>.5){ float out1=smoothstep(1.75,2.15,u+.10*(rn-.5)), inn=step(id,3.5);
          if(row>.5){ c=mix(rust,mix(dark,rust,.30*step(1.5,row)),out1*smoothstep(4.6,2.2,row)); c=mix(c,ink,sp*(1.-out1)*step(row,3.5)); }
          else { c=mix(dark,rust,inn*(1.-hand)); c=mix(c,ink,inn*(1.-hand)*sp); c=mix(c,vec3(.42,.30,.21),smoothstep(.0016,.0006,tip)*(1.-inn)*(1.-.6*h)*smoothstep(.22,.10,px)); } }
        else { float l=q*len, bar=smoothstep(.20,.27,abs(fract(l/mix(.0125,.0145,h)+.1+rn*.06)-.5)*1.); vec3 pale=mix(cream,vec3(.62,.58,.52),.5);
          if(row>.5){ c=cream*1.05; c=mix(c,ink*1.6,sp*.85*step(row,2.5)); }
          else { float end=smoothstep(mix(.016,.075,h*h),mix(.010,.040,h*h),tip); c=mix(pale,vec3(.13,.105,.09),bar*.88*smoothstep(1.,.62,abs(z+.1))); c=mix(c,vec3(.10,.085,.078),end); } } }`,
    fold: { cross: [.0010, .0095], body: x => girth(KBODY, x),
      arm: (t, q) => [mix(.030 + .027 * Math.sin(Math.PI * (.10 + .72 * t)), mix(-.088, -.082, t), q), mix(mix(.12, 1.80, Math.pow(t, .8)), mix(.08, .80, t), step01(0, 1, q)), mix(-.0040, .0040, step01(0, .16, q)) + .0022 * Math.sin(Math.PI * q) * (1 - .5 * t) - .0014 * step01(.6, 1, q) - .0075 * step01(.14, 0, t)],
      hand: (h, q) => [mix(mix(.0452, -.004, h), mix(-.082, -.222, Math.pow(h, .75)), q), mix(1.80 + .12 * h, mix(.80, 1.50, Math.pow(h, 1.1)), step01(0, 1 - .1 * h, q)), mix(-.0040, .0040, step01(0, .16, q + h * .25)) + .0011 * Math.sin(Math.PI * q) - .0014 * step01(.6, 1, q) - .0018 * step01(0, .18, h) * step01(.1, .4, q)] },
    tail: { n: 12, at: [-.086, .0060], base: .0100, len: a => .172 - .030 * Math.pow(a, 1.8), fan: [.15, .66], notch: [.020, 2.4], arch: -.0040 }
  },
  cuts: [1, -1].map(s => [.1098, .0214, .0172 * s, .0063]),
  rods(J) {
    const B = [[0, [.036, -.004, 0], [-.030, -.003, 0], .0325, .0272, 1.04], [0, [-.030, -.002, 0], [-.098, .006, 0], .0262, .0095, 1.12], [0, [.054, .004, 0], [.030, -.004, 0], .0285, .0325, 1.02], [0, [.044, .013, 0], [-.03, .011, 0], .0240, .0205, 1.26], [1, [.052, .008, 0], [.080, .015, 0], .0262, .0205], [2, [.088, .0200, 0], [.0965, .0222, 0], .0186, .0178, 1], [2, [.098, .0175, 0], [.1060, .0165, 0], .0140, .0080, .94]];
    for (const s of [1, -1]) { const q = s > 0 ? 'L' : 'R'; B.push([J['thigh' + q], [-.014, -.014, .0155 * s], [-.021, -.046, .019 * s], .0175, .0080], [J['thigh' + q], [-.021, -.046, .019 * s], [-.022, -.057, .019 * s], .0070, .0042]); B.push([2, [.0980, .0300, .0098 * s], [.1095, .0266, .0106 * s], .0052, .0034]); }
    return B;
  },
  paint: Rn => (x, y, z, ny) => {
    const az = Math.abs(z), leg = Math.hypot(x + .018, (y + .030) * .55, az - .017) < .0165 && y < -.024 || y < -.0405; if (leg) return [mix3(BUFF, CREAM, .45), 0, mix(.0125, .0085, step01(-.040, -.056, y))];
    if (x > .066) {      // 머리: 청회색 정수리, 크림색 뺨과 멱, 눈 앞에서 뺨으로 흘러내리는 검은 콧수염
      const cap = step01(.0085, .0145, y - .25 * Math.max(0, .098 - x) + .10 * Math.max(0, x - .104)), dx = x - .1045 + (.0175 - y) * .28, st = Math.exp(-((dx / mix(.0030, .0046, step01(.012, .002, y))) ** 2)) * step01(.0205, .0165, y) * step01(-.0045, .0010, y) * step01(.0055, .0085, az), brow = Math.exp(-(((x - .1085) / .0070) ** 2) - (((y - .0275) / .0022) ** 2)) * step01(.005, .008, az) * .20;
      let c = mix3(CREAM, GREY, cap); c = mix3(c, [.052, .054, .064], Math.min(1, st * 1.5 + brow)); return [c, 0, mix(.0105, .0046, step01(.068, .098, x))]; }
    const back = step01(-.16, .16, ny - .06 + (Rn() - .5) * .05 + .10 * step01(.02, .06, x) + .28 * step01(-.045, -.075, x)) * step01(-.018, -.010, y), rump = step01(-.045, -.075, x), low = step01(-.035, -.080, x), chest = step01(.052, .064, x), top = mix3(mix3(RUST, GREY, rump), GREY, step01(.057, .070, x)), belly = mix3(mix3(BUFF, RUST, .10 * step01(-.6, .1, ny)), CREAM, Math.max(low, chest * .8));
    if (back > .5) return [mix3(belly, top, step01(.10, .80, back)), rump > .5 || x > .061 || back < .72 ? 0 : 1, mix(mix(.0130, .0175, step01(.5, .95, back)), .0120, step01(-.070, -.092, x))];
    return [mix3(belly, top, step01(.10, .80, back)), low > .6 || chest > .7 || back > .25 ? 0 : 2, mix(.0125, .0150, step01(.06, .0, x))]; },
  lay: ([x, y], n, d) => { if (y < -.034 && x < .004 && x > -.040) d.set(-.30, -1, 0); const f = step01(.45, .85, n[0]); if (f > 0) d.set(-1 + f * .7, x > .095 && y > .017 ? f : -f, 0); },
  kinds: `if(k==1.){ float y=(t-.77)*2.3, d=length(vec2(u*mix(.80,1.9,smoothstep(.05,-.45,y)),y)); dk=smoothstep(.37,.30,d)*step(.16,rn); }
  else if(k==2.){ float y=(t-.75)*1.9, d=length(vec2(u*mix(1.2,2.8,smoothstep(.05,-.45,y)),y)); dk=smoothstep(.38,.28,d)*step(.30,rn)*.92; }`,
  parts(S, J) {
    const horn = x => mix3([.150, .175, .225], [.016, .016, .020], step01(.1200, .1275, x)), beak = x => x < .1202 ? CERE : horn(x); S.tube([[.1090, .0184, 0, .0060, .0060], [.1160, .0187, 0, .0053, .0052], [.1195, .0184, 0, .0048, .0043], [.1240, .0166, 0, .0040, .0031], [.1274, .0132, 0, .0026, .0018], [.1283, .0099, 0, .0012, .0009], [.1277, .0075, 0, .0002, .0002]], J.head, beak, 1, 16, 5).tube([[.1090, .0133, 0, .0028, .0056], [.1150, .0131, 0, .0025, .0045], [.1200, .0126, 0, .0021, .0032], [.1240, .0124, 0, .0007, .0011]], J.head, x => x < .1180 ? CERE : [.085, .095, .120], 1, 12, 4);
    const er = .0056, gz = .62, ec = Math.cos(gz), es = Math.sin(gz);
    for (const s of [1, -1]) { const q = s > 0 ? 'L' : 'R', e = [.1062, .0222, .0122 * s], T = J['tarsus' + q], F = J['foot' + q], z = .019 * s, ring = (r, w, o) => new THREE.TorusGeometry(r, w, 8, 28).rotateY(gz * s).translate(e[0] + es * o, e[1], e[2] + ec * o * s); S.add(ball(...e, er, 24, 16), J.head, [.018, .009, .005], 3, (x, y, w) => { const a = (x - e[0]) / er, b = (w - e[2]) * s / er; return [a * ec - b * es, (y - e[1]) / er, a * es + b * ec]; }); S.add(ring(.0050, .00085, .0028), J.head, CERE, 1).add(new THREE.SphereGeometry(1, 8, 6).scale(.0011, .0008, .0006).translate(.1190, .0203, .0040 * s), J.head, [.05, .03, .01], 1);
      S.tube([[.1145, .0246, .0085 * s, .0004, .0005], [.1120, .0261, .0121 * s, .0010, .0013], [.1070, .0276, .0149 * s, .0011, .0016], [.1010, .0282, .0157 * s, .0009, .0013], [.0950, .0285, .0158 * s, .0003, .0004]], J.head, [.150, .165, .192], 0, 8, 4);
      S.tube([[-.0225, -.050, z, .0036], [-.0215, -.057, z, .0036], [-.0180, -.070, z, .0028], [-.0140, -.086, z, .0027], [-.0120, -.0945, z, .0036]], T, YEL, 2, 9, 3); for (const [a, l, w] of [[0, .026, .0030], [.62, .020, .0027], [-.62, .021, .0027], [Math.PI, .013, .0028]]) { const c = Math.cos(a), k = Math.sin(a), u = (t, y, r) => [-.012 + c * l * t, y, z + k * l * t, r]; S.tube([u(0, -.0945, w), u(.35, -.0945, w * .95), u(.75, -.0960, w * .85), u(1, -.0968, w * .8)], F, YEL, 2, 8, 3).tube([u(.94, -.0958, w * .62), u(1.18, -.0950, w * .5), u(1.38, -.0980, .0002)], F, [.018, .016, .016], 1, 7, 3); } }
  }
};
export class Kestrel extends Bird { static FORM = KESTREL; static KIND = { mode: 'fly', name: '황조롱이', r: .40, high: .085, dist: 1.75, fov: 46, tilt: .10, look: .20, shade: .62, stoop: true }; }

// ── 괭이갈매기(여름 깃의 어른새). 몸길이 약 47cm, 날개를 펴면 약 1.25m. 등과 날개는 짙은 잿빛, 날개 끝과 꼬리의 넓은 띠는 검은색, 노란 부리의 끝에 검은 띠와 붉은 점
const LEG = [.600, .420, .040], INK = [.018, .018, .020];
const GULL = {
  size: 1.55, neck: [.050, .004, 0], head: [.088, .019, 0], tail: [-.080, .004, 0], thigh: [-.010, -.020, .015], tarsus: [-.016, -.0514, .017], foot: [-.010, -.0940, .017], eye: [.1075, .0310, .0150], look: [.138, .030, 0], up: V(-.010, .006, 0), sole: .0034, hock: -1, tuck: [-1.58, -.10, -1.42, .38], beat: [2.7, 3.7], iris: '.86,.76,.36',
  move(R, s, S, dt) { const k = s.sit = ease(s.sit ?? 0, 1 - (S.air ?? 1), dt, .14); R.neck.rotation.z += .24 * k; R.head.rotation.z -= .22 * k; },      // 앉으면 목을 세워 머리를 가슴 위로 당긴다
  // 머리에서 꼬리까지의 마디: 앞, 위, 위로, 아래로, 옆으로의 굵기, 뼈(0 꼬리 1 몸 2 목 3 머리)
  hull: [[.1255, .0225, .0020, .0020, .0020, 3], [.1240, .0225, .0058, .0056, .0052, 3], [.1190, .0235, .0105, .0095, .0092, 3], [.1110, .0250, .0155, .0145, .0142, 3], [.1010, .0250, .0190, .0185, .0178, 3], [.0890, .0230, .0200, .0215, .0192, 2.8], [.0760, .0180, .0195, .0245, .0200, 2.4], [.0620, .0110, .0210, .0285, .0235, 2], [.0460, .0040, .0245, .0335, .0290, 1.5], [.0260, -.0010, .0275, .0370, .0335, 1.22], [.0020, -.0020, .0275, .0355, .0340, 1.04], [-.0220, -.0010, .0250, .0325, .0320, 1], [-.0460, .0010, .0210, .0260, .0275, 1], [-.0680, .0030, .0160, .0190, .0215, .7], [-.0880, .0050, .0110, .0125, .0160, .3], [-.1060, .0070, .0060, .0065, .0115, 0], [-.1200, .0080, .0008, .0010, .0060, 0]],
  // 등의 잿빛: 목덜미와 허리에서 둥글게 끝난다
  skin: `float s0=.0062; vec2 sc=vec2(-p.x,atan(p.z,p.y+.004)*.030); float bx=p.x+n1*.004, side=smoothstep(.0315,.0290,az), m=smoothstep(.052-az*az*22.,.0495-az*az*22.,bx)*smoothstep(-.0745+az*az*26.,-.072+az*az*26.,bx)*smoothstep(.0045,.0085,p.y+n2*.002)*side;
      c=vec3(.760,.765,.760); c*=1.+n2*.05+n1*.03; c=mix(c,c*vec3(.90,.92,.95),smoothstep(.2,-.9,ny)*.5); c=mix(c,vec3(.118,.126,.148)*(1.+n2*.14),m);
      float sz=mix(.0040,.0075,smoothstep(.10,.03,p.x)); c*=1.-scales(sc,sz)*mix(.055,.16,m); { vec3 e=vec3(p.x-.1075,p.y-.0310,0.); c*=1.-.30*exp(-dot(e/vec3(.0085,.0052,1.),e/vec3(.0085,.0052,1.)))*step(.006,az); }`,
  horn: `float s=p.x+(p.y-.022)*.12, n0=texture2D(uN,p.xy*40.).r-.5; c=mix(vec3(.700,.470,.035),vec3(.740,.530,.090),smoothstep(.021,.026,p.y)); c=mix(c,vec3(.016,.015,.016),smoothstep(.1405,.1418,s+n0*.0012)); c=mix(c,vec3(.600,.030,.018),smoothstep(.1500,.1514,s+n0*.0014)); c*=mix(.35,1.,smoothstep(.0,.0007,abs(p.y-vK.g)));`,
  wing: { root: [.040, .014, .016], arm: [.082, .100, .076], yaw: [-.22, .40, -.40], lift: .24, sag: [.09, .26], stiff: .7, swing: .52 },
  vane: {
    n: [20, 10], len: (t, h) => h > 0 ? .080 + .098 * Math.pow(h, 1.15) : mix(.084, .080, t), lead: (t, h) => h > 0 ? mix(.013, .0025, step01(0, 1, h)) : mix(.016, .013, t), an: [-.12, .10, -.10, .85], curve: (t, h) => .30 * h, camber: (t, h) => h > 0 ? mix(.055, .012, h) : .060, thick: (t, h) => h > 0 ? mix(.0052, .0012, Math.sqrt(h)) : mix(.0085, .0052, t), notch: (t, h) => [h > 0 ? mix(.040, .060, h) : .024, 2.4],
    rows: [[.62, .50, 26, .05], [.44, .34, 32, .045], [.31, .23, 38, .035], [.20, .14, 46, .028], [.11, .07, 52, .02]], lining: [[.52, .42, 26, .05], [.34, .28, 34, .04], [.20, .15, 42, .03]],
    paint: `vec3 g=vec3(.118,.126,.148)*(1.+n1*.22), ink=vec3(.020,.019,.021);
      if(tail>.5){ c=vec3(.74); float b=.42+.05*z*z; c=mix(c,ink*1.4,smoothstep(b-.012,b+.012,q)*smoothstep(.0035,.0048,tip)); }
      else { float qb=mix(1.02,.10,smoothstep(.18,.92,h)), b=hand*smoothstep(.15,.3,h)*smoothstep(qb-.10,qb+.10,q); if(top>.5){ c=g*(row>.5?1.+.05*(rn-.5):1.06); c=mix(c,ink,b); } else { c=row>.5?vec3(.70,.71,.71):vec3(.36,.375,.40); c=mix(c,vec3(.62),hand*0.); c=mix(c,ink*1.8,b*(row>.5?smoothstep(.6,1.,h)*.5:1.)); }
        float ww=mix(mix(.0085,.0125,smoothstep(.2,.7,u)),.0012,smoothstep(.0,.35,h)*hand); c=mix(c,vec3(.74),smoothstep(ww+.0010,ww-.0010,mix((1.-q)*len,tip,.35+.65*hand))*step(row,.5)*(1.-smoothstep(.70,.85,h))); }`,
    fold: { cross: [.0014, .0125], body: x => x > -.085 ? null : [mix(.0048, .0060, step01(-.085, -.19, x)), mix(.0116, .0095, step01(-.085, -.18, x)), .012, mix(.0165, .0125, step01(-.085, -.20, x))],
      arm: (t, q) => [mix(mix(.024, .046, Math.sin(t * Math.PI * .5)), mix(-.106, -.084, t), q), mix(mix(.22, 1.95, Math.pow(t, .85)), mix(-.10, 1.18, t), step01(0, 1, q)), -.0016 - .0016 * t + (.0040 + .0016 * t) * step01(0, .16, q) + .0030 * Math.sin(Math.PI * Math.min(1, q * 1.2)) * (1 - .8 * t) + .0012 * (1 - t)],
      hand: (h, q) => [mix(mix(.040, .006, h), mix(-.080, -.204, Math.pow(h, .62)), q), mix(1.95 + .05 * h, mix(.02, 1.60, h ** 2.6), step01(0, .85, q)), mix(-.0050 + .0074 * step01(0, .16, q), .0002, step01(0, .15, h))] },
    tail: { n: 12, at: [-.082, .0065], base: .0090, len: a => .080 - .003 * a * a, fan: [.10, .95], notch: [.028, 2.6], arch: -.0035 }
  },
  parts(S, J) {
    // 부리: 위는 끝이 갈고리처럼 굽고, 아래는 끝 가까이에서 모가 진다. aK의 둘째 값은 위아래가 만나는 높이
    const gape = [0, .0212, 0]; S.add(hull([[.1165, .0215, .0076, .0010, .0066], [.1220, .0215, .0064, .0010, .0053], [.1290, .0212, .0055, .0010, .0040], [.1370, .0209, .0051, .0010, .0033], [.1440, .0206, .0047, .0010, .0028], [.1500, .0202, .0038, .0012, .0022], [.1540, .0194, .0027, .0018, .0015], [.1562, .0180, .0015, .0016, .0008], [.1568, .0168, .0003, .0003, .0002]], null, 4, 16).g, J.head, gape, 6).add(hull([[.1170, .0208, .0010, .0060, .0054], [.1230, .0206, .0010, .0047, .0044], [.1310, .0202, .0010, .0040, .0034], [.1390, .0200, .0010, .0044, .0028], [.1435, .0200, .0010, .0043, .0024], [.1490, .0200, .0008, .0024, .0014], [.1525, .0200, .0003, .0003, .0003]], null, 4, 16).g, J.head, gape, 6);
    for (const s of [1, -1]) {
      const q = s > 0 ? 'L' : 'R', e = [.1075, .0310, .0116 * s], T = J['tarsus' + q], H = J['thigh' + q], F = J['foot' + q], z = .017 * s, fy = -.0945, r = .0048;
      // 눈: 살짝 앞을 보는 눈알, 가는 붉은 눈테, 위를 덮어 매섭게 보이는 눈두덩
      S.add(ball(...e, r, 24, 18), J.head, [0, 0, 0], 7, (x, y, w) => [(x - e[0] - .0006) / r * 1.02, (y - e[1]) / r * 1.02, (w - e[2]) * s / r]);
      S.add(new THREE.TorusGeometry(.0041, .00048, 8, 28).rotateY(.36 * s).rotateX(-.22 * s).translate(e[0] + .0008, e[1] + .0002, e[2] + .0027 * s), J.head, [.50, .050, .020], 1);
      S.add(new THREE.SphereGeometry(1, 24, 14, 0, TAU, 0, 1.12).scale(.0066, .0051, .0045).rotateZ(-.22).translate(e[0] - .0006, e[1] + .0004, e[2] + .0002 * s), J.head, [1, 1, 1], 0);
      S.tube([[-.007, -.014, .013 * s, .0070, .0070], [-.0095, -.025, .0146 * s, .0104, .0090], [-.0143, -.0415, z, .0060, .0052], [-.0157, -.0480, z, .0036, .0034], [-.0162, -.0520, z, .0026, .0026]], H, [1, 1, 1], 0, 16, 4);
      S.tube([[-.0162, -.0495, z, .0025], [-.0160, -.0530, z, .0028], [-.0145, -.0640, z, .0021], [-.0110, -.0860, z, .0021], [-.0095, -.0915, z, .0027], [-.0090, -.0942, z, .0028]], T, LEG, 2, 10, 3);
      // 세 발가락 사이에 물갈퀴
      const tip = [[.60, .029], [0, .034], [-.60, .029]].map(([a, l]) => [-.008 + Math.cos(a) * l, fy - .0010, z + Math.sin(a) * l]); for (const p of tip) S.tube([[-.008, fy, z, .0026], [(p[0] - .008) / 2, fy + .0004, (p[2] + z) / 2, .0021], [p[0], p[1], p[2], .0013]], F, LEG, 2, 7, 3).tube([[p[0], p[1], p[2], .0011], [p[0] + .003, p[1] - .0004, p[2] + (p[2] - z) * .09, .0002]], F, INK, 1, 6, 2); S.tube([[-.010, fy + .002, z, .0016], [-.017, fy + .001, z - .002 * s, .0006]], F, LEG, 2, 6, 2);
      const P = [], I = []; for (const [a, b] of [[0, 1], [1, 2]]) for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) { const u = i / 6, v = j / 4, w = u * (1 - .55 * v * (1 - v)); P.push(-.008 + (mix(tip[a][0], tip[b][0], v) + .008) * w, fy - .0002 - .0008 * u, z + (mix(tip[a][2], tip[b][2], v) - z) * w); if (i < 6 && j < 4) { const o = (a ? 35 : 0) + i * 5 + j; I.push(o, o + 5, o + 1, o + 1, o + 5, o + 6); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); S.add(g, F, LEG.map(v => v * .86), 2);
    }
  }
};
export class Gull extends Bird { static FORM = GULL; static KIND = { mode: 'fly', name: '괭이갈매기', r: .56, high: .142, dist: 2.7, near: .45, fov: 46, tilt: .10, look: .28, cast: .80, shade: .62, walk: true, float: .034, blob: [.40, .55] }; }

// ── 흑두루미(어른새). 몸길이 약 98cm, 날개를 펴면 약 1.75m. 몸은 짙은 잿빛, 머리와 목은 흰색, 이마는 검고 정수리에 붉은 살갗, 셋째날개깃이 꽁지를 덮고 늘어진다
//   목은 관절 다섯에 머리를 더한 여섯으로 굽힌다. NECK은 자세마다 마디가 땅에 대해 들린 각도이고, 앞에서부터 가슴 쪽이다
const COAL = [.030, .030, .033], SHANK = [.050, .046, .042];
const NECK = { fly: [-.05, .02, .06, .06, .02, -.04], alert: [.95, 1.42, 1.60, 1.56, 1.22, -.06], ease: [.62, 1.22, 1.62, 1.66, 1.18, -.12], peck: [-.74, -1.02, -1.18, -1.28, -1.36, -1.30], land: [.10, .24, .30, .24, .10, -.14], cry: [1.05, 1.42, 1.56, 1.56, 1.40, .95] };
const CRANE = {
  size: 2.6, neck: [.050, .006, 0], head: [.1720, .0118, 0], tail: [-.080, .006, 0], thigh: [-.016, -.016, .0165], tarsus: [-.016, -.110, .0175], foot: [-.016, -.194, .0180], sole: .0034, eye: [.1868, .0150, .0078], look: [.212, .030, 0], iris: '.40,.095,.020',
  tuck: [-1.575, -.02, -1.42], beat: [1.9, 2.5], snap: .22, drop: .75, chain: ['tail', 'body', 'neck', 'neck2', 'neck3', 'neck4', 'neck5', 'head'],
  bones: L => L.flatMap(b => b[0] === 'neck' ? [b, ['neck2', 'neck', [.0760, .0088, 0]], ['neck3', 'neck2', [.1005, .0094, 0]], ['neck4', 'neck3', [.1250, .0100, 0]], ['neck5', 'neck4', [.1490, .0106, 0]]] : b[0] === 'head' ? [['head', 'neck5', b[2]]] : [b]),
  // 머리에서 꼬리까지의 마디: 앞, 위, 위로, 아래로, 옆으로의 굵기, 뼈(0 꼬리 1 몸 2~6 목 7 머리)
  hull: [[.2002, .0110, .0022, .0024, .0022, 7], [.1990, .0111, .0044, .0044, .0040, 7], [.1945, .0118, .0078, .0066, .0063, 7], [.1890, .0124, .0104, .0084, .0081, 7], [.1830, .0127, .0119, .0102, .0098, 7], [.1760, .0122, .0121, .0113, .0104, 6.9], [.1690, .0114, .0109, .0110, .0098, 6.5], [.1600, .0109, .0088, .0094, .0085, 6], [.1490, .0106, .0085, .0088, .0082, 5.5], [.1370, .0103, .0086, .0089, .0083, 5], [.1250, .0100, .0088, .0092, .0085, 4.5], [.1128, .0097, .0093, .0098, .0090, 4], [.1005, .0094, .0101, .0108, .0098, 3.5], [.0880, .0090, .0113, .0124, .0110, 3], [.0760, .0082, .0132, .0150, .0130, 2.5], [.0630, .0066, .0164, .0195, .0166, 2], [.0500, .0044, .0205, .0254, .0214, 1.5], [.0340, .0014, .0252, .0322, .0275, 1.15], [.0120, -.0010, .0286, .0360, .0322, 1], [-.0120, -.0010, .0288, .0342, .0325, 1], [-.0360, .0006, .0258, .0278, .0290, 1], [-.0600, .0032, .0200, .0196, .0228, .9], [-.0800, .0054, .0138, .0126, .0165, .4], [-.1000, .0066, .0075, .0072, .0110, 0], [-.1180, .0074, .0008, .0010, .0050, 0]],
  // 흰 머리와 목, 검은 이마와 부리 둘레, 붉은 정수리, 짙은 잿빛 몸. 흰빛은 목덜미 쪽이 더 아래까지 내려온다
  skin: `vec2 sc=vec2(-p.x,atan(p.z,p.y+.002)*.030); float line=.0885+clamp(p.y-.0095,-.012,.012)*-.95+n1*.004+n2*.006+(texture2D(uN,vec2(p.x*7.,atan(p.z,p.y-.009)*1.1)).g-.5)*.0085, m=smoothstep(line-.0016,line+.0016,p.x), low=smoothstep(.1,-.9,ny), rear=smoothstep(-.050,-.080,p.x);
      vec3 ash=mix(vec3(.116,.114,.118),vec3(.084,.082,.085),low); ash=mix(ash,vec3(.150,.148,.152),smoothstep(.045,.085,p.x)*.7); ash=mix(ash,vec3(.036,.034,.035),rear*.85)*(1.+n1*.22+n2*.20); vec3 snow=vec3(.735,.730,.710)*(1.+n2*.06); snow=mix(snow,snow*vec3(.88,.90,.93),low*.5);
      if(p.y<-.050) ash*=mix(1.,.60,smoothstep(-.056,-.080,p.y)); float sz=mix(.0105,.0050,smoothstep(.02,.10,p.x)); c=mix(ash,snow,m)*(1.+scales(sc,sz)*mix(.42,-.09,m)*step(-.052,p.y));
      if(p.x>.168){ vec2 e=vec2(p.x-.1868,p.y-.0150); float gs=texture2D(uN,p.xz*26.+p.y*17.).g-.5, j=(n2+n1)*.0016+gs*.0030, fr=smoothstep(.1886,.1898,p.x+(p.y-.0150)*.30+j)*smoothstep(.0094,.0106,p.y+j), cap=smoothstep(.1800,.1815,p.x+j)*smoothstep(.0186,.0198,p.y+j+(p.x-.1868)*.25), rd=smoothstep(.1752,.1772,p.x+az*.30+j)*smoothstep(.1893,.1878,p.x+az*.25+j)*smoothstep(.0190,.0204,p.y+j);
        float gr=texture2D(uN,p.xz*70.+p.y*40.).r; c=mix(c,vec3(.022,.021,.022),max(fr,cap)); c=mix(c,vec3(.215,.024,.019)*mix(.35,1.25,gr),rd); c*=1.-.45*exp(-dot(e/vec2(.0052,.0042),e/vec2(.0052,.0042)))*step(.004,az); }`,
  horn: `float s=p.x, n0=texture2D(uN,p.xy*vec2(18.,60.)).r-.5; c=mix(vec3(.190,.150,.120),vec3(.400,.335,.225),smoothstep(.2005,.2190,s+n0*.004)); c=mix(c,vec3(.480,.430,.310),smoothstep(.2260,.2390,s)); c*=mix(.45,1.,smoothstep(.0,.0005,abs(p.y-vK.g-(s-.2)*-.115))); c*=1.-.6*exp(-pow((p.y-.0118)/.0006,2.))*smoothstep(.2035,.2050,s)*smoothstep(.2130,.2100,s);`,
  wing: { root: [.036, .016, .018], arm: [.070, .092, .062], yaw: [-.26, .30, -.26], lift: .13, sag: [.05, .04], stiff: .6, swing: .56, whip: .42, beat: .08 },
  vane: {
    n: [18, 10], len: (t, h) => h > 0 ? mix(.108, .148, step01(0, .72, h)) - .014 * step01(.72, 1, h) : mix(.112, .107, t), lead: (t, h) => h > 0 ? mix(.013, .003, h) : mix(.017, .013, t), an: [-.10, .06, -.12, .80], curve: (t, h) => .22 * h, camber: (t, h) => h > 0 ? mix(.060, .016, h) : .070, thick: (t, h) => h > 0 ? mix(.0055, .0012, Math.sqrt(h)) : mix(.0090, .0055, t),
    notch: (t, h) => h > 0 ? [mix(.05, .40, step01(.28, .62, h)), mix(2.2, 2.7, h)] : [.055, 2.4], rows: [[.60, .52, 20, .06], [.42, .35, 26, .05], [.29, .23, 32, .04], [.18, .14, 38, .03], [.10, .07, 44, .02]], lining: [[.52, .44, 20, .06], [.34, .28, 28, .05], [.20, .15, 36, .04]], seam: .30, layer: .42, mottle: .20,
    paint: `vec3 g=vec3(.126,.123,.126)*(1.+n1*.25), ink=vec3(.036,.034,.035); if(tail>.5) c=ink*1.25; else if(top>.5){ float d=row<.5?1.:row<1.5?mix(.38,.80,hand):row<2.5?mix(.10,.45,hand):0.; c=mix(g,ink,d); c*=row<.5?mix(1.35,.95,q):1.; } else { c=row<.5?vec3(.110,.106,.107):vec3(.145,.141,.144)*(1.+.2*(rn-.5)); c=mix(c,c*.72,hand*smoothstep(.55,1.,q)); } c*=1.+.35*min(rim,1.);`,
    fold: { cross: [.0010, .0070], body: x => x > -.085 ? null : [mix(.0055, .0040, step01(-.085, -.17, x)), mix(.0135, .0095, step01(-.085, -.17, x)), .0130, mix(.0165, .0110, step01(-.085, -.17, x))],
      arm: (t, q) => [mix(mix(.020, .040, Math.sin(t * Math.PI * .5)), mix(-.112, -.090, t), q), mix(mix(.03, 2.08, Math.pow(t, .85)), mix(.02, 1.56, t), step01(0, 1, q)), .0036 + .0050 * Math.sin(Math.PI * Math.min(1, q * 1.2)) * (1 - .5 * t) + .0012 * (1 - t) - .0050 * (1 - step01(0, .10, q))],
      hand: (h, q) => [mix(mix(.040, .002, h), mix(-.088, -.150, Math.pow(h, .7)), q), mix(2.08 + .05 * h, mix(.95, 1.60, Math.pow(h, 2.2)), step01(0, .9, q)), mix(.0024, .0002, step01(0, .15, h)) - .0050 * (1 - step01(0, .10, q))] },
    tail: { n: 12, at: [-.080, .0070], base: .0100, len: a => .070 - .006 * a * a, fan: [.13, .80], notch: [.09, 2.4], arch: -.0040, bend: -.05 }
  },
  // 15 올이 풀린 셋째날개깃
  kinds: `{ float fr=sin((t*vF.z+au*vF.w*1.6)*300.+rn*30.)*.5+.5; if(au>.66+.34*fr&&t>.22) discard; c=mix(vec3(.100,.097,.100),c,smoothstep(.04,.50,t+au*.10)); c*=mix(1.15,.85,smoothstep(.2,.8,t)); if(side<.5) c*=1.5; }`, shaft: '.60+vec3(.012,.012,.012)', shade: ['.80', '.86', '.35'], matte: '.25', long: 'true',
  parts(S, J) {
    const g = [0, .0104, 0]; S.add(hull([[.1965, .0112, .0058, .0010, .0056], [.2006, .0110, .0050, .0010, .0045], [.2079, .0100, .0040, .0010, .0034], [.2179, .0086, .0031, .0010, .0026], [.2279, .0073, .0021, .0009, .0018], [.2338, .0065, .0010, .0008, .0008], [.2352, .0063, .0002, .0002, .0002]], null, 4, 16).g, J.head, g, 6).add(hull([[.1965, .0106, .0010, .0050, .0050], [.2011, .0103, .0010, .0040, .0039], [.2088, .0094, .0010, .0031, .0030], [.2188, .0081, .0010, .0024, .0022], [.2279, .0069, .0008, .0015, .0014], [.2337, .0061, .0002, .0002, .0002]], null, 4, 16).g, J.head, g, 6);
    for (const s of [1, -1]) {
      const q = s > 0 ? 'L' : 'R', H = J['thigh' + q], T = J['tarsus' + q], F = J['foot' + q], e = [.1868, .0154, .0066 * s], r = .0029, z = .0175 * s, y0 = -.1945;
      S.add(ball(...e, r, 20, 14), J.head, [0, 0, 0], 7, (x, y, w) => [(x - e[0] - .0004) / r * 1.12, (y - e[1]) / r * 1.12, (w - e[2]) * s / r]); S.add(new THREE.TorusGeometry(.0024, .00040, 6, 22).rotateY(.32 * s).translate(e[0] + .0006, e[1], e[2] + .0021 * s), J.head, [.060, .045, .040], 1);
      // 깃 덮인 정강이 아래로 맨살의 긴 다리. 발목은 굵고, 발가락은 길다
      S.tube([[-.013, -.014, .0110 * s, .0190, .0140], [-.015, -.038, .0155 * s, .0160, .0118], [-.016, -.057, .0172 * s, .0098, .0085], [-.016, -.074, z, .0050, .0046], [-.016, -.084, z, .0030, .0029]], H, [1, 1, 1], 0, 16, 4).tube([[-.016, -.076, z, .0031], [-.016, -.094, z, .0027], [-.016, -.105, z, .0035], [-.016, -.1105, z, .0041], [-.016, -.1150, z, .0028]], H, SHANK, 2, 9, 3).tube([[-.0155, -.106, z, .0034], [-.0155, -.1115, z, .0039], [-.0160, -.1200, z, .0029], [-.0160, -.1500, z, .0024], [-.0160, -.1820, z, .0025], [-.0155, -.1935, z, .0034]], T, SHANK, 2, 9, 3);
      for (const [a, l] of [[.02, .0350], [.56, .0290], [-.54, .0275]]) { const c = Math.cos(a), k = Math.sin(a), u = (t, y, r) => [-.0150 + c * l * t, y0 + y, z + k * l * t, r]; S.tube([u(0, .0002, .0028), u(.33, -.0006, .0021), u(.66, -.0010, .0019), u(.95, -.0014, .0015)], F, SHANK, 2, 7, 3).tube([u(.93, -.0010, .0013), u(1.12, -.0022, .0002)], F, COAL, 1, 6, 2); } S.tube([[-.0170, y0 + .0030, z, .0020], [-.0275, y0 + .0004, z - .002 * s, .0007]], F, SHANK, 2, 6, 2);
    }
  },
  // 셋째날개깃만 한 장씩 만든다. u: 날개를 따라간 자리(0 어깨, 1 팔꿈치)
  feathers(put) { for (const s of [1, -1]) for (let i = 0; i < 15; i++) { const t = i / 14; put({ s, row: 14, u: .15 + .95 * t, t }, .110 + .044 * Math.sin(Math.PI * Math.pow(t, .8)) - .012 * (i % 3 === 1), mix(.0150, .0125, t), 2.8, 0, 15, 1, [.046, .044, .045], -s); } }
};
const QB = new THREE.Quaternion(), QC = new THREE.Quaternion(), AY = V(0, 1, 0), AZ = V(0, 0, 1), SPINE = ['neck', 'neck2', 'neck3', 'neck4', 'neck5', 'head'], REST = { air: 1, flap: 0, brake: 0, dive: 0, tuck: 0, bank: 0 }, SHOW = {}, STATE = {}, BLANK = { peck: undefined, alert: undefined, dance: 0, open: 0, sync: undefined, pitch: undefined, level: undefined, low: 0, look: undefined, stand: null };
export class Crane extends Bird {
  static FORM = CRANE; static KIND = { mode: 'fly', name: '흑두루미', r: .62, high: .53, dist: 3.7, near: .7, fov: 46, tilt: .34, look: .20, cast: 1.1, shade: .62, walk: { pace: [.8, 2.4], ease: .3, reach: [.34, .55], room: [.45, .56], step: [.34, .40] }, wade: .18, wary: true, dash: .75, dance: true, blob: [.55, .80] };
  // 걸음: 한 바퀴(두 걸음)에 나아가는 거리와, 걸음의 자리(0~1)마다 두 발이 놓이는 곳[m]. 디딘 발은 몸이 나아간 만큼 뒤로 간다
  static gait = { stride: v => .44 + .34 * v, feet(step, v) { const D = mix(.62, .36, step01(.9, 2.2, v)), a = this.stride(v) * D / 2, m = step01(.02, .25, v); return [0, .5].map(o => { const u = (step + o) % 1, q = (u - D) / (1 - D); return u < D ? [m * (a - 2 * a * u / D), 0] : [m * mix(-a, a, step01(0, 1, q)), Math.sin(Math.PI * Math.pow(q, .8)) * (.115 + .05 * Math.min(v, 2)) * m]; }); } };
  *build() { yield* super.build(); this.R.bones[0].add(this.skin, this.wing); }      // 몸을 숙이고 뛸 때 날개도 따라가게 몸의 뼈에 붙인다
  // 상태에 더하는 것: peck 고개 숙여 쪼기, dance 춤, open 서서 날개를 편 정도(도움닫기), alert 목을 곧게 세운 정도(모두 0~1)   sync: 함께 나는 무리의 날갯짓의 때[라디안]   모두 없어도 된다
  // 가만히 서 있으면 4초 뒤부터 고개를 숙여 쪼다가, 목을 세워 둘러보기를 되풀이한다. 새의 눈으로 볼 때는 눈이 땅까지 내려가지 않게 쪼지 않는다
  rest(dt, S) {
    const s = this.s, st = S.stand; if (!st || (st.go ?? 0) > .05 || Math.abs(st.up ?? 0) > .01 || S.dance || S.open || !this.root.visible) { s.calm = 0; s.round = null; return; } s.calm = (s.calm ?? 0) + dt; if (s.calm < 4) return;
    if (!s.round || s.calm > s.round[2]) { const r = Math.sin((s.turns = (s.turns ?? 0) + 1) * 12.9898) * 43758.5453, q = r - Math.floor(r); s.round = [s.calm + 3 + 4 * q, s.calm + 5 + 5 * q, s.calm + 6.5 + 8 * q]; }      // [쪼기가 끝나는 때, 둘러보기가 끝나는 때, 다음 차례]
    if (s.calm < s.round[0]) S.peck ??= 1; else if (s.calm < s.round[1]) S.alert ??= 1;
  }
  pose(dt, S) {
    S = Object.assign(STATE, BLANK, REST, S); this.rest(dt, S); const s = this.s, { F } = this, R = this.R.at, st = S.stand, to = (k, v, q) => s[k] = ease(s[k] ?? v, v, dt, q), dance = to('dance', st ? S.dance ?? 0 : 0, .25), open = Math.max(st ? S.open ?? 0 : 1, dance > .15 ? 1 : 0) > .3, W = Object.assign(SHOW, REST, S);
    s.beat = dance > .02 ? (s.beat ?? 0) + dt * .62 : 0; const dp = s.beat * TAU, hop = dance * Math.max(0, Math.sin(dp)) ** 1.5, bow = dance * Math.max(0, -Math.sin(dp));
    if (st) { W.flap = open ? Math.max(W.flap, dance * (.12 + .50 * hop)) : 0; W.brake = open ? .1 + dance * (.55 + .45 * hop) : 0; W.dive = W.tuck = W.bank = 0; }
    // 날개와 꼬리의 상태. 올릴 때를 내릴 때보다 조금 빠르게 친다(snap)
    s.t += dt; s.amp = ease(s.amp, W.flap, dt, .14); s.flap += S.sync !== undefined ? dt * (5.2 + clamp(wrap(S.sync - s.flap), -1.5, 1.5) * 2) : dt * mix(...F.beat, clamp(W.flap, 0, 1)) * TAU * (1 + F.snap * Math.cos(s.flap)) * (s.amp > .02 || Math.sin(s.flap) > .05 ? 1 : 0); s.tuck = 0; s.fold = ease(s.fold, open ? clamp(W.dive * .42, 0, 1) : 1, dt, open ? .12 : .24); s.fan = ease(s.fan, open ? clamp(.10 + W.brake * .9 + Math.abs(W.bank) * .35, 0, 1) : .04, dt, .16); s.brake = ease(s.brake ?? 0, W.brake, dt, .18); s.tl = s.brake * F.drop;
    const t = s.t, fly = to('fly', st ? 0 : 1, .16), brake = s.brake, q0 = st ? st.q : S.pitch ?? -(S.level ?? 0) / .8, peck = to('peck', st ? S.peck ?? 0 : 0, .22), low = to('low', (S.low ?? 0) * clamp(S.brake ?? 0, 0, 1) * (st ? 0 : 1), .22), go = to('go', st?.go ?? 0, .12), run = step01(1, 2.2, go), step = (st?.step ?? 0) * TAU * 2;
    // 몸: 쫄 때는 앞으로 숙이고, 뛸 때는 낮춘다. root의 기울기(q0)에 뼈의 기울기(e)를 더한 것이 몸의 기울기다
    const nod = peck * (.86 + .14 * Math.sin(t * 5.2) * Math.sin(t * .9)), e = s.e = -.66 * nod - .12 * run + dance * (.22 * hop - .40 * bow), Q = q0 + e, bob = (1 - fly) * step01(.05, .4, go) * Math.cos(step) * .0035; R.body.rotation.set(0, 0, e); R.body.position.set(0, -.044 * nod - .014 * step01(.05, .4, go) - .009 * clamp(go - .3, 0, .8) - .010 * run - .030 * bow + .085 * hop + bob, 0); const breath = Math.sin(t * 1.9) * .006 * (1 - fly); R.body.scale.set(1, 1 + breath, 1 + breath); R.tail.rotation.set(0, 0, mix(-.10 * (1 - fly), .40, brake * fly));
    this.neck(dt, S, Q, { nod, low, run, hop, bow, step, go, fly }); this.legs(dt, S, Q, { low, hop, fly, e }); this.spread(s, W); this.plume(s, W); this.R.bones[0].updateMatrixWorld(true);
  }
  // 목: 자세마다 정한 마디의 각도를 섞고, 몸이 기울어도 머리는 제자리를 본다. 걸을 때는 머리를 한곳에 두었다가 앞으로 내민다
  neck(dt, S, Q, { nod, low, run, hop, bow, step, go, fly }) {
    const s = this.s, R = this.R.at, st = S.stand, up = s.up = ease(s.up ?? .5, clamp((S.alert ?? .35) + .4 * Math.abs(S.look?.[1] ?? 0), 0, 1), dt, .5), [ly, lp] = S.look ?? [0, 0]; s.ly = ease(s.ly ?? 0, ly, dt, .16); s.lp = ease(s.lp ?? 0, lp, dt, .16); const bobs = step01(.05, .4, go) * (1 - run) * (1 - nod) * Math.sin(step + .6), air = S.level !== undefined && !st ? Q * .45 : 0; let pc = Q, py = 0;
    for (let i = 0; i < 6; i++) {
      let c = mix(NECK.ease[i], NECK.alert[i], up); c = mix(c, NECK.fly[i] + .42 * (1 - i / 6), run); c = mix(c, NECK.cry[i], hop * .8); c = mix(c, NECK.peck[i], Math.max(nod, bow * .75)); const f = mix(NECK.fly[i] + (i < 5 ? air : air * .4), NECK.land[i], low) + (i === 5 ? 0 : s.flap ? Math.sin(s.flap + 2.6 - i * .2) * .035 * s.amp : 0); c = mix(c, f, fly) + (i < 2 ? -.13 : i < 5 ? .09 : 0) * bobs + (i === 5 ? s.lp * (1 - nod) : 0);
      const y = s.ly * (1 - nod * .8) * (fly > .5 ? [.05, .12, .22, .36, .55, 1][i] : [0, .04, .12, .26, .48, 1][i]), o = R[SPINE[i]]; o.quaternion.setFromAxisAngle(AZ, -pc).multiply(QB.setFromAxisAngle(AY, y - py)).multiply(QC.setFromAxisAngle(AZ, c)); pc = c; py = y;
    }
  }
  // 다리: 날 때는 뒤로 곧게 뻗고, 내려앉기 앞서 내린다. 서면 발을 땅에 붙이고 뒤로 꺾이는 발목을 셈한다
  legs(dt, S, Q, { low, hop, fly, e }) {
    const s = this.s, { F } = this, R = this.R.at, st = S.stand, T = F.thigh, A = T[1] - F.tarsus[1], B = F.tarsus[1] - F.foot[1], c0 = st ? Math.cos(st.q) : 1, k0 = st ? Math.sin(st.q) : 0, ce = Math.cos(e), se = Math.sin(e), b = R.body.position; const hang = s.hang = ease(s.hang ?? 0, st ? 1 : low, dt, st ? .10 : .20); s.set = ease(s.set ?? 0, st ? 1 : 0, dt, st ? .07 : .12);
    for (const [i, n] of [[0, 'L'], [1, 'R']]) {
      const u = F.tuck, sway = Math.sin(s.t * 1.3 + i) * .012, swing = .10 * Math.sin(s.t * 3.1 + i * 2.4); let th = mix(u[0] + sway, -.42 - Q * .8 + swing, hang), ta = mix(u[1], .62 + swing * .5 + i * .12, hang), fo = mix(u[2], -.50, hang), curl = 0;
      if (st) { const w = st.walk?.[i], lift = (w ? w[1] : 0) / F.size, X = mix(-.002, -.012, step01(.02, .25, st.go ?? 0)) + (i ? .006 : -.006) * (1 - step01(.02, .25, st.go ?? 0)) + (w ? w[0] / F.size : 0), Y = F.sole - st.h / F.size - (st.up ?? 0) / F.size + lift + hop * .070, x1 = X * c0 + Y * k0 - b.x, y1 = Y * c0 - X * k0 - b.y, tx = x1 * ce + y1 * se - T[0], ty = y1 * ce - x1 * se - T[1], l = Math.hypot(tx, ty), D = clamp(l, .03, A + B - .0006), g = Math.acos(clamp((A * A + D * D - B * B) / (2 * A * D), -1, 1)), a = Math.atan2(ty, tx) - g, kx = Math.cos(a) * A, ky = Math.sin(a) * A, h = Math.atan2(ty / l * D - ky, tx / l * D - kx), p = a + Math.PI / 2, v = wrap(h + Math.PI / 2 - p); curl = clamp(lift / .030, 0, 1) + hop; th = mix(th, p, s.set); ta = mix(ta, v, s.set); fo = mix(fo, (st.tilt ?? 0) - Q - p - v - curl * .85, s.set); }
      R['thigh' + n].position.copy(R['thigh' + n].home).y += .011 * (1 - hang); R['thigh' + n].rotation.set(0, 0, th); R['tarsus' + n].rotation.set(0, 0, ta); R['foot' + n].rotation.set(0, 0, fo); R['foot' + n].scale.z = mix(.30, 1, clamp(hang - curl * .45, 0, 1));
    }
  }
  // 눈으로 볼 때의 자리: 서면 머리가 높이 올라가므로 머리뼈를 따라간다
  eye(out) { const { F } = this; out.set(...F.look).sub(this.R.at.head.rest); for (let b = this.R.at.head; b?.isBone; b = b.parent) out.applyMatrix4(b.matrix); return out.multiplyScalar(F.size); }
  // 셋째날개깃: 펴면 몸 가까운 날개의 윗면에 얹히고, 접으면 등에서 꽁지를 덮으며 늘어진다
  plume(s) {
    const o = A, { P, Z, C, F } = this, I = this.wing.instanceMatrix.array, bd = this.bend.array, f = step01(.35, 1, s.fold);
    for (let i = 0; i < this.L.length; i++) {
      const l = this.L[i], d = l.s, t = l.t, c = (C[d > 0 ? 0 : 1].base + Math.round(l.u * NA / 2) * ROWS) * 3, a = c + 18, sway = Math.sin(s.t * 1.7 + t * 5 + d) * .02;      // a: 윗면의 앞에서 1/4쯤 되는 점, c: 깃 끝
      o.y.set(Z[a], Z[a + 1], Z[a + 2]); if (o.y.y < 0 && f < .5) o.y.negate(); o.p.set(P[a], P[a + 1], P[a + 2]).addScaledVector(o.y, .0014 + .0008 * (i % 3)); o.x.set(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]).normalize();
      if (f > 0) { const x = mix(-.030, .002, t) - .006 * (i % 2), th = mix(.05, 1.18, t), [y, up, , w] = girth(this.rows, x), tr = mix(.018, .026, t), tt = th * .95; o.q.set(x, y + (up + .0130) * Math.cos(th), d * (w + .0128) * Math.sin(th)); o.u.set(x - l.F[0] * .9, .008 + (.018 - .010 * t) + tr * Math.cos(tt), d * tr * Math.sin(tt)).sub(o.q).normalize(); o.v.set(0, Math.cos(th * .42), d * Math.sin(th * .42)); o.p.lerp(o.q, f); o.x.lerp(o.u, f).normalize(); o.y.lerp(o.v, f); }
      o.y.addScaledVector(o.x, -o.y.dot(o.x)).normalize(); o.z.crossVectors(o.x, o.y); const m = i * 16, k = mix(.74, 1, f); I[m] = o.x.x * k; I[m + 1] = o.x.y * k; I[m + 2] = o.x.z * k; I[m + 4] = o.y.x; I[m + 5] = o.y.y; I[m + 6] = o.y.z; I[m + 8] = o.z.x; I[m + 9] = o.z.y; I[m + 10] = o.z.z; I[m + 12] = o.p.x; I[m + 13] = o.p.y; I[m + 14] = o.p.z; I[m + 15] = 1; bd[i] = mix(-.05, mix(-.52, -.40, t) + sway, f);
    }
    this.wing.instanceMatrix.needsUpdate = this.bend.needsUpdate = true;
  }
}
const A = { x: V(), y: V(), z: V(), p: V(), q: V(), u: V(), v: V() }, turnZ = (v, r) => { const c = Math.cos(r), s = Math.sin(r), x = v.x * c - v.y * s; v.y = v.x * s + v.y * c; v.x = x; };
// 부리, 발, 눈, 살갗. aK.w: 0 살갗  1 매끈한 뿔  2 비늘이 있는 발  3 새의 눈  4 고양이의 눈  5 홍채가 옅은 새의 눈
function hardMat(std, emit, U) {
  const m = std({ roughness: .5, side: THREE.DoubleSide }, { vpars: 'attribute vec4 aK; attribute vec3 aL; varying vec4 vK; varying vec3 vP;', vert: 'vK=aK; vP=aL;', pars: 'varying vec4 vK; varying vec3 vP; ' + (U ? 'uniform float uPupil;' : 'const float uPupil=0.;'),
    albedo: '{ vec3 c=vK.rgb; float k=floor(vK.w+.5); if(k==2.){ float s=vP.y*1500.+vP.x*900., f=smoothstep(2.,.6,fwidth(s)); c*=1.-.28*f*smoothstep(.2,1.,sin(s)); } else if(k==3.){ float r=length(vP.xy); c=mix(vec3(.004),vec3(.055,.022,.008),smoothstep(.40,.55,r)*smoothstep(.98,.7,r)); } else if(k==4.){ vec2 q=vP.zy; float r=length(q), ir=step(0.,vP.x)*smoothstep(.99,.95,r), pw=mix(.10,.62,uPupil), pp=smoothstep(.06,-.03,length(vec2(q.x/pw,q.y/mix(.80,.64,uPupil)))-1.); float ray=.80+.35*texture2D(uN,vec2(atan(q.y,q.x)*1.3,r*.22)).r; vec3 i=mix(vec3(.62,.36,.045),vec3(.34,.40,.085),smoothstep(.25,.8,r))*ray*mix(1.,.38,smoothstep(.66,.90,r)); c=mix(vec3(.05,.035,.03),i,ir); c=mix(c,vec3(.003),pp*ir); } else if(k==5.){ float r=length(vP.xy); c=mix(vec3(.004),vec3(.46,.42,.27)*mix(1.,.45,smoothstep(.62,.92,r)),smoothstep(.36,.42,r)*smoothstep(.99,.93,r)); } diffuseColor.rgb=c; }',
    rough: '{ float k=floor(vK.w+.5); roughnessFactor=k==0.?.9:k==1.?.34:k==2.?.55:.06; }', emit });
  if (U) { const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); Object.assign(s.uniforms, U); }; } return m;
}

// ── 고양이. 치즈 빛깔 줄무늬에 가슴과 발이 흰 짧은 털 고양이. 어깨 높이 약 25cm, 몸길이 약 45cm(꼬리 빼고)
// 털은 같은 살갗을 털 길이만큼 조금씩 부풀려 여러 겹 그리고, 겹마다 털이 있는 자리만 남긴다. 겹이 오를수록 털이 가늘어진다
const FURV = 'attribute vec4 aD; attribute vec4 aM; attribute float aS; varying vec3 vR; varying vec4 vM; varying vec2 vH;', FUR = `float h1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
// 털 한 가닥이 남는지. s: 가닥 사이[m]
float hair(vec3 r, float s, float h){ vec3 q=r/s, c=floor(q), f=fract(q)-.5; float a=h1(c), b=h1(c+17.), e=h1(c+41.); f-=(vec3(a,b,e)-.5)*.44; float l=.45+.55*h1(c+7.); return h>l?-1.:.60*(1.-.86*h/l)-length(f); }`;
// 털빛: base 바탕(어두운 쪽, 밝은 쪽), dark 줄무늬, k 줄무늬의 세기, white 흰 털, w 흰 곳의 넓이(1이면 가슴과 발까지, 줄이면 입가와 턱만)
const CHEESE = { base: ['.560,.290,.115', '.660,.400,.195'], dark: '.330,.112,.030', k: '.70', white: '.750,.680,.590', w: '' }, MACKEREL = { base: ['.225,.185,.140', '.350,.300,.235'], dark: '.040,.031,.025', k: '.82', white: '.620,.570,.500', w: '*.72' };
// 삼색: 흰 바탕에 검은 점과 주황 점. 점은 타원 덩어리의 가장자리를 잡음으로 흩뜨린 것이고, 왼쪽과 오른쪽이 다르다. 주황 점에는 옅은 줄무늬가 비친다
const CALICO = { base: ['.560,.290,.115', '.660,.400,.195'], dark: '.330,.112,.030', k: '.42', white: '.790,.735,.655', w: '*.55', more: `
  #define BL(a,b) (1.-length((p-a)/(b)))
  float nn=n1*.95+n2*.30, bl=max(max(BL(vec3(-.115,.225,.030),vec3(.085,.075,.062)),BL(vec3(.120,.235,-.035),vec3(.062,.062,.050))),max(BL(vec3(.232,.338,.034),vec3(.036,.040,.026)),BL(vec3(-.330,p.y,p.z),vec3(.075,1.,1.)))), og=max(max(BL(vec3(.020,.240,.012),vec3(.080,.060,.060)),BL(vec3(-.090,.215,-.050),vec3(.070,.062,.040))),max(BL(vec3(.232,.340,-.034),vec3(.040,.046,.030)),BL(vec3(-.225,p.y,p.z),vec3(.055,1.,1.))));
  float wh=smoothstep(.46,.62,vM.x*.9+n2*.2); c=mix(white,c,smoothstep(.10,.18,og+nn)*(1.-wh)); c=mix(c,vec3(.030,.024,.021)*(1.+n1*.6),smoothstep(.10,.18,bl+nn*.9)*(1.-wh));` };
const COAT = T => `vec3 p=vR; float az=abs(p.z), h=vH.x, fw=length(fwidth(p))*1.1, n1=texture2D(uN,p.xy*3.1+p.z*2.).r-.5, n2=texture2D(uN,p.xz*9.+p.y*7.).g-.5, n3=texture2D(uN,p.xy*31.+p.z*23.).b-.5;
  float s0=vH.y, lv=max(0.,log2(max(fw/(s0*.85),1e-4))), l0=floor(lv), mxl=smoothstep(.25,.75,lv-l0); if(h>0.){ float a=hair(p,s0*exp2(l0),h), b=hair(p,s0*exp2(l0+1.),h); if(mix(a,b,mxl)<-.02-.10*vM.z) discard; }
  float head=smoothstep(.186,.202,p.x)*smoothstep(.262,.275,p.y), tail=smoothstep(-.180,-.200,p.x), leg=smoothstep(.150,.130,p.y)*(1.-tail);
  // 줄무늬
  float w=p.x*1.+n1*.030+n2*.010, back=exp(-az*az/.00010), st=smoothstep(.10,.62,sin(w*232.+az*16.+n1*3.4))*smoothstep(-.10,.34,n1*1.3+n2*.9+.16+smoothstep(.15,.23,p.y)*.22);
  st=max(st*(1.-.5*back),back*.95*smoothstep(.205,.235,p.y+tail)); float bars=smoothstep(.15,.7,sin(p.y*250.+n1*9.+az*30.)); st=mix(st,bars*.85,leg); st=mix(st,smoothstep(-.1,.6,sin(p.x*170.+n2*2.)),tail); st=max(st,smoothstep(-.375,-.395,p.x)*.9);
  float top=smoothstep(.318,.330,p.y)*smoothstep(.262,.246,p.x), m=max(exp(-pow((az-.0045)/.0020,2.)),exp(-pow((az-.0135-.10*(.262-p.x))/.0024,2.))), ck=exp(-pow((p.y-.3045-.30*(.250-p.x)+n2*.004)/.0024,2.))+exp(-pow((p.y-.2900-.45*(.245-p.x)+n2*.004)/.0026,2.)); st=mix(st,max(m*top,ck*smoothstep(.246,.238,p.x)*smoothstep(.022,.028,az)*.9),head);
  vec3 base=mix(vec3(${T.base[0]}),vec3(${T.base[1]}),clamp(.45+n1*1.2-(p.y-.20)*2.5,0.,1.)), dark=vec3(${T.dark}), white=vec3(${T.white}), c=mix(base,dark,clamp(st,0.,1.)*${T.k});
  c=mix(c,white,smoothstep(.40,.60,vM.x${T.w}+n2*.22+n1*.10));${T.more ?? ''} c*=1.+n3*.34*smoothstep(.0,.6,h)+(h1(floor(p/(s0*2.)))-.5)*.13;
  // 살갗이 드러난 곳: 코, 귀 안쪽, 입의 선, 눈가
  c=mix(c,vec3(.520,.235,.195),smoothstep(.45,.8,vM.y)); float mo=max(exp(-pow(p.z/.0007,2.))*step(p.y,.2935)*step(.2862,p.y),exp(-pow((p.y-.2862+az*.10-smoothstep(.004,.013,az)*.0016)/.0007,2.))*step(az,.013))*step(.2620,p.x); c=mix(c,vec3(.10,.045,.035),mo*.85);
  float ey=length(vec3(p.x-.2510,p.y-.3075,az-.0190)); c=mix(c,vec3(.055,.030,.022),smoothstep(.0136,.0118,ey)); c*=mix(mix(.58,.76,vM.x),1.05,pow(h,.8))*vM.w; diffuseColor.rgb=c;`;
export class Cat {
  static KIND = { mode: 'walk', name: '고양이', high: .20, look: .20, tilt: .24, dist: 1.25, fov: 46, hide: .15, cast: .42, grid: 20, blob: [.30, .5], shade: .60, layers: 18 };
  static COAT = CHEESE;
  constructor(std, { emit = '' } = {}) { this.std = std; this.emit = emit; this.root = new THREE.Group(); this.root.visible = false; this.U = { uPupil: { value: .3 } }; this.reset(); }
  reset() { this.s = { t: 0, ph: 0, sit: 0, tail: 0, crouch: 0, look: [0, 0], ear: [0, 0], blink: 0, nb: 2, squash: 0, hf: 0, hb: 0, air: 0 }; this.legs = null; }
  *build() {
    const P = [['pelvis', null, [-.130, .225, 0]], ['loin', 'pelvis', [-.062, .229, 0]], ['chest', 'loin', [.036, .224, 0]], ['neck', 'chest', [.132, .236, 0]], ['head', 'neck', [.196, .288, 0]]]; for (let i = 0; i < 7; i++) P.push(['tail' + i, i ? 'tail' + (i - 1) : 'pelvis', [-.176 - .038 * i, .244, 0]]);
    for (const [q, s] of [['L', 1], ['R', -1]]) P.push(['fs' + q, 'chest', [.122, .178, .037 * s]], ['fe' + q, 'fs' + q, [.074, .122, .042 * s]], ['fw' + q, 'fe' + q, [.096, .038, .038 * s]], ['fp' + q, 'fw' + q, [.108, .012, .037 * s]], ['hs' + q, 'pelvis', [-.120, .210, .032 * s]], ['hk' + q, 'hs' + q, [-.064, .134, .044 * s]], ['hh' + q, 'hk' + q, [-.156, .074, .039 * s]], ['hp' + q, 'hh' + q, [-.138, .012, .039 * s]], ['ear' + q, 'head', [.214, .331, .023 * s]], ['lid' + q, 'head', [.2510, .3075, .0190 * s]], ['low' + q, 'head', [.2510, .3075, .0190 * s]]);
    const R = this.R = rig(P), J = R.id, both = f => [f('L', 1), f('R', -1)].flat();
    // 몸통과 다리
    const B = [[J.pelvis, [-.150, .222, 0], [-.105, .228, 0], .0430, .0480, .98], [J.loin, [-.100, .220, 0], [-.030, .213, 0], .0480, .0530, .98], [J.chest, [-.020, .209, 0], [.055, .203, 0], .0550, .0585, .90], [J.chest, [.055, .203, 0], [.112, .211, 0], .0585, .0490, .90], [J.chest, [.118, .196, 0], [.140, .222, 0], .0380, .0390, 1], [J.neck, [.126, .234, 0], [.180, .276, 0], .0460, .0385, 1], [J.head, [.186, .284, 0], [.206, .300, 0], .0300, .0280]];
    for (let i = 0; i < 7; i++) B.push([J['tail' + i], [-.172 - .038 * i, .243, 0], [-.206 - .038 * i, .2445, 0], mix(.0135, .0075, i / 7), mix(.0135, .0075, (i + 1) / 7)]);
    B.push(...both((q, s) => { const z = v => v * s; return [
      [J.chest, [.095, .238, z(.022)], [.122, .186, z(.034)], .0200, .0205], [J['fs' + q], [.122, .180, z(.037)], [.076, .126, z(.042)], .0270, .0190], [J['fe' + q], [.076, .124, z(.042)], [.095, .042, z(.038)], .0175, .0108], [J['fw' + q], [.096, .040, z(.038)], [.105, .014, z(.037)], .0108, .0112], [J['fp' + q], [.106, .0118, z(.037)], [.119, .0112, z(.037)], .0112, .0100, 1.12], ...[-.0075, 0, .0075].map(o => [J['fp' + q], [.117, .0098, z(.037) + o], [.1275, .0088, z(.037) + o * 1.15], .0064, .0060]),
      [J.pelvis, [-.135, .222, z(.022)], [-.112, .200, z(.030)], .0320, .0330], [J['hs' + q], [-.120, .206, z(.031)], [-.070, .142, z(.043)], .0400, .0245, .76], [J['hk' + q], [-.066, .138, z(.044)], [-.148, .080, z(.040)], .0230, .0110], [J['hk' + q], [-.090, .150, z(.040)], [-.140, .092, z(.040)], .0190, .0070], [J['hh' + q], [-.156, .075, z(.039)], [-.140, .016, z(.039)], .0108, .0104], [J['hp' + q], [-.142, .0118, z(.039)], [-.122, .0108, z(.039)], .0108, .0098, 1.12], ...[-.0072, 0, .0072].map(o => [J['hp' + q], [-.123, .0096, z(.039) + o], [-.1115, .0086, z(.039) + o * 1.15], .0062, .0058])]; }));
    const body = yield* flesh(B, { h: .0062, k: .0052, kw: .0125 });
    // 머리: 넓은 광대, 짧은 주둥이, 큰 눈
    const E = [.2510, .3075, .0190], H = [[J.head, [.216, .3085, 0], [.234, .3090, 0], .0325, .0320, 1.06], [J.head, [.198, .294, 0], [.216, .302, 0], .0290, .0300, 1.0], [J.head, [.244, .3060, 0], [.2700, .2975, 0], .0195, .0088, .95], [J.head, [.258, .2835, 0], [.264, .2830, 0], .0095, .0085, 1.2], [J.head, [.2745, .2990, 0], [.2795, .2965, 0], .0060, .0042, 1.25], ...both((q, s) => [[J.head, [.226, .2960, .0190 * s], [.243, .2930, .0180 * s], .0205, .0150], [J.head, [.262, .2905, .0068 * s], [.2690, .2895, .0066 * s], .0105, .0086], [J.head, [.240, .3230, .0100 * s], [.254, .3165, .0165 * s], .0105, .0062], [J['ear' + q], [.212, .330, .0225 * s], [.2095, .3610, .0330 * s], .0200, .0032, 1, .40]])];
    const face = yield* flesh(H, { h: .0026, k: .0036, kw: .004, cuts: both((q, s) => [[E[0] + .0012, E[1], (E[2] + .0006) * s, .0108], { a: [.2205, .331, .0232 * s], b: [.2150, .3565, .0322 * s], r: .0148, s: .0010, w: .42 }]) });
    // 털: 길이, 눕는 방향, 흰 곳, 드러난 살갗
    const g = new THREE.InstancedBufferGeometry(), pos = [], nor = [], D = [], M = [], si = [], sw = [], idx = [], d = V(), n = V(), q = V(); let count = 0;
    for (const [f, hd] of [[body, 0], [face, 1]]) {
      const o = pos.length / 3, N = f.p.length / 3; for (let i = 0; i < N; i++) {
        const x = f.p[i * 3], y = f.p[i * 3 + 1], z = f.p[i * 3 + 2], az = Math.abs(z), b = f.si[i * 4], bn = R.bones[b].name; n.fromArray(f.n, i * 3); let len, white = 0, bare = 0, ao = 1; const leg = /^[fh][sekwhp]/.test(bn), tail = bn.startsWith('tail'), ear = bn.startsWith('ear');
        if (hd) { len = .0052; const mz = step01(.250, .262, x) * step01(.306, .298, y); len = mix(len, .0022, mz); len = mix(len, .0034, step01(.312, .325, y)); white = Math.max(step01(.0125, .0085, Math.hypot((y - .2905) * .9, az * .62)) * step01(.247, .256, x), step01(.2865, .2790, y), step01(.004, .001, az - .10 * (.322 - y)) * step01(.300, .312, y) * step01(.330, .318, y) * step01(.245, .25, x) * .9); const nose = Math.hypot((x - .2805) * 1, (y - .2972) * 1.25, z * .82); bare = step01(.0062, .0044, nose); len = mix(len, .0002, step01(.0072, .0050, nose)); const ey = Math.hypot(x - E[0], y - E[1], az - E[2]); len = mix(len, .0004, step01(.0165, .0125, ey)); if (y > .322 && az > .010) { const rim = Math.abs(az - .0232 - (y - .331) * .353), inn = step01(.10, .45, n.x) * step01(.324, .340, y) * step01(.214, .207, x - (y - .33) * -.1 - .012); len = mix(.0022, .0016, inn); bare = Math.max(bare, inn * .66 * step01(.0085, .0045, rim) * step01(.358, .352, y)); white = Math.max(white, inn * .54 * step01(.0035, .0075, rim)); ao = mix(1, mix(.60, .92, step01(.332, .356, y)), inn); } d.set(-1, y > .30 ? .10 : -.25, 0); if (x > .255 && y < .306) d.set(-.55, -.25, Math.sign(z) * .8); if (ear) d.set(-.2, 1, 0); if (x > .25 && y > .305) d.set(-.4, .9, Math.sign(z) * .2); }
        else { len = tail ? mix(.0125, .0110, step01(-.20, -.40, x)) : .0085; const under = step01(-.25, -.80, n.y) * step01(.215, .185, y); white = Math.max(under * step01(-.085, -.045, x), step01(.120, .150, x) * step01(.262, .235, y) * step01(.10, .45, n.x - n.y * .3 + .2)); if (leg) { const lo = bn[0] === 'f' ? step01(.075, .050, y) : step01(.058, .036, y); white = Math.max(lo, white * step01(.10, .16, y)); len = mix(.0085, .0032, step01(.150, .070, y)); if (/p.$/.test(bn)) len = y < .006 ? .0008 : .0024; ao = mix(1, .78, step01(.6, 1, -Math.sign(z) * n.z) * step01(.05, .12, y)); } else if (!tail) { len = mix(len, .0115, under); if (x > .11 && y < .25) len = .0115; ao = mix(1, .66, under); } d.set(-1, tail ? 0 : -.20, 0); if (leg) d.set(-.22, -1, 0); if (x > .125 && !leg) d.set(-.5, -.8, 0); if (tail) ao = mix(.82, 1, step01(-.6, .4, n.y)); if (az < .05 && y < .19 && !leg) d.set(-1, -.1, 0); }
        d.addScaledVector(n, -d.dot(n)); if (d.lengthSq() > 1e-6) d.normalize(); pos.push(x, y, z); nor.push(n.x, n.y, n.z); D.push(d.x, d.y, d.z, len); M.push(white, bare, hd ? 0 : step01(.10, .24, y) * .3, ao); for (let k = 0; k < 4; k++) { si.push(f.si[i * 4 + k]); sw.push(f.sw[i * 4 + k]); } if (++count % 1200 === 0) yield;
      } for (const i of f.i) idx.push(o + i); yield;
    }
    const L = this.layers = Cat.KIND.layers; for (const [k, a, z] of [['position', pos, 3], ['normal', nor, 3], ['aD', D, 4], ['aM', M, 4], ['skinWeight', sw, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setIndex(idx); g.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: L }, (_, i) => i / (L - 1)), 1)); g.instanceCount = L; yield;
    const fur = this.std({ roughness: .86 }, { vpars: FURV, pre: '{ float h=aS, l=aD.w; transformed+=normal*l*h*(1.-.30*h)*.80+aD.xyz*l*h*h*.95; }', vert: 'vR=position; vM=aM; vH=vec2(aS,position.x>.20&&position.y>.265?.00080:.00108);', pars: 'varying vec3 vR; varying vec4 vM; varying vec2 vH;\n' + FUR, albedo: COAT(this.constructor.COAT), rough: 'roughnessFactor=mix(.86,.42,smoothstep(.5,.9,vM.y));', emit: '{ vec3 c=floor(vR/vH.y); normal=normalize(normal+(vec3(h1(c+3.),h1(c+5.),h1(c+9.))-.5)*.30*smoothstep(.0,.4,vH.x)*(1.-vM.y)); }' + this.emit }); this.fur = skinned(g, fur, R); this.root.add(this.fur); yield;
    // 눈, 눈꺼풀, 수염
    const S = new Parts(), white = [.80, .78, .74]; for (const [q, s] of [['L', 1], ['R', -1]]) { const e = [E[0], E[1], E[2] * s], ry = -.34 * s, r = .0104, c = Math.cos(ry), k = Math.sin(ry), loc = (x, y, z) => { x -= e[0]; y -= e[1]; z -= e[2]; return [(x * c - z * k) / r, y / r, (x * k + z * c) / r]; };
      S.add(ball(...e, r, 26, 20), J.head, [.45, .40, .07], 4, loc); const cap = (a, b, rr) => new THREE.SphereGeometry(rr, 18, 8, 0, Math.PI, a, b - a).rotateY(Math.PI / 2); const lid = (g, bone, up) => { g.rotateY(ry).translate(...e); S.add(g, bone, (x, y, z) => { const l = loc(x, y, z), el = Math.atan2(l[1], l[0]); return up ? el < 1.02 ? [.045, .025, .02] : [.50, .29, .13] : el > -.83 ? [.045, .025, .02] : [.40, .235, .12]; }, 0); };
      // 위아래 눈꺼풀: 눈 꼬리를 잇는 축으로 도는 얇은 껍질
      const shell = (a, b, rr) => { const g = new THREE.BufferGeometry(), P = [], I = [], n = 18, m = 6; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const el = mix(a, b, i / m), u = mix(-1, 1, j / n) * Math.PI / 2, cu = Math.cos(u); P.push(Math.cos(el) * cu * rr, Math.sin(el) * cu * rr, Math.sin(u) * rr); } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a0 = i * (n + 1) + j, b0 = a0 + n + 1; I.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { const l = Math.hypot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); N.setXYZ(i, P[i * 3] / l, P[i * 3 + 1] / l, P[i * 3 + 2] / l); } return g; }; lid(shell(.92, 2.1, .0110), J['lid' + q], true); lid(shell(-2.1, -.74, .0110), J['low' + q], false);
      for (let i = 0; i < 9; i++) { const row = i % 3, t = (i / 3 | 0), y = .2925 - row * .0024, x = .2665 - t * .0032, a = .35 + t * .28, el = .22 - row * .20, l = .050 - .006 * t; S.tube([[x, y, s * (.0100 + t * .0016), .00026], [x + l * .4 * Math.cos(a) * .4, y + l * .4 * el + .002, s * (.0100 + l * .45), .00022], [x - l * .15 * t, y + l * el - .004, s * (.0100 + l), .00005]], J.head, white, 1, 4, 3); } for (let i = 0; i < 3; i++) S.tube([[.254, .3190 + i * .0008, s * (.0140 + i * .002), .00022], [.262, .3290, s * (.018 + i * .003), .00016], [.262, .3390 - i * .002, s * (.024 + i * .005), .00004]], J.head, white, 1, 4, 2); }
    this.hard = hardMat(this.std, this.emit, this.U); this.root.add(skinned(S.done(), this.hard, R)); this.root.add(R.bones[0]); this.pose(0, { speed: 0 }); yield;
  }
  thin(on) { this.fur.geometry.instanceCount = on ? 3 : this.layers; }

  // 상태: speed 빠르기, turn 도는 빠르기, air 떠 있는지, vy, sit 앉기, hf와 hb 앞뒤 발밑의 높이(root 기준), look, ready 뛰기 앞서 웅크림, foot(x, z, y) 발 디딜 높이, at, yaw(root의 자리와 방향), light 밝기
  pose(dt, S) {
    const s = this.s, R = this.R.at, v = S.speed ?? 0, run = step01(1.5, 3.2, v), go = step01(.04, .5, v); s.t += dt; const t = s.t; s.sit = ease(s.sit, S.sit ? 1 : 0, dt, S.sit ? .22 : .13); s.air = ease(s.air, S.air ? 1 : 0, dt, .06); s.crouch = ease(s.crouch, S.ready ?? 0, dt, .035); s.squash = ease(s.squash, 0, dt, .10); if (S.land) s.squash = Math.min(1, S.land); s.hf = ease(s.hf, S.hf ?? 0, dt, .07); s.hb = ease(s.hb, S.hb ?? 0, dt, .07); s.vv = ease(s.vv ?? 0, v, dt, .10); s.wall = ease(s.wall ?? 0, S.wall ? 1 : 0, dt, .12);
    const duty = mix(.62, .30, run), travel = mix(.17, .245, step01(0, 1, v)), freq = v * duty / travel; s.ph = (s.ph + freq * dt) % 1; const w = s.ph * TAU, off = { hL: 0, fL: mix(.25, .56, run), hR: mix(.5, .10, run), fR: mix(.75, .46, run) }, si = s.sit, stand = 1 - si;
    // 몸통: 걸을 때는 두 번 오르내리고, 달릴 때는 등을 폈다 굽힌다
    const bob = go * stand * (1 - s.air) * (mix(.0035 * Math.cos(w * 2 + .6), .014 * Math.sin(w + .4), run)), flex = run * go * (1 - s.air) * .30 * Math.sin(w + 2.4), pitch = Math.atan2(s.hf - s.hb, .25) * (1 - si * .5) + (s.air > .01 ? clamp((S.vy ?? 0) * .13, -.34, .50) * s.air : 0), low = s.crouch * .060 + s.squash * .046 + run * .012 + s.wall * .052, breath = Math.sin(t * 1.9) * .0016 * (1 - go), sway = go * (1 - run) * .006 * Math.sin(w); const p = R.pelvis;
    p.position.set(mix(-.130, -.112, si) + si * .012, mix(.225 + s.hb + bob - low, .088 + s.hb * .85, si), sway); p.rotation.set(go * (1 - run) * .05 * Math.sin(w + .5), (S.turn ?? 0) * .05, pitch + si * 1.02 - flex * .9 - s.crouch * .10); R.loin.rotation.set(0, (S.turn ?? 0) * .05, -si * .06 + flex * .9); R.chest.rotation.set(-go * (1 - run) * .05 * Math.sin(w + .5), (S.turn ?? 0) * .05, -si * .30 + flex * .8 - s.crouch * .05); R.chest.scale.setScalar(1 + breath * 4); R.neck.position.set(.090, .008 + si * .004, 0); R.head.position.set(.056, .043, 0); R.head.scale.setScalar(1.13); this.root.updateMatrixWorld(true);
    // 머리: 몸이 흔들려도 앞을 본다
    s.look[0] = ease(s.look[0], S.look?.[0] ?? 0, dt, .13); s.look[1] = ease(s.look[1], S.look?.[1] ?? 0, dt, .13); const cp = si * .46 + pitch + flex * .8 - s.crouch * .15, lift = mix(0, .10, si) - run * .35 - s.crouch * .3; R.neck.rotation.set(0, s.look[0] * .4, -cp * .55 + lift); R.head.rotation.set(s.look[0] * .10, s.look[0] * .6, -cp * .45 - lift * .9 + s.look[1] + go * (1 - run) * .02 * Math.sin(w * 2));
    // 귀와 눈꺼풀
    s.nb -= dt; if (s.nb < 0) { s.blink = 1; s.nb = 1.6 + 3.4 * R1(t); } s.blink = Math.max(0, s.blink - dt / .17); const bl = Math.sin(Math.min(1, s.blink) * Math.PI), lazy = si * .16; for (const [q, i, k] of [['L', 0, 1], ['R', 1, -1]]) { const f = Math.max(0, Math.sin(t * (.9 + i * .23) + i * 2)) ** 40 * Math.sin(t * 34) * .30; s.ear[i] = ease(s.ear[i], s.look[0] * -.2 + run * .5 * k * 0 + f, dt, .03); R['ear' + q].rotation.set(0, s.ear[i] - k * run * .5, run * .45 + Math.abs(f) * .3); R['lid' + q].rotation.set(0, 0, -(bl * 1.25 + lazy * 1.3)); R['low' + q].rotation.set(0, 0, bl * .45 + lazy * .5); }
    this.U.uPupil.value = ease(this.U.uPupil.value, mix(.95, .20, S.light ?? .7), dt, .5);
    // 꼬리
    const up = mix(mix(mix(-.30, .85, go), -.12, run) * stand + s.air * -.2, -.10, s.wall), wave = mix(mix(1, .5, go), .3, run); for (let i = 0; i < 7; i++) { const a = i / 6, sw = Math.sin(t * mix(1.3, 3.0, go) - i * .62) * (.10 + .13 * a) * wave + (S.turn ?? 0) * -.05; R['tail' + i].rotation.set(0, sw * stand + si * (i === 0 ? .30 : .44 + .05 * Math.sin(t * 1.1 - i * .5) + (i > 4 ? .22 * Math.max(0, Math.sin(t * .8)) * Math.sin(t * 2.6) : 0)), i === 0 ? -(up * .75) - pitch * .7 - si * .72 + flex : -(up * .16) * (i < 4 ? 1 : -1.6) + si * (i === 1 ? .0 : -.015) + stand * (1 - go) * (i > 3 ? -.18 : .06)); }
    this.root.updateMatrixWorld(true); this.step(dt, S, { duty, travel, freq, off, run, go, v });
  }
  // 다리: 디딘 발은 세계의 자리에 붙여 두고 몸이 지나가게 한다. 든 발은 다음에 디딜 자리로 옮긴다
  //   S.frame: 바닥이 벽처럼 선 곳에 있을 때 0이 아닌 번호. at, yaw, foot은 그 면을 바닥으로 편 좌표가 된다   S.hold: 붙들 세계의 자리 { fL, fR, hL, hR }   S.wall: 벽에 매달렸는지
  //   S.foot이 null이면 디딜 데가 없는 것이다. 둘레를 더 찾아보고(seek), 그래도 없으면 발을 몸 밑으로 모은다(l.free)   S.reach: 발이 닿는 높이의 범위   S.slant: 앞이 아니라 비껴 나아가는 각
  step(dt, S, G) {
    const s = this.s, R = this.R.at, at = S.at ?? O3, yaw = S.yaw ?? 0, c = Math.cos(yaw), k = Math.sin(yaw), W = (x, z, o) => o.set(at.x + x * c + z * k, 0, at.z - x * k + z * c), ground = S.foot ?? (() => at.y), [lo, hi] = S.reach ?? REACH, first = !this.legs; if (first) this.legs = Object.fromEntries(['hL', 'fL', 'hR', 'fR'].map(n => [n, { p: V(), from: V(), to: V(), u: -1, q: V(), lift: 0 }]));
    this.flat = S.frame ? [at.x, at.y, at.z, c, k] : null; if ((S.frame ?? 0) !== (s.frame ?? 0)) { s.frame = S.frame ?? 0; for (const n in this.legs) { const l = this.legs[n]; if (!l.loc) continue; W(l.loc.x, l.loc.z, l.p); l.p.y = at.y + l.loc.y; for (const q of ['q', 'from', 'to']) l[q].copy(l.p); l.u = -1; l.air = false; l.down = 0; } }      // 바닥이 바뀌면 발을 보이던 자리 그대로 옮겨 적는다
    const seek = (l, f, z, lv, o) => {      // o 둘레에서 발이 닿는 높이의 자리를 찾아 o에 적는다. 같은 걸음에서 앞서 고른 자리부터 본다
      const bx = o.x, bz = o.z, a = l.a ??= [0, 0, 0]; if (!l.set) a[2] = 0; let best = -1, cost = 1e9, by = 0; for (let i = -1; i < SEEK.length; i++) { const j = i < 0 ? a[2] : i; if (i < 0 ? !j : i && i === a[2]) continue; const u = SEEK[j][0] * (f ? 1 : -1), w = SEEK[j][1] * z, y = ground(bx + u * c + w * k, bz - u * k + w * c, at.y); if (y === null || y - lv < lo || y - lv > hi) continue; const e = S.reach ? Math.abs(y - lv) : 0, q = e + Math.hypot(u, w) * .5 - (i < 0 ? .03 : 0); if (q < cost) { cost = q; best = j; by = y; } if (e < .035) break; }
      if (best < 0) { a[0] = a[1] = a[2] = 0; return false; } const u = SEEK[best][0] * (f ? 1 : -1), w = SEEK[best][1] * z; a[0] = u * c + w * k; a[1] = w * c - u * k; a[2] = best; o.set(bx + a[0], by, bz + a[1]); return true; };
    const gather = (f, nz, o) => { W(f ? .088 : -.092, nz * .9, o); o.y = at.y + (f ? s.hf + .085 : s.hb + .070); };
    const si = s.sit, moving = G.v > .06, swing = (1 - G.duty) / Math.max(G.freq, .5), busy = Object.values(this.legs).filter(l => l.u >= 0).length, ca = Math.cos(S.slant ?? 0), sa = Math.sin(S.slant ?? 0);
    for (const n in this.legs) {
      const l = this.legs[n], f = n[0] === 'f', z = n[1] === 'L' ? 1 : -1, nx = f ? mix(.112, .066, si) + s.wall * .045 : mix(-.138, -.030, si), nz = z * (f ? mix(.033, .026, si) : mix(.036, .050, si)) * mix(1, .75, G.run) * (1 + s.wall * .4), x = nx, H = W(x, nz, F0);
      if (first || S.jumped) { l.p.copy(H); l.p.y = ground(H.x, H.z, at.y) ?? at.y; l.u = -1; l.air = l.free = false; if (l.a) l.a[0] = l.a[1] = l.a[2] = 0; }
      if (S.hold?.[n]) { l.fold = ease(l.fold ?? 0, 0, dt, .05); this.leg(n, S.hold[n], f, z, l.fold, dt, true); W(l.loc.x, l.loc.z, l.p); l.p.y = at.y + l.loc.y; l.q.copy(l.p); l.u = -1; l.air = l.free = l.lag = 0; continue; }
      if (S.air) { l.free = l.lag = 0; // 떠 있을 때: 오를 때는 앞발을 모으고 뒷발을 뻗고, 내릴 때는 앞발을 뻗는다
        const vy = S.vy ?? 0, up = step01(-1.2, 1.6, vy); const tx = f ? mix(.150, .118, up) : mix(-.085, -.215, up), ty = f ? mix(-.005, .105, up) : mix(.085, .035, up); l.r ??= [0, 0]; if (!l.air) { l.air = true; const q = l.u >= 0 ? l.q : l.p; l.r[0] = clamp((q.x - at.x) * c - (q.z - at.z) * k, -.30, .26); l.r[1] = q.y - at.y; } l.r[0] = ease(l.r[0], tx, dt, .06); l.r[1] = ease(l.r[1], ty, dt, .06); W(l.r[0], nz, l.q); l.q.y = at.y + l.r[1]; l.u = -1; l.fold = f ? up * .9 : (1 - up) * .5; this.leg(n, l.q, f, z, l.fold, dt); continue;
      }
      if (l.air) { l.air = false; W(x + G.v * .06, nz, l.to); l.to.y = ground(l.to.x, l.to.z, at.y) ?? at.y; l.from.copy(l.q); l.p.copy(l.to); l.u = f ? .6 : .35; l.down = .07; }      // 막 내려앉았으면 바로 밑에 디딘다
      if (l.down > 0) { l.down -= dt; l.u = Math.min(.99, l.u + dt / .12); if (l.down <= 0) { l.p.copy(l.to); l.u = -1; } } else if (moving && si < .3) { const p = (s.ph + G.off[n]) % 1; if (l.lag) { l.u += dt / l.lag; if (l.u >= 1) { l.p.copy(l.to); l.u = -1; l.lag = 0; } } else if (p < G.duty) { if (l.u >= 0) { l.p.copy(l.to); } l.u = -1; } else { let u = (p - G.duty) / (1 - G.duty); if (l.u < 0) { l.from.copy(l.p); l.set = false; if (u > .20) { l.lag = Math.max(1 - u, .35) * swing; u = 0; } } l.u = Math.max(l.u, u); } }      // 걸음의 중간에서 걷기 시작하면 발이 제자리에서 떠서 제 빠르기로 따라잡는다(lag: 옮기는 시간)
      else { l.lag = 0; const e = l.free ? (l.try = (l.try ?? 0) + dt) > .5 && (l.try = 0, F1.copy(H), seek(l, f, z, S.reach ? at.y + (f ? s.hf : s.hb) : at.y, F1)) ? 1 : 0 : Math.hypot(l.p.x - H.x - (l.a?.[0] ?? 0), l.p.z - H.z - (l.a?.[1] ?? 0)); if (l.u < 0 && e > (si > .02 && si < .98 ? .012 : .030) && busy < 2) { l.from.copy(l.p); l.u = 0; l.set = false; } else if (l.u >= 0) { l.u += dt / .17; if (l.u >= 1) { l.p.copy(l.to); l.u = -1; } } }
      if (l.down > 0) l.q.lerpVectors(l.from, l.to, step01(0, 1, l.u)); else if (l.u >= 0) { const lead = moving ? G.travel * .5 + G.v * (1 - l.u) * (l.lag || swing) : 0, tw = (S.turn ?? 0) * .10; const lv = at.y + (f ? s.hf : s.hb); for (const q of [1, .55, .1]) { W(x + lead * q * ca, nz + lead * q * sa, F1); if ((ground(F1.x, F1.z, at.y) ?? -9) < lv + .19) break; } if (tw) {      // 한 번에 두 단을 디디지 않는다
 const a = Math.cos(tw), b = Math.sin(tw), dx = F1.x - at.x, dz = F1.z - at.z; F1.x = at.x + dx * a + dz * b; F1.z = at.z - dx * b + dz * a; } const late = l.u > .25 && l.set; if (late && S.reach && !l.free) F1.copy(l.to); else { const ok = !(late && l.free) && seek(l, f, z, S.reach ? lv : at.y, F1); if (late && !l.free && !ok) F1.copy(l.to); else if (l.free = !ok) gather(f, nz, F1); } l.set = true; l.to.copy(F1);      // 반쯤 옮긴 발은 갈 자리를 바꾸지 않는다
  const u = clamp(l.u, 0, 1), e = u * u * (3 - 2 * u); l.q.lerpVectors(l.from, l.to, e); const rise = Math.max(0, l.to.y - l.from.y), h = mix(moving ? .030 : .022, .055, G.run) + rise * .35; l.q.y = mix(l.from.y, l.to.y, step01(0, rise > .03 ? .55 : 1, u)) + Math.sin(Math.PI * Math.pow(u, .8)) * h; l.q.y = Math.min(l.q.y, Math.max(l.to.y + .015, lv + .10)); l.fold = Math.sin(Math.PI * Math.min(1, u * 1.15)) * mix(.75, 1.1, G.run); 
        if (!f) { const up = l.q.y - at.y - s.hb - .07, b = (l.q.x - at.x) * c - (l.q.z - at.z) * k, d = Math.min(-.15, -.29 + up * 1.1) - b; if (up > 0 && d > 0) { l.q.x += d * c; l.q.z -= d * k; } }      // 뒷발을 높이 들 때는 뒤로 차올리지 않고 몸 밑으로 당겨 올린다
       } else if (l.free) { gather(f, nz, l.q); l.p.copy(l.q); l.fold = ease(l.fold ?? 0, .7, dt, .08); } else { l.q.copy(l.p); const d = Math.hypot(l.p.x - H.x, l.p.z - H.z); if (d > .9) { l.p.copy(H); l.p.y = ground(H.x, H.z, at.y) ?? at.y; } else if (d > .30 && moving) { l.from.copy(l.p); l.to.copy(l.p); l.u = 0; l.lag = swing * .6; l.set = false; }      // 너무 뒤처진 발은 바로 뗀다
        l.fold = 0; const back = ((l.p.x - H.x) * c - (l.p.z - H.z) * k); l.fold = moving ? step01(-.02, -.13, back) * .55 : 0; }
      this.leg(n, l.q, f, z, l.fold, dt);
    }
  }
  // 두 마디를 구부려 발을 자리에 놓는다. foot: 세계의 자리, fold: 발목을 접은 정도
  leg(n, foot, f, z, fold, dt, world) {
    const R = this.R.at, q = n[1], N = f ? ['fs', 'fe', 'fw', 'fp'] : ['hs', 'hk', 'hh', 'hp'], [a, b, c, d] = N.map(k => R[k + q]), si = this.s.sit, inv = I4.copy(this.root.matrixWorld).invert(), T = L0.copy(foot), F = world ? null : this.flat; if (F) T.set((foot.x - F[0]) * F[3] - (foot.z - F[2]) * F[4], foot.y - F[1], (foot.x - F[0]) * F[4] + (foot.z - F[2]) * F[3]); else T.applyMatrix4(inv); (this.legs[n].loc ??= V()).copy(T); T.y += .012;
    // 발목에서 발까지. 앞발은 거의 곧고, 뒷발은 뒤꿈치가 뒤로 들린다. 앉으면 뒤꿈치가 바닥에 닿는다
    const m = L1.copy(c.rest).sub(d.rest), ml = m.length(); let an = Math.atan2(m.y, m.x); if (f) an += fold * 1.15; else { an = mix(an, 3.02, si) + fold * .62; } m.set(Math.cos(an) * ml, Math.sin(an) * ml, 0); const K = L2.copy(T).add(m), A0 = a.getWorldPosition(L3).applyMatrix4(inv), l1 = b.rest.distanceTo(a.rest), l2 = c.rest.distanceTo(b.rest), D = L4.subVectors(K, A0); let r = D.length(); const mx = (l1 + l2) * .995; if (r > mx) { D.multiplyScalar(mx / r); K.copy(A0).add(D); r = mx; } D.divideScalar(r);
    const ca = clamp((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r), -1, 1), sa = Math.sqrt(1 - ca * ca), pole = L5.set(f ? -1 : 1, si * (f ? 0 : .8), f ? 0 : z * (.22 + si * .06)); pole.addScaledVector(D, -pole.dot(D)).normalize(); const J = L6.copy(A0).addScaledVector(D, l1 * ca).addScaledVector(pole, l1 * sa);
    aim(a, b, D1.subVectors(J, A0), this.root); aim(b, c, D1.subVectors(K, J), this.root); D1.subVectors(T, K); if (D1.lengthSq() > 1e-8) aim(c, d, D1, this.root); // 발바닥은 바닥과 나란히
    d.parent.getWorldQuaternion(Q1).premultiply(Q2.copy(this.root.getWorldQuaternion(Q3)).invert()); d.quaternion.copy(Q1).invert().multiply(Q2.setFromAxisAngle(Z1, -fold * (f ? .9 : .6))); d.updateMatrixWorld(true);
  }
  eye(out) { return this.R.at.head.localToWorld(out.set(.062, .020, 0)).sub(this.root.position).applyQuaternion(Q1.copy(this.root.quaternion).invert()); }
}
// 발 디딜 자리를 찾는 차례(몸에서 먼 쪽이 +x, 바깥쪽이 +z)와, 걸을 때 발이 닿는 높이
const SEEK = [[0, 0], [-.05, 0], [.045, 0], [0, .035], [0, -.025], [-.05, .035], [.045, .035], [-.10, 0], [-.10, .035], [-.16, 0]], REACH = [-.38, .38];
const O3 = V(), F0 = V(), F1 = V(), I4 = new THREE.Matrix4(), L0 = V(), L1 = V(), L2 = V(), L3 = V(), L4 = V(), L5 = V(), L6 = V(), D1 = V(), D2 = V(), Z1 = V(0, 0, 1), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), Q4 = new THREE.Quaternion(), R1 = t => { const x = Math.sin(t * 127.1) * 43758.5453; return x - Math.floor(x); };
// 뼈 a가 어미의 방향에서 가장 적게 돌아 to 쪽을 보게 한다. to는 root 기준의 방향
function aim(a, b, to, root) { a.parent.getWorldQuaternion(Q1).premultiply(Q3.copy(root.quaternion).invert()); D2.subVectors(b.rest, a.rest).normalize().applyQuaternion(Q1); Q2.setFromUnitVectors(D2, to.normalize()); a.quaternion.copy(Q1).invert().multiply(Q2.multiply(Q4.copy(Q1))); a.updateMatrixWorld(true); }
// 고등어 무늬 고양이: 잿빛이 도는 갈색 바탕에 검은 줄무늬
export class Mackerel extends Cat { static COAT = MACKEREL; }
// 삼색 고양이: 흰 바탕에 검은 점과 주황 점
export class Calico extends Cat { static COAT = CALICO; }
