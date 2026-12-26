import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, HEAD, sheet, V3 } from './look.js';
import { rng } from '../../../../shared/noise.js';
import { Mirror } from '../../../../shared/mirror.js';
// 본관 안: 현관과 계단, 로텐더홀, 본회의장. 자리와 치수는 inside.py와 같다. (x, 높이, z), 정문은 +z
export const F0 = 5, F3 = 9.95, Z0 = 8.95, DOOR = 35.3, FOOT = 30.86, HALL = 20, OPEN = 14, OX = -51.5, RB = 20.6, GZ = 14.35, PW = 2.3, XA = OX + RB;
export const inShell = (x, z, m = 0) => Math.pow(Math.abs(x + 40.4) / (18.6 - m), 3.3) + Math.pow(Math.abs(z) / (22.8 - m), 3.3) < 1;
export const fanR = (x, z) => Math.hypot(x - OX, z);
export const chamberY = r => r < 5.6 ? Z0 : r > 18.8 ? F3 : Z0 + .1 * (Math.min(9, Math.floor((r - 5.6) / 1.32)) + 1);
// 계단: 아래에서 15단, 참, 15단
export const stairY = z => { z = Math.abs(z); const R = .165, T = .32, a = FOOT; if (z >= a) return F0; const k = Math.floor((a - z) / T); if (k < 14) return F0 + R * (k + 1); const m = a - 14 * T - 1.9; if (z > m) return F0 + R * 15; return Math.min(F3, F0 + R * (16 + Math.floor((m - z) / T))); };
export const tierY = r => GZ + .34 * Math.max(0, Math.min(8, Math.floor((r - RB + .5) / .98)));

// ── 실내의 빛. 창과 등의 자리를 알고 있으므로 셰이더에서 바로 계산한다. 하늘빛과 해는 문과 창으로만 들어온다
export const LIGHT = `
const float F3=9.95; float under, floorY0;
float rectE(vec3 P, vec3 N, vec3 c, vec3 n, float area){ vec3 d=c-P; float r2=dot(d,d); d/=sqrt(r2); return max(dot(N,d),0.)*max(dot(-d,n),0.)*area/(r2*3.14+area*.35); }
vec3 chamber(vec3 P, vec3 N){ float E=0.; for(int i=0;i<7;i++){ float a=float(i)*1.0472; vec3 c=vec3(-42.5,23.4,0.)+(i<6?vec3(5.8*cos(a),0.,7.4*sin(a)):vec3(0.)); vec3 d=c-P; float r2=dot(d,d); d/=sqrt(r2); E+=max(dot(N,d),0.)*max(d.y,0.)/(r2+18.); }
  float r=length(P.xz-vec2(-51.5,0.)); under=smoothstep(19.2,21.6,r)*smoothstep(15.1,14.2,P.y)*step(-51.5,P.x); float up=.5+.5*N.y;
  float coveD=smoothstep(17.5,21.,P.y); vec3 k=vec3(1.,.87,.70);
  vec3 L=k*uHouse*E*42.*(1.-.92*under); L+=k*uHouse*mix(vec3(.17,.145,.125),vec3(.26,.25,.24),up)*(1.-.45*under)*(1.-.30*coveD);
  vec2 g=vec2(P.z,r-20.6); L+=vec3(1.,.82,.6)*under*(.10+.18*uHouse)*(.6+.6*up); L+=vec3(.55,.68,1.)*(1.-uMeet)*.035*up; return L; }
float down(float u, float v, float h){ float q=mod(u+18.15+1.65,3.3)-1.65; return exp(-(q*q+v*v)*(.42/(.35+h*.22)))/(.55+h*.18); }
vec3 warm=vec3(1.,.80,.56);
vec3 rotunda(vec3 P, vec3 N){ float ax=max(abs(P.x),abs(P.z)), ex=ax-14.; vec3 day=uSkyC*vec3(1.12,1.,.84), L=vec3(0.); float lev=P.y<14.2?0.:floor((P.y-14.2)/4.95)+1.; float out_=smoothstep(-1.5,3.5,ex)*(1.-smoothstep(39.,41.,P.y)); under=out_;
  vec3 disc=day*4.2+warm*uLamp*1.15; float E=rectE(P,N,vec3(0.,54.,0.),vec3(0.,-1.,0.),1150.)*mix(1.,.10,out_); L+=disc*E;
  if(P.y>40.5) L+=day*(.42+.30*N.y)+warm*uLamp*.34*(.7+.5*smoothstep(66.,46.,P.y));
  float u=abs(P.x)>abs(P.z)?P.z:P.x, h=(14.15+lev*4.95)-P.y; if(ax<20.4&&P.y<39.7&&ex>-4.){ float d=down(u,ax-17.,max(h,0.)); float up=max(N.y,0.), side=1.-abs(N.y); L+=warm*(.75+.55*uLamp)*d*(up*1.15+side*.42)*smoothstep(-4.,1.5,ex); if(side>.5) L+=warm*(.75+.55*uLamp)*down(u,3.2,h*.8+.3)*.75*smoothstep(4.2,.6,h)*step(4.,ex); }
  float bounce=mix(.30,.20,out_); L+=(day*1.7+warm*(.22+uLamp*.62))*bounce*(.75+.25*N.y)+warm*.07*(1.-out_*.3);
  if(P.y<14.2){ L+=(uHor*.9)*rectE(P,N,vec3(0.,9.6,35.3),vec3(0.,0.,-1.),120.)*.55; }
  if(N.y>.7&&P.y<10.2) L*=.62+.38*smoothstep(20.,18.4,ax); if(N.y<-.6&&ex>0.) L=L*1.05+warm*.07; return L; }
// 문으로 드는 햇빛: 해 쪽으로 쏜 광선이 유리 문을 지나고 처마에 막히지 않는지 본다
vec3 sunIn(vec3 P, vec3 N){ float c=dot(N,uSun); if(c<=0.||uSun.z<.05) return vec3(0.); float t=(35.3-P.z)/uSun.z; vec3 q=P+uSun*t; float e=.03+t*.006; vec2 f=smoothstep(vec2(7.4,13.3),vec2(7.4,13.3)-e,vec2(abs(q.x),q.y)); float o=f.x*f.y*step(5.,q.y); vec3 r=q+uSun*(21.7/uSun.z); o*=smoothstep(38.2,37.4,r.y);
  float b=(q.x+7.05)/2.94, m=abs(fract(b+.5)-.5)*2.94; o*=smoothstep(.28-e,.28+e,m); o*=mix(1.,smoothstep(.04-e,.04+e,abs(fract(b)-.5)*2.94),.8)*smoothstep(.07-e,.07+e,abs(q.y-7.6))*smoothstep(.07-e,.07+e,abs(q.y-10.4)); return uSunC*c*o*.72; }
vec3 porch(vec3 P, vec3 N){ float front=step(0.,P.z); vec3 L=vec3(0.); for(int i=-1;i<2;i++) L+=(uHor*1.15+uSkyC*.4)*rectE(P,N,vec3(float(i)*4.9,9.1,35.3),vec3(0.,0.,-1.),41.)*front; float a=abs(P.z), h=14.2-P.y; vec2 q=vec2(mod(P.x+7.4,3.7)-1.85,mod(a-20.,3.825)-1.9125); float up=max(N.y,0.);
  L+=warm*(.35+.65*uLamp)*(up*exp(-dot(q,q)*.35/(.3+h*.12))*.8+(1.-abs(N.y))*(.16+.55*exp(-pow((P.y-11.6)*.55,2.))*(exp(-pow((a-24.2),2.)*.20)+exp(-pow((a-27.6),2.)*.2)))+.13+.05*N.y); L+=uSkyC*.10*front; if(front>.5) L+=sunIn(P,N); return L; }
vec3 passage(vec3 P, vec3 N){ float q=mod(P.x+33.,2.7)-1.35; return warm*(.40+.60*uLamp)*(.30+.55*max(N.y,0.)*exp(-(q*q+P.z*P.z)*.5)+.3*(1.-abs(N.y))*exp(-q*q)*smoothstep(10.5,13.,P.y))+(uSkyC*.8+warm*uLamp*.3)*smoothstep(-26.,-19.8,P.x)*.18; }
float zone(vec3 P){ return P.x<-31.2||P.x<-20.2&&P.y>13.4&&P.y<26.?0.:P.x<-19.95&&abs(P.z)<3.&&P.y<13.4?1.:abs(P.z)>20.03&&P.y<14.3?2.:3.; }
vec3 roomLight(vec3 P, vec3 N){ under=0.; float z=zone(P); return z<.5?chamber(P,N):z<1.5?passage(P,N):z<2.5?porch(P,N):rotunda(P,N)+(P.z>0.?sunIn(P,N):vec3(0.)); }
// 반들거리는 면에 비치는 것: 본회의장은 천장의 타원 등밭, 나머지는 위쪽의 밝은 곳
vec3 shine(vec3 P, vec3 R, float rough){ float z=zone(P); if(z<.5){ if(R.y<.02) return vec3(.05,.035,.025)*uHouse; vec3 q=P+R*((23.2-P.y)/R.y); float e=length((q.xz-vec2(-42.5,0.))/vec2(8.8,11.4)); vec2 g=(q.xz+vec2(42.5,0.))/vec2(.973,.843); g.x+=.5*mod(floor(g.y+.5),2.); float dt=length((fract(g+.5)-.5)*vec2(.97,.84)); float k=mix(smoothstep(.30,.10,dt)*5.,.62,smoothstep(.0,.35,rough+.1)); return mix(vec3(.09,.055,.035),vec3(1.,.86,.64)*k,smoothstep(1.+rough,1.-rough*.6,e))*uHouse; }
  if(z>2.5) return (uSkyC*2.+warm*uLamp*.7)*smoothstep(.0,1.,R.y)*(1.-.7*under)+warm*.10; return warm*(.12+.25*uLamp)+uHor*.5*step(1.5,z)*max(R.z,0.); }
`;
const NOISE = 'vec4 n4(vec2 p){ return texture2D(uN,p); }\n';
// 재질: a = 빛깔 고치는 코드(c, P, N, u = 면을 따라 간 거리), g = [반사, 거칠기], e = 스스로 내는 빛
const VERT = `varying vec3 vP,vN,vL0; varying vec2 vI; @A void main(){ vec4 w=vec4(position,1.); vec3 n=normal; vL0=position; vI=vec2(0.);
  #ifdef USE_INSTANCING
    w=instanceMatrix*w; n=mat3(instanceMatrix)*n; vI=vec2(fract(instanceMatrix[3].x*7.13+instanceMatrix[3].z*3.71),1.);
  #endif
  @I vP=w.xyz; vN=n; gl_Position=projectionMatrix*viewMatrix*w; }`;
export function room(color, { a = '', g, e = '', pars = '', att = '', inst = '', uniforms = {}, side = THREE.DoubleSide, bump = '' } = {}) {
  return new THREE.ShaderMaterial({ side, uniforms: { ...U, uCol: { value: color }, ...uniforms }, vertexShader: VERT.replace("@A", att).replace("@I", inst), fragmentShader: `uniform vec3 uCol; varying vec3 vP,vN,vL0; varying vec2 vI; ${HEAD}${NOISE}${LIGHT}${pars}
    void main(){ vec3 P=vP, N=normalize(vN); if(dot(N,cameraPosition-P)<0.) N=-N; vec3 c=uCol, V=normalize(P-cameraPosition); vec3 an=abs(N); float cd=distance(P,cameraPosition), det=exp(-cd*.05); vec2 uv=an.y>max(an.x,an.z)?P.xz:an.x>an.z?P.zy:P.xy; ${a} ${bump}
      vec3 col=c*roomLight(P+N*.01,N); ${g ? `{ vec3 R=reflect(V,N); float F=${g[0]}+(1.-${g[0]})*pow(1.-max(dot(-V,N),0.),5.)*${g[2] ?? '.6'}; col=mix(col,shine(P,R,${g[1]}),F); }` : ''} ${e}
      gl_FragColor=vec4(clamp(col,0.,8.),1.); }` });
}
const WOODG = 'float w0=n4(vec2(uv.x*1.9,uv.y*.11)).r, w1=n4(vec2(uv.x*7.,uv.y*.35)).g; c*=.62+.42*w0+.34*w1;', STONE = k => `float s0=n4(uv*vec2(.10,.42)+floor(P.y/1.2)*.37).r, s1=n4(uv*vec2(.6,2.6)).g, s2=n4(uv*2.7).b; c*=(.62+.38*s0+.24*s1+.14*s2)*${k};`, VEIN = 'vec2 mq=uv+floor(uv/1.3)*7.7; float v0=n4(mq*.17).r, v1=n4(mq*.61+v0*.5).g, vn=smoothstep(.06,.0,abs(v0+.35*v1-.62)); c*=.80+.32*v1; c=mix(c,c*vec3(1.5,1.45,1.35)+.03,vn*.45);';
const BODY = 'c*=.45+.55*smoothstep(-.05,.75,vL0.y); ';
const LOOKS = {
  InTravertine: { a: STONE('1.06') + ' c*=.94+.10*h21(floor(vec2(uv.x/2.5+.02,(P.y-9.95)/1.17)));', g: ['.03', '.4', '.35'] }, InMarbleP: { a: VEIN, g: ['.04', '.15'] }, InMarbleB: { a: VEIN, g: ['.04', '.12'] }, InMarbleN: { a: VEIN, g: ['.04', '.12'] }, InMarbleO: { a: VEIN, g: ['.04', '.12'] }, InMarbleG: { a: VEIN, g: ['.04', '.15'] }, InMarbleW: { a: VEIN, g: ['.04', '.15'] },
  InPlaster: { a: 'c*=.94+.08*n4(uv*.2).r;' }, InBronze: { a: 'if(vI.y>.5) c*=1.25;', g: ['.10', '.3', '.5'], e: 'if(vI.y>.5) col+=vec3(1.,.74,.42)*uHouse*(.05+.16*smoothstep(.55,.05,length(vL0.xz)));' }, InSteel: { g: ['.45', '.3'] }, InRedCarpet: { a: 'c*=.55+.5*n4(uv*3.1).r+.3*n4(uv*9.).g*det;' },
  // 꽃살무늬 난간: 육각 꽃과 빗살
  InLattice: { a: 'float lu=abs(P.x)>abs(P.z)?P.z:P.x; vec2 lp=vec2(lu,P.y)*4.6; vec2 l1=vec2(lp.x*.866+lp.y*.5,lp.y), l2=vec2(-lp.x*.866+lp.y*.5,0.); float f0=abs(fract(l1.x)-.5), f1_=abs(fract(l2.x)-.5), f2=abs(fract(lp.y)-.5); float fw=fwidth(lp.y)+fwidth(lp.x); float ln=1.-min(min(f0,f1_),f2)*2.; ln=mix(smoothstep(.62,.80,ln),.45,smoothstep(.3,1.1,fw)); c=mix(vec3(.018,.014,.012),vec3(.26,.165,.09),ln);', g: ['.05', '.4', '.4'] },
  InWood: { a: WOODG + ' c*=.88+.24*h21(vec2(floor(atan(P.z,P.x+40.4)*70.),3.)); c=mix(c,c*vec3(.62,.55,.50),smoothstep(17.,21.,P.y)*.6);', g: ['.03', '.45', '.3'] }, InWoodCeil: { a: 'float pl=fract(P.z/.32); c*=(.75+.45*h21(vec2(floor(P.z/.32),floor(P.x/2.4+.5*mod(floor(P.z/.32),2.)))))*(.35+.65*step(.07,pl));' }, InWoodDark: { a: BODY.replace('.45+.55', '.7+.3') + WOODG, g: ['.05', '.18'] }, InGroove: {},
  InDesk: { a: 'float da=length(P.xz-vec2(-51.5,0.)), dt=atan(P.z,P.x+51.5)*da; float g0=n4(vec2(dt*.09,da*2.1+P.y)).r, g1=n4(vec2(dt*.4,da*9.+P.y*5.)).g; c*=.62+.45*g0+.32*g1; c*=mix(.55,1.,smoothstep(.0,.75,P.y-chY(da)));', pars: 'float chY(float r){ return 8.95+.1*(min(9.,floor((r-5.6)/1.32))+1.); }\n', g: ['.045', '.16', '.8'] }, InDeskTrim: { a: WOODG, g: ['.04', '.25'] },
  InChair: { a: BODY + 'c*=.9+.12*n4(vL0.zy*4.+vI.x).r+.06*vI.x;', g: ['.03', '.5', '.35'] }, InChairBlue: { a: BODY + 'c*=.86+.2*n4(uv*5.).r;' }, InLeather: { a: 'c*=.7+.4*n4(uv*3.).r;', g: ['.05', '.3'] },
  InPanel: { a: 'c*=.95+.07*n4(uv*.3).r;' }, InMaroon: { a: 'float k0=step(.5,fract(uv.x*3.1)); c*=.85+.2*n4(uv*2.).g;', g: ['.04', '.3'] }, InStone: { a: 'c*=.8+.5*n4(uv*1.2).r;', g: ['.05', '.08'] }, InGold: { a: 'c*=vec3(1.05,.98,.85);', g: ['.45', '.3'] }, InGoldSkirt: { a: 'c*=.75+.4*n4(uv*.8).r;', e: 'col+=c*vec3(1.,.78,.44)*uHouse*(.20+.75*smoothstep(21.6,24.2,P.y));' },
  InBlack: { a: 'float sl=step(.35,fract(P.y*9.)); if(P.x<-57.3&&P.y>16.) c*=.4+.9*sl;', g: ['.04', '.4', '.4'] }, InTerminal: { g: ['.05', '.3'] }, InGlassCeil: { a: '', e: 'vec2 gq=vec2(P.x*.866+P.z*.5,P.z)*.6, gr=vec2(-P.x*.866+P.z*.5,0.)*.6; float ln=min(min(abs(fract(gq.x)-.5),abs(fract(gr.x)-.5)),abs(fract(gq.y)-.5)); col=mix(vec3(.05,.045,.035),vec3(.66,.72,.66)*(.75+.4*n4(P.xz*.07).r),smoothstep(.02,.05,ln))*uHouse*.62;' },
  InDomeShell: { a: 'float th=atan(P.z,P.x); c*=.92+.10*n4(vec2(th*3.,P.y*.05)).r;' }, InDomeRib: {}, InDoor: { a: WOODG, g: ['.045', '.25'] }, InPlant: { a: 'c*=.5+1.1*n4(uv*2.).r;' },
  InLamp: { a: 'c*=.8;', e: 'if(zone(P)<.5){ float on=mix(step(vI.x,.24)*.75,1.,uMeet); col=vec3(1.,.84,.60)*(.05+3.4*on*max(uHouse,.35)); } else col=vec3(1.,.76,.46)*(.7+1.5*uLamp);' }, InDown: { e: 'float cb=step(zone(P),.5); col=vec3(1.,.84,.62)*mix(1.2+1.6*uLamp,(P.y<16.?.8:.15)+2.2*uHouse,cb);' },
  InOculus: { e: 'float rr=length(P.xz); col=(uSkyC*2.1+vec3(1.,.88,.66)*(.15+1.25*uLamp))*(.72+.28*smoothstep(4.,0.,rr))*(rr>4.2?.92+.1*n4(P.xz*.2).r:1.);' }, InWindow: { e: 'col=uHor*1.35+uSkyC*.8+vec3(.01,.012,.02); col*=.4+.6*step(.06,abs(fract((P.y-45.2)/1.4)-.03));' },
  InFlagWhite: {}, InFlagRed: {}, InFlagBlue: {}, InFlagBlack: {}
};
// ── 본회의장 바닥에 지는 책상과 의자의 그늘
// 그늘을 다 그린 뒤 한 번만 흐린다. 하나씩 흐리면 자리 수백 개에 1초가 넘게 걸린다
const shadeMap = seats => { const k = 1024 / 48, X = x => (x + 64) * k, Y = z => (z + 24) * k, all = sheet(1024, 1024, c => { c.fillStyle = 'rgba(0,0,0,.62)';
  for (const [x, z, a, desk] of seats) { c.save(); c.translate(X(x), Y(z)); c.rotate(a); desk ? c.fillRect(-.30 * k, -.55 * k, .62 * k, 1.1 * k) : c.fillRect(-.27 * k, -.30 * k, .60 * k, .60 * k); c.restore(); } });
  return sheet(1024, 1024, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 1024); c.filter = 'blur(4px)'; c.drawImage(all.image, 0, 0); }); };

export const NAMES = Object.keys(LOOKS);
export class Rooms {
  constructor(scene, meshes) {
    const G = { hall: new THREE.Group(), chamber: new THREE.Group() }; Object.assign(this, G); scene.add(G.hall, G.chamber); const same = new Map(), mats = new Map(), q = new THREE.Matrix4(), v = V3(), box = new THREE.Box3(); this.seats = []; const shade = []; this.mats = mats;
    const M = n => { if (!mats.has(n.name)) mats.set(n.name, room(n.color.clone(), LOOKS[n.name] ?? {})); return mats.get(n.name); };
    for (const m of meshes) { const g = m.geometry, k = g.uuid + m.material.name; if (!same.has(k)) same.set(k, []); same.get(k).push(m); }
    for (const L of same.values()) {
      const m = L[0], n = m.material.name.split('.')[0]; if (L.length < 3) { for (const s of L) this.split(s, n, M, G); continue; }
      if (n === 'InDisplay') { L.forEach(s => { s.getWorldPosition(v); const r = new THREE.Euler().setFromQuaternion(s.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y; const [x, z] = [v.x, v.z]; shade.push([x, z, -r, 1]); this.seats.push({ x, y: v.y, z, a: r, m: s.matrixWorld.clone() }); }); this.screens(m.geometry, G); continue; }
      if (n === 'InChair' && L.length > 100) L.forEach(s => { s.getWorldPosition(v); shade.push([v.x, v.z, -new THREE.Euler().setFromQuaternion(s.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y, 0]); (this.chairs ??= []).push([v.x, v.y, v.z, new THREE.Euler().setFromQuaternion(s.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y]); });
      const I = new THREE.InstancedMesh(m.geometry, M({ name: n, color: m.material.color }), L.length); L.forEach((s, i) => I.setMatrixAt(i, s.matrixWorld)); I.frustumCulled = false; G.chamber.add(I);
    }
    this.block = new Set(shade.flatMap(([x, z, a, d]) => { const r = []; for (let i = -.45; i <= .46; i += .15) for (let j = -.5; j <= .51; j += .15) r.push(Math.round((x + i) / .15) * 9999 + Math.round((z + j) / .15)); return r; }));
    const sh = shadeMap(shade); mats.set('InCarpet', room(new THREE.Color(.25, .275, .30), { uniforms: { uAO: { value: sh } }, pars: 'uniform sampler2D uAO;\n', a: 'float ao=texture2D(uAO,vec2((P.x+64.)/48.,1.-(P.z+24.)/48.)).r; vec2 tq=floor(uv*22.); c*=(.70+.35*n4(uv*.6).r+.30*n4(uv*7.).g*det)*(.92+.16*h21(tq)*det); c=mix(c,vec3(.20,.17,.13),.25*step(.72,n4(uv*1.7).b)); if(N.y>.7&&P.y<10.3) c*=ao;' })); G.chamber.traverse(m => { if (m.name === 'InCarpet') m.material = mats.get('InCarpet'); });
    this.floor(scene); this.marks = { vote: 0 };
  }
  // 한 재질의 큰 메시를 홀과 본회의장으로 나눈다
  split(m, n, M, G) {
    const g = m.geometry, p = g.attributes.position, ix = g.index.array, A = [], B = []; for (let i = 0; i < ix.length; i += 3) (p.getX(ix[i]) < -31.2 || p.getX(ix[i]) < -20.15 && p.getY(ix[i]) > 13.4 && p.getY(ix[i]) < 26 ? B : A).push(ix[i], ix[i + 1], ix[i + 2]);
    if (n === 'InScreen') { this.boards(m, G); return; }
    const low = i => Math.abs(p.getY(i) - F3) < .02 && g.attributes.normal.getY(i) > .9 && Math.abs(p.getZ(i)) < 20.01, stone = /^InMarble/.test(n), C = []; if (stone) { const K = []; for (let i = 0; i < A.length; i += 3) (low(A[i]) && low(A[i + 1]) && low(A[i + 2]) ? C : K).push(A[i], A[i + 1], A[i + 2]); A.length = 0; for (const k of K) A.push(k); }
    [[A, G.hall], [B, G.chamber], [C, G.hall, 1]].forEach(([L, to, f]) => { if (!L.length) return; const h = new THREE.BufferGeometry(); h.setAttribute('position', p); h.setAttribute('normal', g.attributes.normal); h.setIndex(L); const o = new THREE.Mesh(h, M({ name: n, color: m.material.color })); o.name = n; o.frustumCulled = false; to.add(o); if (f) (this.stone ??= []).push([o, n, m.material.color]); });
  }
  // 반들거리는 홀 바닥: 장면을 바닥에 뒤집어 그린 그림을 돌의 거칠기만큼 번지게 읽는다
  floor(scene) {
    this.mirror = new Mirror(scene, []); this.uM = { value: 0 }; for (const [o, n, c] of this.stone) o.material = room(c.clone(), { ...LOOKS[n], uniforms: { ...this.mirror.uniforms, uMir: this.uM }, pars: 'uniform sampler2D uM; uniform mat4 uTM; uniform float uMir;\n', g: undefined,
      e: `{ float F=.045+.955*pow(1.-max(dot(-V,N),0.),5.)*.75; vec3 R=reflect(V,N), q=shine(P,R,.15); if(uMir>.5&&N.y>.7&&P.y>9.9&&P.y<10.&&abs(P.x)<20.1){ vec4 s=uTM*vec4(P,1.); vec2 t=s.xy/s.w+(n4(P.xz*.5).rg-.5)*.0018; vec3 b=vec3(0.); for(int i=-1;i<2;i++) b+=min(textureLod(uM,t+vec2(0.,float(i)*.006),1.).rgb,vec3(3.)); q=b/3.; F=F*1.15+.02; } col=mix(col,q,F); }` });
  }
  // 책상 단말기의 화면: 표결 때 하나씩 빛깔이 바뀐다. aV = 고른 것(0 아직, 1 찬성, 2 반대, 3 기권)과 바뀌는 때
  screens(geo, G) {
    const r = rng(41), n = this.seats.length, at = new Float32Array(n * 2); this.seats.forEach((s, i) => { s.member = Math.hypot(s.x - OX, s.z) > 5 && s.x > OX + 3 && i < 300; const k = r(); s.vote = k < .52 ? 1 : k < .86 ? 2 : 3; s.at = .05 + .9 * r(); s.come = r() < .97; at.set([s.member && s.come ? s.vote : 0, s.at], i * 2); });
    const g = geo.clone(); g.setAttribute('aV', new THREE.InstancedBufferAttribute(at, 2)); this.uV = { value: -1 };
    const I = new THREE.InstancedMesh(g, room(new THREE.Color(.03, .035, .045), { att: 'attribute vec2 aV; varying vec2 vV;', inst: 'vV=aV;', pars: 'varying vec2 vV; uniform float uV;\n', uniforms: { uV: this.uV }, g: ['.04', '.1'], e: `if(vL0.x<9.){ vec2 s=vec2(vL0.z/.325+.5,(vL0.y-.06)/.215); float in_=step(.05,s.x)*step(s.x,.95)*step(.05,s.y)*step(s.y,.98); float bar=step(.80,s.y), tx=step(.35,h21(floor(s*vec2(22.,13.))+floor(vI.x*90.)))*step(.3,fract(s.y*13.))*step(s.x,.75)*step(.12,s.x)*step(s.y,.74);
      vec3 sc=mix(vec3(.20,.26,.34)*(.7+.5*s.y),vec3(.55,.62,.68),tx*.7); sc=mix(sc,vec3(.06,.16,.34),bar); if(uV>=0.&&vV.x>.5){ float ch=step(vV.y,uV); vec3 vc=vV.x<1.5?vec3(.05,.62,.22):vV.x<2.5?vec3(.80,.07,.06):vec3(.85,.62,.06); float three=floor(s.x*3.); vec3 ask=(three<.5?vec3(.05,.40,.16):three<1.5?vec3(.48,.06,.05):vec3(.48,.36,.05))*step(.12,abs(fract(s.x*3.)-.5)<.42?1.:0.)*step(.2,s.y)*step(s.y,.65)+vec3(.05,.07,.10); sc=mix(ask,vc,ch); } col+=sc*in_*(.10+1.05*uMeet); }` }), n);
    this.seats.forEach((s, i) => I.setMatrixAt(i, s.m)); I.frustumCulled = false; G.chamber.add(I);
  }
  // 전광판 둘: 왼쪽은 자리마다의 불빛, 오른쪽은 세어 가는 숫자
  boards(m, G) {
    const p = m.geometry.attributes.position, nn = m.geometry.attributes.normal, ix = m.geometry.index.array; this.board = [];
    for (const side of [1, -1]) { const T = []; for (let i = 0; i < ix.length; i += 3) if (Math.sign(p.getZ(ix[i])) === side) T.push(ix[i], ix[i + 1], ix[i + 2]); const n = V3().fromBufferAttribute(nn, T[0]), R = V3(0, 1, 0).cross(n).normalize(), P = T.map(i => V3().fromBufferAttribute(p, i)), us = P.map(v => v.dot(R)), ys = P.map(v => v.y), u0 = Math.min(...us), u1 = Math.max(...us), y0 = Math.min(...ys), y1 = Math.max(...ys), g = new THREE.BufferGeometry().setFromPoints(P); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap((v, i) => [(us[i] - u0) / (u1 - u0), (ys[i] - y0) / (y1 - y0)]), 2));
      const tex = sheet(1024, 582, () => 0); tex.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uB: { value: tex } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D uB; varying vec2 vU; ${HEAD} void main(){ vec3 c=texture2D(uB,vU).rgb; vec2 q=fract(vU*vec2(512.,291.))-.5; float f=max(fwidth(vU.x)*512.,.001); c*=mix(1.25-1.6*dot(q,q),1.,smoothstep(.2,.7,f)); gl_FragColor=vec4(c*1.15+vec3(.006,.007,.010),1.); }` })); o.frustumCulled = false; G.chamber.add(o); this.board.push(tex); }
  }
  // 빈 때 0, 회의 1, 표결 2. v: 표결이 나아간 정도(0~1)
  show(mode, v) {
    const key = mode + ':' + (mode === 2 ? Math.round(v * 60) : ''); if (key === this.key) return; this.key = key; this.uV.value = mode === 2 ? v : -1; const F = (c, s, w = 600) => { c.font = `${w} ${s}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`; }, [A, B] = this.board, draw = (t, f) => { const c = t.image.getContext('2d'); c.fillStyle = '#04060b'; c.fillRect(0, 0, 1024, 582); f(c); t.needsUpdate = true; }, who = this.seats.filter(s => s.member), C = ['#39424f', '#22c55e', '#ef4444', '#f5b920'];
    const head = (c, t) => { c.fillStyle = mode ? '#10305f' : '#0a1220'; c.fillRect(0, 0, 1024, 92); c.fillStyle = mode ? '#eef4ff' : '#5d6b80'; F(c, 46, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 512, 48); };
    draw(A, c => { head(c, mode === 2 ? '표결 현황' : mode ? '본회의' : '국회 본회의장'); if (!mode) { c.fillStyle = '#4b586b'; F(c, 40); c.fillText('오늘은 회의가 없습니다', 512, 330); return; }
      for (const s of who) { const on = mode === 2 && s.come && s.at <= v, r = Math.hypot(s.x - OX, s.z), a = Math.atan2(s.z, s.x - OX), x = 512 - Math.sin(a) * r * 25, y = 60 + 560 - Math.cos(a) * r * 25 - 60; c.fillStyle = s.come ? on ? C[s.vote] : mode === 2 ? C[0] : '#6f86a8' : '#1a2029'; c.beginPath(); c.arc(x, y + 60 > 575 ? 575 : y + 40, 8.5, 0, 6.3); c.fill(); } });
    draw(B, c => { if (!mode) { head(c, '국회 본회의장'); c.fillStyle = '#4b586b'; F(c, 40); c.fillText('방청 안내에 따라 둘러보세요', 512, 330); return; } if (mode === 1) { head(c, '본회의'); c.fillStyle = '#dfe8f5'; F(c, 62, 700); c.fillText('안건 설명', 512, 250); c.fillStyle = '#9fb2cc'; F(c, 38); c.fillText('발언하는 동안 조용히 해 주세요', 512, 370); return; }
      head(c, v < 1 ? '표결하고 있습니다' : '표결이 끝났습니다'); const N = [0, 0, 0, 0]; who.forEach(s => { if (s.come && s.at <= v) { N[s.vote]++; N[0]++; } }); ['참여', '찬성', '반대', '기권'].forEach((t, i) => { const y = 160 + i * 86; c.textAlign = 'left'; c.fillStyle = i ? C[i] : '#dfe8f5'; F(c, 52, 700); c.fillText(t, 130, y); c.fillStyle = '#121a27'; c.fillRect(300, y - 20, 430, 40); c.fillStyle = i ? C[i] : '#8fa3bf'; c.fillRect(300, y - 20, 430 * N[i] / 300, 40); c.textAlign = 'right'; c.fillStyle = '#fff'; F(c, 58, 700); c.fillText(N[i], 900, y); }); c.textAlign = 'center'; c.fillStyle = '#7e8ca2'; F(c, 32); c.fillText('가상의 표결입니다', 512, 520); });
  }
  hit(x, z) { return this.block.has(Math.round(x / .15) * 9999 + Math.round(z / .15)); }
}
