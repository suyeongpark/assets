import * as THREE from 'three';
import { HASH, OPEN, shared } from './shader.js';
// 떨어지는 비와 눈, 등불 둘레의 뿌연 빛. 알갱이의 자리는 번호와 시각만으로 GPU가 셈한다
// 알갱이는 카메라를 둘러싼 상자 안에서 되풀이되지만 자리는 세계에 붙어 있다: 상자가 옮겨 가면 한쪽 끝에서 나간 것이 반대쪽 끝에서 들어온다. 그래서 카메라가 움직여도 따라오지 않는다
// 상자는 [가로, 높이][m]와 알갱이 수. 가까운 상자는 촘촘하고 먼 상자는 성기다
const RAIN = [[13, 9, 7000], [44, 24, 20000]], SNOW = [[12, 8, 2400], [30, 18, 19000], [76, 34, 26000]];
export const LAMPS = 10;      // 알갱이를 비추는 가까운 등의 수
const flat = (n, pts) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(undefined, Infinity); return g; };
const QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], BOX = L => `const vec3 BX[${L.length}]=vec3[${L.length}](${L.map(([w, h, n]) => `vec3(${w.toFixed(1)},${h.toFixed(1)},${n.toFixed(1)})`)});\n`;
const VERT = L => `uniform vec2 uWxV; uniform vec4 uWxL[${LAMPS}]; uniform vec3 uWxLC,uWxW; varying vec4 vC; varying vec2 vQ;\n${BOX(L)}
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 rnd(int i, uint k){ return vec3(pcg(uvec3(uint(i),k,7u))>>8u)/16777216.; }
// 알갱이가 받는 빛: 하늘빛과 둘레의 등불
vec3 lightAt(vec3 w){ vec3 c=mix(uHor,uZen,.4)+wxGlow(w); for(int i=0;i<${LAMPS};i++){ vec3 d=(uWxL[i].xyz-w)*uWxC.w; c+=uWxLC*uWxL[i].w/(1.+dot(d,d)*.55); } return c; }
`;
const PICK = L => `int id=gl_InstanceID, b=0; float n=float(id); ${L.slice(0, -1).map((_, i) => `if(b==${i}&&n>=BX[${i}].z){ n-=BX[${i}].z; b++; }`).join(' ')} vec3 h=rnd(id,1u), h2=rnd(id,2u), B=BX[b].xyx; float near=b==0?0.:BX[b-1].x*.36, k=uWxC.w, T=uWxC.x; vec3 E=cameraPosition*k;`;
const NEAR = 'gl_Position.z=max(gl_Position.z,-gl_Position.w*.99999);';      // 카메라의 가까운 끝보다 앞에 있는 알갱이도 그린다(멀리 보는 페이지는 가까운 끝이 수십 m 앞이다)
const HIDE = 'gl_Position=vec4(2.,2.,2.,1.); vC=vec4(0.); vQ=vec2(0.);';

export class Drops {
  // depth: 장면의 깊이 그림(깊이가 없는 판에 그리므로 가려졌는지 스스로 본다)   U: 페이지의 유니폼, W: weather.js의 유니폼, glow: 페이지의 빛 { uniforms, code: 'vec3 wxGlow(vec3 w){...}' }
  constructor({ U, W, glow, lamps, layer, unit, depth }) {
    const v = x => ({ value: x }), L = this.L = Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -1e5, 0, 0)); this.lamps = lamps; this.at = new THREE.Vector3(1e9, 0, 0); this.unit = unit; this.rate = 1;
    this.u = { ...U, ...W, ...glow?.uniforms, uWxV: v(new THREE.Vector2()), uWxL: v(L), uWxLC: v(new THREE.Vector3()), uWxW: v(new THREE.Vector3()), tDepth: depth };
    const head = shared(glow?.code ?? '') + HASH + OPEN + (glow?.code ?? 'vec3 wxGlow(vec3 w){ return vec3(0.); }') + '\n', make = (n, vert, frag, o) => { const m = new THREE.Mesh(flat(n, QUAD), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: head + vert, fragmentShader: 'uniform highp sampler2D tDepth; varying vec4 vC; varying vec2 vQ;\n' + frag.replace('main(){', 'main(){ if(gl_FragCoord.z>texelFetch(tDepth,ivec2(gl_FragCoord.xy),0).r) discard;'), ...o })); m.frustumCulled = false; m.visible = false; m.userData.wx = true; if (layer !== undefined) m.layers.set(layer); this.root.add(m); return m; };
    this.root = new THREE.Group();
    // 비: 떨어지는 빠르기만큼 늘어난 줄기. 멀어서 한 화소보다 가늘면 굵기를 지키고 그만큼 옅게 한다
    this.rain = make(RAIN.reduce((a, b) => a + b[2], 0), VERT(RAIN) + `void main(){ ${PICK(RAIN)} if(h2.y>uWxB.x*1.02){ ${HIDE} return; }
      float sp=7.5+3.*h2.x; vec3 vel=vec3(uWxW.x,-sp,uWxW.z), q=h*B+vel*T; vec3 w=mod(q-E+B*.5,B)+E-B*.5; float d=distance(w.xz,E.xz), fade=smoothstep(.5,.40,d/B.x)*(b==0?1.:smoothstep(near-1.,near+1.,d))*smoothstep(1.2,3.6,distance(w,E));
      if(fade<=0.||wxOpen(w/k)<.5){ ${HIDE} return; }
      vec3 a=w/k, c=(w-vel*(.022+.014*h2.z)*mix(.55,1.,smoothstep(2.,9.,distance(w,E))))/k; vec4 A=projectionMatrix*viewMatrix*vec4(a,1.), C=projectionMatrix*viewMatrix*vec4(c,1.); if(A.w<.02/k||C.w<.02/k){ ${HIDE} return; }
      vec2 s=(C.xy/C.w-A.xy/A.w)*uWxV; float len=max(length(s),1e-4); vec2 dir=s/len, nr=vec2(-dir.y,dir.x); float wd=.0016/k*projectionMatrix[1][1]/A.w*uWxV.y, px=max(wd,.72); vec4 P=position.y>0.?C:A; P.xy+=nr*position.x*px/uWxV*P.w; gl_Position=P; ${NEAR}
      float al=clamp(wd/px,0.,1.); al=mix(al,sqrt(al),.8); vec3 l=lightAt(a); vC=vec4(l*(.95+.35*h2.x),fade*al*.85*smoothstep(0.,.25,uWxB.x)); vQ=position.xy; }`,
      'void main(){ float a=vC.a*(1.-vQ.x*vQ.x)*smoothstep(-1.,-.55,vQ.y)*smoothstep(1.,-.2,vQ.y); gl_FragColor=vec4(vC.rgb,a); }');
    // 눈: 바람에 밀리며 저마다 흔들린다. 먼 것은 한 화소 남짓한 점이다
    this.snow = make(SNOW.reduce((a, b) => a + b[2], 0), VERT(SNOW) + `void main(){ ${PICK(SNOW)} if(h2.y>uWxB.y*1.02){ ${HIDE} return; }
      float sp=.75+.65*h2.x; vec3 q=h*B+vec3(uWxW.x*.42,-sp,uWxW.z*.42)*T; q+=vec3(sin(T*(.7+h2.z)+h.x*40.),.25*sin(T*1.3+h.y*30.),cos(T*(.6+h2.x)+h.z*40.))*(.16+.26*h2.z); vec3 w=mod(q-E+B*.5,B)+E-B*.5; float d=distance(w,E), r=distance(w.xz,E.xz), fade=smoothstep(.5,.38,r/B.x)*(b==0?1.:smoothstep(near*.8,near*1.1,r))*smoothstep(.8,2.6,d);
      if(fade<=0.||wxOpen(w/k)<.5){ ${HIDE} return; }
      vec4 P=projectionMatrix*viewMatrix*vec4(w/k,1.); if(P.w<.02/k){ ${HIDE} return; } float sz=(.0080+.0095*h2.z*h2.z)/k*projectionMatrix[1][1]/P.w*uWxV.y, px=max(sz,1.25), al=sqrt(min(1.,sz/px)); float an=h.x*40.+T*(h2.y-.5)*3.; vec2 e=mat2(cos(an),-sin(an),sin(an),cos(an))*position.xy*vec2(1.,.72+.28*sin(T*2.+h.z*30.)); P.xy+=e*px/uWxV*P.w; gl_Position=P; ${NEAR}
      float sky=smoothstep(-.01,.10,(w.y-E.y)/max(d,.1))*smoothstep(.10,.40,uHor.g)*(1.-.55*uWxB.w);      // 밝은 하늘 앞에서는 조금 어둡게 보인다
      vC=vec4(mix(lightAt(w/k)*1.45+.01,uHor*.50,sky*.85),fade*al*.96*smoothstep(0.,.25,uWxB.y)); vQ=position.xy; }`,
      'void main(){ float r=dot(vQ,vQ); gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(1.,.45,r)); }');
    // 등불 둘레의 뿌연 빛. 가까운 등 몇 개에만 둔다
    this.halo = make(LAMPS, `uniform vec2 uWxV; uniform vec4 uWxL[${LAMPS}]; uniform vec3 uWxLC; varying vec4 vC; varying vec2 vQ;
      void main(){ vec4 L=uWxL[gl_InstanceID]; float a=(uWxB.x*.10+uWxB.y*.12+uWxB.z*.34)*L.w, R=mix(1.6,3.4,uWxB.z)/uWxC.w; vec4 p=viewMatrix*vec4(L.xyz,1.); float d=length(p.xyz)*uWxC.w; a*=smoothstep(.8,3.,d)*exp(-d*uWxC.y*.8); vC=vec4(uWxLC,a); vQ=position.xy; if(a<=.001||p.z>-.05/uWxC.w){ gl_Position=vec4(2.,2.,2.,1.); return; } p.xy+=position.xy*R; p.z+=R*.25; gl_Position=projectionMatrix*p; ${NEAR} }`,
      'void main(){ float r=length(vQ), g=max(1.-r,0.); gl_FragColor=vec4(vC.rgb*vC.a*(g*g*.5+.12*g/(r*7.+.25)),1.); }', { blending: THREE.AdditiveBlending });
    this.halo.geometry.instanceCount = LAMPS;
  }
  // eye: 장면을 그리는 카메라. 물에 비친 모습 등 다른 카메라로 그릴 때는 뺀다
  only(eye) { for (const m of [this.rain, this.snow, this.halo]) { const n = m.geometry.instanceCount, g = m.geometry; m.onBeforeRender = (r, s, c) => { g.instanceCount = c === eye || c.layers.mask === 1 << 31 ? Math.floor(n * (m === this.halo ? 1 : this.rate)) : 0; }; } }
  update(cam, size, wind, lampOn, tint, { rain, snow, fog }) {
    const u = this.u; u.uWxV.value.copy(size).multiplyScalar(.5); u.uWxW.value.copy(wind); u.uWxLC.value.copy(tint).multiplyScalar(lampOn); this.rain.visible = rain > .002; this.snow.visible = snow > .002; this.halo.visible = lampOn > .01 && rain + snow + fog > .002 && !!this.lamps;
    if (this.lamps && this.at.distanceTo(cam.position) * this.unit > 2) { this.at.copy(cam.position); const P = cam.position, A = []; for (const l of this.lamps()) { const d = (l[0] - P.x) ** 2 + (l[1] - P.y) ** 2 + (l[2] - P.z) ** 2; if (A.length === LAMPS && d >= A[LAMPS - 1][0]) continue; let i = A.length; while (i && A[i - 1][0] > d) i--; A.splice(i, 0, [d, l]); if (A.length > LAMPS) A.pop(); } for (let i = 0; i < LAMPS; i++) A[i] ? this.L[i].set(A[i][1][0], A[i][1][1], A[i][1][2], A[i][1][3] ?? 1) : this.L[i].set(0, -1e5, 0, 0); }
  }
}
