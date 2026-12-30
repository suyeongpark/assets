import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, air, relief, makePatch } from '../../../../shared/shader.js';
import { bytes } from '../../../../shared/stage.js';
import META from './meta.json';
import tDeco from './tex_Deco.jpg?b64'; import tTile from './tex_Tile.jpg?b64'; import tGTile from './tex_GTile.jpg?b64'; import tBTile from './tex_BTile.jpg?b64'; import tRTile from './tex_RTile.jpg?b64'; import tStone from './tex_Stone.jpg?b64'; import tBlock from './tex_Block.jpg?b64';
// 재질과 빛. 모델 좌표(x 동, y 북, z 위) -> 화면 좌표(x, 위, -북)
export const P = (x, y, z) => new THREE.Vector3(x, z, -y);
const lights = [...META.lamps.map(l => [l[0], l[1], l[2] + 3.4, 1, 8]), ...META.glow.map(l => [l[0], l[1], l[2], l[3] ? .8 : .55, 5.5])];
// 등이 많아 화소마다 더하면 느리다. 공간 격자에 [평균 방향, 세기]를 미리 담아 두고 한 번에 읽는다(불국사 화면의 방식)
const G0 = [-150, -60, -650], GS = [360, 190, 930], GN = [120, 64, 310]; let grid;
{
  const [nx, ny, nz] = GN, A = new Float32Array(nx * ny * nz * 4), D = new Uint8Array(nx * ny * nz * 4).fill(128), c = GS.map((s, i) => s / GN[i]);
  for (const [x, y, z, k, R] of lights) { const p = [x, z, -y], reach = R * 2.6, lo = p.map((v, i) => Math.max(0, Math.floor((v - reach - G0[i]) / c[i]))), hi = p.map((v, i) => Math.min(GN[i] - 1, Math.ceil((v + reach - G0[i]) / c[i])));
    for (let j = lo[2]; j <= hi[2]; j++) for (let i = lo[1]; i <= hi[1]; i++) for (let h = lo[0]; h <= hi[0]; h++) { const dx = p[0] - G0[0] - (h + .5) * c[0], dy = p[1] - G0[1] - (i + .5) * c[1], dz = p[2] - G0[2] - (j + .5) * c[2], d = Math.hypot(dx, dy, dz); if (d > reach) continue; const w = k / (1 + d * d / (R * R) * 2.4) * (1 - (d / reach) ** 2), q = ((j * ny + i) * nx + h) * 4, m = w / Math.max(d, 1.5); A[q] += dx * m; A[q + 1] += dy * m; A[q + 2] += dz * m; A[q + 3] += w; } }
  for (let i = 0; i < nx * ny * nz; i++) { const q = i * 4, w = A[q + 3]; if (w > 0) for (let k = 0; k < 3; k++) D[q + k] = 127.5 + 127.5 * Math.max(-1, Math.min(1, A[q + k] / w)); D[q + 3] = Math.min(255, w * 128); }
  grid = new THREE.Data3DTexture(D, nx, ny, nz); grid.format = THREE.RGBAFormat; grid.minFilter = grid.magFilter = THREE.LinearFilter; grid.needsUpdate = true;
}
const room = id => { const [x, y, z, r] = META.chunks.find(q => q.id === id).at; return new THREE.Vector4(x, z, -y, r); };
export const U = { ...baseUniforms(S), uLow: { value: 0 }, uEq: { value: S.eq }, uSnow: { value: 0 }, uSea: { value: new THREE.Vector4(0, 1, 0, 0) }, uMist: { value: 0 }, uFest: { value: 0 }, uSunCol: { value: new THREE.Vector3() }, uSunC: { value: S.col }, uPx: { value: .001 }, uG: { value: grid }, uIn: { value: 0 }, uRA: { value: room('daejo') }, uRB: { value: room('seolbeop') }, uDayIn: { value: new THREE.Vector3() } };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunCol,uSunC,uDayIn; uniform float uNight,uLamp,uT,uLow,uSnow,uMist,uFest,uIn,uPx; uniform mat3 uEq; uniform vec4 uSea,uRA,uRB; uniform mediump sampler3D uG;
${H21}${air()}
// 안개: 먼 공기에 더해, 새벽에는 골짜기 바닥에 낮게 깔린다
vec3 hazed(vec3 c, vec3 w){ if(uIn>.5) return c; vec3 v=w-cameraPosition; float d=length(v); vec3 rd=v/d; float f=1.-exp(-pow(d/6500.,1.15)); vec3 a=airCol(rd);
  if(uMist>.01){ float n=texture2D(uN,w.xz*.0021+uT*.0011).r*.6+texture2D(uN,w.xz*.0083-uT*.0017).g*.4, floorY=clamp(-(-w.z)*.19+52.,-60.,118.); float top=floorY+2.+n*34.; float below=smoothstep(top+26.,top-14.,w.y); float m=1.-exp(-uMist*(d*.0027*below+d*.0005)); c=mix(c,mix(a,vec3(.94,.98,1.06)*dot(a,vec3(.333)),.74)*1.24+uSunCol*.018,clamp(m,0.,.96)*(1.-.35*smoothstep(0.,60.,60.-d))); }
  return mix(c,a,f); }
vec3 lamps(vec3 w, vec3 n){ if(uLamp<.01) return vec3(0.); vec3 g=(w+n*.5-vec3(${G0}))/vec3(${GS}); if(any(lessThan(g,vec3(0.)))||any(greaterThan(g,vec3(1.)))) return vec3(0.); vec4 e=texture(uG,g); vec3 d=e.rgb*2.-1.; return vec3(1.,.62,.30)*e.a*2.*(max(dot(n,d),0.)*.9+.16)*uLamp*1.5; }
float snowOn(vec3 w, vec3 n){ return uSnow*smoothstep(.45,.75,n.y+(texture2D(uN,w.xz*.35).r-.5)*.5); }`;
const NW = 'vec3 nW=normalize(vN0)*(gl_FrontFacing?1.:-1.);';
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vI;', wrap: ({ emit = '', snow = true, albedo = '', dark, inner, ...o }) => ({ ...o, pre: (o.pre ?? '') + 'vI=0.;', inst: 'vI=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);',
  albedo: `${NW}\n${albedo}\n` + (snow ? '{ float sn=snowOn(vW,nW); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88)*(.92+.12*texture2D(uN,vW.xz*2.).g),sn); }' : ''),
  occ: inner ? `{ reflectedLight.directDiffuse*=0.; reflectedLight.directSpecular*=0.; reflectedLight.indirectDiffuse*=.0; reflectedLight.indirectSpecular*=vec3(.55,.42,.28); }` : '',
  emit: (inner ? `totalEmissiveRadiance+=diffuseColor.rgb*inside(vW,nW);` : dark ? '' : 'totalEmissiveRadiance+=diffuseColor.rgb*lamps(vW,nW);') + '\n' + emit, ...(inner ? { pars: (o.pars ?? '') + INSIDE } : {}) }) });
// 집 안의 빛: 문으로 드는 낮빛, 불단의 촛불, 천장의 연등을 자리에서 바로 셈한다
const INSIDE = `vec3 inside(vec3 w, vec3 n){ vec3 da=w-uRA.xyz, db=w-uRB.xyz; bool A=dot(da,da)<dot(db,db); vec3 q=A?da:db; float t=A?uRA.w:uRB.w, c=cos(t), s=sin(t); vec3 p=vec3(q.x*c-q.z*s,q.y,-q.x*s-q.z*c), m=vec3(n.x*c-n.z*s,n.y,-n.x*s-n.z*c);
  float L=A?9.3:16.1, W=A?7.2:8.1, H=A?6.4:7.; vec3 g=vec3(0.);
  float dz=W-p.z, sp=smoothstep(L*1.05,L*.35,abs(p.x)); g+=uDayIn*(.24+.95*max(m.z,0.)+.65*max(m.y,0.)*smoothstep(W*1.6,0.,dz))*exp(-dz*.075)*(.45+.55*sp);
  for(int i=-1;i<2;i++){ vec3 l=vec3(float(i)*(A?3.4:5.6),A?3.4:3.1,A?.3:-2.6)-p; float d=length(l); g+=vec3(1.,.66,.34)*(.30+.70*max(dot(m,l/d),0.))*(A?1.15:1.35)/(1.+d*d*(A?.055:.035)); }
  g+=vec3(1.,.72,.42)*(.42+.30*m.y*-1.*step(m.y,0.)+.25*max(m.y,0.))*smoothstep(0.,H,p.y+2.)*.75; if(A) g+=vec3(1.,.70,.38)*.35*smoothstep(6.,13.,p.y)*(.5+.5*abs(m.x)); return g*(.94+.06*sin(uT*7.+p.x)*sin(uT*4.3)); }`;
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);
const image = (s, rep) => { const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.ready = createImageBitmap(new Blob([bytes(',' + s)]), { imageOrientation: 'flipY' }).then(b => { t.image = b; t.flipY = false; t.needsUpdate = true; }); return t; };
export const TEX = { Deco: image(tDeco), Tile: image(tTile, 1), GTile: image(tGTile, 1), BTile: image(tBTile, 1), RTile: image(tRTile, 1), Stone: image(tStone, 1), Block: image(tBlock, 1) };
export const textures = Promise.all(Object.values(TEX).map(t => t.ready));
const box = n => { const [x, y, w, h] = META.reg[n]; return `(px.x>${x + 5}.&&px.x<${x + w - 5}.&&px.y>${y + 5}.&&px.y<${y + h - 5}.)`; };
// 창의 불빛: 창 무늬가 있는 자리에서만 종이 빛깔을 밝힌다. 칸마다 켜는 때가 다르다
const WINDOW = `{ vec2 px=vec2(vMapUv.x,1.-vMapUv.y)*2048.; if(${['win', 'win2', 'win3', 'winl', 'glassdoor'].map(box).join('||')}){ float l=dot(sampledDiffuseColor.rgb,vec3(.333)), r=h21(floor(vec2(vW.x+vW.z*.7,vW.y)/vec2(3.6,3.4))); totalEmissiveRadiance+=vec3(1.,.66,.32)*smoothstep(.02,.07,l)*uLamp*step(.24,r)*(.8+1.3*fract(r*7.)); } }`;
const ROOF = '{ float a=texture2D(uN,vW.xz*.035).r, b=texture2D(uN,vW.xz*.5).g; diffuseColor.rgb*=mix(vec3(.86,.89,.94),vec3(1.10,1.05,.94),a)*(.84+.32*b); }';
// 먼 지붕의 기왓골: 줄마다 둥근 수키와와 골의 그늘. 멀어지면 고르게 섞는다
const FURROW = `{ float u=vMapUv.x, f=fract(u)-.5, w=fwidth(u), k=smoothstep(.65,.12,w); float ro=1.-smoothstep(.22,.34,abs(f)); diffuseColor.rgb*=mix(.92,mix(.50,1.16,ro),k); }`, FURROWN = relief('float u=vMapUv.x, f=fract(u)-.5, w=fwidth(u); hg=sqrt(max(0.,1.-f*f*10.))*.10*smoothstep(.45,.10,w);');
const STONE = '{ vec3 an=abs(vN0); vec2 su=an.y>.6?vW.xz:(an.x>an.z?vW.zy:vW.xy); float a=texture2D(uN,su*.045).r, c=texture2D(uN,vec2(su.x*.8,su.y*.07)).b; diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.60,.55),smoothstep(.50,.80,a*.6+c*.5)*(an.y>.6?.3:.62)); }';
const map = (t, k, o, p) => std({ map: TEX[t], roughness: k, side: THREE.DoubleSide, ...o }, p);
export const mats = {
  Deco: map('Deco', .78, {}, { emit: WINDOW }), Tile: map('Tile', .62, {}, { albedo: ROOF }), GTile: map('GTile', .5, {}, { albedo: ROOF }), BTile: map('BTile', .42, {}, { albedo: ROOF }), RTile: map('RTile', .5, {}, { albedo: ROOF }),
  Stone: map('Stone', .85, {}, { albedo: STONE }), Block: map('Block', .9, {}, { albedo: STONE + 'diffuseColor.rgb*=.92;' }), Rock: map('Stone', .92, {}, { albedo: 'vec3 ra=abs(vN0); vec2 rq=ra.y>.62?vW.xz:(ra.x>ra.z?vW.zy:vW.xy)+vW.xz*.3; vec3 r1=texture2D(uN,rq*.21+vI).rgb, r2=texture2D(uN,rq*.83).gbr; diffuseColor.rgb*=mix(vec3(.40,.40,.36),vec3(.66,.64,.58),r1.r*.7+vI*.3)*(.55+.80*r2.r); { float g=r1.g*.6+r2.b*.4; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.040,.058,.018),vec3(.085,.105,.032),r2.g),smoothstep(.44,.62,g+.10*vN0.y)*smoothstep(.1,.8,vN0.y)*.85); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.31,.27),smoothstep(.66,.74,r2.b*.6+r1.b*.4)*.6); }', bump: 'normal=normalize(normal+mat3(viewMatrix)*((r1-.5)*.75+(r2-.5)*.55));' }),
  Lamp: std({ color: 0xffffff, side: THREE.DoubleSide }, { snow: false, albedo: 'diffuseColor.rgb=vec3(.80,.74,.60);', emit: 'totalEmissiveRadiance+=vec3(1.,.66,.32)*uLamp*3.2;' }), Gilt: std({ color: 0xd8a040, roughness: .34, metalness: .85 }, { snow: false }),
};
for (const n of ['Tile', 'GTile', 'BTile', 'RTile']) mats[n + 'F'] = map(n, .66, {}, { albedo: ROOF + FURROW, bump: FURROWN });
export const inner = { Deco: map('Deco', .62, {}, { inner: true, snow: false }), Stone: map('Stone', .8, {}, { inner: true, snow: false }), Gilt: std({ color: 0xc4862c, roughness: .34, metalness: .5, side: THREE.DoubleSide }, { inner: true, snow: false, albedo: '{ vec3 e=normalize(cameraPosition-vW); float f=1.-max(dot(nW,e),0.); diffuseColor.rgb*=mix(1.12,.42,smoothstep(.25,.95,f))*(.62+.38*smoothstep(-.6,.5,nW.y)); }' }), Lamp: std({ color: 0xffffff }, { inner: true, snow: false, emit: 'totalEmissiveRadiance+=vec3(1.,.62,.26)*3.5;' }) };
for (const k in inner) inner[k].name = 'Inner';
export const LANTERN = o => std({ map: TEX.Deco, roughness: .7, side: THREE.DoubleSide }, { snow: false, ...o });
