import * as THREE from 'three';
import { U, std } from './look.js';
import { Trees } from '../../../../shared/trees.js';
import { rng } from '../../../../shared/noise.js';
// 섬과 강변 공원을 짓는 도구. 자리는 공원마다 정한 뿌리(root) 안의 m이다: x 가로, y 세로(북쪽), z 수면에서의 높이. 도형에는 (x, z, -y)로 적고, 뿌리를 M배로 줄여 장면(1 = 100m)에 놓는다
export const M = .01, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const NIGHT = 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.5,.55,.8)*.12*uNight+vec3(1.,.72,.42)*uLamp*.16);', lit = (o, p) => std(o, { ...p, emit: NIGHT + (p?.emit ?? '') });

// ── 평면의 셈
// 다각형의 가장자리까지의 거리[m]. 안이 양수
export function area(P) {
  const n = P.length; return (x, y) => { let d = 1e18, c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const ax = P[j][0], ay = P[j][1], ex = P[i][0] - ax, ey = P[i][1] - ay, wx = x - ax, wy = y - ay, t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1))), q = (wx - ex * t) ** 2 + (wy - ey * t) ** 2; if (q < d) d = q; if ((P[i][1] > y) !== (ay > y) && x < ex * (y - ay) / ey + ax) c = !c; } return (c ? 1 : -1) * Math.sqrt(d); };
}
// 꺾은선. at(s): 자리와 방향, near(x, y): 가장 가까운 자리의 거리 d와 길이 s
export class Line {
  constructor(P, loop) { this.P = loop ? [...P, P[0]] : P; this.S = [0]; this.loop = loop; for (let i = 1; i < this.P.length; i++) this.S.push(this.S[i - 1] + Math.hypot(this.P[i][0] - this.P[i - 1][0], this.P[i][1] - this.P[i - 1][1])); this.L = this.S.at(-1); }
  at(s, off = 0) { const { P, S, L } = this; s = this.loop ? (s % L + L) % L : Math.max(0, Math.min(L, s)); let i = 0; while (i < S.length - 2 && s > S[i + 1]) i++; const l = S[i + 1] - S[i] || 1, dx = (P[i + 1][0] - P[i][0]) / l, dy = (P[i + 1][1] - P[i][1]) / l, u = s - S[i]; return { x: P[i][0] + dx * u + dy * off, y: P[i][1] + dy * u - dx * off, dx, dy }; }
  near(x, y) { const { P, S } = this; let d = 1e18, s = 0; for (let i = 1; i < P.length; i++) { const ax = P[i - 1][0], ay = P[i - 1][1], ex = P[i][0] - ax, ey = P[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), q = (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2; if (q < d) { d = q; s = S[i - 1] + t * (S[i] - S[i - 1]); } } return { d: Math.sqrt(d), s }; }
}
// 모서리를 둥글린 선(지도의 꺾은선은 가까이에서 모나 보인다)
export function round(P, loop, k = 2) { for (; k--;) { const Q = []; if (!loop) Q.push(P[0]); for (let i = 0, n = P.length; i < (loop ? n : n - 1); i++) { const a = P[i], b = P[(i + 1) % n]; Q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } if (!loop) Q.push(P.at(-1)); P = Q; } return P; }

// ── 땅: 칸마다 두 삼각형을 두고 inside가 0인 선에서 자른다. 높이가 다른 두 땅(축대의 위와 아래)은 따로 만들어 그 사이에 벽을 세운다
export function sheet([x0, x1, y0, y1], cell, inside, high) {
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, D = new Float32Array(nx * ny), id = new Int32Array(nx * ny).fill(-1), cut = new Map(), p = [], n = [], I = [], X = i => x0 + i % nx * cell, Y = i => y0 + Math.floor(i / nx) * cell; for (let i = 0; i < D.length; i++) D[i] = inside(X(i), Y(i));
  const add = (x, y) => { const e = .7, h = high(x, y), a = high(x - e, y) - high(x + e, y), b = high(x, y + e) - high(x, y - e), l = Math.hypot(a, 2 * e, b); p.push(x, h, -y); n.push(a / l, 2 * e / l, b / l); return p.length / 3 - 1; }, vert = i => id[i] < 0 ? id[i] = add(X(i), Y(i)) : id[i], edge = (i, j) => { const k = i < j ? i * 1e6 + j : j * 1e6 + i; if (!cut.has(k)) { const t = D[i] / (D[i] - D[j]); cut.set(k, add(mix(X(i), X(j), t), mix(Y(i), Y(j), t))); } return cut.get(k); };
  const tri = (...v) => { const Q = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (D[a] >= 0) Q.push(vert(a)); if (D[a] >= 0 !== D[b] >= 0) Q.push(edge(a, b)); } for (let k = 2; k < Q.length; k++) I.push(Q[0], Q[k - 1], Q[k]); };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; tri(a, a + 1, a + nx + 1); tri(a, a + nx + 1, a + nx); } return { p, n, I };
}
export const joinSheets = L => { const g = new THREE.BufferGeometry(), P = [], N = [], I = []; for (const s of L) { const b = P.length / 3; for (const v of s.p) P.push(v); for (const v of s.n) N.push(v); for (const v of s.I) I.push(b + v); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; };
// 땅에 칠할 그림. 붓은 m로 쓴다
export class Paper {
  constructor([x0, x1, y0, y1], width) { const k = width / (x1 - x0), c = this.c = document.createElement('canvas'); c.width = width; c.height = Math.round((y1 - y0) * k); const g = this.g = c.getContext('2d'); g.setTransform(k, 0, 0, -k, -x0 * k, y1 * k); g.lineJoin = g.lineCap = 'round'; this.box = [x0, x1, y0, y1]; }
  path(P, close) { const g = this.g; g.beginPath(); P.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); if (close) g.closePath(); } fill(P, c) { this.path(P, 1); this.g.fillStyle = c; this.g.fill(); } line(P, w, c, close) { this.path(P, close); this.g.lineWidth = w; this.g.strokeStyle = c; this.g.stroke(); }
  tex(color) { const t = new THREE.CanvasTexture(this.c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
}
// 땅의 재질. map: 빛깔 그림, light: 밤에 가로등이 비추는 자리(빨강). 초록이면 풀, 아니면 포장으로 보고 가까이에서 잔무늬를 더한다
export function groundMat(paper, glow) {
  const [x0, x1, y0, y1] = paper.box; Object.assign(U, { uPark: { value: paper.tex(true) }, uGlowP: { value: glow.tex(false) } });
  return std({ roughness: .95, envMapIntensity: .75 }, { vpars: 'varying vec2 vG;', vert: 'vG=vec2(position.x,-position.z);', pars: `varying vec2 vG; uniform sampler2D uPark,uGlowP;
      vec2 leaf(vec2 p,float w){ float a=0.; for(int i=0;i<3;i++){ p=mat2(.76,.65,-.65,.76)*p*1.13+7.3; vec2 c=floor(p), f=p-c-.5; float h=h21(c), k=h21(c+19.), t=(h-.5)*2.4; f-=vec2(k-.5,h-.5)*.4; f=vec2(f.x*cos(t)+f.y*sin(t),f.y*cos(t)-f.x*sin(t)); float s=smoothstep(.12+w,.12,abs(f.x)*(1.+max(f.y,0.)*1.6))*smoothstep(.56,.40,abs(f.y)); a=mix(a,.45+.75*k+f.y*.5,s); } return vec2(a,0.); }`,
    albedo: `float cd=distance(vW,cameraPosition), k1=smoothstep(6.,1.2,cd), k2=smoothstep(1.6,.25,cd), k3=smoothstep(.4,.06,cd); vec2 q=mat2(.82,.57,-.57,.82)*vG; float a=texture2D(uN,q*.011).r, b=texture2D(uN,vG*.047).g, c=texture2D(uN,q.yx*.21).b, e=texture2D(uN,vG*1.3).r;
      vec2 uv=(vG+(vec2(b,c)-.5)*.5*k2-vec2(${x0.toFixed(1)},${y0.toFixed(1)}))/vec2(${(x1 - x0).toFixed(1)},${(y1 - y0).toFixed(1)}); vec3 g=texture2D(uPark,uv).rgb; float gr=smoothstep(.02,.07,g.g-max(g.r,g.b)*1.02), fw=max(fwidth(q.x),fwidth(q.y))*15.;
      float l=fw<.5&&gr>.05?leaf(q*15.,fw).x:.45; g*=1.+gr*((a-.5)*.55+(b-.5)*.45+(c-.5)*.75*k1+(e-.5)*.55*k2+(l-.45)*.95*smoothstep(.5,.12,fw)); g=mix(g,g*vec3(1.24,1.08,.78),gr*smoothstep(.52,.72,a*.5+b*.5)*.6);
      // 포장: 얼룩, 이음매, 잔돌
      float pv=1.-gr; g*=1.+pv*((a-.5)*.25+(b-.5)*.28+(c-.5)*.22*k1+(e-.5)*.30*k2+(texture2D(uN,vG*7.).g-.5)*.3*k3); vec2 j=abs(fract(vG/vec2(1.2,.6)+vec2(.5*step(.5,fract(vG.y/1.2)),0.))-.5)*vec2(1.2,.6); float jw=max(fwidth(vG.x),fwidth(vG.y)); g*=1.-pv*.28*k2*smoothstep(.13,.10,g.r-g.b)*smoothstep(.012+jw,.012,min(j.x,j.y))*smoothstep(.18,.26,g.r); diffuseColor.rgb=g; float pool=texture2D(uGlowP,uv).r;`,
    emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.70,.38)*uLamp*(pool*1.9+.05)+vec3(.55,.62,.9)*uNight*.13);' });
}

// ── 짓기: 판과 상자를 한 도형에 모은다. aC 빛깔(선형 RGB), aF 면 위의 자리[m], aK 감: 0 콘크리트, 1 유리벽, 2 나무 널, 3 골 진 금속판, 4 등, 5 영상, 6 칠한 것
export const K = { stone: 0, glass: 1, wood: 2, metal: 3, lamp: 4, media: 5, paint: 6 };
const HEX = h => new THREE.Color(h).toArray();      // sRGB 글자를 선형으로
export class Mason {
  constructor() { Object.assign(this, { p: [], n: [], c: [], f: [], k: [], i: [] }); this.m = null; }
  // 네 점 [x, y, z]은 바깥에서 보아 시계 반대 방향. w, h: 면의 크기, u: 가로 무늬의 시작
  quad(P, c, k = 0, w, h, u = 0, v = 0) {
    if (this.m) P = P.map(this.m); const [a, b, , d] = P, e = [0, 1, 2].map(i => b[i] - a[i]), f = [0, 1, 2].map(i => d[i] - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, o = this.p.length / 3; w ??= Math.hypot(...e); h ??= Math.hypot(...f); if (typeof c === 'string') c = HEX(c);
    P.forEach((q, i) => { this.p.push(q[0], q[2], -q[1]); this.n.push(n[0] / l, n[2] / l, -n[1] / l); this.c.push(...c); this.f.push(u + (i === 1 || i === 2 ? w : 0), v + (i > 1 ? h : 0)); this.k.push(k); }); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // 상자. c, k: 옆면, tc, tk: 윗면. skip: 빼는 면('w', 'e', 's', 'n', 't', 'b')
  box(x0, x1, y0, y1, z0, z1, c, k = 0, tc = c, tk = k === 1 || k === 3 ? 0 : k, skip = 'b') {
    const q = (s, a, b, d, e, C = c, kk = k) => { if (!skip.includes(s)) this.quad([a, b, d, e], C, kk); };
    q('s', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); q('e', [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); q('n', [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); q('w', [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); q('t', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], tc, tk); q('b', [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]); return this;
  }
  // 자리와 방향을 옮겨서 짓는다
  put(x, y, z, a, f) { const c = Math.cos(a), s = Math.sin(a), was = this.m; this.m = p => { const q = [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, z + p[2]]; return was ? was(q) : q; }; f(this); this.m = was; return this; }
  // 윤곽을 세운 기둥꼴. 윤곽은 시계 반대 방향
  prism(P, z0, z1, c, k = 0, tc = c, tk = 0) {
    if (P.reduce((a, q, i) => { const r = P[(i + 1) % P.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0) < 0) P = [...P].reverse(); let u = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.quad([[...a, z0], [...b, z0], [...b, z1], [...a, z1]], c, k, l, z1 - z0, u); u += l; });
    this.flat(P, z1, tc, tk); return this;
  }
  flat(P, z, c, k = 0) { if (typeof c === 'string') c = HEX(c); const o = this.p.length / 3; for (const [x, y] of P) { this.p.push(x, z, -y); this.n.push(0, 1, 0); this.c.push(...c); this.f.push(x, y); this.k.push(k); } for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(...q)), [])) this.i.push(o + a, o + b, o + d); }
  // 선을 따라 세운 벽. lo, hi: 자리마다의 밑과 위 높이. 안쪽(선의 왼쪽)으로 두께 w
  wall(P, w, lo, hi, c, k = 0, step = 6) {
    const L = new Line(P), S = new Set([0, L.L]); L.S.forEach(s => S.add(s)); for (let s = step; s < L.L; s += step) if (![...S].some(q => Math.abs(q - s) < 1.5)) S.add(s); const T = [...S].sort((a, b) => a - b).map(s => { const a = L.at(Math.max(0, s - .01)), b = L.at(Math.min(L.L, s + .01)), nx = -(a.dy + b.dy), ny = a.dx + b.dx, l = Math.hypot(nx, ny) || 1, q = L.at(s), m = 2 / Math.max(1, l), x = q.x, y = q.y; return { s, a: [x, y], b: [x + nx / l * w * m, y + ny / l * w * m], z0: lo(x, y), z1: hi(x, y) }; });
    for (let i = 1; i < T.length; i++) { const p = T[i - 1], q = T[i], l = q.s - p.s, ph = p.z1 - p.z0; this.quad([[...p.a, p.z0], [...q.a, q.z0], [...q.a, q.z1], [...p.a, p.z1]], c, k, l, ph, p.s); this.quad([[...q.b, q.z0], [...p.b, p.z0], [...p.b, p.z1], [...q.b, q.z1]], c, k, l, ph, p.s); this.quad([[...p.a, p.z1], [...q.a, q.z1], [...q.b, q.z1], [...p.b, p.z1]], c, k, l, w, p.s); }
    for (const [e, f] of [[T[0], 0], [T.at(-1), 1]]) { const a = f ? e.a : e.b, b = f ? e.b : e.a; this.quad([[...a, e.z0], [...b, e.z0], [...b, e.z1], [...a, e.z1]], c, k); } return this;
  }
  // 난간: 손잡이와 살. z: 자리마다의 바닥
  rail(P, z, h = 1.1, c = '#5b6064', gap = 1.6) { const L = new Line(P), n = Math.max(1, Math.round(L.L / gap)); for (let i = 0; i <= n; i++) { const q = L.at(i / n * L.L), b = z(q.x, q.y), a = Math.atan2(q.dy, q.dx); this.put(q.x, q.y, b, a, m => { m.box(-.025, .025, -.025, .025, 0, h, c, 6); }); if (i < n) { const r = L.at((i + 1) / n * L.L), e = z(r.x, r.y), l = Math.hypot(r.x - q.x, r.y - q.y); for (const [t, w] of [[h, .035], [h * .66, .012], [h * .34, .012]]) this.bar([q.x, q.y, b + t], [r.x, r.y, e + t], w, c, 6); } } return this; }
  bar(a, b, w, c, k = 6) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w, P = (q, s, t) => [q[0] + nx * s, q[1] + ny * s, q[2] + w * t]; for (const [s, t, u, v] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]]) this.quad([P(b, s, t), P(a, s, t), P(a, u, v), P(b, u, v)], c, k); }
  // 자연석. 정이십면체를 눌러 만든다
  rock(x, y, z, r, s, c) { const g = new THREE.IcosahedronGeometry(1, 1).attributes.position, R = rng(s), t = R() * 6, C = Math.cos(t), S = Math.sin(t), kx = .75 + .5 * R(), kz = .45 + .3 * R(), f = R() * 9; if (typeof c === 'string') c = HEX(c); const o = this.p.length / 3, v = []; for (let i = 0; i < g.count; i++) { const a = g.getX(i), b = g.getY(i), d = g.getZ(i), q = r * (.86 + .22 * Math.sin(a * 4 + f) * Math.cos(d * 5 + b * 3 + f)), X = a * q * kx, Y = d * q; v.push([x + X * C - Y * S, z + Math.max(-.4, b) * q * kz * 1.5, -(y + X * S + Y * C)]); } for (let i = 0; i < v.length; i += 3) { const [a, b, d] = [v[i], v[i + 2], v[i + 1]], e = [0, 1, 2].map(j => b[j] - a[j]), h = [0, 1, 2].map(j => d[j] - a[j]), n = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]], l = Math.hypot(...n) || 1; for (const q of [a, b, d]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...c); this.f.push(q[0], q[1] - q[2]); this.k.push(0); } } for (let i = 0; i < v.length; i++) this.i.push(o + i); }
  done() { const g = new THREE.BufferGeometry(), set = (n, a, w) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, w)); set('position', this.p, 3); set('normal', this.n, 3); set('aC', this.c, 3); set('aF', this.f, 2); set('aK', this.k, 1); g.setIndex(this.i); return g; }
}
export const masonMat = () => std({ roughness: .8, envMapIntensity: .8 }, { vpars: 'attribute vec3 aC; attribute vec2 aF; attribute float aK; varying vec3 vC; varying vec2 vF; varying float vK;', vert: 'vC=aC; vF=aF; vK=aK;', pars: 'varying vec3 vC; varying vec2 vF; varying float vK;',
  albedo: `float cd=distance(vW,cameraPosition), side=1.-step(.6,abs(vN0.y)), a=texture2D(uN,vF*.023+vC.xy).r, b=texture2D(uN,vF*vec2(.21,.05)).g, e=texture2D(uN,vF*.9).b, fx=max(fwidth(vF.x),1e-4), fy=max(fwidth(vF.y),1e-4), near=smoothstep(3.,.4,cd), pane=0.; vec3 c=vC;
      if(vK<.5){ c*=1.+(a-.5)*.42+(b-.5)*.40*side+(e-.5)*.24*near; vec2 j=abs(fract(vF/vec2(3.6,2.4))-.5)*vec2(3.6,2.4); c*=1.-.20*side*smoothstep(4.,1.,cd)*max(smoothstep(.02+fx,.02,1.8-j.x),smoothstep(.02+fy,.02,1.2-j.y)); }
      else if(vK<1.5){ vec2 q=fract(vF/vec2(1.6,3.6)); float w=clamp(fx/.5,0.,1.); pane=smoothstep(.04,.04+fx/1.6,q.x)*smoothstep(.96,.96-fx/1.6,q.x)*smoothstep(.13,.13+fy/3.6,q.y)*smoothstep(.97,.97-fy/3.6,q.y); pane=mix(pane,.76,w); c=mix(vC,vec3(.035,.055,.062)*(.6+.9*h21(floor(vF/vec2(1.6,3.6)))),pane); }
      else if(vK<2.5){ float q=vF.y/.145, w=clamp(fy/.145,0.,1.), i=floor(q); c*=mix((.72+.5*h21(vec2(i,floor(vF.x/3.+h21(vec2(i,3.))))))*(1.-.6*smoothstep(.12,.04,abs(fract(q)-.5)>.42?.0:.2)),.93,w)*(1.+(b-.5)*.5); }
      else if(vK<3.5){ float w=clamp(fx/.15,0.,1.); c*=mix(.80+.28*smoothstep(.2,.5,abs(fract(vF.x/.3)-.5)),.92,w)*(1.+(a-.5)*.16); } else if(vK>5.5) c*=1.+(a-.5)*.2;
      if(vK>4.5&&vK<5.5) c=vec3(.02); diffuseColor.rgb=c;`,
  rough: 'roughnessFactor=mix(roughnessFactor,.14,pane); if(vK>2.5&&vK<3.5) roughnessFactor=.5;',
  // 밤: 창 안의 불빛, 등, 다리 밑의 흐르는 빛(무늬는 새로 만든 것이다)
  emit: `if(vK>.5&&vK<1.5){ float h=h21(floor(vF/vec2(6.4,3.6))+floor(vC.r*50.)); totalEmissiveRadiance+=mix(vec3(1.,.66,.34),vec3(1.,.84,.62),h21(floor(vF/vec2(6.4,3.6))+7.))*pane*uLamp*(h<.42?.035:.10+.55*h*h)*(.55+.7*fract(vF.y/3.6)); } else if(vK>3.5&&vK<4.5) totalEmissiveRadiance+=vC*uLamp*2.6;
      else if(vK>4.5&&vK<5.5){ vec2 q=vF*.055; float t=uT*.05, n=texture2D(uN,q+vec2(t,-t*.4)).r, m=texture2D(uN,q*1.7-vec2(t*.7,t*.2)+n*.35).g, w=smoothstep(.10,.0,abs(fract((m+n)*2.4)-.5)); vec3 s=mix(vec3(.05,.20,.42),vec3(.62,.22,.34),smoothstep(.35,.68,n)); s=mix(s,vec3(1.,.66,.30),w*.6); totalEmissiveRadiance+=s*uLamp*.62; }
      totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.5,.55,.8)*.11*uNight+vec3(1.,.70,.40)*uLamp*.085*(side*.6+.5));` });

// ── 나무: shared/trees.js를 쓴다. 그 모듈은 1 단위를 1m로 보므로, 뿌리 안의 m로 옮긴 카메라를 넘기고 셰이더 안의 거리도 m로 고친다
const CROWN = { oak: [4.3, .26], zelkova: [6.6, .24], ginkgo: [3.2, .2], maple: [3.6, .24], cherry: [4.4, .24], willow: [4.4, .12], pine: [4, .4] }, HIGH = { oak: 13, zelkova: 13, ginkgo: 15, maple: 7, cherry: 7.5, willow: 10, pine: 12 };
export class Eye {      // 뿌리 안에서 본 카메라
  constructor(root) { this.root = root; this.cam = new THREE.PerspectiveCamera(); this.q = new THREE.Quaternion(); root.updateMatrixWorld(true); this.inv = root.matrixWorld.clone().invert(); root.getWorldQuaternion(this.q).invert(); this.s = new THREE.Vector3(); }
  look(c) { const e = this.cam; e.position.setFromMatrixPosition(c.matrixWorld).applyMatrix4(this.inv); c.matrixWorld.decompose(this.s, e.quaternion, this.s); e.position.setFromMatrixPosition(c.matrixWorld).applyMatrix4(this.inv); e.quaternion.premultiply(this.q); e.fov = c.fov; e.aspect = c.aspect; e.near = c.near / M; e.far = c.far / M; e.updateProjectionMatrix(); e.updateMatrixWorld(); return e; }
}
// 먼 단계의 나무는 잎이 큰 덩이라 그늘이 져서 가까운 단계보다 어둡다. LIFT만큼 밝혀 단계가 바뀌는 자리가 보이지 않게 한다
const LIFT = '1.85';
export class Grove {
  // list: { kind, x, y, z, h }. 종류마다 따로 만든다(한꺼번에 만들면 화면이 멈춘다)
  constructor(root, list) { this.root = root; this.list = list; this.sets = []; }
  *grow(far) {
    for (const k of new Set(this.list.map(t => t.kind))) {
      const T = new Trees(this.root, lit, this.list.filter(t => t.kind === k).map(t => ({ kind: k, at: [t.x, t.z, -t.y], h: t.h, tint: t.tint })), { far, wind: .8, detail: .48, caps: [40, 260, 5000, 14000, 80000] }); T.root.visible = false; const seen = new Set();
      T.root.traverse(o => { const m = o.material; if (!m || seen.has(m)) return; seen.add(m); const old = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('distance(p,cameraPosition)', 'distance(p*.01,cameraPosition)*100.').replace('rind(vTW)', 'rind(vTW*100.)').replace('distance(vTW,cameraPosition)<.55', 'distance(vTW,cameraPosition)<.0055'); if (!m.alphaTest) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'if(diffuseColor.g>diffuseColor.r*1.1) diffuseColor.rgb*=LIFT;\n#include <roughnessmap_fragment>'.replace('LIFT', LIFT)); }; m.customProgramCacheKey = () => 'park' + !m.alphaTest + key.call(m); }); this.sets.push(T); yield;
    }
  }
  update(dt, eye, sun) { for (const T of this.sets) { T.U.uToSun.value.copy(sun).multiplyScalar(.034); T.update(dt, eye); } } show(v) { for (const T of this.sets) T.root.visible = v; }
  // 단순한 나무갓. 그림자를 드리우고 물에 비치며, 새가 부딪힐 모양이 된다. 자리는 장면의 단위다(solid.js가 그대로 읽는다)
  blobs() {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, L = this.list.filter(t => CROWN[t.kind]), O = new THREE.Object3D(), W = new THREE.Matrix4(), P = []; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), q = .80 + .20 * Math.abs(Math.sin(a * 5 + b * 3) * Math.cos(c * 4)); P.push(a * q, .63 + b * q * .37, c * q); } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 2, A = [Math.cos(a) * .05, Math.sin(a) * .05], B = [Math.cos(b) * .05, Math.sin(b) * .05]; P.push(A[0], 0, A[1], A[0], .4, A[1], B[0], .4, B[1], A[0], 0, A[1], B[0], .4, B[1], B[0], 0, B[1]); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.computeVertexNormals();
    const m = new THREE.InstancedMesh(q, lit({ roughness: 1, color: new THREE.Color().setRGB(.050, .092, .026) }), L.length); L.forEach((t, i) => { const w = CROWN[t.kind][0] * t.h / HIGH[t.kind] * .92; O.position.set(t.x, t.z, -t.y); O.rotation.y = i; O.scale.set(w, t.h, w); O.updateMatrix(); m.setMatrixAt(i, W.multiplyMatrices(this.root.matrixWorld, O.matrix)); }); m.computeBoundingSphere(); return m;
  }
}

// ── 풀포기: 가까이에서만 보이는 억새와 들풀. L: { x, y, z, h, c: [빛깔 셋], tip: 이삭의 정도 }
export function tufts(root, L, far) {
  const r = rng(5), P = [], T = [], C = new Float32Array(L.length * 4), H = new Float32Array(L.length), I = [], n = 24; for (let i = 0; i < n; i++) { const a = r() * 6.283, s = .16 + .30 * r(), h = .62 + .38 * r(), c = Math.cos(a), d = Math.sin(a), w = .010 + .008 * r(), o = .10 * r(), b = P.length / 3; for (const [t, k] of [[0, 1], [.5, .8], [1, 0]]) for (const e of k ? [-1, 1] : [0]) { const x = o + s * t * t; P.push(c * x - d * w * k * e, h * (t - .22 * t * t * s), d * x + c * w * k * e); T.push(t, i / n); } I.push(b, b + 1, b + 3, b, b + 3, b + 2, b + 2, b + 3, b + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  const m = new THREE.InstancedMesh(g, lit({ roughness: 1, side: THREE.DoubleSide }, { vpars: 'uniform float uT; attribute vec2 aT; attribute vec4 aC; varying vec2 vT; varying vec4 vC;', pre: `vT=aT; vC=aC; { vec4 o=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float k=smoothstep(${far.toFixed(2)},${(far * .6).toFixed(2)},distance(o.xyz,cameraPosition)); transformed*=k; transformed.xz+=vec2(sin(uT*1.6+o.x*90.),cos(uT*1.3+o.z*70.))*.05*aT.x*aT.x; }`, pars: 'varying vec2 vT; varying vec4 vC;', albedo: 'diffuseColor.rgb=mix(vC.rgb*(.35+.8*vT.x),vec3(.50,.42,.32),smoothstep(.62,.95,vT.x)*vC.a)*(.75+.5*fract(vT.y*7.3));' }), L.length), O = new THREE.Object3D();
  L.forEach((t, i) => { O.position.set(t.x, t.z, -t.y); O.rotation.y = i * 2.4; O.scale.set(t.h, t.h, t.h); O.updateMatrix(); m.setMatrixAt(i, O.matrix); C.set([...t.c, t.tip ?? 0], i * 4); }); g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4)); m.receiveShadow = true; m.computeBoundingSphere(); m.layers.set(1); root.add(m); return m;
}
