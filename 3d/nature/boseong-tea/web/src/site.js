import * as THREE from 'three';
import modelGlb from '../../boseong_tea.glb?gz';
import { D, height, P } from './data.js';
import { U, HEAD, std, kit, SNOWY } from './look.js';
import { loadGlb } from '../../../../shared/stage.js';
// 건물과 시설, 그리고 다른 파일이 가져다 심는 모양(나무, 사람, 잎, 다기)
const g = await loadGlb(modelGlb, true); g.scene.updateMatrixWorld(true);
const PROTO = /^(Cedar|Broad|Pine|Cherry|Lone|Bush|Bamboo|Pick)/, ALONE = /^(Pot|Pitcher|Cup|Caddy)/, SEED = /^(Shoot|Tuft\d|Flower)/, base = s => s.replace(/(_\d+)?$/, '').replace(/_g?\d+$/, '').replace(/\.?\d{3,}$/, '').replace(/_g?\d+$/, '');
const SHADE = {
  Wood: { albedo: 'diffuseColor.rgb*=.62+.62*texture2D(uN,vec2((vW.x+vW.z)*.9,vW.y*2.1)).r; diffuseColor.rgb*=(.80+.4*texture2D(uN,vW.xz*3.1+vW.y).g)*vec3(.46,.40,.35);' + SNOWY('.85') }, Paint: { albedo: 'diffuseColor.rgb*=.82+.36*texture2D(uN,vec2(vW.x+vW.z,vW.y*.8)*.21).r;' + SNOWY('.85') },
  Roof: { albedo: '{ float a=texture2D(uN,vW.xz*.17).r, b=texture2D(uN,vW.xz*1.3).g; diffuseColor.rgb*=(.62+.5*a)*(.75+.5*b)*.62; diffuseColor.rgb*=.82+.18*smoothstep(-.6,.2,sin((abs(vN0.x)>abs(vN0.z)?vW.z:vW.x)*6.2832/.30)); }' + SNOWY('.97', '.2', '.6'), bump: '' }, Glass: { emit: 'totalEmissiveRadiance+=vec3(1.,.62,.28)*uLamp*(.22+.40*smoothstep(3.,.2,abs(vW.y-floor(vW.y/3.)*3.-1.))+.30*step(.35,h21(floor(vW.xz*.45)+floor(vW.y*.4))));' }, Lamp: { emit: 'totalEmissiveRadiance+=mix(vec3(1.,.60,.26)*uLamp*5.,vec3(1.,.30,.05)*(1.4+.6*sin(uT*9.+vW.x*7.)*sin(uT*5.3)),step(diffuseColor.g,.4));' },
  Gloss: {}, Metal: {}, Cloth: {}, TeaLeaf: {}, Sign: {}, Bark: {}, Leaf: {}, Crown: {}
}; for (const n of ['Wood', 'Paint', 'Roof', 'Cloth']) SHADE[n].occ = 'reflectedLight.directSpecular*=.3; reflectedLight.indirectSpecular*=.3;';
const OPT = { Glass: { roughness: .12, metalness: .1 }, Gloss: { roughness: .16 }, Metal: { roughness: .42, metalness: .8 }, TeaLeaf: { roughness: .42, side: THREE.DoubleSide }, Roof: { roughness: .7 } }, mats = {};
export const material = (n, extra = '') => mats[n + extra] ??= kit('site', new THREE.MeshStandardMaterial({ name: n, vertexColors: true, roughness: .85, ...OPT[n] }), SHADE[n] ?? {});
export const model = {}, kits = {}, single = {}, BOX = [], site = new THREE.Group();
export function build(scene) {
  const bins = new Map();
  g.scene.traverse(o => {
    if (!o.isMesh) return; const q = o.geometry; let name = base(o.name); const own = o.parent && o.parent !== g.scene && o.parent.name ? base(o.parent.name) : name; name = own || name;
    if (SEED.test(name)) { model[name.replace(/_.*/, '')] = q; return; } if (PROTO.test(name)) { const k = name.match(/^Pick[AB]|^[A-Z][a-z]+[01MFX]/)[0]; (kits[k] ??= []).push([q, base(o.material.name)]); return; }
    if (ALONE.test(name)) { (single[name] ??= []).push({ g: q, m: material(base(o.material.name)), M: o.matrixWorld.clone() }); return; }
    const k = q.uuid; if (!bins.has(k)) bins.set(k, { g: q, m: material(base(o.material.name)), l: [], n: name }); bins.get(k).l.push(o.matrixWorld.clone());
  });
  const v = new THREE.Vector3(); for (const { g, m, l, n } of bins.values()) { const o = new THREE.InstancedMesh(g, m, l.length); l.forEach((x, i) => o.setMatrixAt(i, x)); o.computeBoundingSphere(); o.castShadow = o.receiveShadow = true; o.renderOrder = 40; o.name = n; site.add(o); if (/^(TeaHouse|Store|Booth|LogCabin|House|Farmhouse|YouthCenter|Museum|Botjae|Car|Pylon|Kiln|TeaTable)$/.test(n)) { g.computeBoundingBox(); l.forEach(x => BOX.push([n, g.boundingBox.clone(), x.clone().invert()])); } }
  scene.add(site); signs(scene);
}
const q = new THREE.Vector3(), PAD = { TeaHouse: [.3, .3, .3] };
// 카메라가 들어갈 수 없는 곳: 건물과 자동차. 찻집은 지붕과 벽만 막고 마루는 걸을 수 있다
export const inside = p => { for (const [n, b, M] of BOX) { q.copy(p).applyMatrix4(M); if (n === 'TeaHouse' ? q.x > -11.6 && q.x < 11.6 && q.z > -4.9 && q.z < 4.4 && q.y < 5.9 && (q.z < 4.1 || q.y > 2.7) || q.y > 2.35 && q.y < 3.5 && q.z > 4 && q.z < 10.6 && Math.abs(q.x) < 10.6 : q.x > b.min.x - .3 && q.x < b.max.x + .3 && q.y > b.min.y - .3 && q.y < b.max.y + .3 && q.z > b.min.z - .3 && q.z < b.max.z + .3) return true; } return false; };
// 발이 닿는 높이: 땅, 전망대 마루, 찻집 마루
const DECK = ['DeckCenter', 'DeckTea', 'DeckSea'].map(n => D.spot[n]), C = D.cafe;
export function floor(x, y) { let h = height(x, y); for (const [a, b, z, r, w, d] of DECK) { const u = (x - a) * Math.cos(r) + (y - b) * Math.sin(r), v = -(x - a) * Math.sin(r) + (y - b) * Math.cos(r); if (Math.abs(u) < w / 2 + .2 && Math.abs(v) < d / 2 + .2) h = Math.max(h, z); } const u = (x - C[0]) * Math.cos(C[2]) + (y - C[1]) * Math.sin(C[2]), v = -(x - C[0]) * Math.sin(C[2]) + (y - C[1]) * Math.cos(C[2]); if (Math.abs(u) < 10.4 && v > -10.4 && v < -3.8) h = Math.max(h, C[3]); return h; }
// 안내판의 글씨
function signs(scene) {
  const W = 1024, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#0b5a2a'; x.fillRect(0, 0, W, H); x.fillStyle = '#f4f2e6'; x.textBaseline = 'middle'; x.textAlign = 'center'; const F = s => `700 ${s}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif`, pos = [], uv = [];
  const quad = (M, x0, x1, y0, y1, z, u0, v0, u1, v1) => { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = new THREE.Vector3(x0 + (x1 - x0) * a, y0 + (y1 - y0) * b, z).applyMatrix4(M); pos.push(p.x, p.y, p.z); uv.push(u0 + (u1 - u0) * a, 1 - (v1 + (v0 - v1) * b)); } };
  D.signs.forEach(([sx, sy, a, t0, t1], i) => { const M = new THREE.Matrix4().makeRotationY(a).setPosition(P(sx, sy, height(sx, sy))); [t0, t1].forEach((t, j) => { const u = j * 512, v = i * 128; x.font = F(t.length > 6 ? 50 : 66); x.fillText(j ? '← ' + t : t + ' →', u + 256, v + 66, 480); const [a0, a1, y0, y1] = j ? [-1.08, -.075, 1.25, 1.53] : [.075, 1.08, 1.63, 1.91]; quad(M, a0, a1, y0, y1, .034, u / W, v / H, (u + 512) / W, (v + 128) / H); }); });
  // 입구 기둥과 찻집 간판
  const vert = (s, X, y0, h) => [...s].forEach((ch, i) => x.fillText(ch, X, y0 + i * h)); x.fillStyle = '#f0efe9'; x.fillRect(0, 768, 128, 256); x.fillStyle = '#b3241c'; x.font = F(58); vert('대한다원', 64, 804, 62); { const [, b, M] = BOX.find(b => b[0] === 'Pylon') ?? []; if (M) { const W0 = M.clone().invert(); quad(W0, -.72, .72, 2.6, 8.2, .37, 0, .75, .125, 1); quad(W0.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)), -.72, .72, 2.6, 8.2, .37, 0, .75, .125, 1); } }
  x.fillStyle = '#24140b'; x.fillRect(160, 800, 600, 96); x.fillStyle = '#ecd9a8'; x.font = F(60); x.fillText('차 한 잔의 뜰', 460, 850); { const M = BOX.find(b => b[0] === 'TeaHouse')[2].clone().invert(); quad(M, -2.6, 2.6, 2.53, 2.95, 10.18, 160 / W, 800 / H, 760 / W, 896 / H); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.computeVertexNormals(); const m = new THREE.Mesh(b, std({ map: t, roughness: .7, side: THREE.DoubleSide }, { emit: 'totalEmissiveRadiance+=diffuseColor.rgb*uLamp*.35;' })); m.renderOrder = 41; scene.add(m);
}
