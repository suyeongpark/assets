import * as THREE from 'three';
import raw from './pattern.bin.gz?b64';
import nacre from './nacre.json';
import { readPack } from '../../../../shared/stage.js';
import { noiseTex } from '../../../../shared/noise.js';
import { hook } from '../../../../shared/mold.js';
// 자개와 금속 선. pattern.py가 놓은 조각 하나하나의 모양을 화소마다 거리로 계산하므로 확대해도 흐려지지 않는다.
//   길이는 mm. 면마다 왼쪽 아래가 (0, 0). 조각의 식은 inlay.py와 같다

export const LEAF = 0, PETAL = 1, STAMEN = 2, BEAD = 3, LOBE = 4, HEART = 5, WIRE = 6, CORD = 7, CORD1 = 8, CELL = 1.5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// 조각 안이 음수인 거리(mm). r: 조각의 값 여덟 개
export function dist(r, o, X, Y) {
  const dx = X - r[o], dy = Y - r[o + 1], ca = Math.cos(r[o + 2]), sa = Math.sin(r[o + 2]), x = dx * ca + dy * sa, y = dy * ca - dx * sa, k = Math.floor(r[o + 3]), s = r[o + 3] - k, l = r[o + 4], w = r[o + 5], c = r[o + 6], H = Math.hypot;
  if (k === LEAF) { const t = clamp(x / l, 0, 1), v = (y - 4 * c * t * (1 - t)) / H(1, 4 * c * (1 - 2 * t) / l), h = w / 2 * (.1 + .9 * ss(0, .7, t)), g = -Math.sign(c); let d = x < 0 ? H(x, y) - h : Math.abs(v) - h; if (x > l * .8) d = H(x - l * .8, y - .64 * c) - w / 2; return Math.min(d, H((x - l * .72) * .8, y - 4 * c * .2016 - g * w * .62) - w * .19); }
  if (k === PETAL) { const t = clamp(x / l, 0, 1), u = Math.abs(x - l / 2) - (l / 2 - .3), v = Math.abs(y) - (w / 2 * (.44 + .56 * ss(0, .62, t)) - .3); return H(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - .3; }
  if (k === STAMEN) return H(x, y * 1.06) - l;
  if (k === BEAD) { const a = Math.atan2(y, x); return H(x, y / w) - l * (1 + .035 * Math.sin(3 * a + s * 40) + .025 * Math.sin(5 * a + s * 90)); }
  if (k === LOBE) { let d = 9; for (let i = -1.5; i < 2; i++) { const a = .3 * i + .1 * Math.sin(s * 50 + i * 3), m = l * (1 - .1 * Math.abs(i) - .06 * Math.sin(s * 80 + i * 5)) - .3, u = x * Math.cos(a) + y * Math.sin(a), v = y * Math.cos(a) - x * Math.sin(a), t = clamp(u / m, 0, 1); d = Math.min(d, H(u - t * m, v) - (.16 + .22 * Math.sin(Math.min(t * 1.25, 1) * 2.2)) * w / 3); } return d; }
  if (k === HEART) return (H(x / l, y / w) - 1) * w * 1.1;
  if (k === WIRE) { const h = w - 4, t = clamp(x / l, 0, 1), v = (y - 4 * h * t * (1 - t)) / H(1, 4 * h * (1 - 2 * t) / l); return H(Math.max(Math.abs(x - l / 2) - l / 2, 0), v) - .15; }
  return Math.max(Math.abs(y) - w / 2, Math.abs(x - l / 2) - l / 2 - .2);
}
export async function loadInlay() {
  const { D, A } = await readPack(raw), u = A('rec'), n = u.length / 8, Q = [1 / 190, 1 / 190, 2 * Math.PI / 65536, 1 / 4096, 1 / 190, 1 / 1000, 1 / 1000, 1 / 100], R = new Float32Array(n * 8), size = [], list = [], cells = [], faces = []; let at = 0;
  for (let i = 0; i < n; i++) { const k = u[3 * n + i] >> 12; for (let j = 0; j < 8; j++) R[i * 8 + j] = u[j * n + i] * (k >= WIRE && j > 5 ? 1 / 190 : Q[j]); if (k < WIRE) R[i * 8 + 6] -= 8; }
  D.faces.forEach(([name, w, h], f) => {                                      // 1.5mm 칸마다 그 칸에 걸치는 조각의 번호를 적는다
    const nx = Math.ceil(w / CELL), ny = Math.ceil(h / CELL), C = Array.from({ length: nx * ny }, () => []);
    for (let i = at; i < at + D.count[f]; i++) {
      const o = i * 8, k = R[o + 3] | 0, l = R[o + 4], b = k === LOBE ? l * .9 : k === WIRE ? .3 : k === CORD || k === CORD1 ? R[o + 5] / 2 : k === STAMEN ? l : R[o + 5] * (k === BEAD ? l : 1) + (k === LEAF ? Math.abs(R[o + 6]) : 0), ca = Math.cos(R[o + 2]), sa = Math.sin(R[o + 2]), e = k === STAMEN || k === BEAD || k === HEART ? -l : 0; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [p, q] of [[e, -b], [e, b], [l, -b], [l, b]]) { const x = R[o] + ca * p - sa * q, y = R[o + 1] + sa * p + ca * q; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const m = .32, I = v => Math.floor(v / CELL); for (let b = Math.max(0, I(y0 - m)); b <= Math.min(ny - 1, I(y1 + m)); b++) for (let a = Math.max(0, I(x0 - m)); a <= Math.min(nx - 1, I(x1 + m)); a++) if (dist(R, o, (a + .5) * CELL, (b + .5) * CELL) < CELL * .72 + m) C[b * nx + a].push(i);
    }
    faces.push({ name, w, h, nx, ny, base: cells.length, from: at, to: at += D.count[f] }); for (const c of C) { cells.push(list.length * 32 + Math.min(31, c.length)); for (const v of c.slice(0, 31)) list.push(v); }
  });
  const tex = (a, T, fmt, type, W, k) => { const H = Math.ceil(a.length / k / W), b = new T(W * H * k); b.set(a); const t = new THREE.DataTexture(b, W, H, fmt, type); t.needsUpdate = true; return t; }, L = new Uint16Array(nacre.rgb.length / 3 * 4); nacre.rgb.forEach((v, i) => { L[(i / 3 | 0) * 4 + i % 3] = THREE.DataUtils.toHalfFloat(v); });
  const lut = new THREE.DataTexture(L, L.length / 4, 1, THREE.RGBAFormat, THREE.HalfFloatType); lut.minFilter = lut.magFilter = THREE.LinearFilter; lut.needsUpdate = true;
  Object.assign(U, { tRec: { value: tex(R, Float32Array, THREE.RGBAFormat, THREE.FloatType, 1024, 4) }, tCell: { value: tex(cells, Uint32Array, THREE.RedIntegerFormat, THREE.UnsignedIntType, 1024, 1) }, tList: { value: tex(list, Uint32Array, THREE.RedIntegerFormat, THREE.UnsignedIntType, 1024, 1) }, tLut: { value: lut }, tNo: { value: noiseTex }, uFc: { value: faces.map(f => new THREE.Vector4(f.w, f.h, f.base, f.nx)) }, uFm: { value: faces.map((f, i) => new THREE.Vector3(...PUT[i], f.from)) }, tMap: { value: null } });
  const pick = (f, x, y) => { let b = -1, m = .12; for (let i = faces[f].from; i < faces[f].to; i++) { if (R[i * 8 + 3] >= WIRE) continue; const d = dist(R, i * 8, x, y); if (d < m) { m = d; b = i; } } return b < 0 ? null : { i: b, kind: R[b * 8 + 3] | 0, T: R[b * 8 + 7], rec: R.slice(b * 8, b * 8 + 8), face: f }; };
  return { faces, R, info: D.info, pick };
}
// 0.25mm 칸마다 가장 가까운 조각 두 개의 번호와, 가장 가까운 조각까지의 거리를 그림 한 장에 적어 둔다. 처음에 한 번만 그린다
const PUT = [[0, 0], [0, 498], [0, 540], [332, 342.5], [332, 384.5], [0, 187], [0, 342.5], [332, 0], [332, 187]], MW = 2068, MH = 2320;
export function bakeMap(renderer) {
  const rt = new THREE.WebGLRenderTarget(MW, MH, { format: THREE.RGIntegerFormat, type: THREE.UnsignedIntType, internalFormat: 'RG32UI', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, uniforms: U, vertexShader: 'void main(){ gl_Position=vec4(position.xy*2.,0.,1.); }', fragmentShader: `precision highp float; out highp uvec2 o0; uniform highp sampler2D tRec; uniform highp usampler2D tCell,tList; uniform vec4 uFc[9]; uniform vec3 uFm[9];
float sat1(float x){ return clamp(x,0.,1.); } float sst(float a,float b,float x){ x=sat1((x-a)/(b-a)); return x*x*(3.-2.*x); }
${PARS.slice(PARS.indexOf('float shape('), PARS.indexOf('// 자개가 붙는 차례'))}
void main(){ vec2 P=(floor(gl_FragCoord.xy)+.5)/4.; o0=uvec2(0xffffffffu,packHalf2x16(vec2(9.))); for(int f=0;f<9;f++){ vec4 F=uFc[f]; vec2 p=P-uFm[f].xy; if(p.x<0.||p.y<0.||p.x>=F.x+.25||p.y>=F.y+.25) continue; p=min(p,F.xy-.001);
  uint c=texelFetch(tCell,wrap(uint(F.z+floor(p.y/${CELL})*F.w+floor(p.x/${CELL}))),0).r, o=c>>5; int n=int(c&31u); float d1=9.,d2=9.,e1=9.; uint i1=65535u,i2=65535u;
  for(int i=0;i<n;i++){ uint j=texelFetch(tList,wrap(o+uint(i)),0).r; vec4 a=texelFetch(tRec,wrap(j*2u),0), b=texelFetch(tRec,wrap(j*2u+1u),0); float E; vec2 Q; float d=shape(a,b,p,E,Q); uint k=j-uint(uFm[f].z); if(d<d1){ d2=d1; i2=i1; d1=d; i1=k; e1=E; } else if(d<d2){ d2=d; i2=k; } }
  o0=uvec2(i1|(i2<<16),packHalf2x16(vec2(d1,e1))); return; } }` });
  const sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.frustumCulled = false; sc.add(q); const was = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.render(sc, new THREE.Camera()); renderer.setRenderTarget(was); renderer.autoClear = ac;
  U.tMap.value = rt.texture; U.tCell.value.dispose(); U.tList.value.dispose(); delete U.tCell; delete U.tList; m.dispose(); q.geometry.dispose();
}
// 진주층의 색(화면의 색 보기에 쓴다). t: 판 두께(nm) x cos(층 안의 각도)
export const SAT = .57;
export function irid(t) { const n = nacre.rgb.length / 3, x = clamp((t - nacre.lo) / (nacre.hi - nacre.lo), 0, 1) * (n - 1), i = Math.min(n - 2, x | 0), c = [0, 1, 2].map(k => nacre.rgb[i * 3 + k] * (1 - x + i) + nacre.rgb[i * 3 + 3 + k] * (x - i)), l = c[0] * .32 + c[1] * .5 + c[2] * .18; return c.map(v => (l * .55 + .30) * (1 - SAT) + v * SAT); }
export const U = { uPT: { value: 352 }, uTime: { value: 0 } };

// ── 셰이더. vF: 면 번호(0~8 무늬가 있는 면, 9 칠만 한 면, 10 확대한 자개 한 조각, 11 그 옆면), vP: 면 위의 자리(mm)
export const PARS = `
flat varying float vF; varying vec2 vP; varying vec3 vTu,vTv; uniform highp sampler2D tRec; uniform highp usampler2D tMap; uniform sampler2D tLut,tNo; uniform vec4 uFc[9]; uniform vec3 uFm[9]; uniform vec4 uLay,uFin; uniform float uPT,uOnly;
float sat1(float x){ return clamp(x,0.,1.); } float h1(float x){ return fract(sin(x*127.1)*43758.5453); } vec4 tn(vec2 p){ return texture2D(tNo,p); }
float sst(float a,float b,float x){ x=sat1((x-a)/(b-a)); return x*x*(3.-2.*x); }
// 조각 안이 음수인 거리(mm). e: 새긴 금까지의 거리, q: 조각 안의 자리
float shape(vec4 A, vec4 B, vec2 P, out float e, out vec2 q){
  vec2 D=P-A.xy; float ca=cos(A.z), sa=sin(A.z), k=floor(A.w), s=A.w-k, l=B.x, w=B.y, c=B.z, x=D.x*ca+D.y*sa, y=D.y*ca-D.x*sa, t=sat1(x/l), d; e=9.; q=vec2(x,y);
  if(k<.5){ float v=(y-4.*c*t*(1.-t))/length(vec2(1.,4.*c*(1.-2.*t)/l)), h=w*.5*(.1+.9*sst(0.,.7,t)); d=x<0.?length(q)-h:abs(v)-h; if(x>l*.8) d=length(vec2(x-l*.8,y-.64*c))-w*.5; return min(d,length(vec2((x-l*.72)*.8,y-4.*c*.2016+sign(c)*w*.62))-w*.19); }
  if(k<1.5){ vec2 g=vec2(abs(x-l*.5)-(l*.5-.3), abs(y)-(w*.5*(.44+.56*sst(0.,.62,t))-.3)); if(x>l*(.52+.1*sign(y))) e=min(abs(y),abs(abs(y)-w*.24*(.6+.4*t))); return length(max(g,0.))+min(max(g.x,g.y),0.)-.3; }
  if(k<2.5){ float r=length(vec2(x,y*1.06)); e=min(abs(r-l*.52),abs(r-l*.1)); return r-l; }
  if(k<3.5){ float a=atan(y,x); return length(vec2(x,y/w))-l*(1.+.035*sin(3.*a+s*40.)+.025*sin(5.*a+s*90.)); }
  if(k<4.5){ d=9.; for(float i=-1.5;i<2.;i++){ float a=.3*i+.1*sin(s*50.+i*3.), m=l*(1.-.1*abs(i)-.06*sin(s*80.+i*5.)), u=x*cos(a)+y*sin(a), v=y*cos(a)-x*sin(a), T=sat1(u/(m-.3)); d=min(d,length(vec2(u-T*(m-.3),v))-(.16+.22*sin(min(T*1.25,1.)*2.2))*w/3.); if(u>m*.35&&u<m*.85) e=min(e,abs(v)); } return d; }
  if(k<5.5){ if(abs(x)<l*.72) e=min(abs(y),abs(abs(y)-w*.42*sqrt(sat1(1.-x*x/(l*l))))); return (length(vec2(x/l,y/w))-1.)*w*1.1; }
  if(k<6.5){ float h=w-4., v=(y-4.*h*t*(1.-t))/length(vec2(1.,4.*h*(1.-2.*t)/l)); q.y=v; return length(vec2(max(abs(x-l*.5)-l*.5,0.),v))-.15; }
  return max(abs(y)-w*.5,abs(x-l*.5)-l*.5-.2); }
ivec2 wrap(uint i){ return ivec2(int(i&1023u),int(i>>10)); }
// 자개가 붙는 차례와 선이 놓이는 차례. 아직 붙지 않은 조각은 작아져 사라진다
float late(float k, vec4 A, vec4 B, vec4 F){ float s=fract(A.w), at=k<5.5?.80*h1(s*71.+A.x*.37)+.18*A.x/F.x:(k<6.5?.72*A.x/F.x+.22*B.z/max(B.w,1.):.1+.8*s), p=k<5.5?uLay.z:uLay.w; return mix(2.4,0.,sst(0.,.05,p*1.06-at)); }
// 가까운 조각 두 개의 번호는 tMap에 미리 적혀 있다(아래 bakeMap). 그 둘의 모양만 이 자리에서 정확히 계산한다.
// two: 둘 다 볼 때 1, 하나만 볼 때 0, 멀어서 적힌 거리를 그대로 쓸 때 -1
vec4 rec(int j, int o){ return texelFetch(tRec,ivec2((j*2+o)&1023,(j*2+o)>>10),0); }
float find(vec2 p, int f, int two, out vec4 A, out vec4 B, out float e, out vec2 q, out float id){
  vec4 F=uFc[f]; A=B=vec4(0.); e=9.; q=vec2(0.); id=-1.; float best=9.; if(p.x<0.||p.y<0.||p.x>=F.x||p.y>=F.y) return best; uvec2 M=texelFetch(tMap,ivec2((p+uFm[f].xy)*4.),0).rg; uint u=M.r; bool part=uLay.z<.999||uLay.w<.999;
  if(two<0){ int j=int(u&65535u); if(j==65535) return best; j+=int(uFm[f].z); A=rec(j,0); B=rec(j,1); id=float(j); vec2 h=unpackHalf2x16(M.g); e=h.y; return h.x+(part?late(floor(A.w),A,B,F):0.); }
  for(int i=0;i<=two;i++){ int j=int(i<1?u&65535u:u>>16); if(j==65535) break; j+=int(uFm[f].z); vec4 a=rec(j,0), b=rec(j,1); float E; vec2 Q; float d=shape(a,b,p,E,Q); if(part) d+=late(floor(a.w),a,b,F); if(d<best){ best=d; A=a; B=b; e=E; q=Q; id=float(j); } }
  return best; }
float farK=0.;   // 멀어서 조각이 작아지면 옅어 보이므로 빛깔을 조금 짙게 한다
vec3 irid(float t){ vec3 c=texture2D(tLut,vec2((t-${nacre.lo.toFixed(1)})/${(nacre.hi - nacre.lo).toFixed(1)}*.99+.005,.5)).rgb; return mix(vec3(dot(c,vec3(.32,.5,.18))*.55+.30),c,${SAT.toFixed(2)}+.24*farK); }
float inside(float c){ return sqrt(1.-(1.-c*c)/2.6); }

// 표면 한 점의 재질
vec3 sC; float sR,sM,sD=-1.; vec2 sG; vec4 g1,g2,g4,g5; int nS=0;
void wood(vec2 p, out vec3 c, out float r){ float a=tn(vec2(p.x*.0011,p.y*.021)).r, b=tn(vec2(p.x*.004,p.y*.19)).g, y=p.y+tn(vec2(p.x*.0007,p.y*.006)).r*13.+tn(p*vec2(.0016,.004)).b*9., g=fract(y/6.2); g=smoothstep(0.,.85,g)*(1.-smoothstep(.90,1.,g)); c=mix(vec3(.47,.30,.155),vec3(.34,.185,.080),g*(.35+.5*a))*(.80+.36*b); r=.74; }
void one(vec2 p, float px, vec4 F, int f, float edge, vec3 N, vec3 Tu, vec3 Tv, out vec3 col, out float ro, out float me, out vec2 g, out vec3 nw, out float nt, out vec3 nn){
  float age=uFin.w, sh=float(f)*3.71; vec4 n1=g1, n2=g2, n3=tn(p*.17+sh*.3); float fine=sst(.22,.04,px), pos=p.x/max(F.x,1.)*.72+p.y/max(F.y,1.)*.22+n2.r*.06; g=vec2(0.); me=0.; nw=vec3(0.); nt=350.; nn=N;
  vec3 lacq=mix(vec3(.0075,.0045,.0035),mix(vec3(.0085,.0056,.0046),vec3(.0215,.0105,.0062),sst(.50,.85,n1.g*.7+n2.b*.3)),age);
  if(uFin.x<.999&&uFin.w<.001){                                              // 백골, 삼베, 골회 바탕
    float w1=sst(0.,.05,uLay.x*1.08-pos), w2=sst(0.,.05,uLay.y*1.08-pos); vec3 c; float r; wood(p,c,r); vec2 t=p/1.05+vec2(n2.g,n2.b)*.35; float ch=mod(floor(t.x)+floor(t.y),2.); vec2 k=(fract(t)-.5)*2.; float th=ch>.5?1.-k.y*k.y:1.-k.x*k.x, gap=sst(.70,1.,abs(k.x))*sst(.70,1.,abs(k.y)); vec3 hemp=vec3(.40,.31,.185)*(.42+.72*th)*(.82+.4*tn(ch>.5?p*vec2(.08,1.1):p*vec2(1.1,.08)).r); hemp=mix(hemp,vec3(.05,.03,.015),gap*.9);
    vec3 clay=vec3(.115,.088,.066)*(.80+.42*n3.r)*(.9+.2*n1.r); clay=mix(clay,hemp*.45,.10*(1.-n2.r)); col=mix(mix(c,hemp,w1),clay,w2); ro=mix(mix(r,.92,w1),.86,w2); vec2 wg=ch>.5?vec2(0.,k.y):vec2(k.x,0.); g=wg*.55*fine*w1*(1.-w2*.90)+(n3.rg-.5)*.10*w2*fine; float l3=sst(0.,.16,uLay.z); col=mix(col,vec3(.018,.012,.009),l3*.8); ro=mix(ro,.5,l3);
  } else { col=lacq; ro=.2; }
  float d=9.,e=9.,id=-1.; vec2 q; vec4 A,B; if(f<9) d=find(p,f,nS<2?1:nS<3?0:-1,A,B,e,q,id); float k=floor(A.w), s=fract(A.w); sD=d;
  float lost=age*step(k,5.5)*step(h1(id*1.37+.5),.009+.05*sst(5.5,2.5,edge)*n1.r); if(id<0.) lost=0.;
  // 칠을 덮고 갈아 내기: H는 조각 위에 남은 칠의 두께
  float cover=uFin.x*sst(0.,.05,uFin.x*1.08-pos), rub=.55*n1.b+.30*n2.r+.15*g4.g, gp=sst(rub*.92,rub*.92+.16,uFin.y*1.10), H=cover*(1.-gp), cv=H;
  float am=sst(.50,.78,n1.r*.62+n2.g*.38)+.55*sst(16.,3.,edge)*n2.r; H=max(H,age*(.008+.085*am*am*(.5+n3.g))); H+=age*.11*sst(-.14,.0,d)*n3.b;
  vec3 tr=exp(-(H+cv*.9)*vec3(2.4,4.4,7.2));
  bool wire=k>5.5; vec2 gr=vec2(0.); float gm=cv>.001?.24:.105; if(nS<3&&px<gm&&(cv>.001?d<.45&&d>-.34:abs(d)<.16+px)){ float E; vec2 Q; float h=.012; gr=vec2(shape(A,B,p+vec2(h,0.),E,Q),shape(A,B,p+vec2(0.,h),E,Q)); float d0=uLay.z<.999||uLay.w<.999?shape(A,B,p,E,Q):d; gr=(gr-d0)/h*sst(gm,gm*.7,px); }
  float cN=(wire||lost>.5)?0.:sat1(.5-d/px), cW=wire?sat1(.5-d/px):0.;
  if(lost>.5&&d<.1){ float in_=sat1(.5-d/px); col=mix(col,vec3(.040,.020,.011)*(.6+.8*n3.r),in_*.9); ro=mix(ro,.7,in_); g+=gr*.8*sst(-.12,0.,d)*fine; }
  if(cN>0.){
    float dirA=h1(s*9.+k)*6.283+(k==1.?A.z:0.), gx=cos(dirA), gy=sin(dirA), ln=dot(p,vec2(gx,gy))*2.6+n2.r*5.+n3.g*1.6, rip=sin(ln*2.2+s*30.)*.6+sin(ln*5.3+s*12.)*.4; float tp=k<.5||k==2.?1.35:1.;
    vec2 tilt=(vec2(h1(s*31.+A.x),h1(s*57.+A.y))-.5)*.34*tp+vec2(gx,gy)*rip*.075+(n2.bg-.5)*.10; nn=normalize(N+Tu*tilt.x+Tv*tilt.y); nt=B.w+rip*7.+(n2.r-.5)*46.+(n3.r-.5)*8.*fine;
    float cut=mix(.86,1.-.92*sst(.062+px*.5,.018,e),sst(.14,.05,px)); if(e>8.) cut=1.; float cr=0.; if(h1(id*.731)<.22*age){ float a=h1(id*.17)*6.283, o=(h1(id*.29)-.5)*1.1, L=abs(dot(q-vec2(B.x*(k==3.||k==2.||k==5.?0.:.5),0.),vec2(cos(a),sin(a)))-o+(n3.r-.5)*.55); cr=sst(.05+px,.01,L)*fine; } cut*=1.-cr*.75;
    float milk=mix(.92,.70+.35*n3.g,age); vec3 pearl=vec3(.235,.222,.208)*milk; col=mix(col,mix(col,pearl*tr,cut),cN); ro=mix(ro,mix(.26,.30,age),cN); nw=tr*cut*cN*milk;
  }
  if(cW>0.){ vec3 br=mix(vec3(.72,.50,.20),mix(vec3(.20,.135,.07),vec3(.50,.36,.17),sst(.42,.72,n2.r*.6+n3.b*.5)),age); float y=q.y; vec2 sl;
    if(k<6.5){ float c=clamp(y/.15,-1.,1.); sl=vec2(0.,c*1.1); vec2 qd=vec2(cos(A.z),sin(A.z)); g+=vec2(-qd.y,qd.x)*sl.y*fine*(1.-H)*.8; }
    else { float r=k<7.5?B.y*.25:B.y*.5, sd=k<7.5?sign(y):1., c=k<7.5?(abs(y)-r)/r*sd:y/r, u=q.x/.64+sd*c*.40, a=(fract(u)-.5)*2.; float gv=sst(.62,1.,abs(a))+sst(.8,1.,abs(c)); br*=mix(.72,1.-.75*sat1(gv),fine); vec2 ax=vec2(cos(A.z),sin(A.z)), ay=vec2(-ax.y,ax.x); g+=(ax*a*.75+ay*(c*.8+a*sd*.35))*fine*(1.-H)*.7; }
    float shown=tr.g; col=mix(col,br*shown+lacq*(1.-shown),cW); me=cW*shown; ro=mix(ro,mix(.38,.46,age)+(n3.r-.5)*.1,cW*shown); }
  // 덮은 칠은 조각의 높이를 따라 부드럽게 솟고, 갈아 낸 자리는 뿌옇다
  if(cv>.001){ col=mix(col,mix(lacq,vec3(.0085,.005,.004),.6),sat1(cv*1.4)); ro=mix(ro,.17,sat1(cv*2.)); me*=1.-sat1(cv*1.4); g=mix(g,-gr*.30*sst(.42,.10,d)*sst(-.30,-.02,d),sat1(cv*1.3)); }
  float matte=uFin.x*uFin.y*(1.-uFin.z)*(1.-age); if(matte>.001){ float sc=tn(vec2(p.x*.05+p.y*.31,p.x*.9-p.y*.13)).r; col+=vec3(.020,.017,.015)*matte*(.6+sc)*(1.-cN*.6); ro=mix(ro,.62,matte*.85); nw*=1.-.45*matte; g+=(vec2(sc,tn(p*vec2(.7,.06)).g)-.5)*.22*matte*fine; }
  float pol=uFin.x*uFin.z*(1.-age); ro=mix(ro,min(ro,.13),pol*(1.-cW)*(1.-cN));
  // 오래된 칠: 조각 둘레의 얕은 턱, 물결, 잔금, 닳은 모서리
  if(age>0.){ ro=mix(ro,.27+.16*n2.r+.12*(n3.g-.5)+.10*am,age*(1.-cN)*(1.-cW)); float bw=.0042+px*px*.9, band=exp(-d*d/bw)*sqrt(.0042/bw); g+=gr*band*(d>0.?.42:-.22)*age*fine; float dirt=age*sst(.13,.0,d)*step(0.,d)*sst(.35,.7,n2.g+.2*n3.r); col=mix(col,vec3(.030,.017,.010),dirt*.55*(1.-cN)*fine);
    if(px<.3){ vec2 cp=vec2(p.y,p.x)*vec2(.020,.0062)+sh; float c1=abs(tn(cp).r-.5+(n2.g-.5)*.10), cl=sst(.0052+px*.004,.0008,c1)*sst(.52,.64,g5.b)*age*(1.-cW)*sst(.3,.1,px); col=mix(col,vec3(.006,.003,.002),cl*.9); nw*=1.-cl*.8; ro=mix(ro,.8,cl); }
    float wr=age*sst(1.5+n2.r*1.5,.15,edge+n3.r*.9)*(.35+.9*n2.b); col=mix(col,mix(vec3(.070,.031,.015),vec3(.15,.085,.044),sst(.62,.85,n3.r*.6+n2.g*.5)),sat1(wr)*.85*(1.-cN)*(1.-cW)); ro=mix(ro,.55,sat1(wr)*.7); }
  float lf=1.-(uLay.y<.999?1.-uLay.y:0.); g+=((n2.rb-.5)*.030*age+(g4.gr-.5)*.018)*lf*(1.-cW); if(fine>0.&&age>0.) g+=(vec2(tn(p*vec2(.06,.95)).r,tn(p*vec2(.95,.06)).g)-.5)*.022*age*fine*lf*(1.-cW);
}
// 자개가 되비추는 빛을 모은다. 층의 두께와 각도로 표(tLut)에서 색을 찾는다. nacD: 등불의 빛, nacE: 둘레의 빛에 곱할 색, nacN: 둘레의 빛을 찾을 방향
vec3 nacD=vec3(0.),nacE=vec3(0.),nacN=vec3(0.),nV,nH; float nVH=0.;
void nacre(vec3 w, vec3 n, float t){ float nh=sat1(dot(n,nH)); nacE+=w*irid(t*inside(sat1(dot(n,nV)))); nacN+=n*w.g; nacD+=w*irid(t*inside(nVH))*(vF>9.5?pow(nh,20.)*.24+pow(nh,6.)*.10:pow(nh,240.)*3.0+pow(nh,42.)*.95+pow(nh,8.)*.22); }
void surf(vec3 N, vec3 Tu, vec3 Tv){
  nV=normalize(vViewPosition); nH=normalize(normalize(spotLights[0].position+vViewPosition)+nV); nVH=sat1(dot(nV,nH));
  int f=int(vF+.5); vec2 dx=dFdx(vP), dy=dFdy(vP); float px=max(length(dx),length(dy))+1e-5, area=sqrt(abs(dx.x*dy.y-dx.y*dy.x)); px=mix(px,area,.45); vec4 F=f<9?uFc[f]:vec4(300.,160.,0.,0.); float edge=f<9?min(min(vP.x,F.x-vP.x),min(vP.y,F.y-vP.y)):30.;
  sC=vec3(0.); sR=0.; sM=0.; sG=vec2(0.); vec3 c; float r,m; vec2 g;
  if(f==10){ vec4 n2=tn(vP*.10), n3=tn(vP*.45); float ln=vP.x*2.2+vP.y*.7+n2.r*4., rip=sin(ln*1.6)*.6+sin(ln*3.7+n3.r*3.)*.3+(n3.g-.5)*.5; float gl=fract(ln*.62+n2.g*1.3), te=sst(0.,.10,gl)*sst(1.,.90,gl); vec2 ti=vec2(.95,.3)*(rip*.075+(1.-te)*.10)+(n2.bg-.5)*.34; nS=1; vec3 nn=normalize(N+Tu*ti.x+Tv*ti.y); float nt=uPT+rip*9.+(n2.r-.5)*95.+(n3.b-.5)*14.; float E,ln2=min(abs(vP.y),abs(abs(vP.y)-.43)); E=vP.x>1.35?sst(.062,.022,ln2):0.; nacre(vec3((1.-.9*E)*.62),nn,nt); sC=mix(vec3(.105,.098,.090),vec3(.03,.018,.01),E); sR=.42; sG=vec2(0.,E*.3*sign(vP.y)); return; }
  { float sh=float(f)*3.71; g1=tn(vP*.0065+sh); g2=tn(vP*.031+sh*.7); g4=tn(vP*.011+sh); g5=uFin.w>0.?tn(vP*.0045+sh+.3):vec4(0.); }
  nS=f>8||px<.155?1:px<.27?2:3; farK=sst(.08,.45,px); float w=1./float(nS); for(int i=0;i<nS;i++){ vec2 o=nS==1?vec2(0.):nS==2?(i==0?vec2(.25,.25):vec2(-.25)):(i==0?vec2(.05,.34):i==1?vec2(-.33,-.05):vec2(.28,-.29)); vec3 nw,nn; float nt; one(vP+dx*o.x+dy*o.y,px*(nS==1?1.:nS==2?.82:.62),F,f,edge,N,Tu,Tv,c,r,m,g,nw,nt,nn); sC+=c*w; sR+=r*w; sM+=m*w; sG+=g*w; if(nw.r+nw.g>.002) nacre(nw*w,nn,nt); }
}`;
const LIGHT = `
void RE_Direct_N( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 Nc, const in PhysicalMaterial M, inout ReflectedLight R ){
  RE_Direct_Physical(L,P,N,V,Nc,M,R); R.directSpecular+=nacD*L.color*sqrt(saturate(dot(N,L.direction))); }
#undef RE_Direct
#define RE_Direct RE_Direct_N
`;
export function najeon(own, now) {                                       // own: { uLay, uFin }  uLay: 삼베, 골회, 자개, 선   uFin: 덮은 칠, 갈기, 광, 세월. now: 오늘의 모습만 그리는 빠른 재질
  return hook(new THREE.MeshPhysicalMaterial({ roughness: .3, metalness: 0, specularIntensity: 1 }), now ? 'najeonNow' : 'najeon', { ...U, uOnly: { value: 0 }, ...own }, [
    [0, 'void main() {', 'attribute float aF; attribute vec2 aP; attribute vec3 aU; flat varying float vF; varying vec2 vP; varying vec3 vTu,vTv;\n', true], [0, '#include <begin_vertex>', 'vF=aF; vP=aP; vTu=normalMatrix*aU; vTv=cross(normalize(normalMatrix*normal),normalize(vTu));'],
    [1, '#include <lights_physical_pars_fragment>', (now ? PARS.replace('uniform vec4 uLay,uFin;', 'const vec4 uLay=vec4(1.),uFin=vec4(1.);') : PARS) + LIGHT],
    [1, '#include <map_fragment>', ' vec3 gN=normalize(vNormal), gU=normalize(vTu-gN*dot(vTu,gN)), gV=cross(gN,gU); surf(gN,gU,gV); if(uOnly>.5&&(sD>0.)) discard; diffuseColor.rgb=sC;'],
    [1, '#include <roughnessmap_fragment>', ' roughnessFactor=clamp(sR,.08,1.);'], [1, '#include <metalnessmap_fragment>', ' metalnessFactor=sM;'], [1, '#include <normal_fragment_maps>', ' normal=normalize(gN-gU*sG.x-gV*sG.y);'],
    [1, '#include <lights_fragment_end>', ' if(nacE.g>.0005){ vec3 nA=normalize(nacN); reflectedLight.directSpecular+=nacE*(getIBLRadiance(geometryViewDir,nA,vF>9.5?.50:.20)*(vF>9.5?.35:1.25)+getIBLRadiance(geometryViewDir,nA,.60)*.85); }'],
  ]);
}
