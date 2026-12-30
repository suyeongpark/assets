import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, fbm } from '../../../../shared/noise.js';
import LAY from './layout.json';
import { FX, FY, FW, FH, GARDEN, GRASS, POOLV, gardenAt, std } from './look.js';
import { o, placer } from './model.js';
import { EYE } from './views.js';
// 꽃밭과 풀: 철마다 다른 꽃, 정원등, 잔디 다발
// uCat: 고양이의 자리(xz)와 켜짐(z). 꽃밭에서는 카메라와 고양이 사이를 가리는 꽃을 눕혀 접는다
const wind = 'vec4 iw=instanceMatrix*vec4(0.,0.,0.,1.); if(uCat.z>.5){ vec2 a=cameraPosition.xz, b=uCat.xy-a, q=iw.xz-a; transformed*=smoothstep(.20,.62,length(q-b*clamp(dot(q,b)/max(dot(b,b),1e-4),-.4,1.08))); } transformed.xz+=vec2(sin(uT*1.3+iw.x*.35+iw.z*.2),cos(uT*1.1+iw.z*.4))*.045*transformed.y*transformed.y;';
const PI2 = Math.PI * 2, r = rng(5);
const quad = (pts, c0, c1) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const n = pts.length / 3; g.setIndex(n === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(n).fill([0, 1, 0]).flat(), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(n === 4 ? [...c0, ...c0, ...c1, ...c1] : [...c0, ...c0, ...c1], 3)); return g;
};
const blade = (x, z, a, len, w, lean, c0, c1) => {
  const s = Math.sin(a), c = Math.cos(a);
  return quad([x - w * c, 0, z - w * s, x + w * c, 0, z + w * s, x + s * lean, len, z - c * lean], c0, c1);
};
const petal = (c, y, a, w, len, up, c0, c1) => {
  const s = Math.sin(a), k = Math.cos(a);
  return quad([c[0], y, c[1], c[0] + k * len * .6 - s * w, y + up * .6, c[1] + s * len * .6 + k * w, c[0] + k * len, y + up, c[1] + s * len, c[0] + k * len * .6 + s * w, y + up * .6, c[1] + s * len * .6 - k * w], c0, c1);
};
const GR = [.07, .13, .03], G2 = [.16, .24, .06], W = [1, 1, 1], white = [.86, .86, .86];
// 한 포기의 모양
const KIND = {
  봄: () => { const g = []; for (let i = 0; i < 6; i++) g.push(blade(r() * .3 - .15, r() * .3 - .15, r() * 6.3, .5 + r() * .3, .016, .12, GR, G2)); for (let k = 0; k < 3; k++) { const x = r() * .3 - .15, z = r() * .3 - .15, y = .72 + r() * .2; g.push(blade(x, z, 0, y, .008, 0, GR, G2)); for (let i = 0; i < 9; i++) g.push(petal([x + r() * .09 - .045, z + r() * .09 - .045], y - r() * .13, r() * 6.3, .022, .05, .02, W, white)); } return g; },
  여름: () => { const g = []; for (let i = 0; i < 7; i++) g.push(blade(r() * .4 - .2, r() * .4 - .2, r() * 6.3, .35 + r() * .25, .014, .14, GR, G2)); const x = 0, z = 0, y = .66; g.push(blade(x, z, 0, y, .007, 0, GR, G2)); for (let i = 0; i < 6; i++) g.push(petal([x, z], y, i * 1.05, .042, .075, .045, white, W)); for (let i = 0; i < 4; i++) g.push(petal([x, z], y + .008, i * 1.57, .010, .018, .012, [.9, .85, .1], [.9, .8, .2])); return g; },
  가을: () => { const g = []; for (let i = 0; i < 9; i++) g.push(blade(r() * .24 - .12, r() * .24 - .12, r() * 6.3, .4 + r() * .3, .012, .25, GR, [.20, .20, .08])); for (let i = 0; i < 64; i++) { const a = r() * 6.3, l = .06 + Math.pow(r(), .7) * .46, y = .38 + r() * .56 - l * .25, s = Math.sin(a), c = Math.cos(a), w = .0017, d = .5 + r() * .5, k = [d, d, d]; g.push(quad([s * l * .3 - w * c, y * .5, -c * l * .3 - w * s, s * l * .3 + w * c, y * .5, -c * l * .3 + w * s, s * l + w * 1.6 * c, y + .16, -c * l + w * 1.6 * s, s * l - w * 1.6 * c, y + .16, -c * l - w * 1.6 * s], [.20, .25, .09], k)); } return g; }
};
KIND.겨울 = KIND.가을;                         // 겨울에는 빛바랜 뮬리 그루가 낮게 남는다
// 별색: 꽃잎 부분(밝은 흰색으로 만든 곳)만 물들인다
const COLS = {
  봄: () => [.95, .70 + r() * .1, .04],
  여름: () => { const k = r(); return k < .55 ? [.80, .035 + r() * .04, .02] : k < .72 ? [.88, .16, .03] : k < .90 ? [.86, .26, .36] : [.92, .84, .78]; },
  가을: () => { const k = r(); return [.86 + k * .12, .22 + k * .26, .42 + k * .24]; },
  겨울: () => { const k = r(); return [.46 + k * .16, .35 + k * .13, .20 + k * .09]; }
};
// 먼 뮬리: 줄기가 한 화소보다 가늘어지므로 1/3만 남기고 그만큼 굵게 한다
const sparse = g => {
  const lite = g.clone(), p = lite.attributes.position, ix = [], n0 = 27; for (let i = 0; i < n0; i++) ix.push(i);
  for (let v = n0, q = 0; v < p.count; v += 4, q++) {
    if (q % 3) continue; ix.push(v, v + 1, v + 2, v, v + 2, v + 3);
    for (const [a, b] of [[v, v + 1], [v + 3, v + 2]]) for (const [get, set] of [['getX', 'setX'], ['getZ', 'setZ']]) { const A = p[get](a), B = p[get](b), c = (A + B) / 2; p[set](a, c + (A - c) * 3); p[set](b, c + (B - c) * 3); }
  }
  lite.setIndex(ix); return lite;
};

// hard: 고양이가 부딪힐 것(정원등을 더한다)
// 돌려주는 것   season(n): 그 철의 꽃만 보인다   thin(camera): 먼 꽃을 성기게 그린다
export function buildPlants(scene, hard) {
  const { inst, sectors } = placer(scene), seasonal = [];
  const spot = n => {
    const L = []; let guard = 0;
    while (L.length < n && guard++ < n * 6) {
      let x, y;
      if (L.length < n * .5) { const a = r() * PI2, d = 1.3 + Math.pow(r(), .75) * 21; x = EYE[0] + d * Math.cos(a); y = EYE[1] + d * Math.sin(a); } else { x = FX + (r() * 2 - 1) * FW; y = FY + (r() * 2 - 1) * FH; }
      if (Math.abs(x - FX) < FW - .3 && Math.abs(y - FY) < FH - .3 && Math.hypot(x - EYE[0], y - EYE[1]) > 1.9) L.push([x, y, .8 + r() * .5, r() * PI2]);
    }
    return L;
  };
  for (const [k, f] of Object.entries(KIND)) {
    const g = mergeGeometries(f());
    if (k === '겨울') { const c = g.attributes.color; for (let i = 0; i < c.count; i++) if (c.getZ(i) < .3) c.setXYZ(i, .20, .150, .085); }
    const lite = k === '가을' || k === '겨울' ? sparse(g) : null;
    const m = std({ name: 'Flower', vertexColors: true, roughness: .8, side: THREE.DoubleSide }, { far: true, pre: wind, vpars: POOLV + 'uniform vec4 uField,uCat; varying float vG;\n' + GARDEN, vert: 'vP=pools(vW); vG=garden(vW);', pars: 'varying float vP,vG;', emit: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.66,.34)*vP*.9+vec3(1.,.82,.70)*(vG*1.25+.16))*uLamp*uDim;' });
    m.onBeforeCompile = (f0 => s => { f0(s); s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n #ifdef USE_INSTANCING_COLOR\n vColor.rgb=mix(color.rgb,color.rgb*instanceColor.rgb,step(.3,color.b));\n #endif'); })(m.onBeforeCompile);
    m.customProgramCacheKey = () => 'flower';
    const cells = {}; spot(k === '가을' ? 13000 : k === '겨울' ? 9000 : 24000).forEach(v => (cells[Math.floor((v[0] - FX + FW) / 18) + ',' + Math.floor((v[1] - FY + FH) / 18)] ??= []).push(v)); const c = new THREE.Color();
    for (const list of Object.values(cells)) {
      const I = inst(g, m, list, ([x, y, s, a]) => { o.position.set(x, 0, -y); o.rotation.set(0, a, 0); o.scale.setScalar(s * (k === '가을' ? 1.15 : k === '겨울' ? .62 : 1)); });
      list.forEach((_, i) => I.setColorAt(i, c.setRGB(...COLS[k](), THREE.LinearSRGBColorSpace))); I.computeBoundingSphere(); I.frustumCulled = true; I.renderOrder = -1;
      I.userData = { season: k, n: list.length, full: g, lite }; I.visible = false; seasonal.push(I);
    }
  }
  // 정원등: 무릎 아래 높이의 기둥과 빛나는 머리
  const at = [], post = new THREE.CylinderGeometry(.035, .045, .42, 8).translate(0, .21, 0), cap = new THREE.CylinderGeometry(.075, .075, .025, 12).translate(0, .51, 0),
    head = new THREE.CylinderGeometry(.055, .055, .08, 12).translate(0, .46, 0), set = ([x, z]) => { o.position.set(x, 0, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); };
  for (let i = -6; i < 6; i++) for (let j = -8; j < 8; j++) { const [x, z] = gardenAt(i, j); if (Math.abs(x - FX) < FW - .8 && Math.abs(z + FY) < FH - .8 && Math.hypot(x - EYE[0], z + EYE[1]) > 4) at.push([x, z]); }
  hard.push(inst(mergeGeometries([post, cap]), std({ color: 0x2b2a28, roughness: .7 }, { far: true }), at, set));
  inst(head, std({ color: 0xd8cdb8, roughness: .5 }, { far: true, emit: 'totalEmissiveRadiance+=vec3(1.,.78,.52)*2.6*uLamp*uDim;' }), at, set);
  // 잔디 다발과 마당의 잡초
  const tuft = mergeGeometries(Array.from({ length: 6 }, () => blade(r() * .16 - .08, r() * .16 - .08, r() * 6.3, .07 + r() * .08, .007, .05, [.55, .55, .55], [1.25, 1.25, 1.25]))), L = [];
  const onSand = (x, y) => LAY.paths.some(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = THREE.MathUtils.clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < 2.1; });
  for (let i = 0; i < 26000; i++) { const a = r() * PI2, d = 27.3 + Math.pow(r(), 1.5) * 26, x = d * Math.cos(a), y = d * Math.sin(a); if (!onSand(x, y) && !(Math.abs(x - FX) < FW && Math.abs(y - FY) < FH)) L.push([x, y, .8 + r() * .8, r() * 6]); }
  for (let i = 0; i < 1500; i++) { const a = r() * PI2, d = 3.9 + r() * 14.8, x = d * Math.cos(a), y = d * Math.sin(a); if (fbm(x * .35 + 9, y * .35, 3) > .50) L.push([x, y, .6 + r() * .9, r() * 6]); }
  sectors(tuft, std({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }, { vpars: POOLV, vert: 'vP=pools(vW);', pars: 'varying float vP;', albedo: `${GRASS} diffuseColor.rgb*=mix(uLawn,uDry,.25+.5*g1)*1.35;`, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.34)*vP*uLamp*uDim*1.1;' }), L, ([x, y, s, a]) => { o.position.set(x, 0, -y); o.rotation.set(0, a, 0); o.scale.setScalar(s); });
  return {
    season(n) { seasonal.forEach(m => { m.visible = m.userData.season === n; }); },
    // 먼 꽃은 성기게 그리고 바탕색에 맡긴다
    thin(camera) {
      for (const m of seasonal) if (m.visible) { const d = camera.position.distanceTo(m.boundingSphere.center), u = m.userData; m.count = Math.ceil(u.n * THREE.MathUtils.clamp(1.5 - d / 52, .22, 1)); m.geometry = u.lite && d > 24 ? u.lite : u.full; }
    }
  };
}
