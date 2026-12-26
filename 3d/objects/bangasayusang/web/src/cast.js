import * as THREE from 'three';
import { geometry, INFO } from './pack.js';
import { U, NR, bronze, depth, moldDepth, clay, mold, iron, cord, face } from './look.js';
// 불상과 그 속. 쇠심의 자리는 공개된 조사(머리에서 대좌까지 굵은 네모 쇠심 하나, 가슴에서 엇갈려 두 팔로 가는 쇠심 둘)를 따르되 정확한 자리는 추정이다. 좌표는 cm
const V = (x, y, z) => new THREE.Vector3(x, y, z).multiplyScalar(.01), BIG = [[-.3, 1.2, -12.2], [0, 79, -2.09]], bigZ = y => -12.2 + 10.11 * (y - 1.2) / 77.8;
const CX = [0, 62.5, bigZ(62.5)], ARM = [[[-4.6, 51, -9.4], CX, [8.6, 66.6, -7.2], [11.9, 61.6, -8.6], [13.0, 55, -9.3], [13.4, 48.6, -9.7], [12.9, 45.4, -7.0], [12.2, 44.5, -2], [10.9, 43.6, 2.6], [9.7, 43.0, 5.8]], [[4.6, 51, -9.4], CX, [-8.6, 66.6, -7.0], [-12.2, 61.6, -4.8], [-13.9, 55, -.6], [-14.9, 50, 2.7], [-14.6, 49.4, 4.6], [-13.4, 52.4, 5.9], [-9.9, 57.5, 6.7], [-6.6, 61.6, 6.8]]];
export const STEPS = {
  쇠심: '머리에서 대좌까지 굵은 네모 쇠심 하나가 지나간다. 가는 쇠심 둘은 가슴에서 엇갈리며 굵은 쇠심에 뚫은 구멍을 지나 두 팔로 들어간다. 팔 안의 쇠심에는 노끈 같은 줄을 감았다. 정확한 자리와 굵기는 추정이다.',
  내형토: '쇠심 둘레에 굵은 모래와 짧게 자른 풀줄기를 섞은 흙을 붙여 속을 빚는다. 머리와 몸이 한 덩어리다. 이 흙의 일부가 지금도 불상 안에 남아 있다.',
  밀랍: '흙 위에 청동의 두께만큼 밀랍을 입히고 얼굴과 옷주름을 새긴다. 작은 쇠못(형지)을 꽂아 두면 밀랍이 녹은 뒤에도 안팎의 흙이 움직이지 않는다. 못의 수와 자리는 추정이다.',
  거푸집: '밀랍 위에 흙을 두껍게 덮어 거푸집을 만든다. 말린 뒤 불에 구우면 밀랍이 녹아 흘러나오고 그 자리가 빈다. 거푸집의 겉모양은 추정이다.',
  쇳물: '빈 자리에 구리에 주석을 4~5% 섞은 쇳물을 붓는다. 부을 때 불상을 세웠는지 거꾸로 두었는지는 알려져 있지 않다. 여기서는 아래부터 차오르는 모습만 보인다.',
  도금: '거푸집을 깨고 다듬은 뒤 금을 입힌다. 쇳물이 덜 찬 대좌 아래 두 곳과 왼발 둘레는 다시 부어 고친 흔적이 있다.' };
export function makeStatue(scene) {
  const g = new THREE.Group(), add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const statue = add(geometry('s', true), bronze), core = add(geometry('c'), clay), shell = add(geometry('m'), mold); statue.customDepthMaterial = core.customDepthMaterial = depth; shell.customDepthMaterial = moldDepth;
  // 쇠심
  const rods = new THREE.Group(), segs = []; g.add(rods); const rod = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; rods.add(m); return m; };
  { const a = V(...BIG[0]), b = V(...BIG[1]), m = rod(new THREE.BoxGeometry(.017, a.distanceTo(b), .017), iron); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); segs.push([a, b, .0085, 1]); }
  for (const s of [0, 1]) {
    const c = new THREE.CatmullRomCurve3(ARM[s].map(p => V(p[0], p[1], p[2])), false, 'centripetal'); rod(new THREE.TubeGeometry(c, 160, .0042, 10), iron); const p = c.getSpacedPoints(16); for (let i = 0; i < 16; i++) segs.push([p[i], p[i + 1], .0042, 0]);
    const pts = [], f = c.computeFrenetFrames(900), v = new THREE.Vector3(); for (let i = 330; i <= 900; i++) { c.getPointAt(i / 900, v); const a = i * .62; pts.push(v.clone().addScaledVector(f.normals[i], Math.cos(a) * .0055).addScaledVector(f.binormals[i], Math.sin(a) * .0055)); } rod(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 2600, .0013, 5), cord);
  }
  segs.slice(0, NR).forEach(([a, b, r, sq], i) => { U.uRa.value[i].set(a.x, a.y, a.z, r); U.uRb.value[i].set(b.x, b.y, b.z, sq); }); U.uThick.value = INFO.thick * .01;
  // 형지: 겉면에서 가장 가까운 정점을 찾아 꽂는다
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(.0045, .030, .0045), iron, 18), P = statue.geometry.attributes.position, N = statue.geometry.attributes.normal, o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
  [[0, 57, 0], [0, 60, -16], [0, 50, -17], [-8, 63, -11], [8, 63, -11], [-14, 24, 0], [13, 22, -5], [-6, 20, -14], [5, 18, -14], [-12, 8, 6], [12, 8, -8], [-18, 42, 12], [9, 25, 19], [0, 88, -4], [-5, 86, 0], [5, 86, 0], [-6, 36, -18], [7, 37, -18]].forEach((q, i) => { let best = 9, k = 0; for (let j = 0; j < P.count; j++) { const d = (P.getX(j) - q[0] * .01) ** 2 + (P.getY(j) - q[1] * .01) ** 2 + (P.getZ(j) - q[2] * .01) ** 2; if (d < best) best = d, k = j; } o.position.fromBufferAttribute(P, k); n.fromBufferAttribute(N, k).normalize(); o.quaternion.setFromUnitVectors(up, n); o.updateMatrix(); pins.setMatrixAt(i, o.matrix); }); pins.castShadow = pins.receiveShadow = true; pins.frustumCulled = false; g.add(pins);
  // 자른 면
  const cut = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), face); cut.receiveShadow = true; cut.position.y = .5; g.add(cut); scene.add(g);
  const st = { axis: '', at: 0, step: '', pour: 0, statue, box: { x: [-.225, .17], z: [-.165, .235], y: [.03, .925] } };
  const AX = { x: [[1, 0, 0], [0, Math.PI / 2, 0]], z: [[0, 0, 1], [0, 0, 0]], y: [[0, 1, 0], [-Math.PI / 2, 0, 0]] };
  st.show = () => {
    const s = st.step, c = !s && st.axis; U.uMode.value = s === '밀랍' || s === '거푸집' ? 1 : s === '쇳물' ? 2 : 0; statue.visible = s !== '쇠심' && s !== '내형토'; core.visible = s === '내형토' || s === '쇳물'; rods.visible = !!c || s === '쇠심' || s === '내형토'; pins.visible = s === '밀랍' || s === '내형토'; shell.visible = s === '거푸집' || s === '쇳물'; cut.visible = !!c; U.uPour.value = s === '쇳물' ? st.pour * .96 : 9;
    if (c) { const [d, r] = AX[st.axis], k = { x: 0, y: 1, z: 2 }[st.axis]; U.uCut.value.set(...d, st.at); cut.rotation.set(...r); cut.position.set(0, .5, 0).setComponent(k, st.at - .00005); if (st.axis === 'y') cut.position.set(0, st.at - .00005, 0); } else U.uCut.value.set(0, 0, 0, 9); };
  st.show(); return st;
}
