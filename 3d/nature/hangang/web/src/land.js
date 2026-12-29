import * as THREE from 'three';
import { U, HEAD, LINES, std, kit } from './look.js';
import { underDeck } from './bridge.js';
import { parkHeight, onPark, wards } from './parks.js';
import G from './geo.json';
// 땅, 도로, 건물. 자료는 hangang.py가 만든 geo.json, city.bin, cover.png에서 읽는다
const [X0, X1, Y0, Y1] = G.box; let DEM, NX, NY, STEP;
export function height(x, y) { const park = parkHeight(x, y); if (park !== undefined) return park; if (!DEM) return 0; const u = Math.max(0, Math.min(NX - 1.001, (x - X0) / STEP)), v = Math.max(0, Math.min(NY - 1.001, (y - Y0) / STEP)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * NX + i; return ((DEM[k] * (1 - a) + DEM[k + 1] * a) * (1 - b) + (DEM[k + NX] * (1 - a) + DEM[k + NX + 1] * a) * b) / 400 * G.vt; }
// 그려진 땅의 높이[100m]. height는 넓은 칸의 표를 읽어 물가에서는 몇 m씩 어긋난다. 다리의 끝을 땅에 맞출 때 쓴다
const SEEN = []; export const ofLand = m => SEEN.push({ p: m.geometry.attributes.position, I: m.geometry.index.array, M: m.matrixWorld.clone() });
export function bank(x, y) { const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); for (const { p, I, M } of SEEN) for (let i = 0; i < I.length; i += 3) { A.fromBufferAttribute(p, I[i]).applyMatrix4(M); if (Math.abs(A.x - x) > 12 || Math.abs(A.z + y) > 12) continue; B.fromBufferAttribute(p, I[i + 1]).applyMatrix4(M); C.fromBufferAttribute(p, I[i + 2]).applyMatrix4(M); const d = (B.x - A.x) * (C.z - A.z) - (C.x - A.x) * (B.z - A.z), u = ((x - A.x) * (C.z - A.z) - (C.x - A.x) * (-y - A.z)) / d, v = ((B.x - A.x) * (-y - A.z) - (x - A.x) * (B.z - A.z)) / d; if (u >= 0 && v >= 0 && u + v <= 1) return A.y + u * (B.y - A.y) + v * (C.y - A.y); } return height(x, y); }
// 그려진 땅의 높이[m]를 네모 칸의 표에 옮긴다. F: 자리의 틀(park.js의 frame). 한강공원(shore.js)이 이 위에 둔치를 덮는다
export function* relief(F, x0, y0, cell, nx, ny) {
  const R = new Float32Array(nx * ny).fill(NaN), v = new THREE.Vector3(); for (const { p, I, M } of SEEN) {
    const Q = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); const [x, y] = F.from(v.x, -v.z); Q[i * 3] = (x - x0) / cell; Q[i * 3 + 1] = (y - y0) / cell; Q[i * 3 + 2] = v.y * 100; if (i % 20000 === 19999) yield; }
    for (let t = 0; t < I.length; t += 3) {
      if (t % 60000 === 59997) yield; const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = Q[a], ay = Q[a + 1], bx = Q[b], by = Q[b + 1], cx = Q[c], cy = Q[c + 1], i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), i1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx))); if (i0 > i1) continue; const j0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), j1 = Math.min(ny - 1, Math.floor(Math.max(ay, by, cy))), d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (j0 > j1 || !d) continue;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const u = ((i - ax) * (cy - ay) - (cx - ax) * (j - ay)) / d, w = ((bx - ax) * (j - ay) - (i - ax) * (by - ay)) / d; if (u > -1e-6 && w > -1e-6 && u + w < 1.000001) R[j * nx + i] = Q[a + 2] * (1 - u - w) + Q[b + 2] * u + Q[c + 2] * w; }
    }
  } return R;
}
export async function coverTex(url) { const im = new Image(); im.src = url; await im.decode(); const t = new THREE.Texture(im); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; }
// 땅 재질: 건물 밀도(r), 풀밭(g), 숲(b)을 나타낸 그림 위에 지붕 무늬, 나무, 바위를 셰이더로 그린다
// 한강공원의 땅(shore.js)도 가장자리에서는 이 무늬를 그대로 그린다. LANDIF: 이 무늬가 보일 자리인지. 공원의 안쪽에서는 셈을 건너뛴다
export const LAND = {
    pars: `uniform sampler2D uCover; vec4 cov(vec2 w, float b){ return texture2D(uCover,vec2((w.x-(${X0.toFixed(1)}))/${(X1 - X0).toFixed(1)},(-w.y-(${Y0.toFixed(1)}))/${(Y1 - Y0).toFixed(1)}),b); }
      // 하늘에서 내려다본 숲: 9~13m마다 하나씩 솟은 나무갓. 가운데가 밝고 사이가 어둡다
      float crowns(vec2 w){ vec2 p=w/.105, c=floor(p); float m=0.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 q=c+vec2(i,j); float h=h21(q), k=h21(q+17.); vec2 f=p-q-vec2(.5)-(vec2(h,k)-.5)*.6; m=max(m,(.75+.35*h)*(1.-dot(f,f)*(1.6+k))); } return m; }
      float hillish(float y,float up){ return max(smoothstep(.45,.75,y),smoothstep(.985,.955,up)); }
      // 가까운 풀밭의 짧은 풀잎. 칸마다 방향과 밝기가 다른 잎 하나씩, 세 겹. w: 한 화소의 길이[칸]
      float blades(vec2 p,float w){ float a=0.; for(int i=0;i<3;i++){ p=mat2(.76,.65,-.65,.76)*p*1.13+7.3; vec2 c=floor(p), f=p-c-.5; float h=h21(c), k=h21(c+19.), t=(h-.5)*2.4; f-=vec2(k-.5,h-.5)*.4; f=vec2(f.x*cos(t)+f.y*sin(t),f.y*cos(t)-f.x*sin(t)); float s=smoothstep(.12+w,.12,abs(f.x)*(1.+max(f.y,0.)*1.6))*smoothstep(.56,.40,abs(f.y)); a=mix(a,.45+.75*k+f.y*.5,s); } return a; }`,
    albedo: `float cd=distance(vW,cameraPosition), up=vN0.y; vec4 c0=cov(vW.xz,-.6), c1=cov(vW.xz,4.6); vec2 rw=mat2(.82,.57,-.57,.82)*vW.xz; float fd=smoothstep(30.,170.,cd);
      float n0=texture2D(uN,vW.xz*.021).r, n1=texture2D(uN,rw*.17).g, n2=texture2D(uN,vW.xz*1.3+vW.y).b, urban=smoothstep(.02,.11,cov(vW.xz,5.4).r), town01=0., wd=0.;
      LANDIF{
      // 들: 강서와 하남의 논밭은 네모난 조각으로 나뉜다
      vec2 q=rw/vec2(1.7,1.1), qi=floor(q); float pl=h21(qi); vec3 field=mix(vec3(.105,.135,.045),vec3(.185,.170,.085),pl*.8)*(.8+.4*n1); field=mix(field,vec3(.12,.135,.055),fd*.6);
      // 도심 바닥과 낮은 지붕들
      vec2 rq=rw/.21; float r0=h21(floor(rq)), r1=h21(floor(rq)+71.); vec3 roof=mix(vec3(.23,.215,.20),vec3(.34,.33,.31),r0); roof=r1>.80?vec3(.27,.125,.085):r1>.68?vec3(.12,.215,.15):roof; roof=mix(roof,vec3(.255,.222,.185),fd);
      vec3 street=mix(vec3(.150,.148,.140),vec3(.115,.130,.075),smoothstep(.45,.7,n1)*.7); vec3 town=mix(street,roof,smoothstep(.10,.55,c0.r)*mix(.92,1.,fd));
      vec3 grass=mix(vec3(.075,.135,.030),vec3(.135,.180,.050),n1)*(.85+.3*n2);
      vec3 wood=mix(vec3(.018,.044,.014),vec3(.056,.092,.026),smoothstep(.3,.72,n1*.55+n0*.45)); float clump=texture2D(uN,rw*.62+vW.y*.4).r; wood*=mix(.55+.9*clump,1.,smoothstep(60.,220.,cd)); if(cd<90.&&hillish(vW.y,up)>.01){ float k=smoothstep(90.,35.,cd)*(.25+.75*smoothstep(4.,14.,cd)), v=crowns(vW.xz)*.62+crowns(vW.zx*1.31+4.)*.38; wood=mix(wood,wood*(.42+.86*v),k); }
      vec3 rock=vec3(.36,.335,.30)*(.6+.7*n2);
      vec3 g=mix(field,town,urban); g=mix(g,grass,smoothstep(.25,.6,c0.g)); float hill=smoothstep(.62,.95,vW.y+n1*.35)*(1.-smoothstep(.18,.45,c0.r)); hill=max(hill,smoothstep(.985,.955,up)*(1.-smoothstep(.2,.5,c0.r))); g=mix(g,wood,max(hill,smoothstep(.3,.6,c0.b)));
      g=mix(g,rock,smoothstep(5.6,8.6,vW.y+n1*3.)*smoothstep(.93,.70,up)*.9); g=mix(g,mix(vec3(.10,.15,.045),vec3(.22,.20,.13),n1),smoothstep(.055,.018,vW.y)*.75*(1.-max(c0.g,c0.b)));
      if(uFly>0.&&cd<6.){ // 새의 눈높이: 땅에 그린 지붕 무늬는 옅어지고, 풀잎과 흙, 보도의 잔무늬가 나타난다
        float k=smoothstep(6.,1.2,cd), k1=smoothstep(2.4,.3,cd), k2=smoothstep(.6,.08,cd), k3=smoothstep(.16,.03,cd), gr=max(smoothstep(.25,.6,c0.g),1.-urban)*(1.-hill), tw=urban*(1.-smoothstep(.25,.6,c0.g))*(1.-hill), a=texture2D(uN,rw*2.6).r, b=texture2D(uN,vW.zx*13.).g, c=texture2D(uN,rw*61.).b, fw=max(fwidth(rw.x),fwidth(rw.y))*1500.;
        g=mix(g,mix(vec3(.205,.200,.188),vec3(.150,.152,.135),smoothstep(.42,.62,a))*(.85+.3*n2),tw*k*.82); float e=texture2D(uN,vW.zx*290.).g, l=fw<.5&&gr>.05?blades(rw*1500.,fw):.45;
        g*=1.+gr*((a-.5)*.55*k+(b-.5)*.8*k1+(c-.5)*.9*k2+(l-.45)*.95*smoothstep(.36,.10,fw))+tw*((b-.5)*.28*k1+(c-.5)*.35*k2+(e-.5)*.25*k3)+hill*(b-.5)*.9*k1; g=mix(g,g*vec3(1.35,1.14,.78),gr*smoothstep(.56,.74,b)*k1*.6); }
      diffuseColor.rgb=g; town01=urban*(1.-hill)*(1.-smoothstep(.25,.6,c0.g)); wd=max(hill,smoothstep(.3,.6,c0.b)); } kB=vec4(wd,cd,rw);`,
    // 숲은 나무갓이 울퉁불퉁하게 보이도록 법선을 흔든다
    bump: `{ float k=kB.x*smoothstep(150.,25.,kB.y)*1.5; vec2 rw=kB.zw; vec2 b1=texture2D(uWN,rw*.55).xy-.5, b2=texture2D(uWN,rw.yx*1.9).xy-.5; vec3 wn=normalize(vN0+vec3(b1.x+b2.x*.8,0.,b1.y+b2.y*.8)*k*1.7); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`,
    emit: `float lit=step(.45,h21(floor(vW.xz/.13)+9.))*(.35+1.4*h21(floor(vW.xz/.13))); lit=mix(lit,.62,smoothstep(25.,110.,cd)); vec3 lc=mix(vec3(1.,.56,.24),vec3(.85,.90,1.),step(.72,h21(floor(vW.xz/.9)+3.))*.8); totalEmissiveRadiance+=lc*uCity*town01*(.05+.50*smoothstep(.08,.5,c0.r))*lit*.26*(.45+n0); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.55,.62,.9)*uNight*.13;`
};
export function landMat(tex) { U.uCover = { value: tex }; return kit('land', { name: 'Land', roughness: .96, envMapIntensity: .75 }, { ...LAND, pars: '#define LANDIF\n' + LAND.pars }); }
// ── 도로: 폭을 지키되 멀어도 한 화소보다 가늘어지지 않게 셰이더에서 넓힌다
const strip = (paths, w) => { let n = 0; paths.forEach(p => n += p.length); const pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), sd = new Float32Array(n * 8), ix = []; let k = 0;
  for (const p of paths) { let S = 0; p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; if (i) S += Math.hypot(q[0] - a[0], q[1] - a[1]); for (const s of [-1, 1]) { pos.set([q[0], q[2], -q[1]], k * 3); nor.set([-dy * s, 0, -dx * s], k * 3); sd.set([s, q[3] ?? w, S, p.one ?? 1], k * 4); k++; } if (i) ix.push(k - 4, k - 2, k - 3, k - 3, k - 2, k - 1); }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aO', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 4)); g.setIndex(ix); return g; };
// lanes: 가까이서 보이는 차로 수. 한 방향 길이라 왼쪽 끝은 노랑, 오른쪽 끝은 흰 선이다
const ribbonMat = (min, fade, day, night, k, extra = '', lanes = 0) => new THREE.ShaderMaterial({ name: 'Road Line', uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 aO; attribute vec4 aS; varying vec3 vW; varying vec3 vM; varying float vS,vA; ${HEAD}
    void main(){ vec3 p=position; float d=distance(p,cameraPosition), h=aS.y*.5, m=max(h,${min.toFixed(2)}*uPx*d); vA=mix(1.,h/m,${fade.toFixed(2)}); ${extra} p+=aO*m; vS=aS.x; vM=vec3(aS.z*100.,-aS.x*m*100.,aS.w); vW=p; p+=(cameraPosition-p)*min(.004+d*.00002,.02); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  fragmentShader: `varying vec3 vW; varying vec3 vM; varying float vS,vA; ${HEAD} ${LINES}
    void main(){ float sunl=uSunC.g*max(uSun.y,0.)*.30+uHor.g*.55+uZen.g*.3; vec3 c=${day}*sunl; float e=1.-abs(vS); ${lanes ? `{ float cd=distance(vW,cameraPosition), n=${lanes.toFixed(1)}, fs=max(fwidth(vM.x),1e-5), fy=max(fwidth(vM.y),1e-5), y=vM.y, k=floor(y/3.4+n*.5+.5), t=smoothstep(26.,10.,cd); c*=mix(1.,.42+.12*texture2D(uN,vM.xy*.02).r,t); float two=1.-step(.5,vM.z), mid=two*step(abs(k-n*.5),.1), w=(1.-mid)*step(.5,k)*step(k,n-.5)*lineA(y,(k-n*.5)*3.4,.15,fy)*dashA(vM.x,20.,.4,fs); float le=lineA(y,-n*1.7-.1,.15,fy), l=mix(le,lineA(abs(y),.18,.13,fy),two); w=max(w,max(lineA(y,n*1.7+.1,.15,fy),le*two)); c=mix(c,mix(vec3(.72),vec3(.78,.46,.04),l)*sunl,max(w,l)*t); }` : ''} c+=${night}*uLamp*${k}*(.55+.45*smoothstep(0.,.8,e)); gl_FragColor=vec4(hazed(c,vW),vA*clamp(e/max(fwidth(e),.02),0.,1.)); }` });
export function buildRoads(scene) {
  const add = (g, m, o) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; scene.add(q); return q; };
  const pts = n => G[n].map(([one, p]) => { const q = one && n === 'primary' ? p.map(v => [...v, .15]) : [...p]; q.one = one; return q; }); add(strip(pts('primary'), .20), ribbonMat(.55, .9, 'vec3(.19,.19,.19)', 'vec3(1.,.48,.16)', '.20', '', 4), 1); add(strip(pts('express'), .20), ribbonMat(.9, .5, 'vec3(.22,.217,.21)', 'vec3(1.,.46,.14)', '.28', '', 4), 2); return add(strip(pts('river'), .17), ribbonMat(1.0, .35, 'vec3(.24,.235,.225)', 'vec3(1.,.48,.15)', '.32', '', 4), 3);
}
// 멀리서 본 다리: 실제 폭이 두 화소보다 좁아지면 이 띠가 대신 보인다
export function bridgeRibbons(scene) {
  const g = strip(G.bridges.map(b => b.p.map(q => [q[0], q[1], q[2] + .01, b.w])), .3), n = g.attributes.position.count, c = new Float32Array(n * 3); let k = 0; for (const b of G.bridges) { const l = (b.lit || (b.rail ? [.25, .35, .3] : b.lamp) || [1, .7, .4]).map((v, i) => v ** 1.6 * .85 + (b.lamp?.[i] ?? .2) * .08); for (let i = 0; i < b.p.length * 2; i++) c.set(l, k++ * 3); }
  g.setAttribute('aC', new THREE.BufferAttribute(c, 3)); const m = ribbonMat(1.15, 0, 'vec3(.66,.65,.62)', 'lightOf(vC)', '1.1', 'if(h>m*.98) m=0.; vC=aC;'); m.vertexShader = m.vertexShader.replace('attribute vec4 aS;', 'attribute vec4 aS; attribute vec3 aC; varying vec3 vC;'); m.fragmentShader = m.fragmentShader.replace('varying vec3 vM;', 'varying vec3 vC; varying vec3 vM;'); const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 4; scene.add(q);
}
// ── 건물: 구역별로 묶어 화면 밖은 그리지 않는다. 창문은 셰이더로 그린다. 상자의 크기는 행렬에서 읽고, 난수는 인스턴스 색의 빨강에 담는다(batch로 묶을 수 있게)
export function buildCity(scene, buf) {
  const h = new Int32Array(buf, 0, 4), n = h[0]; NX = h[1]; NY = h[2]; STEP = h[3] / 1000; const v = new DataView(buf, 16); DEM = new Uint16Array(buf.slice(16 + n * 12, 16 + n * 12 + NX * NY * 2)); const cells = new Map(), all = [];
  for (let i = 0; i < n; i++) { const o = i * 12, x = X0 + v.getUint16(o, true) / 65535 * (X1 - X0), y = Y0 + v.getUint16(o + 2, true) / 65535 * (Y1 - Y0), z = v.getUint16(o + 4, true) / 2000, H = v.getUint8(o + 9) * .024, tall = H > .3 ? 1 : 0; if (onPark(x, y)) continue; const k = Math.floor((x - X0) / 27) * 100 + Math.floor((y - Y0) / 27) + tall * 1e4; if (!cells.has(k)) cells.set(k, []); cells.get(k).push([x, y, z, v.getUint8(o + 6) / 100, v.getUint8(o + 7) / 100, v.getUint8(o + 8) / 255 * Math.PI, H, v.getUint8(o + 10)]); }
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), P = [], N = []; for (let i = 0; i < 36; i++) if (box.attributes.normal.getY(i) > -.5) { P.push(box.attributes.position.getX(i), box.attributes.position.getY(i) + .5, box.attributes.position.getZ(i)); N.push(box.attributes.normal.getX(i), box.attributes.normal.getY(i), box.attributes.normal.getZ(i)); }
  const pos = new THREE.Float32BufferAttribute(P, 3), nor = new THREE.Float32BufferAttribute(N, 3), mat = std({ name: 'Building', roughness: .7, envMapIntensity: .85 }, {
    vpars: 'varying vec3 vB; varying vec2 vR; varying vec4 vT;', vert: 'vec4 aS=vec4(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz),instanceColor.r); vB=vec3(abs(normal.x)>.5?(position.z+.5)*aS.z:(position.x+.5)*aS.x,position.y*aS.y,normal.y); vR=vec2(aS.w,aS.y); vT=vec4(position.xz*aS.xz,aS.xz*.5);', pars: `varying vec3 vB; varying vec2 vR; varying vec4 vT;
      // 멀리서는 창문 여러 개를 한 칸으로 묶는다. 칸은 늘 화면에서 세 화소쯤이고 두 단계를 섞어 튀지 않게 한다
      float winAt(vec2 gu,float s,float amt,float q){ vec2 g=gu/s, f=abs(fract(g)-.5); float h=h21(floor(g)+floor(q*977.)+s*3.); return step(h,amt*.95)*(.5+1.3*h21(floor(g)+7.+q*50.))*smoothstep(.46,.26,f.x)*smoothstep(.44,.22,f.y); }
      float farWin(vec2 gu,float fw,float amt,float q){ float l=log2(max(fw*3.2,1.)), a=floor(l); return .035+mix(.95*mix(winAt(gu,exp2(a),amt,q),winAt(gu,exp2(a+1.),amt,q),smoothstep(.55,1.,l-a)),amt*.5,smoothstep(4.,12.,fw)); }`,
    // vR.x: 0~1 무늬용 난수, +1이면 아파트. vR.y: 높이
    albedo: `float apt=step(1.,vR.x), q=fract(vR.x), H=vR.y, wall=1.-step(.5,vB.z), cd=distance(vW,cameraPosition), q2=fract(q*37.7), q3=fract(q*91.3); vec2 cz=apt>.5?vec2(.036,.029):H>.9?vec2(.022,.036):vec2(.034,.034), gu=vB.xy/cz, gf=fract(gu); float fw=max(fwidth(gu.x),fwidth(gu.y)), fd=smoothstep(.40,1.,fw), win=step(.16,gf.x)*step(gf.x,.86)*step(.28,gf.y)*step(gf.y,.84)*wall;
      float office=(1.-apt)*step(.48,H), glass=office*step(.35,q2);
      vec3 cw=apt>.5?mix(vec3(.60,.54,.45),vec3(.74,.70,.64),q2):mix(vec3(.40,.35,.29),vec3(.60,.55,.47),q2); if(apt<.5&&office<.5&&q3<.34) cw=mix(vec3(.31,.15,.10),vec3(.40,.24,.17),q2); if(glass>.5) cw=mix(vec3(.20,.26,.32),vec3(.36,.43,.48),q3);
      if(apt>.5){ float b=floor(vB.x/.11); cw*=.90+.14*h21(vec2(b,floor(q*999.))); cw=mix(cw,mix(vec3(.42,.52,.60),vec3(.66,.50,.38),q3),step(.80,h21(vec2(b,q*77.)))*.45*step(.35,q3)); }
      vec3 gl=glass>.5?vec3(.05,.09,.13):vec3(.17,.18,.19); vec3 c=mix(cw,gl,mix(win*(glass>.5?.85:.58),wall*(glass>.5?.55:.27),fd));
      vec3 rf=mix(vec3(.30,.295,.28),vec3(.44,.43,.41),q3); if(H<.3&&apt<.5) rf=q2<.20?vec3(.13,.26,.17):q2<.36?vec3(.33,.15,.10):rf; if(uFly>0.&&cd<5.&&wall<.5){ // 새가 내려앉을 지붕: 둘레의 턱, 방수 바닥의 이음매와 얼룩, 물탱크 자리의 그늘
        float k=smoothstep(5.,1.,cd), k1=smoothstep(.9,.1,cd); vec2 e2=vT.zw-abs(vT.xy); float e=min(e2.x,e2.y), w=fwidth(e); vec2 j=abs(fract(vT.xy/.036)-.5)*.036; float jl=smoothstep(.0005+w,.0002,min(j.x,j.y)), st=texture2D(uN,vT.xy*3.1+q*9.).r, s2=texture2D(uN,vT.yx*27.+q).g, s3=texture2D(uN,vT.xy*170.).b;
        rf*=1.+k*(st-.5)*.7+k1*((s2-.5)*.35+(s3-.5)*.22); rf*=1.-.35*jl*k1; float lip=smoothstep(.0042+w,.0042,e); rf=mix(rf*mix(1.,.62,k*smoothstep(.0130,.0042,e)),vec3(.50,.49,.465)*(.9+.2*s2),lip*k); }
      c=mix(rf,c,wall); c*=mix(1.,.58+.42*smoothstep(0.,.16,vB.y),wall); diffuseColor.rgb=c; roughnessFactor=glass>.5?.28:.75;`.replace('roughnessFactor=glass>.5?.28:.75;', ''),
    emit: `float amt=uCity*(glass>.5?.26:apt>.5?.27:.10+.16*q3); float on=step(h21(floor(gu)+floor(q*977.)),amt); vec3 wc=mix(vec3(1.,.62,.31),vec3(.84,.92,1.),step(apt>.5?.80:.55,h21(vec2(floor(gu.y/3.),q*313.)))); totalEmissiveRadiance+=wc*mix(win*on*(.35+1.5*pow(h21(floor(gu)+5.),2.)),wall*farWin(gu,fw,amt,q),fd);
      totalEmissiveRadiance+=vec3(1.,.56,.24)*uCity*.20*exp(-max(vB.y,0.)*14.)*wall; if(H>1.35) totalEmissiveRadiance+=mix(vec3(1.,.8,.5),vec3(.6,.8,1.2),q2)*wall*uCity*smoothstep(.06,.02,H-vB.y)*.9; totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.45,.55,.9)*.07+vec3(1.,.6,.3)*.05)*uNight;` });
  const o = new THREE.Object3D(), g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor);
  for (const [k, L] of cells) { const a = new Float32Array(L.length * 3), m = new THREE.InstancedMesh(g, mat, L.length); L.forEach(([x, y, z, w, d, r, H, t], i) => { o.position.set(x, z - .05, -y); o.rotation.set(0, r, 0); o.scale.set(w, H + .05, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); a[i * 3] = t + Math.min(.998, ((i * 7919 + k * 31) % 1009) / 1009); }); m.instanceColor = new THREE.InstancedBufferAttribute(a, 3); m.computeBoundingSphere(); m.castShadow = true; m.receiveShadow = true; if (k < 1e4) m.layers.set(1); scene.add(m); all.push(m); }      // 낮은 건물은 물에 비치지 않는다
  return all;
}
// 산비탈의 높이[m]와 기울기, 건물이 들어선 정도(hill.js)
export const SLOPES = {};
// 강변공원과 산기슭의 나무. 숲 그림에서 자리를 뽑고, 화면 밖을 빼도록 구역으로 나눈다
export function buildTrees(scene, tex, r) {
  const im = tex.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, ax = G.axis, near = (px, py) => { let m = 1e9; for (const a of ax) m = Math.min(m, (a[0] - px) ** 2 + (a[1] - py) ** 2); return Math.sqrt(m); }, L = [];
  // 나무의 발은 그려진 땅에 맞춘다. height의 표는 칸이 넓어 산비탈에서 나무가 뜬다
  const nx = 1281, ny = 521, job = relief({ from: (x, y) => [x, y] }, -150, -60, .25, nx, ny); let q; while (!(q = job.next()).done); const H = q.value, foot = (x, y) => { if (x < -150 || x > 170 || y < -60 || y > 70) return NaN; const u = (x + 150) * 4, v = (y + 60) * 4, i = Math.min(nx - 2, Math.floor(u)), j = Math.min(ny - 2, Math.floor(v)), a = u - i, b = v - j, k = j * nx + i; return ((H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + nx] * (1 - a) + H[k + nx + 1] * a) * b) * .01; };
  SLOPES.at = (px, py) => { if (px < -149 || px > 169 || py < -59 || py > 69) return { z: 0 }; const z = foot(px, py), e = .12, k = (Math.floor((Y1 - py) / (Y1 - Y0) * c.height) * c.width + Math.floor((px - X0) / (X1 - X0) * c.width)) * 4; return { z: z * 100, slope: Math.hypot(foot(px + e, py) - foot(px - e, py), foot(px, py + e) - foot(px, py - e)) / e / 2, built: d[k] / 255 }; };
  for (let i = 0; i < 400000 && L.length < 24000; i++) { const px = -150 + r() * 320, py = -60 + r() * 130, k = (Math.floor((Y1 - py) / (Y1 - Y0) * c.height) * c.width + Math.floor((px - X0) / (X1 - X0) * c.width)) * 4; if (d[k] > 60 || (d[k + 1] < 140 && d[k + 2] < 140)) continue; const h = height(px, py), n = near(px, py); if (n > 34 || onPark(px, py, 38, 16) || h < .045 || r() > (n < 14 ? .85 : .35) || underDeck(px, py)) continue; const f = foot(px, py), z = f === f ? f : h, s = .032 + r() * .03, w = wards(px, py); if (w) (w.P.old ??= []).push({ x: w.x, y: w.y, z: z * 100 - .3, h: s * 185 }); L.push([px, z - .01, py, s, w?.P]); }
  // 울퉁불퉁한 나무갓과 짧은 줄기. 점은 (0, 0)에서 위로 1.75까지다. 강변 공원의 단순한 나무(park.js의 Grove)와 빛깔을 맞춘다
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, P = [], N = []; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), e = p.getZ(i), q = .74 + .36 * Math.abs(Math.sin(a * 4.3 + b * 3.1 + 1) * Math.cos(e * 3.7 - b * 2.3)), X = a * q * 1.08, Y = b * q * .88, Z = e * q * 1.08, l = Math.hypot(a, b, e); P.push(X, Y + .92, Z); N.push(a / l * .8 + X * .2, b / l, e / l * .8 + Z * .2); } for (let i = 0; i < 3; i++) { const t = i * 2.0944, u = t + 2.0944, r = .09, A = [Math.cos(t) * r, Math.sin(t) * r], B = [Math.cos(u) * r, Math.sin(u) * r]; for (const [q, y] of [[A, -.3], [A, .5], [B, .5], [A, -.3], [B, .5], [B, -.3]]) { P.push(q[0], y, q[1]); N.push(q[0] / r, 0, q[1] / r); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.deleteAttribute('uv');
  const mat = kit('land', { name: 'Tree Far', roughness: 1, envMapIntensity: .8 }, { albedo: 'float t=h21(floor(vW.xz*4.)); diffuseColor.rgb=mix(vec3(.070,.125,.032),vec3(.135,.190,.052),t)*(.62+.5*clamp(vN0.y*.5+.5,0.,1.))*(.72+.56*texture2D(uN,vW.xz*3.+vW.y*4.).r);', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.5,.55,.8)*.14*uNight+vec3(1.,.6,.3)*uLamp*.25);' }), o = new THREE.Object3D(), cells = new Map(); L.forEach(([a, h, b, s, P], i) => { o.position.set(a, h, -b); o.rotation.y = i; o.scale.set(s, s * (.9 + (i % 5) * .08), s); o.updateMatrix(); const k = P ?? Math.floor(a / 27) + ',' + Math.floor(b / 27); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o.matrix.clone()); });
  return [...cells].map(([k, L]) => { const m = new THREE.InstancedMesh(g, mat, L.length); L.forEach((x, i) => m.setMatrixAt(i, x)); m.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; m.layers.set(1); m.userData.park = k.at && k; scene.add(m); return m; });
}
