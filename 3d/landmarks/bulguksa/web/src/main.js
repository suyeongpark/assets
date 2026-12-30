import * as THREE from 'three';
import { ridged, smooth, rng } from '../../../../shared/noise.js';
import { S, setHour, phase, elevation } from './day.js';
import { makeWeather } from './weather.js';
import templeGlb from './temple.glb.gz?inline';
import aroundGlb from './around.glb.gz?inline';
import insideGlb from './inside.glb.gz?inline';
import ROOM from './inside.json';
import TREES from './trees.json';
import { makeRenderer, orbit, makeComposer, fitWindow, skyLight, flight, glide, loadGlb, warm, skipDark } from '../../../../shared/stage.js';
import { q, btn, mark, markView, toggle, timeBar, showTime, ready } from '../../../../shared/ui.js';
import { baseUniforms, follow, H21, haze, makePatch, skyMaterial, skyMesh } from '../../../../shared/shader.js';
import { Style } from '../../../../shared/style.js';
import { Scenes } from '../../../../shared/style/scene.js';
import { SCENES } from './scenes.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { People } from '../../../../shared/people.js';
import { Trees } from '../../../../shared/trees.js';
import { Character } from '../../../../shared/character/index.js';
import { Cat } from '../../../../shared/hero/index.js';
import { ROOMS, roomAt, roomUniforms, ROOM_GLSL, LIT, flames } from './room.js';

const PI2 = Math.PI * 2;
const renderer = makeRenderer();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .3, 16000);
// 모델 좌표(x 동, y 북, z 위) -> 화면 좌표(x, 위, -북)
const P = (x, y, z) => new THREE.Vector3(x, z, -y);

// ── 밤 조명: 선분 모양의 등. [시작, 끝, 색, 세기, 닿는 거리]
const W1 = [1, .60, .27], W2 = [1, .70, .40], W3 = [1, .50, .20], ZC = 7, ZG = 4.2, LIGHTS = [];
const light = (a, b, c, k, r) => LIGHTS.push([P(...a), P(...b), new THREE.Vector3(...c).multiplyScalar(k), r]);
for (const x of [-11.25, 11.25]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) light([x + i * 3.5, 14.4 + j * 3.5, ZC + .15], [x + i * 3.5, 14.4 + j * 3.5, ZC + .15], W2, 1.6, 4.8);
light([-28, -13.2, .2], [-9, -12.5, .2], W1, 1.5, 3.6); light([9, -12.5, .2], [28, -12, .2], W1, 1.5, 3.6); light([-5.5, -17, .2], [-5.5, -21, .2], W1, 1.1, 3.4); light([5.5, -17, .2], [5.5, -21, .2], W1, 1.1, 3.4);
light([-65, -6.8, .2], [-52, -6.8, .2], W1, 1.3, 3.2); light([-40, -6.8, .2], [-30.5, -6.8, .2], W1, 1.3, 3.2); light([-46, -15, .4], [-46, -15, .4], W1, 1.0, 5);
light([-18.5, -5.2, 3.2], [-8, -5.2, 3.2], W1, 1.2, 2.6); light([8, -5.2, 3.2], [28, -5.2, 3.2], W1, 1.2, 2.6); light([-23.7, -6.3, 3.5], [-23.7, -5.5, 3.5], W1, 1.3, 2.6);
light([-3.5, -2.2, ZC + 1.6], [3.5, -2.2, ZC + 1.6], W3, 1.2, 2.6); light([-23.7, -2, ZC + 1.7], [-23.7, 3, ZC + 1.7], W3, 1.2, 2.4); light([24.9, -2, ZC + 1.7], [24.9, 3, ZC + 1.7], W3, 1.2, 2.4); light([-49, -1.5, ZG + 1.6], [-43, -1.5, ZG + 1.6], W3, 1.2, 2.4);
light([-19, .45, ZC + 2.1], [-6, .45, ZC + 2.1], W3, .85, 1.9); light([6, .45, ZC + 2.1], [21, .45, ZC + 2.1], W3, .85, 1.9); light([24.9, 8, ZC + 2.1], [24.9, 62, ZC + 2.1], W3, .85, 1.9); light([-23.7, 8, ZC + 2.1], [-23.7, 62, ZC + 2.1], W3, .85, 1.9);
light([-62.8, 2, ZG + 2.1], [-62.8, 37, ZG + 2.1], W3, .8, 1.9); light([-60, .45, ZG + 2.1], [-51, .45, ZG + 2.1], W3, .8, 1.9); light([-41, .45, ZG + 2.1], [-29, .45, ZG + 2.1], W3, .8, 1.9); light([-60, 38.6, ZG + 2.1], [-29, 38.6, ZG + 2.1], W3, .8, 1.9);
light([-7.5, 24.4, ZC + .5], [7.5, 24.4, ZC + .5], W2, 1.25, 3.6); light([-4, 33.5, ZC + 3.4], [4, 33.5, ZC + 3.4], W3, 1.5, 3.2); light([-51, 13.6, ZG + .4], [-41, 13.6, ZG + .4], W2, 1.1, 3.3); light([-48, 21, ZG + 3.2], [-44, 21, ZG + 3.2], W3, 1.4, 3); light([-13, 55.2, ZC + .5], [13, 55.2, ZC + .5], W2, 1.0, 3.2);
light([0, 17.6, ZC + 2.2], [0, 17.6, ZC + 2.2], W3, .7, 1.8); light([-19, 32.1, ZC + 2.1], [-11, 32.1, ZC + 2.1], W3, .85, 1.9); light([11, 32.1, ZC + 2.1], [19, 32.1, ZC + 2.1], W3, .85, 1.9);
light([-27, -30, .3], [-27, -30, .3], W2, 1.1, 5); light([33, -11, 1], [33, -11, 1], W2, 1.1, 5);
// 등이 많아 화소마다 더하면 느리다. 공간 격자에 [색, 세기]와 [평균 방향]을 미리 담아 두고 한 번에 읽는다.
const G0 = new THREE.Vector3(-74, -1, -70), GS = new THREE.Vector3(122, 24, 106), GN = [150, 32, 130]; let gridE, gridD;
{
  const [nx, ny, nz] = GN, E = new Uint16Array(nx * ny * nz * 4), D = new Uint8Array(nx * ny * nz * 4).fill(128), F = THREE.DataUtils.toHalfFloat, a = new THREE.Vector3(), b = new THREE.Vector3(), l = new THREE.Vector3(), acc = new Float32Array(nx * ny * nz * 6);
  for (const [A, B, C, R] of LIGHTS) {
    const reach = R * 5.4, i0 = (v, k, n) => Math.max(0, Math.floor((v - reach - G0.getComponent(k)) / GS.getComponent(k) * n)), i1 = (v, k, n) => Math.min(n - 1, Math.ceil((v + reach - G0.getComponent(k)) / GS.getComponent(k) * n)); b.subVectors(B, A); const bb = Math.max(b.lengthSq(), 1e-6);
    for (let z = i0(Math.min(A.z, B.z), 2, nz); z <= i1(Math.max(A.z, B.z), 2, nz); z++) for (let y = i0(Math.min(A.y, B.y), 1, ny); y <= i1(Math.max(A.y, B.y), 1, ny); y++) for (let x = i0(Math.min(A.x, B.x), 0, nx); x <= i1(Math.max(A.x, B.x), 0, nx); x++) {
      a.set(G0.x + (x + .5) / nx * GS.x, G0.y + (y + .5) / ny * GS.y, G0.z + (z + .5) / nz * GS.z); l.subVectors(a, A); const k = Math.min(1, Math.max(0, l.dot(b) / bb)); l.subVectors(A, a).addScaledVector(b, k); const d = l.length(); if (d > reach) continue;
      const w = 1 / (1 + d * d / (R * R) * 1.6) * (1 - smooth(R * 2, reach, d)), q = ((z * ny + y) * nx + x) * 6; acc[q] += C.x * w; acc[q + 1] += C.y * w; acc[q + 2] += C.z * w; l.multiplyScalar(w * C.x / Math.max(d, .4)); acc[q + 3] += l.x; acc[q + 4] += l.y; acc[q + 5] += l.z;
    }
  }
  for (let i = 0; i < nx * ny * nz; i++) { const q = i * 6, m = Math.max(acc[q], 1e-5); for (let k = 0; k < 3; k++) { E[i * 4 + k] = F(acc[q + k]); D[i * 4 + k] = 127.5 + 127.5 * Math.max(-1, Math.min(1, acc[q + 3 + k] / m)); } }
  const tex = (d, t) => { const x = new THREE.Data3DTexture(d, nx, ny, nz); x.type = t; x.format = THREE.RGBAFormat; x.minFilter = x.magFilter = THREE.LinearFilter; x.needsUpdate = true; return x; }; gridE = tex(E, THREE.HalfFloatType); gridD = tex(D, THREE.UnsignedByteType);
}

// ── 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
const U = { ...baseUniforms(S), uSunCol: { value: new THREE.Vector3() }, uUp: { value: 1 }, uLotus: { value: 0 },
  uE: { value: gridE }, uD: { value: gridD }, ...roomUniforms(ROOM) };
const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunCol; uniform float uNight,uLamp,uUp,uLotus,uT; uniform mediump sampler3D uE,uD;
${H21}${haze('3000.', '1.2', '.82')}
vec3 lamps(vec3 w, vec3 n){ if(uLamp<.01) return vec3(0.); vec3 g=(w+n*.35-vec3(${G0.toArray()}))/vec3(${GS.toArray()}); vec3 s=vec3(0.); if(all(greaterThan(g,vec3(0.)))&&all(lessThan(g,vec3(1.)))){ vec3 e=texture(uE,g).rgb, d=texture(uD,g).rgb*2.-1.; s=e*(max(dot(n,d),0.)*.9+.12); }
  float cy=exp(-pow(length(w.xz-vec2(0.,-14.))/15.,2.))*smoothstep(6.,8.,w.y)*exp(-max(w.y-10.5,0.)*.35); s+=vec3(1.,.42,.24)*cy*uLotus*.5*(.6+.4*max(n.y,-n.y*.3)); return s*uLamp*mix(.16,1.,uUp); }
${ROOM_GLSL}`;
// 등불에 비친 빛은 모든 재질에 더한다. 집 안에 든 곳은 구운 빛으로 바꾼다. inn: 구운 빛을 정점에 담은 것, roof: 집 안에 들 일이 없는 것, vI: 인스턴스마다 다른 값(0~1)
const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vI;', wrap: ({ emit = '', roof, inn, vpars = '', vert = '', pars = '', ...o }) => ({ ...o, vpars: vpars + (inn ? 'attribute vec2 uv1; varying vec2 vBk;' : ''), vert: vert + (inn ? 'vBk=uv1;' : ''), pars: pars + (inn ? 'varying vec2 vBk;' : ''), occ: roof ? '' : LIT(inn), pre: (o.pre ?? '') + 'vI=0.;', inst: 'vI=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);',
  emit: `inH=${roof ? '0.' : 'hallAt(vW)'}; if(inH<.5){ vec3 nW=normalize(vN0)*(gl_FrontFacing?1.:-1.); totalEmissiveRadiance+=diffuseColor.rgb*lamps(vW,nW)*1.25; }\n`+ emit }) }), std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);

// ── 하늘: 노을, 해, 달, 별, 흐르는 구름
const skyMat = skyMaterial(U, HEAD, { moon: '.46,.42,-.62' });
const sky = skyMesh(skyMat, 5); scene.add(sky); const envLight = skyLight(renderer, scene, sky);
skipDark();      // 해의 castShadow는 늘 켜 둔다. 껐다 켜면 모든 셰이더를 다시 만드느라 몇 초씩 멈춘다
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 62, bottom: -62, near: 60, far: 640 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.target.position.copy(P(-17, 14, 6)); scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.35, .62, .55); scene.add(moon); let shadowH = -9;

// ── 먼 산줄기와 들판 (분위기를 위해 만든 것)
{
  const A = 160, rs = []; for (let r = 420; r < 9000; r *= 1.06) rs.push(r); const p = [], idx = [], n = rs.length;
  for (let i = 0; i <= A; i++) for (const r of rs) { const a = (i % A) / A * PI2, x = r * Math.cos(a), z = r * Math.sin(a); p.push(x, r < 480 ? -40 : -9 + smooth(900, 3800, r) * (ridged(x * .00042 + 3, z * .00042 + 8, 5) * 720 - 120) * (.45 + .55 * smooth(-.6, .8, -Math.sin(a) + Math.cos(a) * .5)), z); }
  for (let i = 0; i < A; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  scene.add(new THREE.Mesh(g, std({ name: 'Hill', roughness: 1, side: THREE.DoubleSide }, { albedo: 'float n0=texture2D(uN,vW.xz*.0021).r,n1=texture2D(uN,vW.xz*.017).g; diffuseColor.rgb=mix(mix(vec3(.030,.046,.018),vec3(.10,.060,.022),n0*n1*1.5),vec3(.16,.14,.065)*(.6+n1*.8),smoothstep(20.,-8.,vW.y)*.8);' })));
}

// ── Blender 에서 만든 모델: 같은 형상은 묶어서 한 번에 그린다
const STONE = `{ vec3 an=abs(vN0); vec2 su=an.y>.6?vW.xz:(an.x>an.z?vW.zy:vW.xy); float a=texture2D(uN,su*.045).r, b=texture2D(uN,su*.31+.4).g, c=texture2D(uN,vec2(su.x*.8,su.y*.07)).b; diffuseColor.rgb*=(.84+.32*b)*mix(vec3(1.),vec3(.62,.60,.56),smoothstep(.52,.80,a*.6+c*.5)*(an.y>.6?.35:.7))*mix(vec3(1.),vec3(1.10,.98,.80),smoothstep(.45,.75,b)*.6); }`;
const SHADE = {
  Stone: { albedo: STONE }, Paint: { albedo: 'diffuseColor.rgb*=.86+.28*texture2D(uN,vec2(vW.x+vW.z,vW.y*.4)*.5).r;' }, Dan: {}, Gold: { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.55;' },
  Tile: { roof: true, albedo: '{ float a=texture2D(uN,vW.xz*.035).r, b=texture2D(uN,vW.xz*.5).g; diffuseColor.rgb*=mix(vec3(.88,.90,.94),vec3(1.12,1.06,.94),a)*(.80+.4*b); }' },
  Lantern: { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*mix(.25,2.6,uLamp)*(1.+.5*uLotus);' }, Paper: { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(inH>.5?uDay*.55:uCan*.8*uLamp);' },
  Lamp: { emit: 'totalEmissiveRadiance+=vec3(1.,.62,.28)*uLamp*4.;' },
  Ground: { albedo: '{ float a=texture2D(uN,vW.xz*.021).r, b=texture2D(uN,vW.xz*.23).g, c=texture2D(uN,vW.xz*.41+a).b*.6+texture2D(uN,vW.zx*.093).a*.4, gr=step(diffuseColor.r,diffuseColor.g); diffuseColor.rgb*=mix((.80+.26*a)*(.88+.24*b),(.55+.9*c)*(.7+.6*b),gr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.13,.035)*(.5+c),gr*smoothstep(.60,.85,c*.7+b*.3)*.4); }' },
};
const INNER = { Gold: { emit: '' }, Wood: { rough: 'roughnessFactor*=.85+.3*texture2D(uN,vW.xz*.9).g;' } };
const mats = {};
function material(src, inn) {
  const n = src.name.split('.')[0]; let k = n; if (inn) k += '#'; if (mats[k]) return mats[k];
  const m = src.clone(); m.side = THREE.DoubleSide; m.emissive.set(0); m.emissiveMap = null; m.transparent = false; m.depthWrite = true; if (m.map) m.map.anisotropy = 8;
  m.userData.inn = !!inn; patch(m, { ...SHADE[n], ...INNER[n], inn });
  return mats[k] = m;
}
const slab = g => { if (!box.has(g)) { g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); box.set(g, new THREE.BoxGeometry(s.x, s.y, s.z).translate(c.x, c.y, c.z)); } return box.get(g); };      // 막돌 벽과 난간은 판 하나로 부딪힌다
const leaves = new Map(), shelf = g => { if (!leaves.has(g)) { const q = slab(g); q.computeBoundingBox(); const b = q.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), n = Math.ceil(s.y / .14); leaves.set(g, Array.from({ length: n - 1 }, (_, i) => new THREE.PlaneGeometry(s.x, s.z).rotateX(-Math.PI / 2).translate(c.x, b.min.y + s.y * (i + 1) / n, c.z))); } return leaves.get(g); };      // 공포를 대신하는 상자는 속이 비어 고양이가 들어앉으므로 14cm마다 판을 넣어 메운다
// kind: 0 절집, 1 둘레, 2 집 안(In 으로 시작하는 것은 가까이에서만 그린다)
let still; const inner = [], back = [[], []], walls = [], tiles = [], holy = [], box = new Map(); let hero;      // walls: 고양이가 부딪힐 벽, 계단, 담장, 마루 [도형, 행렬]   tiles: 올라설 지붕의 기와   holy: 타지 않을 석탑과 석등의 상자
const BLOCK = /^(Terrace|Corridor|Jahamun|Anyangmun|Beomyeongnu|Jwagyeongnu|Museoljeon|Dabotap|Seokgatap|StoneLantern|Pillar|Fence|Rubble|BackTerrace|YardStones|Terrain|Birojeon|Gwaneumjeon|Daeungjeon|Geungnakjeon|InDae|InGe|Bracket)(?!.*(Lantern\d*$|Figures))|^StoneLantern/;
async function load(data, kind) {
  const around = kind === 1;
  const g = await loadGlb(data, true), bins = new Map(), c = new THREE.Vector3(); g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => {
    if (!m.isMesh) return; c.setFromMatrixPosition(m.matrixWorld); const near = !around;
    let top = m; for (let o = m; o; o = o.parent) if (/^In(Dae|Ge)/.test(o.name)) top = o; const room = kind === 2 && /^In(Dae|Ge)/.exec(top.name), part = room ? -1 : -c.z > 45 ? 1 : c.x < -28 ? 2 : 0;
    let own = m; while (own.parent?.parent && own.parent.parent !== g.scene) own = own.parent; if (BLOCK.test(own.name)) { const M = m.matrixWorld.clone(), n = own.name; if (/^Tile/.test(m.material.name)) tiles.push([m.geometry, M]); else if (!/^(Lantern|Gold|Taeng)/.test(m.material.name) && !/^In.*Bracket/.test(n)) { const g = /^(Rubble|Fence|Bracket)/.test(n) ? slab(m.geometry) : m.geometry; walls.push(/^(Rubble|Fence)/.test(n) ? [g, M, Infinity, m.geometry] : [g, M]); if (/^Bracket/.test(n)) for (const p of shelf(m.geometry)) walls.push([p, M]); if (/^(Dabotap|Seokgatap|StoneLantern)/.test(n)) { g.computeBoundingBox(); holy.push(g.boundingBox.clone().applyMatrix4(M).expandByScalar(.1)); } } }
    const k = part + m.geometry.uuid + near; if (!bins.has(k)) bins.set(k, { g: m.geometry, m: material(m.material, kind === 2 && !!m.geometry.attributes.uv1), l: [], near, room, part }); bins.get(k).l.push(m.matrixWorld.clone());
  });
  for (const { g, m, l, near, room, part } of bins.values()) { const o = new THREE.InstancedMesh(g, m, l.length); l.forEach((x, i) => o.setMatrixAt(i, x)); o.computeBoundingSphere(); o.castShadow = near && !room; o.receiveShadow = true; o.renderOrder = around ? 3 : 0; scene.add(o); if (room) inner.push([o, room[1] === 'Dae' ? 0 : 1]); else if (part) { back[0].push(o); if (part === 1) back[1].push(o); } }
}

// ── 연등: 부처님오신날처럼 마당과 처마에 매단다
const lotus = new THREE.Group(); lotus.visible = false; scene.add(lotus);
{
  const R = rng(5), pts = []; for (let i = 0; i <= 8; i++) { const a = -1.32 + i / 8 * 2.64; pts.push(new THREE.Vector2(.30 * Math.cos(a), .255 * Math.sin(a))); }
  const g = new THREE.LatheGeometry(pts, 14), at = [], C = [[1, .10, .30], [1, .62, .06], [.10, .62, .16], [.06, .24, .90], [1, .07, .04]];
  for (let i = -8; i <= 8; i++) for (let j = 0; j < 25; j++) { const x = i * .74, y = 5 + j * .74; if (Math.hypot(x, y - 17.6) < 1.1) continue; at.push([x, y, ZC + 3.55 - .10 * Math.sin((j % 5) / 5 * Math.PI) - .08 * Math.sin((i + 8) % 4 / 4 * Math.PI), j % 5]); }
  for (let y = 9; y < 29; y += .9) for (const [x, s] of [[-20.6, 0], [21.8, 2]]) at.push([x, y, ZC + 2.02, Math.round(y / .9 + s) % 5]);
  for (let x = -19.5; x < 20; x += .9) if (Math.abs(x) > 5.5) at.push([x, 3.35, ZC + 2.02, Math.round((x + 30) / .9) % 5]);
  for (let i = -5; i <= 5; i++) for (let j = 0; j < 11; j++) at.push([-46.1 + i * .78, 4.4 + j * .78, ZG + 3.6, (j + 1) % 5]);
  for (let x = -68; x < 28; x += 1.15) at.push([x, -25.2, 2.75 + .22 * Math.cos((x + 68) / 11.5 * PI2), Math.round((x + 70) / 1.15) % 5]);
  const m = new THREE.InstancedMesh(g, std({ roughness: .75, side: THREE.DoubleSide }, { vpars: 'varying vec3 vL;', vert: 'vL=position;', pars: 'varying vec3 vL;', albedo: 'diffuseColor.rgb*=.80+.20*cos(atan(vL.z,vL.x)*28.);', emit: 'totalEmissiveRadiance+=(diffuseColor.rgb*.85+vec3(.16,.06,.015)*smoothstep(.22,-.2,vL.y))*uLamp*(.92+.08*sin(uT*2.+vI*40.))+diffuseColor.rgb*uSunCol*.10;' }), at.length), o = new THREE.Object3D(), col = new THREE.Color();
  at.forEach(([x, y, z, c], i) => { o.position.copy(P(x, y, z)); o.rotation.y = R() * 6; o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.setRGB(...C[c], THREE.LinearSRGBColorSpace)); }); m.castShadow = true; lotus.add(m);
  const poles = []; for (const x of [-6.3, 6.3]) for (const y of [4.6, 9.4, 14.2, 19, 23]) poles.push([x, y, ZC, 3.95]); for (const x of [-50.4, -41.8]) for (const y of [4, 8.3, 12.6]) poles.push([x, y, ZG, 3.95]); for (let x = -68; x < 30; x += 11.5) poles.push([x, -25.2, 0, 3.3]);
  const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04, .05, 1, 8).translate(0, .5, 0), std({ color: 0x5f7a5a, roughness: .7 }, {}), poles.length); poles.forEach(([x, y, z, h], i) => { o.position.copy(P(x, y, z)); o.rotation.set(0, 0, 0); o.scale.set(1, h, 1); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); }); lotus.add(pm);
}

// ── 화면 합성과 조작
const { comp, bloom } = makeComposer(renderer, scene, camera, .4, .55, .9);
const ctl = orbit(camera, renderer, { autoRotate: true, rotateSpeed: .55 });
const style = new Style({ comp, camera });
const wide = () => hero?.on ? hero.fov : still?.on ? still.fov : (keys.free ? within >= 0 : look(view) !== undefined) ? innerWidth < innerHeight ? 72 : keys.free ? 52 : VIEWS[view][5] ?? 52 : innerWidth < innerHeight ? 58 : 38;     // 집 안에서는 넓게 본다
let within = -1, seen = -2; const { px, size } = fitWindow({ renderer, comp, camera, fov: () => wide(), draw: () => draw() });
// 시점: [카메라, 바라볼 곳, 거리 범위, 좌우로 도는 폭(도). 0 이면 한 바퀴 돈다]
const VIEWS = {
  '석단 앞': [[-13, -42, 5.2], [-3.5, 0, 7.6], [12, 62], 22], '청운교·백운교': [[11.5, -26, 3.4], [.8, -7, 5.4], [9, 40], 40], '하늘에서': [[-58, -66, 66], [-14, 27, 5], [45, 230], 0], '두 탑': [[-24, -10, 21.5], [1.2, 18, 9.2], [12, 60], 20],
  '다보탑': [[-5.96, 9.64, 8.8], [11.25, 14.9, 11.8], [4, 22], 5], '석가탑': [[7.88, 9.05, 13.6], [-11.25, 14.9, 12.2], [4, 24], 5], '극락전 쪽': [[-36.5, -24.5, 4.6], [-46.2, 0, 6.6], [10, 60], 16],
  '대웅전 안': [[.75, 28.2, 9.95], [0, 36.9, 10.95], [3, 9.2], 7, 0], '삼존불 앞': [[1.5, 32.2, 10.3], [0, 36.9, 11.7], [3, 6.2], 12, 0], '문밖 두 탑': [[0, 29.35, 10.0], [0, 20, 10.6], [6, 10.8], 1.5, 0, 66], '극락전 안': [[-45.8, 17.0, 7.05], [-46.1, 22.7, 7.45], [2.6, 6.0], 8, 1]
};
const DOOR = [[0, 21, 10.2], [-46.1, 11, 7]], look = v => VIEWS[v][4];      // 집 안으로는 문 앞을 거쳐 드나든다
let fly = null, view = '석단 앞', base = 0, dir = -1;
const over = n => mode === '연등' && (n === '다보탑' || n === '석가탑');   // 연등에 탑이 가리지 않게 등 위에서 본다
// 세로 화면의 '문밖 두 탑'은 한쪽 탑을 바라본다
function go(n, instant) { hero?.leave(); const pose = still.view(n); if (pose) still.enter(n, instant); else still.leave('view'); let [p, t, [a, b]] = pose ? [...pose, [12, 62]] : VIEWS[n]; if (over(n)) { p = [p[0], 6.6, 17]; t = [t[0], t[1], 11]; } if (n === '문밖 두 탑' && innerWidth < innerHeight) { p = [-1.3, 30.4, 10.05]; t = [5.4, 21.4, 10.6]; } const was = roomAt(camera.position); view = pose ? '석단 앞' : n; keys.stop(); ctl.minDistance = 1; ctl.maxDistance = 400; const p1 = P(...p), t1 = P(...t); if (!pose && innerWidth < innerHeight && n !== '두 탑' && look(n) === undefined) p1.sub(t1).multiplyScalar(n.endsWith('탑') ? 1.12 : 1.35).add(t1); const to = look(view) ?? -1, mid = i => { const q = P(...DOOR[i]); return [q, P(DOOR[i][0], DOOR[i][1] + 9, DOOR[i][2])]; }, way = [];
  if (!instant && was !== to) { if (was >= 0) way.push(mid(was)); if (to >= 0) way.push(mid(to)); } way.push([p1, t1]); const [c, d] = way.shift(); fly = { ...flight(camera, ctl.target, c, d, instant), a, b, way, secs: way.length ? 2.7 / (way.length + 1) : 2.4 }; base = Math.atan2(p1.x - t1.x, p1.z - t1.z); markView(n); }
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
// 날씨. 명장면은 맑은 날에 맞춘 그림이라 그동안 걷는다. 무지개는 땅에서 보면 나무에 가리므로 마당과 석단이 함께 보이는 높은 자리로 옮긴다
const lampAt = (A, B) => { const l = A.distanceTo(B), n = Math.max(1, Math.round(l / 6)); return Array.from({ length: n }, (_, i) => [...A.clone().lerp(B, (i + .5) / n).toArray(), .35]); }, HALO = LIGHTS.filter(([A]) => A.y > 4).flatMap(([A, B]) => lampAt(A, B));      // 처마 밑과 회랑의 등
// 나무는 늦여름과 가을이 섞인 모습이라, 눈이 오는 만큼만 겨울로 옮긴다
const LEAF = [0, .3, .7, 0], grove = { setSeason: s => { const w = Array.isArray(s) ? s[3] : 0; wood.setSeason(LEAF.map((v, i) => i === 3 ? w : v * (1 - w))); }, set snow(v) { wood.snow = v; } };
const weather = makeWeather({ scene, camera, renderer, comp, ctl, U, sky: envLight, glow: { code: HEAD + 'vec3 wxGlow(vec3 w){ return lamps(w,vec3(0.,1.,0.))*1.4; }' }, lamps: () => HALO, trees: () => [grove], picked: () => still.leave('weather'), day: { get: () => clock, set: h => { clock = h; }, elevation },
  bow: () => { go('하늘에서', true); fly = null; return { eye: [62, 32, 20], to: [-6, 32, -8] }; },
  look: () => { if (hero.on || still.on || within >= 0 || fly) return false; turn(false); ctl.minDistance = .1; ctl.target.sub(camera.position).setLength(3).add(camera.position); return true; } });
// 명장면: 화면을 움직이면 앞의 화풍, 시각, 재생, 회전으로 돌아간다
still = new Scenes({ style, camera, ctl, scenes: SCENES, place: P, go, draw: () => draw(), tick: dt => { if (weather.live) { weather.jump(); apply(0); } life(dt, true); }, movers: () => folk.filter(o => !o.hide && o.at[2] > 8).map(o => [...o.at, 1.75]),
  hold: () => { const was = [playing, ctl.autoRotate], back = weather.aside(); setPlay(false); turn(false); return why => { if (why !== 'weather') back(); if (why === 'camera') fly = null; if (why !== 'play') setPlay(was[0]); if (why !== 'spin') turn(was[1]); }; } });
const spin = toggle('#views', '자동 회전', true, () => { still.leave('spin'); return ctl.autoRotate = !ctl.autoRotate; }), turn = on => { ctl.autoRotate = on; spin.setAttribute('aria-pressed', on); };
// 등불: 경관 조명 / 연등 / 달빛만
const MODES = { '경관 조명': [1, 0], '연등': [.85, 1], '달빛': [0, 0] }; let mode = MODES[q.get('l')] ? q.get('l') : '경관 조명', up = 1, lo = 0;
const press = () => mark('#colors button', b => b.dataset.c === mode);
for (const n in MODES) btn('#colors', n, () => { still.leave('light'); const o = over(view); mode = n; press(); if (o !== over(view)) go(view); shadowH = -9; if (S.lamp < .5) clock = 20; }).dataset.c = n; press();
let clock = q.has('t') ? +q.get('t') : 15.2, playing; const setPlay = timeBar({ playing: q.get('play') !== '0', onPlay: v => { playing = v; still.leave('play'); }, onHour: h => { clock = h; still.leave('hour'); } });
// 카메라가 건물과 땅 속으로 들어가지 않게 한다: [x0, x1, y0, y1, 아래, 위] (모델 좌표)
const SOLID = [[-7.6, 7.6, -5.9, 6.1, 6.5, 16.2], [-51.6, -40.4, -5.2, 5.4, 3.8, 12.2], [-27.5, -20, -7.2, 8.6, 6.8, 15.2], [21.2, 28.6, -7.2, 8.6, 6.8, 15.2], [-16.8, 16.2, 56, 74, 6.8, 17.5], [-20.5, 21.5, -3.2, 4.1, 0, 12.3], [21.2, 28.6, 8, 67, 0, 12.3], [-27.4, -20, 8, 67, 0, 12.3], [-20, 21.3, 28.4, 35.8, 9.4, 12.3], [-66.6, -27.4, -3.4, 4.1, 0, 9.5], [-66.6, -59.2, 0, 42, 0, 9.5], [-66, -27.4, 34.9, 42.4, 0, 9.5], ...ROOMS.flatMap(o => o.solid), [-29, 29.2, -8.6, -2, 0, 3.9], [-29, -19, -9.8, -2, 0, 4.2], [-7.6, 7.6, -11.4, -4, 0, 4.4], [-2.8, 2.8, -20.5, -11, 0, 3.4], [-27.6, 29.2, -2.2, 74, 0, 7.5], [-66.6, -27.6, -2.2, 42.6, 0, 4.7]];
const step = (x, y) => { for (const o of ROOMS) { const f = o.floor(x, y); if (f !== undefined) return f; } };      // 집 안의 마루와 앞 계단
const ground = (x, y) => step(x, y) !== undefined ? step(x, y) + 1.2 : Math.max(.6 - smooth(-34, -110, y) * 7, y > 110 || x > 40 ? 9 + Math.max(0, y - 100, (x - 40) * .8) * .42 : 0) + .7;
const blocked = v => { const x = v.x, y = -v.z, z = v.y; const r = roomAt(v); if (r >= 0) return ROOMS[r].solid.some(b => x > b[0] && x < b[1] && y > b[2] && y < b[3] && z > b[4] && z < b[5]); if (z < ground(x, y)) return true; for (const b of SOLID) if (x > b[0] && x < b[1] && y > b[2] && y < b[3] && z > b[4] && z < b[5]) return true; return false; };

const mix = (a, b, t) => a + (b - a) * t; let bright = 0;
// 집 안의 것은 안에서나 앞마당에서만, 안에서는 문으로 보이지 않는 뒤쪽을 그리지 않는다
function cull() {
  const p = camera.position, x = p.x, y = -p.z; within = roomAt(p); for (const [o, i] of inner) { const R = ROOMS[i]; o.visible = within === i || within < 0 && y < R.y - 2 && Math.hypot(x - R.x, y - R.y) < 58; }
  if (within !== seen) { if (seen >= 0) back[seen].forEach(o => { o.visible = true; }); if (within >= 0) back[within].forEach(o => { o.visible = false; }); seen = within; renderer.shadowMap.needsUpdate = within < 0; for (const [o] of inner) o.renderOrder = within < 0 ? 2 : /Gold|Face|Skin/.test(o.material.name) ? -2 : -1; }     // 가까운 것부터 그려 가려진 곳의 계산을 줄인다
  if (hero?.on) return; const f = wide(), near = within >= 0 ? .08 : .3; if (Math.abs(camera.fov - f) > .05 || camera.near !== near) { camera.fov += (f - camera.fov) * .09; camera.near = near; camera.updateProjectionMatrix(); }
}
function apply(dt = 0) {
  const hour = still.time(clock, dt); setHour(hour); weather.update(dt, S); follow(U, S, sun); const n = S.night; const [a, b] = MODES[still.on ? '경관 조명' : mode]; up += (a - up) * .08; lo += (b - lo) * .08; U.uUp.value = up; U.uLotus.value = lo; lotus.visible = b > 0;
  U.uSunCol.value.copy(S.col).multiplyScalar(S.power);
  sun.intensity = S.power * .95; sun.position.copy(S.sun).multiplyScalar(320).add(sun.target.position); moon.intensity = .42 * n * weather.through; if (Math.abs(hour - shadowH) > .035) { renderer.shadowMap.needsUpdate = true; shadowH = hour; }
  U.uSunOn.value = S.power > .02 ? 1 : 0; U.uDay.value.copy(S.hor).lerp(S.zen, .45).addScaledVector(S.col, S.power * .10).multiplyScalar(mix(.55, 1, bright)); U.uCan.value.set(1, .60, .29).multiplyScalar(mix(.55, 1.15, S.lamp));
  bright += ((within >= 0 ? 1 : 0) - bright) * .07; renderer.toneMappingExposure = (.98 + .30 * n) * mix(1, mix(1.9, 1.25, n), bright); bloom.strength = .05 + .20 * S.lamp;
  envLight(hour, .9 * weather.air);   // 반사와 간접광
  showTime(hour, phase(hour));
}
// ── 살아 움직이는 것: 불꽃과 향 연기, 스님과 절하는 사람과 관람객
const fire = flames(U, ROOM); scene.add(fire.root);
const N = Math.PI / 2, W = (r, x, y, h = 0) => [ROOMS[r].x + x, ROOMS[r].z + h, -(ROOMS[r].y + y)], Y = (x, y, z = ZC) => [x, z, -y], face = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const folk = [
  { kind: 'monk', act: 'kneel', at: W(0, 0, -1.40, .085), face: N }, { kind: 'hanbokF', at: W(0, -1.75, -1.35, .085), face: N, rite: 2 }, { kind: 'man', at: W(0, 1.75, -1.35, .085), face: N, rite: 11 }, { kind: 'woman', at: W(0, 4.0, -1.5, .085), face: N, rite: 17 }, { kind: 'dress', at: W(0, -4.35, -3.3), face: 1.15, act: 'look' }, { kind: 'child', at: W(0, -3.75, -3.35), face: 1.3, act: 'greet' },
  { kind: 'hanbokF', at: W(1, -1.45, -2.35, .085), face: N, rite: 6 }, { kind: 'man', at: W(1, 1.45, -2.35, .085), face: N, act: 'greet' },
  { kind: 'man', at: Y(5.6, 9.2), face: face([5.6, 9.2], [11.25, 14.4]), act: 'photo' }, { kind: 'woman', at: Y(6.9, 10.6), face: face([6.9, 10.6], [5.6, 9.2]) }, { kind: 'dress', at: Y(-6.2, 10.4), face: face([-6.2, 10.4], [-11.25, 14.4]), act: 'look' }, { kind: 'child', at: Y(-5.7, 9.9), face: face([-5.7, 9.9], [-11.25, 14.4]), act: 'look' }, { kind: 'hiker', at: Y(-1.6, 20.6), face: N, act: 'photo' }, { kind: 'woman', at: Y(3.0, 20.2), face: N, act: 'greet' }, { kind: 'man', at: Y(-14.2, 21.6), face: .4, act: 'talk' }, { kind: 'woman', at: Y(-13.2, 21.9), face: Math.PI + .3, act: 'talk' },
  { kind: 'monk', path: [Y(-17, 23), Y(-5, 22.4), Y(5, 22.4), Y(18, 23)], speed: .9, off: 0 }, { kind: 'woman', path: [Y(-4.5, 5.6), Y(4.5, 6), Y(5.4, 20), Y(17.5, 21), Y(18, 7.5), Y(6, 6.4)], loop: true }, { kind: 'man', path: [Y(4, 6), Y(-4.6, 6.4), Y(-5.2, 20.6), Y(-17, 21), Y(-17.6, 7.4)], loop: true }, { kind: 'child', path: [Y(4, 6), Y(-4.6, 6.4), Y(-5.2, 20.6), Y(-17, 21), Y(-17.6, 7.4)], loop: true }, { kind: 'traveler', path: [Y(-17, 6), Y(17, 6.6)] },
  { kind: 'woman', path: [Y(-41, 8, ZG), Y(-41, 11.8, ZG), Y(-51, 11.8, ZG), Y(-51, 7, ZG)], loop: true }, { kind: 'man', path: [Y(-55, 6, ZG), Y(-38, 7, ZG)] },
  { kind: 'man', at: Y(-7.5, -24.5, 0), face: 1.2, act: 'photo' }, { kind: 'hanbokF', at: Y(-6.2, -21.6, 0), face: -1.9 }, { kind: 'hanbokM', at: Y(-5.5, -21.7, 0), face: -1.9 }, { kind: 'woman', path: [Y(-26, -23, 0), Y(24, -22, 0)] }, { kind: 'man', path: [Y(-24, -22.4, 0), Y(26, -23, 0)] }, { kind: 'child', path: [Y(-22, -22, 0), Y(20, -22.6, 0)] }, { kind: 'dress', path: [Y(-60, -21, 0), Y(-14, -22.5, 0)] }, { kind: 'hiker', path: [Y(-58, -22, 0), Y(-20, -21.5, 0)] },
], people = new People(scene, std, folk, { near: 14, far: 170, cast: false });
const RITE = [['stand', 2.5], ['greet', 3.5], ['bow', 6], ['stand', 1.6], ['bow', 6], ['stand', 1.6], ['bow', 6.5], ['greet', 4.5]], LONG = RITE.reduce((a, r) => a + r[1], 0);      // 합장하고 세 번 절한다
// calm: 나무를 멈춰 둔다(명장면)
function life(dt, calm) {
  const p = camera.position, t = U.uT.value; for (const o of folk) if (o.rite !== undefined) { let k = (t + o.rite * 1.7) % LONG, i = 0; while (k > RITE[i][1]) k -= RITE[i++][1]; o.act = RITE[i][0]; }
  folk.forEach((o, i) => { o.hide = i < 6 ? !inner.some(([m, r]) => r === 0 && m.visible) : i < 8 ? !inner.some(([m, r]) => r === 1 && m.visible) : S.night > .6 && i % 3 !== 0; if (hero.on && Math.hypot(o.at[0] - p.x, o.at[2] - p.z) < .75) o.hide = true; });      // 고양이를 따라가는 카메라에 다리가 걸리지 않게 한다
  wood.root.visible = within < 0 || camera.matrixWorld.elements[10] < .72;      // 안에서 불단 쪽을 볼 때는 나무가 보이지 않는다
  if (wood.update(calm ? 0 : dt, camera)) renderer.shadowMap.needsUpdate = true; people.update(dt, p); fire.update(camera, inner);
}
// 고양이 모드. 나무줄기와 사람은 둥근 기둥으로 부딪힌다
const trunks = TREES.map(([, x, y, z, h]) => [x, z + 1, -y, .10 + h * .016, 2.2]);
// 석단을 멀리서 보다가 켜면 앞마당에서 청운교와 백운교를 올려다보며 시작한다
const YARD = { at: [7, .1, 40], yaw: 1.74, op: -.42 };
hero = new Character({ Hero: Cat, label: '고양이 모드', box: '#views', float: true, scene, camera, renderer, ctl, sun, std, comp, dim: () => within >= 0, solid: { meshes: () => [...walls, ...[...ROOMS.map(o => o.solid[o.solid.length - 2]), [-2.36, -1.94, -10.55, -6.7, -1, 3.75], [1.94, 2.36, -10.55, -6.7, -1, 3.75], ...[[-19.4, -7.35, -8.28, -8], [7.35, 29, -8.28, -8], [-28.9, -19.4, -9.58, -9.3], [-29.18, -28.9, -9.3, -2.4], [-19.4, -19.12, -9.3, -8], [29, 29.28, -8, 14]].map(b => [...b, -.2, 1.62])].map(([a, b, c, d, e, f]) => [new THREE.BoxGeometry(b - a, f - e, d - c).translate((a + b) / 2, (e + f) / 2, -(c + d) / 2), new THREE.Matrix4(), Infinity, null])],      // 불단에는 오르지 못하고, 백운교 옆벽 속의 좁은 틈과 아래 석단의 바위 틈은 메운다
   roofs: () => tiles, cell: 8, area: [-90, 60, -104, 62], round: (x, z, r) => [...trunks.filter(t => Math.hypot(t[0] - x, t[2] - z) < r), ...folk.filter(o => !o.hide && Math.hypot(o.at[0] - x, o.at[2] - z) < 6).map(o => [o.at[0], o.at[1] + .8, o.at[2], .22, 1.1])] },
  climb: (x, y, z, n) => { const p = new THREE.Vector3(x, y, z), q = p.clone().addScaledVector(n, .3), r = roomAt(q); return (r < 0 || r === 1 && q.z > -20.4) && !holy.some(b => b.containsPoint(p)); },      // 집 안의 벽과 불단, 석탑과 석등은 타지 않는다. 극락전 앞의 툇간은 바깥으로 본다
  off: (x, y, z) => holy.some(b => b.containsPoint(new THREE.Vector3(x, y - .05, z))), home: was => was.position.z > 34 || was.position.y > 40 ? YARD : null, start: () => YARD, limit: [-84, 54, -98, 56], low: .7, fall: -30, onStart: () => { still.leave('hero'); fly = null; keys.stop(); } });
const keys = moveKeys({ camera, ctl, ground: (x, z) => ground(x, -z), box: [-120, 70, -120, 120, 90], walk: 1.3, max: 30, reach: 25, can: () => !fly, onStart: () => { still.leave('camera'); turn(false); }, solid: blocked });
size(); let last = 0, reach = 1; const keep = new THREE.Vector3(), v = new THREE.Vector3();
function draw() { if (S.power <= .02) { renderer.shadowMap.needsUpdate = false; shadowH = -9; } comp.render(); }      // 해가 진 뒤에는 나무가 움직여도 그림자 지도를 굽지 않고, 해가 뜨면 꼭 다시 굽는다
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (still.frame(dt, !fly)) { requestAnimationFrame(frame); return; } U.uT.value += dt * (playing ? 3 : 1); if (playing) clock = (clock + dt * .55) % 24; apply(dt);
  if (hero.on) { hero.update(dt); cull(); life(dt); draw(); px.tick(dt); requestAnimationFrame(frame); return; }
  if (fly) { glide(fly, dt, fly.secs, camera, ctl.target, d => within >= 0 || roomAt(fly.p1) >= 0 ? 0 : Math.min(24, d * .35)); if (fly.u >= 1 && fly.way.length) { const [c, d] = fly.way.shift(); fly = { ...fly, ...flight(camera, ctl.target, c, d) }; } else if (fly.u >= 1) { ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; } }
  const arc = VIEWS[view][3]; if (arc) { let d = ctl.getAzimuthalAngle() - base; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d > arc * Math.PI / 180) dir = 1; if (d < -arc * Math.PI / 180) dir = -1; } else dir = -1;
  ctl.autoRotateSpeed = dir * (arc ? .32 : .8); ctl.maxPolarAngle = 1.88; const ar = ctl.autoRotate; if (fly) ctl.autoRotate = false; ctl.enabled = !fly; const g0 = ground(camera.position.x, -camera.position.z), low = camera.position.y - g0; keys.move(dt); ctl.update(); if (keys.free && low < 1) { const g = ground(camera.position.x, -camera.position.z) - g0; if (g && Math.abs(g) < .6) { camera.position.y += g; ctl.target.y += g; } } ctl.autoRotate = ar;
  // 바라볼 곳에서 카메라까지 가다가 막히면 그 앞에 멈춘다
  keep.copy(camera.position); if (!fly && !keys.free && !q.has('cam') && look(view) === undefined) { let ok = 1; for (let i = 14; i <= 60; i++) { v.lerpVectors(ctl.target, keep, i / 60); if (i / 60 * keep.distanceTo(ctl.target) > 3.2 && blocked(v)) { let free = false; for (let j = i + 1; j <= 60 && !free; j++) { v.lerpVectors(ctl.target, keep, j / 60); free = j === 60 && !blocked(v); } if (free) break; ok = (i - 1) / 60; break; } } reach += (ok - reach) * (ok < reach ? .5 : .06); camera.position.lerpVectors(ctl.target, keep, reach); }
  cull(); life(dt); draw(); camera.position.copy(keep);
  px.tick(dt);
  requestAnimationFrame(frame);
}
const wood = new Trees(scene, (o, p) => std(o, { ...p, roof: true }), TREES.map(([kind, x, y, z, h]) => ({ kind, at: [x, z, -y], h })), { sun, season: LEAF, detail: .75 });
wood.root.traverse(o => { o.renderOrder = 4; });     // 건물, 산, 나무, 하늘 차례로 그려 가려진 잎의 계산을 줄인다
await Promise.all([load(templeGlb, 0), load(aroundGlb, 1), load(insideGlb, 2)]); go(VIEWS[q.get('v')] || still.view(q.get('v')) ? q.get('v') : '석단 앞', true); camera.position.copy(fly.p1); ctl.target.copy(fly.t1); ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(P(c[0], c[1], c[2])); ctl.target.copy(P(c[3], c[4], c[5])); fly = null; ctl.autoRotate = false; ctl.minDistance = .5; } [up, lo] = MODES[mode]; cull(); bright = within >= 0 ? 1 : 0; camera.fov = wide(); camera.updateProjectionMatrix(); life(0); apply(); const { rest } = await warm(renderer, scene, camera, comp, { draw }); if (still.on) await still.open(); else draw(); renderer.getContext().finish();
if (import.meta.env.VITE_TEST) window.__scene = { hero, weather, px, still, go, walls, ctl, keys, roomAt, style, renderer, comp, scene, camera, wood, people, inner, fire, U };
ready(); rest.then(() => hero.prepare()); if (hero.want) hero.start(hero.want === '2'); requestAnimationFrame(frame);
