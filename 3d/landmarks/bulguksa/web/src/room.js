import * as THREE from 'three';
// 대웅전과 극락전의 안쪽: 자리와 막힌 곳, 구운 빛을 읽는 셰이더, 불꽃과 향 연기. 좌표는 모델 그대로 x 동, y 북, z 위
const box = (o, L) => L.map(([a, b, c, d, e, f]) => [o.x + a, o.x + b, o.y + c, o.y + d, o.z + e, o.z + f]);
// w, d: 벽 가운데까지의 거리   cols: 안쪽 기둥 자리   gap: 열린 문 [왼쪽, 오른쪽]   altar: 불단이 막는 곳
function hall({ x, y, z, w, d, high, eave, roof, cols, gap, altar, step }) {
  const o = { x, y, z, w, d }, t = .3, walls = [[-w - t, w + t, d - t, d + t, -2, high], [-w - t, -w + t, -d, d, -2, high], [w - t, w + t, -d, d, -2, high], [-w, w, -d, d, high, high + 2], [-w - 1.7, w + 1.7, -d - 2, d + 2, -2, -.25]]; let a = -w;
  for (const [p, q] of gap) { walls.push([a, p, -d - t, -d + t, -2, high]); a = q; } walls.push([a, w, -d - t, -d + t, -2, high], [-w, w, -d - t, -d + t, 2.75, high]);
  o.solid = box(o, [...walls, ...cols.map(([i, j]) => [i - .42, i + .42, j - .42, j + .42, -1, high]), altar, [-w - roof, w + roof, -d - roof, d + roof, eave, eave + 6.5]]);
  // 마루, 기단 위, 앞 계단의 높이
  o.floor = (X, Y) => { const u = X - x, v = Y - y; if (Math.abs(u) < w && Math.abs(v) < d) return z; if (Math.abs(u) < 2.2 && v <= -d && v > -step[1]) return z + (v > -step[0] ? -.17 : -.17 - (-v - step[0]) / (step[1] - step[0]) * step[2]); };
  return o;
}
export const ROOMS = [
  hall({ x: 0, y: 33.9, z: 8.325, w: 7.8, d: 6.55, high: 5.3, eave: 4.6, roof: 3.1, cols: [-5.32, -2.68, 2.68, 5.32].flatMap(i => [[i, -4], [i, 4]]), gap: [[-4.9, -3.1], [-2.2, 2.2], [3.1, 4.9]], altar: [-6.75, 6.75, .2, 4.4, -1, 5.3], step: [8.45, 10.2, 1.15] }),
  hall({ x: -46.1, y: 21.6, z: 5.425, w: 5.4, d: 4.95, high: 4.5, eave: 4.0, roof: 2.5, cols: [-2.65, 2.65].flatMap(i => [[i, -1.85], [i, 1.85]]), gap: [[-2.2, 2.2]], altar: [-2.95, 2.95, -1.2, 2.2, -1, 4.5], step: [6.75, 8.3, 1.05] })];
export const roomAt = p => ROOMS.findIndex(o => Math.abs(p.x - o.x) < o.w && Math.abs(-p.z - o.y) < o.d && p.y > o.z - .2 && p.y < o.z + 6.7);

// ── 빛. bulguksa.py 가 구운 값(하늘빛, 등불빛)을 시각에 따라 섞는다. 정점에 값이 없는 것(사람, 공포)은 방 안 몇 자리에서 잰 네 방향의 값을 쓴다
export function roomUniforms(data) {
  const W = 9, D = [data.InDae, data.InGe], H = D.reduce((a, d) => a + d.grid[1] * 2, 0), a = new Float32Array(W * H * 4); let r = 0;
  for (const d of D) for (const k of [0, 1]) for (let j = 0; j < d.grid[1]; j++, r++) for (let i = 0; i < W; i++) for (let c = 0; c < 4; c++) a[(r * W + i) * 4 + c] = d.probe[(j * d.grid[0] + Math.min(i, d.grid[0] - 1)) * 4 + c][k];
  const t = new THREE.DataTexture(Uint16Array.from(a, THREE.DataUtils.toHalfFloat), W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  const f = D.flatMap(d => d.flame.filter(q => q[3] > 0).slice(0, 6).map(q => new THREE.Vector3(q[0], q[2] + .04, -q[1]))); while (f.length < 12) f.push(f[f.length - 1]);
  return { uPr: { value: t }, uDay: { value: new THREE.Vector3() }, uCan: { value: new THREE.Vector3() }, uSunOn: { value: 1 }, uFl: { value: f } };
}
const v3 = (...a) => `vec3(${a.map(q => q.toFixed(3))})`, [A, B] = ROOMS, HA = 28;
export const ROOM_GLSL = `uniform sampler2D uPr; uniform vec3 uDay,uCan,uFl[12]; uniform float uSunOn; float inH;
float inBox(vec3 p, vec3 h){ return all(lessThan(abs(p),h))?1.:0.; }
float hallAt(vec3 w){ return max(inBox(w-${v3(A.x, A.z + 3.25, -A.y)},vec3(${A.w.toFixed(2)},3.45,${A.d.toFixed(2)})),inBox(w-${v3(B.x, B.z + 2.7, -B.y)},vec3(${B.w.toFixed(2)},2.90,${B.d.toFixed(2)}))); }
bool big(vec3 w){ return w.x>-20.; }
float flick(vec3 w){ return 1.+.05*sin(uT*7.3+w.x*1.7)*sin(uT*3.1+w.z)+.03*sin(uT*17.+w.x*3.); }
vec4 pr(vec2 g, vec2 n, float row){ g=clamp(g,vec2(0.),n-1.); return texture2D(uPr,(g+vec2(.5,row+.5))/vec2(9.,${HA}.)); }
vec2 probe(vec3 w, vec3 n){ bool a=big(w); vec3 c=a?${v3(A.x, 0, -A.y)}:${v3(B.x, 0, -B.y)}; vec2 h=a?vec2(7.2,6.):vec2(4.9,4.5), k=a?vec2(9.,8.):vec2(7.,6.); vec2 g=(vec2(w.x-c.x,c.z-w.z)/h*.5+.5)*(k-1.);
  vec4 D=pr(g,k,a?0.:16.), L=pr(g,k,a?8.:22.), m=vec4(max(n.x,0.),max(-n.x,0.),max(-n.z,0.),max(n.z,0.)); m*=m; m+=.25*n.y*n.y; return vec2(dot(D,m),dot(L,m))*(1.+.25*n.y); }
// 금빛과 마루에 비치는 것: 열린 문, 창호지, 촛불
vec3 mirrorRoom(vec3 w, vec3 R, float sharp){ bool a=big(w); vec3 p=w-(a?${v3(A.x, A.z, -A.y)}:${v3(B.x, B.z, -B.y)}); float d=a?${A.d.toFixed(2)}:${B.d.toFixed(2)}, e=mix(.9,.05,sharp);
  vec3 c=(uDay*.07+uCan*.12)*mix(vec3(.55,.30,.20),vec3(.75,.52,.40),smoothstep(-.6,.7,R.y))*(.30+1.5*pow(smoothstep(-.5,1.,R.z),1.6)); if(R.z>.02){ vec2 q=(p+R*((d-p.z)/R.z)).xy; float x=abs(q.x), y=smoothstep(-.1-e,.1+e,q.y)*smoothstep(2.8+e,2.7-e,q.y), o=smoothstep(2.3+e,2.25-e,x); if(a) o=max(o,smoothstep(2.9-e,2.95+e,x)*smoothstep(5.15+e,5.1-e,x)); c+=uDay*y*(o*.75+smoothstep(.7-e,.8+e,q.y)*(1.-o)*.06*step(x,a?7.6:5.2)); }
  float k=mix(18.,420.,sharp*sharp), s=0.; for(int i=0;i<6;i++){ vec3 l=(a?uFl[i]:uFl[i+6])-w; s+=pow(max(dot(R,normalize(l)),0.),k)/(1.+.12*dot(l,l)); } return c+uCan*s*(.1+2.6*sharp*sharp)*flick(w); }
`;
export const LIT = baked => `if(inH>.5){ vec3 nS=inverseTransformDirection(normal,viewMatrix), vS=normalize(vW-cameraPosition), R=reflect(vS,nS); vec2 bk=${baked ? 'vBk' : 'probe(vW,nS)'}; float M=metalnessFactor, sharp=1.-roughnessFactor, nv=max(dot(nS,-vS),0.), open=smoothstep(.0,.06,bk.x+bk.y*.35);
  bk=vec2(pow(max(bk.x,0.),.72)*.62,pow(max(bk.y,0.),.80)*.95)*(1.+${baked ? '0.' : 'smoothstep(3.,4.5,vW.y-(big(vW)?8.3:5.4))*1.2'}); vec3 L=bk.x*uDay+bk.y*uCan*flick(vW);
  reflectedLight.directDiffuse*=uSunOn; reflectedLight.directSpecular*=uSunOn*.6; reflectedLight.indirectDiffuse=diffuseColor.rgb*L*mix(1.,.30*(.45+.8*max(nS.z,0.)+.25*nS.y),M);
  reflectedLight.indirectSpecular=(M>.3||sharp>.42?mirrorRoom(vW,R,sharp):uDay*.03+uCan*.05)*(mix(vec3(.035+.42*sharp*pow(1.-nv,4.)),diffuseColor.rgb*1.25,M))*mix(.25,1.,open); }`;

// ── 촛불과 향 연기: 카메라를 보는 작은 판
export function flames(U, data) {
  const root = new THREE.Group(), all = [data.InDae, data.InGe].flatMap((d, r) => d.flame.map(q => [...q, r])), make = (list, w, h, frag, blending) => {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending, uniforms: U, vertexShader: 'varying vec2 v; varying float vS; uniform float uT; void main(){ v=uv; vec3 o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vS=fract(o.x*3.17+o.z*1.31); vec2 s=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)); vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); o+=r*position.x*s.x+vec3(0.,position.y*s.y,0.); gl_Position=projectionMatrix*viewMatrix*vec4(o,1.); }', fragmentShader: 'varying vec2 v; varying float vS; uniform float uT; uniform sampler2D uN; uniform vec3 uDay,uCan; ' + frag }), list.length), o = new THREE.Object3D();
    list.forEach(([x, y, z, s], i) => { o.position.set(x, z, -y); o.scale.set(w * Math.abs(s), h * Math.abs(s), 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; root.add(m); return m;
  };
  make(all.filter(q => q[3] > 0), .30, .30, 'void main(){ float t=uT*6.+vS*40., b=sin(t)*.5+sin(t*2.3)*.3; vec2 p=vec2(v.x-.5,v.y-.10)/.5; p.x-=max(p.y,0.)*max(p.y,0.)*b*.18; float y=p.y/(.62+.05*b), w=.135*sqrt(clamp(y,0.,1.))*(1.-pow(clamp(y,0.,1.),2.2))*1.9, f=smoothstep(w,w*.35,abs(p.x))*step(0.,y)*step(y,1.); float g=exp(-dot(p-vec2(0.,.25),p-vec2(0.,.25))*9.); g*=smoothstep(.5,.2,abs(v.x-.5))*smoothstep(1.,.7,v.y)*smoothstep(0.,.08,v.y); gl_FragColor=vec4(mix(vec3(1.,.42,.08),vec3(1.,.86,.52),smoothstep(.9,.15,y))*f*2.6+vec3(1.,.48,.14)*g*.16,1.); }', THREE.AdditiveBlending);
  make(all.filter(q => q[3] < 0), .42, 1.25, 'void main(){ float y=v.y, t=uT*.32+vS*9., a=0.; for(int i=0;i<3;i++){ float k=float(i)-1., c=.5+k*.07*(1.-y)+(texture2D(uN,vec2(y*.35-t*.22+k*.07,vS+.2)).r-.5)*.75*y*y+(texture2D(uN,vec2(y*1.1-t*.5,vS+k*.31)).g-.5)*.22*y, w=.010+.055*y; a+=exp(-pow((v.x-c)/w,2.))*(.36*(1.-y)*(1.-y)+.05*(1.-y)); } a*=smoothstep(0.,.02,y)*smoothstep(.5,.35,abs(v.x-.5)); gl_FragColor=vec4((uDay*.35+uCan*.30)*1.1,a*.75); }', THREE.NormalBlending);
  return { root, update(camera, inner) { root.visible = inner.some(([m]) => m.visible); } };
}
