import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, air, relief, makePatch } from '../../../../shared/shader.js';
import { bytes } from '../../../../shared/stage.js';
import META from './meta.json';
import tDeco from './tex_Deco.jpg?b64'; import tTile from './tex_Tile.jpg?b64'; import tBTile from './tex_BTile.jpg?b64'; import tCTile from './tex_CTile.jpg?b64'; import tStone from './tex_Stone.jpg?b64'; import tBlock from './tex_Block.jpg?b64'; import tSago from './tex_Sago.jpg?b64'; import tOld from './tex_Old.jpg?b64';
// 재질과 빛. 모델 좌표(x 동, y 북, z 위) -> 화면 좌표(x, 위, -북)
export const P = (x, y, z) => new THREE.Vector3(x, z, -y);
const lights = [...META.lamps.map(l => [l[0], l[1], l[2] + 3.2, 1, 7.5]), ...META.low.map(l => [l[0], l[1], l[2] + .9, .42, 3.2]), ...META.glow.map(l => [l[0], l[1], l[2], l[3] ? .9 : .6, 5.5])];
// 밤의 경관 조명: 발코니와 처마 밑에서 벽과 처마를 비추고, 지붕에는 엷게 번진다. [건물, 가로 반, 앞, 뒤, 높이, 세기, 반지름, 간격]
{ const line = (id, u0, u1, v, z, k, R, st) => { const [x, y, h, r] = META.chunks.find(q => q.id === id).at, c = Math.cos(r), s = Math.sin(r), n = Math.max(1, Math.round((u1 - u0) / st)); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; lights.push([x + u * c - v * s, y + u * s + v * c, h + z, k, R]); } };
  line('main', -23, 23, 14.6, 7.3, .50, 5.5, 5.75); line('main', -26, -26, 13, 15.8, .4, 8, 1); line('main', 26, 26, 13, 15.8, .4, 8, 1); line('main', -20, 20, 19, 21, .34, 13, 10); line('porch', -8, 8, 9.5, 1, .35, 5, 8); line('porch', -6, 6, 11, 8.5, .30, 8, 6);
  for (const w of ['wingw', 'winge']) { for (const v of [-1, 1]) line(w, -16, 16, v * 13.2, 1.2, .46, 5, 5.4); for (const u of [-1, 1]) line(w, u * 16.6, u * 16.6, -5, 1.2, .46, 5, 1), line(w, u * 16.6, u * 16.6, 5, 1.2, .46, 5, 1); line(w, -10, 10, 17, 14, .26, 11, 10); line(w, -10, 10, -17, 14, .26, 11, 10); }
  line('ybg', -21, 21, 24.5, 1., .45, 7, 7); line('ybg', -21, 21, 26, 15, .30, 10, 10.5); for (const u of [-27.4, 27.4]) for (const v of [-10, 0, 10]) line('ybg', u, u, v, 1.4, .42, 6, 1); line('ccg', -17, 17, 13, 1.4, .36, 6, 8.5); line('scj', -9, 9, 9, .8, .34, 5, 6);
  line('bud', -1.1, -1.1, 2.5, 1.2, .95, 2.6, 1);      // 석불: 왼쪽 앞 아래에서 비추는 등
  const [x, y, z, h] = META.big; for (const a of [.4, 2.5, 4.6]) lights.push([x + 4.6 * Math.cos(a), y + 4.6 * Math.sin(a), z + .9, .75, 7.5]); }
// 등이 많아 화소마다 더하면 느리다. 공간 격자에 [평균 방향, 세기]를 미리 담아 두고 한 번에 읽는다(불국사 화면의 방식)
export const G0 = [-230, -12, -230], GS = [660, 116, 640], GN = [165, 40, 160]; let grid;
{
  const [nx, ny, nz] = GN, A = new Float32Array(nx * ny * nz * 4), D = new Uint8Array(nx * ny * nz * 4).fill(128), c = GS.map((s, i) => s / GN[i]);
  for (const [x, y, z, k, R] of lights) { const p = [x, z, -y], reach = R * 2.6, lo = p.map((v, i) => Math.max(0, Math.floor((v - reach - G0[i]) / c[i]))), hi = p.map((v, i) => Math.min(GN[i] - 1, Math.ceil((v + reach - G0[i]) / c[i])));
    for (let j = lo[2]; j <= hi[2]; j++) for (let i = lo[1]; i <= hi[1]; i++) for (let h = lo[0]; h <= hi[0]; h++) { const dx = p[0] - G0[0] - (h + .5) * c[0], dy = p[1] - G0[1] - (i + .5) * c[1], dz = p[2] - G0[2] - (j + .5) * c[2], d = Math.hypot(dx, dy, dz); if (d > reach) continue; const w = k / (1 + d * d / (R * R) * 2.4) * (1 - (d / reach) ** 2), q = ((j * ny + i) * nx + h) * 4, m = w / Math.max(d, 1.5); A[q] += dx * m; A[q + 1] += dy * m; A[q + 2] += dz * m; A[q + 3] += w; } }
  for (let i = 0; i < nx * ny * nz; i++) { const q = i * 4, w = A[q + 3]; if (w > 0) for (let k = 0; k < 3; k++) D[q + k] = 127.5 + 127.5 * Math.max(-1, Math.min(1, A[q + k] / w)); D[q + 3] = Math.min(255, w * 128); }
  grid = new THREE.Data3DTexture(D, nx, ny, nz); grid.format = THREE.RGBAFormat; grid.minFilter = grid.magFilter = THREE.LinearFilter; grid.needsUpdate = true;
}
const room = id => { const [x, y, z, r] = META.chunks.find(q => q.id === id).at; return new THREE.Vector4(x, z, -y, r); };
// uCat: 고양이가 되어 걷는 동안 1. 발밑의 땅을 자세히 그린다   uWet: 비 온 뒤의 젖은 정도, uIn: 카메라가 있는 방(0 바깥, 1 본관 홀, 2 영빈관 연회장)
export const U = { ...baseUniforms(S), uLow: { value: 0 }, uEq: { value: S.eq }, uSnow: { value: 0 }, uWet: { value: 0 }, uSea: { value: new THREE.Vector4(0, 1, 0, 0) }, uMist: { value: 0 }, uSunCol: { value: new THREE.Vector3() }, uSunC: { value: S.col }, uPx: { value: .001 }, uG: { value: grid }, uIn: { value: 0 }, uRA: { value: room('in_main') }, uRB: { value: room('in_ybg') }, uDayIn: { value: new THREE.Vector3() }, uCat: { value: 0 } };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunCol,uSunC,uDayIn; uniform float uNight,uLamp,uT,uLow,uSnow,uWet,uMist,uIn,uPx; uniform mat3 uEq; uniform vec4 uSea,uRA,uRB; uniform mediump sampler3D uG;
${H21}${air()}
// 안개: 먼 공기에 더해, 새벽과 비 온 뒤에는 북악산 자락과 낮은 곳에 엷게 깔린다
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v); vec3 rd=v/max(d,1e-3); float f=1.-exp(-pow(d/7200.,1.12)); vec3 a=airCol(rd);
  if(uMist>.01&&uIn<.5){ float n=texture2D(uN,w.xz*.0021+uT*.0011).r*.6+texture2D(uN,w.xz*.0083-uT*.0017).g*.4, floorY=clamp((-w.z-60.)*.24,-6.,150.); float top=floorY+4.+n*30.; float below=smoothstep(top+26.,top-14.,w.y); float m=1.-exp(-uMist*(max(d-230.,0.)*.0030*below+d*.0002)); c=mix(c,mix(a,vec3(.94,.98,1.06)*dot(a,vec3(.333)),.74)*1.08+uSunCol*.012,clamp(m,0.,.94)); }
  return mix(c,a,f); }
vec3 skyAt(vec3 r){ return mix(airCol(r),uZen,sqrt(clamp(r.y,0.,1.)))+uCloudCol*.10*smoothstep(.45,.75,texture2D(uN,r.xz/(abs(r.y)+.25)*.13+uT*.002).r); }
vec3 lamps(vec3 w, vec3 n){ if(uLamp<.01) return vec3(0.); vec3 g=(w+n*.5-vec3(${G0}))/vec3(${GS}); if(any(lessThan(g,vec3(0.)))||any(greaterThan(g,vec3(1.)))) return vec3(0.); vec4 e=texture(uG,g); vec3 d=e.rgb*2.-1.; return vec3(1.,.68,.38)*e.a*2.*(max(dot(n,d),0.)*.9+.16)*uLamp*1.35; }
float snowOn(vec3 w, vec3 n){ return uSnow*smoothstep(.45,.75,n.y+(texture2D(uN,w.xz*.35).r-.5)*.5); }`;
const NW = 'vec3 nW=normalize(vN0)*(gl_FrontFacing?1.:-1.);';
// 집 안의 빛: 앞 유리와 2층 창으로 드는 낮빛, 천장의 등, 샹들리에를 자리에서 바로 셈한다
const INSIDE = `vec3 local(vec3 w, bool A){ vec3 q=w-(A?uRA.xyz:uRB.xyz); float t=A?uRA.w:uRB.w, c=cos(t), s=sin(t); return vec3(q.x*c-q.z*s,q.y,-q.x*s-q.z*c); }
bool roomA(vec3 w){ vec3 a=w-uRA.xyz, b=w-uRB.xyz; return dot(a,a)<dot(b,b); }
float bulb(vec3 p, vec3 m, vec3 l, float k){ l-=p; float d=length(l); return (.32+.68*max(dot(m,l/d),0.))/(1.+d*d*k); }
vec3 inside(vec3 w, vec3 n){ bool A=roomA(w); vec3 p=local(w,A); float t=A?uRA.w:uRB.w, c=cos(t), s=sin(t); vec3 m=vec3(n.x*c-n.z*s,n.y,-n.x*s-n.z*c), g=vec3(0.), W=vec3(1.,.90,.76);
  if(A){ float up=smoothstep(5.4,6.5,p.y), hall=(1.-up)*max(smoothstep(-.6,1.6,p.z),smoothstep(8.6,9.8,abs(p.x)));
    float d1=max(12.7-p.z,0.), d2=max(11.2-p.z,0.); g+=uDayIn*(1.-up)*(.16+1.05*max(m.z,0.)+.55*max(m.y,0.)*smoothstep(9.,0.,d1))*exp(-d1*.10); g+=uDayIn*up*(.18+.95*max(m.z,0.)+.60*max(m.y,0.)*smoothstep(12.,0.,d2))*exp(-d2*.075);
    float ch=bulb(p,m,vec3(0.,10.1,-.25),.022)*1.05; for(int i=0;i<4;i++) ch+=bulb(p,m,vec3(i<2?-6.2:6.2,10.4,(i==0||i==2)?5.6:-6.2),.05)*.50; g+=W*ch*(1.-.94*hall);
    g+=W*hall*(.30+.34*max(m.y,0.)+.10*abs(m.z)+.30*max(-m.y,0.))*(.72+.28*smoothstep(0.,3.,p.y)); g+=W*up*(.09+.30*max(-m.y,0.)+.16*smoothstep(8.5,11.8,p.y)*(1.-abs(m.y)));
    g*=1.-.34*smoothstep(1.4,0.,p.y)*(1.-abs(m.y))*(1.-up); }
  else { g+=W*(.20+.42*max(-m.y,0.)+.16*max(m.y,0.)); for(int i=-1;i<2;i++) g+=W*bulb(p,m,vec3(float(i)*8.2,5.1,-3.),.032)*(i==0?.95:.80); g+=W*.34*smoothstep(4.2,6.2,p.y)*(1.-abs(m.y)); }
  return g; }
bool within(vec3 w){ bool A=roomA(w); vec3 p=local(w,A); return A?abs(p.x)<13.7&&p.z>-11.3&&p.z<12.8&&p.y>-.2&&p.y<12.6:abs(p.x)<15.2&&p.z>-13.2&&p.z<7.2&&p.y>-.2&&p.y<7.; }`;
export const patch = makePatch({ uniforms: U, head: HEAD, vary: 'varying float vI;', wrap: ({ emit = '', snow = true, wet = .72, ridge, albedo = '', rough = '', dark, inner, roomy, ...o }) => ({ ...o, pre: (o.pre ?? '') + 'vI=0.;', inst: 'vI=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);',
  albedo: `${NW}\n${albedo}\n` + (inner ? '' : `diffuseColor.rgb*=mix(1.,${wet.toFixed(2)},uWet*smoothstep(-.4,.5,nW.y));`) + (snow ? '{ float sn=' + (ridge ? `uSnow*smoothstep(.30,.62,nW.y)*(1.-.62*(1.-smoothstep(.16,.34,abs(fract(vMapUv.x)-.5)))*smoothstep(.70,.14,fwidth(vMapUv.x)))*(.80+.2*texture2D(uN,vW.xz*.07).r)` : 'snowOn(vW,nW)') + '; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.47,.51,.57)*(.72+.26*texture2D(uN,vW.xz*.045).b+.24*texture2D(uN,vW.xz*.31).r+.14*texture2D(uN,vW.xz*2.).g),sn); }' : ''),
  rough: rough + (inner ? '' : ' roughnessFactor*=mix(1.,.55,uWet*smoothstep(.2,.9,vN0.y));'),
  occ: inner ? '{ reflectedLight.directDiffuse*=0.; reflectedLight.directSpecular*=0.; reflectedLight.indirectDiffuse*=.0; reflectedLight.indirectSpecular*=vec3(.42,.34,.26); }' : roomy ? 'if(within(vW)){ reflectedLight.directDiffuse*=0.; reflectedLight.directSpecular*=0.; reflectedLight.indirectDiffuse*=0.; reflectedLight.indirectSpecular*=0.; }' : '',
  emit: (inner ? 'totalEmissiveRadiance+=diffuseColor.rgb*inside(vW,nW);' : roomy ? 'totalEmissiveRadiance+=diffuseColor.rgb*(within(vW)?inside(vW,nW):lamps(vW,nW));' : dark ? '' : 'totalEmissiveRadiance+=diffuseColor.rgb*lamps(vW,nW);') + '\n' + emit, ...(inner || roomy ? { pars: (o.pars ?? '') + INSIDE } : {}) }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p), folkStd = (o, p) => std(o, { ...p, snow: false, wet: 1, roomy: true }), named = (n, m) => Object.assign(m, { name: n });      // 이름은 날씨가 재질의 성질을 가릴 때 본다(weather.js)
const image = (s, rep) => { const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.ready = createImageBitmap(new Blob([bytes(',' + s)]), { imageOrientation: 'flipY' }).then(b => { t.image = b; t.flipY = false; t.needsUpdate = true; }); return t; };
export const TEX = { Deco: image(tDeco), Tile: image(tTile, 1), BTile: image(tBTile, 1), CTile: image(tCTile, 1), Stone: image(tStone, 1), Block: image(tBlock, 1), Sago: image(tSago, 1), Old: image(tOld, 1) };
export const textures = Promise.all(Object.values(TEX).map(t => t.ready));
const box = n => { const [x, y, w, h] = META.reg[n]; return `(px.x>${x + 5}.&&px.x<${x + w - 5}.&&px.y>${y + 5}.&&px.y<${y + h - 5}.)`; };
// 창의 불빛: 창 무늬가 있는 자리에서만 밝힌다. 창호지는 종이가, 돌 꽃살 창과 유리문은 살 뒤의 유리가 빛난다. 칸마다 켜는 때가 다르다
const WINDOW = `{ vec2 px=vec2(vMapUv.x,1.-vMapUv.y)*2048.; float l=dot(sampledDiffuseColor.rgb,vec3(.333)); if(${['ddi', 'kyo', 'ddid', 'kyod', 'ddig'].map(box).join('||')}){ float r=h21(floor(vec2(vW.x+vW.z*.7,vW.y)/vec2(3.6,3.4))); totalEmissiveRadiance+=vec3(1.,.70,.38)*smoothstep(.30,.60,l)*uLamp*step(.22,r)*(.35+.55*fract(r*7.)); }
  else if(${['bit', 'bitt', 'gdoor', 'ybwin'].map(box).join('||')}){ float gk=smoothstep(.20,.06,l), r=h21(floor(vec2(vW.x+vW.z*.35,vW.y)/vec2(5.2,5.))); totalEmissiveRadiance+=vec3(1.,.74,.44)*gk*uLamp*(.45+.5*fract(r*7.)); vec3 V=normalize(vW-cameraPosition); totalEmissiveRadiance+=skyAt(reflect(V,nW))*gk*(.05+.6*pow(1.-abs(dot(V,nW)),4.)); } }`;
const ROOF = '{ float a=texture2D(uN,vW.xz*.035).r, b=texture2D(uN,vW.xz*.5).g; diffuseColor.rgb*=mix(vec3(.86,.89,.94),vec3(1.10,1.05,.94),a)*(.84+.32*b); }';
// 먼 지붕의 기왓골: 줄마다 둥근 수키와와 골의 그늘. 멀어지면 고르게 섞는다
const FURROW = `{ float u=vMapUv.x, f=fract(u)-.5, w=fwidth(u), k=smoothstep(.65,.12,w); float ro=1.-smoothstep(.22,.34,abs(f)); diffuseColor.rgb*=mix(.92,mix(.50,1.16,ro),k); }`, FURROWN = relief('float u=vMapUv.x, f=fract(u)-.5, w=fwidth(u); hg=sqrt(max(0.,1.-f*f*10.))*.10*smoothstep(.45,.10,w);');
// ── 청기와: 가마에서 구운 유약이라 한 장마다 빛깔과 기울기가 조금씩 다르고, 하늘과 노을이 비친다. 줄 번호는 uv의 정수, 장 번호는 비탈을 따라 네 칸
const GLAZE = far => `float gW=fwidth(vMapUv.x), gN=1.-smoothstep(.16,.60,gW); vec2 gId=floor(vec2(vMapUv.x,vMapUv.y*4.)); float g1=h21(gId+3.7), g2=h21(gId.yx+vec2(51.,17.)); { float a=texture2D(uN,vW.xz*.021).r, st=texture2D(uN,vec2(vMapUv.x*.045,vMapUv.y*.10)).g, f=fract(vMapUv.x)-.5, ro=1.-smoothstep(.20,.33,abs(f));
  vec3 c=mix(vec3(.0085,.050,.066),vec3(.020,.102,.114),clamp(mix(.5,g1,gN)*.75+(a-.5)*.9,0.,1.)); c=mix(c,vec3(.042,.130,.112),smoothstep(.80,.97,g2)*gN*.75); c=mix(c,vec3(.0050,.030,.050),smoothstep(.86,.99,h21(gId+90.))*gN*.8); c*=.80+.42*st;
  float ve=fract(vMapUv.y*4.), jw=fwidth(vMapUv.y*4.), jo=smoothstep(.10+jw,.02,ve)*smoothstep(.7,.2,jw); c*=1.-.55*jo;
  ${far ? 'float k=smoothstep(.70,.14,gW); c*=mix(.80,mix(.34,1.12,ro),k);' : 'c*=mix(.42,1.08,ro);'} diffuseColor.rgb=c; }`;
const GLAZEN = far => (far ? relief('float u=vMapUv.x, f=fract(u)-.5, w=fwidth(u); hg=sqrt(max(0.,1.-f*f*9.))*.125*smoothstep(.55,.12,w);') : '') + ' normal=normalize(normal+(vec3(g1,g2,h21(gId+33.))-.5)*.085*gN);';
const SHINE = far => `{ vec3 V=normalize(vW-cameraPosition), N=normalize((vec4(normal,0.)*viewMatrix).xyz), R=reflect(V,N); float f=.05+.95*pow(1.-max(dot(-V,N),0.),4.5), sn=1.-snowOn(vW,nW); R.y=abs(R.y)+.02; R=normalize(R); vec3 e=skyAt(R); e=mix(vec3(dot(e,vec3(.3,.5,.2))),e,.62)*(1.+.7*uWet)+uSunCol*(pow(max(dot(R,uSun),0.),24.)*.10+pow(max(dot(R,uSun),0.),5.)*.018*(1.+uLow)); totalEmissiveRadiance+=e*f*(.80+1.15*uWet)*sn*(.72+.56*g1);
  // 둥근 기왓등은 어디선가 꼭 해를 마주 보아 줄마다 가늘게 빛난다. 해가 낮을수록 길게 번진다
  float rg=mix(.45,1.-smoothstep(.06,.26,abs(fract(vMapUv.x)-.5)),gN), hs=max(dot(normalize(N+${far ? '.42' : '.34'}*normalize(uSun-V)),normalize(uSun-V)),0.); totalEmissiveRadiance+=uSunCol*mix(vec3(1.),vec3(1.30,.86,.46),uLow)*sn*rg*(.35+1.3*g2*g2)*(pow(hs,mix(40.,4.,sqrt(uLow)))*mix(.016,.25,uLow)*(1.+.8*uWet)); }`;
const STONE = '{ vec3 an=abs(vN0); vec2 su=an.y>.6?vW.xz:(an.x>an.z?vW.zy:vW.xy); float a=texture2D(uN,su*.045).r, c=texture2D(uN,vec2(su.x*.8,su.y*.07)).b; diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.69,.65),smoothstep(.52,.82,a*.6+c*.5)*(an.y>.6?.25:.50)); }';
const map = (t, k, o, p) => std({ map: TEX[t], roughness: k, side: THREE.DoubleSide, ...o }, p);
const deco = open => map('Deco', .78, {}, { emit: WINDOW, ...(open ? { pars: INSIDE, albedo: `if(uIn>.5&&uIn<1.5){ vec3 p=local(vW,true); if(p.z>10.6&&p.z<12.2&&p.y>7.1&&p.y<11.2&&abs(p.x)<13.7&&dot(sampledDiffuseColor.rgb,vec3(.333))<.16) discard; }` } : {}) });
const glass = (k, o) => std({ color: 0x0c1416, roughness: .06, metalness: 0, transparent: true, opacity: k, side: THREE.DoubleSide, depthWrite: false }, { snow: false, wet: 1, emit: `{ vec3 V=normalize(vW-cameraPosition), R=reflect(V,nW); float f=.05+.95*pow(1.-abs(dot(V,nW)),4.); R.y=abs(R.y); totalEmissiveRadiance+=skyAt(R)*f*(uIn>.5?.18:.85); ${o ?? 'totalEmissiveRadiance+=vec3(1.,.72,.42)*uLamp*.35;'} diffuseColor.a=clamp(diffuseColor.a+f*.5,0.,1.); }` });
export const mats = {
  Deco: deco(false), DecoM: deco(true), Tile: map('Tile', .62, {}, { albedo: ROOF }), CTile: map('CTile', .55, {}, { albedo: ROOF }), BTile: map('BTile', .30, {}, { ridge: true, wet: .82, albedo: GLAZE(false), bump: GLAZEN(false), emit: SHINE(false), rough: 'roughnessFactor=.26+.16*g2;' }), BTileF: map('BTile', .34, {}, { ridge: true, wet: .82, albedo: GLAZE(true), bump: GLAZEN(true), emit: SHINE(true), rough: 'roughnessFactor=.30+.14*g2;' }),
  Stone: map('Stone', .82, {}, { albedo: STONE }), Block: map('Block', .88, {}, { albedo: STONE }), Sago: map('Sago', .9, {}, { albedo: STONE }), Glass: glass(.88), GlassM: glass(.16, 'diffuseColor.a*=uIn>.5?.35:1.;'),
  Rock: map('Stone', .92, {}, { albedo: 'vec3 ra=abs(vN0); vec2 rq=ra.y>.62?vW.xz:(ra.x>ra.z?vW.zy:vW.xy)+vW.xz*.3; vec3 r1=texture2D(uN,rq*.21+vI).rgb, r2=texture2D(uN,rq*.83).gbr; diffuseColor.rgb*=mix(vec3(.30,.29,.26),vec3(.56,.53,.47),r1.r*.7+vI*.3)*(.55+.80*r2.r); { float g=r1.g*.6+r2.b*.4; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.040,.058,.018),vec3(.085,.105,.032),r2.g),smoothstep(.48,.66,g+.10*vN0.y)*smoothstep(.1,.8,vN0.y)*.7); }', bump: 'normal=normalize(normal+mat3(viewMatrix)*((r1-.5)*.75+(r2-.5)*.55));' }),
  // 석불의 돌: 보호각이 위를 가려 빛이 트인 앞에서 든다. 그 쪽을 보는 면이 밝고, 검은 때가 엷게 앉았다
  Old: map('Old', .95, {}, { snow: false, albedo: '{ vec3 oa=abs(vN0); vec2 oq=vW.xz*.6+(oa.x>oa.z?vW.zy:vW.xy); float o1=texture2D(uN,oq*.37).r, o2=texture2D(uN,oq*1.9).g, o3=texture2D(uN,oq*.9+.37).b; float of=dot(nW,vec3(-.62,.30,.72))*.5+.5; diffuseColor.rgb*=(.58+.32*o1)*(.44+.72*of*of); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.055,.045),smoothstep(.55,.90,o3*.7+o2*.4)*.42); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.24,.17),smoothstep(.62,.74,o2)*.22); }', emit: '{ float of=max(dot(nW,vec3(-.62,-.10,.78))*.6+.4,0.); totalEmissiveRadiance+=diffuseColor.rgb*uHor*of*of*.42*(1.-uNight); }' }),
  Bronze: std({ color: 0x9a7c48, roughness: .40, metalness: .55 }, { snow: false, albedo: '{ float a=texture2D(uN,vW.xz*.4+vW.y*.3).r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.17,.13),smoothstep(.45,.75,a)*.6); }', emit: 'totalEmissiveRadiance+=vec3(.5,.36,.18)*uLamp*.10*max(-nW.y+.6,0.);' }),
  Lamp: std({ color: 0xffffff, side: THREE.DoubleSide }, { snow: false, albedo: 'diffuseColor.rgb=vec3(.80,.77,.68);', emit: 'totalEmissiveRadiance+=vec3(1.,.74,.44)*uLamp*2.6;' })
};
for (const n of ['Tile', 'CTile']) mats[n + 'F'] = map(n, .66, {}, { ridge: true, albedo: ROOF + FURROW, bump: FURROWN });
const POLISH = '{ vec3 V=normalize(vW-cameraPosition); float f=.03+.35*pow(1.-abs(dot(V,nW)),4.); vec3 p2=local(vW,true); totalEmissiveRadiance+=vec3(1.,.80,.56)*f*.28*step(.5,abs(nW.y)<.5?1.:0.); }';
export const inner = { Deco: map('Deco', .55, {}, { inner: true, snow: false, albedo: '{ vec3 q=diffuseColor.rgb; float o=smoothstep(.10,.30,q.r-q.b)*smoothstep(.9,.4,q.g/max(q.r,.01)*1.2)*step(.02,q.g-q.b*1.2); diffuseColor.rgb=mix(q,vec3(dot(q,vec3(.3,.55,.15)))*vec3(1.22,.92,.66),o*.42); vec3 an=abs(vN0); vec2 gu=an.y>.6?vW.xz:vec2(vW.x+vW.z,vW.y); diffuseColor.rgb*=.86+.28*texture2D(uN,gu*vec2(.9,.12)).g; }', emit: POLISH }), Stone: map('Stone', .8, {}, { inner: true, snow: false }), Lamp: std({ color: 0xffffff, side: THREE.DoubleSide }, { inner: true, snow: false, albedo: 'diffuseColor.rgb=vec3(.92,.88,.80);', emit: 'totalEmissiveRadiance+=vec3(1.,.86,.66)*.62;' }) };
for (const n in mats) named(n, mats[n]); for (const n in inner) named('Inside', inner[n]);
