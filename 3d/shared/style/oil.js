import { B8, FLOW } from './steps.js';
// 유화: 형태를 따라 흐르는 긴 붓과 도톰한 물감
// 잔무늬를 흐름을 따라 길게 끌어 붓 자국을 만든다. r: 붓털, g: 한 번의 붓질
const STROKE = `void main(){ vec2 s=vec2(0.); float w=0.; for(int k=0;k<2;k++){ vec2 p=vU, v=texture2D(tFlow,p).xy*(k==0?1.:-1.); for(int i=k;i<10;i++){ float g=1.-float(i)/10.5; s+=(texture2D(tGrain,p).rg-.5)*g; w+=g*g; p+=v*uR*2.9; vec2 n=texture2D(tFlow,p).xy; v=dot(n,v)<0.?-n:n; } } s/=sqrt(w)*vec2(1.,1.35); gl_FragColor=vec4(clamp(s*1.5+.5,0.,1.),texture2D(tGrain,vU).ba); }`;
// 붓질 하나는 가운데가 편평하고 가장자리에 물감이 밀려 도톰하다. 그 높이의 기울기에 왼쪽 위의 빛이 스친다
const OIL = `float body(vec2 u){ vec2 b=texture2D(tB,u).rg; return smoothstep(.30,.70,b.g)*.62+(b.r-.5)*.34; }
void main(){ vec4 F=texture2D(tFlow,vU), B=texture2D(tB,vU); vec2 nrm=vec2(-F.y,F.x), px=uR; bool sky=inv(vU)<=0.; float s=smoothstep(.30,.70,B.g)-.5;
  float edge=smoothstep(.010,.065,F.w); vec2 q=vU+nrm*px*(s*6.+(B.r-.5)*3.)*(1.-.6*edge); vec3 big=texture2D(tKuw,q).rgb, fine=texture2D(tFine,vU+nrm*px*(B.r-.5)*1.5).rgb; fine=mix(fine,texture2D(tSrc,vU).rgb,.38*smoothstep(.05,.16,F.w)); vec3 c=mix(big,fine,edge*.9);
  // 앞에 놓인 것의 둘레를 어둡게 눌러, 빛깔이 비슷한 뒤와 나뉘게 한다
  if(!sky){ float z=-log2(inv(vU)), d=0.; for(int i=2;i<5;i++){ float l=float(i), m=textureLod(tHalf,vU,l).a; d+=clamp((z-textureLod(tA,vU,l).a/max(m,.05))*4.,0.,1.)*m/3.; } c*=1.-.42*d; }
  // 붓질마다 색이 조금씩 다르다. 항아리와 벽처럼 매끈한 면에서는 얼룩무늬로 보이지 않게 줄인다
  float vary=sky?.5:mix(.12,1.,smoothstep(.015,.050,F.w)); c*=1.+s*.13*vary; c+=vec3(.030,.004,-.030)*s*vary;
  float g=mix(textureLod(tHalf,vec2(.5),20.).g,textureLod(tHalf,vU,5.).g,.6); c=pow(max(c,0.),vec3(mix(.62,1.08,smoothstep(.03,.36,g)))); c+=vec3(.010,.022,.026)*(1.-smoothstep(.05,.30,g)); float L=lum(c); c=mix(vec3(L),c,1.12); c=mix(c,c*c*(3.-2.*c),.75); L=lum(c);
  c=mix(c*vec3(.62,.98,.98)+vec3(.010,.040,.044)*(1.-L),c*vec3(1.10,1.,.82)+vec3(.02,.006,0.),smoothstep(.05,.75,L));
  float e=.7; vec2 X=vec2(px.x*e,0.), Y=vec2(0.,px.y*e); vec2 h=vec2(body(vU+X)-body(vU-X),body(vU+Y)-body(vU-Y)); float lit=dot(h,vec2(.55,-.80)); c*=1.+clamp(lit,-.5,.7)*(sky?.35:.55); c+=vec3(1.,.96,.88)*pow(max(lit,0.),2.)*(.05+.30*L);
  vec2 w=gl_FragCoord.xy/uS; c*=1.+sin(w.x*2.1)*sin(w.y*2.1)*.016;
  vec2 z=(vU-.5)*vec2(1.,.9); float vig=smoothstep(.25,.85,length(z)*1.15); c*=mix(vec3(1.),vec3(.42,.50,.52),vig); gl_FragColor=vec4(clamp(c,0.,1.),1.); }`;

export default { name: '유화', plan: [...FLOW, 'fine', 'grain', 'stroke', 'oil'], steps: { stroke: [STROKE, 'tB', 1, B8], oil: [OIL] } };
