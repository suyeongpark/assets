import * as THREE from 'three';
import { U, HEAD, std, named } from './look.js';
import { Trees } from '../../../../shared/trees.js';
import { People } from '../../../../shared/people.js';
import { Props } from '../../../../shared/props.js';
import { weld } from '../../../../shared/batch.js';
import { rng } from '../../../../shared/noise.js';
import { glow as points } from '../../../../shared/glow.js';
// 섬과 강변 공원을 짓는 도구. 자리는 공원마다 정한 뿌리(root) 안의 m이다: x 가로, y 세로(북쪽), z 수면에서의 높이. 도형에는 (x, z, -y)로 적고, 뿌리를 M배로 줄여 장면(1 = 100m)에 놓는다
export const M = .01, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const NIGHT = 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.5,.55,.8)*.12*uNight+vec3(1.,.72,.42)*uLamp*.12);', lit = (o, p) => std(o, { ...p, emit: NIGHT + (p?.emit ?? '') });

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

// 섬의 자리와 장면의 자리(100m, 동쪽과 북쪽)를 오간다
export const frame = ({ at, turn }) => { const c = Math.cos(turn), s = Math.sin(turn); return { to: (x, y) => [at[0] + (x * c - y * s) * M, at[1] + (x * s + y * c) * M], from: (X, Y) => { const a = (X - at[0]) / M, b = (Y - at[1]) / M; return [a * c + b * s, -a * s + b * c]; } }; };

// ── 땅: 칸마다 두 삼각형을 두고 inside가 0인 선에서 자른다. 높이가 다른 두 땅(축대의 위와 아래)은 따로 만들어 그 사이에 벽을 세운다. 조금씩 하는 생성기다
export function* sheet([x0, x1, y0, y1], cell, inside, high) {
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, D = new Float32Array(nx * ny), id = new Int32Array(nx * ny).fill(-1), cut = new Map(), p = [], n = [], I = [], X = i => x0 + i % nx * cell, Y = i => y0 + Math.floor(i / nx) * cell; for (let i = 0; i < D.length; i++) { D[i] = inside(X(i), Y(i)); if (i % 1500 === 1499) yield; }
  const add = (x, y) => { const e = .7, h = high(x, y), a = high(x - e, y) - high(x + e, y), b = high(x, y + e) - high(x, y - e), l = Math.hypot(a, 2 * e, b); p.push(x, h, -y); n.push(a / l, 2 * e / l, b / l); return p.length / 3 - 1; }, vert = i => id[i] < 0 ? id[i] = add(X(i), Y(i)) : id[i], edge = (i, j) => { const k = i < j ? i * 1e6 + j : j * 1e6 + i; if (!cut.has(k)) { const t = D[i] / (D[i] - D[j]); cut.set(k, add(mix(X(i), X(j), t), mix(Y(i), Y(j), t))); } return cut.get(k); };
  const tri = (...v) => { const Q = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (D[a] >= 0) Q.push(vert(a)); if (D[a] >= 0 !== D[b] >= 0) Q.push(edge(a, b)); } for (let k = 2; k < Q.length; k++) I.push(Q[0], Q[k - 1], Q[k]); };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; tri(a, a + 1, a + nx + 1); tri(a, a + nx + 1, a + nx); if (a % 400 === 399) yield; } return { p, n, I };
}
export const joinSheets = L => { const g = new THREE.BufferGeometry(), P = [], N = [], I = []; for (const s of L) { const b = P.length / 3; for (const v of s.p) P.push(v); for (const v of s.n) N.push(v); for (const v of s.I) I.push(b + v); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; };
// 땅에 칠할 그림. 붓은 m로 쓴다
export class Paper {
  constructor([x0, x1, y0, y1], width) { const k = width / (x1 - x0), c = this.c = document.createElement('canvas'); c.width = width; c.height = Math.round((y1 - y0) * k); const g = this.g = c.getContext('2d'); g.setTransform(k, 0, 0, -k, -x0 * k, y1 * k); g.lineJoin = g.lineCap = 'round'; this.box = [x0, x1, y0, y1]; }
  path(P, close) { const g = this.g; g.beginPath(); P.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); if (close) g.closePath(); } fill(P, c) { this.path(P, 1); this.g.fillStyle = c; this.g.fill(); } line(P, w, c, close) { this.path(P, close); this.g.lineWidth = w; this.g.strokeStyle = c; this.g.stroke(); }
  // 물가의 모양을 따라 번지는 얼룩. n개를 네모 안에 흩뿌린다. keep(x, y)이 거짓이면 뺀다
  dabs(r, n, [x0, x1, y0, y1], size, C, a, keep) { const g = this.g; for (let i = 0; i < n; i++) { const x = mix(x0, x1, r()), y = mix(y0, y1, r()), s = size * (.4 + r()), k = .4 + .6 * r(), c = C[Math.floor(r() * C.length)], t = r() * 3, u = .4 + .6 * r(); if (keep && !keep(x, y)) continue; g.globalAlpha = a * u; g.fillStyle = c; g.beginPath(); g.ellipse(x, y, s, s * k, t, 0, 7); g.fill(); } g.globalAlpha = 1; }
  tex(color) { const t = new THREE.CanvasTexture(this.c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
}
// 밤에 불빛이 비추는 자리. L: [x, y, 반지름, 세기]
export function glowPaper(box, width, L) { const G = new Paper(box, width), h = G.g; h.fillStyle = '#000'; h.fillRect(box[0], box[2], box[1] - box[0], box[3] - box[2]); h.globalCompositeOperation = 'lighter'; for (const [x, y, s, a] of L) { const q = h.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.35, `rgba(255,255,255,${a * .42})`); q.addColorStop(1, 'rgba(255,255,255,0)'); h.fillStyle = q; h.fillRect(x - s, y - s, s * 2, s * 2); } return G; }
// 땅의 재질. 셰이더는 모든 섬이 함께 쓰고, 그림과 그 자리만 섬마다 다르다. map: 빛깔 그림, light: 밤에 가로등이 비추는 자리(빨강). 초록이면 풀, 아니면 포장으로 보고 가까이에서 잔무늬를 더한다
const LEAF = `vec2 leaf(vec2 p,float w){ float a=0.; for(int i=0;i<3;i++){ p=mat2(.76,.65,-.65,.76)*p*1.13+7.3; vec2 c=floor(p), f=p-c-.5; float h=h21(c), k=h21(c+19.), t=(h-.5)*2.4; f-=vec2(k-.5,h-.5)*.4; f=vec2(f.x*cos(t)+f.y*sin(t),f.y*cos(t)-f.x*sin(t)); float s=smoothstep(.12+w,.12,abs(f.x)*(1.+max(f.y,0.)*1.6))*smoothstep(.56,.40,abs(f.y)); a=mix(a,.45+.75*k+f.y*.5,s); } return vec2(a,0.); }`;
const SOIL = `float k1=smoothstep(6.,1.2,cd), k2=smoothstep(1.6,.25,cd), k3=smoothstep(.4,.06,cd); vec2 q=mat2(.82,.57,-.57,.82)*vG; float a=texture2D(uN,q*.011).r, b=texture2D(uN,vG*.047).g, c=texture2D(uN,q.yx*.21+vec2(a,b)*.9).b, e=texture2D(uN,vG*1.3+vec2(b,a)*4.).r;
      vec2 uv=(vG+(vec2(b,c)-.5)*.5*k2-uBoxP.xy)/uBoxP.zw; vec3 g=texture2D(uPark,uv).rgb; float gr=smoothstep(.02,.07,g.g-max(g.r,g.b)*1.02), fw=max(fwidth(q.x),fwidth(q.y))*15.;
      float l=fw<.5&&gr>.05?leaf(q*15.,fw).x:.45; g*=1.+gr*((a-.5)*.55+(b-.5)*.45+(c-.5)*.75*k1+(e-.5)*.55*k2+(l-.45)*.95*smoothstep(.36,.10,fw)); g=mix(g,g*vec3(1.24,1.08,.78),gr*smoothstep(.52,.72,a*.5+b*.5)*.6);
      // 포장: 얼룩, 이음매, 잔돌
      float pv=1.-gr; g*=1.+pv*((a-.5)*.25+(b-.5)*.28+(c-.5)*.22*k1+(e-.5)*.30*k2+(texture2D(uN,vG*7.).g-.5)*.3*k3); vec2 j=abs(fract(vG/vec2(1.2,.6)+vec2(.5*step(.5,fract(vG.y/1.2)),0.))-.5)*vec2(1.2,.6); float jw=max(fwidth(vG.x),fwidth(vG.y)); g*=1.-pv*.28*k2*smoothstep(.13,.10,g.r-g.b)*smoothstep(.012+jw,.012,min(j.x,j.y))*smoothstep(.18,.26,g.r);`;
const POOL = 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.70,.38)*uLamp*(pool*1.9+.05)+vec3(.55,.62,.9)*uNight*.13);';
// land: 둘레의 땅과 이어지는 강변 공원. 불빛 그림의 초록만큼만 이 그림을 쓰고(파랑은 물이 담긴 자리: 잔물결이 일고 하늘이 비친다), 나머지는 둘레의 땅과 같은 무늬(land.js의 LAND)를 그린다
const NONE = new THREE.DataTexture(new Uint8Array(4), 1, 1); NONE.needsUpdate = true;      // uPlow: 눈을 치운 자리. 눈이 올 때 parks.js가 채운다
export function groundMat(paper, glow, land) {
  const [x0, x1, y0, y1] = paper.box, own = { uPark: { value: paper.tex(true) }, uGlowP: { value: glow.tex(false) }, uPlow: { value: NONE }, uBoxP: { value: new THREE.Vector4(x0, y0, x1 - x0, y1 - y0) } }, pars = `varying vec2 vG; uniform sampler2D uPark,uGlowP,uPlow; uniform vec4 uBoxP; ${LEAF}`, at = { vpars: 'varying vec2 vG;', vert: 'vG=vec2(position.x,-position.z);' };
  const m = std({ name: 'Land Park', roughness: .95, envMapIntensity: .75, polygonOffset: !!land, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, land ? { ...at, pars: pars + land.pars, bump: land.bump + ' if(kW.z>.01) normal=normalize(mix(normal,(viewMatrix*vec4(normalize(vec3(kW.x*.16,1.,kW.y*.16)),0.)).xyz,kW.z));', rough: 'roughnessFactor=mix(roughnessFactor,.10,wt);', albedo: `vec4 kB=vec4(0.); float am=texture2D(uGlowP,(vG-uBoxP.xy)/uBoxP.zw).g; ${land.albedo.replace('LANDIF', 'if(am<.995)')} float pool, wt, gr0; vec3 kW=vec3(0.); { vec3 same=mix(vec3(.075,.135,.030),vec3(.135,.180,.050),n1)*(.85+.3*n2)/vec3(.105,.157,.040); ${SOIL} gr0=gr; g*=mix(vec3(1.),same,gr*.8); vec4 lp=texture2D(uGlowP,uv); pool=lp.r; wt=lp.b*smoothstep(.03,.09,g.b-g.r)*am; if(wt>.01){ float r1=texture2D(uN,vG*.09+uT*vec2(.021,.013)).r, r2=texture2D(uN,vG.yx*.31-uT*vec2(.017,.026)).g; g=mix(g,texture2D(uPark,uv).rgb*(.42+.5*r1+.35*smoothstep(.07,.0,abs(r1+r2-1.))*k2),wt); kW=vec3(r1-.5,r2-.5,wt); } diffuseColor.rgb=mix(diffuseColor.rgb,g,am); } town01*=1.-am; kB.x*=1.-am;`, emit: `if(am<.99){ ${land.emit} } ${POOL.replace('+vec3(.55,.62,.9)*uNight*.13', '')}` } : { ...at, pars, albedo: `float cd=distance(vW,cameraPosition); ${SOIL} diffuseColor.rgb=g; float pool=texture2D(uGlowP,uv).r;`, emit: POOL }), was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, own); }; m.userData.own = own; return m;
}
// 가로등의 빛점. 멀어도 최소 크기를 지키고 대신 어두워진다
export const dots = n => points(n, { uniforms: U, head: HEAD, wide: false, size: '.055', min: '1.5', max: '60.', dim: '.30', ramp: '.8', fade: ['(uHz*1.2)', '1.4'], more: '*rim(position.xz)', core: ['a*a*a', '.8', '.40', '1.5'], order: 8 });

// ── 짓기: 판과 상자를 한 도형에 모은다. aC 빛깔(선형 RGB), aF 면 위의 자리[m], aK 감: 0 콘크리트, 1 유리벽, 2 나무 널, 3 골 진 금속판, 4 등, 5 영상, 6 칠한 것, 7 밤에 조명을 받는 것, 8 밤에 빛깔이 바뀌는 유리벽, 9 물
export const K = { stone: 0, glass: 1, wood: 2, metal: 3, lamp: 4, media: 5, paint: 6, flood: 7, led: 8, pond: 9 };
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
  flat(P, z, c, k = 0) { if (typeof c === 'string') c = HEX(c); const o = this.p.length / 3; for (const [x, y] of P) { const q = this.m ? this.m([x, y, z]) : [x, y, z]; this.p.push(q[0], q[2], -q[1]); this.n.push(0, 1, 0); this.c.push(...c); this.f.push(x, y); this.k.push(k); } for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(...q)), [])) this.i.push(o + a, o + b, o + d); }
  // 선을 따라 세운 벽. lo, hi: 자리마다의 밑과 위 높이. 안쪽(선의 왼쪽)으로 두께 w, 음수면 바깥쪽으로
  wall(P, w, lo, hi, c, k = 0, step = 6) {
    const L = new Line(P), S = new Set([0, L.L]); L.S.forEach(s => S.add(s)); for (let s = step; s < L.L; s += step) if (![...S].some(q => Math.abs(q - s) < 1.5)) S.add(s); const T = [...S].sort((a, b) => a - b).map(s => { const a = L.at(Math.max(0, s - .01)), b = L.at(Math.min(L.L, s + .01)), nx = -(a.dy + b.dy), ny = a.dx + b.dx, l = Math.hypot(nx, ny) || 1, q = L.at(s), m = 2 / Math.max(1, l), x = q.x, y = q.y; const o = [x, y], e = [x + nx / l * w * m, y + ny / l * w * m]; return { s, a: w < 0 ? e : o, b: w < 0 ? o : e, z0: lo(x, y), z1: hi(x, y) }; });
    for (let i = 1; i < T.length; i++) { const p = T[i - 1], q = T[i], l = q.s - p.s, ph = p.z1 - p.z0; this.quad([[...p.a, p.z0], [...q.a, q.z0], [...q.a, q.z1], [...p.a, p.z1]], c, k, l, ph, p.s); this.quad([[...q.b, q.z0], [...p.b, p.z0], [...p.b, p.z1], [...q.b, q.z1]], c, k, l, ph, p.s); this.quad([[...p.a, p.z1], [...q.a, q.z1], [...q.b, q.z1], [...p.b, p.z1]], c, k, l, Math.abs(w), p.s); }
    for (const [e, f] of [[T[0], 0], [T.at(-1), 1]]) { const a = f ? e.a : e.b, b = f ? e.b : e.a; this.quad([[...a, e.z0], [...b, e.z0], [...b, e.z1], [...a, e.z1]], c, k); } return this;
  }
  // 둥글게 이어지는 벽. R: 아래부터 쌓은 고리들([x, y, z]의 목록, 시계 반대 방향). open: 고리를 닫지 않는다   both: 안쪽도 보인다
  loft(R, c, k = 0, { open, both } = {}) { let v = 0; for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i], n = a.length, h = Math.hypot(...[0, 1, 2].map(j => b[0][j] - a[0][j])); let u = 0; for (let j = 0; j < (open ? n - 1 : n); j++) { const e = (j + 1) % n, w = Math.hypot(...[0, 1, 2].map(q => a[e][q] - a[j][q])), C = typeof c === 'function' ? c(i, j) : c; this.quad([a[j], a[e], b[e], b[j]], C, k, w, h, u, v); if (both) this.quad([a[e], a[j], b[j], b[e]], C, k, w, h, u, v); u += w; } v += h; } return this; }
  // 땅을 파낸 자리: 바닥과 둘레의 벽
  pit(P, z0, hi, c, floor, k = 0) { const Q = [...P].reverse(); if (P.reduce((a, q, i) => { const r = P[(i + 1) % P.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0) < 0) Q.reverse(); this.flat([...Q].reverse(), z0, floor, k); return this.wall([...Q, Q[0]], .4, () => z0 - .1, hi, c); }
  // 줄을 따라 놓은 띠(다리의 상판). z(s): 윗면의 높이, y0, y1: 옆으로의 자리, d: 두께
  ribbon(L, s0, s1, step, z, [y0, y1], d, c, k = 0, tc = c, tk = k) { const n = Math.max(1, Math.round((s1 - s0) / step)), at = i => { const s = mix(s0, s1, i / n), a = L.at(s, y0), b = L.at(s, y1), h = z(s); return [[a.x, a.y, h], [b.x, b.y, h], s, typeof d === 'function' ? d(s) : d]; }; for (let i = 0; i < n; i++) { const [a, b, s, e] = at(i), [p, q, t, f] = at(i + 1), lo = (v, w) => [v[0], v[1], v[2] - w], l = t - s; this.quad([b, q, p, a], tc, tk, l, Math.abs(y1 - y0), s); this.quad([lo(b, e), lo(q, f), q, b], c, k, l, e, s); this.quad([lo(p, f), lo(a, e), a, p], c, k, l, e, s); this.quad([lo(a, e), lo(p, f), lo(q, f), lo(b, e)], c, k, l, Math.abs(y1 - y0), s); } return this; }
  // 난간: 손잡이와 살. z: 자리마다의 바닥
  rail(P, z, h = 1.1, c = '#5b6064', gap = 1.6) { const L = new Line(P), n = Math.max(1, Math.round(L.L / gap)); for (let i = 0; i <= n; i++) { const q = L.at(i / n * L.L), b = z(q.x, q.y), a = Math.atan2(q.dy, q.dx); this.put(q.x, q.y, b, a, m => { m.box(-.025, .025, -.025, .025, 0, h, c, 6); }); if (i < n) { const r = L.at((i + 1) / n * L.L), e = z(r.x, r.y), l = Math.hypot(r.x - q.x, r.y - q.y); for (const [t, w] of [[h, .035], [h * .66, .012], [h * .34, .012]]) this.bar([q.x, q.y, b + t], [r.x, r.y, e + t], w, c, 6); } } return this; }
  bar(a, b, w, c, k = 6) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w, P = (q, s, t) => [q[0] + nx * s, q[1] + ny * s, q[2] + w * t]; for (const [s, t, u, v] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]]) this.quad([P(b, s, t), P(a, s, t), P(a, u, v), P(b, u, v)], c, k); }
  // 자연석. 정이십면체를 눌러 만든다
  rock(x, y, z, r, s, c) { const g = new THREE.IcosahedronGeometry(1, 1).attributes.position, R = rng(s), t = R() * 6, C = Math.cos(t), S = Math.sin(t), kx = .75 + .5 * R(), kz = .45 + .3 * R(), f = R() * 9; if (typeof c === 'string') c = HEX(c); const o = this.p.length / 3, v = []; for (let i = 0; i < g.count; i++) { const a = g.getX(i), b = g.getY(i), d = g.getZ(i), q = r * (.86 + .22 * Math.sin(a * 4 + f) * Math.cos(d * 5 + b * 3 + f)), X = a * q * kx, Y = d * q; v.push([x + X * C - Y * S, z + Math.max(-.4, b) * q * kz * 1.5, -(y + X * S + Y * C)]); } for (let i = 0; i < v.length; i += 3) { const [a, b, d] = [v[i], v[i + 2], v[i + 1]], e = [0, 1, 2].map(j => b[j] - a[j]), h = [0, 1, 2].map(j => d[j] - a[j]), n = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]], l = Math.hypot(...n) || 1; for (const q of [a, b, d]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...c); this.f.push(q[0], q[1] - q[2]); this.k.push(0); } } for (let i = 0; i < v.length; i++) this.i.push(o + i); }
  done() { const g = new THREE.BufferGeometry(), set = (n, a, w) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, w)); set('position', this.p, 3); set('normal', this.n, 3); set('aC', this.c, 3); set('aF', this.f, 2); set('aK', this.k, 1); g.setIndex(this.i); return g; }
}
export const masonMat = () => std({ name: 'Building Park', roughness: .8, envMapIntensity: .8 }, { vpars: 'attribute vec3 aC; attribute vec2 aF; attribute float aK; varying vec3 vC; varying vec2 vF; varying float vK;', vert: 'vC=aC; vF=aF; vK=aK;', pars: 'varying vec3 vC; varying vec2 vF; varying float vK;',
  albedo: `float cd=distance(vW,cameraPosition), side=1.-step(.6,abs(vN0.y)), a=texture2D(uN,vF*.023+vC.xy).r, b=texture2D(uN,vF*vec2(.21,.05)).g, e=texture2D(uN,vF*.9).b, fx=max(fwidth(vF.x),1e-4), fy=max(fwidth(vF.y),1e-4), near=smoothstep(3.,.4,cd), pane=0.; vec3 c=vC;
      if(vK<.5){ c*=1.+(a-.5)*.42+(b-.5)*.40*side+(e-.5)*.24*near; vec2 j=abs(fract(vF/vec2(3.6,2.4))-.5)*vec2(3.6,2.4); c*=1.-.20*side*smoothstep(4.,1.,cd)*max(smoothstep(.02+fx,.02,1.8-j.x),smoothstep(.02+fy,.02,1.2-j.y)); }
      else if(vK<1.5){ vec2 q=fract(vF/vec2(1.6,3.6)); float w=clamp(fx/.5,0.,1.); pane=smoothstep(.04,.04+fx/1.6,q.x)*smoothstep(.96,.96-fx/1.6,q.x)*smoothstep(.13,.13+fy/3.6,q.y)*smoothstep(.97,.97-fy/3.6,q.y); pane=mix(pane,.76,w); c=mix(vC,vec3(.035,.055,.062)*(.6+.9*h21(floor(vF/vec2(1.6,3.6)))),pane); }
      else if(vK<2.5){ float q=vF.y/.145, w=clamp(fy/.145,0.,1.), i=floor(q); c*=mix((.72+.5*h21(vec2(i,floor(vF.x/3.+h21(vec2(i,3.))))))*(1.-.6*smoothstep(.12,.04,abs(fract(q)-.5)>.42?.0:.2)),.93,w)*(1.+(b-.5)*.5); }
      else if(vK<3.5){ float w=clamp(fx/.15,0.,1.); c*=mix(.80+.28*smoothstep(.2,.5,abs(fract(vF.x/.3)-.5)),.92,w)*(1.+(a-.5)*.16); } else if(vK>8.5){ float g=texture2D(uN,vF*.031).r*.6+texture2D(uN,vF*.17).g*.4, k=smoothstep(.50,.58,g); pane=1.-k; c=mix(vec3(.018,.040,.034),vC*(.7+.6*e),k); }
      else if(vK>7.5){ vec2 q=fract(vF/vec2(1.5,3.4)); float w=clamp(fx/.45,0.,1.); pane=smoothstep(.05,.05+fx/1.5,q.x)*smoothstep(.95,.95-fx/1.5,q.x)*smoothstep(.10,.10+fy/3.4,q.y); pane=mix(pane,.80,w); c=mix(vC,vec3(.020,.062,.066)*(.7+.8*h21(floor(vF/vec2(1.5,3.4)))),pane); }
      else if(vK>5.5) c*=1.+(a-.5)*.2;
      if(vK>4.5&&vK<5.5) c=vec3(.02); diffuseColor.rgb=c;`,
  rough: 'roughnessFactor=mix(roughnessFactor,.14,pane); if(vK>2.5&&vK<3.5) roughnessFactor=.5;',
  // 밤: 창 안의 불빛, 등, 다리 밑의 흐르는 빛(무늬는 새로 만든 것이다)
  emit: `if(vK>.5&&vK<1.5){ float h=h21(floor(vF/vec2(6.4,3.6))+floor(vC.r*50.)); totalEmissiveRadiance+=mix(vec3(1.,.66,.34),vec3(1.,.84,.62),h21(floor(vF/vec2(6.4,3.6))+7.))*pane*uLamp*(h<.42?.035:.10+.55*h*h)*(.55+.7*fract(vF.y/3.6)); } else if(vK>3.5&&vK<4.5) totalEmissiveRadiance+=vC*uLamp*2.6;
      else if(vK>4.5&&vK<5.5){ vec2 q=vF*.055; float t=uT*.05, n=texture2D(uN,q+vec2(t,-t*.4)).r, m=texture2D(uN,q*1.7-vec2(t*.7,t*.2)+n*.35).g, w=smoothstep(.10,.0,abs(fract((m+n)*2.4)-.5)); vec3 s=mix(vec3(.05,.20,.42),vec3(.62,.22,.34),smoothstep(.35,.68,n)); s=mix(s,vec3(1.,.66,.30),w*.6); totalEmissiveRadiance+=s*uLamp*.62; }
      else if(vK>6.5&&vK<7.5) totalEmissiveRadiance+=vC*vec3(1.,.90,.74)*uLamp*.34;
      else if(vK>7.5&&vK<8.5){ float t=uT*.022, n=texture2D(uN,vF*.007+vec2(t*.5,vC.r)).r; vec3 s=.5+.5*cos(6.2832*(vec3(0.,.30,.62)+t+vC.r*2.3+vF.y*.007+n*.32)); s=mix(s*s,vec3(.42,.52,.70),.38); totalEmissiveRadiance+=s*uLamp*(.80-.60*pane)*(.65+.6*n); }
      totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.5,.55,.8)*.11*uNight+vec3(1.,.70,.40)*uLamp*.085*(side*.6+.5));` });

// ── 나무: shared/trees.js를 쓴다. 그 모듈은 1 단위를 1m로 보므로, 뿌리 안의 m로 옮긴 카메라를 넘기고 셰이더 안의 거리도 m로 고친다
const CROWN = { oak: [4.3, .26], zelkova: [6.6, .24], ginkgo: [3.2, .2], maple: [3.6, .24], cherry: [4.4, .24], willow: [4.4, .12], pine: [4, .4], fir: [3.1, .1] }, HIGH = { oak: 13, zelkova: 13, ginkgo: 15, maple: 7, cherry: 7.5, willow: 10, pine: 12, fir: 17 };
export class Eye {      // 뿌리 안에서 본 카메라
  constructor(root) { this.root = root; this.cam = new THREE.PerspectiveCamera(); this.q = new THREE.Quaternion(); root.updateMatrixWorld(true); this.inv = root.matrixWorld.clone().invert(); root.getWorldQuaternion(this.q).invert(); this.s = new THREE.Vector3(); }
  look(c) { const e = this.cam; e.position.setFromMatrixPosition(c.matrixWorld).applyMatrix4(this.inv); c.matrixWorld.decompose(this.s, e.quaternion, this.s); e.position.setFromMatrixPosition(c.matrixWorld).applyMatrix4(this.inv); e.quaternion.premultiply(this.q); e.fov = c.fov; e.aspect = c.aspect; e.near = c.near / M; e.far = c.far / M; e.updateProjectionMatrix(); e.updateMatrixWorld(); return e; }
}
// 먼 단계의 나무는 잎이 큰 덩이라 그늘이 져서 가까운 단계보다 어둡다. LIFT만큼 밝혀 단계가 바뀌는 자리가 보이지 않게 한다
const LIFT = k => k === 'willow' ? '1.30' : '1.85', FINER = { willow: .8 };      // 버드나무는 본디 잎빛이 밝고, 멀리서 가지가 넓은 판으로 보여 조금 더 멀리까지 자세히 그린다
export class Grove {
  // list: { kind, x, y, z, h }. 종류마다 따로 만든다(한꺼번에 만들면 화면이 멈춘다)
  constructor(root, list) { this.root = root; this.list = list; this.sets = []; }
  *grow(far) {
    for (const k of new Set(this.list.map(t => t.kind))) {
      const T = new Trees(this.root, named('Tree', lit), this.list.filter(t => t.kind === k).map(t => ({ kind: k, at: [t.x, t.z, -t.y], h: t.h, tint: t.tint })), { far, wind: .8, detail: FINER[k] ?? .48, caps: [40, 260, 5000, 14000, 80000] }); T.root.visible = false; const seen = new Set();
      T.root.traverse(o => { const m = o.material; if (!m || seen.has(m)) return; seen.add(m); m.userData.kind = k; const old = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('distance(p,cameraPosition)', 'distance(p*.01,cameraPosition)*100.').replace('rind(vTW)', 'rind(vTW*100.)').replace('distance(vTW,cameraPosition)<.55', 'distance(vTW,cameraPosition)<.0055'); if (!m.alphaTest) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'if(diffuseColor.g>diffuseColor.r*1.1) diffuseColor.rgb*=mix(LIFT,1.15,uNight);\n#include <roughnessmap_fragment>'.replace('LIFT', LIFT(k))); }; m.customProgramCacheKey = () => 'park' + LIFT(k) + !m.alphaTest + key.call(m); }); this.sets.push(T); yield;
    }
  }
  update(dt, eye, sun) { for (const T of this.sets) { T.U.uToSun.value.copy(sun).multiplyScalar(.034); T.update(dt, eye); } } show(v) { for (const T of this.sets) T.root.visible = v; }
  // 단순한 나무갓. 그림자를 드리우고 물에 비치며, 새가 부딪힐 모양이 된다. 자리는 장면의 단위다(solid.js가 그대로 읽는다). 멀리서 앞의 몇 그루만 그려도 고르게 성기도록 차례를 섞는다
  blobs([cr, cg, cb] = [.050, .092, .026]) {
    const L = this.list.filter(t => CROWN[t.kind]).map((t, i) => [Math.sin(i * 78.233) * 43758.5 % 1, t]).sort((a, b) => a[0] - b[0]).map(q => q[1]), O = new THREE.Object3D(), W = new THREE.Matrix4();
    // 자세한 것과, 1.5km보다 멀 때 쓰는 단순한 것
    const form = n => { const P = [], p = new THREE.IcosahedronGeometry(n ? 1 : 1.1, n).attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), q = .80 + .20 * Math.abs(Math.sin(a * 5 + b * 3) * Math.cos(c * 4)); P.push(a * q, .63 + b * q * .37, c * q); } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 2, A = [Math.cos(a) * .05, Math.sin(a) * .05], B = [Math.cos(b) * .05, Math.sin(b) * .05]; P.push(A[0], 0, A[1], A[0], .4, A[1], B[0], .4, B[1], A[0], 0, A[1], B[0], .4, B[1], B[0], 0, B[1]); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.computeVertexNormals(); weld(q); return q; }, forms = [form(1), form(0)], q = forms[0];
    const m = new THREE.InstancedMesh(q, lit({ name: 'Tree Far', roughness: 1, color: new THREE.Color().setRGB(cr, cg, cb) }), L.length); L.forEach((t, i) => { const w = CROWN[t.kind][0] * t.h / HIGH[t.kind] * .92; O.position.set(t.x, t.z, -t.y); O.rotation.y = i; O.scale.set(w, t.h, w); O.updateMatrix(); m.setMatrixAt(i, W.multiplyMatrices(this.root.matrixWorld, O.matrix)); }); m.computeBoundingSphere(); m.userData.forms = forms; return m;
  }
}

// ── 풀포기: 가까이에서만 보이는 억새와 들풀. L: { x, y, z, h, c: [빛깔 셋], tip: 이삭의 정도. 1을 넘으면 노란 꽃 }
export function tufts(root, L, far) {
  const r = rng(5), P = [], T = [], C = new Float32Array(L.length * 4), H = new Float32Array(L.length), I = [], n = 24; for (let i = 0; i < n; i++) { const a = r() * 6.283, s = .16 + .30 * r(), h = .62 + .38 * r(), c = Math.cos(a), d = Math.sin(a), w = .010 + .008 * r(), o = .10 * r(), b = P.length / 3; for (const [t, k] of [[0, 1], [.5, .8], [1, 0]]) for (const e of k ? [-1, 1] : [0]) { const x = o + s * t * t; P.push(c * x - d * w * k * e, h * (t - .22 * t * t * s), d * x + c * w * k * e); T.push(t, i / n); } I.push(b, b + 1, b + 3, b, b + 3, b + 2, b + 2, b + 3, b + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  const m = new THREE.InstancedMesh(g, lit({ name: 'Tree Reed', roughness: 1, side: THREE.DoubleSide }, { vpars: 'uniform float uT; attribute vec2 aT; attribute vec4 aC; varying vec2 vT; varying vec4 vC;', pre: `vT=aT; vC=aC; { vec4 o=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float k=smoothstep(${far.toFixed(2)},${(far * .6).toFixed(2)},distance(o.xyz,cameraPosition)); transformed*=k; transformed.xz+=vec2(sin(uT*1.6+o.x*90.),cos(uT*1.3+o.z*70.))*.05*aT.x*aT.x; }`, pars: 'varying vec2 vT; varying vec4 vC;', albedo: 'diffuseColor.rgb=mix(vC.rgb*(.35+.8*vT.x),mix(vec3(.50,.42,.32),vec3(.78,.58,.03),step(1.01,vC.a)),smoothstep(mix(.62,.34,step(1.01,vC.a)),mix(.95,.6,step(1.01,vC.a)),vT.x)*min(vC.a,1.))*(.75+.5*fract(vT.y*7.3));' }), L.length), O = new THREE.Object3D();
  L.forEach((t, i) => { O.position.set(t.x, t.z, -t.y); O.rotation.y = i * 2.4; O.scale.set(t.h, t.h, t.h); O.updateMatrix(); m.setMatrixAt(i, O.matrix); C.set([...t.c, t.tip ?? 0], i * 4); }); g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4)); m.receiveShadow = true; m.computeBoundingSphere(); m.layers.set(1); root.add(m); return m;
}

// ── 섬이나 공원 하나. 멀리서도 보이는 것(first)은 첫 화면이 나온 뒤에, 가까이에서만 보이는 것(work)은 다가갈 때 조금씩 짓는다. 그 사이에는 모형에 들어 있던 판(plate)이 자리를 지킨다
//   P: at, turn 뿌리의 자리와 방향   box 그림과 땅의 네모[m]   inside(x, y) 물가까지의 거리(안이 양수)   ground(x, y) 높이[m]   leaf 단순한 나무의 빛깔   reach 나무를 그리는 거리[100m]   shade [이보다 좁게 볼 때, 섬에서 이보다 가까울 때] 그림자를 자세히 그린다
//      skin 둘레의 땅과 이어지는 강변 공원이면 둘레 땅의 무늬. 그때는 *paint(가까이)를 두 번 부른다
//      *land() 땅의 도형(없으면 뺀다)   *paint() [빛깔, 불빛] 그림   house() 벽과 건물   plant() 나무   lamps() 가로등 [{ x, y, z, h }]      details(), weeds(), things(), folk(), busy(시각) 가까이의 것. 없으면 뺀다
const slow = function* (v) { return v.next ? yield* v : v; };      // 오래 걸리는 것은 생성기로 적어 나누어 한다
let STONE; const FINE = 9, FOLK = 5.5, NEW = ['fine', 'weed', 'props', 'folk'];      // 난간과 벤치, 사람을 그리는 거리[100m]
export class Park {
  constructor(scene, P) {
    this.P = P; this.scene = scene; const root = this.root = new THREE.Group(), [x0, x1, y0, y1] = P.box; root.position.set(P.at[0], 0, -P.at[1]); root.rotation.y = P.turn; root.scale.setScalar(M); scene.add(root); root.updateMatrixWorld(true); this.inv = root.matrixWorld.clone().invert(); this.v = new THREE.Vector3(); this.plate = new THREE.Group(); scene.add(this.plate);
    this.mid = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * .42, (y1 - y0) * .42]; this.c = P.skin ? new THREE.Vector3(...(([x, y]) => [x, 0, -y])(frame(P).to((x0 + x1) / 2, (y0 + y1) / 2))) : root.position; this.d = 1e9; this.state = 0;      // state: 0 판만, 1 다 지었다, 2 가까이의 것을 짓는 중, 3 가까이의 것까지
  }
  mesh(g, m) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.visible = false; this.root.add(q); return q; }
  *base() {
    const P = this.P; if (P.land) { const g = yield* P.land(); yield; const [a, b] = yield* P.paint(); yield; this.land = this.mesh(g, groundMat(a, b, P.skin)); if (P.skin) { this.land.castShadow = false; this.land.renderOrder = -1; this.land.layers.set(1);      // 둘레의 땅보다 먼저 그려, 덮여 보이지 않는 옛 땅을 칠하지 않게 한다. 물에는 호안만 비친다
      this.wide = this.land.material.userData.own.uPark.value; } } this.house = this.mesh(P.house().done(), STONE ??= masonMat()); yield; this.grove = new Grove(this.root, yield* slow(P.plant())); yield;
    // 단순한 나무는 진짜 나무가 나올 때 화면에는 나오지 않고, 그림자 지도와 물에 비친 모습에만 그린다
    const B = this.blob = this.grove.blobs(P.leaf); B.castShadow = true; B.visible = false; this.scene.add(B); this.n = this.few = B.count; B.onBeforeShadow = () => { B.count = this.few; }; B.onAfterShadow = () => { B.count = this.full ? 0 : this.few; };
    if (P.skin) { const L = P.lamps(), g = this.dots = dots(L.length), F = frame(P), a = g.geometry.attributes; L.forEach((l, i) => { const [x, y] = F.to(l.x, l.y); a.position.setXYZ(i, x, (l.z + l.h) * M, -y); a.aC.setXYZ(i, .42, .33, .20); }); g.visible = false; this.scene.add(g); }
  }
  // 나누어 짓기. 두 곳(화면을 만드는 쪽과 부딪힐 모양을 만드는 쪽)이 함께 불러도 된다
  *first() { this.run ??= this.base(); while (!this.made) { if (this.run.next().done) this.made = true; yield; } }
  show() { for (const o of [this.land, this.house, this.blob, this.dots]) if (o) o.visible = true; this.plate.visible = false; this.state = 1; }
  // 강변 공원은 한 토막이 1km 남짓이라, 가까이 갔을 때만 촘촘한 그림으로 바꾸고 멀어지면 버린다
  *sharpen() { if (!this.P.skin || this.sharp) return; const [a] = yield* this.P.paint(true); this.sharp = a.tex(true); this.land.material.userData.own.uPark.value = this.sharp; yield; }
  plow() { const u = this.land?.material.userData.own.uPlow; if (!u || !this.P.plow || this.plowed) return false; this.plowed = true; const { c, g } = this.P.plow(), d = g.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height); for (let y = 0, W = c.width, H = c.height; y < H; y++) for (let x = 0; x < W; x++) a[(H - 1 - y) * W + x] = d[(y * W + x) * 4]; const t = new THREE.DataTexture(a, c.width, c.height, THREE.RedFormat); t.unpackAlignment = 1; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; u.value = t; return true; }
  blur() { this.land.material.userData.own.uPark.value = this.wide; this.sharp.dispose(); this.sharp = null; }
  *work() {
    yield* this.sharpen(); const { P, root } = this, near = o => { o.traverse(q => q.layers.set(1)); o.visible = false; return o; }; yield* this.grove.grow((P.reach + 6) / M); if (P.details) { this.fine = near(this.mesh(P.details().done(), STONE)); yield; } if (P.weeds) { this.weed = near(this.reeds(yield* slow(P.weeds()))); yield; }
    if (P.things) { this.props = new Props(root, named('Prop'), P.things(), { far: 1 }); near(this.props.root); yield; } if (P.folk) { this.folk = new People(root, named('People', lit), P.folk(), { cast: false, blob: .42, near: 26, far: FOLK / M, keep: 1.2 }); near(this.folk.root); yield; }
  }
  // 풀은 80m 칸으로 묶어 가까운 칸만 그린다. 넓은 갈대밭도 촘촘히 심을 수 있다
  reeds(L) { const by = new Map(), G = new THREE.Group(), A = 80; for (const t of L) { const k = Math.floor(t.x / A) * 4096 + Math.floor(t.y / A); by.has(k) ? by.get(k).push(t) : by.set(k, [t]); } for (const Q of by.values()) { const m = tufts(G, Q, 2.2); m.userData.at = [(Math.floor(Q[0].x / A) + .5) * A, (Math.floor(Q[0].y / A) + .5) * A]; } this.root.add(G); return G; }
  get late() { return [...this.grove.sets.map(t => t.root), ...NEW.map(k => this[k]?.root ?? this[k]).filter(Boolean)]; }
  mirror(on) { if (this.state) { const f = this.blob.userData.forms; this.blob.geometry = f[on || this.d > 15 ? 1 : 0]; } if (this.full) { this.blob.count = on ? this.n : 0; this.grove.show(!on); } }
  measure(cam) { const e = this.v.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(this.inv), [x, y, a, b] = this.mid; return this.d = M * Math.hypot(Math.max(0, Math.abs(e.x - x) - a), e.y, Math.max(0, Math.abs(-e.z - y) - b)); }
  update(dt, hour, cam, sun, lamp) {
    const d = this.measure(cam); if (this.sharp && this.state > 2 && d > this.P.reach + 14) this.blur(); const on = this.state > 2, full = on && d < this.P.reach; if (!this.state) return; this.full = full;
    // 3km보다 멀면 나무 한 그루가 두 화소도 되지 않는다. 멀수록 덜 그리고, 9km부터는 둔치의 호안과 작은 건물도 뺀다
    this.few = Math.ceil(this.n * Math.min(1, Math.max(.3, 32 / d))); this.blob.count = full ? 0 : this.few; this.blob.geometry = this.blob.userData.forms[d > 15 ? 1 : 0]; if (this.P.skin) this.house.visible = d < 90; if (!on) return;
    this.grove.show(full); const see = (k, r) => { const o = this[k]; if (!o) return false; return (o.root ?? o).visible = d < r; }; see('fine', FINE); if (see('weed', 2.4)) for (const m of this.weed.children) { const e = this.v, [a, b] = m.userData.at; m.visible = Math.hypot(e.x - a, e.z + b) < 285; } const props = see('props', 5), folk = see('folk', FOLK); if (!full) return;
    const q = (this.eye ??= new Eye(this.root)).look(cam); this.grove.update(dt, q, sun); if (props) { this.props.update(q); this.props.lamp = lamp; } if (folk) { this.folk.share = this.P.busy(hour); this.folk.update(dt, q.position); }
  }
}
// 가로등 하나
export function post(B, { x, y, z, h }) { const c = '#4a4f52'; B.box(x - .06, x + .06, y - .06, y + .06, z - .1, z + h, c, K.paint); B.box(x - .16, x + .16, y - .16, y + .16, z, z + .3, c, K.paint); B.box(x - .22, x + .22, y - .22, y + .22, z + h - .34, z + h - .02, '#ffd6a0', K.lamp); B.box(x - .28, x + .28, y - .28, y + .28, z + h - .02, z + h + .05, c, K.paint); }
const wave = (h, c, w) => { const d = Math.abs(((h - c) % 24 + 36) % 24 - 12); return Math.exp(-d * d / w / w); };
export const busy = h => Math.min(1, .04 + .25 * wave(h, 8, 1.8) + .65 * wave(h, 14.5, 4) + .8 * wave(h, 19.2, 2.6));      // 시각마다 나온 사람의 비율
// ── 심기. free(x, y): 길과 건물에서 떨어진 거리[m]. put은 물가에서 lip보다 안쪽에만 심는다
export function planter(r, { free, inside, ground, lip = 1 }) {
  const L = [], put = (kind, x, y, h, tint) => { if (inside(x, y) > lip) L.push({ kind, x, y, z: ground(x, y), h, tint }); }, pick = o => { let q = r() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) if ((q -= o[k]) <= 0) return k; return Object.keys(o)[0]; };
  // 다각형 안을 고르게. mixed: { 종류: 비율 }, size: 키[m], keep: 심을 확률
  const wood = (P, step, mixed, size, { gap = 3, keep = () => 1, tint } = {}) => { const f = area(P), X = P.map(q => q[0]), Y = P.map(q => q[1]); for (let y = Math.min(...Y); y < Math.max(...Y); y += step * .87) for (let x = Math.min(...X); x < Math.max(...X); x += step) { const a = x + (r() - .5) * step, b = y + (r() - .5) * step, q = r(), h = size * (.72 + .5 * r()), k = pick(mixed); if (q < keep(a, b) && f(a, b) > 1 && free(a, b) > gap) put(k, a, b, h, tint?.(a, b)); } };
  return { L, put, wood, pick };
}
