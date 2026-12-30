import * as THREE from 'three';
import { fbm, ridged, smooth } from '../../../../shared/noise.js';
import { U, std } from './look.js';
// 땅: 궁궐 둘레의 평지와 도시, 북악산(342m), 인왕산(338m), 그 뒤 북한산, 남쪽의 남산
// 궁궐 담 안쪽은 glb 의 땅이 덮는다. 그 자리를 그림으로 만들어 지형에서 도려낸다
export const LAWN = [[-216,-8],[218,-8],[218,74],[217,104],[214,233],[212,248],[212,263],[213,353],[212,407],[204,407],[203,428],[213,429],[213,461],[233,462],[257,580],[254,706],[245,755],[226,791],[182,828],[15,851],[-47,859],[-71,857],[-99,853],[-144,842],[-160,838],[-240,816],[-274,806],[-289,800],[-289,775],[-304,764],[-304,745],[-297,660],[-289,560],[-276,421],[-261,312],[-259,296],[-249,226],[-234,142],[-217,46]];
const KERB = [[-222,-20],[-130,-19.5],[-106,-22.5],[-88,-28],[-71,-36.5],[-60,-43.5],[-49,-50.5],[-39,-56.5],[-29,-61.5],[-19,-65.5],[-9,-68],[0,-69],[13,-69],[26,-66.5],[34,-63],[41,-60],[52,-52],[68,-39],[76,-32],[97,-17.5],[121,-9.5],[150,-2],[183,6],[208,13]];      // 광화문 앞 인도의 찻길 쪽 가장자리
export const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const mask = () => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 3072; const g = c.getContext('2d'); g.fillStyle = '#fff';
  const X = x => (x + 312) / 580 * 2048, Y = y => (1 - (y + 70) / 940) * 3072; g.beginPath(); LAWN.forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.fill(); g.beginPath();
  [[-215.5, 0], ...KERB.map(([x, y]) => [Math.max(x, -215.5), y + .6]), [208, 20]].forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.fill();
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
};
// 봉우리: [x, z, 높이, 반지름 x, z, 뾰족한 정도]
const PK = [[-377, -1883, 305, 1050, 880, 1.45], [-1720, -932, 300, 900, 1350, 1.35], [-1330, -1720, 165, 900, 700, 1.3], [620, -2250, 135, 1700, 800, 1.2], [-313, -6300, 690, 3400, 2500, 1.25], [1500, -7700, 800, 4200, 2800, 1.3], [-3300, -7000, 430, 4000, 2600, 1.2], [2900, -800, 95, 1000, 1700, 1.2], [1122, 2713, 228, 1150, 850, 1.3], [5200, -5200, 430, 4600, 3000, 1.2]];
export const mount = (x, z) => {
  let h = 0;
  for (const [a, b, H, u, v, p] of PK) {
    const X = x - a, Z = z - b, w = 1 + .22 * Math.sin(Math.atan2(Z, X) * 5 + a) + .10 * Math.sin(Math.atan2(Z, X) * 11 + b), d = Math.hypot(X / u, Z / v) / w;
    if (d < 1) h = Math.max(h, H * Math.pow(1 - d, p));
  }
  if (h < .5) return 0; const s = smooth(0, 60, h), k = ridged(x * .0032 + 3, z * .0032 + 8, 5), q = fbm(x * .02, z * .02, 3);
  return (h + s * ((k - .45) * Math.min(150, h * .62) * (1 - smooth(.78, 1, h / 305) * .75) + (q - .5) * 16)) * smooth(0, 260, Math.max(-312 - x, x - 262, -862 - z, z - 8));
};
const flat = z => -.97 * smooth(8, 52, z);
export const GY = (x, z) => { const m = mount(x, z); return m > 0 ? m + flat(z) - .03 : flat(z) - .03; };      // 땅의 높이
export const base = (x, z) => Math.max(z > 0 ? -.97 : 0, GY(x, z));      // 궁궐 바닥까지 더한 맨땅의 높이

export function buildLand(scene) {
  U.uMask.value = mask();
  const strip = (xs, zs) => {
    const p = [], idx = [], n = zs.length; for (const x of xs) for (const z of zs) p.push(x, GY(x, z), z);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const ax = (a, mid, step, far, k) => {
    const r = [a]; let v = a, s = step; const dir = Math.sign(far - a);
    while ((far - v) * dir > 0) { if (Math.abs(v - a) > mid) s *= k; v += s * dir; r.push(v); } return r;
  };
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
      if(vW.x<-600.&&vW.y>40.||vW.z<-1500.) totalEmissiveRadiance+=vec3(.5,.6,.9)*.002*uNight;` }));
  m.material.name = 'Land'; m.receiveShadow = true; m.renderOrder = 900; m.layers.enable(3); scene.add(m);
}
