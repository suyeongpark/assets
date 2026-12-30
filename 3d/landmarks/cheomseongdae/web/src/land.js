import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from '../../../../shared/noise.js';
import LAY from './layout.json';
import { GARDEN, GRASS, std } from './look.js';
// 땅: 마사토 마당, 잔디, 산책로, 꽃밭, 월성 언덕, 둘러싼 산 (높이는 cheomseongdae.py가 만든다)
const PI2 = Math.PI * 2, { rs: TR, na: NA, h: TH } = LAY.terrain, MND = LAY.mounds;
const domeH = (r, Rm, H) => { const t = r / Rm; return t >= 1 ? 0 : H * Math.pow(1 - t * t, .75) * (1 - .1 * t); };
// 땅의 높이 (화면 좌표)
export function GY(x, z) {
  const r = Math.hypot(x, z); let i = 0; while (i < TR.length - 2 && r > TR[i + 1]) i++;
  const a = ((Math.atan2(-z, x) / PI2 + 1) % 1) * NA, j = Math.floor(a), u = a - j, v = THREE.MathUtils.clamp((r - TR[i]) / (TR[i + 1] - TR[i]), 0, 1), H = (i, j) => TH[i * NA + j % NA] / 10;
  let h = (H(i, j) * (1 - u) + H(i, j + 1) * u) * (1 - v) + (H(i + 1, j) * (1 - u) + H(i + 1, j + 1) * u) * v;
  for (const [mx, my, Rm, Hm] of MND) { const d = Math.hypot(x - mx, -z - my); if (d < Rm) h = Math.max(h, domeH(d, Rm, Hm)); } return h;
}
// 돌려주는 것은 고양이가 디딜 땅
export function buildLand(scene) {
  const p = [], idx = []; TR.forEach((r, i) => { for (let j = 0; j < NA; j++) { const a = j / NA * PI2; p.push(r * Math.cos(a), TH[i * NA + j] / 10, -r * Math.sin(a)); } });
  for (let i = 0; i < TR.length - 1; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + (j + 1) % NA, c = a + NA, d = b + NA; idx.push(a, c, d, a, d, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); for (let j = 0; j < NA; j++) g.attributes.normal.setXYZ(j, 0, 1, 0);
  const land = new THREE.Mesh(g, std({ roughness: .97 }, {
    albedo: `${GRASS} float r0=length(vW.xz), sd=1e4; for(int i=0;i<${LAY.paths.length};i++){ vec4 s=uPath[i]; vec2 d=s.zw-s.xy, k=vW.xz-s.xy; sd=min(sd,length(k-d*clamp(dot(k,d)/dot(d,d),0.,1.))-1.7); }
      float wob=(g1-.5)*.5+(g2-.5)*.25; float sand=max(smoothstep(27.2,26.8,r0+wob),smoothstep(.2,-.2,sd+wob)); vec3 sandC=mix(vec3(.47,.37,.255),vec3(.60,.49,.355),clamp(g1*.55+g2*.35+g3*.25,0.,1.))*(.86+.24*g0); sandC*=1.-.18*smoothstep(.35,.0,abs(r0-19.))-.10*smoothstep(4.6,3.3,max(abs(vW.x),abs(vW.z)));
      float weeds=smoothstep(.66,.80,g1*.6+g2*.4)*smoothstep(27.,20.,r0)*.35; diffuseColor.rgb=mix(lawn,mix(sandC,lawn,weeds),sand);
      vec2 fq=abs(vW.xz-uField.xy)-uField.zw; float fd=max(fq.x,fq.y); float fl=smoothstep(.4,-.4,fd+wob*2.); vec3 soil=mix(vec3(.10,.085,.05),uLawn*.8,.55); diffuseColor.rgb=mix(diffuseColor.rgb,mix(soil,uBloom,smoothstep(10.,70.,distance(vW,cameraPosition))*.75*(.7+.6*g1)),fl);
      float hill=smoothstep(700.,1100.,r0), n0=texture2D(uN,vW.xz*.0011).r, n1=texture2D(uN,vW.xz*.009+vW.y*.004).g, n2=texture2D(uN,vW.xz*.05).b; vec3 wood=mix(vec3(.020,.036,.016),mix(uLeafA,uLeafB,n0)*vec3(.16),.55+.4*n1)*(.45+.8*n2*n1+.4*n1); diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(uLawn*.7,uDry*.8,step(.5,n1)),wood,smoothstep(6.,30.,vW.y+n1*8.)),hill);`,
    pars: GARDEN, emit: `totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.66,.34)*pools(vec3(vW.x,0.,vW.z))*1.1+vec3(1.,.80,.62)*(garden(vW)*1.1+.13)*fl)*uLamp*uDim; { float hz=smoothstep(60.,8.,vW.y)*smoothstep(260.,500.,r0)*smoothstep(3600.,1500.,r0); vec2 tc=floor(vW.xz/26.); float on=step(.93,h21(tc))*smoothstep(.0,.6,vW.z<0.?1.:.25); vec2 tf=fract(vW.xz/26.)-.5; totalEmissiveRadiance+=vec3(1.,.72,.42)*on*hz*uCity*smoothstep(.10,.0,length(tf))*2.; }` }));
  land.material.name = 'Land'; land.receiveShadow = true; land.renderOrder = 3; scene.add(land);
  // 고분
  const mm = std({ roughness: .97 }, { albedo: `${GRASS} diffuseColor.rgb=mix(lawn,uDry*(.95+.5*g1)*(.8+.4*g3),.72);`, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.38)*uLamp*uDim*(1.5*exp(-vW.y*.42)+.10)*.42*smoothstep(240.,60.,length(vW.xz-vec2(-60.,40.)));', far: true });
  const gs = MND.map(([x, y, Rm, H]) => {
    const n = 22, s = 72, p = [], id = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j < s; j++) {
      const r = Rm * i / n * 1.02, a = j / s * PI2, w = 1 + .035 * (noise(Math.cos(a) * 1.6 + x, Math.sin(a) * 1.6 + y) - .5);
      p.push(x + r * w * Math.cos(a), i === n ? -.3 : domeH(r, Rm, H) + .12 * noise(r * .3 + x, a * 3) - .06, -y - r * w * Math.sin(a));
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) { const a = i * s + j, b = i * s + (j + 1) % s; id.push(a, a + s, b + s, a, b + s, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); return g;
  });
  const M = new THREE.Mesh(mergeGeometries(gs), mm); M.receiveShadow = true; M.renderOrder = 2; scene.add(M);
  return land;
}
