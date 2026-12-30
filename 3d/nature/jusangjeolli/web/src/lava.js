import * as THREE from 'three';
import { U, HEADW, std, MOON } from './look.js';
import { A, rows } from './land.js';
import { rng } from '../../../../shared/noise.js';
// '용암의 시간': 지금의 기둥과 같은 칸으로 만든 식기 전의 용암. uForm 0~1 흘러든다, 1~2 겉이 식으며 갈라진다, 2~3 금이 아래로 자란다, 3~4 파도가 깎아 지금의 높이가 된다
export const STEPS = ['약 25만 년 전, 묽은 용암이 바다로 흘러든다', '겉이 식어 오그라들며 다각형으로 갈라진다', '금이 안쪽으로 자라 긴 돌기둥이 된다', '파도가 기둥을 깎고 무너뜨린다', '지금의 주상절리대'];
const HOT = 'vec3 hot(float h){ return vec3(2.6*h,.62*pow(h,2.1),.10*pow(h,4.))*1.5; }\n';
export function lava(scene) {
  const cell = rows('cell', 4), cp = A('cellp'), R = rng(9), P = [], N = [], C = [], E = [], I = []; let q = 0, n = 0; const near = new Set();
  for (const [cx, cy, h, m] of cell) {
    const r = R(), k = []; for (let i = 0; i < m; i++, q += 2) k.push([cp[q] / 1000, cp[q + 1] / 1000]); const v = (x, y, t, nx, ny, nz, e) => { P.push(x, t, -y); N.push(nx, ny, nz); C.push(cx, cy, h, r); E.push(e); return n++; };
    const c = v(0, 0, 1, 0, 1, 0, 0), t = k.map(([x, y]) => v(x, y, 1, 0, 1, 0, 1)); for (let i = 0; i < m; i++) I.push(c, t[i], t[(i + 1) % m]);
    for (let i = 0; i < m; i++) { const [a, b] = [k[i], k[(i + 1) % m]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, s = [v(a[0], a[1], 1, nx, 0, nz, 1), v(b[0], b[1], 1, nx, 0, nz, 1), v(a[0], a[1], 0, nx, 0, nz, 1), v(b[0], b[1], 0, nx, 0, nz, 1)]; I.push(s[0], s[2], s[3], s[0], s[3], s[1]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I);
  const o = new THREE.Mesh(g, std({ name: 'Lava', roughness: .9 }, {
    vpars: 'attribute vec4 aC; attribute float aE; varying vec4 vL; varying float vE;',
    pre: `{ vec2 cc=aC.xy+vec2(position.x,-position.z)*(1.-smoothstep(1.,1.7,uForm)); float fy=clamp((-36.-cc.y)/84.,0.,1.), wv=.5+.5*sin(cc.x*.13+1.)*sin(cc.x*.041+cc.y*.05), ar=clamp((uForm*1.42-fy*.80-.22*wv)/.42,0.,1.); float rag=5.*sin(cc.x*.19+cc.y*.07)+4.*sin(cc.x*.083-cc.y*.21+2.)+2.2*sin(cc.x*.47+cc.y*.39+1.); float ed=min(min(cc.x+77.,35.-cc.x),cc.y+125.)-3.+rag*.75; { float k=1.-clamp(ed/24.,0.,1.); ar*=sqrt(max(1.-k*k,0.)); } ar=ar*ar*(3.-2.*ar); float L=14.6+1.3*sin(cc.x*.11)*sin(cc.y*.09)-fy*4.2; float top=mix(-4.,L,ar), od=clamp((1.-fy)*.55+aC.w*.45,0.,1.), e=clamp((uForm-3.02-od*.70)/.20,0.,1.); e*=e; top=mix(top+(aC.w-.5)*.5*clamp(uForm-1.,0.,1.),aC.z-.35,e);
      float sc=1.-.045*clamp(uForm-1.,0.,1.)-.03*e; transformed=vec3(aC.x+position.x*sc,mix(-4.,top,position.y),-aC.y+position.z*sc); transformed.xz+=vec2(sin(aC.w*40.),cos(aC.w*40.))*e*(1.-e)*3.; vL=vec4(top,aC.w,L,e); vE=aE; }`,
    pars: 'varying vec4 vL; varying float vE; float ht;\n' + HOT,
    albedo: `float up=step(.5,vN0.y), u1=clamp(uForm-1.,0.,1.); vec2 fl=vW.xz+vec2(0.,-uT*.9*(1.-u1)); float a=texture2D(uN,fl*.035).r, b=texture2D(uN,fl*.12+a*.3).g, c=texture2D(uN,fl*.45).b; float vein=smoothstep(.10,.0,abs(b-.5))*.7+smoothstep(.06,.0,abs(a-.5)); float molten=clamp(.24+.95*vein+.35*(c-.5),0.,1.)*mix(1.,.0,smoothstep(.85,1.75,uForm));
      float cut=smoothstep(.86,.985,vE)*smoothstep(1.05,1.5,uForm)*(1.-smoothstep(2.2,3.1,uForm)); float ground=clamp(uForm-1.,0.,2.)*7.6; float dp=vL.x-vW.y, inn=smoothstep(ground-.4,ground+3.2,dp+(c-.5)*1.4)*smoothstep(-4.+ground*.7,-1.+ground*.7,vW.y)*(1.-smoothstep(2.7,3.05,uForm)); float sg=max(inn*(.42+.45*b),inn*smoothstep(.05,.0,abs(fract(vE*.0+vW.y*.45+a)-.5))*.0)+.9*smoothstep(1.3,.2,abs(dp-ground))*step(.02,ground)*(1.-smoothstep(1.6,2.8,uForm))*.5;
      ht=mix(sg,max(molten,cut*.95),up)*(1.-vL.w); vec3 rk=mix(vec3(.05,.046,.043),vec3(.17,.162,.152),clamp(b*.7+c*.6-.2+vL.y*.2,0.,1.)); diffuseColor.rgb=rk*(1.-.55*smoothstep(.88,1.,vE)*u1*up)*(1.-.8*clamp(ht,0.,1.));`,
    emit: 'totalEmissiveRadiance+=hot(clamp(ht,0.,1.));' + MOON })); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.renderOrder = -10; scene.add(o);
  // 용암이 바닷물에 닿아 오르는 김
  const S = [], K = []; for (let i = 0; i < 520; i++) { const s = cell[Math.floor(R() * cell.length)]; if (s[2] > -5) { i--; continue; } S.push(s[0], 0, -s[1]); K.push(R(), R(), R(), R()); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(S, 3)); sg.setAttribute('aQ', new THREE.Float32BufferAttribute(K, 4));
  const st = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aQ; varying vec4 vC,vR;\n${HEADW} void main(){ float t=fract(uT*.13+aQ.x), on=smoothstep(.45,.95,uForm+aQ.y*.2)*smoothstep(3.1,2.,uForm); vec3 w=position+vec3((aQ.y-.5)*6.+t*7.,2.+t*(16.+16.*aQ.z)+8.*aQ.w,-t*9.); vec4 mv=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mv; gl_PointSize=on<.01?0.:min(480.,(4.+13.*t)/(uPx*-mv.z)); vC=vec4(uHor*.7+uZen*.5+uSunC*.12+vec3(.9,.25,.05)*(1.-t)*.35*on,on*.20*smoothstep(0.,.15,t)*(1.-t)); vR=aQ; }`, fragmentShader: 'varying vec4 vC,vR; uniform sampler2D uN; void main(){ float r=length(gl_PointCoord-.5)*2.; float n=texture2D(uN,gl_PointCoord*.35+vR.xy).r; gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(1.,.1,r+(n-.5)*.9)); }' })); st.frustumCulled = false; st.renderOrder = 7; scene.add(st);
  return { o, st, set: on => { o.visible = st.visible = on; } };
}
