import * as THREE from 'three';
import navgz from './nav.bin?gz';
import { bytes, gunzip } from '../../../../shared/stage.js';
import { People, crowd } from '../../../../shared/people.js';
import { rng } from '../../../../shared/noise.js';
import { giveWay } from '../../../../shared/character/index.js';
import { G } from './site.js';
import { S } from './day.js';
import { U, HEAD, std } from './look.js';
// 배움터의 안: 디자인둘레길, 조형 계단, 로비. 모양과 빛은 inside.py가 만들고 굽는다. 여기서는 구운 창빛과 등빛을 시각에 맞춰 섞고 재질의 무늬를 그린다
export const EYE = 1.62;

// ── 걸을 수 있는 자리. 0.25m 칸마다 바닥 높이가 네 겹까지 있다(0은 빈 칸)
const [NX0, NY0, ST, NX, NY] = G.nav, NAV = new Uint16Array(await gunzip(bytes(navgz)));
const layer = (i, j, z, tol) => { if (i < 0 || j < 0 || i >= NX || j >= NY) return null; let b = null; for (let k = 0; k < 4; k++) { const v = NAV[(k * NX + i) * NY + j]; if (!v) break; const h = v / 1000 - 10, d = Math.abs(h - z); if (d < tol && (b === null || d < Math.abs(b - z))) b = h; } return b; };
// (x, y 북쪽)에서 높이 z에 가장 가까운 바닥. 없으면 null
export function floorAt(x, y, z, tol = .8) {
  const u = (x - NX0) / ST, v = (y - NY0) / ST, c = layer(Math.round(u), Math.round(v), z, tol); if (c === null) return null; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; let s = 0, w = 0;
  for (const [p, q, k] of [[i, j, (1 - a) * (1 - b)], [i + 1, j, a * (1 - b)], [i, j + 1, (1 - a) * b], [i + 1, j + 1, a * b]]) { const h = layer(p, q, c, .3); if (h !== null) { s += h * k; w += k; } } return w > .01 ? s / w : c;
}
const OPEN = [G.doors[7], G.doors[5]];                         // 들어갈 수 있는 문: 로비, 1층. [x, y, 바깥 방향 둘, 바닥, 너비, 높이]
export const past = (x, y, k) => { const d = OPEN[k]; return (x - d[0]) * d[2] + (y - d[1]) * d[3]; };       // 문 밖으로 나간 거리
export const doorway = (x, y, z) => OPEN.findIndex(d => Math.hypot(x - d[0], y - d[1]) < 5 && z > d[4] - .5 && z < d[4] + 4);
// 카메라가 안에 있는지: 발밑 가까이에 실내 바닥이 있고 문을 나서지 않았다
export function indoors(p) { const x = p.x, y = -p.z, k = doorway(x, y, p.y); if (k >= 0 && past(x, y, k) > -.3) return false; for (const [a, b] of [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]]) if (floorAt(x + a, y + b, p.y - 1.6, 2.6) !== null) return true; return false; }

// ── 재질
const V3 = (...a) => new THREE.Vector3(...a), L = { uDayC: { value: V3() }, uLmpC: { value: V3() }, uIn: { value: 0 } };
export function light(cat = 0, dt = 9) {      // cat: 고양이가 방 안에 있으면 1
  L.uIn.value += (cat - L.uIn.value) * (1 - Math.exp(-dt * 6));                                      // 창빛은 하늘을 따라가고, 등은 낮에도 켜져 있다
  L.uDayC.value.copy(S.zen).multiplyScalar(.35).addScaledVector(S.hor, .65).multiplyScalar(1.55).addScalar(.012 + .02 * S.lamp); const k = 2.9 + .5 * S.lamp; L.uLmpC.value.set(k, k * .915, k * .79);
}
// glb는 UV의 세로를 뒤집어 담으므로 되돌린다
const VERT = 'attribute vec2 uv1; varying vec3 vP,vN; varying vec2 vL,vE; void main(){ vP=position; vN=normal; vL=vec2(uv.x,1.-uv.y); vE=vec2(uv1.x,1.-uv1.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const NOISE = 'vec4 n4(vec2 p){ return texture2D(uN,p); }\n', FIX = 'vec3 room(vec2 l){ l=vec2(1.25,.315)*(1.-exp(-l/vec2(1.05,.25))); return uDayC*l.x+uLmpC*l.y; }\n';   // 등 바로 옆의 센 빛은 눌러 하얗게 날아가지 않게 한다
// a: 빛깔 고치는 코드(c), g: [수직으로 볼 때의 반사, 비스듬할 때의 반사, 흐린 정도], e: 스스로 내는 빛
const mat = (color, { a = '', g, e = '', opt = {} } = {}) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, ...L, uCol: { value: color } }, vertexShader: VERT, ...opt, fragmentShader: `uniform vec3 uCol,uDayC,uLmpC; varying vec3 vP,vN; varying vec2 vL,vE; ${HEAD}${NOISE}${FIX}
  void main(){ vec3 P=vP, N=normalize(vN), V=normalize(P-cameraPosition), c=uCol; if(dot(N,V)>0.) N=-N; vec2 l=max(vL,0.); float cd=distance(P,cameraPosition), al=1.; vec3 an=abs(N); vec2 uv=an.y>max(an.x,an.z)?P.xz:an.x>an.z?P.zy:P.xy; ${a}
    vec3 E=room(l), col=c*E; ${g ? `{ float F=${g[0]}+(${g[1]}-${g[0]})*pow(1.-max(dot(-V,N),0.),4.); vec3 R=reflect(V,N); vec3 s=E*(.55+.9*smoothstep(${g[2]},1.,R.y))+uDayC*l.x*.8*max(1.-abs(R.y),0.); col=mix(col,s,F); }` : ''} ${e}
    gl_FragColor=vec4(clamp(col,0.,8.),al); }` });
const PLASTER = 'c*=.975+.05*n4(uv*.13).r;';
const LOOK = {
  InWall: { a: PLASTER }, InStair: { a: 'c*=.985+.03*n4(uv*.2).g;', g: ['.02', '.16', '.2'] },
  // 바닥: 길을 가로지르는 줄눈과 길을 따라가는 줄눈, 잔 알갱이가 섞인 매끄러운 돌빛
  InFloor: { a: `vec2 q=vE.x>400.?rot(.52)*(vE-500.)/vec2(2.4,2.4):vE/vec2(3.6,2.45); vec2 f=abs(fract(q)-.5), px=fwidth(q); vec2 wd=vec2(vE.x>400.?.0021:.0014,vE.x>400.?.0021:.002)*2.2, jn=smoothstep(wd+px*.8,wd*.4,.5-f)*min(vec2(1.),wd*1.6/(px+wd*.5)); float j=max(jn.x,jn.y), t=h21(floor(q)), near=exp(-cd*.22); c*=(.955+.07*t)*(.93+.12*n4(uv*.21).r+.05*(n4(uv*5.3).b-.5)*near); c*=1.-.62*j;`, g: ['.035', '.42', '.0'] },
  InWood: { a: 'vec2 q=vec2(vE.y,vE.x); float st=floor(q.x*26.), n0=n4(vec2(q.x*2.6,q.y*.13+st*.17)).r, n1=n4(vec2(q.x*21.,q.y*.6)).g, gp=smoothstep(.0,.10,fract(q.x*26.)); c*=(.70+.34*n0+.30*n1)*(.88+.24*h21(vec2(st,3.)))*mix(1.,.80+.20*gp,exp(-cd*.25)); c=mix(c,c*vec3(1.05,.97,.86),.6);', g: ['.03', '.30', '.0'] },
  InSteel: { a: 'c*=.9+.2*n4(vec2(uv.x*14.,uv.y*.5)).r;', g: ['.42', '.85', '-.4'] }, InDark: { a: 'l=min(l,vec2(.5,.12));', g: ['.04', '.3', '.0'] },
  InLight: { a: 'float k=vL.x;', e: 'col=(k<.25?vec3(1.,.955,.88)*(2.3+.5*uLamp):k<.75?vec3(1.,.92,.79)*1.45:vec3(1.,.93,.82)*3.2);' },
  // 창: 바깥쪽에 구멍 뚫린 외피가 비쳐 보인다
  InPane: { e: 'vec2 t=normalize(vec2(-N.z,N.x)+1e-5), q=vec2(dot(P.xz,t),P.y)/.105; q.x+=.5*mod(floor(q.y),2.); float d=length(fract(q)-.5), w=max(fwidth(q.y),.02), h=mix(smoothstep(.33+w,.33-w,d),.35,smoothstep(.5,1.6,w)); vec2 pq=vec2(dot(P.xz,t),P.y)/vec2(1.42,1.18), pf=abs(fract(pq)-.5); float seam=smoothstep(.485-fwidth(pq.x),.495,max(pf.x,pf.y)); float cl=n4(P.xz*.02+uT*.0006).r; col=uDayC*(.30+1.15*h*(1.-seam))*(.86+.3*cl)+vec3(1.,.74,.42)*uCity*.075*h*(.4+cl); float F=.04+.6*pow(1.-max(dot(-V,N),0.),4.); col=mix(col,uLmpC*.11,F);' },
  InGlass: { opt: { transparent: true, depthWrite: false }, e: 'float F=.05+.75*pow(1.-abs(dot(V,N)),4.); col=mix(vec3(.30,.36,.37)*(uDayC*.10+uLmpC*.03),(uDayC*.32+uLmpC*.12),F); al=.10+.55*F;' },
  // 전시품: 백자, 청자, 흙, 검은 유약, 놋쇠
  InObj: { a: 'float k=floor(vE.x*5.); c=k<1.?vec3(.78,.77,.73):k<2.?vec3(.30,.43,.36):k<3.?vec3(.46,.20,.11):k<4.?vec3(.05,.055,.06):vec3(.58,.39,.15); c*=.86+.28*n4(vec2(atan(N.z,N.x)*.8,P.y*2.)).r;', g: ['.06', '.6', '-.2'] },
  // 그림판: 도형으로 만든 추상 그림
  InPrint: { a: `float id=floor(vE.x/10.); vec2 q=vec2(vE.x-id*10.,vE.y); float r0=h21(vec2(id,1.)), r1=h21(vec2(id,2.)), r2=h21(vec2(id,3.)); vec3 A=mix(vec3(.86,.84,.78),vec3(.10,.13,.19),step(.62,r0)), B=hue(r1)*.62+.08, C=hue(r1+.42)*.5+.12; c=A; float fw=fwidth(q.y)+.002; if(r2<.33){ for(int i=0;i<4;i++){ float f=float(i); vec2 o=vec2(.3+1.2*h21(vec2(id,f+5.)),.25+.9*h21(vec2(id,f+9.))); float d=length(q-o)-.10-.26*h21(vec2(id,f+13.)); c=mix(c,mix(B,C,step(.5,fract(f*.5+r0))),smoothstep(fw,-fw,d)*.92); } } else if(r2<.66){ float w=q.x*2.2+sin(q.y*5.+r0*6.)*.35+r1*4., s=fract(w); c=mix(A,mix(B,C,step(.5,fract(w*.5))),smoothstep(.42,.42+fw*3.,s)); } else { vec2 g=floor(q*5.), u=fract(q*5.)-.5; float h=h21(g+id*7.), a=step(.0,h<.5?u.x+u.y:u.x-u.y); c=mix(A,mix(B,C,step(.6,h)),a*step(.25,h)); } c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.68); c=mix(c,vec3(.88,.87,.84),step(q.y,.07)+step(1.26,q.y)*step(r0,.5)*.0);
    if(id>900.){ q.x=mix(q.x,.9-q.x,0.); c=vec3(.030,.034,.044); float w=fw*.7, k=floor(q.y/.36), y=q.y-k*.36-.18; vec3 on=vec3(1.05,.62,.20); if(k<4.){ float here=step(k,.5), n=k<.5?2.:k<1.5?1.:k<2.5?2.:4.; vec2 p=vec2(q.x-.22,y)/.085;
      #define SG(cx,cy,hx,hy) smoothstep(w/.085,-w/.085,max(abs(p.x-(cx))-(hx),abs(p.y-(cy))-(hy)))
      float d=n<1.5?SG(0.,0.,.16,1.1):n<2.5?max(max(SG(0.,.96,.6,.15),SG(0.,0.,.6,.15)),max(SG(0.,-.96,.6,.15),max(SG(.46,.48,.15,.6),SG(-.46,-.48,.15,.6)))):max(SG(0.,0.,.6,.15),max(SG(.46,0.,.15,1.1),SG(-.46,.52,.15,.6))); d=max(d,here*SG(-1.35,0.,.4,.15));
      float t=max(smoothstep(w,-w,max(abs(q.x-.40-.13*(.6+.4*h21(vec2(k,3.))))-.13*(.6+.4*h21(vec2(k,3.))),abs(y-.045)-.018)),.55*smoothstep(w,-w,max(abs(q.x-.40-.19*(.6+.4*h21(vec2(k,7.))))-.19*(.6+.4*h21(vec2(k,7.))),abs(y+.035)-.011))); c=mix(c,mix(vec3(.80,.80,.78),on,here),max(d,t)); c=mix(c,vec3(.25,.26,.28),smoothstep(w,-w,abs(abs(y)-.18)-.002)*step(.08,q.x)*step(q.x,.82)); }
      else { vec2 p=q-vec2(.45,1.66); float a=atan(p.y,p.x), r=length(p); c=mix(c,on,smoothstep(w,-w,abs(r-.075-.018*a)-.011)); } }`, g: ['.03', '.35', '.0'], e: 'if(id>900.) col=max(col,c*1.25);' }
};
// 실내의 사람: 하늘빛 대신 방의 빛으로 그린다
const roomStd = (o, p) => { const m = std(o, { ...p, pars: (p?.pars ?? '') + 'uniform vec3 uDayC,uLmpC;\n', edit: f => (p?.edit ? p.edit(f) : f).replace('#include <opaque_fragment>', () => '{ vec3 N=normalize(vN0); float up=.5+.5*N.y; outgoingLight=diffuseColor.rgb*(uLmpC*mix(.10,.30,up)+uDayC*mix(.05,.12,up))+totalEmissiveRadiance; }\n#include <opaque_fragment>').replace('hazed(clamp(gl_FragColor.rgb,0.,8.),vW)', 'clamp(gl_FragColor.rgb,0.,8.)') }), c = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { c.call(m, s, r); Object.assign(s.uniforms, L); }; m.name = 'Room'; const k = m.customProgramCacheKey; m.customProgramCacheKey = () => 'room' + k.call(m); return m; };
// 고양이의 털: 밖에서는 바닥과 외피에서 되비친 빛을 조금 더 받고, 방 안에서는 사람처럼 방의 빛으로 바꿔 그린다
export const fur = (o, p) => { const m = std(o, { ...p, pars: (p?.pars ?? '') + 'uniform vec3 uDayC,uLmpC; uniform float uIn;\n', emit: (p?.emit ?? '') + 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*vec3(.15,.125,.10);', edit: f => (p?.edit ? p.edit(f) : f).replace('#include <opaque_fragment>', () => 'if(uIn>.001){ float up=.5+.5*normalize(vN0).y; outgoingLight=mix(outgoingLight,diffuseColor.rgb*(uLmpC*mix(.10,.30,up)+uDayC*mix(.05,.12,up)),uIn); }\n#include <opaque_fragment>') }), c = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { c.call(m, s, r); Object.assign(s.uniforms, L); }; const k = m.customProgramCacheKey; m.customProgramCacheKey = () => 'fur' + k.call(m); return m; };

export class Inside {
  constructor(scene, meshes) {
    this.root = new THREE.Group(); scene.add(this.root);
    for (const m of meshes) { const n = m.material.name.split('.')[0], g = m.geometry; g.deleteAttribute('color'); if (!g.attributes.uv1) g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); const o = new THREE.Mesh(g, mat(m.material.color.clone(), LOOK[n])); o.name = n; o.frustumCulled = false; if (n === 'InGlass') o.renderOrder = 3; this.root.add(o); }
    this.crowd();
  }
  // 둘레길의 자리: t는 한 바퀴가 1(지하 2층 0, 지상 4층 3), d는 바깥쪽 난간에서 떨어진 거리
  at(t, d) { const R = G.ring, k = Math.max(0, Math.min(R.length - 1.001, (t + G.ringFrom) / .01)), i = Math.floor(k), f = k - i, q = R[i].map((v, j) => v + (R[i + 1][j] - v) * f), l = Math.hypot(q[2] - q[0], q[3] - q[1]), u = d < 0 ? 1 + d / l : d / l; return [q[0] + (q[2] - q[0]) * u, q[4], -(q[1] + (q[3] - q[1]) * u)]; }
  crowd() {
    const r = rng(5), way = (a, b, d) => { const P = [], n = Math.ceil(Math.abs(b - a) / .01); for (let i = 0; i <= n; i++) P.push(this.at(a + (b - a) * i / n, d)); return P; }, [s1, s2, s3] = G.steps.map(L => L.map(([x, y, z]) => [x, z, -y])), W = [];
    for (let i = 0; i < 22; i++) { const a = -.15 + r() * 2.7, b = a + .3 + r() * .3; W.push({ path: way(a, Math.min(2.98, b), 1.75), off: (r() - .5) * .9 }); }
    const lobby = [[-28.6, -8, 13.9], [-24.6, -8, 14.0], [-20.6, -8, 13.3], [-17.5, -8, 12.6]]; W.push({ path: [...lobby, ...s1], off: .35, s: 15 }, { path: [...lobby, ...s1], off: -.35, s: 20 }, { path: s1, off: .3, s: 9 }, { path: s2, off: .3 }, { path: s3, off: .35, s: 4 }, { path: s3, off: -.3, s: 18 }, { path: [[-28.2, -8, 14.2], [-24.4, -8, 13.5], [-19.6, -8, 12.4], [-17.0, -8, 11.0]], off: .3 }, { path: [[-23.6, -8, 20.6], [-23.4, -8, 17.4], [-22.2, -8, 14.6], [-19.0, -8, 11.6]], off: .2 });
    const P = crowd(W.length, { man: 5, woman: 5, dress: 1, child: 1, traveler: .6 }, 21).map((p, i) => ({ ...p, speed: .7 + r() * .4, ...W[i] }));
    // 전시품 앞에 선 사람들
    for (const t of [-.128, .213, .437, .662, .87, 1.218, 1.457, 1.672, 1.868, 2.206, 2.443, 2.662]) for (let k = 0; k < 1 + (r() < .6); k++) { const a = this.at(t + (k - .5) * .008, -3.55), b = this.at(t, -2.0); P.push({ kind: r() < .5 ? 'man' : 'woman', act: ['look', 'stand', 'photo', 'talk'][Math.floor(r() * 4)], at: a, face: Math.atan2(-(b[2] - a[2]), b[0] - a[0]) }); }
    // 로비: 안내대의 안쪽과 앞, 둥근 의자, 벽 쪽 긴 의자, 층 안내판, 그림판 앞, 승강기 앞. 자리는 inside.py의 lobby()와 맞춘다
    const put = (kind, act, x, y, face, o) => P.push({ kind, act, at: [x, -8, -y], face, ...o }), sit = (x, y, face, kind, act = 'sit') => put(kind, act, x, y, face, { seat: .45 }), navy = { top: [.03, .05, .11], bottom: [.03, .03, .04] };
    put('woman', 'stand', -25.55, -17.95, .75, navy); put('man', 'stand', -25.75, -16.75, .7, navy); put('man', 'talk', -23.55, -17.15, Math.PI + .5); put('woman', 'stand', -23.35, -16.35, Math.PI + .5); put('traveler', 'stand', -24.6, -15.15, Math.PI + 1.1);
    for (const [a, k] of [[.35, 'woman'], [1.1, 'man'], [2.75, 'dress'], [-1.3, 'man']]) sit(-20.4 + Math.cos(a) * .86, -17.3 + Math.sin(a) * .86, a, k);
    sit(-24.35, -12.05, -1.35, 'man'); sit(-25.1, -11.9, -1.9, 'woman'); put('woman', 'talk', -23.2, -19.9, .4); put('child', 'stand', -22.6, -19.6, Math.PI + .4);
    put('woman', 'photo', -22.0, -20.9, -Math.PI / 2 - .3); put('man', 'look', -19.6, -21.6, -Math.PI / 2 + .1); put('man', 'stand', -18.35, -10.45, Math.PI / 2 + .25);
    this.people = new People(this.root, roomStd, P, { near: 10, far: 120, keep: 1.9, cast: false });
  }
  update(dt, hour, eye, cat = null) { this.people.share = hour < 7 ? .06 : hour < 10 ? .4 : hour < 20 ? 1 : .5; this.people.update(dt, eye); giveWay(this.people.list, cat, 1.3, dt); }
}
