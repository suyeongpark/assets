import * as THREE from 'three';
import { U, HEADW } from './look.js';
import { rows } from './land.js';
import { rng } from '../../../../shared/noise.js';
// 물보라: 물가의 자리(site)마다 너울의 물마루가 닿는 순간 물방울이 솟았다가 떨어진다. 모든 물방울의 자리는 시각만으로 정점 셰이더가 계산한다.
export function spray(scene) {
  const R = rng(5), P = [], N = [], Q = []; // 자리(x, 북, 바위 높이, 세기), 바다 쪽 방향과 종류, 난수
  for (const s of rows('site', 7)) { if (s[5] < .22 && !s[6]) continue; const n = Math.round((s[6] ? 1500 : 90 + 330 * s[5]) * (s[5] > .4 || s[6] ? 1 : .5)); for (let i = 0; i < n; i++) { P.push(s[0], s[1], s[4], s[5]); N.push(s[2], s[3], s[6]); Q.push(R(), R(), R(), R()); } }
  const g = new THREE.BufferGeometry(), n = Q.length / 4; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(P, 4)); g.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 4));
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aP,aQ; attribute vec3 aN; varying vec4 vC; varying vec4 vR;\n${HEADW}
    void main(){ gl_Position=vec4(9.,9.,9.,1.); gl_PointSize=0.; vC=vec4(0.); vR=aQ; vec2 p=aP.xy; float ph=phase(p), id=floor(ph), tau=fract(ph)*8.6, A=big(id)*(.75+.5*hash1(id+floor(p.x*.31)*3.1+floor(p.y*.27)*7.7)); float pw=mix(.16,1.,uWave)*aP.w*A; if(uForm<3.2) return;
      float hole=aN.z, st=aQ.x*aQ.x*mix(.55,.95,hole); float t=tau-st; if(t<0.||pw<.10) return; float H=mix(.5+4.6*pw,5.+19.*pw*pw,hole)*mix(.30,1.,uWave); H*=pow(aQ.y,mix(1.7,1.25,hole))*1.05+.06; float v=sqrt(19.6*H), life=2.*v/9.8+.5; if(t>life) return;
      vec2 tg=vec2(-aN.y,aN.x); float sp=(aQ.z-.5); vec2 c=p+tg*sp*mix(4.6,5.5,hole)*(1.+.25*t)+aN.xy*(.3+aQ.w*mix(1.3,2.2,hole)*(.3+t*mix(.9,.55,hole))); float wind=t*t*.16*(.4+uWave); c+=vec2(.42,.65)*wind+tg*sp*t*sqrt(H)*.55;
      float drag=1.-.10*t; float y=swell(p)*.6+v*t*drag-4.9*t*t; if(y<uSea-1.3) return; vec3 w=vec3(c.x,y,-c.y); vec4 mv=viewMatrix*vec4(w,1.); float d=-mv.z; if(d<.4) return; float k=t/life, sz=mix(.07,.80,pow(aQ.w,4.))*(1.+1.4*k)*mix(1.,1.45,hole)*mix(.55,1.,uWave)*(.75+.05*H); float px=sz/(uPx*d); gl_PointSize=clamp(px,1.4,260.); gl_Position=projectionMatrix*mv;
      float a=smoothstep(0.,.08,t)*pow(1.-k,.8)*mix(.40,.55,uWave)*mix(1.,.62,hole)*min(1.,px*px/6.+.25)*smoothstep(.5,3.,d)*exp(-d*.0009); vC=vec4(mix(uHor*.42+uZen*.45,vec3(0.),0.)+uSunC*(.055+.075*max(uSun.y,0.))+vec3(.020,.026,.042)*uNight,a); vC.rgb*=.80+.32*aQ.z; }`,
    fragmentShader: `varying vec4 vC; varying vec4 vR; uniform sampler2D uN; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; if(r>1.) discard; float n=texture2D(uN,gl_PointCoord*.30+vR.xy).r, n2=texture2D(uN,gl_PointCoord*1.1+vR.zw).g; float n3=texture2D(uN,gl_PointCoord*.85+vR.yz).b; float a=smoothstep(1.,.15,r+(n-.5)*1.1)*mix(smoothstep(.30,.72,n*.55+n2*.45+.22*(1.-r)),smoothstep(.50,.72,n3*.6+n2*.4+.10*(1.-r))*1.5,.7); gl_FragColor=vec4(vC.rgb,vC.a*a); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); return o;
}
