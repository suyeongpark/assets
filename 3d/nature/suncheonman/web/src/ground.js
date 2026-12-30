import * as THREE from 'three';
import { U, std, TN } from './look.js';
import raw from './scene.bin.gz?b64';
import { readPack } from '../../../../shared/stage.js';
// suncheonman.py가 만든 자료를 읽어 땅을 세운다. 파이썬 좌표 (x 동, y 북, z 위) -> 화면 (x, z, -y)
export const { D, A } = await readPack(raw);
export const ways = n => { const p = A(n + '.p'), r = []; let o = 0; for (const c of A(n + '.n')) { r.push(Array.from({ length: c }, (_, i) => [p[(o + i) * 3], p[(o + i) * 3 + 1], p[(o + i) * 3 + 2]])); o += c; } return r; };
const undiff = (a, n) => { const r = new Uint8Array(a.length); for (let j = 0, i = 0; j < n; j++) { let q = 0; for (let k = 0; k < n; k++, i++) r[i] = q = (q + a[i]) & 255; } return r; };
function heights(n) { const { n: N, k } = D[n], l = A(n + '.l'), u = A(n + '.u'), r = new Float32Array(N * N); let c = 0; for (let j = 0; j < N; j++) { let q = 0; for (let i = 0; i < N; i++) { const o = j * N + i; let d = l[o] | u[o] << 8; if (d > 32767) d -= 65536; if (!i) q = c += d; else q += d; r[o] = q / k; } } return r; }
const HN = heights('near'), HM = heights('mid'), HF = heights('far'), N = 2048, [X0, Y0, CELL] = D.near_grid;
const get = k => { const a = A(k); return undiff(a, Math.sqrt(a.length)); };
const reed = get('reed'), sua = get('sua'), road = get('road'), bund = get('bund'), kind = get('kind'), hue = get('hue'), dens = get('dens'), wood = get('wood'), wet = get('wet'), midWood = get('mid_wood');
export const BOARD = ways('board'), BRIDGE = ways('bridge')[0], RIVER = ways('river')[0], TRAIL = ways('trail');
// 아래의 큰 반복은 이름 있는 함수에 넣는다(바로 부르는 이름 없는 함수는 묶을 때 풀려 버린다). 모듈의 맨 바깥에 두면 묶은 파일의 맨 바깥 코드가 길어졌을 때 브라우저가 그 반복을 빠르게 바꿔 돌리지 못해 0.3초쯤 늦게 열린다
// 강이나 바다와 이어지지 않은 물은 물때와 상관없는 못이다(kind 245). 언덕에서 지도에 숲이 빠진 곳은 숲으로 채운다
function ponds() { const M = N / 2, on = new Uint8Array(M * M), q = []; for (let i = 0; i < M; i++) if (wet[i]) { on[i] = 1; q.push(i); } while (q.length) { const o = q.pop(), x = o % M; for (const [v, k] of [[o - 1, x > 0], [o + 1, x < M - 1], [o - M, o >= M], [o + M, o < M * M - M]]) if (k && wet[v] && !on[v]) { on[v] = 1; q.push(v); } }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j >> 1) * M + (i >> 1), c = j * N + i; if (wet[o] && !on[o]) kind[c] = 245; } for (let o = 0; o < M * M; o++) { if (wet[o] && !on[o]) wet[o] = 0; const c = (o / M | 0) * 2 * N + (o % M) * 2; if (!wet[o] && HN[c] > 7 && !kind[c] && road[c] > 52) wood[o] = Math.max(wood[o], Math.min(255, (HN[c] - 7) * 70)); } }
ponds();
// 전망대 앞은 강이 내려다보이도록 나무를 비운다: 나무 끝이 눈높이에서 아래로 14도 선을 넘는 자리
function clear() { const M = N / 2, [ox, oy, oz] = D.obs; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const o = j * M + i; if (!wood[o]) continue; const x = X0 + (i * 2 + 1) * CELL - ox, y = Y0 + (j * 2 + 1) * CELL - oy, d = Math.hypot(x, y); if (d > 420 || (d > 13 && (-.905 * x - .425 * y) / d < .30)) continue; if (HN[j * 2 * N + i * 2] + 12.5 > oz + 1.6 - d * .25) wood[o] = 0; } }
clear();
// 탐방로 위에는 갈대가 자라지 않는다: 길까지의 거리로 갈대밭을 깎는다
function trim() { for (const [p, w] of [...BOARD.map(b => [b, 1.75]), [BRIDGE, 8]]) for (let k = 0; k + 1 < p.length; k++) { const [ax, ay] = p[k], [bx, by] = p[k + 1], l = (bx - ax) ** 2 + (by - ay) ** 2, r = 9, i0 = Math.floor((Math.min(ax, bx) - r - X0) / CELL), i1 = Math.ceil((Math.max(ax, bx) + r - X0) / CELL), j0 = Math.floor((Math.min(ay, by) - r - Y0) / CELL), j1 = Math.ceil((Math.max(ay, by) + r - Y0) / CELL);
  for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) { const x = X0 + (i + .5) * CELL, y = Y0 + (j + .5) * CELL, t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)), d = Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) - w, v = Math.max(0, Math.min(255, 128 + d * 6)), o = j * N + i; if (v < reed[o]) reed[o] = v; } } }
trim();
const lin = (t, aniso = 8) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; }, half = THREE.DataUtils.toHalfFloat;
// 높이와 함께 기울기(동, 남)를 담아 화소마다 법선을 한 번에 읽는다. b: 숲
const slope = (H, n, c, w) => { const a = new Uint16Array(n * n * 4); for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) { const l = i ? o - 1 : o, r = i < n - 1 ? o + 1 : o, d = j ? o - n : o, u = j < n - 1 ? o + n : o; a[o * 4] = half(H[o]); a[o * 4 + 1] = half((H[r] - H[l]) / (2 * c)); a[o * 4 + 2] = half((H[d] - H[u]) / (2 * c)); a[o * 4 + 3] = half(w ? w(o) : 0); } return lin(new THREE.DataTexture(a, n, n, THREE.RGBAFormat, THREE.HalfFloatType), 1); };
U.tH.value = slope(HN, N, CELL); U.tM.value = slope(HM, D.mid.n, 36000 / D.mid.n, o => midWood[o] / 255); U.tF.value = slope(HF, D.far.n, 90000 / D.far.n, o => HF[o] > 25 ? .85 : 0);
function pack() { const a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4), M = N / 2, Q = N / 4;
  const bi = (s, n, x, y) => { x = Math.min(n - 1.01, Math.max(0, x)); y = Math.min(n - 1.01, Math.max(0, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * n + i; return (s[o] * (1 - u) + s[o + 1] * u) * (1 - v) + (s[o + n] * (1 - u) + s[o + n + 1] * u) * v; };
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) { const k = o * 4; a[k] = reed[o]; a[k + 1] = sua[o]; a[k + 2] = road[o]; a[k + 3] = bund[o]; b[k] = kind[o]; b[k + 1] = hue[o]; b[k + 2] = wet[(j >> 1) * M + (i >> 1)] ? 128 + bi(dens, Q, i / 4 - .4, j / 4 - .4) / 2 : 0; b[k + 3] = bi(wood, M, i / 2 - .25, j / 2 - .25); }
  U.tA.value = lin(new THREE.DataTexture(a, N, N)); U.tB.value = lin(new THREE.DataTexture(b, N, N)); }
pack();
const bil = (H, n, x0, y0, c, x, y) => { const u = Math.min(n - 1.01, Math.max(0, (x - x0) / c - .5)), v = Math.min(n - 1.01, Math.max(0, (y - y0) / c - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * n + i; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + n] * (1 - a) + H[o + n + 1] * a) * b; };
const inNear = (x, y) => Math.max(Math.abs(x + 596), Math.abs(y + 796)) < 2200;
export const height = (x, y) => inNear(x, y) ? bil(HN, N, X0, Y0, CELL, x, y) : bil(HM, D.mid.n, ...D.mid_grid.slice(0, 3), x, y);
const cell = (a, x, y) => inNear(x, y) ? a[Math.floor((y - Y0) / CELL) * N + Math.floor((x - X0) / CELL)] : 0;
export const reedAt = (x, y) => (cell(reed, x, y) - 128) / 6, suaAt = (x, y) => (cell(sua, x, y) - 128) / 6, kindAt = (x, y) => cell(kind, x, y), bundAt = (x, y) => cell(bund, x, y) / 8, wetAt = (x, y) => inNear(x, y) ? wet[Math.floor((y - Y0) / CELL / 2) * N / 2 + Math.floor((x - X0) / CELL / 2)] > 0 : false, woodAt = (x, y) => inNear(x, y) ? wood[Math.floor((y - Y0) / CELL / 2) * N / 2 + Math.floor((x - X0) / CELL / 2)] : 0;
// 바닥이 땅에 가깝게(1.2m 안) 놓인 탐방로에서 떨어진 거리. 풀과 벼가 바닥을 뚫지 않게 한다. 3m 밖은 9
const near = new Map(), CK = (i, j) => i * 4096 + j; for (const p of BOARD) p.forEach(([x, y, z], k) => { if (!k || z - height(x, y) > 1.2) return; const s = [...p[k - 1], x, y], I = Math.floor(x / 4), J = Math.floor(y / 4); for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) { const c = CK(i, j); near.has(c) ? near.get(c).push(s) : near.set(c, [s]); } });
export const boardAt = (x, y) => { let d = 9; for (const [ax, ay, , bx, by] of near.get(CK(Math.floor(x / 4), Math.floor(y / 4))) ?? []) { const u = bx - ax, v = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x - ax - t * u, y - ay - t * v)); } return d > 3 ? 9 : d; };

// ── 카메라를 따라다니는 겹 격자: 가까울수록 촘촘하다. 꼭짓점의 높이는 셰이더가 텍스처에서 읽는다
const K = 64, S0 = 1.5, LV = 10;
function ring(hole) { const p = [], id = [], n = 2 * K + 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push(i - K, 0, j - K); const q = K / 2 - 1; for (let j = 0; j < 2 * K; j++) for (let i = 0; i < 2 * K; i++) { const x = i - K, z = j - K; if (hole && x >= -q && x < q && z >= -q && z < q) continue; const a = j * n + i, f = (i + j) & 1; f ? id.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) : id.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(id); return g; }
const GRID = `float gA; vec2 gridP(vec3 q, out float s){ s=instanceMatrix[0].x; vec2 c=instanceMatrix[3].xz, w=c+q.xz*s; vec2 e=abs(w-uEye.xz)/s; float a=smoothstep(${(K * .72).toFixed(1)},${(K * .93).toFixed(1)},max(e.x,e.y)); gA=a; w-=mod(q.xz,2.)*s*a; return w; }\n`;
export class Clip {
  constructor(scene, mat, max = LV) { this.max = max; this.m = [ring(false), ring(true)].map((g, i) => { const m = new THREE.InstancedMesh(g, mat, i ? max : 1); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; }); this.mx = new THREE.Matrix4(); }
  // from: 시작 단계(높이 오르면 촘촘한 단계를 건너뛴다)
  update(eye, from) { const set = (m, i, l) => { const s = S0 * 2 ** l, c = 2 * s; this.mx.makeScale(s, 1, s).setPosition(Math.floor(eye.x / c) * c, 0, Math.floor(eye.z / c) * c); m.setMatrixAt(i, this.mx); m.instanceMatrix.needsUpdate = true; }; set(this.m[0], 0, from); let k = 0; for (let l = from + 1; l < this.max; l++) set(this.m[1], k++, l); this.m[1].count = k; }
  set visible(v) { this.m.forEach(m => m.visible = v); } get visible() { return this.m[0].visible; }
}
const place = h => `{ float s; vec2 w=gridP(position,s); float lod=max(0.,log2(s/2.25)+gA); vUp=0.; ${h} }`;
// 인스턴스 행렬에는 격자의 자리와 간격이 들어 있으므로, 꼭짓점은 월드 좌표를 되돌려 넣는다
const back = 'transformed=vec3((wp.x-instanceMatrix[3].x)/s,wp.y,(wp.z-instanceMatrix[3].z)/s);';

// 숲: 크기와 자리가 고르지 않은 둥근 수관을 땅에 그린다(janggyeong-panjeon의 land.js에서 가져옴). xy: 수관 가운데에서 벗어난 쪽, z: 나무마다 다른 값
const CROWN = 'vec3 crown(vec2 p){ vec2 g=floor(p), f=p-g; float m=9.; vec3 o=vec3(0.); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 k=vec2(float(i),float(j)), r=vec2(h21(g+k),h21(g+k+57.3)), d=k+r-f; float q=dot(d,d)*(.75+.6*r.x); if(q<m){ m=q; o=vec3(d,fract(r.x*7.3+r.y*3.1)); } } return o; }\nvec4 crown3(vec3 p){ vec3 g=floor(p-.5), f=p-g; float m=99.; vec4 o=vec4(0.); for(int n=0;n<8;n++){ vec3 k=vec3(float(n&1),float((n>>1)&1),float(n>>2)); vec2 h=g.xz+k.xz+(g.y+k.y)*vec2(37.,17.); vec3 r=vec3(h21(h),h21(h+57.3),h21(h+23.9)), d=k+.18+.64*r-f; float q=dot(d,d)*(.75+.6*r.x); if(q<m){ m=q; o=vec4(d,fract(r.x*7.3+r.y*3.1)); } } return o; }\n';
export const LANDC = TN + CROWN + `
// 갯벌: 물기가 남은 곳은 하늘을 비추고, 마른 곳은 잿빛 갈색이다. 가까이에서는 게와 짱뚱어의 구멍이 보인다
vec3 mud(vec2 p,float h,float cd,out float wetK){ mat2 R=mat2(.8,.6,-.6,.8); float a=texture2D(uN,p*.0037).r, b=tn(R*p*.0193).g, c=tn(p*.083).b, fk=smoothstep(300.,1800.,cd); b=mix(b,.5,fk*.8); c=mix(c,.5,fk); float e=mix(.5,texture2D(uN,R*p*.57).r,smoothstep(140.,20.,cd)), f=mix(.5,texture2D(uN,p*2.3).g,smoothstep(22.,3.,cd));
  float up=h-uTide; wetK=smoothstep(1.5,.0,up+(b-.5)*1.5+(c-.5)*.8); wetK=max(wetK,smoothstep(.56,.68,b*.55+c*.45)*.85*smoothstep(2.6,.9,up)); vec3 dry=mix(vec3(.180,.146,.100),vec3(.128,.108,.080),a*.5+c*.5), wetc=mix(vec3(.066,.056,.042),vec3(.090,.075,.055),b); return mix(dry,wetc,wetK)*(.72+.30*e+.26*f); }
`;
export function makeLand(scene) {
  const m = std({ name: 'Land', roughness: .95 }, { vpars: GRID, pre: place(`vec3 wp=vec3(w.x,hgt(w,lod),w.y); ${back}`), pars: `${LANDC} uniform float uFly; float gR=.95; vec3 gN;`, at: {},
    albedo: `vec2 p=vW.xz; float cd=distance(vW,cameraPosition), nw=nearW(p); vec2 uv=nuv(p); float hh; if(under(p,hh)&&hh<uTide-cd*.0004) discard; tni(p);
      { vec2 gs=vec2(0.); if(nw>0.) gs=texture2D(tH,uv,uFly*1.5).gb*nw; if(nw<1.){ vec2 mu=vec2(p.x+18000.,24000.-p.y)/36000., q=abs(mu-.5); float w=smoothstep(.497,.47,max(q.x,q.y)); gs+=(1.-nw)*(w*texture2D(tM,mu).gb+(1.-w)*texture2D(tF,vec2(p.x+46000.,62000.-p.y)/90000.).gb); } gN=normalize(vec3(-gs.x,1.,-gs.y)); }
      mat2 R1=mat2(.8,.6,-.6,.8), R2=mat2(.35,.94,-.94,.35); float n0=texture2D(uN,p*.00071).r, n1=texture2D(uN,R1*p*.0061).g, n2=tn(R2*p*.041).b, n3=mix(.5,tn(R1*p*.31).r,smoothstep(500.,60.,cd)), n4=mix(.5,texture2D(uN,R2*p*1.9).g,smoothstep(40.,6.,cd));
      if(uFly>.5){ float k=smoothstep(500.,60.,cd); n3=.5+((n3-.5)+(tn(R2*p*.173).b-.5)*k+(tn(mat2(.96,.28,-.28,.96)*p*.093).g-.5)*k)*.55; }      // 낮게 날 때 되풀이되는 바둑판무늬를 깬다
      vec3 c; vec4 a=vec4(0.,0.,1.,1.), b=vec4(0.); if(nw>0.){ a=texture2D(tA,uv); b=texture2D(tB,uv); } float wd=b.a; if(nw<1.){ vec2 mu=vec2(p.x+18000.,24000.-p.y)/36000.; vec2 q=abs(mu-.5); float wm=max(max(q.x,q.y)<.49?texture2D(tM,mu).a:0.,smoothstep(16.,40.,hh+n1*16.)); wd=mix(wm,wd,nw); }
      bool wetL=nw>.5?b.b>.25:hh<1.75&&hh<1.75-smoothstep(1.,1.3,hh)*0.6;
      if(wetL){ float wk; c=mud(p,hh,cd,wk); gR=mix(.92,mix(.34,.60,smoothstep(150.,1500.,cd)),wk*wk); gN=normalize(gN*vec3(1.6,1.,1.6)+vec3(n2-.5,0.,n1-.5)*.05*(1.-wk)+vec3(n4-.5,0.,n3-.5)*.35*(1.-.75*wk));
        float su=(a.g*255.-128.)/6.; float s5=tn(R1*p*.0137).g; float sp=smoothstep(-2.5,2.,su+(n2-.5)*9.+(n3-.5)*5.+(s5-.62)*22.*smoothstep(26.,0.,su)); sp*=.62+.38*smoothstep(.30,.62,n2*.5+n3*.5); c=mix(c,mix(uSua,uSua*vec3(.75,1.7,.9)+vec3(.012,.012,.004),smoothstep(.45,.70,s5*.6+n2*.4))*(.55+.55*n2+.5*n3)*(1.+.35*(n1-.5)),sp*.94*nw); gR=mix(gR,.95,sp*nw); float rd=smoothstep(-1.,11.,(a.r*255.-128.)/6.+(n3-.5)*8.)*nw; c=mix(c,mix(vec3(.075,.062,.045),uRd*(.35+.6*n3),.6),rd*.85); gR=mix(gR,.9,rd);
        if(cd<60.&&sp*nw<.5){ // 가까이: 얕은 웅덩이와 물이 빠져나간 골, 젖은 윤기
          float k=smoothstep(60.,18.,cd)*smoothstep(2.6,1.6,hh-uTide); vec2 wp=p+(vec2(texture2D(uN,p*.11).r,texture2D(uN,p*.13+.4).g)-.5)*3.2; float q0=texture2D(uN,R1*wp*.071).g*.62+texture2D(uN,wp*.31).r*.38, pud=smoothstep(.470,.425,q0), rim=smoothstep(.52,.47,q0)*(1.-pud); float rv=abs(texture2D(uN,R2*wp*.043+.2).r-.5), ril=smoothstep(.030,.008,rv); float wet_=max(pud,ril*.9);
          c*=1.-k*(.32+.30*max(rim,ril)); c=mix(c,vec3(.034,.031,.026),wet_*k*.86); gR=mix(gR,mix(.40+.22*n4,.055,wet_),k); vec2 rp=(vec2(texture2D(uN,R1*p*.83).r,texture2D(uN,R2*p*.83).g)-.5)*.9+(vec2(texture2D(uN,p*3.1).b,texture2D(uN,R1*p*3.1).r)-.5)*.55; if(uFly>.5){ mat2 R3=mat2(.96,.28,-.28,.96); rp=((vec2(tn(R1*p*.29).r,tn(R2*p*.23).g)-.5)*.55+(vec2(tn(R3*p*.61).b,tn(R2*p*.73).r)-.5)*.55+(vec2(tn(R1*p*2.3).g,tn(R3*p*2.7).b)-.5)*.4*smoothstep(30.,8.,cd))*mix(1.,.55,smoothstep(12.,60.,cd)); } gN=normalize(gN+vec3(rp.x,0.,rp.y)*k*(1.-wet_)*.75); if(wet_>.01) gN=normalize(mix(gN,vec3((n4-.5)*.02,1.,(n3-.5)*.02),wet_*k)); }
        if(cd<16.){ // 구멍과 그 둘레의 흙 둔덕, 물결 자국
          float k=smoothstep(16.,5.,cd); vec2 q=p*3.1, i=floor(q), f=fract(q)-.5; float r=h21(i); vec2 o=(vec2(h21(i+7.1),h21(i+3.7))-.5)*.6; float d=length((f-o)*vec2(1.,1.+.5*r)), R=.035+.075*r*r; float on=step(.60,h21(i+1.9)); c*=1.-on*k*.90*smoothstep(R,R*.55,d); c*=1.+on*k*.20*smoothstep(R*2.6,R*1.2,d)*smoothstep(R*.9,R*1.3,d); vec2 dr=normalize(f-o+1e-4); gN=normalize(gN+vec3(dr.x,0.,dr.y)*on*k*.55*smoothstep(R*2.4,R*1.3,d)*smoothstep(R*.8,R*1.2,d)); } }
      else { // 들: 논, 풀밭, 길
        c=uGrs*(.62+.40*n1+.36*n2+.30*n3)*(.85+.3*n4); float kd=b.r*255.; if(kd>240.&&kd<250.&&nw>.5){ c=vec3(.020,.030,.026); gR=.07; gN=normalize(vec3((n3-.5)*.05,1.,(n4-.5)*.05)); }
        else if(kd>30.&&nw>.5&&a.a*255./8.>.3){ float ri=clamp((kd-40.)/180.,0.,1.), hu=b.g; vec3 pc=mix(uPb,uPa,clamp(ri*1.5-.35+(hu-.5)*.9,0.,1.)); pc=mix(pc,uPb*vec3(.78,.98,.74),step(.86,hu)); pc*=(.80+.34*fract(hu*7.31))*(.86+.28*n2)*(.82+.36*n3)*(.8+.4*n4);
            c=mix(uGrs*(.8+.4*n2),pc,smoothstep(.5,1.7,a.a*255./8.+(n2-.5)*.9)); }
        else if(nw<=.5){ float fl=smoothstep(14.,6.,hh); vec2 q=p+(vec2(n1,n2)-.5)*60.; float t=texture2D(uN,R1*p*.0023).r; c=mix(c,mix(uPa,uPb,smoothstep(.35,.62,t*.6+n1*.4))*(.8+.4*n2),fl*.85); }
        float r=(a.b*255.-40.)/8.; if(nw>.5){ float rr=smoothstep(.45,-.35,r+(n3-.5)*.5); c=mix(c,vec3(.27,.255,.235)*(.78+.3*n3+.14*n2),rr*.9); }
        // 숲: 나무를 세우지 않는 먼 곳에서도 덩어리진 나무갓으로 보이게 한다
        float g=clamp(wd*1.25,0.,1.); g=smoothstep(.25,.7,g+(n2-.5)*.4); if(g>0.){ vec2 cp=R1*(p+(texture2D(uN,p*.021).rg-.5)*7.)/6.2; vec3 t, tl; float dd; if(uEye.y<40.&&uMir<.5){ vec4 s=crown3(vec3(cp.x,hh/5.2,cp.y)); t=s.xyw; tl=vec3(-s.x,-s.y,-s.z); dd=dot(s.xyz,s.xyz); float tw=texture2D(uN,vec2(cp.x+cp.y,hh*.19+cp.y*.4)*.55).r*.6+texture2D(uN,vec2(cp.x-cp.y,hh*.19)*1.7).g*.4; dd+=(.5-tw)*1.5; tl*=.75; } else { t=crown(cp); tl=vec3(-t.x,0.,-t.y); dd=dot(t.xy,t.xy); } tl.xz=tl.xz*R1; float k=smoothstep(4200.,1500.,cd), gv=n0*.55+texture2D(uN,R2*p*.0047).g*.45, u=clamp(gv+(t.z-.5)*.62,0.,1.);
            vec3 w=uWood*(.80+.55*fract(t.z*5.7)), lf=uFall<-.5?vec3(.088,.070,.054)*(.8+.5*fract(t.z*9.1)):mix(uWood*vec3(1.75,1.55,1.15),mix(vec3(.135,.082,.022),vec3(.120,.040,.018),step(.62,fract(t.z*13.3))),uFall*.85); float br=mix(smoothstep(.40,.62,gv),smoothstep(.52,.60,u),k); w=mix(w,lf,br*(uFall<-.5?.85:uFall>.5?.42:.6)); if(uEye.y<40.&&uMir<.5) w*=1.-.30*smoothstep(1050.,850.,cd)*smoothstep(80.,140.,cd); w*=mix(.80,max(.22,1.25-1.05*dd)*(.62+.76*texture2D(uN,p.yx*.13).r),k); c=mix(c,w,g*.97); gN=normalize(gN+tl*1.5*k*g); } }
      diffuseColor.rgb=c;`,
    n: 'wn=gN;', rough: 'roughnessFactor=gR;', occ: '{ float wk=smoothstep(.85,.45,gR); reflectedLight.directSpecular*=mix(.08,.55,wk); reflectedLight.indirectSpecular*=uMir>.5?0.:mix(.18,.85,wk); }' });
  return new Clip(scene, m);
}

// ── 갈대밭의 윗면: 멀리서는 두께가 있는 갈대 덩어리로 보인다. 가장자리에서는 시선을 따라가 옆면을 찾는다
// 멀리서 본 갈대밭의 색: 이삭의 얼룩, 바람에 누운 결, 포기 사이의 그늘, 지나가는 바람
export const REEDC = TN + `vec3 reedCol(vec2 p,float cd,float g){ mat2 R1=mat2(.8,.6,-.6,.8), R2=mat2(.35,.94,-.94,.35), W=mat2(.93,-.37,.37,.93); tni(p); float d=clamp(texture2D(tB,nuv(p)).b*2.-1.,0.,1.); vec2 so=normalize(uSun.xz+1e-4)*4.;
  float a=texture2D(uN,R2*p*.0027).r, b=tn(R1*p*.0173).g, b2=tn(R1*(p+so)*.0173).g, c=tn(W*p*vec2(.045,.150)).b, f=mix(.5,tn(R1*p*.41).r,smoothstep(1100.,200.,cd));
  float mott=clamp((a-.5)*1.3+(b-.5)*1.5+(c-.5)*1.1+.5,0.,1.); vec3 lf=mix(uRd*vec3(.62,.80,.62),uRd*vec3(1.30,1.12,.90),mott), pc=mix(uRt*vec3(.86,.78,.74),uRt*vec3(1.16,1.12,1.10),c); float pl=clamp(uPlume*((mott-.30)*1.5+(f-.5)*1.4+.18*d),0.,.92); vec3 k=mix(lf,pc,pl);
  k*=(.44+.62*f+.55*c)*(1.-.42*smoothstep(.42,.24,b*.55+c*.45)); k*=1.+clamp((b-b2)*3.6,-.30,.34)*(1.-uNight); return k*(.78+.55*smoothstep(.36,.68,g)); }
`;
export function makeCanopy(scene) {
  const m = std({ name: 'Canopy', roughness: .9 }, { vpars: 'uniform float uFly;' + GRID, pre: place(`vec2 uv=nuv(w); float r=textureLod(tA,uv,min(lod+1.6,9.)).r; float dq=distance(w,uEye.xz); float lift=reedH(w)*mix(.52,.92,smoothstep(38.,120.,dq+max(0.,uEye.y-12.)*(3.-2.*uFly))); vUp=lift; vec3 wp=vec3(w.x,hgt(w,lod)+lift,w.y); ${back} if(r<.03||nearW(w)<.9) transformed=vec3(intBitsToFloat(-1));`), pars: REEDC + `uniform float uFly; float sideK; vec3 cN;
      // 가장자리로 갈수록 성기고 낮아지는 갈대밭의 높이(0~1). 포기 크기의 얼룩으로 가장자리를 파먹는다
      float bed(vec2 p,float fine){ float s=reedS(p); if(s<-.5) return 0.; if(s>17.) return 1.; float n=texture2D(uN,p*.043).r, q=texture2D(uN,p.yx*.17+.3).g; s-=6.*clamp((n-.36)*2.8,0.,1.)+3.5*clamp((q-.36)*2.8,0.,1.)*fine; return s<=0.?0.:.26+.74*smoothstep(0.,8.5,s); }`,
    albedo: `vec3 V=vW-cameraPosition; float cd=length(V); V/=cd; vec2 p=vW.xz; float l=length(V.xz), tm=vUp/max(-V.y,.004), s0=reedS(p); sideK=1.; if(s0+min(tm,60.)*l<0.) discard; float fine=smoothstep(1800.,500.,cd);
      if(s0<17.){ if(s0<0.&&(V.y>-.004||cd<90.&&uEye.y<25.)) discard; float h=bed(p,fine), t=0., t0=0., hh=1.; bool hit=h>.93; for(int i=1;i<=7;i++){ if(hit) break; t0=t; t=min(tm,60.)*float(i)/7.; hh=1.-t/tm; h=bed(p+V.xz*t,fine); if(h>hh&&h>0.) hit=true; } if(!hit) discard; if(t>0.){ float tc=(t+t0)*.5; if(bed(p+V.xz*tc,fine)>1.-tc/tm) t=tc; } p+=V.xz*t; sideK=clamp(1.-t/tm,0.,1.); if(vW.y+V.y*t<uTide&&hgt(p,0.)<uTide) discard; }
      float g=gust(p); vec3 c=reedCol(p,cd,g); c=mix(c*mix(.50,.86,sideK)+uRd*.10,c,smoothstep(.80,1.,sideK)); c*=mix(.20,1.,smoothstep(25.,120.,cd+max(0.,uEye.y-12.)*3.));
      vec2 b0=vec2(tn(mat2(.8,.6,-.6,.8)*p*.103).r,tn(p*.131).g)-.5; if(uFly>.5&&cd<340.){ float k=smoothstep(340.,110.,cd), q=tn(mat2(.35,.94,-.94,.35)*p*.31).g*.42+tn(p*vec2(.71,1.13)).r*.58, q2=texture2D(uN,mat2(.8,.6,-.6,.8)*p*2.3).b, pk=smoothstep(.44,.74,q+(q2-.5)*.55); c*=mix(1.,mix(.24,1.12,pk)*(.60+.62*q2),k); b0+=(vec2(q2,q)-.5)*1.3*k; }
      cN=normalize(vec3(b0.x-(g-.5)*1.1,1.,b0.y)+vec3(-V.x,0.,-V.z)*.35*(1.-sideK)); diffuseColor.rgb=c;`,
    n: 'wn=cN;', occ: 'reflectedLight.directSpecular*=.12; reflectedLight.indirectSpecular*=.25; reflectedLight.indirectDiffuse*=.80+.20*sideK; { float th=pow(max(dot(normalize(vW-cameraPosition),uSun),0.),6.); reflectedLight.directDiffuse+=diffuseColor.rgb*uSunC*th*.22*sideK; }' });
  return new Clip(scene, m, 8);
}

// 불빛 지도(4.5m 격자). L: [x, y, 반경, 세기]
export function lightMap(L) { const M = N / 2, c = CELL * 2, f = new Float32Array(M * M); for (const [x, y, r, k] of L) { const i0 = Math.max(0, Math.floor((x - 2.5 * r - X0) / c)), i1 = Math.min(M - 1, Math.ceil((x + 2.5 * r - X0) / c)), j0 = Math.max(0, Math.floor((y - 2.5 * r - Y0) / c)), j1 = Math.min(M - 1, Math.ceil((y + 2.5 * r - Y0) / c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = ((X0 + (i + .5) * c - x) ** 2 + (Y0 + (j + .5) * c - y) ** 2) / (r * r); f[j * M + i] += k * Math.exp(-d * 1.4); } } const a = new Uint8Array(M * M); for (let i = 0; i < a.length; i++) a[i] = Math.min(255, f[i] * 200); U.tL.value = lin(new THREE.DataTexture(a, M, M, THREE.RedFormat), 1); }
