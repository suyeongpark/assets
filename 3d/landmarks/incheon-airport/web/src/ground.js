import * as THREE from 'three';
import { D, site, land, aprons, pairs, hillAt, HILL, deck, onApron, onLand, inBld } from './geo.js';
import { U, MAP, std, parts, give, HEAD, TURF } from './look.js';
import { glow as points, setGlow } from '../../../../shared/glow.js';
import { rng } from '../../../../shared/noise.js';
import { curve } from './ops.js';
// 땅, 비행장의 포장과 표시선, 도로, 바다, 산, 비행장의 불빛.
// 납작한 면은 모두 높이 0에 겹쳐 놓고 정한 순서로 그린다. 깊이는 맨 밑의 땅만 적으므로 멀어도 서로 깜박이지 않는다
class Strips {      // 띠를 모은다. uv = 가운데에서 옆으로 떨어진 거리, 따라간 거리   aL = 페이지가 쓰는 넷
  constructor() { this.p = []; this.u = []; this.a = []; this.i = []; }
  add(P, w0, a = [0, 0, 0, 0], w1 = w0) {      // w0 왼쪽, w1 오른쪽으로 떨어진 거리
    const n = P.length, k = this.p.length / 3; let s = 0; for (let i = 0; i < n; i++) { const b = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], q = P[i]; let nx = 0, ny = 0; for (const [e, f] of [[b, q], [q, c]]) { const l = Math.hypot(f[0] - e[0], f[1] - e[1]); if (l > 1e-6) { nx -= (f[1] - e[1]) / l; ny += (f[0] - e[0]) / l; } } const l = Math.hypot(nx, ny) || 1, m = Math.min(1.6, 2 / Math.max(.5, l)) / l; nx *= m; ny *= m; if (i) s += Math.hypot(q[0] - b[0], q[1] - b[1]); this.p.push(q[0] + nx * w0, q[2] ?? 0, -(q[1] + ny * w0), q[0] - nx * w1, q[2] ?? 0, -(q[1] - ny * w1)); this.u.push(w0, s, -w1, s); this.a.push(...a, ...a); if (i) { const o = k + i * 2; this.i.push(o - 2, o - 1, o, o, o - 1, o + 1); } } return s;
  }
  // 굽은 곳에서도 접히지 않는 띠: 토막마다 네모를 놓고 꺾인 틈은 부채꼴로 메운다. uv.x = 가운데에서 떨어진 거리
  road(P, w, a = [0, 0, 0, 0]) {
    const put = (x, y, u, v) => { this.p.push(x, 0, -y); this.u.push(u, v); this.a.push(...a); return this.p.length / 3 - 1; }; let s = 0, h0 = null;
    for (let i = 1; i < P.length; i++) {
      const [x, y] = P[i - 1], [X, Y] = P[i], l = Math.hypot(X - x, Y - y); if (l < .05) continue; const h = Math.atan2(Y - y, X - x), nx = -(Y - y) / l * w, ny = (X - x) / l * w, k = put(x + nx, y + ny, w, s); put(x - nx, y - ny, -w, s); s += l; put(X + nx, Y + ny, w, s); put(X - nx, Y - ny, -w, s); this.i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      if (h0 !== null) { const d = Math.atan2(Math.sin(h - h0), Math.cos(h - h0)), e = d > 0 ? -1 : 1, m = Math.max(1, Math.ceil(Math.abs(d) / .25)); if (Math.abs(d) > 1e-4) { const c = put(x, y, 0, s - l); for (let j = 0; j <= m; j++) { const t = h0 + d * j / m + e * Math.PI / 2, q = put(x + Math.cos(t) * w, y + Math.sin(t) * w, e * w, s - l); if (j) d > 0 ? this.i.push(c, q - 1, q) : this.i.push(c, q, q - 1); } } } h0 = h;
    }
  }
  // 이음매를 둥글게 메우는 원. a가 있으면 uv.x에 가운데에서 떨어진 거리를 적는다
  disc(x, y, r, a = [0, 0, 0, 0]) { const k = this.p.length / 3; this.p.push(x, 0, -y); this.u.push(0, 0); this.a.push(...a); for (let i = 0; i <= 20; i++) { const t = i / 20 * 6.28319; this.p.push(x + Math.cos(t) * r, 0, -(y + Math.sin(t) * r)); this.u.push(r, 0); this.a.push(...a); if (i) this.i.push(k, k + i, k + i + 1); } }
  mesh(mat, order) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aL', new THREE.Float32BufferAttribute(this.a, 4)); g.setIndex(this.i); const m = new THREE.Mesh(g, mat); m.renderOrder = order; m.receiveShadow = true; m.frustumCulled = false; return m; }
}
const shape = (L, mat, order) => { const p = [], id = []; for (const P of L) { const k = p.length / 3; P.forEach(q => p.push(q[0], 0, -q[1])); const c = P.map(q => new THREE.Vector2(...q)), cw = THREE.ShapeUtils.isClockWise(c); for (const t of THREE.ShapeUtils.triangulateShape(cw ? [...c].reverse() : c, [])) { const f = t.map(i => k + (cw ? P.length - 1 - i : i)); id.push(...f); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(id); const m = new THREE.Mesh(g, mat); m.renderOrder = order; m.receiveShadow = true; m.frustumCulled = false; return m; };
const VU = { vpars: 'attribute vec4 aL; varying vec2 vQ; varying vec4 vL;', vert: 'vQ=uv; vL=aL;', pars: 'varying vec2 vQ; varying vec4 vL; float bar(float x, float a, float b, float w){ return clamp((min(x-a,b-x))/w+.5,0.,1.)*clamp((b-a)/w,0.,1.); }\n' };

// ── 재질
const GRASS = { pars: TURF, albedo: `vec2 g=vW.xz; float d=distance(vW,cameraPosition), n0=texture2D(uN,g*.00041).r, n1=texture2D(uN,g*.0031+.3).g, n2=texture2D(uN,g*.021).b, n3=texture2D(uN,mat2(.8,.6,-.6,.8)*g*.117).g, n4=texture2D(uN,mat2(.6,-.8,.8,.6)*g*.61+n3*.4).r; n3=mix(n3,texture2D(uN,mat2(.28,.96,-.96,.28)*g*.173+n2*.3).b,.5); float near=exp(-d*.075);
  float dry=smoothstep(.34,.66,n0*.45+n1*.40+n2*.15), mow=.5+.5*sin(g.x*.21+sin(g.y*.004)*2.); diffuseColor.rgb=mix(vec3(.066,.112,.026),vec3(.150,.150,.052),dry*.80); diffuseColor.rgb*=.82+.26*n2+.22*(n3-.5)+.85*(n4-.5)*near+.30*(texture2D(uN,mat2(.42,.91,-.91,.42)*g*.0523).g-.5)*exp(-d*.004); diffuseColor.rgb*=1.+.09*(mow-.5)*smoothstep(3000.,300.,d); diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.92,.62),smoothstep(700.,3200.,d));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.175,.105),smoothstep(.66,.84,n1*.6+n2*.4)*.40); if(uFly>0.&&d<60.){ diffuseColor.rgb*=1.+grain(g,d)*1.1; if(d<16.) diffuseColor.rgb*=mix(1.,turf(g,d),.85*smoothstep(16.,3.,d)); }`, rough: 'roughnessFactor=1.;', bump: 'hs=exp(-distance(vW,cameraPosition)*.09); hg=(texture2D(uN,mat2(.6,-.8,.8,.6)*vW.xz*.61).r+.6*texture2D(uN,mat2(.28,.96,-.96,.28)*vW.xz*.37).b)*.12*hs;' };
// 콘크리트 계류장: 7.5m 판, 이음매, 기름때와 바퀴 자국
const APRON = { albedo: `vec2 g=vW.xz, c=g/7.5, cf=abs(fract(c)-.5)*7.5; float d=distance(vW,cameraPosition), w=max(fwidth(g.x),fwidth(g.y)); float jn=max(smoothstep(3.75-.05-w,3.75-.02,cf.x),smoothstep(3.75-.05-w,3.75-.02,cf.y))*clamp(.10/w,0.,1.); float r=h21(floor(c)), n0=texture2D(uN,g*.0043).r, n1=texture2D(uN,g*.031).g, n2=texture2D(uN,g*.37).b;
  diffuseColor.rgb=vec3(.345,.330,.300)*(.84+.09*r+.16*n0+.10*(n1-.5)+.16*(n2-.5)*exp(-d*.03)); diffuseColor.rgb*=1.-.14*smoothstep(.55,.85,n1*.7+n0*.3); diffuseColor.rgb*=1.-.45*jn;`, rough: .80 };
const ASPH = `vec2 g=vW.xz; float d=distance(vW,cameraPosition), n0=texture2D(uN,g*.0061).r, n1=texture2D(uN,g*.043+.2).g, n2=texture2D(uN,g*.71).b, n3=texture2D(uN,g*2.9).r; float tone=.80+.34*n0+.18*(n1-.5)+(.22*(n2-.5)+.45*(n3-.5)*exp(-d*.12))*exp(-d*.02); if(uFly>0.&&d<40.) tone*=1.+grain(g,d)*.8;`;
const SHOULDER = { albedo: ASPH + 'diffuseColor.rgb=vec3(.150,.146,.138)*tone;' }, PAVE = { albedo: ASPH + 'float cr=max(step(.995,fract(vQ.y/6.)),0.)*exp(-d*.02); diffuseColor.rgb=vec3(.108,.109,.112)*tone*(1.-.10*exp(-pow((abs(vQ.x)-5.)/1.6,2.)))*(1.-.25*cr);', rough: .78 };
// 활주로: 표시선, 번호, 바퀴 자국까지 한 장에 그린다. vQ.x 옆으로, vQ.y 남쪽 끝에서 잰 거리, vL.x 길이, vL.y 번호의 줄
const RUNWAY = { albedo: ASPH + `float u=vQ.x, v=vQ.y, L=vL.x; bool far=v>L*.5; float e=far?L-v:v, x=far?u:-u, wu=max(fwidth(vQ.x),1e-3), we=max(fwidth(vQ.y),1e-3), ax=abs(x);
  vec3 c=mix(vec3(.082,.084,.088),vec3(.132,.130,.124),step(30.4,ax))*tone; float rub=exp(-pow((ax-4.6)/3.4,2.))*smoothstep(230.,420.,e)*smoothstep(1250.,600.,e)*(.55+.45*texture2D(uN,vec2(u*.30,v*.0035)).r); c*=1.-.62*rub; c*=1.-.12*exp(-pow((ax-5.)/3.,2.));
  float m=bar(ax,29.1,30.,wu)*step(0.,e); m=max(m,bar(ax,-.45,.45,wu)*step(118.,e)*bar(mod(v-118.,60.),0.,36.,we)); m=max(m,bar(e,6.,36.,we)*step(1.7,ax)*step(ax,27.2)*bar(mod(ax-1.8,3.6),0.,1.8,wu)); m=max(m,bar(e,0.,1.8,we)*step(ax,30.));
  m=max(m,bar(e,400.,460.,we)*bar(ax,9.,18.,wu)); float tz=0.; for(int i=0;i<5;i++){ float s=i==0?150.:i==1?300.:i==2?600.:i==3?750.:900., k=i<2?3.:i==2?2.:1.; tz=max(tz,bar(e,s,s+22.5,we)*step(9.,ax)*step(ax,9.+k*3.3)*bar(mod(ax-9.,3.3),0.,1.8,wu)); } m=max(m,tz);
  vec2 q=vec2(x/22.+.5,(e-46.)/44.); if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) m=max(m,texture2D(uNum,vec2((far?.5:0.)+q.x*.5,(vL.y+q.y)/4.)).r);
  float wear=.74+.26*smoothstep(.30,.55,n1*.5+n2*.5); diffuseColor.rgb=mix(c,vec3(.72,.72,.70)*mix(wear,.88,smoothstep(100.,600.,d)),m*(1.-.45*rub));`, rough: .80 };
// 가는 선: 화소보다 가늘어지면 그만큼 옅게. vL = 반폭, 빛깔(0 노랑, 1 흰색, 2 빨강, 3 파랑), 긋는 길이, 한 주기
const LINE = { albedo: `float w=max(fwidth(vQ.x),1e-4); float a=clamp((vL.x-abs(vQ.x))/w+.5,0.,1.)*clamp(vL.x*2.4/w,0.,1.); if(vL.w>0.) a*=bar(mod(vQ.y,vL.w),0.,vL.z,max(fwidth(vQ.y),1e-4))/max(1.,1.); if(a<.01) discard; float k=vL.y; diffuseColor=vec4(k<.5?vec3(.72,.45,.03):k<1.5?vec3(.74,.74,.72):k<2.5?vec3(.56,.05,.03):vec3(.05,.18,.52),a*(.82+.18*texture2D(uN,vW.xz*.4).g));` };
// 도로: vL = 반폭, 차로 수, 양방향인지
const ROAD = { albedo: ASPH + `float x=vQ.x, ax=abs(x), H=vL.x, n=vL.y, w=max(fwidth(vQ.x),1e-3), lw=vL.z>.5?(H-.75)/n:(H-.75)*2./n; vec3 c=vec3(.074,.076,.080)*tone; float m=bar(ax,H-.80,H-.65,w); float p=vL.z>.5?ax:x+H-.75; float q=mod(p,lw); float k=floor(p/lw+.5); float dash=bar(mod(vQ.y,20.),0.,8.,max(fwidth(vQ.y),1e-3)); if(k>.5&&k<n-.5) m=max(m,bar(abs(p-k*lw),-.075,.075,w)*dash);
  vec3 mc=vec3(.70,.70,.68); if(vL.z>.5){ float y=n>1.5?bar(ax,.10,.22,w):bar(ax,-.08,.08,w); if(y>m){ m=y; mc=vec3(.66,.42,.04); } } diffuseColor.rgb=mix(c,mc,m*.9);`, rough: .84 };
const LOT = { albedo: ASPH + `vec2 q=vec2(g.x*.94+g.y*.34,g.y*.94-g.x*.34); vec2 f=vec2(mod(q.x,2.5),mod(q.y,17.)); float w=max(fwidth(q.x),fwidth(q.y)); float in1=step(f.y,10.4); float m=clamp((.07-abs(f.x-1.25))/w+.5,0.,1.)*clamp(.14/w,0.,1.)*in1; m=max(m,clamp((.07-abs(f.y-5.2))/w+.5,0.,1.)*clamp(.14/w,0.,1.)); diffuseColor.rgb=mix(vec3(.082,.084,.088)*tone,vec3(.62),m*.8);`, rough: .86 };
const HILLS = { albedo: 'float n0=texture2D(uN,vW.xz*.0011).r, n1=texture2D(uN,vW.xz*.007+vW.y*.01).g, n2=texture2D(uN,vW.xz*.041).b; diffuseColor.rgb=mix(vec3(.030,.052,.018),vec3(.100,.105,.034),smoothstep(.3,.7,n0*.4+n1*.4+n2*.2))*(.72+.55*n2);', bump: 'hg=texture2D(uN,vW.xz*.012).r*14.+texture2D(uN,vW.xz*.05).g*5.;' };

// 납작한 면의 수식을 모두 셰이더 둘(불투명, 투명)에 담는다. n: 재질의 이름, k: 겹치는 차례
const FLAT = { Wood: { albedo: 'float n0=texture2D(uN,vW.xz*.05).g; diffuseColor.rgb=vec3(.045,.066,.024)*(.6+.8*n0);' }, Water: { rough: .06 }, LOT, APRON, SHOULDER, PAVE, RUNWAY, ROAD, Edge: { albedo: 'float a=max(clamp((.10-abs(abs(vQ.x)-11.70))/max(fwidth(vQ.x),1e-4)+.5,0.,1.),0.); diffuseColor.rgb=mix(vec3(.150,.146,.138),vec3(.66,.42,.03),a*clamp(.3/max(fwidth(vQ.x),1e-4),0.,1.));' }, Under: { albedo: ASPH + 'diffuseColor.rgb=vec3(.078,.080,.084)*tone*mix(.10,1.,smoothstep(2.,30.,vQ.y));' } };
const MARK = { LINE, Name: { albedo: 'float a=texture2D(uNum,vec2(.5+vQ.x/vL.x,1.-vQ.y/vL.y)).r; diffuseColor=vec4(vec3(.80,.80,.78),a);' } };
const flat = (n, k, tex, o) => { const C = MARK[n] ? MARK : FLAT, m = give(std({ roughness: C[n].rough ?? .92, transparent: C === MARK, ...o }, { ...VU, pars: VU.pars + 'uniform sampler2D uNum; uniform int uPart;\n', albedo: parts(C, 'albedo'), emit: 'totalEmissiveRadiance+=pow(diffuseColor.rgb,vec3(.6))*vec3(.1,.12,.15)*uNight;' }), { uPart: { value: Object.keys(C).indexOf(n) }, uNum: tex ?? U.uN });      // 달빛에 땅의 결이 조금 보이게 한다
  return Object.assign(m, { name: MARK[n] || n === 'Wood' || n === 'Water' ? n : 'Flat', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -k * .5, polygonOffsetUnits: -k * 6 }); };

// ── 활주로 번호 그림: 줄마다 활주로 하나, 왼쪽 반이 남쪽 끝(33L 따위), 오른쪽 반이 북쪽 끝
function numbers() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 1024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  D.runway.forEach((r, i) => { const [n, s] = r.ref.split('/'); [s, n].forEach((t, k) => { const x = k * 256 + 128, y = (3 - i) * 256; g.save(); g.translate(x, y + 70); g.scale(1.25, 1.12); g.font = '700 104px Arial, Helvetica, sans-serif'; g.fillText(t.slice(0, 2), 0, 0); g.restore(); g.save(); g.translate(x, y + 192); g.scale(1.25, 1.12); g.font = '700 100px Arial, Helvetica, sans-serif'; g.fillText(t[2], 0, 0); g.restore(); }); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
// 굽은 유도로는 모서리를 둥글린 뒤, 방향이 바뀌는 곳에만 점을 남긴다
const round = P => { if (P.length < 3) return P; const C = curve(P, 7), R = [C.A[0]]; let h = C.H[0], s = 0; for (let i = 1; i < C.n; i++) if (Math.abs(C.H[i] - h) > .05 || C.S[i] - s > 60 && Math.abs(C.H[i] - h) > .004) { R.push(C.A[i]); h = C.H[i]; s = C.S[i]; } const z = P[P.length - 1]; while (R.length > 1 && Math.hypot(R[R.length - 1][0] - z[0], R[R.length - 1][1] - z[1]) < 6) R.pop(); R.push(z); return R; };
const XY = pairs(D.node), taxi = D.way.filter(w => !w[0]).map(w => w.slice(1).map(i => XY[i])).filter(P => P.length > 1).map(round);
// 글자를 땅에 적은 그림
const letters = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#fff'; g.font = '700 150px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('INCHEON', 512, 86, 1000); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };

export function buildGround(scene) {
  const root = new THREE.Group(); scene.add(root); const base = Object.assign(std({ roughness: 1 }, GRASS), { name: 'Grass' }), B = shape(land, base, -20); root.add(B);
  root.add(shape(D.wood.map(pairs), flat('Wood', 1), -19));
  root.add(shape(D.park.map(pairs), flat('LOT', 1), -18), shape(D.water.map(pairs), flat('Water', 1, null, { color: 0x0c1a1c }), -18));
  root.add(shape(aprons, flat('APRON', 2), -17));
  // 날개 옆과 앞마당의 콘크리트: 지도에 빠진 계류장을 채운다
  root.add(shape([1, -1].map(k => [[352 * k, -70], [660 * k, -70], [660 * k, 545], [376 * k, 545], [400 * k, 470], [372 * k, 400]]).concat([[[-332, -200], [332, -200], [345, -372], [-345, -372]], [[168, -368], [345, -368], [388, -470], [388, -556], [240, -556], [168, -500]], [[-168, -368], [-345, -368], [-388, -470], [-388, -556], [-240, -556], [-168, -500]]]), flat('APRON', 2), -17));
  const s0 = new Strips(), s1 = new Strips(), s2 = new Strips(), s3 = new Strips(), ln = new Strips(); for (const P of taxi) { s0.road(P, 19); s1.road(P, 11.85, [.18, 0, 0, 0]); s2.road(P, 11.45); ln.add(P, 1.2, [.15, 0, 0, 0]); }
  { const seen = new Set(); for (const P of taxi) for (const [x, y] of [P[0], P[P.length - 1]]) { const k = Math.round(x) + ',' + Math.round(y); if (seen.has(k)) continue; seen.add(k); s0.disc(x, y, 19); s1.disc(x, y, 11.85, [.18, 0, 0, 0]); s2.disc(x, y, 11.45); } }
  const rw = new Strips(), rs = new Strips(), num = { value: numbers() }; D.runway.forEach((r, i) => { const [a, b, c, d] = r.p, l = Math.hypot(c - a, d - b), ux = (c - a) / l, uy = (d - b) / l; rs.add([[a - ux * 60, b - uy * 60], [c + ux * 60, d + uy * 60]], 37.5); rw.add([[a, b], [c, d]], 30.4, [l, i, 0, 0]); });
  root.add(s0.mesh(flat('SHOULDER', 3), -16), rs.mesh(flat('SHOULDER', 3), -15), s1.mesh(flat('Edge', 4), -14), s2.mesh(flat('PAVE', 5), -13), rw.mesh(flat('RUNWAY', 6, num), -12));
  // ── 주기장의 선: 들어오는 노란 선과 멈추는 곳, 붉은 테두리, 건물 앞의 흰 업무용 도로
  for (const s of site.stand) {
    const a = s.a * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), sp = site.spec[s.k], at = (u, v) => [s.px + c * u - n * v, s.py + n * u + c * v], h = sp.half + 4.5, nose = sp.xm + 6, tail = -(sp.L - sp.xm) - 5, wing = -14; ln.add([at(tail - 22, 0), at(nose - 3, 0)], 1, [.15, 0, 0, 0]); ln.add([at(nose - sp.nose - 6, -3.4), at(nose - sp.nose - 6, 3.4)], 1, [.2, 0, 0, 0]);
    ln.add([at(nose, 7), at(8, h), at(wing, h), at(tail, 9), at(tail, -9), at(wing, -h), at(8, -h), at(nose, -7)], 1, [.10, 2, 0, 0]); ln.add([at(nose + 2, -h), at(nose + 2, h)], 1, [.10, 1, 0, 0]);
  }
  for (const k of [1, -1]) { const W = [[-205 * 1, -204.5], [205, -204.5]]; if (k > 0) for (const e of [-3.6, 0, 3.6]) ln.add(W.map(p => [p[0], p[1] + e]), 1, e ? [.09, 1, 0, 0] : [.09, 1, 3, 6]); const L = site.wing.map(([x, y, w]) => [x, y, w]); for (const side of [1, -1]) for (const e of [6.4, 10, 13.6]) ln.add(L.slice(1, side * k > 0 ? 16 : 16).map(([x, y, w]) => [k * x + side * (w + e), y]).filter(p => !(Math.abs(p[0]) < 336 && p[1] > -215 && p[1] < 70)), 1, e === 10 ? [.09, 1, 3, 6] : [.09, 1, 0, 0]); }
  // ── 도로
  const rd = new Strips(); D.road.forEach(([c, n, one, br, ...q]) => { const P = pairs(q); rd.add(P, (one ? n * 1.75 : n * 3.5) + .75, [(one ? n * 1.75 : n * 3.5) + .75, n, one ? 0 : 1, 0]); }); root.add(rd.mesh(flat('ROAD', 7), -11));
  // 유도로 밑으로 지나는 길: 옹벽 사이로 내려가며 어두워진다. 남쪽 어귀에서 고가도로가 시작된다
  { const s = new Strips(), low = deck.filter(p => p[2] < 1.3), W = low.filter(p => p[0] < 0).map(p => [p[0], p[1]]), E = low.filter(p => p[0] > 0).map(p => [p[0], p[1]]).reverse(), P = [[[-33, 704], [-40, 678], ...W], [[29, 704], [38, 678], ...E], [[-26, 768], [-24, 796], [-24, 850]], [[14, 768], [15, 796], [15, 850]]]; P.forEach((q, i) => s.add(q, i < 2 ? 15 : 7, [i < 2 ? 15 : 7, 0, 0, 0])); root.add(s.mesh(flat('Under', 7), -10));
    const box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), std({ color: 0x9a968c, roughness: .9 }, {}), 12), o = new THREE.Object3D(); let k = 0; P.forEach((q, i) => { const [a, b] = q, w = i < 2 ? 15.4 : 7.4, l = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.atan2(b[1] - a[1], b[0] - a[0]); o.position.set(a[0], 0, -a[1]); o.rotation.set(0, h, 0); o.scale.set(1.2, 1.5, w * 2 + 1.4); o.updateMatrix(); box.setMatrixAt(k++, o.matrix); for (const e of [w, -w]) { o.position.set((a[0] + b[0]) / 2 - Math.sin(h) * e, 0, -((a[1] + b[1]) / 2 + Math.cos(h) * e)); o.scale.set(l, .95, .7); o.updateMatrix(); box.setMatrixAt(k++, o.matrix); } }); box.castShadow = box.receiveShadow = true; box.frustumCulled = false; root.add(box); }
  // 고가도로 밑의 도착층 길
  { const L = deck.filter(p => Math.abs(p[0]) < 292 && p[1] < 230).map(p => [p[0], p[1]]), b = new Strips(), r = new Strips(), R = L.map((p, i) => { const a = L[Math.max(0, i - 1)], c = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [p[0] + (c[1] - a[1]) / l * 6, p[1] - (c[0] - a[0]) / l * 6]; }); b.add(L, 17, [0, 0, 0, 0], 30); r.add(R, 5.85, [5.85, 3, 0, 0]); root.add(b.mesh(flat('APRON', 3), -16), r.mesh(flat('ROAD', 7), -11)); }
  root.add(ln.mesh(flat('LINE', 9), -9));
  // 하늘에서 읽는 공항 이름 표지. 자리는 항공 사진에서 활주로 네 귀퉁이를 맞춰 잰 값
  { const S = new Strips(); S.add([[-1240, 2045], [-1240, 2076]], 100, [200, 31, 0, 0]); root.add(S.mesh(flat('Name', 6, { value: letters() }), -9)); }
  // ── 산
  { const { n, m, s, x, y } = HILL, p = [], id = [], ix = new Int32Array(n * m).fill(-1); const v = (i, j) => { const k = j * n + i; if (ix[k] < 0) { ix[k] = p.length / 3; const h = hillAt(i, j); p.push(x + i * s, h > 0 ? h : -6, -(y + j * s)); } return ix[k]; }; for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) if (hillAt(i, j) + hillAt(i + 1, j) + hillAt(i, j + 1) + hillAt(i + 1, j + 1) > 3) { const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); id.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); const M = new THREE.Mesh(g, Object.assign(std({ roughness: 1 }, HILLS), { name: 'Hills' })); M.frustumCulled = false; root.add(M); }
  root.add(sea()); return root;
}
// ── 바다: 물결의 기울기로 하늘을 비추고 해의 반짝임을 더한다
function sea() {
  const m = new THREE.Mesh(new THREE.CircleGeometry(30000, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vW; ${HEAD}
    void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 p=vW.xz; vec2 s=(texture2D(uWN,p*.0021+uT*.0012).xy-.5)*.7+(texture2D(uWN,p.yx*.0083-uT*.0031).yx-.5)*.8*exp(-d*.00012)+(texture2D(uWN,p*.041+uT*.009).xy-.5)*.7*exp(-d*.0009); vec2 r2=vec2(0.); if(uFly>0.&&d<140.){ r2=(texture2D(uWN,p*.41+vec2(uT*.05,uT*.03)).xy-.5)*1.5*exp(-d*.03)+(texture2D(uWN,p.yx*1.13+vec2(-uT*.09,uT*.07)).yx-.5)*1.6*exp(-d*.08)+(texture2D(uWN,p*2.9+vec2(uT*.16,-uT*.12)).xy-.5)*1.5*exp(-d*.24); s+=r2; } vec3 n=normalize(vec3(s.x*.26,1.,s.y*.26)); float c=max(dot(n,V),0.), F=.03+.80*pow(1.-c,4.4); vec3 r=reflect(-V,n); r.y=abs(r.y); vec3 sky=mix(uHor,uZen,sqrt(r.y)); sky=mix(sky,uGlow,pow(max(dot(r,uSun),0.),8.)*.35);
      vec3 lit=uZen*1.2+uHor*.5+uSunC*.14*max(uSun.y,0.); float st=texture2D(uN,p*vec2(.00023,.00011)).r; vec3 body=mix(vec3(.030,.082,.086),vec3(.105,.115,.092),smoothstep(.35,.70,st))*lit; if(uFly>0.) body*=1.+clamp(dot(r2,normalize(uSun.xz+vec2(.001)))*.9,-.45,.7); vec3 col=mix(body,sky*.92,F); vec3 H=normalize(V+uSun); float g=pow(max(dot(n,H),0.),420.)*step(0.,uSun.y); col+=uSunC*g*1.6; gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); m.position.y = -4; m.frustumCulled = false; m.renderOrder = -21; return m;
}

// ── 비행장의 불빛
export function fieldLights(scene) {
  const L = [], add = (x, y, z, r, g, b, R) => L.push([x, z, -y, r, g, b, 0, R]);
  D.runway.forEach((r, k) => { const [a, b, c, d] = r.p, l = Math.hypot(c - a, d - b), ux = (c - a) / l, uy = (d - b) / l, at = (s, e) => [a + ux * s - uy * e, b + uy * s + ux * e];
    for (let s = 0; s <= l; s += 60) for (const e of [-31.5, 31.5]) add(...at(s, e), .35, ...(s < 600 || s > l - 600 ? [1.3, .95, .45] : [1.3, 1.25, 1.1]), .42);
    for (let s = 30; s < l; s += 15) { const e = Math.min(s, l - s); add(...at(s, .5), .08, ...(e < 300 ? [1.2, .08, .05] : e < 900 && s % 30 < 15 ? [1.2, .08, .05] : [.95, .95, .9]), .22); }
    for (let e = -29; e <= 29; e += 3) for (const s of [-1.5, l + 1.5]) { add(...at(s, e), .3, .10, 1.3, .35, .42); add(...at(s + (s < 0 ? 3 : -3), e), .25, 1.3, .06, .04, .3); }
    // 접지 구역의 가로 막대와 진입등: 남북 양쪽 900m
    for (let s = 60; s <= 900; s += 60) for (const q of [s, l - s]) for (const e of [-11, -9.5, -8, 8, 9.5, 11]) add(...at(q, e), .08, .8, .8, .76, .2);
    for (const [o, dir] of [[0, -1], [l, 1]]) for (let s = 30; s <= 900; s += 30) { const q = o + dir * s, w = s === 300 ? 15 : 2; for (let e = -w; e <= w; e += s === 300 ? 2 : 1) add(...at(q, e), 1.2, 1.6, 1.5, 1.3, .5); if (s <= 270) for (const e of [-9, -7.5, -6, 6, 7.5, 9]) add(...at(q, e), 1, 1.3, .08, .05, .42); }
    // 진입각 지시등(PAPI): 흰 등 둘과 붉은 등 둘
    for (const [q, m] of [[400, 1], [l - 400, -1]]) for (let i = 0; i < 4; i++) add(...at(q, m * -(45 + i * 9)), .8, ...(i < 2 ? [1.5, .08, .05] : [1.6, 1.55, 1.4]), .7); });
  // 유도로: 가운데는 초록, 가장자리는 파랑
  const seen = new Set(), key = (x, y, k) => Math.round(x / k) * 9001 + Math.round(y / k), run = (P, step, f) => { let t = step / 2; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = Math.hypot(c - a, d - b); while (t <= l) { f(a + (c - a) * t / l, b + (d - b) * t / l, (c - a) / l, (d - b) / l); t += step; } t -= l; } };
  for (const P of taxi) { run(P, 22, (x, y) => { const k = key(x, y, 9); if (seen.has(k) || Math.abs(x) > 1500 && y < -2700) return; seen.add(k); add(x, y, .08, .06, 1.05, .32, .22); }); } const cent = [...seen].length;
  const cell = new Set(); for (const P of taxi) run(P, 6, (x, y) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) cell.add(Math.round(x / 7 + i) * 9001 + Math.round(y / 7 + j)); }); const blue = new Set(); for (const P of taxi) run(P, 45, (x, y, u, v) => { for (const e of [-13, 13]) { const X = x - v * e, Y = y + u * e, k = key(X, Y, 14); if (blue.has(k) || cell.has(Math.round(X / 7) * 9001 + Math.round(Y / 7)) || onApron(X, Y)) continue; blue.add(k); add(X, Y, .4, .07, .22, 1.5, .34); } });
  const g = points(L.length, { uniforms: U, head: HEAD, min: '1.7', max: '46.', dim: '.60', ramp: '.22', fade: ['16000.', '1.4'], light: 'vec3 c=aC.rgb*(uLamp*1.35+.06);' }); L.forEach((l, i) => setGlow(g, i, ...l)); scene.add(g); return { n: L.length, g, cent };
}
// ── 바닥을 비추는 등의 그림. lamps: [x, y, 반지름, 세기, 주황인지]
export function lightMap(lamps) {
  const [X, Y, W, H] = MAP, w = 1050, h = Math.round(w * H / W), k = w / W, A = new Float32Array(w * h * 2);
  for (const [x, y, r, v, warm] of lamps) { const cx = (x - X) * k, cy = (y - Y) * k, q = r * k; for (let j = Math.max(0, Math.floor(cy - q)); j <= Math.min(h - 1, cy + q); j++) for (let i = Math.max(0, Math.floor(cx - q)); i <= Math.min(w - 1, cx + q); i++) { const e = ((i + .5 - cx) ** 2 + (j + .5 - cy) ** 2) / (q * q); if (e < 1) A[(j * w + i) * 2 + (warm ? 1 : 0)] += v * (1 - e) ** 2 / (1 + 2.2 * e); } }
  const B = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { B[i * 4] = Math.min(255, A[i * 2] * 255); B[i * 4 + 1] = Math.min(255, A[i * 2 + 1] * 255); B[i * 4 + 3] = 255; } const t = new THREE.DataTexture(B, w, h); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uLM.value = t;
}
export { taxi };
