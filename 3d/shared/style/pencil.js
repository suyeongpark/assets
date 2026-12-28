import { MARK } from './steps.js';
// 연필 스케치: 흐린 종이에 면을 따라 흐르는 빗금을 겹치고, 윤곽은 두어 번 고쳐 긋는다
const PENCIL = `precision highp sampler3D; uniform sampler3D uV; uniform float uDark; ${MARK} float paper(vec2 c){ return (textureLod(uV,vec3(c*.021,.3),0.).r-.5)*.55+(textureLod(uV,vec3(mat2(.8,.6,-.6,.8)*c*.0113,.7),0.).r-.5)*.62+(texture2D(uN,c*.0067+.7).b-.5)*.25+.5; }
// 한 번 그은 선. 흐름과 나란한 곧은 자를 대고 읽으므로 모퉁이를 조금 지나쳐 삐져나온다
float stroke(vec2 u, vec2 T, float len){ float s=0., w=0.; for(int i=-4;i<=4;i++){ float k=1.-abs(float(i))/5.5; vec3 e=texture2D(tE,u+T*float(i)*len).rgb; s+=max(e.r,max(e.g*.78,e.b*.55))*k; w+=k; } return s/w; }
void main(){ vec4 G=texture2D(tGrain,vU), H=texture2D(tHatch,vU), F=texture2D(tFlow,vU); vec3 A=texture2D(tMean,vec2(.25,.5)).rgb, L=texture2D(tMean,vec2(.75,.5)).rgb; float w=inv(vU), cv=textureLod(tHalf,vU,.6).a, sky=1.-smoothstep(.2,.6,cv), g=clamp(lum(A),.02,.8), day=smoothstep(.10,.30,g); vec2 c=mat2(.93,.37,-.37,.93)*gl_FragCoord.xy/uS; float h=paper(c);
  vec3 k=mix(texture2D(tKuw,vU).rgb,texture2D(tHalf,vU).rgb,smoothstep(.02,.10,F.w)*.8); float l=lum(k), a=clamp(mix(g,lum(L),.8*(1.-sky)),.03,.85), busy=smoothstep(.10,.30,textureLod(tE,vU,4.5).g);
  // 밝기를 화면의 평균에 견주어 연필의 짙기로. 밝은 쪽은 종이로 비운다
  float p=clamp(log(mix(.42,.62,day))/log(a),.28,1.3), t=1.-pow(l,p); t=smoothstep(.16,1.02,t); t*=mix(1.,mix(1.05,.42,day),sky); float far=(1.-sky)*smoothstep(1.,5.,-log2(max(w,1e-7))-texture2D(tMean,vec2(.25,.5)).a)*smoothstep(0.,.04,1.-texture2D(tMean,vec2(.75,.5)).a); t*=1.-.45*far;
  // 짙어질수록 빗금을 한 겹씩 더한다. 손의 힘이 고르지 않아 선마다 짙기가 다르고 끊긴다
  float b=lum(soft(tHalf,vU,5.).rgb); t=clamp(t+clamp((b-l)*1.1,-.10,.24)*(1.-sky)+sky*day*.16*smoothstep(.02,.22,k.b-k.r),0.,1.); float dn=max(b-l,0.); t=max(t,day*smoothstep(.50,.60,lum(L))*(1.-sky)*.34*smoothstep(.10,.60,dn/(dn+.05))); t+=((G.b-.5)*.10+(G.a-.5)*.12)*smoothstep(0.,.2,t); vec3 lay=clamp((t-vec3(.05,.34,.60))/vec3(.42,.42,.40),0.,1.), th=mix(vec3(.02),vec3(.60,.52,.52),lay), on=smoothstep(vec3(0.),vec3(.12),lay), li=(1.-smoothstep(th-.26,th+.26,H.rgb))*on*vec3(.62,.56,.52)*(.70+.50*lay)*(.62+.76*G.g);
  float d=1.-(1.-li.r)*(1.-li.g)*(1.-li.b); d=1.-(1.-d*.92)*(1.-t*.34-t*t*.22);      // 손가락으로 문지른 옅은 흑연
  // 윤곽: 조금씩 어긋난 두 번의 선
  vec2 T=F.xy*uR, o1=(G.ba-.5)*3.2*uR, o2=(G.ab-.5)*vec2(-6.,6.)*uR+vec2(1.1,-.9)*uR; float st=mix(.35,1.,smoothstep(.25,.7,F.z)), s1=stroke(vU+o1*st,T,2.6*st), s2=stroke(vU+o2*st,mat2(.998,.06,-.06,.998)*T,3.4*st), pr=smoothstep(.25,.75,G.b*.6+G.a*.4); float ln=max(smoothstep(.20,.46,s1)*(.62+.38*pr),smoothstep(.26,.58,s2)*(.12+.46*(1.-pr))*st)*(1.-.55*far)*(1.-.45*busy); d=1.-(1.-clamp(d,0.,1.)*.86)*(1.-ln*.92);
  // 유물의 글자와 무늬: 글자는 힘을 주어 다시 쓰고, 흰 상감 무늬는 바탕을 옅게 문질러 종이빛으로 남긴다. 유약에 비친 빛은 제 모양 그대로 비운다(e, e2: 빛이 번진 곳에서도 바탕이 푸른지 넓게 보아 정한다)
  float pen=0.; if(uDark>1.5&&w>0.){ vec3 m=mark(vU), s=soft(tHalf,vU,2.6).rgb, e=soft(tHalf,vU,4.5).rgb, e2=soft(tHalf,vU,6.).rgb; float lit=smoothstep(.5,1.,lum(s)/a); pen=smoothstep(.20,.80,m.x)*smoothstep(.35,.75,lum(s)/a); d=max(d,m.z*lit*smoothstep(.02,.07,max((e.g-e.r)/max(e.g,.02),(e2.g-e2.r)/max(e2.g,.02)))*clamp(.50-m.y*1.4,0.,1.)*(1.-smoothstep(.78,.85,lum(texture2D(tHalf,vU).rgb)))*.86); }
  // 종이의 도드라진 결에만 흑연이 묻는다
  float ink=d*mix(smoothstep(.10,.86,h+(d-.40)*.45),1.,.22+.30*d); ink=max(ink,pen*.92); float bd=min(min(vU.x,1.-vU.x),min(vU.y,1.-vU.y)*.8)+(texture2D(uN,vU*vec2(1.7,1.1)).r-.5)*.06+(H.r-.5)*.014; ink*=smoothstep(.012,.050,bd);
  vec3 pap=vec3(.955,.945,.915)*(1.+(h-.5)*.05+(texture2D(uN,c*.0009).r-.5)*.05), lead=mix(vec3(.17,.175,.19),clamp(k/max(l,.03),0.,2.)*.26,.20); gl_FragColor=vec4(mix(pap,lead,clamp(ink,0.,1.)*.93),1.); }`;

export default { name: '연필 스케치', plan: ['half', 'tensor', 'blurX', 'blurY', 'rough', 'grain', 'edge', 'mean', 'hatch', 'pencil'], steps: { pencil: [PENCIL] } };
