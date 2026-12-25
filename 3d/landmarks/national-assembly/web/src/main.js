import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise, fbm, ridged, smooth, noiseTex } from './noise.js';
import { S, setHour, phase, geo } from './day.js';
import glb from '../../national_assembly.glb?inline';
import { moveKeys } from '../../../../shared/move-keys.js';

const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), PI2 = Math.PI * 2;
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 1, 42000);

// 앞마당과 기단의 가로등 위치(모델과 같은 값). 밤에 바닥에 빛 웅덩이를 만든다.
const LAMPS = []; for (const s of [-1, 1]) { for (let y = -300; y < -128; y += 21) if (Math.abs(y + 223) > 24) LAMPS.push([s * 11, -y]); for (let x = 30; x < 96; x += 21) LAMPS.push([s * x, 121]); for (const [x, y] of [[46, -60], [60, -60], [78, -60], [78, -30], [78, 30], [78, 60], [52, 60], [31, 60]]) LAMPS.push([s * x, -y]); LAMPS.push([s * 15.5, 92.5]); }
// ── 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
const U = { uN: { value: noiseTex }, uSun: { value: S.sun }, uHor: { value: S.hor }, uZen: { value: S.zen }, uGlow: { value: S.glow }, uCloudCol: { value: new THREE.Vector3() }, uNight: { value: 0 }, uLamp: { value: 0 }, uCity: { value: 0 }, uLate: { value: 0 }, uTw: { value: new THREE.Vector3(.8, 1, .92) }, uBeacon: { value: 0 }, uT: { value: 0 }, uSeason: { value: new THREE.Vector3(1, 0, 0) }, uL: { value: LAMPS.map(p => new THREE.Vector2(...p)) } };
const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw,uSeason; uniform float uNight,uLamp,uCity,uLate,uBeacon,uT;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/7600.,1.2)); float a=max(dot(v/d,uSun),0.); return mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*.85,f); }
`;
const POOL = `uniform vec2 uL[${LAMPS.length}]; float pool(vec3 w){ float s=0.; for(int i=0;i<${LAMPS.length};i++){ vec2 d=w.xz-uL[i]; s+=1./(1.+dot(d,d)*.085); } return min(s,1.6); }\n`;
// 기본 재질에 색(albedo)과 발광(emit) 코드를 끼워 넣고 안개를 바꾼다. vW: 월드 위치, vN0: 월드 법선
function patch(m, { pars = '', vpars = '', vert = '', pre = '', albedo = '', emit = '' }) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0;\n' + vpars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + pre).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
      #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
      #endif
      vW=(modelMatrix*w).xyz; vN0=normalize(mat3(modelMatrix)*n); ${vert} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0;\n' + HEAD + pars).replace('#include <color_fragment>', '#include <color_fragment>\n' + albedo)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emit).replace('#include <fog_fragment>', 'gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);');
  }; m.customProgramCacheKey = () => pars + pre + vert + albedo + emit; return m;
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
    vec3 mo=normalize(vec3(-.62,.42,-.40)); float m=dot(d,mo), q=texture2D(uN,(d.xz+d.y)*7.).r; c+=(vec3(.95,.93,.85)*(.55+q*.6)*smoothstep(.99985,.99990,m)*1.6+vec3(.10,.12,.18)*pow(max(m,0.),900.))*uNight*(1.-a);
    c=mix(c,uHor*.85,smoothstep(0.,-.03,d.y)); gl_FragColor=vec4(c,1.); }` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.geometry, skyMat)); envScene.children[0].frustumCulled = false; const pmrem = new THREE.PMREMGenerator(renderer); let env = null, envH = -99;
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 230, bottom: -230, near: 100, far: 1500 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .25; sun.target.position.set(0, 10, 95); scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(-.62, .6, .5); scene.add(moon); renderer.shadowMap.autoUpdate = false; let shadowH = -9;
const R = rng(8), o = new THREE.Object3D(), V2 = (a, b) => new THREE.Vector2(a, b);

// ── 한강과 샛강: 남쪽 기슭을 (동, 북)미터로 대략 적고 건물 좌표로 돌린다
const SB = [[-9000, 4600], [-4000, 2300], [-2500, 1650], [-1600, 1150], [-1000, 800], [-500, 560], [-23, 419], [241, 365], [529, 250], [1000, 30], [1700, -420], [2600, -950], [4000, -1450], [7000, -1500], [11000, -900]], NB = SB.map(([e, n], i) => [e + 420, n + 1080 + 120 * Math.sin(i * 1.7)]);
const lerpY = (P, e) => { let i = 0; while (i < P.length - 2 && e > P[i + 1][0]) i++; const [a, b] = [P[i], P[i + 1]], u = Math.min(1, Math.max(0, (e - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * u; };
const EN = (x, z) => [x * .7884 + z * .6151, x * .6151 - z * .7884];                       // (x, z) -> (동, 북)
const ribbon = (pts, w, y, closed) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, y, z)), closed), n = Math.ceil(c.getLength() / 12), p = [], ix = [], uv = []; for (let i = 0; i <= n; i++) { const a = c.getPointAt(i / n), t = c.getTangentAt(i / n); p.push(a.x - t.z * w / 2, y, a.z + t.x * w / 2, a.x + t.z * w / 2, y, a.z - t.x * w / 2); uv.push(0, i * 12, w, i * 12); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); g.userData = { curve: c }; return g; };
const waterMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
  fragmentShader: `varying vec3 vW;\n${HEAD}
  void main(){ vec3 v=vW-cameraPosition; float d=length(v); v/=d; vec2 p=vW.xz; float fl=1./(1.+d*.0045);
    vec2 n=(texture2D(uN,p*.021+uT*.006).rg-.5)+(texture2D(uN,p*.0061-uT*.003).gb-.5)*.35+(texture2D(uN,mat2(.8,.6,-.6,.8)*p*.083+uT*.013).br-.5)*1.1; vec3 N=normalize(vec3(n.x*.22*fl,1.,n.y*.22*fl)); vec3 r=reflect(v,N); r.y=abs(r.y);
    float F=.03+.97*pow(1.-max(dot(-v,N),0.),5.); vec3 c=mix(mix(uHor,uZen,sqrt(r.y))*.95,uGlow,pow(max(dot(r,uSun),0.),6.)*.4); vec3 deep=vec3(.030,.055,.058)*(uHor*1.1+.02)+vec3(.0,.002,.004);
    vec3 col=mix(deep,c,clamp(F*1.15+.06,0.,1.)); col+=uGlow*pow(max(dot(r,uSun),0.),260.)*5.*step(.0,uSun.y);
    // 밤: 강 건너 불빛이 물 위에 길게 늘어진 모양. 보는 방향의 각도로 줄무늬를 만든다.
    float an=atan(v.x,v.z)*190.+n.x*.45; float k=h21(vec2(floor(an),3.)), k2=h21(vec2(floor(an*.37),9.)); float st=smoothstep(.5,.0,abs(fract(an)-.5))*step(.45,k)*(.3+k2)*2.6*pow(texture2D(uN,vec2(an*.013,d*.009-uT*.012)).r,2.2);
    st*=.55; col+=mix(vec3(1.,.55,.22),mix(vec3(.6,.8,1.),vec3(1.,.85,.6),k2),step(.7,fract(k*7.)))*st*uCity*1.5*(.15+F)*smoothstep(.30,.02,-v.y)*smoothstep(3600.,900.,d);
    gl_FragColor=vec4(hazed(col,vW),1.); }` }), saetMat = waterMat.clone(); saetMat.uniforms = U; saetMat.fragmentShader = waterMat.fragmentShader.replace('*st*uCity*1.5', '*st*uCity*.35');
{
  const p = [], ix = [], es = []; for (let e = -8800; e < 11000; e += 130) es.push(e);
  es.forEach((e, i) => { const a = geo(e, lerpY(SB, e)), b = geo(e, lerpY(NB, e)); p.push(a[0], -4, a[1], b[0], -4, b[1]); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, waterMat); m.frustumCulled = false; scene.add(m);
}
const SAET = [[-900, 760], [-640, 360], [-430, -80], [-320, -330], [-60, -760], [520, -1300], [1300, -1850], [2400, -1950], [3300, -1500]].map(([e, n]) => geo(e, n)); const saet = ribbon(SAET, 46, -.12); scene.add(new THREE.Mesh(saet, saetMat));
const distTo = (pts, x, z) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(x - ax - dx * u, z - az - dz * u)); } return m; };
// 물가까지의 거리(+ 는 뭍)
const bank = (x, z) => { const [e, n] = EN(x, z), s = lerpY(SB, e) - n, t = n - lerpY(NB, e); return Math.max(s, t) * .85; };

// ── 땅과 길. 벚꽃길(여의서로)은 의사당 뒤를 감싸고 돈다.
const YJ = [[-520, 520], [-345, 250], [-218, -24], [-164, -180], [-86, -264], [-2, -279], [52, -252], [112, -162], [148, -120], [208, -66], [286, 30], [352, 102], [420, 170], [520, 250]];
const ground = std({ roughness: .95 }, { pars: POOL, albedo: `float n0=texture2D(uN,vW.xz*.004).r, n1=texture2D(uN,vW.xz*.03).g, n2=texture2D(uN,vW.xz*.31).b; float far=smoothstep(700.,1500.,length(vW.xz)); vec3 gs=mix(vec3(.050,.066,.020),vec3(.115,.115,.045),n0*.6+n1*.5); gs=mix(gs,gs*vec3(1.35,.92,.6),uSeason.z);
      diffuseColor.rgb=mix(gs*(.86+.22*n2),mix(vec3(.10,.10,.095),vec3(.17,.17,.155),n0),far*.8);`, emit: 'totalEmissiveRadiance+=vec3(1.,.58,.30)*uCity*(.018+.05*smoothstep(.45,.8,texture2D(uN,vW.xz*.0013).r))*smoothstep(250.,900.,length(vW.xz)); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.68,.4)*uLamp*(.16+pool(vW)*1.3)*smoothstep(520.,260.,length(vW.xz));' });
{
  // 물 자리를 비운 땅: 기슭을 따라 두 조각, 둑 비탈
  const strip = (P, dir, far) => { const p = [], ix = []; let i = 0; for (let e = -8800; e < 11000; e += 130) { const n = lerpY(P, e); [[n, -5], [n + dir * 7, -1.2], [n + dir * 40, -.32], [n + dir * 900, -.32], [n + dir * far, -.32]].forEach(([y, h]) => { const a = geo(e, y); p.push(a[0], h, a[1]); }); if (i) for (let k = 0; k < 4; k++) { const a = i * 5 + k, b = a - 5; ix.push(b, a, b + 1, b + 1, a, a + 1); } i++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(20) < 0) { g.index.array.reverse(); g.computeVertexNormals(); } const m = new THREE.Mesh(g, ground); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); };
  strip(SB, -1, 14000); strip(NB, 1, 14000);
  const road = std({ roughness: .9 }, { pars: POOL, albedo: `float a0=texture2D(uN,vW.xz*.05).r; diffuseColor.rgb=vec3(.060,.060,.062)*(.8+.45*a0);`, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.36)*uLamp*(.55+pool(vW)*1.6);' });
  const add = (g, y) => { const m = new THREE.Mesh(g, road); m.receiveShadow = true; scene.add(m); return m; };
  const flat = (x0, x1, z0, z1, y = -.06) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); return add(g); };
  flat(-101, 101, 119.2, 127); flat(-117, -103, -112, 334); flat(103, 117, -112, 334); flat(-103, 103, -112, -96, -.07); flat(-103, 103, 318, 334, -.07); flat(-1500, 700, 345, 375, -.05); flat(-22, 22, 375, 3200, -.055); flat(-60, -34, 334, 345, -.055); flat(34, 60, 334, 345, -.055); const r1 = ribbon(YJ, 15, -.09); add(r1);
  for (let k = 1; k < 7; k++) flat(-1500, 1500, 375 + k * 190, 375 + k * 190 + 20, -.10); for (const x of [-620, -330, 330, 640, 980]) flat(x - 9, x + 9, 375, 1900, -.11);
  const mark = new THREE.MeshStandardMaterial({ color: 0xb9b6a8, roughness: .9 }), marks = []; const mk = (x, z, w, d, y = -.02) => marks.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z)); for (let x = -90; x < 95; x += 9) mk(x, 123.1, 3, .16); for (const s of [-110, 110]) for (let z = -100; z < 330; z += 9) mk(s, z, .16, 3); for (let z = 385; z < 1500; z += 9) for (const x of [-11, 11]) mk(x, z, .18, 3); for (let x = -10; x < 10.5; x += 1.4) mk(x, 123.1, .7, 6.4);
  // 뒤편 주차 칸과 옆 주차장
  for (let x = -84; x < 85; x += 2.7) mk(x, -93.5, .12, 5); const mm = new THREE.Mesh(mergeGeometries(marks), patch(mark, {})); mm.receiveShadow = true; scene.add(mm);
  const cars = [], C = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(1.8, .75, 4.4).translate(0, .65, 0), new THREE.BoxGeometry(1.55, .6, 2.3).translate(0, 1.28, -.15)].map(g => g.toNonIndexed())), std({ roughness: .3, metalness: .3 }, { pars: '', albedo: 'if(vN0.y<.5&&vW.y>.98) diffuseColor.rgb=vec3(.02);' }), 90), cc = [0xd9d9d9, 0x1b1c1f, 0x7c8086, 0xf2f2f2, 0x24345a, 0x5a1c1c];
  for (let i = 0; i < 90; i++) { const back = i < 46; o.position.set(back ? -82.6 + 2.7 * Math.floor(R() * 61) : (R() < .5 ? -1 : 1) * (100.6 + R()), -.1, back ? -93.4 : -80 + R() * 380); o.rotation.set(0, back ? 0 : 0, 0); o.scale.setScalar(1); o.updateMatrix(); C.setMatrixAt(i, o.matrix); C.setColorAt(i, new THREE.Color(cc[Math.floor(R() * 6)])); } C.castShadow = C.receiveShadow = true; C.frustumCulled = false; scene.add(C);
  // 한강공원: 물가의 산책길 두 줄, 요트 계류장
  for (const off of [34, 150]) { const pts = []; for (let e = -2600; e <= 2600; e += 160) pts.push(geo(e, lerpY(SB, e) - off - 14 * Math.sin(e * .009))); add(ribbon(pts, off < 60 ? 5 : 9, -.2)); }
  { const hull = [], white = new THREE.MeshStandardMaterial({ color: 0xe8e9e6, roughness: .4 }); const r = rng(4); for (let i = 0; i < 34; i++) { const e = -190 + (i % 17) * 11, n = lerpY(SB, e) + (i < 17 ? 26 : 52), [x, z] = geo(e, n), a = 1.0 + (r() - .5) * .1, L = 7 + r() * 5; const pt = (g, y, dz = 0) => hull.push(g.translate(0, y, dz).rotateY(a).translate(x, -4, z).toNonIndexed()); pt(new THREE.CylinderGeometry(1.5, .9, 1.5, 8).scale(1, 1, L / 3), .7); pt(new THREE.BoxGeometry(1.8, .9, L * .3), 1.8, .6); if (r() < .6) pt(new THREE.CylinderGeometry(.05, .07, 11, 5), 6.5, -.6); }
    for (const k of [39]) for (let e = -200; e < 0; e += 20) { const [x, z] = geo(e + 10, lerpY(SB, e + 10) + k); hull.push(new THREE.BoxGeometry(21, .4, 2.4).rotateY(-.62 + 1.57 - 1.2).translate(x, -3.7, z).toNonIndexed()); } const m = new THREE.Mesh(mergeGeometries(hull), patch(white, { emit: 'totalEmissiveRadiance+=vec3(1.,.8,.55)*uCity*.05;' })); m.frustumCulled = false; scene.add(m); }
  // 국회 운동장
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), std({ roughness: .95 }, { albedo: 'vec2 f=vec2(vW.x+50.,vW.z+183.); float r=length(vec2(max(abs(f.x)-38.,0.),f.y)); vec3 c=r<31.?vec3(.05,.16,.04)*(.85+.3*step(.5,fract(f.x/11.))):vec3(.26,.075,.045); if(abs(r-31.)<.3||(abs(f.x)<.12&&r<31.)||abs(length(f)-9.)<.12) c=vec3(.6); if(r>41.) discard; diffuseColor.rgb=c;' })); pit.rotation.x = -Math.PI / 2; pit.scale.set(164, 84, 1); pit.position.set(-50, -.12, -183); pit.receiveShadow = true; scene.add(pit);
}
// ── 산줄기: 북쪽(북한산)이 높고 남쪽(관악산)이 그다음
{
  const A = 420, Rr = [6500, 7600, 8800, 10200, 12000, 14500, 18000], p = [], ix = [], n = Rr.length;
  for (let i = 0; i <= A; i++) for (const r of Rr) { const a = i / A * PI2, e = r * Math.cos(a), nn = r * Math.sin(a), [x, z] = geo(e, nn), up = .5 + .5 * Math.sin(a), k = Math.pow(up, 2.2) * .95 + .42 * Math.exp(-Math.pow((a - 4.95) / .35, 2)) + .10; p.push(x, -5 + smooth(6500, 11500, r) * k * (180 + 950 * ridged(e * .00026 + 3, nn * .00026 + 8, 5)), z); }
  for (let i = 0; i < A; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(3) < 0) { g.index.array.reverse(); g.computeVertexNormals(); } const m = new THREE.Mesh(g, std({ color: 0x1d2a1c, roughness: 1, side: THREE.DoubleSide }, {})); m.frustumCulled = false; scene.add(m);
}
// ── 건물: 상자마다 창문 격자를 셰이더로 그린다. aS: 폭, 높이, 깊이, 난수(정수부 = 모양)
const cityMat = std({ roughness: .65 }, {
  vpars: 'attribute vec4 aS; varying vec3 vB; varying float vR;', vert: 'vB=vec3(abs(normal.x)>.5?(position.z+.5)*aS.z:(position.x+.5)*aS.x,(position.y+.5)*aS.y,abs(normal.y)); vR=aS.w;', pars: 'varying vec3 vB; varying float vR;',
  albedo: `float ty=floor(vR), rr=fract(vR); vec2 cs=ty<1.?vec2(3.6,3.4):ty<2.?vec2(1.5,3.9):vec2(3.3,4.0); vec2 gu=vB.xy/cs, gf=fract(gu); float wall=1.-step(.5,vB.z), cd=distance(vW,cameraPosition), fd=smoothstep(900.,2600.,cd);
    float win=ty>=3.?0.:ty<1.?step(.2,gf.x)*step(gf.x,.86)*step(.26,gf.y)*step(gf.y,.82):ty<2.?step(.08,gf.x)*step(.22,gf.y):step(.34,gf.x)*step(gf.x,.92)*step(.16,gf.y); win*=wall; float avg=ty>=3.?0.:ty<1.?.37:ty<2.?.72:.49;
    vec3 body=ty<1.?mix(vec3(.24,.23,.21),vec3(.56,.54,.50),fract(rr*13.7)):ty<2.?(rr>.9?vec3(.42,.27,.10):mix(vec3(.12,.17,.20),vec3(.22,.28,.31),rr)):vec3(.50,.47,.42); vec3 gl=ty<2.&&ty>=1.?(rr>.9?vec3(.32,.19,.06):vec3(.05,.09,.12)):vec3(.05,.065,.08);
    diffuseColor.rgb=mix(body*(vB.z>.5?.8:1.),gl,mix(win*.9,wall*avg*.8,fd));`,
  emit: `float amt=uCity*(ty>=1.&&ty<2.?.42:.10+.42*pow(fract(rr*7.3),1.6))*(1.-.55*uLate); float on=step(h21(floor(gu*(ty>=1.&&ty<2.?vec2(.34,1.):vec2(1.)))+floor(rr*977.)),amt); totalEmissiveRadiance+=mix(vec3(1.,.62,.30),vec3(.80,.90,1.),step(.55,fract(rr*31.7)))*mix(win*on*(ty>=2.?.55:1.1),wall*amt*avg*.8*(.3+1.4*h21(floor(gu/3.)+rr*91.)),fd); totalEmissiveRadiance+=vec3(1.,.5,.2)*uCity*.16*exp(-max(vB.y,0.)*.16)*wall;` });
const boxes = (list, shadow) => { const g = new THREE.BoxGeometry(1, 1, 1), at = new Float32Array(list.length * 4), m = new THREE.InstancedMesh(g, cityMat, list.length); list.forEach(([x, z, w, d, h, r, k], i) => { o.position.set(x, h / 2 - 1.5, z); o.rotation.set(0, r, 0); o.scale.set(w, h + 3, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); at.set([w, h + 3, d, k], i * 4); }); g.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 4)); m.frustumCulled = false; m.castShadow = m.receiveShadow = !!shadow; scene.add(m); };
// 경내 건물: 위성 사진과 지도에서 잰 자리에 단순한 덩어리로 둔다. [x0, x1, z0, z1, 높이]
const NEAR = [[-160, -122, 158, 308, 40], [-275, -160, 280, 308, 40], [-275, -160, 158, 186, 40], [-221, -145, 36, 58, 20], [-221, -145, 90, 112, 20], [-221, -199, 58, 90, 20], [-167, -145, 58, 90, 20], [134, 214, 190, 275, 28], [226, 286, 196, 262, 33], [330, 378, 225, 290, 12]];
{
  boxes([...NEAR.map(([a, b, c, d, h], i) => [(a + b) / 2, (c + d) / 2, b - a, d - c, h, 0, 2 + .13 * i % .9]), ...NEAR.map(([a, b, c, d, h], i) => [(a + b) / 2, (c + d) / 2, (b - a) * .55, (d - c) * .5, h + 3.5, 0, 3.2])], true);
  const rot = new THREE.Mesh(new THREE.CylinderGeometry(33, 33, 26, 72, 6), std({ roughness: .6 }, { albedo: 'float b=step(.35,fract(vW.y/4.3))*step(abs(vN0.y),.5); diffuseColor.rgb=mix(vec3(.50,.47,.42),vec3(.05,.07,.085),b*step(.12,fract(atan(vN0.z,vN0.x)*14.)));', emit: 'float cz=step(.35,fract(vW.y/4.3))*step(abs(vN0.y),.5); totalEmissiveRadiance+=vec3(1.,.8,.5)*cz*uCity*.6*step(.6,h21(floor(vec2(atan(vN0.z,vN0.x)*14.,vW.y/4.3))));' })); rot.position.set(258, 11.5, 229); rot.castShadow = true; scene.add(rot);
  const L = [], T = [[1290, -640, 46, 46, 333, 1.35], [1215, -575, 44, 44, 256, 1.42], [1010, -760, 48, 40, 284, 1.2], [930, -690, 44, 36, 185, 1.5], [1040, -650, 42, 36, 176, 1.6], [660, -1150, 46, 44, 246, 1.3], [2300, -1340, 62, 40, 249, 1.95], [1540, -470, 40, 40, 157, 1.1], [1590, -400, 40, 40, 157, 1.12], [1850, -900, 34, 34, 200, .4], [1900, -960, 34, 34, 186, .4], [1110, -1180, 44, 30, 148, 1.25], [900, -980, 40, 30, 132, 1.7], [760, -720, 46, 34, 98, 1.05], [141, -626, 120, 60, 22, 2.4]];
  T.forEach(([e, n, w, d, h, k]) => { const [x, z] = geo(e, n); L.push([x, z, w, d, h, 0, k]); });
  const clear = (x, z, r) => L.slice(0, T.length).every(t => Math.hypot(t[0] - x, t[1] - z) > r);
  // 여의도 서쪽 상업 지구: 의사당대로와 나란한 격자, 대부분 40m 안팎
  for (let gx = -1180; gx < 1500; gx += 47) for (let gz = 398; gz < 2300; gz += 45) {
    const x = gx + (R() - .5) * 8, z = gz + (R() - .5) * 6; if (Math.abs(x) < 46 || (gz - 375) % 190 < 34 && gz > 420 || [-620, -330, 330, 640, 980].some(a => Math.abs(a - x) < 28)) continue; const b = bank(x, z), [e, n] = EN(x, z); if (b < 330 || distTo(SAET, x, z) < 95 || e < -260 && n < 0) continue;
    if (x > 560 && x < 840 || !clear(x, z, 62) || R() < .10) continue;                                    // 가운데 빈 띠는 여의도공원
    const apt = z > 1700 || x > 1050, h = apt ? 34 + R() * 26 : z < 800 ? 28 + R() * 20 : 34 + R() * 34 + (R() < .22 ? 50 * R() : 0); L.push([x, z, apt ? 42 : 29 + R() * 10, apt ? 14 : 27 + R() * 9, h, 0, (R() < .3 && !apt ? 1 : 0) + R() * .89]); }
  // 강 건너 마포·합정과 샛강 너머 영등포·당산
  for (let i = 0; i < 26000; i++) { const r = 700 + Math.pow(R(), .8) * 6300, a = R() * PI2, x = r * Math.cos(a), z = r * Math.sin(a), b = bank(x, z), [e, n] = EN(x, z); if (b < 90 || distTo(SAET, x, z) < 110 || fbm(x * .0011 + 7, z * .0011, 3) < .24) continue; const north = n > lerpY(NB, e); let west = false; if (!north) { let best = 1e9, sg = 0; for (let k = 0; k < SAET.length - 1; k++) { const [ax, az] = SAET[k], [bx, bz] = SAET[k + 1], mx = (ax + bx) / 2, mz = (az + bz) / 2, d = Math.hypot(x - mx, z - mz); if (d < best) { best = d; sg = (bx - ax) * (z - az) - (bz - az) * (x - ax); } } west = sg > 0; if (!west) continue; }
    const d = noise(x * .0016 + 31, z * .0016 + 4), ap = R() < .25; let h = ap ? 38 + R() * 38 : 9 - Math.log(R() * R() + 1e-5) * 6 * (.4 + 1.6 * d * d) + (R() < .03 && d > .5 ? R() * 90 : 0); L.push([x, z, ap ? 46 : 12 + R() * 20, ap ? 13 : 11 + R() * 15, h, .3 + Math.round(noise(x * .0012, z * .0012 + 50) * 5) * .32, (h > 80 ? 1 : 0) + R() * .89]); }
  boxes(L); window.__city = L.length;
  // 파크원의 붉은 모서리 기둥
  const red = new THREE.MeshStandardMaterial({ color: 0x9c1f22, roughness: .5 }), rg = []; for (const [e, n, w, , h] of T.slice(0, 2)) { const [x, z] = geo(e, n); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rg.push(new THREE.BoxGeometry(5, h + 6, 5).translate(x + a * w / 2, h / 2, z + b * w / 2)); } scene.add(new THREE.Mesh(mergeGeometries(rg), patch(red, { emit: 'totalEmissiveRadiance+=vec3(1.,.08,.05)*uCity*.25;' })));
}
// ── 다리: 서강대교(붉은 아치), 당산철교, 양화대교. 위치와 모양은 대략이다.
{
  const conc = [], redd = [], lamp = []; const bridge = (a, b, w, y, step, arch) => { const [ax, az] = geo(...a), [bx, bz] = geo(...b), L = Math.hypot(bx - ax, bz - az), an = Math.atan2(bx - ax, bz - az), P = (g, s, off = 0, h = 0) => g.rotateY(an).translate(ax + (bx - ax) * s + Math.cos(an) * off, h, az + (bz - az) * s - Math.sin(an) * off);
      conc.push(P(new THREE.BoxGeometry(w, 2.6, L), .5, 0, y)); for (let s = step / 2; s < L; s += step) { conc.push(P(new THREE.CylinderGeometry(2.2, 2.6, y + 6, 10), s / L, -w * .28, y / 2 - 3), P(new THREE.CylinderGeometry(2.2, 2.6, y + 6, 10), s / L, w * .28, y / 2 - 3)); } for (let s = 20; s < L; s += 38) for (const k of [-1, 1]) lamp.push([ax + (bx - ax) * s / L + Math.cos(an) * k * w * .46, y + 9, az + (bz - az) * s / L - Math.sin(an) * k * w * .46]);
      if (arch) for (const k of [-1, 1]) { const c = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(k * w * (.42 - .16 * Math.sin(i / 12 * Math.PI)), y + 1 + 30 * Math.sin(i / 12 * Math.PI), (i / 12 - .5) * 150))); redd.push(P(new THREE.TubeGeometry(c, 30, 1.5, 6), .56)); for (let i = 1; i < 14; i++) { const t = i / 14, h = 30 * Math.sin(t * Math.PI); redd.push(P(new THREE.CylinderGeometry(.18, .18, h, 4).translate(k * w * .38, h / 2, (t - .5) * 150), .56, 0, y)); } } };
  bridge([610, 150], [1010, 1420], 29, 15, 60, true); bridge([-900, 700], [-560, 1950], 13, 16, 50); bridge([-1060, 780], [-740, 2040], 28, 13, 45); bridge([2050, -640], [2500, 560], 26, 14, 50);
  const cm = new THREE.Mesh(mergeGeometries(conc.map(g => g.toNonIndexed())), std({ color: 0x8f8d86, roughness: .8 }, { emit: 'totalEmissiveRadiance+=vec3(1.,.6,.28)*uCity*.16*step(9.,vW.y);' })), rm = new THREE.Mesh(mergeGeometries(redd.map(g => g.toNonIndexed())), std({ color: 0xa8281f, roughness: .5 }, { emit: 'totalEmissiveRadiance+=vec3(1.,.16,.08)*uCity*.5;' })); cm.frustumCulled = rm.frustumCulled = false; scene.add(cm, rm);
  // 가로등 불빛: 다리, 벚꽃길, 의사당대로, 강변
  const c = new THREE.CatmullRomCurve3(YJ.map(([x, z]) => new THREE.Vector3(x, 7, z))); for (let i = 0; i <= 60; i++) { const p = c.getPointAt(i / 60); lamp.push([p.x, 6.6, p.z]); } for (let z = 390; z < 2400; z += 34) for (const x of [-24, 24]) lamp.push([x, 9, z]); for (let e = -2600; e < 3000; e += 42) { const [x, z] = geo(e, lerpY(NB, e) + 30), [x2, z2] = geo(e, lerpY(SB, e) - 60); lamp.push([x, 9, z]); if (e < -330 || e > 420) lamp.push([x2, 9, z2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lamp.flat(), 3)); const pm = new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uPx; varying float vK; varying vec3 vW; void main(){ vW=position; vec4 p=modelViewMatrix*vec4(position,1.); float s=uPx*1.6/-p.z; vK=min(1.,s/2.); gl_PointSize=max(s,2.); gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform float uCity; varying float vK; varying vec3 vW; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.66,.34)*2.4*smoothstep(.5,.1,r)*uCity*sqrt(vK),1.); }' });
  const pts = new THREE.Points(g, pm); pts.frustumCulled = false; scene.add(pts); pts.onBeforeRender = () => { pm.uniforms.uPx.value = renderer.getDrawingBufferSize(V2(0, 0)).y / Math.tan(camera.fov * Math.PI / 360) / 2; };
}
// ── 나무: 덩어리 잎 + 줄기. aK 0 잎, 1 줄기. 가장자리를 노이즈로 뜯어 잎처럼 보이게 한다.
{
  const leafy = `float l0=texture2D(uN,vW.xz*.013).r, l1=texture2D(uN,vec2(vW.x+vW.y*.7,vW.z-vW.y*.5)*.13).g, l2=texture2D(uN,vec2(vW.x-vW.y*.6,vW.z+vW.y*.8)*.47).b, l3=texture2D(uN,vec2(vW.x+vW.y,vW.z-vW.y)*1.3).r; float lf=l1*.35+l2*.4+l3*.25; vec3 bark=vec3(.115,.070,.048);
    if(vK<.5){ float e=abs(dot(normalize(vN0),normalize(cameraPosition-vW))); if(e<(l3*.55+l2*.45-.22)*.95&&distance(vW,cameraPosition)<700.) discard; }`;
  const emit = 'float gl=exp(-max(vH-1.,0.)*.12); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.42)*uLamp*LIT*gl;';
  const mk = (col, lit) => { const m = std({ roughness: .9, envMapIntensity: .55 }, { vpars: 'attribute float aK; varying float vK; varying float vH;', vert: 'vK=aK; vH=position.y;', pars: 'varying float vK; varying float vH;', albedo: leafy + `diffuseColor.rgb=mix(${col},bark,step(.5,vK));`, emit: emit.replace('LIT', lit) }); return m; };
  const shade = '*(.42+.58*smoothstep(1.5,8.,vH))*(.55+.8*lf)';
  const M = { pine: mk(`mix(vec3(.022,.052,.020),vec3(.050,.090,.030),l0)${shade}`, '.42'), leaf: mk(`(mix(vec3(.058,.108,.022),vec3(.105,.135,.032),l0)*uSeason.x+mix(vec3(.030,.068,.016),vec3(.065,.105,.022),l0)*uSeason.y+mix(vec3(.30,.115,.018),vec3(.36,.25,.030),l0)*uSeason.z)${shade}`, '.26'),
    cherry: mk(`(mix(vec3(.78,.47,.53),vec3(.88,.68,.70),l0)*(.72+.42*lf)*(.6+.4*smoothstep(2.,7.,vH))*uSeason.x+mix(vec3(.040,.085,.018),vec3(.075,.12,.024),l0)*(.55+.8*lf)*uSeason.y+mix(vec3(.34,.060,.020),vec3(.40,.17,.026),l0)*(.55+.8*lf)*uSeason.z)`, '(.45-.12*uSeason.x)') };
  const K = (g, k) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.setAttribute('aK', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); return g; };
  const tree = (kind, seed, n, det) => { const r = rng(seed * 77 + 5), gs = [], sp = { pine: [2.1, 5.6, 3.2, 1.55, .5], leaf: [1.7, 4.4, 3.6, 1.75, .9], cherry: [2.5, 3.9, 1.9, 1.75, .8] }[kind];
    for (let k = 0; k < n; k++) { const a = k * 2.4 + r(), d = sp[0] * Math.sqrt((k + .4) / n) * 1.25, cy = sp[1] + sp[2] * (1 - (k + .5) / n * .9) * (.7 + .5 * r()), rad = sp[3] * (.75 + .5 * r()) * (n < 5 ? 1.5 : 1), g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, nn = g.attributes.normal, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const s = .76 + .5 * noise(v.x * 1.7 + v.z + k * 9 + 20, v.y * 1.9 - v.z * .9 + 20); p.setXYZ(i, v.x * rad * s + d * Math.cos(a), v.y * rad * s * sp[4] + cy, v.z * rad * s + d * Math.sin(a)); nn.setXYZ(i, ...v.multiplyScalar(.75).add(new THREE.Vector3(d * Math.cos(a) * .12, .25, d * Math.sin(a) * .12)).normalize()); } gs.push(K(g, 0)); }
    const h = sp[1] + sp[2] * .6; gs.push(K(new THREE.CylinderGeometry(.10, .22, h, 6, 3, true).translate(0, h / 2, 0), 1)); if (det) for (let k = 0; k < 4; k++) { const a = k * 1.7 + r(), l = 2.6; gs.push(K(new THREE.CylinderGeometry(.04, .09, l, 4, 1, true).translate(0, l / 2, 0).rotateZ(.85).rotateY(a).translate(0, h * .55, 0), 1)); } return mergeGeometries(gs); };
  const put = (kind, list, det = 1, n = 9, shadow = true) => { const V = 3, bins = Array.from({ length: V }, () => []); list.forEach((t, i) => bins[i % V].push(t)); bins.forEach((b, k) => { if (!b.length) return; const m = new THREE.InstancedMesh(tree(kind, k + 1, n, det), M[kind], b.length); b.forEach(([x, z, s, y = -.3], i) => { o.position.set(x, y, z); o.rotation.set(0, R() * PI2, 0); o.scale.set(s, s * (.88 + R() * .28), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }); };
  const pine = [], leaf = [], cherry = [], wood = [], jit = a => (R() - .5) * a;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) pine.push([s * (37 + R() * 46), 73 + R() * 15, .95 + R() * .4]);
    for (let z = 134; z < 312; z += 6.4) { pine.push([s * (90 + jit(8)), z + jit(3), 1.05 + R() * .4]); if (R() < .6) pine.push([s * (81 + jit(6)), z + jit(4), .9 + R() * .4]); }
    for (let z = -100; z < 330; z += 8.5) { leaf.push([s * (121 + jit(2)), z + jit(2), 1 + R() * .4]); if (z < 60) leaf.push([s * 99.5, z, .75 + R() * .2]); }
    for (let x = 64; x < 700; x += 10) leaf.push([s * x, 340 + jit(2), 1.1 + R() * .4], [s * x, 380 + jit(1), 1 + R() * .3]);
    for (let z = 392; z < 1500; z += 11) leaf.push([s * 27, z, 1.05 + R() * .4]);
    for (let x = 14; x < 95; x += 7) leaf.push([s * x, -117 + jit(2), .9 + R() * .4]);
  }
  for (let i = 0; i < 26; i++) pine.push([(R() < .5 ? -1 : 1) * (62 + R() * 38), 336 + R() * 6, 1 + R() * .4]);
  const cv = new THREE.CatmullRomCurve3(YJ.map(([x, z]) => new THREE.Vector3(x, 0, z))), CL = cv.getLength(); for (let s = 0; s < CL; s += 7.6) for (const k of [-1, 1, 1.75]) { if (k > 1 && R() < .4) continue; const p = cv.getPointAt(s / CL), t = cv.getTangentAt(s / CL); cherry.push([p.x + t.z * k * 11 + jit(2), p.z - t.x * k * 11 + jit(2), 1.05 + R() * .45]); }
  const inBox = (x, z, m) => NEAR.some(([a, b, c, d]) => x > a - m && x < b + m && z > c - m && z < d + m) || Math.hypot(x - 258, z - 229) < 42;
  for (let i = 0; i < 9000 && wood.length < 2100; i++) { const x = -760 + R() * 1500, z = -560 + R() * 900, b = bank(x, z), dy = distTo(YJ, x, z); if (b < 14 || dy < 24 || distTo(SAET, x, z) < 32 || inBox(x, z, 10)) continue; if (Math.abs(x) < 128 && z > -128) continue; if (Math.abs(x + 50) < 90 && Math.abs(z + 183) < 50) continue; if (z > 330) continue; if (fbm(x * .011 + 40, z * .011, 3) < (b < 160 ? .47 : .43)) continue; wood.push([x, z, .95 + R() * .6]); }
  for (let i = 0; i < 900; i++) { const x = 566 + R() * 268, z = 400 + R() * 1200; if (bank(x, z) > 60) wood.push([x, z, 1 + R() * .5]); }
  // 밤섬
  const isl = []; for (let i = 0; i < 620; i++) { const t = R() * 2 - 1, w = Math.sqrt(1 - t * t) * 95 * (R() * 2 - 1), [x, z] = geo(1120 + t * 520 + w * .25, 480 - t * 300 + w); isl.push([x, z, 1 + R() * .6, -3.4]); }
  { const g = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, ground); const [x, z] = geo(1120, 480); m.position.set(x, -3.2, z); m.scale.set(610, 1, 120); const [ax, az] = geo(520, -300); m.rotation.y = -Math.atan2(az, ax); scene.add(m); }
  put('pine', pine); put('leaf', leaf); put('cherry', cherry, 1, 10); put('leaf', wood, 1, 4, false); put('leaf', isl, 0, 3, false);
}

// ── 본관: Blender 에서 만든 모델에 돌결과 밤 조명을 입힌다
const FACE = 'float face=smoothstep(-7.,-6.,max(abs(vW.x)-61.,abs(vW.z)-40.5))*step(5.,vW.y);';
const STONE = k => `float s0=texture2D(uN,vec2(vW.x+vW.z,vW.y)*.9).r, s1=texture2D(uN,vec2((vW.x+vW.z)*.22,vW.y*.028)).g, s2=texture2D(uN,vec2(vW.x+vW.z,vW.y)*.043).b; diffuseColor.rgb*=(.74+.10*s0+.30*s1)*mix(vec3(1.02,.99,.95),vec3(.97,1.,1.02),s2)*${k};`;
const ALB = {
  Soffit: 'diffuseColor.rgb*=vW.y>39.6?.50:mix(1.05,.55,smoothstep(37.6,39.7,vW.y))*(abs(vN0.x)>.5?.82:1.);',
  Granite: STONE('1.0'), DrumWhite: STONE('.98'), PodiumStone: `${STONE('1.')} diffuseColor.rgb*=.78+.45*h21(floor(vec2((vW.x+vW.z)/2.1,vW.y/.62)));`, Kerb: STONE('1.'), Haetae: `${STONE('1.')} diffuseColor.rgb*=.75+.3*smoothstep(-.6,.5,vN0.y);`,
  ColumnStone: `${STONE('1.02')} float cj=smoothstep(.0,.04,abs(fract((vW.y-5.)/3.16*2.)-.5)-.0); diffuseColor.rgb*=.90+.16*h21(vec2(floor((vW.y-5.)/3.16),floor((atan(vN0.z,vN0.x)+3.3)*1.274)+floor(vW.x/9.)*7.));`,
  FasciaPanel: `${STONE('1.')} diffuseColor.rgb*=.95+.08*h21(floor(vec2((vW.x+vW.z)/1.28,vW.y/1.16)));`, Paving: 'float s0=texture2D(uN,vW.xz*.12).r, s1=texture2D(uN,vW.xz*.9).g; diffuseColor.rgb*=.72+.32*s0+.24*s1;', PathStone: 'float s0=texture2D(uN,vW.xz*.05).r, s1=texture2D(uN,vW.xz*.8).g; diffuseColor.rgb*=.7+.4*s0+.25*s1;', RoofDeck: 'float s0=texture2D(uN,vW.xz*.018).r, s1=texture2D(uN,vW.xz*.2).g; diffuseColor.rgb*=.78+.3*s0+.14*s1;',
  Grass: 'float s0=texture2D(uN,vW.xz*.012).r, s1=texture2D(uN,vW.xz*.09).g, s2=texture2D(uN,vW.xz*.8).b; float mow=step(.5,fract(vW.x/9.)); diffuseColor.rgb*=(.58+.34*s0+.26*s1+.16*s2)*(.96+.08*mow); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.15,1.0,.9),uSeason.x*.7); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb.g*vec3(1.35,1.0,.42),uSeason.z*.75);',
  Hedge: 'float s1=texture2D(uN,(vW.xz+vW.y)*.5).g, s2=texture2D(uN,vec2(vW.x+vW.y,vW.z-vW.y)*1.9).b; diffuseColor.rgb*=.35+.9*s1+.8*s2;',
  Copper: `float an=atan(vW.z,vW.x), c0=texture2D(uN,vec2(an*7.,vW.y*.012)).r, c1=texture2D(uN,vec2(an*1.3,vW.y*.06)).g, c2=texture2D(uN,vec2(an*24.,vW.y*.10)).b; diffuseColor.rgb*=.80+.42*c0*c2+.22*c1; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.085,.055),smoothstep(.70,.95,c0)*.22);`
};
const W = 'vec3(1.,.62,.31)', LAMPLIT = 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.40)*uLamp*pool(vW)*1.5;';
const WIN = `float sd=step(.5,abs(vN0.x)); float sx=vN0.z>0.?(vW.x<0.?(vW.x+60.2)/2.6:(vW.x-8.2)/2.6+50.):(vW.x+59.8)/2.6+100.; vec2 wc=vec2(floor(mix(sx,(vW.z+39.)/2.6+(vN0.x>0.?200.:300.),sd)),floor((vW.y-5.)/4.95)); float wk=h21(wc+7.), wl=h21(wc*1.7+31.);`;
const EMIT = {
  // 처마 밑 등이 벽을 위에서 아래로 적신다(실제 야경의 호박색 벽)
  Granite: `${FACE} float al=mix(vW.x,vW.z,step(.5,abs(vN0.x)))+68.95; float sc=fract(al/19.7); float bl=.62+.5*(exp(-pow((sc-.375)*5.5,2.))+exp(-pow((sc-.625)*5.5,2.)))*smoothstep(24.,39.,vW.y); float up=.40+.75*exp((vW.y-39.)/11.); totalEmissiveRadiance+=diffuseColor.rgb*${W}*face*bl*up*uLamp*1.75; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*(1.-face)*uLamp*.05;`,
  Soffit: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.36)*uLamp*(vW.y>39.6?.34:mix(1.15,.45,smoothstep(37.6,39.7,vW.y))*(vN0.y<-.5?.55:1.));`,
  ColumnStone: `vec2 oc=vec2(step(68.,abs(vW.x))*sign(vW.x),step(48.,abs(vW.z))*sign(vW.z)); vec2 on=normalize(oc+1e-4); float ff=max(dot(normalize(vN0.xz+1e-5),on),0.); totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(.92,.97,1.),uTw,.6)*pow(ff,1.6)*(.10+1.5*exp((vW.y-37.)/7.5))*uLamp*1.7+diffuseColor.rgb*${W}*(1.-ff)*.30*uLamp;`,
  FasciaPanel: `float fz=step(38.6,vW.y)*step(vW.y,43.2)*step(abs(vN0.y),.6); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.83,.58)*uLamp*(fz*(.16+1.5*exp((vW.y-42.5)/1.5))+(1.-fz)*.05); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.7,.4)*step(vW.y,8.)*uLamp*.25;`,
  DrumWhite: `float dr=step(41.,vW.y)*step(length(vW.xz),33.); totalEmissiveRadiance+=diffuseColor.rgb*(mix(vec3(1.,.85,.62),uTw,.5)*dr*(.32+.7*exp((44.-vW.y)*.35))+${W}*(1.-dr)*step(vW.y,16.)*.8*step(-60.,-abs(vW.z)))*uLamp;`,
  Copper: `float ch=(vW.y-51.7)/17.2; float ga=fract((atan(vW.z,vW.x)+1.5708)/6.28318*24.); float fan=.62+.6*exp(-pow((ga-.5)*3.6,2.)); totalEmissiveRadiance+=(diffuseColor.rgb*.55+.10)*uTw*uLamp*(.20+1.15*exp(-ch*2.3)*fan)*1.1;`,
  Glass: `${WIN} ${FACE} float ent=step(abs(vW.x),7.6)*step(38.,vW.z)*step(vW.y,13.4)*0.; float inEnt=step(abs(vW.x),7.6)*step(30.,vW.z)*step(vW.z,40.)*step(vW.y,13.4); float dw=step(41.5,vW.y); float on=step(wk,.30-.20*uLate)*face; totalEmissiveRadiance+=mix(vec3(1.,.80,.52),vec3(.95,.97,1.),step(.45,wl))*on*uCity*(.75+.7*wl)*(.8+.3*fract(vW.y*1.7)); totalEmissiveRadiance+=vec3(1.,.74,.42)*uLamp*(inEnt*.85*(.7+.4*smoothstep(5.,13.,vW.y))+dw*.75);`,
  CopperRib: 'totalEmissiveRadiance+=diffuseColor.rgb*uTw*uLamp*.55*exp(-(vW.y-51.7)/14.);', LatticeBack: `totalEmissiveRadiance+=vec3(1.,.55,.18)*uLamp*(.10+.22*exp(-(38.-vW.y)/9.));`, Lattice: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.38)*uLamp*(.55+1.4*exp((vW.y-38.)/8.)+.7*exp((16.-vW.y)/4.));`,
  Globe: 'totalEmissiveRadiance+=vec3(1.,.78,.48)*uLamp*4.2;', Downlight: 'totalEmissiveRadiance+=vec3(1.,.74,.42)*uLamp*6.;', Bronze: 'float fu=step(length(vW.xz-vec2(0.,223.)),9.); totalEmissiveRadiance+=vec3(.10,.085,.055)*(.4+.9*max(-vN0.y+.4,0.))*uLamp*(.7+fu*1.0);',
  Haetae: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.52)*uLamp*(.28+.75*max(vN0.z*.6-vN0.y*.5+.25,0.));', Water: 'float r0=length(vW.xz-vec2(0.,223.)); totalEmissiveRadiance+=mix(vec3(.10,.55,.75),uTw*.7,.35)*uLamp*(.25+.5*exp(-abs(r0-7.5)*.5))*(.7+.6*texture2D(uN,vW.xz*.11+uT*.03).r);',
  Paving: LAMPLIT + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.32)*uLamp*.55*step(4.5,vW.y)*step(abs(vW.x),78.)*step(abs(vW.z),58.);', PodiumStone: LAMPLIT + 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.7,.42)*uLamp*.13;', PathStone: LAMPLIT, Kerb: LAMPLIT, Grass: LAMPLIT.replace('1.5', '1.3'), Hedge: LAMPLIT.replace('1.5', '1.6'), Joint: '', RoofDeck: 'totalEmissiveRadiance+=diffuseColor.rgb*uTw*uLamp*.35*exp(-max(length(vW.xz)-32.,0.)*.16);',
  FlagWhite: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.35;', FlagRed: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.35;', FlagBlue: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.35;', FlagNavy: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.45;', Steel: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.08;'
};
EMIT.GlassPale = EMIT.Glass;
async function loadHall() {
  const b = atob(glb.slice(glb.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  const g = await new GLTFLoader().parseAsync(u.buffer, ''), seen = new Set();
  g.scene.traverse(m => { if (!m.isMesh) return; const t = m.material, n = t.name.split('.')[0].replace(/^Copper[ABC]$/, 'Copper'); m.castShadow = !/^(Grass|PathStone|Water|RedKerb)$/.test(n); m.receiveShadow = true; if (seen.has(t)) return; seen.add(t); t.emissive.set(0); t.side = THREE.FrontSide; if (/^Flag/.test(n)) t.side = THREE.DoubleSide;
    if (n === 'Glass') { t.roughness = .07; t.metalness = .55; t.color.set(0x1d2b30); } if (n === 'GlassPale') { t.roughness = .15; t.metalness = .3; } if (n === 'Copper') { t.roughness = .55; t.metalness = .12; } if (n === 'Water') t.roughness = .06;
    const fl = /^Flag(White|Red|Blue|Black|Navy)$/.test(n);
    patch(t, { pars: /pool\(/.test(EMIT[n] ?? '') ? POOL : '', pre: fl ? 'float fx=max(abs(position.x+(position.x>0.?-27.12:27.12)),0.); float fw=sin(uT2*3.2-fx*1.5)*.10*fx+sin(uT2*2.1-fx*.8)*.05*fx; transformed.z+=fw; transformed.y+=.35*fw;' : '', vpars: fl ? 'uniform float uT;\n#define uT2 uT' : '', albedo: ALB[n] ?? '', emit: EMIT[n] ?? '' }); }); scene.add(g.scene);
  // 처마 윗단에 숨은 띠 조명
  const st = std({ color: 0x777777 }, { emit: 'totalEmissiveRadiance+=mix(vec3(1.,.86,.62),uTw,.25)*uLamp*3.4;' }), e = .55; for (const [w, d, x, z] of [[2 * (77 - e), .10, 0, 57 - e], [2 * (77 - e), .10, 0, -57 + e], [.10, 2 * (57 - e), 77 - e, 0], [.10, 2 * (57 - e), -77 + e, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .10, d), st); m.position.set(x, 42.57, z); scene.add(m); }
}
// ── 분수 물줄기
{
  const wm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `varying vec2 vU; varying vec3 vW;\n${HEAD} void main(){ float a=texture2D(uN,vec2(vU.y*.5+vW.x*.03,vU.x*1.4-uT*.35)).r, b=texture2D(uN,vec2(vU.y*1.7,vU.x*4.-uT*.8)).g; float k=smoothstep(.34,.78,a*.5+b*.6)*(.35+.65*smoothstep(0.,.1,vU.x)); vec3 c=mix(uHor*.9+uCloudCol*.45+.03,vec3(.75,.95,1.)*mix(vec3(1.),uTw,.5),uLamp*.75); gl_FragColor=vec4(c,k*k*(vU.y>1.001||(abs(length(vW.xz-vec2(0.,223.))-2.6)<.3)?.22:.62)); }` });
  const jets = []; const arc = (r0, y0, r1, y1, h, a, w) => { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(r0 * Math.cos(a), y0, r0 * Math.sin(a)), new THREE.Vector3((r0 + r1) / 2 * Math.cos(a), h, (r0 + r1) / 2 * Math.sin(a)), new THREE.Vector3(r1 * Math.cos(a), y1, r1 * Math.sin(a))); const g = new THREE.TubeGeometry(c, 22, w, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 7) / 22, ct = c.getPoint(t), s = 1 + t * 2.4; p.setXYZ(i, ct.x + (p.getX(i) - ct.x) * s, ct.y + (p.getY(i) - ct.y) * s, ct.z + (p.getZ(i) - ct.z) * s); } jets.push(g); };
  for (let i = 0; i < 16; i++) arc(11.3, .7, 6.2, 1.2, 9.6, i / 16 * PI2, .055); for (let i = 0; i < 8; i++) { arc(5.2, 2.6, 9.4, .6, 9.2, (i + .5) / 8 * PI2, .065); arc(6.5, 1.3, 8.0, .6, 1.4, (i + .5) / 8 * PI2, .06); }
  const cur = new THREE.CylinderGeometry(2.42, 2.75, 5.6, 48, 1, true); { const uv = cur.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i) * 6); } jets.push(cur.translate(0, 5.9, 0)); const m = new THREE.Mesh(mergeGeometries(jets), wm); m.position.set(0, 0, 223); m.renderOrder = 2; scene.add(m);
}

// ── 화면 합성과 조작
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .55, .9); comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass());
const ctl = new OrbitControls(camera, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, enablePan: false, maxDistance: 1500, autoRotate: true, autoRotateSpeed: -.7, zoomSpeed: .7, rotateSpeed: .6 });
// 시점: 카메라, 바라볼 곳, 최소 거리, 자동 회전 때 좌우로 오가는 각도(없으면 한 바퀴)
const VIEWS = { '정면': [[-46, 14, 300], [0, 23, 30], 120], '하늘에서': [[-205, 178, 292], [0, 14, 28], 130], '기둥 아래': [[-37.4, 6.9, 58.6], [-6, 21.5, 46], 26, .09, 60], '돔 가까이': [[70, 88, 112], [0, 54, 0], 62], '강변에서': [[120, 34, -960], [6, 40, 0], 170, .3, 25], '해태': [[-8.2, 3.4, 317], [-15.2, 5.2, 301], 8, .45] };
let fly = null, view = '정면', az0 = 0;
let ratio = Math.min(devicePixelRatio, 1.5); function size() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = (VIEWS[view]?.[4] ?? 36) + (w < h ? 18 : 0); const lift = $('#panel').offsetHeight * .42; camera.setViewOffset(w, h, 0, lift, w, h); camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); } addEventListener('resize', size);

function go(n, instant) { const [p, t, md] = VIEWS[n]; view = n; keys.stop(); ctl.minDistance = md; size(); fly = { p0: camera.position.clone(), t0: ctl.target.clone(), p1: new THREE.Vector3(...p), t1: new THREE.Vector3(...t), u: instant ? 1 : 0 }; if (innerWidth < innerHeight && !VIEWS[n][3]) fly.p1.sub(fly.t1).multiplyScalar(1.45).add(fly.t1); az0 = Math.atan2(fly.p1.x - t[0], fly.p1.z - t[2]); ctl.autoRotateSpeed = -Math.abs(ctl.autoRotateSpeed); document.querySelectorAll('#views button[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === n)); }
const btn = (box, label, fn, cls, title) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (title) { b.title = title; b.setAttribute('aria-label', title); } b.onclick = () => fn(b); $(box).append(b); return b; };
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
const spin = btn('#views', '자동 회전', b => { ctl.autoRotate = !ctl.autoRotate; b.setAttribute('aria-pressed', ctl.autoRotate); }); spin.setAttribute('aria-pressed', true);
const SEAS = { 벚꽃: [1, 0, 0], 여름: [0, 1, 0], 가을: [0, 0, 1] }; let season = SEAS[q.get('s')] ? q.get('s') : '벚꽃'; const pickS = n => { season = n; document.querySelectorAll('#season button').forEach(b => b.setAttribute('aria-pressed', b.textContent === n)); }; for (const n in SEAS) btn('#season', n, () => pickS(n)); pickS(season); U.uSeason.value.set(...SEAS[season]);
const REAL = [.80, 1, .90], COL = { 청록: [.05, .95, .62], 파랑: [.05, .28, 1], 보라: [.55, .14, 1], 분홍: [1, .22, .46], 노랑: [1, .62, .10] }; let color = COL[q.get('c')] ? q.get('c') : null; const tw = U.uTw.value, want = new THREE.Vector3(...REAL); tw.set(...(COL[color] ?? REAL));
const press = () => document.querySelectorAll('#colors button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.c || null) === color));
btn('#colors', '실제', () => { color = null; press(); }, '', '실제와 비슷한 흰 조명'); for (const n in COL) { const b = btn('#colors', '', () => { color = n; press(); if (S.lamp < .5) { hour = 20.5; } }, 'chip', n); b.dataset.c = n; b.style.setProperty('--c', `rgb(${COL[n].map(v => 255 * Math.pow(v, .45)).join(',')})`); } press();
let hour = q.has('t') ? +q.get('t') : 10.2, playing = q.get('play') !== '0'; const range = $('#hour'), play = $('#play');
const setPlay = v => { playing = v; play.textContent = v ? '정지' : '재생'; play.setAttribute('aria-pressed', v); }; setPlay(playing); play.onclick = () => setPlay(!playing); range.oninput = () => { hour = +range.value % 24; setPlay(false); };
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } });

function apply(dt) {
  setHour(hour); const n = U.uNight.value = S.night; U.uLamp.value = S.lamp; U.uCity.value = S.city; U.uLate.value = smooth(21.5, 24, hour) + (hour < 6 ? 1 : 0);
  U.uCloudCol.value.copy(S.col).multiplyScalar(Math.min(1.05, S.power * .32)).addScaledVector(S.glow, .4).addScaledVector(S.hor, .35).addScalar(.01);
  sun.color.setRGB(S.col.x, S.col.y, S.col.z, THREE.LinearSRGBColorSpace); sun.intensity = S.power * .95; sun.castShadow = S.power > .02; sun.position.copy(S.sun).multiplyScalar(700).add(sun.target.position); moon.intensity = .16 * n; if (Math.abs(hour - shadowH) > .02) { renderer.shadowMap.needsUpdate = true; shadowH = hour; }
  renderer.toneMappingExposure = .84 + .26 * n; bloom.strength = .05 + .20 * S.lamp;
  if (Math.abs(hour - envH) > .25) { const e = pmrem.fromScene(envScene, .02, .1, 10); env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = .82; envH = hour; }   // 반사와 간접광
  const k = 1 - Math.exp(-dt * 3); want.set(...(COL[color] ?? REAL)); tw.lerp(want, k); U.uSeason.value.lerp(want.set(...SEAS[season]), k);
  range.value = hour; const mm = Math.floor(hour * 60); $('#clock b').textContent = String(Math.floor(mm / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(mm % 60 / 10) * 10).padStart(2, '0'); $('#clock span').textContent = phase(hour);
}
// 카메라가 내려갈 수 있는 가장 낮은 높이: 건물과 나무 위를 지나간다
const rise = (x, z, [a, b, c, d, h]) => h * smooth(34, 6, Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - z, 0, z - d)));
function floorY(x, z) { let y = Math.abs(x) < 74 && z > 128 ? 2.2 : Math.abs(x) < 34 && z > 60 ? 7 : 2.2 + 11 * smooth(70, 84, Math.abs(x)) + (z < 60 ? 9 : 0); if (z < -480) y = 3; for (const b of NEAR) y = Math.max(y, rise(x, z, b) + 6); y = Math.max(y, rise(x, z, [-77, 77, -57, 57, 50]), rise(x, z, [-26, 26, -26, 26, 80])); if (z > 375) y = Math.max(y, 95 * smooth(375, 520, z)); return y; }
let last = 0, slow = 0, fast = 0, frames = 0;
// 키보드로 다닐 때의 바닥(기단과 계단 5m)과 막힌 곳: 본관 벽 안쪽, 지붕, 돔, 주변 건물
const walkY = (x, z) => (z < -480 ? 3 : 1.7) + 4.8 * smooth(80, 62, Math.abs(z)) * smooth(78, 66, Math.abs(x));
const wall = p => { const x = Math.abs(p.x), z = Math.abs(p.z), y = p.y, h = Math.hypot(x, z); return x < 65 && z < 42 && y < 53 || x < 71 && z < 58 && y > 33 && y < 53 || h < (y < 63 ? 30.5 : 23) && y < 80 || NEAR.some(b => p.x > b[0] - 1 && p.x < b[1] + 1 && p.z > b[2] - 1 && p.z < b[3] + 1 && y < b[4] + 1); };
const keys = moveKeys({ camera, ctl, ground: walkY, solid: wall, box: [-700, 700, -1050, 400, 500], walk: 4, max: 120, reach: 140, can: () => !fly, onStart: () => { ctl.autoRotate = false; spin.setAttribute('aria-pressed', false); } });
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; U.uT.value += dt * (playing ? 1.6 : 1); if (playing) hour = (hour + dt * .4) % 24; apply(dt);
  if (fly) { fly.u = Math.min(1, fly.u + dt / 2.4); const k = fly.u * fly.u * (3 - 2 * fly.u); camera.position.lerpVectors(fly.p0, fly.p1, k); ctl.target.lerpVectors(fly.t0, fly.t1, k); if (fly.u < 1) camera.position.y = Math.max(camera.position.y, floorY(camera.position.x, camera.position.z) * Math.min(1, 2.6 * Math.sin(Math.PI * k))); if (fly.u >= 1) fly = null; }
  const p = camera.position, r = p.distanceTo(ctl.target), porch = view === '기둥 아래', g = porch ? 6.2 : floorY(p.x, p.z); ctl.maxPolarAngle = fly ? Math.PI : Math.acos(Math.max(-.98, Math.min(.98, (g - ctl.target.y) / r)));
  const lim = VIEWS[view][3]; ctl.minAzimuthAngle = porch && !fly ? az0 - .30 : -Infinity; ctl.maxAzimuthAngle = porch && !fly ? az0 + .22 : Infinity; ctl.minDistance = fly ? .1 : VIEWS[view][2]; ctl.maxDistance = fly ? 1e5 : porch ? 44 : view === '해태' ? 60 : 1500;
  if (lim && !fly) { let d = ctl.getAzimuthalAngle() - az0; d = Math.atan2(Math.sin(d), Math.cos(d)); const v = (porch ? .35 : .6); if (d > lim) ctl.autoRotateSpeed = v; else if (d < -lim) ctl.autoRotateSpeed = -v; else ctl.autoRotateSpeed = Math.sign(ctl.autoRotateSpeed) * v; } else ctl.autoRotateSpeed = -.7;
  const ar = ctl.autoRotate; if (fly) ctl.autoRotate = false; ctl.enabled = !fly; keys.move(dt); ctl.update(); ctl.autoRotate = ar;
  const near = porch ? .4 : keys.free ? .8 : Math.max(.5, Math.min(12, (Math.min(r, Math.hypot(p.x, p.z)) - 60) * .02)); if (Math.abs(near - camera.near) > camera.near * .1) { camera.near = view === '해태' ? .5 : near; camera.updateProjectionMatrix(); }
  comp.render(); frames++;
  if (frames > 40 && !document.hidden) { slow = slow * .95 + (dt > .024 ? 1 : 0) * .05; if (slow > .7 && ratio > .75) { ratio = Math.max(.75, ratio - .25); slow = fast = 0; size(); } fast = dt < .0185 ? fast + dt : Math.max(0, fast - dt * 4); if (fast > 8 && ratio < Math.min(devicePixelRatio, 1.5)) { ratio += .25; fast = -30; size(); } }   // 느리면 해상도를 낮추고, 여유가 이어지면 되돌린다
  requestAnimationFrame(frame);
}
await loadHall(); go(VIEWS[q.get('v')] ? q.get('v') : '정면', true); camera.position.copy(fly.p1); ctl.target.copy(fly.t1); apply(.016); comp.render(); renderer.getContext().finish();
$('#msg').classList.add('done'); requestAnimationFrame(frame); window.__hall = { get ratio() { return ratio; }, get frames() { return frames; }, get hour() { return hour; }, camera, renderer, scene, ctl };
