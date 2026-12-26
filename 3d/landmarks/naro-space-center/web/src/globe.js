import * as THREE from 'three';
import { S } from './day.js';
import { U, HEAD } from './look.js';
import { D, sd, img, SEA } from './data.js';
import { milkyWay, skyMesh } from '../../../../shared/shader.js';
import { starDome } from '../../../../shared/sky.js';
// 하늘, 바다, 먼 땅과 지구를 한 장으로 그린다. 카메라에서 빛줄기를 쏘아 지구(공)와 만나는 자리를 구하므로 땅 위에서도 600km 위에서도 이어진다.
// 멀리 있는 물체의 깊이를 쓰지 않으니 겹친 면이 깜박이지 않는다. 물결은 해수면의 자리에서 바로 셈한다
const tex = (a, w, h, ch, lin = true) => { const t = new THREE.DataTexture(a, w, h, ch === 2 ? THREE.RGFormat : THREE.RedFormat); t.magFilter = THREE.LinearFilter; t.minFilter = lin ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = lin; t.unpackAlignment = 1; t.anisotropy = 4; t.needsUpdate = true; return t; };
const pic = n => { const [, , , , w, h] = D[n]; return tex(img(n), w, h, 2); }, box = n => new THREE.Vector4(...D[n].slice(0, 4));
Object.assign(U, { uSd: { value: tex(sd, D.sd[3], D.sd[4], 1) }, uSdB: { value: new THREE.Vector4(D.sd[0], D.sd[1], D.sd[3] * D.sd[2], D.sd[4] * D.sd[2]) }, uTile: { value: pic('tile') }, uKor: { value: pic('korea') }, uAsia: { value: pic('asia') }, uTileB: { value: box('tile') }, uKorB: { value: box('korea') }, uAsiaB: { value: box('asia') }, uCov: { value: .5 }, uStar: { value: 0 } });
export const EARTH = `uniform mat3 uGeo,uEq; uniform sampler2D uSd,uTile,uKor,uAsia; uniform vec4 uSdB,uTileB,uKorB,uAsiaB; uniform float uCov,uStar;
const float RE=6371000.;
float chap(float y){ y=max(y,0.); return 1./(y+.027*exp(-y*11.)); }
// 구름의 짙기. p는 [km]. 넓은 무늬(날씨)가 뭉게구름을 모으고 흩는다
float den(vec2 p){ float hi=smoothstep(15000.,90000.,uH), k=0., f=0.; mat2 A=mat2(.80,.60,-.60,.80), B=mat2(.28,.96,-.96,.28);
  if(hi<1.){ vec2 q=p*.42; float w=texture2D(uN,p*.00061+.37).r*.6+texture2D(uN,p*.0023+.1).g*.4, a=texture2D(uN,q*.045).r,b=texture2D(uN,q*vec2(.12,.17)+.3).g,c=texture2D(uN,q*vec2(.42,.62)+.7).b,e=texture2D(uN,q*vec2(1.3,1.9)).r; k=smoothstep(1.02-uCov,1.34-uCov,a*.50+b*.27+c*.15+e*.08+(w-.5)*.55+.02); }
  if(hi>0.){ vec2 u=p+(vec2(texture2D(uN,p*.00043).r,texture2D(uN,p*.00039+.5).g)-.5)*620., v=p+(vec2(texture2D(uN,A*p*.0021).g,texture2D(uN,B*p*.0019+.3).r)-.5)*110.; float w0=texture2D(uN,A*u*.00031).r, w1=texture2D(uN,B*u*.00083+.2).g, w2=texture2D(uN,A*u*.0027+.6).b, w3=mix(texture2D(uN,B*u*.0071).r,texture2D(uN,A*v*.0113+.3).b,smoothstep(.40,.60,w1)), w4=mix(texture2D(uN,A*v*.029).g,texture2D(uN,B*(u+v*.5)*.041).r,smoothstep(.42,.58,w0)); float wx=w0*.40+w1*.32; f=smoothstep(.50,.80,wx*1.02+w2*.14+w3*.09+w4*.05); f*=.62+.38*smoothstep(.35,.62,w3*.55+w4*.45); f=max(f,.28*smoothstep(.52,.72,w2*.6+w3*.4)*smoothstep(.40,.60,w1)); }
  return mix(k,f,hi); }
vec2 rough(vec4 B, sampler2D t, vec2 ll, out float ok){ vec2 u=(ll-B.xy)/B.zw; ok=step(max(abs(u.x-.5),abs(u.y-.5)),.4995); return texture2D(t,vec2(u.x,1.-u.y)).rg; }`;
const FRAG = `varying vec3 vD; uniform float uEnv; ${HEAD}${EARTH}
vec3 skyAt(vec3 d, float tau, float s){ vec3 up=mix(uZen,airCol(d),1.-exp(-tau*.115)); up=mix(up,uGlow,(pow(s,6.)*(.32-.16*uLow)+pow(s,48.)*(.42-.12*uLow))*(1.-exp(-tau*.6))); return up*(1.-exp(-tau*2.6)); }
void main(){ vec3 d=normalize(vD); float s=max(dot(d,uSun),0.), h=max(uH,1.5), e=exp(-h/8000.); vec3 c=vec3(0.); float cover=0.; bool hit=false; float b=(RE+h)*(-d.y), cc=h*(2.*RE+h), disc=b*b-cc;
  if(d.y<0.&&disc>0.){ hit=true; float t=cc/(b+sqrt(disc)); vec3 P=d*t; vec3 n=normalize(vec3(P.x,P.y+RE+h,P.z)); vec3 g=uGeo*n; vec2 ll=vec2(atan(g.y,g.x),asin(clamp(g.z,-1.,1.)))*57.29578; vec2 w=cameraPosition.xz+P.xz;
    // 땅인지: 가까운 곳은 지도의 해안선, 멀수록 성긴 자료
    float ok, land, hi=0., city=0., px=t/max(-d.y,.02)*uPx; vec2 q=rough(uAsiaB,uAsia,ll,ok); land=(q.x-.502)*ok*110.; if(ok>.5) city=q.y*.7; float a2; q=rough(uKorB,uKor,ll,ok); if(ok>.5){ land=(q.x-.502)*26.; city=q.y; } q=rough(uTileB,uTile,ll,ok); if(ok>.5){ land=(q.x-.502)*2.2; hi=q.y; } if(ok<.5&&land<-60.) city=0.;
    float shore=-900.; if(uFar<.5){ vec2 u=(vec2(w.x,-w.y)-uSdB.xy)/uSdB.zw; if(max(abs(u.x-.5),abs(u.y-.5))<.498){ shore=(texture2D(uSd,u).r*255.-128.)*2.5; land=shore*.01-.03; } }
    // 바다
    float far=smoothstep(200.,30000.,t), flat_=smoothstep(3000.,60000.,t); vec2 m=w; vec3 wn=(texture2D(uWN,m*.021+uT*vec2(.010,.006)).xyz-.5)*1.1+(texture2D(uWN,m*.0061-uT*vec2(.0035,.0021)).xyz-.5)*1.5; if(t<1800.) wn+=(texture2D(uWN,m*.083+uT*vec2(-.021,.016)).xyz-.5)*1.2*smoothstep(1800.,200.,t); vec3 N=normalize(vec3(wn.x*uWave*.30*(1.-.75*far),1.,wn.y*uWave*.30*(1.-.75*far))); N=normalize(N+vec3(n.x,0.,n.z));
    float fr=.02+.98*pow(1.-max(dot(-d,N),0.),5.); fr=mix(fr,min(fr,.42),far*.6); vec3 r=reflect(d,N); r.y=abs(r.y)+.03; r=normalize(r); vec3 refl=mix(airCol(r),uZen,pow(clamp(r.y,0.,1.),.42)); float lum=dot(uZen+uHor*.6,vec3(.33)); vec3 deep=(vec3(.012,.060,.085)*.9+vec3(.0,.008,.022)*far)*(uSunC*.42*max(uSun.y,0.)+(uZen*.8+uHor*.45)*1.5);
    if(shore>-60.) deep=mix(deep,vec3(.05,.17,.17)*(uSunC*.4*max(uSun.y,0.)+uHor*.8),smoothstep(-55.,0.,shore)*.6); vec3 sea=mix(deep,refl,fr);
    float wide=mix(260.,26.,far)*mix(1.,.35,flat_); vec3 hv=normalize(uSun-d); float gl=pow(max(dot(N,hv),0.),wide*6.)*wide*.085; sea+=(uSunC*.55+uGlow*uLow*.10)*gl*smoothstep(-.02,.05,uSun.y)*(.25+.75*fr*3.);
    if(uFire.w>.001){ vec3 L=uFire.xyz-(cameraPosition+P); float Lm=length(L); L/=Lm; vec3 hf=normalize(L-d); sea+=vec3(1.,.62,.30)*uFire.w*(pow(max(dot(N,hf),0.),140.)*9.+.010*max(L.y,0.))/(1.+Lm*Lm*2.5e-5); }
    if(shore>-34.){ float f1=texture2D(uN,w*.021).r, f2=mix(texture2D(uN,w*.11+uT*.004).g,texture2D(uN,mat2(.8,.6,-.6,.8)*w*.047-uT*.003).b,.55)*.9+.1*texture2D(uN,mat2(.28,.96,-.96,.28)*w*.31).r; float ed=shore+f1*16.-4.+3.*sin(uT*.5+f1*20.); float foam=smoothstep(-13.,-1.,ed)*smoothstep(.36,.66,f2*.8+f1*.3)+smoothstep(-26.,-20.,ed)*smoothstep(-15.,-19.,ed)*smoothstep(.55,.75,f2)*.6; sea=mix(sea,(uSunC*.22+uZen*.5+uHor*.5)*.95,clamp(foam,0.,1.)*.55); }
    c=sea;
    // 먼 땅: 숲과 들, 밤에는 도시의 불빛
    float L=smoothstep(-.012,.012,land)*(uFar<.5&&shore>-899.?0.:1.); if(L>0.){ float n1=texture2D(uN,ll*3.1).r, n2=texture2D(uN,ll*17.).g, n3=texture2D(uN,ll*.21).b; float al=hi*hi; vec3 lc=mix(vec3(.050,.082,.030),vec3(.16,.15,.085),smoothstep(.42,.72,n1*.5+n2*.35+n3*.3-al*1.2)*.75); lc=mix(lc,vec3(.21,.19,.16),city*.6); lc=mix(lc,vec3(.30,.24,.15),smoothstep(42.,49.,ll.y)*smoothstep(118.,104.,ll.x)*.8); if(hi>0.){ float dx=texture2D(uTile,(ll-uTileB.xy)/uTileB.zw*vec2(1.,-1.)+vec2(.0012,1.)).g-texture2D(uTile,(ll-uTileB.xy)/uTileB.zw*vec2(1.,-1.)+vec2(-.0012,1.)).g; lc*=clamp(1.-dx*2.2*sign(uSun.x+1e-3)*(1.-uNight),.45,1.7); }
      vec3 li=lc*(uSunC*.95*max(dot(n,uSun),0.)+(uZen+uHor*.55)*.9)+lc*vec3(.05,.07,.12)*uNight*.5; vec2 l2=mat2(.80,.60,-.60,.80)*ll, l3=mat2(.28,.96,-.96,.28)*ll, lw=vec2(texture2D(uN,l2*.61).r,texture2D(uN,l3*.47).g)*.55; float sp=texture2D(uN,ll.yx*9.1+lw*5.).r, sq=texture2D(uN,l3*4.3+lw*2.).g, sb=texture2D(uN,l2*.83+.4).b, sc=texture2D(uN,l3*1.9+lw).r, sr=texture2D(uN,l3*31.+lw*9.).b*.55+texture2D(uN,l2*13.3-lw*7.).r*.5, dot_=pow(clamp(sp*.45+sr*.35+sq*.30,0.,1.),4.); float town=smoothstep(.62,.86,sq*.42+sb*.33+sc*.30)*step(ll.y,38.3-step(ll.x,126.8)*.4)*step(124.,ll.x); li+=vec3(1.,.66,.34)*uCity*dot_*(city*city*3.4*(.25+.9*sc*sb*1.6)+city*.25+town*1.1); c=mix(c,li,L); }
    float tau=min(74.,(1.-e)*min(t/max(h,1.),1./.027)); vec3 ac=mix(mix(uZen,uHor,.72),airCol(d),exp(-h/9000.)); c=mix(c,ac,1.-exp(-tau*.42*mix(1.,.62,smoothstep(9000.,60000.,h))));
  } else { float tau=e*chap(d.y); if(d.y<0.){ float a=(RE+h)*sqrt(max(0.,1.-d.y*d.y))-RE; tau=max(0.,74.*exp(-max(a,0.)/8000.)-e*chap(-d.y)); if(uEnv<.5&&h>4e4) c+=vec3(.022,.050,.034)*exp(-pow((a-92000.)/13000.,2.))*uNight*.30; }
    c+=skyAt(d,tau,s); if(uEnv<.5){ float dark=uNight*(1.-uStar*.93)*exp(-tau*.06); if(dark>.002){ vec3 k=c; float y=max(d.y,uStar>.3?.4:0.); { ${milkyWay('.24').replace('uNight', '1.')} } c=k+(c-k)*dark; }
      c+=(uGlow*1.4+vec3(.35)+vec3(3.)*uStar)*(11.-6.5*uLow*(1.-uStar))*smoothstep(.999985,.999991,s)*step(-.0016-uStar,d.y); c+=vec3(1.,.96,.9)*uStar*(pow(s,900.)*.5+pow(s,60.)*.04); } }
  // 구름층: 해발 2.6km. 밑에서도 위에서도 같은 무늬가 보인다
  { float hc=2600., kc=(h-hc)*(2.*RE+h+hc), bb=(RE+h)*d.y, dd=bb*bb-kc; bool in_=h<hc; float t=-1.; if(in_&&(d.y>.0)) t=-kc/(bb+sqrt(dd)); else if(!in_&&d.y<0.&&dd>0.) t=kc/(-bb+sqrt(dd));
    if(t>0.){ vec3 P=d*t; vec2 p=uKm+P.xz*.001+uT*vec2(.0045,.0018); float k=den(p), fade=in_?smoothstep(.0,.13,d.y):1.; if(k*fade>.004){ vec2 st=normalize(uSun.xz+1e-4); float k2=den(p+st*mix(.42,9.,smoothstep(15000.,90000.,uH))), lit=clamp(k-k2*.72,0.,1.), near=pow(s,3.); vec3 dayC=in_?mix(mix(uZen,uHor,.60),uCloudCol,clamp(lit*1.5+.16,0.,1.)):mix(mix(uZen,uHor,.7)*.9,uCloudCol*1.02+.02*uSunC,clamp(.42+lit*.9,0.,1.)); vec3 lowC=mix(mix(uZen*.9+vec3(.035,.018,.035)*uLow,uHor*.72,.45),mix(vec3(.62,.20,.17),uGlow*1.05,clamp(near*1.1+.3,0.,1.)),clamp(lit*1.25+.18*near+.10,0.,1.)*(in_?.75:.95)); vec3 cl=mix(dayC,lowC,uLow*(in_?.85:.55)); cl+=vec3(1.,.55,.22)*uFire.w*.02*step(uFire.y,3000.); float ct=in_?t/8000.*exp(-(h+hc)*.5/8000.):min(38.,t/max(h-hc,1.))*(exp(-hc/8000.)-e); cl=mix(cl,mix(mix(uZen,uHor,.72),airCol(d),exp(-h/9000.)),1.-exp(-ct*.40)); c=mix(c,cl,k*fade*.90*(1.-uNight*(in_?.80:.45))); } } }
  if(uVeil>.001) c=mix(c,mix(uHor,uCloudCol,.4),1.-exp(-uVeil*20.));
  if(uEnv>.5&&hit) c*=.75; c+=(h21(gl_FragCoord.xy)-.5)*.0022*(1.-uEnv); gl_FragColor=vec4(max(c,0.),1.); }`;
const make = env => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uEnv: { value: env } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: FRAG });
export const sky = skyMesh(make(0), 4, 64, 40), envMat = make(1);
// 별은 밤이거나 하늘이 검은 높이에서만 보인다
const starNight = { value: 0 }; export const { dome, starPx, turn } = starDome({ ...U, uNight: starNight }, S);
export const stars = v => { starNight.value = v; turn(); dome.visible = v > .004; };
// 지구 위의 자리(위도, 경도[라디안])에서 화면의 축(동, 위, 남)을 지구 좌표로 바꾸는 행렬
export function axes(m, la, lo) { const cl = Math.cos(la), sl = Math.sin(la), co = Math.cos(lo), so = Math.sin(lo); return m.set(-so, cl * co, sl * co, co, cl * so, sl * so, 0, sl, -cl); }
export { SEA };
