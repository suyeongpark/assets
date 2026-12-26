import * as THREE from 'three';
import { U, patch } from './look.js';
import { relief } from '../../../../shared/shader.js';
import { FIELD, field, TIP, TIPL, EPS, HOLE } from './shape.js';
// 청동과 은입사. 눈금과 글자는 그림이 아니라 화소마다 계산하므로 확대해도 흐려지지 않는다.
//   반구 안(uR으로 나눈 자리 p)의 햇빛은 셰이더가 직접 따진다: 가장자리에 가리는지, 영침에 가리는지. 해는 점이 아니라 지름 0.53도의 원반이라 멀리 드리운 그림자일수록 가장자리가 번진다

const F = field(), H = new Uint16Array(F.length); for (let i = 0; i < F.length; i++) H[i] = THREE.DataUtils.toHalfFloat(F[i]);
const uF = { value: Object.assign(new THREE.DataTexture(H, FIELD.w, FIELD.h, THREE.RGFormat, THREE.HalfFloatType), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true }) };
export const SOL = [0, 1, 2, 3, 4, 5, 6].map(k => Math.asin(Math.sin(EPS * Math.PI / 180) * Math.sin(k * Math.PI / 12)));

// 영침까지의 거리(shape.js의 inGnomon과 같은 식). ax: 끝에서 뿌리 쪽, up: 자오면 안의 위쪽
const GNO = `uniform sampler2D uF; uniform vec2 uPhi; uniform float uPin,uSR;
float gno(vec3 q){ float d=dot(q,vec3(0.,-uPhi.x,uPhi.y)), a=abs(dot(q,vec3(0.,uPhi.y,uPhi.x))), b=abs(q.x), m=max(a,b), z=min(a,b), D=clamp(d,.002,${(FIELD.d - .003).toFixed(3)}), M=min(m,${(FIELD.m - .003).toFixed(3)}); vec2 f=texture2D(uF,vec2(D/${FIELD.d.toFixed(2)},M/${FIELD.m.toFixed(2)})).rg; vec2 w=vec2(f.x,z-f.y); float r=min(max(w.x,w.y),0.)+length(max(w,0.)), o=length(vec2(d-D,m-M)); if(o>0.) r=length(vec2(max(r,0.),o));
  if(d<${TIPL.toFixed(2)}) r=min(r,(a+b-${TIP.toFixed(2)}*d)*.68); if(d>.05) r=min(r,m-(.010+.017*smoothstep(.1,.8,d)+.022*smoothstep(.93,.985,d))); return r; }
// 해 쪽으로 광선을 보내 햇빛이 닿는 정도(0~1)를 구한다
float sunHit(vec3 p, vec3 s){ if(s.y<.0001) return 0.; float SR=uSR; float t=max(-p.y,0.)/s.y, v=1.; if(p.y<-1e-4){ vec2 e=p.xz+s.xz*t; float l=length(e); v=smoothstep(-1.,1.,(1.-l)*max(abs(dot(normalize(vec3(e.x+1e-6,0.,e.y)),p)),.04)/(t*SR+1e-4)); if(v<=0.||uPin<.5) return v;
    vec3 X=vec3(0.,-uPhi.x,uPhi.y); float xs=dot(X,s), xp=dot(X,p), ps=dot(p,s), q=clamp((xp-xs*ps)/max(1.-xs*xs,1e-3),0.,1.), k=max(q*xs-ps,0.); q=clamp(xp+k*xs,0.,1.); if(length(p+s*k-X*q)>.06+.36*q) return v; float m=1., u=.004; for(int i=0;i<48;i++){ if(u>t+.02) break; vec3 g=p+s*u; float h=gno(g); m=min(m,h/(u*SR)); if(m<-1.) break; u+=max(h*.92,min(.0036,.0002+.02*length(g))); } v*=smoothstep(-1.,1.,m); } return v; }
`;
// 청동의 바탕빛, 거칠기, 녹. p: 해시계 안의 자리[m], cv: 닳은 모서리 +, 구석 -
const BRONZE = `uniform vec3 uDark,uWarm; uniform vec4 uAge; vec3 mC; vec4 mA,mB; float mR,mM,mH;
void bronze(vec3 p, vec3 n, float cv, float ao, float px){ vec4 a=tn(p*3.7+.13,n), a2=tn(p.yzx*8.3+.4,n.yzx), b=tn(p*23.,n), c=vec4(.5); float fin=smoothstep(.00045,.00008,px); if(fin>0.) c=mix(vec4(.5),tn(p*117.,n),min(1.,fin*3.)); mA=a2; mB=b; float  bl=(a.r+a2.g)*.5-.5, wear=clamp(max(cv,0.)*uAge.y+bl*1.1+(b.g-.5)*.35+uAge.x,0.,1.);
  mC=mix(uDark,uWarm,wear)*(.86+.28*b.g); mC=mix(mC,mC*vec3(1.10,.84,.70),smoothstep(.45,.70,(a.a+a2.b)*.5)*.5); mR=uAge.w+(b.b-.5)*.14+bl*.12+(c.r-.5)*.12*fin-wear*.05; mM=1.;
  float pit=smoothstep(.55,.80,c.a*.55+b.a*.45)*fin; mC=mix(mC,uDark*.6,pit*.4); mR+=pit*.18;
  float gr=smoothstep(.42,.95,-cv*.95+(a.b-.5)*1.1+(b.r-.5)*.7+(1.-ao)*.30+uAge.z); mC=mix(mC,mix(vec3(.075,.12,.095),vec3(.18,.27,.22),c.g),gr*.6); mM-=gr*.75; mR=mix(mR,.82,gr*.8);
  float dust=smoothstep(.2,.9,n.y)*(1.-ao)*.5+smoothstep(.2,.9,-cv)*.25; mC=mix(mC,vec3(.20,.17,.13),dust*.5); mM-=dust*.4; mR+=dust*.25; mR=clamp(mR,.14,.95); mH=((c.b-.5)*.000022-pit*.00004*c.r)*fin+(b.r-.5)*.00005; }
`;
const VARY = { vpars: 'attribute vec2 aC; varying vec2 vC;', vert: 'vC=aC;' }, SHARE = 'varying vec2 vC; uniform vec3 uO; ';
const LIM = 'vec2 dh=clamp(dg,-.9,.9)*smoothstep(.0009,.0001,length(fwidth(vW)));';
export const TONES = { 작은: { dark: [.140, .090, .060], warm: [.37, .215, .125], age: [.16, .55, -.02, .36] }, 큰: { dark: [.088, .072, .052], warm: [.32, .225, .125], age: [.05, .50, .02, .30] }, 처음: { dark: [.30, .19, .10], warm: [.58, .37, .17], age: [.34, .45, -.30, .32] }, 휴대용: { dark: [.09, .075, .06], warm: [.42, .30, .17], age: [.1, .5, -.1, .32] } };
const tone = t => ({ uDark: { value: new THREE.Vector3(...t.dark) }, uWarm: { value: new THREE.Vector3(...t.warm) }, uAge: { value: new THREE.Vector4(...t.age) } });
const add = (m, u, name) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { f.call(m, s, r); Object.assign(s.uniforms, u); }; m.customProgramCacheKey = () => name + k.call(m); m.userData.u = u; return m; };

// 다리, 받침, 영침, 바깥 면. lathe: 물레로 깎은 자국
export const body = (t, O, lathe) => add(patch(new THREE.MeshStandardMaterial({ roughness: .4, metalness: 1 }), { ...VARY, pars: SHARE + BRONZE,
  albedo: `{ vec3 bp=vW-uO; bronze(bp,vN0,vC.x,vC.y,length(fwidth(vW))); ${lathe ? 'float tk=texture2D(uN,vec2(atan(bp.x,bp.z)*1.3,bp.y*95.)).r; mR+=(tk-.5)*.16; mC*=.92+.16*tk;' : ''} diffuseColor.rgb=mC; }`, rough: 'roughnessFactor=mR;', bump: relief(`hg=mH;${lathe ? ' hg+=texture2D(uN,vec2(atan(vW.x-uO.x,vW.z-uO.z)*1.3,(vW.y-uO.y)*95.)).r*.000025;' : ''}`, LIM), occ: 'reflectedLight.indirectDiffuse*=vC.y; reflectedLight.indirectSpecular*=mix(vC.y,1.,.5);',
  edit: f => f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(mM,0.,1.);') }), { ...tone(t), uO: { value: O } }, 'body' + (lathe ? 1 : 0));

// 눈금 면(반구 안쪽과 지평환 윗면)의 셰이더. 자리에 따라 은입사까지의 거리 li[m]를 구한다
//   uLay: 글자 번호 표. 줄 0 방위 24, 1~2 동쪽 절기, 3~4 서쪽 절기, 5 남쪽 명문, 6 북쪽 명문, 7 시진
const INLAY = `uniform sampler2D uAtlas,uZoo; uniform highp sampler2D uLay; uniform vec4 uGrid,uRing,uRow,uIns; uniform vec3 uName; uniform float uR,uRo,uSol[7],uKe,uRiv,uLw; const float RD=.017453292519943295;
float glyph(int id, vec2 q){ if(id<1||max(abs(q.x),abs(q.y))>.499) return -1.; id--; vec2 c=vec2(float(id%int(uGrid.x)),float(id/int(uGrid.x)))+.5+q*(1.-1./uGrid.z); return (texture2D(uAtlas,c/uGrid.xy).r-.5)*2.*uGrid.w; }
int lay(int x, int y){ return int(texelFetch(uLay,ivec2(x,y),0).r*255.+.5); }
float ringInlay(vec3 p){ float r=length(p.xz), az=atan(p.x,-p.z)/RD; if(az<0.) az+=360.; float w=uRo-uR, f=(r-uR)/w, li=-1., lw=.00017*uRing.w, a;
  li=max(li,lw-abs(f-uRing.x)*w); if(uRing.y>0.) li=max(li,lw-abs(f-uRing.y)*w);
  a=az/15.; float k=floor(a+.5); if(f>uRing.x){ li=max(li,lw-abs(fract(a)-.5)*15.*RD*r); float s=uRing.z*w; li=max(li,glyph(lay(int(mod(k,24.)),0),vec2(-(a-k)*15.*RD*r,(f-(uRing.x+1.)*.5)*w)/s)*s); }
  else { for(int e=0;e<2;e++){ float d=e==0?az-90.:270.-az, q=floor(d/uRow.w+.5); if(abs(q)<6.5){ float s=uRow.z*w; for(int j=0;j<2;j++) li=max(li,glyph(lay(int(q)+6,1+e*2+j),vec2((e==0?-1.:1.)*(d-q*uRow.w)*RD*r,(f-(j==0?uRow.x:uRow.y))*w)/s)*s); }
      if(abs(d)<34.&&f<(uRing.y>0.?uRing.y:.055)) for(int j=0;j<7;j++) li=max(li,lw-abs(abs(d)-asin(clamp(sin(uSol[j])/uPhi.y,-1.,1.))/RD)*RD*r); }
    for(int e=0;e<2;e++){ float n=e==0?uIns.x:uIns.y, st=e==0?uIns.z:uIns.w; if(n<.5) continue; float d=e==0?180.-az:(az>180.?360.-az:-az), q=d/st+(n-1.)*.5, i=floor(q+.5); if(i<0.||i>=n) continue; float s=(e==0?.34:.30)*w*(uRing.w>1.1?1.35:1.); li=max(li,glyph(lay(int(i),5+e),vec2((q-i)*st*RD*r,(f-.36)*w)/s)*s); } }
  return li; }
float bowlInlay(vec3 p, out float in0){ vec3 s=-normalize(p); float sd=s.y*uPhi.x-s.z*uPhi.y, c=s.y*uPhi.y+s.z*uPhi.x, H=atan(-s.x,c)/RD, de=asin(clamp(sd,-1.,1.)), cd=cos(de), li=-1., lw=uName.z*uLw, e=uSol[6]; in0=0.;
  for(int j=0;j<7;j++) li=max(li,lw-abs(abs(de)-uSol[j])*uR);
  float m=H*4., g, z=max(abs(de)-e,0.)*uR; if(uKe<97.) g=abs(m-floor(m/15.+.5)*15.); else { float f=mod(m,60.); g=min(min(f,abs(f-14.4)),min(min(abs(f-28.8),abs(f-43.2)),min(abs(f-57.6),60.-f))); } li=max(li,min(lw-g*.25*RD*cd*uR,lw-z));
  float k=floor(H/30.+.5), hd=abs(H-k*30.)*RD*cd*uR; vec2 q=vec2(-(H-k*30.)*RD*cd,de-uName.x*RD)*uR/(uName.y*uR); int id=abs(k)<4.5?lay(int(k)+4,7):0;
  if(id>0){ float z0=max(e-de,0.)*uR; if(abs(de/RD-uName.x)*RD>uName.y*.60&&de<1.30) li=max(li,min(lw-hd,lw-z0)); float sz=uName.y*uR; if(uZooOn>.5){ vec2 u=vec2(q.x,-q.y); if(max(abs(u.x),abs(u.y))<.5){ float n=float(id-1); li=max(li,(texture2D(uZoo,(vec2(mod(n,3.),floor(n/3.))+u+.5)/3.).r-.5)*.2*sz); } } else li=max(li,glyph(id,vec2(q.x,-q.y))*sz); }
  return li; }
`;
// 반구 안의 비침: 되비친 빛이 가장자리 위로 빠져나가면 하늘, 아니면 다시 청동에 부딪힌다. 영침이 막는 것도 어림한다
const MIRROR = `vec3 envAt(vec3 d, float r){ return textureLod(envMap,envMapRotation*d,roughnessToMip(r)).rgb*envMapIntensity; }
vec3 bowlSpec(vec3 p, vec3 n, vec3 v, float ro, vec3 tint, float lit){ vec3 r=normalize(mix(reflect(-v,n),n,ro*ro*ro*ro)), c=vec3(0.), th=vec3(1.); float g=1.;
  if(uPin>.5){ float t=.015; for(int i=0;i<8;i++){ vec3 q=p+r*t; if(q.y>.02||t>2.||g<0.) break; float h=gno(q); g=min(g,h/(t*(ro*.55+.02)+.004)); t+=max(h,.035); } g=smoothstep(-.7,.9,g); }
  for(int k=0;k<3;k++){ float L=max(-2.*dot(p,r),0.); vec3 q=p+r*L; float f=ro*L*.62+.012, w=smoothstep(-f,f,q.y); c+=th*w*envAt(r,ro); th*=(1.-w)*tint; c+=th*uSunC*uPow*lit*max(dot(-q,uSun),0.)*smoothstep(-.05,.05,(q-2.*dot(q,uSun)*uSun).y)*.05; r=reflect(r,q); p=q; ro=min(ro+.13,1.); } return mix(vec3(.02)*envAt(vec3(0.,1.,0.),1.),c,g); }
`;
export const uSR = { value: .00465 };                                                             // 해의 겉보기 반지름[라디안]
export const face = (d, t, O, tx, pin) => {
  const ph = d.phi * Math.PI / 180, big = d.R > .11, N = d.north?.length || 0, M = d.south?.length || 0;
  const u = { ...tone(t), uO: { value: O }, uF, uPin: pin, uSR, uLw: { value: d.lw || 1 }, uPhi: { value: new THREE.Vector2(Math.sin(ph), Math.cos(ph)) }, uAtlas: tx.uAtlas, uZoo: tx.uZoo, uLay: { value: tx.layout(d) }, uGrid: tx.uGrid, uSol: { value: SOL }, uR: { value: d.R }, uRo: { value: d.Ro }, uKe: { value: d.ke }, uZooOn: { value: d.zoo ? 1 : 0 }, uRiv: { value: d.cr ? d.leg : -1 },
    uRing: { value: new THREE.Vector4(...(big ? [.66, .072, .235, 1.35] : [.765, 0, .20, 1])) }, uRow: { value: new THREE.Vector4(...(big ? [.225, .475, .205, 5.0] : [.20, .52, .255, 5.0])) }, uIns: { value: new THREE.Vector4(M, N, big ? 7.6 : 17, 9.4) }, uName: { value: new THREE.Vector3(d.nd, d.zoo ? .29 : big ? .088 : .080, big ? .00019 : .00015) } };
  return add(patch(new THREE.MeshStandardMaterial({ roughness: .4, metalness: 1 }), { ...VARY, pars: SHARE + BRONZE + GNO + 'uniform float uZooOn; ' + INLAY + 'float sunV,inl,isB,gAo; vec3 dp;',
    albedo: `{ dp=vW-uO; float px=length(fwidth(vW))*.7, li; isB=step(dp.y,-.00055); vec3 nn=isB>.5?-normalize(dp):vN0; bronze(dp,nn,vC.x,1.,px); if(isB>.5){ float a; li=bowlInlay(dp,a); float tk=texture2D(uN,vec2(dp.x*3.,dp.z*3.)).g; mR+=(tk-.5)*.10-.03; } else { li=dp.y>-.0003?ringInlay(dp):-1.; if(uRiv>=0.){ float az=atan(dp.x,dp.z)-uRiv*RD, k=floor(az/1.5707963+.5)*1.5707963+uRiv*RD, w=uRo-uR; float q=length(dp.xz-vec2(sin(k),cos(k))*(uR+w*.62)), rr=w*.105; float ed=smoothstep(.00022,.00006,abs(q-rr)); mC*=1.-.6*ed; mR+=ed*.25; mC=mix(mC,mC*vec3(1.05,1.0,.92)+.012,step(q,rr)); mH-=ed*.00006; } }
      vec4 e=mB, g=mA; float w=max(px,.00001), hw=li, th=uName.z*uLw; float cvr=cov(hw,w)*min(1.,2.4*th/w+.15); float gone=smoothstep(.62,.72,e.r*.6+g.g*.4); inl=cvr*(1.-(uZooOn>.5?.3:.72)*gone);
      vec3 sv=mix(vec3(.86,.84,.78),vec3(.50,.49,.44),smoothstep(.40,.80,g.b)*.8); sv=mix(sv,vec3(.30,.40,.36),smoothstep(.64,.78,g.r)*.45); float rim=smoothstep(-.00016,-.00003,li)*(1.-cvr)*smoothstep(.0003,.00008,px); mC=mix(mC,mC*.45,rim*.8); mR=mix(mR,.40+.22*g.b,inl); mM=mix(mM,.93,inl); mC=mix(mC,sv,inl); mH=mix(mH,e.g*.00001,inl)+(smoothstep(-.00009,.00003,li)*.000022-rim*.000018)*(1.-gone);
      diffuseColor.rgb=mC; vec3 q=dp/uR; sunV=isB>.5?sunHit(normalize(q),uSun):1.; gAo=isB>.5&&uPin>.5?smoothstep(-.005,.075,gno(q)):1.; }`,
    rough: 'roughnessFactor=mR;', bump: relief('hg=mH;', LIM).replace('normal=normalize(', 'if(isB>.5) normal=normalize((viewMatrix*vec4(-normalize(dp),0.)).xyz); normal=normalize(').replace('{ float hg', '{ float hg'), occ: 'reflectedLight.indirectDiffuse*=mix(.35,1.,gAo); reflectedLight.indirectSpecular*=mix(.25,1.,gAo);',
    edit: f => f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(mM,0.,1.);').replace('#include <envmap_physical_pars_fragment>', () => '#include <envmap_physical_pars_fragment>\n' + MIRROR)
      .replace('#include <lights_fragment_begin>', () => THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=sunV;'))
      .replace('#include <lights_fragment_maps>', () => THREE.ShaderChunk.lights_fragment_maps.replace('vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'vec3 iblRadiance = isB>.5 ? bowlSpec(normalize(dp),normalize((vec4(geometryNormal,0.)*viewMatrix).xyz),normalize(cameraPosition-vW),material.roughness,uWarm*1.15,1.) : getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );').replace('irradiance += getIBLIrradiance( geometryNormal );', 'irradiance += isB>.5 ? .55*getIBLIrradiance((viewMatrix*vec4(0.,1.,0.,0.)).xyz)+uSunC*uPow*max(uSun.y,0.)*.12 : getIBLIrradiance( geometryNormal );')) }), u, 'face');
};
export { GNO, INLAY, BRONZE, SHARE, VARY, LIM, add, tone, uF, MIRROR };
