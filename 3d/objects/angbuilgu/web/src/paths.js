import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { sunDir } from './shape.js';
import { sunAt, hourAngle, place, DAYS, termDay } from './time.js';
// 보이지 않는 것을 보이게 하는 선: 해의 하루 길과 한 해 길(하늘의 둥근 지붕과 눈금 면 두 곳에), 바늘 끝을 지나는 햇살, 지금 시계의 자리
const V = a => new THREE.Vector3(...a);
export function makePaths(scene) {
  const day = new THREE.Group(), year = new THREE.Group(), ray = new THREE.Group(); scene.add(day, year, ray); for (const g of [day, year, ray]) g.visible = false;
  const line = (g, color, width, opacity) => { const l = new Line2(new LineGeometry(), new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false })); l.frustumCulled = false; l.renderOrder = 20; g.add(l); return l; };
  const set = (l, p) => { l.visible = p.length > 1; if (!l.visible) return; l.geometry.dispose(); l.geometry = new LineGeometry(); l.geometry.setPositions(p.flatMap(v => [v.x, v.y, v.z])); };
  const W = [['하지', 6, 0xff8a1e], ['춘추분', 0, 0x6fd04a], ['동지', 18, 0x3f9bff]], sky = W.map(w => line(day, w[2], 3, .95)), floor = W.map(w => line(day, w[2], 2.5, .9)), now = line(day, 0xfff1c4, 3.5, .95), nowF = line(day, 0xfff1c4, 3, .95), loop = line(year, 0xff9ad0, 3, .8), loopF = line(year, 0xff9ad0, 3, .95), rimL = line(day, 0xffffff, 1.2, .35);
  const beam = line(ray, 0xffe7a0, 2.6, .9), side = [0, 1, 2, 3].map(() => line(ray, 0xffe7a0, 1.2, .30));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 1.7) })), dot = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .22, .10) })), clock = new THREE.Mesh(new THREE.TorusGeometry(1, .22, 10, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(.02, .30, 1.3) })); for (const m of [ball, dot, clock]) { m.visible = false; scene.add(m); }
  const st = { day: false, year: false, ray: false, clock: null }, D = 3.3;
  // D0: 지금 해시계 { d, O }, H: 진짜 시간각, a: sunAt, sun: 해의 방향, h: 시계의 시각, lit: 그림자가 생기는지
  function update({ d, O }, { h, a, sun, lit }) {
    const R = d.R, dome = Math.max(R, .0985) * D, pt = (s, r) => V(s).multiplyScalar(r).add(O), arc = (dec, r) => { const o = []; for (let H = -180; H <= 180; H += 1.5) { const s = sunDir(H, dec, place.lat); if (s[1] > -.002) o.push(pt(s, r)); } return o; }, up = sun.y > 0, inR = -R * .9965;
    // 적위가 위도보다 커서 고리가 이어지는 곳(백야)도 있으므로 해가 뜬 구간만 순서대로 모은다
    if (st.day) { const arcs = [termDay[6], termDay[0], termDay[18]].map(q => sunAt(q, 12.5).dec); arcs.forEach((dec, i) => { set(sky[i], arc(dec, dome)); set(floor[i], arc(dec, inR)); }); set(now, arc(a.dec, dome)); set(nowF, arc(a.dec, inR)); { const o = []; for (let i = 0; i <= 120; i++) { const t = i / 120 * Math.PI * 2; o.push(new THREE.Vector3(Math.cos(t) * dome, 0, Math.sin(t) * dome).add(O)); } set(rimL, o); } }
    if (st.year) { const Y = [[], []]; for (let q = 0; q <= DAYS; q += 3) { const b = sunAt(q, h), s = sunDir(hourAngle(h, b.eot), b.dec, place.lat); if (s[1] > 0) { Y[0].push(pt(s, dome)); Y[1].push(pt(s, inR)); } } set(loop, Y[0]); set(loopF, Y[1]); }
    const s = [sun.x, sun.y, sun.z], tip = pt(s, -R * .999); set(beam, up ? [pt(s, dome), tip] : []); const u = new THREE.Vector3(0, 1, 0).cross(sun).normalize(), v = sun.clone().cross(u); side.forEach((l, i) => { const o = u.clone().multiplyScalar(Math.cos(i * Math.PI / 2 + .785)).addScaledVector(v, Math.sin(i * Math.PI / 2 + .785)).multiplyScalar(R * .16), b = o.dot(sun), c = o.lengthSq() - R * R * .996, t = b + Math.sqrt(b * b - c), hit = o.clone().addScaledVector(sun, -t); set(l, up && hit.y < 0 ? [pt(s, dome).add(o), hit.add(O)] : []); });
    ball.visible = up && (st.day || st.year || st.ray); ball.position.copy(pt(s, dome)); ball.scale.setScalar(dome * .028); dot.visible = up && lit && st.ray; dot.position.copy(tip); dot.scale.setScalar(R * .009);
    clock.visible = st.clock != null && up; if (clock.visible) { const c = sunDir(st.clock, a.dec, d.phi); clock.position.copy(pt(c, -R * .996)); clock.lookAt(O); clock.scale.setScalar(R * .042); }
    day.visible = st.day; year.visible = st.year; ray.visible = st.ray && up && lit;
  }
  return { st, update, ball };
}
