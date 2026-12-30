import * as THREE from 'three';
import { Streets, Lamps } from '../../../../shared/street.js';
import { Cars, traffic, flow } from '../../../../shared/cars.js';
import { Buildings } from '../../../../shared/buildings.js';
import { Trees, wood } from '../../../../shared/trees.js';
import { Props, furnish } from '../../../../shared/props.js';
import { rng } from '../../../../shared/noise.js';
import { std, plain, road, leaf, light, U } from './look.js';
import { C, MAIN, BUS, TAXI, ROADS, DROP, hill, land, onRoad, inPoly, inYard, nav, W } from './geo.js';
import { greenAt } from './ground.js';
// 둘레의 시가지: 길, 차, 건물, 나무, 거리의 물건. 길과 건물의 자리는 OpenStreetMap
const R = rng(23), PI = Math.PI, bed = (x, z) => land(x, z) - DROP;
const PLAZA = [[60, -75], [135, -75], [135, 0], [146, 175], [146, 262], [60, 262]], inPlaza = (x, y) => inPoly(PLAZA, x, y);
export class City {
  constructor(scene, sun) {
    const root = this.root = new THREE.Group(); scene.add(root);
    const S = this.S = new Streets(root, road, MAIN, { ground: bed, light, lamps: { kind: 'road', step: 33 }, haze: 6200 }), S2 = this.S2 = new Streets(root, road, [...BUS, ...TAXI], { ground: bed, light, lamps: false, signals: false, haze: 6200 }); for (const s of [S, S2]) { s.road.material.name = 'Road'; s.walkway.material.name = 'Walk'; }
    const gy = (x, z) => bed(x, z) + .03, MIX = { sedan: 6, hatch: 1.6, suv: 5, taxi: 2.4, van: 1.2, minitruck: 1, truck: .2, bus: 1.0, coach: .3, bike: .8 };
    this.cars = new Cars(root, std, traffic(S.roads, { gap: 40, mix: MIX }), { ground: gy, sun, haze: 6200 });
    // 버스환승센터: 정류장마다 14초쯤 섰다가 떠난다
    const t0 = this, stops = (r, ys) => { const c = [0]; r.path.forEach((p, i) => i && c.push(c[i - 1] + Math.hypot(p[0] - r.path[i - 1][0], p[2] - r.path[i - 1][2]))); return ys.map((y, k) => { let s = 0; for (let i = 1; i < r.path.length; i++) { const a = -r.path[i - 1][2], b = -r.path[i][2]; if ((y - a) * (y - b) <= 0) s = c[i - 1] + (c[i] - c[i - 1]) * (y - a) / (b - a || 1); } return { s, red: () => (t0.clock * .05 + k * .37) % 1 < .62 }; }); }; this.clock = 0;
    for (const r of BUS) r.stops = stops(r, r.id === 'busS' ? [116, 68, 20] : [20, 68, 116]); for (const r of TAXI) r.stops = stops(r, [66]);
    this.bus = new Cars(root, std, [...traffic(BUS, { gap: 26, mix: { bus: 1 }, seed: 3 }), ...traffic(TAXI, { gap: 15, mix: { taxi: 6, sedan: 2, suv: 1 }, seed: 8 })], { ground: gy, sun, haze: 6200 });
    // 건물
    const L = []; for (const [id, h, t, p] of C.b) { const poly = []; let cx = 0, cy = 0; for (let i = 0; i < p.length; i += 2) { poly.push([p[i] / 10, -p[i + 1] / 10]); cx += p[i] / 10; cy += p[i + 1] / 10; } cx /= poly.length; cy /= poly.length; if (inYard(cx, cy) || poly.some(([x, z]) => onRoad(x, -z, .5))) { let bad = 0; for (const [x, z] of poly) { if (onRoad(x, -z, -1.5)) bad++; } if (inYard(cx, cy) || bad > poly.length * .34 || onRoad(cx, cy)) continue; } const y = Math.min(...poly.map(q => hill(q[0], -q[1]))) - .3, H = h / 10; L.push({ poly, y, h: H + .3, q: R(), ...(t === 1 && H > 24 ? { kind: 'apt' } : t === 3 ? { kind: 'mall', shop: false } : H > 62 ? { kind: R() < .6 ? 'glass' : 'office' } : {}) }); }
    this.B = new Buildings(root, std, L, { roads: S.roads, near: 60, haze: 6200, seed: 8 });
    // 거리의 물건
    const PR = [...furnish(S, { seed: 6, bus: 320, keep: (x, z) => !inPlaza(x, -z) })], put = (kind, x, y, face, e = {}) => PR.push({ kind, at: W(x, y), face, ...e });
    for (let y = -30; y < 168; y += 1.9) { const x = y < 60 ? 116.4 : y < 105 ? 116.4 + (y - 60) / 15 : 119.6 + (y - 105) * .245; if (y > -6) put('bollard', x, y, 0); }
    for (const y of [102, 110, 118, 144, 152, 160]) put('pot', 96.8, y, 0, { k: 1.15 }); for (const [x, y] of [[91, 96], [91, 101], [86, 109], [86, 153], [91, 161], [91, 166], [84, 176], [84, 192]]) put('pot', x, y, 0); for (const y of [92, 122, 140, 170]) put('bin', 107.2, y, 0); put('guide', 104, 70, -.4); put('guide', 100, 196, .3); put('rack', 92, 205, 0); for (let i = 0; i < 5; i++) put('bike', 91.4 + i * .5, 206.2, PI / 2); put('parasol', 88, 62, 0); put('parasol', 92.5, 65, 1); put('parasol', 87.2, 67.5, 2); put('stop', 163, 150, 0); for (let y = 6; y < 142; y += 12) { put('fence', 188.9, y, 0); put('fence', 188.9, y + 2, 0); }
    this.O = new Props(root, std, PR, { ground: (x, z) => inPlaza(x, -z) || x > 158 && x < 204 && z < 6 && z > -150 ? .01 : bed(x, z) + .17 });
    this.lamps = new Lamps(root, std, [...[8, 36, 78, 100, 124, 148, 172, 200, 226].map(y => ({ kind: 'park', at: W(y > 100 ? 112 : 108, y), face: PI })), ...[-24, -2].map(y => ({ kind: 'park', at: W(118, y - 20), face: PI })), ...[12, 50, 88, 126].map(y => ({ kind: 'twin', at: W(181.6, y + 6), face: 0 })), ...[100, 112, 150, 162].map(y => ({ kind: 'bollard', at: W(97, y + 3), face: 0 }))], { ground: (x, z) => .01, light, pool: .22, haze: 6200 });
    // 나무: 가로수, 광장과 환승센터의 소나무, 서울로의 화분, 남산 숲
    const T = []; for (const q of S.spots({ step: 12, from: .9 })) { const [x, , z] = q.at, y = -z; if (Math.hypot(x - 100, y) > 900 || this.O.hit(x, hill(x, y) + 1, z, 1.4) || this.B.hit(x, hill(x, y) + 5, z, 2.2) || inPlaza(x, y) || inYard(x, y) || nav.deck.some(d => Math.hypot(d[0] - x, d[1] - y) < 9 && d[2] - hill(x, y) < 11) || onRoad(x, y, .2) || x > 63 && x < 104 && y < 0 && y > -120) continue; T.push({ kind: R() < .62 ? 'ginkgo' : 'zelkova', at: [x, hill(x, y), z], h: 6.6 + 2.8 * R(), turn: R() * 6 }); }
    for (const [x, y] of [[183, 14], [181, 28], [183.4, 44], [181, 58], [183, 76], [181.4, 92], [183, 108], [181.6, 122], [182.6, 136]]) T.push({ kind: 'pine', at: W(x, y, .02), h: 6.4 + 2.4 * R(), turn: R() * 6 }); for (const [x, y, k, h] of [[112.5, 14, 'pine', 7.5], [113, 78, 'zelkova', 7], [117, 100, 'zelkova', 7.5], [124, 158, 'zelkova', 7.2], [127, 168, 'zelkova', 7.6], [130, 176, 'pine', 8], [134, 220, 'pine', 7.4], [120, 232, 'zelkova', 7.8], [104, 244, 'zelkova', 7], [72.5, 220, 'zelkova', 6.6]]) T.push({ kind: k, at: W(x, y), h, turn: R() * 6 });
    for (let y = 48; y < 142; y += 9) T.push({ kind: 'zelkova', at: W(222.5, y), h: 7 + 1.5 * R(), turn: R() * 6 });
    for (let i = 0; i < 46; i++) { const f = i / 45, x = 246 + f * 170, y = 204 + (x - 283 > 0 ? (x - 283) * .405 : 0) + (R() - .5) * 5; if (x > 238) T.push({ kind: R() < .7 ? 'shrub' : 'azalea', at: [x, hill(x, y) + .1, -y], h: .8 + .5 * R() }); }
    nav.pots.forEach(([x, y, z, r], i) => { const big = r > 1.5, k = i % 7; if (r > 1 && k < 4) { T.push({ kind: ['maple', 'cherry', 'ginkgo', 'pine', 'zelkova', 'fir'][Math.floor(R() * 6)], at: [x, z, -y], h: (big ? 3.4 : 2.5) + 1.3 * R(), turn: R() * 6 }); if (big) for (let j = 0; j < 3; j++) { const a = j * 2.1 + i; T.push({ kind: R() < .6 ? 'shrub' : 'azalea', at: [x + Math.cos(a) * r * .6, z, -y + Math.sin(a) * r * .6], h: .5 + .35 * R() }); } } else for (let j = 0; j < (big ? 4 : r > 1 ? 3 : 2); j++) { const a = j * (big ? 1.6 : 2.4) + i; T.push({ kind: R() < .62 ? 'shrub' : 'azalea', at: [x + Math.cos(a) * r * .45, z - .04, -y + Math.sin(a) * r * .45], h: .55 + .5 * R(), turn: a }); } });
    const near = (x, z) => { const y = -z, [w] = greenAt(x, y); return w > .5 && !onRoad(x, y, 4) && !this.B.hit(x, hill(x, y) + 3, z, 3) ? .9 : 0; };
    T.push(...wood({ area: [300, -300, 1050, 900], step: 11, mix: { oak: 5, pine: 3, maple: 1, cherry: .6 }, keep: near }), ...wood({ area: [1050, -500, 1700, 1000], step: 17, mix: { oak: 5, pine: 3 }, h: 1.35, keep: near, seed: 7 }), ...wood({ area: [-900, -300, -200, 1000], step: 13, mix: { oak: 4, pine: 3, zelkova: 1 }, keep: near, seed: 9 }));
    // 골목과 건물 사이의 나무
    for (let i = 0; i < 5200 && T.length < 6000; i++) { const x = -640 + 1330 * R(), y = -760 + 1500 * R(), z = -y, [w, g, a] = greenAt(x, y); if (w > .3 || a > .1 || g < .3 && R() < .45 || inPlaza(x, y) || inYard(x, y) || x > 52 && x < 236 && y > -330 && y < 262 || Math.abs(x) < 80 && y > -1040 && y < 540 || onRoad(x, y, 3) || nav.deck.some(d => Math.hypot(d[0] - x, d[1] - y) < 12) || this.B.hit(x, hill(x, y) + 3, z, 3.4)) continue; T.push({ kind: ['zelkova', 'ginkgo', 'zelkova', 'pine', 'cherry', 'oak'][Math.floor(R() * 6)], at: [x, hill(x, y), z], h: 6 + 4.5 * R(), turn: R() * 6 }); }
    this.pots = T.length; T.forEach(t => { if (t.at[1] === undefined || t.at[1] === 0 || Number.isNaN(t.at[1])) t.at[1] = land(t.at[0], t.at[2]); }); this.trees = new Trees(root, leaf, T, { sun, season: '봄', far: 900, detail: .6 });
    this.tower(root); this.screen(root);
  }
  // 남산서울타워: 먼 모습만
  tower(root) { const x = 1546, y = -388, g = hill(x, y) - 2, P = [[9, 0], [9, 12], [6.2, 14], [5.4, 95], [5.4, 100], [13, 104], [14.6, 110], [14.6, 120], [12, 126], [8, 129], [4.2, 136], [3.0, 137], [2.6, 165], [1.5, 166], [1.1, 208], [.5, 209], [.35, 237], [0, 237]].map(p => new THREE.Vector2(...p)), m = new THREE.Mesh(new THREE.LatheGeometry(P, 20), plain({ roughness: .8, color: 0xc9c6bf }, { albedo: 'diffuseColor.rgb*=vW.y>330.&&vW.y<352.?.45:1.; if(vW.y>390.) diffuseColor.rgb=mix(vec3(.7,.12,.06),vec3(.8),step(.5,fract(vW.y/24.)));', emit: 'totalEmissiveRadiance+=mix(vec3(.12,.45,1.),vec3(1.,.85,.6),step(330.,vW.y)*step(vW.y,352.))*uLamp*(vW.y>330.&&vW.y<352.?.9:.35);' })); m.position.set(x, g, -y); root.add(m); }
  // 서울스퀘어 서쪽 벽의 영상: 창틀에 단 작은 등이 점으로 보인다
  screen(root) {
    const w = 96, h = 73, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying vec2 vP; varying vec3 vWp; void main(){ vP=uv*vec2(96.,73.); vec4 p=modelMatrix*vec4(position,1.); vWp=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec2 vP; varying vec3 vWp; uniform sampler2D uN; uniform float uT,uLamp,uShow,uShowA,uMixS; uniform vec3 uTw;
      float hh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } vec3 hue(float h){ vec3 c=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return mix(vec3(1.),c*c,.86); }
      float bx(vec2 p, vec2 c, vec2 r){ vec2 q=abs(p-c)-r; return step(max(q.x,q.y),0.); }
      vec3 wave(vec2 p){ float a=texture2D(uN,p*.006+vec2(uT*.006,0.)).r, f=p.y*.055+a*3.2-uT*.10; float k=abs(fract(f)-.5)*2.; return hue(.55+.22*sin(f*.9)+a*.25)*(.12+pow(1.-k,2.6)*1.1); }
      vec3 train(vec2 p){ vec3 c=mix(vec3(.02,.03,.12),vec3(.16,.05,.16),p.y/73.); c+=vec3(1.,.95,.8)*step(.985,hh(floor(p/1.5)))*step(48.,p.y)*(.5+.5*sin(uT*2.+hh(floor(p/1.5))*60.)); float hill=30.+7.*sin(p.x*.06+uT*.05)+3.*sin(p.x*.17+uT*.09); c=mix(c,vec3(.02,.16,.12),step(p.y,hill)); vec2 q=vec2(mod(p.x-uT*9.,210.)-20.,p.y-24.)*vec2(.72,.62);
        float L=120., nose=smoothstep(0.,16.,L-q.x), top=9.*sqrt(max(nose,.0))+1.; float body=step(0.,q.x)*step(q.x,L)*step(0.,q.y)*step(q.y,top); c=mix(c,vec3(.85,.9,1.),body); c=mix(c,vec3(.08,.25,1.),body*step(q.y,2.6)); float wn=step(4.6,q.y)*step(q.y,7.2)*step(.28,fract(q.x/6.))*step(q.x,L-14.); c=mix(c,vec3(1.,.70,.25)*1.1,body*wn); c+=vec3(1.,.8,.4)*exp(-abs(q.y-3.)*.5)*step(L,q.x)*exp(-(q.x-L)*.06)*.8; c=mix(c,vec3(.45,.40,.35),step(21.5,p.y)*step(p.y,24.)); return c; }
      vec3 flower(vec2 p){ vec3 c=vec3(.015,.02,.05); for(int i=0;i<7;i++){ float fi=float(i), t=uT*.05+fi*.37, k=fract(t), sd=floor(t)+fi*7.; vec2 o=vec2(hh(vec2(sd,1.))*96.,12.+hh(vec2(sd,2.))*52.), q=p-o; float r=length(q)/(4.+15.*sqrt(k)), a=atan(q.y,q.x)+k*1.2, n=5.+floor(hh(vec2(sd,3.))*4.), pet=.62+.38*abs(cos(a*n*.5)); float e=smoothstep(pet,pet-.12,r)*smoothstep(1.,.65,k); c+=hue(hh(vec2(sd,4.)))*e*(.35+.65*r)*1.1+vec3(1.,.8,.3)*smoothstep(.24,.16,r)*smoothstep(1.,.65,k); } return c; }
      vec3 city(vec2 p){ vec2 q=vec2(p.x/6.,p.y), id=vec2(floor(q.x),0.); float h=14.+44.*hh(id)*(.8+.2*sin(uT*.3+id.x)), on=step(p.y,h); vec2 g=vec2(p.x/1.5,p.y/3.6); float w=step(.45,hh(floor(g)+floor(uT*.35+hh(floor(g))*9.)))*on; float dot_=smoothstep(3.2,1.4,length(p-vec2(mod(uT*7.,120.)-12.,60.+3.*sin(uT*.4)))); return vec3(.02,.03,.09)+hue(.08+hh(id)*.18)*w*.95+uTw*on*.10+vec3(1.,.95,.7)*dot_; }
      vec3 one(float k, vec2 p){ return k<.5?vec3(0.):k<1.5?wave(p):k<2.5?train(p):k<3.5?flower(p):city(p); }
      void main(){ vec2 cell=vec2(1.5,1.79), p=(floor(vP/cell)+.5)*cell, f=fract(vP/cell)-.5; vec3 c=one(uShow,p); if(uMixS<.999) c=mix(one(uShowA,p),c,uMixS); float d=length(vWp-cameraPosition), px=max(fwidth(vP.x)/cell.x,fwidth(vP.y)/cell.y), dt=smoothstep(.46,.20,length(f)); float m=mix(dt*1.9,.62,smoothstep(.12,.45,px)); gl_FragColor=vec4(c*m*uLamp*1.15*exp(-d*.0004),1.); }` });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.rotation.y = -PI / 2 - .0111; o.position.set(228.3, 13.6 + h / 2 + 1, -88.6); o.renderOrder = 6; root.add(o); this.wall = o;
  }
  set lamp([l, c]) { for (const m of [this.S, this.S2, this.cars, this.bus, this.lamps, this.O]) m.lamp = l; light.uLmK.value = l * 1.15; this.B.lamp = c * 1.1; this.wall.visible = l > .02; }
  hit(x, y, z, r) { return this.B.hit(x, y, z, r + .2) || this.O.hit(x, y, z, r * .5); }
  update(dt, hour, camera) { this.clock += dt; this.S.update(dt, camera); this.cars.share = flow(hour); this.cars.update(dt, camera); this.bus.share = Math.min(1, flow(hour) + .2); this.bus.update(dt, camera); this.B.update(camera); this.lamps.update(camera); this.O.update(camera); }
}
