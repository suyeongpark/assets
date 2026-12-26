import * as THREE from 'three';
import { U, shipMat, shipDepth, std, KIND, waveAt } from './look.js';
import { SHIP, deck, gun, half, base, eave, roof, sheer, BEAMS, XF, XA, LIFT, DRAFT } from './geo.js';
import { rng } from '../../../../shared/noise.js';
// 배: 부재를 묶어 한 번에 그리고, 노, 총통, 돛, 치, 닻, 덮개를 움직인다. 배의 좌표는 x 앞, y 위(0은 밑판의 아랫면), z 오른쪽
const V = (...a) => new THREE.Vector3(...a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const M4 = () => new THREE.Matrix4(), rx = a => M4().makeRotationX(a), ry = a => M4().makeRotationY(a), rz = a => M4().makeRotationZ(a), tr = (x, y, z) => M4().makeTranslation(x, y, z), mul = (...m) => m.reduce((a, b) => a.multiply(b));
const PIV = SHIP.piv, OARS = SHIP.oars;
// 여러 부재를 한 덩어리로. 재질의 이름은 점마다 번호(aKd)로 적는다
export function merge(list, plain) {
  const P = [], N = [], T = [], E = [], C = [], K = [], I = []; let b = 0; const v = V(), nm = new THREE.Matrix3();
  for (const { o, m } of list) o.traverse(q => { if (!q.isMesh) return; const g = q.geometry, a = g.attributes, n = a.position.count, k = KIND[q.material.name === 'roof' && plain ? 'wood' : q.material.name] ?? 0, e = a.uv1; nm.getNormalMatrix(m ?? M4());
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position, i); if (m) v.applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i); if (m) v.applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); T.push(a.uv.getX(i), 1 - a.uv.getY(i)); E.push(e ? e.getX(i) : 0, e ? 1 - e.getY(i) : 9); C.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)); K.push(k); }
    for (const i of g.index.array) I.push(i + b); b += n; });
  const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', P, 3); f('normal', N, 3); f('uv', T, 2); f('aE', E, 2); f('color', C, 3); f('aKd', K, 1); g.setIndex(I); return g;
}
// 재질 묶음: 자르지 않을 때와 자를 때
const kit = o => ({ whole: shipMat(o), cut: shipMat({ ...o, cut: true }), dW: shipDepth(false, o?.lift), dC: shipDepth(true, o?.lift) });
export const MATS = { plain: kit(), hull: kit({ hull: true }), lift: kit({ lift: true }) };
const mesh = (g, k = 'plain') => { const m = new THREE.Mesh(g, MATS[k].whole); m.userData.k = k; m.customDepthMaterial = MATS[k].dW; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
const many = (g, n, k = 'plain') => { const m = new THREE.InstancedMesh(g, MATS[k].whole, n); m.userData.k = k; m.customDepthMaterial = MATS[k].dW; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; };

// ── 노. 열과 좌우마다 놋좆을 축으로 앞뒤로 젓는다. 노깃은 돌아올 때 눕는다
const TILT = 40 * Math.PI / 180, D = V(0, -Math.sin(TILT), Math.cos(TILT)), HE = V(0, Math.sin(Math.PI / 18), -Math.cos(Math.PI / 18)), Q0 = D.clone().multiplyScalar(-.66).addScaledVector(HE, -.34).add(V(0, .055, 0));
const SWING = .150;
class Oars {
  constructor(xs, geo, up = deck) { this.xs = xs; this.n = xs.length * 2; this.up = up; this.blade = many(geo.blade, this.n, 'hull'); this.handle = many(geo.handle, this.n); this.pin = many(geo.pin, this.n); this.all = [this.blade, this.handle, this.pin]; this.m = Array.from({ length: this.n }, M4); this.base = xs.flatMap(x => [1, -1].map(s => mul(tr(x, deck(x) + PIV, s * (gun(x) + .10)), ry(s > 0 ? 0 : Math.PI)))); this.base.forEach((b, i) => this.pin.setMatrixAt(i, b)); }
  // ph: 젓는 때, amt: 젓는 세기, hide(x, z): 잘려 나간 쪽
  update(ph, amt, hide) {
    const Z = M4().makeScale(0, 0, 0); this.base.forEach((b, i) => { const s = i % 2 ? -1 : 1, x = this.xs[i >> 1], p = ph - (i >> 1) * .10, yaw = -s * SWING * Math.sin(p) * amt, lift = (.030 * Math.max(0, -Math.cos(p)) - .008) * amt; this.m[i].copy(b).multiply(ry(yaw)).multiply(rx(-lift)); const off = hide?.(x, s * 3.3);
      const tw = .62 * Math.cos(p) * amt * s; this.blade.setMatrixAt(i, off ? Z : TW.makeRotationAxis(D, tw).premultiply(this.m[i])); this.handle.setMatrixAt(i, off ? Z : this.m[i]); this.pin.setMatrixAt(i, off ? Z : b); }); for (const m of this.all) m.instanceMatrix.needsUpdate = true;
  }
  // 손잡이에서 가로 자리가 z(배 좌표의 절댓값)인 점
  grip(i, z, out) { const s = i % 2 ? -1 : 1, x = this.xs[i >> 1], t = (gun(x) + .10 - z + Q0.z) / -HE.z; return out.copy(Q0).addScaledVector(HE, t).applyMatrix4(this.m[i]); }
}
const TW = M4();

// ── 총통. 쏘면 뒤로 물러났다가 천천히 제자리로
const GL = SHIP.guns.map(g => g[0]);
class Guns {
  constructor(geos, n) { this.sets = geos.map(g => many(g, n)); this.list = []; }
  place(list) { this.list = list.map(g => ({ ...g, t: 99 })); }
  update(dt, hide) {
    const c = [0, 0, 0, 0]; for (const g of this.list) { g.t += dt; const L = GL[g.k], back = (.24 + .22 * L) * ss(0, .10, g.t) * (1 - ss(1.4, 4.6, g.t)) * (g.t < 90); g.back = back; if (hide?.(g.x, g.z)) continue; TW.makeTranslation(g.x, g.y, g.z - g.s * back).multiply(ry(-g.s * Math.PI / 2)); this.sets[g.k].setMatrixAt(c[g.k]++, TW); }
    this.sets.forEach((m, i) => { m.count = c[i]; m.visible = c[i] > 0; m.instanceMatrix.needsUpdate = true; });
  }
}
const LAY = { // 총통의 자리: 배와 층설마다
  A2: () => SHIP.ports.map((x, i) => [x, SHIP.set[i], base(x) + SHIP.porty, half(x) + .10]).filter(g => g[1] !== null), A3: () => SHIP.holesA.slice(1).map(([x], i) => up3(x, [3, 1, 0, 1, 2][i])),
  B2: () => [1, 3, 5, 7, 9, 11].map((b, i) => { const x = BEAMS[b] - .235; return [x, [3, 1, 2, 0, 1, 2][i], base(x) + SHIP.porty, half(x) + .10]; }), B3: () => SHIP.holesB.filter((_, i) => i % 2 === 1 && i < 11).map(([x], i) => up3(x, [3, 1, 2, 0, 1, 2][i])) };
const up3 = (x, k) => { const y = SHIP.up + sheer(x) * .6 + SHIP.axis; let z = half(x) + .05; while (roof(x, z, LIFT) < y + .02 && z > 1) z -= .01; return [x, k, y, z + .10]; };

// ── 돛. 활대를 지른 무명 돛이 돛대를 따라 오르고, 내리면 접혀 포개진다
class Sail {
  constructor(i) {
    [this.w0, this.w1, this.h, this.n, this.y0] = SHIP.sails[i]; this.i = i; this.r = SHIP.mast[i][1]; const cu = 18, cv = this.n * 2, g = new THREE.BufferGeometry(), nv = (cu + 1) * (cv + 1), nb = (this.n + 1) * 10 * 6, rp = 6 * 24 * 3, N = nv + nb + rp; this.cu = cu; this.cv = cv; this.P = new Float32Array(N * 3); const uv = [], E = [], K = [], C = [], I = [], sh = rng(5 + i), row = Array.from({ length: this.n }, () => .84 + .16 * sh());
    for (let b = 0; b <= cv; b++) for (let a = 0; a <= cu; a++) { uv.push(a / cu * this.w1 / 2, b / cv * this.h); K.push(21); const c = row[Math.min(this.n - 1, b >> 1)]; C.push(.47 * c, .325 * c, .185 * c); } for (let b = 0; b < cv; b++) for (let a = 0; a < cu; a++) { const p = b * (cu + 1) + a; I.push(p, p + 1, p + cu + 1, p + 1, p + cu + 2, p + cu + 1); }
    let o = nv; for (let j = 0; j <= this.n; j++) { for (let a = 0; a < 10; a++) for (let q = 0; q < 6; q++) { uv.push(a / 9 * this.w1 / 2, q / 60); K.push(4); C.push(.62, .62, .62); if (a < 9) { const p = o + a * 6 + q, r = o + a * 6 + (q + 1) % 6; I.push(p, r, p + 6, r, r + 6, p + 6); } } o += 60; }
    for (let j = 0; j < 6; j++) { for (let a = 0; a < 24; a++) for (let q = 0; q < 3; q++) { uv.push(a * .2, q / 30); K.push(10); C.push(1, 1, 1); if (a < 23) { const p = o + a * 3 + q, r = o + a * 3 + (q + 1) % 3; I.push(p, r, p + 3, r, r + 3, p + 3); } } o += 72; }
    for (let j = 0; j < N; j++) E.push(0, 9); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); for (const [k, a, n] of [['uv', uv, 2], ['aE', E, 2], ['color', C, 3], ['aKd', K, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(I);
    this.mesh = mesh(g); this.mesh.material = SAILM; this.mesh.userData.k = null; this.g = g;
  }
  // up: 올린 정도, full: 바람을 안은 정도, t: 시각
  shape(up, full, t) {
    const { P, cu, cv, n } = this, fr = .30, hh = .10 + .0 * n, Y = v => this.y0 + mix(hh * v * 3.2, this.h * v, up), W = v => this.w0 + (this.w1 - this.w0) * v, z0 = this.r + .11;
    const pt = (u, v, o) => { const w = W(v), belly = Math.pow(Math.abs(Math.sin(Math.PI * clamp(u, 0, 1))), .8) * (.45 + .55 * Math.sin(Math.PI * v)) * (.10 + .52 * full) * up, f = Math.abs(Math.sin(v * n * Math.PI)), flut = Math.sin(t * 3.1 + u * 7 + v * 5) * .03 * up * (1 - .6 * full) * u; o[0] = -(u - fr) * w; o[1] = Y(v) + .25 * (u - fr) * v * up - .10 * f * (1 - up); o[2] = z0 + belly + flut + f * (.05 * up + .22 * (1 - up) * ((Math.round(v * n - .5) % 2) ? 1 : -.4)); return o; };
    const q = [0, 0, 0], q2 = [0, 0, 0]; let k = 0; for (let b = 0; b <= cv; b++) for (let a = 0; a <= cu; a++) { pt(a / cu, b / cv, q); P[k++] = q[0]; P[k++] = q[1]; P[k++] = q[2]; }
    for (let j = 0; j <= n; j++) { const r = j === 0 || j === n ? .055 : .028; for (let a = 0; a < 10; a++) { pt(-.02 + 1.04 * a / 9, j / n, q); for (let e = 0; e < 6; e++) { const c = e / 6 * 6.2832; P[k++] = q[0]; P[k++] = q[1] + Math.cos(c) * r; P[k++] = q[2] - .045 + Math.sin(c) * r; } } }
    // 활대 끝에서 고물 쪽으로 모이는 아딧줄, 활죽을 끌어올리는 용총줄
    const L = SHIP.mast[this.i][0], end = [-this.w0 * .72 - .9, .30, .25]; for (let j = 0; j < 6; j++) { const a0 = [0, 0, 0], a1 = end; if (j < 5) pt(1.02, Math.round(j * n / 5) / n, a0); else pt(.30, 1, a0); const to = j < 5 ? a1 : [0, L - .1, .09]; for (let a = 0; a < 24; a++) { const u = a / 23, s = Math.sin(Math.PI * u) * (j < 5 ? .18 * up : 0); for (let e = 0; e < 3; e++) { const c = e / 3 * 6.2832; P[k++] = mix(a0[0], to[0], u) + Math.cos(c) * .008; P[k++] = mix(a0[1], to[1], u) - s + Math.sin(c) * .008; P[k++] = mix(a0[2], to[2], u) + Math.cos(c + 1) * .008; } } }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); this.g.attributes.normal.needsUpdate = true;
  }
}
const SAILM = (() => { const m = shipMat(); m.side = THREE.DoubleSide; return m; })();

export class Ship {
  constructor(gltf, scene) {
    const [main, alt] = gltf.scenes, find = n => main.getObjectByName(n) ?? alt.getObjectByName(n); this.g = new THREE.Group(); scene.add(this.g); this.pk = new THREE.Group(); scene.add(this.pk); this.pk.visible = false; const G = this.G = {};
    const at = n => ({ o: strip(find(n)) }), strip = o => { o.position.set(0, 0, 0); o.quaternion.identity(); return o; }, geo = (...n) => merge(n.map(at));
    const hullG = geo('Hull', 'Deck', 'Bow'); this.hull = mesh(hullG, 'hull'); this.fit = mesh(geo('Gear', 'Tail')); this.inn = mesh(geo('Cabins', 'Stores')); this.steps = mesh(geo('Steps')); this.deck3 = mesh(geo('Deck3')); this.g.add(this.hull, this.fit, this.inn, this.steps, this.deck3); this.deck3.visible = false;
    // 두 귀선의 윗몸
    this.kinds = {}; for (const k of 'AB') { const top = mesh(merge([k === 'A' ? 'Shield_A' : 'Shield_B', ...(k === 'A' ? ['Head_A', 'Ghost'] : ['Head_B'])].map(at))), F = mesh(geo('Flag_' + k)); F.position.set(-9.6, SHIP.flagy + .62, 0); F.material = flagMat; F.userData.k = null; const R = [1, -1].map(s => { const g = merge([at(`Roof${s > 0 ? 'R' : 'L'}_${k}`)], k === 'B'), p = new THREE.Group(), m = mesh(g, 'lift'); p.add(m); p.userData.s = s; m.matrixAutoUpdate = true; return p; }); const o = new THREE.Group(); o.add(top, F, ...R); this.g.add(o); this.kinds[k] = { o, R, F, top }; }
    // 쇠못과 칼날
    const sp = SHIP.spikes, sg = spike(); this.spk = [1, -1].map(s => { const l = sp.filter(p => p[2] * s > 0), m = many(sg, l.length); m.userData.l = l; return m; });
    const oar = { blade: geo('OarBlade_AR0'), handle: geo('OarHandle_AR0'), pin: geo('OarPin_AR0') }; this.oars = { A: new Oars(OARS[0], oar), B: new Oars(OARS[1], oar), P: new Oars(OARS[0], oar) }; for (const k of 'AB') this.g.add(...this.oars[k].all); this.pk.add(...this.oars.P.all);
    const gg = [['Gun0_AR4'], ['Gun1_AR2'], ['Gun2_AR0'], ['Gun3_AR3']].map(n => geo(...n)); this.guns = new Guns(gg, 14); this.g.add(...this.guns.sets); this.pguns = new Guns(gg, 6); this.pk.add(...this.pguns.sets);
    this.masts = [0, 1].map(i => { const p = new THREE.Group(), m = mesh(geo('Mast' + i)), y = new THREE.Group(), s = new Sail(i); y.add(s.mesh); p.add(m, y); this.g.add(p); return { p, y, s }; }); this.pmasts = [0, 1].map(i => { const p = new THREE.Group(), m = mesh(this.masts[i].p.children[0].geometry), y = new THREE.Group(), s = new THREE.Mesh(this.masts[i].s.g, SAILM); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; y.add(s); p.add(m, y); p.position.set(SHIP.masts[i], base(SHIP.masts[i]) + SHIP.uph + .5, 0); this.pk.add(p); return { p, y }; });
    this.rud = mesh(geo('Rudder')); this.rud.material = MATS.plain.whole; this.rud.position.set(...SHIP.rud); this.g.add(this.rud); this.prud = this.rud.clone(); this.pk.add(this.prud); this.anchor = mesh(geo('Anchor')); this.anchor.position.set(...SHIP.anchor); this.wind = mesh(geo('Windlass')); this.wind.position.set(...SHIP.wind); this.lamps = many(geo('Lamp0'), 4); this.g.add(this.anchor, this.wind, this.lamps); this.cable = this.rope(); this.g.add(this.cable);
    this.pk.add(mesh(hullG, 'hull'), mesh(geo('Panok'))); this.target = mesh(geo('Target')); scene.add(this.target);
    const { ports } = SHIP; this.pguns.place([[10, 1], [8, 2], [6, 0], [4, 1], [2, 3]].flatMap(([i, k]) => { const x = (BEAMS[i] + BEAMS[i + 1]) / 2; return [1, -1].map(s => ({ x, k, s, y: base(x) + SHIP.uph + .05 + SHIP.axis, z: s * (half(x) + .30) })); }));
    this.st = { row: 1, sail: 0, mast: 0, open: 0, anchor: 0, rise: 1, full: 0, rud: 0, rec: 0 }; this.kind = 'A'; this.lv = 2; this.ph = 0; this.cut = 0; this.v = 0; this.h = this.hv = 0; this.pit = this.pv = 0; this.rol = this.rv = 0; this.layout(); this.pos = V(); this.yaw = 0; this.flat = M4();
  }
  rope() { const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(.022, .022, 1, 7), ROPEM, 1); m.frustumCulled = false; m.castShadow = true; return m; }
  layout() { const k = this.kind + this.lv, l = LAY[k]().flatMap(([x, t, y, z]) => [1, -1].map(s => ({ x, k: t, s, y, z: s * z }))); this.guns.place(l); for (const n of 'AB') { this.kinds[n].o.visible = n === this.kind; this.oars[n].all.forEach(o => o.visible = n === this.kind); } this.deck3.visible = this.lv === 3; this.steps.scale.y = this.lv === 3 ? 1 + .9 * (LIFT - 1) * 1.7 / SHIP.step[1] : 1; for (const m of this.spk) this.kinds[this.kind].R[m.userData.l[0][2] > 0 ? 0 : 1].add(m); this.rise = this.lv === 3 ? LIFT : 1; this.setSpikes(); }
  setSpikes() { const k = this.rise, o = new THREE.Object3D(), y = V(0, 1, 0), n = V(); for (const m of this.spk) { m.userData.l.forEach((p, i) => { const e = eave(p[0]); o.position.set(p[0], e + (p[1] - e) * k, p[2]); n.set(0, p[3], p[4] * k).normalize(); o.quaternion.setFromUnitVectors(y, n); o.rotateY(p[5] * 1.05 + p[0]); o.scale.set(1, p[5] === 2 ? 1.15 : 1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } }
  setCut(on) { this.g.traverse(o => { const k = o.userData.k; if (k) { o.material = MATS[k][on ? 'cut' : 'whole']; o.customDepthMaterial = MATS[k][on ? 'dC' : 'dW']; } }); }
  stepY(i) { return SHIP.step[i] + (this.rise - 1) * 1.7 * (1 - .9 * Math.min(1, Math.abs(SHIP.masts[i] + .55) / 10.9) ** 2.7); }
  mouth(o = V()) { return o.set(...SHIP.mouth[this.kind === 'A' ? 0 : 1]).applyMatrix4(this.g.matrixWorld); }
  // want: 바라는 상태. turn: 치를 튼 정도(-1 왼쪽 ~ 1 오른쪽)
  update(dt, t, want, turn, hide, pkOn) {
    const s = this.st, go = (k, v, r) => { s[k] += clamp(v - s[k], -dt * r, dt * r); }; const down = want.mast; go('sail', down ? 0 : want.sail, s.sail > want.sail || down ? .30 : .16); go('mast', want.mast && s.sail < .02 ? 1 : 0, .16); if (s.mast > .01) s.sail = 0; go('row', want.row, .8); go('open', want.open, .55); go('anchor', want.anchor, .10); go('rud', turn, .7); go('full', s.sail > .9 ? 1 : 0, .5);
    // 빠르기: 노 두 걸음 남짓, 돛을 올리면 더 빠르다. 닻을 내리면 멎는다
    const vm = (1.35 * s.row + 1.35 * s.sail) * (1 - ss(.35, .9, s.anchor)); this.v += (vm - this.v) * Math.min(1, dt * .35); this.yaw -= s.rud * dt * (.0075 + .0145 * Math.min(1, this.v / 1.4)) * ss(.02, .5, this.v); this.pos.x += Math.cos(this.yaw) * this.v * dt; this.pos.z -= Math.sin(this.yaw) * this.v * dt;
    this.ph += dt * 2 * Math.PI / 3.1 * ss(0, .3, s.row);
    // 물결에 흔들린다
    const c = Math.cos(this.yaw), n = Math.sin(this.yaw), at = (x, z) => waveAt(this.pos.x + c * x + n * z, this.pos.z - n * x + c * z), a = at(8, 0), b = at(-8, 0), l = at(0, -3.5), r = at(0, 3.5), hh = (a + b + l + r) / 4, sp = (x, v, to, w, z) => { v += ((to - x) * w * w - 2 * z * w * v) * dt; return [x + v * dt, v]; }; [this.h, this.hv] = sp(this.h, this.hv, hh * .8, 2.1, .5); [this.pit, this.pv] = sp(this.pit, this.pv, Math.atan2(a - b, 16) * .75, 1.9, .42); [this.rol, this.rv] = sp(this.rol, this.rv, Math.atan2(l - r, 7) * .55 - s.rud * this.v * .012 + s.full * .022, 1.55, .20);
    this.g.position.set(this.pos.x, this.h - DRAFT, this.pos.z); this.g.quaternion.setFromEuler(EU.set(this.rol, this.yaw, this.pit, 'YZX')); this.g.updateMatrixWorld(true); this.flat.makeRotationY(this.yaw).setPosition(this.pos.x, 0, this.pos.z); U.uInv.value.copy(this.g.matrixWorld).invert(); U.uRise.value = this.rise; U.uOpen.value = ss(.03, .6, s.open);
    if (pkOn) { const f = Math.sin(t * .31) * .5, w = V(-1.5 + f, 0, -17.5).applyMatrix4(this.flat); this.pk.position.set(w.x, waveAt(w.x, w.z) * .8 - DRAFT, w.z); this.pk.quaternion.setFromEuler(EU.set((waveAt(w.x, w.z - 3.5) - waveAt(w.x, w.z + 3.5)) / 7 * .5 * Math.sign(c || 1), this.yaw, .7 * (waveAt(w.x + 8 * c, w.z - 8 * n) - waveAt(w.x - 8 * c, w.z + 8 * n)) / 16, 'YZX')); this.pk.updateMatrixWorld(true); U.uInvP.value.copy(this.pk.matrixWorld).invert(); this.oars.P.update(this.ph + .7, s.row); this.pguns.update(0); } else U.uInvP.value.makeTranslation(0, 1e4, 0);
    this.oars[this.kind].update(this.ph, s.row, hide); this.guns.update(dt, hide);
    // 덮개를 처마를 축으로 좌우로 젖힌다
    for (const p of this.kinds[this.kind].R) { const k = p.userData.s, a = -k * ss(0, 1, s.open) * 2.72, y = 4.13, z = k * 4.42; p.position.set(0, y, z); p.rotation.x = -a; p.children.forEach(m => m.position.set(0, -y, -z)); p.visible = !hide?.(0, k * 3); }
    this.masts.forEach((m, i) => { const y = this.stepY(i), k = ss(0, 1, s.mast); m.p.position.set(SHIP.masts[i], y, 0); m.p.rotation.set(0, i ? 0 : -.055 * k, k * (Math.PI / 2 - (i ? .012 : .060)), 'YZX'); m.y.rotation.y = mix(0, i ? .62 : .72, s.sail); m.y.visible = s.mast < .985 || true; if (this.sailKey !== 0) m.s.shape(ss(0, 1, s.sail), s.full, t); this.pmasts[i].y.rotation.y = m.y.rotation.y; this.pmasts[i].p.rotation.copy(m.p.rotation); });
    this.rud.quaternion.setFromAxisAngle(RD, s.rud * .42); this.prud.quaternion.copy(this.rud.quaternion);
    // 닻: 물레를 풀어 뱃머리 앞으로 내린다
    const an = ss(0, 1, s.anchor) * 9; this.anchor.position.y = SHIP.anchor[1] - an; this.anchor.rotation.x = .04 * Math.sin(t * 1.3); this.wind.rotation.z = an / .355; if (an < .05) this.anchor.rotation.x = 0; const A = V(SHIP.anchor[0], SHIP.anchor[1] - an + .12, SHIP.anchor[2]), B = V(SHIP.anchor[0], SHIP.anchor[1] + .20, SHIP.anchor[2]); O.position.copy(A).add(B).multiplyScalar(.5); O.scale.set(1, Math.max(.02, A.distanceTo(B)), 1); O.rotation.set(0, 0, 0); O.updateMatrix(); this.cable.setMatrixAt(0, O.matrix); this.cable.instanceMatrix.needsUpdate = true;
    SHIP.lamps.forEach(([x, y, z], i) => { const h = y + (this.lv === 3 ? 1.32 : 0); O.position.set(x, h + .75, z); O.rotation.set(-this.rol * 1.0 + .03 * Math.sin(t * 1.5 + i), 0, -this.pit); O.scale.set(1, 1, 1); O.updateMatrix(); this.lamps.setMatrixAt(i, TW.copy(O.matrix).multiply(tr(0, -.75, 0))); U.uLampP.value[i].set(x, h, z); }); this.lamps.instanceMatrix.needsUpdate = true;
  }
}
const O = new THREE.Object3D(), EU = new THREE.Euler(), RD = V(...SHIP.rdir), ROPEM = std({ roughness: .95 }, { albedo: 'diffuseColor.rgb=vec3(.30,.22,.12);' });
// 쇠못(송곳)과 짧은 칼날
function spike() { const g = new THREE.BufferGeometry(), P = [], I = [], N = [], c = [[.020, 0], [.017, .05], [.012, .16], [.001, .27]]; for (const [r, y] of c) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; P.push(Math.cos(a) * r, y - .02, Math.sin(a) * r); N.push(Math.cos(a), .1, Math.sin(a)); } for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const a = j * 6 + i, b = j * 6 + (i + 1) % 6; I.push(a, a + 6, b, b, a + 6, b + 6); } const n = P.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(n * 2).fill(0), 2)); g.setAttribute('aE', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => i % 2 ? 9 : 0), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(.8), 3)); g.setAttribute('aKd', new THREE.Float32BufferAttribute(new Array(n).fill(8), 1)); g.setIndex(I); return g; }
// 깃발은 셰이더에서 나부낀다
const flagMat = (() => { const m = shipMat(); m.side = THREE.DoubleSide; const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old(s, r); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float f0=max(0.,-position.x)/1.55; transformed.z+=f0*(.16*sin(uT*5.1-f0*5.5)+.07*sin(uT*8.3-f0*9.+position.y*1.7)); transformed.y-=f0*f0*.22; transformed.x+=f0*f0*.12; }'); }; m.customProgramCacheKey = () => 'flag'; return m; })();
