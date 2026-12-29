import { B8, FLOW, FOCUS, HALF, HF, PLACE } from './steps.js';
// 유화: 색을 먼저 정하고(grade), 큰 붓부터 작은 붓까지 겹겹이 칠한다(paint). 바라보는 곳(focus)은 가는 붓과 또렷한 색으로, 멀어질수록 넓은 붓으로 칠한다
// 고치기 전의 화면을 1/4로. 화면의 평균 밝기와 하늘빛을 읽는다
const SMALL = 'void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++) s+=texture2D(tSrc,vU+(vec2(i&1,i>>1)*2.-1.)*uR).rgb; gl_FragColor=vec4(s*.25,inv(vU)>0.?1.:0.); }';
// 화면의 평균. x: 밝기, y: 하늘이 아닌 곳에 무게를 둔 밝기, z: 낮(1)인지 밤(0)인지
const LEVEL = 'void main(){ float g=0., l=0., n=0.; for(int j=0;j<4;j++) for(int i=0;i<5;i++){ vec4 s=textureLod(tSmall,(vec2(i,j)+.5)/vec2(5.,4.),4.); float v=lum(s.rgb); g+=v; l+=v*s.a; n+=s.a; } g/=20.; gl_FragColor=vec4(g,n>1.?mix(g,l/n,.7):g,smoothstep(.14,.48,g),1.); }';
const GRADE = `${FOCUS}
void main(){ vec3 c=texture2D(tSrc,vU).rgb, M=texture2D(tLevel,vec2(.5)).rgb; float w=inv(vU), sky=step(w,0.), z=1./max(w,1e-7), gl=clamp(M.y,.03,.8), day=M.z, spark=0.;
  // 노을에 물 위로 뻗는 해의 빛길. 원본에서 거의 흰색이라 그대로 두면 둘레의 주황빛 물보다 푸르게 보인다. 가까이 있는 흰 물건은 빼고 먼 것만 본다
  vec3 H=textureLod(tSmall,vec2(vU.x,.6),4.).rgb; float v0=lum(c), h0=max(c.r,max(c.g,c.b)), path=(1.-sky)*smoothstep(.04,.20,H.r-H.b)*smoothstep(.82,.94,v0)*(1.-smoothstep(.10,.25,(h0-min(c.r,min(c.g,c.b)))/max(h0,.02)))*smoothstep(15.,60.,z);
  // 밤의 작은 불빛과 별은 여기서 덜어 내고(a에 적는다) 다 칠한 뒤 또렷한 점으로 찍는다. 그대로 칠하면 붓질에 뭉개져 어수선하다
  if(M.y<.45){ float L=lum(textureLod(tSmall,vU,1.).rgb), l=lum(c); spark=(1.-smoothstep(.30,.45,M.y))*smoothstep(.06,.22,l-L*1.1)*(1.-smoothstep(.35,.60,L)); c*=mix(1.,min(1.,L*.75/max(l,.01)),spark); }
  // 화면의 평균 밝기에 맞추어, 어디까지를 빛으로 보고 어디부터 그늘로 볼지 정한다
  float P=clamp(log(mix(.20,.42,day))/log(gl),mix(.72,.78,day),1.25); c=pow(max(c,0.),vec3(P)); float m=pow(gl,P), l=lum(c), f=sky>.5?0.:focus(z,.2), key=smoothstep(m*.55,m*1.55,l), sat=(max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)))/max(max(c.r,max(c.g,c.b)),.02), white=smoothstep(.52,.80,l)*(1.-smoothstep(.12,.28,sat))*(1.-sky)*(1.-path)*mix(.45,1.,day), black=1.-smoothstep(.04,.20,l),
    keep=max(max(smoothstep(0.,.06,(c.b-c.r)/max(l,.1)),white*.85),.65*smoothstep(.40,.75,sat)); keep=mix(1.,keep,mix(.55,1.,day));
  // 그늘은 푸른 보랏빛, 빛은 꿀빛. 본디 푸른 것(청자, 물), 짙은 것(금, 단청), 흰 것(백자)은 덜 데우고(keep), 옻칠과 쇠처럼 검은 것은 푸르게 물들이지 않는다
  vec3 cool=c*vec3(.84,.95,1.10)+mix(vec3(.010,.020,.048)*mix(.6,1.,day),vec3(.012,.010,.012),black), warm=c*mix(vec3(1.13,1.02,.82),vec3(1.02,1.01,1.),keep)+vec3(.030,.016,.0)*(1.-keep); c=mix(cool,warm,sky>.5?mix(.5,key,.5):key);
  float dusk=sky*smoothstep(.04,.20,c.r-c.b);      // 노을에 물든 하늘은 물든 채로 둔다
  l=lum(c); sat=(max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)))/max(max(c.r,max(c.g,c.b)),.02); c=max(mix(vec3(l),c,mix(1.10,1.24,f)*mix(1.,.80,smoothstep(.45,.10,sat)*smoothstep(.35,.7,l))),0.); c=mix(c,vec3(l)*mix(vec3(1.04,1.,.90),vec3(1.01,1.,.965),white),smoothstep(.66,1.,l)*.55*(1.-max(dusk,path))); c=clamp(c*(1.-.09*white*smoothstep(.7,1.,l)),0.,1.); c=mix(c,c*c*(3.-2.*c),mix(.40,.62,f)*mix(.6,1.,day)*mix(.35,1.,smoothstep(m*.15,m*.8,l))); c+=(mix(vec3(.030,.040,.062),vec3(.022,.022,.026),black)+c*.35)*(1.-smoothstep(0.,m*.55,l))*day;
  // 공기: 바라보는 곳보다 훨씬 먼 것은 하늘빛에 잠긴다
  if(sky<.5){ vec3 S=textureLod(tSmall,vec2(vU.x,.93),5.).rgb; float a=max(1.6*uF.z*uF.w,500.); c=mix(c,mix(vec3(lum(S)),S,1.2)*vec3(1.03,1.,.98),smoothstep(a,a*5.,z)*.30*day); }
  // 노을의 해: 둘레의 하늘을 조금 눌러 흰 원이 드러나게 한다
  if(sky>.5){ float v=lum(texture2D(tSrc,vU).rgb), disc=smoothstep(.90,.97,v)*smoothstep(.02,.07,v-lum(textureLod(tSmall,vU,3.).rgb)); c=mix(c*mix(vec3(1.),vec3(.98,.90,.84),dusk*smoothstep(.6,.9,lum(c))),vec3(1.,.985,.93),disc); }
  // 시선: 바라보는 곳은 밝히고 둘레와 코앞은 누른다. 밤의 등불은 누르지 않는다
  c*=sky>.5?1.:mix(mix(.90,.76,day),1.05,f); c=mix(c,c*vec3(.68,.75,.92),sky>.5?0.:smoothstep(.62,.35,z/uF.z)*.5*uF.w*(1.-smoothstep(.45,.8,l)*(1.-day))*(1.-path)); c=mix(c,v0*vec3(1.,.86,.55),path*.7); gl_FragColor=vec4(clamp(c,0.,1.),spark); }`;
// 붓이 움직일 방향(xy)과 둘레에서 가장 자세한 정도(w). 둘레의 흐름을 모아 이웃한 붓질의 방향이 나란하게 한다. z: 붓의 크기가 바뀌는 경계를 들쭉날쭉하게 할 물체의 얼룩
const LEAD = `precision highp sampler3D; uniform sampler3D uV; ${PLACE}
void main(){ vec2 s=vec2(0.); float m=texture2D(tFlow,vU).w; for(int i=0;i<6;i++){ float a=float(i)*2.4; vec4 f=texture2D(tFlow,vU+vec2(cos(a),sin(a))*(3.+float(i)*2.8)*uR); s+=vec2(f.x*f.x-f.y*f.y,2.*f.x*f.y)*(.03+f.z); m=max(m,f.w); } float a=.5*atan(s.y,s.x+1e-5);
  vec4 q=place(); float l=log2(q.w*120.), k=floor(l), f=l-k; vec3 p=q.xyz*exp2(-k)/32.; float n=mix(textureLod(uV,p+fract(k*.31),0.).r,textureLod(uV,p*.5+fract(k*.31+.31),0.).r,f)-.5; gl_FragColor=vec4(cos(a),sin(a),n/sqrt((1.-f)*(1.-f)+f*f),m); }`;
// 붓질은 세계를 나눈 칸마다 하나씩 있어 물체에 붙어 있다. 칸의 크기(2의 거듭제곱)는 화면에서 붓이 늘 비슷한 크기가 되게 고른다
//   LAY: 작은 판에서, 겹마다 화소를 덮는 붓질을 둘레 27칸에서 찾아 그 칸의 번호를 적는다. 큰 붓은 1/5 판(tLay), 가는 붓은 1/3 판(tThin)이다. PAINT: 이웃한 네 화소가 찾은 붓질만 다시 재어 칠한다. 화소마다 27칸을 다 보지 않아 빠르다
//   번호: 칸의 자리를 8로 나눈 나머지 셋과 칸 크기의 홀짝. 하늘은 음수, 없으면 0
const COAT = (thin, wide) => `#define THIN(x) ${thin ? 'x' : ''}
#define WIDE(x) ${wide ? 'x' : ''}
${PLACE}${FOCUS}vec3 rnd(ivec3 i){ const uvec3 K=uvec3(1597334673u,3812015801u,2798796415u); uvec3 v=uvec3(i)*K; return vec3((v.x^v.y^v.z)*K>>16u)/65535.; }
vec3 X,Y; vec2 F; vec4 q; float w0, g0, most;
// 칸 id의 붓질에서 이 화소가 놓인 자리. d: 칸의 단위로 잰 붓질까지의 거리, s: 칸 하나의 화소 수. 돌려주는 값 xy: 붓의 길이와 너비를 1로 본 자리, zw: 붓질의 한가운데까지(화소), c: 1을 넘으면 붓질의 밖
//   네모난 붓의 자국이라 옆은 곧고, 끝은 붓털이 갈라진다
vec4 dab(vec3 r, vec3 d, float e, float s, float big, float slim, out float c){ vec2 m=vec2(dot(d,X),dot(d,Y))*s; float a=(r.x-.5)*.55, b=1.-a*a*.5; vec2 T=vec2(F.x*b-F.y*a,F.x*a+F.y*b); if(T.x<0.) T=-T; vec2 n=vec2(dot(m,T)/(big*.86),dot(m,vec2(-T.y,T.x))/(big*slim));
  float br=fract(sin(floor(n.y*5.)*12.99+r.x*78.23)*4375.85); c=max(abs(n.x)+(br-.5)*(n.x<=0.?.58:.16),abs(n.y))+e*e*.35; return vec4(n,m); }
void coat(int i, float big, float slim, float need, float lod);
void coats(){ q=place(); w0=inv(vU); X=uCW[0].xyz; Y=uCW[1].xyz; vec4 L=texture2D(tLead,vU); F=L.xy; most=L.w; g0=L.z*.5;
  if(w0<=0.){ F=normalize(mix(F.x<0.?-F:F,vec2(.95,.30),.6*(1.-smoothstep(.006,.030,most)))); THIN(coat(3,20.,.26,.05,.5);) WIDE(coat(2,58.,.24,0.,1.6); coat(1,84.,.30,0.,2.4); coat(0,120.,.36,0.,3.2);) }
  else { float z=1./w0, f=focus(z,1.), a=max(1.6*uF.z*uF.w,500.), far=smoothstep(a,a*1.35,z); THIN(coat(3,mix(12.,8.5,f),.26,mix(.052,.022,f),.4);) WIDE(coat(1,mix(24.,15.,f),mix(.27,.34,far),mix(.020,.008,f),1.4); coat(0,mix(mix(54.,34.,f),50.,far),.26,0.,3.);) } }
`;
const LAY = thin => `${COAT(thin, !thin)}vec4 o=vec4(0.);
void coat(int i, float big, float slim, float need, float lod){ if(most<need*.5) return; int seed=i+(w0<=0.?4:1); float k=floor(log2(q.w*big)+g0), z=exp2(k), s=z/q.w, top=-1.; vec3 p=q.xyz/z+float(seed)*.37, f=fract(p); ivec3 b=ivec3(floor(p)), hit=b;
  for(int j=0;j<27;j++){ ivec3 c=ivec3(j%3,(j/3)%3,j/9)-1; vec3 r=rnd(b+c+seed*17), d=vec3(c)+r-f; float e=dot(d,d), n; if(e>1.||r.z<top) continue; dab(r,d,e,s,big,slim,n); if(n<1.){ top=r.z; hit=b+c; } }
  if(top>=0.){ hit&=7; o[i]=float(1+hit.x+hit.y*8+hit.z*64+(int(k)&1)*512)*(w0<=0.?-1.:1.); } }
void main(){ coats(); gl_FragColor=o; }`;
const PAINT = `${COAT(1, 1)}vec4 col=vec4(0.), I[4]; float left=1., here, lamp;
void coat(int i, float big, float slim, float need, float lod){ if(left<.02||most<need*.5) return; float sky=step(w0,0.), l0=log2(q.w*big)+g0, k0=floor(l0), top=-1., c; int seed=i+(sky>.5?4:1); vec4 at=vec4(0.); vec3 h=vec3(.5); float cov=0.;
  float was=0.; for(int j=0;j<4;j++){ float v=I[j][i]*(sky>.5?-1.:1.); if(v<.5||v==was) continue; was=v; int n=int(v)-1; float k=k0+(((n>>9)&1)==(int(k0)&1)?0.:fract(l0)>.5?1.:-1.), z=exp2(k); vec3 p=q.xyz/z+float(seed)*.37; ivec3 b=ivec3(floor(p)), a=((ivec3(n&7,(n>>3)&7,(n>>6)&7)-b+4)&7)-4; vec3 r=rnd(b+a+seed*17), d=vec3(a)+r-fract(p); float e=dot(d,d); if(e>1.3||r.z<=top) continue; vec4 t=dab(r,d,e,z/q.w,big,slim,c); if(c>1.) continue; top=r.z; cov=smoothstep(1.,1.-max(.14,1.8/(big*slim)),c); at=t; h=r; }
  if(cov<=0.) return; vec2 u=vU+at.zw*uR; float w2=inv(u); if((w2<=0.)!=(w0<=0.)||abs(log2(max(w2,1e-7)/max(w0,1e-7)))>.12) u=vU;      // 붓질의 한가운데가 다른 물체면 그 색을 끌어오지 않는다
  float det=textureLod(tFlow,u,0.).w; cov*=smoothstep(need*.75,need*1.25,det+need*.5*(h.y-.5)); if(cov<=0.) return;
  // 넓게 읽은 색에 물체와 하늘이 섞였으면(a: 물체의 몫) 한가운데의 색만 쓴다. 그러지 않으면 처마와 산 둘레의 하늘에 검은 붓질이 생긴다
  //   하늘에서는 그런 붓질을 아예 놓지 않는다. 지구의 대기처럼 둘레가 빛나는 것의 빛이 붓질을 따라 삐져나온다
  vec4 A=textureLod(tHalf,u,lod); float off=smoothstep(.02,.20,sky>.5?A.a:1.-A.a); vec3 k=lod>.9?mix(mix(textureLod(tHalf,u,lod*.4).rgb,A.rgb,.45),textureLod(tGr,u,0.).rgb,off):mix(textureLod(tGr,u,0.).rgb,A.rgb,.7);
  // 달과 해, 등불의 번진 빛: 제자리의 밝기와 크게 다른 붓질은 놓지 않아 둥근 모양이 흐트러지지 않는다
  float gap=abs(lum(k)-here); cov*=(1.-off*sky)*(1.-smoothstep(.02,.08,gap/(.5+here))*sky)*(1.-smoothstep(.10,.25,gap)*lamp*(1.-sky)); if(cov<=0.) return;
  // 붓질마다 밝기와 따뜻함이 조금씩 다르다. 매끈한 면과 하늘, 아주 밝은 곳에서는 줄인다
  float l=lum(k), v=mix(mix(.45,1.,smoothstep(.012,.05,det)),.45,sky); k*=1.+(h.z-.5)*.20*v; k=mix(k,k*(h.x<.5?vec3(1.12,1.,.82):vec3(.86,.98,1.18)),(.34+.3*h.y*(1.-l))*v*(1.-.7*smoothstep(.6,.95,l))); float br=fract(sin(floor(at.y*6.)*12.99+h.x*91.7)*4375.85), ht=.42+.30*at.y*at.y+.26*(br-.5)+.16*smoothstep(-.3,.95,at.x); col+=vec4(k,ht)*cov*left; left*=1.-cov; }
void main(){ ivec2 N=textureSize(tLay,0), M=textureSize(tThin,0), a=ivec2(floor(vU*vec2(N)-.5)), b=ivec2(floor(vU*vec2(M)-.5)); for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1); I[i]=texelFetch(tLay,clamp(a+o,ivec2(0),N-1),0); I[i].w=texelFetch(tThin,clamp(b+o,ivec2(0),M-1),0).w; } w0=inv(vU);
  // 위에 놓이는 것부터 칠하고, 다 덮인 곳은 아래 겹을 건너뛴다. 바라보는 곳의 윤곽은 맨 위에 가는 붓으로 다시 짚는다
  vec3 now=textureLod(tHalf,vU,1.).rgb, line=vec3(0.); here=lum(now); lamp=(1.-texture2D(tLevel,vec2(.5)).z)*smoothstep(.35,.6,here); float e=0.;
  if(w0<=0.){ vec3 c=texture2D(tGr,vU).rgb; e=smoothstep(.60,.85,lum(c))*smoothstep(.03,.12,lum(c)-lum(textureLod(tHalf,vU,4.).rgb)); line=c; }
  else { float z=1./w0, a=max(1.6*uF.z*uF.w,500.); vec4 E=texture2D(tFlow,vU); e=smoothstep(.03,.10,E.w)*mix(.22,.74,focus(z,1.))*(1.-.5*smoothstep(a,a*1.35,z)); e=max(e,lamp*.75); if(e>0.) line=mix(texture2D(tGr,vU).rgb,texture2D(tHalf,vU).rgb,.3); }
  coats(); if(left>0.) col+=vec4(now*.93,.25)*left; col.rgb=mix(col.rgb,line,e); gl_FragColor=col; }`;
// 물감의 두께(tPaint의 a)에 왼쪽 위의 빛이 스친다
const FINISH = `void main(){ vec2 e=uR*.8; vec4 c=texture2D(tPaint,vU); float dx=texture2D(tPaint,vU+vec2(e.x,0.)).a-texture2D(tPaint,vU-vec2(e.x,0.)).a, dy=texture2D(tPaint,vU+vec2(0.,e.y)).a-texture2D(tPaint,vU-vec2(0.,e.y)).a, lit=clamp(dx*.55-dy*.8,-.5,.5), l=lum(c.rgb); vec3 o=c.rgb*(1.+lit*mix(.16,.42,smoothstep(.05,.3,l)))+vec3(1.,.95,.84)*max(lit-.05,0.)*.24*l;
  vec3 b=max(soft(tHalf,vU,4.5).rgb-.50,0.); o=1.-(1.-clamp(o,0.,1.))*(1.-b*.34*vec3(1.05,.95,.80)); vec2 w=gl_FragCoord.xy/uS; o*=1.+sin(w.x*2.1)*sin(w.y*2.1)*.014; vec3 s=texture2D(tSrc,vU).rgb; float lamp=(1.-texture2D(tLevel,vec2(.5)).z)*smoothstep(.55,.9,lum(s)); o=mix(o,vec3(lum(o))*vec3(1.08,1.,.84),lamp*.6*(1.-step(inv(vU),0.))); vec2 z=(vU-vec2(.5,.53))*vec2(1.,.95); o*=mix(vec3(1.),vec3(.52,.50,.63),smoothstep(.36,.92,length(z)*1.12)*mix(1.,.45,step(inv(vU),0.))*(1.-lamp)); o=mix(o,mix(s,vec3(lum(s))*vec3(1.16,1.,.70),.45)*1.12,texture2D(tGr,vU).a*.9); gl_FragColor=vec4(clamp(o,0.,1.),1.); }`;
export default { name: '유화', plan: ['small', 'level', 'grade', 'halfG', ...FLOW.slice(1, -1), 'lead', 'lay', 'thin', 'paint', 'finish'], steps: { small: [SMALL, 'tSmall', 4, B8, true], level: [LEVEL, 'tLevel', 64, HF], grade: [GRADE, 'tGr', 1, B8], halfG: [HALF.replace('tSrc', 'tGr'), 'tHalf', 2, B8, true], lead: [LEAD, 'tLead', 2, HF], lay: [LAY(0), 'tLay', 5, HF], thin: [LAY(1), 'tThin', 3, HF], paint: [PAINT, 'tPaint', 1, B8], finish: [FINISH] } };
