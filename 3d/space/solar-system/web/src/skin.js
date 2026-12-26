import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { NOISE, EQUI } from './glsl.js';
import moonURL from './data/moon.webp';
import marsURL from './data/mars.webp';
import marsHeightURL from './data/mars_height.webp';
// 겉모습을 정육면체 그림에 미리 굽는다. 굳은 천체는 빛깔과 법선, 구름 천체는 빛깔, 지구는 구름의 짙기를 굽는다.
// 처음에는 모두 작게 굽고, 가까이 다가간 천체만 크게 다시 굽는다(한 화면에 한 면씩)

export const CRATER = `
// 충돌구를 더한다. f: 칸의 수(클수록 작은 충돌구), dens: 칸마다 있을 확률, flat_: 바닥이 평평한 정도, amp: 깊이. g: 기울기, tone: 밝기
void craters(vec3 p, float f, float dens, float flat_, float amp, int seed, inout vec3 g, inout float tone){
  vec3 q=p*f; ivec3 c=ivec3(floor(q)); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){ ivec3 o=c+ivec3(i,j,k); vec3 a=h33(o,seed), b=h33(o,seed+5); if(b.x>dens) continue;
    vec3 m=(vec3(o)+.5+(a-.5)*.9)/f; float l=length(m); if(abs(l-1.)*f>.5) continue; m/=l; float R=(.13+.32*b.y*b.y)/f; vec3 d=p-m; float s=length(d), t=s/R; if(t>2.6) continue;
    float n=mix(2.,5.,flat_), age=b.z, h1; if(t<1.) h1=n*pow(max(t,1e-3),n-1.)*(1.-smoothstep(.86,1.,t)*1.0)-flat_*step(t,.3)*sin(t/.3*PI)*.9; else h1=-1.5*exp(-(t-1.)*3.2)*smoothstep(1.,1.12,t);
    float w=amp*(1.-.75*age*age); g+=w*h1*d/max(s,1e-6); tone+=(1.-age*age)*((t<1.?mix(.10,-.16,smoothstep(.9,.4,t)):.20*exp(-(t-1.)*2.4))); } }
// 빛줄기를 뿌린 새 충돌구
float rays(vec3 p, vec3 c, float R, int seed){ float r=arc(p,c)/R; if(r>1.) return 0.; vec3 e=normalize(cross(vec3(.1,.2,1.),c)), n=cross(c,e); float th=atan(dot(p,n),dot(p,e)), a=noise(vec3(cos(th),sin(th),float(seed))*vec3(5.,5.,1.))*1.2+noise(vec3(cos(th),sin(th),float(seed)+3.)*vec3(14.,14.,1.)); return smoothstep(.12,.75,a+.25*(1.-r))*(1.-r)*(1.-r)*.9+exp(-r*r*140.)*1.2; }
// 겹겹의 고리 모양 산맥
vec3 rings(vec3 p, vec3 c, float R, float n, float amp){ float r=arc(p,c)/R; if(r>1.2) return vec3(0.); vec3 d=normalize(p-c+1e-5); return d*amp*sin(r*n*2.*PI)*smoothstep(1.2,.5,r)*smoothstep(.0,.2,r); }
`;
// 천체마다 빛깔 c(선형)와 높이의 기울기 g를 정한다
const ROCK = `
uniform sampler2D uMap,uHigh; uniform int uK; uniform float uTop; uniform vec3 uA,uB; uniform vec4 uP;
void line(vec3 p, vec3 n, float off, float w, inout float a, inout vec3 g, float amp){ float d=(dot(p,n)-off)/w; float e=exp(-d*d); a=max(a,e); g+=n*d*e*amp; }
void rock(vec3 p, out vec3 c, out vec3 g){
  vec4 n1=fbm(p*2.3+uP.w,5), n2=fbm(p*9.+uP.w*1.7,5); g=(n1.yzw*2.3*.35+n2.yzw*9.*.10)*uP.z*.10; float tone=0.; vec3 q=p+.035*n2.yzw*.4;
  if(uP.x>0.){ float f=2.1; for(int i=0;i<7;i++){ if(f>uTop) break; craters(p,f,uP.y,i<3?.8:.15,uP.x*(i<2?.7:1.),i*3+int(uP.w),g,tone); f*=1.9; } }
  c=mix(uA,uB,smoothstep(-.45,.55,n1.x+.35*n2.x))*(1.+.10*n2.x+tone*.9);
  if(uK==0){ // 수성: 칼로리스 분지와 매끈한 들판, 빛줄기, 푸르스름한 어두운 땅
    float cal=arc(p,at(163.,31.)); float in_=smoothstep(24.,20.,cal+6.*n1.x); c=mix(c,vec3(.50,.43,.35),in_*.7); g*=1.-.55*in_; g+=normalize(p-at(163.,31.))*.35*exp(-pow((cal-22.)/2.2,2.)); c=mix(c,vec3(.27,.27,.30),smoothstep(.25,.6,noise(p*3.1+4.))*.6);
    float r=rays(p,at(16.8,58.),75.,1)+rays(p,at(-31.,-11.),26.,2)+rays(p,at(12.5,-34.),40.,3)+rays(p,at(-57.,27.),22.,4)+rays(p,at(120.,-50.),30.,5)+rays(p,at(-150.,5.),24.,6); c+=vec3(.42,.44,.46)*min(r,1.)*.75;
  } else if(uK==1||uK==2){ // 달과 화성: 잰 높이
    vec3 e=normalize(vec3(-p.y,p.x,1e-6)), nn=cross(p,e); float sx=slope(equi(uMap,p,0.,3.).r), sy=slope(equi(uMap,p,1.,3.).r), t=equi(uMap,p,2.,3.).r; float la=p.z;
    if(uK==1){ g=(e*sx+nn*sy)*.5*1.5+g*.25*uP.z; float al=t*t*.66, sea=smoothstep(.36,.20,al); c=al*mix(vec3(1.06,1.,.925),mix(vec3(1.05,.99,.90),vec3(.96,1.,1.05),smoothstep(-.25,.25,n1.x)),sea)+tone*.02; c*=1.+.05*n2.x; }
    else { g=(e*sx+nn*sy)*.35*4.6+g*.35; float h=equi(uHigh,p,0.,1.).r*29.5-8.2, dust=n2.x; vec3 rust=vec3(.45,.158,.062), dark=vec3(.105,.066,.054), pale=vec3(.70,.355,.175); float st=dot(vec2(sx,sy),vec2(sx,sy)); t+=dust*.05; c=mix(dark,vec3(.215,.098,.056),smoothstep(.05,.30,t)); c=mix(c,rust,smoothstep(.24,.50,t)); c=mix(c,pale,smoothstep(.48,.86,t)); c=mix(c,vec3(.55,.24,.115),smoothstep(8.,18.,h)*.5); c*=1.+.12*dust+.10*n1.x; c=mix(c,vec3(.27,.125,.065),smoothstep(.004,.10,st)*.55); c=mix(c,c*vec3(.80,.76,.74),smoothstep(-2.,-6.5,h)*.5);
      // 극관: 북쪽은 물 얼음, 남쪽은 작고 조금 비껴 있다. 나선으로 패인 골이 있다
      float an=arc(p,vec3(0.,0.,1.)), as=arc(p,at(-45.,-87.)), sw=sin(atan(p.y,p.x)*3.+an*1.15+n1.x*2.); float ice=max(smoothstep(14.6,12.2,an+1.8*n2.x+.8*n1.x+smoothstep(.45,.95,sw)*smoothstep(3.,8.,an)*1.1),smoothstep(9.4,7.4,as+2.2*n2.x+1.2*n1.x)); float gap=smoothstep(.62,.98,sw)*smoothstep(2.,5.,an)*smoothstep(14.,10.,an)*(.22+.25*smoothstep(-.3,.4,n2.x)), frost=max(smoothstep(20.,14.,an+3.*n2.x),smoothstep(15.,9.,as+3.*n2.x))*.22; c=mix(c,vec3(.93,.92,.91),max(ice*(1.-gap),frost)); }
  } else if(uK==3){ // 이오: 유황과 서리, 검은 용암 못, 펠레의 붉은 고리
    float eq=1.-smoothstep(.15,.75,abs(p.z)+.18*n1.x); vec3 yel=vec3(.80,.66,.24), wh=vec3(.90,.87,.70), or_=vec3(.62,.36,.13), gr=vec3(.47,.46,.20); c=mix(or_*mix(.75,1.,smoothstep(-.4,.4,n2.x)),yel,smoothstep(.05,.6,eq+.35*n2.x)); c=mix(c,wh,smoothstep(.12,.5,n1.x+.3*n2.x)*eq); c=mix(c,gr,smoothstep(.35,.6,noise(p*2.7+9.))*.45);
    for(int s=0;s<2;s++){ float f=s==0?7.:13.; vec3 w=p+.02*n2.yzw*.3; vec3 qq=w*f; ivec3 o=ivec3(floor(qq)); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){ ivec3 v=o+ivec3(i,j,k); vec3 a=h33(v,40+s), b=h33(v,50+s); if(b.x>.42) continue; vec3 m=(vec3(v)+.5+(a-.5)*.9)/f; float l=length(m); if(abs(l-1.)*f>.5) continue; m/=l; float R=(.05+.16*b.y*b.y)/f, t=length(w-m)/R; float halo=exp(-pow(t/3.2,2.)); c=mix(c,b.z<.35?vec3(.62,.20,.06):b.z<.7?vec3(.92,.88,.72):vec3(.42,.33,.12),halo*.55); c=mix(c,vec3(.035,.026,.02),smoothstep(1.15,.8,t)); g+=(w-m)/R*.35*smoothstep(1.4,1.,t)*smoothstep(.6,.95,t); } }
    float pe=arc(p,at(105.,-18.)); c=mix(c,vec3(.55,.13,.05),exp(-pow((pe-15.+2.*n2.x)/2.6,2.))*.8); c=mix(c,vec3(.05,.035,.03),smoothstep(3.2,2.2,pe+n2.x)); float lo=arc(p,at(51.,13.)); c=mix(c,vec3(.03,.025,.02),smoothstep(3.8,3.2,lo+.4*n2.x)*smoothstep(1.4,1.9,arc(p,at(51.8,13.6)))); float pr=arc(p,at(-153.,-2.)); c=mix(c,vec3(.93,.92,.86),exp(-pow((pr-8.)/3.,2.))*.6);
  } else if(uK==4){ // 유로파: 얼음 위의 갈색 줄무늬
    c=mix(vec3(.80,.75,.66),vec3(.90,.88,.83),smoothstep(-.3,.4,n1.x)); float mot=smoothstep(.12,.5,noise(p*3.3+2.)+.5*n2.x), tr=smoothstep(-.3,.9,dot(p,at(90.,0.))); c=mix(c,vec3(.50,.33,.20),mot*.55*(.35+.65*tr)); float L=0., F=0.; vec3 w=p+.022*n1.yzw*.5+.006*n2.yzw*.5;
    for(int i=0;i<64;i++){ vec3 a=normalize(h33(ivec3(i,3,7),1)*2.-1.), b=h33(ivec3(i,9,1),2); float off=(b.x-.5)*1.1, wd=.0035+.009*b.y*b.y, seg=smoothstep(-.1,.35,noise(p*1.6+float(i)*3.7)+.12), l=0.; line(w,a,off,wd,l,g,.25*seg); float s=0.; line(w,a,off+wd*2.4,wd,s,g,.18*seg); L=max(L,max(l,s)*seg*(.45+.55*b.z)); line(w,a,off,wd*5.,F,g,0.); F*=.985; if(i>40) F=max(F,0.); }
    c=mix(c,vec3(.44,.25,.14),L*.80); c=mix(c,c*vec3(.93,.84,.74),F*.25); c+=vec3(.12)*rays(p,at(-89.,-25.),26.,3);
  } else if(uK==5){ // 가니메데: 어두운 옛 땅과 홈이 난 밝은 땅
    vec3 w=p+.10*n1.yzw*.4, qq=w*2.2; ivec3 o=ivec3(floor(qq)); float d1=9., d2=9.; vec3 id=vec3(0.); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){ ivec3 v=o+ivec3(i,j,k); vec3 a=h33(v,60), m=vec3(v)+a; float d=distance(qq,m); if(d<d1){ d2=d1; d1=d; id=h33(v,61); } else if(d<d2) d2=d; }
    float dk=smoothstep(.05,.09,d2-d1)*step(.42,id.x); dk=max(dk,smoothstep(33.,30.,arc(w,at(-140.,28.)))); vec3 ax=normalize(id*2.-1.); float gr=sin(dot(w,ax)*190.)*.5+.5*sin(dot(w,ax)*95.+3.); c=mix(vec3(.56,.53,.48)*(.92+.10*gr),vec3(.27,.235,.20),dk)*(1.+.14*n2.x+tone*1.1); g+=ax*cos(dot(w,ax)*190.)*.14*(1.-dk);
    float r=0.; for(int i=0;i<14;i++){ vec3 b=h33(ivec3(i,4,4),9); r+=rays(p,normalize(h33(ivec3(i,5,2),9)*2.-1.),7.+18.*b.x*b.x,i); } c+=vec3(.42,.44,.45)*min(r,1.); c=mix(c,vec3(.72,.74,.76),smoothstep(.62,.95,abs(p.z)+.12*n2.x)*.6);
  } else if(uK==6){ // 칼리스토: 발할라의 고리와 빼곡한 밝은 충돌구
    c=mix(vec3(.15,.125,.105),vec3(.26,.22,.185),smoothstep(-.4,.5,n1.x+.5*n2.x))*(1.+.2*n2.x); c+=max(tone,0.)*vec3(.62,.60,.56)*1.25; vec3 V=at(-56.,15.), A=at(-140.,30.); g+=rings(p,V,34.,13.,.22)+rings(p,A,15.,7.,.22); c+=vec3(.24,.23,.215)*(smoothstep(11.,5.,arc(p,V)+2.*n2.x)+.10*smoothstep(34.,10.,arc(p,V))+.6*smoothstep(5.,2.,arc(p,A)+n2.x)); float r=0.; for(int i=0;i<22;i++){ vec3 b=h33(ivec3(i,4,4),19); r+=rays(p,normalize(h33(ivec3(i,5,2),19)*2.-1.),4.+12.*b.x*b.x,i); } c+=vec3(.50,.50,.49)*min(r,1.);
  } else if(uK==7||uK==9){ // 미마스의 허셜, 테티스의 오디세우스와 이타카 협곡
    vec3 C=uK==7?at(-111.,1.):at(-129.,33.); float R=uK==7?20.:24., t=arc(p,C)/R; vec3 d=normalize(p-C+1e-5); float in_=smoothstep(1.,.93,t); g*=1.-.75*in_; g+=d*((t<1.?3.*t*t*(1.-smoothstep(.88,1.,t)):-1.2*exp(-(t-1.)*5.))*(uK==7?.95:.45)); g-=d*1.3*smoothstep(.30,.12,t)*smoothstep(.0,.06,t); c*=1.+.08*exp(-pow((t-1.)/.1,2.)); if(uK==9){ float l=0.; line(p+.02*n1.yzw,normalize(at(-129.,33.)*.12+at(-40.,0.)),.0,.035,l,g,-.6*smoothstep(-.7,.2,dot(p,at(50.,0.)))); }
  } else if(uK==8){ // 엔켈라두스: 북쪽은 충돌구, 남극은 푸른 틈 네 줄
    float s=smoothstep(.25,-.45,p.z+.35*n1.x); vec3 g0=g; g=mix(g,n1.yzw*.05,s); c=mix(c,vec3(.93,.95,.97),s); float l=0.; vec3 w=p+.05*n1.yzw*.4; for(int i=0;i<30;i++){ vec3 a=normalize(h33(ivec3(i,3,7),31)*2.-1.), b=h33(ivec3(i,9,1),32); float seg=smoothstep(-.05,.3,noise(p*1.8+float(i)*2.7)); float m=0.; line(w,a,(b.x-.5)*1.2,.006+.010*b.y,m,g,-.55*seg*(.3+.7*s)); l=max(l,m*seg); } c=mix(c,vec3(.68,.82,.90),l*.45);
    float sp=smoothstep(33.,20.,arc(p,vec3(0.,0.,-1.))); vec2 xy=p.xy*mat2(.82,-.57,.57,.82); for(int i=0;i<4;i++){ float x=(xy.x-(float(i)-1.5)*.105-.02*sin(xy.y*14.+float(i)*2.))/.011, e=exp(-x*x)*smoothstep(.27,.20,abs(xy.y+.03*float(i))); c=mix(c,vec3(.34,.62,.74),e*sp*.85); g+=vec3(vec2(.82,.57)*x*e*sp*1.2,0.); }
  } else if(uK==10||uK==11){ // 디오네와 레아: 뒤쪽 면(서경 270도)의 흰 줄
    float tr=smoothstep(-.15,.75,dot(p,at(90.,0.))), l=0.; vec3 w=p+.04*n1.yzw*.5; c*=1.-.32*tr*(uK==10?1.:.6); for(int i=0;i<26;i++){ vec3 b=h33(ivec3(i,9,1),42), a=normalize(cross(at(90.+(b.x-.5)*70.,(b.y-.5)*80.),h33(ivec3(i,3,7),41)*2.-1.)); float seg=smoothstep(.0,.35,noise(p*2.1+float(i)*4.1)), m=0.; line(w,a,0.,.006+.010*b.z,m,g,-.3*seg*tr); l=max(l,m*seg); } c=mix(c,vec3(.93,.94,.95),l*tr*(uK==10?.85:.5));
  } else if(uK==12){ // 이아페투스: 앞면은 검고 뒷면과 극은 희다. 적도에 산맥
    float ld=dot(p,at(-90.,0.))+.10*n1.x+.10*n2.x, dk=smoothstep(-.02,.16,ld-pow(abs(p.z),3.)*.95); c=mix(vec3(.80,.77,.71)*(1.+.1*n2.x+tone*.5),vec3(.055,.036,.024)*(1.+.3*n2.x),dk); float z=p.z/.016, e=exp(-z*z)*smoothstep(-.3,.25,ld); g+=vec3(0.,0.,-z)*e*.9; float t=arc(p,at(-80.,35.))/18.; vec3 d=normalize(p-at(-80.,35.)+1e-5); g+=d*(t<1.?3.*t*t*(1.-smoothstep(.88,1.,t)):-1.*exp(-(t-1.)*5.))*.5;
  } else if(uK==13){ // 미란다: 홈이 난 코로나 셋과 절벽
    for(int i=0;i<3;i++){ vec3 C=i==0?at(-10.,-68.):i==1?at(95.,-28.):at(-100.,-25.); vec3 d=normalize(p-C+1e-5), e=normalize(cross(C,vec3(.3,.2,.9))), f=cross(C,e); float x=dot(p,e)+.012*n1.y+.018*n2.x, y=dot(p,f)+.012*n1.z-.018*n2.x, rr=i==0?max(abs(x+y),abs(x-y)*.9)*.80:length(vec2(x,y*1.35)), in_=smoothstep(.46,.44,rr+.015*n2.x); g=mix(g,d*sin(rr*115.)*.55+n2.yzw*.05,in_); c=mix(c,mix(vec3(.52),vec3(.66,.67,.68),smoothstep(-.8,.8,sin(rr*46.+1.)+.8*n2.x)),in_*.8); }
  } else if(uK>=14&&uK<=17){ // 천왕성의 나머지 위성: 골짜기와 충돌 자국
    float l=0.; vec3 w=p+.05*n1.yzw*.4; int N=uK==14?16:uK==16?9:3; for(int i=0;i<N;i++){ vec3 a=normalize(h33(ivec3(i,3,7),70+uK)*2.-1.), b=h33(ivec3(i,9,1),71+uK); float seg=smoothstep(.0,.25,noise(p*1.5+float(i)*2.9)), m=0.; line(w,a,(b.x-.5)*1.,.012+.016*b.y,m,g,-1.7*seg); l=max(l,m*seg); } c*=1.-.22*l; float r=0.; for(int i=0;i<10;i++){ vec3 b=h33(ivec3(i,4,4),80+uK); r+=rays(p,normalize(h33(ivec3(i,5,2),80+uK)*2.-1.),5.+12.*b.x*b.x,i); } c+=vec3(.28)*min(r,1.)*(uK==15?.25:1.); if(uK==15) c+=vec3(.35)*exp(-pow((arc(p,at(0.,8.))-7.)/1.8,2.));
  } else if(uK==18){ // 트리톤: 분홍빛 남극 얼음과 검은 줄, 멜론 껍질 같은 북쪽 땅
    vec3 qq=p*13.+n1.yzw*.35; ivec3 o=ivec3(floor(qq)); float d1=9., d2=9.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){ ivec3 v=o+ivec3(i,j,k); float d=distance(qq,vec3(v)+h33(v,60)); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; } float rim=smoothstep(.22,.0,d2-d1), cap=smoothstep(.02,-.10,p.z+.13*n1.x+.05*n2.x); c=mix(mix(vec3(.60,.545,.49),vec3(.50,.52,.50),smoothstep(-.3,.4,n1.x))*(1.+.13*rim),vec3(.78,.63,.57)*(1.+.22*n2.x+.20*n1.x),cap); g=n2.yzw*.12*(1.-cap*.6); 
    vec3 s2=p*13.+vec3(.04,.02,.0); g+=normalize(p-(vec3(o)+.5)/13.)*(rim*.0); float st=0.; for(int i=0;i<34;i++){ vec3 b=h33(ivec3(i,2,8),91); vec3 C=at(b.x*360.,-12.-55.*b.y), e=normalize(cross(vec3(.0,.0,1.),C)), f=cross(C,e), d=p-C; float x=dot(d,normalize(e+f*.5)), y=dot(d,normalize(f-e*.5)); st=max(st,smoothstep(.0,.015,x)*smoothstep(.10+.1*b.z,.0,x)*exp(-pow(y/(.006+x*.10),2.))); } c*=1.-.55*st*cap; vec4 k2=noised(p*26.); g+=k2.yzw*.18*(1.-cap);
  } else if(uK==20){ // 명왕성: 하트 모양의 질소 얼음 벌판, 붉은 적도, 누런 북극
    vec3 tan_=vec3(.52,.385,.265), red=vec3(.17,.070,.038); c=mix(tan_,vec3(.62,.52,.40),smoothstep(-.3,.5,n1.x+.3*n2.x)); float la=asin(p.z)*180./PI, lo=atan(p.y,p.x)*180./PI; if(lo<0.) lo+=360.; float eq=exp(-pow((la+9.+7.*n1.x)/11.,2.)); float cth=smoothstep(.15,.6,eq*(.55+.8*smoothstep(150.,120.,lo)*smoothstep(35.,60.,lo)+.35*smoothstep(215.,235.,lo)*smoothstep(360.,330.,lo))+.25*n2.x); c=mix(c,red*(1.+.5*n2.x),cth); c=mix(c,vec3(.58,.43,.26),smoothstep(55.,78.,la+8.*n1.x)*.8);
    // 하트: 왼쪽 잎은 매끈한 벌판, 오른쪽 잎은 울퉁불퉁한 밝은 고원
    vec3 H=at(180.,18.), e=vec3(0.,-1.,0.), f=normalize(cross(H,e)); vec2 h=vec2(dot(p,e),dot(p,f))/.42; h+=n1.yz*.020+n2.x*vec2(.05,.04); h.x*=h.x<0.?1.02:.86; h.y+=.10*h.x; float hy=h.y*1.02-.70*sqrt(abs(h.x)+.02)+.10, ht=smoothstep(1.03,.95,sqrt(h.x*h.x+hy*hy*1.0)+.045*n2.x)*step(0.,dot(p,H)); float left=ht*smoothstep(.10,-.02,h.x+.05*n2.x); c=mix(c,vec3(.82,.73,.61)*(1.+.12*n2.x),ht*mix(.72+.30*n2.x,1.,left)); 
    vec3 qq=p*26.; ivec3 o=ivec3(floor(qq)); float d1=9., d2=9.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){ ivec3 v=o+ivec3(i,j,k); float d=distance(qq,vec3(v)+h33(v,60)); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; } c=mix(c,vec3(.97,.93,.86)*(1.-.13*smoothstep(.10,.0,d2-d1)),left); g*=1.-.95*left; vec4 mt=noised(p*40.); float edge=ht*(1.-left)*.6+smoothstep(.0,.5,left)*smoothstep(1.,.5,left); g+=mt.yzw*.20*edge+n2.yzw*.10*(1.-left);
  } else if(uK==21){ // 카론: 붉은 북극과 적도의 협곡
    c=mix(c,vec3(.36,.20,.14),smoothstep(62.,82.,asin(p.z)*180./PI+7.*n2.x)*.85); float l=0.; line(p+.05*n1.yzw*.4,normalize(vec3(.05,.08,1.)),.06,.028,l,g,-.9); c*=1.-.15*l; g*=1.-.35*smoothstep(.0,-.2,p.z);
  } else if(uK==22){ // 세레스: 오카토르의 밝은 점과 아후나산
    float oc=arc(p,at(-121.,20.)); vec3 d=normalize(p-at(-121.,20.)+1e-5); float t=oc/5.6; g=mix(g,d*(t<1.?3.*t*t*(1.-smoothstep(.85,1.,t)):-1.3*exp(-(t-1.)*4.))*.9,smoothstep(1.7,1.1,t)); c=mix(c,vec3(.95,.96,.97),smoothstep(1.0,.4,oc+.3*n2.x)+smoothstep(.8,.3,arc(p,at(-117.6,20.2))+.4*n2.x)*.8); c+=vec3(.05,.055,.065)*exp(-pow(t/1.6,2.)); float ah=arc(p,at(-44.,-10.5)); g+=normalize(p-at(-44.,-10.5)+1e-5)*-1.5*exp(-pow((ah-1.4)/.7,2.)); c+=.10*exp(-ah*ah/1.5);
  } else if(uK==23){ // 베스타: 남극의 큰 분지와 적도의 홈
    float t=arc(p,at(-59.,-75.))/50.; vec3 d=normalize(p-at(-59.,-75.)+1e-5); g*=mix(.45,1.,smoothstep(.8,1.1,t)); g+=d*(t<1.?2.2*t*(1.-smoothstep(.9,1.,t)):-1.1*exp(-(t-1.)*7.))*.45-d*1.2*smoothstep(.35,.15,t)*smoothstep(.0,.08,t); g+=normalize(vec3(.35,.2,1.))*sin(dot(p,normalize(vec3(.35,.2,1.)))*70.)*.35*smoothstep(.22,.08,abs(dot(p,normalize(vec3(.35,.2,1.)))-.08)); c*=1.+.35*smoothstep(1.,.5,t)*(.5+n2.x);
  } else if(uK==24){ c=mix(c,vec3(.50,.27,.20),smoothstep(28.,18.,arc(p,at(60.,10.))+9.*n1.x)*.75); }
  c=clamp(c,.012,1.); }
`;
// 구름 천체. 띠의 속도와 소용돌이를 따라 거꾸로 거슬러 올라가, 처음 자리의 무늬를 읽는다. 번지지 않고 실처럼 감긴 무늬가 된다
const GAS = `
uniform sampler2D uRamp; uniform int uK; uniform int uSteps; uniform vec4 uV[24]; uniform vec4 uF;   // uV: 소용돌이의 중심과 반지름[도](부호는 도는 방향)   uF: 띠의 빠르기, 잔소용돌이, 그 크기, 새겨진 무늬
vec4 ramp(float la){ return texture2D(uRamp,vec2(la/180.+.5,.5)); }
float jet(float la){ if(uK==0) return sin(la*.42+.6)*exp(-la*la/2600.)+.9*exp(-la*la/70.); if(uK==1) return sin(la*.33)*.6*exp(-la*la/3600.)+1.6*exp(-la*la/160.); if(uK==4) return -.7*cos(la*.0165)-.45*cos(la*.05); return sin(la*.11)*.5; }
vec3 flow(vec3 p){ float la=asin(clamp(p.z,-1.,1.))*180./PI; vec3 east=vec3(-p.y,p.x,0.), v=east*jet(la)*uF.x; float calm=1.; vec3 w=vec3(0.);
  for(int i=0;i<24;i++){ if(uV[i].w==0.) break; vec3 c=uV[i].xyz, d=p-c; d.z*=1.35; float R=abs(uV[i].w)*PI/180., t=length(d)/R; if(t<2.4){ float k=smoothstep(2.4,.9,t); calm*=1.-.92*k; w+=cross(c,p)*sign(uV[i].w)*2.1*smoothstep(0.,.5,t)*exp(-pow(max(t-.75,0.)/.62,2.)); } }
  vec4 a=noised(p*uF.z), b=noised(p*uF.z*2.3+5.); return v*calm+w+cross(p,a.yzw+b.yzw*.8)*uF.y*(.35+.65*calm); }
vec3 back(vec3 p){ for(int i=0;i<uSteps;i++) p=normalize(p-flow(p)*.0052); return p; }
void gas(vec3 p, out vec3 c, out float a){ a=1.; vec3 q=back(p); float la=asin(clamp(q.z,-1.,1.))*180./PI, l0=asin(clamp(p.z,-1.,1.))*180./PI; vec4 n=fbm(q*vec3(4.,4.,22.),5), m=fbm(q*vec3(9.,9.,60.)+3.,5), f=fbm(q*30.,3);
  if(uK==1){ float lo=atan(p.y,p.x), hx=l0+1.35*cos(lo*6.)*smoothstep(8.,1.,abs(l0-77.)); la=mix(la,hx,smoothstep(66.,72.,l0)); }
  float w=n.x*1.9+m.x*.7; c=ramp(la+w*uF.w).rgb; c*=c*(1.+(m.x*.16+n.x*.10+f.x*.05)*min(1.,uF.w*1.1));
  if(uK==0){ // 목성: 대적반과 흰 타원, 적도의 푸른 자락
    vec3 G=uV[0].xyz; vec3 d=q-G; d.z*=1.35; float t=length(d)/(uV[0].w*PI/180.); d=p-G; d.z*=1.35; float t0=length(d)/(uV[0].w*PI/180.); c=mix(c,vec3(.80,.72,.60),smoothstep(1.75,1.35,t0)*.65); vec3 red=mix(vec3(.62,.20,.085),vec3(.74,.36,.20),smoothstep(-.4,.5,n.x+m.x*.6+sin(t*17.)*.25)); c=mix(c,red,smoothstep(1.06,.93,t0+.05*m.x)); c*=1.-.25*exp(-pow((t0-1.08)/.07,2.));
    for(int i=1;i<24;i++){ if(uV[i].w==0.) break; d=p-uV[i].xyz; d.z*=1.3; float r=length(d)/(abs(uV[i].w)*PI/180.); if(r<1.6){ bool dark=uV[i].z>.18&&uV[i].z<.32; c=mix(c,dark?vec3(.30,.15,.085):vec3(.88,.84,.77),smoothstep(1.,.8,r+.10*m.x)*.85); c*=1.-.18*exp(-pow((r-1.05)/.12,2.)); } }
    float fe=exp(-pow((la-6.5)/2.6,2.))*smoothstep(.02,.5,noise(vec3(q.xy*4.2,1.))+.25*n.x); c=mix(c,vec3(.33,.37,.42),fe*.62); }
  if(uK==1){ c=mix(c,vec3(.42,.47,.44),smoothstep(70.,79.,la)*.45); }
  if(uK==3){ // 해왕성: 대흑점(1989년에 본 것)과 새털구름
    vec3 d=p-uV[0].xyz; d.z*=1.6; float t=length(d)/(uV[0].w*PI/180.); c*=1.-.42*smoothstep(1.15,.6,t+.08*n.x); float ci=smoothstep(.16,.55,noise(q*vec3(3.5,3.5,34.)+2.)+.35*noise(q*vec3(14.,14.,120.)))*(exp(-pow((l0+27.-8.*smoothstep(1.6,.8,t))/4.,2.))*(.35+.8*smoothstep(2.6,1.2,t))+.55*exp(-pow((l0+42.)/4.,2.))+.40*exp(-pow((l0-28.)/6.,2.))); c=mix(c,vec3(.86,.92,.97),clamp(ci,0.,.85)); }
  if(uK==4){ float y=noise(q*vec3(2.2,2.2,3.4)+1.)+.6*n.x; c*=.95+.085*y; c=mix(c,c*vec3(.96,.90,.78),smoothstep(-.1,.5,y)); }
  if(uK==6){ // 지구의 구름: 적도 수렴대의 뭉게구름 떼, 중위도 저기압의 쉼표 구름, 바다의 층적운, 엷은 새털구름을 따로 만들어 겹친다
    // 저기압 둘레는 안쪽일수록 많이 감아 무늬가 바람을 따라 휘게 한다
    for(int i=0;i<24;i++){ if(uV[i].w==0.) break; vec3 m=uV[i].xyz; if(abs(m.z)<.5) continue; float r=length(p-m)/(abs(uV[i].w)*PI/180.); if(r>4.) continue; float w=-sign(m.z)*2.1*exp(-1.05*r)*smoothstep(4.,2.5,r); q=q*cos(w)+cross(m,q)*sin(w)+m*dot(m,q)*(1.-cos(w)); }
    vec4 A=fbm(q*1.9+2.,5), B=fbm(q*6.3+5.,6); float z=abs(l0), lon=atan(p.y,p.x), C=fbm(normalize(p+(q-p)*.45)*22.+B.yzw*.01,6).x, D=fbm(p*105.+3.,4).x, tex=C+.45*D, pf=0., cel=0.;
    { float g=1.35; vec3 x=q*15.+A.yzw*.12; for(int i=0;i<5;i++){ pf+=g*abs(noise(x)); g*=.55; x=x*2.09+3.1; } g=1.6; x=p*84.+B.yzw*.07+C; for(int i=0;i<3;i++){ cel+=g*abs(noise(x)); g*=.5; x=x*2.1+1.7; } }
    // 적도 수렴대와 열대의 구름 떼. 꼭대기에서 퍼진 엷은 구름이 둘레를 두른다
    float cz=5.+4.*sin(lon*2.+.6)+2.5*sin(lon*5.+2.), wet=exp(-pow((l0-cz)/5.,2.))+.50*exp(-pow((l0+9.+4.*sin(lon+2.))/9.,2.))*smoothstep(-.2,.5,sin(lon*1.5+.4)), cl=wet*.50+B.x*.95+A.x*.70+.22*C-.30;
    a=smoothstep(.0,.50,cl)*(.26+.52*smoothstep(.10,.85,pf+.35*D+.25*C)+.20*smoothstep(.3,.9,cl+.4*tex)); a=max(a,.26*smoothstep(-.22,.22,cl)*smoothstep(-.3,.6,tex+.3)*smoothstep(34.,18.,z));
    // 중위도의 넓은 구름밭
    float mid=exp(-pow((z-(p.z<0.?57.:54.))/(p.z<0.?12.:13.),2.))*(p.z<0.?1.:.70), st=smoothstep(.02,.72,mid*.50+A.x*.75+B.x*.75+.34*C-.12); a=max(a,st*(.34+.58*smoothstep(-.35,.55,tex+.4*pf-.1))*smoothstep(22.,36.,z)); a=max(a,smoothstep(.05,.60,A.x*.6+B.x*.8+.35*C-.02)*smoothstep(62.,74.,z)*.55);
    // 아열대 바다의 층적운과 흩어진 조각구름
    float dry=exp(-pow((z-23.)/8.,2.)), deck=0.; vec3 S[5]; S[0]=at(-84.,-17.); S[1]=at(3.,-15.); S[2]=at(-129.,29.); S[3]=at(103.,-29.); S[4]=at(-27.,29.); for(int i=0;i<5;i++) deck=max(deck,smoothstep(15.,1.,arc(p,S[i])+15.*A.x+13.*B.x+7.*C)); a=max(a*(1.-.6*dry),deck*(.30+.40*smoothstep(.10,.75,cel+.35*D)));
    float bits=smoothstep(.0,.55,noise(q*4.2+8.)+.7*B.x+.3*C); a=max(a,bits*smoothstep(.10,.50,D+.25*cel)*.52*smoothstep(60.,42.,z));
    // 저기압. 구름 머리가 중심의 극 쪽을 감싸고, 한랭 전선이 동쪽에서 적도 쪽으로 길게 끌린다. 전선 뒤의 찬 공기에는 알갱이 구름이 깔린다
    for(int i=0;i<24;i++){ if(uV[i].w==0.) break; vec3 m=uV[i].xyz, e=p-m, ee=normalize(vec3(-m.y,m.x,0.)), nn=cross(m,ee)*sign(m.z); float r=length(e)/(abs(uV[i].w)*PI/180.), th=atan(dot(e,nn),dot(e,ee));
      if(abs(m.z)<.5){ if(r<2.){ float u=max(r,.02), ph=th*2.+5.5*log(u+.12)+1.6*A.x+1.2*B.x+.9*C, arm=.5+.5*sin(ph), disk=smoothstep(1.6,.30,u+.30*B.x+.25*C)*(.42+.50*arm*smoothstep(.15,.6,u)+.70*smoothstep(.55,.15,u)); a=mix(a,max(a*.35,clamp(disk*(.88+.35*tex),0.,1.)),smoothstep(2.,1.2,r)); a*=smoothstep(.026,.060,r); } continue; }
      if(r>3.2) continue; float hh=fract(float(i)*.618), h2=fract(float(i)*.377+.3), pw=.45+.55*h2, rr=max(r,.05), d=th+.35+1.1*(hh-.5)+(.85+1.15*h2)*log(rr); d=(fract(d/(2.*PI)+.5)-.5)*2.*PI*rr*.55+.17*A.x+.30*B.x+.16*C;
      float wd=mix(.36,.13+.12*hh,smoothstep(.3,2.,r))*(1.+1.1*B.x), band=smoothstep(-wd*.75,-wd*.15,d)*smoothstep(wd*2.1,wd*.2,d)*smoothstep(2.2+.9*hh,.9+.7*hh,r+1.1*B.x)*smoothstep(.02,.22,r);
      float cold=smoothstep(-.05,-.35,d)*smoothstep(-1.5,-.8,d)*smoothstep(2.2,1.2,r), warm=smoothstep(.0,.25,d)*smoothstep(1.0,.3,d)*smoothstep(2.6,1.2,r); a=mix(a,a*.35+.42*smoothstep(.30,.75,cel+.3*D),cold*.8*pw); a=max(a,pw*band*(.62+.42*smoothstep(-.45,.5,tex+.3*pf))); a=max(a,warm*.38*smoothstep(-.35,.5,tex)); }
    // 새털구름: 바람을 따라 늘어난 엷은 결
    vec3 cu=q+.09*A.yzw*.4; float fib=noise(vec3(cu.xy*6.,cu.z*34.)+B.yzw*.04)+.6*noise(vec3(cu.xy*15.,cu.z*90.)+C)+.35*noise(vec3(cu.xy*40.,cu.z*230.)), ci=smoothstep(-.05,.75,fib+.18)*smoothstep(.08,.60,noise(q*2.7+20.)+.45*B.x+.12); a=1.-(1.-clamp(a,0.,1.))*(1.-.32*ci); c=vec3(clamp(a,0.,1.)); }
  c=clamp(c,0.,1.); }
`;
// 은하수. 은하 북극과 중심의 방향은 공개된 값(적도 좌표), 무늬는 만든 것
const SKY = `
void sky(vec3 e, out vec3 c){ vec3 gp=vec3(-.8676,-.1981,.4560), gc=vec3(-.0549,-.8734,-.4839), gx=cross(gp,gc); float b=asin(dot(e,gp)), l=atan(dot(e,gx),dot(e,gc)), cen=exp(-l*l*.75); vec4 n=fbm(e*3.,6), m=fbm(e*9.+4.,6), f=fbm(e*34.+8.,4);
  float w=.085+.055*cen, bb=b+.018*sin(l*1.1+1.)+.020*n.x; float disk=exp(-pow(abs(bb)/w,1.25)), bulge=exp(-(l*l*7.+b*b*22.)); float dens=disk*(.34+.40*cen+.12*cos(l*2.-1.4))+bulge*.85; dens*=.72+.55*m.x+.30*f.x;
  float rx=bb-.012+.05*m.x+.03*n.x, rift=exp(-pow(rx/(.020+.026*cen),2.))*smoothstep(2.4,1.0,abs(l-.15))*smoothstep(-.35,.25,n.x+.6*m.x+.25)+.55*exp(-pow((rx-.07*cen-.03)/.02,2.))*smoothstep(.0,.45,m.x)*disk+.6*smoothstep(.12,.5,m.x+.4*f.x)*disk; dens*=1.-.90*clamp(rift,0.,1.);
  c=mix(vec3(.50,.60,.84),vec3(1.,.80,.58),clamp(cen*.75+bulge*.4,0.,1.))*max(dens,0.); c+=vec3(.85,.16,.24)*disk*smoothstep(.40,.72,noise(e*13.+3.)+.35*noise(e*31.))*.22;
  vec3 A=at(80.,-69.), B=at(13.,-73.); float q=arc(e,A), r=arc(e,B); c+=vec3(.58,.62,.78)*(exp(-pow((q+1.4*m.x+f.x)/2.3,2.))*.55+exp(-pow((q+2.*m.x)/4.6,2.))*.16+exp(-pow((r+.8*m.x)/1.5,2.))*.32); c+=vec3(.7,.66,.6)*exp(-pow(arc(e,at(10.7,41.3))/.7,2.))*.35;
  c=max(c,0.); }
`;
const FACE = `uniform vec4 uFace; uniform float uSize; uniform int uWhat; out vec4 o;
vec3 dirOf(){ vec2 s=gl_FragCoord.xy/uSize*2.-1.; int f=int(uFace.x); return normalize(f==0?vec3(1.,-s.y,-s.x):f==1?vec3(-1.,-s.y,s.x):f==2?vec3(s.x,1.,s.y):f==3?vec3(s.x,-1.,-s.y):f==4?vec3(s.x,-s.y,1.):vec3(-s.x,-s.y,-1.)); }\n`;
const raw = (uniforms, fragmentShader) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uFace: { value: new THREE.Vector4() }, uSize: { value: 1 }, uWhat: { value: 0 }, ...uniforms }, vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D;\n#define texture2D texture\n' + NOISE + FACE + fragmentShader });

// 천체마다의 값. [빛깔 둘, 충돌구 깊이, 충돌구 빈도, 땅의 기복, 난수]
const V = (r, g, b) => new THREE.Vector3(r, g, b), T = { 0: [V(.30, .28, .26), V(.40, .37, .335), 1, .62, 1, 3], 1: [V(.4, .4, .4), V(.5, .5, .5), .22, .5, .6, 5], 2: [V(.5, .3, .2), V(.5, .3, .2), 0, 0, .8, 8], 3: [V(.8, .7, .3), V(.8, .7, .3), 0, 0, 1.1, 11], 4: [V(.8, .8, .7), V(.9, .9, .8), 0, 0, .7, 13], 5: [V(.4, .4, .4), V(.5, .5, .5), .5, .42, .6, 17], 6: [V(.2, .2, .2), V(.3, .3, .3), .8, .85, .6, 19], 7: [V(.60, .60, .60), V(.70, .70, .70), 1.2, .9, 1, 23], 8: [V(.88, .90, .92), V(.95, .96, .97), .8, .6, .5, 29], 9: [V(.76, .76, .75), V(.86, .86, .85), 1, .85, .8, 31], 10: [V(.62, .62, .62), V(.74, .74, .73), 1, .75, .8, 37], 11: [V(.60, .59, .57), V(.72, .71, .69), 1, .9, .8, 41], 12: [V(.7, .7, .7), V(.8, .8, .8), 1, .85, 1, 43],
  13: [V(.52, .52, .53), V(.63, .63, .64), .8, .7, 1, 47], 14: [V(.56, .555, .54), V(.68, .67, .65), .8, .6, .8, 53], 15: [V(.22, .22, .225), V(.28, .28, .28), 1, .9, .8, 59], 16: [V(.43, .41, .39), V(.53, .50, .47), .9, .8, .8, 61], 17: [V(.36, .32, .29), V(.47, .43, .39), 1, .9, .8, 67], 18: [V(.6, .55, .5), V(.6, .55, .5), .12, .2, .5, 71], 20: [V(.6, .5, .4), V(.7, .6, .5), .5, .35, .9, 73], 21: [V(.40, .385, .37), V(.50, .48, .455), .8, .6, .9, 79], 22: [V(.20, .195, .19), V(.27, .26, .25), 1, .8, .8, 83], 23: [V(.42, .39, .34), V(.56, .52, .46), 1.1, .8, .8, 89], 24: [V(.80, .80, .79), V(.88, .88, .87), .6, .5, .6, 97], 25: [V(.62, .44, .32), V(.78, .62, .50), .6, .5, .6, 101], 26: [V(.84, .84, .83), V(.92, .92, .91), .5, .5, .5, 103] };
// 위도에 따른 띠의 빛깔: [위도, 0~255의 빛깔]
const RAMP = {
  0: [[-90, 118, 112, 108], [-66, 132, 124, 116], [-55, 158, 144, 128], [-47, 138, 122, 106], [-41, 186, 172, 152], [-36, 160, 136, 114], [-32, 196, 180, 156], [-28, 214, 200, 176], [-24, 224, 212, 190], [-20.5, 206, 180, 146], [-19, 146, 96, 66], [-16, 160, 108, 74], [-13.5, 190, 144, 106], [-11, 150, 98, 66], [-8, 158, 110, 78], [-6, 220, 202, 170], [-1, 234, 222, 194], [4, 232, 216, 184], [7, 196, 170, 134], [9, 136, 84, 54], [13, 150, 92, 58], [16.5, 168, 116, 78], [19, 214, 192, 158], [23, 230, 220, 198], [26, 188, 150, 112], [29, 170, 126, 92], [32, 206, 188, 160], [37, 186, 166, 140], [41, 160, 138, 116], [47, 178, 162, 142], [54, 146, 134, 120], [66, 126, 120, 114], [90, 110, 108, 106]],
  1: [[-90, 150, 140, 116], [-70, 172, 158, 126], [-60, 190, 172, 132], [-48, 204, 184, 140], [-40, 196, 172, 126], [-32, 214, 192, 146], [-24, 204, 178, 130], [-18, 214, 188, 140], [-10, 232, 210, 164], [0, 240, 222, 180], [8, 234, 212, 166], [16, 214, 186, 138], [22, 204, 176, 128], [30, 216, 192, 144], [38, 202, 178, 132], [46, 208, 186, 144], [56, 190, 174, 138], [66, 172, 164, 136], [76, 150, 154, 138], [90, 124, 134, 126]],
  2: [[-90, 176, 214, 218], [-50, 162, 208, 216], [0, 150, 201, 213], [35, 160, 208, 217], [55, 186, 222, 226], [90, 204, 231, 233]], 3: [[-90, 118, 164, 200], [-70, 96, 146, 200], [-50, 84, 134, 196], [-30, 92, 144, 206], [-10, 86, 138, 202], [10, 90, 143, 204], [30, 82, 132, 194], [50, 92, 143, 198], [90, 112, 160, 202]],
  4: [[-90, 232, 214, 172], [-55, 238, 222, 184], [0, 244, 230, 196], [55, 238, 221, 182], [90, 230, 211, 168]], 5: [[-90, 206, 140, 58], [-20, 214, 148, 62], [15, 210, 143, 60], [50, 200, 132, 54], [68, 176, 112, 48], [90, 164, 104, 46]], 6: [[-90, 255, 255, 255], [90, 255, 255, 255]]
};
const spin = (lon, lat, r) => { lon *= Math.PI / 180; lat *= Math.PI / 180; return new THREE.Vector4(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat), r); };
// 소용돌이 [경도, 위도, 반지름]. 음수는 시계 방향
const EDDY = {
  0: [[-60, -22.5, 8.6], [-42, -33.5, 2.6], [-12, -40.5, 2.2], [14, -40.5, 2.1], [41, -40.5, 2.2], [70, -40.5, 2], [98, -40.5, 2.2], [128, -40.5, 2], [158, -40.5, 2.1], [-160, -40.5, 1.9], [88, -33, 2.4], [-130, 14.5, -2], [-20, 15, -2.2], [55, 14.5, -1.9], [130, 41, -2.2], [-85, 41, -1.9], [20, 52, -2.4], [170, -53, 2.6], [-100, -54, 2.3], [60, -56, 2.2], [-20, 61, -2.3]],
  1: [[40, 41, -2.2], [-120, 35, -1.8], [150, -38, 2], [-40, -52, 2.1], [90, 57, -1.8]], 2: [], 3: [[30, -20, 9], [-60, -53, 3.4], [150, 34, -3]], 4: [], 5: [],
  6: [[137, 19, 4.6], [-152, 44, 11.5], [-38, 54, 9], [12, 62, 6], [172, 38, 7], [-84, 47, 6], [84, 58, 8.5], [-116, 57, 4.5], [-132, -47, -12], [-84, -58, -6.5], [-33, -41, -7.5], [14, -55, -12.5], [70, -42, -6], [104, -56, -9], [160, -46, -10.5], [-175, -60, -5.5]]
};
const FLOW = { 0: [1, .30, 13, 1.5, 58], 1: [.7, .12, 14, .7, 46], 2: [.3, .02, 6, .3, 10], 3: [.5, .10, 9, 1.1, 40], 4: [1.5, .16, 3.2, .8, 60], 5: [.3, .05, 5, .5, 14], 6: [.35, .075, 4.1, 0, 26] };
function rampTex(R) { const n = 512, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const la = i / (n - 1) * 180 - 90; let k = 0; while (k < R.length - 2 && la > R[k + 1][0]) k++; const a = R[k], b = R[k + 1], u = Math.min(1, Math.max(0, (la - a[0]) / (b[0] - a[0]))), s = u * u * (3 - 2 * u); for (let c = 0; c < 3; c++) d[i * 4 + c] = 255 * Math.pow((a[c + 1] + (b[c + 1] - a[c + 1]) * s) / 255, 2.2 / 2); d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, n, 1); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

// 회색 그림을 한 채널 텍스처로
export async function gray(url, { flip = true, mips = true } = {}) { const im = await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(im); t.format = THREE.RedFormat; t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; }

export class Skins {
  constructor(renderer) {
    this.r = renderer; this.quad = new FullScreenQuad(); this.jobs = []; const one = { value: null };
    this.rock = raw({ uMap: { value: null }, uHigh: one, uK: { value: 0 }, uTop: { value: 9 }, uA: { value: null }, uB: { value: null }, uP: { value: new THREE.Vector4() } }, EQUI + CRATER + ROCK + 'void main(){ vec3 p=dirOf(), c, g; rock(p,c,g); if(uWhat==0) o=vec4(sqrt(c),1.); else { g-=p*dot(p,g); o=vec4((normalize(p-g)-p)*.75+.502,1.);   /* 공의 법선에서 벗어난 만큼만 적는다 */ } }');
    this.gas = raw({ uRamp: { value: null }, uK: { value: 0 }, uSteps: { value: 40 }, uV: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) }, uF: { value: new THREE.Vector4() } }, GAS + 'void main(){ vec3 c; float a; gas(dirOf(),c,a); o=vec4(sqrt(c),a); }');
    this.sky = raw({}, SKY + 'void main(){ vec3 c; sky(dirOf(),c); o=vec4(sqrt(c),1.); }'); this.ramps = {};
  }
  async load() { [this.moon, this.mars, this.high] = await Promise.all([gray(moonURL), gray(marsURL), gray(marsHeightURL)]); this.rock.uniforms.uHigh.value = this.high; }
  target(size) { const t = new THREE.WebGLCubeRenderTarget(size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter  }); t.texture.anisotropy = 4; t.texture.generateMipmaps = false; return t; }
  // 할 일 목록: 면 하나를 굽는 함수들
  plan(b, size) {
    const list = [], gas = b.kind === 'gas' || b.kind === 'earth', k = b.kind === 'earth' ? 6 : b.k, color = this.target(size), normal = gas ? null : this.target(size), mat = b.kind === 'sky' ? this.sky : gas ? this.gas : this.rock, u = mat.uniforms;
    const set = () => { u.uSize.value = size; if (b.kind === 'sky') return; u.uK.value = k; if (gas) { const F = FLOW[k]; u.uF.value.fromArray(F); u.uSteps.value = size > 300 ? F[4] : Math.min(F[4], 30); u.uRamp.value = this.ramps[k] ??= rampTex(RAMP[k]); for (let i = 0; i < 24; i++) EDDY[k][i] ? u.uV.value[i].copy(spin(...EDDY[k][i])) : u.uV.value[i].set(0, 0, 0, 0); } else { const t = T[k]; u.uA.value = t[0]; u.uB.value = t[1]; u.uP.value.set(...t.slice(2)); u.uTop.value = size / 9; u.uMap.value = k === 1 ? this.moon : this.mars; } };
    // 큰 그림은 무거우므로 면 하나를 여러 줄로 나눠 굽는다
    const cut = size < 300 ? 1 : 8; for (const [w, t] of [[0, color], [1, normal]]) if (t) for (let f = 0; f < 6; f++) for (let c = 0; c < cut; c++) list.push(() => { set(); u.uWhat.value = w; u.uFace.value.x = f; t.texture.generateMipmaps = f === 5 && c === cut - 1; t.scissorTest = cut > 1; t.scissor.set(0, size * c / cut, size, size / cut); this.quad.material = mat; const was = this.r.getRenderTarget(); this.r.setRenderTarget(t, f); this.quad.render(this.r); this.r.setRenderTarget(was); });
    return { list, done: { color: color.texture, normal: normal?.texture, size, free() { color.dispose(); normal?.dispose(); } } };
  }
  bake(b, size) { const { list, done } = this.plan(b, size); list.forEach(f => f()); return done; }
  // 가까워진 천체를 크게 굽는다. 화면마다 한 번 부르면 일을 하나씩 한다. big: 크게 구워 둔 천체(최근에 쓴 순서)
  want(b, small) { if (b.skin.size >= b.res || this.jobs.some(j => j.b === b)) return; const p = this.plan(b, b.res); this.jobs.push({ b, small, ...p }); }
  step(n = 1) { while (n-- > 0 && this.jobs.length) { const j = this.jobs[0]; j.list.shift()(); if (!j.list.length) { this.jobs.shift(); j.b.small = j.b.skin; j.b.skin = j.done; j.b.used = performance.now(); return j.b; } } return null; }
}
