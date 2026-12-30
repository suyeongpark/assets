import * as THREE from 'three';
import { noise, smooth } from '../../../../shared/noise.js';
import { FACES } from '../../../../shared/shader.js';
import { plain, std } from './look.js';
import { GY, mount } from './land.js';
import { BOUND } from './city.js';
// 멀리 보이는 것(어림): 지도 자료 밖의 시가지, N서울타워, 청와대 본관, 큰길의 가로등. 연못에 비치지 않는 1번 층에 둔다
const PI2 = Math.PI * 2, o = new THREE.Object3D(), far1 = (scene, m) => { m.layers.set(1); scene.add(m); return m; };
// 상자마다 창문 격자를 셰이더로 그린다. R: 난수
export function buildTown(scene, R) {
  const list = [], put = (x, z, w, h, d, r, k) => list.push([x, GY(x, z), z, w, h, d, r, k ?? R()]);
  for (let i = 0; i < 42000; i++) {
    const r = 120 + Math.pow(R(), .8) * 6200, a = R() * PI2, x = r * Math.cos(a), z = r * Math.sin(a) - 100;
    if (x > BOUND[0] - 12 && x < BOUND[1] + 12 && z > BOUND[2] - 12 && z < BOUND[3] + 12 || mount(x, z) > 14) continue;
    if (z > BOUND[3] && z < 1500 && x > 30 && x < 95) continue;
    const south = smooth(-60, 420, z), d = noise(x * .0016 + 31, z * .0016 + 4);
    let h = 5 + R() * 6 + south * (6 - Math.log(R() * R() + 1e-5) * 6.5 * (.4 + 1.8 * d * d)) + (south > .5 && R() < .07 && d > .4 ? R() * 90 : 0), w = 9 + R() * 11 + south * R() * 14 + (h > 70 ? 10 : 0);
    if (z < 0) { h = Math.min(h, 13); w *= .8; if (r > 3500 && R() < .3) continue; }
    if (i < 9000 && list.some(b => Math.abs(b[0] - x) < (b[3] + w) * .5 && Math.abs(b[2] - z) < (b[5] + w) * .5)) continue;
    put(x, z, w, h, 8 + R() * 13, Math.round(noise(x * .0012, z * .0012 + 50) * 5) * .32);
  }
  const g = new THREE.BoxGeometry(1, 1, 1), at = new Float32Array(list.length * 4), m = new THREE.InstancedMesh(g, std({ roughness: .7 }, {
    ...FACES,
    albedo: `vec2 gu=vB.xy/vec2(3.6,3.4), gf=fract(gu); float wall=1.-step(.5,vB.z), cd=distance(vW,cameraPosition), fd=smoothstep(900.,2600.,cd); float win=step(.2,gf.x)*step(gf.x,.86)*step(.26,gf.y)*step(gf.y,.82)*wall;
      diffuseColor.rgb=mix(mix(vec3(.15,.13,.115),vec3(.38,.36,.33),fract(vR*13.7)),vec3(.05,.065,.08),mix(win*.75,wall*.26,fd));`,
    emit: `float amt=uCity*(.08+.38*pow(fract(vR*7.3),1.6)); float on=step(h21(floor(gu)+floor(vR*977.)),amt); totalEmissiveRadiance+=mix(vec3(1.,.60,.28),vec3(.78,.88,1.),step(.62,fract(vR*31.7)))*mix(win*on*1.1,wall*amt*.55*step(.62,h21(floor(gu/vec2(1.5,1.))+vR*91.)),fd)*mix(1.,.45,smoothstep(1800.,4200.,cd)); totalEmissiveRadiance+=vec3(1.,.5,.2)*uCity*.12*exp(-max(vB.y,0.)*.16)*wall;` }), list.length);
  list.forEach(([x, y, z, w, h, d, r, k], i) => {
    o.position.set(x, y + h / 2 - 3, z); o.rotation.set(0, r, 0); o.scale.set(w, h + 6, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); at.set([w, h + 6, d, k], i * 4);
  });
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 4)); m.frustumCulled = false; far1(scene, m);
  // 남산 위의 N서울타워 (멀리 보이는 실루엣)
  const ty = GY(1122, 2713), lm = plain({ color: 0xcfcabb, roughness: .6 }, [.09, .306, .9]);
  const cyl = (r0, r1, y0, y1, mt) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 20), mt ?? lm); c.position.set(1122, ty + (y0 + y1) / 2, 2713); far1(scene, c); };
  cyl(7, 6, -10, 101); cyl(14, 14, 101, 126, plain({ color: 0x8a8678 }, [.8, .56, .32])); cyl(3, .6, 135, 236, plain({ color: 0xb8665c }, [.45, .125, .1])); cyl(8, 6, 126, 135);
}
// 북악산 아래 청와대 본관
export function buildBlueHouse(scene) {
  const y = GY(-235, -1180), h = (g, c, e) => { const m = new THREE.Mesh(g, plain({ color: c, roughness: .6 }, e)); m.position.set(-235, y, -1180); far1(scene, m); };
  h(new THREE.BoxGeometry(56, 14, 26).translate(0, 5, 0), 0xc9c2b2, [.05, .035, .02]);
  h(new THREE.CylinderGeometry(.42, 1, 12, 4, 1).rotateY(Math.PI / 4).scale(48, 1, 25).translate(0, 18, 0), 0x2f5f78);
}
// 큰길의 가로등. L: 자리 [x, z]
export function buildLamps(scene, L) {
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.08, .12, 7, 6).translate(0, 3.5, 0), plain({ color: 0x2c2f33, roughness: .6 }), L.length),
    head = new THREE.InstancedMesh(new THREE.SphereGeometry(.28, 10, 8).translate(0, 7.1, 0), plain({ color: 0xd8d4c8 }, [5, 3.7, 2.1]), L.length);
  L.forEach(([x, z], i) => {
    o.position.set(x, GY(x, z), z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); pole.setMatrixAt(i, o.matrix); head.setMatrixAt(i, o.matrix);
  });
  for (const m of [pole, head]) { m.frustumCulled = false; far1(scene, m); }
}
