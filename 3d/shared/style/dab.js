import { B8, FOCUS, HERO, HF, PLACE } from './steps.js';
// 인상파: 밝고 떨리는 빛을 짧은 붓으로 칠한다. 넓고 옅은 바탕 붓, 중간 붓, 바라보는 곳에만 작은 점의 차례로 겹친다
// 빛깔: 땅의 밝기를 밝은 쪽으로 맞추고, 그늘은 검정 대신 푸른빛과 보랏빛으로 채운다
const GRADE = `uniform float uDark; vec3 grade(vec3 c, float sky){ vec4 H=texture2D(tTone,vec2(.5)); float dark=uDark>1.5?1.-H.x:uDark, m=mix(.54,.31,dark), P=clamp(log(m)/log(clamp(H.y,.03,.8)),.42,1.1); P=mix(P,mix(.95,.72,dark),sky*.7); c=pow(max(c,0.)+.006,vec3(P)); float l=lum(c), hi=max(c.r,max(c.g,c.b)), sat=1.-min(c.r,min(c.g,c.b))/max(hi,.02), key=smoothstep(m*.45,m*1.35,l), blue;
  c=max(mix(vec3(l),c,1.15+.50*smoothstep(.04,.22,sat)*(1.-.95*sat)),0.); vec3 cool=c*mix(vec3(.86,.88,1.12),vec3(.95,.97,1.),sat)+mix(vec3(.070,.060,.165)*(1.-.6*sat),vec3(.020,.026,.085),dark); blue=smoothstep(-.02,.12,(c.b-c.r)/max(l,.1)); vec3 warm=c*mix(vec3(1.04,1.01,.93),vec3(.97,.99,1.05),blue)+vec3(.02,.012,0.)*(1.-blue);
  c=mix(cool,warm,mix(key,.6,sky)); c=mix(c,vec3(1.,.985,.94),smoothstep(.80,1.05,lum(c))*.5*(1.-sky)); c*=mix(vec3(1.),vec3(1.,.90,.80),sky*smoothstep(.05,.25,c.r-c.b)*smoothstep(.55,.9,lum(c))); return clamp(c,0.,1.); }
`;
const BRIGHT = `${GRADE}void main(){ float sky=step(inv(vU),0.); gl_FragColor=vec4(grade(texture2D(tSrc,vU).rgb,sky),1.-sky); }`;
// 붓이 움직일 방향을 두 배 각으로 적는다(xy). 길이는 둘레의 방향이 얼마나 가지런한지다. 잎처럼 제각각인 곳은 짧아서 붓이 짧은 점이 된다. z: 붓의 크기가 바뀌는 경계를 들쭉날쭉하게 할 얼룩, w: 둘레에서 가장 자세한 정도
//   밋밋한 곳은 면을 따른다. 벽은 옆으로 뻗은 쪽, 누운 땅과 물은 화면의 가로
const SWAY = `precision highp sampler3D; uniform sampler3D uV; ${PLACE}vec2 twice(vec2 v){ return vec2(v.x*v.x-v.y*v.y,2.*v.x*v.y)/max(dot(v,v),1e-9); } vec3 at(vec2 o){ vec2 u=vU+o*uR; return spot(u,texture2D(tDepth,u).r); }
void main(){ vec2 s=vec2(0.); float n=1e-4, m=texture2D(tFlow,vU).w; for(int i=0;i<7;i++){ float a=float(i)*2.4; vec4 f=texture2D(tFlow,vU+vec2(cos(a),sin(a))*(3.+float(i)*2.6)*uR); s+=twice(f.xy)*(.05+f.z)*f.w; n+=(.05+f.z)*f.w; m=max(m,f.w); } s/=n; vec4 q=place(); float w=inv(vU);
  if(w>0.){ vec3 N=normalize(mat3(uCW)*cross(at(vec2(6.,0.))-at(vec2(-6.,0.)),at(vec2(0.,6.))-at(vec2(0.,-6.)))+vec3(0.,1e-12,0.)), t=transpose(mat3(uCW))*cross(N,vec3(0.,1.,0.)); vec4 v=uPI*vec4(vU*2.-1.,1.,1.); float up=smoothstep(.80,.97,abs(N.y)), flat1=1.-smoothstep(.02,.09,m); s=mix(s,mix(twice(t.xy+v.xy/-v.z*t.z)*.7,vec2(1.,0.),up),max(flat1*.8,up*.88)); } else s=mix(s,vec2(.94,.34),.75*(1.-smoothstep(.02,.08,m)));
  float l=log2(q.w*120.), k=floor(l), f=l-k; vec3 p=q.xyz*exp2(-k)/32.; float g=mix(textureLod(uV,p+fract(k*.31),0.).r,textureLod(uV,p*.5+fract(k*.31+.31),0.).r,f)-.5; gl_FragColor=vec4(s,g/sqrt((1.-f)*(1.-f)+f*f),m); }`;
// 붓질을 세계의 칸마다 하나씩 놓는 방법과 번호를 적는 방법은 유화(oil.js)와 같다. 작은 판(PATCH)에서 27칸을 보아 번호만 적고, 큰 판(TOUCH)에서 이웃한 네 화소의 번호만 다시 잰다
const COAT = (small, wide) => `#define SMALL(x) ${small ? 'x' : ''}
#define WIDE(x) ${wide ? 'x' : ''}
${PLACE}${FOCUS}${HERO}vec3 rnd(ivec3 i){ const uvec3 K=uvec3(1597334673u,3812015801u,2798796415u); uvec3 v=uvec3(i)*K; return vec3((v.x^v.y^v.z)*K>>16u)/65535.; }
vec3 X,Y; vec2 F; vec4 q; float w0, g0, most, order, lie, me;
// 끝이 둥근 짧은 붓 자국. 살짝 휘고, 길이가 저마다 다르다. 방향이 제각각인 곳(order가 작은 곳)에서는 더 짧고 통통하다. 돌려주는 값은 유화와 같다
vec4 dab(vec3 r, vec3 d, float e, float s, float big, float slim, out float c){ vec2 m=vec2(dot(d,X),dot(d,Y))*s; float a=(r.x-.5)*mix(2.4,.55,order), ca=cos(a), sa=sin(a); vec2 T=vec2(F.x*ca-F.y*sa,F.x*sa+F.y*ca); if(T.x<0.) T=-T; vec2 n=vec2(dot(m,T)/(big*mix(.48,.72,order)*(.78+.44*r.y)*(1.+.35*lie)),dot(m,vec2(-T.y,T.x))/(big*slim*mix(1.2,1.,order)*(1.-.50*lie))); n.y+=(r.y-.5)*.7*(n.x*n.x-.3);
  vec2 n2=n*n; c=sqrt(n2.x*n2.x+n2.y*n2.y)+e*e*.35; return vec4(n,m); }
void coat(int i, float big, float slim, float need, float lod);
void coats(){ q=place(); w0=inv(vU); X=uCW[0].xyz; Y=uCW[1].xyz; vec4 L=texture2D(tSway,vU); order=smoothstep(.10,.65,length(L.xy)); lie=smoothstep(.66,.86,L.x); float a=.5*atan(L.y,L.x+1e-6); F=vec2(cos(a),sin(a)); most=L.w; g0=L.z*.5; me=0.;
  if(w0<=0.){ order=1.; WIDE(coat(1,64.,.24,0.,1.4); coat(0,118.,.36,0.,2.4);) }
  else { float z=1./w0, f=focus(z,.8); me=hero(z); f=max(f*(1.-.7*uHero),me);      // 동물이 되면 동물만 가는 붓으로, 그 둘레는 넓은 붓으로 칠해 동물이 또렷하다
    SMALL(coat(3,mix(mix(12.,8.5,f),6.,me),.34,mix(.085,.026,f),0.);) WIDE(coat(1,mix(24.,15.,f)*(1.+.7*lie),mix(.32,.38,lie),0.,.8); coat(0,mix(52.,36.,f),.40,0.,2.2);) } }
`;
const PATCH = small => `${COAT(small, !small)}vec4 o=vec4(0.);
void coat(int i, float big, float slim, float need, float lod){ if(most<need*.5) return; int seed=i+(w0<=0.?4:1); float k=floor(log2(q.w*big)+g0), z=exp2(k), s=z/q.w, top=-1.; vec3 p=q.xyz/z+float(seed)*.37, f=fract(p); ivec3 b=ivec3(floor(p)), hit=b;
  for(int j=0;j<27;j++){ ivec3 c=ivec3(j%3,(j/3)%3,j/9)-1; vec3 r=rnd(b+c+seed*17), d=vec3(c)+r-f; float e=dot(d,d), n; if(e>1.||r.z<top) continue; dab(r,d,e,s,big,slim,n); if(n<1.){ top=r.z; hit=b+c; } }
  if(top>=0.){ hit&=7; o[i]=float(1+hit.x+hit.y*8+hit.z*64+(int(k)&1)*512)*(w0<=0.?-1.:1.); } }
void main(){ coats(); gl_FragColor=o; }`;
const TOUCH = `${COAT(1, 1)}uniform float uDark; vec4 col=vec4(0.), I[4]; float left=1., here, dark, near;
// 이웃한 붓질끼리 밝기는 같게 두고 빛깔만 장밋빛, 금빛, 풀빛, 하늘빛으로 조금씩 민다. 떨어져서 보면 섞여 제 빛깔로 보인다
vec3 hue(vec3 k, float h, float amt){ vec3 t=h<.25?vec3(1.16,.92,1.08):h<.5?vec3(1.14,1.02,.72):h<.75?vec3(.86,1.08,.92):vec3(.80,.97,1.30); float l=lum(k); vec3 o=k*mix(vec3(1.),t,amt)+(t-1.)*.10*amt*l; return max(o,0.)*l/max(lum(o),.01); }
void coat(int i, float big, float slim, float need, float lod){ if(left<.06||most<need*.5) return; float sky=step(w0,0.), l0=log2(q.w*big)+g0, k0=floor(l0), top=-1., c; int seed=i+(sky>.5?4:1); vec4 at=vec4(0.); vec3 h=vec3(.5); float cov=0.;
  float was=0.; for(int j=0;j<4;j++){ float v=I[j][i]*(sky>.5?-1.:1.); if(v<.5||v==was) continue; was=v; int n=int(v)-1; float k=k0+(((n>>9)&1)==(int(k0)&1)?0.:fract(l0)>.5?1.:-1.), z=exp2(k); vec3 p=q.xyz/z+float(seed)*.37; ivec3 b=ivec3(floor(p)), a=((ivec3(n&7,(n>>3)&7,(n>>6)&7)-b+4)&7)-4; vec3 r=rnd(b+a+seed*17), d=vec3(a)+r-fract(p); float e=dot(d,d); if(e>1.3||r.z<=top) continue; vec4 t=dab(r,d,e,z/q.w,big,slim,c); if(c>1.) continue; top=r.z; cov=smoothstep(1.,sky>.5||i==0?.35:1.-max(max(.22,.4*lie),2./(big*slim)),c); at=t; h=r; }
  if(cov<=0.) return; vec2 u=vU+at.zw*uR; float w2=inv(u); if((w2<=0.)!=(w0<=0.)||abs(log2(max(w2,1e-7)/max(w0,1e-7)))>.12) u=vU;
  float det=need>0.?textureLod(tFlow,u,0.).w:most; if(need>0.){ cov*=smoothstep(need*.75,need*1.25,det+need*.5*(h.y-.5)); if(cov<=0.) return; }
  vec4 A=textureLod(tHalf,u,lod); float off=smoothstep(.02,.20,sky>.5?A.a:1.-A.a); vec3 k=A.rgb; if(off>0.) k=mix(k,textureLod(tHalf,u,0.).rgb,off);
  float gap=abs(lum(k)-here); cov*=(1.-off*sky)*(1.-smoothstep(.03,.12,gap/(.5+here))*sky); if(cov<=0.) return;
  float l=lum(k), v=mix(1.,.42,step(1.5,uDark)*step(.0000001,w0))*mix(mix(.52,.88,smoothstep(.010,.05,det))*near,mix(.34,.62,dark),sky)*(1.-.6*me)*(i==0?.6-.35*lie:1.-.38*lie*step(sky,.5)); k=hue(k,fract(h.x*7.13+h.z*3.7),(.55+.45*h.y)*v*(1.-.5*smoothstep(.75,1.,l))); k*=1.+(h.z-.5)*.10*v; float br=fract(sin(floor(at.y*5.)*12.99+h.x*91.7)*4375.85), ht=.40+.34*(1.-at.y*at.y)+.18*(br-.5); ht=mix(.5,ht,mix(near,.3,sky)); col+=vec4(k,ht)*cov*left; left*=1.-cov; }
void main(){ ivec2 N=textureSize(tPatch,0), M=textureSize(tDot,0), a=ivec2(floor(vU*vec2(N)-.5)), b=ivec2(floor(vU*vec2(M)-.5)); for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1); I[i]=texelFetch(tPatch,clamp(a+o,ivec2(0),N-1),0); I[i].w=texelFetch(tDot,clamp(b+o,ivec2(0),M-1),0).w; } w0=inv(vU);
  dark=uDark>1.5?1.-texture2D(tTone,vec2(.5)).x:uDark; vec3 now=textureLod(tHalf,vU,1.).rgb; here=lum(now); { vec4 v=uPI*vec4(vU*2.-1.,1.,1.); near=smoothstep(.02,.16,abs(normalize(mat3(uCW)*v.xyz).y)); near=mix(1.,near,smoothstep(.5,.75,texture2D(tSway,vU).x)*step(uDark,1.5)); } coats();
  // 붓 사이로 비치는 옅은 바탕
  if(left>0.) col+=vec4(mix(now,vec3(here)*vec3(1.06,1.,.90)+.05*(1.-dark),.35*near*(1.-lie)*step(.0000001,w0)),mix(.5,.25,near*step(.0000001,w0)))*left;
  gl_FragColor=col; }`;
// 물감의 두께에 왼쪽 위의 빛이 스치고, 밝은 빛이 공기 속에 부옇게 번진다
const AIR = `${FOCUS}${HERO}${GRADE}void main(){ vec2 e=uR*.9; vec4 c=texture2D(tTouch,vU); float dx=texture2D(tTouch,vU+vec2(e.x,0.)).a-texture2D(tTouch,vU-vec2(e.x,0.)).a, dy=texture2D(tTouch,vU+vec2(0.,e.y)).a-texture2D(tTouch,vU-vec2(0.,e.y)).a, lit=clamp(dx*.5-dy*.75,-.5,.5); vec3 o=c.rgb*(1.+lit*.13), src=texture2D(tSrc,vU).rgb;
  float w0=inv(vU), k=0., raw=lum(src), dark=uDark>1.5?1.-texture2D(tTone,vec2(.5)).x:uDark; vec3 line=vec3(1.,.99,.93)*raw; if(w0>0.) k=smoothstep(.03,.11,texture2D(tFlow,vU).w)*mix(mix(.12,.50,focus(1./w0,1.)),.80,hero(1./w0)); else { float l=raw, o=0., g=mix(.90,.25,dark); if(l>g) for(int i=0;i<4;i++) o+=lum(texture2D(tSrc,vU+(vec2(i&1,i>>1)*2.-1.)*22.*uR).rgb)*.25; k=smoothstep(.02,.07,l-o)*smoothstep(g,g+mix(.07,.3,dark),l); } if(k>0.) o=mix(o,w0>0.?grade(src,0.):line,k);
  vec3 b=max(soft(tHalf,vU,4.).rgb-.5,0.); o=1.-(1.-clamp(o,0.,1.))*(1.-b*.24*vec3(1.05,.98,.85)); vec2 w=gl_FragCoord.xy/uS; o*=1.+sin(w.x*1.9)*sin(w.y*1.9)*.014; gl_FragColor=vec4(o,1.); }`;

export default { name: '인상파', plan: ['half', 'tensor', 'blurX', 'blurY', 'mean', 'tone', 'toneWas', 'bright', 'sway', 'patch', 'dot', 'touch', 'air'], steps: { bright: [BRIGHT, 'tHalf', 2, B8, true], sway: [SWAY, 'tSway', 2, HF], patch: [PATCH(0), 'tPatch', 5, HF], dot: [PATCH(1), 'tDot', 3, HF], touch: [TOUCH, 'tTouch', 1.35, B8], air: [AIR] } };
