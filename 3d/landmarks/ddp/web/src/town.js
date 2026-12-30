import * as THREE from 'three';
import { Streets, Lamps, lightField, lit } from '../../../../shared/street.js';
import { Cars, traffic } from '../../../../shared/cars.js';
import { Buildings } from '../../../../shared/buildings.js';
import { Trees } from '../../../../shared/trees.js';
import { People, crowd } from '../../../../shared/people.js';
import { Animals, around } from '../../../../shared/animals.js';
import { Props, furnish } from '../../../../shared/props.js';
import { rng } from '../../../../shared/noise.js';
import { giveWay } from '../../../../shared/character/index.js';
import { G, D, inside, edgeD, landY } from './site.js';
import { std } from './look.js';
import { BLOCKS } from './city.js';
// 둘레의 거리와 건물, 차, 나무, 사람. 모두 공용 모듈로 만든다. 길의 선은 OSM에서 왔고, 갈라진 찻길은 가운데 선 하나로 합쳤다. (x 동쪽, y 북쪽)
export const light = lightField(), L = lit(std, light), warm = k => (o, p) => L(o, { ...p, emit: `${p?.emit ?? ''} totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.60)*uLamp*${k};` });   // warm: 밤에 광장 바닥과 외피에서 되비치는 빛
// 가로등 밑: 짙은 아스팔트에도 빛이 고이고 밝은 보도는 하얗게 타지 않게, 빛을 받는 정도의 차이를 줄인다(lit()을 거친 재질에서만 쓴다)
export const POOL = '{ vec2 pq=(vW.xz-uLmB.xy)/uLmB.zw; float pu=smoothstep(.5,.9,vN0.y); totalEmissiveRadiance+=vec3(1.,.74,.46)*uCity*.016*pu; if(uLmK>0.&&pq.x>0.&&pq.y>0.&&pq.x<1.&&pq.y<1.){ vec3 pl=texture2D(uLmT,pq).rgb*uLmK*pu; totalEmissiveRadiance+=pl*(vec3(.075,.060,.042)-diffuseColor.rgb*.74); } }';
const laid = (o, p) => L(o, { ...p, emit: `${p?.emit ?? ''} ${POOL}` });
const Y = -.15, road = (line, o) => ({ path: line.map(([x, y]) => [x, Y, -y]), lw: 3, ...o });
export const ROADS = [
  // 장충단로: 을지로 네거리를 지나 청계천을 건너 종로까지. 오른쪽이 DDP
  road([[-340.8,-703],[-337.6,-688],[-331.1,-669],[-313.3,-620],[-286.9,-552.5],[-271.6,-511.1],[-244.9,-427],[-214.3,-318.9],[-193.4,-224.8],[-177.4,-162.7],[-171.5,-143.5],[-146.9,-75.6],[-126.5,-27.6],[-112.3,1.2],[-98.6,25.7],[-64,84.5],[-16.1,163.4],[7.7,209.8],[12.4,220.8],[16.2,232.2],[18.7,243.9],[20.1,255.9],[20.7,267.9],[20.5,283.9],[17.8,328],[13.2,375.9],[11.1,391.8],[7.7,407.5],[2.6,422.6],[-23.7,476.8],[-38,511]], { lanes: 4, two: true, off: .4, walk: [4.5, 3.4], speed: 11, bus: true, cross: [921] }),
  // 을지로와 마른내로 쪽
  road([[-611,16.8],[-590.9,16.3],[-567.1,12.4],[-468.4,-7.7],[-417.3,-19.1],[-322.5,-38.3],[-165.2,-73.2],[-122.9,-86.4],[-92.6,-97.3],[71.8,-163.6],[112.7,-180.9],[145.4,-195.9],[156.9,-198.3],[181,-200]], { lanes: 3, two: true, off: .8, walk: [4, 4], speed: 11 }),
  road([[-516.7,-360.2],[-361.8,-317.8],[-253.8,-286.8],[-210.4,-278.7],[-170.7,-272.4],[-84,-255.7],[-17.2,-241.8],[18.4,-235.7],[41.5,-229.2],[80.9,-221.5],[143.6,-207.5],[171.1,-202],[187,-200],[243.2,-198.7],[259.2,-197.5],[350.7,-185.5],[422.1,-174.4],[593,-149.8]], { lanes: 2, two: true, off: 0, lw: 3.2, walk: [3.5, 3.5], speed: 10 }),
  // DDP 동쪽과 북쪽의 좁은 길
  road([[27.6,-152.6],[35.1,-133.8],[42.3,-119.4],[46.7,-112.7],[51.9,-106.5],[60.7,-98.3],[70.8,-91.9],[85.7,-85.8],[163.8,-65],[175.3,-61.4],[186.2,-56.3],[207.4,-44.5],[214,-40],[223.2,-32.1],[231.9,-23.8],[239.9,-14.7],[254,5],[265,26.5],[268,33.9],[270,41.6],[272.8,61.6],[273.9,77.7],[273.3,93.8],[270.7,105.5],[262.3,128.1],[258,143.7],[239.5,247.1],[237.2,267.1],[235.3,319.6]], { lanes: 1, two: true, off: 0, lw: 3.2, walk: [2, 2.6], speed: 8, cross: [277] }),
  road([[17,236],[40,224],[77,201],[95,191],[120,178],[150,165],[186,150],[222,139],[259,137],[295,139],[334,146],[375,149],[420,148],[470,147]], { lanes: 1, two: true, off: 0, lw: 3.2, walk: [2.4, 1.6], speed: 8 }),
  road([[-57,95.6],[-79,102],[-161,129],[-205,140],[-365,180],[-430,20]], { lanes: 1, two: true, off: 0, lw: 3.2, walk: [2, 2], speed: 8 }),
  // 청계천의 양쪽 길(한쪽으로만 다닌다), 종로
  road([[561,368.3],[536.9,367.2],[404.3,365.8],[259.6,362.4],[46.6,360.6],[14.5,361.7],[-25.6,359.5],[-153.9,349.6],[-246.1,343.1],[-491.2,342.2],[-591.7,343.4],[-636,342.5],[-660,340]], { lanes: 2, two: false, walk: [2.2, 3], speed: 10 }),
  road([[-613,307.6],[-592.8,308.3],[-435.8,308.2],[-254.7,311.4],[-9.5,324.7],[34.8,323.7],[58.9,323.8],[236,319.7],[562,323.6]], { lanes: 2, two: false, walk: [2.2, 3], speed: 10 }),
  road([[541,694],[330,610],[120,545],[-10,517],[-38,511],[-222,498],[-492,489],[-664,486]], { lanes: 3, two: true, off: .8, walk: [4, 4], speed: 11 })
];
export const near = (x, y, m = 1e9) => { for (const r of ROADS) for (let i = 1; i < r.path.length; i++) { const a = r.path[i - 1], b = r.path[i], ex = b[0] - a[0], ey = a[2] - b[2], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y + a[2]) * ey) / (ex * ex + ey * ey))); m = Math.min(m, Math.hypot(x - a[0] - ex * t, y + a[2] - ey * t) - (r.off ?? 0) - r.lanes * r.lw * (r.two ? 1 : .5) - .4); } return m; };     // 가장 가까운 찻길 가장자리까지
const terrace = x => { const t = Math.min(1, Math.max(0, (x + 12) / 116)); return 13.4 - 7.6 * t * t * (3 - 2 * t) + .17; };   // 잔디언덕 위
export const groundY = (x, z) => { const y = -z; return inside(G.site, x, y) ? landY(x, y) : near(x, y) < 0 ? -.12 : .03; };

export class Town {
  constructor(scene, sun) {
    const r = rng(23); this.root = new THREE.Group(); scene.add(this.root); const root = this.root;
    this.streets = new Streets(root, laid, ROADS, { light, haze: 4500, lamps: { kind: 'road', step: 34 } }); this.streets.road.material.name = 'Road'; this.streets.walkway.material.name = 'Walk'; this.cars = new Cars(root, L, traffic(ROADS, { gap: 46, mix: { sedan: 5, hatch: 2, suv: 4, taxi: 2, van: 1, minitruck: 1, bus: 1.4, truck: .3, bike: .8 } }), { sun });
    this.buildings = new Buildings(root, L, BLOCKS, { roads: ROADS, seed: 5, haze: 4500 }); this.apron();
    // 거리의 물건: 보도에 늘어놓은 것과 광장의 안내판, 벤치, 자전거
    const S = this.streets, out = (x, y) => !inside(G.site, x, y) || edgeD(G.site, x, y) < 4, P = [], put = (kind, x, y, face, z = landY(x, y), o = {}) => P.push({ kind, at: [x, z, -y], face, ...o }), W = this.wall = G.plaza;
    put('guide', -38.5, -9.5, 2.9, -8); put('guide', -46, -47, 1.2, 0); put('guide', 62, 66, 2.6, 0); [[-40.5, -1.5, 2.6], [-37.2, 4.4, 2.6], [-60.5, -27.6, -1.9], [-66.6, -27.2, -1.5], [-41.6, 14.6, -1.1]].forEach(([x, y, a]) => put('seat', x, y, a, -8)); [[-33, 1.5], [-46.8, -21.5], [-30.6, 30.5]].forEach(([x, y]) => put('bin', x, y, 2.8, -8)); [[-20.6, 44], [-22.8, 40.2], [-25, 36.4]].forEach(([x, y]) => put('seat', x, y, 2.6, -8));
    for (let i = 0; i < 7; i++) put('bollard', -86 + i * 1.9 * .53, -34 + i * 1.9 * .85, .55, 0); for (let i = 0; i < 6; i++) put('bike', 71 + i * .02, 34 + i * .62, .1, 0); put('rack', 71, 35.6, .1, 0); [[66.5, 88], [66.8, 104], [66.4, 120]].forEach(([x, y]) => put('bench', x, y, 0, 0)); [[150, 25, 1.4], [141, 28, 1.6]].forEach(([x, y, a]) => put('bench', x, y, a, 0));
    this.props = new Props(root, warm('.12'), [...furnish(S), ...P]);
    // 나무: 공원의 나무는 ddp.py와 같은 자리, 가로수는 보도의 빈 자리
    const KIND = ['zelkova', 'pine', 'cherry'], T = G.trees.map(([x, y, z, s, k]) => ({ kind: k === 0 && r() < .35 ? 'oak' : KIND[k], at: [x, z - .06, -y], h: [9.5, 8.6, 6.5][k] * s * (.9 + r() * .25) })), free = q => !this.props.hit(q.at[0], 1, q.at[2], 2) && Math.hypot(q.at[0], q.at[2]) < 560;
    for (const q of S.spots({ step: 10, from: 1.0, gap: 13 }).filter(free)) T.push({ kind: near(q.at[0], -q.at[2]) < 3 && q.at[0] < -20 ? 'ginkgo' : 'zelkova', at: q.at, h: 6.4 + r() * 2.2 }); this.trees = new Trees(root, warm('.17'), T, { sun, season: '여름' });
    this.lampsPark = new Lamps(root, L, [[69.5, 96], [69.8, 74], [70.5, 50], [72.5, 118], [71, 140], [143, 34], [128, 29], [112, 35], [153, 60], [152, 86], [-66, 34], [-50, 59], [-36, 88], [-22, 112], [-10, 134]].map(([x, y]) => ({ kind: 'park', at: [x, landY(x, y), -y], face: 0 })), {});
    this.crowd(r); this.pets();
  }
  // DDP 터의 둘레와 보도 사이의 틈을 메우는 바닥
  apron() {
    const S = G.site, n = S.length, p = [], id = []; for (let i = 0; i < n; i++) { const a = S[(i + n - 1) % n], b = S[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, [x, y] = S[i]; let d = 0; while (d < 9 && near(x + nx * (d + .5), y + ny * (d + .5)) > .4) d += .5; for (const [k, h] of [[-.3, -.008], [d, -.008], [d, -.17]]) p.push(x + nx * k, h, -(y + ny * k)); }
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = (i + 1) % n * 3 + k; id.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals();
    const m = new THREE.Mesh(g, laid({ roughness: .85, side: THREE.DoubleSide }, { albedo: 'float a0=texture2D(uN,vW.xz*.05).r; vec2 aq=rot(.55)*vW.xz/vec2(1.2,.6); float ap=length(fwidth(aq)); aq.x+=.5*mod(floor(aq.y),2.); vec2 af=fract(aq); float aj=(1.-smoothstep(0.,.03+ap,min(min(af.x,1.-af.x)*2.,min(af.y,1.-af.y))))*smoothstep(.4,.1,ap); diffuseColor.rgb=vec3(.295,.288,.276)*(.84+.24*a0)*(1.-.55*aj);', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uLamp*.10;' })); m.receiveShadow = true; this.root.add(m);
  }
  crowd(r) {
    const mid = (A, B) => A.map((p, i) => [(p[0] + B[i][0]) / 2, (p[1] + B[i][1]) / 2]), deck = mid(...G.deck).map(p => [...p, 0]);
    // 다니는 길: [자리들, 옆으로 벌어지는 폭, 사람 수]. 높이가 1이면 잔디언덕 위
    const WAYS = [[[...deck, [-24, -34, 0], [-6, -30, 0], [30, -14, 0], [62, 8, 0], [72, 28, 0]], 3.2, 34], [[[-85, -52, -8], [-66, -36, -8], [-46, -12, -8], [-36, 6, -8], [-28, 26, -8], [-14, 46, -8]], 4.5, 40], [[[-88, -58, -8], [-74, -66, -8], [-58, -70, -8]], 3, 8], [G.ramp, 2.4, 14], [[[-44, -8, -8], [-37, -12.8, -8], [-31.8, -13.9, -8]], 1.2, 7],
      [[[-103, -24, 0], [-83, 8, 0], [-53, 56, 0], [-26, 106, 0], [-4, 144, 0], [18, 184, 0]], 3, 42], [[[-108, -70, 0], [-72, -88, 0], [-30, -106, 0], [12, -117, 0], [44, -104, 0], [66, -76, 0]], 2.4, 26], [[[67, 150, 0], [69, 100, 0], [68, 60, 0], [70, 28, 0], [66, -8, 0], [72, -28, 0]], 1.4, 18], [[[84, 38, 0], [110, 34, 0], [138, 26, 0]], 1.2, 10],
      [[[95, -36, 1], [70, -35, 1], [30, -39, 1], [-6, -43, 1], [-24, -47, 1]], 5, 20], [[[134, 90, 0], [136, 108, 0], [152, 124, 0]], 1.3, 8], [[[112, -48, 0], [150, -40, 0], [198, -24, 0], [204, 20, 0], [201, 60, 0]], 1.2, 12], [[[70, 176, 0], [64, 197, 0], [90, 180, 0]], 1, 4]];
    const fine = P => { const o = []; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n, h = a[2] + (b[2] - a[2]) * k / n; o.push([x, a[2] === 1 ? terrace(x) : a[2] || b[2] ? h : Math.max(0, landY(x, y)), -y]); } } return o; };
    const L0 = WAYS.flatMap(([P, w, n]) => { const path = fine(P); return Array.from({ length: n }, () => ({ path, off: (r() - .5) * 2 * w })); }), walks = this.streets.walks({ from: 2.3 }).filter(P => P.some(p => Math.hypot(p[0], p[2]) < 380)); for (const path of walks) for (let k = 0; k < Math.min(9, path.length * .8 + 1); k++) L0.push({ path, off: (r() - .5) * 1.4 });
    const who = crowd(L0.length, { man: 8, woman: 8, dress: 2, child: 1.4, traveler: 1.2 }, 31), P = L0.map((p, i) => ({ ...who[i], ...p }));
    // 서 있거나 앉은 사람
    const at = (kind, act, x, y, z, X, Y, o) => P.push({ kind, act, at: [x, z, -y], face: Math.atan2(Y - y, X - x), ...o }); at('woman', 'photo', -58, -8, -8, -52, -60); at('man', 'look', -56.6, -7.2, -8, -50, -60); at('man', 'talk', -43, 21, -8, -42, 22); at('woman', 'talk', -42, 22, -8, -43, 21); at('traveler', 'look', -80, -45, -8, -60, -50); at('woman', 'photo', 93, 178, landY(93, 178), 77, 172); at('man', 'look', 91.4, 180, landY(91.4, 180), 77, 172); at('dress', 'photo', 98.8, 138.4, Math.max(landY(98.8, 138.4), -5), 88, 146);
    for (const q of this.props.list ?? []) if ((q.kind === 'seat' || q.kind === 'bench') && Math.hypot(...q.at) < 130 && r() < .5) P.push({ kind: r() < .5 ? 'man' : 'woman', act: 'sit', seat: .43, at: q.at, face: q.face });
    this.people = new People(this.root, warm('.26'), P, { near: 24, far: 480, keep: 2.6, cast: false });
  }
  // 어울림광장의 비둘기 몇 마리와 산책하는 개
  pets() { const ok = (x, z) => inside(G.plaza, x, -z) && edgeD(G.plaza, x, -z) > 1.5 && !inside(G.bed, x, -z), w = this.people.list.filter(p => p.path && p.at[1] < -7); this.animals = new Animals(this.root, warm('.22'), [...around('pigeon', 11, [-52, -8, 27], 4, { keep: ok }), ...around('pigeon', 7, [-73, -8, 46], 3, { keep: ok }), { kind: 'dog', with: w[3], breed: 'small' }, { kind: 'dog', with: w[17], breed: 'jindo' }]); }
  set lamp([lamp, city]) { this.streets.lamp = this.cars.lamp = this.props.lamp = this.lampsPark.lamp = lamp; light.uLmK.value = lamp * 1.7; this.buildings.lamp = city * 1.45; }
  hit(p) { return this.buildings.hit(p.x, p.y, p.z, .6) || this.props.hit(p.x, p.y, p.z, .3) || this.trees.hit(p) || this.cars.hit(p); }
  // 그림자를 드리울 나무가 바뀌면 true. cat: 돌아다니는 고양이의 자리나 null. 사람은 앞에서 멈추고, 비둘기는 다가가면 날아간다
  update(dt, hour, camera, cat = null) { const rush = hour < 5 ? .12 : hour < 7 ? .5 : hour < 22 ? .9 : .5; this.streets.update(dt, camera); this.cars.share = rush; this.cars.update(dt, camera); this.buildings.update(camera); this.props.update(camera); this.lampsPark.update(camera); this.people.share = hour > 9 && hour < 22.5 ? 1 : hour > 7 || hour < .5 ? .5 : .1; this.people.update(dt, camera.position); giveWay(this.people.list, cat, 1.3, dt); this.animals.update(dt, camera.position, cat ? [...this.people.list, { at: [cat.x, cat.y, cat.z] }] : this.people.list); return this.trees.update(dt, camera); }
}
