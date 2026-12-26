import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../../shared/noise.js';
import { stuff, WIN, U } from './look.js';
import { SKY, skyGLSL } from './sky.js';
import { makeOutside } from './outside.js';
// 항아리가 놓이는 자리들. 항아리의 바닥이 (0, 0, 0)이고 방바닥은 y = FLOOR다. +x가 동쪽, +z가 앞(남쪽)
export const FLOOR = -.72, ROOM = [[-1.55, FLOOR, -.36], [WIN.x, 1.52, 3.1]];
let seed = rng(43);
// 부위 번호와 나뭇결 좌표를 붙인 도형을 모아 한 덩어리로 만든다
class Pile {
  constructor() { this.g = []; }
  add(geo, k, { s = seed() * 9, axis, uv } = {}) { const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, G = new Float32Array(n * 4), K = new Float32Array(n).fill(k); g.computeBoundingBox(); const b = g.boundingBox.getSize(new THREE.Vector3()), c = g.boundingBox.getCenter(new THREE.Vector3()), a = axis ?? (b.x >= b.y && b.x >= b.z ? 0 : b.y >= b.z ? 1 : 2); for (let i = 0; i < n; i++) { const v = [p.getX(i) - c.x, p.getY(i) - c.y, p.getZ(i) - c.z], q = uv ? uv(p.getX(i), p.getY(i), p.getZ(i)) : a === 0 ? v : a === 1 ? [v[1], v[2], v[0]] : [v[2], v[1], v[0]]; G.set([...q, s], i * 4); } g.setAttribute('aG', new THREE.BufferAttribute(G, 4)); g.setAttribute('aK', new THREE.BufferAttribute(K, 1)); for (const x of ['uv', 'uv1']) g.deleteAttribute(x); this.g.push(g); return this; }
  box(x0, x1, y0, y1, z0, z1, k, r = .004, o) { const w = x1 - x0, h = y1 - y0, d = z1 - z0, g = r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return this.add(g, k, o); }
  lathe(P, k, x = 0, y = 0, z = 0, n = 48, o) { const g = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), n); g.translate(x, y, z); return this.add(g, k, o); }
  // 납작한 판. pts: [가로, 세로], 두께 t만큼 앞(+z)으로
  plate(pts, x, y, z, t, k, rot = 0) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: t * .5, bevelThickness: t * .5, bevelSize: t * .45, bevelSegments: 1, curveSegments: 6 }); if (rot) g.rotateY(rot); g.translate(x, y, z); return this.add(g, k); }
  quad(w, h, place, k, o) { const g = new THREE.PlaneGeometry(w, h); place(g); return this.add(g, k, o); }
  mesh(mat, cast = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
}
const nail = (P, x, y, z, r = .0055) => { const g = new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, .55, 1); g.rotateX(Math.PI / 2); g.translate(x, y, z); P.add(g, 2); };

export function makeRoom(scene, sky) {
  const mat = stuff(), room = new THREE.Group(), [[X0, Y0, Z0], [X1, Y1, Z1]] = ROOM;
  // ── 벽, 바닥, 천장(그림자를 드리우지 않는다)
  const W = new Pile(), wall = (x0, x1, y0, y1, place, k = 3) => W.quad(x1 - x0, y1 - y0, place, k);
  wall(X0, X1, Y0, Y1, g => g.translate((X0 + X1) / 2, (Y0 + Y1) / 2, Z0)); wall(0, Z1 - Z0, Y0, Y1, g => { g.rotateY(Math.PI / 2); g.translate(X0, (Y0 + Y1) / 2, (Z0 + Z1) / 2); }); wall(X0, X1, Y0, Y1, g => { g.rotateY(Math.PI); g.translate((X0 + X1) / 2, (Y0 + Y1) / 2, Z1); });
  W.quad(X1 - X0, Z1 - Z0, g => { g.rotateX(-Math.PI / 2); g.translate((X0 + X1) / 2, Y0, (Z0 + Z1) / 2); }, 10); W.quad(X1 - X0, Z1 - Z0, g => { g.rotateX(Math.PI / 2); g.translate((X0 + X1) / 2, Y1, (Z0 + Z1) / 2); }, 3);
  const { y0, y1, z0, z1 } = WIN, east = (a, b, c, d) => W.quad(b - a, d - c, g => { g.rotateY(-Math.PI / 2); g.translate(X1, (c + d) / 2, (a + b) / 2); }, 3); east(Z0, z0 - .06, Y0, Y1); east(z1 + .06, Z1, Y0, Y1); east(z0 - .06, z1 + .06, y1 + .06, Y1); east(z0 - .06, z1 + .06, Y0, y0 - .06);
  // ── 기둥과 인방, 문틀
  const F = new Pile(); for (const x of [X0, X1]) for (const z of [Z0, 1.22, Z1]) F.box(x - (x < 0 ? .02 : .075), x + (x < 0 ? .075 : .02), Y0, Y1, z - .07, z + .07, 0, .006); F.box(X0, X1, Y1 - .13, Y1, Z0 - .02, Z0 + .05, 0); F.box(X0, X1, Y0, Y0 + .085, Z0 - .02, Z0 + .026, 0); for (const x of [X0, X1]) { F.box(x - .05, x + .05, Y1 - .13, Y1, Z0, Z1, 0); F.box(x - .026, x + .026, Y0, Y0 + .085, Z0, Z1, 0); }
  for (let i = 0; i < 3; i++) F.box(X0, X1, Y1 - .05, Y1 + .02, .52 + i * .82 - .03, .52 + i * .82 + .03, 0);
  F.box(X1 - .045, X1 + .09, y0 - .06, y0, z0 - .06, z1 + .06, 0); F.box(X1 - .035, X1 + .09, y1, y1 + .06, z0 - .06, z1 + .06, 0); F.box(X1 - .035, X1 + .09, y0 - .06, y1 + .06, z0 - .06, z0, 0); F.box(X1 - .035, X1 + .09, y0 - .06, y1 + .06, z1, z1 + .06, 0);       // 창틀
  for (let i = 0; i <= 3; i++) { const z = z0 + (z1 - z0) * i / 3; F.box(X1 - .022, X1 + .02, Y0 + .08, y0 - .06, z - .025, z + .025, 0); }                                               // 머름
  // 닫아 둔 장지문: 서쪽 벽과 앞벽
  const panel = (w, h, place) => { const q = new Pile(), t = .032; q.box(-w / 2, -w / 2 + t, 0, h, -.012, .012, 0); q.box(w / 2 - t, w / 2, 0, h, -.012, .012, 0); for (const y of [0, h * .22, h - t]) q.box(-w / 2, w / 2, y, y + t, -.012, .012, 0); for (let i = 1; i < 4; i++) q.box(-w / 2 + w * i / 4 - .005, -w / 2 + w * i / 4 + .005, h * .22, h, -.008, .006, 0, 0); for (let i = 1; i < 7; i++) { const y = h * .22 + h * .78 * i / 7; q.box(-w / 2, w / 2, y - .005, y + .005, -.008, .006, 0, 0); } for (const g of q.g) { place(g); F.g.push(g); } };
  for (let i = 0; i < 3; i++) panel(.60, 1.86, g => { g.rotateY(Math.PI / 2); g.translate(X0 + .02, Y0 + .085, 1.40 + i * .0 + (i - 1) * .61 + .1); }); for (let i = 0; i < 4; i++) panel(.66, 1.86, g => { g.rotateY(Math.PI); g.translate(-1.02 + i * .67, Y0 + .085, Z1 - .02); });
  room.add(W.mesh(mat, false), F.mesh(mat, false));
  // 닫힌 장지문에 비친 바깥빛. 항아리의 유약에 은은한 네모로 되비친다
  const glow = new THREE.Group(), gm = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Vector3() } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform vec3 uC; void main(){ gl_FragColor=vec4(uC*(.80+.20*vU.y),1.); }' }), gw = gm(), gs = gm(), pane = (w, h, m, place) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); place(o); glow.add(o); };
  for (let i = 0; i < 3; i++) pane(.54, 1.42, gw, o => { o.rotation.y = Math.PI / 2; o.position.set(X0 + .012, Y0 + .085 + 1.135, 1.50 + (i - 1) * .61); }); for (let i = 0; i < 4; i++) pane(.60, 1.42, gs, o => { o.rotation.y = Math.PI; o.position.set(-1.02 + i * .67, Y0 + .085 + 1.135, Z1 - .012); }); room.add(glow);

  // ── 반닫이. 앞널의 위쪽 반이 문이 되어 앞으로 젖혀 열린다
  const C = new Pile(), x0 = -.50, x1 = .46, b = -.345, f = .125, top = 0, bot = FLOOR + .085; C.box(x0 - .022, x1 + .022, top - .030, top, b, f + .022, 1, .004, { s: 1.3 }); C.box(x0, x0 + .028, bot, top - .030, b, f, 1); C.box(x1 - .028, x1, bot, top - .030, b, f, 1); C.box(x0, x1, bot, top - .030, b, b + .02, 1); C.box(x0, x1, bot, bot + .03, b, f - .004, 1);
  C.box(x0 + .0015, x1 - .0015, bot, -.352, f - .026, f, 1, .003, { s: 4.1 }); C.box(x0 + .030, x1 - .030, -.349, -.034, f - .026, f - .0005, 1, .003, { s: 2.7 }); C.box(x0, x0 + .0285, -.350, -.030, f - .026, f, 1, .002); C.box(x1 - .0285, x1, -.350, -.030, f - .026, f, 1, .002);
  for (const x of [x0 + .012, x1 - .092]) for (const z of [b + .01, f - .055]) C.box(x, x + .08, FLOOR, bot + .004, z, z + .045, 1, .006); C.box(x0 + .09, x1 - .09, bot - .034, bot + .003, f - .034, f - .012, 1, .004); C.box(x0 - .004, x1 + .004, FLOOR + .0, FLOOR + .022, f - .05, f - .004, 1, .004);
  // 무쇠 장석: 문 아래 선에 걸친 띠 경첩 셋, 앞바탕, 모서리의 감잡이, 광두정. 문 옆의 감잡이는 옆널 안에 머물러 문을 물지 않는다
  const I = f + .0002, strap = (w, h) => [[-w / 2, -h / 2 + .014], [-w * .28, -h / 2 + .003], [0, -h / 2], [w * .28, -h / 2 + .003], [w / 2, -h / 2 + .014], [w / 2, h / 2 - .014], [w * .28, h / 2 - .003], [0, h / 2], [-w * .28, h / 2 - .003], [-w / 2, h / 2 - .014]];
  for (const x of [-.32, -.02, .28]) { for (const s of [-1, 1]) C.plate(strap(.046, .082), x, -.351 + s * .0415, I, .0026, 2); C.lathe([[0, -.024], [.0046, -.024], [.0046, .024], [0, .024]], 2, 0, 0, 0, 14); const g = C.g.at(-1); g.rotateZ(Math.PI / 2); g.translate(x, -.351, I + .004); for (const s of [-1, 1]) { for (const e of [-1, 1]) nail(C, x + e * .014, -.351 + s * .022, I + .0024, .0036); nail(C, x, -.351 + s * .062, I + .0024, .0038); } }
  { const oct = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, r = .062 * (1 + .10 * Math.cos(a * 4)); return [Math.cos(a) * r, Math.sin(a) * r]; }); C.plate(oct, -.02, -.105, I, .0030, 2); C.plate([[-.011, -.05], [.011, -.05], [.014, .062], [-.014, .062]], -.02, -.092, I + .003, .005, 2); C.box(-.036, -.004, -.146, -.134, I + .003, I + .022, 2, .003); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .39; nail(C, -.02 + Math.cos(a) * .050, -.105 + Math.sin(a) * .050, I + .003, .0042); } C.lathe([[.0, -.05], [.0045, -.05], [.0045, .05], [0, .05]], 2, 0, 0, 0, 12); const g = C.g.at(-1); g.rotateZ(Math.PI / 2); g.translate(-.02, -.140, I + .016); }
  for (const s of [x0, x1]) for (const y of [-.075, -.215, -.44, -.575]) { const d = s < 0 ? 1 : -1, up = y > -.35; C.plate(up ? [[0, -.021], [d * .0255, -.021], [d * .0255, .021], [0, .021]] : [[0, -.021], [d * .088, -.017], [d * .100, 0], [d * .088, .017], [0, .021]], s, y, I, .0024, 2); C.box(s - (d > 0 ? .0024 : 0), s + (d > 0 ? 0 : .0024), y - .021, y + .021, f - .10, f + .0024, 2, .0008); nail(C, s + d * .013, y, I + .002, .0044); if (!up) nail(C, s + d * .076, y, I + .002, .0044); }
  for (const x of [-.40, -.17, .13, .36]) nail(C, x, -.055, I - .0003, .0062); for (const x of [-.44, -.17, .13, .40]) nail(C, x, -.585, I, .0062); for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(.030, .0032, 8, 24, Math.PI); g.rotateZ(Math.PI); g.translate(s * .19 - .02, -.205, I + .006); C.add(g, 2); for (const e of [-1, 1]) { const h = new THREE.CylinderGeometry(.011, .011, .003, 16); h.rotateX(Math.PI / 2); h.translate(s * .19 - .02 + e * .030, -.205, I + .001); C.add(h, 2); nail(C, s * .19 - .02 + e * .030, -.205, I + .003, .005); } }
  // ── 사방탁자와 책
  const tx = -1.12, tz = -.17, hw = .215, hd = .145, tb = .68, sh = [FLOOR + .075, FLOOR + .43, FLOOR + .80, FLOOR + 1.12, tb]; for (const sx of [-1, 1]) for (const sz of [-1, 1]) C.box(tx + sx * hw - .011, tx + sx * hw + .011, FLOOR, tb, tz + sz * hd - .011, tz + sz * hd + .011, 1, .002);
  for (const y of sh) { C.box(tx - hw - .011, tx + hw + .011, y - .017, y, tz - hd - .011, tz + hd + .011, 1, .002); } C.box(tx - hw, tx + hw, sh[0], sh[1] - .017, tz - hd, tz - hd + .008, 1, 0); C.box(tx - hw - .004, tx - hw + .004, sh[0], sh[1] - .017, tz - hd, tz + hd, 1, 0); C.box(tx + hw - .004, tx + hw + .004, sh[0], sh[1] - .017, tz - hd, tz + hd, 1, 0); for (const s of [-1, 1]) { C.box(tx + (s < 0 ? -hw + .012 : .0015), tx + (s < 0 ? -.0015 : hw - .012), sh[0] + .002, sh[1] - .019, tz + hd - .012, tz + hd + .001, 1, .002); const g = new THREE.TorusGeometry(.011, .0014, 6, 18); g.translate(tx + s * .022, sh[0] + .15, tz + hd + .003); C.add(g, 6); }
  const book = (x, y, z, w, d, h, a, c) => { const q = new Pile(); q.box(-w / 2 + .002, w / 2 - .002, .001, h - .001, -d / 2 + .002, d / 2 - .002, 5, 0); q.box(-w / 2, w / 2, 0, .0012, -d / 2, d / 2, 4, 0, { s: c }); q.box(-w / 2, w / 2, h - .0012, h, -d / 2, d / 2, 4, 0, { s: c }); for (let i = 0; i < 5; i++) q.box(-w / 2 - .0003, -w / 2 + .012, .001, h + .0004, -d * .4 + i * d * .2 - .0005, -d * .4 + i * d * .2 + .0005, 5, 0); for (const g of q.g) { g.rotateY(a); g.translate(x, y, z); C.g.push(g); } };
  let y = sh[2]; for (const [h, a, c, w] of [[.019, .04, 1, .20], [.015, -.05, 1, .20], [.017, .02, 0, .195], [.012, .16, 1, .19]]) { book(tx - .03, y, tz + .01, w, .27, h, a + Math.PI / 2 * 0, c); y += h; } y = sh[1]; for (const [h, a, c] of [[.020, -.03, 0], [.018, .05, 0], [.018, .0, 1]]) { book(tx + .04, y, tz, .205, .275, h, a, c); y += h; }
  C.lathe([[0, .004], [.020, .004], [.021, 0], [.024, .0], [.023, .008], [.034, .022], [.039, .042], [.038, .043], [.032, .023], [.018, .011], [0, .010]], 7, tx - .06, sh[3], tz + .02, 40);
  const furn = C.mesh(mat); room.add(furn);

  // ── 창문 두 짝. 밖으로 젖혀 연다. 종이는 안쪽에 발라 살은 그늘로만 비친다
  const sash = s => { const g = new THREE.Group(), P = new Pile(), w = (z1 - z0) / 2 - .0015, t = .045, h = y1 - y0, m = s < 0 ? z0 : z1, Z = (a, b) => s < 0 ? [a, b] : [-b, -a], bx = (a, b, y2, y3, u, v, k, r) => { const [p, q] = Z(a, b); P.box(u, v, y2, y3, p, q, k, r); };
    bx(0, t, 0, h, -.004, .030, 0, .003); bx(w - t, w, 0, h, -.004, .030, 0, .003); bx(0, w, 0, t, -.004, .030, 0, .003); bx(0, w, h - t, h, -.004, .030, 0, .003); for (let i = 1; i < 8; i++) { const u = t + (w - 2 * t) * i / 8; bx(u - .0045, u + .0045, t, h - t, .004, .022, 0, 0); } const n = Math.round((h - 2 * t) / .038); for (let k = 1; k < n; k++) if (k <= 5 || k >= n - 5 || Math.abs(k - n / 2) < 4.2) bx(t, w - t, t + k * .038 - .0045, t + k * .038 + .0045, .002, .020, 0, 0);
    const c = P.mesh(mat, false); g.add(c); const pp = new Pile(), [p, q] = Z(t, w - t); pp.quad(q - p, h - 2 * t, e => { e.rotateY(-Math.PI / 2); e.translate(.001, h / 2, (p + q) / 2); }, 9, { uv: (x, y2, z) => [z + m, y2 + y0, 0] }); g.add(pp.mesh(mat, false)); const bk = pp.mesh(mat, false); g.position.set(X1 + .012, y0, m); g.scale.x = 1; room.add(g); return a => { g.rotation.y = -s * a; }; };
  const A = sash(-1), B = sash(1), out = makeOutside(); room.add(out);
  // ── 등잔걸이. 등잔의 높이를 턱마다 옮길 수 있다
  const lamp = new THREE.Group(), pole = new Pile(), dish = new Pile(); pole.lathe([[0, .022], [.012, .022], [.05, .020], [.088, .014], [.092, .006], [.090, 0], [0, 0]].reverse(), 8, 0, 0, 0, 40); pole.box(-.010, .010, .02, 1.02, -.010, .010, 8, .003); for (let i = 0; i < 12; i++) pole.box(-.016, -.008, .34 + i * .055, .352 + i * .055, -.009, .009, 8, .001); const P0 = pole.mesh(mat, false);
  dish.box(-.060, .053, -.034, -.024, -.012, .012, 8, .003); dish.lathe([[0, -.024], [.020, -.024], [.021, -.020], [.017, -.017], [.030, -.006], [.033, .004], [.031, .005], [.027, -.004], [0, -.011]], 7, .046 - .09, 0, 0, 36); dish.lathe([[0, -.002], [.0285, -.002], [0, -.0019]].slice(0, 2).reverse(), 17, .046 - .09, 0, 0, 30); const w = new THREE.CylinderGeometry(.0012, .0014, .030, 6); w.rotateZ(-.95); w.translate(-.044 + .020, .006, 0); dish.add(w, 18); const D = dish.mesh(mat, false), fl = flame(); lamp.add(P0, D, fl); lamp.visible = false; room.add(lamp);
  const placeLamp = p => { lamp.position.set(p.x, 0, p.z); lamp.rotation.y = Math.atan2(p.x, p.z) + Math.PI / 2; P0.position.set(.014 + .046, FLOOR, 0); D.position.set(0, p.y - .017, 0); fl.position.set(-.010, p.y - .001, 0); };
  room.visible = false; scene.add(room); return { room, furn, lamp, placeLamp, flame: fl, west: gw.uniforms.uC.value, south: gs.uniforms.uC.value, open: v => { A(v * 1.72); B(v * 1.78); out.visible = v > .001; }, mat };
}
// 불꽃
export function flame() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.046, .062), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT, uA: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; vec4 c=modelViewMatrix*vec4(0.,.0205,0.,1.); c.xy+=position.xy; gl_Position=projectionMatrix*c; }',
    fragmentShader: 'varying vec2 vU; uniform float uT,uA; void main(){ vec2 p=vec2((vU.x-.5)*2.,vU.y*1.35-.16); p.x+=(sin(uT*5.+p.y*5.)*.05+sin(uT*9.1+p.y*9.)*.025)*p.y; float w=.52*sqrt(max(p.y,0.))*pow(max(1.-p.y,0.),.72)*1.55; float a=smoothstep(w,w*.35,abs(p.x))*step(0.,p.y)*step(p.y,1.); vec3 c=mix(vec3(.10,.20,.9)*.6,vec3(5.2,2.1,.42),smoothstep(.02,.22,p.y)); c=mix(c,vec3(8.,4.9,1.7),smoothstep(w*.75,0.,abs(p.x))*smoothstep(.10,.38,p.y)); float h=exp(-dot(vec2(p.x*1.25,p.y-.38),vec2(p.x*1.25,p.y-.38))*8.)*.22*smoothstep(1.,.7,abs(p.x)); gl_FragColor=vec4((c*a+vec3(1.,.42,.10)*h)*uA,1.); }' })); m.renderOrder = 5; m.frustumCulled = false; return m;
}

// ── 달과 함께 보는 자리: 툇마루와 밤하늘
export function makeNight(scene, mat) {
  const g = new THREE.Group(), P = new Pile(); for (let i = 0; i < 9; i++) P.box(-1.7, 1.7, -.036, 0, -.40 + i * .125, -.40 + i * .125 + .1235, 0, .0025); for (const z of [-.44, .74]) P.box(-1.7, 1.7, -.13, .002, z - .032, z + .032, 0, .005); for (const x of [-1.2, 1.2]) P.box(x - .05, x + .05, -.6, -.03, -.38, -.28, 0, .005); g.add(P.mesh(mat));
  const s = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: SKY, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: skyGLSL + /* glsl */`varying vec3 vD; void main(){ vec3 d=normalize(vD), c=hills(skyAt(d),d,atan(d.x,-d.z)*1.1,.34); gl_FragColor=vec4(c*uGain,1.); }` })); s.frustumCulled = false; s.renderOrder = 2; g.add(s); g.visible = false; scene.add(g); return g;
}
// ── 어두운 전시실
export function makeGallery(scene, mat) {
  const g = new THREE.Group(), P = new Pile(); P.box(-.34, .34, -1.02, 0, -.34, .34, 12, .005); const a = P.mesh(mat), W = new Pile(); W.quad(12, 12, e => { e.rotateX(-Math.PI / 2); e.translate(0, -1.02, 0); }, 12); const c = new THREE.CylinderGeometry(4.4, 4.4, 5, 96, 1, true); c.scale(-1, 1, 1); c.translate(0, 1.48, 0); W.add(c, 11); const b = W.mesh(mat, false); g.add(a, b);
  // 유약에 비치는 넓은 조명판. 둘레를 찍을 때만 켠다
  g.box = new THREE.Group(); for (const [w, h, x, y, z, k] of [[.9, 1.5, -1.9, 1.15, 1.2, 1.5], [.35, 1.7, 2.1, .75, .55, .75], [1.6, .8, 0, 2.5, .2, .9]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * .95, k * .88), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, .22, 0); g.box.add(m); } g.box.visible = false; g.add(g.box); g.visible = false; scene.add(g); return g;
}
export { Pile, nail };
