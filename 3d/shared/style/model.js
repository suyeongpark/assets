import { F32, HF } from './steps.js';
// 미니어처: 작은 모형을 가까이에서 찍은 사진. 초점이 맞은 거리만 또렷하고 앞뒤는 부드럽게 흐리다
// 초점은 화면 가운데에 보이는 것들의 거리(역수의 로그) 가운데 가장 많이 모인 곳이다. 물건과 먼 벽이 함께 보이면 그 사이가 아니라 앞의 물건에 맞춘다. 앞 프레임의 값에서 조금씩 옮겨 가므로 카메라가 움직여도 튀지 않는다. 동물이 되면 그 동물에 맞춘다(uHero)
const FOCUS = `uniform float uHero; uniform vec4 uF; void main(){ float a[49], k[49], near=-99., best=0., now=-20.; for(int i=0;i<49;i++){ vec2 o=(vec2(i%7,i/7)-3.)/3.; float w=inv(vec2(.5,.46)+o*vec2(.17,.15)); k[i]=w>0.?exp(-dot(o,o)*1.2):0.; a[i]=w>0.?log2(w):-99.; near=max(near,a[i]); } for(int i=0;i<49;i++) if(k[i]>0.){ float s=0., n=0.; for(int j=0;j<49;j++){ float d=a[j]-a[i], q=k[j]*exp(-d*d*3.); s+=q; n+=q*max(a[j],-98.); } if(s*exp2((a[i]-near)*.5)>best){ best=s*exp2((a[i]-near)*.5); now=n/s; } } if(uHero>.5) now=-log2(max(uF.z,1e-4)); float was=texture2D(tWas,vec2(.5)).r; gl_FragColor=vec4(was==0.?now:mix(was,now,.10)); }`;
const WAS = 'void main(){ gl_FragColor=vec4(texture2D(tFocus,vec2(.5)).r); }';
// 흐림의 크기. rgb: 빛의 세기로 바꾼 색, a: 흐림 반지름(배율 1의 화소, 앞쪽은 음수). 동물이 되면 뒤의 경치는 알아볼 수 있게 절반만 흐린다. 작은 불빛과 별은 밝게 부풀려 동그란 빛망울이 되게 한다
const COC = `uniform float uHero; void main(){ float w=inv(vU), f=texture2D(tFocus,vec2(.5)).r, d=f-(w>0.?log2(w):f-5.), r=smoothstep(.07,1.05,abs(d))*(d>0.?13.-6.*uHero:13.); vec3 c=mix(texture2D(tSrc,vU).rgb,textureLod(tHalf,vU,1.2).rgb,smoothstep(3.,9.,r)); float l=lum(c), dark=1.-smoothstep(.10,.20,lum(texture2D(tMean,vec2(.25,.5)).rgb)); gl_FragColor=vec4(c*c*(1.+6.*(w>0.?smoothstep(.45,.9,l):dark*smoothstep(.10,.4,l))*smoothstep(.06,.40,l-lum(textureLod(tHalf,vU,4.).rgb))),d<0.?-r:r); }`;
// 둥글게 모은 표본. 초점이 맞은 것의 색이 뒤로 새지 않게, 앞의 것은 제 흐림만큼, 뒤의 것은 이 자리의 흐림만큼만 번진다
const BLUR = `void main(){ vec4 c=texture2D(tCoc,vU), s=vec4(c.rgb,1.); float me=abs(c.a), front=0.; for(int i=1;i<44;i++){ float r=sqrt(float(i)/43.)*13.5, t=float(i)*2.39996; vec4 q=texture2D(tCoc,vU+vec2(cos(t),sin(t))*r*uR); float own=q.a<0.?-q.a:min(q.a,me), k=smoothstep(r-1.6,r+.8,own); s+=vec4(q.rgb,1.)*k; front+=k*step(q.a,-.5); }
  gl_FragColor=vec4(s.rgb/s.a,max(me/13.,min(front/16.,1.))); }`;
const MODEL = `void main(){ vec3 c=texture2D(tSrc,vU).rgb; vec2 e=uR*.8; vec4 b=(texture2D(tBok,vU+e)+texture2D(tBok,vU-e)+texture2D(tBok,vU+vec2(e.x,-e.y))+texture2D(tBok,vU+vec2(-e.x,e.y)))*.25; float g=clamp(lum(texture2D(tMean,vec2(.25,.5)).rgb),.02,.8), day=smoothstep(.10,.30,g), gl=clamp(mix(g,lum(texture2D(tMean,vec2(.75,.5)).rgb),.55),.03,.8), far=smoothstep(.05,.17,b.a);
  vec3 n=(texture2D(tSrc,vU+vec2(uR.x,0.)).rgb+texture2D(tSrc,vU-vec2(uR.x,0.)).rgb+texture2D(tSrc,vU+vec2(0.,uR.y)).rgb+texture2D(tSrc,vU-vec2(0.,uR.y)).rgb)*.25; c=max(c+(c-n)*.55*(1.-far),0.); c=mix(c,sqrt(b.rgb),far);
  // 모형 사진의 빛: 큰 등 하나로 밝게, 칠한 것처럼 짙고 맑은 색
  c=pow(max(c,0.),vec3(clamp(log(mix(.33,.58,day))/log(gl),.42,1.50))); float l=lum(c); c=max(mix(vec3(l),c,1.42),0.); c=min(c/(1.+.16*c*c)*1.10,1.); c=mix(c,c*c*(3.-2.*c),.55); c*=mix(vec3(.96,.98,1.05),vec3(1.05,1.01,.94),smoothstep(.15,.75,l)); c+=vec3(.012,.014,.020)*(1.-l);
  vec2 z=(vU-vec2(.5,.52))*vec2(1.,.85); c*=1.05-.34*smoothstep(.22,.85,length(z)); gl_FragColor=vec4(clamp(c,0.,1.),1.); }`;

export default { name: '미니어처', plan: ['half', 'tensor', 'mean', 'focus', 'was', 'coc', 'bokeh', 'model'], steps: { focus: [FOCUS, 'tFocus', 512, F32], was: [WAS, 'tWas', 512, F32], coc: [COC, 'tCoc', 2, HF], bokeh: [BLUR, 'tBok', 2, HF], model: [MODEL] } };
