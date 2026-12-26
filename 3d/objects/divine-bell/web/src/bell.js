import * as THREE from 'three';
import raw from './bell.bin.gz?b64';
import atlas from './glyphs.png';
import TEXT from './text.json';
import { bytes, gunzip } from '../../../../shared/stage.js';
import { grain, grainN } from './grain.js';
import { makePatch } from '../../../../shared/shader.js';
// 종. 자리는 종 안의 좌표(mm, 종구의 가장 낮은 끝이 y = 0, 앞이 +z)로 셈한다. 색과 녹, 닳은 자리, 명문은 셰이더가 만들어 다가가도 흐려지지 않는다
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const LIP = .50, CROWN = 3.030 + LIP, FRONT = 0;      // 바닥에서 종구까지, 천판까지의 높이(m)
// 겉선의 반지름(mm). bell.py의 OUT과 같다
const OUT = [[0, 1111], [60, 1113], [200, 1113], [400, 1107], [600, 1108.5], [800, 1110.5], [1000, 1109.5], [1200, 1104.5], [1400, 1087], [1600, 1059], [1800, 1025], [2000, 986.5], [2200, 942.5], [2400, 889], [2600, 822], [2700, 789], [2800, 758], [2880, 741], [2925, 737], [2976, 724], [3000, 520], [3030, 0]];
export const radius = y => { if (y <= 0) return 1111; for (let i = 1; i < OUT.length; i++) if (y <= OUT[i][0]) { const a = OUT[i - 1], b = OUT[i], t = (y - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; } return 0; };
export const at = (deg, y, out = 0) => { const a = deg * Math.PI / 180, r = (radius(y) + out) / 1000; return V3(Math.sin(a) * r, LIP + y / 1000, Math.cos(a) * r); };
// 명문의 두 판: 가운데 각, 너비, 높이, 위 끝(mm), 줄 수, 한 줄의 글자 수
export const PANEL = { seo: [0, 690, 860, 1712, 25, 30], myeong: [Math.PI, 700, 745, 1690, 28, 25] };
export const U = { uN: { value: grain }, uNN: { value: grainN }, uGl: { value: null }, uId: { value: null }, uCut: { value: 9 }, uVib: { value: new THREE.Vector4() }, uPhi: { value: new THREE.Vector4() }, uNode: { value: V3(0, 0, 0) }, uNodeK: { value: 0 }, uPick: { value: V3(-1, 0, 0) }, uPickK: { value: 0 }, uMake: { value: 0 }, uFill: { value: 9e3 }, uHot: { value: 0 }, uT: { value: 0 }, uDim: { value: 1 }, uSky: { value: V3(1, 1, 1) } };

// 떨리는 모양: 둘레로 cos(n각), 위로 갈수록 준다. 옷감처럼 늘지 않고 휘는 떨림이라 둘레 쪽으로도 1/n만큼 움직인다
export const VIB = `uniform vec4 uVib,uPhi;
vec3 shake(vec3 b,out float s){ float th=atan(b.x,b.z)-1.5707963, g=clamp(1.-b.y/2960.,0.,1.), g2=pow(g,1.15), g3=pow(g,1.7); vec4 q=vec4(2.,2.,3.,3.)*(vec4(th)-uPhi), A=uVib*vec4(g2,g2,g3,g3); vec4 c=cos(q), n=sin(q)/vec4(2.,2.,3.,3.); float w=dot(A,c), v=-dot(A,n); s=-dot(A,sin(q)*vec4(2.,2.,3.,3.))+0.; vec3 r=normalize(vec3(b.x,0.,b.z)+1e-6), t=vec3(r.z,0.,-r.x); float R=max(length(b.xz),1.); s=(s-v)/R*step(300.,R); return (r*w+t*v)*smoothstep(150.,600.,R); }
const vec3 ORG=vec3(0.,${LIP.toFixed(3)},0.);
`;
const SHAKE_N = `{ vec3 bb=((modelMatrix*vec4(position,1.)).xyz-ORG)*1000.; float sl; shake(bb,sl); vec3 r=normalize(vec3(bb.x,0.,bb.z)+1e-6), t=vec3(r.z,0.,-r.x); mat3 M=mat3(modelMatrix); vec3 wn=M*objectNormal; wn-=t*sl*dot(wn,r)-r*sl*dot(wn,t); objectNormal=normalize(transpose(M)*wn); }`;
const SHAKE_P = `{ vec3 bb=((modelMatrix*vec4(position,1.)).xyz-ORG)*1000.; float sl; vec3 d=shake(bb,sl)*.001; mat3 M=mat3(modelMatrix); transformed+=transpose(M)*d/dot(M[0],M[0]); }`;

const [S0, M0] = [PANEL.seo, PANEL.myeong], F = v => Number(v).toFixed(4);
const head = shell => `uniform sampler2D uN,uNN,uGl; uniform sampler2D uId; uniform float uCut,uNodeK,uPickK,uMake,uFill,uHot,uT,uDim; uniform vec3 uNode,uPick,uSky; vec3 hazed(vec3 c, vec3 w){ return c; }
vec3 bP,bN,triW,gBump,gGlow; float gRf,gPx,gA,gC,gPale,gWorn,gTxt,gIn; vec4 tri(vec3 p,float s){ return texture2D(uN,p.zy*s)*triW.x+texture2D(uN,p.xz*s)*triW.y+texture2D(uN,p.xy*s)*triW.z; }
// 격자가 드러나지 않게 비스듬히 돌린 것과 섞는다
vec4 mixn(vec3 p,float s){ vec3 q=vec3(dot(p,vec3(.80,.48,-.36)),dot(p,vec3(-.36,.86,.36)),dot(p,vec3(.48,-.16,.86))); vec4 a=tri(p*vec3(1.,.93,1.),s), b=tri(q+517.,s*1.31); return clamp((a+b-1.)*.80+.5,0.,1.); }
${shell ? `float gId; vec4 cellAt(vec2 g,float pan){ return texelFetch(uId,ivec2(g.x+pan*32.,g.y),0); }
float glyph(vec2 g,float pan,float lod){ vec2 i=floor(g), f=g-i; vec4 c=cellAt(i,pan); if(c.x<.5) return 0.; vec2 at=vec2(mod(c.x,${F(TEXT.cols)}),floor(c.x/${F(TEXT.cols)})); f=clamp((vec2(1.-f.x,f.y)-.5)*1.10+.5,.04,.96); return textureLod(uGl,vec2((at.x+f.x)/${F(TEXT.cols)},(at.y+f.y)/${F(TEXT.rows)}),lod).r*mix(1.,.36,c.y); }
` : ''}`;
const CUT = 'if(vW.z>uCut) discard;\n', CUTF = 'if(vW.z>uCut||uMake>1.5&&vW.y>uFill) discard;\n';
const albedo = (shell, cut) => `bP=(vW-ORG)*1000.; ${shell ? 'if(bP.y>2700.&&length(bP.xz-vec2(-139.,0.))<41.) discard;' : ''} bN=normalize(vN0); triW=pow(abs(bN),vec3(4.)); triW/=triW.x+triW.y+triW.z; gPx=max(length(dFdx(bP)),length(dFdy(bP))); gA=pow(clamp(vS.x,0.,1.),1.43); gC=(vS.y-.5)/.35; gBump=vec3(0.); gGlow=vec3(0.); gTxt=0.; gIn=0.; gPale=0.; gWorn=0.;
  ${cut ? `if(!gl_FrontFacing){ vec3 rd=normalize(vW-cameraPosition), c=cameraPosition+rd*((uCut-cameraPosition.z)/rd.z), q=(c-ORG)*1000.; q.xy+=(texture2D(uN,q.xy*.0009).rg-.5)*420.; float n=texture2D(uN,q.xy*.0021).r, f=texture2D(uN,q.xy*.0067).g, h=texture2D(uN,q.xy*.019).b, pit=smoothstep(.70,.80,texture2D(uN,q.xy*.013+.3).r); diffuseColor.rgb=vec3(0.); gGlow=mix(vec3(.50,.30,.13),vec3(.66,.43,.21),n*.6+f*.4)*(.84+.32*h)*(1.-.45*pit)*uDim; if(uMake>.5&&uMake<1.5) gGlow=mix(vec3(.58,.36,.10),vec3(.70,.46,.15),f)*uDim; if(uMake>1.5&&uHot>.001){ float t=texture2D(uN,q.xy*.0012+vec2(0.,uT*.02)).r; gGlow=mix(gGlow,mix(vec3(1.7,.34,.04),vec3(3.2,1.35,.25),t),uHot); } } else` : ''} {
  float az=atan(bP.x,bP.z), y=bP.y, rr=length(bP.xz); vec4 n0=mixn(bP,.00047), n1=mixn(bP+311.,.0021), n2=mixn(bP,.013), n3=vec4(.5); float f3=1.-smoothstep(.6,2.2,gPx); if(f3>0.) n3=mix(n3,tri(bP,.11),f3); gRf=n1.b*.45+n2.r*.35+n3.g*.20;
  float body=smoothstep(2990.,2960.,y); vec2 cy=vec2(az*1100.,y);
  // 위쪽은 옅은 회녹색, 가운데는 짙은 청록, 하대의 골은 밝은 옥빛 녹. 빗물이 흘러내린 듯한 검은 줄이 어깨에서 내려온다
  float up=smoothstep(1700.,2200.,y+(n0.r-.5)*760.+(n1.g-.5)*260.+(n2.r-.5)*90.), low=smoothstep(620.,330.,y+(n1.r-.5)*220.);
  float run=textureLod(uN,vec2(az*.95+.31,y*.00009),2.5).g*.5+textureLod(uN,vec2(az*3.1+n1.r*.02,y*.00022+.4),2.).b*.5, wash=smoothstep(.47,.80,run+(n1.b-.5)*.20+(n2.b-.5)*.08);
  float grain=n1.r*.42+n2.g*.36+n3.b*.22; vec3 deep=mix(vec3(.050,.060,.054),vec3(.104,.124,.110),grain); deep=mix(deep,vec3(.090,.081,.060),smoothstep(.40,.95,n0.b*.7+n2.r*.3)*.55);
  vec3 olive=mix(vec3(.125,.132,.092),vec3(.250,.262,.186),n1.g*.40+n2.r*.36+n3.g*.24), mint=mix(vec3(.150,.240,.185),vec3(.285,.425,.335),n2.b*.6+n3.r*.4);
  vec3 c=mix(deep,olive,up*.80); c=mix(c,vec3(.030,.028,.024),wash*(.34+.50*up)*body);
  float hollow=smoothstep(.86,.42,gA+(n2.g-.5)*.24)+smoothstep(-.12,-.75,gC)*.55, high=smoothstep(.10,.75,gC+(n2.r-.5)*.35);
  gPale=clamp(hollow*(.42+.58*low+.10*up)+smoothstep(.50,.95,n1.r*.4+n2.r*.6)*.26,0.,1.); c=mix(c,mix(mint,olive*1.30,up*.8),gPale*(.46+.44*low));
  gWorn=high*(.55+.45*n1.b)*(1.-gPale*.6); vec3 brown=mix(vec3(.082,.068,.050),vec3(.165,.128,.080),n2.g); c=mix(c,brown,gWorn*.60);
  float crest=smoothstep(2935.,2985.,y); c=mix(c,mix(vec3(.036,.038,.030),vec3(.098,.098,.074),n1.r*.5+n2.g*.5)*(.40+.75*gA)+brown*high*.35+mint*gPale*.10,crest*.86);      // 용뉴와 천판은 어둡게 그을린 빛
  float speck=smoothstep(.66,.80,n3.r*.6+n2.b*.4)*f3; c=mix(c,mint*1.05,speck*.35); c*=.82+.36*n3.g;
  ${shell ? `if(y<2890.&&(dot(bN.xz,bP.xz)<0.||y>2700.&&bN.y<-.5)){ gIn=1.; float st=textureLod(uN,vec2(az*.35,y*.0034),1.5).r, dr=textureLod(uN,vec2(az*1.3+n1.r*.05,y*.0004),2.).g; c=mix(vec3(.115,.108,.090),vec3(.235,.232,.190),st*.4+n1.g*.35+n2.g*.25); c=mix(c,vec3(.24,.30,.245),smoothstep(.55,.85,dr*.7+n2.b*.3)*.35*smoothstep(2850.,2500.,y)); c*=.85+.3*n2.r; gPale=.25; gWorn=0.; }
  if(gIn<.5&&y>420.&&y<2600.&&body>.5){
    // 주물을 이은 자국 한 줄, 하대 위의 터진 듯한 무늬, 잔구멍
    float sy=y-(1905.+(texture2D(uN,vec2(az*.8,.2)).r-.5)*26.), k=(1.-smoothstep(1.,5.+gPx,abs(sy))); c*=1.-.34*k*(.5+n2.r); gBump.y+=sy*.012*exp(-sy*sy*.02);
    float zone=smoothstep(430.,500.,y)*smoothstep(830.,600.,y+(n0.g-.5)*300.); if(zone>0.){ float v=texture2D(uN,cy*.0011+n1.rg*.05).r+texture2D(uN,cy*.0043).g*.35-.68; float cr=(1.-smoothstep(.0,.006+gPx*.0016,abs(v)))*smoothstep(.44,.62,n0.b*.5+n1.r*.5)*zone; c=mix(c,mint*1.1,cr*.34); }
    // 명문
    for(int i=0;i<2;i++){ float pan=float(i); vec4 P=i==0?vec4(${F(S0[0])},${F(S0[1])},${F(S0[2])},${F(S0[3])}):vec4(${F(M0[0])},${F(M0[1])},${F(M0[2])},${F(M0[3])}); vec2 G=i==0?vec2(${F(S0[4])},${F(S0[5])}):vec2(${F(M0[4])},${F(M0[5])}); float da=az-P.x; da-=6.2831853*floor(da/6.2831853+.5); float R=1098., u=.5-da*R/P.y, v=(P.w-y)/P.z; if(u>0.&&u<1.&&v>0.&&v<1.){ vec2 g=vec2(u,v)*G; float ps=P.z/G.y/48., lod=max(0.,log2(gPx/ps)), e=max(.45,gPx*.8)/P.z*G.y, e2=max(.45,gPx*.8)/P.y*G.x; float h=glyph(g,pan,lod), hx=glyph(g+vec2(-e2,0.),pan,lod), hy=glyph(g+vec2(0.,-e),pan,lod), f=1.-smoothstep(2.6,6.,gPx); float amp=2.0*(.62+.6*n1.g)*smoothstep(.10,.45,n0.r*.5+n1.b*.5+.12);
        vec2 dh=vec2(hx-h,hy-h)/max(.45,gPx*.8)*amp*f; gBump-=vec3(cos(az),0.,-sin(az))*dh.x+vec3(0.,1.,0.)*dh.y; gTxt=h*f; c=mix(c,vec3(.29,.27,.20),h*f*.58*(.55+.6*n2.g)); c*=1.-.35*f*(smoothstep(.02,.25,h)*(1.-smoothstep(.3,.7,h))); gWorn=max(gWorn,h*f*.7);
        if(uPickK>.001&&abs(uPick.x-pan)<.5){ vec2 i2=floor(g); float k2=i2.x*40.+i2.y, on=step(uPick.y,k2)*step(k2,uPick.z)*step(.5,cellAt(i2,pan).x); gGlow+=vec3(1.,.62,.24)*on*(h*.85+.05)*uPickK; } } } }` : ''}
  // 당좌: 당목이 닿은 자리가 닳아 매끈하다
  { vec3 h=vec3(${F(1.111)}*1000.,856.,0.); float d=length(vec3(abs(bP.x),bP.yz)-h); float k=smoothstep(165.,60.,d+(n1.r-.5)*60.)*step(0.,bP.x); gWorn=max(gWorn,k*.85); c=mix(c,vec3(.190,.142,.084),k*.6); }
  if(uMake>.5&&uMake<1.5){ c=mix(vec3(.60,.36,.085),vec3(.78,.52,.17),n1.r*.5+n2.g*.5)*(.72+.35*gA); gWorn=0.; gPale=0.; }
  if(uMake>1.5){ float h2=n1.r*.6+n2.g*.4; c=mix(vec3(.17,.105,.05),vec3(.36,.225,.10),h2); gWorn=.6; gPale=.2; if(uHot>.001) gGlow+=mix(vec3(1.5,.24,.02),vec3(2.6,.9,.12),h2)*uHot; }
  if(uNodeK>.001&&gIn<.5&&y<2925.&&y>-20.){ float th=az-1.5707963, n=uNode.x, w=2.2+gPx*1.2; float dn=abs(cos(n*(th-uNode.y))/n)*rr, da=abs(sin(n*(th-uNode.y))/n)*rr; float ln=(1.-smoothstep(w,w+gPx*1.5+1.,dn)); float ds=step(.35,fract(y/70.)); float la=(1.-smoothstep(w,w+gPx*1.5+1.,da))*ds; gGlow+=(vec3(.10,.42,.95)*ln+vec3(1.,.46,.10)*la)*uNodeK*(1.-smoothstep(2500.,2900.,y)*.8); c*=1.-.6*max(ln,la)*uNodeK; }
  diffuseColor.rgb=c; }`;
const codes = (shell, cut) => ({ vert: 'vS=aS.xy;', albedo: albedo(shell, cut),
  rough: `${cut ? 'if(!gl_FrontFacing) roughnessFactor=1.; else ' : ''}{ float f=gRf; roughnessFactor=mix(.50+.22*f,.90,gPale); roughnessFactor=mix(roughnessFactor,.30+.16*f,gWorn*.75); if(uMake>.5&&uMake<1.5) roughnessFactor=.46+.2*f; roughnessFactor=max(roughnessFactor,.26); }`,
  bump: `${cut ? 'if(gl_FrontFacing)' : ''}{ vec3 a=vec3(0.); float k1=1.-smoothstep(3.,9.,gPx), k2=1.-smoothstep(.5,1.6,gPx); if(k1>0.){ float s=.0071; vec2 t=(texture2D(uNN,bP.zy*s).xy+texture2D(uNN,(bP.yz+bP.zy*.31)*.0173).yx-1.)*k1*.6; a+=vec3(0.,t.y,t.x)*triW.x; t=(texture2D(uNN,bP.xz*s).xy-.5)*k1; a+=vec3(t.x,0.,t.y)*triW.y; t=(texture2D(uNN,bP.xy*s).xy+texture2D(uNN,(bP.yx+bP.xy*.31)*.0173).yx-1.)*k1*.6; a+=vec3(t,0.)*triW.z; } if(k2>0.){ float s=.062; vec2 t=(texture2D(uNN,bP.zy*s).xy-.5)*k2; a+=vec3(0.,t.y,t.x)*triW.x; t=(texture2D(uNN,bP.xy*s).xy-.5)*k2; a+=vec3(t,0.)*triW.z; } normal=normalize(normal+(viewMatrix*vec4(a*(.20+.12*gPale)*(1.-gIn*.6)+gBump,0.)).xyz); }`,
  emit: 'totalEmissiveRadiance+=gGlow;',
  occ: `{ float o=mix(1.,gA,.92); reflectedLight.indirectDiffuse*=o; reflectedLight.indirectSpecular*=o; reflectedLight.directDiffuse*=mix(.5,1.,smoothstep(.0,.7,gA)); reflectedLight.directSpecular*=mix(.2,1.,smoothstep(.1,.8,gA)); }`,
  edit: f => { f = f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(.10,.72,gWorn)*(1.-gPale*.8); if(uMake>.5&&uMake<1.5) metalnessFactor=0.;'); return cut ? f.replace('#include <clipping_planes_fragment>', CUTF) : f; } });
function metal(shell, cut) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: .7, side: cut ? THREE.DoubleSide : THREE.FrontSide }), patch = makePatch({ uniforms: U, head: VIB.split('\n').at(-2) + '\n' + head(shell), vary: 'varying vec2 vS;', vhead: 'attribute vec2 aS;' });
  patch(m, codes(shell, cut)); const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old(s, r); vibrate(s); }; m.customProgramCacheKey = () => 'bell' + shell + cut; return m;
}
export const vibrate = s => { Object.assign(s.uniforms, { uVib: U.uVib, uPhi: U.uPhi }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VIB).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + SHAKE_N).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SHAKE_P); };
export const cutDepth = vib => { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uCut = U.uCut; if (vib) vibrate(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uCut;').replace('#include <clipping_planes_fragment>', CUT); }; m.customProgramCacheKey = () => 'cutd' + vib; return m; };

// ── 묶음 풀기. 숫자는 앞 값과의 차이를 자리수마다 나누어 담았다
function decode(b, h) {
  const n = h.nv; let k = 0; const rd = by => { const o = new Int32Array(n), mask = by === 1 ? 255 : 65535; let v = 0; for (let i = 0; i < n; i++) { const z = by === 1 ? b[k + i] : b[k + i] | b[k + n + i] << 8; v = v + (z & 1 ? -(z >> 1) - 1 : z >> 1) & mask; o[i] = v; } k += by * n; return o; };
  const q = [rd(2), rd(2), rd(2)], ox = rd(2), oy = rd(2), ao = rd(1), cv = rd(1), ext = h.hi.map((v, i) => v - h.lo[i]), S = Math.max(...ext), pos = new Uint16Array(n * 4), nor = new Int16Array(n * 4), as = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const i4 = i * 4; for (let j = 0; j < 3; j++) pos[i4 + j] = q[j][i] * ext[j] / S + .5; let x = ox[i] / 511.5 - 1, y = oy[i] / 511.5 - 1; const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0); x -= Math.sign(x) * t; y -= Math.sign(y) * t; const l = 32767 / Math.hypot(x, y, z); nor[i4] = x * l; nor[i4 + 1] = y * l; nor[i4 + 2] = z * l; as[i4] = ao[i]; as[i4 + 1] = cv[i]; }
  const m = h.nt * 3, idx = new Uint32Array(m); let high = 0; for (let i = 0; i < m; i++) { const c = b[k + i] | b[k + m + i] << 8 | b[k + 2 * m + i] << 16; idx[i] = high - c; if (!c) high++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(as, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingBox = new THREE.Box3(V3(), V3(...ext.map(v => v / S))); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return { g, S, lo: h.lo, pos, nor, n };
}
export async function makeBell() {
  const im = new Image(); im.src = atlas; await im.decode(); const gl = U.uGl.value = new THREE.Texture(im); gl.flipY = false; gl.generateMipmaps = true; gl.minFilter = THREE.LinearMipmapLinearFilter; gl.anisotropy = 4; gl.needsUpdate = true;
  const id = new Float32Array(64 * 32 * 4); ['seo', 'myeong'].forEach((k, p) => { const t = TEXT[k]; t.lines.forEach((l, c) => l.forEach((v, r) => { id[(r * 64 + c + p * 32) * 4] = v; })); for (const [c, r] of t.alt) id[(r * 64 + c + p * 32) * 4 + 1] = 1; }); const tx = U.uId.value = new THREE.DataTexture(id, 64, 32, THREE.RGBAFormat, THREE.FloatType); tx.needsUpdate = true;
  const buf = new Uint8Array(await gunzip(bytes(raw))), n0 = new DataView(buf.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + n0))), root = new THREE.Group(), bell = new THREE.Group(), items = []; root.add(bell); bell.position.y = LIP; bell.scale.setScalar(.001);
  const mats = { r: metal(false, false), rc: metal(false, true), s: metal(true, false), sc: metal(true, true) }, dep = cutDepth(true);
  for (const h of H.parts) { const lods = h.lod.map(l => decode(buf.subarray(4 + n0 + l.at, 4 + n0 + l.at + l.len), l)), shell = h.name === 'shell';
    for (const [deg, flip] of h.put) { const o = new THREE.Group(); o.rotation.y = deg * Math.PI / 180; if (flip) o.scale.x = -1; bell.add(o);
      const ms = lods.map(l => { const m = new THREE.Mesh(l.g, shell ? mats.s : mats.r); m.scale.setScalar(l.S); m.position.set(...l.lo); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = dep; m.userData = { shell }; m.name = h.name; o.add(m); return m; }); items.push({ name: h.name, label: h.label, deg, flip, ms, l0: lods.at(-1), key: shell || h.name === 'dragon' || h.name === 'pipe' || h.name === 'ring' }); } }
  bell.updateMatrixWorld(true); root.updateMatrixWorld(true);
  // 보이는 쪽인지 가늠할 점 몇 개
  for (const it of items) { const m = it.ms.at(-1), l = it.l0, N = new THREE.Matrix3().getNormalMatrix(m.matrixWorld); it.s = []; it.z0 = 9; it.z1 = -9; for (let i = 0; i < 40; i++) { const k = Math.floor((i + .5) / 40 * l.n) * 4, p = V3(l.pos[k], l.pos[k + 1], l.pos[k + 2]).divideScalar(65535).applyMatrix4(m.matrixWorld), n = V3(l.nor[k], l.nor[k + 1], l.nor[k + 2]).applyMatrix3(N).normalize(); it.s.push([p, n]); it.z0 = Math.min(it.z0, p.z); it.z1 = Math.max(it.z1, p.z); } }
  // 음통의 구멍: 위 148mm에서 아래 82mm로 좁아지며 천판을 지난다. 위 끝의 테도 함께 만든다
  const px = -139, y0 = 2885, y1 = CROWNmm + 633 - 6, prof = [[41, y0 - 2], [41, y0 + 90], [44, 3090], [58, 3380], [72, y1 - 8], [76, y1], [80, y1 + 3], [108, y1 + 3], [113, y1 - 2]], bg = new THREE.LatheGeometry(prof.reverse().map(p => new THREE.Vector2(...p)), 72); { const p = bg.attributes.position; bg.setAttribute('aS', new THREE.BufferAttribute(Float32Array.from({ length: p.count * 2 }, (_, i) => i % 2 ? .5 : p.getY(i >> 1) > y1 - 9 ? 1 : .35), 2)); }
  const bore = new THREE.Mesh(bg, mats.r); bore.position.x = px; bore.castShadow = bore.receiveShadow = false; bell.add(bore);
  const st = { cutting: false, res: 1 };
  const setCut = v => { if (st.cutting === v) return; st.cutting = v; for (const it of items) for (const m of it.ms) m.material = mats[(m.userData.shell ? 's' : 'r') + (v ? 'c' : '')]; bore.material = mats[v ? 'rc' : 'r']; };
  const d = V3(); function cull(cam, rows, all) {      // 등진 조각은 그리지 않고, 멀면 성긴 것으로 바꾼다. 바뀌면 true
    let ch = false; const px = 2 * Math.tan(cam.fov * Math.PI / 360) / rows * 1000; for (const it of items) { let see = false, dm = 1e9; for (const [p, n] of it.s) { d.subVectors(cam.position, p); const l = d.length(); dm = Math.min(dm, l); if (n.dot(d) > -.08 * l) see = true; } see ||= it.key || all; if (it.hide) see = false; if (st.cutting && !it.hide) see = it.z0 < U.uCut.value && (see || it.z1 > U.uCut.value - .2);
      const near = it.ms.length > 1 && dm * px < (it.on === 0 ? 2.5 : 2.2) && !all, k = it.ms.length < 2 ? 0 : near ? 0 : 1; if (it.on !== k || it.see !== see) { it.on = k; it.see = see; ch = true; it.ms.forEach((m, i) => { m.visible = i === k && see; }); } } return ch; }
  return { root, bell, items, bore, mats, setCut, cull, H };
}
const CROWNmm = 3030;
export { TEXT };
