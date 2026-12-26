import * as THREE from 'three';
import { TAU } from './lathe.js';
// 상감 무늬. 붓놀림(양끝의 굵기가 다른 짧은 선)을 작은 칸마다 묶어 두고, 화소마다 그 칸의 붓놀림까지의 거리를 셰이더가 직접 잰다. 그래서 아무리 다가가도 흐려지지 않는다
// 멀리서 볼 때는 같은 계산을 미리 한 번 그려 둔 그림(밉맵)을 읽어 깜박임을 막는다
const LW = 2048, SW = 512, REACH = .06, CREACH = .03, GX = 1024, GY = 660, CX = 512, CY = 330; // 칸의 수와, 칸마다 둘레로 더 살피는 거리(cm)
const dataTex = (a, w, h, f, t, i) => { const x = new THREE.DataTexture(a, w, h, f, t); if (i) x.internalFormat = i; x.needsUpdate = true; return x; };
const fit = (a, w, per, T) => { const h = Math.max(1, Math.ceil(a.length / per / w)), b = new T(w * h * per); b.set(a); return [b, h]; };

// 칸 나누기. seg(i): [각0, s0, 각1-각0, s1-s0, 굵기]. radius(s): 그 높이의 반지름
function bins(n, seg, radius, S, NX, NY, reach) {
  const cw = TAU / NX, ch = S / NY, count = new Uint32Array(NX * NY + 1), each = f => {
    for (let i = 0; i < n; i++) { const [t0, s0, dt, ds, w] = seg(i), m = w + reach, y0 = Math.max(0, Math.floor((Math.min(s0, s0 + ds) - m) / ch)), y1 = Math.min(NY - 1, Math.floor((Math.max(s0, s0 + ds) + m) / ch));
      for (let y = y0; y <= y1; y++) { const r = Math.max(.4, radius((y + .5) * ch)), mt = m / r, x0 = Math.floor((Math.min(t0, t0 + dt) - mt) / cw), x1 = Math.floor((Math.max(t0, t0 + dt) + mt) / cw), hd = Math.hypot(cw * r, ch) * .5 + m, vx = dt * r, l = vx * vx + ds * ds || 1e-9;
        for (let x = x0; x <= x1; x++) { const px = ((x + .5) * cw - t0) * r, py = (y + .5) * ch - s0, h = Math.max(0, Math.min(1, (px * vx + py * ds) / l)); if (Math.hypot(px - vx * h, py - ds * h) <= hd) f(((x % NX) + NX) % NX + y * NX, i); } } } };
  each(c => count[c]++); const cell = new Uint32Array(NX * NY); let o = 0, most = 0; for (let c = 0; c < NX * NY; c++) { const k = Math.min(255, count[c]); most = Math.max(most, count[c]); cell[c] = o << 8 | k; o += k; count[c] = 0; }
  const list = new Uint32Array(o || 1); each((c, i) => { if (count[c] < 255) list[(cell[c] >>> 8) + count[c]++] = i; });
  const [L, h] = fit(list, LW, 1, Uint32Array); return { most, total: o, cell: dataTex(cell, NX, NY, THREE.RedIntegerFormat, THREE.UnsignedIntType, 'R32UI'), list: dataTex(L, LW, h, THREE.RedIntegerFormat, THREE.UnsignedIntType, 'R32UI') };
}
// 읽은 자료에서 병에 감긴 무늬(flat이 0)나 펼친 무늬(flat이 가로를 재는 반지름)를 만든다
export function makeInlay({ A }, P, flat = 0) {
  const pos = A('pos'), rad = A('rad'), col = A('col'), mot = A('mot'), M = A('motif'), n = col.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), R = s => flat || P.r(s);
  for (let i = 0; i < n; i++) {
    const m = mot[i] * 4, x0 = pos[i * 4] * .002, s0 = pos[i * 4 + 1] * .002, x1 = pos[i * 4 + 2] * .002, s1 = pos[i * 4 + 3] * .002, band = M[m + 2], at = (x, s) => M[m] + x / (flat && !band ? flat : P.r(s)), t0 = at(x0, s0);
    a.set([t0, s0, at(x1, s1) - t0, s1 - s0], i * 4); b.set([rad[i * 2] * .001, rad[i * 2 + 1] * .001, col[i], M[m + 1]], i * 4);
  }
  const g = bins(n, i => [a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3], Math.max(b[i * 4], b[i * 4 + 1])], R, P.S, GX, GY, REACH), [fa, h] = fit(a, SW, 4, Float32Array), [fb] = fit(b, SW, 4, Float32Array);
  return { uCell: { value: g.cell }, uList: { value: g.list }, uStA: { value: dataTex(fa, SW, h, THREE.RGBAFormat, THREE.FloatType) }, uStB: { value: dataTex(fb, SW, h, THREE.RGBAFormat, THREE.FloatType) }, uFlat: { value: flat }, uBake: { value: null }, uPick: { value: -1 }, info: g };
}
// 유약의 잔금도 같은 방법으로
export function makeCracks({ A }, P) {
  const c = A('crack'), w = A('crackw'), n = w.length / 2, a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const t0 = c[i * 4] / 65535 * TAU, s0 = c[i * 4 + 1] / 65535 * P.S; let d = c[i * 4 + 2] / 65535 * TAU - t0; d -= TAU * Math.round(d / TAU); a.set([t0, s0, d, c[i * 4 + 3] / 65535 * P.S - s0], i * 4); b.set([w[i * 2] * .00005, w[i * 2 + 1] / 255, 0, 0], i * 4); }
  const g = bins(n, i => [a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3], b[i * 4]], s => P.r(s), P.S, CX, CY, CREACH), [fa, h] = fit(a, SW, 4, Float32Array), [fb] = fit(b, SW, 4, Float32Array);
  return { uCCell: { value: g.cell }, uCList: { value: g.list }, uCA: { value: dataTex(fa, SW, h, THREE.RGBAFormat, THREE.FloatType) }, uCB: { value: dataTex(fb, SW, h, THREE.RGBAFormat, THREE.FloatType) } };
}
const f = v => v.toFixed(5);
// 윤곽과 잔금. 무늬가 없는 도자기는 이것만 쓴다
export const potGLSL = P => /* glsl */`
#define TAU 6.28318531
#define SLEN ${f(P.S)}
uniform highp usampler2D uCCell, uCList; uniform highp sampler2D uCA, uCB, uProf; uniform float uFlat;
float radiusAt(float s){ return uFlat>0.?uFlat:max(.3,texture2D(uProf,vec2(s/SLEN*(1023./1024.)+.5/1024.,.5)).r); }
// 잔금: [금까지의 거리 - 굵기, 물든 정도]
vec2 crackField(vec2 ts){ vec2 m=vec2(${f(CREACH)},0.); if(ts.y<0.||ts.y>SLEN) return m; float r=radiusAt(ts.y); ivec2 c=ivec2(int(fract(ts.x/TAU)*${CX}.),clamp(int(ts.y/SLEN*${CY}.),0,${CY - 1})); uint e=texelFetch(uCCell,c,0).r; int o=int(e>>8u), n=int(e&255u);
  for(int i=0;i<n;i++){ int j=o+i, k=int(texelFetch(uCList,ivec2(j&2047,j>>11),0).r); ivec2 q=ivec2(k&511,k>>9); vec4 a=texelFetch(uCA,q,0), b=texelFetch(uCB,q,0); float dx=ts.x-a.x; dx-=TAU*floor(dx/TAU+.5); vec2 p=vec2(dx*r,ts.y-a.y), v=vec2(a.z*r,a.w); float d=length(p-v*clamp(dot(p,v)/max(dot(v,v),1e-9),0.,1.))-b.x; if(d<m.x) m=vec2(d,b.y); } return m; }
`;
// ts = [각, s(cm)]. dW, dB: 흰 흙과 검은 흙까지의 거리(안쪽이 음수), gW, gB: 멀어지는 쪽, pick: 고른 갈래까지의 거리
export const inlayGLSL = P => potGLSL(P) + /* glsl */`
uniform highp usampler2D uCell, uList; uniform highp sampler2D uStA, uStB; uniform sampler2D uBake; uniform float uPick;
void inlayField(vec2 ts,out float dW,out float dB,out vec2 gW,out vec2 gB,out float pick){
  dW=dB=pick=${f(REACH)}; gW=gB=vec2(0.); if(ts.y<0.||ts.y>SLEN) return; float r=radiusAt(ts.y); ivec2 c=ivec2(int(fract(ts.x/TAU)*${GX}.),clamp(int(ts.y/SLEN*${GY}.),0,${GY - 1})); uint e=texelFetch(uCell,c,0).r; int o=int(e>>8u), n=int(e&255u);
  for(int i=0;i<n;i++){ int j=o+i, k=int(texelFetch(uList,ivec2(j&2047,j>>11),0).r); ivec2 q=ivec2(k&511,k>>9); vec4 a=texelFetch(uStA,q,0), b=texelFetch(uStB,q,0);
    float dx=ts.x-a.x; dx-=TAU*floor(dx/TAU+.5); vec2 p=vec2(dx*r,ts.y-a.y), v=vec2(a.z*r,a.w); float h=clamp(dot(p,v)/max(dot(v,v),1e-9),0.,1.); vec2 w=p-v*h; float l=length(w), d=l-mix(b.x,b.y,h);
    if(b.z<.5){ if(d<dW){ dW=d; gW=w/max(l,1e-6); } } else if(d<dB){ dB=d; gB=w/max(l,1e-6); } if(abs(b.w-uPick)<.5) pick=min(pick,d); } }
`;
// 멀리서 볼 때 읽는 그림. R 흰 흙, G 검은 흙, B 고른 갈래, A 잔금(물든 정도가 짙을수록 큼)
export function makeBake(renderer, P, U, width, cracks = true) {
  const h = Math.round(width * P.S / (TAU * 12.25) / 4) * 4, rt = new THREE.WebGLRenderTarget(width, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.RepeatWrapping, anisotropy: 4 }), scene = new THREE.Scene(), cam = new THREE.Camera();
  const m = new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 vU; ${inlayGLSL(P)}
void main(){ vec4 s=vec4(0.); vec2 px=vec2(TAU/${f(width)},SLEN/${f(h)}); float w=px.y; for(int i=0;i<4;i++){ vec2 o=(vec2(i&1,i>>1)-.5)*.5, ts=vec2(vU.x*TAU,(1.-vU.y)*SLEN)+o*px, g,g2; float a,b,k; inlayField(ts,a,b,g,g2,k); ${cracks ? 'vec2 c=crackField(ts);' : 'vec2 c=vec2(1.,0.);'} s+=vec4(clamp(.5-a/w,0.,1.),clamp(.5-b/w,0.,1.),clamp(.5-k/w,0.,1.),clamp(.5-c.x/w,0.,1.)*(.45+.55*c.y)); } gl_FragColor=s*.25; }` });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); U.uBake.value = null;
  const draw = () => { const to = renderer.getRenderTarget(), tone = renderer.toneMapping; U.uBake.value = null; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(to); renderer.toneMapping = tone; U.uBake.value = rt.texture; }; draw(); return draw;
}
