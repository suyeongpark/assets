import * as THREE from 'three';
import { Streets, Lamps } from '../../../../shared/street.js';
import { Cars, traffic, flow } from '../../../../shared/cars.js';
import { Buildings } from '../../../../shared/buildings.js';
import { Trees, wood } from '../../../../shared/trees.js';
import { Props, furnish } from '../../../../shared/props.js';
import { rng } from '../../../../shared/noise.js';
import { std, plain, road, leaf, light } from './look.js';
import { C, ROADS, W, hill, land, bed, roadAt, inSite, wallHit } from './geo.js';
import { greenAt, siteAt } from './ground.js';
// 언덕 아래 명동의 거리와 건물, 나무, 멀리 남산과 서울타워. 길과 건물의 자리는 OpenStreetMap
const R = rng(23), PI = Math.PI;
export class City {
  constructor(scene, sun) {
    const root = this.root = new THREE.Group(); scene.add(root); const S = this.S = new Streets(root, road, ROADS, { ground: bed, light, lamps: { kind: 'road', step: 32 }, haze: 5200 }); S.road.material.name = 'Road'; S.walkway.material.name = 'Walk';
    this.cars = new Cars(root, std, traffic(S.roads, { gap: 38, mix: { sedan: 6, hatch: 1.6, suv: 5, taxi: 2.6, van: 1.2, minitruck: 1, truck: .1, bus: 1.0, coach: .3, bike: .8 } }), { ground: (x, z) => bed(x, z) + .03, sun, haze: 5200 });
    const L = []; for (const [t, h, p] of C.b) {
      if (t > 6) continue; const poly = []; let cx = 0, cy = 0; for (let i = 0; i < p.length; i += 2) { poly.push([p[i] / 10, -p[i + 1] / 10]); cx += p[i] / 10; cy += p[i + 1] / 10; } cx /= poly.length; cy /= poly.length; const bad = poly.filter(([x, z]) => roadAt(x, -z) < 1.2).length; if (roadAt(cx, cy) < 1 || bad > poly.length * .34) continue;
      const y = Math.min(...poly.map(q => hill(q[0], -q[1]))) - .3, H = h / 10; L.push({ poly, y, h: H + .3, q: R(), ...(t === 1 && H > 24 ? { kind: 'apt' } : t === 3 ? { kind: 'mall' } : H > 62 ? { kind: R() < .6 ? 'glass' : 'office' } : {}) });
    }
    this.B = new Buildings(root, std, L, { roads: S.roads, near: 60, haze: 5200, seed: 8 });
    const PR = furnish(S, { seed: 6, bus: 320, keep: (x, z) => !(inSite(x, -z) && siteAt(x, -z)[1] > .4) }), put = (kind, x, y, face, e = {}) => PR.push({ kind, at: W(x, y, hill(x, y)), face, ...e });
    for (const [x, y, f] of [[14, -17.6, PI / 2], [22, -17.6, PI / 2], [46, -17.6, PI / 2], [54, -17.6, PI / 2], [16, 17.6, -PI / 2], [26, 17.6, -PI / 2], [36, 17.6, -PI / 2], [74, 8, PI], [74, -8, PI]]) put('bench', x, y, f); for (const [x, y] of [[-12, -16.5], [2, 18.5], [66, 17]]) put('bin', x, y, 0); put('guide', -30.5, 4.8, PI); for (const [x, y] of [[-3, -8.4], [-3, 8.4], [71, 5.6], [71, -5.6]]) put('pot', x, y, 0, { k: 1.1 });
    this.O = new Props(root, std, PR, { ground: (x, z) => inSite(x, -z) && siteAt(x, -z)[1] > .3 ? land(x, z) : bed(x, z) + .17 });
    this.lampAt = [[-28, -10, 0], [-28, 11.5, 0], [-12, -21, .8], [-10, 21, -.8], [10, -23, PI / 2], [30, -23, PI / 2], [50, -23, PI / 2], [12, 21.5, -PI / 2], [32, 21.5, -PI / 2], [52, 21.5, -PI / 2], [73, -14, PI], [73, 14, PI], [-55, -8.2, PI / 2], [-66, -8.2, PI / 2], [-42, -8.2, PI / 2], [-80, 8, -PI / 2]];
    this.lamps = new Lamps(root, std, [...this.lampAt.map(([x, y, f]) => ({ kind: 'park', at: W(x, y, hill(x, y)), face: f })), ...[[78, -5.6], [78, 5.6], [88, -5], [88, 5]].map(([x, y]) => ({ kind: 'bollard', at: W(x, y, hill(x, y)), face: 0 }))], { ground: land, light, pool: .30, haze: 5200 });
    // 나무: 가로수, 언덕의 소나무와 은행나무, 남산의 숲, 골목의 나무
    const T = [], add = (kind, x, y, h, e = {}) => T.push({ kind, at: W(x, y, hill(x, y) - .03), h, turn: R() * 6, ...e });
    for (const q of S.spots({ step: 12, from: .9 })) { const [x, , z] = q.at, y = -z; if (Math.hypot(x, y) > 800 || this.O.hit(x, hill(x, y) + 1, z, 1.4) || this.B.hit(x, hill(x, y) + 5, z, 2.0) || roadAt(x, y) < .2 || inSite(x, y) && siteAt(x, y)[1] > .4) continue; T.push({ kind: R() < .6 ? 'ginkgo' : 'zelkova', at: [x, hill(x, y), z], h: 6 + 2.6 * R(), turn: R() * 6 }); }
    T.push({ kind: 'pine', at: W(7.2, -17.6, .28), h: 6.2, turn: 1 }, { kind: 'pine', at: W(-24, 10.5, .28), h: 7.2, turn: 3 });
    for (const [k, x, y, h] of [['zelkova', -41, 6.5, 8.5], ['zelkova', -52, 9, 9.2], ['ginkgo', -61, 6.5, 8.6], ['pine', -46, 12, 8], ['pine', -57, 14, 7.6], ['cherry', -69, 7, 5.6], ['maple', -40, -13, 5.4], ['zelkova', -50, -14, 8.8], ['ginkgo', -62, -14, 9], ['pine', -70, -17, 7.4], ['cherry', -74, -11, 5.4], ['pine', -56, -20, 7.8], ['maple', -66, -10.5, 5], ['zelkova', 92, 8.5, 9], ['zelkova', 93, -8, 9.4], ['maple', 89.5, 6.8, 5.4], ['cherry', 87, -8.6, 5.6], ['pine', 95, 1.5, 9], ['ginkgo', 96, 14, 9.5], ['ginkgo', 96, -15, 9.6], ['pine', 80, 11, 6.5], ['maple', 79, -11, 5.2]]) add(k, x, y, h);
    for (let i = 0; i < 26; i++) { const t = -1.7 + 3.4 * i / 25; add(i % 3 ? 'shrub' : 'azalea', 83 + 7.4 * Math.cos(t), 7.4 * Math.sin(t), .7 + .4 * R()); } for (let x = 32.6; x < 40; x += .9) { add(R() < .7 ? 'shrub' : 'azalea', x, 14.5, .6 + .25 * R()); add(R() < .7 ? 'shrub' : 'azalea', x, -14.5, .6 + .25 * R()); } for (let x = -71; x < -38; x += 1.3) { add(R() < .55 ? 'azalea' : 'shrub', x, 1.9, .55 + .3 * R()); add(R() < .55 ? 'azalea' : 'shrub', x, -8.5, .55 + .3 * R()); }
    for (let i = 0; i < 1500; i++) { const x = -134 + 262 * R(), y = -124 + 242 * R(), g = siteAt(x, y); if (g[0] < .6 || siteAt(x + 2, y)[0] < .5 || siteAt(x - 2, y)[0] < .5 || siteAt(x, y + 2)[0] < .5 || siteAt(x, y - 2)[0] < .5 || Math.hypot(x - 82.4, y) < 11 || this.B.hit(x, hill(x, y) + 3, -y, 3) || wallHit(x, y, hill(x, y), hill(x, y) + 3, 2) || T.some(t => Math.hypot(t.at[0] - x, t.at[2] + y) < 4.4 && t.h > 2)) continue; add(['zelkova', 'pine', 'ginkgo', 'maple', 'oak', 'cherry'][Math.floor(R() * 6)], x, y, 6 + 4 * R()); }
    const near = (x, z) => { const y = -z, [w] = greenAt(x, y); return w > .5 && roadAt(x, y) > 4 && !this.B.hit(x, hill(x, y) + 3, z, 3) ? .9 : 0; };
    T.push(...wood({ area: [250, -300, 1000, 1000], step: 12, mix: { oak: 5, pine: 3, maple: 1, cherry: .6 }, keep: near }), ...wood({ area: [1000, -400, 2100, 1700], step: 19, mix: { oak: 5, pine: 3 }, h: 1.4, keep: near, seed: 7 }), ...wood({ area: [200, 1000, 1000, 1700], step: 19, mix: { oak: 5, pine: 3 }, h: 1.4, keep: near, seed: 9 }));
    for (let i = 0, n = T.length; i < 4200 && T.length < n + 900; i++) { const x = -640 + 1200 * R(), y = -620 + 1200 * R(), [w, g, a] = greenAt(x, y); if (w > .3 || a > .1 || g < .3 && R() < .45 || inSite(x, y) || roadAt(x, y) < 3 || this.B.hit(x, hill(x, y) + 3, -y, 3.2)) continue; add(['zelkova', 'ginkgo', 'zelkova', 'pine', 'cherry', 'oak'][Math.floor(R() * 6)], x, y, 5.5 + 4 * R()); }
    T.forEach(t => { if (!t.at[1]) t.at[1] = land(t.at[0], t.at[2]); }); this.trees = new Trees(root, leaf, T, { sun, season: '봄', far: 900, detail: .7 }); this.tower(root);
  }
  // 남산서울타워: 먼 모습만
  tower(root) { const x = 1229, y = -603, g = hill(x, y) - 2, P = [[9, 0], [9, 12], [6.2, 14], [5.4, 95], [5.4, 100], [13, 104], [14.6, 110], [14.6, 120], [12, 126], [8, 129], [4.2, 136], [3.0, 137], [2.6, 165], [1.5, 166], [1.1, 208], [.5, 209], [.35, 237], [0, 237]].map(p => new THREE.Vector2(...p)), a = (g + 100).toFixed(1), b = (g + 128).toFixed(1), m = new THREE.Mesh(new THREE.LatheGeometry(P, 20), plain({ roughness: .8, color: 0xc9c6bf }, { albedo: `diffuseColor.rgb*=vW.y>${a}&&vW.y<${b}?.45:1.; if(vW.y>${(g + 166).toFixed(1)}) diffuseColor.rgb=mix(vec3(.7,.12,.06),vec3(.8),step(.5,fract(vW.y/24.)));`, emit: `totalEmissiveRadiance+=mix(vec3(.12,.45,1.),vec3(1.,.85,.6),step(${a},vW.y)*step(vW.y,${b}))*uLamp*(vW.y>${a}&&vW.y<${b}?.9:.35);` })); m.position.set(x, g, -y); root.add(m); }
  set lamp([l, c]) { for (const m of [this.S, this.cars, this.lamps, this.O]) m.lamp = l; light.uLmK.value = l * 1.1; this.B.lamp = c * 1.1; }
  hit(x, y, z, r) { return this.B.hit(x, y, z, r + .2) || this.O.hit(x, y, z, r * .5); }
  update(dt, hour, camera) { this.S.update(dt, camera); this.cars.share = flow(hour); this.cars.update(dt, camera); this.B.update(camera); this.lamps.update(camera); this.O.update(camera); }
}
