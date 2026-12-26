import * as THREE from 'three';
import raw from './glyphs.bin.gz?b64';
import rawParts from './parts.bin.gz?b64';
import { readPack } from '../../../../shared/stage.js';
// 글자와 동물 그림(가장자리까지의 거리를 적은 그림), 다리와 거북 발의 도형
const dirs = '子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬', E = ['冬至', '小寒', '大寒', '立春', '雨水', '驚蟄', '春分', '清明', '穀雨', '立夏', '小滿', '芒種', '夏至'], W = ['冬至', '大雪', '小雪', '立冬', '霜降', '寒露', '秋分', '白露', '處暑', '立秋', '大暑', '小暑', '夏至'];
export async function loadTex() {
  const { D, A } = await readPack(raw), one = (a, w, h) => { const t = new THREE.DataTexture(a, w, h, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }, id = c => { const i = D.glyphs.indexOf(c); if (i < 0) console.error('글자 없음', c); return i + 1; };
  const zoo = D.animals, tx = { uAtlas: { value: one(A('atlas'), D.cols * D.G, D.rows * D.G) }, uZoo: { value: one(A('zoo'), D.zoo_g * 3, D.zoo_g * 3) }, uGrid: { value: new THREE.Vector4(D.cols, D.rows, D.G, D.spread) },
    layout(d) { const a = new Uint8Array(24 * 8), put = (x, y, v) => { a[y * 24 + x] = v; }; if (d.Ro) { [...dirs].forEach((c, i) => put(i, 0, id('s' + c))); [E, W].forEach((L, e) => L.forEach((n, i) => [...n].forEach((c, j) => put(i, 1 + e * 2 + j, id('k' + c))))); [...d.south || ''].forEach((c, i) => put(i, 5, id('s' + c))); [...d.north || ''].forEach((c, i) => put(i, 6, id('s' + c))); }
      const o = (9 - d.names.length) / 2; [...d.names].forEach((c, i) => put(i + o, 7, d.zoo ? zoo.indexOf(c) + 1 : id('s' + c))); const t = new THREE.DataTexture(a, 24, 8, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; } };
  const P = await readPack(rawParts), part = k => { const g = new THREE.BufferGeometry(), v = P.A(k + '_v'), s = P.D[k + '_s'] / 32767, p = new Float32Array(v.length); for (let i = 0; i < v.length; i++) p[i] = v[i] * s; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(P.A(k + '_n'), 3, true)); g.setAttribute('aC', new THREE.BufferAttribute(P.A(k + '_c'), 2, true)); g.setIndex(new THREE.BufferAttribute(P.A(k + '_i'), 1)); return g; };
  return { ...tx, leg: part('leg'), foot: part('foot') };
}
