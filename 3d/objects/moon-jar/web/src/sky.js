import * as THREE from 'three';
import { U, noise } from './look.js';
import src from './moon.webp?b64';
import { bytes } from '../../../../shared/stage.js';
// 하늘과 달, 먼 산. 달은 구로 셈해 해가 비추는 쪽만 밝다(uPh: 해가 있는 쪽, 보는 이가 +z). 겉면은 prepare_moon.py가 만든 앞면 그림
const v = (...a) => ({ value: new THREE.Vector3(...a) }), f = (x = 0) => ({ value: x }), tex = new THREE.Texture(); tex.colorSpace = THREE.NoColorSpace; tex.flipY = false; tex.anisotropy = 8; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
export const loadMoon = async () => { tex.image = await createImageBitmap(new Blob([bytes(src)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); tex.needsUpdate = true; };
export const SKY = { uHor: v(), uZen: v(), uMoon: v(1, .3, 0), uMR: f(.022), uPh: v(0, 0, 1), uStar: f(), uLand: v(), uMB: f(1), uT: U.uT, uMU: v(0, 1, 0), uSunD: v(1, .2, 0), uSunC: v(), uAir: v(), uGlow: v(), uGain: f(1), uFace: { value: tex } };
export const skyGLSL = /* glsl */`uniform vec3 uHor,uZen,uMoon,uPh,uLand,uMU,uSunD,uSunC,uAir,uGlow; uniform float uMR,uStar,uMB,uT,uGain; uniform sampler2D uFace; ${noise}
// 명암의 경계 가까이에서는 충돌구의 벽이 그늘을 드리운다
vec4 moonAt(vec3 d){ vec3 z=normalize(uMoon), x=normalize(cross(uMU,z)), y=cross(z,x); vec2 q=vec2(-dot(d,x),dot(d,y))/uMR; float r=length(q), fw=max(fwidth(r),1e-4); vec4 t=texture(uFace,vec2(q.x,-q.y)*.5+.5); if(dot(d,z)<0.||r>1.+fw) return vec4(0.); vec3 n0=vec3(q,sqrt(max(0.,1.-r*r))); vec2 e=t.xy*2.-1.; vec3 n=normalize(vec3(mix(n0.xy,e,.999*smoothstep(1.,.97,r)),0.)+vec3(0.,0.,sqrt(max(.0004,1.-dot(e,e))))); n=normalize(n0+(n-n0)*1.5);
  float al=t.b*t.b*.66, m0=dot(n0,uPh), mu=dot(n,uPh), li=smoothstep(-.03,.05,m0)*smoothstep(-.015,.17,mu)*(.42+.58*sqrt(clamp(mu,0.,1.))); al=pow(al/.42,1.25)*.80; vec3 c=vec3(1.,.968,.895)*al*li*uMB+vec3(.10,.13,.19)*al*.030; return vec4(c,smoothstep(1.+fw,1.-fw,r)); }
vec3 skyAt(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(y,.55)); if(uStar>0.){ for(int l=0;l<2;l++){ float k=l==0?150.:260.; vec3 g=floor(d*k); float r=h13(g+float(l)*9.); if(r>.993){ vec3 o=(g+.5+(vec3(h13(g+3.),h13(g+5.),h13(g+7.))-.5)*.5)/k; float e=acos(clamp(dot(normalize(o),d),-1.,1.)); c+=vec3(.9,.95,1.)*smoothstep(.0013,.0003,e)*pow(h13(g+11.),4.)*1.4*uStar*smoothstep(.02,.2,d.y); } } }
  float s=max(dot(d,uSunD),0.); c+=uGlow*(exp(-(1.-s)*9.)*.30+exp(-(1.-s)*90.)*.55+smoothstep(.99985,.99993,s)*6.);
  vec4 m=moonAt(d); float g=max(dot(d,normalize(uMoon)),0.), lit=.5+.5*uPh.z; c+=vec3(.50,.60,.85)*(exp(-(1.-g)/(uMR*uMR*3.))*.10+exp(-(1.-g)*34.)*.030)*uMB*lit*uStar; return c+m.rgb*m.a; }
float ridge(float a,float s){ return vn(vec3(a*2.2,s,1.))*.58+vn(vec3(a*6.,s,3.))*.27+vn(vec3(a*17.,s,5.))*.10+vn(vec3(a*46.,s,7.))*.035; }
// 산 다섯 겹. 멀수록 하늘빛에 묻히고, 골짜기마다 안개가 고여 산자락이 옅어진다. k: 높이의 배수
vec3 hills(vec3 c,vec3 d,float a,float k){ for(int i=0;i<5;i++){ float f=float(i), nr=f/4., h=(ridge(a*(1.+.16*f)+f*3.7,f*4.+1.)*(.165-.020*f)+.030-.026*f)*k; h+=(vn(vec3(a*(150.+60.*f),f,2.))-.4)*.0045*nr*k; float w=max(fwidth(d.y),.0006)+.0012*(1.-nr), in_=smoothstep(h+w,h-w,d.y); if(in_<=0.) continue; float dp=(h-d.y)/max(k,.01);
    // 봉우리에서 갈라져 내려오는 산줄기: 골과 등성이가 번갈아 밝고 어둡다
    float s=a*(11.+5.*f)+(vn(vec3(a*7.,dp*14.,f))-.5)*2.4, sp=vn(vec3(s+dp*(9.+6.*f),dp*5.,f+20.)), rib=smoothstep(.25,.75,sp), tr=fb(vec3(a*(70.+55.*f),dp*(120.+60.*f),f*5.)); vec3 land=uLand*mix(.50,1.40,tr)*mix(.50,1.35,rib)+uSunC*uLand*(.25+.5*max(uSunD.y,0.))*rib*.45; float air=mix(.90,.20,pow(nr,.80)); air=mix(air,1.,smoothstep(.004,.095-.035*nr,dp+(fb(vec3(a*5.+uT*.004,dp*12.,f*3.))-.5)*.05)*mix(.92,.62,nr)); c=mix(c,mix(land,uAir,air),in_); } return c; }`;
