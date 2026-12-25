import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { S, eqDir } from './day.js';
import SKY from './stars.json';
// 하늘: 새벽빛, 해, 두 겹의 구름, 은하수. 별은 점으로 따로 그린다.
export const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uEnv: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 vD; uniform float uEnv;\n${HEAD}
  float den(vec2 p){ float a=texture2D(uN,p*.045).r,b=texture2D(uN,p*vec2(.12,.20)+.3).g,c=texture2D(uN,p*vec2(.42,.75)+.7).b,d=texture2D(uN,p*vec2(1.3,2.2)).r; return smoothstep(.50,.80,a*.50+b*.27+c*.15+d*.08); }
  float high(vec2 p){ float a=texture2D(uN,p*vec2(.03,.06)+.5).g,b=texture2D(uN,vec2(p.x*.10+p.y*.05,p.y*.5)).r,c=texture2D(uN,vec2(p.x*.3+p.y*.2,p.y*1.3)).b; return smoothstep(.48,.86,a*.5+b*.32+c*.18); }
  void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.); vec2 sh=normalize(uSun.xz+1e-5), dh=normalize(d.xz+1e-5); float az=dot(dh,sh), az1=max(az,0.);
    vec3 c=mix(uHor,uZen,pow(y,.46));
    // 해가 낮을 때: 해 쪽 지평선의 주황 띠와 반대쪽의 분홍 띠
    c=mix(c,uGlow,uLow*(exp(-y*7.5)*(.10+.62*pow(az1,3.))+exp(-y*20.)*.20*pow(az1,24.)));
    c+=vec3(.20,.075,.12)*uLow*smoothstep(.02,.13,y)*smoothstep(.42,.14,y)*max(-az,0.)*.55;
    c=mix(c,uGlow,(pow(s,6.)*(.32-.16*uLow)+pow(s,48.)*(.42-.12*uLow))*(.3+.7*exp(-5.*y))*(1.-.35*uLow)); c+=uGlow*pow(s,420.)*.55*step(0.,uSun.y+.03);
    if(uNight>.001&&d.y>0.&&uEnv<.5){ vec3 e=d*uEq, gp=vec3(-.8676,-.1981,.4560), gc=vec3(-.0549,-.8734,-.4839), gx=cross(gp,gc); float b=dot(e,gp), l=atan(dot(e,gx),dot(e,gc)), cen=exp(-l*l*.55);          // 은하수: 은하 북극과 은하 중심 방향은 공개된 값
      vec2 gu=vec2(l,b)*1.05+.13; float m0=texture2D(uN,gu*.5).r, m1=texture2D(uN,gu*1.3+.2).g, m2=texture2D(uN,gu*3.7+.5).b, wid=.10+.09*cen; float band=exp(-pow(abs(b+(m0-.5)*.06)/wid,1.7)); float rift=smoothstep(.10,.0,abs(b-.015-(m1-.5)*.13))*smoothstep(.30,.62,m1*.6+m2*.4)*(.35+.65*smoothstep(1.7,.2,abs(l-.35)));
      c+=mix(vec3(.50,.60,.86),vec3(.86,.80,.78),cen)*band*(.25+1.3*m1*m2+.6*m2*m2*texture2D(uN,gu*9.).r)*(1.-.85*rift)*(.26+.16*cen)*.24*uNight*smoothstep(.0,.34,y); }
    float a=0.; if(d.y>0.){ float cl=1.-uNight*.86; vec2 st=normalize(uSun.xz+1e-4); float near=pow(s,3.);
      vec2 p=d.xz/(y+.16)+vec2(uT*.005,uT*.002); float k=den(p), lit=clamp(k-den(p+st*.12)*.72,0.,1.); a=k*smoothstep(0.,.16,d.y)*.86*cl;
      vec2 q=d.xz/(y+.075)*.8+vec2(uT*.003,-uT*.001)+7.; float k2=high(q), a2=k2*smoothstep(.0,.10,d.y)*.62*cl;
      vec3 dayC=mix(mix(uZen,uHor,.60),uCloudCol,clamp(lit*1.5+.14,0.,1.));
      // 해돋이의 구름: 밑면은 자줏빛 그늘, 해를 받는 가장자리는 주황에서 금빛으로 탄다
      vec3 under=mix(uZen*.9+vec3(.035,.018,.035)*uLow,uHor*.72,.45), fire=mix(vec3(.62,.20,.17),uGlow*1.05,clamp(near*1.1+.25*az1,0.,1.)); vec3 lowC=mix(under,fire,clamp(lit*1.25+.18*near+.10,0.,1.)*(.35+.65*az1)*mix(1.,.45,smoothstep(.12,.55,y)));
      vec3 highC=mix(mix(uZen,uHor,.7),mix(vec3(.74,.30,.26),uGlow*1.15,clamp(near+.35*az1,0.,1.)),(.30+.62*az1)*mix(1.,.30,smoothstep(.10,.50,y)));
      c=mix(c,mix(mix(uHor,uCloudCol,.45),highC,uLow),a2); c=mix(c,mix(dayC,lowC,uLow),a); }
    if(uEnv<.5) c+=(uGlow*1.4+vec3(.35))*(11.-6.5*uLow)*smoothstep(.999985,.999991,s)*smoothstep(-.0016,.0004,d.y)*(1.-a*.9);
    c=mix(c,airCol(d)*(1.-.12*uNight),smoothstep(.004,-.004,d.y)); if(uEnv>.5&&d.y<0.) c*=.55; c+=(h21(gl_FragCoord.xy)-.5)*.0022*(1.-uEnv); gl_FragColor=vec4(max(c,0.),1.); }` });
export const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), skyMat); sky.frustumCulled = false; sky.renderOrder = 4;
// 별: 예일 밝은 별 목록의 실제 위치, 밝기, 색. 항성시에 맞춰 돈다.
export const dome = new THREE.Group(); dome.matrixAutoUpdate = false; export const starPx = { value: 1 };
{
  const p = [], a = [], n = SKY.stars.length / 4; for (let i = 0; i < n; i++) { p.push(...eqDir(SKY.stars[i * 4] / 100, SKY.stars[i * 4 + 1] / 100)); a.push(SKY.stars[i * 4 + 2] / 100, SKY.stars[i * 4 + 3] / 100); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(a, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uS: starPx }, vertexShader: `attribute vec2 aM; uniform float uS,uNight,uT; varying vec3 vC; varying float vA;
    void main(){ vec3 w=normalize(mat3(modelMatrix)*position); vec4 c=projectionMatrix*mat4(mat3(viewMatrix))*vec4(w,1.); gl_Position=c.xyww; float m=aM.x, b=clamp(aM.y,-.3,1.8);
      float ext=smoothstep(-.01,.22,w.y); float tw=1.+(.30*(1.-ext)+.07)*sin(uT*(5.+fract(position.x*37.)*5.)+position.y*40.); float L=pow(10.,-.4*(m-1.6))*tw*(.25+.75*ext);
      gl_PointSize=uS*clamp(2.2+2.3*pow(L,.40),2.4,10.); vA=clamp(3.0*pow(L,.58),.24,9.)*uNight*ext;
      vC=mix(vec3(.62,.75,1.),vec3(1.,.97,.92),smoothstep(-.3,.45,b)); vC=mix(vC,vec3(1.,.62,.34),smoothstep(.5,1.8,b)); }`,
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.15,r); gl_FragColor=vec4(vC*vA*k*k,1.); }' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; dome.add(pts);
}
export const turn = () => { dome.matrix.setFromMatrix3(S.eq); dome.matrixWorldNeedsUpdate = true; dome.visible = S.night > .001; };
