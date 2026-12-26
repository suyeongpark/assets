import * as THREE from 'three';
import { rng, noiseTex } from '../../../../shared/noise.js';
// 한지의 결과 먹, 그리고 글자를 그리는 셰이더 조각
// 결: 닥 섬유를 한 올씩 그린 이음매 없는 무늬. R 밝기, G 높이, B 굵은 섬유
export function fiberTex(S = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), r = rng(1446);
  const draw = (n, seed, w0, w1, l0, l1, al) => {
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#808080'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = r() * S, y = r() * S, a = r() * 6.283, l = l0 + r() * r() * (l1 - l0), b = (r() - .5) * 1.6, v = r() < .55 ? 255 : 0; g.strokeStyle = `rgba(${v},${v},${v},${(al * (.25 + r() * .75)).toFixed(3)})`; g.lineWidth = w0 + r() * r() * (w1 - w0);
      const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l, mx = (x + x1) / 2 - Math.sin(a) * b * l * .4, my = (y + y1) / 2 + Math.cos(a) * b * l * .4;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (Math.max(x, x1, mx) + ox < -4 || Math.min(x, x1, mx) + ox > S + 4 || Math.max(y, y1, my) + oy < -4 || Math.min(y, y1, my) + oy > S + 4) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(mx + ox, my + oy, x1 + ox, y1 + oy); g.stroke(); }
    } return g.getImageData(0, 0, S, S).data;
  };
  const o = new Uint8Array(S * S * 4), A = draw(5200, 1, .7, 2.2, 30, 260, .3), B = draw(4200, 2, .8, 3, 40, 320, .42), C = draw(150, 3, 1.4, 3.4, 60, 300, .8);
  for (let i = 0; i < S * S; i++) { o[i * 4] = A[i * 4]; o[i * 4 + 1] = B[i * 4]; o[i * 4 + 2] = C[i * 4]; o[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(o, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export function paperUniforms(P) {
  const { D, A } = P, atlas = new THREE.DataTexture(A('atlas'), D.cols * D.G, A('atlas').length / (D.cols * D.G), THREE.RedFormat); Object.assign(atlas, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  const cells = new THREE.DataTexture(A('cells'), 8, 13 * 66, THREE.RGBAIntegerFormat, THREE.UnsignedShortType); Object.assign(cells, { internalFormat: 'RGBA16UI', needsUpdate: true });
  const u16 = (n, w, F, I) => { const a = A(n), t = new THREE.DataTexture(a, w, a.length / w / (F === THREE.RGBAIntegerFormat ? 4 : 1), F, THREE.UnsignedShortType); return Object.assign(t, { internalFormat: I, needsUpdate: true }); };                      // 언해본: 글자마다의 자리와, 자리마다 걸치는 글자
  return { uERec: { value: u16('eonRec', 512, THREE.RGBAIntegerFormat, 'RGBA16UI') }, uEGrid: { value: u16('eonGrid', 56, THREE.RedIntegerFormat, 'R16UI') }, uAtlas: { value: atlas }, uCells: { value: cells }, uFib: { value: fiberTex() }, uNz: { value: noiseTex }, uRows: { value: atlas.image.height / D.G } };
}
// 길이는 cm. dx, dy는 이웃 화소까지의 거리
export const GLYPH = (D) => `
uniform sampler2D uAtlas, uFib, uNz; uniform float uRows;
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
// 글자 하나의 획 거리. g: 글자 네모 안의 자리, 돌려주는 값은 네모 크기를 1로 본 거리(안쪽이 +)
float glyphD(int id, vec2 g, vec2 dx, vec2 dy){
  vec2 u=(g-(${D.lo}))/${(D.hi - D.lo).toFixed(3)}; if(id==0||any(lessThan(u,vec2(.006)))||any(greaterThan(u,vec2(.994)))) return -.06;
  vec2 k=1./vec2(${D.cols}.,uRows)/${(D.hi - D.lo).toFixed(3)}, m=vec2(8.)/vec2(textureSize(uAtlas,0)); return (textureGrad(uAtlas,(vec2(id%${D.cols},id/${D.cols})+u)/vec2(${D.cols}.,uRows),clamp(dx*k,-m,m),clamp(dy*k,-m,m)).r-.5)*${(2 * D.spread).toFixed(3)};
}
float cover(float d, float w){ return smoothstep(-w,w,d); }                 // 거리와 화소 크기로 덮인 정도
`;
// 종이 빛깔(diffuse)과 높이. p: cm, id: 장마다 다른 수
export const PAPER = `
// 결의 높이. 두 크기를 돌려 겹쳐 되풀이가 보이지 않게 한다
float fibH(vec2 p){ vec2 q=mat2(.8,.6,-.6,.8)*p; return (texture2D(uFib,p/6.1).g-.5)*.62+(texture2D(uFib,q/2.37+.37).g-.5)*.38; }
vec3 hanji(vec2 p, float id, float edge, out float h){
  vec2 o=h22(vec2(id,id*1.7+3.))*31.; vec4 n=texture2D(uNz,(p+o)/47.), m=texture2D(uNz,(p.yx-o)/13.); vec2 q=mat2(.8,.6,-.6,.8)*(p+o);
  vec4 a=texture2D(uFib,(p+o)/6.1), b=texture2D(uFib,q/2.37+.37); float f=(a.r-.5)*.62+(b.r-.5)*.4;
  float laid=sin((p.y+n.r*.5)*6.2832/.145+sin(p.x*.7+o.x)*.8), wL=1.-smoothstep(.02,.06,fwidth(p.y));                 // 발의 자국
  h=(a.g-.5)*.62+(b.g-.5)*.38+laid*.05*wL+(a.b-.5)*.5;
  vec3 c=mix(vec3(.70,.565,.345),vec3(.80,.69,.475),clamp(n.r*1.5-.25+m.g*.3,0.,1.)); c*=1.+f*.42+laid*.018*wL; c=mix(c,c*vec3(.72,.60,.42),smoothstep(.56,.75,a.b)*.55);
  c*=.93+.14*h11(id*7.3+1.); float fox=smoothstep(.73,.85,texture2D(uNz,(p+o*1.7)/19.).b)*smoothstep(.45,.7,m.r); c*=mix(vec3(1.),vec3(.86,.72,.54),fox*FOX);
  float dirt=exp(-max(edge+(m.b-.5)*.9,0.)/.55); c*=mix(vec3(1.),vec3(.60,.46,.31),dirt*.62); return c;
}
`;
