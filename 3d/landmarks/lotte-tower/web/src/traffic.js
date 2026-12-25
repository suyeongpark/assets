import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { G, pts, walk, bridgeHeights } from './geo.js';
import { std, patch } from './look.js';
import { glow, setGlow } from './glow.js';
// 자동차: 송파대로, 올림픽로 같은 큰길을 차로를 지켜 달리고, 앞차와 신호에 맞춰 선다. 차 모양과 그림자는 광안대교 페이지에서 가져왔다
const paint = (g, c, k) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, k], i * 4); g.setAttribute('aP', new THREE.BufferAttribute(a, 4)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const slab = (pts, w0, w1) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false }).translate(0, 0, -1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (p.getY(i) > 1.0 ? w1 : w0)); g.computeVertexNormals(); return g; };
const box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
// k: 0 차체(색), 1 유리, 2 타이어·검정, 3 전조등, 4 후미등. 앞은 +x
function car(type) {
  const g = [], W = (xs, r, w) => xs.forEach(x => [-1, 1].forEach(s => g.push(paint(new THREE.CylinderGeometry(r, r, .24, 14).rotateX(Math.PI / 2).translate(x, r, s * w), [.02, .02, .022], 2)))), lights = (f, b, y, w) => [-1, 1].forEach(s => { g.push(paint(box(f - .06, f + .03, y - .09, y + .09, s * w - .2, s * w + .2), [1, 1, 1], 3)); g.push(paint(box(b - .03, b + .06, y, y + .16, s * w - .2, s * w + .2), [.7, .03, .03], 4)); });
  if (type < 2) { const u = type ? .28 : 0, l = type ? 2.3 : 2.35; g.push(paint(slab([[-l, .32], [l, .32], [l + .05, .62 + u * .5], [l - .15, .80 + u], [1.0, .98 + u], [-1.7, 1.0 + u], [-l + .05, .95 + u], [-l - .03, .62]], .91, .91), [1, 1, 1], 0)); g.push(paint(slab(type ? [[1.0, 1.26], [.25, 1.72], [-1.75, 1.74], [-2.15, 1.27]] : [[1.0, .97], [.2, 1.43], [-1.0, 1.44], [-1.85, .99]], .84, type ? .74 : .68), [.03, .04, .05], 1)); g.push(paint(type ? box(-1.7, .2, 1.72, 1.78, -.7, .7) : box(-.95, .15, 1.42, 1.47, -.62, .62), [1, 1, 1], 0)); W([-1.42, 1.42], type ? .36 : .32, .82); lights(l + .02, -l, .70 + u * .6, .66); }
  else if (type === 2) { g.push(paint(box(-5.4, 5.4, .45, 3.1, -1.24, 1.24), [1, 1, 1], 0)); g.push(paint(box(-5.0, 5.2, 1.5, 2.6, -1.255, 1.255), [.03, .04, .05], 1)); g.push(paint(box(5.35, 5.43, 1.1, 2.8, -1.15, 1.15), [.03, .04, .05], 1)); W([-3.4, 3.5], .48, 1.1); lights(5.42, -5.4, .8, .95); }
  else { g.push(paint(box(-3.4, 1.7, .95, 3.2, -1.2, 1.2), [.75, .75, .74], 0)); g.push(paint(slab([[1.9, .5], [3.7, .5], [3.72, 1.3], [3.35, 2.4], [1.9, 2.5]], 1.05, 1.0), [1, 1, 1], 0)); g.push(paint(slab([[3.70, 1.45], [3.42, 2.25], [3.36, 2.25], [3.60, 1.45]], .95, .92), [.03, .04, .05], 1)); g.push(paint(box(-3.3, 3.5, .5, .95, -.5, .5), [.03, .03, .03], 2)); W([-2.4, 2.8], .46, 1.0); lights(3.73, -3.4, .75, .85); }
  return mergeGeometries(g);
}
// 차 그림자. 그림자 지도는 시각이나 시점이 바뀔 때만 다시 그리므로, 움직이는 차는 여기에 넣지 않고
// 차마다 노면에 판을 깔아 해 쪽으로 광선을 쏘아 계산한다. 이미 그늘인 곳에서는 바퀴 밑 어둠만 남는다
const BOX = [[[-2.35, 2.35, .22, .97, .91], [-1.5, .7, .9, 1.44, .71]], [[-2.32, 2.32, .28, 1.27, .91], [-1.98, .7, 1.2, 1.76, .79]], [[-5.4, 5.4, .40, 3.1, 1.24]], [[-3.4, 1.7, .70, 3.2, 1.2], [1.8, 3.7, .45, 2.45, 1.03]]], f1 = v => v.toFixed(3);
export const uSunK = { value: 0 };
function shade(t) {
  const B = BOX[t], hl = Math.max(...B.map(b => Math.max(-b[0], b[1]))), hw = B[0][4], H = Math.max(...B.map(b => b[3])), m = patch(new THREE.ShadowMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16 }), { vpars: `uniform vec3 uSun; varying vec3 vL,vP; //${t}\n` }), was = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    was(s, r); s.uniforms.uSunK = uSunK;
    s.vertexShader = s.vertexShader.replace('vThin=1.;', `vThin=1.; vL=normalize(uSun*mat3(instanceMatrix)); { vec2 o=vL.y>.01?-vL.xz/vL.y*${f1(H)}:vec2(0.); o*=min(1.,30./max(length(o),.01)); vec2 h=vec2(${f1(hl)},${f1(hw)}), a=min(-h,o-h)-.7, b=max(h,o+h)+.7; transformed.xz=mix(a,b,position.xz+.5); vP=transformed; }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uSunK; varying vec3 vL,vP; 
      float hit(vec3 a, vec3 b){ vec3 q=1./(vL+vec3(1e-5)), u=(a-vP)*q, v=(b-vP)*q, n=min(u,v), f=max(u,v); float t0=max(max(n.x,n.y),max(n.z,0.)), t1=min(min(f.x,f.y),f.z); return smoothstep(0.,.22+t0*.05,t1-t0); }
      void main() { `).replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', `float s=0.; if(uSunK>.001){ ${B.map(b => `s=max(s,hit(vec3(${f1(b[0])},${f1(b[2])},${f1(-b[4])}),vec3(${f1(b[1])},${f1(b[3])},${f1(b[4])})));`).join(' ')} s*=getShadowMask()*uSunK; }
      vec2 d=abs(vP.xz)-vec2(${f1(hl)},${f1(hw)}); float ao=.62*smoothstep(.45,-.55,length(max(d,0.))+min(max(d.x,d.y),0.)); gl_FragColor=vec4(0.,0.,0.,1.-(1.-s)*(1.-ao));`);
  }; return m;
}
const STEP = 6, REACH = 2300;
export class Traffic {
  constructor(scene) {
    const r = rng(5), cols = [[.85, .85, .84], [.8, .8, .8], [.05, .05, .055], [.04, .04, .05], [.33, .34, .36], [.42, .43, .45], [.10, .15, .30], [.45, .04, .04], [.80, .32, .05]]; this.o = new THREE.Object3D();
    // 길마다 6m 간격의 점, 높이, 교차로를 미리 구한다
    this.P = []; for (const m of G.main) { let S = walk(pts(m.p), STEP); const a = S.findIndex(s => Math.hypot(s[0], s[1]) < REACH); if (a < 0) continue; let b = S.length - 1; while (Math.hypot(S[b][0], S[b][1]) > REACH) b--; S = S.slice(a, b + 1); if (S.length < 40) continue; const h = bridgeHeights(S, STEP); this.P.push({ n: m.n, k: Math.min(m.k, 5), S, h, L: (S.length - 1) * STEP, X: [] }); }
    const J = [], hash = new Map(), K = (x, y) => Math.floor(x / 8) * 8192 + Math.floor(y / 8);
    this.P.forEach((p, i) => p.S.forEach((s, k) => { const q = K(s[0], s[1]); hash.has(q) ? hash.get(q).push([i, k]) : hash.set(q, [[i, k]]); }));
    this.P.forEach((p, i) => { if (/대로$/.test(p.n) && /올림픽대로/.test(p.n)) return; p.S.forEach((s, k) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [j, e] of hash.get(K(s[0] + a * 8, s[1] + b * 8)) || []) { const u = this.P[j], q = u.S[e]; if (j <= i || /올림픽대로|강변북로/.test(p.n + u.n) || Math.abs(p.h[k] - u.h[e]) > 3 || Math.abs(s[2] * q[3] - s[3] * q[2]) < .5 || Math.hypot(s[0] - q[0], s[1] - q[1]) > 6) continue; let c = J.find(c => Math.hypot(c.x - s[0], c.y - s[1]) < 55); if (!c) J.push(c = { x: s[0], y: s[1], d: [s[2], s[3]], t: J.length * 7.3 }); p.X.push([k * STEP, c]); u.X.push([e * STEP, c]); } }); });
    this.P.forEach(p => { const m = new Map(); for (const [s, c] of p.X) if (!m.has(c) || m.get(c) > s) m.set(c, s); p.X = [...m].map(([c, s]) => { const q = p.S[Math.min(p.S.length - 1, Math.round(s / STEP))]; return { s: s - 17, c, ax: Math.abs(q[2] * c.d[0] + q[3] * c.d[1]) > .7 ? 0 : 1 }; }).sort((a, b) => a.s - b.s); }); this.J = J;
    // 차를 고르게 뿌린다. Q[길][차로]는 앞에서 뒤 순서
    this.cars = []; this.Q = []; const count = [0, 0, 0, 0], tot = this.P.reduce((a, p) => a + p.L * p.k, 0), gap = Math.max(34, tot / 900);
    for (const p of this.P) for (let l = 0; l < p.k; l++) { const row = []; for (let s = p.L - r() * gap; s > 4; s -= gap * (.55 + r() * .9)) { const q = r(), type = q < .58 ? 0 : q < .86 ? 1 : (l === p.k - 1 || p.k === 1) && q < .95 ? 2 : q < .93 ? 0 : 3, c = { p, l, type, s, v: 9, v0: 13.5 + r() * 4 + (/올림픽대로|강변북로/.test(p.n) ? 7 : 0), k: r(), id: count[type]++, col: type === 2 ? [[.05, .20, .55], [.10, .42, .16], [.05, .20, .55]][Math.floor(r() * 3)] : cols[Math.floor(r() * cols.length)] }; row.push(c); this.cars.push(c); } this.Q.push(row); }
    const mat = std({ roughness: .32, metalness: .25 }, { vpars: 'attribute vec4 aP; varying vec4 vP;', vert: 'vP=aP;', pars: 'varying vec4 vP;', albedo: 'float k=vP.w; diffuseColor.rgb=(k<.5?diffuseColor.rgb:vec3(1.))*vP.rgb;', emit: 'if(vP.w>2.5) totalEmissiveRadiance+=vP.w<3.5?vec3(1.,.93,.80)*uLamp*4.:vec3(1.,.03,.02)*(.12+uLamp*2.2); else totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uLamp*.30*(.4+.6*vN0.y*step(0.,vN0.y));' });
    this.m = count.map((n, t) => { const m = new THREE.InstancedMesh(car(t), mat, n); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; }); this.cars.forEach(c => this.m[c.type].setColorAt(c.id, new THREE.Color(...c.col)));
    this.sh = this.m.map((m, t) => { const q = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade(t), m.count); q.instanceMatrix = m.instanceMatrix; q.frustumCulled = false; q.receiveShadow = true; q.renderOrder = 3; scene.add(q); return q; });
    this.g = glow(this.cars.length * 4, true); scene.add(this.g); this.hidden = [...this.sh, ...this.m];
  }
  // 신호: 18초마다 방향이 바뀌고, 바뀌기 전 3초는 모두 선다
  red(x, T) { const t = (T + x.c.t) % 36, on = t < 18 ? 0 : 1; return x.ax !== on || t % 18 > 15; }
  update(dt, hour, T) {
    const rush = Math.exp(-((hour - 8.3) ** 2) / 3) + Math.exp(-((hour - 18.3) ** 2) / 5), dens = .30 + .42 * (hour > 6.5 && hour < 24 ? 1 : .15) + .28 * Math.min(1, rush), o = this.o;
    for (const row of this.Q) {
      let lead = null; const n = row.length; if (!n) continue; const p = row[0].p;
      for (let i = 0; i < n; i++) {
        const c = row[i]; if (c.k > dens) continue; let g = lead ? lead.s - c.s - (lead.type === 2 ? 9 : 6) : 400; for (const x of p.X) { const d = x.s - c.s; if (d > -1 && d < 70) { if (this.red(x, T) && !(d < 6 && c.v > 7)) g = Math.min(g, d + 2.5); break; } }
        const want = Math.min(c.v0, Math.sqrt(Math.max(0, g - 2.5) * 6)); c.v += Math.max(-9 * dt, Math.min(2.6 * dt, want - c.v)); c.v = Math.max(0, c.v); if (lead && c.s > lead.s - 5) { c.s = Math.max(c.s - 6 * dt, lead.s - 5); c.v = Math.min(c.v, lead.v); } c.s += c.v * dt; lead = c;
      }
      for (const c of row) if (c.s > p.L) { c.s = Math.min(0, row.reduce((m, o) => Math.min(m, o.s), 0) - 14); c.v = 9; } row.sort((a, b) => b.s - a.s);   // 끝까지 간 차는 맨 뒤로
    }
    this.cars.forEach((c, i) => {
      const p = c.p, on = c.k <= dens && c.s > 0, f = Math.max(0, Math.min(p.S.length - 1.001, c.s / STEP)), k = Math.floor(f), t = f - k, a = p.S[k], b = p.S[k + 1] || a, dx = a[2] + (b[2] - a[2]) * t, dy = a[3] + (b[3] - a[3]) * t, l = (c.l - (p.k - 1) / 2) * 3.2, x = a[0] + (b[0] - a[0]) * t + dy * l, y = a[1] + (b[1] - a[1]) * t - dx * l, hh = p.h[k] + (p.h[k + 1] - p.h[k]) * t, z = on ? hh + (hh > .5 ? .10 : .06) : -60, h = Math.atan2(dy, dx);
      o.position.set(x, z, -y); o.rotation.set(0, h, Math.atan(((p.h[k + 1] || 0) - p.h[k]) / STEP), 'YZX'); o.updateMatrix(); this.m[c.type].setMatrixAt(c.id, o.matrix);
      const e0 = [2.4, 2.4, 5.5, 3.8][c.type], hx = Math.cos(h), hy = Math.sin(h), br = c.v < c.v0 * .4 ? 2.2 : 1.2; for (let j = 0; j < 4; j++) { const e = j < 2 ? e0 : -e0, w = j % 2 ? .66 : -.66; setGlow(this.g, i * 4 + j, x + hx * e - hy * w, z + .75, -(y + hy * e + hx * w), ...(j < 2 ? [1.3, 1.2, 1.0] : [br, .04, .02]), 0, j < 2 ? .50 : .36); }
    }); this.m.forEach(m => m.instanceMatrix.needsUpdate = true); for (const k in this.g.geometry.attributes) this.g.geometry.attributes[k].needsUpdate = true;
  }
}
