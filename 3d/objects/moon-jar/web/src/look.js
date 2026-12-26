import * as THREE from 'three';
// 방과 물건의 재질. 부위마다 번호(aK)를 주고 재질 하나로 그린다. 빛은 셋이다:
//   key(그림자가 지는 빛 하나: 해, 달, 등잔, 전시실 조명), 창(넓은 면의 빛), 둘레에서 되비친 빛
{ const c = THREE.ShaderChunk, a = c.shadowmap_pars_fragment; c.shadowmap_pars_fragment = a.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/, 'shadow = 0.; for ( int k = 0; k < 10; k ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( k, 10, phi ) * radius, shadowCoord.z ) ); shadow *= .1;'); if (c.shadowmap_pars_fragment === a) console.warn('그늘 코드를 바꾸지 못했다'); }
const v3 = (...a) => ({ value: new THREE.Vector3(...a) }), f1 = (v = 0) => ({ value: v });
export const WIN = { x: 1.5, y0: -.30, y1: .95, z0: -.02, z1: 1.08 };                         // 창이 난 자리(동쪽 벽)
export const U = { uT: f1(), uKey: v3(1, 0, 0), uGobo: f1(), uOpen: f1(), uWin: v3(), uSunP: v3(), uSh: f1(), uAmbU: v3(), uAmbD: v3(), uLampP: v3(), uLampC: v3(), uAim: v3(0, 0, -1), uCone: { value: new THREE.Vector2(.4, .6) }, uJar: { value: new THREE.Vector4(0, .22, 0, .2) }, uBncP: v3(), uBncC: v3(), uB0: v3(-9, -9, -9), uB1: v3(9, 9, 9), uFire: f1() };
export const noise = /* glsl */`
float h13(vec3 p){ uvec3 q=uvec3(ivec3(floor(p)))*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n)*(1./4294967295.); }
float vn(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ return vn(p)*.53+vn(p*2.03+7.)*.27+vn(p*4.1+19.)*.20; }
// 창밖 대나무 잎의 그늘. w: 번진 정도
float leaves(vec2 q,float w,float t){ float s=0.; for(int l=0;l<3;l++){ float k=float(l), c=.17-.02*k; vec2 p=q*mat2(.96,.28,-.28,.96)/c+k*vec2(3.7,8.1)+vec2(sin(t*.7+q.y*2.+k),cos(t*.5+q.x*2.))*.045; vec2 i=floor(p); for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++){ vec2 j=i+vec2(a,b); float r=h13(vec3(j,k+3.)); if(r>.62) continue; vec2 o=j+.5+(vec2(h13(vec3(j,k+11.)),h13(vec3(j,k+17.)))-.5)*.7; float g=-1.15+(h13(vec3(j,k+23.))-.5)*1.5+sin(t*.9+r*20.)*.05; vec2 d=(p-o)*mat2(cos(g),sin(g),-sin(g),cos(g))*c; float L=.085+.05*r, u=clamp(d.x/L*.5+.5,0.,1.), h=.0105*sqrt(u)*(1.-u)*2.6; float dd=max(abs(d.y)-h,abs(d.x)-L); s=max(s,smoothstep(w,-w,dd)); } } return s; }
`;
export const light = /* glsl */`
uniform vec3 uKey,uWin,uSunP,uAmbU,uAmbD,uLampP,uLampC,uAim,uBncP,uBncC,uB0,uB1; uniform vec2 uCone; uniform vec4 uJar; uniform float uT,uGobo,uOpen,uSh,uFire;
const vec2 WY=vec2(${WIN.y0},${WIN.y1}), WZ=vec2(${WIN.z0},${WIN.z1}); const float WX=${WIN.x.toFixed(2)};
float slot(float v,vec2 r,float w){ return smoothstep(r.x-w,r.x+w,v)*smoothstep(r.y+w,r.y-w,v); }
// 열린 창으로 든 해와 달의 빛. 창에서 멀수록 가장자리가 번진다
float gobo(vec3 P){ if(uGobo<.5) return 1.; if(uKey.x<.02) return 0.; float t=(WX-P.x)/uKey.x; if(t<0.) return 1.; vec3 h=P+uKey*t; float w=.004+.0048*t, m=.5*(WZ.x+WZ.y), hw=.5*(WZ.y-WZ.x)*uOpen; if(hw<.01) return 0.; float a=slot(h.y,WY,w)*slot(h.z,vec2(m-hw,m+hw),w); if(a<=0.) return 0.; float tt=t+1.1; vec3 g=P+uKey*tt; return a*(1.-uSh*leaves(g.zy+vec2(.1,.05),.006+.0048*tt,uT)*smoothstep(-.25,.5,g.y+(g.z-.5)*.5)); }
// 네모난 면에서 받는 빛의 몫
vec3 eg(vec3 a,vec3 b){ float c=clamp(dot(a,b),-.9999,.9999); vec3 x=cross(a,b); return x*(acos(c)/max(length(x),1e-5)); }
float winForm(vec3 P,vec3 N){ if(P.x>WX-.002) return 0.; vec3 a=normalize(vec3(WX,WY.x,WZ.x)-P), b=normalize(vec3(WX,WY.y,WZ.x)-P), c=normalize(vec3(WX,WY.y,WZ.y)-P), d=normalize(vec3(WX,WY.x,WZ.y)-P); vec3 F=(eg(a,b)+eg(b,c)+eg(c,d)+eg(d,a))/6.28318; float l=length(F), z=dot(F,N); if(dot(F,vec3(1.,0.,0.))<0.) z=-z; return max((l*l+z)/(l+1.),0.); }
float ballOcc(vec3 P,vec3 Q,float al){ vec3 L=Q-P, C=uJar.xyz-P; float dl=length(L), dc=length(C); if(dc>dl||dc<uJar.w) return 1.; float as=asin(min(.99,uJar.w/dc)), th=acos(clamp(dot(L/dl,C/dc),-1.,1.)), k=min(1.,(as*as)/(al*al)); return 1.-k*smoothstep(al+as,abs(al-as),th); }
float ballAO(vec3 P,vec3 N){ vec3 C=uJar.xyz-P; float d=length(C); return d<uJar.w?1.:1.-.9*clamp(dot(N,C)/d,0.,1.)*uJar.w*uJar.w/(d*d); }
// 창호지. q: 창 위의 자리(z, y). 살은 종이 바깥에 있어 그늘로 비친다
float ribs(vec2 q,float w){ vec2 c=vec2(abs(q.x-.5*(WZ.x+WZ.y)),q.y); float hw=.5*(WZ.y-WZ.x), x=(c.x-.045)/(hw-.09), y=(c.y-WY.x-.045)/(WY.y-WY.x-.09); if(x<0.||x>1.||y<0.||y>1.) return 0.; float u=abs(fract(x*8.)-.5)/8.*(hw-.09), s=smoothstep(.0050+w,.0050-w,u<.0?0.:(.5/8.*(hw-.09)-u)); float by=(c.y-WY.x-.045)/.038, k=floor(by+.5), n=(WY.y-WY.x-.09)/.038; float on=step(.5,k)*step(k,5.5)+step(n*.5-4.5,k)*step(k,n*.5+3.5)+step(n-5.5,k)*step(k,n-.6); s=max(s,on*smoothstep(.0050+w,.0050-w,abs(by-k)*.038)); return s; }
vec3 paper(vec2 q){ float f=vn(vec3(q*vec2(26.,190.)+vn(vec3(q*30.,1.))*9.,2.))*.5+vn(vec3(q*vec2(210.,30.)+vn(vec3(q*24.,5.))*11.,4.))*.5, c=fb(vec3(q*6.,9.)); vec3 L=uWin*(.92+.16*c)*(.93+.14*f); vec3 S=uSunP*(1.-.72*leaves(q+vec2(.3,.0),.012,uT)*smoothstep(-.3,.6,q.y+(q.x-.5)*.5)); return (L+S)*(1.-.62*ribs(q,.0028)); }
vec3 winGlow(vec3 P,vec3 R,float b){ if(R.x<.01) return vec3(0.); float t=(WX-P.x)/R.x; vec3 h=P+R*t; float w=.004+b*t, a=slot(h.y,WY,w)*slot(h.z,WZ,w); return a<=0.?vec3(0.):(uWin+uSunP*.7)*a*(1.-.5*(1.-uOpen)*ribs(h.zy,.004+w*.6)*clamp(1.2-w*22.,0.,1.)); }
`;
// 번호: 0 기둥과 창틀(묵은 소나무) 1 반닫이(느티나무) 2 무쇠 장석 3 벽의 한지 4 책 표지 5 책장 6 놋쇠 7 흰 사기 8 옻칠 9 창호지 10 장판 11 전시실 벽 12 전시실 받침 13 흙바닥 14 물레 15 가마의 벽돌 16 모래 17 등잔 기름 18 방석
export function stuff(opt = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: .8, ...opt }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG; attribute float aK; varying vec4 vG; varying float vK; varying vec3 vWP, vWN;').replace('#include <project_vertex>', '#include <project_vertex>\n vG=aG; vK=aK; vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vG; varying float vK; varying vec3 vWP, vWN; ${noise}${light}
float K; bool is(float k){ return abs(K-k)<.5; }
// 나뭇결. p.x가 결을 따라가는 쪽. 높이를 함께 돌려준다
vec2 grain(vec3 p,float s,float wild){ vec3 q=vec3(p.x*.9,p.y*5.,p.z*5.)+s*13.; float w=vn(q*vec3(1.,.8,.8))*2.6*wild+vn(q*vec3(2.6,2.,2.))*.7*wild; float r=(p.y*1.+p.z*.6)*58.+w*4.6, a=fract(r); float ring=smoothstep(0.,.8,a)*smoothstep(1.,.80,a)*(.35+.65*vn(vec3(q.x*.6,floor(r)*3.7,s))), fine=vn(vec3(p.x*14.,p.y*420.,p.z*420.)+s*5.)*.6+vn(vec3(p.x*5.,p.y*150.,p.z*150.)+s)*.4; return vec2(ring,fine); }
float hB; float rF, mF; vec3 eF;
vec3 shadeOf(){ vec3 P=vWP; vec3 g=vG.xyz; float s=vG.w; hB=0.; rF=.8; mF=0.; eF=vec3(0.); vec3 c=vec3(.5);
  if(is(0.)){ vec2 w=grain(g,s,.55); c=mix(vec3(.175,.112,.068),vec3(.100,.060,.036),w.x*.75)*(.78+.44*w.y); c*=.8+.4*vn(vec3(g*2.)+s); rF=.58+.2*w.y; hB=-w.x*.00022+w.y*.00012; }
  else if(is(1.)){ vec2 w=grain(g*vec3(1.,.62,.62),s,1.5); float b=vn(vec3(g.x*1.6,g.y*3.,s)); c=mix(vec3(.200,.105,.055),vec3(.090,.043,.023),w.x*.62)*(.70+.6*w.y)*(.74+.52*b); rF=.34+.16*w.y+.10*w.x; hB=-w.x*.00012+w.y*.00005; }
  else if(is(2.)){ float n=fb(P*70.), r=smoothstep(.55,.8,fb(P*24.+4.)); c=mix(vec3(.036,.034,.034),vec3(.085,.045,.026),r*.7)*(.7+.6*n); rF=.42+.3*r+.12*n; mF=.55*(1.-r); hB=n*.00025; }
  else if(is(3.)){ vec2 q=abs(vWN.x)>.5?P.zy:abs(vWN.y)>.5?P.xz:P.xy; float f=vn(vec3(q*vec2(40.,230.)+vn(vec3(q*30.,1.))*8.,2.))*.5+vn(vec3(q*vec2(230.,40.)+vn(vec3(q*26.,3.))*8.,7.))*.5; vec2 t=q/vec2(.62,.92)+vec2(.13,.21), e=abs(fract(t)-.5); float j=smoothstep(.4985-.010,.4985,max(e.x*1.,e.y)); vec2 id=floor(t+.0); c=vec3(.600,.560,.488)*(.955+.05*h13(vec3(id,3.)))*(.965+.07*f)*(.93+.12*fb(vec3(q*1.7,4.)))-j*.022; rF=.93; hB=f*.00010+j*.0002; }
  else if(is(4.)){ float b=vn(vec3(g.xz*260.,1.))*.5+vn(vec3(g.xz*vec2(700.,120.),4.))*.5; c=(s<.5?vec3(.040,.066,.118):s<1.5?vec3(.47,.36,.20):vec3(.34,.24,.13))*(.72+.5*b); rF=.82; hB=b*.0001; }
  else if(is(5.)){ float l=vn(vec3(g.y*2600.,g.x*4.+g.z*4.,s)); c=vec3(.60,.52,.38)*(.62+.5*l); rF=.95; hB=l*.0001; }
  else if(is(6.)){ float n=fb(P*60.); c=mix(vec3(.46,.29,.10),vec3(.17,.10,.04),smoothstep(.45,.75,n)); mF=.92; rF=.34+.3*n; }
  else if(is(7.)){ c=vec3(.70,.69,.64); rF=.14; }
  else if(is(8.)){ float n=vn(P*vec3(9.,9.,9.)); c=vec3(.028,.013,.008)*(.8+.5*n); rF=.20+.12*n; }
  else if(is(9.)){ c=vec3(.52,.48,.41); rF=.95; vec2 q=vG.xy; eF=paper(q); }
  else if(is(10.)){ vec2 q=P.xz, t=q/vec2(.92,.78)+vec2(.37,.12), e=(.5-abs(fract(t)-.5))*vec2(.92,.78); float j=min(e.x,e.y), id=h13(vec3(floor(t),5.)); float f=fb(vec3(q*vec2(3.,3.),2.)), k=vn(vec3(q*vec2(60.,220.),4.)); c=vec3(.430,.300,.130)*(.80+.28*f)*(.95+.1*k)*(.94+.12*id); c*=1.-.24*smoothstep(.0045,.0,j)-.10*smoothstep(.03,.028,j)*step(.004,j); rF=.26+.18*f+.05*k; hB=smoothstep(.028,.030,j)*-.0002+f*.0005; }
  else if(is(11.)){ float f=fb(P*3.), k=vn(P*90.); c=vec3(.075,.077,.083)*(.85+.3*f)*(.94+.12*k); rF=.92; hB=k*.0001; vec2 q=(P.xy-vec2(-.25,.15))/vec2(1.5,1.0); eF=vec3(.030,.031,.034)*exp(-dot(q,q))*(.9+.2*f); }
  else if(is(12.)){ float f=fb(P*7.), k=vn(P*160.); c=vec3(.040,.039,.040)*(.8+.4*f)*(.85+.3*k); rF=.50+.16*k; hB=k*.00006; }
  else if(is(13.)){ bool wl=abs(vWN.y)<.5; float f=fb(P*3.), k=fb(P*34.), sr=wl?smoothstep(.70,.86,vn(vec3(P.x*16.+P.y*22.,P.y*210.-P.x*120.,3.)))*step(.5,vn(P*7.)):0.; c=(wl?mix(vec3(.300,.232,.160),vec3(.380,.305,.220),f):mix(vec3(.190,.142,.098),vec3(.265,.205,.148),f))*(.84+.30*k); c=mix(c,vec3(.46,.38,.24),sr*.45); c=mix(c,vec3(.50,.47,.42),wl?0.:smoothstep(.56,.80,fb(P*9.+3.))*.45*smoothstep(1.1,.35,length(P.xz))); rF=.96; hB=k*(wl?.0012:.0020)+sr*.0004; }
  else if(is(14.)){ float r=length(g.xz), a=vn(vec3(r*150.,2.,1.)); vec2 w=grain(g.xyz,s,.7); c=mix(vec3(.25,.165,.095),vec3(.13,.078,.042),w.x*.6)*(.75+.5*w.y); c=mix(c,vec3(.55,.52,.46),smoothstep(.42,.75,fb(P*13.)*.7+a*.3)*.62); rF=.72; hB=w.y*.0002; }
  else if(is(15.)){ vec2 q=vG.xy; float row=floor(q.y/.075), x=q.x/.21+mod(row,2.)*.5; vec2 e=min(fract(vec2(x,q.y/.075)),1.-fract(vec2(x,q.y/.075)))*vec2(.21,.075); float j=smoothstep(.004,.011,min(e.x,e.y)+(vn(P*60.)-.5)*.006), id=h13(vec3(floor(x),row,2.)), f=fb(P*18.); c=mix(vec3(.10,.075,.058),mix(vec3(.30,.165,.095),vec3(.36,.24,.15),id)*(.65+.6*f),j); rF=mix(.95,.55+.3*f,j); hB=j*.006+f*.002; float ht=clamp(uFire*(1.05-.30*(P.y+.1)+.22*(f-.5)),0.,1.); eF=mix(vec3(0.),vec3(1.05,.27,.035),ht*ht)*(.45+.55*j)*uFire; }
  else if(is(16.)){ float k=vn(P*700.), f=vn(P*260.); c=mix(vec3(.52,.44,.33),vec3(.78,.73,.62),k)*(.7+.4*f); rF=.95; hB=(k+f)*.0006; eF=vec3(.80,.18,.02)*uFire*uFire*.6; }
  else if(is(17.)){ c=vec3(.10,.055,.012); rF=.06; }
  else if(is(18.)){ float k=vn(vec3(g.xz*340.,1.)); c=vec3(.33,.29,.22)*(.7+.5*k); rF=.95; hB=k*.0004; }
  return c; }
vec3 bump(vec3 n,float h){ vec3 x=dFdx(-vViewPosition), y=dFdy(-vViewPosition), a=cross(y,n), b=cross(n,x); float d=dot(x,a); vec2 k=clamp(vec2(dFdx(h),dFdy(h)),-.004,.004); return normalize(abs(d)*n-sign(d)*(k.x*a+k.y*b)+1e-9*n); }`)
      .replace('#include <map_fragment>', 'K=floor(vK+.5); diffuseColor.rgb=shadeOf();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rF;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mF;').replace('#include <normal_fragment_maps>', 'if(length(vViewPosition)<6.) normal=bump(normal,hB);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=eF;')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color*=gobo(vWP);'))
      .replace('#include <aomap_fragment>', /* glsl */`{ vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz), Ng=normalize(vWN)*(gl_FrontFacing?1.:-1.), P=vWP; float ao=1.; vec3 a=smoothstep(.75,.6,abs(Ng)); vec3 e0=1.-.42*a*exp(-max(P-uB0,0.)/.15), e1=1.-.42*a*exp(-max(uB1-P,0.)/.15); ao=e0.x*e0.y*e0.z*e1.x*e1.y*e1.z;
      if(is(3.)||is(10.)||is(0.)){ vec3 q=abs(P-vec3(-.02,-.36,-.10))-vec3(.50,.36,.245); float d=length(max(q,0.)); if(is(0.)==false) ao*=1.-.62*exp(-d/.11); q=abs(P-vec3(-1.12,-.02,-.17))-vec3(.26,.70,.18); d=length(max(q,0.)); if(!is(0.)) ao*=1.-.40*exp(-d/.10); }
      ao*=ballAO(P,Ng); if(abs(P.y)<.012) ao*=1.-.92*exp(-max(length(P.xz-uJar.xz)-.076,0.)/.022)*step(uJar.y,.26);
      vec3 E=mix(uAmbD,uAmbU,N.y*.5+.5)*ao; float wf=winForm(P,N); if(wf>0.) E+=(uWin+uSunP*.75)*wf*ballOcc(P,vec3(WX,.5*(WY.x+WY.y),.5*(WZ.x+WZ.y)),.40);
      vec3 bl=uBncP-P; float bd=dot(bl,bl); E+=uBncC*max(dot(N,bl/sqrt(bd))*.75+.25,0.)/(bd+.35)*ao;
      if(uLampC.x>0.){ vec3 l=uLampP-P; float d=length(l); l/=d; float cn=dot(-l,uAim); E+=uLampC*max(dot(N,l),0.)/(d*d+.022)*(1.-smoothstep(uCone.x,uCone.y,cn)); }
      reflectedLight.indirectDiffuse+=E*material.diffuseContribution; vec3 V=normalize(cameraPosition-P), R=reflect(-V,N); float fr=pow(1.-clamp(dot(V,N),0.,1.),5.), g=(1.-rF); vec3 F0=mix(vec3(.04),diffuseColor.rgb,mF); F0+=(1.-F0)*fr*g; reflectedLight.indirectSpecular+=F0*(winGlow(P,R,rF*rF*.9+.012)*mix(1.,.45,rF)+mix(uAmbD,uAmbU,R.y*.5+.5)*ao*(.5+.5*g)); }`);
  }; m.customProgramCacheKey = () => 'stuff'; return m;
}
