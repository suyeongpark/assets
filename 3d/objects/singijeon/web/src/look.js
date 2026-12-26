import * as THREE from 'three';
import { S } from './day.js';
import { baseUniforms, H21, haze, air, makePatch, relief } from '../../../../shared/shader.js';
// 모든 재질이 함께 쓰는 값. uFire: 불꽃 두 곳(신기전기의 뒤, 날아가는 무리)의 자리와 세기   uPx: 거리 1m에서 한 화소의 크기[m]
const V3 = (...a) => new THREE.Vector3(...a), V4 = (...a) => new THREE.Vector4(...a);
export const U = { ...baseUniforms(S), uLow: { value: 0 }, uSunC: { value: V3() }, uEq: { value: S.eq }, uPx: { value: .001 }, uFire: { value: [V4(), V4()] } };
export const HEAD = `uniform sampler2D uN; uniform vec3 uSun,uHor,uZen,uGlow,uCloudCol,uSunC; uniform vec4 uFire[2]; uniform mat3 uEq; uniform float uNight,uLamp,uCity,uT,uLow,uPx;
${H21}${air('')}vec3 hazed(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v); return mix(c,airCol(v/max(d,1e-3)),1.-exp(-pow(d/2300.,1.15))); }
vec4 tn(vec3 p, vec3 n){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z+1e-5; return texture2D(uN,p.zy)*w.x+texture2D(uN,p.xz+.37)*w.y+texture2D(uN,p.xy+.71)*w.z; }
vec3 fires(vec3 w, vec3 n){ vec3 s=vec3(0.); for(int i=0;i<2;i++) if(uFire[i].w>.001){ vec3 l=uFire[i].xyz-w; float d=length(l); s+=mix(vec3(1.,.44,.14),vec3(1.,.66,.34),.4)*uFire[i].w*(.22+.78*max(dot(n,l/d),0.))/(1.+d*d*.06); } return s; }
`;
export const patch = makePatch({ uniforms: U, head: HEAD, at: { metal: 'metalnessmap_fragment' }, wrap: ({ emit = '', ...o }) => ({ ...o, emit: emit + 'totalEmissiveRadiance+=diffuseColor.rgb*(fires(vW,normalize(vN0))+vec3(.10,.13,.22)*uNight*.42);' }) });
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);

// ── 모형의 재질. 종류를 번호로 넘겨 셰이더 하나로 모두 그린다. vQ: 면 위의 자리(1이 0.5m), vK: 종류, vA: 가려진 정도
export const KIND = { Wood: 0, Iron: 1, Steel: 2, Paper: 3, PaperCut: 4, Bamboo: 5, Feather: 6, Rope: 7, Powder: 8, Cloth: 9 };
const PARS = 'varying vec2 vQ; varying float vK, vA; float gH, gR, gM, gF; ';
const SKIN = `{ vec2 q=vQ*.5; float fp=max(length(dFdx(q)),length(dFdy(q)))+1e-6; gH=0.; gM=0.; gR=.8; gF=1.; vec3 c; int k=int(vK+.5); float ao=vA;
  if(k==0){ // 나무: 결, 물관, 갈라진 틈, 햇볕에 바랜 윗면. 마구리에는 나이테
    if(vQ.y>50.){ vec2 e=q-vec2(25.,50.); vec4 n=texture2D(uN,e*3.); float r=length(e+vec2(.013,.02))+(n.r-.5)*.012, rg=.5+.5*sin(r*1150.+n.g*4.); rg=mix(.5,rg,smoothstep(.0028,.0007,fp)); float ray=texture2D(uN,vec2(atan(e.y+.02,e.x+.013)*5.,r*3.)).b; c=mix(vec3(.17,.105,.055),vec3(.33,.225,.13),rg*.6+n.b*.4)*(.8+.35*ray); float ck=smoothstep(.70,.78,ray)*smoothstep(.004,.02,r); c*=1.-.55*ck; gH=rg*.00018-ck*.0008; gR=.86; }
    else { vec4 w=texture2D(uN,vec2(q.x*.8,q.y*2.6)); vec2 p=vec2(q.x,q.y+(w.r-.5)*.030); vec4 a=texture2D(uN,vec2(p.x*.9,p.y*15.)), b=texture2D(uN,vec2(p.x*3.7,p.y*74.)), f=texture2D(uN,vec2(p.x*17.,p.y*290.)); float band=.5+.5*sin(p.y*520.+a.g*9.+w.g*14.); band=mix(.5,band,smoothstep(.0045,.0012,fp)); float fine=smoothstep(.0011,.0002,fp);
      c=mix(vec3(.150,.082,.040),vec3(.385,.245,.135),clamp(a.r*.62+band*.22+w.b*.30-.06,0.,1.)); c*=.80+.36*b.g; c*=mix(1.,.74+.50*f.r,fine); float pore=smoothstep(.60,.72,b.b)*smoothstep(.002,.0005,fp); c*=1.-.38*pore; float ck=smoothstep(.72,.80,texture2D(uN,vec2(p.x*1.15+.3,p.y*21.+.17)).b), near=smoothstep(.0011,.0003,fp); c*=1.-(.42+.28*near)*ck; float up=smoothstep(.25,.95,vN0.y), bl=smoothstep(.32,.72,w.g*.6+a.b*.5)*(.30+.45*up); c=mix(c,vec3(.300,.262,.215)*(.72+.5*b.g),bl*.62); gH=a.r*.00040*(.35+.65*near)+b.g*.00025*near+f.r*.00010*fine-pore*.0003*near-ck*.0013*near; gR=.70+.16*b.g; }
  } else if(k==1||k==2){ vec4 a=tn(vW*7.,vN0), b=tn(vW*31.,vN0), f=tn(vW*140.,vN0); if(k==1){ c=mix(vec3(.052,.048,.047),vec3(.125,.115,.108),b.r*.7+a.g*.3); float ru=smoothstep(.50,.92,a.b*.55+f.g*.45+(1.-ao)*.20); c=mix(c,mix(vec3(.085,.043,.024),vec3(.165,.088,.046),f.r),ru*.78); gM=mix(.86,.12,ru); gR=mix(.40+.22*b.g,.88,ru); gH=b.r*.0009+f.r*.00016*smoothstep(.0012,.0003,fp); }
    else { c=mix(vec3(.24,.235,.23),vec3(.40,.395,.39),f.r)*(.72+.5*b.g); float ru=smoothstep(.62,.80,b.b*.6+f.b*.4); c=mix(c,vec3(.15,.085,.05),ru*.5); gM=.9-.5*ru; gR=.36+.18*f.g+.3*ru; gH=f.r*.00002+b.r*.00004; }
  } else if(k==3){ // 종이: 닥 섬유와 풀 자국, 손때
    vec4 w=texture2D(uN,q*2.2), m=texture2D(uN,q*vec2(9.,13.)), s1=texture2D(uN,vec2(q.x*24.+q.y*9.,q.y*150.-q.x*20.)), s2=texture2D(uN,vec2(q.x*150.+q.y*30.,q.y*22.)); float fine=smoothstep(.0009,.00016,fp), fi=max(smoothstep(.60,.76,s1.r),smoothstep(.62,.78,s2.g)); c=mix(vec3(.535,.430,.285),vec3(.720,.630,.470),w.r*.45+m.g*.55); c*=.90+.2*m.b; c=mix(c,vec3(.83,.76,.62),fi*.42*fine); c=mix(c,vec3(.33,.235,.135),smoothstep(.60,.86,w.b*.7+m.r*.35)*.42); c*=mix(.93,1.05,texture2D(uN,q*vec2(3.,55.)).g); gH=m.g*.00016+fi*fine*.00005+w.g*.0004; gR=.76; }
  else if(k==4){ // 잘린 종이 벽: 여러 겹
    float v=1.-vQ.y, x=q.x; vec4 n=texture2D(uN,vec2(x*9.,v*.7)); float d=fwidth(v)+1e-5, l=.5+.5*sin(v*88.+(n.r-.5)*5.); l=mix(.55,l,smoothstep(.055,.012,d)); c=mix(vec3(.42,.315,.19),vec3(.86,.77,.59),l*.75+n.g*.25); c*=mix(.72,1.,smoothstep(0.,.06,v))*mix(.8,1.,smoothstep(1.,.95,v)); gR=.9; gH=l*.00012; }
  else if(k==5){ // 대나무: 세로 결과 매끈한 겉. 마디는 꼭짓점의 밝기로 넘어온다
    vec4 w=texture2D(uN,vec2(q.x*2.1,q.y*9.)), s=texture2D(uN,vec2(q.x*2.6,q.y*190.)), t=texture2D(uN,vec2(q.x*13.,q.y*60.)); float fine=smoothstep(.0011,.0002,fp); c=mix(vec3(.43,.285,.095),vec3(.655,.495,.215),w.r*.6+.4*mix(.5,s.g,fine)); c=mix(c,vec3(.50,.45,.20),smoothstep(.5,.75,w.b)*.35); c=mix(c,vec3(.24,.135,.05),smoothstep(.68,.82,t.r*.6+w.g*.4)*.55); gR=.34+.16*t.g; gH=s.g*.00004*fine+t.g*.00004; }
  else if(k==6){ // 깃: 비스듬한 깃가지와 가로 얼룩
    float u=q.x, v=(1.-vQ.y)*.5; float ph=(u+v*1.1)*2600.; float b=.5+.5*sin(ph); b=mix(.5,b,smoothstep(.0011,.00025,fp)); vec4 w=texture2D(uN,vec2(u*6.,v*14.)); float bar=smoothstep(.35,.65,.5+.5*sin((u+v*.7)*150.+w.r*5.)); c=mix(vec3(.085,.058,.038),vec3(.46,.37,.265),bar*.75+w.g*.2); c*=.72+.5*b; gH=b*.00008; gR=.62; }
  else if(k==7){ float fine=smoothstep(.16,.03,fwidth(vQ.y)); float s=.5+.5*sin(6.2832*(vQ.x*66.+vQ.y*2.)); s=mix(.55,s,fine); vec4 w=tn(vW*23.,vN0); c=mix(vec3(.23,.155,.080),vec3(.60,.485,.315),s*.6+w.r*.4); c*=.8+.4*w.g; gH=s*.0003*fine; gR=.88; }
  else if(k==8){ vec4 a=tn(vW*46.,vN0), b=tn(vW*170.,vN0); c=mix(vec3(.018,.016,.015),vec3(.075,.068,.062),a.r*.5+b.g*.5); gH=b.r*.0005+a.g*.0004; gR=.90; }
  else { // 베. 과녁의 천이면 그림을 넣는다
    vec2 t=q*900.; float we=smoothstep(.00034,.00009,fp); float th=.5+.25*sin(t.x*6.2832)+.25*sin(t.y*6.2832); vec4 w=texture2D(uN,q*3.), m=texture2D(uN,q*vec2(37.,1.3)), m2=texture2D(uN,q*vec2(1.3,37.)); c=mix(vec3(.42,.37,.275),vec3(.56,.51,.405),w.r*.5+m.g*.25+m2.g*.25); c*=mix(1.,.76+.42*th,we); if(vQ.x>20.){ vec2 p=vec2(vQ.x-50.,(1.-vQ.y)-200.); p.y=(1.-vQ.y)-200.; float r=length(p), nn=(w.g-.5)*.03; c=mix(c,vec3(.055,.05,.048),smoothstep(.02,-.0,abs(max(abs(p.x),abs(p.y))-.86+nn)-.055)); c=mix(c,vec3(.36,.055,.035),smoothstep(.40,.385,r+nn)); c=mix(c,vec3(.66,.61,.50),smoothstep(.13,.115,r+nn)); } gH=th*.00012*we+w.g*.0006; gR=.93; }
  float occ=mix(.30,1.,clamp(ao*1.3,0.,1.3)); if(k==5) occ=mix(.42,1.,clamp(ao*1.3,0.,1.1)); diffuseColor.rgb=c*occ; gF=clamp(ao*1.3,0.,1.); }`;
const mold = o => std({ metalness: 0, roughness: .8, ...o }, { vpars: 'attribute vec2 aK; varying vec2 vQ; varying float vK, vA;', vert: 'vQ=uv; vK=aK.x; vA=aK.y;', pars: PARS, albedo: SKIN, rough: 'roughnessFactor=gR;', metal: 'metalnessFactor=gM;', bump: relief('hg=gH;', 'float fw=length(fwidth(vW)); vec2 dh=clamp(dg*1.5,-.7*fw,.7*fw)*smoothstep(.012,.0012,fw);'), occ: 'reflectedLight.indirectDiffuse*=mix(.28,1.,gF); reflectedLight.indirectSpecular*=mix(.12,1.,gF*gF); if(int(vK+.5)==6||int(vK+.5)==9) reflectedLight.indirectDiffuse*=1.12;' });
export const MOLD = mold({ side: THREE.DoubleSide });
