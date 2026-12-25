import * as THREE from 'three';
import { U, HEAD } from './look.js';
import { S, eqDir } from './day.js';
import SKY from './stars.json';
import { milkyWay, skyShader, skyMesh } from '../../../../shared/shader.js';
// 하늘: 새벽빛, 해, 높은 구름, 은하수. 별은 점으로 따로 그린다. (성산일출봉의 sky.js를 고쳐 씀)
export const skyMat = skyShader({ ...U, uEnv: { value: 0 } }, `uniform float uEnv;\n${HEAD}
  float high(vec2 p){ float a=texture2D(uN,p*vec2(.03,.06)+.5).g,b=texture2D(uN,vec2(p.x*.10+p.y*.05,p.y*.5)).r,c=texture2D(uN,vec2(p.x*.3+p.y*.2,p.y*1.3)).b; return smoothstep(.50,.90,a*.5+b*.32+c*.18); }
  void main(){ vec3 d=normalize(vD); if(d.y<-.06&&uEnv<.5){ gl_FragColor=vec4(airCol(d),1.); return; }
    float y=max(d.y,0.), s=max(dot(d,uSun),0.); vec2 sh=normalize(uSun.xz+1e-5), dh=normalize(d.xz+1e-5); float az=dot(dh,sh), az1=max(az,0.);
    vec3 c=mix(uHor,uZen,pow(y,.40));
    c=mix(c,uGlow,uLow*(exp(-y*7.5)*(.10+.62*pow(az1,3.))+exp(-y*20.)*.20*pow(az1,24.)));
    c+=vec3(.20,.075,.12)*uLow*smoothstep(.02,.13,y)*smoothstep(.42,.14,y)*max(-az,0.)*.55;
    c=mix(c,uGlow,(pow(s,6.)*(.32-.16*uLow)+pow(s,48.)*(.42-.12*uLow))*(.3+.7*exp(-5.*y))*(1.-.35*uLow)); c+=uGlow*pow(s,420.)*.55*step(0.,uSun.y+.03);
    if(uNight>.001&&d.y>0.&&uEnv<.5){ ${milkyWay('.17')} vec3 dq=d*uEq*430., dg=floor(dq); float dr=h21(dg.xy+dg.z*17.3); c+=vec3(.75,.82,1.)*step(.9965,dr)*smoothstep(.42,.05,length(dq-dg-.5))*pow(h21(dg.yz+dg.x*3.1),2.)*.55*uNight*smoothstep(.03,.30,y); }      // 눈에 겨우 보이는 잔별은 지어낸 것
    
    float a2=0.; if(d.y>0.){ float cl=1.-uNight*.92; float near=pow(s,3.); vec2 q=d.xz/(y+.09)*.8+vec2(uT*.003,-uT*.001)+7.; a2=high(q)*smoothstep(.0,.12,d.y)*.55*cl;
      vec3 highC=mix(mix(uZen,uHor,.7),mix(vec3(.74,.30,.26),uGlow*1.15,clamp(near+.35*az1,0.,1.)),(.30+.62*az1)*mix(1.,.30,smoothstep(.10,.50,y))); c=mix(c,mix(mix(uHor,uCloudCol,.55),highC,uLow),a2); }
    if(uEnv<.5) c+=(uGlow*1.4+vec3(.35))*(11.-6.5*uLow)*smoothstep(.999985,.999991,s)*smoothstep(-.029,-.025,d.y)*(1.-a2*.7);
    c=mix(c,airCol(d)*(1.-.12*uNight),smoothstep(.012,-.020,d.y)); if(uEnv>.5&&d.y<0.) c=mix(c*.5,vec3(.55,.60,.68)*(uHor*.6+uSunC*.12),uSnow*.7); c+=(h21(gl_FragCoord.xy)-.5)*.0022*(1.-uEnv); gl_FragColor=vec4(max(c,0.),1.); }`);
skyMat.depthTest = false;
export const envMat = skyMat.clone(); envMat.uniforms = { ...skyMat.uniforms, uEnv: { value: 1 } };
export const sky = skyMesh(skyMat, -5, 64, 40);
// 별: 예일 밝은 별 목록의 실제 위치, 밝기, 색. 항성시에 맞춰 돈다.
export const dome = new THREE.Group(); dome.matrixAutoUpdate = false; export const starPx = { value: 1 };
{
  const p = [], a = [], n = SKY.stars.length / 4; for (let i = 0; i < n; i++) { p.push(...eqDir(SKY.stars[i * 4] / 100, SKY.stars[i * 4 + 1] / 100)); a.push(SKY.stars[i * 4 + 2] / 100, SKY.stars[i * 4 + 3] / 100); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(a, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uS: starPx }, vertexShader: `attribute vec2 aM; uniform float uS,uNight,uT; varying vec3 vC; varying float vA;
    void main(){ vec3 w=normalize(mat3(modelMatrix)*position); vec4 c=projectionMatrix*mat4(mat3(viewMatrix))*vec4(w,1.); gl_Position=c.xyww; float m=aM.x, b=clamp(aM.y,-.3,1.8);
      float ext=smoothstep(-.02,.20,w.y); float tw=1.+(.30*(1.-ext)+.07)*sin(uT*(5.+fract(position.x*37.)*5.)+position.y*40.); float L=pow(10.,-.4*(m-1.6))*tw*(.25+.75*ext);
      gl_PointSize=uS*clamp(2.2+2.3*pow(L,.40),2.4,10.); vA=clamp(3.4*pow(L,.58),.28,9.)*uNight*ext;
      vC=mix(vec3(.62,.75,1.),vec3(1.,.97,.92),smoothstep(-.3,.45,b)); vC=mix(vC,vec3(1.,.62,.34),smoothstep(.5,1.8,b)); }`,
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.15,r); gl_FragColor=vec4(vC*vA*k*k,1.); }' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = -4; dome.add(pts); dome.renderOrder = -4;
}
export const turn = () => { dome.matrix.setFromMatrix3(S.eq); dome.matrixWorldNeedsUpdate = true; dome.visible = S.night > .001; };
