import { B8, CROWD, LOOSE } from './steps.js';
// 수채화: 거친 종이에 맑은 물감을 겹친다
// 물감 한 겹. 형태에서 조금 어긋나게 칠하고 짙기를 몇 겹으로 나눈다. rgb: 물감의 색, a: 겹의 짙기(가장자리에 고인 물감을 찾는 데 쓴다)
const WET = `${CROWD}void main(){ vec4 F=texture2D(tFlow,vU), G=texture2D(tGrain,vU); vec3 A=texture2D(tMean,vec2(.25,.5)).rgb, L=texture2D(tMean,vec2(.75,.5)).rgb; float w=inv(vU), cv=textureLod(tHalf,vU,.7).a, sky=1.-smoothstep(.2,.6,cv), g=clamp(lum(A),.02,.8), day=smoothstep(.10,.30,g), warm=smoothstep(.30,.65,(A.r-A.b)/g)*day;
  vec2 o=((G.ba-.5)*vec2(8.,6.)+(G.g-.5)*4.)*uR; if(w>0.&&inv(vU+o)<=0.) o=vec2(0.); vec3 c=mix(texture2D(tKuw,vU+o).rgb,texture2D(tFine,vU+o*.35).rgb,smoothstep(.008,.05,F.w)*.92); float herd=crowd(A); vec3 B=texture2D(tBroad,vU+o*2.).rgb; float bl=lum(B); c=mix(c,max(mix(vec3(bl),B,1.8-.5*warm),0.)*(1.12+.5*clamp((lum(soft(tHalf,vU+o,2.2).rgb)-bl)/max(bl,.02),-.4,.5)),herd*.92);
  c/=mix(vec3(1.),A/max(A.r,max(A.g,A.b)),.20*warm*(1.-sky));
  // 종이가 비치도록 밝힌다. 밤도 검게 덮지 않고 짙은 쪽빛까지만 간다
  float p=clamp(log(mix(.47,.82,day))/log(clamp(mix(g,lum(L),.85*(1.-sky)),.03,.92)),.24,1.); p=mix(p,mix(.85,.58,warm),sky*day); c=pow(max(c,0.),vec3(p)); float l=lum(c), hi=max(c.r,max(c.g,c.b)), sa=1.-min(c.r,min(c.g,c.b))/max(hi,.01); c=max(mix(vec3(l),c,1.45-.25*warm+(.75+.9*sky)*(1.-.7*warm)*(1.-sa)*smoothstep(.03,.12,sa)),0.); c+=mix(vec3(.01,.05,.17),mix(vec3(-.04,.02,.20),vec3(-.01,.02,.10),smoothstep(.05,.18,sa)),day)*(1.-l);      // 옅은 색은 맑게, 그늘은 푸르게
  // 겹: 짙기를 넷으로 나누고, 얼룩으로 겹의 가장자리를 흔든다
  float t=max((1.-l)*4.2-.30,0.)+((G.b-.5)*1.1+(G.a-.5)*.9)*smoothstep(.02,.35,1.-l), D=clamp((floor(t)+smoothstep(.30,.60,fract(t)))/4.2,0.,1.); c*=mix(1.,(1.-D*.92)/max(l,.08),.38);
  gl_FragColor=vec4(clamp(c,0.,1.),D); }`;
const WATER = `float paper(vec2 c){ return texture2D(uN,c*.0119).r*.45+texture2D(uN,c*.0277+.4).g*.35+texture2D(uN,c*.0051+.7).b*.20; }
void main(){ vec4 G=texture2D(tGrain,vU), W=texture2D(tWet,vU), M=soft(tWet,vU,1.6), Z=soft(tWet,vU,3.4), E=texture2D(tE,vU); vec2 c=mat2(.91,.41,-.41,.91)*gl_FragCoord.xy/uS; float h=paper(c), hx=paper(c+vec2(1.3,1.)), w=inv(vU), wet=smoothstep(.50,.66,G.a+(w>0.?0.:.10));
  // 물기가 많은 곳은 번져 경계를 잃고, 마른 곳은 또렷하다
  vec3 k=mix(W.rgb,mix(M.rgb,Z.rgb,.5),wet*.72); float rim=max(max(W.a-M.a,0.)*2.2,max(M.a-Z.a,0.)*1.5)*(1.-wet*.8);
  vec3 d=-log(clamp(k,.035,.995)); d*=.88+.55*(G.a-.5)+.35*(G.b-.5); d*=1.+rim*2.6;
  float bloom=smoothstep(.030,.0,abs(G.a-.56))*.20*(.5+G.g); d*=1.+bloom;                                      // 번진 물이 멈춘 자리의 옅은 테
  d*=1.+(h-.5)*1.1*smoothstep(.05,.6,d.r+d.g+d.b);                                                        // 종이의 골에 물감이 가라앉는다
  // 칠과 칠 사이에 남은 종이. 밝은 곳은 칠하지 않는다
  vec2 q=vU+vec2(1.5,1.5)*uR; float busy=smoothstep(.10,.30,textureLod(tE,vU,4.5).g), gap=smoothstep(.25,.7,max(texture2D(tE,q).r,texture2D(tE,q).g*.6)*(1.-.75*busy))*smoothstep(.40,.60,G.g*.6+G.b*.4+.08); d*=1.-.80*gap; d*=smoothstep(.02,.30,d.r+d.g+d.b+(h-.5)*.25);
  float line=max(E.r,max(E.g*.8,E.b*.8))*smoothstep(.42,.60,G.r*.35+G.b*.65+.06); d+=line*(.35+.9*d)*.55*vec3(.92,1.,1.05);         // 마른 뒤에 가는 붓으로 넣은 선
  float n=texture2D(uN,vU*vec2(1.3,.8)).r*.7+texture2D(uN,vU*5.1).g*.3, bd=min(min(vU.x,1.-vU.x),min(vU.y,1.-vU.y)*.8)+(n-.5)*.05, in1=smoothstep(.018,.030,bd); d*=in1*(1.+.9*(smoothstep(.018,.03,bd)-smoothstep(.030,.052,bd)));      // 붓이 멈춘 둘레는 종이로 남는다
  vec3 o=vec3(.985,.972,.940)*(1.+(h-hx)*.16)*exp(-d); gl_FragColor=vec4(o,1.); }`;

export default { name: '수채화', plan: [...LOOSE, 'grain', 'edge', 'mean', 'wet', 'water'], steps: { wet: [WET, 'tWet', 1, B8, true], water: [WATER] } };
