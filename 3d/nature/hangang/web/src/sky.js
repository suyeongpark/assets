import * as THREE from 'three';
import { U, HEAD } from './look.js';
// 하늘: 노을, 해, 달, 별, 흐르는 구름
export const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 vD;\n${HEAD}
  float den(vec2 p){ float a=texture2D(uN,p*.055).r,b=texture2D(uN,p*.19+.3).g,c=texture2D(uN,p*.6+.7).b,d=texture2D(uN,p*1.9).r; return smoothstep(.55,.84,a*.55+b*.27+c*.13+d*.07); }
  void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.); vec3 c=mix(uHor,uZen,sqrt(y));
    c=mix(c,uGlow,(pow(s,4.)*.5+pow(s,40.)*.4)*(.3+.7*exp(-5.*y)));
    vec2 p=d.xz/(y+.13)+vec2(uT*.006,uT*.0025); float k=den(p), lit=clamp(k-den(p+normalize(uSun.xz+1e-4)*.13)*.75,0.,1.), a=k*smoothstep(0.,.2,d.y)*.85;
    vec3 g=floor(d*210.), f=fract(d*210.)-.5; float r=h21(g.xy+g.z*17.3); float st=step(.985,r)*smoothstep(.34,.0,length(f))*(.7+.3*sin(uT*2.+r*900.))*pow(h21(g.yz+g.x*3.1),3.); c+=vec3(.9,.95,1.)*st*uNight*smoothstep(.04,.35,y)*4.*(1.-a);
    c=mix(c,mix(mix(uZen,uHor,.55),uCloudCol,clamp(lit*1.5+.12,0.,1.)),a);
    c+=(uGlow+vec3(.3))*9.*smoothstep(.99984,.99993,s)*smoothstep(-.012,.004,d.y)*(1.-a);
    vec3 mo=normalize(vec3(.62,.40,.52)); float m=dot(d,mo), q=texture2D(uN,(d.xz+d.y)*7.).r; c+=(vec3(.95,.93,.85)*(.55+q*.6)*smoothstep(.99992,.99995,m)*1.1+vec3(.10,.12,.18)*pow(max(m,0.),900.))*uNight*(1.-a);
    c+=vec3(.30,.17,.10)*uNight*.17*exp(-y*8.);                       // 도시 하늘의 빛
    { float a=max(dot(d,uSun),0.); c=mix(c,mix(uHor,uGlow,pow(a,5.)*.5)*.80,smoothstep(.012,-.03,d.y)); } gl_FragColor=vec4(c,1.); }` });
export const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = -1;
