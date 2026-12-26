import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Skins } from './skin.js';
import { HEAD, EARTH, SUN, loadEarth, ringProfile } from './ball.js';
import { BODIES, sizeOf, spread, moonDist, SCALE, POWER } from './bodies.js';
import { AU, toDay, tt, placeOf, frame, orbitOf, onOrbit, MOONS } from './astro.js';
// 개발용: 셰이더로 만든 겉모습을 위도와 경도로 편 그림으로 굽는다. 빌드한 화면에는 들어가지 않는다. bake.html을 개발 서버로 열어 쓴다
//   이름.jpg: 빛깔, 이름_n.jpg: 접선 공간의 법선, 고리_ring.png: 고리, system.json: 정한 날의 자리와 자세(보기 좋게의 배치, 지구 반지름 = 1)
const renderer = new THREE.WebGLRenderer(), skins = new Skins(renderer), U = {}, quad = new FullScreenQuad(); await Promise.all([skins.load(), loadEarth(U)]);
const one = { value: null }, body = (own, src) => new THREE.ShaderMaterial({ depthTest: false, uniforms: { uT: { value: 0 }, uCol: one, uNor: { value: null }, uCloud: { value: 1 }, uDrift: { value: 0 }, ...own }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: HEAD + src + `varying vec2 vU; vec3 at0(){ float lo=(vU.x-.5)*2.*PI, la=(vU.y-.5)*PI; return vec3(cos(la)*cos(lo),cos(la)*sin(lo),sin(la)); } vec3 enc(vec3 c){ c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }` + own.main });
const cut = (s, a, b) => s.slice(s.indexOf(a) + a.length, s.indexOf(b)), top = s => s.slice(0, s.indexOf('void main'));
const M = {
  color: body({ main: 'void main(){ vec3 a=textureCube(uCol,at0()).rgb; a*=a; a/=1.+.45*a*a; gl_FragColor=vec4(enc(a),1.); }' }, 'uniform samplerCube uCol; '),
  normal: body({ main: 'void main(){ vec3 p=at0(), n=normalize(p+(textureCube(uNor,p).xyz-.502)/.75), e=normalize(vec3(-p.y,p.x,1e-6)), nn=cross(p,e); gl_FragColor=vec4(vec3(dot(n,e),dot(n,nn),dot(n,p))*.5+.5,1.); }' }, 'uniform samplerCube uNor; '),
  earth: body({ ...Object.fromEntries(['uLand', 'uTint', 'uRelief'].map(k => [k, U[k]])), main: `void main(){ vec3 p=at0(); float fp=.0031; ${cut(EARTH, 'if(cov>0.){ ', 'vec3 n=normalize(N-')} float cl=cloud(p,fp,0.); vec3 base=mix(sea,vec3(.62,.68,.73),si*.85), c=mix(base,a*(1.-(sx*.5+sy)*2.2*land),land); gl_FragColor=vec4(enc(mix(c,vec3(.95),cl*.92)),1.); }` }, top(EARTH)),
  sun: body({ main: `void main(){ vec3 p=at0(), col; float fp=.0031, b=0.; ${cut(SUN, 'if(cov>0.){ ', 'float ld=')} col=heat(clamp(v+.02,0.,1.)); gl_FragColor=vec4(enc(col*.95),1.); }` }, top(SUN))
};
const out = {}, shot = async (name, mat, w, q) => { const t = new THREE.WebGLRenderTarget(w, w / 2), d = new Uint8Array(w * w * 2), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = w / 2; quad.material = mat; renderer.setRenderTarget(t); quad.render(renderer); renderer.readRenderTargetPixels(t, 0, 0, w, w / 2, d); renderer.setRenderTarget(null); t.dispose(); const im = x.createImageData(w, w / 2); for (let y = 0; y < w / 2; y++) im.data.set(d.subarray(y * w * 4, (y + 1) * w * 4), (w / 2 - 1 - y) * w * 4); x.putImageData(im, 0, 0); out[name + '.jpg'] = c.toDataURL('image/jpeg', q); document.getElementById('out').append(c); };
const BIG = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'moon', 'io', 'europa', 'ganymede', 'callisto'];
for (const b of BODIES) {
  const w = b.kind === 'earth' || b.kind === 'sun' || BIG.includes(b.n) ? 2048 : 1024; if (b.kind === 'sun') { await shot(b.n, M.sun, 2048, .82); continue; }
  const s = skins.bake(b, w === 2048 ? 1024 : 512), m = b.kind === 'earth' ? M.earth : M.color; m.uniforms.uCol = { value: s.color }; await shot(b.n, m, w, b.kind === 'earth' ? .86 : .82);
  if (s.normal) { M.normal.uniforms.uNor.value = s.normal; await shot(b.n + '_n', M.normal, w === 2048 ? 2048 : 512, .80); } s.free(); await new Promise(requestAnimationFrame);
}
for (const n of ['saturn', 'uranus']) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1024; c.height = 4; const im = x.createImageData(1024, 4), d = ringProfile(n, 4096); for (let i = 0; i < 1024; i++) { let s = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) s[j] += d[(i * 4 + k) * 4 + j] / 4; for (let j = 0; j < 3; j++) s[j] = 255 * (Math.min(1, s[j] / 255 * .62)) ** (1 / 2.2); for (let y = 0; y < 4; y++) im.data.set(s, (y * 1024 + i) * 4); } x.putImageData(im, 0, 0); out[n + '_ring.png'] = c.toDataURL('image/png'); }
// 자리: 단위는 지구 반지름. 황도 좌표(z가 북쪽)
{ const date = '2031-03-15T03:00Z', day = toDay(Date.parse(date)), RE = 6371, put = {}, r3 = v => v.map(x => +x.toFixed(4)), list = BODIES.map(b => { const p = b.n === 'sun' ? [0, 0, 0] : placeOf(b.n, day), r = Math.hypot(...p), f = r ? (b.parent ? moonDist(b, r, 0) : spread(r, 0)) / r / RE : 0, w = p.map((v, k) => v * f + (b.parent ? put[b.parent.n][k] : 0)); put[b.n] = w;
    let ring = null; if (b.n !== 'sun') { const o = b.parent ? null : orbitOf(b.n, day), F = b.parent && frame(b.n, tt(day)), rr = MOONS[b.n]?.[1], N = b.parent ? 128 : 256; ring = Array.from({ length: N }, (_, i) => { const t = i / N * Math.PI * 2, q = o ? onOrbit(o, t) : b.n === 'moon' ? placeOf('moon', day + i / N * 27.32166) : F[0].map((v, k) => (v * Math.cos(t) + F[1][k] * Math.sin(t)) * rr), l = Math.hypot(...q); return r3(q.map(v => v / l * (b.parent ? moonDist(b, l, 0) : spread(l, 0)) / RE)); }); }
    return { n: b.n, ko: b.ko, r: +(sizeOf(b.r, 0) / RE).toFixed(4), km: b.r, ax: b.ax, kind: b.kind, of: b.of ?? null, c: b.c, pos: r3(w), F: frame(b.n, tt(day)).map(v => v.map(x => +x.toFixed(5))), rings: b.ring ?? null, orbit: ring }; }); out['system.json'] = 'data:application/json,' + encodeURIComponent(JSON.stringify({ date, scale: SCALE, power: POWER, bodies: list })); }
window.__out = out; document.getElementById('save').onclick = async () => { for (const n in out) { const a = document.createElement('a'); a.href = out[n]; a.download = n; a.click(); await new Promise(r => setTimeout(r, 250)); } };
