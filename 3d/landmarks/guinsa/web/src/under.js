import * as THREE from 'three';
import { std } from './look.js';
import { M, soil, kindAt } from './site.js';
import { rng, fbm } from '../../../../shared/noise.js';
// ── 비탈의 풀포기와 고사리: 물길과 길 가까이의 흙바닥에만 무리 지어 심고, 카메라 둘레의 것만 그린다
const TAU = Math.PI * 2, REACH = 52;
// 잎 하나를 이어지는 삼각형으로. a: 뻗는 쪽, len: 길이, up: 솟는 정도, wid: 너비, n: 마디
function blade(out, x, z, a, len, up, wid, n, saw) {
  const c = Math.cos(a), s = Math.sin(a), at = (t, w) => { const r = len * t * (1 - .25 * up), y = len * (up * t * 1.35 - (.55 + .5 * up) * t * t * .9); return [x + c * r - s * w, Math.max(-.05, y), z + s * r + c * w, t]; };
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, w0 = wid * (1 - t0 * .85), w1 = i === n - 1 ? 0 : wid * (1 - t1 * .85); if (saw) { const m = (t0 + t1) / 2 + .10, q = wid * Math.sin(Math.PI * Math.min(1, t0 * .8 + .22)) * 3.4; out.push(at(t0, 0), at(t1, 0), at(m, q), at(t0, 0), at(m, -q), at(t1, 0)); } else { out.push(at(t0, -w0), at(t0, w0), at(t1, w1)); if (w1) out.push(at(t0, -w0), at(t1, w1), at(t1, -w1)); } }
}
const shape = make => { const L = []; make(L); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap(p => p.slice(0, 3)), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.flatMap(p => { const l = Math.hypot(p[0] * .7, 1, p[2] * .7); return [p[0] * .7 / l, 1 / l, p[2] * .7 / l]; }), 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(L.map(p => p[3]), 1)); return g; };
export class Under {
  constructor(scene) {
    const R = rng(77), at = [[], []], paths = ['stream', 'stream', 'stream2', 'road', 'road', 'lane', 'gatewalk', 'trail', 'up1', 'up2', 'up3', 'up4', 'low'].map(k => M.path[k]), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), q = new THREE.Quaternion();
    for (let i = 0; i < 130000; i++) { const L = paths[Math.floor(R() * paths.length)], a = L[Math.floor(R() * L.length)], d = 1.5 + 21 * R() ** 1.5, t = R() * TAU, x = a[0] + Math.cos(t) * d, y = a[1] + Math.sin(t) * d, g = fbm(x * .16 + 40, y * .16, 3); if (g < .42 + .13 * R() || [[0, 0], [.6, 0], [-.6, 0], [0, .6], [0, -.6]].some(([u, v]) => kindAt(x + u, y + v))) continue;
      const z = soil(x, y), dx = soil(x + .6, y) - soil(x - .6, y), dy = soil(x, y + .6) - soil(x, y - .6); if (Math.hypot(dx, dy) > 1.9) continue; n.set(-dx, 1.2, dy).normalize().lerp(up, .45).normalize(); q.setFromUnitVectors(up, n); o.position.set(x, z - .04, -y); o.quaternion.setFromAxisAngle(up, R() * TAU).premultiply(q); const k = fbm(x * .09, y * .09 + 70, 2) + (R() - .5) * .2 > .53 ? 1 : 0, s = (.55 + .75 * R()) * (.8 + 1.2 * (g - .42)); o.scale.set(s, s * (.8 + .5 * R()), s); o.updateMatrix(); at[k].push(o.matrix.toArray()); }
    const grass = shape(L => { for (let i = 0; i < 11; i++) { const a = i * 2.4 + R(), r = .16 * Math.sqrt(R()); blade(L, Math.cos(a) * r, Math.sin(a) * r, a + (R() - .5), .34 + .30 * R(), .95 - .5 * R(), .013 + .008 * R(), 2); } }), fern = shape(L => { for (let i = 0; i < 7; i++) blade(L, 0, 0, i * TAU / 7 + R() * .5, .50 + .22 * R(), .85 - .35 * R(), .046, 5, true); });
    const paint = f => std({ side: THREE.DoubleSide, roughness: .8 }, { snow: false, vpars: 'attribute float aT; varying float vT; uniform vec4 uSea; uniform float uT;', vert: 'vT=aT;', pre: `{ vec3 c=instanceMatrix[3].xyz; float k=smoothstep(${REACH - 2}.,${REACH - 20}.,distance(c,cameraPosition))*(1.-.45*uSea.w); transformed*=k; transformed.xz+=.05*aT*aT*sin(uT*1.7+c.x*.9+c.z*1.3); }`, pars: 'varying float vT;',
      albedo: `vec3 g=mix(${f ? 'vec3(.040,.092,.018),vec3(.100,.170,.034)' : 'vec3(.050,.082,.020),vec3(.130,.165,.050)'},vI); g=mix(g,${f ? 'vec3(.20,.105,.030)' : 'vec3(.24,.175,.070)'}*(.7+.6*vI),clamp(uSea.z*(.45+.6*fract(vI*9.))+uSea.w*.95,0.,1.)); diffuseColor.rgb=g*(.30+.85*vT); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.75,.82),uSnow*smoothstep(.35,.8,vT)*.5);`, bump: 'normal=normalize(vNormal);' });
    this.sets = [grass, fern].map((g, i) => { const n = at[i].length, m = new THREE.InstancedMesh(g, paint(i), Math.max(1, Math.min(n, i ? 1800 : 3600))); m.material.name = 'Under'; m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.renderOrder = 1; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return { m, n, Q: new Float32Array(at[i].flat()) }; }); this.p = new THREE.Vector3(1e9, 0, 0); this.d = new THREE.Vector3(); this.v = new THREE.Vector3();
  }
  update(cam, inside) {
    const p = cam.position, d = cam.getWorldDirection(this.v); if (inside >= 0) { for (const s of this.sets) s.m.visible = false; this.p.x = 1e9; return; } if (p.distanceTo(this.p) < 2 && d.dot(this.d) > .97) return; this.p.copy(p); this.d.copy(d);
    for (const { m, n, Q } of this.sets) { let c = 0; for (let i = 0; i < n && c < m.instanceMatrix.count; i++) { const k = i * 16, x = Q[k + 12] - p.x, y = Q[k + 13] - p.y, z = Q[k + 14] - p.z, l = x * x + y * y + z * z; if (l > REACH * REACH || l > 60 && x * d.x + y * d.y + z * d.z < Math.sqrt(l) * .25) continue; m.instanceMatrix.array.set(Q.subarray(k, k + 16), c++ * 16); } m.count = c; m.visible = true; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, c * 16); m.instanceMatrix.needsUpdate = true; }
  }
}
