import * as THREE from 'three';
import { noiseTex, waterNormals } from '../../../../shared/noise.js';
import { makePatch } from '../../../../shared/shader.js';
// 금도금이 남은 청동. 색과 때는 물체 자리(mm)에서 셰이더가 만들고, 새김선은 산잎과 꽃잎의 가장자리를 따라간 길이(aE)로 그려 아무리 다가가도 흐려지지 않는다
export const U = { uN: { value: noiseTex }, uNN: { value: waterNormals }, uBand: { value: null }, uCut: { value: 1 }, uCutY: { value: .2 }, uMud: { value: 0 }, uPick: { value: -1 }, uGlowK: { value: 0 }, uHeat: { value: 1 }, uT: { value: 0 } };

// 아가리 띠의 흐르는 구름무늬 한 마디(36.5 x 10.6mm). 선까지의 거리를 담은 그림이라 확대해도 선이 또렷하다
export const BAND = [36.5, 10.6];
export function bandTex() {
  const spl = (P, n = 10) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([f(0), f(1)]); } } o.push(P.at(-1)); return o; };
  const S = [
    [[-3, 3.4], [2, 1.7], [8, 1.9], [13, 4.4], [17, 8.0], [21, 9.2], [24.4, 7.6], [24.2, 5.0], [21.8, 4.1], [20.0, 5.5], [20.6, 7.2], [22.2, 7.2], [22.6, 6.1]],
    [[-1, 1.2], [6, .7], [13, 2.2], [18, 5.2]], [[1, 4.8], [6, 3.3], [10.5, 5.0], [14.5, 8.6], [17, 9.8]], [[2.4, 6.4], [6, 5.0], [9.4, 6.5], [12.4, 9.4]], [[4, 7.9], [6.4, 6.8], [8.6, 8.0], [10.4, 9.9]],
    [[20, 9.9], [26, 9.6], [30.5, 7.0], [33.5, 3.4]], [[25.5, 7.8], [29, 5.6], [31, 2.6], [30, 1.0], [28, 1.2], [27.7, 2.7], [29, 3.2]], [[25.6, 5.4], [26.6, 3.0], [25.2, 1.0], [22, .7], [19.4, 1.6]], [[24.6, 3.6], [23, 2.2], [20.8, 2.6]],
    [[33.6, 8.9], [35.6, 7.4], [34.6, 5.9], [33.0, 6.8]], [[30, 9.8], [33, 9.9], [36.6, 8.2], [38.4, 5.0]], [[14, .9], [17.5, 2.0], [19.2, 3.6]], [[15.4, 5.0], [17.2, 6.6], [18.4, 6.2]]].map(p => spl(p));
  const W = 768, H = 224, [w, h] = BAND, seg = []; for (const l of S) for (let i = 0; i < l.length - 1; i++) for (const o of [-w, 0, w]) seg.push([l[i][0] + o, l[i][1], l[i + 1][0] + o, l[i + 1][1]]);
  const cell = 2, nx = Math.ceil(w / cell), ny = Math.ceil(h / cell), bin = Array.from({ length: nx * ny }, () => []), R = 1.2; for (const s of seg) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (Math.max(s[0], s[2]) > i * cell - R && Math.min(s[0], s[2]) < (i + 1) * cell + R && Math.max(s[1], s[3]) > j * cell - R && Math.min(s[1], s[3]) < (j + 1) * cell + R) bin[j * nx + i].push(s);
  const d = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const px = (x + .5) / W * w, py = (y + .5) / H * h; let m = 9; for (const [a, b, c, e] of bin[Math.min(ny - 1, py / cell | 0) * nx + Math.min(nx - 1, px / cell | 0)]) { const ux = c - a, uy = e - b, t = Math.max(0, Math.min(1, ((px - a) * ux + (py - b) * uy) / (ux * ux + uy * uy + 1e-9))), q = Math.hypot(px - a - ux * t, py - b - uy * t); if (q < m) m = q; } d[y * W + x] = Math.min(255, m * 255); }
  const t = new THREE.DataTexture(d, W, H, THREE.RedFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

// 자르기: x > uCut 이고 uCutY보다 높은 곳을 덜어 낸다. 뒷면이 보이면 속이 찬 금속의 절단면이므로, 시선이 자른 면과 만나는 자리를 찾아 그 면으로 칠한다
export const CUT = { pars: 'uniform float uCut,uCutY;', discard: 'if(vW.x>uCut&&vW.y>uCutY) discard;\n',
  hit: 'vec3 cutN=vec3(0.),cutP=vW; { vec3 rd=normalize(vW-cameraPosition); float tx=rd.x<0.?(uCut-cameraPosition.x)/rd.x:1e9, ty=rd.y<0.?(uCutY-cameraPosition.y)/rd.y:1e9; if(tx<ty){ cutN=vec3(1.,0.,0.); cutP=cameraPosition+rd*tx; } else if(ty<1e8){ cutN=vec3(0.,1.,0.); cutP=cameraPosition+rd*ty; } }\n' };
const head = `uniform sampler2D uN,uNN,uBand; uniform float uMud,uPick,uGlowK,uHeat,uT,uPart; vec3 hazed(vec3 c, vec3 w){ return c; }
vec3 vNo3; vec3 triW; float gA,gDirt,gGro,gEdge,gPx,gMud; vec2 gDh,gUV; vec4 tri(vec3 p,float s){ return texture2D(uN,p.zy*s)*triW.x+texture2D(uN,p.xz*s)*triW.y+texture2D(uN,p.xy*s)*triW.z; }
float hs(float x){ return fract(sin(x*78.233)*43758.545); }
float fur(vec2 a){ float b=a.y/.50, r=floor(b), f=(a.x/2.1+hs(r)*3.7); float c=floor(f); f=fract(f); float w=.13*sin(3.1416*clamp(f*1.25,0.,1.))*step(.45,hs(r*3.1+c)); return 1.-smoothstep(w*.4,w+.05,abs(fract(b)-.5+(f-.5)*.35)*.50); }
float line(float d,float w,float px){ float k=max(w,px*1.1); return (1.-smoothstep(0.,k,abs(d)))*w/k; }
`;
const vary = 'varying vec3 vO; varying vec3 vOn; varying vec3 vS; varying float vId; varying vec2 vE;';
const vhead = 'attribute vec4 aS; attribute vec2 aE; uniform vec3 uLo; uniform float uSc;';
// 산잎: 테두리, 빗금 띠, 나란한 선 둘   꽃잎: 끝에서 안으로 그은 잔금
const ENG = {
  lid: `float engr(vec2 e,float px){ float w=sin(e.x*.21)*.16+sin(e.x*.57+1.)*.08, v=e.y+w*smoothstep(1.,3.,e.y); float s=(e.x+e.y*.42)*.92, h=line((fract(s)-.5)/.92,.20,px)*smoothstep(1.05,1.25,v)*smoothstep(3.0,2.8,v); return max(max(h,line(v-3.35,.20,px)),max(line(v-4.75,.17,px)*.8,line(v-.98,.15,px)*.6)); }`,
  bowl: `float engr(vec2 e,float px){ float id=floor(e.x*.80), r=fract(sin(id*12.99)*43758.5), l=3.6+1.5*r; return line((fract(e.x*.80)-.5+(e.y-2.)*.02*(r-.5))/.80,.19,px)*smoothstep(.55,.95,e.y)*smoothstep(l,l-1.2,e.y); }`,
  // 봉황: 목과 가슴, 넓적다리에 겹쳐 놓인 잔깃. e.x는 깃 하나가 8, e.y는 깃 한 줄이 1(2.5mm)
  phoenix: `float engr(vec2 e,float px){ float r=floor(e.y), y=e.y-r, x=fract(e.x*.125+.5*mod(r,2.))-.5, w=gUV.x*8., q=sqrt(max(1.-4.*x*x,.02)), tip=.34+.60*q, sl=2.4*x/q*2.5/w; float d=(y-tip)*2.5/sqrt(1.+sl*sl), g=line(d,.17,px); g=max(g,line(x*w,.09,px)*.62*step(y,tip-.10)); float b=abs(x)*w*1.15+y*2.5; return max(g,line((fract(b/.62)-.5)*.62,.07,px)*.34*smoothstep(-.12,-.3,d)*step(.03,abs(x))); }`,
  // 용: 배와 옆구리의 경계에 두 줄, 그 사이의 빗금, 배의 가로 마디. e.x는 몸을 따라간 길이(mm), e.y는 10에서 경계
  dragon: `float engr(vec2 e,float px){ float t=(e.y-10.)*gUV.y, g=max(line(t,.20,px),line(t-3.5,.15,px)*.75); g=max(g,line((fract((e.x+t*.8)/1.95)-.5)*1.95,.21,px)*smoothstep(.45,.75,t)*smoothstep(3.1,2.7,t)); return max(g,line((fract((e.x-e.y*e.y*.028)/3.6)-.5)*3.6,.20,px)*.85*step(e.y,9.3)); }` };
// 새김 자리의 좌표가 1mm에 이보다 빨리 변하면 이음매이므로 새기지 않는다
const LIM = { lid: [1.6, 2.6, 1.5, 2.2], bowl: [1.6, 2.6, 1.5, 2.2], phoenix: [9, 13, .6, .9], dragon: [1.8, 2.8, 4.5, 6.5] };
const RIM = { lid: [1.7, 13.1], bowl: [-13.2, -2.4] };
export function metal(part, { cut = false } = {}) {
  const eng = ENG[part], rim = RIM[part], m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .35, side: cut ? THREE.DoubleSide : THREE.FrontSide }); m.envMapIntensity = 1;
  const own = { uLo: { value: new THREE.Vector3() }, uSc: { value: 1 }, uPart: { value: 0 } }; m.userData.own = own;
  const back = c => cut ? `if(!gl_FrontFacing){ ${c} } else ` : '';
  const patch = makePatch({ uniforms: { ...U, ...own }, head: head + (cut ? CUT.pars : '') + (eng || ''), vary, vhead });
  patch(m, { vert: 'vO=position*uSc+uLo; vOn=normal; vS=aS.xyz; vId=aS.w*255.; vE=aE;',
    albedo: `${cut ? 'vec3 cN=vec3(1.,0.,0.),cP=vW;' : ''} gA=1.; gDirt=0.; gGro=0.; gMud=0.; gDh=vec2(0.); gEdge=0.;
    ${cut ? `if(!gl_FrontFacing){ ${CUT.hit} cN=cutN; cP=cutP; vec3 q=cP*1000.; float n=texture2D(uN,q.zy*vec2(.05,.012)).r, s=texture2D(uN,q.zy*vec2(.9,.11)).g; diffuseColor.rgb=mix(vec3(.80,.40,.20),vec3(.95,.56,.30),n)*(.80+.35*s); } else` : ''} {
      vec3 p=vO; vNo3=normalize(vOn); triW=pow(abs(vNo3),vec3(4.)); triW/=triW.x+triW.y+triW.z; gPx=max(length(dFdx(p)),length(dFdy(p)));
      vec4 n0=tri(p,.0067),n1=tri(p+7.,.036),n2=vec4(.5); float f3=1.-smoothstep(.015,.07,gPx), f2=1.-smoothstep(.12,.45,gPx); if(f2>0.) n2=mix(n2,tri(p,.21),f2); float n3=.5; if(f3>0.) n3=mix(n3,tri(p,1.27).g,f3);   /* 멀어서 보이지 않을 무늬는 읽지 않는다 */ gA=pow(clamp(vS.x,0.,1.),1.43); float c1=vS.y*2.-1., c2=vS.z*2.-1.;
      ${eng ? `{ vec2 e=vE; float k=step(0.,e.y+.8)${part === 'lid' || part === 'bowl' ? '*smoothstep(12.,9.,e.y)' : ''}; vec2 ex=vec2(dFdx(e.x),dFdy(e.x)), ey=vec2(dFdx(e.y),dFdy(e.y)); vec2 l=max(vec2(length(ex),length(ey))/gPx,1e-3); gUV=1./l; k*=(1.-smoothstep(${LIM[part][0].toFixed(1)},${LIM[part][1].toFixed(1)},l.x))*(1.-smoothstep(${LIM[part][2].toFixed(1)},${LIM[part][3].toFixed(1)},l.y)); if(k>0.){ float q=max(.05,gPx*.7), h=engr(e,gPx), hu=engr(e+vec2(q*l.x,0.),gPx), hv=engr(e+vec2(0.,q*l.y),gPx); gGro=h*k${part === 'phoenix' ? '*.8' : ''}; gDh-=((hu-h)*ex/l.x+(hv-h)*ey/l.y)/q*.24*k; } }` : ''}
      ${rim ? `if(p.y>${rim[0].toFixed(2)}&&p.y<${rim[1].toFixed(2)}&&length(p.xz)>91.2){ float r2=dot(p.xz,p.xz), W=${BAND[0].toFixed(1)}, H=${BAND[1].toFixed(1)}; vec2 b=vec2(atan(p.x,p.z)/6.2831853*16.,(p.y-(${rim[0].toFixed(2)}))/${(rim[1] - rim[0]).toFixed(2)}); ${part === 'bowl' ? 'b.x+=.37;' : ''} float q=max(.06,gPx*.7); float d=textureLod(uBand,b,0.).r, du=textureLod(uBand,b+vec2(q/W,0.),0.).r, dv=textureLod(uBand,b+vec2(0.,q/H),0.).r; vec3 dx=dFdx(p),dy=dFdy(p); vec2 ex=vec2(p.z*dx.x-p.x*dx.z,p.z*dy.x-p.x*dy.z)/r2*93., ey=vec2(dx.y,dy.y); float L=.24,h=line(d,L,gPx),hu=line(du,L,gPx),hv=line(dv,L,gPx); gGro=max(gGro,h); gDh-=((hu-h)*ex+(hv-h)*ey)/q*.26; }` : ''}
${eng ? `// 짐승의 털: 짧은 새김 자국을 몸을 따라 어긋나게 친다
      if(vE.y<-7.&&abs(vE.x-10.)<1.&&gPx<.35){ vec3 tn=normalize(vec3(vNo3.z,0.,-vNo3.x)+1e-5); float rr=length(p.xz); vec2 a=vec2(atan(p.x,p.z)*rr,p.y); vec2 wv=vec2(0.,(n1.r-.5)*1.7+sin(a.x*.33)*.5); vec2 g=vec2(0.); float h0=fur(a+wv); float q=max(.05,gPx*.7); float hx=fur(a+wv+vec2(q,0.))-h0, hy=fur(a+wv+vec2(0.,q))-h0; float k=(1.-smoothstep(.12,.32,gPx))*smoothstep(.15,.5,length(vNo3.xz)); vec3 dx=dFdx(p),dy=dFdy(p); vec2 ex=vec2(p.z*dx.x-p.x*dx.z,p.z*dy.x-p.x*dy.z)/rr, ey=vec2(dx.y,dy.y); gDh-=(hx*ex+hy*ey)/q*.040*k; gGro=max(gGro,h0*.24*k); }` : ''}
      // 골의 때, 닳은 모서리, 벗겨진 도금, 얇게 낀 녹
      float dirt=smoothstep(.70,.20,gA+(n1.r-.5)*.45+c1*.35+(n2.g-.5)*.18); dirt=max(dirt,gGro*.92); ${part === 'lid' ? 'dirt=max(dirt,smoothstep(172.,174.5,p.y)*.85);' : ''} float wear=smoothstep(.10,.55,c1+(n2.r-.5)*.5+c2*.3), bare=smoothstep(.57,.68,n1.b*.55+n0.g*.45+c2*.10-(gA-.7)*.05), rust=smoothstep(.55,.70,n0.b*.6+n2.b*.25+n1.r*.15-c2*.12), green=smoothstep(.60,.74,n0.r*.55+n1.g*.45+(1.-gA)*.10); gEdge=wear;
      vec3 gold=mix(vec3(.93,.62,.24),vec3(1.,.74,.36),n1.g); gold=mix(gold,vec3(.78,.46,.17),smoothstep(.45,.62,n0.g*.5+n2.r*.5)*.5); vec3 bronze=mix(vec3(.46,.27,.13),vec3(.58,.35,.17),n2.g);
      vec3 c=mix(gold,bronze,bare*.62); c=mix(c,vec3(1.,.80,.46),wear*.55*(1.-bare*.6)); c=mix(c,vec3(.36,.155,.060),rust*.55); c=mix(c,vec3(.135,.165,.115),green*.45*(1.-wear)); c=mix(c,vec3(.030,.021,.013),dirt*.94); c*=.86+.26*n3; gDirt=clamp(dirt+rust*.30+green*.40*(1.-wear),0.,1.);
      if(uMud>.001){ float t=n0.r*.34+n1.g*.34+n2.r*.14+(1.-gA)*.42-c1*.16; gMud=smoothstep(-.03,.05,t-(.95-uMud*1.02)); c=mix(c,mix(vec3(.095,.070,.049),vec3(.190,.143,.102),n2.g*.6+n1.r*.4),gMud); }
      diffuseColor.rgb=c; }`,
    rough: `${back('roughnessFactor=.42;')}{ float f=texture2D(uN,vO.xy*.11+vO.z*.07).r; roughnessFactor=mix(.26+.22*f,.86,gDirt); roughnessFactor=mix(roughnessFactor,.21,gEdge*.6*(1.-gDirt)); roughnessFactor=mix(roughnessFactor,.30+.25*f,gMud); }`,
    bump: `${back('normal=normalize((viewMatrix*vec4(cN,0.)).xyz);')}{ vec3 p=vO, a=vec3(0.); float s1=.085, s2=.62, k2=.8*(1.-smoothstep(.03,.14,gPx)), k1=1.-smoothstep(.25,.9,gPx); if(k1>0.){ vec2 t=(texture2D(uNN,p.zy*s1).xy-.5)*k1; a+=vec3(0.,t.y,t.x)*triW.x; t=(texture2D(uNN,p.xz*s1).xy-.5)*k1; a+=vec3(t.x,0.,t.y)*triW.y; t=(texture2D(uNN,p.xy*s1).xy-.5)*k1; a+=vec3(t,0.)*triW.z; } if(k2>0.){ vec2 t=(texture2D(uNN,p.zy*s2).xy-.5)*k2; a+=vec3(0.,t.y,t.x)*triW.x; t=(texture2D(uNN,p.xz*s2).xy-.5)*k2; a+=vec3(t.x,0.,t.y)*triW.y; t=(texture2D(uNN,p.xy*s2).xy-.5)*k2; a+=vec3(t,0.)*triW.z; }
      normal=normalize(normal+(viewMatrix*vec4(a,0.)).xyz*(.13+.22*gDirt+.5*gMud)); vec3 dpx=dFdx(-vViewPosition)*1000., dpy=dFdy(-vViewPosition)*1000.; vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float dt=dot(dpx,r1); vec2 g=clamp(gDh*(1.-gMud),-gPx*1.4,gPx*1.4); normal=normalize(abs(dt)*normal-sign(dt)*(g.x*r1+g.y*r2)); }`,
    emit: `if(uGlowK>.001&&abs(vId+uPart*256.-uPick)<.5${cut ? '&&gl_FrontFacing' : ''}){ float f=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.2); totalEmissiveRadiance+=vec3(1.,.62,.22)*(f*1.0+.030)*uGlowK; }`,
    occ: `{ float o=gA*mix(1.,.55,gDirt); reflectedLight.indirectDiffuse*=o; reflectedLight.indirectSpecular*=mix(o,1.,.10); reflectedLight.directSpecular*=mix(.25,1.,smoothstep(.0,.75,gA)); reflectedLight.directDiffuse*=mix(.45,1.,gA); }`,
    edit: f => { f = f.replace('#include <metalnessmap_fragment>', `float metalnessFactor=metalness; ${back('metalnessFactor=.55;')}{ metalnessFactor=(1.-gDirt*.80)*(1.-gMud); }`);
      f = f.replace('#include <tonemapping_fragment>', 'vec3 fc=gl_FragColor.rgb; gl_FragColor.rgb=fc.r>=0.&&fc.g>=0.&&fc.b>=0.?min(fc,vec3(3.4)):vec3(.02);\n#include <tonemapping_fragment>'); if (cut) f = f.replace('#include <clipping_planes_fragment>', CUT.discard).replace('#include <logdepthbuf_fragment>', '').replace(/}\s*$/, `gl_FragDepth=gl_FragCoord.z; if(!gl_FrontFacing){ vec3 rd=normalize(vW-cameraPosition); vec4 q=projMat*viewMatrix*vec4(vW-rd*min(.0024,max(dot(vW-cP,rd),0.)),1.); gl_FragDepth=q.z/q.w*.5+.5; } }`).replace('void main() {', 'uniform mat4 projMat;\nvoid main() {'); return f; } });
  const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { s.uniforms.projMat = PROJ; old(s, r); Object.assign(s.uniforms, own); }; m.customProgramCacheKey = () => part + cut + (eng ? 'e' : ''); return m;
}
export const PROJ = { value: new THREE.Matrix4() };
// 그림자도 잘린 모양대로 진다
export function cutDepth(own) { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uCut: U.uCut, uCutY: U.uCutY }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uCut,uCutY;').replace('#include <clipping_planes_fragment>', CUT.discard); }; m.customProgramCacheKey = () => 'cutdepth'; return m; }
