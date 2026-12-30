// 고양이의 털과 무늬(셰이더)
//   털은 같은 살갗을 털 길이만큼 조금씩 부풀려 여러 겹 그리고, 겹마다 털이 있는 자리만 남긴다. 겹이 오를수록 털이 가늘어진다.
//   짧고 눕혀서 매끈하고, 가까이에서만 결이 보인다

// HX HY: 머리의 가운데   aD: 털이 눕는 쪽과 길이
//   aM: 흰 털의 정도, 드러난 살갗(분홍 1, 짙은 눈가 -1), 성긴 정도(음수는 다리에 가까운 정도), 가려진 정도
export const HX = .222, HY = .274,
  FURV = 'attribute vec4 aD; attribute vec4 aM; attribute float aS; varying vec3 vR; varying vec4 vM; varying vec3 vD; varying vec2 vH;',
  FUR = `float h1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
// 털 한 가닥이 남는지. s: 가닥 사이[m]
float hair(vec3 r, float s, float h){ vec3 q=r/s, c=floor(q), f=fract(q)-.5; float a=h1(c), b=h1(c+17.), e=h1(c+41.); f-=(vec3(a,b,e)-.5)*.44; float l=.45+.55*h1(c+7.); return h>l?-1.:.64*(1.-.80*h/l)-length(f); }
float n2(vec3 p, float k){ return texture2D(uN,p.xy*k+p.z*k*.71).r-.5; }
float el(vec3 p, vec3 a, vec3 b){ return 1.-length((p-a)/b); }`;

// 털빛: base 바탕(어두운 쪽, 밝은 쪽), dark 줄무늬, k 줄무늬의 세기, cut 줄이 끊어지는 정도, white 흰 털, w 흰 곳의 넓이(1이면 가슴과 발까지, 줄이면
//   입가와 턱만), eye 홍채
export const CHEESE = {
    base: ['.590,.320,.135', '.810,.540,.290'], dark: '.350,.130,.036', k: '.68', cut: '.45', white: '.770,.725,.660', w: '',
    eye: [.4, .25, .055],
  },
  MACKEREL = {
    base: ['.255,.162,.090', '.560,.388,.235'], dark: '.030,.022,.017', k: '.88', cut: '.85', white: '.690,.625,.540',
    w: '*mix(.20,max(.92*smoothstep(-.005,-.017,f.y)*mix(.72*smoothstep(.030,.006,az+n1*.03)*smoothstep(-.050,.012,f.x+n1*.04),1.,smoothstep(.002,.050,f.x+n1*.06+run*.030)),step(.024,f.y)),head)',
    eye: [.25, .225, .075],
  };

// 삼색: 흰 바탕에 검은 점과 주황 점. 점은 타원 덩어리이고 왼쪽과 오른쪽이 다르다. 머리에는 이마의 줄무늬가, 꼬리에는 고리가 남는다
export const CALICO = {
  base: ['.690,.390,.150', '.800,.530,.260'], dark: '.034,.027,.023', k: '.0', cut: '.6', white: '.760,.735,.690', w: '',
  eye: [.3, .26, .085],
  more: `
  { vec3 o=mix(vec3(.690,.390,.150),vec3(.820,.560,.290),clamp(.5+n1*1.3,0.,1.)), b=dark*(1.+n1*.8), t=mix(o,vec3(.400,.300,.205),smoothstep(-.012,.012,p.z+n1*.03)); t=mix(t,vec3(.300,.215,.140),clamp(.30+n1*2.2-f.x*9.,0.,1.)*.75*smoothstep(-.6,.5,n1*2.+nf*1.5+.2)); float e1=n1*.40+n2(p.zyx,6.3)*.42+nf*.28+gr*.6+strand*.42+run*.34-.10; vec3 g=p+vec3(n1*.055+(p.y-.215)*.36,nf*.012+n1*.020,0.);      // g: 비스듬히 밀고 흔든 자리
  // 등을 넘는 큰 검은 안장 하나와, 크기와 방향이 저마다 다른 작은 점들
  float bl=max(max(el(g,vec3(-.004,.262,-.014),vec3(.050,.040,.056)),el(g,vec3(.022,.222,-.054),vec3(.020,.022,.030))),max(max(el(g,vec3(-.098,.222,.040),vec3(.020,.030,.040)),el(g,vec3(.050,.196,.058),vec3(.012,.016,.026))),el(p+vec3(n1*.05+(p.y-.080)*.4,0.,0.),vec3(.091,.080,.050),vec3(.009,.024,.014))));
  float og=max(max(el(g,vec3(.050,.240,.040),vec3(.026,.030,.046)),el(g,vec3(-.066,.200,.054),vec3(.034,.020,.036))),max(max(el(g,vec3(-.052,.232,-.046),vec3(.036,.024,.040)),el(g,vec3(-.124,.200,-.048),vec3(.020,.034,.036))),el(p,vec3(-.176,.244,.0),vec3(.036,.028,.060))));
  vec3 q=white; q=mix(q,o,smoothstep(-.10,.24,og+e1)); q=mix(q,b,smoothstep(-.10,.24,bl+e1));
  float ring=smoothstep(-.12,.10,sin((p.x+.012*n1)*150.+1.2)), tb=smoothstep(-.185,-.200,p.x); q=mix(q,mix(o,b,max(ring*smoothstep(-.226,-.232,p.x),smoothstep(-.370,-.377,p.x))),tb);
  float cap=min(az-mix(.0190,.0030,smoothstep(-.006,.032,f.y))+n1*.006,f.y+.0165-.0180*smoothstep(.006,.026,f.x)+.20*max(f.x-.02,-.05)+n1*.026+nf*.006)+run*.007+strand*.003, bk=f.x+.036-f.y*.45+n1*.030+smoothstep(.034,.040,f.y)*.06+.055*smoothstep(.034,.004,az+n1*.02)*smoothstep(-.010,.012,f.y)+run*.030+strand*.012;      // bk: 뒤 가장자리. 목덜미로는 더 흘러내린다
  t=mix(o,t*(1.+strand*.6),smoothstep(.0005,.0090,cap)*smoothstep(-.004,.026,bk)); t=mix(t,t*1.3,smoothstep(1.2,1.03,eyeD+strand*.1)*.3); q=mix(q,mix(t,b,clamp(st,0.,1.)*.88),smoothstep(-.0012,.0012,cap)*smoothstep(-.006,.008,bk)*smoothstep(.095,.115,p.x)); q=mix(q,white,smoothstep(.1,.7,vM.x)*smoothstep(.026,.031,f.y)*step(.009,az)); c=q; }`,
};
export const COAT =
  T => `float ns1=0.; vec3 p=vR, f=p-vec3(${HX},${HY},0.); float az=abs(p.z), h=vH.x, fw=length(fwidth(p))*1.1, n1=n2(p,3.1), nf=n2(p,17.);
  float s0=vH.y, lv=max(0.,log2(max(fw/(s0*.85),1e-4))), l0=floor(lv), mxl=smoothstep(.25,.75,lv-l0), far=smoothstep(.5,2.6,lv); if(h>0.){ float a=hair(p,s0*exp2(l0),h), b=hair(p,s0*exp2(l0+1.),h); if(mix(a,b,mxl)<-.02-.10*max(vM.z,0.)) discard; }
  float strand=(h1(floor(p/s0)+9.)-.5)*(1.-.7*far), run=texture2D(uN,vec2(p.x*13.,(az-p.y+.28*p.x)*95.)).g-.5, head=smoothstep(.150,.184,p.x+run*.02)*smoothstep(.225,.240,p.y+(p.x-.17)*.6), tail=smoothstep(-.180,-.200,p.x), leg=clamp(-vM.z,0.,1.)*smoothstep(.185,.135,p.y);
  // 결: 털이 눕는 쪽으로 문지른 잡음
  vec3 dd=vD*.0011; vec2 gu=(p.xy+p.z*.71)*38., gd=(dd.xy+dd.z*.71)*38.; float gr=(texture2D(uN,gu).r+texture2D(uN,gu+gd).r+texture2D(uN,gu-gd).r+texture2D(uN,gu+gd*2.).r+texture2D(uN,gu-gd*2.).r)*.2-textureLod(uN,gu,5.5).r;
  // 줄무늬
  // strand와 run은 빛깔이 갈리는 곳을 털 가닥과 결을 따라 흩는 값. 몸의 세로줄은 다리에서 가로줄로 휘어 이어지고, 군데군데 끊어져 짧은 줄과 점이 된다
  float w=p.x+n1*.026+nf*.007+gr*.005, back=exp(-(p.z+n1*.016)*(p.z+n1*.016)/7.2e-5)*smoothstep(-.35,.1,n1+nf*.5+.1), ph=mix(w*200.+az*20.+n1*3.6,p.y*230.+n1*9.+az*30.-(p.x>0.?18.:56.),leg)+strand*.9+run*1.1;
  float st=smoothstep(.05,.75,sin(ph))*mix(smoothstep(-.12,.30,n1*1.5+nf*1.1+.10+smoothstep(.15,.23,p.y)*.16)*(.72+.28*smoothstep(.17,.23,p.y)),.85,leg)*mix(1.,smoothstep(-.06,.08,n2(p.yzx,13.)+nf*.35-.01+leg*.10),${T.cut});
  st=max(st*(1.-.5*back),back*.95*smoothstep(.205,.235,p.y+tail)); st=mix(st,smoothstep(-.1,.4,sin(p.x*165.+nf*1.5)+strand*.5),tail); st=max(st,smoothstep(-.385,-.398,p.x)*.9);
  // 얼굴의 줄: 이마에서는 눈썹 위로 모이는 가는 줄들이 끊어지며 정수리를 넘고(M), 볼에서는 바깥 눈꼬리에서 두 줄이 흘러내린다
  float pale=0., eyeD=length((f-vec3(.0280,.0086,sign(p.z)*.0198))/vec3(.0162,.0126,.0138));
  if(head>.002){ float u=az-.16*max(f.y-.016,0.)*step(.012,f.x)-.05*max(.012-f.x,0.)+n1*.0085+nf*.0022, brow=smoothstep(.0162,.0232,f.y+n1*.008-az*.10+strand*.003), m=smoothstep(.25,.85,sin(u*920.-.9)+strand*.4+run*.3)*smoothstep(-.12,.06,n2(p.zyx,7.)+nf*.45+.02)*brow*smoothstep(.034,.026,az);
    float bx=max(.0300-f.x,0.), yp=(f.y-.0032+.09*bx+n1*.013)/(.0022+.045*bx), y1=(f.y-.0114+.13*bx+n1*.012*smoothstep(0.,.02,bx))/(.0010+.045*bx), y2=(f.y+.0050+.06*bx+n1*.014)/(.0012+.040*bx), y0=(f.y-.0230-.10*bx+n1*.02)/(.0014+.03*bx), y3=(f.y+.0165-.02*bx+n1*.02)/(.0012+.040*bx), ck=max(max(exp(-y1*y1),exp(-y0*y0)*.75*smoothstep(-.02,.10,n2(p.yxz,9.)+.02)*smoothstep(.004,.012,bx)),max(exp(-y2*y2)*.85*smoothstep(.004,.014,bx),exp(-y3*y3)*.6*smoothstep(.012,.022,bx)*smoothstep(-.05,.1,n2(p,8.))))*smoothstep(.034,.029,f.x)*smoothstep(.0225,.0262,az)*smoothstep(-.050,-.012,f.x+run*.03)*(1.+strand*.6);
    st=mix(st,max(m*.95,ck),head); pale=exp(-yp*yp)*head*smoothstep(.0225,.0262,az)*smoothstep(.034,.024,f.x)*smoothstep(-.045,-.010,f.x); }
  vec3 base=mix(vec3(${T.base[0]}),vec3(${T.base[1]}),clamp(.45+n1*1.2-(p.y-.20)*2.5*(1.-head)+head*(-.22-.30*smoothstep(-.016,.046,f.y+n1*.02)-.20*smoothstep(.020,-.045,f.x+n1*.02)+.9*smoothstep(.030,.046,f.x)),0.,1.)), dark=vec3(${T.dark}), white=vec3(${T.white}); float tipc=mix(.80,1.16,smoothstep(.15,.9,h)); base*=mix(tipc*(1.+strand*.75),1.,far*.7); base=mix(base,mix(base*1.25,vec3(${T.base[1]})*1.3,.6),head*max(pale*.8,max(smoothstep(1.20,1.04,eyeD+strand*.10)*.35,smoothstep(.034,.048,f.x)*.8))*.75); vec3 c=mix(base,dark*(1.+strand*.6),max(clamp(st,0.,1.)*${T.k},${T.cut}*.42*(1.-head)*(1.-tail)*(1.-leg)*smoothstep(.205,.262,p.y+n1*.03+nf*.012)));
  c=mix(c,white,smoothstep(.34-.10*head,.66+.10*head,vM.x${T.w}+nf*.16+n1*(.10+.25*head)+gr*(.5+head)+strand*(.20+.25*head)+run*.24));${T.more ?? ''}
  c*=1.+gr*mix(1.5,1.1,far)+(h1(floor(p/(s0*2.)))-.5)*.10*(1.-far); c*=mix(mix(.78,.95,far),1.03,pow(h,.7));
  // 살갗이 드러난 곳: 귀 안쪽, 눈가, 코와 입의 선
  vec3 pink=vec3(.720,.520,.450)*(1.+gr*1.6+strand*.3); c=mix(c,pink,clamp(vM.y,0.,1.)*.85); c=mix(c,vec3(.022,.015,.012),smoothstep(.25,.6,-vM.y));
  if(f.x>.024){ vec2 q=vec2(az-.0108,f.y-.0056); float tr=smoothstep(.0040,.0012,length(vec2(q.x*.8-q.y*.7,q.y*1.5)))*step(.030,f.x); c=mix(c,vec3(.045,.030,.024),tr*.95); }      // 안쪽 눈꼬리의 짙은 털
  if(f.x>.024&&vM.y>-.2){ float t=(-.0026-f.y)/.0082, hw=mix(.0048,.0009,pow(clamp(t,0.,1.),1.15)), ns=smoothstep(.0006,-.0005,max(az-hw,max(-t,t-1.)*.0082))*step(.043,f.x); vec3 nc=mix(vec3(.400,.165,.120),vec3(.270,.095,.068),smoothstep(.3,1.,t)); nc*=mix(1.,.55,smoothstep(-.0010,.0002,az-hw)); vec2 nq=vec2(az,f.y)-vec2(.0030,-.0070); nq=mat2(.86,.51,-.51,.86)*nq; nc=mix(nc,vec3(.05,.02,.018),smoothstep(1.25,.70,length(nq/vec2(.0022,.0009)))); c=mix(c,nc,ns); ns1=ns;
    float mo=exp(-p.z*p.z/2.6e-7)*step(f.y,-.0106)*step(-.0192,f.y)*step(.037,f.x), mw=(az-.0066)/.0066, my=-.0224+mix(.0034,.0024,step(0.,mw))*mw*mw, m2=exp(-(f.y-my)*(f.y-my)/7.0e-7)*smoothstep(.0165,.0090,az); c=mix(c,vec3(.070,.040,.035),max(mo*.62,m2*.62)); }
  if(p.y<.020&&tail<.5){ float xc=p.x>0.?.104:-.142, dz=abs(az-(p.x>0.?.037:.039)), g1=dz/.0008, g2=(dz-.0077)/.0008; c*=1.-.42*max(exp(-g1*g1),exp(-g2*g2))*smoothstep(.013,.019,p.x-xc)*smoothstep(.0185,.0150,p.y); }      // 발가락 사이
  c*=vM.w; diffuseColor.rgb=c;`;
