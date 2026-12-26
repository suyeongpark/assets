import * as THREE from 'three';
import { Kit } from './kit.js';
import { LIP } from './bell.js';
// 당목: 밧줄 둘에 매달려 수평을 지키며 흔들리는 통나무. 끌어당긴 만큼 세게 친다
const LEN = 2.15, R0 = 1.111 + .035, GAP = .045, L = 4.6, G = 9.81, Y = LIP + .856, ROPE = [[1.70, 6.30], [2.98, 6.02]], MAX = 1.05, VMAX = MAX * Math.sqrt(G / L);
export function makeBeater(mat) {
  const rig = new THREE.Group(), log = new THREE.Group(), K = new Kit(), S = new Kit(); rig.add(log);
  // 통나무: 치는 끝은 둥글게 닳았다
  const prof = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; prof.push([.142 * Math.sin(a) + .0001, .05 * (1 - Math.cos(a))]); } prof.push([.150, .20], [.153, .8], [.150, 1.4], [.146, LEN - .03], [.128, LEN], [0, LEN]); { const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), 36), p = g.attributes.position; g.rotateX(Math.PI / 2); for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), z = p.getZ(i), k = 1 + .016 * Math.sin(a * 3 + z * 1.4) + .008 * Math.sin(a * 7 + z * 3); p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); } g.computeVertexNormals(); K.geo(g, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(R0, 0, 0), 'wood'); }
  for (const x of [.20, .78, 1.86]) K.geo(new THREE.LatheGeometry([[.151, -.03], [.163, -.03], [.166, -.025], [.166, .025], [.163, .03], [.151, .03]].map(q => new THREE.Vector2(...q)), 36).rotateZ(-Math.PI / 2), new THREE.Matrix4().makeTranslation(R0 + x, 0, 0), 'iron'); const M = K.mesh(mat);
  log.add(M); S.pole([0, 0, 0], [0, 1, 0], .019, .019, 'rope', 9, 0, false); const ropeG = S.mesh(mat).geometry, ropes = ROPE.map(() => { const m = new THREE.Mesh(ropeG, mat); m.castShadow = true; rig.add(m); return m; });
  // 매듭과 손잡이 줄
  const T = new Kit(); for (const [x] of ROPE) for (const o of [-.03, .012]) T.geo(new THREE.TorusGeometry(.163, .017, 8, 36).rotateY(Math.PI / 2), new THREE.Matrix4().makeTranslation(x + o, 0, 0), 'rope'); { const c = new THREE.CatmullRomCurve3([[R0 + LEN - .16, -.14, 0], [R0 + LEN - .10, -.30, .02], [R0 + LEN - .14, -.55, -.015], [R0 + LEN - .12, -.86, .0]].map(p => new THREE.Vector3(...p))); T.geo(new THREE.TubeGeometry(c, 24, .013, 8), new THREE.Matrix4(), 'rope'); T.geo(new THREE.SphereGeometry(.03, 12, 10), new THREE.Matrix4().makeTranslation(R0 + LEN - .12, -.88, 0), 'rope'); } log.add(T.mesh(mat));
  const grab = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, LEN + .2, 8).rotateZ(Math.PI / 2).translate(R0 + LEN / 2, 0, 0), new THREE.MeshBasicMaterial({ visible: false })); log.add(grab);
  const s = { rig, log, grab, x: 0, v: 0, held: false, want: 0, auto: 0, moving: false, place: 0, max: MAX, hits: 0 };
  const lay = () => { log.position.set(s.x, Y + L * (1 - Math.cos(Math.asin(Math.min(.9, Math.abs(s.x) / L)))), 0); ropes.forEach((m, i) => { const [r, y] = ROPE[i], a = new THREE.Vector3(r + s.x, log.position.y + .15, 0), b = new THREE.Vector3(r, y, 0), d = b.sub(a), l = d.length(); m.position.copy(a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l)); }); };
  s.setPlace = deg => { s.place = deg; rig.rotation.y = deg * Math.PI / 180; rig.updateMatrixWorld(true); };
  // 저절로 치기: 뒤로 당겼다가 놓는다
  s.go = power => { s.want = Math.max(.12, power) * MAX; s.auto = 1; };
  s.tick = (dt, onHit) => { const x0 = s.x; if (s.held) { s.x += (s.want - s.x) * (1 - Math.exp(-dt * 14)); s.v = 0; } else if (s.auto) { s.x += Math.sign(s.want - s.x) * Math.min(Math.abs(s.want - s.x), dt * (1.1 + s.want)); s.v = 0; if (Math.abs(s.want - s.x) < 1e-4) s.auto = 0; }
    else { const n = Math.ceil(dt / .004), h = dt / n; for (let i = 0; i < n; i++) { s.v += (-G / L * s.x - .22 * s.v) * h; s.x += s.v * h; if (s.x < -GAP) { s.x = -GAP; if (s.v < -.14) { s.hits++; onHit(Math.min(1, -s.v / VMAX)); s.v *= -.24; } else s.v *= -.15; } } if (Math.abs(s.x) < 4e-4 && Math.abs(s.v) < .002) s.x = s.v = 0; }
    s.moving = Math.abs(s.x - x0) > 1e-6; if (s.moving) lay(); return s.moving; };
  lay(); return s;
}
