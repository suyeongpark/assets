import * as THREE from 'three';
import { U, HEAD, std, P, named } from './look.js';
import { S } from './day.js';
import { pack, M, soil } from './site.js';
import { mountainSky, starDome } from '../../../../shared/sky.js';
import { Trees } from '../../../../shared/trees.js';
import { relief, TURF } from '../../../../shared/shader.js';
import { Mirror } from '../../../../shared/mirror.js';
import { glow, setGlow, glowChanged } from '../../../../shared/glow.js';
import { rng, fbm, smooth } from '../../../../shared/noise.js';
const { A } = pack;
export const { skyMat, envMat, sky } = mountainSky(U, HEAD); skyMat.depthTest = true;      // 맨 나중에 그려 산과 건물에 가려질 하늘은 셈하지 않는다
export const { dome, starPx, turn } = starDome(U, S, { ext: ['.0', '.22'], bright: ['3.2', '.26'] }); dome.traverse(o => { o.renderOrder = 10; });
// ── 땅. k: 1 붉은 갈색 아스팔트, 2 돌마당, 3 집터, 4 물 바닥, 5 돌길, 6 흙길, 7 시가지 도로, 8 잔디, 9 산책길, 0 숲과 산. vT: 시가지인 정도
const GROUND = `{ float k=vK; vec3 n=normalize(vN0), col; vec2 w=vW.xz; float a=texture2D(uN,w*.021).r, b, c, e, dd=distance(vW,cameraPosition), wetk=.72, puddle=0.;
  if(k<.5||k>7.5&&k<8.5){ vec2 fw=fwidth(w); float px=max(fw.x,fw.y), mr=smoothstep(.45,.10,px), nr=smoothstep(.10,.02,px)*smoothstep(60.,20.,dd); vec3 q0=mixN(w*.063), q1=vn(w*.52,.7)*.6+vn(w*1.27,2.1)*.4, q2=vec3(.5), q3=vec3(.5); if(mr>.01) q2=mix(q2,vn(w*3.1,1.2)*.58+vn(w*7.3,2.9)*.42,mr); if(nr>.01) q3=mix(q3,vn(w*17.,.4)*.55+vn(w*39.,1.8)*.45,nr);
    if(k>.5){      // 가꾼 잔디. 봄과 겨울에는 누렇게 마른다
      gQ=(q2-.5)*.18*mr+(q3-.5)*.55*nr; float dry=clamp(uSea.x*.50+uSea.w*1.05+uSea.z*.42,0.,1.), m=.5+.5*sin(dot(w,vec2(.113,-.994))*1.31); m=mix(.5,smoothstep(.3,.7,m),smoothstep(.9,.2,px)*.5);
      vec3 gr=mix(vec3(.058,.118,.026),vec3(.098,.172,.040),q1.g*.5+q2.r*.35+m*.18), st=mix(vec3(.235,.185,.085),vec3(.330,.268,.132),q1.r*.5+q2.b*.4+m*.12); col=mix(gr,st,dry*smoothstep(.0,.6,.35+q0.r*.5+q1.b*.35)); col*=(.70+.60*q3.g)*(.90+.2*q0.g); }
    else {
    gQ=(q0-.5)*.55+(q1-.5)*.65+(q2-.5)*.75*mr+(q3-.5)*.75*nr; b=q1.g; c=q2.b; e=q3.r;
    float r=length((w-vec2(130.,60.))*vec2(.87,1.)), far=smoothstep(430.,620.,r), sh=vS*(1.-far), gdn=smoothstep(8.,40.,w.y)*smoothstep(315.,300.,w.y)*smoothstep(-55.,-25.,w.x)*smoothstep(330.,290.,w.x);
    vec3 dirt=mix(vec3(.052,.037,.022),vec3(.125,.085,.048),q1.r*.6+q2.g*.5-.05), grass=mix(vec3(.018,.036,.009),vec3(.086,.112,.030),q2.r*.55+q3.g*.75-.15), moss=mix(vec3(.022,.034,.012),vec3(.060,.074,.022),q3.b); grass=mix(grass,vec3(.040,.078,.018)+vec3(.040,.060,.016)*q2.r,gdn*.7);
    float g=smoothstep(.40,.62,q0.r*.55+q1.g*.50+(q2.r-.5)*.35+.05*uSea.y-sh*.16+gdn*.30), m0=smoothstep(.55,.72,q0.b*.6+q1.r*.45); vec3 fl=mix(dirt,mix(grass,moss,m0),g*mix(dot(uSea,vec4(.75,1.,.35,.08)),dot(uSea,vec4(.92,1.,.80,.16)),gdn));
    fl=mix(fl,mix(vec3(.17,.100,.042),vec3(.20,.078,.034),q2.g)*(.55+q3.r),uSea.z*smoothstep(.46,.72,q1.b*.55+q2.b*.45+sh*.12)*mix(.62,.16,gdn)); fl=mix(fl,vec3(.24,.19,.095)*(.7+.5*q2.r),uSea.w*gdn*g*.6);
    // 가까이 보이는 낙엽과 풀잎: 칸마다 하나씩 방향이 다른 조각
    if(nr>.01) for(int i=0;i<3;i++){ float fi=float(i), ta=.7+fi*1.9; vec2 p=mat2(cos(ta),sin(ta),-sin(ta),cos(ta))*w*(5.2+2.3*fi)+fi*7.3, ip=floor(p); vec2 h=vec2(h21(ip+fi),h21(ip+31.+fi)); float an=h.x*6.283; vec2 d=p-ip-.5-(h-.5)*.4; d=vec2(d.x*cos(an)+d.y*sin(an),-d.x*sin(an)+d.y*cos(an)); float lf=smoothstep(1.,.75,length(d/vec2(.34,.15)))*step(h.y,.32+.40*sh+.3*uSea.z-.25*g); fl=mix(fl,mix(vec3(.10,.062,.030),mix(vec3(.22,.15,.080),vec3(.30,.10,.030),uSea.z*h.x),h.x)*(.7+.6*h.y),lf*nr*.8); gQ.xz+=(h-.5)*lf*nr*.8; }
    fl*=(.62+.76*q3.g)*mix(1.,.50,sh);
    // 북악산의 밝은 화강암: 가파르고 높은 곳에 결을 따라 드러난다
    vec2 rs=vec2(dot(w,vec2(.8,.6)),vW.y*1.6); float ro=smoothstep(.36,.62,vRk+(texture2D(uN,w*.0305).r-.5)*.55+(texture2D(uN,w*.11).g-.5)*.35); vec3 rk=mix(vec3(.150,.138,.118),vec3(.315,.295,.255),texture2D(uN,rs*vec2(.05,.011)).r*.6+q1.b*.4)*(.55+.9*texture2D(uN,rs*vec2(.19,.03)).g);
    // 시가지와 궁의 안마당
    float t=smoothstep(.15,.5,vT); vec2 bk=floor(w/vec2(26.,19.)); vec3 ct=mix(vec3(.115,.113,.110),vec3(.215,.205,.19),h21(bk)*.6+q1.r*.4); float pal=step(-86.+max(0.,-w.y+660.)*.0,w.x)*step(w.x,w.y<640.?472.:408.)*step(362.-.158*w.x+max(0.,w.x-182.)*.36,w.y)*step(w.y,1128.); vec3 pc=mix(vec3(.27,.225,.165),vec3(.36,.315,.24),q1.g)*(.8+.4*q0.r); pc=mix(pc,mix(vec3(.050,.090,.022),vec3(.10,.14,.036),q1.r)*(1.-.4*uSea.w)+vec3(.08,.05,.02)*uSea.w,smoothstep(.46,.56,q0.g*.7+q1.b*.3)); ct=mix(ct,pc,pal);
    // 숲의 지붕: 나무 하나하나의 둥근 밝기와 사이의 그늘, 철마다의 빛깔
    if(far<.004) col=mix(mix(fl,rk,ro),ct,t); else { float big=texture2D(uN,w*.0013).r, mid=texture2D(uN,w*.0061+.3).g; vec2 q=w/8.5; vec2 iq=floor(q); float best=9.; float id=0.; vec2 off; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 h=vec2(h21(iq+vec2(x,y)),h21(iq+vec2(x,y)+71.)); vec2 d=vec2(x,y)+h-fract(q); float l=dot(d,d); if(l<best){ best=l; id=h21(iq+vec2(x,y)+13.); off=d; } }
    float pine=smoothstep(.50,.60,big*.55+mid*.45+(id-.5)*.35), near=smoothstep(1700.,350.,dd); float dome=mix(.62,1.25-best*1.15,near*.9);
    vec3 pinec=vec3(.024,.050,.026), sp=mix(vec3(.105,.150,.040),vec3(.16,.19,.075),id), su=mix(vec3(.030,.078,.020),vec3(.062,.115,.030),id), au=id<.35?vec3(.30,.13,.022):id<.62?vec3(.26,.055,.020):id<.85?vec3(.26,.19,.040):vec3(.09,.10,.025), wi=mix(vec3(.105,.085,.070),vec3(.15,.125,.105),id); vec3 cn=mix(sp*uSea.x+su*uSea.y+au*uSea.z+wi*uSea.w,pinec*(.8+.5*id),pine); cn*=dome*(.75+.5*big); if(id>.965) cn=mix(cn,vec3(.42,.32,.34),uSea.x*.8);
    col=mix(fl,cn,far); col=mix(col,rk*(.8+.3*dome),ro*(1.-t)); col=mix(col,ct,t); float sn=uSnow*far*(1.-pine*.62)*smoothstep(.30,.65,n.y+b*.3)*.70*(1.-t); col=mix(col,vec3(.62,.67,.74),sn); } } }
  else { b=texture2D(uN,w*.23).g; c=texture2D(uN,w*.9).b; e=texture2D(uN,w*3.1).r;
  if(k<1.5){ col=mix(vec3(.150,.098,.082),vec3(.205,.135,.112),b*.6+c*.4)*(.86+.28*e); vec2 fw=fwidth(w); float px=max(fw.x,fw.y); if(px<.03) col*=.80+.45*(uCat>0.?.5:texture2D(uN,w*11.).g); col*=1.-.20*smoothstep(.62,.78,a); wetk=.46; puddle=smoothstep(.56,.68,a*.65+b*.45); }
  else if(k<2.5){ vec2 t=w/vec2(1.2,.6); t.x+=step(1.,mod(t.y,2.))*.5; vec2 f=abs(fract(t)-.5), px=fwidth(t); float j=max(smoothstep(.5-.012-px.x,.5-.004,f.x),smoothstep(.5-.022-px.y,.5-.008,f.y))*smoothstep(.6,.1,max(px.x,px.y)); col=vec3(.40,.385,.355)*(.86+.22*h21(floor(t)))*(.86+.2*b); col=mix(col,vec3(.18,.17,.15),j*.8); { vec2 pc=w-vec2(-141.5,352.5); float pr=length(pc); if(pr<36.){ float sp=abs(fract(atan(pc.y,pc.x)*2.5465)-.5), pw=fwidth(pr); float bd=max(max(1.-smoothstep(.5,.5+pw,abs(pr-20.)),1.-smoothstep(.5,.5+pw,abs(pr-29.))),step(20.,pr)*step(pr,29.)*(1.-smoothstep(.42,.42+pw,(.5-sp)*pr/2.5465))); col=mix(col*.92,vec3(.215,.175,.155)*(.8+.4*b),bd*.85); } } puddle=smoothstep(.60,.72,a*.65+b*.45)*.7; }
  else if(k<3.5){ vec2 t=vec2(w.x*.994-w.y*.113,w.x*.113+w.y*.994)/.9, f=abs(fract(t)-.5), px=fwidth(t); float j=smoothstep(.5-.02-max(px.x,px.y),.49,max(f.x,f.y))*smoothstep(.6,.1,max(px.x,px.y)); col=vec3(.42,.405,.375)*(.84+.24*h21(floor(t)))*(.85+.25*b)*(1.-.45*j); puddle=smoothstep(.60,.72,a*.65+b*.45)*.7; }
  else if(k<4.5) col=mix(vec3(.10,.095,.080),vec3(.20,.19,.165),c)*(.7+.5*e);
  else if(k<5.5){ vec2 t=w/1.05; t+=.18*vec2(b,c); vec2 f=abs(fract(t)-.5); float j=smoothstep(.44,.49,max(f.x,f.y)); col=vec3(.40,.385,.355)*(.75+.4*h21(floor(t)))*(.85+.25*e); col=mix(col,vec3(.13,.125,.095),j*.7); }
  else if(k<6.5) col=mix(vec3(.20,.145,.085),vec3(.28,.215,.14),c)*(.75+.5*b);
  else if(k<7.5) col=vec3(.24,.235,.225)*(.82+.3*b)*(.9+.2*e);
  else col=mix(vec3(.28,.215,.165),vec3(.36,.285,.22),c)*(.80+.28*b)*(.88+.24*e); }
  // 고양이의 눈높이에서: 잔디밭에는 짧은 잎이 엇갈려 눕고, 길에는 모래알이 보인다
  if(uCat>0.&&dd<14.&&k>.5){ float near=smoothstep(14.,2.5,dd); if(k>7.5&&k<8.5) col*=mix(1.,turf(w,dd),smoothstep(12.,3.,dd)); else { vec3 g1=vn(w*31.,.4), g2=vn(w*83.,1.3); col*=1.+near*((g1.r-.5)*.26+(g2.g-.5)*.46*smoothstep(7.,1.5,dd)+step(.90,g1.b*.6+g2.b*.4)*.35); } }
  if(uWet>.01){ col*=mix(1.,wetk,uWet); gP=puddle*uWet*smoothstep(.9,.99,n.y); col*=1.-.5*gP; gQ*=1.-gP; }
  diffuseColor.rgb=col; }`;
// 북악산에서 화강암이 드러난 정도 0~1. 봉우리와 가파른 등성이에 무리 지어 나타난다. 나무도 그만큼 비운다
export const bare = (x, y, z) => z < 95 ? 0 : Math.max(.12, smooth(1500, 700, Math.hypot(x + 91, y - 713))) * smooth(.52, .70, fbm(x * .016 + 7, y * .016 + z * .012, 4) + .10 * smooth(120, 270, z)) * smooth(95, 150, z);
export function buildLand(scene) {
  const p = A('land|p'), n = A('land|n'), g = new THREE.BufferGeometry(), q = new Float32Array(p.length), w = new Int8Array(p.length / 3 * 4); for (let i = 0, j = 0; i < p.length; i += 3, j += 4) { q[i] = p[i]; q[i + 1] = p[i + 2]; q[i + 2] = -p[i + 1]; w[j] = n[i]; w[j + 1] = n[i + 2]; w[j + 2] = -n[i + 1]; }
  g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(w, 4, true)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(A('land|k')), 1)); g.setAttribute('aT', new THREE.BufferAttribute(new Uint8Array(A('land|t')), 1, true)); g.setAttribute('aS', new THREE.BufferAttribute(new Uint8Array(p.length / 3), 1, true)); g.setIndex(new THREE.BufferAttribute(A('land|i'), 1));
  { const a = new Uint8Array(p.length / 3); for (let i = 0; i < a.length; i++) a[i] = 255 * bare(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); g.setAttribute('aR', new THREE.BufferAttribute(a, 1, true)); }
  const m = new THREE.Mesh(g, named('Land', std({ roughness: .95 }, { wet: 1, vpars: 'attribute float aK,aS,aT,aR; varying float vK,vS,vT,vRk;', vert: 'vK=aK; vS=aS; vT=aT; vRk=aR;', pars: `${TURF} varying float vK,vS,vT,vRk; float gP=0.; vec3 gQ=vec3(0.);
// 되풀이가 눈에 띄지 않게, 방향과 크기가 다른 두 무늬를 얼룩마다 바꿔 쓴다
vec3 mixN(vec2 p){ return mix(texture2D(uN,mat2(.80,.60,-.60,.80)*p).rgb,texture2D(uN,mat2(.36,-.93,.93,.36)*p*.71+.4).gbr,smoothstep(.38,.62,texture2D(uN,p*.083+.2).b)); }
vec3 h3(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec3 vn(vec2 p, float r){ p=mat2(cos(r),sin(r),-sin(r),cos(r))*p; vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(h3(i),h3(i+vec2(1.,0.)),f.x),mix(h3(i+vec2(0.,1.)),h3(i+1.),f.x),f.y); }`, albedo: GROUND, rough: 'if(uWet>.01&&vK>.5) roughnessFactor=mix(mix(.95,.42,uWet),.08,gP);', bump: 'if(vK<.5||vK>7.5&&vK<8.5) normal=normalize(normal+mat3(viewMatrix)*gQ*.95);', emit: 'if(gP>.01){ vec3 V=normalize(vW-cameraPosition), R=reflect(V,vec3(0.,1.,0.)); totalEmissiveRadiance+=skyAt(R)*gP*(.05+.95*pow(1.-max(-V.y,0.),5.))*.9; }' }))); m.receiveShadow = true; m.renderOrder = 2; m.castShadow = false; m.matrixAutoUpdate = false; scene.add(m); return m;
}
// ── 개울: 녹지원을 돌아 내려가는 얕은 물. 겨울에는 가장자리부터 언다
export function buildStream(scene) {
  const L = M.path.stream, n = L.length, C = 7, wid = 2.8, p = [], uv = [], ix = []; let s = 0;
  for (let i = 0; i < n; i++) { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d; if (i) s += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); for (let j = 0; j < C; j++) { const t = (j / (C - 1) - .5) * wid; p.push(L[i][0] + nx * t, L[i][2] + .16 - .03 * Math.abs(t), -(L[i][1] + ny * t)); uv.push(t, s); if (i && j) { const e = i * C + j; ix.push(e - C - 1, e - 1, e - C, e - C, e - 1, e); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  const WAVE = 'vec2 q=vF; float sp=uT*1.0*(1.-.75*uSea.w); float fr=fract(q.y/2.6); float a=texture2D(uN,vec2(q.x*.16,(q.y-sp)*.07)).r, b=texture2D(uN,vec2(q.x*.42+.3,(q.y-sp*1.5)*.15)).g, c=texture2D(uN,vec2(q.x*1.3,(q.y-sp*2.1)*.42)).b; float fall=smoothstep(.72,1.,fr+(a-.5)*.7)*.6;';
  const m = new THREE.Mesh(g, named('Water', std({ roughness: .10, metalness: 0 }, { snow: false, wet: 1, vpars: 'varying vec2 vF;', vert: 'vF=uv;', pars: 'varying vec2 vF;', albedo: `${WAVE} float foam=clamp(smoothstep(.66,.90,b*.55+c*.45+fall*.32),0.,1.)*.55; float ice=uSea.w*smoothstep(.2,1.2,abs(q.x)+(a-.5)*2.); diffuseColor.rgb=mix(mix(vec3(.030,.046,.032),vec3(.075,.095,.062),a),vec3(.62,.68,.68),foam*(1.-ice)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.74,.80)*(.8+.3*c),ice*.85);`, rough: 'roughnessFactor=mix(.10,.8,smoothstep(.2,.5,diffuseColor.r));', bump: relief(`${WAVE} hg=(b*.6+c*.25)*.10+fall*.05;`), emit: '{ vec3 V=normalize(vW-cameraPosition), R=reflect(V,normalize((vec4(normal,0.)*viewMatrix).xyz)); R.y=abs(R.y); totalEmissiveRadiance+=skyAt(R)*(.02+.42*pow(1.-max(-V.y,0.),4.)); }' }))); m.receiveShadow = true; m.renderOrder = 3; scene.add(m); return m;
}
// ── 소정원의 못: 둘레의 나무와 하늘이 비친다. 멀거나 화면에 없으면 비친 모습을 다시 그리지 않는다
export class Pond extends Mirror {
  constructor(scene, hidden) {
    super(scene, hidden); const { x, y, z } = M.pond, h = z - M.z0, g = new THREE.ShapeGeometry(new THREE.Shape(M.shore.map(p => new THREE.Vector2(p[0] - x, p[1] - y)))); g.rotateX(-Math.PI / 2);
    this.y = h - .10; this.at = P(x, y, this.y); this.uK = { value: 0 }; const lily = '{ vec2 q=vW.xz*.62; vec2 i=floor(q); lil=0.; for(int a=-1;a<2;a++) for(int b=-1;b<2;b++){ vec2 c=i+vec2(a,b), h=vec2(h21(c),h21(c+9.)); float on=step(.60,texture2D(uN,c*.045).r+h.x*.18); vec2 d=c+.2+.6*h-q; float r=length(d), an=atan(d.y,d.x)+h.x*6.28; lil=max(lil,on*smoothstep(.24+.10*h.y,.21+.10*h.y,r)*step(.16,abs(an-6.28*floor(an/6.28+.5)))); } lil*=1.-uSea.w; }';
    const m = named('Water', std({ roughness: .06, transparent: false }, { snow: false, wet: 1, pars: 'uniform sampler2D uM; uniform mat4 uTM; uniform float uK; float lil;', albedo: `${lily} diffuseColor.rgb=mix(vec3(.018,.034,.026),mix(vec3(.050,.125,.028),vec3(.10,.17,.04),h21(floor(vW.xz*.62))),lil); { float ice=uSea.w*smoothstep(.35,.6,texture2D(uN,vW.xz*.05).r+.25); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.62,.68),ice*.7); }`, rough: 'roughnessFactor=mix(.06,.6,max(lil,uSea.w*.7));', bump: relief('hg=(texture2D(uN,vW.xz*.06+uT*.008).r+texture2D(uN,vW.xz*.13-uT*.011).g)*.040*(1.-lil)*(1.-.8*uSea.w);'), emit: `{ vec3 V=normalize(vW-cameraPosition), N=normalize((vec4(normal,0.)*viewMatrix).xyz), R=reflect(V,N); R.y=abs(R.y); vec4 s=uTM*vec4(vW,1.); vec2 uvm=s.xy/s.w+N.xz*vec2(.55,.75); vec3 r=mix(skyAt(R),textureLod(uM,clamp(uvm,.002,.998),1.5).rgb,uK); float f=.06+.94*pow(1.-max(-dot(V,N),0.),4.); totalEmissiveRadiance+=r*f*(1.-lil*.92)*(1.-uSea.w*.5); }` })), o = m.onBeforeCompile; m.onBeforeCompile = s => { o(s); Object.assign(s.uniforms, this.uniforms, { uK: this.uK }); };
    this.mesh = new THREE.Mesh(g, m); this.mesh.position.copy(this.at); this.mesh.receiveShadow = true; this.mesh.renderOrder = 3; scene.add(this.mesh); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.ball = new THREE.Sphere(this.at, 15); this.n = 0;
  }
  paint(renderer, cam) {      // 두 화면에 한 번만 다시 그린다
    const d = cam.position.distanceTo(this.at), k = Math.max(0, Math.min(1, (150 - d) / 40)); this.uK.value = k; if (k <= 0) return; this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (!this.fr.setFromProjectionMatrix(this.pm).intersectsSphere(this.ball)) return; if (this.n++ % 2) return; this.aim(cam, this.y); this.draw(renderer, { shadow: 'keep' });
  }
}
// 숲 그늘: 나무가 덮은 정도를 땅의 꼭짓점마다 적어, 나무 사이의 바닥을 어둡게 하고 낙엽을 늘린다
export function shadeLand(land, list) {
  const n = 400, s = 4, x0 = -640, z0 = -960, G = new Float32Array(n * n), p = land.geometry.attributes.position, a = land.geometry.attributes.aS;
  for (const { kind, at, h } of list) { const r = h * (kind === 'pine' ? .30 : .38) + 1.2, i0 = (at[0] - x0) / s, j0 = (at[2] - z0) / s, q = r / s; for (let j = Math.max(0, Math.floor(j0 - q)); j <= Math.min(n - 1, j0 + q); j++) for (let i = Math.max(0, Math.floor(i0 - q)); i <= Math.min(n - 1, i0 + q); i++) G[j * n + i] += Math.max(0, 1.1 - Math.hypot(i - i0, j - j0) / q) * (h < 3 ? .3 : .8); }
  for (let v = 0; v < p.count; v++) { const x = (p.getX(v) - x0) / s, z = (p.getZ(v) - z0) / s, i = Math.floor(x), j = Math.floor(z); if (i < 0 || j < 0 || i > n - 2 || j > n - 2) continue; const u = x - i, w = z - j, g = (i, j) => G[j * n + i]; a.setX(v, Math.min(1, (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - w) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * w)); }
  a.needsUpdate = true;
}
// ── 숲. lines: 시점마다 카메라에서 바라볼 곳까지의 선분. 그 앞을 막는 나무는 심지 않는다
export function buildTrees(scene, sun, lines, o = {}) {
  const k = A('trees|k'), p = A('trees|p'), L = [], R = rng(17); const shut = (x, y, z, h) => lines.some(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = Math.max(-.04, Math.min(.8, ((x - a[0]) * dx + (y - a[1]) * dy) / q)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < h * .34 + 1.2 && z + h > a[2] + (b[2] - a[2]) * t - 2.4; });
  for (let i = 0; i < k.length; i++) if (p[i * 4 + 2] > 1900 && bare(p[i * 4] / 20, p[i * 4 + 1] / 20, p[i * 4 + 2] / 20) > .45 + .4 * R()) continue; else if (!shut(p[i * 4] / 20, p[i * 4 + 1] / 20, p[i * 4 + 2] / 20, p[i * 4 + 3] / 20)) L.push({ kind: M.trees[k[i]], at: [p[i * 4] / 20, p[i * 4 + 2] / 20, -p[i * 4 + 1] / 20], h: p[i * 4 + 3] / 20, tint: (v => [v * (.92 + .16 * R()), v, v * (.85 + .2 * R())])(.72 + .34 * R()) });
  const T = new Trees(scene, (a, b) => std(a, { ...b, snow: false, wet: .9 }), L, { sun, season: '여름', ...o }); T.root.traverse(m => { m.renderOrder = 3; }); return T;
}
// 길가 등의 빛점
export function buildLamps(scene) { const L = [...M.lamps.map(l => [l[0], l[1], l[2] + 3.2, .62, 1.]), ...M.low.map(l => [l[0], l[1], l[2] + .75, .26, .7])], g = glow(L.length, { uniforms: U, head: HEAD, min: '1.6', max: '24.', dim: '.42', ramp: '.0', fade: ['3000.', '1.4'] }); L.forEach(([x, y, z, r, k], i) => setGlow(g, i, x, z, -y, r, 1.5 * k, 1.05 * k, .56 * k)); glowChanged(g); g.frustumCulled = false; scene.add(g); return g; }
// ── 철마다 날리는 것: 봄 꽃잎, 가을 낙엽, 겨울 눈. 카메라 둘레의 상자 안을 되돌며 떨어진다
export function buildFall(scene) {
  const n = 2600, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), R = rng(12); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < n * 4; i++) a[i] = R(); g.setAttribute('aF', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uB: { value: new THREE.Vector3(34, 20, 34) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 aF; uniform vec3 uB; uniform float uT; uniform vec4 uSea; varying vec2 vQ; varying float vR,vA; void main(){ vQ=position.xy; vR=aF.w; float sn=uSea.w, sp=mix(.75,1.25,sn)*(.7+.6*aF.w); vec3 p=vec3(aF.x*uB.x+uT*(.35+.3*sn),aF.y*uB.y-uT*sp,aF.z*uB.z+uT*.22); p.x+=sin(uT*(.7+aF.w)+aF.x*40.)*.35; p.z+=cos(uT*(.6+aF.z)+aF.y*40.)*.35; vec3 c=cameraPosition-uB*.5; p=c+mod(p-c,uB); float d=distance(p,cameraPosition), keep=step(aF.w,sn>.5?1.:uSea.x*.16+uSea.z*.10); float s=mix(.030,.016,sn)*keep*step(1.2,d); vA=smoothstep(17.,9.,d); vec4 v=viewMatrix*vec4(p,1.); float t=uT*(1.5+aF.x*2.)+aF.y*20., f=mix(cos(t*1.3),1.,sn); v.xy+=mat2(cos(t),sin(t),-sin(t),cos(t))*(position.xy*vec2(1.,f)*s*(1.+uSea.z*.7)); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform vec4 uSea; uniform vec3 uSunCol,uHor; varying vec2 vQ; varying float vR,vA; void main(){ float r=length(vQ*vec2(1.,mix(1.35,1.,uSea.w))); if(r>1.) discard; vec3 c=uSea.w>.5?vec3(.9,.94,1.):uSea.x>.5?vec3(.86,.62,.68):mix(vec3(.55,.20,.03),vec3(.62,.42,.06),fract(vR*77.)); gl_FragColor=vec4(c*(uHor*.75+uSunCol*.12+.02),smoothstep(1.,.5,r)*vA*mix(.9,.75,uSea.w)); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; scene.add(o); return o;
}
