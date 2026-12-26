import * as THREE from 'three';
import { G, pts, walk, bridgeHeights } from './geo.js';
import { std } from './look.js';
import { CROSS } from './ground.js';
import STREET from './street.json';
import { glow } from './glow.js';
import { glowChanged } from '../../../../shared/glow.js';
import { Cars, traffic, flow } from '../../../../shared/cars.js';
// 자동차: 송파대로, 올림픽로 같은 큰길을 한 방향씩 달리고 신호에 맞춰 선다. 차의 모양과 달리는 셈은 공용 모듈이 한다. 여기서는 길과 다리의 높이, 교차로와 신호를 정한다
const STEP = 6, REACH = 2300;
export class Traffic {
  constructor(scene, sun) {
    this.T = 0; this.o = new THREE.Object3D();
    // 길마다 6m 간격의 점, 높이, 교차로를 미리 구한다
    this.P = []; for (const m of G.main) { let S = walk(pts(m.p), STEP); const a = S.findIndex(s => Math.hypot(s[0], s[1]) < REACH); if (a < 0) continue; let b = S.length - 1; while (Math.hypot(S[b][0], S[b][1]) > REACH) b--; S = S.slice(a, b + 1); if (S.length < 40) continue; const h = bridgeHeights(S, STEP); this.P.push({ n: m.n, k: Math.min(m.k, 5), S, h, L: (S.length - 1) * STEP, X: [] }); }
    const J = [], hash = new Map(), K = (x, y) => Math.floor(x / 8) * 8192 + Math.floor(y / 8);
    this.P.forEach((p, i) => p.S.forEach((s, k) => { const q = K(s[0], s[1]); hash.has(q) ? hash.get(q).push([i, k]) : hash.set(q, [[i, k]]); }));
    this.P.forEach((p, i) => { if (/대로$/.test(p.n) && /올림픽대로/.test(p.n)) return; p.S.forEach((s, k) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [j, e] of hash.get(K(s[0] + a * 8, s[1] + b * 8)) || []) { const u = this.P[j], q = u.S[e]; if (j <= i || /올림픽대로|강변북로/.test(p.n + u.n) || Math.abs(p.h[k] - u.h[e]) > 3 || Math.abs(s[2] * q[3] - s[3] * q[2]) < .5 || Math.hypot(s[0] - q[0], s[1] - q[1]) > 6) continue; let c = J.find(c => Math.hypot(c.x - s[0], c.y - s[1]) < 55); if (!c) J.push(c = { x: s[0], y: s[1], d: [s[2], s[3]], t: J.length * 7.3 }); p.X.push([k * STEP, c]); u.X.push([e * STEP, c]); } }); });
    this.P.forEach(p => { const m = new Map(); for (const [s, c] of p.X) if (!m.has(c) || m.get(c) > s) m.set(c, s); p.X = [...m].map(([c, s]) => { const q = p.S[Math.min(p.S.length - 1, Math.round(s / STEP))]; return { s: s - 17, c, ax: Math.abs(q[2] * c.d[0] + q[3] * c.d[1]) > .7 ? 0 : 1 }; }).sort((a, b) => a.s - b.s); }); this.J = J;
    // 자동차 전용 도로에는 버스와 오토바이를 빼고 빠르게 달린다. 횡단보도가 없는 교차로의 멈춤선은 가운데에서 14m 앞
    const tot = this.P.reduce((a, p) => a + p.L * p.k, 0), fast = { sedan: 5, suv: 4, hatch: 1, van: 1, taxi: 1, minitruck: 1, truck: .6 }, city = { sedan: 5, suv: 3.6, hatch: 1.2, van: .9, taxi: 2, minitruck: .8, truck: .2, bus: .9, coach: .15, bike: .4 };
    // 교차로 앞 횡단보도에 걸치지 않게 그 앞에서 선다
    const line = (p, x) => { for (let k = Math.floor((x.s + 9) / STEP); k > Math.max(0, (x.s - 40) / STEP); k--) { const [a, b, dx, dy] = p.S[k]; for (const [u, v] of CROSS) { const f = (u - a) * dx + (v - b) * dy; if (f >= 0 && f < STEP && Math.abs((u - a) * dy - (v - b) * dx) < 4) return k * STEP + f - 2.4; } } return x.s + 3; };
    const roads = this.P.map(p => { const ex = /올림픽대로|강변북로/.test(p.n); return { path: p.S.map((s, k) => [s[0], p.h[k] + (p.h[k] > .5 ? .10 : .06), -s[1]]), lanes: p.k, lw: 3.2, round: 4, speed: ex ? 21 : 14.5, mix: ex ? fast : city, stops: p.X.map(x => ({ s: line(p, x), red: () => this.red(x, this.T) })) }; });
    this.C = new Cars(scene, std, traffic(roads, { gap: Math.max(34, tot / 900) }), { sun }); this.hidden = [...Object.values(this.C.sets).flat(), this.C.sh, this.C.beam]; this.signals(scene);
  }
  // 신호: 18초마다 방향이 바뀌고, 바뀌기 전 3초는 모두 선다
  red(x, T) { const t = (T + x.c.t) % 36, on = t < 18 ? 0 : 1; return x.ax !== on || t % 18 > 15; }
  // 사거리의 신호등과 보행 신호. ax: 0 송파대로 방향, 1 올림픽로 방향
  signals(scene) {
    this.c = this.J.reduce((a, c) => Math.hypot(c.x + 222, c.y - 75) < Math.hypot(a.x + 222, a.y - 75) ? c : a); const D = [-.55, .835]; this.fl = Math.abs(D[0] * this.c.d[0] + D[1] * this.c.d[1]) > .7 ? 0 : 1; this.lamp = STREET.signals.map(s => ({ ax: Math.abs(s.h[0] * D[0] + s.h[1] * D[1]) > .7 ? 0 : 1, ...s }));
    const n = this.lamp.length * 4 + STREET.ped.length * 2; this.sg = glow(n, true); scene.add(this.sg); const q = new THREE.InstancedMesh(new THREE.CircleGeometry(.14, 14).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); q.frustumCulled = false; scene.add(q); this.sm = q; this.hidden.push(q); let i = 0; const o = this.o;
    const put = (x, y, z, h, s) => { o.position.set(x, z, -y); o.rotation.set(0, h, 0); o.scale.setScalar(s); o.updateMatrix(); q.setMatrixAt(i++, o.matrix); };
    for (const s of this.lamp) for (const l of s.l) put(l[0], l[1], l[2], Math.atan2(s.h[1], s.h[0]), 1); for (const [x, y, a] of STREET.ped) for (const z of [2.95, 2.62]) put(x + Math.cos(a + Math.PI) * .11 * -1, y + Math.sin(a + Math.PI) * .11 * -1, z, a, .85); o.scale.setScalar(1);
  }
  state(ax, T) { const t = (T + this.c.t) % 36, on = t < 18 ? 0 : 1; return (ax ^ this.fl) !== on ? 0 : t % 18 > 15 ? 1 : 2; }      // 0 빨강, 1 노랑, 2 초록
  walk(ax, T) { return this.state(ax, T) === 0 && (T + this.c.t) % 18 < 11; }
  light(T, day) {
    const C = [[2.6, .10, .05], [2.4, 1.2, .08], [.10, 2.0, .5], [.12, 2.1, .7]], c = this.k0 ??= new THREE.Color(); let i = 0; const set = (l, on, k) => { const q = on ? C[k] : [.02, .022, .02]; this.sm.setColorAt(i, c.setRGB(...q.map(v => v * (on ? .75 : 1)))); this.sg.geometry.attributes.position.setXYZ(i, l[0], l[2], -l[1]); const g = on ? .5 : 0; this.sg.geometry.attributes.aC.setXYZW(i, q[0] * g, q[1] * g, q[2] * g, 0); this.sg.geometry.attributes.aR.setX(i, .34); i++; };
    for (const s of this.lamp) { const st = this.state(s.ax, T); s.l.forEach((l, j) => set(l, j === 0 ? st === 0 : j === 1 ? st === 1 : j === 3 && st === 2, j === 3 ? 3 : j)); }
    for (const [x, y, a, d] of STREET.ped) { const w = this.walk(Math.abs(Math.cos(d) * -.55 + Math.sin(d) * .835) > .7 ? 0 : 1, T); set([x, y, 2.95], !w, 0); set([x, y, 2.62], w, 3); }
    this.sm.instanceColor.needsUpdate = true; glowChanged(this.sg);
  }
  // 카메라를 주지 않으면 그리지 않고 달리기만 한다
  update(dt, hour, T, lamp, cam) { this.T = T; const C = this.C; C.lamp = lamp ?? 0; C.share = flow(hour); C.root.visible = !!cam; C.update(dt, cam); if (cam) this.light(T); }
}
