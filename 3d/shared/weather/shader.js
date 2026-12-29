// 날씨의 GLSL. weather.js가 날씨를 고른 동안에만 재질에 끼워 넣는다. 이름은 모두 wx로 시작해 페이지의 것과 겹치지 않는다
//   uWxA: 구름, 어두움, 젖음, 쌓임   uWxB: 비, 눈, 안개, 무지개   uWxC: 흐른 시간[초], 안개의 짙기[1/m], 먼 곳이 뿌연 정도[1/m], 1단위의 미터
//   되풀이의 횟수는 숫자로 적는다. 유니폼으로 횟수를 정하면 매 장 1~4ms가 더 들었다   uWxN.y: 비칠 것을 찾는 걸음 수   uWxD: 젖은 면에 비친 하늘에 곱할 값, 깊이 맵이 덮는 거리[m], 등불의 정도, 안개의 두께[m]   uWxE: 지평선에 남은 노을빛   uWxT: 시가지 쪽(x, z)과 그 불빛의 세기, 안개가 깔리는 바닥의 높이[m]
//   uWxS, uWxSM: 위에서 내려다본 깊이 맵과 그 자리   uWxP, uWxPM: 앞 장의 화면(rgb)과 깊이[단위](a), 앞 장의 카메라   uWxK: 재질마다의 웅덩이의 양
const need = (f, kind, n) => new RegExp(`uniform[^;]*\\b${n}\\b`).test(f) ? '' : `uniform ${kind} ${n}; `;
export const shared = f => need(f, 'sampler2D', 'uN') + ['uSun', 'uHor', 'uZen', 'uGlow'].map(n => need(f, 'vec3', n)).join('') + 'uniform vec4 uWxA,uWxB,uWxC,uWxD,uWxT; uniform vec3 uWxE; uniform ivec2 uWxN;\n';
export const HASH = 'float wxh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }\n';

// 먼 곳이 묻히는 빛깔. 하늘의 지평선과 같은 값이라 산과 하늘이 이어진다. 안개의 짙기는 바닥에 깔린 층을 시선을 따라 더한 것이다
//   wide: 몇 km를 한눈에 보는 페이지. 안개가 짙고 옅은 덩어리를 땅에 붙여 크게 그린다
const H = 'uWxD.w', WIDE = 'if(d>400.) n=mix(n,texture2D(uN,w.xz*k*.00041+uWxC.x*vec2(.0004,.0002)).r*.5+texture2D(uN,w.zx*k*.00013-uWxC.x*vec2(.0001,.0002)).g*.5,smoothstep(400.,1800.,d)); ';
// 무지개 쪽의 먼 산은 물러가는 비에 묻힌다
const SHOWER = ' if(uWxB.w>.001) t+=uWxB.w*wxBack(v)*2.8*smoothstep(4500.,19000.,d);', GREY = '\n  if(uWxB.w>.001) c=mix(c,dot(uHor,vec3(.25,.6,.15))*vec3(.27,.32,.41)*1.02,uWxB.w*wxBack(v)*.92);';
export const AIR = wide => `float wxBack(vec3 v){ return smoothstep(.30,-.55,dot(normalize(v.xz+1e-5),normalize(uSun.xz+1e-5))); }      // 해의 반대쪽인 정도
vec3 wxLow(vec3 v){ vec2 h=normalize(v.xz+1e-5); return uWxE*(.42+.58*pow(max(dot(h,normalize(uSun.xz+1e-5)),0.),2.))+vec3(.085,.062,.044)*uWxT.z*(.12+.88*smoothstep(-.5,.9,dot(h,uWxT.xy))); }      // 지평선에 깔린 노을빛과 시가지의 불빛
vec3 wxCol(vec3 v){ float s=max(dot(v,uSun),0.); vec3 c=(uHor*.92+uGlow*(.05*pow(s,3.)+.16*pow(s,24.))*uWxB.z)*(1.-${wide ? '0.' : '.46'}*uWxB.w*wxBack(v));${wide ? GREY : ''} return c+wxLow(v)*${wide ? '.8*exp(-12.*max(v.y,0.))' : '.8'}; }
vec4 wxVeil(vec3 w){ vec3 v=w-cameraPosition; float l=length(v), k=uWxC.w, d=l*k, t=${wide ? '1.5*d*d*uWxC.z*uWxC.z' : 'd*uWxC.z'}; v/=max(l,1e-5);${wide ? SHOWER : ''}
  if(uWxC.y>0.){ float y0=max(cameraPosition.y*k-uWxT.w,0.), y1=max(w.y*k-uWxT.w,0.), a=exp(-y0/${H}), b=exp(-y1/${H}), m=abs(y1-y0)<.05?a:${H}*(a-b)/(y1-y0); vec2 q=(cameraPosition.xz+v.xz*min(l,90./k))*k; float n=texture2D(uN,q*.0052+uWxC.x*vec2(.0016,.0007)).r*.65+texture2D(uN,q*.017-uWxC.x*vec2(.0011,.0023)).g*.35; ${wide ? WIDE : ''}t+=d*m*uWxC.y*(.45+1.1*n); }
  return vec4(wxCol(v),1.-exp(-t)); }      // 가리는 빛깔과 그 정도
`;
// 하늘: 낮게 깔린 구름의 덩어리, 무지개, 지평선의 뿌연 띠
const G = (m, s) => `exp(-pow((s-${m})/${s},2.))`;
//   wide: 구름의 결이 지평선 가까이까지 보이고, 지평선 아래는 모형의 끝(페이지의 hazed가 uHor*.80에 묻는다)과 같은 빛깔에 같은 안개를 더해 이어 준다
const BELOW = `if(d.y<.012){ vec3 b=mix(uHor,uGlow,pow(max(dot(d,uSun),0.),5.)*.5)*.80; vec4 k=wxVeil(cameraPosition+d*min(max(cameraPosition.y-uWxT.w/uWxC.w,0.)/max(-d.y,1e-4),6e4/uWxC.w)); c=mix(c,mix(b,k.rgb,k.a),smoothstep(.012,-.03,d.y)); }\n  `;
export const SKY = wide => `vec3 wxRainbow(float s){ if(s<-.5||s>1.5) return vec3(0.); vec3 b=vec3(${G('.12', '.27')}+.30*${G('1.02', '.16')},.78*${G('.45', '.25')},.95*${G('.80', '.21')}); return mix(vec3(dot(b,vec3(.3,.5,.2))),b,1.18); }      // s: 0 빨강 ~ 1 보라. 맑은 빛깔이 되게 다른 빛을 조금 덜어 낸다
float wxMass(vec2 p){ vec2 q=p+(texture2D(uN,p*.021).rg-.5)*3.2; return texture2D(uN,q*.031).r*.50+texture2D(uN,q*.083+.3).g*.30+texture2D(uN,q*.24+.7).b*.14+texture2D(uN,q*.71+.1).r*.06; }
vec3 wxSky(vec3 c, vec3 d){ float y=max(d.y,0.), T=uWxC.x; vec2 p=d.xz/(y+${wide ? '.075' : '.16'})*.95+T*vec2(.0085,.0034); float n=.5, e=.5; if(uWxA.x+uWxB.w>.001) for(int i=0;i<2;i++){ e=wxMass(p+(uSun.xz*.35+normalize(d.xz+1e-4)*.55)*float(i)); if(i<1) n=e; }
  if(uWxA.x>.001){ float m=smoothstep(.50,.78,n), s=max(dot(d,uSun),0.), f=${wide ? 'smoothstep(-.005,.055,y)' : 'smoothstep(.015,.16,y)'};
    vec3 o=mix(uHor*.96,uZen,smoothstep(0.,.8,y)); o*=mix(1.,mix(1.17,.56-.08*uWxA.y,m)+clamp((e-n)*2.6,-.16,.30),f); o+=uGlow*.30*pow(s,6.)*(1.-uWxA.y)*(1.-.6*m); o+=wxLow(d)*exp(-y*${wide ? '15.' : '6.5'})*(1.25-.5*m*f);
    c=mix(c,max(o,0.),smoothstep(0.,.32,uWxA.x*1.5-.2-(1.-n)*.9)); }
  if(uWxB.w>.001){ float th=degrees(acos(clamp(dot(d,-uSun),-1.,1.))), back=wxBack(d), g=dot(uHor,vec3(.25,.6,.15));      // 해의 반대쪽에는 물러가는 비구름이 남아 있다
    vec3 k=g*vec3(.27,.32,.41)*(.35+1.*n); c=mix(c,k,uWxB.w*back*smoothstep(1.05,.25,y+.35*(1.-n))*.94);
    float on=uWxB.w*back*smoothstep(-.03,.05,d.y); c*=1.+on*(.26*smoothstep(40.8,39.,th)-.18*smoothstep(42.6,44.,th)*smoothstep(50.6,49.4,th));
    vec3 r=vec3(0.); for(int i=0;i<2;i++) r+=wxRainbow(i<1?(42.4-th)/1.85:(th-50.4)/2.9)*(i<1?1.:.20); c=max(c+r*mix(uHor,vec3(1.),.35)*on*(.17+.30*n),0.); }
  float t=uWxC.z*1700.*exp(-y*11.); if(uWxC.y>0.) t+=uWxC.y*${H}*exp(-max(cameraPosition.y*uWxC.w-uWxT.w,0.)/${H})/max(y,.012);
  c=mix(c,wxCol(d),1.-exp(-t)); ${wide ? BELOW : ''}return c; }
`;
// 비를 맞는 곳(1)과 가려진 곳(0). 깊이 맵 밖은 트인 곳으로 본다
export const OPEN = `uniform highp sampler2DShadow uWxS; uniform mat4 uWxSM;
float wxOpen(vec3 w){ vec3 p=(uWxSM*vec4(w,1.)).xyz; if(max(abs(p.x-.5),abs(p.y-.5))>.495||p.z>=1.) return 1.; return texture(uWxS,p); }
`;
// 빗방울이 그리는 동그라미의 기울기. 칸마다 때를 달리해 한 방울씩 떨어진다
export const RINGS = `vec2 wxRings(vec2 p){ vec2 s=vec2(0.); for(int i=0;i<3;i++){ float k=float(i); vec2 q=p*(2.3+k*.8)+k*vec2(5.37,2.71), c=floor(q), f=fract(q)-.5; float h=wxh(c+k*17.3), T=uWxC.x*(1.0+.35*h)+h*7., n=floor(T), a=T-n; vec2 e=f-(vec2(wxh(c+n*3.1),wxh(c.yx+n*5.7+9.))-.5)*.45; float r=length(e), w=(r-a*.40)*30.; s+=e/(r+1e-3)*sin(w)*exp(-w*w*.10)*(1.-a)*(1.-a)*smoothstep(.5,.42,max(abs(f.x),abs(f.y))); } return s; }
`;

// 기본 재질로 만든 못과 개울: 빗방울의 동그라미로 법선을 흔든다. 비친 모습은 페이지가 그 법선으로 셈한다
export const POOL = 'if(uWxB.x>.01){ float wxd=distance(vW,cameraPosition)*uWxC.w; if(wxd<75.){ vec2 r=wxRings(vW.xz*uWxC.w*.5)*uWxB.x*.16*smoothstep(75.,10.,wxd); normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz); } }\n';

// ── 표면. 법선과 색이 정해진 뒤, 발광을 셈하기 전에 끼운다. 밤의 조명을 발광으로 넣는 재질도 눈빛과 젖은 빛을 따르게 하려는 것이다
//   how   skin: 털과 살갗(조금 짙어지기만 한다)   move: 움직이는 것과 나무(눈은 제 모듈이 맡는다)   reflect: 둘레가 비칠 바닥인지   snow: 쌓임에 곱할 식   slush: 눈이 올 때도 젖는 정도(치운 길)
//   winter: 잎과 풀을 겨울 빛깔로 옮긴다. 나무인 정도(0 풀, 1 나무)를 나타낸 식   flip: 뒤집힌 길을 바로 세울지   wide: 몇 km를 한눈에 보는 페이지
//   60m부터 웅덩이의 가장자리를 풀어 130m에서는 고르게 젖은 빛이 된다. 먼 곳은 무늬를 하나만 읽는다
// 치운 찻길에 남는 눈. wxN: 되풀이가 눈에 띄지 않는 얼룩(평균 .64, 표준편차 .10)
// wxStreet: 바퀴 자국은 비고 차로 사이와 길가에 남는다. d 첫 차로의 안쪽 끝에서 잰 거리, lw 차로의 너비, n 차로의 수, q wxN
const STREETS = `float wxN(vec2 p){ vec2 r=vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y); return texture2D(uN,r*.083).r*.40+texture2D(uN,p.yx*.0171+vec2(.3,0.)).g*.33+texture2D(uN,r.yx*.47+vec2(0.,.2)).b*.27; }
float wxStreet(float d,float lw,float n,float q){ float l=abs(fract(d/lw)-.5)*lw, t=.94-.17*(1.-smoothstep(.15,.55,l))-.30*smoothstep(.95,1.5,l)*step(-.3,d); return .8*max(smoothstep(t,t+.12,q),smoothstep(-.8,.1,d-lw*n+(q-.64)*4.)); }\n`;
export const parsOf = how => 'uniform float uWxK; float wxWet=0., wxPud=0., wxSnow=0.;\n' + (how.snow?.includes('wxN(') ? STREETS : '') + (how.reflect ? `uniform sampler2D uWxP; uniform mat4 uWxPM;
// 앞 장의 화면에서 비칠 것을 찾는다. rgb와 찾았는지(a)
vec4 wxTrace(vec3 o, vec3 d, float cd, float lod){ float k=uWxC.w, t=max(.16,cd*.026)*(.75+.5*wxh(gl_FragCoord.xy))/k, g=pow(110./(k*t),1./float(uWxN.y)), z0=-1., st=t; bool hit=false;      // 걸음 수가 줄어도 110m까지는 본다
  for(int i=0;i<15;i++){ if(i>uWxN.y) break; vec4 c=uWxPM*vec4(o+d*t,1.); vec2 u=c.xy/c.w*.5+.5; if(c.w<=0.||max(abs(u.x-.5),abs(u.y-.5))>.5) break; float z=c.w-textureLod(uWxP,u,0.).a;
    if(hit){ vec2 e=smoothstep(0.,.10,min(u,1.-u)); return vec4(textureLod(uWxP,u,lod).rgb,e.x*e.y); }
    if(z>0.&&z<st*1.6+.02*c.w){ t-=st*z/(z-min(z0,-.01)); hit=true; } else { z0=z; st=t*(g-1.); t+=st; } }      // 부딪히면 앞 걸음과의 사이를 비례로 나누어 한 번 더 본다
  return vec4(0.); }\n` : '');
const PUDDLE = `if(cd<130.){ float h=texture2D(uN,w.xz*.0125).b*.26+texture2D(uN,w.xz*.13+.4).r*.42+z2.g*.32+(1.-rel)*.10*near, T=.708+.16*(1.-uWxK)+.20*(1.-smoothstep(.25,1.,uWxA.z)), e=.035+.0012*cd; wxPud=smoothstep(T-e*.4,T+e,h)*smoothstep(.985,.998,up)*smoothstep(.6,.95,open)*step(.01,uWxK)*smoothstep(130.,55.,cd); }
      normal=normalize(mix(normal,gv,max(wxPud,.40*wxWet*smoothstep(.6,.95,up)))); if(wxPud>.01){ diffuseColor.rgb*=mix(1.,.55,wxPud); roughnessFactor=mix(roughnessFactor,.05,wxPud); if(uWxB.x>.01&&cd<28.){ vec2 r=wxRings(w.xz)*uWxB.x*.14*smoothstep(28.,8.,cd); normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz*wxPud); } }`;
// 겨울 빛깔: 풀은 마른 짚빛으로, 활엽수는 잎이 진 가지의 빛깔로 바꾼다. 나무 가운데 얼마는 늘푸른나무로 남긴다. 푸르거나 누른 빛만 옮기므로 포장과 지붕은 그대로다
const WINTER = tree => `if(uWxA.w>.001){ vec3 c=diffuseColor.rgb; float m=max(c.r,max(c.g,c.b)), tr=clamp(float(${tree}),0.,1.), k=max(smoothstep(.18,.42,(min(c.r,c.g)-c.b)/max(m,.001)),tr)*smoothstep(0.,.5,uWxA.w), l=dot(c,vec3(.3,.6,.1)), e=smoothstep(.60,.68,texture2D(uN,vW.xz*uWxC.w*.0031).g); vec3 dry=l*vec3(1.62,1.34,.92), bare=mix(vec3(.105,.090,.079)*(.45+l*6.),mix(vec3(l),c,.60)*vec3(.72,.70,.82),e*.8); diffuseColor.rgb=mix(c,mix(dry,bare,tr),k); }\n  `;
// 늘푸른나무의 잎: 겨울에는 빛깔이 옅고 어둡다. 푸른 빛이 도는 곳만 옮긴다
const EVER = `if(uWxA.w>.001){ vec3 c=diffuseColor.rgb; diffuseColor.rgb=mix(c,mix(vec3(dot(c,vec3(.3,.6,.1))),c,.55)*vec3(.70,.68,.78),smoothstep(.05,.30,(c.g-max(c.r,c.b))/max(c.g,.001))*smoothstep(0.,.5,uWxA.w)); }\n  `;
const FARZ = `if(cd>1500.) z1=mix(z1,mix(texture2D(uN,w.xz*.00023),texture2D(uN,w.zx*.0011),.45),smoothstep(1500.,6000.,cd));\n     `;
export const surface = how => how.skin || how.move ? `${how.winter ? WINTER(how.winter) : ''}${how.ever ? EVER : ''}${how.snow ? `if(uWxA.w>.001){ float s=uWxA.w*clamp(float(${how.snow}),0.,1.)*smoothstep(.38,.70,normalize(vN0+1e-6).y); if(s>.01){ s=smoothstep(.15,.6,s*wxOpen(vW+vec3(0.,.3/uWxC.w,0.))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.77,.82),s*.94); roughnessFactor=mix(roughnessFactor,.88,s); metalnessFactor*=1.-s; } }
  ` : ''}if(uWxA.z>.001){ float w=uWxA.z*wxOpen(vW+vec3(0.,.12/uWxC.w,0.)); diffuseColor.rgb*=1.-.26*w; roughnessFactor=mix(roughnessFactor,.45,w*.6); }`
  : `${how.winter ? WINTER(how.winter) : ''}${how.flip ? 'if(uWxA.x>.01&&(vec4(normal,0.)*viewMatrix).y<0.&&abs(vN0.y)>.7&&uWxA.x*(.5+texture2D(uN,vW.xz*.043).r)>.55) normal=-normal;      // 뒤집힌 길이 땅의 노을빛을 받아 붉게 뜨지 않게 한다\n  ' : ''}if(uWxA.z+uWxA.w>.001){ vec3 g=normalize(vN0+1e-6); float dv=distance(vW,cameraPosition), k=uWxC.w, cd=dv*k;
  #ifdef DOUBLE_SIDED
    if(dot(g,cameraPosition-vW)<-.12*dv) g=-g;      // 앞뒤가 뒤집힌 면도 있어 보는 쪽으로 맞춘다
  #endif
  float up=g.y; if(up>-.35){ float fw=smoothstep(.05,.26,fwidth(up))*step(.1,up); up=mix(up,max(up,.74),fw);      // 기왓골이 한 화소보다 잘아지면 고르게 본다. 그러지 않으면 물결무늬가 생긴다
    vec3 w=vW*k; float near=smoothstep(70.,22.,cd), rel=1.; vec4 z1=texture2D(uN,w.xz*.043), z2=vec4(.5); if(cd>${how.wide ? '18.' : '200.'}) z1=mix(z1,mix(texture2D(uN,w.xz*.0031+w.y*.0017),texture2D(uN,w.zx*.0113),.4),smoothstep(${how.wide ? '18.,80.' : '200.,700.'},cd));      // 먼 산에서 잔무늬가 되풀이되어 보이지 않게 큰 얼룩으로 바꾼다
     ${how.wide ? FARZ : ''}
     if(cd<130.) z2=texture2D(uN,w.xz*.31+w.y*.17); float zb=z2.b;${how.wide ? ' z2=mix(z2,mix(z1,vec4(.5),.4),smoothstep(14.,55.,cd));' : ''}
    #ifdef USE_MAP
      if(near>0.) rel=clamp(dot(texture2D(map,vMapUv,1.7).rgb,vec3(.33))/max(dot(textureLod(map,vMapUv,8.).rgb,vec3(.33)),.01),.4,1.4);      // 돌 이음매처럼 둘레보다 어두운 낮은 곳
    #endif
    // 처마 밑의 경계는 바람에 들이친 듯 흩뜨린다
    float flat_=smoothstep(.45,.8,up); vec2 j=((z1.rb-.5)*2.6+(z2.rg-.5)*2.0)*flat_; vec3 at=vW+(g*.10+vec3(j.x,.10+.75*length(j)${how.wide ? '+uWxD.y*.0016' : ''},j.y))/k; float open=smoothstep(-.2,.4,up); if(cd<${how.wide ? 'uWxD.y*2.2' : '170.'}){ open=wxOpen(at); if(cd<80.){ float r=.55/k; open=(open+wxOpen(at+vec3(r,0.,r*.4))+wxOpen(at+vec3(-r*.4,0.,r))+wxOpen(at+vec3(-r*.6,0.,-r)))*.25; } }      // 되풀이문으로 줄이면 매 장 3ms가 더 든다
    vec3 gv=normalize((viewMatrix*vec4(g,0.)).xyz); bool back=dot(normal,gv)<0.; if(back&&(uWxA.z+uWxA.w)*(.4+1.2*z1.g)>.15) normal=-normal;      // 감긴 차례가 뒤집힌 면은 젖거나 쌓이는 동안 얼룩을 따라 바로 세운다
    float wet=${how.slush ? `max(uWxA.z,uWxA.w*(${how.slush}))` : 'uWxA.z'};
    if(wet>.001){ float por=clamp(roughnessFactor*1.35-.25,0.,1.), dry=smoothstep(0.,.55,wet*1.7-.7*(z1.g*.6+z2.r*.4)); wxWet=dry*smoothstep(-.35,.55,up)*open;
      ${how.wide ? 'diffuseColor.rgb*=mix(vec3(1.),mix(mix(vec3(.80),vec3(.56,.565,.58),por),vec3(.68,.69,.71),max(smoothstep(50.,350.,cd),uWxD.z*.8)),dry*open*smoothstep(-.7,-.2,up));      // 멀리서는 벽과 땅이 비슷하게 젖어 보인다' : 'diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.78),vec3(.50,.505,.52),por),wxWet);'}
      roughnessFactor=mix(roughnessFactor,${how.wide ? 'mix(mix(.18,.40,por),.72,smoothstep(60.,500.,cd))' : 'mix(.18,.40,por)'},wxWet*smoothstep(.0,.7,up)*.9); ${how.reflect ? PUDDLE : ''} }
    if(${how.snow === '0.' ? 'false' : 'uWxA.w>.001'}){ float s=uWxA.w*clamp(${how.snow ?? '1.'},0.,1.), my=(vec4(normal,0.)*viewMatrix).y; float n=z1.g*.45+z2.r*.55, fill=smoothstep(.22,.72,mix(up,max(my,up-.5),.40*near*(1.-fw))+(n-.65)*.40)*open, a=fill*(.42+.9*n); wxSnow=smoothstep(1.04-s*.96,1.30-s*.96,a)*smoothstep(0.,.06,s);
      if(wxSnow>.002){ float dn=z1.b*.6+mix(z2.b,.65,smoothstep(6.,26.,cd))*.4, em=0.; vec3 b=vec3((z1.r-.65)*.6,0.,(z1.b-.65)*.6), col=vec3(.78,.80,.84)*mix(vec3(.80,.86,.97),vec3(1.05),smoothstep(.48,.80,dn)); 
        if(cd<60.){ float f=smoothstep(60.,25.,cd); em=mix(.35,1.,smoothstep(26.,8.,cd))*clamp((texture2D(uN,(w.xz+vec2(.42,.30))*.31+w.y*.17).b-zb)*1.5+(texture2D(uN,(w.xz+vec2(.16,.11))*1.1).r-texture2D(uN,w.xz*1.1).r)*.55,-.22,.22)*f; b.xz+=(z2.rb-.65)*.55*f; }
        col*=1.+em; col*=mix(1.,clamp(rel,.55,1.15),.34*near);
        ${how.reflect ? '' : '//'}if(cd<14.){ float f=smoothstep(14.,3.,cd); vec2 c=floor((w.xz*150.+w.y*70.)*exp2(floor(log2(clamp(3./cd,1.,4.))+.5))); float r=wxh(c), r2=fract(r*91.7); b.xz+=vec2(r-.5,r2-.5)*.40*f; col*=1.+(r-.5)*.20*f; vec3 h=normalize(normalize(uSun+vec3(0.,.25,0.))-(vW-cameraPosition)/dv); float gl=step(.972,r2)*pow(max(dot(normalize(vec3(r-.5,.42,fract(r*37.3)-.5)),h),0.),14.); totalEmissiveRadiance+=(uHor*.6+uGlow*1.6)*gl*f*wxSnow; }
        diffuseColor.rgb=mix(diffuseColor.rgb,col,wxSnow); normal=normalize(mix(normal,normalize(mix(gv,viewMatrix[1].xyz,fw*.8)+(viewMatrix*vec4(b,0.)).xyz),wxSnow*.9)); roughnessFactor=mix(roughnessFactor,.88,wxSnow); metalnessFactor*=1.-wxSnow; wxPud*=1.-wxSnow; wxWet*=1.-wxSnow; } } } }`;
// 푸른 밤빛을 발광으로 넣은 재질(기와)이 흰 눈을 만나 파랗게 뜨지 않게 누른다. 등불의 따뜻한 빛은 그대로 둔다
export const GLOWFIX = 'if(wxSnow>.01){ float b=max(totalEmissiveRadiance.b-totalEmissiveRadiance.r,0.); totalEmissiveRadiance-=vec3(0.,.35,.80)*b*wxSnow; }\n';
// 젖은 바닥에 비친 둘레의 모습. 하늘은 재질의 간접광이 이미 비추므로, 화면에서 찾은 것만 갈아 끼운다. 낮은 쪽의 하늘은 대개 담과 숲에 가려 있으므로 어둡게 한다
// 웅덩이가 거의 없는 재질(잔디처럼 puddle이 .06 이하)에서는 비침을 찾지 않는다. 고르지 않은 풀 위에 가로등이 흰 점으로 흩어져 보인다
export const REFLECT = how => !how.reflect ? 'reflectedLight.indirectSpecular*=mix(1.,uWxD.x*.7,wxWet);\n' : `if(wxWet>.03){ vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz), v=normalize(vW-cameraPosition), r=reflect(v,wn); r.y=abs(r.y)+.004; reflectedLight.indirectSpecular*=mix(1.,uWxD.x*(.34+.66*smoothstep(.03,.42,r.y)),wxWet);
  float cd=distance(vW,cameraPosition)*uWxC.w, far=smoothstep(100.,60.,cd)*max(smoothstep(.02,.2,wxPud),uWxD.z*smoothstep(60.,35.,cd)); if(uWxK>.06&&wn.y>.8&&far>.01){ float f=.025+.975*pow(1.-max(dot(-v,wn),0.),5.); vec4 q=wxTrace(vW,normalize(r),cd,mix(2.6,.3,wxPud)); reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,q.rgb*f*mix(.60,.92,wxPud),q.a*wxWet*far); } }
`;
