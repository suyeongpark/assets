import * as THREE from 'three';
// 도형을 이어 붙여 모양을 만드는 도구와, 페이지의 재질에 코드를 더하는 함수. 자동차, 가로등, 신호등, 거리의 물건, 동물이 함께 쓴다
export const sides = f => [-1, 1].forEach(f);
const on = ([c, s, x, y, z, k], p) => [x + c * p[0] + s * p[2], y + k * p[1], z - s * p[0] + c * p[2]];
// attribute: position, normal, aP = 빛깔(선형 RGB)과 부위 번호, aW = 종류마다 따로 쓰는 값 둘
export class Mold {
  constructor() { this.t = []; this.m = null; }
  tri(a, b, c, m, w) { const M = this.m; this.t.push(M ? [on(M, a), on(M, b), on(M, c), m, w] : [a, b, c, m, w]); } quad(a, b, c, d, m, w) { this.tri(a, b, c, m, w); this.tri(a, c, d, m, w); }
  // 끝을 거꾸로 적어도(x0 > x1) 면은 밖을 본다
  box(x0, x1, y0, y1, z0, z1, m, w) { if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0]; const P = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0]; for (const [a, b, c, d] of [[[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]]) this.quad(P(...a), P(...b), P(...c), P(...d), m, w); return this; }
  // 자리를 옮기고 돌려서 만든다. face: 앞(+x)이 보는 방향(라디안. 0은 +x, 양수는 -z 쪽)
  put(x, y, z, face, f, k = 1) { const c = Math.cos(face) * k, s = Math.sin(face) * k, was = this.m; this.m = [c, s, x, y, z, k]; f(this); this.m = was; return this; }
  // 세운 기둥. y0에서 y1까지, 반지름은 r0에서 r1로
  post(x, z, y0, y1, r0, r1, n, m, w) { const P = (i, y, r) => [x + Math.cos(i / n * Math.PI * 2) * r, y, z + Math.sin(i / n * Math.PI * 2) * r]; for (let i = 0; i < n; i++) { this.quad(P(i + 1, y0, r0), P(i, y0, r0), P(i, y1, r1), P(i + 1, y1, r1), m, w); if (r1 > 1e-3) this.tri([x, y1, z], P(i + 1, y1, r1), P(i, y1, r1), m, w); } return this; }
  // 두 점을 잇는 막대
  rod(a, b, r, n, m, w, r1 = r) { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1, t = d.map(v => v / l), h = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], u = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]], q = Math.hypot(...u), U = u.map(v => v / q), W = [t[1] * U[2] - t[2] * U[1], t[2] * U[0] - t[0] * U[2], t[0] * U[1] - t[1] * U[0]], P = (i, o, r) => o.map((v, k) => v + (Math.cos(i / n * Math.PI * 2) * U[k] + Math.sin(i / n * Math.PI * 2) * W[k]) * r); for (let i = 0; i < n; i++) this.quad(P(i, a, r), P(i + 1, a, r), P(i + 1, b, r1), P(i, b, r1), m, w); return this; }
  // 옆으로 누운 원통. z0에서 z1(바깥)까지
  disc(x, y, r, z0, z1, n, m, w, r1 = r) { const s = z1 > z0 ? 1 : -1, P = (i, z, q) => [x + Math.cos(i / n * Math.PI * 2) * q, y + Math.sin(i / n * Math.PI * 2) * q, z]; for (let i = 0; i < n; i++) { const a = P(i, z0, r), b = P(i + 1, z0, r), c = P(i + 1, z1, r1), d = P(i, z1, r1); s > 0 ? this.quad(a, b, c, d, m, w) : this.quad(b, a, d, c, m, w); s > 0 ? this.tri([x, y, z1], d, c, m, w) : this.tri([x, y, z1], c, d, m, w); } return this; }
  ball(x, y, z, a, b, c, m, n = 10) { const P = (i, j) => { const u = i / n * Math.PI * 2, v = j / 6 * Math.PI - Math.PI / 2; return [x + a * Math.cos(v) * Math.cos(u), y + b * Math.sin(v), z - c * Math.cos(v) * Math.sin(u)]; }; for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) this.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), m); return this; }
  // 앞뒤로 늘어선 단면을 잇는다. S: [x, [[y, z], ... 밑에서 지붕 가운데까지]], mat(칸, 줄, 옆): 옆은 -1 왼쪽, 1 오른쪽, 0 앞뒤 끝
  loft(S, mat) {
    const n = S[0][1].length, P = (i, k, s) => [S[i][0], S[i][1][k][0], S[i][1][k][1] * s], end = S.length - 1;
    for (let i = 0; i < end; i++) for (let k = 0; k < n - 1; k++) sides(s => { const m = mat(i, k, s); if (!m) return; const a = P(i, k, s), b = P(i + 1, k, s), c = P(i + 1, k + 1, s), d = P(i, k + 1, s); s > 0 ? this.quad(a, b, c, d, m) : this.quad(b, a, d, c, m); });
    for (let k = 0; k < n - 1; k++) { this.quad(P(end, k, 1), P(end, k, -1), P(end, k + 1, -1), P(end, k + 1, 1), mat(end, k, 0)); this.quad(P(0, k, -1), P(0, k, 1), P(0, k + 1, 1), P(0, k + 1, -1), mat(-1, k, 0)); } return this;
  }
  done(crease = .72) {
    const N = new Map(), F = this.t.map(([a, b, c, m]) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); return { n, l, e: n.map(q => q / (l || 1)) }; }), key = p => p.map(v => Math.round(v * 500)).join(), T = this.t.filter((t, i) => F[i].l > 1e-7), G = F.filter(f => f.l > 1e-7);
    T.forEach((t, i) => { for (let j = 0; j < 3; j++) { const k = key(t[j]); N.has(k) ? N.get(k).push(i) : N.set(k, [i]); } }); const p = [], n = [], c = [], w = [];
    T.forEach((t, i) => { for (let j = 0; j < 3; j++) { const s = [0, 0, 0]; for (const q of N.get(key(t[j]))) { const e = G[q].e, d = e[0] * G[i].e[0] + e[1] * G[i].e[1] + e[2] * G[i].e[2]; if (d > crease) for (let a = 0; a < 3; a++) s[a] += G[q].n[a]; } const l = Math.hypot(...s) || 1; p.push(...t[j]); n.push(s[0] / l, s[1] / l, s[2] / l); c.push(...t[3]); w.push(...(t[4] || [0, 0])); } });
    const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', p, 3], ['normal', n, 3], ['aP', c, 4], ['aW', w, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); return g;
  }
}

// 재질의 셰이더에 코드를 더한다. 이미 걸려 있는 코드 뒤에 이어지므로 어느 페이지의 재질에나 쓸 수 있다. L: [0 정점 / 1 화소, 자리, 코드, 앞에 넣는지]
export function hook(m, name, U, L) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (s, r) => { old?.call(m, s, r); Object.assign(s.uniforms, U); for (const [f, at, code, before] of L) { const k = f ? 'fragmentShader' : 'vertexShader'; s[k] = s[k].replace(at, () => before ? code + at : at + '\n' + code); } };
  m.customProgramCacheKey = () => name + (key ? key() : ''); return m;
}
// 거리의 물건에 쓰는 재질. 부위 번호: 0 인스턴스의 빛깔로 칠한 곳, 1 유리, 2 무광, 5 칠, 6 밤에 켜지는 곳, 7 늘 켜진 곳, 8 금속. U.uLit: 밤에 등을 켠 정도
export const stuff = (std, U, opt = {}) => hook(std({ roughness: .6, ...opt }, {}), 'stuff', U, [[0, 'void main() {', 'attribute vec4 aP; varying vec4 vMp;\n', true], [0, '#include <begin_vertex>', ' vMp=aP;'], [1, 'void main() {', 'uniform float uLit; varying vec4 vMp;\n', true],
  [1, '#include <color_fragment>', ' if(vMp.w>.5) diffuseColor.rgb=vMp.rgb;'], [1, '#include <roughnessmap_fragment>', ' { float k=vMp.w; roughnessFactor=k<.5?.5:k<1.5?.08:k<2.5?.88:k<5.5?.5:k<7.5?.4:.34; }'], [1, '#include <metalnessmap_fragment>', ' metalnessFactor=vMp.w>7.5?.75:0.;'],
  [1, '#include <emissivemap_fragment>', ' if(vMp.w>5.5&&vMp.w<6.5) totalEmissiveRadiance+=vMp.rgb*uLit*2.6; else if(vMp.w>6.5&&vMp.w<7.5) totalEmissiveRadiance+=vMp.rgb*1.6; else totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uLit*.12;']]);
