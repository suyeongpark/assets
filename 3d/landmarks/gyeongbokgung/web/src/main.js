import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise, fbm, ridged, smooth, noiseTex } from './noise.js';
import { S, setHour, phase } from './day.js';
import glb from '../../gyeongbokgung.glb?inline';
import { moveKeys } from '../../../../shared/move-keys.js';

// x 동쪽, -z 북쪽. 광화문 중심이 원점이고 궁궐 바닥이 0m.
const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), PI2 = Math.PI * 2, V3 = (...a) => new THREE.Vector3(...a);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .5, 30000); camera.layers.enable(1);   // 1번 층은 연못에 비치지 않는 것들

// ── 야간 조명: 건물을 두른 네모난 등줄. [중심 x, z, 반폭 x, z, 등 높이, 비추는 위쪽 끝, 거리, 세기]
const RINGS = [
  [0, 0, 14.5, 5.7, 9.2, 13.6, 4.2, 1.5], [0, 0, 13.6, 4.6, 13.7, 22.5, 4.0, 1.3], [0, 0, 17.6, 9.2, .1, 9.1, 5.0, .60],
  [0, -114.8, 9.0, 4.9, 1.0, 8.2, 4.0, 1.0], [0, -114.8, 8.4, 4.2, 8.3, 14.6, 3.2, .9], [0, -201.5, 9.0, 4.9, 1.0, 8.2, 4.0, 1.0], [0, -201.5, 8.4, 4.2, 8.3, 14.6, 3.2, .9],
  [0, -291.5, 18.2, 13.4, 2.9, 12.0, 5.6, 1.5], [0, -291.5, 15.6, 10.8, 12.3, 24.5, 4.6, 1.35], [-93.7, -418, 18.6, 15.7, .4, 6.6, 6.0, 1.0], [-93.7, -418, 22.2, 19.2, .3, 22, 13.0, 2.1], [-93.7, -418, 9, 8, .8, 6.6, 6.0, .7],
  [0, -264.8, 47.2, 57.5, .2, 5.5, 3.6, .55], [0, -158, 47.2, 37, .2, 5.5, 3.2, .35], [0, -396, 17, 9.5, 1.3, 9.5, 4, .6], [0, -350, 10, 7, 1, 10, 4, .6], [-24, 50, 2.3, 2.0, -.7, 4, 2.6, 1.5], [24, 50, 2.3, 2.0, -.7, 4, 2.6, 1.5], [0, 31, 14.1, 24, .25, 2.4, 1.5, .55]
];
// ── 모든 재질이 함께 쓰는 값. 시각이 바뀌면 이것만 고친다.
const U = { uN: { value: noiseTex }, uSun: { value: S.sun }, uHor: { value: S.hor }, uZen: { value: S.zen }, uGlow: { value: S.glow }, uCloudCol: { value: V3() }, uNight: { value: 0 }, uLamp: { value: 0 }, uCity: { value: 0 }, uTw: { value: V3(1, .58, .18) }, uT: { value: 0 }, uMask: { value: null },
  uRA: { value: RINGS.map(r => new THREE.Vector4(...r.slice(0, 4))) }, uRB: { value: RINGS.map(r => new THREE.Vector4(...r.slice(4))) } };
const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uTw; uniform float uNight,uLamp,uCity,uT;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v), f=1.-exp(-pow(d/7600.,1.25)); float a=max(dot(v/d,uSun),0.); return mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*.85,f); }
`;
const RINGF = `uniform vec4 uRA[${RINGS.length}],uRB[${RINGS.length}];
float upl(vec3 w, vec3 n){ float s=0.; if(uLamp<.002) return s; for(int i=0;i<${RINGS.length};i++){ vec4 A=uRA[i],B=uRB[i]; vec2 p=w.xz-A.xy, q=clamp(p,-A.zw,A.zw), d=A.zw-abs(p); if(max(abs(p.x)-A.z,abs(p.y)-A.w)>22.||w.y>B.y||w.y<B.x-2.5) continue;
  float ins=1.; if(d.x>0.&&d.y>0.){ ins=1.-smoothstep(3.,6.5,min(d.x,d.y)); if(d.x<d.y) q.x=sign(p.x)*A.z; else q.y=sign(p.y)*A.w; } vec3 L=vec3(q.x-p.x,B.x-w.y,q.y-p.y); float r=length(L)+.05, k=q.x+q.y;
  s+=ins*B.w*max(dot(n,L/r)*.92+.08,0.)/(1.+pow(r/B.z,1.7))*(.82+.18*cos(k*2.1))*smoothstep(B.y,B.y-.6,w.y)*smoothstep(B.x-2.5,B.x-.3,w.y); } return s; }
`;
// 기본 재질에 색(albedo)과 발광(emit) 코드를 끼워 넣고 안개를 바꾼다. vW: 월드 위치, vN0: 월드 법선
function patch(m, { pars = '', vpars = '', vert = '', albedo = '', emit = '', ao = '' }) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0;\n' + vpars).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
      #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
      #endif
      vW=(modelMatrix*w).xyz; vN0=normalize(mat3(modelMatrix)*n); ${vert} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN0;\n' + HEAD + pars).replace('#include <map_fragment>', '#include <map_fragment>\n' + albedo)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emit).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + ao).replace('#include <fog_fragment>', 'gl_FragColor.rgb=hazed(clamp(gl_FragColor.rgb,0.,8.),vW);');
  }; m.customProgramCacheKey = () => pars + vert + albedo + emit + ao; return m;
}
const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);

// ── 하늘: 노을, 해, 달, 별, 흐르는 구름
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 vD;\n${HEAD}
  float den(vec2 p){ float a=texture2D(uN,p*.055).r,b=texture2D(uN,p*.19+.3).g,c=texture2D(uN,p*.6+.7).b,d=texture2D(uN,p*1.9).r; return smoothstep(.50,.80,a*.55+b*.27+c*.13+d*.07); }
  void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.); vec3 c=mix(uHor,uZen,sqrt(y));
    c=mix(c,uGlow,(pow(s,4.)*.5+pow(s,40.)*.4)*(.3+.7*exp(-5.*y)));
    vec2 p=d.xz/(y+.13)+vec2(uT*.010,uT*.004); float k=den(p), lit=clamp(k-den(p+normalize(uSun.xz+1e-4)*.13)*.75,0.,1.), a=k*smoothstep(0.,.2,d.y)*.85;
    vec3 g=floor(d*210.), f=fract(d*210.)-.5; float r=h21(g.xy+g.z*17.3); float st=step(.985,r)*smoothstep(.34,.0,length(f))*(.7+.3*sin(uT*2.+r*900.))*pow(h21(g.yz+g.x*3.1),3.); c+=vec3(.9,.95,1.)*st*uNight*smoothstep(.04,.35,y)*5.*(1.-a);
    c=mix(c,mix(mix(uZen,uHor,.55),uCloudCol,clamp(lit*1.5+.12,0.,1.)),a);
    c+=(uGlow+vec3(.3))*9.*smoothstep(.99972,.99988,s)*smoothstep(-.012,.004,d.y)*(1.-a);
    vec3 mo=normalize(vec3(.55,.42,-.62)); float m=dot(d,mo), q=texture2D(uN,(d.xz+d.y)*7.).r; c+=(vec3(.95,.93,.85)*(.55+q*.6)*smoothstep(.99985,.99990,m)*1.6+vec3(.10,.12,.18)*pow(max(m,0.),900.))*uNight*(1.-a);
    c=mix(c,uHor*.85,smoothstep(0.,-.03,d.y)); gl_FragColor=vec4(c,1.); }` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = 1000;   // 가려지지 않은 곳에만 그린다
  scene.add(sky);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.geometry, skyMat)); envScene.children[0].frustumCulled = false; const pmrem = new THREE.PMREMGenerator(renderer); let env = null, envH = -99;
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .12; scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fb0ff, 0); moon.position.set(.55, .5, -.3); scene.add(moon); renderer.shadowMap.autoUpdate = false; let shadowH = -9, shadowR = 0; const shadowC = V3(1e9, 0, 0);

// ── 땅: 궁궐 둘레의 평지와 도시, 북악산(342m), 인왕산(338m), 그 뒤 북한산, 남쪽의 남산
// 궁궐 담 안쪽은 glb 의 땅이 덮는다. 그 자리를 그림으로 만들어 지형에서 도려낸다
const LAWN = [[-216,-8],[218,-8],[218,74],[217,104],[214,233],[212,248],[212,263],[213,353],[212,407],[204,407],[203,428],[213,429],[213,461],[233,462],[257,580],[254,706],[245,755],[226,791],[182,828],[15,851],[-47,859],[-71,857],[-99,853],[-144,842],[-160,838],[-240,816],[-274,806],[-289,800],[-289,775],[-304,764],[-304,745],[-297,660],[-289,560],[-276,421],[-261,312],[-259,296],[-249,226],[-234,142],[-217,46]];
const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const mask = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 1536; const g = c.getContext('2d'); g.fillStyle = '#fff'; const X = x => (x + 312) / 580 * 1024, Y = y => (1 - (y + 70) / 940) * 1536; g.beginPath(); LAWN.forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.fill(); g.fillRect(X(-215.5), Y(0), X(217.5) - X(-215.5), Y(-61.5) - Y(0)); const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; })(); U.uMask.value = mask;
// 봉우리: [x, z, 높이, 반지름 x, z, 뾰족한 정도]
const PK = [[-377, -1883, 305, 1050, 880, 1.45], [-1720, -932, 300, 900, 1350, 1.35], [-1330, -1720, 165, 900, 700, 1.3], [620, -2250, 135, 1700, 800, 1.2], [-313, -6300, 690, 3400, 2500, 1.25], [1500, -7700, 800, 4200, 2800, 1.3], [-3300, -7000, 430, 4000, 2600, 1.2], [2900, -800, 95, 1000, 1700, 1.2], [1122, 2713, 228, 1150, 850, 1.3], [5200, -5200, 430, 4600, 3000, 1.2]];
const mount = (x, z) => { let h = 0; for (const [a, b, H, u, v, p] of PK) { const X = x - a, Z = z - b, w = 1 + .22 * Math.sin(Math.atan2(Z, X) * 5 + a) + .10 * Math.sin(Math.atan2(Z, X) * 11 + b), d = Math.hypot(X / u, Z / v) / w; if (d < 1) h = Math.max(h, H * Math.pow(1 - d, p)); } if (h < .5) return 0; const s = smooth(0, 60, h), k = ridged(x * .0032 + 3, z * .0032 + 8, 5), q = fbm(x * .02, z * .02, 3); return (h + s * ((k - .45) * Math.min(150, h * .62) * (1 - smooth(.78, 1, h / 305) * .75) + (q - .5) * 16)) * smooth(0, 260, Math.max(-312 - x, x - 262, -862 - z, z - 8)); };
const flat = z => -.95 * smooth(8, 52, z), GY = (x, z) => { const m = mount(x, z); return m > 0 ? m + flat(z) - .03 : flat(z) - .03; };
const parts = [], R = rng(8), o = new THREE.Object3D(), far1 = m => { m.layers.set(1); scene.add(m); return m; };
{
  const strip = (xs, zs) => { const p = [], idx = [], n = zs.length; for (const x of xs) for (const z of zs) p.push(x, GY(x, z), z); for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const ax = (a, mid, step, far, k) => { const r = [a]; let v = a, s = step; const dir = Math.sign(far - a); while ((far - v) * dir > 0) { if (Math.abs(v - a) > mid) s *= k; v += s * dir; r.push(v); } return r; };
  const xs = [...ax(0, 2300, 24, -13000, 1.10).slice(1).reverse(), 0, ...ax(0, 1300, 34, 13000, 1.12).slice(1)], zs = [...ax(8, 2500, 22, -14000, 1.10).slice(1).reverse(), 8, 14, 20, 26, 32, 38, 44, 52, 62, ...ax(62, 200, 60, 13000, 1.12).slice(1)];
  const m = new THREE.Mesh(strip(xs, zs), std({ roughness: .95 }, { pars: 'uniform sampler2D uMask;',
    albedo: `vec2 mk=vec2((vW.x+312.)/580.,(70.-vW.z)/940.); if(mk.x>0.&&mk.x<1.&&mk.y>0.&&mk.y<1.&&texture2D(uMask,mk).r>.5) discard;
      float n0=texture2D(uN,vW.xz*.004).r, n1=texture2D(uN,vW.xz*.03).g, n2=texture2D(uN,vec2(vW.x+vW.y*.6,vW.z-vW.y*.4)*.011).b, hill=smoothstep(2.,14.,vW.y), up=normalize(vN0).y;
      float pal=0.;
      vec3 wood=mix(vec3(.018,.030,.011),vec3(.066,.080,.026),smoothstep(.3,.7,n1*.5+n2*.25+texture2D(uN,vec2(vW.x+vW.y,vW.z)*.09).r*.35)); float rock=smoothstep(.93,.74,up+(n2-.5)*.42)*smoothstep(50.,150.,vW.y); wood=mix(wood,vec3(.30,.27,.23)*(.6+.7*n1),rock*.72);
      vec3 town=mix(vec3(.10,.10,.098),vec3(.17,.165,.155),n0); town=mix(town,vec3(.052,.075,.024)*(.7+.6*n1),pal);
      float zz=vW.z, xx=vW.x, near=smoothstep(900.,300.,distance(vW,cameraPosition));      // 사직로, 세종대로, 광화문광장
      float r1=step(62.,zz)*step(zz,88.), r2=step(8.,xx)*step(xx,34.)*step(88.,zz)*step(zz,1500.), pz=step(-34.,xx)*step(xx,8.)*step(88.,zz)*step(zz,640.); float road=max(r1,r2);
      vec3 rc=vec3(.040,.041,.044)*(.85+.3*n1); float l1=r1*(1.-smoothstep(.07,.12,abs(fract((zz-62.)/3.7)-.02)))*step(.45,fract(xx/9.)), l2=r2*(1.-smoothstep(.07,.12,abs(fract((xx-8.)/3.7)-.02)))*step(.45,fract(zz/9.));
      float cw=r1*step(-14.,xx)*step(xx,14.)*step(.5,fract(xx/1.15))*step(64.,zz)*step(zz,86.); rc=mix(rc,vec3(.42),max(max(l1,l2)*near,cw)*.85);
      vec2 tl=fract(vW.xz/vec2(1.2,.6)); vec3 pc=vec3(.235,.225,.205)*(.82+.36*h21(floor(vW.xz/vec2(1.2,.6))))*mix(1.,step(.03,tl.x)*step(.05,tl.y)*.35+.65,near); town=mix(town,pc,max(pz,step(8.,zz)*step(zz,130.)*step(-60.,xx)*step(xx,60.)*(1.-road))); town=mix(town,rc,road);
      diffuseColor.rgb=mix(town,wood,hill);`,
    emit: `float st=r1+r2; totalEmissiveRadiance+=vec3(1.,.62,.30)*uCity*(st*.028+pz*.045*(.3+smoothstep(.7,1.,cos(zz*.35)*cos((xx+13.)*.16)))+(1.-hill)*(1.-pal)*.016*n1);
      if(vW.x<-600.&&vW.y>40.||vW.z<-1500.) totalEmissiveRadiance+=vec3(.5,.6,.9)*.002*uNight;` })); m.receiveShadow = true; m.renderOrder = 900; scene.add(m);
}
// ── 시가지: 상자마다 창문 격자를 셰이더로 그린다
{
  const list = [], put = (x, z, w, h, d, r, k) => list.push([x, GY(x, z), z, w, h, d, r, k ?? R()]);
  put(-150, 150, 24, 84, 92, 0, .36); put(-118, 168, 40, 14, 60, 0, .2); put(-96, 250, 34, 48, 40, 0); put(84, 128, 30, 34, 60, 0, .7); put(86, 205, 30, 36, 50, 0, .3); put(90, 280, 44, 92, 46, 0, .55); put(-92, 330, 40, 74, 48, 0, .8); put(-100, 420, 52, 96, 44, 0, .15); put(96, 372, 40, 70, 52, 0, .95); put(196, 145, 60, 68, 60, 0, .42); put(258, 140, 48, 66, 58, 0, .47);      // 정부서울청사와 광장 양옆
  for (let i = 0; i < 42000; i++) {
    const r = 120 + Math.pow(R(), .8) * 6200, a = R() * PI2, x = r * Math.cos(a), z = r * Math.sin(a) - 100; if (mount(x, z) > 14 || [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]].some(([a, b]) => inPoly(LAWN, x + a, b - z))) continue; if (z > 40 && z < 104 || z > 0 && Math.abs(x) < 78 || x > -70 && x < 70 && z > 0 && z < 1500) continue; if (z > 60 && z < 470 && Math.abs(x) < 185) continue;
    const south = smooth(60, 420, z), d = noise(x * .0016 + 31, z * .0016 + 4); let h = 5 + R() * 6 + south * (6 - Math.log(R() * R() + 1e-5) * 6.5 * (.4 + 1.8 * d * d)) + (south > .5 && R() < .07 && d > .4 ? R() * 90 : 0), w = 9 + R() * 11 + south * R() * 14 + (h > 70 ? 10 : 0); if (z < 0) { h = Math.min(h, 13); w *= .8; if (r > 3500 && R() < .3) continue; }
    if (list.some && i < 2600 && list.some(b => Math.abs(b[0] - x) < (b[3] + w) * .5 && Math.abs(b[2] - z) < (b[5] + w) * .5)) continue;
    put(x, z, w, h, 8 + R() * 13, Math.round(noise(x * .0012, z * .0012 + 50) * 5) * .32);
  }
  const g = new THREE.BoxGeometry(1, 1, 1), at = new Float32Array(list.length * 4), m = new THREE.InstancedMesh(g, std({ roughness: .7 }, {
    vpars: 'attribute vec4 aS; varying vec3 vB; varying float vR;', vert: 'vB=vec3(abs(normal.x)>.5?(position.z+.5)*aS.z:(position.x+.5)*aS.x,(position.y+.5)*aS.y,abs(normal.y)); vR=aS.w;', pars: 'varying vec3 vB; varying float vR;',
    albedo: `vec2 gu=vB.xy/vec2(3.6,3.4), gf=fract(gu); float wall=1.-step(.5,vB.z), cd=distance(vW,cameraPosition), fd=smoothstep(900.,2600.,cd); float win=step(.2,gf.x)*step(gf.x,.86)*step(.26,gf.y)*step(gf.y,.82)*wall;
      diffuseColor.rgb=mix(mix(vec3(.17,.16,.15),vec3(.46,.44,.40),fract(vR*13.7)),vec3(.05,.065,.08),mix(win*.75,wall*.26,fd));`,
    emit: `float amt=uCity*(.08+.38*pow(fract(vR*7.3),1.6)); float on=step(h21(floor(gu)+floor(vR*977.)),amt); totalEmissiveRadiance+=mix(vec3(1.,.60,.28),vec3(.78,.88,1.),step(.62,fract(vR*31.7)))*mix(win*on*1.1,wall*amt*.26*(.3+1.4*h21(floor(gu/3.)+vR*91.)),fd); totalEmissiveRadiance+=vec3(1.,.5,.2)*uCity*.12*exp(-max(vB.y,0.)*.16)*wall;` }), list.length);
  list.forEach(([x, y, z, w, h, d, r, k], i) => { o.position.set(x, y + h / 2 - 3, z); o.rotation.set(0, r, 0); o.scale.set(w, h + 6, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); at.set([w, h + 6, d, k], i * 4); }); g.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 4)); m.frustumCulled = false; far1(m);
  // 남산 위의 N서울타워 (멀리 보이는 실루엣)
  const ty = GY(1122, 2713), lm = std({ color: 0xcfcabb, roughness: .6 }, { emit: 'totalEmissiveRadiance+=vec3(.10,.34,1.)*uLamp*.9;' }), cyl = (r0, r1, y0, y1, mt) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 20), mt ?? lm); c.position.set(1122, ty + (y0 + y1) / 2, 2713); far1(c); }; cyl(7, 6, -10, 101); cyl(14, 14, 101, 126, std({ color: 0x8a8678 }, { emit: 'totalEmissiveRadiance+=vec3(1.,.7,.4)*uLamp*.8;' })); cyl(3, .6, 135, 236, std({ color: 0xb8665c }, { emit: 'totalEmissiveRadiance+=vec3(.9,.25,.2)*uLamp*.5;' })); cyl(8, 6, 126, 135);
}
// ── 나무: 소나무와 활엽수. 전각과 마당, 길을 비켜 심는다
function plant(plan) {
  const halls = plan.halls.map(([x, y, w, d, a]) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return (X, Y) => { const u = (X - x) * c + (Y - y) * s, v = (Y - y) * c - (X - x) * s; return Math.abs(u) < w / 2 + 2.5 && Math.abs(v) < d / 2 + 2.5; }; }), near = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]];
  const mat = pine => std({ roughness: .9, envMapIntensity: .55, side: THREE.DoubleSide }, { vpars: 'varying float vH; varying float vK; attribute float aK;', vert: 'vH=position.y; vK=aK;', pars: 'varying float vH; varying float vK;' + RINGF,
    albedo: `float l0=texture2D(uN,vW.xz*.013).r, l1=texture2D(uN,vec2(vW.x+vW.y*.7,vW.z-vW.y*.5)*.17).g, l2=texture2D(uN,vec2(vW.x-vW.y*.6,vW.z+vW.y*.8)*.6).b; float lf=l1*.5+l2*.5;
      vec3 lc=${pine ? 'mix(vec3(.018,.040,.014),vec3(.042,.070,.022),l0)' : 'mix(vec3(.030,.056,.014),vec3(.098,.108,.026),smoothstep(.35,.7,l0*.7+l1*.35))'}; diffuseColor.rgb=mix(mix(lc,lc*.22,smoothstep(.62,.30,lf)*.8)*(.4+.6*smoothstep(2.,8.,vH)),vec3(.10,.050,.032)*(.6+.8*l2),vK);`,
    emit: `vec2 pd=abs(vW.xz-vec2(-151.,-415.)); totalEmissiveRadiance+=diffuseColor.rgb*uTw*uLamp*(upl(vW,normalize(vN0)*(gl_FrontFacing?1.:-1.))+${pine ? '1.9*step(pd.x,12.)*step(pd.y,30.)*exp(-vH*.16)' : '0.'}+.25*exp(-vH*.3)*step(-470.,vW.z)*step(vW.z,60.));` });
  const tag = (g, k) => { g.setAttribute('aK', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); return g; };
  const lump = (r, c, sq, k, det) => { const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position, nn = g.attributes.normal, v = V3(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = .74 + .52 * noise(x * 1.2 + z * .7 + k * 9 + 20, y * 1.2 - z * .6 + 20); p.setXYZ(i, x * s + c[0], y * s * sq + c[1], z * s + c[2]); v.set(x, y * (sq < .6 ? 1.8 : 1), z).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } return tag(g, 0); };
  const limb = (a, b, r0, r1) => { const A = V3(...a), B = V3(...b), g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), 6, 1, true).toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), B.clone().sub(A).normalize()), V3(1, 1, 1))); return tag(g, 1); };
  const broad = (s, det) => { const r = rng(s), gs = [limb([0, -.5, 0], [.2, 4, .1], .30, .18)]; for (let k = 0; k < 6; k++) gs.push(lump(1.9 + r() * .9, [(r() - .5) * 4.6, 4.4 + r() * 3.6, (r() - .5) * 4.6], .9, k, det)); return mergeGeometries(gs); };
  const pineT = (s, det) => { const r = rng(s), bx = (r() - .5) * 2.4, bz = (r() - .5) * 2.4, P = [[0, -.5, 0], [bx * .4, 2.6, bz * .2], [bx, 5.4, bz], [bx * .7, 8.6, bz * 1.3]], gs = [0, 1, 2].map(i => limb(P[i], P[i + 1], .30 - i * .07, .23 - i * .07)); for (let k = 0; k < 8; k++) { const t = k / 7, a = r() * PI2, l = (3.1 - t * 2.2) * (.7 + .5 * r()), y = 4.6 + t * 4.6, i = y < 5.4 ? 1 : 2, u = (y - P[i][1]) / (P[i + 1][1] - P[i][1]), cx = P[i][0] + (P[i + 1][0] - P[i][0]) * u, cz = P[i][2] + (P[i + 1][2] - P[i][2]) * u; gs.push(limb([cx, y - .5, cz], [cx + l * Math.cos(a) * .8, y, cz + l * Math.sin(a) * .8], .10, .05), lump(1.5 + r() * .6 - t * .3, [cx + l * Math.cos(a), y + .2, cz + l * Math.sin(a)], .42, k, det)); } gs.push(lump(1.5, [bx * .7, 9.3, bz * 1.3], .5, 9, det)); return mergeGeometries(gs); };
  const make = d => [broad(1, d), broad(2, d), pineT(3, d), pineT(4, d), pineT(5, d)], geos = make(1), lite = make(0), bins = [[], [], [], [], []], ok = (x, z) => { const y = -z; return !(y < 26 && x > 60 || y < 14) && near.every(([a, b]) => inPoly(plan.lawn, x + a, y + b) && !plan.keep.some(q => inPoly(q, x + a, y + b))) && !halls.some(f => f(x, y)); };
  for (let i = 0; i < 2600; i++) { const x = -300 + R() * 555, z = -10 - R() * 840; if (!ok(x, z) || fbm(x * .013 + 5, z * .013, 3) < (z > -480 ? .43 : .40)) continue; const k = R() < .5 ? R() * 2 | 0 : 2 + (R() * 3 | 0); bins[k].push([x, 0, z, .75 + R() * .5]); }
  for (let i = 0; i < 26; i++) { const x = -196 + i * 5.3; bins[R() * 2 | 0].push([x, 0, -483.5 - R() * 3, .8 + R() * .4]); }      // 연못 북쪽
  [[-152.5, -400], [-149, -404.5], [-152, -408], [-153, -425], [-149.5, -429.5], [-152.3, -434]].forEach(([x, z], i) => bins[2 + i % 3].push([x, .1, z, .80 + .1 * (i % 3)]));
  for (let i = 0; i < 24; i++) for (const s of [-1, 1]) if (i > 2) bins[R() * 2 | 0].push([s * 46 + R() * 2, -.95, 92 + i * 15, .75 + R() * .3]);      // 세종대로 가로수
  const mats = [mat(false), mat(true)], cells = []; bins.forEach((b, k) => { const c = new Map(); for (const t of b) { const id = Math.round(t[0] / 110) + ',' + Math.round(t[2] / 110); if (!c.has(id)) c.set(id, []); c.get(id).push(t); } for (const l of c.values()) cells.push([l, k]); });
  cells.forEach(([b, k]) => { const m = new THREE.InstancedMesh(geos[k], mats[+(k > 1)], b.length); b.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.set(0, R() * PI2, 0); o.scale.set(s, s * (.9 + R() * .25), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); parts.push({ im: m, c: m.boundingSphere.center, R: m.boundingSphere.radius, r: 6, hi: geos[k], lo: lite[k] }); const near = b.some(t => Math.abs(t[0] + 127) < 75 && Math.abs(t[2] + 440) < 70); if (!near) m.layers.set(1); scene.add(m); });
}
// ── 궁궐: Blender 에서 만든 모델. 같은 조각은 묶어서 한 번에 그리고, 밤에는 등줄로 비춘다
const GOLDEN = 'vec3 lt=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.35,.5,.15)))*1.15+.02,.42);';
const NN = 'vec3 nn=normalize(vN0)*(gl_FrontFacing?1.:-1.); float ul=upl(vW,nn);', LIT = NN + GOLDEN + 'totalEmissiveRadiance+=lt*uTw*(ul*2.5+.07)*uLamp;';
const EMIT = { Door: NN + GOLDEN + 'totalEmissiveRadiance+=lt*uTw*min(ul,1.1)*1.35*uLamp+diffuseColor.rgb*vec3(1.,.62,.26)*uLamp*smoothstep(.12,.5,diffuseColor.r)*.30;', Tile: NN + 'totalEmissiveRadiance+=diffuseColor.rgb*(uTw*ul*1.6+vec3(.16,.20,.32)*.55)*uLamp;', Lamp: 'totalEmissiveRadiance+=mix(vec3(1.,.8,.52),uTw,.35)*uLamp*5.;', Water: '', Gold: LIT + 'totalEmissiveRadiance+=vec3(1.,.62,.18)*uLamp*.22;' };
EMIT.TileF = EMIT.Tile; EMIT.Wall = NN + GOLDEN + 'totalEmissiveRadiance+=lt*uTw*(ul*1.6+.34)*uLamp+diffuseColor.rgb*vec3(1.,.66,.32)*uLamp*smoothstep(.18,.55,diffuseColor.r)*.22;';   // 창호지로 새어 나오는 불빛
// 바닥과 돌: 등줄, 어도 양옆 등불의 동그란 빛, 등불 사이 품계석, 마당에 고루 퍼진 은은한 빛
const GROUND = NN + `float gy=-vW.z; vec2 ld=vec2(abs(vW.x)-6.,(fract(gy*.1)-.5)*10.); float lan=exp(-dot(ld,ld)*.16)*step(10.,gy)*step(gy,250.)*step(vW.y,.7)*(1.-step(100.,gy)*step(gy,124.))*(1.-step(190.,gy)*step(gy,211.));
  if(abs(vW.x)<8.2&&abs(vW.x)>7.&&gy>208.&&gy<251.&&vW.y>.05&&vW.y<1.2) lan=.55+.35*abs(nn.x)+.25*nn.y;
  totalEmissiveRadiance+=diffuseColor.rgb*(uTw*(ul*2.0+lan*.75+.15)+vec3(.05,.07,.12)*.9)*uLamp;`; for (const k of ['Granite', 'Stone', 'Sago', 'Soil', 'Paving', 'Grass', 'Slab']) EMIT[k] = GROUND;
let water = null, pond = null;
async function loadPalace() {
  const b = atob(glb.slice(glb.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  const g = await new GLTFLoader().parseAsync(u.buffer, ''), groups = new Map(), seen = new Set(), flip = new THREE.Matrix4().makeScale(-1, 1, 1); g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => { if (!m.isMesh) return; const neg = m.matrixWorld.determinant() < 0, e = m.matrixWorld.elements, k = m.geometry.uuid + m.material.uuid + neg + Math.round(e[12] / 90) + ',' + Math.round((e[14] + 30) / 90); if (!groups.has(k)) groups.set(k, { m, neg, list: [] }); groups.get(k).list.push(neg ? m.matrixWorld.clone().multiply(flip) : m.matrixWorld.clone()); });
  const flipped = new Map();
  for (const { m, neg, list } of groups.values()) {
    const t = m.material, n = t.name.split('.')[0]; let geo = m.geometry;
    if (neg && flipped.has(m.geometry)) geo = flipped.get(m.geometry); else if (neg) { geo = geo.clone(); flipped.set(m.geometry, geo); for (const a of ['position', 'normal']) { const p = geo.attributes[a]; for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); } const x = geo.index.array; for (let i = 0; i < x.length; i += 3) { const s = x[i]; x[i] = x[i + 1]; x[i + 1] = s; } }
    if (!seen.has(t)) { seen.add(t); t.emissive.set(0); t.side = THREE.DoubleSide; t.envMapIntensity = .9; if (t.map) t.map.anisotropy = 8; if (n.startsWith('Tile')) { t.roughness = .6; t.color.setScalar(.80); } if (n === 'Water') { t.roughness = .05; t.color.set(0x0b1a17); }
      const tint = { Grass: 'float gn=texture2D(uN,vW.xz*.06).r, gm=texture2D(uN,vW.xz*.011).g; diffuseColor.rgb=mix(vec3(.040,.062,.018),vec3(.098,.105,.036),gn*.5+gm*.5);', Soil: 'diffuseColor.rgb*=.78+.36*texture2D(uN,vW.xz*.017).g;', Paving: 'diffuseColor.rgb*=.80+.40*texture2D(uN,vW.xz*.021).g;', Slab: 'vec2 sv=vW.xz/vec2(1.2,.6); sv.x+=.5*mod(floor(sv.y),2.); vec2 sf=fract(sv); float sn=smoothstep(170.,60.,distance(vW,cameraPosition)); diffuseColor.rgb=vec3(.29,.275,.25)*(.86+.24*mix(.5,h21(floor(sv)),sn)+.12*texture2D(uN,vW.xz*.03).g)*mix(1.,step(.015,sf.x)*step(.03,sf.y)*.4+.6,sn);', Granite: 'diffuseColor.rgb*=vec3(1.05,1.02,1.);', Stone: 'diffuseColor.rgb*=vec3(1.12,1.07,1.02)*(.90+.28*texture2D(uN,vec2(vW.x+vW.z,vW.y)*.05).b*.8);', Tile: 'diffuseColor.rgb*=.80+.42*texture2D(uN,vW.xz*.23).r;', TileF: 'diffuseColor.rgb*=.80+.42*texture2D(uN,vW.xz*.23).r;', Plaster: 'diffuseColor.rgb*=.78+.4*texture2D(uN,vec2(vW.x+vW.z,vW.y*.4)*.31).r;' }[n] ?? '';
      // 처마 밑과 건물 안쪽은 하늘빛이 덜 닿는다
      const ao = `{ vec3 an=normalize(vN0)*(gl_FrontFacing?1.:-1.); float a=mix(.52,1.,smoothstep(-1.,.55,an.y)); for(int i=0;i<10;i++){ vec4 A=uRA[i]; vec2 d=A.zw+2.4-abs(vW.xz-A.xy); if(vW.y>uRB[i].x-.6&&vW.y<uRB[i].y&&min(d.x,d.y)>0.&&an.y<.5${/Tile|Plaster|Granite|Stone/.test(n) ? '&&false' : ''}) { a*=.78; break; } } reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a; }`;
      patch(t, { pars: RINGF, albedo: tint, emit: EMIT[n] ?? LIT, ao }); }
    const im = new THREE.InstancedMesh(geo, t, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = !/Soil|Grass|Slab|Water|Paving/.test(n); im.receiveShadow = true; im.name = m.parent.name + '|' + m.name; im.computeBoundingSphere(); if (!geo.boundingSphere) geo.computeBoundingSphere(); const e0 = list[0].elements; parts.push({ im, c: im.boundingSphere.center, R: im.boundingSphere.radius, r: geo.boundingSphere.radius * Math.hypot(e0[0], e0[1], e0[2]) }); scene.add(im); if (n === 'Water' && /^Pond/.test(m.parent.name + m.name)) water = im;
    if (n === 'Water' || /^(Gwang|SignGw|Gatehouse|Haetae|Courtyard|Throne|LotusPost|Lantern|Lite)/.test(m.parent.name + m.name)) im.layers.set(1);
  }
  // 경회루 연못: 거울처럼 비치는 물
  const w = 127, d = 112.5; pond = new Reflector(new THREE.PlaneGeometry(w, d), { textureWidth: 1024, textureHeight: 768, clipBias: .003, multisample: 2, shader: { name: 'Pond', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ...U }, vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vW; void main(){ vU=textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vU; varying vec3 vW;\n${HEAD}
      void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec2 p=vW.xz; float a=texture2D(uN,p*vec2(.05,.11)+vec2(uT*.006,uT*.004)).r-.5, b=texture2D(uN,p*vec2(.23,.31)-vec2(uT*.010,-uT*.013)).g-.5;
        vec2 rp=(vec2(a,b)*.9+vec2(b,a)*.6)*mix(.032,.010,smoothstep(10.,120.,dist)); vec2 uv=vU.xy/vU.w+vec2(rp.x*.6,rp.y*1.6); vec3 r=texture2D(tDiffuse,uv).rgb; float f=.10+.80*pow(1.-max(V.y,0.),3.5);
        float day=clamp(uHor.g*1.5,.03,1.); vec3 body=vec3(.020,.042,.032)*day*(.8+.8*texture2D(uN,p*.02).b); gl_FragColor=vec4(hazed(mix(body,r*vec3(.86,.94,.90),clamp(f,0.,.86)),vW),1.); }` } });
  pond.rotation.x = -Math.PI / 2; pond.position.set(-127.5, -1.33, -418.25); scene.add(pond);
  let plan; g.scene.traverse(m => { if (m.userData.plan) plan = JSON.parse(m.userData.plan); }); return plan;
}
// 북악산 아래 청와대 본관
{
  const y = GY(-235, -1180), h = (g, c, e = '') => { const m = new THREE.Mesh(g, std({ color: c, roughness: .6 }, { emit: e })); m.position.set(-235, y, -1180); far1(m); }; h(new THREE.BoxGeometry(56, 14, 26).translate(0, 5, 0), 0xc9c2b2, 'totalEmissiveRadiance+=vec3(1.,.7,.4)*.05*uLamp;'); h(new THREE.CylinderGeometry(.42, 1, 12, 4, 1).rotateY(Math.PI / 4).scale(48, 1, 25).translate(0, 18, 0), 0x2f5f78);
}
// 광장과 길의 가로등
{
  const L = []; for (let i = 0; i < 26; i++) for (const s of [-36, 36]) L.push([s, 96 + i * 22]); for (let x = -420; x <= 420; x += 30) if (Math.abs(x) > 40) L.push([x, 60], [x, 91]);
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.08, .12, 7, 6).translate(0, 3.5, 0), std({ color: 0x2c2f33, roughness: .6 }, {}), L.length), head = new THREE.InstancedMesh(new THREE.SphereGeometry(.28, 10, 8).translate(0, 7.1, 0), std({ color: 0xd8d4c8 }, { emit: 'totalEmissiveRadiance+=vec3(1.,.74,.42)*uLamp*5.;' }), L.length);
  L.forEach(([x, z], i) => { o.position.set(x, -.95, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); pole.setMatrixAt(i, o.matrix); head.setMatrixAt(i, o.matrix); }); for (const m of [pole, head]) { m.frustumCulled = false; far1(m); }
}

// ── 화면 합성과 조작
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .55, .9); comp.addPass(new RenderPass(scene, camera)); comp.addPass(bloom); comp.addPass(new OutputPass());
const ctl = new OrbitControls(camera, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, enablePan: false, zoomSpeed: .7, rotateSpeed: .5 });
let ratio = Math.min(devicePixelRatio, 1.5); function size() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 68 : 36; const lift = $('#panel').offsetHeight * .42; camera.setViewOffset(w, h, 0, lift, w, h); camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); } addEventListener('resize', size);
// 시점: [카메라, 바라볼 곳, 가장 가까이, 가장 멀리, 좌우로 돌 수 있는 각(라디안, 0이면 제한 없음), 그 가운데 방향]
const VIEWS = { '전체': [[-92, 50, 172], [2, 17, -70], 70, 900, 0], '광화문': [[-25, 2.6, 76], [0, 9.6, 0], 24, 130, .9], '처마 아래': [[-13, 2.2, 25], [-1.5, 12.6, 2], 15, 40, .7], '근정전': [[-21, 3.6, -224], [1.5, 10.2, -291.5], 30, 74, .54, 0], '경회루': [[-181, 3.4, -357.8], [-101, 7.2, -416], 40, 100, .12, -1.0], '하늘에서': [[-430, 440, 300], [-20, 0, -365], 120, 1300, 0] };
let fly = null, view = '전체', base = 0, dir = -1;
function go(n, instant) { const [p, t, a, b, lim, mid] = VIEWS[n]; view = n; keys.stop(); fly = { p0: camera.position.clone(), t0: ctl.target.clone(), p1: V3(...p), t1: V3(...t), u: instant ? 1 : 0 }; ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; ctl.minDistance = 1; ctl.maxDistance = 4000; fly.end = () => { base = mid ?? Math.atan2(p[0] - t[0], p[2] - t[2]); ctl.minDistance = a; ctl.maxDistance = b; if (lim) { ctl.minAzimuthAngle = base - lim; ctl.maxAzimuthAngle = base + lim; } };
  document.querySelectorAll('#views button[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === n)); }
const btn = (box, label, fn, cls, title) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (title) { b.title = title; b.setAttribute('aria-label', title); } b.onclick = () => fn(b); $(box).append(b); return b; };
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
let auto = true; const spin = btn('#views', '자동 회전', b => { auto = !auto; b.setAttribute('aria-pressed', auto); }); spin.setAttribute('aria-pressed', true);
// 밤 조명. 자동은 초저녁 노을빛, 야간 개장 금빛, 자정 뒤 달빛으로 바뀐다
const COL = { 금빛: [1, .56, .16], 노을빛: [1, .40, .14], 한지빛: [1, .78, .52], 달빛: [.46, .62, 1], 청사초롱: [1, .20, .16], 비취빛: [.24, .95, .58] }; let color = null; const tw = U.uTw.value, want = V3(...COL.금빛);
const press = () => document.querySelectorAll('#colors button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.c || null) === color));
btn('#colors', '자동', () => { color = null; press(); }); for (const n in COL) { const b = btn('#colors', '', () => { color = n; press(); if (S.lamp < .5) hour = 20.5; }, 'chip', n); b.dataset.c = n; b.style.setProperty('--c', `rgb(${COL[n].map(v => 255 * Math.pow(v, .45)).join(',')})`); } press();
let hour = q.has('t') ? +q.get('t') : 16.2, playing = q.get('play') !== '0'; const range = $('#hour'), play = $('#play');
const setPlay = v => { playing = v; play.textContent = v ? '정지' : '재생'; play.setAttribute('aria-pressed', v); }; setPlay(playing); play.onclick = () => setPlay(!playing); range.oninput = () => { hour = +range.value % 24; setPlay(false); };
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT/.test(e.target.tagName)) { e.preventDefault(); setPlay(!playing); } });

// 가까운 묶음부터 그려 가려진 픽셀을 건너뛰고, 화면에서 두 픽셀이 안 되는 조각은 그리지 않는다. 멀리 있는 나무는 가벼운 모양으로 바꾼다
function sortParts() { const px = innerHeight * ratio / 2 / Math.tan(camera.fov * Math.PI / 360); for (const { im, c, R, r, hi, lo } of parts) { const d = Math.max(1, camera.position.distanceTo(c) - R); im.renderOrder = Math.min(800, Math.round(d)); if (hi) im.geometry = d > 150 ? lo : hi; if (im !== water) im.visible = r * px / d > 1.6; } }
function apply(dt) {
  sortParts();
  setHour(hour); const n = U.uNight.value = S.night; U.uLamp.value = S.lamp; U.uCity.value = S.city;
  U.uCloudCol.value.copy(S.col).multiplyScalar(Math.min(1.05, S.power * .32)).addScaledVector(S.glow, .4).addScaledVector(S.hor, .35).addScalar(.01);
  // 그림자 범위를 보고 있는 곳에 맞춘다
  const dist = camera.position.distanceTo(ctl.target), Rr = Math.min(330, Math.max(56, dist * .95)); if (Math.abs(Rr - shadowR) > shadowR * .18 || shadowC.distanceTo(ctl.target) > Rr * .15) { shadowR = Rr; shadowC.copy(ctl.target); const c = sun.shadow.camera; c.left = c.bottom = -Rr; c.right = c.top = Rr; c.near = 50; c.far = 1700; c.updateProjectionMatrix(); sun.shadow.bias = -.00025 - Rr * 1.2e-6; renderer.shadowMap.needsUpdate = true; }
  sun.target.position.copy(shadowC); sun.color.setRGB(S.col.x, S.col.y, S.col.z, THREE.LinearSRGBColorSpace); sun.intensity = S.power * .98; sun.castShadow = S.power > .02; if (Math.abs(hour - shadowH) > .045) { renderer.shadowMap.needsUpdate = true; shadowH = hour; sun.position.copy(S.sun).multiplyScalar(850).add(shadowC); } else if (renderer.shadowMap.needsUpdate) sun.position.copy(S.sun).multiplyScalar(850).add(shadowC);
  moon.intensity = .32 * n; renderer.toneMappingExposure = .92 + n * (.16 + .55 * smooth(70, 300, camera.position.y)); bloom.strength = .05 + .20 * S.lamp;
  if (Math.abs(hour - envH) > .25) { const e = pmrem.fromScene(envScene, .02, .1, 10); env?.dispose(); env = e; scene.environment = e.texture; scene.environmentIntensity = .92; envH = hour; }   // 반사와 간접광
  want.set(...COL[color ?? (hour > 12 && hour < 19 ? '노을빛' : hour < 7 ? '달빛' : '금빛')]); tw.lerp(want, 1 - Math.exp(-dt * 2)); if (pond) { pond.visible = camera.position.distanceTo(pond.position) < 340; if (water) water.visible = !pond.visible; }
  range.value = hour; const mm = Math.floor(hour * 60); $('#clock b').textContent = String(Math.floor(mm / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(mm % 60 / 10) * 10).padStart(2, '0'); $('#clock span').textContent = phase(hour);
}
size(); let last = 0, slow = 0, fast = 0, frames = 0, drag = false; renderer.domElement.addEventListener('pointerdown', () => drag = true); addEventListener('pointerup', () => drag = false);
const keys = moveKeys({ camera, ctl, ground: (x, z) => Math.max(0, GY(x, z)) + 1.5, box: [-480, 480, -850, 350, 600], walk: 3.5, max: 120, reach: 110, can: () => !fly, onStart: () => { auto = false; spin.setAttribute('aria-pressed', false); } });
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; U.uT.value += dt * (playing ? 3 : 1); if (playing) hour = (hour + dt * .55) % 24; apply(dt);
  if (fly) { fly.u = Math.min(1, fly.u + dt / 2.6); const k = fly.u * fly.u * (3 - 2 * fly.u), D = fly.p0.distanceTo(fly.p1); camera.position.lerpVectors(fly.p0, fly.p1, k); camera.position.y += Math.sin(Math.PI * k) * Math.min(70, D * .32); ctl.target.lerpVectors(fly.t0, fly.t1, k); if (fly.u >= 1) { fly.end(); fly = null; } }
  // 땅속으로 들어가지 않게 내려다보는 각도를 제한한다
  const p = camera.position, r = p.distanceTo(ctl.target), g = Math.max(0, GY(p.x, p.z)) + (view === '하늘에서' || view === '전체' ? 24 : .9); ctl.maxPolarAngle = Math.acos(Math.max(-.98, Math.min(.98, (g - ctl.target.y) / r)));
  // 땅에 선 시점은 담과 행각에 부딪히지 않게 좌우로 오가고, 높은 시점은 한 바퀴 돈다
  const lim = VIEWS[view][4]; ctl.autoRotate = auto && !fly && !drag; if (lim) { let a = ctl.getAzimuthalAngle() - base; a = Math.atan2(Math.sin(a), Math.cos(a)); if (a > lim * .7) dir = 1; if (a < -lim * .7) dir = -1; } else dir = -1; ctl.autoRotateSpeed = dir * (lim ? .32 : .55); ctl.enabled = !fly; if (!fly) { keys.move(dt); ctl.update(); } else camera.lookAt(ctl.target);
  comp.render(); frames++;
  if (frames > 40 && !document.hidden) { slow = slow * .95 + (dt > .024 ? 1 : 0) * .05; if (slow > .7 && ratio > .75) { ratio = Math.max(.75, ratio - .25); slow = fast = 0; size(); } fast = dt < .0185 ? fast + dt : Math.max(0, fast - dt * 4); if (fast > 8 && ratio < Math.min(devicePixelRatio, 1.5)) { ratio += .25; fast = -30; size(); } }   // 느리면 해상도를 낮추고, 여유가 이어지면 되돌린다
  requestAnimationFrame(frame);
}
plant(await loadPalace()); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); camera.position.set(...VIEWS[view][0]); ctl.target.set(...VIEWS[view][1]); fly.end(); fly = null; ctl.update(); apply(10); comp.render(); renderer.getContext().finish();
$('#msg').classList.add('done'); requestAnimationFrame(frame); if (import.meta.env.VITE_TEST) window.__palace = { get ratio() { return ratio; }, get frames() { return frames; }, get hour() { return hour; }, camera, ctl, scene, info: renderer.info };
