import * as THREE from 'three';
import { S } from './day.js';
import { GEO, SHIP } from './geo.js';
import { waterNormals } from '../../../../shared/noise.js';
import { baseUniforms, H21, air, makePatch, relief } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값
//   uInv, uInvP: 세계 좌표를 귀선과 판옥선의 좌표로 바꾸는 행렬   uCut: 단면(종류 0 없음 1 세로 2 가로, 자르는 자리, 잘라 낼 쪽)   uOpen: 덮개를 연 정도   uRise: 덮개를 높인 배율(3층설)
//   uFlash: 포의 불빛(자리, 세기)   uIn: 카메라가 배 안에 있는 정도   uTorch: 횃불이 켜진 정도   uSpk: 쇠못
const V3 = (...a) => new THREE.Vector3(...a), V4 = (...a) => new THREE.Vector4(...a);
export const U = { ...baseUniforms(S), uWN: { value: waterNormals }, uEq: { value: S.eq }, uSunC: { value: V3() }, uLow: { value: 0 }, uPx: { value: .001 }, uInv: { value: new THREE.Matrix4() }, uInvP: { value: new THREE.Matrix4() }, uCut: { value: V3(0, 0, 1) }, uOpen: { value: 0 }, uRise: { value: 1 }, uFlash: { value: V4() }, uIn: { value: 0 }, uTorch: { value: 0 }, uMist: { value: 0 }, uWave: { value: 1 }, uMir: { value: 0 }, uFl3: { value: 0 },
  uLampP: { value: SHIP.lamps.map(p => V3(...p)) }, uTorchP: { value: SHIP.torch.map(([x, z]) => V3(x, 4.1154 + .55 * (Math.abs(x) / 11) ** 2.4 + .95, z + Math.sign(z) * .42)) } };
// 물결: 봄날 남해 앞바다의 잔잔한 너울. 배도 같은 식(waveAt)으로 흔들린다
const WV = [[.92, .38, 41, .150, 0], [.74, .67, 26, .100, 1.7], [.99, -.10, 16.5, .062, 4.1], [.55, .83, 9.6, .036, 2.6], [.88, -.47, 5.7, .020, 5.2]].map(([x, z, L, a, p]) => { const l = Math.hypot(x, z), k = 2 * Math.PI / L; return [x / l * k, z / l * k, Math.sqrt(9.81 * k), a, p]; }), G = v => (+v).toFixed(5);
export const waveAt = (x, z) => { let h = 0; const X = x + 6 * Math.sin(z * .031 + .3), Z = z + 6 * Math.sin(x * .027 + 1.1); for (const [a, b, w, m, p] of WV) h += m * (2 * Math.pow(.5 + .5 * Math.sin(X * a + Z * b - w * U.uT.value + p), 1.6) - .87); return h * U.uWave.value; };
export const WAVES = `vec3 waveG(vec2 q){ vec2 k=q.yx*vec2(.031,.027)+vec2(.3,1.1), p=q+6.*sin(k), j=6.*vec2(.031,.027)*cos(k); float h=0.,s,e; vec2 g=vec2(0.); ${WV.map(([a, b, w, m, p]) => `s=dot(p,vec2(${G(a)},${G(b)}))-${G(w)}*uT+${G(p)}; e=max(.5+.5*sin(s),1e-4); { float u=pow(e,.6); h+=${G(m)}*(2.*u*e-.87); g+=${G(m * 1.6)}*u*cos(s)*vec2(${G(a)},${G(b)}); }`).join(' ')} return vec3(h,g.x+g.y*j.y,g.y+g.x*j.x)*uWave; }
`;
export const HEAD = `uniform sampler2D uN,uWN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC,uCut,uLampP[4],uTorchP[4]; uniform vec4 uFlash; uniform float uNight,uLamp,uCity,uLow,uT,uPx,uOpen,uRise,uIn,uTorch,uMist,uWave,uFl3,uMir; uniform mat3 uEq; uniform mat4 uInv,uInvP;
vec2 gQ;
${H21}${air('')}${GEO}
vec3 mistCol(vec3 v){ return mix(airCol(v),uHor*.62+uZen*.30+uSunC*.055,.6); }
// 먼 바다의 옅은 안개와, 새벽에 물 위에 깔리는 짙은 안개
vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v); v/=max(d,1e-3); float f=1.-exp(-pow(d/9000.,1.1)); c=mix(c,airCol(v),f); if(uMist>.001){ float y0=cameraPosition.y, dy=v.y*d, H=7.+8.*texture2D(uN,w.xz*.0011+uT*.0006).r; float k=abs(dy)<.01?1.:(1.-exp(-dy/H))/(dy/H); float t=d*exp(-max(y0,0.)/H)*k; c=mix(c,mistCol(v),1.-exp(-t*uMist*.0075)); } return c; }
// 배 안인지. x 0~1 안에 있는 정도, y 바닥 밑(선실)인지
vec2 indoor(vec3 p){ float dk=2.5625+sheerY(p.x); if(p.y>dk){ float e=min(9.70-p.x,p.x+10.40); float a=smoothstep(0.,.05,e)*smoothstep(0.,.05,halfW(p.x)-.015-abs(p.z))*smoothstep(0.,.035,roofY(p.x,p.z,uRise)-.012-p.y); return vec2(a,0.); } return vec2(smoothstep(0.,.05,hullIn(p)+.035),1.); }
vec2 indoorP(vec3 p){ float dk=2.5625+sheerY(p.x); if(p.y>dk) return vec2(smoothstep(0.,.05,min(9.70-p.x,p.x+10.40))*smoothstep(0.,.05,halfW(p.x)-.015-abs(p.z))*smoothstep(0.,.05,4.56+sheerY(p.x)-p.y),0.); return vec2(smoothstep(0.,.05,hullIn(p)+.035),1.); }
// 등불(배 안)과 횃불(배 밖)과 포의 불빛
vec3 fires(vec3 p, vec3 n, vec3 w, vec3 wn, float ins){ vec3 s=vec3(0.); float fl=.88+.12*sin(uT*9.+p.x)*sin(uT*5.3+p.x*3.); if(ins>.001) for(int i=0;i<4;i++){ vec3 l=uLampP[i]+vec3(0.,(uRise-1.)*1.2*0.,0.)-p; float d=length(l); s+=vec3(1.,.60,.28)*ins*fl*1.35*(.30+.70*max(dot(n,l/d),0.))/(1.+d*d*.42); }
  if(uTorch>.001) for(int i=0;i<4;i++){ vec3 l=uTorchP[i]-p; float d=length(l); s+=vec3(1.,.50,.18)*(1.-ins*.92)*uTorch*(.82+.18*sin(uT*(11.+float(i))+float(i)*2.))*5.5*(.22+.78*max(dot(n,l/d),0.))/(1.+d*d*.30); }
  if(uFlash.w>.001){ vec3 l=uFlash.xyz-w; float d=length(l); s+=vec3(1.,.62,.28)*uFlash.w*(.25+.75*max(dot(wn,l/d),0.))/(1.+d*d*.10); } return s; }
`;
// 배 안은 어둡고, 포 구멍과 등마루의 틈으로 든 빛이 가까운 곳만 밝힌다. 덮개를 열거나 자르면 밝아진다
const OCC = `if(uMir<.5){ vec3 lp=(uInv*vec4(vW,1.)).xyz; vec2 q=gQ; float seen=max(uOpen,step(.5,uCut.x)); float a=q.y>.5?mix(.16,.66,seen):mix(.15+.22*smoothstep(1.4,4.2,abs(lp.z)),.70,seen); float k=mix(1.,a,q.x); reflectedLight.indirectDiffuse*=k; reflectedLight.indirectSpecular*=k*k; }`;
const FIRE = `{ vec3 lp=(uInv*vec4(vW,1.)).xyz, wn=normalize(vN0); bool own=abs(lp.x)<21.&&abs(lp.z)<7.; vec2 q=uMir>.5?vec2(0.):own?indoor(lp):indoorP((uInvP*vec4(vW,1.)).xyz); gQ=q; if(!own) q.x=0.; if(q.x>.001||uTorch>.001||uFlash.w>.001) totalEmissiveRadiance+=diffuseColor.rgb*fires(lp,mat3(uInv)*wn,vW,wn,q.x); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.13,.22)*uNight*.55*(1.-q.x); }`;
const LIMIT = 'float fp=max(length(dpx),length(dpy)); vec2 dh=clamp(dg,-fp*1.1,fp*1.1)/(1.+fp*3.);';
export const patch = makePatch({ uniforms: U, head: HEAD, at: { metal: 'metalnessmap_fragment' }, vhead: 'uniform float uT,uWave,uRise,uFl3; uniform sampler2D uN;' + GEO, wrap: ({ bump, emit = '', occ = '', ...o }) => ({ ...o, emit: emit + FIRE, occ: occ + OCC, bump: bump ? relief(bump, LIMIT) : '' }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);

// ── 배의 재질. 종류를 번호로 넘겨 셰이더 하나로 모두 그린다(처음 여는 시간을 줄인다)
const KIND = { wood: 0, wood2: 1, grain_end: 2, panel: 3, oar: 4, roof: 5, roof2: 6, paint: 7, iron: 8, bronze: 9, rope: 10, mat: 11, straw: 12, cloth: 13, paper: 14, clay: 15, hide: 16, drum: 17, lantern: 18, char: 19, flag: 20, sail: 21 };
const ROUGH = [.80, .78, .88, .78, .60, .76, .80, .58, .62, .40, .92, .95, .95, .95, .9, .34, .62, .42, .9, .95, .9, .95], METAL = { iron: .55, bronze: .9 };
const PARS = `varying vec2 vU,vE; varying vec3 vL,vCl; flat varying float vK; uniform float uHul; uniform float uRo[22]; vec3 gC; float gH, gR, gWet;
float seam(){ return vE.y>8.?1.:vE.y-abs(vE.x); }
// 나뭇결. m: 결을 따라간 길이와 가로 [m]. 돌려주는 값: 빛깔의 밝기, 요철, 갈라짐, 옹이
vec4 grain(vec2 m, float s){ float w=texture2D(uN,m*vec2(.11,.35)+s).r-.5, w2=texture2D(uN,m*vec2(.37,1.3)+s*2.).g-.5; vec2 kc=vec2(m.x*.62,m.y*1.9), id=floor(kc); float kr=h21(id+floor(s*37.)); vec2 kp=(fract(kc)-vec2(.3+.4*fract(kr*7.),.3+.4*fract(kr*13.)))/vec2(.62,1.9); float kd=length(kp*vec2(.55,1.)), kn=step(.80,kr)*smoothstep(.075,.02,kd); float y=m.y+w*.085+w2*.020+step(.80,kr)*sign(kp.y)*.022*exp(-kd*kd*260.);
  float px=max(fwidth(m.y),1e-5), near=smoothstep(.012,.003,px); float ring=.5+.5*sin(y*118.+texture2D(uN,vec2(m.x*.05,y*.8)+s).g*17.); float fine=mix(.5,texture2D(uN,vec2(m.x*.9,y*8.)+s).g,smoothstep(.03,.006,px)), hair=texture2D(uN,vec2(m.x*2.6,y*33.)+s*3.).b; float crack=smoothstep(.66,.80,texture2D(uN,vec2(m.x*.62,y*19.)+s*5.).b)*smoothstep(.44,.66,texture2D(uN,m*vec2(.33,.6)+s).a)*smoothstep(.010,.0025,px);
  float v=.70+.20*mix(.5,ring,smoothstep(.014,.004,px))+.42*(fine-.5)+.30*(hair-.5)*near; return vec4(v*(1.-.55*kn),(ring*.35+hair*.55*near-crack*2.6)*smoothstep(.014,.0035,px)-kn*.5,crack*mix(.45,1.,near),kn); }
float hexd(vec2 p){ p=abs(p); return max(p.x,p.x*.5+p.y*.8660254); }
void surf(){ float k=vK, r=fract(vCl.r*53.17), d=seam(); vec2 m=vU; vec3 c; float h=0.; gR=1.; gWet=0.;
  if(uMir>.5){ gH=0.; gC=k<.5?vec3(.20,.135,.075):k<1.5?vec3(.115,.078,.044):k<4.5?vec3(.22,.145,.08):k<5.5?vec3(.062,.085,.055):k<6.5?vec3(.20,.14,.085):k<7.5||k>12.5&&k<13.5||k>19.5?vCl*.85:k<8.5?vec3(.15,.10,.075):k<9.5?vec3(.33,.22,.10):vec3(.28,.21,.12); if(k<6.5||k>7.5&&k<12.5) gC*=mix(1.,vCl.r,.9); return; }
  if(k<6.5){ if(k>4.5&&k<5.5) m=vec2(vU.x*20.,(vU.y-.5)*10.1); vec4 g=grain(k>1.5&&k<2.5?m*.0+vL.zy*vec2(1.,1.):m,r*9.); float big=texture2D(uN,vL.xz*.13+vL.y*.09).r, old=texture2D(uN,vL.xy*vec2(.21,.33)+vL.z*.17).g;
    if(k>1.5&&k<2.5){ vec2 q=vU+vec2(r-.5,.0)*.1; float a=length(q-vec2(.06,.05)); g=vec4(.62+.22*sin(a*260.+texture2D(uN,q*2.).r*9.),sin(a*260.)*.4,.5*smoothstep(.72,.80,texture2D(uN,q*vec2(3.,23.)).g),0.); }
    vec3 pine=k<.5||k>5.5?vec3(.300,.178,.088):k<1.5?vec3(.175,.102,.052):k<2.5?vec3(.24,.148,.076):k<3.5?vec3(.325,.200,.102):vec3(.40,.250,.125), gray=vec3(.215,.182,.145); vec3 sun=mix(pine,gray*(k<1.5&&k>.5?.72:1.),clamp(.05+.62*smoothstep(.34,.74,old)*(k>3.5&&k<4.5?.3:1.),0.,1.)); c=sun*g.x*(.86+.34*big); h=g.y*(k>2.5&&k<3.5?.0006:.0010); c*=1.-.36*g.z;
    // 판자 사이의 그늘과 닳아 둥근 모서리, 이음새에 낀 때
    float dw=vE.y>8.?0.:length(vec2(dFdx(vE.x),dFdy(vE.x))), sw=max(.007,dw*1.6), ft=.007/sw, e=smoothstep(.0,sw,d); c*=mix(1.-.68*mix(ft,1.,.35),1.,e)*(.80+.20*smoothstep(0.,.055+dw,d+.03*(old-.5))); h+=.0050*smoothstep(0.,.013,d)*smoothstep(.010,.003,dw); c*=1.+.22*ft*smoothstep(.004,.010,d)*smoothstep(.024,.012,d)*step(vE.y,8.)*smoothstep(.012,.004,dw);
    if(k>4.5&&k<5.5&&vL.y>roofY(vL.x,vL.z,1.)-.012){ // 거북 무늬: 겹친 육모와 가운데의 줄. 비바람에 벗겨져 나뭇결이 드러난다
      float s=.50; vec2 a=m/s; vec2 q1=a-vec2(floor(a.x/1.7320508+.5)*1.7320508,floor(a.y/3.+.5)*3.), a2=a-vec2(.8660254,1.5), q2=a2-vec2(floor(a2.x/1.7320508+.5)*1.7320508,floor(a2.y/3.+.5)*3.); float d1=hexd(q1), d2=hexd(q2); vec2 q=d1<d2?q1:q2; float ed=.8660254-min(d1,d2), aa=fwidth(ed)*1.2+.006;
      vec3 ink=vec3(.020,.021,.019), lay=mix(vec3(.050,.112,.066),vec3(.034,.076,.056),big), core=vec3(.165,.030,.018); vec3 p=lay; p=mix(p,core,smoothstep(.40-aa,.40+aa,ed)); p=mix(p,ink,(1.-smoothstep(.022,.022+aa*2.,abs(ed-.40)))*.9); p=mix(p,vec3(.34,.27,.155),(1.-smoothstep(.028,.028+aa,abs(ed-.150)))*.95); p=mix(p,ink,1.-smoothstep(.055,.055+aa,ed)); p=mix(p,p*.42,step(.46,ed)*(1.-smoothstep(.10,.16+aa*3.,abs(fract(q.y*5.)-.5)))*smoothstep(.10,.03,aa));
      float wear=texture2D(uN,m*.31+r).r*.45+texture2D(uN,m*vec2(.6,3.1)+r*3.).g*.35+texture2D(uN,m*1.7).b*.20; float off=smoothstep(.66,.80,wear+.10*(1.-smoothstep(0.,.05,d))+.25*g.z); c=mix(p*(.72+.45*g.x),c*.74,off*.82); h+=(1.-off)*.0006; gR=mix(.86,1.05,off); }
    // 물에 잠기는 곳: 짙게 젖고 이끼와 따개비가 낀다
    if(uHul>.5&&k<2.5&&hullIn(vL)<-.015){ float wl=vL.y+.25*(texture2D(uN,vL.xz*.31).r-.5); float wet=smoothstep(1.62,1.24,wl); vec3 moss=vec3(.060,.085,.035)*(.6+.9*texture2D(uN,vL.xy*1.7).r); c*=mix(1.,.50,wet); c=mix(c,moss,smoothstep(1.34,.95,wl)*.72); float bar=smoothstep(.66,.74,texture2D(uN,vL.xy*3.1+vL.z).g)*smoothstep(1.25,.9,wl); c=mix(c,vec3(.40,.38,.33),bar*.75); h+=bar*.004; gWet=wet; c=mix(c,vec3(.52,.51,.47),.20*smoothstep(.10,.0,abs(wl-1.64))*texture2D(uN,vL.xy*2.3).g); }
  }
  else if(k<7.5){ // 단청을 올린 조각: 끌 자국, 벗겨진 안료, 갈라진 틈
    vec3 q=vL; float a=texture2D(uN,q.xy*.9+q.z*.7).r*.5+texture2D(uN,q.zy*2.3+q.x).g*.3+texture2D(uN,q.xz*5.1+q.y*3.).b*.2; float ck=smoothstep(.72,.76,texture2D(uN,vec2(q.x*.9+q.z*.4,q.y*3.2)*vec2(1.,.6)).a); vec2 ch=vec2(q.x*13.+q.y*21.,q.z*17.-q.y*9.); float cut=sin(ch.x+texture2D(uN,q.xy).g*8.)*sin(ch.y+texture2D(uN,q.zy).r*8.); float off=smoothstep(.575,.665,a+ck*.12); vec3 w=vec3(.32,.215,.12)*(.62+.6*texture2D(uN,vec2(q.x*.8,q.y*7.+q.z*5.)).g); c=mix(vCl*(.72+.55*a),w,off*.80); c*=1.-.6*ck; h=cut*.0014*smoothstep(.02,.003,fwidth(ch.x))-ck*.004-off*.0009+a*.004; gR=mix(.92,1.35,off); }
  else if(k<8.5){ float a=texture2D(uN,vL.xy*3.1+vL.z*2.).r*.5+texture2D(uN,vL.zy*9.+vL.x*5.).g*.5; c=mix(vec3(.12,.115,.11),vec3(.235,.090,.034)*(.6+.9*texture2D(uN,vL.xz*15.+vL.y*11.).b),smoothstep(.40,.60,a)); gR=.75+.6*a; h=a*.0016; }
  else if(k<9.5){ float a=texture2D(uN,vU*vec2(7.,2.3)).r*.55+texture2D(uN,vU*vec2(23.,9.)+.3).g*.45; c=mix(vec3(.56,.355,.135),vec3(.18,.112,.050),smoothstep(.30,.72,a)); c=mix(c,vec3(.085,.17,.125),smoothstep(.62,.80,a)*.45); gR=.7+1.1*a; h=a*.0010; }
  else if(k<10.5){ float t=sin((vU.x*210.+vU.y*170.)); c=vec3(.36,.265,.145)*(.70+.30*t)*(.75+.5*texture2D(uN,vU*vec2(3.,9.)).r); h=t*.0016*smoothstep(.012,.002,fwidth(vU.x)); }
  else if(k<12.5){ float a=texture2D(uN,vL.xz*vec2(1.3,2.)+vL.y).r, t=k<11.5?sin(vL.x*330.)*sin(vL.z*60.+floor(vL.x*52.5)*3.14):sin(vU.y*160.+a*22.); float n=smoothstep(.012,.002,fwidth(vL.x)); c=(k<11.5?vec3(.47,.365,.175):vec3(.56,.43,.20))*(.66+.5*a+.20*t*n); h=t*.0012*n; if(k<11.5) c=mix(c,vec3(.16,.075,.040),0.); }
  else if(k<13.5) { c=vCl*(.8+.4*texture2D(uN,vL.xz*2.+vL.y).r); h=.0008*sin(vL.x*400.)*sin(vL.z*400.); }
  else if(k<14.5) c=vec3(.66,.60,.46)*(.9+.2*texture2D(uN,vL.xz*3.).r);
  else if(k<15.5){ float a=texture2D(uN,vU*vec2(5.,2.)).r; c=vec3(.120,.070,.042)*(.6+.9*a); gR=.7+.8*a; }
  else if(k<16.5) c=vec3(.56,.44,.27)*(.75+.5*texture2D(uN,vL.xy*2.7+vL.z).r);
  else if(k<17.5) c=mix(vec3(.17,.026,.016),vec3(.050,.10,.070),step(.5,fract(vU.x*5.*4.))*step(abs(vU.y-.30),.09))*(.75+.5*texture2D(uN,vU*vec2(3.,2.)).r);
  else if(k<18.5) c=vec3(.75,.56,.33);
  else if(k<19.5) c=vec3(.022,.018,.016)*(.6+1.2*texture2D(uN,vL.xy*8.).r);
  else if(k<20.5) c=vCl*(.80+.35*texture2D(uN,vU*vec2(1.2,.8)).r);
  else { // 무명을 이어 황톳물을 들인 돛: 폭을 이은 솔기, 덧댄 조각, 물때와 바랜 자리
    vec2 q=vU*vec2(2.,1.); float a=texture2D(uN,q*.043+.1).r*.6+texture2D(uN,q.yx*.117+.37).g*.4, b=texture2D(uN,q*vec2(.9,.13)).b, w=smoothstep(.006,.001,fwidth(q.x)); float se=abs(fract(q.x/.36)-.5)*.36, hs=h21(vec2(floor(q.x/.36+.5),3.)); c=vCl*(.62+.62*a)*(.90+.20*b)*(.93+.14*hs); c*=1.-.35*smoothstep(.012,.004,.18-se); c=mix(c,vec3(.52,.44,.32)*.62,smoothstep(.56,.72,a)*.35); vec2 pc=vec2(q.x/1.44,q.y/.7), pi=floor(pc), pf=(fract(pc)-.5)*vec2(1.44,.7); float pt=step(.90,h21(pi+9.))*step(max(abs(pf.x)*.9,abs(pf.y)),.17); c*=1.-.16*pt; h=.0007*sin(q.x*900.)*sin(q.y*900.)*w+.002*smoothstep(.012,.0,.18-se); }
  if(k<6.5||k>7.5&&k<12.5) c*=mix(1.,vCl.r,.9); gC=c; gH=h; }
`;
const WARP = `vK=aKd; vCl=color.rgb; vL=transformed; vU=aKd>4.5&&aKd<5.5?uv:uv*vec2(2.,1.); vE=aE; if(uLft>.5){ float ey=eaveY(transformed.x); if(transformed.y>ey) transformed.y=ey+(transformed.y-ey)*uRise; } `;
export const CUTS = `if(uCut.x>.5){ vec3 lp=(uInv*vec4(vW,1.)).xyz; if(abs(lp.x)<22.&&abs(lp.z)<7.5){ float s=(uCut.x<1.5?(lp.x>9.93?-9.*uCut.z:lp.z):lp.x)-uCut.y; if(s*uCut.z>0.) discard; } }`;
// cut: 자를 수 있는 재질. 잘린 부재의 뒷면이 비치면 나이테가 보이는 단면으로 칠한다   lift: 3층설에서 처마 위가 높아지는 부재   hull: 물에 잠기는 몸
export function shipMat({ cut = false, lift = false, hull = false } = {}) {
  const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: cut ? THREE.DoubleSide : THREE.FrontSide }), { vpars: 'attribute vec2 aE; attribute float aKd; flat varying float vK; varying vec2 vU,vE; varying vec3 vL,vCl; uniform float uLft;', pre: WARP, pars: PARS, albedo: (cut ? CUTS : '') + ' surf(); diffuseColor.rgb=gC;' + (cut ? ` if(!gl_FrontFacing&&vK<17.5){ vec3 q=vL; float a=texture2D(uN,(q.xy+q.zx)*.9).r; bool mt=vK>7.5&&vK<9.5; diffuseColor.rgb=mt?vec3(.34,.24,.12):vec3(.60,.415,.225)*(.74+.42*a+.10*sin(length(q.yz-vec2(1.,0.))*260.)*smoothstep(.02,.004,fwidth(q.y))); }` : ''),
    rough: 'roughnessFactor=clamp(uRo[int(vK+.5)]*gR*(1.-.45*gWet),.08,1.);', metal: 'metalnessFactor=vK>7.5&&vK<8.5?.55:vK>8.5&&vK<9.5?.9:0.;', bump: 'hg=gH;', emit: 'if(vK>6.5&&vK<7.5) totalEmissiveRadiance+=diffuseColor.rgb*(uHor*.30+uZen*.15); if(vK>17.5&&vK<18.5) totalEmissiveRadiance+=vec3(1.,.56,.24)*(.9+.5*uIn);' + (cut ? ' if(!gl_FrontFacing) totalEmissiveRadiance+=diffuseColor.rgb*(uHor*.30+uSunC*.07);' : '') });
  const old = m.onBeforeCompile, own = { uLft: { value: +lift }, uHul: { value: +hull }, uRo: { value: ROUGH } }; m.onBeforeCompile = (s, r) => { old(s, r); Object.assign(s.uniforms, own); }; m.customProgramCacheKey = () => 'ship' + +cut; return m;
}
// 그림자에서도 덮개의 높이와 잘린 자리를 맞춘다
export function shipDepth(cut, lift) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uInv: U.uInv, uCut: U.uCut, uRise: U.uRise }); s.vertexShader = s.vertexShader.replace('void main() {', `varying vec3 vW; uniform float uRise; ${GEO} void main() {`).replace('#include <project_vertex>', (lift ? '{ float ey=eaveY(position.x); if(transformed.y>ey) transformed.y=ey+(transformed.y-ey)*uRise; }' : '') + '\n#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vW; uniform mat4 uInv; uniform vec3 uCut; void main() {' + (cut ? CUTS : '')); }; m.customProgramCacheKey = () => 'sdep' + +cut + +lift; return m; }
export { KIND };
