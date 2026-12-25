import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { fbm, ridged, smooth, noiseTex, rng } from './noise.js';
import { S, setHour, phase } from './day.js';
import templeGlb from './temple.glb.gz?inline';
import aroundGlb from './around.glb.gz?inline';
import { moveKeys } from '../../../../shared/move-keys.js';

const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), PI2 = Math.PI * 2;
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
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
const U = { uN: { value: noiseTex }, uSun: { value: S.sun }, uHor: { value: S.hor }, uZen: { value: S.zen }, uGlow: { value: S.glow }, uCloudCol: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Vector3() }, uNight: { value: 0 }, uLamp: { value: 0 }, uUp: { value: 1 }, uLotus: { value: 0 }, uT: { value: 0 },
  uE: { value: gridE }, uD: { value: gridD } };
const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunCol; uniform float uNight,uLamp,uUp,uLotus,uT; uniform mediump sampler3D uE,uD;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/3000.,1.2)); float a=max(dot(v/d,uSun),0.); return mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*.82,f); }
vec3 lamps(vec3 w, vec3 n){ if(uLamp<.01) return vec3(0.); vec3 g=(w+n*.35-vec3(${G0.toArray()}))/vec3(${GS.toArray()}); vec3 s=vec3(0.); if(all(greaterThan(g,vec3(0.)))&&all(lessThan(g,vec3(1.)))){ vec3 e=texture(uE,g).rgb, d=texture(uD,g).rgb*2.-1.; s=e*(max(dot(n,d),0.)*.9+.12); }
  float cy=exp(-pow(length(w.xz-vec2(0.,-14.))/15.,2.))*smoothstep(6.,8.,w.y)*exp(-max(w.y-10.5,0.)*.35); s+=vec3(1.,.42,.24)*cy*uLotus*.5*(.6+.4*max(n.y,-n.y*.3)); return s*uLamp*mix(.16,1.,uUp); }
`;
// 기본 재질에 색(albedo)과 발광(emit) 코드를 끼워 넣고 안개를 바꾼다. vW: 월드 위치, vN0: 월드 법선
function patch(m, { pars = '', vpars = '', vert = '', albedo = '', emit = '', leaf = false }) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0; varying float vI;\n' + vpars).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w=vec4(transformed,1.); vec3 n=objectNormal; vI=0.;
      #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n; vI=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);
      #endif
      vW=(modelMatrix*w).xyz; vN0=normalize(mat3(modelMatrix)*n); ${vert} }`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0; varying float vI;\n' + HEAD + pars).replace('#include <color_fragment>', '#include <color_fragment>\n' + albedo)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ vec3 nW=normalize(vN0)${leaf ? '' : '*(gl_FrontFacing?1.:-1.)'}; totalEmissiveRadiance+=diffuseColor.rgb*lamps(vW,nW)*1.25; }\n` + emit).replace('#include <fog_fragment>', 'gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);');
    if (leaf) f = f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    s.fragmentShader = f;
  }; m.customProgramCacheKey = () => pars + vpars + vert + albedo + emit + leaf; return m;
}
const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);

// ── 하늘: 노을, 해, 달, 별, 흐르는 구름
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 vD;\n${HEAD}
  float den(vec2 p){ float a=texture2D(uN,p*.055).r,b=texture2D(uN,p*.19+.3).g,c=texture2D(uN,p*.6+.7).b,d=texture2D(uN,p*1.9).r; return smoothstep(.47,.76,a*.55+b*.27+c*.13+d*.07); }
  void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.); vec3 c=mix(uHor,uZen,sqrt(y));
    c=mix(c,uGlow,(pow(s,4.)*.5+pow(s,40.)*.4)*(.3+.7*exp(-5.*y)));
    vec2 p=d.xz/(y+.13)+vec2(uT*.010,uT*.004); float k=den(p), lit=clamp(k-den(p+normalize(uSun.xz+1e-4)*.13)*.75,0.,1.), a=k*smoothstep(0.,.2,d.y)*.85;
    vec3 g=floor(d*210.), f=fract(d*210.)-.5; float r=h21(g.xy+g.z*17.3); float st=step(.985,r)*smoothstep(.34,.0,length(f))*(.7+.3*sin(uT*2.+r*900.))*pow(h21(g.yz+g.x*3.1),3.); c+=vec3(.9,.95,1.)*st*uNight*smoothstep(.04,.35,y)*5.*(1.-a);
    c=mix(c,mix(mix(uZen,uHor,.55),uCloudCol,clamp(lit*1.5+.12,0.,1.)),a);
    c+=(uGlow+vec3(.3))*9.*smoothstep(.99972,.99988,s)*smoothstep(-.012,.004,d.y)*(1.-a);
    vec3 mo=normalize(vec3(.46,.42,-.62)); float m=dot(d,mo), q=texture2D(uN,(d.xz+d.y)*7.).r; c+=(vec3(.95,.93,.85)*(.55+q*.6)*smoothstep(.99985,.99990,m)*1.6+vec3(.10,.12,.18)*pow(max(m,0.),900.))*uNight*(1.-a);
    c=mix(c,uHor*.85,smoothstep(0.,-.03,d.y)); gl_FragColor=vec4(c,1.); }` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.geometry, skyMat)); envScene.children[0].frustumCulled = false; const pmrem = new THREE.PMREMGenerator(renderer); let env = null, envH = -99;
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 62, bottom: -62, near: 60, far: 640 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.target.position.copy(P(-17, 14, 6)); scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.35, .62, .55); scene.add(moon); renderer.shadowMap.autoUpdate = false; let shadowH = -9;

// ── 먼 산줄기와 들판 (분위기를 위해 만든 것)
{
  const A = 160, rs = []; for (let r = 420; r < 9000; r *= 1.06) rs.push(r); const p = [], idx = [], n = rs.length;
  for (let i = 0; i <= A; i++) for (const r of rs) { const a = (i % A) / A * PI2, x = r * Math.cos(a), z = r * Math.sin(a); p.push(x, r < 480 ? -40 : -9 + smooth(900, 3800, r) * (ridged(x * .00042 + 3, z * .00042 + 8, 5) * 720 - 120) * (.45 + .55 * smooth(-.6, .8, -Math.sin(a) + Math.cos(a) * .5)), z); }
  for (let i = 0; i < A; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  scene.add(new THREE.Mesh(g, std({ roughness: 1, side: THREE.DoubleSide }, { albedo: 'float n0=texture2D(uN,vW.xz*.0021).r,n1=texture2D(uN,vW.xz*.017).g; diffuseColor.rgb=mix(mix(vec3(.030,.046,.018),vec3(.10,.060,.022),n0*n1*1.5),vec3(.16,.14,.065)*(.6+n1*.8),smoothstep(20.,-8.,vW.y)*.8);' })));
}

// ── Blender 에서 만든 모델: 같은 형상은 묶어서 한 번에 그린다
const STONE = `{ vec3 an=abs(vN0); vec2 su=an.y>.6?vW.xz:(an.x>an.z?vW.zy:vW.xy); float a=texture2D(uN,su*.045).r, b=texture2D(uN,su*.31+.4).g, c=texture2D(uN,vec2(su.x*.8,su.y*.07)).b; diffuseColor.rgb*=(.84+.32*b)*mix(vec3(1.),vec3(.62,.60,.56),smoothstep(.52,.80,a*.6+c*.5)*(an.y>.6?.35:.7))*mix(vec3(1.),vec3(1.10,.98,.80),smoothstep(.45,.75,b)*.6); }`;
const HUES = `vec3 fall(float k){ return k<.30?vec3(.62,.055,.022):k<.52?vec3(.80,.20,.030):k<.72?vec3(.82,.46,.055):k<.86?vec3(.36,.36,.065):vec3(.45,.10,.03); }`;
const SHADE = {
  Stone: { albedo: STONE }, Paint: { albedo: 'diffuseColor.rgb*=.86+.28*texture2D(uN,vec2(vW.x+vW.z,vW.y*.4)*.5).r;' }, Dan: {}, Gold: { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.55;' },
  Tile: { albedo: '{ float a=texture2D(uN,vW.xz*.035).r, b=texture2D(uN,vW.xz*.5).g; diffuseColor.rgb*=mix(vec3(.88,.90,.94),vec3(1.12,1.06,.94),a)*(.80+.4*b); }' },
  Lamp: { emit: 'totalEmissiveRadiance+=vec3(1.,.62,.28)*uLamp*4.;' },
  Ground: { albedo: '{ float a=texture2D(uN,vW.xz*.021).r, b=texture2D(uN,vW.xz*.23).g, c=texture2D(uN,vW.xz*.41+a).b*.6+texture2D(uN,vW.zx*.093).a*.4, gr=step(diffuseColor.r,diffuseColor.g); diffuseColor.rgb*=mix((.80+.26*a)*(.88+.24*b),(.55+.9*c)*(.7+.6*b),gr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.13,.035)*(.5+c),gr*smoothstep(.60,.85,c*.7+b*.3)*.4); }' },
  Bark: { albedo: 'diffuseColor.rgb*=.6+.8*texture2D(uN,vec2(vW.x+vW.z,vW.y*.35)*.9).g;' },
};
const LEAF = { pine: 'diffuseColor.rgb*=mix(vec3(.82,.92,.9),vec3(1.25,1.12,.8),vI);', farpine: 'diffuseColor.rgb*=mix(vec3(.62,.60,.62),vec3(.98,.84,.62),vI);', maple: 'diffuseColor.rgb*=fall(vI)*1.45*mix(.8,1.2,texture2D(uN,vW.xz*.12+vW.y*.09).r);', far: 'diffuseColor.rgb*=mix(fall(fract(vI*1.31+.12))*vec3(.55,.66,.85),mix(vec3(.23,.21,.065),vec3(.15,.18,.055),vI),step(.56,fract(vI*7.7)));', bush: '' };
const mats = {}, BOX = [];
function material(src, mesh) {
  const n = src.name.split('.')[0]; let k = n; if (n === 'Leaf') k = /^FarPine/.test(mesh) ? 'farpine' : /^FarMaple/.test(mesh) ? 'far' : /Maple/.test(mesh) ? 'maple' : /Pine/.test(mesh) ? 'pine' : 'bush'; if (mats[k]) return mats[k];
  const m = src.clone(); m.side = THREE.DoubleSide; m.emissive.set(0); m.emissiveMap = null; m.transparent = false; m.depthWrite = true; if (m.map) m.map.anisotropy = 8;
  if (n === 'Leaf') { m.alphaTest = .38; m.alphaToCoverage = true; m.envMapIntensity = .7; patch(m, { pars: HUES, albedo: LEAF[k], leaf: true, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*(.10+.22*pow(max(dot(normalize(vW-cameraPosition),uSun),0.),2.));' }); } else patch(m, SHADE[n] ?? {});
  return mats[k] = m;
}
async function load(data, around) {
  const b = atob(data.slice(data.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  const raw = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), g = await new GLTFLoader().parseAsync(raw, ''), bins = new Map(), c = new THREE.Vector3(); g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => {
    if (!m.isMesh) return; let name = m.name; for (let o = m; o; o = o.parent) if (/^(Far)?(Pine|Maple)|^Bush/.test(o.name)) name = o.name; c.setFromMatrixPosition(m.matrixWorld); const far = /^Far/.test(name), tree = around && /Pine|Maple|Bush/.test(name), near = !around || tree && !far && c.x > -95 && c.x < 55 && c.z > -85 && c.z < 60;
    const k = m.geometry.uuid + (far ? Math.floor((Math.atan2(c.z, c.x) / PI2 + .5) * 8) : near); if (!bins.has(k)) bins.set(k, { g: m.geometry, m: material(m.material, name), l: [], near }); bins.get(k).l.push(m.matrixWorld.clone());
  });
  for (const { g, m, l, near } of bins.values()) { const o = new THREE.InstancedMesh(g, m, l.length); l.forEach((x, i) => o.setMatrixAt(i, x)); o.computeBoundingSphere(); o.castShadow = near; o.receiveShadow = true; scene.add(o); }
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
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .55, .9); comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass());
const ctl = new OrbitControls(camera, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, enablePan: false, autoRotate: true, zoomSpeed: .7, rotateSpeed: .55 });
let ratio = Math.min(devicePixelRatio, 1.5); function size() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 58 : 38; const lift = $('#panel').offsetHeight * .42; camera.setViewOffset(w, h, 0, lift, w, h); camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); } addEventListener('resize', size);
// 시점: [카메라, 바라볼 곳, 거리 범위, 좌우로 도는 폭(도). 0 이면 한 바퀴 돈다]
const VIEWS = {
  '석단 앞': [[-13, -42, 5.2], [-3.5, 0, 7.6], [12, 62], 22], '청운교·백운교': [[11.5, -26, 3.4], [.8, -7, 5.4], [9, 40], 40], '하늘에서': [[-58, -66, 66], [-14, 27, 5], [45, 230], 0], '두 탑': [[-24, -10, 21.5], [1.2, 18, 9.2], [12, 60], 20],
  '다보탑': [[-5.96, 9.64, 8.8], [11.25, 14.9, 11.8], [4, 22], 5], '석가탑': [[7.88, 9.05, 13.6], [-11.25, 14.9, 12.2], [4, 24], 5], '극락전 쪽': [[-36.5, -24.5, 4.6], [-46.2, 0, 6.6], [10, 60], 16]
};
let fly = null, view = '석단 앞', base = 0, dir = -1;
const over = n => mode === '연등' && (n === '다보탑' || n === '석가탑');   // 연등에 탑이 가리지 않게 등 위에서 본다
function go(n, instant) { let [p, t, [a, b]] = VIEWS[n]; if (over(n)) { p = [p[0], 6.6, 17]; t = [t[0], t[1], 11]; } view = n; keys.stop(); ctl.minDistance = 1; ctl.maxDistance = 400; const p1 = P(...p), t1 = P(...t); if (innerWidth < innerHeight && n !== '두 탑') p1.sub(t1).multiplyScalar(n.endsWith('탑') ? 1.12 : 1.35).add(t1); fly = { p0: camera.position.clone(), t0: ctl.target.clone(), p1, t1, u: instant ? 1 : 0, a, b }; base = Math.atan2(p1.x - t1.x, p1.z - t1.z); document.querySelectorAll('#views button[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === n)); }
const btn = (box, label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => fn(b); $(box).append(b); return b; };
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
const spin = btn('#views', '자동 회전', b => { ctl.autoRotate = !ctl.autoRotate; b.setAttribute('aria-pressed', ctl.autoRotate); }); spin.setAttribute('aria-pressed', true);
// 등불: 경관 조명 / 연등 / 달빛만
const MODES = { '경관 조명': [1, 0], '연등': [.85, 1], '달빛': [0, 0] }; let mode = MODES[q.get('l')] ? q.get('l') : '경관 조명', up = 1, lo = 0;
const press = () => document.querySelectorAll('#colors button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === mode));
for (const n in MODES) btn('#colors', n, () => { const o = over(view); mode = n; press(); if (o !== over(view)) go(view); shadowH = -9; if (S.lamp < .5) hour = 20; }).dataset.c = n; press();
let hour = q.has('t') ? +q.get('t') : 15.2, playing = q.get('play') !== '0'; const range = $('#hour'), play = $('#play');
const setPlay = v => { playing = v; play.textContent = v ? '정지' : '재생'; play.setAttribute('aria-pressed', v); }; setPlay(playing); play.onclick = () => setPlay(!playing); range.oninput = () => { hour = +range.value % 24; setPlay(false); };
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } });
// 카메라가 건물과 땅 속으로 들어가지 않게 한다: [x0, x1, y0, y1, 아래, 위] (모델 좌표)
const SOLID = [[-7.6, 7.6, -5.9, 6.1, 6.5, 16.2], [-11.3, 11.3, 24, 43.8, 6.5, 18.6], [-54.5, -37.7, 13.3, 29.8, 4, 14], [-51.6, -40.4, -5.2, 5.4, 3.8, 12.2], [-27.5, -20, -7.2, 8.6, 6.8, 15.2], [21.2, 28.6, -7.2, 8.6, 6.8, 15.2], [-16.8, 16.2, 56, 74, 6.8, 17.5], [-20.5, 21.5, -3.2, 4.1, 0, 12.3], [21.2, 28.6, 8, 67, 0, 12.3], [-27.4, -20, 8, 67, 0, 12.3], [-20, 21.3, 28.4, 35.8, 9.4, 12.3], [-66.6, -27.4, -3.4, 4.1, 0, 9.5], [-66.6, -59.2, 0, 42, 0, 9.5], [-66, -27.4, 34.9, 42.4, 0, 9.5], [-29, 29.2, -8.6, -2, 0, 3.9], [-29, -19, -9.8, -2, 0, 4.2], [-7.6, 7.6, -11.4, -4, 0, 4.4], [-2.8, 2.8, -20.5, -11, 0, 3.4], [-27.6, 29.2, -2.2, 74, 0, 7.5], [-66.6, -27.6, -2.2, 42.6, 0, 4.7]];
const ground = (x, y) => Math.max(.6 - smooth(-34, -110, y) * 7, y > 110 || x > 40 ? 9 + Math.max(0, y - 100, (x - 40) * .8) * .42 : 0) + .7;
const blocked = v => { const x = v.x, y = -v.z, z = v.y; if (z < ground(x, y)) return true; for (const b of SOLID) if (x > b[0] && x < b[1] && y > b[2] && y < b[3] && z > b[4] && z < b[5]) return true; return false; };

function apply() {
  setHour(hour); const n = U.uNight.value = S.night; U.uLamp.value = S.lamp; const [a, b] = MODES[mode]; up += (a - up) * .08; lo += (b - lo) * .08; U.uUp.value = up; U.uLotus.value = lo; lotus.visible = b > 0;
  U.uCloudCol.value.copy(S.col).multiplyScalar(Math.min(1.05, S.power * .32)).addScaledVector(S.glow, .4).addScaledVector(S.hor, .35).addScalar(.01); U.uSunCol.value.copy(S.col).multiplyScalar(S.power);
  sun.color.setRGB(S.col.x, S.col.y, S.col.z, THREE.LinearSRGBColorSpace); sun.intensity = S.power * .95; sun.castShadow = S.power > .02; sun.position.copy(S.sun).multiplyScalar(320).add(sun.target.position); moon.intensity = .42 * n; if (Math.abs(hour - shadowH) > .035) { renderer.shadowMap.needsUpdate = true; shadowH = hour; }
  renderer.toneMappingExposure = .98 + .30 * n; bloom.strength = .05 + .20 * S.lamp;
  if (Math.abs(hour - envH) > .25) { const e = pmrem.fromScene(envScene, .02, .1, 10); env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = .9; envH = hour; }   // 반사와 간접광
  range.value = hour; const mm = Math.floor(hour * 60); $('#clock b').textContent = String(Math.floor(mm / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(mm % 60 / 10) * 10).padStart(2, '0'); $('#clock span').textContent = phase(hour);
}
const keys = moveKeys({ camera, ctl, ground: (x, z) => ground(x, -z), box: [-120, 70, -120, 120, 90], walk: 1.6, max: 30, reach: 25, can: () => !fly, onStart: () => { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); }, solid: blocked });
size(); let last = 0, slow = 0, fast = 0, frames = 0, reach = 1; const keep = new THREE.Vector3(), v = new THREE.Vector3();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; U.uT.value += dt * (playing ? 3 : 1); if (playing) hour = (hour + dt * .55) % 24; apply();
  if (fly) { fly.u = Math.min(1, fly.u + dt / 2.4); const k = fly.u * fly.u * (3 - 2 * fly.u); camera.position.lerpVectors(fly.p0, fly.p1, k); camera.position.y += Math.sin(k * Math.PI) * Math.min(24, fly.p0.distanceTo(fly.p1) * .35); ctl.target.lerpVectors(fly.t0, fly.t1, k); if (fly.u >= 1) { ctl.minDistance = fly.a; ctl.maxDistance = fly.b; fly = null; } }
  const arc = VIEWS[view][3]; if (arc) { let d = ctl.getAzimuthalAngle() - base; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d > arc * Math.PI / 180) dir = 1; if (d < -arc * Math.PI / 180) dir = -1; } else dir = -1;
  ctl.autoRotateSpeed = dir * (arc ? .32 : .8); ctl.maxPolarAngle = 1.88; const ar = ctl.autoRotate; if (fly) ctl.autoRotate = false; ctl.enabled = !fly; keys.move(dt); ctl.update(); ctl.autoRotate = ar;
  // 바라볼 곳에서 카메라까지 가다가 막히면 그 앞에 멈춘다
  keep.copy(camera.position); if (!fly && !keys.free && !q.has('cam')) { let ok = 1; for (let i = 14; i <= 60; i++) { v.lerpVectors(ctl.target, keep, i / 60); if (i / 60 * keep.distanceTo(ctl.target) > 3.2 && blocked(v)) { let free = false; for (let j = i + 1; j <= 60 && !free; j++) { v.lerpVectors(ctl.target, keep, j / 60); free = j === 60 && !blocked(v); } if (free) break; ok = (i - 1) / 60; break; } } reach += (ok - reach) * (ok < reach ? .5 : .06); camera.position.lerpVectors(ctl.target, keep, reach); }
  comp.render(); camera.position.copy(keep); frames++;
  if (frames > 40 && !document.hidden) { slow = slow * .95 + (dt > .024 ? 1 : 0) * .05; if (slow > .7 && ratio > .75) { ratio = Math.max(.75, ratio - .25); slow = fast = 0; size(); } fast = dt < .0185 ? fast + dt : Math.max(0, fast - dt * 4); if (fast > 8 && ratio < Math.min(devicePixelRatio, 1.5)) { ratio += .25; fast = -30; size(); } }   // 느리면 해상도를 낮추고, 여유가 이어지면 되돌린다
  requestAnimationFrame(frame);
}
await Promise.all([load(templeGlb, false), load(aroundGlb, true)]); go(VIEWS[q.get('v')] ? q.get('v') : '석단 앞', true); camera.position.copy(fly.p1); ctl.target.copy(fly.t1); if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); camera.position.copy(P(c[0], c[1], c[2])); ctl.target.copy(P(c[3], c[4], c[5])); fly = null; ctl.autoRotate = false; ctl.minDistance = .5; } [up, lo] = MODES[mode]; apply(); comp.render(); renderer.getContext().finish();
$('#msg').classList.add('done'); requestAnimationFrame(frame); window.__bulguksa = { get ratio() { return ratio; }, get hour() { return hour; }, info: renderer.info, camera, ctl };
