import { B8, PLACE } from './steps.js';
// 인상파: 짧고 두툼한 붓 점을 나란히 놓는다. 섞지 않은 색이 이웃하고, 그늘에는 검정 대신 보랏빛을 쓴다
// 붓 점. 세계의 칸마다 점 하나를 두어 카메라가 움직여도 물체에 붙어 있다. rgb: 점의 색(점 하나는 한 색), a: 물감의 높이
const DAB = `${PLACE}vec3 rnd(ivec3 i){ uvec3 v=uvec3(i)*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return vec3(v&65535u)/65535.; }
// 흐름을 넓게 고른다. 방향이 조금만 흔들려도 점이 떨려 보인다
vec2 calm(){ vec2 s=vec2(0.); for(int i=0;i<8;i++){ float a=float(i)*2.4; vec4 f=texture2D(tFlow,vU+vec2(cos(a),sin(a))*(3.+float(i)*1.6)*uR); s+=vec2(f.x*f.x-f.y*f.y,2.*f.x*f.y)*(.05+f.z); } float a=.5*atan(s.y,s.x+1e-5); return vec2(cos(a),sin(a)); }
void main(){ vec4 q=place(), G=texture2D(tGrain,vU); float w=inv(vU), sky=step(w,0.), tiny=(1.-sky)*step(.046,textureLod(tFlow,vU,0.).w+(G.b-.5)*.03), big=mix(mix(17.,7.4,tiny),23.,sky), z=exp2(floor(log2(q.w*big)+(G.a-.5)*.7)); vec2 F=calm(); vec3 R=uCW[0].xyz, U=uCW[1].xyz, p=q.xyz/z, f=fract(p); ivec3 id=ivec3(floor(p)); float s=z/q.w, len=big*.80, wid=big*.235, top=-1., hit=0., v1=0.; vec2 at=vec2(0.); vec3 h=vec3(.5);
  for(int k=-1;k<=1;k++) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ ivec3 o=ivec3(i,j,k); vec3 r=rnd(id+o), d=vec3(o)+r-f; float e=dot(d,d); if(e>1.||r.z<top) continue; vec2 m=vec2(dot(d,R),dot(d,U))*s; float a=(r.x-.5)*.95, ca=cos(a), sa=sin(a); vec2 T=vec2(F.x*ca-F.y*sa,F.x*sa+F.y*ca), n=vec2(dot(m,T)/len,dot(m,vec2(-T.y,T.x))/wid); float c=dot(n,n)*(.6+.4*dot(n,n))+e*e*e*.45; if(c>1.) continue; top=r.z; hit=1.-c; at=m; h=r; v1=n.y; }
  vec2 u=vU+at*uR; float w2=inv(u); if((w2<=0.)!=(w<=0.)||abs(log2(max(w2,1e-7)/max(w,1e-7)))>.25) u=vU; vec3 c=mix(textureLod(tHalf,u,mix(.9,.1,tiny)).rgb,texture2D(tKuw,u).rgb,.35), A=texture2D(tMean,vec2(.25,.5)).rgb, L=texture2D(tMean,vec2(.75,.5)).rgb;
  float g=clamp(lum(A),.02,.8), day=smoothstep(.10,.30,g), P=clamp(log(mix(.34,.63,day))/log(clamp(mix(g,lum(L),.7*(1.-sky)),.03,.85)),.36,1.1); c=pow(max(c,0.),vec3(P)); float l=lum(c);
  // 색: 맑게 올리고, 점마다 따뜻한 쪽과 찬 쪽으로 번갈아 민다. 드물게 보색 점을 섞는다. 밝기는 지켜 멀리서 보면 제 색으로 섞인다
  float sa=1.-min(c.r,min(c.g,c.b))/max(max(c.r,max(c.g,c.b)),.01); c=max(mix(vec3(l),c,1.62+.75*(1.-sa)*smoothstep(.03,.12,sa)),0.); float sh=1.-smoothstep(.10,.62,l); c=mix(c,mix(vec3(l),c,.62)*vec3(.92,.86,1.42)+vec3(.060,.050,.150)*mix(1.25,1.,day),sh*.70); vec3 tint=h.x<.5?mix(vec3(1.),vec3(1.20,1.01,.66),.45+.55*h.y):mix(vec3(1.),vec3(.76,.95,1.30),.45+.55*h.y); vec3 k=c*mix(vec3(1.),tint,.70); float cm=step(.86,h.y); k=mix(k,max(vec3(2.*lum(k))-k,0.)*vec3(1.08,.98,1.04),cm*.55); k*=(l+.02)/(lum(k)+.02)*(.90+.24*h.z)+0.; k=mix(k,k*vec3(1.06,1.01,.90)+vec3(.03,.02,.0),smoothstep(.55,.95,l)*.7);
  float bod=hit>0.?.30+.45*sqrt(hit)+.20*(rnd(ivec3(floor(v1*4.+9.),int(h.x*4096.),7)).x-.5)+.12*top:.12; if(hit<=0.) k=mix(k,(l*.9+.05)*vec3(1.02,.86,.70),.35)*.94;      // 점 사이로 비치는 바탕칠
  gl_FragColor=vec4(clamp(k,0.,1.),clamp(bod,0.,1.)); }`;
// 두툼한 물감에 왼쪽 위의 빛이 스친다
const RELIEF = `void main(){ vec2 e=uR*.9; vec4 c=texture2D(tDab,vU); float dx=texture2D(tDab,vU+vec2(e.x,0.)).a-texture2D(tDab,vU-vec2(e.x,0.)).a, dy=texture2D(tDab,vU+vec2(0.,e.y)).a-texture2D(tDab,vU-vec2(0.,e.y)).a, lit=clamp(dx*.60-dy*.85,-.6,.6), l=lum(c.rgb); vec3 o=c.rgb*(1.+lit*.40)+vec3(1.,.97,.90)*max(lit-.05,0.)*(.05+.22*l); vec2 w=gl_FragCoord.xy/uS; o*=1.+sin(w.x*1.9)*sin(w.y*1.9)*.022*(1.-c.a);
  // 밝은 빛 둘레가 공기 속에 부옇게 번진다
  vec3 b=max(soft(tHalf,vU,4.).rgb-.55,0.); o=1.-(1.-clamp(o,0.,1.))*(1.-b*.22*vec3(1.05,.98,.85)); gl_FragColor=vec4(o,1.); }`;

export default { name: '인상파', plan: ['half', 'tensor', 'blurX', 'blurY', 'rough', 'grain', 'mean', 'dab', 'relief'], steps: { dab: [DAB, 'tDab', 1, B8], relief: [RELIEF] } };
