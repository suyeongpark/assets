import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Cars, traffic, flow } from '../../../../shared/cars.js';
import { G, pts, walk, bridgeHeights } from './geo.js';
import { U, std } from './look.js';
import { parked } from './campus.js';
// 자동차(공용 모듈 shared/cars.js): 큰길을 차로를 지켜 달리고 앞차와 신호에 맞춰 선다. G.main은 한 방향씩 따로 이은 길이고 차로의 폭은 3.2m다
const STEP = 6, REACH = 1900, LW = 3.2, FAST = /올림픽대로|강변북로|노들로/;
const T = { value: 0 };      // 신호의 시계[초]
// 신호: 18초마다 방향이 바뀌고, 바뀌기 전 3초는 모두 선다. 엇갈리는 두 길이 같은 값을 본다. 0 빨강, 1 노랑, 2 초록
const phase = (t0, ax) => { const t = (T.value + t0) % 36; return ax !== (t < 18 ? 0 : 1) ? 0 : t % 18 > 15 ? 1 : 2; };
export class Traffic {
  constructor(scene, sun) {
    const P = []; for (const m of G.main) { let S = walk(pts(m.p), STEP); const a = S.findIndex(s => Math.hypot(s[0], s[1]) < REACH); if (a < 0) continue; let b = S.length - 1; while (Math.hypot(S[b][0], S[b][1]) > REACH) b--; S = S.slice(a, b + 1); if (S.length < 40) continue; P.push({ n: m.n, k: Math.min(m.k, 5), S, h: bridgeHeights(S, STEP), X: [] }); }
    // 큰길끼리 엇갈리는 곳을 찾아 55m 안의 것을 한 교차로로 묶는다
    const J = [], hash = new Map(), K = (x, y) => Math.floor(x / 8) * 8192 + Math.floor(y / 8); P.forEach((p, i) => p.S.forEach((s, k) => { const q = K(s[0], s[1]); hash.has(q) ? hash.get(q).push([i, k]) : hash.set(q, [[i, k]]); }));
    P.forEach((p, i) => p.S.forEach((s, k) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [j, e] of hash.get(K(s[0] + a * 8, s[1] + b * 8)) || []) { const u = P[j], q = u.S[e]; if (j <= i || FAST.test(p.n + u.n) || Math.abs(p.h[k] - u.h[e]) > 3 || Math.abs(s[2] * q[3] - s[3] * q[2]) < .5 || Math.hypot(s[0] - q[0], s[1] - q[1]) > 6) continue; let c = J.find(c => Math.hypot(c.x - s[0], c.y - s[1]) < 55); if (!c) J.push(c = { x: s[0], y: s[1], d: [s[2], s[3]], t: J.length * 7.3 }); p.X.push([k, c, u.k]); u.X.push([e, c, p.k]); } }));
    // 멈춤선: 건널목(ground.js) 바로 앞. 엇갈리는 길의 반폭만큼 물러선다
    const posts = []; for (const p of P) { const m = new Map(); for (const [k, c, w] of p.X) if (!m.has(c) || m.get(c)[0] > k) m.set(c, [k, w]); p.stops = [...m].map(([c, [k, w]]) => { const q = p.S[k], ax = Math.abs(q[2] * c.d[0] + q[3] * c.d[1]) > .7 ? 0 : 1, s = k * STEP - (w * LW + 1) / 2 - 15; if (s > 12) { const e = p.S[Math.round(s / STEP)], o = p.k * LW / 2 + 1.6; if (Math.hypot(e[0], e[1]) < 1300) posts.push([e[0] + e[3] * o, e[1] - e[2] * o, Math.atan2(e[3], e[2]), c.t, ax, p.k * LW * .5 + 1.6]); } return { s, red: () => phase(c.t, ax) < 2 }; }).filter(q => q.s > 0); }
    if (import.meta.env.VITE_TEST) Object.assign(this, { posts, J, P });
    const roads = P.map(p => ({ path: p.S.map((s, i) => [s[0], p.h[i] - .05, -s[1]]), lanes: p.k, lw: LW, speed: FAST.test(p.n) ? 20 : 13.5, stops: p.stops, mix: FAST.test(p.n) ? { sedan: 5, suv: 4, van: 1.2, taxi: 1.2, minitruck: 1, truck: .6, coach: .4 } : undefined })), tot = P.reduce((a, p) => a + p.S.length * STEP * p.k, 0);
    this.cars = new Cars(scene, std, [...traffic(roads, { gap: Math.max(34, tot / 1100) }), ...parked()], { sun, haze: 4000 }); this.root = this.cars.root; this.signals(scene, posts);
  }
  // 신호등: 멈춤선 오른쪽 보도의 기둥에서 차로 위로 팔을 뻗는다. 등은 차의 신호와 같은 값을 본다
  signals(scene, posts) {
    const tag = (g, k) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); g.setAttribute('aL', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); return g; }, L = [tag(new THREE.CylinderGeometry(.09, .13, 6.4, 8).translate(0, 3.2, 0), 0), tag(new THREE.CylinderGeometry(.055, .08, 5.2, 6).rotateX(Math.PI / 2).translate(0, 6.1, -2.6), 0), tag(new THREE.BoxGeometry(.24, .42, 1.32).translate(0, 5.95, -4.9), 0), ...[0, 1, 2].map(i => tag(new THREE.CylinderGeometry(.15, .15, .03, 16).rotateZ(Math.PI / 2).translate(-.135, 5.95, -4.9 + (i - 1) * .40), i + 1))];
    const g = mergeGeometries(L), a = new Float32Array(posts.length * 2), o = new THREE.Object3D(), m = new THREE.InstancedMesh(g, std({ roughness: .6 }, { vpars: 'attribute float aL; attribute vec2 aS; varying float vL; varying vec2 vS;', vert: 'vL=aL; vS=aS;', pars: 'varying float vL; varying vec2 vS; uniform float uSig;', albedo: 'diffuseColor.rgb=vL<.5?vec3(.16,.17,.17):vec3(.02);',
      emit: 'if(vL>.5){ float t=mod(uSig+vS.x,36.), go=abs(vS.y-step(18.,t))<.5?1.:0., st=go<.5?1.:mod(t,18.)>15.?2.:3.; vec3 c=vL<1.5?vec3(1.,.06,.03):vL<2.5?vec3(1.,.55,.04):vec3(.04,1.,.42); totalEmissiveRadiance+=c*(abs(st-vL)<.5?2.6:.03); }' }), posts.length);
    const was = m.material.onBeforeCompile; m.material.onBeforeCompile = s => { was(s); s.uniforms.uSig = T; }; posts.forEach(([x, y, h, t, ax], i) => { o.position.set(x, 0, -y); o.rotation.set(0, h, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); a.set([t, ax], i * 2); }); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 2)); m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
  }
  update(dt, hour, cam) { T.value += dt; this.cars.lamp = U.uLamp.value; this.cars.share = flow(hour); this.cars.update(dt, cam); }
}
