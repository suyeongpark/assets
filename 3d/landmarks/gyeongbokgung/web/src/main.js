import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise, fbm, ridged, smooth } from '../../../../shared/noise.js';
import { S, setHour, phase, elevation } from './day.js';
import glb from '../../gyeongbokgung.glb?gz';
import farGlb from './data/far.glb?gz';
import cityRaw from './data/city.bin.gz?b64';
import { makeRenderer, orbit, makeComposer, warm, skipDark, fitWindow, skyLight, flight, glide, polarAbove, loadGlb, readPack } from '../../../../shared/stage.js';
import { q, btn, markView, toggle, colorChips, markColor, timeBar, showTime, ready, cutTo } from '../../../../shared/ui.js';
import { baseUniforms, follow, H21, haze, makePatch, skyMaterial, skyMesh, FACES } from '../../../../shared/shader.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { Style } from '../../../../shared/style.js';
import { Weather, RAINY } from '../../../../shared/weather.js';
import { Scenes } from '../../../../shared/style/scene.js';
import { SCENES } from './scenes.js';
import { Character } from '../../../../shared/character/index.js';
import { Mackerel } from '../../../../shared/hero/index.js';
import { Trees } from '../../../../shared/trees.js';
import { Batch } from '../../../../shared/batch.js';
import { ROOM, ROOM_EMIT, ROOM_OCC, roomOf } from './room.js';
import { HYANG, EYE, floorAt, blocked, addSolids, wet } from './walk.js';
import { buildCity, BOUND } from './city.js';
import { buildPeople } from './people.js';
import { buildGarden, EYEPOINT } from './garden.js';

// x 동쪽, -z 북쪽. 광화문 중심이 원점이고 궁궐 바닥이 0m.
const PI2 = Math.PI * 2, V3 = (...a) => new THREE.Vector3(...a);
const renderer = makeRenderer();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .5, 30000); camera.layers.enable(1); camera.layers.enable(2);   // 0번 층은 경회루 연못에 비치는 것, 1번은 비치지 않는 것, 2번은 경회루 밖에서 볼 때만 비치는 경회루, 3번은 향원지에 비치는 것(비친 모습을 그릴 때만 켠다)

// ── 야간 조명: 건물을 두른 네모난 등줄. [중심 x, z, 반폭 x, z, 등 높이, 비추는 위쪽 끝, 거리, 세기]
const RINGS = [
  [0, 0, 14.5, 5.7, 9.2, 13.6, 4.2, 1.5], [0, 0, 13.6, 4.6, 13.7, 22.5, 4.0, 1.3], [0, 0, 17.6, 9.2, .1, 9.1, 5.0, .60],
  [0, -114.8, 9.0, 4.9, 1.0, 8.2, 4.0, 1.0], [0, -114.8, 8.4, 4.2, 8.3, 14.6, 3.2, .9], [0, -201.5, 9.0, 4.9, 1.0, 8.2, 4.0, 1.0], [0, -201.5, 8.4, 4.2, 8.3, 14.6, 3.2, .9],
  [0, -291.5, 18.2, 13.4, 2.9, 12.0, 5.6, 1.5], [0, -291.5, 15.6, 10.8, 12.3, 24.5, 4.6, 1.35], [-93.7, -418, 18.6, 15.7, .4, 6.6, 6.0, 1.0], [-93.7, -418, 22.2, 19.2, .3, 22, 13.0, 2.1], [-93.7, -418, 9, 8, .8, 6.6, 6.0, .7],
  [0, -264.8, 47.2, 57.5, .2, 5.5, 3.6, .55], [0, -158, 47.2, 37, .2, 5.5, 3.2, .35], [0, -396, 17, 9.5, 1.3, 9.5, 4, .6], [0, -350, 10, 7, 1, 10, 4, .6], [-24, 50, 2.3, 2.0, -.7, 4, 2.6, 1.5], [24, 50, 2.3, 2.0, -.7, 4, 2.6, 1.5], [0, 31, 14.1, 24, .25, 2.4, 1.5, .55],
  [159.1, -623.9, 5.8, 5.8, 15.2, 40, 10, 1.7], [141, -677.2, 12.6, 7.8, 7.4, 22, 6, 1.3], [205.4, -656.3, 7, 8.2, 7.4, 26, 7, 1.3], [168.7, -648, 55.5, 66, .3, 7.2, 5, .8], [159.1, -622, 13.2, 14, 7.2, 14.9, 4.5, .7], [-11.4, -717.9, 3.4, 3.2, .4, 11, 5, 1.0]      // 국립민속박물관과 향원정
];
// ── 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
const U = { ...baseUniforms(S), uTw: { value: V3(1, .58, .18) }, uMask: { value: null }, uGreen: { value: null },
  uRA: { value: RINGS.map(r => new THREE.Vector4(...r.slice(0, 4))) }, uRB: { value: RINGS.map(r => new THREE.Vector4(...r.slice(4))) } };
const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw; uniform float uNight,uLamp,uCity,uT;
${H21}${haze('7600.', '1.25')}`;
const RINGF = `uniform vec4 uRA[${RINGS.length}],uRB[${RINGS.length}];
float upl(vec3 w, vec3 n){ float s=0.; if(uLamp<.002) return s; for(int i=0;i<${RINGS.length};i++){ vec4 A=uRA[i],B=uRB[i]; vec2 p=w.xz-A.xy, q=clamp(p,-A.zw,A.zw), d=A.zw-abs(p); if(max(abs(p.x)-A.z,abs(p.y)-A.w)>22.||w.y>B.y||w.y<B.x-2.5) continue;
  float ins=1.; if(d.x>0.&&d.y>0.){ ins=1.-smoothstep(3.,6.5,min(d.x,d.y)); if(d.x<d.y) q.x=sign(p.x)*A.z; else q.y=sign(p.y)*A.w; } vec3 L=vec3(q.x-p.x,B.x-w.y,q.y-p.y); float r=length(L)+.05, k=q.x+q.y;
  s+=ins*B.w*max(dot(n,L/r)*.92+.08,0.)/(1.+pow(r/B.z,1.7))*(.82+.18*cos(k*2.1))*smoothstep(B.y,B.y-.6,w.y)*smoothstep(B.x-2.5,B.x-.3,w.y); } return s; }
`;
const patch = makePatch({ uniforms: U, head: HEAD, vhead: 'uniform float uT;', at: { albedo: 'map_fragment' } }), std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
// 무늬가 없는 재질. 밤에 내는 빛 c만 다르고 셰이더는 하나를 나눠 쓴다
const plain = (o, c = [0, 0, 0]) => { const m = std(o, { pars: 'uniform vec3 uShine;\n', emit: 'totalEmissiveRadiance+=uShine*uLamp;' }), was = m.onBeforeCompile, v = { value: V3(...c) }; m.onBeforeCompile = s => { was(s); s.uniforms.uShine = v; }; return m; };

// ── 하늘: 노을, 해, 달, 별, 흐르는 구름
const skyMat = skyMaterial(U, HEAD, { clouds: ['.50', '.80'], moon: '.55,.42,-.62' });
const sky = skyMesh(skyMat, 1000);   // 가려지지 않은 곳에만 그린다
  scene.add(sky); const envLight = skyLight(renderer, scene, sky);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .12; scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.55, .5, -.3); scene.add(moon); for (const l of [sky, sun, moon]) l.layers.enable(3); let shadowH = -9, shadowR = 0; const shadowC = V3(1e9, 0, 0);

// ── 땅: 궁궐 둘레의 평지와 도시, 북악산(342m), 인왕산(338m), 그 뒤 북한산, 남쪽의 남산
// 궁궐 담 안쪽은 glb 의 땅이 덮는다. 그 자리를 그림으로 만들어 지형에서 도려낸다
const LAWN = [[-216,-8],[218,-8],[218,74],[217,104],[214,233],[212,248],[212,263],[213,353],[212,407],[204,407],[203,428],[213,429],[213,461],[233,462],[257,580],[254,706],[245,755],[226,791],[182,828],[15,851],[-47,859],[-71,857],[-99,853],[-144,842],[-160,838],[-240,816],[-274,806],[-289,800],[-289,775],[-304,764],[-304,745],[-297,660],[-289,560],[-276,421],[-261,312],[-259,296],[-249,226],[-234,142],[-217,46]];
const KERB = [[-222,-20],[-130,-19.5],[-106,-22.5],[-88,-28],[-71,-36.5],[-60,-43.5],[-49,-50.5],[-39,-56.5],[-29,-61.5],[-19,-65.5],[-9,-68],[0,-69],[13,-69],[26,-66.5],[34,-63],[41,-60],[52,-52],[68,-39],[76,-32],[97,-17.5],[121,-9.5],[150,-2],[183,6],[208,13]];      // 광화문 앞 인도의 찻길 쪽 가장자리
const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const mask = (() => { const c = document.createElement('canvas'); c.width = 2048; c.height = 3072; const g = c.getContext('2d'); g.fillStyle = '#fff'; const X = x => (x + 312) / 580 * 2048, Y = y => (1 - (y + 70) / 940) * 3072; g.beginPath(); LAWN.forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.fill(); g.beginPath(); [[-215.5, 0], ...KERB.map(([x, y]) => [Math.max(x, -215.5), y + .6]), [208, 20]].forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.fill(); const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; })(); U.uMask.value = mask;
// 봉우리: [x, z, 높이, 반지름 x, z, 뾰족한 정도]
const PK = [[-377, -1883, 305, 1050, 880, 1.45], [-1720, -932, 300, 900, 1350, 1.35], [-1330, -1720, 165, 900, 700, 1.3], [620, -2250, 135, 1700, 800, 1.2], [-313, -6300, 690, 3400, 2500, 1.25], [1500, -7700, 800, 4200, 2800, 1.3], [-3300, -7000, 430, 4000, 2600, 1.2], [2900, -800, 95, 1000, 1700, 1.2], [1122, 2713, 228, 1150, 850, 1.3], [5200, -5200, 430, 4600, 3000, 1.2]];
const mount = (x, z) => { let h = 0; for (const [a, b, H, u, v, p] of PK) { const X = x - a, Z = z - b, w = 1 + .22 * Math.sin(Math.atan2(Z, X) * 5 + a) + .10 * Math.sin(Math.atan2(Z, X) * 11 + b), d = Math.hypot(X / u, Z / v) / w; if (d < 1) h = Math.max(h, H * Math.pow(1 - d, p)); } if (h < .5) return 0; const s = smooth(0, 60, h), k = ridged(x * .0032 + 3, z * .0032 + 8, 5), q = fbm(x * .02, z * .02, 3); return (h + s * ((k - .45) * Math.min(150, h * .62) * (1 - smooth(.78, 1, h / 305) * .75) + (q - .5) * 16)) * smooth(0, 260, Math.max(-312 - x, x - 262, -862 - z, z - 8)); };
const flat = z => -.97 * smooth(8, 52, z), GY = (x, z) => { const m = mount(x, z); return m > 0 ? m + flat(z) - .03 : flat(z) - .03; };
const parts = [], R = rng(8), o = new THREE.Object3D(), far1 = m => { m.layers.set(1); scene.add(m); return m; };
{
  const strip = (xs, zs) => { const p = [], idx = [], n = zs.length; for (const x of xs) for (const z of zs) p.push(x, GY(x, z), z); for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const ax = (a, mid, step, far, k) => { const r = [a]; let v = a, s = step; const dir = Math.sign(far - a); while ((far - v) * dir > 0) { if (Math.abs(v - a) > mid) s *= k; v += s * dir; r.push(v); } return r; };
  const xs = [...ax(0, 2300, 24, -13000, 1.10).slice(1).reverse(), 0, ...ax(0, 1300, 34, 13000, 1.12).slice(1)], zs = [...ax(8, 2500, 22, -14000, 1.10).slice(1).reverse(), 8, 14, 20, 26, 32, 38, 44, 52, 62, ...ax(62, 200, 60, 13000, 1.12).slice(1)];
  const m = new THREE.Mesh(strip(xs, zs), std({ roughness: .95 }, { pars: 'uniform sampler2D uMask,uGreen;',
    albedo: `vec2 mk=vec2((vW.x+312.)/580.,(70.-vW.z)/940.); if(mk.x>0.&&mk.x<1.&&mk.y>0.&&mk.y<1.&&texture2D(uMask,mk).r>.5) discard;
      float n0=texture2D(uN,vW.xz*.004).r, n1=texture2D(uN,vW.xz*.03).g, n2=texture2D(uN,vec2(vW.x+vW.y*.6,vW.z-vW.y*.4)*.011).b, hill=smoothstep(2.,14.,vW.y), up=normalize(vN0).y;
            vec3 wood=mix(vec3(.018,.030,.011),vec3(.066,.080,.026),smoothstep(.3,.7,n1*.5+n2*.25+texture2D(uN,vec2(vW.x+vW.y,vW.z)*.09).r*.35)); float rock=smoothstep(.93,.74,up+(n2-.5)*.42)*smoothstep(50.,150.,vW.y); wood=mix(wood,vec3(.30,.27,.23)*(.6+.7*n1),rock*.72);
      vec3 town=mix(vec3(.10,.10,.098),vec3(.17,.165,.155),n0); 
      float near=smoothstep(170.,50.,distance(vW,cameraPosition)); vec2 bq=vW.xz/vec2(.9,.45); bq.x+=.5*mod(floor(bq.y),2.); vec2 tl=fract(bq); vec3 pc=vec3(.185,.178,.165)*(.78+.40*n0)*(.88+.24*mix(.5,h21(floor(bq)),near)); town=pc*mix(1.,step(.03,tl.x)*step(.06,tl.y)*.3+.7,near);      // 보도와 마당의 벽돌
      { vec2 gu=vec2((vW.x+816.)/1744.,(676.-vW.z)/1856.); float gr=max(abs(gu.x-.5),abs(gu.y-.5))<.5?texture2D(uGreen,gu).r:0.; gr=smoothstep(.25,.6,gr+(n1-.5)*.35); town=mix(town,mix(vec3(.048,.070,.022),vec3(.098,.100,.038),n1*.6+n0*.4),gr); }
      if(max(abs(vW.x-57.)-857.,abs(vW.z+250.)-910.)>0.) town=mix(town,vec3(.12,.12,.115)*(.7+.6*n1),.8);
      diffuseColor.rgb=mix(town,wood,hill);`,
    emit: `totalEmissiveRadiance+=vec3(1.,.62,.30)*uCity*(1.-hill)*.016*n1;
      if(vW.x<-600.&&vW.y>40.||vW.z<-1500.) totalEmissiveRadiance+=vec3(.5,.6,.9)*.002*uNight;` })); m.material.name = 'Land'; m.receiveShadow = true; m.renderOrder = 900; m.layers.enable(3); scene.add(m);
}
// ── 시가지: 상자마다 창문 격자를 셰이더로 그린다
{
  const list = [], put = (x, z, w, h, d, r, k) => list.push([x, GY(x, z), z, w, h, d, r, k ?? R()]);
  for (let i = 0; i < 42000; i++) {
    const r = 120 + Math.pow(R(), .8) * 6200, a = R() * PI2, x = r * Math.cos(a), z = r * Math.sin(a) - 100; if (x > BOUND[0] - 12 && x < BOUND[1] + 12 && z > BOUND[2] - 12 && z < BOUND[3] + 12 || mount(x, z) > 14) continue; if (z > BOUND[3] && z < 1500 && x > 30 && x < 95) continue;
    const south = smooth(-60, 420, z), d = noise(x * .0016 + 31, z * .0016 + 4); let h = 5 + R() * 6 + south * (6 - Math.log(R() * R() + 1e-5) * 6.5 * (.4 + 1.8 * d * d)) + (south > .5 && R() < .07 && d > .4 ? R() * 90 : 0), w = 9 + R() * 11 + south * R() * 14 + (h > 70 ? 10 : 0); if (z < 0) { h = Math.min(h, 13); w *= .8; if (r > 3500 && R() < .3) continue; }
    if (i < 9000 && list.some(b => Math.abs(b[0] - x) < (b[3] + w) * .5 && Math.abs(b[2] - z) < (b[5] + w) * .5)) continue;
    put(x, z, w, h, 8 + R() * 13, Math.round(noise(x * .0012, z * .0012 + 50) * 5) * .32);
  }
  const g = new THREE.BoxGeometry(1, 1, 1), at = new Float32Array(list.length * 4), m = new THREE.InstancedMesh(g, std({ roughness: .7 }, {
    ...FACES,
    albedo: `vec2 gu=vB.xy/vec2(3.6,3.4), gf=fract(gu); float wall=1.-step(.5,vB.z), cd=distance(vW,cameraPosition), fd=smoothstep(900.,2600.,cd); float win=step(.2,gf.x)*step(gf.x,.86)*step(.26,gf.y)*step(gf.y,.82)*wall;
      diffuseColor.rgb=mix(mix(vec3(.15,.13,.115),vec3(.38,.36,.33),fract(vR*13.7)),vec3(.05,.065,.08),mix(win*.75,wall*.26,fd));`,
    emit: `float amt=uCity*(.08+.38*pow(fract(vR*7.3),1.6)); float on=step(h21(floor(gu)+floor(vR*977.)),amt); totalEmissiveRadiance+=mix(vec3(1.,.60,.28),vec3(.78,.88,1.),step(.62,fract(vR*31.7)))*mix(win*on*1.1,wall*amt*.55*step(.62,h21(floor(gu/vec2(1.5,1.))+vR*91.)),fd)*mix(1.,.45,smoothstep(1800.,4200.,cd)); totalEmissiveRadiance+=vec3(1.,.5,.2)*uCity*.12*exp(-max(vB.y,0.)*.16)*wall;` }), list.length);
  list.forEach(([x, y, z, w, h, d, r, k], i) => { o.position.set(x, y + h / 2 - 3, z); o.rotation.set(0, r, 0); o.scale.set(w, h + 6, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); at.set([w, h + 6, d, k], i * 4); }); g.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 4)); m.frustumCulled = false; far1(m);
  // 남산 위의 N서울타워 (멀리 보이는 실루엣)
  const ty = GY(1122, 2713), lm = plain({ color: 0xcfcabb, roughness: .6 }, [.09, .306, .9]), cyl = (r0, r1, y0, y1, mt) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 20), mt ?? lm); c.position.set(1122, ty + (y0 + y1) / 2, 2713); far1(c); }; cyl(7, 6, -10, 101); cyl(14, 14, 101, 126, plain({ color: 0x8a8678 }, [.8, .56, .32])); cyl(3, .6, 135, 236, plain({ color: 0xb8665c }, [.45, .125, .1])); cyl(8, 6, 126, 135);
}
// ── 지도로 세운 담 밖 시가지
const pack = await readPack(cityRaw), green = U.uGreen.value = new THREE.DataTexture(pack.A('gm'), 436, 464, THREE.RedFormat); green.unpackAlignment = 1; green.minFilter = green.magFilter = THREE.LinearFilter; green.needsUpdate = true;
const city = buildCity({ pack, std, GY, scene, parts, sun });
// ── 나무: 모양은 공용 모듈을 쓰고, 여기서는 자리와 종류만 정한다. 전각과 마당, 길을 비켜 심는다
let woods = [], garden = () => {};
function plant(plan) {
  const halls = plan.halls.map(([x, y, w, d, a]) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return (X, Y) => { const u = (X - x) * c + (Y - y) * s, v = (Y - y) * c - (X - x) * s; return Math.abs(u) < w / 2 + 2.5 && Math.abs(v) < d / 2 + 2.5; }; }), near = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]];
  const ok = (x, z) => { const y = -z; return !(y < 26 && x > 60 || y < 14) && near.every(([a, b]) => inPoly(plan.lawn, x + a, y + b) && !plan.keep.some(q => inPoly(q, x + a, y + b))) && !halls.some(f => f(x, y)); };
  const L = [], cell = new Map(), add = (kind, x, z, h, gap = 0) => { const a = Math.floor(x / 6), b = Math.floor(z / 6); if (gap) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [X, Z] of cell.get((a + i) + ',' + (b + j)) ?? []) if (Math.hypot(X - x, Z - z) < gap) return; const k = a + ',' + b; if (!cell.has(k)) cell.set(k, []); cell.get(k).push([x, z]); L.push({ kind, at: [x, GY(x, z), z], h, ...(kind === 'pine' && { tint: [.80, .84, .82] }) }); };
  const pick = (M, r) => { for (const [k, w] of M) if ((r -= w) < 0) return k; return M[0][0]; }, TALL = { pine: 11, zelkova: 12.5, oak: 11, ginkgo: 13, maple: 6.5, cherry: 6.8, willow: 9.5 };
  [[-152.5, -400], [-149, -404.5], [-152, -408], [-153, -425], [-149.5, -429.5], [-152.3, -434]].forEach(([x, z], i) => add('pine', x, z, 8 + i % 3 * .9));      // 연못 섬의 소나무
  for (let i = 0; i < 17; i++) add(i % 5 === 3 ? 'zelkova' : 'willow', -196 + i * 8.2, -484 - R() * 3, 8.5 + R() * 2.5, 5);      // 연못 북쪽의 버드나무
  for (let i = 0; i < 9; i++) { const x = -198.5 - R() * 3, z = -372 - i * 12.5; if (ok(x, z)) add(i % 3 ? 'willow' : 'cherry', x, z, 7 + R() * 2.5, 5); }
  // 궁 안의 솔숲과 활엽수. 종류는 무리를 지어 바뀐다
  for (let i = 0; i < 2600; i++) { const x = -300 + R() * 555, z = -10 - R() * 840; if (!ok(x, z) || Math.hypot(x - EYEPOINT[0], z + EYEPOINT[1]) < 26 || fbm(x * .013 + 5, z * .013, 3) < (z > -480 ? .43 : .40)) continue; const q = noise(x * .02 + 40, z * .02 + 9), k = pick(q > .5 ? [['pine', .82], ['oak', .10], ['maple', .08]] : [['zelkova', .34], ['oak', .26], ['maple', .14], ['pine', .12], ['cherry', .08], ['ginkgo', .06]], R()); add(k, x, z, TALL[k] * (.78 + .42 * R()), k === 'maple' || k === 'cherry' ? 3.6 : 4.6); }
  // 향원지 물가의 관목과 철쭉. 향원정을 바라보는 자리와 다리 앞은 비운다
  for (let i = 0; i < 900; i++) { const x = -62 + R() * 102, y = 658 + R() * 102, near = [[2, 0], [-2, 0], [0, 2], [0, -2]]; if (near.some(([a, b]) => inPoly(HYANG, x + a, y + b)) || ![[6, 0], [-6, 0], [0, 6], [0, -6]].some(([a, b]) => inPoly(HYANG, x + a, y + b)) || plan.keep.some(q => inPoly(q, x, y)) || Math.hypot(x + 3, y - 749) < 5 || Math.hypot(x - EYEPOINT[0], y - EYEPOINT[1]) < 7.5 || noise(x * .13 + 9, y * .13) < .46 || halls.some(f => f(x, y))) continue; add(R() < .6 ? 'shrub' : 'azalea', x, -y, .7 + R() * .6, 1.3); }
  // 가로수. 큰길은 은행나무, 다른 길은 길토막마다 은행나무, 느티나무, 버즘나무(넓은 잎 나무로 대신)가 바뀐다
  for (const [x, z] of city.trees) { const q = noise(x * .009 + 3, z * .009 + 70), k = Math.abs(x) < 75 && z > -5 || Math.abs(z - 40) < 45 ? 'ginkgo' : q < .42 ? 'zelkova' : q < .56 ? 'ginkgo' : 'oak'; add(k, x, z, 7 + R() * 3.2); }
  // 연못에 비치는 나무와 나머지를 나눈다. 밤에는 궁 안의 나무 밑동이 조명을 받는다
  const lit = (o, p) => std({ ...o, envMapIntensity: .7 }, { ...p, pars: RINGF, emit: 'vec2 pd=abs(vW.xz-vec2(-151.,-415.)); totalEmissiveRadiance+=diffuseColor.rgb*uTw*uLamp*(upl(vW,normalize(vN0))*1.2+1.5*step(pd.x,12.)*step(pd.y,30.)*exp(-vW.y*.16)+.25*exp(-max(vW.y,0.)*.3)*step(-470.,vW.z)*step(vW.z,60.)+.035*exp(-max(vW.y,0.)*.12));' });
  const by = t => Math.abs(t.at[0] + 127) < 85 && Math.abs(t.at[2] + 440) < 75, by2 = t => Math.hypot(t.at[0] + 11, t.at[2] + 712) < 78; woods = [new Trees(scene, lit, L.filter(by), { sun, shade: 400 }), new Trees(scene, lit, L.filter(t => !by(t) && !by2(t)), { sun, shade: 800, detail: .65 }), new Trees(scene, lit, L.filter(by2), { sun, shade: 400 })]; for (const i of [1, 2]) woods[i].root.traverse(m => m.layers.set(1)); woods[2].root.traverse(m => m.layers.enable(3));
}
// ── 궁궐: Blender 에서 만든 모델. 같은 조각은 묶어서 한 번에 그리고, 밤에는 등줄로 비춘다
const GOLDEN = 'vec3 lt=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.35,.5,.15)))*1.15+.02,.42);';
const NN = 'vec3 nn=normalize(vN0)*(gl_FrontFacing?1.:-1.); float ul=upl(vW,nn);', LIT = GOLDEN + 'totalEmissiveRadiance+=lt*uTw*(ul*2.5+.07)*uLamp;';
const EMIT = { White: LIT + 'totalEmissiveRadiance+=lt*vec3(1.,.72,.42)*uLamp*.05;', Door: GOLDEN + 'totalEmissiveRadiance+=lt*uTw*min(ul,1.1)*1.35*uLamp+diffuseColor.rgb*vec3(1.,.62,.26)*uLamp*smoothstep(.12,.5,diffuseColor.r)*.30;', Tile: 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*ul*1.6+vec3(.16,.20,.32)*.55)*uLamp;', Lamp: 'totalEmissiveRadiance+=mix(vec3(1.,.8,.52),uTw,.35)*uLamp*5.;', Water: '', Gold: LIT + 'totalEmissiveRadiance+=vec3(1.,.62,.18)*uLamp*.22;' };
EMIT.TileF = EMIT.TileB = EMIT.TileBF = EMIT.Tile; EMIT.Door2 = EMIT.Door; EMIT.Wall = GOLDEN + 'totalEmissiveRadiance+=lt*uTw*(ul*1.6+.34)*uLamp+diffuseColor.rgb*vec3(1.,.66,.32)*uLamp*smoothstep(.18,.55,diffuseColor.r)*.22;';   // 창호지로 새어 나오는 불빛
// 바닥과 돌: 등줄, 어도 양옆 등불의 동그란 빛, 등불 사이 품계석, 마당에 고루 퍼진 은은한 빛
const GROUND = `float gy=-vW.z; vec2 ld=vec2(abs(vW.x)-6.,(fract(gy*.1)-.5)*10.); float lan=exp(-dot(ld,ld)*.16)*step(10.,gy)*step(gy,250.)*step(vW.y,.7)*(1.-step(100.,gy)*step(gy,124.))*(1.-step(190.,gy)*step(gy,211.));
  if(abs(vW.x)<8.2&&abs(vW.x)>7.&&gy>208.&&gy<251.&&vW.y>.05&&vW.y<1.2) lan=.55+.35*abs(nn.x)+.25*nn.y;
  totalEmissiveRadiance+=diffuseColor.rgb*(uTw*(ul*2.0+lan*.75+.15)+vec3(.05,.07,.12)*.9)*uLamp;`; for (const k of ['Granite', 'Stone', 'Sago', 'Soil', 'Paving', 'Grass', 'Slab', 'WhiteG']) EMIT[k] = GROUND;
// 국립민속박물관의 큰 계단: 돌의 얼룩을 고르게 하고, 단마다 앞면을 어둡게, 디딤면 앞 모서리를 밝게 해서 멀리서도 단이 보이게 한다
const STEPS = `if(vW.y>.74&&vW.y<15.05&&vW.z<-559.7&&vW.z>-608.5){ bool lo=vW.z>-575.1; float sx=abs(vW.x-158.);
  if(lo?abs(sx-6.12)<2.81:(vW.z<-583.9&&sx<3.11)){ float sh=lo?.173611:.170213, v=(vW.y-(lo?.75:7.))/sh, d=(-vW.z-(lo?559.8:584.))/(lo?.422222:.519149), k=1.-smoothstep(.20,.55,fwidth(v)), up=abs(normalize(vN0).y);
    diffuseColor.rgb=mix(diffuseColor.rgb,textureLod(map,vMapUv,9.).rgb*diffuse,.8);
    if(up<.5){ float t=fract(v+.002); diffuseColor.rgb*=mix(.70,t>.70?1.06:mix(.62,.40,t/.70),k); } else diffuseColor.rgb*=mix(1.,mix(1.05,.74,smoothstep(.45,1.,fract(d+.09))),k); } }`;
// 비슷한 재질은 셰이더 하나를 나눠 쓰고, 어느 것인지는 재질마다의 값(uPart)으로 고른다. 처음 열 때 만들 셰이더가 줄어든다. 같은 묶음은 그림(map)이 있는지가 같아야 한다
const KITS = [['Deco', 'Deco2', 'Tile', 'TileF', 'TileB', 'TileBF', 'Wall', 'Door', 'Door2', 'Maru', 'Jeondol'], ['Stone', 'Granite', 'Paving', 'WhiteG', 'Sago', 'Soil'], ['Dark', 'Plaster', 'White', 'Gold', 'Lamp'], ['Grass', 'Slab']];
const which = L => '(' + L.map(i => 'uPart==' + i).join('||') + ')', pick = (kit, code) => { const by = new Map(); kit.forEach((n, i) => { const c = code(n); if (c) by.set(c, [...by.get(c) ?? [], i]); }); return kit.length < 2 ? [...by.keys()][0] ?? '' : [...by].map(([c, L]) => `if${which(L)}{ ${c} }`).join(' else '); };
// 고양이가 부딪힐 벽, 계단, 담장, 마루 [도형, 행렬, 쓸 높이]. 돌난간과 공포는 상자로 바꾸고, 기와는 따로 모아(tiles) 매끈한 판으로 만든다
const walls = [], tiles = [], boxed = new Map(), slab = g => { if (!boxed.has(g)) { if (!g.boundingBox) g.computeBoundingBox(); const s = g.boundingBox.getSize(V3()), c = g.boundingBox.getCenter(V3()); boxed.set(g, new THREE.BoxGeometry(s.x, s.y, s.z).translate(c.x, c.y, c.z)); } return boxed.get(g); };
const wall = (nm, n, geo, list) => { if (/^Tile/.test(n)) return void list.forEach(M => tiles.push([geo, M])); if (/^(Lamp|Gold|Water)/.test(n) || /^InBracket|InStaff|Sign|Beast|Finial/.test(nm)) return; const top = /^(H\d|W\d|Corridor|InnerWall|PalaceWall)/.test(nm) ? 5 : /^In/.test(nm) ? 9 : Infinity, g = /^Lotus|^Bracket/.test(nm) ? slab(geo) : geo; for (const M of list) walls.push([g, M, top]); };
const lanterns = [];      // 어도와 전각의 등불 [x, y, z, 세기]
let water = null, pond = null, pond2 = null; const water2 = [], lods = new Map();
async function loadPalace() {
  const [g, fg] = await Promise.all([loadGlb(glb, true), loadGlb(farGlb, true)]), groups = new Map(), seen = new Set(), flip = new THREE.Matrix4().makeScale(-1, 1, 1), nameOf = m => m.parent.name + '|' + m.name; g.scene.updateMatrixWorld(true); fg.scene.updateMatrixWorld(true);
  // 전각과 담(H번호_, W번호_)은 80m 칸으로 묶어, 가까우면 부품으로 짠 모양을, 멀면 far.glb의 가벼운 모양을 그린다
  const home = new Map(), box = new THREE.Box3(), mid = V3(), farParts = new Map(); fg.scene.traverse(m => { const t = /F([HW]\d+)_/.exec(m.name || '')?.[1]; if (!t || home.has(t)) return; box.setFromObject(m).getCenter(mid); const k = Math.round(mid.x / 80) + ',' + Math.round(mid.z / 80); home.set(t, k); if (!lods.has(k)) lods.set(k, { box: new THREE.Box3(), near: [], far: [], on: true }); lods.get(k).box.union(box); });
  fg.scene.traverse(m => { if (!m.isMesh) return; const t = /F([HW]\d+)_/.exec(nameOf(m))[1], k = home.get(t) + '/' + m.material.name.split('.')[0]; if (!farParts.has(k)) farParts.set(k, []); farParts.get(k).push(m.geometry.clone().applyMatrix4(m.matrixWorld)); });
  g.scene.traverse(m => { if (!m.isMesh) return; const neg = m.matrixWorld.determinant() < 0, e = m.matrixWorld.elements, lod = home.get(/([HW]\d+)_/.exec(nameOf(m))?.[1]), k = m.geometry.uuid + m.material.uuid + neg + (lod ?? Math.round(e[12] / 90) + ',' + Math.round((e[14] + 30) / 90)); if (!groups.has(k)) groups.set(k, { m, neg, lod, list: [] }); groups.get(k).list.push(neg ? m.matrixWorld.clone().multiply(flip) : m.matrixWorld.clone()); });
  const flipped = new Map();      // 넓은 땅은 먼저 그린다(renderOrder -1). 멀리서 깊이가 같아지는 박석과 길이 땅을 덮는다
  const mats = {};
  for (const { m, neg, list, lod } of groups.values()) {
    const t = m.material, n = t.name.split('.')[0]; let geo = m.geometry;
    if (neg && flipped.has(m.geometry)) geo = flipped.get(m.geometry); else if (neg) { geo = geo.clone(); flipped.set(m.geometry, geo); for (const a of ['position', 'normal']) { const p = geo.attributes[a]; for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); } const x = geo.index.array; for (let i = 0; i < x.length; i += 3) { const s = x[i]; x[i] = x[i + 1]; x[i + 1] = s; } geo.computeBoundingBox(); }
    wall(m.name && !/^mesh/i.test(m.name) ? nameOf(m) : m.parent.name, n, geo, list); if (!seen.has(t)) { seen.add(t); t.emissive.set(0); t.side = THREE.DoubleSide; t.envMapIntensity = .9; if (t.map) t.map.anisotropy = 8; if (n === 'Maru') t.roughness = .72; if (n.startsWith('Tile')) { t.roughness = .6; t.color.setScalar(n.startsWith('TileB') ? .95 : .80); } mats[n] = t; if (n === 'Water') { t.roughness = .05; t.color.set(0x0b1a17); }
      const kit = KITS.find(L => L.includes(n)) ?? [n], is = re => { const L = kit.flatMap((k, i) => re.test(k) ? [i] : []); return L.length === kit.length ? 'true' : L.length ? which(L) : 'false'; }, part = { value: kit.indexOf(n) }, glow = pick(kit, k => EMIT[k] ?? LIT);
      const tint = pick(kit, k => ({ Grass: 'float gn=texture2D(uN,vW.xz*.06).r, gm=texture2D(uN,vW.xz*.011).g; diffuseColor.rgb=mix(vec3(.040,.062,.018),vec3(.098,.105,.036),gn*.5+gm*.5);', Soil: 'diffuseColor.rgb*=.78+.36*texture2D(uN,vW.xz*.017).g;', WhiteG: 'diffuseColor.rgb*=.84+.30*texture2D(uN,vec2(vW.x+vW.z,vW.y*.35)*.07).g;', Paving: 'diffuseColor.rgb*=.80+.40*texture2D(uN,vW.xz*.021).g;', Slab: 'vec2 sv=vW.xz/vec2(1.2,.6); sv.x+=.5*mod(floor(sv.y),2.); vec2 sf=fract(sv); float sn=smoothstep(170.,60.,distance(vW,cameraPosition)); diffuseColor.rgb=vec3(.29,.275,.25)*(.86+.24*mix(.5,h21(floor(sv)),sn)+.12*texture2D(uN,vW.xz*.03).g)*mix(1.,step(.015,sf.x)*step(.03,sf.y)*.4+.6,sn);', Granite: 'diffuseColor.rgb*=vec3(1.05,1.02,1.);' + STEPS, Stone: 'diffuseColor.rgb*=vec3(1.12,1.07,1.02)*(.90+.28*texture2D(uN,vec2(vW.x+vW.z,vW.y)*.05).b*.8);' + STEPS, Tile: 'diffuseColor.rgb*=.80+.42*texture2D(uN,vW.xz*.23).r;', TileF: 'diffuseColor.rgb*=.80+.42*texture2D(uN,vW.xz*.23).r;', Plaster: 'diffuseColor.rgb*=.78+.4*texture2D(uN,vec2(vW.x+vW.z,vW.y*.4)*.31).r;' })[k]);
      // 처마 밑과 건물 안쪽은 하늘빛이 덜 닿는다
      const ao = `{ vec3 an=normalize(vN0)*(gl_FrontFacing?1.:-1.); float a=mix(.52,1.,smoothstep(-1.,.55,an.y)); if(an.y<.5&&!${is(/Tile|Plaster|Granite|Stone/)}) for(int i=0;i<10;i++){ vec4 A=uRA[i]; vec2 d=A.zw+2.4-abs(vW.xz-A.xy); if(vW.y>uRB[i].x-.6&&vW.y<uRB[i].y&&min(d.x,d.y)>0.) { a*=.78; break; } } reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a; }`;
      patch(t, { pars: 'uniform int uPart;\n' + RINGF + ROOM, albedo: tint, emit: (glow && NN + glow) + ROOM_EMIT(is), occ: ao + ROOM_OCC }); const was = t.onBeforeCompile; t.onBeforeCompile = s => { was(s); s.uniforms.uPart = part; }; }
    const nm = nameOf(m), hall = /In(Hall|Bracket|Throne|Stand|Staff|Bench|Tables)/.test(nm), loft = /InGyeong|GyeonghoeruFloor/.test(nm), im = new THREE.InstancedMesh(geo, t, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = !/Soil|Grass|Slab|Water|Paving/.test(n) && !/InBracket|InStaff|InTables/.test(nm); im.receiveShadow = true; im.renderOrder = /Soil|Grass/.test(n) ? -1 : 0; im.name = nm; im.computeBoundingSphere(); if (!geo.boundingSphere) geo.computeBoundingSphere(); const e0 = list[0].elements, c = im.boundingSphere.center, R = im.boundingSphere.radius, p = { im, c, R, r: geo.boundingSphere.radius * Math.hypot(e0[0], e0[1], e0[2]), near: hall ? 95 : loft ? 210 : 0, lod: lods.get(lod) }; parts.push(p); p.lod?.near.push(im); scene.add(im); if (n === 'Lamp') { if (!geo.boundingBox) geo.computeBoundingBox(); for (const x of list) { const a = geo.boundingBox.getCenter(V3()).applyMatrix4(x); lanterns.push([a.x, a.y, a.z, .5]); } } if (n === 'Water') { if (/Pond/.test(nm)) water = im; else if (/Hyangwonji/.test(nm)) water2.push(im); }
    if (n === 'Water' || !(Math.max(Math.abs(c.x + 118) - 100, Math.abs(c.z + 425) - 100) < R || /^(Geunj|Gyeongh|SignGyeongh)/.test(nm))) im.layers.set(1); else if (/^(Gyeongh|SignGyeongh|InGyeongh)/.test(nm)) im.layers.set(2); else if (p.r < 1.3) im.layers.set(1);      // 연못에 비칠 만한 것만 0번 층에 둔다
    if (n !== 'Water' && (/^(Hyang|Chwi)/.test(nm) || p.r > 1.3 && Math.hypot(c.x + 11, c.z + 712) < R + 95 || /^FolkTower/.test(nm))) im.layers.enable(3);
  }
  for (const [k, L] of farParts) { const [c, n] = k.split('/'), geo = mergeGeometries(L), im = new THREE.Mesh(geo, mats[n]); geo.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; im.visible = false; const l = lods.get(c); l.far.push(im); parts.push({ im, c: geo.boundingSphere.center, R: geo.boundingSphere.radius, r: 20, lod: l, isFar: true }); if (Math.max(Math.abs(geo.boundingSphere.center.x + 118), Math.abs(geo.boundingSphere.center.z + 425)) > 170) im.layers.set(1); if (Math.hypot(geo.boundingSphere.center.x + 11, geo.boundingSphere.center.z + 712) < 130) im.layers.enable(3); scene.add(im); }
  // 경회루 연못과 향원지: 거울처럼 비치는 물. 두 곳은 멀리 떨어져 있어 가까운 쪽만 그린다
  const mirror = geo => { const m = new Reflector(geo, { textureWidth: 1024, textureHeight: 768, clipBias: .003, multisample: 2, shader: { name: 'Pond', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ...U }, vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vW; void main(){ vU=textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vU; varying vec3 vW;\n${HEAD}
      void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec2 p=vW.xz; float a=texture2D(uN,p*vec2(.05,.11)+vec2(uT*.006,uT*.004)).r-.5, b=texture2D(uN,p*vec2(.23,.31)-vec2(uT*.010,-uT*.013)).g-.5;
        vec2 rp=(vec2(a,b)*.9+vec2(b,a)*.6)*mix(.032,.010,smoothstep(10.,120.,dist)); vec2 uv=vU.xy/vU.w+vec2(rp.x*.6,rp.y*1.6); vec3 r=texture2D(tDiffuse,uv).rgb; float f=.10+.80*pow(1.-max(V.y,0.),3.5);
        float day=clamp(uHor.g*1.5,.03,1.); vec3 body=vec3(.020,.042,.032)*day*(.8+.8*texture2D(uN,p*.02).b); gl_FragColor=vec4(hazed(mix(body,r*vec3(.86,.94,.90),clamp(f,0.,.86)),vW),1.); }` } });
Object.assign(m.material.uniforms, U); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m; };      // 시각과 물결은 다른 재질과 같은 값을 쓴다
  pond = mirror(new THREE.PlaneGeometry(127, 112.5)); pond.position.set(-127.5, -1.33, -418.25);
  pond2 = mirror(new THREE.ShapeGeometry(new THREE.Shape(HYANG.map(p => new THREE.Vector2(...p))))); pond2.position.y = -.79;
  let plan; g.scene.traverse(m => { if (m.userData.plan) plan = JSON.parse(m.userData.plan); }); return plan;
}
// 북악산 아래 청와대 본관
{
  const y = GY(-235, -1180), h = (g, c, e) => { const m = new THREE.Mesh(g, plain({ color: c, roughness: .6 }, e)); m.position.set(-235, y, -1180); far1(m); }; h(new THREE.BoxGeometry(56, 14, 26).translate(0, 5, 0), 0xc9c2b2, [.05, .035, .02]); h(new THREE.CylinderGeometry(.42, 1, 12, 4, 1).rotateY(Math.PI / 4).scale(48, 1, 25).translate(0, 18, 0), 0x2f5f78);
}
// 큰길의 가로등
{
  const L = city.lamps;
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.08, .12, 7, 6).translate(0, 3.5, 0), plain({ color: 0x2c2f33, roughness: .6 }), L.length), head = new THREE.InstancedMesh(new THREE.SphereGeometry(.28, 10, 8).translate(0, 7.1, 0), plain({ color: 0xd8d4c8 }, [5, 3.7, 2.1]), L.length);
  L.forEach(([x, z], i) => { o.position.set(x, GY(x, z), z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); pole.setMatrixAt(i, o.matrix); head.setMatrixAt(i, o.matrix); }); for (const m of [pole, head]) { m.frustumCulled = false; far1(m); }
}

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .55, .9);
const ctl = orbit(camera, renderer, { rotateSpeed: .5 }), style = new Style({ comp, camera }); let hero, still;
// 날씨. 등줄이 비추는 전각 둘레의 비와 눈, 어도의 등불과 큰길의 가로등 밑이 밤에 빛난다
const GLOW = { code: 'uniform float uLamp; uniform vec3 uTw;' + RINGF.replace('float upl(vec3 w, vec3 n)', 'float uplAir(vec3 w)').replace('max(dot(n,L/r)*.92+.08,0.)', '.55') + 'vec3 wxGlow(vec3 w){ return uTw*uplAir(w)*uLamp*1.5; }' };
// 바닥마다 고이는 물의 양. 사람이 다니는 어도와 마당 가운데는 눈이 옅고, 큰길은 치워서 길가에만 남는다
const BED = { Paving: 1, Granite: .6, Stone: .5, WhiteG: .3, Sago: .5, Soil: .12, Slab: .8, Grass: .05, Plaza: .8, Land: .4, Road: .55 }, WALKED = '1.-.62*smoothstep(6.5+2.5*z1.r,2.5,abs(vW.x))*step(-290.,vW.z)*step(vW.z,62.)*step(vW.y,1.2)', PLOWED = 'mix(.45,mix(.0,1.,smoothstep(1.9,.5,vR.z-abs(vR.x)+(z2.r-.5)*1.6))*smoothstep(.5,1.,vM),step(15.,vR.w))';
const weather = new Weather({ scene, camera, renderer, comp, ctl, U, sky: envLight, layer: 1, glow: GLOW, lamps: () => lights ??= [...lanterns, ...city.lamps.map(([x, z]) => [x, GY(x, z) + 7.1, z, 1])], trees: () => woods, water: f => f.replace('vec2 uv=vU.xy/vU.w', `vec2 wr=${RAINY('p*.5')}*smoothstep(75.,10.,dist); rp+=wr*.020; vec2 uv=vU.xy/vU.w`).replace(/gl_FragColor=vec4\(hazed\(([^]*?),vW\),1\.\);/, (m, c) => `gl_FragColor=vec4(hazed(${c}*(1.+dot(wr,V.xz)*.55),vW),1.);`), day: { get: () => clock, set: h => { clock = h; }, elevation }, city: [0, 1],
  surface: ({ name }) => { const n = name.split('.')[0]; return n in BED ? { puddle: BED[n], ...KITS[1].includes(n) && { snow: WALKED }, ...n === 'Road' && { snow: PLOWED, slush: '.75', reflect: false } } : { reflect: false, puddle: 0 }; },
  look: () => { if (hero.on || still.on || fly || room) return false; turn(false); keys.stop(); ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; return true; }, picked: () => still.leave('weather'),
  bow: () => { go('경회루', true); return { eye: [-181, 3.4, -357.8], to: [-101, 15.5, -416] }; },      // 못가에서 경회루 뒤로. 못에도 비친다
  // 처마 밑 그늘의 되풀이문(ao)을 break가 없는 같은 식으로 바꾼다. 그대로 두면 처음 그릴 때 0.13초를 더 멈춘다
  tune: f => f.replace(/for\(int i=0;i<10;i\+\+\)(\{ vec4 A=uRA\[i\]; [^;]*;) if\((.*?)&&(.*?)&&(.*?)\) \{ a\*=\.78; break; \} \}/, '{ float hid=0.; for(int i=0;i<10;i++)$1 hid+=float($2)*float($3)*float($4); } if(hid>0.) a*=.78; }') }); let lights = null;
let wide = 36;      // 가로 화면의 시야각. 경회루 2층에서는 마루와 천장이 함께 들어오게 넓힌다
const { px, size } = fitWindow({ renderer, comp, camera, fov: tall => hero?.on ? hero.fov : still?.on ? still.fov : tall ? 68 : wide, draw: () => draw() });
// 시점: [카메라, 바라볼 곳, 가장 가까이, 가장 멀리, 좌우로 돌 수 있는 각(라디안, 0이면 제한 없음), 그 가운데 방향]
const VIEWS = { '전체': [[-92, 50, 172], [2, 17, -70], 70, 900, 0, .13], '광화문': [[-24.5, 3.4, 66], [0, 9.6, 0], 24, 130, .5, -.05], '처마 아래': [[-13, 2.2, 25], [-1.5, 12.6, 2], 15, 40, .7], '근정전': [[-21, 3.6, -224], [1.5, 10.2, -291.5], 30, 74, .54, 0], '경회루': [[-181, 3.4, -357.8], [-101, 7.2, -416], 40, 100, .12, -1.0], '하늘에서': [[-430, 440, 300], [-20, 0, -365], 120, 1300, 0],
  '근정전 안': [[-2.3, 5.2, -283.6], [-1.55, 5.21, -286.9], 3.4, 3.4, .5, undefined, 1], '경회루 2층': [[-108.45, 7.4, -410.4], [-108.8, 7.34, -413.78], 3.4, 3.4, .5, undefined, 1], '민속박물관': [[136, 2.8, -545], [159.5, 17, -612], 50, 110, .24, -.20], '향원정': [[EYEPOINT[0], 2.1, -EYEPOINT[1]], [-11.4, 4.2, -717.9], 34, 58, .27, .10] };      // 마지막 1: 제자리에서 둘러보는 방 안 시점
let fly = null, view = '전체', mid0 = 0, dir = -1;
function go(n, instant) { hero?.leave(); const pose = still.view(n); if (pose) still.enter(n, instant); else still.leave('view'); const [p, t, a, b, lim, mid, inner] = pose ? [...pose, 30, 100, .12] : VIEWS[n]; if (!instant && (inner || room)) return cutTo(() => { go(n, true); glide(fly, 1, 1, camera, ctl.target); fly.end(); fly = null; ctl.update(); });      // 방 안으로는 벽을 뚫고 날지 않고 장면을 바꾼다
  view = pose ? '경회루' : n; keys.stop(); fly = flight(camera, ctl.target, V3(...p), V3(...t), instant); ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; ctl.minDistance = 1; ctl.maxDistance = 4000; ctl.maxPolarAngle = Math.PI; fly.end = () => { mid0 = mid ?? Math.atan2(p[0] - t[0], p[2] - t[2]); ctl.minDistance = a; ctl.maxDistance = b; if (lim) { ctl.minAzimuthAngle = mid0 - lim; ctl.maxAzimuthAngle = mid0 + lim; } };
  markView(n); }
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
let auto = true; const spin = toggle('#views', '자동 회전', true, () => { still.leave('spin'); return auto = !auto; }), turn = on => { auto = on; spin.setAttribute('aria-pressed', on); };
// 명장면: 화면을 움직이면 앞의 화풍, 시각, 재생, 회전으로 돌아간다. 못과 나무도 그림처럼 멈춘다
still = new Scenes({ style, camera, ctl, scenes: SCENES, go: n => go(n), draw: () => draw(), tick: () => { dark = 0; shadowH = -9; tw.set(...COL.노을빛); U.uT.value = 3; weather.jump(); apply(0); },
  hold: () => { const was = [playing, auto], back = weather.aside(); setPlay(false); turn(false); return why => { if (why !== 'weather') back(); if (why === 'camera') fly = null; if (why !== 'play') setPlay(was[0]); if (why !== 'spin') turn(was[1]); }; } });
// 밤 조명. 자동은 초저녁 노을빛, 야간 개장 금빛, 자정 뒤 달빛으로 바뀐다
const COL = { 금빛: [1, .56, .16], 노을빛: [1, .40, .14], 한지빛: [1, .78, .52], 달빛: [.46, .62, 1], 청사초롱: [1, .20, .16], 비취빛: [.24, .95, .58] }; let color = null; const tw = U.uTw.value, want = V3(...COL.금빛);
colorChips(COL, n => { still.leave('light'); color = n; markColor(n); if (n && S.lamp < .5) clock = 20.5; }); markColor(color);
let clock = q.has('t') ? +q.get('t') : 16.2, playing; const setPlay = timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; still.leave('play'); }, onHour: h => { clock = h; still.leave('hour'); } });

// 화면에서 두 픽셀이 안 되는 조각은 그리지 않는다. 남은 것은 batch가 재질마다 모아 가까운 것부터 그린다
let room = null, dark = 0;      // 카메라가 있는 방과 그 안에 익은 눈
function sortParts() {
  const ppu = innerHeight * px.ratio / 2 / Math.tan(camera.fov * Math.PI / 360), P = camera.position; for (const l of lods.values()) { const d = l.box.distanceToPoint(P), on = d < (l.on ? 118 : 104); if (on !== l.on) { l.on = on; renderer.shadowMap.needsUpdate = true; } }
  for (const { im, c, R, r, near, lod, isFar } of parts) { const d = Math.max(1, P.distanceTo(c) - R); if (im !== water && !water2.includes(im)) im.visible = r * ppu / d > (room === 'hall' && d > 30 ? 7 : 1.6) && !(near && d > near) && !(lod && lod.on === !!isFar); }
}
// 보이는 조각과 나무를 지금의 카메라에 맞춘다
function cull(dt) { sortParts(); batch.update(camera); for (const w of woods) if (w.update(dt, camera)) renderer.shadowMap.needsUpdate = true; }
let lens = false;      // 명장면의 화각에서 돌아오는 중인지
function apply(dt) {
  const hour = still.time(clock, dt);
  room = roomOf(camera.position.x, camera.position.y, camera.position.z); dark += ((room === 'hall' ? 1 : 0) - dark) * (1 - Math.exp(-dt * 3)); const near = room ? .12 : .5; if (!hero.on && camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  const wf = room === 'loft' ? 54 : 36; if (!hero.on && (still.on || lens)) { wide = wf; const f = still.on ? still.fov : innerWidth < innerHeight ? 68 : wide; lens = still.on || Math.abs(f - camera.fov) > .02; camera.fov = lens ? camera.fov + (f - camera.fov) * (1 - Math.exp(-dt * 6)) : f; camera.updateProjectionMatrix(); } else if (!hero.on && Math.abs(wf - wide) > .02) { wide += (wf - wide) * (1 - Math.exp(-dt * 6)); if (innerWidth >= innerHeight) { camera.fov = wide; camera.updateProjectionMatrix(); } }
  setHour(hour); weather.update(dt, S); follow(U, S, sun); const n = S.night;
  // 그림자 범위를 보고 있는 곳에 맞춘다
  const dist = camera.position.distanceTo(ctl.target), Rr = Math.min(330, Math.max(56, dist * .95)); if (Math.abs(Rr - shadowR) > shadowR * .18 || shadowC.distanceTo(ctl.target) > Rr * .15) { shadowR = Rr; shadowC.copy(ctl.target); const c = sun.shadow.camera; c.left = c.bottom = -Rr; c.right = c.top = Rr; c.near = 50; c.far = 1700; c.updateProjectionMatrix(); sun.shadow.bias = -.00025 - Rr * 1.2e-6; renderer.shadowMap.needsUpdate = true; }
  sun.target.position.copy(shadowC); sun.intensity = S.power * .98; if (Math.abs(hour - shadowH) > .045) { renderer.shadowMap.needsUpdate = true; shadowH = hour; sun.position.copy(S.sun).multiplyScalar(850).add(shadowC); } else if (renderer.shadowMap.needsUpdate) sun.position.copy(S.sun).multiplyScalar(850).add(shadowC);
  moon.intensity = .32 * n * weather.through; renderer.toneMappingExposure = .92 + n * (.16 + .55 * smooth(70, 300, camera.position.y)); renderer.toneMappingExposure *= 1 + dark * (1.25 - .55 * S.lamp); bloom.strength = .05 + .20 * S.lamp + .05 * dark;
  envLight(hour, .92 * weather.air);   // 반사와 간접광
  want.set(...COL[color ?? (hour > 12 && hour < 19 ? '노을빛' : hour < 7 ? '달빛' : '금빛')]); tw.lerp(want, 1 - Math.exp(-dt * 2)); if (pond) { const P = camera.position, d1 = P.distanceTo(pond.position), d2 = Math.hypot(P.x + 11, P.y, P.z + 712); pond.visible = room !== 'hall' && d1 < d2 && d1 < (P.y < 9 ? 165 : 340); pond2.visible = !room && d2 < d1 && d2 < 170; const rc = pond.getReflectionCamera(camera); rc.layers.set(0); if (room !== 'loft') rc.layers.enable(2); pond2.getReflectionCamera(camera).layers.set(3); if (water) water.visible = !pond.visible; for (const m of water2) m.visible = !pond2.visible; garden(P); }
  cull(dt);
  city.drive(dt, camera, S, hour); walk(dt, camera.position, n, hero.on); showTime(hour, phase(hour));
}
size(); let last = 0, drag = false; renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
// 땅에 붙어 걸을 때는 계단과 비탈을 따라 내려간다. 높이 키를 누르거나 높은 데서 나서면 그대로 떠 있다
const base = (x, z) => Math.max(z > 0 ? -.97 : 0, GY(x, z)), ground = (x, z) => floorAt(x, -z, camera.position.y - EYE, base(x, z)) + EYE, solid = p => blocked(p.x, -p.z, p.y) || city.solid(p.x, p.y, p.z) || woods.some(w => w.hit(p)), walk = buildPeople({ std, scene, floor: (x, y) => floorAt(x, y, 0, base(x, -y)) });
city.park(base);
// 고양이 모드. 밤에는 전각을 비추는 등줄과 방 안의 빛을 함께 받는다. 나무줄기와 사람은 둥근 기둥으로 부딪힌다
const furry = (o, p) => std(o, { ...p, pars: RINGF + ROOM + (p.pars ?? ''), emit: (p.emit ?? '') + NN + 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*(ul*1.6+.10)+vec3(.05,.07,.12)*.7)*uLamp;' + ROOM_EMIT(() => 'false'), occ: ROOM_OCC }), trunks = [];
const START = { '광화문': [-9, .5, 16, 1.9], '처마 아래': [-9, .5, 16, 1.9], '경회루': [-68.5, .5, -419.5, 3.1], '경회루 2층': [-93.7, 6.4, -418, 1.57], '근정전 안': [1.6, 3.1, -284.5, 1.57], '향원정': [-7.4, .5, -756, -1.3], '민속박물관': [158, .5, -551, 1.57] };
hero = new Character({ Hero: Mackerel, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std: furry, comp, dim: () => room === 'hall',
  climb: (x, y, z, n) => !(Math.abs(x + n.x * .3) < 15.1 && Math.abs(z + n.z * .3 + 291.5) < 10.3 && y > 2 && y < 12) && !(Math.abs(z - 21) < 5 && Math.abs(Math.abs(x) - 24) < 5),      // 근정전 안의 어좌와 기둥, 해태는 타지 않는다
  solid: { meshes: () => walls, roofs: () => tiles, cell: 8, area: [-320, 270, -880, 70], ground: (x, z) => wet(x, -z, 0) ? -3 : base(x, z), round: (x, z, r) => [...trunks.filter(t => Math.abs(t[0] - x) < r && Math.abs(t[2] - z) < r), ...walk.near(x, z, 6).map(([a, y, b]) => [a, y + .8, b, .22, 1.1])] },
  start: () => { const [x, y, z, yaw] = START[view] ?? [2.6, .5, -243, 1.72]; return { at: [x, y, z], yaw }; },
  home: was => was.position.y > 30 ? { at: ([[-14, -62], [-17, -65], [-11, -60]].find(([x, z]) => !walk.near(x + 1, z - 4, 4).length) ?? [-14, -62]).toSpliced(1, 0, .1), yaw: 1.3, op: -.25 } : null,      // 멀리서 켜면 흥례문을 바라보며, 앞에 사람이 없는 데서 시작한다
  limit: [-318, 262, -858, 62], ban: (x, z, y) => wet(x, -z, y) || !(inPoly(LAWN, x, -z) && z < 9 || Math.abs(x) < 34 && z > 0 && z < 62), fall: -8, onStart: () => { lens ||= still.on; still.leave('hero'); fly = null; keys.stop(); } });
const keys = moveKeys({ camera, ctl, ground, solid, box: [-780, 890, -1100, 600, 600], walk: 3.5, max: 120, reach: 110, can: () => !fly, onStart: () => { still.leave('camera'); turn(false); } }); let foot = false;
function step(dt) {
  const p = camera.position, y0 = p.y, g0 = ground(p.x, p.z); keys.move(dt); if (!keys.free) { foot = false; return; } const g = ground(p.x, p.z); if (p.y - y0 > Math.max(0, g - g0) + 1e-4 || p.y - g > 1.2) foot = false; else if (p.y - g < .12) foot = true;
  if (foot && p.y > g) { const d = (g - p.y) * (1 - Math.exp(-dt * 14)); p.y += d; ctl.target.y += d; }
}
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shadowH = -9; } comp.render(); }      // 해가 진 뒤에는 나무가 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (still.frame(dt, !fly)) return requestAnimationFrame(frame); U.uT.value += dt * (playing ? 3 : 1); if (playing) clock = (clock + dt * .55) % 24; apply(dt);
  if (hero.on) { hero.update(dt); draw(); px.tick(dt); return requestAnimationFrame(frame); }
  if (fly) { glide(fly, dt, 2.6, camera, ctl.target, d => Math.min(70, d * .32)); if (fly.u >= 1) { fly.end(); fly = null; } }
  // 땅속으로 들어가지 않게 내려다보는 각도를 제한한다
  const p = camera.position, g = (room ? ground(p.x, p.z) - EYE : Math.max(0, GY(p.x, p.z))) + (view === '하늘에서' || view === '전체' ? 24 : .9); ctl.maxPolarAngle = import.meta.env.VITE_TEST && window.__free ? Math.PI : polarAbove(camera, ctl.target, g);
  // 땅에 선 시점은 담과 행각에 부딪히지 않게 좌우로 오가고, '하늘에서'는 한 바퀴 돈다. '전체'는 서남쪽과 동남쪽의 높은 건물 속을 지나지 않게 그 사이만 오간다(끌어서 돌리는 것은 막지 않는다)
  const lim = VIEWS[view][4] || (view === '전체' ? .76 : 0); ctl.autoRotate = auto && !fly && !drag; if (lim) { let a = ctl.getAzimuthalAngle() - mid0; a = Math.atan2(Math.sin(a), Math.cos(a)); if (a > lim * .7) dir = 1; if (a < -lim * .7) dir = -1; } else dir = -1; ctl.autoRotateSpeed = dir * (lim ? .32 : .55); ctl.enabled = !fly; if (!fly) { step(dt); ctl.update(); } else camera.lookAt(ctl.target);
  if (import.meta.env.VITE_TEST) { renderer.info.autoReset = false; renderer.info.reset(); }
  draw();
  px.tick(dt);
  requestAnimationFrame(frame);
}
const plan = await loadPalace(), batch = new Batch(scene, parts.map(p => p.im)); plant(plan); for (const w of woods) for (let i = 0; i < w.n * 4; i += 4) if (w.X[i + 3] > 2.5) trunks.push([w.X[i], w.X[i + 1] + 1, w.X[i + 2], .10 + w.X[i + 3] * .016, 2.2]); garden = buildGarden({ std, scene, plan: { keep: plan.keep.slice(0, -1) }, water: HYANG, inside: inPoly }); addSolids(plan.solid); go(VIEWS[q.get('v')] || still.view(q.get('v')) ? q.get('v') : '전체', true); camera.position.copy(fly.p1); ctl.target.copy(fly.t1); fly.end(); fly = null; ctl.update(); apply(10); const { rest } = await warm(renderer, scene, camera, comp, { draw, more: [pond, pond2].map(p => () => p.onBeforeRender(renderer, scene, camera)) }); if (still.on) await still.open(); else draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) { window.__scene = { hero, weather, still, go, S, walls, keys, wet, style, floorAt, base, THREE, renderer, scene, camera, comp, ctl, sun, U, px, frame, batch }; window.__cam = ([x, y, z, a, b, c, h]) => { if (h !== undefined) clock = h; auto = false; fly = null; ctl.minDistance = .01; ctl.maxDistance = 1e5; ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; view = '전체'; camera.position.set(x, y, z); ctl.target.set(a, b, c); window.__free = true; }; window.__top = () => { const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), m = {}; let calls = 0; scene.traverse(q => { if (!q.isMesh || !q.visible || q.frustumCulled && !f.intersectsObject(q)) return; const g = q.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (q.isInstancedMesh ? q.count : 1), k = (q.name || '?').replace(/[\d_.]+/g, '#').split('|')[0] || q.name; const e = m[k] ??= [0, 0]; e[0] += n; e[1]++; calls++; }); return [calls, Object.entries(m).sort((a, b) => b[1][0] - a[1][0]).slice(0, 22).map(([k, v]) => k + ':' + Math.round(v[0] / 1000) + 'k/' + v[1])]; }; window.__info = () => { const i = renderer.info.render; return { calls: i.calls, tris: i.triangles, px: px.ratio }; }; }
ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
