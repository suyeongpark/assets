import * as THREE from 'three';
import { noiseTex } from '../../../../shared/noise.js';
import { hook } from '../../../../shared/mold.js';
import { PLATES, BAND, LAP } from './shape.js';
import { rng } from './num.js';
// 금, 비취, 빛. 금속은 비치는 것이 전부라서 둘레의 빛을 그림(환경 지도)이 아니라 식으로 적고(envE), 반사된 광선이 관테나 세움장식에 다시 부딪히는지도 화소마다 따진다(trace)
//   그래서 등불의 일렁임과 끌어 옮긴 빛이 바로 비치고, 판과 판이 서로 비쳐 안쪽이 더 붉은 금빛이 된다
// 매끈한 노이즈 그림. 256칸에 가장 잔 물결이 40개뿐이라 크게 늘여도 칸의 격자가 드러나지 않는다(noiseTex는 칸마다 값이 튀어 금속의 법선에 쓰면 체크무늬가 보인다)
const smooth4 = (seed, waves) => { const n = 256, a = new Uint8Array(n * n * 4), r = rng(seed); for (let c = 0; c < 4; c++) { const f = new Float32Array(n * n); let lo = 9, hi = -9; for (const [k, w] of waves) { const g = Float32Array.from({ length: k * k }, r), e = t => t * t * t * (t * (t * 6 - 15) + 10); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * k, v = y / n * k, i = Math.floor(u), j = Math.floor(v), s = e(u - i), t = e(v - j), G = (p, q) => g[(q % k) * k + p % k]; f[y * n + x] += w * ((G(i, j) * (1 - s) + G(i + 1, j) * s) * (1 - t) + (G(i, j + 1) * (1 - s) + G(i + 1, j + 1) * s) * t); } } for (const q of f) { lo = Math.min(lo, q); hi = Math.max(hi, q); } f.forEach((q, i) => a[i * 4 + c] = (q - lo) / (hi - lo) * 255); }
  const t = new THREE.DataTexture(a, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t; };
// 빛깔에는 잔 물결까지, 법선에는 굵은 물결만 쓴다. 법선에 잔 물결이 섞이면 비친 빛의 가장자리가 얼룩처럼 찢어진다
const smoothTex = smooth4(521, [[5, 1], [10, .62], [20, .40], [40, .20]]), softTex = smooth4(77, [[4, 1], [8, .34], [16, .07]]);
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), NL = 8;
export const U = { uN: { value: noiseTex }, uS: { value: smoothTex }, uG: { value: softTex }, uT: { value: 0 }, uInv: { value: new THREE.Matrix4() }, uTr: { value: 1 }, uE0: { value: v3() }, uE1: { value: v3() }, uE2: { value: v3() }, uOut: { value: 0 }, uAmb: { value: 1 }, uKeyD: { value: v3(0, 1, 0) }, uKeyC: { value: v3(1, 1, 1) },
  uLD: { value: Array.from({ length: NL }, () => v3(0, 1, 0)) }, uLT: { value: Array.from({ length: NL }, () => v3(1, 0, 0)) }, uLC: { value: Array.from({ length: NL }, () => new THREE.Vector4()) }, uLS: { value: Array.from({ length: NL }, () => new THREE.Vector2(.1, .1)) }, uMT: { value: null }, uMA: { value: null } };
export const F0 = new THREE.Color().setRGB(1.0, .715, .300, THREE.LinearSRGBColorSpace);
// 넓은 빛 하나를 놓는다. dir: 빛이 있는 쪽, w, h: 반너비[라디안], c: 빛깔과 세기
export function setLight(i, dir, w, h, c, k, twist = 0) { const d = U.uLD.value[i].copy(dir).normalize(), t = U.uLT.value[i].set(-d.z, 0, d.x); if (t.lengthSq() < 1e-4) t.set(1, 0, 0); t.normalize(); if (twist) t.applyAxisAngle(d, twist); U.uLC.value[i].set(c[0] * k, c[1] * k, c[2] * k, 1); U.uLS.value[i].set(w, h); }
export const offLight = i => U.uLC.value[i].set(0, 0, 0, 0);

const f = (x, n = 5) => x.toFixed(n), arr = (L, g) => L.map(g).join(',');
export const ENV = `uniform sampler2D uN,uS,uG,uMT,uMA; uniform float uT,uTr,uOut,uAmb; uniform vec3 uE0,uE1,uE2,uKeyD,uKeyC,uLD[${NL}],uLT[${NL}]; uniform vec4 uLC[${NL}]; uniform vec2 uLS[${NL}];
float ridge(vec3 d){ float a=atan(d.x,d.z); vec2 q=vec2(cos(a),sin(a)); return .012+.05*texture2D(uS,q*.21).r+.30*smoothstep(-.55,.9,q.x)*texture2D(uS,q*.13+.4).g; }
vec3 envE(vec3 d, float r){ float b=.018+r*r*1.15, y=d.y; vec3 c=y>0.?mix(uE1,uE2,pow(y,.62)):mix(uE1,uE0,smoothstep(0.,.16+r*.6,-y));
  if(uOut>.5){ float h=ridge(d), s=smoothstep(h+b*.5+.01,h-b*.5-.01,y)*smoothstep(-.10-b,.02+b,y); c=mix(c,vec3(.060,.075,.040),s*.92); }
  for(int i=0;i<${NL};i++){ vec4 C=uLC[i]; if(C.w<.5) continue; float a=dot(d,uLD[i]); if(a<=.02) continue; vec2 q=abs(vec2(dot(d,uLT[i]),dot(d,cross(uLD[i],uLT[i]))))/a, s=uLS[i], k=smoothstep(s+b,max(s-b,vec2(0.))-1e-4,q); c+=C.rgb*(k.x*k.y)*(s.x/(s.x+b*.8))*(s.y/(s.y+b*.8)); }
  return c; }
`;
const PL = PLATES.map(p => { const a = p.a * Math.PI / 180, l = p.lean * Math.PI / 180, R = [Math.sin(a), 0, Math.cos(a)]; return { o: [R[0] * .099, (BAND.H - LAP + 14) * .001, R[2] * .099], n: [R[0] * Math.cos(l), -Math.sin(l), R[2] * Math.cos(l)], v: [R[0] * Math.sin(l), Math.cos(l), R[2] * Math.sin(l)], u: [Math.cos(a), 0, -Math.sin(a)], k: p.kind === 'tree' ? 0 : p.flip }; });
const vec = q => `vec3(${q.map(x => f(x)).join()})`, G = `vec3(1.,.715,.300)`;
export const TRACE = `vec3 bounce(vec3 P, vec3 d, float r){ if(uTr<.02) return envE(d,r); float best=1., cov=0.; vec3 hn=d;
  { float a=dot(d.xz,d.xz), b=dot(P.xz,d.xz), e=dot(P.xz,P.xz)-.01, h=b*b-a*e; if(h>0.&&a>1e-5){ h=sqrt(h); for(int i=0;i<2;i++){ float t=(i==0?-b-h:-b+h)/a; if(t<.004) continue; float y=P.y+d.y*t, w=.0004+t*r*.35, k=smoothstep(-w,w,y)*smoothstep(${f(BAND.H * .001)}+w,${f(BAND.H * .001)}-w,y); if(k>.01){ best=t; cov=k; vec2 q=(P.xz+d.xz*t)*10.; hn=vec3(q.x,0.,q.y); break; } } } }
  ${PL.map(p => `{ const vec3 n=${vec(p.n)}; float q=dot(d,n); if(abs(q)>.03){ float t=dot(${vec(p.o)}-P,n)/q; if(t>.007&&t<best){ vec3 e=P+d*t-${vec(p.o)}; vec2 m=vec2(dot(e,${vec(p.u)})${p.k < 0 ? '*-1.' : ''},dot(e,${vec(p.v)})+.014)*1e3; if(m.y>0.&&m.y<298.&&abs(m.x)<52.){ float s=(texture2D(${p.k ? 'uMA' : 'uMT'},vec2(m.x/112.+.5,m.y/300.)).r-.5)*16., w=.5+t*r*400., k=smoothstep(-w,w,s); if(k>.35||cov<.05){ if(k>.02){ cov=k; best=t; hn=n; } } } } } }`).join('\n  ')}
  if(cov<.01) return envE(d,r); if(dot(hn,d)>0.) hn=-hn; vec4 z=texture2D(uG,(P.xy+d.xy*best)*13.+P.z*7.); hn=normalize(hn+vec3(z.r-.5,z.g-.5,z.b-.5)*.35); vec3 g=envE(reflect(d,hn),.42)*${G}*.86; cov*=uTr; return cov>.985?g:mix(envE(d,r),g,cov); }
`;
const VARY = 'varying vec3 vP; varying vec3 vWp; uniform mat4 uInv; ', VPOS = `{ vec4 wq=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wq=instanceMatrix*wq;
#endif
 wq=modelMatrix*wq; vWp=wq.xyz; vP=(uInv*wq).xyz; }`;
// 간접광: 금속은 되비친 빛을 추적하고, 비금속은 넓게 번진 둘레의 빛을 받는다
const IBL = (metal, occ = '1.', irr = 'envE(nW,.95)') => `{ vec3 nW=inverseTransformDirection(normal,viewMatrix), vD=normalize(vWp-cameraPosition), rD=reflect(vD,nW); float ro=material.roughness; rD=normalize(mix(rD,nW,ro*ro*ro*ro)); float oc=${occ}; ${metal ? 'radiance+=' + (metal > 1 ? 'envE(rD,ro)' : 'bounce(vP,mat3(uInv)*rD,ro)') + '*oc*uAmb; vec3 dS=reflectedLight.directSpecular; reflectedLight.directSpecular=dS/(1.+max(dS.r,max(dS.g,dS.b))*.16);' : 'radiance+=envE(rD,ro)*oc*uAmb; irradiance+=' + irr + '*3.14159*oc*uAmb;\n#ifdef USE_CLEARCOAT\n clearcoatRadiance+=envE(rD,.13)*oc*uAmb;\n#endif\n'} }`;
// d: 빛이 닿는 정도만 본다. 셰이더 조각의 자리를 짧게 적기 위한 이름
const frag = (at, code, before) => [1, `#include <${at}>`, before ? code + '\n' : code, before], vert = (at, code) => [0, `#include <${at}>`, code];
const parts = (name, m, u, L) => hook(m, name, { ...U, ...u }, [[0, 'void main() {', VARY, true], vert('begin_vertex', VPOS), [1, 'void main() {', VARY.replace('uniform mat4 uInv;', 'uniform mat4 uInv; ') + ENV + TRACE, true], ...L]);

// 판의 그림 넷. 점은 0.9mm 칸마다 하나씩, 혹과 구멍과 동그라미는 2mm 칸마다 가장 가까운 것을 적어 두고 셰이더가 그 식으로 도드라짐을 계산한다. 그래서 확대해도 흐려지지 않는다
const tex = (a, w, h, fmt, type, lin) => { const t = new THREE.DataTexture(a, w, h, fmt, type); t.minFilter = t.magFilter = lin ? THREE.LinearFilter : THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
const CELL = .9, NC = 2;
export function plateMaps(p) {
  const [x0, y0, x1, y1] = p.box, w = Math.ceil((x1 - x0) / CELL), h = Math.ceil((y1 - y0) / CELL), D = new Uint8Array(w * h * 4); for (const [u, v, r, o] of p.dots) { const a = (u - x0) / CELL, b = (v - y0) / CELL, i = (Math.floor(b) * w + Math.floor(a)) * 4; D[i] = (a % 1) * 255; D[i + 1] = (b % 1) * 255; D[i + 2] = r / .8 * 255; D[i + 3] = 1 + o * 253; }
  const W = Math.ceil((x1 - x0) / NC), H = Math.ceil((y1 - y0) / NC), B = new Float32Array(W * H * 4), Q = new Float32Array(W * H * 4), near = (L, x, y, k) => { let m = 1e9, q = null; for (const e of L) { const d = (e[0] - x) ** 2 + (e[1] - y) ** 2 - (k ? e[2] ** 2 : 0); if (d < m) { m = d; q = e; } } return q; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + (i + .5) * NC, y = y0 + (j + .5) * NC, k = (j * W + i) * 4, b = near(p.bosses, x, y, 1), o = near(p.holes, x, y), g = near(p.rings, x, y); if (b) B.set(b.slice(0, 4), k); Q[k] = o[0]; Q[k + 1] = o[1]; Q[k + 2] = g ? g[0] : 999; Q[k + 3] = g ? g[1] : 999; }
  return { uDots: { value: tex(D, w, h, THREE.RGBAFormat, THREE.UnsignedByteType) }, uBos: { value: tex(B, W, H, THREE.RGBAFormat, THREE.FloatType) }, uHol: { value: tex(Q, W, H, THREE.RGBAFormat, THREE.FloatType) }, uBox: { value: new THREE.Vector4(x0, y0, w, h) }, uBox2: { value: new THREE.Vector2(W, H) } };
}
// 되비침을 따질 때 쓰는 윤곽 그림. 가운데가 u=0, 한 장이 112 x 300mm, 값은 가장자리까지의 거리
export function maskTex(p) { const w = 112, h = 300, a = new Uint8Array(w * h), k = p.flip < 0 ? -1 : 1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = Math.max(0, Math.min(255, (p.S((i + .5 - 56) * k, j + .5) / 16 + .5) * 255)); return tex(a, w, h, THREE.RedFormat, THREE.UnsignedByteType, true); }

// 얇은 금판. aE: 0 앞, -1 뒤, 1 가장자리. uMk: (두드린 점, 혹, 구멍)이 얼마나 되었는지
export function plateGold(p) {
  const u = { ...plateMaps(p), uMk: { value: v3(1, 1, 1) }, uSeed: { value: p.seed * .173 } };
  const m = new THREE.MeshStandardMaterial({ color: F0, metalness: 1, roughness: .26 }); m.userData.mk = u.uMk.value; return parts('plate', m, u, [
    [0, 'void main() {', 'attribute vec3 aT; attribute float aE; varying vec3 vTg; varying vec2 vU2; varying float vE;\n', true], vert('beginnormal_vertex', 'vTg=normalize(normalMatrix*aT); vU2=uv; vE=aE;'),
    [1, 'void main() {', `uniform sampler2D uDots,uBos,uHol; uniform vec4 uBox; uniform vec2 uBox2; uniform vec3 uMk; uniform float uSeed; varying vec3 vTg; varying vec2 vU2; varying float vE; vec2 gS; float gHole,gCav,gDot;
void relief2(vec2 p, float px){ gS=vec2(0.); gHole=gCav=gDot=0.; ivec2 I=ivec2(floor((p-uBox.xy)/${f(NC, 1)})), M=ivec2(uBox2)-1; I=clamp(I,ivec2(0),M); vec4 b=texelFetch(uBos,I,0), q=texelFetch(uHol,I,0);
  if(b.z>0.){ vec2 d=p-b.xy; float r=dot(d,d)/(b.z*b.z); if(r<1.) gS-=uMk.y*4.*b.w/(b.z*b.z)*(1.-r)*d; float k=sqrt(r); gCav+=.16*uMk.y*smoothstep(.75,1.,k)*smoothstep(1.35,1.,k); }
  { vec2 d=p-q.xy; float l=length(d); gHole=uMk.z*smoothstep(.62+px*.5,.46-px*.5,l); gS+=uMk.z*d/(l+.01)*.55*smoothstep(1.05,.75,l)*smoothstep(.45,.65,l); }
  { vec2 d=p-q.zw; float l=length(d); if(l<3.){ float e=(l-1.75)/.42; gS-=uMk.x*d/(l+.01)*.95*e*exp(-e*e*1.4)*1.6*smoothstep(.9,.3,px); gCav+=.35*smoothstep(1.7,1.2,l); } }
  float fd=smoothstep(1.25,.45,px); if(px>2.6) return; vec2 g=(p-uBox.xy)/${f(CELL, 1)}; ivec2 J=ivec2(floor(g)), K=ivec2(uBox.zw)-1; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ ivec2 j=J+ivec2(x,y); if(any(lessThan(j,ivec2(0)))||any(greaterThan(j,K))) continue; vec4 c=texelFetch(uDots,j,0); if(c.a<.002||c.a>uMk.x*1.004) continue; vec2 d=(g-vec2(j)-c.xy)*${f(CELL, 1)}; float r=c.b*.8*1.12, k=dot(d,d)/(r*r); gDot+=exp(-k*.9); if(k<1.) gS-=fd*3.2*.215/(r*r)*(1.-k)*d; else gCav+=.26*fd*smoothstep(2.6,1.,k); } }
`, true],
    frag('normal_fragment_maps', `{ vec2 p=vU2; float px=max(length(fwidth(p))*.7,1e-4); relief2(p,px); vec3 T=normalize(vTg), Nf=normal*(vE<-.5?-1.:1.);
  vec2 q=p+uSeed*97.; vec4 a=texture2D(uS,q*.0047), b=texture2D(uS,q*.0173+.3), c=texture2D(uS,q*.062+.6); vec4 A=texture2D(uG,q*.0061), B2=texture2D(uG,q*.0171+.3), C2=texture2D(uG,q*.055+.6); vec2 s=gS+(A.rg-.5)*.15+(B2.gb-.5)*.13+(C2.br-.5)*.030*smoothstep(3.,.6,px); float fs=smoothstep(.5,.12,px);
  s.x+=(texture2D(uN,vec2(q.x*.23,q.y*.0043)).r-.5)*.03*smoothstep(1.2,.3,px); vec2 w=vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6); s+=vec2(.8,.6)*(texture2D(uN,vec2(w.x*.42,w.y*.011)).g-.5)*.035*fs; s+=(texture2D(uS,q*.41).rg-.5)*.022*fs;
  if(vE<.5){ vec3 B=cross(Nf,T); T=normalize(T-Nf*dot(T,Nf)); normal=normalize(Nf-T*s.x-B*s.y)*(vE<-.5?-1.:1.); } else normal=normalize(normal+(b.rgb-.5)*.25);
  float st=smoothstep(.56,.74,a.b*.55+b.r*.45); gRo=.245+(b.a-.5)*.10+(c.g-.5)*.05+st*.12+gCav*.10+gDot*smoothstep(.45,1.25,px)*.16+(texture2D(uN,vec2(w.x*.42,w.y*.011)).g-.5)*.08*fs; gCo=mix(vec3(1.),vec3(.90,.66,.47),st*.55)*(1.-.45*min(gCav,1.)); gCo=mix(gCo,gCo*vec3(1.02,.94,.80),smoothstep(.45,.7,a.a)*.6); gCo*=1.-gHole*.97; if(vE<-.5) gCo*=vec3(.97,.92,.86); }`),
    [1, 'void main() {', 'float gRo; vec3 gCo;\n', true], frag('lights_physical_fragment', 'diffuseColor.rgb*=gCo; roughnessFactor=clamp(gRo,.10,.8);', true), frag('lights_fragment_maps', IBL(true, '(1.-gHole)*(1.-.35*min(gCav,1.))')) ]);
}
// 달개, 금실, 못, 드리개. aS: 하나하나 다른 씨. kind: 1 얇은 판(달개), 0 금실
export const smallGold = kind => parts('small' + kind, new THREE.MeshStandardMaterial({ color: F0, metalness: 1, roughness: kind ? .20 : .30 }), {}, [
  [0, 'void main() {', 'attribute float aS; varying float vS; varying vec3 vO,vTx,vTy;\n', true], vert('begin_vertex', `vS=aS; vO=position*1e3; { mat3 im=mat3(modelViewMatrix); 
#ifdef USE_INSTANCING
 im=im*mat3(instanceMatrix); 
#endif
 vTx=im[0]; vTy=im[1]; }`),
  [1, 'void main() {', 'varying float vS; varying vec3 vO,vTx,vTy; float gRo; vec3 gCo;\n', true],
  frag('normal_fragment_maps', kind ? `{ vec2 q=vO.xy+vS*61.; float px=length(fwidth(vO.xy))*.7+1e-4; vec4 a=texture2D(uS,q*.031), b=texture2D(uS,q*.13+.4); float an=vS*40., fs=smoothstep(.5,.1,px); vec2 w=mat2(cos(an),sin(an),-sin(an),cos(an))*q; float l=texture2D(uN,vec2(w.x*.55,w.y*.013)).g-.5; vec2 t=(texture2D(uG,q*.033).rg-.5)*.36+(texture2D(uG,q*.12+.4).gb-.5)*.07+vec2(cos(an),-sin(an))*l*.035*fs; normal=normalize(normal+normalize(vTx)*t.x+normalize(vTy)*t.y);
  float st=smoothstep(.55,.75,a.b), g=length(vO.xy); gRo=.19+(b.a-.5)*.07+st*.10+l*.10*fs+.12*smoothstep(1.7,.8,g); gCo=mix(vec3(1.),vec3(.93,.74,.55),st*.5)*(.93+.14*fract(vS*7.7))*(1.-.35*smoothstep(1.25,.75,g)); }`
    : `{ vec4 a=texture2D(uS,vO.xy*.09+vS*3.1+vO.z*.07), b=texture2D(uS,vO.zx*.33+vS); normal=normalize(normal+(a.rgb-.5)*.10+(b.rgb-.5)*.04); gRo=.27+(a.a-.5)*.16; gCo=mix(vec3(1.),vec3(.88,.66,.46),smoothstep(.5,.75,b.r)*.45); }`),
  frag('lights_physical_fragment', 'diffuseColor.rgb*=gCo; roughnessFactor=clamp(gRo,.09,.8);', true), frag('lights_fragment_maps', IBL(kind ? 1 : 2)) ]);   // 가는 금실에서는 되비침을 따지지 않는다

// 비취. aJ: (초록, 갈색 때, 바탕의 밝기, 씨). 속으로 스민 빛은 살이 얇은 곳과 빛의 반대쪽에서 새어 나온다
export const jade = () => parts('jade', new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .3, ior: 1.66, clearcoat: .55, clearcoatRoughness: .13 }), {}, [
  // 넓게 번진 둘레의 빛(vIr, 등 뒤에서 스미는 vIb)은 부드러우므로 꼭짓점에서 셈한다
  [0, 'void main() {', ENV + 'attribute vec4 aJ; attribute float aD; varying vec4 vJ; varying vec3 vO,vNo,vIr,vIb; varying float vD;\n', true], vert('begin_vertex', 'vJ=aJ; vO=position*1e3; vD=aD; vNo=normal; { vec3 n=normalize(mat3(modelMatrix)*(mat3(instanceMatrix)*normal)); vIr=envE(n,.95); vIb=envE(-n,1.); }'),
  [1, 'void main() {', `varying vec4 vJ; varying vec3 vO,vNo,vIr,vIb; varying float vD; vec3 jC; float jR,jV;
vec4 t3(vec3 p, vec3 n){ vec3 w=pow(abs(n),vec3(3.)); w=max(w/(w.x+w.y+w.z)-.08,0.); w/=w.x+w.y+w.z; vec2 e=fwidth(p.xy)+fwidth(p.yz)+fwidth(p.zx); vec2 ex=vec2(max(e.x,e.y)*.5,0.); vec4 c=vec4(0.); if(w.x>0.) c+=textureGrad(uS,p.zy,ex,ex.yx)*w.x; if(w.y>0.) c+=textureGrad(uS,p.xz+.37,ex,ex.yx)*w.y; if(w.z>0.) c+=textureGrad(uS,p.xy+.71,ex,ex.yx)*w.z; return c; }\n`, true],
  frag('color_fragment', `{ vec3 p=vO+vJ.w*vec3(31.,17.,23.), n=normalize(vNo); float px=length(fwidth(vO)); vec4 a=t3(p*.013,n), b=t3(p*.037,n), c=t3(p*.11,n), d=t3(p*.43,n); float fs=smoothstep(.6,.12,px);
  vec3 base=mix(vec3(.50,.58,.49),vec3(.67,.68,.60),vJ.z), g1=vec3(.40,.62,.47), g2=vec3(.055,.33,.150); float m=a.r*.55+b.g*.30+c.b*.15; vec3 q=mix(base,g1,smoothstep(.56-vJ.x*.40,.92-vJ.x*.36,m)*.80);
  float v=a.g*.45+b.r*.35+c.a*.20; q=mix(q,g2,smoothstep(.62-vJ.x*.20,.84-vJ.x*.20,v)*(.20+.70*vJ.x)); q=mix(q,vec3(.78,.79,.73),smoothstep(.56,.74,b.b*.6+c.r*.4)*.45);
  float s=smoothstep(.62-vJ.y*.26,.86-vJ.y*.28,b.a*.5+a.b*.35+c.g*.15); q=mix(q,q*vec3(.86,.62,.36),s*.75); float vein=abs(a.a*.6+b.r*.4-.5); jV=smoothstep(.016,.003,vein)*smoothstep(.5,.62,c.b); q=mix(q,vec3(.30,.20,.10),jV*.55*vJ.y+jV*.18); q*=.93+.14*mix(.5,d.g,fs); float pit=smoothstep(.74,.92,d.b)*fs; q*=1.-pit*.10;
  float hole=length(vO.xy); q*=mix(1.,.35,smoothstep(2.2,1.2,hole)); jC=q; jR=.24+.20*s+.22*pit+(c.a-.5)*.14+jV*.2; diffuseColor.rgb=q; }`),
  frag('normal_fragment_maps', `{ vec3 p=vO+vJ.w*19.; vec4 a=t3(p*.028,vNo), b=t3(p*.11,vNo); normal=normalize(normal+mat3(viewMatrix)*((a.rgb-.5)*.16+(b.rgb-.5)*.05)); }`),
  frag('lights_physical_fragment', 'roughnessFactor=clamp(jR,.12,.8);', true), frag('lights_fragment_maps', IBL(false, '(.72+.28*clamp(vNo.z*.5+.5,0.,1.))', 'vIr')),
  frag('lights_fragment_end', `{ vec3 L=normalize((viewMatrix*vec4(uKeyD,0.)).xyz), V=normalize(vViewPosition); float thin=1.-vD, nl=dot(normal,L), wrap=max(0.,(nl+.65)/1.65)-max(nl,0.), back=pow(clamp(dot(V,-normalize(L+normal*.35)),0.,1.),2.5); vec3 sc=pow(max(jC,vec3(.02)),vec3(1.35));
  reflectedLight.directDiffuse+=sc*uKeyC*(wrap*.20+back*(.25+.95*thin)*.55); reflectedLight.indirectDiffuse+=sc*vIb*uAmb*(.12+.38*thin); }`) ]);
// 배경: 금속에 비치는 것과 같은 식
export const backdrop = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, uGlow: { value: new THREE.Vector4() }, uDim: { value: 1 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: ENV + 'varying vec3 vD; uniform vec4 uGlow; uniform float uDim; float h1(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.2)))*43758.5); } void main(){ vec3 d=normalize(vD), c; if(uOut>.5){ c=mix(uE1,uE2,pow(max(d.y,0.),.62)); float A=atan(d.x,d.z), h=ridge(d), n=texture2D(uN,vec2(A*1.3,d.y*3.)).r, n2=texture2D(uN,vec2(A*6.,d.y*9.)).g; c=mix(c,vec3(.17,.21,.12)*(.45+.6*n+.5*n2)+uE1*.10,smoothstep(h+.012,h-.012,d.y+(n2-.5)*.02)); if(d.y<0.){ vec2 P=cameraPosition.xz+d.xz*(cameraPosition.y+1.05)/max(-d.y,1e-3); float D=length(P), k=smoothstep(14.,2.,D); vec4 a=texture2D(uN,P*.13), b=texture2D(uN,P*.9+.3), e=texture2D(uN,P*6.1+.6); vec3 g=mix(vec3(.60,.49,.35),vec3(.50,.42,.30),a.r)*(.86+.28*b.g*k+.16*(e.b-.5)*k); vec2 s=P-uKeyD.xz/max(uKeyD.y,.2)*-.72; g*=1.-.62*smoothstep(.46,.28,length(s))*step(.1,uKeyD.y); c=mix(vec3(.33,.33,.22),g,smoothstep(26.,4.,D)); } } else { c=d.y>0.?mix(uE1,uE2,pow(d.y,.62)):mix(uE1,uE0,smoothstep(0.,.3,-d.y)); vec2 q=vec2(d.x/max(-d.z,.05),d.y/max(-d.z,.05)); } c*=uDim; c+=uGlow.rgb*exp(-(d.y-.02)*(d.y-.02)*uGlow.w); c+=(h1(gl_FragCoord.xy)-.5)*.0025; gl_FragColor=vec4(max(c,0.),1.); }' })); m.frustumCulled = false; m.renderOrder = -1; return m; };
// 받침대, 바닥, 도구처럼 금이 아닌 것. code는 diffuseColor.rgb와 gR(거칠기), gS(요철)를 정한다
export const plain = (name, code, u = {}, opt = {}) => parts('plain' + name, new THREE.MeshStandardMaterial({ roughness: .9, ...opt }), u, [
  [1, 'void main() {', 'float gR; float hH; vec4 tx(vec2 p){ return texture2D(uN,p); }\n', true], frag('color_fragment', `{ gR=.9; hH=0.; vec3 p=vWp; ${code} }`),
  frag('normal_fragment_maps', '{ vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), r1=cross(dy,normal), r2=cross(normal,dx); float dt=dot(dx,r1); vec2 g=clamp(vec2(dFdx(hH),dFdy(hH)),-.01,.01); normal=normalize(abs(dt)*normal-sign(dt)*(g.x*r1+g.y*r2)); }'), frag('lights_physical_fragment', 'roughnessFactor=gR;', true), frag('lights_fragment_maps', IBL(false)) ]);
